"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import type { Area } from "@/lib/area";
import { infoDaArea } from "@/lib/area-nav";
import { VOLTLAB_NAV_ITEMS, PESSOAL_NAV_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";

// Sidebar genérica das áreas sem navegação própria (VoltLab e Financeiro
// Pessoal) — Oficina usa AppSidebar (tem o atalho de Nova OS e o recolher) e
// Locação usa LocacaoAppSidebar (histórico, mais itens). Só a VoltLab troca
// a paleta (voltlab-theme); Financeiro Pessoal fica no tema padrão, é só
// outra seção dentro da mesma identidade visual do dono.
export function AreaAppSidebar({ area }: { area: Extract<Area, "voltlab" | "pessoal"> }) {
  const pathname = usePathname();
  const info = infoDaArea(area);
  const Icon = info.icon;
  const items = area === "voltlab" ? VOLTLAB_NAV_ITEMS : PESSOAL_NAV_ITEMS;

  return (
    <aside
      className={cn(
        "hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[260px] lg:shrink-0 lg:flex-col lg:border-r lg:border-sidebar-border lg:bg-sidebar lg:py-5",
        area === "voltlab" && "voltlab-theme"
      )}
    >
      <div className="px-3">
        <Link
          href="/areas"
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <ArrowLeftRight className="size-4" />
          Trocar de área
        </Link>
      </div>

      <div className="mt-5 flex items-center gap-3 px-4">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
          <Icon className="size-5.5" strokeWidth={2} />
        </div>
        <p className="font-display text-base font-bold leading-tight text-foreground">{info.label}</p>
      </div>

      <nav className="mt-5 flex flex-1 flex-col gap-1 overflow-y-auto px-3">
        {items.map((item) => {
          const ativo = pathname === item.href || pathname.startsWith(item.href + "/");
          const ItemIcon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                ativo
                  ? "bg-sidebar-active text-sidebar-active-foreground"
                  : "text-sidebar-foreground/80 hover:bg-secondary hover:text-sidebar-foreground"
              )}
            >
              <ItemIcon className="size-5 shrink-0" strokeWidth={2} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
