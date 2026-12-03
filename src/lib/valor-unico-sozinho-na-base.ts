/**
 * O VALOR ÚNICO SOZINHO, NA BASE — d197-F2.3, 03-12-2026. SÓ ENSAIO.
 *
 * Em cada passagem dos ensaios do carteiro, olha os pedidos abertos sem valor
 * único, sem trabalho CLYON e sem negociação acordada, e escreve em
 * `valorUnicoEnsaio` o que a regra de `valor-unico-sozinho.ts` faria: «faria»
 * (com o valor) ou «pessoa» (com o porquê). NADA SAI para clientes ou
 * parceiros, e nada se grava no pedido: o valor único continua a ser escrito à
 * mão na Mesa. As contas servem para o dono e as Finanças decidirem o limite
 * de dispersão antes de alguém pensar em ligar.
 */
import { getPool, negociacoesDoPedido } from "./db";
import { decidirOValorUnicoSozinho, LIMITE_DE_DISPERSAO_PROPOSTO } from "./valor-unico-sozinho";

let tabelaPronta = false;
async function garantirTabela(): Promise<void> {
  if (tabelaPronta) return;
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS valorUnicoEnsaio (
      pedidoId     INT UNSIGNED NOT NULL PRIMARY KEY,
      decisao      VARCHAR(16)  NOT NULL,
      porque       VARCHAR(32)  NULL,
      valorSemIva  DECIMAL(10,2) NULL,
      dispersao    DECIMAL(8,3) NULL,
      propostas    INT UNSIGNED NOT NULL DEFAULT 0,
      limite       DECIMAL(6,3) NOT NULL,
      primeiraEm   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ultimaEm     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_decisao (decisao)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  tabelaPronta = true;
}

export type ResultadoDoEnsaioDoValorUnico = { vistos: number; faria: number; pessoa: number; falhas: number };

export async function ensaioDoValorUnico(): Promise<ResultadoDoEnsaioDoValorUnico> {
  const r: ResultadoDoEnsaioDoValorUnico = { vistos: 0, faria: 0, pessoa: 0, falhas: 0 };
  await garantirTabela();
  const pool = await getPool();
  if (!pool) return r;
  const [rows] = (await pool.execute(
    `SELECT o.id, o.baseDoPreco
       FROM simulatorOrders o
      WHERE o.valorUnicoCliente IS NULL
        AND o.valorFixoClyon IS NULL
        AND o.anonimizadoEm IS NULL
        AND o.createdAt > NOW() - INTERVAL 30 DAY
        AND (o.status IS NULL OR o.status NOT IN ('arquivado', 'cancelado', 'concluido', 'rejeitado'))
        AND NOT EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id AND n.estado = 'acordada')
        AND (SELECT COUNT(*) FROM negociacoes n WHERE n.pedidoId = o.id AND n.estado NOT IN ('desistida', 'morta')) >= 2
      ORDER BY o.id DESC
      LIMIT 150`,
  )) as [Array<{ id: number; baseDoPreco: string | null }>, unknown];
  if (rows.length === 0) return r;

  const { propostasParaOCliente } = await import("./mensagem-das-propostas");
  const { negociacoesNoNovoModelo, regimesDasNegociacoes } = await import("./novo-modelo-no-servidor");
  const { agoraDoModelo } = await import("./relogio-do-modelo");
  const { idsForaDaZona } = await import("./fora-da-zona-na-base");
  const foraDaZona = await idsForaDaZona(rows.map((x) => Number(x.id))).catch(() => new Set<number>());

  for (const p of rows) {
    try {
      const negs = await negociacoesDoPedido(Number(p.id));
      const doNovo = await negociacoesNoNovoModelo(negs as never, agoraDoModelo()).catch(() => new Set<number>());
      const regimes = await regimesDasNegociacoes([...doNovo]).catch(() => new Map());
      const propostas = propostasParaOCliente(
        negs.map((n) => {
          const x = n as unknown as Record<string, unknown>;
          return {
            id: Number(x.id),
            estado: String(x.estado),
            profissionalNome: String(x.profissionalNome ?? ""),
            propostasJson: (x.propostasJson as string | null) ?? null,
            formaDePagamento: (x.formaDePagamento as string | null) ?? null,
            regimeIva: (x.regimeIva as string | null) ?? null,
            taxaCliente: (x.taxaCliente as string | number | null) ?? null,
            taxaProfissional: (x.taxaProfissional as string | number | null) ?? null,
            criadaEm: (x.createdAt as Date | string | null) ?? null,
            materiaisJson: (x.materiaisJson as string | null) ?? null,
            ...(doNovo.has(Number(x.id)) ? { noNovoModelo: true } : {}),
            ...(doNovo.has(Number(x.id)) && regimes.has(Number(x.id)) ? { regimeParaOTotal: regimes.get(Number(x.id)) } : {}),
          };
        }),
        agoraDoModelo(),
      );
      const d = decidirOValorUnicoSozinho({
        propostasSemIva: propostas.map((x) => x.semIva),
        aHora: p.baseDoPreco === "hora",
        foraDaZona: foraDaZona.has(Number(p.id)),
      });
      r.vistos += 1;
      if (d.tipo === "faria") r.faria += 1;
      else r.pessoa += 1;
      await pool.execute(
        `INSERT INTO valorUnicoEnsaio (pedidoId, decisao, porque, valorSemIva, dispersao, propostas, limite)
           VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE decisao = VALUES(decisao), porque = VALUES(porque), valorSemIva = VALUES(valorSemIva),
           dispersao = VALUES(dispersao), propostas = VALUES(propostas), limite = VALUES(limite), ultimaEm = CURRENT_TIMESTAMP`,
        [
          Number(p.id),
          d.tipo,
          d.tipo === "pessoa" ? d.porque : null,
          d.tipo === "faria" ? d.valorSemIva : null,
          d.dispersao == null ? null : Math.round(d.dispersao * 1000) / 1000,
          propostas.length,
          LIMITE_DE_DISPERSAO_PROPOSTO,
        ],
      );
    } catch (e) {
      r.falhas += 1;
      console.error("[valor-unico-sozinho] ensaio:", e instanceof Error ? e.message : e);
    }
  }
  return r;
}

/** As contas do ensaio, para as Configs: quantos «faria» e porque é que os outros ficariam com uma pessoa. */
export async function contasDoEnsaioDoValorUnico(dias = 14): Promise<{ faria: number; pessoa: Record<string, number>; limite: number }> {
  await garantirTabela();
  const out = { faria: 0, pessoa: {} as Record<string, number>, limite: LIMITE_DE_DISPERSAO_PROPOSTO };
  const pool = await getPool();
  if (!pool) return out;
  const [rows] = (await pool.execute(
    `SELECT decisao, porque, COUNT(*) AS n FROM valorUnicoEnsaio
      WHERE ultimaEm > NOW() - INTERVAL ${Math.max(1, Math.min(90, Math.floor(dias)))} DAY
      GROUP BY decisao, porque`,
  )) as [Array<{ decisao: string; porque: string | null; n: number }>, unknown];
  for (const x of rows) {
    if (x.decisao === "faria") out.faria += Number(x.n);
    else out.pessoa[x.porque ?? "outro"] = (out.pessoa[x.porque ?? "outro"] ?? 0) + Number(x.n);
  }
  return out;
}
