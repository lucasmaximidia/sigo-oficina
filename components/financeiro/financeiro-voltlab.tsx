import { ArrowUpCircle, ArrowDownCircle, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DespesaDialog } from "@/components/locacao/despesa-dialog";
import { DespesaDeleteButton } from "@/components/locacao/despesa-delete-button";
import { agoraBR, formatCurrency, formatDate } from "@/lib/utils";

const FORMA_LABEL: Record<string, string> = {
  pix: "PIX",
  cartao: "Cartão",
  dinheiro: "Dinheiro",
  transferencia: "Transferência",
};

// A VoltLab não tem caixa próprio — pagamentos de OS/PDV e compras de peça
// entram direto no caixa da Locação (ver lib/locacao-voltlab-sync.ts e
// lib/voltlab-pecas-actions.ts), marcados com origem = 'voltlab'. Esta
// tela mostra a fatia da VoltLab dentro desse caixa compartilhado. As
// entradas continuam só leitura (vêm de OS/PDV — editar exigiria mexer no
// pagamento de origem, na tela de onde ele veio); já uma saída avulsa (ex.:
// aluguel do ponto, conta de luz) pode ser lançada direto por aqui, igual
// ao botão equivalente da Locação, só que marcada como origem = 'voltlab'.
export async function FinanceiroVoltlab() {
  const supabase = await createClient();
  const { ano: anoAtual, mes: mesAtual } = agoraBR();
  const inicioMes = `${anoAtual}-${String(mesAtual).padStart(2, "0")}-01`;

  const [{ data: entradas }, { data: despesas }] = await Promise.all([
    supabase.from("locacao_outras_entradas").select("*").eq("origem", "voltlab").order("data", { ascending: false }),
    supabase.from("locacao_despesas").select("*").eq("origem", "voltlab").order("data", { ascending: false }),
  ]);

  const despesaIds = (despesas ?? []).map((d) => d.id);
  // Uma saída origem="voltlab" pode ter sido criada por uma compra de peça
  // no Estoque (locacao_despesas.id referenciado em voltlab_compras_pecas.
  // despesa_id, ON DELETE CASCADE) — essa não pode ser apagada por aqui, só
  // pela tela de Estoque, senão a compra junto some.
  const { data: comprasVinculadas } = despesaIds.length
    ? await supabase.from("voltlab_compras_pecas").select("despesa_id").in("despesa_id", despesaIds)
    : { data: [] as { despesa_id: string | null }[] };
  const despesaIdsComCompra = new Set((comprasVinculadas ?? []).map((c) => c.despesa_id));

  const entradasMes = (entradas ?? []).filter((e) => e.data >= inicioMes).reduce((acc, r) => acc + r.valor, 0);
  const despesasMes = (despesas ?? []).filter((d) => d.data >= inicioMes).reduce((acc, r) => acc + r.valor, 0);
  const saldoMes = entradasMes - despesasMes;

  return (
    <div>
      <PageHeader
        title="Financeiro da VoltLab"
        description="Entradas e saídas da VoltLab — o dinheiro é o mesmo caixa da Locação, aqui é só a fatia da VoltLab."
        actions={<DespesaDialog veiculos={[]} origem="voltlab" />}
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard icon={ArrowUpCircle} label="Entradas no mês" value={formatCurrency(entradasMes)} tone="success" flat />
        <StatCard icon={ArrowDownCircle} label="Saídas no mês" value={formatCurrency(despesasMes)} tone="danger" flat />
        <StatCard icon={Wallet} label="Saldo do mês" value={formatCurrency(saldoMes)} tone={saldoMes >= 0 ? "highlight" : "danger"} flat />
      </div>

      <Card className="mb-6 p-0">
        <div className="border-b border-border p-4">
          <p className="text-sm font-semibold text-foreground">Entradas</p>
        </div>
        <div className="flex flex-col divide-y divide-border">
          {(entradas ?? []).map((e) => (
            <div key={e.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{e.descricao}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(e.data)}
                  {e.forma_pagamento ? ` · ${FORMA_LABEL[e.forma_pagamento] ?? e.forma_pagamento}` : ""}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold text-success">+{formatCurrency(e.valor)}</p>
            </div>
          ))}
        </div>
        {(entradas ?? []).length === 0 && (
          <EmptyState icon={<ArrowUpCircle className="size-5" />} title="Nenhuma entrada registrada ainda" className="py-6" />
        )}
      </Card>

      <Card className="p-0">
        <div className="border-b border-border p-4">
          <p className="text-sm font-semibold text-foreground">Saídas</p>
        </div>
        <div className="flex flex-col divide-y divide-border">
          {(despesas ?? []).map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{d.descricao}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(d.data)}
                  {d.fornecedor ? ` · ${d.fornecedor}` : ""}
                  {d.forma_pagamento ? ` · ${FORMA_LABEL[d.forma_pagamento] ?? d.forma_pagamento}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <p className="text-sm font-semibold text-destructive">-{formatCurrency(d.valor)}</p>
                <DespesaDeleteButton id={d.id} origem={d.origem} permitirVoltlab={!despesaIdsComCompra.has(d.id)} />
              </div>
            </div>
          ))}
        </div>
        {(despesas ?? []).length === 0 && (
          <EmptyState icon={<ArrowDownCircle className="size-5" />} title="Nenhuma saída registrada ainda" className="py-6" />
        )}
      </Card>
    </div>
  );
}
