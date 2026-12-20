-- Fase B do módulo KIDS: cartão pela Mercado Pago Point Pro 3 (Orders API).
-- "cartao" é a cobrança automática enviada pelo SIGO à maquininha; a antiga
-- "maquininha" vira o fallback manual (operador digita o valor na própria
-- maquininha e só confirma no SIGO), usado quando a Pro 3 está fora do ar.
alter table public.kids_pagamentos
  drop constraint if exists kids_pagamentos_forma_pagamento_check;
alter table public.kids_pagamentos
  add constraint kids_pagamentos_forma_pagamento_check
  check (forma_pagamento in ('pix', 'dinheiro', 'maquininha', 'misto', 'cartao'));

-- "recusado": cartão recusado na maquininha (crédito/débito negado) -- não é
-- a mesma coisa que "expirado" (ninguém tentou pagar a tempo).
alter table public.kids_pagamentos
  drop constraint if exists kids_pagamentos_status_check;
alter table public.kids_pagamentos
  add constraint kids_pagamentos_status_check
  check (status in ('aguardando', 'pago', 'recusado', 'expirado', 'cancelamento_solicitado', 'cancelado'));

-- id da order criada na API do Mercado Pago (cartão) -- equivalente ao
-- provedor_pagamento_id que o Pix já usa, mas o Orders API da Point
-- trabalha com "order" em vez de "payment" direto.
alter table public.kids_pagamentos add column if not exists provedor_order_id text;

create table if not exists public.kids_terminais (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  -- Preenchidos pela configuração em /locacao/kids > Maquininhas: a loja e o
  -- caixa são criados uma vez pela API; o terminal_id só existe depois que a
  -- Pro 3 for vinculada ao caixa pelo app do Mercado Pago e a gente listar os
  -- terminais daquele caixa.
  store_id text,
  pos_id text,
  terminal_id text,
  modo text not null default 'STANDALONE' check (modo in ('STANDALONE', 'PDV')),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.kids_terminais is 'Maquininhas Point Pro 3 cadastradas (Fase B). Um caixa (pos_id) por maquininha.';

alter table public.kids_terminais enable row level security;

-- Só admin mexe aqui -- o operador nunca escolhe maquininha, só carrinho e
-- forma de pagamento; qual terminal recebe a cobrança é decidido no servidor.
create policy "Admin gerencia terminais kids" on public.kids_terminais for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.ativo))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.ativo));

-- Referência interna à maquininha usada (nullable: nem todo pagamento é de
-- cartão). FK pra kids_terminais, não o terminal_id "cru" do Mercado Pago --
-- isso deixa trocar/reconfigurar a maquininha sem perder o histórico.
alter table public.kids_pagamentos add column if not exists terminal_id uuid references public.kids_terminais(id);
