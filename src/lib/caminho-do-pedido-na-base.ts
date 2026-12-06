/**
 * O CAMINHO DO PEDIDO, LIDO DA BASE — d197-F0. A conta está em `caminho-do-pedido.ts`.
 *
 * Só leitura: três consultas numa ligação (os pedidos do período com o resumo
 * das negociações, as passagens à equipa do período), e o resultado guardado
 * 5 minutos no processo, como o desempenho.
 */
import { ensureNegociacoesTable, ensureProvidersSchema, ensureSimulatorOrdersTable, getPool } from "@/lib/db";
import { origemDoPedido } from "@/lib/acesso";
import { instanteDaBase } from "@/lib/hora-de-lisboa";
import { eContaDeTeste } from "@/lib/perfil-publico-do-profissional";
import { caminhoDoPedido, type CaminhoDoPedido, type LinhaDoCaminho } from "@/lib/caminho-do-pedido";
import { contarPassagens, type LinhaDePassagem } from "@/lib/motivos-de-passagem";
import { aoClienteEm, temposDasPropostas, type TemposDasPropostas } from "@/lib/tempos-das-propostas";

type Linha = Record<string, unknown>;
const CACHE_MS = 5 * 60 * 1000;
let cache: { em: number; dias: number; valor: CaminhoComPassagens } | null = null;

export type CaminhoComPassagens = CaminhoDoPedido & {
  passagens: ReturnType<typeof contarPassagens>;
  passagensTotal: number;
  /** d239 (R1): a 1.ª proposta e as propostas no cliente, em horas de atendimento, e a conversão por esse tempo. */
  tempos: TemposDasPropostas;
};

const data = (v: unknown) => instanteDaBase((v as string | Date | null) ?? null);
const sim = (v: unknown) => Number(v ?? 0) > 0;

/** Uma linha da consulta → a linha da conta. Pura, para os testes. */
export function linhaDoCaminho(l: Linha, passagensPorTelefone: ReadonlyMap<string, Date[]>): LinhaDoCaminho {
  const criadoEm = data(l.createdAt);
  const tel = String(l.contactPhone ?? "").replace(/\D/g, "").slice(-9);
  const passagens = tel.length === 9 && criadoEm ? (passagensPorTelefone.get(tel) ?? []).filter((d) => d >= criadoEm).length : 0;
  const parceirosEm = data(l.parceirosEm);
  const adjudicadoEm = data(l.adjudicadoEm);
  const diaEm = data(l.diaEm);
  const feitoEm = data(l.feitoEm);
  const pagoEm = data(l.pagoEm);
  const avaliadoEm = data(l.avaliadoEm);
  // d239: a hora da 1.ª proposta de um parceiro e das propostas no cliente (`tempos-das-propostas.ts`).
  const propostaEm = l.primeiraPropostaEm instanceof Date ? l.primeiraPropostaEm : null;
  const aoClienteNoPedido = l.aoClienteEm instanceof Date ? l.aoClienteEm : null;
  return {
    id: Number(l.id),
    criadoEm,
    origem: origemDoPedido(typeof l.rawOrderJson === "string" ? l.rawOrderJson : null).label,
    deTeste: sim(l.soDeTeste) || eContaDeTeste(typeof l.contactName === "string" ? l.contactName : null),
    chegou: {
      parceiros: parceirosEm != null,
      proposta: sim(l.comProposta),
      aoCliente: sim(l.aoCliente),
      aceite: sim(l.aceite),
      adjudicado: sim(l.adjudicado),
      dia: diaEm != null,
      feito: feitoEm != null,
      pago: pagoEm != null,
      avaliado: avaliadoEm != null,
    },
    em: { parceiros: parceirosEm, proposta: propostaEm, aoCliente: aoClienteNoPedido, adjudicado: adjudicadoEm, dia: diaEm, feito: feitoEm, pago: pagoEm, avaliado: avaliadoEm },
    passagens,
  };
}

export async function caminhoDoPedidoDaBase(dias = 30): Promise<CaminhoComPassagens> {
  if (cache && cache.dias === dias && Date.now() - cache.em < CACHE_MS) return cache.valor;
  await Promise.all([ensureSimulatorOrdersTable(), ensureNegociacoesTable(), ensureProvidersSchema()]);
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  try {
    const [pedidos] = (await conn.query(
      `SELECT o.id, o.createdAt, o.contactName, o.contactPhone, o.rawOrderJson,
              o.propostaEnviadaEm, o.valorUnicoEm, o.precoAceiteEm, n.*
         FROM simulatorOrders o
         LEFT JOIN (
           SELECT x.pedidoId,
                  MIN(x.createdAt) AS parceirosEm,
                  MAX(CASE WHEN x.valorAcordado IS NOT NULL THEN 1 ELSE 0 END) AS comProposta,
                  MAX(CASE WHEN x.vistoPeloClienteEm IS NOT NULL THEN 1 ELSE 0 END) AS vistoPeloCliente,
                  MAX(CASE WHEN x.estado IN ('aguarda_contratacao', 'acordada') OR x.contratadaEm IS NOT NULL THEN 1 ELSE 0 END) AS aceite,
                  MAX(CASE WHEN x.estado = 'acordada' OR x.contratadaEm IS NOT NULL THEN 1 ELSE 0 END) AS adjudicado,
                  MIN(x.contratadaEm) AS adjudicadoEm,
                  MIN(x.dataCombinada) AS diaEm,
                  MIN(COALESCE(x.feitoEm, x.execucaoEnviadaEm)) AS feitoEm,
                  MIN(COALESCE(x.pagoEm, x.parceiroConfirmouEm, x.clientePagaAClyonEm)) AS pagoEm,
                  MIN(x.avaliadoEm) AS avaliadoEm,
                  MIN(COALESCE(p.contaDeTeste, 0)) AS soDeTeste
             FROM negociacoes x
             LEFT JOIN providers p ON p.id = x.providerId
            GROUP BY x.pedidoId
         ) n ON n.pedidoId = o.id
        WHERE o.createdAt >= UTC_TIMESTAMP() - INTERVAL ? DAY
        LIMIT 20000`,
      [dias],
    )) as [Linha[], unknown];

    let passagens: Array<LinhaDePassagem & { telefone: string; criadoEm: unknown }> = [];
    try {
      const [rows] = (await conn.query(
        `SELECT telefone, codigo, quem, criadoEm FROM passagensAEquipa
          WHERE criadoEm >= UTC_TIMESTAMP() - INTERVAL ? DAY LIMIT 20000`,
        [dias],
      )) as [Array<LinhaDePassagem & { telefone: string; criadoEm: unknown }>, unknown];
      passagens = rows;
    } catch {
      /* o diário ainda não existe (nasce com a primeira passagem): sem passagens */
    }
    const porTelefone = new Map<string, Date[]>();
    for (const p of passagens) {
      const t = String(p.telefone ?? "").replace(/\D/g, "").slice(-9);
      const d = data(p.criadoEm);
      if (t.length === 9 && d) porTelefone.set(t, [...(porTelefone.get(t) ?? []), d]);
    }
    // d239: as propostas dos parceiros (não só o valorAcordado), a mesma leitura do «Caminho dos pedidos» dos Leads.
    const { propostasDosPedidosDaBase } = await import("@/lib/tempos-das-propostas-na-base");
    const propostas = await propostasDosPedidosDaBase(dias).catch(() => new Map());
    const linhas = pedidos.map((l) => {
      const pp = propostas.get(Number(l.id));
      const aoCliente = aoClienteEm(data(l.propostaEnviadaEm), data(l.valorUnicoEm), pp?.vistoPeloClienteEm ?? null);
      return linhaDoCaminho(
        {
          ...l,
          comProposta: sim(l.comProposta) || pp?.comPropostas ? 1 : 0,
          primeiraPropostaEm: pp?.primeiraPropostaEm ?? null,
          aoClienteEm: aoCliente,
          aoCliente: sim(l.vistoPeloCliente) || l.propostaEnviadaEm != null || l.valorUnicoEm != null ? 1 : 0,
          // O valor único aceite (d39) também é um aceite.
          aceite: sim(l.aceite) || l.precoAceiteEm != null ? 1 : 0,
        },
        porTelefone,
      );
    });
    const valor: CaminhoComPassagens = {
      ...caminhoDoPedido(linhas, dias),
      passagens: contarPassagens(passagens),
      passagensTotal: passagens.length,
      tempos: temposDasPropostas(
        linhas
          .filter((l) => !l.deTeste)
          .map((l) => ({
            id: l.id,
            criadoEm: l.criadoEm,
            primeiraPropostaEm: l.em.proposta ?? null,
            aoClienteEm: l.em.aoCliente ?? null,
            contratado: Boolean(l.chegou.aceite || l.chegou.adjudicado || l.chegou.feito || l.chegou.pago),
            concluido: Boolean(l.chegou.feito || l.chegou.pago),
          })),
      ),
    };
    cache = { em: Date.now(), dias, valor };
    return valor;
  } finally {
    conn.release();
  }
}
