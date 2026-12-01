import { ensureNegociacoesTable, getPool } from "./db";
import { dividasDoProfissional } from "./cobrancas-na-base";
import { garantirTabelaDasCobrancas } from "./marcas-da-divida-na-base";
import { agoraDoModelo } from "./relogio-do-modelo";
import { porqueNaoAssume, type PorqueNaoAssume } from "./iva-da-taxa-assumido";

/**
 * A ESCRITA DO «A CLYON ASSUME O IVA DA TAXA» — d188 (CEO e dono, 01-12-2026).
 * A regra é `iva-da-taxa-assumido.ts`; a conta, `taxaAPassarAClyon` com a marca.
 *
 * Lê a dívida como a carteira do parceiro a lê (`dividasDoProfissional` — a
 * mesma das Carteiras, de «A receber dos profissionais» e da referência), decide
 * pela regra e grava a marca numa transacção, com a negociação presa e o IVA
 * ainda por marcar como pago. Não paga, não cobra, não envia nada a ninguém.
 * Nada se apaga: as três colunas só se acrescentam.
 */

type Linha = Record<string, unknown>;

export { ivaDaTaxaAssumidoDe } from "./iva-da-taxa-assumido-lido";

export type ContaDoIvaAssumido = { total: number; iva: number; comissao: number };

export type ResultadoDoIvaAssumido =
  | {
      ok: true;
      pedidoId: number | null;
      providerId: number;
      antes: ContaDoIvaAssumido;
      depois: ContaDoIvaAssumido;
    }
  | { ok: false; porque: PorqueNaoAssume | "nao_existe" | "mudou" };

const arredondar = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export async function assumirOIvaDaTaxa(pedido: {
  negociacaoId: number;
  motivo: string;
  quem: string;
  agora?: Date;
}): Promise<ResultadoDoIvaAssumido> {
  await ensureNegociacoesTable();
  await garantirTabelaDasCobrancas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const agora = pedido.agora ?? new Date();
  const motivo = pedido.motivo.trim();

  const [linhas] = (await pool.execute(
    `SELECT id, pedidoId, providerId, ivaDaTaxaAssumidoPelaClyonEm FROM negociacoes WHERE id = ? LIMIT 1`,
    [pedido.negociacaoId],
  )) as [Linha[], unknown];
  const n = linhas[0];
  if (!n || n.providerId == null) return { ok: false, porque: "nao_existe" };
  const providerId = Number(n.providerId);

  // A dívida como a carteira dele a lê — o modelo, as partes e o que vale cada uma.
  const doParceiro = await dividasDoProfissional(providerId, agoraDoModelo());
  const d = doParceiro.find((x) => x.negociacaoId === pedido.negociacaoId && x.acertoDaFolhaFinal !== true) ?? null;
  const ivaDaParte = d?.partes?.find((p) => p.parte === "iva") ?? null;
  const porque = !d
    ? (porqueNaoAssume({ novoModelo: true, assumidoEm: n.ivaDaTaxaAssumidoPelaClyonEm, ivaDaTaxa: 1, parteDoIva: null }, motivo) ??
      "sem_divida")
    : porqueNaoAssume(
        {
          novoModelo: d.novoModelo === true,
          trabalhoClyonEmMao: d.trabalhoClyonEmMao === true,
          assumidoEm: n.ivaDaTaxaAssumidoPelaClyonEm,
          ivaDaTaxa: d.ivaDaDivida ?? d.iva,
          // Uma dívida já fechada (referência, abatimento) dá a parte do IVA como paga.
          parteDoIva: ivaDaParte ? { paga: ivaDaParte.paga } : d.paga ? { paga: true } : null,
        },
        motivo,
      );
  if (porque || !d) return { ok: false, porque: porque ?? "sem_divida" };
  const antes: ContaDoIvaAssumido = {
    total: arredondar(d.totalDaDivida ?? d.total),
    iva: arredondar(d.ivaDaDivida ?? d.iva),
    comissao: arredondar(d.comissaoDaDivida ?? d.comissao),
  };

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [presa] = (await conn.execute(
      "SELECT ivaDaTaxaAssumidoPelaClyonEm FROM negociacoes WHERE id = ? LIMIT 1 FOR UPDATE",
      [pedido.negociacaoId],
    )) as [Linha[], unknown];
    if (!presa[0]) {
      await conn.rollback();
      return { ok: false, porque: "nao_existe" };
    }
    if (presa[0].ivaDaTaxaAssumidoPelaClyonEm != null) {
      await conn.rollback();
      return { ok: false, porque: "ja_assumido" };
    }
    // O IVA não pode ter sido marcado como pago entretanto (quem chega em segundo lê o que o primeiro deixou).
    const [marcas] = (await conn.execute(
      "SELECT COUNT(*) AS n FROM cobrancasAoProfissional WHERE negociacaoId = ? AND parte = 'iva' AND activa = 1",
      [pedido.negociacaoId],
    )) as [Linha[], unknown];
    if (Number(marcas[0]?.n ?? 0) > 0) {
      await conn.rollback();
      return { ok: false, porque: "iva_ja_pago" };
    }
    const [r] = (await conn.execute(
      `UPDATE negociacoes
          SET ivaDaTaxaAssumidoPelaClyonEm = ?, ivaDaTaxaAssumidoPelaClyonPor = ?, ivaDaTaxaAssumidoPelaClyonMotivo = ?
        WHERE id = ? AND ivaDaTaxaAssumidoPelaClyonEm IS NULL`,
      [agora, pedido.quem.slice(0, 120), motivo.slice(0, 300), pedido.negociacaoId],
    )) as [{ affectedRows?: number }, unknown];
    if (Number(r?.affectedRows ?? 0) !== 1) {
      await conn.rollback();
      return { ok: false, porque: "mudou" };
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }

  // O depois, lido pela mesma conta da carteira (já com a marca): nunca uma conta à parte.
  const depoisLido = (await dividasDoProfissional(providerId, agoraDoModelo())).find(
    (x) => x.negociacaoId === pedido.negociacaoId && x.acertoDaFolhaFinal !== true,
  );
  const depois: ContaDoIvaAssumido = depoisLido
    ? {
        total: arredondar(depoisLido.totalDaDivida ?? depoisLido.total),
        iva: arredondar(depoisLido.ivaDaDivida ?? depoisLido.iva),
        comissao: arredondar(depoisLido.comissaoDaDivida ?? depoisLido.comissao),
      }
    : { total: antes.comissao, iva: 0, comissao: antes.comissao };
  return {
    ok: true,
    pedidoId: n.pedidoId != null ? Number(n.pedidoId) : null,
    providerId,
    antes,
    depois,
  };
}
