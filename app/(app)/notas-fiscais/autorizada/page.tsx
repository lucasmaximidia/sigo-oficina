import { PageHeader } from "@/components/layout/page-header";
import { NotaFiscalAutorizadaForm } from "@/components/notas-fiscais/nota-fiscal-autorizada-form";

export const dynamic = "force-dynamic";

export default function NotaFiscalAutorizadaPage() {
  return (
    <div>
      <PageHeader title="Nota fiscal para autorizada" description="Emite uma NFS-e direto pro CNPJ de uma autorizada, sem vínculo com uma OS." />
      <NotaFiscalAutorizadaForm />
    </div>
  );
}
