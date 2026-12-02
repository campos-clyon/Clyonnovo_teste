import { DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO } from "./novo-modelo";
import { CONTRATADOS_ATE_CURTA } from "./taxas-plataforma";

/**
 * NADA A PAGAR AGORA — d100 (CEO e dono, 23-11-2026). Logo a seguir ao aviso
 * de que o trabalho é seu, um parceiro perguntou «qual entidade e referência
 * para o pagamento». No modelo de 15-11 não há nada a pagar nesse momento: o
 * cliente paga-lhe a ele, e a referência da taxa da plataforma e do IVA dela
 * nasce quando o trabalho fica confirmado (`avisar-confirmacao.ts`: fica na
 * carteira do painel e vai no email), com o prazo de
 * `DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO` dias. Só nos trabalhos do modelo de 15-11.
 */
export const NADA_A_PAGAR_AGORA_NO_NOVO_MODELO =
  "Não tem nada a pagar agora: o cliente paga-lhe diretamente no dia do trabalho. " +
  "Quando o trabalho ficar confirmado, a taxa da plataforma " +
  // d163: nos contratados a partir de 16-12-2026, só a taxa, sem IVA.
  `(com o IVA dela nos trabalhos contratados até ${CONTRATADOS_ATE_CURTA}) aparece na sua carteira. Em «Pagar», a referência Multibanco (ou o MB WAY) ` +
  // d167 (30-11-2026): a referência gera-se na hora, na carteira, pelo total — já não chega por email.
  `gera-se na hora, para os trabalhos todos de uma vez. Tem ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias para a pagar.`;
