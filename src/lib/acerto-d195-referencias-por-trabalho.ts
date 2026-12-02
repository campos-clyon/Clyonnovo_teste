import { MOTIVO_DA_REFERENCIA_ANULADA, eReferenciaAnulada, motivoDaAnulacao } from "./anular-a-referencia";
import { lerParte, type ParteDoPagamento } from "./parte-do-pagamento";

/**
 * AS REFERÊNCIAS ANTIGAS, POR TRABALHO, DEIXAM DE VALER — d195 (CEO e dono,
 * 02-12-2026).
 *
 * Desde a d167 (30-11-2026) o parceiro paga o que deve à CLYON pela carteira:
 * carrega em «Pagar» e gera-se UMA referência pelo total (`pagar-na-carteira.ts`,
 * que vive em `pagamentosAgrupados`). Antes disso gerava-se uma referência por
 * trabalho, em `pagamentos`, e ainda havia dessas por pagar — uma já expirada
 * do lado do banco, que um parceiro tentou pagar e o banco recusou.
 *
 * O acerto corre UMA vez (a marca em `acertosDeDados`, como o da d192): as
 * referências da dívida do parceiro à CLYON, por trabalho e ainda pendentes,
 * passam a `cancelado` com o motivo da anulação (`motivoDaAnulacao`) e a
 * marca «(d195)». Nunca as do cliente; nunca as da carteira (essas nem estão
 * em `pagamentos` enquanto não forem pagas).
 *
 * SE FOR PAGA NA MESMA, NÃO SE PERDE: ao contrário de uma anulada no
 * backoffice (d52, «valor a devolver»), uma anulada por este acerto é dinheiro
 * da dívida dele, e o webhook (e a conferência de hora a hora) aplica-a à
 * dívida — `pagamentoForaDeVigor` deixa-a passar (`eAnuladaPelaD195`). Se a
 * dívida já estiver paga por outro caminho, o índice único diz «em duplicado»
 * e fica à vista para devolver, como sempre.
 *
 * Puro: a base está em `acerto-d195-na-base.ts`.
 */

export const MARCA_DO_ACERTO_D195 = "d195-referencias-por-trabalho";

/** A marca que distingue estas anulações das outras (d52, d160, d101). */
export const SINAL_DA_D195 = "(d195)";

export const MOTIVO_D195 = `substituída pelo Pagar da carteira ${SINAL_DA_D195}`;

/** Quem anula, na frase do motivo («Referência anulada por …: …»). */
export const QUEM_ANULA_D195 = "decisão do CEO e do dono";

/** O que fica gravado na coluna `erro` da linha. */
export const MOTIVO_GRAVADO_D195 = motivoDaAnulacao(QUEM_ANULA_D195, MOTIVO_D195);

/** Uma referência anulada por este acerto (e não pela equipa, nem por um valor que mudou)? */
export function eAnuladaPelaD195(l: { estado: string; erro?: string | null }): boolean {
  return eReferenciaAnulada(l) && (l.erro ?? "").includes(SINAL_DA_D195);
}

/** O padrão SQL (LIKE) das linhas anuladas por este acerto — a conferência de hora a hora continua a perguntar por elas. */
export const LIKE_DA_D195 = `${MOTIVO_DA_REFERENCIA_ANULADA}%${SINAL_DA_D195}%`;

/** Um cêntimo de folga: o valor viaja em vírgula flutuante. */
const CENTIMO = 0.005;

export type LinhaCandidata = {
  id: number;
  estado: string;
  metodo: string;
  parte?: unknown;
  valor: number;
  referencia: string | null;
  agrupadoId?: number | null;
};

/**
 * ESTA LINHA É UMA REFERÊNCIA POR TRABALHO DA DÍVIDA DO PARCEIRO, POR PAGAR?
 *
 * `divida` é o que `lerADividaDoTrabalho` diz deste trabalho: de que parte são
 * as linhas da dívida (`aCobrar.parte`) e o maior valor que a dívida teve (a
 * inteira e a que falta). Do lado seguro — na dúvida, não se anula:
 *
 *   · só pendentes do euPago (Multibanco ou MB WAY), com referência, e que não
 *     sejam de um pagamento na carteira;
 *   · da parte da dívida: «divida» (um pago em mão, o acerto da folha) é sempre
 *     do parceiro;
 *   · «trabalho» (em dinheiro, ou o modelo de 15-11) só se o registo diz que
 *     foi pedida ao parceiro, ou se o valor não passa da dívida dele — uma
 *     referência do cliente é do preço do trabalho, sempre maior do que a taxa.
 */
export function eReferenciaPorTrabalhoDoParceiro(
  l: LinhaCandidata,
  divida: { parte: ParteDoPagamento; total: number; pedidaAoParceiro: boolean },
): boolean {
  if (l.estado !== "pendente") return false;
  if (l.metodo !== "multibanco" && l.metodo !== "mbway") return false;
  if (l.referencia == null) return false;
  if (l.agrupadoId != null) return false;
  const parte = lerParte(l.parte);
  if (parte !== divida.parte) return false;
  if (parte === "divida") return true;
  if (parte !== "trabalho") return false;
  return divida.pedidaAoParceiro || (divida.total > 0 && l.valor <= divida.total + CENTIMO);
}

/** O que o acerto conta, antes e depois — números, nunca nomes nem referências. */
export type ResultadoDoAcertoD195 = {
  /** Referências por trabalho da dívida do parceiro, por pagar, antes do acerto. */
  antes: number;
  /** Dessas, as que ainda estavam no prazo (as outras já tinham expirado no banco). */
  vivasAntes: number;
  /** As que passaram a anuladas. */
  anuladas: number;
  /** As que continuam por pagar depois (devia ser 0). */
  depois: number;
  /** Pendentes por trabalho que não se reconheceram como do parceiro (do cliente, ou na dúvida): ficaram como estavam. */
  deixadas: number;
  /** O euPago não tem, na nossa integração, forma de anular uma referência. */
  euPagoAvisado: false;
};
