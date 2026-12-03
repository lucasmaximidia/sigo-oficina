"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Wrench, FileText, FileCheck2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { criarOrcamentoVoltlab } from "@/lib/voltlab-orcamento-actions";

export interface OsOpcao {
  id: string;
  numero: number;
  clienteNome: string;
}

export function NovaOrcamentoVoltlabForm({
  osOptions,
  osId,
  numeroOs,
  clienteNome,
  laudoId,
  laudoNumero,
  defaultEquipamento,
  defaultBateriaResumo,
  defaultResumoDiagnostico,
}: {
  /** Lista de OS pra escolher, quando chegou pelo botão "Novo Orçamento" sem OS definida. */
  osOptions?: OsOpcao[];
  /** OS já definida (chegou de ?os_id= ou do Laudo) — trava o campo. */
  osId?: string;
  numeroOs?: number;
  clienteNome?: string;
  laudoId?: string;
  laudoNumero?: number;
  defaultEquipamento?: string;
  defaultBateriaResumo?: string;
  defaultResumoDiagnostico?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const osTravada = Boolean(osId);

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        if (laudoId) formData.set("laudo_id", laudoId);
        const id = await criarOrcamentoVoltlab(formData);
        toast.success("Orçamento criado");
        router.push(`/orcamentos/${id}`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao criar orçamento");
      }
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wrench className="size-4.5 text-primary" />
            Ordem de Serviço
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {osTravada ? (
            <>
              <input type="hidden" name="os_id" value={osId} />
              <p className="text-sm text-foreground">
                OS #{String(numeroOs).padStart(4, "0")} — {clienteNome}
              </p>
              {laudoNumero && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <FileCheck2 className="size-3.5" />
                  Baseado no Laudo #{String(laudoNumero).padStart(4, "0")}
                </p>
              )}
            </>
          ) : (
            <div>
              <Label className="mb-1.5 block">Selecione a OS</Label>
              <Select name="os_id" required>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha a OS" />
                </SelectTrigger>
                <SelectContent>
                  {(osOptions ?? []).map((os) => (
                    <SelectItem key={os.id} value={os.id}>
                      OS #{String(os.numero).padStart(4, "0")} — {os.clienteNome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(osOptions ?? []).length === 0 && (
                <p className="mt-1.5 text-xs text-muted-foreground">Nenhuma OS da VoltLab disponível.</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="size-4.5 text-primary" />
            Bateria e Diagnóstico
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Label htmlFor="equipamento" className="mb-1.5 block">
              Equipamento
            </Label>
            <Input
              id="equipamento"
              name="equipamento"
              placeholder="Ex: Bicicleta Elétrica"
              className="uppercase"
              defaultValue={defaultEquipamento}
            />
          </div>
          <div>
            <Label htmlFor="bateria_resumo" className="mb-1.5 block">
              Bateria (resumo)
            </Label>
            <Textarea id="bateria_resumo" name="bateria_resumo" rows={2} className="uppercase" defaultValue={defaultBateriaResumo} />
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
              defaultValue={defaultResumoDiagnostico}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="size-4.5 text-primary" />
            Condições
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="prazo_execucao" className="mb-1.5 block">
                Prazo de execução
              </Label>
              <Input id="prazo_execucao" name="prazo_execucao" className="uppercase" />
            </div>
            <div>
              <Label htmlFor="garantia" className="mb-1.5 block">
                Garantia
              </Label>
              <Input id="garantia" name="garantia" className="uppercase" />
            </div>
            <div>
              <Label htmlFor="forma_pagamento" className="mb-1.5 block">
                Forma de pagamento
              </Label>
              <Input id="forma_pagamento" name="forma_pagamento" className="uppercase" />
            </div>
            <div>
              <Label htmlFor="retirada_envio" className="mb-1.5 block">
                Retirada / envio
              </Label>
              <Input id="retirada_envio" name="retirada_envio" className="uppercase" />
            </div>
          </div>
          <div className="max-w-xs">
            <Label className="mb-1.5 block">Validade do orçamento</Label>
            <Select name="validade_dias" defaultValue="15">
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">7 dias</SelectItem>
                <SelectItem value="15">15 dias</SelectItem>
                <SelectItem value="30">30 dias</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Salvando..." : "Criar e adicionar itens"}
        </Button>
      </div>
    </form>
  );
}
