import { createClient } from "@/lib/supabase/server";
import { PagamentoOperador } from "@/components/kids/pagamento-operador";
import type { ItemPedidoKids } from "@/types";

export const dynamic = "force-dynamic";

export default async function KidsPagamentoPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const hoje = new Date();
  const inicioDoDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).toISOString();

  const [{ data: precos }, { data: carrinhos }, { data: pagamentosRaw }] = await Promise.all([
    supabase.from("kids_precos").select("*").eq("ativo", true).order("ordem", { ascending: true }),
    supabase.from("kids_carrinhos").select("*").eq("ativo", true).order("ordem", { ascending: true }),
    user
      ? supabase
          .from("kids_pagamentos")
          .select("id, tempo_min, valor, forma_pagamento, status, created_at, carrinho_id, itens")
          .eq("operador_id", user.id)
          .gte("created_at", inicioDoDia)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: null }),
  ]);

  const nomePorCarrinhoId = new Map((carrinhos ?? []).map((c) => [c.id, c.nome]));
  const pagamentosHoje = (pagamentosRaw ?? []).map((p) => ({
    ...p,
    carrinho_nome: p.carrinho_id ? (nomePorCarrinhoId.get(p.carrinho_id) ?? null) : null,
    itens: p.itens as ItemPedidoKids[] | null,
  }));

  return (
    <div className="kids-theme min-h-dvh bg-background">
      <PagamentoOperador precos={precos ?? []} carrinhos={carrinhos ?? []} pagamentosHoje={pagamentosHoje} />
    </div>
  );
}
