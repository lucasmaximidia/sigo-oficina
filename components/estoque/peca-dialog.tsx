"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumericInput } from "@/components/ui/numeric-input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createPeca, updatePeca } from "@/lib/actions";
import { gerarCodigoPeca } from "@/lib/voltlab-pecas-actions";
import type { LojaParceira, Peca, Unidade } from "@/types";

export function PecaDialog({
  peca,
  lojas,
  unidade,
  open: openProp,
  onOpenChange: onOpenChangeProp,
  hideTrigger = false,
}: {
  peca?: Peca;
  lojas: LojaParceira[];
  /** Botão "Gerar código" só aparece pra VoltLab (código único dentro da unidade). */
  unidade?: Unidade;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = onOpenChangeProp ?? setOpenState;
  const [isPending, startTransition] = useTransition();
  const [isGerandoCodigo, startGerarCodigo] = useTransition();
  const [codigo, setCodigo] = useState(peca?.codigo ?? "");
  const isEdit = Boolean(peca);

  function handleGerarCodigo() {
    startGerarCodigo(async () => {
      try {
        setCodigo(await gerarCodigoPeca());
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao gerar código");
      }
    });
  }

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        if (peca) {
          await updatePeca(peca.id, formData);
          toast.success("Peça atualizada");
        } else {
          await createPeca(formData);
          toast.success("Peça cadastrada");
        }
        setOpen(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar peça");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          {isEdit ? (
            <Button size="icon" variant="ghost" aria-label="Editar peça">
              <Pencil className="size-4" />
            </Button>
          ) : (
            <Button>
              <Plus className="size-4" />
              Cadastrar Peça
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar peça" : "Cadastrar peça"}</DialogTitle>
        </DialogHeader>
        <form action={handleSubmit} className="flex flex-col gap-4">
          <div>
            <Label htmlFor="nome" className="mb-1.5 block">
              Nome
            </Label>
            <Input
              id="nome"
              name="nome"
              required
              defaultValue={peca?.nome}
              placeholder="Ex: Correia de Transmissão V-12"
              className="uppercase"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="codigo" className="mb-1.5 block">
                Código
              </Label>
              <div className="flex gap-2">
                <Input
                  id="codigo"
                  name="codigo"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  className="uppercase"
                />
                {unidade === "voltlab" && (
                  <Button type="button" size="icon" variant="outline" onClick={handleGerarCodigo} disabled={isGerandoCodigo}>
                    <Sparkles className="size-4" />
                  </Button>
                )}
              </div>
            </div>
            <div>
              <Label htmlFor="categoria" className="mb-1.5 block">
                Categoria
              </Label>
              <Input id="categoria" name="categoria" defaultValue={peca?.categoria ?? ""} className="uppercase" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="quantidade" className="mb-1.5 block">
                Estoque
              </Label>
              <NumericInput id="quantidade" name="quantidade" decimal={false} defaultValue={peca?.quantidade ?? 0} />
            </div>
            <div>
              <Label htmlFor="quantidade_minima" className="mb-1.5 block">
                Mínimo
              </Label>
              <NumericInput
                id="quantidade_minima"
                name="quantidade_minima"
                decimal={false}
                defaultValue={peca?.quantidade_minima ?? 2}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="preco_custo" className="mb-1.5 block">
                Preço de Custo (R$)
              </Label>
              <NumericInput id="preco_custo" name="preco_custo" defaultValue={peca?.preco_custo ?? 0} />
            </div>
            <div>
              <Label htmlFor="preco_venda" className="mb-1.5 block">
                Preço de Venda (R$)
              </Label>
              <NumericInput id="preco_venda" name="preco_venda" defaultValue={peca?.preco_venda ?? 0} />
            </div>
          </div>
          <div>
            <Label className="mb-1.5 block">Fornecedor</Label>
            <Select name="fornecedor_id" defaultValue={peca?.fornecedor_id ?? undefined}>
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
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
