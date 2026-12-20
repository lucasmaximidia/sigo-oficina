"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import {
  consultarContaMercadoPago,
  consultarPagamentoMercadoPago,
  consultarOrderMercadoPago,
  criarLojaMercadoPago,
  criarCaixaMercadoPago,
  listarTerminaisMercadoPago,
  mudarModoTerminalMercadoPago,
  criarOrderCartao,
  cancelarOrderMercadoPago,
  type ContaMercadoPago,
} from "@/lib/pagamentos/mercado-pago";
import { montarPedidoKids } from "@/lib/kids-pedido";
import type { KidsTerminal } from "@/types";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}
function num(fd: FormData, key: string) {
  const v = fd.get(key);
  const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? n : 0;
}
function intOuNull(fd: FormData, key: string) {
  const v = fd.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function revalidarKids() {
  revalidatePath("/locacao/kids");
  revalidatePath("/kids/pagamento");
}

// Confere que quem está chamando a action é um admin ativo — usado em toda
// ação de gestão (operadores, preços) antes de qualquer escrita privilegiada.
async function exigirAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");

  const { data: perfil } = await supabase.from("profiles").select("role, ativo").eq("id", user.id).single();
  if (!perfil || perfil.role !== "admin" || !perfil.ativo) throw new Error("Só administradores podem fazer isso");
  return user;
}

// ---------- Operadores (gestão via service role — auth.admin.* exige isso) ----------

export interface OperadorKids {
  id: string;
  email: string | null;
  nome: string | null;
  ativo: boolean;
  created_at: string;
}

export async function listarOperadoresKids(): Promise<OperadorKids[]> {
  await exigirAdmin();

  // Via service role: a policy de profiles só libera cada usuário ler a
  // própria linha, e o admin precisa ler a de todos os operadores. E-mail
  // também não fica em profiles — só existe em auth.users, que só o cliente
  // service-role enxerga.
  const service = createServiceClient();
  const { data: perfis, error } = await service
    .from("profiles")
    .select("id, nome, ativo, created_at")
    .eq("role", "operador_kids")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  if (!perfis || perfis.length === 0) return [];

  const emailPorId = new Map<string, string | null>();
  await Promise.all(
    perfis.map(async (p) => {
      const { data } = await service.auth.admin.getUserById(p.id);
      emailPorId.set(p.id, data.user?.email ?? null);
    })
  );

  return perfis.map((p) => ({
    id: p.id,
    email: emailPorId.get(p.id) ?? null,
    nome: p.nome,
    ativo: p.ativo,
    created_at: p.created_at,
  }));
}

export async function criarOperadorKids(formData: FormData) {
  await exigirAdmin();
  const nome = str(formData, "nome");
  const email = str(formData, "email");
  const senha = str(formData, "senha");
  if (!nome) throw new Error("Informe o nome do operador");
  if (!email) throw new Error("Informe um e-mail (pode ser fictício)");
  if (!senha || senha.length < 6) throw new Error("A senha precisa ter pelo menos 6 caracteres");

  const service = createServiceClient();
  const { data, error } = await service.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
  });
  if (error) throw new Error(error.message);

  // O trigger on_auth_user_created já criou a linha em profiles (role
  // padrão 'admin') — aqui ajustamos pro papel certo e o nome.
  const { error: perfilError } = await service
    .from("profiles")
    .update({ role: "operador_kids", nome, updated_at: new Date().toISOString() })
    .eq("id", data.user.id);
  if (perfilError) throw new Error(perfilError.message);

  revalidarKids();
}

export async function alternarOperadorAtivo(id: string, ativo: boolean) {
  await exigirAdmin();
  const service = createServiceClient();
  const { error } = await service.from("profiles").update({ ativo, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarKids();
}

export async function redefinirSenhaOperador(id: string, novaSenha: string) {
  await exigirAdmin();
  if (!novaSenha || novaSenha.length < 6) throw new Error("A senha precisa ter pelo menos 6 caracteres");
  const service = createServiceClient();
  const { error } = await service.auth.admin.updateUserById(id, { password: novaSenha });
  if (error) throw new Error(error.message);
}

// ---------- Carrinhos/brinquedos (RLS já restringe a admin — cliente normal) ----------

export async function criarCarrinhoKids(formData: FormData) {
  const supabase = await createClient();
  const nome = str(formData, "nome");
  if (!nome) throw new Error("Informe o nome do carrinho");
  const temRastreador = formData.get("tem_rastreador") === "on";

  const { error } = await supabase.from("kids_carrinhos").insert({ nome, tem_rastreador: temRastreador });
  if (error) throw new Error(error.message);
  revalidarKids();
}

export async function salvarCarrinhoKids(id: string, formData: FormData) {
  const supabase = await createClient();
  const nome = str(formData, "nome");
  if (!nome) throw new Error("Informe o nome do carrinho");
  const temRastreador = formData.get("tem_rastreador") === "on";

  const { error } = await supabase
    .from("kids_carrinhos")
    .update({ nome, tem_rastreador: temRastreador, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidarKids();
}

export async function alternarCarrinhoAtivo(id: string, ativo: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("kids_carrinhos").update({ ativo, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarKids();
}

export async function removerCarrinhoKids(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("kids_carrinhos").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidarKids();
}

// ---------- Preços (RLS já restringe a admin — cliente normal) ----------

export async function criarPrecoKids(formData: FormData) {
  const supabase = await createClient();
  const tempoMin = intOuNull(formData, "tempo_min");
  if (!tempoMin || tempoMin <= 0) throw new Error("Informe o tempo em minutos");
  const valor = num(formData, "valor");

  const { error } = await supabase.from("kids_precos").insert({ tempo_min: tempoMin, valor, ordem: tempoMin });
  if (error) throw new Error(error.message);
  revalidarKids();
}

export async function salvarPrecoKids(id: string, formData: FormData) {
  const supabase = await createClient();
  const tempoMin = intOuNull(formData, "tempo_min");
  if (!tempoMin || tempoMin <= 0) throw new Error("Informe o tempo em minutos");
  const valor = num(formData, "valor");

  const { error } = await supabase
    .from("kids_precos")
    .update({ tempo_min: tempoMin, valor, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidarKids();
}

export async function alternarPrecoAtivo(id: string, ativo: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("kids_precos").update({ ativo, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarKids();
}

export async function removerPrecoKids(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("kids_precos").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidarKids();
}

// ---------- Pagamentos (operador) ----------

// Dinheiro e maquininha: o operador confirma que recebeu, e o pagamento já
// nasce "pago" — o valor nunca vem do formulário, só os tempos escolhidos.
export async function criarPagamentoManualKids(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");

  const temposRaw = str(formData, "tempos");
  const formaPagamento = str(formData, "forma_pagamento");
  const carrinhoId = str(formData, "carrinho_id");
  if (formaPagamento !== "dinheiro" && formaPagamento !== "maquininha") {
    throw new Error("Forma de pagamento inválida");
  }
  if (!carrinhoId) throw new Error("Escolha o carrinho");

  let tempos: unknown;
  try {
    tempos = JSON.parse(temposRaw ?? "[]");
  } catch {
    throw new Error("Escolha pelo menos um tempo");
  }
  const pedido = await montarPedidoKids(supabase, tempos);

  const { data: carrinho, error: carrinhoError } = await supabase
    .from("kids_carrinhos")
    .select("id")
    .eq("id", carrinhoId)
    .eq("ativo", true)
    .single();
  if (carrinhoError || !carrinho) throw new Error("Esse carrinho não está mais disponível");

  const { error } = await supabase.from("kids_pagamentos").insert({
    operador_id: user.id,
    tempo_min: pedido.tempoTotal,
    valor: pedido.valorTotal,
    itens: pedido.itens,
    forma_pagamento: formaPagamento,
    carrinho_id: carrinhoId,
    status: "pago",
    pagamento_manual: true,
    pago_em: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  revalidarKids();
}

// Só confere se o MP_ACCESS_TOKEN está configurado e de quem é a conta — não
// cria nenhuma cobrança nem move dinheiro, é uma consulta de leitura.
export async function testarConexaoPix(): Promise<ContaMercadoPago> {
  await exigirAdmin();
  return consultarContaMercadoPago();
}

const TOLERANCIA_VALOR_PIX = 0.01;

// Botão "Verificar pagamento" — caso o webhook atrase. Também é aqui que um
// QR expirado sem pagamento vira "expirado" de verdade no banco (o Mercado
// Pago não avisa expiração, só aprovação).
export async function verificarPagamentoPix(pagamentoId: string): Promise<{ status: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");

  const service = createServiceClient();
  const { data: pagamento, error } = await service
    .from("kids_pagamentos")
    .select("id, operador_id, status, valor, valor_pix, provedor_pagamento_id, pix_expira_em")
    .eq("id", pagamentoId)
    .single();
  if (error || !pagamento) throw new Error("Pagamento não encontrado");
  if (pagamento.operador_id !== user.id) throw new Error("Esse pagamento não é seu");
  if (pagamento.status !== "aguardando") return { status: pagamento.status };
  if (!pagamento.provedor_pagamento_id) throw new Error("Essa cobrança Pix ainda não foi gerada");

  if (pagamento.pix_expira_em && new Date(pagamento.pix_expira_em) < new Date()) {
    await service
      .from("kids_pagamentos")
      .update({ status: "expirado", updated_at: new Date().toISOString() })
      .eq("id", pagamentoId);
    return { status: "expirado" };
  }

  // Num pagamento misto, a cobrança Pix é só da parte restante (valor_pix),
  // não do total — o resto já foi confirmado em dinheiro/cartão na hora.
  const valorEsperado = pagamento.valor_pix ?? pagamento.valor;
  const statusMp = await consultarPagamentoMercadoPago(pagamento.provedor_pagamento_id);
  const valorBate = Math.abs(statusMp.transactionAmount - valorEsperado) < TOLERANCIA_VALOR_PIX;
  if (statusMp.status === "approved" && valorBate) {
    await service
      .from("kids_pagamentos")
      .update({ status: "pago", pago_em: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", pagamentoId);
    return { status: "pago" };
  }

  return { status: "aguardando" };
}

// Mesma ideia do "Verificar pagamento" do Pix, só que consultando a order
// da Orders API em vez do pagamento — pro caso do webhook de cartão atrasar.
export async function verificarPagamentoCartao(pagamentoId: string): Promise<{ status: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");

  const service = createServiceClient();
  const { data: pagamento, error } = await service
    .from("kids_pagamentos")
    .select("id, operador_id, status, valor, provedor_order_id")
    .eq("id", pagamentoId)
    .single();
  if (error || !pagamento) throw new Error("Pagamento não encontrado");
  if (pagamento.operador_id !== user.id) throw new Error("Esse pagamento não é seu");
  if (pagamento.status !== "aguardando") return { status: pagamento.status };
  if (!pagamento.provedor_order_id) throw new Error("Essa cobrança de cartão ainda não foi criada");

  const statusMp = await consultarOrderMercadoPago(pagamento.provedor_order_id);
  const valorBate = statusMp.valorPago != null && Math.abs(statusMp.valorPago - pagamento.valor) < TOLERANCIA_VALOR_PIX;
  if (statusMp.status === "processed" && valorBate) {
    await service
      .from("kids_pagamentos")
      .update({ status: "pago", pago_em: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", pagamentoId);
    return { status: "pago" };
  }
  if (statusMp.status === "failed" || statusMp.status === "canceled") {
    const novoStatus = statusMp.status === "canceled" ? "cancelado" : "recusado";
    await service.from("kids_pagamentos").update({ status: novoStatus, updated_at: new Date().toISOString() }).eq("id", pagamentoId);
    return { status: novoStatus };
  }

  return { status: "aguardando" };
}

// Apaga TODOS os pagamentos (e o log de webhooks Pix) — pensado pro período
// de testes, antes da operação de verdade na praça.
export async function limparPagamentosTesteKids() {
  await exigirAdmin();
  const service = createServiceClient();

  const { error: errorWebhooks } = await service.from("kids_pix_webhooks").delete().not("id", "is", null);
  if (errorWebhooks) throw new Error(errorWebhooks.message);

  const { error: errorPagamentos } = await service.from("kids_pagamentos").delete().not("id", "is", null);
  if (errorPagamentos) throw new Error(errorPagamentos.message);

  revalidarKids();
}

// ---------- Maquininhas Point Pro 3 (Fase B — admin) ----------

export async function listarTerminaisKids(): Promise<KidsTerminal[]> {
  await exigirAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.from("kids_terminais").select("*").order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

// Cria a loja (só na primeira maquininha — as seguintes reaproveitam a
// mesma loja) e o caixa dessa maquininha, e já salva a linha em
// kids_terminais. O terminal_id só vem depois, em sincronizarTerminalKids,
// quando a Pro 3 já tiver sido pareada ao caixa pelo app do Mercado Pago.
export async function criarTerminalKids(formData: FormData) {
  await exigirAdmin();
  const nome = str(formData, "nome");
  if (!nome) throw new Error("Informe o nome da maquininha");

  const supabase = await createClient();
  const { data: existente } = await supabase.from("kids_terminais").select("store_id").not("store_id", "is", null).limit(1).maybeSingle();

  let storeId: string;
  let caixa: { posId: string; nome: string };
  try {
    storeId = existente?.store_id ?? (await criarLojaMercadoPago({ nome: "VoltCity KIDS – Praça" })).storeId;
    caixa = await criarCaixaMercadoPago({ storeId, nome });
  } catch (erro) {
    // Qualquer falha de rede/API do Mercado Pago cai aqui — loga o erro real
    // nos logs da função (Vercel) e sempre relança um Error puro, pra nunca
    // vazar algo que o React trate como erro de render (minified #441).
    console.error("[criarTerminalKids] falha ao configurar loja/caixa no Mercado Pago:", erro);
    const mensagem = erro instanceof Error ? erro.message : "Falha ao falar com o Mercado Pago";
    throw new Error(mensagem);
  }

  const { error } = await supabase.from("kids_terminais").insert({ nome, store_id: storeId, pos_id: caixa.posId });
  if (error) throw new Error(error.message);
  revalidarKids();
}

// Depois que a Pro 3 for pareada ao caixa pelo app do Mercado Pago (escanear
// o QR da maquininha), busca o terminal_id real na API.
export async function sincronizarTerminalKids(id: string) {
  await exigirAdmin();
  const supabase = await createClient();
  const { data: terminal, error } = await supabase.from("kids_terminais").select("store_id, pos_id").eq("id", id).single();
  if (error || !terminal) throw new Error("Maquininha não encontrada");
  if (!terminal.store_id || !terminal.pos_id) throw new Error("Essa maquininha ainda não tem loja/caixa");

  const terminais = await listarTerminaisMercadoPago({ storeId: terminal.store_id, posId: terminal.pos_id });
  if (terminais.length === 0) throw new Error("Nenhum terminal encontrado nesse caixa ainda — pareie a Pro 3 pelo app do Mercado Pago primeiro");

  const { error: updateError } = await supabase
    .from("kids_terminais")
    .update({ terminal_id: terminais[0].terminalId, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (updateError) throw new Error(updateError.message);
  revalidarKids();
}

// Muda o modo na API do Mercado Pago e só grava no banco se a chamada deu
// certo — a Pro 3 ainda precisa ser reiniciada na mão pra aplicar.
export async function mudarModoTerminalKids(id: string, modo: "PDV" | "STANDALONE") {
  await exigirAdmin();
  const supabase = await createClient();
  const { data: terminal, error } = await supabase.from("kids_terminais").select("terminal_id").eq("id", id).single();
  if (error || !terminal?.terminal_id) throw new Error("Essa maquininha ainda não tem terminal_id — sincronize primeiro");

  await mudarModoTerminalMercadoPago(terminal.terminal_id, modo);

  const { error: updateError } = await supabase.from("kids_terminais").update({ modo, updated_at: new Date().toISOString() }).eq("id", id);
  if (updateError) throw new Error(updateError.message);
  revalidarKids();
}

export async function alternarTerminalAtivoKids(id: string, ativo: boolean) {
  await exigirAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("kids_terminais").update({ ativo, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarKids();
}

export async function removerTerminalKids(id: string) {
  await exigirAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("kids_terminais").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidarKids();
}

// Botão de teste de cobrança na tela "Maquininhas" — cria uma order de
// verdade (dinheiro de verdade, se não forem credenciais de teste), sem
// nenhum registro em kids_pagamentos, só pra confirmar que a Pro 3 recebe a
// cobrança sozinha. Use um valor baixo.
export async function testarCobrancaTerminalKids(id: string, valor: number): Promise<{ orderId: string; status: string }> {
  await exigirAdmin();
  if (!Number.isFinite(valor) || valor <= 0) throw new Error("Informe um valor válido");

  const supabase = await createClient();
  const { data: terminal, error } = await supabase.from("kids_terminais").select("terminal_id").eq("id", id).single();
  if (error || !terminal?.terminal_id) throw new Error("Essa maquininha ainda não tem terminal_id — sincronize primeiro");

  const order = await criarOrderCartao({
    pagamentoId: crypto.randomUUID(),
    valor,
    descricao: "Teste VoltCity KIDS",
    terminalId: terminal.terminal_id,
  });
  return { orderId: order.orderId, status: order.status };
}

export async function cancelarTesteCobrancaKids(orderId: string) {
  await exigirAdmin();
  await cancelarOrderMercadoPago(orderId, { emTerminal: true });
}
