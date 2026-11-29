"use client";

import { useState, useTransition } from "react";
import { PlugZap, CheckCircle2, XCircle } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { testarConexaoPix } from "@/lib/kids-actions";
import type { ContaMercadoPago } from "@/lib/pagamentos/mercado-pago";

type Resultado = { ok: true; conta: ContaMercadoPago } | { ok: false; erro: string };

export function PixConexao() {
  const [isPending, startTransition] = useTransition();
  const [resultado, setResultado] = useState<Resultado | null>(null);

  function testar() {
    startTransition(async () => {
      try {
        const conta = await testarConexaoPix();
        setResultado({ ok: true, conta });
      } catch (error) {
        setResultado({ ok: false, erro: error instanceof Error ? error.message : "Erro ao testar conexão" });
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Conexão com o Mercado Pago</CardTitle>
        <CardDescription>
          Confere se o MP_ACCESS_TOKEN está configurado e de qual conta é — não cria nenhuma cobrança.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-0">
        <Button type="button" onClick={testar} disabled={isPending} className="w-fit">
          <PlugZap className="size-4" />
          {isPending ? "Testando..." : "Testar conexão"}
        </Button>

        {resultado?.ok && (
          <div className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-foreground">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
            <div>
              <p className="font-medium">Conectado</p>
              <p className="text-muted-foreground">
                Conta: {resultado.conta.nickname ?? "(sem apelido)"} · {resultado.conta.email ?? "(sem e-mail)"} ·{" "}
                {resultado.conta.siteId ?? "?"} · id {resultado.conta.id}
              </p>
            </div>
          </div>
        )}

        {resultado && !resultado.ok && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-foreground">
            <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div>
              <p className="font-medium">Falhou</p>
              <p className="text-muted-foreground">{resultado.erro}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
