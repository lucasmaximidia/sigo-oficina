"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { PessoalRendaCategoria, PessoalItemSecao, PessoalCartaoCategoria } from "@/types";
import { somarMeses } from "@/lib/pessoal-datas";
import { CATEGORIAS_A_RECEBER, DESCRICAO_REPASSE_CARTAO } from "@/lib/pessoal-status";
import { hojeBR } from "@/lib/utils";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}
function strUp(fd: FormData, key: string) {
  const v = str(fd, key);
  return v ? v.toUpperCase() : v;
}
function parseValor(v: string) {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}
function num(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? parseValor(v) : 0;
}
function numOuNull(fd: FormData, key: string) {
  const v = fd.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  return parseValor(v);
}
function intOuNull(fd: FormData, key: string) {
  const v = fd.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function revalidarPessoal() {
  revalidatePath("/pessoal");
  revalidatePath("/pessoal/ano");
  revalidatePath("/pessoal/cartoes");
}

// ---------- Renda ----------

export async function createRenda(formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  const mes = str(formData, "mes");
  if (!descricao || !mes) throw new Error("Descrição e mês são obrigatórios");
  const { error } = await supabase.from("pessoal_renda").insert({
    mes,
    descricao,
    categoria: (str(formData, "categoria") as PessoalRendaCategoria) ?? "outro",
    valor_previsto: num(formData, "valor_previsto"),
  });
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

// Corrige descrição/categoria/previsto de uma renda já lançada. O campo
// "valor_real" só vem no formData quando o diálogo o mostra (já confirmado)
// — por isso só mexe nele quando presente, em vez de sempre sobrescrever.
export async function updateRenda(id: string, formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");
  const { error } = await supabase
    .from("pessoal_renda")
    .update({
      descricao,
      categoria: (str(formData, "categoria") as PessoalRendaCategoria) ?? "outro",
      valor_previsto: num(formData, "valor_previsto"),
      ...(formData.has("valor_real") ? { valor_real: num(formData, "valor_real") } : {}),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

export async function confirmarRenda(id: string, valorReal: number) {
  const supabase = await createClient();
  const { error } = await supabase.from("pessoal_renda").update({ valor_real: valorReal }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

// Soma dos lançamentos de cartão por conta de terceiros (oficina/VoltCity/
// outra pessoa) já marcados como repassados de volta nesse mês, e
// sincroniza com a renda fixa "CONTAS PAGAS POR TERCEIROS" — é assim que
// esse dinheiro entra na renda do mês. Usa uma descrição fixa pra nunca
// mexer num recebível avulso que o dono lançou na mão (ver createRenda com
// categoria "terceiros").
async function sincronizarRepasseCartao(mes: string) {
  const supabase = await createClient();
  const { data: lancamentos } = await supabase
    .from("pessoal_cartao_lancamentos")
    .select("valor_real, categoria, repassado_em")
    .eq("mes", mes)
    .is("deletado_em", null);

  const total = (lancamentos ?? [])
    .filter(
      (l) => l.repassado_em != null && l.valor_real != null && CATEGORIAS_A_RECEBER.includes(l.categoria as PessoalCartaoCategoria)
    )
    .reduce((acc, l) => acc + (l.valor_real ?? 0), 0);

  const { data: existente } = await supabase
    .from("pessoal_renda")
    .select("id")
    .eq("mes", mes)
    .eq("categoria", "terceiros")
    .eq("descricao", DESCRICAO_REPASSE_CARTAO)
    .is("deletado_em", null)
    .maybeSingle();

  if (existente) {
    const { error } = await supabase.from("pessoal_renda").update({ valor_previsto: total, valor_real: total }).eq("id", existente.id);
    if (error) throw new Error(error.message);
  } else if (total > 0) {
    const { error } = await supabase.from("pessoal_renda").insert({
      mes,
      descricao: DESCRICAO_REPASSE_CARTAO,
      categoria: "terceiros",
      valor_previsto: total,
      valor_real: total,
    });
    if (error) throw new Error(error.message);
  }
}

// Marca (ou desmarca) um lançamento de cartão por conta de terceiros como já
// repassado de volta — cada um pode ser confirmado na hora que o dinheiro
// realmente cair, em vez de um botão único pro total do mês inteiro.
export async function marcarLancamentoRepassado(id: string, repassado: boolean) {
  const supabase = await createClient();
  const { data: lancamento, error: errSel } = await supabase
    .from("pessoal_cartao_lancamentos")
    .select("mes")
    .eq("id", id)
    .single();
  if (errSel || !lancamento) throw new Error(errSel?.message ?? "Lançamento não encontrado");

  const { error } = await supabase
    .from("pessoal_cartao_lancamentos")
    .update({ repassado_em: repassado ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error(error.message);

  await sincronizarRepasseCartao(lancamento.mes);
  revalidarPessoal();
}

export async function deleteRenda(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("pessoal_renda").update({ deletado_em: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

// ---------- Itens do mês (contas fixas, carro, dízimo, extras) ----------

export async function createItemMes(formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  const mes = str(formData, "mes");
  const secao = str(formData, "secao") as PessoalItemSecao | null;
  if (!descricao || !mes || !secao) throw new Error("Descrição, mês e seção são obrigatórios");
  const { error } = await supabase.from("pessoal_itens_mes").insert({
    mes,
    secao,
    descricao,
    grupo: strUp(formData, "grupo"),
    forma_pagamento: str(formData, "forma_pagamento"),
    valor_previsto: num(formData, "valor_previsto"),
    eh_fixa: secao !== "fixa" && formData.get("eh_fixa") === "on",
  });
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

// Corrige descrição/grupo/forma de pagamento/previsto de um item já
// lançado. Valor real e "pago" são independentes: dá pra registrar um valor
// real sem marcar como pago (checkbox "pago" desmarcado limpa o pago_em,
// mesmo que já existisse um antes) — é assim que corrige um item marcado
// como pago sem querer.
export async function updateItemMes(id: string, formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");
  const pago = formData.get("pago") === "on";
  const { error } = await supabase
    .from("pessoal_itens_mes")
    .update({
      descricao,
      grupo: strUp(formData, "grupo"),
      forma_pagamento: str(formData, "forma_pagamento"),
      valor_previsto: num(formData, "valor_previsto"),
      valor_real: numOuNull(formData, "valor_real"),
      pago_em: pago ? (str(formData, "pago_em") ?? hojeBR()) : null,
      eh_fixa: formData.get("eh_fixa") === "on",
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

// dataPagamento null = valor confirmado mas ainda não pago (fica pendente
// até alguém marcar como pago depois, no mesmo diálogo ou editando o item).
export async function confirmarItemMes(id: string, valorReal: number, dataPagamento: string | null) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("pessoal_itens_mes")
    .update({ valor_real: valorReal, pago_em: dataPagamento })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

export async function deleteItemMes(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("pessoal_itens_mes").update({ deletado_em: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

// Copia os itens de carro/dízimo do mês anterior pro mês atual (sem valor
// real, como pendentes de novo) — poupa relançar todo mês os mesmos nomes,
// só o que muda é confirmar o valor quando pago. Contas extras não são
// copiadas, por natureza são avulsas. Itens marcados como fixo (eh_fixa, em
// qualquer seção) não entram aqui: repetem sozinhos (ver
// copiarContasFixasMesAtual em pessoal-copiar-fixas.ts), usando o valor
// real do mês anterior como nova previsão — incluir de novo aqui duplicaria
// o que já foi copiado automaticamente.
export async function copiarItensMesAnterior(mesAtual: string) {
  const supabase = await createClient();
  const mesAnterior = somarMeses(mesAtual, -1);

  const [{ data: itensAnteriores }, { data: cartaoAnteriores }] = await Promise.all([
    supabase
      .from("pessoal_itens_mes")
      .select("secao, descricao, grupo, forma_pagamento, valor_previsto")
      .eq("mes", mesAnterior)
      .in("secao", ["carro", "dizimo"])
      .eq("eh_fixa", false)
      .is("deletado_em", null),
    supabase
      .from("pessoal_cartao_lancamentos")
      .select("cartao_id, categoria, descricao, valor_previsto")
      .eq("mes", mesAnterior)
      .eq("eh_fixa", true)
      .is("deletado_em", null),
  ]);

  if ((!itensAnteriores || itensAnteriores.length === 0) && (!cartaoAnteriores || cartaoAnteriores.length === 0)) {
    throw new Error("Nenhum item fixo no mês anterior pra copiar");
  }

  if (itensAnteriores && itensAnteriores.length > 0) {
    const { error } = await supabase.from("pessoal_itens_mes").insert(
      itensAnteriores.map((item) => ({
        mes: mesAtual,
        secao: item.secao,
        descricao: item.descricao,
        grupo: item.grupo,
        forma_pagamento: item.forma_pagamento,
        valor_previsto: item.valor_previsto,
      }))
    );
    if (error) throw new Error(error.message);
  }

  if (cartaoAnteriores && cartaoAnteriores.length > 0) {
    const { error } = await supabase.from("pessoal_cartao_lancamentos").insert(
      cartaoAnteriores.map((l) => ({
        cartao_id: l.cartao_id,
        mes: mesAtual,
        categoria: l.categoria,
        descricao: l.descricao,
        valor_previsto: l.valor_previsto,
        eh_fixa: true,
      }))
    );
    if (error) throw new Error(error.message);
  }

  revalidarPessoal();
}

// ---------- Cartões ----------

export async function createCartao(formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const { error } = await supabase.from("pessoal_cartoes").insert({ nome });
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

export async function updateCartao(id: string, formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const { error } = await supabase.from("pessoal_cartoes").update({ nome }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

export async function setCartaoAtivo(id: string, ativo: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("pessoal_cartoes").update({ ativo }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

// "Exclui" o cartão a partir de um mês (inclusive) — não apaga a linha nem
// os lançamentos/fatura já lançados, só o mês de corte: meses anteriores ao
// corte continuam mostrando o cartão normalmente (histórico intacto), a
// confirmação de intenção (texto digitado) é feita no diálogo, aqui já
// chega como certa.
export async function excluirCartaoAPartir(id: string, mes: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("pessoal_cartoes").update({ excluido_a_partir_mes: mes }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

// ---------- Lançamentos de cartão ----------

// Registra uma compra no cartão. Se for parcelada (parcela_total > 1), gera
// uma linha por mês (mesmo valor em cada uma), todas com o mesmo compra_id
// — assim dá pra ver "3/6" e também excluir a compra inteira de uma vez.
// Uma mesma compra pode ser rateada em mais de uma categoria (ex: assinatura
// dividida entre Oficina e VoltCity) — cada categoria do rateio vira seu
// próprio compra_id, com as parcelas dela, pra poder editar/excluir cada
// parte do rateio sem afetar as outras.
export async function createLancamentoCartao(formData: FormData) {
  const supabase = await createClient();
  const cartaoId = str(formData, "cartao_id");
  const descricao = strUp(formData, "descricao");
  const mes = str(formData, "mes");
  if (!cartaoId || !descricao || !mes) throw new Error("Preencha todos os campos obrigatórios");

  const categorias = formData.getAll("rateio_categoria") as string[];
  const valores = formData.getAll("rateio_valor") as string[];
  if (categorias.length === 0 || categorias.length !== valores.length) {
    throw new Error("Preencha todos os campos obrigatórios");
  }

  const ehFixa = formData.get("eh_fixa") === "on";
  // Conta fixa (assinatura, seguro) não é parcela com fim marcado — ignora
  // o número de parcelas e lança só o mês atual; o "copiar do mês anterior"
  // é quem traz ela pros meses seguintes.
  const parcelaTotal = ehFixa ? 1 : Math.max(1, intOuNull(formData, "parcela_total") ?? 1);
  // Compra que começou antes de entrar no sistema (ex: já tá na 2ª de 5) —
  // "parcela_atual" deixa começar o lançamento dali em diante, sem recriar
  // as parcelas que já passaram.
  const parcelaInicial = ehFixa ? 1 : Math.min(parcelaTotal, Math.max(1, intOuNull(formData, "parcela_atual") ?? 1));

  const linhas = categorias.flatMap((categoria, idx) => {
    const compraId = crypto.randomUUID();
    const valorPrevisto = parseValor(valores[idx]);
    return Array.from({ length: parcelaTotal - parcelaInicial + 1 }, (_, i) => ({
      cartao_id: cartaoId,
      compra_id: compraId,
      mes: somarMeses(mes, i),
      categoria: categoria as PessoalCartaoCategoria,
      descricao,
      parcela_atual: parcelaInicial + i,
      parcela_total: parcelaTotal,
      valor_previsto: valorPrevisto,
      eh_fixa: ehFixa,
    }));
  });

  const { error } = await supabase.from("pessoal_cartao_lancamentos").insert(linhas);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

// Corrige descrição/categoria/previsto de um lançamento já criado — não mexe
// em cartão/parcela/compra_id, pra não bagunçar o agrupamento de uma compra
// parcelada (pra isso é excluir a compra inteira e relançar). "valor_real"
// só vem no formData quando o diálogo o mostra (já confirmado).
export async function updateLancamentoCartao(id: string, formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  const categoria = str(formData, "categoria") as PessoalCartaoCategoria | null;
  if (!descricao || !categoria) throw new Error("Preencha todos os campos obrigatórios");
  const { data, error } = await supabase
    .from("pessoal_cartao_lancamentos")
    .update({
      descricao,
      categoria,
      valor_previsto: num(formData, "valor_previsto"),
      eh_fixa: formData.get("eh_fixa") === "on",
      ...(formData.has("valor_real") ? { valor_real: num(formData, "valor_real") } : {}),
    })
    .eq("id", id)
    .select("mes, repassado_em")
    .single();
  if (error) throw new Error(error.message);
  // Se já tinha sido marcado como repassado, o valor pode ter mudado —
  // atualiza a renda sincronizada com o novo total.
  if (data.repassado_em != null) await sincronizarRepasseCartao(data.mes);
  revalidarPessoal();
}

export async function confirmarLancamentoCartao(id: string, valorReal: number) {
  const supabase = await createClient();
  const { error } = await supabase.from("pessoal_cartao_lancamentos").update({ valor_real: valorReal }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

// Confirma de uma vez todos os lançamentos ainda pendentes de um
// cartão/mês, assumindo que o valor cobrado bateu com o previsto — o
// atalho de "já sei o valor, paguei o cartão, confirmo" pro grosso dos
// lançamentos; os que vieram diferentes continuam editáveis um a um.
export async function confirmarFaturaCartao(cartaoId: string, mes: string) {
  const supabase = await createClient();
  const { data: pendentes } = await supabase
    .from("pessoal_cartao_lancamentos")
    .select("id, valor_previsto")
    .eq("cartao_id", cartaoId)
    .eq("mes", mes)
    .is("valor_real", null)
    .is("deletado_em", null);

  if (!pendentes || pendentes.length === 0) throw new Error("Nada pendente nesse cartão/mês");

  await Promise.all(
    pendentes.map((p) => supabase.from("pessoal_cartao_lancamentos").update({ valor_real: p.valor_previsto }).eq("id", p.id))
  );
  revalidarPessoal();
}

// Marca que a fatura em si (o total, pago pra administradora do cartão) foi
// quitada — diferente de confirmarFaturaCartao() acima, que só confirma o
// valor de cada compra. Cartões vencem em dias diferentes, por isso é por
// cartão/mês, não um controle só pro mês todo.
export async function marcarFaturaPaga(cartaoId: string, mes: string, dataPagamento?: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("pessoal_cartao_faturas")
    .upsert({ cartao_id: cartaoId, mes, pago_em: dataPagamento || hojeBR() }, { onConflict: "cartao_id,mes" });
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

export async function desmarcarFaturaPaga(cartaoId: string, mes: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("pessoal_cartao_faturas").delete().eq("cartao_id", cartaoId).eq("mes", mes);
  if (error) throw new Error(error.message);
  revalidarPessoal();
}

export async function deleteLancamentoCartao(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pessoal_cartao_lancamentos")
    .update({ deletado_em: new Date().toISOString() })
    .eq("id", id)
    .select("mes, repassado_em")
    .single();
  if (error) throw new Error(error.message);
  if (data.repassado_em != null) await sincronizarRepasseCartao(data.mes);
  revalidarPessoal();
}

// Exclui a compra inteira (todas as parcelas, passadas e futuras) — pra
// desfazer um lançamento parcelado errado sem ter que apagar linha por
// linha.
export async function deleteCompraCartao(compraId: string) {
  const supabase = await createClient();
  const { data: linhas, error: errSel } = await supabase
    .from("pessoal_cartao_lancamentos")
    .select("mes, repassado_em")
    .eq("compra_id", compraId)
    .is("deletado_em", null);
  if (errSel) throw new Error(errSel.message);

  const { error } = await supabase
    .from("pessoal_cartao_lancamentos")
    .update({ deletado_em: new Date().toISOString() })
    .eq("compra_id", compraId);
  if (error) throw new Error(error.message);

  const mesesComRepasse = [...new Set((linhas ?? []).filter((l) => l.repassado_em != null).map((l) => l.mes))];
  await Promise.all(mesesComRepasse.map((mes) => sincronizarRepasseCartao(mes)));
  revalidarPessoal();
}
