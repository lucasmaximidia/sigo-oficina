import { FileX, Download } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/utils";
import { getContratoTexto } from "@/lib/locacao-contrato-texto";
import { ContratoAceiteForm } from "@/components/locacao/contrato-aceite-form";
import { identificarDispositivo } from "@/lib/user-agent";
import type { LocacaoTipoContrato } from "@/types";

export const dynamic = "force-dynamic";

const TIPO_LABEL: Record<string, string> = {
  scooter: "Scooter Elétrica",
  bicicleta: "Bicicleta Elétrica",
  quadriciclo: "Quadriciclo Elétrico Infantil",
};

const FORMA_LABEL: Record<string, string> = {
  pix: "PIX",
  cartao: "Cartão",
  dinheiro: "Dinheiro",
  transferencia: "Transferência",
};

const CAUCAO_FORMA_LABEL: Record<string, string> = { pix: "PIX", cartao: "cartão de crédito" };

export default async function ContratoLocacaoPublicoPage({
  params,
  searchParams,
}: {
  params: Promise<{ aluguelId: string }>;
  searchParams: Promise<{ erro?: string }>;
}) {
  const supabase = await createClient();
  const { aluguelId } = await params;
  const { erro } = await searchParams;

  // Página pública (acessada via QR code no contrato em PDF, sem login) —
  // mesmo padrão de /garantias/verificar: funções com privilégio elevado
  // (security definer) devolvendo só os campos necessários, em vez de abrir
  // policy de leitura anônima nas tabelas em si. Os campos de aceite ficam
  // numa função separada (obter_contrato_aceite) pra não precisar alterar o
  // retorno de verificar_contrato_locacao, já em produção.
  const [{ data: contrato }, { data: aceite }] = await Promise.all([
    supabase.rpc("verificar_contrato_locacao", { p_aluguel_id: aluguelId }).maybeSingle(),
    supabase.rpc("obter_contrato_aceite_completo_v2", { p_aluguel_id: aluguelId }).maybeSingle(),
  ]);

  const { resumo, clausulas } = getContratoTexto((contrato?.veiculo_tipo_contrato as LocacaoTipoContrato) ?? "padrao");

  const formatarDataHora = (iso: string) =>
    new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(
      new Date(iso)
    );

  if (!contrato) {
    return (
      <div
        className="h-dvh overflow-y-auto overscroll-contain"
        style={{ background: "#f7f9fb", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}
      >
        <div style={{ textAlign: "center", maxWidth: 360 }}>
          <FileX size={56} color="#dc2626" style={{ margin: "0 auto 16px" }} />
          <h1 style={{ fontSize: 18, margin: "0 0 8px", color: "#191c1e" }}>Contrato não encontrado</h1>
          <p style={{ fontSize: 13, color: "#5b6b70", margin: 0 }}>
            Não localizamos nenhum contrato com este código. Verifique o QR code ou entre em contato com a VoltCity.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh overflow-y-auto overscroll-contain" style={{ background: "#f7f9fb", padding: "24px 16px" }}>
      <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ background: "#ffffff", borderRadius: 16, padding: 24, boxShadow: "0 1px 2px rgba(15,23,42,0.06), 0 8px 24px rgba(15,23,42,0.08)" }}>
          <p style={{ fontSize: 20, fontWeight: 800, color: "#1a7a3c", margin: 0, letterSpacing: -0.5 }}>VOLTCITY</p>
          <p style={{ fontSize: 10, color: "#5b6b70", margin: "1px 0 0", letterSpacing: 0.5 }}>ALUGUEL E VENDA DE EQUIPAMENTOS ELÉTRICOS</p>
          <h1 style={{ fontSize: 16, margin: "14px 0 2px", color: "#191c1e" }}>Contrato de Locação de Equipamento Elétrico</h1>
          <p style={{ fontSize: 12, color: "#5b6b70", margin: 0 }}>Aluguel #{String(contrato.numero).padStart(4, "0")}</p>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 18 }}>
            <Campo label="Locatário" valor={contrato.cliente_nome} />
            <Campo label="Equipamento" valor={`${contrato.veiculo_marca} ${contrato.veiculo_modelo}`} />
            <Campo label="Tipo / Cor" valor={`${TIPO_LABEL[contrato.veiculo_tipo] ?? contrato.veiculo_tipo}${contrato.veiculo_cor ? ` · ${contrato.veiculo_cor}` : ""}`} />
            <Campo label="Chassi" valor={contrato.veiculo_chassi} />
            <Campo label="Retirada" valor={formatarDataHora(contrato.data_retirada)} />
            <Campo label="Devolução prevista" valor={formatarDataHora(contrato.data_prevista_devolucao)} />
            <Campo label="Valor" valor={formatCurrency(contrato.valor)} />
            {aceite && aceite.valor_pago > 0 && aceite.valor_pago < contrato.valor && (
              <>
                <Campo label="Já pago" valor={formatCurrency(aceite.valor_pago)} />
                <Campo label="Saldo a pagar" valor={formatCurrency(contrato.valor - aceite.valor_pago)} />
              </>
            )}
            <Campo label="Forma de pagamento" valor={FORMA_LABEL[contrato.forma_pagamento] ?? contrato.forma_pagamento} />
            {contrato.caucao_valor != null && (
              <Campo
                label="Caução"
                valor={`${formatCurrency(contrato.caucao_valor)} via ${CAUCAO_FORMA_LABEL[contrato.caucao_forma_pagamento ?? ""] ?? contrato.caucao_forma_pagamento} em ${formatarDataHora(contrato.caucao_pago_em!)}`}
              />
            )}
            {contrato.caucao_devolvido_em && (
              <Campo
                label="Caução devolvida"
                valor={`${formatCurrency(contrato.caucao_valor_devolvido ?? 0)} em ${formatarDataHora(contrato.caucao_devolvido_em)}`}
              />
            )}
          </div>

          <p style={{ fontSize: 11, color: "#5b6b70", margin: "18px 0 0", lineHeight: 1.5 }}>
            Pelo presente instrumento particular de locação de bem móvel (&ldquo;Contrato&rdquo;), de um lado{" "}
            {contrato.locadora_razao_social}, pessoa jurídica de direito privado, inscrita no CNPJ nº {contrato.locadora_cnpj},
            com sede em {contrato.locadora_endereco}, doravante LOCADORA; e de outro lado o LOCATÁRIO acima qualificado;
            têm entre si justo e contratado o presente instrumento, regido pelas cláusulas seguintes.
          </p>
        </div>

        <div style={{ background: "#ffffff", borderRadius: 16, padding: 24, boxShadow: "0 1px 2px rgba(15,23,42,0.06), 0 8px 24px rgba(15,23,42,0.08)" }}>
          <h2 style={{ fontSize: 15, fontWeight: 800, color: "#191c1e", margin: "0 0 4px" }}>Resumo das principais regras</h2>
          <p style={{ fontSize: 11.5, color: "#5b6b70", margin: "0 0 14px" }}>
            Leia com atenção — o contrato completo, com todas as cláusulas, está logo abaixo.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {resumo.map((item) => (
              <div
                key={item.titulo}
                style={{
                  background: item.destaque ? "#fff3cd" : "#f3f6f4",
                  border: item.destaque ? "1px solid #f0c36d" : "1px solid #e4e9e7",
                  borderRadius: 10,
                  padding: 12,
                }}
              >
                <p
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: item.destaque ? "#7a5b00" : "#191c1e",
                    margin: "0 0 2px",
                  }}
                >
                  {item.titulo}
                </p>
                <p
                  style={{
                    fontSize: 12,
                    color: item.destaque ? "#7a5b00" : "#3a4246",
                    fontWeight: item.destaque ? 700 : 400,
                    margin: 0,
                    lineHeight: 1.45,
                  }}
                >
                  {item.texto}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div style={{ background: "#ffffff", borderRadius: 16, padding: 24, boxShadow: "0 1px 2px rgba(15,23,42,0.06), 0 8px 24px rgba(15,23,42,0.08)", display: "flex", flexDirection: "column", gap: 16 }}>
          {clausulas.map((c) =>
            c.destaque ? (
              <div
                key={c.titulo}
                style={{ background: "#fff3cd", border: "1px solid #f0c36d", borderRadius: 10, padding: 14 }}
              >
                <h2 style={{ fontSize: 12.5, fontWeight: 700, color: "#7a5b00", margin: "0 0 4px" }}>{c.titulo}</h2>
                <p style={{ fontSize: 12.5, fontWeight: 700, color: "#7a5b00", margin: 0, lineHeight: 1.5, textAlign: "justify" }}>
                  {c.texto}
                </p>
              </div>
            ) : (
              <div key={c.titulo}>
                <h2 style={{ fontSize: 12.5, fontWeight: 700, color: "#191c1e", margin: "0 0 4px" }}>{c.titulo}</h2>
                <p style={{ fontSize: 12.5, color: "#3a4246", margin: 0, lineHeight: 1.5, textAlign: "justify" }}>{c.texto}</p>
              </div>
            )
          )}
        </div>

        <div style={{ background: "#ffffff", borderRadius: 16, padding: 24, boxShadow: "0 1px 2px rgba(15,23,42,0.06), 0 8px 24px rgba(15,23,42,0.08)" }}>
          {!aceite?.aceite_online_em ? (
            <>
              {erro && (
                <p
                  style={{
                    background: "#fdecea",
                    border: "1px solid #f3b7b0",
                    borderRadius: 10,
                    padding: "10px 12px",
                    fontSize: 12.5,
                    color: "#b3261e",
                    margin: "0 0 14px",
                  }}
                >
                  {erro}
                </p>
              )}
              <ContratoAceiteForm aluguelId={aluguelId} codigoNecessario={contrato?.codigo_confirmacao_necessario ?? false} />
            </>
          ) : (
            <>
              <p style={{ fontSize: 13, color: "#1a7a3c", fontWeight: 700, margin: 0 }}>
                ✓ Contrato aceito por {aceite.aceite_online_nome} em {formatarDataHora(aceite.aceite_online_em)}
              </p>
              {(aceite.aceite_online_ip || aceite.aceite_online_user_agent) && (
                <p style={{ fontSize: 10.5, color: "#9aa5a9", margin: "4px 0 0", wordBreak: "break-word" }}>
                  Registrado via IP {aceite.aceite_online_ip || "—"}
                  {aceite.aceite_online_user_agent ? ` · ${identificarDispositivo(aceite.aceite_online_user_agent)}` : ""}
                  {aceite.aceite_online_fuso_horario ? ` · Fuso ${aceite.aceite_online_fuso_horario}` : ""}
                </p>
              )}
              {aceite.aceite_online_latitude != null && aceite.aceite_online_longitude != null && (
                <p style={{ fontSize: 10.5, margin: "2px 0 0" }}>
                  <a
                    href={`https://www.google.com/maps?q=${aceite.aceite_online_latitude},${aceite.aceite_online_longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#1a7a3c" }}
                  >
                    Ver localização registrada
                  </a>
                </p>
              )}
              <div
                style={{
                  marginTop: 14,
                  borderRadius: 10,
                  padding: "12px 14px",
                  background: aceite.status_pagamento === "pago" ? "#effaf1" : "#fff7ed",
                  color: aceite.status_pagamento === "pago" ? "#1a7a3c" : "#b45309",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {aceite.status_pagamento === "pago"
                  ? "✓ Pagamento confirmado"
                  : aceite.status_pagamento === "parcial"
                    ? `Pagamento parcial — ${formatCurrency(aceite.valor_pago)} de ${formatCurrency(aceite.valor)} pago. Aguardando o restante.`
                    : "Aguardando pagamento."}
              </div>

              <a
                href={`/api/locacao/${aluguelId}/contrato`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  marginTop: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  width: "100%",
                  background: "#ffffff",
                  color: "#1a7a3c",
                  border: "1px solid #bfe3cb",
                  borderRadius: 12,
                  padding: "11px 0",
                  fontSize: 13,
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                <Download size={15} /> Baixar PDF do contrato
              </a>
            </>
          )}
        </div>

        <p style={{ fontSize: 11, color: "#9aa5a9", textAlign: "center", margin: "0 0 8px" }}>
          Contrato gerado por SIGO Oficina · VoltCity — Aluguel e Venda de Equipamentos Elétricos
        </p>
      </div>
    </div>
  );
}

function Campo({ label, valor }: { label: string; valor: string }) {
  return (
    <div>
      <p style={{ fontSize: 10, color: "#9aa5a9", textTransform: "uppercase", margin: "0 0 2px", letterSpacing: 0.3 }}>{label}</p>
      <p style={{ fontSize: 13, fontWeight: 600, color: "#191c1e", margin: 0 }}>{valor}</p>
    </div>
  );
}
