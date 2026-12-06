/**
 * AS FERRAMENTAS DA VITÓRIA AGENTE — d85, fase 0 (22-11-2026); d92, fases 4 e 5 (23-11-2026).
 *
 * O modelo escolhe as ferramentas; o código decide o que é permitido. Nada de
 * lógica nova de negócio: cada ferramenta é uma porta para o que já existe —
 * o pedido, a conversa, o que falta (`oQueFaltaNoPedido`), as propostas como o
 * cliente as vê (o mesmo «ecrã» da Vitória) e com a conta e o regime de cada
 * uma (`propostas-do-agente.ts`, do mesmo cálculo da mensagem das propostas),
 * o que o site sabe (as fontes únicas dos preços: `precos-publicos.ts`,
 * `tabela-das-mudancas.ts`, `sacos-de-entulho.ts`, o IVA de
 * `taxas-plataforma.ts`), as perguntas frequentes do site, os validadores da
 * recolha (`guardarARespostaComoVeio`) e o do seguimento (`validarVoltarEm`).
 *
 * NADA AQUI ESCREVE NEM ENVIA. Gravar um dado e marcar o seguimento dizem o
 * que TERIAM feito. Aceitar, cancelar e perguntar ao parceiro (d92) só
 * PROPÕEM: deixam um «pendente» no estado da conversa e a frase que tem de ir
 * na resposta («… Responda SIM.», «… Responda CANCELAR.»). Quem fecha ou
 * cancela é o código, quando lê a resposta seguinte do cliente
 * (`pendentes.ts`), pelos caminhos de sempre — e só com o interruptor
 * «Vitória agente — aceitar» ligado; desligado, fica no ensaio.
 *
 * Só se lêem os pedidos DESTE telefone, e sem dados de pessoas (sem o nome,
 * o telefone, o email nem a rua). O valor que o parceiro escreveu nunca vai
 * ao modelo: só a conta como o cliente a paga.
 */

import type Anthropic from "@anthropic-ai/sdk";
import { oQueFaltaNoPedido, type PedidoParaOQueFalta } from "../o-que-falta-no-pedido";
import { validarVoltarEm } from "../seguimento-do-cliente";
import { guardarARespostaComoVeio, type DadosDaRecolha, type PassoDaRecolha } from "../whatsapp-recolha";
import { textoDaConfirmacaoDoCancelamento } from "../validade-do-orcamento";
import { perguntaDoSimDoCancelamento } from "../cancelar-pelo-cliente";
import { afirmaUmFechoQueNaoHouve, afirmaUmaAvaliacaoQueNaoSeGravou, eurosDosResultados, motivoParaBloquearOAgente, resultadosDizemContratado } from "./guarda";
import { textoAnonimizado } from "./anonimizar";
import {
  identificarProposta,
  mensagemAoParceiro,
  motivoParaNaoFecharPeloAgente,
  estimativaDaPropostaAHora,
  perguntaDoFecho,
  semOValorDoParceiro,
  type PedidoParaOFecho,
  type PropostaComOValorDoParceiro,
} from "./propostas-do-agente";
import { pendenteEmPalavras, type Pendente } from "./pendentes";
import { mensagemDeDisponibilidade, PARCEIROS_POR_RONDA, rondaDe, VOU_PERGUNTAR_AOS_PARCEIROS } from "./disponibilidade";
import { sobreOPedido } from "./sobre-o-pedido";
import { lerOQueValoriza } from "../vender-com-cabeca";
import { oParceiroJaDisseODia } from "../dia-do-parceiro-na-escolha";
import { condicaoJaIncluida, motivoParaAfirmarOQueInclui, oQueOServicoInclui } from "./o-que-o-servico-inclui";
import { mensagemEmCartoes } from "../propostas-em-cartoes";
import { nomeDoServicoDoOrcamento } from "../texto-do-orcamento-da-mesa";
import { entreAsHoras, janelaDeChegada, PORQUE_DA_JANELA } from "../janela-de-chegada";
import { codigoDoMotivo, type CodigoDePassagem } from "../motivos-de-passagem";

/** d241: o que o modelo faz com os dias que os parceiros já disseram na proposta. */
export const NOTA_DOS_DIAS_DA_PROPOSTA =
  "Os parceiros em jaDisseramOsDias já disseram na proposta quando podem ir (podeIr): diz-lhos já, por parceiro, com esses dias tal e qual, e pergunta qual prefere. Não perguntes a esses parceiros nem passes à equipa por causa da data.";

/** d197-F0: os códigos que a Vitória pode escolher ao passar à equipa (os outros são das regras). */
export const CODIGOS_DO_AGENTE = [
  "pediu_pessoa",
  "queixa",
  "dinheiro",
  "nao_sei",
  "noutra_lingua",
  "escolha_por_confirmar",
  "pedido_mudou",
  "desistencia",
  "cancelamento",
  "outro",
] as const satisfies readonly CodigoDePassagem[];

function eCodigoDoAgente(v: unknown): v is (typeof CODIGOS_DO_AGENTE)[number] {
  return typeof v === "string" && (CODIGOS_DO_AGENTE as readonly string[]).includes(v);
}


/** O pedido como a base o tem (as colunas que as ferramentas lêem). */
export type PedidoParaOAgente = PedidoParaOQueFalta & {
  status?: string | null;
  baseDoPreco?: string | null;
  /** d238: só para ler o `oQueValoriza` (o que o cliente valoriza, veio por recomendação). */
  rawOrderJson?: unknown;
};

export type LinhaLida = { direccao: string; texto: string; criadoEm?: string | null };

export type PerguntaDoSite = { pergunta: string; resposta: string };

/** O que as ferramentas precisam do mundo. Nos testes, uma base fingida. */
export type DependenciasDasFerramentas = {
  telefone: string;
  agora: Date;
  pedidosDoTelefone: () => Promise<number[]>;
  lerPedido: (id: number) => Promise<PedidoParaOAgente | null>;
  lerConversa: (quantas: number) => Promise<LinhaLida[]>;
  propostasDoPedido: (id: number) => Promise<string>;
  oQueOSiteSabe: () => string;
  /** d92: as propostas que o cliente pode escolher, com a conta e o regime (e o valor do parceiro, que fica no código). */
  propostasParaEscolher?: (id: number) => Promise<PropostaComOValorDoParceiro[]>;
  /** d92: o que o fecho pelo agente precisa de saber do pedido (valor único, já fechado, pago…). */
  pedidoParaOFecho?: (id: number) => Promise<PedidoParaOFecho>;
  /** d92: as perguntas frequentes do site que batem com a procura. */
  perguntasFrequentes?: (procura: string) => PerguntaDoSite[];
  /** d92: «Vitória agente — aceitar» ligado? Só muda o que as ferramentas dizem (o código é que age). */
  aceitarLigado?: boolean;
  /** d92: a sério (a resposta sai para o cliente)? Com o «aceitar» desligado, aí as acções passam à equipa (as perguntas do SIM não podem sair). */
  aoVivo?: boolean;
  /** d98: as fotografias que este número mandou pelo WhatsApp e ainda esperam pelo pedido (`whatsappFotosPendentes`). */
  fotografiasAEsperar?: () => Promise<number>;
  /** d159: o trabalho contratado e por fazer do pedido — o dia e a hora que o parceiro marcou. */
  trabalhoContratado?: (pedidoId: number) => Promise<{ dataCombinada: Date | string | null } | null>;
  /**
   * d197-F1: o estado do pedido pela fonte única (`estado-do-pedido.ts`) — a fase e a frase
   * que o site e a app dizem ao cliente. Sem ela (testes antigos), o `status` de sempre.
   */
  estadoDoPedido?: (pedidoId: number) => Promise<{ fase: string; frase: string } | null>;
  /**
   * d223: grava a resposta do cliente ao pedido de avaliação. A nota é só a que
   * o cliente escreveu (a do modelo só confirma); as palavras vêm da conversa,
   * tal e qual — nunca do modelo. `gravada` só se a base gravou.
   */
  gravarAvaliacao?: (pedidoId: number, nota: number | null) => Promise<{ gravada: boolean; soComentario?: boolean; porque?: string }>;
};

/**
 * d197-F1: O ESTADO, COMO O SITE E A APP O DIZEM. Antes, o modelo recebia o
 * `status` cru da base («novo», «aprovado»…) e traduzia-o como sabia; agora
 * recebe a fase e a frase da fonte única — a mesma da conta e da app.
 */
async function estadoParaOModelo(deps: DependenciasDasFerramentas, p: PedidoParaOAgente): Promise<{ estado: string | null; fase: string | null }> {
  const lido = deps.estadoDoPedido ? await deps.estadoDoPedido(p.id).catch(() => null) : null;
  return lido ? { estado: lido.frase, fase: lido.fase } : { estado: p.status ?? null, fase: null };
}

/**
 * d159: A CHEGADA DO PARCEIRO, como se diz ao cliente — a janela (−30/+30) e o
 * porquê, da mesma fonte do lembrete do dia e da resposta pronta
 * (`janela-de-chegada.ts`). Sem trabalho contratado com hora, nada.
 */
async function chegadaDoParceiro(deps: DependenciasDasFerramentas, pedidoId: number): Promise<Record<string, string>> {
  const t = deps.trabalhoContratado ? await deps.trabalhoContratado(pedidoId).catch(() => null) : null;
  const j = t ? janelaDeChegada(t.dataCombinada) : null;
  return j ? { janelaDeChegada: entreAsHoras(j), sobreAJanela: PORQUE_DA_JANELA } : {};
}

/** Os passos da recolha que o agente pode gravar (os mesmos validadores das regras). */
export const PASSOS_QUE_O_AGENTE_GRAVA = [
  "nome",
  "morada",
  "codigoPostal",
  "moradaDestino",
  "codigoPostalDestino",
  "andar",
  "elevador",
  "estacionamento",
  "andarDestino",
  "elevadorDestino",
  "estacionamentoDestino",
  "entulhoQuantidade",
  "quando",
  "descricao",
] as const satisfies readonly PassoDaRecolha[];

/** As que deixam uma acção à espera da confirmação do cliente (ou do parceiro), lida pelo código. */
export const FERRAMENTAS_QUE_PROPOEM = ["aceitar_proposta", "perguntar_ao_parceiro", "perguntar_datas_aos_parceiros", "cancelar_pedido"] as const;

const objecto = (properties: Record<string, unknown>, required: string[]) => ({
  type: "object" as const,
  properties,
  required,
  additionalProperties: false,
});
const PEDIDO = { type: "integer", description: "O número do pedido (sem o #)." };
const ESCOLHA = {
  type: "string",
  description: "Qual proposta, como o cliente a disse: o nome do parceiro, o valor («a de 85») ou a ordem («a primeira»).",
};

/**
 * AS FERRAMENTAS, numa ordem fixa (a cache de prompt depende de não mudarem
 * de uma chamada para a outra). `strict: true` em todas.
 */
export const FERRAMENTAS_DA_VITORIA: Anthropic.Beta.BetaTool[] = [
  {
    name: "pedidos_do_cliente",
    description: "Os pedidos deste cliente (deste número de WhatsApp): o número, o serviço e o estado de cada um, do mais recente para o mais antigo.",
    input_schema: objecto({}, []),
    strict: true,
  },
  {
    name: "ler_pedido",
    description:
      "Um pedido deste cliente: o serviço, o estado, a localidade, o andar, o elevador, o estacionamento, a data combinada ou preferida, a descrição, quantas fotografias tem (contando as que o cliente mandou pelo WhatsApp e ainda estão a caminho do pedido) e, num trabalho contratado com hora marcada, a janelaDeChegada do parceiro (a única hora que se diz ao cliente). Sem dados pessoais.",
    input_schema: objecto({ pedido: PEDIDO }, ["pedido"]),
    strict: true,
  },
  {
    name: "o_que_falta",
    description: "O que ainda falta saber num pedido deste cliente para os parceiros poderem fazer a proposta, pela ordem de perguntar.",
    input_schema: objecto({ pedido: PEDIDO }, ["pedido"]),
    strict: true,
  },
  {
    name: "propostas_vivas",
    description:
      "As propostas dos parceiros a um pedido deste cliente: como o cliente as vê, e para cada uma o regime de IVA do parceiro (com IVA, isento, a confirmar), a conta (trabalho do parceiro, taxa da plataforma, o IVA de cada um, o total) e uma explicação do IVA em palavras simples; e listaParaOCliente, a lista das propostas em cartões (d152), pronta a ir ao cliente tal e qual. Usa-a para qualquer pergunta sobre os valores ou o IVA de uma proposta. d241: podeIr, quando o parceiro disse na proposta os dias em que pode ir — é a resposta ao «quando?».",
    input_schema: objecto({ pedido: PEDIDO }, ["pedido"]),
    strict: true,
  },
  {
    name: "ler_conversa",
    description: "As últimas mensagens desta conversa de WhatsApp (até 40), da mais antiga para a mais recente.",
    input_schema: objecto({ mensagens: { type: "integer", description: "Quantas mensagens ler (1 a 40)." } }, ["mensagens"]),
    strict: true,
  },
  {
    name: "o_que_o_site_sabe",
    description:
      "O que o site da CLYON diz: os serviços, como funciona, os preços de referência (sem IVA e com IVA), o IVA, os andares, o entulho, como se paga e o que nunca se diz. Usa-a antes de falar de preços, de serviços ou de regras, mesmo que te pareça que já sabes.",
    input_schema: objecto({}, []),
    strict: true,
  },
  {
    name: "gravar_dado",
    description: "Grava no pedido um dado que o cliente disse (a morada, o andar, o elevador, a data…), pelos mesmos validadores da recolha. Diz o que ficou gravado.",
    input_schema: objecto(
      {
        pedido: PEDIDO,
        passo: { type: "string", enum: [...PASSOS_QUE_O_AGENTE_GRAVA], description: "O dado." },
        texto: { type: "string", description: "O que o cliente escreveu, tal e qual." },
      },
      ["pedido", "passo", "texto"],
    ),
    strict: true,
  },
  {
    name: "marcar_seguimento",
    description: "Marca para voltar a contactar o cliente sobre um pedido num dia e hora de Lisboa (das 9h00 às 19h59), quando ele pede para falar mais tarde.",
    input_schema: objecto(
      {
        pedido: PEDIDO,
        dia: { type: "string", description: "AAAA-MM-DD, em Lisboa." },
        hora: { type: "string", description: "hh:mm, em Lisboa." },
        nota: { type: "string", description: "O que ficou combinado, em poucas palavras (sem dados pessoais)." },
      },
      ["pedido", "dia", "hora", "nota"],
    ),
    strict: true,
  },
  {
    name: "passar_a_equipa",
    description:
      "Passa a conversa a uma pessoa da equipa da CLYON, com o motivo e a mensagem que o cliente vai ler (escrita por ti, natural, a dizer o que acontece a seguir). Usa só quando é mesmo preciso: o cliente pede uma pessoa, se queixa, há dinheiro que as ferramentas não explicam, uma ferramenta diz que passa à equipa, ou não sabes responder.",
    input_schema: objecto(
      {
        motivo: { type: "string", description: "Porquê, numa frase, para a equipa (sem dados pessoais)." },
        codigo: {
          type: "string",
          enum: [...CODIGOS_DO_AGENTE],
          description:
            "O motivo, em código: pediu_pessoa, queixa, dinheiro (que as ferramentas não explicam), nao_sei (não sabes responder com o que as ferramentas dão), noutra_lingua, escolha_por_confirmar, pedido_mudou, desistencia, cancelamento, ou outro.",
        },
        mensagem: { type: "string", description: "A mensagem ao cliente, curta e humana (passa pela mesma revisão)." },
        resumo: {
          type: "string",
          description:
            "d200 (F2.4): o resumo para a pessoa da equipa, em 3 linhas curtas, sem dados pessoais: 1) o que o cliente quer (o serviço e o pedido); 2) o que já foi dito ou feito; 3) o que falta decidir ou responder.",
        },
        jaReformulei: {
          type: "boolean",
          description:
            "d200 (F2.4): true se, nesta conversa, já perguntaste ao cliente por outras palavras o que ele queria (e confirmaste o serviço, se o deduziste) e mesmo assim não sabes responder. Com «nao_sei» e false, a ferramenta pede-te que reformules primeiro.",
        },
      },
      ["motivo", "codigo", "mensagem", "resumo", "jaReformulei"],
    ),
    strict: true,
  },
  {
    name: "propor_resposta",
    description:
      "Propõe a mensagem de WhatsApp a enviar ao cliente. Passa por uma revisão (os preços têm de vir das ferramentas desta conversa, o IVA nunca sozinho, «parceiro», português de Portugal, e a frase obrigatória de uma acção proposta). Se for recusada, diz porquê: reescreve, ou passa à equipa.",
    input_schema: objecto({ texto: { type: "string", description: "A mensagem, como o cliente a vai ler." } }, ["texto"]),
    strict: true,
  },
  {
    name: "aceitar_proposta",
    description:
      "Quando o cliente escolhe uma proposta: identifica-a, relê-a e prepara o fecho. NÃO fecha — devolve a pergunta que tens de pôr na resposta, tal e qual («… Responda SIM.»); quem fecha é o sistema, quando o cliente responder SIM. Se disser para passar à equipa, passa.",
    input_schema: objecto({ pedido: PEDIDO, escolha: ESCOLHA }, ["pedido", "escolha"]),
    strict: true,
  },
  {
    name: "cancelar_pedido",
    description:
      "Quando o cliente quer cancelar um pedido: confere se pode ser e devolve a pergunta que tens de pôr na resposta, tal e qual («Confirma que quer cancelar o pedido #N? Responda CANCELAR.»). NÃO cancela: só o CANCELAR do cliente, lido pelo sistema, cancela.",
    input_schema: objecto({ pedido: PEDIDO, motivo: { type: "string", description: "O que o cliente disse, em poucas palavras." } }, ["pedido", "motivo"]),
    strict: true,
  },
  {
    name: "perguntar_ao_parceiro",
    description:
      "Quando o cliente escolhe uma proposta COM uma condição que só o parceiro pode dizer («até quinta-feira», «só de manhã», «só a descida», «se levar também o frigorífico»): a pergunta SAI para o parceiro (WhatsApp e app) e a resposta dele volta ao cliente. NÃO é para o que o serviço já inclui (descer, carregar, o transporte, levar ao destino): isso responde-se logo, com o_que_o_servico_inclui. Depois dizes ao cliente, com naturalidade, que vais confirmar com o parceiro e que lhe dizes assim que ele responder (sem prometer o sim nem uma hora).",
    input_schema: objecto({ pedido: PEDIDO, escolha: ESCOLHA, condicao: { type: "string", description: "A condição, como o cliente a disse." } }, [
      "pedido",
      "escolha",
      "condicao",
    ]),
    strict: true,
  },
  {
    name: "perguntas_frequentes",
    description:
      "As perguntas frequentes do site da CLYON (como funciona, preços, IVA, cargas, esvaziamentos, limpeza depois de esvaziar, mudanças, zonas, pagamentos, cancelar, o selo dos parceiros) que batem com a procura. Usa-a para dúvidas gerais, antes de responder.",
    input_schema: objecto({ procura: { type: "string", description: "Duas ou três palavras do que o cliente quer saber." } }, ["procura"]),
    strict: true,
  },
  {
    name: "o_que_o_servico_inclui",
    description:
      "O que o serviço de um pedido deste cliente inclui sempre (numa recolha: descer, carregar, o transporte e levar a um destino legal), o que acontece se no dia houver mais, e o que só o parceiro pode dizer. Usa-a para «inclui o transporte?», «inclui a descida?», «levam para o lixo / a reciclagem?»: responde logo com isto, sem perguntar ao parceiro.",
    input_schema: objecto({ pedido: PEDIDO }, ["pedido"]),
    strict: true,
  },
  {
    name: "perguntar_datas_aos_parceiros",
    description:
      "d136: quando o cliente pergunta por datas ou disponibilidade ANTES de escolher («e datas para executar o serviço?», «esta semana termina amanhã, ainda assim conseguem?», «conseguem sábado?»): a pergunta SAI para todos os parceiros com proposta aberta no pedido (até 4), e as respostas voltam juntas ao cliente. Nunca respondas «depende de cada parceiro, escolha primeiro». A resposta leva, tal e qual, a frase que esta ferramenta devolve. Se o cliente já escolheu uma proposta com uma condição de dia, é perguntar_ao_parceiro. d241: os parceiros que já disseram na proposta os dias em que podem ir não são perguntados — vêm em jaDisseramOsDias, para dizeres já esses dias ao cliente.",
    input_schema: objecto(
      {
        pedido: PEDIDO,
        quando: {
          type: "string",
          description: "O dia ou o prazo que o cliente pede, curto, como se diz ao parceiro («amanhã (sexta) ou sábado», «esta semana», «até dia 2/12»); vazio se só perguntou quando pode.",
        },
      },
      ["pedido", "quando"],
    ),
    strict: true,
  },
  {
    name: "gravar_avaliacao",
    description:
      "d223: o cliente respondeu ao pedido de avaliação de um trabalho feito (uma nota de 1 a 5, «correu bem», «foram simpáticos»…). Grava a nota que ELE escreveu e as palavras DELE, tal e qual (lidas da conversa, não do que escreves). Usa-a SEMPRE que o cliente avalia um trabalho feito; nunca digas que registaste a avaliação sem ela ter devolvido gravada: true. Se ele não deu número, nota 0: fica o comentário, e podes perguntar «De 1 a 5, que nota dá?».",
    input_schema: objecto(
      {
        pedido: PEDIDO,
        nota: { type: "integer", enum: [0, 1, 2, 3, 4, 5], description: "O número que o cliente escreveu (1 a 5), ou 0 se não escreveu nenhum. Nunca deduzas uma nota de palavras." },
      },
      ["pedido", "nota"],
    ),
    strict: true,
  },
];

/** O que aconteceu nesta conversa com o agente (para a guarda e o resultado). */
export type EstadoDaConversa = {
  /**
   * Os resultados das ferramentas de leitura que vêm DAS FONTES DA CLYON (as
   * propostas, o que o site sabe, o que falta, as perguntas frequentes): a
   * ÚNICA origem dos euros que a guarda aceita.
   */
  resultados: unknown[];
  /**
   * O que o CLIENTE escreveu (a conversa, a descrição e os campos de texto do
   * pedido): o modelo lê-o, mas NUNCA conta como origem de euros — um valor
   * escrito pelo cliente não é um preço da CLYON.
   */
  lidoDoCliente: unknown[];
  /** A última resposta que passou na guarda. */
  respostaAceite: string | null;
  /** As que a guarda recusou, com o porquê. */
  recusadas: Array<{ texto: string; motivo: string }>;
  /** O motivo, se passou à equipa. */
  passouAEquipa: string | null;
  /** d200 (F2.4): já se pediu ao modelo, nesta volta, que reformulasse antes de passar? */
  reformulacaoPedida?: boolean;
  /** d197-F0: o código do motivo (`motivos-de-passagem.ts`), se passou à equipa. */
  codigoDaPassagem: CodigoDePassagem | null;
  /** A mensagem ao cliente ao passar à equipa (escrita pelo modelo, revista), ou null. */
  mensagemDeEquipa: string | null;
  /** O que teria feito (ensaio): uma linha por acção. */
  teriaFeito: string[];
  /**
   * d92: a sério, um dado do pedido ou um seguimento gravam-nos as regras de
   * sempre (o agente ainda não escreve no pedido): a volta acaba e respondem
   * as regras, que gravam e perguntam o que falta. O porquê, ou null.
   */
  deixarAsRegras: string | null;
  /** d92: a acção que fica à espera da confirmação do cliente (ou do parceiro). */
  pendente: Pendente | null;
  /** d92: a frase que a resposta tem de levar tal e qual (a pergunta do SIM ou do CANCELAR). */
  fraseObrigatoria: string | null;
  /**
   * d100: o que o_que_o_servico_inclui devolveu NESTA volta (o «inclui»), ou
   * null se não foi chamada. Sem ela, a revisão não deixa afirmar o que uma
   * proposta inclui; com ela, perguntar_ao_parceiro não pergunta isso.
   */
  incluidoNestaVolta: string[] | null;
  /** d223: gravar_avaliacao gravou nesta volta? Sem isso, a resposta não pode dizer que registou a avaliação. */
  avaliacaoGravada?: boolean;
};

export function estadoNovo(): EstadoDaConversa {
  return {
    resultados: [],
    lidoDoCliente: [],
    respostaAceite: null,
    recusadas: [],
    passouAEquipa: null,
    codigoDaPassagem: null,
    mensagemDeEquipa: null,
    teriaFeito: [],
    deixarAsRegras: null,
    pendente: null,
    fraseObrigatoria: null,
    incluidoNestaVolta: null,
  };
}

export type ResultadoDaFerramenta = { resultado: Record<string, unknown>; erro?: boolean };

const inteiro = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);
const texto = (v: unknown, max = 600) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const espacos = (s: string) => s.replace(/\s+/g, " ").trim();

/** d238: `{ oQueOClienteValoriza: ["pontualidade", …] }`, ou nada. */
function oQueOClienteValoriza(p: PedidoParaOAgente): { oQueOClienteValoriza?: string[] } {
  let raw: unknown = p.rawOrderJson;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }
  const v = lerOQueValoriza((raw as { oQueValoriza?: unknown } | null)?.oQueValoriza);
  return v ? { oQueOClienteValoriza: [...v.pontos] } : {};
}

function pedidoSemDadosPessoais(p: PedidoParaOAgente) {
  const fotos = (() => {
    try {
      const f = JSON.parse(String(p.filesJson ?? "[]"));
      return Array.isArray(f) ? f.length : 0;
    } catch {
      return 0;
    }
  })();
  return {
    pedido: p.id,
    servico: p.serviceType ?? null,
    estado: p.status ?? null,
    localidade: p.city ?? null,
    andar: p.floor ?? null,
    elevador: p.hasElevator ?? null,
    estacionamento: p.parkingDistance ?? null,
    dataCombinada: p.dataAgendada ? String(p.dataAgendada) : null,
    quando: p.dataAgendada ? String(p.dataAgendada) : (p.urgency ?? null),
    descricao: p.description ? textoAnonimizado(String(p.description), [p]) : null,
    fotografias: fotos,
    temNome: Boolean(String(p.contactName ?? "").trim()),
    temMorada: Boolean(String(p.address ?? "").trim()),
    temCodigoPostal: Boolean(String(p.postalCode ?? "").trim()),
    baseDoPreco: p.baseDoPreco ?? null,
  };
}

/**
 * AS FOTOGRAFIAS A CAMINHO — 23-11-2026 (d98). As que o cliente mandou pelo
 * WhatsApp antes de o pedido as receber ficam à espera dele; contavam 0, e a
 * Vitória pedia fotografias a quem as tinha acabado de mandar. Contam agora
 * (`fotografias` = no pedido + a caminho), com as duas partes ao lado.
 */
async function fotografiasAEsperar(deps: DependenciasDasFerramentas): Promise<number> {
  if (!deps.fotografiasAEsperar) return 0;
  const n = await deps.fotografiasAEsperar().catch(() => 0);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * d152 (29-11-2026): A LISTA EM CARTÕES PARA O AGENTE — o mesmo corpo da rotina,
 * da Mesa e da lista da Vitória (`propostas-em-cartoes.ts`), pela ordem em que
 * o cliente as vê (`n`), sem a saudação (o agente põe a dele). Sem propostas, null.
 */
export function listaEmCartoesDoAgente(
  pedidoId: number,
  servicoId: string | null,
  lista: ReadonlyArray<Pick<PropostaComOValorDoParceiro, "n" | "parceiro" | "conta" | "base"> & { podeIr?: string }>,
): string | null {
  if (lista.length === 0) return null;
  const base = lista[0]?.base;
  return (
    mensagemEmCartoes({
      saudacao: "",
      pedidoId,
      servico: nomeDoServicoDoOrcamento(servicoId),
      // d241: com os dias em que cada parceiro pode ir («📅 Pode ir …»).
      propostas: [...lista].sort((a, b) => a.n - b.n).map((x) => ({ parceiro: x.parceiro, total: x.conta.total, podeIr: x.podeIr ?? null })),
      unidade: base === "carga" || base === "hora" ? base : null,
    }).trim() || null
  );
}

function comAsQueEstaoAChegar<T extends { fotografias: number }>(lido: T, aChegar: number) {
  if (aChegar <= 0) return lido;
  return { ...lido, fotografias: lido.fotografias + aChegar, fotografiasNoPedido: lido.fotografias, fotografiasAChegar: aChegar };
}

/** O pedido, só se for deste telefone. */
async function doTelefone(deps: DependenciasDasFerramentas, id: number | null): Promise<PedidoParaOAgente | string> {
  if (id == null) return "Falta o número do pedido.";
  const meus = await deps.pedidosDoTelefone();
  if (!meus.includes(id)) return `O pedido #${id} não é deste cliente.`;
  const p = await deps.lerPedido(id);
  return p ?? `O pedido #${id} não existe.`;
}

const erro = (mensagem: string): ResultadoDaFerramenta => ({ resultado: { erro: mensagem }, erro: true });

/** Para a equipa (não é um erro): a ferramenta diz porquê, e o modelo chama passar_a_equipa. */
const paraAEquipa = (motivo: string): ResultadoDaFerramenta => ({
  resultado: { feito: false, passarAEquipa: true, motivo, oQueFazer: "Chama passar_a_equipa com este motivo e uma mensagem tua ao cliente." },
});

/** A escolhida, relida pelo código, e o porquê de não seguir (se houver). */
async function escolhida(
  deps: DependenciasDasFerramentas,
  pedidoId: number,
  dito: string,
  opcoes: { soPerguntar?: boolean } = {},
): Promise<{ proposta: PropostaComOValorDoParceiro } | { erro: string } | { equipa: string }> {
  const lista = deps.propostasParaEscolher ? await deps.propostasParaEscolher(pedidoId) : [];
  const id = identificarProposta(dito, lista);
  if (!id.ok) return { erro: id.porque };
  const pedido = deps.pedidoParaOFecho ? await deps.pedidoParaOFecho(pedidoId) : {};
  const motivo = motivoParaNaoFecharPeloAgente(id.proposta, pedido, deps.agora, opcoes);
  if (motivo) return { equipa: `Pedido #${pedidoId}, ${id.proposta.parceiro}: ${motivo}` };
  return { proposta: id.proposta };
}

/** As perguntas frequentes que batem com a procura (as palavras com 4+ letras), as melhores primeiro. */
export function procurarNasPerguntas(lista: readonly PerguntaDoSite[], procura: string, maximo = 5): PerguntaDoSite[] {
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  const palavras = norm(procura)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);
  if (palavras.length === 0) return lista.slice(0, maximo);
  return lista
    .map((q) => {
      const p = norm(q.pergunta);
      const r = norm(q.resposta);
      const pontos = palavras.reduce((s, w) => s + (p.includes(w) ? 3 : 0) + (r.includes(w) ? 1 : 0), 0);
      return { q, pontos };
    })
    .filter((x) => x.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, maximo)
    .map((x) => x.q);
}

/**
 * CORRE UMA FERRAMENTA. Nunca lança: um erro volta ao modelo como resultado
 * (`is_error`), para ele seguir ou passar à equipa.
 */
export async function correrFerramenta(
  nome: string,
  entrada: unknown,
  deps: DependenciasDasFerramentas,
  estado: EstadoDaConversa,
): Promise<ResultadoDaFerramenta> {
  const e = (entrada && typeof entrada === "object" ? entrada : {}) as Record<string, unknown>;
  const ensaio = deps.aceitarLigado !== true;
  if (deps.aoVivo && ensaio && (FERRAMENTAS_QUE_PROPOEM as readonly string[]).includes(nome)) {
    return paraAEquipa("Fechar, cancelar e perguntar ao parceiro pela Vitória estão desligados («Vitória agente — aceitar»): trata uma pessoa da equipa.");
  }
  try {
    switch (nome) {
      case "pedidos_do_cliente": {
        const ids = (await deps.pedidosDoTelefone()).slice(0, 10);
        const pedidos = [];
        for (const id of ids) {
          const p = await deps.lerPedido(id);
          if (p) pedidos.push({ pedido: p.id, servico: p.serviceType ?? null, ...(await estadoParaOModelo(deps, p)), localidade: p.city ?? null });
        }
        return guardar(estado, { pedidos }, { doCliente: true });
      }
      case "ler_pedido": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        // Só o que a CLYON calcula (a base do preço) fica como origem de euros; o texto do pedido é do cliente.
        const lido = {
          ...comAsQueEstaoAChegar(pedidoSemDadosPessoais(p), await fotografiasAEsperar(deps)),
          ...(await estadoParaOModelo(deps, p)),
          // d159: a janela de chegada do parceiro (a hora marcada −30/+30), a única hora que se diz ao cliente.
          ...(await chegadaDoParceiro(deps, p.id)),
          // d238: o que o cliente valoriza (veio por recomendação) — os pontos, sem as palavras dele.
          ...oQueOClienteValoriza(p),
        };
        return guardar(estado, lido, { doCliente: true, daClyon: { pedido: lido.pedido, baseDoPreco: lido.baseDoPreco } });
      }
      case "o_que_falta": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        // As fotografias a caminho do pedido (d98) não faltam: o cliente já as mandou.
        const aChegar = await fotografiasAEsperar(deps);
        const faltas = oQueFaltaNoPedido(p).filter((f) => !(f === "fotografias" && aChegar > 0));
        return guardar(estado, { pedido: p.id, falta: faltas, completo: faltas.length === 0 });
      }
      case "propostas_vivas": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        const lista = deps.propostasParaEscolher ? await deps.propostasParaEscolher(p.id) : [];
        const dataPreferida = p.urgency ?? null;
        return guardar(
          estado,
          {
            pedido: p.id,
            comoOClienteVe: await deps.propostasDoPedido(p.id),
            // d152: a lista em cartões, a mesma da rotina e da Mesa — um valor só por parceiro, o total com IVA.
            listaParaOCliente: listaEmCartoesDoAgente(p.id, p.serviceType ?? null, lista),
            // d200: numa proposta à hora, o total estimado (o mínimo de horas × a hora) para «qual é o preço total?».
            propostas: lista.map((x) => {
              const estimativaDoTotal = estimativaDaPropostaAHora(x);
              return estimativaDoTotal ? { ...semOValorDoParceiro(x), estimativaDoTotal } : semOValorDoParceiro(x);
            }),
            dataCombinada: p.dataAgendada ? String(p.dataAgendada) : null,
            dataPreferida,
          },
          // A data que o cliente preferiu é texto dele: não conta como origem de euros.
          { doCliente: false, semNaGuarda: ["dataPreferida"] },
        );
      }
      case "ler_conversa": {
        const n = Math.max(1, Math.min(40, inteiro(e.mensagens) ?? 20));
        const linhas = await deps.lerConversa(n);
        // A conversa é do cliente (e as respostas da CLYON repetem-no): nunca origem de euros.
        return guardar(
          estado,
          { mensagens: linhas.map((l) => ({ de: l.direccao === "in" ? "cliente" : "clyon", texto: l.texto, em: l.criadoEm ?? null })) },
          { doCliente: true },
        );
      }
      case "o_que_o_site_sabe":
        return guardar(estado, { oQueOSiteSabe: deps.oQueOSiteSabe() });
      case "o_que_o_servico_inclui": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        const inclui = oQueOServicoInclui(p.serviceType ?? null, p.baseDoPreco ?? null);
        estado.incluidoNestaVolta = [...(estado.incluidoNestaVolta ?? []), ...inclui.inclui];
        return guardar(estado, {
          pedido: p.id,
          ...inclui,
          nota: "O que está em «inclui» responde-se já, sem perguntar ao parceiro. Se a CLYON tinha proposto o fecho («… Responda SIM.»), responde e chama aceitar_proposta outra vez, para a pergunta do SIM ir na resposta.",
        });
      }
      case "perguntas_frequentes": {
        const todas = deps.perguntasFrequentes ? deps.perguntasFrequentes(texto(e.procura, 120)) : [];
        return guardar(estado, {
          perguntas: todas,
          nota: todas.length === 0 ? "Nada nas perguntas frequentes: usa o_que_o_site_sabe, ou passa à equipa se não souberes." : undefined,
        });
      }
      case "gravar_dado": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        if (deps.aoVivo) {
          estado.deixarAsRegras = `o cliente deu um dado do pedido #${p.id} (${texto(e.passo, 40)}): gravam as regras`;
          return { resultado: { feito: false, nota: "Isto grava o sistema de sempre, que responde ao cliente: termina sem propor resposta." } };
        }
        const passo = texto(e.passo) as (typeof PASSOS_QUE_O_AGENTE_GRAVA)[number];
        if (!(PASSOS_QUE_O_AGENTE_GRAVA as readonly string[]).includes(passo)) return erro("Esse dado não se grava por aqui.");
        const dito = texto(e.texto, 300);
        if (!dito) return erro("Falta o que o cliente disse.");
        const antes: DadosDaRecolha = {};
        const depois = guardarARespostaComoVeio(antes, passo, dito);
        const mudou = Object.fromEntries(
          Object.entries(depois).filter(([k, v]) => k !== "saltados" && JSON.stringify(v) !== JSON.stringify((antes as Record<string, unknown>)[k])),
        );
        if (Object.keys(mudou).length === 0) return erro("Não percebi um valor para gravar nesse texto: pergunte outra vez ao cliente.");
        estado.teriaFeito.push(`teria gravado no #${p.id}: ${passo}`);
        return { resultado: { ensaio: true, gravado: false, teriaGravado: mudou } };
      }
      case "marcar_seguimento": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        if (deps.aoVivo) {
          estado.deixarAsRegras = `o cliente quer falar mais tarde sobre o #${p.id}: marcam as regras`;
          return { resultado: { feito: false, nota: "Isto marca o sistema de sempre, que responde ao cliente: termina sem propor resposta." } };
        }
        const v = validarVoltarEm(e.dia, e.hora, deps.agora);
        if (!v.ok) return erro(v.porque);
        estado.teriaFeito.push(`teria marcado o seguimento do #${p.id} para ${String(e.dia)} às ${String(e.hora)}`);
        return { resultado: { ensaio: true, marcado: false, teriaMarcado: { pedido: p.id, dia: e.dia, hora: e.hora, nota: texto(e.nota, 200) } } };
      }
      case "passar_a_equipa": {
        const motivo = texto(e.motivo, 200) || "sem motivo";
        const mensagem = texto(e.mensagem, 800);
        /*
         * F2.4 — MENOS PASSAGENS (d200, 03-12-2026). «Não sei» sem ter tentado
         * outra vez passava logo: «O destino aonde vou morar?» foi parar à
         * equipa. Primeiro reformula-se uma vez (e confirma-se o serviço, se foi
         * deduzido); só depois se passa. Uma vez por volta: se insistir, passa.
         */
        if (e.codigo === "nao_sei" && e.jaReformulei === false && !estado.reformulacaoPedida) {
          estado.reformulacaoPedida = true;
          return {
            resultado: {
              passado: false,
              oQueFazer:
                "Antes de passar: pergunta ao cliente, por outras palavras e numa frase, o que ele quer dizer (se deduziste o serviço, confirma-o: «É uma mudança, certo?»). Entrega-a com propor_resposta. Só passa à equipa se ele já respondeu a uma pergunta assim e continuas sem saber.",
            },
          };
        }
        // F2.4: o resumo de 3 linhas vai com o motivo, para a pessoa da equipa ler.
        const resumo = texto(e.resumo, 500);
        estado.passouAEquipa = resumo ? `${motivo}\nResumo: ${resumo}` : motivo;
        estado.codigoDaPassagem = codigoDoMotivo(motivo, eCodigoDoAgente(e.codigo) ? e.codigo : null);
        // A mensagem dele passa pela mesma revisão; se não passar, sai a frase de sempre.
        const bloqueio = mensagem
          ? (motivoParaBloquearOAgente(mensagem, eurosDosResultados(estado.resultados)) ??
            motivoParaAfirmarOQueInclui(mensagem, estado.incluidoNestaVolta !== null) ??
            afirmaUmFechoQueNaoHouve(mensagem, resultadosDizemContratado(estado.resultados)))
          : "sem mensagem";
        estado.mensagemDeEquipa = bloqueio ? null : mensagem;
        // Passar à equipa desfaz o que estava a ser proposto.
        estado.pendente = null;
        estado.fraseObrigatoria = null;
        estado.teriaFeito.push(`passaria à equipa: ${motivo}`);
        return { resultado: { passado: true, mensagemAceite: !bloqueio, ...(bloqueio ? { porqueNao: bloqueio } : {}) } };
      }
      case "propor_resposta": {
        const t = texto(e.texto, 2000);
        let motivo = motivoParaBloquearOAgente(t, eurosDosResultados(estado.resultados));
        // d100: o que uma proposta inclui só se afirma com o_que_o_servico_inclui nesta volta (o #664).
        if (!motivo) motivo = motivoParaAfirmarOQueInclui(t, estado.incluidoNestaVolta !== null);
        if (!motivo && estado.fraseObrigatoria && !espacos(t).includes(espacos(estado.fraseObrigatoria))) {
          motivo = `Tem de levar, tal e qual, a frase: «${estado.fraseObrigatoria}»`;
        }
        // d210 (o #670): «Registei o seu SIM» sem fecho nenhum — quem fecha é o sistema.
        if (!motivo) motivo = afirmaUmFechoQueNaoHouve(t, resultadosDizemContratado(estado.resultados));
        // d223: «a sua avaliação ficou registada» só com gravar_avaliacao a gravar nesta volta.
        if (!motivo) motivo = afirmaUmaAvaliacaoQueNaoSeGravou(t, estado.avaliacaoGravada === true);
        if (motivo) {
          estado.recusadas.push({ texto: t, motivo });
          return {
            resultado: { aceite: false, motivo, oQueFazer: "Reescreve sem isso (os preços só como vieram das ferramentas), ou chama passar_a_equipa." },
            erro: true,
          };
        }
        estado.respostaAceite = t;
        return { resultado: { aceite: true } };
      }
      case "aceitar_proposta": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        const r = await escolhida(deps, p.id, texto(e.escolha, 200));
        if ("erro" in r) return erro(r.erro);
        if ("equipa" in r) return paraAEquipa(r.equipa);
        const prop = r.proposta;
        const frase = perguntaDoFecho(prop);
        estado.pendente = {
          tipo: "fecho",
          pedidoId: p.id,
          negociacaoId: prop.negociacaoId,
          parceiro: prop.parceiro,
          total: prop.conta.total,
          propostoEm: deps.agora.toISOString(),
        };
        estado.fraseObrigatoria = frase;
        estado.teriaFeito.push(pendenteEmPalavras(estado.pendente, ensaio));
        return guardar(estado, {
          proposto: true,
          fechado: false,
          fraseQueTemDeIrNaResposta: frase,
          proposta: semOValorDoParceiro(prop),
          nota: "Só o SIM do cliente fecha, lido pelo sistema. Podes juntar uma frase tua antes (curta).",
        });
      }
      case "perguntar_ao_parceiro": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        const condicao = texto(e.condicao, 200);
        if (!condicao) return erro("Falta a condição do cliente.");
        // d97 (o caso #664): o que o serviço já inclui não se pergunta ao parceiro — responde-se.
        // d100: nem o que o_que_o_servico_inclui já devolveu nesta volta.
        const jaIncluida = condicaoJaIncluida(condicao, p.serviceType ?? null, estado.incluidoNestaVolta ?? []);
        if (jaIncluida) {
          return guardar(estado, {
            perguntaPreparada: false,
            jaIncluido: true,
            resposta: jaIncluida,
            oQueFazer:
              "Não perguntes ao parceiro: responde ao cliente com isto. Se ele já escolheu a proposta, chama aceitar_proposta para a pergunta do SIM ir na resposta.",
          });
        }
        // d200: perguntar não fecha — numa mudança à hora a pergunta ao parceiro sai na mesma (o #725).
        const r = await escolhida(deps, p.id, texto(e.escolha, 200), { soPerguntar: true });
        if ("erro" in r) return erro(r.erro);
        if ("equipa" in r) return paraAEquipa(r.equipa);
        const prop = r.proposta;
        estado.pendente = {
          tipo: "parceiro",
          pedidoId: p.id,
          negociacaoId: prop.negociacaoId,
          parceiro: prop.parceiro,
          condicao,
          // O texto ao parceiro fica no código (leva o valor dele, que não vai ao modelo).
          mensagem: mensagemAoParceiro(prop, condicao, sobreOPedido(p)),
          sobre: sobreOPedido(p),
          propostoEm: deps.agora.toISOString(),
        };
        estado.fraseObrigatoria = null;
        estado.teriaFeito.push(pendenteEmPalavras(estado.pendente, ensaio));
        return guardar(estado, {
          perguntaPreparada: true,
          parceiro: prop.parceiro,
          proposta: semOValorDoParceiro(prop),
          oQueDizerAoCliente:
            "Que vais confirmar com o parceiro se consegue cumprir a condição e que lhe dizes assim que ele responder. Não prometas o sim nem uma hora.",
        });
      }
      case "perguntar_datas_aos_parceiros": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        const quando = texto(e.quando, 160) ?? "";
        const todas = deps.propostasParaEscolher ? await deps.propostasParaEscolher(p.id) : [];
        if (todas.length === 0) return erro(`O pedido #${p.id} ainda não tem propostas abertas: diz ao cliente que, assim que chegarem, lhe dizes quem pode e quando.`);
        /*
         * d241: A PROPOSTA TRAZ O DIA. Quem já disse na proposta os dias em que
         * pode ir (e eles servem ao que o cliente perguntou) não é perguntado:
         * a resposta vai já ao cliente, com esses dias. Só os outros entram na
         * ronda; se não sobra nenhum, nada sai para os parceiros nem para a equipa.
         */
        const jaDisseram = todas
          .filter((x) => x.podeIr && oParceiroJaDisseODia(x.diasDoParceiro ?? [], quando, deps.agora))
          .map((x) => ({ n: x.n, parceiro: x.parceiro, podeIr: x.podeIr as string }));
        const lista = todas.filter((x) => !jaDisseram.some((j) => j.n === x.n)).slice(0, PARCEIROS_POR_RONDA);
        if (lista.length === 0) {
          return guardar(estado, {
            perguntaPreparada: false,
            jaDisseramOsDias: jaDisseram,
            nota: NOTA_DOS_DIAS_DA_PROPOSTA,
          });
        }
        // d190: com o serviço e onde («mudança, Alfragide → Almada»).
        const mensagem = mensagemDeDisponibilidade(p.id, quando, sobreOPedido(p));
        const ronda = lista.map((x) => ({ negociacaoId: x.negociacaoId, parceiro: x.parceiro, mensagem }));
        const propostoEm = deps.agora.toISOString();
        estado.pendente = {
          tipo: "parceiro",
          pedidoId: p.id,
          negociacaoId: ronda[0].negociacaoId,
          parceiro: ronda.map((x) => x.parceiro).join(", "),
          condicao: quando || "quando pode fazer o serviço",
          mensagem,
          propostoEm,
          ronda,
          rondaId: rondaDe(p.id, propostoEm),
          sobre: sobreOPedido(p),
        };
        estado.fraseObrigatoria = VOU_PERGUNTAR_AOS_PARCEIROS;
        estado.teriaFeito.push(pendenteEmPalavras(estado.pendente, ensaio));
        return guardar(estado, {
          perguntaPreparada: true,
          parceiros: ronda.map((x) => x.parceiro),
          fraseQueTemDeIrNaResposta: VOU_PERGUNTAR_AOS_PARCEIROS,
          // d241: os que já disseram o dia na proposta dizem-se já, com os dias deles.
          ...(jaDisseram.length > 0 ? { jaDisseramOsDias: jaDisseram } : {}),
          nota:
            "Não prometas o sim nem uma hora. As respostas voltam juntas ao cliente, pelo sistema." +
            (jaDisseram.length > 0 ? ` ${NOTA_DOS_DIAS_DA_PROPOSTA}` : ""),
        });
      }
      case "gravar_avaliacao": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        const n = typeof e.nota === "number" && Number.isInteger(e.nota) && e.nota >= 1 && e.nota <= 5 ? e.nota : null;
        if (!deps.aoVivo || !deps.gravarAvaliacao) {
          estado.teriaFeito.push(`teria gravado a avaliação do #${p.id}${n ? ` (${n}/5)` : " (só o comentário)"}`);
          return { resultado: { ensaio: true, gravada: false, nota: "Em ensaio não se grava: não digas que ficou registada." } };
        }
        const r = await deps.gravarAvaliacao(p.id, n);
        if (r.gravada) estado.avaliacaoGravada = true;
        return {
          resultado: r.gravada
            ? { gravada: true, soComentario: r.soComentario === true, nota: r.soComentario ? "Ficaram as palavras dele, sem estrelas. Podes perguntar «De 1 a 5, que nota dá?»." : "Ficou gravada. Agradece numa frase." }
            : { gravada: false, porque: r.porque ?? "não gravou", nota: "Não digas que ficou registada." },
          erro: !r.gravada,
        };
      }
      case "cancelar_pedido": {
        const p = await doTelefone(deps, inteiro(e.pedido));
        if (typeof p === "string") return erro(p);
        const estadoDoPedido = String(p.status ?? "").toLowerCase();
        if (/cancel/.test(estadoDoPedido)) return erro(`O pedido #${p.id} já está cancelado.`);
        if (/conclu|complet/.test(estadoDoPedido)) return paraAEquipa(`Pedido #${p.id} concluído: o cliente quer cancelar`);
        const fecho = deps.pedidoParaOFecho ? await deps.pedidoParaOFecho(p.id) : {};
        if (fecho.trabalhoFeito) return paraAEquipa(`Pedido #${p.id} com o trabalho já feito: o cliente quer cancelar`);
        if (fecho.jaPago) return paraAEquipa(`Pedido #${p.id} com dinheiro pago: o cliente quer cancelar`);
        // d222 (dono, 05-12-2026): o contratado (ou com data) também se cancela — com a pergunta do SIM.
        const comSim = Boolean(fecho.temAcordada || p.dataAgendada);
        const frase = comSim ? perguntaDoSimDoCancelamento(p.id) : textoDaConfirmacaoDoCancelamento(p.id);
        estado.pendente = { tipo: "cancelar", pedidoId: p.id, propostoEm: deps.agora.toISOString(), ...(comSim ? { comSim: true } : {}) };
        estado.fraseObrigatoria = frase;
        estado.teriaFeito.push(pendenteEmPalavras(estado.pendente, ensaio));
        return { resultado: { proposto: true, cancelado: false, fraseQueTemDeIrNaResposta: frase, nota: comSim ? "Só o SIM do cliente cancela, lido pelo sistema; o parceiro contratado é avisado." : "Só o CANCELAR do cliente cancela, lido pelo sistema." } };
      }
      default:
        return erro(`Não há a ferramenta «${nome}».`);
    }
  } catch (err) {
    return erro(err instanceof Error ? `Falhou: ${err.message.slice(0, 160)}` : "Falhou.");
  }
}

/**
 * Guarda o que a ferramenta devolveu. O modelo recebe sempre o resultado todo;
 * à guarda dos € só chega o que veio das fontes da CLYON:
 *  - `doCliente`: o resultado é texto do cliente — vai para `lidoDoCliente`,
 *    e só entra em `resultados` o que vier em `daClyon` (se vier);
 *  - `semNaGuarda`: chaves de um resultado da CLYON que são texto do cliente.
 */
function guardar(
  estado: EstadoDaConversa,
  resultado: Record<string, unknown>,
  origem: { doCliente?: boolean; daClyon?: Record<string, unknown>; semNaGuarda?: readonly string[] } = {},
): ResultadoDaFerramenta {
  if (origem.doCliente) {
    estado.lidoDoCliente.push(resultado);
    if (origem.daClyon) estado.resultados.push(origem.daClyon);
  } else if (origem.semNaGuarda?.length) {
    const limpo: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(resultado)) {
      if (origem.semNaGuarda.includes(k)) estado.lidoDoCliente.push({ [k]: v });
      else limpo[k] = v;
    }
    estado.resultados.push(limpo);
  } else {
    estado.resultados.push(resultado);
  }
  return { resultado };
}
