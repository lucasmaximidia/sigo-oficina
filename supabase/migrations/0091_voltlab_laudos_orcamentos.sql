-- VoltLab Etapa 4: Laudo Técnico de Bateria + Orçamento no formato da marca.
-- Baseado nos modelos reais que o usuário usa hoje (PDFs enviados):
-- "VoltLab Laudo Técnico de Bateria" (2 páginas) e "VoltLab Orçamento"
-- (com/sem comparação com bateria nova).
--
-- Laudo sempre nasce de uma OS já aberta (confirmado com o usuário) — por
-- isso referencia ordens_servico diretamente, sem duplicar dados de
-- cliente/equipamento que a OS já tem. Orçamento da VoltLab também passa a
-- se ligar a uma OS e, opcionalmente, a um Laudo de referência — diferente
-- do Orçamento da Oficina, que é uma cotação avulsa sem OS (por isso as
-- colunas novas em orcamentos são todas nullable: zero impacto no fluxo
-- existente da Oficina).
create table public.voltlab_laudos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  os_id uuid not null references public.ordens_servico(id),
  data_teste date not null default current_date,
  data_entrada date,
  responsavel_tecnico text,

  -- Bateria
  equipamento_tipo text,
  equipamento_tipo_outro text,
  modelo_referencia text,
  numero_serie text,
  configuracao text,
  tensao_nominal numeric(10,2),
  capacidade_nominal numeric(10,2),
  energia_nominal numeric(10,2),
  tipo_celula text,
  numero_celulas integer,

  -- Inspeção visual
  inspecao_carcaca_integra boolean not null default false,
  inspecao_conectores_ok boolean not null default false,
  inspecao_sem_estufamento boolean not null default false,
  inspecao_sem_oxidacao boolean not null default false,
  inspecao_sem_cheiro_aquecimento boolean not null default false,
  defeito_relatado text,

  -- Teste de capacidade (descarga controlada em bancada)
  equipamento_teste text,
  modo_teste text,
  corrente_descarga numeric(10,2),
  tensao_corte numeric(10,2),
  tensao_inicial numeric(10,2),
  tensao_final_repouso numeric(10,2),
  resistencia_interna numeric(10,2),
  temperatura_ambiente numeric(10,2),
  capacidade_medida numeric(10,2),
  energia_medida numeric(10,2),
  tempo_teste_segundos integer,
  teste_encerrado_por text check (teste_encerrado_por in ('corte_tensao', 'protecao_bms', 'outro')),
  teste_encerrado_por_outro text,

  -- Tensão e resistência por grupo em série (S1..S20) — lista dinâmica, nem
  -- toda bateria tem os mesmos grupos: [{"grupo":"S1","cheia":4.19,"fim_teste":3.4,"miliohm":12}, ...]
  grupos jsonb not null default '[]'::jsonb,
  maior_tensao numeric(10,3),
  menor_tensao numeric(10,3),
  diferenca_grupos numeric(10,3),

  -- Diagnóstico e recomendação
  o_que_encontramos text,
  recomendacao text,
  conclusao text check (conclusao in ('aprovada', 'com_ressalvas', 'reparo', 'substituicao')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.voltlab_laudos enable row level security;
create policy "Acesso total para usuarios autenticados" on public.voltlab_laudos
  for all to authenticated using (true) with check (true);

create trigger set_updated_at before update on public.voltlab_laudos
  for each row execute function public.set_updated_at();

create index voltlab_laudos_os_id_idx on public.voltlab_laudos(os_id);

alter table public.orcamentos
  add column os_id uuid references public.ordens_servico(id),
  add column laudo_id uuid references public.voltlab_laudos(id) on delete set null,
  add column equipamento text,
  add column bateria_resumo text,
  add column resumo_diagnostico text,
  add column valor_bateria_nova numeric(10,2),
  add column prazo_execucao text,
  add column garantia text,
  add column forma_pagamento text,
  add column retirada_envio text;

create index orcamentos_os_id_idx on public.orcamentos(os_id);
