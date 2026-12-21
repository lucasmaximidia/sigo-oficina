import { EtiquetaPecaImage } from "@/components/estoque/etiqueta-peca-image";
import { EtiquetaOsImage } from "@/components/ordens-servico/etiqueta-image";
import { EtiquetaOsImageVoltlab } from "@/components/ordens-servico/etiqueta-image-voltlab";
import { EtiquetaAutorizadaImage } from "@/components/ordens-servico/etiqueta-autorizada-image";
import { EtiquetaGarantiaImage } from "@/components/ordens-servico/etiqueta-garantia-image";
import type { EtiquetaTipo, EtiquetaTipoConfig } from "@/types";
import type { Unidade } from "@/types/database";

const DADOS_EXEMPLO = {
  peca: { nome: "CORREIA DE TRANSMISSÃO V-12", codigo: "COR-001", precoVenda: 45.9 },
  os: {
    numero: 47,
    clienteNome: "MARIA SILVA",
    clienteTelefone: "(11) 98888-7777",
    problema: "NÃO LIGA / SEM ENERGIA",
    equipamentoDescricao: "BRASTEMP 12KG",
    equipamentoTipo: "BATERIA DE LÍTIO 48V 20AH",
    equipamentoMarcaModelo: "Bike elétrica · 13S · XT60",
    dataEntrada: "09/09/2026",
  },
  autorizada: {
    empresaNome: "IPC",
    clienteNome: "MARIA SILVA",
    clienteTelefone: "(11) 98888-7777",
    produto: "EXTRATORA IPC LITE",
    numeroSerie: "SB25A126808",
    referencia: "FW010096",
    numeroOsAutorizada: "OS72787636",
    dataEntrada: "09/09/2026",
  },
  garantia: {
    clienteNome: "MARIA SILVA",
    clienteTelefone: "(11) 98888-7777",
    equipamento: "BRASTEMP 12KG",
    numeroOs: "OS-0047",
    validadeGarantia: "09/03/2027",
  },
};

export function EtiquetaPreview({
  tipo,
  unidade,
  config,
  logoUrl,
  telefone,
}: {
  tipo: EtiquetaTipo;
  unidade: Unidade;
  config: EtiquetaTipoConfig;
  logoUrl: string | null;
  telefone?: string | null;
}) {
  if (tipo === "peca") {
    const dados = DADOS_EXEMPLO.peca;
    return (
      <EtiquetaPecaImage logoUrl={logoUrl} nome={dados.nome} codigo={dados.codigo} precoVenda={dados.precoVenda} config={config} />
    );
  }

  if (tipo === "os") {
    const dados = DADOS_EXEMPLO.os;

    if (unidade === "voltlab") {
      return (
        <EtiquetaOsImageVoltlab
          config={{ etiqueta_logo_url: logoUrl, telefone: telefone ?? null }}
          campoConfig={config}
          numero={dados.numero}
          clienteNome={dados.clienteNome}
          clienteTelefone={dados.clienteTelefone}
          problema={dados.problema}
          equipamentoTipo={dados.equipamentoTipo}
          equipamentoMarcaModelo={dados.equipamentoMarcaModelo}
          dataEntrada={dados.dataEntrada}
        />
      );
    }

    return (
      <EtiquetaOsImage
        config={{ etiqueta_logo_url: logoUrl }}
        campoConfig={config}
        numero={dados.numero}
        clienteNome={dados.clienteNome}
        clienteTelefone={dados.clienteTelefone}
        problema={dados.problema}
        equipamentoDescricao={dados.equipamentoDescricao}
        dataEntrada={dados.dataEntrada}
      />
    );
  }

  if (tipo === "autorizada") {
    const dados = DADOS_EXEMPLO.autorizada;
    return (
      <EtiquetaAutorizadaImage
        config={{ etiqueta_logo_url: logoUrl }}
        campoConfig={config}
        empresaNome={dados.empresaNome}
        clienteNome={dados.clienteNome}
        clienteTelefone={dados.clienteTelefone}
        produto={dados.produto}
        numeroSerie={dados.numeroSerie}
        referencia={dados.referencia}
        numeroOsAutorizada={dados.numeroOsAutorizada}
        dataEntrada={dados.dataEntrada}
      />
    );
  }

  const dados = DADOS_EXEMPLO.garantia;
  return (
    <EtiquetaGarantiaImage
      config={{ etiqueta_logo_url: logoUrl }}
      campoConfig={config}
      clienteNome={dados.clienteNome}
      clienteTelefone={dados.clienteTelefone}
      equipamento={dados.equipamento}
      numeroOs={dados.numeroOs}
      validadeGarantia={dados.validadeGarantia}
    />
  );
}
