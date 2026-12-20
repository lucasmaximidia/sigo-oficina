import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

// Contrato fixo com o firmware do testador de baterias VoltLab (placa ESP32
// + carga eletrônica DL24 na bancada) — ver PROMPT_SIGO_Testador_VoltLab.md.
// NÃO alterar nomes de ações/campos sem avisar quem programou a placa.
//
// Autenticação por chave fixa (TESTADOR_KEY, variável de ambiente), não por
// login do SIGO nem pela anon key do Supabase — o testador não tem conta.
// Fora do grupo (app), nunca passa pelo middleware de autenticação; ver
// ROTAS_PUBLICAS em lib/supabase/middleware.ts.
//
// Todas as ações são idempotentes: o firmware pode reenviar a mesma
// mensagem depois de uma queda de Wi-Fi sem duplicar nem quebrar nada.

export const dynamic = "force-dynamic";

// Fallback só pro caso (não esperado) de uma mensagem vir sem "testador" —
// a identidade de verdade é sempre body.testador, o literal que o firmware
// manda em toda mensagem (ver config.h da bancada). Nunca comparar esse
// valor com o que está em configuracoes_unidade.voltlab_testador_id sem
// normalizar: um e-mail/config digitado diferente (maiúsculo etc.) quebra
// silenciosamente o match em app/(app)/voltlab/testes/page.tsx.
const TESTADOR = "bancada-1";

function semAcentos(texto: string, maxLen: number): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .slice(0, maxLen);
}

function formatarNumeroLaudo(numero: number | null, avulsoNumero: number | null): string {
  if (numero != null) return String(numero).padStart(4, "0");
  if (avulsoNumero != null) return `Avulso ${String(avulsoNumero).padStart(2, "0")}`;
  return "";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Body = Record<string, any>;

export async function POST(request: Request) {
  const chave = request.headers.get("x-testador-key");
  if (!chave || chave !== process.env.TESTADOR_KEY) {
    return NextResponse.json({ ok: false, erro: "nao_autorizado" }, { status: 401 });
  }

  let body: Body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, erro: "json_invalido" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const acao = body.acao as string;

  switch (acao) {
    case "heartbeat":
      return heartbeat(supabase, body);
    case "comando_ok":
      return comandoOk(supabase, body);
    case "listar_os":
      return listarOs(supabase);
    case "iniciar":
      return iniciar(supabase, body);
    case "leituras":
      return leituras(supabase, body);
    case "estado":
      return estado(supabase, body);
    case "finalizar":
      return finalizar(supabase, body);
    case "bat_res":
      return batRes(supabase, body);
    default:
      return NextResponse.json({ ok: false, erro: "acao_desconhecida" }, { status: 400 });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function heartbeat(supabase: any, body: Body) {
  await supabase.from("voltlab_testador_status").upsert(
    {
      testador: body.testador ?? TESTADOR,
      online_em: new Date().toISOString(),
      firmware: body.firmware ?? null,
      rssi: body.rssi ?? null,
      estado: body.estado ?? null,
      teste_id: body.teste_id ?? null,
      tensao_v: body.v ?? null,
      corrente_a: body.i ?? null,
    },
    { onConflict: "testador" }
  );

  let comando: { id: string; tipo: string } | null = null;
  if (body.teste_id) {
    const { data } = await supabase
      .from("voltlab_testador_comandos")
      .select("id, tipo")
      .eq("teste_id", body.teste_id)
      .eq("status", "pendente")
      .order("criado_em", { ascending: true })
      .limit(1)
      .maybeSingle();
    comando = data ?? null;
  }

  const { data: config } = await supabase
    .from("configuracoes_unidade")
    .select("voltlab_faixa_verde_pct, voltlab_faixa_amarela_pct")
    .eq("unidade", "voltlab")
    .maybeSingle();

  return NextResponse.json({
    ok: true,
    comando,
    faixa_verde: config?.voltlab_faixa_verde_pct ?? 80,
    faixa_amarela: config?.voltlab_faixa_amarela_pct ?? 60,
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function comandoOk(supabase: any, body: Body) {
  if (!body.comando_id) return NextResponse.json({ ok: false, erro: "comando_id_ausente" }, { status: 400 });
  await supabase
    .from("voltlab_testador_comandos")
    .update({ status: body.resultado === "falhou" ? "falhou" : "executado", detalhe: body.detalhe ?? null, executado_em: new Date().toISOString() })
    .eq("id", body.comando_id);
  return NextResponse.json({ ok: true });
}

interface OsAberta {
  id: string;
  numero: number;
  clientes: { nome: string } | null;
  equipamentos: { marca: string | null; modelo: string | null; tipo: string | null } | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function listarOs(supabase: any) {
  const { data } = await supabase
    .from("ordens_servico")
    .select("id, numero, clientes(nome), equipamentos(marca, modelo, tipo)")
    .eq("unidade", "voltlab")
    .not("status", "in", "(finalizado,cancelado)")
    .order("created_at", { ascending: false })
    .limit(30);

  const os = ((data ?? []) as OsAberta[]).map((o) => {
    const equipamentoNome = [o.equipamentos?.marca, o.equipamentos?.modelo].filter(Boolean).join(" ").trim() || o.equipamentos?.tipo || "";
    return {
      id: o.id,
      numero: String(o.numero).padStart(4, "0"),
      cliente: semAcentos(o.clientes?.nome ?? "", 20),
      equipamento: semAcentos(equipamentoNome, 20),
    };
  });

  return NextResponse.json({ ok: true, os });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function iniciar(supabase: any, body: Body) {
  if (!body.teste_id) return NextResponse.json({ ok: false, erro: "teste_id_ausente" }, { status: 400 });

  // Idempotente: se o teste já existe (reenvio depois de queda de Wi-Fi),
  // só devolve o número do laudo de novo, sem recriar nada.
  const { data: existente } = await supabase.from("voltlab_testes").select("laudo_numero").eq("id", body.teste_id).maybeSingle();
  if (existente) return NextResponse.json({ ok: true, laudo_numero: existente.laudo_numero });

  let laudoId: string | null = null;
  let laudoNumero = "";

  if (body.os_id) {
    // A OS da VoltLab já nasce com um laudo pendente (trigger em
    // ordens_servico) — busca o que já existe; se por algum motivo não
    // existir ainda, cria um na hora.
    const { data: laudo } = await supabase
      .from("voltlab_laudos")
      .select("id, numero, avulso_numero")
      .eq("os_id", body.os_id)
      .maybeSingle();
    if (laudo) {
      laudoId = laudo.id;
      laudoNumero = formatarNumeroLaudo(laudo.numero, laudo.avulso_numero);
    } else {
      const { data: novo, error } = await supabase
        .from("voltlab_laudos")
        .insert({ os_id: body.os_id })
        .select("id, numero, avulso_numero")
        .single();
      if (error || !novo) return NextResponse.json({ ok: false, erro: "falha_criar_laudo" }, { status: 500 });
      laudoId = novo.id;
      laudoNumero = formatarNumeroLaudo(novo.numero ?? null, novo.avulso_numero ?? null);
    }
  } else {
    // Teste avulso, sem OS — numeração própria (Avulso 01, 02...).
    const { data: novo, error } = await supabase.from("voltlab_laudos").insert({ os_id: null }).select("id, numero, avulso_numero").single();
    if (error || !novo) return NextResponse.json({ ok: false, erro: "falha_criar_laudo" }, { status: 500 });
    laudoId = novo.id;
    laudoNumero = formatarNumeroLaudo(novo.numero ?? null, novo.avulso_numero ?? null);
  }

  await supabase.from("voltlab_testes").insert({
    id: body.teste_id,
    os_id: body.os_id ?? null,
    laudo_id: laudoId,
    laudo_numero: laudoNumero,
    tipo_bateria: body.tipo_bateria ?? null,
    quimica: body.quimica ?? null,
    serie: body.serie ?? null,
    paralelo: body.paralelo ?? null,
    cap_nominal_ah: body.cap_nominal_ah ?? null,
    tipo_teste: body.tipo_teste ?? "capacidade",
    corrente_a: body.corrente_a ?? null,
    corte_v: body.corte_v ?? null,
    limite_min: body.limite_min ?? null,
    tensao_inicial_v: body.tensao_inicial_v ?? null,
    corrente_min_a: body.corrente_min_a ?? null,
    corrente_max_a: body.corrente_max_a ?? null,
    corrente_pulso_a: body.corrente_pulso_a ?? null,
  });

  await supabase
    .from("voltlab_testador_status")
    .upsert({ testador: body.testador ?? TESTADOR, estado: "em_teste", teste_id: body.teste_id }, { onConflict: "testador" });

  return NextResponse.json({ ok: true, laudo_numero: laudoNumero });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function leituras(supabase: any, body: Body) {
  const { data: teste } = await supabase.from("voltlab_testes").select("id").eq("id", body.teste_id).maybeSingle();
  if (!teste) return NextResponse.json({ ok: false, erro: "teste_inexistente" }, { status: 404 });

  const pontos = (body.leituras ?? []) as [number, number, number, number, number, number][];
  const linhas = pontos.map(([t_s, tensao_v, corrente_a, mah, wh, temp_c]) => ({
    teste_id: body.teste_id,
    t_s,
    tensao_v,
    corrente_a,
    mah,
    wh,
    temp_c,
  }));

  if (linhas.length > 0) {
    await supabase.from("voltlab_testes_leituras").upsert(linhas, { onConflict: "teste_id,t_s", ignoreDuplicates: true });
  }
  await supabase.from("voltlab_testes").update({ ultima_atualizacao: new Date().toISOString() }).eq("id", body.teste_id);

  return NextResponse.json({ ok: true, recebidas: linhas.length });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function estado(supabase: any, body: Body) {
  await supabase
    .from("voltlab_testes")
    .update({ status: body.status, ultima_atualizacao: new Date().toISOString() })
    .eq("id", body.teste_id);

  await supabase
    .from("voltlab_testador_status")
    .upsert(
      { testador: body.testador ?? TESTADOR, teste_id: body.teste_id, estado: body.status === "pausado" ? "pausado" : "em_teste" },
      { onConflict: "testador" }
    );

  return NextResponse.json({ ok: true });
}

function mapearEncerradoPor(motivoFim: string | null): { teste_encerrado_por: string | null; teste_encerrado_por_outro: string | null } {
  if (motivoFim === "corte") return { teste_encerrado_por: "corte_tensao", teste_encerrado_por_outro: null };
  if (motivoFim === "dl24") return { teste_encerrado_por: "protecao_bms", teste_encerrado_por_outro: null };
  if (motivoFim) return { teste_encerrado_por: "outro", teste_encerrado_por_outro: motivoFim };
  return { teste_encerrado_por: null, teste_encerrado_por_outro: null };
}

function mapearConclusao(resultado: string): string | null {
  if (resultado === "aprovada") return "aprovada";
  if (resultado === "atencao") return "com_ressalvas";
  if (resultado === "reprovada") return "substituicao";
  return null; // incompleto/informativo — fica pendente pra revisão manual
}

// Uma OS pode ter mais de um teste (capacidade + dinâmico rodados juntos,
// ou recepção + entrega) — todos escrevem na mesma linha de voltlab_laudos,
// então nunca se pode deixar o que terminar por último rebaixar
// silenciosamente o veredito que já estava lá (ex.: capacidade deu
// "aprovada", mas o dinâmico detectou BMS cortando sob carga — o laudo tem
// que continuar reprovado). Sempre fica a conclusão mais severa entre a que
// já estava e a recém-calculada.
const SEVERIDADE_CONCLUSAO: Record<string, number> = {
  aprovada: 0,
  com_ressalvas: 1,
  reparo: 2,
  substituicao: 3,
};
function conclusaoMaisSevera(atual: string | null, nova: string | null): string | null {
  if (nova === null) return atual;
  if (atual === null) return nova;
  return SEVERIDADE_CONCLUSAO[nova] >= SEVERIDADE_CONCLUSAO[atual] ? nova : atual;
}

// COMPLEMENTO v3.3 — "resultado" passa a vir pronto da placa (que já conhece
// as faixas verde/amarela, recebidas em todo heartbeat) em vez de ser
// sempre recalculado no servidor.
const RESULTADOS_VALIDOS = ["aprovada", "atencao", "reprovada", "incompleto"] as const;
type ResultadoValido = (typeof RESULTADOS_VALIDOS)[number];
function resultadoValido(valor: unknown): valor is ResultadoValido {
  return typeof valor === "string" && (RESULTADOS_VALIDOS as readonly string[]).includes(valor);
}
function motivoIncompleto(motivoFim: string | null): boolean {
  return motivoFim === "manual" || motivoFim === "tempo" || motivoFim === "erro";
}
// Severidade só entre os 3 resultados "normais" — "incompleto" é tratado à
// parte antes de chegar aqui (sempre vence, nunca perde por comparação).
const SEVERIDADE_RESULTADO: Record<ResultadoValido, number> = { aprovada: 0, atencao: 1, reprovada: 2, incompleto: 99 };
function piorResultado(a: ResultadoValido, b: ResultadoValido): ResultadoValido {
  return SEVERIDADE_RESULTADO[a] >= SEVERIDADE_RESULTADO[b] ? a : b;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function finalizar(supabase: any, body: Body) {
  const { data: teste } = await supabase
    .from("voltlab_testes")
    .select("laudo_id, laudo_numero, tipo_teste, corrente_a, corte_v, tensao_inicial_v")
    .eq("id", body.teste_id)
    .maybeSingle();
  if (!teste) return NextResponse.json({ ok: false, erro: "teste_inexistente" }, { status: 404 });

  const tipoTeste = teste.tipo_teste as string;
  // Só Capacidade e Capacidade+pulsos medem saúde (%) — nos outros vem null.
  const temSaude = tipoTeste === "capacidade" || tipoTeste === "capacidade_pulsos";
  const bmsCortou = Boolean(body.bms_cortou);
  const resultadoPlaca = resultadoValido(body.resultado) ? body.resultado : null;

  let saudePct: number | null = null;
  // "informativo" só aparece no fallback de firmware pré-3.3 (ver abaixo) —
  // por isso o tipo é string e não ResultadoValido.
  let resultado: string;

  if (resultadoPlaca === "incompleto") {
    // "incompleto" da placa sempre vence, em qualquer tipo de teste: é um
    // teste que não vale pra avaliar nada (ex.: bateria não estava
    // carregada no início), não "um resultado pior" pra comparar com faixa.
    resultado = "incompleto";
    if (temSaude) saudePct = body.saude_pct ?? null;
  } else if (temSaude) {
    const { data: config } = await supabase
      .from("configuracoes_unidade")
      .select("voltlab_faixa_verde_pct, voltlab_faixa_amarela_pct")
      .eq("unidade", "voltlab")
      .maybeSingle();
    const faixaVerde = config?.voltlab_faixa_verde_pct ?? 80;
    const faixaAmarela = config?.voltlab_faixa_amarela_pct ?? 60;

    saudePct = body.saude_pct ?? null;
    const resultadoFaixa: ResultadoValido =
      motivoIncompleto(body.motivo_fim ?? null) || saudePct == null
        ? "incompleto"
        : saudePct >= faixaVerde
          ? "aprovada"
          : saudePct >= faixaAmarela
            ? "atencao"
            : "reprovada";

    // A placa já considera coisas que o SIGO não calcula aqui (resistência
    // alta nos pulsos, BMS cortou cedo etc.) — grava o PIOR entre o que ela
    // mandou e o que as faixas atuais dizem, cobrindo o caso de a placa ter
    // ficado offline com faixas desatualizadas.
    resultado = resultadoFaixa === "incompleto" ? "incompleto" : resultadoPlaca ? piorResultado(resultadoPlaca, resultadoFaixa) : resultadoFaixa;
  } else {
    // Rápido e Dinâmico não têm % de saúde — nada do SIGO pra comparar,
    // grava exatamente o que a placa mandar. O fallback abaixo é só pra
    // teste rodado com firmware anterior ao 3.3, que não manda "resultado".
    resultado = resultadoPlaca ?? (motivoIncompleto(body.motivo_fim ?? null) ? "incompleto" : bmsCortou ? "reprovada" : "informativo");
  }

  await supabase
    .from("voltlab_testes")
    .update({
      status: "concluido",
      motivo_fim: body.motivo_fim ?? null,
      finalizado_em: new Date().toISOString(),
      cap_mah: body.cap_mah ?? null,
      energia_wh: body.energia_wh ?? null,
      duracao_s: body.duracao_s ?? null,
      temp_max_c: body.temp_max_c ?? null,
      tensao_inicial_v: body.tensao_inicial_v ?? teste.tensao_inicial_v,
      tensao_final_v: body.tensao_final_v ?? null,
      corrente_media_a: body.corrente_media_a ?? null,
      saude_pct: saudePct,
      resultado,
      tensao_repouso_v: body.tensao_repouso_v ?? null,
      tensao_recuperacao_v: body.tensao_recuperacao_v ?? null,
      tensao_cel_inicial_v: body.tensao_cel_inicial_v ?? null,
      carregada_no_inicio: body.carregada_no_inicio ?? null,
      ir_mohm: body.ir_mohm ?? null,
      ir_incerteza_mohm: body.ir_incerteza_mohm ?? null,
      queda_max_v: body.queda_max_v ?? null,
      queda_1c_cel_v: body.queda_1c_cel_v ?? null,
      classe_resistencia: body.classe_resistencia ?? null,
      corrente_min_a: body.corrente_min_a ?? null,
      corrente_max_a: body.corrente_max_a ?? null,
      bms_cortou: bmsCortou,
      bms_corrente_a: body.bms_corrente_a ?? null,
      bms_tensao_v: body.bms_tensao_v ?? null,
      conclusoes: body.conclusoes ?? null,
      degraus: body.degraus ?? null,
      pulsos: body.pulsos ?? null,
      pulsos_capacidade: body.pulsos_capacidade ?? null,
      ultima_atualizacao: new Date().toISOString(),
    })
    .eq("id", body.teste_id);

  await supabase.from("voltlab_testador_status").upsert({ testador: body.testador ?? TESTADOR, estado: "livre", teste_id: null }, { onConflict: "testador" });

  if (teste.laudo_id) {
    const { data: laudoAtual } = await supabase.from("voltlab_laudos").select("conclusao").eq("id", teste.laudo_id).maybeSingle();
    const novaConclusao = conclusaoMaisSevera(laudoAtual?.conclusao ?? null, mapearConclusao(resultado));

    if (temSaude) {
      const encerradoPor = mapearEncerradoPor(body.motivo_fim ?? null);
      await supabase
        .from("voltlab_laudos")
        .update({
          capacidade_medida: body.cap_mah != null ? body.cap_mah / 1000 : null,
          energia_medida: body.energia_wh ?? null,
          tempo_teste_segundos: body.duracao_s ?? null,
          corrente_descarga: body.corrente_media_a ?? teste.corrente_a ?? null,
          tensao_corte: teste.corte_v ?? null,
          tensao_inicial: body.tensao_inicial_v ?? teste.tensao_inicial_v ?? null,
          tensao_final_repouso: body.tensao_final_v ?? null,
          teste_encerrado_por: encerradoPor.teste_encerrado_por,
          teste_encerrado_por_outro: encerradoPor.teste_encerrado_por_outro,
          conclusao: novaConclusao,
        })
        .eq("id", teste.laudo_id);
    } else {
      // Dinâmico/Rápido nunca mexem nos campos de capacidade do laudo (são
      // de outro teste, se houver) — só elevam a conclusão geral, a partir
      // do próprio resultado (que já reflete BMS, resistência alta etc.).
      await supabase.from("voltlab_laudos").update({ conclusao: novaConclusao }).eq("id", teste.laudo_id);
    }
  }

  return NextResponse.json({ ok: true, laudo_numero: teste.laudo_numero });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function batRes(supabase: any, body: Body) {
  await supabase.from("voltlab_testes").update({ bat_res_mohm: body.mohm ?? null }).eq("id", body.teste_id);
  return NextResponse.json({ ok: true });
}
