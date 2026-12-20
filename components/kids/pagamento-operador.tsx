"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Banknote, CreditCard, Wallet, QrCode, CheckCircle2, XCircle, Copy, LogOut, X, RefreshCw, Minus, Plus, Split } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { criarPagamentoManualKids, verificarPagamentoPix, verificarPagamentoCartao } from "@/lib/kids-actions";
import { logout } from "@/lib/auth-actions";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";
import type { ItemPedidoKids, KidsCarrinho, KidsFormaPagamento, KidsPreco } from "@/types";

const FORMA_LABEL: Record<KidsFormaPagamento, string> = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  maquininha: "Maquininha manual",
  cartao: "Cartão",
  misto: "Misto",
};

type FormaOutroMisto = "dinheiro" | "maquininha";

const STATUS_LABEL: Record<string, { label: string; variant: "success" | "warning" | "secondary" }> = {
  pago: { label: "Pago", variant: "success" },
  aguardando: { label: "Aguardando", variant: "warning" },
  recusado: { label: "Recusado", variant: "secondary" },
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

type Etapa = "carrinho" | "tempo" | "forma" | "confirmar" | "sucesso" | "misto" | "misto_confirmar" | "pix" | "cartao";
type PixStatus = "gerando" | "aguardando" | "liberado" | "expirado" | "erro";
type CartaoStatus = "enviando" | "aguardando" | "liberado" | "recusado" | "cancelado" | "erro";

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
  const [etapa, setEtapa] = useState<Etapa>(carrinhos.length > 0 ? "carrinho" : "tempo");
  const [carrinhoId, setCarrinhoId] = useState<string | null>(null);
  const [quantidades, setQuantidades] = useState<Record<string, number>>({});
  const [pedido, setPedido] = useState<ItemPedidoKids[] | null>(null);
  const [formaEscolhida, setFormaEscolhida] = useState<Exclude<KidsFormaPagamento, "pix" | "misto" | "cartao"> | null>(null);
  const [isPending, startTransition] = useTransition();

  const [mistoValorOutroTexto, setMistoValorOutroTexto] = useState("");
  const [mistoFormaOutro, setMistoFormaOutro] = useState<FormaOutroMisto | null>(null);
  const [misto, setMisto] = useState<{ valorOutro: number; formaOutro: FormaOutroMisto } | null>(null);

  const [pixDados, setPixDados] = useState<PixDados | null>(null);
  const [pixStatus, setPixStatus] = useState<PixStatus>("gerando");
  const [segundosRestantes, setSegundosRestantes] = useState(0);
  const [verificando, setVerificando] = useState(false);
  const pixDadosRef = useRef<PixDados | null>(null);

  const [cartaoId, setCartaoId] = useState<string | null>(null);
  const [cartaoStatus, setCartaoStatus] = useState<CartaoStatus>("enviando");
  const [cancelandoCartao, setCancelandoCartao] = useState(false);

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
    setEtapa(carrinhos.length > 0 ? "carrinho" : "tempo");
    setCarrinhoId(null);
    setQuantidades({});
    setPedido(null);
    setFormaEscolhida(null);
    setMistoValorOutroTexto("");
    setMistoFormaOutro(null);
    setMisto(null);
    setPixDados(null);
    pixDadosRef.current = null;
    setPixStatus("gerando");
    setCartaoId(null);
    setCartaoStatus("enviando");
    setCancelandoCartao(false);
  }

  function continuarComPedido() {
    if (itensSelecionados.length === 0) return;
    const itens: ItemPedidoKids[] = itensSelecionados.flatMap((i) => Array(i.qtd).fill({ tempo_min: i.preco.tempo_min, valor: i.preco.valor }));
    setPedido(itens);
    setEtapa("forma");
  }

  function confirmarRecebimento() {
    if (!pedido || !formaEscolhida || !carrinhoId) return;
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("tempos", JSON.stringify(pedido.map((i) => i.tempo_min)));
        formData.set("forma_pagamento", formaEscolhida);
        formData.set("carrinho_id", carrinhoId);
        await criarPagamentoManualKids(formData);
        setEtapa("sucesso");
        setTimeout(reiniciar, 4000);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao registrar pagamento");
      }
    });
  }

  function gerarPix(pedidoAtual: ItemPedidoKids[], opcoesMisto?: { valorOutro: number; formaOutro: FormaOutroMisto }) {
    if (!carrinhoId) return;
    setEtapa("pix");
    setPixStatus("gerando");
    setPixDados(null);
    pixDadosRef.current = null;

    (async () => {
      try {
        const resposta = await fetch("/api/kids/pix", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tempos: pedidoAtual.map((i) => i.tempo_min),
            carrinho_id: carrinhoId,
            ...(opcoesMisto ? { valor_outro: opcoesMisto.valorOutro, forma_outro: opcoesMisto.formaOutro } : {}),
          }),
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

  function gerarCartao(pedidoAtual: ItemPedidoKids[]) {
    if (!carrinhoId) return;
    setEtapa("cartao");
    setCartaoStatus("enviando");
    setCartaoId(null);

    (async () => {
      try {
        const resposta = await fetch("/api/kids/cartao", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tempos: pedidoAtual.map((i) => i.tempo_min), carrinho_id: carrinhoId }),
        });
        const dados = await resposta.json();
        if (!resposta.ok) throw new Error(dados.erro ?? "Erro ao enviar cobrança para a maquininha");
        setCartaoId(dados.id);
        setCartaoStatus("aguardando");
      } catch (error) {
        setCartaoStatus("erro");
        toast.error(error instanceof Error ? error.message : "Erro ao enviar cobrança para a maquininha");
      }
    })();
  }

  function cancelarCobrancaCartao() {
    if (!cartaoId) return;
    setCancelandoCartao(true);
    fetch(`/api/kids/cartao?id=${encodeURIComponent(cartaoId)}`, { method: "DELETE" })
      .then(async (resposta) => {
        const dados = await resposta.json();
        if (!resposta.ok) throw new Error(dados.erro ?? "Erro ao cancelar cobrança");
        setCartaoStatus("cancelado");
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Erro ao cancelar cobrança"))
      .finally(() => setCancelandoCartao(false));
  }

  function verificarCartaoAgora() {
    if (!cartaoId) return;
    setVerificando(true);
    verificarPagamentoCartao(cartaoId)
      .then((r) => {
        if (r.status === "pago") {
          setCartaoStatus("liberado");
          setTimeout(reiniciar, 5000);
        } else if (r.status === "recusado") {
          setCartaoStatus("recusado");
        } else if (r.status === "cancelado") {
          setCartaoStatus("cancelado");
        } else {
          toast.info("Ainda aguardando o cartão.");
        }
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Erro ao verificar pagamento"))
      .finally(() => setVerificando(false));
  }

  // Mesma ideia da Realtime do Pix, só que acompanhando o pagamento de
  // cartão enquanto aguarda a maquininha.
  useEffect(() => {
    if (etapa !== "cartao" || !cartaoId) return;
    const supabase = createClient();
    const canal = supabase
      .channel(`kids-pagamento-cartao-${cartaoId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "kids_pagamentos", filter: `id=eq.${cartaoId}` },
        (payload) => {
          const novoStatus = (payload.new as { status?: string }).status;
          if (novoStatus === "pago") {
            setCartaoStatus("liberado");
            setTimeout(reiniciar, 5000);
          } else if (novoStatus === "recusado") {
            setCartaoStatus("recusado");
          } else if (novoStatus === "cancelado" || novoStatus === "expirado") {
            setCartaoStatus("cancelado");
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, cartaoId]);

  function continuarMisto() {
    const valorOutro = Math.round(parseFloat(mistoValorOutroTexto.replace(",", ".")) * 100) / 100;
    if (!pedidoResumido || !mistoFormaOutro || !Number.isFinite(valorOutro) || valorOutro <= 0 || valorOutro >= pedidoResumido.valorTotal) return;
    setMisto({ valorOutro, formaOutro: mistoFormaOutro });
    setEtapa("misto_confirmar");
  }

  function confirmarMisto() {
    if (!pedido || !misto) return;
    gerarPix(pedido, misto);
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
  const carrinhoSelecionado = carrinhos.find((c) => c.id === carrinhoId) ?? null;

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
          {etapa === "carrinho" && (
            <div className="flex flex-col gap-3">
              <p className="text-center text-sm font-medium text-muted-foreground">Em qual carrinho?</p>
              <div className="grid grid-cols-1 gap-3">
                {carrinhos.map((c, i) => {
                  const cor = CORES_CARTAO_TEMPO[i % CORES_CARTAO_TEMPO.length];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCarrinhoId(c.id);
                        setEtapa("tempo");
                      }}
                      style={{ backgroundColor: cor.bg, color: cor.fg }}
                      className="flex h-20 items-center justify-center rounded-2xl px-4 shadow-sm"
                    >
                      <span className="font-display text-2xl font-extrabold">{c.nome}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {etapa === "tempo" && (
            <div className="flex flex-col gap-3">
              {carrinhoSelecionado && (
                <button
                  type="button"
                  onClick={() => setEtapa("carrinho")}
                  className="mb-1 flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                  Trocar carrinho ({carrinhoSelecionado.nome})
                </button>
              )}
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

          {etapa === "forma" && pedido && pedidoResumido && (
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
                {carrinhoSelecionado && <>{carrinhoSelecionado.nome} · </>}
                {pedidoResumido.label} min · {formatCurrency(pedidoResumido.valorTotal)}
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
              <Button type="button" size="lg" className="h-16 gap-2 text-lg" onClick={() => gerarCartao(pedido)}>
                <CreditCard className="size-5" />
                Cartão
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                className="h-16 gap-2 text-lg"
                onClick={() => {
                  setMistoValorOutroTexto("");
                  setMistoFormaOutro(null);
                  setEtapa("misto");
                }}
              >
                <Split className="size-5" />
                Pagamento misto
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="gap-1.5 text-muted-foreground"
                onClick={() => {
                  setFormaEscolhida("maquininha");
                  setEtapa("confirmar");
                }}
              >
                <Wallet className="size-4" />
                Maquininha manual (reserva, se a Pro 3 estiver fora do ar)
              </Button>
            </div>
          )}

          {etapa === "misto" && pedidoResumido && (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setEtapa("forma")}
                className="mb-1 flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
                Voltar
              </button>
              <p className="text-center text-sm text-muted-foreground">
                Total {formatCurrency(pedidoResumido.valorTotal)} · dividido entre Pix e outra forma
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={mistoFormaOutro === "dinheiro" ? "default" : "outline"}
                  className="h-12 flex-1 gap-1.5"
                  onClick={() => setMistoFormaOutro("dinheiro")}
                >
                  <Banknote className="size-4" />
                  Dinheiro
                </Button>
                <Button
                  type="button"
                  variant={mistoFormaOutro === "maquininha" ? "default" : "outline"}
                  className="h-12 flex-1 gap-1.5"
                  onClick={() => setMistoFormaOutro("maquininha")}
                >
                  <CreditCard className="size-4" />
                  Cartão
                </Button>
              </div>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Valor recebido em {mistoFormaOutro ? FORMA_LABEL[mistoFormaOutro] : "dinheiro/cartão"}
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0,00"
                  value={mistoValorOutroTexto}
                  onChange={(e) => setMistoValorOutroTexto(e.target.value)}
                  className="h-12 text-lg"
                />
              </label>
              {(() => {
                const valorOutro = parseFloat(mistoValorOutroTexto.replace(",", "."));
                if (!Number.isFinite(valorOutro) || valorOutro <= 0) return null;
                const valorPix = Math.round((pedidoResumido.valorTotal - valorOutro) * 100) / 100;
                if (valorPix <= 0) {
                  return <p className="text-center text-sm text-destructive">O valor não pode ser maior ou igual ao total.</p>;
                }
                return (
                  <p className="text-center text-sm text-muted-foreground">
                    Resta <span className="font-display font-bold text-foreground">{formatCurrency(valorPix)}</span> via Pix
                  </p>
                );
              })()}
              <Button type="button" size="lg" disabled={!mistoFormaOutro} onClick={continuarMisto}>
                Continuar
              </Button>
            </div>
          )}

          {etapa === "misto_confirmar" && pedidoResumido && misto && (
            <div className="flex flex-col items-center gap-5 py-6 text-center">
              <p className="text-lg">
                Recebeu <span className="font-display text-2xl font-bold">{formatCurrency(misto.valorOutro)}</span>
                <br />
                em {FORMA_LABEL[misto.formaOutro]}?
                <br />
                <span className="text-sm text-muted-foreground">
                  Resta {formatCurrency(Math.round((pedidoResumido.valorTotal - misto.valorOutro) * 100) / 100)} via Pix
                </span>
              </p>
              <div className="flex w-full gap-3">
                <Button type="button" variant="outline" size="lg" className="flex-1" onClick={() => setEtapa("misto")}>
                  Não
                </Button>
                <Button type="button" size="lg" className="flex-1" onClick={confirmarMisto}>
                  Sim
                </Button>
              </div>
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
              <p className="font-display text-2xl font-bold">
                PAGO ✓ {carrinhoSelecionado && <>{carrinhoSelecionado.nome} · </>}
                {pedidoResumido.label} min
              </p>
            </div>
          )}

          {etapa === "cartao" && pedidoResumido && (
            <div className="flex flex-col items-center gap-4 text-center">
              {cartaoStatus === "enviando" && (
                <div className="flex flex-col items-center gap-3 py-10">
                  <CreditCard className="size-12 animate-pulse text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Enviando pra maquininha...</p>
                </div>
              )}

              {cartaoStatus === "aguardando" && (
                <>
                  <p className="text-sm text-muted-foreground">
                    {carrinhoSelecionado && <>{carrinhoSelecionado.nome} · </>}
                    {pedidoResumido.label} min
                  </p>
                  <CreditCard className="size-12 animate-pulse text-primary" />
                  <p className="font-display text-xl font-bold">Passe o cartão na maquininha</p>
                  <p className="font-display text-2xl font-bold text-foreground">{formatCurrency(pedidoResumido.valorTotal)}</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 text-muted-foreground"
                    onClick={verificarCartaoAgora}
                    disabled={verificando}
                  >
                    <RefreshCw className={`size-3.5 ${verificando ? "animate-spin" : ""}`} />
                    Verificar pagamento
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={cancelarCobrancaCartao}
                    disabled={cancelandoCartao}
                  >
                    <X className="size-3.5" />
                    {cancelandoCartao ? "Cancelando..." : "Cancelar cobrança"}
                  </Button>
                </>
              )}

              {cartaoStatus === "liberado" && (
                <div className="flex flex-col items-center gap-3 py-10 text-success">
                  <CheckCircle2 className="size-16" />
                  <p className="font-display text-2xl font-bold">
                    PAGO ✓ {carrinhoSelecionado && <>{carrinhoSelecionado.nome} · </>}
                    {pedidoResumido.label} min
                  </p>
                </div>
              )}

              {cartaoStatus === "recusado" && (
                <div className="flex flex-col items-center gap-4 py-10">
                  <XCircle className="size-12 text-destructive" />
                  <p className="text-muted-foreground">Recusado na maquininha.</p>
                  <Button type="button" onClick={() => pedido && gerarCartao(pedido)}>
                    Tentar novamente
                  </Button>
                  <button type="button" onClick={reiniciar} className="text-sm text-muted-foreground hover:text-foreground">
                    Cancelar
                  </button>
                </div>
              )}

              {cartaoStatus === "cancelado" && (
                <div className="flex flex-col items-center gap-4 py-10">
                  <p className="text-muted-foreground">Cobrança cancelada.</p>
                  <Button type="button" onClick={() => pedido && gerarCartao(pedido)}>
                    Nova cobrança
                  </Button>
                  <button type="button" onClick={reiniciar} className="text-sm text-muted-foreground hover:text-foreground">
                    Voltar
                  </button>
                </div>
              )}

              {cartaoStatus === "erro" && (
                <div className="flex flex-col items-center gap-4 py-10">
                  <Button type="button" onClick={() => pedido && gerarCartao(pedido)}>
                    Tentar novamente
                  </Button>
                  <button type="button" onClick={reiniciar} className="text-sm text-muted-foreground hover:text-foreground">
                    Cancelar
                  </button>
                </div>
              )}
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
                    <span className="font-display font-bold text-foreground">
                      {formatCurrency(misto ? pedidoResumido.valorTotal - misto.valorOutro : pedidoResumido.valorTotal)}
                    </span>
                    {misto && <> via Pix</>}
                  </p>
                  {misto && (
                    <p className="text-xs text-muted-foreground">
                      + {formatCurrency(misto.valorOutro)} já recebido em {FORMA_LABEL[misto.formaOutro]}
                    </p>
                  )}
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
                  <p className="font-display text-2xl font-bold">
                    LIBERADO ✓ {carrinhoSelecionado && <>{carrinhoSelecionado.nome} · </>}
                    {pedidoResumido.label} min
                  </p>
                  {misto && (
                    <p className="text-sm font-medium opacity-80">
                      {formatCurrency(pedidoResumido.valorTotal - misto.valorOutro)} Pix + {formatCurrency(misto.valorOutro)}{" "}
                      {FORMA_LABEL[misto.formaOutro]}
                    </p>
                  )}
                </div>
              )}

              {pixStatus === "expirado" && (
                <div className="flex flex-col items-center gap-4 py-10">
                  <p className="text-muted-foreground">O QR Code expirou sem pagamento.</p>
                  <Button type="button" onClick={() => pedido && gerarPix(pedido, misto ?? undefined)}>
                    Gerar novo QR Code
                  </Button>
                  <button type="button" onClick={reiniciar} className="text-sm text-muted-foreground hover:text-foreground">
                    Cancelar
                  </button>
                </div>
              )}

              {pixStatus === "erro" && (
                <div className="flex flex-col items-center gap-4 py-10">
                  <Button type="button" onClick={() => pedido && gerarPix(pedido, misto ?? undefined)}>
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
