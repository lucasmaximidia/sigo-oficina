"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { HandCoins } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { fecharContaParceiro } from "@/lib/actions";
import { formatCurrency, hojeBR } from "@/lib/utils";

export function FecharContaParceiroButton({
  lojaParceiraId,
  lojaNome,
  itemIds,
  total,
  mes,
}: {
  lojaParceiraId: string;
  lojaNome: string;
  itemIds: string[];
  total: number;
  /** Mês dos itens (YYYY-MM). Se já passou, a data sugerida é o último dia dele. */
  mes?: string;
}) {
  const hoje = hojeBR();
  const fimDoMes = mes && /^\d{4}-\d{2}$/.test(mes) ? ultimoDiaDoMes(mes) : null;
  const mesPassado = fimDoMes != null && fimDoMes < hoje;
  const dataPadrao = mesPassado ? fimDoMes : hoje;

  const [open, setOpen] = useState(false);
  const [dataPagamento, setDataPagamento] = useState(dataPadrao);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      try {
        await fecharContaParceiro(lojaParceiraId, itemIds, dataPagamento);
        toast.success("Conta fechada — retirada lançada no caixa");
        setOpen(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao fechar conta");
      }
    });
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setDataPagamento(dataPadrao);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" size="sm">
          <HandCoins className="size-4" />
          Fechar conta — {formatCurrency(total)}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Fechar conta com {lojaNome}?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Isso lança uma retirada de {formatCurrency(total)} no caixa e marca esses itens como pagos. Use quando você
          já acertou com o parceiro.
        </p>
        <div>
          <Label htmlFor="data_pagamento" className="mb-1.5 block">
            Data do pagamento
          </Label>
          <Input
            id="data_pagamento"
            type="date"
            max={hoje}
            value={dataPagamento}
            onChange={(e) => setDataPagamento(e.target.value)}
          />
          {mesPassado && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={dataPagamento === fimDoMes ? "default" : "outline"}
                onClick={() => setDataPagamento(fimDoMes!)}
              >
                Último dia de {nomeMes(mes!)}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={dataPagamento === hoje ? "default" : "outline"}
                onClick={() => setDataPagamento(hoje)}
              >
                Hoje
              </Button>
            </div>
          )}
          {dataPagamento && (
            <p className="mt-1.5 text-xs font-medium text-foreground">
              Vai descontar do saldo de <strong>{nomeMes(dataPagamento.slice(0, 7))}</strong> no relatório.
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Pagou no começo do mês seguinte (até dia 05)? Use o último dia do mês dos itens pra não descontar do mês
            errado.
          </p>
        </div>
        <DialogFooter>
          <Button type="button" onClick={handleConfirm} disabled={isPending}>
            {isPending ? "Fechando..." : "Sim, já paguei"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ultimoDiaDoMes(mes: string) {
  const [ano, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(ano, m, 0)).toISOString().slice(0, 10);
}

function nomeMes(mes: string) {
  const [ano, m] = mes.split("-").map(Number);
  const nome = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(ano, m - 1, 1)));
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${ano}`;
}
