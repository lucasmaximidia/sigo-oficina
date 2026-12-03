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

// A VoltLab conserta bateria de lítio e os equipamentos que ela alimenta
// (bike, patinete, scooter/moto, ferramenta) — nada a ver com o catálogo de
// eletrodomésticos da Oficina.
const TIPOS_VOLTLAB = [
  "Bateria de Lítio",
  "Bicicleta Elétrica",
  "Patinete Elétrico",
  "Scooter / Moto Elétrica",
  "Ferramenta",
  "Carregador / Fonte",
];

// Campo "Equipamento" do Laudo Técnico de Bateria: o que a bateria sob teste
// alimenta — por definição nunca é "Bateria de Lítio" nem "Carregador/Fonte"
// (a bateria não é "de si mesma", e um carregador não é alimentado por ela).
const TIPOS_HOST_BATERIA_LAUDO = ["Bicicleta Elétrica", "Scooter / Moto Elétrica", "Patinete Elétrico", "Ferramenta"];

export function tiposEquipamentoPorUnidade(unidade: Unidade): string[] {
  return unidade === "voltlab" ? TIPOS_VOLTLAB : TIPOS_OFICINA;
}

export function tiposHostBateriaLaudo(): string[] {
  return TIPOS_HOST_BATERIA_LAUDO;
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
