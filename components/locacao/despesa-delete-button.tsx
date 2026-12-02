"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { deleteDespesa } from "@/lib/locacao-actions";

export function DespesaDeleteButton({ id, origem }: { id: string; origem?: string | null }) {
  const [isPending, startTransition] = useTransition();

  if (origem === "voltlab") return null;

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
