import {
  LayoutGrid,
  Wrench,
  ShoppingCart,
  CalendarDays,
  Wallet,
  Boxes,
  Users,
  ShieldCheck,
  Settings,
  FileText,
  Receipt,
  BarChart3,
  FileCheck2,
  BatteryCharging,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

// Cada área tem seu próprio menu — ver lib/area.ts. Oficina e VoltLab
// reaproveitam as MESMAS rotas (mesma tela de OS, orçamentos, estoque...),
// só o cookie de área decide o que está ativo (resolverArea em lib/area.ts);
// Locação e Financeiro Pessoal têm seus próprios arquivos de nav
// (components/locacao/locacao-nav.ts não entra aqui).
export const OFICINA_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/ordens-servico", label: "OS", icon: Wrench },
  { href: "/orcamentos", label: "Orçamentos", icon: FileText },
  { href: "/pdv", label: "PDV", icon: ShoppingCart },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/financeiro", label: "Financeiro", icon: Wallet },
  { href: "/notas-fiscais", label: "Notas Fiscais", icon: Receipt },
  { href: "/estoque", label: "Estoque", icon: Boxes },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/garantias", label: "Garantias", icon: ShieldCheck },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
];

// Subconjunto da Oficina — sem Agenda/Garantias por enquanto (a VoltLab ainda
// não agenda retiradas nem tem módulo de garantias próprio; isso pode crescer
// depois). Notas Fiscais é a mesma tela/dados da Oficina (mesma empresa,
// mesma config de NFS-e, emissão já não é filtrada por unidade). O dashboard
// é o mesmo componente, ainda sem o filtro "simples" combinado (fica pra
// Etapa 2, que separa os dados por unidade).
export const VOLTLAB_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/ordens-servico", label: "OS", icon: Wrench },
  { href: "/orcamentos", label: "Orçamentos", icon: FileText },
  { href: "/laudos", label: "Laudos", icon: FileCheck2 },
  { href: "/voltlab/testes", label: "Testes", icon: BatteryCharging },
  { href: "/pdv", label: "PDV", icon: ShoppingCart },
  { href: "/financeiro", label: "Financeiro", icon: Wallet },
  { href: "/notas-fiscais", label: "Notas Fiscais", icon: Receipt },
  { href: "/estoque", label: "Estoque", icon: Boxes },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
];

export const PESSOAL_NAV_ITEMS: NavItem[] = [
  { href: "/pessoal", label: "Visão geral", icon: Wallet },
  { href: "/pessoal/ano", label: "Resumo anual", icon: BarChart3 },
];
