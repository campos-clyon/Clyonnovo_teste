/*
 * ESVAZIAMENTOS: AS FOTOGRAFIAS ANTES DO VALOR FECHADO — d233 (CEO e dono,
 * 06-12-2026; proposta de Vendas de 04-12).
 *
 * A persona «a casa do familiar» (esvaziamentos de casas): 12 pedidos em
 * quatro semanas, 0 aceites. Quem esvazia a casa de um pai que foi para um
 * lar, ou que faleceu, quer saber que o valor é justo e que não muda no dia —
 * e sem ver a casa nenhum parceiro o pode fechar. Por isso a Vitória pede,
 * com calma e respeito (sem humor, sem pressa), 5 a 8 fotografias das
 * divisões antes de qualquer valor fechado, e diz porquê. Sem elas, o valor é
 * um orçamento à medida.
 *
 * Vale para o esvaziamento de uma casa, de um apartamento, de uma garagem, de
 * um sótão ou de uma cave (arrecadações incluídas). O esvaziamento de um
 * armazém, escritório ou loja (`esvaziamento_empresa`) fica como estava.
 *
 * Estas frases saem nos sítios onde a Vitória já pedia fotografias — a
 * pergunta da descrição, a nota do preço, a mensagem do pedido registado e a
 * linha das fotografias do «Pedir o que falta» —, sem caminho paralelo.
 */

/** Os esvaziamentos em que se pedem as 5 a 8 fotografias. */
export const ESVAZIAMENTOS_DE_CASA = new Set([
  "esvaziamento_casa",
  "esvaziamento_apartamento",
  "esvaziamento_garagem",
  "esvaziamento_sotao",
  "esvaziamento_cave",
]);

/** É um esvaziamento de casa (ou garagem, sótão, cave)? */
export function eEsvaziamentoDeCasa(servico: string | null | undefined): boolean {
  return typeof servico === "string" && ESVAZIAMENTOS_DE_CASA.has(servico.trim());
}

/** Quantas fotografias se pedem, e a partir de quantas já não se pedem mais. */
export const FOTOGRAFIAS_DO_ESVAZIAMENTO = { minimo: 5, maximo: 8 } as const;

/** A pergunta da descrição, num esvaziamento de casa. */
export const PERGUNTA_DO_ESVAZIAMENTO =
  "Conte-me, com calma, o que há para esvaziar: que divisões são e mais ou menos quanta coisa. " +
  "Se puder, envie também 5 a 8 fotografias das divisões (ou um vídeo curto): é com elas que o parceiro dá um valor justo, sem surpresas no dia.";

/** A quem pergunta o preço de um esvaziamento: a referência é o orçamento à medida. */
export const PRECO_DO_ESVAZIAMENTO =
  "Num esvaziamento, o valor é um orçamento à medida: só se fecha depois de o parceiro ver 5 a 8 fotografias das divisões, para ser justo e sem surpresas no dia.";

/** No pedido registado, sem fotografias nenhumas. */
export const FOTOGRAFIAS_DO_ESVAZIAMENTO_NO_REGISTO =
  "Para um esvaziamento, peço-lhe 5 a 8 fotografias das divisões (ou um vídeo curto). " +
  "É com elas que o parceiro lhe dá um valor justo, sem surpresas no dia; sem elas, o valor fica por fechar. " +
  "Pode enviá-las por aqui com calma, quando puder.";

/** No pedido registado, com menos de 5 fotografias. */
export const MAIS_FOTOGRAFIAS_DO_ESVAZIAMENTO =
  "Se puder, envie mais algumas fotografias das outras divisões (5 a 8 no total chegam): " +
  "assim o parceiro dá-lhe um valor justo, sem surpresas no dia. Com calma, quando puder.";

/** A linha das fotografias no «Pedir o que falta» (o automático e o da equipa). */
export const LINHA_DAS_FOTOGRAFIAS_DO_ESVAZIAMENTO =
  "5 a 8 fotografias das divisões a esvaziar (ou um vídeo curto): é com elas que o parceiro dá um valor justo, sem surpresas no dia.";

/**
 * O pedido das fotografias no registo de um esvaziamento de casa — ou null
 * (outro serviço, ou já com fotografias que cheguem). `fotos` é quantas se
 * contaram; `comFotos` sem nenhuma contada (disse que as mandou) não pede mais.
 */
export function fotografiasDoEsvaziamentoNoRegisto(
  servico: string | null | undefined,
  fotos: number,
  comFotos: boolean,
): string | null {
  if (!eEsvaziamentoDeCasa(servico)) return null;
  if (!comFotos) return FOTOGRAFIAS_DO_ESVAZIAMENTO_NO_REGISTO;
  if (fotos > 0 && fotos < FOTOGRAFIAS_DO_ESVAZIAMENTO.minimo) return MAIS_FOTOGRAFIAS_DO_ESVAZIAMENTO;
  return null;
}

/** A mesma regra, no aviso à Vitória agente (`vitoria-agente/prompt-da-vitoria.ts`). */
export const ESVAZIAMENTO_COM_FOTOGRAFIAS_NO_PROMPT =
  "Num esvaziamento de uma casa, apartamento, arrecadação, garagem, sótão ou cave, pode ser a casa de um familiar que faleceu ou foi para um lar: falas com calma e respeito, sem humor e sem pressa. Antes de qualquer valor fechado, pedes 5 a 8 fotografias das divisões (ou um vídeo curto) e dizes porquê: é com elas que o parceiro dá um valor justo, sem surpresas no dia. Sem fotografias não há valor fechado: é um orçamento à medida.";
