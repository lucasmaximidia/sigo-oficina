"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Search, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NumericInput } from "@/components/ui/numeric-input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buscarDadosCnpj, buscarEnderecoCep } from "@/lib/consulta-publica";
import { criarNotaFiscalAutorizadaAction } from "@/lib/notas-fiscais-actions";
import { hojeBR } from "@/lib/utils";

// Fixas pra toda nota emitida por essa aba — não aparecem como campo porque
// o operador não escolhe, é sempre assim (ver pedido original: IBS/CBS
// sempre não, tomador sempre Brasil, local de prestação sempre o mesmo).
const NBS_PADRAO = "120018100"; // Manutenção e reparação de aparelhos eletroeletrônicos domésticos
const LOCAL_PRESTACAO_CODIGO_IBGE = "3203502"; // Montanha/ES
const CODIGO_TRIBUTACAO_PADRAO = "140201"; // 14.02.01 — Assistência técnica

function formatarCnpj(digitos: string) {
  return digitos
    .replace(/\D/g, "")
    .slice(0, 14)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2}\.\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{2}\.\d{3}\.\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

export function NotaFiscalAutorizadaForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);

  const [cnpj, setCnpj] = useState("");
  const [nome, setNome] = useState("");
  const [inscricaoMunicipal, setInscricaoMunicipal] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [cep, setCep] = useState("");
  const [logradouro, setLogradouro] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [uf, setUf] = useState("");

  const [competencia, setCompetencia] = useState(hojeBR());
  const [codigoTributacao, setCodigoTributacao] = useState(CODIGO_TRIBUTACAO_PADRAO);
  const [descricaoServico, setDescricaoServico] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [valor, setValor] = useState(0);

  function buscarCnpj() {
    const digitos = cnpj.replace(/\D/g, "");
    if (digitos.length !== 14) {
      toast.error("Informe um CNPJ com 14 dígitos");
      return;
    }
    setBuscandoCnpj(true);
    buscarDadosCnpj(digitos)
      .then((resultado) => {
        if (!resultado.ok) {
          toast.error(resultado.erro);
          return;
        }
        const dados = resultado.data;
        if (!dados) {
          toast.info("CNPJ não encontrado — preencha os dados manualmente");
          return;
        }
        if (dados.razaoSocial) setNome(dados.razaoSocial);
        if (dados.logradouro) setLogradouro(dados.logradouro);
        if (dados.numero) setNumero(dados.numero);
        if (dados.complemento) setComplemento(dados.complemento);
        if (dados.bairro) setBairro(dados.bairro);
        if (dados.cidade) setCidade(dados.cidade);
        if (dados.uf) setUf(dados.uf);
        if (dados.cep) setCep(dados.cep);
        if (dados.telefone) setTelefone(dados.telefone);
        if (dados.email) setEmail(dados.email);
        toast.success("Dados do CNPJ preenchidos");
      })
      .catch(() => toast.error("Erro ao consultar CNPJ"))
      .finally(() => setBuscandoCnpj(false));
  }

  function buscarCep() {
    const digitos = cep.replace(/\D/g, "");
    if (digitos.length !== 8) {
      toast.error("Informe um CEP com 8 dígitos");
      return;
    }
    setBuscandoCep(true);
    buscarEnderecoCep(digitos)
      .then((resultado) => {
        if (!resultado.ok) {
          toast.error(resultado.erro);
          return;
        }
        const dados = resultado.data;
        if (!dados) {
          toast.info("CEP não encontrado — preencha o endereço manualmente");
          return;
        }
        if (dados.logradouro) setLogradouro(dados.logradouro);
        if (dados.bairro) setBairro(dados.bairro);
        if (dados.cidade) setCidade(dados.cidade);
        if (dados.uf) setUf(dados.uf);
        toast.success("Endereço preenchido");
      })
      .catch(() => toast.error("Erro ao consultar CEP"))
      .finally(() => setBuscandoCep(false));
  }

  function handleSubmit() {
    if (cnpj.replace(/\D/g, "").length !== 14) {
      toast.error("Informe um CNPJ válido");
      return;
    }
    if (!descricaoServico.trim()) {
      toast.error("Informe a descrição do serviço");
      return;
    }
    if (valor <= 0) {
      toast.error("Informe um valor válido");
      return;
    }
    startTransition(async () => {
      const resultado = await criarNotaFiscalAutorizadaAction({
        cnpj,
        nome: nome || null,
        descricaoServico,
        valor,
        observacoes: observacoes || null,
        competencia,
        codigoTributacaoNacional: codigoTributacao.replace(/\D/g, "") || CODIGO_TRIBUTACAO_PADRAO,
        nbs: NBS_PADRAO,
        localPrestacaoCodigoIbge: LOCAL_PRESTACAO_CODIGO_IBGE,
        tomadorInscricaoMunicipal: inscricaoMunicipal || null,
        tomadorTelefone: telefone || null,
        tomadorEmail: email || null,
        tomadorLogradouro: logradouro || null,
        tomadorNumero: numero || null,
        tomadorComplemento: complemento || null,
        tomadorBairro: bairro || null,
        tomadorCidade: cidade || null,
        tomadorUf: uf || null,
        tomadorCep: cep || null,
      }).catch(() => ({ ok: false as const, erro: "Erro ao lançar nota fiscal" }));

      if (!resultado.ok) {
        toast.error(resultado.erro);
        return;
      }
      toast.success("Nota fiscal lançada");
      router.push("/notas-fiscais");
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Tomador (autorizada)</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Label htmlFor="cnpj" className="mb-1.5 block">
              CNPJ *
            </Label>
            <div className="flex gap-2">
              <Input
                id="cnpj"
                value={cnpj}
                onChange={(e) => setCnpj(formatarCnpj(e.target.value))}
                placeholder="00.000.000/0000-00"
                className="flex-1"
              />
              <Button type="button" variant="outline" onClick={buscarCnpj} disabled={buscandoCnpj}>
                <Search className="size-4" />
                {buscandoCnpj ? "Buscando..." : "Buscar"}
              </Button>
            </div>
          </div>

          <div>
            <Label htmlFor="nome" className="mb-1.5 block">
              Nome / Razão Social
            </Label>
            <Input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="inscricaoMunicipal" className="mb-1.5 block">
                Inscrição Municipal
              </Label>
              <Input id="inscricaoMunicipal" value={inscricaoMunicipal} onChange={(e) => setInscricaoMunicipal(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="telefone" className="mb-1.5 block">
                Telefone
              </Label>
              <Input id="telefone" value={telefone} onChange={(e) => setTelefone(e.target.value)} />
            </div>
          </div>

          <div>
            <Label htmlFor="email" className="mb-1.5 block">
              E-mail
            </Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>

          <div>
            <Label htmlFor="cep" className="mb-1.5 block">
              CEP
            </Label>
            <div className="flex gap-2">
              <Input id="cep" value={cep} onChange={(e) => setCep(e.target.value)} placeholder="00000-000" className="flex-1" />
              <Button type="button" variant="outline" onClick={buscarCep} disabled={buscandoCep}>
                <Search className="size-4" />
                {buscandoCep ? "Buscando..." : "Buscar"}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr]">
            <div>
              <Label htmlFor="logradouro" className="mb-1.5 block">
                Logradouro
              </Label>
              <Input id="logradouro" value={logradouro} onChange={(e) => setLogradouro(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="numero" className="mb-1.5 block">
                Número
              </Label>
              <Input id="numero" value={numero} onChange={(e) => setNumero(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="complemento" className="mb-1.5 block">
                Complemento
              </Label>
              <Input id="complemento" value={complemento} onChange={(e) => setComplemento(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="bairro" className="mb-1.5 block">
                Bairro
              </Label>
              <Input id="bairro" value={bairro} onChange={(e) => setBairro(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr]">
            <div>
              <Label htmlFor="cidade" className="mb-1.5 block">
                Cidade
              </Label>
              <Input id="cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="uf" className="mb-1.5 block">
                UF
              </Label>
              <Input id="uf" value={uf} onChange={(e) => setUf(e.target.value.toUpperCase())} maxLength={2} />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">Exceto o CNPJ, nenhum desses dados é obrigatório.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Serviço</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="competencia" className="mb-1.5 block">
                Data de competência
              </Label>
              <Input id="competencia" type="date" value={competencia} onChange={(e) => setCompetencia(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="codigoTributacao" className="mb-1.5 block">
                Código de tributação nacional
              </Label>
              <Input
                id="codigoTributacao"
                value={codigoTributacao}
                onChange={(e) => setCodigoTributacao(e.target.value)}
                placeholder="140201"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">Padrão: 140201 (14.02.01 — Assistência Técnica)</p>
            </div>
          </div>

          <div>
            <Label htmlFor="descricaoServico" className="mb-1.5 block">
              Descrição do serviço *
            </Label>
            <Textarea id="descricaoServico" value={descricaoServico} onChange={(e) => setDescricaoServico(e.target.value)} rows={3} />
          </div>

          <div>
            <Label htmlFor="observacoes" className="mb-1.5 block">
              Informações complementares
            </Label>
            <Textarea id="observacoes" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={3} />
          </div>

          <div>
            <Label htmlFor="valor" className="mb-1.5 block">
              Valor da operação (R$) *
            </Label>
            <NumericInput id="valor" defaultValue={valor} onValueChange={setValor} />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 bg-secondary/30">
        <CardContent className="flex items-start gap-2.5 pt-5 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" />
          <p>
            Fixos em toda nota emitida aqui: emitida como Prestador, tomador sempre Brasil, sem grupo IBS/CBS, ISSQN não
            retido, sem ajuste na base de cálculo, sem destacar valor aproximado de tributos (Decreto 8.264/2014), local
            de prestação Montanha/ES e NBS {NBS_PADRAO} (manutenção e reparação de aparelhos eletroeletrônicos
            domésticos).
          </p>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.push("/notas-fiscais")} disabled={isPending}>
          Cancelar
        </Button>
        <Button type="button" onClick={handleSubmit} disabled={isPending}>
          {isPending ? "Lançando..." : "Emitir nota fiscal"}
        </Button>
      </div>
    </div>
  );
}
