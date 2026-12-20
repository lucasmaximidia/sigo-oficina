# SIGO — Módulo VoltCity KIDS (pagamento por carrinho + maquininha Point Pro 3)

> **Versão 2 (20/12/2026).** Esta versão substitui a anterior. Se parte da versão 1 já estiver implementada (por exemplo, o Pix com verificação automática), **reaproveite e só aplique as mudanças abaixo.**
>
> ### O que muda em relação à versão 1
> 1. **O operador agora escolhe o CARRINHO** (01, 02, 03…) além do tempo e da forma de pagamento. Cada pagamento fica ligado a um carrinho.
> 2. **Cartão pela maquininha integrada:** a forma "Maquininha" passa a ser **"Cartão"**. O SIGO envia a cobrança direto para a **Mercado Pago Point Pro 3** e recebe a confirmação sozinho. O operador não digita valor na maquininha.
> 3. **A conferência fica por carrinho:** o pagamento do Carrinho 02 só é cruzado com os eventos do Carrinho 02. Acaba o cruzamento "qualquer carrinho com qualquer pagamento".
> 4. **Fase futura:** liberar o tempo no timer do carrinho pela internet quando o pagamento for aprovado (seção 8).

> Especificação para implementar no SIGO (Next.js + Supabase + Vercel).
> Salvar este arquivo no repositório como `docs/modulo-kids.md`.

---

## 0. Contexto

- A VoltCity KIDS aluga brinquedos elétricos infantis (1 quadriciclo e 2 UTVs) na Praça Osvaldo Lopes, em Montanha-ES.
- Cada carrinho tem um timer (ESP32 + leitor NFC) que corta a bateria quando o tempo acaba. O tempo é liberado com cartões NFC: **5 MIN, 15 MIN, PAUSA, FIM, RETORNO, BAT, LIVRE e MESTRE**.
- **Na praça os carrinhos ficam sem internet.** Eles enviam os eventos (início, fim, retorno etc.) para o SIGO no fim do dia, pelo Wi-Fi da base.
- **O celular do funcionário tem internet (4G).**
- Valores atuais: **5 min = R$ 10,00** e **15 min = R$ 25,00**. Precisam ser configuráveis pelo SIGO.

- Maquininha: **Mercado Pago Point Pro 3**, na mesma conta Mercado Pago do Pix.

### Princípio deste módulo: o operador só registra o PAGAMENTO, indicando o carrinho
- O funcionário escolhe **carrinho + tempo + forma de pagamento**, e pronto. Ele não "abre aluguel" nem marca nada como "liberado".
- **Todo pagamento é feito pelo SIGO,** inclusive o de cartão. Não existe venda digitada direto na maquininha no uso normal.
- O SIGO cruza cada pagamento com os eventos **daquele carrinho** que chegam no fim do dia.

### Problemas que este módulo resolve
1. **Pix falso:** o SIGO gera uma cobrança Pix com valor fixo e só marca como paga quando o provedor confirma.
1b. **Valor errado no cartão:** o valor vai do SIGO para a maquininha; o operador não digita.
2. **Acesso do funcionário:** um login que só enxerga a tela de criar pagamento.
3. **Conferência:** achar tempo liberado nos carrinhos sem um pagamento correspondente, e acompanhar o uso do cartão RETORNO.

---

## 1. Regra de ouro para o Claude Code

**O SIGO já existe e o módulo Locação já está funcionando.** Antes de criar qualquer tabela:
1. Inspecione o banco pelo Supabase MCP: tabelas, colunas, enums, RLS e funções existentes, principalmente de veículos, locação, usuários e perfis.
2. Inspecione como os eventos dos carrinhos chegam hoje (rota de API, tabela e formato do JSON).
3. **Reaproveite o que já existe.** Os nomes abaixo são sugestões.
4. Toda mudança de banco deve ser feita por **migration**.
5. **Mantenha o módulo simples.** Não crie fluxo de "aluguel" para o operador.

---

## 2. Perfis e acesso

### Papéis
- `admin` (Lucas): acesso total.
- `operador_kids` (funcionário da praça): acesso **só** à tela de pagamento KIDS.

### O que o `operador_kids` PODE fazer
- Fazer login e abrir a tela de pagamento KIDS.
- **Criar um pagamento:** escolher o carrinho, o tempo (5 ou 15 min) e a forma de pagamento (Pix, Cartão ou Dinheiro).
- Ver se o Pix ou o cartão foi aprovado.
- Cancelar uma cobrança de cartão **que ainda não foi paga** (cliente desistiu na maquininha).
- Ver a lista **dos pagamentos que ele mesmo fez hoje**, sem total em dinheiro.
- Pedir o cancelamento de um pagamento, informando o motivo.

### O que o `operador_kids` NÃO PODE fazer
- Ver relatórios, caixa, totais, outros módulos, outros usuários ou configurações.
- Alterar preços. **O valor é sempre definido no servidor**, a partir da tabela de preços, e nunca vem do navegador.
- Marcar um Pix ou cartão como pago. Só o servidor faz isso, quando o provedor confirma.
- Editar ou apagar um pagamento.

### Implementação
- Campo `role` no perfil do usuário (tabela existente, ou criar `profiles`).
- **RLS no banco**, e não só esconder telas:
  - `insert` em `kids_pagamentos` só pela rota de API do servidor, ou por uma RPC com `operador_id = auth.uid()` e o valor buscado da tabela de preços.
  - `select` apenas dos próprios pagamentos do dia.
  - `select` em `kids_precos`, somente os ativos.
  - Nenhum acesso às demais tabelas.
- **Middleware do Next.js:** se o papel for `operador_kids`, qualquer rota fora de `/kids/pagamento` é redirecionada para ela.
- **Tela do admin para operadores:** criar o login, ativar ou desativar e redefinir a senha. A criação roda no servidor, com a service role.

---

## 3. Banco de dados (sugestão, adaptar ao que existir)

```
kids_precos
  id, tempo_min int, valor numeric(10,2), ativo bool, ordem int, updated_at

kids_pagamentos
  id uuid
  operador_id       -> auth.users
  veiculo_id        -> veículos (carrinho escolhido pelo operador)   -- NOVO
  tempo_min int
  valor numeric(10,2)              -- definido pelo servidor
  forma_pagamento   enum: pix | cartao | dinheiro | maquininha_manual
  status            enum: aguardando | pago | expirado | recusado
                          | cancelamento_solicitado | cancelado
  pagamento_manual bool            -- true para dinheiro e maquininha_manual
  provedor_pagamento_id text       -- id do pagamento no Mercado Pago (Pix ou cartão)
  provedor_order_id text           -- id da order enviada à Point Pro 3 (cartão)   -- NOVO
  terminal_id text                 -- maquininha usada (cartão)                    -- NOVO
  pix_copia_cola text, pix_qr_base64 text, pix_expira_em timestamptz
  created_at, pago_em timestamptz
  motivo_cancelamento text
  evento_id null -> kids_eventos_carrinho   -- preenchido pela conferência

kids_eventos_carrinho              -- o que o timer envia no fim do dia
  id, veiculo_id, tipo enum: inicio | fim | pausa | retoma | retorno | livre | bat | reset
  tempo_min int null, duracao_seg int null,
  ocorrido_em timestamptz          -- horário REAL do carrinho
  recebido_em timestamptz, pagamento_id null, dados jsonb

kids_terminais                     -- NOVO: maquininhas Point cadastradas
  id, nome ('Pro 3 Praça'), terminal_id text, store_id, pos_id,
  modo text (STANDALONE | PDV), ativo bool

kids_pix_webhooks                  -- log bruto para auditoria (Pix e cartão)
  id, recebido_em, provedor_pagamento_id, payload jsonb, processado bool, erro text
```

**Configurações** (tabela de configurações existente, ou `kids_config`):
- validade do QR Pix, em minutos (padrão 10)
- janela de cruzamento por horário, em minutos (padrão 10)
- tempo máximo esperando o cartão na maquininha antes de cancelar a order (padrão 3 min)
- permitir "Maquininha manual" (padrão: sim, só aparece quando a Pro 3 estiver fora do ar)
- limite de usos do RETORNO por noite para gerar alerta (padrão 5)

---

## 4. Criar pagamento (a única função do operador)

### Tela `/kids/pagamento`: celular, botões grandes
1. **Carrinho:** botões grandes com o número e o nome, vindos dos veículos KIDS ativos (ex.: "01 Maverick", "02 UTV", "03 Quadriciclo"). Obrigatório.
2. **Tempo:** os botões vêm de `kids_precos`, por exemplo "5 min · R$ 10" e "15 min · R$ 25".
3. **Forma de pagamento:** Pix, Cartão ou Dinheiro.
3. **Pix:** mostra o QR grande, o botão "copiar código", o valor e a contagem regressiva. Quando o pagamento cai, a tela fica verde e mostra **"PAGO ✓ 15 min"**. A tela volta sozinha para o início depois de alguns segundos.
4. **Cartão:** o SIGO envia a cobrança para a Pro 3 e mostra **"Passe o cartão na maquininha – R$ 25,00"**. Quando aprova, a tela fica verde: **"PAGO ✓ Carrinho 02 · 15 min"**. Se recusar, mostra "Recusado" e deixa tentar de novo. Botão **"Cancelar cobrança"** enquanto não for paga.
5. **Dinheiro:** uma tela de confirmação, "Recebi R$ 25,00?", com os botões **Sim** e **Não**. O pagamento já é salvo como `pago`, com `pagamento_manual = true`.
6. **Maquininha manual (reserva):** só aparece se a Pro 3 não responder ou estiver sem sinal. O operador digita o valor na maquininha e confirma no SIGO. Fica `pagamento_manual = true` e **destacado no admin**.
7. **Aba "Hoje":** os pagamentos dele no dia, com horário, carrinho, tempo, forma e status. Sem valor total.
6. **"Pedir cancelamento"** num pagamento, com motivo. O admin aprova ou recusa.

Nada além disso. Não há confirmação de liberação.

### Pix (provedor: Mercado Pago, mas deixar trocável)

> **REQUISITO PRINCIPAL:** o SIGO precisa **reconhecer sozinho que o Pix entrou na conta.**
> - O operador **nunca** confirma um Pix manualmente, e o comprovante do cliente não vale nada para o sistema.
> - O pagamento só fica `pago` quando o **provedor informa que o Pix foi aprovado/creditado**: o status na API é aprovado e o valor pago é igual ao cobrado.
> - Só são reconhecidos os Pix feitos pelo **QR gerado pelo SIGO**, porque eles têm o id do pagamento. Um Pix enviado direto para a chave da conta não fica ligado a nenhum pagamento. Por isso a chave Pix não deve ser divulgada na praça.
> Implementar numa camada `lib/pagamentos/` com uma interface única: `criarCobrancaPix()`, `consultarPagamento()` e `validarWebhook()`. **Consultar a documentação oficial do provedor** antes de implementar.

1. A rota `/api/kids/pix` (no servidor):
   - busca o valor em `kids_precos`
   - cria o registro em `kids_pagamentos` com `status = aguardando`
   - cria a cobrança no provedor, com valor fixo, descrição "VoltCity KIDS – 15 min", `external_reference = id do pagamento` e expiração
   - salva o id da cobrança, o copia-e-cola e o QR
2. O webhook `/api/kids/pix/webhook`:
   - grava o payload em `kids_pix_webhooks`
   - **valida a assinatura**
   - **consulta o pagamento na API do provedor** (não confiar só no corpo do webhook)
   - confere se o **valor pago é igual** ao valor do pagamento
   - marca como `pago` com `pago_em`. Tem que ser **idempotente**: o mesmo webhook pode chegar mais de uma vez.
3. A tela do operador acompanha o status por **Supabase Realtime**.
4. Um botão **"Verificar pagamento"** consulta o provedor manualmente, caso o webhook atrase.
5. Se o QR expirar sem pagamento, o status vira `expirado`.

### Cartão pela Point Pro 3 (integração Mercado Pago Point)

> **Consultar a documentação oficial atual:** Mercado Pago Developers → Point → integração via **API de Orders** (a Point Pro 3 está na lista de terminais compatíveis). Não usar a API antiga de "payment intents" (legada).

**Configuração (uma vez, tela do admin "Maquininhas"):**
1. Criar uma **loja** ("VoltCity KIDS – Praça") e um **caixa** pela API. Um caixa por maquininha.
2. Lucas vincula a Pro 3 a esse caixa pelo app do Mercado Pago (escaneando o QR da maquininha).
3. Listar os terminais pela API, guardar o `terminal_id` em `kids_terminais`.
4. Mudar a Pro 3 para o **modo PDV** pela API e reiniciar. Conferir na maquininha: Mais opções > Configurações > Modo de vinculação = "Ponto de Venda (PDV)".
5. **Antes de mudar para PDV, testar com credenciais de teste** e documentar como voltar para o modo normal (STANDALONE), caso precise.

**Fluxo de cobrança:**
1. A rota `/api/kids/cartao` (no servidor): busca o valor em `kids_precos`, cria o registro em `kids_pagamentos` com `status = aguardando`, `forma_pagamento = cartao`, e cria a **order** para o `terminal_id`, com `external_reference = id do pagamento` e descrição "VoltCity KIDS – Carrinho 02 – 15 min".
2. A Pro 3 recebe a cobrança sozinha. O cliente paga (crédito, débito ou aproximação).
3. Webhook (pode ser o mesmo endpoint de notificações, separando por tipo): grava o payload, **valida a assinatura, consulta a order/pagamento na API**, confere o valor e marca `pago`. **Idempotente.**
4. A tela do operador acompanha por **Supabase Realtime**, com botão "Verificar pagamento" de reserva.
5. Se passar do tempo máximo sem pagamento, ou o operador cancelar, o SIGO **cancela a order na API** e marca `cancelado`.
6. Só uma cobrança pendente por maquininha por vez: se já houver uma aguardando, avisar o operador.

### Segurança
- O token do provedor fica **só nas variáveis de ambiente do servidor** (Vercel): `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET`. Nunca usar `NEXT_PUBLIC_`.
- O webhook atualiza o banco com a service role, **somente** depois de validar a assinatura e consultar o provedor.

### Sem internet no celular
- Mostrar o aviso **"Sem internet: use dinheiro ou maquininha manual"** (a Pro 3 tem chip próprio, mas sem o SIGO a cobrança é digitada nela).
- Guardar os pagamentos manuais no aparelho e enviar quando a internet voltar, mantendo o **horário real** em que foram feitos.

---

## 5. Conferência por carrinho e horário (pagamentos × eventos dos carrinhos)

Rodar automaticamente quando os eventos do dia chegarem dos carrinhos, e também por um botão **"Conferir agora"** no admin.

### Regra de cruzamento
1. Ordenar os eventos `inicio` da noite pelo horário (`ocorrido_em`).
2. Para cada `inicio` com `tempo_min = X` do **carrinho C**, procurar o **pagamento `pago` ainda não usado, do mesmo carrinho C e com o mesmo tempo X**, cujo `pago_em` esteja **dentro da janela** (padrão: até 10 min antes do início ou até 2 min depois). Escolher o pagamento mais próximo no horário.
3. Achou: ligar os dois (`evento_id` e `pagamento_id`). Cada pagamento só pode ser usado **uma vez**.
4. O cruzamento **é por carrinho**: um pagamento do Carrinho 02 nunca é ligado a um evento do Carrinho 01.
5. Se sobrar no mesmo horário um pagamento de um carrinho e um início sem pagamento em outro (operador escolheu o carrinho errado), mostrar como **"possível carrinho trocado"**, para o admin conferir, sem ligar automaticamente.

### Pendências mostradas ao admin
- **Tempo liberado sem pagamento:** evento `inicio` sem pagamento correspondente. Mostrar o carrinho, o horário e o tempo.
- **Pago e não usado:** pagamento `pago` sem nenhum `inicio` correspondente.
- **Resumo da noite por carrinho e por tempo,** por exemplo: "Carrinho 02 · 15 min: 6 inícios × 5 pagamentos → 1 sem pagamento".
- **Faturamento por carrinho** na noite.
- **RETORNO:** quantidade por noite. Alertar quando um `retorno` não vier logo depois de um `fim` do mesmo carrinho (até 3 min) ou quando passar do limite da noite.
- Uso dos cartões `LIVRE` e `MESTRE`: só listar, para conferência.
- **O RETORNO nunca conta como venda nem como tempo de uso.**

### Horário dos carrinhos (importante)
- O cruzamento depende de os carrinhos registrarem o **horário real** de cada evento, mesmo sem internet na praça.
- Verificar como o firmware marca o horário hoje. Se o ESP32 só pega a hora pela internet na base, ele **perde a hora** quando a bateria é desligada (por exemplo, ao tirar o XT90 para carregar). Nesse caso é preciso um **módulo de relógio (RTC DS3231)** no timer, acertado pela internet sempre que o carrinho volta para a base.
- O SIGO deve **aceitar o tipo `retorno`** nos eventos e guardar `ocorrido_em` (o horário do carrinho), separado de `recebido_em` (o horário de envio).

---

## 6. Telas do admin (`/kids`)
- **Resumo da noite:** total por forma de pagamento e **por carrinho**, quantidade de pagamentos por tempo, pagamentos manuais em destaque e usos do RETORNO.
- **Maquininhas:** cadastro da Pro 3, status (online/offline, modo PDV) e botão de teste de cobrança.
- **Conferência:** as pendências da seção 5.
- **Preços:** editar os tempos e valores, e ativar ou desativar opções.
- **Operadores:** criar, ativar ou desativar, e redefinir a senha.
- **Cancelamentos:** aprovar ou recusar os pedidos.
- **Configurações:** validade do QR, janela de cruzamento e limite de RETORNO.

---

## 7. Ordem de implementação (uma fase por vez)

> O Pix com verificação automática **já está em uso**. Não quebrar o que funciona: cada fase deve manter o Pix funcionando.

- **Fase A:** escolha do **carrinho** na tela do operador (`veiculo_id` obrigatório nos novos pagamentos; os antigos ficam sem carrinho). Aba "Hoje" e resumo do admin mostrando o carrinho. *Já dá para usar na praça.*
- **Fase B:** **Point Pro 3**: tela "Maquininhas", loja/caixa, cadastro do terminal, cobrança de cartão pelo SIGO, webhook, cancelamento e "Maquininha manual" de reserva. Testar com credenciais de teste; depois mudar a Pro 3 para PDV e testar com uma cobrança real de valor baixo.
- **Fase C:** conferência **por carrinho** e as telas de pendências.
- **Fase D:** fila offline no celular do operador.
- **Fase E (futura):** liberar o tempo no carrinho pela internet (seção 8).

### Critérios de aceite
- Logado como operador, qualquer rota do admin redireciona, e o banco nega a leitura (testar a RLS com o token do operador).
- Alterar o valor no navegador não muda o valor cobrado.
- O mesmo webhook enviado 2 vezes não duplica nada.
- Um Pix pago com valor diferente não é marcado como pago.
- Um QR Pix gerado e **não pago** continua "aguardando" até expirar. Nenhum botão do operador consegue marcá-lo como pago.
- Pagando um QR de teste, a tela do operador muda sozinha para "PAGO ✓" em poucos segundos, sem recarregar a página.
- Na conferência, um pagamento nunca é ligado a dois inícios, e nunca a um evento de outro carrinho.
- Não é possível criar pagamento sem escolher o carrinho.
- Cobrança de cartão: o valor que aparece na Pro 3 é o da tabela de preços; mudar o valor no navegador não muda nada.
- Cartão recusado não vira `pago`; cobrança cancelada some da maquininha.
- Um evento `retorno` não entra no faturamento.

---

## 8. Fase futura: liberar o tempo no carrinho pela internet

Ideia aprovada para depois, **sem trocar hardware** (o ESP32 do timer já tem Wi-Fi):
- Na praça, internet por **roteador 4G** na base (ou o celular do operador compartilhando).
- Quando um pagamento do Carrinho C fica `pago`, o SIGO envia o comando "liberar X min" para o timer do carrinho C (via MQTT ou canal Realtime, a definir com o firmware).
- O timer só aceita comando **assinado** (chave secreta por carrinho), aplica **uma vez por `pagamento_id`** e confirma de volta para o SIGO.
- Os cartões NFC continuam funcionando como reserva quando não houver internet.
- Exige atualização de firmware; especificar junto com o projeto do timer.
