"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { renomearCarrinho } from "@/lib/locacao-dispositivos-actions";

// Edita só o nome/apelido do carrinho — nunca o device_token (isso é
// RegenerarTokenDialog, um fluxo separado e destrutivo pra conexão do ESP32).
export function RenomearCarrinhoDialog({
  dispositivoId,
  numeroCarrinho,
  nomeAtual,
}: {
  dispositivoId: string;
  numeroCarrinho: number;
  nomeAtual: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [nome, setNome] = useState(nomeAtual ?? "");
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setNome(nomeAtual ?? "");
  }

  function salvar() {
    startTransition(async () => {
      try {
        await renomearCarrinho(dispositivoId, nome);
        toast.success("Nome do carrinho atualizado");
        setOpen(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar nome");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          title="Editar nome do carrinho"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <Pencil className="size-3.5" />
          Editar nome
        </button>
      </DialogTrigger>
      <DialogContent className="locacao-theme">
        <DialogHeader>
          <DialogTitle>Nome do carrinho #{numeroCarrinho}</DialogTitle>
          <DialogDescription>Só o apelido exibido no sistema — não afeta o token nem o número do carrinho.</DialogDescription>
        </DialogHeader>

        <div>
          <Label htmlFor="nome_carrinho" className="mb-1.5 block">
            Nome (opcional)
          </Label>
          <Input
            id="nome_carrinho"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex: Carrinho Azul"
            autoFocus
          />
        </div>

        <DialogFooter>
          <Button type="button" onClick={salvar} disabled={isPending}>
            {isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
