"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Gauge } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { atualizarBatRes } from "@/lib/voltlab-testes-actions";

// BAT RES pode ser digitada na bancada (ação bat_res do testador) OU aqui —
// vale sempre a última (ver app/api/voltlab/testador/route.ts).
export function BatResField({ testeId, valorInicial }: { testeId: string; valorInicial: number | null }) {
  const [valor, setValor] = useState(valorInicial?.toString() ?? "");
  const [isPending, startTransition] = useTransition();

  function salvar() {
    const n = valor.trim() === "" ? null : parseFloat(valor.replace(",", "."));
    if (valor.trim() !== "" && !Number.isFinite(n)) {
      toast.error("Valor inválido");
      return;
    }
    startTransition(async () => {
      try {
        await atualizarBatRes(testeId, n);
        toast.success("Resistência interna salva");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar");
      }
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="bat_res" className="flex items-center gap-1.5">
        <Gauge className="size-3.5" /> BAT RES (mΩ)
      </Label>
      <div className="flex items-center gap-2">
        <Input id="bat_res" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="—" className="w-28" />
        <Button size="sm" variant="outline" disabled={isPending} onClick={salvar}>
          {isPending ? "Salvando..." : "Salvar"}
        </Button>
      </div>
    </div>
  );
}
