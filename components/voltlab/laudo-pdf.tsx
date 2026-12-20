import { Document, Page, View, Text, Image, StyleSheet, Svg, Polyline, Line } from "@react-pdf/renderer";
import { formatDate as formatDatePdf } from "@/lib/utils";
import type { VoltlabLaudo, ConfiguracaoUnidade } from "@/types";

export interface LeituraCurva {
  t_s: number;
  tensao_v: number | null;
}

// Teste dinâmico/rápido (COMPLEMENTO v3.1/v3.3) — campos que alimentam a
// seção "Comportamento sob carga", quando a OS também tiver esse teste.
export interface TesteDinamicoPdfData {
  ir_mohm: number | null;
  ir_incerteza_mohm: number | null;
  queda_1c_cel_v: number | null;
  classe_resistencia: string | null;
  queda_max_v: number | null;
  corrente_min_a: number | null;
  corrente_max_a: number | null;
  tensao_recuperacao_v: number | null;
  bms_cortou: boolean;
  bms_corrente_a: number | null;
}

// Satori/react-pdf não tem limite técnico de pontos, mas um teste de
// algumas horas (~5s por leitura) pode passar de mil pontos — reduz pra no
// máximo 250 (sempre incluindo o primeiro e o último) só pra manter o SVG
// leve, sem perder o formato da curva.
function reduzirLeituras(leituras: LeituraCurva[], maxPontos = 250): LeituraCurva[] {
  if (leituras.length <= maxPontos) return leituras;
  const passo = Math.ceil(leituras.length / maxPontos);
  const reduzidas = leituras.filter((_, i) => i % passo === 0);
  const ultima = leituras[leituras.length - 1];
  if (reduzidas[reduzidas.length - 1] !== ultima) reduzidas.push(ultima);
  return reduzidas;
}

const cores = {
  lima: "#b6f23a",
  preto: "#0e1316",
  texto: "#14181a",
  muted: "#6b7680",
  borda: "#dfe3df",
  bgMuted: "#f1f3ee",
  critica: "#e5533d",
  regular: "#f2b33a",
  boa: "#4caf3a",
};

const styles = StyleSheet.create({
  page: { padding: 0, fontSize: 9, color: cores.texto, fontFamily: "Helvetica" },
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
  titulo: { fontSize: 15, fontFamily: "Helvetica-Bold", color: "#ffffff" },
  subtitulo: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: cores.lima, marginTop: 2, letterSpacing: 0.5 },
  pagina: { fontSize: 6.5, color: "#9aa5ad", marginTop: 3 },
  faixa: { height: 4, backgroundColor: cores.lima },
  infoBarra: {
    flexDirection: "row",
    backgroundColor: cores.bgMuted,
    borderRadius: 6,
    marginTop: 18,
    marginBottom: 14,
    padding: 10,
    gap: 16,
  },
  infoCol: { flex: 1 },
  infoLabel: { fontSize: 6.5, fontFamily: "Helvetica-Bold", color: cores.muted, textTransform: "uppercase", letterSpacing: 0.3 },
  infoValor: { fontSize: 9.5, fontFamily: "Helvetica-Bold", marginTop: 2 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 4, marginBottom: 9 },
  sectionBadge: {
    width: 15,
    height: 15,
    borderRadius: 4,
    backgroundColor: cores.lima,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionBadgeTexto: { fontSize: 8, fontFamily: "Helvetica-Bold", color: cores.preto },
  sectionTitulo: { fontSize: 10.5, fontFamily: "Helvetica-Bold" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 12 },
  campo: { flex: 1, minWidth: 110 },
  campoFull: { width: "100%" },
  campoLabel: { fontSize: 6.5, fontFamily: "Helvetica-Bold", color: cores.muted, textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 3 },
  campoValor: { fontSize: 9.5, color: cores.texto },
  campoCaixa: { backgroundColor: cores.bgMuted, borderRadius: 5, padding: 8, minHeight: 20 },
  checkRow: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginBottom: 10 },
  checkItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  checkBox: { width: 9, height: 9, borderRadius: 2, borderWidth: 1, borderColor: cores.muted },
  checkBoxOn: { backgroundColor: cores.preto, borderColor: cores.preto },
  checkLabel: { fontSize: 8 },
  destaqueRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  destaqueCaixa: { flex: 1, backgroundColor: cores.bgMuted, borderRadius: 6, padding: 9 },
  destaqueCaixaEscura: { flex: 1, backgroundColor: cores.preto, borderRadius: 6, padding: 9 },
  destaqueLabel: { fontSize: 6.5, fontFamily: "Helvetica-Bold", color: cores.muted, textTransform: "uppercase", letterSpacing: 0.3 },
  destaqueLabelClaro: { fontSize: 6.5, fontFamily: "Helvetica-Bold", color: "#9aa5ad", textTransform: "uppercase", letterSpacing: 0.3 },
  destaqueValor: { fontSize: 15, fontFamily: "Helvetica-Bold", marginTop: 4 },
  destaqueValorClaro: { fontSize: 18, fontFamily: "Helvetica-Bold", color: cores.lima, marginTop: 4 },
  saudeBarra: { flexDirection: "row", borderRadius: 5, overflow: "hidden", marginTop: 4 },
  saudeSeg: { flex: 1, padding: 7 },
  saudeSegTitulo: { fontSize: 8, fontFamily: "Helvetica-Bold", color: "#ffffff" },
  saudeSegSub: { fontSize: 6.5, color: "#ffffff", marginTop: 1 },
  saudeMarcador: { fontSize: 7, fontFamily: "Helvetica-Bold", color: "#ffffff", marginTop: 4 },
  tabela: { borderWidth: 1, borderColor: cores.borda, borderRadius: 4, overflow: "hidden", flex: 1 },
  tabelaHeader: { flexDirection: "row", backgroundColor: cores.preto, paddingVertical: 4, paddingHorizontal: 6 },
  tabelaHeaderTexto: { flex: 1, fontSize: 6.5, fontFamily: "Helvetica-Bold", color: "#ffffff", textTransform: "uppercase" },
  tabelaRow: { flexDirection: "row", paddingVertical: 4, paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: cores.borda },
  tabelaCelula: { flex: 1, fontSize: 8 },
  duasColunas: { flexDirection: "row", gap: 10 },
  conclusaoRow: { flexDirection: "row", gap: 8, marginTop: 4, marginBottom: 14 },
  conclusaoCaixa: { flex: 1, borderRadius: 6, padding: 8, borderWidth: 1.5, borderColor: cores.borda },
  conclusaoCaixaAtiva: { borderColor: cores.preto, backgroundColor: cores.bgMuted },
  conclusaoTitulo: { fontSize: 8.5, fontFamily: "Helvetica-Bold" },
  conclusaoSub: { fontSize: 6.5, color: cores.muted, marginTop: 2 },
  assinaturas: { flexDirection: "row", gap: 40, marginTop: 30 },
  assinaturaLinha: { flex: 1, borderTopWidth: 1, borderTopColor: cores.texto, paddingTop: 4 },
  assinaturaTexto: { fontSize: 7.5, color: cores.muted, textAlign: "center" },
  disclaimer: { fontSize: 7, color: cores.muted, textAlign: "center", marginTop: 14 },
  avisoCaixa: {
    backgroundColor: "#fdf4e3",
    borderWidth: 1,
    borderColor: cores.regular,
    borderRadius: 5,
    padding: 8,
    marginBottom: 10,
  },
  avisoTexto: { fontSize: 7.5, color: "#7a4d10" },
  conclusoesLista: { marginBottom: 10, gap: 4 },
  conclusaoItemRow: { flexDirection: "row", alignItems: "flex-start", gap: 5 },
  conclusaoItemBolinha: { width: 5, height: 5, borderRadius: 2.5, marginTop: 3 },
  conclusaoItemTexto: { fontSize: 8.5, flex: 1 },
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

function Campo({ label, valor }: { label: string; valor: string | number | null | undefined }) {
  const temValor = valor === 0 || Boolean(valor);
  return (
    <View style={styles.campo}>
      <Text style={styles.campoLabel}>{label}</Text>
      <Text style={styles.campoValor}>{temValor ? valor : "—"}</Text>
    </View>
  );
}

function Checkbox({ checked, label }: { checked: boolean; label: string }) {
  return (
    <View style={styles.checkItem}>
      <View style={[styles.checkBox, checked ? styles.checkBoxOn : undefined]} />
      <Text style={styles.checkLabel}>{label}</Text>
    </View>
  );
}

// Evidência visual da descarga (tensão × tempo), com linha tracejada na
// tensão de corte — mesmo espírito do gráfico ao vivo (ver
// components/voltlab/curva-descarga-chart.tsx), mas em SVG estático do
// @react-pdf/renderer em vez de interativo.
function CurvaDescarga({ leituras, corteV }: { leituras: LeituraCurva[]; corteV: number | null }) {
  const validas = reduzirLeituras(leituras).filter(
    (p): p is { t_s: number; tensao_v: number } => p.tensao_v !== null
  );
  if (validas.length < 2) return null;

  const w = 500;
  const h = 110;
  const padL = 30;
  const padR = 6;
  const padT = 6;
  const padB = 14;
  const areaW = w - padL - padR;
  const areaH = h - padT - padB;

  const tMin = validas[0].t_s;
  const tMax = validas[validas.length - 1].t_s;
  const tensoes = validas.map((p) => p.tensao_v);
  const vMinDados = Math.min(...tensoes, corteV ?? Infinity);
  const vMaxDados = Math.max(...tensoes);
  const folga = Math.max((vMaxDados - vMinDados) * 0.08, 0.1);
  const vMin = vMinDados - folga;
  const vMax = vMaxDados + folga;

  const x = (t: number) => padL + (tMax > tMin ? ((t - tMin) / (tMax - tMin)) * areaW : 0);
  const y = (v: number) => padT + areaH - ((v - vMin) / (vMax - vMin)) * areaH;

  const pontos = validas.map((p) => `${x(p.t_s).toFixed(1)},${y(p.tensao_v).toFixed(1)}`).join(" ");

  return (
    <View style={[styles.campoFull, { marginBottom: 12 }]}>
      <Text style={styles.campoLabel}>Curva de descarga (tensão × tempo)</Text>
      <View style={{ borderWidth: 1, borderColor: cores.borda, borderRadius: 5, padding: 4 }}>
        <Svg width={w} height={h}>
          <Line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke={cores.borda} strokeWidth={1} />
          <Line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke={cores.borda} strokeWidth={1} />
          {corteV != null && corteV >= vMin && corteV <= vMax && (
            <Line x1={padL} y1={y(corteV)} x2={w - padR} y2={y(corteV)} stroke={cores.critica} strokeWidth={1} strokeDasharray="3,2" />
          )}
          <Polyline points={pontos} fill="none" stroke={cores.preto} strokeWidth={1.5} />
        </Svg>
      </View>
    </View>
  );
}

function Marca({ config }: { config: ConfiguracaoUnidade }) {
  return (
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
  );
}

function Rodape({ config }: { config: ConfiguracaoUnidade }) {
  return (
    <Text style={styles.footer}>
      {config.nome_empresa || "VOLTLAB BRASIL"}
      {config.telefone ? `  ·  WhatsApp ${config.telefone}` : ""}
      {"  ·  @voltlabbrasil"}
      {config.endereco ? `  ·  ${config.endereco}` : ""}
      {"\nAtendemos clientes em todo o Brasil."}
    </Text>
  );
}

function formatTempo(segundos: number | null) {
  if (segundos == null) return "—";
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = segundos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const ENCERRADO_POR_LABEL: Record<string, string> = {
  corte_tensao: "Tensão de corte da carga eletrônica (normal)",
  protecao_bms: "Proteção da BMS (corte antes da hora)",
  outro: "Outro",
};

const CONCLUSAO_INFO: Record<string, { titulo: string; sub: string }> = {
  aprovada: { titulo: "APROVADA", sub: "Pronta para uso" },
  com_ressalvas: { titulo: "COM RESSALVAS", sub: "Usar com acompanhamento" },
  reparo: { titulo: "REPARO", sub: "Conserto recomendado" },
  substituicao: { titulo: "SUBSTITUIÇÃO", sub: "Não compensa consertar" },
};

const CLASSE_RESISTENCIA_LABEL: Record<string, string> = {
  boa: "Boa",
  elevada: "Elevada",
  alta: "Alta",
};

const NIVEL_CONCLUSAO_COR: Record<string, string> = {
  ok: cores.boa,
  atencao: cores.regular,
  problema: cores.critica,
  info: cores.muted,
};

export function LaudoPdf({
  laudo,
  config,
  clienteNome,
  clienteTelefone,
  clienteCidadeUf,
  leituras = [],
  tensaoRecuperacaoCapacidade = null,
  carregadaNoInicio = null,
  conclusoes = null,
  testeDinamico = null,
}: {
  laudo: VoltlabLaudo;
  config: ConfiguracaoUnidade;
  clienteNome: string;
  clienteTelefone: string | null;
  clienteCidadeUf: string | null;
  leituras?: LeituraCurva[];
  tensaoRecuperacaoCapacidade?: number | null;
  carregadaNoInicio?: boolean | null;
  conclusoes?: { texto: string; nivel: string }[] | null;
  testeDinamico?: TesteDinamicoPdfData | null;
}) {
  const equipamentoLabel =
    laudo.equipamento_tipo === "outro" ? laudo.equipamento_tipo_outro || "Outro" : laudo.equipamento_tipo;

  const percentualNominal =
    laudo.capacidade_medida != null && laudo.capacidade_nominal && laudo.capacidade_nominal > 0
      ? (laudo.capacidade_medida / laudo.capacidade_nominal) * 100
      : null;

  const saude: "critica" | "regular" | "boa" | null =
    percentualNominal == null ? null : percentualNominal < 60 ? "critica" : percentualNominal < 80 ? "regular" : "boa";

  const grupos = laudo.grupos ?? [];
  const colEsquerda = grupos.slice(0, 10);
  const colDireita = grupos.slice(10, 20);

  return (
    <Document title={`Laudo-${laudo.numero}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Marca config={config} />
          <View style={styles.tituloBloco}>
            <Text style={styles.titulo}>LAUDO TÉCNICO DE BATERIA</Text>
            <Text style={styles.subtitulo}>TESTE DE CAPACIDADE REALIZADO NA BANCADA</Text>
            <Text style={styles.pagina}>Página 1 de 2</Text>
          </View>
        </View>
        <View style={styles.faixa} />

        <View style={styles.content}>
          <View style={styles.infoBarra}>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Nº do Laudo</Text>
              <Text style={styles.infoValor}>#{String(laudo.numero).padStart(4, "0")}</Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Data do teste</Text>
              <Text style={styles.infoValor}>{formatDatePdf(laudo.data_teste)}</Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Data de entrada</Text>
              <Text style={styles.infoValor}>{laudo.data_entrada ? formatDatePdf(laudo.data_entrada) : "—"}</Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Responsável técnico</Text>
              <Text style={styles.infoValor}>{laudo.responsavel_tecnico || "—"}</Text>
            </View>
          </View>

          <SectionHeader numero={1} titulo="Cliente" />
          <View style={styles.grid}>
            <Campo label="Nome / Empresa" valor={clienteNome} />
            <Campo label="WhatsApp / Telefone" valor={clienteTelefone} />
            <Campo label="Cidade / UF" valor={clienteCidadeUf} />
          </View>

          <SectionHeader numero={2} titulo="Bateria" />
          <View style={styles.checkRow}>
            <Checkbox checked={laudo.equipamento_tipo === "Bicicleta Elétrica"} label="Bike elétrica" />
            <Checkbox checked={laudo.equipamento_tipo === "Scooter / Moto Elétrica"} label="Scooter / moto" />
            <Checkbox checked={laudo.equipamento_tipo === "Patinete Elétrico"} label="Patinete" />
            <Checkbox checked={laudo.equipamento_tipo === "Ferramenta"} label="Ferramenta" />
            <Checkbox checked={laudo.equipamento_tipo === "outro"} label={`Outro: ${laudo.equipamento_tipo === "outro" ? laudo.equipamento_tipo_outro || "" : ""}`} />
          </View>
          <View style={styles.grid}>
            <Campo label="Modelo / Referência" valor={laudo.modelo_referencia} />
            <Campo label="Nº de série" valor={laudo.numero_serie} />
            <Campo label="Configuração (ex.: 13S3P)" valor={laudo.configuracao} />
          </View>
          <View style={styles.grid}>
            <Campo label="Tensão nominal (V)" valor={laudo.tensao_nominal} />
            <Campo label="Capacidade nominal (Ah)" valor={laudo.capacidade_nominal} />
            <Campo label="Energia nominal (Wh)" valor={laudo.energia_nominal} />
            <Campo label="Tipo de célula" valor={laudo.tipo_celula} />
            <Campo label="Nº de células" valor={laudo.numero_celulas} />
          </View>
          <Text style={styles.campoLabel}>Inspeção visual (marque o que estiver OK)</Text>
          <View style={[styles.checkRow, { marginTop: 4 }]}>
            <Checkbox checked={laudo.inspecao_carcaca_integra} label="Carcaça íntegra" />
            <Checkbox checked={laudo.inspecao_conectores_ok} label="Conectores" />
            <Checkbox checked={laudo.inspecao_sem_estufamento} label="Sem estufamento" />
            <Checkbox checked={laudo.inspecao_sem_oxidacao} label="Sem oxidação / umidade" />
            <Checkbox checked={laudo.inspecao_sem_cheiro_aquecimento} label="Sem cheiro ou aquecimento" />
          </View>
          <View style={styles.campoFull}>
            <Text style={styles.campoLabel}>Defeito relatado pelo cliente</Text>
            <View style={styles.campoCaixa}>
              <Text style={styles.campoValor}>{laudo.defeito_relatado || "—"}</Text>
            </View>
          </View>

          <View style={{ marginTop: 14 }}>
            <SectionHeader numero={3} titulo="Teste de Capacidade" />
          </View>
          <Text style={[styles.campoLabel, { marginBottom: 8, textTransform: "none" }]}>
            Descarga controlada em carga eletrônica, com corrente constante, a partir da bateria com carga completa.
          </Text>
          {carregadaNoInicio === false && (
            <View style={styles.avisoCaixa}>
              <Text style={styles.avisoTexto}>
                Teste iniciado sem carga completa — a capacidade medida pode estar subestimada.
              </Text>
            </View>
          )}
          <View style={styles.grid}>
            <Campo label="Equipamento de teste" valor={laudo.equipamento_teste} />
            <Campo label="Modo" valor={laudo.modo_teste} />
            <Campo label="Corrente de descarga (A)" valor={laudo.corrente_descarga} />
            <Campo label="Tensão de corte (V)" valor={laudo.tensao_corte} />
          </View>
          <View style={styles.grid}>
            <Campo label="Tensão inicial (V)" valor={laudo.tensao_inicial} />
            <Campo label="Tensão final (corte) (V)" valor={laudo.tensao_final_repouso} />
            <Campo label="Tensão de recuperação (V)" valor={tensaoRecuperacaoCapacidade} />
            <Campo label="Resistência interna (miliohm)" valor={laudo.resistencia_interna} />
            <Campo label="Temperatura ambiente (°C)" valor={laudo.temperatura_ambiente} />
          </View>
          <View style={styles.destaqueRow}>
            <View style={styles.destaqueCaixa}>
              <Text style={styles.destaqueLabel}>Capacidade medida</Text>
              <Text style={styles.destaqueValor}>{laudo.capacidade_medida != null ? `${laudo.capacidade_medida} Ah` : "—"}</Text>
            </View>
            <View style={styles.destaqueCaixa}>
              <Text style={styles.destaqueLabel}>Energia medida</Text>
              <Text style={styles.destaqueValor}>{laudo.energia_medida != null ? `${laudo.energia_medida} Wh` : "—"}</Text>
            </View>
            <View style={styles.destaqueCaixa}>
              <Text style={styles.destaqueLabel}>Tempo de teste</Text>
              <Text style={styles.destaqueValor}>{formatTempo(laudo.tempo_teste_segundos)}</Text>
            </View>
            <View style={styles.destaqueCaixaEscura}>
              <Text style={styles.destaqueLabelClaro}>Do nominal</Text>
              <Text style={styles.destaqueValorClaro}>{percentualNominal != null ? `${percentualNominal.toFixed(0)}%` : "—"}</Text>
            </View>
          </View>

          <CurvaDescarga leituras={leituras} corteV={laudo.tensao_corte} />

          <Text style={[styles.campoLabel, { marginBottom: 5 }]}>O teste foi encerrado por</Text>
          <View style={[styles.checkRow, { marginBottom: 12 }]}>
            {(["corte_tensao", "protecao_bms", "outro"] as const).map((opcao) => (
              <Checkbox key={opcao} checked={laudo.teste_encerrado_por === opcao} label={ENCERRADO_POR_LABEL[opcao]} />
            ))}
          </View>

          <Text style={[styles.campoLabel, { marginBottom: 5 }]}>Saúde da bateria (capacidade medida ÷ nominal)</Text>
          <View style={styles.saudeBarra}>
            <View style={[styles.saudeSeg, { backgroundColor: cores.critica, flex: saude === "critica" ? 2 : 1 }]}>
              <Text style={styles.saudeSegTitulo}>CRÍTICA</Text>
              <Text style={styles.saudeSegSub}>abaixo de 60%</Text>
              {saude === "critica" && <Text style={styles.saudeMarcador}>✓ Esta bateria</Text>}
            </View>
            <View style={[styles.saudeSeg, { backgroundColor: cores.regular, flex: saude === "regular" ? 2 : 1 }]}>
              <Text style={styles.saudeSegTitulo}>REGULAR</Text>
              <Text style={styles.saudeSegSub}>60% a 79%</Text>
              {saude === "regular" && <Text style={styles.saudeMarcador}>✓ Esta bateria</Text>}
            </View>
            <View style={[styles.saudeSeg, { backgroundColor: cores.boa, flex: saude === "boa" ? 2 : 1 }]}>
              <Text style={styles.saudeSegTitulo}>BOA</Text>
              <Text style={styles.saudeSegSub}>80% ou mais</Text>
              {saude === "boa" && <Text style={styles.saudeMarcador}>✓ Esta bateria</Text>}
            </View>
          </View>
        </View>

        <Rodape config={config} />
      </Page>

      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Marca config={config} />
          <View style={styles.tituloBloco}>
            <Text style={styles.titulo}>LAUDO TÉCNICO DE BATERIA</Text>
            <Text style={styles.subtitulo}>TESTE DE CAPACIDADE REALIZADO NA BANCADA</Text>
            <Text style={styles.pagina}>Página 2 de 2</Text>
          </View>
        </View>
        <View style={styles.faixa} />

        <View style={styles.content}>
          <SectionHeader numero={4} titulo="Tensão e Resistência por Grupo" />
          <Text style={[styles.campoLabel, { marginBottom: 8, textTransform: "none" }]}>
            Grupos em série (S). Diferença grande entre grupos indica desbalanceamento ou célula fraca.
          </Text>
          {grupos.length === 0 ? (
            <Text style={styles.campoValor}>Nenhum grupo registrado.</Text>
          ) : (
            <View style={[styles.duasColunas, { marginBottom: 10 }]}>
              <View style={styles.tabela}>
                <View style={styles.tabelaHeader}>
                  <Text style={styles.tabelaHeaderTexto}>Grupo</Text>
                  <Text style={styles.tabelaHeaderTexto}>Cheia (V)</Text>
                  <Text style={styles.tabelaHeaderTexto}>Fim (V)</Text>
                  <Text style={styles.tabelaHeaderTexto}>Miliohm</Text>
                </View>
                {colEsquerda.map((g, i) => (
                  <View key={i} style={styles.tabelaRow}>
                    <Text style={styles.tabelaCelula}>{g.grupo}</Text>
                    <Text style={styles.tabelaCelula}>{g.cheia ?? "—"}</Text>
                    <Text style={styles.tabelaCelula}>{g.fim_teste ?? "—"}</Text>
                    <Text style={styles.tabelaCelula}>{g.miliohm ?? "—"}</Text>
                  </View>
                ))}
              </View>
              {colDireita.length > 0 && (
                <View style={styles.tabela}>
                  <View style={styles.tabelaHeader}>
                    <Text style={styles.tabelaHeaderTexto}>Grupo</Text>
                    <Text style={styles.tabelaHeaderTexto}>Cheia (V)</Text>
                    <Text style={styles.tabelaHeaderTexto}>Fim (V)</Text>
                    <Text style={styles.tabelaHeaderTexto}>Miliohm</Text>
                  </View>
                  {colDireita.map((g, i) => (
                    <View key={i} style={styles.tabelaRow}>
                      <Text style={styles.tabelaCelula}>{g.grupo}</Text>
                      <Text style={styles.tabelaCelula}>{g.cheia ?? "—"}</Text>
                      <Text style={styles.tabelaCelula}>{g.fim_teste ?? "—"}</Text>
                      <Text style={styles.tabelaCelula}>{g.miliohm ?? "—"}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
          <View style={styles.grid}>
            <Campo label="Maior tensão (V)" valor={laudo.maior_tensao} />
            <Campo label="Menor tensão (V)" valor={laudo.menor_tensao} />
            <Campo label="Diferença entre grupos (V)" valor={laudo.diferenca_grupos} />
          </View>

          {testeDinamico && (
            <View style={{ marginTop: 10 }}>
              <SectionHeader numero={5} titulo="Comportamento sob Carga" />
              <Text style={[styles.campoLabel, { marginBottom: 8, textTransform: "none" }]}>
                Teste dinâmico (degraus de corrente + pulsos) realizado na bancada, em complemento ao teste de capacidade.
              </Text>
              <View style={styles.destaqueRow}>
                <View style={styles.destaqueCaixa}>
                  <Text style={styles.destaqueLabel}>Resistência interna estimada</Text>
                  <Text style={styles.destaqueValor}>
                    {testeDinamico.ir_mohm != null
                      ? `${testeDinamico.ir_mohm}${testeDinamico.ir_incerteza_mohm != null ? ` ± ${testeDinamico.ir_incerteza_mohm}` : ""} mΩ`
                      : "—"}
                  </Text>
                </View>
                <View style={styles.destaqueCaixa}>
                  <Text style={styles.destaqueLabel}>Queda a 1C por célula</Text>
                  <Text style={styles.destaqueValor}>{testeDinamico.queda_1c_cel_v != null ? `${testeDinamico.queda_1c_cel_v} V` : "—"}</Text>
                  {testeDinamico.classe_resistencia && (
                    <Text style={styles.conclusaoSub}>Classe: {CLASSE_RESISTENCIA_LABEL[testeDinamico.classe_resistencia] ?? testeDinamico.classe_resistencia}</Text>
                  )}
                </View>
                <View style={styles.destaqueCaixa}>
                  <Text style={styles.destaqueLabel}>Corrente testada</Text>
                  <Text style={styles.destaqueValor}>
                    {testeDinamico.corrente_min_a != null && testeDinamico.corrente_max_a != null
                      ? `${testeDinamico.corrente_min_a}–${testeDinamico.corrente_max_a} A`
                      : "—"}
                  </Text>
                </View>
                <View style={testeDinamico.bms_cortou ? styles.destaqueCaixa : styles.destaqueCaixaEscura}>
                  <Text style={testeDinamico.bms_cortou ? styles.destaqueLabel : styles.destaqueLabelClaro}>Recuperação / BMS</Text>
                  <Text
                    style={[
                      testeDinamico.bms_cortou ? styles.destaqueValor : styles.destaqueValorClaro,
                      testeDinamico.bms_cortou ? { color: cores.critica } : undefined,
                    ]}
                  >
                    {testeDinamico.bms_cortou
                      ? `BMS cortou${testeDinamico.bms_corrente_a != null ? ` em ${testeDinamico.bms_corrente_a} A` : ""}`
                      : testeDinamico.tensao_recuperacao_v != null
                        ? `${testeDinamico.tensao_recuperacao_v} V`
                        : "—"}
                  </Text>
                </View>
              </View>
              <Text style={[styles.disclaimer, { textAlign: "left", marginTop: 0 }]}>
                Resistência interna: valor estimado pelo método de degraus de corrente; resolução limitada pela leitura de
                tensão do equipamento (0,1 V). Medida no pack completo (inclui células, soldas, fios e BMS).
              </Text>
              <Text style={[styles.disclaimer, { textAlign: "left", marginTop: 3 }]}>
                Queda a 1C por célula: até 0,15 V é considerado bom; acima de 0,30 V tende a fazer a bateria desligar
                sob carga mais pesada.
              </Text>
            </View>
          )}

          {conclusoes && conclusoes.length > 0 && (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.campoLabel}>Conclusões do teste de bancada</Text>
              <View style={styles.conclusoesLista}>
                {conclusoes.map((c, i) => (
                  <View key={i} style={styles.conclusaoItemRow}>
                    <View style={[styles.conclusaoItemBolinha, { backgroundColor: NIVEL_CONCLUSAO_COR[c.nivel] ?? cores.muted }]} />
                    <Text style={styles.conclusaoItemTexto}>{c.texto}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={{ marginTop: 10 }}>
            <SectionHeader numero={testeDinamico ? 6 : 5} titulo="Diagnóstico e Recomendação" />
          </View>
          <View style={styles.campoFull}>
            <Text style={styles.campoLabel}>O que encontramos</Text>
            <View style={styles.campoCaixa}>
              <Text style={styles.campoValor}>{laudo.o_que_encontramos || "—"}</Text>
            </View>
          </View>
          <View style={[styles.campoFull, { marginTop: 10 }]}>
            <Text style={styles.campoLabel}>Recomendação</Text>
            <View style={styles.campoCaixa}>
              <Text style={styles.campoValor}>{laudo.recomendacao || "—"}</Text>
            </View>
          </View>

          <Text style={[styles.campoLabel, { marginTop: 14, marginBottom: 6 }]}>Conclusão</Text>
          <View style={styles.conclusaoRow}>
            {(["aprovada", "com_ressalvas", "reparo", "substituicao"] as const).map((chave) => (
              <View key={chave} style={[styles.conclusaoCaixa, laudo.conclusao === chave ? styles.conclusaoCaixaAtiva : undefined]}>
                <Text style={styles.conclusaoTitulo}>{CONCLUSAO_INFO[chave].titulo}</Text>
                <Text style={styles.conclusaoSub}>{CONCLUSAO_INFO[chave].sub}</Text>
              </View>
            ))}
          </View>

          <View style={styles.assinaturas}>
            <View style={styles.assinaturaLinha}>
              <Text style={styles.assinaturaTexto}>Responsável técnico · VOLTLAB BRASIL</Text>
            </View>
            <View style={styles.assinaturaLinha}>
              <Text style={styles.assinaturaTexto}>Cliente (ciente do resultado)</Text>
            </View>
          </View>
          <Text style={styles.disclaimer}>
            Resultados válidos para a bateria e as condições de teste descritas, na data indicada.
          </Text>
          {equipamentoLabel && (
            <Text style={[styles.disclaimer, { marginTop: 2 }]}>Equipamento: {equipamentoLabel}</Text>
          )}
        </View>

        <Rodape config={config} />
      </Page>
    </Document>
  );
}
