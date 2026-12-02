/**
 * O ACERTO DOS REGISTOS DA d192 — 02-12-2026 (o CEO e o dono).
 *
 * O mínimo das mudanças à hora passou de 3 para 2 horas (`MINIMO_DE_HORAS`).
 * O dono pediu que os registos já gravados com 3 horas mudem também:
 *
 *   · as tarifas das mudanças dos parceiros (`tarifasDasMudancas.minimoHoras`);
 *   · as tarifas congeladas nas negociações (`negociacoes.tarifaCongeladaJson`)
 *     ainda por fazer — nunca as concluídas, pagas, com o pagamento declarado
 *     ou com a folha de horas já marcada (essas ficam como foram feitas).
 *
 * Corre UMA vez (a marca `d192-minimo-de-horas` na tabela `acertosDeDados`),
 * para não apanhar depois um parceiro que escolha 3 horas de propósito. Aqui
 * vive só a parte pura; a base está em `db.ts` (`acertarOMinimoDeHorasD192`).
 */

export const MARCA_DO_ACERTO_D192 = "d192-minimo-de-horas";
export const MINIMO_ANTIGO_D192 = 3;
export const MINIMO_NOVO_D192 = 2;

/**
 * A tarifa congelada com o mínimo novo — ou null quando não há nada a mudar
 * (não é uma tarifa congelada, ou o mínimo não é o antigo). Só muda o
 * `minimoHoras`; o resto do JSON fica igual.
 */
export function tarifaCongeladaComOMinimoNovo(texto: string | null | undefined): string | null {
  if (!texto) return null;
  let t: Record<string, unknown>;
  try {
    t = JSON.parse(texto) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!t || typeof t !== "object" || t.versao !== 1) return null;
  if (Number(t.minimoHoras) !== MINIMO_ANTIGO_D192) return null;
  return JSON.stringify({ ...t, minimoHoras: MINIMO_NOVO_D192 });
}

/** O que o acerto conta, antes e depois — números, nunca nomes. */
export type ResultadoDoAcertoD192 = {
  tarifasAntes: number;
  tarifasMudadas: number;
  tarifasDepois: number;
  negociacoesAntes: number;
  negociacoesMudadas: number;
  negociacoesDepois: number;
  /** Com 3 horas mas já feitas, pagas ou com a folha marcada: ficaram como estavam. */
  negociacoesQueFicaram: number;
};
