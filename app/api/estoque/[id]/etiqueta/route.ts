import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { carregarFontesEtiquetaPeca, renderEtiquetaPecaImageResponse, type PecaEtiquetaDados } from "@/lib/etiqueta-peca";
import { normalizarEtiquetaConfig } from "@/lib/etiqueta-config";
import { slugify } from "@/lib/utils";
import type { Unidade } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { id } = await params;

  const { data: peca } = await supabase
    .from("pecas")
    .select<string, PecaEtiquetaDados & { unidade: Unidade }>("nome, codigo, preco_venda, unidade")
    .eq("id", id)
    .maybeSingle();

  if (!peca) {
    return NextResponse.json({ error: "Peça não encontrada" }, { status: 404 });
  }

  const { data: config } = await supabase
    .from("configuracoes_unidade")
    .select("logo_url, etiqueta_peca_config")
    .eq("unidade", peca.unidade)
    .single();

  if (!config) {
    return NextResponse.json({ error: "Configurações não encontradas" }, { status: 500 });
  }

  const fonts = await carregarFontesEtiquetaPeca();
  const nomeSlug = slugify(peca.nome) || "peca";
  const nomeArquivo = `etiqueta-${nomeSlug}.png`;
  const etiquetaConfig = normalizarEtiquetaConfig("peca", config.etiqueta_peca_config);

  return renderEtiquetaPecaImageResponse(peca, config.logo_url, fonts, etiquetaConfig, {
    "Content-Disposition": `attachment; filename="${nomeArquivo}"`,
  });
}
