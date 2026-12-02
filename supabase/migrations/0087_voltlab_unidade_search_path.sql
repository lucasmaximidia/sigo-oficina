-- As 4 funções de trigger criadas pela migration anterior (0086) ficaram
-- sem "set search_path", diferente da convenção do resto do projeto — o
-- advisor de segurança do Supabase aponta isso (function_search_path_mutable).
alter function public.copiar_unidade_da_os() set search_path = public;
alter function public.copiar_unidade_do_orcamento() set search_path = public;
alter function public.copiar_unidade_da_venda() set search_path = public;
alter function public.atribuir_numero_os() set search_path = public;
