/**
 * O CARTEIRO DO CLIENTE, NA BASE E NO ENVIO — d197-F1. A decisão está em
 * `carteiro-do-cliente.ts` (pura).
 *
 * `porNoCarteiro(carta)`:
 *  1. lê o modo da rotina (Configs: desligado / ensaio / ligado; ensaio por omissão);
 *  2. decide (não contactar › janela › uma por dia › canal);
 *  3. ENSAIO: escreve o que faria (`teria_enviado`, `nao`) e não envia nada;
 *     LIGADO: reserva a chave `pedido:evento:versão` ANTES de enviar
 *     (INSERT IGNORE — uma segunda tentativa não reserva, não sai), envia pelo
 *     canal, e se falhar tenta o canal seguinte; sem nenhum, desfaz a reserva
 *     (a rotina tenta outra vez na passagem seguinte).
 *
 * Nunca lança para quem chama: na dúvida não envia.
 */
import type { Pool } from "mysql2/promise";
import { getPool } from "./db";
import { instanteDaBase } from "./hora-de-lisboa";
import {
  chaveDaCarta,
  contasDoEnsaio,
  decidirACarta,
  lerModo,
  ROTINAS,
  type CanalDoCarteiro,
  type ContactoDaCarta,
  type ContasDoEnsaio,
  type LinhaDoCarteiro,
  type ModoDaRotina,
  type RotinaDoCarteiro,
  type TextosDaCarta,
} from "./carteiro-do-cliente";

export const SQL_DA_TABELA_DO_CARTEIRO = `CREATE TABLE IF NOT EXISTS carteiroDoCliente (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    chave       VARCHAR(120) NOT NULL,
    modo        VARCHAR(10) NOT NULL,
    rotina      VARCHAR(40) NOT NULL,
    pedidoId    INT NOT NULL,
    evento      VARCHAR(60) NOT NULL,
    estado      VARCHAR(20) NOT NULL,
    canal       VARCHAR(10) NULL DEFAULT NULL,
    porque      VARCHAR(60) NULL DEFAULT NULL,
    contacto    VARCHAR(120) NULL DEFAULT NULL,
    repetidas   INT UNSIGNED NOT NULL DEFAULT 0,
    decididoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    enviadoEm   DATETIME NULL DEFAULT NULL,
    UNIQUE KEY uq_carteiro_chave (chave, modo),
    KEY idx_carteiro_pedido (pedidoId),
    KEY idx_carteiro_rotina (rotina, decididoEm)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let pronta = false;
async function tabela(pool?: Pool | null): Promise<Pool> {
  const p = pool ?? (await getPool());
  if (!p) throw new Error("[carteiro] base de dados indisponível");
  if (!pronta) {
    await p.execute(SQL_DA_TABELA_DO_CARTEIRO);
    pronta = true;
  }
  return p;
}

const CHAVE_DO_MODO = (r: RotinaDoCarteiro) => `carteiro_${r}`;

/** O modo de uma rotina, nas Configs (plataformaConfiguracoes). Na dúvida, ensaio. */
export async function modoDaRotina(rotina: RotinaDoCarteiro): Promise<ModoDaRotina> {
  try {
    const db = await import("./db");
    await db.ensurePlataformaConfiguracoes();
    const pool = await getPool();
    if (!pool) return "ensaio";
    const [rows] = (await pool.execute("SELECT valor FROM plataformaConfiguracoes WHERE chave = ? LIMIT 1", [CHAVE_DO_MODO(rotina)])) as [
      Array<{ valor: string }>,
      unknown,
    ];
    return lerModo(rows[0]?.valor);
  } catch {
    return "ensaio";
  }
}

/** Muda o modo; a mudança e quem a fez ficam no registo permanente. */
export async function mudarModoDaRotina(rotina: RotinaDoCarteiro, modo: ModoDaRotina, porQuem: string): Promise<ModoDaRotina> {
  const db = await import("./db");
  await db.ensurePlataformaConfiguracoes();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const antes = await modoDaRotina(rotina);
  await pool.execute(
    `INSERT INTO plataformaConfiguracoes (chave, valor, porQuem) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE valor = VALUES(valor), porQuem = VALUES(porQuem)`,
    [CHAVE_DO_MODO(rotina), modo, porQuem.slice(0, 120)],
  );
  await db.registarSemFalhar({
      acontecimento: "carteiro_interruptor",
      autorTipo: "clyon",
      autorNome: porQuem,
      estadoAntes: antes,
      estadoDepois: modo,
      resumo: `O carteiro — «${rotina}»: ${antes} → ${modo}, por ${porQuem} (d197).`,
    });
  return modo;
}

const contactoParaContar = (c: ContactoDaCarta): string | null => {
  const t = String(c.telefone ?? "").replace(/\D/g, "");
  if (t.length >= 9) return t.slice(-9);
  const e = String(c.email ?? "").trim().toLowerCase();
  return e || null;
};

/** O ensaio já «teria enviado» hoje (Lisboa) uma carta a este contacto, de qualquer rotina? */
async function oEnsaioJaTeriaEnviadoHoje(pool: Pool, contacto: string, agora: Date): Promise<boolean> {
  const { diaEmLisboa } = await import("./hora-de-lisboa");
  const [rows] = (await pool.execute(
    "SELECT decididoEm FROM carteiroDoCliente WHERE modo = 'ensaio' AND estado = 'teria_enviado' AND contacto = ? AND decididoEm > UTC_TIMESTAMP() - INTERVAL 30 HOUR",
    [contacto],
  )) as [Array<{ decididoEm: Date | string | null }>, unknown];
  const hoje = diaEmLisboa(agora);
  return rows.some((r) => {
    const d = instanteDaBase(r.decididoEm);
    return d != null && diaEmLisboa(d) === hoje;
  });
}

async function appDeClienteActiva(email: string | null | undefined): Promise<boolean> {
  if (!email) return false;
  try {
    const db = await import("./db");
    const { aparelhosDaApp } = await import("./push-nativo");
    const subs = await db.getPushSubscriptionsByEmail(email);
    return aparelhosDaApp(subs, "cliente").length > 0;
  } catch {
    return false;
  }
}

async function ponteViva(agora: Date): Promise<boolean> {
  try {
    const db = await import("./db");
    const { estadoDaPonte } = await import("./ponte-viva");
    const vista = await db.quandoAPonteVeio();
    const e = estadoDaPonte(vista, agora);
    return e === "viva" || e === "a-demorar";
  } catch {
    return true;
  }
}

async function enviarPeloCanal(canal: CanalDoCarteiro, c: ContactoDaCarta, t: TextosDaCarta, pedidoId: number): Promise<boolean> {
  try {
    if (canal === "whatsapp" && c.telefone && t.whatsapp) {
      const { enviarAvisoWhatsApp } = await import("./whatsapp-cloud");
      return await enviarAvisoWhatsApp(c.telefone, t.whatsapp, { semLinguaErrada: true });
    }
    if (canal === "email" && c.email && t.email) {
      const { enviarEmailDoSeguimento } = await import("./seguimento-da-app-envio");
      return await enviarEmailDoSeguimento({ para: c.email, assunto: t.email.assunto, texto: t.email.texto });
    }
    if (canal === "app" && c.email && t.app) {
      const { sendPushToUser } = await import("./webpush");
      const n = await sendPushToUser(c.email, { title: t.app.titulo, body: t.app.corpo, url: t.app.url ?? "/conta", tag: `carteiro-${pedidoId}`, pedidoId }, "cliente");
      return n > 0;
    }
  } catch (e) {
    console.error("[carteiro] o envio falhou:", e instanceof Error ? e.message : e);
  }
  return false;
}

export type Carta = {
  rotina: RotinaDoCarteiro;
  pedidoId: number;
  evento: string;
  versao?: number | string;
  contacto: { telefone?: string | null; email?: string | null };
  textos: TextosDaCarta;
  urgenteDoDia?: boolean;
  agora?: Date;
};

export type ResultadoDaCarta =
  | { modo: "desligado" }
  | { modo: ModoDaRotina; estado: "teria_enviado" | "enviado" | "duplicado" | "esperar" | "nao" | "falhou"; canal?: CanalDoCarteiro; porque?: string };

/**
 * PÕE UMA CARTA NO CARTEIRO. Em ensaio, só escreve; ligado, envia. Nunca lança.
 * `modoForcado` é para as rotinas que lêem o modo uma vez por passagem.
 */
export async function porNoCarteiro(carta: Carta, modoForcado?: ModoDaRotina): Promise<ResultadoDaCarta> {
  const agora = carta.agora ?? new Date();
  try {
    const modo = modoForcado ?? (await modoDaRotina(carta.rotina));
    if (modo === "desligado") return { modo };
    const pool = await tabela();
    const chave = chaveDaCarta(carta.pedidoId, carta.evento, carta.versao ?? 1);
    // Já decidida (enviada, ou «teria enviado» em ensaio) com esta chave: não sai outra vez.
    const [ja] = (await pool.execute("SELECT estado FROM carteiroDoCliente WHERE chave = ? AND modo = ? LIMIT 1", [chave, modo])) as [
      Array<{ estado: string }>,
      unknown,
    ];
    if (ja[0] && ja[0].estado !== "nao") {
      await pool.execute("UPDATE carteiroDoCliente SET repetidas = repetidas + 1 WHERE chave = ? AND modo = ?", [chave, modo]);
      return { modo, estado: "duplicado" };
    }
    const { jaSaiuHojeUmaMensagemAutomatica } = await import("./uma-mensagem-automatica-por-dia");
    const { eParaNaoContactar } = await import("./nao-contactar");
    const naoContactar = carta.contacto.telefone ? await eParaNaoContactar(carta.contacto.telefone).catch(() => true) : false;
    const quemConta = contactoParaContar(carta.contacto);
    /*
     * d197-F2: EM ENSAIO, o «já saiu hoje» conta também o que o ensaio TERIA
     * enviado hoje a este contacto — como, ligado, contaria o que enviou. Sem
     * isto, o ensaio de uma rotina que varre (avaliação, 48 h) não mostrava o
     * que a regra de uma por dia faria.
     */
    const jaSaiuHoje =
      (await jaSaiuHojeUmaMensagemAutomatica({ telefone: carta.contacto.telefone ?? null, email: carta.contacto.email ?? null }, agora).catch(() => true)) ||
      (modo === "ensaio" && quemConta != null && (await oEnsaioJaTeriaEnviadoHoje(pool, quemConta, agora).catch(() => false)));
    const contacto: ContactoDaCarta = {
      ...carta.contacto,
      appActiva: await appDeClienteActiva(carta.contacto.email),
      ponteViva: await ponteViva(agora),
    };
    const d = decidirACarta({ agora, contacto, textos: carta.textos, jaSaiuHoje, naoContactar, urgenteDoDia: carta.urgenteDoDia });
    const quem = contactoParaContar(carta.contacto);
    if (d.tipo === "esperar") return { modo, estado: "esperar", porque: d.porque };
    if (d.tipo === "nao") {
      await pool.execute(
        `INSERT INTO carteiroDoCliente (chave, modo, rotina, pedidoId, evento, estado, porque, contacto) VALUES (?, ?, ?, ?, ?, 'nao', ?, ?)
         ON DUPLICATE KEY UPDATE repetidas = repetidas + 1`,
        [chave, modo, carta.rotina, carta.pedidoId, carta.evento.slice(0, 60), d.porque, quem],
      );
      return { modo, estado: "nao", porque: d.porque };
    }
    if (modo === "ensaio") {
      await pool.execute(
        `INSERT INTO carteiroDoCliente (chave, modo, rotina, pedidoId, evento, estado, canal, contacto, decididoEm) VALUES (?, ?, ?, ?, ?, 'teria_enviado', ?, ?, UTC_TIMESTAMP())
         ON DUPLICATE KEY UPDATE estado = 'teria_enviado', canal = VALUES(canal), decididoEm = VALUES(decididoEm)`,
        [chave, modo, carta.rotina, carta.pedidoId, carta.evento.slice(0, 60), d.canal, quem],
      );
      return { modo, estado: "teria_enviado", canal: d.canal };
    }
    // LIGADO — a reserva antes do envio: só quem a ganha envia.
    const [res] = (await pool.execute(
      `INSERT IGNORE INTO carteiroDoCliente (chave, modo, rotina, pedidoId, evento, estado, canal, contacto, decididoEm) VALUES (?, ?, ?, ?, ?, 'reservado', ?, ?, UTC_TIMESTAMP())`,
      [chave, modo, carta.rotina, carta.pedidoId, carta.evento.slice(0, 60), d.canal, quem],
    )) as [{ affectedRows?: number }, unknown];
    if (!res || Number(res.affectedRows ?? 0) !== 1) {
      // A linha «nao» de antes (o cliente não tinha canal) dá lugar a esta.
      const [upd] = (await pool.execute(
        "UPDATE carteiroDoCliente SET estado = 'reservado', canal = ?, porque = NULL, decididoEm = UTC_TIMESTAMP() WHERE chave = ? AND modo = ? AND estado = 'nao'",
        [d.canal, chave, modo],
      )) as [{ affectedRows?: number }, unknown];
      if (!upd || Number(upd.affectedRows ?? 0) !== 1) return { modo, estado: "duplicado" };
    }
    for (const canal of [d.canal, ...d.depois]) {
      if (await enviarPeloCanal(canal, contacto, carta.textos, carta.pedidoId)) {
        await pool.execute("UPDATE carteiroDoCliente SET estado = 'enviado', canal = ?, enviadoEm = UTC_TIMESTAMP() WHERE chave = ? AND modo = ?", [
          canal,
          chave,
          modo,
        ]);
        return { modo, estado: "enviado", canal };
      }
    }
    await pool.execute("DELETE FROM carteiroDoCliente WHERE chave = ? AND modo = ? AND estado = 'reservado'", [chave, modo]);
    return { modo, estado: "falhou" };
  } catch (e) {
    console.error("[carteiro]", carta.rotina, e instanceof Error ? e.message : e);
    return { modo: modoForcado ?? "ensaio", estado: "falhou" };
  }
}

export type PainelDoCarteiro = {
  rotinas: Array<{ rotina: RotinaDoCarteiro; modo: ModoDaRotina; contas: ContasDoEnsaio | null }>;
};

/** Para as Configs: o modo de cada rotina e as contas do ensaio dos últimos `dias`. Só leitura. */
export async function painelDoCarteiro(dias = 7): Promise<PainelDoCarteiro> {
  const pool = await tabela();
  const [rows] = (await pool.execute(
    `SELECT chave, rotina, modo, estado, contacto, evento, decididoEm, repetidas
       FROM carteiroDoCliente WHERE decididoEm >= UTC_TIMESTAMP() - INTERVAL ? DAY LIMIT 20000`,
    [dias],
  )) as [Array<Record<string, unknown>>, unknown];
  const linhas: LinhaDoCarteiro[] = rows.map((r) => ({
    chave: String(r.chave),
    rotina: String(r.rotina),
    modo: String(r.modo),
    estado: String(r.estado),
    contacto: r.contacto == null ? null : String(r.contacto),
    evento: String(r.evento),
    decididoEm: instanteDaBase((r.decididoEm as string | Date | null) ?? null),
    repetidas: Number(r.repetidas ?? 0),
  }));
  const contas = contasDoEnsaio(linhas);
  const out: PainelDoCarteiro = { rotinas: [] };
  for (const rotina of ROTINAS) {
    out.rotinas.push({ rotina, modo: await modoDaRotina(rotina), contas: contas.find((c) => c.rotina === rotina) ?? null });
  }
  return out;
}
