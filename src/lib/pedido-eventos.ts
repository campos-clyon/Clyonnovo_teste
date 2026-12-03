/**
 * O DIÁRIO DE EVENTOS DO PEDIDO — d197-F1, 03-12-2026.
 *
 * Uma linha por acontecimento do caminho do pedido (adjudicado, cancelado,
 * arquivado, apagado, avaliado…), com a versão (a 1.ª, a 2.ª vez que o
 * mesmo evento acontece ao mesmo pedido), quando, e quem o fez (sistema,
 * vitória, equipa, cliente, parceiro). Escreve-se nas portas da base — como o
 * `fimDoPedido` (d94) — e serve:
 *  - ao carteiro, para a chave `pedido:evento:versão` (o mesmo evento outra
 *    vez é outra versão, e pode voltar a avisar; o mesmo evento repetido pela
 *    rotina é a mesma versão, e não);
 *  - ao «Caminho do pedido», para saber quem fez cada passo.
 *
 * Migração idempotente (CREATE TABLE IF NOT EXISTS), como as outras. Nunca
 * lança para quem chama: o diário nunca desfaz o que a porta fez.
 */
import type { Pool } from "mysql2/promise";
import { getPool } from "./db";

export const EVENTOS_DO_PEDIDO = [
  "adjudicado",
  "cancelado",
  "arquivado",
  "apagado",
  "avaliado",
  "pago",
  "feito",
  "dia_marcado",
] as const;
export type EventoDoPedido = (typeof EVENTOS_DO_PEDIDO)[number];
export type QuemFezOEvento = "sistema" | "vitoria" | "equipa" | "cliente" | "parceiro";

export const SQL_DA_TABELA_DOS_EVENTOS = `CREATE TABLE IF NOT EXISTS pedidoEventos (
    id        INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    pedidoId  INT NOT NULL,
    evento    VARCHAR(40) NOT NULL,
    versao    INT UNSIGNED NOT NULL DEFAULT 1,
    em        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    porQuem   VARCHAR(16) NULL DEFAULT NULL,
    UNIQUE KEY uq_pedido_evento_versao (pedidoId, evento, versao),
    KEY idx_eventos_em (em)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let pronta = false;
async function tabela(pool?: Pool | null): Promise<Pool | null> {
  const p = pool ?? (await getPool());
  if (!p) return null;
  if (!pronta) {
    await p.execute(SQL_DA_TABELA_DOS_EVENTOS);
    pronta = true;
  }
  return p;
}

export function eEventoDoPedido(v: unknown): v is EventoDoPedido {
  return typeof v === "string" && (EVENTOS_DO_PEDIDO as readonly string[]).includes(v);
}

/**
 * Regista o evento e devolve a versão (1 na primeira vez). `mesmaVersao`
 * não abre uma versão nova se a última for de há menos de `segundos` (uma
 * porta chamada duas vezes seguidas pelo mesmo gesto). Nunca lança: 0 se falhar.
 */
export async function registarEventoDoPedido(
  pedidoId: number,
  evento: EventoDoPedido,
  porQuem: QuemFezOEvento,
  opcoes: { pool?: Pool | null; mesmaVersaoSe?: number } = {},
): Promise<number> {
  try {
    if (!Number.isInteger(pedidoId) || pedidoId <= 0) return 0;
    const pool = await tabela(opcoes.pool);
    if (!pool) return 0;
    const segundos = opcoes.mesmaVersaoSe ?? 60;
    const [ult] = (await pool.execute(
      `SELECT versao, TIMESTAMPDIFF(SECOND, em, CURRENT_TIMESTAMP) AS ha FROM pedidoEventos
        WHERE pedidoId = ? AND evento = ? ORDER BY versao DESC LIMIT 1`,
      [pedidoId, evento],
    )) as [Array<{ versao: number; ha: number }>, unknown];
    const ultima = ult[0];
    if (ultima && Number(ultima.ha) < segundos) return Number(ultima.versao);
    const versao = (ultima ? Number(ultima.versao) : 0) + 1;
    await pool.execute("INSERT IGNORE INTO pedidoEventos (pedidoId, evento, versao, porQuem) VALUES (?, ?, ?, ?)", [
      pedidoId,
      evento,
      versao,
      porQuem,
    ]);
    return versao;
  } catch (e) {
    console.error("[pedidoEventos]", evento, e instanceof Error ? e.message : e);
    return 0;
  }
}

/** A última versão de um evento (0 se nunca aconteceu). Nunca lança. */
export async function versaoDoEvento(pedidoId: number, evento: EventoDoPedido): Promise<number> {
  try {
    const pool = await tabela();
    if (!pool) return 0;
    const [r] = (await pool.execute("SELECT MAX(versao) AS v FROM pedidoEventos WHERE pedidoId = ? AND evento = ?", [pedidoId, evento])) as [
      Array<{ v: number | null }>,
      unknown,
    ];
    return Number(r[0]?.v ?? 0);
  } catch {
    return 0;
  }
}
