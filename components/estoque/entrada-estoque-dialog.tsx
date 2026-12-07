"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, FileUp, PackagePlus, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumericInput } from "@/components/ui/numeric-input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency, formatDate } from "@/lib/utils";
import { createEntradaEstoque, type EntradaEstoqueParcelaInput } from "@/lib/actions";
import { parseNfeXml, type NfeItemExtraido } from "@/lib/nfe-xml";
import { LojaDialog } from "@/components/estoque/loja-dialog";
import type { LojaParceira, Peca } from "@/types";

interface ItemLinha {
  key: string;
  pecaId: string | null;
  nomeExibicao: string;
  novaPeca?: { nome: string; codigo: string | null; categoria: string | null };
  quantidade: number;
  valorUnitario: number;
}

// Item lido do XML, ainda não confirmado — fica em espera até o usuário
// revisar (e opcionalmente vincular a uma peça já cadastrada) e confirmar.
interface ItemRevisao {
  key: string;
  codigo: string | null;
  descricao: string;
  quantidade: number;
  valorUnitario: number;
}

function encontrarPecaCorrespondente(pecas: Peca[], codigo: string | null, descricao: string): Peca | null {
  return (
    (codigo && pecas.find((p) => p.codigo?.toUpperCase() === codigo)) ||
    pecas.find((p) => p.nome.toUpperCase() === descricao) ||
    null
  );
}

function hoje() {
  return new Date().toISOString().slice(0, 10);
}

function addDias(dataISO: string, dias: number): string {
  const [ano, mes, dia] = dataISO.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

// 1ª parcela vence 30 dias após a NF, 2ª 60 dias, 3ª 90 dias, e assim sucessivamente.
function gerarParcelas(dataNf: string, valorTotal: number, quantidade: number): EntradaEstoqueParcelaInput[] {
  if (!dataNf || quantidade < 1) return [];
  const base = Math.floor((valorTotal / quantidade) * 100) / 100;
  const parcelas = Array.from({ length: quantidade }, (_, i) => ({
    vencimento: addDias(dataNf, (i + 1) * 30),
    valor: base,
  }));
  const resto = Math.round((valorTotal - base * quantidade) * 100) / 100;
  if (parcelas.length > 0) parcelas[parcelas.length - 1].valor = Math.round((base + resto) * 100) / 100;
  return parcelas;
}

// Card de um item importado do XML, aguardando revisão: mostra o que foi
// lido, sugere uma peça já cadastrada quando encontra por código/nome
// (editável) e só entra na entrada de verdade quando o usuário confirma.
function ItemRevisaoXmlCard({
  item,
  pecas,
  onConfirmar,
  onDescartar,
}: {
  item: ItemRevisao;
  pecas: Peca[];
  onConfirmar: (linha: ItemLinha) => void;
  onDescartar: () => void;
}) {
  const sugestao = useMemo(
    () => encontrarPecaCorrespondente(pecas, item.codigo, item.descricao),
    [pecas, item.codigo, item.descricao]
  );
  const [pecaSelecionada, setPecaSelecionada] = useState<Peca | null>(sugestao);
  const [buscaQuery, setBuscaQuery] = useState("");
  const [nome, setNome] = useState(item.descricao);
  const [codigo, setCodigo] = useState(item.codigo ?? "");
  const [categoria, setCategoria] = useState("");
  const [quantidade, setQuantidade] = useState(item.quantidade);
  const [valorUnitario, setValorUnitario] = useState(item.valorUnitario);

  const resultados = useMemo(() => {
    if (!buscaQuery.trim()) return [];
    const q = buscaQuery.trim().toLowerCase();
    return pecas.filter((p) => p.nome.toLowerCase().includes(q) || p.codigo?.toLowerCase().includes(q)).slice(0, 6);
  }, [pecas, buscaQuery]);

  function confirmar() {
    if (pecaSelecionada) {
      onConfirmar({
        key: `xml-${pecaSelecionada.id}-${item.key}`,
        pecaId: pecaSelecionada.id,
        nomeExibicao: pecaSelecionada.nome,
        quantidade,
        valorUnitario,
      });
      return;
    }
    if (!nome.trim()) {
      toast.error("Informe o nome da peça ou vincule a uma peça já cadastrada");
      return;
    }
    onConfirmar({
      key: `xml-nova-${item.key}`,
      pecaId: null,
      nomeExibicao: nome.trim().toUpperCase(),
      novaPeca: {
        nome: nome.trim().toUpperCase(),
        codigo: codigo.trim() ? codigo.trim().toUpperCase() : null,
        categoria: categoria.trim() ? categoria.trim().toUpperCase() : null,
      },
      quantidade,
      valorUnitario,
    });
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-dashed border-primary/40 bg-primary/[0.03] p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 flex-1 whitespace-normal break-words text-sm font-medium text-foreground">
          {item.descricao}
          {item.codigo && <span className="ml-1.5 font-mono text-xs text-muted-foreground">({item.codigo})</span>}
        </p>
        <button
          type="button"
          onClick={onDescartar}
          className="shrink-0 text-muted-foreground hover:text-destructive"
          aria-label="Descartar item"
          title="Descartar item (não adiciona à entrada)"
        >
          <X className="size-4" />
        </button>
      </div>

      {pecaSelecionada ? (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-success/10 px-2.5 py-1.5">
          <p className="min-w-0 flex-1 truncate text-xs font-medium text-success">Vinculado a: {pecaSelecionada.nome}</p>
          <button
            type="button"
            onClick={() => setPecaSelecionada(null)}
            className="shrink-0 text-xs font-medium text-primary hover:underline"
          >
            Trocar
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-9 pl-9"
            placeholder="Vincular a uma peça já cadastrada (opcional)..."
            value={buscaQuery}
            onChange={(e) => setBuscaQuery(e.target.value)}
            autoComplete="off"
          />
          {resultados.length > 0 && (
            <div className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl border border-border bg-card shadow-lg">
              {resultados.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPecaSelecionada(p);
                    setBuscaQuery("");
                  }}
                  className="flex w-full items-center justify-between px-3.5 py-2 text-left text-sm hover:bg-secondary"
                >
                  <span className="font-medium text-foreground">{p.nome}</span>
                  <span className="text-xs text-muted-foreground">{formatCurrency(p.preco_custo)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!pecaSelecionada && (
        <div className="grid grid-cols-2 gap-2">
          <Input
            placeholder="Nome da peça"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className="col-span-2 uppercase"
          />
          <Input placeholder="Código (opcional)" value={codigo} onChange={(e) => setCodigo(e.target.value)} className="uppercase" />
          <Input
            placeholder="Categoria (opcional)"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            className="uppercase"
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="mb-1 block text-xs">Quantidade</Label>
          <NumericInput decimal={false} value={quantidade} onValueChange={setQuantidade} className="h-9" />
        </div>
        <div>
          <Label className="mb-1 block text-xs">Custo unitário (R$)</Label>
          <NumericInput value={valorUnitario} onValueChange={setValorUnitario} className="h-9" />
        </div>
      </div>

      <Button type="button" size="sm" onClick={confirmar}>
        <Check className="size-3.5" />
        Confirmar item
      </Button>
    </div>
  );
}

const estadoInicial = {
  lojaId: "",
  numeroNf: "",
  dataNf: hoje(),
  dataChegada: "",
  observacoes: "",
};

export function EntradaEstoqueDialog({ lojas, pecas }: { lojas: LojaParceira[]; pecas: Peca[] }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const xmlInputRef = useRef<HTMLInputElement>(null);
  const [lojaDialogOpen, setLojaDialogOpen] = useState(false);

  const [lojaId, setLojaId] = useState(estadoInicial.lojaId);
  const [numeroNf, setNumeroNf] = useState(estadoInicial.numeroNf);
  const [dataNf, setDataNf] = useState(estadoInicial.dataNf);
  const [dataChegada, setDataChegada] = useState(estadoInicial.dataChegada);
  const [observacoes, setObservacoes] = useState(estadoInicial.observacoes);

  const [itens, setItens] = useState<ItemLinha[]>([]);
  const [itensRevisao, setItensRevisao] = useState<ItemRevisao[]>([]);
  const [pecaQuery, setPecaQuery] = useState("");
  const [novaPecaMode, setNovaPecaMode] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [novoCodigo, setNovoCodigo] = useState("");
  const [novaCategoria, setNovaCategoria] = useState("");
  const [novaQtd, setNovaQtd] = useState(1);
  const [novoValor, setNovoValor] = useState(0);

  const [valorTotal, setValorTotal] = useState(0);
  const [numParcelas, setNumParcelas] = useState(1);
  const [parcelas, setParcelas] = useState<EntradaEstoqueParcelaInput[]>([{ vencimento: hoje(), valor: 0 }]);

  const lojaNome = useMemo(() => lojas.find((l) => l.id === lojaId)?.nome ?? null, [lojas, lojaId]);
  const subtotalItens = itens.reduce((acc, i) => acc + i.quantidade * i.valorUnitario, 0);

  const pecaResultados = useMemo(() => {
    if (!pecaQuery.trim()) return [];
    const q = pecaQuery.trim().toLowerCase();
    return pecas.filter((p) => p.nome.toLowerCase().includes(q) || p.codigo?.toLowerCase().includes(q)).slice(0, 8);
  }, [pecas, pecaQuery]);

  function resetForm() {
    setLojaId(estadoInicial.lojaId);
    setNumeroNf(estadoInicial.numeroNf);
    setDataNf(estadoInicial.dataNf);
    setDataChegada(estadoInicial.dataChegada);
    setObservacoes(estadoInicial.observacoes);
    setItens([]);
    setItensRevisao([]);
    setPecaQuery("");
    setNovaPecaMode(false);
    setNovoNome("");
    setNovoCodigo("");
    setNovaCategoria("");
    setNovaQtd(1);
    setNovoValor(0);
    setValorTotal(0);
    setNumParcelas(1);
    setParcelas([{ vencimento: hoje(), valor: 0 }]);
  }

  function handleDataNf(v: string) {
    setDataNf(v);
    setParcelas(gerarParcelas(v, valorTotal, numParcelas));
  }

  function handleValorTotal(v: number) {
    setValorTotal(v);
    setParcelas(gerarParcelas(dataNf, v, numParcelas));
  }

  function handleNumParcelas(v: number) {
    const n = Math.max(1, Math.round(v) || 1);
    setNumParcelas(n);
    setParcelas(gerarParcelas(dataNf, valorTotal, n));
  }

  function usarSubtotalItens() {
    handleValorTotal(subtotalItens);
  }

  // Não adiciona direto na entrada — fica em espera até o usuário revisar
  // cada item (nome do XML costuma vir ilegível/concatenado com referências
  // do fornecedor) e confirmar, um por um.
  function importarItensXml(itensXml: NfeItemExtraido[]) {
    const novosPendentes: ItemRevisao[] = itensXml.map((item, idx) => ({
      key: `xml-${idx}-${Date.now()}`,
      codigo: item.codigo,
      descricao: item.descricao,
      quantidade: item.quantidade,
      valorUnitario: item.valorUnitario,
    }));
    setItensRevisao((prev) => [...prev, ...novosPendentes]);
  }

  async function handleXmlSelecionado(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const texto = await file.text();
      const nfe = parseNfeXml(texto);

      if (!nfe || nfe.itens.length === 0) {
        toast.error("Não foi possível ler os itens desse XML. Verifique se é o arquivo de NF-e correto.");
        return;
      }

      const novaDataNf = nfe.dataNf ?? dataNf;
      const novoValorTotal = nfe.valorTotal ?? valorTotal;
      setDataNf(novaDataNf);
      setValorTotal(novoValorTotal);
      setParcelas(gerarParcelas(novaDataNf, novoValorTotal, numParcelas));
      if (nfe.numeroNf) setNumeroNf(nfe.numeroNf);

      if (nfe.fornecedorCnpj) {
        const lojaEncontrada = lojas.find((l) => l.cnpj?.replace(/\D/g, "") === nfe.fornecedorCnpj);
        if (lojaEncontrada) setLojaId(lojaEncontrada.id);
      }

      importarItensXml(nfe.itens);
      toast.success(
        `${nfe.itens.length} ${nfe.itens.length === 1 ? "item importado" : "itens importados"} do XML. Revise antes de confirmar.`
      );
    } catch {
      toast.error("Erro ao ler o arquivo XML.");
    }
  }

  function addItemExistente(peca: Peca) {
    setItens((prev) => {
      const idx = prev.findIndex((i) => i.pecaId === peca.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantidade: copy[idx].quantidade + 1 };
        return copy;
      }
      return [
        ...prev,
        { key: peca.id, pecaId: peca.id, nomeExibicao: peca.nome, quantidade: 1, valorUnitario: peca.preco_custo },
      ];
    });
    setPecaQuery("");
  }

  function addNovaPeca() {
    if (!novoNome.trim()) {
      toast.error("Informe o nome da nova peça");
      return;
    }
    setItens((prev) => [
      ...prev,
      {
        key: `nova-${Date.now()}`,
        pecaId: null,
        nomeExibicao: novoNome.toUpperCase(),
        novaPeca: {
          nome: novoNome.toUpperCase(),
          codigo: novoCodigo.trim() ? novoCodigo.toUpperCase() : null,
          categoria: novaCategoria.trim() ? novaCategoria.toUpperCase() : null,
        },
        quantidade: novaQtd,
        valorUnitario: novoValor,
      },
    ]);
    setNovoNome("");
    setNovoCodigo("");
    setNovaCategoria("");
    setNovaQtd(1);
    setNovoValor(0);
    setNovaPecaMode(false);
  }

  function updateItemQtd(key: string, quantidade: number) {
    setItens((prev) => prev.map((i) => (i.key === key ? { ...i, quantidade: Math.max(1, quantidade) } : i)));
  }

  function updateItemValor(key: string, valorUnitario: number) {
    setItens((prev) => prev.map((i) => (i.key === key ? { ...i, valorUnitario } : i)));
  }

  function removeItem(key: string) {
    setItens((prev) => prev.filter((i) => i.key !== key));
  }

  function updateParcela(idx: number, patch: Partial<EntradaEstoqueParcelaInput>) {
    setParcelas((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  }

  function handleSubmit() {
    if (!dataNf) {
      toast.error("Informe a data da NF");
      return;
    }
    if (itens.length === 0) {
      toast.error("Adicione ao menos um item recebido");
      return;
    }
    startTransition(async () => {
      try {
        await createEntradaEstoque({
          lojaId: lojaId || null,
          lojaNome,
          numeroNf: numeroNf.trim() ? numeroNf.trim().toUpperCase() : null,
          dataNf,
          dataChegada: dataChegada || null,
          valorTotal,
          observacoes: observacoes.trim() ? observacoes.trim().toUpperCase() : null,
          itens: itens.map((i) => ({
            peca_id: i.pecaId,
            novaPeca: i.novaPeca,
            quantidade: i.quantidade,
            valor_unitario: i.valorUnitario,
          })),
          parcelas,
        });
        toast.success("Entrada de estoque registrada");
        setOpen(false);
        resetForm();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao registrar entrada");
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetForm();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary">
          <PackagePlus className="size-4" />
          Entrada de Mercadoria
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Entrada de mercadoria (NF)</DialogTitle>
        </DialogHeader>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-input bg-secondary/50 p-3">
            <div>
              <p className="text-sm font-medium text-foreground">Importar XML da NF-e</p>
              <p className="text-xs text-muted-foreground">Preenche loja, número, data, valor e itens automaticamente.</p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => xmlInputRef.current?.click()}>
              <FileUp className="size-4" />
              Anexar XML
            </Button>
            <input
              ref={xmlInputRef}
              type="file"
              accept=".xml,text/xml,application/xml"
              onChange={handleXmlSelecionado}
              className="hidden"
            />
          </div>

          {itensRevisao.length > 0 && (
            <div className="rounded-xl border border-primary/30 bg-primary/[0.02] p-3">
              <p className="text-sm font-semibold text-foreground">Itens da NF para revisar</p>
              <p className="mb-2 text-xs text-muted-foreground">
                Confira cada item lido do XML, vincule a uma peça já cadastrada se já existir no estoque e confirme pra
                adicionar à entrada.
              </p>
              <div className="flex flex-col gap-2">
                {itensRevisao.map((item) => (
                  <ItemRevisaoXmlCard
                    key={item.key}
                    item={item}
                    pecas={pecas}
                    onConfirmar={(linha) => {
                      setItens((prev) => [...prev, linha]);
                      setItensRevisao((prev) => prev.filter((i) => i.key !== item.key));
                    }}
                    onDescartar={() => setItensRevisao((prev) => prev.filter((i) => i.key !== item.key))}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="mb-1.5 block">Loja parceira</Label>
              <Select value={lojaId} onValueChange={setLojaId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {lojas.map((loja) => (
                    <SelectItem key={loja.id} value={loja.id}>
                      {loja.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button
                type="button"
                onClick={() => setLojaDialogOpen(true)}
                className="mt-1.5 flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <Plus className="size-3.5" />
                Cadastrar nova loja parceira
              </button>
              <LojaDialog
                hideTrigger
                open={lojaDialogOpen}
                onOpenChange={setLojaDialogOpen}
                onCreated={(id) => setLojaId(id)}
              />
            </div>
            <div>
              <Label htmlFor="numero_nf" className="mb-1.5 block">
                Número da NF
              </Label>
              <Input
                id="numero_nf"
                value={numeroNf}
                onChange={(e) => setNumeroNf(e.target.value)}
                placeholder="Ex: 12345"
                className="uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="data_nf" className="mb-1.5 block">
                Data da NF
              </Label>
              <Input id="data_nf" type="date" value={dataNf} onChange={(e) => handleDataNf(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="data_chegada" className="mb-1.5 block">
                Data de chegada (opcional)
              </Label>
              <Input id="data_chegada" type="date" value={dataChegada} onChange={(e) => setDataChegada(e.target.value)} />
            </div>
          </div>

          <div className="rounded-xl border border-border p-3">
            <p className="mb-2 text-sm font-semibold text-foreground">Itens recebidos</p>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Buscar peça existente por nome ou código..."
                value={pecaQuery}
                onChange={(e) => setPecaQuery(e.target.value)}
                autoComplete="off"
              />
              {pecaResultados.length > 0 && (
                <div className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl border border-border bg-card shadow-lg">
                  {pecaResultados.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addItemExistente(p)}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm hover:bg-secondary"
                    >
                      <span className="font-medium text-foreground">{p.nome}</span>
                      <span className="text-xs text-muted-foreground">{formatCurrency(p.preco_custo)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!novaPecaMode ? (
              <button
                type="button"
                onClick={() => setNovaPecaMode(true)}
                className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <Plus className="size-3.5" />
                Cadastrar peça nova nesta entrada
              </button>
            ) : (
              <div className="mt-3 flex flex-col gap-2.5 rounded-lg bg-secondary p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">Nova peça</p>
                  <button type="button" onClick={() => setNovaPecaMode(false)} className="text-muted-foreground hover:text-foreground">
                    <X className="size-4" />
                  </button>
                </div>
                <Input
                  placeholder="Nome da peça"
                  value={novoNome}
                  onChange={(e) => setNovoNome(e.target.value)}
                  className="uppercase"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Código (opcional)"
                    value={novoCodigo}
                    onChange={(e) => setNovoCodigo(e.target.value)}
                    className="uppercase"
                  />
                  <Input
                    placeholder="Categoria (opcional)"
                    value={novaCategoria}
                    onChange={(e) => setNovaCategoria(e.target.value)}
                    className="uppercase"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="mb-1 block text-xs">Quantidade</Label>
                    <NumericInput decimal={false} value={novaQtd} onValueChange={setNovaQtd} />
                  </div>
                  <div>
                    <Label className="mb-1 block text-xs">Custo unitário (R$)</Label>
                    <NumericInput value={novoValor} onValueChange={setNovoValor} />
                  </div>
                </div>
                <Button type="button" size="sm" onClick={addNovaPeca}>
                  <Plus className="size-3.5" />
                  Adicionar item
                </Button>
              </div>
            )}

            <div className="mt-3 flex flex-col gap-2">
              {itens.length === 0 && <p className="text-sm text-muted-foreground">Nenhum item adicionado ainda.</p>}
              {itens.map((item) => (
                <div
                  key={item.key}
                  className="flex flex-col gap-2 rounded-lg border border-border p-2.5 sm:flex-row sm:items-center"
                >
                  {/* No mobile, nome + subtotal + remover ficam numa linha própria —
                      junto com os dois campos numéricos não cabe sem cortar o nome. */}
                  <div className="flex items-center gap-2 sm:hidden">
                    <p className="min-w-0 flex-1 whitespace-normal break-words text-sm font-medium text-foreground">
                      {item.nomeExibicao}
                    </p>
                    <p className="w-20 shrink-0 text-right text-sm font-semibold text-foreground">
                      {formatCurrency(item.quantidade * item.valorUnitario)}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      className="-m-2 p-2 text-muted-foreground hover:text-destructive"
                      aria-label="Remover item"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 sm:flex-1">
                    <p className="hidden min-w-0 flex-1 whitespace-normal break-words text-sm font-medium text-foreground sm:block">
                      {item.nomeExibicao}
                    </p>
                    <NumericInput
                      decimal={false}
                      value={item.quantidade}
                      onValueChange={(v) => updateItemQtd(item.key, v)}
                      className="h-9 w-16 text-right"
                    />
                    <NumericInput
                      value={item.valorUnitario}
                      onValueChange={(v) => updateItemValor(item.key, v)}
                      className="h-9 w-24 text-right"
                    />
                    <p className="hidden w-24 shrink-0 text-right text-sm font-semibold text-foreground sm:block">
                      {formatCurrency(item.quantidade * item.valorUnitario)}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      className="-m-2 hidden p-2 text-muted-foreground hover:text-destructive sm:block"
                      aria-label="Remover item"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {itens.length > 0 && (
              <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
                <p className="text-xs font-medium text-muted-foreground">Subtotal dos itens</p>
                <p className="text-sm font-semibold text-foreground">{formatCurrency(subtotalItens)}</p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border p-3">
            <p className="mb-2 text-sm font-semibold text-foreground">Boletos da NF</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="valor_total" className="mb-1.5 block">
                  Valor total da NF (R$)
                </Label>
                <NumericInput id="valor_total" value={valorTotal} onValueChange={handleValorTotal} />
                {subtotalItens > 0 && Math.abs(subtotalItens - valorTotal) > 0.01 && (
                  <button
                    type="button"
                    onClick={usarSubtotalItens}
                    className="mt-1 text-xs font-medium text-primary hover:underline"
                  >
                    Usar subtotal dos itens ({formatCurrency(subtotalItens)})
                  </button>
                )}
              </div>
              <div>
                <Label htmlFor="parcelas" className="mb-1.5 block">
                  Quantidade de parcelas
                </Label>
                <NumericInput id="parcelas" decimal={false} value={numParcelas} onValueChange={handleNumParcelas} />
              </div>
            </div>

            {valorTotal > 0 && (
              <div className="mt-3 flex flex-col gap-2">
                {parcelas.map((parcela, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-6 shrink-0 text-xs font-medium text-muted-foreground">{idx + 1}ª</span>
                    <Input
                      type="date"
                      value={parcela.vencimento}
                      onChange={(e) => updateParcela(idx, { vencimento: e.target.value })}
                      className="h-9"
                    />
                    <NumericInput
                      value={parcela.valor}
                      onValueChange={(v) => updateParcela(idx, { valor: v })}
                      className="h-9"
                    />
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">
                  Vencimentos sugeridos a cada 30 dias a partir de {formatDate(dataNf)} (30, 60, 90...). Você pode
                  ajustar datas e valores de cada parcela individualmente.
                </p>
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="observacoes" className="mb-1.5 block">
              Observações (opcional)
            </Label>
            <Input id="observacoes" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} className="uppercase" />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" onClick={handleSubmit} disabled={isPending}>
            {isPending ? "Salvando..." : "Registrar entrada"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
