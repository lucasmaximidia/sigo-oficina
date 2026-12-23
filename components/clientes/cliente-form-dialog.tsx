"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createCliente, updateCliente } from "@/lib/actions";
import type { Cliente } from "@/types";

// Busca pública do ViaCEP (sem autenticação) — só preenche os campos que o
// operador ainda não tiver digitado, pra nunca sobrescrever algo já
// corrigido manualmente (comum em endereço de zona rural, onde o CEP é só
// o do município, e o resto do endereço precisa ficar como foi digitado).
async function buscarEnderecoPorCep(cep: string): Promise<{
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
} | null> {
  const digitos = cep.replace(/\D/g, "");
  if (digitos.length !== 8) return null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${digitos}/json/`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.erro) return null;
    return {
      logradouro: data.logradouro ?? "",
      bairro: data.bairro ?? "",
      localidade: data.localidade ?? "",
      uf: data.uf ?? "",
    };
  } catch {
    return null;
  }
}

export function ClienteFormDialog({ cliente }: { cliente?: Cliente }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [cep, setCep] = useState(cliente?.cep ?? "");
  const [endereco, setEndereco] = useState(cliente?.endereco ?? "");
  const [bairro, setBairro] = useState(cliente?.bairro ?? "");
  const [cidade, setCidade] = useState(cliente?.cidade ?? "");
  const [estado, setEstado] = useState(cliente?.estado ?? "");
  const router = useRouter();
  const isEdit = Boolean(cliente);

  function resetEndereco() {
    setCep(cliente?.cep ?? "");
    setEndereco(cliente?.endereco ?? "");
    setBairro(cliente?.bairro ?? "");
    setCidade(cliente?.cidade ?? "");
    setEstado(cliente?.estado ?? "");
  }

  async function handleCepChange(valor: string) {
    setCep(valor);
    const digitos = valor.replace(/\D/g, "");
    if (digitos.length !== 8) return;
    setBuscandoCep(true);
    const resultado = await buscarEnderecoPorCep(valor);
    setBuscandoCep(false);
    if (!resultado) {
      toast.error("CEP não encontrado");
      return;
    }
    if (!endereco.trim() && resultado.logradouro) setEndereco(resultado.logradouro.toUpperCase());
    if (!bairro.trim() && resultado.bairro) setBairro(resultado.bairro.toUpperCase());
    if (!cidade.trim() && resultado.localidade) setCidade(resultado.localidade.toUpperCase());
    if (!estado.trim() && resultado.uf) setEstado(resultado.uf.toUpperCase());
  }

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        if (cliente) {
          await updateCliente(cliente.id, formData);
          toast.success("Cliente atualizado");
          setOpen(false);
        } else {
          const id = await createCliente(formData);
          toast.success("Cliente cadastrado");
          setOpen(false);
          router.push(`/clientes?id=${id}`);
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar cliente");
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) resetEndereco();
      }}
    >
      <DialogTrigger asChild>
        {isEdit ? (
          <Button variant="outline" size="sm">
            <Pencil className="size-3.5" />
            Editar Cadastro
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" />
            Novo Cliente
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar cliente" : "Novo cliente"}</DialogTitle>
        </DialogHeader>
        <form action={handleSubmit} className="flex flex-col gap-4">
          <div>
            <Label htmlFor="nome" className="mb-1.5 block">
              Nome completo
            </Label>
            <Input id="nome" name="nome" required defaultValue={cliente?.nome} className="uppercase" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="telefone" className="mb-1.5 block">
                Telefone
              </Label>
              <PhoneInput id="telefone" name="telefone" defaultValue={cliente?.telefone ?? ""} />
            </div>
            <div>
              <Label htmlFor="cpf_cnpj" className="mb-1.5 block">
                CPF/CNPJ
              </Label>
              <Input id="cpf_cnpj" name="cpf_cnpj" defaultValue={cliente?.cpf_cnpj ?? ""} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="email" className="mb-1.5 block">
                E-mail
              </Label>
              <Input id="email" name="email" type="email" defaultValue={cliente?.email ?? ""} />
            </div>
            <div>
              <Label htmlFor="inscricao_estadual" className="mb-1.5 block">
                Inscrição Estadual
              </Label>
              <Input
                id="inscricao_estadual"
                name="inscricao_estadual"
                defaultValue={cliente?.inscricao_estadual ?? ""}
                className="uppercase"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <Label htmlFor="endereco" className="mb-1.5 block">
                Endereço
              </Label>
              <Input
                id="endereco"
                name="endereco"
                value={endereco}
                onChange={(e) => setEndereco(e.target.value)}
                className="uppercase"
              />
            </div>
            <div>
              <Label htmlFor="cep" className="mb-1.5 block">
                CEP {buscandoCep && <span className="font-normal text-muted-foreground">(buscando...)</span>}
              </Label>
              <Input id="cep" name="cep" value={cep} onChange={(e) => handleCepChange(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="bairro" className="mb-1.5 block">
                Bairro
              </Label>
              <Input
                id="bairro"
                name="bairro"
                value={bairro}
                onChange={(e) => setBairro(e.target.value)}
                className="uppercase"
              />
            </div>
            <div>
              <Label htmlFor="cidade" className="mb-1.5 block">
                Cidade
              </Label>
              <Input
                id="cidade"
                name="cidade"
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
                className="uppercase"
              />
            </div>
            <div>
              <Label htmlFor="estado" className="mb-1.5 block">
                UF
              </Label>
              <Input
                id="estado"
                name="estado"
                maxLength={2}
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className="uppercase"
              />
            </div>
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
