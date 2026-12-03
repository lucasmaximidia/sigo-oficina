"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2, User, Battery, FlaskConical, Grid3x3, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, hojeBR } from "@/lib/utils";
import { TIPO_OUTRO, tiposHostBateriaLaudo } from "@/lib/equipamento-tipos";
import { criarLaudo, atualizarLaudo } from "@/lib/voltlab-laudos-actions";
import type { VoltlabLaudo, VoltlabLaudoGrupo } from "@/types";

const CONCLUSOES = [
  { valor: "aprovada", titulo: "Aprovada", sub: "Pronta para uso" },
  { valor: "com_ressalvas", titulo: "Com ressalvas", sub: "Usar com acompanhamento" },
  { valor: "reparo", titulo: "Reparo", sub: "Conserto recomendado" },
  { valor: "substituicao", titulo: "Substituição", sub: "Não compensa consertar" },
] as const;

const ENCERRADO_POR = [
  { valor: "corte_tensao", label: "Tensão de corte da carga eletrônica (normal)" },
  { valor: "protecao_bms", label: "Proteção da BMS (corte antes da hora)" },
  { valor: "outro", label: "Outro" },
] as const;

function novoGrupo(indice: number): VoltlabLaudoGrupo {
  return { grupo: `S${indice}`, cheia: null, fim_teste: null, miliohm: null };
}

function segundosParaHms(segundos: number | null) {
  const total = segundos ?? 0;
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

export function LaudoForm({
  osId,
  clienteNome,
  equipamentoDefeitoRelatado,
  laudo,
}: {
  osId: string;
  clienteNome: string;
  equipamentoDefeitoRelatado?: string | null;
  laudo?: VoltlabLaudo;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const isEdit = Boolean(laudo);
  const tipos = tiposHostBateriaLaudo();

  const [equipamentoTipo, setEquipamentoTipo] = useState(() => {
    if (!laudo?.equipamento_tipo) return "";
    return tipos.includes(laudo.equipamento_tipo) ? laudo.equipamento_tipo : TIPO_OUTRO;
  });
  const [equipamentoTipoOutro, setEquipamentoTipoOutro] = useState(
    laudo?.equipamento_tipo && !tipos.includes(laudo.equipamento_tipo) ? laudo.equipamento_tipo : ""
  );

  const [grupos, setGrupos] = useState<VoltlabLaudoGrupo[]>(() => (laudo?.grupos?.length ? laudo.grupos : [novoGrupo(1)]));
  const [teseEncerradoPor, setTesteEncerradoPor] = useState(laudo?.teste_encerrado_por ?? "");
  const [conclusao, setConclusao] = useState(laudo?.conclusao ?? "");

  const tempo = segundosParaHms(laudo?.tempo_teste_segundos ?? null);

  function atualizarGrupo(indice: number, campo: keyof VoltlabLaudoGrupo, valor: string) {
    setGrupos((atual) =>
      atual.map((g, i) => (i === indice ? { ...g, [campo]: campo === "grupo" ? valor : valor === "" ? null : Number(valor) } : g))
    );
  }

  function adicionarGrupo() {
    setGrupos((atual) => [...atual, novoGrupo(atual.length + 1)]);
  }

  function removerGrupo(indice: number) {
    setGrupos((atual) => atual.filter((_, i) => i !== indice));
  }

  function handleSubmit(formData: FormData) {
    formData.set("grupos", JSON.stringify(grupos));
    startTransition(async () => {
      try {
        if (laudo) {
          await atualizarLaudo(laudo.id, formData);
          toast.success("Laudo atualizado");
          router.push(`/laudos/${laudo.id}`);
        } else {
          const id = await criarLaudo(osId, formData);
          toast.success("Laudo criado");
          router.push(`/laudos/${id}`);
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar laudo");
      }
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="size-4.5 text-primary" />
            Cliente e dados gerais
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="sm:col-span-4">
            <Label className="mb-1.5 block">Cliente</Label>
            <p className="rounded-xl border border-border bg-secondary px-3 py-2 text-sm text-foreground">{clienteNome}</p>
          </div>
          <div>
            <Label htmlFor="data_teste" className="mb-1.5 block">
              Data do teste
            </Label>
            <Input id="data_teste" name="data_teste" type="date" defaultValue={laudo?.data_teste ?? hojeBR()} max={hojeBR()} />
          </div>
          <div>
            <Label htmlFor="data_entrada" className="mb-1.5 block">
              Data de entrada
            </Label>
            <Input id="data_entrada" name="data_entrada" type="date" defaultValue={laudo?.data_entrada ?? hojeBR()} max={hojeBR()} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="responsavel_tecnico" className="mb-1.5 block">
              Responsável técnico
            </Label>
            <Input id="responsavel_tecnico" name="responsavel_tecnico" className="uppercase" defaultValue={laudo?.responsavel_tecnico ?? ""} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Battery className="size-4.5 text-primary" />
            Bateria
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Label className="mb-1.5 block">Equipamento</Label>
            <Select name="equipamento_tipo" value={equipamentoTipo} onValueChange={setEquipamentoTipo}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {tipos.map((tipo) => (
                  <SelectItem key={tipo} value={tipo}>
                    {tipo}
                  </SelectItem>
                ))}
                <SelectItem value={TIPO_OUTRO}>Outro (digitar)</SelectItem>
              </SelectContent>
            </Select>
            {equipamentoTipo === TIPO_OUTRO && (
              <Input
                name="equipamento_tipo_outro"
                placeholder="Especifique o equipamento"
                className="mt-2 uppercase"
                value={equipamentoTipoOutro}
                onChange={(e) => setEquipamentoTipoOutro(e.target.value)}
              />
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="modelo_referencia" className="mb-1.5 block">
                Modelo / Referência
              </Label>
              <Input id="modelo_referencia" name="modelo_referencia" className="uppercase" defaultValue={laudo?.modelo_referencia ?? ""} />
            </div>
            <div>
              <Label htmlFor="numero_serie" className="mb-1.5 block">
                Nº de série
              </Label>
              <Input id="numero_serie" name="numero_serie" className="uppercase" defaultValue={laudo?.numero_serie ?? ""} />
            </div>
            <div>
              <Label htmlFor="configuracao" className="mb-1.5 block">
                Configuração (ex.: 13S3P)
              </Label>
              <Input id="configuracao" name="configuracao" className="uppercase" defaultValue={laudo?.configuracao ?? ""} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div>
              <Label htmlFor="tensao_nominal" className="mb-1.5 block">
                Tensão nominal (V)
              </Label>
              <Input id="tensao_nominal" name="tensao_nominal" type="number" step="any" defaultValue={laudo?.tensao_nominal ?? ""} />
            </div>
            <div>
              <Label htmlFor="capacidade_nominal" className="mb-1.5 block">
                Capacidade nominal (Ah)
              </Label>
              <Input id="capacidade_nominal" name="capacidade_nominal" type="number" step="any" defaultValue={laudo?.capacidade_nominal ?? ""} />
            </div>
            <div>
              <Label htmlFor="energia_nominal" className="mb-1.5 block">
                Energia nominal (Wh)
              </Label>
              <Input id="energia_nominal" name="energia_nominal" type="number" step="any" defaultValue={laudo?.energia_nominal ?? ""} />
            </div>
            <div>
              <Label htmlFor="tipo_celula" className="mb-1.5 block">
                Tipo de célula
              </Label>
              <Input id="tipo_celula" name="tipo_celula" className="uppercase" placeholder="Ex: 18650" defaultValue={laudo?.tipo_celula ?? ""} />
            </div>
            <div>
              <Label htmlFor="numero_celulas" className="mb-1.5 block">
                Nº de células
              </Label>
              <Input id="numero_celulas" name="numero_celulas" type="number" step="1" defaultValue={laudo?.numero_celulas ?? ""} />
            </div>
          </div>
          <div>
            <Label className="mb-1.5 block">Inspeção visual (marque o que estiver OK)</Label>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {[
                { name: "inspecao_carcaca_integra", label: "Carcaça íntegra", padrao: laudo?.inspecao_carcaca_integra },
                { name: "inspecao_conectores_ok", label: "Conectores", padrao: laudo?.inspecao_conectores_ok },
                { name: "inspecao_sem_estufamento", label: "Sem estufamento", padrao: laudo?.inspecao_sem_estufamento },
                { name: "inspecao_sem_oxidacao", label: "Sem oxidação / umidade", padrao: laudo?.inspecao_sem_oxidacao },
                { name: "inspecao_sem_cheiro_aquecimento", label: "Sem cheiro ou aquecimento", padrao: laudo?.inspecao_sem_cheiro_aquecimento },
              ].map((item) => (
                <label key={item.name} className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Checkbox name={item.name} defaultChecked={item.padrao ?? false} />
                  {item.label}
                </label>
              ))}
            </div>
          </div>
          <div>
            <Label htmlFor="defeito_relatado" className="mb-1.5 block">
              Defeito relatado pelo cliente
            </Label>
            <Textarea
              id="defeito_relatado"
              name="defeito_relatado"
              rows={2}
              className="uppercase"
              defaultValue={laudo?.defeito_relatado ?? equipamentoDefeitoRelatado ?? ""}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="size-4.5 text-primary" />
            Teste de capacidade
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-xs text-muted-foreground">
            Descarga controlada em carga eletrônica, com corrente constante, a partir da bateria com carga completa.
          </p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <Label htmlFor="equipamento_teste" className="mb-1.5 block">
                Equipamento de teste
              </Label>
              <Input id="equipamento_teste" name="equipamento_teste" className="uppercase" defaultValue={laudo?.equipamento_teste ?? ""} />
            </div>
            <div>
              <Label htmlFor="modo_teste" className="mb-1.5 block">
                Modo
              </Label>
              <Input id="modo_teste" name="modo_teste" className="uppercase" defaultValue={laudo?.modo_teste ?? ""} />
            </div>
            <div>
              <Label htmlFor="corrente_descarga" className="mb-1.5 block">
                Corrente de descarga (A)
              </Label>
              <Input id="corrente_descarga" name="corrente_descarga" type="number" step="any" defaultValue={laudo?.corrente_descarga ?? ""} />
            </div>
            <div>
              <Label htmlFor="tensao_corte" className="mb-1.5 block">
                Tensão de corte (V)
              </Label>
              <Input id="tensao_corte" name="tensao_corte" type="number" step="any" defaultValue={laudo?.tensao_corte ?? ""} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <Label htmlFor="tensao_inicial" className="mb-1.5 block">
                Tensão inicial (V)
              </Label>
              <Input id="tensao_inicial" name="tensao_inicial" type="number" step="any" defaultValue={laudo?.tensao_inicial ?? ""} />
            </div>
            <div>
              <Label htmlFor="tensao_final_repouso" className="mb-1.5 block">
                Tensão final, em repouso (V)
              </Label>
              <Input
                id="tensao_final_repouso"
                name="tensao_final_repouso"
                type="number"
                step="any"
                defaultValue={laudo?.tensao_final_repouso ?? ""}
              />
            </div>
            <div>
              <Label htmlFor="resistencia_interna" className="mb-1.5 block">
                Resistência interna (miliohm)
              </Label>
              <Input
                id="resistencia_interna"
                name="resistencia_interna"
                type="number"
                step="any"
                defaultValue={laudo?.resistencia_interna ?? ""}
              />
            </div>
            <div>
              <Label htmlFor="temperatura_ambiente" className="mb-1.5 block">
                Temperatura ambiente (°C)
              </Label>
              <Input
                id="temperatura_ambiente"
                name="temperatura_ambiente"
                type="number"
                step="any"
                defaultValue={laudo?.temperatura_ambiente ?? ""}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <Label htmlFor="capacidade_medida" className="mb-1.5 block">
                Capacidade medida (Ah)
              </Label>
              <Input id="capacidade_medida" name="capacidade_medida" type="number" step="any" defaultValue={laudo?.capacidade_medida ?? ""} />
            </div>
            <div>
              <Label htmlFor="energia_medida" className="mb-1.5 block">
                Energia medida (Wh)
              </Label>
              <Input id="energia_medida" name="energia_medida" type="number" step="any" defaultValue={laudo?.energia_medida ?? ""} />
            </div>
            <div className="col-span-2">
              <Label className="mb-1.5 block">Tempo de teste (h : min : s)</Label>
              <div className="flex items-center gap-2">
                <Input name="tempo_h" type="number" step="1" min={0} className="text-center" defaultValue={tempo.h || ""} placeholder="h" />
                <span className="text-muted-foreground">:</span>
                <Input name="tempo_min" type="number" step="1" min={0} max={59} className="text-center" defaultValue={tempo.m || ""} placeholder="min" />
                <span className="text-muted-foreground">:</span>
                <Input name="tempo_s" type="number" step="1" min={0} max={59} className="text-center" defaultValue={tempo.s || ""} placeholder="s" />
              </div>
            </div>
          </div>
          <div>
            <Label className="mb-1.5 block">O teste foi encerrado por</Label>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {ENCERRADO_POR.map((opcao) => (
                <label key={opcao.valor} className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <input
                    type="radio"
                    name="teste_encerrado_por"
                    value={opcao.valor}
                    checked={teseEncerradoPor === opcao.valor}
                    onChange={() => setTesteEncerradoPor(opcao.valor)}
                    className="size-4 accent-primary"
                  />
                  {opcao.label}
                </label>
              ))}
            </div>
            {teseEncerradoPor === "outro" && (
              <Input
                name="teste_encerrado_por_outro"
                placeholder="Especifique"
                className="mt-2 uppercase"
                defaultValue={laudo?.teste_encerrado_por_outro ?? ""}
              />
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Grid3x3 className="size-4.5 text-primary" />
            Tensão e resistência por grupo
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-xs text-muted-foreground">
            Grupos em série (S). Diferença grande entre grupos indica desbalanceamento ou célula fraca.
          </p>
          <div className="flex flex-col gap-2">
            {grupos.map((grupo, indice) => (
              <div key={indice} className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] items-end gap-2">
                <div>
                  {indice === 0 && <Label className="mb-1.5 block text-xs">Grupo</Label>}
                  <Input
                    value={grupo.grupo}
                    onChange={(e) => atualizarGrupo(indice, "grupo", e.target.value)}
                    className="uppercase"
                  />
                </div>
                <div>
                  {indice === 0 && <Label className="mb-1.5 block text-xs">Cheia (V)</Label>}
                  <Input
                    type="number"
                    step="any"
                    value={grupo.cheia ?? ""}
                    onChange={(e) => atualizarGrupo(indice, "cheia", e.target.value)}
                  />
                </div>
                <div>
                  {indice === 0 && <Label className="mb-1.5 block text-xs">Fim do teste (V)</Label>}
                  <Input
                    type="number"
                    step="any"
                    value={grupo.fim_teste ?? ""}
                    onChange={(e) => atualizarGrupo(indice, "fim_teste", e.target.value)}
                  />
                </div>
                <div>
                  {indice === 0 && <Label className="mb-1.5 block text-xs">Miliohm</Label>}
                  <Input
                    type="number"
                    step="any"
                    value={grupo.miliohm ?? ""}
                    onChange={(e) => atualizarGrupo(indice, "miliohm", e.target.value)}
                  />
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={() => removerGrupo(indice)} aria-label="Remover grupo">
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={adicionarGrupo}>
            <Plus className="size-4" />
            Adicionar grupo
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="size-4.5 text-primary" />
            Diagnóstico e recomendação
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Label htmlFor="o_que_encontramos" className="mb-1.5 block">
              O que encontramos
            </Label>
            <Textarea id="o_que_encontramos" name="o_que_encontramos" rows={3} className="uppercase" defaultValue={laudo?.o_que_encontramos ?? ""} />
          </div>
          <div>
            <Label htmlFor="recomendacao" className="mb-1.5 block">
              Recomendação
            </Label>
            <Textarea id="recomendacao" name="recomendacao" rows={3} className="uppercase" defaultValue={laudo?.recomendacao ?? ""} />
          </div>
          <div>
            <Label className="mb-1.5 block">Conclusão</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CONCLUSOES.map((opcao) => (
                <button
                  key={opcao.valor}
                  type="button"
                  onClick={() => setConclusao(opcao.valor)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-colors",
                    conclusao === opcao.valor ? "border-primary bg-secondary" : "border-border bg-card hover:bg-secondary"
                  )}
                >
                  <p className="text-sm font-semibold text-foreground">{opcao.titulo}</p>
                  <p className="text-xs text-muted-foreground">{opcao.sub}</p>
                </button>
              ))}
            </div>
            <input type="hidden" name="conclusao" value={conclusao} />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Salvando..." : isEdit ? "Salvar alterações" : "Salvar laudo"}
        </Button>
      </div>
    </form>
  );
}
