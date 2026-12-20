import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { calcularValorLiquidoPix } from "@/lib/pagamentos/mercado-pago";
import type { ItemPedidoKids, KidsFormaPagamento } from "@/types";

const FORMA_LABEL: Record<KidsFormaPagamento, string> = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  maquininha: "Maquininha manual",
  cartao: "Cartão",
  misto: "Misto",
};

export interface PagamentoResumo {
  id: string;
  tempo_min: number;
  valor: number;
  forma_pagamento: string;
  valor_pix: number | null;
  valor_outro: number | null;
  forma_outro: "dinheiro" | "maquininha" | null;
  status: string;
  operador_nome: string | null;
  carrinho_nome: string | null;
  itens: ItemPedidoKids[] | null;
}

function labelTempo(p: Pick<PagamentoResumo, "tempo_min" | "itens">) {
  if (p.itens && p.itens.length > 1) return `${p.itens.map((i) => i.tempo_min).join("+")} min`;
  return `${p.tempo_min} min`;
}

export function ResumoKids({ pagamentosHoje, tituloDia }: { pagamentosHoje: PagamentoResumo[]; tituloDia?: string }) {
  const pagos = pagamentosHoje.filter((p) => p.status === "pago");
  const totalGeral = pagos.reduce((soma, p) => soma + p.valor, 0);
  // O Mercado Pago desconta 0,49% de cada Pix recebido — "líquido" é o que
  // cai de verdade na conta, pra bater com o extrato na conferência. Num
  // pagamento misto, só a parte que foi via Pix (valor_pix) sofre o desconto.
  const valorLiquido = (p: Pick<PagamentoResumo, "forma_pagamento" | "valor" | "valor_pix" | "valor_outro">) => {
    if (p.forma_pagamento === "pix") return calcularValorLiquidoPix(p.valor);
    if (p.forma_pagamento === "misto") return calcularValorLiquidoPix(p.valor_pix ?? 0) + (p.valor_outro ?? 0);
    return p.valor;
  };
  const totalLiquido = pagos.reduce((soma, p) => soma + valorLiquido(p), 0);
  const temPix = pagos.some((p) => p.forma_pagamento === "pix" || p.forma_pagamento === "misto");

  // Um pagamento misto entra na quebra "por forma" como duas partes (Pix +
  // dinheiro/cartão), pra bater com o que realmente chegou em cada meio.
  const somarForma = (mapa: Map<string, { qtd: number; total: number; totalLiquido: number }>, forma: string, total: number, totalLiq: number) => {
    const atual = mapa.get(forma) ?? { qtd: 0, total: 0, totalLiquido: 0 };
    mapa.set(forma, { qtd: atual.qtd + 1, total: atual.total + total, totalLiquido: atual.totalLiquido + totalLiq });
  };
  const porForma = new Map<string, { qtd: number; total: number; totalLiquido: number }>();
  for (const p of pagos) {
    if (p.forma_pagamento === "misto") {
      const valorPix = p.valor_pix ?? 0;
      const valorOutro = p.valor_outro ?? 0;
      somarForma(porForma, "pix", valorPix, calcularValorLiquidoPix(valorPix));
      somarForma(porForma, p.forma_outro ?? "dinheiro", valorOutro, valorOutro);
    } else {
      somarForma(porForma, p.forma_pagamento, p.valor, valorLiquido(p));
    }
  }

  const porOperador = new Map<string, { qtd: number; total: number }>();
  for (const p of pagos) {
    const nome = p.operador_nome ?? "(sem nome)";
    const atual = porOperador.get(nome) ?? { qtd: 0, total: 0 };
    porOperador.set(nome, { qtd: atual.qtd + 1, total: atual.total + p.valor });
  }

  const porCarrinho = new Map<string, { qtd: number; total: number }>();
  for (const p of pagos) {
    const nome = p.carrinho_nome ?? "(sem carrinho)";
    const atual = porCarrinho.get(nome) ?? { qtd: 0, total: 0 };
    porCarrinho.set(nome, { qtd: atual.qtd + 1, total: atual.total + p.valor });
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{tituloDia ?? "Hoje"}</CardTitle>
          <CardDescription>
            {pagos.length} pagamento(s) · {formatCurrency(totalGeral)}
            {temPix && <> · líquido {formatCurrency(totalLiquido)}</>}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pt-0">
          <div className="flex flex-wrap gap-3">
            {(["pix", "cartao", "dinheiro", "maquininha"] as KidsFormaPagamento[]).map((forma) => {
              const dado = porForma.get(forma);
              if (!dado) return null;
              return (
                <div key={forma} className="flex min-w-32 flex-col gap-0.5 rounded-lg border border-border p-3">
                  <span className="text-xs text-muted-foreground">{FORMA_LABEL[forma]}</span>
                  <span className="font-display text-lg font-bold">{formatCurrency(dado.total)}</span>
                  <span className="text-xs text-muted-foreground">
                    {dado.qtd}x{forma === "pix" && <> · líquido {formatCurrency(dado.totalLiquido)}</>}
                  </span>
                </div>
              );
            })}
            {porForma.size === 0 && <p className="text-sm text-muted-foreground">Nenhum pagamento nesse dia.</p>}
          </div>

          {porOperador.size > 0 && (
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <p className="text-sm font-medium">Por operador</p>
              {[...porOperador.entries()].map(([nome, dado]) => (
                <div key={nome} className="flex items-center justify-between text-sm">
                  <span>{nome}</span>
                  <span className="text-muted-foreground">
                    {dado.qtd}x · {formatCurrency(dado.total)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {porCarrinho.size > 0 && (
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <p className="text-sm font-medium">Por carrinho</p>
              {[...porCarrinho.entries()].map(([nome, dado]) => (
                <div key={nome} className="flex items-center justify-between text-sm">
                  <span>{nome}</span>
                  <span className="text-muted-foreground">
                    {dado.qtd}x · {formatCurrency(dado.total)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Últimos pagamentos</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 pt-0">
          {pagamentosHoje.length === 0 && <p className="text-sm text-muted-foreground">Nenhum pagamento nesse dia.</p>}
          {pagamentosHoje.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
              <div>
                <p className="font-medium">
                  {labelTempo(p)} · {formatCurrency(p.valor)}
                  {p.forma_pagamento === "pix" && (
                    <span className="font-normal text-muted-foreground"> (líquido {formatCurrency(calcularValorLiquidoPix(p.valor))})</span>
                  )}
                  {p.forma_pagamento === "misto" && (
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      ({formatCurrency(p.valor_pix ?? 0)} Pix + {formatCurrency(p.valor_outro ?? 0)} {FORMA_LABEL[p.forma_outro ?? "dinheiro"]})
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {FORMA_LABEL[p.forma_pagamento as KidsFormaPagamento] ?? p.forma_pagamento} · {p.operador_nome ?? "(sem nome)"} ·{" "}
                  {p.carrinho_nome ?? "(sem carrinho)"}
                </p>
              </div>
              <Badge variant={p.status === "pago" ? "success" : "secondary"}>{p.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
