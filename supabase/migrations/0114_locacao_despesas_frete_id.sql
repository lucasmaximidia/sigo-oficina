alter table public.locacao_despesas
  add column frete_id uuid unique references public.fretes(id) on delete cascade;
