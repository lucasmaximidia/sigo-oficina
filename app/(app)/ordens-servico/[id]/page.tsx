import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, User, Wrench, MessageSquareText, RotateCcw, Truck, Package, Zap, Wallet2, Building2, EyeOff, FileCheck2, Plus, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OsStepIndicator } from "@/components/os/os-step-indicator";
import { OsItensList } from "@/components/os/os-itens-list";
import { OsResumoValores } from "@/components/os/os-resumo-valores";
import { OsPagamentos } from "@/components/os/os-pagamentos";
import { OsNotaFiscal } from "@/components/os/os-nota-fiscal";
import { OsAcoes } from "@/components/os/os-acoes";
import { OsParadaToggle } from "@/components/os/os-parada-toggle";
import { FreteCard } from "@/components/os/frete-card";
import { OsRetiradaCard } from "@/components/os/os-retirada-card";
import { EmpresaAutorizadaCard } from "@/components/os/empresa-autorizada-card";
import { EquipamentoDialog } from "@/components/clientes/equipamento-dialog";
import { ProblemaRelatadoField } from "@/components/os/problema-relatado-field";
import { OsInfoAccordion } from "@/components/os/os-info-accordion";
import { OsObservacoes } from "@/components/os/os-observacoes";
import { OsMaoObraList } from "@/components/os/os-mao-obra-list";
import { WhatsappButton } from "@/components/ui/whatsapp-button";
import { formatDateTime } from "@/lib/utils";
import { urgenciaMap } from "@/lib/status";
import { getUnidadeAtual } from "@/lib/unidade";
import { Badge } from "@/components/ui/badge";
import type { OrdemServico, OsStatus, OsUrgencia, VoltlabLaudoConclusao } from "@/types";

export const dynamic = "force-dynamic";

interface OsDetalheRow extends OrdemServico {
  clientes: { id: string; nome: string; telefone: string | null; email: string | null } | null;
  equipamentos: { id: string; tipo: string; marca: string | null; modelo: string | null; numero_serie: string | null } | null;
}

interface LaudoResumo {
  id: string;
  numero: number;
  conclusao: VoltlabLaudoConclusao | null;
}

const CONCLUSAO_BADGE: Record<VoltlabLaudoConclusao, { label: string; variant: "success" | "warning" | "secondary" | "destructive" }> = {
  aprovada: { label: "Aprovada", variant: "success" },
  com_ressalvas: { label: "Com ressalvas", variant: "warning" },
  reparo: { label: "Reparo", variant: "secondary" },
  substituicao: { label: "Substituição", variant: "destructive" },
};

export default async function OrdemServicoDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const unidade = await getUnidadeAtual();
  const { id } = await params;

  const [
    { data: os },
    { data: itens },
    { data: pecas },
    { data: fretes },
    { data: prestadores },
    { data: lojas },
    { data: pagamentos },
    { data: empresasAutorizadas },
    { data: maoObraItens },
    { data: notaFiscal },
    { data: configNfse },
    { data: laudos },
  ] = await Promise.all([
    supabase
      .from("ordens_servico")
      .select<string, OsDetalheRow>(
        "*, clientes(id, nome, telefone, email), equipamentos(id, tipo, marca, modelo, numero_serie)"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("os_itens").select("*").eq("os_id", id).order("created_at", { ascending: true }),
    supabase.from("pecas").select("*").eq("unidade", unidade).order("nome", { ascending: true }),
    supabase.from("fretes").select("*").eq("os_id", id).order("created_at", { ascending: true }),
    supabase.from("prestadores_frete").select("*").order("nome", { ascending: true }),
    supabase.from("lojas_parceiras").select("*").order("nome", { ascending: true }),
    supabase.from("os_pagamentos").select("*").eq("os_id", id).order("data", { ascending: true }),
    supabase.from("empresas_autorizadas").select("*").eq("ativo", true).order("nome", { ascending: true }),
    supabase.from("os_mao_obra_itens").select("*").eq("os_id", id).order("created_at", { ascending: true }),
    supabase.from("notas_fiscais").select("*").eq("os_id", id).neq("status", "cancelada").maybeSingle(),
    supabase.from("configuracoes").select("nfse_obrigatoria_cartao_pix").eq("id", 1).single(),
    supabase
      .from("voltlab_laudos")
      .select<string, LaudoResumo>("id, numero, conclusao")
      .eq("os_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!os) notFound();

  const cliente = Array.isArray(os.clientes) ? os.clientes[0] : os.clientes;
  const equipamento = Array.isArray(os.equipamentos) ? os.equipamentos[0] : os.equipamentos;
  const totalPecas = (itens ?? []).reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
  const total = totalPecas + os.valor_mao_obra + os.valor_frete - os.desconto;
  const totalPago = (pagamentos ?? []).reduce((acc, p) => acc + p.valor, 0);
  const saldoDevedor = Math.max(0, total - totalPago);
  const urgencia = urgenciaMap[os.urgencia as OsUrgencia];

  return (
    <div>
      <Link href="/ordens-servico" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Voltar para Ordens de Serviço
      </Link>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold text-foreground md:text-2xl">
          OS #{String(os.numero).padStart(4, "0")}
        </h1>
        <span className={`inline-block size-2.5 rounded-full ${urgencia.dotClass}`} />
        <span className="text-sm text-muted-foreground">{urgencia.label}</span>
      </div>

      <Card className="mb-5 p-4 md:p-5">
        <OsStepIndicator osId={os.id} status={os.status as OsStatus} />
      </Card>

      {os.status !== "finalizado" && os.status !== "cancelado" && os.data_finalizacao && (
        <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-warning/30 bg-warning/5 p-4">
          <RotateCcw className="size-4.5 shrink-0 text-warning" />
          <p className="text-sm text-warning">
            Esta OS foi reaberta — os pagamentos anteriores foram removidos. Registre os pagamentos e finalize
            novamente quando quiser.
          </p>
        </div>
      )}

      <div className="mb-5">
        <OsParadaToggle osId={os.id} parada={os.parada} motivo={os.parada_motivo} />
      </div>

      <Card className="mb-5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="size-4.5 text-primary" />
            Ações
          </CardTitle>
        </CardHeader>
        <CardContent>
          <OsAcoes
            osId={os.id}
            status={os.status as OsStatus}
            numero={os.numero}
            clienteNome={cliente?.nome ?? "cliente"}
            clienteTelefone={cliente?.telefone ?? null}
            total={total}
            saldoDevedor={saldoDevedor}
            temEmpresaAutorizada={Boolean(os.empresa_autorizada_id)}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="size-4.5 text-primary" />
                Dados do Cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Info label="Nome" value={cliente?.nome} />
              <Info label="Telefone" value={cliente?.telefone} action={<WhatsappButton telefone={cliente?.telefone} />} />
              <Info label="E-mail" value={cliente?.email} />
              <Info label="Entrada" value={formatDateTime(os.data_entrada)} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Wrench className="size-4.5 text-primary" />
                  Dados do Equipamento
                </CardTitle>
                {equipamento && <EquipamentoDialog equipamento={equipamento} osId={os.id} unidade={os.unidade} />}
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Info label="Tipo" value={equipamento?.tipo} />
              <Info label="Marca" value={equipamento?.marca} />
              <Info label="Modelo" value={equipamento?.modelo} />
              <Info label="Número de série" value={equipamento?.numero_serie} />
            </CardContent>
          </Card>

          {os.unidade === "voltlab" && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <FileCheck2 className="size-4.5 text-primary" />
                    Laudo Técnico
                  </CardTitle>
                  {(laudos ?? []).length === 0 && (
                    <Link
                      href={`/laudos/novo?os_id=${os.id}`}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                    >
                      <Plus className="size-4" />
                      Abrir Laudo
                    </Link>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {(laudos ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum laudo técnico gerado para esta OS ainda.</p>
                ) : (
                  <div className="flex flex-col divide-y divide-border">
                    {(laudos ?? []).map((laudo) => (
                      <Link
                        key={laudo.id}
                        href={`/laudos/${laudo.id}`}
                        className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 hover:text-foreground"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-foreground">
                              Laudo #{String(laudo.numero).padStart(4, "0")}
                            </p>
                            {laudo.conclusao ? (
                              <Badge variant={CONCLUSAO_BADGE[laudo.conclusao].variant}>
                                {CONCLUSAO_BADGE[laudo.conclusao].label}
                              </Badge>
                            ) : (
                              <Badge variant="warning">Pendente</Badge>
                            )}
                          </div>
                          {!laudo.conclusao && (
                            <p className="text-xs text-muted-foreground">Toque para preencher o laudo desta OS.</p>
                          )}
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquareText className="size-4.5 text-primary" />
                Relato do Problema
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ProblemaRelatadoField osId={os.id} problemaRelatado={os.problema_relatado} />
              {os.diagnostico && (
                <div className="mt-3 rounded-lg bg-secondary p-3">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">Diagnóstico</p>
                  <p className="mt-1 text-sm text-foreground">{os.diagnostico}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="size-4.5 text-primary" />
                Peças e Serviços
              </CardTitle>
            </CardHeader>
            <CardContent>
              <OsItensList osId={os.id} itens={itens ?? []} pecas={pecas ?? []} lojas={lojas ?? []} />
              <OsMaoObraList osId={os.id} itens={maoObraItens ?? []} />
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <OsInfoAccordion
            defaultOpen=""
            sections={[
              {
                id: "empresa-autorizada",
                icon: <Building2 className="size-4.5 text-primary" />,
                title: "Empresa Autorizada",
                content: (
                  <EmpresaAutorizadaCard
                    osId={os.id}
                    empresasIniciais={empresasAutorizadas ?? []}
                    empresaAutorizadaId={os.empresa_autorizada_id}
                    numeroOsAutorizada={os.numero_os_autorizada}
                    referenciaAutorizada={os.referencia_autorizada}
                    produtoAutorizada={os.produto_autorizada}
                    numeroSerieAutorizada={os.numero_serie_autorizada}
                    numeroSerieEquipamento={equipamento?.numero_serie ?? null}
                  />
                ),
              },
              {
                id: "financeiro",
                icon: <Wallet2 className="size-4.5 text-primary" />,
                title: "Financeiro",
                content: (
                  <div className="flex flex-col gap-5">
                    <OsResumoValores os={os} totalPecas={totalPecas} maoObraItens={maoObraItens ?? []} />
                    <div className="flex flex-col gap-3 border-t border-border pt-4">
                      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Wallet2 className="size-4 text-primary" />
                        Pagamentos
                      </p>
                      <OsPagamentos osId={os.id} total={total} pagamentos={pagamentos ?? []} />
                    </div>
                    <div className="flex flex-col gap-3 border-t border-border pt-4">
                      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Wallet2 className="size-4 text-primary" />
                        Nota Fiscal
                      </p>
                      <OsNotaFiscal
                        osId={os.id}
                        status={os.status as OsStatus}
                        total={total}
                        formasPagamento={(pagamentos ?? []).map((p) => p.forma_pagamento)}
                        nota={notaFiscal}
                        nfseObrigatoriaAtiva={configNfse?.nfse_obrigatoria_cartao_pix ?? false}
                      />
                    </div>
                  </div>
                ),
              },
              {
                id: "frete",
                icon: <Truck className="size-4.5 text-primary" />,
                title: "Custo do Frete",
                content: (
                  <FreteCard osId={os.id} fretes={fretes ?? []} prestadoresIniciais={prestadores ?? []} valorCobrado={os.valor_frete} />
                ),
              },
              {
                id: "observacoes",
                icon: <EyeOff className="size-4.5 text-primary" />,
                title: "Observações",
                content: <OsObservacoes osId={os.id} observacoes={os.observacoes_internas} />,
              },
            ]}
          />

          {os.status !== "cancelado" && (
            <OsRetiradaCard
              key={os.data_retirada ?? "sem-retirada"}
              osId={os.id}
              garantiaDias={os.garantia_dias}
              dataRetirada={os.data_retirada}
              osFinalizada={os.status === "finalizado"}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function Info({ label, value, action }: { label: string; value?: string | null; action?: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 flex items-center gap-2 text-sm text-foreground">
        {value || "—"}
        {action}
      </p>
    </div>
  );
}
