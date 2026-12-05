"use client";

import { RefreshCw } from "lucide-react";

// Recarga completa da página (não só um refresh do Next) — o PWA instalado
// às vezes mantém a versão antiga do app em memória sem buscar a mais
// recente sozinho.
export function RefreshButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      aria-label="Atualizar"
      className="flex size-9.5 shrink-0 items-center justify-center rounded-lg border border-border text-secondary-foreground hover:bg-secondary"
    >
      <RefreshCw className="size-3.5" strokeWidth={2} />
    </button>
  );
}
