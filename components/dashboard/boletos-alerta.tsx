import Link from "next/link";
import { AlertTriangle, ArrowRight, ReceiptText } from "lucide-react";
import { cn, formatCurrency, formatDate } from "@/lib/utils";

export type BoletoAlerta = {
  id: string;
  descricao: string;
  valor: number;
  vencimento: string;
  parcelaAtual: number | null;
  parcelaTotal: number | null;
  dias: number; // negativo = atrasado
};

function rotulo(dias: number) {
  if (dias < 0) return `Atrasado há ${-dias} ${dias === -1 ? "dia" : "dias"}`;
  if (dias === 0) return "Vence hoje";
  if (dias === 1) return "Vence amanhã";
  return `Vence em ${dias} dias`;
}

// Painel de largura total no meio do dashboard, feito pra chamar atenção logo
// que a página abre. Amarelo forte = vence em até 2 dias; vermelho = atrasado.
export function BoletosAlerta({ boletos, atrasado }: { boletos: BoletoAlerta[]; atrasado: boolean }) {
  if (boletos.length === 0) return null;
  const total = boletos.reduce((t, b) => t + Number(b.valor ?? 0), 0);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border-4 p-5 shadow-xl",
        atrasado
          ? "alerta-boleto-atrasado bg-red-600 text-white shadow-2xl shadow-red-600/60"
          : "alerta-boleto-vencendo bg-yellow-400 text-neutral-950 shadow-2xl shadow-yellow-500/70"
      )}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "relative flex size-12 shrink-0 items-center justify-center rounded-xl",
              atrasado ? "bg-white text-red-600" : "bg-neutral-950 text-yellow-300"
            )}
          >
            <span
              className={cn(
                "absolute inset-0 animate-ping rounded-xl opacity-40",
                atrasado ? "bg-white" : "bg-neutral-950"
              )}
            />
            <AlertTriangle className="relative size-7" strokeWidth={2.5} />
          </div>
          <div>
            <p className="font-display text-2xl font-black uppercase leading-tight tracking-tight">
              {atrasado ? "Boletos atrasados!" : "Atenção: boletos vencendo!"}
            </p>
            <p className={cn("text-sm font-semibold", atrasado ? "text-white/85" : "text-neutral-800")}>
              {boletos.length} {boletos.length === 1 ? "boleto" : "boletos"}
              {atrasado ? " em atraso" : " vencendo em até 2 dias"} · total {formatCurrency(total)}
            </p>
          </div>
        </div>
        <Link
          href="/financeiro"
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold transition-opacity hover:opacity-90",
            atrasado ? "bg-white text-red-700" : "bg-neutral-950 text-yellow-300"
          )}
        >
          Pagar agora
          <ArrowRight className="size-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {boletos.map((b) => (
          <Link
            key={b.id}
            href="/financeiro"
            className={cn(
              "flex items-center gap-3 rounded-xl p-3 transition-colors",
              atrasado ? "bg-red-800 hover:bg-red-900" : "bg-yellow-300 ring-2 ring-neutral-950/80 hover:bg-yellow-200"
            )}
          >
            <div
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full",
                atrasado ? "bg-white text-red-600" : "bg-neutral-950 text-yellow-300"
              )}
            >
              <ReceiptText className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 break-words text-sm font-bold leading-snug">
                {b.descricao}
                {b.parcelaTotal ? ` (${b.parcelaAtual}/${b.parcelaTotal})` : ""}
              </p>
              <p className={cn("text-xs font-medium", atrasado ? "text-white/80" : "text-neutral-700")}>
                {formatDate(b.vencimento)}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <p className="text-base font-black">{formatCurrency(b.valor)}</p>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide",
                  atrasado ? "bg-white text-red-700" : "bg-neutral-950 text-yellow-300"
                )}
              >
                {rotulo(b.dias)}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
