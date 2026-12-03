import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { NovaOsForm } from "@/components/os/nova-os-form";
import { getUnidadeAtual } from "@/lib/unidade";

export const dynamic = "force-dynamic";

export default async function NovaOsPage() {
  const supabase = await createClient();
  const unidade = await getUnidadeAtual();
  const { data: clientes } = await supabase
    .from("clientes")
    .select("id, nome, telefone")
    .order("nome", { ascending: true });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Nova Ordem de Serviço" description="Registre os dados do cliente, equipamento e problema relatado." />
      <NovaOsForm clientes={clientes ?? []} unidade={unidade} />
    </div>
  );
}
