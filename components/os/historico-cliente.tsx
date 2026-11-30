"use client";

import { AlertTriangle, History, ShieldCheck, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import type { HistoricoCliente } from "@/lib/actions";

const STATUS_OS_LABEL: Record<string, string> = {
  aguardando_orcamento: "Aguardando orçamento",
  aguardando_pecas: "Aguardando peças",
  em_execucao: "Em execução",
  aguardando_pagamento: "Aguardando pagamento",
  finalizado: "Finalizada",
  cancelado: "Cancelada",
};

type EquipamentoHistorico = HistoricoCliente["equipamentos"][number];

export function HistoricoClientePanel({
  historico,
  carregando,
  equipamentoSelecionadoId,
  onEscolherEquipamento,
}: {
  historico: HistoricoCliente | null;
  carregando: boolean;
  equipamentoSelecionadoId: string | null;
  onEscolherEquipamento: (equipamento: EquipamentoHistorico | null) => void;
}) {
  if (carregando) {
    return <p className="text-sm text-muted-foreground">Buscando histórico do cliente...</p>;
  }
  if (!historico || historico.osRecentes.length === 0) return null;

  const garantiaEmAberto = historico.osRecentes.find((os) => os.garantiaStatus === "ativa" || os.garantiaStatus === "critica");

  return (
    <div className="flex flex-col gap-4">
      {garantiaEmAberto && (
        <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <p>
            Esse cliente tem a OS <span className="font-semibold">#{garantiaEmAberto.numero}</span>
            {garantiaEmAberto.equipamentoTipo && <> ({garantiaEmAberto.equipamentoTipo})</>} ainda{" "}
            <span className="font-semibold">em garantia</span>, até{" "}
            {garantiaEmAberto.garantiaExpiracao && formatDate(garantiaEmAberto.garantiaExpiracao)}. Confira se o problema relatado agora não é o
            mesmo antes de cobrar de novo.
          </p>
        </div>
      )}

      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-foreground">
          <History className="size-4" />
          Já atendemos esse cliente
        </p>
        <div className="flex flex-col gap-1.5">
          {historico.osRecentes.map((os) => (
            <div key={os.id} className="flex items-center justify-between rounded-lg border border-border p-2.5 text-xs">
              <span className="text-muted-foreground">
                <span className="font-medium text-foreground">#{os.numero}</span>
                {os.dataEntrada && <> · {formatDate(os.dataEntrada)}</>}
                {os.equipamentoTipo && (
                  <>
                    {" "}
                    · {os.equipamentoTipo}
                    {os.equipamentoMarca && ` ${os.equipamentoMarca}`}
                  </>
                )}
              </span>
              <div className="flex items-center gap-1.5">
                {(os.garantiaStatus === "ativa" || os.garantiaStatus === "critica") && (
                  <Badge variant={os.garantiaStatus === "critica" ? "warning" : "success"} className="gap-1">
                    <ShieldCheck className="size-3" />
                    Garantia
                  </Badge>
                )}
                <Badge variant="secondary">{STATUS_OS_LABEL[os.status] ?? os.status}</Badge>
              </div>
            </div>
          ))}
        </div>
      </div>

      {historico.equipamentos.length > 0 && (
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-foreground">
            <Wrench className="size-4" />É o mesmo equipamento de antes?
          </p>
          <div className="flex flex-wrap gap-2">
            {historico.equipamentos.map((equip) => {
              const ativo = equipamentoSelecionadoId === equip.id;
              return (
                <Button
                  key={equip.id}
                  type="button"
                  size="sm"
                  variant={ativo ? "default" : "outline"}
                  onClick={() => onEscolherEquipamento(ativo ? null : equip)}
                >
                  {equip.tipo}
                  {equip.marca && ` ${equip.marca}`}
                  {equip.modelo && ` ${equip.modelo}`}
                </Button>
              );
            })}
          </div>
          {equipamentoSelecionadoId && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              Dados do equipamento preenchidos automaticamente.{" "}
              <button type="button" onClick={() => onEscolherEquipamento(null)} className="font-medium text-primary hover:underline">
                Não, é outro equipamento
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
