import { ShieldCheck, ShieldAlert, ShieldX, HelpCircle, Info } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatarDuracao } from "@/lib/utils";
import { CurvaDescargaChart, type PontoCurva } from "@/components/voltlab/curva-descarga-chart";
import { DegrausChart } from "@/components/voltlab/degraus-chart";
import { ComparativoRecepcaoEntrega } from "@/components/voltlab/comparativo-recepcao-entrega";
import { TIPO_TESTE_LABEL, CLASSE_RESISTENCIA_LABEL } from "@/lib/voltlab-testes";
import type { Database, VoltlabTesteTipoTeste, VoltlabTesteClasseResistencia } from "@/types/database";

export const dynamic = "force-dynamic";

const TIPO_BATERIA_LABEL: Record<string, string> = {
  ferramenta: "Ferramenta",
  bike: "Bike elétrica",
  scooter: "Patinete elétrico",
  projeto: "Projeto",
};

const RESULTADO_INFO: Record<string, { label: string; cor: string; Icone: typeof ShieldCheck }> = {
  aprovada: { label: "Aprovada", cor: "#4f7a24", Icone: ShieldCheck },
  atencao: { label: "Atenção", cor: "#f59e0b", Icone: ShieldAlert },
  reprovada: { label: "Reprovada", cor: "#dc2626", Icone: ShieldX },
  incompleto: { label: "Incompleto", cor: "#9aa5a9", Icone: HelpCircle },
  informativo: { label: "Informativo", cor: "#2563eb", Icone: Info },
};

const NIVEL_COR: Record<string, string> = {
  ok: "#4f7a24",
  atencao: "#f59e0b",
  problema: "#dc2626",
  info: "#2563eb",
};

type LinhaLaudoPublico = Database["public"]["Functions"]["obter_laudo_publico"]["Returns"][number];

type TesteLaudoPublico = Omit<
  LinhaLaudoPublico,
  "teste_id" | "tipo_teste" | "classe_resistencia" | "conclusoes" | "degraus" | "curva"
> & {
  teste_id: string;
  tipo_teste: VoltlabTesteTipoTeste;
  classe_resistencia: VoltlabTesteClasseResistencia | null;
  conclusoes: { texto: string; nivel: string }[] | null;
  degraus: [number, number][] | null;
  curva: [number, number | null, number | null][] | null;
};

export default async function LaudoPublicoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();

  // Página pública (QR code na etiqueta térmica), sem login — função com
  // acesso elevado (security definer) que expõe só os campos técnicos do
  // laudo + dos testes de bancada vinculados, sem telefone nem valores em
  // dinheiro. Um laudo pode ter mais de um teste (capacidade + dinâmico
  // rodados juntos, ou recepção + entrega) — a RPC devolve uma linha por
  // teste concluído, mais recente primeiro.
  const { data: linhas } = await supabase.rpc("obter_laudo_publico", { p_token: token });

  const primeiraLinha = linhas?.[0] ?? null;
  const numeroLabel =
    primeiraLinha?.numero != null
      ? `#${String(primeiraLinha.numero).padStart(4, "0")}`
      : primeiraLinha?.avulso_numero != null
        ? `Avulso ${String(primeiraLinha.avulso_numero).padStart(2, "0")}`
        : "";

  const testes = (linhas ?? []).filter((l): l is TesteLaudoPublico => l.teste_id != null);
  const maisRecente = testes[0] ?? null;
  const maisAntigo = testes[testes.length - 1] ?? null;
  const temComparativo = testes.length >= 2;

  const resultadoInfo = maisRecente?.resultado ? RESULTADO_INFO[maisRecente.resultado] : null;
  const Icone = resultadoInfo?.Icone ?? HelpCircle;

  return (
    <div className="voltlab-theme flex min-h-dvh items-center justify-center overflow-y-auto overscroll-contain bg-background p-6">
      <div className="flex w-full max-w-md flex-col gap-4">
        <div className="rounded-2xl border border-border bg-card p-7 text-center shadow-sm">
          {primeiraLinha?.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={primeiraLinha.logo_url} alt="" className="mx-auto mb-4 h-10 object-contain" />
          )}
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {primeiraLinha?.nome_empresa ?? "VoltLab"} · Laudo Técnico de Bateria
          </p>

          {!primeiraLinha ? (
            <>
              <ShieldX size={56} color="#dc2626" className="mx-auto my-5" />
              <h1 className="mb-2 text-lg font-semibold text-foreground">Laudo não encontrado</h1>
              <p className="text-sm text-muted-foreground">
                Não localizamos nenhum laudo com este código. Verifique o QR code ou entre em contato com a oficina.
              </p>
            </>
          ) : !maisRecente ? (
            <>
              <HelpCircle size={56} color="#9aa5a9" className="mx-auto my-5" />
              <h1 className="mb-2 text-lg font-semibold text-foreground">Laudo {numeroLabel}</h1>
              <p className="text-sm text-muted-foreground">O teste de bancada ainda está em andamento. Volte a consultar depois.</p>
            </>
          ) : (
            <>
              <Icone size={56} color={resultadoInfo?.cor ?? "#9aa5a9"} className="mx-auto my-5" />
              <h1 className="mb-1 text-lg font-semibold text-foreground">Laudo {numeroLabel}</h1>
              <p className="mb-5 text-sm font-medium" style={{ color: resultadoInfo?.cor ?? "#9aa5a9" }}>
                {resultadoInfo?.label ?? "—"}
              </p>

              {maisRecente.conclusoes && maisRecente.conclusoes.length > 0 && (
                <div className="mb-5 flex flex-col gap-2 text-left">
                  {maisRecente.conclusoes.map((c, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm text-foreground">
                      <span
                        className="mt-1.5 size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: NIVEL_COR[c.nivel] ?? "#9aa5a9" }}
                      />
                      <span>{c.texto}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {temComparativo && maisAntigo && maisRecente && (
          <ComparativoRecepcaoEntrega
            recepcao={{
              finalizadoEm: maisAntigo.finalizado_em,
              saudePct: maisAntigo.saude_pct,
              queda1cCelV: maisAntigo.queda_1c_cel_v,
              resistenciaMohm: maisAntigo.ir_mohm ?? maisAntigo.bat_res_mohm,
            }}
            entrega={{
              finalizadoEm: maisRecente.finalizado_em,
              saudePct: maisRecente.saude_pct,
              queda1cCelV: maisRecente.queda_1c_cel_v,
              resistenciaMohm: maisRecente.ir_mohm ?? maisRecente.bat_res_mohm,
            }}
          />
        )}

        {testes.length > 0 && (
          <details className="rounded-2xl border border-border bg-card p-5 shadow-sm" open={testes.length === 1}>
            <summary className="cursor-pointer text-sm font-semibold text-foreground">
              {testes.length > 1 ? `Ver todos os testes (${testes.length})` : "Detalhes do teste"}
            </summary>
            <div className="mt-4 flex flex-col gap-5">
              {testes.map((t) => (
                <TesteBloco key={t.teste_id} teste={t} />
              ))}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}

function TesteBloco({ teste }: { teste: TesteLaudoPublico }) {
  const comSaude = teste.tipo_teste === "capacidade" || teste.tipo_teste === "capacidade_pulsos";
  const info = teste.resultado ? RESULTADO_INFO[teste.resultado] : null;

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{TIPO_TESTE_LABEL[teste.tipo_teste]}</span>
        <span className="text-xs font-medium" style={{ color: info?.cor ?? "#9aa5a9" }}>
          {info?.label ?? "—"}
        </span>
      </div>
      {teste.finalizado_em && <p className="text-xs text-muted-foreground">{formatDateTime(teste.finalizado_em)}</p>}

      {teste.carregada_no_inicio === false && (
        <p className="rounded-lg border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-3 py-2 text-xs text-[#92400e]">
          Teste iniciado sem carga completa — capacidade pode estar subestimada.
        </p>
      )}

      <div className="flex flex-col gap-2 text-left">
        {teste.tipo_bateria && <Campo label="Tipo" valor={TIPO_BATERIA_LABEL[teste.tipo_bateria] ?? teste.tipo_bateria} />}
        {teste.quimica && <Campo label="Química" valor={teste.quimica === "li-ion" ? "Li-ion" : "LiFePO4"} />}
        {(teste.serie || teste.paralelo) && <Campo label="Configuração" valor={`${teste.serie ?? "—"}S${teste.paralelo ?? "—"}P`} />}

        {comSaude ? (
          <>
            {teste.cap_nominal_ah != null && <Campo label="Capacidade da etiqueta" valor={`${teste.cap_nominal_ah} Ah`} />}
            {teste.cap_mah != null && <Campo label="Capacidade medida" valor={`${(teste.cap_mah / 1000).toFixed(2)} Ah`} />}
            {teste.saude_pct != null && <Campo label="Saúde da bateria" valor={`${teste.saude_pct.toFixed(0)}%`} />}
            {teste.energia_wh != null && <Campo label="Energia" valor={`${teste.energia_wh.toFixed(1)} Wh`} />}
            {teste.duracao_s != null && <Campo label="Tempo de teste" valor={formatarDuracao(teste.duracao_s)} />}
            {teste.temp_max_c != null && <Campo label="Temperatura máx." valor={`${teste.temp_max_c.toFixed(0)}°C`} />}
            {teste.bat_res_mohm != null && <Campo label="Resistência interna" valor={`${teste.bat_res_mohm} mΩ`} />}
          </>
        ) : (
          <>
            {teste.ir_mohm != null && (
              <Campo label="Resistência interna" valor={`${teste.ir_mohm}${teste.ir_incerteza_mohm != null ? ` ± ${teste.ir_incerteza_mohm}` : ""} mΩ`} />
            )}
            {teste.queda_1c_cel_v != null && <Campo label="Queda a 1C por célula" valor={`${teste.queda_1c_cel_v.toFixed(2)} V`} />}
            {teste.classe_resistencia && <Campo label="Classe da resistência" valor={CLASSE_RESISTENCIA_LABEL[teste.classe_resistencia]} />}
            {teste.queda_max_v != null && <Campo label="Queda máx. sob carga" valor={`${teste.queda_max_v.toFixed(2)} V`} />}
            {teste.duracao_s != null && <Campo label="Tempo de teste" valor={formatarDuracao(teste.duracao_s)} />}
            {teste.temp_max_c != null && <Campo label="Temperatura máx." valor={`${teste.temp_max_c.toFixed(0)}°C`} />}
            {teste.bms_cortou != null && (
              <Campo label="BMS" valor={teste.bms_cortou ? `Cortou${teste.bms_corrente_a != null ? ` a ${teste.bms_corrente_a} A` : ""}` : "OK"} />
            )}
          </>
        )}
        {teste.finalizado_em && <Campo label="Data do teste" valor={formatDate(teste.finalizado_em)} />}
      </div>

      {comSaude && teste.curva && teste.curva.length > 1 && (
        <CurvaDescargaChart pontos={teste.curva.map(([t_s, tensao_v, corrente_a]) => ({ t_s, tensao_v, corrente_a }) satisfies PontoCurva)} />
      )}
      {!comSaude && teste.degraus && teste.degraus.length > 1 && <DegrausChart degraus={teste.degraus} />}
    </div>
  );
}

function Campo({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border pb-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xs font-semibold text-foreground">{valor}</span>
    </div>
  );
}
