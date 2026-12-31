"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { deleteDespesa } from "@/lib/locacao-actions";

export function DespesaDeleteButton({
  id,
  origem,
  permitirVoltlab,
}: {
  id: string;
  origem?: string | null;
  // Uma saída origem="voltlab" pode ter vindo de uma compra de peça no
  // Estoque (locacao_despesas.id referenciado por voltlab_compras_pecas.
  // despesa_id, com ON DELETE CASCADE — apagar aqui apagaria a compra
  // junto) ou ter sido lançada manualmente (ver DespesaDialog com
  // origem="voltlab"), sem nenhum vínculo. Só o caller sabe qual é o caso
  // (teria que consultar voltlab_compras_pecas), por isso esse flag exige
  // confirmação explícita em vez de um default permissivo.
  permitirVoltlab?: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  if (origem === "voltlab" && !permitirVoltlab) return null;

  return (
    <button
      type="button"
      aria-label="Excluir saída"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          try {
            await deleteDespesa(id);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Erro ao excluir saída");
          }
        })
      }
      className="-m-2 shrink-0 rounded-md p-2 text-muted-foreground hover:text-destructive disabled:opacity-50"
    >
      <Trash2 className="size-4" />
    </button>
  );
}
