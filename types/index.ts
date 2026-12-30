import type { Database, FreteTipo } from "./database";

export type Cliente = Database["public"]["Tables"]["clientes"]["Row"];
export type Equipamento = Database["public"]["Tables"]["equipamentos"]["Row"];
export type LojaParceira = Database["public"]["Tables"]["lojas_parceiras"]["Row"];
export type Peca = Database["public"]["Tables"]["pecas"]["Row"];
export type OrdemServico = Database["public"]["Tables"]["ordens_servico"]["Row"];
export type OsItem = Database["public"]["Tables"]["os_itens"]["Row"];
export type OsMaoObraItem = Database["public"]["Tables"]["os_mao_obra_itens"]["Row"];
export type OsPagamento = Database["public"]["Tables"]["os_pagamentos"]["Row"];
export type VendaPdv = Database["public"]["Tables"]["vendas_pdv"]["Row"];
export type VendaItem = Database["public"]["Tables"]["venda_itens"]["Row"];
export type VendaPagamento = Database["public"]["Tables"]["venda_pagamentos"]["Row"];
export type FinanceiroConta = Database["public"]["Tables"]["financeiro_contas"]["Row"];
export type FinanceiroDespesa = Database["public"]["Tables"]["financeiro_despesas"]["Row"];
export type FinanceiroRetirada = Database["public"]["Tables"]["financeiro_retiradas"]["Row"];
export type FinanceiroAjusteCaixa = Database["public"]["Tables"]["financeiro_ajustes_caixa"]["Row"];
export type AgendaEvento = Database["public"]["Tables"]["agenda_eventos"]["Row"];
export type Tarefa = Database["public"]["Tables"]["tarefas"]["Row"];
export type Configuracao = Database["public"]["Tables"]["configuracoes"]["Row"];
export type ConfiguracaoUnidade = Database["public"]["Tables"]["configuracoes_unidade"]["Row"];
export type VwGarantia = Database["public"]["Views"]["vw_garantias"]["Row"];
export type Orcamento = Database["public"]["Tables"]["orcamentos"]["Row"];
export type OrcamentoItem = Database["public"]["Tables"]["orcamento_itens"]["Row"];
export type PrestadorFrete = Database["public"]["Tables"]["prestadores_frete"]["Row"];
export type Frete = Database["public"]["Tables"]["fretes"]["Row"];
export type EntradaEstoque = Database["public"]["Tables"]["entradas_estoque"]["Row"];
export type EntradaEstoqueItem = Database["public"]["Tables"]["entrada_estoque_itens"]["Row"];
export type EmpresaAutorizada = Database["public"]["Tables"]["empresas_autorizadas"]["Row"];
export type BalancoEstoque = Database["public"]["Tables"]["balancos_estoque"]["Row"];
export type BalancoEstoqueItem = Database["public"]["Tables"]["balanco_estoque_itens"]["Row"];
export type NotaFiscal = Database["public"]["Tables"]["notas_fiscais"]["Row"];
export type LocacaoIcone = Database["public"]["Tables"]["locacao_icones"]["Row"];
export type LocacaoVeiculo = Database["public"]["Tables"]["locacao_veiculos"]["Row"];
export type LocacaoCliente = Database["public"]["Tables"]["locacao_clientes"]["Row"];
export type LocacaoAluguel = Database["public"]["Tables"]["locacao_alugueis"]["Row"];
export type LocacaoDespesa = Database["public"]["Tables"]["locacao_despesas"]["Row"];
export type LocacaoConfig = Database["public"]["Tables"]["locacao_config"]["Row"];
export type LocacaoAjusteCaixa = Database["public"]["Tables"]["locacao_ajustes_caixa"]["Row"];
export type LocacaoOutraEntrada = Database["public"]["Tables"]["locacao_outras_entradas"]["Row"];
export type LocacaoAluguelPagamento = Database["public"]["Tables"]["locacao_aluguel_pagamentos"]["Row"];
export type LocacaoCaucao = Database["public"]["Tables"]["locacao_caucoes"]["Row"];
export type LocacaoRenovacao = Database["public"]["Tables"]["locacao_renovacoes"]["Row"];
export type LocacaoDispositivo = Database["public"]["Tables"]["locacao_dispositivos"]["Row"];
export type LocacaoDispositivoSessao = Database["public"]["Tables"]["locacao_dispositivo_sessoes"]["Row"];
export type LocacaoDispositivoConfig = Database["public"]["Tables"]["locacao_dispositivo_config"]["Row"];
export type LocacaoDispositivoComando = Database["public"]["Tables"]["locacao_dispositivo_comandos"]["Row"];
export type LocacaoDispositivoRede = Database["public"]["Tables"]["locacao_dispositivo_redes"]["Row"];
export type CarrinhoCarga = Database["public"]["Tables"]["carrinho_cargas"]["Row"];
export type LocacaoCarrinhoFaturamentoDiario = Database["public"]["Views"]["locacao_carrinhos_faturamento_diario"]["Row"];

export type VoltlabCompraPeca = Database["public"]["Tables"]["voltlab_compras_pecas"]["Row"];
export type VoltlabLaudo = Database["public"]["Tables"]["voltlab_laudos"]["Row"];
export type VoltlabTeste = Database["public"]["Tables"]["voltlab_testes"]["Row"];
export type VoltlabTesteLeitura = Database["public"]["Tables"]["voltlab_testes_leituras"]["Row"];
export type VoltlabTestadorComando = Database["public"]["Tables"]["voltlab_testador_comandos"]["Row"];
export type VoltlabTestadorStatus = Database["public"]["Tables"]["voltlab_testador_status"]["Row"];

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type KidsCarrinho = Database["public"]["Tables"]["kids_carrinhos"]["Row"];
export type KidsPreco = Database["public"]["Tables"]["kids_precos"]["Row"];
export type KidsPagamento = Database["public"]["Tables"]["kids_pagamentos"]["Row"];
export type KidsTerminal = Database["public"]["Tables"]["kids_terminais"]["Row"];

// Composição de um pagamento KIDS que soma mais de um tempo (ex.: 15+5 min
// num Pix só) — tempo_min/valor na linha do pagamento viram o TOTAL, e isso
// guarda cada parcela real, pra uma futura conferência por tempo.
export interface ItemPedidoKids {
  tempo_min: number;
  valor: number;
}
export type PessoalRenda = Database["public"]["Tables"]["pessoal_renda"]["Row"];
export type PessoalItemMes = Database["public"]["Tables"]["pessoal_itens_mes"]["Row"];
export type PessoalCartao = Database["public"]["Tables"]["pessoal_cartoes"]["Row"];
export type PessoalCartaoLancamento = Database["public"]["Tables"]["pessoal_cartao_lancamentos"]["Row"];
export type PessoalCartaoFatura = Database["public"]["Tables"]["pessoal_cartao_faturas"]["Row"];

export type OrdemServicoComRelacoes = OrdemServico & {
  clientes: Pick<Cliente, "id" | "nome" | "telefone" | "email"> | null;
  equipamentos: Pick<Equipamento, "id" | "tipo" | "marca" | "modelo" | "numero_serie"> | null;
  os_itens?: OsItem[];
};

export interface ItemParceiroPendente {
  id: string;
  descricao: string;
  valor: number;
  osNumero: number | null;
  clientePagou: boolean;
}

// Agrupa os itens pendentes de uma loja parceira pelo mês em que a OS de
// origem foi finalizada — permite fechar a conta de um mês esquecido (com a
// data real do pagamento) separado do mês corrente, em vez de misturar tudo
// numa lista só.
export interface MesParceiroPendente {
  mes: string; // "YYYY-MM"
  totalFechavel: number;
  totalGeral: number;
  itens: ItemParceiroPendente[];
}

export interface ParceiroPendente {
  lojaId: string;
  lojaNome: string;
  meses: MesParceiroPendente[];
}

// Despesa no cartão da oficina: o gasto acontece agora, mas o dinheiro só
// sai de verdade quando a fatura fecha (no fim do mês) — igual ao acerto com
// loja parceira, mas sem a dimensão "loja" (é um cartão só).
export interface DespesaCartaoPendenteItem {
  id: string;
  descricao: string;
  categoria: string | null;
  valor: number;
  data: string;
}

export interface MesDespesaCartaoPendente {
  mes: string; // "YYYY-MM"
  total: number;
  itens: DespesaCartaoPendenteItem[];
}

export interface ItemAutorizadaPendente {
  osId: string;
  osNumero: number;
  valor: number;
  dataFinalizacao: string | null;
}

export interface AutorizadaPendente {
  empresaId: string;
  empresaNome: string;
  total: number;
  itens: ItemAutorizadaPendente[];
}

export interface Entrada {
  id: string;
  // Id do pagamento em si (os_pagamentos.id), só pra tipo "os" — cada
  // pagamento de uma OS (completo ou parcial) vira uma entrada própria, mas
  // `id` continua sendo o id da OS (usado pro diálogo de detalhes); esse
  // campo identifica qual pagamento específico remover.
  pagamentoId?: string;
  tipo: "os" | "pdv";
  origemLabel: string;
  cliente: string;
  data: string;
  formaPagamento: string;
  formaPagamentoChave: string;
  valor: number;
}

export interface BalancoEstoqueComItens extends BalancoEstoque {
  itens: BalancoEstoqueItem[];
}

export interface FreteComRelacoes {
  id: string;
  os_id: string;
  valor_custo: number;
  status: "pendente" | "pago";
  tipo: FreteTipo;
  data_pagamento: string | null;
  created_at: string;
  ordens_servico: {
    numero: number;
    valor_frete: number;
    data_pagamento: string | null;
    data_finalizacao: string | null;
    forma_pagamento: string | null;
  } | null;
  prestadores_frete: { nome: string } | null;
}

export * from "./database";
