import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { criarCobrancaPix } from "@/lib/pagamentos/mercado-pago";
import { montarPedidoKids } from "@/lib/kids-pedido";

export const dynamic = "force-dynamic";

const QR_EXPIRA_MINUTOS = 10;

// Cria a cobrança Pix pro operador logado: o valor nunca vem do corpo da
// requisição, só os tempos escolhidos — o preço de cada um é sempre buscado
// em kids_precos aqui no servidor. Mais de um tempo (ex.: [15, 5]) vira uma
// cobrança só, com o valor somado.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  }

  let body: { tempos?: unknown; carrinho_id?: string; valor_outro?: unknown; forma_outro?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ erro: "JSON inválido" }, { status: 400 });
  }

  const carrinhoId = typeof body.carrinho_id === "string" ? body.carrinho_id : null;
  if (!carrinhoId) {
    return NextResponse.json({ erro: "Escolha o carrinho" }, { status: 400 });
  }

  let pedido;
  try {
    pedido = await montarPedidoKids(supabase, body.tempos);
  } catch (error) {
    return NextResponse.json({ erro: error instanceof Error ? error.message : "Escolha pelo menos um tempo" }, { status: 400 });
  }

  // Pagamento misto: parte em dinheiro/cartão (já confirmada pelo operador
  // antes de chamar essa rota) e o restante em Pix — o valor cobrado aqui é
  // só o restante, nunca o total do pedido.
  let valorOutro: number | null = null;
  let formaOutro: "dinheiro" | "maquininha" | null = null;
  if (body.valor_outro !== undefined || body.forma_outro !== undefined) {
    if (body.forma_outro !== "dinheiro" && body.forma_outro !== "maquininha") {
      return NextResponse.json({ erro: "Forma de pagamento inválida" }, { status: 400 });
    }
    if (typeof body.valor_outro !== "number" || !Number.isFinite(body.valor_outro) || body.valor_outro <= 0 || body.valor_outro >= pedido.valorTotal) {
      return NextResponse.json({ erro: "Valor inválido pro pagamento misto" }, { status: 400 });
    }
    valorOutro = Math.round(body.valor_outro * 100) / 100;
    formaOutro = body.forma_outro;
  }
  const valorPix = valorOutro !== null ? Math.round((pedido.valorTotal - valorOutro) * 100) / 100 : pedido.valorTotal;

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
      tempo_min: pedido.tempoTotal,
      valor: pedido.valorTotal,
      itens: pedido.itens,
      forma_pagamento: valorOutro !== null ? "misto" : "pix",
      carrinho_id: carrinhoId,
      status: "aguardando",
      valor_pix: valorOutro !== null ? valorPix : null,
      valor_outro: valorOutro,
      forma_outro: formaOutro,
    })
    .select("id")
    .single();
  if (insertError || !pagamento) {
    return NextResponse.json({ erro: insertError?.message ?? "Erro ao registrar pagamento" }, { status: 500 });
  }

  try {
    const descricaoItens = pedido.itens.map((i) => `${i.tempo_min}min`).join("+");
    const cobranca = await criarCobrancaPix({
      pagamentoId: pagamento.id,
      valor: valorPix,
      descricao: `VoltCity KIDS – ${descricaoItens}`,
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
