-- Mostra os dados da caução (valor, forma de pagamento, quando foi paga e,
-- se já devolvida, quando/quanto) na página pública do contrato — o cliente
-- passa a ver ali mesmo que a caução foi registrada e como, sem precisar
-- confiar só na palavra da loja. Não expõe o id da transação (dado interno
-- da maquininha, sem utilidade pro cliente ver).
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
  codigo_confirmacao_necessario boolean,
  caucao_valor numeric,
  caucao_forma_pagamento text,
  caucao_pago_em timestamptz,
  caucao_devolvido_em timestamptz,
  caucao_valor_devolvido numeric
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
    a.contrato_codigo_confirmacao is not null,
    cau.valor,
    cau.forma_pagamento,
    cau.pago_em,
    cau.devolvido_em,
    cau.valor_devolvido
  from public.locacao_alugueis a
  join public.locacao_clientes c on c.id = a.cliente_id
  join public.locacao_veiculos v on v.id = a.veiculo_id
  left join public.locacao_config cfg on cfg.id = 1
  left join public.locacao_caucoes cau on cau.aluguel_id = a.id
  where a.id = p_aluguel_id;
$$;

grant execute on function public.verificar_contrato_locacao(uuid) to anon, authenticated;
