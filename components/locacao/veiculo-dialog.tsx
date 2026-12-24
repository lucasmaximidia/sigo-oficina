"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, Pencil } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { NumericInput } from "@/components/ui/numeric-input";
import { Textarea } from "@/components/ui/textarea";
import { createVeiculo, updateVeiculo } from "@/lib/locacao-actions";
import type { LocacaoIcone, LocacaoVeiculo } from "@/types";

export function VeiculoDialog({ veiculo, icones }: { veiculo?: LocacaoVeiculo; icones: LocacaoIcone[] }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const editando = !!veiculo;

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        if (editando) {
          await updateVeiculo(veiculo.id, formData);
          toast.success("Veículo atualizado");
        } else {
          await createVeiculo(formData);
          toast.success("Veículo cadastrado");
        }
        setOpen(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar veículo");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editando ? (
          <button
            type="button"
            aria-label="Editar veículo"
            className="-m-2.5 shrink-0 rounded-md p-2.5 text-muted-foreground hover:text-foreground"
          >
            <Pencil className="size-4" />
          </button>
        ) : (
          <Button type="button">
            <Plus className="size-4" />
            Novo Veículo
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="locacao-theme">
        <DialogHeader>
          <DialogTitle>{editando ? "Editar veículo" : "Novo veículo"}</DialogTitle>
          <DialogDescription>Equipamento elétrico disponível para locação.</DialogDescription>
        </DialogHeader>
        <form action={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="mb-1.5 block">Tipo</Label>
              <Select name="tipo" defaultValue={veiculo?.tipo ?? "scooter"}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="locacao-theme">
                  <SelectItem value="scooter">Scooter</SelectItem>
                  <SelectItem value="bicicleta">Bicicleta</SelectItem>
                  <SelectItem value="quadriciclo">Quadriciclo</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="cor" className="mb-1.5 block">
                Cor
              </Label>
              <Input id="cor" name="cor" defaultValue={veiculo?.cor ?? ""} />
            </div>
          </div>
          <div>
            <Label className="mb-1.5 block">Tipo de contrato</Label>
            <Select name="tipo_contrato" defaultValue={veiculo?.tipo_contrato ?? "padrao"}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="locacao-theme">
                <SelectItem value="padrao">Contrato 1 — padrão (condutor maior de idade)</SelectItem>
                <SelectItem value="infantil">Contrato 2 — uso infantil (responsável pela criança)</SelectItem>
              </SelectContent>
            </Select>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Decide qual contrato é gerado nos aluguéis deste veículo. Novos veículos começam no Contrato 1 — os já
              cadastrados não são afetados.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="marca" className="mb-1.5 block">
                Marca
              </Label>
              <Input id="marca" name="marca" required defaultValue={veiculo?.marca ?? ""} />
            </div>
            <div>
              <Label htmlFor="modelo" className="mb-1.5 block">
                Modelo
              </Label>
              <Input id="modelo" name="modelo" required defaultValue={veiculo?.modelo ?? ""} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="chassi" className="mb-1.5 block">
                Chassi
              </Label>
              <Input id="chassi" name="chassi" required defaultValue={veiculo?.chassi ?? ""} />
            </div>
            <div>
              <Label htmlFor="valor_diaria" className="mb-1.5 block">
                Diária padrão (R$)
              </Label>
              <NumericInput id="valor_diaria" name="valor_diaria" defaultValue={veiculo?.valor_diaria ?? undefined} />
            </div>
          </div>
          <div>
            <Label htmlFor="km_atual" className="mb-1.5 block">
              KM atual
            </Label>
            <Input
              id="km_atual"
              name="km_atual"
              type="number"
              inputMode="numeric"
              placeholder="Ex: 1280"
              defaultValue={veiculo?.km_atual ?? undefined}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Atualizado automaticamente a cada devolução registrada — ajuste aqui se precisar corrigir.
            </p>
          </div>
          <div>
            <Label className="mb-1.5 block">Ícone</Label>
            <Select name="foto_url" defaultValue={veiculo?.foto_url ?? "nenhuma"}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="locacao-theme">
                <SelectItem value="nenhuma">Sem ícone (padrão genérico)</SelectItem>
                {icones.map((icone) => (
                  <SelectItem key={icone.id} value={icone.arquivo_url}>
                    {icone.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Precisa de outro ícone?{" "}
              <Link href="/locacao/icones" className="underline underline-offset-2">
                Adicione na aba Ícones
              </Link>
              .
            </p>
          </div>
          <div>
            <Label htmlFor="observacoes" className="mb-1.5 block">
              Observações
            </Label>
            <Textarea id="observacoes" name="observacoes" rows={2} defaultValue={veiculo?.observacoes ?? ""} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
