"use server";

// Consultas públicas (sem autenticação) usadas pra preencher automaticamente
// o formulário de nota fiscal pra autorizada, do mesmo jeito que o sistema
// nacional de NFS-e faz ao digitar o CNPJ/CEP do tomador.
//
// Nunca lança erro: uma falha de rede/API externa aqui é um caso esperado
// (CNPJ não encontrado, provedor fora do ar), não uma exceção de
// programação — e o Next.js troca a mensagem de qualquer erro lançado
// numa Server Function por um texto genérico em produção (ver
// node_modules/next/dist/docs/01-app/01-getting-started/10-error-handling.md,
// "avoid using try/catch blocks and throw errors"). Por isso o resultado
// sempre volta como { ok, data | erro }, igual o padrão já usado em
// lib/notaas.ts (NotaasResultado).

export type ConsultaResultado<T> = { ok: true; data: T } | { ok: false; erro: string };

// Cloudflare/WAFs costumam bloquear requisições sem um User-Agent de
// navegador — serverless functions mandam algo tipo "node" por padrão, o
// que já foi motivo de 403 em APIs públicas brasileiras.
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface DadosCnpj {
  razaoSocial: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null;
  telefone: string | null;
  email: string | null;
}

type TentativaCnpj = { status: "ok"; data: DadosCnpj } | { status: "nao_encontrado" } | { status: "erro"; detalhe: string };

async function tentarBrasilApi(digitos: string): Promise<TentativaCnpj> {
  let res: Response;
  try {
    res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digitos}`, {
      cache: "no-store",
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
  } catch (error) {
    return { status: "erro", detalhe: `BrasilAPI: ${error instanceof Error ? error.message : "falha de rede"}` };
  }
  if (res.status === 404) return { status: "nao_encontrado" };
  if (!res.ok) return { status: "erro", detalhe: `BrasilAPI respondeu ${res.status}` };

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dados: any = await res.json();
    return {
      status: "ok",
      data: {
        razaoSocial: dados.razao_social ?? null,
        logradouro: dados.logradouro ?? null,
        numero: dados.numero ?? null,
        complemento: dados.complemento ?? null,
        bairro: dados.bairro ?? null,
        cidade: dados.municipio ?? null,
        uf: dados.uf ?? null,
        cep: dados.cep ? String(dados.cep).replace(/\D/g, "") : null,
        telefone: dados.ddd_telefone_1 ? String(dados.ddd_telefone_1).replace(/\D/g, "") : null,
        email: dados.email ?? null,
      },
    };
  } catch (error) {
    return { status: "erro", detalhe: `BrasilAPI: corpo inesperado (${error instanceof Error ? error.message : "erro"})` };
  }
}

// Provedor alternativo, caso a BrasilAPI esteja bloqueando/fora do ar —
// ReceitaWS tem limite de poucas consultas por minuto no plano gratuito,
// então só é usado como fallback, não como primeira tentativa.
async function tentarReceitaWs(digitos: string): Promise<TentativaCnpj> {
  let res: Response;
  try {
    res = await fetch(`https://www.receitaws.com.br/v1/cnpj/${digitos}`, {
      cache: "no-store",
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
  } catch (error) {
    return { status: "erro", detalhe: `ReceitaWS: ${error instanceof Error ? error.message : "falha de rede"}` };
  }
  if (!res.ok) return { status: "erro", detalhe: `ReceitaWS respondeu ${res.status}` };

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dados: any = await res.json();
    if (dados.status === "ERROR") {
      if (String(dados.message || "").toLowerCase().includes("invalid") || String(dados.message || "").toLowerCase().includes("não encontrad")) {
        return { status: "nao_encontrado" };
      }
      return { status: "erro", detalhe: `ReceitaWS: ${dados.message}` };
    }
    return {
      status: "ok",
      data: {
        razaoSocial: dados.nome ?? null,
        logradouro: dados.logradouro ?? null,
        numero: dados.numero ?? null,
        complemento: dados.complemento ?? null,
        bairro: dados.bairro ?? null,
        cidade: dados.municipio ?? null,
        uf: dados.uf ?? null,
        cep: dados.cep ? String(dados.cep).replace(/\D/g, "") : null,
        telefone: dados.telefone ? String(dados.telefone).replace(/\D/g, "") : null,
        email: dados.email ?? null,
      },
    };
  } catch (error) {
    return { status: "erro", detalhe: `ReceitaWS: corpo inesperado (${error instanceof Error ? error.message : "erro"})` };
  }
}

export async function buscarDadosCnpj(cnpj: string): Promise<ConsultaResultado<DadosCnpj | null>> {
  const digitos = cnpj.replace(/\D/g, "");
  if (digitos.length !== 14) return { ok: false, erro: "CNPJ inválido" };

  const primeira = await tentarBrasilApi(digitos);
  if (primeira.status === "ok") return { ok: true, data: primeira.data };
  if (primeira.status === "nao_encontrado") return { ok: true, data: null };

  const segunda = await tentarReceitaWs(digitos);
  if (segunda.status === "ok") return { ok: true, data: segunda.data };
  if (segunda.status === "nao_encontrado") return { ok: true, data: null };

  console.error("buscarDadosCnpj: falhou nos dois provedores", { digitos, primeira: primeira.detalhe, segunda: segunda.detalhe });
  return { ok: false, erro: "Não foi possível consultar o CNPJ agora — preencha os dados manualmente." };
}

export interface EnderecoCep {
  logradouro: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
}

export async function buscarEnderecoCep(cep: string): Promise<ConsultaResultado<EnderecoCep | null>> {
  const digitos = cep.replace(/\D/g, "");
  if (digitos.length !== 8) return { ok: false, erro: "CEP inválido" };

  let res: Response;
  try {
    res = await fetch(`https://viacep.com.br/ws/${digitos}/json/`, {
      cache: "no-store",
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
  } catch (error) {
    console.error("buscarEnderecoCep: falha de rede", error);
    return { ok: false, erro: "Não foi possível consultar o CEP agora — preencha o endereço manualmente." };
  }
  if (!res.ok) {
    console.error("buscarEnderecoCep: ViaCEP respondeu", res.status);
    return { ok: false, erro: "Não foi possível consultar o CEP agora — preencha o endereço manualmente." };
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dados: any = await res.json();
    if (dados.erro) return { ok: true, data: null };
    return {
      ok: true,
      data: {
        logradouro: dados.logradouro || null,
        bairro: dados.bairro || null,
        cidade: dados.localidade || null,
        uf: dados.uf || null,
      },
    };
  } catch (error) {
    console.error("buscarEnderecoCep: corpo inesperado", error);
    return { ok: false, erro: "Não foi possível consultar o CEP agora — preencha o endereço manualmente." };
  }
}
