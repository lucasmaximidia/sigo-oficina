"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { BatteryCharging } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { NumericInput } from "@/components/ui/numeric-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { salvarConfigCarga } from "@/lib/locacao-dispositivos-actions";
import type { LocacaoCargaTela, LocacaoTipoBateria } from "@/types";

const TELA_LABEL: Record<LocacaoCargaTela, string> = {
  barras: "Só tracinhos",
  tensao: "Tracinhos + tensão (b284 = 28,4V)",
  porcentagem: "Tracinhos + porcentagem (aproximada)",
  tempo: "Tracinhos + tempo carregando",
};

// "Cheia" sugerida por tipo de bateria — a trava fica igual (1,5V / 20s) nos três.
const CHEIA_SUGERIDA: Record<LocacaoTipoBateria, string> = {
  litio: "29,2",
  lifepo4: "28,8",
  chumbo: "0,0",
};

function sanitizeDecimal(raw: string) {
  const limpo = raw.replace(/[^0-9,.]/g, "").replace(".", ",");
  const [inteiro, ...resto] = limpo.split(",");
  return resto.length > 0 ? `${inteiro},${resto.join("").slice(0, 1)}` : inteiro;
}

function formatarVolts(v: number) {
  return v.toFixed(1).replace(".", ",");
}

export function CargaCarrinhoDialog({
  dispositivoId,
  numeroCarrinho,
  tipoBateriaAtual,
  habilitadaAtual,
  telaAtual,
  quedaVAtual,
  quedaSAtual,
  retomarAtual,
  cheiaVAtual,
}: {
  dispositivoId: string;
  numeroCarrinho: number;
  tipoBateriaAtual: LocacaoTipoBateria;
  habilitadaAtual: boolean;
  telaAtual: LocacaoCargaTela;
  quedaVAtual: number;
  quedaSAtual: number;
  retomarAtual: boolean;
  cheiaVAtual: number;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [habilitada, setHabilitada] = useState(habilitadaAtual);
  const [tela, setTela] = useState<LocacaoCargaTela>(telaAtual);
  const [quedaVText, setQuedaVText] = useState(formatarVolts(quedaVAtual));
  const [quedaS, setQuedaS] = useState(quedaSAtual);
  const [retomar, setRetomar] = useState(retomarAtual);
  const [cheiaVText, setCheiaVText] = useState(formatarVolts(cheiaVAtual));

  function resetar(aoAbrir: boolean) {
    setOpen(aoAbrir);
    if (aoAbrir) {
      setHabilitada(habilitadaAtual);
      setTela(telaAtual);
      setQuedaVText(formatarVolts(quedaVAtual));
      setQuedaS(quedaSAtual);
      setRetomar(retomarAtual);
      setCheiaVText(formatarVolts(cheiaVAtual));
    }
  }

  function usarValoresSugeridos() {
    setQuedaVText("1,5");
    setQuedaS(20);
    setCheiaVText(CHEIA_SUGERIDA[tipoBateriaAtual]);
  }

  function salvar(formData: FormData) {
    startTransition(async () => {
      try {
        await salvarConfigCarga(dispositivoId, formData);
        toast.success("Configuração da carga salva");
        setOpen(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Erro ao salvar configuração da carga");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={resetar}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <BatteryCharging className="size-3.5" />
          Cartão CARGA
        </button>
      </DialogTrigger>
      <DialogContent className="locacao-theme">
        <DialogHeader>
          <DialogTitle>Cartão CARGA — carrinho #{numeroCarrinho}</DialogTitle>
          <DialogDescription>
            Com o carrinho parado, liga o relé só pra carregar a bateria. Não conta como aluguel.
          </DialogDescription>
        </DialogHeader>
        <form action={salvar} className="flex flex-col gap-4">
          <input type="hidden" name="carga_habilitada" value={String(habilitada)} />
          <input type="hidden" name="carga_tela" value={tela} />
          <input type="hidden" name="carga_retomar" value={String(retomar)} />

          <div className="flex items-center gap-2.5">
            <Switch id="carga_habilitada" checked={habilitada} onCheckedChange={setHabilitada} />
            <Label htmlFor="carga_habilitada" className="text-sm text-muted-foreground">
              Cartão CARGA liberado
            </Label>
          </div>
          {!habilitada && (
            <p className="-mt-2 text-xs text-muted-foreground">Desligado: o cartão CARGA não funciona neste carrinho.</p>
          )}

          <div>
            <Label htmlFor="carga_tela_select" className="mb-1.5 block">
              Tela durante a carga
            </Label>
            <Select value={tela} onValueChange={(v) => setTela(v as LocacaoCargaTela)}>
              <SelectTrigger id="carga_tela_select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="locacao-theme">
                {Object.entries(TELA_LABEL).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="carga_queda_v" className="mb-1.5 block">
                Trava: queda de tensão (V)
              </Label>
              <Input
                id="carga_queda_v"
                name="carga_queda_v"
                inputMode="decimal"
                value={quedaVText}
                onChange={(e) => setQuedaVText(sanitizeDecimal(e.target.value))}
              />
              <p className="mt-1 text-xs text-muted-foreground">0 desliga a trava. Padrão 1,5V</p>
            </div>
            <div>
              <Label htmlFor="carga_queda_s" className="mb-1.5 block">
                Trava: tempo (s)
              </Label>
              <NumericInput id="carga_queda_s" name="carga_queda_s" decimal={false} value={quedaS} onValueChange={setQuedaS} />
              <p className="mt-1 text-xs text-muted-foreground">Padrão 20 s</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Switch id="carga_retomar" checked={retomar} onCheckedChange={setRetomar} />
            <Label htmlFor="carga_retomar" className="text-sm text-muted-foreground">
              Continuar a carga após queda de energia
            </Label>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">Padrão: ligado</p>

          <div>
            <Label htmlFor="carga_cheia_v" className="mb-1.5 block">
              Mostrar &quot;CHEIA&quot; a partir de (V)
            </Label>
            <Input
              id="carga_cheia_v"
              name="carga_cheia_v"
              inputMode="decimal"
              value={cheiaVText}
              onChange={(e) => setCheiaVText(sanitizeDecimal(e.target.value))}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              0 = não mostra. Só aviso — quem termina a carga é o carregador.
            </p>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={usarValoresSugeridos} className="self-start">
            Valores sugeridos ({tipoBateriaAtual})
          </Button>

          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
