-- Testador de baterias VoltLab (ESP32 + carga eletrônica DL24 na bancada).
-- Contrato de API fixo pelo usuário (firmware já pronto) — ver
-- app/api/voltlab/testador/route.ts. O testador nunca acessa o Supabase
-- diretamente: fala só com essa rota do Next.js (service role por trás),
-- autenticado por uma chave fixa (TESTADOR_KEY, variável de ambiente da
-- Vercel), não pelo login do SIGO nem pela anon key do Supabase.

create table public.voltlab_testes (
  id uuid primary key, -- gerado pelo firmware (placa), não pelo banco
  os_id uuid references public.ordens_servico(id) on delete set null,
  laudo_id uuid references public.voltlab_laudos(id) on delete set null,
  laudo_numero text,
  tipo_bateria text check (tipo_bateria in ('ferramenta', 'bike', 'scooter', 'projeto')),
  quimica text check (quimica in ('li-ion', 'lifepo4')),
  serie integer,
  paralelo integer,
  cap_nominal_ah numeric(10, 2),
  tipo_teste text not null default 'capacidade' check (tipo_teste in ('capacidade')),
  corrente_a numeric(10, 2),
  corte_v numeric(10, 2),
  limite_min integer,
  status text not null default 'em_andamento' check (status in ('em_andamento', 'pausado', 'concluido')),
  motivo_fim text check (motivo_fim in ('corte', 'dl24', 'tempo', 'manual', 'erro')),
  iniciado_em timestamptz not null default now(),
  finalizado_em timestamptz,
  cap_mah numeric(10, 2),
  energia_wh numeric(10, 2),
  duracao_s integer,
  temp_max_c numeric(6, 2),
  tensao_inicial_v numeric(6, 3),
  tensao_final_v numeric(6, 3),
  corrente_media_a numeric(10, 3),
  saude_pct numeric(6, 2),
  resultado text check (resultado in ('aprovada', 'atencao', 'reprovada', 'incompleto')),
  bat_res_mohm numeric(10, 2),
  ultima_atualizacao timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index voltlab_testes_os_id_idx on public.voltlab_testes(os_id);
create index voltlab_testes_laudo_id_idx on public.voltlab_testes(laudo_id);

alter table public.voltlab_testes enable row level security;
create policy "Acesso total para usuarios autenticados" on public.voltlab_testes
  for all to authenticated using (true) with check (true);

-- Curva de descarga. Chave única (teste_id, t_s) — o firmware pode reenviar
-- o mesmo ponto depois de uma queda de Wi-Fi, e isso deve ser ignorado, não
-- duplicado nem dar erro.
create table public.voltlab_testes_leituras (
  id bigint generated always as identity primary key,
  teste_id uuid not null references public.voltlab_testes(id) on delete cascade,
  t_s integer not null,
  tensao_v numeric(6, 3),
  corrente_a numeric(10, 3),
  mah numeric(10, 2),
  wh numeric(10, 3),
  temp_c numeric(6, 2),
  unique (teste_id, t_s)
);

create index voltlab_testes_leituras_teste_id_idx on public.voltlab_testes_leituras(teste_id, t_s);

alter table public.voltlab_testes_leituras enable row level security;
create policy "Acesso total para usuarios autenticados" on public.voltlab_testes_leituras
  for all to authenticated using (true) with check (true);

-- Fila de comandos pausar/continuar enviados pelo SIGO — o firmware consulta
-- no heartbeat e confirma com comando_ok.
create table public.voltlab_testador_comandos (
  id uuid primary key default gen_random_uuid(),
  teste_id uuid not null references public.voltlab_testes(id) on delete cascade,
  tipo text not null check (tipo in ('pausar', 'continuar')),
  status text not null default 'pendente' check (status in ('pendente', 'executado', 'falhou')),
  detalhe text,
  criado_por uuid references auth.users(id),
  criado_em timestamptz not null default now(),
  executado_em timestamptz
);

create index voltlab_testador_comandos_teste_id_idx on public.voltlab_testador_comandos(teste_id, status);

alter table public.voltlab_testador_comandos enable row level security;
create policy "Acesso total para usuarios autenticados" on public.voltlab_testador_comandos
  for all to authenticated using (true) with check (true);

-- Uma linha por testador físico (hoje só "bancada-1") — atualizada a cada
-- heartbeat, pra tela "Ao vivo" saber se está online e em que estado.
create table public.voltlab_testador_status (
  testador text primary key,
  online_em timestamptz,
  firmware text,
  rssi integer,
  estado text check (estado in ('livre', 'em_teste', 'pausado')),
  teste_id uuid references public.voltlab_testes(id) on delete set null,
  tensao_v numeric(6, 3),
  corrente_a numeric(10, 3)
);

alter table public.voltlab_testador_status enable row level security;
create policy "Acesso total para usuarios autenticados" on public.voltlab_testador_status
  for all to authenticated using (true) with check (true);

-- Laudo "Avulso": teste de bancada sem OS vinculada (ex.: bateria trazida só
-- pra diagnóstico, sem abrir OS ainda). Numeração própria, independente da
-- numeração por OS — "Avulso 01", "Avulso 02"... Link público por QR code.
alter table public.voltlab_laudos
  alter column os_id drop not null,
  add column avulso_numero bigint unique,
  add column token_publico uuid not null default gen_random_uuid() unique;

create or replace function public.atribuir_numero_laudo()
returns trigger
language plpgsql
as $$
begin
  if new.os_id is not null then
    if new.numero is null then
      select os.numero into new.numero from public.ordens_servico os where os.id = new.os_id;
    end if;
  elsif new.avulso_numero is null then
    select coalesce(max(avulso_numero), 0) + 1 into new.avulso_numero from public.voltlab_laudos;
  end if;
  return new;
end;
$$;

-- Faixas de saúde (verde/amarela) que definem o resultado do teste, e o
-- identificador do testador (pra quando houver mais de uma bancada).
alter table public.configuracoes_unidade
  add column voltlab_faixa_verde_pct numeric(5, 2) not null default 80,
  add column voltlab_faixa_amarela_pct numeric(5, 2) not null default 60,
  add column voltlab_testador_id text not null default 'bancada-1';

-- Página pública /laudo/[token] (sem login, via QR code na etiqueta) — só os
-- campos técnicos do laudo + do teste de bancada vinculado, sem telefone,
-- sem valores em dinheiro. Mesmo padrão de verificar_garantia (0029).
create or replace function public.obter_laudo_publico(p_token uuid)
returns table (
  numero bigint,
  avulso_numero bigint,
  data_teste date,
  equipamento_tipo text,
  modelo_referencia text,
  configuracao text,
  tipo_celula text,
  numero_celulas integer,
  capacidade_nominal numeric,
  conclusao text,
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
  nome_empresa text,
  logo_url text
)
language sql
security definer
set search_path = public
stable
as $$
  select
    l.numero,
    l.avulso_numero,
    l.data_teste,
    l.equipamento_tipo,
    l.modelo_referencia,
    l.configuracao,
    l.tipo_celula,
    l.numero_celulas,
    l.capacidade_nominal,
    l.conclusao,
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
    cfg.nome_empresa,
    cfg.logo_url
  from public.voltlab_laudos l
  left join public.voltlab_testes t on t.laudo_id = l.id
  left join public.configuracoes_unidade cfg on cfg.unidade = 'voltlab'
  where l.token_publico = p_token;
$$;

grant execute on function public.obter_laudo_publico(uuid) to anon, authenticated;
