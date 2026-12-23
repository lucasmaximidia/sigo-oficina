// Lógica de criação + emissão de nota fiscal, compartilhada entre a OS,
// o PDV e a emissão avulsa. Não é "use server" porque não é chamado
// direto de componente client — só por outras server actions.
import { createClient } from "@/lib/supabase/server";
import { nfseObrigatoria, motivoNotaFiscal } from "@/lib/notas-fiscais";
import { emitirNfse } from "@/lib/notaas";
import { cpfCnpjValido } from "@/lib/cpf";
import type { FormaPagamento, NotaFiscalMotivo, NotaFiscalOrigem } from "@/types";

interface ConfigNfse {
  codigoServico: string | null;
  aliquotaIss: number | null;
  descricaoPadrao: string;
}

async function getConfigNfse(): Promise<ConfigNfse> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("configuracoes")
    .select("nfse_codigo_servico, nfse_aliquota_iss, nfse_descricao_padrao")
    .eq("id", 1)
    .single();
  return {
    codigoServico: data?.nfse_codigo_servico ?? null,
    aliquotaIss: data?.nfse_aliquota_iss ?? null,
    descricaoPadrao: data?.nfse_descricao_padrao ?? "Serviço de assistência técnica em eletrodomésticos.",
  };
}

// Cria a linha em notas_fiscais e, se o caso pedir emissão (obrigatória ou
// o cliente pediu), tenta emitir na Notaas na hora. Nunca lança erro — a
// venda/OS já aconteceu independente do resultado da nota; falha vira
// status "erro" pra ser reemitida depois na tela de Notas Fiscais.
export async function criarNotaFiscal(input: {
  origem: NotaFiscalOrigem;
  osId?: string | null;
  vendaId?: string | null;
  clienteId: string | null;
  clienteNome: string;
  clienteDocumento: string | null;
  valor: number;
  motivo: NotaFiscalMotivo;
  observacoes?: string | null;
}) {
  // Venda/OS com valor zerado (ex: 100% de desconto, troca em garantia) não
  // gera nota — evita violar o check de valor > 0 no banco por uma venda
  // que, de resto, já foi concluída normalmente.
  if (input.valor <= 0) return null;

  const supabase = await createClient();
  const deveEmitir = input.motivo !== "opcional_cliente_nao";
  const config = deveEmitir ? await getConfigNfse() : null;
  const descricaoServico = config?.descricaoPadrao ?? "Serviço de assistência técnica em eletrodomésticos.";

  const { data: nota, error } = await supabase
    .from("notas_fiscais")
    .insert({
      origem: input.origem,
      os_id: input.osId ?? null,
      venda_id: input.vendaId ?? null,
      cliente_id: input.clienteId,
      cliente_nome: input.clienteNome,
      cliente_documento: input.clienteDocumento,
      descricao_servico: descricaoServico,
      valor: input.valor,
      motivo: input.motivo,
      observacoes: input.observacoes?.trim() || null,
      status: deveEmitir ? "pendente" : "nao_emitir",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  if (deveEmitir && config) {
    const endereco = input.clienteId ? await getClienteEndereco(input.clienteId) : null;
    await tentarEmitir(nota.id, {
      clienteNome: input.clienteNome,
      clienteDocumento: input.clienteDocumento,
      clienteEndereco: endereco?.endereco ?? null,
      clienteBairro: endereco?.bairro ?? null,
      clienteCidade: endereco?.cidade ?? null,
      clienteEstado: endereco?.estado ?? null,
      clienteCep: endereco?.cep ?? null,
      clienteInscricaoEstadual: endereco?.inscricao_estadual ?? null,
      descricaoServico,
      valor: input.valor,
      codigoServico: config.codigoServico,
      aliquotaIss: config.aliquotaIss,
      observacoes: input.observacoes,
    });
  }

  return nota.id as string;
}

// Nota fiscal emitida direto pra uma autorizada (CNPJ digitado na hora, sem
// vínculo com clientes) — regras fixas do negócio (sempre Brasil, sempre
// sem IBS/CBS, sem retenção de ISSQN, sem destacar tributos aproximados,
// local de prestação sempre o mesmo) ficam hardcoded aqui, não na tela.
export async function criarNotaFiscalAutorizada(input: {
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
  if (input.valor <= 0) return { ok: false, erro: "Informe um valor válido" };

  const supabase = await createClient();
  const config = await getConfigNfse();
  const { data: nota, error } = await supabase
    .from("notas_fiscais")
    .insert({
      origem: "autorizada",
      cliente_id: null,
      cliente_nome: input.nome?.trim() || input.cnpj,
      cliente_documento: input.cnpj,
      descricao_servico: input.descricaoServico,
      valor: input.valor,
      motivo: "opcional_cliente_sim",
      observacoes: input.observacoes?.trim() || null,
      status: "pendente",
      tomador_inscricao_municipal: input.tomadorInscricaoMunicipal?.trim() || null,
      tomador_telefone: input.tomadorTelefone?.replace(/\D/g, "") || null,
      tomador_email: input.tomadorEmail?.trim() || null,
      tomador_logradouro: input.tomadorLogradouro?.trim() || null,
      tomador_numero: input.tomadorNumero?.trim() || null,
      tomador_complemento: input.tomadorComplemento?.trim() || null,
      tomador_bairro: input.tomadorBairro?.trim() || null,
      tomador_cidade: input.tomadorCidade?.trim() || null,
      tomador_uf: input.tomadorUf?.trim() || null,
      tomador_cep: input.tomadorCep?.replace(/\D/g, "") || null,
      competencia: input.competencia || null,
      codigo_tributacao_nacional: input.codigoTributacaoNacional,
      nbs: input.nbs,
      local_prestacao_codigo_ibge: input.localPrestacaoCodigoIbge,
    })
    .select("id")
    .single();
  if (error) return { ok: false, erro: error.message };

  await tentarEmitir(nota.id, {
    clienteNome: input.nome?.trim() || input.cnpj,
    clienteDocumento: input.cnpj,
    clienteEndereco: input.tomadorLogradouro,
    clienteNumero: input.tomadorNumero,
    clienteComplemento: input.tomadorComplemento,
    clienteBairro: input.tomadorBairro,
    clienteCidade: input.tomadorCidade,
    clienteEstado: input.tomadorUf,
    clienteCep: input.tomadorCep,
    clientePais: "BR",
    tomadorInscricaoMunicipal: input.tomadorInscricaoMunicipal,
    tomadorTelefone: input.tomadorTelefone,
    tomadorEmail: input.tomadorEmail,
    descricaoServico: input.descricaoServico,
    valor: input.valor,
    codigoServico: input.codigoTributacaoNacional,
    aliquotaIss: config.aliquotaIss,
    observacoes: input.observacoes,
    nbs: input.nbs,
    localPrestacaoCodigoIbge: input.localPrestacaoCodigoIbge,
    issRetido: false,
    destacarTributosAproximados: false,
    competencia: input.competencia,
  });

  return { ok: true, notaId: nota.id as string };
}

// Endereço do tomador não é obrigatório pra Notaas, mas sem ele a nota sai
// sem cidade/UF — busca do cadastro do cliente quando existe, pra não
// precisar perguntar de novo numa tela separada. Também traz nome/CPF-CNPJ
// atualizados: numa reemissão, nota.cliente_nome/cliente_documento são só o
// retrato gravado quando a nota foi criada (ex.: sem CPF na hora), então
// reemitir precisa olhar o cadastro atual do cliente, não esse retrato.
export async function getClienteEndereco(clienteId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("clientes")
    .select("nome, cpf_cnpj, endereco, bairro, cidade, estado, cep, inscricao_estadual")
    .eq("id", clienteId)
    .maybeSingle();
  return data;
}

async function getNfseObrigatoriaAtiva(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.from("configuracoes").select("nfse_obrigatoria_cartao_pix").eq("id", 1).single();
  return data?.nfse_obrigatoria_cartao_pix ?? false;
}

// Decide se a nota é obrigatória (cartão/PIX, só quando a obrigatoriedade
// está ativa em Configurações) ou opcional (dinheiro, ou cartão/PIX com a
// obrigatoriedade desativada) a partir das formas de pagamento, e cria a
// linha de acordo.
export async function criarNotaFiscalComDecisao(input: {
  origem: "os" | "venda_pdv";
  osId?: string | null;
  vendaId?: string | null;
  clienteId: string | null;
  clienteNome: string;
  clienteDocumento: string | null;
  valor: number;
  formasPagamento: FormaPagamento[];
  clienteDesejaNota: boolean | null;
}) {
  const obrigatoriaAtiva = await getNfseObrigatoriaAtiva();
  const obrigatoria = nfseObrigatoria(input.formasPagamento, obrigatoriaAtiva);
  const motivo = motivoNotaFiscal(obrigatoria, obrigatoria ? true : (input.clienteDesejaNota ?? false));
  return criarNotaFiscal({ ...input, motivo });
}

export async function tentarEmitir(
  notaId: string,
  dados: {
    clienteNome: string;
    clienteDocumento: string | null;
    clienteEndereco?: string | null;
    clienteNumero?: string | null;
    clienteComplemento?: string | null;
    clienteBairro?: string | null;
    clienteCidade?: string | null;
    clienteEstado?: string | null;
    clienteCep?: string | null;
    clientePais?: string | null;
    // IE do cliente não tem campo estruturado na NFS-e (ela só tem
    // Inscrição Municipal — IE é coisa de ICMS/NF-e, imposto estadual, não
    // de ISS/NFS-e). Pra ela aparecer de fato impressa na nota, entra junto
    // das informações complementares, concatenada com as observações.
    clienteInscricaoEstadual?: string | null;
    tomadorInscricaoMunicipal?: string | null;
    tomadorTelefone?: string | null;
    tomadorEmail?: string | null;
    descricaoServico: string;
    valor: number;
    codigoServico: string | null;
    aliquotaIss: number | null;
    observacoes?: string | null;
    nbs?: string | null;
    localPrestacaoCodigoIbge?: string | null;
    issRetido?: boolean;
    destacarTributosAproximados?: boolean;
    competencia?: string | null;
    substituicao?: { invoiceId: string; codigoMotivo: string; motivo?: string | null };
  }
) {
  const supabase = await createClient();
  const observacoesComIe = dados.clienteInscricaoEstadual
    ? [`IE: ${dados.clienteInscricaoEstadual}`, dados.observacoes].filter(Boolean).join(" — ")
    : dados.observacoes;

  // Não emite sem CPF/CNPJ válido do cliente — mesmo que a Notaas aceite
  // consumidor final não identificado, a oficina quer sempre nota com
  // documento. Fica com status "erro" até alguém completar o cadastro do
  // cliente e reemitir.
  if (!cpfCnpjValido(dados.clienteDocumento ?? "")) {
    await supabase
      .from("notas_fiscais")
      .update({
        status: "erro",
        erro_mensagem: "Cliente sem CPF/CNPJ válido cadastrado — complete o cadastro do cliente e reemita.",
      })
      .eq("id", notaId);
    return;
  }

  const resultado = await emitirNfse({
    referenciaExterna: notaId,
    clienteNome: dados.clienteNome,
    clienteDocumento: dados.clienteDocumento,
    clienteEndereco: dados.clienteEndereco,
    clienteNumero: dados.clienteNumero,
    clienteComplemento: dados.clienteComplemento,
    clienteBairro: dados.clienteBairro,
    clienteCidade: dados.clienteCidade,
    clienteEstado: dados.clienteEstado,
    clienteCep: dados.clienteCep,
    clientePais: dados.clientePais,
    tomadorInscricaoMunicipal: dados.tomadorInscricaoMunicipal,
    tomadorTelefone: dados.tomadorTelefone,
    tomadorEmail: dados.tomadorEmail,
    descricaoServico: dados.descricaoServico,
    valor: dados.valor,
    codigoServico: dados.codigoServico,
    aliquotaIss: dados.aliquotaIss,
    observacoes: observacoesComIe,
    nbs: dados.nbs,
    localPrestacaoCodigoIbge: dados.localPrestacaoCodigoIbge,
    issRetido: dados.issRetido,
    destacarTributosAproximados: dados.destacarTributosAproximados,
    competencia: dados.competencia,
    substituicao: dados.substituicao,
  });

  if (!resultado.ok) {
    await supabase.from("notas_fiscais").update({ status: "erro", erro_mensagem: resultado.erro }).eq("id", notaId);
    return;
  }

  const nota = resultado.data;
  await supabase
    .from("notas_fiscais")
    .update({
      status: nota.status === "erro" ? "erro" : nota.status === "emitida" ? "emitida" : "pendente",
      provider_id: nota.providerId || null,
      numero_nfse: nota.numeroNfse,
      codigo_verificacao: nota.codigoVerificacao,
      url_pdf: nota.urlPdf,
      url_xml: nota.urlXml,
      erro_mensagem: nota.erro,
      emitida_em: nota.status === "emitida" ? new Date().toISOString() : null,
    })
    .eq("id", notaId);
}
