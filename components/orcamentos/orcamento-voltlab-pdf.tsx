import { Document, Page, View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import { formatDate as formatDatePdf, numeroOrcamento } from "@/lib/utils";
import type { Orcamento, OrcamentoItem, ConfiguracaoUnidade } from "@/types";

const cores = {
  lima: "#b6f23a",
  preto: "#0e1316",
  texto: "#14181a",
  muted: "#6b7680",
  borda: "#dfe3df",
  bgMuted: "#f1f3ee",
};

const styles = StyleSheet.create({
  page: { padding: 0, fontSize: 9.5, color: cores.texto, fontFamily: "Helvetica" },
  content: { padding: 28 },
  header: {
    backgroundColor: cores.preto,
    paddingVertical: 18,
    paddingHorizontal: 28,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  marcaBloco: { flexDirection: "row", alignItems: "center", gap: 8 },
  logo: { width: 36, height: 36, objectFit: "contain" },
  logoPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: cores.lima,
    alignItems: "center",
    justifyContent: "center",
  },
  logoPlaceholderTexto: { fontSize: 16, fontFamily: "Helvetica-Bold", color: cores.preto },
  wordmark: { fontSize: 13, fontFamily: "Helvetica-Bold", color: "#ffffff", letterSpacing: 0.5 },
  wordmarkLab: { color: cores.lima },
  wordmarkSub: { fontSize: 6.5, fontFamily: "Helvetica-Bold", color: "#9aa5ad", letterSpacing: 2, marginTop: 1 },
  tituloBloco: { alignItems: "flex-end" },
  titulo: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#ffffff" },
  subtitulo: { fontSize: 8, fontFamily: "Helvetica-Bold", color: cores.lima, marginTop: 2, letterSpacing: 0.5 },
  faixa: { height: 4, backgroundColor: cores.lima },
  infoBarra: {
    flexDirection: "row",
    backgroundColor: cores.bgMuted,
    borderRadius: 6,
    marginTop: 18,
    marginBottom: 16,
    padding: 10,
    gap: 16,
  },
  infoCol: { flex: 1 },
  infoLabel: { fontSize: 6.5, fontFamily: "Helvetica-Bold", color: cores.muted, textTransform: "uppercase", letterSpacing: 0.3 },
  infoValor: { fontSize: 9.5, fontFamily: "Helvetica-Bold", marginTop: 2 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 6, marginBottom: 10 },
  sectionBadge: {
    width: 15,
    height: 15,
    borderRadius: 4,
    backgroundColor: cores.lima,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionBadgeTexto: { fontSize: 8, fontFamily: "Helvetica-Bold", color: cores.preto },
  sectionTitulo: { fontSize: 11, fontFamily: "Helvetica-Bold" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginBottom: 14 },
  campo: { flex: 1, minWidth: 130 },
  campoFull: { width: "100%", marginBottom: 14 },
  campoLabel: { fontSize: 6.5, fontFamily: "Helvetica-Bold", color: cores.muted, textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 3 },
  campoValor: { fontSize: 9.5, color: cores.texto },
  campoCaixa: { backgroundColor: cores.bgMuted, borderRadius: 5, padding: 9, minHeight: 20 },
  tabela: { borderWidth: 1, borderColor: cores.borda, borderRadius: 4, overflow: "hidden", marginBottom: 14 },
  tabelaHeader: { flexDirection: "row", backgroundColor: cores.preto, paddingVertical: 6, paddingHorizontal: 8 },
  tabelaRow: { flexDirection: "row", paddingVertical: 7, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: cores.borda },
  thDescricao: { flex: 3, fontSize: 7, fontFamily: "Helvetica-Bold", color: "#ffffff", textTransform: "uppercase" },
  thQtd: { flex: 1, fontSize: 7, fontFamily: "Helvetica-Bold", color: "#ffffff", textTransform: "uppercase", textAlign: "center" },
  thValor: { flex: 1.3, fontSize: 7, fontFamily: "Helvetica-Bold", color: "#ffffff", textTransform: "uppercase", textAlign: "right" },
  tdDescricao: { flex: 3, fontSize: 9 },
  tdQtd: { flex: 1, fontSize: 9, textAlign: "center" },
  tdValor: { flex: 1.3, fontSize: 9, textAlign: "right" },
  rodapeTotais: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 16 },
  compararCaixa: { flex: 1, borderWidth: 1.5, borderColor: cores.lima, borderRadius: 6, padding: 10 },
  compararTitulo: { fontSize: 8.5, fontFamily: "Helvetica-Bold" },
  compararSub: { fontSize: 7.5, color: cores.muted, marginTop: 4 },
  compararValor: { fontSize: 15, fontFamily: "Helvetica-Bold", marginTop: 6 },
  observacoesCaixa: { flex: 1, backgroundColor: cores.bgMuted, borderRadius: 6, padding: 10 },
  totaisBloco: { width: 170 },
  totalLinha: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  totalLabel: { fontSize: 8.5, color: cores.muted },
  totalValor: { fontSize: 8.5 },
  totalGeralLinha: { flexDirection: "row", justifyContent: "space-between", backgroundColor: cores.preto, borderRadius: 5, padding: 8, marginTop: 4 },
  totalGeralLabel: { fontSize: 9.5, fontFamily: "Helvetica-Bold", color: cores.lima },
  totalGeralValor: { fontSize: 9.5, fontFamily: "Helvetica-Bold", color: "#ffffff" },
  avisos: { marginBottom: 12 },
  avisoLinha: { flexDirection: "row", gap: 5, marginBottom: 3 },
  avisoBolinha: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: cores.lima, marginTop: 3.5 },
  avisoTexto: { fontSize: 7.5, color: cores.muted, flex: 1 },
  aprovacaoBloco: { backgroundColor: cores.bgMuted, borderRadius: 6, padding: 10, marginBottom: 10 },
  aprovacaoTitulo: { fontSize: 8.5, fontFamily: "Helvetica-Bold", marginBottom: 6 },
  checkRow: { flexDirection: "row", gap: 16 },
  checkItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  checkBox: { width: 9, height: 9, borderRadius: 2, borderWidth: 1, borderColor: cores.muted },
  checkLabel: { fontSize: 8 },
  assinaturas: { flexDirection: "row", gap: 40, marginTop: 14 },
  assinaturaLinha: { flex: 1, borderTopWidth: 1, borderTopColor: cores.texto, paddingTop: 4 },
  assinaturaTexto: { fontSize: 7.5, color: cores.muted },
  footer: {
    position: "absolute",
    bottom: 18,
    left: 28,
    right: 28,
    textAlign: "center",
    fontSize: 6.5,
    color: cores.muted,
    borderTopWidth: 1,
    borderTopColor: cores.borda,
    paddingTop: 7,
  },
});

function formatCurrencyPdf(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function Campo({ label, valor }: { label: string; valor: string | number | null | undefined }) {
  return (
    <View style={styles.campo}>
      <Text style={styles.campoLabel}>{label}</Text>
      <Text style={styles.campoValor}>{valor || "—"}</Text>
    </View>
  );
}

function SectionHeader({ numero, titulo }: { numero: number; titulo: string }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionBadge}>
        <Text style={styles.sectionBadgeTexto}>{numero}</Text>
      </View>
      <Text style={styles.sectionTitulo}>{titulo}</Text>
    </View>
  );
}

export function OrcamentoVoltlabPdf({
  orcamento,
  itens,
  config,
  clienteNome,
  clienteTelefone,
  clienteCidadeUf,
  laudoNumero,
}: {
  orcamento: Orcamento;
  itens: OrcamentoItem[];
  config: ConfiguracaoUnidade;
  clienteNome: string;
  clienteTelefone: string | null;
  clienteCidadeUf: string | null;
  laudoNumero: number | null;
}) {
  const subtotal = itens.reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
  const total = Math.max(0, subtotal - orcamento.desconto);
  const mostrarComparacao = orcamento.valor_bateria_nova != null;

  return (
    <Document title={`Orcamento-VoltLab-${numeroOrcamento(orcamento)}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.marcaBloco}>
            {config.logo_url ? (
              // eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf/renderer's Image, não o <img> do HTML
              <Image src={config.logo_url} style={styles.logo} />
            ) : (
              <View style={styles.logoPlaceholder}>
                <Text style={styles.logoPlaceholderTexto}>V</Text>
              </View>
            )}
            <View>
              <Text style={styles.wordmark}>
                VOLT<Text style={styles.wordmarkLab}>LAB</Text>
              </Text>
              <Text style={styles.wordmarkSub}>BRASIL</Text>
            </View>
          </View>
          <View style={styles.tituloBloco}>
            <Text style={styles.titulo}>ORÇAMENTO</Text>
            <Text style={styles.subtitulo}>MANUTENÇÃO DE BATERIAS DE LÍTIO</Text>
          </View>
        </View>
        <View style={styles.faixa} />

        <View style={styles.content}>
          <View style={styles.infoBarra}>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Nº do orçamento</Text>
              <Text style={styles.infoValor}>#{numeroOrcamento(orcamento)}</Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Data</Text>
              <Text style={styles.infoValor}>{formatDatePdf(orcamento.created_at)}</Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Válido até</Text>
              <Text style={styles.infoValor}>{formatDatePdf(orcamento.data_validade)}</Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Laudo de referência</Text>
              <Text style={styles.infoValor}>{laudoNumero != null ? `#${String(laudoNumero).padStart(4, "0")}` : "—"}</Text>
            </View>
          </View>

          <SectionHeader numero={1} titulo="Cliente" />
          <View style={styles.grid}>
            <Campo label="Nome / Empresa" valor={clienteNome} />
            <Campo label="WhatsApp / Telefone" valor={clienteTelefone} />
            <Campo label="Cidade / UF" valor={clienteCidadeUf} />
          </View>

          <SectionHeader numero={2} titulo="Bateria e Diagnóstico" />
          <View style={styles.grid}>
            <Campo label="Equipamento" valor={orcamento.equipamento} />
            <Campo label="Bateria (tensão / capacidade / modelo)" valor={orcamento.bateria_resumo} />
          </View>
          <View style={styles.campoFull}>
            <Text style={styles.campoLabel}>Resumo do que encontramos no teste de bancada</Text>
            <View style={styles.campoCaixa}>
              <Text style={styles.campoValor}>{orcamento.resumo_diagnostico || "—"}</Text>
            </View>
          </View>

          <SectionHeader numero={3} titulo="Serviços e Peças" />
          <View style={styles.tabela}>
            <View style={styles.tabelaHeader}>
              <Text style={styles.thDescricao}>Descrição</Text>
              <Text style={styles.thQtd}>Qtd.</Text>
              <Text style={styles.thValor}>Valor unit. (R$)</Text>
              <Text style={styles.thValor}>Total (R$)</Text>
            </View>
            {itens.map((item) => (
              <View key={item.id} style={styles.tabelaRow}>
                <Text style={styles.tdDescricao}>{item.descricao}</Text>
                <Text style={styles.tdQtd}>{item.quantidade}</Text>
                <Text style={styles.tdValor}>{formatCurrencyPdf(item.valor_unitario)}</Text>
                <Text style={styles.tdValor}>{formatCurrencyPdf(item.quantidade * item.valor_unitario)}</Text>
              </View>
            ))}
            {itens.length === 0 && (
              <View style={styles.tabelaRow}>
                <Text style={styles.tdDescricao}>Nenhum item adicionado</Text>
              </View>
            )}
          </View>

          <View style={styles.rodapeTotais}>
            {mostrarComparacao ? (
              <View style={styles.compararCaixa}>
                <Text style={styles.compararTitulo}>Compare com uma bateria nova</Text>
                <Text style={styles.compararSub}>Valor de referência de uma bateria nova equivalente:</Text>
                <Text style={styles.compararValor}>{formatCurrencyPdf(orcamento.valor_bateria_nova ?? 0)}</Text>
              </View>
            ) : orcamento.observacoes ? (
              <View style={styles.observacoesCaixa}>
                <Text style={styles.campoLabel}>Observações</Text>
                <Text style={styles.campoValor}>{orcamento.observacoes}</Text>
              </View>
            ) : (
              <View />
            )}
            <View style={styles.totaisBloco}>
              <View style={styles.totalLinha}>
                <Text style={styles.totalLabel}>Subtotal</Text>
                <Text style={styles.totalValor}>{formatCurrencyPdf(subtotal)}</Text>
              </View>
              <View style={styles.totalLinha}>
                <Text style={styles.totalLabel}>Desconto</Text>
                <Text style={styles.totalValor}>- {formatCurrencyPdf(orcamento.desconto)}</Text>
              </View>
              <View style={styles.totalGeralLinha}>
                <Text style={styles.totalGeralLabel}>TOTAL</Text>
                <Text style={styles.totalGeralValor}>{formatCurrencyPdf(total)}</Text>
              </View>
            </View>
          </View>

          <SectionHeader numero={4} titulo="Condições" />
          <View style={styles.grid}>
            <Campo label="Prazo de execução" valor={orcamento.prazo_execucao} />
            <Campo label="Garantia" valor={orcamento.garantia} />
            <Campo label="Forma de pagamento" valor={orcamento.forma_pagamento} />
            <Campo label="Retirada / Envio" valor={orcamento.retirada_envio} />
          </View>

          <View style={styles.avisos}>
            <View style={styles.avisoLinha}>
              <View style={styles.avisoBolinha} />
              <Text style={styles.avisoTexto}>Nenhum serviço é feito sem a sua aprovação.</Text>
            </View>
            <View style={styles.avisoLinha}>
              <View style={styles.avisoBolinha} />
              <Text style={styles.avisoTexto}>Toda bateria é devolvida depois de um novo teste de capacidade na bancada.</Text>
            </View>
            <View style={styles.avisoLinha}>
              <View style={styles.avisoBolinha} />
              <Text style={styles.avisoTexto}>Se o conserto não compensar, a gente te fala antes.</Text>
            </View>
          </View>

          <View style={styles.aprovacaoBloco}>
            <Text style={styles.aprovacaoTitulo}>Aprovação do cliente</Text>
            <View style={styles.checkRow}>
              <View style={styles.checkItem}>
                <View style={styles.checkBox} />
                <Text style={styles.checkLabel}>Aprovo este orçamento</Text>
              </View>
              <View style={styles.checkItem}>
                <View style={styles.checkBox} />
                <Text style={styles.checkLabel}>Não aprovo (devolver a bateria)</Text>
              </View>
            </View>
          </View>
          <View style={styles.assinaturas}>
            <View style={styles.assinaturaLinha}>
              <Text style={styles.assinaturaTexto}>Nome e assinatura</Text>
            </View>
            <View style={styles.assinaturaLinha}>
              <Text style={styles.assinaturaTexto}>Data</Text>
            </View>
          </View>
        </View>

        <Text style={styles.footer}>
          {config.nome_empresa || "VOLTLAB BRASIL"}
          {config.telefone ? `  ·  WhatsApp ${config.telefone}` : ""}
          {"  ·  @voltlabbrasil"}
          {config.endereco ? `  ·  ${config.endereco}` : ""}
          {"\nAtendemos clientes em todo o Brasil."}
        </Text>
      </Page>
    </Document>
  );
}
