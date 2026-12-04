/**
 * AS PASSAGENS DAS ROTINAS — 27-10-2026 (d7). Cada passagem de uma rotina
 * (cron): quando começou e acabou, se correu bem, e o motivo quando não. Uma
 * rotina que falha calada deixa aqui o rasto; o painel «Rotinas» lê-o.
 *
 * Estava junto das lições da Vitória até à d213 (04-12-2026), que as tirou;
 * as passagens ficam, aqui, com a mesma tabela `passagensDasRotinas`.
 */
import { getPool } from "./db";
import { instanteDaBase } from "./hora-de-lisboa";

let tabelaPronta = false;

async function garantirTabelas() {
  if (tabelaPronta) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS passagensDasRotinas (
      id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      rotina    VARCHAR(60) NOT NULL,
      comecouEm DATETIME NOT NULL,
      acabouEm  DATETIME NULL,
      ok        TINYINT(1) NOT NULL DEFAULT 0,
      motivo    VARCHAR(500) NULL,
      detalhe   TEXT NULL,
      KEY idx_rotina (rotina, id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  tabelaPronta = true;
}

function data(v: unknown): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  return instanteDaBase(v == null ? null : String(v));
}

/* ── As passagens das rotinas ──────────────────────────────────────────── */

/**
 * CARIMBA UMA PASSAGEM — corre `fazer`, e grava se correu bem, quanto demorou
 * e o motivo quando falhou. A falha volta a quem chamou, depois de gravada.
 */
export async function carimbarPassagem<T>(
  rotina: string,
  fazer: () => Promise<T>,
  resumo: (r: T) => { ok: boolean; motivo?: string | null; detalhe?: unknown },
): Promise<T> {
  const comecou = new Date();
  const gravar = async (ok: boolean, motivo: string | null, detalhe: unknown) => {
    try {
      await garantirTabelas();
      const pool = await getPool();
      if (!pool) return;
      await pool.execute(
        `INSERT INTO passagensDasRotinas (rotina, comecouEm, acabouEm, ok, motivo, detalhe)
         VALUES (?, ?, UTC_TIMESTAMP(), ?, ?, ?)`,
        [
          rotina.slice(0, 60),
          comecou.toISOString().slice(0, 19).replace("T", " "),
          ok ? 1 : 0,
          motivo ? motivo.slice(0, 500) : null,
          detalhe == null ? null : JSON.stringify(detalhe).slice(0, 20000),
        ],
      );
      await pool
        .execute("DELETE FROM passagensDasRotinas WHERE comecouEm < UTC_TIMESTAMP() - INTERVAL 90 DAY LIMIT 200")
        .catch(() => {});
    } catch (e) {
      console.error(`[passagens/${rotina}] não carimbei:`, e instanceof Error ? e.message : e);
    }
  };
  try {
    const r = await fazer();
    const s = resumo(r);
    await gravar(s.ok, s.motivo ?? null, s.detalhe ?? null);
    return r;
  } catch (e) {
    await gravar(false, e instanceof Error ? e.message : String(e), null);
    throw e;
  }
}

/** As últimas passagens de uma rotina — para o painel. */
export async function ultimasPassagens(
  rotina: string,
  limite = 5,
): Promise<Array<{ comecouEm: string; ok: boolean; motivo: string | null }>> {
  try {
    await garantirTabelas();
    const pool = await getPool();
    if (!pool) return [];
    const [rows] = (await pool.execute(
      `SELECT comecouEm, ok, motivo FROM passagensDasRotinas WHERE rotina = ? ORDER BY id DESC
        LIMIT ${Math.max(1, Math.min(50, Math.floor(limite)))}`,
      [rotina],
    )) as [Array<Record<string, unknown>>, unknown];
    return rows.map((r) => ({
      comecouEm: data(r.comecouEm)?.toISOString() ?? "",
      ok: Number(r.ok) === 1,
      motivo: r.motivo == null ? null : String(r.motivo),
    }));
  } catch {
    return [];
  }
}

/**
 * A ÚLTIMA PASSAGEM DE CADA ROTINA — para o painel «Rotinas» (27-10-2026, d7).
 *
 * As idades contam-se na base, com o relógio da base dos dois lados (como
 * `quandoAPonteVeio`): `comecouEm` é escrito em UTC e compara-se com
 * `UTC_TIMESTAMP()`, e o fuso de quem lê não entra. Devolve também a idade da
 * passagem mais antiga de todas — ver `estadoDaRotina`.
 */
export async function ultimaPassagemDeCadaRotina(): Promise<{
  ultimas: import("./rotinas").UltimaPassagem[];
  carimbosHaSegundos: number | null;
}> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) return { ultimas: [], carimbosHaSegundos: null };
  const [rows] = (await pool.execute(
    `SELECT p.rotina, p.ok, p.motivo,
            TIMESTAMPDIFF(SECOND, p.comecouEm, UTC_TIMESTAMP()) AS haSegundos,
            TIMESTAMPDIFF(SECOND, p.comecouEm, p.acabouEm) AS durouS
       FROM passagensDasRotinas p
       JOIN (SELECT rotina, MAX(id) AS id FROM passagensDasRotinas GROUP BY rotina) u ON u.id = p.id`,
  )) as [Array<Record<string, unknown>>, unknown];
  const [maisAntiga] = (await pool.execute(
    "SELECT TIMESTAMPDIFF(SECOND, MIN(comecouEm), UTC_TIMESTAMP()) AS s FROM passagensDasRotinas",
  )) as [Array<{ s: number | string | null }>, unknown];
  const s = maisAntiga[0]?.s;
  return {
    ultimas: rows.map((r) => ({
      rotina: String(r.rotina),
      ok: Number(r.ok) === 1,
      motivo: r.motivo == null ? null : String(r.motivo),
      haSegundos: Math.max(0, Number(r.haSegundos ?? 0)),
      durouS: r.durouS == null ? null : Math.max(0, Number(r.durouS)),
    })),
    carimbosHaSegundos: s == null ? null : Number(s),
  };
}

/** Quantas rotinas estão vermelhas — o selo das Configs, só do administrador. Nunca atira. */
export async function contarRotinasVermelhas(): Promise<number> {
  try {
    const { estadoDasRotinas, contarVermelhas } = await import("./rotinas");
    const { ultimas, carimbosHaSegundos } = await ultimaPassagemDeCadaRotina();
    const rotinas = contarVermelhas(estadoDasRotinas(ultimas, carimbosHaSegundos));
    // d1 (23-11-2026): o volume da base acima dos 85 % também acende o selo.
    const { medirOEspaco } = await import("./espaco-da-base-na-base");
    const espaco = await medirOEspaco().catch(() => null);
    // d33 (01-12-2026): a ponte do WhatsApp calada (5 min, 8h–23h de Lisboa) também.
    const { pontePesaNoSelo } = await import("./ponte-calada-na-base");
    return rotinas + (espaco?.alarme ? 1 : 0) + (await pontePesaNoSelo());
  } catch {
    return 0;
  }
}
