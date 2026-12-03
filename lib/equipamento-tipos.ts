import type { Unidade } from "@/types/database";

export const TIPO_OUTRO = "outro";

const TIPOS_OFICINA = [
  "Máquina de Lavar",
  "Lava e Seca",
  "Lava Louça",
  "Geladeira / Refrigerador",
  "Ar Condicionado",
  "Forno",
  "Bomba d'Água",
];

// A VoltLab conserta bateria de lítio e algumas bicicletas/patinetes
// elétricos — nada a ver com o catálogo de eletrodomésticos da Oficina.
const TIPOS_VOLTLAB = ["Bateria de Lítio", "Bicicleta Elétrica", "Patinete Elétrico"];

export function tiposEquipamentoPorUnidade(unidade: Unidade): string[] {
  return unidade === "voltlab" ? TIPOS_VOLTLAB : TIPOS_OFICINA;
}

export function rotuloTipoEquipamento(unidade: Unidade): string {
  return unidade === "voltlab" ? "Tipo de Equipamento" : "Tipo de Máquina";
}

export function placeholderMarcaEquipamento(unidade: Unidade): string {
  return unidade === "voltlab" ? "Ex: Samsung, LG, Bosch..." : "Ex: Brastemp";
}

// clientes/equipamentos são compartilhados entre Oficina e VoltLab (mesmo
// cliente pode levar os dois tipos de equipamento), então um "tipo"
// cadastrado numa unidade pode aparecer na tela da outra — cai aqui como
// "Outro (digitar)" já preenchido, em vez de sumir da tela.
export function paraSelecaoTipoEquipamento(
  tipo: string | null | undefined,
  tipos: string[]
): { selecao: string; outro: string } {
  if (!tipo) return { selecao: "", outro: "" };
  if (tipos.includes(tipo)) return { selecao: tipo, outro: "" };
  return { selecao: TIPO_OUTRO, outro: tipo };
}
