-- Financeiro Pessoal: permite marcar um item de Carro/Dízimo/Extras como
-- "fixo" (mesmo conceito que já existe em Contas Fixas por natureza, e nos
-- lançamentos de cartão via eh_fixa) — pra ele se repetir sozinho todo mês
-- em vez de depender do botão manual "Copiar do mês anterior", que não
-- protege contra duplicata.
alter table public.pessoal_itens_mes add column eh_fixa boolean not null default false;
