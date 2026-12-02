"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumericInput } from "@/components/ui/numeric-input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { registrarCompraPeca } from "@/lib/voltlab-pecas-actions";
import type { LojaParceira, Peca } from "@/types";

function hoje() {
  return new Date().toISOString().slice(0, 10);
}

// Compra de peça da VoltLab, 2 modos: recebida na hora (paga e já entra no
// estoque) ou aguardando chegada (paga agora, estoque só quando chegar —
// ver ComprasPendentesCard). O dinheiro sai do caixa da Locação nos dois
// casos, não existe "compra sem custo" aqui.
export function ComprarPecaDialog({ pecas, lojas }: { pecas: Peca[]; lojas: LojaParceira[] }) {
  const [open, setOpen] = useState(false);
  const [pecaId, setPecaId] = useState("");
  const [aguardandoChegada, setAguardandoChegada] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setPecaId("");
      setAguardandoChegada(false);
    }
  }

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        await registrarCompraPeca(formData);
        toast.success(aguardandoChegada ? "Compra registrada — aguardando chegada" : "Compra registrada e peça lançada no estoque");
        setOpen(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao registrar compra");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <ShoppingCart className="size-4" />
          Comprar peça
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Comprar peça</DialogTitle>
        </DialogHeader>
        <form action={handleSubmit} className="flex flex-col gap-4">
          <input type="hidden" name="aguardando_chegada" value={aguardandoChegada ? "on" : "off"} />
          <div>
            <Label className="mb-1.5 block">Peça</Label>
            <Select name="peca_id" value={pecaId} onValueChange={setPecaId} required>
              <SelectTrigger>
                <SelectValue placeholder="Selecionar peça..." />
              </SelectTrigger>
              <SelectContent>
                {pecas.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="quantidade" className="mb-1.5 block">
                Quantidade
              </Label>
              <NumericInput id="quantidade" name="quantidade" decimal={false} defaultValue={1} />
            </div>
            <div>
              <Label htmlFor="valor_unitario" className="mb-1.5 block">
                Valor unitário (R$)
              </Label>
              <NumericInput id="valor_unitario" name="valor_unitario" defaultValue={0} />
            </div>
          </div>

          <div>
            <Label htmlFor="frete" className="mb-1.5 block">
              Frete (R$) <span className="font-normal text-muted-foreground">(opcional — entra no custo da peça)</span>
            </Label>
            <NumericInput id="frete" name="frete" defaultValue={0} />
          </div>

          <div>
            <Label className="mb-1.5 block">Fornecedor (opcional)</Label>
            <Select name="loja_id">
              <SelectTrigger>
                <SelectValue placeholder="Nenhum" />
              </SelectTrigger>
              <SelectContent>
                {lojas.map((loja) => (
                  <SelectItem key={loja.id} value={loja.id}>
                    {loja.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="numero_nf" className="mb-1.5 block">
                Nº da NF (opcional)
              </Label>
              <Input id="numero_nf" name="numero_nf" className="uppercase" />
            </div>
            <div>
              <Label className="mb-1.5 block">Forma de pagamento</Label>
              <Select name="forma_pagamento" defaultValue="pix">
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pix">PIX</SelectItem>
                  <SelectItem value="cartao">Cartão</SelectItem>
                  <SelectItem value="dinheiro">Dinheiro</SelectItem>
                  <SelectItem value="transferencia">Transferência</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="data_compra" className="mb-1.5 block">
              Data da compra
            </Label>
            <Input id="data_compra" name="data_compra" type="date" max={hoje()} defaultValue={hoje()} />
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium text-foreground">
            <Checkbox checked={aguardandoChegada} onCheckedChange={(v) => setAguardandoChegada(v === true)} />
            Ainda não chegou (paga agora, lança no estoque quando chegar)
          </label>

          <DialogFooter>
            <Button type="submit" disabled={isPending || !pecaId}>
              {isPending ? "Salvando..." : "Registrar compra"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
