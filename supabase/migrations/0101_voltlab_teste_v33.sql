-- COMPLEMENTO v3.3: novos tipos de teste (rapido, capacidade_pulsos) e
-- campos adicionais gravados pela placa no finalizar() (resistencia
-- interna, queda a 1C, conclusoes, pulsos de capacidade etc.)

alter table public.voltlab_testes drop constraint voltlab_testes_tipo_teste_check;
alter table public.voltlab_testes add constraint voltlab_testes_tipo_teste_check
  check (tipo_teste in ('capacidade', 'dinamico', 'rapido', 'capacidade_pulsos'));

alter table public.voltlab_testes
  add column corrente_pulso_a numeric(10, 2),
  add column tensao_cel_inicial_v numeric(6, 3),
  add column carregada_no_inicio boolean,
  add column ir_incerteza_mohm integer,
  add column queda_1c_cel_v numeric(6, 3),
  add column classe_resistencia text check (classe_resistencia in ('boa', 'elevada', 'alta')),
  add column bms_tensao_v numeric(6, 3),
  add column conclusoes jsonb,
  add column pulsos_capacidade jsonb;
