-- A renovação soma valor_adicional ao valor do aluguel, mas nunca recalculava
-- status_pagamento — um aluguel já "pago" antes de renovar ficava preso em
-- "pago" mesmo devendo o valor adicional da renovação (e some o botão de
-- registrar pagamento na lista, que só aparece quando status != 'pago').
create or replace function public.aceitar_renovacao_locacao(p_token uuid)
returns table (sucesso boolean, mensagem text)
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_valor_pago numeric;
  v_novo_valor numeric;
  v_novo_status text;
begin
  select * into r from public.locacao_renovacoes where token = p_token for update;

  if r is null then
    return query select false, 'Link não encontrado';
    return;
  end if;

  if r.status = 'aceita' then
    return query select true, 'Renovação já estava confirmada';
    return;
  end if;

  if r.status <> 'pendente' or now() > r.expira_em then
    if r.status = 'pendente' then
      update public.locacao_renovacoes set status = 'expirada' where id = r.id;
    end if;
    return query select false, 'Link expirado ou cancelado';
    return;
  end if;

  select valor + r.valor_adicional, valor_pago into v_novo_valor, v_valor_pago
  from public.locacao_alugueis where id = r.aluguel_id;

  v_novo_status := case
    when v_valor_pago <= 0 then 'pendente'
    when v_valor_pago >= v_novo_valor - 0.001 then 'pago'
    else 'parcial'
  end;

  update public.locacao_alugueis
  set data_prevista_devolucao = r.nova_data_devolucao,
      valor = v_novo_valor,
      status_pagamento = v_novo_status,
      updated_at = now()
  where id = r.aluguel_id;

  update public.locacao_renovacoes
  set status = 'aceita', aceita_em = now()
  where id = r.id;

  return query select true, 'Renovação confirmada';
end;
$$;
