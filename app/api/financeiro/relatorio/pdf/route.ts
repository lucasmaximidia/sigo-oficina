import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { RelatorioPdf, type RelatorioLinha } from "@/components/financeiro/relatorio-pdf";
import { formaPagamentoLabel } from "@/lib/relatorio-financeiro";
import { dataBR } from "@/lib/utils";
import { getUnidadeAtual } from "@/lib/unidade";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OsRelatorioRow {
  id: string;
  data_entrada: string;
  data_finalizacao: string | null;
  data_pagamento: string | null;
  valor_mao_obra: number;
  valor_frete: number;
  desconto: number;
  forma_pagamento: string | null;
  clientes: { nome: string } | null;
  equipamentos: { tipo: string; marca: string | null; modelo: string | null } | null;
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const unidade = await getUnidadeAtual();
  const url = new URL(request.url);
  const inicio = url.searchParams.get("inicio");
  const fim = url.searchParams.get("fim");
  const colunasParam = url.searchParams.get("colunas");
  const lojaParceiraId = url.searchParams.get("loja");
  const orientacao = url.searchParams.get("orientacao") === "portrait" ? "portrait" : "landscape";
  const apenasPagas = url.searchParams.get("apenasPagas") === "true";

  if (!inicio || !fim) {
    return NextResponse.json({ error: "Informe o período (inicio e fim)" }, { status: 400 });
  }
  const colunasSelecionadas = colunasParam ? colunasParam.split(",") : [];
  const mostrarResumo = colunasSelecionadas.includes("resumo_total");

  const { data: config } = await supabase
    .from("configuracoes_unidade")
    .select("nome_empresa, logo_url")
    .eq("unidade", unidade)
    .single();
  if (!config) {
    return NextResponse.json({ error: "Configurações não encontradas" }, { status: 500 });
  }

  let osIdsFiltro: string[] | null = null;
  let lojaParceiraNome: string | null = null;
  if (lojaParceiraId) {
    const [{ data: itensDaLoja }, { data: loja }] = await Promise.all([
      supabase
        .from("os_itens")
        .select("os_id")
        .eq("origem", "loja_parceira")
        .eq("loja_parceira_id", lojaParceiraId)
        .eq("unidade", unidade),
      supabase.from("lojas_parceiras").select("nome").eq("id", lojaParceiraId).maybeSingle(),
    ]);
    osIdsFiltro = [...new Set((itensDaLoja ?? []).map((i) => i.os_id))];
    lojaParceiraNome = loja?.nome ?? null;
  }

  let ordens: OsRelatorioRow[] = [];
  if (!osIdsFiltro || osIdsFiltro.length > 0) {
    let query = supabase
      .from("ordens_servico")
      .select<string, OsRelatorioRow>(
        "id, data_entrada, data_finalizacao, data_pagamento, valor_mao_obra, valor_frete, desconto, forma_pagamento, clientes(nome), equipamentos(tipo, marca, modelo)"
      )
      .eq("status", "finalizado")
      .eq("unidade", unidade)
      .gte("data_finalizacao", `${inicio}T00:00:00`)
      .lte("data_finalizacao", `${fim}T23:59:59`)
      .order("data_finalizacao", { ascending: true });
    if (osIdsFiltro) query = query.in("id", osIdsFiltro);
    if (apenasPagas) query = query.not("forma_pagamento", "is", null);
    const { data } = await query;
    ordens = data ?? [];
  }

  const osIds = ordens.map((os) => os.id);
  const [{ data: itens }, { data: fretes }] =
    osIds.length > 0
      ? await Promise.all([
          supabase
            .from("os_itens")
            .select("os_id, descricao, origem, loja_parceira_id, peca_id, quantidade, valor_unitario, custo_unitario")
            .in("os_id", osIds),
          supabase.from("fretes").select("os_id, valor_custo").in("os_id", osIds),
        ])
      : [{ data: [] }, { data: [] }];

  type ItemRelatorio = NonNullable<typeof itens>[number];
  const itensPorOs = new Map<string, ItemRelatorio[]>();
  for (const item of itens ?? []) {
    const lista = itensPorOs.get(item.os_id) ?? [];
    lista.push(item);
    itensPorOs.set(item.os_id, lista);
  }
  const fretePagoPorOs = new Map<string, number>();
  for (const f of fretes ?? []) {
    fretePagoPorOs.set(f.os_id, (fretePagoPorOs.get(f.os_id) ?? 0) + f.valor_custo);
  }

  // Custo das peças do próprio estoque: não fica gravado no item da OS (só a
  // compra emergencial tem custo_unitario próprio) — vem do preço de custo
  // ATUAL da peça, então o lucro aqui é uma aproximação se o custo mudou
  // desde a venda.
  const pecaIds = [...new Set((itens ?? []).filter((i) => i.origem === "estoque" && i.peca_id).map((i) => i.peca_id as string))];
  const { data: pecasCusto } =
    pecaIds.length > 0 ? await supabase.from("pecas").select("id, preco_custo").in("id", pecaIds) : { data: [] };
  const custoPecaPorId = new Map((pecasCusto ?? []).map((p) => [p.id, p.preco_custo]));

  const linhas: RelatorioLinha[] = ordens.map((os) => {
    const itensDaOs = itensPorOs.get(os.id) ?? [];
    const itensLoja = lojaParceiraId
      ? itensDaOs.filter((i) => i.origem === "loja_parceira" && i.loja_parceira_id === lojaParceiraId)
      : itensDaOs.filter((i) => i.origem === "loja_parceira");
    const itensOficina = itensDaOs.filter((i) => i.origem === "estoque" || i.origem === "compra_emergencial");

    const valorPecasLoja = itensLoja.reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
    const valorPecasOficina = itensOficina.reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
    const valorTotal = valorPecasLoja + os.valor_mao_obra + valorPecasOficina + os.valor_frete;
    const fretePago = fretePagoPorOs.get(os.id) ?? 0;

    // Loja parceira não entra aqui: o valor inteiro é repassado ao parceiro
    // (fecharContaParceiro), a margem da oficina nela é zero.
    const custoPecasOficina = itensOficina.reduce((acc, i) => {
      const custo = i.origem === "compra_emergencial" ? (i.custo_unitario ?? 0) : (custoPecaPorId.get(i.peca_id ?? "") ?? 0);
      return acc + i.quantidade * custo;
    }, 0);
    const lucroPecasOficina = valorPecasOficina - custoPecasOficina;

    const equipamento = os.equipamentos;
    const produto = equipamento ? [equipamento.marca, equipamento.modelo].filter(Boolean).join(" ") || equipamento.tipo : "—";

    return {
      id: os.id,
      cliente: os.clientes?.nome ?? "—",
      produto,
      data_entrada: os.data_entrada.slice(0, 10),
      valor_pecas_loja: valorPecasLoja,
      mao_obra: os.valor_mao_obra,
      valor_pecas_oficina: valorPecasOficina,
      custo_pecas_oficina: custoPecasOficina,
      lucro_pecas_oficina: lucroPecasOficina,
      frete_pago: fretePago,
      frete_cobrado: os.valor_frete,
      frete_margem: os.valor_frete - fretePago,
      pecas_loja_desc: itensLoja.map((i) => i.descricao).join(", ") || "—",
      pecas_oficina_desc: itensOficina.map((i) => i.descricao).join(", ") || "—",
      valor_total: valorTotal,
      valor_com_desconto: Math.max(0, valorTotal - os.desconto),
      data_pagamento: os.data_pagamento ?? (os.data_finalizacao ? dataBR(os.data_finalizacao) : ""),
      forma_pagamento: os.forma_pagamento ? (formaPagamentoLabel[os.forma_pagamento] ?? os.forma_pagamento) : "—",
    };
  });

  const buffer = await renderToBuffer(
    RelatorioPdf({
      linhas,
      colunasSelecionadas,
      config,
      inicio,
      fim,
      mostrarResumo,
      lojaParceiraNome,
      orientacao,
    })
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="relatorio-financeiro-${inicio}-a-${fim}.pdf"`,
    },
  });
}
