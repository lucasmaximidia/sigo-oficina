import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";

export interface PontoComparativo {
  finalizadoEm: string | null;
  saudePct: number | null;
  queda1cCelV: number | null;
  resistenciaMohm: number | null;
}

interface Linha {
  label: string;
  rec: number;
  ent: number;
  unidade: string;
  decimais: number;
  melhorSeMaior: boolean;
}

// "Antes e depois" — primeiro teste finalizado (recepção) × último (entrega)
// da mesma O.S./laudo. Mesmo componente usado na página pública /laudo/[token]
// e na tela de Detalhe da O.S. (COMPLEMENTO v3.3, seção 5) — só mostra os
// campos que os dois testes tiverem em comum, pra não comparar maçã com
// laranja quando os tipos de teste são diferentes.
export function ComparativoRecepcaoEntrega({ recepcao, entrega }: { recepcao: PontoComparativo; entrega: PontoComparativo }) {
  const candidatas: Linha[] = [
    { label: "Saúde da bateria", rec: recepcao.saudePct!, ent: entrega.saudePct!, unidade: "%", decimais: 0, melhorSeMaior: true },
    { label: "Queda a 1C por célula", rec: recepcao.queda1cCelV!, ent: entrega.queda1cCelV!, unidade: " V", decimais: 2, melhorSeMaior: false },
    { label: "Resistência interna", rec: recepcao.resistenciaMohm!, ent: entrega.resistenciaMohm!, unidade: " mΩ", decimais: 0, melhorSeMaior: false },
  ];
  const linhas = candidatas.filter((l) => Number.isFinite(l.rec) && Number.isFinite(l.ent));

  if (linhas.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Antes e depois — recepção × entrega</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">
          <span />
          <span className="text-center">{recepcao.finalizadoEm ? formatDateTime(recepcao.finalizadoEm) : "—"}</span>
          <span className="text-center">{entrega.finalizadoEm ? formatDateTime(entrega.finalizadoEm) : "—"}</span>
        </div>
        {linhas.map((l) => {
          const diff = l.ent - l.rec;
          const melhorou = l.melhorSeMaior ? diff > 0 : diff < 0;
          const piorou = l.melhorSeMaior ? diff < 0 : diff > 0;
          const corDiff = melhorou ? "text-[#4f7a24]" : piorou ? "text-[#dc2626]" : "text-muted-foreground";
          return (
            <div key={l.label} className="grid grid-cols-3 items-center gap-2 border-t border-border pt-3 text-sm">
              <span className="text-muted-foreground">{l.label}</span>
              <span className="text-center font-medium text-foreground">
                {l.rec.toFixed(l.decimais)}
                {l.unidade}
              </span>
              <span className="text-center font-medium text-foreground">
                {l.ent.toFixed(l.decimais)}
                {l.unidade}
                <span className={`ml-1.5 text-xs font-normal ${corDiff}`}>
                  ({diff > 0 ? "+" : ""}
                  {diff.toFixed(l.decimais)}
                  {l.unidade})
                </span>
              </span>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
