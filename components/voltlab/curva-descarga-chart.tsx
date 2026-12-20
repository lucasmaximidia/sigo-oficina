"use client";

import { useMemo, useRef, useState } from "react";

export interface PontoCurva {
  t_s: number;
  tensao_v: number | null;
  corrente_a?: number | null;
}

// Formata segundos como "1h23min" / "23min" — a curva pode passar de 1h.
function formatarTempoCurto(segundos: number) {
  const min = Math.round(segundos / 60);
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto > 0 ? `${h}h${resto}min` : `${h}h`;
}

// Curva de descarga (tensão × tempo) em SVG puro, sem biblioteca — mesmo
// espírito do FaturamentoChart (components/locacao/faturamento-chart.tsx):
// traço fino de 2px, eixos recessivos, tooltip com crosshair no hover,
// linha tracejada na tensão de corte (ver skill dataviz). No teste
// dinâmico (COMPLEMENTO v3.1) a corrente varia sozinha em degraus/pulsos —
// quando os pontos trazem corrente_a, desenha uma segunda linha com eixo
// à direita e legenda (duas séries = legenda sempre, por dataviz).
export function CurvaDescargaChart({
  pontos,
  corteV,
  altura = 220,
}: {
  pontos: PontoCurva[];
  corteV?: number | null;
  altura?: number;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverX, setHoverX] = useState<number | null>(null);

  const largura = 600;
  const temCorrente = useMemo(() => pontos.some((p) => p.corrente_a != null), [pontos]);
  const margem = { top: 12, right: temCorrente ? 40 : 12, bottom: 24, left: 36 };

  const validos = useMemo(() => pontos.filter((p) => p.tensao_v !== null) as { t_s: number; tensao_v: number; corrente_a?: number | null }[], [pontos]);
  const correnteValidos = useMemo(
    () => pontos.filter((p) => p.corrente_a != null) as { t_s: number; corrente_a: number }[],
    [pontos]
  );

  if (validos.length < 2) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Sem leituras suficientes para desenhar a curva.</p>;
  }

  const tMin = validos[0].t_s;
  const tMax = validos[validos.length - 1].t_s;
  const vValores = validos.map((p) => p.tensao_v);
  const vMinDados = Math.min(...vValores, corteV ?? Infinity);
  const vMaxDados = Math.max(...vValores);
  const folga = Math.max((vMaxDados - vMinDados) * 0.08, 0.1);
  const vMin = vMinDados - folga;
  const vMax = vMaxDados + folga;

  const areaW = largura - margem.left - margem.right;
  const areaH = altura - margem.top - margem.bottom;

  const x = (t: number) => margem.left + (tMax > tMin ? ((t - tMin) / (tMax - tMin)) * areaW : 0);
  const y = (v: number) => margem.top + areaH - ((v - vMin) / (vMax - vMin)) * areaH;

  const linha = validos.map((p) => `${x(p.t_s).toFixed(1)},${y(p.tensao_v).toFixed(1)}`).join(" L");
  const path = `M${linha}`;

  // Eixo direito (corrente), escala independente da tensão.
  const iMaxDados = temCorrente ? Math.max(...correnteValidos.map((p) => p.corrente_a), 0.1) : 0;
  const iMax = iMaxDados * 1.1;
  const y2 = (i: number) => margem.top + areaH - (i / iMax) * areaH;
  const linhaCorrente = correnteValidos.map((p) => `${x(p.t_s).toFixed(1)},${y2(p.corrente_a).toFixed(1)}`).join(" L");
  const pathCorrente = `M${linhaCorrente}`;

  const ticksY = 4;
  const valoresTicksY = Array.from({ length: ticksY + 1 }, (_, i) => vMin + ((vMax - vMin) * i) / ticksY);
  const valoresTicksY2 = Array.from({ length: ticksY + 1 }, (_, i) => (iMax * i) / ticksY);

  function handleMove(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * largura;
    setHoverX(px);
  }

  const pontoHover =
    hoverX !== null
      ? validos.reduce((melhor, p) => {
          const dist = Math.abs(x(p.t_s) - hoverX);
          const distMelhor = Math.abs(x(melhor.t_s) - hoverX);
          return dist < distMelhor ? p : melhor;
        }, validos[0])
      : null;

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${largura} ${altura}`}
        className="w-full touch-none"
        onPointerMove={handleMove}
        onPointerLeave={() => setHoverX(null)}
      >
        {valoresTicksY.map((v, i) => (
          <g key={i}>
            <line
              x1={margem.left}
              x2={largura - margem.right}
              y1={y(v)}
              y2={y(v)}
              stroke="var(--color-border)"
              strokeWidth={1}
            />
            <text x={margem.left - 6} y={y(v)} textAnchor="end" dominantBaseline="middle" className="fill-muted-foreground text-[9px]">
              {v.toFixed(1)}
            </text>
          </g>
        ))}

        {temCorrente &&
          valoresTicksY2.map((i, idx) => (
            <text
              key={idx}
              x={largura - margem.right + 6}
              y={y(vMin + ((vMax - vMin) * idx) / ticksY)}
              textAnchor="start"
              dominantBaseline="middle"
              className="fill-muted-foreground text-[9px]"
            >
              {i.toFixed(1)}
            </text>
          ))}

        {corteV !== null && corteV !== undefined && corteV >= vMin && corteV <= vMax && (
          <line
            x1={margem.left}
            x2={largura - margem.right}
            y1={y(corteV)}
            y2={y(corteV)}
            stroke="var(--color-destructive)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        )}

        <path d={path} fill="none" stroke="var(--color-primary)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        {temCorrente && (
          <path d={pathCorrente} fill="none" stroke="var(--color-chart-2)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        )}

        <text x={margem.left} y={altura - 6} textAnchor="start" className="fill-muted-foreground text-[9px]">
          0min
        </text>
        <text x={largura - margem.right} y={altura - 6} textAnchor="end" className="fill-muted-foreground text-[9px]">
          {formatarTempoCurto(tMax - tMin)}
        </text>

        {pontoHover && (
          <g>
            <line x1={x(pontoHover.t_s)} x2={x(pontoHover.t_s)} y1={margem.top} y2={altura - margem.bottom} stroke="var(--color-border)" strokeWidth={1} />
            <circle cx={x(pontoHover.t_s)} cy={y(pontoHover.tensao_v)} r={3.5} fill="var(--color-primary)" />
          </g>
        )}
      </svg>

      {temCorrente && (
        <div className="mt-1 flex gap-3">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: "var(--color-primary)" }} />
            <span className="text-xs text-muted-foreground">Tensão (V)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: "var(--color-chart-2)" }} />
            <span className="text-xs text-muted-foreground">Corrente (A)</span>
          </div>
        </div>
      )}

      {pontoHover && (
        <div
          className="pointer-events-none absolute top-1 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-card px-2 py-1 text-xs shadow-sm"
          style={{ left: `${(x(pontoHover.t_s) / largura) * 100}%` }}
        >
          <span className="font-medium">{pontoHover.tensao_v.toFixed(2)}V</span>
          {pontoHover.corrente_a != null && <span className="font-medium"> · {pontoHover.corrente_a.toFixed(2)}A</span>}{" "}
          <span className="text-muted-foreground">· {formatarTempoCurto(pontoHover.t_s - tMin)}</span>
        </div>
      )}
    </div>
  );
}
