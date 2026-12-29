// Texto do contrato de locação (VoltCity) — fonte única usada tanto no PDF
// de 1 página (resumo) quanto na página pública completa (atrás do
// link/QR code do PDF). Ver components/locacao/contrato-pdf.tsx e
// app/locacao/contrato/[aluguelId]/page.tsx.
//
// Dois contratos convivem aqui: o padrão (CLAUSULAS_CONTRATO, scooter/
// bicicleta, condutor maior de idade) e o infantil (CLAUSULAS_CONTRATO_
// INFANTIL, quadriciclo, dirigido ao responsável legal pela criança). Qual
// deles vale pra um aluguel é decidido pelo `tipo_contrato` do veículo (ver
// getContratoTexto, no fim do arquivo) — escolhido no cadastro do veículo,
// não no aluguel.

import type { LocacaoTipoContrato } from "@/types";

// Valor da caução cobrada na retirada (PIX ou cartão, com estorno) e
// devolvida na entrega — ver Cláusula 4-A / 5-A. Não é rastreado como
// cobrança no sistema (é pago e devolvido na mão), só usado pra exibir o
// lembrete na tela de devolução.
export const CAUCAO_VALOR_PADRAO = 250;

export interface ContratoTextoItem {
  titulo: string;
  texto: string;
  // Item em destaque (ex.: faixa etária/peso máximo) — os renderizadores
  // (PDF e página pública) devem dar fundo colorido e texto em negrito.
  destaque?: boolean;
}

export const RESUMO_CONTRATO: ContratoTextoItem[] = [
  {
    titulo: "Caução",
    texto:
      "R$ 250,00 pagos via PIX ou cartão de crédito (com estorno) na retirada, devolvidos na entrega após vistoria visual, caso não haja dano, atraso ou outro valor em aberto.",
    destaque: true,
  },
  {
    titulo: "Multa por atraso",
    texto: "Diária adicional por dia de atraso, mais multa de 2% sobre o valor total do contrato e juros de 1% ao mês.",
  },
  {
    titulo: "Responsabilidade do locatário",
    texto:
      "Por danos ao equipamento (exceto desgaste natural) e por furto/roubo/perda (comunicar em até 24h); por acidentes e danos a terceiros decorrentes de mau uso, imprudência ou descumprimento das regras de trânsito.",
  },
  {
    titulo: "Regras de uso",
    texto:
      "Exclusivo do locatário (proibido emprestar, sublocar, ceder ou repassar a terceiros); uso de capacete é responsabilidade do locatário; limitado ao perímetro urbano (nunca rodovias ou estradas rurais); proibido conduzir sob efeito de álcool ou drogas; usar somente o carregador fornecido; não exceder o peso recomendado pelo fabricante; proibido fazer reparos por conta própria ou alterar/remover componentes e sensores — qualquer problema deve ser reportado à VoltCity; não lavar o equipamento com água/mangueira (pode danificar o sistema elétrico).",
  },
  {
    titulo: "Rastreamento e dados (LGPD)",
    texto:
      "O equipamento pode ter GPS só para segurança patrimonial; dados pessoais tratados conforme a LGPD e descartados após a locação.",
  },
  {
    titulo: "Devolução e vistoria",
    texto: "Equipamento deve voltar no mesmo estado recebido; divergência pode ser contestada por escrito em até 48h.",
  },
  {
    titulo: "Foro",
    texto: "Comarca de Montanha/ES, ressalvado o foro do consumidor quando aplicável.",
  },
];

export const CLAUSULAS_CONTRATO: ContratoTextoItem[] = [
  {
    titulo: "1. DO OBJETO",
    texto:
      "Locação onerosa e por prazo determinado de equipamento elétrico (scooter ou bicicleta) de propriedade da LOCADORA, cujas especificações (marca, modelo, cor e chassi) constam do Termo. Havendo divergência entre este Contrato e o Termo quanto a dados da locação, prevalece o Termo.",
  },
  {
    titulo: "2. CAPACIDADE E REQUISITOS DO LOCATÁRIO",
    texto:
      "O LOCATÁRIO declara, sob as penas da lei, ser maior de 18 anos ou emancipado, possuir plena capacidade civil, e estar apto física e mentalmente a conduzir o equipamento, não estando sob efeito de álcool, entorpecentes ou substância que comprometa sua capacidade de condução. É responsabilidade do LOCATÁRIO observar as exigências legais aplicáveis à condução em via pública (idade mínima, EPIs e, quando exigida, habilitação), nos termos da Lei nº 9.503/1997 (CTB) e regulamentações municipais de micromobilidade elétrica.",
  },
  {
    titulo: "3. DO PRAZO",
    texto:
      "O prazo é o constante do Termo, contado da retirada do equipamento. Prorrogação somente é válida mediante prévia autorização da LOCADORA e cobrança proporcional de valores adicionais, sob pena da multa da Cláusula 10.",
  },
  {
    titulo: "4. DO VALOR, PAGAMENTO E GARANTIA",
    texto:
      "O valor, a forma de pagamento e a situação constam do Termo, devido antecipadamente à retirada, salvo ajuste diverso. Em devolução antecipada por conveniência do LOCATÁRIO, não há restituição proporcional, salvo acordo em contrário.",
  },
  {
    titulo: "4-A. DA CAUÇÃO",
    texto:
      "Como garantia pelo cumprimento das obrigações relativas à integridade do equipamento, será exigida do LOCATÁRIO caução no valor de R$ 250,00 (duzentos e cinquenta reais), paga no momento da retirada via PIX ou cartão de crédito, à escolha do LOCATÁRIO. A caução será integralmente devolvida — via PIX ou mediante estorno no cartão, conforme a forma utilizada — no momento da devolução do equipamento, após vistoria visual realizada pela LOCADORA na presença do LOCATÁRIO, desde que constatada a ausência de danos a ele imputáveis (ressalvado o desgaste natural), de atraso não quitado ou de qualquer outro valor em aberto decorrente deste Contrato. Constatado dano, atraso ou outro valor devido, a LOCADORA poderá reter, total ou parcialmente, o valor da caução, comunicando ao LOCATÁRIO o valor apurado e sua justificativa; o LOCATÁRIO poderá contestar o valor apurado em até 48 (quarenta e oito) horas da comunicação. Caso o prejuízo apurado seja superior ao valor da caução, a LOCADORA poderá cobrar a diferença pelas vias cabíveis, nos termos da Cláusula 9. A caução não constitui sinal, arras ou antecipação do valor da locação, não se confundindo com o aluguel em si.",
  },
  {
    titulo: "5. DA UTILIZAÇÃO DO EQUIPAMENTO",
    texto:
      "O LOCATÁRIO compromete-se a: utilizar o equipamento exclusivamente para fins lícitos e conforme sua destinação; observar as normas de trânsito e usar equipamentos de segurança, incluindo capacete; não emprestar, sublocar, ceder ou transferir o uso a terceiros; zelar pela guarda e conservação como se seu fosse; não conduzir sob efeito de álcool, entorpecentes ou substâncias que comprometam a condução; não realizar manobras perigosas ou conduta que coloque em risco a si ou terceiros; não transportar carga/passageiros em desacordo com o fabricante; não usar o equipamento para fins ilícitos ou competições não autorizadas; e não modificar, adulterar ou remover componentes, acessórios ou dispositivos, inclusive sensores e sistemas de rastreamento. O descumprimento autoriza a LOCADORA a exigir a devolução imediata do equipamento, sem prejuízo das demais sanções contratuais e legais.",
  },
  {
    titulo: "6. DA RESPONSABILIDADE CIVIL",
    texto:
      "A LOCADORA não responde por danos, ilícitos civis, administrativos ou penais praticados pelo LOCATÁRIO ou decorrentes de uso indevido do equipamento durante a locação. O LOCATÁRIO responde por multas de trânsito, acidentes, danos a terceiros e demais consequências do uso, devendo comunicar imediatamente à LOCADORA qualquer acidente, colisão, queda ou ocorrência relevante, apresentando boletim de ocorrência quando cabível.",
  },
  {
    titulo: "7. DO RASTREAMENTO E DA PROTEÇÃO DE DADOS (LGPD)",
    texto:
      "O equipamento poderá possuir GPS, usado exclusivamente para segurança patrimonial, localização e recuperação do bem. Os dados pessoais do LOCATÁRIO (nome, CPF, telefone e demais informações necessárias) serão tratados pela LOCADORA conforme a Lei nº 13.709/2018 (LGPD), exclusivamente para execução da locação, cobrança e cumprimento de obrigações legais. Dados de localização não serão usados para finalidade diversa da segurança patrimonial e serão descartados após o encerramento da locação, observado o prazo legal de guarda quando aplicável.",
  },
  {
    titulo: "8. DOS DANOS, MANUTENÇÃO, CONSERVAÇÃO E DEVOLUÇÃO",
    texto:
      "O LOCATÁRIO declara ter vistoriado o equipamento no ato da retirada e relatado, na ocasião, qualquer avaria, defeito ou dano pré-existente; avarias não relatadas presumem-se inexistentes naquele momento, cabendo ao LOCATÁRIO o ônus de comprovar o contrário. O equipamento deve ser devolvido no mesmo estado em que foi recebido, ressalvado o desgaste natural. Danos por mau uso, negligência, imprudência ou imperícia do LOCATÁRIO serão por ele integralmente suportados, conforme apurado na vistoria visual de devolução. É vedado ao LOCATÁRIO realizar reparos ou intervenção técnica sem autorização prévia da LOCADORA, devendo usar exclusivamente o carregador fornecido; não é recomendada a lavagem do equipamento, devendo eventual limpeza com água ser previamente comunicada à LOCADORA. Em caso de furto, roubo, perda ou desaparecimento, o LOCATÁRIO deve comunicar imediatamente a LOCADORA e apresentar boletim de ocorrência em até 24h, sob pena de ressarcimento integral do valor do equipamento e demais perdas e danos. Na devolução, a LOCADORA realizará vistoria visual do equipamento na presença do LOCATÁRIO; havendo divergência, o LOCATÁRIO pode contestar por escrito em até 48h, sob pena de aceitação tácita.",
  },
  {
    titulo: "9. DA MULTA POR ATRASO E DO INADIMPLEMENTO",
    texto:
      "A não devolução no prazo sujeita o LOCATÁRIO a diária adicional (valor informado pela LOCADORA) por dia/fração de atraso, mais multa moratória de 2% sobre o valor total do contrato e juros de mora de 1% ao mês, pro rata die, sem prejuízo de medidas cabíveis, inclusive judiciais, para recuperação do bem. O inadimplemento de qualquer obrigação pecuniária autoriza cobrança extrajudicial e/ou judicial, acrescida dos encargos legais e contratuais, e a inclusão do nome do LOCATÁRIO em cadastros de proteção ao crédito, observado o devido processo legal.",
  },
  {
    titulo: "10. DAS MULTAS DE TRÂNSITO",
    texto:
      "Todas as multas, autuações e penalidades administrativas decorrentes do uso do equipamento durante a locação são de responsabilidade exclusiva do LOCATÁRIO, podendo a LOCADORA indicá-lo como condutor perante os órgãos de trânsito.",
  },
  {
    titulo: "11. DA RESCISÃO",
    texto:
      "O Contrato pode ser rescindido por mútuo acordo ou por descumprimento de cláusula contratual, mediante prévia notificação ao LOCATÁRIO com prazo razoável para regularização, exceto nas hipóteses de uso indevido/ilícito que coloque em risco iminente o equipamento, o próprio LOCATÁRIO ou terceiros, caso em que a LOCADORA poderá exigir a devolução imediata. A rescisão por culpa do LOCATÁRIO não o exime do pagamento devido até a efetiva devolução, nem das penalidades contratuais aplicáveis.",
  },
  {
    titulo: "12. DISPOSIÇÕES GERAIS, ASSINATURA ELETRÔNICA E FORO",
    texto:
      "Regem este Contrato o Código Civil e, no que couber, o CDC (Lei nº 8.078/1990). O LOCATÁRIO declara ter recebido o equipamento em perfeitas condições, conforme atestado no Termo. A tolerância quanto ao descumprimento de obrigação não implica novação ou renúncia de direitos, podendo ser exigido o cumprimento integral a qualquer tempo. Este instrumento, em conjunto com o Termo, constitui título executivo extrajudicial (art. 784 do CPC), quando atendidos os requisitos legais. As partes reconhecem como válida e eficaz a assinatura eletrônica deste Contrato e do Termo, inclusive por plataformas digitais ou confirmação via WhatsApp, desde que identificável de forma inequívoca a autoria e concordância, nos termos da MP nº 2.200-2/2001. Fica eleito o foro da comarca de Montanha/ES para dirimir controvérsias, com renúncia a qualquer outro, ressalvada a prerrogativa de foro do domicílio do consumidor (art. 101, I, do CDC), quando aplicável. As partes buscarão, preferencialmente, resolver de forma amigável eventuais controvérsias.",
  },
];

// ========== Contrato 2 — uso infantil (quadriciclo elétrico) ==========
// Diferente do padrão: quem assina e responde é o RESPONSÁVEL legal pela
// criança usuária, não um condutor adulto. Por ser pensado pra uso privado
// (não em vias públicas como os scooters), a maior parte do CTB/trânsito
// não entra aqui — em vez disso, entram regras de supervisão, faixa etária
// e peso máximo.
export const RESUMO_CONTRATO_INFANTIL: ContratoTextoItem[] = [
  {
    titulo: "Caução",
    texto:
      "R$ 250,00 pagos via PIX ou cartão de crédito (com estorno) na entrega/retirada, devolvidos no momento da devolução após vistoria visual, caso não haja dano, atraso ou outro valor em aberto.",
    destaque: true,
  },
  {
    titulo: "Multa por atraso",
    texto: "Diária adicional por dia de atraso, mais multa de 2% sobre o valor total do contrato e juros de 1% ao mês.",
  },
  {
    titulo: "Faixa etária e peso máximo",
    texto: "Destinado a crianças de 7 a 12 anos, com peso máximo dos ocupantes somados de 60kg.",
    destaque: true,
  },
  {
    titulo: "Responsabilidade do responsável",
    texto:
      "Por danos ao equipamento (exceto desgaste natural) e por furto/roubo/perda (comunicar em até 24h); por acidentes e lesões decorrentes de uso sem supervisão, fora dos limites de idade/peso, ou em via pública.",
  },
  {
    titulo: "Regras de uso",
    texto:
      "Recomendado o uso em área privada e fechada; sempre supervisionado por adulto; capacete obrigatório; uso em via pública é de responsabilidade exclusiva do responsável.",
  },
  {
    titulo: "Entrega e retirada",
    texto:
      "Pode ser entregue pela LOCADORA no endereço combinado ou retirado pelo responsável, que deve dispor de veículo compatível para o transporte.",
  },
  {
    titulo: "Rastreamento e dados (LGPD)",
    texto:
      "O equipamento pode ter GPS só para segurança patrimonial; dados pessoais tratados conforme a LGPD e descartados após a locação.",
  },
  {
    titulo: "Devolução e vistoria",
    texto: "Equipamento deve voltar no mesmo estado recebido; divergência pode ser contestada por escrito em até 48h.",
  },
  {
    titulo: "Foro",
    texto: "Comarca de Montanha/ES, ressalvado o foro do consumidor quando aplicável.",
  },
];

export const CLAUSULAS_CONTRATO_INFANTIL: ContratoTextoItem[] = [
  {
    titulo: "1. DO OBJETO",
    texto:
      "Locação onerosa e por prazo determinado de quadriciclo elétrico de uso recreativo infantil (\"brinquedo\"), de propriedade da LOCADORA, cujas especificações (marca, modelo, cor e chassi) constam do Termo. O equipamento destina-se ao uso por criança sob supervisão do RESPONSÁVEL, observados os limites da Cláusula 1-A. Havendo divergência entre este Contrato e o Termo, prevalece o Termo.",
  },
  {
    titulo: "1-A. FAIXA ETÁRIA E PESO MÁXIMO",
    texto:
      "Este equipamento é destinado a crianças de 7 (sete) a 12 (doze) anos, com peso máximo dos ocupantes somados de 60kg (sessenta quilogramas). O RESPONSÁVEL declara ter ciência desses limites e se compromete a não permitir o uso fora deles.",
    destaque: true,
  },
  {
    titulo: "2. DO RESPONSÁVEL E DA CAPACIDADE",
    texto:
      "Este Contrato é celebrado com o RESPONSÁVEL LEGAL pela criança usuária do equipamento, que declara, sob as penas da lei, ser maior de 18 anos, possuir plena capacidade civil e deter a guarda ou responsabilidade legal sobre o menor que utilizará o quadriciclo. O RESPONSÁVEL assume integralmente a obrigação de verificar, antes de cada uso, se a criança atende aos limites de idade, peso e altura indicados pelo fabricante e constantes do Termo, e de supervisionar o uso nos termos da Cláusula 6.",
  },
  {
    titulo: "3. DO PRAZO",
    texto:
      "O prazo é o constante do Termo, contado da entrega ou retirada do equipamento. Prorrogação somente é válida mediante prévia autorização da LOCADORA e cobrança proporcional de valores adicionais, sob pena da multa da Cláusula 10.",
  },
  {
    titulo: "4. DA ENTREGA E DA DEVOLUÇÃO DO EQUIPAMENTO",
    texto:
      "O equipamento poderá ser entregue pela LOCADORA no endereço indicado pelo RESPONSÁVEL ou retirado por este na sede da LOCADORA, conforme registrado no Termo. Em caso de retirada, o RESPONSÁVEL declara dispor de veículo próprio compatível com o transporte do equipamento, isentando a LOCADORA por danos decorrentes de transporte inadequado. A devolução segue o mesmo critério (entrega pela LOCADORA no endereço combinado ou devolução pelo RESPONSÁVEL na sede).",
  },
  {
    titulo: "5. DO VALOR, PAGAMENTO E GARANTIA",
    texto:
      "O valor, a forma de pagamento e a situação constam do Termo, devido antecipadamente à entrega/retirada, salvo ajuste diverso. Em devolução antecipada por conveniência do RESPONSÁVEL, não há restituição proporcional, salvo acordo em contrário.",
  },
  {
    titulo: "5-A. DA CAUÇÃO",
    texto:
      "Como garantia pelo cumprimento das obrigações relativas à integridade do equipamento, será exigida do RESPONSÁVEL caução no valor de R$ 250,00 (duzentos e cinquenta reais), paga no momento da entrega/retirada via PIX ou cartão de crédito, à escolha do RESPONSÁVEL. A caução será integralmente devolvida — via PIX ou mediante estorno no cartão, conforme a forma utilizada — no momento da devolução do equipamento, após vistoria visual realizada pela LOCADORA na presença do RESPONSÁVEL, desde que constatada a ausência de danos a ele imputáveis (ressalvado o desgaste natural), de atraso não quitado ou de qualquer outro valor em aberto decorrente deste Contrato. Constatado dano, atraso ou outro valor devido, a LOCADORA poderá reter, total ou parcialmente, o valor da caução, comunicando ao RESPONSÁVEL o valor apurado e sua justificativa; o RESPONSÁVEL poderá contestar o valor apurado em até 48 (quarenta e oito) horas da comunicação. Caso o prejuízo apurado seja superior ao valor da caução, a LOCADORA poderá cobrar a diferença pelas vias cabíveis, nos termos da Cláusula 10. A caução não constitui sinal, arras ou antecipação do valor da locação, não se confundindo com o aluguel em si.",
  },
  {
    titulo: "6. DA UTILIZAÇÃO DO EQUIPAMENTO E DA SUPERVISÃO",
    texto:
      "O RESPONSÁVEL compromete-se a: manter supervisão direta e constante de adulto responsável durante todo o uso, em nenhuma hipótese permitindo que a criança utilize o equipamento sozinha ou sem vigilância; respeitar rigorosamente os limites de idade e peso da Cláusula 1-A e o número de usuários simultâneos indicados pelo fabricante; exigir o uso de capacete pela criança durante toda a utilização, sem exceção; não permitir o uso à noite sem iluminação adequada ou em terreno irregular, com buracos, declives acentuados, próximo a piscinas, portões, garagens ou veículos. É recomendado o uso em área privada e fechada, livre de obstáculos e de circulação de terceiros. Caso o RESPONSÁVEL opte por utilizar o equipamento em via pública, calçada ou qualquer área de circulação, assume integral e exclusiva responsabilidade por qualquer acidente, dano ou infração decorrente, inclusive quanto à observância das normas de trânsito aplicáveis, isentando a LOCADORA de qualquer responsabilidade. O RESPONSÁVEL também não deve emprestar, sublocar ou permitir uso por terceiros fora do grupo familiar sem autorização prévia da LOCADORA; deve usar somente o carregador fornecido; não lavar o equipamento com água/mangueira; e não realizar reparos por conta própria ou alterar/remover componentes e sensores — qualquer problema deve ser reportado à LOCADORA. O descumprimento autoriza a LOCADORA a exigir a devolução imediata do equipamento, sem prejuízo das demais sanções contratuais e legais.",
  },
  {
    titulo: "7. DA RESPONSABILIDADE CIVIL",
    texto:
      "A LOCADORA não responde por acidentes, lesões ou danos decorrentes do uso inadequado do equipamento, da falta ou insuficiência de supervisão, do descumprimento dos limites de idade/peso da Cláusula 1-A, do uso em via pública ou qualquer área de circulação de terceiros, ou de caso fortuito/força maior. O RESPONSÁVEL responde integralmente por danos causados pela criança usuária a terceiros ou ao próprio equipamento decorrentes do descumprimento das regras da Cláusula 6, devendo comunicar imediatamente à LOCADORA qualquer acidente, queda ou ocorrência relevante.",
  },
  {
    titulo: "8. DO RASTREAMENTO E DA PROTEÇÃO DE DADOS (LGPD)",
    texto:
      "O equipamento poderá possuir GPS, usado exclusivamente para segurança patrimonial, localização e recuperação do bem. Os dados pessoais do RESPONSÁVEL (nome, CPF, telefone e demais informações necessárias) serão tratados pela LOCADORA conforme a Lei nº 13.709/2018 (LGPD), exclusivamente para execução da locação, cobrança e cumprimento de obrigações legais, e descartados após o encerramento da locação, observado o prazo legal de guarda quando aplicável.",
  },
  {
    titulo: "9. DOS DANOS, MANUTENÇÃO, CONSERVAÇÃO E DEVOLUÇÃO",
    texto:
      "O RESPONSÁVEL declara ter vistoriado o equipamento no ato da entrega/retirada e relatado, na ocasião, qualquer avaria, defeito ou dano pré-existente; avarias não relatadas presumem-se inexistentes naquele momento, cabendo ao RESPONSÁVEL o ônus de comprovar o contrário. O equipamento deve ser devolvido no mesmo estado em que foi recebido, ressalvado o desgaste natural. Danos por mau uso, negligência, imprudência ou descumprimento das regras de supervisão serão integralmente suportados pelo RESPONSÁVEL, conforme apurado na vistoria visual de devolução. Em caso de furto, roubo, perda ou desaparecimento, o RESPONSÁVEL deve comunicar imediatamente a LOCADORA e apresentar boletim de ocorrência em até 24h, sob pena de ressarcimento integral do valor do equipamento e demais perdas e danos. Na devolução, a LOCADORA realizará vistoria visual do equipamento na presença do RESPONSÁVEL; havendo divergência, o RESPONSÁVEL pode contestar por escrito em até 48h, sob pena de aceitação tácita.",
  },
  {
    titulo: "10. DA MULTA POR ATRASO E DO INADIMPLEMENTO",
    texto:
      "A não devolução no prazo sujeita o RESPONSÁVEL a diária adicional por dia/fração de atraso, mais multa moratória de 2% sobre o valor total do contrato e juros de mora de 1% ao mês, pro rata die, sem prejuízo de medidas cabíveis para recuperação do bem. O inadimplemento de qualquer obrigação pecuniária autoriza cobrança extrajudicial e/ou judicial, acrescida dos encargos legais e contratuais, e a inclusão do nome do RESPONSÁVEL em cadastros de proteção ao crédito, observado o devido processo legal.",
  },
  {
    titulo: "11. DA RESCISÃO",
    texto:
      "O Contrato pode ser rescindido por mútuo acordo ou por descumprimento de cláusula contratual, mediante prévia notificação ao RESPONSÁVEL com prazo razoável para regularização, exceto nas hipóteses de uso indevido que coloque em risco iminente a criança, o equipamento ou terceiros, caso em que a LOCADORA poderá exigir a devolução imediata. A rescisão por culpa do RESPONSÁVEL não o exime do pagamento devido até a efetiva devolução, nem das penalidades contratuais aplicáveis.",
  },
  {
    titulo: "12. DISPOSIÇÕES GERAIS, ASSINATURA ELETRÔNICA E FORO",
    texto:
      "Regem este Contrato o Código Civil e, no que couber, o CDC (Lei nº 8.078/1990). O RESPONSÁVEL declara ter recebido o equipamento em perfeitas condições, conforme atestado no Termo, e ter sido previamente informado sobre os limites de idade, peso e as regras de supervisão da Cláusula 6. A tolerância quanto ao descumprimento de obrigação não implica novação ou renúncia de direitos. Este instrumento, em conjunto com o Termo, constitui título executivo extrajudicial (art. 784 do CPC), quando atendidos os requisitos legais. As partes reconhecem como válida e eficaz a assinatura eletrônica deste Contrato e do Termo, inclusive por plataformas digitais ou confirmação via WhatsApp, nos termos da MP nº 2.200-2/2001. Fica eleito o foro da comarca de Montanha/ES, ressalvada a prerrogativa de foro do domicílio do consumidor (art. 101, I, do CDC), quando aplicável.",
  },
];

export function getContratoTexto(tipoContrato: LocacaoTipoContrato): {
  resumo: ContratoTextoItem[];
  clausulas: ContratoTextoItem[];
} {
  return tipoContrato === "infantil"
    ? { resumo: RESUMO_CONTRATO_INFANTIL, clausulas: CLAUSULAS_CONTRATO_INFANTIL }
    : { resumo: RESUMO_CONTRATO, clausulas: CLAUSULAS_CONTRATO };
}
