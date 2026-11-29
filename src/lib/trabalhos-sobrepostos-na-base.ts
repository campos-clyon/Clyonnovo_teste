/**
 * TRABALHOS SOBREPOSTOS, NA BASE E NOS CANAIS — d159 (29-11-2026). As portas
 * de `trabalhos-sobrepostos.ts`:
 *
 *  - os dias marcados, por fazer e por começar, de pedidos vivos (o que o
 *    parceiro marcou; num trabalho de vários dias, cada dia);
 *  - a reserva em `avisosDeSobreposicao`, uma linha por par e por horas (um
 *    INSERT IGNORE): o mesmo par com as mesmas horas nunca é avisado duas
 *    vezes, nem com duas passagens ao mesmo tempo; com outras horas, é outra
 *    linha;
 *  - o envio pelo canal dos avisos (o WhatsApp dos avisos e a app Pro), o
 *    mesmo dos lembretes da d149.
 *
 * Contas de teste fora. Nunca lança.
 */

import type { Pool } from "mysql2/promise";
import { appendOrderHistory, ensureNegociacoesTable, ensureSimulatorOrdersTable, getPool } from "./db";
import { nomeDeTeste } from "./aviso-aos-profissionais";
import { diasMarcados } from "./avisos-do-dia-do-trabalho";
import { enviarAoParceiroPelosAvisos, type ParceiroDosAvisos } from "./avisos-do-dia-do-trabalho-na-base";
import { assinaturaDoPar, correrOsAvisosDeSobreposicao, type Marcado, type ParSobreposto } from "./trabalhos-sobrepostos";

export const SQL_DA_TABELA_DAS_SOBREPOSICOES = `CREATE TABLE IF NOT EXISTS avisosDeSobreposicao (
    negA        INT NOT NULL,
    negB        INT NOT NULL,
    assinatura  VARCHAR(64) NOT NULL,
    pedidoA     INT NOT NULL,
    pedidoB     INT NOT NULL,
    providerId  INT NULL DEFAULT NULL,
    criadoEm    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (negA, negB, assinatura)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let pronta = false;

async function base(): Promise<Pool> {
  const p = await getPool();
  if (!p) throw new Error("[sobrepostos] base de dados indisponível");
  if (!pronta) {
    await ensureNegociacoesTable();
    await ensureSimulatorOrdersTable();
    await p.execute(SQL_DA_TABELA_DAS_SOBREPOSICOES);
    pronta = true;
  }
  return p;
}

type Contacto = Omit<ParceiroDosAvisos, "negociacaoId" | "pedidoId">;

/** Os dias marcados dos contratados por fazer (próximos 60 dias), sem contas de teste; e o contacto de cada parceiro. */
async function marcadosNaBase(pool: Pool): Promise<{ marcados: Marcado[]; contactos: Map<number, Contacto> }> {
  const [rows] = (await pool.execute(
    `SELECT n.id AS negociacaoId, n.pedidoId, n.providerId, n.dataCombinada,
            o.diasDoTrabalhoJson, o.city,
            p.name AS parceiro, p.phone, p.email, p.whatsappAvisos,
            COALESCE(p.contaDeTeste, 0) AS contaDeTeste
       FROM negociacoes n
       JOIN providers p ON p.id = n.providerId
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.estado = 'acordada'
        AND n.execucaoEnviadaEm IS NULL AND n.confirmadoEm IS NULL AND n.pagoEm IS NULL AND n.feitoEm IS NULL
        AND n.dataCombinada IS NOT NULL
        AND p.isActive = 1
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'concluido', 'arquivado', 'rejeitado'))
        AND o.anonimizadoEm IS NULL
        AND (n.dataCombinada BETWEEN DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY) AND DATE_ADD(UTC_TIMESTAMP(), INTERVAL 60 DAY)
          OR o.diasDoTrabalhoJson IS NOT NULL)
      ORDER BY n.id DESC
      LIMIT 500`,
  )) as [Array<Record<string, unknown>>, unknown];
  const marcados: Marcado[] = [];
  const contactos = new Map<number, Contacto>();
  for (const r of rows) {
    if (Number(r.contaDeTeste ?? 0) === 1 || nomeDeTeste(r.parceiro as string | null)) continue;
    const providerId = Number(r.providerId);
    contactos.set(providerId, {
      telefoneParceiro: (r.phone as string | null) ?? null,
      emailParceiro: (r.email as string | null) ?? null,
      querWhatsApp: Number(r.whatsappAvisos ?? 0) === 1,
    });
    for (const d of diasMarcados({ dataCombinada: (r.dataCombinada as Date | string | null) ?? null, diasDoTrabalhoJson: (r.diasDoTrabalhoJson as string | null) ?? null })) {
      marcados.push({
        negociacaoId: Number(r.negociacaoId),
        pedidoId: Number(r.pedidoId),
        providerId,
        inicio: d.inicio,
        localidade: (r.city as string | null) ?? null,
      });
    }
  }
  return { marcados, contactos };
}

async function reservar(pool: Pool, p: ParSobreposto): Promise<boolean> {
  const { negA, negB, assinatura } = assinaturaDoPar(p);
  const [r] = (await pool.execute(
    "INSERT IGNORE INTO avisosDeSobreposicao (negA, negB, assinatura, pedidoA, pedidoB, providerId) VALUES (?, ?, ?, ?, ?, ?)",
    [negA, negB, assinatura, p.a.pedidoId, p.b.pedidoId, p.a.providerId],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r.affectedRows ?? 0) === 1;
}

/**
 * A PASSAGEM (de 10 em 10 minutos, na do assistente): os avisos de trabalhos
 * sobrepostos ao parceiro. Nunca lança.
 */
export async function correrOsAvisosDeSobreposicaoNaBase(agora: Date = new Date()): Promise<{ linhas: string[] }> {
  try {
    const pool = await base();
    const { marcados, contactos } = await marcadosNaBase(pool);
    const r = await correrOsAvisosDeSobreposicao({
      agora,
      marcados: async () => marcados,
      reservar: (p) => reservar(pool, p),
      enviarAoParceiro: async (p, texto, titulo) => {
        const c = contactos.get(p.a.providerId);
        if (!c) return [];
        const { negA, negB } = assinaturaDoPar(p);
        return enviarAoParceiroPelosAvisos({ ...c, negociacaoId: p.a.negociacaoId, pedidoId: p.a.pedidoId }, texto, titulo, {
          tag: `sobrepostos-${negA}-${negB}`,
          tipo: "trabalhos_sobrepostos",
        });
      },
      historico: async (pedidoId, linha) => {
        await appendOrderHistory(pedidoId, { type: "note", by: null, message: linha });
      },
    });
    return { linhas: r.linhas };
  } catch (e) {
    console.error("[sobrepostos] a passagem falhou:", e instanceof Error ? e.message : e);
    return { linhas: [] };
  }
}
