"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { excluirCartaoAPartir } from "@/lib/pessoal-actions";
import { labelMes } from "@/lib/pessoal-status";

const CONFIRMACAO = "EXCLUIR CARTAO";

export function ExcluirCartaoDialog({ cartaoId, cartaoNome, mes }: { cartaoId: string; cartaoNome: string; mes: string }) {
  const [open, setOpen] = useState(false);
  const [texto, setTexto] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleExcluir() {
    startTransition(async () => {
      try {
        await excluirCartaoAPartir(cartaoId, mes);
        toast.success("Cartão excluído");
        setOpen(false);
        setTexto("");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao excluir cartão");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Excluir cartão"
          className="-m-2 shrink-0 rounded-md p-2 text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-4.5 text-destructive" />
            Excluir {cartaoNome}
          </DialogTitle>
          <DialogDescription>
            O cartão deixa de aparecer a partir de <strong className="text-foreground">{labelMes(mes)}</strong> (inclusive).
            Os meses anteriores — lançamentos e fatura já lançados — continuam intactos e não são apagados.
          </DialogDescription>
        </DialogHeader>
        <div>
          <p className="mb-1.5 text-sm text-muted-foreground">
            Digite <span className="font-semibold text-foreground">{CONFIRMACAO}</span> para confirmar.
          </p>
          <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={CONFIRMACAO} />
        </div>
        <DialogFooter>
          <Button variant="destructive" disabled={texto !== CONFIRMACAO || isPending} onClick={handleExcluir}>
            {isPending ? "Excluindo..." : "Excluir a partir deste mês"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
