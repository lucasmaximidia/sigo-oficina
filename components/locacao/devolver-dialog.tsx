"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CheckCircle2, Wallet, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { registrarDevolucao } from "@/lib/locacao-actions";
import { CAUCAO_VALOR_PADRAO } from "@/lib/locacao-contrato-texto";
import { formatCurrency } from "@/lib/utils";

// Formata em horário local (não UTC) no formato que <input type="datetime-local">
// espera — new Date(valorDoInput) depois interpreta de volta como horário local.
function paraDatetimeLocal(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function agora() {
  return paraDatetimeLocal(new Date());
}

export function DevolverDialog({
  aluguelId,
  veiculoId,
  kmInicio,
  open,
  onOpenChange,
}: {
  aluguelId: string;
  veiculoId: string;
  kmInicio?: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [kmFim, setKmFim] = useState("");
  const [dataDevolucao, setDataDevolucao] = useState(agora());
  const [isPending, startTransition] = useTransition();

  function confirmar(status: "disponivel" | "manutencao") {
    const km = kmFim.trim() === "" ? null : parseInt(kmFim, 10);
    if (km != null && kmInicio != null && km < kmInicio) {
      toast.error("KM final não pode ser menor que o KM inicial");
      return;
    }
    startTransition(async () => {
      try {
        await registrarDevolucao(aluguelId, veiculoId, status, km, new Date(dataDevolucao).toISOString());
        toast.success("Devolução registrada");
        onOpenChange(false);
        setKmFim("");
        setDataDevolucao(agora());
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao registrar devolução");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="locacao-theme">
        <DialogHeader>
          <DialogTitle>Registrar devolução</DialogTitle>
          <DialogDescription>Informe o KM final e em que condição o veículo foi devolvido.</DialogDescription>
        </DialogHeader>

        <p className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs font-medium text-warning-foreground">
          <Wallet className="size-4 shrink-0" />
          Lembre-se de devolver a caução de {formatCurrency(CAUCAO_VALOR_PADRAO)} (via PIX ou estorno no cartão), se
          não houver dano, atraso ou outro valor em aberto.
        </p>

        <div>
          <Label htmlFor="data_devolucao" className="mb-1.5 block">
            Data e hora da devolução
          </Label>
          <Input
            id="data_devolucao"
            type="datetime-local"
            max={agora()}
            value={dataDevolucao}
            onChange={(e) => setDataDevolucao(e.target.value)}
          />
          <p className="mt-1.5 text-xs text-muted-foreground">Esqueceu de registrar na hora? Ajuste aqui pra data/hora real.</p>
        </div>

        <div>
          <Label htmlFor="km_fim" className="mb-1.5 block">
            KM final (opcional){kmInicio != null && ` · inicial: ${kmInicio} km`}
          </Label>
          <Input
            id="km_fim"
            type="number"
            inputMode="numeric"
            placeholder="Ex: 1280"
            value={kmFim}
            onChange={(e) => setKmFim(e.target.value)}
          />
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => confirmar("manutencao")}
            className="gap-2"
          >
            <Wrench className="size-4" />
            Precisa de manutenção
          </Button>
          <Button type="button" disabled={isPending} onClick={() => confirmar("disponivel")} className="gap-2">
            <CheckCircle2 className="size-4" />
            Está em boas condições
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
