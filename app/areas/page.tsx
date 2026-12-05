import { ChevronRight, Lock, LogOut } from "lucide-react";
import { AREAS } from "@/lib/area-nav";
import { escolherArea } from "@/lib/area-actions";
import { logout } from "@/lib/auth-actions";
import { AreaShortcutForm } from "@/components/areas/area-shortcut-form";
import { RefreshButton } from "@/components/areas/refresh-button";
import { Card } from "@/components/ui/card";
import { formatDate, hojeBR } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Cor de destaque de cada empresa na lista (ícone) — não dá pra usar
// --primary genérico aqui porque várias marcas aparecem lado a lado na mesma
// tela. Valores em app/globals.css (.areas-theme). Locação usa o verde de
// verdade da marca (VoltCity), não o verde-limão da VoltLab.
const ACCENT: Record<string, string> = {
  oficina: "var(--areas-oficina)",
  voltlab: "var(--areas-voltlab)",
  locacao: "var(--areas-locacao)",
};
const ACCENT_ICON_FG: Record<string, string> = {
  oficina: "#ffffff",
  voltlab: "#0e1316",
  locacao: "#06240f",
};

function saudacao() {
  const hora = Number(
    new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date())
  );
  if (hora < 12) return "Bom dia";
  if (hora < 18) return "Boa tarde";
  return "Boa noite";
}

export default function EscolherAreaPage() {
  const empresas = AREAS.filter((a) => a.id !== "pessoal");
  const pessoal = AREAS.find((a) => a.id === "pessoal")!;

  return (
    <div className="areas-theme h-dvh overflow-y-auto overscroll-contain bg-background text-foreground">
      <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 md:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-foreground text-sm font-extrabold text-background">
            S
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-wide">SIGO</p>
            <p className="text-[11px] text-muted-foreground">Sistema de gestão</p>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden text-xs text-muted-foreground sm:inline">{formatDate(hojeBR())}</span>
          <div className="flex h-9.5 items-center gap-2.5 rounded-full border border-border pl-3.5 pr-1.5 text-xs max-sm:border-0 max-sm:pl-0 max-sm:pr-0">
            <span className="hidden font-semibold sm:inline">Administrador</span>
            <div className="flex size-7 items-center justify-center rounded-full bg-secondary text-[11px] font-bold">A</div>
          </div>
          <RefreshButton />
          <form action={logout}>
            <button
              type="submit"
              aria-label="Sair"
              className="flex h-9.5 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-secondary-foreground hover:bg-secondary sm:px-3.5"
            >
              <LogOut className="size-3.5 sm:hidden" strokeWidth={2} />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 py-6 md:px-8 md:py-10">
        <div>
          <h1 className="font-display text-2xl font-extrabold md:text-3xl">{saudacao()}.</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Escolha onde você vai trabalhar agora.</p>
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-bold tracking-widest text-muted-foreground">EMPRESAS</h2>
          <Card className="p-0">
            <div className="flex flex-col divide-y divide-border">
              {empresas.map((area) => {
                const accent = ACCENT[area.id];
                const Icon = area.icon;
                return (
                  <AreaShortcutForm key={area.id} action={escolherArea}>
                    <input type="hidden" name="area" value={area.id} />
                    <button type="submit" className="flex w-full items-center gap-3.5 p-4 text-left hover:bg-secondary/50">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl" style={{ background: accent }}>
                        <Icon className="size-5.5" strokeWidth={2} style={{ color: ACCENT_ICON_FG[area.id] }} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-base font-extrabold">{area.label}</p>
                        <p className="truncate text-xs text-muted-foreground">{area.descricao}</p>
                      </div>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground/70" strokeWidth={2} />
                    </button>
                  </AreaShortcutForm>
                );
              })}
            </div>
          </Card>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-bold tracking-widest text-muted-foreground">PESSOAL</h2>
          <Card className="p-0">
            <AreaShortcutForm action={escolherArea}>
              <input type="hidden" name="area" value={pessoal.id} />
              <button type="submit" className="flex w-full items-center gap-3.5 p-4 text-left hover:bg-secondary/50">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  <pessoal.icon className="size-5.5" strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold">{pessoal.label}</p>
                  <p className="truncate text-xs text-muted-foreground">{pessoal.descricao}</p>
                </div>
                <Lock className="size-4 shrink-0 text-muted-foreground/70" strokeWidth={2} />
                <ChevronRight className="size-5 shrink-0 text-muted-foreground/70" strokeWidth={2} />
              </button>
            </AreaShortcutForm>
          </Card>
        </section>
      </main>

      <footer className="px-5 pb-[calc(2rem_+_env(safe-area-inset-bottom))] pt-2 text-center text-[11px] text-muted-foreground/70">
        SIGO · Casa dos Reparos · VOLTLAB BRASIL · VoltCity
      </footer>
    </div>
  );
}
