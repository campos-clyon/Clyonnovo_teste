/**
 * AS CONVERSAS QUE FECHAM SOZINHAS, NA BASE — d225 (05-12-2026). A regra é
 * `fecho-sozinho-das-conversas.ts`; aqui lê-se a Mesa das conversas (a mesma
 * do painel) e fecha-se como o «Fechar» (`arquivarConversaWhatsApp`, por
 * «vitoria», com o motivo). Corre na rotina das conversas (`/api/cron/ler-conversas`,
 * de 15 em 15 min). Nunca escreve ao cliente.
 */

import { motivoParaFecharSozinha } from "./fecho-sozinho-das-conversas";

/** No máximo isto por passagem (a primeira apanha o atraso; as outras são poucas). */
export const FECHOS_POR_PASSAGEM = 150;

export type ResultadoDoFechoSozinho = { fechadas: number; porMotivo: Record<string, number> };

/** O motivo sem o número do pedido — para contar por tipo. */
const tipoDoMotivo = (m: string) => m.replace(/#\d+/g, "#").replace(/há \d+ dias/, "há N dias");

/** Os pedidos (destes) com uma negociação contratada — o estado do pedido não o diz sempre. Na dúvida, nenhum. */
async function pedidosComParceiroContratado(ids: number[]): Promise<Set<number>> {
  const limpos = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 500);
  if (limpos.length === 0) return new Set();
  try {
    const { getPool } = await import("./db");
    const { NEGOCIACOES_CONTRATADAS_SQL } = await import("./arrumar-o-whatsapp");
    const pool = await getPool();
    if (!pool) return new Set();
    const [rows] = (await pool.execute(
      `SELECT DISTINCT pedidoId FROM negociacoes WHERE estado IN ${NEGOCIACOES_CONTRATADAS_SQL}
        AND pedidoId IN (${limpos.map(() => "?").join(",")})`,
      limpos,
    )) as [Array<{ pedidoId: number | string }>, unknown];
    return new Set(rows.map((r) => Number(r.pedidoId)));
  } catch (e) {
    console.error("[fecho-sozinho] não li os contratados:", e instanceof Error ? e.message : e);
    return new Set();
  }
}

export async function fecharSozinhasAsConversasParadas(opcoes: { aSerio: boolean } = { aSerio: true }): Promise<ResultadoDoFechoSozinho> {
  const { mesaDasConversasWhatsApp } = await import("./mesa-das-conversas-na-base");
  const db = await import("./db");
  const linhas = await mesaDasConversasWhatsApp();
  const contratados = await pedidosComParceiroContratado(
    linhas.flatMap((l) => (l.estado === "com_pedido" && l.pedido ? [l.pedido.id] : [])),
  );
  const porMotivo: Record<string, number> = {};
  let fechadas = 0;
  for (const l of linhas) {
    if (fechadas >= FECHOS_POR_PASSAGEM) break;
    const motivo = motivoParaFecharSozinha({ ...l, contratado: l.pedido ? contratados.has(l.pedido.id) : false });
    if (!motivo) continue;
    if (opcoes.aSerio) {
      const ok = await db
        .arquivarConversaWhatsApp(l.telefone, true, { motivo, porQuem: "vitoria" })
        .then(() => true)
        .catch((e) => {
          console.error("[fecho-sozinho] não fechei uma conversa:", e instanceof Error ? e.message : e);
          return false;
        });
      if (!ok) continue;
    }
    fechadas += 1;
    const tipo = tipoDoMotivo(motivo);
    porMotivo[tipo] = (porMotivo[tipo] ?? 0) + 1;
  }
  return { fechadas, porMotivo };
}
