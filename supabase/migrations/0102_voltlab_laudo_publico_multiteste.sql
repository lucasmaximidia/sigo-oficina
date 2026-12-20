-- COMPLEMENTO v3.3: obter_laudo_publico passa a devolver uma linha por
-- teste FINALIZADO vinculado ao laudo (mais recente primeiro), em vez de
-- assumir um unico teste por laudo. Um laudo sem nenhum teste concluido
-- ainda devolve uma linha (com as colunas de teste nulas), pra distinguir
-- "laudo existe, sem teste finalizado" de "token inexistente" (zero linhas).
-- Inclui tambem uma curva de descarga downsampled (~80 pontos) pra
-- capacidade/capacidade_pulsos, lida de voltlab_testes_leituras (RLS
-- restringe essa tabela a authenticated; a função é security definer pra
-- expor só esse resumo agregado na página pública).

drop function if exists public.obter_laudo_publico(uuid);

create function public.obter_laudo_publico(p_token uuid)
returns table(
  numero bigint,
  avulso_numero bigint,
  nome_empresa text,
  logo_url text,
  teste_id uuid,
  tipo_teste text,
  finalizado_em timestamptz,
  tipo_bateria text,
  quimica text,
  serie integer,
  paralelo integer,
  cap_nominal_ah numeric,
  cap_mah numeric,
  energia_wh numeric,
  duracao_s integer,
  temp_max_c numeric,
  saude_pct numeric,
  resultado text,
  bat_res_mohm numeric,
  tensao_cel_inicial_v numeric,
  carregada_no_inicio boolean,
  ir_mohm integer,
  ir_incerteza_mohm integer,
  queda_1c_cel_v numeric,
  classe_resistencia text,
  queda_max_v numeric,
  tensao_repouso_v numeric,
  tensao_recuperacao_v numeric,
  corrente_min_a numeric,
  corrente_max_a numeric,
  bms_cortou boolean,
  bms_corrente_a numeric,
  bms_tensao_v numeric,
  conclusoes jsonb,
  degraus jsonb,
  pulsos jsonb,
  pulsos_capacidade jsonb,
  curva jsonb
)
language sql
stable security definer
set search_path to 'public'
as $function$
  select
    l.numero,
    l.avulso_numero,
    cfg.nome_empresa,
    cfg.logo_url,
    t.id,
    t.tipo_teste,
    t.finalizado_em,
    t.tipo_bateria,
    t.quimica,
    t.serie,
    t.paralelo,
    t.cap_nominal_ah,
    t.cap_mah,
    t.energia_wh,
    t.duracao_s,
    t.temp_max_c,
    t.saude_pct,
    t.resultado,
    t.bat_res_mohm,
    t.tensao_cel_inicial_v,
    t.carregada_no_inicio,
    t.ir_mohm,
    t.ir_incerteza_mohm,
    t.queda_1c_cel_v,
    t.classe_resistencia,
    t.queda_max_v,
    t.tensao_repouso_v,
    t.tensao_recuperacao_v,
    t.corrente_min_a,
    t.corrente_max_a,
    t.bms_cortou,
    t.bms_corrente_a,
    t.bms_tensao_v,
    t.conclusoes,
    t.degraus,
    t.pulsos,
    t.pulsos_capacidade,
    case
      when t.tipo_teste in ('capacidade', 'capacidade_pulsos') then (
        select jsonb_agg(jsonb_build_array(sub.t_s, sub.tensao_v, sub.corrente_a) order by sub.t_s)
        from (
          select l2.t_s, l2.tensao_v, l2.corrente_a,
                 row_number() over (order by l2.t_s) as rn,
                 count(*) over () as total
          from public.voltlab_testes_leituras l2
          where l2.teste_id = t.id
        ) sub
        where sub.total <= 80 or sub.rn % greatest(1, sub.total / 80) = 0
      )
      else null
    end as curva
  from public.voltlab_laudos l
  left join public.voltlab_testes t on t.laudo_id = l.id and t.status = 'concluido'
  left join public.configuracoes_unidade cfg on cfg.unidade = 'voltlab'
  where l.token_publico = p_token
  order by t.finalizado_em desc nulls last;
$function$;

grant execute on function public.obter_laudo_publico(uuid) to anon, authenticated;
