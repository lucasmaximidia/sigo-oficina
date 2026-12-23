"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MOTIVOS_SUBSTITUICAO_NFSE } from "@/lib/notas-fiscais";
import { substituirNotaFiscalAction } from "@/lib/notas-fiscais-actions";

export function SubstituirNotaFiscalDialog({ notaId }: { notaId: string }) {
  const [open, setOpen] = useState(false);
  const [codigoMotivo, setCodigoMotivo] = useState<string>("");
  const [motivo, setMotivo] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit() {
    if (!codigoMotivo) {
      toast.error("Escolha o motivo da substituição");
      return;
    }
    startTransition(async () => {
      const resultado = await substituirNotaFiscalAction(notaId, { codigoMotivo, motivo: motivo || null });
      if (!resultado.ok) {
        toast.error(resultado.erro);
        return;
      }
      toast.success("Nota substituta enviada para emissão");
      setOpen(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) {
          setCodigoMotivo("");
          setMotivo("");
        }
      }}
    >
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Repeat className="size-3.5" />
        Substituir Nota
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Substituir nota fiscal</DialogTitle>
          <DialogDescription>
            Emite uma nota nova com os mesmos dados, vinculada a essa como substituta. A Notaas cancela
            automaticamente a nota original assim que a substituta for autorizada.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="codigo_motivo" className="mb-1.5 block">
              Motivo da substituição
            </Label>
            <Select value={codigoMotivo} onValueChange={setCodigoMotivo}>
              <SelectTrigger id="codigo_motivo">
                <SelectValue placeholder="Escolha o motivo" />
              </SelectTrigger>
              <SelectContent>
                {MOTIVOS_SUBSTITUICAO_NFSE.map((m) => (
                  <SelectItem key={m.codigo} value={m.codigo}>
                    {m.codigo} — {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {codigoMotivo === "99" && (
            <div>
              <Label htmlFor="motivo" className="mb-1.5 block">
                Descreva o motivo
              </Label>
              <Textarea
                id="motivo"
                placeholder="15 a 255 caracteres"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                rows={3}
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button type="button" onClick={handleSubmit} disabled={isPending}>
            {isPending ? "Enviando..." : "Substituir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
