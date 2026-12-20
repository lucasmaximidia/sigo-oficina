"use client";

// Degraus do teste dinâmico (COMPLEMENTO v3.1): 5 patamares de corrente,
// da mínima até a máxima, cada um com sua tensão sob carga — ao contrário
// da curva de descarga (tempo no eixo X), aqui o eixo X é a própria
// corrente. Pontos + reta, sem necessidade de hover (só 5 pontos).
export function DegrausChart({ degraus }: { degraus: [number, number][] }) {
  if (degraus.length < 2) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Sem degraus suficientes para desenhar o gráfico.</p>;
  }

  const largura = 600;
  const altura = 180;
  const margem = { top: 12, right: 16, bottom: 24, left: 40 };
  const areaW = largura - margem.left - margem.right;
  const areaH = altura - margem.top - margem.bottom;

  const correntes = degraus.map((d) => d[0]);
  const tensoes = degraus.map((d) => d[1]);
  const iMin = Math.min(...correntes);
  const iMax = Math.max(...correntes);
  const vMinDados = Math.min(...tensoes);
  const vMaxDados = Math.max(...tensoes);
  const folga = Math.max((vMaxDados - vMinDados) * 0.15, 0.05);
  const vMin = vMinDados - folga;
  const vMax = vMaxDados + folga;

  const x = (i: number) => margem.left + (iMax > iMin ? ((i - iMin) / (iMax - iMin)) * areaW : areaW / 2);
  const y = (v: number) => margem.top + areaH - ((v - vMin) / (vMax - vMin)) * areaH;

  const linha = degraus.map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" L");

  const ticksY = 3;
  const valoresTicksY = Array.from({ length: ticksY + 1 }, (_, i) => vMin + ((vMax - vMin) * i) / ticksY);

  return (
    <svg viewBox={`0 0 ${largura} ${altura}`} className="w-full">
      {valoresTicksY.map((v, i) => (
        <g key={i}>
          <line x1={margem.left} x2={largura - margem.right} y1={y(v)} y2={y(v)} stroke="var(--color-border)" strokeWidth={1} />
          <text x={margem.left - 6} y={y(v)} textAnchor="end" dominantBaseline="middle" className="fill-muted-foreground text-[9px]">
            {v.toFixed(2)}
          </text>
        </g>
      ))}

      <path d={`M${linha}`} fill="none" stroke="var(--color-primary)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {degraus.map(([i, v], idx) => (
        <circle key={idx} cx={x(i)} cy={y(v)} r={4} fill="var(--color-primary)" />
      ))}

      {degraus.map(([i], idx) => (
        <text key={idx} x={x(i)} y={altura - 6} textAnchor="middle" className="fill-muted-foreground text-[9px]">
          {i}A
        </text>
      ))}
    </svg>
  );
}
