import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { TesteAoVivo, type TesteAoVivoData } from "@/components/voltlab/teste-ao-vivo";
import { TestesLista, type TesteListaItem } from "@/components/voltlab/testes-lista";
import type { PontoCurva } from "@/components/voltlab/curva-descarga-chart";

export const dynamic = "force-dynamic";

export default async function VoltlabTestesPage() {
  const supabase = await createClient();

  const { data: config } = await supabase
    .from("configuracoes_unidade")
    .select("voltlab_testador_id")
    .eq("unidade", "voltlab")
    .single();
  const testadorId = config?.voltlab_testador_id ?? "bancada-1";

  const [{ data: status }, { data: testesBrutos }] = await Promise.all([
    supabase.from("voltlab_testador_status").select("*").eq("testador", testadorId).maybeSingle(),
    supabase
      .from("voltlab_testes")
      .select<string, TesteListaItem>(
        "id, laudo_numero, tipo_bateria, tipo_teste, status, resultado, iniciado_em, cap_mah, saude_pct, ordens_servico(numero, clientes(nome))"
      )
      .order("iniciado_em", { ascending: false })
      .limit(300),
  ]);

  let testeInicial: TesteAoVivoData | null = null;
  let leiturasIniciais: PontoCurva[] = [];
  let comandoPendenteInicial = null;

  if (status?.teste_id) {
    const [{ data: teste }, { data: leituras }, { data: comando }] = await Promise.all([
      supabase
        .from("voltlab_testes")
        .select<string, TesteAoVivoData>(
          "id, os_id, laudo_id, laudo_numero, tipo_bateria, tipo_teste, quimica, serie, paralelo, cap_nominal_ah, corrente_a, corte_v, status, iniciado_em, ordens_servico(numero, clientes(nome))"
        )
        .eq("id", status.teste_id)
        .maybeSingle(),
      supabase.from("voltlab_testes_leituras").select("t_s, tensao_v, corrente_a").eq("teste_id", status.teste_id).order("t_s", { ascending: true }),
      supabase
        .from("voltlab_testador_comandos")
        .select("*")
        .eq("teste_id", status.teste_id)
        .eq("status", "pendente")
        .order("criado_em", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    testeInicial = teste ?? null;
    leiturasIniciais = leituras ?? [];
    comandoPendenteInicial = comando ?? null;
  }

  return (
    <div>
      <PageHeader title="Testes de Bateria" description="Testador de baterias da bancada (ESP32 + carga eletrônica DL24)." />

      <Tabs defaultValue="ao-vivo">
        <TabsList>
          <TabsTrigger value="ao-vivo">Ao vivo</TabsTrigger>
          <TabsTrigger value="lista">Lista</TabsTrigger>
        </TabsList>

        <TabsContent value="ao-vivo">
          <TesteAoVivo
            testadorId={testadorId}
            statusInicial={status ?? null}
            testeInicial={testeInicial}
            leiturasIniciais={leiturasIniciais}
            comandoPendenteInicial={comandoPendenteInicial}
          />
        </TabsContent>

        <TabsContent value="lista">
          <TestesLista testes={testesBrutos ?? []} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
