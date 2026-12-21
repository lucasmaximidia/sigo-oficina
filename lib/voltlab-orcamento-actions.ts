"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hojeBR } from "@/lib/utils";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}
function strUp(fd: FormData, key: string) {
  const v = str(fd, key);
  return v ? v.toUpperCase() : v;
}
function numOrNull(fd: FormData, key: string): number | null {
  const v = fd.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

// Orçamento da VoltLab (formato próprio, ver components/orcamentos/orcamento-voltlab-pdf.tsx)
// sempre nasce de uma OS já aberta — diferente do createOrcamento da
// Oficina, que é uma cotação avulsa sem OS e deixa o cliente ser digitado na
// hora. Aqui o cliente vem direto da OS.
export async function criarOrcamentoVoltlab(formData: FormData) {
  const supabase = await createClient();
  const osId = str(formData, "os_id");
  if (!osId) throw new Error("Selecione a OS");

  const { data: os, error: osError } = await supabase
    .from("ordens_servico")
    .select("cliente_id, unidade")
    .eq("id", osId)
    .single();
  if (osError) throw new Error(osError.message);
  if (os.unidade !== "voltlab") throw new Error("Essa OS não é da VoltLab");

  const validadeDias = Number(str(formData, "validade_dias") ?? "15");
  const dataValidade = new Date(`${hojeBR()}T00:00:00`);
  dataValidade.setDate(dataValidade.getDate() + validadeDias);

  const { data: orcamento, error } = await supabase
    .from("orcamentos")
    .insert({
      cliente_id: os.cliente_id,
      unidade: "voltlab",
      os_id: osId,
      laudo_id: str(formData, "laudo_id"),
      equipamento: strUp(formData, "equipamento"),
      bateria_resumo: strUp(formData, "bateria_resumo"),
      resumo_diagnostico: strUp(formData, "resumo_diagnostico"),
      prazo_execucao: strUp(formData, "prazo_execucao"),
      garantia: strUp(formData, "garantia"),
      forma_pagamento: strUp(formData, "forma_pagamento"),
      retirada_envio: strUp(formData, "retirada_envio"),
      data_validade: dataValidade.toISOString().slice(0, 10),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  revalidatePath("/orcamentos");
  revalidatePath(`/ordens-servico/${osId}`);
  return orcamento.id as string;
}

// Cobre tanto os campos genéricos (desconto, observações/comparação,
// validade) quanto os específicos da VoltLab, num único salvamento — a tela
// de orçamento da VoltLab é toda própria, não reaproveita o formulário da
// Oficina.
export async function atualizarOrcamentoVoltlab(id: string, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("orcamentos")
    .update({
      laudo_id: str(formData, "laudo_id"),
      equipamento: strUp(formData, "equipamento"),
      bateria_resumo: strUp(formData, "bateria_resumo"),
      resumo_diagnostico: strUp(formData, "resumo_diagnostico"),
      valor_bateria_nova: numOrNull(formData, "valor_bateria_nova"),
      observacoes: strUp(formData, "observacoes"),
      prazo_execucao: strUp(formData, "prazo_execucao"),
      garantia: strUp(formData, "garantia"),
      forma_pagamento: strUp(formData, "forma_pagamento"),
      retirada_envio: strUp(formData, "retirada_envio"),
      desconto: numOrNull(formData, "desconto") ?? 0,
      data_validade: str(formData, "data_validade") ?? undefined,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath(`/orcamentos/${id}`);
}

// Copia os itens do orçamento aprovado pra dentro da OS vinculada — peça por
// peça item (vira os_itens, origem "estoque", com a baixa de estoque normal
// quando tem peca_id) e mão de obra (vira os_mao_obra_itens, recalculando
// ordens_servico.valor_mao_obra do mesmo jeito que addOsMaoObraItem faz).
// Marca importado_os_em pra não deixar importar duas vezes sem querer.
export async function importarOrcamentoParaOs(orcamentoId: string) {
  const supabase = await createClient();

  const { data: orcamento, error: orcamentoError } = await supabase
    .from("orcamentos")
    .select("status, os_id, importado_os_em")
    .eq("id", orcamentoId)
    .single();
  if (orcamentoError) throw new Error(orcamentoError.message);
  if (orcamento.status !== "aprovado") throw new Error("O orçamento precisa estar aprovado pra importar pra OS");
  if (!orcamento.os_id) throw new Error("Esse orçamento não está vinculado a uma OS");
  if (orcamento.importado_os_em) throw new Error("Esse orçamento já foi importado pra OS");

  const { data: itens, error: itensError } = await supabase
    .from("orcamento_itens")
    .select("descricao, tipo, quantidade, valor_unitario, peca_id")
    .eq("orcamento_id", orcamentoId);
  if (itensError) throw new Error(itensError.message);
  if (!itens || itens.length === 0) throw new Error("O orçamento não tem itens pra importar");

  const osId = orcamento.os_id;
  const pecas = itens.filter((item) => item.tipo === "peca");
  const maoObra = itens.filter((item) => item.tipo === "mao_obra");

  if (pecas.length > 0) {
    const { error } = await supabase.from("os_itens").insert(
      pecas.map((item) => ({
        os_id: osId,
        peca_id: item.peca_id,
        descricao: item.descricao,
        origem: "estoque" as const,
        quantidade: item.quantidade,
        valor_unitario: item.valor_unitario,
      }))
    );
    if (error) throw new Error(error.message);

    // Mesma baixa de estoque que addOsItem faz quando o item veio do
    // estoque — o orçamento não reserva nada, então só agora, virando item
    // de verdade na OS, é que a peça sai de fato do estoque.
    for (const item of pecas) {
      if (item.peca_id) {
        await supabase.rpc("incrementar_quantidade_peca", { p_peca_id: item.peca_id, p_delta: -item.quantidade });
      }
    }
  }

  if (maoObra.length > 0) {
    const { error } = await supabase.from("os_mao_obra_itens").insert(
      maoObra.map((item) => ({
        os_id: osId,
        descricao: item.descricao,
        valor: item.quantidade * item.valor_unitario,
      }))
    );
    if (error) throw new Error(error.message);

    const { data: todosItensMaoObra, error: somaError } = await supabase
      .from("os_mao_obra_itens")
      .select("valor")
      .eq("os_id", osId);
    if (somaError) throw new Error(somaError.message);
    const totalMaoObra = (todosItensMaoObra ?? []).reduce((acc, i) => acc + i.valor, 0);
    const { error: updateError } = await supabase.from("ordens_servico").update({ valor_mao_obra: totalMaoObra }).eq("id", osId);
    if (updateError) throw new Error(updateError.message);
  }

  const { error: marcarError } = await supabase
    .from("orcamentos")
    .update({ importado_os_em: new Date().toISOString() })
    .eq("id", orcamentoId);
  if (marcarError) throw new Error(marcarError.message);

  revalidatePath(`/orcamentos/${orcamentoId}`);
  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/ordens-servico");
  revalidatePath("/dashboard");
  revalidatePath("/estoque");
}
