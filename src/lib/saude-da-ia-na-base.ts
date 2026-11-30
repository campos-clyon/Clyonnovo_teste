/**
 * A ESCRITA DO TERMÓMETRO DA IA — ver `saude-da-ia.ts`. 27-10-2026 (d7).
 *
 * Uma tabela nova e aditiva, `saudeDaIa`, uma linha por uso. NUNCA ATIRA: um
 * termómetro avariado não pode calar o tradutor nem a Vitória.
 *
 * 30-11-2026 (d166): a linha guarda também quando começou a série de falhas
 * (`primeiraFalhaEm`, para o alarme das 24 h) e, à parte, as respostas
 * travadas pela guarda hoje (`travada*`), que não são falhas.
 */
import { getPool } from "./db";
import { diaEmLisboa } from "./hora-de-lisboa";
import { eUsoDaIa, USOS_DA_IA, type FalhaDaIa, type UsoDaIa } from "./saude-da-ia";

let tabelaPronta = false;

async function garantirTabela(): Promise<boolean> {
  const pool = await getPool();
  if (!pool) return false;
  if (tabelaPronta) return true;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS saudeDaIa (
      uso           VARCHAR(30) NOT NULL PRIMARY KEY,
      falhouEm      DATETIME NULL,
      motivo        VARCHAR(400) NULL,
      falhasDesdeOk INT UNSIGNED NOT NULL DEFAULT 0,
      okEm          DATETIME NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  /*
   * O ALARME SÓ TOCA QUANDO É AVARIA — 30-11-2026 (d166). Colunas aditivas:
   * quando começou a série de falhas, e as respostas travadas do dia.
   */
  for (const sql of [
    "ALTER TABLE saudeDaIa ADD COLUMN primeiraFalhaEm DATETIME NULL",
    "ALTER TABLE saudeDaIa ADD COLUMN travadaEm DATETIME NULL",
    "ALTER TABLE saudeDaIa ADD COLUMN travadaMotivo VARCHAR(400) NULL",
    "ALTER TABLE saudeDaIa ADD COLUMN travadasDia CHAR(10) NULL",
    "ALTER TABLE saudeDaIa ADD COLUMN travadasNoDia INT UNSIGNED NOT NULL DEFAULT 0",
    "ALTER TABLE saudeDaIa ADD COLUMN inventadasNoDia INT UNSIGNED NOT NULL DEFAULT 0",
  ]) {
    try {
      await pool.execute(sql);
    } catch {
      /* a coluna já existe */
    }
  }
  await passarAsTravadasAntigas(pool);
  tabelaPronta = true;
  return true;
}

/**
 * ANTES DE 30-11-2026 uma resposta travada contava como falha. Uma linha com
 * UMA só falha, que foi uma resposta fora das regras e sem série registada,
 * passa a travada (no dia de Lisboa em que aconteceu). Com mais de uma não se
 * mexe: não se sabe se as outras foram avarias.
 */
async function passarAsTravadasAntigas(pool: NonNullable<Awaited<ReturnType<typeof getPool>>>): Promise<void> {
  try {
    const [rows] = (await pool.execute(
      `SELECT uso, TIMESTAMPDIFF(SECOND, falhouEm, NOW()) AS haSegundos
         FROM saudeDaIa
        WHERE falhasDesdeOk = 1 AND primeiraFalhaEm IS NULL AND travadaEm IS NULL
          AND falhouEm IS NOT NULL AND motivo LIKE '%respondeu fora das regras%'`,
    )) as [Array<{ uso: string; haSegundos: number | string | null }>, unknown];
    for (const r of rows) {
      const dia = diaEmLisboa(new Date(Date.now() - Math.max(0, Number(r.haSegundos ?? 0)) * 1000));
      // A ordem conta: o MySQL lê cada coluna já com o valor novo das anteriores.
      await pool.execute(
        `UPDATE saudeDaIa
            SET travadaEm = falhouEm, travadaMotivo = motivo,
                inventadasNoDia = IF(motivo LIKE '%inventou%', 1, 0),
                travadasDia = ?, travadasNoDia = 1,
                falhouEm = NULL, motivo = NULL, falhasDesdeOk = 0
          WHERE uso = ? AND falhasDesdeOk = 1 AND primeiraFalhaEm IS NULL AND travadaEm IS NULL`,
        [dia, r.uso],
      );
    }
  } catch {
    /* fica como estava: no pior caso, uma linha discreta de falha */
  }
}

/**
 * Quando cada uso correu bem pela última vez NESTE processo — para não
 * escrever na base a cada tradução que corre bem. Uma falha apaga a memória,
 * e a primeira que corra bem a seguir limpa a linha.
 */
const okNesteProcesso = new Map<UsoDaIa, number>();
const MS_ENTRE_OKS = 10 * 60 * 1000;

/**
 * Anota a última passagem de um uso: `motivo = null` correu bem; um texto
 * falhou (e soma `quantas` às falhas desde a última que correu bem).
 */
export async function anotarSaudeDaIa(uso: UsoDaIa, motivo: string | null, quantas = 1): Promise<void> {
  try {
    if (!eUsoDaIa(uso)) return;
    if (motivo == null) {
      const ultimo = okNesteProcesso.get(uso);
      if (ultimo != null && Date.now() - ultimo < MS_ENTRE_OKS) return;
    } else {
      okNesteProcesso.delete(uso);
    }
    if (!(await garantirTabela())) return;
    const pool = await getPool();
    if (!pool) return;
    if (motivo == null) {
      await pool.execute(
        `INSERT INTO saudeDaIa (uso, okEm) VALUES (?, NOW())
         ON DUPLICATE KEY UPDATE okEm = NOW(), falhouEm = NULL, motivo = NULL, falhasDesdeOk = 0, primeiraFalhaEm = NULL`,
        [uso],
      );
      okNesteProcesso.set(uso, Date.now());
      return;
    }
    const n = Math.max(1, Math.floor(quantas));
    // A série começa na primeira falha depois da última boa (antes de somar).
    await pool.execute(
      `INSERT INTO saudeDaIa (uso, falhouEm, motivo, falhasDesdeOk, primeiraFalhaEm) VALUES (?, NOW(), ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
         primeiraFalhaEm = IF(falhasDesdeOk = 0 OR primeiraFalhaEm IS NULL, NOW(), primeiraFalhaEm),
         falhouEm = NOW(), motivo = VALUES(motivo),
         falhasDesdeOk = falhasDesdeOk + VALUES(falhasDesdeOk)`,
      [uso, motivo.replace(/\s+/g, " ").slice(0, 400), n],
    );
  } catch {
    /* um termómetro não trava o doente */
  }
}

/**
 * UMA RESPOSTA TRAVADA PELA GUARDA — 30-11-2026 (d166). O modelo respondeu,
 * mas fora das regras (inventou, falou de preços…), e ficou o caminho das
 * regras. Não é uma falha: não soma à série nem a limpa. Conta-se por dia de
 * Lisboa, para a linha discreta do painel.
 */
export async function anotarRespostaTravada(uso: UsoDaIa, motivo: string): Promise<void> {
  try {
    if (!eUsoDaIa(uso)) return;
    if (!(await garantirTabela())) return;
    const pool = await getPool();
    if (!pool) return;
    const dia = diaEmLisboa(new Date());
    const inventou = /\binventou\b/.test(motivo) ? 1 : 0;
    // A ordem conta: `travadasDia` muda por último, depois de comparado.
    await pool.execute(
      `INSERT INTO saudeDaIa (uso, travadaEm, travadaMotivo, travadasDia, travadasNoDia, inventadasNoDia)
       VALUES (?, NOW(), ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         travadasNoDia = IF(travadasDia <=> VALUES(travadasDia), travadasNoDia + 1, 1),
         inventadasNoDia = IF(travadasDia <=> VALUES(travadasDia), inventadasNoDia + VALUES(inventadasNoDia), VALUES(inventadasNoDia)),
         travadaEm = NOW(), travadaMotivo = VALUES(travadaMotivo), travadasDia = VALUES(travadasDia)`,
      [uso, motivo.replace(/\s+/g, " ").slice(0, 400), dia, inventou],
    );
  } catch {
    /* um termómetro não trava o doente */
  }
}

/**
 * Os usos em baixo (ou com respostas travadas hoje), para o painel do
 * WhatsApp. A idade conta-se na base, com o relógio da base dos dois lados
 * (como `quandoAPonteVeio`). Quem decide se é alarme é `eAlarmeDaIa`.
 */
export async function falhasDaIa(): Promise<FalhaDaIa[]> {
  try {
    if (!(await garantirTabela())) return [];
    const pool = await getPool();
    if (!pool) return [];
    const hoje = diaEmLisboa(new Date());
    const [rows] = (await pool.execute(
      `SELECT uso, motivo, falhasDesdeOk,
              TIMESTAMPDIFF(SECOND, falhouEm, NOW()) AS haSegundos,
              TIMESTAMPDIFF(SECOND, COALESCE(primeiraFalhaEm, falhouEm), falhouEm) AS serieSegundos,
              travadaMotivo, travadasDia, travadasNoDia, inventadasNoDia,
              TIMESTAMPDIFF(SECOND, travadaEm, NOW()) AS travadaHaSegundos
         FROM saudeDaIa WHERE falhouEm IS NOT NULL OR travadasDia = ?`,
      [hoje],
    )) as [
      Array<{
        uso: string;
        motivo: string | null;
        falhasDesdeOk: number;
        haSegundos: number | string | null;
        serieSegundos: number | string | null;
        travadaMotivo: string | null;
        travadasDia: string | null;
        travadasNoDia: number | string | null;
        inventadasNoDia: number | string | null;
        travadaHaSegundos: number | string | null;
      }>,
      unknown,
    ];
    const agora = Date.now();
    const instante = (s: number | string | null) => new Date(agora - Math.max(0, Number(s ?? 0)) * 1000).toISOString();
    return rows
      .filter((r) => eUsoDaIa(r.uso))
      .map((r) => {
        const temFalha = r.haSegundos != null;
        const travadasHoje = r.travadasDia === hoje ? Number(r.travadasNoDia ?? 0) : 0;
        return {
          uso: r.uso as UsoDaIa,
          motivo: temFalha ? (r.motivo ?? "sem motivo registado") : "",
          falhas: temFalha ? Number(r.falhasDesdeOk ?? 0) : 0,
          quando: temFalha ? instante(r.haSegundos) : "",
          horasEmFalha: temFalha ? Math.max(0, Number(r.serieSegundos ?? 0)) / 3600 : 0,
          travadas:
            travadasHoje > 0
              ? {
                  hoje: travadasHoje,
                  inventadas: Number(r.inventadasNoDia ?? 0),
                  motivo: r.travadaMotivo ?? "sem motivo registado",
                  quando: instante(r.travadaHaSegundos),
                }
              : null,
        };
      })
      .sort((a, b) => USOS_DA_IA.indexOf(a.uso) - USOS_DA_IA.indexOf(b.uso));
  } catch {
    return [];
  }
}
