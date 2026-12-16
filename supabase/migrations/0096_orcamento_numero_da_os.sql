-- Orçamento ligado a uma OS passa a usar o MESMO número da OS.
-- Se a mesma OS tiver mais de um orçamento (refeito depois de achar outro
-- defeito, por exemplo), o seguinte ganha sufixo: #0068, #0068-2, #0068-3...
-- Orçamento avulso (sem OS, fluxo da Oficina) continua na sequência própria.
--
-- "numero" deixa de ser identity e passa a ser preenchido por trigger.
-- Compatível com o código atual: o app nunca envia "numero" no insert.

alter table public.orcamentos alter column numero drop identity if exists;

alter table public.orcamentos add column if not exists revisao integer not null default 1;

create or replace function public.atribuir_numero_orcamento()
returns trigger
language plpgsql
as $$
begin
  if new.numero is null then
    if new.os_id is not null then
      select os.numero into new.numero
      from public.ordens_servico os
      where os.id = new.os_id;

      select coalesce(max(o.revisao), 0) + 1 into new.revisao
      from public.orcamentos o
      where o.os_id = new.os_id;
    else
      select coalesce(max(o.numero), 0) + 1 into new.numero
      from public.orcamentos o
      where o.os_id is null;

      new.revisao := 1;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists atribuir_numero_orcamento_trigger on public.orcamentos;
create trigger atribuir_numero_orcamento_trigger
  before insert on public.orcamentos
  for each row execute function public.atribuir_numero_orcamento();
