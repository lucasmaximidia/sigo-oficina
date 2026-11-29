"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Banknote, CreditCard, QrCode, CheckCircle2, Copy, LogOut, X, RefreshCw, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { criarPagamentoManualKids, verificarPagamentoPix } from "@/lib/kids-actions";
import { logout } from "@/lib/auth-actions";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";
import type { ItemPedidoKids, KidsCarrinho, KidsFormaPagamento, KidsPreco } from "@/types";

const FORMA_LABEL: Record<KidsFormaPagamento, string> = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  maquininha: "Maquininha",
};

const STATUS_LABEL: Record<string, { label: string; variant: "success" | "warning" | "secondary" }> = {
  pago: { label: "Pago", variant: "success" },
  aguardando: { label: "Aguardando", variant: "warning" },
  expirado: { label: "Expirado", variant: "secondary" },
  cancelamento_solicitado: { label: "Cancelamento pedido", variant: "warning" },
  cancelado: { label: "Cancelado", variant: "secondary" },
};

interface PagamentoHoje {
  id: string;
  tempo_min: number;
  valor: number;
  forma_pagamento: string;
  status: string;
  created_at: string;
  carrinho_nome: string | null;
  itens: ItemPedidoKids[] | null;
}

function labelTempo(p: Pick<PagamentoHoje, "tempo_min" | "itens">) {
  if (p.itens && p.itens.length > 1) return `${p.itens.map((i) => i.tempo_min).join("+")} min`;
  return `${p.tempo_min} min`;
}

interface PixDados {
  id: string;
  copiaCola: string;
  qrBase64: string;
  expiraEm: string;
}

type Etapa = "tempo" | "carrinho" | "forma" | "confirmar" | "sucesso" | "pix";
type PixStatus = "gerando" | "aguardando" | "liberado" | "expirado" | "erro";

const formatarHora = (iso: string) => new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

// Cores do banner da marca (azul/laranja), com rosa/amarelo como extensão
// caso um dia existam mais de 2 tempos ativos ao mesmo tempo.
const CORES_CARTAO_TEMPO = [
  { bg: "var(--kids-blue)", fg: "#ffffff" },
  { bg: "var(--kids-orange)", fg: "#ffffff" },
  { bg: "var(--kids-pink)", fg: "#ffffff" },
  { bg: "var(--kids-yellow)", fg: "#15171c" },
];

const LETRAS_KIDS = [
  { letra: "K", bg: "var(--kids-orange)" },
  { letra: "I", bg: "#15171c" },
  { letra: "D", bg: "var(--kids-blue)" },
  { letra: "S", bg: "var(--kids-pink)" },
];

function resumoPedido(pedido: ItemPedidoKids[]) {
  const tempoTotal = pedido.reduce((s, i) => s + i.tempo_min, 0);
  const valorTotal = pedido.reduce((s, i) => s + i.valor, 0);
  const label = pedido.map((i) => i.tempo_min).join("+");
  return { tempoTotal, valorTotal, label };
}

export function PagamentoOperador({
  precos,
  carrinhos,
  pagamentosHoje,
}: {
  precos: KidsPreco[];
  carrinhos: KidsCarrinho[];
  pagamentosHoje: PagamentoHoje[];
}) {
  const [etapa, setEtapa] = useState<Etapa>("tempo");
  const [quantidades, setQuantidades] = useState<Record<string, number>>({});
  const [pedido, setPedido] = useState<ItemPedidoKids[] | null>(null);
  const [carrinhoEscolhido, setCarrinhoEscolhido] = useState<KidsCarrinho | null>(null);
  const [formaEscolhida, setFormaEscolhida] = useState<Exclude<KidsFormaPagamento, "pix"> | null>(null);
  const [isPending, startTransition] = useTransition();

  const [pixDados, setPixDados] = useState<PixDados | null>(null);
  const [pixStatus, setPixStatus] = useState<PixStatus>("gerando");
  const [segundosRestantes, setSegundosRestantes] = useState(0);
  const [verificando, setVerificando] = useState(false);
  const pixDadosRef = useRef<PixDados | null>(null);

  const itensSelecionados = precos.map((p) => ({ preco: p, qtd: quantidades[p.id] ?? 0 })).filter((i) => i.qtd > 0);
  const totalSelecaoMin = itensSelecionados.reduce((s, i) => s + i.preco.tempo_min * i.qtd, 0);
  const totalSelecaoValor = itensSelecionados.reduce((s, i) => s + i.preco.valor * i.qtd, 0);

  function alterarQuantidade(id: string, delta: number) {
    setQuantidades((q) => {
      const atual = (q[id] ?? 0) + delta;
      if (atual <= 0) {
        const resto = { ...q };
        delete resto[id];
        return resto;
      }
      return { ...q, [id]: atual };
    });
  }

  function reiniciar() {
    setEtapa("tempo");
    setQuantidades({});
    setPedido(null);
    setCarrinhoEscolhido(null);
    setFormaEscolhida(null);
    setPixDados(null);
    pixDadosRef.current = null;
    setPixStatus("gerando");
  }

  function continuarComPedido() {
    if (itensSelecionados.length === 0) return;
    const itens: ItemPedidoKids[] = itensSelecionados.flatMap((i) => Array(i.qtd).fill({ tempo_min: i.preco.tempo_min, valor: i.preco.valor }));
    setPedido(itens);
    setEtapa("carrinho");
  }

  function confirmarRecebimento() {
    if (!pedido || !carrinhoEscolhido || !formaEscolhida) return;
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("tempos", JSON.stringify(pedido.map((i) => i.tempo_min)));
        formData.set("carrinho_id", carrinhoEscolhido.id);
        formData.set("forma_pagamento", formaEscolhida);
        await criarPagamentoManualKids(formData);
        setEtapa("sucesso");
        setTimeout(reiniciar, 4000);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao registrar pagamento");
      }
    });
  }

  function gerarPix(pedidoAtual: ItemPedidoKids[]) {
    if (!carrinhoEscolhido) return;
    setEtapa("pix");
    setPixStatus("gerando");
    setPixDados(null);
    pixDadosRef.current = null;

    (async () => {
      try {
        const resposta = await fetch("/api/kids/pix", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tempos: pedidoAtual.map((i) => i.tempo_min), carrinho_id: carrinhoEscolhido.id }),
        });
        const dados = await resposta.json();
        if (!resposta.ok) throw new Error(dados.erro ?? "Erro ao gerar cobrança Pix");

        const pix: PixDados = { id: dados.id, copiaCola: dados.pixCopiaCola, qrBase64: dados.pixQrBase64, expiraEm: dados.pixExpiraEm };
        pixDadosRef.current = pix;
        setPixDados(pix);
        setPixStatus("aguardando");
      } catch (error) {
        setPixStatus("erro");
        toast.error(error instanceof Error ? error.message : "Erro ao gerar cobrança Pix");
      }
    })();
  }

  // Acompanha "aguardando -> pago" em tempo real, sem precisar recarregar a
  // página nem ficar clicando em "Verificar pagamento".
  useEffect(() => {
    if (etapa !== "pix" || !pixDados) return;
    const supabase = createClient();
    const canal = supabase
      .channel(`kids-pagamento-${pixDados.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "kids_pagamentos", filter: `id=eq.${pixDados.id}` },
        (payload) => {
          const novoStatus = (payload.new as { status?: string }).status;
          if (novoStatus === "pago") {
            setPixStatus("liberado");
            setTimeout(reiniciar, 5000);
          } else if (novoStatus === "expirado") {
            setPixStatus("expirado");
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, pixDados?.id]);

  // Contagem regressiva até o QR expirar — só visual; quem decide de
  // verdade que expirou é o servidor (verificarPagamentoPix).
  useEffect(() => {
    if (etapa !== "pix" || pixStatus !== "aguardando" || !pixDados) return;
    function tick() {
      const atual = pixDadosRef.current;
      if (!atual) return;
      const restante = Math.max(0, Math.round((new Date(atual.expiraEm).getTime() - Date.now()) / 1000));
      setSegundosRestantes(restante);
      if (restante === 0) {
        setPixStatus("expirado");
        verificarPagamentoPix(atual.id).catch(() => {});
      }
    }
    tick();
    const intervalo = setInterval(tick, 1000);
    return () => clearInterval(intervalo);
  }, [etapa, pixStatus, pixDados]);

  function verificarAgora() {
    if (!pixDados) return;
    setVerificando(true);
    verificarPagamentoPix(pixDados.id)
      .then((r) => {
        if (r.status === "pago") {
          setPixStatus("liberado");
          setTimeout(reiniciar, 5000);
        } else if (r.status === "expirado") {
          setPixStatus("expirado");
        } else {
          toast.info("Ainda não caiu. Continue aguardando.");
        }
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Erro ao verificar pagamento"))
      .finally(() => setVerificando(false));
  }

  function copiarCodigoPix() {
    if (!pixDados) return;
    navigator.clipboard
      .writeText(pixDados.copiaCola)
      .then(() => toast.success("Código copiado"))
      .catch(() => toast.error("Não foi possível copiar"));
  }

  const pedidoResumido = pedido ? resumoPedido(pedido) : null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-4">
      <div className="flex items-center justify-between pt-[env(safe-area-inset-top,0px)]">
        <div className="flex items-baseline gap-1.5">
          <span className="font-display text-xl font-extrabold text-foreground">VoltCity</span>
          <span className="flex gap-0.5">
            {LETRAS_KIDS.map((b) => (
              <span
                key={b.letra}
                className="flex size-5 items-center justify-center rounded-md font-display text-xs font-extrabold text-white"
                style={{ backgroundColor: b.bg }}
              >
                {b.letra}
              </span>
            ))}
          </span>
        </div>
        <form action={logout}>
          <Button type="submit" variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
            <LogOut className="size-4" />
            Sair
          </Button>
        </form>
      </div>

      <Tabs defaultValue="pagamento" className="flex-1">
        <TabsList className="w-full">
          <TabsTrigger value="pagamento" className="flex-1">
            Pagamento
          </TabsTrigger>
          <TabsTrigger value="hoje" className="flex-1">
            Hoje
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pagamento" className="flex flex-col gap-4">
          {etapa === "tempo" && (
            <div className="flex flex-col gap-3">
              <p className="text-center text-sm font-medium text-muted-foreground">Escolha o tempo de diversão</p>
              <p className="text-center text-xs text-muted-foreground">Toque em + pra somar mais de um tempo no mesmo pagamento</p>
              {precos.length === 0 && (
                <p className="text-center text-sm text-muted-foreground">Nenhum preço ativo configurado.</p>
              )}
              <div className="grid grid-cols-2 gap-3">
                {precos.map((p, i) => {
                  const cor = CORES_CARTAO_TEMPO[i % CORES_CARTAO_TEMPO.length];
                  const qtd = quantidades[p.id] ?? 0;
                  return (
                    <div
                      key={p.id}
                      style={{ backgroundColor: cor.bg, color: cor.fg }}
                      className="flex flex-col items-center gap-1 rounded-2xl p-4 shadow-sm"
                    >
                      <span className="font-display text-4xl leading-none font-extrabold">{p.tempo_min}</span>
                      <span className="text-xs font-bold tracking-widest">MIN</span>
                      <span className="my-1 h-px w-10" style={{ backgroundColor: cor.fg, opacity: 0.35 }} />
                      <span className="font-display text-xl font-bold">{formatCurrency(p.valor)}</span>
                      <div className="mt-2 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => alterarQuantidade(p.id, -1)}
                          disabled={qtd === 0}
                          className="flex size-8 items-center justify-center rounded-full bg-black/15 disabled:opacity-30"
                        >
                          <Minus className="size-4" />
                        </button>
                        <span className="font-display w-4 text-center text-lg font-bold">{qtd}</span>
                        <button
                          type="button"
                          onClick={() => alterarQuantidade(p.id, 1)}
                          className="flex size-8 items-center justify-center rounded-full bg-black/15"
                        >
                          <Plus className="size-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {itensSelecionados.length > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
                  <span className="text-sm text-muted-foreground">
                    Total: <span className="font-display font-bold text-foreground">{totalSelecaoMin} min</span> ·{" "}
                    <span className="font-display font-bold text-foreground">{formatCurrency(totalSelecaoValor)}</span>
                  </span>
                  <Button type="button" onClick={continuarComPedido}>
                    Continuar
                  </Button>
                </div>
              )}
            </div>
          )}

          {etapa === "carrinho" && pedidoResumido && (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={reiniciar}
                className="mb-1 flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
                Cancelar
              </button>
              <p className="text-center text-sm text-muted-foreground">
                {pedidoResumido.label} min · {formatCurrency(pedidoResumido.valorTotal)}
              </p>
              <p className="text-center text-sm font-medium">Qual carrinho?</p>
              {carrinhos.length === 0 && (
                <p className="text-center text-sm text-muted-foreground">Nenhum carrinho cadastrado ainda.</p>
              )}
              {carrinhos.map((c) => (
                <Button
                  key={c.id}
                  type="button"
                  size="lg"
                  variant="outline"
                  className="h-16 text-lg"
                  onClick={() => {
                    setCarrinhoEscolhido(c);
                    setEtapa("forma");
                  }}
                >
                  {c.nome}
                </Button>
              ))}
            </div>
          )}

          {etapa === "forma" && pedido && pedidoResumido && carrinhoEscolhido && (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={reiniciar}
                className="mb-1 flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
                Cancelar
              </button>
              <p className="text-center text-sm text-muted-foreground">
                {pedidoResumido.label} min · {formatCurrency(pedidoResumido.valorTotal)} · {carrinhoEscolhido.nome}
              </p>
              <p className="text-center text-sm font-medium">Forma de pagamento</p>
              <Button type="button" size="lg" className="h-16 gap-2 text-lg" onClick={() => gerarPix(pedido)}>
                <QrCode className="size-5" />
                Pix
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                className="h-16 gap-2 text-lg"
                onClick={() => {
                  setFormaEscolhida("dinheiro");
                  setEtapa("confirmar");
                }}
              >
                <Banknote className="size-5" />
                Dinheiro
              </Button>
              <Button type="button" size="lg" variant="outline" className="h-16 gap-2 text-lg" disabled title="Indisponível no momento">
                <CreditCard className="size-5" />
                Maquininha
              </Button>
            </div>
          )}

          {etapa === "confirmar" && pedidoResumido && formaEscolhida && (
            <div className="flex flex-col items-center gap-5 py-6 text-center">
              <p className="text-lg">
                Recebeu <span className="font-display text-2xl font-bold">{formatCurrency(pedidoResumido.valorTotal)}</span>
                <br />
                em {FORMA_LABEL[formaEscolhida]}?
              </p>
              <div className="flex w-full gap-3">
                <Button type="button" variant="outline" size="lg" className="flex-1" onClick={() => setEtapa("forma")} disabled={isPending}>
                  Não
                </Button>
                <Button type="button" size="lg" className="flex-1" onClick={confirmarRecebimento} disabled={isPending}>
                  {isPending ? "Salvando..." : "Sim"}
                </Button>
              </div>
            </div>
          )}

          {etapa === "sucesso" && pedidoResumido && (
            <div className="flex flex-col items-center gap-3 py-10 text-center text-success">
              <CheckCircle2 className="size-16" />
              <p className="font-display text-2xl font-bold">PAGO ✓ {pedidoResumido.label} min</p>
              {carrinhoEscolhido && <p className="text-sm font-medium opacity-80">{carrinhoEscolhido.nome}</p>}
            </div>
          )}

          {etapa === "pix" && pedidoResumido && (
            <div className="flex flex-col items-center gap-4 text-center">
              {pixStatus === "gerando" && (
                <div className="flex flex-col items-center gap-3 py-10">
                  <QrCode className="size-12 animate-pulse text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Gerando QR Code...</p>
                </div>
              )}

              {pixStatus === "aguardando" && pixDados && (
                <>
                  <button
                    type="button"
                    onClick={reiniciar}
                    className="flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" />
                    Cancelar
                  </button>
                  <p className="text-sm text-muted-foreground">
                    {pedidoResumido.label} min ·{" "}
                    <span className="font-display font-bold text-foreground">{formatCurrency(pedidoResumido.valorTotal)}</span> ·{" "}
                    {carrinhoEscolhido?.nome}
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`data:image/png;base64,${pixDados.qrBase64}`}
                    alt="QR Code Pix"
                    className="size-56 rounded-xl border border-border bg-white p-2"
                  />
                  <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={copiarCodigoPix}>
                    <Copy className="size-3.5" />
                    Copiar código
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Expira em {Math.floor(segundosRestantes / 60)}:{String(segundosRestantes % 60).padStart(2, "0")}
                  </p>
                  <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" onClick={verificarAgora} disabled={verificando}>
                    <RefreshCw className={`size-3.5 ${verificando ? "animate-spin" : ""}`} />
                    Verificar pagamento
                  </Button>
                </>
              )}

              {pixStatus === "liberado" && (
                <div className="flex flex-col items-center gap-3 py-10 text-success">
                  <CheckCircle2 className="size-16" />
                  <p className="font-display text-2xl font-bold">LIBERADO ✓ {pedidoResumido.label} min</p>
                  {carrinhoEscolhido && <p className="text-sm font-medium opacity-80">{carrinhoEscolhido.nome}</p>}
                </div>
              )}

              {pixStatus === "expirado" && (
                <div className="flex flex-col items-center gap-4 py-10">
                  <p className="text-muted-foreground">O QR Code expirou sem pagamento.</p>
                  <Button type="button" onClick={() => pedido && gerarPix(pedido)}>
                    Gerar novo QR Code
                  </Button>
                  <button type="button" onClick={reiniciar} className="text-sm text-muted-foreground hover:text-foreground">
                    Cancelar
                  </button>
                </div>
              )}

              {pixStatus === "erro" && (
                <div className="flex flex-col items-center gap-4 py-10">
                  <Button type="button" onClick={() => pedido && gerarPix(pedido)}>
                    Tentar novamente
                  </Button>
                  <button type="button" onClick={reiniciar} className="text-sm text-muted-foreground hover:text-foreground">
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="hoje" className="flex flex-col gap-2">
          {pagamentosHoje.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhum pagamento hoje ainda.</p>
          )}
          {pagamentosHoje.map((p) => {
            const status = STATUS_LABEL[p.status] ?? { label: p.status, variant: "secondary" as const };
            return (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
                <div>
                  <p className="text-sm font-medium">
                    {labelTempo(p)} · {FORMA_LABEL[p.forma_pagamento as KidsFormaPagamento] ?? p.forma_pagamento}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatarHora(p.created_at)} · {p.carrinho_nome ?? "(sem carrinho)"}
                  </p>
                </div>
                <Badge variant={status.variant}>{status.label}</Badge>
              </div>
            );
          })}
        </TabsContent>
      </Tabs>
    </div>
  );
}
