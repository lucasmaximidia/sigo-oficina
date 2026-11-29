const MP_API_BASE = "https://api.mercadopago.com";

export interface ContaMercadoPago {
  id: number;
  nickname: string | null;
  email: string | null;
  siteId: string | null;
}

// Consulta só-leitura, pra confirmar que o MP_ACCESS_TOKEN é válido e a quem
// ele pertence, sem criar nada no Mercado Pago (sem gerar cobrança nenhuma).
export async function consultarContaMercadoPago(): Promise<ContaMercadoPago> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não está configurado no ambiente");

  const resposta = await fetch(`${MP_API_BASE}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.message ?? `Mercado Pago retornou ${resposta.status}`);
  }

  const dados = await resposta.json();
  return {
    id: dados.id,
    nickname: dados.nickname ?? null,
    email: dados.email ?? null,
    siteId: dados.site_id ?? null,
  };
}
