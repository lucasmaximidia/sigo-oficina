import { ETIQUETA_LARGURA } from "./etiqueta-image";
import { formatPhoneBR } from "@/lib/utils";
import type { ConfiguracaoUnidade, EtiquetaTipoConfig } from "@/types";

// Logo em silhueta (raio + "VOLTLAB BRASIL"), usada só como fallback quando a
// unidade ainda não configurou a imagem do logo em Configurações > Etiquetas
// — nunca o ícone genérico de oficina (IconLavadora não faz sentido aqui).
export function LogoFallbackVoltlab({ alturaPx }: { alturaPx: number }) {
  const alturaRaio = Math.min(alturaPx * 0.6, 48);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <svg width={alturaRaio * 0.75} height={alturaRaio} viewBox="0 0 24 32" fill="none">
          <path d="M13.2 1 2 18.4h7.2L8.4 31l12.4-18.6h-7.6L13.2 1Z" fill="#000000" />
        </svg>
        <span style={{ fontSize: alturaRaio * 0.85, fontWeight: 700, letterSpacing: 0.5 }}>VOLTLAB</span>
      </div>
      <span style={{ fontSize: alturaRaio * 0.3, fontWeight: 700, letterSpacing: 3 }}>BRASIL</span>
    </div>
  );
}

// Etiqueta de O.S. exclusiva da VoltLab — layout próprio, diferente do
// genérico usado pela Oficina (EtiquetaOsImage): canhoto com borda pro nº da
// O.S., equipamento em destaque, e rodapé fixo com o contato da VoltLab.
// Não usa o sistema de campos configuráveis (campoConfig.campos) — a ordem e
// o estilo de cada bloco são fixos por design; só altura, logo e sua altura
// continuam vindo da config salva (mesma usada pelo layout da Oficina).
export function EtiquetaOsImageVoltlab({
  config,
  campoConfig,
  numero,
  clienteNome,
  clienteTelefone,
  problema,
  equipamentoTipo,
  equipamentoMarcaModelo,
  dataEntrada,
}: {
  config: Pick<ConfiguracaoUnidade, "etiqueta_logo_url" | "telefone">;
  campoConfig: EtiquetaTipoConfig;
  numero: number;
  clienteNome: string;
  clienteTelefone: string | null;
  problema: string;
  equipamentoTipo: string;
  equipamentoMarcaModelo: string | null;
  dataEntrada: string;
}) {
  const alturaTotal = campoConfig.alturaMm * 10;
  const logoAlturaPx = campoConfig.logoAlturaPx;

  return (
    <div
      style={{
        width: ETIQUETA_LARGURA,
        height: alturaTotal,
        display: "flex",
        flexDirection: "column",
        background: "#ffffff",
        color: "#000000",
        fontFamily: "Sora",
        padding: "18px 22px 16px",
        gap: 14,
      }}
    >
      {campoConfig.mostrarLogo && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            height: logoAlturaPx,
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          {config.etiqueta_logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={config.etiqueta_logo_url}
              style={{ width: "100%", height: logoAlturaPx, objectFit: "contain" }}
              alt=""
            />
          ) : (
            <LogoFallbackVoltlab alturaPx={logoAlturaPx} />
          )}
        </div>
      )}

      {campoConfig.mostrarLogo && <div style={{ display: "flex", height: 3, background: "#000000", flexShrink: 0 }} />}

      {/* Nº da O.S. (com borda, estilo canhoto) + data de entrada */}
      <div style={{ display: "flex", alignItems: "stretch", gap: 12, flexShrink: 0 }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            border: "3px solid #000000",
            borderRadius: 10,
            padding: "8px 12px",
          }}
        >
          <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: 1.5 }}>ORDEM DE SERVIÇO</span>
          <span style={{ fontSize: 40, fontWeight: 700, lineHeight: 1.05 }}>{`Nº ${String(numero).padStart(4, "0")}`}</span>
        </div>
        <div style={{ width: 140, display: "flex", flexDirection: "column", justifyContent: "center", gap: 2 }}>
          <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: 1.5 }}>ENTRADA</span>
          <span style={{ fontSize: 22, fontWeight: 700 }}>{dataEntrada}</span>
        </div>
      </div>

      {/* Equipamento: o dado mais importante pro produto físico */}
      <div style={{ display: "flex", flexDirection: "column", gap: 3, flexShrink: 0 }}>
        <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: 1.5 }}>EQUIPAMENTO</span>
        <span style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.15 }}>{equipamentoTipo}</span>
        {equipamentoMarcaModelo && <span style={{ fontSize: 23, fontWeight: 700 }}>{equipamentoMarcaModelo}</span>}
      </div>

      <div style={{ display: "flex", height: 2, background: "#000000", flexShrink: 0 }} />

      {/* Cliente */}
      <div style={{ display: "flex", flexDirection: "column", gap: 3, flexShrink: 0 }}>
        <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: 1.5 }}>CLIENTE</span>
        <span style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.15 }}>{clienteNome}</span>
        {clienteTelefone && <span style={{ fontSize: 24, fontWeight: 700 }}>{clienteTelefone}</span>}
      </div>

      {/* Defeito relatado: única caixa com borda, estica até o fim da etiqueta */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          gap: 4,
          border: "3px solid #000000",
          borderRadius: 12,
          padding: "10px 14px",
        }}
      >
        <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: 1.5 }}>DEFEITO RELATADO</span>
        <span style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.35 }}>{problema}</span>
      </div>

      {/* Rodapé: contato fixo da VoltLab, igual ao usado no laudo/orçamento */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          borderTop: "3px solid #000000",
          paddingTop: 8,
          flexShrink: 0,
        }}
      >
        {config.telefone && (
          <span style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>{formatPhoneBR(config.telefone)}</span>
        )}
        {config.telefone && <span style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>·</span>}
        <span style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>@voltlabbrasil</span>
      </div>
    </div>
  );
}
