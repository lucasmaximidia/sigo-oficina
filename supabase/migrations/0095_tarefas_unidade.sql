-- Tarefas ("O que fazer hoje" no Dashboard) sempre foram uma lista única
-- compartilhada por toda a empresa. Passa a ser uma lista por unidade, como
-- o resto do sistema (OS, vendas, orçamentos) — registros antigos (de antes
-- da VoltLab existir) ficam com a Oficina.
alter table public.tarefas
  add column unidade text not null default 'oficina';

alter table public.tarefas
  drop constraint if exists tarefas_unidade_check;
alter table public.tarefas
  add constraint tarefas_unidade_check check (unidade in ('oficina', 'voltlab'));
