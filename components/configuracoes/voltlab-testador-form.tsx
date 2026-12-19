"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { BatteryCharging } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { updateConfiguracoesVoltlabTestador } from "@/lib/actions";
import type { ConfiguracaoUnidade } from "@/types";

export function VoltlabTestadorForm({ config }: { config: ConfiguracaoUnidade }) {
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        await updateConfiguracoesVoltlabTestador(formData);
        toast.success("Configurações do testador salvas");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar");
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BatteryCharging className="size-4.5 text-primary" />
          Testador de Baterias
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Faixas usadas pra calcular o resultado do teste (saúde ≥ verde: aprovada; ≥ amarela: atenção; abaixo:
          reprovada) e o identificador da bancada física.
        </p>
      </CardHeader>
      <CardContent>
        <form action={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="voltlab_faixa_verde_pct" className="mb-1.5 block">
                Faixa verde (%)
              </Label>
              <Input
                id="voltlab_faixa_verde_pct"
                name="voltlab_faixa_verde_pct"
                type="number"
                step="0.1"
                min="0"
                max="100"
                defaultValue={config.voltlab_faixa_verde_pct}
              />
            </div>
            <div>
              <Label htmlFor="voltlab_faixa_amarela_pct" className="mb-1.5 block">
                Faixa amarela (%)
              </Label>
              <Input
                id="voltlab_faixa_amarela_pct"
                name="voltlab_faixa_amarela_pct"
                type="number"
                step="0.1"
                min="0"
                max="100"
                defaultValue={config.voltlab_faixa_amarela_pct}
              />
            </div>
            <div>
              <Label htmlFor="voltlab_testador_id" className="mb-1.5 block">
                Identificação do testador
              </Label>
              <Input id="voltlab_testador_id" name="voltlab_testador_id" defaultValue={config.voltlab_testador_id} />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Salvando..." : "Salvar Alterações"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
