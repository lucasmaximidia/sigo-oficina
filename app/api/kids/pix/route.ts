import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { criarCobrancaPix } from "@/lib/pagamentos/mercado-pago";

export const dynamic = "force-dynamic";

const QR_EXPIRA_MINUTOS = 10;

// Cria a cobrança Pix pro operador logado: o valor nunca vem do corpo da
// requisição, só o tempo escolhido — o preço é sempre buscado em
// kids_precos aqui no servidor.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  }

  let body: { tempo_min?: number; carrinho_id?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ erro: "JSON inválido" }, { status: 400 });
  }

  const tempoMin = typeof body.tempo_min === "number" ? body.tempo_min : null;
  const carrinhoId = typeof body.carrinho_id === "string" ? body.carrinho_id : null;
  if (!tempoMin) {
    return NextResponse.json({ erro: "Escolha o tempo" }, { status: 400 });
  }
  if (!carrinhoId) {
    return NextResponse.json({ erro: "Escolha o carrinho" }, { status: 400 });
  }

  const { data: preco, error: precoError } = await supabase
    .from("kids_precos")
    .select("valor")
    .eq("tempo_min", tempoMin)
    .eq("ativo", true)
    .single();
  if (precoError || !preco) {
    return NextResponse.json({ erro: "Esse tempo não está mais disponível" }, { status: 400 });
  }

  const { data: carrinho, error: carrinhoError } = await supabase
    .from("kids_carrinhos")
    .select("id")
    .eq("id", carrinhoId)
    .eq("ativo", true)
    .single();
  if (carrinhoError || !carrinho) {
    return NextResponse.json({ erro: "Esse carrinho não está mais disponível" }, { status: 400 });
  }

  // O operador só tem policy de INSERT em kids_pagamentos (sem UPDATE — a
  // única escrita depois do pagamento feito é o cancelamento, que fica pra
  // uma fase futura). Preencher o QR Code logo depois de criar a cobrança
  // já é uma segunda escrita, então usamos o cliente service-role aqui,
  // sempre com operador_id travado no usuário já autenticado acima.
  const service = createServiceClient();

  const { data: pagamento, error: insertError } = await service
    .from("kids_pagamentos")
    .insert({
      operador_id: user.id,
      tempo_min: tempoMin,
      valor: preco.valor,
      forma_pagamento: "pix",
      carrinho_id: carrinhoId,
      status: "aguardando",
    })
    .select("id")
    .single();
  if (insertError || !pagamento) {
    return NextResponse.json({ erro: insertError?.message ?? "Erro ao registrar pagamento" }, { status: 500 });
  }

  try {
    const cobranca = await criarCobrancaPix({
      pagamentoId: pagamento.id,
      valor: preco.valor,
      descricao: `VoltCity KIDS – ${tempoMin} min`,
      expiraEmMinutos: QR_EXPIRA_MINUTOS,
    });

    const { error: updateError } = await service
      .from("kids_pagamentos")
      .update({
        provedor_pagamento_id: cobranca.provedorPagamentoId,
        pix_copia_cola: cobranca.qrCode,
        pix_qr_base64: cobranca.qrCodeBase64,
        pix_expira_em: cobranca.expiraEm,
        updated_at: new Date().toISOString(),
      })
      .eq("id", pagamento.id);
    if (updateError) throw new Error(updateError.message);

    return NextResponse.json({
      id: pagamento.id,
      pixCopiaCola: cobranca.qrCode,
      pixQrBase64: cobranca.qrCodeBase64,
      pixExpiraEm: cobranca.expiraEm,
    });
  } catch (error) {
    // A cobrança falhou depois de já criar o registro "aguardando" — marca
    // como expirado na hora, pra não deixar um pagamento preso sem QR nenhum.
    await service.from("kids_pagamentos").update({ status: "expirado" }).eq("id", pagamento.id);
    const mensagem = error instanceof Error ? error.message : "Erro ao gerar cobrança Pix";
    return NextResponse.json({ erro: mensagem }, { status: 502 });
  }
}
