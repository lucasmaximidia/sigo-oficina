import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// url_pdf/url_xml são links públicos do Storage da Notaas/Supabase — abri-los
// direto num <a target="_blank"> só exibe o arquivo no navegador, não salva.
// Esta rota baixa o arquivo no servidor e devolve com Content-Disposition:
// attachment, forçando o diálogo de "Salvar como" independente do navegador.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tipo = new URL(request.url).searchParams.get("tipo");
  if (tipo !== "pdf" && tipo !== "xml") {
    return NextResponse.json({ erro: "tipo inválido" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: nota } = await supabase
    .from("notas_fiscais")
    .select("numero_nfse, url_pdf, url_xml")
    .eq("id", id)
    .maybeSingle();

  const urlArquivo = tipo === "pdf" ? nota?.url_pdf : nota?.url_xml;
  if (!nota || !urlArquivo) {
    return NextResponse.json({ erro: "Arquivo não encontrado" }, { status: 404 });
  }

  const resposta = await fetch(urlArquivo);
  if (!resposta.ok || !resposta.body) {
    return NextResponse.json({ erro: "Falha ao obter o arquivo" }, { status: 502 });
  }

  const nomeBase = nota.numero_nfse ? `nfse-${nota.numero_nfse}` : `nota-${id.slice(0, 8)}`;
  const contentType = tipo === "pdf" ? "application/pdf" : "application/xml";

  return new NextResponse(resposta.body, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${nomeBase}.${tipo}"`,
    },
  });
}
