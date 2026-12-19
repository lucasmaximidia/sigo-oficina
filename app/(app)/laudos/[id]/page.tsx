import { notFound } from "next/navigation";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { LaudoForm } from "@/components/voltlab/laudo-form";
import type { VoltlabLaudo } from "@/types";

export const dynamic = "force-dynamic";

interface LaudoComOs extends VoltlabLaudo {
  ordens_servico: { clientes: { nome: string } | null } | null;
}

export default async function LaudoDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: laudo } = await supabase
    .from("voltlab_laudos")
    .select<string, LaudoComOs>("*, ordens_servico(clientes(nome))")
    .eq("id", id)
    .maybeSingle();

  // Laudo Avulso (teste de bancada sem OS) não passa pelo formulário manual
  // de inspeção/diagnóstico — ele é visto/editado na própria tela do teste.
  if (!laudo || !laudo.os_id) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={`Laudo #${String(laudo.numero).padStart(4, "0")}`}
        description="Teste de capacidade realizado na bancada."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/api/voltlab/laudos/${laudo.id}/pdf`} target="_blank">
                <Download className="size-4" />
                Baixar PDF
              </Link>
            </Button>
            <Button asChild>
              <Link href={`/orcamentos/novo?os_id=${laudo.os_id}&laudo_id=${laudo.id}`}>
                <FileText className="size-4" />
                Gerar Orçamento
              </Link>
            </Button>
          </>
        }
      />
      <LaudoForm osId={laudo.os_id} clienteNome={laudo.ordens_servico?.clientes?.nome ?? "Cliente"} laudo={laudo} />
    </div>
  );
}
