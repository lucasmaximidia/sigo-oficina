import { cookies } from "next/headers";
import { ArrowRight, ChevronRight, Lock, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AREA_COOKIE, type Area } from "@/lib/area";
import { AREAS, infoDaArea } from "@/lib/area-nav";
import { escolherArea } from "@/lib/area-actions";
import { logout } from "@/lib/auth-actions";
import { AreaShortcutForm } from "@/components/areas/area-shortcut-form";
import { RefreshButton } from "@/components/areas/refresh-button";
import { formatDate, hojeBR, inicioDiaBR } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Cor de destaque de cada empresa nos cards (faixa no topo + textos) — não dá
// pra usar --primary genérico aqui porque várias marcas aparecem lado a lado
// na mesma tela. Valores em app/globals.css (.areas-theme). Locação usa o
// verde de verdade da marca (VoltCity), não o verde-limão da VoltLab — no
// mockup original os dois apareciam iguais, mas são negócios diferentes.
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

export default async function EscolherAreaPage() {
  const supabase = await createClient();
  const cookieStore = await cookies();
  const areaAtual = cookieStore.get(AREA_COOKIE)?.value as Area | undefined;
  const hojeStr = hojeBR();

  const [
    { count: osOficina },
    { count: orcamentosOficina },
    { count: osVoltlab },
    { count: orcamentosVoltlab },
    { data: veiculos },
    { count: alugueisHoje },
  ] = await Promise.all([
    supabase
      .from("ordens_servico")
      .select("id", { count: "exact", head: true })
      .eq("unidade", "oficina")
      .not("status", "in", "(finalizado,cancelado)"),
    supabase.from("orcamentos").select("id", { count: "exact", head: true }).eq("unidade", "oficina").in("status", ["rascunho", "enviado"]),
    supabase
      .from("ordens_servico")
      .select("id", { count: "exact", head: true })
      .eq("unidade", "voltlab")
      .not("status", "in", "(finalizado,cancelado)"),
    supabase.from("orcamentos").select("id", { count: "exact", head: true }).eq("unidade", "voltlab").in("status", ["rascunho", "enviado"]),
    supabase.from("locacao_veiculos").select("status"),
    supabase.from("locacao_alugueis").select("id", { count: "exact", head: true }).gte("data_retirada", inicioDiaBR(hojeStr)),
  ]);

  const frotaTotal = veiculos?.length ?? 0;
  const frotaDisponivel = (veiculos ?? []).filter((v) => v.status === "disponivel").length;

  const STATS: Record<string, [{ valor: React.ReactNode; rotulo: string }, { valor: React.ReactNode; rotulo: string }]> = {
    oficina: [
      { valor: osOficina ?? 0, rotulo: "OS abertas" },
      { valor: orcamentosOficina ?? 0, rotulo: "Orçamentos pendentes" },
    ],
    voltlab: [
      { valor: osVoltlab ?? 0, rotulo: "Baterias na bancada" },
      { valor: orcamentosVoltlab ?? 0, rotulo: "Orçamentos pendentes" },
    ],
    locacao: [
      { valor: `${frotaDisponivel}/${frotaTotal}`, rotulo: "Frota disponível" },
      { valor: alugueisHoje ?? 0, rotulo: "Aluguéis hoje" },
    ],
  };

  const empresas = AREAS.filter((a) => a.id !== "pessoal");
  const pessoal = AREAS.find((a) => a.id === "pessoal")!;
  const areaContinuar = areaAtual ? infoDaArea(areaAtual) : null;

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
          <span className="hidden text-xs text-muted-foreground sm:inline">{formatDate(hojeStr)}</span>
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

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 py-6 md:px-8 md:py-12 md:gap-7">
        <div>
          <h1 className="font-display text-2xl font-extrabold md:text-3xl">{saudacao()}.</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Escolha onde você vai trabalhar agora. Dá para trocar a qualquer momento pelo menu lateral.
          </p>
        </div>

        {areaContinuar && (
          <AreaShortcutForm action={escolherArea}>
            <input type="hidden" name="area" value={areaContinuar.id} />
            <button
              type="submit"
              className="flex w-full flex-wrap items-center gap-3.5 rounded-2xl border bg-background p-4 text-left md:gap-4 md:p-5"
              style={{ borderColor: ACCENT[areaContinuar.id] ?? "var(--border)" }}
            >
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground md:size-13">
                <areaContinuar.icon className="size-5 md:size-6" strokeWidth={2} />
              </div>
              <div className="flex min-w-60 flex-1 flex-col gap-0.5">
                <span className="text-[11px] font-bold tracking-widest" style={{ color: ACCENT[areaContinuar.id] }}>
                  CONTINUAR DE ONDE PAROU
                </span>
                <span className="text-lg font-bold">{areaContinuar.label}</span>
              </div>
              <span
                className="flex h-11 items-center gap-2 rounded-lg px-4.5 text-sm font-bold"
                style={{ background: ACCENT[areaContinuar.id], color: ACCENT_ICON_FG[areaContinuar.id] }}
              >
                Entrar
                <ArrowRight className="size-4" strokeWidth={2.5} />
              </span>
            </button>
          </AreaShortcutForm>
        )}

        <section className="flex flex-col gap-3.5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xs font-bold tracking-widest text-muted-foreground">EMPRESAS</h2>
            <span className="hidden text-[11px] text-muted-foreground/70 sm:inline">Atalho: teclas 1, 2 e 3</span>
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {empresas.map((area, i) => {
              const accent = ACCENT[area.id];
              const [stat1, stat2] = STATS[area.id];
              const Icon = area.icon;
              return (
                <AreaShortcutForm key={area.id} action={escolherArea} shortcutKey={String(i + 1)}>
                  <input type="hidden" name="area" value={area.id} />
                  <button type="submit" className="flex w-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-left">
                    <div className="h-1.5" style={{ background: accent }} />
                    <div className="flex flex-1 flex-col gap-3.5 p-4 md:gap-4 md:p-5">
                      <div className="flex items-center justify-between">
                        <div className="flex size-11 items-center justify-center rounded-xl" style={{ background: accent }}>
                          <Icon className="size-5.5" strokeWidth={2} style={{ color: ACCENT_ICON_FG[area.id] }} />
                        </div>
                        <span className="hidden rounded-md border border-border px-1.5 py-0.5 text-[11px] font-bold text-muted-foreground sm:inline-block">
                          {i + 1}
                        </span>
                        <ChevronRight className="size-5 text-muted-foreground/70 sm:hidden" strokeWidth={2} />
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] font-bold tracking-widest" style={{ color: accent }}>
                          {area.label.toUpperCase()}
                        </span>
                        <span className="font-display text-lg font-extrabold">{area.label}</span>
                        <span className="text-xs leading-relaxed text-muted-foreground">{area.descricao}</span>
                      </div>
                      <div className="mt-auto grid grid-cols-2 gap-2.5">
                        {[stat1, stat2].map((s) => (
                          <div key={s.rotulo} className="rounded-lg bg-background p-2.5">
                            <p className="text-lg font-extrabold leading-none">{s.valor}</p>
                            <p className="mt-1 text-[11px] text-muted-foreground">{s.rotulo}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </button>
                </AreaShortcutForm>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-3.5">
          <h2 className="text-xs font-bold tracking-widest text-muted-foreground">PESSOAL</h2>
          <AreaShortcutForm action={escolherArea} shortcutKey="4">
            <input type="hidden" name="area" value={pessoal.id} />
            <button
              type="submit"
              className="flex w-full flex-wrap items-center gap-4 rounded-2xl border border-dashed border-border bg-background p-4.5 text-left"
            >
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                <pessoal.icon className="size-5.5" strokeWidth={2} />
              </div>
              <div className="flex min-w-60 flex-1 flex-col gap-0.5">
                <span className="text-base font-bold">{pessoal.label}</span>
                <span className="text-xs text-muted-foreground">{pessoal.descricao}</span>
              </div>
              <span className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">
                <Lock className="size-3" strokeWidth={2.5} />
                Só você vê
              </span>
              <span className="hidden rounded-md border border-border px-1.5 py-0.5 text-[11px] font-bold text-muted-foreground sm:inline-block">
                4
              </span>
              <ChevronRight className="size-5 text-muted-foreground/70 sm:hidden" strokeWidth={2} />
            </button>
          </AreaShortcutForm>
        </section>
      </main>

      <footer className="px-5 pb-[calc(2rem_+_env(safe-area-inset-bottom))] pt-2 text-center text-[11px] text-muted-foreground/70">
        SIGO · Casa dos Reparos · VOLTLAB BRASIL · VoltCity
      </footer>
    </div>
  );
}
