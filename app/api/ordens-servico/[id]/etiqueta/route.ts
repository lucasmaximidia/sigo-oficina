import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { EtiquetaOsImage, ETIQUETA_LARGURA } from "@/components/ordens-servico/etiqueta-image";
import { EtiquetaOsImageVoltlab } from "@/components/ordens-servico/etiqueta-image-voltlab";
import { normalizarEtiquetaConfig, ETIQUETA_PX_POR_MM } from "@/lib/etiqueta-config";
import { formatDate, hojeBR, slugify } from "@/lib/utils";
import type { Unidade } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OsComRelacoes {
  numero: number;
  problema_relatado: string | null;
  data_entrada: string;
  unidade: Unidade;
  clientes: { nome: string; telefone: string | null } | null;
  equipamentos: { tipo: string; marca: string | null; modelo: string | null } | null;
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
  // O bloco "latin" (unicode-range começando em U+0000-00FF) cobre os acentos
  // do português e é sempre o último @font-face do CSS retornado.
  const matches = [...css.matchAll(/src: url\(([^)]+)\) format\('(?:opentype|truetype|woff)'\)/g)];
  const match = matches.at(-1);
  if (!match) throw new Error("Não foi possível carregar a fonte");
  const response = await fetch(match[1]);
  return response.arrayBuffer();
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { id } = await params;

  const { data: os } = await supabase
    .from("ordens_servico")
    .select<string, OsComRelacoes>(
      "numero, problema_relatado, data_entrada, unidade, clientes(nome, telefone), equipamentos(tipo, marca, modelo)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!os) {
    return NextResponse.json({ error: "Ordem de serviço não encontrada" }, { status: 404 });
  }

  const { data: config } = await supabase
    .from("configuracoes_unidade")
    .select("etiqueta_logo_url, etiqueta_os_config, telefone")
    .eq("unidade", os.unidade)
    .single();

  if (!config) {
    return NextResponse.json({ error: "Configurações não encontradas" }, { status: 500 });
  }

  const campoConfig = normalizarEtiquetaConfig("os", config.etiqueta_os_config);
  const isVoltlab = os.unidade === "voltlab";

  const equipamento = os.equipamentos;
  const equipamentoDescricao = equipamento
    ? [equipamento.marca, equipamento.modelo].filter(Boolean).join(" ") || equipamento.tipo
    : "Equipamento não informado";
  const equipamentoTipo = equipamento?.tipo ?? "Equipamento não informado";
  const equipamentoMarcaModelo = equipamento ? [equipamento.marca, equipamento.modelo].filter(Boolean).join(" · ") || null : null;

  // A VoltLab usa a tipografia de marca (Sora); a Oficina mantém Montserrat.
  const fontFamily = isVoltlab ? "Sora" : "Montserrat";
  const [fontRegular, fontBold] = await Promise.all([loadGoogleFont(fontFamily, 400), loadGoogleFont(fontFamily, 700)]);

  const dataHoje = hojeBR();
  const clienteSlug = slugify(os.clientes?.nome ?? "cliente") || "cliente";
  const nomeArquivo = `etiqueta-${dataHoje}-${clienteSlug}.png`;

  const elemento = isVoltlab
    ? EtiquetaOsImageVoltlab({
        config,
        campoConfig,
        numero: os.numero,
        clienteNome: os.clientes?.nome ?? "Cliente não informado",
        clienteTelefone: os.clientes?.telefone ?? null,
        problema: os.problema_relatado || "Sem descrição do problema",
        equipamentoTipo,
        equipamentoMarcaModelo,
        dataEntrada: formatDate(os.data_entrada),
      })
    : EtiquetaOsImage({
        config,
        campoConfig,
        numero: os.numero,
        clienteNome: os.clientes?.nome ?? "Cliente não informado",
        clienteTelefone: os.clientes?.telefone ?? null,
        problema: os.problema_relatado || "Sem descrição do problema",
        equipamentoDescricao,
        dataEntrada: formatDate(os.data_entrada),
      });

  return new ImageResponse(elemento, {
    width: ETIQUETA_LARGURA,
    height: campoConfig.alturaMm * ETIQUETA_PX_POR_MM,
    fonts: [
      { name: fontFamily, data: fontRegular, weight: 400, style: "normal" },
      { name: fontFamily, data: fontBold, weight: 700, style: "normal" },
    ],
    headers: {
      "Content-Disposition": `attachment; filename="${nomeArquivo}"`,
    },
  });
}
