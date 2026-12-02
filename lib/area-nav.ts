import type { LucideIcon } from "lucide-react";
import { Wrench, Scooter, BatteryCharging, Home } from "lucide-react";
import { homeDaArea, type Area } from "@/lib/area";

// Dados de exibição das áreas (ícone, rótulo) — separado de lib/area.ts
// porque esse outro arquivo é importado pelo middleware (Edge Runtime) e não
// deve puxar React/lucide-react pro bundle dele.
export interface AreaInfo {
  id: Area;
  label: string;
  descricao: string;
  href: string;
  icon: LucideIcon;
}

export const AREAS: AreaInfo[] = [
  { id: "oficina", label: "Oficina", descricao: "Ordens de serviço, orçamentos, estoque e PDV", href: homeDaArea("oficina"), icon: Wrench },
  {
    id: "locacao",
    label: "Locação",
    descricao: "VoltCity — aluguel de bikes e scooters elétricas",
    href: homeDaArea("locacao"),
    icon: Scooter,
  },
  { id: "voltlab", label: "VoltLab", descricao: "Conserto e teste de bateria de lítio", href: homeDaArea("voltlab"), icon: BatteryCharging },
  {
    id: "pessoal",
    label: "Financeiro Pessoal",
    descricao: "Contas e finanças pessoais, fora do negócio",
    href: homeDaArea("pessoal"),
    icon: Home,
  },
];

export function infoDaArea(area: Area): AreaInfo {
  return AREAS.find((a) => a.id === area) ?? AREAS[0];
}
