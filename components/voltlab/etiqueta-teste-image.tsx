import { ETIQUETA_LARGURA } from "@/components/ordens-servico/etiqueta-image";
import { LogoFallbackVoltlab } from "@/components/ordens-servico/etiqueta-image-voltlab";
import { formatarConfiguracaoBateria, RESULTADO_LABEL, TIPO_BATERIA_LABEL } from "@/lib/voltlab-testes";
import { formatDate, formatarDuracao } from "@/lib/utils";
import type { VoltlabTesteQuimica, VoltlabTesteResultado, VoltlabTesteTipoBateria } from "@/types/database";

export const ETIQUETA_TESTE_ALTURA = 800; // 80mm a 10px/mm (mesma escala das demais etiquetas)

const QUIMICA_LABEL: Record<VoltlabTesteQuimica, string> = { "li-ion": "Li-ion", lifepo4: "LiFePO4" };

// Monocromática (impressora térmica): só preto sólido sobre fundo branco,
// nada de cinza/degradê nem áreas pretas grandes (ver seção 5 do spec do
// testador). O símbolo do resultado e o anel de saúde são só contorno.
const RESULTADO_SIMBOLO: Record<VoltlabTesteResultado, string> = {
  aprovada: "✓",
  atencao: "!",
  reprovada: "✗",
  incompleto: "–",
};

export function EtiquetaTesteImage({
  logoUrl,
  numeroLabel,
  clienteNome,
  tipoBateria,
  quimica,
  serie,
  paralelo,
  capNominalAh,
  capMedidaAh,
  energiaWh,
  duracaoS,
  correnteA,
  saudePct,
  resultado,
  batResMohm,
  dataTeste,
  tecnico,
  qrCodeDataUrl,
}: {
  logoUrl: string | null;
  numeroLabel: string;
  clienteNome: string;
  tipoBateria: VoltlabTesteTipoBateria | null;
  quimica: VoltlabTesteQuimica | null;
  serie: number | null;
  paralelo: number | null;
  capNominalAh: number | null;
  capMedidaAh: number | null;
  energiaWh: number | null;
  duracaoS: number | null;
  correnteA: number | null;
  saudePct: number | null;
  resultado: VoltlabTesteResultado | null;
  batResMohm: number | null;
  dataTeste: string;
  tecnico: string;
  qrCodeDataUrl: string;
}) {
  const configuracao = formatarConfiguracaoBateria(serie, paralelo);

  return (
    <div
      style={{
        width: ETIQUETA_LARGURA,
        height: ETIQUETA_TESTE_ALTURA,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "#ffffff",
        color: "#000000",
        fontFamily: "Sora",
        padding: "20px 26px 18px",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", width: "100%", justifyContent: "center", height: 64 }}>
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} style={{ height: 64, objectFit: "contain" }} alt="" />
        ) : (
          <LogoFallbackVoltlab alturaPx={64} />
        )}
      </div>

      <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: 1.5 }}>TESTE DE CAPACIDADE</span>
      <div style={{ display: "flex", height: 2, width: "100%", background: "#000000" }} />

      <span style={{ fontSize: 20, fontWeight: 700, textAlign: "center" }}>
        {numeroLabel} · {clienteNome}
      </span>

      <span style={{ fontSize: 16, textAlign: "center", color: "#000000" }}>
        {tipoBateria ? TIPO_BATERIA_LABEL[tipoBateria] : "—"}
        {quimica ? ` · ${QUIMICA_LABEL[quimica]}` : ""}
        {configuracao ? ` · ${configuracao}` : ""}
        {capNominalAh != null ? ` · ${capNominalAh.toLocaleString("pt-BR")} Ah` : ""}
      </span>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, marginTop: 4 }}>
        <span style={{ fontSize: 44, fontWeight: 700, lineHeight: 1 }}>
          {capMedidaAh != null ? `${capMedidaAh.toFixed(2)} Ah` : "—"}
        </span>
        <span style={{ fontSize: 16, color: "#000000" }}>
          {energiaWh != null ? `${energiaWh.toFixed(1)} Wh` : "—"}
          {duracaoS != null ? ` · ${formatarDuracao(duracaoS)}` : ""}
          {correnteA != null ? ` · ${correnteA} A` : ""}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 6 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 110,
            height: 110,
            borderRadius: 55,
            border: "4px solid #000000",
          }}
        >
          <span style={{ fontSize: 30, fontWeight: 700 }}>{saudePct != null ? `${saudePct.toFixed(0)}%` : "—"}</span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 2,
            padding: "10px 18px",
            border: "4px solid #000000",
            borderRadius: 12,
          }}
        >
          <span style={{ fontSize: 28, fontWeight: 700 }}>{resultado ? RESULTADO_SIMBOLO[resultado] : "?"}</span>
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: 1 }}>
            {resultado ? RESULTADO_LABEL[resultado].toUpperCase() : "—"}
          </span>
        </div>
      </div>

      <span style={{ fontSize: 14, textAlign: "center", marginTop: 4 }}>
        {batResMohm != null ? `${batResMohm} mΩ · ` : ""}
        {formatDate(dataTeste)} · {tecnico}
      </span>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, marginTop: 4 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qrCodeDataUrl} width={150} height={150} alt="" />
        <span style={{ fontSize: 12 }}>Laudo completo no QR code</span>
      </div>

      <span style={{ fontSize: 12, color: "#000000", marginTop: "auto" }}>@voltlabbrasil · uma empresa Casa dos Reparos</span>
    </div>
  );
}
