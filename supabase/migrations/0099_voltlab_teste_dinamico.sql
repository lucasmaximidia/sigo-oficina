-- Testador v3.1 (firmware): novo tipo de teste "dinamico" (~10 min, varia a
-- corrente sozinho em degraus + pulsos) ao lado do "capacidade" já existente.
-- Contrato fixo pelo usuário — só acréscimos, nada do que existe muda (ver
-- app/api/voltlab/testador/route.ts).

alter table public.voltlab_testes drop constraint voltlab_testes_tipo_teste_check;
alter table public.voltlab_testes add constraint voltlab_testes_tipo_teste_check
  check (tipo_teste in ('capacidade', 'dinamico'));

alter table public.voltlab_testes drop constraint voltlab_testes_motivo_fim_check;
alter table public.voltlab_testes add constraint voltlab_testes_motivo_fim_check
  check (motivo_fim in ('corte', 'dl24', 'tempo', 'manual', 'erro', 'completo', 'bms'));

alter table public.voltlab_testes drop constraint voltlab_testes_resultado_check;
alter table public.voltlab_testes add constraint voltlab_testes_resultado_check
  check (resultado in ('aprovada', 'atencao', 'reprovada', 'incompleto', 'informativo'));

-- Campos exclusivos do teste dinâmico (sempre opcionais — o teste de
-- capacidade não os usa, exceto tensao_repouso_v/tensao_recuperacao_v, que
-- os dois tipos podem preencher).
alter table public.voltlab_testes
  add column tensao_repouso_v numeric(6, 3),
  add column tensao_recuperacao_v numeric(6, 3),
  add column ir_mohm integer,
  add column queda_max_v numeric(6, 3),
  add column corrente_min_a numeric(10, 2),
  add column corrente_max_a numeric(10, 2),
  add column bms_cortou boolean not null default false,
  add column bms_corrente_a numeric(10, 2),
  add column degraus jsonb,
  add column pulsos jsonb;
