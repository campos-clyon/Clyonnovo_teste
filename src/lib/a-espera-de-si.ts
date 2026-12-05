import { destinoDoTrabalho } from "./a-quem-foi-o-dinheiro";
import { faseDoDinheiro, ladoDoCliente, ladoDoProfissional, type TrabalhoParaGerir } from "./dinheiro-do-trabalho";

/**
 * «TRABALHOS À ESPERA DE SI» SÓ COM ACÇÃO A SÉRIO — d227 (CEO e dono, 05-12-2026).
 *
 * *«Isso nem deveria existir aqui… como já foi resolvido, tem que estar limpo.»*
 *
 * O cartão juntava todos os trabalhos FEITOS do separador aberto. Em «Pagos em
 * mão» eram 81, quase todos resolvidos há semanas (pago ao profissional, a
 * parte da CLYON quitada no acerto de 01/11, a taxa recebida do parceiro) — e
 * a frase pedia ao dono «confirmar, receber ou pagar» em todos.
 *
 * Agora um trabalho feito só está à espera de alguém quando há dinheiro a
 * mexer:
 *
 *   · pago ao parceiro (em mão, ou o modelo de 15-11): a parte da CLYON (a
 *     taxa e o IVA dela) ainda por receber. Com a lista «A receber dos
 *     profissionais» lida, é ela que manda (a mesma conta, `dividasDe`); sem
 *     ela, a fase do dinheiro («a_receber»).
 *   · pago à CLYON: o dinheiro do cliente por receber ou por confirmar (o
 *     declarado ainda não confirmado conta aqui), ou o do profissional por
 *     pagar.
 *
 * A falta de comprovativo NÃO é acção: é o filtro «Só sem comprovativo», para
 * as Finanças. Só muda o que a lista mostra — nenhum registo é tocado.
 */
export function temAccaoPorFazer(t: TrabalhoParaGerir, porPagarNaDivida?: number | null): boolean {
  if (destinoDoTrabalho(t) === "profissional") {
    if (porPagarNaDivida != null && Number.isFinite(porPagarNaDivida)) return porPagarNaDivida > 0.005;
    return faseDoDinheiro(t) === "a_receber";
  }
  return ladoDoCliente(t) === "por_receber" || ladoDoProfissional(t) === "por_pagar";
}

/** O que falta de cada dívida dos parceiros, pela negociação — da lista «A receber dos profissionais». */
export function porPagarPorNegociacao(
  dividas: ReadonlyArray<{ negociacaoId: number; porPagar: number }> | null | undefined,
): Map<number, number> {
  const m = new Map<number, number>();
  for (const d of dividas ?? []) {
    const id = Number(d.negociacaoId);
    m.set(id, (m.get(id) ?? 0) + Math.max(0, Number(d.porPagar) || 0));
  }
  return m;
}

export const JA_RESOLVIDOS = "Feitos e resolvidos";
