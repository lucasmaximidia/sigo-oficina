import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { FechamentoPdf } from "@/components/financeiro/fechamento-pdf";
import { formaPagamentoLabel } from "@/lib/relatorio-financeiro";
import { retiradaTipoMap } from "@/lib/status";
import { dataBR } from "@/lib/utils";
import { getUnidadeAtual } from "@/lib/unidade";
import type { ItemOrigem, VendaItemTipo } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Cada pagamento registrado numa OS (os_pagamentos) é um movimento de caixa
// próprio, datado do dia em que o dinheiro entrou de verdade — inclusive um
// adiantamento numa OS ainda não quitada por completo.
interface PagamentoOsRow {
  os_id: string;
  data: string;
  forma_pagamento: string;
  valor: number;
  valor_recebido_liquido: number | null;
}

interface FreteRow {
  valor_custo: number;
  status: string;
  data_pagamento: string | null;
  ordens_servico: { numero: number } | null;
  prestadores_frete: { nome: string } | null;
}

interface MovimentoDatado {
  data: string;
  valor: number;
  descricao: string;
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const unidade = await getUnidadeAtual();
  const url = new URL(request.url);
  const mes = url.searchParams.get("mes");
  if (!mes || !/^\d{4}-\d{2}$/.test(mes)) {
    return NextResponse.json({ error: "Informe o mês no formato YYYY-MM" }, { status: 400 });
  }

  const [ano, mesNum] = mes.split("-").map(Number);
  const inicioMes = `${mes}-01`;
  const fimMes = new Date(ano, mesNum, 0).toISOString().slice(0, 10);

  const { data: config } = await supabase
    .from("configuracoes_unidade")
    .select("nome_empresa, logo_url")
    .eq("unidade", unidade)
    .single();
  if (!config) {
    return NextResponse.json({ error: "Configurações não encontradas" }, { status: 500 });
  }

  const [
    { data: pagamentosOs },
    { data: vendas },
    { data: despesas },
    { data: contas },
    { data: fretes },
    { data: retiradas },
    { data: ajustes },
  ] = await Promise.all([
    supabase
      .from("os_pagamentos")
      .select<string, PagamentoOsRow>("os_id, data, forma_pagamento, valor, valor_recebido_liquido")
      .eq("unidade", unidade),
    supabase.from("vendas_pdv").select("id, created_at, total, forma_pagamento").eq("unidade", unidade).is("deletado_em", null),
    // Despesas no cartão nunca contam aqui — só a retirada lançada ao
    // fechar a fatura representa o dinheiro saindo de verdade.
    supabase.from("financeiro_despesas").select("descricao, categoria, valor, data").is("deletado_em", null).eq("cartao", false),
    supabase.from("financeiro_contas").select("descricao, fornecedor, valor, pago_em, status").is("deletado_em", null),
    supabase
      .from("fretes")
      .select<string, FreteRow>("valor_custo, status, data_pagamento, ordens_servico(numero), prestadores_frete(nome)"),
    supabase.from("financeiro_retiradas").select("descricao, tipo, valor, data").is("deletado_em", null),
    supabase.from("financeiro_ajustes_caixa").select("descricao, valor, data").is("deletado_em", null),
  ]);

  const vendaIds = (vendas ?? []).map((v) => v.id);
  const { data: pagamentosDasVendas } = vendaIds.length
    ? await supabase.from("venda_pagamentos").select("venda_id, forma_pagamento, valor, valor_recebido_liquido").in("venda_id", vendaIds)
    : { data: [] as { venda_id: string; forma_pagamento: string; valor: number; valor_recebido_liquido: number | null }[] };

  // Pra cada venda, o valor que efetivamente entrou no caixa: pagamentos em
  // dinheiro/PIX contam pelo valor cheio, cartão conta pelo valor líquido
  // (desconta a taxa da maquininha) quando essa informação foi registrada —
  // mesmo critério usado pros pagamentos de OS logo abaixo.
  const valorLiquidoPorVenda = new Map<string, number>();
  for (const p of pagamentosDasVendas ?? []) {
    const valor = p.forma_pagamento === "cartao" && p.valor_recebido_liquido != null ? p.valor_recebido_liquido : p.valor;
    valorLiquidoPorVenda.set(p.venda_id, (valorLiquidoPorVenda.get(p.venda_id) ?? 0) + valor);
  }

  function valorPagamentoOs(p: { forma_pagamento: string; valor: number; valor_recebido_liquido: number | null }) {
    return p.forma_pagamento === "cartao" && p.valor_recebido_liquido != null ? p.valor_recebido_liquido : p.valor;
  }

  const entradasOs: MovimentoDatado[] = (pagamentosOs ?? []).map((p) => ({
    data: p.data,
    valor: valorPagamentoOs(p),
    descricao: "",
  }));
  const entradasPdv: MovimentoDatado[] = (vendas ?? []).map((v) => ({
    data: dataBR(v.created_at),
    valor: valorLiquidoPorVenda.get(v.id) ?? v.total,
    descricao: "",
  }));
  const entradas = [...entradasOs, ...entradasPdv];

  const saidasDespesas: MovimentoDatado[] = (despesas ?? []).map((d) => ({
    data: d.data,
    valor: d.valor,
    descricao: d.categoria ? `${d.descricao} (${d.categoria})` : d.descricao,
  }));
  const saidasContas: MovimentoDatado[] = (contas ?? [])
    .filter((c) => c.status === "pago" && c.pago_em)
    .map((c) => ({
      data: c.pago_em as string,
      valor: c.valor,
      descricao: c.fornecedor ? `${c.descricao} — ${c.fornecedor}` : c.descricao,
    }));
  const saidasFretes: MovimentoDatado[] = (fretes ?? [])
    .filter((f) => f.status === "pago" && f.data_pagamento)
    .map((f) => ({
      data: f.data_pagamento as string,
      valor: f.valor_custo,
      descricao: [
        f.ordens_servico ? `OS #OS-${String(f.ordens_servico.numero).padStart(4, "0")}` : null,
        f.prestadores_frete?.nome ?? null,
      ]
        .filter(Boolean)
        .join(" — ") || "Frete",
    }));
  const saidasRetiradas: MovimentoDatado[] = (retiradas ?? []).map((r) => ({
    data: r.data,
    valor: r.valor,
    descricao: `${r.descricao} (${retiradaTipoMap[r.tipo]?.label ?? r.tipo})`,
  }));
  const ajustesMovimento: MovimentoDatado[] = (ajustes ?? []).map((a) => ({ data: a.data, valor: a.valor, descricao: a.descricao }));

  const somaAntes = (lista: MovimentoDatado[]) => lista.filter((m) => m.data < inicioMes).reduce((acc, m) => acc + m.valor, 0);
  const noMes = (lista: MovimentoDatado[]) =>
    lista.filter((m) => m.data >= inicioMes && m.data <= fimMes).sort((a, b) => (a.data < b.data ? -1 : 1));
  const somaNoMes = (lista: MovimentoDatado[]) => noMes(lista).reduce((acc, m) => acc + m.valor, 0);

  const entradasAntes = somaAntes(entradas);
  const saidasAntes =
    somaAntes(saidasDespesas) + somaAntes(saidasContas) + somaAntes(saidasFretes) + somaAntes(saidasRetiradas);
  const ajustesAntes = somaAntes(ajustesMovimento);
  const saldoInicial = entradasAntes - saidasAntes + ajustesAntes;

  const entradasMes = somaNoMes(entradas);
  const despesasMes = somaNoMes(saidasDespesas);
  const contasPagasMes = somaNoMes(saidasContas);
  const fretesPagosMes = somaNoMes(saidasFretes);
  const retiradasMes = somaNoMes(saidasRetiradas);
  const ajustesMes = somaNoMes(ajustesMovimento);
  const saidasMes = despesasMes + contasPagasMes + fretesPagosMes + retiradasMes;
  const saldoFinal = saldoInicial + entradasMes - saidasMes + ajustesMes;

  const formasNoMes = ["pix", "cartao", "dinheiro"].map((forma) => {
    const pagamentosDoMes = (pagamentosOs ?? []).filter((p) => p.forma_pagamento === forma && p.data >= inicioMes && p.data <= fimMes);
    const pdvDoMes = (vendas ?? []).filter((v) => v.forma_pagamento === forma && dataBR(v.created_at) >= inicioMes && dataBR(v.created_at) <= fimMes);
    const totalOs = pagamentosDoMes.reduce((acc, p) => acc + valorPagamentoOs(p), 0);
    const totalPdv = pdvDoMes.reduce((acc, v) => acc + (valorLiquidoPorVenda.get(v.id) ?? v.total), 0);
    return { forma, label: formaPagamentoLabel[forma] ?? forma, valor: totalOs + totalPdv };
  }).filter((f) => f.valor > 0);

  // ---------- Peça x Mão de Obra (quanto do dinheiro que entrou é de cada) ----------
  //
  // Um pagamento (os_pagamentos/venda) é um valor só, sem dizer se veio de
  // peça, mão de obra ou frete — então rateamos pelo peso de cada componente
  // na OS/venda inteira (mesmo se for um adiantamento parcial, a proporção
  // dessa OS específica se mantém). A soma dos 4 baldes sempre bate exatamente
  // com o dinheiro recebido daquela OS/venda, não importa o rateio.
  const pagamentosOsDoMes = (pagamentosOs ?? []).filter((p) => p.data >= inicioMes && p.data <= fimMes);
  const osIdsComPagamentoNoMes = [...new Set(pagamentosOsDoMes.map((p) => p.os_id))];

  interface OsComponentes {
    id: string;
    valor_mao_obra: number;
    valor_frete: number;
  }
  const { data: osDoMes } =
    osIdsComPagamentoNoMes.length > 0
      ? await supabase.from("ordens_servico").select<string, OsComponentes>("id, valor_mao_obra, valor_frete").in("id", osIdsComPagamentoNoMes)
      : { data: [] as OsComponentes[] };

  interface OsItemMes {
    os_id: string;
    origem: ItemOrigem;
    peca_id: string | null;
    quantidade: number;
    valor_unitario: number;
    custo_unitario: number | null;
  }
  const { data: itensDasOsDoMes } =
    osIdsComPagamentoNoMes.length > 0
      ? await supabase
          .from("os_itens")
          .select<string, OsItemMes>("os_id, origem, peca_id, quantidade, valor_unitario, custo_unitario")
          .in("os_id", osIdsComPagamentoNoMes)
      : { data: [] as OsItemMes[] };

  const vendasDoMes = (vendas ?? []).filter((v) => dataBR(v.created_at) >= inicioMes && dataBR(v.created_at) <= fimMes);
  const vendaIdsDoMes = vendasDoMes.map((v) => v.id);
  interface VendaItemMes {
    venda_id: string;
    peca_id: string | null;
    tipo: VendaItemTipo;
    quantidade: number;
    valor_unitario: number;
  }
  const { data: itensDasVendasDoMes } =
    vendaIdsDoMes.length > 0
      ? await supabase
          .from("venda_itens")
          .select<string, VendaItemMes>("venda_id, peca_id, tipo, quantidade, valor_unitario")
          .in("venda_id", vendaIdsDoMes)
      : { data: [] as VendaItemMes[] };

  // Custo real do frete de cada OS (tabela fretes), pra saber se sobrou
  // alguma coisa do frete cobrado do cliente — independente de quando o
  // freteiro foi pago (isso é "Fretes Pagos", já contado nas saídas).
  interface FreteCustoMes {
    os_id: string;
    valor_custo: number;
  }
  const { data: fretesDasOsDoMes } =
    osIdsComPagamentoNoMes.length > 0
      ? await supabase.from("fretes").select<string, FreteCustoMes>("os_id, valor_custo").in("os_id", osIdsComPagamentoNoMes)
      : { data: [] as FreteCustoMes[] };
  const custoFretePorOsId = new Map<string, number>();
  for (const f of fretesDasOsDoMes ?? []) {
    custoFretePorOsId.set(f.os_id, (custoFretePorOsId.get(f.os_id) ?? 0) + f.valor_custo);
  }

  const pecaIdsDoMes = [
    ...new Set(
      [
        ...(itensDasOsDoMes ?? []).filter((i) => i.origem === "estoque" && i.peca_id).map((i) => i.peca_id as string),
        ...(itensDasVendasDoMes ?? []).filter((i) => i.tipo === "peca" && i.peca_id).map((i) => i.peca_id as string),
      ].filter(Boolean)
    ),
  ];
  const { data: pecasCustoDoMes } =
    pecaIdsDoMes.length > 0 ? await supabase.from("pecas").select("id, preco_custo").in("id", pecaIdsDoMes) : { data: [] };
  const custoPecaPorIdMes = new Map((pecasCustoDoMes ?? []).map((p) => [p.id, p.preco_custo]));

  const itensPorOsDoMes = new Map<string, NonNullable<typeof itensDasOsDoMes>>();
  for (const item of itensDasOsDoMes ?? []) {
    const lista = itensPorOsDoMes.get(item.os_id) ?? [];
    lista.push(item);
    itensPorOsDoMes.set(item.os_id, lista);
  }
  const osPorId = new Map((osDoMes ?? []).map((os) => [os.id, os]));

  let entradasMaoObraMes = 0;
  let entradasPecasOficinaMes = 0;
  let custoPecasOficinaMes = 0;
  let entradasPecasLojaMes = 0;
  let entradasFreteMes = 0;
  let custoFreteMes = 0;

  for (const p of pagamentosOsDoMes) {
    const os = osPorId.get(p.os_id);
    if (!os) continue;
    const itensDaOs = itensPorOsDoMes.get(p.os_id) ?? [];
    const valorPecasOficina = itensDaOs
      .filter((i) => i.origem === "estoque" || i.origem === "compra_emergencial")
      .reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
    const custoPecasOficina = itensDaOs
      .filter((i) => i.origem === "estoque" || i.origem === "compra_emergencial")
      .reduce((acc, i) => {
        const custo = i.origem === "compra_emergencial" ? (i.custo_unitario ?? 0) : (custoPecaPorIdMes.get(i.peca_id ?? "") ?? 0);
        return acc + i.quantidade * custo;
      }, 0);
    const valorPecasLoja = itensDaOs.filter((i) => i.origem === "loja_parceira").reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
    const custoFreteDaOs = custoFretePorOsId.get(p.os_id) ?? 0;

    const totalBruto = os.valor_mao_obra + valorPecasOficina + valorPecasLoja + os.valor_frete;
    if (totalBruto <= 0) continue;

    const cash = valorPagamentoOs(p);
    entradasMaoObraMes += cash * (os.valor_mao_obra / totalBruto);
    entradasPecasOficinaMes += cash * (valorPecasOficina / totalBruto);
    custoPecasOficinaMes += cash * (valorPecasOficina > 0 ? custoPecasOficina / totalBruto : 0);
    entradasPecasLojaMes += cash * (valorPecasLoja / totalBruto);
    entradasFreteMes += cash * (os.valor_frete / totalBruto);
    custoFreteMes += cash * (custoFreteDaOs / totalBruto);
  }

  const itensPorVendaDoMes = new Map<string, NonNullable<typeof itensDasVendasDoMes>>();
  for (const item of itensDasVendasDoMes ?? []) {
    const lista = itensPorVendaDoMes.get(item.venda_id) ?? [];
    lista.push(item);
    itensPorVendaDoMes.set(item.venda_id, lista);
  }

  for (const v of vendasDoMes) {
    const itensDaVenda = itensPorVendaDoMes.get(v.id) ?? [];
    const valorPeca = itensDaVenda.filter((i) => i.tipo === "peca").reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
    const custoPeca = itensDaVenda
      .filter((i) => i.tipo === "peca")
      .reduce((acc, i) => acc + i.quantidade * (custoPecaPorIdMes.get(i.peca_id ?? "") ?? 0), 0);
    const valorServico = itensDaVenda.filter((i) => i.tipo === "servico").reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
    const subtotal = valorPeca + valorServico;
    if (subtotal <= 0) continue;

    const cash = valorLiquidoPorVenda.get(v.id) ?? v.total;
    entradasPecasOficinaMes += cash * (valorPeca / subtotal);
    custoPecasOficinaMes += cash * (custoPeca / subtotal);
    entradasMaoObraMes += cash * (valorServico / subtotal);
  }

  const lucroPecasOficinaMes = entradasPecasOficinaMes - custoPecasOficinaMes;
  // Frete também é lucro do caixa da oficina (cobrado do cliente menos o que
  // de fato se paga ao freteiro) — segue o mesmo critério de "mês do
  // pagamento do cliente" já usado no resto da página (não a data em que o
  // freteiro foi pago, que é um evento de caixa separado e já contado em
  // "Fretes Pagos").
  const lucroFreteMes = entradasFreteMes - custoFreteMes;

  // Quem pagou as despesas do mês: o lucro real do mês (peça + frete + mão
  // de obra, já descontados os custos) é o dinheiro de verdade que sobra pra
  // pagar conta — rateamos ele nessa mesma proporção entre as três fontes.
  // Se o lucro total não cobrir as saídas, o resto saiu do caixa/economia
  // (não necessariamente negativo).
  const lucroTotalMes = lucroPecasOficinaMes + lucroFreteMes + entradasMaoObraMes;
  const pctPecaDoLucroMes = lucroTotalMes !== 0 ? (lucroPecasOficinaMes / lucroTotalMes) * 100 : 0;
  const pctFreteDoLucroMes = lucroTotalMes !== 0 ? (lucroFreteMes / lucroTotalMes) * 100 : 0;
  const pctMaoObraDoLucroMes = lucroTotalMes !== 0 ? (entradasMaoObraMes / lucroTotalMes) * 100 : 0;
  const despesaPagaPelaPecaMes = saidasMes * (pctPecaDoLucroMes / 100);
  const despesaPagaPelaFreteMes = saidasMes * (pctFreteDoLucroMes / 100);
  const despesaPagaPelaMaoObraMes = saidasMes * (pctMaoObraDoLucroMes / 100);
  const romboMes = Math.max(0, saidasMes - lucroTotalMes);

  const buffer = await renderToBuffer(
    FechamentoPdf({
      config,
      mes,
      saldoInicial,
      entradasMes,
      despesasMes,
      contasPagasMes,
      fretesPagosMes,
      retiradasMes,
      ajustesMes,
      saldoFinal,
      formasNoMes,
      entradasMaoObraMes,
      entradasPecasOficinaMes,
      custoPecasOficinaMes,
      lucroPecasOficinaMes,
      entradasPecasLojaMes,
      entradasFreteMes,
      custoFreteMes,
      lucroFreteMes,
      pctPecaDoLucroMes,
      pctFreteDoLucroMes,
      pctMaoObraDoLucroMes,
      despesaPagaPelaPecaMes,
      despesaPagaPelaFreteMes,
      despesaPagaPelaMaoObraMes,
      romboMes,
      detalheDespesas: noMes(saidasDespesas),
      detalheContas: noMes(saidasContas),
      detalheFretes: noMes(saidasFretes),
      detalheRetiradas: noMes(saidasRetiradas),
      detalheAjustes: noMes(ajustesMovimento),
    })
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="fechamento-${mes}.pdf"`,
    },
  });
}
