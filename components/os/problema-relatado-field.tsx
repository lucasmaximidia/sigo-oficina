"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { updateProblemaRelatado } from "@/lib/actions";

export function ProblemaRelatadoField({ osId, problemaRelatado }: { osId: string; problemaRelatado: string | null }) {
  const [editing, setEditing] = useState(false);
  const [texto, setTexto] = useState(problemaRelatado ?? "");
  const [isPending, startTransition] = useTransition();

  function salvar() {
    startTransition(async () => {
      try {
        await updateProblemaRelatado(osId, texto);
        setEditing(false);
        toast.success("Relato do problema atualizado");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar");
      }
    });
  }

  function cancelar() {
    setTexto(problemaRelatado ?? "");
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="flex flex-col gap-2">
        <Textarea
          rows={4}
          className="uppercase"
          placeholder="Descreva o problema relatado pelo cliente..."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={cancelar} disabled={isPending}>
            Cancelar
          </Button>
          <Button type="button" size="sm" onClick={salvar} disabled={isPending}>
            <Save className="size-4" />
            {isPending ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start justify-between gap-2">
      <p className="text-sm text-muted-foreground">{problemaRelatado || "Nenhum relato informado."}</p>
      <Button type="button" size="icon" variant="ghost" aria-label="Editar relato do problema" onClick={() => setEditing(true)}>
        <Pencil className="size-4" />
      </Button>
    </div>
  );
}
