import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "default",
  flat = false,
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "default" | "danger" | "success" | "highlight";
  flat?: boolean;
}) {
  // Sem ícone, card liso com borda — estilo da VoltLab (ver .voltlab-theme em
  // app/globals.css e https://claude.ai/artifact/NHiwsgo57cX1fCvq7V4D3A).
  if (flat) {
    return (
      <div
        className={cn(
          "rounded-xl border p-4 shadow-sm md:p-5",
          tone === "highlight" ? "border-transparent bg-primary" : "border-border bg-card"
        )}
      >
        <p
          className={cn(
            "text-sm font-semibold",
            tone === "highlight" && "text-primary-foreground",
            tone === "danger" && "text-destructive",
            tone === "success" && "text-success",
            tone === "default" && "text-muted-foreground"
          )}
        >
          {label}
        </p>
        <p
          className={cn(
            "mt-2.5 break-words font-display text-2xl font-extrabold md:text-3xl",
            tone === "highlight" && "text-primary-foreground",
            tone === "danger" && "text-destructive",
            tone === "success" && "text-success",
            tone === "default" && "text-foreground"
          )}
        >
          {value}
        </p>
        {hint && (
          <p className={cn("mt-1 text-xs", tone === "highlight" ? "text-primary-foreground/70" : "text-muted-foreground")}>
            {hint}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl p-4 shadow-sm md:p-5",
        tone === "danger" && "bg-gradient-to-br from-destructive/15 to-destructive/5",
        tone === "success" && "bg-gradient-to-br from-success/15 to-success/5",
        tone === "default" && "bg-gradient-to-br from-accent to-accent/40",
        tone === "highlight" && "border-2 border-primary/50 bg-gradient-to-br from-primary/20 to-primary/5"
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute -top-8 -right-8 size-28 rounded-full blur-2xl",
          tone === "danger" && "bg-destructive/20",
          tone === "success" && "bg-success/20",
          tone === "default" && "bg-primary/15",
          tone === "highlight" && "bg-primary/25"
        )}
      />
      <div className="relative flex items-center gap-2.5">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-lg bg-card/80 shadow-sm",
            tone === "danger" && "text-destructive",
            tone === "success" && "text-success",
            tone === "default" && "text-primary",
            tone === "highlight" && "text-primary"
          )}
        >
          <Icon className="size-5" strokeWidth={2} />
        </div>
        <p
          className={cn(
            "text-sm font-medium",
            tone === "danger" && "text-destructive",
            tone === "success" && "text-success",
            tone === "default" && "text-foreground/70",
            tone === "highlight" && "text-primary"
          )}
        >
          {label}
        </p>
      </div>
      <p
        className={cn(
          "relative mt-3 break-words font-display text-2xl font-bold md:text-3xl",
          tone === "danger" && "text-destructive",
          tone === "success" && "text-success",
          tone === "default" && "text-foreground",
          tone === "highlight" && "text-primary"
        )}
      >
        {value}
      </p>
      {hint && <p className="relative mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
