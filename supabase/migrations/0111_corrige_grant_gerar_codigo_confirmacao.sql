-- create function concede EXECUTE a PUBLIC por padrão do Postgres — o grant
-- "to authenticated" da migration anterior não revogou isso, deixando
-- gerar_codigo_confirmacao_contrato chamável por anon também (visto no
-- advisor). Essa função só deve ser chamada pelo app logado (clique em
-- "Enviar link online"); anônimo não pode gerar/trocar o código de ninguém.
revoke execute on function public.gerar_codigo_confirmacao_contrato(uuid) from public, anon;
