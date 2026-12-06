import { appendOrderHistory, getPool, guardarRecolhaWhatsApp, mensagensDoNumeroWhatsApp, recolhaWhatsApp } from "./db";
import { gravarAOrigemDita } from "./como-nos-encontrou-na-base";
import {
  eSoOQueValoriza,
  esperaARespostaDaIndicacao,
  lerOQueValoriza,
  linhaDoHistoricoDoQueValoriza,
  linhaDoQueValoriza,
  OBRIGADA_PELO_QUE_LHE_CONTARAM,
  oQueValoriza,
  palavrasCurtas,
  type IndicacaoDita,
  type OQueValoriza,
} from "./vender-com-cabeca";

/*
 * VENDER COM CABEÇA NA BASE — d238 (06-12-2026). As regras e os textos estão
 * em `vender-com-cabeca.ts`; aqui lê-se a conversa, grava-se o que o cliente
 * valoriza (na recolha, antes de o pedido nascer; no pedido, depois) e a
 * indicação no pedido que nasce (a origem «Recomendação», d233).
 */

const lerJson = (s: unknown): Record<string, unknown> | null => {
  if (s == null) return null;
  if (typeof s === "object") return s as Record<string, unknown>;
  try {
    const v = JSON.parse(String(s));
    return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

/** Grava o que o cliente valoriza no pedido (só se ainda lá não estiver), com a linha no histórico. */
export async function gravarOQueValorizaNoPedido(pedidoId: number, v: OQueValoriza): Promise<boolean> {
  const pool = await getPool();
  if (!pool) return false;
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders
        SET rawOrderJson = JSON_SET(rawOrderJson, '$.oQueValoriza', CAST(? AS JSON))
      WHERE id = ?
        AND JSON_VALID(rawOrderJson)
        AND JSON_EXTRACT(rawOrderJson, '$.oQueValoriza') IS NULL`,
    [JSON.stringify(v), pedidoId],
  )) as [{ affectedRows?: number }, unknown];
  const gravou = Number(r?.affectedRows ?? 0) > 0;
  if (gravou) await appendOrderHistory(pedidoId, { type: "note", by: null, message: linhaDoHistoricoDoQueValoriza(v) }).catch(() => {});
  return gravou;
}

/**
 * O PEDIDO NASCEU DE UMA CONVERSA COM INDICAÇÃO: a origem fica
 * «Recomendação» (`origemDita`, nunca por cima de um código ou de uma visita
 * — a regra da d233) e o que ele valoriza, se já o disse, vai para o pedido.
 */
export async function gravarAIndicacaoNoPedido(
  pedidoId: number,
  dados: { indicacao?: IndicacaoDita | null; oQueValoriza?: unknown },
  agora: Date = new Date(),
): Promise<void> {
  try {
    if (dados.indicacao) await gravarAOrigemDita(pedidoId, "recomendacao", dados.indicacao.palavras || "recomendação", agora);
    const v = lerOQueValoriza(dados.oQueValoriza);
    if (v) await gravarOQueValorizaNoPedido(pedidoId, v);
  } catch (e) {
    console.error("[whatsapp/indicacao] a indicação não ficou no pedido:", e instanceof Error ? e.message : e);
  }
}

/** O pedido registado nesta conversa («Pedido #N registado»), lido do fio. */
function pedidoRegistadoNoFio(fio: ReadonlyArray<{ direccao?: string; texto?: string }>): number | null {
  for (let i = fio.length - 1; i >= 0; i--) {
    const m = fio[i];
    if (m?.direccao !== "out") continue;
    const r = /pedido #(\d+) registado/i.exec(String(m.texto ?? ""));
    if (r) return Number(r[1]);
  }
  return null;
}

export type RespostaDaIndicacao = {
  /** O obrigado, quando a mensagem era só isso (senão, null: segue o caminho de sempre). */
  agradecer: string | null;
  /** O passo da recolha a meio (para retomar a pergunta), se a houver. */
  passo: string | null;
  dados: Record<string, unknown> | null;
};

/**
 * A RESPOSTA À PERGUNTA DA INDICAÇÃO. A pergunta saiu há pouco (≤ 72 h, ≤ 4
 * mensagens dele depois) e esta mensagem diz o que ele valoriza: grava-se —
 * na recolha, se o pedido ainda não nasceu; no pedido, se já nasceu. Uma
 * resposta que não se lê fica por ler (não se insiste). Devolve null quando
 * não era a resposta.
 */
export async function lerARespostaDaIndicacao(telefone: string, texto: string, agora: Date = new Date()): Promise<RespostaDaIndicacao | null> {
  const pontos = oQueValoriza(texto);
  if (pontos.length === 0) return null;
  const fio = await mensagensDoNumeroWhatsApp(telefone, 12).catch(() => []);
  if (!esperaARespostaDaIndicacao(fio)) return null;
  const v: OQueValoriza = { pontos, palavras: palavrasCurtas(texto), em: agora.toISOString() };
  const agradecer = eSoOQueValoriza(texto) ? OBRIGADA_PELO_QUE_LHE_CONTARAM : null;
  try {
    const g = await recolhaWhatsApp(telefone);
    if (g && g.pedidoId == null) {
      if (!lerOQueValoriza(g.dados.oQueValoriza)) await guardarRecolhaWhatsApp(telefone, g.passo, { ...g.dados, oQueValoriza: v });
      return { agradecer, passo: g.passo, dados: g.dados };
    }
    const pedidoId = g?.pedidoId ?? pedidoRegistadoNoFio(fio);
    if (pedidoId != null) await gravarOQueValorizaNoPedido(pedidoId, v);
  } catch (e) {
    console.error("[whatsapp/indicacao] o que o cliente valoriza não ficou gravado:", e instanceof Error ? e.message : e);
  }
  return { agradecer, passo: null, dados: null };
}

/** «Valoriza (veio por recomendação): …» de cada pedido, para a Mesa. Na dúvida, nada. */
export async function oQueValorizaDosPedidos(ids: readonly number[]): Promise<Map<number, string>> {
  const m = new Map<number, string>();
  const limpos = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (limpos.length === 0) return m;
  try {
    const pool = await getPool();
    if (!pool) return m;
    const [rows] = (await pool.execute(
      `SELECT id, JSON_EXTRACT(rawOrderJson, '$.oQueValoriza') AS v
         FROM simulatorOrders
        WHERE id IN (${limpos.map(() => "?").join(",")})
          AND JSON_VALID(rawOrderJson)
          AND JSON_EXTRACT(rawOrderJson, '$.oQueValoriza') IS NOT NULL`,
      limpos,
    )) as [Array<{ id: number; v: unknown }>, unknown];
    for (const r of rows) {
      const linha = linhaDoQueValoriza(lerOQueValoriza(lerJson(r.v) ?? r.v));
      if (linha) m.set(Number(r.id), linha);
    }
  } catch (e) {
    console.error("[mesa] o que os clientes valorizam não se leu:", e instanceof Error ? e.message : e);
  }
  return m;
}
