/**
 * O RAIO DE AÇÃO DO PARCEIRO (d150, 29-11-2026, decisão do dono): mínimo
 * 60 km, máximo 500 km, recomendado 100 km.
 *
 * Os limites vêm do perfil (`raioMinimoKm`, `raioMaximoKm`,
 * `raioRecomendadoKm`, que o GET de /api/profissionais/perfil manda); um site
 * de antes não os manda, e aí valem os desta constante — a única da app.
 */

export const LIMITES_DO_RAIO = { minimoKm: 60, maximoKm: 500, recomendadoKm: 100 } as const;

export type LimitesDoRaio = { minimoKm: number; maximoKm: number; recomendadoKm: number };

type ComLimites = {
  raioMinimoKm?: number | null;
  raioMaximoKm?: number | null;
  raioRecomendadoKm?: number | null;
};

const kmValido = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

/** Os limites do perfil; o que faltar (ou não fizer sentido) é o da constante. */
export function limitesDoRaio(perfil: ComLimites | null | undefined): LimitesDoRaio {
  const minimoKm = kmValido(perfil?.raioMinimoKm) ? Math.round(perfil.raioMinimoKm) : LIMITES_DO_RAIO.minimoKm;
  let maximoKm = kmValido(perfil?.raioMaximoKm) ? Math.round(perfil.raioMaximoKm) : LIMITES_DO_RAIO.maximoKm;
  if (maximoKm < minimoKm) maximoKm = Math.max(minimoKm, LIMITES_DO_RAIO.maximoKm);
  const pedido = kmValido(perfil?.raioRecomendadoKm) ? Math.round(perfil.raioRecomendadoKm) : LIMITES_DO_RAIO.recomendadoKm;
  const recomendadoKm = Math.min(maximoKm, Math.max(minimoKm, pedido));
  return { minimoKm, maximoKm, recomendadoKm };
}

/** Preso aos limites (para os botões −10/+10). Sem número, começa no mínimo. */
export function prenderORaio(km: number, l: LimitesDoRaio): number {
  if (!Number.isFinite(km)) return l.minimoKm;
  return Math.min(l.maximoKm, Math.max(l.minimoKm, Math.round(km)));
}

/** Dentro dos limites? (o que se escreve no campo pode não estar) */
export function raioDentro(km: number, l: LimitesDoRaio): boolean {
  return Number.isFinite(km) && km >= l.minimoKm && km <= l.maximoKm;
}

/** «O raio vai de 60 a 500 km.» */
export function avisoDoRaio(l: LimitesDoRaio): string {
  return `O raio vai de ${l.minimoKm} a ${l.maximoKm} km.`;
}

/** «Recomendado: 100 km» */
export function recomendadoDoRaio(l: LimitesDoRaio): string {
  return `Recomendado: ${l.recomendadoKm} km`;
}

/** As escolhas rápidas, só as que cabem nos limites (com o mínimo e o recomendado). */
export function escolhasDoRaio(l: LimitesDoRaio): number[] {
  const base = [l.minimoKm, l.recomendadoKm, 150, 200, 300, l.maximoKm];
  return [...new Set(base)].filter((r) => r >= l.minimoKm && r <= l.maximoKm).sort((a, b) => a - b);
}
