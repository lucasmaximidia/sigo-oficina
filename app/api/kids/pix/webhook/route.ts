import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { consultarPagamentoMercadoPago, consultarOrderMercadoPago, validarAssinaturaWebhook } from "@/lib/pagamentos/mercado-pago";

export const dynamic = "force-dynamic";

const TOLERANCIA_VALOR = 0.01;

// URL única cadastrada no Mercado Pago: https://dosreparos.com.br/api/kids/pix/webhook
//
// O Mercado Pago só permite UMA url de notificação por aplicação — por isso
// Pix (tipo "payment") e cartão/Point (tipo "order") chegam aqui, no mesmo
// endpoint, e o código abaixo separa pelo campo "type" do corpo.
//
// Quem decide de verdade que um pagamento foi recebido NÃO é este endpoint —
// é a consulta direta ao Mercado Pago logo abaixo, feita com o nosso próprio
// MP_ACCESS_TOKEN. A assinatura (x-signature) é só uma camada a mais de
// triagem: mesmo que ela estivesse errada ou ausente (as notificações de
// teste via QR Code não vêm assinadas), ninguém consegue marcar um
// pagamento como pago sem essa confirmação direta, com o valor batendo.
export async function POST(request: Request) {
  const corpoBruto = await request.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let body: any = null;
  try {
    body = corpoBruto ? JSON.parse(corpoBruto) : null;
  } catch {
    return NextResponse.json({ ok: false, erro: "JSON inválido" }, { status: 400 });
  }

  const url = new URL(request.url);
  const dataId = url.searchParams.get("data.id") ?? (body?.data?.id != null ? String(body.data.id) : null);

  const secret = process.env.MP_WEBHOOK_SECRET;
  const statusAssinatura = secret
    ? validarAssinaturaWebhook({
        xSignature: request.headers.get("x-signature"),
        xRequestId: request.headers.get("x-request-id"),
        dataId,
        secret,
      })
    : "sem_assinatura";

  const service = createServiceClient();

  const { data: logRow } = await service
    .from("kids_pix_webhooks")
    .insert({
      provedor_pagamento_id: dataId,
      payload: body,
      erro: statusAssinatura === "invalida" ? "assinatura não confere (seguiu mesmo assim, ver comentário)" : null,
    })
    .select("id")
    .single();

  const tipo = body?.type ?? body?.topic;
  if (!dataId || (tipo !== "payment" && tipo !== "order")) {
    if (logRow) await service.from("kids_pix_webhooks").update({ processado: true }).eq("id", logRow.id);
    return NextResponse.json({ ok: true });
  }

  try {
    if (tipo === "order") {
      await processarWebhookCartao(service, dataId);
    } else {
      await processarWebhookPix(service, dataId);
    }
    if (logRow) await service.from("kids_pix_webhooks").update({ processado: true }).eq("id", logRow.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const mensagem = error instanceof Error ? error.message : "Erro ao processar webhook";
    if (logRow) await service.from("kids_pix_webhooks").update({ erro: mensagem }).eq("id", logRow.id);
    // 200 mesmo assim — um erro aqui costuma ser "pagamento não encontrado"
    // (notificação de outra coisa), não vale ficar reenviando pro Mercado
    // Pago; o log acima já guarda o que aconteceu, pra investigar depois.
    return NextResponse.json({ ok: false, erro: mensagem });
  }
}

type ServiceClient = ReturnType<typeof createServiceClient>;

async function processarWebhookPix(service: ServiceClient, pagamentoMpId: string) {
  const statusMp = await consultarPagamentoMercadoPago(pagamentoMpId);
  const pagamentoId = statusMp.externalReference;
  if (!pagamentoId) return;

  const { data: pagamento } = await service
    .from("kids_pagamentos")
    .select("id, status, valor, valor_pix")
    .eq("id", pagamentoId)
    .single();
  if (!pagamento || pagamento.status !== "aguardando") return;

  // Num pagamento misto, a cobrança Pix é só da parte restante (valor_pix).
  const valorEsperado = pagamento.valor_pix ?? pagamento.valor;
  const valorBate = Math.abs(statusMp.transactionAmount - valorEsperado) < TOLERANCIA_VALOR;
  if (statusMp.status === "approved" && valorBate) {
    await service
      .from("kids_pagamentos")
      .update({
        status: "pago",
        pago_em: new Date().toISOString(),
        provedor_pagamento_id: pagamentoMpId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", pagamentoId);
  }
}

async function processarWebhookCartao(service: ServiceClient, orderId: string) {
  const statusMp = await consultarOrderMercadoPago(orderId);
  const pagamentoId = statusMp.externalReference;
  if (!pagamentoId) return;

  const { data: pagamento } = await service.from("kids_pagamentos").select("id, status, valor").eq("id", pagamentoId).single();
  if (!pagamento || pagamento.status !== "aguardando") return;

  const valorBate = statusMp.valorPago != null && Math.abs(statusMp.valorPago - pagamento.valor) < TOLERANCIA_VALOR;
  if (statusMp.status === "processed" && valorBate) {
    await service
      .from("kids_pagamentos")
      .update({ status: "pago", pago_em: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", pagamentoId);
  } else if (statusMp.status === "failed") {
    await service.from("kids_pagamentos").update({ status: "recusado", updated_at: new Date().toISOString() }).eq("id", pagamentoId);
  } else if (statusMp.status === "canceled") {
    await service.from("kids_pagamentos").update({ status: "cancelado", updated_at: new Date().toISOString() }).eq("id", pagamentoId);
  }
}

// O Mercado Pago faz uma checagem (GET) nesta URL ao salvar a configuração
// do webhook no painel — sem responder 200 aqui, a configuração falha lá.
export async function GET() {
  return NextResponse.json({ ok: true });
}
