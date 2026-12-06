/**
 * A VALIDADE DOS ORÇAMENTOS, NA BASE — d62 (CEO e dono, 18-11-2026).
 *
 * As regras puras estão em `validade-do-orcamento.ts`. Aqui:
 *
 *  - o interruptor «Validade dos orçamentos» (Configs), na tabela dos
 *    interruptores (`retencaoInterruptores`), DESLIGADO por omissão e na dúvida;
 *  - `validadeDosOrcamentos` — uma linha por pedido, com o ciclo (de onde conta,
 *    o que já saiu, se parou ou fechou) e o passo por enviar. Nada de dados de
 *    pessoas: o telefone e o nome lêem-se do pedido no momento de enviar;
 *  - `validadeDosOrcamentosVez` — o carimbo «o próximo pode sair a partir de…»,
 *    20 a 45 s entre WhatsApp, como as outras filas;
 *  - a rotina (`/api/cron/validade-dos-orcamentos`, de hora a hora) que decide o
 *    passo de cada pedido e o põe na fila; a passagem (às rondas da ponte) que
 *    envia UM de cada vez, das 9h às 20h de Lisboa;
 *  - o que a Vitória faz com o «1», o «2» e o «3» (chamado por
 *    `whatsapp-negociacao.ts`), e o «Lembrar agora» da Mesa.
 *
 * Com o interruptor desligado, nada sai e nada fecha. Nunca DELETE de pedidos:
 * fechar é arquivar; «já não preciso» pergunta primeiro («Responda CANCELAR»),
 * só o CANCELAR cancela, e os dados saem 7 dias depois, pela purga
 * (`anonimizarOsCanceladosPeloLembrete`), com tempo para a equipa desfazer (d2).
 */

import { MOTIVO_DA_CONVERSA_NUMA_PESSOA, oAutomaticoPodeSair, PARADO_COM_UMA_PESSOA } from "./conversa-numa-pessoa";
import {
  appendOrderHistory,
  ensureNegociacoesTable,
  ensureRegistoTable,
  ensureSimulatorOrdersTable,
  getPool,
  negociacoesDoPedido,
  registarNaTransaccao,
  registarSemFalhar,
} from "./db";
import {
  aUltimaSaidaE,
  agendaDoCiclo,
  clienteRespondeuNoCiclo,
  inicioDaEscuta,
  textoDoLembrete2,
  diaDaSemanaEDia,
  diaDaValidade,
  DIAS_ATE_ANONIMIZAR_O_CANCELADO,
  eConfirmacaoDoCancelamento,
  HORAS_PARA_CONFIRMAR_O_CANCELAMENTO,
  jaFalouHoje,
  mesmoTelefoneEstrito,
  melhorProposta,
  naJanelaDaValidade,
  NOME_DO_INTERRUPTOR_DA_VALIDADE,
  porqueEstaProposta,
  proximoPasso,
  textoDoFechoAoCliente,
  textoDoLembrete,
  textoDoUltimoAviso,
  validadeDoPedidoNaMesa,
  type CicloDoOrcamento,
  type PassoDaValidade,
  type PropostaCandidata,
  type PassoDaAgenda,
} from "./validade-do-orcamento";
import { diaEmLisboa } from "./hora-de-lisboa";
import { lerOQueValoriza, type PontoValorizado } from "./vender-com-cabeca";
import { estaPropostaEValidaAte } from "./frases-do-pedido";

/* ── O interruptor (Configs) — DESLIGADO por omissão ─────────────────────── */

export const CHAVE_DA_VALIDADE_DOS_ORCAMENTOS = "validade_orcamentos_d62";

export type InterruptorDaValidade = { ligado: boolean; mudadoEm: string | null; porQuem: string | null };

type Pool = NonNullable<Awaited<ReturnType<typeof getPool>>>;

let tabelasProntas = false;

export const SQL_DAS_TABELAS_DA_VALIDADE = [
  `CREATE TABLE IF NOT EXISTS retencaoInterruptores (
      chave     VARCHAR(40) NOT NULL PRIMARY KEY,
      ligado    TINYINT(1) NOT NULL DEFAULT 0,
      mudadoEm  DATETIME NULL DEFAULT NULL,
      porQuem   VARCHAR(120) NULL DEFAULT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS validadeDosOrcamentos (
      pedidoId        INT UNSIGNED NOT NULL PRIMARY KEY,
      versao          DATETIME NOT NULL,
      desde           DATETIME NOT NULL,
      reaberto        TINYINT(1) NOT NULL DEFAULT 0,
      lembrete1Em     DATETIME NULL DEFAULT NULL,
      ultimoAvisoEm   DATETIME NULL DEFAULT NULL,
      fechadoEm       DATETIME NULL DEFAULT NULL,
      paradoEm        DATETIME NULL DEFAULT NULL,
      paradoPorque    VARCHAR(160) NULL DEFAULT NULL,
      porEnviar       VARCHAR(16) NULL DEFAULT NULL,
      porEnviarDesde  DATETIME NULL DEFAULT NULL,
      negociacaoId    INT UNSIGNED NULL DEFAULT NULL,
      ultimaFalha     VARCHAR(160) NULL DEFAULT NULL,
      KEY idx_validade_por_enviar (porEnviar, porEnviarDesde)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS validadeDosOrcamentosVez (
      id        TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      proximoEm DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

/**
 * d2 (18-11-2026) — aditivas, nulas nas linhas de antes:
 *   · cancelarPedidoEm: o «3» chegou e a pergunta «Responda CANCELAR» saiu — o
 *     passo «à espera do CANCELAR» (vale HORAS_PARA_CONFIRMAR_O_CANCELAMENTO);
 *   · canceladoEm: o CANCELAR cancelou o pedido;
 *   · anonimizarAPartirDe: a purga anonimiza o pedido a partir daqui (7 dias
 *     depois do cancelamento); reabrir o pedido, ou `desfazerAPurgaDoCancelamento`, tira-o.
 */
export const COLUNAS_DO_CANCELAMENTO_PELO_LEMBRETE = [
  `ALTER TABLE validadeDosOrcamentos ADD COLUMN cancelarPedidoEm DATETIME NULL DEFAULT NULL`,
  `ALTER TABLE validadeDosOrcamentos ADD COLUMN canceladoEm DATETIME NULL DEFAULT NULL`,
  `ALTER TABLE validadeDosOrcamentos ADD COLUMN anonimizarAPartirDe DATETIME NULL DEFAULT NULL`,
  // d201 (03-12-2026): o 2.º lembrete (D+2) e o retomar depois de uma resposta.
  `ALTER TABLE validadeDosOrcamentos ADD COLUMN lembrete2Em DATETIME NULL DEFAULT NULL`,
  `ALTER TABLE validadeDosOrcamentos ADD COLUMN retomadoEm DATETIME NULL DEFAULT NULL`,
];

/* ── d201: a regra dos três seguidos — ensaio ou ligada ─────────────────── */

/**
 * d201 (CEO e dono, 03-12-2026): três mensagens em três dias seguidos, todos os
 * pedidos à espera do cliente (também os do cliente com email, sem o orçamento
 * pela CLYON), e a contagem que volta a correr depois de lhe respondermos. Em
 * ENSAIO corre a d62 de sempre e a regra nova só se lê no ensaio
 * (`ensaioDosTresSeguidos`); LIGADA, é a regra da rotina, da passagem, do
 * «Lembrar agora» e da Mesa.
 */
export const CHAVE_DA_REGRA_D201 = "validade_tres_seguidos_d201";
export const REGRA_D201_POR_OMISSAO: "ensaio" | "ligado" = "ligado";

export async function regraDosTresSeguidos(): Promise<"ensaio" | "ligado"> {
  try {
    const db = await import("./db");
    await db.ensurePlataformaConfiguracoes();
    const pool = await getPool();
    if (!pool) return REGRA_D201_POR_OMISSAO;
    const [rows] = (await pool.execute("SELECT valor FROM plataformaConfiguracoes WHERE chave = ? LIMIT 1", [CHAVE_DA_REGRA_D201])) as [
      Array<{ valor: string }>,
      unknown,
    ];
    const v = rows[0]?.valor;
    return v === "ligado" || v === "ensaio" ? v : REGRA_D201_POR_OMISSAO;
  } catch {
    return REGRA_D201_POR_OMISSAO;
  }
}

const tresLigados = async () => (await regraDosTresSeguidos()) === "ligado";

async function garantirTabelas(): Promise<Pool> {
  const pool = await getPool();
  if (!pool) throw new Error("[validade-do-orcamento] base de dados indisponível");
  if (!tabelasProntas) {
    for (const sql of SQL_DAS_TABELAS_DA_VALIDADE) await pool.execute(sql);
    for (const sql of COLUNAS_DO_CANCELAMENTO_PELO_LEMBRETE) {
      try {
        await pool.execute(sql);
      } catch (err) {
        if ((err as { code?: string })?.code !== "ER_DUP_FIELDNAME") throw err;
      }
    }
    await pool.execute("INSERT IGNORE INTO validadeDosOrcamentosVez (id, proximoEm) VALUES (1, '2000-01-01 00:00:00')");
    tabelasProntas = true;
  }
  return pool;
}

/** DESLIGADO NA DÚVIDA: sem linha, sem tabela, ou com a base a falhar. */
export async function interruptorDaValidade(): Promise<InterruptorDaValidade> {
  const desligado: InterruptorDaValidade = { ligado: false, mudadoEm: null, porQuem: null };
  try {
    const pool = await garantirTabelas();
    const [rows] = (await pool.execute(
      "SELECT ligado, mudadoEm, porQuem FROM retencaoInterruptores WHERE chave = ? LIMIT 1",
      [CHAVE_DA_VALIDADE_DOS_ORCAMENTOS],
    )) as [Array<{ ligado: number; mudadoEm: Date | string | null; porQuem: string | null }>, unknown];
    const l = rows[0];
    if (!l) return desligado;
    return {
      ligado: Number(l.ligado) === 1,
      mudadoEm: l.mudadoEm ? new Date(l.mudadoEm).toISOString() : null,
      porQuem: l.porQuem ?? null,
    };
  } catch (e) {
    console.error("[validade-do-orcamento] não li o interruptor — fica desligado:", e instanceof Error ? e.message : e);
    return desligado;
  }
}

/** Liga ou desliga; a mudança e quem a fez ficam no registo permanente, na mesma transacção. */
export async function mudarInterruptorDaValidade(ligar: boolean, porQuem: string): Promise<InterruptorDaValidade> {
  const pool = await garantirTabelas();
  await ensureRegistoTable();
  const antes = await interruptorDaValidade();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute(
      `INSERT INTO retencaoInterruptores (chave, ligado, mudadoEm, porQuem) VALUES (?, ?, NOW(), ?)
       ON DUPLICATE KEY UPDATE ligado = VALUES(ligado), mudadoEm = VALUES(mudadoEm), porQuem = VALUES(porQuem)`,
      [CHAVE_DA_VALIDADE_DOS_ORCAMENTOS, ligar ? 1 : 0, porQuem.slice(0, 120)],
    );
    await registarNaTransaccao(conn, {
      acontecimento: "validade_orcamentos_interruptor",
      autorTipo: "clyon",
      autorNome: porQuem,
      estadoAntes: antes.ligado ? "ligado" : "desligado",
      estadoDepois: ligar ? "ligado" : "desligado",
      resumo: `«${NOME_DO_INTERRUPTOR_DA_VALIDADE}» ${ligar ? "LIGADO" : "DESLIGADO"} por ${porQuem} (d62).`,
    });
    await conn.commit();
  } catch (e) {
    try {
      await conn.rollback();
    } catch {
      /* já houve rollback */
    }
    throw e;
  } finally {
    conn.release();
  }
  return interruptorDaValidade();
}

/* ── O ciclo de cada pedido ──────────────────────────────────────────────── */

type LinhaDoCiclo = CicloDoOrcamento & {
  pedidoId: number;
  versao: Date;
  reaberto: boolean;
  porEnviar: PassoDaValidade | null;
  negociacaoId: number | null;
  /** d201: porque parou (para o retomar: só depois de uma resposta do cliente). */
  paradoPorque?: string | null;
};

const data = (v: unknown): Date | null => {
  if (v == null || v === "") return null;
  const d = v instanceof Date ? v : new Date(v as string);
  return Number.isNaN(d.getTime()) ? null : d;
};

function lerLinha(l: Record<string, unknown>): LinhaDoCiclo {
  const passo = String(l.porEnviar ?? "");
  return {
    pedidoId: Number(l.pedidoId),
    versao: data(l.versao) ?? new Date(0),
    desde: data(l.desde) ?? new Date(0),
    reaberto: Number(l.reaberto) === 1,
    lembrete1Em: data(l.lembrete1Em),
    lembrete2Em: data(l.lembrete2Em),
    ultimoAvisoEm: data(l.ultimoAvisoEm),
    fechadoEm: data(l.fechadoEm),
    paradoEm: data(l.paradoEm),
    retomadoEm: data(l.retomadoEm),
    paradoPorque: l.paradoPorque == null ? null : String(l.paradoPorque),
    porEnviar: passo === "lembrete1" || passo === "lembrete2" || passo === "ultimo_aviso" || passo === "fechar" ? passo : null,
    negociacaoId: l.negociacaoId == null ? null : Number(l.negociacaoId),
  };
}

async function ciclosDosPedidos(pool: Pool, ids: number[]): Promise<Map<number, LinhaDoCiclo>> {
  const m = new Map<number, LinhaDoCiclo>();
  const limpos = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (limpos.length === 0) return m;
  const [rows] = (await pool.execute(
    `SELECT * FROM validadeDosOrcamentos WHERE pedidoId IN (${limpos.map(() => "?").join(",")})`,
    limpos,
  )) as [Array<Record<string, unknown>>, unknown];
  for (const r of rows) m.set(Number(r.pedidoId), lerLinha(r));
  return m;
}

/** O pedido à espera do cliente, como a rotina o lê. */
type PedidoAEspera = {
  id: number;
  eClyon: boolean;
  propostaEnviadaEm: Date;
  precoAceiteEm: Date | null;
  valorFixoClyon: number | null;
  taxaClyon: number | null;
  precoClienteClyon: number | null;
  valorUnicoCliente: number | null;
  serviceType: string | null;
  contactName: string | null;
  contactPhone: string | null;
  baseDoPreco: string | null;
  /** d201: quem responde (`quemNegoceia`): o email e a origem. */
  contactEmail?: string | null;
  origem?: string | null;
  /** d201: o orçamento foi mesmo pela CLYON (`propostaEnviadaEm`); sem ele, o ciclo conta da 1.ª proposta. */
  enviadoPelaClyon?: boolean;
  /** d238: o que o cliente valoriza (`oQueValoriza` no rawOrderJson). */
  valoriza?: PontoValorizado[] | null;
};

const numeroOuNull = (v: unknown) => (v == null || v === "" ? null : Number(v));

/** Os pedidos com o orçamento no cliente e ainda na mesa — larga; quem decide é `oQueOClienteTem`. */
async function pedidosComOOrcamentoNoCliente(pool: Pool, ids?: number[], regra: { tres?: boolean } = {}): Promise<PedidoAEspera[]> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const filtro = ids && ids.length ? `AND o.id IN (${ids.map(() => "?").join(",")})` : "";
  /*
   * d201: com a regra dos três seguidos, entram também os pedidos em que é o
   * cliente que responde (tem email e não foi registado pela equipa) e que já
   * têm propostas — recebeu-as pelo email, sem o orçamento pela CLYON (o #715).
   */
  const entrada = regra.tres
    ? `(o.propostaEnviadaEm IS NOT NULL
         OR (COALESCE(TRIM(o.contactEmail), '') <> ''
             AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemPedido')), '') <> 'backoffice'
             AND o.createdAt > NOW() - INTERVAL 60 DAY
             AND EXISTS (SELECT 1 FROM negociacoes n2 WHERE n2.pedidoId = o.id AND n2.estado = 'aberta'
                          AND n2.propostasJson LIKE '%"por":"profissional"%')))`
    : "o.propostaEnviadaEm IS NOT NULL";
  const [rows] = (await pool.execute(
    `SELECT o.id, o.propostaEnviadaEm, o.precoAceiteEm, o.valorFixoClyon, o.taxaClyon, o.precoClienteClyon,
            o.valorUnicoCliente, o.serviceType, o.contactName, o.contactPhone, o.baseDoPreco, o.contactEmail,
            JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemPedido')) AS origem,
            JSON_EXTRACT(o.rawOrderJson, '$.oQueValoriza') AS oQueValoriza
       FROM simulatorOrders o
      WHERE ${entrada}
        AND o.anonimizadoEm IS NULL
        AND (o.status IS NULL OR o.status NOT IN ('arquivado', 'cancelado', 'concluido', 'rejeitado'))
        AND NOT EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id AND n.estado = 'acordada')
        ${filtro}
      ORDER BY o.id ASC
      LIMIT 300`,
    ids && ids.length ? ids : [],
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.map((r) => ({
    id: Number(r.id),
    eClyon: r.valorFixoClyon != null,
    propostaEnviadaEm: data(r.propostaEnviadaEm) ?? new Date(0),
    precoAceiteEm: data(r.precoAceiteEm),
    valorFixoClyon: numeroOuNull(r.valorFixoClyon),
    taxaClyon: numeroOuNull(r.taxaClyon),
    precoClienteClyon: numeroOuNull(r.precoClienteClyon),
    valorUnicoCliente: numeroOuNull(r.valorUnicoCliente),
    serviceType: (r.serviceType as string | null) ?? null,
    contactName: (r.contactName as string | null) ?? null,
    contactPhone: (r.contactPhone as string | null) ?? null,
    baseDoPreco: (r.baseDoPreco as string | null) ?? null,
    contactEmail: (r.contactEmail as string | null) ?? null,
    origem: (r.origem as string | null) ?? null,
    enviadoPelaClyon: data(r.propostaEnviadaEm) != null,
    // d238: o que o cliente valoriza (veio por recomendação) — o reforço nos lembretes.
    valoriza: lerOQueValoriza(r.oQueValoriza)?.pontos ?? null,
  }));
}

/** O que o cliente tem em cima da mesa — ou null (não está à espera dele). */
export type OQueOClienteTem = {
  proposta: PropostaCandidata;
  /** Num valor único, o aceite é da equipa (escolhe ela o parceiro). */
  valorUnico: boolean;
  /** d179: porque é esta a proposta mostrada — só o que é verdade (`porqueEstaProposta`). */
  porque?: "avaliacao" | "preco" | null;
};

/**
 * ESTE PEDIDO ESTÁ MESMO À ESPERA DO CLIENTE? E COM QUE PROPOSTA? A mesma
 * pergunta da Mesa («A aguardar cliente»), feita à base:
 *
 *   · Trabalho CLYON: o preço foi, ninguém o aceitou ainda, e há quem tenha
 *     aceitado fazê-lo («aguarda_contratacao») — é desses o parceiro;
 *   · valor único: o valor foi, e o cliente ainda não o aceitou;
 *   · negociação: nenhuma proposta chegou depois do envio, e há propostas.
 */
async function oQueOClienteTem(p: PedidoAEspera, regra: { tres?: boolean } = {}): Promise<OQueOClienteTem | null> {
  const negs = await negociacoesDoPedido(p.id);
  // d201: o cliente que responde sozinho recebeu cada proposta pelo email — uma que chegou depois também a viu.
  const { quemNegoceia } = await import("./quem-negoceia");
  const doCliente = regra.tres === true && quemNegoceia({ origem: p.origem ?? null, contactEmail: p.contactEmail ?? null }) === "cliente";
  const { parceirosParaOValorUnico } = await import("./db");
  const nota = async (providerIds: number[]) =>
    parceirosParaOValorUnico(providerIds).catch(() => new Map<number, { nota: { media: number; quantas: number } | null }>());

  if (p.eClyon) {
    if (p.precoAceiteEm) return null;
    const { precoDaPropostaClyon } = await import("./proposta-clyon-ao-cliente");
    const preco = precoDaPropostaClyon({
      valorFixo: Number(p.valorFixoClyon),
      taxa: p.taxaClyon,
      precoAoCliente: p.precoClienteClyon,
    });
    if (!preco) return null;
    const aceitaram = negs.filter((n) => n.estado === "aguarda_contratacao");
    if (aceitaram.length === 0) return null;
    const notas = await nota(aceitaram.map((n) => Number(n.providerId)));
    const candidatas = aceitaram.map((n) => ({
      negociacaoId: Number(n.id),
      parceiro: String(n.profissionalNome ?? "").trim() || null,
      semIva: preco.semIva,
      total: preco.total,
      nota: notas.get(Number(n.providerId))?.nota ?? null,
    }));
    const escolhida = melhorProposta(candidatas);
    return escolhida ? { proposta: escolhida, valorUnico: false, porque: porqueEstaProposta(candidatas, escolhida) } : null;
  }

  if (p.valorUnicoCliente != null) {
    const { aceitesDoValorUnico } = await import("./valor-unico-no-whatsapp-na-base");
    const aceites = await aceitesDoValorUnico([p.id]).catch(() => new Map());
    if (aceites.has(p.id)) return null;
    const { totalDoValorUnico } = await import("./valor-unico-ao-cliente");
    return {
      proposta: {
        negociacaoId: null,
        parceiro: null,
        semIva: p.valorUnicoCliente,
        total: totalDoValorUnico(p.valorUnicoCliente),
        nota: null,
      },
      valorUnico: true,
    };
  }

  // Uma proposta que chegou depois do envio é uma que o cliente não viu (`orcamentoEnviadoCobre`).
  const enviado = p.propostaEnviadaEm.getTime();
  const lerPropostas = (j: unknown): Array<{ por?: string; criadaEm?: string }> => {
    try {
      const l = JSON.parse(String(j ?? "[]"));
      return Array.isArray(l) ? l : [];
    } catch {
      return [];
    }
  };
  const depois = negs.some((n) =>
    lerPropostas(n.propostasJson).some((x) => x.por === "profissional" && x.criadaEm && new Date(x.criadaEm).getTime() > enviado),
  );
  // d201: só no pedido em que a CLYON responde (a Vitória manda as novas sozinha, d88); o cliente com email já as viu.
  if (depois && !doCliente) return null;

  const { propostasParaOCliente } = await import("./mensagem-das-propostas");
  const { negociacoesNoNovoModelo, regimesDasNegociacoes } = await import("./novo-modelo-no-servidor");
  const { agoraDoModelo } = await import("./relogio-do-modelo");
  const doNovo = await negociacoesNoNovoModelo(negs as never, agoraDoModelo()).catch(() => new Set<number>());
  const regimes = await regimesDasNegociacoes([...doNovo]).catch(() => new Map());
  const propostas = propostasParaOCliente(
    negs.map((n) => ({
      id: Number(n.id),
      estado: String(n.estado),
      profissionalNome: String(n.profissionalNome ?? ""),
      propostasJson: (n.propostasJson as string | null) ?? null,
      formaDePagamento: (n as { formaDePagamento?: string | null }).formaDePagamento ?? null,
      regimeIva: n.regimeIva ?? null,
      taxaCliente: (n as { taxaCliente?: string | number | null }).taxaCliente ?? null,
      taxaProfissional: (n as { taxaProfissional?: string | number | null }).taxaProfissional ?? null,
      criadaEm: (n as { createdAt?: Date | string | null }).createdAt ?? null,
      materiaisJson: (n as { materiaisJson?: string | null }).materiaisJson ?? null,
      ...(doNovo.has(Number(n.id)) ? { noNovoModelo: true } : {}),
      ...(doNovo.has(Number(n.id)) && regimes.has(Number(n.id)) ? { regimeParaOTotal: regimes.get(Number(n.id)) } : {}),
    })),
    // d163: propostas ainda por contratar — a fatura que valer hoje.
    agoraDoModelo(),
  );
  if (propostas.length === 0) return null;
  /*
   * d201: sem o orçamento pela CLYON, o ciclo conta da 1.ª proposta viva que
   * ele recebeu (a mais antiga: uma proposta nova não recomeça a contagem).
   */
  if (doCliente && !p.enviadoPelaClyon) {
    const instantes = propostas
      .map((x) => (x as { chegadaEm?: Date | string | null }).chegadaEm)
      .map((x) => (x ? new Date(x as string) : null))
      .filter((x): x is Date => x instanceof Date && !Number.isNaN(x.getTime()));
    if (instantes.length === 0) return null;
    p.propostaEnviadaEm = new Date(Math.min(...instantes.map((x) => x.getTime())));
  }
  const providerDe = new Map(negs.map((n) => [Number(n.id), Number(n.providerId)]));
  const notas = await nota([...new Set(propostas.map((x) => providerDe.get(Number(x.negociacaoId)) ?? 0))]);
  const candidatas = propostas.map((x) => ({
    negociacaoId: x.negociacaoId ?? null,
    parceiro: x.profissional?.trim() || null,
    semIva: x.semIva,
    total: x.total,
    nota: notas.get(providerDe.get(Number(x.negociacaoId)) ?? 0)?.nota ?? null,
    // d186: o isento diz-se sem «+ IVA».
    isento: x.contaDoNovoModelo?.regime === "isento",
  }));
  const escolhida = melhorProposta(candidatas);
  return escolhida ? { proposta: escolhida, valorUnico: false, porque: porqueEstaProposta(candidatas, escolhida) } : null;
}

/** O ciclo de cada pedido: cria-o, ou recomeça-o (orçamento enviado de novo, ou pedido reaberto). */
async function cicloEmDia(pool: Pool, p: PedidoAEspera, antes: LinhaDoCiclo | undefined, agora: Date): Promise<LinhaDoCiclo> {
  const versaoMudou = !antes || Math.abs(antes.versao.getTime() - p.propostaEnviadaEm.getTime()) > 1000;
  // Reaberto: o ciclo tinha fechado, e o pedido voltou a estar à espera do cliente — recomeça do zero, a contar de agora.
  const reaberto = !versaoMudou && antes?.fechadoEm != null;
  if (!versaoMudou && !reaberto) return antes!;
  const desde = reaberto ? agora : p.propostaEnviadaEm;
  await pool.execute(
    `INSERT INTO validadeDosOrcamentos (pedidoId, versao, desde, reaberto) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE versao = VALUES(versao), desde = VALUES(desde), reaberto = VALUES(reaberto),
       lembrete1Em = NULL, lembrete2Em = NULL, retomadoEm = NULL, ultimoAvisoEm = NULL, fechadoEm = NULL, paradoEm = NULL, paradoPorque = NULL,
       porEnviar = NULL, porEnviarDesde = NULL, negociacaoId = NULL, ultimaFalha = NULL,
       cancelarPedidoEm = NULL, canceladoEm = NULL, anonimizarAPartirDe = NULL`,
    [p.id, p.propostaEnviadaEm, desde, reaberto ? 1 : 0],
  );
  return {
    pedidoId: p.id,
    versao: p.propostaEnviadaEm,
    desde,
    reaberto,
    lembrete1Em: null,
    lembrete2Em: null,
    retomadoEm: null,
    ultimoAvisoEm: null,
    fechadoEm: null,
    paradoEm: null,
    porEnviar: null,
    negociacaoId: null,
  };
}

/** d201: o cliente respondeu (e não decidiu nada) — só estes paragens podem retomar. */
export const PARAGENS_QUE_RETOMAM = /^(o cliente respondeu|o cliente escreveu|«2»)/;

/**
 * d201 — A CONTAGEM VOLTA A CORRER. Pura. O ciclo parou porque o cliente
 * escreveu; nós respondemos depois (Vitória, equipa ou rotina — quem for), ele
 * não voltou a escrever, e o pedido continua à espera dele: a contagem retoma
 * do passo em que ia (nada se repete), a partir do dia seguinte à nossa
 * resposta. Não retoma: um ciclo fechado, um que já mandou o último aviso, um
 * com o seguimento do cliente (d83/d90) a correr, ou sem a nossa resposta.
 */
export function podeRetomar(
  c: { paradoEm?: Date | null; paradoPorque?: string | null; fechadoEm?: Date | null; ultimoAvisoEm?: Date | null },
  o: { ultimaDoClienteEm: Date | null | undefined; ultimaNossaEm: Date | null | undefined; seguimentoACorrer: boolean },
): boolean {
  if (!c.paradoEm || c.fechadoEm || c.ultimoAvisoEm || o.seguimentoACorrer) return false;
  if (!PARAGENS_QUE_RETOMAM.test(String(c.paradoPorque ?? ""))) return false;
  const nossa = o.ultimaNossaEm?.getTime();
  if (nossa == null || Number.isNaN(nossa)) return false;
  const dele = o.ultimaDoClienteEm?.getTime();
  return dele == null || Number.isNaN(dele) || nossa > dele;
}

/** d201: a nossa última mensagem a este número (qualquer saída: Vitória, equipa, rotina), nos últimos 30 dias. */
async function ultimaNossaMensagem(pool: Pool, telefone: string | null): Promise<Date | null> {
  const tel = noveDigitos(telefone);
  if (!tel) return null;
  try {
    const [rows] = (await pool.execute(
      `SELECT MAX(criadoEm) AS em FROM whatsappMensagens
        WHERE direccao = 'out' AND criadoEm > NOW() - INTERVAL 30 DAY AND RIGHT(telefone, 9) = ?`,
      [tel],
    )) as [Array<{ em: unknown }>, unknown];
    return data(rows[0]?.em);
  } catch {
    return null;
  }
}

/** d201: o seguimento do cliente (d83/d90) está a correr neste pedido? Na dúvida, sim (não se retoma). */
async function seguimentoACorrer(pool: Pool, pedidoId: number): Promise<boolean> {
  try {
    const [rows] = (await pool.execute(
      `SELECT 1 AS x FROM seguimentoDoCliente
        WHERE pedidoId = ? AND paradoEm IS NULL AND arquivadoEm IS NULL AND canceladoEm IS NULL LIMIT 1`,
      [pedidoId],
    )) as [Array<{ x: number }>, unknown];
    return rows.length > 0;
  } catch (e) {
    const code = (e as { code?: string })?.code;
    return !(code === "ER_NO_SUCH_TABLE");
  }
}

/** A contagem pára (o cliente respondeu, ou a conversa está com uma pessoa). */
export async function pararOCiclo(pedidoId: number, porque: string): Promise<void> {
  const pool = await garantirTabelas();
  await pool.execute(
    `UPDATE validadeDosOrcamentos SET paradoEm = NOW(), paradoPorque = ?, porEnviar = NULL, porEnviarDesde = NULL
      WHERE pedidoId = ? AND paradoEm IS NULL AND fechadoEm IS NULL`,
    [porque.slice(0, 160), pedidoId],
  );
}

const noveDigitos = (v: unknown) => {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : "";
};

/**
 * OS CICLOS DE TODOS OS PEDIDOS DESTE TELEFONE (número inteiro) — para o
 * «nunca duas mensagens automáticas no mesmo dia» valer também no «Lembrar
 * agora» e na própria passagem, e não só na rotina (d2).
 */
async function ciclosDoTelefone(pool: Pool, telefone: string): Promise<LinhaDoCiclo[]> {
  const tel = noveDigitos(telefone);
  if (!tel) return [];
  const [rows] = (await pool.execute(
    `SELECT v.*, o.contactPhone AS telefoneDoPedido
       FROM validadeDosOrcamentos v
       JOIN simulatorOrders o ON o.id = v.pedidoId
      WHERE RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) = ?
      LIMIT 50`,
    [tel],
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.filter((r) => mesmoTelefoneEstrito(String(r.telefoneDoPedido ?? ""), telefone)).map(lerLinha);
}

/** O texto da última mensagem que saiu para este telefone (número inteiro), como ficou no registo — ou null. */
async function ultimaSaidaParaOTelefone(pool: Pool, telefone: string): Promise<string | null> {
  const tel = noveDigitos(telefone);
  if (!tel) return null;
  const [rows] = (await pool.execute(
    `SELECT telefone, texto FROM whatsappMensagens
      WHERE RIGHT(telefone, 9) = ? AND direccao = 'out'
      ORDER BY id DESC
      LIMIT 10`,
    [tel],
  )) as [Array<{ telefone: string; texto: string }>, unknown];
  const r = rows.find((x) => mesmoTelefoneEstrito(String(x.telefone ?? ""), telefone));
  return r ? String(r.texto ?? "") : null;
}

/**
 * d85 (fase 0): as mensagens automáticas de TODAS as rotinas a este telefone
 * (a validade, os lembretes do que falta, o seguimento do cliente e as que
 * vierem), pela contagem comum (`uma-mensagem-automatica-por-dia.ts`). Sem
 * as conseguir ler, segue como antes (contam os ciclos desta rotina).
 */
async function outrasMensagensDeHoje(telefone: string, agora: Date): Promise<boolean> {
  try {
    const { jaSaiuHojeUmaMensagemAutomatica } = await import("./uma-mensagem-automatica-por-dia");
    // d240 (R3): também no dia em que ele disse «vou ver» / «estou a comparar».
    return await jaSaiuHojeUmaMensagemAutomatica({ telefone }, agora, { depoisDasPropostas: true });
  } catch {
    return false;
  }
}

/* ── A rotina: de hora a hora, decide e põe na fila ──────────────────────── */

export type ResultadoDaRotinaDaValidade = {
  ligado: boolean;
  foraDaJanela?: boolean;
  aEspera: number;
  naFila: number;
  parados: number;
  falhados: number;
};

/**
 * Cada pedido à espera do cliente: o ciclo em dia, a contagem parada se ele
 * respondeu, e o passo que toca (no máximo um por telefone e por dia) na fila.
 * Desligado, não faz nada. Falha fechada: sem saber se o cliente respondeu,
 * não põe nada na fila.
 */
export async function rotinaDaValidade(agora: Date = new Date()): Promise<ResultadoDaRotinaDaValidade> {
  const r: ResultadoDaRotinaDaValidade = { ligado: false, aEspera: 0, naFila: 0, parados: 0, falhados: 0 };
  const { ligado } = await interruptorDaValidade();
  if (!ligado) return r;
  r.ligado = true;
  if (!naJanelaDaValidade(agora)) {
    r.foraDaJanela = true;
    return r;
  }
  const pool = await garantirTabelas();
  const tres = await tresLigados();
  const pedidos = await pedidosComOOrcamentoNoCliente(pool, undefined, { tres });
  const ciclos = await ciclosDosPedidos(pool, pedidos.map((p) => p.id));
  const { respostasDoClienteNoWhatsApp } = await import("./db");
  const respostas = await respostasDoClienteNoWhatsApp(pedidos.map((p) => p.contactPhone));

  // Os que estão mesmo à espera, com o ciclo em dia.
  const vivos: Array<{ p: PedidoAEspera; c: LinhaDoCiclo; tel: string }> = [];
  // d128: fora da zona, os lembretes da validade ficam parados até a morada estar confirmada.
  const { idsForaDaZona } = await import("./fora-da-zona-na-base");
  const foraDaZona = await idsForaDaZona(pedidos.map((p) => p.id));
  for (const p of pedidos) {
    if (foraDaZona.has(p.id)) continue;
    try {
      const tel = noveDigitos(p.contactPhone);
      if (!tel) continue;
      if (!(await oQueOClienteTem(p, { tres }))) continue;
      // d234b (o #734): com a conversa numa pessoa, nenhum lembrete vai para a fila até ela a devolver.
      if (!oAutomaticoPodeSair(await conversaEntregue(p.contactPhone))) continue;
      const c = await cicloEmDia(pool, p, ciclos.get(p.id), agora);
      r.aEspera += 1;
      const resp = respostas.get(tel);
      // d201: parou porque ele escreveu, nós respondemos e ele calou — a contagem retoma de onde ia.
      if (
        tres &&
        podeRetomar(c, {
          ultimaDoClienteEm: resp?.ultimaMensagemEm,
          ultimaNossaEm: await ultimaNossaMensagem(pool, p.contactPhone),
          seguimentoACorrer: c.paradoEm ? await seguimentoACorrer(pool, p.id) : true,
        })
      ) {
        const nossa = await ultimaNossaMensagem(pool, p.contactPhone);
        const [u] = (await pool.execute(
          `UPDATE validadeDosOrcamentos SET paradoEm = NULL, paradoPorque = NULL, retomadoEm = ?
            WHERE pedidoId = ? AND paradoEm IS NOT NULL AND fechadoEm IS NULL AND ultimoAvisoEm IS NULL`,
          [nossa, p.id],
        )) as [{ affectedRows: number }, unknown];
        if (Number(u.affectedRows) === 1) {
          c.paradoEm = null;
          c.paradoPorque = null;
          c.retomadoEm = nossa;
          await appendOrderHistory(p.id, {
            type: "note",
            by: null,
            message: "A contagem dos lembretes voltou a correr: respondemos ao cliente e ele ainda não decidiu (d201).",
          }).catch(() => {});
        }
      }
      if (!c.paradoEm && clienteRespondeuNoCiclo(inicioDaEscuta(c), resp?.ultimaMensagemEm)) {
        await pararOCiclo(p.id, "o cliente respondeu");
        r.parados += 1;
        continue;
      }
      vivos.push({ p, c, tel });
    } catch (e) {
      r.falhados += 1;
      console.error("[validade-do-orcamento] pedido", p.id, e instanceof Error ? e.message : e);
    }
  }

  // Um passo por telefone e por dia — contam os ciclos de todos os pedidos desse telefone.
  const porTelefone = new Map<string, typeof vivos>();
  for (const v of vivos) porTelefone.set(v.tel, [...(porTelefone.get(v.tel) ?? []), v]);
  for (const lista of porTelefone.values()) {
    if (lista.some((v) => v.c.porEnviar)) continue;
    if (jaFalouHoje(lista.map((v) => v.c), agora)) continue;
    if (await outrasMensagensDeHoje(String(lista[0].p.contactPhone ?? ""), agora)) continue;
    for (const v of lista) {
      const passo = proximoPasso(v.c, agora, { tres });
      if (!passo) continue;
      const [u] = (await pool.execute(
        `UPDATE validadeDosOrcamentos SET porEnviar = ?, porEnviarDesde = NOW(), ultimaFalha = NULL
          WHERE pedidoId = ? AND porEnviar IS NULL AND paradoEm IS NULL AND fechadoEm IS NULL`,
        [passo, v.p.id],
      )) as [{ affectedRows: number }, unknown];
      if (Number(u.affectedRows) === 1) r.naFila += 1;
      break;
    }
  }
  return r;
}

export function resumoDaRotinaDaValidade(r: ResultadoDaRotinaDaValidade): string | null {
  if (!r.ligado) return "desligado (interruptor «Validade dos orçamentos» nas Configs)";
  if (r.foraDaJanela) return "fora das 9h–20h de Lisboa";
  if (r.naFila === 0 && r.parados === 0 && r.falhados === 0) return null;
  return `${r.aEspera} à espera do cliente · ${r.naFila} passo(s) na fila · ${r.parados} parado(s)` + (r.falhados ? ` · ${r.falhados} falhado(s)` : "");
}

/* ── A passagem: um WhatsApp por vez, às rondas da ponte ─────────────────── */

export type ResultadoDaPassagemDaValidade = "desligado" | "fora-da-janela" | "nada" | "nao-e-a-vez" | "feito" | "falhou";

export async function passagemDaValidade(agora: Date = new Date()): Promise<ResultadoDaPassagemDaValidade> {
  if (!naJanelaDaValidade(agora)) return "fora-da-janela";
  const pool = await garantirTabelas();
  const [proximos] = (await pool.query(
    "SELECT pedidoId, porEnviar FROM validadeDosOrcamentos WHERE porEnviar IS NOT NULL ORDER BY porEnviarDesde ASC LIMIT 1",
  )) as [Array<{ pedidoId: number; porEnviar: string }>, unknown];
  const p = proximos[0];
  if (!p) return "nada";
  if (!(await interruptorDaValidade()).ligado) return "desligado";

  const { intervaloAoAcaso } = await import("./aviso-aos-profissionais");
  const [vez] = (await pool.execute(
    "UPDATE validadeDosOrcamentosVez SET proximoEm = UTC_TIMESTAMP() + INTERVAL ? SECOND WHERE id = 1 AND proximoEm <= UTC_TIMESTAMP()",
    [intervaloAoAcaso()],
  )) as [{ affectedRows: number }, unknown];
  if (Number(vez.affectedRows) !== 1) return "nao-e-a-vez";

  // Reservar: tirar da fila ANTES de enviar. Uma passagem ao mesmo tempo não manda outra vez.
  const [reserva] = (await pool.execute(
    "UPDATE validadeDosOrcamentos SET porEnviar = NULL, porEnviarDesde = NULL WHERE pedidoId = ? AND porEnviar = ?",
    [p.pedidoId, p.porEnviar],
  )) as [{ affectedRows: number }, unknown];
  if (Number(reserva.affectedRows) !== 1) return "nada";

  const passo = p.porEnviar as PassoDaValidade;
  const r = await darOPasso(Number(p.pedidoId), passo, agora, { manual: false });
  if (!r.ok) {
    await pool.execute("UPDATE validadeDosOrcamentos SET ultimaFalha = ? WHERE pedidoId = ?", [r.porque.slice(0, 160), p.pedidoId]);
    return "falhou";
  }
  return "feito";
}

/**
 * d234b/d234c: a conversa deste número está com uma pessoa A SÉRIO (a Vitória
 * passou-a, ou alguém a assumiu)? A entrega de quem só escreveu pelo telemóvel
 * (o orçamento à mão, o «*») não trava: os lembretes seguem. Sem saber, sim.
 */
async function conversaEntregue(telefone: string | null | undefined): Promise<boolean> {
  const { conversaTravaOAutomatico } = await import("./conversa-numa-pessoa-na-base");
  return conversaTravaOAutomatico(telefone).catch(() => true);
}

/* ── Dar um passo (a passagem e o «Lembrar agora») ───────────────────────── */

export type ResultadoDoPasso = { ok: true; feito: string } | { ok: false; porque: string };

/**
 * Lê tudo outra vez — o pedido ainda à espera, a resposta do cliente, o ciclo
 * — e só então envia. O lembrete e o último aviso pela porta da Vitória
 * (`enviarTextoWhatsApp`: não fala com números bloqueados nem com conversas
 * entregues a uma pessoa, e não sai em língua errada); o fecho arquiva e avisa.
 */
async function darOPasso(
  pedidoId: number,
  passo: PassoDaValidade,
  agora: Date,
  opcoes: { manual: boolean; porQuem?: string },
): Promise<ResultadoDoPasso> {
  const pool = await garantirTabelas();
  const tres = await tresLigados();
  const [p] = await pedidosComOOrcamentoNoCliente(pool, [pedidoId], { tres });
  if (!p) return { ok: false, porque: "o pedido já não está à espera do cliente" };
  const tem = await oQueOClienteTem(p, { tres });
  if (!tem) return { ok: false, porque: "o pedido já não está à espera do cliente" };
  const c = (await ciclosDosPedidos(pool, [pedidoId])).get(pedidoId);
  if (!c) return { ok: false, porque: "sem ciclo" };
  const { respostasDoClienteNoWhatsApp } = await import("./db");
  const resp = (await respostasDoClienteNoWhatsApp([p.contactPhone])).get(noveDigitos(p.contactPhone));
  if (clienteRespondeuNoCiclo(inicioDaEscuta(c), resp?.ultimaMensagemEm)) {
    await pararOCiclo(pedidoId, "o cliente respondeu");
    return { ok: false, porque: "o cliente respondeu — a contagem parou" };
  }
  if (proximoPasso(c, agora, { manual: opcoes.manual, tres }) !== passo) return { ok: false, porque: "não é a vez deste passo" };
  // d234b (o #734): com a conversa numa pessoa, o lembrete automático não sai (o «Lembrar agora» de uma pessoa, sim).
  if (!oAutomaticoPodeSair(await conversaEntregue(p.contactPhone), { manual: opcoes.manual })) {
    return { ok: false, porque: MOTIVO_DA_CONVERSA_NUMA_PESSOA };
  }
  /*
   * d225: SEM LEMBRETES SOBRE PROPOSTAS QUE NÃO CHEGARAM. O #724 e o #719
   * levaram «continua à espera» e «último lembrete» com as propostas presas na
   * fila da ponte; e o fecho do D+4 arquivava «por falta de resposta» quem
   * nunca as viu. A fila prova-o (`entrega-das-propostas.ts`); a Mesa diz-o.
   */
  {
    const { asPropostasNaoChegaram } = await import("./entrega-das-propostas-na-base");
    const { PROPOSTAS_POR_CHEGAR } = await import("./entrega-das-propostas");
    const naoChegaram = await asPropostasNaoChegaram(pedidoId);
    if (naoChegaram) return { ok: false, porque: `${PROPOSTAS_POR_CHEGAR} (${naoChegaram.porque}) — sem lembretes sobre elas` };
  }

  const telefone = String(p.contactPhone ?? "");
  // d2: nunca duas mensagens automáticas no mesmo dia — contam os ciclos de TODOS os pedidos deste telefone.
  const doTelefone = await ciclosDoTelefone(pool, telefone);
  if (jaFalouHoje(doTelefone.length ? doTelefone : [c], agora)) {
    return { ok: false, porque: "já saiu hoje uma mensagem automática a este cliente (deste ou de outro pedido)" };
  }
  if (await outrasMensagensDeHoje(telefone, agora)) {
    return { ok: false, porque: "já saiu hoje uma mensagem automática a este número (de outra rotina)" };
  }
  const { servicoEmPalavras } = await import("./servico-em-palavras");
  const { lerBase } = await import("./base-do-preco");
  const base = lerBase(p.baseDoPreco);
  const dados = {
    pedidoId,
    nome: p.contactName,
    servico: servicoEmPalavras(p.serviceType).toLowerCase(),
    semIva: tem.proposta.semIva,
    total: tem.proposta.total,
    unidade: base === "carga" ? ("carga" as const) : base === "hora" ? ("hora" as const) : null,
    parceiro: tem.proposta.parceiro,
    // d186: o parceiro isento de IVA — sem «(75 € + IVA)».
    isento: (tem.proposta as { isento?: boolean }).isento === true,
    // d179: «O valor está garantido até …», o dia da validade deste ciclo — só se ainda não passou (escassez verdadeira).
    validaAte: diaDaValidade(c.desde) >= diaEmLisboa(agora) ? diaDaValidade(c.desde) : null,
    nota: tem.proposta.nota ?? null,
    // d179: «melhor relação entre preço e avaliação» ou «a mais em conta», só quando é verdade.
    porque: tem.porque ?? null,
    // d238: a dica do tipo certo, o reforço do que valoriza, e a dica uma vez só (o 2.º lembrete já a deu).
    tipo: p.serviceType,
    valoriza: p.valoriza ?? null,
    jaDeuADica: c.lembrete2Em != null,
  };
  const quem = opcoes.porQuem ? ` (Lembrar agora, por ${opcoes.porQuem})` : "";

  if (passo === "lembrete1" || passo === "lembrete2" || passo === "ultimo_aviso") {
    const texto = passo === "lembrete1" ? textoDoLembrete(dados) : passo === "lembrete2" ? textoDoLembrete2(dados) : textoDoUltimoAviso(dados);
    /*
     * d234b (06-12-2026): com a conversa entregue a uma pessoa, o lembrete
     * AUTOMÁTICO já não sai (ver acima; o «Lembrar agora» de uma pessoa, sim). Nunca para
     * um número bloqueado ou com o WhatsApp desligado (`enviarAvisoWhatsApp`), e
     * a conversa volta à Vitória para ela ler o «1», o «2» ou o «3».
     */
    /*
     * d2 — RESERVAR O PASSO ANTES DE O WHATSAPP SAIR. Uma só passagem (ou um
     * só «Lembrar agora») ganha: o UPDATE só muda a linha com o passo ainda por
     * dar, e quem não a mudou (affectedRows ≠ 1) não envia. Se o envio falhar, a
     * reserva desfaz-se e o passo volta a estar por dar.
     */
    const coluna = passo === "lembrete1" ? "lembrete1Em" : passo === "lembrete2" ? "lembrete2Em" : "ultimoAvisoEm";
    const [reserva] = (await pool.execute(
      passo === "lembrete1"
        ? `UPDATE validadeDosOrcamentos SET lembrete1Em = NOW(), negociacaoId = ?, ultimaFalha = NULL
            WHERE pedidoId = ? AND lembrete1Em IS NULL AND fechadoEm IS NULL AND paradoEm IS NULL`
        : passo === "lembrete2"
          ? `UPDATE validadeDosOrcamentos SET lembrete2Em = NOW(), negociacaoId = ?, ultimaFalha = NULL
              WHERE pedidoId = ? AND lembrete2Em IS NULL AND lembrete1Em IS NOT NULL AND ultimoAvisoEm IS NULL AND fechadoEm IS NULL AND paradoEm IS NULL`
        : `UPDATE validadeDosOrcamentos SET ultimoAvisoEm = NOW(), negociacaoId = ?, ultimaFalha = NULL
            WHERE pedidoId = ? AND ultimoAvisoEm IS NULL AND lembrete1Em IS NOT NULL AND fechadoEm IS NULL AND paradoEm IS NULL`,
      [tem.proposta.negociacaoId, pedidoId],
    )) as [{ affectedRows: number }, unknown];
    if (Number(reserva.affectedRows) !== 1) return { ok: false, porque: "este passo já foi dado (ou está a ser dado) por outra passagem" };

    const { enviarAvisoWhatsApp } = await import("./whatsapp-cloud");
    // d63: na língua da conversa do cliente, ou nada (sem tradução, a conversa passa à equipa).
    const saiu = await enviarAvisoWhatsApp(telefone, texto, { semLinguaErrada: true }).catch(() => false);
    if (!saiu) {
      await pool.execute(`UPDATE validadeDosOrcamentos SET ${coluna} = NULL WHERE pedidoId = ?`, [pedidoId]);
      return {
        ok: false,
        porque: "o WhatsApp não saiu (número bloqueado, WhatsApp desligado, sem canal, ou sem tradução para a língua do cliente — passou à equipa)",
      };
    }
    const { retomarNumeroWhatsApp } = await import("./db");
    await retomarNumeroWhatsApp(telefone).catch(() => {});
    // d179: acabou o A/B da d91 no D+1 — uma variante só, a da segunda oportunidade.
    const feito = `${passo === "lembrete1" ? "Lembrete do orçamento (2.ª oportunidade)" : passo === "lembrete2" ? "2.º lembrete do orçamento (d201)" : "Último aviso do orçamento (última mensagem)"} enviado ao cliente pelo WhatsApp${quem}.`;
    await appendOrderHistory(pedidoId, { type: "note", by: null, message: feito }).catch(() => {});
    return { ok: true, feito };
  }

  return fecharPorFaltaDeResposta(pedidoId, p, telefone);
}

/** D+4 às 18h: arquivado (nunca apagado), os parceiros com proposta avisados, e o cliente. */
async function fecharPorFaltaDeResposta(pedidoId: number, p: PedidoAEspera, telefone: string): Promise<ResultadoDoPasso> {
  const pool = await garantirTabelas();
  const { updateSimulatorOrder, gravarMotivoDoFecho, perfilDoProfissional, quemTemOTrabalhoClyon } = await import("./db");
  const { avisarProfissionalSemOTrabalhoPorPush } = await import("./avisar-por-push");
  const { textoDoFechoAoParceiro, FECHADO_SEM_RESPOSTA } = await import("./textos-dos-avisos-ao-profissional");

  // Quem tem proposta — lido ANTES de arquivar, que encerra as negociações.
  const negs = await negociacoesDoPedido(pedidoId);
  // Com proposta: num Trabalho CLYON, quem aceitou; numa negociação, quem propôs ou aceitou o valor do cliente.
  const propostaDoPro = (j: unknown) => {
    try {
      const l = JSON.parse(String(j ?? "[]"));
      return Array.isArray(l) && l.some((x: { por?: string }) => x?.por === "profissional");
    } catch {
      return false;
    }
  };
  const comProposta = negs.filter((n) =>
    n.estado === "aguarda_contratacao" ? true : !p.eClyon && n.estado === "aberta" && propostaDoPro(n.propostasJson),
  );
  const ids = new Set(comProposta.map((n) => Number(n.id)));
  const doTrabalhoClyon = p.eClyon ? (await quemTemOTrabalhoClyon(pedidoId)).vivos.filter((q) => ids.has(q.negociacaoId)) : [];

  // Marca primeiro: uma segunda passagem não fecha nem avisa outra vez.
  const [m] = (await pool.execute(
    "UPDATE validadeDosOrcamentos SET fechadoEm = NOW(), porEnviar = NULL WHERE pedidoId = ? AND fechadoEm IS NULL",
    [pedidoId],
  )) as [{ affectedRows: number }, unknown];
  if (Number(m.affectedRows) !== 1) return { ok: false, porque: "já fechado" };

  await updateSimulatorOrder(pedidoId, { status: "arquivado" }, { motivo: FECHADO_SEM_RESPOSTA });
  await gravarMotivoDoFecho(pedidoId, "sem_resposta", null, null).catch(() => {});

  let avisados = 0;
  for (const n of comProposta) {
    try {
      const perfil = await perfilDoProfissional(Number(n.providerId));
      const email = typeof perfil?.email === "string" ? perfil.email : null;
      if (!email) continue;
      await avisarProfissionalSemOTrabalhoPorPush({
        email,
        pedidoId,
        negociacaoId: Number(n.id),
        porque: "fechado_sem_resposta",
      });
      avisados += 1;
    } catch (e) {
      console.error("[validade-do-orcamento] aviso ao parceiro:", e instanceof Error ? e.message : e);
    }
  }
  // Num Trabalho CLYON, a quem aceitou e quer avisos, também no WhatsApp (o canal de sempre deles).
  if (doTrabalhoClyon.length > 0) {
    const { avisarSemEfeitoDoTrabalhoClyon } = await import("./avisar-trabalho-clyon");
    await avisarSemEfeitoDoTrabalhoClyon({
      pedidoId,
      servico: p.serviceType,
      localidade: null,
      quem: doTrabalhoClyon.filter((q) => !q.eraDele),
      texto: textoDoFechoAoParceiro(pedidoId),
    }).catch(() => 0);
  }

  const saiu = await (await import("./whatsapp-cloud")).enviarAvisoWhatsApp(telefone, textoDoFechoAoCliente(pedidoId), { semLinguaErrada: true }).catch(() => false);

  const resumo =
    `Fechado sozinho por falta de resposta (validade do orçamento): o orçamento foi ao cliente, com lembrete e último aviso, sem resposta. ` +
    `${comProposta.length} parceiro(s) com proposta avisado(s) (${avisados} no telemóvel); ` +
    `${saiu ? "o cliente foi avisado pelo WhatsApp" : "o aviso ao cliente não saiu"}.`;
  await appendOrderHistory(pedidoId, { type: "archived", by: null, message: resumo }).catch(() => {});
  await registarSemFalhar({
    acontecimento: "negociacao_encerrada",
    pedidoId,
    autorTipo: "sistema",
    autorNome: "validade do orçamento",
    resumo,
  });
  return { ok: true, feito: resumo };
}

/* ── O «Lembrar agora» da Mesa ───────────────────────────────────────────── */

/** O próximo lembrete, já, fora das horas da rotina — uma vez. Só com o interruptor ligado. */
export async function lembrarAgora(pedidoId: number, porQuem: string, agora: Date = new Date()): Promise<ResultadoDoPasso> {
  if (!(await interruptorDaValidade()).ligado) {
    return { ok: false, porque: "O interruptor «Validade dos orçamentos» está desligado nas Configs: nada sai." };
  }
  const pool = await garantirTabelas();
  const tres = await tresLigados();
  const [p] = await pedidosComOOrcamentoNoCliente(pool, [pedidoId], { tres });
  if (!p || !(await oQueOClienteTem(p, { tres }))) return { ok: false, porque: "Este pedido já não está à espera do cliente." };
  const c = await cicloEmDia(pool, p, (await ciclosDosPedidos(pool, [pedidoId])).get(pedidoId), agora);
  const passo = proximoPasso(c, agora, { manual: true, tres });
  if (passo !== "lembrete1" && passo !== "lembrete2" && passo !== "ultimo_aviso") {
    return { ok: false, porque: "Não há lembrete por enviar hoje (já saiu um hoje, ou já saíram os dois)." };
  }
  // d2: nunca duas mensagens automáticas no mesmo dia — também as dos outros pedidos deste telefone.
  const doTelefone = await ciclosDoTelefone(pool, String(p.contactPhone ?? ""));
  if (jaFalouHoje([c, ...doTelefone.filter((x) => x.pedidoId !== pedidoId)], agora)) {
    return { ok: false, porque: "Já saiu hoje uma mensagem automática a este cliente (deste ou de outro pedido dele): o lembrete fica para amanhã." };
  }
  if (await outrasMensagensDeHoje(String(p.contactPhone ?? ""), agora)) {
    return { ok: false, porque: "Já saiu hoje outra mensagem automática a este número: o lembrete fica para amanhã." };
  }
  // Tira-o da fila, se lá estava: sai agora, uma vez.
  await pool.execute("UPDATE validadeDosOrcamentos SET porEnviar = NULL, porEnviarDesde = NULL WHERE pedidoId = ?", [pedidoId]);
  return darOPasso(pedidoId, passo, agora, { manual: true, porQuem });
}

/* ── A Mesa ──────────────────────────────────────────────────────────────── */

export type ValidadeNaMesa = {
  pedidoId: number;
  linha: string;
  /** O rótulo do botão «Lembrar agora», ou null (sem botão). */
  lembrar: string | null;
  /** O cliente respondeu: a contagem parou e o pedido é connosco («Precisa de si»). */
  parado: boolean;
  /** O que falhou da última vez, se falhou. */
  falha: string | null;
};

/**
 * A VALIDADE DE CADA PEDIDO, PARA A CONTA DO CLIENTE — d46 (02-12-2026): «Esta
 * proposta é válida até sexta-feira, 03/12.» — a frase do email (`frases-do-pedido`),
 * pelo dia do ciclo do pedido (o envio, ou a reabertura, + `DIAS_DE_VALIDADE`).
 * Só com o interruptor ligado, só a pedido com o orçamento no cliente e o ciclo
 * ainda a correr, e só enquanto o dia não passou. Nunca lança: sem frase, a conta
 * fica como estava.
 */
export async function validadeDosPedidosParaOCliente(ids: number[], agora: Date = new Date()): Promise<Map<number, string>> {
  const frases = new Map<number, string>();
  try {
    if (!(await interruptorDaValidade()).ligado) return frases;
    const pool = await garantirTabelas();
    const pedidos = await pedidosComOOrcamentoNoCliente(pool, ids);
    if (pedidos.length === 0) return frases;
    const ciclos = await ciclosDosPedidos(pool, pedidos.map((p) => p.id));
    const hoje = diaEmLisboa(agora);
    for (const p of pedidos) {
      const antes = ciclos.get(p.id);
      const mesmaVersao = antes && Math.abs(antes.versao.getTime() - p.propostaEnviadaEm.getTime()) <= 1000 && !antes.fechadoEm;
      const desde = mesmaVersao ? antes!.desde : p.propostaEnviadaEm;
      if (mesmaVersao && (antes!.paradoEm || antes!.fechadoEm)) continue;
      const dia = diaDaValidade(desde);
      if (dia >= hoje) frases.set(p.id, estaPropostaEValidaAte(diaDaSemanaEDia(dia)));
    }
  } catch (e) {
    console.error("[validade-do-orcamento] a validade para a conta não se leu:", e instanceof Error ? e.message : e);
  }
  return frases;
}

/**
 * O passo de cada pedido com o orçamento no cliente, para os cartões de «A
 * aguardar cliente». Só leitura: com o ciclo ainda por criar, conta-se do envio.
 */
export async function validadeNaMesa(agora: Date = new Date()): Promise<{ ligado: boolean; pedidos: ValidadeNaMesa[] }> {
  const { ligado } = await interruptorDaValidade();
  const pool = await garantirTabelas();
  const tres = await tresLigados();
  const todos = await pedidosComOOrcamentoNoCliente(pool, undefined, { tres });
  // d201: os do cliente sem o orçamento pela CLYON só entram com propostas (e contam da 1.ª).
  const pedidos: PedidoAEspera[] = [];
  for (const p of todos) {
    if (p.enviadoPelaClyon) pedidos.push(p);
    else if (await oQueOClienteTem(p, { tres }).catch(() => null)) pedidos.push(p);
  }
  const ciclos = await ciclosDosPedidos(pool, pedidos.map((p) => p.id));
  const [falhas] = (await pool.execute(
    "SELECT pedidoId, ultimaFalha FROM validadeDosOrcamentos WHERE ultimaFalha IS NOT NULL",
  )) as [Array<{ pedidoId: number; ultimaFalha: string }>, unknown];
  const falhaDe = new Map(falhas.map((f) => [Number(f.pedidoId), String(f.ultimaFalha)]));
  const { respostasDoClienteNoWhatsApp } = await import("./db");
  const respostas = await respostasDoClienteNoWhatsApp(pedidos.map((p) => p.contactPhone)).catch(() => new Map());
  // d234c: a conversa com uma pessoa a sério pára a agenda — a Mesa não mostra datas de lembretes que não vão sair.
  const comUmaPessoa = new Map<number, boolean>();
  for (const p of pedidos) comUmaPessoa.set(p.id, await conversaEntregue(p.contactPhone));
  return {
    ligado,
    pedidos: pedidos.map((p) => {
      const antes = ciclos.get(p.id);
      const mesmaVersao = antes && Math.abs(antes.versao.getTime() - p.propostaEnviadaEm.getTime()) <= 1000 && !antes.fechadoEm;
      const c: CicloDoOrcamento & { reaberto?: boolean } = mesmaVersao
        ? antes!
        : { desde: p.propostaEnviadaEm, lembrete1Em: null, ultimoAvisoEm: null, fechadoEm: null, paradoEm: null };
      const resp = respostas.get(noveDigitos(p.contactPhone));
      // d146: o bloco sai do ciclo gravado e da resposta do cliente — as mensagens da Vitória depois não o mudam.
      const { linha, lembrar, parado } = validadeDoPedidoNaMesa(c, resp?.ultimaMensagemEm, ligado, agora, { tres }, {
        comUmaPessoa: comUmaPessoa.get(p.id) === true,
      });
      return {
        pedidoId: p.id,
        linha,
        lembrar,
        parado,
        falha: falhaDe.get(p.id) ?? null,
      };
    }),
  };
}

/* ── As respostas do cliente (a Vitória, em whatsapp-negociacao.ts) ──────── */

export type CicloComLembrete = {
  pedidoId: number;
  negociacaoId: number | null;
  eClyon: boolean;
  valorUnico: boolean;
  parceiro: string | null;
  /**
   * d2: o «3» já chegou e a pergunta «Responda CANCELAR» saiu — o passo «à
   * espera do CANCELAR». A mensagem seguinte responde a ela: o CANCELAR
   * (`eConfirmacaoDoCancelamento`) cancela pelo `cancelarPeloLembrete(…, texto)`.
   */
  aEsperaDeCancelar: boolean;
};

/**
 * Os pedidos deste telefone com um lembrete (ou o último aviso) já enviado e o
 * ciclo ainda a correr — é a esses que o «1», o «2» e o «3» respondem. Com o
 * interruptor desligado, nenhum (a conversa segue como sempre).
 *
 * d2 — ESTRITO: o pedido certo do telefone certo. O número inteiro (não os
 * últimos 9 dígitos), e a última mensagem que lhe saiu tem de ser o lembrete
 * (ou o último aviso) DESTE pedido — ou a pergunta do CANCELAR dele, que vale
 * HORAS_PARA_CONFIRMAR_O_CANCELAMENTO. Uma pergunta pelo meio (da Vitória ou da
 * equipa), ou o lembrete de outro pedido, e o «3» não responde a este: segue a
 * conversa de sempre. Sem conseguir ler a última saída, nenhum.
 */
export async function ciclosComLembreteDoTelefone(telefone: string): Promise<CicloComLembrete[]> {
  const tel = noveDigitos(telefone);
  if (!tel) return [];
  if (!(await interruptorDaValidade()).ligado) return [];
  const pool = await garantirTabelas();
  const [rows] = (await pool.execute(
    `SELECT v.pedidoId, v.negociacaoId, o.valorFixoClyon, o.valorUnicoCliente, o.contactPhone,
            (v.cancelarPedidoEm IS NOT NULL AND v.cancelarPedidoEm > NOW() - INTERVAL ${HORAS_PARA_CONFIRMAR_O_CANCELAMENTO} HOUR) AS aEsperaDeCancelar
       FROM validadeDosOrcamentos v
       JOIN simulatorOrders o ON o.id = v.pedidoId
      WHERE (v.lembrete1Em IS NOT NULL OR v.ultimoAvisoEm IS NOT NULL)
        AND v.fechadoEm IS NULL AND v.canceladoEm IS NULL
        AND (v.paradoEm IS NULL
             OR (v.cancelarPedidoEm IS NOT NULL AND v.cancelarPedidoEm > NOW() - INTERVAL ${HORAS_PARA_CONFIRMAR_O_CANCELAMENTO} HOUR))
        AND o.propostaEnviadaEm IS NOT NULL
        AND o.anonimizadoEm IS NULL
        AND (o.status IS NULL OR o.status NOT IN ('arquivado', 'cancelado', 'concluido', 'rejeitado'))
        AND RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) = ?
      ORDER BY v.pedidoId DESC
      LIMIT 5`,
    [tel],
  )) as [Array<Record<string, unknown>>, unknown];
  const doTelefone = rows.filter((r) => mesmoTelefoneEstrito(String(r.contactPhone ?? ""), telefone));
  if (doTelefone.length === 0) return [];
  const ultima = await ultimaSaidaParaOTelefone(pool, telefone).catch((err) => {
    console.error("[validade-do-orcamento] não li a última saída:", err instanceof Error ? err.message : err);
    return null;
  });
  const saida: CicloComLembrete[] = [];
  for (const r of doTelefone) {
    const aEsperaDeCancelar = Number(r.aEsperaDeCancelar) === 1;
    const responde = aUltimaSaidaE(ultima, Number(r.pedidoId));
    // A resposta é a ESTE pedido: a última saída é o lembrete dele, ou (à espera do CANCELAR) a pergunta dele.
    if (!(responde === "lembrete" || (aEsperaDeCancelar && responde === "confirmacao"))) continue;
    let parceiro: string | null = null;
    if (r.negociacaoId != null) {
      const negs = await negociacoesDoPedido(Number(r.pedidoId)).catch(() => []);
      parceiro = String(negs.find((n) => Number(n.id) === Number(r.negociacaoId))?.profissionalNome ?? "").trim() || null;
    }
    saida.push({
      pedidoId: Number(r.pedidoId),
      negociacaoId: r.negociacaoId == null ? null : Number(r.negociacaoId),
      eClyon: r.valorFixoClyon != null,
      valorUnico: r.valorFixoClyon == null && r.valorUnicoCliente != null,
      parceiro,
      aEsperaDeCancelar,
    });
  }
  return saida;
}

/**
 * «1» NUM TRABALHO CLYON: o cliente aceita o preço, e o parceiro do lembrete
 * fica com o trabalho — a escolha de sempre (`atribuirOfertaClyon`, como o
 * «Escolher» dos Trabalhos CLYON), com o aviso ao escolhido e ao cliente.
 */
export async function aceitarTrabalhoClyonPeloLembrete(
  pedidoId: number,
  negociacaoId: number,
): Promise<{ ok: true; parceiro: string | null } | { ok: false; porque: string }> {
  const { getSimulatorOrderById, aceitarPrecoClyon, atribuirOfertaClyon } = await import("./db");
  const pedido = (await getSimulatorOrderById(pedidoId)) as unknown as
    | { propostaEnviadaEm?: Date | string | null; precoAceiteEm?: Date | string | null; valorFixoClyon?: unknown }
    | undefined;
  if (!pedido || pedido.valorFixoClyon == null || !pedido.propostaEnviadaEm) return { ok: false, porque: "não é um Trabalho CLYON com o preço enviado" };
  const { guiaImpedeANegociacao } = await import("./guia-na-base");
  if (await guiaImpedeANegociacao(negociacaoId)) return { ok: false, porque: "a guia do parceiro está por verificar" };
  if (!pedido.precoAceiteEm) {
    const versao = pedido.propostaEnviadaEm instanceof Date ? pedido.propostaEnviadaEm : new Date(String(pedido.propostaEnviadaEm));
    await aceitarPrecoClyon(pedidoId, versao).catch(() => false);
  }
  // d130: com um parceiro reservado (ou um «falta o sim»), o sim do cliente faz a atribuição — ou só tira a marca.
  {
    const sim = await import("./sim-do-cliente-na-base");
    if (await sim.reservaDoPedido(pedidoId).catch(() => null)) {
      const { urlDeAccao } = await import("./url-do-site");
      const d = await sim.depoisDoSimDoCliente(pedidoId, { quem: "o cliente (WhatsApp)", por: null, baseUrl: urlDeAccao() });
      if (d.parceiro) {
        await marcarCicloTerminado(pedidoId, "o cliente avançou («1»)");
        return { ok: true, parceiro: d.parceiro };
      }
    }
  }
  const r = await atribuirOfertaClyon(negociacaoId);
  if (!r.ok) return { ok: false, porque: `não deu para escolher o parceiro (${r.porque})` };
  const { avisarProfissionalEscolhido } = await import("./avisar-escolhido-da-oferta");
  const { urlDeAccao } = await import("./url-do-site");
  const aviso = await avisarProfissionalEscolhido({ negociacaoId, pedidoId: r.pedidoId, providerId: r.providerId, baseUrl: urlDeAccao() });
  const resumo =
    `O cliente respondeu «1» ao lembrete do orçamento: aceitou o preço e ${aviso.profissional || `o parceiro #${r.providerId}`} ficou com o trabalho` +
    (r.encerradas > 0 ? `; ${r.encerradas} outro(s) que tinham aceitado ficaram de fora.` : ".");
  await appendOrderHistory(r.pedidoId, { type: "created", by: null, message: resumo }).catch(() => {});
  const { avisarOClienteDoPedido } = await import("./avisos-ao-cliente");
  await avisarOClienteDoPedido(r.pedidoId, "escolhido", { nome: aviso.profissional || null, negociacaoId }).catch(() => {});
  await registarSemFalhar({
    acontecimento: "negociacao_fechada",
    pedidoId: r.pedidoId,
    negociacaoId,
    providerId: r.providerId,
    providerNome: aviso.profissional || null,
    autorTipo: "cliente",
    autorNome: "WhatsApp (lembrete do orçamento)",
    valor: aviso.valorDoTrabalho ?? aviso.valor,
    valorProfissional: aviso.valor,
    resumo,
    visivelProfissional: true,
  });
  await marcarCicloTerminado(pedidoId, "o cliente avançou («1»)");
  return { ok: true, parceiro: aviso.profissional || null };
}

/** O ciclo acabou bem (o cliente avançou): pára, para nada mais sair — e a pergunta do CANCELAR, se a houve, deixa de valer. */
export async function marcarCicloTerminado(pedidoId: number, porque: string): Promise<void> {
  await pararOCiclo(pedidoId, porque).catch(() => {});
  try {
    const pool = await garantirTabelas();
    await pool.execute("UPDATE validadeDosOrcamentos SET cancelarPedidoEm = NULL WHERE pedidoId = ? AND canceladoEm IS NULL", [pedidoId]);
  } catch {
    /* a pergunta caduca sozinha (HORAS_PARA_CONFIRMAR_O_CANCELAMENTO) */
  }
}

/* ── O «3» e o CANCELAR — d2 (CEO e dono, 18-11-2026) ────────────────────── */

export type ResultadoDoCancelamentoPeloLembrete =
  | { ok: true; estado: "pediu_confirmacao" | "a_espera_de_cancelar" | "cancelado"; porque?: string }
  | { ok: false; porque: string };

/*
 * d85 (fase 0): as três funções de sempre ficam, com os mesmos nomes, mas o
 * caminho é UM só, comum à d62, à d71 e à d83 (`cancelar-pelo-lembrete.ts`).
 */

/**
 * O «3» (ou «já não preciso») ao lembrete: NÃO cancela. Pergunta «Confirma
 * que quer cancelar o pedido #N? Responda CANCELAR.» (`perguntarSeCancela`).
 */
export async function pedirConfirmacaoDoCancelamento(pedidoId: number, telefone: string): Promise<ResultadoDoCancelamentoPeloLembrete> {
  const pool = await garantirTabelas();
  const { FONTES_DO_CANCELAMENTO, perguntarSeCancela } = await import("./cancelar-pelo-lembrete");
  return perguntarSeCancela(FONTES_DO_CANCELAMENTO.validade, pool, pedidoId, telefone);
}

/** O pedido antes de cancelar pela validade: existe, e é (ou não) um Trabalho CLYON. */
async function verificarParaAValidade(pedidoId: number) {
  const { getSimulatorOrderById } = await import("./db");
  const pedido = await getSimulatorOrderById(pedidoId);
  if (!pedido) return { porque: "pedido não encontrado" };
  return {
    eClyon: (pedido as { valorFixoClyon?: unknown }).valorFixoClyon != null,
    servico: pedido.serviceType ?? null,
    localidade: pedido.city ?? null,
  };
}

/**
 * O CANCELAR: só com a pergunta feita (e ainda a valer) e o texto a ser o
 * CANCELAR (`eConfirmacaoDoCancelamento`). Cancela pelo caminho comum
 * (`cancelarPeloLembreteComum`): avisa os parceiros, manda o texto de
 * cancelamento aprovado e NÃO anonimiza no momento — marca o pedido para a
 * purga a DIAS_ATE_ANONIMIZAR_O_CANCELADO dias; até lá a equipa pode desfazer.
 */
export async function confirmarCancelamentoPeloLembrete(
  pedidoId: number,
  telefone: string,
  texto: string,
): Promise<ResultadoDoCancelamentoPeloLembrete> {
  if (!eConfirmacaoDoCancelamento(texto)) return { ok: false, porque: "a resposta não é o CANCELAR" };
  const pool = await garantirTabelas();
  const { FONTES_DO_CANCELAMENTO, cancelarPeloLembreteComum } = await import("./cancelar-pelo-lembrete");
  const r = await cancelarPeloLembreteComum(FONTES_DO_CANCELAMENTO.validade, pool, pedidoId, telefone, {
    verificar: () => verificarParaAValidade(pedidoId),
  });
  return r.ok ? { ok: true, estado: "cancelado" } : r;
}

/**
 * O QUE A VITÓRIA CHAMA NO «3» (whatsapp-negociacao.ts) — d2: nunca cancela à
 * primeira. Sem a pergunta feita, pergunta; à espera, só o CANCELAR cancela;
 * sem o texto, passa à equipa (`responderAoCancelamento`).
 */
export async function cancelarPeloLembrete(
  pedidoId: number,
  telefone: string,
  textoDoCliente?: string | null,
): Promise<ResultadoDoCancelamentoPeloLembrete> {
  const pool = await garantirTabelas();
  const { FONTES_DO_CANCELAMENTO, responderAoCancelamento } = await import("./cancelar-pelo-lembrete");
  return responderAoCancelamento(FONTES_DO_CANCELAMENTO.validade, pool, pedidoId, telefone, textoDoCliente, {
    verificar: () => verificarParaAValidade(pedidoId),
  });
}

/** A equipa desfaz: o pedido sai da purga dos cancelados pelo lembrete (os dados ficam). */
export async function desfazerAPurgaDoCancelamento(pedidoId: number, porQuem: string): Promise<boolean> {
  const pool = await garantirTabelas();
  let tirou = 0;
  for (const f of FONTES_DA_PURGA_DOS_CANCELADOS) {
    try {
      const [u] = (await pool.execute(
        `UPDATE ${f.tabela} SET anonimizarAPartirDe = NULL WHERE pedidoId = ? AND anonimizarAPartirDe IS NOT NULL`,
        [pedidoId],
      )) as [{ affectedRows: number }, unknown];
      tirou += Number(u.affectedRows);
    } catch (err) {
      if (!tabelaOuColunaPorCriar(err)) throw err;
    }
  }
  if (tirou === 0) return false;
  await appendOrderHistory(pedidoId, {
    type: "note",
    by: null,
    message: `Tirado da purga dos cancelados pelo lembrete por ${porQuem}: os dados do pedido ficam.`,
  }).catch(() => {});
  return true;
}

/**
 * DE ONDE VÊM OS CANCELADOS PELO LEMBRETE — a mesma purga para os dois:
 *   · o «3» e o CANCELAR ao lembrete do orçamento (d62/d2, `validadeDosOrcamentos`);
 *   · o «2» ao lembrete do que falta (d71 v2, 19-11-2026, `lembretesDoQueFalta`,
 *     em `lembrete-do-que-falta-na-base.ts`). Os arquivados ao dia 7 sem resposta
 *     não entram: não têm `anonimizarAPartirDe` (seguem a purga normal);
 *   · o «Quer cancelar» e o CANCELAR do seguimento do cliente (d83, 21-11-2026,
 *     `seguimentoDoCliente`, em `seguimento-do-cliente-na-base.ts`).
 */
export const FONTES_DA_PURGA_DOS_CANCELADOS = [
  { tabela: "validadeDosOrcamentos", autor: "validade do orçamento", como: "«3» e CANCELAR ao lembrete do orçamento, d62/d2" },
  { tabela: "lembretesDoQueFalta", autor: "lembretes do que falta", como: "«2» ao lembrete do que falta, d71" },
  // O seguimento do cliente (d83, 21-11-2026): o «Quer cancelar» da Mesa, ou o CANCELAR depois do «3» ao seguimento.
  { tabela: "seguimentoDoCliente", autor: "seguimento do cliente", como: "«Quer cancelar» ou CANCELAR ao seguimento do cliente, d83" },
] as const;

/** A tabela do lembrete do que falta ainda não existe (nenhum ciclo ainda): não há nada a purgar lá. */
function tabelaOuColunaPorCriar(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return code === "ER_NO_SUCH_TABLE" || code === "ER_BAD_FIELD_ERROR";
}

/**
 * A PURGA DOS CANCELADOS PELO LEMBRETE (chamada pela purga da noite, com o
 * mesmo PURGA_ARMADA): os que passaram dos 7 dias, ainda cancelados e por
 * anonimizar, anonimizam-se (`anonimizarPedido`, o da retenção, sem o primeiro
 * nome: saem o nome, os contactos, a morada exacta, a descrição e as
 * fotografias; ficam o serviço, a localidade, a zona do código postal, os
 * valores e as datas; a linha fica). Um pedido que a equipa reabriu sai da
 * purga. A seco (`aSerio: false`) só conta. Vale para as duas fontes
 * (`FONTES_DA_PURGA_DOS_CANCELADOS`).
 */
export async function anonimizarOsCanceladosPeloLembrete(opcoes: { aSerio: boolean }): Promise<number> {
  const pool = await garantirTabelas();
  let feitos = 0;
  for (const f of FONTES_DA_PURGA_DOS_CANCELADOS) {
    let rows: Array<{ pedidoId: number; status: string | null; anonimizado: number }> = [];
    try {
      [rows] = (await pool.execute(
        `SELECT v.pedidoId, o.status, (o.anonimizadoEm IS NOT NULL) AS anonimizado
           FROM ${f.tabela} v
           JOIN simulatorOrders o ON o.id = v.pedidoId
          WHERE v.anonimizarAPartirDe IS NOT NULL AND v.anonimizarAPartirDe <= NOW()
          ORDER BY v.pedidoId ASC
          LIMIT 40`,
      )) as [Array<{ pedidoId: number; status: string | null; anonimizado: number }>, unknown];
    } catch (err) {
      if (tabelaOuColunaPorCriar(err)) continue;
      throw err;
    }
    for (const r of rows) {
      const pedidoId = Number(r.pedidoId);
      const aindaCancelado = String(r.status ?? "") === "cancelado" && Number(r.anonimizado) !== 1;
      if (!aindaCancelado) {
        // Reaberto pela equipa (ou já anonimizado por outro caminho): sai da purga.
        if (opcoes.aSerio) await pool.execute(`UPDATE ${f.tabela} SET anonimizarAPartirDe = NULL WHERE pedidoId = ?`, [pedidoId]);
        continue;
      }
      feitos += 1;
      if (!opcoes.aSerio) continue;
      const { anonimizarPedido } = await import("./regras-novas-na-base");
      await anonimizarPedido(pedidoId, {
        semNome: true,
        autorNome: f.autor,
        resumo:
          `Pedido anonimizado ${DIAS_ATE_ANONIMIZAR_O_CANCELADO} dias depois de o cliente o cancelar (${f.como}): ficam o serviço, a localidade, a zona do código postal, ` +
          "as datas e os valores; saíram o nome, os contactos, a morada, a descrição e as fotografias.",
      });
      await pool.execute(`UPDATE ${f.tabela} SET anonimizarAPartirDe = NULL WHERE pedidoId = ?`, [pedidoId]);
    }
  }
  return feitos;
}

/* ── d201: o ensaio dos três seguidos (só leitura) ───────────────────────── */

export type LinhaDoEnsaioD201 = {
  pedidoId: number;
  /** O que receberia e quando (dias de Lisboa), ou porque não. */
  agenda: PassoDaAgenda[];
  estado: "segue" | "retomaria" | "parado" | "fora" | "fechado";
  porque: string | null;
};

/**
 * O ENSAIO DA d201 — SÓ LEITURA. Para cada pedido à espera do cliente (pela
 * regra nova), o que receberia e quando, sem escrever nada: nem ciclos, nem
 * retomas, nem filas. As contas: passos fora da janela (domingo, ou antes de
 * hoje) e duplicados (um passo que já saiu, de novo; dois ao mesmo número no
 * mesmo dia).
 */
export async function ensaioDosTresSeguidos(agora: Date = new Date()): Promise<{
  regra: "ensaio" | "ligado";
  linhas: LinhaDoEnsaioD201[];
  foraDaJanela: number;
  duplicados: number;
  mesmoNumeroNoMesmoDia: number;
}> {
  const pool = await garantirTabelas();
  const pedidos = await pedidosComOOrcamentoNoCliente(pool, undefined, { tres: true });
  const ciclos = await ciclosDosPedidos(pool, pedidos.map((p) => p.id));
  const { respostasDoClienteNoWhatsApp } = await import("./db");
  const respostas = await respostasDoClienteNoWhatsApp(pedidos.map((p) => p.contactPhone)).catch(() => new Map());
  const { idsForaDaZona } = await import("./fora-da-zona-na-base");
  const foraDaZona = await idsForaDaZona(pedidos.map((p) => p.id)).catch(() => new Set<number>());
  const linhas: LinhaDoEnsaioD201[] = [];
  const porNumeroEDia = new Map<string, number>();
  let duplicados = 0;
  let foraDaJanela = 0;
  const hoje = diaEmLisboa(agora);
  for (const p of pedidos) {
    const tel = noveDigitos(p.contactPhone);
    if (foraDaZona.has(p.id)) {
      linhas.push({ pedidoId: p.id, agenda: [], estado: "fora", porque: "fora da zona (d128): fica com a equipa" });
      continue;
    }
    if (!tel) {
      linhas.push({ pedidoId: p.id, agenda: [], estado: "fora", porque: "sem telemóvel" });
      continue;
    }
    const tem = await oQueOClienteTem(p, { tres: true }).catch(() => null);
    if (!tem) continue;
    const antes = ciclos.get(p.id);
    const mesma = antes && Math.abs(antes.versao.getTime() - p.propostaEnviadaEm.getTime()) <= 1000;
    const reaberto = mesma && antes!.fechadoEm != null;
    const c: LinhaDoCiclo =
      mesma && !reaberto
        ? { ...antes! }
        : {
            pedidoId: p.id,
            versao: p.propostaEnviadaEm,
            desde: reaberto ? agora : p.propostaEnviadaEm,
            reaberto: Boolean(reaberto),
            lembrete1Em: null,
            lembrete2Em: null,
            ultimoAvisoEm: null,
            fechadoEm: null,
            paradoEm: null,
            retomadoEm: null,
            porEnviar: null,
            negociacaoId: null,
          };
    const resp = respostas.get(tel);
    let estado: LinhaDoEnsaioD201["estado"] = "segue";
    let porque: string | null = null;
    if (
      podeRetomar(c, {
        ultimaDoClienteEm: resp?.ultimaMensagemEm,
        ultimaNossaEm: await ultimaNossaMensagem(pool, p.contactPhone),
        seguimentoACorrer: c.paradoEm ? await seguimentoACorrer(pool, p.id) : true,
      })
    ) {
      c.paradoEm = null;
      c.retomadoEm = await ultimaNossaMensagem(pool, p.contactPhone);
      estado = "retomaria";
    }
    if (!c.paradoEm && clienteRespondeuNoCiclo(inicioDaEscuta(c), resp?.ultimaMensagemEm)) {
      c.paradoEm = resp?.ultimaMensagemEm ?? agora;
      c.paradoPorque = "o cliente respondeu";
    }
    if (c.fechadoEm) {
      linhas.push({ pedidoId: p.id, agenda: [], estado: "fechado", porque: "o ciclo já fechou" });
      continue;
    }
    if (c.paradoEm) {
      const seg = await seguimentoACorrer(pool, p.id);
      porque = seg
        ? "o seguimento do cliente (d83/d90) está a correr: é ele que fala"
        : `parado: ${c.paradoPorque ?? "o cliente respondeu"} — fica com a equipa até lhe respondermos`;
      linhas.push({ pedidoId: p.id, agenda: [], estado: "parado", porque });
      continue;
    }
    // d234c: com a conversa com uma pessoa a sério, nenhum lembrete sai — a agenda não mostra datas.
    if (await conversaEntregue(p.contactPhone)) {
      linhas.push({ pedidoId: p.id, agenda: [], estado: "parado", porque: PARADO_COM_UMA_PESSOA });
      continue;
    }
    const agenda = agendaDoCiclo(c, agora);
    for (const a of agenda) {
      const [y, m, d] = a.dia.split("-").map(Number);
      if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0 || a.dia < hoje) foraDaJanela += 1;
      if (a.passo !== "fechar") {
        const k = `${tel}|${a.dia}`;
        porNumeroEDia.set(k, (porNumeroEDia.get(k) ?? 0) + 1);
      }
      const jaSaiu =
        (a.passo === "lembrete1" && c.lembrete1Em) || (a.passo === "lembrete2" && c.lembrete2Em) || (a.passo === "ultimo_aviso" && c.ultimoAvisoEm);
      if (jaSaiu) duplicados += 1;
    }
    linhas.push({ pedidoId: p.id, agenda, estado, porque });
  }
  const mesmoNumeroNoMesmoDia = [...porNumeroEDia.values()].reduce((s2, n) => s2 + Math.max(0, n - 1), 0);
  return { regra: await regraDosTresSeguidos(), linhas, foraDaJanela, duplicados, mesmoNumeroNoMesmoDia };
}
