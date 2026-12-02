"use client";

import { usePathname } from "next/navigation";
import { resolverArea } from "@/lib/area";
import { cn } from "@/lib/utils";

// Aplica o tema escuro fixo da VoltLab (ver .voltlab-theme em globals.css) na
// página inteira, não só na sidebar — antes só o AppShellSidebar/AppTopbar
// trocavam a paleta, então o fundo e os cards do conteúdo principal ficavam
// com a cor da Oficina mesmo navegando na VoltLab. Precisa do pathname (não
// só do cookie) pela mesma razão do resolverArea: Locação e Pessoal têm rota
// própria e não devem herdar o tema da VoltLab só porque o cookie ainda diz
// "voltlab" de uma navegação anterior.
export function AreaThemeScope({
  cookieArea,
  className,
  children,
}: {
  cookieArea?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const area = resolverArea(pathname, cookieArea);

  return <div className={cn(className, area === "voltlab" && "voltlab-theme")}>{children}</div>;
}
