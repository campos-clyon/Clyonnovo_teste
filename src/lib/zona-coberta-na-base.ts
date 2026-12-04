import type { IdDoConcelho } from "./concelhos-da-cobertura";

/**
 * d58 (04-12-2026) — A ZONA DELE JÁ ESTÁ BEM COBERTA? A mesma conta do quadro
 * «Cobertura por concelho» (verde = bem coberto, a de `necessidadeNaCandidatura`).
 * Nunca lança: sem base, ou com erro, não se diz nada (falso).
 */
export async function zonaJaCobertaNaBase(zona: IdDoConcelho): Promise<boolean> {
  try {
    const { coberturaNaBase } = await import("./cobertura-na-base");
    const { NECESSIDADE_POR_COR } = await import("./cobertura-por-concelho");
    const quadro = await coberturaNaBase();
    const linha = quadro.linhas.find((l) => l.id === zona);
    return linha ? NECESSIDADE_POR_COR[linha.cor] === "bem_coberto" : false;
  } catch {
    return false;
  }
}
