"use client";

import { useState } from "react";
import { History, Zap, PowerOff } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/utils";
import type { CarrinhoCarga } from "@/types";

const MOTIVO_LABEL: Record<string, string> = {
  fim: "Encerrada pelo cartão",
  queda_tensao: "Trava: tensão caiu",
  energia: "Reinício sem retomar",
};

function horarioOuSemHorario(valor: string | null) {
  return valor ? formatDateTime(valor) : "sem horário";
}

function formatarDuracao(minutos: number) {
  const horas = Math.floor(minutos / 60);
  const min = minutos % 60;
  return horas > 0 ? `${horas}h${min > 0 ? ` ${min}min` : ""}` : `${min} min`;
}

export function HistoricoCargasDialog({ numeroCarrinho, cargas }: { numeroCarrinho: number; cargas: CarrinhoCarga[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <History className="size-3.5" />
          Histórico de cargas
        </button>
      </DialogTrigger>
      <DialogContent className="locacao-theme">
        <DialogHeader>
          <DialogTitle>Histórico de cargas — carrinho #{numeroCarrinho}</DialogTitle>
          <DialogDescription>
            Cargas do cartão CARGA deste carrinho. Não entram em faturamento, horímetro ou contadores de uso.
          </DialogDescription>
        </DialogHeader>
        <div className="flex max-h-80 flex-col gap-2 overflow-y-auto">
          {cargas.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Nenhuma carga registrada ainda.</p>}
          {cargas.map((c) => (
            <div key={c.id} className="flex flex-col gap-1 rounded-lg border border-border p-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">
                  {horarioOuSemHorario(c.iniciado_em)} → {horarioOuSemHorario(c.finalizado_em)}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatarDuracao(c.minutos)}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {c.tensao_inicio != null ? `${c.tensao_inicio.toFixed(1)}V` : "—"} →{" "}
                  {c.tensao_fim != null ? `${c.tensao_fim.toFixed(1)}V` : "—"}
                </span>
                <span className="flex items-center gap-1">
                  {c.motivo === "queda_tensao" && <Zap className="size-3.5 text-warning" />}
                  {c.motivo === "energia" && <PowerOff className="size-3.5 text-muted-foreground" />}
                  {MOTIVO_LABEL[c.motivo] ?? c.motivo}
                </span>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
