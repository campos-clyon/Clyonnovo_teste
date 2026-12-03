import { TAXA_IVA, taxasDaNegociacao, type Taxas } from "./taxas-plataforma";

/**
 * A CONTA EM DEGRAUS DO PAGAMENTO AO PARCEIRO — d10, desde 15-11-2026
 * (`novo-modelo.ts`). Especificação das Finanças (12-11-2026).
 *
 * O cliente paga ao parceiro duas faturas: a do trabalho (do parceiro, com IVA se
 * ele estiver no regime normal, sem IVA se estiver isento) e a da taxa da
 * plataforma (da empresa parceira da CLYON, sempre com IVA). O parceiro passa à
 * CLYON a fatura da taxa — a taxa e o IVA dela — por referência do euPago.
 *
 * Tudo em CÊNTIMOS INTEIROS; arredonda-se só nos degraus da taxa, do IVA da taxa
 * e do IVA do parceiro (meio cêntimo para cima). O IVA calcula-se por fatura,
 * nunca sobre o total — por isso o total ao cliente pode diferir 1 cêntimo de
 * «valor × 1,23», e os testes exigem é que a conta feche.
 *
 * A taxa NUNCA é uma constante daqui: vem da negociação (`taxasDaNegociacao`, que
 * nasce das Configs) ou, nas mudanças pela lista, das regras congeladas.
 *
 * A FATURA ÚNICA — d163 (CEO e dono, 30-11-2026), nos trabalhos contratados a
 * partir de 16-12-2026 (`faturaUnicaDaNegociacao` em `novo-modelo.ts`; chega
 * aqui em `taxas.faturaUnica`, ou em `faturaUnica`):
 *
 *   · o parceiro fatura ao cliente UMA fatura, pelo total: a base dele e a parte
 *     da CLYON (B + T), com o IVA dele por cima se estiver no regime normal —
 *     calculado nessa fatura, uma vez só;
 *   · a CLYON fatura ao parceiro a taxa, SEM IVA (art. 53.º do CIVA): é isso que
 *     o parceiro lhe passa (a referência do euPago);
 *   · o que fica ao parceiro, sem IVA, é o mesmo B de antes, nos dois regimes.
 *
 * Com IVA, o total ao cliente é o de antes a menos de 1 cêntimo (um IVA em vez
 * de dois arredondamentos); isento, desce o IVA da taxa.
 *
 * Pura e sem base: o simulador, o painel e o backoffice importam isto.
 */

export type RegimeDoProfissional = "normal" | "isento";

export type EntradaDoPagamentoDirecto = {
  /** A parte que leva taxa, sem IVA, em cêntimos (o trabalho; nas mudanças, horas + km). */
  servicoCent: number;
  /** Sem taxa (só nas mudanças: o material), sem IVA, em cêntimos. 0 por omissão. */
  materialCent?: number;
  /** As taxas da negociação. */
  taxas: Taxas;
  /** O regime do parceiro, congelado na negociação. */
  regime: RegimeDoProfissional;
  /** O IVA; `TAXA_IVA` por omissão. */
  iva?: number;
  /**
   * A RESERVA PARA IMPREVISTOS — d39 (15-11-2026): o valor único ao cliente
   * menos o que ele pagaria pela proposta do parceiro, sem IVA, em cêntimos
   * (`reserva.ts`). Entra na fatura da CLYON, nunca na do parceiro. Negativa
   * (o parceiro pediu mais), a parte da CLYON desce; abaixo de zero, a fatura
   * da CLYON fica a zero, o parceiro fatura o que o cliente paga e a CLYON
   * paga-lhe a diferença por crédito na carteira. 0 por omissão.
   */
  reservaCent?: number;
  /**
   * d163: a fatura única (contratado a partir de 16-12-2026). Sem ela, vale a de
   * `taxas.faturaUnica`; sem as duas, as duas faturas de antes.
   */
  faturaUnica?: boolean;
  /** d205: «Sem fatura» (IVA da taxa por dentro). Sem ele, vale o de `taxas.semFatura`. */
  semFatura?: boolean;
};

export type ContaDoPagamentoDirecto = {
  servicoCent: number;
  materialCent: number;
  /** T — a taxa da plataforma, sem IVA. */
  taxaCent: number;
  /** R — a reserva para imprevistos (d39), sem IVA; pode ser negativa. 0 sem valor único. */
  reservaCent: number;
  /** T + R, quando é positivo: a base da fatura da CLYON. Sem reserva, = T. */
  baseDaFaturaDaClyonCent: number;
  /** −(T + R), quando T + R é negativo: o que a CLYON paga ao parceiro por crédito na carteira. */
  creditoAoProfissionalCent: number;
  /** IT — o IVA da taxa. Na fatura única, 0: a CLYON fatura a taxa sem IVA (d163). */
  ivaDaTaxaCent: number;
  /**
   * FC = T + IT — a fatura da taxa: ao CLIENTE, emitida pela empresa que faturava
   * por conta da CLYON (antes de 16-12); ao PARCEIRO, emitida pela CLYON, sem IVA,
   * na fatura única (d163).
   */
  faturaDaClyonCent: number;
  /** B — a base do parceiro, sem IVA (o que lhe fica, sem a taxa). */
  baseDoProfissionalCent: number;
  /**
   * A base da fatura do parceiro ao cliente, sem IVA: B nas duas faturas; B + a
   * parte da CLYON na fatura única (d163), que leva o total.
   */
  baseDaFaturaDoProfissionalCent: number;
  /** IP — o IVA da fatura do parceiro (0 se isento). */
  ivaDoProfissionalCent: number;
  /** FP = base da fatura do parceiro + IP — a fatura do parceiro ao cliente. */
  faturaDoProfissionalCent: number;
  /** O que o cliente paga ao parceiro, com IVA: FP + FC nas duas faturas; FP na fatura única. */
  totalAoClienteCent: number;
  /** = FC — o que o parceiro passa à CLYON (o valor em atraso, quando o trabalho fecha). */
  aPassarAClyonCent: number;
  /** O total ao cliente menos o que passa à CLYON — o que fica ao parceiro (o IVA dele, se tiver, é do Estado). */
  ficaAoProfissionalCent: number;
  /** = B — o líquido do parceiro, sem IVA. */
  liquidoDoProfissionalCent: number;
  /** = T + R — o que fica à CLYON, sem IVA (o IVA da fatura dela vai para o Estado); negativo, é o crédito ao parceiro. */
  ficaAClyonCent: number;
  regime: RegimeDoProfissional;
  /** d163: a conta da fatura única (contratado a partir de 16-12-2026)? */
  faturaUnica: boolean;
  /**
   * d205: a conta «Sem fatura» — o cliente paga o valor (sem IVA por cima); a
   * parte da CLYON leva o IVA da taxa POR DENTRO (`ivaDaTaxaCent` = parte × 23/123),
   * `baseDaFaturaDaClyonCent` = parte − esse IVA, e o parceiro não soma IVA.
   */
  semFatura: boolean;
};

/** Valores acima disto (em cêntimos) recusam-se: 100 000 € é um erro de escrita. */
export const MAXIMO_DO_PAGAMENTO_DIRECTO_CENT = 10_000_000;

/** Uma percentagem em pontos-base inteiros (10 % = 1000), para o meio cêntimo não cair do lado errado. */
function emPontos(p: number): number {
  return Math.round(p * 10000);
}

/** `cent × pontos / 10000`, com o meio cêntimo para cima, só com inteiros. */
function partePorPontos(cent: number, pontos: number): number {
  return Math.floor((cent * pontos + 5000) / 10000);
}

/**
 * O IVA QUE JÁ ESTÁ DENTRO DE UM VALOR — d205: `cent × iva / (1 + iva)`, com o
 * meio cêntimo para cima, só com inteiros (23 %: × 23/123).
 */
export function ivaPorDentro(cent: number, pontosDoIva: number): number {
  if (!(cent > 0) || !(pontosDoIva > 0)) return 0;
  const divisor = 10000 + pontosDoIva;
  return Math.floor((2 * cent * pontosDoIva + divisor) / (2 * divisor));
}

export function contaDoPagamentoDirecto(
  e: EntradaDoPagamentoDirecto,
): { ok: true; conta: ContaDoPagamentoDirecto } | { ok: false; erro: string } {
  const servico = e.servicoCent;
  const material = e.materialCent ?? 0;
  if (!Number.isInteger(servico) || !Number.isInteger(material)) {
    return { ok: false, erro: "Os valores têm de vir em cêntimos inteiros." };
  }
  if (servico <= 0) return { ok: false, erro: "O valor do trabalho tem de ser maior do que zero." };
  if (material < 0) return { ok: false, erro: "O material não pode ser negativo." };
  if (servico + material > MAXIMO_DO_PAGAMENTO_DIRECTO_CENT) {
    return { ok: false, erro: "O valor passa do máximo aceite." };
  }
  if (e.regime !== "normal" && e.regime !== "isento") {
    return { ok: false, erro: "Falta o regime de IVA do parceiro." };
  }
  const pbCliente = emPontos(e.taxas.cliente);
  const pbProfissional = emPontos(e.taxas.profissional);
  const pbIva = emPontos(e.iva ?? TAXA_IVA);
  if (pbCliente < 0 || pbProfissional < 0 || pbIva < 0) return { ok: false, erro: "Taxa inválida." };
  const reserva = e.reservaCent ?? 0;
  if (!Number.isInteger(reserva)) return { ok: false, erro: "A reserva tem de vir em cêntimos inteiros." };

  const doProfissional = partePorPontos(servico, pbProfissional);
  const doCliente = partePorPontos(servico, pbCliente);
  const taxa = doProfissional + doCliente;
  /*
   * A PARTE DA CLYON = taxa + reserva (d39). Positiva: é a base da fatura da
   * CLYON, com o IVA por cima. Negativa: a fatura da CLYON fica a zero, a do
   * parceiro desce para o que o cliente paga, e a diferença é crédito dele.
   */
  const parteDaClyon = taxa + reserva;
  const baseDaFaturaDaClyon = Math.max(0, parteDaClyon);
  const credito = Math.max(0, -parteDaClyon);
  const liquido = servico - doProfissional + material;
  const base = liquido - credito;
  if (base < 0) return { ok: false, erro: "A reserva é maior do que o trabalho." };
  /*
   * d163 — A FATURA ÚNICA. O parceiro fatura ao cliente a base dele E a parte da
   * CLYON, com o IVA dele por cima (uma fatura, um IVA); a CLYON fatura-lhe a
   * parte dela sem IVA (art. 53.º). Nas duas faturas de antes, o IVA da taxa ia
   * na fatura da taxa, ao cliente.
   */
  /*
   * d205 — SEM FATURA (CEO e dono, 03-12-2026). O cliente paga o valor do
   * trabalho, sem IVA por cima. A parte da CLYON sai desse valor e é tratada
   * como COM IVA INCLUÍDO: o IVA da taxa calcula-se por dentro dela e continua a
   * ser entregue ao Estado. O parceiro fica com o mesmo (a base dele), sem IVA a
   * somar; a fatura do trabalho continua a ser dele. Tem precedência sobre a
   * fatura única.
   */
  const semFatura = e.semFatura ?? e.taxas.semFatura === true;
  if (semFatura) {
    const ivaDentro = ivaPorDentro(baseDaFaturaDaClyon, pbIva);
    const faturaDaClyonSF = baseDaFaturaDaClyon;
    const totalSF = base + faturaDaClyonSF;
    return {
      ok: true,
      conta: {
        servicoCent: servico,
        materialCent: material,
        taxaCent: taxa,
        reservaCent: reserva,
        baseDaFaturaDaClyonCent: baseDaFaturaDaClyon - ivaDentro,
        creditoAoProfissionalCent: credito,
        ivaDaTaxaCent: ivaDentro,
        faturaDaClyonCent: faturaDaClyonSF,
        baseDoProfissionalCent: base,
        baseDaFaturaDoProfissionalCent: base,
        ivaDoProfissionalCent: 0,
        faturaDoProfissionalCent: base,
        totalAoClienteCent: totalSF,
        aPassarAClyonCent: faturaDaClyonSF,
        ficaAoProfissionalCent: totalSF - faturaDaClyonSF,
        liquidoDoProfissionalCent: liquido,
        ficaAClyonCent: parteDaClyon - ivaDentro,
        regime: e.regime,
        faturaUnica: false,
        semFatura: true,
      },
    };
  }
  const faturaUnica = e.faturaUnica ?? e.taxas.faturaUnica === true;
  const ivaDaTaxa = faturaUnica ? 0 : partePorPontos(baseDaFaturaDaClyon, pbIva);
  const faturaDaClyon = baseDaFaturaDaClyon + ivaDaTaxa;
  const baseDaFaturaDoProfissional = faturaUnica ? base + baseDaFaturaDaClyon : base;
  const ivaDoProfissional = e.regime === "normal" ? partePorPontos(baseDaFaturaDoProfissional, pbIva) : 0;
  const faturaDoProfissional = baseDaFaturaDoProfissional + ivaDoProfissional;
  const totalAoCliente = faturaUnica ? faturaDoProfissional : faturaDoProfissional + faturaDaClyon;

  return {
    ok: true,
    conta: {
      servicoCent: servico,
      materialCent: material,
      taxaCent: taxa,
      reservaCent: reserva,
      baseDaFaturaDaClyonCent: baseDaFaturaDaClyon,
      creditoAoProfissionalCent: credito,
      ivaDaTaxaCent: ivaDaTaxa,
      faturaDaClyonCent: faturaDaClyon,
      baseDoProfissionalCent: base,
      baseDaFaturaDoProfissionalCent: baseDaFaturaDoProfissional,
      ivaDoProfissionalCent: ivaDoProfissional,
      faturaDoProfissionalCent: faturaDoProfissional,
      totalAoClienteCent: totalAoCliente,
      aPassarAClyonCent: faturaDaClyon,
      ficaAoProfissionalCent: totalAoCliente - faturaDaClyon,
      liquidoDoProfissionalCent: liquido,
      ficaAClyonCent: parteDaClyon,
      regime: e.regime,
      faturaUnica,
      semFatura: false,
    },
  };
}

/** Euros (com cêntimos) → cêntimos inteiros. */
export function emCentimos(euros: number): number {
  return Math.round((euros + (euros >= 0 ? Number.EPSILON : -Number.EPSILON)) * 100);
}

/** A conta em euros, para ecrãs e mensagens. */
export type ContaDoPagamentoDirectoEmEuros = {
  [K in keyof Omit<ContaDoPagamentoDirecto, "regime" | "faturaUnica" | "semFatura"> as K extends `${infer N}Cent` ? N : never]: number;
} & { regime: RegimeDoProfissional; faturaUnica: boolean; semFatura: boolean };

export function emEurosDaConta(c: ContaDoPagamentoDirecto): ContaDoPagamentoDirectoEmEuros {
  const e = (v: number) => v / 100;
  return {
    servico: e(c.servicoCent),
    material: e(c.materialCent),
    taxa: e(c.taxaCent),
    reserva: e(c.reservaCent),
    baseDaFaturaDaClyon: e(c.baseDaFaturaDaClyonCent),
    creditoAoProfissional: e(c.creditoAoProfissionalCent),
    ivaDaTaxa: e(c.ivaDaTaxaCent),
    faturaDaClyon: e(c.faturaDaClyonCent),
    baseDoProfissional: e(c.baseDoProfissionalCent),
    baseDaFaturaDoProfissional: e(c.baseDaFaturaDoProfissionalCent),
    ivaDoProfissional: e(c.ivaDoProfissionalCent),
    faturaDoProfissional: e(c.faturaDoProfissionalCent),
    totalAoCliente: e(c.totalAoClienteCent),
    aPassarAClyon: e(c.aPassarAClyonCent),
    ficaAoProfissional: e(c.ficaAoProfissionalCent),
    liquidoDoProfissional: e(c.liquidoDoProfissionalCent),
    ficaAClyon: e(c.ficaAClyonCent),
    regime: c.regime,
    faturaUnica: c.faturaUnica,
    semFatura: c.semFatura,
  };
}

/**
 * A conta de uma negociação pelo valor acordado em euros (sem IVA) — o atalho
 * que a carteira, o simulador e as rotas usam. `null` quando o valor não serve.
 */
export function contaDoValorAcordado(
  acordado: number | null | undefined,
  taxas: Taxas,
  regime: RegimeDoProfissional,
  /** A reserva do valor único (d39), em cêntimos — só no valor acordado, nunca numa proposta. */
  reservaCent = 0,
): ContaDoPagamentoDirecto | null {
  if (acordado == null || !Number.isFinite(acordado)) return null;
  const r = contaDoPagamentoDirecto({ servicoCent: emCentimos(acordado), taxas, regime, reservaCent });
  return r.ok ? r.conta : null;
}

/**
 * O TOTAL QUE O CLIENTE PAGA AO PARCEIRO, de uma linha de `negociacoes` (as taxas
 * gravadas nela), em euros — para o ecrã do cliente, que recebe só o total.
 */
export function totalNoNovoModelo(
  linha: { taxaCliente?: unknown; taxaProfissional?: unknown },
  valor: number | null | undefined,
  regime: RegimeDoProfissional,
): number | null {
  const c = contaDoValorAcordado(valor, taxasDaNegociacao(linha), regime);
  return c ? c.totalAoClienteCent / 100 : null;
}
