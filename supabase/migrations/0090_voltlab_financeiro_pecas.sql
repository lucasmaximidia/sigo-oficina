-- VoltLab Etapa 3: financeiro da VoltLab dentro do caixa da Locação +
-- fluxo de compra de peça (2 modos) + custo por peça com frete rateado.
--
-- A VoltLab não tem caixa próprio: o dinheiro é o mesmo da Locação (mesma
-- gaveta/conta). Por isso pagamentos de OS/PDV da VoltLab viram uma
-- "entrada" e compras de peça viram uma "despesa" nas tabelas que a
-- Locação já usa pro caixa dela (locacao_outras_entradas / locacao_despesas)
-- — `origem` marca que aquela linha é da VoltLab (pra separar nos
-- relatórios) e as colunas de referência (os_pagamento_id, venda_id)
-- deixam a entrada ser removida sozinha (on delete cascade) se o pagamento
-- de origem for apagado.

alter table public.locacao_outras_entradas
  add column origem text not null default 'manual' check (origem in ('manual', 'voltlab')),
  add column os_pagamento_id uuid references public.os_pagamentos(id) on delete cascade,
  add column venda_id uuid references public.vendas_pdv(id);

create unique index locacao_outras_entradas_os_pagamento_id_key
  on public.locacao_outras_entradas(os_pagamento_id) where os_pagamento_id is not null;
create unique index locacao_outras_entradas_venda_id_key
  on public.locacao_outras_entradas(venda_id) where venda_id is not null;

alter table public.locacao_despesas
  add column origem text not null default 'manual' check (origem in ('manual', 'voltlab'));

-- Compras de peça da VoltLab: Modo 1 (pagar agora e lançar no estoque
-- junto) grava com status 'recebida' e já vincula entrada_estoque_id.
-- Modo 2 (compra paga antes de chegar) grava com status
-- 'aguardando_chegada' e entrada_estoque_id nulo; quando a peça chega,
-- confirmarChegadaCompra (lib/voltlab-pecas-actions.ts) cria a entrada
-- de estoque e só então preenche entrada_estoque_id — sem lançar despesa
-- de novo, já que o dinheiro já tinha saído na hora da compra.
create table public.voltlab_compras_pecas (
  id uuid primary key default gen_random_uuid(),
  peca_id uuid not null references public.pecas(id),
  quantidade numeric(10,2) not null check (quantidade > 0),
  valor_unitario numeric(10,2) not null check (valor_unitario >= 0),
  frete numeric(10,2) not null default 0,
  loja_id uuid references public.lojas_parceiras(id),
  numero_nf text,
  data_compra date not null default current_date,
  forma_pagamento text,
  status text not null default 'recebida' check (status in ('aguardando_chegada', 'recebida')),
  data_chegada date,
  entrada_estoque_id uuid references public.entradas_estoque(id) on delete set null,
  despesa_id uuid references public.locacao_despesas(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.voltlab_compras_pecas enable row level security;
create policy "Acesso total para usuarios autenticados" on public.voltlab_compras_pecas
  for all to authenticated using (true) with check (true);

-- Custo por peça com frete rateado: entradas_estoque ganha um campo de
-- frete da compra, dividido entre as unidades compradas na hora de
-- atualizar pecas.preco_custo (ver lib/voltlab-pecas-actions.ts). Column
-- genérica (não só VoltLab), mas por ora só o fluxo novo da VoltLab a usa —
-- o fluxo antigo da Oficina continua com frete 0 (comportamento idêntico
-- a antes).
alter table public.entradas_estoque add column frete numeric(10,2) not null default 0;

-- Vincula o item de orçamento à peça de origem (quando veio do estoque),
-- só pra poder mostrar custo + margem no orçamento da VoltLab — orçamento
-- não baixa estoque, então isso é só rastreabilidade/exibição, não afeta
-- o fluxo existente.
alter table public.orcamento_itens add column peca_id uuid references public.pecas(id);
