-- Toda OS da VoltLab já nasce com o seu laudo técnico (um "espaço aberto",
-- pendente até ser preenchido). Um laudo por OS, com o MESMO número da OS.
--
-- 1. numero do laudo = numero da OS (deixa de ser identity, vem por trigger)
-- 2. no máximo um laudo por OS (unique os_id)
-- 3. apagar a OS apaga o laudo junto (antes o laudo travava a exclusão)
-- 4. trigger em ordens_servico cria o laudo pendente ao abrir OS da VoltLab,
--    já com data de entrada, defeito relatado, modelo e nº de série da OS
-- 5. cria o laudo pendente para as OS da VoltLab que ainda não têm

alter table public.voltlab_laudos alter column numero drop identity if exists;

update public.voltlab_laudos l
set numero = os.numero
from public.ordens_servico os
where os.id = l.os_id and l.numero <> os.numero;

alter table public.voltlab_laudos
  add constraint voltlab_laudos_os_id_key unique (os_id);

alter table public.voltlab_laudos drop constraint voltlab_laudos_os_id_fkey;
alter table public.voltlab_laudos
  add constraint voltlab_laudos_os_id_fkey
  foreign key (os_id) references public.ordens_servico(id) on delete cascade;

create or replace function public.atribuir_numero_laudo()
returns trigger
language plpgsql
as $$
begin
  if new.numero is null then
    select os.numero into new.numero from public.ordens_servico os where os.id = new.os_id;
  end if;
  return new;
end;
$$;

drop trigger if exists atribuir_numero_laudo_trigger on public.voltlab_laudos;
create trigger atribuir_numero_laudo_trigger
  before insert on public.voltlab_laudos
  for each row execute function public.atribuir_numero_laudo();

create or replace function public.criar_laudo_pendente_da_os(p_os_id uuid)
returns void
language plpgsql
as $$
begin
  insert into public.voltlab_laudos (os_id, numero, data_entrada, defeito_relatado, modelo_referencia, numero_serie)
  select os.id,
         os.numero,
         (os.data_entrada at time zone 'America/Sao_Paulo')::date,
         upper(nullif(trim(os.problema_relatado), '')),
         upper(nullif(trim(concat_ws(' ', e.marca, e.modelo)), '')),
         upper(nullif(trim(e.numero_serie), ''))
  from public.ordens_servico os
  left join public.equipamentos e on e.id = os.equipamento_id
  where os.id = p_os_id and os.unidade = 'voltlab'
  on conflict (os_id) do nothing;
end;
$$;

create or replace function public.criar_laudo_pendente_trigger()
returns trigger
language plpgsql
as $$
begin
  if new.unidade = 'voltlab' then
    perform public.criar_laudo_pendente_da_os(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists criar_laudo_pendente_trigger on public.ordens_servico;
create trigger criar_laudo_pendente_trigger
  after insert or update of unidade on public.ordens_servico
  for each row execute function public.criar_laudo_pendente_trigger();

select public.criar_laudo_pendente_da_os(os.id)
from public.ordens_servico os
where os.unidade = 'voltlab'
  and not exists (select 1 from public.voltlab_laudos l where l.os_id = os.id);
