/**
 * AS PROPOSTAS DE CADA PEDIDO, LIDAS DA BASE — d239 (R1). Uma só leitura para
 * «O caminho dos pedidos» (Leads) e o «Caminho do pedido» do Início (d197).
 * A conta está em `tempos-das-propostas.ts`. SÓ LEITURA.
 */
import { getPool } from "./db";
import { instanteDaBase } from "./hora-de-lisboa";
import { propostasPorPedido, type PropostasDoPedido } from "./tempos-das-propostas";

type Linha = Record<string, unknown>;

/** As negociações (de todos os pedidos, ou só dos criados nos últimos `dias`) agrupadas por pedido. */
export async function propostasDosPedidosDaBase(dias?: number): Promise<Map<number, PropostasDoPedido>> {
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const filtro = dias != null && Number.isFinite(dias) ? "WHERE o.createdAt >= UTC_TIMESTAMP() - INTERVAL ? DAY" : "";
  const [rows] = (await pool.query(
    `SELECT x.pedidoId, x.propostasJson, x.estado, x.valorAcordado, x.vistoPeloClienteEm, COALESCE(p.contaDeTeste, 0) AS deTeste
       FROM negociacoes x
       JOIN simulatorOrders o ON o.id = x.pedidoId
       LEFT JOIN providers p ON p.id = x.providerId
       ${filtro}
      LIMIT 100000`,
    filtro ? [Math.floor(Number(dias))] : [],
  )) as [Linha[], unknown];
  return propostasPorPedido(
    rows.map((r) => ({
      pedidoId: r.pedidoId,
      propostasJson: r.propostasJson,
      estado: r.estado,
      valorAcordado: r.valorAcordado,
      vistoPeloClienteEm: instanteDaBase(r.vistoPeloClienteEm as Date | string | null),
      deTeste: Number(r.deTeste ?? 0) > 0,
    })),
  );
}
