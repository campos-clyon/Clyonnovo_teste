/**
 * O VIGIA DO REGISTO NA BASE — d210 (04-12-2026). Ver `vigia-do-registo.ts`.
 *
 * Lê os pedidos que a Vitória registou (rawOrderJson.registadoPor) nas
 * últimas 2 horas, se saiu mensagem para aquele número depois de o pedido
 * nascer, e se o envio automático aos parceiros começou. O que ficou a meio
 * passa à equipa na Mesa (`interromperNumeroWhatsApp`), com a marca no
 * histórico do pedido para não passar outra vez. Não escreve ao cliente.
 */

import { MARCA_DO_VIGIA, MINUTOS_DE_VIGIA, VIGIA_DESDE, motivoDoVigia } from "./vigia-do-registo";

export async function correrOVigiaDoRegisto(): Promise<{ linhas: string[] }> {
  const { getPool, appendOrderHistory, interromperNumeroWhatsApp } = await import("./db");
  const pool = await getPool();
  if (!pool) return { linhas: [] };
  const [rows] = (await pool.execute(
    `SELECT o.id AS pedidoId,
            o.contactPhone AS telefone,
            TIMESTAMPDIFF(SECOND, o.createdAt, UTC_TIMESTAMP()) / 60 AS minutos,
            EXISTS (
              SELECT 1 FROM whatsappMensagens m
               WHERE m.direccao = 'out'
                 AND RIGHT(m.telefone, 9) = RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9)
                 AND m.criadoEm >= o.createdAt
            ) AS saiuMensagem,
            EXISTS (SELECT 1 FROM envioAutomaticoAosParceiros e WHERE e.pedidoId = o.id) AS temEnvio,
            (COALESCE(o.historyJson, '') LIKE ?) AS jaVigiado
       FROM simulatorOrders o
      WHERE o.createdAt >= UTC_TIMESTAMP() - INTERVAL ${MINUTOS_DE_VIGIA} MINUTE
        AND o.createdAt >= ?
        AND JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.registadoPor')) = 'assistente do WhatsApp'
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'concluido', 'arquivado', 'rejeitado'))
      ORDER BY o.id DESC
      LIMIT 30`,
    [`%${MARCA_DO_VIGIA}%`, VIGIA_DESDE],
  )) as [Array<Record<string, unknown>>, unknown];
  const linhas: string[] = [];
  for (const r of rows) {
    const pedidoId = Number(r.pedidoId);
    const motivo = motivoDoVigia({
      pedidoId,
      minutos: Number(r.minutos),
      saiuMensagem: Number(r.saiuMensagem) === 1,
      temEnvio: Number(r.temEnvio) === 1,
      jaVigiado: Number(r.jaVigiado) === 1,
    });
    if (!motivo) continue;
    const telefone = String(r.telefone ?? "");
    try {
      // A marca primeiro: se a passagem falhar, a equipa vê-o no histórico e o vigia não insiste.
      await appendOrderHistory(pedidoId, { type: "created", by: null, message: `${MARCA_DO_VIGIA}: ${motivo}.` });
      await interromperNumeroWhatsApp(telefone, motivo, "vitoria", "registo_falhou");
      linhas.push(`#${pedidoId}: passou à equipa (sem a mensagem do registo)`);
    } catch (e) {
      console.error("[vigia do registo]", pedidoId, e instanceof Error ? e.message : e);
      linhas.push(`#${pedidoId}: não passou à equipa (${e instanceof Error ? e.message.slice(0, 80) : "falhou"})`);
    }
  }
  return { linhas };
}
