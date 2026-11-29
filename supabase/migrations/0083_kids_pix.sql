create table if not exists public.kids_pix_webhooks (
  id uuid primary key default gen_random_uuid(),
  recebido_em timestamptz not null default now(),
  provedor_pagamento_id text,
  payload jsonb not null,
  processado boolean not null default false,
  erro text
);

create index if not exists kids_pix_webhooks_provedor_pagamento_id_idx
  on public.kids_pix_webhooks (provedor_pagamento_id);

alter table public.kids_pix_webhooks enable row level security;

-- Só o webhook (cliente service-role) grava aqui; não precisa de policy pra
-- usuário autenticado nenhum ler ou escrever.

-- Tela do operador acompanha "aguardando -> pago" via Supabase Realtime, sem
-- recarregar a página.
alter publication supabase_realtime add table public.kids_pagamentos;
