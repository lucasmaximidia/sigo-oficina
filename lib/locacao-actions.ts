"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type {
  LocacaoFormaPagamento,
  LocacaoCaucaoFormaPagamento,
  LocacaoStatusPagamento,
  LocacaoVeiculoStatus,
  LocacaoVeiculoTipo,
  LocacaoTipoContrato,
} from "@/types";
import { hojeBR } from "@/lib/utils";
import { cpfValido } from "@/lib/cpf";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}
function strUp(fd: FormData, key: string) {
  const v = str(fd, key);
  return v ? v.toUpperCase() : v;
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

function revalidarLocacao() {
  revalidatePath("/locacao");
  revalidatePath("/locacao/alugueis");
  revalidatePath("/locacao/clientes");
  revalidatePath("/locacao/financeiro");
  // Despesas/entradas com origem "voltlab" aparecem nessas duas telas —
  // ver components/financeiro/financeiro-voltlab.tsx.
  revalidatePath("/financeiro");
  revalidatePath("/dashboard");
}

// ---------- Veículos ----------

export async function createVeiculo(formData: FormData) {
  const supabase = await createClient();
  const chassi = str(formData, "chassi");
  const marca = strUp(formData, "marca");
  const modelo = strUp(formData, "modelo");
  if (!chassi || !marca || !modelo) throw new Error("Marca, modelo e chassi são obrigatórios");

  const { error } = await supabase.from("locacao_veiculos").insert({
    tipo: str(formData, "tipo") as LocacaoVeiculoTipo,
    marca,
    modelo,
    cor: strUp(formData, "cor"),
    chassi,
    valor_diaria: num(formData, "valor_diaria") || null,
    observacoes: str(formData, "observacoes"),
    foto_url: str(formData, "foto_url") === "nenhuma" ? null : str(formData, "foto_url"),
    km_atual: intOuNull(formData, "km_atual"),
    tipo_contrato: (str(formData, "tipo_contrato") as LocacaoTipoContrato) ?? "padrao",
  });
  if (error) throw new Error(error.message.includes("unique") ? "Já existe um veículo com esse chassi" : error.message);
  revalidarLocacao();
}

export async function updateVeiculo(id: string, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("locacao_veiculos")
    .update({
      tipo: str(formData, "tipo") as LocacaoVeiculoTipo,
      marca: strUp(formData, "marca") ?? undefined,
      modelo: strUp(formData, "modelo") ?? undefined,
      cor: strUp(formData, "cor"),
      chassi: str(formData, "chassi") ?? undefined,
      valor_diaria: num(formData, "valor_diaria") || null,
      observacoes: str(formData, "observacoes"),
      foto_url: str(formData, "foto_url") === "nenhuma" ? null : str(formData, "foto_url"),
      km_atual: intOuNull(formData, "km_atual"),
      tipo_contrato: (str(formData, "tipo_contrato") as LocacaoTipoContrato) ?? "padrao",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message.includes("unique") ? "Já existe um veículo com esse chassi" : error.message);
  revalidarLocacao();
}

export async function updateVeiculoStatus(id: string, status: LocacaoVeiculoStatus) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("locacao_veiculos")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

export async function deleteVeiculo(id: string) {
  const supabase = await createClient();

  const { data: veiculo } = await supabase.from("locacao_veiculos").select("status").eq("id", id).single();
  if (!veiculo) throw new Error("Veículo não encontrado");
  if (veiculo.status === "alugado") {
    throw new Error("Esse veículo está alugado no momento — registre a devolução antes de excluir");
  }

  const { error } = await supabase.from("locacao_veiculos").delete().eq("id", id);
  if (error) {
    throw new Error(
      error.message.includes("foreign key")
        ? "Esse veículo já tem aluguéis registrados e não pode ser excluído"
        : error.message
    );
  }
  revalidarLocacao();
}

// ---------- Ícones de veículos ----------
// Biblioteca de ícones usados no card do veículo (aba /locacao/icones) —
// alguns vêm prontos com o app (em public/locacao/icones), outros o
// próprio usuário envia aqui, guardados no bucket "locacao-icones".

export async function criarIcone(formData: FormData) {
  const supabase = await createClient();
  const nome = str(formData, "nome");
  const file = formData.get("arquivo");
  if (!nome) throw new Error("Informe um nome para o ícone");
  if (!(file instanceof File) || file.size === 0) throw new Error("Selecione uma imagem");
  if (!file.type.startsWith("image/")) throw new Error("O arquivo precisa ser uma imagem");

  const extensao = file.name.split(".").pop()?.toLowerCase() || "png";
  const caminho = `${crypto.randomUUID()}.${extensao}`;

  const { error: uploadError } = await supabase.storage.from("locacao-icones").upload(caminho, file, {
    contentType: file.type,
  });
  if (uploadError) throw new Error(uploadError.message);

  const { data: publicUrlData } = supabase.storage.from("locacao-icones").getPublicUrl(caminho);

  const { error } = await supabase
    .from("locacao_icones")
    .insert({ nome, arquivo_url: publicUrlData.publicUrl });
  if (error) throw new Error(error.message);
  revalidatePath("/locacao/icones");
}

export async function editarIcone(id: string, formData: FormData) {
  const supabase = await createClient();
  const nome = str(formData, "nome");
  if (!nome) throw new Error("Informe um nome para o ícone");

  const file = formData.get("arquivo");
  const temArquivoNovo = file instanceof File && file.size > 0;

  if (!temArquivoNovo) {
    const { error } = await supabase.from("locacao_icones").update({ nome }).eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/locacao/icones");
    return;
  }

  if (!file.type.startsWith("image/")) throw new Error("O arquivo precisa ser uma imagem");

  const { data: atual } = await supabase.from("locacao_icones").select("arquivo_url").eq("id", id).single();

  const extensao = file.name.split(".").pop()?.toLowerCase() || "png";
  const caminho = `${crypto.randomUUID()}.${extensao}`;
  const { error: uploadError } = await supabase.storage.from("locacao-icones").upload(caminho, file, {
    contentType: file.type,
  });
  if (uploadError) throw new Error(uploadError.message);
  const { data: publicUrlData } = supabase.storage.from("locacao-icones").getPublicUrl(caminho);
  const novaUrl = publicUrlData.publicUrl;

  const { error } = await supabase.from("locacao_icones").update({ nome, arquivo_url: novaUrl }).eq("id", id);
  if (error) throw new Error(error.message);

  // Veículos que usavam a imagem antiga passam a apontar pra nova, e o
  // arquivo antigo é removido do Storage (quando enviado pela própria tela —
  // os ícones padrão, servidos de /locacao/icones, não têm o que remover).
  const prefixoStorage = "/locacao-icones/";
  if (atual?.arquivo_url && atual.arquivo_url !== novaUrl) {
    await supabase.from("locacao_veiculos").update({ foto_url: novaUrl }).eq("foto_url", atual.arquivo_url);
    if (atual.arquivo_url.includes(prefixoStorage)) {
      const caminhoAntigo = atual.arquivo_url.split(prefixoStorage)[1];
      if (caminhoAntigo) await supabase.storage.from("locacao-icones").remove([caminhoAntigo]);
    }
  }

  revalidatePath("/locacao/icones");
  revalidarLocacao();
}

export async function excluirIcone(id: string, arquivoUrl: string) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("locacao_veiculos")
    .select("id", { count: "exact", head: true })
    .eq("foto_url", arquivoUrl);
  if (count && count > 0) {
    throw new Error(
      `Esse ícone está em uso em ${count} veículo${count === 1 ? "" : "s"}. Troque o ícone dele${count === 1 ? "" : "s"} antes de excluir.`
    );
  }

  const { error } = await supabase.from("locacao_icones").delete().eq("id", id);
  if (error) throw new Error(error.message);

  // Ícones padrão do app (servidos de /locacao/icones) não têm arquivo no
  // Storage pra remover — só os enviados pela tela ficam no bucket.
  const prefixoStorage = "/locacao-icones/";
  if (arquivoUrl.includes(prefixoStorage)) {
    const caminho = arquivoUrl.split(prefixoStorage)[1];
    if (caminho) await supabase.storage.from("locacao-icones").remove([caminho]);
  }

  revalidatePath("/locacao/icones");
}

// ---------- Clientes ----------

export async function createCliente(formData: FormData) {
  const supabase = await createClient();
  const nome = strUp(formData, "nome");
  if (!nome) throw new Error("Nome é obrigatório");
  const cpf = str(formData, "cpf");
  if (cpf && !cpfValido(cpf)) throw new Error("CPF inválido");

  const { data, error } = await supabase
    .from("locacao_clientes")
    .insert({
      nome,
      cpf,
      telefone: str(formData, "telefone"),
      observacoes: str(formData, "observacoes"),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidarLocacao();
  return data.id as string;
}

export async function updateCliente(id: string, formData: FormData) {
  const supabase = await createClient();
  const cpf = str(formData, "cpf");
  if (cpf && !cpfValido(cpf)) throw new Error("CPF inválido");

  const { error } = await supabase
    .from("locacao_clientes")
    .update({
      nome: strUp(formData, "nome") ?? undefined,
      cpf,
      telefone: str(formData, "telefone"),
      observacoes: str(formData, "observacoes"),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

export async function deleteCliente(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("locacao_clientes").delete().eq("id", id);
  if (error) {
    throw new Error(
      error.message.includes("foreign key")
        ? "Esse cliente já tem aluguéis registrados e não pode ser excluído"
        : error.message
    );
  }
  revalidarLocacao();
}

// ---------- Aluguéis ----------

export interface ClienteNovoInput {
  nome: string;
  cpf?: string | null;
  telefone?: string | null;
}

export async function criarAluguel(input: {
  veiculoId: string;
  clienteId?: string | null;
  clienteNovo?: ClienteNovoInput | null;
  dataRetirada?: string;
  dataPrevistaDevolucao: string;
  valor: number;
  formaPagamento: LocacaoFormaPagamento;
  statusPagamento: LocacaoStatusPagamento;
  kmInicio?: number | null;
  observacoes?: string | null;
}) {
  const supabase = await createClient();

  // Reivindica o veículo com um UPDATE condicionado ao status atual, em vez
  // de SELECT-depois-INSERT-depois-UPDATE: sem a condição .eq("status",
  // "disponivel"), dois cliques quase simultâneos (duas abas, dois
  // atendentes) poderiam ambos "ver" o veículo disponível antes de qualquer
  // um gravar o aluguel, e os dois criarem reservas pro mesmo veículo.
  const { data: veiculoReivindicado, error: veiculoError } = await supabase
    .from("locacao_veiculos")
    .update({ status: "alugado", updated_at: new Date().toISOString() })
    .eq("id", input.veiculoId)
    .eq("status", "disponivel")
    .select("id")
    .maybeSingle();
  if (veiculoError) throw new Error(veiculoError.message);
  if (!veiculoReivindicado) {
    const { data: veiculo } = await supabase
      .from("locacao_veiculos")
      .select("id")
      .eq("id", input.veiculoId)
      .maybeSingle();
    throw new Error(veiculo ? "Esse veículo não está disponível" : "Veículo não encontrado");
  }

  try {
    let clienteId = input.clienteId ?? null;
    if (!clienteId && input.clienteNovo?.nome) {
      if (input.clienteNovo.cpf && !cpfValido(input.clienteNovo.cpf)) throw new Error("CPF inválido");
      const { data: novoCliente, error: clienteError } = await supabase
        .from("locacao_clientes")
        .insert({
          nome: input.clienteNovo.nome.toUpperCase(),
          cpf: input.clienteNovo.cpf ?? null,
          telefone: input.clienteNovo.telefone ?? null,
        })
        .select("id")
        .single();
      if (clienteError) throw new Error(clienteError.message);
      clienteId = novoCliente.id;
    }
    if (!clienteId) throw new Error("Selecione ou cadastre um cliente");

    const { data: novoAluguel, error: aluguelError } = await supabase
      .from("locacao_alugueis")
      .insert({
        veiculo_id: input.veiculoId,
        cliente_id: clienteId,
        data_retirada: input.dataRetirada ?? undefined,
        data_prevista_devolucao: input.dataPrevistaDevolucao,
        valor: input.valor,
        forma_pagamento: input.formaPagamento,
        status_pagamento: "pendente",
        valor_pago: 0,
        data_pagamento: null,
        km_inicio: input.kmInicio ?? null,
        observacoes: input.observacoes ?? null,
      })
      .select("id")
      .single();
    if (aluguelError) throw new Error(aluguelError.message);

    if (input.statusPagamento === "pago") {
      const { error: pagamentoError } = await supabase.from("locacao_aluguel_pagamentos").insert({
        aluguel_id: novoAluguel.id,
        forma_pagamento: input.formaPagamento,
        valor: input.valor,
        data: hojeBR(),
      });
      if (pagamentoError) throw new Error(pagamentoError.message);
      await recalcularPagamentoAluguel(novoAluguel.id);
    }

    revalidarLocacao();
    return { id: novoAluguel.id };
  } catch (err) {
    // Já reivindicamos o veículo (status "alugado") antes de criar o aluguel
    // — se algo falhar daqui em diante, devolve pra "disponivel" em vez de
    // deixá-lo travado como alugado sem nenhum aluguel associado.
    await supabase
      .from("locacao_veiculos")
      .update({ status: "disponivel", updated_at: new Date().toISOString() })
      .eq("id", input.veiculoId);
    throw err;
  }
}

// Gera (ou renova) o código de confirmação de 4 dígitos enviado junto da
// mensagem de WhatsApp com o link do contrato — ver gerar_codigo_
// confirmacao_contrato no banco. Só é chamado ao clicar em "Enviar link
// online"; quem recebe o link só pelo QR code do PDF impresso nunca tem um
// código gerado, e o aceite online não exige nada nesse caso.
export async function gerarCodigoConfirmacaoContrato(aluguelId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("gerar_codigo_confirmacao_contrato", { p_aluguel_id: aluguelId });
  if (error) throw new Error(error.message);
  return data;
}

export async function atualizarAluguel(
  id: string,
  input: {
    veiculoId: string;
    clienteId: string;
    dataRetirada: string;
    dataPrevistaDevolucao: string;
    valor: number;
    formaPagamento: LocacaoFormaPagamento;
    kmInicio?: number | null;
    kmFim?: number | null;
    observacoes?: string | null;
  }
) {
  const supabase = await createClient();

  const { data: atual } = await supabase
    .from("locacao_alugueis")
    .select("veiculo_id, data_devolucao_real")
    .eq("id", id)
    .single();
  if (!atual) throw new Error("Aluguel não encontrado");

  const estaAberto = !atual.data_devolucao_real;
  const veiculoMudou = atual.veiculo_id !== input.veiculoId;

  if (estaAberto && veiculoMudou) {
    // Mesma reivindicação atômica de criarAluguel: condiciona o UPDATE ao
    // status atual pra não deixar duas trocas de veículo quase simultâneas
    // reivindicarem o mesmo veículo "disponível".
    const { data: veiculoReivindicado, error: veiculoError } = await supabase
      .from("locacao_veiculos")
      .update({ status: "alugado", updated_at: new Date().toISOString() })
      .eq("id", input.veiculoId)
      .eq("status", "disponivel")
      .select("id")
      .maybeSingle();
    if (veiculoError) throw new Error(veiculoError.message);
    if (!veiculoReivindicado) {
      const { data: novoVeiculo } = await supabase
        .from("locacao_veiculos")
        .select("id")
        .eq("id", input.veiculoId)
        .maybeSingle();
      throw new Error(novoVeiculo ? "O novo veículo não está disponível" : "Veículo não encontrado");
    }
  }

  const { error } = await supabase
    .from("locacao_alugueis")
    .update({
      veiculo_id: input.veiculoId,
      cliente_id: input.clienteId,
      data_retirada: input.dataRetirada,
      data_prevista_devolucao: input.dataPrevistaDevolucao,
      valor: input.valor,
      forma_pagamento: input.formaPagamento,
      km_inicio: input.kmInicio ?? null,
      km_fim: input.kmFim ?? null,
      observacoes: input.observacoes ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) {
    if (estaAberto && veiculoMudou) {
      // Reverte a reivindicação já feita acima, já que a troca não foi
      // gravada no aluguel.
      await supabase
        .from("locacao_veiculos")
        .update({ status: "disponivel", updated_at: new Date().toISOString() })
        .eq("id", input.veiculoId);
    }
    throw new Error(error.message);
  }

  // O valor total pode ter mudado — refaz o status (pago/parcial/pendente)
  // a partir da soma já lançada em locacao_aluguel_pagamentos.
  await recalcularPagamentoAluguel(id);

  if (estaAberto && veiculoMudou) {
    // O novo veículo já foi reivindicado ("alugado") acima — só falta
    // liberar o antigo.
    await supabase
      .from("locacao_veiculos")
      .update({ status: "disponivel", updated_at: new Date().toISOString() })
      .eq("id", atual.veiculo_id);
  }

  revalidarLocacao();
}

export async function registrarDevolucao(
  aluguelId: string,
  veiculoId: string,
  novoStatusVeiculo: "disponivel" | "manutencao",
  kmFim?: number | null,
  dataDevolucao?: string | null
) {
  const supabase = await createClient();

  // Permite registrar a devolução com data/hora retroativa (ex.: esqueceu de
  // marcar na hora) — só não pode ser no futuro.
  const dataDevolucaoFinal = dataDevolucao ?? new Date().toISOString();
  if (new Date(dataDevolucaoFinal).getTime() > Date.now()) {
    throw new Error("A data de devolução não pode ser no futuro");
  }

  const { error: aluguelError } = await supabase
    .from("locacao_alugueis")
    .update({
      data_devolucao_real: dataDevolucaoFinal,
      km_fim: kmFim ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", aluguelId);
  if (aluguelError) throw new Error(aluguelError.message);

  const { error: veiculoError } = await supabase
    .from("locacao_veiculos")
    .update({
      status: novoStatusVeiculo,
      // Mantém o KM do veículo em dia automaticamente a cada devolução —
      // sem isso, o único jeito de atualizar era recadastrando o veículo na
      // mão.
      ...(kmFim != null ? { km_atual: kmFim } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", veiculoId);
  if (veiculoError) throw new Error(veiculoError.message);

  revalidarLocacao();
}

export async function deleteAluguel(id: string) {
  const supabase = await createClient();

  const { data: aluguel } = await supabase
    .from("locacao_alugueis")
    .select("veiculo_id, data_devolucao_real")
    .eq("id", id)
    .single();
  if (!aluguel) throw new Error("Aluguel não encontrado");

  const { error } = await supabase.from("locacao_alugueis").delete().eq("id", id);
  if (error) throw new Error(error.message);

  // Se o aluguel ainda estava em aberto, o veículo ficaria preso em
  // "alugado" sem nenhum aluguel apontando pra ele — devolve pra
  // disponível. Se já tinha sido devolvido, o status do veículo já foi
  // decidido lá (disponível ou manutenção) e não deve ser mexido aqui.
  // Mas só libera se não sobrar NENHUM outro aluguel aberto pro mesmo
  // veículo — normalmente só existe um por vez, mas excluir um aluguel
  // aberto enquanto outro também aberto aponta pro mesmo veículo (ex.:
  // um registro duplicado) não pode soltar um veículo que ainda está
  // realmente alugado.
  if (!aluguel.data_devolucao_real) {
    const { data: outroAberto } = await supabase
      .from("locacao_alugueis")
      .select("id")
      .eq("veiculo_id", aluguel.veiculo_id)
      .is("data_devolucao_real", null)
      .limit(1)
      .maybeSingle();
    if (!outroAberto) {
      const { error: veiculoError } = await supabase
        .from("locacao_veiculos")
        .update({ status: "disponivel", updated_at: new Date().toISOString() })
        .eq("id", aluguel.veiculo_id);
      if (veiculoError) throw new Error(veiculoError.message);
    }
  }

  revalidarLocacao();
}

// ---------- Pagamentos do aluguel (à vista ou em partes) ----------

// Recalcula o cache de pagamento em locacao_alugueis (valor_pago,
// status_pagamento, data_pagamento, forma_pagamento) a partir da soma dos
// lançamentos em locacao_aluguel_pagamentos — chamado depois de qualquer
// inserção/remoção de pagamento, ou de uma edição que mude o valor total.
async function recalcularPagamentoAluguel(aluguelId: string) {
  const supabase = await createClient();
  const [{ data: aluguel }, { data: pagamentos }] = await Promise.all([
    supabase.from("locacao_alugueis").select("valor").eq("id", aluguelId).single(),
    supabase
      .from("locacao_aluguel_pagamentos")
      .select("valor, data, forma_pagamento")
      .eq("aluguel_id", aluguelId)
      .order("data", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);
  if (!aluguel) throw new Error("Aluguel não encontrado");

  const totalPago = (pagamentos ?? []).reduce((acc, p) => acc + p.valor, 0);
  const statusPagamento: LocacaoStatusPagamento =
    totalPago >= aluguel.valor - 0.001 ? "pago" : totalPago > 0 ? "parcial" : "pendente";
  const ultimoPagamento = pagamentos?.[0] ?? null;

  const { error } = await supabase
    .from("locacao_alugueis")
    .update({
      valor_pago: totalPago,
      status_pagamento: statusPagamento,
      data_pagamento: ultimoPagamento?.data ?? null,
      ...(ultimoPagamento ? { forma_pagamento: ultimoPagamento.forma_pagamento } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", aluguelId);
  if (error) throw new Error(error.message);
}

export async function registrarPagamentoAluguel(
  aluguelId: string,
  input: { formaPagamento: LocacaoFormaPagamento; valor: number; data: string }
) {
  if (input.valor <= 0) throw new Error("Informe um valor válido");
  const supabase = await createClient();
  const { error } = await supabase.from("locacao_aluguel_pagamentos").insert({
    aluguel_id: aluguelId,
    forma_pagamento: input.formaPagamento,
    valor: input.valor,
    data: input.data,
  });
  if (error) throw new Error(error.message);

  await recalcularPagamentoAluguel(aluguelId);
  revalidarLocacao();
}

export async function deletePagamentoAluguel(id: string, aluguelId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("locacao_aluguel_pagamentos").delete().eq("id", id);
  if (error) throw new Error(error.message);

  await recalcularPagamentoAluguel(aluguelId);
  revalidarLocacao();
}

// ---------- Caução ----------
// Comprovante interno de que a caução (Cláusula 4-A/5-A do contrato) foi
// paga e de como foi devolvida/retida na entrega. Não é uma cobrança/dívida
// do cliente — não entra em saldo em caixa, a receber ou relatórios
// financeiros, só fica registrado pra consulta em caso de contestação.
export async function registrarCaucaoAluguel(
  aluguelId: string,
  input: { valor: number; formaPagamento: LocacaoCaucaoFormaPagamento; idTransacao?: string | null }
) {
  if (input.valor <= 0) throw new Error("Informe um valor válido");
  const supabase = await createClient();
  const { error } = await supabase.from("locacao_caucoes").upsert(
    {
      aluguel_id: aluguelId,
      valor: input.valor,
      forma_pagamento: input.formaPagamento,
      id_transacao: input.idTransacao?.trim() || null,
      pago_em: new Date().toISOString(),
      devolvido_em: null,
      valor_devolvido: null,
      motivo_retencao: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "aluguel_id" }
  );
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

export async function devolverCaucaoAluguel(id: string, input: { valorDevolvido: number; motivoRetencao?: string | null }) {
  if (input.valorDevolvido < 0) throw new Error("Informe um valor válido");
  const supabase = await createClient();
  const { error } = await supabase
    .from("locacao_caucoes")
    .update({
      devolvido_em: new Date().toISOString(),
      valor_devolvido: input.valorDevolvido,
      motivo_retencao: input.motivoRetencao?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

export async function deleteCaucaoAluguel(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("locacao_caucoes").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

// ---------- Renovação por link ----------

export async function gerarLinkRenovacao(aluguelId: string, diasAdicionais: number) {
  if (!Number.isFinite(diasAdicionais) || diasAdicionais <= 0) throw new Error("Informe ao menos 1 dia");
  const supabase = await createClient();

  const { data: aluguel } = await supabase
    .from("locacao_alugueis")
    .select("data_prevista_devolucao, data_devolucao_real, locacao_veiculos(valor_diaria)")
    .eq("id", aluguelId)
    .single();
  if (!aluguel) throw new Error("Aluguel não encontrado");
  if (aluguel.data_devolucao_real) throw new Error("Esse aluguel já foi encerrado");

  const veiculo = aluguel.locacao_veiculos as unknown as { valor_diaria: number | null } | null;
  if (!veiculo?.valor_diaria) throw new Error("Cadastre o valor da diária do veículo antes de gerar a renovação");

  const valorAdicional = diasAdicionais * veiculo.valor_diaria;
  const novaData = new Date(new Date(aluguel.data_prevista_devolucao).getTime() + diasAdicionais * 86_400_000);
  const expiraEm = new Date(Date.now() + 24 * 3_600_000);

  // Qualquer link pendente anterior desse aluguel vira obsoleto — evita que
  // dois links diferentes sejam aceitos separadamente e somem a extensão em
  // dobro.
  await supabase
    .from("locacao_renovacoes")
    .update({ status: "cancelada" })
    .eq("aluguel_id", aluguelId)
    .eq("status", "pendente");

  const { data: renovacao, error } = await supabase
    .from("locacao_renovacoes")
    .insert({
      aluguel_id: aluguelId,
      dias_adicionais: diasAdicionais,
      valor_adicional: valorAdicional,
      nova_data_devolucao: novaData.toISOString(),
      expira_em: expiraEm.toISOString(),
    })
    .select("token")
    .single();
  if (error) throw new Error(error.message);

  return { token: renovacao.token as string, valorAdicional, novaData: novaData.toISOString() };
}

export async function updateAluguelObservacoes(aluguelId: string, observacoes: string | null) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("locacao_alugueis")
    .update({ observacoes, updated_at: new Date().toISOString() })
    .eq("id", aluguelId);
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

// ---------- Despesas ----------

export async function createDespesa(formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");

  const { error } = await supabase.from("locacao_despesas").insert({
    data: str(formData, "data") ?? hojeBR(),
    descricao,
    categoria: strUp(formData, "categoria"),
    fornecedor: strUp(formData, "fornecedor"),
    forma_pagamento: str(formData, "forma_pagamento") as LocacaoFormaPagamento | null,
    valor: num(formData, "valor"),
    veiculo_id: str(formData, "veiculo_id") === "nenhum" ? null : str(formData, "veiculo_id"),
    km: intOuNull(formData, "km"),
    observacoes: str(formData, "observacoes"),
    origem: str(formData, "origem") === "voltlab" ? "voltlab" : "manual",
  });
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

export async function deleteDespesa(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("locacao_despesas").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

// ---------- Caixa (saldo inicial + ajustes) ----------

export async function updateLocacaoConfig(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("locacao_config")
    .update({
      saldo_inicial: num(formData, "saldo_inicial"),
      data_inicio_caixa: str(formData, "data_inicio_caixa"),
      extensao_atraso_ativo: formData.get("extensao_atraso_ativo") === "on",
      extensao_atraso_horas: intOuNull(formData, "extensao_atraso_horas") ?? 12,
      locadora_razao_social: str(formData, "locadora_razao_social") ?? undefined,
      locadora_cnpj: str(formData, "locadora_cnpj") ?? undefined,
      locadora_endereco: str(formData, "locadora_endereco") ?? undefined,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

export async function createAjusteCaixa(formData: FormData) {
  const supabase = await createClient();
  const motivo = strUp(formData, "motivo");
  if (!motivo) throw new Error("Motivo é obrigatório");

  const valorAbs = num(formData, "valor");
  const tipo = str(formData, "tipo");
  const valor = tipo === "sai" ? -Math.abs(valorAbs) : Math.abs(valorAbs);

  const { error } = await supabase.from("locacao_ajustes_caixa").insert({
    data: str(formData, "data") ?? hojeBR(),
    motivo,
    valor,
  });
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

export async function deleteAjusteCaixa(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("locacao_ajustes_caixa").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

// ---------- Outras entradas ----------

export async function createOutraEntrada(formData: FormData) {
  const supabase = await createClient();
  const descricao = strUp(formData, "descricao");
  if (!descricao) throw new Error("Descrição é obrigatória");

  const { error } = await supabase.from("locacao_outras_entradas").insert({
    data: str(formData, "data") ?? hojeBR(),
    descricao,
    categoria: strUp(formData, "categoria"),
    forma_pagamento: str(formData, "forma_pagamento") as LocacaoFormaPagamento | null,
    valor: num(formData, "valor"),
    observacoes: str(formData, "observacoes"),
  });
  if (error) throw new Error(error.message);
  revalidarLocacao();
}

export async function deleteOutraEntrada(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("locacao_outras_entradas").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidarLocacao();
}
