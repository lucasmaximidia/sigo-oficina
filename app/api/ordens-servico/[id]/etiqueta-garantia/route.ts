import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { EtiquetaGarantiaImage, ETIQUETA_GARANTIA_LARGURA } from "@/components/ordens-servico/etiqueta-garantia-image";
import { normalizarEtiquetaConfig, ETIQUETA_PX_POR_MM } from "@/lib/etiqueta-config";
import { dataBR, diasAPartirDe, formatDate, hojeBR, slugify } from "@/lib/utils";
import type { Unidade } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OsComRelacoes {
  numero: number;
  status: string;
  data_finalizacao: string | null;
  garantia_dias: number;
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
      "numero, status, data_finalizacao, garantia_dias, unidade, clientes(nome, telefone), equipamentos(tipo, marca, modelo)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!os) {
    return NextResponse.json({ error: "Ordem de serviço não encontrada" }, { status: 404 });
  }
  if (os.status !== "finalizado" || !os.data_finalizacao) {
    return NextResponse.json({ error: "A etiqueta de garantia só fica disponível após a OS ser finalizada" }, { status: 400 });
  }

  const { data: config } = await supabase
    .from("configuracoes_unidade")
    .select("etiqueta_logo_url, etiqueta_garantia_config")
    .eq("unidade", os.unidade)
    .single();

  if (!config) {
    return NextResponse.json({ error: "Configurações não encontradas" }, { status: 500 });
  }

  const campoConfig = normalizarEtiquetaConfig("garantia", config.etiqueta_garantia_config);

  // Mesmo cálculo usado no Certificado de Garantia: a contagem começa na
  // finalização da OS, não na retirada do equipamento.
  const dataInicio = dataBR(os.data_finalizacao);
  const dataExpiracao = diasAPartirDe(dataInicio, os.garantia_dias);

  const equipamento = os.equipamentos;
  const equipamentoDescricao = equipamento
    ? [equipamento.marca, equipamento.modelo].filter(Boolean).join(" ") || equipamento.tipo
    : "Equipamento não informado";

  const [montserratRegular, montserratBold] = await Promise.all([
    loadGoogleFont("Montserrat", 400),
    loadGoogleFont("Montserrat", 700),
  ]);

  const dataHoje = hojeBR();
  const clienteSlug = slugify(os.clientes?.nome ?? "cliente") || "cliente";
  const nomeArquivo = `etiqueta-garantia-${dataHoje}-${clienteSlug}.png`;

  return new ImageResponse(
    EtiquetaGarantiaImage({
      config,
      campoConfig,
      clienteNome: os.clientes?.nome ?? "Cliente não informado",
      clienteTelefone: os.clientes?.telefone ?? null,
      equipamento: equipamentoDescricao,
      numeroOs: `OS-${String(os.numero).padStart(4, "0")}`,
      validadeGarantia: formatDate(dataExpiracao),
    }),
    {
      width: ETIQUETA_GARANTIA_LARGURA,
      height: campoConfig.alturaMm * ETIQUETA_PX_POR_MM,
      fonts: [
        { name: "Montserrat", data: montserratRegular, weight: 400, style: "normal" },
        { name: "Montserrat", data: montserratBold, weight: 700, style: "normal" },
      ],
      headers: {
        "Content-Disposition": `attachment; filename="${nomeArquivo}"`,
      },
    }
  );
}
