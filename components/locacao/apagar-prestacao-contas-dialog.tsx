"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { apagarPrestacaoContasPendente } from "@/lib/locacao-dispositivos-actions";
import { formatCurrency, formatDate } from "@/lib/utils";

export function ApagarPrestacaoContasDialog({ dia, valorPendente }: { dia: string; valorPendente: number }) {
  const [open, setOpen] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");
  const [isPending, startTransition] = useTransition();
  const dataFormatada = formatDate(dia);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setConfirmacao("");
  }

  function apagar() {
    startTransition(async () => {
      try {
        await apagarPrestacaoContasPendente(dia);
        toast.success("Valores pendentes desse dia apagados");
        handleOpenChange(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao apagar");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          title="Apagar valores pendentes desse dia"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="size-3.5" />
          Apagar
        </button>
      </DialogTrigger>
      <DialogContent className="locacao-theme">
        <DialogHeader>
          <DialogTitle>Apagar pendências — {dataFormatada}</DialogTitle>
          <DialogDescription>
            Apaga os {formatCurrency(valorPendente)} em aluguéis desse dia que ainda não foram lançados no caixa.
            Essa ação não pode ser desfeita.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <p>Use só pra limpar dados de teste. Um aluguel real ainda não lançado também seria apagado.</p>
        </div>
        <div>
          <Label htmlFor="confirmacao_dia" className="mb-1.5 block">
            Digite <span className="font-semibold">{dataFormatada}</span> para confirmar
          </Label>
          <Input id="confirmacao_dia" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending || confirmacao !== dataFormatada}
            onClick={apagar}
          >
            Apagar pendências do dia
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
