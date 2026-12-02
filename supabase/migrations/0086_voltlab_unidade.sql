-- VoltLab Etapa 2: separa os dados por unidade ('oficina' | 'voltlab') nas
-- tabelas que a VoltLab reaproveita da Oficina (OS, orçamentos, estoque,
-- PDV, pagamentos). Clientes continuam compartilhados entre as duas
-- unidades (de propósito — não leva unidade). Configurações fica de fora
-- desta migration: é hoje uma linha única travada por `check (id = 1)` e
-- precisa de um desenho próprio pra virar uma linha por unidade (próxima
-- migration).
--
-- Tabelas "pai" (a unidade é decidida pela aplicação, no momento do
-- insert): ordens_servico, orcamentos, pecas, entradas_estoque, vendas_pdv.
-- Tabelas "filhas" (sempre vinculadas a uma dessas pelo id — a unidade é
-- copiada automaticamente da linha pai por trigger, pra nunca ficar
-- dessincronizada e pra não precisar de mudança nenhuma no código que
-- insere nelas): os_itens, os_pagamentos, orcamento_itens,
-- venda_pagamentos.
--
-- Numeração própria por unidade: só ordens_servico (pedido explícito do
-- usuário). orcamentos e vendas_pdv continuam com numeração global única
-- (sequência compartilhada) — não foi pedido separar essas, e dá pra ser
-- feito depois se precisar.

-- ========== TABELAS "PAI" ==========
alter table public.ordens_servico add column unidade text not null default 'oficina' check (unidade in ('oficina', 'voltlab'));
alter table public.orcamentos add column unidade text not null default 'oficina' check (unidade in ('oficina', 'voltlab'));
alter table public.pecas add column unidade text not null default 'oficina' check (unidade in ('oficina', 'voltlab'));
alter table public.entradas_estoque add column unidade text not null default 'oficina' check (unidade in ('oficina', 'voltlab'));
alter table public.vendas_pdv add column unidade text not null default 'oficina' check (unidade in ('oficina', 'voltlab'));

create index ordens_servico_unidade_idx on public.ordens_servico(unidade);
create index orcamentos_unidade_idx on public.orcamentos(unidade);
create index pecas_unidade_idx on public.pecas(unidade);
create index entradas_estoque_unidade_idx on public.entradas_estoque(unidade);
create index vendas_pdv_unidade_idx on public.vendas_pdv(unidade);

-- ========== TABELAS "FILHAS" (unidade copiada da linha pai) ==========
alter table public.os_itens add column unidade text check (unidade in ('oficina', 'voltlab'));
update public.os_itens oi set unidade = os.unidade from public.ordens_servico os where os.id = oi.os_id;
alter table public.os_itens alter column unidade set not null;

alter table public.os_pagamentos add column unidade text check (unidade in ('oficina', 'voltlab'));
update public.os_pagamentos op set unidade = os.unidade from public.ordens_servico os where os.id = op.os_id;
alter table public.os_pagamentos alter column unidade set not null;

alter table public.orcamento_itens add column unidade text check (unidade in ('oficina', 'voltlab'));
update public.orcamento_itens oi set unidade = o.unidade from public.orcamentos o where o.id = oi.orcamento_id;
alter table public.orcamento_itens alter column unidade set not null;

alter table public.venda_pagamentos add column unidade text check (unidade in ('oficina', 'voltlab'));
update public.venda_pagamentos vp set unidade = v.unidade from public.vendas_pdv v where v.id = vp.venda_id;
alter table public.venda_pagamentos alter column unidade set not null;

create or replace function public.copiar_unidade_da_os()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.unidade is null then
    select unidade into new.unidade from public.ordens_servico where id = new.os_id;
  end if;
  return new;
end;
$$;

create trigger copiar_unidade_os_itens before insert on public.os_itens
  for each row execute function public.copiar_unidade_da_os();

create trigger copiar_unidade_os_pagamentos before insert on public.os_pagamentos
  for each row execute function public.copiar_unidade_da_os();

create or replace function public.copiar_unidade_do_orcamento()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.unidade is null then
    select unidade into new.unidade from public.orcamentos where id = new.orcamento_id;
  end if;
  return new;
end;
$$;

create trigger copiar_unidade_orcamento_itens before insert on public.orcamento_itens
  for each row execute function public.copiar_unidade_do_orcamento();

create or replace function public.copiar_unidade_da_venda()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.unidade is null then
    select unidade into new.unidade from public.vendas_pdv where id = new.venda_id;
  end if;
  return new;
end;
$$;

create trigger copiar_unidade_venda_pagamentos before insert on public.venda_pagamentos
  for each row execute function public.copiar_unidade_da_venda();

-- ========== NUMERAÇÃO DE OS PRÓPRIA POR UNIDADE ==========
-- Antes a numeração vinha de "generated always as identity" (sequência
-- única pra todo mundo). Agora cada unidade tem a sua própria contagem:
-- a OS #1 da VoltLab não tem nada a ver com a #1 da Oficina. A Oficina
-- continua exatamente de onde parou (o trigger abaixo calcula o próximo
-- número a partir do maior já usado NAQUELA unidade).
--
-- Sem lock explícito no cálculo do próximo número: duas OS abertas no
-- mesmíssimo instante, na mesma unidade, poderiam colidir — nesse caso o
-- "unique (unidade, numero)" abaixo rejeita a segunda tentativa (erro
-- explícito, nunca número duplicado silencioso). Dado o volume de uso
-- (poucos atendentes, raríssimo dois abrindo OS ao mesmo segundo), não
-- compensa a complexidade de um lock pra isso agora.
--
-- Numeração inicial da VoltLab: o usuário já usa um controle próprio (fora
-- do sistema) numerado até a OS 66, então a primeira OS da VoltLab aberta
-- aqui dentro precisa continuar como OS67 (não voltar pra 1). Como ainda não
-- existe nenhuma linha com unidade = 'voltlab', o cálculo normal (maior
-- número já usado + 1) daria 1 — por isso o trigger usa um "piso" de 66 só
-- pra VoltLab, que só faz diferença nesse primeiro insert; depois disso o
-- maior número real já usado assume e o piso deixa de ter efeito.
alter table public.ordens_servico alter column numero drop identity if exists;
alter table public.ordens_servico add constraint ordens_servico_unidade_numero_key unique (unidade, numero);

create or replace function public.atribuir_numero_os()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  piso integer;
begin
  if new.numero is null then
    piso := case new.unidade when 'voltlab' then 66 else 0 end;
    select greatest(coalesce(max(numero), 0), piso) + 1 into new.numero
    from public.ordens_servico
    where unidade = new.unidade;
  end if;
  return new;
end;
$$;

create trigger atribuir_numero_os_trigger before insert on public.ordens_servico
  for each row execute function public.atribuir_numero_os();

-- ========== vw_garantias passa a expor a unidade da OS ==========
-- Sem isso a tela de Garantias (e o card do Dashboard) misturariam alertas
-- de garantia da Oficina com os da VoltLab. Mesma definição de antes, só
-- com os.unidade a mais na lista de colunas.
drop view public.vw_garantias;
create view public.vw_garantias
with (security_invoker = true) as
select
  os.id as os_id,
  os.numero,
  os.cliente_id,
  c.nome as cliente_nome,
  os.equipamento_id,
  e.tipo as equipamento_tipo,
  e.marca as equipamento_marca,
  os.unidade,
  os.data_finalizacao,
  coalesce(os.data_retirada::timestamptz, os.data_finalizacao) as data_inicio_garantia,
  os.garantia_dias,
  (coalesce(os.data_retirada::timestamptz, os.data_finalizacao) + (os.garantia_dias || ' days')::interval) as data_expiracao,
  greatest(
    0,
    ceil(extract(epoch from ((coalesce(os.data_retirada::timestamptz, os.data_finalizacao) + (os.garantia_dias || ' days')::interval) - now())) / 86400)
  )::integer as dias_restantes,
  case
    when os.data_finalizacao is null then 'sem_garantia'
    when now() > (coalesce(os.data_retirada::timestamptz, os.data_finalizacao) + (os.garantia_dias || ' days')::interval) then 'expirada'
    when (coalesce(os.data_retirada::timestamptz, os.data_finalizacao) + (os.garantia_dias || ' days')::interval) - now() <= interval '15 days' then 'critica'
    else 'ativa'
  end as status_garantia
from public.ordens_servico os
join public.clientes c on c.id = os.cliente_id
left join public.equipamentos e on e.id = os.equipamento_id
where os.status = 'finalizado' and os.data_finalizacao is not null;
