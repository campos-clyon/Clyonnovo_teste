import { getPool, toMySQLDateTime } from "./db";
import { LIKE_DA_D195 } from "./acerto-d195-referencias-por-trabalho";
import { IDENTIFICADOR_DE_TESTE, type Ambiente, type MetodoDePagamento } from "./eupago";
import { tridDaDividaAParte, tridDoAbatimentoAParte, tridDoAcertoDaFolha } from "./pago-em-mao";
import { lerParte, type ParteDoPagamento } from "./parte-do-pagamento";

/**
 * O AVISO DA «PROVAR A LIGAÇÃO» NÃO É DINHEIRO POR APLICAR — 03-11-2026. A
 * referência de 1 € tem o identificador `IDENTIFICADOR_DE_TESTE`; quando o dono
 * a paga para provar o webhook, o aviso fica guardado («identificador alheio»)
 * mas não acende o alarme: arruma-se como «teste da ligação».
 */
const NAO_E_TESTE = "(identificador IS NULL OR identificador NOT LIKE CONCAT(?, '%'))";
import type { AvisoDoEupago, EstadoDoAviso } from "./webhook-do-eupago";
import { SQL_AO_PARCEIRO_NA_FILA, SQL_DAS_FATURAS_POR_EMITIR } from "./faturas-por-emitir";
import { resumoDosRegistos, type ResumoDosRegistos } from "./a-quem-foi-o-dinheiro";

/**
 * OS PAGAMENTOS DOS CLIENTES, NA BASE.
 *
 * Fase 2 do `docs/plano-pagamentos-eupago.md`. As regras de dinheiro estão em
 * `eupago.ts` e `webhook-do-eupago.ts`, que são puros e testados sem base
 * nenhuma. Aqui está o que fala com o MySQL — e três garantias que só a base
 * pode dar, porque um `if` em TypeScript não as dá:
 *
 *   1. UM PAGAMENTO PAGO POR NEGOCIAÇÃO. A coluna `negociacaoPaga` leva o id
 *      da negociação quando — e só quando — o pagamento fica pago, e tem um
 *      índice único. Dois avisos do euPago a chegar ao mesmo tempo não podem
 *      dar o mesmo trabalho por pago duas vezes: o segundo bate no índice.
 *
 *   2. UM AVISO SÓ CONTA UMA VEZ. `avisosDoEupago` tem índice único em
 *      (trid, estado) e escreve-se com `INSERT IGNORE`. O euPago repete cada
 *      aviso de 2 em 2 minutos e depois de hora a hora durante 24 horas até
 *      lhe responderem 200 — a repetição não é um azar, é o desenho deles.
 *
 *   3. NADA ANDA PARA TRÁS. As transições são `UPDATE … WHERE estado = ?`, e
 *      é o `affectedRows` que diz se pegou. Um aviso de «expirado» que chegue
 *      DEPOIS do «pago» — e chegam fora de ordem — não desfaz o pagamento,
 *      porque já não encontra a linha no estado que esperava.
 *
 * Nenhuma destas três sobrevive a ser escrita como uma leitura seguida de uma
 * escrita: entre as duas cabe outro pedido.
 */

/** Onde um pagamento pode estar. */
export type EstadoDoPagamento =
  /** Pedido ao euPago, à espera que o cliente pague. */
  | "pendente"
  | "pago"
  /** O euPago recusou, ou a criação falhou. */
  | "falhado"
  /** Passou o prazo da referência, ou os cinco minutos do MB WAY. */
  | "expirado"
  | "cancelado"
  | "reembolsado"
  /** O cliente pediu outro meio de pagamento para o mesmo trabalho. */
  | "substituido";

/**
 * ⚠️ OS ESTADOS EM QUE UM PAGAMENTO AINDA PODE SER PAGO — e não é só «pendente».
 *
 * Esta lista nasceu de um erro meu, e é o género de erro que só se vê a
 * desenhar a corrida no papel:
 *
 *   o cliente pede MB WAY, paga, e o aviso vem a caminho;
 *   impaciente, carrega em «pedir outra vez»;
 *   nós fechamos o primeiro como `cancelado`;
 *   o aviso chega — e já não encontra a linha pendente.
 *
 * O cliente ficava sem os 105 € e sem trabalho nenhum registado.
 *
 * O que manda é uma pergunta só: **isto foi fechado por NÓS ou por ELES?**
 *
 *   · `cancelado` fomos nós que desistimos de esperar. O banco dele não sabe
 *     disso, e o dinheiro pode ter saído na mesma;
 *   · `substituido` idem — e pior: uma referência Multibanco substituída
 *     CONTINUA VÁLIDA no homebanking dele. É por aqui que entra o pagamento em
 *     duplicado, e tem de entrar, para ser visto e devolvido;
 *   · `expirado` foi o euPago a dizê-lo, e uma referência expirada não se paga;
 *   · `falhado` nunca chegou a existir referência nenhuma;
 *   · `pago` já está, e é o índice único que impede o resto.
 */
export const AINDA_PODE_SER_PAGO: EstadoDoPagamento[] = [
  "pendente",
  "cancelado",
  "substituido",
];

export type Pagamento = {
  id: number;
  negociacaoId: number;
  pedidoId: number;
  providerId: number;
  metodo: MetodoDePagamento;
  estado: EstadoDoPagamento;
  ambiente: Ambiente;
  /** O que pedimos ao cliente. */
  valor: number;
  /**
   * O cliente pediu factura, e por isso o valor leva o IVA da taxa.
   *
   * Fica gravado porque decide o documento que se emite a seguir — e porque,
   * sem isto, um pagamento de 105,00 € e outro de 106,15 € do mesmo trabalho
   * eram indistinguíveis daqui a seis meses.
   */
  comFactura: boolean;
  /**
   * Um pagamento a sério, feito para PROVAR a integração antes de a cobrança
   * abrir a toda a gente. Ver `podeCobrar` em `eupago.ts`.
   *
   * Fica marcado porque o dinheiro é real e entra na conta como qualquer
   * outro. Sem esta coluna, daqui a três meses ninguém distingue os euros de
   * teste dos euros de clientes — e quem tentar conciliar não percebe de onde
   * vieram. NÃO se esconde dos totais: o dinheiro está lá, e uma conciliação
   * que não bate com o extracto do euPago não serve para nada.
   */
  deTeste: boolean;
  /** O que o euPago confirmou ter recebido. */
  valorPago: number | null;
  /** O que o euPago cobrou pela operação. Sai da parte da CLYON. */
  comissaoEupago: number | null;
  referencia: string | null;
  entidade: string | null;
  /** O que a criação devolveu. NÃO é o `trid` — ver a nota em `marcarPedido`. */
  transacaoId: string | null;
  /** O id da transacção do lado deles, que só o webhook traz. */
  trid: string | null;
  telemovel: string | null;
  expiraEm: Date | null;
  pagoEm: Date | null;
  /**
   * A FATURA DESTE PAGAMENTO JÁ SAIU — 27-10-2026 (d16). Nula até alguém a
   * marcar emitida na fila «Faturas por emitir» dos Pagamentos.
   */
  faturaEmitidaEm: Date | null;
  /**
   * «trabalho» (o pagamento do trabalho) ou «diferenca» (a diferença das horas
   * confirmadas num trabalho por hora, 31-10-2026).
   */
  parte: ParteDoPagamento;
  /** O pagamento na carteira que pagou esta linha (d167); nulo em todas as outras. */
  agrupadoId?: number | null;
  erro: string | null;
  criadoEm: Date;
  actualizadoEm: Date;
};

/*
 * A `parte` de cada linha — «trabalho», «diferenca» e, desde 04-11-2026 (d9),
 * «divida» (a referência do que o profissional deve num pago em mão). Vive em
 * `parte-do-pagamento.ts`, sem base; aqui reexporta-se.
 */
export { lerParte, eDoCliente, daMesmaConta, type ParteDoPagamento } from "./parte-do-pagamento";

let prontas = false;
async function garantirTabelas() {
  if (prontas) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS pagamentos (
      id             INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      negociacaoId   INT UNSIGNED NOT NULL,
      pedidoId       INT NOT NULL,
      providerId     INT UNSIGNED NOT NULL,
      metodo         VARCHAR(20) NOT NULL,
      estado         VARCHAR(20) NOT NULL DEFAULT 'pendente',
      ambiente       VARCHAR(10) NOT NULL,
      valor          DECIMAL(10,2) NOT NULL,
      comFactura     TINYINT(1) NOT NULL DEFAULT 0,
      deTeste        TINYINT(1) NOT NULL DEFAULT 0,
      valorPago      DECIMAL(10,2) NULL DEFAULT NULL,
      comissaoEupago DECIMAL(10,2) NULL DEFAULT NULL,
      referencia     VARCHAR(40) NULL DEFAULT NULL,
      entidade       VARCHAR(20) NULL DEFAULT NULL,
      transacaoId    VARCHAR(80) NULL DEFAULT NULL,
      trid           VARCHAR(60) NULL DEFAULT NULL,
      telemovel      VARCHAR(20) NULL DEFAULT NULL,
      expiraEm       DATETIME NULL DEFAULT NULL,
      pagoEm         DATETIME NULL DEFAULT NULL,
      erro           VARCHAR(255) NULL DEFAULT NULL,
      negociacaoPaga INT UNSIGNED NULL DEFAULT NULL,
      criadoEm       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      actualizadoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_uma_paga (negociacaoPaga),
      UNIQUE KEY uq_trid (trid),
      KEY idx_negociacao (negociacaoId, estado),
      KEY idx_pendentes (estado, criadoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  /*
   * TUDO O QUE O euPAGO NOS DISSE FICA GUARDADO, inclusive o que não soubemos
   * aplicar — e sobretudo esse.
   *
   * O contrato obriga a comunicar-lhes qualquer operação não autorizada em
   * DOIS DIAS ÚTEIS, passados os quais eles não respondem por ela. Isso faz da
   * conciliação uma obrigação contratual, e não se concilia contra um saldo
   * calculado: concilia-se contra o que eles disseram, por ordem de chegada.
   */
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS avisosDoEupago (
      id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      trid          VARCHAR(60) NOT NULL,
      estado        VARCHAR(20) NOT NULL,
      pagamentoId   INT UNSIGNED NULL DEFAULT NULL,
      identificador VARCHAR(120) NULL DEFAULT NULL,
      metodo        VARCHAR(30) NULL DEFAULT NULL,
      valor         DECIMAL(10,2) NULL DEFAULT NULL,
      comissao      DECIMAL(10,2) NULL DEFAULT NULL,
      aplicado      TINYINT(1) NOT NULL DEFAULT 0,
      nota          VARCHAR(255) NULL DEFAULT NULL,
      corpo         TEXT NULL,
      recebidoEm    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_aviso (trid, estado),
      KEY idx_por_aplicar (aplicado, recebidoEm),
      KEY idx_pagamento (pagamentoId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  /*
   * ⚠️ AS BATIDAS À PORTA QUE NÃO ABRIMOS.
   *
   * *«Me ajude com passo a passo para corrigir isso.»* — 22-09-2026, sobre um
   * aviso de pagamento que nunca chegou.
   *
   * Havia duas histórias muito diferentes e nenhuma maneira de as separar:
   *
   *   · o euPago NÃO ESTÁ A CHAMAR — endereço errado, ou no canal errado;
   *   · o euPago ESTÁ A CHAMAR e nós é que recusamos — sem segredo
   *     configurado, ou com um segredo que já não é o dele.
   *
   * A primeira resolve-se no backoffice deles, a segunda no nosso. Sem esta
   * tabela, as duas apareciam como o mesmo silêncio — e quem procura passa a
   * tarde a mexer no sítio errado.
   *
   * ⚠️ NÃO SE GUARDA O CORPO. Quem chega aqui não provou ser o euPago: guardar
   * o que ele mandou era guardar texto de qualquer pessoa da internet. Fica o
   * QUE, o QUANDO e o TAMANHO — que é o que responde à pergunta.
   */
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS avisosRecusados (
      id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      porque          VARCHAR(60) NOT NULL,
      tinhaAssinatura TINYINT(1) NOT NULL DEFAULT 0,
      tamanho         INT UNSIGNED NOT NULL DEFAULT 0,
      recebidoEm      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_quando (recebidoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  /*
   * As colunas que nasceram depois da tabela.
   *
   * `CREATE TABLE IF NOT EXISTS` não acrescenta nada a uma tabela que já
   * existe — e esta já existe em produção desde a primeira vez que alguém
   * abriu o painel. Uma tentativa falhada por «coluna duplicada» é uma ida ao
   * MySQL por arranque a frio, e só por arranque a frio: `prontas` guarda o
   * resto.
   */
  for (const sql of [
    "ALTER TABLE pagamentos ADD COLUMN deTeste TINYINT(1) NOT NULL DEFAULT 0",
    /*
     * A DÍVIDA DO PROFISSIONAL ABATIDA NUM LEVANTAMENTO — 01-10-2026.
     *
     * «Abater no saldo», decisão do dono. A linha `abatimento` diz que a
     * dívida foi paga com o saldo dele; esta coluna diz COM QUAL levantamento,
     * para se poder responder «abatida no levantamento #N» daqui a um ano.
     * Nula em todas as outras linhas. Ver `abater-dividas-no-saldo.ts`.
     */
    "ALTER TABLE pagamentos ADD COLUMN levantamentoId INT UNSIGNED NULL DEFAULT NULL",
    /*
     * A FATURA POR EMITIR — 27-10-2026 (d16). Um pagamento confirmado com
     * fatura entra na fila até alguém dizer que a fatura saiu. Só acrescenta:
     * nenhuma linha existente muda de valor nem de estado.
     */
    "ALTER TABLE pagamentos ADD COLUMN faturaEmitidaEm DATETIME NULL DEFAULT NULL",
    /*
     * QUEM GEROU A REFERÊNCIA — 27-10-2026 (d14). O id do colaborador do
     * backoffice; nulo nas antigas e nas que o cliente pede no site. Serve o
     * limite diário por assistente (`geradasPorNasUltimas24h`).
     */
    "ALTER TABLE pagamentos ADD COLUMN geradoPor INT UNSIGNED NULL DEFAULT NULL",
    /*
     * A DIFERENÇA DAS HORAS — 31-10-2026. Num trabalho por hora o cliente paga
     * a estimativa; confirmadas as horas, se o total for maior, a diferença
     * paga-se à parte (`parte = 'diferenca'`), com o seu índice único: o
     * `negociacaoPaga` continua a dizer que o trabalho está pago UMA vez, e a
     * `diferencaPaga` que a diferença está paga uma vez.
     */
    "ALTER TABLE pagamentos ADD COLUMN parte VARCHAR(12) NOT NULL DEFAULT 'trabalho'",
    "ALTER TABLE pagamentos ADD COLUMN diferencaPaga INT UNSIGNED NULL DEFAULT NULL",
    "ALTER TABLE pagamentos ADD UNIQUE KEY uq_uma_diferenca (diferencaPaga)",
    /*
     * OS 500 DO WEBHOOK TAMBÉM FICAM À VISTA — 02-11-2026. Um aviso que passou
     * a assinatura e que nós não conseguimos tratar (corpo noutra forma, base
     * em baixo) aparecia como «0 avisos». Fica nesta tabela com o código 500 e
     * o motivo, nunca o corpo.
     */
    "ALTER TABLE avisosRecusados ADD COLUMN codigo SMALLINT UNSIGNED NOT NULL DEFAULT 401",
    "ALTER TABLE avisosRecusados MODIFY COLUMN porque VARCHAR(255) NOT NULL",
    /*
     * A FORMA DO AVISO QUE NÃO SOUBEMOS LER — 16-11-2026 (d50). Só os nomes
     * dos campos (`formaDoCorpo`), nunca um valor: diz o que o euPago mudou
     * no corpo sem guardar dados de ninguém. Nula nas linhas antigas.
     */
    "ALTER TABLE avisosRecusados ADD COLUMN forma VARCHAR(500) NULL DEFAULT NULL",
    /*
     * A CONTA ONDE ENTROU A TRANSFERÊNCIA — d66 (18-11-2026). O rótulo da
     * lista das Configs (nome e últimos 4 dígitos, nunca o IBAN). Nula nas
     * antigas e em tudo o que não é transferência.
     */
    "ALTER TABLE pagamentos ADD COLUMN contaDeDestino VARCHAR(60) NULL DEFAULT NULL",
    /*
     * O PAGAMENTO NA CARTEIRA QUE PAGOU ESTA LINHA — d167 (30-11-2026). Uma
     * referência pelo total de vários trabalhos (`pagamentosAgrupados`): cada
     * trabalho fica pago na sua linha, como sempre, e esta coluna diz qual foi
     * o pagamento único. Nula em todas as outras. Só acrescenta.
     */
    "ALTER TABLE pagamentos ADD COLUMN agrupadoId INT UNSIGNED NULL DEFAULT NULL",
    "ALTER TABLE pagamentos ADD KEY idx_agrupado (agrupadoId)",
  ]) {
    try {
      await pool.execute(sql);
    } catch {
      // Já lá estava. É o caso normal a partir da segunda vez.
    }
  }

  prontas = true;
}

/**
 * ⚠️ UM INTEIRO PARA IR DENTRO DO SQL — porque `LIMIT ?` NÃO FUNCIONA.
 *
 * O `pool.execute` do mysql2 usa instruções preparadas, e o MySQL não aceita
 * marcadores em `LIMIT` nem em `INTERVAL ? MINUTE`. Não falha a compilar nem
 * avisa: rebenta em produção com «Incorrect arguments to mysqld_stmt_execute»,
 * e o ecrã diz só «Não foi possível ler os pagamentos».
 *
 * Foi exactamente o que aconteceu a 17-09-2026 — e o resto de `db.ts` já fazia
 * isto assim há meses. Escrevi as consultas novas sem olhar para o lado.
 *
 * Interpolar é seguro AQUI e só aqui: o valor passa por `Math.floor` e por um
 * tecto, e o que sai desta função é sempre um número. Nunca se faça isto com
 * nada que venha de fora.
 */
function inteiro(v: number, minimo: number, maximo: number): number {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return minimo;
  return Math.max(minimo, Math.min(maximo, n));
}

/** O MySQL devolve DECIMAL como texto. Um `Number` esquecido soma «10»+«5»=«105». */
function numero(v: unknown): number | null {
  if (v == null) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function comoPagamento(l: Record<string, unknown>): Pagamento {
  return {
    id: Number(l.id),
    negociacaoId: Number(l.negociacaoId),
    pedidoId: Number(l.pedidoId),
    providerId: Number(l.providerId),
    metodo: String(l.metodo) as MetodoDePagamento,
    estado: String(l.estado) as EstadoDoPagamento,
    ambiente: String(l.ambiente) as Ambiente,
    valor: numero(l.valor) ?? 0,
    comFactura: Number(l.comFactura) === 1,
    deTeste: Number(l.deTeste) === 1,
    valorPago: numero(l.valorPago),
    comissaoEupago: numero(l.comissaoEupago),
    referencia: (l.referencia as string) ?? null,
    entidade: (l.entidade as string) ?? null,
    transacaoId: (l.transacaoId as string) ?? null,
    trid: (l.trid as string) ?? null,
    telemovel: (l.telemovel as string) ?? null,
    expiraEm: (l.expiraEm as Date) ?? null,
    pagoEm: (l.pagoEm as Date) ?? null,
    faturaEmitidaEm: (l.faturaEmitidaEm as Date) ?? null,
    parte: lerParte(l.parte),
    agrupadoId: l.agrupadoId == null ? null : Number(l.agrupadoId),
    erro: (l.erro as string) ?? null,
    criadoEm: l.criadoEm as Date,
    actualizadoEm: l.actualizadoEm as Date,
  };
}

/**
 * Abre a linha ANTES de falar com o euPago.
 *
 * A ordem não é arbitrária: o `identifier` que vai no pedido é feito a partir
 * deste id, e é por ele que o webhook volta a encontrar o pagamento. Pedir
 * primeiro e gravar depois deixava uma janela em que o euPago já tinha cobrado
 * e nós ainda não sabíamos a quem — e é uma janela em que o webhook chega,
 * porque o MB WAY é instantâneo.
 */
export async function abrirPagamento(d: {
  negociacaoId: number;
  pedidoId: number;
  providerId: number;
  metodo: MetodoDePagamento;
  ambiente: Ambiente;
  valor: number;
  comFactura: boolean;
  /** Dinheiro a sério, mas para provar a integração. Ver `podeCobrar`. */
  deTeste?: boolean;
  telemovel?: string | null;
  expiraEm?: Date | null;
  /** O colaborador do backoffice que a gerou (27-10-2026, d14). */
  geradoPor?: number | null;
  /** A diferença das horas (31-10-2026); sem nada, o pagamento do trabalho. */
  parte?: ParteDoPagamento;
  /** O pagamento na carteira que paga esta linha (d167). */
  agrupadoId?: number | null;
}): Promise<number> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [r] = (await pool.execute(
    `INSERT INTO pagamentos
       (negociacaoId, pedidoId, providerId, metodo, ambiente, valor, comFactura,
        deTeste, telemovel, expiraEm, geradoPor, parte, agrupadoId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      d.negociacaoId,
      d.pedidoId,
      d.providerId,
      d.metodo,
      d.ambiente,
      d.valor,
      d.comFactura ? 1 : 0,
      d.deTeste ? 1 : 0,
      d.telemovel ?? null,
      d.expiraEm ? toMySQLDateTime(d.expiraEm) : null,
      d.geradoPor ?? null,
      d.parte ?? "trabalho",
      d.agrupadoId ?? null,
    ],
  )) as any[];
  return Number((r as { insertId?: number })?.insertId ?? 0);
}

/**
 * QUANTAS REFERÊNCIAS ESTE COLABORADOR GEROU NAS ÚLTIMAS 24 HORAS — 27-10-2026
 * (d14). Conta todas as que pediu ao euPago, também as que falharam: cada uma
 * foi um pedido real. Uma Multibanco reaproveitada não abre linha e não conta.
 */
export async function geradasPorNasUltimas24h(colaboradorId: number): Promise<number> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT COUNT(*) AS n FROM pagamentos
      WHERE geradoPor = ? AND criadoEm >= DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
    [colaboradorId],
  )) as any[];
  return Number((linhas as Array<{ n?: unknown }>)[0]?.n ?? 0);
}

/**
 * O euPago aceitou: guarda a referência que o cliente vai usar.
 *
 * ⚠️ `transacaoId` NÃO VAI PARA A COLUNA `trid`, e a distinção custou uma
 * leitura atenta da documentação: a criação do MB WAY devolve `transactionID`
 * e o webhook traz `trid`, e a documentação nunca diz que são o mesmo — um é
 * texto, o outro é inteiro. Escrevê-los na mesma coluna arriscava disparar o
 * índice único de `trid` com um valor que não é um `trid`, e um pagamento
 * legítimo passava a não poder ser dado por pago.
 */
export async function marcarPedido(
  id: number,
  d: { referencia: string; entidade: string | null; transacaoId: string | null; expiraEm?: Date | null },
): Promise<void> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `UPDATE pagamentos
        SET referencia = ?, entidade = ?, transacaoId = ?,
            expiraEm = COALESCE(?, expiraEm)
      WHERE id = ? AND estado = 'pendente'`,
    [
      d.referencia.slice(0, 40),
      d.entidade?.slice(0, 20) ?? null,
      d.transacaoId?.slice(0, 80) ?? null,
      d.expiraEm ? toMySQLDateTime(d.expiraEm) : null,
      id,
    ],
  );
  await substituirAsAnteriores(id);
}

/**
 * UMA REFERÊNCIA NOVA ANULA AS ANTERIORES DO MESMO TRABALHO — 27-10-2026 (d16).
 *
 * Quando se gera outra referência (outro valor, outra factura, outro método),
 * as que ficaram pendentes passam a `substituido`. Não se apagam nem se lhes
 * muda o valor: uma Multibanco substituída continua a poder ser paga no banco
 * do cliente, e é por isso que `substituido` está em `AINDA_PODE_SER_PAGO` —
 * se for paga, o aviso tem de encontrar a linha. O que a impede de fechar o
 * pedido por um valor que já não é o que se pede é `pagamentoForaDeVigor`.
 *
 * Chama-se de `marcarPedido`, que é o passo em que o euPago já aceitou a nova:
 * se a nova falhar, as anteriores continuam como estavam.
 */
export async function substituirAsAnteriores(novoId: number): Promise<void> {
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT negociacaoId, metodo, valor, comFactura, parte FROM pagamentos WHERE id = ? LIMIT 1",
    [novoId],
  )) as any[];
  const nova = (linhas as Array<Record<string, unknown>>)[0];
  const negociacaoId = Number(nova?.negociacaoId ?? 0);
  if (!negociacaoId) return;
  /*
   * O MESMO MÉTODO, OU OUTRO VALOR, OU OUTRA FATURA — 27-10-2026 (d14). Na
   * adjudicação podem ir ao cliente, de uma vez, uma Multibanco e um MB WAY
   * do mesmo valor: são duas formas de pagar o mesmo, e a primeira não anula
   * a segunda. O que se anula é a referência que a nova veio substituir.
   *
   * A dívida do profissional e as referências do cliente não se substituem
   * umas às outras (04-11-2026, d9): são contas diferentes.
   */
  await pool.execute(
    `UPDATE pagamentos SET estado = 'substituido'
      WHERE negociacaoId = ? AND id <> ? AND estado = 'pendente'
        AND (parte = 'divida') = ?
        AND (metodo = ? OR ABS(valor - ?) > 0.011 OR comFactura <> ?)`,
    [
      negociacaoId,
      novoId,
      lerParte(nova?.parte) === "divida" ? 1 : 0,
      String(nova?.metodo ?? ""),
      Number(nova?.valor ?? 0),
      Number(nova?.comFactura ?? 0),
    ],
  );
}

/** O euPago recusou, ou a rede caiu. A linha fica, com o motivo. */
export async function marcarFalhado(id: number, erro: string): Promise<void> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `UPDATE pagamentos SET estado = 'falhado', erro = ? WHERE id = ? AND estado = 'pendente'`,
    [erro.slice(0, 255), id],
  );
}

export async function pagamentoPorId(id: number): Promise<Pagamento | null> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute("SELECT * FROM pagamentos WHERE id = ? LIMIT 1", [
    id,
  ])) as any[];
  const l = (linhas as Record<string, unknown>[])[0];
  return l ? comoPagamento(l) : null;
}

export async function pagamentosDaNegociacao(negociacaoId: number): Promise<Pagamento[]> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT * FROM pagamentos WHERE negociacaoId = ? ORDER BY id DESC",
    [negociacaoId],
  )) as any[];
  return (linhas as Record<string, unknown>[]).map(comoPagamento);
}

/**
 * OS PAGAMENTOS DE VÁRIAS NEGOCIAÇÕES NUMA CONSULTA SÓ — 15-11-2026 (d31), para
 * as listas (os Pagamentos, as Carteiras) perguntarem pelo modelo de cada
 * trabalho sem uma viagem à base por linha. A mesma leitura de
 * `pagamentosDaNegociacao`, agrupada pela negociação.
 */
export async function pagamentosDasNegociacoes(negociacaoIds: ReadonlyArray<number>): Promise<Map<number, Pagamento[]>> {
  const mapa = new Map<number, Pagamento[]>();
  const ids = [...new Set(negociacaoIds.filter((id) => Number.isInteger(id) && id > 0))];
  if (ids.length === 0) return mapa;
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  for (let i = 0; i < ids.length; i += 500) {
    const lote = ids.slice(i, i + 500);
    const [linhas] = (await pool.execute(
      `SELECT * FROM pagamentos WHERE negociacaoId IN (${lote.map(() => "?").join(",")}) ORDER BY id DESC`,
      lote,
    )) as any[];
    for (const l of linhas as Record<string, unknown>[]) {
      const p = comoPagamento(l);
      const lista = mapa.get(p.negociacaoId);
      if (lista) lista.push(p);
      else mapa.set(p.negociacaoId, [p]);
    }
  }
  return mapa;
}

/**
 * Guarda o aviso, e diz se é a primeira vez que o vemos.
 *
 * `INSERT IGNORE` sobre o índice único (trid, estado): se voltar `false`, este
 * aviso EXACTO já foi tratado e não há nada a fazer senão responder 200 para o
 * euPago parar de insistir. Não é um `if` a verificar antes — é o índice a
 * recusar, e por isso não há janela entre a verificação e a escrita.
 *
 * O mesmo `trid` chega várias vezes com estados DIFERENTES ao longo da vida da
 * transacção (pago, e mais tarde reembolsado), e por isso o índice é sobre os
 * dois e não só sobre o `trid`.
 */
export async function guardarAviso(
  aviso: AvisoDoEupago,
  corpoCru: string,
): Promise<{
  novo: boolean;
  avisoId: number;
  /**
   * Do aviso que JÁ lá estava, quando `novo` é falso — 27-10-2026 (d16).
   * `aplicado` falso com `nota` nula quer dizer que a primeira vez falhou a
   * meio (a base caiu, um timeout): a repetição do euPago tem de o aplicar.
   */
  aplicado: boolean;
  nota: string | null;
}> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [r] = (await pool.execute(
    `INSERT IGNORE INTO avisosDoEupago
       (trid, estado, pagamentoId, identificador, metodo, valor, comissao, corpo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      aviso.trid.slice(0, 60),
      aviso.estado,
      aviso.pagamentoId,
      aviso.identificador?.slice(0, 120) ?? null,
      aviso.metodo?.slice(0, 30) ?? null,
      aviso.valor,
      aviso.comissao,
      // O corpo cru fica inteiro. É a única prova do que eles disseram, e é
      // o que se põe ao lado do extracto quando um número não bate certo.
      corpoCru.slice(0, 60_000),
    ],
  )) as any[];

  const linha = r as { affectedRows?: number; insertId?: number };
  if (Number(linha?.affectedRows ?? 0) > 0) {
    return { novo: true, avisoId: Number(linha?.insertId ?? 0), aplicado: false, nota: null };
  }

  const [ja] = (await pool.execute(
    "SELECT id, aplicado, nota FROM avisosDoEupago WHERE trid = ? AND estado = ? LIMIT 1",
    [aviso.trid.slice(0, 60), aviso.estado],
  )) as any[];
  const l = (ja as Array<Record<string, unknown>>)[0];
  return {
    novo: false,
    avisoId: Number(l?.id ?? 0),
    // Sem linha (não devia acontecer) conta como aplicado: não se reaplica às cegas.
    aplicado: l ? Number(l.aplicado) === 1 : true,
    nota: l ? ((l.nota as string | null) ?? null) : null,
  };
}

/**
 * UM AVISO QUE FICOU A MEIO — 27-10-2026 (d16).
 *
 * Guardado (`recebido`), nunca aplicado e sem nota nenhuma: a primeira vez
 * rebentou entre guardar e aplicar, a rota respondeu 500 e o euPago voltou.
 * Responder 200 a esta repetição sem aplicar era perder o pagamento em
 * silêncio. Aplicar outra vez é seguro: `darPorPago` só pega numa linha que
 * ainda pode ser paga, e o índice único impede o segundo pago.
 */
export function avisoFicouAMeio(g: { novo: boolean; aplicado: boolean; nota: string | null }): boolean {
  return !g.novo && !g.aplicado && g.nota == null;
}

/** O que se escreveu no aviso depois de se tentar aplicá-lo. */
export async function anotarAviso(
  trid: string,
  estado: EstadoDoAviso,
  d: { aplicado: boolean; nota?: string | null },
): Promise<void> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    // `aplicado = 0`: uma repetição que chegue depois de aplicado, ou duas ao
    // mesmo tempo, não desfaz o que já foi aplicado — 27-10-2026 (d16).
    `UPDATE avisosDoEupago SET aplicado = ?, nota = ? WHERE trid = ? AND estado = ? AND aplicado = 0`,
    [d.aplicado ? 1 : 0, d.nota?.slice(0, 255) ?? null, trid.slice(0, 60), estado],
  );
}

/** Um aviso do euPago pelo número da linha — para o «Dispensar» (19-11-2026, d72). */
export async function avisoPorId(id: number): Promise<AvisoPorAplicar & { aplicado: boolean } | null> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT id, trid, estado, pagamentoId, valor, metodo, nota, recebidoEm, aplicado
       FROM avisosDoEupago WHERE id = ? LIMIT 1`,
    [id],
  )) as any[];
  const l = (linhas as Record<string, unknown>[])[0];
  if (!l) return null;
  return {
    id: Number(l.id),
    trid: String(l.trid),
    estado: String(l.estado),
    pagamentoId: l.pagamentoId == null ? null : Number(l.pagamentoId),
    valor: numero(l.valor),
    metodo: (l.metodo as string) ?? null,
    nota: (l.nota as string) ?? null,
    recebidoEm: l.recebidoEm as Date,
    aplicado: Number(l.aplicado) === 1,
  };
}

/**
 * «DISPENSAR» UM AVISO POR APLICAR — 19-11-2026 (d72). Fica `aplicado = 1` com
 * a nota de quem e porquê; a linha nunca se apaga. Só pega num aviso ainda por
 * aplicar: dois cliques, ou um aviso aplicado entretanto, não reescrevem nada.
 */
export async function dispensarAviso(id: number, nota: string): Promise<boolean> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE avisosDoEupago SET aplicado = 1, nota = ? WHERE id = ? AND aplicado = 0`,
    [nota.slice(0, 255), id],
  )) as any[];
  return Number((r as { affectedRows?: number })?.affectedRows ?? 0) > 0;
}

/** O código de erro do MySQL para uma chave única violada. */
const CHAVE_REPETIDA = "ER_DUP_ENTRY";

export type ResultadoDeAplicar =
  | { feito: true }
  /** Não pegou: a linha já não estava no estado que este aviso esperava. */
  | { feito: false; porque: string; duplicado?: boolean };

/**
 * DÁ O PAGAMENTO POR PAGO — e é a escrita mais importante de todo o produto.
 *
 * Três coisas acontecem numa só instrução, e é de propósito:
 *
 *   · `WHERE estado = 'pendente'` — um aviso que chegue fora de ordem não
 *     encontra a linha e não faz nada. Sem isto, um «expirado» atrasado
 *     desfazia um pagamento já feito;
 *   · `negociacaoPaga = ?` com índice único — se OUTRO pagamento da mesma
 *     negociação já estiver pago, isto rebenta em vez de dar o mesmo trabalho
 *     por pago duas vezes. Acontece a sério: o cliente paga o MB WAY e depois
 *     paga também a referência Multibanco que tinha ficado aberta;
 *   · o `trid`, que tem o seu próprio índice único.
 *
 * O duplicado NÃO é um erro a esconder. É dinheiro a mais na nossa conta que é
 * do cliente, e tem de aparecer a alguém para ser devolvido — é por isso que
 * sai identificado em vez de ser engolido num `catch`.
 */
export async function darPorPago(
  pagamentoId: number,
  negociacaoId: number,
  d: { trid: string; valorPago: number | null; comissao: number | null; quando: Date | null },
  /**
   * O aviso do euPago que traz este pagamento — 27-10-2026 (d16). Fica
   * `aplicado` NA MESMA TRANSACÇÃO que dá o pagamento por pago: ou as duas
   * coisas ficam escritas, ou nenhuma, e o euPago repete.
   */
  aviso?: { trid: string; estado: EstadoDoAviso },
): Promise<ResultadoDeAplicar> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const podeAinda = AINDA_PODE_SER_PAGO.map(() => "?").join(", ");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    /*
     * QUE DÍVIDA À PARTE É ESTA — d38 v2. Num pago em mão, a negociação fechou-se
     * pelo registo «pago ao profissional»; num trabalho pago pela plataforma, a
     * única dívida à parte é o acerto da folha final (`tridDaDividaAParte`).
     */
    const [fechou] = (await conn.execute(
      `SELECT metodo FROM pagamentos WHERE negociacaoPaga = ? AND estado = 'pago' LIMIT 1`,
      [negociacaoId],
    )) as any[];
    const tridAParte = tridDaDividaAParte(negociacaoId, (fechou as Array<{ metodo?: unknown }>)[0]?.metodo);
    /*
     * A DÍVIDA DE UM PAGO EM MÃO — 04-11-2026 (d9). A negociação já está
     * fechada pelo registo `ao_profissional`: esta linha não lhe toca, e o
     * seu `trid` passa a ser o da linha à parte (`tridDoAbatimentoAParte`),
     * cujo índice único impede a mesma dívida de se pagar duas vezes — por
     * outra referência, abatida no saldo ou registada à mão. O `trid` do
     * euPago fica no aviso (`avisosDoEupago`, com o número do pagamento).
     */
    const [r] = (await conn.execute(
      `UPDATE pagamentos
          SET estado = 'pago',
              negociacaoPaga = IF(parte IN ('diferenca', 'divida'), NULL, ?),
              diferencaPaga = IF(parte = 'diferenca', ?, NULL),
              trid = IF(parte = 'divida', ?, ?),
              valorPago = ?, comissaoEupago = ?, pagoEm = ?, erro = NULL
        WHERE id = ? AND estado IN (${podeAinda})`,
      [
        negociacaoId,
        negociacaoId,
        tridAParte,
        d.trid.slice(0, 60),
        d.valorPago,
        d.comissao,
        toMySQLDateTime(d.quando ?? new Date()),
        pagamentoId,
        ...AINDA_PODE_SER_PAGO,
      ],
    )) as any[];

    if (Number((r as { affectedRows?: number })?.affectedRows ?? 0) > 0) {
      // As outras hipóteses de pagamento deste trabalho deixam de fazer
      // sentido: o ecrã do cliente tem de parar de as oferecer.
      // Só as da mesma parte: pagar a diferença das horas não fecha nada do
      // pagamento do trabalho, nem o contrário (31-10-2026).
      const [estaParte] = (await conn.execute(`SELECT parte FROM pagamentos WHERE id = ?`, [pagamentoId])) as any[];
      const parte = lerParte((estaParte as Array<{ parte?: unknown }>)[0]?.parte);
      await conn.execute(
        `UPDATE pagamentos SET estado = 'substituido'
          WHERE negociacaoId = ? AND id <> ? AND estado = 'pendente' AND parte = ?`,
        [negociacaoId, pagamentoId, parte],
      );
      if (aviso) {
        await conn.execute(
          `UPDATE avisosDoEupago SET aplicado = 1, nota = NULL WHERE trid = ? AND estado = ?`,
          [aviso.trid.slice(0, 60), aviso.estado],
        );
      }
      await conn.commit();
      return { feito: true };
    }
    await conn.rollback();
    return {
      feito: false,
      porque: "O pagamento já estava fechado de uma forma que não admite pagamento.",
    };
  } catch (e) {
    try {
      await conn.rollback();
    } catch {
      // A ligação caiu: o MySQL desfaz sozinho o que não foi confirmado.
    }
    const codigo = (e as { code?: string })?.code;
    if (codigo === CHAVE_REPETIDA) {
      return {
        feito: false,
        duplicado: true,
        porque:
          "Este trabalho já tinha um pagamento pago. O cliente pagou duas vezes — " +
          "há um valor a devolver.",
      };
    }
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * Fecha um pagamento que não vai acontecer.
 *
 * Só sai de `pendente`: um «expirado» que chegue depois do «pago» não pode
 * desfazer nada. É a mesma defesa de `darPorPago`, do outro lado.
 */
export async function fecharSemPagar(
  pagamentoId: number,
  estado: Extract<EstadoDoPagamento, "expirado" | "cancelado" | "falhado">,
  d: { trid?: string | null; motivo?: string | null } = {},
): Promise<ResultadoDeAplicar> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE pagamentos
        SET estado = ?, trid = COALESCE(trid, ?), erro = ?
      WHERE id = ? AND estado = 'pendente'`,
    [estado, d.trid?.slice(0, 60) ?? null, d.motivo?.slice(0, 255) ?? null, pagamentoId],
  )) as any[];
  return Number((r as { affectedRows?: number })?.affectedRows ?? 0) > 0
    ? { feito: true }
    : { feito: false, porque: "O pagamento já não estava pendente." };
}

/**
 * O euPago devolveu o dinheiro ao cliente.
 *
 * ⚠️ `negociacaoPaga` VOLTA A NULO, e isso é o oposto de um detalhe: sem isso,
 * um trabalho reembolsado ficava para sempre a ocupar o índice único e o
 * cliente nunca mais o podia pagar. Um reembolso desfaz o pagamento; tem de
 * desfazer também a marca que diz que ele existiu.
 *
 * A linha não é apagada nem reescrita no valor: fica `reembolsado`, com o
 * `pagoEm` intacto. Houve um pagamento, e houve uma devolução — são dois
 * factos, e o livro guarda os dois.
 */
export async function darPorReembolsado(
  pagamentoId: number,
  d: { trid: string; valor: number | null },
): Promise<ResultadoDeAplicar> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE pagamentos
        SET estado = 'reembolsado', negociacaoPaga = NULL, diferencaPaga = NULL,
            erro = ?
      WHERE id = ? AND estado = 'pago'`,
    [
      d.valor != null ? `Reembolsado ${d.valor.toFixed(2)} € (trid ${d.trid}).` : null,
      pagamentoId,
    ],
  )) as any[];
  return Number((r as { affectedRows?: number })?.affectedRows ?? 0) > 0
    ? { feito: true }
    : { feito: false, porque: "O pagamento não estava pago." };
}

/**
 * Os pendentes com idade — a matéria-prima da sondagem de recurso.
 *
 * O webhook é a fonte da verdade e não é de confiar: se o nosso servidor
 * estiver em baixo mais de 24 horas, o euPago desiste, e fica um cliente que
 * pagou com um ecrã a dizer que não pagou. Não há aviso nenhum a avisar que um
 * aviso não chegou — por isso a pergunta tem de partir de cá.
 *
 * ⚠️ SÓ MULTIBANCO, e é uma limitação e não uma escolha: o `multibanco/info`
 * pergunta POR REFERÊNCIA, e uma operação MB WAY não tem referência que se
 * consulte por aí. A consulta equivalente para MB WAY (`TRID Information`) usa
 * OAuth, que é outro mecanismo e fica para quando fizer falta. Na prática dói
 * pouco: o MB WAY resolve-se em cinco minutos ou não se resolve.
 *
 * E NÃO SE FECHA NADA POR IDADE. Um MB WAY antigo fica `pendente` para sempre
 * de propósito: se o marcássemos expirado e o aviso de pagamento chegasse
 * atrasado, já não havia linha onde o aplicar. O ecrã do cliente mostra-o como
 * expirado pela data; a base guarda a porta aberta.
 */
/*
 * 27-10-2026 (d16) — DUAS COISAS MUDARAM AQUI, e o texto de cima ficou como
 * história:
 *
 *   · O MB WAY TAMBÉM SE PERGUNTA. A criação do MB WAY devolve uma referência
 *     (`reference`), e é por ela que se pergunta, pelo mesmo caminho. A
 *     leitura continua do lado seguro: só conta como pago com o valor a bater
 *     (ver `consultaDaPago`); se o euPago não souber responder por ela, fica
 *     por confirmar e nada muda.
 *   · AS MAIS RECENTES PRIMEIRO, E SÓ AS DOS ÚLTIMOS DIAS. Pela ordem antiga
 *     (as mais velhas primeiro, sem janela), trinta referências caducadas
 *     tapavam as novas para sempre. As que passaram o prazo fecham-se na
 *     rotina como `expirado` (ver `fechaPorCaducar`).
 */
export async function pendentesParaSondar(
  minutosMinimos: number,
  limite = 50,
  metodo: MetodoDePagamento = "multibanco",
  diasMaximos = 10,
): Promise<Pagamento[]> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT * FROM pagamentos
      WHERE (estado = 'pendente' OR (estado = 'cancelado' AND erro LIKE ?))
        AND metodo = ?
        AND referencia IS NOT NULL
        AND criadoEm <= DATE_SUB(NOW(), INTERVAL ${inteiro(minutosMinimos, 1, 10_080)} MINUTE)
        AND criadoEm >= DATE_SUB(NOW(), INTERVAL ${inteiro(diasMaximos, 1, 60)} DAY)
      ORDER BY criadoEm DESC
      LIMIT ${inteiro(limite, 1, 200)}`,
    // d195: as anuladas pelo acerto continuam a perguntar-se — se o parceiro as pagar, aplicam-se à dívida.
    [LIKE_DA_D195, metodo === "mbway" ? "mbway" : "multibanco"],
  )) as any[];
  return (linhas as Record<string, unknown>[]).map(comoPagamento);
}

/**
 * UM PEDIDO CANCELADO, ARQUIVADO OU REJEITADO NÃO DEIXA PAGAMENTOS ABERTOS —
 * 02-11-2026 (o #551: cancelado pelo cliente às 12:48 e o MB WAY ainda
 * «pendente» nos Pagamentos). Os pendentes fecham como `cancelado`, pelo
 * `fecharSemPagar` de sempre, com o motivo que `pagamentoForaDeVigor`
 * reconhece se o dinheiro entrar depois. Devolve quantos fechou. O euPago não
 * tem na nossa integração forma de anular uma referência nem um MB WAY: fecha-se
 * do nosso lado, e o aviso de um pago tardio fica à vista para devolver.
 */
export async function fecharPagamentosDoPedido(pedidoId: number, motivo: string): Promise<number> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT id FROM pagamentos WHERE pedidoId = ? AND estado = 'pendente'",
    [pedidoId],
  )) as any[];
  let fechados = 0;
  for (const l of linhas as Array<{ id: number }>) {
    const r = await fecharSemPagar(Number(l.id), "cancelado", { motivo });
    if (r.feito) fechados += 1;
  }
  return fechados;
}

/**
 * OS QUE JÁ FICARAM PARA TRÁS — 02-11-2026. Pagamentos pendentes de pedidos
 * já cancelados, arquivados ou rejeitados (de antes desta regra, ou de um
 * caminho que fechou o pedido sem passar por ela). A conferência de hora a
 * hora fecha-os.
 */
export async function pedidosFechadosComPagamentosAbertos(limite = 50): Promise<Array<{ pedidoId: number; status: string }>> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT DISTINCT p.pedidoId, o.status
       FROM pagamentos p JOIN simulatorOrders o ON o.id = p.pedidoId
      WHERE p.estado = 'pendente' AND o.status IN ('cancelado', 'arquivado', 'rejeitado')
      LIMIT ${inteiro(limite, 1, 200)}`,
  )) as any[];
  return (linhas as Array<{ pedidoId: number; status: string }>).map((l) => ({
    pedidoId: Number(l.pedidoId),
    status: String(l.status),
  }));
}

/**
 * TODAS AS TRANSFERÊNCIAS BANCÁRIAS À ESPERA, para o topo dos Pagamentos —
 * 02-11-2026. A equipa confere o extracto e carrega em «Recebido».
 */
export async function transferenciasPendentes(limite = 50): Promise<Pagamento[]> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT * FROM pagamentos
      WHERE metodo = 'transferencia' AND estado = 'pendente'
        AND (expiraEm IS NULL OR expiraEm > NOW())
      ORDER BY pedidoId DESC
      LIMIT ${inteiro(limite, 1, 200)}`,
  )) as any[];
  return (linhas as Record<string, unknown>[]).map(comoPagamento);
}

/**
 * AS TRANSFERÊNCIAS BANCÁRIAS À ESPERA — 02-11-2026. Das negociações dadas, as
 * que têm o cliente a pagar por transferência (linha `transferencia`
 * pendente e dentro do prazo). O parceiro vê que o pagamento vem a caminho.
 */
export async function transferenciasAEspera(negociacaoIds: number[]): Promise<Set<number>> {
  const ids = [...new Set(negociacaoIds.filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) return new Set();
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT DISTINCT negociacaoId FROM pagamentos
      WHERE negociacaoId IN (${ids.map(() => "?").join(", ")})
        AND metodo = transferencia AND estado = pendente AND parte = trabalho
        AND (expiraEm IS NULL OR expiraEm > NOW())`,
    ids,
  )) as any[];
  return new Set((linhas as Array<{ negociacaoId: number }>).map((l) => Number(l.negociacaoId)));
}

/**
 * A fila «Faturas por emitir» — ver `faturas-por-emitir.ts`. Cada linha diz se
 * é uma fatura da CLYON ao parceiro (`aoParceiro`, d163: a taxa de um trabalho
 * da fatura única, sem IVA).
 */
export async function faturasPorEmitir(limite = 50): Promise<Array<Pagamento & { aoParceiro: boolean }>> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT pg.*, ${SQL_AO_PARCEIRO_NA_FILA} ${SQL_DAS_FATURAS_POR_EMITIR}
      ORDER BY pg.pagoEm ASC
      LIMIT ${inteiro(limite, 1, 200)}`,
  )) as any[];
  return (linhas as Record<string, unknown>[]).map((l) => ({ ...comoPagamento(l), aoParceiro: Number(l.aoParceiro) === 1 }));
}

/** A fatura saiu. Só uma vez, e só num pagamento pago com fatura — ou a taxa paga por um parceiro (a fatura da CLYON ao parceiro, d163). */
export async function marcarFaturaEmitida(pagamentoId: number): Promise<boolean> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE pagamentos SET faturaEmitidaEm = NOW()
      WHERE id = ? AND estado = 'pago' AND (comFactura = 1 OR parte = 'divida') AND faturaEmitidaEm IS NULL`,
    [pagamentoId],
  )) as any[];
  return Number((r as { affectedRows?: number })?.affectedRows ?? 0) > 0;
}

/**
 * QUAIS DESTES TRABALHOS É QUE O CLIENTE JÁ PAGOU — e quando.
 *
 * É a ponte entre a tabela dos pagamentos e a carteira do profissional, e é a
 * consulta que impede a CLYON de transferir dinheiro que nunca recebeu: sem
 * ela, um trabalho confirmado pelo cliente contava como «disponível» tivesse
 * ele pago ou não.
 *
 * Uma consulta para a lista toda, e não uma por negociação. A carteira de um
 * profissional com quarenta trabalhos fazia quarenta viagens ao MySQL — e a
 * carteira abre-se a cada visita ao painel.
 *
 * Lê a coluna `negociacaoPaga` e não `estado = 'pago'` de propósito: é a mesma
 * coluna do índice único, e por isso é impossível haver aqui duas linhas para o
 * mesmo trabalho. Um reembolso põe-na a nulo e o trabalho volta a contar como
 * por cobrar — que é o que ele passa a ser.
 */
export async function negociacoesPagas(
  negociacaoIds: number[],
): Promise<Map<number, Date>> {
  const detalhe = await negociacoesPagasComDetalhe(negociacaoIds);
  return new Map([...detalhe].map(([id, p]) => [id, p.pagoEm]));
}

/**
 * O PAGAMENTO QUE FECHOU CADA NEGOCIAÇÃO — com o método, o valor e o
 * levantamento. 01-10-2026.
 *
 * A mesma consulta de `negociacoesPagas` (a mesma coluna, o mesmo índice
 * único), com o que a carteira passou a precisar de saber: se a dívida de um
 * trabalho em dinheiro foi paga por referência ou ABATIDA no saldo dele (e aí
 * sai do disponível). Ver `dividaAbatida` em `carteira.ts`.
 */
export type PagamentoQueFecha = {
  pagoEm: Date;
  metodo: string;
  valor: number;
  levantamentoId: number | null;
  /**
   * PARA O CORTE DE 15-11 (d20): quando a referência foi emitida, o prazo dela
   * e de que conta é. Ver `pagoAClyonAntesDoCorte` em `taxa-a-passar-a-clyon.ts`.
   */
  criadoEm?: Date | null;
  expiraEm?: Date | null;
  parte?: string | null;
  /**
   * PAGO AO PROFISSIONAL, EM MÃO — 01-11-2026: a taxa que ele devia, paga com
   * o saldo dele. Não fecha a negociação (essa já está fechada pelo registo
   * `ao_profissional`), por isso vive numa linha `abatimento` com
   * `negociacaoPaga` nula. Ver `pago-em-mao.ts`.
   */
  abatimentoAParte?: {
    valor: number;
    em: Date;
    levantamentoId: number | null;
    /**
     * Como se pagou (01-11-2026): `abatimento` (sai do saldo), `quitacao` (o
     * acerto de 01-11-2026) ou `pro_*` (ele pagou à mão). Ver
     * `pagamento-da-divida.ts`. Em falta = abatimento, como era.
     */
    metodo?: string;
  } | null;
};

/**
 * O ACERTO DA FOLHA FINAL, PAGO — d38 v2: num trabalho já pago ao profissional,
 * a linha à parte (`tridDoAcertoDaFolha`) que fecha a dívida do acerto contra
 * ele. Lê-se como o `abatimentoAParte` de um pago em mão (`camposDoPagamento`).
 */
export type AcertoPago = { valor: number; em: Date; levantamentoId: number | null; metodo: string };

export async function acertosDaFolhaPagos(negociacaoIds: number[]): Promise<Map<number, AcertoPago>> {
  const ids = [...new Set(negociacaoIds.filter((n) => Number.isInteger(n) && n > 0))];
  const mapa = new Map<number, AcertoPago>();
  if (ids.length === 0) return mapa;
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) return mapa;
  const [linhas] = (await pool.execute(
    `SELECT negociacaoId, pagoEm, metodo, valor, valorPago, levantamentoId
       FROM pagamentos
      WHERE estado = 'pago' AND negociacaoPaga IS NULL
        AND trid IN (${ids.map(() => "?").join(", ")})`,
    ids.map((id) => tridDoAcertoDaFolha(id)),
  )) as any[];
  for (const a of linhas as Array<Record<string, unknown>>) {
    mapa.set(Number(a.negociacaoId), {
      valor: numero(a.valorPago) ?? numero(a.valor) ?? 0,
      em: (a.pagoEm as Date | null) ?? new Date(0),
      levantamentoId: a.levantamentoId != null ? Number(a.levantamentoId) : null,
      metodo: String(a.metodo ?? "abatimento"),
    });
  }
  return mapa;
}

/*
 * O começo desse `trid` — para os Pagamentos perguntarem à base, trabalho a
 * trabalho, se a parte da CLYON de um pago em mão já está cobrada (03-11-2026).
 * Vive em `pago-em-mao.ts` desde 04-11-2026 (d9), sem base, para as Finanças.
 */
export { PREFIXO_DO_ABATIMENTO_A_PARTE, tridDoAbatimentoAParte } from "./pago-em-mao";

export async function negociacoesPagasComDetalhe(
  negociacaoIds: number[],
): Promise<Map<number, PagamentoQueFecha>> {
  const ids = [...new Set(negociacaoIds.filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) return new Map();

  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [linhas] = (await pool.execute(
    `SELECT negociacaoPaga AS negociacaoId, pagoEm, metodo, valor, valorPago, levantamentoId,
            criadoEm, expiraEm, parte
       FROM pagamentos
      WHERE negociacaoPaga IN (${ids.map(() => "?").join(", ")})`,
    ids,
  )) as any[];

  const mapa = new Map<number, PagamentoQueFecha>();
  for (const l of linhas as Array<Record<string, unknown>>) {
    mapa.set(Number(l.negociacaoId), {
      // `pagoEm` pode faltar numa linha antiga; a data exacta não muda nada aqui
      // — o que conta é que existe pagamento.
      pagoEm: (l.pagoEm as Date | null) ?? new Date(0),
      metodo: String(l.metodo ?? ""),
      valor: numero(l.valorPago) ?? numero(l.valor) ?? 0,
      levantamentoId: l.levantamentoId != null ? Number(l.levantamentoId) : null,
      criadoEm: (l.criadoEm as Date | null) ?? null,
      expiraEm: (l.expiraEm as Date | null) ?? null,
      parte: l.parte != null ? String(l.parte) : null,
    });
  }

  // As taxas dos pagos em mão já abatidas no saldo (01-11-2026). Só se
  // pergunta quando há algum — no resto, nenhuma viagem a mais.
  const emMao = [...mapa].filter(([, p]) => p.metodo === "ao_profissional").map(([id]) => id);
  if (emMao.length > 0) {
    /*
     * A LINHA À PARTE É A DA DÍVIDA, seja qual for o caminho — 01-11-2026.
     * Abatida no saldo, paga por ele à mão ou quitada no acerto: todas levam
     * o mesmo `trid` (`tridDoAbatimentoAParte`), e é o índice único dele que
     * impede a mesma dívida de se fechar duas vezes.
     */
    const [abat] = (await pool.execute(
      `SELECT negociacaoId, pagoEm, metodo, valor, valorPago, levantamentoId
         FROM pagamentos
        WHERE estado = 'pago' AND negociacaoPaga IS NULL
          AND trid IN (${emMao.map(() => "?").join(", ")})`,
      emMao.map((id) => tridDoAbatimentoAParte(id)),
    )) as any[];
    for (const a of abat as Array<Record<string, unknown>>) {
      const p = mapa.get(Number(a.negociacaoId));
      if (!p) continue;
      p.abatimentoAParte = {
        valor: numero(a.valorPago) ?? numero(a.valor) ?? 0,
        em: (a.pagoEm as Date | null) ?? new Date(0),
        levantamentoId: a.levantamentoId != null ? Number(a.levantamentoId) : null,
        metodo: String(a.metodo ?? "abatimento"),
      };
    }
  }

  return mapa;
}

/**
 * O DINHEIRO QUE PRENDE UM TRABALHO À BASE — para quem o quer excluir.
 *
 * *«Esse trabalho 200 foi um teste, quero excluir.»* — 01-10-2026.
 *
 * Um trabalho só se exclui se nada se moveu por causa dele. Daqui contam três
 * coisas, e cada uma é uma razão diferente para não apagar:
 *
 *   · PAGO — `negociacaoPaga` preenchida, pelo euPago ou à mão. O cliente
 *     pagou; apagar o trabalho apagava a dívida da CLYON ao profissional.
 *   · DEVOLVIDO — `reembolsado`. O dinheiro foi e voltou, e isso é um facto
 *     contabilístico que tem de continuar a apontar para alguma coisa.
 *   · POR PAGAR, E AINDA VIVA — uma referência `pendente` que não expirou. O
 *     cliente ainda a pode pagar, e o aviso do euPago chegava a um trabalho que
 *     já não existe.
 *
 * As tentativas falhadas, expiradas, canceladas ou substituídas não prendem
 * nada: ficam na tabela, como história do euPago, e não se apagam.
 */
export async function pagamentosQuePrendem(
  negociacaoIds: number[],
): Promise<Array<{ negociacaoId: number; estado: string; metodo: string; valor: number }>> {
  const ids = [...new Set(negociacaoIds.filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) return [];

  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const lista = ids.map(() => "?").join(", ");
  const [linhas] = (await pool.execute(
    `SELECT negociacaoId, negociacaoPaga, estado, metodo, valor
       FROM pagamentos
      WHERE (negociacaoId IN (${lista}) OR negociacaoPaga IN (${lista}))
        AND (negociacaoPaga IS NOT NULL
             OR estado IN ('pago', 'reembolsado')
             OR (estado = 'pendente' AND (expiraEm IS NULL OR expiraEm > NOW())))`,
    [...ids, ...ids],
  )) as any[];

  return (linhas as Array<Record<string, unknown>>).map((l) => ({
    negociacaoId: Number(l.negociacaoPaga ?? l.negociacaoId),
    estado: l.negociacaoPaga != null ? "pago" : String(l.estado),
    metodo: String(l.metodo ?? ""),
    valor: Number(l.valor ?? 0),
  }));
}

/** Os últimos, para o painel da CLYON. */
/**
 * O DINHEIRO QUE ENTROU SEM PASSAR PELO euPAGO.
 *
 * *«Gerir quem pagou e como pagou.»* — 24-09-2026.
 *
 * Até aqui, «o cliente pagou» era uma pergunta que só o euPago sabia
 * responder: `negociacoesPagas` lê a tabela `pagamentos`, e só o webhook
 * escrevia lá. Um cliente que transferisse para a conta da CLYON, ou que
 * pagasse em numerário, não tinha como ser registado — e o trabalho ficava
 * para sempre «por cobrar», com o profissional à espera de um desbloqueio que
 * nunca vinha.
 *
 * Isto é uma pessoa a dizer o que aconteceu, e fica com o nome dela em cima.
 *
 * ⚠️ O ÍNDICE ÚNICO `uq_uma_paga (negociacaoPaga)` É QUE MANDA, e não um `if`
 * antes. Dois cliques no mesmo botão, ou um registo à mão em cima de um
 * pagamento do euPago, batem na base e voltam com `duplicado` — não escrevem
 * duas vezes. Um trabalho pagado a dobrar não se descobre por acaso.
 */
export async function registarRecebimentoAMao(d: {
  negociacaoId: number;
  pedidoId: number;
  providerId: number;
  /**
   * `transferencia`, `numerario` ou `ao_profissional`. Ver `ComoEntrou`. E
   * `abatimento` (01-10-2026): a dívida do profissional paga com o saldo dele.
   */
  metodo: string;
  valor: number;
  quando: Date;
  ambiente: Ambiente;
  /**
   * Só no `abatimento`: o levantamento em cujo pagamento a dívida foi abatida.
   * Ver `abater-dividas-no-saldo.ts`.
   */
  levantamentoId?: number | null;
  /**
   * NÃO FECHA A NEGOCIAÇÃO — 01-11-2026. Só no `abatimento` da taxa de um
   * trabalho da plataforma pago ao profissional em mão: a negociação já está
   * fechada pelo registo `ao_profissional`. Fica com `negociacaoPaga` nula e
   * o `trid` de `tridDoAbatimentoAParte`, que é quem impede a repetição.
   */
  aParte?: boolean;
  /**
   * O `trid` da linha à parte (`DividaNaCarteira.tridAParte`): o do pago em
   * mão, ou o do acerto da folha final (d38 v2). Em falta, o do pago em mão.
   */
  tridAParte?: string;
  /**
   * DENTRO DA TRANSACÇÃO DE QUEM CHAMA — 11-11-2026. Marcar a última parte de
   * uma dívida escreve as marcas e esta linha de uma vez (`marcarPartes`): com
   * a ligação dela, ou fica tudo ou não fica nada. Sem ela, como sempre.
   */
  ligacao?: { execute: (sql: string, params?: any[]) => Promise<any> };
}): Promise<ResultadoDeAplicar & { pagamentoId?: number }> {
  await garantirTabelas();
  const base = await getPool();
  if (!base) throw new Error("DB not available");
  const pool = d.ligacao ?? base;

  try {
    const [r] = (await pool.execute(
      `INSERT INTO pagamentos
         (negociacaoId, pedidoId, providerId, metodo, ambiente, valor, comFactura,
          estado, negociacaoPaga, valorPago, pagoEm, levantamentoId, trid)
       VALUES (?, ?, ?, ?, ?, ?, 0, 'pago', ?, ?, ?, ?, ?)`,
      [
        d.negociacaoId,
        d.pedidoId,
        d.providerId,
        d.metodo.slice(0, 20),
        d.ambiente,
        d.valor,
        d.aParte ? null : d.negociacaoId,
        d.valor,
        toMySQLDateTime(d.quando),
        d.levantamentoId ?? null,
        d.aParte ? (d.tridAParte ?? tridDoAbatimentoAParte(d.negociacaoId)) : null,
      ],
    )) as any[];

    const pagamentoId = Number((r as { insertId?: number })?.insertId ?? 0);
    if (d.aParte) {
      /*
       * A dívida fechou-se por aqui (abatida, paga à mão): as referências dela
       * que ficaram vivas deixam de se oferecer ao profissional (04-11-2026, d9).
       * Só as da dívida — as do cliente não são desta conta.
       */
      await pool.execute(
        `UPDATE pagamentos SET estado = 'substituido'
          WHERE negociacaoId = ? AND id <> ? AND estado = 'pendente' AND parte = 'divida'`,
        [d.negociacaoId, pagamentoId],
      );
      return { feito: true, pagamentoId };
    }

    /*
     * As referências que ficaram por pagar deixam de fazer sentido: se o
     * cliente já pagou por outro caminho, o ecrã dele não pode continuar a
     * oferecer uma Multibanco viva. É a mesma limpeza que `darPorPago` faz.
     */
    await pool.execute(
      `UPDATE pagamentos SET estado = 'substituido'
        WHERE negociacaoId = ? AND id <> ? AND estado = 'pendente'`,
      [d.negociacaoId, pagamentoId],
    );

    return { feito: true, pagamentoId };
  } catch (e) {
    if ((e as { code?: string })?.code === CHAVE_REPETIDA) {
      return {
        feito: false,
        duplicado: true,
        porque:
          "Este trabalho já está dado por pago. Se o cliente pagou duas vezes, " +
          "há um valor a devolver — e isso trata-se à parte.",
      };
    }
    throw e;
  }
}

/**
 * AS DÍVIDAS ABATIDAS EM CADA LEVANTAMENTO — para o ecrã dos levantamentos
 * dizer «abateu 124,95 € da dívida do pedido #N». 01-10-2026.
 */
export async function abatimentosDosLevantamentos(
  levantamentoIds: number[],
): Promise<Map<number, Array<{ negociacaoId: number; pedidoId: number; valor: number }>>> {
  const ids = [...new Set(levantamentoIds.filter((n) => Number.isInteger(n) && n > 0))];
  const mapa = new Map<number, Array<{ negociacaoId: number; pedidoId: number; valor: number }>>();
  if (ids.length === 0) return mapa;

  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT levantamentoId, negociacaoId, pedidoId, valor
       FROM pagamentos
      WHERE metodo = 'abatimento' AND estado = 'pago'
        AND levantamentoId IN (${ids.map(() => "?").join(", ")})`,
    ids,
  )) as any[];
  for (const l of linhas as Array<Record<string, unknown>>) {
    const lev = Number(l.levantamentoId);
    if (!mapa.has(lev)) mapa.set(lev, []);
    mapa.get(lev)!.push({
      negociacaoId: Number(l.negociacaoId),
      pedidoId: Number(l.pedidoId),
      valor: numero(l.valor) ?? 0,
    });
  }
  return mapa;
}

export async function ultimosPagamentos(limite = 25): Promise<Pagamento[]> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT * FROM pagamentos ORDER BY id DESC LIMIT ${inteiro(limite, 1, 200)}`,
  )) as any[];
  return (linhas as Record<string, unknown>[]).map(comoPagamento);
}

export type AvisoPorAplicar = {
  id: number;
  trid: string;
  estado: string;
  pagamentoId: number | null;
  valor: number | null;
  metodo: string | null;
  nota: string | null;
  recebidoEm: Date;
};

/**
 * ⚠️ O QUE O euPAGO NOS DISSE E NÓS NÃO APLICÁMOS — a lista que tem de estar
 * vazia.
 *
 * Cada linha aqui é dinheiro que se moveu do lado deles sem se mover do nosso:
 * um pagamento em duplicado por devolver, um valor que não bate certo, um
 * aviso de um pagamento que não existe. Nenhuma se resolve sozinha, e nenhuma
 * dá erro em lado nenhum — por isso tem de haver um sítio onde se vejam.
 *
 * É também o que o contrato do euPago obriga a vigiar: uma operação não
 * autorizada tem de lhes ser comunicada em DOIS DIAS ÚTEIS, passados os quais
 * eles não respondem por ela.
 */
export async function avisosPorAplicar(limite = 25): Promise<AvisoPorAplicar[]> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT id, trid, estado, pagamentoId, valor, metodo, nota, recebidoEm
       FROM avisosDoEupago
      WHERE aplicado = 0 AND ${NAO_E_TESTE}
      ORDER BY recebidoEm DESC
      LIMIT ${inteiro(limite, 1, 200)}`,
    [IDENTIFICADOR_DE_TESTE],
  )) as any[];
  return (linhas as Record<string, unknown>[]).map((l) => ({
    id: Number(l.id),
    trid: String(l.trid),
    estado: String(l.estado),
    pagamentoId: l.pagamentoId == null ? null : Number(l.pagamentoId),
    valor: numero(l.valor),
    metodo: (l.metodo as string) ?? null,
    nota: (l.nota as string) ?? null,
    recebidoEm: l.recebidoEm as Date,
  }));
}

/**
 * Fica registado que alguém bateu e não entrou. Nunca rebenta.
 *
 * É chamado do caminho do webhook, onde uma falha a escrever não pode fazer
 * perder um pagamento: se isto falhar, o euPago volta na mesma.
 */
export async function anotarRecusa(
  porque: string,
  d: { tinhaAssinatura: boolean; tamanho: number },
): Promise<void> {
  try {
    await garantirTabelas();
    const pool = await getPool();
    if (!pool) return;
    await pool.execute(
      `INSERT INTO avisosRecusados (porque, tinhaAssinatura, tamanho) VALUES (?, ?, ?)`,
      [porque.slice(0, 60), d.tinhaAssinatura ? 1 : 0, Math.max(0, Math.min(d.tamanho, 16777215))],
    );
  } catch (e) {
    console.error("[pagamentos] não gravou a recusa do webhook:", e);
  }
}

/**
 * UM AVISO QUE PASSOU A ASSINATURA E A QUE RESPONDEMOS 500 — 02-11-2026.
 *
 * O euPago está a chamar, é ele, e o problema é nosso: um corpo que não
 * sabemos ler, a base em baixo, uma excepção. Fica o motivo e o tamanho —
 * nunca o corpo — para o painel dizer «está a chamar e nós falhamos». Nunca
 * rebenta: o que importa é o 500 chegar ao euPago, para ele voltar.
 */
export async function anotarFalha(
  porque: string,
  d: {
    tamanho: number;
    /** Só os nomes dos campos do corpo (`formaDoCorpo`), nunca valores — 16-11-2026 (d50). */
    forma?: string | null;
  },
): Promise<void> {
  try {
    await garantirTabelas();
    const pool = await getPool();
    if (!pool) return;
    const tamanho = Math.max(0, Math.min(d.tamanho, 16777215));
    try {
      await pool.execute(
        `INSERT INTO avisosRecusados (porque, tinhaAssinatura, tamanho, codigo, forma) VALUES (?, 1, ?, 500, ?)`,
        [porque.slice(0, 255), tamanho, d.forma?.slice(0, 500) ?? null],
      );
    } catch {
      // Sem a coluna nova (a migração não correu): fica a falha sem a forma.
      await pool.execute(
        `INSERT INTO avisosRecusados (porque, tinhaAssinatura, tamanho, codigo) VALUES (?, 1, ?, 500)`,
        [porque.slice(0, 255), tamanho],
      );
    }
  } catch (e) {
    console.error("[pagamentos] não gravou a falha do webhook:", e);
  }
}

export type EstadoDoWebhook = {
  /** Quando chegou o último aviso ACEITE. `null` se nunca chegou nenhum. */
  ultimoAceite: Date | null;
  /** Quantos avisos aceitámos, desde sempre. */
  aceites: number;
  /** Quando foi a última batida recusada, e porquê. */
  ultimaRecusa: { quando: Date; porque: string } | null;
  /** Recusas nas últimas 24 horas — o que interessa é se está a acontecer HOJE. */
  recusas24h: number;
  /**
   * O último aviso assinado a que respondemos 500, e porquê (02-11-2026) —
   * e, desde 16-11-2026 (d50), a forma do corpo: só os nomes dos campos.
   */
  ultimaFalha: { quando: Date; porque: string; forma: string | null } | null;
  /** Avisos assinados a que respondemos 500 nas últimas 24 horas. */
  falhas24h: number;
  /** O último aviso da «Provar a ligação» (identificador de teste), se chegou (03-11-2026). */
  ultimoTesteDaLigacao: Date | null;
};

/**
 * O QUE ANDA A ACONTECER À PORTA DOS AVISOS.
 *
 * Responde à única pergunta que importa quando um pagamento não entra: **o
 * euPago está a chamar?** Se está e recusamos, o conserto é nosso — o segredo.
 * Se não está a chamar, o conserto é no backoffice deles — o endereço.
 */
export async function estadoDoWebhook(): Promise<EstadoDoWebhook> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [[aceites], [recusa], [recentes], [falha], [falhas], [teste]] = (await Promise.all([
    pool.execute(`SELECT COUNT(*) AS n, MAX(recebidoEm) AS ultimo FROM avisosDoEupago`),
    pool.execute(`SELECT porque, recebidoEm FROM avisosRecusados WHERE codigo <> 500 ORDER BY id DESC LIMIT 1`),
    pool.execute(
      `SELECT COUNT(*) AS n FROM avisosRecusados WHERE codigo <> 500 AND recebidoEm > (NOW() - INTERVAL 24 HOUR)`,
    ),
    pool.execute(`SELECT porque, recebidoEm, forma FROM avisosRecusados WHERE codigo = 500 ORDER BY id DESC LIMIT 1`),
    pool.execute(
      `SELECT COUNT(*) AS n FROM avisosRecusados WHERE codigo = 500 AND recebidoEm > (NOW() - INTERVAL 24 HOUR)`,
    ),
    pool.execute(
      `SELECT MAX(recebidoEm) AS ultimo FROM avisosDoEupago WHERE identificador LIKE CONCAT(?, '%')`,
      [IDENTIFICADOR_DE_TESTE],
    ),
  ])) as any[];
  const f = (falha as Array<{ porque: string; recebidoEm: Date; forma?: string | null }>)[0];

  const a = (aceites as Array<{ n: number; ultimo: Date | null }>)[0];
  const r = (recusa as Array<{ porque: string; recebidoEm: Date }>)[0];

  return {
    ultimoAceite: a?.ultimo ?? null,
    aceites: Number(a?.n ?? 0),
    ultimaRecusa: r ? { quando: r.recebidoEm, porque: r.porque } : null,
    recusas24h: Number((recentes as Array<{ n: number }>)[0]?.n ?? 0),
    ultimaFalha: f ? { quando: f.recebidoEm, porque: f.porque, forma: f.forma ?? null } : null,
    falhas24h: Number((falhas as Array<{ n: number }>)[0]?.n ?? 0),
    ultimoTesteDaLigacao: (teste as Array<{ ultimo: Date | null }>)[0]?.ultimo ?? null,
  };
}

export type ResumoDosPagamentos = {
  avisosPorAplicar: number;
  /**
   * O REGISTO, POR SECÇÃO — 03-11-2026 (d3). Era um total só, que somava o
   * pago em mão ao profissional ao que entrou na CLYON. A base só agrupa; quem
   * diz a que secção vai cada linha é `resumoDosRegistos`, a mesma regra das
   * listas e dos cartões (`a-quem-foi-o-dinheiro.ts`). O abatimento e a
   * quitação continuam fora do «recebido»: não são dinheiro que entrou.
   */
  porDestino: ResumoDosRegistos;
};

/** O que o painel da CLYON mostra, por secção. */
export async function resumoDosPagamentos(): Promise<ResumoDosPagamentos> {
  await garantirTabelas();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [[p], [a]] = (await Promise.all([
    pool.execute(
      `SELECT metodo, estado, COUNT(*) AS n,
              SUM(valor) AS valor, SUM(valorPago) AS valorPago, SUM(comissaoEupago) AS comissao
         FROM pagamentos
        GROUP BY metodo, estado`,
    ),
    pool.execute(`SELECT COUNT(*) AS n FROM avisosDoEupago WHERE aplicado = 0 AND ${NAO_E_TESTE}`, [IDENTIFICADOR_DE_TESTE]),
  ])) as any[];

  const av = (a as Record<string, unknown>[])[0] ?? {};
  return {
    avisosPorAplicar: numero(av.n) ?? 0,
    porDestino: resumoDosRegistos(
      (p as Record<string, unknown>[]).map((g) => ({
        metodo: (g.metodo as string) ?? null,
        estado: (g.estado as string) ?? null,
        n: numero(g.n) ?? 0,
        valor: numero(g.valor) ?? 0,
        valorPago: numero(g.valorPago) ?? 0,
        comissao: numero(g.comissao) ?? 0,
      })),
    ),
  };
}
