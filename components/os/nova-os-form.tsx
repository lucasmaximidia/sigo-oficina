"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { User, Wrench, MessageSquareText } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ClientePicker } from "./cliente-picker";
import { HistoricoClientePanel } from "./historico-cliente";
import { createOrdemServico, buscarHistoricoCliente, type HistoricoCliente } from "@/lib/actions";
import type { Cliente } from "@/types";

const tiposEquipamento = [
  "Máquina de Lavar",
  "Lava e Seca",
  "Lava Louça",
  "Geladeira / Refrigerador",
  "Ar Condicionado",
  "Forno",
  "Bomba d'Água",
];
const TIPO_OUTRO = "outro";

// Equipamentos de OS antigas podem ter um tipo que não está (mais) na lista
// de presets — ex.: cadastrado antes por "Outro", ou de outra unidade
// (VoltLab). Nesses casos o Select mostra "Outro (digitar)" já preenchido.
function paraSelecaoTipo(tipo: string | null | undefined): { selecao: string | undefined; outro: string } {
  if (!tipo) return { selecao: undefined, outro: "" };
  if (tiposEquipamento.includes(tipo)) return { selecao: tipo, outro: "" };
  return { selecao: TIPO_OUTRO, outro: tipo };
}

const novaOsSchema = z
  .object({
    clienteId: z.string().nullable(),
    clienteNome: z.string(),
    clienteTelefone: z.string(),
    equipamentoId: z.string().nullable(),
    equipamentoTipo: z.string().optional(),
    equipamentoTipoOutro: z.string().optional(),
    equipamentoMarca: z.string().optional(),
    equipamentoModelo: z.string().optional(),
    equipamentoSerie: z.string().optional(),
    problemaRelatado: z.string().optional(),
    urgencia: z.enum(["baixa", "media", "alta"]),
    origem: z.enum(["balcao", "domicilio", "frete"]),
    dataEntrada: z.string().optional(),
  })
  .refine((data) => Boolean(data.clienteId) || data.clienteNome.trim().length > 0, {
    message: "Informe o nome do cliente ou selecione um cliente existente",
    path: ["clienteNome"],
  });

type NovaOsValues = z.infer<typeof novaOsSchema>;

export function NovaOsForm({ clientes }: { clientes: Pick<Cliente, "id" | "nome" | "telefone">[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [historico, setHistorico] = useState<HistoricoCliente | null>(null);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);
  const clienteIdAnteriorRef = useRef<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<NovaOsValues>({
    resolver: zodResolver(novaOsSchema),
    defaultValues: {
      clienteId: null,
      clienteNome: "",
      clienteTelefone: "",
      equipamentoId: null,
      equipamentoTipo: undefined,
      equipamentoTipoOutro: "",
      equipamentoMarca: "",
      equipamentoModelo: "",
      equipamentoSerie: "",
      problemaRelatado: "",
      urgencia: "media",
      origem: "balcao",
      dataEntrada: new Date().toISOString().slice(0, 10),
    },
  });

  const equipamentoIdSelecionado = useWatch({ control, name: "equipamentoId" });
  const equipamentoTipoSelecionado = useWatch({ control, name: "equipamentoTipo" });

  function selecionarCliente(clienteId: string | null) {
    setValue("equipamentoId", null);
    if (!clienteId) {
      setHistorico(null);
      return;
    }
    setCarregandoHistorico(true);
    buscarHistoricoCliente(clienteId)
      .then(setHistorico)
      .catch(() => setHistorico(null))
      .finally(() => setCarregandoHistorico(false));
  }

  function escolherEquipamentoHistorico(equipamento: HistoricoCliente["equipamentos"][number] | null) {
    if (!equipamento) {
      setValue("equipamentoId", null);
      setValue("equipamentoTipo", undefined);
      setValue("equipamentoTipoOutro", "");
      setValue("equipamentoMarca", "");
      setValue("equipamentoModelo", "");
      setValue("equipamentoSerie", "");
      return;
    }
    const { selecao, outro } = paraSelecaoTipo(equipamento.tipo);
    setValue("equipamentoId", equipamento.id);
    setValue("equipamentoTipo", selecao);
    setValue("equipamentoTipoOutro", outro);
    setValue("equipamentoMarca", equipamento.marca ?? "");
    setValue("equipamentoModelo", equipamento.modelo ?? "");
    setValue("equipamentoSerie", equipamento.numero_serie ?? "");
  }

  function onSubmit(values: NovaOsValues) {
    startTransition(async () => {
      try {
        const formData = new FormData();
        if (values.clienteId) formData.set("cliente_id", values.clienteId);
        formData.set("cliente_nome", values.clienteNome);
        formData.set("cliente_telefone", values.clienteTelefone);
        if (values.equipamentoId) formData.set("equipamento_id", values.equipamentoId);
        const tipoFinal = values.equipamentoTipo === TIPO_OUTRO ? (values.equipamentoTipoOutro ?? "").trim() : (values.equipamentoTipo ?? "");
        formData.set("equipamento_tipo", tipoFinal);
        formData.set("equipamento_marca", values.equipamentoMarca ?? "");
        formData.set("equipamento_modelo", values.equipamentoModelo ?? "");
        formData.set("equipamento_serie", values.equipamentoSerie ?? "");
        formData.set("problema_relatado", values.problemaRelatado ?? "");
        formData.set("urgencia", values.urgencia);
        formData.set("origem", values.origem);
        formData.set("data_entrada", values.dataEntrada ?? "");

        const id = await createOrdemServico(formData);
        toast.success("OS criada com sucesso");
        router.push(`/ordens-servico/${id}`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao criar OS");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="size-4.5 text-primary" />
            Dados do Cliente
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ClientePicker
            clientes={clientes}
            error={errors.clienteNome?.message}
            onChange={({ clienteId, nome, telefone }) => {
              const clienteMudou = clienteId !== clienteIdAnteriorRef.current;
              clienteIdAnteriorRef.current = clienteId;
              setValue("clienteId", clienteId);
              setValue("clienteNome", nome, { shouldValidate: true });
              setValue("clienteTelefone", telefone);
              if (clienteMudou) selecionarCliente(clienteId);
            }}
          />
          {(historico || carregandoHistorico) && (
            <div className="mt-4 border-t border-border pt-4">
              <HistoricoClientePanel
                historico={historico}
                carregando={carregandoHistorico}
                equipamentoSelecionadoId={equipamentoIdSelecionado}
                onEscolherEquipamento={escolherEquipamentoHistorico}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wrench className="size-4.5 text-primary" />
            Dados do Equipamento
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Label className="mb-1.5 block">Tipo de Máquina</Label>
            <Controller
              control={control}
              name="equipamentoTipo"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange} disabled={Boolean(equipamentoIdSelecionado)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {tiposEquipamento.map((tipo) => (
                      <SelectItem key={tipo} value={tipo}>
                        {tipo}
                      </SelectItem>
                    ))}
                    <SelectItem value={TIPO_OUTRO}>Outro (digitar)</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            {equipamentoTipoSelecionado === TIPO_OUTRO && (
              <Input
                placeholder="Especifique o tipo de equipamento"
                className="mt-2 uppercase"
                disabled={Boolean(equipamentoIdSelecionado)}
                {...register("equipamentoTipoOutro")}
              />
            )}
          </div>
          <div>
            <Label htmlFor="equipamento_marca" className="mb-1.5 block">
              Marca
            </Label>
            <Input
              id="equipamento_marca"
              placeholder="Ex: Brastemp"
              className="uppercase"
              disabled={Boolean(equipamentoIdSelecionado)}
              {...register("equipamentoMarca")}
            />
          </div>
          <div>
            <Label htmlFor="equipamento_modelo" className="mb-1.5 block">
              Modelo
            </Label>
            <Input
              id="equipamento_modelo"
              placeholder="Ex: BWH12AB"
              className="uppercase"
              disabled={Boolean(equipamentoIdSelecionado)}
              {...register("equipamentoModelo")}
            />
          </div>
          <div className="sm:col-span-3">
            <Label htmlFor="equipamento_serie" className="mb-1.5 block">
              Número de série (opcional)
            </Label>
            <Input
              id="equipamento_serie"
              placeholder="S/N"
              className="uppercase"
              disabled={Boolean(equipamentoIdSelecionado)}
              {...register("equipamentoSerie")}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquareText className="size-4.5 text-primary" />
            Relato do Problema
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Label htmlFor="problema_relatado" className="mb-1.5 block">
              Descrição detalhada
            </Label>
            <Textarea
              id="problema_relatado"
              placeholder="Descreva o problema relatado pelo cliente..."
              rows={4}
              className="uppercase"
              {...register("problemaRelatado")}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <Label className="mb-1.5 block">Urgência</Label>
              <Controller
                control={control}
                name="urgencia"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="baixa">Baixa</SelectItem>
                      <SelectItem value="media">Média</SelectItem>
                      <SelectItem value="alta">Urgente</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div>
              <Label className="mb-1.5 block">Origem</Label>
              <Controller
                control={control}
                name="origem"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="balcao">Balcão</SelectItem>
                      <SelectItem value="domicilio">Serviço em domicílio</SelectItem>
                      <SelectItem value="frete">Frete / coleta</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div>
              <Label htmlFor="data_entrada" className="mb-1.5 block">
                Data de entrada
              </Label>
              <Input
                id="data_entrada"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                {...register("dataEntrada")}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Salvando..." : "Salvar e continuar"}
        </Button>
      </div>
    </form>
  );
}
