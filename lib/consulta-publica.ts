"use server";

// Consultas públicas (sem autenticação) usadas pra preencher automaticamente
// o formulário de nota fiscal pra autorizada, do mesmo jeito que o sistema
// nacional de NFS-e faz ao digitar o CNPJ/CEP do tomador.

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

export async function buscarDadosCnpj(cnpj: string): Promise<DadosCnpj | null> {
  const digitos = cnpj.replace(/\D/g, "");
  if (digitos.length !== 14) throw new Error("CNPJ inválido");

  let res: Response;
  try {
    res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digitos}`, { cache: "no-store" });
  } catch {
    throw new Error("Não foi possível consultar o CNPJ agora — preencha os dados manualmente.");
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Não foi possível consultar o CNPJ agora — preencha os dados manualmente.");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dados: any = await res.json();
  return {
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
  };
}

export interface EnderecoCep {
  logradouro: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
}

export async function buscarEnderecoCep(cep: string): Promise<EnderecoCep | null> {
  const digitos = cep.replace(/\D/g, "");
  if (digitos.length !== 8) throw new Error("CEP inválido");

  let res: Response;
  try {
    res = await fetch(`https://viacep.com.br/ws/${digitos}/json/`, { cache: "no-store" });
  } catch {
    throw new Error("Não foi possível consultar o CEP agora — preencha o endereço manualmente.");
  }
  if (!res.ok) throw new Error("Não foi possível consultar o CEP agora — preencha o endereço manualmente.");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dados: any = await res.json();
  if (dados.erro) return null;
  return {
    logradouro: dados.logradouro || null,
    bairro: dados.bairro || null,
    cidade: dados.localidade || null,
    uf: dados.uf || null,
  };
}
