/**
 * O SEGUNDO CAMINHO: O EMAIL — NA BASE. d229 (05-12-2026). A regra é
 * `email-sem-whatsapp.ts`; aqui lê-se a fila da ponte (`whatsappFila`) e o
 * pedido, monta-se o email e envia-se pelo remetente de sempre (Resend,
 * noreply@clyon.pt — o domínio com o SPF e o DKIM dos outros emails).
 *
 * UMA MENSAGEM SAI UMA VEZ. Antes de o email sair, a linha fica com
 * `porEmailEm` e `enviadoEm` (a ponte nunca a leva, e o «Enviar» das atrasadas
 * já não a solta); se o email falhar, volta ao que era. Depois de sair, fica
 * riscada «enviada por email (sem WhatsApp)» e o histórico do pedido diz
 * «Enviado por email (sem WhatsApp)».
 *
 * Nada de endereços nem telefones nos registos: só o n.º do pedido.
 */

import { Resend } from "resend";
import { horaDeFalarAoCliente } from "./assistente-interruptores";
import { pedidoEstaFechado, temParceiroContratado, vivoEUltimo, NEGOCIACOES_CONTRATADAS_SQL } from "./arrumar-o-whatsapp";
import {
  decidirOEmailAutomatico,
  HISTORICO_POR_EMAIL,
  juntarAsPropostas,
  linhaSemWhatsApp,
  montarOEmail,
  pedidoDoTexto,
  PORQUE_POR_EMAIL,
  REMETENTE_DOS_EMAILS,
  temEmail,
  tipoDaMensagemDaFila,
  type EmailMontado,
  type TipoDoEmail,
} from "./email-sem-whatsapp";
import { diaEmLisboa } from "./hora-de-lisboa";
import { legivelNoResumo } from "./email-legivel-no-resumo";
import { mascararEmail } from "./mascarar-email";

type Pool = { execute: (sql: string, p?: unknown[]) => Promise<unknown> };

/** Quanto tempo uma linha marcada pode ainda seguir sozinha por email (de sábado à noite a segunda de manhã cabe). */
const HORAS_PARA_SEGUIR = 60;
/** Quantos pedidos por passagem, no máximo. */
const PEDIDOS_POR_PASSAGEM = 10;
/** A linha da fila riscada porque o número não está no WhatsApp (d225). */
const SEM_WHATSAPP_LIKE = "%não está no WhatsApp%";

export const SQL_DA_TABELA_DOS_EMAILS = `
  CREATE TABLE IF NOT EXISTS emailsSemWhatsApp (
    id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    pedidoId   INT NOT NULL,
    tipo       VARCHAR(20) NOT NULL,
    dia        CHAR(10) NOT NULL,
    automatico TINYINT(1) NOT NULL DEFAULT 0,
    porQuem    VARCHAR(80) NULL,
    filaIds    VARCHAR(500) NULL,
    enviadoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_pedido_dia (pedidoId, dia)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let tabelaPronta = false;
async function aBase(): Promise<Pool | null> {
  const db = await import("./db");
  await db.garantirAFilaDoWhatsApp();
  const pool = (await db.getPool()) as unknown as Pool | null;
  if (!pool) return null;
  if (!tabelaPronta) {
    await pool.execute(SQL_DA_TABELA_DOS_EMAILS);
    tabelaPronta = true;
  }
  return pool;
}

const soDigitos = (s: string | null | undefined) => String(s ?? "").replace(/\D/g, "");
const chave9 = (s: string | null | undefined) => soDigitos(s).slice(-9);

/* ── O pedido de cada mensagem ───────────────────────────────────────────── */

export type PedidoDoEmail = {
  id: number;
  status: string | null;
  email: string | null;
  chave: string;
  contratado: boolean;
};

async function lerPedidos(pool: Pool, ids: number[], chaves: string[]): Promise<PedidoDoEmail[]> {
  const limposIds = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))].slice(0, 200);
  const limposChaves = [...new Set(chaves.filter((c) => c.length === 9))].slice(0, 200);
  if (limposIds.length === 0 && limposChaves.length === 0) return [];
  const onde: string[] = [];
  if (limposIds.length > 0) onde.push(`o.id IN (${limposIds.map(() => "?").join(",")})`);
  if (limposChaves.length > 0)
    onde.push(`RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) IN (${limposChaves.map(() => "?").join(",")})`);
  const [rows] = (await pool.execute(
    `SELECT o.id, o.status, o.contactEmail,
            RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) AS chave,
            EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id AND n.estado IN ${NEGOCIACOES_CONTRATADAS_SQL}) AS contratada
       FROM simulatorOrders o
      WHERE ${onde.join(" OR ")}
      ORDER BY o.id DESC
      LIMIT 1000`,
    [...limposIds, ...limposChaves],
  )) as [Array<{ id: number; status: string | null; contactEmail: string | null; chave: string | null; contratada: number | string }>, unknown];
  return rows.map((r) => {
    const status = r.status == null ? null : String(r.status);
    return {
      id: Number(r.id),
      status,
      email: r.contactEmail ? String(r.contactEmail).trim() : null,
      chave: String(r.chave ?? ""),
      contratado: temParceiroContratado({ status, negociacaoContratada: Number(r.contratada) === 1 }),
    };
  });
}

/**
 * O PEDIDO DESTA MENSAGEM: o `#N` do texto, se for desse número (nunca o email
 * de outra pessoa); senão o pedido vivo desse número, ou o último.
 */
export function pedidoDaMensagem(
  l: { telefone: string; texto: string },
  pedidos: readonly PedidoDoEmail[],
): PedidoDoEmail | null {
  const chave = chave9(l.telefone);
  const n = pedidoDoTexto(l.texto);
  if (n != null) {
    const p = pedidos.find((x) => x.id === n);
    if (p && (!p.chave || p.chave === chave)) return p;
  }
  if (chave.length !== 9) return null;
  const doNumero = pedidos.filter((p) => p.chave === chave);
  const { vivo, ultimo } = vivoEUltimo(doNumero.map((p) => ({ id: p.id, status: p.status })));
  const escolhido = vivo ?? ultimo;
  return escolhido ? (doNumero.find((p) => p.id === escolhido.id) ?? null) : null;
}

/* ── A ligação do pedido e o envio ───────────────────────────────────────── */

/**
 * A LIGAÇÃO DO PEDIDO, como o aviso das propostas (`avisar-da-proposta.ts`):
 * quem tem conta vai à /conta; quem não tem recebe uma ligação nova (a antiga
 * não morre — d161). Sem ela, o email sai sem botão.
 */
async function ligacaoDoPedido(pedidoId: number, email: string): Promise<string | null> {
  try {
    const db = await import("./db");
    const { urlDeAccao } = await import("./url-do-site");
    const base = urlDeAccao().replace(/\/+$/, "");
    if (await db.existeContaComEmail(email)) return `${base}/conta`;
    const { gerarTokenDeAcesso, linkDoPedido } = await import("./pedido-acesso");
    const novo = gerarTokenDeAcesso();
    await db.substituirTokenDoPedido(pedidoId, novo.hash, novo.expiraEm);
    return linkDoPedido(base, novo.token);
  } catch (e) {
    console.error("[email-sem-whatsapp] sem ligação no pedido", pedidoId, e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * O ENVIO, pelo remetente de sempre. Com `EMAIL_SIMULADO=1` não sai nada (os
 * ensaios); sem a chave do Resend, não sai. Nunca lança.
 */
export async function enviarOEmailAoCliente(para: string, email: EmailMontado, pedidoId: number): Promise<boolean> {
  if (!temEmail(para)) return false;
  if (process.env.EMAIL_SIMULADO === "1") {
    console.info("[email-sem-whatsapp] simulado — pedido", pedidoId);
    return true;
  }
  const chave = process.env.RESEND_API_KEY_clyonsite ?? process.env.RESEND_API_KEY;
  if (!chave) {
    console.error("[email-sem-whatsapp] sem a chave do Resend — pedido", pedidoId);
    return false;
  }
  try {
    const { BUSINESS_EMAIL } = await import("./seo-data");
    const { error } = await new Resend(chave).emails.send({
      from: REMETENTE_DOS_EMAILS,
      // Responder a este email fala com a equipa.
      replyTo: BUSINESS_EMAIL,
      to: para.trim(),
      subject: email.assunto,
      html: legivelNoResumo(email.html),
      text: email.texto,
    });
    if (error) {
      console.error("[email-sem-whatsapp] o Resend recusou — pedido", pedidoId, error.name ?? "");
      return false;
    }
    return true;
  } catch (e) {
    console.error("[email-sem-whatsapp] o email falhou — pedido", pedidoId, e instanceof Error ? e.message : e);
    return false;
  }
}

/* ── As linhas da fila que seguem por email ──────────────────────────────── */

type LinhaDaFila = { id: number; telefone: string; texto: string; pendente: boolean; criadoEm: number };

async function lerLinhas(pool: Pool, ids: number[]): Promise<LinhaDaFila[]> {
  const limpos = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 50);
  if (limpos.length === 0) return [];
  const [rows] = (await pool.execute(
    `SELECT id, telefone, texto, (enviadoEm IS NULL) AS pendente
       FROM whatsappFila
      WHERE id IN (${limpos.map(() => "?").join(",")})
        AND porEmailEm IS NULL AND imagemUrl IS NULL AND editarWaId IS NULL
        AND (enviadoEm IS NULL OR descartadaPorque LIKE ?)`,
    [...limpos, SEM_WHATSAPP_LIKE],
  )) as [Array<{ id: number; telefone: string; texto: string; pendente: number | string }>, unknown];
  return rows.map((r) => ({ id: Number(r.id), telefone: String(r.telefone), texto: String(r.texto ?? ""), pendente: Number(r.pendente) === 1, criadoEm: 0 }));
}

/** Reserva uma a uma (só uma passagem ganha cada linha): sai da fila do WhatsApp antes de o email sair. */
async function reservar(pool: Pool, linhas: LinhaDaFila[]): Promise<LinhaDaFila[]> {
  const ganhas: LinhaDaFila[] = [];
  for (const l of linhas) {
    const [r] = (await pool.execute(
      `UPDATE whatsappFila SET porEmailEm = NOW(), enviadoEm = COALESCE(enviadoEm, NOW())
        WHERE id = ? AND porEmailEm IS NULL AND (enviadoEm IS NULL OR descartadaPorque LIKE ?)`,
      [l.id, SEM_WHATSAPP_LIKE],
    )) as [{ affectedRows?: number }, unknown];
    if (Number(r?.affectedRows ?? 0) === 1) ganhas.push(l);
  }
  return ganhas;
}

/** O email não saiu: cada linha volta ao que era (a atrasada à caixa dela, a riscada riscada). */
async function devolver(pool: Pool, linhas: LinhaDaFila[]): Promise<void> {
  for (const l of linhas) {
    await pool
      .execute(
        l.pendente
          ? "UPDATE whatsappFila SET porEmailEm = NULL, enviadoEm = NULL WHERE id = ?"
          : "UPDATE whatsappFila SET porEmailEm = NULL WHERE id = ?",
        [l.id],
      )
      .catch(() => {});
  }
}

/** Saiu: riscada «enviada por email», para a Mesa e o registo das descartadas o dizerem. */
async function marcarComoEnviadas(pool: Pool, ids: number[], porQuem: string): Promise<void> {
  if (ids.length === 0) return;
  await pool.execute(
    `UPDATE whatsappFila
        SET emailAutoEm = NULL, descartadaEm = COALESCE(descartadaEm, NOW()),
            descartadaPorque = LEFT(IF(descartadaPorque IS NULL, ?, CONCAT(descartadaPorque, ' — ', ?)), 160),
            descartadaPor = COALESCE(descartadaPor, ?)
      WHERE id IN (${ids.map(() => "?").join(",")})`,
    [PORQUE_POR_EMAIL, PORQUE_POR_EMAIL, porQuem.slice(0, 80), ...ids],
  );
}

export type ResultadoDoEmail =
  | { ok: true; pedidoId: number; tipo: TipoDoEmail; mensagens: number }
  | { ok: false; porque: string };

const descricao = (tipo: TipoDoEmail, n: number) =>
  tipo === "propostas"
    ? n === 1
      ? "a mensagem das propostas"
      : `as propostas (${n} mensagens numa só, com a lista toda)`
    : tipo === "lembrete"
      ? "o lembrete que estava na fila do WhatsApp"
      : "a mensagem da equipa";

async function registar(
  pool: Pool,
  p: { pedidoId: number; tipo: TipoDoEmail; automatico: boolean; porQuem: string | null; filaIds: number[]; historico: string; by?: { id: number; nome: string; role: string } | null },
): Promise<void> {
  await pool
    .execute("INSERT INTO emailsSemWhatsApp (pedidoId, tipo, dia, automatico, porQuem, filaIds) VALUES (?, ?, ?, ?, ?, ?)", [
      p.pedidoId,
      p.tipo,
      diaEmLisboa(new Date()),
      p.automatico ? 1 : 0,
      p.porQuem ? p.porQuem.slice(0, 80) : null,
      p.filaIds.join(",").slice(0, 500) || null,
    ])
    .catch((e) => console.error("[email-sem-whatsapp] não registei o envio:", e instanceof Error ? e.message : e));
  const { appendOrderHistory } = await import("./db");
  await appendOrderHistory(p.pedidoId, { type: "note", by: p.by ?? null, message: p.historico }).catch(() => {});
}

/**
 * ENVIA POR EMAIL ESTAS MENSAGENS DA FILA (do mesmo pedido): as propostas numa
 * só, com a lista toda; um lembrete sozinho. Quem decide: a equipa (o botão das
 * atrasadas) ou a passagem automática (já com as regras vistas).
 */
export async function enviarPorEmailDaFila(
  ids: number[],
  quem: { automatico: boolean; colab?: { id: number; nome: string; role: string } | null },
): Promise<ResultadoDoEmail> {
  const pool = await aBase();
  if (!pool) return { ok: false, porque: "sem base" };
  const linhas = await lerLinhas(pool, ids);
  if (linhas.length === 0) return { ok: false, porque: "Essa mensagem já não está na fila." };
  const pedidos = await lerPedidos(
    pool,
    linhas.map((l) => pedidoDoTexto(l.texto)).filter((n): n is number => n != null),
    linhas.map((l) => chave9(l.telefone)),
  );
  const pedido = pedidoDaMensagem(linhas[0], pedidos);
  if (!pedido) return { ok: false, porque: "Não encontrei o pedido desta mensagem." };
  if (!pedido.email || !temEmail(pedido.email)) return { ok: false, porque: "O pedido não tem email." };
  const doPedido = linhas.filter((l) => pedidoDaMensagem(l, pedidos)?.id === pedido.id);
  const tipos = doPedido.map((l) => tipoDaMensagemDaFila(l.texto, pedido.id));
  const tipo: "propostas" | "lembrete" = tipos.every((t) => t === "propostas") ? "propostas" : "lembrete";

  const ganhas = await reservar(pool, doPedido);
  if (ganhas.length === 0) return { ok: false, porque: "Essa mensagem já saiu." };
  const mensagem =
    tipo === "propostas"
      ? juntarAsPropostas(ganhas)
      : [...ganhas]
          .sort((a, b) => a.id - b.id)
          .map((l) => l.texto.trim())
          .join("\n\n");
  const ligacao = await ligacaoDoPedido(pedido.id, pedido.email);
  const montado = montarOEmail({ pedidoId: pedido.id, tipo, mensagem, ligacao });
  const saiu = await enviarOEmailAoCliente(pedido.email, montado, pedido.id);
  if (!saiu) {
    await devolver(pool, ganhas);
    return { ok: false, porque: "O email não saiu. A mensagem ficou como estava." };
  }
  const porQuem = quem.automatico ? "email" : (quem.colab?.nome ?? "equipa");
  await marcarComoEnviadas(pool, ganhas.map((l) => l.id), porQuem).catch((e) =>
    console.error("[email-sem-whatsapp] não risquei as enviadas:", e instanceof Error ? e.message : e),
  );
  await registar(pool, {
    pedidoId: pedido.id,
    tipo,
    automatico: quem.automatico,
    porQuem: quem.automatico ? null : porQuem,
    filaIds: ganhas.map((l) => l.id),
    by: quem.automatico ? null : (quem.colab ?? null),
    historico: `${HISTORICO_POR_EMAIL}: ${descricao(tipo, ganhas.length)}${quem.automatico ? " (sozinho, d229)" : ` (por ${porQuem})`}.`,
  });
  console.info("[email-sem-whatsapp] enviado — pedido", pedido.id, tipo, ganhas.length);
  return { ok: true, pedidoId: pedido.id, tipo, mensagens: ganhas.length };
}

/* ── A passagem automática ───────────────────────────────────────────────── */

export type ResultadoDaPassagemDosEmails = { enviados: number; linhas: string[] };

/**
 * A PASSAGEM (de 10 em 10 min, na rotina do assistente): as linhas marcadas
 * para seguir por email (ficaram atrasadas, ou o número não está no WhatsApp)
 * seguem, pedido a pedido, com as regras da d186. As que já estavam na caixa
 * das atrasadas antes da d229 não estão marcadas — essas decide-as a equipa.
 */
export async function correrOsEmailsSemWhatsApp(agora: Date = new Date()): Promise<ResultadoDaPassagemDosEmails> {
  const r: ResultadoDaPassagemDosEmails = { enviados: 0, linhas: [] };
  if (!horaDeFalarAoCliente(agora)) return r;
  const db = await import("./db");
  await db.arrumarAFilaParaOEmail().catch(() => false);
  const pool = await aBase();
  if (!pool) return r;
  const [rows] = (await pool.execute(
    `SELECT id, telefone, texto, (enviadoEm IS NULL) AS pendente
       FROM whatsappFila
      WHERE emailAutoEm IS NOT NULL AND porEmailEm IS NULL
        AND criadoEm >= NOW() - INTERVAL ${HORAS_PARA_SEGUIR} HOUR
        AND imagemUrl IS NULL AND editarWaId IS NULL
        AND ((enviadoEm IS NULL AND atrasadaEm IS NOT NULL) OR descartadaPorque LIKE ?)
      ORDER BY id ASC
      LIMIT 200`,
    [SEM_WHATSAPP_LIKE],
  )) as [Array<{ id: number; telefone: string; texto: string; pendente: number | string }>, unknown];
  if (rows.length === 0) return r;
  const linhas: LinhaDaFila[] = rows.map((x) => ({
    id: Number(x.id),
    telefone: String(x.telefone),
    texto: String(x.texto ?? ""),
    pendente: Number(x.pendente) === 1,
    criadoEm: 0,
  }));
  const pedidos = await lerPedidos(
    pool,
    linhas.map((l) => pedidoDoTexto(l.texto)).filter((n): n is number => n != null),
    linhas.map((l) => chave9(l.telefone)),
  );
  // Por pedido e por tipo.
  const grupos = new Map<string, { pedido: PedidoDoEmail | null; tipo: "propostas" | "lembrete"; linhas: LinhaDaFila[] }>();
  for (const l of linhas) {
    const pedido = pedidoDaMensagem(l, pedidos);
    const tipo = tipoDaMensagemDaFila(l.texto, pedido?.id ?? null);
    const k = `${pedido?.id ?? `?${l.id}`}:${tipo}`;
    const g = grupos.get(k) ?? { pedido, tipo, linhas: [] };
    g.linhas.push(l);
    grupos.set(k, g);
  }
  const hoje = diaEmLisboa(agora);
  let feitos = 0;
  for (const g of grupos.values()) {
    if (feitos >= PEDIDOS_POR_PASSAGEM) break;
    const ids = g.linhas.map((l) => l.id);
    const largar = async (porque: string) => {
      // Não volta a ser tentada sozinha; a atrasada continua na caixa da equipa.
      await pool.execute(`UPDATE whatsappFila SET emailAutoEm = NULL WHERE id IN (${ids.map(() => "?").join(",")})`, ids).catch(() => {});
      r.linhas.push(`#${g.pedido?.id ?? "?"}: não seguiu por email — ${porque}`);
    };
    if (!g.pedido) {
      await largar("sem pedido");
      continue;
    }
    let lembretesHoje = 0;
    if (g.tipo === "lembrete") {
      const [c] = (await pool.execute(
        "SELECT COUNT(*) AS n FROM emailsSemWhatsApp WHERE pedidoId = ? AND dia = ? AND tipo = 'lembrete' AND automatico = 1",
        [g.pedido.id, hoje],
      )) as [Array<{ n: number | string }>, unknown];
      lembretesHoje = Number(c[0]?.n ?? 0) || 0;
    }
    const decisao = decidirOEmailAutomatico({
      tipo: g.tipo,
      temEmail: temEmail(g.pedido.email),
      pedidoFechado: pedidoEstaFechado(g.pedido.status),
      parceiroContratado: g.pedido.contratado,
      lembretesHoje,
      agora,
    });
    if (!decisao.sai) {
      if (!decisao.maisTarde) await largar(decisao.porque);
      continue;
    }
    feitos += 1;
    // Um lembrete por dia: segue o mais recente; os de antes ficam por ele.
    const vao = g.tipo === "lembrete" ? [g.linhas[g.linhas.length - 1]] : g.linhas;
    const ficam = g.tipo === "lembrete" ? g.linhas.slice(0, -1) : [];
    const res = await enviarPorEmailDaFila(vao.map((l) => l.id), { automatico: true });
    if (!res.ok) {
      r.linhas.push(`#${g.pedido.id}: o email falhou — ${res.porque}`);
      continue;
    }
    r.enviados += 1;
    r.linhas.push(`#${g.pedido.id}: ${g.tipo === "propostas" ? `propostas (${res.mensagens})` : "lembrete"} por email`);
    if (ficam.length > 0) {
      const idsFicam = ficam.map((l) => l.id);
      await pool
        .execute(
          `UPDATE whatsappFila SET emailAutoEm = NULL, enviadoEm = COALESCE(enviadoEm, NOW()), descartadaEm = COALESCE(descartadaEm, NOW()),
                  descartadaPor = COALESCE(descartadaPor, 'email'), descartadaPorque = LEFT(IF(descartadaPorque IS NULL, ?, CONCAT(descartadaPorque, ' — ', ?)), 160)
            WHERE id IN (${idsFicam.map(() => "?").join(",")}) AND porEmailEm IS NULL`,
          ["seguiu por email o lembrete mais recente (d229)", "seguiu por email o lembrete mais recente (d229)", ...idsFicam],
        )
        .catch(() => {});
    }
  }
  return r;
}

/* ── O backoffice: as atrasadas e a Mesa ─────────────────────────────────── */

export type ContextoDaAtrasada = { pedidoId: number | null; emailMascarado: string | null; tipo: "propostas" | "lembrete" };

/** Para a caixa das atrasadas: o pedido, o email em parte escondido (ou null) e o tipo. */
export async function contextoDasAtrasadas(
  atrasadas: ReadonlyArray<{ id: number; telefone: string; texto: string }>,
): Promise<Map<number, ContextoDaAtrasada>> {
  const out = new Map<number, ContextoDaAtrasada>();
  if (atrasadas.length === 0) return out;
  const pool = await aBase();
  if (!pool) return out;
  const pedidos = await lerPedidos(
    pool,
    atrasadas.map((l) => pedidoDoTexto(l.texto)).filter((n): n is number => n != null),
    atrasadas.map((l) => chave9(l.telefone)),
  );
  for (const a of atrasadas) {
    const p = pedidoDaMensagem(a, pedidos);
    out.set(a.id, {
      pedidoId: p?.id ?? null,
      emailMascarado: p?.email && temEmail(p.email) ? mascararEmail(p.email) : null,
      tipo: tipoDaMensagemDaFila(a.texto, p?.id ?? null),
    });
  }
  return out;
}

/** O «Enviar por email» de uma atrasada: ela e as outras atrasadas das propostas do mesmo pedido. */
export async function enviarAtrasadaPorEmail(
  id: number,
  colab: { id: number; nome: string; role: string } | null,
): Promise<ResultadoDoEmail> {
  const db = await import("./db");
  const atrasadas = await db.filaWhatsAppAtrasadas(100);
  const escolhida = atrasadas.find((a) => a.id === Number(id));
  if (!escolhida) return { ok: false, porque: "Essa mensagem já não está atrasada na fila." };
  const contexto = await contextoDasAtrasadas(atrasadas);
  const { asQueSeguemJuntas } = await import("./email-sem-whatsapp");
  const comTipo = atrasadas.map((a) => ({
    id: a.id,
    pedidoId: contexto.get(a.id)?.pedidoId ?? null,
    tipo: contexto.get(a.id)?.tipo ?? ("lembrete" as const),
  }));
  const juntas = asQueSeguemJuntas(comTipo.find((a) => a.id === escolhida.id)!, comTipo);
  return enviarPorEmailDaFila(
    juntas.map((a) => a.id),
    { automatico: false, colab },
  );
}

/** Para a Mesa: os pedidos cujo cliente não tem WhatsApp (ou telemóvel), com a linha a dizer se segue por email. */
export async function semWhatsAppDosPedidos(
  pedidos: ReadonlyArray<{ id: number; contactPhone?: string | null; contactEmail?: string | null }>,
): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  if (pedidos.length === 0) return out;
  const chaves = [...new Set(pedidos.map((p) => chave9(p.contactPhone)).filter((c) => c.length === 9))];
  const semWhatsApp = new Set<string>();
  if (chaves.length > 0) {
    try {
      const pool = await aBase();
      if (pool) {
        const [rows] = (await pool.execute(
          `SELECT DISTINCT RIGHT(telefone, 9) AS chave
             FROM whatsappFila
            WHERE descartadaPorque LIKE ? AND criadoEm >= NOW() - INTERVAL 30 DAY
              AND RIGHT(telefone, 9) IN (${chaves.map(() => "?").join(",")})`,
          [SEM_WHATSAPP_LIKE, ...chaves],
        )) as [Array<{ chave: string }>, unknown];
        for (const x of rows) semWhatsApp.add(String(x.chave));
      }
    } catch (e) {
      console.error("[email-sem-whatsapp] não li os números sem WhatsApp:", e instanceof Error ? e.message : e);
    }
  }
  for (const p of pedidos) {
    const chave = chave9(p.contactPhone);
    const linha = linhaSemWhatsApp({
      temTelemovel: chave.length === 9,
      semWhatsApp: semWhatsApp.has(chave),
      temEmail: temEmail(p.contactEmail),
    });
    if (linha) out.set(Number(p.id), linha);
  }
  return out;
}

/**
 * (c) O PEDIDO SEM TELEMÓVEL — as propostas (a lista inteira de agora, como a
 * rotina a escreveu) pelo email do pedido. Quem marca o orçamento enviado e o
 * histórico é a rotina (`envio-das-propostas-ao-cliente-na-base.ts`).
 */
export async function emailDasPropostasSemTelemovel(pedidoId: number, email: string, texto: string): Promise<boolean> {
  if (!temEmail(email) || !texto.trim()) return false;
  const ligacao = await ligacaoDoPedido(pedidoId, email.trim());
  // Não é uma mensagem que «ia pelo WhatsApp»: sem a frase de abertura.
  const montado = montarOEmail({ pedidoId, tipo: "propostas", mensagem: texto, ligacao, semAbertura: true });
  const saiu = await enviarOEmailAoCliente(email, montado, pedidoId);
  if (saiu) {
    const pool = await aBase().catch(() => null);
    if (pool) {
      await pool
        .execute("INSERT INTO emailsSemWhatsApp (pedidoId, tipo, dia, automatico) VALUES (?, 'propostas', ?, 1)", [pedidoId, diaEmLisboa(new Date())])
        .catch(() => {});
    }
  }
  return saiu;
}

/** O «Escrever ao cliente por email» da Mesa: o texto da equipa, o assunto com o n.º, o registo no histórico. */
export async function escreverAoClientePorEmail(
  pedidoId: number,
  texto: string,
  colab: { id: number; nome: string; role: string } | null,
): Promise<ResultadoDoEmail> {
  const db = await import("./db");
  const pedido = await db.getSimulatorOrderById(pedidoId).catch(() => undefined);
  if (!pedido) return { ok: false, porque: "Pedido não encontrado." };
  const email = String((pedido as { contactEmail?: string | null }).contactEmail ?? "").trim();
  if (!temEmail(email)) return { ok: false, porque: "O pedido não tem email." };
  const ligacao = await ligacaoDoPedido(pedidoId, email);
  const montado = montarOEmail({ pedidoId, tipo: "livre", mensagem: texto, ligacao });
  const saiu = await enviarOEmailAoCliente(email, montado, pedidoId);
  if (!saiu) return { ok: false, porque: "O email não saiu. Tente outra vez daqui a pouco." };
  const pool = await aBase();
  const inicio = texto.replace(/\s+/g, " ").trim();
  const historico = `Email escrito ao cliente por ${colab?.nome ?? "equipa"}: «${inicio.length > 200 ? `${inicio.slice(0, 199)}…` : inicio}»`;
  if (pool) {
    await registar(pool, { pedidoId, tipo: "livre", automatico: false, porQuem: colab?.nome ?? null, filaIds: [], by: colab, historico });
  } else {
    await db.appendOrderHistory(pedidoId, { type: "note", by: colab, message: historico }).catch(() => {});
  }
  return { ok: true, pedidoId, tipo: "livre", mensagens: 1 };
}

