"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getOsTotais } from "@/lib/actions";
import {
  criarNotaFiscalComDecisao,
  criarNotaFiscal,
  criarNotaFiscalAutorizada,
  tentarEmitir,
  getClienteEndereco,
} from "@/lib/notas-fiscais-core";
import { cancelarNfse, consultarNfse } from "@/lib/notaas";
import { cpfCnpjValido } from "@/lib/cpf";
import type { FormaPagamento } from "@/types";

interface OsClienteRow {
  cliente_id: string;
  clientes: { nome: string; cpf_cnpj: string | null } | null;
}

// Chamada a partir da página da OS, depois que ela está finalizada: decide
// se a nota é obrigatória (pagamento em cartão/PIX) ou se o cliente foi
// perguntado e respondeu (clienteDesejaNota só é usado quando não é
// obrigatória).
export async function criarNotaFiscalParaOs(
  osId: string,
  clienteDesejaNota: boolean | null
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const supabase = await createClient();

  const { data: existente } = await supabase
    .from("notas_fiscais")
    .select("id")
    .eq("os_id", osId)
    .neq("status", "cancelada")
    .maybeSingle();
  if (existente) return { ok: false, erro: "Essa OS já tem uma nota fiscal lançada." };

  const [{ data: os }, { data: pagamentos }] = await Promise.all([
    supabase.from("ordens_servico").select<string, OsClienteRow>("cliente_id, clientes(nome, cpf_cnpj)").eq("id", osId).single(),
    supabase.from("os_pagamentos").select<string, { forma_pagamento: FormaPagamento }>("forma_pagamento").eq("os_id", osId),
  ]);
  if (!os?.clientes) return { ok: false, erro: "Cliente da OS não encontrado" };

  const { total } = await getOsTotais(osId);
  if (total <= 0) return { ok: false, erro: "OS sem valor — nada a notear" };

  await criarNotaFiscalComDecisao({
    origem: "os",
    osId,
    clienteId: os.cliente_id,
    clienteNome: os.clientes.nome,
    clienteDocumento: os.clientes.cpf_cnpj,
    valor: total,
    formasPagamento: (pagamentos ?? []).map((p) => p.forma_pagamento),
    clienteDesejaNota,
  });

  revalidatePath(`/ordens-servico/${osId}`);
  revalidatePath("/notas-fiscais");
  return { ok: true };
}

// Nota avulsa: criada manualmente, sem vínculo com OS/venda — sempre que o
// operador decide lançar (não passa pela pergunta obrigatória/opcional).
export async function criarNotaFiscalAvulsa(input: {
  clienteId: string | null;
  clienteNome: string;
  clienteDocumento: string | null;
  valor: number;
  observacoes?: string | null;
}): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (!input.clienteNome.trim()) return { ok: false, erro: "Informe o nome do cliente" };
  if (input.valor <= 0) return { ok: false, erro: "Informe um valor válido" };

  await criarNotaFiscal({
    origem: "avulsa",
    clienteId: input.clienteId,
    clienteNome: input.clienteNome.trim(),
    clienteDocumento: input.clienteDocumento,
    valor: input.valor,
    motivo: "opcional_cliente_sim",
    observacoes: input.observacoes,
  });

  revalidatePath("/notas-fiscais");
  return { ok: true };
}

export async function reemitirNotaFiscal(notaId: string): Promise<{ ok: true } | { ok: false; erro: string }> {
  const supabase = await createClient();
  const { data: nota, error } = await supabase
    .from("notas_fiscais")
    .select(
      "origem, cliente_id, cliente_nome, cliente_documento, descricao_servico, valor, observacoes, tomador_inscricao_municipal, tomador_telefone, tomador_email, tomador_logradouro, tomador_numero, tomador_complemento, tomador_bairro, tomador_cidade, tomador_uf, tomador_cep, competencia, codigo_tributacao_nacional, nbs, local_prestacao_codigo_ibge"
    )
    .eq("id", notaId)
    .single();
  if (error || !nota) return { ok: false, erro: "Nota fiscal não encontrada" };

  const [{ data: config }, endereco] = await Promise.all([
    supabase.from("configuracoes").select("nfse_codigo_servico, nfse_aliquota_iss").eq("id", 1).single(),
    nota.cliente_id ? getClienteEndereco(nota.cliente_id) : Promise.resolve(null),
  ]);

  // Nota de autorizada guarda o endereço/fiscal própria do tomador nas
  // colunas tomador_*; as demais origens continuam buscando do cadastro do
  // cliente, igual sempre fizeram.
  const ehAutorizada = nota.origem === "autorizada";

  await supabase.from("notas_fiscais").update({ status: "pendente", erro_mensagem: null }).eq("id", notaId);
  await tentarEmitir(notaId, {
    // nota.cliente_nome/cliente_documento são o retrato gravado na criação
    // da nota (podem estar vazios, se faltava CPF na hora). Reemissão deve
    // olhar o cadastro atual do cliente, senão uma correção no cadastro
    // nunca se reflete na reemissão.
    clienteNome: ehAutorizada ? nota.cliente_nome : (endereco?.nome ?? nota.cliente_nome),
    clienteDocumento: ehAutorizada ? nota.cliente_documento : (endereco?.cpf_cnpj ?? nota.cliente_documento),
    clienteEndereco: ehAutorizada ? nota.tomador_logradouro : (endereco?.endereco ?? null),
    clienteNumero: ehAutorizada ? nota.tomador_numero : null,
    clienteComplemento: ehAutorizada ? nota.tomador_complemento : null,
    clienteBairro: ehAutorizada ? nota.tomador_bairro : (endereco?.bairro ?? null),
    clienteCidade: ehAutorizada ? nota.tomador_cidade : (endereco?.cidade ?? null),
    clienteEstado: ehAutorizada ? nota.tomador_uf : (endereco?.estado ?? null),
    clienteCep: ehAutorizada ? nota.tomador_cep : (endereco?.cep ?? null),
    clientePais: ehAutorizada ? "BR" : null,
    clienteInscricaoEstadual: ehAutorizada ? null : (endereco?.inscricao_estadual ?? null),
    tomadorInscricaoMunicipal: ehAutorizada ? nota.tomador_inscricao_municipal : null,
    tomadorTelefone: ehAutorizada ? nota.tomador_telefone : null,
    tomadorEmail: ehAutorizada ? nota.tomador_email : null,
    descricaoServico: nota.descricao_servico,
    valor: nota.valor,
    codigoServico: ehAutorizada ? nota.codigo_tributacao_nacional : (config?.nfse_codigo_servico ?? null),
    aliquotaIss: config?.nfse_aliquota_iss ?? null,
    observacoes: nota.observacoes,
    nbs: ehAutorizada ? nota.nbs : null,
    localPrestacaoCodigoIbge: ehAutorizada ? nota.local_prestacao_codigo_ibge : null,
    issRetido: ehAutorizada ? false : undefined,
    destacarTributosAproximados: ehAutorizada ? false : undefined,
    competencia: ehAutorizada ? nota.competencia : null,
  });

  revalidatePath("/notas-fiscais");
  return { ok: true };
}

// Substituição de NFS-e no Padrão Nacional (SNNFSE): emite uma nota nova,
// com os mesmos dados da original, vinculada a ela pelo invoiceId da
// Notaas — a Notaas é quem gera o evento e105102 e cancela a original do
// lado dela. Só funciona numa nota já emitida de verdade (precisa do
// provider_id). Reaproveita o endereço/documento atuais do cliente, igual
// reemitirNotaFiscal, pro mesmo caso de o cadastro ter sido corrigido
// depois da emissão original.
export async function substituirNotaFiscalAction(
  notaId: string,
  input: { codigoMotivo: string; motivo?: string | null }
): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (input.codigoMotivo === "99" && !(input.motivo && input.motivo.trim().length >= 15)) {
    return { ok: false, erro: "Pra motivo \"Outros\", informe o motivo (15 a 255 caracteres)" };
  }

  const supabase = await createClient();
  const { data: nota, error } = await supabase
    .from("notas_fiscais")
    .select(
      "origem, os_id, venda_id, cliente_id, cliente_nome, cliente_documento, descricao_servico, valor, motivo, status, provider_id, observacoes, tomador_inscricao_municipal, tomador_telefone, tomador_email, tomador_logradouro, tomador_numero, tomador_complemento, tomador_bairro, tomador_cidade, tomador_uf, tomador_cep, competencia, codigo_tributacao_nacional, nbs, local_prestacao_codigo_ibge"
    )
    .eq("id", notaId)
    .single();
  if (error || !nota) return { ok: false, erro: "Nota fiscal não encontrada" };
  if (nota.status !== "emitida" || !nota.provider_id) {
    return { ok: false, erro: "Só dá pra substituir uma nota já emitida" };
  }

  const ehAutorizada = nota.origem === "autorizada";
  const [{ data: config }, endereco] = await Promise.all([
    supabase.from("configuracoes").select("nfse_codigo_servico, nfse_aliquota_iss").eq("id", 1).single(),
    !ehAutorizada && nota.cliente_id ? getClienteEndereco(nota.cliente_id) : Promise.resolve(null),
  ]);

  const { data: novaNota, error: insertError } = await supabase
    .from("notas_fiscais")
    .insert({
      origem: nota.origem,
      os_id: nota.os_id,
      venda_id: nota.venda_id,
      cliente_id: nota.cliente_id,
      cliente_nome: ehAutorizada ? nota.cliente_nome : (endereco?.nome ?? nota.cliente_nome),
      cliente_documento: ehAutorizada ? nota.cliente_documento : (endereco?.cpf_cnpj ?? nota.cliente_documento),
      descricao_servico: nota.descricao_servico,
      valor: nota.valor,
      motivo: nota.motivo,
      observacoes: nota.observacoes,
      status: "pendente",
      tomador_inscricao_municipal: nota.tomador_inscricao_municipal,
      tomador_telefone: nota.tomador_telefone,
      tomador_email: nota.tomador_email,
      tomador_logradouro: nota.tomador_logradouro,
      tomador_numero: nota.tomador_numero,
      tomador_complemento: nota.tomador_complemento,
      tomador_bairro: nota.tomador_bairro,
      tomador_cidade: nota.tomador_cidade,
      tomador_uf: nota.tomador_uf,
      tomador_cep: nota.tomador_cep,
      competencia: nota.competencia,
      codigo_tributacao_nacional: nota.codigo_tributacao_nacional,
      nbs: nota.nbs,
      local_prestacao_codigo_ibge: nota.local_prestacao_codigo_ibge,
      substitui_nota_id: notaId,
      substituicao_codigo_motivo: input.codigoMotivo,
    })
    .select("id")
    .single();
  if (insertError || !novaNota) return { ok: false, erro: insertError?.message ?? "Erro ao criar nota substituta" };

  await tentarEmitir(novaNota.id, {
    clienteNome: ehAutorizada ? nota.cliente_nome : (endereco?.nome ?? nota.cliente_nome),
    clienteDocumento: ehAutorizada ? nota.cliente_documento : (endereco?.cpf_cnpj ?? nota.cliente_documento),
    clienteEndereco: ehAutorizada ? nota.tomador_logradouro : (endereco?.endereco ?? null),
    clienteNumero: ehAutorizada ? nota.tomador_numero : null,
    clienteComplemento: ehAutorizada ? nota.tomador_complemento : null,
    clienteBairro: ehAutorizada ? nota.tomador_bairro : (endereco?.bairro ?? null),
    clienteCidade: ehAutorizada ? nota.tomador_cidade : (endereco?.cidade ?? null),
    clienteEstado: ehAutorizada ? nota.tomador_uf : (endereco?.estado ?? null),
    clienteCep: ehAutorizada ? nota.tomador_cep : (endereco?.cep ?? null),
    clientePais: ehAutorizada ? "BR" : null,
    clienteInscricaoEstadual: ehAutorizada ? null : (endereco?.inscricao_estadual ?? null),
    tomadorInscricaoMunicipal: ehAutorizada ? nota.tomador_inscricao_municipal : null,
    tomadorTelefone: ehAutorizada ? nota.tomador_telefone : null,
    tomadorEmail: ehAutorizada ? nota.tomador_email : null,
    descricaoServico: nota.descricao_servico,
    valor: nota.valor,
    codigoServico: ehAutorizada ? nota.codigo_tributacao_nacional : (config?.nfse_codigo_servico ?? null),
    aliquotaIss: config?.nfse_aliquota_iss ?? null,
    observacoes: nota.observacoes,
    nbs: ehAutorizada ? nota.nbs : null,
    localPrestacaoCodigoIbge: ehAutorizada ? nota.local_prestacao_codigo_ibge : null,
    issRetido: ehAutorizada ? false : undefined,
    destacarTributosAproximados: ehAutorizada ? false : undefined,
    competencia: ehAutorizada ? nota.competencia : null,
    substituicao: { invoiceId: nota.provider_id, codigoMotivo: input.codigoMotivo, motivo: input.motivo },
  });

  const { data: resultadoNova } = await supabase.from("notas_fiscais").select("status, erro_mensagem").eq("id", novaNota.id).single();
  if (resultadoNova?.status === "erro") {
    return { ok: false, erro: resultadoNova.erro_mensagem ?? "Falha ao emitir a nota substituta" };
  }

  // A Notaas já cancela a original do lado dela (evento e105102) quando a
  // substituta é autorizada — reflete isso aqui também, senão a nota antiga
  // fica com status "emitida" pra sempre, incoerente com o que a Notaas já
  // fez.
  await supabase.from("notas_fiscais").update({ status: "cancelada" }).eq("id", notaId);

  revalidatePath("/notas-fiscais");
  return { ok: true };
}

// Nota pra autorizada: CNPJ digitado na hora (nunca ligado ao cadastro de
// clientes), com os campos fiscais da Reforma Tributária que o fluxo
// avulsa/OS não precisa. Regras fixas (Brasil, sem IBS/CBS, local de
// prestação, etc.) ficam em criarNotaFiscalAutorizada — aqui só valida o
// que vem do formulário.
export async function criarNotaFiscalAutorizadaAction(input: {
  cnpj: string;
  nome: string | null;
  descricaoServico: string;
  valor: number;
  observacoes?: string | null;
  competencia?: string | null;
  codigoTributacaoNacional: string;
  nbs: string;
  localPrestacaoCodigoIbge: string;
  tomadorInscricaoMunicipal?: string | null;
  tomadorTelefone?: string | null;
  tomadorEmail?: string | null;
  tomadorLogradouro?: string | null;
  tomadorNumero?: string | null;
  tomadorComplemento?: string | null;
  tomadorBairro?: string | null;
  tomadorCidade?: string | null;
  tomadorUf?: string | null;
  tomadorCep?: string | null;
}): Promise<{ ok: true; notaId: string } | { ok: false; erro: string }> {
  const digitos = input.cnpj.replace(/\D/g, "");
  if (digitos.length !== 14 || !cpfCnpjValido(digitos)) return { ok: false, erro: "Informe um CNPJ válido" };
  if (!input.descricaoServico.trim()) return { ok: false, erro: "Informe a descrição do serviço" };
  if (input.valor <= 0) return { ok: false, erro: "Informe um valor válido" };

  const resultado = await criarNotaFiscalAutorizada({ ...input, cnpj: digitos });
  if (resultado.ok) revalidatePath("/notas-fiscais");
  return resultado;
}

// Edição pontual de uma nota específica — mantém o texto padrão pra todas as
// outras, mas permite trocar a descrição (ex: quando não serve pra esse
// caso) e/ou acrescentar observações. Só faz sentido antes de emitir: a
// nota já emitida é um documento fiscal fechado, não dá pra só editar o
// registro aqui sem cancelar e reemitir de verdade.
export async function editarNotaFiscalAction(
  notaId: string,
  input: { descricaoServico: string; observacoes: string | null }
): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (!input.descricaoServico.trim()) return { ok: false, erro: "Informe a descrição do serviço" };

  const supabase = await createClient();
  const { data: nota, error } = await supabase.from("notas_fiscais").select("status").eq("id", notaId).single();
  if (error || !nota) return { ok: false, erro: "Nota fiscal não encontrada" };
  if (nota.status === "emitida" || nota.status === "cancelada") {
    return { ok: false, erro: "Essa nota já foi emitida/cancelada — não dá pra editar, só reemitir uma nova se precisar." };
  }

  await supabase
    .from("notas_fiscais")
    .update({ descricao_servico: input.descricaoServico.trim(), observacoes: input.observacoes?.trim() || null })
    .eq("id", notaId);

  revalidatePath("/notas-fiscais");
  return { ok: true };
}

export async function cancelarNotaFiscalAction(
  notaId: string,
  motivo: string
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const supabase = await createClient();
  const { data: nota, error } = await supabase
    .from("notas_fiscais")
    .select("status, provider_id")
    .eq("id", notaId)
    .single();
  if (error || !nota) return { ok: false, erro: "Nota fiscal não encontrada" };

  if (nota.status === "emitida" && nota.provider_id) {
    const resultado = await cancelarNfse(nota.provider_id, motivo);
    if (!resultado.ok) return { ok: false, erro: resultado.erro };
  }

  await supabase.from("notas_fiscais").update({ status: "cancelada" }).eq("id", notaId);
  revalidatePath("/notas-fiscais");
  return { ok: true };
}

// O webhook da Notaas às vezes só manda pdfUrl/xmlUrl no corpo do evento,
// sem chNFSe/numeroNfe (apesar de documentados) — fica sem número pra
// mostrar no card. Esse botão consulta /invoices/:id/status direto, que
// sempre traz os dois campos.
export async function sincronizarNumeroNotaFiscal(notaId: string): Promise<{ ok: true } | { ok: false; erro: string }> {
  const supabase = await createClient();
  const { data: nota, error } = await supabase
    .from("notas_fiscais")
    .select("provider_id")
    .eq("id", notaId)
    .single();
  if (error || !nota?.provider_id) return { ok: false, erro: "Nota fiscal sem identificador da Notaas" };

  const resultado = await consultarNfse(nota.provider_id);
  if (!resultado.ok) return { ok: false, erro: resultado.erro };
  if (!resultado.data.numeroNfse) return { ok: false, erro: "A Notaas ainda não processou o número dessa nota" };

  await supabase
    .from("notas_fiscais")
    .update({ numero_nfse: resultado.data.numeroNfse, codigo_verificacao: resultado.data.codigoVerificacao })
    .eq("id", notaId);
  revalidatePath("/notas-fiscais");
  return { ok: true };
}

// O cliente marcou como "não emitir" por engano, ou mudou de ideia — volta
// pra pendente e já tenta emitir.
export async function marcarNotaFiscalComoDesejada(notaId: string): Promise<{ ok: true } | { ok: false; erro: string }> {
  const supabase = await createClient();
  const { data: nota, error } = await supabase
    .from("notas_fiscais")
    .select("cliente_id, cliente_nome, cliente_documento, descricao_servico, valor, status, observacoes")
    .eq("id", notaId)
    .single();
  if (error || !nota) return { ok: false, erro: "Nota fiscal não encontrada" };
  if (nota.status !== "nao_emitir") return { ok: false, erro: "Essa nota não está marcada como 'não emitir'" };

  const [{ data: config }, endereco] = await Promise.all([
    supabase.from("configuracoes").select("nfse_codigo_servico, nfse_aliquota_iss").eq("id", 1).single(),
    nota.cliente_id ? getClienteEndereco(nota.cliente_id) : Promise.resolve(null),
  ]);

  await supabase
    .from("notas_fiscais")
    .update({ status: "pendente", motivo: "opcional_cliente_sim" })
    .eq("id", notaId);
  await tentarEmitir(notaId, {
    clienteNome: nota.cliente_nome,
    clienteDocumento: nota.cliente_documento,
    clienteEndereco: endereco?.endereco ?? null,
    clienteBairro: endereco?.bairro ?? null,
    clienteCidade: endereco?.cidade ?? null,
    clienteEstado: endereco?.estado ?? null,
    clienteCep: endereco?.cep ?? null,
    clienteInscricaoEstadual: endereco?.inscricao_estadual ?? null,
    descricaoServico: nota.descricao_servico,
    valor: nota.valor,
    codigoServico: config?.nfse_codigo_servico ?? null,
    aliquotaIss: config?.nfse_aliquota_iss ?? null,
    observacoes: nota.observacoes,
  });

  revalidatePath("/notas-fiscais");
  return { ok: true };
}
