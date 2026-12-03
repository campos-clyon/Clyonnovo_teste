import { ensureNegociacoesTable, getPool } from "./db";

/**
 * A LEITURA DA MARCA «A CLYON ASSUME O IVA DA TAXA» — d188 (`iva-da-taxa-assumido.ts`).
 * À parte da escrita para a carteira a poder ler sem um ciclo de importações.
 */
/** As negociações destas em que a CLYON assumiu o IVA da taxa. Na dúvida (a base a falhar), nenhuma. */
export async function ivaDaTaxaAssumidoDe(negociacaoIds: number[]): Promise<Set<number>> {
  const ids = [...new Set(negociacaoIds.map(Number).filter((i) => Number.isInteger(i) && i > 0))];
  const fora = new Set<number>();
  if (ids.length === 0) return fora;
  try {
    await ensureNegociacoesTable();
    const pool = await getPool();
    if (!pool) return fora;
    const [linhas] = (await pool.execute(
      `SELECT id FROM negociacoes WHERE ivaDaTaxaAssumidoPelaClyonEm IS NOT NULL AND id IN (${ids.map(() => "?").join(",")})`,
      ids,
    )) as unknown as [Array<{ id: number }>, unknown];
    for (const l of linhas) fora.add(Number(l.id));
  } catch (e) {
    console.error("[ivaDaTaxaAssumidoDe]", e instanceof Error ? e.message : e);
    return new Set<number>();
  }
  return fora;
}

/**
 * d205 (CEO e dono, 03-12-2026): as negociações destas marcadas «Sem fatura»
 * (`negociacoes.semFactura`), para as leituras que não trazem a coluna — a conta
 * do modelo de 15-11 leva o IVA da taxa por dentro (`taxas.semFatura`). Na
 * dúvida (a base a falhar), nenhuma.
 */
export async function semFaturaDe(negociacaoIds: number[]): Promise<Set<number>> {
  const ids = [...new Set(negociacaoIds.map(Number).filter((i) => Number.isInteger(i) && i > 0))];
  const fora = new Set<number>();
  if (ids.length === 0) return fora;
  try {
    await ensureNegociacoesTable();
    const pool = await getPool();
    if (!pool) return fora;
    const [linhas] = (await pool.execute(
      `SELECT id FROM negociacoes WHERE semFactura = 1 AND id IN (${ids.map(() => "?").join(",")})`,
      ids,
    )) as unknown as [Array<{ id: number }>, unknown];
    for (const l of linhas) fora.add(Number(l.id));
  } catch (e) {
    console.error("[semFaturaDe]", e instanceof Error ? e.message : e);
    return new Set<number>();
  }
  return fora;
}

