-- =====================================================================
--  Carrinhos (ESP32) - parte 6: cartão CARGA (firmware 2.5)
--  - cartão novo: com o carrinho parado, liga o relé só pra carregar a
--    bateria. Não é aluguel: não conta tempo, não entra no faturamento,
--    não mexe no horímetro nem na sequência (uid) dos aluguéis.
--  - trava de segurança por queda de tensão (carregador tirado do carrinho
--    andando) e configuração de tela por carrinho.
--  - histórico de cargas em tabela própria (carrinho_cargas), separada de
--    locacao_dispositivo_sessoes.
--  Mesmos padrões de dispositivo_heartbeat_v3 / dispositivo_registrar_sessao_v2:
--  auth por device_token, security definer, search_path fixo, grants anon.
-- =====================================================================

-- 1) Configuração do cartão CARGA por carrinho + status ao vivo -----------
alter table public.locacao_dispositivos
  add column if not exists carga_habilitada boolean not null default true,
  add column if not exists carga_tela text not null default 'barras',
  add column if not exists carga_queda_v numeric(4,1) not null default 1.5,
  add column if not exists carga_queda_s integer not null default 20,
  add column if not exists carga_retomar boolean not null default true,
  add column if not exists carga_cheia_v numeric(4,1) not null default 0,
  add column if not exists carregando boolean not null default false,
  add column if not exists carregando_desde timestamptz;

alter table public.locacao_dispositivos
  drop constraint if exists locacao_dispositivos_carga_tela_check,
  drop constraint if exists locacao_dispositivos_carga_queda_v_check,
  drop constraint if exists locacao_dispositivos_carga_queda_s_check,
  drop constraint if exists locacao_dispositivos_carga_cheia_v_check;
alter table public.locacao_dispositivos
  add constraint locacao_dispositivos_carga_tela_check
    check (carga_tela in ('barras', 'tensao', 'porcentagem', 'tempo')),
  add constraint locacao_dispositivos_carga_queda_v_check
    check (carga_queda_v between 0 and 10),
  add constraint locacao_dispositivos_carga_queda_s_check
    check (carga_queda_s between 5 and 600),
  add constraint locacao_dispositivos_carga_cheia_v_check
    check (carga_cheia_v between 0 and 60);

comment on column public.locacao_dispositivos.carga_habilitada is 'Se o cartão CARGA funciona neste carrinho (ex: carrinho 03/quadriciclo não mede bateria)';
comment on column public.locacao_dispositivos.carga_tela is 'barras | tensao | porcentagem | tempo — o que o visor mostra durante a carga, além dos tracinhos';
comment on column public.locacao_dispositivos.carga_queda_v is 'Trava: volts abaixo do pico atingido na carga que encerram a carga sozinhos. 0 = trava desligada';
comment on column public.locacao_dispositivos.carga_queda_s is 'Trava: segundos seguidos de queda de tensão pra disparar';
comment on column public.locacao_dispositivos.carga_retomar is 'Se true, uma queda de energia durante a carga é retomada ao voltar; se false, a carga é encerrada (motivo energia)';
comment on column public.locacao_dispositivos.carga_cheia_v is '0 = não mostra "CHEIA" (só aviso — quem termina a carga é o carregador)';
comment on column public.locacao_dispositivos.carregando is 'Status ao vivo: true enquanto o cartão CARGA está ativo neste carrinho';
comment on column public.locacao_dispositivos.carregando_desde is 'Preenchido quando carregando passa de false pra true; limpo quando volta a false';

-- Carrinho 03 (quadriciclo) não mede bateria — nasce com o cartão desligado.
update public.locacao_dispositivos set carga_habilitada = false where numero_carrinho = 3;

-- 2) Histórico de cargas ----------------------------------------------------
create table if not exists public.carrinho_cargas (
  id uuid primary key default gen_random_uuid(),
  carrinho_id uuid not null references public.locacao_dispositivos(id) on delete cascade,
  uid text not null unique,                                  -- "<mac>-C<seq>", prefixo C separa da sequência dos aluguéis
  iniciado_em timestamptz,                                   -- pode ser nulo (relógio não acertado)
  finalizado_em timestamptz,
  minutos integer not null,
  tensao_inicio numeric(5,1),
  tensao_fim numeric(5,1),
  motivo text not null check (motivo in ('fim', 'queda_tensao', 'energia')),
  recebido_em timestamptz not null default now()
);
create index if not exists carrinho_cargas_carrinho_idx
  on public.carrinho_cargas(carrinho_id, recebido_em desc);

alter table public.carrinho_cargas enable row level security;
drop policy if exists "Leitura para usuarios autenticados" on public.carrinho_cargas;
create policy "Leitura para usuarios autenticados" on public.carrinho_cargas
  for select to authenticated using (true);
-- Sem policy de insert/update/delete para authenticated: só a RPC
-- dispositivo_registrar_carga (security definer) grava aqui.

-- 3) Heartbeat v4: tudo o que o v3 faz + grava status da carga -------------
create or replace function public.dispositivo_heartbeat_v4(
  p_device_token uuid,
  p_firmware_versao text,
  p_tensao_bateria numeric,
  p_horimetro_minutos integer,
  p_contador_15min integer,
  p_contador_5min integer,
  p_contador_livre integer,
  p_fila_pendente integer,
  p_comando_executado bigint,
  p_em_uso boolean,
  p_carregando boolean default false
) returns table (
  minutos_cartao_15min integer,
  minutos_cartao_5min integer,
  firmware_versao_alvo text,
  firmware_url text,
  tempo_max_min integer,
  livre_max_min integer,
  bateria_minima numeric,
  bateria_aviso numeric,
  comando text,
  comando_id bigint,
  redes jsonb,
  redes_hash text,
  pausa_max_min integer,
  tipo_bateria text,
  carga_habilitada boolean,
  carga_tela text,
  carga_queda_v numeric,
  carga_queda_s integer,
  carga_retomar boolean,
  carga_cheia_v numeric
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  -- Valida o token ANTES de qualquer coisa, de forma explícita: um JOIN com
  -- uma segunda fonte vazia (a config da carga) pode fazer o planner pular
  -- a chamada do heartbeat_v3 abaixo e nunca disparar a exceção dele —
  -- testado e confirmado durante a implementação.
  select d.id into v_id from public.locacao_dispositivos d where d.device_token = p_device_token;
  if v_id is null then
    raise exception 'Dispositivo nao encontrado';
  end if;

  update public.locacao_dispositivos d
  set carregando = coalesce(p_carregando, false),
      carregando_desde = case
        when coalesce(p_carregando, false) and not d.carregando then now()
        when not coalesce(p_carregando, false) then null
        else d.carregando_desde
      end,
      updated_at = now()
  where d.id = v_id;

  return query
    select h.minutos_cartao_15min, h.minutos_cartao_5min, h.firmware_versao_alvo, h.firmware_url,
           h.tempo_max_min, h.livre_max_min, h.bateria_minima, h.bateria_aviso,
           h.comando, h.comando_id, h.redes, h.redes_hash, h.pausa_max_min, h.tipo_bateria,
           d.carga_habilitada, d.carga_tela, d.carga_queda_v, d.carga_queda_s, d.carga_retomar, d.carga_cheia_v
    from public.dispositivo_heartbeat_v3(
           p_device_token, p_firmware_versao, p_tensao_bateria, p_horimetro_minutos,
           p_contador_15min, p_contador_5min, p_contador_livre, p_fila_pendente,
           p_comando_executado, p_em_uso) h,
         public.locacao_dispositivos d
    where d.id = v_id;
end;
$$;

revoke all on function public.dispositivo_heartbeat_v4(uuid, text, numeric, integer, integer, integer, integer, integer, bigint, boolean, boolean) from public;
grant execute on function public.dispositivo_heartbeat_v4(uuid, text, numeric, integer, integer, integer, integer, integer, bigint, boolean, boolean) to anon, authenticated;

-- 4) Registro de uma carga encerrada -----------------------------------------
create or replace function public.dispositivo_registrar_carga(
  p_device_token uuid,
  p_uid text,
  p_iniciado_em timestamptz,
  p_finalizado_em timestamptz,
  p_minutos integer,
  p_tensao_inicio numeric,
  p_tensao_fim numeric,
  p_motivo text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_carrinho_id uuid;
begin
  select d.id into v_carrinho_id
  from public.locacao_dispositivos d
  where d.device_token = p_device_token;

  if v_carrinho_id is null then
    raise exception 'Dispositivo nao encontrado';
  end if;

  insert into public.carrinho_cargas
    (carrinho_id, uid, iniciado_em, finalizado_em, minutos, tensao_inicio, tensao_fim, motivo)
  values
    (v_carrinho_id, p_uid, p_iniciado_em, p_finalizado_em, p_minutos, p_tensao_inicio, p_tensao_fim, p_motivo)
  on conflict (uid) do nothing;     -- reenvio da mesma carga nao duplica
end;
$$;

revoke all on function public.dispositivo_registrar_carga(uuid, text, timestamptz, timestamptz, integer, numeric, numeric, text) from public;
grant execute on function public.dispositivo_registrar_carga(uuid, text, timestamptz, timestamptz, integer, numeric, numeric, text) to anon, authenticated;
