"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { VoltlabLaudoConclusao, VoltlabLaudoEncerradoPor, VoltlabLaudoGrupo } from "@/types";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}
// Mesma convenção do resto do app: texto livre digitado pelo usuário é
// salvo em maiúsculo.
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
function intOrNull(fd: FormData, key: string): number | null {
  const n = numOrNull(fd, key);
  return n === null ? null : Math.round(n);
}
function bool(fd: FormData, key: string): boolean {
  return fd.get(key) === "on";
}

// A tabela de grupos (S1, S2...) do teste de capacidade chega como JSON num
// campo escondido — tamanho varia por bateria, então não dá pra ter uma
// coluna fixa por grupo.
function parseGrupos(fd: FormData): VoltlabLaudoGrupo[] {
  const raw = fd.get("grupos");
  if (typeof raw !== "string" || !raw.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const paraNumero = (v: unknown): number | null => {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() !== "") {
      const n = parseFloat(v.replace(",", "."));
      return Number.isFinite(n) ? n : null;
    }
    return null;
  };
  return parsed
    .filter((g): g is Record<string, unknown> => Boolean(g) && typeof g === "object" && typeof (g as { grupo?: unknown }).grupo === "string")
    .map((g) => ({
      grupo: String(g.grupo).trim(),
      cheia: paraNumero(g.cheia),
      fim_teste: paraNumero(g.fim_teste),
      miliohm: paraNumero(g.miliohm),
    }))
    .filter((g) => g.grupo !== "");
}

// O formulário tem 3 campos separados (h/min/s), igual ao "h : min : s" do
// PDF — combina num total em segundos pra guardar numa coluna só.
function tempoTesteSegundos(fd: FormData): number | null {
  const h = intOrNull(fd, "tempo_h") ?? 0;
  const m = intOrNull(fd, "tempo_min") ?? 0;
  const s = intOrNull(fd, "tempo_s") ?? 0;
  const total = h * 3600 + m * 60 + s;
  return total > 0 ? total : null;
}

function camposComuns(formData: FormData) {
  const grupos = parseGrupos(formData);
  const tensoesCheia = grupos.map((g) => g.cheia).filter((v): v is number => v != null);
  const maiorTensao = tensoesCheia.length ? Math.max(...tensoesCheia) : null;
  const menorTensao = tensoesCheia.length ? Math.min(...tensoesCheia) : null;
  const diferencaGrupos = maiorTensao != null && menorTensao != null ? Number((maiorTensao - menorTensao).toFixed(3)) : null;

  return {
    data_teste: str(formData, "data_teste") ?? undefined,
    data_entrada: str(formData, "data_entrada"),
    responsavel_tecnico: strUp(formData, "responsavel_tecnico"),
    equipamento_tipo: str(formData, "equipamento_tipo"),
    equipamento_tipo_outro: strUp(formData, "equipamento_tipo_outro"),
    modelo_referencia: strUp(formData, "modelo_referencia"),
    numero_serie: strUp(formData, "numero_serie"),
    configuracao: strUp(formData, "configuracao"),
    tensao_nominal: numOrNull(formData, "tensao_nominal"),
    capacidade_nominal: numOrNull(formData, "capacidade_nominal"),
    energia_nominal: numOrNull(formData, "energia_nominal"),
    tipo_celula: strUp(formData, "tipo_celula"),
    numero_celulas: intOrNull(formData, "numero_celulas"),
    inspecao_carcaca_integra: bool(formData, "inspecao_carcaca_integra"),
    inspecao_conectores_ok: bool(formData, "inspecao_conectores_ok"),
    inspecao_sem_estufamento: bool(formData, "inspecao_sem_estufamento"),
    inspecao_sem_oxidacao: bool(formData, "inspecao_sem_oxidacao"),
    inspecao_sem_cheiro_aquecimento: bool(formData, "inspecao_sem_cheiro_aquecimento"),
    defeito_relatado: strUp(formData, "defeito_relatado"),
    equipamento_teste: strUp(formData, "equipamento_teste"),
    modo_teste: strUp(formData, "modo_teste"),
    corrente_descarga: numOrNull(formData, "corrente_descarga"),
    tensao_corte: numOrNull(formData, "tensao_corte"),
    tensao_inicial: numOrNull(formData, "tensao_inicial"),
    tensao_final_repouso: numOrNull(formData, "tensao_final_repouso"),
    resistencia_interna: numOrNull(formData, "resistencia_interna"),
    temperatura_ambiente: numOrNull(formData, "temperatura_ambiente"),
    capacidade_medida: numOrNull(formData, "capacidade_medida"),
    energia_medida: numOrNull(formData, "energia_medida"),
    tempo_teste_segundos: tempoTesteSegundos(formData),
    teste_encerrado_por: str(formData, "teste_encerrado_por") as VoltlabLaudoEncerradoPor | null,
    teste_encerrado_por_outro: strUp(formData, "teste_encerrado_por_outro"),
    grupos,
    maior_tensao: maiorTensao,
    menor_tensao: menorTensao,
    diferenca_grupos: diferencaGrupos,
    o_que_encontramos: strUp(formData, "o_que_encontramos"),
    recomendacao: strUp(formData, "recomendacao"),
    conclusao: str(formData, "conclusao") as VoltlabLaudoConclusao | null,
  };
}

export async function criarLaudo(osId: string, formData: FormData) {
  const supabase = await createClient();

  // Um laudo por OS: o banco já cria o laudo pendente junto com a OS, então
  // normalmente ele existe — nesse caso só preenche.
  const { data: existente } = await supabase.from("voltlab_laudos").select("id").eq("os_id", osId).maybeSingle();
  if (existente) {
    await atualizarLaudo(existente.id, formData);
    return existente.id as string;
  }
  const { data: laudo, error } = await supabase
    .from("voltlab_laudos")
    .insert({ os_id: osId, ...camposComuns(formData) })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/laudos");
  return laudo.id as string;
}

export async function atualizarLaudo(id: string, formData: FormData) {
  const supabase = await createClient();
  const { data: laudo, error } = await supabase
    .from("voltlab_laudos")
    .update(camposComuns(formData))
    .eq("id", id)
    .select("os_id")
    .single();
  if (error) throw new Error(error.message);

  revalidatePath(`/laudos/${id}`);
  revalidatePath(`/ordens-servico/${laudo.os_id}`);
  revalidatePath("/laudos");
}

export async function excluirLaudo(id: string) {
  const supabase = await createClient();
  const { data: laudo, error: fetchError } = await supabase.from("voltlab_laudos").select("os_id").eq("id", id).single();
  if (fetchError) throw new Error(fetchError.message);

  const { error } = await supabase.from("voltlab_laudos").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/laudos");
  revalidatePath(`/ordens-servico/${laudo.os_id}`);
}
