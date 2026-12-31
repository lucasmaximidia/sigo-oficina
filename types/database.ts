export type OsStatus =
  | "aguardando_orcamento"
  | "em_execucao"
  | "aguardando_pecas"
  | "aguardando_pagamento"
  | "finalizado"
  | "cancelado";

export type OsUrgencia = "baixa" | "media" | "alta";
export type OsOrigem = "balcao" | "domicilio" | "frete";
// Separa os dados entre as duas empresas que reaproveitam as mesmas telas
// (OS, orçamentos, estoque, PDV) — Locação e Financeiro Pessoal têm tabelas
// próprias e nunca usam isso.
export type Unidade = "oficina" | "voltlab";
export type FormaPagamento = "dinheiro" | "pix" | "cartao" | "autorizada";
export type TipoCartao = "debito" | "credito";
export type ItemOrigem = "estoque" | "loja_parceira" | "compra_emergencial";
export type VendaItemTipo = "peca" | "servico";
export type ContaStatus = "pendente" | "pago" | "atrasado";
export type AgendaTipo = "servico_domicilio" | "frete" | "visita" | "oficina";
export type AgendaStatus =
  | "agendado"
  | "confirmado"
  | "aguardando_cliente"
  | "concluido"
  | "cancelado";
export type GarantiaStatus = "ativa" | "critica" | "expirada" | "sem_garantia";
export type OrcamentoStatus = "rascunho" | "enviado" | "aprovado" | "recusado" | "expirado";
export type OrcamentoItemTipo = "peca" | "mao_obra";
export type FreteStatus = "pendente" | "pago";
export type FreteTipo = "buscar" | "entrega";
export type RetiradaTipo = "mao_de_obra" | "pagamento_parceiro" | "fatura_cartao" | "outro";
export type NotaFiscalOrigem = "os" | "venda_pdv" | "avulsa" | "autorizada";
export type NotaFiscalMotivo = "obrigatoria_cartao_pix" | "opcional_cliente_sim" | "opcional_cliente_nao";

export type LocacaoVeiculoTipo = "scooter" | "bicicleta" | "quadriciclo";
export type LocacaoVeiculoStatus = "disponivel" | "alugado" | "manutencao" | "inativo";
export type LocacaoTipoContrato = "padrao" | "infantil";
export type LocacaoFormaPagamento = "pix" | "cartao" | "dinheiro" | "transferencia";
export type LocacaoCaucaoFormaPagamento = "pix" | "cartao" | "dinheiro";
// "manual" = lançado direto na Locação; "voltlab" = gerado sozinho a partir
// de um pagamento de OS/PDV ou compra de peça da VoltLab (mesmo caixa).
export type LocacaoOrigem = "manual" | "voltlab";
export type VoltlabCompraPecaStatus = "aguardando_chegada" | "recebida";
export type VoltlabLaudoConclusao = "aprovada" | "com_ressalvas" | "reparo" | "substituicao";
export type VoltlabLaudoEncerradoPor = "corte_tensao" | "protecao_bms" | "outro";

export type VoltlabTesteTipoBateria = "ferramenta" | "bike" | "scooter" | "projeto";
export type VoltlabTesteQuimica = "li-ion" | "lifepo4";
export type VoltlabTesteTipoTeste = "capacidade" | "dinamico" | "rapido" | "capacidade_pulsos";
export type VoltlabTesteStatus = "em_andamento" | "pausado" | "concluido";
export type VoltlabTesteMotivoFim = "corte" | "dl24" | "tempo" | "manual" | "erro" | "completo" | "bms";
export type VoltlabTesteResultado = "aprovada" | "atencao" | "reprovada" | "incompleto" | "informativo";
export type VoltlabTesteClasseResistencia = "boa" | "elevada" | "alta";
// Dinâmico/Rápido (COMPLEMENTO v3.3): [i_base, v_base, i_pulso, v_pulso].
export type VoltlabTestePulso = [number, number, number, number];
// Capacidade + pulsos (COMPLEMENTO v3.3): [pct_descarregado, v_base, i_base, v_pulso, i_pulso, ir_mohm].
export type VoltlabTestePulsoCapacidade = [number, number, number, number, number, number];
export type VoltlabComandoTipo = "pausar" | "continuar";
export type VoltlabComandoStatus = "pendente" | "executado" | "falhou";
export type VoltlabTestadorEstado = "livre" | "em_teste" | "pausado";
// Tensão/resistência por grupo em série (S1, S2...) do teste de capacidade —
// lista dinâmica porque cada bateria tem um número diferente de grupos.
export interface VoltlabLaudoGrupo {
  grupo: string;
  cheia: number | null;
  fim_teste: number | null;
  miliohm: number | null;
}
export type LocacaoStatusPagamento = "pago" | "pendente" | "parcial";
export type LocacaoCartaoTipo = "15MIN" | "5MIN" | "LIVRE";
export type LocacaoMotivoTerminoSessao = "tempo" | "fim" | "pausa";
export type LocacaoComandoDispositivo = "zerar_contadores" | "zerar_tudo";
export type LocacaoTipoBateria = "chumbo" | "litio" | "lifepo4";
export type LocacaoCargaTela = "barras" | "tensao" | "porcentagem" | "tempo";
export type LocacaoCargaMotivo = "fim" | "queda_tensao" | "energia";
export type NotaFiscalStatus = "pendente" | "emitida" | "erro" | "cancelada" | "nao_emitir";

export type KidsRole = "admin" | "operador_kids";
export type KidsFormaPagamento = "pix" | "dinheiro" | "maquininha" | "misto" | "cartao";
export type KidsStatusPagamento = "aguardando" | "pago" | "recusado" | "expirado" | "cancelamento_solicitado" | "cancelado";
export type KidsTerminalModo = "STANDALONE" | "PDV";

export type EtiquetaTipo = "peca" | "os" | "autorizada" | "garantia";
export type EtiquetaAlinhamento = "left" | "center" | "right";
export type EtiquetaTamanhoFonte = "pequena" | "media" | "grande";

export type PessoalRendaCategoria = "salario_lucas" | "salario_jessica" | "terceiros" | "outro";
export type PessoalItemSecao = "fixa" | "carro" | "dizimo" | "extra";
export type PessoalCartaoCategoria =
  | "alimentacao"
  | "carro"
  | "casa"
  | "celular"
  | "farmacia"
  | "feira"
  | "lanches"
  | "loja"
  | "oficina"
  | "igreja"
  | "outra_pessoa"
  | "outros"
  | "voltcity";

export interface EtiquetaCampoConfig {
  id: string;
  visivel: boolean;
  alinhamento: EtiquetaAlinhamento;
  tamanhoFonte: EtiquetaTamanhoFonte;
  // Quando true, esse campo compartilha a linha com o próximo campo visível
  // (lado a lado, em vez de um abaixo do outro) — ex.: Data e Nº da O.S.
  compartilharLinha: boolean;
  // Quando true, desenha uma linha fina depois deste campo (ou da linha
  // toda, se compartilhada com o próximo), separando-o do campo seguinte.
  mostrarDivisorDepois: boolean;
  // Espaço em pixels entre este campo (ou linha, se compartilhada) e o
  // próximo campo visível — ignorado quando este é o último campo visível.
  espacamentoDepoisPx: number;
}

export interface EtiquetaTipoConfig {
  alturaMm: number;
  mostrarLogo: boolean;
  // Altura da logo em pixels, controlada diretamente pelo usuário (a
  // largura acompanha a largura total da etiqueta, então uma logo mais
  // larga que alta se ajusta sozinha via object-fit: contain).
  logoAlturaPx: number;
  // Linha fina opcional separando o cabeçalho (logo/nome da empresa) do
  // corpo da etiqueta.
  mostrarDivisorCabecalho: boolean;
  campos: EtiquetaCampoConfig[];
}

// Observação: os campos Row/Insert/Update abaixo são escritos como literais de
// objeto inline (não interfaces nomeadas) de propósito — é o mesmo formato que
// `supabase gen types typescript` produz, e é o formato que o supabase-js
// consegue checar estruturalmente contra `Record<string, unknown>` nos
// generics do PostgREST. Interfaces nomeadas referenciadas aqui quebram essa
// checagem e fazem todo o client cair para `never`.
export interface Database {
  public: {
    Tables: {
      clientes: {
        Row: {
          id: string;
          nome: string;
          telefone: string | null;
          email: string | null;
          cpf_cnpj: string | null;
          inscricao_estadual: string | null;
          endereco: string | null;
          bairro: string | null;
          cidade: string | null;
          estado: string | null;
          cep: string | null;
          ativo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          telefone?: string | null;
          email?: string | null;
          cpf_cnpj?: string | null;
          inscricao_estadual?: string | null;
          endereco?: string | null;
          bairro?: string | null;
          cidade?: string | null;
          estado?: string | null;
          cep?: string | null;
          ativo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          telefone?: string | null;
          email?: string | null;
          cpf_cnpj?: string | null;
          inscricao_estadual?: string | null;
          endereco?: string | null;
          bairro?: string | null;
          cidade?: string | null;
          estado?: string | null;
          cep?: string | null;
          ativo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      equipamentos: {
        Row: {
          id: string;
          cliente_id: string;
          tipo: string;
          marca: string | null;
          modelo: string | null;
          numero_serie: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          cliente_id: string;
          tipo: string;
          marca?: string | null;
          modelo?: string | null;
          numero_serie?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          cliente_id?: string;
          tipo?: string;
          marca?: string | null;
          modelo?: string | null;
          numero_serie?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      lojas_parceiras: {
        Row: {
          id: string;
          nome: string;
          especialidade: string | null;
          telefone: string | null;
          tempo_entrega: string | null;
          desconto_percentual: number | null;
          principal: boolean;
          cnpj: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          especialidade?: string | null;
          telefone?: string | null;
          tempo_entrega?: string | null;
          desconto_percentual?: number | null;
          principal?: boolean;
          cnpj?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          especialidade?: string | null;
          telefone?: string | null;
          tempo_entrega?: string | null;
          desconto_percentual?: number | null;
          principal?: boolean;
          cnpj?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      pecas: {
        Row: {
          id: string;
          nome: string;
          codigo: string | null;
          categoria: string | null;
          quantidade: number;
          quantidade_minima: number;
          preco_custo: number;
          preco_venda: number;
          fornecedor_id: string | null;
          unidade: Unidade;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          codigo?: string | null;
          categoria?: string | null;
          quantidade?: number;
          quantidade_minima?: number;
          preco_custo?: number;
          preco_venda?: number;
          fornecedor_id?: string | null;
          unidade?: Unidade;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          codigo?: string | null;
          categoria?: string | null;
          quantidade?: number;
          quantidade_minima?: number;
          preco_custo?: number;
          preco_venda?: number;
          fornecedor_id?: string | null;
          unidade?: Unidade;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      balancos_estoque: {
        Row: {
          id: string;
          data: string;
          observacao: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          data?: string;
          observacao?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          data?: string;
          observacao?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      balanco_estoque_itens: {
        Row: {
          id: string;
          balanco_id: string;
          peca_id: string | null;
          peca_nome: string;
          peca_codigo: string | null;
          quantidade_sistema: number;
          quantidade_contada: number;
          diferenca: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          balanco_id: string;
          peca_id?: string | null;
          peca_nome: string;
          peca_codigo?: string | null;
          quantidade_sistema: number;
          quantidade_contada: number;
          diferenca: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          balanco_id?: string;
          peca_id?: string | null;
          peca_nome?: string;
          peca_codigo?: string | null;
          quantidade_sistema?: number;
          quantidade_contada?: number;
          diferenca?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      ordens_servico: {
        Row: {
          id: string;
          numero: number;
          cliente_id: string;
          equipamento_id: string | null;
          problema_relatado: string | null;
          diagnostico: string | null;
          status: OsStatus;
          urgencia: OsUrgencia;
          origem: OsOrigem;
          valor_mao_obra: number;
          valor_frete: number;
          desconto: number;
          forma_pagamento: FormaPagamento | null;
          data_entrada: string;
          data_finalizacao: string | null;
          data_pagamento: string | null;
          data_retirada: string | null;
          tipo_cartao: TipoCartao | null;
          valor_pago_bruto: number | null;
          valor_recebido_liquido: number | null;
          garantia_dias: number;
          parada: boolean;
          parada_motivo: string | null;
          empresa_autorizada_id: string | null;
          numero_os_autorizada: string | null;
          referencia_autorizada: string | null;
          produto_autorizada: string | null;
          numero_serie_autorizada: string | null;
          observacoes_internas: string | null;
          unidade: Unidade;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          numero?: number;
          cliente_id: string;
          equipamento_id?: string | null;
          problema_relatado?: string | null;
          diagnostico?: string | null;
          status?: OsStatus;
          urgencia?: OsUrgencia;
          origem?: OsOrigem;
          valor_mao_obra?: number;
          valor_frete?: number;
          desconto?: number;
          forma_pagamento?: FormaPagamento | null;
          data_entrada?: string;
          data_finalizacao?: string | null;
          data_pagamento?: string | null;
          data_retirada?: string | null;
          tipo_cartao?: TipoCartao | null;
          valor_pago_bruto?: number | null;
          valor_recebido_liquido?: number | null;
          garantia_dias?: number;
          parada?: boolean;
          parada_motivo?: string | null;
          empresa_autorizada_id?: string | null;
          numero_os_autorizada?: string | null;
          referencia_autorizada?: string | null;
          produto_autorizada?: string | null;
          numero_serie_autorizada?: string | null;
          observacoes_internas?: string | null;
          unidade?: Unidade;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          numero?: number;
          cliente_id?: string;
          equipamento_id?: string | null;
          problema_relatado?: string | null;
          diagnostico?: string | null;
          status?: OsStatus;
          urgencia?: OsUrgencia;
          origem?: OsOrigem;
          valor_mao_obra?: number;
          valor_frete?: number;
          desconto?: number;
          forma_pagamento?: FormaPagamento | null;
          data_entrada?: string;
          data_finalizacao?: string | null;
          data_pagamento?: string | null;
          data_retirada?: string | null;
          tipo_cartao?: TipoCartao | null;
          valor_pago_bruto?: number | null;
          valor_recebido_liquido?: number | null;
          garantia_dias?: number;
          parada?: boolean;
          parada_motivo?: string | null;
          empresa_autorizada_id?: string | null;
          numero_os_autorizada?: string | null;
          referencia_autorizada?: string | null;
          produto_autorizada?: string | null;
          numero_serie_autorizada?: string | null;
          observacoes_internas?: string | null;
          unidade?: Unidade;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      empresas_autorizadas: {
        Row: {
          id: string;
          nome: string;
          telefone: string | null;
          ativo: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          telefone?: string | null;
          ativo?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          telefone?: string | null;
          ativo?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      os_itens: {
        Row: {
          id: string;
          os_id: string;
          peca_id: string | null;
          loja_parceira_id: string | null;
          descricao: string;
          origem: ItemOrigem;
          quantidade: number;
          valor_unitario: number;
          custo_unitario: number | null;
          pago_em: string | null;
          unidade: Unidade;
          created_at: string;
        };
        Insert: {
          id?: string;
          os_id: string;
          peca_id?: string | null;
          loja_parceira_id?: string | null;
          descricao: string;
          origem?: ItemOrigem;
          quantidade?: number;
          valor_unitario?: number;
          custo_unitario?: number | null;
          pago_em?: string | null;
          // Preenchido sozinho por trigger a partir da ordens_servico (os_id) —
          // não precisa (e não deve) ser passado pela aplicação.
          unidade?: Unidade;
          created_at?: string;
        };
        Update: {
          id?: string;
          os_id?: string;
          peca_id?: string | null;
          loja_parceira_id?: string | null;
          descricao?: string;
          origem?: ItemOrigem;
          quantidade?: number;
          valor_unitario?: number;
          custo_unitario?: number | null;
          pago_em?: string | null;
          unidade?: Unidade;
          created_at?: string;
        };
        Relationships: [];
      };
      os_mao_obra_itens: {
        Row: {
          id: string;
          os_id: string;
          descricao: string;
          valor: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          os_id: string;
          descricao: string;
          valor?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          os_id?: string;
          descricao?: string;
          valor?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      os_pagamentos: {
        Row: {
          id: string;
          os_id: string;
          forma_pagamento: FormaPagamento;
          tipo_cartao: TipoCartao | null;
          valor: number;
          valor_recebido_liquido: number | null;
          data: string;
          unidade: Unidade;
          created_at: string;
        };
        Insert: {
          id?: string;
          os_id: string;
          forma_pagamento: FormaPagamento;
          tipo_cartao?: TipoCartao | null;
          valor?: number;
          valor_recebido_liquido?: number | null;
          data?: string;
          // Preenchido sozinho por trigger a partir da ordens_servico (os_id).
          unidade?: Unidade;
          created_at?: string;
        };
        Update: {
          id?: string;
          os_id?: string;
          forma_pagamento?: FormaPagamento;
          tipo_cartao?: TipoCartao | null;
          valor?: number;
          valor_recebido_liquido?: number | null;
          data?: string;
          unidade?: Unidade;
          created_at?: string;
        };
        Relationships: [];
      };
      vendas_pdv: {
        Row: {
          id: string;
          numero: number;
          cliente_id: string | null;
          cliente_nome_avulso: string | null;
          forma_pagamento: FormaPagamento;
          subtotal: number;
          desconto: number;
          total: number;
          unidade: Unidade;
          created_at: string;
          deletado_em: string | null;
        };
        Insert: {
          id?: string;
          numero?: number;
          cliente_id?: string | null;
          cliente_nome_avulso?: string | null;
          forma_pagamento?: FormaPagamento;
          subtotal?: number;
          desconto?: number;
          total?: number;
          unidade?: Unidade;
          created_at?: string;
          deletado_em?: string | null;
        };
        Update: {
          id?: string;
          numero?: number;
          cliente_id?: string | null;
          cliente_nome_avulso?: string | null;
          forma_pagamento?: FormaPagamento;
          subtotal?: number;
          desconto?: number;
          total?: number;
          unidade?: Unidade;
          created_at?: string;
          deletado_em?: string | null;
        };
        Relationships: [];
      };
      venda_itens: {
        Row: {
          id: string;
          venda_id: string;
          peca_id: string | null;
          descricao: string;
          tipo: VendaItemTipo;
          quantidade: number;
          valor_unitario: number;
        };
        Insert: {
          id?: string;
          venda_id: string;
          peca_id?: string | null;
          descricao: string;
          tipo?: VendaItemTipo;
          quantidade?: number;
          valor_unitario?: number;
        };
        Update: {
          id?: string;
          venda_id?: string;
          peca_id?: string | null;
          descricao?: string;
          tipo?: VendaItemTipo;
          quantidade?: number;
          valor_unitario?: number;
        };
        Relationships: [];
      };
      venda_pagamentos: {
        Row: {
          id: string;
          venda_id: string;
          forma_pagamento: FormaPagamento;
          tipo_cartao: TipoCartao | null;
          valor: number;
          valor_recebido_liquido: number | null;
          unidade: Unidade;
          created_at: string;
        };
        Insert: {
          id?: string;
          venda_id: string;
          forma_pagamento: FormaPagamento;
          tipo_cartao?: TipoCartao | null;
          valor?: number;
          valor_recebido_liquido?: number | null;
          // Preenchido sozinho por trigger a partir da vendas_pdv (venda_id).
          unidade?: Unidade;
          created_at?: string;
        };
        Update: {
          id?: string;
          venda_id?: string;
          forma_pagamento?: FormaPagamento;
          tipo_cartao?: TipoCartao | null;
          valor?: number;
          valor_recebido_liquido?: number | null;
          unidade?: Unidade;
          created_at?: string;
        };
        Relationships: [];
      };
      notas_fiscais: {
        Row: {
          id: string;
          origem: NotaFiscalOrigem;
          os_id: string | null;
          venda_id: string | null;
          cliente_id: string | null;
          cliente_nome: string;
          cliente_documento: string | null;
          descricao_servico: string;
          valor: number;
          motivo: NotaFiscalMotivo;
          status: NotaFiscalStatus;
          provider: string;
          provider_id: string | null;
          numero_nfse: string | null;
          codigo_verificacao: string | null;
          url_pdf: string | null;
          url_xml: string | null;
          erro_mensagem: string | null;
          observacoes: string | null;
          webhook_bruto: unknown | null;
          tomador_inscricao_municipal: string | null;
          tomador_telefone: string | null;
          tomador_email: string | null;
          tomador_logradouro: string | null;
          tomador_numero: string | null;
          tomador_complemento: string | null;
          tomador_bairro: string | null;
          tomador_cidade: string | null;
          tomador_uf: string | null;
          tomador_cep: string | null;
          competencia: string | null;
          codigo_tributacao_nacional: string | null;
          nbs: string | null;
          local_prestacao_codigo_ibge: string | null;
          substitui_nota_id: string | null;
          substituicao_codigo_motivo: string | null;
          created_at: string;
          emitida_em: string | null;
        };
        Insert: {
          id?: string;
          origem: NotaFiscalOrigem;
          os_id?: string | null;
          venda_id?: string | null;
          cliente_id?: string | null;
          cliente_nome: string;
          cliente_documento?: string | null;
          descricao_servico: string;
          valor: number;
          motivo: NotaFiscalMotivo;
          status?: NotaFiscalStatus;
          provider?: string;
          provider_id?: string | null;
          numero_nfse?: string | null;
          codigo_verificacao?: string | null;
          url_pdf?: string | null;
          url_xml?: string | null;
          erro_mensagem?: string | null;
          observacoes?: string | null;
          webhook_bruto?: unknown | null;
          tomador_inscricao_municipal?: string | null;
          tomador_telefone?: string | null;
          tomador_email?: string | null;
          tomador_logradouro?: string | null;
          tomador_numero?: string | null;
          tomador_complemento?: string | null;
          tomador_bairro?: string | null;
          tomador_cidade?: string | null;
          tomador_uf?: string | null;
          tomador_cep?: string | null;
          competencia?: string | null;
          codigo_tributacao_nacional?: string | null;
          nbs?: string | null;
          local_prestacao_codigo_ibge?: string | null;
          substitui_nota_id?: string | null;
          substituicao_codigo_motivo?: string | null;
          created_at?: string;
          emitida_em?: string | null;
        };
        Update: {
          id?: string;
          origem?: NotaFiscalOrigem;
          os_id?: string | null;
          venda_id?: string | null;
          cliente_id?: string | null;
          cliente_nome?: string;
          cliente_documento?: string | null;
          descricao_servico?: string;
          valor?: number;
          motivo?: NotaFiscalMotivo;
          status?: NotaFiscalStatus;
          provider?: string;
          provider_id?: string | null;
          numero_nfse?: string | null;
          codigo_verificacao?: string | null;
          url_pdf?: string | null;
          url_xml?: string | null;
          erro_mensagem?: string | null;
          observacoes?: string | null;
          webhook_bruto?: unknown | null;
          tomador_inscricao_municipal?: string | null;
          tomador_telefone?: string | null;
          tomador_email?: string | null;
          tomador_logradouro?: string | null;
          tomador_numero?: string | null;
          tomador_complemento?: string | null;
          tomador_bairro?: string | null;
          tomador_cidade?: string | null;
          tomador_uf?: string | null;
          tomador_cep?: string | null;
          competencia?: string | null;
          codigo_tributacao_nacional?: string | null;
          nbs?: string | null;
          local_prestacao_codigo_ibge?: string | null;
          substitui_nota_id?: string | null;
          substituicao_codigo_motivo?: string | null;
          created_at?: string;
          emitida_em?: string | null;
        };
        Relationships: [];
      };
      financeiro_contas: {
        Row: {
          id: string;
          descricao: string;
          categoria: string | null;
          fornecedor: string | null;
          numero_documento: string | null;
          valor: number;
          vencimento: string;
          status: ContaStatus;
          pago_em: string | null;
          parcela_atual: number | null;
          parcela_total: number | null;
          entrada_estoque_id: string | null;
          created_at: string;
          deletado_em: string | null;
        };
        Insert: {
          id?: string;
          descricao: string;
          categoria?: string | null;
          fornecedor?: string | null;
          numero_documento?: string | null;
          valor?: number;
          vencimento: string;
          status?: ContaStatus;
          pago_em?: string | null;
          parcela_atual?: number | null;
          parcela_total?: number | null;
          entrada_estoque_id?: string | null;
          created_at?: string;
          deletado_em?: string | null;
        };
        Update: {
          id?: string;
          descricao?: string;
          categoria?: string | null;
          fornecedor?: string | null;
          numero_documento?: string | null;
          valor?: number;
          vencimento?: string;
          status?: ContaStatus;
          pago_em?: string | null;
          parcela_atual?: number | null;
          parcela_total?: number | null;
          entrada_estoque_id?: string | null;
          created_at?: string;
          deletado_em?: string | null;
        };
        Relationships: [];
      };
      entradas_estoque: {
        Row: {
          id: string;
          loja_id: string | null;
          numero_nf: string | null;
          data_nf: string;
          data_chegada: string | null;
          valor_total: number;
          observacoes: string | null;
          unidade: Unidade;
          frete: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          loja_id?: string | null;
          numero_nf?: string | null;
          data_nf: string;
          data_chegada?: string | null;
          valor_total?: number;
          observacoes?: string | null;
          unidade?: Unidade;
          frete?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          loja_id?: string | null;
          numero_nf?: string | null;
          data_nf?: string;
          data_chegada?: string | null;
          valor_total?: number;
          observacoes?: string | null;
          unidade?: Unidade;
          frete?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      entrada_estoque_itens: {
        Row: {
          id: string;
          entrada_id: string;
          peca_id: string | null;
          quantidade: number;
          valor_unitario: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          entrada_id: string;
          peca_id?: string | null;
          quantidade?: number;
          valor_unitario?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          entrada_id?: string;
          peca_id?: string | null;
          quantidade?: number;
          valor_unitario?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      voltlab_compras_pecas: {
        Row: {
          id: string;
          peca_id: string;
          quantidade: number;
          valor_unitario: number;
          frete: number;
          loja_id: string | null;
          numero_nf: string | null;
          data_compra: string;
          forma_pagamento: string | null;
          status: VoltlabCompraPecaStatus;
          data_chegada: string | null;
          entrada_estoque_id: string | null;
          despesa_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          peca_id: string;
          quantidade: number;
          valor_unitario: number;
          frete?: number;
          loja_id?: string | null;
          numero_nf?: string | null;
          data_compra?: string;
          forma_pagamento?: string | null;
          status?: VoltlabCompraPecaStatus;
          data_chegada?: string | null;
          entrada_estoque_id?: string | null;
          despesa_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          peca_id?: string;
          quantidade?: number;
          valor_unitario?: number;
          frete?: number;
          loja_id?: string | null;
          numero_nf?: string | null;
          data_compra?: string;
          forma_pagamento?: string | null;
          status?: VoltlabCompraPecaStatus;
          data_chegada?: string | null;
          entrada_estoque_id?: string | null;
          despesa_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      voltlab_laudos: {
        Row: {
          id: string;
          numero: number | null;
          avulso_numero: number | null;
          token_publico: string;
          os_id: string | null;
          data_teste: string;
          data_entrada: string | null;
          responsavel_tecnico: string | null;
          equipamento_tipo: string | null;
          equipamento_tipo_outro: string | null;
          modelo_referencia: string | null;
          numero_serie: string | null;
          configuracao: string | null;
          tensao_nominal: number | null;
          capacidade_nominal: number | null;
          energia_nominal: number | null;
          tipo_celula: string | null;
          numero_celulas: number | null;
          inspecao_carcaca_integra: boolean;
          inspecao_conectores_ok: boolean;
          inspecao_sem_estufamento: boolean;
          inspecao_sem_oxidacao: boolean;
          inspecao_sem_cheiro_aquecimento: boolean;
          defeito_relatado: string | null;
          equipamento_teste: string | null;
          modo_teste: string | null;
          corrente_descarga: number | null;
          tensao_corte: number | null;
          tensao_inicial: number | null;
          tensao_final_repouso: number | null;
          resistencia_interna: number | null;
          temperatura_ambiente: number | null;
          capacidade_medida: number | null;
          energia_medida: number | null;
          tempo_teste_segundos: number | null;
          teste_encerrado_por: VoltlabLaudoEncerradoPor | null;
          teste_encerrado_por_outro: string | null;
          grupos: VoltlabLaudoGrupo[];
          maior_tensao: number | null;
          menor_tensao: number | null;
          diferenca_grupos: number | null;
          o_que_encontramos: string | null;
          recomendacao: string | null;
          conclusao: VoltlabLaudoConclusao | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          numero?: number | null;
          avulso_numero?: number | null;
          token_publico?: string;
          os_id?: string | null;
          data_teste?: string;
          data_entrada?: string | null;
          responsavel_tecnico?: string | null;
          equipamento_tipo?: string | null;
          equipamento_tipo_outro?: string | null;
          modelo_referencia?: string | null;
          numero_serie?: string | null;
          configuracao?: string | null;
          tensao_nominal?: number | null;
          capacidade_nominal?: number | null;
          energia_nominal?: number | null;
          tipo_celula?: string | null;
          numero_celulas?: number | null;
          inspecao_carcaca_integra?: boolean;
          inspecao_conectores_ok?: boolean;
          inspecao_sem_estufamento?: boolean;
          inspecao_sem_oxidacao?: boolean;
          inspecao_sem_cheiro_aquecimento?: boolean;
          defeito_relatado?: string | null;
          equipamento_teste?: string | null;
          modo_teste?: string | null;
          corrente_descarga?: number | null;
          tensao_corte?: number | null;
          tensao_inicial?: number | null;
          tensao_final_repouso?: number | null;
          resistencia_interna?: number | null;
          temperatura_ambiente?: number | null;
          capacidade_medida?: number | null;
          energia_medida?: number | null;
          tempo_teste_segundos?: number | null;
          teste_encerrado_por?: VoltlabLaudoEncerradoPor | null;
          teste_encerrado_por_outro?: string | null;
          grupos?: VoltlabLaudoGrupo[];
          maior_tensao?: number | null;
          menor_tensao?: number | null;
          diferenca_grupos?: number | null;
          o_que_encontramos?: string | null;
          recomendacao?: string | null;
          conclusao?: VoltlabLaudoConclusao | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          numero?: number | null;
          avulso_numero?: number | null;
          token_publico?: string;
          os_id?: string | null;
          data_teste?: string;
          data_entrada?: string | null;
          responsavel_tecnico?: string | null;
          equipamento_tipo?: string | null;
          equipamento_tipo_outro?: string | null;
          modelo_referencia?: string | null;
          numero_serie?: string | null;
          configuracao?: string | null;
          tensao_nominal?: number | null;
          capacidade_nominal?: number | null;
          energia_nominal?: number | null;
          tipo_celula?: string | null;
          numero_celulas?: number | null;
          inspecao_carcaca_integra?: boolean;
          inspecao_conectores_ok?: boolean;
          inspecao_sem_estufamento?: boolean;
          inspecao_sem_oxidacao?: boolean;
          inspecao_sem_cheiro_aquecimento?: boolean;
          defeito_relatado?: string | null;
          equipamento_teste?: string | null;
          modo_teste?: string | null;
          corrente_descarga?: number | null;
          tensao_corte?: number | null;
          tensao_inicial?: number | null;
          tensao_final_repouso?: number | null;
          resistencia_interna?: number | null;
          temperatura_ambiente?: number | null;
          capacidade_medida?: number | null;
          energia_medida?: number | null;
          tempo_teste_segundos?: number | null;
          teste_encerrado_por?: VoltlabLaudoEncerradoPor | null;
          teste_encerrado_por_outro?: string | null;
          grupos?: VoltlabLaudoGrupo[];
          maior_tensao?: number | null;
          menor_tensao?: number | null;
          diferenca_grupos?: number | null;
          o_que_encontramos?: string | null;
          recomendacao?: string | null;
          conclusao?: VoltlabLaudoConclusao | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      voltlab_testes: {
        Row: {
          id: string;
          os_id: string | null;
          laudo_id: string | null;
          laudo_numero: string | null;
          tipo_bateria: VoltlabTesteTipoBateria | null;
          quimica: VoltlabTesteQuimica | null;
          serie: number | null;
          paralelo: number | null;
          cap_nominal_ah: number | null;
          tipo_teste: VoltlabTesteTipoTeste;
          corrente_a: number | null;
          corte_v: number | null;
          limite_min: number | null;
          status: VoltlabTesteStatus;
          motivo_fim: VoltlabTesteMotivoFim | null;
          iniciado_em: string;
          finalizado_em: string | null;
          cap_mah: number | null;
          energia_wh: number | null;
          duracao_s: number | null;
          temp_max_c: number | null;
          tensao_inicial_v: number | null;
          tensao_final_v: number | null;
          corrente_media_a: number | null;
          saude_pct: number | null;
          resultado: VoltlabTesteResultado | null;
          bat_res_mohm: number | null;
          tensao_repouso_v: number | null;
          tensao_recuperacao_v: number | null;
          ir_mohm: number | null;
          queda_max_v: number | null;
          corrente_min_a: number | null;
          corrente_max_a: number | null;
          bms_cortou: boolean;
          bms_corrente_a: number | null;
          bms_tensao_v: number | null;
          degraus: [number, number][] | null;
          pulsos: VoltlabTestePulso[] | null;
          corrente_pulso_a: number | null;
          tensao_cel_inicial_v: number | null;
          carregada_no_inicio: boolean | null;
          ir_incerteza_mohm: number | null;
          queda_1c_cel_v: number | null;
          classe_resistencia: VoltlabTesteClasseResistencia | null;
          conclusoes: { texto: string; nivel: "ok" | "atencao" | "problema" | "info" }[] | null;
          pulsos_capacidade: VoltlabTestePulsoCapacidade[] | null;
          ultima_atualizacao: string;
          created_at: string;
        };
        Insert: {
          id: string;
          os_id?: string | null;
          laudo_id?: string | null;
          laudo_numero?: string | null;
          tipo_bateria?: VoltlabTesteTipoBateria | null;
          quimica?: VoltlabTesteQuimica | null;
          serie?: number | null;
          paralelo?: number | null;
          cap_nominal_ah?: number | null;
          tipo_teste?: VoltlabTesteTipoTeste;
          corrente_a?: number | null;
          corte_v?: number | null;
          limite_min?: number | null;
          status?: VoltlabTesteStatus;
          motivo_fim?: VoltlabTesteMotivoFim | null;
          iniciado_em?: string;
          finalizado_em?: string | null;
          cap_mah?: number | null;
          energia_wh?: number | null;
          duracao_s?: number | null;
          temp_max_c?: number | null;
          tensao_inicial_v?: number | null;
          tensao_final_v?: number | null;
          corrente_media_a?: number | null;
          saude_pct?: number | null;
          resultado?: VoltlabTesteResultado | null;
          bat_res_mohm?: number | null;
          tensao_repouso_v?: number | null;
          tensao_recuperacao_v?: number | null;
          ir_mohm?: number | null;
          queda_max_v?: number | null;
          corrente_min_a?: number | null;
          corrente_max_a?: number | null;
          bms_cortou?: boolean;
          bms_corrente_a?: number | null;
          bms_tensao_v?: number | null;
          degraus?: [number, number][] | null;
          pulsos?: VoltlabTestePulso[] | null;
          corrente_pulso_a?: number | null;
          tensao_cel_inicial_v?: number | null;
          carregada_no_inicio?: boolean | null;
          ir_incerteza_mohm?: number | null;
          queda_1c_cel_v?: number | null;
          classe_resistencia?: VoltlabTesteClasseResistencia | null;
          conclusoes?: { texto: string; nivel: "ok" | "atencao" | "problema" | "info" }[] | null;
          pulsos_capacidade?: VoltlabTestePulsoCapacidade[] | null;
          ultima_atualizacao?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          os_id?: string | null;
          laudo_id?: string | null;
          laudo_numero?: string | null;
          tipo_bateria?: VoltlabTesteTipoBateria | null;
          quimica?: VoltlabTesteQuimica | null;
          serie?: number | null;
          paralelo?: number | null;
          cap_nominal_ah?: number | null;
          tipo_teste?: VoltlabTesteTipoTeste;
          corrente_a?: number | null;
          corte_v?: number | null;
          limite_min?: number | null;
          status?: VoltlabTesteStatus;
          motivo_fim?: VoltlabTesteMotivoFim | null;
          iniciado_em?: string;
          finalizado_em?: string | null;
          cap_mah?: number | null;
          energia_wh?: number | null;
          duracao_s?: number | null;
          temp_max_c?: number | null;
          tensao_inicial_v?: number | null;
          tensao_final_v?: number | null;
          corrente_media_a?: number | null;
          saude_pct?: number | null;
          resultado?: VoltlabTesteResultado | null;
          bat_res_mohm?: number | null;
          tensao_repouso_v?: number | null;
          tensao_recuperacao_v?: number | null;
          ir_mohm?: number | null;
          queda_max_v?: number | null;
          corrente_min_a?: number | null;
          corrente_max_a?: number | null;
          bms_cortou?: boolean;
          bms_corrente_a?: number | null;
          bms_tensao_v?: number | null;
          degraus?: [number, number][] | null;
          pulsos?: VoltlabTestePulso[] | null;
          corrente_pulso_a?: number | null;
          tensao_cel_inicial_v?: number | null;
          carregada_no_inicio?: boolean | null;
          ir_incerteza_mohm?: number | null;
          queda_1c_cel_v?: number | null;
          classe_resistencia?: VoltlabTesteClasseResistencia | null;
          conclusoes?: { texto: string; nivel: "ok" | "atencao" | "problema" | "info" }[] | null;
          pulsos_capacidade?: VoltlabTestePulsoCapacidade[] | null;
          ultima_atualizacao?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      voltlab_testes_leituras: {
        Row: {
          id: number;
          teste_id: string;
          t_s: number;
          tensao_v: number | null;
          corrente_a: number | null;
          mah: number | null;
          wh: number | null;
          temp_c: number | null;
        };
        Insert: {
          id?: number;
          teste_id: string;
          t_s: number;
          tensao_v?: number | null;
          corrente_a?: number | null;
          mah?: number | null;
          wh?: number | null;
          temp_c?: number | null;
        };
        Update: {
          id?: number;
          teste_id?: string;
          t_s?: number;
          tensao_v?: number | null;
          corrente_a?: number | null;
          mah?: number | null;
          wh?: number | null;
          temp_c?: number | null;
        };
        Relationships: [];
      };
      voltlab_testador_comandos: {
        Row: {
          id: string;
          teste_id: string;
          tipo: VoltlabComandoTipo;
          status: VoltlabComandoStatus;
          detalhe: string | null;
          criado_por: string | null;
          criado_em: string;
          executado_em: string | null;
        };
        Insert: {
          id?: string;
          teste_id: string;
          tipo: VoltlabComandoTipo;
          status?: VoltlabComandoStatus;
          detalhe?: string | null;
          criado_por?: string | null;
          criado_em?: string;
          executado_em?: string | null;
        };
        Update: {
          id?: string;
          teste_id?: string;
          tipo?: VoltlabComandoTipo;
          status?: VoltlabComandoStatus;
          detalhe?: string | null;
          criado_por?: string | null;
          criado_em?: string;
          executado_em?: string | null;
        };
        Relationships: [];
      };
      voltlab_testador_status: {
        Row: {
          testador: string;
          online_em: string | null;
          firmware: string | null;
          rssi: number | null;
          estado: VoltlabTestadorEstado | null;
          teste_id: string | null;
          tensao_v: number | null;
          corrente_a: number | null;
        };
        Insert: {
          testador: string;
          online_em?: string | null;
          firmware?: string | null;
          rssi?: number | null;
          estado?: VoltlabTestadorEstado | null;
          teste_id?: string | null;
          tensao_v?: number | null;
          corrente_a?: number | null;
        };
        Update: {
          testador?: string;
          online_em?: string | null;
          firmware?: string | null;
          rssi?: number | null;
          estado?: VoltlabTestadorEstado | null;
          teste_id?: string | null;
          tensao_v?: number | null;
          corrente_a?: number | null;
        };
        Relationships: [];
      };
      financeiro_despesas: {
        Row: {
          id: string;
          descricao: string;
          categoria: string | null;
          valor: number;
          data: string;
          os_item_id: string | null;
          cartao: boolean;
          pago_em: string | null;
          created_at: string;
          deletado_em: string | null;
        };
        Insert: {
          id?: string;
          descricao: string;
          categoria?: string | null;
          valor?: number;
          data?: string;
          os_item_id?: string | null;
          cartao?: boolean;
          pago_em?: string | null;
          created_at?: string;
          deletado_em?: string | null;
        };
        Update: {
          id?: string;
          descricao?: string;
          categoria?: string | null;
          valor?: number;
          data?: string;
          os_item_id?: string | null;
          cartao?: boolean;
          pago_em?: string | null;
          created_at?: string;
          deletado_em?: string | null;
        };
        Relationships: [];
      };
      financeiro_ajustes_caixa: {
        Row: {
          id: string;
          descricao: string;
          valor: number;
          data: string;
          created_at: string;
          deletado_em: string | null;
        };
        Insert: {
          id?: string;
          descricao: string;
          valor?: number;
          data?: string;
          created_at?: string;
          deletado_em?: string | null;
        };
        Update: {
          id?: string;
          descricao?: string;
          valor?: number;
          data?: string;
          created_at?: string;
          deletado_em?: string | null;
        };
        Relationships: [];
      };
      financeiro_retiradas: {
        Row: {
          id: string;
          tipo: RetiradaTipo;
          descricao: string;
          loja_parceira_id: string | null;
          valor: number;
          data: string;
          created_at: string;
          deletado_em: string | null;
        };
        Insert: {
          id?: string;
          tipo?: RetiradaTipo;
          descricao: string;
          loja_parceira_id?: string | null;
          valor?: number;
          data?: string;
          created_at?: string;
          deletado_em?: string | null;
        };
        Update: {
          id?: string;
          tipo?: RetiradaTipo;
          descricao?: string;
          loja_parceira_id?: string | null;
          valor?: number;
          data?: string;
          created_at?: string;
          deletado_em?: string | null;
        };
        Relationships: [];
      };
      agenda_eventos: {
        Row: {
          id: string;
          titulo: string;
          tipo: AgendaTipo;
          cliente_id: string | null;
          os_id: string | null;
          endereco: string | null;
          data_hora_inicio: string;
          data_hora_fim: string | null;
          status: AgendaStatus;
          tecnico: string | null;
          observacoes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          titulo: string;
          tipo?: AgendaTipo;
          cliente_id?: string | null;
          os_id?: string | null;
          endereco?: string | null;
          data_hora_inicio: string;
          data_hora_fim?: string | null;
          status?: AgendaStatus;
          tecnico?: string | null;
          observacoes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          titulo?: string;
          tipo?: AgendaTipo;
          cliente_id?: string | null;
          os_id?: string | null;
          endereco?: string | null;
          data_hora_inicio?: string;
          data_hora_fim?: string | null;
          status?: AgendaStatus;
          tecnico?: string | null;
          observacoes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      tarefas: {
        Row: {
          id: string;
          titulo: string;
          descricao: string | null;
          concluida: boolean;
          data: string;
          unidade: Unidade;
          created_at: string;
        };
        Insert: {
          id?: string;
          titulo: string;
          descricao?: string | null;
          concluida?: boolean;
          data?: string;
          unidade?: Unidade;
          created_at?: string;
        };
        Update: {
          id?: string;
          titulo?: string;
          descricao?: string | null;
          concluida?: boolean;
          data?: string;
          unidade?: Unidade;
          created_at?: string;
        };
        Relationships: [];
      };
      configuracoes: {
        Row: {
          id: number;
          dashboard_mostrar_stats: boolean;
          dashboard_mostrar_agenda: boolean;
          dashboard_mostrar_os_paradas: boolean;
          dashboard_mostrar_tarefas: boolean;
          dashboard_os_parada_dias: number;
          dashboard_mostrar_pdv_hoje: boolean;
          dashboard_mostrar_fretes_pendentes: boolean;
          dashboard_mostrar_garantias_vencendo: boolean;
          dashboard_mostrar_orcamentos_pendentes: boolean;
          dashboard_mostrar_boletos_pendentes: boolean;
          dashboard_boletos_dias: number;
          nfse_ativo: boolean;
          nfse_codigo_servico: string | null;
          nfse_descricao_padrao: string;
          nfse_aliquota_iss: number | null;
          nfse_obrigatoria_cartao_pix: boolean;
          push_contas_vencer_ativo: boolean;
          push_contas_vencer_dias: number;
          push_contas_vencer_horario: string;
          push_contas_vencer_ultimo_envio: string | null;
          push_contas_vencer_ultimo_resultado: string | null;
          push_agenda_hoje_ativo: boolean;
          push_agenda_hoje_horario: string;
          push_agenda_hoje_ultimo_envio: string | null;
          push_agenda_hoje_ultimo_resultado: string | null;
          push_locacao_devolucao_ativo: boolean;
          push_locacao_devolucao_dias: number;
          push_locacao_devolucao_horario: string;
          push_locacao_devolucao_ultimo_envio: string | null;
          push_locacao_devolucao_ultimo_resultado: string | null;
          updated_at: string;
        };
        Insert: {
          id?: number;
          dashboard_mostrar_stats?: boolean;
          dashboard_mostrar_agenda?: boolean;
          dashboard_mostrar_os_paradas?: boolean;
          dashboard_mostrar_tarefas?: boolean;
          dashboard_os_parada_dias?: number;
          dashboard_mostrar_pdv_hoje?: boolean;
          dashboard_mostrar_fretes_pendentes?: boolean;
          dashboard_mostrar_garantias_vencendo?: boolean;
          dashboard_mostrar_orcamentos_pendentes?: boolean;
          dashboard_mostrar_boletos_pendentes?: boolean;
          dashboard_boletos_dias?: number;
          nfse_ativo?: boolean;
          nfse_codigo_servico?: string | null;
          nfse_descricao_padrao?: string;
          nfse_aliquota_iss?: number | null;
          nfse_obrigatoria_cartao_pix?: boolean;
          push_contas_vencer_ativo?: boolean;
          push_contas_vencer_dias?: number;
          push_contas_vencer_horario?: string;
          push_contas_vencer_ultimo_envio?: string | null;
          push_contas_vencer_ultimo_resultado?: string | null;
          push_agenda_hoje_ativo?: boolean;
          push_agenda_hoje_horario?: string;
          push_agenda_hoje_ultimo_envio?: string | null;
          push_agenda_hoje_ultimo_resultado?: string | null;
          push_locacao_devolucao_ativo?: boolean;
          push_locacao_devolucao_dias?: number;
          push_locacao_devolucao_horario?: string;
          push_locacao_devolucao_ultimo_envio?: string | null;
          push_locacao_devolucao_ultimo_resultado?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: number;
          dashboard_mostrar_stats?: boolean;
          dashboard_mostrar_agenda?: boolean;
          dashboard_mostrar_os_paradas?: boolean;
          dashboard_mostrar_tarefas?: boolean;
          dashboard_os_parada_dias?: number;
          dashboard_mostrar_pdv_hoje?: boolean;
          dashboard_mostrar_fretes_pendentes?: boolean;
          dashboard_mostrar_garantias_vencendo?: boolean;
          dashboard_mostrar_orcamentos_pendentes?: boolean;
          dashboard_mostrar_boletos_pendentes?: boolean;
          dashboard_boletos_dias?: number;
          nfse_ativo?: boolean;
          nfse_codigo_servico?: string | null;
          nfse_descricao_padrao?: string;
          nfse_aliquota_iss?: number | null;
          nfse_obrigatoria_cartao_pix?: boolean;
          push_contas_vencer_ativo?: boolean;
          push_contas_vencer_dias?: number;
          push_contas_vencer_horario?: string;
          push_contas_vencer_ultimo_envio?: string | null;
          push_contas_vencer_ultimo_resultado?: string | null;
          push_agenda_hoje_ativo?: boolean;
          push_agenda_hoje_horario?: string;
          push_agenda_hoje_ultimo_envio?: string | null;
          push_agenda_hoje_ultimo_resultado?: string | null;
          push_locacao_devolucao_ativo?: boolean;
          push_locacao_devolucao_dias?: number;
          push_locacao_devolucao_horario?: string;
          push_locacao_devolucao_ultimo_envio?: string | null;
          push_locacao_devolucao_ultimo_resultado?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      configuracoes_unidade: {
        Row: {
          unidade: Unidade;
          nome_empresa: string;
          cnpj: string | null;
          telefone: string | null;
          endereco: string | null;
          logo_url: string | null;
          garantia_prazo_dias: number;
          garantia_tipo_cobertura: string;
          garantia_texto_padrao: string | null;
          garantia_alerta_dias: number;
          garantia_logo_certificado_url: string | null;
          garantia_assinatura_digital: boolean;
          garantia_qrcode: boolean;
          etiqueta_logo_url: string | null;
          etiqueta_peca_config: EtiquetaTipoConfig;
          etiqueta_os_config: EtiquetaTipoConfig;
          etiqueta_autorizada_config: EtiquetaTipoConfig;
          etiqueta_garantia_config: EtiquetaTipoConfig;
          voltlab_faixa_verde_pct: number;
          voltlab_faixa_amarela_pct: number;
          voltlab_testador_id: string;
          updated_at: string;
        };
        Insert: {
          unidade: Unidade;
          nome_empresa?: string;
          cnpj?: string | null;
          telefone?: string | null;
          endereco?: string | null;
          logo_url?: string | null;
          garantia_prazo_dias?: number;
          garantia_tipo_cobertura?: string;
          garantia_texto_padrao?: string | null;
          garantia_alerta_dias?: number;
          garantia_logo_certificado_url?: string | null;
          garantia_assinatura_digital?: boolean;
          garantia_qrcode?: boolean;
          etiqueta_logo_url?: string | null;
          etiqueta_peca_config?: EtiquetaTipoConfig;
          etiqueta_os_config?: EtiquetaTipoConfig;
          etiqueta_autorizada_config?: EtiquetaTipoConfig;
          etiqueta_garantia_config?: EtiquetaTipoConfig;
          voltlab_faixa_verde_pct?: number;
          voltlab_faixa_amarela_pct?: number;
          voltlab_testador_id?: string;
          updated_at?: string;
        };
        Update: {
          unidade?: Unidade;
          nome_empresa?: string;
          cnpj?: string | null;
          telefone?: string | null;
          endereco?: string | null;
          logo_url?: string | null;
          garantia_prazo_dias?: number;
          garantia_tipo_cobertura?: string;
          garantia_texto_padrao?: string | null;
          garantia_alerta_dias?: number;
          garantia_logo_certificado_url?: string | null;
          garantia_assinatura_digital?: boolean;
          garantia_qrcode?: boolean;
          etiqueta_logo_url?: string | null;
          etiqueta_peca_config?: EtiquetaTipoConfig;
          etiqueta_os_config?: EtiquetaTipoConfig;
          etiqueta_autorizada_config?: EtiquetaTipoConfig;
          etiqueta_garantia_config?: EtiquetaTipoConfig;
          voltlab_faixa_verde_pct?: number;
          voltlab_faixa_amarela_pct?: number;
          voltlab_testador_id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      orcamentos: {
        Row: {
          id: string;
          numero: number;
          revisao: number;
          cliente_id: string;
          descricao: string | null;
          observacoes: string | null;
          status: OrcamentoStatus;
          desconto: number;
          data_validade: string;
          unidade: Unidade;
          // Só a VoltLab usa estes — Orçamento da Oficina é uma cotação
          // avulsa sem OS. Ver supabase/migrations/0091_voltlab_laudos_orcamentos.sql.
          os_id: string | null;
          laudo_id: string | null;
          equipamento: string | null;
          bateria_resumo: string | null;
          resumo_diagnostico: string | null;
          valor_bateria_nova: number | null;
          prazo_execucao: string | null;
          garantia: string | null;
          forma_pagamento: string | null;
          retirada_envio: string | null;
          importado_os_em: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          revisao?: number;
          id?: string;
          numero?: number;
          cliente_id: string;
          descricao?: string | null;
          observacoes?: string | null;
          status?: OrcamentoStatus;
          desconto?: number;
          data_validade?: string;
          unidade?: Unidade;
          os_id?: string | null;
          laudo_id?: string | null;
          equipamento?: string | null;
          bateria_resumo?: string | null;
          resumo_diagnostico?: string | null;
          valor_bateria_nova?: number | null;
          prazo_execucao?: string | null;
          garantia?: string | null;
          forma_pagamento?: string | null;
          retirada_envio?: string | null;
          importado_os_em?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          revisao?: number;
          id?: string;
          numero?: number;
          cliente_id?: string;
          descricao?: string | null;
          observacoes?: string | null;
          status?: OrcamentoStatus;
          desconto?: number;
          data_validade?: string;
          unidade?: Unidade;
          os_id?: string | null;
          laudo_id?: string | null;
          equipamento?: string | null;
          bateria_resumo?: string | null;
          resumo_diagnostico?: string | null;
          valor_bateria_nova?: number | null;
          prazo_execucao?: string | null;
          garantia?: string | null;
          forma_pagamento?: string | null;
          retirada_envio?: string | null;
          importado_os_em?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      orcamento_itens: {
        Row: {
          id: string;
          orcamento_id: string;
          descricao: string;
          tipo: OrcamentoItemTipo;
          quantidade: number;
          valor_unitario: number;
          unidade: Unidade;
          peca_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          orcamento_id: string;
          descricao: string;
          tipo?: OrcamentoItemTipo;
          quantidade?: number;
          valor_unitario?: number;
          // Preenchido sozinho por trigger a partir da orcamentos (orcamento_id).
          unidade?: Unidade;
          peca_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          orcamento_id?: string;
          descricao?: string;
          tipo?: OrcamentoItemTipo;
          quantidade?: number;
          valor_unitario?: number;
          unidade?: Unidade;
          peca_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      prestadores_frete: {
        Row: {
          id: string;
          nome: string;
          telefone: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          telefone?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          telefone?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      fretes: {
        Row: {
          id: string;
          os_id: string;
          prestador_id: string | null;
          valor_custo: number;
          status: FreteStatus;
          tipo: FreteTipo;
          data_pagamento: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          os_id: string;
          prestador_id?: string | null;
          valor_custo?: number;
          status?: FreteStatus;
          tipo?: FreteTipo;
          data_pagamento?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          os_id?: string;
          prestador_id?: string | null;
          valor_custo?: number;
          status?: FreteStatus;
          tipo?: FreteTipo;
          data_pagamento?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          endpoint?: string;
          p256dh?: string;
          auth?: string;
          user_agent?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      locacao_icones: {
        Row: {
          id: string;
          nome: string;
          arquivo_url: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          arquivo_url: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          arquivo_url?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      locacao_veiculos: {
        Row: {
          id: string;
          tipo: LocacaoVeiculoTipo;
          marca: string;
          modelo: string;
          cor: string | null;
          chassi: string;
          status: LocacaoVeiculoStatus;
          valor_diaria: number | null;
          observacoes: string | null;
          foto_url: string | null;
          km_atual: number | null;
          tipo_contrato: LocacaoTipoContrato;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tipo: LocacaoVeiculoTipo;
          marca: string;
          modelo: string;
          cor?: string | null;
          chassi: string;
          status?: LocacaoVeiculoStatus;
          valor_diaria?: number | null;
          observacoes?: string | null;
          foto_url?: string | null;
          km_atual?: number | null;
          tipo_contrato?: LocacaoTipoContrato;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tipo?: LocacaoVeiculoTipo;
          marca?: string;
          modelo?: string;
          cor?: string | null;
          chassi?: string;
          status?: LocacaoVeiculoStatus;
          valor_diaria?: number | null;
          observacoes?: string | null;
          foto_url?: string | null;
          km_atual?: number | null;
          tipo_contrato?: LocacaoTipoContrato;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      locacao_clientes: {
        Row: {
          id: string;
          nome: string;
          cpf: string | null;
          telefone: string | null;
          observacoes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          cpf?: string | null;
          telefone?: string | null;
          observacoes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          cpf?: string | null;
          telefone?: string | null;
          observacoes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      locacao_alugueis: {
        Row: {
          id: string;
          numero: number;
          veiculo_id: string;
          cliente_id: string;
          data_retirada: string;
          data_prevista_devolucao: string;
          data_devolucao_real: string | null;
          valor: number;
          forma_pagamento: LocacaoFormaPagamento;
          status_pagamento: LocacaoStatusPagamento;
          valor_pago: number;
          data_pagamento: string | null;
          km_inicio: number | null;
          km_fim: number | null;
          observacoes: string | null;
          diarias_extras_atraso: number;
          aceite_online_em: string | null;
          aceite_online_nome: string | null;
          aceite_online_telefone: string | null;
          aceite_online_ip: string | null;
          aceite_online_user_agent: string | null;
          aceite_online_fuso_horario: string | null;
          aceite_online_latitude: number | null;
          aceite_online_longitude: number | null;
          contrato_codigo_confirmacao: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          numero?: number;
          veiculo_id: string;
          cliente_id: string;
          data_retirada?: string;
          data_prevista_devolucao: string;
          data_devolucao_real?: string | null;
          valor?: number;
          forma_pagamento: LocacaoFormaPagamento;
          status_pagamento?: LocacaoStatusPagamento;
          valor_pago?: number;
          data_pagamento?: string | null;
          km_inicio?: number | null;
          km_fim?: number | null;
          observacoes?: string | null;
          diarias_extras_atraso?: number;
          aceite_online_em?: string | null;
          aceite_online_nome?: string | null;
          aceite_online_telefone?: string | null;
          aceite_online_ip?: string | null;
          aceite_online_user_agent?: string | null;
          aceite_online_fuso_horario?: string | null;
          aceite_online_latitude?: number | null;
          aceite_online_longitude?: number | null;
          contrato_codigo_confirmacao?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          numero?: number;
          veiculo_id?: string;
          cliente_id?: string;
          data_retirada?: string;
          data_prevista_devolucao?: string;
          data_devolucao_real?: string | null;
          valor?: number;
          forma_pagamento?: LocacaoFormaPagamento;
          status_pagamento?: LocacaoStatusPagamento;
          valor_pago?: number;
          data_pagamento?: string | null;
          km_inicio?: number | null;
          km_fim?: number | null;
          observacoes?: string | null;
          diarias_extras_atraso?: number;
          aceite_online_em?: string | null;
          aceite_online_nome?: string | null;
          aceite_online_telefone?: string | null;
          aceite_online_ip?: string | null;
          aceite_online_user_agent?: string | null;
          aceite_online_fuso_horario?: string | null;
          aceite_online_latitude?: number | null;
          aceite_online_longitude?: number | null;
          contrato_codigo_confirmacao?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      locacao_renovacoes: {
        Row: {
          id: string;
          aluguel_id: string;
          token: string;
          dias_adicionais: number;
          valor_adicional: number;
          nova_data_devolucao: string;
          status: string;
          expira_em: string;
          aceita_em: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          aluguel_id: string;
          token?: string;
          dias_adicionais: number;
          valor_adicional: number;
          nova_data_devolucao: string;
          status?: string;
          expira_em: string;
          aceita_em?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          aluguel_id?: string;
          token?: string;
          dias_adicionais?: number;
          valor_adicional?: number;
          nova_data_devolucao?: string;
          status?: string;
          expira_em?: string;
          aceita_em?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      locacao_dispositivos: {
        Row: {
          id: string;
          veiculo_id: string | null;
          numero_carrinho: number;
          nome: string | null;
          device_token: string;
          firmware_versao: string | null;
          ultima_conexao: string | null;
          tensao_bateria: number | null;
          horimetro_minutos: number;
          contador_15min: number;
          contador_5min: number;
          contador_livre: number;
          fila_pendente: number;
          comando: LocacaoComandoDispositivo | null;
          comando_id: number | null;
          comando_criado_em: string | null;
          comando_executado_em: string | null;
          comando_ultimo: string | null;
          em_uso: boolean;
          manutencao_horimetro_min: number;
          manutencao_em: string | null;
          tipo_bateria: LocacaoTipoBateria;
          bateria_minima: number | null;
          bateria_aviso: number | null;
          carga_habilitada: boolean;
          carga_tela: LocacaoCargaTela;
          carga_queda_v: number;
          carga_queda_s: number;
          carga_retomar: boolean;
          carga_cheia_v: number;
          carregando: boolean;
          carregando_desde: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          veiculo_id?: string | null;
          numero_carrinho: number;
          nome?: string | null;
          device_token?: string;
          firmware_versao?: string | null;
          ultima_conexao?: string | null;
          tensao_bateria?: number | null;
          horimetro_minutos?: number;
          contador_15min?: number;
          contador_5min?: number;
          contador_livre?: number;
          fila_pendente?: number;
          comando?: LocacaoComandoDispositivo | null;
          comando_id?: number | null;
          comando_criado_em?: string | null;
          comando_executado_em?: string | null;
          comando_ultimo?: string | null;
          em_uso?: boolean;
          manutencao_horimetro_min?: number;
          manutencao_em?: string | null;
          tipo_bateria?: LocacaoTipoBateria;
          bateria_minima?: number | null;
          bateria_aviso?: number | null;
          carga_habilitada?: boolean;
          carga_tela?: LocacaoCargaTela;
          carga_queda_v?: number;
          carga_queda_s?: number;
          carga_retomar?: boolean;
          carga_cheia_v?: number;
          carregando?: boolean;
          carregando_desde?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          veiculo_id?: string | null;
          numero_carrinho?: number;
          nome?: string | null;
          device_token?: string;
          firmware_versao?: string | null;
          ultima_conexao?: string | null;
          tensao_bateria?: number | null;
          horimetro_minutos?: number;
          contador_15min?: number;
          contador_5min?: number;
          contador_livre?: number;
          fila_pendente?: number;
          comando?: LocacaoComandoDispositivo | null;
          comando_id?: number | null;
          comando_criado_em?: string | null;
          comando_executado_em?: string | null;
          comando_ultimo?: string | null;
          em_uso?: boolean;
          manutencao_horimetro_min?: number;
          manutencao_em?: string | null;
          tipo_bateria?: LocacaoTipoBateria;
          bateria_minima?: number | null;
          bateria_aviso?: number | null;
          carga_habilitada?: boolean;
          carga_tela?: LocacaoCargaTela;
          carga_queda_v?: number;
          carga_queda_s?: number;
          carga_retomar?: boolean;
          carga_cheia_v?: number;
          carregando?: boolean;
          carregando_desde?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      carrinho_cargas: {
        Row: {
          id: string;
          carrinho_id: string;
          uid: string;
          iniciado_em: string | null;
          finalizado_em: string | null;
          minutos: number;
          tensao_inicio: number | null;
          tensao_fim: number | null;
          motivo: LocacaoCargaMotivo;
          recebido_em: string;
        };
        Insert: {
          id?: string;
          carrinho_id: string;
          uid: string;
          iniciado_em?: string | null;
          finalizado_em?: string | null;
          minutos: number;
          tensao_inicio?: number | null;
          tensao_fim?: number | null;
          motivo: LocacaoCargaMotivo;
          recebido_em?: string;
        };
        Update: {
          id?: string;
          carrinho_id?: string;
          uid?: string;
          iniciado_em?: string | null;
          finalizado_em?: string | null;
          minutos?: number;
          tensao_inicio?: number | null;
          tensao_fim?: number | null;
          motivo?: LocacaoCargaMotivo;
          recebido_em?: string;
        };
        Relationships: [];
      };
      locacao_dispositivo_comandos: {
        Row: {
          id: number;
          dispositivo_id: string;
          comando: LocacaoComandoDispositivo;
          criado_em: string;
          executado_em: string | null;
        };
        Insert: {
          id: number;
          dispositivo_id: string;
          comando: LocacaoComandoDispositivo;
          criado_em?: string;
          executado_em?: string | null;
        };
        Update: {
          id?: number;
          dispositivo_id?: string;
          comando?: LocacaoComandoDispositivo;
          criado_em?: string;
          executado_em?: string | null;
        };
        Relationships: [];
      };
      locacao_dispositivo_redes: {
        Row: {
          id: string;
          ssid: string;
          senha: string;
          ativo: boolean;
          ordem: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          ssid: string;
          senha?: string;
          ativo?: boolean;
          ordem?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          ssid?: string;
          senha?: string;
          ativo?: boolean;
          ordem?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      locacao_dispositivo_sessoes: {
        Row: {
          id: string;
          dispositivo_id: string;
          uid: string;
          cartao_tipo: LocacaoCartaoTipo;
          iniciado_em: string | null;
          finalizado_em: string | null;
          minutos: number;
          minutos_liberados: number;
          motivo_termino: LocacaoMotivoTerminoSessao;
          quedas_energia: number;
          qtd_15min: number;
          qtd_5min: number;
          valor: number;
          entrada_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          dispositivo_id: string;
          uid: string;
          cartao_tipo: LocacaoCartaoTipo;
          iniciado_em?: string | null;
          finalizado_em?: string | null;
          minutos: number;
          minutos_liberados?: number;
          motivo_termino: LocacaoMotivoTerminoSessao;
          quedas_energia?: number;
          qtd_15min?: number;
          qtd_5min?: number;
          valor?: number;
          entrada_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          dispositivo_id?: string;
          uid?: string;
          cartao_tipo?: LocacaoCartaoTipo;
          iniciado_em?: string | null;
          finalizado_em?: string | null;
          minutos?: number;
          minutos_liberados?: number;
          motivo_termino?: LocacaoMotivoTerminoSessao;
          quedas_energia?: number;
          qtd_15min?: number;
          qtd_5min?: number;
          valor?: number;
          entrada_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      locacao_dispositivo_config: {
        Row: {
          id: number;
          minutos_cartao_15min: number;
          minutos_cartao_5min: number;
          firmware_versao_alvo: string | null;
          firmware_url: string | null;
          preco_cartao_15min: number;
          preco_cartao_5min: number;
          preco_livre_hora: number;
          bateria_minima: number;
          bateria_aviso: number;
          tempo_max_min: number;
          livre_max_min: number;
          horas_manutencao: number;
          pausa_max_min: number;
          updated_at: string;
        };
        Insert: {
          id?: number;
          minutos_cartao_15min?: number;
          minutos_cartao_5min?: number;
          firmware_versao_alvo?: string | null;
          firmware_url?: string | null;
          preco_cartao_15min?: number;
          preco_cartao_5min?: number;
          preco_livre_hora?: number;
          bateria_minima?: number;
          bateria_aviso?: number;
          tempo_max_min?: number;
          livre_max_min?: number;
          horas_manutencao?: number;
          pausa_max_min?: number;
          updated_at?: string;
        };
        Update: {
          id?: number;
          minutos_cartao_15min?: number;
          minutos_cartao_5min?: number;
          firmware_versao_alvo?: string | null;
          firmware_url?: string | null;
          preco_cartao_15min?: number;
          preco_cartao_5min?: number;
          preco_livre_hora?: number;
          bateria_minima?: number;
          bateria_aviso?: number;
          tempo_max_min?: number;
          livre_max_min?: number;
          horas_manutencao?: number;
          pausa_max_min?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      locacao_despesas: {
        Row: {
          id: string;
          data: string;
          descricao: string;
          categoria: string | null;
          fornecedor: string | null;
          forma_pagamento: LocacaoFormaPagamento | null;
          valor: number;
          veiculo_id: string | null;
          km: number | null;
          observacoes: string | null;
          origem: LocacaoOrigem;
          frete_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          data?: string;
          descricao: string;
          categoria?: string | null;
          fornecedor?: string | null;
          forma_pagamento?: LocacaoFormaPagamento | null;
          valor?: number;
          veiculo_id?: string | null;
          km?: number | null;
          observacoes?: string | null;
          origem?: LocacaoOrigem;
          frete_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          data?: string;
          descricao?: string;
          categoria?: string | null;
          fornecedor?: string | null;
          forma_pagamento?: LocacaoFormaPagamento | null;
          valor?: number;
          veiculo_id?: string | null;
          km?: number | null;
          observacoes?: string | null;
          origem?: LocacaoOrigem;
          frete_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      locacao_config: {
        Row: {
          id: number;
          saldo_inicial: number;
          data_inicio_caixa: string | null;
          extensao_atraso_ativo: boolean;
          extensao_atraso_horas: number;
          locadora_razao_social: string;
          locadora_cnpj: string;
          locadora_endereco: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          saldo_inicial?: number;
          data_inicio_caixa?: string | null;
          extensao_atraso_ativo?: boolean;
          extensao_atraso_horas?: number;
          locadora_razao_social?: string;
          locadora_cnpj?: string;
          locadora_endereco?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          saldo_inicial?: number;
          data_inicio_caixa?: string | null;
          extensao_atraso_ativo?: boolean;
          extensao_atraso_horas?: number;
          locadora_razao_social?: string;
          locadora_cnpj?: string;
          locadora_endereco?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      locacao_ajustes_caixa: {
        Row: {
          id: string;
          data: string;
          motivo: string;
          valor: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          data?: string;
          motivo: string;
          valor: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          data?: string;
          motivo?: string;
          valor?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      locacao_outras_entradas: {
        Row: {
          id: string;
          data: string;
          descricao: string;
          categoria: string | null;
          forma_pagamento: LocacaoFormaPagamento | null;
          valor: number;
          observacoes: string | null;
          origem: LocacaoOrigem;
          os_pagamento_id: string | null;
          venda_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          data?: string;
          descricao: string;
          categoria?: string | null;
          forma_pagamento?: LocacaoFormaPagamento | null;
          valor?: number;
          observacoes?: string | null;
          origem?: LocacaoOrigem;
          os_pagamento_id?: string | null;
          venda_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          data?: string;
          descricao?: string;
          categoria?: string | null;
          forma_pagamento?: LocacaoFormaPagamento | null;
          valor?: number;
          observacoes?: string | null;
          origem?: LocacaoOrigem;
          os_pagamento_id?: string | null;
          venda_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      locacao_aluguel_pagamentos: {
        Row: {
          id: string;
          aluguel_id: string;
          forma_pagamento: LocacaoFormaPagamento;
          valor: number;
          data: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          aluguel_id: string;
          forma_pagamento: LocacaoFormaPagamento;
          valor?: number;
          data?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          aluguel_id?: string;
          forma_pagamento?: LocacaoFormaPagamento;
          valor?: number;
          data?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      locacao_caucoes: {
        Row: {
          id: string;
          aluguel_id: string;
          valor: number;
          forma_pagamento: LocacaoCaucaoFormaPagamento;
          id_transacao: string | null;
          pago_em: string;
          devolvido_em: string | null;
          valor_devolvido: number | null;
          motivo_retencao: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          aluguel_id: string;
          valor?: number;
          forma_pagamento: LocacaoCaucaoFormaPagamento;
          id_transacao?: string | null;
          pago_em?: string;
          devolvido_em?: string | null;
          valor_devolvido?: number | null;
          motivo_retencao?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          aluguel_id?: string;
          valor?: number;
          forma_pagamento?: LocacaoCaucaoFormaPagamento;
          id_transacao?: string | null;
          pago_em?: string;
          devolvido_em?: string | null;
          valor_devolvido?: number | null;
          motivo_retencao?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      pessoal_renda: {
        Row: {
          id: string;
          mes: string;
          descricao: string;
          categoria: PessoalRendaCategoria;
          valor_previsto: number;
          valor_real: number | null;
          created_at: string;
          deletado_em: string | null;
        };
        Insert: {
          id?: string;
          mes: string;
          descricao: string;
          categoria?: PessoalRendaCategoria;
          valor_previsto?: number;
          valor_real?: number | null;
          created_at?: string;
          deletado_em?: string | null;
        };
        Update: {
          id?: string;
          mes?: string;
          descricao?: string;
          categoria?: PessoalRendaCategoria;
          valor_previsto?: number;
          valor_real?: number | null;
          created_at?: string;
          deletado_em?: string | null;
        };
        Relationships: [];
      };
      pessoal_itens_mes: {
        Row: {
          id: string;
          mes: string;
          secao: PessoalItemSecao;
          descricao: string;
          grupo: string | null;
          forma_pagamento: string | null;
          valor_previsto: number;
          valor_real: number | null;
          pago_em: string | null;
          eh_fixa: boolean;
          created_at: string;
          deletado_em: string | null;
        };
        Insert: {
          id?: string;
          mes: string;
          secao: PessoalItemSecao;
          descricao: string;
          grupo?: string | null;
          forma_pagamento?: string | null;
          valor_previsto?: number;
          valor_real?: number | null;
          pago_em?: string | null;
          eh_fixa?: boolean;
          created_at?: string;
          deletado_em?: string | null;
        };
        Update: {
          id?: string;
          mes?: string;
          secao?: PessoalItemSecao;
          descricao?: string;
          grupo?: string | null;
          forma_pagamento?: string | null;
          valor_previsto?: number;
          valor_real?: number | null;
          pago_em?: string | null;
          eh_fixa?: boolean;
          created_at?: string;
          deletado_em?: string | null;
        };
        Relationships: [];
      };
      pessoal_cartoes: {
        Row: {
          id: string;
          nome: string;
          ativo: boolean;
          excluido_a_partir_mes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          ativo?: boolean;
          excluido_a_partir_mes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          ativo?: boolean;
          excluido_a_partir_mes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      pessoal_cartao_lancamentos: {
        Row: {
          id: string;
          cartao_id: string;
          compra_id: string;
          mes: string;
          categoria: PessoalCartaoCategoria;
          descricao: string;
          parcela_atual: number;
          parcela_total: number;
          valor_previsto: number;
          valor_real: number | null;
          eh_fixa: boolean;
          repassado_em: string | null;
          created_at: string;
          deletado_em: string | null;
        };
        Insert: {
          id?: string;
          cartao_id: string;
          compra_id?: string;
          mes: string;
          categoria: PessoalCartaoCategoria;
          descricao: string;
          parcela_atual?: number;
          parcela_total?: number;
          valor_previsto?: number;
          valor_real?: number | null;
          eh_fixa?: boolean;
          repassado_em?: string | null;
          created_at?: string;
          deletado_em?: string | null;
        };
        Update: {
          id?: string;
          cartao_id?: string;
          compra_id?: string;
          mes?: string;
          categoria?: PessoalCartaoCategoria;
          descricao?: string;
          parcela_atual?: number;
          parcela_total?: number;
          valor_previsto?: number;
          valor_real?: number | null;
          eh_fixa?: boolean;
          repassado_em?: string | null;
          created_at?: string;
          deletado_em?: string | null;
        };
        Relationships: [];
      };
      pessoal_cartao_faturas: {
        Row: {
          id: string;
          cartao_id: string;
          mes: string;
          pago_em: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          cartao_id: string;
          mes: string;
          pago_em: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          cartao_id?: string;
          mes?: string;
          pago_em?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          role: KidsRole;
          nome: string | null;
          ativo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role?: KidsRole;
          nome?: string | null;
          ativo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          role?: KidsRole;
          nome?: string | null;
          ativo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      kids_carrinhos: {
        Row: {
          id: string;
          nome: string;
          tem_rastreador: boolean;
          ativo: boolean;
          ordem: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          tem_rastreador?: boolean;
          ativo?: boolean;
          ordem?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          tem_rastreador?: boolean;
          ativo?: boolean;
          ordem?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      kids_precos: {
        Row: {
          id: string;
          tempo_min: number;
          valor: number;
          ativo: boolean;
          ordem: number;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tempo_min: number;
          valor: number;
          ativo?: boolean;
          ordem?: number;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tempo_min?: number;
          valor?: number;
          ativo?: boolean;
          ordem?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      kids_pagamentos: {
        Row: {
          id: string;
          operador_id: string;
          tempo_min: number;
          valor: number;
          forma_pagamento: KidsFormaPagamento;
          status: KidsStatusPagamento;
          pagamento_manual: boolean;
          provedor_pagamento_id: string | null;
          pix_copia_cola: string | null;
          pix_qr_base64: string | null;
          pix_expira_em: string | null;
          valor_pix: number | null;
          valor_outro: number | null;
          forma_outro: Exclude<KidsFormaPagamento, "pix" | "misto" | "cartao"> | null;
          created_at: string;
          pago_em: string | null;
          motivo_cancelamento: string | null;
          evento_id: string | null;
          carrinho_id: string | null;
          itens: unknown;
          provedor_order_id: string | null;
          terminal_id: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          operador_id: string;
          tempo_min: number;
          valor: number;
          forma_pagamento: KidsFormaPagamento;
          status?: KidsStatusPagamento;
          pagamento_manual?: boolean;
          provedor_pagamento_id?: string | null;
          pix_copia_cola?: string | null;
          pix_qr_base64?: string | null;
          pix_expira_em?: string | null;
          valor_pix?: number | null;
          valor_outro?: number | null;
          forma_outro?: Exclude<KidsFormaPagamento, "pix" | "misto" | "cartao"> | null;
          created_at?: string;
          pago_em?: string | null;
          motivo_cancelamento?: string | null;
          evento_id?: string | null;
          carrinho_id?: string | null;
          itens?: unknown;
          provedor_order_id?: string | null;
          terminal_id?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          operador_id?: string;
          tempo_min?: number;
          valor?: number;
          forma_pagamento?: KidsFormaPagamento;
          status?: KidsStatusPagamento;
          pagamento_manual?: boolean;
          provedor_pagamento_id?: string | null;
          pix_copia_cola?: string | null;
          pix_qr_base64?: string | null;
          pix_expira_em?: string | null;
          valor_pix?: number | null;
          valor_outro?: number | null;
          forma_outro?: Exclude<KidsFormaPagamento, "pix" | "misto" | "cartao"> | null;
          created_at?: string;
          pago_em?: string | null;
          motivo_cancelamento?: string | null;
          evento_id?: string | null;
          carrinho_id?: string | null;
          itens?: unknown;
          provedor_order_id?: string | null;
          terminal_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      kids_terminais: {
        Row: {
          id: string;
          nome: string;
          store_id: string | null;
          pos_id: string | null;
          terminal_id: string | null;
          modo: KidsTerminalModo;
          ativo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          store_id?: string | null;
          pos_id?: string | null;
          terminal_id?: string | null;
          modo?: KidsTerminalModo;
          ativo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          store_id?: string | null;
          pos_id?: string | null;
          terminal_id?: string | null;
          modo?: KidsTerminalModo;
          ativo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      kids_pix_webhooks: {
        Row: {
          id: string;
          recebido_em: string;
          provedor_pagamento_id: string | null;
          payload: unknown;
          processado: boolean;
          erro: string | null;
        };
        Insert: {
          id?: string;
          recebido_em?: string;
          provedor_pagamento_id?: string | null;
          payload: unknown;
          processado?: boolean;
          erro?: string | null;
        };
        Update: {
          id?: string;
          recebido_em?: string;
          provedor_pagamento_id?: string | null;
          payload?: unknown;
          processado?: boolean;
          erro?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      vw_garantias: {
        Row: {
          os_id: string;
          numero: number;
          cliente_id: string;
          cliente_nome: string;
          equipamento_id: string | null;
          equipamento_tipo: string | null;
          equipamento_marca: string | null;
          unidade: Unidade;
          data_finalizacao: string;
          data_inicio_garantia: string;
          garantia_dias: number;
          data_expiracao: string;
          dias_restantes: number;
          status_garantia: GarantiaStatus;
        };
        Relationships: [];
      };
      locacao_carrinhos_faturamento_diario: {
        Row: {
          dia: string;
          dispositivo_id: string;
          numero_carrinho: number;
          alugueis: number;
          alugueis_livre: number;
          cartoes_15min: number;
          cartoes_5min: number;
          minutos_rodados: number;
          valor_total: number;
          valor_sem_lancamento: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      dispositivo_heartbeat: {
        Args: {
          p_device_token: string;
          p_firmware_versao: string | null;
          p_tensao_bateria: number | null;
          p_horimetro_minutos: number;
          p_contador_15min: number;
          p_contador_5min: number;
          p_contador_livre: number;
          p_fila_pendente: number;
        };
        Returns: {
          minutos_cartao_15min: number;
          minutos_cartao_5min: number;
          firmware_versao_alvo: string | null;
          firmware_url: string | null;
        }[];
      };
      dispositivo_heartbeat_v2: {
        Args: {
          p_device_token: string;
          p_firmware_versao: string | null;
          p_tensao_bateria: number | null;
          p_horimetro_minutos: number;
          p_contador_15min: number;
          p_contador_5min: number;
          p_contador_livre: number;
          p_fila_pendente: number;
          p_comando_executado: number | null;
          p_em_uso: boolean | null;
        };
        Returns: {
          minutos_cartao_15min: number;
          minutos_cartao_5min: number;
          firmware_versao_alvo: string | null;
          firmware_url: string | null;
          tempo_max_min: number;
          livre_max_min: number;
          bateria_minima: number;
          bateria_aviso: number;
          comando: LocacaoComandoDispositivo | null;
          comando_id: number | null;
        }[];
      };
      dispositivo_heartbeat_v3: {
        Args: {
          p_device_token: string;
          p_firmware_versao: string | null;
          p_tensao_bateria: number | null;
          p_horimetro_minutos: number;
          p_contador_15min: number;
          p_contador_5min: number;
          p_contador_livre: number;
          p_fila_pendente: number;
          p_comando_executado: number | null;
          p_em_uso: boolean | null;
        };
        Returns: {
          minutos_cartao_15min: number;
          minutos_cartao_5min: number;
          firmware_versao_alvo: string | null;
          firmware_url: string | null;
          tempo_max_min: number;
          livre_max_min: number;
          bateria_minima: number;
          bateria_aviso: number;
          comando: LocacaoComandoDispositivo | null;
          comando_id: number | null;
          redes: unknown;
          redes_hash: string;
          pausa_max_min: number;
          tipo_bateria: LocacaoTipoBateria | null;
        }[];
      };
      dispositivo_registrar_sessao: {
        Args: {
          p_device_token: string;
          p_uid: string;
          p_cartao_tipo: LocacaoCartaoTipo;
          p_iniciado_em: string | null;
          p_finalizado_em: string | null;
          p_minutos: number;
          p_minutos_liberados: number;
          p_motivo_termino: LocacaoMotivoTerminoSessao;
          p_quedas_energia: number;
        };
        Returns: undefined;
      };
      dispositivo_registrar_sessao_v2: {
        Args: {
          p_device_token: string;
          p_uid: string;
          p_cartao_tipo: LocacaoCartaoTipo;
          p_iniciado_em: string | null;
          p_finalizado_em: string | null;
          p_minutos: number;
          p_minutos_liberados: number;
          p_motivo_termino: LocacaoMotivoTerminoSessao;
          p_quedas_energia: number;
          p_qtd_15min: number;
          p_qtd_5min: number;
        };
        Returns: undefined;
      };
      locacao_carrinho_valor: {
        Args: {
          p_cartao_tipo: LocacaoCartaoTipo;
          p_qtd_15min: number | null;
          p_qtd_5min: number | null;
          p_minutos: number | null;
        };
        Returns: number;
      };
      dispositivo_enviar_comando: {
        Args: { p_dispositivo_id: string; p_comando: LocacaoComandoDispositivo };
        Returns: number;
      };
      incrementar_quantidade_peca: {
        Args: { p_peca_id: string; p_delta: number };
        Returns: undefined;
      };
      registrar_tentativa_consulta_garantia: {
        Args: { p_ip: string };
        Returns: boolean;
      };
      processar_extensao_alugueis_atrasados: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      verificar_garantia: {
        Args: { p_os_id: string };
        Returns: {
          numero: number;
          equipamento_tipo: string | null;
          equipamento_marca: string | null;
          data_finalizacao: string;
          data_expiracao: string;
          status_garantia: GarantiaStatus;
          nome_empresa: string;
          logo_url: string | null;
        }[];
      };
      obter_laudo_publico: {
        Args: { p_token: string };
        Returns: {
          numero: number | null;
          avulso_numero: number | null;
          nome_empresa: string | null;
          logo_url: string | null;
          teste_id: string | null;
          tipo_teste: string | null;
          finalizado_em: string | null;
          tipo_bateria: string | null;
          quimica: string | null;
          serie: number | null;
          paralelo: number | null;
          cap_nominal_ah: number | null;
          cap_mah: number | null;
          energia_wh: number | null;
          duracao_s: number | null;
          temp_max_c: number | null;
          saude_pct: number | null;
          resultado: string | null;
          bat_res_mohm: number | null;
          tensao_cel_inicial_v: number | null;
          carregada_no_inicio: boolean | null;
          ir_mohm: number | null;
          ir_incerteza_mohm: number | null;
          queda_1c_cel_v: number | null;
          classe_resistencia: string | null;
          queda_max_v: number | null;
          tensao_repouso_v: number | null;
          tensao_recuperacao_v: number | null;
          corrente_min_a: number | null;
          corrente_max_a: number | null;
          bms_cortou: boolean | null;
          bms_corrente_a: number | null;
          bms_tensao_v: number | null;
          conclusoes: unknown;
          degraus: unknown;
          pulsos: unknown;
          pulsos_capacidade: unknown;
          curva: unknown;
        }[];
      };
      dados_publicos_empresa: {
        Args: Record<string, never>;
        Returns: {
          nome_empresa: string;
          telefone: string | null;
          endereco: string | null;
          logo_url: string | null;
          garantia_prazo_dias: number;
        }[];
      };
      consultar_garantias_por_telefone: {
        Args: { p_telefone: string; p_ip: string };
        Returns: {
          os_id: string;
          numero: number;
          equipamento_tipo: string | null;
          equipamento_marca: string | null;
          data_finalizacao: string;
          data_expiracao: string;
          status_garantia: GarantiaStatus;
        }[];
      };
      verificar_contrato_locacao: {
        Args: { p_aluguel_id: string };
        Returns: {
          numero: number;
          cliente_nome: string;
          cliente_cpf: string | null;
          cliente_telefone: string | null;
          veiculo_tipo: string;
          veiculo_marca: string;
          veiculo_modelo: string;
          veiculo_cor: string | null;
          veiculo_chassi: string;
          veiculo_tipo_contrato: string;
          data_retirada: string;
          data_prevista_devolucao: string;
          valor: number;
          forma_pagamento: string;
          status_pagamento: string;
          observacoes: string | null;
          locadora_razao_social: string | null;
          locadora_cnpj: string | null;
          locadora_endereco: string | null;
          codigo_confirmacao_necessario: boolean;
          caucao_valor: number | null;
          caucao_forma_pagamento: string | null;
          caucao_pago_em: string | null;
          caucao_devolvido_em: string | null;
          caucao_valor_devolvido: number | null;
        }[];
      };
      gerar_codigo_confirmacao_contrato: {
        Args: { p_aluguel_id: string };
        Returns: string;
      };
      obter_renovacao_locacao: {
        Args: { p_token: string };
        Returns: {
          numero: number;
          cliente_nome: string;
          veiculo_marca: string;
          veiculo_modelo: string;
          data_atual_devolucao: string;
          dias_adicionais: number;
          valor_adicional: number;
          nova_data_devolucao: string;
          valor_atual: number;
          status: string;
        }[];
      };
      aceitar_renovacao_locacao: {
        Args: { p_token: string };
        Returns: { sucesso: boolean; mensagem: string }[];
      };
      obter_contrato_aceite: {
        Args: { p_aluguel_id: string };
        Returns: {
          numero: number;
          cliente_nome: string;
          status_pagamento: string;
          valor: number;
          valor_pago: number;
          aceite_online_em: string | null;
          aceite_online_nome: string | null;
        }[];
      };
      obter_contrato_aceite_completo: {
        Args: { p_aluguel_id: string };
        Returns: {
          numero: number;
          cliente_nome: string;
          status_pagamento: string;
          valor: number;
          valor_pago: number;
          aceite_online_em: string | null;
          aceite_online_nome: string | null;
          aceite_online_telefone: string | null;
          aceite_online_ip: string | null;
          aceite_online_user_agent: string | null;
        }[];
      };
      obter_contrato_aceite_completo_v2: {
        Args: { p_aluguel_id: string };
        Returns: {
          numero: number;
          cliente_nome: string;
          status_pagamento: string;
          valor: number;
          valor_pago: number;
          aceite_online_em: string | null;
          aceite_online_nome: string | null;
          aceite_online_telefone: string | null;
          aceite_online_ip: string | null;
          aceite_online_user_agent: string | null;
          aceite_online_fuso_horario: string | null;
          aceite_online_latitude: number | null;
          aceite_online_longitude: number | null;
        }[];
      };
      aceitar_contrato_locacao: {
        Args: {
          p_aluguel_id: string;
          p_nome: string;
          p_telefone: string;
          p_ip: string;
          p_user_agent: string;
          p_fuso_horario: string;
          p_latitude: number | null;
          p_longitude: number | null;
          p_codigo?: string | null;
        };
        Returns: { sucesso: boolean; mensagem: string }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
