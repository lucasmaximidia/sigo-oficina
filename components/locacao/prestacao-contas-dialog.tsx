"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { HandCoins, Plus, Trash2 } from "lucide-react";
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
import { NumericInput } from "@/components/ui/numeric-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { registrarPrestacaoContasCarrinhos } from "@/lib/locacao-dispositivos-actions";
import { formatCurrency, formatDate } from "@/lib/utils";

let proximoIdDiaria = 0;
function novaDiaria() {
  return { id: proximoIdDiaria++, nome: "", valor: "" };
}

const FORMA_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro",
  pix: "PIX",
  cartao: "Cartão",
  transferencia: "Transferência",
};

export function PrestacaoContasDialog({
  dia,
  valorPendente,
  diariasExistentes,
}: {
  dia: string;
  valorPendente: number;
  diariasExistentes: { descricao: string; valor: number }[];
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [diarias, setDiarias] = useState(() => [novaDiaria()]);

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        const r = await registrarPrestacaoContasCarrinhos(formData);
        const partes = [];
        if (r.valorRecebido > 0) partes.push(`${formatCurrency(r.valorRecebido)} lançado no caixa`);
        if (r.diariaValor > 0) partes.push(`${formatCurrency(r.diariaValor)} de diária registrada`);
        toast.success(partes.join(" · ") || "Registrado");
        setOpen(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao registrar prestação de contas");
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setDiarias([novaDiaria()]);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" size="sm">
          <HandCoins className="size-3.5" />
          Prestação de contas
        </Button>
      </DialogTrigger>
      <DialogContent className="locacao-theme">
        <DialogHeader>
          <DialogTitle>Prestação de contas — {formatDate(dia)}</DialogTitle>
          <DialogDescription>Lança o valor do dia no caixa e registra a diária de quem trabalhou.</DialogDescription>
        </DialogHeader>
        <form action={handleSubmit} className="flex flex-col gap-4">
          <input type="hidden" name="dia" value={dia} />

          <div>
            <Label htmlFor="valor_recebido" className="mb-1.5 block">
              Valor recebido
            </Label>
            <NumericInput id="valor_recebido" name="valor_recebido" defaultValue={valorPendente || undefined} />
            <p className="mt-1 text-xs text-muted-foreground">
              {valorPendente > 0
                ? `O sistema calculou ${formatCurrency(valorPendente)} pelas sessões sincronizadas — ajuste se o valor recebido de verdade foi diferente (ex.: carrinho que ficou sem wifi).`
                : "O valor desse dia já foi lançado no caixa, mas você pode lançar um ajuste aqui se precisar."}
            </p>
          </div>

          <div>
            <Label className="mb-1.5 block">Forma de pagamento</Label>
            <Select name="forma_pagamento" defaultValue="dinheiro">
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="locacao-theme">
                {Object.entries(FORMA_LABEL).map(([valor, label]) => (
                  <SelectItem key={valor} value={valor}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-lg border border-border p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">Diária de quem trabalhou</p>
              <Button type="button" variant="outline" size="sm" onClick={() => setDiarias((d) => [...d, novaDiaria()])}>
                <Plus className="size-3.5" />
                Adicionar
              </Button>
            </div>
            {diariasExistentes.length > 0 && (
              <ul className="mb-2 flex flex-col gap-0.5 text-xs text-muted-foreground">
                {diariasExistentes.map((d, i) => (
                  <li key={i}>
                    Já registrada: {d.descricao} — {formatCurrency(d.valor)}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-col gap-3">
              {diarias.map((d, i) => (
                <div key={d.id} className="flex items-end gap-2">
                  <div className="flex-1">
                    {i === 0 && (
                      <Label htmlFor={`funcionario_nome_${d.id}`} className="mb-1.5 block">
                        Nome
                      </Label>
                    )}
                    <Input id={`funcionario_nome_${d.id}`} name="funcionario_nome" placeholder="Opcional" />
                  </div>
                  <div className="w-32">
                    {i === 0 && (
                      <Label htmlFor={`diaria_valor_${d.id}`} className="mb-1.5 block">
                        Valor da diária
                      </Label>
                    )}
                    <NumericInput id={`diaria_valor_${d.id}`} name="diaria_valor" />
                  </div>
                  {diarias.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => setDiarias((prev) => prev.filter((p) => p.id !== d.id))}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Registrando..." : "Registrar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
