-- Revisão de segurança das funções SECURITY DEFINER apontadas pelo linter
-- do Supabase (advisors). Nenhuma delas expõe CPF/CNPJ de cliente — isso já
-- foi conferido à parte —, mas duas tinham EXECUTE liberado pra anon/
-- authenticated sem necessidade real:
--
-- 1. processar_extensao_alugueis_atrasados(): processa TODOS os aluguéis
--    atrasados do sistema de uma vez (cria registros novos, atualiza
--    pagamento). Só é chamada pelo app via Service Role
--    (lib/locacao-atraso.ts) — não precisava de EXECUTE pra authenticated,
--    e muito menos pra anon (confirmado: qualquer um, sem login, podia
--    chamar via /rest/v1/rpc e gerar aluguéis duplicados "fantasma").
--
-- 2. handle_new_user(): trigger interna de auth.users → profiles, nunca
--    deveria ser chamável via RPC direto (só funciona dentro do contexto
--    do trigger; chamada direta não tem o "NEW" disponível e só dá erro,
--    mas não tinha por que estar exposta de forma nenhuma).
--
-- As demais funções SECURITY DEFINER public (aceitar_contrato_locacao,
-- obter_laudo_publico, dispositivo_heartbeat*, verificar_contrato_locacao
-- etc.) são todas acessos públicos legítimos e intencionais, sempre
-- travados por um token/UUID não adivinhável (link de QR code, link de
-- WhatsApp) ou por device_token — não mexemos nelas.
revoke execute on function public.processar_extensao_alugueis_atrasados() from anon, authenticated, public;
revoke execute on function public.handle_new_user() from anon, authenticated, public;

-- function_search_path_mutable: funções sem search_path travado são
-- vulneráveis a um ataque de "search_path hijacking" (um schema malicioso
-- criado antes de "public" na busca poderia sequestrar uma referência sem
-- schema explícito dentro da função). Trava explicitamente em cada uma.
alter function public.incrementar_quantidade_peca(uuid, integer) set search_path = public;
alter function public.atribuir_numero_orcamento() set search_path = public;
alter function public.atribuir_numero_laudo() set search_path = public;
alter function public.criar_laudo_pendente_da_os(uuid) set search_path = public;
alter function public.criar_laudo_pendente_trigger() set search_path = public;

-- consultar_garantias_por_telefone() é chamada publicamente (sem login) e
-- hoje o rate-limit por IP (registrar_tentativa_consulta_garantia) só é
-- aplicado pela página Next.js antes de chamar o RPC — quem chamasse o RPC
-- direto (via /rest/v1/rpc, sem passar pela página) pulava o limite
-- inteiro e podia tentar enumerar telefones sem travas. Troca a assinatura
-- pra exigir p_ip (sem default) e aplica o mesmo rate-limit dentro da
-- própria função — assim mesmo quem chama o RPC direto esbarra no limite.
drop function if exists public.consultar_garantias_por_telefone(text);

create function public.consultar_garantias_por_telefone(p_telefone text, p_ip text)
returns table (
  os_id uuid,
  numero integer,
  equipamento_tipo text,
  equipamento_marca text,
  data_finalizacao date,
  data_expiracao timestamptz,
  status_garantia text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(trim(p_ip), '') = '' or not public.registrar_tentativa_consulta_garantia(p_ip) then
    return;
  end if;

  return query
    select
      v.os_id,
      v.numero,
      v.equipamento_tipo,
      v.equipamento_marca,
      v.data_finalizacao,
      v.data_expiracao,
      v.status_garantia
    from public.vw_garantias v
    join public.clientes c on c.id = v.cliente_id
    where length(regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g')) >= 10
      and regexp_replace(c.telefone, '\D', '', 'g') = regexp_replace(p_telefone, '\D', '', 'g')
    order by v.data_finalizacao desc;
end;
$$;

grant execute on function public.consultar_garantias_por_telefone(text, text) to anon, authenticated;
