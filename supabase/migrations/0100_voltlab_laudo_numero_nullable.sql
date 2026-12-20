-- Laudo Avulso (sem O.S.) nunca tem "numero" (só avulso_numero) — a coluna
-- ficou NOT NULL sem default desde a migração 0098, o que quebrava
-- silenciosamente o insert do laudo Avulso em app/api/voltlab/testador/route.ts
-- (a ação "iniciar" devolvia laudo_numero vazio pra um teste sem O.S.).
alter table public.voltlab_laudos alter column numero drop not null;
