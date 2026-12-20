import { notFound } from "next/navigation";
import Link from "next/link";
import { ExternalLink, Printer } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CurvaDescargaChart, type PontoCurva } from "@/components/voltlab/curva-descarga-chart";
import { BatResField } from "@/components/voltlab/bat-res-field";
import { VincularOsDialog } from "@/components/voltlab/vincular-os-dialog";
import { AlertTriangle } from "lucide-react";
import { DegrausChart } from "@/components/voltlab/degraus-chart";
import {
  formatarConfiguracaoBateria,
  MOTIVO_FIM_LABEL,
  QUIMICA_LABEL,
  RESULTADO_BADGE_VARIANT,
  RESULTADO_LABEL,
  STATUS_TESTE_BADGE_VARIANT,
  STATUS_TESTE_LABEL,
  TIPO_BATERIA_LABEL,
  TIPO_TESTE_LABEL,
} from "@/lib/voltlab-testes";
import { formatDateTime, formatarDuracao } from "@/lib/utils";
import type {
  VoltlabTesteMotivoFim,
  VoltlabTesteQuimica,
  VoltlabTesteResultado,
  VoltlabTesteStatus,
  VoltlabTesteTipoBateria,
  VoltlabTesteTipoTeste,
} from "@/types/database";

export const dynamic = "force-dynamic";

interface TesteDetalhe {
  id: string;
  os_id: string | null;
  laudo_id: string | null;
  laudo_numero: string | null;
  tipo_bateria: VoltlabTesteTipoBateria | null;
  tipo_teste: VoltlabTesteTipoTeste;
  quimica: VoltlabTesteQuimica | null;
  serie: number | null;
  paralelo: number | null;
  cap_nominal_ah: number | null;
  corrente_a: number | null;
  corte_v: number | null;
  limite_min: number | null;
  status: VoltlabTesteStatus;
  motivo_fim: VoltlabTesteMotivoFim | null;
  iniciado_em: string;
  finalizado_em: string | null;
  cap_mah: number | null;
  energia_wh: number | null;
  duracao_s: number | null;
  temp_max_c: number | null;
  tensao_inicial_v: number | null;
  tensao_final_v: number | null;
  corrente_media_a: number | null;
  saude_pct: number | null;
  resultado: VoltlabTesteResultado | null;
  bat_res_mohm: number | null;
  tensao_repouso_v: number | null;
  tensao_recuperacao_v: number | null;
  ir_mohm: number | null;
  queda_max_v: number | null;
  corrente_min_a: number | null;
  corrente_max_a: number | null;
  bms_cortou: boolean;
  bms_corrente_a: number | null;
  degraus: [number, number][] | null;
  pulsos: [number, number][] | null;
  ordens_servico: { numero: number; equipamento_id: string | null; clientes: { nome: string } | null } | null;
  voltlab_laudos: { token_publico: string } | null;
}

interface TesteComparativo {
  id: string;
  iniciado_em: string;
  saude_pct: number | null;
  cap_mah: number | null;
}

export default async function TesteDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: teste } = await supabase
    .from("voltlab_testes")
    .select<string, TesteDetalhe>(
      "id, os_id, laudo_id, laudo_numero, tipo_bateria, tipo_teste, quimica, serie, paralelo, cap_nominal_ah, corrente_a, corte_v, limite_min, status, motivo_fim, iniciado_em, finalizado_em, cap_mah, energia_wh, duracao_s, temp_max_c, tensao_inicial_v, tensao_final_v, corrente_media_a, saude_pct, resultado, bat_res_mohm, tensao_repouso_v, tensao_recuperacao_v, ir_mohm, queda_max_v, corrente_min_a, corrente_max_a, bms_cortou, bms_corrente_a, degraus, pulsos, ordens_servico(numero, equipamento_id, clientes(nome)), voltlab_laudos(token_publico)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!teste) notFound();

  const [{ data: leituras }, { data: comparativoBruto }] = await Promise.all([
    supabase.from("voltlab_testes_leituras").select("t_s, tensao_v, corrente_a").eq("teste_id", id).order("t_s", { ascending: true }),
    teste.ordens_servico?.equipamento_id
      ? supabase
          .from("voltlab_testes")
          .select<string, TesteComparativo & { ordens_servico: { equipamento_id: string | null } | null }>(
            "id, iniciado_em, saude_pct, cap_mah, ordens_servico!inner(equipamento_id)"
          )
          .eq("ordens_servico.equipamento_id", teste.ordens_servico.equipamento_id)
          .eq("status", "concluido")
          .neq("id", id)
          .lt("iniciado_em", teste.iniciado_em)
          .order("iniciado_em", { ascending: false })
          .limit(1)
      : Promise.resolve({ data: null as TesteComparativo[] | null }),
  ]);
  const comparativo = comparativoBruto?.[0] ?? null;

  const configBateria = formatarConfiguracaoBateria(teste.serie, teste.paralelo);
  const avulso = teste.os_id === null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <PageHeader
        title={teste.ordens_servico ? `O.S. #${String(teste.ordens_servico.numero).padStart(4, "0")}` : (teste.laudo_numero ?? "Teste avulso")}
        description={teste.ordens_servico?.clientes?.nome ?? "Teste avulso"}
        actions={
          <>
            {teste.laudo_id &&
              (teste.os_id ? (
                <Button asChild variant="outline">
                  <Link href={`/laudos/${teste.laudo_id}`}>
                    <ExternalLink className="size-4" /> Abrir laudo
                  </Link>
                </Button>
              ) : teste.voltlab_laudos ? (
                <Button asChild variant="outline">
                  {/* Sem target="_blank": em alguns navegadores/apps instalados o clique não
                      abre nova aba (relatado em produção) — navega na mesma aba, igual ao
                      laudo com O.S. acima, que sempre funcionou. */}
                  <Link href={`/laudo/${teste.voltlab_laudos.token_publico}`}>
                    <ExternalLink className="size-4" /> Abrir laudo
                  </Link>
                </Button>
              ) : null)}
            <Button asChild variant="outline">
              <Link href={`/api/voltlab/testes/${teste.id}/etiqueta`} target="_blank">
                <Printer className="size-4" /> Imprimir etiqueta
              </Link>
            </Button>
            {avulso && <VincularOsDialog testeId={teste.id} />}
          </>
        }
      />

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CardTitle>Bateria</CardTitle>
            <Badge variant="outline">{TIPO_TESTE_LABEL[teste.tipo_teste]}</Badge>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={STATUS_TESTE_BADGE_VARIANT[teste.status]}>{STATUS_TESTE_LABEL[teste.status]}</Badge>
            {teste.resultado && <Badge variant={RESULTADO_BADGE_VARIANT[teste.resultado]}>{RESULTADO_LABEL[teste.resultado]}</Badge>}
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-x-4 gap-y-2 pt-0 text-sm sm:grid-cols-3">
          <Campo label="Tipo" valor={teste.tipo_bateria ? TIPO_BATERIA_LABEL[teste.tipo_bateria] : "—"} />
          <Campo label="Química" valor={teste.quimica ? QUIMICA_LABEL[teste.quimica] : "—"} />
          <Campo label="Configuração" valor={configBateria ?? "—"} />
          <Campo label="Capacidade da etiqueta" valor={teste.cap_nominal_ah != null ? `${teste.cap_nominal_ah} Ah` : "—"} />
          {teste.tipo_teste === "capacidade" ? (
            <Campo label="Corrente programada" valor={teste.corrente_a != null ? `${teste.corrente_a} A` : "—"} />
          ) : (
            <Campo
              label="Corrente testada"
              valor={teste.corrente_min_a != null && teste.corrente_max_a != null ? `${teste.corrente_min_a}–${teste.corrente_max_a} A` : "—"}
            />
          )}
          <Campo label="Tensão de corte" valor={teste.corte_v != null ? `${teste.corte_v} V` : "—"} />
        </CardContent>
      </Card>

      {teste.tipo_teste === "dinamico" && teste.bms_cortou && (
        <Card className="border-destructive">
          <CardContent className="flex items-center gap-2.5 py-4">
            <AlertTriangle className="size-5 shrink-0 text-destructive" />
            <p className="text-sm font-medium text-destructive">
              A BMS cortou sob carga{teste.bms_corrente_a != null ? ` em ${teste.bms_corrente_a} A` : ""} — bateria reprovada.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{teste.tipo_teste === "capacidade" ? "Resultado da descarga" : "Resultado do teste dinâmico"}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pt-0">
          {teste.tipo_teste === "capacidade" ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
              <Campo label="Capacidade medida" valor={teste.cap_mah != null ? `${(teste.cap_mah / 1000).toFixed(2)} Ah` : "—"} />
              <Campo label="Saúde" valor={teste.saude_pct != null ? `${teste.saude_pct.toFixed(0)}%` : "—"} />
              <Campo label="Energia" valor={teste.energia_wh != null ? `${teste.energia_wh.toFixed(1)} Wh` : "—"} />
              <Campo label="Tempo de teste" valor={teste.duracao_s != null ? formatarDuracao(teste.duracao_s) : "—"} />
              <Campo label="Temperatura máx." valor={teste.temp_max_c != null ? `${teste.temp_max_c.toFixed(0)}°C` : "—"} />
              <Campo label="Corrente média" valor={teste.corrente_media_a != null ? `${teste.corrente_media_a.toFixed(2)} A` : "—"} />
              <Campo label="Tensão inicial" valor={teste.tensao_inicial_v != null ? `${teste.tensao_inicial_v.toFixed(2)} V` : "—"} />
              <Campo label="Tensão final → recuperação" valor={formatarTensaoFinalRecuperacao(teste.tensao_final_v, teste.tensao_recuperacao_v)} />
              <Campo label="Encerrado por" valor={teste.motivo_fim ? MOTIVO_FIM_LABEL[teste.motivo_fim] : "—"} />
              <Campo label="Início" valor={formatDateTime(teste.iniciado_em)} />
              <Campo label="Fim" valor={teste.finalizado_em ? formatDateTime(teste.finalizado_em) : "—"} />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <CardMetrica label="Resistência interna estimada" valor={teste.ir_mohm != null ? `${teste.ir_mohm} mΩ` : "—"} />
                <CardMetrica label="Queda máx. sob carga" valor={teste.queda_max_v != null ? `${teste.queda_max_v} V` : "—"} />
                <CardMetrica
                  label="Corrente máx. testada"
                  valor={teste.corrente_max_a != null ? `${teste.corrente_max_a} A` : "—"}
                />
                <CardMetrica label="Recuperação" valor={teste.tensao_recuperacao_v != null ? `${teste.tensao_recuperacao_v} V` : "—"} />
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                <Campo label="Tensão de repouso (antes)" valor={teste.tensao_repouso_v != null ? `${teste.tensao_repouso_v.toFixed(2)} V` : "—"} />
                <Campo label="Tempo de teste" valor={teste.duracao_s != null ? formatarDuracao(teste.duracao_s) : "—"} />
                <Campo label="Temperatura máx." valor={teste.temp_max_c != null ? `${teste.temp_max_c.toFixed(0)}°C` : "—"} />
                <Campo label="Encerrado por" valor={teste.motivo_fim ? MOTIVO_FIM_LABEL[teste.motivo_fim] : "—"} />
                <Campo label="Início" valor={formatDateTime(teste.iniciado_em)} />
                <Campo label="Fim" valor={teste.finalizado_em ? formatDateTime(teste.finalizado_em) : "—"} />
              </div>
              <p className="text-xs text-muted-foreground">
                Resistência interna: valor estimado pelo método de degraus de corrente; resolução limitada pela leitura de
                tensão do equipamento (0,1 V).
              </p>
              {teste.degraus && teste.degraus.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <Subtitulo>Degraus (corrente × tensão sob carga)</Subtitulo>
                  <DegrausChart degraus={teste.degraus} />
                </div>
              )}
              {teste.pulsos && teste.pulsos.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <Subtitulo>Pulsos (corrente máxima × mínima)</Subtitulo>
                  <div className="overflow-hidden rounded-lg border border-border">
                    <table className="w-full text-sm">
                      <thead className="bg-secondary/50 text-xs text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 text-left font-medium">Pulso</th>
                          <th className="px-3 py-2 text-left font-medium">Tensão alta (carga)</th>
                          <th className="px-3 py-2 text-left font-medium">Tensão baixa (carga)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {teste.pulsos.map((p, i) => (
                          <tr key={i}>
                            <td className="px-3 py-2">{i + 1}</td>
                            <td className="px-3 py-2">{p[0]} V</td>
                            <td className="px-3 py-2">{p[1]} V</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {teste.tipo_teste === "capacidade" && <BatResField testeId={teste.id} valorInicial={teste.bat_res_mohm} />}

          <CurvaDescargaChart pontos={leituras ?? []} corteV={teste.corte_v} />
        </CardContent>
      </Card>

      {comparativo && (
        <Card>
          <CardHeader>
            <CardTitle>Comparativo com o teste anterior deste equipamento</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 pt-0 text-sm">
            <div className="flex flex-col gap-1 rounded-lg border border-border p-3">
              <span className="text-xs text-muted-foreground">Antes · {formatDateTime(comparativo.iniciado_em)}</span>
              <span className="font-semibold text-foreground">
                {comparativo.saude_pct != null ? `${comparativo.saude_pct.toFixed(0)}%` : "—"}
                {comparativo.cap_mah != null && ` · ${(comparativo.cap_mah / 1000).toFixed(2)} Ah`}
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-lg border border-primary p-3">
              <span className="text-xs text-muted-foreground">Depois · {formatDateTime(teste.iniciado_em)}</span>
              <span className="font-semibold text-foreground">
                {teste.saude_pct != null ? `${teste.saude_pct.toFixed(0)}%` : "—"}
                {teste.cap_mah != null && ` · ${(teste.cap_mah / 1000).toFixed(2)} Ah`}
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Campo({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{valor}</span>
    </div>
  );
}

function CardMetrica({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border p-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold text-foreground">{valor}</span>
    </div>
  );
}

function Subtitulo({ children }: { children: string }) {
  return <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</span>;
}

// Teste de capacidade (COMPLEMENTO v3.1) agora mede a tensão de recuperação
// (5 min em repouso após o corte) além da tensão final (no corte) — mostra
// as duas juntas pra deixar clara a diferença.
function formatarTensaoFinalRecuperacao(tensaoFinal: number | null, tensaoRecuperacao: number | null): string {
  if (tensaoFinal == null && tensaoRecuperacao == null) return "—";
  const final = tensaoFinal != null ? `${tensaoFinal.toFixed(2)} V` : "—";
  if (tensaoRecuperacao == null) return final;
  return `${final} → ${tensaoRecuperacao.toFixed(2)} V`;
}
