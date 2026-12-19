"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { VoltlabComandoTipo } from "@/types/database";
import type { VoltlabTestadorComando } from "@/types";

// Cria o registro de comando que o testador consulta no próximo heartbeat
// (ver app/api/voltlab/testador/route.ts). A tela "Ao vivo" acompanha o
// status desse registro (pendente -> executado/falhou) via Realtime —
// devolve a linha criada pra ela já saber o id a observar.
export async function enviarComandoTestador(testeId: string, tipo: VoltlabComandoTipo): Promise<VoltlabTestadorComando> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Usuário não autenticado");

  const { data, error } = await supabase
    .from("voltlab_testador_comandos")
    .insert({ teste_id: testeId, tipo, criado_por: user.id })
    .select()
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/voltlab/testes");
  return data;
}

// BAT RES pode ser digitada na bancada (ação `bat_res` do testador) OU aqui
// no SIGO — vale sempre a última. Quando o teste já tem laudo vinculado,
// propaga pro campo correspondente do laudo também.
export async function atualizarBatRes(testeId: string, mohm: number | null) {
  const supabase = await createClient();

  const { data: teste, error: fetchError } = await supabase
    .from("voltlab_testes")
    .select("laudo_id")
    .eq("id", testeId)
    .single();
  if (fetchError) throw new Error(fetchError.message);

  const { error } = await supabase
    .from("voltlab_testes")
    .update({ bat_res_mohm: mohm, ultima_atualizacao: new Date().toISOString() })
    .eq("id", testeId);
  if (error) throw new Error(error.message);

  if (teste.laudo_id) {
    const { error: laudoError } = await supabase
      .from("voltlab_laudos")
      .update({ resistencia_interna: mohm })
      .eq("id", teste.laudo_id);
    if (laudoError) throw new Error(laudoError.message);
  }

  revalidatePath("/voltlab/testes");
  revalidatePath(`/voltlab/testes/${testeId}`);
}

interface OsComRelacoes {
  id: string;
  numero: number;
  clientes: { nome: string } | null;
  equipamentos: { marca: string | null; modelo: string | null; tipo: string } | null;
}

export interface OsVoltlabAberta {
  id: string;
  numero: number;
  cliente: string;
  equipamento: string;
}

// Lista pro dialog "Vincular a uma OS" — mesmo critério de "em aberto" usado
// na ação listar_os do testador (ver app/api/voltlab/testador/route.ts).
export async function listarOsVoltlabAbertas(): Promise<OsVoltlabAberta[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ordens_servico")
    .select<string, OsComRelacoes>("id, numero, clientes(nome), equipamentos(marca, modelo, tipo)")
    .eq("unidade", "voltlab")
    .not("status", "in", "(finalizado,cancelado)")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);

  return (data ?? []).map((os) => ({
    id: os.id,
    numero: os.numero,
    cliente: os.clientes?.nome ?? "Cliente não informado",
    equipamento: os.equipamentos ? [os.equipamentos.marca, os.equipamentos.modelo].filter(Boolean).join(" ") || os.equipamentos.tipo : "",
  }));
}

// Passa o laudo Avulso de um teste pra uma OS escolhida, mantendo o
// histórico medido (capacidade, curva etc. continuam no mesmo laudo — só
// muda o vínculo e a numeração). A OS já tem um laudo pendente criado
// automaticamente na abertura (ver migração 0097); se ele ainda não foi
// preenchido, é descartado em favor do laudo Avulso. Se já tiver resultado
// (outra bateria já testada nessa OS), recusa — não há como decidir sozinho
// qual dos dois prevalece.
export async function vincularTesteAOs(testeId: string, osId: string) {
  const supabase = await createClient();

  const { data: teste, error: testeError } = await supabase
    .from("voltlab_testes")
    .select("laudo_id")
    .eq("id", testeId)
    .single();
  if (testeError) throw new Error(testeError.message);
  if (!teste.laudo_id) throw new Error("Este teste não tem laudo vinculado");

  const { data: os, error: osError } = await supabase.from("ordens_servico").select("numero").eq("id", osId).single();
  if (osError) throw new Error(osError.message);

  const { data: laudoDaOs, error: laudoOsError } = await supabase
    .from("voltlab_laudos")
    .select("id, conclusao")
    .eq("os_id", osId)
    .maybeSingle();
  if (laudoOsError) throw new Error(laudoOsError.message);

  if (laudoDaOs && laudoDaOs.conclusao !== null) {
    throw new Error("Esta O.S. já tem um laudo com resultado preenchido — escolha outra O.S.");
  }

  if (laudoDaOs) {
    const { error: delError } = await supabase.from("voltlab_laudos").delete().eq("id", laudoDaOs.id);
    if (delError) throw new Error(delError.message);
  }

  const { error: updLaudoError } = await supabase
    .from("voltlab_laudos")
    .update({ os_id: osId, numero: os.numero, avulso_numero: null })
    .eq("id", teste.laudo_id);
  if (updLaudoError) throw new Error(updLaudoError.message);

  const laudoNumero = String(os.numero).padStart(4, "0");
  const { error: updTesteError } = await supabase
    .from("voltlab_testes")
    .update({ os_id: osId, laudo_numero: laudoNumero })
    .eq("id", testeId);
  if (updTesteError) throw new Error(updTesteError.message);

  revalidatePath("/voltlab/testes");
  revalidatePath(`/voltlab/testes/${testeId}`);
  revalidatePath("/laudos");
}
