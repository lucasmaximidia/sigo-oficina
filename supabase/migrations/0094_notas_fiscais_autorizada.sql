-- Nota fiscal emitida direto pra uma autorizada (CNPJ digitado na hora, sem
-- vínculo com o cadastro de clientes) -- precisa de campos do tomador que o
-- fluxo de OS/avulsa não guarda (inscrição municipal, telefone, email,
-- endereço completo com CEP/número/complemento) e de parâmetros fiscais
-- próprios dessa emissão (competência, código de tributação nacional, NBS,
-- local de prestação), pra poder reemitir sem digitar tudo de novo.
alter table public.notas_fiscais
  drop constraint if exists notas_fiscais_origem_check;
alter table public.notas_fiscais
  add constraint notas_fiscais_origem_check
  check (origem in ('os', 'venda_pdv', 'avulsa', 'autorizada'));

alter table public.notas_fiscais
  drop constraint if exists notas_fiscais_origem_referencia;
alter table public.notas_fiscais
  add constraint notas_fiscais_origem_referencia check (
    (origem = 'os' and os_id is not null and venda_id is null) or
    (origem = 'venda_pdv' and venda_id is not null and os_id is null) or
    (origem = 'avulsa' and os_id is null and venda_id is null) or
    (origem = 'autorizada' and os_id is null and venda_id is null)
  );

alter table public.notas_fiscais
  add column if not exists tomador_inscricao_municipal text,
  add column if not exists tomador_telefone text,
  add column if not exists tomador_email text,
  add column if not exists tomador_logradouro text,
  add column if not exists tomador_numero text,
  add column if not exists tomador_complemento text,
  add column if not exists tomador_bairro text,
  add column if not exists tomador_cidade text,
  add column if not exists tomador_uf text,
  add column if not exists tomador_cep text,
  add column if not exists competencia text,
  add column if not exists codigo_tributacao_nacional text,
  add column if not exists nbs text,
  add column if not exists local_prestacao_codigo_ibge text;
