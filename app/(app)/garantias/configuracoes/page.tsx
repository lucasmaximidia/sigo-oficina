import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { ConfigGarantiaForm } from "@/components/garantias/config-garantia-form";
import { getUnidadeAtual } from "@/lib/unidade";

export const dynamic = "force-dynamic";

export default async function ConfiguracoesGarantiaPage() {
  const supabase = await createClient();
  const unidade = await getUnidadeAtual();
  const { data: config } = await supabase.from("configuracoes_unidade").select("*").eq("unidade", unidade).single();

  return (
    <div>
      <Link href="/garantias" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Voltar para Garantias
      </Link>
      <PageHeader title="Configurações de Garantia" description="Gerencie os termos, prazos e alertas para os certificados de garantia gerados pelo sistema." />
      {config && <ConfigGarantiaForm config={config} />}
    </div>
  );
}
