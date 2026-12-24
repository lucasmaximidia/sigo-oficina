"use client";

import { useMemo, useState } from "react";
import { Wallet, Clock, AlertTriangle, Bike } from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { VeiculosGrid } from "@/components/locacao/veiculos-grid";
import type { AluguelAtivo } from "@/components/locacao/veiculo-card";
import { cn, formatCurrency } from "@/lib/utils";
import type { LocacaoIcone, LocacaoVeiculo } from "@/types";

export interface InfoVeiculo {
  temAluguel: boolean;
  atrasado: boolean;
  pendente: boolean;
}

type Filtro = "todos" | "atrasado" | "pendente" | "alugado" | "disponivel" | "manutencao";

const FILTROS: { value: Filtro; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "atrasado", label: "Em atraso" },
  { value: "pendente", label: "Pagamento pendente" },
  { value: "alugado", label: "Alugados" },
  { value: "disponivel", label: "Disponíveis" },
  { value: "manutencao", label: "Manutenção" },
];

function correspondeAoFiltro(filtro: Filtro, veiculo: LocacaoVeiculo, info: InfoVeiculo | undefined): boolean {
  switch (filtro) {
    case "todos":
      return true;
    case "atrasado":
      return !!info?.atrasado;
    case "pendente":
      return !!info?.pendente;
    case "alugado":
      return !!info?.temAluguel;
    case "disponivel":
      return veiculo.status === "disponivel";
    case "manutencao":
      return veiculo.status === "manutencao";
  }
}

export function LocacaoPainel({
  veiculos,
  infoPorVeiculo,
  alugueisPorVeiculo,
  kmPorVeiculo,
  clientes,
  icones,
  saldoCaixa,
  aReceber,
  emAtraso,
  aluguelAtivosCount,
}: {
  veiculos: LocacaoVeiculo[];
  infoPorVeiculo: Record<string, InfoVeiculo>;
  alugueisPorVeiculo: Record<string, AluguelAtivo>;
  kmPorVeiculo: Record<string, number>;
  clientes: { id: string; nome: string; telefone: string | null }[];
  icones: LocacaoIcone[];
  saldoCaixa: number;
  aReceber: number;
  emAtraso: number;
  aluguelAtivosCount: number;
}) {
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const contagem = useMemo(() => {
    const c: Record<Filtro, number> = {
      todos: veiculos.length,
      atrasado: 0,
      pendente: 0,
      alugado: 0,
      disponivel: 0,
      manutencao: 0,
    };
    for (const v of veiculos) {
      const info = infoPorVeiculo[v.id];
      if (info?.atrasado) c.atrasado += 1;
      if (info?.pendente) c.pendente += 1;
      if (info?.temAluguel) c.alugado += 1;
      if (v.status === "disponivel") c.disponivel += 1;
      if (v.status === "manutencao") c.manutencao += 1;
    }
    return c;
  }, [veiculos, infoPorVeiculo]);

  const veiculosFiltrados = useMemo(
    () => veiculos.filter((v) => correspondeAoFiltro(filtro, v, infoPorVeiculo[v.id])),
    [veiculos, infoPorVeiculo, filtro]
  );

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Wallet} label="Saldo em caixa" value={formatCurrency(saldoCaixa)} tone={saldoCaixa >= 0 ? "success" : "danger"} />
        <button type="button" onClick={() => setFiltro(filtro === "pendente" ? "todos" : "pendente")} className="text-left">
          <StatCard icon={Clock} label="A receber" value={formatCurrency(aReceber)} tone="highlight" />
        </button>
        <button type="button" onClick={() => setFiltro(filtro === "atrasado" ? "todos" : "atrasado")} className="text-left">
          <StatCard icon={AlertTriangle} label="Em atraso" value={emAtraso} tone={emAtraso > 0 ? "danger" : "default"} />
        </button>
        <button type="button" onClick={() => setFiltro(filtro === "alugado" ? "todos" : "alugado")} className="text-left">
          <StatCard icon={Bike} label="Aluguéis ativos" value={aluguelAtivosCount} />
        </button>
      </div>

      <div className="mb-5 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTROS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFiltro(f.value)}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              filtro === f.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            {f.label} ({contagem[f.value]})
          </button>
        ))}
      </div>

      <VeiculosGrid
        veiculos={veiculosFiltrados}
        alugueisPorVeiculo={alugueisPorVeiculo}
        kmPorVeiculo={kmPorVeiculo}
        clientes={clientes}
        icones={icones}
        mensagemVazio={
          veiculos.length === 0 ? "Nenhum veículo cadastrado ainda." : "Nenhum veículo encontrado nesse filtro."
        }
        mostrarBotaoCadastro={veiculos.length === 0}
      />
    </>
  );
}
