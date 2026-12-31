"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NumericInput } from "@/components/ui/numeric-input";
import { registrarCaucaoAluguel, devolverCaucaoAluguel, deleteCaucaoAluguel } from "@/lib/locacao-actions";
import { CAUCAO_VALOR_PADRAO } from "@/lib/locacao-contrato-texto";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import type { LocacaoCaucao, LocacaoCaucaoFormaPagamento } from "@/types";

const FORMA_LABEL: Record<LocacaoCaucaoFormaPagamento, string> = { pix: "PIX", cartao: "Cartão", dinheiro: "Dinheiro" };

export function RegistrarCaucaoDialog({
  aluguelId,
  caucao,
  pendenteDevolucao = false,
}: {
  aluguelId: string;
  caucao: LocacaoCaucao | null;
  /** Aluguel já encerrado, mas a caução ainda não foi devolvida ao cliente. */
  pendenteDevolucao?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [formaPagamento, setFormaPagamento] = useState<LocacaoCaucaoFormaPagamento>("pix");
  const [devolvendo, setDevolvendo] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isDeleting, startDelete] = useTransition();

  function handleRegistrar(formData: FormData) {
    startTransition(async () => {
      try {
        const valor = parseFloat(String(formData.get("valor") ?? "0").replace(",", "."));
        const idTransacao = String(formData.get("id_transacao") ?? "");
        await registrarCaucaoAluguel(aluguelId, { valor, formaPagamento, idTransacao });
        toast.success("Caução registrada");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao registrar caução");
      }
    });
  }

  function handleDevolver(formData: FormData) {
    if (!caucao) return;
    startTransition(async () => {
      try {
        const valorDevolvido = parseFloat(String(formData.get("valor_devolvido") ?? "0").replace(",", "."));
        const motivoRetencao = String(formData.get("motivo_retencao") ?? "");
        await devolverCaucaoAluguel(caucao.id, { valorDevolvido, motivoRetencao });
        toast.success("Devolução da caução registrada");
        setDevolvendo(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao registrar devolução");
      }
    });
  }

  function handleDelete() {
    if (!caucao) return;
    startDelete(async () => {
      try {
        await deleteCaucaoAluguel(caucao.id);
        toast.success("Registro de caução removido");
        setDevolvendo(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao remover registro");
      }
    });
  }

  const devolvida = !!caucao?.devolvido_em;

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant={pendenteDevolucao ? "destructive" : "outline"}
        className="gap-1.5"
        onClick={() => setOpen(true)}
        title={pendenteDevolucao ? "Contrato encerrado, caução ainda não devolvida" : undefined}
      >
        <ShieldCheck className="size-3.5" />
        {pendenteDevolucao ? "Caução pendente" : "Caução"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="locacao-theme">
          <DialogHeader>
            <DialogTitle>Caução do aluguel</DialogTitle>
            <DialogDescription>
              Registro interno do pagamento e da devolução da caução — não é uma cobrança no sistema.
            </DialogDescription>
          </DialogHeader>

          {!caucao && (
            <form action={handleRegistrar} className="flex flex-col gap-4">
              <div>
                <Label className="mb-1.5 block">Forma de pagamento</Label>
                <Select value={formaPagamento} onValueChange={(v) => setFormaPagamento(v as LocacaoCaucaoFormaPagamento)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="locacao-theme">
                    <SelectItem value="pix">PIX</SelectItem>
                    <SelectItem value="cartao">Cartão de crédito</SelectItem>
                    <SelectItem value="dinheiro">Dinheiro</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="valor" className="mb-1.5 block">
                  Valor (R$)
                </Label>
                <NumericInput id="valor" name="valor" required defaultValue={CAUCAO_VALOR_PADRAO} />
              </div>

              {formaPagamento === "cartao" && (
                <div>
                  <Label htmlFor="id_transacao" className="mb-1.5 block">
                    ID da transação (opcional)
                  </Label>
                  <Input id="id_transacao" name="id_transacao" placeholder="Código da maquininha" />
                </div>
              )}

              <DialogFooter>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Salvando..." : "Registrar caução"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {caucao && (
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{formatCurrency(caucao.valor)} paga</p>
                  <p className="text-xs text-muted-foreground">
                    {FORMA_LABEL[caucao.forma_pagamento]} · {formatDateTime(caucao.pago_em)}
                    {caucao.id_transacao && ` · transação ${caucao.id_transacao}`}
                  </p>
                  {devolvida && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatCurrency(caucao.valor_devolvido ?? 0)} devolvido em {formatDateTime(caucao.devolvido_em!)}
                      {caucao.motivo_retencao && ` — ${caucao.motivo_retencao}`}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={devolvida ? "success" : "info"}>{devolvida ? "Devolvida" : "Em aberto"}</Badge>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label="Remover registro de caução"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>

              {!devolvida && !devolvendo && (
                <Button type="button" variant="outline" onClick={() => setDevolvendo(true)}>
                  Registrar devolução
                </Button>
              )}

              {!devolvida && devolvendo && (
                <form action={handleDevolver} className="flex flex-col gap-4 border-t border-border pt-4">
                  <div>
                    <Label htmlFor="valor_devolvido" className="mb-1.5 block">
                      Valor devolvido (R$)
                    </Label>
                    <NumericInput id="valor_devolvido" name="valor_devolvido" required defaultValue={caucao.valor} />
                  </div>
                  <div>
                    <Label htmlFor="motivo_retencao" className="mb-1.5 block">
                      Motivo da retenção (se houver desconto)
                    </Label>
                    <Textarea id="motivo_retencao" name="motivo_retencao" rows={2} placeholder="Deixe em branco se devolveu o valor integral" />
                  </div>
                  <DialogFooter>
                    <Button type="submit" disabled={isPending}>
                      {isPending ? "Salvando..." : "Confirmar devolução"}
                    </Button>
                  </DialogFooter>
                </form>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
