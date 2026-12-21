"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, MessageCircle, Trash2, FileInput, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatCurrency, formatDate, numeroOrcamento } from "@/lib/utils";
import { deleteOrcamento } from "@/lib/actions";
import { importarOrcamentoParaOs } from "@/lib/voltlab-orcamento-actions";

export function OrcamentoAcoes({
  orcamentoId,
  numero,
  revisao,
  clienteNome,
  clienteTelefone,
  total,
  osNumero,
  aprovado,
  importadoOsEm,
}: {
  orcamentoId: string;
  numero: number;
  revisao?: number | null;
  clienteNome: string;
  clienteTelefone: string | null;
  total: number;
  osNumero?: number | null;
  aprovado?: boolean;
  importadoOsEm?: string | null;
}) {
  const router = useRouter();
  const [confirmarExcluir, setConfirmarExcluir] = useState(false);
  const [confirmarImportar, setConfirmarImportar] = useState(false);
  const [isDeleting, startDelete] = useTransition();
  const [isImporting, startImport] = useTransition();

  function handleImportar() {
    startImport(async () => {
      try {
        await importarOrcamentoParaOs(orcamentoId);
        toast.success("Itens importados pra OS");
        setConfirmarImportar(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao importar pra OS");
      }
    });
  }

  function handleWhatsapp() {
    const telefone = clienteTelefone?.replace(/\D/g, "");
    const mensagem = encodeURIComponent(
      `Olá ${clienteNome}, segue o orçamento #ORC-${numeroOrcamento({ numero, revisao })} no valor de ${formatCurrency(total)}. Qualquer dúvida estamos à disposição!`
    );
    const url = telefone ? `https://wa.me/55${telefone}?text=${mensagem}` : `https://wa.me/?text=${mensagem}`;
    window.open(url, "_blank");
  }

  function handleExcluir() {
    startDelete(async () => {
      try {
        await deleteOrcamento(orcamentoId);
        toast.success("Orçamento excluído");
        router.push("/orcamentos");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao excluir orçamento");
      }
    });
  }

  return (
    <div className="flex flex-col gap-2.5">
      <Button asChild>
        <a href={`/api/orcamentos/${orcamentoId}/pdf`} target="_blank" rel="noopener noreferrer">
          <Download className="size-4" />
          Baixar PDF
        </a>
      </Button>
      <Button type="button" variant="secondary" onClick={handleWhatsapp}>
        <MessageCircle className="size-4" />
        Compartilhar no WhatsApp
      </Button>

      {aprovado && osNumero != null && (
        importadoOsEm ? (
          <p className="flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
            Importado pra OS #OS-{String(osNumero).padStart(4, "0")} em {formatDate(importadoOsEm)}
          </p>
        ) : (
          <Dialog open={confirmarImportar} onOpenChange={setConfirmarImportar}>
            <DialogTrigger asChild>
              <Button type="button" variant="secondary">
                <FileInput className="size-4" />
                Importar itens pra OS
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Importar itens pra OS?</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                Isso copia as peças e a mão de obra do orçamento #ORC-{numeroOrcamento({ numero, revisao })} pra OS #OS-
                {String(osNumero).padStart(4, "0")}, dando baixa no estoque das peças que vieram do estoque. Só pode ser feito
                uma vez.
              </p>
              <DialogFooter>
                <Button type="button" onClick={handleImportar} disabled={isImporting}>
                  {isImporting ? "Importando..." : "Sim, importar pra OS"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )
      )}

      <Dialog open={confirmarExcluir} onOpenChange={setConfirmarExcluir}>
        <DialogTrigger asChild>
          <Button type="button" variant="destructive">
            <Trash2 className="size-4" />
            Excluir Orçamento
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir orçamento?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Essa ação não pode ser desfeita. O orçamento #ORC-{numeroOrcamento({ numero, revisao })} e seus itens serão
            apagados.
          </p>
          <DialogFooter>
            <Button type="button" variant="destructive" onClick={handleExcluir} disabled={isDeleting}>
              {isDeleting ? "Excluindo..." : "Sim, excluir definitivamente"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
