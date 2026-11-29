import { RAIO_MAXIMO_KM, RAIO_MINIMO_KM } from "./inscricao-profissional";

/**
 * OS RAIOS QUE JÁ EXISTIAM ENTRAM NOS LIMITES — 29-11-2026 (d150, dono).
 *
 * O raio passou a ir de RAIO_MINIMO_KM a RAIO_MAXIMO_KM. Quem tinha menos do
 * que o mínimo (ou nada gravado) sobe para o mínimo; quem tinha mais do que o
 * máximo desce para o máximo. Os outros ficam como estavam.
 *
 * A CÓPIA VEM ANTES, como nas categorias e nas zonas: o raio de antes fica em
 * `providers_raio_antes_da_d150`, uma linha por parceiro, e a primeira cópia
 * nunca é reescrita (INSERT IGNORE). Para desfazer basta repor `raioKm` a
 * partir dela. Nada se apaga.
 *
 * Corre sozinha ao arrancar (`ensureProvidersSchema`) e é idempotente: depois
 * da primeira vez já não há raios fora dos limites. A conta da própria CLYON e
 * as contas apagadas (anonimizadas) não se tocam. O `updatedAt` não mexe.
 */

export const TABELA_DA_COPIA_DO_RAIO = "providers_raio_antes_da_d150";

/** Os parceiros cujo raio está fora dos limites (ou nulo). */
export const ONDE_O_RAIO_ESTA_FORA = `isClyon = 0 AND (estado IS NULL OR estado <> 'apagado')
  AND (raioKm IS NULL OR raioKm < ${RAIO_MINIMO_KM} OR raioKm > ${RAIO_MAXIMO_KM})`;

/** O raio que fica: o mínimo para nulo ou abaixo dele, o máximo acima dele. */
export function raioAcertado(raio: unknown): number {
  const n = raio == null ? NaN : Number(raio);
  if (!Number.isFinite(n) || n < RAIO_MINIMO_KM) return RAIO_MINIMO_KM;
  if (n > RAIO_MAXIMO_KM) return RAIO_MAXIMO_KM;
  return Math.round(n);
}

type Ligacao = {
  execute: (sql: string, valores?: unknown[]) => Promise<unknown>;
};

export async function acertarRaiosForaDosLimites(
  conn: Ligacao,
): Promise<{ acertados: number; subiram: number; desceram: number }> {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS ${TABELA_DA_COPIA_DO_RAIO} (
      providerId  INT UNSIGNED NOT NULL PRIMARY KEY,
      raioKm      INT NULL,
      depois      INT NOT NULL,
      copiadoEm   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  const [linhas] = (await conn.execute(`SELECT id, raioKm FROM providers WHERE ${ONDE_O_RAIO_ESTA_FORA}`)) as [
    Array<{ id: number; raioKm: unknown }>,
    unknown,
  ];
  let subiram = 0;
  let desceram = 0;
  for (const l of linhas) {
    const antes = l.raioKm == null ? null : Number(l.raioKm);
    const depois = raioAcertado(l.raioKm);
    // A cópia primeiro; só depois a linha muda.
    await conn.execute(`INSERT IGNORE INTO ${TABELA_DA_COPIA_DO_RAIO} (providerId, raioKm, depois) VALUES (?, ?, ?)`, [
      Number(l.id),
      antes,
      depois,
    ]);
    await conn.execute(`UPDATE providers SET raioKm = ?, updatedAt = updatedAt WHERE id = ? AND ${ONDE_O_RAIO_ESTA_FORA}`, [
      depois,
      Number(l.id),
    ]);
    if (depois === RAIO_MAXIMO_KM && antes != null && antes > RAIO_MAXIMO_KM) desceram += 1;
    else subiram += 1;
  }
  if (linhas.length > 0) {
    console.log(
      `[raio d150] ${linhas.length} parceiros acertados aos limites (${subiram} subiram para ${RAIO_MINIMO_KM} km, ${desceram} desceram para ${RAIO_MAXIMO_KM} km; cópia antes)`,
    );
  }
  return { acertados: linhas.length, subiram, desceram };
}
