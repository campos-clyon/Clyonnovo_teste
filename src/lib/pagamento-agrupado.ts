import type { Ambiente } from "./eupago";
import { confereComOPedido, type AvisoDoEupago } from "./webhook-do-eupago";

/**
 * O PAGAMENTO NA CARTEIRA — d167 (CEO e dono, 30-11-2026). As regras, sem base.
 *
 * «A entidade e a referência só devem ser criadas quando o profissional for
 *  fazer o pagamento… 4 trabalhos de 10 € = 40 €… ele paga, fica como pago…
 *  os valores em separado, mas foi pago de uma única vez num valor total.»
 *  — o dono.
 *
 * Já não nasce uma referência por trabalho. Na carteira o parceiro carrega em
 * «Pagar»: gera-se, nessa hora, UMA referência Multibanco (ou um pedido MB WAY)
 * pelo total do que deve — ou só dos trabalhos que marcar. Quando o euPago
 * confirma, cada trabalho fica pago em separado (uma linha de `pagamentos` por
 * trabalho, como sempre) e fica registado o pagamento único que os pagou.
 *
 * Os valores são os de hoje, trabalho a trabalho (`lerADividaDoTrabalho`):
 * aqui só se somam, se escolhem e se repartem.
 */

/** Um cêntimo de folga: o valor viaja em vírgula flutuante. */
const CENTIMO = 0.005;

const aosCentimos = (v: number) => Math.round(v * 100) / 100;

/** Os estados de um pagamento na carteira — os mesmos nomes dos de `pagamentos`. */
export type EstadoDoAgrupado = "pendente" | "pago" | "falhado" | "expirado" | "cancelado" | "substituido";

/**
 * OS QUE AINDA PODEM SER PAGOS — a mesma pergunta de `AINDA_PODE_SER_PAGO`:
 * fomos NÓS que o fechámos, ou foram ELES? Um substituído por outro (o parceiro
 * gerou outro) continua a valer no homebanking dele; se o pagar, aceita-se.
 */
export const AGRUPADO_AINDA_PODE_SER_PAGO: EstadoDoAgrupado[] = ["pendente", "cancelado", "substituido"];

/** Um trabalho dentro do pagamento único: o que devia dele quando se gerou. */
export type ItemDoAgrupado = { negociacaoId: number; pedidoId: number; valor: number };

/** O total, em cêntimos certos. */
export function totalDosItens(itens: ReadonlyArray<{ valor: number }>): number {
  return aosCentimos(itens.reduce((s, i) => s + Math.round(i.valor * 100), 0) / 100);
}

/**
 * QUE TRABALHOS ENTRAM — o total (nada marcado à mão) ou só os marcados em
 * «Pagar só alguns trabalhos». No mínimo um. Um marcado que já não está por
 * pagar não entra, e diz-se: o total que se gera é sempre o que o ecrã mostra.
 */
export function escolherOsTrabalhos<D extends { negociacaoId: number }>(
  porPagar: ReadonlyArray<D>,
  marcadas: ReadonlyArray<number> | null,
): { ok: true; escolhidas: D[] } | { ok: false; porque: string } {
  if (porPagar.length === 0) return { ok: false, porque: "Não deve nada à CLYON." };
  if (marcadas == null) return { ok: true, escolhidas: [...porPagar] };
  const unicas = [...new Set(marcadas.filter((n) => Number.isInteger(n) && n > 0))];
  if (unicas.length === 0) return { ok: false, porque: "Marque pelo menos um trabalho." };
  const escolhidas = porPagar.filter((d) => unicas.includes(d.negociacaoId));
  if (escolhidas.length !== unicas.length) {
    return { ok: false, porque: "Um dos trabalhos marcados já não está por pagar. Atualize a carteira e tente de novo." };
  }
  return { ok: true, escolhidas };
}

/**
 * O MESMO PAGAMENTO? — uma Multibanco viva para os mesmos trabalhos e o mesmo
 * total é a que vale: carregar duas vezes em «Pagar» não gera outra.
 */
export function mesmosTrabalhos(a: ReadonlyArray<number>, b: ReadonlyArray<number>): boolean {
  const x = [...new Set(a)].sort((m, n) => m - n);
  const y = [...new Set(b)].sort((m, n) => m - n);
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

export type Reparticao = {
  /** Cada trabalho que fica pago, e por quanto (o que falta dele hoje). */
  aplicar: Array<{ negociacaoId: number; valor: number }>;
  /** Os que não se pagaram com este dinheiro, e porquê. */
  deFora: Array<{ negociacaoId: number; porque: string }>;
  /** O que sobrou — crédito do parceiro, à vista da equipa. Nunca se perde. */
  sobra: number;
};

/**
 * O DINHEIRO QUE ENTROU, TRABALHO A TRABALHO — quando o euPago confirma.
 *
 * Cada trabalho que ainda está em aberto fica pago pelo que falta dele HOJE,
 * se isso não for mais do que o que se lhe reservou ao gerar (o parceiro não
 * pagou para mais) nem mais do que o dinheiro que ainda resta. Um trabalho que
 * entretanto se pagou por outro caminho, ou cujo valor subiu, fica de fora, e
 * o dinheiro dele fica como sobra — crédito do parceiro, para a equipa ver.
 * Nunca se dá por pago um trabalho por menos do que deve. Puro.
 */
export function repartirOPagamento(
  recebido: number,
  itens: ReadonlyArray<{ negociacaoId: number; valor: number }>,
  faltaHoje: ReadonlyMap<number, number | null>,
): Reparticao {
  let resta = Math.round(recebido * 100);
  const aplicar: Reparticao["aplicar"] = [];
  const deFora: Reparticao["deFora"] = [];
  for (const i of itens) {
    const falta = faltaHoje.get(i.negociacaoId);
    if (falta == null || !(falta > CENTIMO)) {
      deFora.push({ negociacaoId: i.negociacaoId, porque: "já estava paga" });
      continue;
    }
    const cent = Math.round(falta * 100);
    if (cent > Math.round(i.valor * 100)) {
      deFora.push({ negociacaoId: i.negociacaoId, porque: "o valor subiu depois de gerado o pagamento" });
      continue;
    }
    if (cent > resta) {
      deFora.push({ negociacaoId: i.negociacaoId, porque: "o dinheiro não chega para este trabalho" });
      continue;
    }
    aplicar.push({ negociacaoId: i.negociacaoId, valor: cent / 100 });
    resta -= cent;
  }
  return { aplicar, deFora, sobra: Math.max(0, resta) / 100 };
}

// O rótulo do backoffice e o aviso sem números de referência vivem no ficheiro do ecrã (sem imports, a app lê-o).
export { rotuloDoAgrupado, avisoDeDividaNaCarteira } from "./pagar-na-carteira-no-ecra";

/**
 * O AVISO DO euPAGO É DESTE PAGAMENTO? — a mesma conferência de um trabalho
 * (`confereComOPedido`: o ambiente, a referência, a moeda e o valor), contra a
 * linha do pagamento na carteira. Puro.
 */
export function confereComOAgrupado(
  aviso: AvisoDoEupago,
  agrupado: { id: number; valor: number; referencia: string | null; ambiente: Ambiente },
  ambienteDoAviso: Ambiente | null,
): string | null {
  return confereComOPedido(
    { ...aviso, pagamentoId: agrupado.id },
    { pagamentoId: agrupado.id, valor: agrupado.valor, referencia: agrupado.referencia, ambiente: agrupado.ambiente },
    ambienteDoAviso,
  );
}

/** O `trid` da linha de cada trabalho pago por um pagamento na carteira — único por trabalho. */
export function tridDoTrabalhoNoAgrupado(agrupadoId: number, negociacaoId: number): string {
  return `grupo-${agrupadoId}-n${negociacaoId}`;
}
