import type { createClient } from "@/lib/supabase/server";
import type { FormaPagamento, LocacaoFormaPagamento } from "@/types";

// A VoltLab não tem caixa próprio — o dinheiro é o mesmo da Locação (mesma
// gaveta/conta). Por isso todo pagamento de OS/PDV da VoltLab vira uma
// "entrada" nas tabelas que a Locação já usa pro caixa dela, marcada com
// origem = 'voltlab' pra aparecer separada nos relatórios (ver
// app/(app)/locacao/financeiro/page.tsx). As FKs (os_pagamento_id,
// venda_id) existem justamente pra isso: se o pagamento de origem for
// apagado, a entrada no caixa da Locação some sozinha.

// "autorizada" (pagamento feito por empresa autorizada, acerto só depois)
// não tem forma de pagamento imediata equivalente no caixa — fica sem
// forma_pagamento, mas a entrada em si ainda é lançada.
function mapFormaPagamento(fp: FormaPagamento | null | undefined): LocacaoFormaPagamento | null {
  if (fp === "dinheiro" || fp === "pix" || fp === "cartao") return fp;
  return null;
}

export async function sincronizarPagamentoOsNaLocacao(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: { osPagamentoId: string; numeroOs: number; data: string; formaPagamento: FormaPagamento; valor: number }
) {
  const { error } = await supabase.from("locacao_outras_entradas").insert({
    data: params.data,
    descricao: `OS #${String(params.numeroOs).padStart(4, "0")} - VOLTLAB`,
    categoria: "VOLTLAB",
    forma_pagamento: mapFormaPagamento(params.formaPagamento),
    valor: params.valor,
    origem: "voltlab",
    os_pagamento_id: params.osPagamentoId,
  });
  if (error) throw new Error(error.message);
}

export async function sincronizarVendaPdvNaLocacao(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: { vendaId: string; numero: number; data: string; formaPagamento: FormaPagamento; valor: number }
) {
  if (params.valor <= 0) return;
  const { error } = await supabase.from("locacao_outras_entradas").insert({
    data: params.data,
    descricao: `PDV #${String(params.numero).padStart(4, "0")} - VOLTLAB`,
    categoria: "VOLTLAB",
    forma_pagamento: mapFormaPagamento(params.formaPagamento),
    valor: params.valor,
    origem: "voltlab",
    venda_id: params.vendaId,
  });
  if (error) throw new Error(error.message);
}

// Frete pago numa OS da VoltLab vira uma "saída" no caixa da Locação, assim
// como o pagamento de OS/PDV vira "entrada" acima — sem isso, o frete some
// (fretes não é lido pela tela da Locação) e ainda contaminava o Financeiro
// da Oficina, que lê a tabela fretes inteira sem filtrar por unidade. O FK
// frete_id (ON DELETE CASCADE) garante que apagar o frete some com a saída
// sincronizada também.
export async function sincronizarFretePagoNaLocacao(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: { freteId: string; numeroOs: number; valor: number; dataPagamento: string }
) {
  const { error } = await supabase.from("locacao_despesas").upsert(
    {
      data: params.dataPagamento,
      descricao: `Frete OS #${String(params.numeroOs).padStart(4, "0")} - VOLTLAB`,
      categoria: "VOLTLAB",
      valor: params.valor,
      origem: "voltlab",
      frete_id: params.freteId,
    },
    { onConflict: "frete_id" }
  );
  if (error) throw new Error(error.message);
}

// vendas_pdv usa soft-delete (deletado_em) em vez de apagar de verdade, por
// isso a FK venda_id não tem on delete cascade — precisa desfazer a
// sincronia na mão, simétrico à baixa/reposição de estoque que
// deleteVendaPdv/restaurarVendaPdv já fazem.
export async function removerSincroniaVendaPdv(supabase: Awaited<ReturnType<typeof createClient>>, vendaId: string) {
  await supabase.from("locacao_outras_entradas").delete().eq("venda_id", vendaId);
}

export async function restaurarSincroniaVendaPdv(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: { vendaId: string; numero: number; data: string; formaPagamento: FormaPagamento; valor: number }
) {
  await sincronizarVendaPdvNaLocacao(supabase, params);
}
