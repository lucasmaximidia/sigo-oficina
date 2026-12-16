-- Pagamento misto: parte em Pix (confirmada pelo Mercado Pago) e parte em
-- dinheiro/cartão (confirmada na hora pelo operador) -- pra clientes que
-- dividem o valor entre as duas formas. `valor` continua sendo o TOTAL (pro
-- resto do app que já lê essa coluna); valor_pix/valor_outro/forma_outro só
-- são preenchidos quando forma_pagamento = 'misto'.
alter table public.kids_pagamentos
  drop constraint if exists kids_pagamentos_forma_pagamento_check;
alter table public.kids_pagamentos
  add constraint kids_pagamentos_forma_pagamento_check
  check (forma_pagamento in ('pix', 'dinheiro', 'maquininha', 'misto'));

alter table public.kids_pagamentos add column if not exists valor_pix numeric(10,2);
alter table public.kids_pagamentos add column if not exists valor_outro numeric(10,2);
alter table public.kids_pagamentos
  add column if not exists forma_outro text check (forma_outro in ('dinheiro', 'maquininha'));
