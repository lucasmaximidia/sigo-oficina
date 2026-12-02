import { cookies } from "next/headers";
import { AREA_COOKIE, type Area } from "@/lib/area";
import { AREAS } from "@/lib/area-nav";
import { escolherArea } from "@/lib/area-actions";
import { Brand } from "@/components/layout/brand";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function EscolherAreaPage() {
  const cookieStore = await cookies();
  const areaAtual = cookieStore.get(AREA_COOKIE)?.value as Area | undefined;

  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-8 overflow-y-auto overscroll-contain bg-background px-4 py-10 pb-[calc(2.5rem_+_env(safe-area-inset-bottom))]">
      <Brand />
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-xl font-semibold text-foreground md:text-2xl">Qual área você quer abrir?</h1>
        <p className="text-sm text-muted-foreground">Dá pra trocar a qualquer momento pelo menu lateral.</p>
      </div>
      <div className="grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
        {AREAS.map((area) => {
          const Icon = area.icon;
          const ativo = area.id === areaAtual;
          return (
            <form key={area.id} action={escolherArea}>
              <input type="hidden" name="area" value={area.id} />
              <button
                type="submit"
                className={cn(
                  "flex w-full flex-col items-start gap-3 rounded-2xl border p-5 text-left transition-colors hover:border-primary hover:bg-secondary",
                  ativo ? "border-primary bg-secondary" : "border-border bg-card"
                )}
              >
                <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <Icon className="size-5.5" strokeWidth={2} />
                </div>
                <div>
                  <p className="font-display text-base font-bold text-foreground">{area.label}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{area.descricao}</p>
                </div>
              </button>
            </form>
          );
        })}
      </div>
    </div>
  );
}
