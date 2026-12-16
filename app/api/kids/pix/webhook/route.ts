import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { consultarPagamentoMercadoPago, validarAssinaturaWebhook } from "@/lib/pagamentos/mercado-pago";

export const dynamic = "force-dynamic";

const TOLERANCIA_VALOR = 0.01;

// URL cadastrada no Mercado Pago: https://dosreparos.com.br/api/kids/pix/webhook
//
// Quem decide de verdade que um pagamento foi recebido NÃO é este endpoint —
// é a consulta direta em consultarPagamentoMercadoPago() logo abaixo, feita
// com o nosso próprio MP_ACCESS_TOKEN. A assinatura (x-signature) é só uma
// camada a mais de triagem: mesmo que ela estivesse errada ou ausente (as
// notificações de teste via QR Code não vêm assinadas), ninguém consegue
// marcar um pagamento como pago sem que o Mercado Pago confirme de verdade
// que ele foi aprovado, com o valor batendo.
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
  if (!dataId || (tipo && tipo !== "payment")) {
    if (logRow) await service.from("kids_pix_webhooks").update({ processado: true }).eq("id", logRow.id);
    return NextResponse.json({ ok: true });
  }

  try {
    const statusMp = await consultarPagamentoMercadoPago(dataId);
    const pagamentoId = statusMp.externalReference;
    if (!pagamentoId) {
      if (logRow) await service.from("kids_pix_webhooks").update({ processado: true }).eq("id", logRow.id);
      return NextResponse.json({ ok: true });
    }

    const { data: pagamento } = await service
      .from("kids_pagamentos")
      .select("id, status, valor, valor_pix")
      .eq("id", pagamentoId)
      .single();

    // Num pagamento misto, a cobrança Pix é só da parte restante (valor_pix).
    const valorEsperado = pagamento ? (pagamento.valor_pix ?? pagamento.valor) : null;
    const valorBate = pagamento ? Math.abs(statusMp.transactionAmount - valorEsperado!) < TOLERANCIA_VALOR : false;
    if (pagamento && pagamento.status === "aguardando" && statusMp.status === "approved" && valorBate) {
      await service
        .from("kids_pagamentos")
        .update({
          status: "pago",
          pago_em: new Date().toISOString(),
          provedor_pagamento_id: dataId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", pagamentoId);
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

// O Mercado Pago faz uma checagem (GET) nesta URL ao salvar a configuração
// do webhook no painel — sem responder 200 aqui, a configuração falha lá.
export async function GET() {
  return NextResponse.json({ ok: true });
}
