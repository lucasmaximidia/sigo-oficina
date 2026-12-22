-- CEP do cliente. Sem ele a Notaas/SEFIN rejeita a emissão de NFS-e com
-- E0240 (CEP não existe ou não pertence ao município informado) sempre que
-- o cadastro do cliente tem endereço mas nenhum CEP — comum em zona rural,
-- onde o endereço textual existe mas não tem CEP próprio óbvio.
alter table public.clientes
  add column if not exists cep text;
