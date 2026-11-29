/**
 * PASSAR O TRABALHO A OUTRO PARCEIRO — COM O VALOR DA PROPOSTA DELE, SE A TEM.
 * Urgência de 29-11-2026 (o #695). PURO.
 *
 * O caso: o cliente escolheu a 1.ª proposta (a mais barata) e o sistema fechou
 * com a 4.ª. A equipa passou o trabalho ao parceiro certo («Trocar a empresa»)
 * — e a troca levou o valor e as taxas do anterior (220 €), por cima da
 * proposta que o parceiro certo tinha feito e que o cliente escolheu. A conta
 * do backoffice, a app Pro do parceiro e o que o cliente paga ficaram todos com
 * o valor de outro.
 *
 * A troca nasceu para «este trabalho foi feito por outra empresa» (o #368): aí
 * o valor é o do trabalho, e passa como estava. Mas quem recebe o trabalho e
 * tem a SUA proposta de pé neste pedido (uma proposta dele por responder, ou o
 * valor do cliente que ele aceitou) fica com a dele — é a que o cliente viu e
 * escolheu —, com as taxas da negociação dele (a promessa dessa proposta).
 */

import type { Proposta } from "./negociacao";

export type ValorDeQuemRecebe = {
  /** O valor que fica acordado. */
  valor: number | null;
  /** Veio da proposta dele (e não do trabalho anterior). */
  daPropostaDele: boolean;
  /** As propostas dele com a escolhida marcada «aceite» (só quando `daPropostaDele`). */
  propostas: Proposta[] | null;
};

/** A proposta que está de pé numa negociação — a dele por responder, ou o valor do cliente que ele aceitou. */
export function propostaDePe(
  estado: string | null | undefined,
  propostas: readonly Proposta[] | null | undefined,
): { indice: number; valor: number } | null {
  const lista = Array.isArray(propostas) ? propostas : [];
  // A desistida não tem proposta de pé; a encerrada pelo fecho de outro («morta», o caso do #695) ainda guarda a que o cliente viu.
  if (estado === "desistida") return null;
  for (let i = lista.length - 1; i >= 0; i -= 1) {
    const p = lista[i];
    if (!p || !Number.isFinite(Number(p.valor)) || Number(p.valor) <= 0) continue;
    if (p.estado === "recusada" || p.estado === "expirada") return null;
    if (p.por === "profissional" && (p.estado === "pendente" || p.estado === "aceite")) return { indice: i, valor: Number(p.valor) };
    if (p.por === "cliente" && p.estado === "aceite") return { indice: i, valor: Number(p.valor) };
    return null;
  }
  return null;
}

/**
 * O VALOR DE QUEM RECEBE O TRABALHO — pura. Com uma proposta dele de pé neste
 * pedido, a dele (e a proposta marcada «aceite»); sem ela, o do trabalho
 * anterior, como sempre.
 */
export function valorDeQuemRecebe(
  doNovo: { estado?: string | null; propostas?: readonly Proposta[] | null } | null,
  valorAnterior: number | null,
): ValorDeQuemRecebe {
  const dePe = doNovo ? propostaDePe(doNovo.estado ?? null, doNovo.propostas ?? null) : null;
  if (!dePe || !doNovo) return { valor: valorAnterior, daPropostaDele: false, propostas: null };
  const propostas = (doNovo.propostas ?? []).map((p, i) => (i === dePe.indice ? { ...p, estado: "aceite" as Proposta["estado"] } : { ...p }));
  return { valor: dePe.valor, daPropostaDele: true, propostas };
}
