import { A_CARTEIRA_VERIFICA_TODOS_OS_TRABALHOS } from "./pagamento-na-plataforma";
import { contaDoValorAcordado } from "./pagamento-directo";
import { quantoOProfissionalRecebe, taxasDaNegociacao, comSemFatura } from "./taxas-plataforma";
import { estaLibertado, faseDoTrabalho, quandoLiberta, type Trabalho } from "./trabalho";
import { modeloDaNegociacao } from "./iva-incluido";
import { dividaDoProfissional, temDividaDoProfissional } from "./divida-do-profissional";
import {
  dividaDoRegistoEmMao,
  foiPagoEmMaoPor,
  pagoAoProfissionalRegistado,
  tridDoAbatimentoAParte,
  tridDoAcertoDaFolha,
} from "./pago-em-mao";
import { partesDaDivida, porPagarDasPartes, type EstadoDaParte, type MarcaDaParte } from "./cobrancas-ao-profissional";
import { taxaAPassarAClyon } from "./taxa-a-passar-a-clyon";

/**
 * A carteira do profissional.
 *
 * Quatro números, e a diferença entre eles é a promessa toda da plataforma:
 *
 *   · POR COBRAR — o trabalho está feito e o cliente AINDA NÃO PAGOU. Não é
 *     dinheiro de ninguém: não está cá, não está lá, não há nada a libertar;
 *   · CATIVO — o cliente pagou à CLYON e ainda não confirmou que está feito. É
 *     a garantia dele. Para o profissional é a certeza de que o dinheiro
 *     existe e está do lado de cá — que é exactamente o que ele não tem quando
 *     combina por fora;
 *   · DISPONÍVEL — confirmado, e ainda não pedido;
 *   · A CAMINHO — pedido, e ainda não transferido.
 *
 * ⚠️ «CATIVO» TEM DE QUERER DIZER «TEMOS O DINHEIRO» — 17-09-2026.
 *
 * *«Os pagamentos recebidos vão para a conta usando o euPago; não fica nada no
 * euPago cativo, apenas o site diz isso — e não liberta o levantamento sem que
 * o cliente confirme o trabalho realizado.»*
 *
 * Como o dinheiro fica numa conta da CLYON e não numa caução do euPago, é o
 * SITE que segura a promessa. E uma promessa dita por software só vale se o
 * software se recusar a dizê-la quando não é verdade: um trabalho por pagar a
 * aparecer como «cativo» seria exactamente a mentira que
 * `pagamento-na-plataforma.ts` existe para não se repetir — um saldo cativo que
 * ninguém cativou.
 *
 * Por isso o pagamento MANDA SOBRE A FASE. Um trabalho confirmado pelo cliente
 * mas não pago não vai para «disponível»: fica em «por cobrar». Senão, a CLYON
 * transferia a um profissional dinheiro que nunca recebeu.
 *
 * Enquanto `A_PLATAFORMA_COBRA` for falso, isto só se aplica aos trabalhos
 * NOVOS — os de negociações abertas a partir de `VERIFICAR_PAGAMENTO_DESDE`
 * (01-10-2026). Os anteriores têm a carteira exactamente de sempre. Ver
 * `verificaOPagamento`.
 *
 * Todos os valores são LÍQUIDOS. O bruto não aparece em sítio nenhum do lado do
 * profissional: ver a decisão em taxas-plataforma.ts.
 */

export type TrabalhoNaCarteira = Trabalho & {
  negociacaoId: number;
  valorAcordado: number | null;
  /*
   * A COMISSÃO QUE ESTE TRABALHO TEVE, e não a de hoje.
   *
   * A taxa passou a poder mudar no backoffice (15-09-2026). Sem estas duas, a
   * carteira era recalculada à taxa actual sempre que alguém a abria — e
   * mudar a percentagem mexia no total ganho de trabalhos feitos e pagos há
   * meses. Vêm da linha da negociação; nulas querem dizer "anterior a isto" e
   * valem as de origem.
   */
  taxaProfissional?: number | string | null;
  taxaCliente?: number | string | null;
  /** d163: quando foi contratada / atribuída / aberta — decidem a fatura única (`taxasDaNegociacao`). */
  contratadaEm?: unknown;
  atribuidaEm?: unknown;
  createdAt?: unknown;
  /**
   * COMO O CLIENTE PAGOU — 21-09-2026. Nulo = na plataforma.
   *
   * Em «dinheiro» o valor foi entregue ao profissional em mão e NUNCA passou
   * pela CLYON. Não é por cobrar (já foi pago), não é cativo (não o temos), e
   * não pode ser disponível (não há de onde o transferir). É outro cesto —
   * `recebidoEmMao` — e é decidido ANTES de se perguntar se o cliente pagou.
   */
  formaDePagamento?: string | null;
  /**
   * POR ONDE ENTROU O PAGAMENTO QUE FECHOU ESTE TRABALHO — o `metodo` da linha
   * de `pagamentos` (multibanco, mbway, transferencia, numerario,
   * ao_profissional, abatimento). 01-11-2026.
   *
   * `ao_profissional` num trabalho da plataforma quer dizer que o cliente
   * pagou ao profissional em mão: conta como `formaDePagamento = 'dinheiro'`
   * (`foiPagoEmMao`), e a taxa fica a dever-se à CLYON (`dividasDe`). Ver
   * `pago-em-mao.ts`.
   */
  comoEntrou?: string | null;
  /** O valor dessa linha — o que ficou registado que o cliente pagou. */
  valorQueEntrou?: number | null;
  /**
   * QUANDO O CLIENTE PAGOU ESTE TRABALHO À CLYON. `null` = ainda não pagou.
   *
   * Vem da tabela `pagamentos` (ver `negociacoesPagas`), e não da negociação:
   * um pagamento é um facto do banco, não um estado do acordo.
   *
   * Só conta quando `verificaOPagamento` diz que sim — com `A_PLATAFORMA_COBRA`
   * ligado, ou num trabalho novo (01-10-2026). Nos outros nem se pergunta à
   * base, e a carteira comporta-se como sempre se comportou.
   */
  clientePagouEm?: Date | string | null;
  /**
   * QUANDO ESTA NEGOCIAÇÃO FOI ABERTA — o `createdAt` da linha em `negociacoes`.
   *
   * É o marco da data de corte (`VERIFICAR_PAGAMENTO_DESDE`). Em falta, o
   * trabalho conta como ANTERIOR ao corte: é o lado em que nada muda.
   */
  negociacaoCriadaEm?: Date | string | null;
  /**
   * EM DINHEIRO COM IVA INCLUÍDO: QUANDO O PROFISSIONAL PAGOU À CLYON O IVA E
   * A COMISSÃO deste trabalho. `null` = ainda não pagou. 01-10-2026.
   *
   * Vem da mesma tabela que `clientePagouEm` (`negociacaoPaga`): numa
   * negociação em dinheiro com IVA incluído, o único pagamento que entra na
   * CLYON é o dele. Ver `dividasDe`.
   */
  dividaPagaEm?: Date | string | null;
  /**
   * A DÍVIDA DESTE TRABALHO FOI PAGA COM O SALDO DELE — 01-10-2026.
   *
   * "E se o profissional não pagar a dívida? — Abater no saldo + bloquear." —
   * decisão do dono, 01-10-2026.
   *
   * Preenchido quando o pagamento que fechou a dívida (`dividaPagaEm`) é um
   * ABATIMENTO — a CLYON ficou com essa parte do saldo disponível dele em vez
   * de lha transferir —, e nulo quando ele a pagou por referência. O valor é o
   * da linha em `pagamentos`, que é o facto; a data e o levantamento são para
   * se poder dizer «abatida no levantamento #N». Ver `carteiraDe`, onde este
   * valor SAI do disponível, e `abater-dividas-no-saldo.ts`, onde nasce.
   */
  dividaAbatida?: {
    valor: number;
    em: Date | string | null;
    levantamentoId: number | null;
  } | null;
  /**
   * UM TRABALHO CLYON DE VALOR FIXO — 02-10-2026. Quem paga ao profissional é
   * a CLYON: o preço do cliente foi combinado com ela e passa por fora, e não
   * há pagamento nenhum desta negociação para esperar. Para a carteira, «o
   * cliente pagou» é verdade desde o início — confirmado o trabalho, o valor
   * fica disponível. Ver `oferta-clyon.ts`.
   *
   * DESDE A d31 (15-11-2026, o #612) já não: o pagamento do cliente liga-se à
   * negociação (d16) e a CLYON paga-lhe com ele. Só conta como pago quando
   * entrou, ou quando a CLYON já lhe transferiu (`oClientePagou`).
   */
  pagoPelaClyon?: boolean;
  /**
   * AS PARTES DA DÍVIDA JÁ MARCADAS — 11-11-2026 (dono). O IVA e a taxa da
   * plataforma pagam-se cada um por si (`cobrancas-ao-profissional.ts`); são
   * as marcas activas de `cobrancasAoProfissional` deste trabalho.
   */
  marcasDaDivida?: MarcaDaParte[];
  /**
   * O QUE SE LHE TRANSFERIU DE FACTO num trabalho já pago (`pagoEm`), quando
   * uma folha final mudou o valor depois (d38 v2): o que ele recebia antes.
   * Nulo = o que se transferiu é o que o trabalho vale hoje (como sempre).
   */
  pagoAoProfissionalValor?: number | null;
  /** A reserva do valor único (d39), em cêntimos — gravada ao fechar (reserva-na-base.ts). */
  reservaCent?: number | null;
  /** d188: a CLYON assume o IVA da taxa neste trabalho — o parceiro passa só a taxa (`iva-da-taxa-assumido.ts`). */
  ivaDaTaxaAssumido?: boolean;
  /**
   * d205: marcado «Sem fatura» (1) — lido por `taxasDaNegociacao`: a taxa leva o
   * IVA por dentro e o parceiro passa só a taxa (`pagamento-directo.ts`).
   */
  semFactura?: number | null;
  /** O método da linha que fechou a dívida inteira em `pagamentos`, quando fechou. */
  dividaFechadaPor?: string | null;
  /**
   * O MODELO DE 15-11-2026 — d10 (`novo-modelo.ts`). O cliente pagou-lhe o
   * trabalho diretamente: o valor está com ele (como no dinheiro) e, ao fechar,
   * nasce o valor em atraso — a taxa da plataforma e o IVA dela. Decide-o
   * `trabalhosDaCarteira`; ausente = modelo antigo.
   */
  noNovoModelo?: boolean;
  /**
   * UM TRABALHO CLYON (valor fixo combinado pela CLYON) — d89, 23-11-2026.
   * Decide-o `trabalhosDaCarteira` pela negociação e pelo pedido. Só serve para
   * a dívida de um Trabalho CLYON pago ao profissional ir para o mesmo sítio do
   * valor a passar à CLYON (`eValorAPassarAClyon`).
   */
  trabalhoClyon?: boolean;
};

/**
 * O PRAZO DAS DÍVIDAS DOS TRABALHOS CLYON PAGOS AO PROFISSIONAL — d89 (CEO e
 * dono, 23-11-2026). Passam a contar como o valor a passar à CLYON (4 dias e
 * depois stand-by), mas sem castigo para trás: o prazo das que já existiam conta
 * a partir daqui (o deploy), e nunca do dia em que nasceram.
 */
export const DIVIDAS_DOS_TRABALHOS_CLYON_CONTAM_DESDE = new Date("2026-11-23T16:00:00Z");

/** Opções de leitura da carteira. Existem para os testes poderem ver os dois mundos. */
export type ComoLerACarteira = {
  /**
   * A plataforma já cobra o cliente?
   *
   * Vem de `A_CARTEIRA_VERIFICA_TODOS_OS_TRABALHOS` por omissão (até 30-10-2026 era `A_PLATAFORMA_COBRA`). É um parâmetro e não uma leitura
   * directa da constante para que os testes possam provar os DOIS
   * comportamentos — o de hoje e o do dia em que o interruptor mudar — sem ter
   * de mexer num ficheiro do produto para os correr.
   */
  aPlataformaCobra?: boolean;
};

export type Levantamento = {
  id: number;
  valor: number;
  /** "pedido", "pago" ou "recusado". */
  estado: string;
};

export type Carteira = {
  /**
   * Trabalho feito que o cliente ainda não pagou.
   *
   * Não é dinheiro de ninguém e não se levanta. Com a plataforma a não cobrar,
   * só os trabalhos novos (`VERIFICAR_PAGAMENTO_DESDE`) podem cá cair — nos
   * anteriores não há pagamentos por onde esperar.
   */
  porCobrar: number;
  /** Fechado e pago pelo cliente, à espera da confirmação. */
  cativo: number;
  /** Confirmado, menos o que já pediu ou levantou. */
  disponivel: number;
  /** Pedido e ainda por transferir. */
  aCaminho: number;
  /**
   * Já transferido: os levantamentos pagos e, desde 18-10-2026, os trabalhos
   * que a CLYON lhe pagou um a um («pago ao profissional», `pagoEm`).
   */
  levantado: number;
  /**
   * RECEBIDO EM MÃO — trabalho pago em dinheiro, no local, já feito.
   *
   * Conta no total ganho e em mais lado nenhum: não se transfere, porque
   * nunca esteve cá. Um profissional que recebeu 120 € em notas e viu 112,80 €
   * «disponíveis» na CLYON podia pedi-los — e o único travão era uma pessoa no
   * backoffice a olhar para um número. Foi o defeito que este cesto fecha.
   */
  recebidoEmMao: number;
  /**
   * ABATIDO EM DÍVIDAS — a parte do saldo com que a CLYON se pagou do IVA e da
   * comissão de trabalhos em dinheiro (01-10-2026). Saiu do disponível como
   * sai um levantamento, só que para a CLYON e não para o banco dele. Sem esta
   * linha, «ganhei 500, levantei 375, tenho 0» não se explicava.
   */
  abatidoEmDividas: number;
  /** Tudo o que já ganhou, líquido — cativo e recebido em mão incluídos. */
  totalGanho: number;
};

/**
 * Mínimo por transferência.
 *
 * Não é para segurar dinheiro de ninguém: cada transferência tem um custo fixo,
 * e um pedido de dois euros gasta mais a processar do que vale.
 */
export const MINIMO_PARA_LEVANTAR = 10;

function aosCentimos(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * O QUE JÁ SAIU PARA ELE NUM TRABALHO PAGO — d38 v2. O valor transferido,
 * nunca mais do que o trabalho vale hoje: se a folha final lhe deu mais, a
 * diferença fica na carteira (o acerto a favor); se lhe deu menos, a
 * carteira não lhe tira nada por aqui (a diferença contra ele é uma dívida,
 * à parte).
 */
export function jaTransferidoDe(t: Pick<TrabalhoNaCarteira, "pagoAoProfissionalValor">, valor: number): number {
  const p = t.pagoAoProfissionalValor;
  if (p == null || !Number.isFinite(p) || p < 0) return valor;
  return aosCentimos(Math.min(valor, p));
}

/**
 * O CRÉDITO DA RESERVA NEGATIVA — d39. No modelo de 15-11, com valor único: se
 * o parceiro pediu tanto mais que a parte da CLYON (taxa + reserva) fica abaixo
 * de zero, ele fatura ao cliente o que o cliente paga e a CLYON paga-lhe o
 * resto por crédito na carteira (`pagamento-directo.ts`). Conta com o trabalho
 * feito, como a dívida. 0 em todos os outros.
 */
export function creditoDaReservaDe(t: TrabalhoNaCarteira, agora: Date): number {
  if (t.noNovoModelo !== true || !t.reservaCent) return 0;
  if (faseDoTrabalho(t) === "a_negociar" || !estaLibertado(t, agora)) return 0;
  const v = t.valorAcordado;
  if (v == null || !Number.isFinite(v)) return 0;
  const c = contaDoValorAcordado(v, comSemFatura(taxasDaNegociacao(t), t.semFactura), "normal", t.reservaCent);
  return c ? c.creditoAoProfissionalCent / 100 : 0;
}

/** O acerto a favor do profissional num trabalho pago: o que a folha final lhe deu a mais. 0 sem acerto. */
export function acertoAFavorDe(t: TrabalhoNaCarteira): number {
  if (faseDoTrabalho(t) !== "pago") return 0;
  const valor = liquido(t);
  return aosCentimos(valor - jaTransferidoDe(t, valor));
}

/**
 * O ACERTO CONTRA O PROFISSIONAL num trabalho pago — d38 v2. A folha final deu-
 * -lhe menos do que se lhe transferiu: a diferença (transferido − o que vale
 * hoje) é uma dívida dele à CLYON, à parte (`dividasDe`). 0 sem acerto.
 */
export function acertoContraDe(t: TrabalhoNaCarteira): number {
  if (faseDoTrabalho(t) !== "pago") return 0;
  if (foiPagoEmMao(t)) return 0;
  const p = t.pagoAoProfissionalValor;
  if (p == null || !Number.isFinite(p) || p < 0) return 0;
  return Math.max(0, aosCentimos(p - liquido(t)));
}

/** «acerto da folha final do pedido #524» — o nome do acerto, a favor (carteira) ou contra (dívida). */
export function acertoEmPalavras(pedidoId: number | null): string {
  return pedidoId != null ? `acerto da folha final do pedido #${pedidoId}` : "acerto da folha final";
}

function numeroDoPedido(v: unknown): number | null {
  return v != null && Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null;
}

function liquido(t: TrabalhoNaCarteira): number {
  const v = t.valorAcordado;
  if (v == null || !Number.isFinite(v)) return 0;
  return quantoOProfissionalRecebe(v, taxasDaNegociacao(t));
}

/** O serviço foi pago ao profissional em mão, no local? */
export function foiPagoEmMao(t: Pick<TrabalhoNaCarteira, "formaDePagamento" | "comoEntrou" | "noNovoModelo">): boolean {
  // Combinado em dinheiro, OU registado nos Pagamentos como pago ao
  // profissional (01-11-2026) — a mesma pergunta dos Pagamentos. Ver
  // `pago-em-mao.ts`. Desde 15-11-2026 (d10), todo o trabalho do modelo novo.
  return foiPagoEmMaoPor(t.formaDePagamento, t.comoEntrou) || t.noNovoModelo === true;
}

/**
 * Quanto é que este profissional já recebeu em dinheiro, no local.
 *
 * Só o que já está FEITO — confirmado, ou libertado pelo prazo. Um trabalho
 * em dinheiro ainda por fazer não é dinheiro recebido; é um trabalho por
 * fazer, e vê-se na lista de trabalhos, não na carteira.
 *
 * Exportada pela mesma razão de `porCobrarDe`: o livro não tem movimento para
 * isto (nada se moveu pela CLYON) e recebe-o de fora, da mesma função.
 */
export function recebidoEmMaoDe(trabalhos: TrabalhoNaCarteira[], agora: Date): number {
  let total = 0;
  for (const t of trabalhos) {
    if (!foiPagoEmMao(t)) continue;
    if (faseDoTrabalho(t) === "a_negociar") continue;
    if (estaLibertado(t, agora)) total += liquido(t);
  }
  return aosCentimos(total);
}

/**
 * A PARTIR DE QUANDO A CARTEIRA PERGUNTA SE O CLIENTE PAGOU — 01-10-2026.
 *
 * *«Ligar, só para trabalhos novos.»* — decisão do dono, 01-10-2026.
 *
 * A regra de 17-09-2026 é que um trabalho confirmado mas NÃO pago fica «por
 * cobrar», nunca «disponível» (nem pelo prazo automático dos 7 dias). Só que
 * ela dependia de `A_PLATAFORMA_COBRA`, que está em `false` por outra razão (o
 * cliente não paga sozinho pelo link) — e com ele desligado a carteira mostrava
 * «disponível», e deixava pedir o levantamento, de dinheiro que o cliente
 * ainda não tinha pago.
 *
 * Ligar para todos punha em «por cobrar» os trabalhos anteriores a 17-09-2026,
 * pagos em mão sem deixar registo. Por isso há um corte: os trabalhos novos
 * ficam com a regra, os antigos ficam exactamente como estavam.
 *
 * O MARCO É A ABERTURA DA NEGOCIAÇÃO (`negociacoes.createdAt`), e não a
 * confirmação:
 *
 *   · é fixo desde o primeiro dia — um trabalho nunca muda de regime a meio.
 *     Pela confirmação, o mesmo trabalho por pagar aparecia «cativo» até ser
 *     confirmado e saltava para «por cobrar» no dia em que o era; e a
 *     libertação pelo prazo nem escreve a data;
 *   · uma negociação aberta a partir do corte foi, à força, CONTRATADA a partir
 *     do corte. Nenhum trabalho contratado antes de 01-10-2026 muda — que é a
 *     outra metade da decisão. A confirmação não dá essa garantia: um trabalho
 *     antigo pago em mão sem registo e confirmado hoje caía em «por cobrar»;
 *   · não há coluna com a data da contratação (o `updatedAt` muda a cada
 *     escrita), e uma nova só existiria para os trabalhos de hoje em diante.
 *
 * O preço, dito: uma negociação aberta antes do corte e contratada depois fica
 * no regime antigo. É uma janela que se fecha sozinha em poucas semanas, e
 * nesses trabalhos o travão continua a ser o backoffice.
 *
 * Meia-noite de Lisboa (UTC+1 no Verão). O `createdAt` é escrito pelo relógio
 * do MySQL, em UTC no Railway, e lido como UTC pela Vercel.
 */
export const VERIFICAR_PAGAMENTO_DESDE = new Date("2026-10-01T00:00:00+01:00");

function comoData(v: Date | string | null | undefined): Date | null {
  if (v == null) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * A CARTEIRA PERGUNTA SE O CLIENTE PAGOU ESTE TRABALHO?
 *
 * Sim com `A_PLATAFORMA_COBRA` ligado (para todos), ou num trabalho cuja
 * negociação foi aberta a partir de `VERIFICAR_PAGAMENTO_DESDE`. Sem data, não
 * — o lado do corte em que nada muda.
 *
 * É também o que decide se se vai à tabela dos pagamentos
 * (`carteira-do-profissional.ts`): perguntar só por estes.
 */
export function verificaOPagamento(
  t: Pick<TrabalhoNaCarteira, "negociacaoCriadaEm">,
  opcoes: ComoLerACarteira = {},
): boolean {
  if (opcoes.aPlataformaCobra ?? A_CARTEIRA_VERIFICA_TODOS_OS_TRABALHOS) return true;
  const criada = comoData(t.negociacaoCriadaEm);
  return criada != null && criada.getTime() >= VERIFICAR_PAGAMENTO_DESDE.getTime();
}

/**
 * O CLIENTE JÁ PAGOU ESTE TRABALHO?
 *
 * Quando a carteira não pergunta (`verificaOPagamento` falso), a resposta é
 * sempre «sim» — e tem de ser: para esses trabalhos não há registo de
 * pagamentos, e responder «não» punha-os todos em «por cobrar» de um dia para
 * o outro.
 */
export function oClientePagou(
  t: TrabalhoNaCarteira,
  opcoes: ComoLerACarteira = {},
): boolean {
  if (!verificaOPagamento(t, opcoes)) return true;
  /*
   * UM TRABALHO CLYON — d31 (CEO e dono, 15-11-2026; o #612). A CLYON paga ao
   * parceiro, mas com o dinheiro que o cliente lhe pagou: era «pago desde o
   * início», e a carteira mostrava «pode pedir a transferência» (ou «o cliente
   * já pagou») de um valor que ainda não tinha entrado. Conta como pago quando
   * o pagamento do cliente entrou — a mesma pergunta dos Pagamentos — ou
   * quando a CLYON já lho transferiu (`pagoEm`): aí o dinheiro já é dele.
   */
  if (t.pagoPelaClyon) return t.clientePagouEm != null || t.pagoEm != null;
  return t.clientePagouEm != null;
}

/**
 * O CLIENTE JÁ PAGOU? — A RESPOSTA DO CARTÃO DO TRABALHO (painel e app Pro),
 * d65 (17-11-2026). A lista dos trabalhos dava `null` a todos os Trabalhos
 * CLYON, e `null` lê-se «disponível na sua carteira» — enquanto a carteira e
 * o backoffice, pela regra da d31, diziam «à espera do cliente». Agora é a
 * MESMA pergunta da carteira (`oClientePagou`), com o `pagoPelaClyon` dela.
 *
 * `null` quando a pergunta não existe: a carteira não verifica este trabalho
 * (anterior ao corte), foi pago em mão, ou segue o modelo de 15-11 (o cliente
 * paga-lhe a ele).
 */
export function clientePagouNoCartao(
  t: {
    negociacaoCriadaEm: Date | string | null | undefined;
    formaDePagamento?: string | null;
    comoEntrou?: string | null;
    noNovoModelo?: boolean;
    /** Um Trabalho CLYON: a CLYON paga-lhe com o que o cliente lhe pagou (d31). */
    trabalhoClyon: boolean;
    /** Quando o pagamento do cliente entrou (a tabela dos pagamentos); nulo = não entrou. */
    clientePagouEm: Date | string | null | undefined;
    pagoEm?: Date | string | null;
  },
  opcoes: ComoLerACarteira = {},
): boolean | null {
  if (t.noNovoModelo === true) return null;
  const negociacaoCriadaEm = t.negociacaoCriadaEm ?? null;
  if (!verificaOPagamento({ negociacaoCriadaEm }, opcoes)) return null;
  if (foiPagoEmMao({ formaDePagamento: t.formaDePagamento ?? null, comoEntrou: t.comoEntrou ?? null, noNovoModelo: false })) {
    return null;
  }
  return oClientePagou(
    {
      negociacaoCriadaEm,
      pagoPelaClyon: t.trabalhoClyon,
      clientePagouEm: t.clientePagouEm ?? null,
      pagoEm: t.pagoEm ?? null,
    } as TrabalhoNaCarteira,
    opcoes,
  );
}

/**
 * PARA ONDE VAI O VALOR DE UM TRABALHO QUE ACABOU DE SER DADO POR CONCLUÍDO.
 *
 * Existe para o email do «trabalho confirmado» — 29-09-2026. Dizia sempre
 * «ficaram disponíveis na sua carteira, pode pedir a transferência», e há
 * três respostas diferentes, que são exactamente as três que `carteiraDe` já
 * dá, pela mesma ordem:
 *
 *   · EM MÃO — foi pago em dinheiro, no local: está com ele e não se
 *     transfere nada (`foiPagoEmMao`, decidido antes de tudo);
 *   · POR COBRAR — o cliente ainda não pagou: o valor não existe do lado de
 *     cá, e só passa para a carteira quando o pagamento entrar
 *     (`oClientePagou`);
 *   · DISPONÍVEL — pago e dado por concluído.
 *
 * Não é uma regra nova: são os mesmos dois predicados, na mesma ordem. Se a
 * carteira mudar de ideias sobre um deles, o email muda com ela.
 */
export type DestinoDoValor = "disponivel" | "por_cobrar" | "em_mao";

export function destinoDoValorConcluido(
  t: TrabalhoNaCarteira,
  opcoes: ComoLerACarteira = {},
): DestinoDoValor {
  if (foiPagoEmMao(t)) return "em_mao";
  if (!oClientePagou(t, opcoes)) return "por_cobrar";
  return "disponivel";
}

/**
 * Quanto é que este profissional tem em trabalho feito e por pagar.
 *
 * Existe como função própria — e exportada — porque é usada de dois sítios: da
 * carteira calculada e do livro de movimentos. O livro NÃO tem uma linha para
 * isto, e não deve ter: um movimento é dinheiro que se moveu, e aqui não se
 * moveu nada ainda. Escrever nele um trabalho por pagar era voltar a pôr no
 * livro uma coisa que não aconteceu.
 */
export function porCobrarDe(
  trabalhos: TrabalhoNaCarteira[],
  opcoes: ComoLerACarteira = {},
): number {
  let total = 0;
  for (const t of trabalhos) {
    if (faseDoTrabalho(t) === "a_negociar") continue;
    // Pago em mão não é por cobrar: já foi cobrado, ao profissional, no local.
    if (foiPagoEmMao(t)) continue;
    if (!oClientePagou(t, opcoes)) total += liquido(t);
  }
  return aosCentimos(total);
}

/**
 * O que já se tirou do saldo dele para pagar dívidas à CLYON.
 *
 * Exportada pela razão de `porCobrarDe`: o livro (`livro-da-carteira.ts`) tem
 * de chegar ao mesmo número, e tem um movimento seu para isto.
 */
export function abatidoEmDividasDe(trabalhos: TrabalhoNaCarteira[]): number {
  let total = 0;
  for (const t of trabalhos) {
    const v = t.dividaAbatida?.valor;
    if (v != null && Number.isFinite(v) && v > 0) total += v;
  }
  return aosCentimos(total);
}

export function carteiraDe(
  trabalhos: TrabalhoNaCarteira[],
  levantamentos: Levantamento[],
  agora: Date,
  opcoes: ComoLerACarteira = {},
): Carteira {
  let porCobrar = 0;
  let cativo = 0;
  let ganhoLibertado = 0;
  let recebidoEmMao = 0;
  let pagoDirecto = 0;

  for (const t of trabalhos) {
    if (faseDoTrabalho(t) === "a_negociar") continue;
    const valor = liquido(t);

    /*
     * O DINHEIRO EM MÃO DECIDE-SE PRIMEIRO — antes de perguntar se o cliente
     * pagou à CLYON, porque a pergunta não faz sentido: pagou ao profissional.
     * Só conta depois de feito; antes disso não é dinheiro de ninguém ainda.
     */
    if (foiPagoEmMao(t)) {
      if (estaLibertado(t, agora)) recebidoEmMao += valor;
      // A reserva negativa do valor único (d39): a CLYON paga-lhe a diferença por crédito.
      ganhoLibertado += creditoDaReservaDe(t, agora);
      continue;
    }

    /*
     * O PAGAMENTO MANDA SOBRE A FASE, e a ordem destas duas linhas é a regra
     * toda. Um trabalho confirmado pelo cliente mas NÃO PAGO não pode ir para
     * «disponível»: seria a CLYON a transferir dinheiro que nunca recebeu.
     */
    if (!oClientePagou(t, opcoes)) {
      porCobrar += valor;
      continue;
    }

    // A libertação por prazo conta como confirmada mesmo antes de alguém correr
    // o processo que grava a data — senão o profissional via o prazo passar e o
    // dinheiro continuar preso, que é a única coisa que não lhe podemos fazer.
    if (estaLibertado(t, agora)) {
      ganhoLibertado += valor;
      // O que saiu de facto (d38 v2): a mais da folha final fica disponível.
      if (faseDoTrabalho(t) === "pago") pagoDirecto += jaTransferidoDe(t, valor);
    } else cativo += valor;
  }

  let aCaminho = 0;
  let levantado = 0;
  for (const l of levantamentos) {
    if (l.estado === "pedido") aCaminho += l.valor;
    else if (l.estado === "pago") levantado += l.valor;
    // "recusado" não desconta nada: o dinheiro voltou a estar disponível.
  }
  /*
   * ⚠️ O «PAGO AO PROFISSIONAL» DO BACKOFFICE É UMA TRANSFERÊNCIA FEITA —
   * 18-10-2026, decisão do dono.
   *
   * O backoffice paga de duas maneiras: um levantamento que ele pediu, ou um
   * trabalho de cada vez (`pagoEm`, «pago ao profissional» nas Carteiras e nos
   * Pagamentos). A segunda nunca saía do disponível: o trabalho continuava
   * «libertado», e a carteira dele mostrava como levantável dinheiro que já lhe
   * tinha chegado ao banco — 7220,86 € na conta Revolution, com trabalhos
   * pagos dentro. Um pedido de transferência pagava-os outra vez.
   *
   * Conta como levantado («já transferido») e sai do disponível; continua no
   * total ganho, que é sobre o trabalho feito. O livro faz o mesmo, com o
   * movimento `trabalho_pago` (ver `livro-da-carteira.ts`).
   */
  levantado += pagoDirecto;

  const abatidoEmDividas = abatidoEmDividasDe(trabalhos);

  /*
   * O ABATIDO SAI DO DISPONÍVEL como sai um levantamento — 01-10-2026. É
   * dinheiro dele que a CLYON guardou para se pagar do IVA e da comissão de um
   * trabalho em dinheiro; deixou de ser dele no dia em que o abatimento ficou
   * registado, e não pode voltar a aparecer como levantável.
   */
  const disponivel = Math.max(
    0,
    aosCentimos(ganhoLibertado - aCaminho - levantado - abatidoEmDividas),
  );

  return {
    porCobrar: aosCentimos(porCobrar),
    cativo: aosCentimos(cativo),
    disponivel,
    aCaminho: aosCentimos(aCaminho),
    levantado: aosCentimos(levantado),
    recebidoEmMao: aosCentimos(recebidoEmMao),
    abatidoEmDividas,
    // Inclui o por cobrar e o recebido em mão: «tudo o que já ganhou» é sobre
    // o trabalho feito, e é assim que este número sempre se comportou. Onde
    // está cada parte dizem-no os outros cinco.
    totalGanho: aosCentimos(porCobrar + cativo + ganhoLibertado + recebidoEmMao),
  };
}

/**
 * O QUE O PROFISSIONAL DEVE À CLYON — trabalho a trabalho. 01-10-2026.
 *
 * "O cliente paga ao profissional, no local, o preço COM IVA; o profissional
 *  fica a DEVER à CLYON o IVA + a comissão e paga essa dívida por referência,
 *  gerada quando o trabalho em dinheiro é confirmado (pelo cliente ou pelo
 *  prazo dos 7 dias)." — decisão do dono.
 *
 * FICA FORA DA `Carteira` DE PROPÓSITO. A carteira é o dinheiro dele que
 * passa pela CLYON — cativo, disponível, a caminho —, e a dívida é o
 * contrário: dinheiro da CLYON que está com ele. Somá-la a qualquer dos
 * outros números era mentir sobre um deles. Mostra-se ao lado, numa linha sua.
 *
 * Só nasce com o trabalho FEITO (confirmado ou libertado pelo prazo) — a
 * mesma regra do `recebidoEmMao`: antes disso o cliente ainda não lhe pagou.
 *
 * E SE ELE NÃO PAGAR — «Abater no saldo + bloquear», decisão do dono de
 * 01-10-2026. Duas consequências, e nenhuma delas mexe em dinheiro sozinha:
 *
 *   · O QUE DEVE FICA RESERVADO NO DISPONÍVEL. Só pode levantar o que sobra
 *     (`levantavelDe`). Quando a CLYON marca um levantamento como pago, as
 *     dívidas que cabem no saldo que ficou são dadas por pagas com ele — uma
 *     linha `abatimento` em `pagamentos`, com o número do levantamento, e uma
 *     no registo (`abater-dividas-no-saldo.ts`). A partir daí saem do
 *     disponível como um levantamento (`abatidoEmDividasDe`);
 *   · PASSADOS `DIAS_PARA_PAGAR_A_DIVIDA` DIAS, deixa de poder propor e aceitar
 *     trabalhos em dinheiro, e a distribuição deixa de lhos mandar
 *     (`bloqueio-por-divida.ts`). Os pela plataforma continuam abertos.
 */
export type DividaNaCarteira = {
  negociacaoId: number;
  /** O IVA e a comissão — o que ele paga por referência. */
  total: number;
  iva: number;
  comissao: number;
  /** O que o cliente lhe pagou em notas. */
  recebidoDoCliente: number;
  paga: boolean;
  /** Paga com o saldo dele (abatimento), e não por referência. */
  abatida: boolean;
  /** O levantamento em que foi abatida, quando foi. */
  abatidaNoLevantamento: number | null;
  /**
   * QUANDO NASCEU — o dia em que o trabalho ficou feito: a confirmação, ou o
   * fim do prazo dos 7 dias sem resposta do cliente (`quandoLiberta`). É daqui
   * que se conta o prazo para a pagar.
   */
  nasceuEm: Date | null;
  /**
   * SÓ SE DESCONTA NO SALDO, SEM REFERÊNCIA — 01-11-2026. Desde 04-11-2026
   * (d9) nenhuma dívida nasce assim: a dos pagos em mão também se paga por
   * referência e conta para os 7 dias. Fica no tipo porque a app Pro o lê.
   */
  descontaNoSaldo?: boolean;
  /**
   * TRABALHO DA PLATAFORMA PAGO EM MÃO — 01-11-2026. A negociação já está
   * fechada pelo registo `ao_profissional`: o que fecha esta dívida (abatida,
   * paga por ele, quitada ou paga pela referência) vive numa linha à parte de
   * `pagamentos` (`tridDoAbatimentoAParte`), sem tocar em `negociacaoPaga`.
   */
  aParte?: boolean;
  /** Do modelo de 15-11 (d10): a taxa e o IVA dela, 4 dias e depois stand-by (`valor-em-atraso.ts`). */
  novoModelo?: boolean;
  /** d188: o IVA da taxa que a CLYON assumiu neste trabalho (o parceiro passa só a taxa). Ausente = nenhum. */
  ivaAssumidoPelaClyon?: number;
  /**
   * O ACERTO DA FOLHA FINAL — d38 v2: num trabalho já pago, a folha final deu-
   * -lhe menos do que se lhe transferiu (`acertoContraDe`). Só a parte «taxa»,
   * à parte como a de um pago em mão, nasce no dia em que se lhe pagou.
   */
  acertoDaFolhaFinal?: boolean;
  /** O nome da dívida quando não é a de sempre («acerto da folha final do pedido #N»). */
  rotulo?: string;
  /**
   * UM TRABALHO CLYON QUE O CLIENTE PAGOU AO PROFISSIONAL — d89 (23-11-2026). A
   * dívida (a taxa, e o IVA com fatura) é a mesma do pago em mão (`aParte`), mas
   * mostra-se e conta como o valor a passar à CLYON: na caixa de cima da
   * carteira, no Início e no stand-by (`eValorAPassarAClyon`).
   */
  trabalhoClyonEmMao?: boolean;
  /**
   * DE ONDE SE CONTA O PRAZO, quando não é `nasceuEm` — d89: nas dívidas dos
   * Trabalhos CLYON que já existiam, o deploy (`DIVIDAS_DOS_TRABALHOS_CLYON_CONTAM_DESDE`).
   */
  prazoDesde?: Date | null;
  /** Numa dívida à parte, o `trid` da linha de `pagamentos` que a fecha. */
  tridAParte?: string;
  /**
   * AS DUAS PARTES, CADA UMA COM O SEU ESTADO — 11-11-2026 (dono). Por pagar,
   * `total`, `iva` e `comissao` são o que FALTA de cada parte (é isso que
   * se paga por referência, se abate no saldo e conta para o bloqueio); paga,
   * são a dívida inteira, como sempre. A dívida inteira está sempre em
   * `totalDaDivida`.
   */
  partes: EstadoDaParte[];
  /** O que falta pagar: a soma das partes pendentes. */
  porPagar: number;
  totalDaDivida: number;
  ivaDaDivida: number;
  comissaoDaDivida: number;
};

/**
 * A DÍVIDA COM AS PARTES — a conta de sempre (`d`), o estado de cada parte e,
 * por pagar, o que falta. Uma dívida está paga quando fechou em `pagamentos`
 * ou quando já não tem nenhuma parte pendente.
 */
function comAsPartes(
  t: TrabalhoNaCarteira,
  d: { total: number; iva: number; comissao: number },
  fechada: boolean,
): Pick<DividaNaCarteira, "total" | "iva" | "comissao" | "paga" | "partes" | "porPagar" | "totalDaDivida" | "ivaDaDivida" | "comissaoDaDivida"> {
  const fecho = fechada
    ? { em: (t.dividaAbatida?.em ?? t.dividaPagaEm ?? null) as Date | string | null, metodo: t.dividaAbatida ? "abatimento" : (t.dividaFechadaPor ?? null) }
    : null;
  const partes = partesDaDivida(d, (t.marcasDaDivida ?? []).filter((m) => m.negociacaoId === t.negociacaoId), fecho);
  const porPagar = fechada ? 0 : porPagarDasPartes(partes);
  const paga = fechada || porPagar <= 0;
  const falta = (p: "iva" | "taxa") => partes.find((x) => x.parte === p && !x.paga)?.valor ?? 0;
  return {
    total: paga ? d.total : porPagar,
    iva: paga ? d.iva : falta("iva"),
    comissao: paga ? d.comissao : falta("taxa"),
    paga,
    partes,
    porPagar,
    totalDaDivida: d.total,
    ivaDaDivida: d.iva,
    comissaoDaDivida: d.comissao,
  };
}

/** d89: o prazo de uma dívida de Trabalho CLYON pago ao profissional — do fecho, mas nunca antes do deploy. */
export function prazoDaDividaDoTrabalhoClyon(nasceuEm: Date | null): Date | null {
  if (!nasceuEm || Number.isNaN(nasceuEm.getTime())) return null;
  return nasceuEm.getTime() < DIVIDAS_DOS_TRABALHOS_CLYON_CONTAM_DESDE.getTime()
    ? DIVIDAS_DOS_TRABALHOS_CLYON_CONTAM_DESDE
    : nasceuEm;
}

/**
 * É UM VALOR A PASSAR À CLYON (4 dias e stand-by, a caixa de cima da carteira e
 * o Início)? — d89. As do modelo de 15-11 e, desde 23-11-2026, as dos Trabalhos
 * CLYON que o cliente pagou ao profissional. A pergunta única do servidor: a
 * carteira, o stand-by, o bloqueio e o backoffice perguntam-lhe a ela.
 */
export function eValorAPassarAClyon(d: Pick<DividaNaCarteira, "novoModelo" | "trabalhoClyonEmMao">): boolean {
  return d.novoModelo === true || d.trabalhoClyonEmMao === true;
}

export function dividasDe(trabalhos: TrabalhoNaCarteira[], agora: Date): DividaNaCarteira[] {
  const saida: DividaNaCarteira[] = [];
  for (const t of trabalhos) {
    /*
     * O ACERTO DA FOLHA FINAL CONTRA ELE — d38 v2. O trabalho já lhe foi pago
     * pela CLYON, e a folha final deu-lhe menos: deve a diferença. A negociação
     * está fechada pelo pagamento do cliente; o que fecha esta dívida vive numa
     * linha à parte (`tridDoAcertoDaFolha`), lida em `camposDoPagamento`.
     */
    const acerto = acertoContraDe(t);
    if (acerto > 0) {
      const d = { total: acerto, iva: 0, comissao: acerto };
      const pagoEm = t.pagoEm ? new Date(t.pagoEm) : null;
      saida.push({
        negociacaoId: t.negociacaoId,
        recebidoDoCliente: 0,
        ...comAsPartes(t, d, t.dividaPagaEm != null || t.dividaAbatida != null),
        abatida: t.dividaAbatida != null,
        abatidaNoLevantamento: t.dividaAbatida?.levantamentoId ?? null,
        nasceuEm: pagoEm && !Number.isNaN(pagoEm.getTime()) ? pagoEm : null,
        aParte: true,
        acertoDaFolhaFinal: true,
        // O n.º do pedido, quando a leitura o traz (`trabalhosDaCarteira`, a lista da carteira).
        rotulo: acertoEmPalavras(numeroDoPedido((t as { pedidoId?: unknown }).pedidoId)),
        tridAParte: tridDoAcertoDaFolha(t.negociacaoId),
      });
      continue;
    }
    /*
     * O MODELO DE 15-11-2026 — d10. O cliente pagou-lhe o trabalho; ao fechar,
     * o valor em atraso é a fatura da taxa (a taxa e o IVA dela), uma
     * referência por trabalho, paga pela linha da própria negociação como a do
     * dinheiro (o webhook fecha-a sozinho). Partes: IVA = o IVA da taxa.
     */
    if (t.noNovoModelo === true) {
      if (faseDoTrabalho(t) === "a_negociar") continue;
      if (!estaLibertado(t, agora)) continue;
      const v = t.valorAcordado;
      if (v == null || !Number.isFinite(v)) continue;
      // A parte da CLYON leva a reserva do valor único (d39); abaixo de zero, o crédito vai para a carteira.
      // d188: com a marca, a CLYON assume o IVA da taxa — o parceiro passa só a taxa.
      // d205: marcado «Sem fatura», a taxa leva o IVA por dentro.
      const d = taxaAPassarAClyon(v, comSemFatura(taxasDaNegociacao(t), t.semFactura), "normal", t.reservaCent ?? 0, t.ivaDaTaxaAssumido === true);
      if (!d || d.total <= 0) continue;
      saida.push({
        negociacaoId: t.negociacaoId,
        recebidoDoCliente: d.recebidoDoCliente,
        ...(d.ivaAssumidoPelaClyon ? { ivaAssumidoPelaClyon: d.ivaAssumidoPelaClyon } : {}),
        ...comAsPartes(t, d, t.dividaPagaEm != null),
        abatida: t.dividaAbatida != null,
        abatidaNoLevantamento: t.dividaAbatida?.levantamentoId ?? null,
        nasceuEm: quandoLiberta(t),
        novoModelo: true,
      });
      continue;
    }
    /*
     * PAGO EM MÃO NUM TRABALHO DA PLATAFORMA — 01-11-2026. A taxa (e o IVA,
     * se o cliente lho pagou) está com ele e é da CLYON. Nasce como a do
     * dinheiro, com o trabalho feito.
     *
     * PAGA-SE COMO A DO DINHEIRO — 04-11-2026 (d9, dono): por referência
     * Multibanco ou MB WAY na carteira, ou abatida no saldo; e passados 7
     * dias por pagar, bloqueia os trabalhos em dinheiro (`bloqueio-por-divida.ts`).
     */
    if (pagoAoProfissionalRegistado(t.formaDePagamento, t.comoEntrou)) {
      if (faseDoTrabalho(t) === "a_negociar") continue;
      if (!estaLibertado(t, agora)) continue;
      const v = t.valorAcordado;
      if (v == null || !Number.isFinite(v)) continue;
      const d = dividaDoRegistoEmMao(v, taxasDaNegociacao(t), t.valorQueEntrou);
      if (d.total <= 0) continue;
      saida.push({
        negociacaoId: t.negociacaoId,
        recebidoDoCliente: d.recebidoDoCliente,
        // Paga por qualquer caminho: abatida, paga por ele à mão ou quitada no
        // acerto de 01-11-2026 (`pagamento-da-divida.ts`) — ou, desde
        // 11-11-2026, com as duas partes marcadas. Só a abatida sai do
        // disponível (`abatidoEmDividasDe`).
        ...comAsPartes(t, d, t.dividaPagaEm != null || t.dividaAbatida != null),
        abatida: t.dividaAbatida != null,
        abatidaNoLevantamento: t.dividaAbatida?.levantamentoId ?? null,
        nasceuEm: quandoLiberta(t),
        aParte: true,
        tridAParte: tridDoAbatimentoAParte(t.negociacaoId),
        // d89: num Trabalho CLYON, vai para o valor a passar à CLYON — o prazo nunca antes do deploy.
        ...(t.trabalhoClyon === true
          ? { trabalhoClyonEmMao: true, prazoDesde: prazoDaDividaDoTrabalhoClyon(quandoLiberta(t)) }
          : {}),
      });
      continue;
    }
    if (!temDividaDoProfissional(t.formaDePagamento, modeloDaNegociacao(t.negociacaoCriadaEm))) continue;
    if (faseDoTrabalho(t) === "a_negociar") continue;
    if (!estaLibertado(t, agora)) continue;
    const v = t.valorAcordado;
    if (v == null || !Number.isFinite(v)) continue;
    const d = dividaDoProfissional(v, taxasDaNegociacao(t));
    saida.push({
      negociacaoId: t.negociacaoId,
      recebidoDoCliente: d.recebidoDoCliente,
      ...comAsPartes(t, d, t.dividaPagaEm != null),
      abatida: t.dividaAbatida != null,
      abatidaNoLevantamento: t.dividaAbatida?.levantamentoId ?? null,
      nasceuEm: quandoLiberta(t),
    });
  }
  return saida;
}

/** A soma do que está por pagar — o número de «A pagar à CLYON». */
/**
 * A PARTE DO CATIVO CUJO TRABALHO AINDA ESTÁ POR FAZER — 18-10-2026.
 *
 * O cliente já pagou, mas o profissional ainda não foi: é dinheiro que vem, e
 * não dinheiro que já lhe é devido. A app põe no topo «Para receber» sem esta
 * parte — pedido do dono: «deve ser valor para receber, mas não o futuro». As
 * mesmas perguntas de `carteiraDe` para o cativo (pago pela plataforma, não
 * em mão, ainda não libertado), só para os trabalhos por fazer.
 */
export function cativoPorFazerDe(
  trabalhos: TrabalhoNaCarteira[],
  agora: Date,
  opcoes: ComoLerACarteira = {},
): number {
  let total = 0;
  for (const t of trabalhos) {
    if (faseDoTrabalho(t) !== "a_executar") continue;
    if (foiPagoEmMao(t) || !oClientePagou(t, opcoes) || estaLibertado(t, agora)) continue;
    total += liquido(t);
  }
  return aosCentimos(total);
}

export function aPagarAClyonDe(trabalhos: TrabalhoNaCarteira[], agora: Date): number {
  return aosCentimos(
    dividasDe(trabalhos, agora)
      .filter((d) => !d.paga)
      .reduce((s, d) => s + d.total, 0),
  );
}

/**
 * QUANTO PODE LEVANTAR — o disponível menos o que deve à CLYON. 01-10-2026.
 *
 * "A dívida em aberto desconta-se do saldo disponível para levantamento." —
 * decisão do dono, 01-10-2026.
 *
 * Não muda o disponível: o dinheiro continua a ser dele até a dívida ser dada
 * por paga, e pode pagá-la pela referência e levantar tudo. O que muda é que a
 * parte que deve fica RESERVADA — se a deixasse levantar, a CLYON transferia-
 * -lhe dinheiro com que ele lhe devia pagar, e ficava a cobrar a quem já não
 * tem nada cá. Dívida maior do que o disponível: zero, e nunca negativo.
 */
export function levantavelDe(carteira: Pick<Carteira, "disponivel">, aPagarAClyon: number): number {
  const divida = Number.isFinite(aPagarAClyon) && aPagarAClyon > 0 ? aPagarAClyon : 0;
  return Math.max(0, aosCentimos(carteira.disponivel - divida));
}

/**
 * QUE DÍVIDAS SE ABATEM COM O SALDO QUE FICOU — o plano, sem tocar em nada.
 *
 * Corre quando a CLYON marca um levantamento como pago: o que ficou no
 * disponível depois da transferência é o que estava reservado para as dívidas
 * (`levantavelDe`), e é com ele que se pagam.
 *
 * DÍVIDAS INTEIRAS, OU NENHUMA. A dívida paga-se por uma referência do valor
 * exacto, e a linha que a fecha em `pagamentos` é uma só por negociação (o
 * índice único). Meia dívida abatida e meia por referência eram duas linhas
 * para a mesma negociação e uma referência com o valor errado.
 *
 * AS MAIS ANTIGAS PRIMEIRO — são as que contam para o bloqueio. Uma que não
 * caiba é saltada e tenta-se a seguinte: abater 50 € quando não cabem os 300 é
 * melhor do que não abater nada.
 *
 * Só as por pagar; as que já estão pagas (por referência ou abatidas) ficam
 * fora, e é a base que tem a última palavra (`registarRecebimentoAMao` bate no
 * índice único se uma referência entrar entretanto).
 */
export type PlanoDeAbatimento = {
  abater: DividaNaCarteira[];
  ficam: DividaNaCarteira[];
  totalAbatido: number;
  /** O disponível que sobra depois de abatidas. */
  sobra: number;
};

export function planoDeAbatimento(dividas: DividaNaCarteira[], disponivel: number): PlanoDeAbatimento {
  const porPagar = dividas
    .filter((d) => !d.paga && Number.isFinite(d.total) && d.total > 0)
    .sort(
      (a, b) =>
        (a.nasceuEm?.getTime() ?? Number.POSITIVE_INFINITY) -
          (b.nasceuEm?.getTime() ?? Number.POSITIVE_INFINITY) || a.negociacaoId - b.negociacaoId,
    );
  let sobra = Number.isFinite(disponivel) && disponivel > 0 ? aosCentimos(disponivel) : 0;
  const abater: DividaNaCarteira[] = [];
  const ficam: DividaNaCarteira[] = [];
  for (const d of porPagar) {
    if (aosCentimos(d.total) <= sobra) {
      abater.push(d);
      sobra = aosCentimos(sobra - d.total);
    } else {
      ficam.push(d);
    }
  }
  return {
    abater,
    ficam,
    totalAbatido: aosCentimos(abater.reduce((s, d) => s + d.total, 0)),
    sobra,
  };
}

export type RecusaDeLevantamento =
  | "sem_iban"
  | "abaixo_do_minimo"
  | "saldo_insuficiente"
  /** Tem o trabalho feito, mas o cliente ainda não pagou. */
  | "a_espera_do_cliente"
  /** O que recebeu foi em dinheiro, no local — já está com ele e não se transfere. */
  | "pago_em_mao"
  /** Tem o valor, mas parte dele está reservada para o que deve à CLYON. 01-10-2026. */
  | "divida_em_aberto"
  | "valor_invalido"
  | "ja_tem_pedido";

/**
 * Porque é que este pedido de transferência não pode ser feito — ou null.
 *
 * Devolve o motivo em vez de um booleano porque o ecrã precisa de dizer o que
 * falta. "Não pode" sem porquê é o que faz as pessoas escreverem para o apoio.
 *
 * `aPagarAClyon` é OBRIGATÓRIO (01-10-2026): com valor por omissão, uma rota
 * esquecida deixava levantar o que está reservado para as dívidas — e ninguém
 * dava por isso até a CLYON ficar a cobrar a quem já não tinha saldo.
 */
export function recusaDoLevantamento(
  valor: number,
  carteira: Carteira,
  temIban: boolean,
  temPedidoPendente: boolean,
  aPagarAClyon: number,
): RecusaDeLevantamento | null {
  if (!temIban) return "sem_iban";
  if (temPedidoPendente) return "ja_tem_pedido";
  if (!Number.isFinite(valor) || valor <= 0) return "valor_invalido";
  if (valor < MINIMO_PARA_LEVANTAR) return "abaixo_do_minimo";
  if (aosCentimos(valor) > carteira.disponivel) {
    /*
     * PORQUE É QUE NÃO CHEGA — e não só que não chega.
     *
     * «Não tem esse valor disponível» a quem tem três trabalhos feitos e por
     * cobrar é uma frase que não explica nada e manda a pessoa escrever para o
     * apoio. Se o que falta está à espera do cliente, é isso que se lhe diz.
     */
    if (carteira.porCobrar > 0) return "a_espera_do_cliente";
    // «Não tem esse valor disponível» a quem tem 120 € recebidos em notas é
    // uma frase que manda a pessoa escrever para o apoio. Diz-se o que é.
    if (carteira.recebidoEmMao > 0) return "pago_em_mao";
    return "saldo_insuficiente";
  }
  // Tem o valor, mas parte dele é o que deve à CLYON. Ver `levantavelDe`.
  if (aosCentimos(valor) > levantavelDe(carteira, aPagarAClyon)) return "divida_em_aberto";
  return null;
}

export const EXPLICACAO_DA_RECUSA: Record<RecusaDeLevantamento, string> = {
  sem_iban: "Falta indicar o IBAN onde quer receber. Está no separador Perfil.",
  abaixo_do_minimo: "O mínimo por transferência é de " + MINIMO_PARA_LEVANTAR + " euros.",
  saldo_insuficiente: "Não tem esse valor disponível.",
  a_espera_do_cliente:
    "Esse valor ainda está por cobrar — o cliente não pagou. Assim que o pagamento entrar e ele confirmar o trabalho, fica disponível.",
  pago_em_mao:
    "Esse valor foi-lhe pago em dinheiro, no local. Já está consigo — não passou pela CLYON e não há nada para transferir.",
  divida_em_aberto:
    "Parte do seu saldo está reservada para o que deve à CLYON (o IVA e a taxa da plataforma de trabalhos pagos em dinheiro). Pode levantar o que sobra — ou pagar a dívida pela referência, e o saldo fica todo livre.",
  valor_invalido: "Indique um valor.",
  ja_tem_pedido: "Já tem um pedido de transferência a ser processado.",
};
