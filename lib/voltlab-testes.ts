import type { VoltlabTesteResultado, VoltlabTesteStatus, VoltlabTesteTipoBateria } from "@/types/database";

// Labels em português reaproveitados pelas telas Ao vivo, Lista, Detalhe e
// pela página pública /laudo/[token] — ver contrato em
// app/api/voltlab/testador/route.ts.
export const TIPO_BATERIA_LABEL: Record<VoltlabTesteTipoBateria, string> = {
  ferramenta: "Ferramenta",
  bike: "Bike elétrica",
  scooter: "Patinete elétrico",
  projeto: "Projeto",
};

export const STATUS_TESTE_LABEL: Record<VoltlabTesteStatus, string> = {
  em_andamento: "Em andamento",
  pausado: "Pausado",
  concluido: "Concluído",
};

export const RESULTADO_LABEL: Record<VoltlabTesteResultado, string> = {
  aprovada: "Aprovada",
  atencao: "Atenção",
  reprovada: "Reprovada",
  incompleto: "Incompleto",
};

// Cores do badge de resultado: verde aprovada, amarelo atenção, vermelho
// reprovada, cinza incompleto (ver seção 3.2 do spec do testador).
export const RESULTADO_COR: Record<VoltlabTesteResultado, string> = {
  aprovada: "#4f7a24",
  atencao: "#f59e0b",
  reprovada: "#dc2626",
  incompleto: "#9aa5a9",
};

export const RESULTADO_BADGE_VARIANT: Record<VoltlabTesteResultado, "success" | "warning" | "destructive" | "secondary"> = {
  aprovada: "success",
  atencao: "warning",
  reprovada: "destructive",
  incompleto: "secondary",
};

export const STATUS_TESTE_BADGE_VARIANT: Record<VoltlabTesteStatus, "info" | "warning" | "secondary"> = {
  em_andamento: "info",
  pausado: "warning",
  concluido: "secondary",
};

export function formatarConfiguracaoBateria(serie: number | null, paralelo: number | null) {
  if (serie === null && paralelo === null) return null;
  return `${serie ?? "—"}S${paralelo ?? "—"}P`;
}

export function formatarNumeroLaudo(numero: number | null, avulsoNumero: number | null) {
  if (numero !== null) return `#${String(numero).padStart(4, "0")}`;
  if (avulsoNumero !== null) return `Avulso ${String(avulsoNumero).padStart(2, "0")}`;
  return "—";
}
