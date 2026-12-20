import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { criarOrderCartao, cancelarOrderMercadoPago } from "@/lib/pagamentos/mercado-pago";
import { montarPedidoKids } from "@/lib/kids-pedido";

export const dynamic = "force-dynamic";

// Cria a cobrança de cartão na Point Pro 3: o valor nunca vem do corpo da
// requisição, só os tempos escolhidos e o carrinho — o preço é sempre
// buscado em kids_precos aqui no servidor. Espelha /api/kids/pix, trocando
// a cobrança Pix pela order da Orders API.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  }

  let body: { tempos?: unknown; carrinho_id?: string };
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

  const { data: carrinho, error: carrinhoError } = await supabase
    .from("kids_carrinhos")
    .select("id")
    .eq("id", carrinhoId)
    .eq("ativo", true)
    .single();
  if (carrinhoError || !carrinho) {
    return NextResponse.json({ erro: "Esse carrinho não está mais disponível" }, { status: 400 });
  }

  // Service role: o operador só tem policy de INSERT, e aqui ainda precisa
  // de um UPDATE logo depois pra gravar o id da order.
  const service = createServiceClient();

  // Só uma maquininha cadastrada por enquanto (Fase B) — já em modo PDV e
  // com o terminal_id preenchido pela tela "Maquininhas" do admin.
  const { data: terminal, error: terminalError } = await service
    .from("kids_terminais")
    .select("id, terminal_id, modo")
    .eq("ativo", true)
    .eq("modo", "PDV")
    .not("terminal_id", "is", null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (terminalError || !terminal || !terminal.terminal_id) {
    return NextResponse.json({ erro: "Nenhuma maquininha configurada. Use dinheiro ou a maquininha manual." }, { status: 503 });
  }

  const { data: pagamento, error: insertError } = await service
    .from("kids_pagamentos")
    .insert({
      operador_id: user.id,
      tempo_min: pedido.tempoTotal,
      valor: pedido.valorTotal,
      itens: pedido.itens,
      forma_pagamento: "cartao",
      carrinho_id: carrinhoId,
      terminal_id: terminal.id,
      status: "aguardando",
    })
    .select("id")
    .single();
  if (insertError || !pagamento) {
    return NextResponse.json({ erro: insertError?.message ?? "Erro ao registrar pagamento" }, { status: 500 });
  }

  try {
    const descricaoItens = pedido.itens.map((i) => `${i.tempo_min}min`).join("+");
    const order = await criarOrderCartao({
      pagamentoId: pagamento.id,
      valor: pedido.valorTotal,
      descricao: `VoltCity KIDS – ${descricaoItens}`,
      terminalId: terminal.terminal_id,
    });

    const { error: updateError } = await service
      .from("kids_pagamentos")
      .update({ provedor_order_id: order.orderId, updated_at: new Date().toISOString() })
      .eq("id", pagamento.id);
    if (updateError) throw new Error(updateError.message);

    return NextResponse.json({ id: pagamento.id, orderId: order.orderId, valor: pedido.valorTotal });
  } catch (error) {
    await service.from("kids_pagamentos").update({ status: "expirado" }).eq("id", pagamento.id);
    const mensagem = error instanceof Error ? error.message : "Erro ao enviar cobrança para a maquininha";
    return NextResponse.json({ erro: mensagem }, { status: 502 });
  }
}

// Cancela uma cobrança de cartão que ainda não foi paga — o cliente desistiu
// na maquininha, ou o operador escolheu o carrinho errado.
export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  }

  const url = new URL(request.url);
  const pagamentoId = url.searchParams.get("id");
  if (!pagamentoId) {
    return NextResponse.json({ erro: "Informe o pagamento" }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: pagamento } = await service
    .from("kids_pagamentos")
    .select("id, operador_id, status, provedor_order_id")
    .eq("id", pagamentoId)
    .single();
  if (!pagamento || pagamento.operador_id !== user.id) {
    return NextResponse.json({ erro: "Pagamento não encontrado" }, { status: 404 });
  }
  if (pagamento.status !== "aguardando") {
    return NextResponse.json({ erro: "Esse pagamento não está mais aguardando" }, { status: 400 });
  }

  if (pagamento.provedor_order_id) {
    try {
      await cancelarOrderMercadoPago(pagamento.provedor_order_id, { emTerminal: true });
    } catch (error) {
      return NextResponse.json({ erro: error instanceof Error ? error.message : "Erro ao cancelar na maquininha" }, { status: 502 });
    }
  }

  await service.from("kids_pagamentos").update({ status: "cancelado", updated_at: new Date().toISOString() }).eq("id", pagamentoId);
  return NextResponse.json({ ok: true });
}
