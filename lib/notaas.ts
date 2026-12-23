// Cliente HTTP para a Notaas (https://www.notaas.com.br), o gateway de
// NFS-e escolhido para a emissão automática.
//
// Base URL, autenticação (x-api-key) e o payload abaixo conferem com o
// Quick Start real da conta. O endpoint de emissão é POST /api/v1/emitir
// (não /nfse — isso gerava 404 antes, porque a página de "API Reference"
// da conta mostra um endpoint diferente do Quick Start; o Quick Start é
// quem bateu com a URL de verdade). A Notaas emite de forma ASSÍNCRONA: a
// resposta chega com HTTP 202 (job na fila, com invoiceId) e o status
// final só é conhecido depois, por polling em GET
// /api/v1/invoices/:invoiceId/status ou por webhook. cancelarNfse() ainda
// não foi confirmado contra a documentação (aba "Cancelar" não recebida
// ainda) — ajuste se o formato real divergir.
//
// As observações do operador vão em servico.informacoesComplementares —
// campo dedicado da NFS-e (seção "Informações Complementares" do DANFSe),
// separado de servico.descricao. Tentamos concatenar tudo em descricao
// antes, mas isso fazia o texto aparecer colado à descrição do serviço
// em vez da seção própria.
//
// Credenciais nunca ficam no banco nem no código: NOTAAS_API_KEY é lida
// de variável de ambiente (configurada no Vercel, valor começando com
// "ntaas_..."), e o certificado digital é cadastrado direto no painel da
// Notaas, não neste sistema.
const NOTAAS_BASE_URL = process.env.NOTAAS_BASE_URL || "https://platform.notaas.com.br/api/v1";

export interface NotaasEmissaoInput {
  referenciaExterna: string;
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
  tomadorInscricaoMunicipal?: string | null;
  tomadorTelefone?: string | null;
  tomadorEmail?: string | null;
  descricaoServico: string;
  valor: number;
  codigoServico: string | null;
  aliquotaIss: number | null;
  observacoes?: string | null;
  // Campos opcionais da Reforma Tributária/NT-009 usados pela emissão pra
  // autorizadas (ver components/notas-fiscais/nota-fiscal-autorizada-form) —
  // os demais fluxos (OS/PDV/avulsa) nunca os preenchem, então o payload
  // deles fica idêntico ao de antes.
  nbs?: string | null;
  localPrestacaoCodigoIbge?: string | null;
  issRetido?: boolean;
  destacarTributosAproximados?: boolean;
  competencia?: string | null;
  // Substituição de NFS-e no Padrão Nacional (SNNFSE): vincula essa emissão
  // como substituta de uma nota anterior — a Notaas cuida de gerar o evento
  // e105102 e cancelar a original do lado dela. invoiceId é o identificador
  // da nota original na Notaas; motivo só é obrigatório quando
  // codigoMotivo === "99" (ver docs.notaas.com.br/docs/substituicao-nfse).
  substituicao?: {
    invoiceId: string;
    codigoMotivo: string;
    motivo?: string | null;
  };
}

export interface NotaasNota {
  providerId: string;
  status: "processando" | "emitida" | "erro";
  numeroNfse: string | null;
  codigoVerificacao: string | null;
  urlPdf: string | null;
  urlXml: string | null;
  erro: string | null;
}

export type NotaasResultado<T> = { ok: true; data: T } | { ok: false; erro: string };

function getApiKey(): string | null {
  return process.env.NOTAAS_API_KEY || null;
}

export function notaasConfigurada(): boolean {
  return getApiKey() !== null;
}

async function notaasFetch<T>(path: string, init?: RequestInit): Promise<NotaasResultado<T>> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      ok: false,
      erro: "Chave da Notaas não configurada (variável de ambiente NOTAAS_API_KEY ausente).",
    };
  }
  const url = `${NOTAAS_BASE_URL}${path}`;
  let res: Response;
  try {
    // Header em minúsculas, igual à documentação (x-api-key) — HTTP não
    // deveria se importar com maiúscula/minúscula, mas alguma camada de
    // borda (CDN/WAF) na frente da Notaas pode ser mais estrita que isso.
    res = await fetch(url, {
      ...init,
      headers: { "content-type": "application/json", "x-api-key": apiKey, ...init?.headers },
    });
  } catch (error) {
    return { ok: false, erro: error instanceof Error ? error.message : "Erro de conexão com a Notaas" };
  }

  const textoBruto = await res.text();
  let body: unknown = null;
  try {
    body = textoBruto ? JSON.parse(textoBruto) : null;
  } catch {
    body = null;
  }

  if (!res.ok) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const b = body as any;
    const mensagemEstruturada = body && typeof body === "object" && (b.message || b.erro || b.error);
    // Sem mensagem estruturada no corpo (ex.: resposta não é da Notaas, veio
    // de um CDN/WAF antes de chegar no app deles) — mostra a URL chamada e
    // um pedaço do corpo bruto, pra dar pista de diagnóstico direto no card
    // da nota em vez de só "Erro 404 na Notaas".
    const mensagem = mensagemEstruturada || `Erro ${res.status} em ${url}${textoBruto ? ": " + textoBruto.slice(0, 200) : ""}`;
    return { ok: false, erro: String(mensagem) };
  }
  return { ok: true, data: body as T };
}

function normalizarStatus(status: unknown): NotaasNota["status"] {
  if (status === "emitida" || status === "issued" || status === "authorized") return "emitida";
  if (status === "erro" || status === "error" || status === "rejected") return "erro";
  return "processando";
}

// No motor snnfse (Padrão Nacional), o campo numeroNfe traz o identificador
// da DPS ("NFS" + chave de 50 posições — alfanumérica, não só dígitos,
// confirmado em produção), não o número curto da NFS-e. O número de
// verdade tem que ser extraído das posições 24-36 (13 dígitos) da chave de
// acesso (chNFSe). Nos demais motores, numeroNfe já vem certo.
// Conferido contra duas notas reais: chave
// "...00000000029 2612016081SBO9" → número 29, e
// "...00000000028 2612 01608F8HA7" → número 28 (bate com a ordem de
// emissão). Ver docs.notaas.com.br/docs/endpoints, seção "Número da NFS-e
// no Padrão Nacional (snnfse)".
export function extrairNumeroNfse(numeroNfe: string | null, chNfse: string | null): string | null {
  if (numeroNfe && numeroNfe.startsWith("NFS") && chNfse && chNfse.length === 50) {
    const numeroCurto = chNfse.substring(23, 36);
    if (/^\d+$/.test(numeroCurto)) return String(Number(numeroCurto));
  }
  return numeroNfe;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseNota(data: any): NotaasNota {
  const chaveAcesso = data?.chNFSe ?? data?.chaveAcesso ?? data?.codigo_verificacao ?? null;
  const numeroNfe = data?.numeroNfe ?? data?.numeroNfse ?? data?.numero ?? data?.numero_nfse ?? null;
  return {
    providerId: String(data?.invoiceId ?? data?.id ?? ""),
    status: normalizarStatus(data?.status),
    numeroNfse: extrairNumeroNfse(numeroNfe, chaveAcesso),
    codigoVerificacao: chaveAcesso,
    urlPdf: data?.pdfUrl ?? data?.url_pdf ?? data?.pdf_url ?? null,
    urlXml: data?.xmlUrl ?? data?.url_xml ?? data?.xml_url ?? null,
    erro: data?.erro ?? data?.motivo_erro ?? data?.message ?? null,
  };
}

// cnpj/cpf são campos exclusivos entre si no payload da Notaas — decide
// qual mandar pela quantidade de dígitos do documento do cliente. Sem
// documento válido, omite o tomador inteiro: a API aceita emissão B2C
// pra consumidor final não identificado. O endereço do cliente (quando
// cadastrado) é opcional pra Notaas, mas sem ele a nota sai sem
// cidade/UF/CEP do tomador — por isso manda quando disponível. Nosso
// cadastro de cliente guarda a rua e o número juntos num campo só
// (sem CEP separado), então vira "logradouro" inteiro.
function tomadorPayload(nome: string, documento: string | null, endereco?: NotaasEmissaoInput) {
  const digitos = (documento || "").replace(/\D/g, "");
  if (digitos.length !== 11 && digitos.length !== 14) return undefined;

  const enderecoPayload =
    endereco?.clienteEndereco ||
    endereco?.clienteBairro ||
    endereco?.clienteCidade ||
    endereco?.clienteEstado ||
    endereco?.clienteCep ||
    endereco?.clientePais
      ? {
          logradouro: endereco?.clienteEndereco || undefined,
          numero: endereco?.clienteNumero || undefined,
          complemento: endereco?.clienteComplemento || undefined,
          bairro: endereco?.clienteBairro || undefined,
          cidade: endereco?.clienteCidade || undefined,
          uf: endereco?.clienteEstado || undefined,
          cep: endereco?.clienteCep || undefined,
          pais: endereco?.clientePais || undefined,
        }
      : undefined;

  return {
    ...(digitos.length === 11 ? { cpf: digitos } : { cnpj: digitos }),
    nome,
    inscricaoMunicipal: endereco?.tomadorInscricaoMunicipal || undefined,
    telefone: endereco?.tomadorTelefone || undefined,
    email: endereco?.tomadorEmail || undefined,
    ...(enderecoPayload ? { endereco: enderecoPayload } : {}),
  };
}

export async function emitirNfse(input: NotaasEmissaoInput): Promise<NotaasResultado<NotaasNota>> {
  const competencia = input.competencia || new Date().toISOString().slice(0, 7); // YYYY-MM

  const resultado = await notaasFetch<unknown>("/emitir", {
    method: "POST",
    body: JSON.stringify({
      referencia: input.referenciaExterna,
      tomador: tomadorPayload(input.clienteNome, input.clienteDocumento, input),
      servico: {
        codigo: input.codigoServico || undefined,
        descricao: input.descricaoServico,
        informacoesComplementares: input.observacoes || undefined,
        nbs: input.nbs || undefined,
        localPrestacao: input.localPrestacaoCodigoIbge || undefined,
      },
      valores: {
        total: input.valor,
        aliquotaIss: input.aliquotaIss ?? 0,
        ...(input.issRetido !== undefined ? { issRetido: input.issRetido } : {}),
        ...(input.destacarTributosAproximados !== undefined
          ? { destacarTributosAproximados: input.destacarTributosAproximados }
          : {}),
      },
      competencia,
      ...(input.substituicao
        ? {
            substituicao: {
              invoiceId: input.substituicao.invoiceId,
              codigoMotivo: input.substituicao.codigoMotivo,
              motivo: input.substituicao.motivo || undefined,
            },
          }
        : {}),
    }),
  });
  if (!resultado.ok) return resultado;
  return { ok: true, data: parseNota(resultado.data) };
}

export async function consultarNfse(providerId: string): Promise<NotaasResultado<NotaasNota>> {
  const resultado = await notaasFetch<unknown>(`/invoices/${providerId}/status`, { method: "GET" });
  if (!resultado.ok) return resultado;
  return { ok: true, data: parseNota(resultado.data) };
}

// Conferido contra docs.notaas.com.br/docs/endpoints, seção "Cancelar" — não
// segue o padrão /invoices/:id dos outros dois endpoints (isso dava 404 em
// produção): é POST /cancelar com invoiceId no corpo, não na URL. motivo tem
// que ter 15-235 caracteres (ou a Notaas usa um texto padrão se vier vazio).
export async function cancelarNfse(providerId: string, motivo: string): Promise<NotaasResultado<NotaasNota>> {
  const resultado = await notaasFetch<unknown>("/cancelar", {
    method: "POST",
    body: JSON.stringify({ invoiceId: providerId, motivo }),
  });
  if (!resultado.ok) return resultado;
  return { ok: true, data: parseNota(resultado.data) };
}
