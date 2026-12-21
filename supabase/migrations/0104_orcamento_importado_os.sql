-- Marca quando um orçamento aprovado (VoltLab) já teve seus itens
-- importados pra OS vinculada — evita duplicar itens se o botão de
-- importar for clicado mais de uma vez.
alter table public.orcamentos
  add column if not exists importado_os_em timestamptz;
