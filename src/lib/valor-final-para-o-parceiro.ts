import { contaDoValorAcordado, type RegimeDoProfissional } from "./pagamento-directo";
import { PARTE_DA_CLYON_COM_RESERVA } from "./reserva";
import type { Taxas } from "./taxas-plataforma";

/**
 * O VALOR FINAL DO TRABALHO, VISTO PELO PARCEIRO — d182 (CEO e dono, 01-12-2026).
 *
 * *«Os profissionais têm de saber o valor final do trabalho. Antes mostrávamos
 * só o que eles recebiam. Agora são eles que cobram — o cliente paga-lhes a
 * eles — e têm de verificar se o cliente pagou o valor certo e depois passar a
 * nossa parte.»* — dono.
 *
 * No modelo de 15-11 o parceiro vê, em todo o lado onde vê um trabalho:
 *
 *   · «O cliente paga-lhe: X» — o total ao cliente, com IVA quando o há (o
 *     número maior), e ao lado «(Y + IVA)»;
 *   · «Fica para si: B» — a base dele, sem IVA (verde, um pouco menor);
 *   · «Passa à CLYON: Z» — a fatura da taxa (a taxa e o IVA dela; só a taxa na
 *     fatura única), e o IVA da fatura dele quando o tem, que é do Estado.
 *
 * A conta fecha ao cêntimo: X = B + IVA da fatura dele + Z. Quando o valor único
 * ficou abaixo do que ele pediu, a CLYON paga-lhe a diferença à parte, por
 * crédito na carteira (`creditoNaCarteira`), como diz a conta do backoffice.
 *
 * NÃO HÁ CONTA NOVA AQUI. Os números são os de `contaDoValorAcordado`
 * (`pagamento-directo.ts`): os mesmos da «Conta do pagamento» do backoffice
 * (`contaDoNovoModelo`), do total que o cliente vê (`totalAoCliente`), da
 * carteira e da referência do euPago. Quem decide SE o trabalho segue o modelo
 * novo e o regime de IVA é o servidor (`noNovoModelo`, `regimeParaAConta` de
 * `/api/profissionais/meus-pedidos`); isto só desenha a conta.
 *
 * Pura e sem base: o painel, a app CLYON Pro (por caminho relativo) e os testes
 * importam isto.
 */

export const O_CLIENTE_PAGA_LHE = "O cliente paga-lhe";
export const FICA_PARA_SI = "Fica para si";
export const PASSA_A_CLYON = "Passa à CLYON";
/** d188: a frase quando a CLYON assumiu o IVA da taxa. */
export const O_IVA_DA_TAXA_FICA_POR_CONTA_DA_CLYON = "taxa da plataforma; o IVA dela fica por conta da CLYON";
/** d205: as frases de um trabalho marcado «Sem fatura». */
export const TAXA_COM_IVA_INCLUIDO = "taxa da plataforma, IVA incluído";
export const SEM_FATURA_AO_LADO = "(sem fatura — sem IVA por cima)";
/** d205: a nota ao parceiro num trabalho marcado «Sem fatura». */
export const NOTA_AO_PARCEIRO_SEM_FATURA =
  "Marcado sem fatura: o cliente paga o valor do trabalho, sem IVA por cima. A obrigação de faturar o trabalho continua a ser do parceiro.";

export type ValorFinalParaOParceiro = {
  /** O que o cliente lhe paga, com IVA quando o há — o valor final do trabalho. */
  clientePaga: number;
  /** O mesmo, sem IVA (a base dele e a parte da CLYON). */
  clientePagaSemIva: number;
  /** Há IVA no que o cliente paga? (Isento e na fatura única, não.) */
  comIva: boolean;
  /** O que fica para ele, sem IVA — o «O parceiro fica com» da conta do backoffice. */
  ficaParaSi: number;
  /** O IVA da fatura dele ao cliente (0 se isento): é do Estado, não dele. */
  ivaDaSuaFatura: number;
  /** O que passa à CLYON: a taxa da plataforma e o IVA dela (só a taxa na fatura única). */
  passaAClyon: number;
  /** O IVA dentro do que passa à CLYON (0 na fatura única). */
  ivaNoQuePassa: number;
  /** O valor único ficou abaixo do que ele pediu: a CLYON paga-lhe isto por crédito na carteira. */
  creditoNaCarteira: number;
  /** A parte da CLYON leva a reserva do valor único (d39). */
  comReserva: boolean;
  /**
   * d188: o IVA da taxa que a CLYON assumiu neste trabalho (0 sem a marca). Sai
   * do que passa à CLYON — a CLYON entrega-o ao Estado por sua conta.
   */
  ivaAssumidoPelaClyon: number;
  regime: RegimeDoProfissional;
  faturaUnica: boolean;
  /**
   * d205: marcado «Sem fatura» — o cliente paga o valor, sem IVA por cima; o que
   * passa à CLYON é a taxa com o IVA dela por dentro. A obrigação de faturar o
   * trabalho continua a ser dele.
   */
  semFatura?: boolean;
};

/**
 * A conta do parceiro para um valor (o acordado, uma proposta, o valor da
 * CLYON), sem IVA, com as taxas DA NEGOCIAÇÃO e o regime dele. A reserva do
 * valor único só no acordado de um trabalho contratado. `null` sem valor.
 */
export function valorFinalParaOParceiro(
  valor: number | null | undefined,
  taxas: Taxas,
  regime: RegimeDoProfissional,
  reservaCent = 0,
  /** d188: a CLYON assume o IVA da taxa (a marca da negociação, só no acordado). */
  ivaDaTaxaAssumido = false,
): ValorFinalParaOParceiro | null {
  if (valor == null || !Number.isFinite(valor) || valor <= 0) return null;
  const c = contaDoValorAcordado(valor, taxas, regime, reservaCent);
  if (!c) return null;
  // d188: o mesmo número da carteira e da referência (`taxaAPassarAClyon` com a marca).
  // d205: sem fatura o IVA da taxa já vem por dentro — nada a assumir à parte.
  const assumidoCent = ivaDaTaxaAssumido === true && !c.semFatura ? c.ivaDaTaxaCent : 0;
  const semIvaCent = c.baseDoProfissionalCent + c.baseDaFaturaDaClyonCent;
  return {
    clientePaga: c.totalAoClienteCent / 100,
    clientePagaSemIva: semIvaCent / 100,
    comIva: c.totalAoClienteCent > semIvaCent,
    ficaParaSi: c.baseDoProfissionalCent / 100,
    ivaDaSuaFatura: c.ivaDoProfissionalCent / 100,
    passaAClyon: (c.aPassarAClyonCent - assumidoCent) / 100,
    ivaNoQuePassa: (c.ivaDaTaxaCent - assumidoCent) / 100,
    creditoNaCarteira: c.creditoAoProfissionalCent / 100,
    comReserva: c.reservaCent !== 0,
    ivaAssumidoPelaClyon: assumidoCent / 100,
    regime: c.regime,
    faturaUnica: c.faturaUnica,
    ...(c.semFatura ? { semFatura: true } : {}),
  };
}

/** «430,50 €» — o formato de todos os ecrãs do parceiro. */
export function emEurosDoParceiro(v: number): string {
  return `${(Math.round((v + Number.EPSILON) * 100) / 100).toFixed(2).replace(".", ",")} €`;
}

export type TextosDoValorFinal = {
  /** «430,50 €» (com a unidade, «/carga» ou «/hora», quando a há). */
  clientePaga: string;
  /** «(350,00 € + IVA)», ou «(isento de IVA)». */
  semIvaAoLado: string;
  /** «315,00 €». */
  ficaParaSi: string;
  /** «Passa à CLYON: 43,05 € (taxa da plataforma + IVA)». */
  passaAClyon: string;
  /** «IVA da sua fatura: 72,45 €, que entrega ao Estado» — nulo quando é isento. */
  ivaDaSuaFatura: string | null;
  /** «A CLYON paga-lhe 12,00 € por crédito na carteira» — nulo sem crédito. */
  credito: string | null;
  /** Numa linha: «O cliente paga-lhe 430,50 € · fica para si 315,00 €». */
  resumo: string;
};

/**
 * As frases do valor final, iguais no painel e na app. `unidade` é «/carga»,
 * «/hora» ou "" — num valor por carga ou por hora, cada número leva-a.
 */
export function textosDoValorFinal(v: ValorFinalParaOParceiro, unidade = ""): TextosDoValorFinal {
  const e = (n: number) => `${emEurosDoParceiro(n)}${unidade}`;
  const deQue = v.semFatura
    ? TAXA_COM_IVA_INCLUIDO
    : v.comReserva
    ? PARTE_DA_CLYON_COM_RESERVA
    : (v.ivaAssumidoPelaClyon ?? 0) > 0
      ? `${O_IVA_DA_TAXA_FICA_POR_CONTA_DA_CLYON}: ${e(v.ivaAssumidoPelaClyon)}`
    : v.ivaNoQuePassa > 0
      ? "taxa da plataforma + IVA"
      : "taxa da plataforma, sem IVA";
  return {
    clientePaga: e(v.clientePaga),
    semIvaAoLado: v.semFatura ? SEM_FATURA_AO_LADO : v.comIva ? `(${e(v.clientePagaSemIva)} + IVA)` : "(isento de IVA)",
    ficaParaSi: e(v.ficaParaSi),
    passaAClyon: `${PASSA_A_CLYON}: ${e(v.passaAClyon)} (${deQue})`,
    ivaDaSuaFatura: v.ivaDaSuaFatura > 0 ? `IVA da sua fatura: ${e(v.ivaDaSuaFatura)}, que entrega ao Estado` : null,
    credito: v.creditoNaCarteira > 0 ? `A CLYON paga-lhe ${e(v.creditoNaCarteira)} por crédito na carteira` : null,
    resumo: `${O_CLIENTE_PAGA_LHE} ${e(v.clientePaga)} · ${FICA_PARA_SI.toLowerCase()} ${e(v.ficaParaSi)}`,
  };
}

/** A linha discreta que fecha a conta: o que passa à CLYON e, se o tem, o IVA da fatura dele. */
export function linhaQueFechaAConta(v: ValorFinalParaOParceiro, unidade = ""): string {
  const t = textosDoValorFinal(v, unidade);
  return [t.passaAClyon, t.ivaDaSuaFatura, t.credito].filter(Boolean).join(" · ");
}

/** O que um ecrã sabe de um trabalho para fazer a conta do parceiro (a resposta de `meus-pedidos`). */
export type TrabalhoParaOValorFinal = {
  /** Do servidor: o trabalho segue o modelo de 15-11 (o cliente paga ao parceiro). */
  noNovoModelo?: boolean | null;
  /** Do servidor: o regime com que se faz a conta (o congelado ao contratar, ou o do perfil). */
  regimeParaAConta?: RegimeDoProfissional | null;
  taxas: Taxas;
  /** A reserva do valor único (d39), só do acordado. */
  reservaCent?: number | null;
  /** d188: a CLYON assumiu o IVA da taxa (do servidor), só do acordado. */
  ivaDaTaxaAssumido?: boolean | null;
};

/**
 * A conta de um valor deste trabalho — ou `null` fora do modelo de 15-11, onde
 * o cliente não lhe paga a ele e a frase «o cliente paga-lhe» seria falsa.
 * `doAcordado` = o valor é o acordado do trabalho contratado (leva a reserva).
 */
export function valorFinalDoTrabalho(
  t: TrabalhoParaOValorFinal,
  valor: number | null | undefined,
  doAcordado = false,
): ValorFinalParaOParceiro | null {
  if (t.noNovoModelo !== true) return null;
  const regime: RegimeDoProfissional = t.regimeParaAConta === "isento" ? "isento" : "normal";
  return valorFinalParaOParceiro(
    valor,
    t.taxas,
    regime,
    doAcordado ? (t.reservaCent ?? 0) : 0,
    doAcordado && t.ivaDaTaxaAssumido === true,
  );
}
