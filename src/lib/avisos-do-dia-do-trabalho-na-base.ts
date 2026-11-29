/**
 * OS AVISOS DO DIA DO TRABALHO, NA BASE E NOS CANAIS — d149 (29-11-2026). As
 * portas de `avisos-do-dia-do-trabalho.ts`:
 *
 *  - o lembrete reserva-se em `lembretesDeAgenda` (a tabela do lembrete de
 *    sempre, um por trabalho e por dia — o mesmo índice, para o dia da mudança
 *    não levar dois);
 *  - a pergunta do «Está feito?» e a passagem à equipa em
 *    `avisosDoDiaDoTrabalho`, um UPDATE «… IS NULL» por etapa: a mesma etapa
 *    nunca sai duas vezes, nem com duas passagens ao mesmo tempo;
 *  - `correrOsAvisosDoDiaDoTrabalho` (a passagem do assistente, de 10 em 10 min);
 *  - `trabalhosSemEstaFeitoParaAMesa` (a linha no «Trabalhos com a data passada»).
 *
 * O parceiro recebe pelo canal dos avisos: o WhatsApp dos avisos (o
 * interruptor «Avisar o profissional» e a vontade dele — o «parar» desliga-a)
 * e a app Pro. Contas de teste fora.
 */

import type { Pool } from "mysql2/promise";
import { appendOrderHistory, assistentePode, ensureNegociacoesTable, ensureSimulatorOrdersTable, fecharLembrete, getPool, reservarLembrete } from "./db";
import { nomeDeTeste } from "./aviso-aos-profissionais";
import { correrOsAvisosDoDia, chaveDoDia, type EtapasDoDepois, type TipoDoAviso, type TrabalhoDoDia } from "./avisos-do-dia-do-trabalho";

export const SQL_DA_TABELA_DOS_AVISOS_DO_DIA = `CREATE TABLE IF NOT EXISTS avisosDoDiaDoTrabalho (
    negociacaoId  INT NOT NULL,
    dia           VARCHAR(10) NOT NULL,
    pedidoId      INT NOT NULL,
    providerId    INT NULL DEFAULT NULL,
    depoisEm      DATETIME NULL DEFAULT NULL,
    equipaEm      DATETIME NULL DEFAULT NULL,
    criadoEm      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (negociacaoId, dia),
    KEY idxPedido (pedidoId)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let pronta = false;

async function base(): Promise<Pool> {
  const p = await getPool();
  if (!p) throw new Error("[avisos-do-dia] base de dados indisponível");
  if (!pronta) {
    await ensureNegociacoesTable();
    await ensureSimulatorOrdersTable();
    await p.execute(SQL_DA_TABELA_DOS_AVISOS_DO_DIA);
    pronta = true;
  }
  return p;
}

const COLUNA: Record<TipoDoAviso, string> = { depois: "depoisEm", equipa: "equipaEm" };

/** Os contratados por fazer, com o dia marcado perto de hoje (ou em vários dias), de pedidos vivos. */
async function contratadosComDia(pool: Pool): Promise<TrabalhoDoDia[]> {
  const [rows] = (await pool.execute(
    `SELECT n.id AS negociacaoId, n.pedidoId, n.providerId, n.dataCombinada,
            o.diasDoTrabalhoJson, o.serviceType, o.city,
            p.name AS parceiro, p.phone AS telefoneParceiro, p.email AS emailParceiro, p.whatsappAvisos,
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
        AND (n.dataCombinada BETWEEN DATE_SUB(UTC_TIMESTAMP(), INTERVAL 3 DAY) AND DATE_ADD(UTC_TIMESTAMP(), INTERVAL 2 DAY)
          OR o.diasDoTrabalhoJson IS NOT NULL)
      ORDER BY n.id DESC
      LIMIT 300`,
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.map((r) => ({
    negociacaoId: Number(r.negociacaoId),
    pedidoId: Number(r.pedidoId),
    providerId: Number(r.providerId),
    parceiro: String(r.parceiro ?? "o parceiro"),
    telefoneParceiro: (r.telefoneParceiro as string | null) ?? null,
    emailParceiro: (r.emailParceiro as string | null) ?? null,
    querWhatsApp: Number(r.whatsappAvisos ?? 0) === 1,
    deTeste: Number(r.contaDeTeste ?? 0) === 1 || nomeDeTeste(r.parceiro as string | null),
    servico: (r.serviceType as string | null) ?? null,
    localidade: (r.city as string | null) ?? null,
    dataCombinada: (r.dataCombinada as Date | string | null) ?? null,
    diasDoTrabalhoJson: (r.diasDoTrabalhoJson as string | null) ?? null,
    feito: false,
  }));
}

async function etapasDe(pool: Pool, chaves: string[]): Promise<Map<string, EtapasDoDepois>> {
  const m = new Map<string, EtapasDoDepois>();
  const ids = [...new Set(chaves.map((c) => Number(c.split(":")[0])).filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) return m;
  const [rows] = (await pool.execute(
    `SELECT negociacaoId, dia, depoisEm, equipaEm FROM avisosDoDiaDoTrabalho WHERE negociacaoId IN (${ids.map(() => "?").join(",")})`,
    ids,
  )) as [Array<Record<string, unknown>>, unknown];
  for (const r of rows) {
    m.set(chaveDoDia(Number(r.negociacaoId), String(r.dia)), {
      depoisEm: (r.depoisEm as Date | null) ?? null,
      equipaEm: (r.equipaEm as Date | null) ?? null,
    });
  }
  return m;
}

async function reservar(pool: Pool, t: TrabalhoDoDia, dia: string, tipo: TipoDoAviso): Promise<boolean> {
  await pool.execute("INSERT IGNORE INTO avisosDoDiaDoTrabalho (negociacaoId, dia, pedidoId, providerId) VALUES (?, ?, ?, ?)", [
    t.negociacaoId,
    dia,
    t.pedidoId,
    t.providerId,
  ]);
  const col = COLUNA[tipo];
  const [u] = (await pool.execute(
    `UPDATE avisosDoDiaDoTrabalho SET ${col} = UTC_TIMESTAMP() WHERE negociacaoId = ? AND dia = ? AND ${col} IS NULL`,
    [t.negociacaoId, dia],
  )) as [{ affectedRows?: number }, unknown];
  return Number(u.affectedRows ?? 0) === 1;
}

async function ligacao(t: { negociacaoId: number }): Promise<string> {
  const { urlDeAccao } = await import("./url-do-site");
  const { ligacaoDoPedidoNoPainel } = await import("./evento-na-agenda-do-profissional");
  return ligacaoDoPedidoNoPainel(t.negociacaoId, urlDeAccao().replace(/\/+$/, ""));
}

/** A quem e como: o que o envio ao parceiro precisa de saber. */
export type ParceiroDosAvisos = Pick<TrabalhoDoDia, "negociacaoId" | "pedidoId" | "telefoneParceiro" | "emailParceiro" | "querWhatsApp">;

/**
 * Ao parceiro: o WhatsApp dos avisos (o interruptor e a vontade dele) e a app
 * Pro. Os canais por onde saiu. d159: também o aviso dos trabalhos sobrepostos.
 */
export async function enviarAoParceiroPelosAvisos(
  t: ParceiroDosAvisos,
  texto: string,
  titulo: string,
  push: { tag: string; tipo: string },
): Promise<string[]> {
  const canais: string[] = [];
  const { enviarAvisoWhatsApp, telemovelParaWhatsApp } = await import("./whatsapp-cloud");
  const telemovel = telemovelParaWhatsApp(t.telefoneParceiro);
  if (telemovel && t.querWhatsApp && (await assistentePode("avisar_profissional").catch(() => false))) {
    if (await enviarAvisoWhatsApp(telemovel, texto).catch(() => false)) canais.push("whatsapp");
  }
  if (t.emailParceiro) {
    const { sendPushToUser } = await import("./webpush");
    const linhas = texto.replace(/^CLYON · /, "").split("\n");
    const n = await sendPushToUser(
      t.emailParceiro,
      {
        title: titulo,
        body: linhas[0],
        url: linhas[1] ?? (await ligacao(t)),
        tag: push.tag,
        pedidoId: t.pedidoId,
        negociacaoId: t.negociacaoId,
        tipo: push.tipo,
      },
      "pro",
    ).catch(() => 0);
    if (n > 0) canais.push("app");
  }
  return canais;
}

function enviarAoParceiro(t: TrabalhoDoDia, texto: string, titulo: string, tipo: "lembrete" | "depois"): Promise<string[]> {
  return enviarAoParceiroPelosAvisos(t, texto, titulo, {
    tag: `${tipo === "lembrete" ? "lembrete-do-trabalho" : "esta-feito"}-${t.negociacaoId}`,
    tipo: tipo === "lembrete" ? "lembrete_do_trabalho" : "esta_feito",
  });
}

/**
 * A PASSAGEM (de 10 em 10 minutos, na do assistente): os lembretes 2 h antes,
 * o «Já está feito?» depois da hora e a equipa no dia seguinte. Nunca lança.
 */
export async function correrOsAvisosDoDiaDoTrabalho(agora: Date = new Date()): Promise<{ linhas: string[] }> {
  try {
    const pool = await base();
    const ligacoes = new Map<number, string>();
    const trabalhos = await contratadosComDia(pool);
    for (const t of trabalhos) ligacoes.set(t.negociacaoId, await ligacao(t));
    return await correrOsAvisosDoDia({
      agora,
      trabalhos: async () => trabalhos,
      etapas: (chaves) => etapasDe(pool, chaves),
      reservarLembrete: (t, dia) => reservarLembrete(t.negociacaoId, dia),
      reservar: (t, dia, tipo) => reservar(pool, t, dia, tipo),
      ligacao: (t) => ligacoes.get(t.negociacaoId) ?? "",
      enviarAoParceiro: async (t, texto, titulo, tipo, dia) => {
        const canais = await enviarAoParceiro(t, texto, titulo, tipo);
        // O lembrete fica fechado na tabela de sempre: saiu, ou porque não saiu.
        if (tipo === "lembrete") await fecharLembrete(t.negociacaoId, dia, canais.length ? null : "nao saiu").catch(() => {});
        return canais;
      },
      historico: async (pedidoId, linha) => {
        await appendOrderHistory(pedidoId, { type: "note", by: null, message: linha });
      },
    });
  } catch (e) {
    console.error("[avisos-do-dia] a passagem falhou:", e instanceof Error ? e.message : e);
    return { linhas: [] };
  }
}

/** Os trabalhos que passaram à equipa e continuam sem «Está feito» — só números, para a Mesa. */
export async function trabalhosSemEstaFeitoParaAMesa(): Promise<Array<{ pedidoId: number; desde: string }>> {
  const pool = await base();
  const [rows] = (await pool.execute(
    `SELECT a.pedidoId, MAX(a.equipaEm) AS desde
       FROM avisosDoDiaDoTrabalho a
       JOIN negociacoes n ON n.id = a.negociacaoId
       JOIN simulatorOrders o ON o.id = a.pedidoId
      WHERE a.equipaEm IS NOT NULL
        AND n.estado = 'acordada'
        AND n.execucaoEnviadaEm IS NULL AND n.confirmadoEm IS NULL AND n.feitoEm IS NULL
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'concluido', 'arquivado', 'rejeitado'))
      GROUP BY a.pedidoId
      ORDER BY a.pedidoId DESC
      LIMIT 200`,
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.map((r) => ({
    pedidoId: Number(r.pedidoId),
    desde: r.desde instanceof Date ? r.desde.toISOString() : String(r.desde ?? ""),
  }));
}

