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
  numero: number | null;
  avulso_numero: number | null;
  data_teste: string;
  conclusao: VoltlabLaudoConclusao | null;
  equipamento_tipo: string | null;
  ordens_servico: { numero: number; clientes: { nome: string } | null } | null;
  voltlab_testes: { id: string }[] | null;
}

const CONCLUSAO_BADGE: Record<VoltlabLaudoConclusao, { label: string; variant: "success" | "warning" | "secondary" | "destructive" }> = {
  aprovada: { label: "Aprovada", variant: "success" },
  com_ressalvas: { label: "Com ressalvas", variant: "warning" },
  reparo: { label: "Reparo", variant: "secondary" },
  substituicao: { label: "Substituição", variant: "destructive" },
};

export default async function LaudosPage() {
  const supabase = await createClient();
  const { data: laudosBrutos } = await supabase
    .from("voltlab_laudos")
    .select<string, LaudoLista>(
      "id, numero, avulso_numero, data_teste, conclusao, equipamento_tipo, ordens_servico(numero, clientes(nome)), voltlab_testes(id)"
    )
    .order("created_at", { ascending: false });

  // Pendentes (sem conclusão) primeiro: é o que ainda precisa ir pra bancada.
  const laudos = [...(laudosBrutos ?? [])].sort((a, b) => Number(Boolean(a.conclusao)) - Number(Boolean(b.conclusao)));

  return (
    <div>
      <PageHeader title="Laudos Técnicos" description="Cada OS da VoltLab já tem o seu laudo. Pendentes aparecem primeiro." />

      <Card className="p-0">
        <div className="flex flex-col divide-y divide-border">
          {(laudos ?? []).map((laudo) => {
            const testeId = laudo.voltlab_testes?.[0]?.id;
            return (
            <Link
              key={laudo.id}
              href={laudo.ordens_servico ? `/laudos/${laudo.id}` : testeId ? `/voltlab/testes/${testeId}` : `/laudos/${laudo.id}`}
              className="flex items-center gap-3 p-4 transition-colors hover:bg-secondary/50"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    {laudo.ordens_servico
                      ? `Laudo #${String(laudo.numero).padStart(4, "0")}`
                      : `Avulso ${String(laudo.avulso_numero ?? 0).padStart(2, "0")}`}
                  </p>
                  {laudo.conclusao ? (
                    <Badge variant={CONCLUSAO_BADGE[laudo.conclusao].variant}>{CONCLUSAO_BADGE[laudo.conclusao].label}</Badge>
                  ) : (
                    <Badge variant="warning">Pendente</Badge>
                  )}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {laudo.ordens_servico?.clientes?.nome ?? "Cliente"}
                  {laudo.ordens_servico ? ` · OS #${String(laudo.ordens_servico.numero).padStart(4, "0")}` : ""}
                  {laudo.equipamento_tipo ? ` · ${laudo.equipamento_tipo}` : ""}
                  {laudo.conclusao ? ` · ${formatDate(laudo.data_teste)}` : " · aguardando teste"}
                </p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
            );
          })}
        </div>
        {(laudos ?? []).length === 0 && (
          <EmptyState
            icon={<FileCheck2 className="size-5" />}
            title="Nenhum laudo ainda"
            description="O laudo é criado sozinho ao abrir uma OS da VoltLab."
            className="py-10"
          />
        )}
      </Card>
    </div>
  );
}
