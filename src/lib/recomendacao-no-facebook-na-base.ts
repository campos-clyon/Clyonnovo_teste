/**
 * O PEDIDO DE RECOMENDAÇÃO NO FACEBOOK, NA BASE — d230 (06-12-2026). As
 * regras estão em `recomendacao-no-facebook.ts`. Aqui:
 *
 *   · `reservarARecomendacao` — depois de a nota 4 ou 5 ficar gravada: guarda
 *     a linha do trabalho (a chave é o trabalho: um só pedido, nunca
 *     repetido). Pela resposta («a_responder») ou para a passagem do
 *     assistente («a_enviar»);
 *   · `marcarARecomendacaoEnviada` / `largarAReserva` — depois do envio;
 *   · `correrAsRecomendacoesAEspera` — na passagem do assistente: envia as que
 *     ficaram à espera, das 9h às 20h de Lisboa, sem domingo, dentro da regra
 *     de uma mensagem automática por dia.
 *
 * Sem link (`LINK_DAS_RECOMENDACOES_DO_FACEBOOK` vazio) nada toca na base.
 * Nunca lança para fora.
 */
import type { Pool } from "mysql2/promise";
import { appendOrderHistory, getPool } from "./db";
import { instanteDaBase } from "./hora-de-lisboa";
import {
  DIAS_ENTRE_PEDIDOS_AO_MESMO_CLIENTE,
  LINK_DAS_RECOMENDACOES_DO_FACEBOOK,
  NOTA_MINIMA_PARA_PEDIR,
  NOTA_RECOMENDACAO_ENVIADA,
  desisteDaEspera,
  linkValido,
  mensagemDeRecomendacaoSozinha,
  podePedirARecomendacao,
} from "./recomendacao-no-facebook";

const digitos = (t: unknown) => String(t ?? "").replace(/\D/g, "");
const QUEM = { id: 0, nome: "Vitória (assistente automática)", role: "assistente" };

export const SQL_DA_TABELA_DAS_RECOMENDACOES = `CREATE TABLE IF NOT EXISTS recomendacoesNoFacebook (
    negociacaoId INT UNSIGNED NOT NULL PRIMARY KEY,
    pedidoId     INT UNSIGNED NOT NULL,
    telefone     VARCHAR(32) NOT NULL,
    estrelas     TINYINT UNSIGNED NOT NULL,
    estado       VARCHAR(16) NOT NULL DEFAULT 'a_enviar',
    via          VARCHAR(12) NOT NULL DEFAULT 'rotina',
    enviadoEm    DATETIME NULL DEFAULT NULL,
    criadoEm     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY recomendacoes_facebook_telefone (telefone),
    KEY recomendacoes_facebook_estado (estado)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let tabelaPronta = false;
async function pronta(): Promise<Pool | null> {
  const pool = await getPool();
  if (!pool) return null;
  if (!tabelaPronta) {
    await pool.execute(SQL_DA_TABELA_DAS_RECOMENDACOES);
    tabelaPronta = true;
  }
  return pool;
}

/** O link em uso: o que vem nas opções (os testes) ou a constante. Vazio = nada sai. */
const oLink = (link?: string | null) => linkValido(link === undefined ? LINK_DAS_RECOMENDACOES_DO_FACEBOOK : link);

/** O último pedido de recomendação que SAIU a este número (qualquer trabalho, menos `excepto`). */
async function ultimoPedidoAoNumero(pool: Pool, telefone: string, excepto?: number): Promise<Date | null> {
  const { mesmoNumero } = await import("./avaliacao-pelo-whatsapp-na-base");
  const [rows] = (await pool.execute(
    `SELECT negociacaoId, telefone, enviadoEm FROM recomendacoesNoFacebook
      WHERE estado = 'enviado' AND RIGHT(telefone, 9) = ? ORDER BY enviadoEm DESC LIMIT 10`,
    [digitos(telefone).slice(-9)],
  )) as [Array<Record<string, unknown>>, unknown];
  for (const r of rows ?? []) {
    if (excepto != null && Number(r.negociacaoId) === excepto) continue;
    if (!mesmoNumero(r.telefone, telefone)) continue;
    const em = instanteDaBase(r.enviadoEm as never);
    if (em) return em;
  }
  return null;
}

export type TrabalhoAvaliado = { negociacaoId: number; pedidoId: number; telefone: string };

/**
 * RESERVA O PEDIDO DE RECOMENDAÇÃO deste trabalho, se se pode pedir.
 * `via: "resposta"` — vai já na resposta à nota (quem chama envia e marca);
 * `via: "rotina"` — fica à espera da passagem do assistente. Devolve o link
 * reservado, ou null (sem link, nota abaixo de 4, já pedido, pedido ao
 * número há menos de 90 dias, a base falhou).
 */
export async function reservarARecomendacao(
  t: TrabalhoAvaliado,
  estrelas: number,
  agora: Date,
  opcoes: { via: "resposta" | "rotina"; link?: string | null },
): Promise<string | null> {
  try {
    const link = oLink(opcoes.link);
    // Sem link, ou nota abaixo de 4: nem se toca na base.
    if (!link || !(estrelas >= NOTA_MINIMA_PARA_PEDIR)) return null;
    if (!digitos(t.telefone)) return null;
    const pool = await pronta();
    if (!pool) return null;
    const [deste] = (await pool.execute(`SELECT negociacaoId FROM recomendacoesNoFacebook WHERE negociacaoId = ? LIMIT 1`, [
      t.negociacaoId,
    ])) as [Array<Record<string, unknown>>, unknown];
    const ultimo = await ultimoPedidoAoNumero(pool, t.telefone);
    if (!podePedirARecomendacao({ link, estrelas, jaHaPedidoDesteTrabalho: (deste ?? []).length > 0, ultimoPedidoAoNumeroEm: ultimo }, agora)) {
      return null;
    }
    const [res] = (await pool.execute(
      `INSERT IGNORE INTO recomendacoesNoFacebook (negociacaoId, pedidoId, telefone, estrelas, estado, via) VALUES (?, ?, ?, ?, ?, ?)`,
      [t.negociacaoId, t.pedidoId, digitos(t.telefone).slice(0, 32), estrelas, opcoes.via === "resposta" ? "a_responder" : "a_enviar", opcoes.via],
    )) as [{ affectedRows?: number }, unknown];
    return Number(res?.affectedRows ?? 0) > 0 ? link : null;
  } catch (e) {
    console.error("[recomendacao-no-facebook] a reserva falhou:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Saiu: fica «enviado» (nunca mais se pede a este trabalho) e a nota no histórico do pedido. */
export async function marcarARecomendacaoEnviada(t: { negociacaoId: number; pedidoId: number }): Promise<void> {
  try {
    const pool = await pronta();
    if (!pool) return;
    await pool.execute(`UPDATE recomendacoesNoFacebook SET estado = 'enviado', enviadoEm = UTC_TIMESTAMP() WHERE negociacaoId = ?`, [
      t.negociacaoId,
    ]);
    await appendOrderHistory(t.pedidoId, { type: "note", by: QUEM, message: NOTA_RECOMENDACAO_ENVIADA }).catch(() => undefined);
  } catch (e) {
    console.error("[recomendacao-no-facebook] marcar enviada:", e instanceof Error ? e.message : e);
  }
}

/** Não saiu: larga-se a reserva (nada fica dito ao cliente). */
export async function largarAReserva(t: { negociacaoId: number }): Promise<void> {
  try {
    const pool = await pronta();
    await pool?.execute(`DELETE FROM recomendacoesNoFacebook WHERE negociacaoId = ? AND estado IN ('a_responder', 'a_enviar')`, [t.negociacaoId]);
  } catch {
    /* fica como está: a reserva nunca envia sozinha se for «a_responder» */
  }
}

export type ResumoDasRecomendacoes = { enviadas: number; desistidas: number; aoTodo: number | null; linhas: string[] };

/**
 * AS QUE FICARAM À ESPERA — na passagem do assistente. `podeFalar`: o mesmo
 * interruptor do pedido de avaliação. Sem link, não toca na base.
 */
export async function correrAsRecomendacoesAEspera(
  agora: Date,
  opcoes: { podeFalar: boolean; horaDeFalarAoCliente: boolean; link?: string | null; prazoMs?: number },
): Promise<ResumoDasRecomendacoes> {
  const resumo: ResumoDasRecomendacoes = { enviadas: 0, desistidas: 0, aoTodo: null, linhas: [] };
  const link = oLink(opcoes.link);
  if (!link) return resumo;
  try {
    const fim = Date.now() + (opcoes.prazoMs ?? 8_000);
    const pool = await pronta();
    if (!pool) return resumo;
    const [rows] = (await pool.execute(
      `SELECT negociacaoId, pedidoId, telefone, criadoEm FROM recomendacoesNoFacebook WHERE estado = 'a_enviar' ORDER BY criadoEm ASC LIMIT 20`,
    )) as [Array<Record<string, unknown>>, unknown];
    const desistir = async (negociacaoId: number) => {
      await pool.execute(`UPDATE recomendacoesNoFacebook SET estado = 'desistido' WHERE negociacaoId = ? AND estado = 'a_enviar'`, [negociacaoId]);
      resumo.desistidas++;
    };
    for (const r of rows ?? []) {
      if (Date.now() > fim) break;
      const t = { negociacaoId: Number(r.negociacaoId), pedidoId: Number(r.pedidoId), telefone: String(r.telefone ?? "") };
      if (desisteDaEspera(instanteDaBase(r.criadoEm as never), agora)) {
        await desistir(t.negociacaoId);
        continue;
      }
      if (!opcoes.podeFalar || !opcoes.horaDeFalarAoCliente) continue;
      const ultimo = await ultimoPedidoAoNumero(pool, t.telefone, t.negociacaoId);
      if (ultimo && agora.getTime() - ultimo.getTime() < DIAS_ENTRE_PEDIDOS_AO_MESMO_CLIENTE * 86_400_000) {
        await desistir(t.negociacaoId);
        continue;
      }
      const { eParaNaoContactar } = await import("./nao-contactar");
      if (await eParaNaoContactar(t.telefone).catch(() => true)) {
        await desistir(t.negociacaoId);
        continue;
      }
      const { jaSaiuHojeUmaMensagemAutomatica } = await import("./uma-mensagem-automatica-por-dia");
      if (await jaSaiuHojeUmaMensagemAutomatica({ telefone: t.telefone }, agora).catch(() => true)) continue;
      const { aVitoriaPodeFalarCom } = await import("./avaliacao-pelo-whatsapp-na-base");
      if (!(await aVitoriaPodeFalarCom(t.telefone))) continue;
      // Reservar o envio primeiro: duas passagens ao mesmo tempo nunca enviam duas vezes.
      const [res] = (await pool.execute(
        `UPDATE recomendacoesNoFacebook SET estado = 'enviado', enviadoEm = UTC_TIMESTAMP() WHERE negociacaoId = ? AND estado = 'a_enviar'`,
        [t.negociacaoId],
      )) as [{ affectedRows?: number }, unknown];
      if (Number(res?.affectedRows ?? 0) === 0) continue;
      const { enviarTextoWhatsApp } = await import("./whatsapp-cloud");
      const saiu = await enviarTextoWhatsApp(t.telefone, mensagemDeRecomendacaoSozinha(link)).catch(() => false);
      if (!saiu) {
        await pool.execute(`UPDATE recomendacoesNoFacebook SET estado = 'a_enviar', enviadoEm = NULL WHERE negociacaoId = ?`, [t.negociacaoId]);
        continue;
      }
      await appendOrderHistory(t.pedidoId, { type: "note", by: QUEM, message: NOTA_RECOMENDACAO_ENVIADA }).catch(() => undefined);
      resumo.enviadas++;
      resumo.linhas.push(`Pedido de recomendação no Facebook: pedido #${t.pedidoId}.`);
    }
    const [total] = (await pool.execute(`SELECT COUNT(*) AS n FROM recomendacoesNoFacebook WHERE estado = 'enviado'`)) as [
      Array<Record<string, unknown>>,
      unknown,
    ];
    resumo.aoTodo = Number(total?.[0]?.n ?? 0);
  } catch (e) {
    console.error("[recomendacao-no-facebook] a passagem falhou:", e instanceof Error ? e.message : e);
  }
  return resumo;
}
