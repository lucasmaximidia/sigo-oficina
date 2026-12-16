import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { OrcamentoPdf } from "@/components/orcamentos/orcamento-pdf";
import { OrcamentoVoltlabPdf } from "@/components/orcamentos/orcamento-voltlab-pdf";
import type { Orcamento } from "@/types";
import { numeroOrcamento } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OrcamentoComCliente extends Orcamento {
  clientes: { nome: string; telefone: string | null; cidade: string | null; estado: string | null } | null;
  voltlab_laudos: { numero: number } | null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { id } = await params;

  const [{ data: orcamento }, { data: itens }] = await Promise.all([
    supabase
      .from("orcamentos")
      .select<string, OrcamentoComCliente>("*, clientes(nome, telefone, cidade, estado), voltlab_laudos(numero)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("orcamento_itens").select("*").eq("orcamento_id", id).order("created_at", { ascending: true }),
  ]);

  if (!orcamento) {
    return NextResponse.json({ error: "Orçamento não encontrado" }, { status: 404 });
  }

  const { data: config } = await supabase
    .from("configuracoes_unidade")
    .select("*")
    .eq("unidade", orcamento.unidade)
    .single();
  if (!config) {
    return NextResponse.json({ error: "Configurações não encontradas" }, { status: 500 });
  }

  const cliente = orcamento.clientes;

  const buffer = await renderToBuffer(
    orcamento.unidade === "voltlab"
      ? OrcamentoVoltlabPdf({
          orcamento,
          itens: itens ?? [],
          config,
          clienteNome: cliente?.nome ?? "Cliente",
          clienteTelefone: cliente?.telefone ?? null,
          clienteCidadeUf: cliente ? [cliente.cidade, cliente.estado].filter(Boolean).join(" / ") || null : null,
          laudoNumero: orcamento.voltlab_laudos?.numero ?? null,
        })
      : OrcamentoPdf({
          orcamento,
          itens: itens ?? [],
          config,
          clienteNome: cliente?.nome ?? "Cliente",
          clienteTelefone: cliente?.telefone ?? null,
        })
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="orcamento-${numeroOrcamento(orcamento)}.pdf"`,
    },
  });
}
