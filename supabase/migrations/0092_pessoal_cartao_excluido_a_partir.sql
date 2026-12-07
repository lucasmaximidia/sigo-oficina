-- Financeiro Pessoal: exclusão de cartão "a partir de um mês" — diferente
-- de apagar o cartão de vez, que destruiria o histórico de meses já
-- fechados. Guarda só o mês de corte: a partir dele (inclusive) o cartão
-- some das telas; meses anteriores continuam intactos, com seus
-- lançamentos e fatura.
alter table public.pessoal_cartoes
  add column excluido_a_partir_mes date;
