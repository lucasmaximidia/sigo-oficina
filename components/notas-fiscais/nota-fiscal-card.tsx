"use client";

import { useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { FileText, FileCode, RefreshCw, Ban, Receipt, Wrench, ShoppingCart, FileSignature, Building2, Hash } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { notaFiscalStatusMap, notaFiscalMotivoLabel } from "@/lib/notas-fiscais";
import {
  reemitirNotaFiscal,
  cancelarNotaFiscalAction,
  marcarNotaFiscalComoDesejada,
  sincronizarNumeroNotaFiscal,
} from "@/lib/notas-fiscais-actions";
import { EditarNotaFiscalDialog } from "@/components/notas-fiscais/editar-nota-fiscal-dialog";
import { SubstituirNotaFiscalDialog } from "@/components/notas-fiscais/substituir-nota-fiscal-dialog";
import type { NotaFiscal } from "@/types";

const origemInfo: Record<NotaFiscal["origem"], { label: string; icon: typeof Wrench }> = {
  os: { label: "Ordem de Serviço", icon: Wrench },
  venda_pdv: { label: "Venda PDV", icon: ShoppingCart },
  avulsa: { label: "Nota Avulsa", icon: FileSignature },
  autorizada: { label: "Autorizada", icon: Building2 },
};

export function NotaFiscalCard({ nota }: { nota: NotaFiscal }) {
  const [isPending, startTransition] = useTransition();
  const status = notaFiscalStatusMap[nota.status];
  const origem = origemInfo[nota.origem];
  const OrigemIcon = origem.icon;
  const href = nota.os_id ? `/ordens-servico/${nota.os_id}` : null;

  function reemitir() {
    startTransition(async () => {
      const resultado = await reemitirNotaFiscal(nota.id);
      if (!resultado.ok) {
        toast.error(resultado.erro);
        return;
      }
      toast.success("Reenviado para emissão");
    });
  }

  function cancelar() {
    startTransition(async () => {
      const resultado = await cancelarNotaFiscalAction(nota.id, "Cancelada pelo operador");
      if (!resultado.ok) {
        toast.error(resultado.erro);
        return;
      }
      toast.success("Nota fiscal cancelada");
    });
  }

  function marcarDesejada() {
    startTransition(async () => {
      const resultado = await marcarNotaFiscalComoDesejada(nota.id);
      if (!resultado.ok) {
        toast.error(resultado.erro);
        return;
      }
      toast.success("Nota fiscal em processamento");
    });
  }

  function sincronizarNumero() {
    startTransition(async () => {
      const resultado = await sincronizarNumeroNotaFiscal(nota.id);
      if (!resultado.ok) {
        toast.error(resultado.erro);
        return;
      }
      toast.success("Número da nota atualizado");
    });
  }

  const cancelada = nota.status === "cancelada";

  return (
    <Card className={`flex flex-col gap-3 p-4 ${cancelada ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2">
            <p className="truncate text-sm font-semibold text-foreground">{nota.cliente_nome}</p>
            {/^\d+$/.test(nota.numero_nfse ?? "") && (
              <span
                className={`text-sm font-bold ${cancelada ? "text-muted-foreground line-through" : "text-destructive"}`}
              >
                Nota nº {nota.numero_nfse}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{formatDateTime(nota.created_at)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Badge variant={status.variant}>{status.label}</Badge>
          {nota.status !== "emitida" && nota.status !== "cancelada" && <EditarNotaFiscalDialog nota={nota} />}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <OrigemIcon className="size-3.5" />
          {href ? (
            <Link href={href} className="hover:text-foreground hover:underline">
              {origem.label}
            </Link>
          ) : (
            origem.label
          )}
        </span>
        <span className="text-base font-semibold text-foreground">{formatCurrency(nota.valor)}</span>
      </div>

      <p className="text-xs text-muted-foreground">{notaFiscalMotivoLabel[nota.motivo]}</p>

      {nota.substitui_nota_id && (
        <p className="text-xs text-muted-foreground">Nota substituta de outra emissão anterior</p>
      )}

      {nota.observacoes && (
        <p className="rounded-lg border border-border bg-secondary/40 p-2.5 text-xs text-secondary-foreground">
          {nota.observacoes}
        </p>
      )}

      {nota.status === "erro" && nota.erro_mensagem && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">
          {nota.erro_mensagem}
        </p>
      )}

      {nota.status === "emitida" && nota.provider_id && !/^\d+$/.test(nota.numero_nfse ?? "") && (
        <Button type="button" variant="ghost" size="sm" className="h-auto w-fit gap-1.5 p-0 text-xs text-muted-foreground" onClick={sincronizarNumero} disabled={isPending}>
          <Hash className="size-3.5" />
          {isPending ? "Buscando número..." : "Buscar número da nota"}
        </Button>
      )}

      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        {nota.url_pdf && (
          <>
            <Button asChild type="button" variant="outline" size="sm">
              <a href={nota.url_pdf} target="_blank" rel="noopener noreferrer">
                <FileText className="size-3.5" />
                Ver PDF
              </a>
            </Button>
            <Button asChild type="button" variant="outline" size="sm">
              <a href={`/api/notas-fiscais/${nota.id}/download?tipo=pdf`}>
                <FileText className="size-3.5" />
                Salvar PDF
              </a>
            </Button>
          </>
        )}
        {nota.url_xml && (
          <Button asChild type="button" variant="outline" size="sm">
            <a href={`/api/notas-fiscais/${nota.id}/download?tipo=xml`}>
              <FileCode className="size-3.5" />
              Salvar XML
            </a>
          </Button>
        )}
        {(nota.status === "erro" || nota.status === "pendente") && (
          <Button type="button" variant="outline" size="sm" onClick={reemitir} disabled={isPending}>
            <RefreshCw className="size-3.5" />
            {isPending ? "Enviando..." : "Reemitir"}
          </Button>
        )}
        {nota.status === "emitida" && (
          <>
            <SubstituirNotaFiscalDialog notaId={nota.id} />
            <Button type="button" variant="outline" size="sm" onClick={cancelar} disabled={isPending}>
              <Ban className="size-3.5" />
              Cancelar
            </Button>
          </>
        )}
        {nota.status === "nao_emitir" && (
          <Button type="button" variant="outline" size="sm" onClick={marcarDesejada} disabled={isPending}>
            <Receipt className="size-3.5" />
            Cliente mudou de ideia, emitir
          </Button>
        )}
      </div>
    </Card>
  );
}
