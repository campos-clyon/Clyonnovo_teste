import { CONTRATADOS_ATE_POR_EXTENSO, FATURA_UNICA_DESDE_POR_EXTENSO, faturaUnicaEmVigor, TAXA_IVA } from "./taxas-plataforma";
import { MAXIMO_EM_NUMERARIO } from "./forma-de-pagamento";

/**
 * COMO O CLIENTE PAGA AO PARCEIRO — d10, desde 15-11-2026 (dono, 12-11-2026).
 *
 * No modelo novo o cliente paga o trabalho diretamente ao parceiro que contratou
 * e escolhe como: transferência para o IBAN dele, MB WAY para o número dele, ou
 * dinheiro no local. A referência Multibanco não é uma destas: serve só ao
 * parceiro para passar à CLYON a taxa da plataforma.
 *
 * Grava-se em `negociacoes.pagarAoParceiroPor` (coluna nova, nula = ainda não
 * escolheu). O dinheiro tem o tecto legal de sempre (`MAXIMO_EM_NUMERARIO`).
 *
 * Puro: o cliente e o parceiro lêem isto.
 */

export type ComoPagarAoParceiro = "transferencia" | "mbway" | "dinheiro";

export const COMO_PAGAR_AO_PARCEIRO: ComoPagarAoParceiro[] = ["transferencia", "mbway", "dinheiro"];

export function comoPagarValido(v: unknown): v is ComoPagarAoParceiro {
  return typeof v === "string" && (COMO_PAGAR_AO_PARCEIRO as string[]).includes(v);
}

/** O que vier (base, corpo, ecrã) → uma forma, ou `null` (ainda não escolheu). */
export function lerComoPagar(v: unknown): ComoPagarAoParceiro | null {
  return comoPagarValido(v) ? v : null;
}

export const COMO_PAGAR_EM_PALAVRAS: Record<ComoPagarAoParceiro, { curta: string; cliente: string; parceiro: string }> = {
  transferencia: {
    curta: "Transferência bancária",
    cliente: "Paga por transferência para o IBAN do parceiro, que aparece no pedido depois de o contratar.",
    parceiro: "O cliente paga-lhe por transferência para o seu IBAN.",
  },
  mbway: {
    curta: "MB WAY",
    cliente: "Paga por MB WAY para o número do parceiro, que aparece no pedido depois de o contratar.",
    parceiro: "O cliente paga-lhe por MB WAY para o seu número.",
  },
  dinheiro: {
    curta: "Dinheiro no local",
    cliente: "Paga ao parceiro em dinheiro, no local.",
    parceiro: "O cliente paga-lhe em dinheiro, no local.",
  },
};

/** Os dados que o parceiro tem para receber — só se lê se estão preenchidos. */
export type DadosDoParceiroParaPagar = { iban?: string | null; mbway?: string | null } | null | undefined;

/**
 * As que se oferecem ao cliente para este total (com IVA): sem dinheiro a partir
 * do tecto legal; e, com os dados do parceiro (d17, 13-11-2026), só as que ele
 * pode receber — sem IBAN não há «Transferência», sem número não há «MB WAY».
 * Sem os dados (`undefined`), não se filtra por eles.
 */
export function comoPagarDisponiveis(
  totalComIva: number | null | undefined,
  dados?: DadosDoParceiroParaPagar,
): ComoPagarAoParceiro[] {
  const tem = (v: unknown) => typeof v === "string" && v.trim() !== "";
  return COMO_PAGAR_AO_PARCEIRO.filter((c) => {
    if (c === "dinheiro") return !(typeof totalComIva === "number" && totalComIva >= MAXIMO_EM_NUMERARIO);
    if (dados === undefined) return true;
    if (c === "transferencia") return tem(dados?.iban);
    return tem(dados?.mbway);
  });
}

/**
 * O PARCEIRO AINDA SEM IBAN NEM MB WAY — d17 (texto F das Vendas, 13-11-2026).
 * Possível na transição de 15 a 22-11: o cliente vê isto no bloco «Pagar a …».
 */
export const PARCEIRO_SEM_DADOS_PARA_PAGAR =
  "O parceiro ainda não pôs os dados para transferência ou MB WAY. Pode pagar-lhe em dinheiro no local, ou esperar: avisamo-lo aqui assim que os dados estiverem no pedido.";

/** A frase que o cliente lê sobre o pagamento, no modelo novo. */
export const PAGA_DIRETAMENTE_AO_PARCEIRO =
  "Paga diretamente ao parceiro que contratar — por transferência, MB WAY ou dinheiro no local. O preço da proposta já é o total a pagar, com a taxa da plataforma.";

/** Ao pé do preço e da chamada da página dos anúncios — d30 (15-11-2026). */
export const PAGA_AO_PARCEIRO_QUE_CONTRATOU = "Paga diretamente ao parceiro que contratou.";

/**
 * A frase do bloco «Pagar a …», DEPOIS de contratar (d4, 21-11-2026): já não é «o parceiro
 * que contratar» — é o que contratou. Parte da constante curta, para não haver duas redacções.
 */
export const PAGA_DIRETAMENTE_AO_PARCEIRO_CONTRATADO = PAGA_DIRETAMENTE_AO_PARCEIRO.replace("que contratar", "que contratou");

/** As duas faturas de cada trabalho, ditas ao cliente. */
export const AS_DUAS_FATURAS =
  "Recebe duas faturas, as duas juntas ao pedido: a do trabalho, emitida pelo parceiro, e a da taxa da plataforma.";

/**
 * AS DUAS FATURAS, COMO O JURÍDICO AS DIZ — d30 (15-11-2026). Substituem «Há fatura
 * em todas as vendas, emitida pela empresa parceira da CLYON, e o preço já vem com
 * IVA»: a fatura do trabalho é do parceiro, com IVA ou isenta conforme o regime
 * dele. A longa para as páginas e a ajuda; a curta onde não cabe.
 *
 * d162 (30-11-2026, CEO e dono): sem dizer quem emite a da taxa da plataforma.
 */
export const DUAS_FATURAS_POR_TRABALHO =
  "Cada trabalho tem duas faturas, juntas ao pedido: a do trabalho, emitida pelo parceiro, com IVA ou com isenção de IVA " +
  "conforme o regime dele, e a da taxa da plataforma, com IVA. O preço da " +
  "proposta já é o total a pagar, e no perfil de cada parceiro vê, antes de o escolher, o tipo de fatura que ele emite.";

/**
 * O NIF E O IVA, NO SITE — d117 (25-11-2026). Dizia-se «o preço é o mesmo, com
 * ou sem NIF»: o dono — «pode ser com IVA 23 %». O IVA é o de cada proposta,
 * conforme o parceiro; o NIF na fatura é só opcional.
 */
export const O_NIF_E_OPCIONAL_E_O_IVA_DEPENDE = `O NIF na fatura é opcional. O IVA vem em cada proposta: ${Math.round(TAXA_IVA * 100)} % ou isento, conforme o parceiro.`;

export const DUAS_FATURAS_POR_TRABALHO_CURTA =
  "Cada trabalho tem duas faturas: a do trabalho, passada pelo parceiro (com IVA ou isento, conforme o regime dele), " +
  "e a da taxa da plataforma.";

/*
 * ── A FATURA ÚNICA — d163 (CEO e dono, 30-11-2026) ─────────────────────────
 *
 * Nos trabalhos contratados a partir de 16-12-2026 (`FATURA_UNICA_DESDE`) o
 * cliente recebe UMA só fatura, do parceiro, pelo valor total da proposta; a
 * taxa da plataforma é a CLYON que a fatura ao parceiro. Ao cliente diz-se que o
 * preço inclui a remuneração da plataforma, paga pelo parceiro (Jurídico,
 * 30-11-2026, §1 n.º 7). As frases das duas faturas ficam para os trabalhos
 * contratados antes, até ao fim.
 *
 * Os textos gerais (as páginas, a ajuda, a Vitória) escolhem pela data de hoje
 * (`faturasPorTrabalho(agoraDoModelo())` — o relógio passa-se, este ficheiro não o lê: a app importa-o); um trabalho concreto escolhe pela dele
 * (`faturaUnica` da conta, que vem das taxas da negociação).
 */

/** A fatura única, dita ao cliente (no lugar de `AS_DUAS_FATURAS`). */
export const A_FATURA_UNICA =
  "Recebe uma só fatura, do parceiro, pelo valor total que paga, junta ao pedido.";

/** A longa, para as páginas e a ajuda (no lugar de `DUAS_FATURAS_POR_TRABALHO`). */
export const FATURA_UNICA_POR_TRABALHO =
  "Cada trabalho tem uma só fatura, do parceiro, pelo valor total da proposta, junta ao pedido: com IVA ou com isenção " +
  "de IVA, conforme o regime dele. O preço da proposta já é o total a pagar e inclui a remuneração da plataforma, " +
  "paga pelo parceiro. No perfil de cada parceiro vê, antes de o escolher, o tipo de fatura que ele emite.";

/** A curta, onde não cabe a longa (no lugar de `DUAS_FATURAS_POR_TRABALHO_CURTA`). */
export const FATURA_UNICA_POR_TRABALHO_CURTA =
  "Cada trabalho tem uma só fatura, do parceiro, pelo valor total (com IVA ou isenta, conforme o regime dele).";

/*
 * O DINHEIRO DITO AO CANDIDATO A PARCEIRO — d185 (CEO e dono, 01-12-2026). O blog
 * de recrutamento dizia «passa à CLYON a taxa da plataforma e o IVA dela, por
 * referência, um pagamento por trabalho», texto fixo. Desde a d167 a taxa paga-se
 * na carteira, em «Pagar», pelo total; desde a d163 (a partir de 16-12-2026) vai
 * sem IVA. A frase de antes troca-se pela de depois na data (`comAsFaturasDeHoje`).
 */
export const A_TAXA_AO_CANDIDATO =
  "Emite ao cliente a fatura do trabalho. A taxa da plataforma, com o IVA dela, paga-a depois no painel ou na app, " +
  `em «Pagar» (Multibanco ou MB WAY), pelo total ou só de alguns trabalhos. Nos trabalhos contratados a partir de ${FATURA_UNICA_DESDE_POR_EXTENSO}, ` +
  "passa ao cliente uma só fatura, pelo total, e a taxa vai sem IVA.";
export const A_TAXA_AO_CANDIDATO_NA_FATURA_UNICA =
  "Passa ao cliente uma só fatura, pelo total. A taxa da plataforma, sem IVA (a CLYON fatura-lha), paga-a depois " +
  "no painel ou na app, em «Pagar» (Multibanco ou MB WAY), pelo total ou só de alguns trabalhos. " +
  `Nos trabalhos contratados até ${CONTRATADOS_ATE_POR_EXTENSO}, segue com o IVA dela.`;

/** A frase do candidato, pela data de hoje. */
export function aTaxaAoCandidato(agora: Date): string {
  return unicaAgora(agora) ? A_TAXA_AO_CANDIDATO_NA_FATURA_UNICA : A_TAXA_AO_CANDIDATO;
}

/** O que se contrata AGORA leva uma fatura ou duas? (a data de hoje, pelo relógio do modelo) */
function unicaAgora(agora: Date): boolean {
  return faturaUnicaEmVigor(agora);
}

/** «Recebe uma só fatura…» ou «Recebe duas faturas…», pela data de hoje — ou pelo trabalho (`unica`). */
export function asFaturasAoCliente(agora: Date, unica?: boolean): string {
  return (unica ?? unicaAgora(agora)) ? A_FATURA_UNICA : AS_DUAS_FATURAS;
}

/** A frase longa das faturas de cada trabalho, pela data de hoje — ou pelo trabalho (`unica`). */
export function faturasPorTrabalho(agora: Date, unica?: boolean): string {
  return (unica ?? unicaAgora(agora)) ? FATURA_UNICA_POR_TRABALHO : DUAS_FATURAS_POR_TRABALHO;
}

/** A frase curta das faturas de cada trabalho, pela data de hoje — ou pelo trabalho (`unica`). */
export function faturasPorTrabalhoCurta(agora: Date, unica?: boolean): string {
  return (unica ?? unicaAgora(agora)) ? FATURA_UNICA_POR_TRABALHO_CURTA : DUAS_FATURAS_POR_TRABALHO_CURTA;
}

/*
 * ── AO PARCEIRO — d163 ─────────────────────────────────────────────────────
 */

/** A frase do parceiro, nos trabalhos contratados a partir de 16-12-2026. */
export const FATURA_UNICA_AO_PARCEIRO =
  "Passa ao cliente uma só fatura, pelo valor total da proposta (o trabalho e a taxa da plataforma), com IVA ou isenta, " +
  "conforme o seu regime. A CLYON passa-lhe a si a fatura da taxa da plataforma, sem IVA (isenta, art. 53.º do CIVA), " +
  "e passa à CLYON só a taxa, sem IVA.";

/** A curta: o que fatura e o que passa. */
export const FATURA_UNICA_AO_PARCEIRO_CURTA =
  "Fatura ao cliente o total da proposta; a CLYON fatura-lhe a taxa da plataforma, e passa à CLYON só a taxa, sem IVA.";

/**
 * SÓ PARA OS DADOS DO PEDIDO — d16 (13-11-2026, texto A das Vendas). No modelo
 * novo o cliente transfere para o IBAN de quem contratou: diz-se onde estão os
 * dados e que não se paga para outros. Sem «quando» se paga — o momento ainda
 * não está confirmado.
 */
export const SO_PARA_OS_DADOS_DO_PEDIDO =
  "Os dados para pagar aparecem no seu pedido depois de contratar o parceiro: pague só para esses. Se alguém lhe pedir que pague para outros dados, não pague e fale connosco.";
