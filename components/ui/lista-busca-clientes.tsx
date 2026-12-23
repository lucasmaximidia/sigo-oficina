"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import type { VariantProps } from "class-variance-authority";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge, badgeVariants } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, iniciaisNome, normalizarBusca } from "@/lib/utils";

export interface ItemBuscaCliente {
  id: string;
  nome: string;
  subtitulo?: string | null;
  badge?: { label: string; variant?: VariantProps<typeof badgeVariants>["variant"] } | null;
}

// Filtra no próprio navegador, sem round-trip pro servidor — a cada letra
// digitada, sem esperar Enter. As listas de clientes (oficina/VoltLab e
// locação) são pequenas o bastante (dezenas a poucas centenas) pra já virem
// inteiras do servidor e serem filtradas aqui, muito mais rápido que ida e
// volta de rede a cada tecla.
export function ListaBuscaClientes({
  itens,
  hrefBase,
  selectedId,
  placeholder = "Buscar por nome, telefone ou CPF...",
}: {
  itens: ItemBuscaCliente[];
  hrefBase: string;
  selectedId?: string;
  placeholder?: string;
}) {
  const [busca, setBusca] = useState("");

  const filtrados = useMemo(() => {
    const termo = normalizarBusca(busca.trim());
    if (!termo) return itens;
    return itens.filter(
      (item) =>
        normalizarBusca(item.nome).includes(termo) || (item.subtitulo && normalizarBusca(item.subtitulo).includes(termo))
    );
  }, [itens, busca]);

  return (
    <>
      <div className="border-b border-border p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={placeholder}
            className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm shadow-sm focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
          />
        </div>
      </div>
      <div className="flex max-h-[70vh] flex-col divide-y divide-border overflow-y-auto">
        {filtrados.map((item) => (
          <Link
            key={item.id}
            href={`${hrefBase}?id=${item.id}`}
            className={cn(
              "flex items-center gap-3 p-3.5 transition-colors hover:bg-secondary/60",
              item.id === selectedId && "bg-accent"
            )}
          >
            <Avatar>
              <AvatarFallback>{iniciaisNome(item.nome)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{item.nome}</p>
              {item.subtitulo && <p className="truncate text-xs text-muted-foreground">{item.subtitulo}</p>}
            </div>
            {item.badge && (
              <Badge variant={item.badge.variant} className="shrink-0">
                {item.badge.label}
              </Badge>
            )}
          </Link>
        ))}
        {filtrados.length === 0 && (
          <EmptyState
            icon={<Users className="size-5" />}
            title={itens.length === 0 ? "Nenhum cliente cadastrado ainda" : "Nenhum cliente encontrado"}
          />
        )}
      </div>
    </>
  );
}
