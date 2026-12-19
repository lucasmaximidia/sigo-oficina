"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listarOsVoltlabAbertas, vincularTesteAOs, type OsVoltlabAberta } from "@/lib/voltlab-testes-actions";

// Passa o laudo Avulso de um teste pra uma O.S. escolhida (ver
// vincularTesteAOs em lib/voltlab-testes-actions.ts) — só existe pra testes
// sem O.S. (Avulso).
export function VincularOsDialog({ testeId }: { testeId: string }) {
  const [open, setOpen] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [osAbertas, setOsAbertas] = useState<OsVoltlabAberta[]>([]);
  const [osEscolhida, setOsEscolhida] = useState<string>("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    let cancelado = false;
    (async () => {
      setCarregando(true);
      try {
        const lista = await listarOsVoltlabAbertas();
        if (!cancelado) setOsAbertas(lista);
      } catch (error) {
        if (!cancelado) toast.error(error instanceof Error ? error.message : "Erro ao listar O.S.");
      } finally {
        if (!cancelado) setCarregando(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [open]);

  function confirmar() {
    if (!osEscolhida) return;
    startTransition(async () => {
      try {
        await vincularTesteAOs(testeId, osEscolhida);
        toast.success("Laudo vinculado à O.S.");
        setOpen(false);
        router.refresh();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao vincular");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <Link2 className="size-4" /> Vincular a uma O.S.
        </Button>
      </DialogTrigger>
      <DialogContent className="voltlab-theme">
        <DialogHeader>
          <DialogTitle>Vincular a uma O.S.</DialogTitle>
          <DialogDescription>
            O laudo deste teste avulso passa a ser o laudo da O.S. escolhida, mantendo os dados medidos. Só funciona se a
            O.S. ainda não tiver um laudo com resultado preenchido.
          </DialogDescription>
        </DialogHeader>
        <Select value={osEscolhida} onValueChange={setOsEscolhida}>
          <SelectTrigger>
            <SelectValue placeholder={carregando ? "Carregando..." : "Escolha a O.S."} />
          </SelectTrigger>
          <SelectContent className="voltlab-theme">
            {osAbertas.map((os) => (
              <SelectItem key={os.id} value={os.id}>
                O.S. #{String(os.numero).padStart(4, "0")} · {os.cliente}
                {os.equipamento ? ` · ${os.equipamento}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DialogFooter>
          <Button type="button" disabled={!osEscolhida || isPending} onClick={confirmar}>
            {isPending ? "Vinculando..." : "Vincular"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
