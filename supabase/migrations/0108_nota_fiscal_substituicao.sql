-- Substituição de NFS-e (SNNFSE): a nota nova fica vinculada à original que
-- ela substitui, e guarda o código do motivo mandado pra Notaas/SEFIN — só
-- pra exibir na tela e auditar depois, a Notaas é quem de fato valida e
-- vincula fiscalmente as duas notas do lado dela.
alter table public.notas_fiscais
  add column if not exists substitui_nota_id uuid references public.notas_fiscais(id),
  add column if not exists substituicao_codigo_motivo text;
