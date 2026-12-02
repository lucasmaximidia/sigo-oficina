"use client";

import { usePathname } from "next/navigation";
import { AppSidebar } from "./app-sidebar";
import { AreaAppSidebar } from "./area-app-sidebar";
import { LocacaoAppSidebar } from "@/components/locacao/locacao-app-sidebar";
import { resolverArea } from "@/lib/area";

// Escolhe qual sidebar ocupa a coluna esquerda — nunca duas ao mesmo tempo.
// cookieArea vem do servidor (app/(app)/layout.tsx lê o cookie sigo_area);
// combinado com a rota atual, resolverArea decide a área de verdade (ver
// lib/area.ts — Locação e Pessoal têm rota própria e ignoram o cookie).
export function AppShellSidebar({ cookieArea }: { cookieArea?: string }) {
  const pathname = usePathname();
  const area = resolverArea(pathname, cookieArea);

  if (area === "locacao") return <LocacaoAppSidebar />;
  if (area === "voltlab" || area === "pessoal") return <AreaAppSidebar area={area} />;
  return <AppSidebar />;
}
