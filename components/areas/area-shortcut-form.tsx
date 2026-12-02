"use client";

import { useEffect, useRef } from "react";

// Permite escolher a área pelo teclado (1, 2, 3...) sem sair do zero em cada
// card — o número já aparece como selo visual no card, isso só liga o
// atalho de verdade. Ignora quando o foco está num campo de texto.
export function AreaShortcutForm({
  action,
  shortcutKey,
  className,
  children,
}: {
  action: (formData: FormData) => void;
  shortcutKey?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!shortcutKey) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== shortcutKey || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      formRef.current?.requestSubmit();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shortcutKey]);

  return (
    <form ref={formRef} action={action} className={className}>
      {children}
    </form>
  );
}
