import { appendOrderHistory, getPool, mensagensDoNumeroWhatsApp, profissionalDoTelefone } from "./db";
import { origemDaConversa } from "./codigo-de-origem";
import {
  canalDaResposta,
  devePerguntarComoNosEncontrou,
  eSoARespostaDaOrigem,
  jaPerguntouNoFio,
  linhaDoHistoricoDaOrigem,
  OBRIGADA_POR_NOS_DIZER,
  origemConhecidaNoPedido,
  palavrasDaOrigem,
  pedidoDaPerguntaNoFio,
  type CanalDito,
  type OrigemDita,
} from "./como-nos-encontrou";

/*
 * «COMO NOS ENCONTROU?» NA BASE — d233 (06-12-2026). As regras estão em
 * `como-nos-encontrou.ts`; aqui lê-se a conversa e os pedidos do número, e
 * grava-se a resposta no pedido (`origemDita` no rawOrderJson), só se ele
 * ainda não tiver origem conhecida.
 */

const noves = (telefone: string) => telefone.replace(/\D/g, "").slice(-9);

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

/**
 * Pergunta-se a este número, no registo do pedido `pedidoId`? Na dúvida (a
 * base não responde), não: uma pergunta a mais a quem já respondeu é pior do
 * que uma origem por saber.
 */
export async function perguntarComoNosEncontrou(telefone: string, pedidoId: number): Promise<boolean> {
  try {
    const n = noves(telefone);
    if (n.length !== 9) return false;
    const pool = await getPool();
    if (!pool) return false;
    const fio = await mensagensDoNumeroWhatsApp(telefone, 300);
    const [rows] = (await pool.execute(
      `SELECT id, rawOrderJson FROM simulatorOrders
        WHERE RIGHT(REGEXP_REPLACE(COALESCE(contactPhone, ''), '[^0-9]', ''), 9) = ?
          AND id <> ?
        ORDER BY id DESC
        LIMIT 50`,
      [n, pedidoId],
    )) as [Array<{ id: number; rawOrderJson: unknown }>, unknown];
    const anteriores = rows.map((r) => {
      const raw = lerJson(r.rawOrderJson);
      return { origemConhecida: origemConhecidaNoPedido(raw), perguntada: raw?.origemPerguntada != null };
    });
    const parceiro = await profissionalDoTelefone(telefone);
    return devePerguntarComoNosEncontrou({
      codigoDaConversa: origemDaConversa(fio),
      eParceiro: parceiro != null,
      pedidosAnteriores: anteriores,
      jaPerguntadaNoFio: jaPerguntouNoFio(fio),
    });
  } catch (e) {
    console.error("[whatsapp/origem] não se soube se se pergunta:", e instanceof Error ? e.message : e);
    return false;
  }
}

/** Marca no pedido que a pergunta saiu — para não se repetir num pedido seguinte. */
export async function marcarAPerguntaDaOrigem(pedidoId: number, agora: Date): Promise<void> {
  const pool = await getPool();
  if (!pool) return;
  await pool
    .execute(
      `UPDATE simulatorOrders
          SET rawOrderJson = JSON_SET(rawOrderJson, '$.origemPerguntada', ?)
        WHERE id = ? AND JSON_VALID(rawOrderJson)`,
      [agora.toISOString(), pedidoId],
    )
    .catch((e) => console.error("[whatsapp/origem] a marca da pergunta não ficou:", e instanceof Error ? e.message : e));
}

/**
 * GRAVA A ORIGEM DITA — só se o pedido não tiver código, visita nem origem
 * dita (nunca sobrescreve). Devolve se gravou.
 */
export async function gravarAOrigemDita(pedidoId: number, canal: CanalDito, texto: string, agora: Date): Promise<boolean> {
  const pool = await getPool();
  if (!pool) return false;
  const origem: OrigemDita = { canal, palavras: palavrasDaOrigem(texto), em: agora.toISOString() };
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders
        SET rawOrderJson = JSON_SET(rawOrderJson, '$.origemDita', CAST(? AS JSON))
      WHERE id = ?
        AND JSON_VALID(rawOrderJson)
        AND JSON_EXTRACT(rawOrderJson, '$.codigoDeOrigem') IS NULL
        AND JSON_EXTRACT(rawOrderJson, '$.origemDaVisita') IS NULL
        AND JSON_EXTRACT(rawOrderJson, '$.origemDita') IS NULL`,
    [JSON.stringify(origem), pedidoId],
  )) as [{ affectedRows?: number }, unknown];
  const gravou = Number(r?.affectedRows ?? 0) > 0;
  if (gravou) {
    await appendOrderHistory(pedidoId, { type: "note", by: null, message: linhaDoHistoricoDaOrigem(canal) }).catch(() => {});
  }
  return gravou;
}

/**
 * A RESPOSTA À PERGUNTA. Uma das últimas mensagens que saíram para este número
 * levou a pergunta (e o número do pedido — `pedidoDaPerguntaNoFio`), e esta
 * lê-se como uma origem: grava-se.
 * Devolve o obrigado a dizer quando a mensagem era SÓ isso; null quando não
 * era a resposta (ou trazia mais coisas — então segue o caminho de sempre).
 * Não se insiste: uma resposta que não se lê fica por ler.
 */
export async function lerARespostaComoNosEncontrou(
  telefone: string,
  texto: string,
  agora: Date = new Date(),
): Promise<{ agradecer: string | null } | null> {
  const canal = canalDaResposta(texto);
  if (!canal) return null;
  // O fio já tem esta mensagem (a ponte grava-a antes de chegar aqui): conta como uma das dele.
  const pedidoId = pedidoDaPerguntaNoFio(await mensagensDoNumeroWhatsApp(telefone, 12).catch(() => []));
  if (pedidoId == null) return null;
  // Gravada, ou o pedido já tinha origem (não se sobrescreve): a resposta era esta na mesma.
  await gravarAOrigemDita(pedidoId, canal, texto, agora).catch((e) => {
    console.error("[whatsapp/origem] a origem dita não ficou gravada:", e instanceof Error ? e.message : e);
    return false;
  });
  return { agradecer: eSoARespostaDaOrigem(texto) ? OBRIGADA_POR_NOS_DIZER : null };
}
