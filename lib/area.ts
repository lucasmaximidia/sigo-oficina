export type Area = "oficina" | "locacao" | "voltlab" | "pessoal";

// Cookie legível no cliente (não-httpOnly): só guarda uma preferência de UI,
// nunca um dado sensível — a sidebar lê ele direto via document.cookie pra
// decidir qual menu mostrar sem precisar de round-trip ao servidor.
export const AREA_COOKIE = "sigo_area";
export const AREA_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 ano

// Este arquivo é importado pelo middleware (roda em Edge Runtime) — nada de
// ícones/React aqui (ver lib/area-nav.ts pra isso); só tipos e funções puras.
const AREA_HOME: Record<Area, string> = {
  oficina: "/dashboard",
  locacao: "/locacao",
  voltlab: "/dashboard",
  pessoal: "/pessoal",
};

export function areaValida(valor: string | undefined | null): valor is Area {
  return valor === "oficina" || valor === "locacao" || valor === "voltlab" || valor === "pessoal";
}

export function homeDaArea(area: Area): string {
  return AREA_HOME[area];
}

// Decide a área ativa combinando a rota atual com a preferência salva no
// cookie. Locação e Financeiro Pessoal têm prefixo de rota próprio e nunca
// dependem do cookie — assim um link direto pra lá nunca cai na área errada.
// Oficina e VoltLab, por outro lado, REAPROVEITAM as mesmas rotas (mesma
// tela de OS, orçamentos, estoque...), então só o cookie decide qual das
// duas está ativa; sem cookie válido, o padrão é "oficina" (comportamento
// de antes desta função existir).
export function resolverArea(pathname: string, cookieArea: string | undefined | null): Area {
  if (pathname === "/locacao" || pathname.startsWith("/locacao/")) return "locacao";
  if (pathname === "/pessoal" || pathname.startsWith("/pessoal/")) return "pessoal";
  // /voltlab/testes (testador de baterias) só existe na VoltLab — tem rota
  // própria (não é reaproveitada pela Oficina como OS/orçamentos/laudos),
  // então força a área independente do cookie, como Locação e Pessoal.
  if (pathname === "/voltlab" || pathname.startsWith("/voltlab/")) return "voltlab";
  return cookieArea === "voltlab" ? "voltlab" : "oficina";
}
