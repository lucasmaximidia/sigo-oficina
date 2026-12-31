"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { buttonVariants } from "@/components/ui/button";
import type { VariantProps } from "class-variance-authority";

// No celular, abrir o PDF numa aba nova nem sempre dá pra "salvar" de
// verdade — depende do visualizador embutido do navegador ter um botão de
// download visível (nem sempre tem, principalmente em navegadores
// embutidos como o do WhatsApp). Em vez de só abrir, baixa o PDF e, quando
// o navegador suporta, chama o compartilhamento nativo com o arquivo já
// pronto (o usuário escolhe "Salvar em Arquivos", WhatsApp, etc. direto).
export function ContratoPdfButton({
  aluguelId,
  numero,
  label,
  className,
  style,
  variant = "outline",
  size = "icon",
  icon,
}: {
  aluguelId: string;
  numero?: number;
  label?: string;
  className?: string;
  style?: CSSProperties;
  variant?: VariantProps<typeof buttonVariants>["variant"];
  size?: VariantProps<typeof buttonVariants>["size"];
  icon?: ReactNode;
}) {
  const [carregando, setCarregando] = useState(false);

  async function handleClick() {
    setCarregando(true);
    try {
      const res = await fetch(`/api/locacao/${aluguelId}/contrato`);
      if (!res.ok) throw new Error("Não foi possível gerar o contrato");
      const blob = await res.blob();
      const nomeArquivo = `contrato-locacao-${numero ? String(numero).padStart(4, "0") : aluguelId}.pdf`;
      const file = new File([blob], nomeArquivo, { type: "application/pdf" });

      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Contrato de locação" });
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nomeArquivo;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      // Usuário cancelou o compartilhamento nativo — não é um erro de verdade.
      if (error instanceof Error && error.name === "AbortError") return;
      toast.error(error instanceof Error ? error.message : "Erro ao abrir o contrato");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      style={style}
      onClick={handleClick}
      disabled={carregando}
      title="Baixar/compartilhar contrato em PDF"
    >
      {carregando ? <Loader2 className="size-4 animate-spin" /> : (icon ?? <Download className="size-4" />)}
      {label}
    </Button>
  );
}
