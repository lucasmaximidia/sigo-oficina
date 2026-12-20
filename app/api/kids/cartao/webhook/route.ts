import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { consultarOrderMercadoPago, validarAssinaturaWebhook } from "@/lib/pagamentos/mercado-pago";

export const dynamic = "force-dynamic";

const TOLERANCIA_VALOR = 0.01;

// URL a cadastrar em "Suas integrações" > Point > Webhooks, no tópico
// "Order (Mercado Pago)": https://dosreparos.com.br/api/kids/cartao/webhook
//
// Mesmo princípio do webhook do Pix: quem decide de verdade que a order foi
// paga é a consulta direta em consultarOrderMercadoPago() abaixo, com o
// nosso próprio MP_ACCESS_TOKEN — nunca o corpo da notificação sozinho.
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
  const orderId = url.searchParams.get("data.id") ?? (body?.data?.id != null ? String(body.data.id) : null);

  const secret = process.env.MP_WEBHOOK_SECRET;
  const statusAssinatura = secret
    ? validarAssinaturaWebhook({
        xSignature: request.headers.get("x-signature"),
        xRequestId: request.headers.get("x-request-id"),
        dataId: orderId,
        secret,
      })
    : "sem_assinatura";

  const service = createServiceClient();

  const { data: logRow } = await service
    .from("kids_pix_webhooks")
    .insert({
      provedor_pagamento_id: orderId,
      payload: body,
      erro: statusAssinatura === "invalida" ? "assinatura não confere (seguiu mesmo assim, ver comentário)" : null,
    })
    .select("id")
    .single();

  const tipo = body?.type ?? body?.topic;
  if (!orderId || (tipo && tipo !== "order")) {
    if (logRow) await service.from("kids_pix_webhooks").update({ processado: true }).eq("id", logRow.id);
    return NextResponse.json({ ok: true });
  }

  try {
    const statusMp = await consultarOrderMercadoPago(orderId);
    const pagamentoId = statusMp.externalReference;
    if (!pagamentoId) {
      if (logRow) await service.from("kids_pix_webhooks").update({ processado: true }).eq("id", logRow.id);
      return NextResponse.json({ ok: true });
    }

    const { data: pagamento } = await service.from("kids_pagamentos").select("id, status, valor").eq("id", pagamentoId).single();

    const valorBate = pagamento && statusMp.valorPago != null ? Math.abs(statusMp.valorPago - pagamento.valor) < TOLERANCIA_VALOR : false;

    if (pagamento && pagamento.status === "aguardando") {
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

    if (logRow) await service.from("kids_pix_webhooks").update({ processado: true }).eq("id", logRow.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const mensagem = error instanceof Error ? error.message : "Erro ao processar webhook";
    if (logRow) await service.from("kids_pix_webhooks").update({ erro: mensagem }).eq("id", logRow.id);
    return NextResponse.json({ ok: false, erro: mensagem });
  }
}

// O Mercado Pago faz uma checagem (GET) nesta URL ao salvar a configuração
// do webhook no painel — sem responder 200 aqui, a configuração falha lá.
export async function GET() {
  return NextResponse.json({ ok: true });
}
