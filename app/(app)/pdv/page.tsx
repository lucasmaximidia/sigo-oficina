import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { PdvClient } from "@/components/pdv/pdv-client";
import { getUnidadeAtual } from "@/lib/unidade";
import type { VendaPdv } from "@/types";

export const dynamic = "force-dynamic";

interface VendaComItens extends VendaPdv {
  venda_itens: { descricao: string; quantidade: number }[];
}

export default async function PdvPage() {
  const supabase = await createClient();
  const unidade = await getUnidadeAtual();
  const [{ data: pecas }, { data: vendas }, { data: config }] = await Promise.all([
    supabase.from("pecas").select("*").eq("unidade", unidade).order("nome", { ascending: true }),
    supabase
      .from("vendas_pdv")
      .select<string, VendaComItens>("*, venda_itens(descricao, quantidade)")
      .eq("unidade", unidade)
      .is("deletado_em", null)
      .order("created_at", { ascending: false })
      .limit(6),
    supabase.from("configuracoes").select("nfse_obrigatoria_cartao_pix").eq("id", 1).single(),
  ]);

  return (
    <div>
      <PageHeader
        title="Ponto de Venda"
        description="Venda rápida de peças e serviços avulsos."
        actions={
          <Badge variant="success" className="h-9 rounded-xl px-3 text-sm">
            Caixa Aberto
          </Badge>
        }
      />
      <PdvClient
        pecas={pecas ?? []}
        vendasRecentes={vendas ?? []}
        nfseObrigatoriaAtiva={config?.nfse_obrigatoria_cartao_pix ?? false}
      />
    </div>
  );
}
