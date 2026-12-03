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
