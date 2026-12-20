import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { EtiquetaTesteImage, ETIQUETA_TESTE_ALTURA } from "@/components/voltlab/etiqueta-teste-image";
import { ETIQUETA_LARGURA } from "@/components/ordens-servico/etiqueta-image";
import { hojeBR, slugify } from "@/lib/utils";
import type { VoltlabTesteQuimica, VoltlabTesteResultado, VoltlabTesteTipoBateria, VoltlabTesteTipoTeste } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TesteComRelacoes {
  tipo_bateria: VoltlabTesteTipoBateria | null;
  tipo_teste: VoltlabTesteTipoTeste;
  quimica: VoltlabTesteQuimica | null;
  serie: number | null;
  paralelo: number | null;
  cap_nominal_ah: number | null;
  corrente_a: number | null;
  cap_mah: number | null;
  energia_wh: number | null;
  duracao_s: number | null;
  saude_pct: number | null;
  resultado: VoltlabTesteResultado | null;
  bat_res_mohm: number | null;
  ir_mohm: number | null;
  ir_incerteza_mohm: number | null;
  queda_1c_cel_v: number | null;
  queda_max_v: number | null;
  corrente_max_a: number | null;
  bms_cortou: boolean;
  bms_corrente_a: number | null;
  laudo_numero: string | null;
  ordens_servico: { clientes: { nome: string } | null } | null;
  voltlab_laudos: { data_teste: string; responsavel_tecnico: string | null; token_publico: string } | null;
}

async function loadGoogleFont(family: string, weight: number) {
  const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}`;
  const css = await (
    await fetch(cssUrl, {
      headers: {
        // User-Agent antigo faz o Google Fonts responder com WOFF (em vez de WOFF2), formato que o Satori consegue ler.
        "User-Agent":
          "Mozilla/5.0 (Windows NT 6.1; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/41.0.2228.0 Safari/537.36",
      },
    })
  ).text();
  const matches = [...css.matchAll(/src: url\(([^)]+)\) format\('(?:opentype|truetype|woff)'\)/g)];
  const match = matches.at(-1);
  if (!match) throw new Error("Não foi possível carregar a fonte");
  const response = await fetch(match[1]);
  return response.arrayBuffer();
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { id } = await params;

  const { data: teste } = await supabase
    .from("voltlab_testes")
    .select<string, TesteComRelacoes>(
      "tipo_bateria, tipo_teste, quimica, serie, paralelo, cap_nominal_ah, corrente_a, cap_mah, energia_wh, duracao_s, saude_pct, resultado, bat_res_mohm, ir_mohm, ir_incerteza_mohm, queda_1c_cel_v, queda_max_v, corrente_max_a, bms_cortou, bms_corrente_a, laudo_numero, ordens_servico(clientes(nome)), voltlab_laudos(data_teste, responsavel_tecnico, token_publico)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!teste) {
    return NextResponse.json({ error: "Teste não encontrado" }, { status: 404 });
  }

  const { data: config } = await supabase.from("configuracoes_unidade").select("etiqueta_logo_url").eq("unidade", "voltlab").single();

  const origin = new URL(request.url).origin;
  const laudoUrl = teste.voltlab_laudos ? `${origin}/laudo/${teste.voltlab_laudos.token_publico}` : origin;
  const qrCodeDataUrl = await QRCode.toDataURL(laudoUrl, { margin: 1, width: 300 });

  const [fontRegular, fontBold] = await Promise.all([loadGoogleFont("Sora", 400), loadGoogleFont("Sora", 700)]);

  const nomeArquivo = `etiqueta-teste-${hojeBR()}-${slugify(teste.ordens_servico?.clientes?.nome ?? "avulso") || "avulso"}.png`;

  return new ImageResponse(
    EtiquetaTesteImage({
      logoUrl: config?.etiqueta_logo_url ?? null,
      numeroLabel: teste.laudo_numero ?? "—",
      clienteNome: teste.ordens_servico?.clientes?.nome ?? "Teste avulso",
      tipoBateria: teste.tipo_bateria,
      tipoTeste: teste.tipo_teste,
      quimica: teste.quimica,
      serie: teste.serie,
      paralelo: teste.paralelo,
      capNominalAh: teste.cap_nominal_ah,
      capMedidaAh: teste.cap_mah != null ? teste.cap_mah / 1000 : null,
      energiaWh: teste.energia_wh,
      duracaoS: teste.duracao_s,
      correnteA: teste.corrente_a,
      saudePct: teste.saude_pct,
      resultado: teste.resultado,
      batResMohm: teste.bat_res_mohm,
      irMohm: teste.ir_mohm,
      irIncertezaMohm: teste.ir_incerteza_mohm,
      queda1cCelV: teste.queda_1c_cel_v,
      quedaMaxV: teste.queda_max_v,
      correnteMaxA: teste.corrente_max_a,
      bmsCortou: teste.bms_cortou,
      bmsCorrenteA: teste.bms_corrente_a,
      dataTeste: teste.voltlab_laudos?.data_teste ?? hojeBR(),
      tecnico: teste.voltlab_laudos?.responsavel_tecnico ?? "Lucas Ramos Aragão",
      qrCodeDataUrl,
    }),
    {
      width: ETIQUETA_LARGURA,
      height: ETIQUETA_TESTE_ALTURA,
      fonts: [
        { name: "Sora", data: fontRegular, weight: 400, style: "normal" },
        { name: "Sora", data: fontBold, weight: 700, style: "normal" },
      ],
      headers: {
        "Content-Disposition": `attachment; filename="${nomeArquivo}"`,
      },
    }
  );
}
