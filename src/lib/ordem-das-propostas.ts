/**
 * A ORDEM DAS PROPOSTAS — UMA SÓ, EM TODO O LADO. Urgência de 29-11-2026
 * (regra do dono, conversa com o CEO). PURO.
 *
 * O caso: a mensagem ao cliente dizia as propostas por uma ordem (a mais
 * barata primeiro) e, quando ele respondeu «1», o sistema leu o «1» por outra
 * ordem (a das negociações na base) — e fechou com a quarta da lista, a mais
 * cara. Agora há uma ordem só, e é esta função que a dá:
 *
 *   1. pelo valor que o cliente paga (o total com IVA), do mais barato para o
 *      mais caro (ao cêntimo);
 *   2. no empate, a que chegou primeiro (a hora da proposta que está de pé);
 *   3. no empate disso, a ordem em que vieram (a negociação mais antiga).
 *
 * Usam-na a Mesa e o pedido no backoffice (o n.º ao lado de cada proposta), a
 * mensagem das propostas ao cliente (todas as variantes), a lista da Vitória, a
 * Vitória agente e a leitura da resposta à falta da lista gravada. A resposta
 * («1», «a primeira») lê-se SEMPRE da lista que foi enviada, gravada com os ids
 * (`listas-das-propostas-enviadas.ts`): uma proposta nova que chegue depois não
 * muda o que o «1» quer dizer até sair a mensagem seguinte.
 */

import type { Proposta } from "./negociacao";

const cent = (v: number) => Math.round((Number(v) + Number.EPSILON) * 100);

const instante = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const t = (v instanceof Date ? v : new Date(String(v))).getTime();
  return Number.isFinite(t) ? t : null;
};

/**
 * QUANDO CHEGOU A PROPOSTA QUE ESTÁ DE PÉ — a hora da última proposta do
 * parceiro (pendente ou aceite), ou a do valor do cliente que o parceiro
 * aceitou. Sem nenhuma, null (fica depois das que têm hora).
 */
export function chegadaDaProposta(propostas: readonly Pick<Proposta, "por" | "estado" | "criadaEm">[] | null | undefined): number | null {
  const lista = Array.isArray(propostas) ? propostas : [];
  for (let i = lista.length - 1; i >= 0; i -= 1) {
    const p = lista[i];
    if (!p) continue;
    const doParceiro = p.por === "profissional" && (p.estado === "pendente" || p.estado === "aceite");
    const aceiteDoCliente = p.por === "cliente" && p.estado === "aceite";
    if (doParceiro || aceiteDoCliente) return instante(p.criadaEm);
  }
  return null;
}

/** A chegada lida do `propostasJson` de uma negociação. */
export function chegadaDoJson(json: string | null | undefined): number | null {
  if (!json) return null;
  try {
    const l = JSON.parse(json);
    return Array.isArray(l) ? chegadaDaProposta(l as Proposta[]) : null;
  } catch {
    return null;
  }
}

/**
 * ORDENA AS PROPOSTAS — a ordem única. `total` é o que o cliente paga (com
 * IVA); `chegada` a hora da proposta (ms, ou null). Não muda a lista que
 * recebe.
 */
export function ordenarAsPropostas<T>(
  lista: readonly T[],
  como: { total: (p: T) => number; chegada?: (p: T) => number | null | undefined },
): T[] {
  return lista
    .map((p, i) => ({ p, i, t: cent(como.total(p)), c: como.chegada ? (como.chegada(p) ?? null) : null }))
    .sort((a, b) => {
      if (a.t !== b.t) return a.t - b.t;
      if (a.c != null && b.c != null && a.c !== b.c) return a.c - b.c;
      if (a.c != null && b.c == null) return -1;
      if (a.c == null && b.c != null) return 1;
      return a.i - b.i;
    })
    .map(({ p }) => p);
}

/** Ordena e dá o número de cada uma (1, 2, 3…), pela ordem única. */
export function numerarAsPropostas<T>(
  lista: readonly T[],
  como: { total: (p: T) => number; chegada?: (p: T) => number | null | undefined },
): Array<T & { n: number }> {
  return ordenarAsPropostas(lista, como).map((p, i) => ({ ...p, n: i + 1 }));
}
