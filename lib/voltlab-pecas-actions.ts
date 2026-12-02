"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hojeBR } from "@/lib/utils";
import type { LocacaoFormaPagamento } from "@/types";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}
function num(fd: FormData, key: string) {
  const v = fd.get(key);
  const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? n : 0;
}

// Código numérico aleatório de até 6 dígitos, único dentro da VoltLab (a
// Oficina pode ter um código igual — unidades diferentes, não precisa bater).
// Poucas peças cadastradas de verdade, então colisão é rara; tenta algumas
// vezes e desiste com um erro claro em vez de travar num loop infinito.
export async function gerarCodigoPeca(): Promise<string> {
  const supabase = await createClient();
  for (let tentativa = 0; tentativa < 20; tentativa++) {
    const codigo = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
    const { data } = await supabase.from("pecas").select("id").eq("unidade", "voltlab").eq("codigo", codigo).maybeSingle();
    if (!data) return codigo;
  }
  throw new Error("Não foi possível gerar um código único, tente de novo");
}

// Rateia o frete da compra entre as unidades compradas e atualiza o custo
// da peça com esse valor — é o custo "de verdade" (peça + parte do frete),
// não só o preço de tabela do fornecedor.
async function criarEntradaEstoqueEAtualizarCusto(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: {
    pecaId: string;
    quantidade: number;
    valorUnitario: number;
    frete: number;
    lojaId: string | null;
    numeroNf: string | null;
    dataCompra: string;
  }
) {
  const { data: entrada, error } = await supabase
    .from("entradas_estoque")
    .insert({
      loja_id: params.lojaId,
      numero_nf: params.numeroNf,
      data_nf: params.dataCompra,
      data_chegada: params.dataCompra,
      valor_total: params.quantidade * params.valorUnitario + params.frete,
      frete: params.frete,
      unidade: "voltlab",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { error: itemError } = await supabase.from("entrada_estoque_itens").insert({
    entrada_id: entrada.id,
    peca_id: params.pecaId,
    quantidade: params.quantidade,
    valor_unitario: params.valorUnitario,
  });
  if (itemError) throw new Error(itemError.message);

  await supabase.rpc("incrementar_quantidade_peca", { p_peca_id: params.pecaId, p_delta: params.quantidade });

  const custoComFrete = params.valorUnitario + params.frete / params.quantidade;
  await supabase.from("pecas").update({ preco_custo: custoComFrete }).eq("id", params.pecaId);

  return entrada.id as string;
}

// Compra de peça da VoltLab, 2 modos:
// - Recebida na hora: paga agora e já lança no estoque junto.
// - Aguardando chegada: paga agora (a despesa entra no caixa da Locação na
//   hora), mas o estoque só é lançado depois, quando confirmarChegadaCompra
//   roda — sem gerar despesa de novo, já que o dinheiro já tinha saído.
export async function registrarCompraPeca(formData: FormData) {
  const supabase = await createClient();
  const pecaId = str(formData, "peca_id");
  const quantidade = num(formData, "quantidade");
  const valorUnitario = num(formData, "valor_unitario");
  const frete = num(formData, "frete");
  const lojaId = str(formData, "loja_id");
  const numeroNf = str(formData, "numero_nf");
  const formaPagamento = str(formData, "forma_pagamento") as LocacaoFormaPagamento | null;
  const dataCompra = str(formData, "data_compra") ?? hojeBR();
  const aguardandoChegada = formData.get("aguardando_chegada") === "on";

  if (!pecaId) throw new Error("Selecione a peça");
  if (quantidade <= 0) throw new Error("Informe uma quantidade válida");
  if (valorUnitario < 0) throw new Error("Informe um valor válido");

  const valorTotal = quantidade * valorUnitario + frete;

  const [{ data: peca }, { data: loja }] = await Promise.all([
    supabase.from("pecas").select("nome").eq("id", pecaId).single(),
    lojaId ? supabase.from("lojas_parceiras").select("nome").eq("id", lojaId).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  // Dinheiro já sai do caixa da Locação na hora da compra, nos dois modos —
  // só o lançamento no estoque que muda de momento.
  const { data: despesa, error: despesaError } = await supabase
    .from("locacao_despesas")
    .insert({
      data: dataCompra,
      descricao: `COMPRA DE PEÇA - ${peca?.nome ?? ""}`.trim(),
      categoria: "VOLTLAB - PEÇAS",
      fornecedor: loja?.nome ?? null,
      forma_pagamento: formaPagamento,
      valor: valorTotal,
      origem: "voltlab",
    })
    .select("id")
    .single();
  if (despesaError) throw new Error(despesaError.message);

  let entradaEstoqueId: string | null = null;
  if (!aguardandoChegada) {
    entradaEstoqueId = await criarEntradaEstoqueEAtualizarCusto(supabase, {
      pecaId,
      quantidade,
      valorUnitario,
      frete,
      lojaId,
      numeroNf,
      dataCompra,
    });
  }

  const { error } = await supabase.from("voltlab_compras_pecas").insert({
    peca_id: pecaId,
    quantidade,
    valor_unitario: valorUnitario,
    frete,
    loja_id: lojaId,
    numero_nf: numeroNf,
    data_compra: dataCompra,
    forma_pagamento: formaPagamento,
    status: aguardandoChegada ? "aguardando_chegada" : "recebida",
    data_chegada: aguardandoChegada ? null : dataCompra,
    entrada_estoque_id: entradaEstoqueId,
    despesa_id: despesa.id,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/estoque");
  revalidatePath("/financeiro");
  revalidatePath("/locacao/financeiro");
}

export async function confirmarChegadaCompra(compraId: string) {
  const supabase = await createClient();
  const { data: compra, error: compraError } = await supabase
    .from("voltlab_compras_pecas")
    .select("*")
    .eq("id", compraId)
    .single();
  if (compraError) throw new Error(compraError.message);
  if (compra.status === "recebida") throw new Error("Essa compra já foi recebida");

  const dataChegada = hojeBR();
  const entradaEstoqueId = await criarEntradaEstoqueEAtualizarCusto(supabase, {
    pecaId: compra.peca_id,
    quantidade: compra.quantidade,
    valorUnitario: compra.valor_unitario,
    frete: compra.frete,
    lojaId: compra.loja_id,
    numeroNf: compra.numero_nf,
    dataCompra: dataChegada,
  });

  const { error } = await supabase
    .from("voltlab_compras_pecas")
    .update({ status: "recebida", data_chegada: dataChegada, entrada_estoque_id: entradaEstoqueId })
    .eq("id", compraId);
  if (error) throw new Error(error.message);

  revalidatePath("/estoque");
}

// Cancela uma compra ainda aguardando chegada — remove a despesa no caixa
// da Locação junto (on delete cascade já cuida disso), nunca uma compra já
// recebida (o estoque já entrou, não dá pra desfazer só por aqui).
export async function cancelarCompraPendente(compraId: string) {
  const supabase = await createClient();
  const { data: compra, error: compraError } = await supabase
    .from("voltlab_compras_pecas")
    .select("status, despesa_id")
    .eq("id", compraId)
    .single();
  if (compraError) throw new Error(compraError.message);
  if (compra.status !== "aguardando_chegada") throw new Error("Só dá pra cancelar compras ainda aguardando chegada");

  if (compra.despesa_id) {
    const { error } = await supabase.from("locacao_despesas").delete().eq("id", compra.despesa_id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("voltlab_compras_pecas").delete().eq("id", compraId);
    if (error) throw new Error(error.message);
  }

  revalidatePath("/estoque");
  revalidatePath("/locacao/financeiro");
}
