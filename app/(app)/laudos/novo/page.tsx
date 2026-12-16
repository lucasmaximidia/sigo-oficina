import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { LaudoForm } from "@/components/voltlab/laudo-form";

export const dynamic = "force-dynamic";

interface OsParaLaudo {
  id: string;
  unidade: string;
  problema_relatado: string | null;
  clientes: { nome: string } | null;
}

export default async function NovoLaudoPage({ searchParams }: { searchParams: Promise<{ os_id?: string }> }) {
  const { os_id: osId } = await searchParams;
  if (!osId) notFound();

  const supabase = await createClient();
  const { data: os } = await supabase
    .from("ordens_servico")
    .select<string, OsParaLaudo>("id, unidade, problema_relatado, clientes(nome)")
    .eq("id", osId)
    .maybeSingle();

  if (!os || os.unidade !== "voltlab") notFound();

  // Cada OS tem um único laudo (criado junto com a OS) — se já existe, abre ele.
  const { data: existente } = await supabase.from("voltlab_laudos").select("id").eq("os_id", osId).maybeSingle();
  if (existente) redirect(`/laudos/${existente.id}`);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Novo Laudo Técnico" description="Teste de capacidade realizado na bancada." />
      <LaudoForm osId={os.id} clienteNome={os.clientes?.nome ?? "Cliente"} equipamentoDefeitoRelatado={os.problema_relatado} />
    </div>
  );
}
