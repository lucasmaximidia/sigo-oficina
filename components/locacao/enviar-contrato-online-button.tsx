"use client";

import { useState } from "react";
import { Send, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { gerarCodigoConfirmacaoContrato } from "@/lib/locacao-actions";

export function EnviarContratoOnlineButton({
  aluguelId,
  clienteNome,
  clienteTelefone,
}: {
  aluguelId: string;
  clienteNome: string;
  clienteTelefone: string | null;
}) {
  const [enviando, setEnviando] = useState(false);

  function link() {
    return `${window.location.origin}/locacao/contrato/${aluguelId}`;
  }

  // Mesma lógica de components/locacao/alugar-dialog.tsx — gera o código de
  // confirmação e já embute na mensagem de WhatsApp, pra esse botão (usado
  // na lista de aluguéis, fora do fluxo de criação) exigir o mesmo código no
  // aceite online.
  async function enviarWhatsapp() {
    const janela = window.open("", "_blank");
    setEnviando(true);
    try {
      const codigo = await gerarCodigoConfirmacaoContrato(aluguelId);
      const telefone = clienteTelefone?.replace(/\D/g, "");
      const mensagem = encodeURIComponent(
        `Olá ${clienteNome}!\nAqui está o contrato da sua locação na VoltCity.\n\nSeu código de confirmação é *${codigo}* — você vai precisar informar esse código pra aceitar o contrato.\n\nAntes de aceitar, lembre das regras principais:\n• Dano ao equipamento (fora desgaste natural) é de sua responsabilidade — o conserto é cobrado à parte.\n• Não é permitido emprestar, sublocar ou repassar o equipamento a terceiros.\n• Atraso na devolução gera diária adicional, multa e juros.\n\nDá uma lida no contrato completo e, se concordar, clique em "Aceitar contrato", preencha seu nome, telefone e o código acima para confirmar.\n\n${link()}`
      );
      const url = telefone ? `https://wa.me/55${telefone}?text=${mensagem}` : `https://wa.me/?text=${mensagem}`;
      if (janela) janela.location.href = url;
      else window.open(url, "_blank");
    } catch (error) {
      janela?.close();
      toast.error(error instanceof Error ? error.message : "Erro ao gerar código de confirmação");
    } finally {
      setEnviando(false);
    }
  }

  // Abrir o WhatsApp direto (window.open) às vezes não funciona — bloqueio de
  // pop-up, app do WhatsApp ausente, navegador desatualizado — sem nenhum
  // aviso de erro visível. Botão próprio pra só copiar o link dá uma saída
  // manual: a oficina cola onde quiser (WhatsApp, SMS, outro app) em vez de
  // ficar dependente de um só caminho que pode falhar silenciosamente.
  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(link());
      toast.success("Link copiado");
    } catch {
      toast.error("Não foi possível copiar o link");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        disabled={enviando}
        onClick={enviarWhatsapp}
        title="Enviar link do contrato por WhatsApp"
      >
        <Send className="size-4" />
      </Button>
      <Button type="button" variant="outline" size="icon" onClick={copiarLink} title="Copiar link do contrato">
        <Copy className="size-4" />
      </Button>
    </>
  );
}
