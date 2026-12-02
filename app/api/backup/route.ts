import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hojeBR } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TABELAS = [
  "clientes",
  "equipamentos",
  "lojas_parceiras",
  "pecas",
  "ordens_servico",
  "os_itens",
  "os_mao_obra_itens",
  "os_pagamentos",
  "fretes",
  "prestadores_frete",
  "balancos_estoque",
  "balanco_estoque_itens",
  "vendas_pdv",
  "venda_itens",
  "venda_pagamentos",
  "financeiro_contas",
  "financeiro_despesas",
  "financeiro_retiradas",
  "financeiro_ajustes_caixa",
  "orcamentos",
  "orcamento_itens",
  "agenda_eventos",
  "tarefas",
  "configuracoes",
  "configuracoes_unidade",
] as const;

export async function GET() {
  const supabase = await createClient();
  const resultados = await Promise.all(TABELAS.map((tabela) => supabase.from(tabela).select("*")));

  const erro = resultados.find((r) => r.error);
  if (erro?.error) {
    return NextResponse.json({ error: erro.error.message }, { status: 500 });
  }

  const tabelasComDados = Object.fromEntries(TABELAS.map((tabela, i) => [tabela, resultados[i].data ?? []]));

  const backup = {
    sistema: "SIGO Oficina",
    geradoEm: new Date().toISOString(),
    tabelas: tabelasComDados,
  };

  const dataHoje = hojeBR();
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="backup-sigo-oficina-${dataHoje}.json"`,
    },
  });
}
