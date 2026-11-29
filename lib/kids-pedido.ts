import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { ItemPedidoKids } from "@/types";

export interface PedidoKids {
  itens: ItemPedidoKids[];
  tempoTotal: number;
  valorTotal: number;
}

// Monta a composição real do pedido a partir só dos tempos escolhidos (ex.:
// [15, 5]) — o valor de cada um vem sempre de kids_precos aqui no servidor,
// nunca do cliente. Usado tanto pelo pagamento manual quanto pela cobrança
// Pix, pra permitir somar mais de um tempo (15+5=20min, 2x15=30min etc) num
// pagamento só.
export async function montarPedidoKids(supabase: SupabaseClient<Database>, tempos: unknown): Promise<PedidoKids> {
  if (!Array.isArray(tempos) || tempos.length === 0 || !tempos.every((t) => typeof t === "number" && t > 0)) {
    throw new Error("Escolha pelo menos um tempo");
  }
  if (tempos.length > 20) throw new Error("Muitos itens no mesmo pedido");

  const temposUnicos = [...new Set(tempos)];
  const { data: precosAtivos, error } = await supabase
    .from("kids_precos")
    .select("tempo_min, valor")
    .eq("ativo", true)
    .in("tempo_min", temposUnicos);
  if (error) throw new Error(error.message);

  const valorPorTempo = new Map((precosAtivos ?? []).map((p) => [p.tempo_min, p.valor]));
  const itens: ItemPedidoKids[] = tempos.map((tempo_min) => {
    const valor = valorPorTempo.get(tempo_min);
    if (valor === undefined) throw new Error(`O tempo de ${tempo_min} min não está mais disponível`);
    return { tempo_min, valor };
  });

  const tempoTotal = itens.reduce((soma, i) => soma + i.tempo_min, 0);
  const valorTotal = itens.reduce((soma, i) => soma + i.valor, 0);
  return { itens, tempoTotal, valorTotal };
}
