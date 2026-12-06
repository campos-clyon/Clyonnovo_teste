import { getPool } from "./db";
import { lerForma } from "./forma-de-pagamento";
import { contratadasNoNovoModelo } from "./novo-modelo-no-servidor";
import { negociacoesPagasComDetalhe } from "./pagamentos-na-base";
import { eParaTransferir } from "./por-transferir";

/**
 * AS NEGOCIAÇÕES QUE A CLYON TEM MESMO DE TRANSFERIR, confirmadas desde `desde`
 * — d236 (06-12-2026). A conta do selo das Finanças: as mesmas linhas que o
 * cartão «Por transferir» soma (`eParaTransferir`, o monte «por_pagar» das
 * Carteiras), lidas com as mesmas consultas da lista. Um trabalho que o
 * cliente pagou ao parceiro (modelo de 15-11), pago em mão, ou à espera do
 * pagamento do cliente nunca entra.
 *
 * Se a leitura do modelo falhar, lança: quem chama (`contarNovidades`) apanha e
 * não acende o selo — mais vale um selo apagado que um alarme falso.
 */
export async function porTransferirDesde(desde: Date): Promise<number[]> {
  const pool = await getPool();
  if (!pool) return [];
  const [linhas] = (await pool.execute(
    `SELECT n.id AS negociacaoId, n.formaDePagamento, n.ofertaClyon,
            n.confirmadoEm, n.execucaoEnviadaEm, n.provaJson, n.pagoEm,
            n.createdAt AS negociacaoCriadaEm, o.createdAt AS pedidoCriadoEm
       FROM negociacoes n
       JOIN providers p ON p.id = n.providerId AND p.isClyon = 0
       LEFT JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.estado = 'acordada'
        AND n.valorAcordado IS NOT NULL
        AND n.confirmadoEm IS NOT NULL
        AND n.pagoEm IS NULL
        AND n.confirmadoEm > ?`,
    [desde],
  )) as [Array<Record<string, unknown>>, unknown];
  if (linhas.length === 0) return [];

  const recebidos = await negociacoesPagasComDetalhe(
    linhas.filter((l) => lerForma(l.formaDePagamento as string | null) !== "dinheiro").map((l) => Number(l.negociacaoId)),
  );
  const doNovoModelo = await contratadasNoNovoModelo(
    linhas.map((l) => ({
      id: Number(l.negociacaoId),
      ofertaClyon: l.ofertaClyon,
      pedidoCriadoEm: (l.pedidoCriadoEm as Date | string | null) ?? null,
      estado: "acordada",
      execucaoEnviadaEm: l.execucaoEnviadaEm,
      provaJson: l.provaJson,
      confirmadoEm: l.confirmadoEm,
      pagoEm: l.pagoEm,
    })),
  );
  return linhas.filter((l) => eParaTransferir(l, { recebidos, doNovoModelo })).map((l) => Number(l.negociacaoId));
}
