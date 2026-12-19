import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { LaudoPdf } from "@/components/voltlab/laudo-pdf";
import type { VoltlabLaudo } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface LaudoComOs extends VoltlabLaudo {
  ordens_servico: { clientes: { nome: string; telefone: string | null; cidade: string | null; estado: string | null } | null } | null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { id } = await params;

  const { data: laudo } = await supabase
    .from("voltlab_laudos")
    .select<string, LaudoComOs>("*, ordens_servico(clientes(nome, telefone, cidade, estado))")
    .eq("id", id)
    .maybeSingle();

  if (!laudo) {
    return NextResponse.json({ error: "Laudo não encontrado" }, { status: 404 });
  }

  const { data: config } = await supabase.from("configuracoes_unidade").select("*").eq("unidade", "voltlab").single();
  if (!config) {
    return NextResponse.json({ error: "Configurações não encontradas" }, { status: 500 });
  }

  const cliente = laudo.ordens_servico?.clientes ?? null;
  const cidadeUf = cliente ? [cliente.cidade, cliente.estado].filter(Boolean).join(" / ") || null : null;

  // Curva de descarga do teste de bancada vinculado (se houver) — gráfico
  // na página 1 do laudo (ver CurvaDescarga em components/voltlab/laudo-pdf.tsx).
  const { data: teste } = await supabase.from("voltlab_testes").select("id").eq("laudo_id", id).maybeSingle();
  const { data: leituras } = teste
    ? await supabase.from("voltlab_testes_leituras").select("t_s, tensao_v").eq("teste_id", teste.id).order("t_s", { ascending: true })
    : { data: null };

  const buffer = await renderToBuffer(
    LaudoPdf({
      laudo,
      config,
      clienteNome: cliente?.nome ?? "Cliente",
      clienteTelefone: cliente?.telefone ?? null,
      clienteCidadeUf: cidadeUf,
      leituras: leituras ?? [],
    })
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="laudo-${String(laudo.numero).padStart(4, "0")}.pdf"`,
    },
  });
}
