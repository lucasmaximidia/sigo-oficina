-- Permite somar vários tempos num pagamento só (ex.: 15+5 = 20 min, ou 2x15 =
-- 30 min) sem precisar de um Pix pra cada um. tempo_min/valor na linha
-- continuam sendo o TOTAL (pro resto do app que já lê essas colunas), e
-- `itens` guarda a composição real — importante pra uma futura conferência
-- por tempo (ex.: contar quantos "15 min" entraram no dia, mesmo que tenham
-- vindo combinados dentro de pagamentos maiores).
alter table public.kids_pagamentos add column if not exists itens jsonb;
