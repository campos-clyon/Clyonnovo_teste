/**
 * O LEMBRETE DO DIA AO CLIENTE, NA BASE — d159 (29-11-2026). As regras e o
 * texto estão em `lembrete-do-dia-ao-cliente.ts`.
 *
 *  - `lembreteDoDiaAoCliente` — UMA linha por trabalho e por dia marcado (a
 *    reserva, um INSERT IGNORE: nunca sai duas vezes), com o estado (enviado,
 *    ou porque não saiu);
 *  - o envio pelo WhatsApp da Vitória (`enviarAvisoWhatsApp` com
 *    `semLinguaErrada`: na língua do cliente, pelo tradutor ou pelas traduções
 *    fixas; sem nenhuma, não sai);
 *  - fora: «não contactar», número bloqueado, sem telemóvel português, contas
 *    de teste (o parceiro, ou o cliente com «teste» no nome ou no email).
 *
 * Nunca lança.
 */

import type { Pool } from "mysql2/promise";
import { appendOrderHistory, ensureNegociacoesTable, ensureSimulatorOrdersTable, getPool } from "./db";
import { nomeDeTeste } from "./aviso-aos-profissionais";
import { eDeTeste } from "./lembrete-do-que-falta";
import { telemovelDoClienteNaBase } from "./telemovel-do-cliente-na-base";
import { correrOsLembretesAoCliente, type TrabalhoParaOCliente } from "./lembrete-do-dia-ao-cliente";

export const SQL_DA_TABELA_DO_LEMBRETE_AO_CLIENTE = `CREATE TABLE IF NOT EXISTS lembreteDoDiaAoCliente (
    negociacaoId  INT NOT NULL,
    dia           VARCHAR(10) NOT NULL,
    pedidoId      INT NOT NULL,
    estado        VARCHAR(12) NOT NULL DEFAULT 'a_enviar',
    enviadoEm     DATETIME NULL DEFAULT NULL,
    porque        VARCHAR(160) NULL DEFAULT NULL,
    criadoEm      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (negociacaoId, dia),
    KEY idxPedido (pedidoId)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let pronta = false;

async function base(): Promise<Pool> {
  const p = await getPool();
  if (!p) throw new Error("[lembrete-ao-cliente] base de dados indisponível");
  if (!pronta) {
    await ensureNegociacoesTable();
    await ensureSimulatorOrdersTable();
    await p.execute(SQL_DA_TABELA_DO_LEMBRETE_AO_CLIENTE);
    pronta = true;
  }
  return p;
}

function emailsDeTesteDoAmbiente(): Set<string> {
  return new Set(
    (process.env.EUPAGO_EMAILS_DE_TESTE ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes("@")),
  );
}

/** Os contratados por fazer, com o dia marcado entre hoje e depois de amanhã, de pedidos vivos. */
async function contratados(pool: Pool): Promise<TrabalhoParaOCliente[]> {
  const [rows] = (await pool.execute(
    `SELECT n.id AS negociacaoId, n.pedidoId, n.dataCombinada,
            o.diasDoTrabalhoJson, o.serviceType, o.contactName, o.contactEmail, o.contactPhone,
            p.name AS parceiro, COALESCE(p.contaDeTeste, 0) AS contaDeTeste
       FROM negociacoes n
       JOIN providers p ON p.id = n.providerId
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.estado = 'acordada'
        AND n.execucaoEnviadaEm IS NULL AND n.confirmadoEm IS NULL AND n.pagoEm IS NULL AND n.feitoEm IS NULL
        AND n.dataCombinada IS NOT NULL
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'concluido', 'arquivado', 'rejeitado'))
        AND o.anonimizadoEm IS NULL
        AND n.dataCombinada BETWEEN DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY) AND DATE_ADD(UTC_TIMESTAMP(), INTERVAL 2 DAY)
      ORDER BY n.id DESC
      LIMIT 300`,
  )) as [Array<Record<string, unknown>>, unknown];
  const teste = emailsDeTesteDoAmbiente();
  return Promise.all(rows.map(async (r) => ({
    negociacaoId: Number(r.negociacaoId),
    pedidoId: Number(r.pedidoId),
    servico: (r.serviceType as string | null) ?? null,
    parceiro: String(r.parceiro ?? ""),
    clienteNome: (r.contactName as string | null) ?? null,
    // d219b: o estrangeiro também, quando é o número da conversa.
    telemovel: await telemovelDoClienteNaBase(r.contactPhone as string | null),
    deTeste:
      Number(r.contaDeTeste ?? 0) === 1 ||
      nomeDeTeste(r.parceiro as string | null) ||
      eDeTeste(r.contactName as string | null, r.contactEmail as string | null, teste),
    dataCombinada: (r.dataCombinada as Date | string | null) ?? null,
    diasDoTrabalhoJson: (r.diasDoTrabalhoJson as string | null) ?? null,
    feito: false,
  })));
}

async function reservar(pool: Pool, t: TrabalhoParaOCliente, dia: string): Promise<boolean> {
  const [r] = (await pool.execute("INSERT IGNORE INTO lembreteDoDiaAoCliente (negociacaoId, dia, pedidoId) VALUES (?, ?, ?)", [
    t.negociacaoId,
    dia,
    t.pedidoId,
  ])) as [{ affectedRows?: number }, unknown];
  return Number(r.affectedRows ?? 0) === 1;
}

async function fechar(pool: Pool, t: TrabalhoParaOCliente, dia: string, porqueNaoSaiu: string | null): Promise<void> {
  await pool.execute(
    porqueNaoSaiu
      ? "UPDATE lembreteDoDiaAoCliente SET estado = 'nao', porque = ? WHERE negociacaoId = ? AND dia = ?"
      : "UPDATE lembreteDoDiaAoCliente SET estado = 'enviado', enviadoEm = UTC_TIMESTAMP(), porque = ? WHERE negociacaoId = ? AND dia = ?",
    [porqueNaoSaiu?.slice(0, 160) ?? null, t.negociacaoId, dia],
  );
}

async function porqueNao(pool: Pool, t: TrabalhoParaOCliente): Promise<string | null> {
  if (!t.telemovel) return "sem telemóvel português";
  const { eParaNaoContactar } = await import("./nao-contactar");
  if (await eParaNaoContactar(t.telemovel, { pool }).catch(() => true)) return "o número é para não contactar";
  const db = await import("./db");
  if (await db.numeroBloqueadoWhatsApp(t.telemovel).catch(() => true)) return "o número está bloqueado no WhatsApp";
  return null;
}

/**
 * A PASSAGEM (de 10 em 10 minutos, na do assistente): os lembretes do dia aos
 * clientes. Nunca lança.
 */
export async function correrOsLembretesAoClienteNaBase(agora: Date = new Date()): Promise<{ linhas: string[] }> {
  try {
    const pool = await base();
    const lista = await contratados(pool);
    return await correrOsLembretesAoCliente({
      agora,
      trabalhos: async () => lista,
      reservar: (t, dia) => reservar(pool, t, dia),
      porqueNao: (t) => porqueNao(pool, t),
      enviar: async (t, texto) => {
        const { enviarAvisoWhatsApp } = await import("./whatsapp-cloud");
        return enviarAvisoWhatsApp(t.telemovel as string, texto, { semLinguaErrada: true }).catch(() => false);
      },
      fechar: (t, dia, porque) => fechar(pool, t, dia, porque),
      historico: async (pedidoId, linha) => {
        await appendOrderHistory(pedidoId, { type: "note", by: null, message: linha });
      },
    });
  } catch (e) {
    console.error("[lembrete-ao-cliente] a passagem falhou:", e instanceof Error ? e.message : e);
    return { linhas: [] };
  }
}
