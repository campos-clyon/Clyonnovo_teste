/**
 * O PEDIDO ARQUIVADO PELA VALIDADE, NA BASE — d207 (03-12-2026). Ver
 * `arquivado-pela-validade.ts`.
 *
 * Só os pedidos deste telefone, arquivados pela validade (o ciclo fechou) há
 * menos de `DIAS_PARA_REABRIR_O_ARQUIVADO` dias e ainda com os dados. Reabrir é
 * o caminho de sempre (`restaurarPedidoArrumado`, o mesmo do «Restaurar» da
 * equipa): o pedido volta ao estado de quem o tem e as negociações que o
 * arquivo encerrou voltam como estavam.
 */
import { getPool } from "./db";
import { DIAS_PARA_REABRIR_O_ARQUIVADO } from "./arquivado-pela-validade";
import { mesmoTelefoneEstrito } from "./validade-do-orcamento";

export type ArquivadoPelaValidade = {
  pedidoId: number;
  negociacaoId: number | null;
  eClyon: boolean;
  valorUnico: boolean;
};

/** O pedido arquivado pela validade, deste telefone, com este número — ou null. */
export async function arquivadoPelaValidadeDoTelefone(telefone: string, pedidoId: number): Promise<ArquivadoPelaValidade | null> {
  const d = telefone.replace(/\D/g, "");
  if (d.length < 9) return null;
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    `SELECT v.pedidoId, v.negociacaoId, o.valorFixoClyon, o.valorUnicoCliente, o.contactPhone
       FROM validadeDosOrcamentos v
       JOIN simulatorOrders o ON o.id = v.pedidoId
      WHERE v.pedidoId = ?
        AND v.fechadoEm IS NOT NULL AND v.fechadoEm > NOW() - INTERVAL ${DIAS_PARA_REABRIR_O_ARQUIVADO} DAY
        AND o.status = 'arquivado'
        AND o.anonimizadoEm IS NULL
        AND RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) = RIGHT(?, 9)
      LIMIT 1`,
    [pedidoId, d],
  )) as [Array<Record<string, unknown>>, unknown];
  const r = rows[0];
  if (!r || !mesmoTelefoneEstrito(String(r.contactPhone ?? ""), telefone)) return null;
  return {
    pedidoId: Number(r.pedidoId),
    negociacaoId: r.negociacaoId == null ? null : Number(r.negociacaoId),
    eClyon: r.valorFixoClyon != null,
    valorUnico: r.valorFixoClyon == null && r.valorUnicoCliente != null,
  };
}

/** Reabre pelo caminho de sempre, e deixa-o escrito no histórico do pedido. */
export async function reabrirOArquivadoPelaResposta(pedidoId: number): Promise<boolean> {
  const db = await import("./db");
  const r = await db.restaurarPedidoArrumado(pedidoId);
  if (!r.ok) return false;
  await db
    .appendOrderHistory(pedidoId, {
      type: "reaberto",
      message: "Reaberto pela Vitória: o cliente respondeu à mensagem do arquivo (validade do orçamento)",
    })
    .catch(() => undefined);
  return true;
}
