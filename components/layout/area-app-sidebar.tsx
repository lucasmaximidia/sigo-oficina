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
//
// A VoltLab também ganha um tratamento um pouco mais "de marca" que o resto
// (wordmark VOLT+LAB, nav agrupada em GESTÃO/SISTEMA, cartão de usuário no
// rodapé) — vem do mockup aprovado pelo usuário:
// https://claude.ai/artifact/NHiwsgo57cX1fCvq7V4D3A
export function AreaAppSidebar({ area }: { area: Extract<Area, "voltlab" | "pessoal"> }) {
  const pathname = usePathname();
  const info = infoDaArea(area);
  const Icon = info.icon;
  const items = area === "voltlab" ? VOLTLAB_NAV_ITEMS : PESSOAL_NAV_ITEMS;
  const voltlab = area === "voltlab";
  const gestao = voltlab ? items.slice(0, -1) : items;
  const sistema = voltlab ? items.slice(-1) : [];

  function renderItem(item: (typeof items)[number]) {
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
  }

  return (
    <aside
      className={cn(
        "hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[260px] lg:shrink-0 lg:flex-col lg:border-r lg:border-sidebar-border lg:bg-sidebar lg:py-5",
        voltlab && "voltlab-theme"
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

      {voltlab ? (
        <div className="mt-5 flex items-center gap-2.5 px-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Icon className="size-5" strokeWidth={2} />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display text-base font-extrabold tracking-wide text-foreground">
              VOLT<span className="text-primary">LAB</span>
            </span>
            <span className="mt-1 text-[9px] font-semibold tracking-[0.3em] text-muted-foreground">BRASIL</span>
          </div>
        </div>
      ) : (
        <div className="mt-5 flex items-center gap-3 px-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <Icon className="size-5.5" strokeWidth={2} />
          </div>
          <p className="font-display text-base font-bold leading-tight text-foreground">{info.label}</p>
        </div>
      )}

      <nav className="mt-5 flex flex-1 flex-col gap-1 overflow-y-auto px-3">
        {voltlab ? (
          <>
            <p className="px-3 pb-1.5 text-[10px] font-bold tracking-widest text-muted-foreground">GESTÃO</p>
            {gestao.map(renderItem)}
            <p className="mt-4 px-3 pb-1.5 text-[10px] font-bold tracking-widest text-muted-foreground">SISTEMA</p>
            {sistema.map(renderItem)}
          </>
        ) : (
          items.map(renderItem)
        )}
      </nav>

      {voltlab && (
        <div className="mx-3 mt-3 flex items-center gap-2.5 rounded-xl border border-sidebar-border bg-card p-3">
          <div className="flex size-8.5 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground">
            A
          </div>
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-semibold text-foreground">Administrador</span>
            <span className="truncate text-xs text-muted-foreground">VoltLab Brasil</span>
          </div>
        </div>
      )}
    </aside>
  );
}
