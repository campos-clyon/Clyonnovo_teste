import type { ChaveDoParceiro, ViaturaDaCargaParaOParceiro } from "@/lib/viaturas";
import type { PagamentoParaOParceiro } from "@/lib/pagamento-registado-para-o-parceiro";
import type { ComoRecebe, FaixaDoValorAPassar } from "@/lib/como-recebe-no-novo-modelo";
import type { FolhaParaOParceiro } from "@/lib/folha-da-mudanca";
import type { ProntoParaReceber as ProntoParaReceberDoServidor } from "@/lib/pronto-para-receber";
import type { PercursoParaOParceiro } from "@/lib/mapa-do-percurso";
import type { Proposta } from "@/lib/negociacao";
import type { MudancaEscolhida } from "@/lib/mudanca-escolhida-pelo-cliente";
import type { SugestaoParaOProfissional } from "@/lib/sugestao-para-o-profissional";
import type { ModoDaOferta } from "@/lib/oferta-clyon";
import type { ResumoDasHoras } from "@/lib/horas-do-trabalho";
import type { MateriaisDaProposta } from "@/lib/materiais-da-proposta";
import { kmPorExtenso } from "@/lib/sinais-do-trabalho";

/** O que os ecrãs do painel do profissional partilham. */

export type Pedido = {
  negociacaoId: number;
  pedidoId: number;
  estado: string;
  fase: "a_negociar" | "a_executar" | "a_confirmar" | "confirmado" | "pago";
  /**
   * O CLIENTE já pagou este trabalho À CLYON. `null` = a pergunta não existe.
   *
   * Nulo enquanto a plataforma não cobrar — e nulo não é «não pagou». Um é
   * «ainda não há pagamentos nesta plataforma», o outro é «este cliente não
   * pagou». Mostrar o primeiro como o segundo alarmava todos os profissionais
   * de uma vez.
   */
  clientePagou?: boolean | null;
  /** O cliente escolheu transferência bancária e ela ainda não entrou (02-11-2026). */
  pagamentoACaminho?: "transferencia" | null;
  /** O trabalho segue o modelo de 15-11 (d17): o cliente paga-lhe a ele. Decidido no servidor. */
  noNovoModelo?: boolean;
  /** d41 (02-12-2026): pode aceitar e enviar propostas? Sem os dados para receber, não — o motivo e o atalho vêm do servidor. */
  podePropor?: import("@/lib/pronto-para-receber").PodeProporDoTrabalho;
  /** d163: contratado (ou a contratar) a partir de 16-12-2026 — passa à CLYON só a taxa, sem IVA. Do servidor. */
  faturaUnica?: boolean;
  /** d42: o IVA da taxa a passar à CLYON, em euros (0 na fatura única e com o IVA assumido pela CLYON); nulo fora do modelo de 15-11. */
  ivaDaTaxa?: number | null;
  /** A reserva do valor único (d39), em cêntimos: entra no que passa à CLYON. */
  reservaCent?: number | null;
  /** d188: a CLYON assumiu o IVA da taxa — o parceiro passa só a taxa. */
  ivaDaTaxaAssumido?: boolean | null;
  /**
   * d182 (01-12-2026): o regime de IVA com que se faz a conta do valor final
   * («O cliente paga-lhe X») — o congelado ao contratar, ou o do perfil. Do
   * servidor; nulo fora do modelo de 15-11.
   */
  regimeParaAConta?: "normal" | "isento" | null;
  /** d182: o valor da CLYON antes da taxa e sem IVA (o `valorDaClyon` é o líquido). */
  valorDoTrabalhoDaClyon?: number | null;
  /** No modelo de 15-11 (d65): a taxa da plataforma e o IVA dela (na fatura única, d163, só a taxa), que passa à CLYON. Nulo fora dele. */
  aPassarAClyon?: number | null;
  /** d4: a frase do valor no modelo de 15-11 (fica consigo; a taxa e o IVA dela passam à CLYON), do servidor. */
  fraseDoValorNoNovoModelo?: string | null;
  /** d4: o «Como recebe» do trabalho contratado do modelo de 15-11 (`como-recebe-no-novo-modelo.ts`). */
  comoRecebe?: ComoRecebe | null;
  /** d3 (23-11-2026): o pagamento ao parceiro registado — a frase e os botões «Sim, recebi» / «Ainda não recebi». */
  pagamentoRegistado?: PagamentoParaOParceiro | null;
  diasAteLibertar: number | null;
  provaJson: string | null;
  /** O JSON das propostas, tal como vem da base. */
  propostas: string | null;
  actualizadoEm: string;
  /** As datas do fim do trabalho — entram no histórico da negociação. */
  execucaoEnviadaEm: string | null;
  /** «Tem indisponibilidade nesses dias» num pedido por decidir — d35, 15-11-2026. */
  indisponibilidadeNoPedido?: string | null;
  /** Quando ficou feito (d36, 15-11-2026): o dia e a hora do que aconteceu, ou o fim da folha. */
  feitoEm?: string | null;
  confirmadoEm: string | null;
  /** Quem confirmou — «cliente», «clyon» ou «prazo»; nulo nos de antes de 28-10-2026. */
  confirmadoPor?: string | null;
  pagoEm: string | null;
  avaliadoEm: string | null;
  /** Quando ELE o arrumou. Não mexe no que o cliente vê. */
  arquivadoEm: string | null;
  estrelas: number | null;
  valorAcordado: number | null;
  serviceType: string | null;
  city: string | null;
  urgency: string | null;
  /** A data e hora desejadas pelo cliente, quando as indicou. */
  dataAgendada?: string | null;
  /**
   * Quando o cliente fez o pedido — o zero de "amanhã".
   *
   * A urgência fica gravada como palavra e lê-se sempre contra hoje: sem esta
   * data, um pedido de segunda-feira continuava a prometer «amanhã» na quinta.
   */
  criadoEm?: string | null;
  /**
   * "total" ou "carga" — o que o valor MEDE.
   *
   * Ver `base-do-preco.ts`. Anda agarrado ao número desde o formulário: um
   * «150 €» sem unidade tanto é o trabalho todo como cada viagem ao aterro.
   */
  baseDoPreco?: string | null;
  /** d63: depois do aceite, a frase da base para ele (`frase-da-base.ts`); null no valor total. */
  fraseDaBaseAoProfissional?: string | null;
  /** d64: os dias do trabalho (vários, ou um), o texto e se já se pode dar por feito. */
  diasDoTrabalho?: import("@/lib/varios-dias").DiaDoTrabalho[];
  /** d204: o 1.º dia do trabalho já chegou (Lisboa). */
  diaDoTrabalhoChegou?: boolean;
  /** O ajuste no local (meus-pedidos) — d204: também no painel. */
  ajuste?: import("@/lib/ajuste-no-local").VistaDoAjuste | null;
  chegouEm?: string | null;
  diasDoTrabalhoTexto?: string | null;
  podeDarPorFeitoHoje?: boolean;
  cargasFeitasNoTotal?: number | null;
  /*
   * O QUE UMA CARGA VALE NA CARRINHA DELE, quando o pedido e por carga.
   *
   * Vem pronto do servidor -- frase feita e tudo -- porque a conta depende
   * da carrinha que ele declarou no perfil, e o cartao nao a conhece. Vem
   * `null` quando nao ha nada a dizer: pedido por valor total, carrinha por
   * declarar, ou a carrinha grande, que e a referencia.
   *
   * ⚠️ E informacao para DECIDIR, nao o valor que ele aceita. Ver
   * `carga-da-carrinha.ts`.
   */
  cargaNaSuaCarrinha?: {
    titulo: string;
    texto: string;
    curto: string;
  } | null;
  /**
   * A viatura prometida ao cliente numa proposta por carga (d36), calculada no
   * servidor (`viaturaDaCargaParaOParceiro`). Null fora da carga de recolha ou
   * esvaziamento, ou sem viatura nem valor. Opcional: um site antigo não a manda.
   */
  viaturaDaCarga?: ViaturaDaCargaParaOParceiro | null;
  /**
   * O dia que ele combinou com o cliente, depois de ser contratado.
   *
   * Diferente de `dataAgendada`, que é o que o cliente PEDIU. Guardar as duas
   * é o que permite ver que um trabalho pedido para quinta acabou marcado para
   * sábado. Ver `agenda-dos-trabalhos.ts`.
   */
  dataCombinada?: string | null;
  /** Quanto tempo leva, em minutos — null é «as duas horas do costume» (03-10-2026). */
  duracaoMinutos?: number | null;
  /** d144: ele pôs o trabalho na agenda dele e o dia mudou depois — `diaMudouNaAgenda`. */
  agendaDiaMudou?: boolean;
  description: string | null;
  filesJson: string | null;
  floor: string | null;
  hasElevator: string | null;
  parkingDistance: string | null;
  /** Mudança: a outra ponta, e o percurso entre as duas. */
  moradaDestino?: string | null;
  localidadeDestino?: string | null;
  andarDestino?: string | null;
  elevadorDestino?: string | null;
  estacionamentoDestino?: string | null;
  percursoKm?: number | null;
  /** d209: as pessoas na equipa da mudança (2 a 8), marcadas no backoffice. */
  pessoasNaEquipa?: number | null;
  /** Entulho: como está e quantos sacos são. */
  entulhoEstado?: string | null;
  entulhoQuantidade?: string | null;
  /** O que o cliente escreveu quando não eram sacos — «4 m³». */
  entulhoQuantidadeDita?: string | null;
  /** Km de carro, da base dele ao trabalho — pela estrada quando dá. */
  distanciaKm: number | null;
  /** Minutos de carro, quando a estrada foi consultada. */
  minutosDeCarro?: number | null;
  /**
   * `estrada` = percurso real. `estimativa` = linha recta com folga.
   *
   * O ecrã tem de saber a diferença: dizer «33 km» sobre uma linha recta é
   * apresentar um palpite como se fosse uma medição.
   */
  distanciaMedidaPor?: "estrada" | "estimativa" | null;
  precisaFatura: boolean;
  precisaGuiaTransporte: boolean;
  querPagar: number | null;
  recebeSeAceitar: number | null;
  recebeSeFechado: number | null;
  /** As taxas gravadas nesta negociação — para o ecrã contar como o servidor conta. */
  taxas?: { cliente: number; profissional: number };
  /** Como o cliente paga: na_plataforma, dinheiro ou pos_recolha. */
  formaDePagamento?: string | null;
  /** Quando a negociação abriu — decide o modelo do preço (IVA incluído, 01-10-2026). */
  criadaEm?: string | null;
  /**
   * A conta da CLYON feita PARA ELE: custos com os quilómetros dele, preço
   * sugerido e o que lhe fica. Ver `sugestao-para-o-profissional.ts`.
   *
   * Desde 10-09-2026 é o SEGUNDO número do cartão, em letra pequena: diz-lhe
   * se o trabalho lhe compensa, e já não quanto vale o trabalho — isso é o
   * `valorDaClyon`.
   */
  sugestao?: SugestaoParaOProfissional | null;
  /**
   * O valor que a CLYON pôs no pedido, no líquido dele.
   *
   * "O valor que deve aparecer para os pros nos pedidos é o valor que
   * colocamos aqui" — é o número grande do cartão.
   */
  valorDaClyon?: number | null;
  /**
   * O CLIENTE ESCOLHEU-O — 11-11-2026 (meus-pedidos). Numa mudança com a lista
   * de parceiros: a equipa, a hora dele congelada, o que recebe à hora, a
   * estimativa e o prazo, já escritos. Ver mudanca-escolhida-pelo-cliente.ts.
   */
  mudancaEscolhida?: MudancaEscolhida | null;
  /**
   * POR HORA — 31-10-2026 (meus-pedidos). As horas previstas do pedido (para o
   * total estimado, mínimo 3) e o bloco das horas; `null` quando não é por hora.
   */
  horasPrevistas?: number | null;
  porHora?: {
    valorPorHora: number | null;
    recebePorHora: number | null;
    podeMarcar: boolean;
    marcadas: boolean;
    confirmadas: boolean;
    confirmadasPor: string | null;
    contestadas: boolean;
    contestacao: string | null;
    estadoTexto: string | null;
    resumo: ResumoDasHoras | null;
    campos: {
      dia: string | null;
      inicio: string;
      fim: string;
      materiais: Record<string, number>;
      /** d204: os dias gravados (vários, ou com pausa); [] ou ausente num dia só. */
      dias?: Array<{ dia: string; inicio: string; fim: string; pausa: string }>;
    };
    /** d204: contratado, o dia chegou e sem horas — o pedido abre na folha. */
    abrirNaFolha?: boolean;
    podeDarPorFeito: boolean;
    /** A folha da mudança (11-11-2026) — só numa mudança com a lista de parceiros. Ver folha-da-mudanca.ts. */
    folha?: FolhaParaOParceiro | null;
  } | null;
  /** O percurso de uma mudança com a lista: o mapa, os km e o tempo (11-11-2026). */
  percurso?: PercursoParaOParceiro | null;
  /** Os materiais da proposta dele (31-10-2026). */
  materiais?: MateriaisDaProposta | null;
  materiaisTexto?: string | null;
  /**
   * Quantos OUTROS profissionais já puseram um número neste pedido.
   *
   * A barra da concorrência lê-se daqui — ver `concorrencia.ts`. Zero é uma
   * corrida de um; seis é uma corrida que ele provavelmente já perdeu, e essa
   * diferença é a que decide se vale a pena responder.
   */
  concorrentes?: number | null;
  /**
   * UM TRABALHO CLYON DE VALOR FIXO — 02-10-2026. Nulo = um pedido como os
   * outros. «distribuida»: aceitar põe-no na lista, e a CLYON escolhe;
   * «directa»: só a ele, e aceitar fecha. Ver `oferta-clyon.ts`.
   */
  ofertaClyon?: ModoDaOferta | null;
  /**
   * O PEDIDO FOI CANCELADO OU ARQUIVADO pela CLYON — 08-10-2026. Separa, nos
   * Recusados, o que se perdeu porque o pedido acabou do que ficou com outro
   * profissional. Ver `pedido-arrumado.ts`.
   */
  pedidoCancelado?: boolean;
  /** d2: arquivado pela validade do orçamento (o cliente não respondeu) — não é um cancelamento. */
  pedidoFechadoSemResposta?: boolean;
  /**
   * O FIM DO PEDIDO — d94 (23-11-2026), decidido no servidor
   * (`fimParaOProfissional`): «cancelado» vai para os Cancelados, «arquivado»
   * para os Arquivados, `null` decide a negociação. Opcional: um site antigo
   * não o manda.
   */
  fimDoPedido?: "cancelado" | "arquivado" | null;
  /** O motivo do cancelamento ou do arquivo, quando o há (d94). */
  motivoDoFim?: string | null;
  /** O valor do Trabalho CLYON — desde 08-10-2026, o preço ao cliente sem IVA; o que ele recebe é isto menos a taxa. */
  valorFixo?: number | null;
  /**
   * Quando ele abriu este trabalho pela primeira vez. `null` = ainda por abrir.
   *
   * É isto que faz o distintivo «novo» apagar-se sozinho. Antes, «novo» queria
   * dizer «está no separador dos novos» — e ficava em todos os cartões para
   * sempre, mesmo nos que ele já tinha lido dez vezes.
   */
  abertoEm?: string | null;
  /** Só chegam preenchidos depois de ele ser contratado. */
  morada: string | null;
  /** Contexto real do cliente (por email); null quando não há historial ligável. */
  clienteContexto?: { desde: string | null; confirmados: number } | null;
  contactoNome: string | null;
  contactoTelefone: string | null;
  /** d211: outra pessoa a contactar no dia (opcional) — chega como o telefone do cliente. */
  segundoContactoNome?: string | null;
  segundoContactoTelefone?: string | null;
};

export type Movimento = {
  /** `divida_abatida`: o IVA e a comissão pagos à CLYON com o saldo (01-10-2026). */
  tipo: "trabalho" | "levantamento" | "divida_abatida";
  id: number;
  pedidoId: number | null;
  titulo: string;
  zona: string | null;
  valor: number;
  fase: string;
  data: string;
};

export type Carteira = {
  /**
   * Trabalho feito que o cliente ainda não pagou — nem cá nem lá.
   *
   * Linha separada de `cativo` de propósito: cativo quer dizer «a CLYON tem o
   * seu dinheiro», e juntá-los prometia uma garantia sobre dinheiro que ninguém
   * entregou. Zero enquanto a plataforma não cobrar.
   */
  porCobrar: number;
  cativo: number;
  disponivel: number;
  aCaminho: number;
  levantado: number;
  /** Pago em dinheiro, no local. Já está com ele; nunca passou pela CLYON. */
  recebidoEmMao?: number;
  /** O saldo com que pagou dívidas à CLYON — «abater no saldo», 01-10-2026. */
  abatidoEmDividas?: number;
  totalGanho: number;
};

/**
 * Uma dívida à CLYON — o IVA e a comissão de um trabalho pago em dinheiro,
 * com IVA incluído (01-10-2026). Com a referência viva, quando a há.
 */
export type DividaDaCarteira = {
  negociacaoId: number;
  /** Com valor único (d39): a parte da CLYON leva a reserva. */
  comReserva?: boolean;
  pedidoId: number | null;
  titulo: string;
  total: number;
  iva: number;
  comissao: number;
  recebidoDoCliente: number;
  /**
   * AS DUAS PARTES — 11-11-2026. Por pagar, `total`, `iva` e `comissao` são o
   * que FALTA; a dívida inteira vem em `ivaDaDivida` e `comissaoDaDivida`, e o
   * estado de cada parte em `partes`. As frases: `frases-da-divida.ts`.
   */
  partes?: Array<{ parte: "iva" | "taxa"; valor: number; paga: boolean; pagoEm: string | null }>;
  porPagar?: number;
  ivaDaDivida?: number;
  comissaoDaDivida?: number;
  /** Até quando tem para a pagar antes de ficar bloqueado no dinheiro (01-10-2026). */
  venceEm?: string | null;
  /**
   * Só se desconta do saldo, sem referência (01-11-2026). Desde 04-11-2026 (d9)
   * nenhuma: a dos pagos em mão também se paga por referência.
   */
  descontaNoSaldo?: boolean;
  /** d89: um Trabalho CLYON que o cliente lhe pagou — a taxa (e o IVA, com fatura), como o valor a passar à CLYON. */
  trabalhoClyonEmMao?: boolean;
  referencia: {
    metodo: "mbway" | "multibanco";
    entidade: string | null;
    referencia: string | null;
    expiraEm: string | null;
  } | null;
};

export type DadosDaCarteira = {
  /** Os três blocos e os trabalhos um a um (30-10-2026). Em falta numa resposta antiga. */
  resumo?: import("@/lib/trabalhos-da-carteira").ResumoDaCarteira;
  trabalhos?: import("@/lib/trabalhos-da-carteira").LinhaDaCarteira[];
  carteira: Carteira;
  /** O que deve à CLYON de trabalhos em dinheiro com IVA incluído. 01-10-2026. */
  aPagarAClyon?: number;
  /**
   * O que pode pedir para transferir: o disponível menos o que deve à CLYON
   * («abater no saldo», 01-10-2026). Em falta (resposta antiga), o disponível.
   */
  levantavel?: number;
  /**
   * Não pode propor nem aceitar trabalhos em dinheiro: tem dívidas por pagar
   * há mais de 7 dias. A explicação traz o valor e a referência. 01-10-2026.
   */
  bloqueioEmDinheiro?: { total: number; explicacao: string; negociacoes: number[] } | null;
  /**
   * O MODELO DE 15-11-2026 — d10. O valor em atraso (a taxa da plataforma e o
   * IVA dela, por trabalho), o stand-by e o que falta no perfil para receber.
   * `null` (ou ausente) antes da data.
   */
  novoModelo?: {
    emVigor: boolean;
    valorEmAtraso: number;
    valores: Array<{
      negociacaoId: number;
      pedidoId: number | null;
      total: number;
      iva: number;
      taxa: number;
      nasceuEm: string | null;
      prazoAte: string | null;
      multibanco: { entidade: string | null; referencia: string | null } | null;
      /** d55: a parte da CLYON leva a reserva do valor único (a app diz «taxa da plataforma e reserva»). */
      comReserva: boolean;
      /** d4: «a_passar» dentro do prazo, «em_atraso» só depois dele (`como-recebe-no-novo-modelo.ts`). */
      estado?: "depois_de_confirmar" | "a_passar" | "em_atraso" | "passado";
      /** d4: «A passar à CLYON · X € até dd/mm» ou «Em atraso · …», em hora de Lisboa. */
      linha?: string;
    }>;
    standBy: { total: number; accao: string; explicacao: string; negociacoes: number[] } | null;
    /**
     * d6 (19-11-2026): a faixa do Início, já escrita pelo servidor
     * (`faixaDoValorAPassar`, como-recebe-no-novo-modelo.ts). `null` sem nada a
     * passar ou em stand-by. Ausente num site antigo.
     */
    faixa?: FaixaDoValorAPassar | null;
    dadosParaReceber:
      | { estado: "completos" | "ainda_nao_vale" }
      | { estado: "aviso"; falta: string[]; ate: string; frase: string }
      | { estado: "impede"; falta: string[]; frase: string }
      | null;
    /** d1 (18-11-2026): o cartão «Pronto para receber pedidos», pronto do servidor. */
    prontoParaReceber?: ProntoParaReceberDoServidor | null;
  } | null;
  dividas?: DividaDaCarteira[];
  /** d167 (30-11-2026): o «Pagar» — o total, os trabalhos, a referência viva. Ausente num site antigo. */
  pagar?: import("@/lib/pagar-na-carteira-no-ecra").PagarDaCarteira | null;
  movimentos: Movimento[];
  iban: string;
  temIban: boolean;
  titular: string | null;
  temPedidoPendente: boolean;
};

export type Perfil = {
  /** Os preços das mudanças (11-11-2026): o estado para o menu e para o cartão; null sem «Mudanças». */
  precosDasMudancas?: import("@/lib/precos-das-mudancas-do-profissional").PrecosDasMudancasNaConta | null;
  nome: string;
  email: string;
  telefone: string;
  nif: string;
  cidade: string;
  /** Onde a base ficou no mapa. `null` = ainda não foi escolhida da lista. */
  baseLat?: number | null;
  baseLng?: number | null;
  moradaFiscal: string;
  /** Outro caminho para o dinheiro, quando não há IBAN à mão. */
  mbway?: string;
  codigoPostalFiscal: string;
  localidadeFiscal: string;
  categorias: string[];
  raioKm: number;
  /** Os custos dele, para a sugestão de valor. `null` = referência da CLYON. */
  custoKm?: number | null;
  custoHoraPessoa?: number | null;
  pessoasNaEquipa?: number | null;
  /** Por rubrica, em euros por ano: viaVerde, manutencao, iuc, inspecao, seguro. */
  custosFixosAnuais?: Record<string, number | null> | null;
  trabalhosPorMes?: number | null;
  margemPercent?: number | null;
  /** A margem de referência da CLYON, em % (a das Configs): a que vale com `margemPercent` vazio. */
  margemDeReferenciaPercent?: number;
  /** Horas que um trabalho lhe leva em média, deslocação e recolha incluídas. */
  horasPorTrabalho?: number | null;
  /** Seguro de risco: % dos custos directos posta de lado em cada trabalho. */
  riscoPercent?: number | null;
  /** Disse que sim aos avisos de pedido novo no WhatsApp — e quando. */
  avisosNoWhatsApp?: boolean;
  avisosNoWhatsAppEm?: string | null;
  emiteFatura: boolean;
  /** Só o confirmado (d19, 13-11-2026): vazio = por confirmar. */
  regimeIva: string;
  regimeIvaConfirmado?: boolean;
  emiteGuiaTransporte: boolean;
  numeroTransportador: string;
  /** O operador licenciado onde descarrega o entulho (d5, 12-11-2026). */
  destinoDosResiduos?: string;
  /** Se há prova do registo: o nome do ficheiro e a data. O endereço nunca vem (só o administrador o abre). */
  provaDaGuia?: { nome: string | null; em: string } | null;
  /** O aviso do formato do código APA, ou null. Não bloqueia nada. */
  avisoDoCodigoApa?: string | null;
  guiaVerificada: boolean;
  estado: string;
  iban: string;
  temIban: boolean;
  ibanTitular: string;
  /** Quando mudaram o IBAN, o titular ou o MB WAY (d1, 12-11-2026). Null = não se sabe. */
  ibanMudadoEm?: string | null;
  /** Mudaram há menos de 7 dias. */
  ibanMudadoRecente?: boolean;
  /** O titular bate com o nome da conta? Null sem IBAN ou sem nome para conferir. */
  titularBateComONome?: boolean | null;
  desde: string | null;
  /** Média das avaliações, ou null enquanto não houver nenhuma. */
  avaliacao: number | null;
  quantasAvaliacoes: number;
  /** Trabalhos confirmados pelo cliente. E o numero do cartao do perfil. */
  trabalhosConcluidos?: number;
  /** «carrinha», «camiao» — a palavra que ja existia. */
  tipoVeiculo?: string;
  /** As viaturas da lista única (d36): as gravadas, ou as do tipo antigo. */
  viaturas?: ChaveDoParceiro[];
  /** A fotografia da viatura, no Blob. Null enquanto nao puser nenhuma. */
  fotoViaturaUrl?: string | null;
  /*
   * TODAS AS VIATURAS — 19-09-2026. A de cima continua a existir e é a
   * primeira desta lista: é dela que vive o cartão do perfil, que só mostra
   * uma. A ficha do profissional no backoffice mostra-as todas (19-10-2026).
   */
  fotosViatura?: string[];
  /** As avaliações recebidas, sem quem as escreveu. */
  ultimasAvaliacoes: Array<{
    estrelas: number;
    comentario: string | null;
    em: string | null;
  }>;
};

export const URGENCIA: Record<string, string> = {
  today: "Hoje",
  tomorrow: "Amanhã",
  this_week: "Esta semana",
  next_week: "Próxima semana",
  flexible: "Sem pressa",
  // Dois pedidos antigos ficaram com o valor escrito em português.
  flexivel: "Sem pressa",
};

/*
 * O ACESSO AO LOCAL, EM PORTUGUÊS.
 *
 * Os valores ficam guardados no vocabulário do formulário do cliente e do
 * motor de preços; no ecrã do profissional saía o valor cru — "Estacionar:
 * door". Aqui traduz-se.
 *
 * A LISTA VEIO DA BASE, NÃO DA CABEÇA. A primeira versão disto tinha só
 * "easy" e "difficult" — que era o que o formulário do backoffice oferecia —
 * e o valor mais comum de todos, `door`, com 75 pedidos, caía no descuido e
 * aparecia em inglês. Perguntou-se à base o que lá está mesmo antes de
 * escrever estas linhas.
 *
 * As palavras são as mesmas que o cliente leu quando respondeu (ver
 * OrderSummaryCard), viradas para quem vai lá: ele não quer saber o que foi
 * perguntado, quer saber se encosta a carrinha.
 */
export const ELEVADOR: Record<string, string> = {
  yes: "Com elevador",
  small: "Elevador pequeno",
  no: "Sem elevador",
  // Um pedido antigo ficou com o valor escrito em português.
  sim: "Com elevador",
  unknown: "Não sabemos",
};

export const ESTACIONAMENTO: Record<string, string> = {
  door: "Encosta-se à porta",
  under_20m: "Até 20 m da porta",
  over_30m: "Mais de 30 m da porta",
  difficult: "Estacionamento difícil",
  // Vocabulário antigo do backoffice, em pedidos já gravados.
  easy: "Sem dificuldade",
  porta: "Encosta-se à porta",
  // O que a Vitória grava no WhatsApp («consegue estacionar perto?») — 18-10-2026.
  near: "Estaciona perto da porta",
  far: "Estaciona longe da porta",
  unknown: "Não sabemos",
};

/**
 * O estado do entulho, que decide se o trabalho é carregar ou ensacar primeiro.
 *
 * O motor de preços conta mais 30% de tempo para entulho no chão — e quem vai
 * lá precisa de saber a mesma coisa antes de propor um valor.
 */
export const ESTADO_DO_ENTULHO: Record<string, string> = {
  ensacado: "já ensacado",
  chao: "no chão, por ensacar",
  misto: "misto",
  // Pedidos antigos, e só esses: a escolha saiu dos formulários. Ver
  // `sacos-de-entulho.ts` — recolhe-se a saco de 25 a 30 kg ou a granel, à mão.
  bigbags: "em big bags",
};

/**
 * Traduz, e cala-se quando não há nada de útil a dizer.
 *
 * "Não sei" e um valor por preencher não são informação — são uma linha a
 * ocupar espaço no ecrã de quem está a decidir. E um valor que não
 * conheçamos passa tal e qual: melhor estranho do que desaparecido.
 */
export function emPortugues(
  dicionario: Record<string, string>,
  valor: string | null | undefined,
): string | null {
  if (!valor) return null;
  const limpo = valor.trim();
  if (!limpo || limpo === "unknown") return null;
  return dicionario[limpo] ?? limpo;
}

/**
 * A distância, dita como quem fala.
 *
 * Sem o til: ele pediu para o tirar, e tinha razão — um sinal de matemática
 * no meio de uma morada lê-se como ruído, não como "por alto". A ressalva
 * não se perde, muda de sítio: na lista o número vai limpo, e na linha do
 * detalhe a aproximação diz-se por palavras ("cerca de"), que é como uma
 * pessoa a diria.
 */
export function distanciaPorExtenso(km: number): string {
  /*
   * COM A CASA DECIMAL, porque ao lado dela está o €/km.
   *
   * O cartão mostrava «15 km» e «21,4 €/km» sobre 329,00 €, e quem dividisse
   * chegava a 21,9. A distância arredondava a inteiro; o €/km dividia pela
   * verdadeira, 15,37. Ver `kmPorExtenso` — a decisão está lá.
   *
   * O «menos de 1 km» fica: abaixo do quilómetro o número não é o assunto.
   */
  return km < 1 ? "menos de 1 km" : `${kmPorExtenso(km)} km`;
}

/** A mesma distância, na linha do detalhe: desde a base que ele registou. */
/**
 * A distância dita como quem fala, e a dizer de si própria.
 *
 * «cerca de 6 km da sua base» era o que se dizia sempre, viesse o número de
 * onde viesse. Agora que há duas origens — a estrada e a linha recta — a
 * palavra muda com ela: o que foi medido diz-se sem «cerca de», e o que foi
 * estimado assume-o.
 */
export function distanciaDaBase(
  km: number | null | undefined,
  medidaPor?: "estrada" | "estimativa" | null,
): string | null {
  if (km == null || !Number.isFinite(km)) return null;
  const n = distanciaPorExtenso(km);
  if (!n) return null;
  if (medidaPor === "estrada") return `${n} de carro, da sua base`;
  /*
   * "cerca de menos de 1 km" não se diz. Quando a frase já é aproximada por
   * si — «menos de 1 km» — o «cerca de» só a torna desajeitada.
   */
  return n.startsWith("menos de") ? `${n} da sua base` : `cerca de ${n} da sua base`;
}


export function fotosDe(json: string | null): Array<{ url: string; name?: string }> {
  if (!json) return [];
  try {
    const l = JSON.parse(json);
    return Array.isArray(l) ? l.filter((f) => f && typeof f.url === "string") : [];
  } catch {
    return [];
  }
}

export function provaDe(json: string | null): { fotos: string[]; nota: string; em: string } | null {
  if (!json) return null;
  try {
    const p = JSON.parse(json);
    return {
      fotos: Array.isArray(p?.fotos) ? p.fotos.filter((f: unknown) => typeof f === "string") : [],
      nota: typeof p?.nota === "string" ? p.nota : "",
      em: typeof p?.em === "string" ? p.em : "",
    };
  } catch {
    return null;
  }
}

/**
 * De quem é a vez, numa negociação aberta.
 *
 * "O profissional fez uma proposta mas o pedido ficou no estado «à espera da
 * sua resposta» — devia estar à espera da resposta do cliente, já que foi ele
 * que fez a proposta."
 *
 * O estado `aberta` cobre os DOIS lados da mesma mesa: o cliente propôs e
 * falta ele responder, ou ele propôs e falta o cliente. A lista dizia sempre
 * a primeira, porque olhava só para o nome do estado — e o ecrã de dentro,
 * que olha para as propostas, dizia a segunda. O mesmo trabalho contava duas
 * histórias conforme se abria ou não.
 *
 * Quem manda é a última proposta PENDENTE, e de quem ela é. Se não houver
 * nenhuma pendente, ninguém está à espera de ninguém — e é isso que se diz.
 */
export function deQuemEAVez(propostasJson: string | null): "sua" | "cliente" | null {
  const pendente = [...propostasDe(propostasJson)]
    .reverse()
    .find((x) => x?.estado === "pendente");
  if (!pendente) return null;
  return pendente.por === "profissional" ? "cliente" : "sua";
}

/**
 * As propostas tal como estão gravadas.
 *
 * O tipo é o do motor — `Proposta` de negociacao.ts — e não um parecido escrito
 * aqui. Um tipo paralelo aceita o que o motor recusa, e a divergência só
 * aparece quando alguém abre uma negociação e vê os valores errados.
 */
export function propostasDe(json: string | null): Proposta[] {
  if (!json) return [];
  try {
    const l = JSON.parse(json);
    return Array.isArray(l) ? (l as Proposta[]) : [];
  } catch {
    return [];
  }
}
