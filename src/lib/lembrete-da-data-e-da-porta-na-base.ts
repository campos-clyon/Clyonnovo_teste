/**
 * O LEMBRETE DA DATA E DO NÚMERO DA PORTA, NA BASE — d226c (05-12-2026).
 *
 * As regras puras estão em `lembrete-da-data-e-da-porta.ts`. Aqui:
 *
 *  - `lembretesDaDataEDaPorta` — UMA linha por pedido (a chave primária é o
 *    pedido: um ciclo por pedido), com o canal, o que já saiu e se parou. Nada
 *    de dados de pessoas: o telefone, o email e o nome lêem-se do pedido no
 *    momento;
 *  - a rotina (chamada pelo cron dos lembretes do que falta, de 15 em 15 min),
 *    debaixo do MESMO interruptor («Lembretes do que falta», desligado na
 *    dúvida). Poucos por passagem: o WhatsApp vai para a fila da ponte (e, se
 *    o número não estiver no WhatsApp, a d229 leva-o por email); sem
 *    telemóvel, por email (o remetente da d229);
 *  - a linha da Mesa (quantos lembretes já saíram).
 *
 * Nunca arquiva, nunca cancela, nunca mexe no estado do pedido.
 */

import { appendOrderHistory, ensureNegociacoesTable, ensureSimulatorOrdersTable, getPool } from "./db";
import { instanteDaBase } from "./hora-de-lisboa";
import {
  assuntoDoLembreteDaData,
  canalDoLembreteDaData,
  historicoDoLembreteDaData,
  linhaDoLembreteDaDataNaMesa,
  paraEmailDoLembreteDaData,
  porqueNaoComeca,
  porqueParaOCicloDaData,
  primeiroPeloQueFalta,
  proximoLembreteDaData,
  textoDoLembreteDaData,
  DIAS_PARA_COMECAR,
  type CicloDaDataEDaPorta,
  type NumeroDoLembreteDaData,
  type PedidoDaDataEDaPorta,
} from "./lembrete-da-data-e-da-porta";
import { emailValido, naJanelaDosLembretes, telemovelDoCliente, ultimoPedirOQueFalta, type CanalDoLembrete } from "./lembrete-do-que-falta";
import type { ChaveDaFalta } from "./mensagem-do-que-falta";
import { NEGOCIACOES_CONTRATADAS } from "./pedidos-contratados";
import { ESTADOS_DE_PEDIDO_FECHADO_SQL } from "./pedido-arrumado";

type Pool = NonNullable<Awaited<ReturnType<typeof getPool>>>;

export const SQL_DA_TABELA_DA_DATA_E_DA_PORTA = `CREATE TABLE IF NOT EXISTS lembretesDaDataEDaPorta (
    pedidoId              INT UNSIGNED NOT NULL PRIMARY KEY,
    canal                 VARCHAR(10) NOT NULL,
    criadoEm              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    lembrete1Em           DATETIME NULL DEFAULT NULL,
    lembrete1PeloQueFalta TINYINT(1) NOT NULL DEFAULT 0,
    lembrete2Em           DATETIME NULL DEFAULT NULL,
    paradoEm              DATETIME NULL DEFAULT NULL,
    paradoPorque          VARCHAR(160) NULL DEFAULT NULL,
    ultimaFalha           VARCHAR(160) NULL DEFAULT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

/** Por passagem, no máximo: WhatsApp e emails. */
const WHATSAPP_POR_PASSAGEM = 3;
const EMAILS_POR_PASSAGEM = 3;

let tabelaPronta = false;
async function garantirTabela(): Promise<Pool> {
  const pool = await getPool();
  if (!pool) throw new Error("[lembrete-da-data-e-da-porta] base de dados indisponível");
  if (!tabelaPronta) {
    await pool.execute(SQL_DA_TABELA_DA_DATA_E_DA_PORTA);
    tabelaPronta = true;
  }
  return pool;
}

type LinhaDoCiclo = CicloDaDataEDaPorta & { pedidoId: number; canal: CanalDoLembrete };

function lerLinha(l: Record<string, unknown>): LinhaDoCiclo {
  const d = (v: unknown) => instanteDaBase(v as string | Date | null);
  return {
    pedidoId: Number(l.pedidoId),
    canal: l.canal === "email" ? "email" : "whatsapp",
    lembrete1Em: d(l.lembrete1Em),
    lembrete1PeloQueFalta: Number(l.lembrete1PeloQueFalta ?? 0) === 1,
    lembrete2Em: d(l.lembrete2Em),
    paradoEm: d(l.paradoEm),
    paradoPorque: (l.paradoPorque as string | null) ?? null,
  };
}

async function ciclosDosPedidos(pool: Pool, ids: number[]): Promise<Map<number, LinhaDoCiclo>> {
  const m = new Map<number, LinhaDoCiclo>();
  const limpos = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (limpos.length === 0) return m;
  const [rows] = (await pool.execute(
    `SELECT * FROM lembretesDaDataEDaPorta WHERE pedidoId IN (${limpos.map(() => "?").join(",")})`,
    limpos,
  )) as [Array<Record<string, unknown>>, unknown];
  for (const r of rows) m.set(Number(r.pedidoId), lerLinha(r));
  return m;
}

async function pararOCiclo(pool: Pool, pedidoId: number, porque: string): Promise<void> {
  await pool.execute(
    "UPDATE lembretesDaDataEDaPorta SET paradoEm = UTC_TIMESTAMP(), paradoPorque = ? WHERE pedidoId = ? AND paradoEm IS NULL",
    [porque.slice(0, 160), pedidoId],
  );
}

/* ── O pedido, como as regras o lêem ─────────────────────────────────────── */

type PedidoLido = PedidoDaDataEDaPorta & { serviceType: string | null; city: string | null };

const noveDigitos = (v: unknown) => {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : "";
};

function origemWhatsApp(rawOrderJson: unknown): boolean {
  try {
    const raw = (typeof rawOrderJson === "string" ? JSON.parse(rawOrderJson || "{}") : rawOrderJson ?? {}) as Record<string, unknown>;
    const slug = raw.origemPedido ?? raw._source ?? raw.source ?? null;
    return typeof slug === "string" && slug.trim() === "whatsapp";
  } catch {
    return false;
  }
}

function emailsDeTesteDoAmbiente(): Set<string> {
  return new Set(
    (process.env.EUPAGO_EMAILS_DE_TESTE ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes("@")),
  );
}

const CONTRATADAS_SQL = `(${NEGOCIACOES_CONTRATADAS.map((s) => `'${s}'`).join(", ")})`;

/** A data mais recente de uma linha (as colunas do ciclo da d71), ou null. */
function maisRecente(...vs: unknown[]): Date | null {
  const ds = vs.map((v) => instanteDaBase(v as string | Date | null)).filter((d): d is Date => d instanceof Date);
  if (ds.length === 0) return null;
  return ds.reduce((a, b) => (b.getTime() > a.getTime() ? b : a));
}

/**
 * Os pedidos pedidos, com tudo o que as regras precisam. `caro`: lê também a
 * conversa (com uma pessoa, bloqueado, a língua) — só para quem vai receber.
 */
async function lerPedidos(pool: Pool, ids: number[]): Promise<PedidoLido[]> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const limpos = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (limpos.length === 0) return [];
  const [rows] = (await pool.execute(
    `SELECT o.id, o.status, o.createdAt, o.contactName, o.contactEmail, o.contactPhone, o.serviceType, o.city,
            o.address, o.postalCode, o.floor, o.hasElevator, o.parkingDistance, o.description, o.filesJson,
            o.urgency, o.dataAgendada, o.rawOrderJson, o.historyJson, o.anonimizadoEm,
            (o.valorFixoClyon IS NOT NULL) AS trabalhoClyon,
            EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id) AS seguiu,
            EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id AND n.estado IN ${CONTRATADAS_SQL}
                      AND (n.dataCombinada IS NOT NULL OR o.dataAgendada IS NOT NULL)) AS contratadoComData
       FROM simulatorOrders o
      WHERE o.id IN (${limpos.map(() => "?").join(",")})`,
    limpos,
  )) as [Array<Record<string, unknown>>, unknown];

  // As propostas que já foram ao cliente (d88) — uma tabela que ainda não existe não tem nenhuma.
  const comPropostas = new Set<number>();
  try {
    const [p] = (await pool.execute(
      `SELECT pedidoId FROM envioDasPropostasAoCliente WHERE enviadoEm IS NOT NULL AND pedidoId IN (${limpos.map(() => "?").join(",")})`,
      limpos,
    )) as [Array<{ pedidoId: number }>, unknown];
    for (const x of p) comPropostas.add(Number(x.pedidoId));
  } catch (err) {
    if ((err as { code?: string })?.code !== "ER_NO_SUCH_TABLE") throw err;
  }
  // O «Pedir o que falta» que já saiu pelo ciclo da d71 (ou pelo «Recebemos», que lá o marca).
  const doQueFalta = new Map<number, Date>();
  try {
    const [q] = (await pool.execute(
      `SELECT pedidoId, lembrete1Em, lembrete2Em, lembrete3Em FROM lembretesDoQueFalta WHERE pedidoId IN (${limpos.map(() => "?").join(",")})`,
      limpos,
    )) as [Array<Record<string, unknown>>, unknown];
    for (const x of q) {
      const d = maisRecente(x.lembrete1Em, x.lembrete2Em, x.lembrete3Em);
      if (d) doQueFalta.set(Number(x.pedidoId), d);
    }
  } catch (err) {
    if ((err as { code?: string })?.code !== "ER_NO_SUCH_TABLE") throw err;
  }

  const { oQueFaltaNoPedido } = await import("./o-que-falta-no-pedido");
  const { respostasDoClienteNoWhatsApp } = await import("./db");
  const respostas = await respostasDoClienteNoWhatsApp(rows.map((r) => (r.contactPhone as string | null) ?? null));

  return rows.map((r) => {
    const id = Number(r.id);
    const telefone = (r.contactPhone as string | null) ?? null;
    const tel = noveDigitos(telefone);
    const daConversa = origemWhatsApp(r.rawOrderJson) || (tel ? respostas.get(tel)?.ultimaMensagemEm != null : false);
    const equipaPediuEm = ultimoPedirOQueFalta(r.historyJson as string | null);
    return {
      id,
      status: (r.status as string | null) ?? null,
      criadoEm: instanteDaBase(r.createdAt as string | Date | null),
      seguiu: Number(r.seguiu) === 1,
      trabalhoClyon: Number(r.trabalhoClyon) === 1,
      anonimizado: r.anonimizadoEm != null,
      faltas: oQueFaltaNoPedido(r as unknown as Parameters<typeof oQueFaltaNoPedido>[0]),
      contratadoComData: Number(r.contratadoComData) === 1,
      propostasAoCliente: comPropostas.has(id),
      contactName: (r.contactName as string | null) ?? null,
      contactEmail: (r.contactEmail as string | null) ?? null,
      contactPhone: telefone,
      daConversa,
      clienteEscreveuEm: (tel ? respostas.get(tel)?.ultimaMensagemEm : null) ?? null,
      ultimoPedirOQueFaltaEm: maisRecente(doQueFalta.get(id), equipaPediuEm),
      serviceType: (r.serviceType as string | null) ?? null,
      city: (r.city as string | null) ?? null,
    };
  });
}

/** O que custa ler (a conversa, o bloqueio, a língua) — só para quem vai receber pelo WhatsApp. */
async function lerAConversa(p: PedidoLido, n: NumeroDoLembreteDaData, agora: Date): Promise<PedidoLido> {
  const tel = telemovelDoCliente(p.contactPhone, p.daConversa === true);
  if (!tel) return p;
  const db = await import("./db");
  let comUmaPessoa = await db.numeroInterrompidoWhatsApp(noveDigitos(tel)).catch(() => true);
  if (!comUmaPessoa) {
    try {
      const { aEquipaFalouHaPouco } = await import("./pedido-em-curso");
      comUmaPessoa = aEquipaFalouHaPouco(await db.mensagensDoNumeroWhatsApp(tel, 40));
    } catch {
      /* na dúvida, não */
    }
  }
  const bloqueado = await db.numeroBloqueadoWhatsApp(tel).catch(() => true);
  let linguaSemTraducao: string | null = null;
  try {
    const { linguaDaConversa } = await import("./lingua-da-conversa");
    const lingua = await linguaDaConversa(tel);
    if (lingua) {
      const { traducaoFixa } = await import("./traducoes-fixas-da-vitoria");
      const texto = textoDoLembreteDaData(n, { id: p.id, serviceType: p.serviceType, city: p.city }, p.faltas, agora);
      linguaSemTraducao = texto && traducaoFixa(texto, lingua) != null ? null : lingua;
    }
  } catch {
    /* sem saber a língua, é o português */
  }
  return { ...p, comUmaPessoa, bloqueado, linguaSemTraducao };
}

/* ── A rotina ────────────────────────────────────────────────────────────── */

export type ResultadoDaDataEDaPorta = {
  ligado: boolean;
  foraDeHoras?: boolean;
  novos: number;
  enviados: number;
  parados: number;
  falhados: number;
};

/** Os pedidos que já seguiram, recentes, ainda abertos e sem ciclo — os candidatos a um ciclo novo. */
async function candidatosNovos(pool: Pool): Promise<number[]> {
  const [rows] = (await pool.query(
    `SELECT o.id FROM simulatorOrders o
      WHERE o.createdAt >= UTC_TIMESTAMP() - INTERVAL ${DIAS_PARA_COMECAR} DAY
        AND o.anonimizadoEm IS NULL AND o.valorFixoClyon IS NULL
        AND (o.status IS NULL OR o.status NOT IN ${ESTADOS_DE_PEDIDO_FECHADO_SQL})
        AND EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id)
        AND NOT EXISTS (SELECT 1 FROM lembretesDaDataEDaPorta l WHERE l.pedidoId = o.id)
      ORDER BY o.id DESC LIMIT 100`,
  )) as [Array<{ id: number }>, unknown];
  return rows.map((r) => Number(r.id));
}

async function ciclosACorrer(pool: Pool): Promise<LinhaDoCiclo[]> {
  const [rows] = (await pool.query(
    `SELECT * FROM lembretesDaDataEDaPorta WHERE paradoEm IS NULL AND lembrete2Em IS NULL ORDER BY pedidoId ASC LIMIT 300`,
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.map(lerLinha);
}

/**
 * De 15 em 15 min (pelo cron dos lembretes do que falta): pára os ciclos que
 * já não têm razão de ser, abre os novos (o «Pedir o que falta» que já saiu
 * conta como o 1.º) e envia o lembrete que já pode sair — um por contacto,
 * poucos por passagem. Desligado, ou fora da janela, não faz nada.
 */
export async function rotinaDaDataEDaPorta(agora: Date = new Date()): Promise<ResultadoDaDataEDaPorta> {
  const r: ResultadoDaDataEDaPorta = { ligado: false, novos: 0, enviados: 0, parados: 0, falhados: 0 };
  const { interruptorDoQueFalta } = await import("./lembrete-do-que-falta-na-base");
  if (!(await interruptorDoQueFalta()).ligado) return r;
  r.ligado = true;
  if (!naJanelaDosLembretes(agora)) {
    r.foraDeHoras = true;
    return r;
  }
  const pool = await garantirTabela();
  const teste = emailsDeTesteDoAmbiente();

  // 1. Os ciclos a correr, e os novos.
  const aCorrer = await ciclosACorrer(pool);
  const novosIds = await candidatosNovos(pool);
  const lidos = new Map((await lerPedidos(pool, [...aCorrer.map((c) => c.pedidoId), ...novosIds])).map((p) => [p.id, p]));
  const vivos: Array<{ c: LinhaDoCiclo; p: PedidoLido }> = [];
  for (const c of aCorrer) {
    const p = lidos.get(c.pedidoId);
    const porque = p ? porqueParaOCicloDaData(c, p, agora) : "o pedido já não existe";
    if (porque) {
      await pararOCiclo(pool, c.pedidoId, porque);
      r.parados += 1;
      continue;
    }
    vivos.push({ c, p: p! });
  }
  for (const id of novosIds) {
    const p = lidos.get(id);
    if (!p || porqueNaoComeca(p, agora, teste)) continue;
    const canal = canalDoLembreteDaData(p)!;
    // Não se repete a pergunta: o «Pedir o que falta» que já saiu conta como o 1.º.
    const primeiro = primeiroPeloQueFalta(p);
    const [novo] = (await (primeiro
      ? pool.execute("INSERT IGNORE INTO lembretesDaDataEDaPorta (pedidoId, canal, lembrete1Em, lembrete1PeloQueFalta) VALUES (?, ?, ?, 1)", [
          id,
          canal,
          primeiro.toISOString().slice(0, 19).replace("T", " "),
        ])
      : pool.execute("INSERT IGNORE INTO lembretesDaDataEDaPorta (pedidoId, canal) VALUES (?, ?)", [id, canal]))) as [{ affectedRows: number }, unknown];
    if (Number(novo.affectedRows) !== 1) continue;
    r.novos += 1;
    vivos.push({ c: { pedidoId: id, canal, ...(primeiro ? { lembrete1Em: primeiro, lembrete1PeloQueFalta: true } : {}) }, p });
  }

  // 2. O lembrete que já pode sair: um por contacto, poucos por passagem.
  const vistos = new Set<string>();
  let whatsapp = 0;
  let emails = 0;
  for (const { c, p } of vivos.sort((a, b) => a.c.pedidoId - b.c.pedidoId)) {
    const n = proximoLembreteDaData(c, p, agora);
    if (!n) continue;
    if (c.canal === "whatsapp" ? whatsapp >= WHATSAPP_POR_PASSAGEM : emails >= EMAILS_POR_PASSAGEM) continue;
    const contacto = c.canal === "whatsapp" ? noveDigitos(p.contactPhone) : (emailValido(p.contactEmail) ?? "");
    if (!contacto || vistos.has(contacto)) continue;
    vistos.add(contacto);
    const feito = await darOLembrete(pool, c, p, n, agora).catch((e) => ({ ok: false as const, porque: e instanceof Error ? e.message : "erro" }));
    if (feito.ok) {
      r.enviados += 1;
      if (c.canal === "whatsapp") whatsapp += 1;
      else emails += 1;
    } else if (feito.porque === "o envio falhou") r.falhados += 1;
  }
  return r;
}

export function resumoDaDataEDaPorta(r: ResultadoDaDataEDaPorta): string | null {
  if (!r.ligado || r.foraDeHoras) return null;
  if (r.novos === 0 && r.enviados === 0 && r.parados === 0 && r.falhados === 0) return null;
  return `data e porta: ${r.novos} ciclo(s) novo(s) · ${r.enviados} enviado(s) · ${r.parados} parado(s)` + (r.falhados ? ` · ${r.falhados} falhado(s)` : "");
}

type ResultadoDoLembrete = { ok: true } | { ok: false; porque: string };

/**
 * Antes de sair, outra vez: a conversa (com uma pessoa, bloqueado, a língua)
 * e a uma-por-dia comum. Reserva o lembrete ANTES de enviar (só uma passagem
 * ganha); se o envio falhar, desfaz e pára o ciclo.
 */
async function darOLembrete(pool: Pool, c: LinhaDoCiclo, p0: PedidoLido, n: NumeroDoLembreteDaData, agora: Date): Promise<ResultadoDoLembrete> {
  const p = c.canal === "whatsapp" ? await lerAConversa(p0, n, agora) : p0;
  if (c.canal === "whatsapp") {
    const parar = p.comUmaPessoa
      ? "a conversa está com uma pessoa da equipa"
      : p.bloqueado
        ? "o número está bloqueado"
        : p.linguaSemTraducao
          ? `cliente noutra língua (${p.linguaSemTraducao}), sem tradução fixa: a equipa pede à mão`
          : null;
    if (parar) {
      await pararOCiclo(pool, c.pedidoId, parar);
      return { ok: false, porque: parar };
    }
  }
  const { jaSaiuHojeUmaMensagemAutomatica } = await import("./uma-mensagem-automatica-por-dia");
  const contacto = c.canal === "whatsapp" ? { telefone: p.contactPhone } : { telefone: null, email: p.contactEmail };
  if (await jaSaiuHojeUmaMensagemAutomatica(contacto, agora, { pool }).catch(() => true)) {
    return { ok: false, porque: "já saiu hoje uma mensagem automática a este cliente" };
  }
  const pedido = { id: p.id, serviceType: p.serviceType, city: p.city };
  const texto = textoDoLembreteDaData(n, pedido, p.faltas, agora);
  if (!texto) return { ok: false, porque: "sem nada a pedir" };

  const coluna = n === 1 ? "lembrete1Em" : "lembrete2Em";
  const [reserva] = (await pool.execute(
    `UPDATE lembretesDaDataEDaPorta SET ${coluna} = UTC_TIMESTAMP(), ultimaFalha = NULL
      WHERE pedidoId = ? AND ${coluna} IS NULL ${n === 2 ? "AND lembrete1Em IS NOT NULL" : ""} AND paradoEm IS NULL`,
    [c.pedidoId],
  )) as [{ affectedRows: number }, unknown];
  if (Number(reserva.affectedRows) !== 1) return { ok: false, porque: "já foi dado por outra passagem" };

  if (!(await enviarPeloCanal(c.canal, p, texto))) {
    await pool.execute(`UPDATE lembretesDaDataEDaPorta SET ${coluna} = NULL, ultimaFalha = ? WHERE pedidoId = ?`, ["o envio falhou", c.pedidoId]);
    await pararOCiclo(pool, c.pedidoId, c.canal === "whatsapp" ? "o WhatsApp não saiu" : "o email não saiu");
    return { ok: false, porque: "o envio falhou" };
  }
  await appendOrderHistory(c.pedidoId, { type: "note", by: null, message: historicoDoLembreteDaData(n, c.canal, p.faltas, p.serviceType) }).catch(() => {});
  return { ok: true };
}

async function enviarPeloCanal(canal: CanalDoLembrete, p: PedidoLido, texto: string): Promise<boolean> {
  if (canal === "whatsapp") {
    const tel = telemovelDoCliente(p.contactPhone, p.daConversa === true);
    if (!tel) return false;
    // Pela fila da ponte; se o número não estiver no WhatsApp, a d229 leva a mesma mensagem por email.
    const { enviarAvisoWhatsApp } = await import("./whatsapp-cloud");
    return enviarAvisoWhatsApp(tel, texto, { semLinguaErrada: true }).catch(() => false);
  }
  const email = emailValido(p.contactEmail);
  if (!email) return false;
  // Sem telemóvel: o email da d229 (o remetente de sempre, o rodapé diz como responder).
  const { montarOEmail } = await import("./email-sem-whatsapp");
  const { enviarOEmailAoCliente } = await import("./email-sem-whatsapp-na-base");
  const montado = montarOEmail({ pedidoId: p.id, tipo: "lembrete", mensagem: paraEmailDoLembreteDaData(texto), ligacao: null, semAbertura: true });
  return enviarOEmailAoCliente(email, { ...montado, assunto: assuntoDoLembreteDaData(p.id, p.faltas as ChaveDaFalta[], p.serviceType) }, p.id);
}

/* ── A Mesa ──────────────────────────────────────────────────────────────── */

/** Pedido → «1/2 lembretes enviados». Nunca lança: sem isto, a Mesa serve. */
export async function lembretesDaDataNaMesa(ids: number[]): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  try {
    const pool = await garantirTabela();
    for (const [id, c] of await ciclosDosPedidos(pool, ids)) {
      const l = linhaDoLembreteDaDataNaMesa(c);
      if (l) out.set(id, l);
    }
  } catch (e) {
    console.error("[lembrete-da-data-e-da-porta] a Mesa não leu os lembretes:", e instanceof Error ? e.message : e);
  }
  return out;
}
