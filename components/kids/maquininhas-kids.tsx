"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2, RefreshCw, Zap, ZapOff, PlugZap } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  criarTerminalKids,
  sincronizarTerminalKids,
  mudarModoTerminalKids,
  alternarTerminalAtivoKids,
  removerTerminalKids,
  testarCobrancaTerminalKids,
  cancelarTesteCobrancaKids,
} from "@/lib/kids-actions";
import { formatCurrency } from "@/lib/utils";
import type { KidsTerminal } from "@/types";

function LinhaTerminal({ terminal }: { terminal: KidsTerminal }) {
  const [isPending, startTransition] = useTransition();
  const [valorTeste, setValorTeste] = useState("1,00");
  const [teste, setTeste] = useState<{ orderId: string; status: string } | null>(null);

  function sincronizar() {
    startTransition(async () => {
      try {
        await sincronizarTerminalKids(terminal.id);
        toast.success("Terminal encontrado");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao buscar terminal");
      }
    });
  }

  function mudarModo(modo: "PDV" | "STANDALONE") {
    startTransition(async () => {
      try {
        await mudarModoTerminalKids(terminal.id, modo);
        toast.success(`Modo alterado para ${modo}. Reinicie a maquininha pra aplicar.`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao mudar o modo");
      }
    });
  }

  function alternarAtivo(ativo: boolean) {
    startTransition(async () => {
      try {
        await alternarTerminalAtivoKids(terminal.id, ativo);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao atualizar maquininha");
      }
    });
  }

  function remover() {
    startTransition(async () => {
      try {
        await removerTerminalKids(terminal.id);
        toast.success("Maquininha removida");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao remover maquininha");
      }
    });
  }

  function testarCobranca() {
    const valor = Math.round(parseFloat(valorTeste.replace(",", ".")) * 100) / 100;
    if (!Number.isFinite(valor) || valor <= 0) {
      toast.error("Informe um valor válido");
      return;
    }
    startTransition(async () => {
      try {
        const resultado = await testarCobrancaTerminalKids(terminal.id, valor);
        setTeste(resultado);
        toast.success(`Cobrança de teste enviada (${formatCurrency(valor)}) — confira na maquininha`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao testar cobrança");
      }
    });
  }

  function cancelarTeste() {
    if (!teste) return;
    startTransition(async () => {
      try {
        await cancelarTesteCobrancaKids(teste.orderId);
        setTeste(null);
        toast.success("Teste cancelado");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao cancelar teste");
      }
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">{terminal.nome}</p>
          <p className="text-xs text-muted-foreground">
            loja {terminal.store_id ?? "—"} · caixa {terminal.pos_id ?? "—"} · terminal {terminal.terminal_id ?? "(não sincronizado)"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={terminal.modo === "PDV" ? "success" : "secondary"}>{terminal.modo}</Badge>
          <Switch checked={terminal.ativo} onCheckedChange={alternarAtivo} disabled={isPending} />
          <button type="button" onClick={remover} disabled={isPending} className="text-muted-foreground hover:text-destructive disabled:opacity-50">
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        {!terminal.terminal_id && (
          <Button type="button" size="sm" variant="outline" onClick={sincronizar} disabled={isPending}>
            <RefreshCw className="size-3.5" />
            Buscar terminal
          </Button>
        )}
        {terminal.terminal_id && terminal.modo === "STANDALONE" && (
          <Button type="button" size="sm" variant="outline" onClick={() => mudarModo("PDV")} disabled={isPending}>
            <Zap className="size-3.5" />
            Mudar pra PDV
          </Button>
        )}
        {terminal.terminal_id && terminal.modo === "PDV" && (
          <Button type="button" size="sm" variant="outline" onClick={() => mudarModo("STANDALONE")} disabled={isPending}>
            <ZapOff className="size-3.5" />
            Voltar pra Standalone
          </Button>
        )}
      </div>

      {terminal.terminal_id && terminal.modo === "PDV" && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <Input
            value={valorTeste}
            onChange={(e) => setValorTeste(e.target.value)}
            inputMode="decimal"
            className="h-9 w-24"
            disabled={isPending}
          />
          <Button type="button" size="sm" onClick={testarCobranca} disabled={isPending}>
            <PlugZap className="size-3.5" />
            Testar cobrança
          </Button>
          {teste && (
            <>
              <span className="text-xs text-muted-foreground">
                order {teste.orderId} · {teste.status}
              </span>
              <Button type="button" size="sm" variant="ghost" onClick={cancelarTeste} disabled={isPending}>
                Cancelar teste
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function MaquininhasKids({ terminais }: { terminais: KidsTerminal[] }) {
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  function adicionar(formData: FormData) {
    startTransition(async () => {
      try {
        await criarTerminalKids(formData);
        toast.success("Maquininha cadastrada — pareie a Pro 3 ao caixa pelo app do Mercado Pago e depois busque o terminal");
        formRef.current?.reset();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao cadastrar maquininha");
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Maquininhas</CardTitle>
        <CardDescription>
          Point Pro 3 integrada pela Orders API. Depois de cadastrar, pareie a maquininha física ao caixa pelo app do Mercado Pago
          (escaneando o QR dela), busque o terminal e só então mude pra PDV — a maquininha precisa reiniciar pra aplicar.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-0">
        <div className="flex flex-col gap-2">
          {terminais.map((terminal) => (
            <LinhaTerminal key={terminal.id} terminal={terminal} />
          ))}
          {terminais.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma maquininha cadastrada ainda.</p>}
        </div>

        <form ref={formRef} action={adicionar} className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
          <div className="min-w-40 flex-1">
            <Label htmlFor="nome_nova_maquininha" className="mb-1.5 block">
              Nome
            </Label>
            <Input id="nome_nova_maquininha" name="nome" required placeholder="Ex.: Pro 3 Praça" />
          </div>
          <Button type="submit" disabled={isPending}>
            <Plus className="size-4" />
            Cadastrar
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
