import type {
  VoltlabTesteClasseResistencia,
  VoltlabTesteMotivoFim,
  VoltlabTesteQuimica,
  VoltlabTesteResultado,
  VoltlabTesteStatus,
  VoltlabTesteTipoBateria,
  VoltlabTesteTipoTeste,
} from "@/types/database";

// Labels em português reaproveitados pelas telas Ao vivo, Lista, Detalhe e
// pela página pública /laudo/[token] — ver contrato em
// app/api/voltlab/testador/route.ts.
export const TIPO_BATERIA_LABEL: Record<VoltlabTesteTipoBateria, string> = {
  ferramenta: "Ferramenta",
  bike: "Bike elétrica",
  scooter: "Patinete elétrico",
  projeto: "Projeto",
};

export const QUIMICA_LABEL: Record<VoltlabTesteQuimica, string> = {
  "li-ion": "Li-ion",
  lifepo4: "LiFePO4",
};

export const STATUS_TESTE_LABEL: Record<VoltlabTesteStatus, string> = {
  em_andamento: "Em andamento",
  pausado: "Pausado",
  concluido: "Concluído",
};

// Capacidade (descarga simples, mede % de saúde) · Dinâmico (varia a
// corrente em degraus + pulsos, ~10min, mede resistência interna estimada e
// detecta corte de BMS — COMPLEMENTO v3.1) · Rápido (~3min, recepção, mede
// queda a 1C e resistência sem descarregar a bateria toda) · Capacidade +
// pulsos (igual Capacidade, mais pulsos de resistência ao longo da descarga
// — ambos do COMPLEMENTO v3.3).
export const TIPO_TESTE_LABEL: Record<VoltlabTesteTipoTeste, string> = {
  capacidade: "Capacidade",
  dinamico: "Dinâmico",
  rapido: "Teste rápido (recepção)",
  capacidade_pulsos: "Capacidade + pulsos",
};

// boa verde, elevada amarelo, alta vermelho — mesma lógica de cor do
// resultado (quanto maior a resistência do pack, pior).
export const CLASSE_RESISTENCIA_LABEL: Record<VoltlabTesteClasseResistencia, string> = {
  boa: "Boa",
  elevada: "Elevada",
  alta: "Alta",
};

export const CLASSE_RESISTENCIA_COR: Record<VoltlabTesteClasseResistencia, string> = {
  boa: "#4f7a24",
  elevada: "#f59e0b",
  alta: "#dc2626",
};

export const RESULTADO_LABEL: Record<VoltlabTesteResultado, string> = {
  aprovada: "Aprovada",
  atencao: "Atenção",
  reprovada: "Reprovada",
  incompleto: "Incompleto",
  informativo: "Informativo",
};

// Cores do badge de resultado: verde aprovada, amarelo atenção, vermelho
// reprovada, cinza incompleto, azul informativo (teste dinâmico — não tem
// %, só informa; ver seção 3.2 do spec do testador e o COMPLEMENTO v3.1).
export const RESULTADO_COR: Record<VoltlabTesteResultado, string> = {
  aprovada: "#4f7a24",
  atencao: "#f59e0b",
  reprovada: "#dc2626",
  incompleto: "#9aa5a9",
  informativo: "#2563eb",
};

export const RESULTADO_BADGE_VARIANT: Record<VoltlabTesteResultado, "success" | "warning" | "destructive" | "secondary" | "info"> = {
  aprovada: "success",
  atencao: "warning",
  reprovada: "destructive",
  incompleto: "secondary",
  informativo: "info",
};

export const MOTIVO_FIM_LABEL: Record<VoltlabTesteMotivoFim, string> = {
  corte: "Corte de tensão",
  dl24: "Proteção do DL24",
  tempo: "Limite de tempo",
  manual: "Interrompido manualmente",
  erro: "Erro no teste",
  completo: "Concluído normalmente",
  bms: "BMS cortou sob carga",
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
