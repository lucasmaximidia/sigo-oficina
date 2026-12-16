"use server";

// Consultas públicas (sem autenticação) usadas pra preencher automaticamente
// o formulário de nota fiscal pra autorizada, do mesmo jeito que o sistema
// nacional de NFS-e faz ao digitar o CNPJ/CEP do tomador.
//
// Nunca lança erro: uma falha de rede/API externa aqui é um caso esperado
// (CNPJ não encontrado, BrasilAPI/ViaCEP fora do ar), não uma exceção de
// programação — e o Next.js troca a mensagem de qualquer erro lançado
// numa Server Function por um texto genérico em produção (ver
// node_modules/next/dist/docs/01-app/01-getting-started/10-error-handling.md,
// "avoid using try/catch blocks and throw errors"). Por isso o resultado
// sempre volta como { ok, data | erro }, igual o padrão já usado em
// lib/notaas.ts (NotaasResultado).

export type ConsultaResultado<T> = { ok: true; data: T } | { ok: false; erro: string };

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

export async function buscarDadosCnpj(cnpj: string): Promise<ConsultaResultado<DadosCnpj | null>> {
  const digitos = cnpj.replace(/\D/g, "");
  if (digitos.length !== 14) return { ok: false, erro: "CNPJ inválido" };

  let res: Response;
  try {
    res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digitos}`, { cache: "no-store" });
  } catch {
    return { ok: false, erro: "Não foi possível consultar o CNPJ agora — preencha os dados manualmente." };
  }
  if (res.status === 404) return { ok: true, data: null };
  if (!res.ok) return { ok: false, erro: "Não foi possível consultar o CNPJ agora — preencha os dados manualmente." };

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dados: any = await res.json();
    return {
      ok: true,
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
  } catch {
    return { ok: false, erro: "Não foi possível consultar o CNPJ agora — preencha os dados manualmente." };
  }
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
    res = await fetch(`https://viacep.com.br/ws/${digitos}/json/`, { cache: "no-store" });
  } catch {
    return { ok: false, erro: "Não foi possível consultar o CEP agora — preencha o endereço manualmente." };
  }
  if (!res.ok) return { ok: false, erro: "Não foi possível consultar o CEP agora — preencha o endereço manualmente." };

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
  } catch {
    return { ok: false, erro: "Não foi possível consultar o CEP agora — preencha o endereço manualmente." };
  }
}
