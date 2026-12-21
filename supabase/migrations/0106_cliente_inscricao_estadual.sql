-- Inscrição Estadual do cliente. A NFS-e (único tipo de nota emitido pelo
-- sistema, via Notaas) não tem campo estruturado de IE — só Inscrição
-- Municipal, já que IE é imposto estadual (ICMS/NF-e), não municipal
-- (ISS/NFS-e). Por isso a IE entra na nota concatenada nas informações
-- complementares (ver lib/notas-fiscais-core.ts), não como campo dedicado.
alter table public.clientes
  add column if not exists inscricao_estadual text;
