import { getPool, toMySQLDateTime } from "./db";
import type { Ambiente, MetodoDePagamento } from "./eupago";
import type { ParteDoPagamento } from "./parte-do-pagamento";
import { lerParte } from "./parte-do-pagamento";
import { AGRUPADO_AINDA_PODE_SER_PAGO, type EstadoDoAgrupado } from "./pagamento-agrupado";

/**
 * O PAGAMENTO NA CARTEIRA, NA BASE — d167 (CEO e dono, 30-11-2026).
 *
 * Duas tabelas novas, e uma coluna nova em `pagamentos` (`agrupadoId`, em
 * `pagamentos-na-base.ts`). Só acrescentam: nenhuma linha existente muda.
 *
 *   · `pagamentosAgrupados` — o pagamento único: o parceiro, o meio, o total,
 *     a referência (ou o MB WAY), o estado, e quando foi pago. É o fio do
 *     euPago (`identificadorDoAgrupado`).
 *   · `pagamentosAgrupadosItens` — os trabalhos que ele cobre, cada um com o
 *     valor que se lhe reservou ao gerar e, depois de pago, a linha de
 *     `pagamentos` que o pagou (ou porque ficou de fora).
 *
 * As garantias são as mesmas de `pagamentos-na-base.ts`: transições por
 * `UPDATE … WHERE estado IN (…)`, e é o `affectedRows` que diz se pegou; o
 * `trid` com índice único; nada se apaga.
 */

export type PagamentoAgrupado = {
  id: number;
  providerId: number;
  metodo: MetodoDePagamento;
  estado: EstadoDoAgrupado;
  ambiente: Ambiente;
  valor: number;
  nTrabalhos: number;
  referencia: string | null;
  entidade: string | null;
  transacaoId: string | null;
  trid: string | null;
  telemovel: string | null;
  expiraEm: Date | null;
  pagoEm: Date | null;
  valorPago: number | null;
  comissaoEupago: number | null;
  /** Do que entrou, o que pagou trabalhos. */
  aplicado: number | null;
  /** Do que entrou, o que não coube em nenhum trabalho em aberto — crédito do parceiro, à vista. */
  sobra: number | null;
  erro: string | null;
  nota: string | null;
  criadoEm: Date;
};

export type ItemNaBase = {
  id: number;
  agrupadoId: number;
  negociacaoId: number;
  pedidoId: number;
  valor: number;
  parte: ParteDoPagamento;
  estado: "por_aplicar" | "aplicado" | "de_fora";
  valorAplicado: number | null;
  pagamentoId: number | null;
  nota: string | null;
};

let prontas = false;
async function garantirTabelas() {
  if (prontas) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS pagamentosAgrupados (
      id             INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      providerId     INT UNSIGNED NOT NULL,
      metodo         VARCHAR(20) NOT NULL,
      estado         VARCHAR(20) NOT NULL DEFAULT 'pendente',
      ambiente       VARCHAR(10) NOT NULL,
      valor          DECIMAL(10,2) NOT NULL,
      nTrabalhos     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
      referencia     VARCHAR(40) NULL DEFAULT NULL,
      entidade       VARCHAR(20) NULL DEFAULT NULL,
      transacaoId    VARCHAR(80) NULL DEFAULT NULL,
      trid           VARCHAR(60) NULL DEFAULT NULL,
      telemovel      VARCHAR(20) NULL DEFAULT NULL,
      expiraEm       DATETIME NULL DEFAULT NULL,
      pagoEm         DATETIME NULL DEFAULT NULL,
      valorPago      DECIMAL(10,2) NULL DEFAULT NULL,
      comissaoEupago DECIMAL(10,2) NULL DEFAULT NULL,
      aplicado       DECIMAL(10,2) NULL DEFAULT NULL,
      sobra          DECIMAL(10,2) NULL DEFAULT NULL,
      erro           VARCHAR(255) NULL DEFAULT NULL,
      nota           VARCHAR(500) NULL DEFAULT NULL,
      criadoEm       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      actualizadoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_trid (trid),
      KEY idx_parceiro (providerId, estado),
      KEY idx_pendentes (estado, criadoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS pagamentosAgrupadosItens (
      id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      agrupadoId    INT UNSIGNED NOT NULL,
      negociacaoId  INT UNSIGNED NOT NULL,
      pedidoId      INT NOT NULL,
      valor         DECIMAL(10,2) NOT NULL,
      parte         VARCHAR(12) NOT NULL DEFAULT 'trabalho',
      estado        VARCHAR(20) NOT NULL DEFAULT 'por_aplicar',
      valorAplicado DECIMAL(10,2) NULL DEFAULT NULL,
      pagamentoId   INT UNSIGNED NULL DEFAULT NULL,
      nota          VARCHAR(255) NULL DEFAULT NULL,
      UNIQUE KEY uq_item (agrupadoId, negociacaoId),
      KEY idx_negociacao (negociacaoId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  prontas = true;
}

/** O MySQL devolve DECIMAL como texto. */
function numero(v: unknown): number | null {
  if (v == null) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function comoAgrupado(l: Record<string, unknown>): PagamentoAgrupado {
  return {
    id: Number(l.id),
    providerId: Number(l.providerId),
    metodo: String(l.metodo) as MetodoDePagamento,
    estado: String(l.estado) as EstadoDoAgrupado,
    ambiente: String(l.ambiente) as Ambiente,
    valor: numero(l.valor) ?? 0,
    nTrabalhos: Number(l.nTrabalhos ?? 0),
    referencia: (l.referencia as string) ?? null,
    entidade: (l.entidade as string) ?? null,
    transacaoId: (l.transacaoId as string) ?? null,
    trid: (l.trid as string) ?? null,
    telemovel: (l.telemovel as string) ?? null,
    expiraEm: (l.expiraEm as Date) ?? null,
    pagoEm: (l.pagoEm as Date) ?? null,
    valorPago: numero(l.valorPago),
    comissaoEupago: numero(l.comissaoEupago),
    aplicado: numero(l.aplicado),
    sobra: numero(l.sobra),
    erro: (l.erro as string) ?? null,
    nota: (l.nota as string) ?? null,
    criadoEm: l.criadoEm as Date,
  };
}

function comoItem(l: Record<string, unknown>): ItemNaBase {
  const estado = String(l.estado);
  return {
    id: Number(l.id),
    agrupadoId: Number(l.agrupadoId),
    negociacaoId: Number(l.negociacaoId),
    pedidoId: Number(l.pedidoId),
    valor: numero(l.valor) ?? 0,
    parte: lerParte(l.parte),
    estado: estado === "aplicado" || estado === "de_fora" ? estado : "por_aplicar",
    valorAplicado: numero(l.valorAplicado),
    pagamentoId: l.pagamentoId == null ? null : Number(l.pagamentoId),
    nota: (l.nota as string) ?? null,
  };
}

/** Abre o pagamento e os seus trabalhos ANTES de falar com o euPago — o id é o fio do aviso. */
export async function abrirAgrupado(d: {
  providerId: number;
  metodo: MetodoDePagamento;
  ambiente: Ambiente;
  valor: number;
  telemovel: string | null;
  expiraEm: Date | null;
  itens: ReadonlyArray<{ negociacaoId: number; pedidoId: number; valor: number; parte: ParteDoPagamento }>;
}): Promise<number> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = (await conn.execute(
      `INSERT INTO pagamentosAgrupados (providerId, metodo, ambiente, valor, nTrabalhos, telemovel, expiraEm)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        d.providerId,
        d.metodo,
        d.ambiente,
        d.valor,
        d.itens.length,
        d.telemovel ?? null,
        d.expiraEm ? toMySQLDateTime(d.expiraEm) : null,
      ],
    )) as any[];
    const id = Number((r as { insertId?: number })?.insertId ?? 0);
    for (const i of d.itens) {
      await conn.execute(
        `INSERT INTO pagamentosAgrupadosItens (agrupadoId, negociacaoId, pedidoId, valor, parte) VALUES (?, ?, ?, ?, ?)`,
        [id, i.negociacaoId, i.pedidoId, i.valor, i.parte],
      );
    }
    await conn.commit();
    return id;
  } catch (e) {
    try {
      await conn.rollback();
    } catch {
      /* a ligação caiu: o MySQL desfaz sozinho */
    }
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * O euPago aceitou: guarda a referência e SUBSTITUI os outros pendentes do
 * mesmo parceiro — uma referência viva de cada vez. Um substituído continua a
 * poder ser pago (está em `AGRUPADO_AINDA_PODE_SER_PAGO`): se o for, o aviso
 * encontra-o e aplica-o ao que ainda estiver em aberto.
 */
export async function marcarAgrupadoPedido(
  id: number,
  d: { referencia: string; entidade: string | null; transacaoId: string | null },
): Promise<void> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `UPDATE pagamentosAgrupados SET referencia = ?, entidade = ?, transacaoId = ? WHERE id = ? AND estado = 'pendente'`,
    [d.referencia.slice(0, 40), d.entidade?.slice(0, 20) ?? null, d.transacaoId?.slice(0, 80) ?? null, id],
  );
  const [linhas] = (await pool.execute("SELECT providerId FROM pagamentosAgrupados WHERE id = ? LIMIT 1", [id])) as any[];
  const providerId = Number((linhas as Array<{ providerId?: unknown }>)[0]?.providerId ?? 0);
  if (!providerId) return;
  await pool.execute(
    `UPDATE pagamentosAgrupados SET estado = 'substituido', nota = ?
      WHERE providerId = ? AND id <> ? AND estado = 'pendente'`,
    [`Substituído pelo pagamento #${id}.`, providerId, id],
  );
}

export async function marcarAgrupadoFalhado(id: number, erro: string): Promise<void> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`UPDATE pagamentosAgrupados SET estado = 'falhado', erro = ? WHERE id = ? AND estado = 'pendente'`, [
    erro.slice(0, 255),
    id,
  ]);
}

export async function agrupadoPorId(id: number): Promise<PagamentoAgrupado | null> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute("SELECT * FROM pagamentosAgrupados WHERE id = ? LIMIT 1", [id])) as any[];
  const l = (linhas as Record<string, unknown>[])[0];
  return l ? comoAgrupado(l) : null;
}

export async function itensDoAgrupado(agrupadoId: number): Promise<ItemNaBase[]> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT * FROM pagamentosAgrupadosItens WHERE agrupadoId = ? ORDER BY id",
    [agrupadoId],
  )) as any[];
  return (linhas as Record<string, unknown>[]).map(comoItem);
}

/** O pagamento vivo do parceiro (pendente e dentro do prazo), com os trabalhos que cobre. */
export async function agrupadoVivoDoProfissional(
  providerId: number,
  agora: Date = new Date(),
): Promise<(PagamentoAgrupado & { negociacoes: number[] }) | null> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT * FROM pagamentosAgrupados
      WHERE providerId = ? AND estado = 'pendente' AND referencia IS NOT NULL
      ORDER BY id DESC LIMIT 1`,
    [providerId],
  )) as any[];
  const l = (linhas as Record<string, unknown>[])[0];
  if (!l) return null;
  const a = comoAgrupado(l);
  if (a.expiraEm && new Date(a.expiraEm).getTime() <= agora.getTime()) return null;
  const itens = await itensDoAgrupado(a.id);
  return { ...a, negociacoes: itens.map((i) => i.negociacaoId) };
}

/**
 * DÁ O PAGAMENTO POR PAGO — reclama-o, uma vez. Só pega num que ainda pode
 * ser pago; um repetido (ou dois avisos ao mesmo tempo) não passa daqui. Devolve
 * `jaEstava` quando já estava pago: quem chama acaba de aplicar os trabalhos
 * que ficaram a meio (um aviso que rebentou entre os dois passos).
 */
export async function reclamarAgrupadoPago(
  id: number,
  d: { trid: string; valorPago: number | null; comissao: number | null; quando: Date | null },
): Promise<{ feito: true; jaEstava: boolean } | { feito: false; porque: string }> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const pode = AGRUPADO_AINDA_PODE_SER_PAGO.map(() => "?").join(", ");
  try {
    const [r] = (await pool.execute(
      `UPDATE pagamentosAgrupados
          SET estado = 'pago', trid = ?, valorPago = ?, comissaoEupago = ?, pagoEm = ?, erro = NULL
        WHERE id = ? AND estado IN (${pode})`,
      [
        d.trid.slice(0, 60),
        d.valorPago,
        d.comissao,
        toMySQLDateTime(d.quando ?? new Date()),
        id,
        ...AGRUPADO_AINDA_PODE_SER_PAGO,
      ],
    )) as any[];
    if (Number((r as { affectedRows?: number })?.affectedRows ?? 0) > 0) return { feito: true, jaEstava: false };
  } catch (e) {
    if ((e as { code?: string })?.code !== "ER_DUP_ENTRY") throw e;
  }
  const a = await agrupadoPorId(id);
  if (a?.estado === "pago") return { feito: true, jaEstava: true };
  return { feito: false, porque: `O pagamento na carteira #${id} já estava ${a?.estado ?? "fechado"}.` };
}

export async function marcarItem(
  itemId: number,
  d: { estado: "aplicado" | "de_fora"; valorAplicado?: number | null; pagamentoId?: number | null; nota?: string | null },
): Promise<void> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `UPDATE pagamentosAgrupadosItens SET estado = ?, valorAplicado = ?, pagamentoId = ?, nota = ?
      WHERE id = ? AND estado = 'por_aplicar'`,
    [d.estado, d.valorAplicado ?? null, d.pagamentoId ?? null, d.nota?.slice(0, 255) ?? null, itemId],
  );
}

export async function fecharContasDoAgrupado(id: number, d: { aplicado: number; sobra: number; nota: string | null }): Promise<void> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`UPDATE pagamentosAgrupados SET aplicado = ?, sobra = ?, nota = ? WHERE id = ?`, [
    d.aplicado,
    d.sobra,
    d.nota?.slice(0, 500) ?? null,
    id,
  ]);
}

/** Fecha um pagamento que não vai acontecer. Só sai de `pendente`. */
export async function fecharAgrupadoSemPagar(
  id: number,
  estado: "expirado" | "cancelado" | "falhado",
  d: { trid?: string | null; motivo?: string | null } = {},
): Promise<{ feito: true } | { feito: false; porque: string }> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE pagamentosAgrupados SET estado = ?, trid = COALESCE(trid, ?), erro = ? WHERE id = ? AND estado = 'pendente'`,
    [estado, d.trid?.slice(0, 60) ?? null, d.motivo?.slice(0, 255) ?? null, id],
  )) as any[];
  return Number((r as { affectedRows?: number })?.affectedRows ?? 0) > 0
    ? { feito: true }
    : { feito: false, porque: "O pagamento já não estava pendente." };
}

/**
 * QUANDO O VALOR DE UM TRABALHO MUDA — o pagamento vivo que o cobria deixa de
 * ser o certo: passa a `substituido` (continua a poder ser pago, e aplica-se
 * ao que ainda estiver em aberto) e o parceiro vê na carteira o total novo.
 */
export async function substituirOsAgrupadosDoTrabalho(negociacaoId: number, valorNovo: number, motivo: string): Promise<number> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  // Só os que o cobriam por OUTRO valor: um que já bate com o de agora continua a valer.
  const [r] = (await pool.execute(
    `UPDATE pagamentosAgrupados p
        SET p.estado = 'substituido', p.nota = ?
      WHERE p.estado = 'pendente'
        AND p.id IN (SELECT agrupadoId FROM pagamentosAgrupadosItens WHERE negociacaoId = ? AND ABS(valor - ?) > 0.005)`,
    [motivo.slice(0, 500), negociacaoId, valorNovo],
  )) as any[];
  return Number((r as { affectedRows?: number })?.affectedRows ?? 0);
}

/** A linha de `pagamentos` já aberta para este trabalho por este pagamento (um aviso que ficou a meio). */
export async function linhaDoTrabalhoNoAgrupado(agrupadoId: number, negociacaoId: number): Promise<{ id: number; estado: string } | null> {
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT id, estado FROM pagamentos WHERE agrupadoId = ? AND negociacaoId = ? ORDER BY id DESC LIMIT 1",
    [agrupadoId, negociacaoId],
  )) as any[];
  const l = (linhas as Record<string, unknown>[])[0];
  return l ? { id: Number(l.id), estado: String(l.estado) } : null;
}

/** A referência do pagamento na carteira, escrita na linha do trabalho já paga. */
export async function anotarReferenciaNaLinha(pagamentoId: number, d: { referencia: string | null; entidade: string | null }): Promise<void> {
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`UPDATE pagamentos SET referencia = COALESCE(referencia, ?), entidade = COALESCE(entidade, ?) WHERE id = ?`, [
    d.referencia?.slice(0, 40) ?? null,
    d.entidade?.slice(0, 20) ?? null,
    pagamentoId,
  ]);
}

/** Os pendentes para a conferência perguntar ao euPago (os mais recentes primeiro). */
export async function agrupadosParaSondar(
  minutosDepois: number,
  limite: number,
  metodo: MetodoDePagamento,
  diasAtras: number,
): Promise<PagamentoAgrupado[]> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const lim = Math.max(1, Math.min(200, Math.floor(limite)));
  const min = Math.max(0, Math.min(10_000, Math.floor(minutosDepois)));
  const dias = Math.max(1, Math.min(60, Math.floor(diasAtras)));
  const [linhas] = (await pool.execute(
    `SELECT * FROM pagamentosAgrupados
      WHERE estado IN ('pendente', 'substituido') AND metodo = ? AND referencia IS NOT NULL
        AND criadoEm <= DATE_SUB(NOW(), INTERVAL ${min} MINUTE)
        AND criadoEm >= DATE_SUB(NOW(), INTERVAL ${dias} DAY)
      ORDER BY id DESC LIMIT ${lim}`,
    [metodo],
  )) as any[];
  return (linhas as Record<string, unknown>[]).map(comoAgrupado);
}

/** Os últimos, para o backoffice (Pagamentos): com os pedidos que cobriram. */
export async function ultimosAgrupados(limite = 30): Promise<Array<PagamentoAgrupado & { itens: ItemNaBase[] }>> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const lim = Math.max(1, Math.min(200, Math.floor(limite)));
  const [linhas] = (await pool.execute(
    `SELECT * FROM pagamentosAgrupados WHERE estado <> 'falhado' ORDER BY id DESC LIMIT ${lim}`,
  )) as any[];
  const todos = (linhas as Record<string, unknown>[]).map(comoAgrupado);
  if (todos.length === 0) return [];
  const ids = todos.map((a) => a.id);
  const [its] = (await pool.execute(
    `SELECT * FROM pagamentosAgrupadosItens WHERE agrupadoId IN (${ids.map(() => "?").join(", ")}) ORDER BY id`,
    ids,
  )) as any[];
  const itens = (its as Record<string, unknown>[]).map(comoItem);
  return todos.map((a) => ({ ...a, itens: itens.filter((i) => i.agrupadoId === a.id) }));
}
