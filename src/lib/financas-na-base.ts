import { getPool } from "./db";
import { partesPagasSemLinha } from "./marcas-da-divida-na-base";
import { origensParaAGestora } from "./rasto-do-pagamento-na-base";
import { contaDaLinha } from "./conta-do-pagamento";
import { dividirEntrada, type EntradaDaPlataforma, type PagamentoAAssistente } from "./financas-do-mes";
import { diaEmLisboa, instanteDaBase } from "./hora-de-lisboa";
import { canalCurtoDoPedido } from "./canal-do-pedido";
import { quantoOProfissionalRecebe, taxasDaNegociacao, comSemFatura } from "./taxas-plataforma";
import { classificarPagamento } from "./a-quem-foi-o-dinheiro";
import { NOVO_MODELO_DESDE } from "./novo-modelo";
import { taxaAPassarAClyon } from "./taxa-a-passar-a-clyon";
import {
  CATEGORIAS_DE_ORIGEM,
  CATEGORIAS_DO_SISTEMA,
  CONTAS_DE_ORIGEM,
  CORES,
  ICONES,
  TIPOS_DE_CONTA,
  comAOrigem,
  movimentosDaPlataforma,
  type OrigemNaGestora,
  type Categoria,
  type CategoriaDoSistema,
  type Conta,
  type Cor,
  type DadosDoMovimento,
  type Icone,
  type LevantamentoDaPlataforma,
  type ParteDaDividaPaga,
  type Movimento,
  type PagamentoAoProfissional,
  type PapelDaConta,
  type RecebimentoDaPlataforma,
  type TipoDeCategoria,
  type TipoDeConta,
} from "./financas";

/**
 * A GESTORA DE CONTAS NA BASE — 14-10-2026. As regras vivem em `financas.ts`;
 * aqui fica o que fala com o MySQL.
 *
 * Três tabelas novas, só desta gestora: as contas, as categorias, e os
 * movimentos lançados à mão. O dinheiro da plataforma NÃO se copia para cá —
 * lê-se, a cada abertura, das tabelas onde já vive (`pagamentos`,
 * `negociacoes.pagoEm`, `levantamentos`). Uma cópia era uma segunda verdade, e
 * no dia em que um pagamento fosse corrigido lá, a gestora mentia cá.
 */

const CHAVE_REPETIDA = "ER_DUP_ENTRY";

/*
 * UMA PREPARAÇÃO POR PROCESSO, partilhada. A primeira abertura pede as
 * contas, as categorias e os movimentos ao mesmo tempo; sem a promessa
 * guardada, criava as tabelas e semeava as categorias três vezes em paralelo.
 * Se falhar, esquece-se, e a próxima chamada tenta outra vez.
 */
let preparacao: Promise<void> | null = null;
function garantirTabelas(): Promise<void> {
  preparacao ??= prepararTabelas().catch((e) => {
    preparacao = null;
    throw e;
  });
  return preparacao;
}

async function prepararTabelas(): Promise<void> {
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS financasContas (
      id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      nome         VARCHAR(60) NOT NULL,
      tipo         VARCHAR(20) NOT NULL DEFAULT 'banco',
      saldoInicial DECIMAL(12,2) NOT NULL DEFAULT 0,
      cor          VARCHAR(20) NOT NULL DEFAULT 'azul',
      papel        VARCHAR(20) NULL DEFAULT NULL,
      criadoEm     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_nome (nome),
      UNIQUE KEY uq_papel (papel)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS financasCategorias (
      id       INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      nome     VARCHAR(60) NOT NULL,
      tipo     VARCHAR(10) NOT NULL,
      cor      VARCHAR(20) NOT NULL DEFAULT 'ardosia',
      icone    VARCHAR(30) NOT NULL DEFAULT 'outros',
      sistema  VARCHAR(40) NULL DEFAULT NULL,
      criadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_nome (tipo, nome),
      UNIQUE KEY uq_sistema (sistema)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  /*
   * O DIA É UM DIA (`DATE`), e não um instante. Uma despesa de 14 de outubro
   * é de 14 de outubro em qualquer fuso — e lê-se com `DATE_FORMAT`, para o
   * driver não a passar por meia-noite em UTC e devolver o dia 13.
   */
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS financasMovimentos (
      id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      tipo           VARCHAR(20) NOT NULL,
      valor          DECIMAL(12,2) NOT NULL,
      dia            DATE NOT NULL,
      descricao      VARCHAR(200) NOT NULL DEFAULT '',
      categoriaId    INT UNSIGNED NULL DEFAULT NULL,
      contaId        INT UNSIGNED NOT NULL,
      contaDestinoId INT UNSIGNED NULL DEFAULT NULL,
      efectivado     TINYINT(1) NOT NULL DEFAULT 1,
      ignorado       TINYINT(1) NOT NULL DEFAULT 0,
      notas          VARCHAR(500) NULL DEFAULT NULL,
      anexoUrl       VARCHAR(500) NULL DEFAULT NULL,
      anexoNome      VARCHAR(160) NULL DEFAULT NULL,
      criadoPor      VARCHAR(120) NULL DEFAULT NULL,
      actualizadoPor VARCHAR(120) NULL DEFAULT NULL,
      criadoEm       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      actualizadoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_dia (dia),
      KEY idx_conta (contaId),
      KEY idx_destino (contaDestinoId),
      KEY idx_categoria (categoriaId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  /*
   * AS DUAS CONTAS QUE A PLATAFORMA CONHECE existem sempre — o índice único do
   * `papel` faz do `INSERT IGNORE` uma garantia, e não uma repetição. Mudar-lhes
   * o nome é com quem as usa; o papel fica.
   */
  for (const c of CONTAS_DE_ORIGEM) {
    await pool.execute(
      `INSERT IGNORE INTO financasContas (nome, tipo, cor, papel) VALUES (?, ?, ?, ?)`,
      [c.nome, c.tipo, c.cor, c.papel],
    );
  }

  // E as categorias da plataforma, pela mesma razão.
  for (const [sistema, c] of Object.entries(CATEGORIAS_DO_SISTEMA)) {
    await pool.execute(
      `INSERT IGNORE INTO financasCategorias (nome, tipo, cor, icone, sistema) VALUES (?, ?, ?, ?, ?)`,
      [c.nome, c.tipo, c.cor, c.icone, sistema],
    );
  }

  /*
   * As do dia-a-dia só na primeira vez: depois são dele. Apagou os
   * «Impostos»? Não voltam ao reiniciar o servidor.
   */
  const [n] = (await pool.execute(
    "SELECT COUNT(*) AS n FROM financasCategorias WHERE sistema IS NULL",
  )) as [Array<{ n: number }>, unknown];
  if (Number(n[0]?.n ?? 0) === 0) {
    for (const c of CATEGORIAS_DE_ORIGEM) {
      await pool.execute(
        `INSERT IGNORE INTO financasCategorias (nome, tipo, cor, icone) VALUES (?, ?, ?, ?)`,
        [c.nome, c.tipo, c.cor, c.icone],
      );
    }
  }
}

const cor = (v: unknown): Cor => ((CORES as readonly string[]).includes(String(v)) ? (v as Cor) : "ardosia");
const icone = (v: unknown): Icone => ((ICONES as readonly string[]).includes(String(v)) ? (v as Icone) : "outros");
const tipoDeConta = (v: unknown): TipoDeConta =>
  TIPOS_DE_CONTA.some((t) => t.id === v) ? (v as TipoDeConta) : "outra";

export async function contasDaGestora(): Promise<Conta[]> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT id, nome, tipo, saldoInicial, cor, papel FROM financasContas ORDER BY papel IS NULL, id",
  )) as [Array<Record<string, unknown>>, unknown];
  return linhas.map((l) => ({
    id: Number(l.id),
    nome: String(l.nome),
    tipo: tipoDeConta(l.tipo),
    saldoInicial: Number(l.saldoInicial ?? 0),
    cor: cor(l.cor),
    papel: l.papel === "plataforma" || l.papel === "caixa" ? (l.papel as PapelDaConta) : null,
  }));
}

export async function categoriasDaGestora(): Promise<Categoria[]> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT id, nome, tipo, cor, icone, sistema FROM financasCategorias ORDER BY tipo, sistema IS NOT NULL, nome",
  )) as [Array<Record<string, unknown>>, unknown];
  return linhas.map((l) => ({
    id: Number(l.id),
    nome: String(l.nome),
    tipo: (l.tipo === "receita" ? "receita" : "despesa") as TipoDeCategoria,
    cor: cor(l.cor),
    icone: icone(l.icone),
    sistema: l.sistema && String(l.sistema) in CATEGORIAS_DO_SISTEMA ? (l.sistema as CategoriaDoSistema) : null,
  }));
}

/** Os movimentos lançados à mão, todos. */
async function movimentosAMao(): Promise<Movimento[]> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT id, tipo, valor, DATE_FORMAT(dia, '%Y-%m-%d') AS dia, descricao, categoriaId, contaId,
            contaDestinoId, efectivado, ignorado, notas, anexoUrl, anexoNome, criadoPor
       FROM financasMovimentos
      ORDER BY dia DESC, id DESC`,
  )) as [Array<Record<string, unknown>>, unknown];
  return linhas.map((l) => ({
    id: `m${Number(l.id)}`,
    tipo: l.tipo === "receita" ? "receita" : l.tipo === "transferencia" ? "transferencia" : "despesa",
    valor: Number(l.valor),
    dia: String(l.dia),
    descricao: String(l.descricao ?? ""),
    categoriaId: l.categoriaId != null ? Number(l.categoriaId) : null,
    contaId: Number(l.contaId),
    contaDestinoId: l.contaDestinoId != null ? Number(l.contaDestinoId) : null,
    efectivado: Number(l.efectivado) === 1,
    ignorado: Number(l.ignorado) === 1,
    notas: (l.notas as string) ?? null,
    anexo: l.anexoUrl ? { url: String(l.anexoUrl), nome: String(l.anexoNome ?? "Anexo") } : null,
    automatico: null,
    criadoPor: (l.criadoPor as string) ?? null,
  }));
}

/**
 * Lê uma consulta que pode bater numa tabela que ainda não existe — a dos
 * pagamentos nasce no primeiro pagamento, a dos levantamentos no primeiro
 * pedido. Sem a tabela, não há nada a ler, e a gestora abre na mesma.
 */
async function lerSeHouver(sql: string): Promise<Array<Record<string, unknown>>> {
  const pool = await getPool();
  if (!pool) return [];
  try {
    const [linhas] = (await pool.execute(sql)) as [Array<Record<string, unknown>>, unknown];
    return linhas;
  } catch (e) {
    if ((e as { code?: string })?.code === "ER_NO_SUCH_TABLE") return [];
    throw e;
  }
}

/** O dinheiro que passou pela plataforma, como ela o guarda. */
async function dinheiroDaPlataforma(): Promise<{
  recebimentos: RecebimentoDaPlataforma[];
  pagosAosProfissionais: PagamentoAoProfissional[];
  levantamentos: LevantamentoDaPlataforma[];
  partesDaDividaPagas: ParteDaDividaPaga[];
}> {
  const [recebidos, pagos, levantados, partes] = await Promise.all([
    lerSeHouver(
      `SELECT pg.id, pg.pedidoId, pg.metodo, pg.valor, pg.valorPago, pg.comissaoEupago, pg.pagoEm,
              pg.ambiente, pg.deTeste, pg.trid, COALESCE(pr.contaDeTeste, 0) AS contaDeTeste,
              n.formaDePagamento, o.contactName AS cliente, pr.name AS profissional
         FROM pagamentos pg
         LEFT JOIN negociacoes n ON n.id = pg.negociacaoId
         LEFT JOIN providers pr ON pr.id = pg.providerId
         LEFT JOIN simulatorOrders o ON o.id = pg.pedidoId
        WHERE pg.estado = 'pago' AND pg.pagoEm IS NOT NULL`,
    ),
    lerSeHouver(
      `SELECT n.id, n.pedidoId, n.pagoEm, n.valorAcordado, n.taxaCliente, n.taxaProfissional, n.contratadaEm, n.atribuidaEm,
              n.formaDePagamento, pr.name AS profissional, COALESCE(pr.contaDeTeste, 0) AS contaDeTeste,
              -- Como o cliente pagou (04-11-2026, d9): pago em mão não é despesa da CLYON.
              pg.metodo AS comoEntrou
         FROM negociacoes n
         JOIN providers pr ON pr.id = n.providerId
         LEFT JOIN pagamentos pg ON pg.negociacaoPaga = n.id
        WHERE n.pagoEm IS NOT NULL AND n.valorAcordado IS NOT NULL`,
    ),
    lerSeHouver(
      `SELECT l.id, l.valor, l.processadoEm, pr.name AS profissional, COALESCE(pr.contaDeTeste, 0) AS contaDeTeste
         FROM levantamentos l
         JOIN providers pr ON pr.id = l.providerId
        WHERE l.estado = 'pago'`,
    ),
    // O IVA ou a taxa pagos à parte, sem linha em `pagamentos` (11-11-2026).
    partesPagasSemLinha().catch((e) => {
      console.error("[financas] partes da dívida:", e);
      return [] as Array<Record<string, unknown>>;
    }),
  ]);

  return {
    recebimentos: recebidos.map((l) => ({
      id: Number(l.id),
      pedidoId: Number(l.pedidoId),
      metodo: String(l.metodo ?? ""),
      valor: Number(l.valor ?? 0),
      valorPago: l.valorPago != null ? Number(l.valorPago) : null,
      comissaoEupago: l.comissaoEupago != null ? Number(l.comissaoEupago) : null,
      pagoEm: (l.pagoEm as Date | string | null) ?? null,
      ambiente: String(l.ambiente ?? ""),
      deTeste: Number(l.deTeste) === 1,
      contaDeTeste: Number(l.contaDeTeste) === 1,
      formaDoTrabalho: (l.formaDePagamento as string) ?? null,
      trid: (l.trid as string) ?? null,
      cliente: (l.cliente as string) ?? null,
      profissional: (l.profissional as string) ?? null,
    })),
    pagosAosProfissionais: pagos.map((l) => ({
      negociacaoId: Number(l.id),
      pedidoId: Number(l.pedidoId),
      pagoEm: (l.pagoEm as Date | string | null) ?? null,
      recebe: quantoOProfissionalRecebe(Number(l.valorAcordado), taxasDaNegociacao(l)),
      profissional: String(l.profissional ?? "Profissional"),
      contaDeTeste: Number(l.contaDeTeste) === 1,
      formaDoTrabalho: (l.formaDePagamento as string) ?? null,
      comoEntrou: (l.comoEntrou as string) ?? null,
    })),
    partesDaDividaPagas: partes.map((l) => ({
      id: Number(l.id),
      pedidoId: l.pedidoId != null ? Number(l.pedidoId) : null,
      parte: String(l.parte ?? ""),
      valor: Number(l.valor ?? 0),
      pagoEm: (l.pagoEm as Date | string | null) ?? null,
      metodo: String(l.metodo ?? ""),
      profissional: (l.profissional as string) ?? null,
      contaDeTeste: Number(l.contaDeTeste) === 1,
    })),
    levantamentos: levantados.map((l) => ({
      id: Number(l.id),
      valor: Number(l.valor ?? 0),
      processadoEm: (l.processadoEm as Date | string | null) ?? null,
      profissional: String(l.profissional ?? "Profissional"),
      contaDeTeste: Number(l.contaDeTeste) === 1,
    })),
  };
}

/** Tudo o que o ecrã precisa, de uma vez: contas, categorias e movimentos. */
export async function tudoDaGestora(): Promise<{ contas: Conta[]; categorias: Categoria[]; movimentos: Movimento[] }> {
  const [contas, categorias, aMao, plataforma] = await Promise.all([
    contasDaGestora(),
    categoriasDaGestora(),
    movimentosAMao(),
    dinheiroDaPlataforma(),
  ]);
  const contaPlataforma = contas.find((c) => c.papel === "plataforma")?.id ?? contas[0]?.id ?? 0;
  const contaCaixa = contas.find((c) => c.papel === "caixa")?.id ?? contaPlataforma;
  const doSistema = new Map(categorias.filter((c) => c.sistema).map((c) => [c.sistema as CategoriaDoSistema, c.id]));
  const automaticos = movimentosDaPlataforma(plataforma, {
    contaPlataforma,
    contaCaixa,
    categoria: (s) => doSistema.get(s) ?? 0,
  });
  // De onde veio cada pagamento, e a prova (d66). Sem ela, as Finanças abrem na mesma.
  const origens = await origensParaAGestora().catch((e) => {
    console.error("[financas] origens dos pagamentos:", e);
    return new Map<string, OrigemNaGestora>();
  });
  return { contas, categorias, movimentos: [...aMao, ...comAOrigem(automaticos, origens)] };
}

// ─── Movimentos à mão ────────────────────────────────────────────────────────

/** `m12` → 12. O que não for um movimento à mão não se mexe por aqui. */
export function idDoMovimento(id: unknown): number | null {
  const m = /^m(\d+)$/.exec(String(id ?? ""));
  return m ? Number(m[1]) : null;
}

const valoresDoMovimento = (d: DadosDoMovimento) => [
  d.tipo,
  d.valor,
  d.dia,
  d.descricao,
  d.categoriaId,
  d.contaId,
  d.contaDestinoId,
  d.efectivado ? 1 : 0,
  d.ignorado ? 1 : 0,
  d.notas,
  d.anexoUrl,
  d.anexoNome,
];

export async function lancarMovimento(d: DadosDoMovimento, quem: string): Promise<number> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `INSERT INTO financasMovimentos
       (tipo, valor, dia, descricao, categoriaId, contaId, contaDestinoId, efectivado, ignorado,
        notas, anexoUrl, anexoNome, criadoPor)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [...valoresDoMovimento(d), quem.slice(0, 120)],
  )) as [{ insertId?: number }, unknown];
  return Number(r.insertId ?? 0);
}

export async function mudarMovimento(id: number, d: DadosDoMovimento, quem: string): Promise<boolean> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE financasMovimentos
        SET tipo = ?, valor = ?, dia = ?, descricao = ?, categoriaId = ?, contaId = ?, contaDestinoId = ?,
            efectivado = ?, ignorado = ?, notas = ?, anexoUrl = ?, anexoNome = ?, actualizadoPor = ?
      WHERE id = ?`,
    [...valoresDoMovimento(d), quem.slice(0, 120), id],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r.affectedRows ?? 0) > 0;
}

export async function apagarMovimento(id: number): Promise<boolean> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute("DELETE FROM financasMovimentos WHERE id = ?", [id])) as [
    { affectedRows?: number },
    unknown,
  ];
  return Number(r.affectedRows ?? 0) > 0;
}

// ─── Contas e categorias ─────────────────────────────────────────────────────

type Resultado = { ok: true; id?: number } | { ok: false; erro: string };

async function escrever(sql: string, valores: Array<string | number | null>, repetido: string): Promise<Resultado> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  try {
    const [r] = (await pool.execute(sql, valores)) as [{ insertId?: number; affectedRows?: number }, unknown];
    if (Number(r.affectedRows ?? 0) === 0) return { ok: false, erro: "Já não existe — atualize a página." };
    return { ok: true, id: r.insertId ? Number(r.insertId) : undefined };
  } catch (e) {
    if ((e as { code?: string })?.code === CHAVE_REPETIDA) return { ok: false, erro: repetido };
    throw e;
  }
}

export function criarConta(d: { nome: string; tipo: TipoDeConta; saldoInicial: number; cor: Cor }): Promise<Resultado> {
  return escrever(
    "INSERT INTO financasContas (nome, tipo, saldoInicial, cor) VALUES (?, ?, ?, ?)",
    [d.nome, d.tipo, d.saldoInicial, d.cor],
    "Já há uma conta com esse nome.",
  );
}

export function mudarConta(
  id: number,
  d: { nome: string; tipo: TipoDeConta; saldoInicial: number; cor: Cor },
): Promise<Resultado> {
  return escrever(
    "UPDATE financasContas SET nome = ?, tipo = ?, saldoInicial = ?, cor = ? WHERE id = ?",
    [d.nome, d.tipo, d.saldoInicial, d.cor, id],
    "Já há uma conta com esse nome.",
  );
}

/** Só uma conta sem movimentos, e nunca as duas da plataforma. */
export async function apagarConta(id: number): Promise<Resultado> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [c] = (await pool.execute("SELECT papel FROM financasContas WHERE id = ?", [id])) as [
    Array<{ papel: string | null }>,
    unknown,
  ];
  if (!c[0]) return { ok: false, erro: "Já não existe — atualize a página." };
  if (c[0].papel) return { ok: false, erro: "É a conta onde entra o dinheiro da plataforma: muda-se o nome, não se apaga." };
  const [n] = (await pool.execute(
    "SELECT COUNT(*) AS n FROM financasMovimentos WHERE contaId = ? OR contaDestinoId = ?",
    [id, id],
  )) as [Array<{ n: number }>, unknown];
  if (Number(n[0]?.n ?? 0) > 0) {
    return { ok: false, erro: `Tem ${n[0].n} movimento(s). Passe-os para outra conta antes de a apagar.` };
  }
  return escrever("DELETE FROM financasContas WHERE id = ?", [id], "");
}

export function criarCategoria(d: { nome: string; tipo: TipoDeCategoria; cor: Cor; icone: Icone }): Promise<Resultado> {
  return escrever(
    "INSERT INTO financasCategorias (nome, tipo, cor, icone) VALUES (?, ?, ?, ?)",
    [d.nome, d.tipo, d.cor, d.icone],
    "Já há uma categoria com esse nome.",
  );
}

/** O tipo não muda: uma categoria de despesas com receitas lá dentro deixava de bater certo. */
export function mudarCategoria(id: number, d: { nome: string; cor: Cor; icone: Icone }): Promise<Resultado> {
  return escrever(
    "UPDATE financasCategorias SET nome = ?, cor = ?, icone = ? WHERE id = ?",
    [d.nome, d.cor, d.icone, id],
    "Já há uma categoria com esse nome.",
  );
}

/** Só uma categoria sem movimentos, e nunca as da plataforma. */
export async function apagarCategoria(id: number): Promise<Resultado> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [c] = (await pool.execute("SELECT sistema FROM financasCategorias WHERE id = ?", [id])) as [
    Array<{ sistema: string | null }>,
    unknown,
  ];
  if (!c[0]) return { ok: false, erro: "Já não existe — atualize a página." };
  if (c[0].sistema) return { ok: false, erro: "É uma categoria do dinheiro da plataforma: não se apaga." };
  const [n] = (await pool.execute("SELECT COUNT(*) AS n FROM financasMovimentos WHERE categoriaId = ?", [id])) as [
    Array<{ n: number }>,
    unknown,
  ];
  if (Number(n[0]?.n ?? 0) > 0) {
    return { ok: false, erro: `Tem ${n[0].n} movimento(s). Mude-os de categoria antes de a apagar.` };
  }
  return escrever("DELETE FROM financasCategorias WHERE id = ?", [id], "");
}

// ─── As contas do mês (d21, 07-11-2026) ─────────────────────────────────────

/**
 * Uma leitura que, se falhar, não deita a gestora abaixo: as contas do mês
 * dizem que não conseguiram ler, e o resto abre na mesma.
 */
async function lerOuNada(sql: string, onde: string): Promise<Array<Record<string, unknown>> | null> {
  try {
    return await lerSeHouver(sql);
  } catch (e) {
    console.error(`[financas] ${onde}`, e);
    return null;
  }
}

/**
 * OS PAGAMENTOS DADOS POR PAGOS, EM TRÊS PARTES — IVA, taxa da plataforma e
 * a parte do profissional —, pela conta em degraus de cada trabalho
 * (`contaDaLinha`, a mesma dos Pagamentos). Só produção; os pagamentos de
 * teste e as contas de teste ficam de fora, sempre.
 */
export async function entradasDaPlataforma(): Promise<EntradaDaPlataforma[] | null> {
  const linhas = await lerOuNada(
    `SELECT pg.id, pg.pedidoId, pg.metodo, pg.valor, pg.valorPago, pg.comissaoEupago, pg.pagoEm, pg.trid, pg.parte,
            n.valorAcordado, n.taxaCliente, n.taxaProfissional, n.contratadaEm, n.atribuidaEm, n.formaDePagamento, n.semFactura, n.ofertaClyon,
            n.pagamentoParaQue, n.createdAt AS negociacaoCriadaEm,
            pg.negociacaoId, n.estado AS negociacaoEstado, n.execucaoEnviadaEm, n.provaJson, n.confirmadoEm,
            n.pagoEm AS negociacaoPagaEm, n.acordoFinalCliente, n.acordoFinalMotivo,
            o.valorFixoClyon, o.taxaClyon, o.precoClienteClyon
       FROM pagamentos pg
       LEFT JOIN negociacoes n ON n.id = pg.negociacaoId
       LEFT JOIN providers pr ON pr.id = pg.providerId
       LEFT JOIN simulatorOrders o ON o.id = pg.pedidoId
      WHERE pg.estado = 'pago' AND pg.pagoEm IS NOT NULL AND pg.ambiente = 'producao'
        AND COALESCE(pg.deTeste, 0) = 0 AND COALESCE(pr.contaDeTeste, 0) = 0`,
    "entradas",
  );
  if (!linhas) return null;
  const passagens = await passagensDoNovoModelo(linhas);
  if (!passagens) return null;
  const fora: EntradaDaPlataforma[] = [];
  for (const l of linhas) {
    const d = instanteDaBase((l.pagoEm as Date | string | null) ?? null);
    if (!d) continue;
    const valor = Number(l.valorPago ?? l.valor ?? 0);
    if (!(valor > 0)) continue;
    const negociacaoId = Number(l.negociacaoId);
    fora.push(
      dividirEntrada({
        id: Number(l.id),
        pedidoId: Number(l.pedidoId),
        dia: diaEmLisboa(d),
        metodo: String(l.metodo ?? ""),
        valor,
        formaDoTrabalho: (l.formaDePagamento as string) ?? null,
        trid: (l.trid as string) ?? null,
        parte: (l.parte as string) ?? null,
        comissaoEupago: l.comissaoEupago != null ? Number(l.comissaoEupago) : null,
        conta: contaDaLinha(l, true, false),
        passagemDoNovoModelo: d.getTime() >= NOVO_MODELO_DESDE.getTime() ? (passagens.get(negociacaoId) ?? null) : null,
      }),
    );
  }
  return fora;
}

/**
 * AS PASSAGENS DO MODELO DE 15-11 — d3 (CEO e dono, 19-11-2026). Para cada
 * negociação com dinheiro entrado na CLYON desde o corte que segue o modelo novo
 * (a regra de sempre: `contratadasNoNovoModelo`, com os pagamentos lidos), a
 * fatura da taxa que o parceiro passa — a taxa e o IVA dela (`taxaAPassarAClyon`,
 * a mesma da carteira e da referência). É por ela que `dividirEntrada` separa o
 * IVA: nunca pelo IVA do trabalho, que é do parceiro. Lê-se de novo a cada
 * abertura: nada se grava, e as entradas já feitas contam certo sem as mexer.
 * Se a leitura do modelo falhar, `null` — as contas dizem que não leram, em vez
 * de adivinhar o modelo em silêncio.
 */
async function passagensDoNovoModelo(
  linhas: Array<Record<string, unknown>>,
): Promise<Map<number, { iva: number; comissao: number; ivaAssumido?: number }> | null> {
  const mapa = new Map<number, { iva: number; comissao: number; ivaAssumido?: number }>();
  const porNegociacao = new Map<number, Record<string, unknown>>();
  for (const l of linhas) {
    const id = Number(l.negociacaoId);
    if (!Number.isInteger(id) || id <= 0 || porNegociacao.has(id)) continue;
    const pago = instanteDaBase((l.pagoEm as Date | string | null) ?? null);
    if (!pago || pago.getTime() < NOVO_MODELO_DESDE.getTime()) continue;
    if (!classificarPagamento(String(l.metodo ?? "")).entraNaClyon) continue;
    porNegociacao.set(id, l);
  }
  if (porNegociacao.size === 0) return mapa;
  try {
    const { contratadasNoNovoModelo } = await import("./novo-modelo-no-servidor");
    const { reservasDe } = await import("./reserva-na-base");
    const daLista = [...porNegociacao.entries()].map(([id, l]) => ({
      id,
      ofertaClyon: l.ofertaClyon,
      estado: l.negociacaoEstado,
      execucaoEnviadaEm: l.execucaoEnviadaEm,
      provaJson: l.provaJson,
      confirmadoEm: l.confirmadoEm,
      pagoEm: l.negociacaoPagaEm,
      formaDePagamento: l.formaDePagamento,
    }));
    const { ivaDaTaxaAssumidoDe } = await import("./iva-da-taxa-assumido-lido");
    const [novos, reservas, ivaAssumido] = await Promise.all([
      contratadasNoNovoModelo(daLista),
      reservasDe([...porNegociacao.keys()]),
      // d188: onde a CLYON assumiu o IVA da taxa — o IVA continua a ir ao Estado, e é custo dela.
      ivaDaTaxaAssumidoDe([...porNegociacao.keys()]),
    ]);
    for (const id of novos) {
      const l = porNegociacao.get(id);
      const acordado = Number(l?.valorAcordado);
      if (!l || !Number.isFinite(acordado)) continue;
      // d205: marcado «Sem fatura», o IVA da taxa por dentro — continua a ir ao Estado.
      const t = taxaAPassarAClyon(acordado, comSemFatura(taxasDaNegociacao(l), l.semFactura), "normal", reservas.get(id) ?? 0, ivaAssumido.has(id));
      if (!t) continue;
      /*
       * d188: com a marca, o parceiro passa só a taxa, mas a fatura da CLYON
       * continua com o IVA — o IVA a entregar é o de sempre, e o que a CLYON
       * assumiu conta como custo dela (`dividirEntrada`).
       */
      const assumido = t.ivaAssumidoPelaClyon ?? 0;
      mapa.set(id, assumido > 0 ? { iva: t.iva + assumido, comissao: t.comissao, ivaAssumido: assumido } : { iva: t.iva, comissao: t.comissao });
    }
    return mapa;
  } catch (e) {
    console.error("[financas] modelo das passagens:", e);
    return null;
  }
}

/**
 * O CANAL DE CADA PEDIDO PAGO — 12-11-2026 (d8), para a linha «trabalhos pagos
 * por canal». Só os três campos do rawOrderJson que dizem a origem, lidos na
 * base (um JSON estragado não parte a leitura: JSON_VALID primeiro). As mesmas
 * regras das entradas: produção, sem testes.
 */
export async function canaisDosPedidosPagos(): Promise<Record<string, string> | null> {
  const linhas = await lerOuNada(
    `SELECT DISTINCT pg.pedidoId,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.codigoDeOrigem')) END AS codigoDeOrigem,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN JSON_EXTRACT(o.rawOrderJson, '$.origemDaVisita') END AS origemDaVisita,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemPedido')) END AS origemPedido
       FROM pagamentos pg
       LEFT JOIN providers pr ON pr.id = pg.providerId
       JOIN simulatorOrders o ON o.id = pg.pedidoId
      WHERE pg.estado = 'pago' AND pg.pagoEm IS NOT NULL AND pg.ambiente = 'producao'
        AND COALESCE(pg.deTeste, 0) = 0 AND COALESCE(pr.contaDeTeste, 0) = 0`,
    "canais",
  );
  if (!linhas) return null;
  const fora: Record<string, string> = {};
  for (const l of linhas) {
    fora[String(l.pedidoId)] = canalCurtoDoPedido({
      codigoDeOrigem: l.codigoDeOrigem,
      origemDaVisita: l.origemDaVisita,
      origemPedido: l.origemPedido,
    });
  }
  return fora;
}

/** As comissões pagas aos assistentes — um período marcado como pago é um pagamento. */
export async function pagamentosAosAssistentes(): Promise<PagamentoAAssistente[] | null> {
  const linhas = await lerOuNada(
    `SELECT cp.valorPago, cp.pagoEm, cp.periodoInicio, cp.periodoFim, cp.assistenteId, c.nome
       FROM comissoesPagas cp
       LEFT JOIN colaboradores c ON c.id = cp.assistenteId`,
    "assistentes",
  );
  if (!linhas) return null;
  return linhas.flatMap((l) => {
    const d = instanteDaBase((l.pagoEm as Date | string | null) ?? null);
    const valor = Number(l.valorPago ?? 0);
    if (!d || !(valor > 0)) return [];
    return [
      {
        dia: diaEmLisboa(d),
        valor,
        nome: String(l.nome ?? "Assistente"),
        periodo: `${String(l.periodoInicio ?? "")} a ${String(l.periodoFim ?? "")}`,
        assistenteId: l.assistenteId != null ? Number(l.assistenteId) : null,
      },
    ];
  });
}
