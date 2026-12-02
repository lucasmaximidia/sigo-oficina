import { cookies } from "next/headers";
import { AREA_COOKIE } from "@/lib/area";
import type { Unidade } from "@/types/database";

// Só a Oficina e a VoltLab reaproveitam as mesmas tabelas (OS, orçamentos,
// estoque, PDV) — Locação e Financeiro Pessoal têm suas próprias tabelas e
// nunca chamam isso. Qualquer cookie fora de "voltlab" cai em "oficina"
// (mesmo comportamento de antes dessa coluna existir).
export async function getUnidadeAtual(): Promise<Unidade> {
  const cookieArea = (await cookies()).get(AREA_COOKIE)?.value;
  return cookieArea === "voltlab" ? "voltlab" : "oficina";
}
