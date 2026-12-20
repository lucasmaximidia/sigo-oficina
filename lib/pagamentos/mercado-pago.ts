import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { request as requestHttps } from "node:https";

const MP_API_BASE = "https://api.mercadopago.com";

// O Brasil não observa horário de verão desde 2019 — mesmo offset fixo usado
// em lib/utils.ts (inicioDiaBR, dataHoraBR) pra ancorar horários no fuso de
// Brasília sem depender do fuso do runtime.
const OFFSET_BRASIL = "-03:00";

// Taxa cobrada pelo Mercado Pago em cada Pix recebido via Checkout API.
const TAXA_PIX_MERCADO_PAGO = 0.0049;

// Valor que cai de verdade na conta, já descontada a taxa — ajuda a bater
// com o extrato na hora da conferência. Arredonda pra centavo normal (2
// casas): se a taxa só mudasse a partir da 3ª casa decimal, o arredondamento
// já absorve isso sozinho, sem precisar de regra extra.
export function calcularValorLiquidoPix(valorBruto: number): number {
  return Math.round(valorBruto * (1 - TAXA_PIX_MERCADO_PAGO) * 100) / 100;
}

interface RespostaMercadoPago {
  ok: boolean;
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- espelha o Promise<any> do fetch nativo
  json: () => Promise<any>;
}

// O fetch global (patched pelo runtime do Next/Vercel) estava lançando
// "Location must be defined." só nessas chamadas pro Mercado Pago — um bug
// na camada de fetch em si (confirmado: nem com redirect:"manual", nem
// reproduzindo um 3xx sem Location direto no undici isso acontece fora do
// runtime do Next). Usar node:https diretamente passa por fora dessa
// camada inteira, então essa chamada nunca mais pode travar por causa dela.
function fetchMercadoPago(url: string, init: { method?: string; headers?: Record<string, string>; body?: string }): Promise<RespostaMercadoPago> {
  return new Promise((resolve, reject) => {
    const alvo = new URL(url);
    const req = requestHttps(
      {
        hostname: alvo.hostname,
        path: `${alvo.pathname}${alvo.search}`,
        method: init.method ?? "GET",
        headers: init.headers,
        timeout: 15000,
      },
      (res) => {
        const partes: Buffer[] = [];
        res.on("data", (chunk) => partes.push(chunk));
        res.on("end", () => {
          const texto = Buffer.concat(partes).toString("utf8");
          const status = res.statusCode ?? 0;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            json: async () => (texto ? JSON.parse(texto) : null),
          });
        });
      }
    );
    req.on("timeout", () => req.destroy(new Error("Tempo esgotado ao falar com o Mercado Pago")));
    req.on("error", reject);
    if (init.body) req.write(init.body);
    req.end();
  });
}

export interface ContaMercadoPago {
  id: number;
  nickname: string | null;
  email: string | null;
  siteId: string | null;
}

// Consulta só-leitura, pra confirmar que o MP_ACCESS_TOKEN é válido e a quem
// ele pertence, sem criar nada no Mercado Pago (sem gerar cobrança nenhuma).
export async function consultarContaMercadoPago(): Promise<ContaMercadoPago> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const resposta = await fetchMercadoPago(`${MP_API_BASE}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status}`);
  }

  const dados = await resposta.json();
  return {
    id: dados.id,
    nickname: dados.nickname ?? null,
    email: dados.email ?? null,
    siteId: dados.site_id ?? null,
  };
}

export interface CobrancaPix {
  provedorPagamentoId: string;
  qrCode: string;
  qrCodeBase64: string;
  expiraEm: string;
}

// E-mail genérico: é um quiosque sem cadastro de cliente, e o Mercado Pago
// exige um payer.email pra cobrança Pix via /v1/payments mesmo sem conta
// nenhuma do lado do pagador.
const PAYER_EMAIL_GENERICO = "cliente@voltcitykids.com.br";

// Cria a cobrança Pix (QR + copia-e-cola) com valor fixo, vinculada ao
// pagamento interno via external_reference — é esse vínculo que o webhook
// usa pra achar de volta qual kids_pagamentos marcar como pago.
export async function criarCobrancaPix(params: {
  pagamentoId: string;
  valor: number;
  descricao: string;
  expiraEmMinutos: number;
}): Promise<CobrancaPix> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const expiraEm = new Date(Date.now() + params.expiraEmMinutos * 60_000);
  const dateOfExpiration = `${expiraEm.toISOString().replace("Z", "")}${OFFSET_BRASIL}`;

  const resposta = await fetch(`${MP_API_BASE}/v1/payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      // Idempotency key = id do pagamento interno: uma tentativa de retry
      // nossa com o mesmo pagamentoId nunca cria uma segunda cobrança.
      "X-Idempotency-Key": params.pagamentoId,
    },
    body: JSON.stringify({
      transaction_amount: params.valor,
      description: params.descricao,
      payment_method_id: "pix",
      payer: { email: PAYER_EMAIL_GENERICO },
      external_reference: params.pagamentoId,
      date_of_expiration: dateOfExpiration,
    }),
    cache: "no-store",
  });

  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status} ao criar a cobrança`);
  }

  const dados = await resposta.json();
  const transactionData = dados.point_of_interaction?.transaction_data;
  if (!transactionData?.qr_code || !transactionData?.qr_code_base64) {
    throw new Error("Mercado Pago não retornou o QR Code da cobrança");
  }

  return {
    provedorPagamentoId: String(dados.id),
    qrCode: transactionData.qr_code,
    qrCodeBase64: transactionData.qr_code_base64,
    expiraEm: expiraEm.toISOString(),
  };
}

export interface StatusPagamentoMercadoPago {
  status: string;
  transactionAmount: number;
  externalReference: string | null;
}

// Consulta direta na API do provedor — é essa resposta, não o corpo do
// webhook, que decide se um pagamento vira "pago" (o webhook só avisa que
// algo mudou; quem confirma de verdade é esta chamada autenticada).
export async function consultarPagamentoMercadoPago(provedorPagamentoId: string): Promise<StatusPagamentoMercadoPago> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const resposta = await fetch(`${MP_API_BASE}/v1/payments/${encodeURIComponent(provedorPagamentoId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status} ao consultar o pagamento`);
  }

  const dados = await resposta.json();
  return {
    status: dados.status,
    transactionAmount: dados.transaction_amount,
    externalReference: dados.external_reference ?? null,
  };
}

// ---------- Point Pro 3 (Orders API) ----------
//
// Documentação oficial: Mercado Pago Developers > Point > API de Orders
// (mp-point/integration-configuration). Os nomes de endpoint abaixo foram
// conferidos em dezembro/2026, mas a doc da Mercado Pago muda com
// frequência — antes de usar isso com o terminal de verdade pela primeira
// vez, reconfirme cada endpoint com credenciais de teste (a tela
// "Maquininhas" no admin foi pensada pra isso: cada botão mostra o erro cru
// da API se algo mudou).

export interface LojaMercadoPago {
  storeId: string;
  nome: string;
}

// Cria a loja ("VoltCity KIDS – Praça") uma única vez — passo 1 da
// configuração da Point Pro 3 (tela admin "Maquininhas").
export async function criarLojaMercadoPago(params: { nome: string }): Promise<LojaMercadoPago> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const conta = await consultarContaMercadoPago();

  const resposta = await fetchMercadoPago(`${MP_API_BASE}/users/${conta.id}/stores`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: params.nome }),
  });
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status} ao criar a loja`);
  }
  const dados = await resposta.json();
  return { storeId: String(dados.id), nome: params.nome };
}

export interface CaixaMercadoPago {
  posId: string;
  nome: string;
}

// Cria o caixa (POS) vinculado à loja — um caixa por maquininha física.
// external_id só aceita letras/números (sem espaço, traço etc.) e precisa
// ser único por conta — por isso vem de um uuid sem traços, não do nome.
export async function criarCaixaMercadoPago(params: { storeId: string; nome: string }): Promise<CaixaMercadoPago> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const externalId = `kids${randomUUID().replace(/-/g, "")}`.slice(0, 40);

  const resposta = await fetchMercadoPago(`${MP_API_BASE}/v2/pos`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": externalId,
    },
    body: JSON.stringify({ name: params.nome, store_id: params.storeId, external_id: externalId }),
  });
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status} ao criar o caixa`);
  }
  const dados = await resposta.json();
  return { posId: String(dados.id), nome: params.nome };
}

export interface TerminalMercadoPago {
  terminalId: string;
  posId: string | null;
  storeId: string | null;
  operatingMode: string | null;
}

// Lista os terminais já vinculados ao caixa (depois que a Pro 3 for pareada
// pelo app do Mercado Pago, escaneando o QR da maquininha) — é daqui que sai
// o terminalId usado em criarOrderCartao.
export async function listarTerminaisMercadoPago(params: { storeId?: string; posId?: string } = {}): Promise<TerminalMercadoPago[]> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const query = new URLSearchParams();
  if (params.storeId) query.set("store_id", params.storeId);
  if (params.posId) query.set("pos_id", params.posId);

  const resposta = await fetchMercadoPago(`${MP_API_BASE}/terminals/v1/list?${query.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status} ao listar terminais`);
  }
  const dados = await resposta.json();
  const lista = Array.isArray(dados.terminals) ? dados.terminals : Array.isArray(dados) ? dados : [];
  return lista.map((t: Record<string, unknown>) => ({
    terminalId: String(t.id),
    posId: t.pos_id != null ? String(t.pos_id) : null,
    storeId: t.store_id != null ? String(t.store_id) : null,
    operatingMode: typeof t.operating_mode === "string" ? t.operating_mode : null,
  }));
}

// Muda o modo de operação do terminal entre STANDALONE (digitado na própria
// maquininha) e PDV (controlado pela API) — a Pro 3 precisa ser reiniciada
// depois pra aplicar. Fazer isso só uma vez, na configuração inicial.
export async function mudarModoTerminalMercadoPago(terminalId: string, modo: "PDV" | "STANDALONE"): Promise<void> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const resposta = await fetchMercadoPago(`${MP_API_BASE}/terminals/v1/setup`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ terminal_id: terminalId, operating_mode: modo }),
  });
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status} ao mudar o modo do terminal`);
  }
}

export interface OrderCartao {
  orderId: string;
  status: string;
}

// Cria a order de cartão na Point Pro 3 — o valor nunca vem do navegador,
// só o que já foi calculado no servidor a partir de kids_precos. A Pro 3
// recebe a cobrança sozinha assim que a order é criada.
export async function criarOrderCartao(params: {
  pagamentoId: string;
  valor: number;
  descricao: string;
  terminalId: string;
}): Promise<OrderCartao> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const resposta = await fetchMercadoPago(`${MP_API_BASE}/v1/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": params.pagamentoId,
    },
    body: JSON.stringify({
      type: "point",
      external_reference: params.pagamentoId,
      description: params.descricao,
      transactions: { payments: [{ amount: params.valor.toFixed(2) }] },
      config: { point: { terminal_id: params.terminalId, print_on_terminal: "no_ticket" } },
    }),
  });
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status} ao criar a cobrança na maquininha`);
  }
  const dados = await resposta.json();
  return { orderId: String(dados.id), status: dados.status };
}

export interface StatusOrderMercadoPago {
  status: string;
  externalReference: string | null;
  valorPago: number | null;
}

// Consulta direta na API — assim como no Pix, é essa chamada (não o corpo
// do webhook) que decide de verdade se a order foi paga.
export async function consultarOrderMercadoPago(orderId: string): Promise<StatusOrderMercadoPago> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const resposta = await fetchMercadoPago(`${MP_API_BASE}/v1/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status} ao consultar a order`);
  }
  const dados = await resposta.json();
  const pagamento = Array.isArray(dados.transactions?.payments) ? dados.transactions.payments[0] : null;
  return {
    status: dados.status,
    externalReference: dados.external_reference ?? null,
    valorPago: pagamento?.amount != null ? Number(pagamento.amount) : null,
  };
}

// Cancela uma order ainda não paga — usado quando o operador cancela a
// cobrança, ou quando passa do tempo máximo sem ninguém passar o cartão.
// `emTerminal` precisa ser true se a order já chegou a aparecer na tela da
// Pro 3 (status "at_terminal"), porque cancelar nesse estado exige um header
// extra de confirmação.
export async function cancelarOrderMercadoPago(orderId: string, opcoes: { emTerminal?: boolean } = {}): Promise<void> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const resposta = await fetchMercadoPago(`${MP_API_BASE}/v1/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(opcoes.emTerminal ? { "x-allow-cancelable-status": "true" } : {}),
    },
  });
  if (!resposta.ok && resposta.status !== 404) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status} ao cancelar a cobrança`);
  }
}

// Valida o header x-signature das notificações do Mercado Pago, pelo
// algoritmo documentado (HMAC-SHA256 sobre um "manifest" com data.id,
// x-request-id e ts): https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks
// Notificações de teste via QR Code não vêm assinadas — a ausência do header
// não é tratada como erro aqui, só como "não deu pra confirmar por
// assinatura" (quem decide de verdade é consultarPagamentoMercadoPago acima).
export function validarAssinaturaWebhook(params: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
  secret: string;
}): "sem_assinatura" | "valida" | "invalida" {
  if (!params.xSignature) return "sem_assinatura";

  const partes = Object.fromEntries(
    params.xSignature.split(",").map((parte) => {
      const [chave, valor] = parte.split("=", 2).map((s) => s.trim());
      return [chave, valor];
    })
  );
  const ts = partes.ts;
  const v1 = partes.v1;
  if (!ts || !v1) return "invalida";

  // data.id vem da query string da notificação, em minúsculas quando é
  // alfanumérico — não vem do corpo do webhook.
  const dataId = params.dataId && /^[a-zA-Z0-9]+$/.test(params.dataId) ? params.dataId.toLowerCase() : (params.dataId ?? "");
  const requestId = params.xRequestId ?? "";
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;

  const hashEsperado = createHmac("sha256", params.secret).update(manifest).digest("hex");

  const bufferEsperado = Buffer.from(hashEsperado, "hex");
  const bufferRecebido = Buffer.from(v1, "hex");
  if (bufferEsperado.length !== bufferRecebido.length) return "invalida";

  return timingSafeEqual(bufferEsperado, bufferRecebido) ? "valida" : "invalida";
}
