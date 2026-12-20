import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { LaudoPdf } from "@/components/voltlab/laudo-pdf";
import type { VoltlabLaudo } from "@/types";
import type { VoltlabTesteTipoTeste } from "@/types/database";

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

  // Uma OS pode ter um teste de capacidade E um dinâmico/rápido vinculados
  // ao mesmo laudo (COMPLEMENTO v3.1/v3.3) — nunca usar .maybeSingle() aqui,
  // senão quebra assim que o segundo teste existir.
  interface TesteDoLaudo {
    id: string;
    tipo_teste: VoltlabTesteTipoTeste;
    finalizado_em: string | null;
    tensao_recuperacao_v: number | null;
    ir_mohm: number | null;
    ir_incerteza_mohm: number | null;
    queda_1c_cel_v: number | null;
    classe_resistencia: string | null;
    queda_max_v: number | null;
    corrente_min_a: number | null;
    corrente_max_a: number | null;
    bms_cortou: boolean;
    bms_corrente_a: number | null;
    carregada_no_inicio: boolean | null;
    conclusoes: { texto: string; nivel: string }[] | null;
  }
  const { data: testes } = await supabase
    .from("voltlab_testes")
    .select<string, TesteDoLaudo>(
      "id, tipo_teste, finalizado_em, tensao_recuperacao_v, ir_mohm, ir_incerteza_mohm, queda_1c_cel_v, classe_resistencia, queda_max_v, corrente_min_a, corrente_max_a, bms_cortou, bms_corrente_a, carregada_no_inicio, conclusoes"
    )
    .eq("laudo_id", id);
  const testeCapacidade = testes?.find((t) => t.tipo_teste === "capacidade" || t.tipo_teste === "capacidade_pulsos") ?? null;
  const testeDinamico = testes?.find((t) => t.tipo_teste === "dinamico" || t.tipo_teste === "rapido") ?? null;
  const conclusoes =
    [...(testes ?? [])].sort((a, b) => (b.finalizado_em ?? "").localeCompare(a.finalizado_em ?? "")).find((t) => t.conclusoes?.length)
      ?.conclusoes ?? null;

  // Curva de descarga do teste de capacidade (se houver) — gráfico na
  // página 1 do laudo (ver CurvaDescarga em components/voltlab/laudo-pdf.tsx).
  const { data: leituras } = testeCapacidade
    ? await supabase.from("voltlab_testes_leituras").select("t_s, tensao_v").eq("teste_id", testeCapacidade.id).order("t_s", { ascending: true })
    : { data: null };

  const buffer = await renderToBuffer(
    LaudoPdf({
      laudo,
      config,
      clienteNome: cliente?.nome ?? "Cliente",
      clienteTelefone: cliente?.telefone ?? null,
      clienteCidadeUf: cidadeUf,
      leituras: leituras ?? [],
      tensaoRecuperacaoCapacidade: testeCapacidade?.tensao_recuperacao_v ?? null,
      carregadaNoInicio: testeCapacidade?.carregada_no_inicio ?? null,
      conclusoes,
      testeDinamico: testeDinamico
        ? {
            ir_mohm: testeDinamico.ir_mohm,
            ir_incerteza_mohm: testeDinamico.ir_incerteza_mohm,
            queda_1c_cel_v: testeDinamico.queda_1c_cel_v,
            classe_resistencia: testeDinamico.classe_resistencia,
            queda_max_v: testeDinamico.queda_max_v,
            corrente_min_a: testeDinamico.corrente_min_a,
            corrente_max_a: testeDinamico.corrente_max_a,
            tensao_recuperacao_v: testeDinamico.tensao_recuperacao_v,
            bms_cortou: testeDinamico.bms_cortou,
            bms_corrente_a: testeDinamico.bms_corrente_a,
          }
        : null,
    })
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="laudo-${String(laudo.numero).padStart(4, "0")}.pdf"`,
    },
  });
}
