import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, User, FileText, Package, Zap, Calculator, Wrench, FileCheck2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrcamentoStatusMenu } from "@/components/orcamentos/orcamento-status-menu";
import { OrcamentoItensList } from "@/components/orcamentos/orcamento-itens-list";
import { OrcamentoResumoForm } from "@/components/orcamentos/orcamento-resumo-form";
import { OrcamentoVoltlabForm } from "@/components/orcamentos/orcamento-voltlab-form";
import { OrcamentoAcoes } from "@/components/orcamentos/orcamento-acoes";
import { formatDate, numeroOrcamento } from "@/lib/utils";
import { getUnidadeAtual } from "@/lib/unidade";
import type { Orcamento, OrcamentoStatus } from "@/types";

export const dynamic = "force-dynamic";

interface OrcamentoDetalheRow extends Orcamento {
  clientes: { id: string; nome: string; telefone: string | null; email: string | null } | null;
  ordens_servico: { numero: number } | null;
  voltlab_laudos: { numero: number } | null;
}

export default async function OrcamentoDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const unidade = await getUnidadeAtual();
  const { id } = await params;

  const [{ data: orcamento }, { data: itens }, { data: pecas }] = await Promise.all([
    supabase
      .from("orcamentos")
      .select<string, OrcamentoDetalheRow>(
        "*, clientes(id, nome, telefone, email), ordens_servico(numero), voltlab_laudos(numero)"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("orcamento_itens").select("*").eq("orcamento_id", id).order("created_at", { ascending: true }),
    supabase.from("pecas").select("*").eq("unidade", unidade).order("nome", { ascending: true }),
  ]);

  if (!orcamento) notFound();

  const totalItens = (itens ?? []).reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
  const total = Math.max(0, totalItens - orcamento.desconto);
  const readOnly = orcamento.status === "aprovado" || orcamento.status === "recusado";
  const isVoltlab = orcamento.unidade === "voltlab";

  return (
    <div>
      <Link href="/orcamentos" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Voltar para Orçamentos
      </Link>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-foreground md:text-2xl">
          Orçamento #ORC-{numeroOrcamento(orcamento)}
        </h1>
        <OrcamentoStatusMenu orcamentoId={orcamento.id} status={orcamento.status as OrcamentoStatus} />
      </div>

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
              <Info label="Nome" value={orcamento.clientes?.nome} />
              <Info label="Telefone" value={orcamento.clientes?.telefone} />
              <Info label="Criado em" value={formatDate(orcamento.created_at)} />
              <Info label="Válido até" value={formatDate(orcamento.data_validade)} />
              {isVoltlab && orcamento.os_id && (
                <Info
                  label="Ordem de Serviço"
                  value={orcamento.ordens_servico ? `OS #${String(orcamento.ordens_servico.numero).padStart(4, "0")}` : "—"}
                  action={
                    <Link href={`/ordens-servico/${orcamento.os_id}`} className="text-xs text-primary hover:underline">
                      <Wrench className="size-3.5" />
                    </Link>
                  }
                />
              )}
              {isVoltlab && orcamento.laudo_id && (
                <Info
                  label="Laudo de referência"
                  value={orcamento.voltlab_laudos ? `Laudo #${String(orcamento.voltlab_laudos.numero).padStart(4, "0")}` : "—"}
                  action={
                    <Link href={`/laudos/${orcamento.laudo_id}`} className="text-xs text-primary hover:underline">
                      <FileCheck2 className="size-3.5" />
                    </Link>
                  }
                />
              )}
            </CardContent>
          </Card>

          {!isVoltlab && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="size-4.5 text-primary" />
                  Descrição
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{orcamento.descricao || "Nenhuma descrição informada."}</p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="size-4.5 text-primary" />
                Itens do Orçamento
              </CardTitle>
            </CardHeader>
            <CardContent>
              <OrcamentoItensList
                orcamentoId={orcamento.id}
                itens={itens ?? []}
                pecas={pecas ?? []}
                readOnly={readOnly}
                mostrarMargem={unidade === "voltlab"}
              />
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="size-4.5 text-primary" />
                Ações
              </CardTitle>
            </CardHeader>
            <CardContent>
              <OrcamentoAcoes
                orcamentoId={orcamento.id}
                numero={orcamento.numero}
                revisao={orcamento.revisao}
                clienteNome={orcamento.clientes?.nome ?? "cliente"}
                clienteTelefone={orcamento.clientes?.telefone ?? null}
                total={total}
                osNumero={isVoltlab && orcamento.os_id ? orcamento.ordens_servico?.numero ?? null : null}
                aprovado={orcamento.status === "aprovado"}
                importadoOsEm={orcamento.importado_os_em}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="size-4.5 text-primary" />
                {isVoltlab ? "Bateria, Diagnóstico e Resumo" : "Resumo"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isVoltlab ? (
                <OrcamentoVoltlabForm orcamento={orcamento} totalItens={totalItens} />
              ) : (
                <OrcamentoResumoForm orcamento={orcamento} totalItens={totalItens} />
              )}
            </CardContent>
          </Card>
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
