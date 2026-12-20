"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Wifi, WifiOff, Pause, Play, Battery, Clock, Zap, Gauge, Cpu, Signal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/dashboard/stat-card";
import { CurvaDescargaChart, type PontoCurva } from "@/components/voltlab/curva-descarga-chart";
import { createClient } from "@/lib/supabase/client";
import { enviarComandoTestador } from "@/lib/voltlab-testes-actions";
import { formatarConfiguracaoBateria, TIPO_BATERIA_LABEL, TIPO_TESTE_LABEL } from "@/lib/voltlab-testes";
import { formatarDuracao } from "@/lib/utils";
import type {
  VoltlabTestadorStatus,
  VoltlabTestadorComando,
  VoltlabTesteStatus,
  VoltlabTesteTipoBateria,
  VoltlabTesteTipoTeste,
  VoltlabTesteQuimica,
} from "@/types";

export interface TesteAoVivoData {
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
  status: VoltlabTesteStatus;
  iniciado_em: string;
  ordens_servico: { numero: number; clientes: { nome: string } | null } | null;
}

const OFFLINE_APOS_MS = 45_000;

export function TesteAoVivo({
  testadorId,
  statusInicial,
  testeInicial,
  leiturasIniciais,
  comandoPendenteInicial,
}: {
  testadorId: string;
  statusInicial: VoltlabTestadorStatus | null;
  testeInicial: TesteAoVivoData | null;
  leiturasIniciais: PontoCurva[];
  comandoPendenteInicial: VoltlabTestadorComando | null;
}) {
  const [status, setStatus] = useState(statusInicial);
  const [teste, setTeste] = useState(testeInicial);
  const [leituras, setLeituras] = useState(leiturasIniciais);
  const [comandoPendente, setComandoPendente] = useState(comandoPendenteInicial);
  const [agora, setAgora] = useState(() => Date.now());
  const [enviando, setEnviando] = useState(false);

  // Relógio só pra decidir online/offline (online_em > 45s atrás) — não
  // depende de nenhum evento do servidor pra "envelhecer" sozinho na tela.
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 2000);
    return () => clearInterval(id);
  }, []);

  // Status do testador (bancada) — atualizado a cada heartbeat (~4s).
  useEffect(() => {
    const supabase = createClient();
    const canal = supabase
      .channel(`voltlab-testador-status-${testadorId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "voltlab_testador_status", filter: `testador=eq.${testadorId}` },
        (payload) => setStatus(payload.new as VoltlabTestadorStatus)
      )
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testadorId]);

  // Quando o teste em andamento muda (começou um novo, ou acabou o atual),
  // busca os dados completos do novo e troca as inscrições de leituras. Não
  // precisa "limpar" teste/leituras/comandoPendente quando testeIdAtual vira
  // null — as variáveis derivadas abaixo (testeAtivo etc.) já ignoram o
  // estado antigo nesse caso, então não há nada pra sincronizar.
  const testeIdAtual = status?.teste_id ?? null;
  useEffect(() => {
    if (!testeIdAtual || teste?.id === testeIdAtual) return;

    let cancelado = false;
    const supabase = createClient();
    (async () => {
      const [{ data: novoTeste }, { data: novasLeituras }, { data: comando }] = await Promise.all([
        supabase
          .from("voltlab_testes")
          .select("id, os_id, laudo_id, laudo_numero, tipo_bateria, tipo_teste, quimica, serie, paralelo, cap_nominal_ah, corrente_a, corte_v, status, iniciado_em, ordens_servico(numero, clientes(nome))")
          .eq("id", testeIdAtual)
          .single(),
        supabase.from("voltlab_testes_leituras").select("t_s, tensao_v, corrente_a").eq("teste_id", testeIdAtual).order("t_s", { ascending: true }),
        supabase
          .from("voltlab_testador_comandos")
          .select("*")
          .eq("teste_id", testeIdAtual)
          .eq("status", "pendente")
          .order("criado_em", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (cancelado) return;
      setTeste((novoTeste as unknown as TesteAoVivoData) ?? null);
      setLeituras(novasLeituras ?? []);
      setComandoPendente(comando ?? null);
    })();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testeIdAtual]);

  const testeAtivo = testeIdAtual ? teste : null;
  const leiturasAtivas = testeIdAtual ? leituras : [];
  const comandoAtivo = testeIdAtual ? comandoPendente : null;

  // Leituras ao vivo + mudanças de status do teste (pausado/concluído) +
  // confirmação do comando pendente — tudo filtrado pelo teste atual.
  useEffect(() => {
    if (!testeAtivo?.id) return;
    const testeId = testeAtivo.id;
    const supabase = createClient();
    const canal = supabase
      .channel(`voltlab-teste-${testeId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "voltlab_testes_leituras", filter: `teste_id=eq.${testeId}` }, (payload) => {
        const ponto = payload.new as PontoCurva & { t_s: number };
        setLeituras((atual) =>
          atual.some((p) => p.t_s === ponto.t_s)
            ? atual
            : [...atual, { t_s: ponto.t_s, tensao_v: ponto.tensao_v, corrente_a: ponto.corrente_a }].sort((a, b) => a.t_s - b.t_s)
        );
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "voltlab_testes", filter: `id=eq.${testeId}` }, (payload) => {
        const novo = payload.new as { status: VoltlabTesteStatus };
        setTeste((atual) => (atual ? { ...atual, status: novo.status } : atual));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "voltlab_testador_comandos", filter: `teste_id=eq.${testeId}` }, (payload) => {
        const comando = payload.new as VoltlabTestadorComando;
        if (comando.status !== "pendente") {
          setComandoPendente(null);
          toast[comando.status === "executado" ? "success" : "error"](
            comando.status === "executado" ? "Comando executado pela bancada" : "A bancada não conseguiu executar o comando"
          );
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testeAtivo?.id]);

  const online = status?.online_em ? agora - new Date(status.online_em).getTime() < OFFLINE_APOS_MS : false;

  const configBateria = testeAtivo ? formatarConfiguracaoBateria(testeAtivo.serie, testeAtivo.paralelo) : null;
  const ultimaLeitura = leiturasAtivas.length > 0 ? leiturasAtivas[leiturasAtivas.length - 1] : null;
  const tempoDecorridoS = ultimaLeitura
    ? ultimaLeitura.t_s
    : testeAtivo
      ? Math.max(0, Math.floor((agora - new Date(testeAtivo.iniciado_em).getTime()) / 1000))
      : 0;

  async function enviarComando(tipo: "pausar" | "continuar") {
    if (!testeAtivo) return;
    setEnviando(true);
    try {
      const comando = await enviarComandoTestador(testeAtivo.id, tipo);
      setComandoPendente(comando);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao enviar comando");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          icon={online ? Wifi : WifiOff}
          label={testadorId}
          value={online ? "Online" : "Offline"}
          tone={online ? "success" : "danger"}
        />
        <StatCard icon={Cpu} label="Firmware" value={status?.firmware ?? "—"} />
        <StatCard icon={Signal} label="Sinal Wi-Fi" value={status?.rssi != null ? `${status.rssi} dBm` : "—"} />
        <StatCard
          icon={Battery}
          label="Estado"
          value={status?.estado ? (status.estado === "livre" ? "Livre" : status.estado === "em_teste" ? "Em teste" : "Pausado") : "—"}
        />
      </div>

      {!testeAtivo ? (
        <Card>
          <EmptyState
            icon={<Battery className="size-5" />}
            title="Nenhum teste em andamento"
            description="Inicie um teste direto na bancada."
          />
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CardTitle>
                {testeAtivo.ordens_servico ? `O.S. #${String(testeAtivo.ordens_servico.numero).padStart(4, "0")}` : (testeAtivo.laudo_numero ?? "Teste avulso")}
              </CardTitle>
              <Badge variant="outline">{TIPO_TESTE_LABEL[testeAtivo.tipo_teste]}</Badge>
            </div>
            <div className="flex items-center gap-2">
              {testeAtivo.status === "em_andamento" && (
                <Button size="sm" variant="outline" disabled={enviando || comandoAtivo !== null} onClick={() => enviarComando("pausar")}>
                  <Pause className="size-4" /> {comandoAtivo?.tipo === "pausar" ? "Enviando..." : "Pausar"}
                </Button>
              )}
              {testeAtivo.status === "pausado" && (
                <Button size="sm" disabled={enviando || comandoAtivo !== null} onClick={() => enviarComando("continuar")}>
                  <Play className="size-4" /> {comandoAtivo?.tipo === "continuar" ? "Enviando..." : "Continuar"}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 pt-0">
            <p className="text-sm text-muted-foreground">
              {testeAtivo.ordens_servico?.clientes?.nome ?? "Teste avulso"}
              {testeAtivo.tipo_bateria && ` · ${TIPO_BATERIA_LABEL[testeAtivo.tipo_bateria]}`}
              {configBateria && ` · ${configBateria}`}
              {testeAtivo.cap_nominal_ah != null && ` · ${testeAtivo.cap_nominal_ah} Ah`}
            </p>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metrica icon={Zap} label="Tensão" valor={ultimaLeitura?.tensao_v != null ? `${ultimaLeitura.tensao_v.toFixed(2)} V` : "—"} />
              <Metrica
                icon={Gauge}
                label="Corrente"
                valor={
                  testeAtivo.tipo_teste === "dinamico" || testeAtivo.tipo_teste === "rapido"
                    ? ultimaLeitura?.corrente_a != null
                      ? `${ultimaLeitura.corrente_a.toFixed(2)} A`
                      : "—"
                    : testeAtivo.corrente_a != null
                      ? `${testeAtivo.corrente_a.toFixed(2)} A`
                      : "—"
                }
              />
              <Metrica icon={Clock} label="Tempo" valor={formatarDuracao(tempoDecorridoS)} />
              <Metrica icon={Battery} label="Estado" valor={testeAtivo.status === "pausado" ? "Pausado" : "Descarregando"} />
            </div>

            <CurvaDescargaChart pontos={leiturasAtivas} corteV={testeAtivo.corte_v} />

            {testeAtivo.laudo_id && (
              <Link href={`/voltlab/testes/${testeAtivo.id}`} className="text-xs font-medium text-primary hover:underline">
                Ver detalhe do teste →
              </Link>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Metrica({ icon: Icon, label, valor }: { icon: typeof Zap; label: string; valor: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border p-3">
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </span>
      <span className="text-sm font-semibold text-foreground">{valor}</span>
    </div>
  );
}
