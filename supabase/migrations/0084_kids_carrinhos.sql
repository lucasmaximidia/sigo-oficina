create table if not exists public.kids_carrinhos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  -- Alguns brinquedos (quadriciclo) ainda não têm o timer/rastreador ESP32
  -- instalado — esse campo distingue quem pode entrar na conferência
  -- automática por sequência (Fase 3) de quem fica só como etiqueta no
  -- pagamento, sem checagem automática.
  tem_rastreador boolean not null default true,
  ativo boolean not null default true,
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.kids_carrinhos (nome, tem_rastreador, ordem) values
  ('Carrinho 1', true, 1),
  ('Carrinho 2', true, 2),
  ('Quadriciclo', false, 3)
on conflict do nothing;

alter table public.kids_carrinhos enable row level security;

create policy "Admin gerencia carrinhos kids" on public.kids_carrinhos for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.ativo))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.ativo));

create policy "Operador le carrinhos ativos" on public.kids_carrinhos for select to authenticated
  using (ativo = true);

-- Nullable: pagamentos já existentes (antes dessa escolha existir) ficam
-- sem carrinho conhecido, sem quebrar nada.
alter table public.kids_pagamentos add column if not exists carrinho_id uuid references public.kids_carrinhos(id);
