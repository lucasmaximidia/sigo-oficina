-- Reforço jurídico do contrato de locação, a pedido do usuário:
--
-- 1. Caução de R$ 250,00 (texto novo em lib/locacao-contrato-texto.ts) — o
--    valor em si não é rastreado no banco (não é uma dívida/cobrança
--    registrada no sistema, é só pago e devolvido na mão, via PIX ou
--    estorno no cartão). Nada a migrar aqui além do próprio texto do
--    contrato.
--
-- 2. Código de confirmação por WhatsApp: ao enviar o link do contrato por
--    WhatsApp (botão "Enviar link online"), o sistema gera um código de 4
--    dígitos e grava em contrato_codigo_confirmacao. Esse código vai junto
--    na mensagem — só quem recebeu a mensagem naquele número tem o código,
--    então o aceite online passa a exigi-lo como uma segunda prova de que
--    quem aceitou tem acesso ao WhatsApp do número do locatário. Quando o
--    link é acessado só pelo QR code do PDF impresso (sem passar pelo
--    WhatsApp), a coluna fica nula e o aceite não exige código — não dá pra
--    exigir um código que nunca foi enviado por esse caminho.
alter table public.locacao_alugueis add column contrato_codigo_confirmacao text;

create function public.gerar_codigo_confirmacao_contrato(p_aluguel_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_codigo text;
begin
  v_codigo := lpad(floor(random() * 10000)::int::text, 4, '0');
  update public.locacao_alugueis set contrato_codigo_confirmacao = v_codigo where id = p_aluguel_id;
  return v_codigo;
end;
$$;

-- Só o app (usuário autenticado dentro do sistema, ao clicar em "Enviar
-- link online") pode gerar o código — nunca anônimo.
grant execute on function public.gerar_codigo_confirmacao_contrato(uuid) to authenticated;

-- verificar_contrato_locacao passa a dizer pra página pública se o código é
-- obrigatório nesse aluguel (contrato_codigo_confirmacao não nulo), pra
-- decidir se mostra/exige o campo no formulário de aceite.
drop function if exists public.verificar_contrato_locacao(uuid);

create function public.verificar_contrato_locacao(p_aluguel_id uuid)
returns table (
  numero integer,
  cliente_nome text,
  cliente_cpf text,
  cliente_telefone text,
  veiculo_tipo text,
  veiculo_marca text,
  veiculo_modelo text,
  veiculo_cor text,
  veiculo_chassi text,
  veiculo_tipo_contrato text,
  data_retirada timestamptz,
  data_prevista_devolucao timestamptz,
  valor numeric,
  forma_pagamento text,
  status_pagamento text,
  observacoes text,
  locadora_razao_social text,
  locadora_cnpj text,
  locadora_endereco text,
  codigo_confirmacao_necessario boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.numero,
    c.nome,
    c.cpf,
    c.telefone,
    v.tipo,
    v.marca,
    v.modelo,
    v.cor,
    v.chassi,
    v.tipo_contrato,
    a.data_retirada,
    a.data_prevista_devolucao,
    a.valor,
    a.forma_pagamento,
    a.status_pagamento,
    a.observacoes,
    cfg.locadora_razao_social,
    cfg.locadora_cnpj,
    cfg.locadora_endereco,
    a.contrato_codigo_confirmacao is not null
  from public.locacao_alugueis a
  join public.locacao_clientes c on c.id = a.cliente_id
  join public.locacao_veiculos v on v.id = a.veiculo_id
  left join public.locacao_config cfg on cfg.id = 1
  where a.id = p_aluguel_id;
$$;

grant execute on function public.verificar_contrato_locacao(uuid) to anon, authenticated;

-- aceitar_contrato_locacao: as 3 assinaturas antigas (2, 3 e 5 argumentos)
-- não são chamadas por nenhum lugar do app (só a de 8 argumentos é usada em
-- lib/locacao-contrato-publica.ts) — e, como todo function pública, tinham
-- EXECUTE liberado pra anon/authenticated por padrão do Postgres. Deixá-las
-- aí seria uma porta pra aceitar contrato sem o código de confirmação (só
-- chamando a assinatura antiga direto via RPC) — removidas.
drop function if exists public.aceitar_contrato_locacao(uuid, text);
drop function if exists public.aceitar_contrato_locacao(uuid, text, text);
drop function if exists public.aceitar_contrato_locacao(uuid, text, text, text, text);

drop function if exists public.aceitar_contrato_locacao(uuid, text, text, text, text, text, double precision, double precision);

create function public.aceitar_contrato_locacao(
  p_aluguel_id uuid,
  p_nome text,
  p_telefone text,
  p_ip text,
  p_user_agent text,
  p_fuso_horario text,
  p_latitude double precision,
  p_longitude double precision,
  p_codigo text default null
)
returns table (sucesso boolean, mensagem text)
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  nome_limpo text;
  telefone_limpo text;
begin
  nome_limpo := trim(p_nome);
  telefone_limpo := trim(p_telefone);
  if nome_limpo = '' or telefone_limpo = '' then
    return query select false, 'Informe nome e telefone';
    return;
  end if;

  select * into r from public.locacao_alugueis where id = p_aluguel_id for update;

  if r is null then
    return query select false, 'Aluguel não encontrado';
    return;
  end if;

  if r.aceite_online_em is not null then
    return query select true, 'Contrato já estava aceito';
    return;
  end if;

  if r.contrato_codigo_confirmacao is not null and r.contrato_codigo_confirmacao <> trim(coalesce(p_codigo, '')) then
    return query select false, 'Código de confirmação incorreto';
    return;
  end if;

  update public.locacao_alugueis
  set aceite_online_em = now(), aceite_online_nome = nome_limpo, aceite_online_telefone = telefone_limpo,
      aceite_online_ip = p_ip, aceite_online_user_agent = p_user_agent,
      aceite_online_fuso_horario = p_fuso_horario, aceite_online_latitude = p_latitude, aceite_online_longitude = p_longitude
  where id = r.id;

  return query select true, 'Contrato aceito';
end;
$$;

grant execute on function public.aceitar_contrato_locacao(uuid, text, text, text, text, text, double precision, double precision, text) to anon, authenticated;
