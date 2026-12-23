// Regras de emissão de NFS-e compartilhadas entre telas (client) e server
// actions: quando a obrigatoriedade está ativa (configurações > Nota
// Fiscal), pagamento em cartão ou PIX deixa rastro eletrônico e exige nota
// fiscal; em dinheiro, quem decide é o cliente. A obrigatoriedade em si é
// configurável porque ainda não é lei pra essa oficina — está sendo
// preparada com antecedência pra quando entrar em vigor.
import type { FormaPagamento, NotaFiscalMotivo, NotaFiscalStatus } from "@/types";

export function nfseObrigatoria(formasPagamento: FormaPagamento[], obrigatoriaAtiva: boolean): boolean {
  return obrigatoriaAtiva && formasPagamento.some((forma) => forma === "cartao" || forma === "pix");
}

export function motivoNotaFiscal(obrigatoria: boolean, clienteDeseja: boolean): NotaFiscalMotivo {
  if (obrigatoria) return "obrigatoria_cartao_pix";
  return clienteDeseja ? "opcional_cliente_sim" : "opcional_cliente_nao";
}

export const notaFiscalStatusMap: Record<
  NotaFiscalStatus,
  { label: string; variant: "secondary" | "info" | "warning" | "success" | "destructive" }
> = {
  pendente: { label: "Pendente", variant: "warning" },
  emitida: { label: "Emitida", variant: "success" },
  erro: { label: "Erro na emissão", variant: "destructive" },
  cancelada: { label: "Cancelada", variant: "secondary" },
  nao_emitir: { label: "Cliente não quis nota", variant: "secondary" },
};

export const notaFiscalMotivoLabel: Record<NotaFiscalMotivo, string> = {
  obrigatoria_cartao_pix: "Obrigatória (cartão/PIX)",
  opcional_cliente_sim: "Opcional — cliente pediu",
  opcional_cliente_nao: "Opcional — cliente não quis",
};

// Tabela de motivos da Substituição de NFS-e no Padrão Nacional (SNNFSE),
// conforme a Notaas documenta — "99" exige o texto livre (motivo/xMotivo).
export const MOTIVOS_SUBSTITUICAO_NFSE = [
  { codigo: "01", label: "Desenquadramento do Simples Nacional" },
  { codigo: "02", label: "Enquadramento no Simples Nacional" },
  { codigo: "03", label: "Inclusão retroativa de imunidade/isenção" },
  { codigo: "04", label: "Exclusão retroativa de imunidade/isenção" },
  { codigo: "05", label: "Rejeição pelo tomador/intermediário" },
  { codigo: "99", label: "Outros" },
] as const;
