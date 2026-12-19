import Link from "next/link";
import { Trash2, ChevronRight, Tag } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmpresaForm } from "@/components/configuracoes/empresa-form";
import { VoltlabTestadorForm } from "@/components/configuracoes/voltlab-testador-form";
import { DashboardForm } from "@/components/configuracoes/dashboard-form";
import { NfseForm } from "@/components/configuracoes/nfse-form";
import { NotificacoesPushCard } from "@/components/configuracoes/notificacoes-push-card";
import { BackupTotalButton } from "@/components/configuracoes/backup-total-button";
import { ResetSistemaDialog } from "@/components/configuracoes/reset-sistema-dialog";
import { getUnidadeAtual } from "@/lib/unidade";

export const dynamic = "force-dynamic";

export default async function ConfiguracoesPage() {
  const supabase = await createClient();
  // resetarSistema() apaga TUDO (todas as unidades) — não existe uma versão
  // "só da VoltLab" dele. Essa tela é reaproveitada pelas duas unidades
  // (ver VOLTLAB_NAV_ITEMS em lib/nav.ts), então o botão só aparece na
  // Oficina pra ninguém resetar o sistema inteiro sem querer de dentro da
  // VoltLab.
  const unidade = await getUnidadeAtual();
  const [{ data: config }, { data: configUnidade }, { data: dispositivos }] = await Promise.all([
    supabase.from("configuracoes").select("*").eq("id", 1).single(),
    supabase.from("configuracoes_unidade").select("*").eq("unidade", unidade).single(),
    supabase
      .from("push_subscriptions")
      .select("id, endpoint, user_agent, created_at")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Configurações do Sistema" description="Gerencie as informações base da sua oficina e políticas do sistema." />
      <div className="flex flex-col gap-5">
        {configUnidade && <EmpresaForm config={configUnidade} />}
        {configUnidade && unidade === "voltlab" && <VoltlabTestadorForm config={configUnidade} />}
        {config && <DashboardForm config={config} />}
        {config && <NotificacoesPushCard config={config} dispositivos={dispositivos ?? []} />}
        {config && <NfseForm config={config} />}
        <Card>
          <Link href="/configuracoes/etiquetas">
            <CardContent className="flex items-center justify-between gap-3 py-4 md:py-4">
              <div className="flex items-center gap-2.5">
                <Tag className="size-4.5 text-primary" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Etiquetas</p>
                  <p className="text-xs text-muted-foreground">
                    Logo, tamanho e campos das etiquetas de impressão, OS e autorizada.
                  </p>
                </div>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </CardContent>
          </Link>
        </Card>
        <Card>
          <Link href="/configuracoes/lixeira">
            <CardContent className="flex items-center justify-between gap-3 py-4 md:py-4">
              <div className="flex items-center gap-2.5">
                <Trash2 className="size-4.5 text-primary" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Lixeira</p>
                  <p className="text-xs text-muted-foreground">Restaure contas, despesas e vendas excluídas.</p>
                </div>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </CardContent>
          </Link>
        </Card>
        <BackupTotalButton />
        {unidade === "oficina" && <ResetSistemaDialog />}
      </div>
    </div>
  );
}
