/**
 * AS PROPOSTAS CHEGARAM AO CLIENTE? — NA BASE. d225 (05-12-2026). A regra é
 * `entrega-das-propostas.ts`; aqui lê-se a fila da ponte (`whatsappFila`) dos
 * últimos dias. Nunca lança: sem a fila, «não se sabe» (o lado de sempre).
 */

import { garantirAFilaDoWhatsApp, getPool } from "./db";
import {
  entregaDasPropostas,
  oQueJuntar,
  PORQUE_JUNTADA,
  type EntregaDasPropostas,
  type LinhaDaFilaDasPropostas,
} from "./entrega-das-propostas";

/** Quantos dias de fila se olham — a validade e o seguimento correm em 4. */
const DIAS_DA_FILA = 7;

type Linha = {
  id: number | string;
  texto: string;
  saiu: number | string;
  descartada: number | string;
  descartadaPorque: string | null;
  atrasada: number | string;
  haMinutos: number | string;
  porEmail?: number | string | null;
};

async function lerAFila(filtro: { pedidoId?: number } = {}): Promise<LinhaDaFilaDasPropostas[]> {
  await garantirAFilaDoWhatsApp().catch(() => {});
  const pool = await getPool();
  if (!pool) return [];
  const so = filtro.pedidoId != null ? " AND texto LIKE ?" : " AND texto LIKE '%#%'";
  const [rows] = (await pool.execute(
    `SELECT id, texto, (enviadoEm IS NOT NULL) AS saiu, (descartadaEm IS NOT NULL) AS descartada, descartadaPorque,
            (atrasadaEm IS NOT NULL) AS atrasada, (porEmailEm IS NOT NULL) AS porEmail, TIMESTAMPDIFF(MINUTE, criadoEm, NOW()) AS haMinutos
       FROM whatsappFila
      WHERE criadoEm >= NOW() - INTERVAL ${DIAS_DA_FILA} DAY
        AND editarWaId IS NULL AND imagemUrl IS NULL${so}
      ORDER BY id DESC
      LIMIT 3000`,
    filtro.pedidoId != null ? [`%#${filtro.pedidoId}%`] : [],
  )) as [Linha[], unknown];
  return rows.map((r) => ({
    id: Number(r.id),
    texto: String(r.texto ?? ""),
    saiu: Number(r.saiu) === 1,
    descartada: Number(r.descartada) === 1,
    porqueDescartada: r.descartadaPorque ?? null,
    atrasada: Number(r.atrasada) === 1,
    haMinutos: Math.max(0, Number(r.haMinutos ?? 0)),
    porEmail: Number(r.porEmail ?? 0) === 1,
  }));
}

/** Para a Mesa: os pedidos cujas propostas não chegaram ao cliente, com o porquê. */
export async function entregaDasPropostasDosPedidos(ids: readonly number[]): Promise<Map<number, EntregaDasPropostas>> {
  const out = new Map<number, EntregaDasPropostas>();
  if (ids.length === 0) return out;
  try {
    const fila = await lerAFila();
    for (const id of ids) {
      const e = entregaDasPropostas(fila, Number(id));
      if (e) out.set(Number(id), e);
    }
  } catch (e) {
    if ((e as { code?: string })?.code !== "ER_NO_SUCH_TABLE") {
      console.error("[entrega-das-propostas] não li a fila:", e instanceof Error ? e.message : e);
    }
  }
  return out;
}

/**
 * Para os lembretes (validade, seguimento): as propostas deste pedido NÃO
 * chegaram ao cliente? Só `true` quando a fila o prova; na dúvida, `false`.
 */
export async function asPropostasNaoChegaram(pedidoId: number): Promise<EntregaDasPropostas | null> {
  try {
    return entregaDasPropostas(await lerAFila({ pedidoId }), pedidoId);
  } catch {
    return null;
  }
}

/** Para o envio das propostas: as deste pedido que ainda não saíram, e se alguma chegou. */
export async function propostasPresasNaFila(pedidoId: number): Promise<{ pendentes: number[]; algumaChegou: boolean }> {
  try {
    return oQueJuntar(await lerAFila({ pedidoId }), pedidoId);
  } catch {
    return { pendentes: [], algumaChegou: true };
  }
}

/** Risca as que entraram na mensagem nova (não chegam a sair). Devolve quantas. */
export async function riscarAsJuntadas(ids: readonly number[]): Promise<number> {
  const limpos = ids.map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (limpos.length === 0) return 0;
  const pool = await getPool();
  if (!pool) return 0;
  const [r] = (await pool.execute(
    `UPDATE whatsappFila SET enviadoEm = NOW(), descartadaEm = NOW(), descartadaPor = 'vitoria', descartadaPorque = ?
      WHERE enviadoEm IS NULL AND id IN (${limpos.map(() => "?").join(",")})`,
    [PORQUE_JUNTADA, ...limpos],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0);
}
