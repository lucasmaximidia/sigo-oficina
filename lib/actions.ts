"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { criarNotaFiscalComDecisao } from "@/lib/notas-fiscais-core";
import { enviarPushParaTodos } from "@/lib/push";
import { hojeBR, horaBR, dataHoraBR } from "@/lib/utils";
import { cpfCnpjValido } from "@/lib/cpf";
import { getUnidadeAtual } from "@/lib/unidade";
import {
  sincronizarPagamentoOsNaLocacao,
  sincronizarVendaPdvNaLocacao,
  removerSincroniaVendaPdv,
  restaurarSincroniaVendaPdv,
  sincronizarFretePagoNaLocacao,
} from "@/lib/locacao-voltlab-sync";
import type {
  Database,
  OsStatus,
  OsUrgencia,
  OsOrigem,
  FormaPagamento,
  TipoCartao,
  ItemOrigem,
  AgendaTipo,
  AgendaStatus,
  OrcamentoStatus,
  OrcamentoItemTipo,
  FreteStatus,
  FreteTipo,
  RetiradaTipo,
  EtiquetaTipo,
  EtiquetaTipoConfig,
} from "@/types";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}
function num(fd: FormData, key: string) {
  const v = fd.get(key);
  const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? n : 0;
}
// Campos de texto livre digitados pelo usuário são sempre salvos em maiúsculo,
// independente de como foram digitados (padroniza cadastros e relatórios).
function strUp(fd: FormData, key: string) {
  const v = str(fd, key);
  return v ? v.toUpperCase() : v;
}

// ---------- Clientes ----------
export async function createCliente(formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const cpfCnpj = str(formData, "cpf_cnpj");
  if (cpfCnpj && !cpfCnpjValido(cpfCnpj)) throw new Error("CPF/CNPJ inválido");
  const { data, error } = await supabase
    .from("clientes")
    .insert({
      nome,
      telefone: str(formData, "telefone"),
      email: str(formData, "email"),
      cpf_cnpj: cpfCnpj,
      inscricao_estadual: strUp(formData, "inscricao_estadual"),
      endereco: strUp(formData, "endereco"),
      bairro: strUp(formData, "bairro"),
      cidade: strUp(formData, "cidade"),
      estado: strUp(formData, "estado"),
      cep: str(formData, "cep")?.replace(/\D/g, "") || null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/clientes");
  revalidatePath("/dashboard");
  return data.id as string;
}

export async function updateCliente(id: string, formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const cpfCnpj = str(formData, "cpf_cnpj");
  if (cpfCnpj && !cpfCnpjValido(cpfCnpj)) throw new Error("CPF/CNPJ inválido");
  const { error } = await supabase
    .from("clientes")
    .update({
      nome,
      telefone: str(formData, "telefone"),
      email: str(formData, "email"),
      cpf_cnpj: cpfCnpj,
      inscricao_estadual: strUp(formData, "inscricao_estadual"),
      endereco: strUp(formData, "endereco"),
      bairro: strUp(formData, "bairro"),
      cidade: strUp(formData, "cidade"),
      estado: strUp(formData, "estado"),
      cep: str(formData, "cep")?.replace(/\D/g, "") || null,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/clientes");
}

// Atualização pontual de nome + CPF/CNPJ — usada quando o sistema precisa
// desse dado na hora de emitir nota fiscal (ex.: nota avulsa) e o cliente
// ainda não tinha. Ao contrário de updateCliente, não mexe nos outros
// campos do cadastro (telefone, endereço etc.), só nome e documento.
export async function atualizarDocumentoCliente(clienteId: string, input: { nome: string; cpfCnpj: string }) {
  if (!input.nome.trim()) throw new Error("Nome é obrigatório");
  if (!cpfCnpjValido(input.cpfCnpj)) throw new Error("CPF/CNPJ inválido");
  const supabase = await createClient();
  const { error } = await supabase
    .from("clientes")
    .update({ nome: input.nome.trim().toUpperCase(), cpf_cnpj: input.cpfCnpj })
    .eq("id", clienteId);
  if (error) throw new Error(error.message);
  revalidatePath("/clientes");
  revalidatePath("/notas-fiscais");
}

export async function createEquipamento(clienteId: string, formData: FormData) {
  const supabase = await createClient();
  const tipo = strUp(formData, "tipo");
  if (!tipo) throw new Error("Tipo é obrigatório");
  const { error } = await supabase.from("equipamentos").insert({
    cliente_id: clienteId,
    tipo,
    marca: strUp(formData, "marca"),
    modelo: strUp(formData, "modelo"),
    numero_serie: strUp(formData, "numero_serie"),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/clientes");
}

export async function updateEquipamento(id: string, osId: string, formData: FormData) {
  const tipo = strUp(formData, "tipo");
  if (!tipo) throw new Error("Tipo é obrigatório");
  const supabase = await createClient();
  const { error } = await supabase
    .from("equipamentos")
    .update({
      tipo,
      marca: strUp(formData, "marca"),
      modelo: strUp(formData, "modelo"),
      numero_serie: strUp(formData, "numero_serie"),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/clientes");
  revalidatePath(`/ordens-servico/${osId}`);
}

// ---------- Ordens de Serviço ----------

export interface HistoricoClienteOs {
  id: string;
  numero: number;
  dataEntrada: string | null;
  dataFinalizacao: string | null;
  status: OsStatus;
  equipamentoTipo: string | null;
  equipamentoMarca: string | null;
  garantiaStatus: "ativa" | "critica" | "expirada" | "sem_garantia" | null;
  garantiaExpiracao: string | null;
}

export interface HistoricoCliente {
  equipamentos: { id: string; tipo: string; marca: string | null; modelo: string | null; numero_serie: string | null }[];
  osRecentes: HistoricoClienteOs[];
}

// Pra avisar na tela de Nova OS se o cliente já foi atendido antes — mostra
// os equipamentos já cadastrados dele (pra reaproveitar em vez de duplicar)
// e as últimas OS, com o status de garantia de cada uma.
export async function buscarHistoricoCliente(clienteId: string): Promise<HistoricoCliente> {
  const supabase = await createClient();
  const unidade = await getUnidadeAtual();

  const [{ data: equipamentos, error: equipamentosError }, { data: osRaw, error: osError }, { data: garantias, error: garantiasError }] =
    await Promise.all([
      supabase
        .from("equipamentos")
        .select("id, tipo, marca, modelo, numero_serie")
        .eq("cliente_id", clienteId)
        .order("created_at", { ascending: false }),
      supabase
        .from("ordens_servico")
        .select("id, numero, data_entrada, data_finalizacao, status, equipamento_id")
        .eq("cliente_id", clienteId)
        .eq("unidade", unidade)
        .order("numero", { ascending: false })
        .limit(5),
      supabase.from("vw_garantias").select("os_id, status_garantia, data_expiracao").eq("cliente_id", clienteId),
    ]);
  if (equipamentosError) throw new Error(equipamentosError.message);
  if (osError) throw new Error(osError.message);
  if (garantiasError) throw new Error(garantiasError.message);

  const garantiaPorOsId = new Map((garantias ?? []).map((g) => [g.os_id, g]));
  const equipamentoPorId = new Map((equipamentos ?? []).map((e) => [e.id, e]));

  const osRecentes: HistoricoClienteOs[] = (osRaw ?? []).map((os) => {
    const garantia = garantiaPorOsId.get(os.id);
    const equipamento = os.equipamento_id ? equipamentoPorId.get(os.equipamento_id) : null;
    return {
      id: os.id,
      numero: os.numero,
      dataEntrada: os.data_entrada,
      dataFinalizacao: os.data_finalizacao,
      status: os.status as OsStatus,
      equipamentoTipo: equipamento?.tipo ?? null,
      equipamentoMarca: equipamento?.marca ?? null,
      garantiaStatus: garantia?.status_garantia ?? null,
      garantiaExpiracao: garantia?.data_expiracao ?? null,
    };
  });

  return { equipamentos: equipamentos ?? [], osRecentes };
}

export async function createOrdemServico(formData: FormData) {
  const supabase = await createClient();
  let clienteId = str(formData, "cliente_id");

  if (!clienteId) {
    const nome = strUp(formData, "cliente_nome");
    if (!nome) throw new Error("Informe o cliente");
    const { data: novoCliente, error: clienteError } = await supabase
      .from("clientes")
      .insert({ nome, telefone: str(formData, "cliente_telefone") })
      .select("id")
      .single();
    if (clienteError) throw new Error(clienteError.message);
    clienteId = novoCliente.id;
  }

  // Se o operador escolheu "mesmo equipamento de uma OS anterior", reaproveita
  // o registro existente em vez de criar um duplicado — mas sempre
  // confirmando que aquele equipamento é mesmo desse cliente.
  let equipamentoId: string | null = null;
  const equipamentoIdExistente = str(formData, "equipamento_id");
  if (equipamentoIdExistente) {
    const { data: equipamentoExistente, error: equipamentoExistenteError } = await supabase
      .from("equipamentos")
      .select("id")
      .eq("id", equipamentoIdExistente)
      .eq("cliente_id", clienteId)
      .single();
    if (equipamentoExistenteError || !equipamentoExistente) throw new Error("Equipamento inválido para esse cliente");
    equipamentoId = equipamentoExistente.id;
  } else {
    const tipoEquipamento = strUp(formData, "equipamento_tipo");
    if (tipoEquipamento) {
      const { data: equipamento, error: equipamentoError } = await supabase
        .from("equipamentos")
        .insert({
          cliente_id: clienteId,
          tipo: tipoEquipamento,
          marca: strUp(formData, "equipamento_marca"),
          modelo: strUp(formData, "equipamento_modelo"),
          numero_serie: strUp(formData, "equipamento_serie"),
        })
        .select("id")
        .single();
      if (equipamentoError) throw new Error(equipamentoError.message);
      equipamentoId = equipamento.id;
    }
  }

  const dataEntradaStr = str(formData, "data_entrada");
  const dataEntrada = dataEntradaStr ? dataHoraBR(dataEntradaStr, horaBR()) : undefined;
  const unidade = await getUnidadeAtual();

  const { data: os, error } = await supabase
    .from("ordens_servico")
    .insert({
      cliente_id: clienteId,
      equipamento_id: equipamentoId,
      problema_relatado: strUp(formData, "problema_relatado"),
      urgencia: (str(formData, "urgencia") as OsUrgencia) ?? "media",
      origem: (str(formData, "origem") as OsOrigem) ?? "balcao",
      status: "aguardando_orcamento",
      data_entrada: dataEntrada,
      unidade,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  revalidatePath("/ordens-servico");
  revalidatePath("/dashboard");
  return os.id as string;
}

export async function updateOrdemServicoValores(id: string, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("ordens_servico")
    .update({
      diagnostico: str(formData, "diagnostico"),
      valor_mao_obra: num(formData, "valor_mao_obra"),
      valor_frete: num(formData, "valor_frete"),
      desconto: num(formData, "desconto"),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/ordens-servico/${id}`);
}

export async function updateOrdemServicoStatus(id: string, status: OsStatus) {
  const supabase = await createClient();
  const patch: Database["public"]["Tables"]["ordens_servico"]["Update"] = { status };
  if (status === "finalizado") patch.data_finalizacao = new Date().toISOString();
  const { error } = await supabase.from("ordens_servico").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/ordens-servico/${id}`);
  revalidatePath("/ordens-servico");
  revalidatePath("/dashboard");
  revalidatePath("/garantias");
}

export async function updateObservacoesOs(id: string, observacoes: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("ordens_servico")
    .update({ observacoes_internas: observacoes.trim() || null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/ordens-servico/${id}`);
}

// O relato do cliente pode precisar de ajuste depois de aberta a OS (ex.:
// atendente esqueceu um detalhe, ou o cliente complementou por telefone).
export async function updateProblemaRelatado(id: string, problemaRelatado: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("ordens_servico")
    .update({ problema_relatado: problemaRelatado.trim().toUpperCase() || null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/ordens-servico/${id}`);
}

export async function createEmpresaAutorizada(formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const { data, error } = await supabase
    .from("empresas_autorizadas")
    .insert({ nome, telefone: str(formData, "telefone") })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/ordens-servico");
  revalidatePath("/financeiro");
  return data.id as string;
}

export async function updateOrdemServicoAutorizada(
  id: string,
  input: {
    empresaAutorizadaId: string | null;
    numeroOsAutorizada: string | null;
    referenciaAutorizada: string | null;
    produtoAutorizada: string | null;
    numeroSerieAutorizada: string | null;
  }
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("ordens_servico")
    .update({
      empresa_autorizada_id: input.empresaAutorizadaId,
      numero_os_autorizada: input.numeroOsAutorizada,
      referencia_autorizada: input.referenciaAutorizada,
      produto_autorizada: input.produtoAutorizada,
      numero_serie_autorizada: input.numeroSerieAutorizada,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/ordens-servico/${id}`);
  revalidatePath("/ordens-servico");
}

export async function setOrdemServicoParada(id: string, parada: boolean, motivo?: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("ordens_servico")
    .update({ parada, parada_motivo: parada ? motivo ?? null : null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/ordens-servico/${id}`);
  revalidatePath("/dashboard");
}

export async function deleteOrdemServico(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("ordens_servico").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/ordens-servico");
  revalidatePath("/dashboard");
  revalidatePath("/financeiro");
  revalidatePath("/garantias");
}

// Soma tudo que compõe o valor de uma OS (peças + mão de obra + frete -
// desconto) e quanto já foi pago até agora nos pagamentos registrados.
export async function getOsTotais(osId: string) {
  const supabase = await createClient();
  const [{ data: os }, { data: itens }, { data: pagamentos }] = await Promise.all([
    supabase.from("ordens_servico").select("valor_mao_obra, valor_frete, desconto").eq("id", osId).single(),
    supabase.from("os_itens").select("quantidade, valor_unitario").eq("os_id", osId),
    supabase.from("os_pagamentos").select("valor").eq("os_id", osId),
  ]);
  const totalItens = (itens ?? []).reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
  const total = os ? totalItens + os.valor_mao_obra + os.valor_frete - os.desconto : 0;
  const totalPago = (pagamentos ?? []).reduce((acc, p) => acc + p.valor, 0);
  return { total, totalPago };
}

// Registra um pagamento (total ou parcial/adiantado) numa OS, em qualquer
// status — o cliente pode pagar um sinal antes da OS ficar pronta. Quando a
// soma dos pagamentos quita o valor total, os campos legados de pagamento
// em ordens_servico são preenchidos com os dados desse pagamento: é esse
// sinal que o Financeiro (entradas, acerto com parceiros) e os relatórios
// usam pra saber que a OS está paga, então isso continua funcionando sem
// precisar mexer nessas telas.
export async function registrarPagamentoOs(
  osId: string,
  input: {
    formaPagamento: FormaPagamento;
    valor: number;
    data: string;
    tipoCartao?: TipoCartao | null;
    valorRecebidoLiquido?: number | null;
  }
) {
  const supabase = await createClient();
  if (input.valor <= 0) throw new Error("Informe um valor válido");
  const isCartao = input.formaPagamento === "cartao";
  const { data: pagamento, error } = await supabase
    .from("os_pagamentos")
    .insert({
      os_id: osId,
      forma_pagamento: input.formaPagamento,
      tipo_cartao: isCartao ? input.tipoCartao ?? null : null,
      valor: input.valor,
      valor_recebido_liquido: isCartao ? input.valorRecebidoLiquido ?? null : null,
      data: input.data,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { data: os } = await supabase.from("ordens_servico").select("numero, unidade").eq("id", osId).single();
  if (os?.unidade === "voltlab") {
    await sincronizarPagamentoOsNaLocacao(supabase, {
      osPagamentoId: pagamento.id,
      numeroOs: os.numero,
      data: input.data,
      formaPagamento: input.formaPagamento,
      valor: input.valor,
    });
  }

  const { total, totalPago } = await getOsTotais(osId);
  if (totalPago >= total - 0.001) {
    await supabase
      .from("ordens_servico")
      .update({
        forma_pagamento: input.formaPagamento,
        data_pagamento: input.data,
        tipo_cartao: isCartao ? input.tipoCartao ?? null : null,
        valor_pago_bruto: isCartao ? input.valor : null,
        valor_recebido_liquido: isCartao ? input.valorRecebidoLiquido ?? null : null,
      })
      .eq("id", osId);
  }

  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
}

// Remove um pagamento lançado errado. Se isso derrubar o total pago abaixo
// do valor da OS, os campos legados de pagamento são limpos — a OS volta a
// aparecer como não quitada no Financeiro até um novo pagamento fechar a
// conta.
export async function deleteOsPagamento(id: string, osId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("os_pagamentos").delete().eq("id", id);
  if (error) throw new Error(error.message);

  const { total, totalPago } = await getOsTotais(osId);
  if (totalPago < total - 0.001) {
    await supabase
      .from("ordens_servico")
      .update({
        forma_pagamento: null,
        data_pagamento: null,
        tipo_cartao: null,
        valor_pago_bruto: null,
        valor_recebido_liquido: null,
      })
      .eq("id", osId);
  }

  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
}

export async function setOrdemServicoRetirada(id: string, dataRetirada: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("ordens_servico").update({ data_retirada: dataRetirada }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/ordens-servico/${id}`);
  revalidatePath("/garantias");
}

// Reabre uma OS finalizada ou cancelada: volta para "aguardando pagamento" e
// limpa os pagamentos registrados (para corrigir um lançamento e registrar
// de novo). data_finalizacao é mantida de propósito — é o sinal de que essa
// OS já foi finalizada antes e precisa ser avisado na tela.
export async function reabrirOrdemServico(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("ordens_servico")
    .update({
      status: "aguardando_pagamento" as OsStatus,
      forma_pagamento: null,
      data_pagamento: null,
      tipo_cartao: null,
      valor_pago_bruto: null,
      valor_recebido_liquido: null,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  await supabase.from("os_pagamentos").delete().eq("os_id", id);
  revalidatePath("/financeiro");
  revalidatePath("/ordens-servico");
  revalidatePath(`/ordens-servico/${id}`);
  revalidatePath("/dashboard");
  revalidatePath("/garantias");
}

export async function addOsItem(osId: string, formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");
  const pecaId = str(formData, "peca_id");
  const origem = (str(formData, "origem") as ItemOrigem) ?? "estoque";
  const lojaParceiraId = str(formData, "loja_parceira_id");
  if (origem === "loja_parceira" && !lojaParceiraId) throw new Error("Selecione a loja parceira");

  const quantidade = Number(str(formData, "quantidade") ?? "1");
  const valorUnitario = num(formData, "valor_unitario");
  const custoUnitario = origem === "compra_emergencial" ? num(formData, "custo_unitario") : null;

  const { data: item, error } = await supabase
    .from("os_itens")
    .insert({
      os_id: osId,
      peca_id: pecaId,
      loja_parceira_id: origem === "loja_parceira" ? lojaParceiraId : null,
      descricao,
      origem,
      quantidade,
      valor_unitario: valorUnitario,
      custo_unitario: custoUnitario,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  if (pecaId && origem === "estoque") {
    await supabase.rpc("incrementar_quantidade_peca", { p_peca_id: pecaId, p_delta: -quantidade });
  }

  // Compra emergencial: o dinheiro já sai do caixa na hora da compra, antes
  // do cliente pagar a OS — então gera a despesa automaticamente aqui, pelo
  // custo real. O valor repassado ao cliente (valor_unitario) segue compondo
  // o total da OS normalmente; a margem entre os dois aparece sozinha no
  // Financeiro quando o cliente pagar, sem lançamento duplicado.
  if (origem === "compra_emergencial") {
    const { data: os } = await supabase.from("ordens_servico").select("numero").eq("id", osId).single();
    const numeroOs = os ? `OS #OS-${String(os.numero).padStart(4, "0")}` : "OS";
    const { error: despesaError } = await supabase.from("financeiro_despesas").insert({
      descricao: `COMPRA EMERGENCIAL - ${descricao} (${numeroOs})`,
      categoria: "Compra Emergencial",
      valor: quantidade * (custoUnitario ?? 0),
      os_item_id: item.id,
    });
    if (despesaError) throw new Error(`Item adicionado, mas a despesa não foi lançada: ${despesaError.message}`);
    revalidatePath("/financeiro");
  }

  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/estoque");
}

export async function updateOsItem(itemId: string, osId: string, formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");
  const quantidade = Number(str(formData, "quantidade") ?? "1");
  const valorUnitario = num(formData, "valor_unitario");

  const { data: itemAtual, error: itemError } = await supabase
    .from("os_itens")
    .select("origem, peca_id, quantidade, custo_unitario")
    .eq("id", itemId)
    .single();
  if (itemError) throw new Error(itemError.message);

  const custoUnitario = itemAtual.origem === "compra_emergencial" ? num(formData, "custo_unitario") : itemAtual.custo_unitario;

  const { error } = await supabase
    .from("os_itens")
    .update({ descricao, quantidade, valor_unitario: valorUnitario, custo_unitario: custoUnitario })
    .eq("id", itemId);
  if (error) throw new Error(error.message);

  // Corrige o estoque pela diferença entre a quantidade antiga e a nova.
  if (itemAtual.origem === "estoque" && itemAtual.peca_id) {
    const diferenca = itemAtual.quantidade - quantidade;
    if (diferenca !== 0) {
      await supabase.rpc("incrementar_quantidade_peca", { p_peca_id: itemAtual.peca_id, p_delta: diferenca });
    }
  }

  // Mantém a despesa da compra emergencial em dia com o novo custo.
  if (itemAtual.origem === "compra_emergencial") {
    await supabase
      .from("financeiro_despesas")
      .update({ valor: quantidade * (custoUnitario ?? 0) })
      .eq("os_item_id", itemId);
    revalidatePath("/financeiro");
  }

  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/estoque");
}

export async function removeOsItem(itemId: string, osId: string) {
  const supabase = await createClient();
  const { data: item } = await supabase
    .from("os_itens")
    .select("origem, peca_id, quantidade")
    .eq("id", itemId)
    .single();
  const { error } = await supabase.from("os_itens").delete().eq("id", itemId);
  if (error) throw new Error(error.message);
  // Devolve ao estoque a quantidade que tinha sido reservada pra esse item —
  // sem isso, remover um item lançado por engano deixava o estoque pra
  // sempre a menos, igual ao mesmo bug já corrigido pra venda do PDV.
  if (item?.origem === "estoque" && item.peca_id) {
    await supabase.rpc("incrementar_quantidade_peca", { p_peca_id: item.peca_id, p_delta: item.quantidade });
  }
  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/estoque");
}

// ---------- Mão de obra descrita ----------
async function recalcularMaoObraOs(osId: string) {
  const supabase = await createClient();
  const { data: itens, error } = await supabase.from("os_mao_obra_itens").select("valor").eq("os_id", osId);
  if (error) throw new Error(error.message);
  const total = (itens ?? []).reduce((acc, i) => acc + i.valor, 0);
  const { error: updateError } = await supabase.from("ordens_servico").update({ valor_mao_obra: total }).eq("id", osId);
  if (updateError) throw new Error(updateError.message);
}

export async function addOsMaoObraItem(osId: string, formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");
  const valor = num(formData, "valor");

  const { error } = await supabase.from("os_mao_obra_itens").insert({ os_id: osId, descricao, valor });
  if (error) throw new Error(error.message);

  await recalcularMaoObraOs(osId);
  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/ordens-servico");
  revalidatePath("/dashboard");
}

export async function removeOsMaoObraItem(itemId: string, osId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("os_mao_obra_itens").delete().eq("id", itemId);
  if (error) throw new Error(error.message);

  await recalcularMaoObraOs(osId);
  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/ordens-servico");
  revalidatePath("/dashboard");
}

// ---------- Fretes ----------
export async function createPrestadorFrete(formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const { data, error } = await supabase
    .from("prestadores_frete")
    .insert({ nome, telefone: str(formData, "telefone") })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/ordens-servico");
  revalidatePath("/financeiro");
  return data.id as string;
}

export async function addFrete(osId: string, formData: FormData) {
  const supabase = await createClient();
  const prestadorId = str(formData, "prestador_id");
  const tipo = (str(formData, "tipo") as FreteTipo | null) ?? "entrega";
  const { error } = await supabase.from("fretes").insert({
    os_id: osId,
    prestador_id: prestadorId,
    valor_custo: num(formData, "valor_custo"),
    tipo,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/financeiro");
}

export async function marcarFretePago(freteId: string, osId: string) {
  const supabase = await createClient();
  const dataPagamento = hojeBR();
  const { data: frete, error } = await supabase
    .from("fretes")
    .update({ status: "pago" as FreteStatus, data_pagamento: dataPagamento })
    .eq("id", freteId)
    .select("valor_custo")
    .single();
  if (error) throw new Error(error.message);

  const { data: os } = await supabase.from("ordens_servico").select("numero, unidade").eq("id", osId).single();
  if (os?.unidade === "voltlab") {
    await sincronizarFretePagoNaLocacao(supabase, {
      freteId,
      numeroOs: os.numero,
      valor: frete.valor_custo,
      dataPagamento,
    });
  }

  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/financeiro");
  revalidatePath("/locacao/financeiro");
}

export async function deleteFrete(freteId: string, osId: string) {
  const supabase = await createClient();
  // Se o frete tiver sido pago numa OS da VoltLab, a saída sincronizada em
  // locacao_despesas some junto (FK frete_id ON DELETE CASCADE).
  const { error } = await supabase.from("fretes").delete().eq("id", freteId);
  if (error) throw new Error(error.message);
  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/financeiro");
  revalidatePath("/locacao/financeiro");
}

// ---------- Estoque ----------
export async function createPeca(formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const { error } = await supabase.from("pecas").insert({
    nome,
    codigo: strUp(formData, "codigo"),
    categoria: strUp(formData, "categoria"),
    quantidade: Number(str(formData, "quantidade") ?? "0"),
    quantidade_minima: Number(str(formData, "quantidade_minima") ?? "2"),
    preco_custo: num(formData, "preco_custo"),
    preco_venda: num(formData, "preco_venda"),
    fornecedor_id: str(formData, "fornecedor_id"),
    unidade: await getUnidadeAtual(),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/estoque");
}

export async function updatePeca(id: string, formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const { error } = await supabase
    .from("pecas")
    .update({
      nome,
      codigo: strUp(formData, "codigo"),
      categoria: strUp(formData, "categoria"),
      quantidade: Number(str(formData, "quantidade") ?? "0"),
      quantidade_minima: Number(str(formData, "quantidade_minima") ?? "2"),
      preco_custo: num(formData, "preco_custo"),
      preco_venda: num(formData, "preco_venda"),
      fornecedor_id: str(formData, "fornecedor_id"),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/estoque");
}

export interface BalancoEstoqueItemInput {
  pecaId: string;
  pecaNome: string;
  pecaCodigo: string | null;
  quantidadeSistema: number;
  quantidadeContada: number;
}

export async function criarBalancoEstoque(itens: BalancoEstoqueItemInput[], observacao?: string | null) {
  const supabase = await createClient();
  if (itens.length === 0) throw new Error("Conte ao menos um item para salvar o balanço");

  const { data: balanco, error: balancoError } = await supabase
    .from("balancos_estoque")
    .insert({ observacao: observacao?.trim() || null })
    .select("id")
    .single();
  if (balancoError) throw new Error(balancoError.message);

  const linhas = itens.map((item) => ({
    balanco_id: balanco.id,
    peca_id: item.pecaId,
    peca_nome: item.pecaNome,
    peca_codigo: item.pecaCodigo,
    quantidade_sistema: item.quantidadeSistema,
    quantidade_contada: item.quantidadeContada,
    diferenca: item.quantidadeContada - item.quantidadeSistema,
  }));
  const { error: itensError } = await supabase.from("balanco_estoque_itens").insert(linhas);
  if (itensError) throw new Error(itensError.message);

  const atualizacoes = await Promise.all(
    itens.map((item) => supabase.from("pecas").update({ quantidade: item.quantidadeContada }).eq("id", item.pecaId))
  );
  const erroAtualizacao = atualizacoes.find((r) => r.error);
  if (erroAtualizacao?.error) throw new Error(erroAtualizacao.error.message);

  revalidatePath("/estoque");
  revalidatePath("/estoque/balanco");
  revalidatePath("/dashboard");
  return balanco.id as string;
}

export interface EntradaEstoqueItemInput {
  peca_id: string | null;
  novaPeca?: { nome: string; codigo: string | null; categoria: string | null };
  quantidade: number;
  valor_unitario: number;
}

export interface EntradaEstoqueParcelaInput {
  vencimento: string;
  valor: number;
}

export async function createEntradaEstoque(input: {
  lojaId: string | null;
  lojaNome: string | null;
  numeroNf: string | null;
  dataNf: string;
  dataChegada: string | null;
  valorTotal: number;
  observacoes: string | null;
  itens: EntradaEstoqueItemInput[];
  parcelas: EntradaEstoqueParcelaInput[];
}) {
  const supabase = await createClient();
  if (!input.dataNf) throw new Error("Data da NF é obrigatória");
  if (input.itens.length === 0) throw new Error("Adicione ao menos um item recebido");
  const unidade = await getUnidadeAtual();

  const { data: entrada, error } = await supabase
    .from("entradas_estoque")
    .insert({
      loja_id: input.lojaId,
      numero_nf: input.numeroNf,
      data_nf: input.dataNf,
      data_chegada: input.dataChegada,
      valor_total: input.valorTotal,
      observacoes: input.observacoes,
      unidade,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  for (const item of input.itens) {
    let pecaId = item.peca_id;
    if (!pecaId && item.novaPeca?.nome) {
      const { data: novaPeca, error: pecaError } = await supabase
        .from("pecas")
        .insert({
          nome: item.novaPeca.nome,
          codigo: item.novaPeca.codigo,
          categoria: item.novaPeca.categoria,
          preco_custo: item.valor_unitario,
          fornecedor_id: input.lojaId,
          quantidade: 0,
          unidade,
        })
        .select("id")
        .single();
      if (pecaError) throw new Error(pecaError.message);
      pecaId = novaPeca.id as string;
    }
    if (!pecaId) continue;

    const { error: itemError } = await supabase.from("entrada_estoque_itens").insert({
      entrada_id: entrada.id,
      peca_id: pecaId,
      quantidade: item.quantidade,
      valor_unitario: item.valor_unitario,
    });
    if (itemError) throw new Error(itemError.message);

    await supabase.rpc("incrementar_quantidade_peca", { p_peca_id: pecaId, p_delta: item.quantidade });
  }

  if (input.parcelas.length > 0) {
    const totalParcelas = input.parcelas.length;
    const descricao = `NF ${input.numeroNf ?? "s/ nº"}${input.lojaNome ? ` - ${input.lojaNome}` : ""}`.toUpperCase();
    const linhas = input.parcelas.map((p, i) => ({
      descricao,
      categoria: "PEÇAS",
      fornecedor: input.lojaNome,
      numero_documento: input.numeroNf,
      valor: p.valor,
      vencimento: p.vencimento,
      parcela_atual: totalParcelas > 1 ? i + 1 : null,
      parcela_total: totalParcelas > 1 ? totalParcelas : null,
      entrada_estoque_id: entrada.id,
    }));
    const { error: contasError } = await supabase.from("financeiro_contas").insert(linhas);
    if (contasError) throw new Error(contasError.message);
  }

  revalidatePath("/estoque");
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
  return entrada.id as string;
}

export async function createLojaParceira(formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const { data, error } = await supabase
    .from("lojas_parceiras")
    .insert({
      nome,
      especialidade: strUp(formData, "especialidade"),
      telefone: str(formData, "telefone"),
      tempo_entrega: strUp(formData, "tempo_entrega"),
      desconto_percentual: num(formData, "desconto_percentual"),
      cnpj: str(formData, "cnpj"),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/estoque");
  return data.id as string;
}

export async function updateLojaParceira(id: string, formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const { error } = await supabase
    .from("lojas_parceiras")
    .update({
      nome,
      especialidade: strUp(formData, "especialidade"),
      telefone: str(formData, "telefone"),
      tempo_entrega: strUp(formData, "tempo_entrega"),
      desconto_percentual: num(formData, "desconto_percentual"),
      cnpj: str(formData, "cnpj"),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/estoque");
  revalidatePath("/financeiro");
}

// ---------- PDV ----------
export interface PdvItemInput {
  peca_id: string | null;
  descricao: string;
  tipo: "peca" | "servico";
  quantidade: number;
  valor_unitario: number;
}

export interface PdvPagamentoInput {
  forma_pagamento: FormaPagamento;
  valor: number;
  tipo_cartao?: TipoCartao | null;
  valor_recebido_liquido?: number | null;
}

export async function finalizarVendaPdv(input: {
  clienteId: string | null;
  clienteNomeAvulso: string | null;
  pagamentos: PdvPagamentoInput[];
  desconto: number;
  itens: PdvItemInput[];
  clienteDesejaNota: boolean | null;
}) {
  const supabase = await createClient();
  const subtotal = input.itens.reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
  const total = Math.max(0, subtotal - input.desconto);

  if (input.pagamentos.length === 0) throw new Error("Selecione ao menos uma forma de pagamento");
  const totalPago = input.pagamentos.reduce((acc, p) => acc + p.valor, 0);
  if (Math.abs(totalPago - total) > 0.01) {
    throw new Error("A soma das formas de pagamento precisa bater com o total da venda");
  }

  const unidade = await getUnidadeAtual();
  const { data: venda, error } = await supabase
    .from("vendas_pdv")
    .insert({
      cliente_id: input.clienteId,
      cliente_nome_avulso: input.clienteNomeAvulso ? input.clienteNomeAvulso.toUpperCase() : input.clienteNomeAvulso,
      forma_pagamento: input.pagamentos[0].forma_pagamento,
      subtotal,
      desconto: input.desconto,
      total,
      unidade,
    })
    .select("id, numero")
    .single();
  if (error) throw new Error(error.message);

  if (unidade === "voltlab" && total > 0) {
    await sincronizarVendaPdvNaLocacao(supabase, {
      vendaId: venda.id,
      numero: venda.numero,
      data: hojeBR(),
      formaPagamento: input.pagamentos[0].forma_pagamento,
      valor: total,
    });
  }

  const { error: pagamentosError } = await supabase.from("venda_pagamentos").insert(
    input.pagamentos.map((p) => ({
      venda_id: venda.id,
      forma_pagamento: p.forma_pagamento,
      valor: p.valor,
      tipo_cartao: p.forma_pagamento === "cartao" ? (p.tipo_cartao ?? null) : null,
      valor_recebido_liquido: p.forma_pagamento === "cartao" ? (p.valor_recebido_liquido ?? null) : null,
    }))
  );
  if (pagamentosError) throw new Error(pagamentosError.message);

  if (input.itens.length > 0) {
    const { error: itensError } = await supabase.from("venda_itens").insert(
      input.itens.map((i) => ({
        venda_id: venda.id,
        peca_id: i.peca_id,
        descricao: i.descricao,
        tipo: i.tipo,
        quantidade: i.quantidade,
        valor_unitario: i.valor_unitario,
      }))
    );
    if (itensError) throw new Error(itensError.message);
  }

  for (const item of input.itens) {
    if (item.peca_id && item.tipo === "peca") {
      await supabase.rpc("incrementar_quantidade_peca", { p_peca_id: item.peca_id, p_delta: -item.quantidade });
    }
  }

  let clienteNome = input.clienteNomeAvulso?.toUpperCase() || "Consumidor";
  let clienteDocumento: string | null = null;
  if (input.clienteId) {
    const { data: cliente } = await supabase.from("clientes").select("nome, cpf_cnpj").eq("id", input.clienteId).single();
    if (cliente) {
      clienteNome = cliente.nome;
      clienteDocumento = cliente.cpf_cnpj;
    }
  }
  await criarNotaFiscalComDecisao({
    origem: "venda_pdv",
    vendaId: venda.id,
    clienteId: input.clienteId,
    clienteNome,
    clienteDocumento,
    valor: total,
    formasPagamento: input.pagamentos.map((p) => p.forma_pagamento),
    clienteDesejaNota: input.clienteDesejaNota,
  });

  revalidatePath("/pdv");
  revalidatePath("/estoque");
  return venda.id as string;
}

// ---------- Financeiro ----------
function addMeses(dataISO: string, meses: number): string {
  const [ano, mes, dia] = dataISO.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1 + meses, dia)).toISOString().slice(0, 10);
}

export async function createContaPagar(formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  const vencimento = str(formData, "vencimento");
  if (!descricao || !vencimento) throw new Error("Descrição e vencimento são obrigatórios");

  const categoria = strUp(formData, "categoria");
  const fornecedor = strUp(formData, "fornecedor");
  const numero_documento = strUp(formData, "numero_documento");
  const valor = num(formData, "valor");
  const totalParcelas = Math.max(1, Number(str(formData, "parcelas") ?? "1"));

  const linhas = Array.from({ length: totalParcelas }, (_, i) => ({
    descricao,
    categoria,
    fornecedor,
    numero_documento,
    valor,
    vencimento: addMeses(vencimento, i),
    parcela_atual: totalParcelas > 1 ? i + 1 : null,
    parcela_total: totalParcelas > 1 ? totalParcelas : null,
  }));

  const { error } = await supabase.from("financeiro_contas").insert(linhas);
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
}

export async function updateContaPagar(id: string, formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  const vencimento = str(formData, "vencimento");
  if (!descricao || !vencimento) throw new Error("Descrição e vencimento são obrigatórios");

  const { error } = await supabase
    .from("financeiro_contas")
    .update({
      descricao,
      categoria: strUp(formData, "categoria"),
      fornecedor: strUp(formData, "fornecedor"),
      numero_documento: strUp(formData, "numero_documento"),
      valor: num(formData, "valor"),
      vencimento,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
}

export async function marcarContaPaga(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("financeiro_contas")
    .update({ status: "pago", pago_em: hojeBR() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
}

export async function deleteContaPagar(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("financeiro_contas")
    .update({ deletado_em: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
  revalidatePath("/configuracoes/lixeira");
}

export async function restaurarContaPagar(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("financeiro_contas").update({ deletado_em: null }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
  revalidatePath("/configuracoes/lixeira");
}

export async function createDespesa(formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");
  const { error } = await supabase.from("financeiro_despesas").insert({
    descricao,
    categoria: strUp(formData, "categoria"),
    valor: num(formData, "valor"),
    data: str(formData, "data") ?? hojeBR(),
    cartao: formData.get("cartao") === "on",
  });
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
}

// Fecha a fatura do cartão: soma as despesas marcadas como "no cartão" e
// ainda não fechadas (normalmente só as de um mês — ver
// MesDespesaCartaoPendente/AcertoCartao, que separa por mês da compra),
// lança uma retirada com o total e marca essas despesas como fechadas. O
// gasto em si (financeiro_despesas) nunca é contado como saída sozinho —
// só a retirada representa a saída real do caixa, no dia em que a fatura é
// paga de verdade, não no dia da compra.
export async function fecharFaturaCartao(despesaIds: string[], dataPagamento: string) {
  if (despesaIds.length === 0) throw new Error("Nenhuma despesa selecionada");
  const supabase = await createClient();
  const { data: despesas } = await supabase
    .from("financeiro_despesas")
    .select("id, valor")
    .eq("cartao", true)
    .is("pago_em", null)
    .in("id", despesaIds);

  const pendentes = despesas ?? [];
  if (pendentes.length === 0) throw new Error("Nada pendente pra fechar");
  const total = pendentes.reduce((acc, d) => acc + d.valor, 0);

  const { error: retiradaError } = await supabase.from("financeiro_retiradas").insert({
    tipo: "fatura_cartao",
    descricao: "Fatura do cartão",
    valor: total,
    data: dataPagamento,
  });
  if (retiradaError) throw new Error(retiradaError.message);

  const { error: updateError } = await supabase
    .from("financeiro_despesas")
    .update({ pago_em: dataPagamento })
    .in(
      "id",
      pendentes.map((d) => d.id)
    );
  if (updateError) throw new Error(updateError.message);

  revalidatePath("/financeiro");
}

export async function deleteDespesa(id: string) {
  const supabase = await createClient();
  const { data: despesa } = await supabase.from("financeiro_despesas").select("os_item_id").eq("id", id).single();
  const { error } = await supabase
    .from("financeiro_despesas")
    .update({ deletado_em: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);

  // Se essa despesa foi gerada automaticamente por uma compra emergencial,
  // exclui também o item correspondente na OS — senão o item continua lá,
  // cobrado do cliente, sem mais nenhum registro do custo que ele teve.
  if (despesa?.os_item_id) {
    await supabase.from("os_itens").delete().eq("id", despesa.os_item_id);
  }

  revalidatePath("/financeiro");
  revalidatePath("/configuracoes/lixeira");
  revalidatePath("/ordens-servico");
}

export async function restaurarDespesa(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("financeiro_despesas").update({ deletado_em: null }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/configuracoes/lixeira");
}

export async function createRetirada(formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");
  const { error } = await supabase.from("financeiro_retiradas").insert({
    tipo: (str(formData, "tipo") as RetiradaTipo) ?? "outro",
    descricao,
    valor: num(formData, "valor"),
    data: str(formData, "data") ?? hojeBR(),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
}

export async function deleteRetirada(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("financeiro_retiradas")
    .update({ deletado_em: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/configuracoes/lixeira");
}

export async function restaurarRetirada(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("financeiro_retiradas").update({ deletado_em: null }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/configuracoes/lixeira");
}

// Ajuste manual do saldo em caixa — usado para reconciliar o saldo que o
// sistema calcula (a partir do que foi lançado) com o caixa físico real,
// por exemplo o saldo que já existia antes de começar a usar o SIGO.
export async function createAjusteCaixa(formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");
  const tipo = str(formData, "tipo") ?? "entrada";
  const valorAbsoluto = num(formData, "valor");
  const { error } = await supabase.from("financeiro_ajustes_caixa").insert({
    descricao,
    valor: tipo === "saida" ? -valorAbsoluto : valorAbsoluto,
    data: str(formData, "data") ?? hojeBR(),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
}

export async function deleteAjusteCaixa(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("financeiro_ajustes_caixa")
    .update({ deletado_em: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
  revalidatePath("/configuracoes/lixeira");
}

export async function restaurarAjusteCaixa(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("financeiro_ajustes_caixa").update({ deletado_em: null }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
  revalidatePath("/configuracoes/lixeira");
}

// Fecha a conta corrente com um parceiro que não emite boleto/NF: soma os
// itens de OS indicados (normalmente só os de um mês — ver
// MesParceiroPendente/AcertoParceiros, que separa por mês de finalização da
// OS), lança a retirada correspondente e marca os itens como pagos. Recebe
// a data real do pagamento em vez de usar "hoje" sempre — precisa pra dar
// baixa de um mês esquecido com a data correta, sem misturar com o mês
// corrente.
interface ItemParceiroCandidato {
  id: string;
  quantidade: number;
  valor_unitario: number;
  ordens_servico: { forma_pagamento: string | null } | null;
}

export async function fecharContaParceiro(lojaParceiraId: string, itemIds: string[], dataPagamento: string) {
  if (itemIds.length === 0) throw new Error("Nenhum item selecionado");
  const supabase = await createClient();
  const unidade = await getUnidadeAtual();
  const [{ data: loja }, { data: itensCandidatos }] = await Promise.all([
    supabase.from("lojas_parceiras").select("nome").eq("id", lojaParceiraId).single(),
    supabase
      .from("os_itens")
      .select<string, ItemParceiroCandidato>("id, quantidade, valor_unitario, ordens_servico(forma_pagamento)")
      .eq("origem", "loja_parceira")
      .eq("loja_parceira_id", lojaParceiraId)
      .eq("unidade", unidade)
      .in("id", itemIds)
      .is("pago_em", null),
  ]);
  if (!loja) throw new Error("Loja parceira não encontrada");

  // Só fecha itens de OS que o cliente já pagou — o resto continua pendente.
  const itensPendentes = (itensCandidatos ?? []).filter((item) => item.ordens_servico?.forma_pagamento != null);
  if (itensPendentes.length === 0) throw new Error("Nada pendente com essa loja (em OS já pagas pelo cliente)");

  const total = itensPendentes.reduce((acc, item) => acc + item.quantidade * item.valor_unitario, 0);

  const { error: retiradaError } = await supabase.from("financeiro_retiradas").insert({
    tipo: "pagamento_parceiro",
    descricao: `Pagamento de peças - ${loja.nome}`,
    loja_parceira_id: lojaParceiraId,
    valor: total,
    data: dataPagamento,
  });
  if (retiradaError) throw new Error(retiradaError.message);

  const { error: itensError } = await supabase
    .from("os_itens")
    .update({ pago_em: dataHoraBR(dataPagamento, horaBR()) })
    .in("id", itensPendentes.map((item) => item.id));
  if (itensError) throw new Error(itensError.message);

  revalidatePath("/financeiro");
}

// Fecha a conta com uma empresa autorizada (PRAXIS, IPC, ...): lança um
// pagamento de mão de obra em cada OS finalizada e ainda não paga dessa
// autorizada, do mesmo jeito que um pagamento normal (ver
// registrarPagamentoOs) — assim elas passam a aparecer como entrada no
// Financeiro sem precisar registrar OS por OS.
interface OsAutorizadaCandidata {
  id: string;
  valor_mao_obra: number;
  valor_frete: number;
  desconto: number;
}

// Compartilhado entre o fechamento em lote (por empresa) e o individual (uma
// OS só): lança o pagamento de mão de obra e marca a OS como paga, exatamente
// como fecharContaAutorizada já fazia. Retorna false quando a OS já não tinha
// saldo devedor (nada a fazer), pra quem chama decidir se foi "nada pendente".
async function fecharOsDeAutorizada(
  supabase: Awaited<ReturnType<typeof createClient>>,
  osId: string,
  data: string
) {
  const { total, totalPago } = await getOsTotais(osId);
  const saldoDevedor = total - totalPago;
  if (saldoDevedor <= 0.001) return false;

  const { error: pagamentoError } = await supabase.from("os_pagamentos").insert({
    os_id: osId,
    forma_pagamento: "autorizada",
    valor: saldoDevedor,
    data,
  });
  if (pagamentoError) throw new Error(pagamentoError.message);

  const { error: osError } = await supabase
    .from("ordens_servico")
    .update({ forma_pagamento: "autorizada", data_pagamento: data })
    .eq("id", osId);
  if (osError) throw new Error(osError.message);
  return true;
}

export async function fecharContaAutorizada(empresaAutorizadaId: string) {
  const supabase = await createClient();
  const unidade = await getUnidadeAtual();
  const [{ data: empresa }, { data: osCandidatas }] = await Promise.all([
    supabase.from("empresas_autorizadas").select("nome").eq("id", empresaAutorizadaId).single(),
    supabase
      .from("ordens_servico")
      .select<string, OsAutorizadaCandidata>("id, valor_mao_obra, valor_frete, desconto")
      .eq("empresa_autorizada_id", empresaAutorizadaId)
      .eq("status", "finalizado")
      .eq("unidade", unidade)
      .is("forma_pagamento", null),
  ]);
  if (!empresa) throw new Error("Empresa autorizada não encontrada");
  if (!osCandidatas || osCandidatas.length === 0) throw new Error("Nada pendente com essa autorizada");

  const agora = hojeBR();
  let algumaFechada = false;

  for (const os of osCandidatas) {
    if (await fecharOsDeAutorizada(supabase, os.id, agora)) algumaFechada = true;
  }

  if (!algumaFechada) throw new Error("Nada pendente com essa autorizada");

  revalidatePath("/financeiro");
  revalidatePath("/ordens-servico");
  revalidatePath("/dashboard");
}

// Recebimento individual de uma OS de empresa autorizada — às vezes o
// pagamento não cai em lote, cada OS é paga separada (ver
// fecharContaAutorizada pro fechamento em lote da empresa inteira).
export async function fecharContaAutorizadaOs(osId: string) {
  const supabase = await createClient();
  const { data: os } = await supabase
    .from("ordens_servico")
    .select("id, empresa_autorizada_id, status, forma_pagamento")
    .eq("id", osId)
    .single();
  if (!os || !os.empresa_autorizada_id) throw new Error("OS não é de uma empresa autorizada");
  if (os.status !== "finalizado" || os.forma_pagamento !== null) {
    throw new Error("OS não está mais pendente de pagamento");
  }

  const fechou = await fecharOsDeAutorizada(supabase, osId, hojeBR());
  if (!fechou) throw new Error("Nada pendente nessa OS");

  revalidatePath("/financeiro");
  revalidatePath("/ordens-servico");
  revalidatePath("/dashboard");
}

export interface VendaDetalhes {
  numero: number;
  createdAt: string;
  cliente: string;
  subtotal: number;
  desconto: number;
  total: number;
  itens: { descricao: string; tipo: "peca" | "servico"; quantidade: number; valorUnitario: number }[];
  pagamentos: {
    formaPagamento: FormaPagamento;
    valor: number;
    tipoCartao: TipoCartao | null;
    valorRecebidoLiquido: number | null;
  }[];
}

interface VendaRow {
  numero: number;
  created_at: string;
  subtotal: number;
  desconto: number;
  total: number;
  cliente_nome_avulso: string | null;
  clientes: { nome: string } | null;
}

export async function getVendaDetalhes(id: string): Promise<VendaDetalhes> {
  const supabase = await createClient();
  const [{ data: venda, error }, { data: itens }, { data: pagamentos }] = await Promise.all([
    supabase
      .from("vendas_pdv")
      .select<string, VendaRow>("numero, created_at, subtotal, desconto, total, cliente_nome_avulso, clientes(nome)")
      .eq("id", id)
      .single(),
    supabase.from("venda_itens").select("descricao, tipo, quantidade, valor_unitario").eq("venda_id", id),
    supabase
      .from("venda_pagamentos")
      .select("forma_pagamento, valor, tipo_cartao, valor_recebido_liquido")
      .eq("venda_id", id),
  ]);
  if (error || !venda) throw new Error("Venda não encontrada");

  return {
    numero: venda.numero,
    createdAt: venda.created_at,
    cliente: venda.clientes?.nome ?? venda.cliente_nome_avulso ?? "Cliente avulso",
    subtotal: venda.subtotal,
    desconto: venda.desconto,
    total: venda.total,
    itens: (itens ?? []).map((i) => ({
      descricao: i.descricao,
      tipo: i.tipo,
      quantidade: i.quantidade,
      valorUnitario: i.valor_unitario,
    })),
    pagamentos: (pagamentos ?? []).map((p) => ({
      formaPagamento: p.forma_pagamento,
      valor: p.valor,
      tipoCartao: p.tipo_cartao,
      valorRecebidoLiquido: p.valor_recebido_liquido,
    })),
  };
}

export interface OsDetalhes {
  numero: number;
  status: OsStatus;
  cliente: string;
  equipamentoDescricao: string;
  problemaRelatado: string;
  data: string;
  formaPagamento: string | null;
  itens: { descricao: string; quantidade: number; valorUnitario: number }[];
  valorMaoObra: number;
  valorFrete: number;
  desconto: number;
  total: number;
}

interface OsDetalhesRow {
  numero: number;
  status: OsStatus;
  data_entrada: string;
  data_finalizacao: string | null;
  data_pagamento: string | null;
  problema_relatado: string | null;
  forma_pagamento: FormaPagamento | null;
  valor_mao_obra: number;
  valor_frete: number;
  desconto: number;
  clientes: { nome: string } | null;
  equipamentos: { tipo: string; marca: string | null; modelo: string | null } | null;
}

export async function getOsDetalhes(id: string): Promise<OsDetalhes> {
  const supabase = await createClient();
  const [{ data: os, error }, { data: itens }] = await Promise.all([
    supabase
      .from("ordens_servico")
      .select<string, OsDetalhesRow>(
        "numero, status, data_entrada, data_finalizacao, data_pagamento, problema_relatado, forma_pagamento, valor_mao_obra, valor_frete, desconto, clientes(nome), equipamentos(tipo, marca, modelo)"
      )
      .eq("id", id)
      .single(),
    supabase.from("os_itens").select("descricao, quantidade, valor_unitario").eq("os_id", id),
  ]);
  if (error || !os) throw new Error("Ordem de serviço não encontrada");

  const totalItens = (itens ?? []).reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);

  return {
    numero: os.numero,
    status: os.status,
    cliente: os.clientes?.nome ?? "Cliente não informado",
    equipamentoDescricao: os.equipamentos
      ? [os.equipamentos.marca, os.equipamentos.modelo].filter(Boolean).join(" ") || os.equipamentos.tipo
      : "Equipamento não informado",
    problemaRelatado: os.problema_relatado || "Sem descrição do problema",
    data: os.data_pagamento ?? os.data_finalizacao ?? os.data_entrada,
    formaPagamento: os.forma_pagamento,
    itens: (itens ?? []).map((i) => ({
      descricao: i.descricao,
      quantidade: i.quantidade,
      valorUnitario: i.valor_unitario,
    })),
    valorMaoObra: os.valor_mao_obra,
    valorFrete: os.valor_frete,
    desconto: os.desconto,
    total: Math.max(0, totalItens + os.valor_mao_obra + os.valor_frete - os.desconto),
  };
}

export async function deleteVendaPdv(id: string) {
  const supabase = await createClient();
  // Devolve ao estoque as peças vendidas antes de excluir — sem isso, excluir
  // uma venda lançada por engano deixava o estoque pra sempre a menos.
  const { data: itens } = await supabase.from("venda_itens").select("peca_id, tipo, quantidade").eq("venda_id", id);
  for (const item of itens ?? []) {
    if (item.peca_id && item.tipo === "peca") {
      await supabase.rpc("incrementar_quantidade_peca", { p_peca_id: item.peca_id, p_delta: item.quantidade });
    }
  }
  const { error } = await supabase
    .from("vendas_pdv")
    .update({ deletado_em: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  // vendas_pdv usa soft-delete (não dispara on delete cascade) — remove a
  // entrada correspondente no caixa da Locação na mão, se houver.
  await removerSincroniaVendaPdv(supabase, id);
  revalidatePath("/financeiro");
  revalidatePath("/pdv");
  revalidatePath("/dashboard");
  revalidatePath("/estoque");
  revalidatePath("/configuracoes/lixeira");
}

export async function restaurarVendaPdv(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("vendas_pdv").update({ deletado_em: null }).eq("id", id);
  if (error) throw new Error(error.message);
  // Simétrico ao delete acima: restaurar a venda baixa o estoque de novo.
  const { data: itens } = await supabase.from("venda_itens").select("peca_id, tipo, quantidade").eq("venda_id", id);
  for (const item of itens ?? []) {
    if (item.peca_id && item.tipo === "peca") {
      await supabase.rpc("incrementar_quantidade_peca", { p_peca_id: item.peca_id, p_delta: -item.quantidade });
    }
  }
  const { data: venda } = await supabase
    .from("vendas_pdv")
    .select("numero, unidade, total, forma_pagamento")
    .eq("id", id)
    .single();
  if (venda?.unidade === "voltlab" && venda.total > 0) {
    await restaurarSincroniaVendaPdv(supabase, {
      vendaId: id,
      numero: venda.numero,
      data: hojeBR(),
      formaPagamento: venda.forma_pagamento,
      valor: venda.total,
    });
  }
  revalidatePath("/financeiro");
  revalidatePath("/pdv");
  revalidatePath("/dashboard");
  revalidatePath("/estoque");
  revalidatePath("/configuracoes/lixeira");
}

// ---------- Agenda ----------
export async function createAgendaEvento(formData: FormData) {
  const supabase = await createClient();
  const titulo = strUp(formData, "titulo");
  const data = str(formData, "data");
  const hora = str(formData, "hora") ?? "09:00";
  if (!titulo || !data) throw new Error("Título e data são obrigatórios");
  const { error } = await supabase.from("agenda_eventos").insert({
    titulo,
    tipo: (str(formData, "tipo") as AgendaTipo) ?? "oficina",
    cliente_id: str(formData, "cliente_id"),
    endereco: strUp(formData, "endereco"),
    data_hora_inicio: dataHoraBR(data, hora),
    tecnico: strUp(formData, "tecnico"),
    observacoes: strUp(formData, "observacoes"),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/agenda");
  revalidatePath("/dashboard");
}

export async function updateAgendaEvento(id: string, formData: FormData) {
  const supabase = await createClient();
  const titulo = strUp(formData, "titulo");
  const data = str(formData, "data");
  const hora = str(formData, "hora") ?? "09:00";
  if (!titulo || !data) throw new Error("Título e data são obrigatórios");
  const { error } = await supabase
    .from("agenda_eventos")
    .update({
      titulo,
      tipo: (str(formData, "tipo") as AgendaTipo) ?? "oficina",
      cliente_id: str(formData, "cliente_id"),
      endereco: strUp(formData, "endereco"),
      data_hora_inicio: dataHoraBR(data, hora),
      status: (str(formData, "status") as AgendaStatus) ?? "agendado",
      tecnico: strUp(formData, "tecnico"),
      observacoes: strUp(formData, "observacoes"),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/agenda");
  revalidatePath("/dashboard");
}

export async function updateAgendaStatus(id: string, status: AgendaStatus) {
  const supabase = await createClient();
  const { error } = await supabase.from("agenda_eventos").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/agenda");
  revalidatePath("/dashboard");
}

// ---------- Tarefas ----------
export async function createTarefa(formData: FormData) {
  const supabase = await createClient();
  const titulo = strUp(formData, "titulo");
  if (!titulo) throw new Error("Título é obrigatório");
  const { error } = await supabase.from("tarefas").insert({ titulo, unidade: await getUnidadeAtual() });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}

export async function toggleTarefa(id: string, concluida: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("tarefas").update({ concluida }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}

// ---------- Configurações ----------
export async function updateConfiguracoesEmpresa(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("configuracoes_unidade")
    .update({
      nome_empresa: str(formData, "nome_empresa") ?? "Minha Oficina",
      cnpj: str(formData, "cnpj"),
      telefone: str(formData, "telefone"),
      endereco: str(formData, "endereco"),
    })
    .eq("unidade", await getUnidadeAtual());
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes");
}

// Faixas de saúde (verde/amarela) que o testador de baterias usa pra
// recalcular o resultado no finalizar, e o id do testador físico (hoje só
// "bancada-1") — ver app/api/voltlab/testador/route.ts.
export async function updateConfiguracoesVoltlabTestador(formData: FormData) {
  const supabase = await createClient();
  const faixaVerde = num(formData, "voltlab_faixa_verde_pct");
  const faixaAmarela = num(formData, "voltlab_faixa_amarela_pct");
  if (faixaVerde <= faixaAmarela) throw new Error("A faixa verde precisa ser maior que a faixa amarela");

  const { error } = await supabase
    .from("configuracoes_unidade")
    .update({
      voltlab_faixa_verde_pct: faixaVerde,
      voltlab_faixa_amarela_pct: faixaAmarela,
      voltlab_testador_id: str(formData, "voltlab_testador_id") ?? "bancada-1",
    })
    .eq("unidade", "voltlab");
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes");
}

export async function uploadLogoEmpresa(formData: FormData) {
  const supabase = await createClient();
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) throw new Error("Selecione uma imagem");
  if (!file.type.startsWith("image/")) throw new Error("O arquivo precisa ser uma imagem");
  if (file.size > 2 * 1024 * 1024) throw new Error("A imagem precisa ter no máximo 2MB");

  const unidade = await getUnidadeAtual();
  const extensao = file.name.split(".").pop()?.toLowerCase() || "png";
  const caminho = `empresa-logo-${unidade}.${extensao}`;

  const { error: uploadError } = await supabase.storage.from("logos").upload(caminho, file, {
    upsert: true,
    contentType: file.type,
  });
  if (uploadError) throw new Error(uploadError.message);

  const { data: publicUrlData } = supabase.storage.from("logos").getPublicUrl(caminho);
  const logoUrl = `${publicUrlData.publicUrl}?v=${Date.now()}`;

  const { error } = await supabase.from("configuracoes_unidade").update({ logo_url: logoUrl }).eq("unidade", unidade);
  if (error) throw new Error(error.message);

  revalidatePath("/configuracoes");
  revalidatePath("/garantias/configuracoes");
  revalidatePath("/orcamentos", "layout");
  return logoUrl;
}

export async function uploadLogoEtiqueta(formData: FormData) {
  const supabase = await createClient();
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) throw new Error("Selecione uma imagem");
  if (!file.type.startsWith("image/")) throw new Error("O arquivo precisa ser uma imagem");
  if (file.size > 2 * 1024 * 1024) throw new Error("A imagem precisa ter no máximo 2MB");

  const unidade = await getUnidadeAtual();
  const extensao = file.name.split(".").pop()?.toLowerCase() || "png";
  const caminho = `etiqueta-logo-${unidade}.${extensao}`;

  const { error: uploadError } = await supabase.storage.from("logos").upload(caminho, file, {
    upsert: true,
    contentType: file.type,
  });
  if (uploadError) throw new Error(uploadError.message);

  const { data: publicUrlData } = supabase.storage.from("logos").getPublicUrl(caminho);
  const logoUrl = `${publicUrlData.publicUrl}?v=${Date.now()}`;

  const { error } = await supabase.from("configuracoes_unidade").update({ etiqueta_logo_url: logoUrl }).eq("unidade", unidade);
  if (error) throw new Error(error.message);

  revalidatePath("/configuracoes");
  return logoUrl;
}

export async function removerLogoEtiqueta() {
  const supabase = await createClient();
  const { error } = await supabase
    .from("configuracoes_unidade")
    .update({ etiqueta_logo_url: null })
    .eq("unidade", await getUnidadeAtual());
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes");
}

export async function updateConfiguracoesGarantia(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("configuracoes_unidade")
    .update({
      garantia_prazo_dias: Number(str(formData, "garantia_prazo_dias") ?? "90"),
      garantia_tipo_cobertura: str(formData, "garantia_tipo_cobertura") ?? "Garantia Total (Peças e Mão de Obra)",
      garantia_texto_padrao: str(formData, "garantia_texto_padrao"),
      garantia_alerta_dias: Number(str(formData, "garantia_alerta_dias") ?? "7"),
      garantia_assinatura_digital: formData.get("garantia_assinatura_digital") === "on",
      garantia_qrcode: formData.get("garantia_qrcode") === "on",
    })
    .eq("unidade", await getUnidadeAtual());
  if (error) throw new Error(error.message);
  revalidatePath("/garantias/configuracoes");
}


export async function updateConfiguracoesDashboard(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("configuracoes")
    .update({
      dashboard_mostrar_stats: formData.get("dashboard_mostrar_stats") === "on",
      dashboard_mostrar_agenda: formData.get("dashboard_mostrar_agenda") === "on",
      dashboard_mostrar_os_paradas: formData.get("dashboard_mostrar_os_paradas") === "on",
      dashboard_mostrar_tarefas: formData.get("dashboard_mostrar_tarefas") === "on",
      dashboard_os_parada_dias: Number(str(formData, "dashboard_os_parada_dias") ?? "3"),
      dashboard_mostrar_pdv_hoje: formData.get("dashboard_mostrar_pdv_hoje") === "on",
      dashboard_mostrar_fretes_pendentes: formData.get("dashboard_mostrar_fretes_pendentes") === "on",
      dashboard_mostrar_garantias_vencendo: formData.get("dashboard_mostrar_garantias_vencendo") === "on",
      dashboard_mostrar_orcamentos_pendentes: formData.get("dashboard_mostrar_orcamentos_pendentes") === "on",
      dashboard_mostrar_boletos_pendentes: formData.get("dashboard_mostrar_boletos_pendentes") === "on",
      dashboard_boletos_dias: Number(str(formData, "dashboard_boletos_dias") ?? "3"),
    })
    .eq("id", 1);
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes");
  revalidatePath("/dashboard");
}

export async function updateConfiguracoesNfse(formData: FormData) {
  const supabase = await createClient();
  const aliquota = str(formData, "nfse_aliquota_iss");
  const { error } = await supabase
    .from("configuracoes")
    .update({
      nfse_ativo: formData.get("nfse_ativo") === "on",
      nfse_codigo_servico: str(formData, "nfse_codigo_servico"),
      nfse_descricao_padrao: str(formData, "nfse_descricao_padrao") ?? "Serviço de assistência técnica em eletrodomésticos.",
      nfse_aliquota_iss: aliquota ? Number(aliquota.replace(",", ".")) : null,
      nfse_obrigatoria_cartao_pix: formData.get("nfse_obrigatoria_cartao_pix") === "on",
    })
    .eq("id", 1);
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes");
  revalidatePath("/notas-fiscais");
}

export async function updateEtiquetaConfig(tipo: EtiquetaTipo, config: EtiquetaTipoConfig) {
  const update =
    tipo === "peca"
      ? { etiqueta_peca_config: config }
      : tipo === "os"
        ? { etiqueta_os_config: config }
        : tipo === "autorizada"
          ? { etiqueta_autorizada_config: config }
          : { etiqueta_garantia_config: config };
  const supabase = await createClient();
  const { error } = await supabase.from("configuracoes_unidade").update(update).eq("unidade", await getUnidadeAtual());
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes/etiquetas");
}

// ---------- Orçamentos ----------
export async function createOrcamento(formData: FormData) {
  const supabase = await createClient();
  let clienteId = str(formData, "cliente_id");

  if (!clienteId) {
    const nome = strUp(formData, "cliente_nome");
    if (!nome) throw new Error("Informe o cliente");
    const { data: novoCliente, error: clienteError } = await supabase
      .from("clientes")
      .insert({ nome, telefone: str(formData, "cliente_telefone") })
      .select("id")
      .single();
    if (clienteError) throw new Error(clienteError.message);
    clienteId = novoCliente.id;
  }

  const validadeDias = Number(str(formData, "validade_dias") ?? "15");
  const dataValidade = new Date(`${hojeBR()}T00:00:00`);
  dataValidade.setDate(dataValidade.getDate() + validadeDias);

  const { data: orcamento, error } = await supabase
    .from("orcamentos")
    .insert({
      cliente_id: clienteId,
      descricao: strUp(formData, "descricao"),
      data_validade: dataValidade.toISOString().slice(0, 10),
      unidade: await getUnidadeAtual(),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  revalidatePath("/orcamentos");
  return orcamento.id as string;
}

export async function updateOrcamentoDetalhes(id: string, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("orcamentos")
    .update({
      descricao: strUp(formData, "descricao"),
      observacoes: strUp(formData, "observacoes"),
      desconto: num(formData, "desconto"),
      data_validade: str(formData, "data_validade") ?? undefined,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/orcamentos/${id}`);
}

export async function updateOrcamentoStatus(id: string, status: OrcamentoStatus) {
  const supabase = await createClient();
  const { error } = await supabase.from("orcamentos").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/orcamentos/${id}`);
  revalidatePath("/orcamentos");
}

export async function addOrcamentoItem(orcamentoId: string, formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");
  const tipo = (str(formData, "tipo") as OrcamentoItemTipo) ?? "peca";
  const { error } = await supabase.from("orcamento_itens").insert({
    orcamento_id: orcamentoId,
    descricao,
    tipo,
    quantidade: Number(str(formData, "quantidade") ?? "1"),
    valor_unitario: num(formData, "valor_unitario"),
    // Só guarda a referência pra peça quando o item veio do estoque — serve
    // só pra mostrar custo/margem (ver OrcamentoItensList), não baixa
    // estoque (orçamento não é venda).
    peca_id: tipo === "peca" ? str(formData, "peca_id") : null,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/orcamentos/${orcamentoId}`);
}

export async function removeOrcamentoItem(itemId: string, orcamentoId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("orcamento_itens").delete().eq("id", itemId);
  if (error) throw new Error(error.message);
  revalidatePath(`/orcamentos/${orcamentoId}`);
}

export async function deleteOrcamento(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("orcamentos").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/orcamentos");
  revalidatePath("/dashboard");
}

export async function resetarSistema() {
  const supabase = await createClient();
  const tabelas = [
    "os_itens",
    "os_mao_obra_itens",
    "venda_itens",
    "vendas_pdv",
    "venda_pagamentos",
    "orcamento_itens",
    "orcamentos",
    "fretes",
    "prestadores_frete",
    "agenda_eventos",
    "financeiro_despesas",
    "financeiro_contas",
    "ordens_servico",
    "equipamentos",
    "balancos_estoque",
    "pecas",
    "lojas_parceiras",
    "clientes",
    "tarefas",
  ] as const;
  for (const tabela of tabelas) {
    await supabase.from(tabela).delete().not("id", "is", null);
  }
  revalidatePath("/", "layout");
}

// ---------- Notificações push ----------

export async function salvarPushSubscription(subscription: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string | null;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Usuário não autenticado");

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
      user_agent: subscription.userAgent || null,
    },
    { onConflict: "endpoint" }
  );
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes");
}

export async function removerPushSubscription(endpoint: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes");
}

// Remoção administrativa por id (lista de dispositivos em Configurações) —
// ao contrário de removerPushSubscription, não exige que o navegador atual
// seja o dono da assinatura (o dispositivo pode já estar perdido/formatado).
export async function removerPushSubscriptionPorId(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes");
}

export async function updateConfiguracoesPush(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("configuracoes")
    .update({
      push_contas_vencer_ativo: formData.get("push_contas_vencer_ativo") === "on",
      push_contas_vencer_dias: num(formData, "push_contas_vencer_dias"),
      push_contas_vencer_horario: str(formData, "push_contas_vencer_horario") ?? "08:00",
      push_agenda_hoje_ativo: formData.get("push_agenda_hoje_ativo") === "on",
      push_agenda_hoje_horario: str(formData, "push_agenda_hoje_horario") ?? "08:00",
      push_locacao_devolucao_ativo: formData.get("push_locacao_devolucao_ativo") === "on",
      push_locacao_devolucao_dias: num(formData, "push_locacao_devolucao_dias"),
      push_locacao_devolucao_horario: str(formData, "push_locacao_devolucao_horario") ?? "08:00",
    })
    .eq("id", 1);
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes");
}

export async function enviarNotificacaoTeste() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Usuário não autenticado");

  const resultado = await enviarPushParaTodos({
    title: "Notificação de teste",
    body: "Se você está vendo isso, as notificações push estão funcionando.",
    url: "/configuracoes",
  });

  if (resultado.semChaves) throw new Error("Chaves VAPID não configuradas no servidor — fale com quem mantém o sistema");
  if (resultado.semDispositivos) throw new Error("Nenhum dispositivo com notificações ativadas ainda");
  if (resultado.falhas > 0 && resultado.enviados === 0) {
    throw new Error(`Falha ao enviar pros ${resultado.falhas} dispositivo(s) cadastrado(s) — veja os logs do servidor`);
  }
  if (resultado.falhas > 0) {
    throw new Error(`Só chegou em ${resultado.enviados} de ${resultado.enviados + resultado.falhas} dispositivo(s) — os outros falharam`);
  }
}
