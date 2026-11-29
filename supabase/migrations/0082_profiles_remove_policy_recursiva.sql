-- A policy "Admin le todos os perfis" (migration 0081) causava recursão
-- infinita: ela faz uma subconsulta em public.profiles dentro de uma policy
-- da própria public.profiles, e o Postgres reavalia TODAS as policies de
-- SELECT da tabela pra essa subconsulta — inclusive ela mesma — travando em
-- "infinite recursion detected in policy for relation \"profiles\"" pra
-- qualquer leitura da tabela, mesmo a de "ler o próprio perfil".
-- A listagem de operadores (admin) passou a usar o cliente service-role em
-- vez de depender de RLS, então essa policy não é mais necessária.
drop policy if exists "Admin le todos os perfis" on public.profiles;
