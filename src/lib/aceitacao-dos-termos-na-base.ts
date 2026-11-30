import { getPool, toMySQLDateTime } from "./db";
import { VERSAO_DOS_TERMOS, type OrigemDaAceitacao } from "./aceitacao-dos-termos";
import { aceitouTermosDoModeloDe15_11, VERSAO_DOS_TERMOS_DO_MODELO_DE_15_11 } from "./novo-modelo";

/**
 * A TABELA DAS ACEITAÇÕES DOS TERMOS — d20 (13-11-2026). Ver `aceitacao-dos-termos.ts`.
 *
 * Aditiva: uma tabela nova, que nasce sozinha na primeira escrita ou leitura, e
 * não mexe em mais nenhuma. Uma linha por profissional e por versão (índice
 * único): aceitar duas vezes a mesma versão guarda só a primeira — é essa a
 * prova do que foi acordado, e não se reescreve. `em` grava-se em UTC (a base é
 * lida em UTC); mostra-se em hora de Lisboa.
 */

let tabelaPronta = false;

export async function garantirTabelaDasAceitacoes(): Promise<void> {
  if (tabelaPronta) return;
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS aceitacoesDosTermos (
      id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      providerId  INT UNSIGNED NOT NULL,
      versao      VARCHAR(20) NOT NULL,
      em          DATETIME NOT NULL,
      origem      VARCHAR(20) NOT NULL,
      UNIQUE KEY uq_profissional_versao (providerId, versao),
      KEY idx_versao (versao)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  tabelaPronta = true;
}

export type AceitacaoDosTermos = { versao: string; em: Date; origem: string };

/** A aceitação desta versão (por omissão, a em vigor) por este profissional, ou `null`. */
export async function aceitacaoDoProfissional(
  providerId: number,
  versao: string = VERSAO_DOS_TERMOS,
): Promise<AceitacaoDosTermos | null> {
  await garantirTabelaDasAceitacoes();
  const pool = await getPool();
  if (!pool) return null;
  const [linhas] = (await pool.execute(
    "SELECT versao, em, origem FROM aceitacoesDosTermos WHERE providerId = ? AND versao = ? LIMIT 1",
    [providerId, versao],
  )) as unknown as [Array<Record<string, unknown>>];
  const l = linhas[0];
  if (!l) return null;
  const em = l.em instanceof Date ? l.em : new Date(String(l.em).replace(" ", "T") + "Z");
  return { versao: String(l.versao), em, origem: String(l.origem) };
}

/**
 * d6 (23-11-2026): aceitou a versão em vigor dos Termos? Dela depende a data a
 * partir da qual o regime de IVA em falta impede. Se a leitura falhar, `false`:
 * nunca se bloqueia por engano.
 */
export async function aceitouOsTermosAtuais(providerId: number): Promise<boolean> {
  /*
   * d163 (30-11-2026): a versão de 30-11 dos Termos (a fatura única) não mexe no
   * prazo do regime de IVA — quem aceitou a de 15-11 OU uma posterior conta como
   * tendo aceitado (`aceitouTermosDoModeloDe15_11`). Pedir a versão nova aqui
   * soltava, sem querer, o bloqueio de 01-12 a todos os que aceitaram a de 15-11.
   */
  try {
    await garantirTabelaDasAceitacoes();
    const pool = await getPool();
    if (!pool) return false;
    const [linhas] = (await pool.execute(
      "SELECT versao FROM aceitacoesDosTermos WHERE providerId = ? AND versao >= ?",
      [providerId, VERSAO_DOS_TERMOS_DO_MODELO_DE_15_11],
    )) as unknown as [Array<Record<string, unknown>>];
    return linhas.some((l) => aceitouTermosDoModeloDe15_11(String(l.versao)));
  } catch {
    return false;
  }
}

/**
 * Grava a aceitação. `INSERT IGNORE` sobre o índice único: a segunda vez não muda
 * a primeira. Devolve a aceitação que fica guardada.
 */
export async function gravarAceitacao(
  providerId: number,
  origem: OrigemDaAceitacao,
  agora: Date = new Date(),
  versao: string = VERSAO_DOS_TERMOS,
): Promise<AceitacaoDosTermos | null> {
  await garantirTabelaDasAceitacoes();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    "INSERT IGNORE INTO aceitacoesDosTermos (providerId, versao, em, origem) VALUES (?, ?, ?, ?)",
    [providerId, versao, toMySQLDateTime(agora), origem],
  );
  return aceitacaoDoProfissional(providerId, versao);
}
