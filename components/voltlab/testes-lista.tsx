"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BatteryCharging } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TableHead, TableCell } from "@/components/ui/table";
import { ResponsiveList } from "@/components/ui/responsive-list";
import { EmptyState } from "@/components/ui/empty-state";
import { OsTableRow } from "@/components/os/os-table-row";
import {
  RESULTADO_BADGE_VARIANT,
  RESULTADO_LABEL,
  STATUS_TESTE_BADGE_VARIANT,
  STATUS_TESTE_LABEL,
  TIPO_BATERIA_LABEL,
  TIPO_TESTE_LABEL,
} from "@/lib/voltlab-testes";
import { formatDateTime } from "@/lib/utils";
import type { VoltlabTesteResultado, VoltlabTesteStatus, VoltlabTesteTipoBateria, VoltlabTesteTipoTeste } from "@/types/database";

export interface TesteListaItem {
  id: string;
  laudo_numero: string | null;
  tipo_bateria: VoltlabTesteTipoBateria | null;
  tipo_teste: VoltlabTesteTipoTeste;
  status: VoltlabTesteStatus;
  resultado: VoltlabTesteResultado | null;
  iniciado_em: string;
  cap_mah: number | null;
  saude_pct: number | null;
  ordens_servico: { numero: number; clientes: { nome: string } | null } | null;
}

export function TestesLista({ testes }: { testes: TesteListaItem[] }) {
  const [busca, setBusca] = useState("");
  const [bateriaFiltro, setBateriaFiltro] = useState("todos");
  const [tipoTesteFiltro, setTipoTesteFiltro] = useState("todos");
  const [resultadoFiltro, setResultadoFiltro] = useState("todos");

  const filtrados = useMemo(() => {
    const buscaLower = busca.trim().toLowerCase();
    return testes.filter((t) => {
      if (bateriaFiltro !== "todos" && t.tipo_bateria !== bateriaFiltro) return false;
      if (tipoTesteFiltro !== "todos" && t.tipo_teste !== tipoTesteFiltro) return false;
      if (resultadoFiltro !== "todos" && t.resultado !== resultadoFiltro) return false;
      if (!buscaLower) return true;
      const cliente = t.ordens_servico?.clientes?.nome?.toLowerCase() ?? "";
      const numeroOs = t.ordens_servico ? `os ${t.ordens_servico.numero}` : "";
      const numeroLaudo = t.laudo_numero?.toLowerCase() ?? "";
      return cliente.includes(buscaLower) || numeroOs.includes(buscaLower) || numeroLaudo.includes(buscaLower);
    });
  }, [testes, busca, bateriaFiltro, tipoTesteFiltro, resultadoFiltro]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input placeholder="Buscar por cliente, O.S. ou laudo..." value={busca} onChange={(e) => setBusca(e.target.value)} className="w-auto min-w-52" />
        <Select value={tipoTesteFiltro} onValueChange={setTipoTesteFiltro}>
          <SelectTrigger className="w-auto min-w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="voltlab-theme">
            <SelectItem value="todos">Todos os testes</SelectItem>
            {Object.entries(TIPO_TESTE_LABEL).map(([valor, label]) => (
              <SelectItem key={valor} value={valor}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={bateriaFiltro} onValueChange={setBateriaFiltro}>
          <SelectTrigger className="w-auto min-w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="voltlab-theme">
            <SelectItem value="todos">Todas as baterias</SelectItem>
            {Object.entries(TIPO_BATERIA_LABEL).map(([valor, label]) => (
              <SelectItem key={valor} value={valor}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={resultadoFiltro} onValueChange={setResultadoFiltro}>
          <SelectTrigger className="w-auto min-w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="voltlab-theme">
            <SelectItem value="todos">Todos os resultados</SelectItem>
            {Object.entries(RESULTADO_LABEL).map(([valor, label]) => (
              <SelectItem key={valor} value={valor}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-hidden p-0">
        <ResponsiveList
          items={filtrados}
          colSpan={7}
          empty={<EmptyState icon={<BatteryCharging className="size-5" />} title="Nenhum teste encontrado" />}
          header={
            <>
              <TableHead>Laudo</TableHead>
              <TableHead>Cliente / O.S.</TableHead>
              <TableHead>Teste</TableHead>
              <TableHead>Bateria</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Resultado</TableHead>
              <TableHead>Data</TableHead>
            </>
          }
          renderRow={(t) => (
            <OsTableRow key={t.id} href={`/voltlab/testes/${t.id}`}>
              <TableCell className="font-semibold text-primary">{t.laudo_numero ?? "—"}</TableCell>
              <TableCell>
                {t.ordens_servico ? (
                  <>
                    <p className="font-medium text-foreground">{t.ordens_servico.clientes?.nome ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">O.S. #{String(t.ordens_servico.numero).padStart(4, "0")}</p>
                  </>
                ) : (
                  <p className="text-muted-foreground">Avulso</p>
                )}
              </TableCell>
              <TableCell>{TIPO_TESTE_LABEL[t.tipo_teste]}</TableCell>
              <TableCell>{t.tipo_bateria ? TIPO_BATERIA_LABEL[t.tipo_bateria] : "—"}</TableCell>
              <TableCell>
                <Badge variant={STATUS_TESTE_BADGE_VARIANT[t.status]}>{STATUS_TESTE_LABEL[t.status]}</Badge>
              </TableCell>
              <TableCell>
                {t.resultado ? (
                  <Badge variant={RESULTADO_BADGE_VARIANT[t.resultado]}>{RESULTADO_LABEL[t.resultado]}</Badge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">{formatDateTime(t.iniciado_em)}</TableCell>
            </OsTableRow>
          )}
          renderCard={(t) => (
            <Link key={t.id} href={`/voltlab/testes/${t.id}`} className="flex flex-col gap-1.5 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-primary">{t.laudo_numero ?? "—"}</span>
                <Badge variant={STATUS_TESTE_BADGE_VARIANT[t.status]}>{STATUS_TESTE_LABEL[t.status]}</Badge>
              </div>
              <p className="text-foreground">
                {t.ordens_servico ? `${t.ordens_servico.clientes?.nome ?? "—"} · O.S. #${String(t.ordens_servico.numero).padStart(4, "0")}` : "Avulso"}
              </p>
              <p className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {TIPO_TESTE_LABEL[t.tipo_teste]}
                  {t.tipo_bateria ? ` · ${TIPO_BATERIA_LABEL[t.tipo_bateria]}` : ""} · {formatDateTime(t.iniciado_em)}
                </span>
                {t.resultado && <Badge variant={RESULTADO_BADGE_VARIANT[t.resultado]}>{RESULTADO_LABEL[t.resultado]}</Badge>}
              </p>
            </Link>
          )}
        />
      </Card>
    </div>
  );
}
