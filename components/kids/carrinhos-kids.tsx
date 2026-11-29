"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Radio } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { criarCarrinhoKids, salvarCarrinhoKids, alternarCarrinhoAtivo, removerCarrinhoKids } from "@/lib/kids-actions";
import type { KidsCarrinho } from "@/types";

function LinhaCarrinho({ carrinho }: { carrinho: KidsCarrinho }) {
  const [isPending, startTransition] = useTransition();
  const [editando, setEditando] = useState(false);

  function salvar(formData: FormData) {
    startTransition(async () => {
      try {
        await salvarCarrinhoKids(carrinho.id, formData);
        setEditando(false);
        toast.success("Carrinho atualizado");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar carrinho");
      }
    });
  }

  function alternarAtivo(ativo: boolean) {
    startTransition(async () => {
      try {
        await alternarCarrinhoAtivo(carrinho.id, ativo);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao atualizar carrinho");
      }
    });
  }

  function remover() {
    startTransition(async () => {
      try {
        await removerCarrinhoKids(carrinho.id);
        toast.success("Carrinho removido");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao remover carrinho");
      }
    });
  }

  if (editando) {
    return (
      <form action={salvar} className="flex flex-wrap items-end gap-3 rounded-lg border border-border p-3">
        <div className="min-w-40 flex-1">
          <Label className="mb-1.5 block text-xs">Nome</Label>
          <Input name="nome" defaultValue={carrinho.nome} required />
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <Checkbox name="tem_rastreador" defaultChecked={carrinho.tem_rastreador} />
          Tem rastreador
        </label>
        <Button type="submit" size="sm" disabled={isPending}>
          Salvar
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setEditando(false)} disabled={isPending}>
          Cancelar
        </Button>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3 text-sm">
      <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setEditando(true)}>
        <div>
          <p className="font-medium">{carrinho.nome}</p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            {carrinho.tem_rastreador ? (
              <>
                <Radio className="size-3" />
                Com rastreador
              </>
            ) : (
              "Sem rastreador"
            )}
          </p>
        </div>
      </button>
      <div className="flex items-center gap-2">
        <Switch checked={carrinho.ativo} onCheckedChange={alternarAtivo} disabled={isPending} />
        <span className="text-xs text-muted-foreground">{carrinho.ativo ? "Ativo" : "Inativo"}</span>
      </div>
      <button type="button" onClick={remover} disabled={isPending} className="text-muted-foreground hover:text-destructive disabled:opacity-50">
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

export function CarrinhosKids({ carrinhos }: { carrinhos: KidsCarrinho[] }) {
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const ordenados = [...carrinhos].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));

  function adicionar(formData: FormData) {
    startTransition(async () => {
      try {
        await criarCarrinhoKids(formData);
        toast.success("Carrinho adicionado");
        formRef.current?.reset();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao adicionar carrinho");
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Carrinhos</CardTitle>
        <CardDescription>
          Os brinquedos que aparecem pro operador escolher no pagamento. &ldquo;Sem rastreador&rdquo; (ex.: quadriciclo)
          fica só como etiqueta, sem conferência automática de uso.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-0">
        <div className="flex flex-col gap-2">
          {ordenados.map((carrinho) => (
            <LinhaCarrinho key={carrinho.id} carrinho={carrinho} />
          ))}
          {ordenados.length === 0 && <p className="text-sm text-muted-foreground">Nenhum carrinho cadastrado ainda.</p>}
        </div>

        <form ref={formRef} action={adicionar} className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
          <div className="min-w-40 flex-1">
            <Label htmlFor="nome_novo_carrinho" className="mb-1.5 block">
              Nome
            </Label>
            <Input id="nome_novo_carrinho" name="nome" required placeholder="Ex.: Carrinho 3" />
          </div>
          <label className="flex items-center gap-2 pb-2 text-sm">
            <Checkbox name="tem_rastreador" defaultChecked />
            Tem rastreador
          </label>
          <Button type="submit" disabled={isPending}>
            <Plus className="size-4" />
            Adicionar
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
