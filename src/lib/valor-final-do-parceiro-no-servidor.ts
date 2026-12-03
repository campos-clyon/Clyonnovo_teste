import type { Taxas } from "./taxas-plataforma";
import { valorFinalParaOParceiro, type ValorFinalParaOParceiro } from "./valor-final-para-o-parceiro";

/**
 * O VALOR FINAL DE UMA NEGOCIAÇÃO PARA O PARCEIRO, NO SERVIDOR — d182 (CEO e
 * dono, 01-12-2026), para os avisos no telemóvel dizerem o mesmo que os ecrãs:
 * «o cliente paga-lhe X, fica para si Y». A pergunta do modelo
 * (`segueONovoModelo`), o regime (`regimesDasNegociacoes`) e a reserva do valor
 * único (`reservasDe`) são as de sempre; a conta é `valorFinalParaOParceiro`.
 * `null` fora do modelo de 15-11 — aí o aviso fica com a frase de antes. NUNCA
 * rebenta: um aviso não pode deixar de sair por causa disto.
 */
export async function valorFinalDoParceiroNoServidor(
  negociacaoId: number | null | undefined,
  valor: number | null | undefined,
  taxas: Taxas,
  /** O valor é o acordado do trabalho contratado: leva a reserva do valor único. */
  doAcordado = false,
): Promise<ValorFinalParaOParceiro | null> {
  try {
    const id = Number(negociacaoId);
    if (!Number.isInteger(id) || id <= 0 || valor == null || !Number.isFinite(valor) || valor <= 0) return null;
    const { segueONovoModelo, regimesDasNegociacoes } = await import("./novo-modelo-no-servidor");
    if (!(await segueONovoModelo({ id }))) return null;
    const regime = (await regimesDasNegociacoes([id])).get(id) ?? "normal";
    const reserva = doAcordado
      ? ((await (await import("./reserva-na-base")).reservasDe([id]).catch(() => new Map<number, number>())).get(id) ?? 0)
      : 0;
    // d188: a CLYON assumiu o IVA da taxa — só no acordado, como a reserva.
    const assumido = doAcordado
      ? (await (await import("./iva-da-taxa-assumido-lido")).ivaDaTaxaAssumidoDe([id]).catch(() => new Set<number>())).has(id)
      : false;
    // d205: marcado «Sem fatura» — a taxa leva o IVA por dentro (só no acordado, como a reserva).
    const semFatura = doAcordado
      ? (await (await import("./iva-da-taxa-assumido-lido")).semFaturaDe([id]).catch(() => new Set<number>())).has(id)
      : false;
    if (semFatura) taxas = { ...taxas, semFatura: true };
    return valorFinalParaOParceiro(valor, taxas, regime, reserva, assumido);
  } catch (err) {
    console.error("[valor-final-do-parceiro-no-servidor]", err instanceof Error ? err.message : err);
    return null;
  }
}
