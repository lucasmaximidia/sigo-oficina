import Link from "next/link";
import { ArrowLeft, Bike, History, Mail, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { WhatsappButton } from "@/components/ui/whatsapp-button";
import { ListaBuscaClientes } from "@/components/ui/lista-busca-clientes";
import { ClienteLocacaoDialog } from "@/components/locacao/cliente-locacao-dialog";
import { cn, formatCurrency, formatDate, iniciaisNome } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_PAGAMENTO_INFO = {
  pago: { label: "Pago", variant: "success" as const },
  parcial: { label: "Parcial", variant: "warning" as const },
  pendente: { label: "Pendente", variant: "secondary" as const },
};

export default async function LocacaoClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const supabase = await createClient();
  const { id } = await searchParams;

  const [{ data: clientes }, { data: alugueis }] = await Promise.all([
    supabase.from("locacao_clientes").select("*").order("nome", { ascending: true }),
    supabase
      .from("locacao_alugueis")
      .select("id, numero, cliente_id, data_retirada, data_devolucao_real, data_prevista_devolucao, valor, status_pagamento, locacao_veiculos(marca, modelo)")
      .order("data_retirada", { ascending: false }),
  ]);

  const emAbertoPorCliente = new Set((alugueis ?? []).filter((a) => !a.data_devolucao_real).map((a) => a.cliente_id));
  const alugueisPorCliente = new Map<string, typeof alugueis>();
  for (const a of alugueis ?? []) {
    alugueisPorCliente.set(a.cliente_id, [...(alugueisPorCliente.get(a.cliente_id) ?? []), a]);
  }

  const clienteId = id ?? clientes?.[0]?.id;
  const clienteDetalhe = (clientes ?? []).find((c) => c.id === clienteId) ?? null;
  const historicoDoCliente = (clienteDetalhe ? (alugueisPorCliente.get(clienteDetalhe.id) ?? []) : []).map((a) => ({
    ...a,
    locacao_veiculos: a.locacao_veiculos as unknown as { marca: string | null; modelo: string | null } | null,
  }));

  return (
    <div>
      <PageHeader
        title="Clientes da Locação"
        description="Cadastro de clientes de scooters, bicicletas e quadriciclos elétricos"
        actions={<ClienteLocacaoDialog />}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[320px_1fr]">
        <Card className={cn("overflow-hidden p-0", clienteId && "hidden lg:block")}>
          <ListaBuscaClientes
            itens={(clientes ?? []).map((c) => ({
              id: c.id,
              nome: c.nome,
              subtitulo: c.telefone || c.cpf,
              badge: emAbertoPorCliente.has(c.id) ? { label: "Com veículo agora", variant: "info" } : null,
            }))}
            hrefBase="/locacao/clientes"
            selectedId={clienteId}
            placeholder="Buscar por nome, telefone ou CPF..."
          />
        </Card>

        <div className={cn(!clienteId && "hidden lg:block")}>
          {clienteDetalhe ? (
            <div className="flex flex-col gap-5">
              <Link
                href="/locacao/clientes"
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground lg:hidden"
              >
                <ArrowLeft className="size-4" />
                Voltar
              </Link>

              <Card className="p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="size-12">
                      <AvatarFallback className="text-base">{iniciaisNome(clienteDetalhe.nome)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-lg font-semibold text-foreground">{clienteDetalhe.nome}</p>
                      {clienteDetalhe.cpf && <p className="text-sm text-muted-foreground">{clienteDetalhe.cpf}</p>}
                    </div>
                  </div>
                  <ClienteLocacaoDialog cliente={clienteDetalhe} />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  {emAbertoPorCliente.has(clienteDetalhe.id) && <Badge variant="info">Com veículo agora</Badge>}
                  <Badge variant="secondary">{historicoDoCliente.length} aluguel(éis)</Badge>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contato</p>
                    <p className="flex items-center gap-2 text-sm text-foreground">
                      <Phone className="size-3.5 text-muted-foreground" />
                      {clienteDetalhe.telefone || "—"}
                      <WhatsappButton telefone={clienteDetalhe.telefone} />
                    </p>
                  </div>
                  {clienteDetalhe.observacoes && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Observações</p>
                      <p className="flex items-start gap-2 text-sm text-foreground">
                        <Mail className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                        <span>{clienteDetalhe.observacoes}</span>
                      </p>
                    </div>
                  )}
                </div>
              </Card>

              <Card className="p-4 md:p-5">
                <div className="flex items-center gap-2">
                  <History className="size-4.5 text-primary" />
                  <p className="text-base font-semibold text-foreground">Histórico de Aluguéis</p>
                </div>
                <div className="mt-3 flex flex-col divide-y divide-border">
                  {historicoDoCliente.length === 0 && (
                    <p className="py-2 text-sm text-muted-foreground">Nenhum aluguel registrado para este cliente ainda.</p>
                  )}
                  {historicoDoCliente.map((a) => {
                    const statusInfo = STATUS_PAGAMENTO_INFO[a.status_pagamento];
                    const veiculo = a.locacao_veiculos
                      ? [a.locacao_veiculos.marca, a.locacao_veiculos.modelo].filter(Boolean).join(" ")
                      : "Veículo não informado";
                    return (
                      <div key={a.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-primary">#{a.numero}</span>
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Bike className="size-3.5" />
                              {veiculo}
                            </span>
                            <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatDate(a.data_retirada)} até {formatDate(a.data_devolucao_real ?? a.data_prevista_devolucao)}
                            {!a.data_devolucao_real && " (em aberto)"}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-medium text-foreground">{formatCurrency(a.valor)}</span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          ) : (
            <Card className="flex h-64 items-center justify-center p-6 text-sm text-muted-foreground">
              Cadastre o primeiro cliente para começar.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
