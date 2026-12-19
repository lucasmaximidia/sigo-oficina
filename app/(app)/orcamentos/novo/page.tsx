import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { NovaOrcamentoForm } from "@/components/orcamentos/nova-orcamento-form";
import { NovaOrcamentoVoltlabForm, type OsOpcao } from "@/components/orcamentos/nova-orcamento-voltlab-form";
import { getUnidadeAtual } from "@/lib/unidade";
import type { VoltlabLaudo } from "@/types";

export const dynamic = "force-dynamic";

interface OsParaOrcamento {
  id: string;
  numero: number;
  unidade: string;
  clientes: { nome: string } | null;
}

interface LaudoParaOrcamento extends VoltlabLaudo {
  ordens_servico: { id: string; numero: number; clientes: { nome: string } | null } | null;
}

function montarResumoBateria(laudo: VoltlabLaudo): string {
  const partes: string[] = [];
  if (laudo.tensao_nominal) partes.push(`Tensão nominal: ${laudo.tensao_nominal}V`);
  if (laudo.capacidade_nominal) partes.push(`Capacidade nominal: ${laudo.capacidade_nominal}Ah`);
  if (laudo.tipo_celula) partes.push(`Química: ${laudo.tipo_celula}`);
  if (laudo.numero_celulas) partes.push(`${laudo.numero_celulas} células`);
  if (laudo.capacidade_medida) partes.push(`Capacidade medida: ${laudo.capacidade_medida}Ah`);
  return partes.join(" · ");
}

export default async function NovoOrcamentoPage({
  searchParams,
}: {
  searchParams: Promise<{ os_id?: string; laudo_id?: string }>;
}) {
  const unidade = await getUnidadeAtual();

  if (unidade !== "voltlab") {
    const supabase = await createClient();
    const { data: clientes } = await supabase
      .from("clientes")
      .select("id, nome, telefone")
      .order("nome", { ascending: true });

    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Novo Orçamento" description="Monte um orçamento com peças e mão de obra para o cliente." />
        <NovaOrcamentoForm clientes={clientes ?? []} />
      </div>
    );
  }

  const { os_id: osId, laudo_id: laudoId } = await searchParams;
  const supabase = await createClient();

  if (laudoId) {
    const { data: laudo } = await supabase
      .from("voltlab_laudos")
      .select<string, LaudoParaOrcamento>("*, ordens_servico(id, numero, clientes(nome))")
      .eq("id", laudoId)
      .maybeSingle();

    if (!laudo || !laudo.ordens_servico) notFound();

    const equipamentoLaudo =
      laudo.equipamento_tipo === "outro" ? laudo.equipamento_tipo_outro : laudo.equipamento_tipo;

    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Novo Orçamento" description="Baseado no laudo técnico de bateria." />
        <NovaOrcamentoVoltlabForm
          osId={laudo.ordens_servico.id}
          numeroOs={laudo.ordens_servico.numero}
          clienteNome={laudo.ordens_servico.clientes?.nome ?? "Cliente"}
          laudoId={laudo.id}
          laudoNumero={laudo.numero ?? undefined}
          defaultEquipamento={equipamentoLaudo ?? undefined}
          defaultBateriaResumo={montarResumoBateria(laudo)}
          defaultResumoDiagnostico={laudo.o_que_encontramos ?? undefined}
        />
      </div>
    );
  }

  if (osId) {
    const { data: os } = await supabase
      .from("ordens_servico")
      .select<string, OsParaOrcamento>("id, numero, unidade, clientes(nome)")
      .eq("id", osId)
      .maybeSingle();

    if (!os || os.unidade !== "voltlab") notFound();

    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Novo Orçamento" description="Monte um orçamento com peças e mão de obra para o cliente." />
        <NovaOrcamentoVoltlabForm osId={os.id} numeroOs={os.numero} clienteNome={os.clientes?.nome ?? "Cliente"} />
      </div>
    );
  }

  const { data: ordens } = await supabase
    .from("ordens_servico")
    .select<string, OsParaOrcamento>("id, numero, unidade, clientes(nome)")
    .eq("unidade", "voltlab")
    .neq("status", "cancelado")
    .order("data_entrada", { ascending: false })
    .limit(100);

  const osOptions: OsOpcao[] = (ordens ?? []).map((os) => ({
    id: os.id,
    numero: os.numero,
    clienteNome: os.clientes?.nome ?? "Cliente",
  }));

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Novo Orçamento" description="Monte um orçamento com peças e mão de obra para o cliente." />
      <NovaOrcamentoVoltlabForm osOptions={osOptions} />
    </div>
  );
}
