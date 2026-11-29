import { createHmac, timingSafeEqual } from "crypto";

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

  const resposta = await fetch(`${MP_API_BASE}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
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
