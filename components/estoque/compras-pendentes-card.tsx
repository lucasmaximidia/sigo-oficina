"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { PackageCheck, Truck, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { confirmarChegadaCompra, cancelarCompraPendente } from "@/lib/voltlab-pecas-actions";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { VoltlabCompraPeca } from "@/types";

export interface CompraComPeca extends VoltlabCompraPeca {
  pecas: { nome: string } | null;
}

export function ComprasPendentesCard({ compras }: { compras: CompraComPeca[] }) {
  const [isPending, startTransition] = useTransition();

  function handleConfirmar(id: string) {
    startTransition(async () => {
      try {
        await confirmarChegadaCompra(id);
        toast.success("Chegada confirmada, peça lançada no estoque");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao confirmar chegada");
      }
    });
  }

  function handleCancelar(id: string) {
    startTransition(async () => {
      try {
        await cancelarCompraPendente(id);
        toast.success("Compra cancelada");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao cancelar compra");
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Truck className="size-4.5 text-primary" />
          Compras aguardando chegada
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {compras.map((compra) => (
          <div key={compra.id} className="rounded-xl border border-border p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{compra.pecas?.nome ?? "Peça"}</p>
                <p className="text-xs text-muted-foreground">
                  {compra.quantidade}x {formatCurrency(compra.valor_unitario)} · comprado em {formatDate(compra.data_compra)}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold text-foreground">
                {formatCurrency(compra.quantidade * compra.valor_unitario + compra.frete)}
              </p>
            </div>
            <div className="mt-2.5 flex justify-end gap-2">
              <Button size="sm" variant="ghost" disabled={isPending} onClick={() => handleCancelar(compra.id)}>
                <X className="size-4" />
                Cancelar
              </Button>
              <Button size="sm" disabled={isPending} onClick={() => handleConfirmar(compra.id)}>
                <PackageCheck className="size-4" />
                Confirmar chegada
              </Button>
            </div>
          </div>
        ))}
        {compras.length === 0 && (
          <EmptyState icon={<Truck className="size-4.5" />} title="Nenhuma compra aguardando chegada" className="py-4" />
        )}
      </CardContent>
    </Card>
  );
}
