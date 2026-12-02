import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import { CertificadoPdf } from "@/components/garantias/certificado-pdf";
import { dataBR, diasAPartirDe } from "@/lib/utils";
import type { Unidade } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OsComRelacoes {
  id: string;
  numero: number;
  status: string;
  data_finalizacao: string | null;
  garantia_dias: number;
  problema_relatado: string | null;
  unidade: Unidade;
  clientes: { nome: string; telefone: string | null } | null;
  equipamentos: { tipo: string; marca: string | null; modelo: string | null; numero_serie: string | null } | null;
}

export async function GET(request: Request, { params }: { params: Promise<{ osId: string }> }) {
  const supabase = await createClient();
  const { osId } = await params;

  const [{ data: os }, { data: itens }, { data: maoObraItens }] = await Promise.all([
    supabase
      .from("ordens_servico")
      .select<string, OsComRelacoes>(
        "id, numero, status, data_finalizacao, garantia_dias, problema_relatado, unidade, clientes(nome, telefone), equipamentos(tipo, marca, modelo, numero_serie)"
      )
      .eq("id", osId)
      .maybeSingle(),
    supabase.from("os_itens").select("id, descricao, quantidade").eq("os_id", osId).order("created_at", { ascending: true }),
    supabase.from("os_mao_obra_itens").select("id, descricao").eq("os_id", osId).order("created_at", { ascending: true }),
  ]);

  if (!os) {
    return NextResponse.json({ error: "Ordem de serviço não encontrada" }, { status: 404 });
  }

  const { data: config } = await supabase.from("configuracoes_unidade").select("*").eq("unidade", os.unidade).single();
  if (!config) {
    return NextResponse.json({ error: "Configurações não encontradas" }, { status: 500 });
  }
  if (os.status !== "finalizado" || !os.data_finalizacao) {
    return NextResponse.json({ error: "A garantia só é emitida após a OS ser finalizada" }, { status: 400 });
  }

  const dataInicio = dataBR(os.data_finalizacao);
  const dataExpiracao = diasAPartirDe(dataInicio, os.garantia_dias);

  const equipamento = os.equipamentos;
  const equipamentoDescricao = equipamento
    ? [equipamento.tipo, equipamento.marca, equipamento.modelo].filter(Boolean).join(" ")
    : "Equipamento não informado";

  let qrCodeDataUrl: string | null = null;
  if (config.garantia_qrcode) {
    const origin = new URL(request.url).origin;
    const verificationUrl = `${origin}/garantias/verificar/${os.id}`;
    qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, { margin: 1, width: 200 });
  }

  const buffer = await renderToBuffer(
    CertificadoPdf({
      numero: os.numero,
      clienteNome: os.clientes?.nome ?? "Cliente",
      clienteTelefone: os.clientes?.telefone ?? null,
      equipamentoDescricao,
      numeroSerie: equipamento?.numero_serie ?? null,
      problemaRelatado: os.problema_relatado,
      itens: itens ?? [],
      maoObraItens: maoObraItens ?? [],
      dataInicio,
      dataExpiracao,
      garantiaDias: os.garantia_dias,
      config,
      qrCodeDataUrl,
    })
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="garantia-os-${String(os.numero).padStart(4, "0")}.pdf"`,
    },
  });
}
