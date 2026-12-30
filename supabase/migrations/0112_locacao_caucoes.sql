-- Registro do pagamento/devolução da caução de R$250 (ver Cláusula 4-A/5-A
-- do contrato, lib/locacao-contrato-texto.ts). Não é uma cobrança/dívida do
-- cliente (não entra em saldo em caixa, a receber ou relatórios financeiros)
-- — é só um comprovante interno de que a caução foi paga e de como ela foi
-- devolvida/retida na entrega, com o id da transação quando pago no cartão.
create table public.locacao_caucoes (
  id uuid primary key default gen_random_uuid(),
  aluguel_id uuid not null unique references public.locacao_alugueis(id) on delete cascade,
  valor numeric(10,2) not null default 250,
  forma_pagamento text not null check (forma_pagamento in ('pix', 'cartao')),
  id_transacao text,
  pago_em timestamptz not null default now(),
  devolvido_em timestamptz,
  valor_devolvido numeric(10,2),
  motivo_retencao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.locacao_caucoes enable row level security;
create policy "Acesso total para usuarios autenticados" on public.locacao_caucoes
  for all to authenticated using (true) with check (true);
