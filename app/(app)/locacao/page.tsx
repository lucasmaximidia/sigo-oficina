import { createClient } from "@/lib/supabase/server";
import { getSaldoEmCaixa } from "@/lib/locacao-caixa";
import { agoraMs } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { LocacaoPainel, type InfoVeiculo } from "@/components/locacao/locacao-painel";
import { VeiculoDialog } from "@/components/locacao/veiculo-dialog";
import type { AluguelAtivo } from "@/components/locacao/veiculo-card";

export const dynamic = "force-dynamic";

export default async function LocacaoPage() {
  const supabase = await createClient();

  const [{ data: veiculos }, { data: alugueisAbertos }, { data: clientes }, { data: icones }, saldoCaixa, { data: alugueisPendentes }] =
    await Promise.all([
      supabase.from("locacao_veiculos").select("*").order("created_at", { ascending: true }),
      supabase
        .from("locacao_alugueis")
        .select(
          "id, veiculo_id, data_retirada, data_prevista_devolucao, status_pagamento, valor, valor_pago, km_inicio, diarias_extras_atraso, locacao_clientes(nome, telefone)"
        )
        .is("data_devolucao_real", null),
      supabase.from("locacao_clientes").select("id, nome, telefone").order("nome", { ascending: true }),
      supabase.from("locacao_icones").select("*").order("created_at", { ascending: true }),
      getSaldoEmCaixa(supabase),
      // "A receber" precisa somar TODO aluguel com saldo pendente, não só os
      // ainda abertos — um aluguel já devolvido pode continuar devendo (ver
      // alugueisAbertos acima, que é só pros cards por veículo).
      supabase.from("locacao_alugueis").select("valor, valor_pago").neq("status_pagamento", "pago"),
    ]);

  // km_atual mora no próprio veículo (ver migration 0059) — mantido em dia
  // automaticamente a cada devolução registrada, e editável direto no
  // cadastro. Não precisa mais calcular a partir do histórico de aluguéis.
  const kmPorVeiculo: Record<string, number> = {};
  for (const v of veiculos ?? []) {
    if (v.km_atual != null) kmPorVeiculo[v.id] = v.km_atual;
  }

  const alugueisPorVeiculo: Record<string, AluguelAtivo> = {};
  const infoPorVeiculo: Record<string, InfoVeiculo> = {};
  const aReceber = (alugueisPendentes ?? []).reduce((acc, a) => acc + (a.valor - a.valor_pago), 0);
  let emAtraso = 0;
  const agora = agoraMs();

  for (const a of alugueisAbertos ?? []) {
    const cliente = a.locacao_clientes as unknown as { nome: string; telefone: string | null } | null;
    alugueisPorVeiculo[a.veiculo_id] = {
      id: a.id,
      cliente_nome: cliente?.nome ?? "Cliente",
      cliente_telefone: cliente?.telefone ?? null,
      data_retirada: a.data_retirada,
      data_prevista_devolucao: a.data_prevista_devolucao,
      status_pagamento: a.status_pagamento,
      km_inicio: a.km_inicio,
      valor: a.valor,
      diarias_extras_atraso: a.diarias_extras_atraso,
    };

    const atrasado = new Date(a.data_prevista_devolucao).getTime() < agora;
    const pendente = a.status_pagamento !== "pago";
    infoPorVeiculo[a.veiculo_id] = { temAluguel: true, atrasado, pendente };

    if (atrasado) emAtraso += 1;
  }

  // Mais urgente primeiro: atrasado > pagamento pendente > alugado em dia >
  // disponível > manutenção > inativo. Dentro do mesmo grupo, mantém a ordem
  // de cadastro (sort é estável).
  function prioridade(id: string, status: string): number {
    const info = infoPorVeiculo[id];
    if (info?.atrasado) return 0;
    if (info?.pendente) return 1;
    if (info?.temAluguel) return 2;
    if (status === "disponivel") return 3;
    if (status === "manutencao") return 4;
    return 5;
  }

  const veiculosOrdenados = [...(veiculos ?? [])].sort(
    (a, b) => prioridade(a.id, a.status) - prioridade(b.id, b.status)
  );

  return (
    <div className="pb-10">
      <PageHeader
        title="Locação"
        description="Scooters e bicicletas elétricas alugadas"
        actions={<VeiculoDialog icones={icones ?? []} />}
      />

      <LocacaoPainel
        veiculos={veiculosOrdenados}
        infoPorVeiculo={infoPorVeiculo}
        alugueisPorVeiculo={alugueisPorVeiculo}
        kmPorVeiculo={kmPorVeiculo}
        clientes={clientes ?? []}
        icones={icones ?? []}
        saldoCaixa={saldoCaixa.saldo}
        aReceber={aReceber}
        emAtraso={emAtraso}
        aluguelAtivosCount={alugueisAbertos?.length ?? 0}
      />
    </div>
  );
}
