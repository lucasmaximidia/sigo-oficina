"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Wifi, WifiOff, BatteryWarning, BatteryCharging, Gauge, Cpu } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RegenerarTokenDialog } from "@/components/locacao/regenerar-token-dialog";
import { RenomearCarrinhoDialog } from "@/components/locacao/renomear-carrinho-dialog";
import { ZerarCarrinhoControls } from "@/components/locacao/zerar-carrinho-controls";
import { ApagarHistoricoTesteDialog } from "@/components/locacao/apagar-historico-teste-dialog";
import { ManutencaoCarrinho } from "@/components/locacao/manutencao-carrinho";
import { HistoricoComandosDialog } from "@/components/locacao/historico-comandos-dialog";
import { HistoricoCargasDialog } from "@/components/locacao/historico-cargas-dialog";
import { BateriaCarrinhoDialog } from "@/components/locacao/bateria-carrinho-dialog";
import { CargaCarrinhoDialog } from "@/components/locacao/carga-carrinho-dialog";
import { vincularVeiculoCarrinho } from "@/lib/locacao-dispositivos-actions";
import {
  dispositivoEstaOnline,
  percentualBateria,
  formatarHorimetro,
  redesWifiAtualizadas,
  TIPO_BATERIA_LABEL,
} from "@/lib/locacao-dispositivos-status";
import { formatDateTime, formatHora } from "@/lib/utils";
import type { CarrinhoCarga, LocacaoDispositivo, LocacaoDispositivoComando, LocacaoVeiculo } from "@/types";

export function CarrinhoCard({
  dispositivo,
  veiculo,
  veiculosDisponiveis,
  horasManutencao,
  frotaBateriaMinima,
  frotaBateriaAviso,
  comandos,
  cargas,
  ultimaAtualizacaoRedes,
}: {
  dispositivo: LocacaoDispositivo;
  veiculo: Pick<LocacaoVeiculo, "id" | "marca" | "modelo"> | null;
  veiculosDisponiveis: Pick<LocacaoVeiculo, "id" | "marca" | "modelo">[];
  horasManutencao: number;
  frotaBateriaMinima: number;
  frotaBateriaAviso: number;
  comandos: LocacaoDispositivoComando[];
  cargas: CarrinhoCarga[];
  ultimaAtualizacaoRedes: string | null;
}) {
  const [isPending, startTransition] = useTransition();
  const online = dispositivoEstaOnline(dispositivo.ultima_conexao);
  const bateriaPct = percentualBateria(dispositivo.tensao_bateria, dispositivo.tipo_bateria);
  const bateriaMinimaEmUso = dispositivo.bateria_minima ?? frotaBateriaMinima;
  const bateriaAvisoEmUso = dispositivo.bateria_aviso ?? frotaBateriaAviso;

  function vincular(veiculoId: string) {
    startTransition(async () => {
      try {
        await vincularVeiculoCarrinho(dispositivo.id, veiculoId === "nenhum" ? null : veiculoId);
        toast.success("Veículo atualizado");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao vincular veículo");
      }
    });
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Cpu className="size-4 shrink-0 text-muted-foreground" />
          <CardTitle className="min-w-0 truncate">
            {dispositivo.nome ? dispositivo.nome : `Carrinho #${dispositivo.numero_carrinho}`}
            {dispositivo.nome && (
              <span className="ml-1.5 font-normal text-muted-foreground">#{dispositivo.numero_carrinho}</span>
            )}
          </CardTitle>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {dispositivo.em_uso && online && <Badge variant="info">Em uso</Badge>}
          {dispositivo.carregando && online && (
            <Badge variant="warning" className="gap-1">
              <BatteryCharging className="size-3" />
              Carregando{dispositivo.carregando_desde ? ` desde ${formatHora(dispositivo.carregando_desde)}` : ""}
            </Badge>
          )}
          <Badge variant={online ? "success" : "secondary"} className="gap-1">
            {online ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}
            {online ? "Online" : "Offline"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-0">
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">Veículo</p>
          <Select
            value={veiculo?.id ?? "nenhum"}
            onValueChange={vincular}
            disabled={isPending}
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="locacao-theme">
              <SelectItem value="nenhum">Sem veículo ligado</SelectItem>
              {veiculosDisponiveis.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.marca} {v.modelo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Última conexão</p>
            <p className="font-medium">
              {dispositivo.ultima_conexao ? formatDateTime(dispositivo.ultima_conexao) : "Nunca conectou"}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Horímetro</p>
            <p className="font-medium">{formatarHorimetro(dispositivo.horimetro_minutos)}</p>
          </div>
        </div>

        <ManutencaoCarrinho
          dispositivoId={dispositivo.id}
          horimetroMinutos={dispositivo.horimetro_minutos}
          manutencaoHorimetroMin={dispositivo.manutencao_horimetro_min}
          manutencaoEm={dispositivo.manutencao_em}
          horasManutencao={horasManutencao}
        />

        <div>
          <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              {bateriaPct != null && bateriaPct <= 10 && <BatteryWarning className="size-3.5 text-destructive" />}
              Bateria · {TIPO_BATERIA_LABEL[dispositivo.tipo_bateria]}
            </span>
            <span className="font-medium text-foreground">
              {dispositivo.tensao_bateria != null
                ? `${dispositivo.tensao_bateria.toFixed(1)}V${bateriaPct != null ? ` · ${bateriaPct}%` : ""}`
                : "—"}
            </span>
          </div>
          <Progress
            value={bateriaPct ?? 0}
            indicatorClassName={bateriaPct != null && bateriaPct <= 10 ? "bg-destructive" : undefined}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            mín. {bateriaMinimaEmUso.toFixed(1)} V{" "}
            <span className="text-muted-foreground/70">({dispositivo.bateria_minima != null ? "deste carrinho" : "da frota"})</span>
            {" · "}
            aviso {bateriaAvisoEmUso.toFixed(1)} V{" "}
            <span className="text-muted-foreground/70">({dispositivo.bateria_aviso != null ? "deste carrinho" : "da frota"})</span>
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-lg bg-muted/50 p-2">
            <p className="text-xs text-muted-foreground">15MIN</p>
            <p className="font-semibold">{dispositivo.contador_15min}</p>
          </div>
          <div className="rounded-lg bg-muted/50 p-2">
            <p className="text-xs text-muted-foreground">5MIN</p>
            <p className="font-semibold">{dispositivo.contador_5min}</p>
          </div>
          <div className="rounded-lg bg-muted/50 p-2">
            <p className="text-xs text-muted-foreground">LIVRE</p>
            <p className="font-semibold">{dispositivo.contador_livre}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Gauge className="size-3.5" />
            Firmware {dispositivo.firmware_versao ?? "—"}
          </span>
          <div className="flex items-center gap-1.5">
            {redesWifiAtualizadas(dispositivo.firmware_versao, dispositivo.ultima_conexao, ultimaAtualizacaoRedes) && (
              <Badge variant="success">Redes atualizadas</Badge>
            )}
            {dispositivo.fila_pendente > 0 && (
              <Badge variant="warning">{dispositivo.fila_pendente} pendente(s) de envio</Badge>
            )}
          </div>
        </div>

        <ZerarCarrinhoControls
          dispositivoId={dispositivo.id}
          comando={dispositivo.comando}
          comandoCriadoEm={dispositivo.comando_criado_em}
          comandoExecutadoEm={dispositivo.comando_executado_em}
          comandoUltimo={dispositivo.comando_ultimo}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <RenomearCarrinhoDialog
            dispositivoId={dispositivo.id}
            numeroCarrinho={dispositivo.numero_carrinho}
            nomeAtual={dispositivo.nome}
          />
          <RegenerarTokenDialog dispositivoId={dispositivo.id} numeroCarrinho={dispositivo.numero_carrinho} />
          <BateriaCarrinhoDialog
            dispositivoId={dispositivo.id}
            numeroCarrinho={dispositivo.numero_carrinho}
            tipoBateriaAtual={dispositivo.tipo_bateria}
            bateriaMinimaAtual={dispositivo.bateria_minima}
            bateriaAvisoAtual={dispositivo.bateria_aviso}
            frotaMinima={frotaBateriaMinima}
            frotaAviso={frotaBateriaAviso}
          />
          <CargaCarrinhoDialog
            dispositivoId={dispositivo.id}
            numeroCarrinho={dispositivo.numero_carrinho}
            tipoBateriaAtual={dispositivo.tipo_bateria}
            habilitadaAtual={dispositivo.carga_habilitada}
            telaAtual={dispositivo.carga_tela}
            quedaVAtual={dispositivo.carga_queda_v}
            quedaSAtual={dispositivo.carga_queda_s}
            retomarAtual={dispositivo.carga_retomar}
            cheiaVAtual={dispositivo.carga_cheia_v}
          />
          <HistoricoComandosDialog numeroCarrinho={dispositivo.numero_carrinho} comandos={comandos} />
          <HistoricoCargasDialog numeroCarrinho={dispositivo.numero_carrinho} cargas={cargas} />
          <ApagarHistoricoTesteDialog dispositivoId={dispositivo.id} numeroCarrinho={dispositivo.numero_carrinho} />
        </div>
      </CardContent>
    </Card>
  );
}
