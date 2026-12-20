import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ResumoKids, type PagamentoResumo } from "@/components/kids/resumo-kids";
import { PrecosKids } from "@/components/kids/precos-kids";
import { CarrinhosKids } from "@/components/kids/carrinhos-kids";
import { OperadoresKids } from "@/components/kids/operadores-kids";
import { PixConexao } from "@/components/kids/pix-conexao";
import { MaquininhasKids } from "@/components/kids/maquininhas-kids";
import { LimparPagamentosTesteKids } from "@/components/kids/limpar-pagamentos-teste";
import { listarOperadoresKids, listarTerminaisKids } from "@/lib/kids-actions";
import { hojeBR, inicioDiaBR, diasAPartirDe, formatDate, cn } from "@/lib/utils";
import type { ItemPedidoKids } from "@/types";

export const dynamic = "force-dynamic";

export default async function LocacaoKidsPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const supabase = await createClient();

  const { dia: diaParam } = await searchParams;
  const hoje = hojeBR();
  const dia = diaParam && /^\d{4}-\d{2}-\d{2}$/.test(diaParam) ? diaParam : hoje;
  const ontem = diasAPartirDe(hoje, -1);
  const inicioDoDia = inicioDiaBR(dia);
  const fimDoDia = inicioDiaBR(diasAPartirDe(dia, 1));

  const [{ data: precos }, { data: carrinhos }, { data: pagamentosRaw }, operadores, terminais] = await Promise.all([
    supabase.from("kids_precos").select("*").order("tempo_min", { ascending: true }),
    supabase.from("kids_carrinhos").select("*").order("ordem", { ascending: true }),
    supabase
      .from("kids_pagamentos")
      .select("id, tempo_min, valor, forma_pagamento, valor_pix, valor_outro, forma_outro, status, created_at, operador_id, carrinho_id, itens")
      .gte("created_at", inicioDoDia)
      .lt("created_at", fimDoDia)
      .order("created_at", { ascending: false }),
    listarOperadoresKids(),
    listarTerminaisKids(),
  ]);

  // Não há FK entre kids_pagamentos e profiles (operador_id aponta pra
  // auth.users), então o PostgREST não embeda esse join sozinho — resolvemos
  // o nome manualmente a partir dos operadores já carregados.
  const nomePorOperadorId = new Map(operadores.map((op) => [op.id, op.nome ?? op.email]));
  const nomePorCarrinhoId = new Map((carrinhos ?? []).map((c) => [c.id, c.nome]));
  const pagamentosHoje: PagamentoResumo[] = (pagamentosRaw ?? []).map((p) => ({
    id: p.id,
    tempo_min: p.tempo_min,
    valor: p.valor,
    forma_pagamento: p.forma_pagamento,
    valor_pix: p.valor_pix,
    valor_outro: p.valor_outro,
    forma_outro: p.forma_outro,
    status: p.status,
    operador_nome: nomePorOperadorId.get(p.operador_id) ?? null,
    carrinho_nome: p.carrinho_id ? (nomePorCarrinhoId.get(p.carrinho_id) ?? null) : null,
    itens: p.itens as ItemPedidoKids[] | null,
  }));

  return (
    <div className="flex flex-col pb-10">
      <PageHeader title="VoltCity KIDS" description="Brinquedos por tempo na praça: preços, operadores e pagamentos do dia." />

      <Tabs defaultValue="resumo">
        <TabsList>
          <TabsTrigger value="resumo">Resumo</TabsTrigger>
          <TabsTrigger value="precos">Preços</TabsTrigger>
          <TabsTrigger value="carrinhos">Carrinhos</TabsTrigger>
          <TabsTrigger value="operadores">Operadores</TabsTrigger>
          <TabsTrigger value="pix">Pix</TabsTrigger>
          <TabsTrigger value="maquininhas">Maquininhas</TabsTrigger>
        </TabsList>

        <TabsContent value="resumo" className="flex flex-col gap-4">
          <div className="inline-flex w-fit items-center gap-1 rounded-xl bg-muted p-1">
            {[
              { label: "Hoje", value: hoje },
              { label: "Ontem", value: ontem },
            ].map((d) => (
              <Link
                key={d.value}
                href={{ pathname: "/locacao/kids", query: { dia: d.value } }}
                className={cn(
                  "rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
                  dia === d.value ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {d.label}
              </Link>
            ))}
            <form action="/locacao/kids" className="flex items-center gap-1">
              <input type="date" name="dia" defaultValue={dia} max={hoje} className="bg-transparent px-2 py-1 text-sm" />
              <button type="submit" className="rounded-lg px-2 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
                Ver
              </button>
            </form>
          </div>
          {dia !== hoje && <p className="-mt-2 text-xs text-muted-foreground">Mostrando {formatDate(dia)}.</p>}

          <ResumoKids pagamentosHoje={pagamentosHoje} tituloDia={dia === hoje ? "Hoje" : formatDate(dia)} />

          <LimparPagamentosTesteKids />
        </TabsContent>

        <TabsContent value="precos">
          <PrecosKids precos={precos ?? []} />
        </TabsContent>

        <TabsContent value="carrinhos">
          <CarrinhosKids carrinhos={carrinhos ?? []} />
        </TabsContent>

        <TabsContent value="operadores">
          <OperadoresKids operadores={operadores} />
        </TabsContent>

        <TabsContent value="pix">
          <PixConexao />
        </TabsContent>

        <TabsContent value="maquininhas">
          <MaquininhasKids terminais={terminais} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
