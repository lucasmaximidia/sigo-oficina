"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { NumericInput } from "@/components/ui/numeric-input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { atualizarOrcamentoVoltlab } from "@/lib/voltlab-orcamento-actions";
import type { Orcamento } from "@/types";

export function OrcamentoVoltlabForm({ orcamento, totalItens }: { orcamento: Orcamento; totalItens: number }) {
  const [desconto, setDesconto] = useState(orcamento.desconto);
  const [isPending, startTransition] = useTransition();

  const total = Math.max(0, totalItens - desconto);

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        await atualizarOrcamentoVoltlab(orcamento.id, formData);
        toast.success("Orçamento atualizado");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar");
      }
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-4">
      <input type="hidden" name="laudo_id" value={orcamento.laudo_id ?? ""} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="equipamento" className="mb-1.5 block">
            Equipamento
          </Label>
          <Input
            id="equipamento"
            name="equipamento"
            placeholder="Ex: Bicicleta Elétrica"
            className="uppercase"
            defaultValue={orcamento.equipamento ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="valor_bateria_nova" className="mb-1.5 block">
            Valor de bateria nova (R$) — opcional
          </Label>
          <NumericInput
            id="valor_bateria_nova"
            name="valor_bateria_nova"
            defaultValue={orcamento.valor_bateria_nova ?? undefined}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="bateria_resumo" className="mb-1.5 block">
          Bateria (resumo)
        </Label>
        <Textarea
          id="bateria_resumo"
          name="bateria_resumo"
          rows={2}
          className="uppercase"
          defaultValue={orcamento.bateria_resumo ?? ""}
        />
      </div>

      <div>
        <Label htmlFor="resumo_diagnostico" className="mb-1.5 block">
          Resumo do que encontramos
        </Label>
        <Textarea
          id="resumo_diagnostico"
          name="resumo_diagnostico"
          rows={3}
          className="uppercase"
          defaultValue={orcamento.resumo_diagnostico ?? ""}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="prazo_execucao" className="mb-1.5 block">
            Prazo de execução
          </Label>
          <Input id="prazo_execucao" name="prazo_execucao" className="uppercase" defaultValue={orcamento.prazo_execucao ?? ""} />
        </div>
        <div>
          <Label htmlFor="garantia" className="mb-1.5 block">
            Garantia
          </Label>
          <Input id="garantia" name="garantia" className="uppercase" defaultValue={orcamento.garantia ?? ""} />
        </div>
        <div>
          <Label htmlFor="forma_pagamento" className="mb-1.5 block">
            Forma de pagamento
          </Label>
          <Input
            id="forma_pagamento"
            name="forma_pagamento"
            className="uppercase"
            defaultValue={orcamento.forma_pagamento ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="retirada_envio" className="mb-1.5 block">
            Retirada / envio
          </Label>
          <Input
            id="retirada_envio"
            name="retirada_envio"
            className="uppercase"
            defaultValue={orcamento.retirada_envio ?? ""}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="data_validade" className="mb-1.5 block">
            Válido até
          </Label>
          <Input id="data_validade" name="data_validade" type="date" defaultValue={orcamento.data_validade} />
        </div>
        <div>
          <Label htmlFor="desconto" className="mb-1.5 block">
            Desconto (R$)
          </Label>
          <NumericInput id="desconto" name="desconto" defaultValue={orcamento.desconto} onValueChange={setDesconto} />
        </div>
      </div>

      <div>
        <Label htmlFor="observacoes" className="mb-1.5 block">
          Observações (aparecem no PDF, caso não haja comparação de bateria nova)
        </Label>
        <Textarea
          id="observacoes"
          name="observacoes"
          rows={2}
          className="uppercase"
          defaultValue={orcamento.observacoes ?? ""}
        />
      </div>

      <div className="flex flex-col gap-1.5 border-t border-border pt-3 text-sm">
        <div className="flex items-center justify-between text-muted-foreground">
          <span>Itens:</span>
          <span>{formatCurrency(totalItens)}</span>
        </div>
        <div className="flex items-center justify-between text-destructive">
          <span>Desconto:</span>
          <span>- {formatCurrency(desconto)}</span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border pt-3">
        <span className="text-sm font-semibold text-foreground">Total</span>
        <span className="text-xl font-bold text-primary">{formatCurrency(total)}</span>
      </div>

      <Button type="submit" disabled={isPending} className="mt-1">
        {isPending ? "Salvando..." : "Salvar Alterações"}
      </Button>
    </form>
  );
}
