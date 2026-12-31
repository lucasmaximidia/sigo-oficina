-- Caução também pode ser paga em dinheiro, não só PIX/cartão.
alter table public.locacao_caucoes drop constraint locacao_caucoes_forma_pagamento_check;
alter table public.locacao_caucoes add constraint locacao_caucoes_forma_pagamento_check
  check (forma_pagamento in ('pix', 'cartao', 'dinheiro'));
