/**
 * O RESUMO POR SERVIÇO, LIDO DA BASE — d27, 30-11-2026. A conta está em
 * `resumo-por-servico.ts`. SÓ LEITURA: um SELECT, nenhuma escrita.
 *
 * Uma consulta sobre `simulatorOrders` com as negociações agregadas por
 * pedido, só dos que têm algum marco nas últimas 5 semanas (as 4 da conta
 * mais uma de folga). Sem nomes nem telefones.
 */
import { ensureNegociacoesTable, ensureProvidersSchema, ensureSimulatorOrdersTable, getPool } from "@/lib/db";
import { feitoEmDe } from "@/lib/feito-em";
import { comIva, type LinhaDoResumo } from "@/lib/resumo-por-servico";

type Linha = Record<string, unknown>;
type Data = Date | string | null;

export function linhaDoResumo(l: Linha): LinhaDoResumo {
  const n = (v: unknown) => (v == null || v === "" ? null : Number(v));
  const d = (v: unknown) => (v as Data) ?? null;
  const manual = Number(l.concluidoEmManual ?? 0) === 1;
  const concluido = String(l.status ?? "") === "concluido";
  const feito: Data = concluido
    ? manual
      ? d(l.concluidoEm)
      : (feitoEmDe(l as { feitoEm?: Date | string | null }) ?? d(l.confirmadoEm) ?? d(l.concluidoEm))
    : null;
  const valor = n(l.valorDoClienteComIva) ?? comIva(n(l.precoClienteClyon)) ?? comIva(n(l.valorUnicoCliente));
  return {
    id: Number(l.id),
    servico: (l.serviceType as string | null) ?? null,
    status: (l.status as string | null) ?? null,
    criadoEm: d(l.createdAt),
    propostaEm: d(l.propostaEnviadaEm) ?? d(l.valorUnicoEm),
    aceiteEm: d(l.precoAceiteEm) ?? d(l.contratadaEm),
    fechadoEm: d(l.motivoDoFechoEm),
    motivoDoFecho: (l.motivoDoFecho as string | null) ?? null,
    feitoEm: feito,
    confirmadoEm: d(l.confirmadoEm),
    pagoEm: d(l.pagoEm),
    contratadaEm: d(l.contratadaEm),
    trabalhoEnviadoEm: d(l.execucaoEnviadaEm),
    clienteDisseQuePagouEm: d(l.clienteDisseQuePagouEm),
    valorComIva: valor,
    deTeste: Number(l.feitoPorTeste ?? 0) === 1 || Number(l.soDeTeste ?? 0) === 1,
  };
}

export async function linhasDoResumo(): Promise<LinhaDoResumo[]> {
  await Promise.all([ensureSimulatorOrdersTable(), ensureNegociacoesTable(), ensureProvidersSchema()]);
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [rows] = (await pool.query(
    `SELECT o.id, o.serviceType, o.status, o.createdAt, o.propostaEnviadaEm, o.valorUnicoEm,
            o.precoAceiteEm, o.motivoDoFecho, o.motivoDoFechoEm, o.concluidoEm, o.concluidoEmManual,
            o.valorDoClienteComIva, o.precoClienteClyon, o.valorUnicoCliente,
            c.contratadaEm, c.execucaoEnviadaEm, c.confirmadoEm, c.clienteDisseQuePagouEm, c.pagoEm,
            n.feitoEm, c.feitoPorTeste, c.soDeTeste
       FROM simulatorOrders o
       LEFT JOIN (
         SELECT x.pedidoId,
                MAX(CASE WHEN x.confirmadoEm IS NOT NULL THEN x.id END) AS negociacaoId,
                MAX(x.contratadaEm) AS contratadaEm,
                MAX(x.execucaoEnviadaEm) AS execucaoEnviadaEm,
                MAX(x.confirmadoEm) AS confirmadoEm,
                MAX(x.clienteDisseQuePagouEm) AS clienteDisseQuePagouEm,
                MAX(x.pagoEm) AS pagoEm,
                MAX(CASE WHEN x.estado = 'acordada' OR x.confirmadoEm IS NOT NULL
                         THEN COALESCE(p.contaDeTeste, 0) ELSE 0 END) AS feitoPorTeste,
                MIN(COALESCE(p.contaDeTeste, 0)) AS soDeTeste
           FROM negociacoes x
           LEFT JOIN providers p ON p.id = x.providerId
          GROUP BY x.pedidoId
       ) c ON c.pedidoId = o.id
       LEFT JOIN negociacoes n ON n.id = c.negociacaoId
      WHERE o.createdAt >= UTC_TIMESTAMP() - INTERVAL 5 WEEK
         OR o.propostaEnviadaEm >= UTC_TIMESTAMP() - INTERVAL 5 WEEK
         OR o.precoAceiteEm >= UTC_TIMESTAMP() - INTERVAL 5 WEEK
         OR o.motivoDoFechoEm >= UTC_TIMESTAMP() - INTERVAL 5 WEEK
         OR o.concluidoEm >= UTC_TIMESTAMP() - INTERVAL 5 WEEK
         OR c.contratadaEm >= UTC_TIMESTAMP() - INTERVAL 5 WEEK
         OR c.execucaoEnviadaEm >= UTC_TIMESTAMP() - INTERVAL 5 WEEK
         OR c.confirmadoEm >= UTC_TIMESTAMP() - INTERVAL 5 WEEK
         OR c.clienteDisseQuePagouEm >= UTC_TIMESTAMP() - INTERVAL 5 WEEK
         OR c.pagoEm >= UTC_TIMESTAMP() - INTERVAL 5 WEEK
      LIMIT 20000`,
  )) as [Linha[], unknown];
  return rows.map(linhaDoResumo);
}
