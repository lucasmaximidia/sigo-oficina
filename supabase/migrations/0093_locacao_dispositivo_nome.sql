-- Nome/apelido opcional do carrinho (ex: "Carrinho Azul"), independente do
-- número (que continua sendo o identificador estável usado no cadastro do
-- ESP32, no histórico e em todo o resto do sistema) e do device_token —
-- editar o nome nunca invalida o token já gerado.
alter table public.locacao_dispositivos
  add column nome text;
