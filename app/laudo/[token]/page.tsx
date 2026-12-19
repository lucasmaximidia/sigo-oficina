import { ShieldCheck, ShieldAlert, ShieldX, HelpCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatarDuracao } from "@/lib/utils";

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
};

export default async function LaudoPublicoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();

  // Página pública (QR code na etiqueta térmica), sem login — função com
  // acesso elevado (security definer) que expõe só os campos técnicos do
  // laudo + do teste de bancada, sem telefone nem valores em dinheiro.
  const { data: laudo } = await supabase.rpc("obter_laudo_publico", { p_token: token }).maybeSingle();

  const numeroLabel = laudo?.numero != null ? `#${String(laudo.numero).padStart(4, "0")}` : laudo?.avulso_numero != null ? `Avulso ${String(laudo.avulso_numero).padStart(2, "0")}` : "";
  const resultadoInfo = laudo?.resultado ? RESULTADO_INFO[laudo.resultado] : null;
  const Icone = resultadoInfo?.Icone ?? HelpCircle;

  return (
    <div className="voltlab-theme flex min-h-dvh items-center justify-center overflow-y-auto overscroll-contain bg-background p-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-7 text-center shadow-sm">
        {laudo?.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={laudo.logo_url} alt="" className="mx-auto mb-4 h-10 object-contain" />
        )}
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {laudo?.nome_empresa ?? "VoltLab"} · Laudo Técnico de Bateria
        </p>

        {!laudo ? (
          <>
            <ShieldX size={56} color="#dc2626" className="mx-auto my-5" />
            <h1 className="mb-2 text-lg font-semibold text-foreground">Laudo não encontrado</h1>
            <p className="text-sm text-muted-foreground">
              Não localizamos nenhum laudo com este código. Verifique o QR code ou entre em contato com a oficina.
            </p>
          </>
        ) : (
          <>
            <Icone size={56} color={resultadoInfo?.cor ?? "#9aa5a9"} className="mx-auto my-5" />
            <h1 className="mb-1 text-lg font-semibold text-foreground">Laudo {numeroLabel}</h1>
            <p className="mb-5 text-sm font-medium" style={{ color: resultadoInfo?.cor ?? "#9aa5a9" }}>
              {resultadoInfo?.label ?? "—"}
            </p>

            <div className="flex flex-col gap-2.5 text-left">
              {laudo.tipo_bateria && <Campo label="Tipo" valor={TIPO_BATERIA_LABEL[laudo.tipo_bateria] ?? laudo.tipo_bateria} />}
              {laudo.quimica && <Campo label="Química" valor={laudo.quimica === "li-ion" ? "Li-ion" : "LiFePO4"} />}
              {(laudo.serie || laudo.paralelo) && <Campo label="Configuração" valor={`${laudo.serie ?? "—"}S${laudo.paralelo ?? "—"}P`} />}
              {laudo.cap_nominal_ah != null && <Campo label="Capacidade da etiqueta" valor={`${laudo.cap_nominal_ah} Ah`} />}
              {laudo.cap_mah != null && <Campo label="Capacidade medida" valor={`${(laudo.cap_mah / 1000).toFixed(2)} Ah`} />}
              {laudo.saude_pct != null && <Campo label="Saúde da bateria" valor={`${laudo.saude_pct.toFixed(0)}%`} />}
              {laudo.energia_wh != null && <Campo label="Energia" valor={`${laudo.energia_wh.toFixed(1)} Wh`} />}
              {laudo.duracao_s != null && <Campo label="Tempo de teste" valor={formatarDuracao(laudo.duracao_s)} />}
              {laudo.temp_max_c != null && <Campo label="Temperatura máx." valor={`${laudo.temp_max_c.toFixed(0)}°C`} />}
              {laudo.bat_res_mohm != null && <Campo label="Resistência interna" valor={`${laudo.bat_res_mohm} mΩ`} />}
              {laudo.data_teste && <Campo label="Data do teste" valor={formatDate(laudo.data_teste)} />}
            </div>
          </>
        )}
      </div>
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
