"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { excluirLaudo } from "@/lib/voltlab-laudos-actions";

export function ExcluirLaudoButton({ id }: { id: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    if (!confirm("Excluir este laudo? Essa ação não pode ser desfeita.")) return;
    startTransition(async () => {
      try {
        await excluirLaudo(id);
        toast.success("Laudo excluído");
        router.push("/laudos");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao excluir laudo");
      }
    });
  }

  return (
    <Button type="button" variant="ghost" disabled={isPending} onClick={handleClick} className="text-destructive hover:text-destructive">
      <Trash2 className="size-4" />
      Excluir
    </Button>
  );
}
