import Link from "next/link";
import { FileCheck2, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/utils";
import type { VoltlabLaudoConclusao } from "@/types";

export const dynamic = "force-dynamic";

interface LaudoLista {
  id: string;
  numero: number;
  data_teste: string;
  conclusao: VoltlabLaudoConclusao | null;
  equipamento_tipo: string | null;
  ordens_servico: { numero: number; clientes: { nome: string } | null } | null;
}

const CONCLUSAO_BADGE: Record<VoltlabLaudoConclusao, { label: string; variant: "success" | "warning" | "secondary" | "destructive" }> = {
  aprovada: { label: "Aprovada", variant: "success" },
  com_ressalvas: { label: "Com ressalvas", variant: "warning" },
  reparo: { label: "Reparo", variant: "secondary" },
  substituicao: { label: "Substituição", variant: "destructive" },
};

export default async function LaudosPage() {
  const supabase = await createClient();
  const { data: laudos } = await supabase
    .from("voltlab_laudos")
    .select<string, LaudoLista>("id, numero, data_teste, conclusao, equipamento_tipo, ordens_servico(numero, clientes(nome))")
    .order("created_at", { ascending: false });

  return (
    <div>
      <PageHeader title="Laudos Técnicos" description="Laudos de teste de capacidade de bateria, por OS." />

      <Card className="p-0">
        <div className="flex flex-col divide-y divide-border">
          {(laudos ?? []).map((laudo) => (
            <Link
              key={laudo.id}
              href={`/laudos/${laudo.id}`}
              className="flex items-center gap-3 p-4 transition-colors hover:bg-secondary/50"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">Laudo #{String(laudo.numero).padStart(4, "0")}</p>
                  {laudo.conclusao && (
                    <Badge variant={CONCLUSAO_BADGE[laudo.conclusao].variant}>{CONCLUSAO_BADGE[laudo.conclusao].label}</Badge>
                  )}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {laudo.ordens_servico?.clientes?.nome ?? "Cliente"}
                  {laudo.ordens_servico ? ` · OS #${String(laudo.ordens_servico.numero).padStart(4, "0")}` : ""}
                  {laudo.equipamento_tipo ? ` · ${laudo.equipamento_tipo}` : ""}
                  {` · ${formatDate(laudo.data_teste)}`}
                </p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </div>
        {(laudos ?? []).length === 0 && (
          <EmptyState
            icon={<FileCheck2 className="size-5" />}
            title="Nenhum laudo ainda"
            description="Os laudos técnicos são criados a partir de uma Ordem de Serviço."
            className="py-10"
          />
        )}
      </Card>
    </div>
  );
}
