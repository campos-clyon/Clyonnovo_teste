/**
 * A VITÓRIA TRATA DO DIA DOS CONTRATADOS, NA BASE E NOS CANAIS — d180
 * (01-12-2026). As regras e os textos estão em `dia-dos-contratados-da-vitoria.ts`.
 *
 *  - `vitoriaDiaDosContratados`: uma linha por negociação e por situação (o
 *    «sem dia», ou cada dia passado), com a data de cada passo. A reserva de
 *    cada passo é um UPDATE «… IS NULL»: o mesmo passo nunca sai duas vezes;
 *  - `correrODiaDosContratados` (a passagem do assistente, de 10 em 10 min;
 *    com `ensaio`, só diz o que faria — é o que a Mesa mostra com o
 *    interruptor desligado);
 *  - `responderAoDiaDosContratados` (a conversa: a resposta do cliente a uma
 *    mensagem desta rotina);
 *  - `gravarODiaPelaVitoria`: o mesmo caminho da equipa na Agenda (a
 *    `dataCombinada`, o histórico, o registo que o parceiro vê, a volta do
 *    aviso de data — o parceiro é avisado pelo WhatsApp dos avisos — e o push
 *    da app Pro); o cliente fica a saber pela confirmação dela;
 *  - a Mesa: `vitoriaNosContratadosParaAMesa` e `accaoDaEquipa` («Mandar já»,
 *    «Parar», «Retomar»).
 *
 * O INTERRUPTOR é a capacidade «dia_dos_contratados» do assistente
 * (Configs › Assistente), que nasce DESLIGADA. Desligada, nada sai e nada se
 * grava: a Mesa mostra o ensaio («a Vitória faria …»).
 */

import type { Pool } from "mysql2/promise";
import {
  appendOrderHistory,
  assistentePode,
  ensureNegociacoesTable,
  ensureSimulatorOrdersTable,
  getPool,
  registarMudancaDeData,
  registarSemFalhar,
} from "./db";
import { diaEmLisboa, instanteDaBase } from "./hora-de-lisboa";
import { eDeTeste } from "./lembrete-do-que-falta";
import { telemovelDoClienteNaBase } from "./telemovel-do-cliente-na-base";
import { nomeDeTeste } from "./aviso-aos-profissionais";
import { contratadoEm, oQueFaltaMarcar } from "./trabalho-sem-dia";
import {
  aindaContaComoResposta,
  chaveDaSituacao,
  diaNaConversa,
  linhaNaMesa,
  oQueFazerNaPassagem,
  pedeAHora,
  pedidoDaMensagemDoDia,
  quandoPorExtenso,
  respostaDoCliente,
  situacaoDoContratado,
  textoAoParceiroDoCorreuBem,
  textoDaConfirmacao,
  textoDaConfirmacaoDaConversa,
  textoDaHora,
  textoDoCorreuBem,
  textoDoDiaPassado,
  textoDoDiaQueJaPassou,
  textoDoEsclarecimento,
  textoDoPedidoDoDia,
  textoSemProblema,
  type ContratadoParaAVitoria,
  type EstadoDaVitoria,
  type MensagemDaConversa,
  type QuemNoTexto,
  type Situacao,
} from "./dia-dos-contratados-da-vitoria";

/** A capacidade do assistente que liga isto (Configs › Assistente). */
export const CAPACIDADE_DO_DIA_DOS_CONTRATADOS = "dia_dos_contratados";
/** Mensagens por passagem (de 10 em 10 min) — muitas de seguida fazem a Meta desconfiar do número. */
export const MENSAGENS_POR_PASSAGEM = 6;
/** A frase curta de quando a conversa passa à equipa (a mesma da d73). */
export const PASSEI_A_EQUIPA = "Obrigada, já passei à equipa, que lhe responde em breve.";

export const SQL_DA_TABELA_DO_DIA_DOS_CONTRATADOS = `CREATE TABLE IF NOT EXISTS vitoriaDiaDosContratados (
    negociacaoId   INT NOT NULL,
    chave          VARCHAR(40) NOT NULL,
    pedidoId       INT NOT NULL,
    telefone       VARCHAR(32) NULL DEFAULT NULL,
    tentativa1Em   DATETIME NULL DEFAULT NULL,
    tentativa2Em   DATETIME NULL DEFAULT NULL,
    tentativa3Em   DATETIME NULL DEFAULT NULL,
    passadoEm      DATETIME NULL DEFAULT NULL,
    confirmacaoEm  DATETIME NULL DEFAULT NULL,
    equipaEm       DATETIME NULL DEFAULT NULL,
    diaGravadoEm   DATETIME NULL DEFAULT NULL,
    diaGravado     DATETIME NULL DEFAULT NULL,
    diaPendente    VARCHAR(10) NULL DEFAULT NULL,
    esclarecidoEm  DATETIME NULL DEFAULT NULL,
    respondidoEm   DATETIME NULL DEFAULT NULL,
    paradoEm       DATETIME NULL DEFAULT NULL,
    paradoPor      VARCHAR(120) NULL DEFAULT NULL,
    mandarJaEm     DATETIME NULL DEFAULT NULL,
    criadoEm       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (negociacaoId, chave),
    KEY idxPedido (pedidoId),
    KEY idxTelefone (telefone)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let pronta = false;

async function base(): Promise<Pool> {
  const p = await getPool();
  if (!p) throw new Error("[dia-dos-contratados] base de dados indisponível");
  if (!pronta) {
    await ensureNegociacoesTable();
    await ensureSimulatorOrdersTable();
    await p.execute(SQL_DA_TABELA_DO_DIA_DOS_CONTRATADOS);
    pronta = true;
  }
  return p;
}

/** O interruptor. Na dúvida (a base a falhar), desligado. */
export async function diaDosContratadosLigado(): Promise<boolean> {
  return assistentePode(CAPACIDADE_DO_DIA_DOS_CONTRATADOS).catch(() => false);
}

/* ── Os contratados ─────────────────────────────────────────────────────── */

export type ContratadoNaBase = ContratadoParaAVitoria & {
  providerId: number;
  parceiro: string;
  emailParceiro: string | null;
  telefoneParceiro: string | null;
  querWhatsApp: boolean;
  servico: string | null;
  cliente: string | null;
  /** O telemóvel português do cliente («3519XXXXXXXX»), ou null. */
  telemovel: string | null;
  deTeste: boolean;
  variosDias: boolean;
};

function emailsDeTesteDoAmbiente(): Set<string> {
  return new Set(
    (process.env.EUPAGO_EMAILS_DE_TESTE ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes("@")),
  );
}

/** Os contratados por fazer, de pedidos vivos (os mesmos da d138). */
async function contratadosPorFazer(pool: Pool, soOPedido?: number): Promise<ContratadoNaBase[]> {
  const [rows] = (await pool.execute(
    `SELECT n.id AS negociacaoId, n.pedidoId, n.providerId, n.dataCombinada, n.contratadaEm, n.atribuidaEm, n.createdAt AS criadaEm,
            p.name AS parceiro, p.phone AS telefoneParceiro, p.email AS emailParceiro, p.whatsappAvisos, COALESCE(p.contaDeTeste, 0) AS contaDeTeste,
            o.serviceType, o.contactName, o.contactEmail, o.contactPhone, o.diasDoTrabalhoJson
       FROM negociacoes n
       JOIN providers p ON p.id = n.providerId
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.estado = 'acordada'
        AND n.execucaoEnviadaEm IS NULL AND n.confirmadoEm IS NULL AND n.pagoEm IS NULL AND n.feitoEm IS NULL
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'concluido', 'arquivado', 'rejeitado'))
        AND o.anonimizadoEm IS NULL
        ${soOPedido ? "AND n.pedidoId = ?" : ""}
      ORDER BY n.id ASC
      LIMIT 300`,
    soOPedido ? [soOPedido] : [],
  )) as [Array<Record<string, unknown>>, unknown];
  const teste = emailsDeTesteDoAmbiente();
  return Promise.all(rows.map(async (r) => {
    let variosDias = false;
    try {
      const v = JSON.parse(String(r.diasDoTrabalhoJson ?? "null"));
      variosDias = Array.isArray(v) && v.length > 1;
    } catch {
      variosDias = false;
    }
    return {
      negociacaoId: Number(r.negociacaoId),
      pedidoId: Number(r.pedidoId),
      providerId: Number(r.providerId),
      parceiro: String(r.parceiro ?? "").trim(),
      emailParceiro: (r.emailParceiro as string | null) ?? null,
      telefoneParceiro: (r.telefoneParceiro as string | null) ?? null,
      querWhatsApp: Number(r.whatsappAvisos ?? 0) === 1,
      servico: (r.serviceType as string | null) ?? null,
      cliente: (r.contactName as string | null) ?? null,
      // d219b: o estrangeiro também, quando é o número da conversa.
      telemovel: await telemovelDoClienteNaBase(r.contactPhone as string | null),
      deTeste:
        Number(r.contaDeTeste ?? 0) === 1 ||
        nomeDeTeste(r.parceiro as string | null) ||
        eDeTeste(r.contactName as string | null, r.contactEmail as string | null, teste),
      variosDias,
      dataCombinada: (r.dataCombinada as Date | string | null) ?? null,
      contratadaEm: (r.contratadaEm as Date | string | null) ?? null,
      atribuidaEm: (r.atribuidaEm as Date | string | null) ?? null,
      criadaEm: (r.criadaEm as Date | string | null) ?? null,
      feito: false,
    };
  }));
}

/**
 * d235: os contratados por fazer destes pedidos — para o dia que o cliente
 * marca pelo WhatsApp (`o-dia-que-o-cliente-marca.ts`), gravado depois por
 * `gravarODiaPelaVitoria`, como o da equipa na Agenda.
 */
export async function contratadosDosPedidos(pedidos: readonly number[]): Promise<ContratadoNaBase[]> {
  const ids = [...new Set(pedidos)].filter((n) => Number.isInteger(n) && n > 0);
  if (ids.length === 0) return [];
  const pool = await base();
  return (await Promise.all(ids.map((id) => contratadosPorFazer(pool, id)))).flat();
}

type LinhaDoEstado = EstadoDaVitoria & {
  confirmacaoEm?: Date | null;
  diaGravado?: Date | null;
  diaPendente?: string | null;
  esclarecidoEm?: Date | null;
};

async function estados(pool: Pool, ids: number[]): Promise<Map<string, LinhaDoEstado>> {
  const m = new Map<string, LinhaDoEstado>();
  const unicos = [...new Set(ids)].filter((n) => Number.isInteger(n) && n > 0);
  if (unicos.length === 0) return m;
  const [rows] = (await pool.execute(
    `SELECT * FROM vitoriaDiaDosContratados WHERE negociacaoId IN (${unicos.map(() => "?").join(",")})`,
    unicos,
  )) as [Array<Record<string, unknown>>, unknown];
  for (const r of rows) {
    const d = (k: string) => (r[k] as Date | null) ?? null;
    m.set(`${Number(r.negociacaoId)}|${String(r.chave)}`, {
      tentativa1Em: d("tentativa1Em"),
      tentativa2Em: d("tentativa2Em"),
      tentativa3Em: d("tentativa3Em"),
      passadoEm: d("passadoEm"),
      confirmacaoEm: d("confirmacaoEm"),
      equipaEm: d("equipaEm"),
      diaGravadoEm: d("diaGravadoEm"),
      diaGravado: d("diaGravado"),
      diaPendente: (r.diaPendente as string | null) ?? null,
      esclarecidoEm: d("esclarecidoEm"),
      respondidoEm: d("respondidoEm"),
      paradoEm: d("paradoEm"),
      mandarJaEm: d("mandarJaEm"),
    });
  }
  return m;
}

/** O pedido ao parceiro de que a Vitória pergunte ao cliente (d138: o parceiro não o consegue contactar). */
async function pedidosPeloParceiro(pool: Pool, ids: number[]): Promise<Set<number>> {
  const s = new Set<number>();
  const unicos = [...new Set(ids)].filter((n) => Number.isInteger(n) && n > 0);
  if (unicos.length === 0) return s;
  try {
    const [rows] = (await pool.execute(
      `SELECT negociacaoId FROM trabalhosSemDia WHERE clientePedidoEm IS NOT NULL AND negociacaoId IN (${unicos.map(() => "?").join(",")})`,
      unicos,
    )) as [Array<Record<string, unknown>>, unknown];
    for (const r of rows) s.add(Number(r.negociacaoId));
  } catch {
    /* sem a tabela da d138, ninguém pediu */
  }
  return s;
}

const COLUNAS = new Set([
  "tentativa1Em",
  "tentativa2Em",
  "tentativa3Em",
  "passadoEm",
  "confirmacaoEm",
  "equipaEm",
  "diaGravadoEm",
  "esclarecidoEm",
  "respondidoEm",
  "mandarJaEm",
  "paradoEm",
]);

async function garantirALinha(pool: Pool, t: { negociacaoId: number; pedidoId: number }, chave: string, telefone: string | null): Promise<void> {
  await pool.execute("INSERT IGNORE INTO vitoriaDiaDosContratados (negociacaoId, chave, pedidoId, telefone) VALUES (?, ?, ?, ?)", [
    t.negociacaoId,
    chave,
    t.pedidoId,
    telefone,
  ]);
}

/** Reserva um passo (uma vez só): true = este é o primeiro. */
async function reservar(pool: Pool, t: ContratadoNaBase, chave: string, coluna: string): Promise<boolean> {
  if (!COLUNAS.has(coluna)) throw new Error(`coluna desconhecida: ${coluna}`);
  await garantirALinha(pool, t, chave, t.telemovel);
  const [u] = (await pool.execute(
    `UPDATE vitoriaDiaDosContratados SET ${coluna} = UTC_TIMESTAMP(), mandarJaEm = NULL WHERE negociacaoId = ? AND chave = ? AND ${coluna} IS NULL`,
    [t.negociacaoId, chave],
  )) as [{ affectedRows?: number }, unknown];
  return Number(u.affectedRows ?? 0) === 1;
}

/** Desfaz a reserva de um passo que não chegou a sair (para a passagem seguinte o tentar). */
async function desfazer(pool: Pool, t: ContratadoNaBase, chave: string, coluna: string): Promise<void> {
  if (!COLUNAS.has(coluna)) return;
  await pool.execute(`UPDATE vitoriaDiaDosContratados SET ${coluna} = NULL WHERE negociacaoId = ? AND chave = ?`, [t.negociacaoId, chave]);
}

async function marcar(pool: Pool, negociacaoId: number, chave: string, campos: Record<string, unknown>): Promise<void> {
  const nomes = Object.keys(campos).filter((k) => COLUNAS.has(k) || k === "diaPendente" || k === "diaGravado" || k === "paradoPor");
  if (nomes.length === 0) return;
  await pool.execute(
    `UPDATE vitoriaDiaDosContratados SET ${nomes.map((n) => `${n} = ?`).join(", ")} WHERE negociacaoId = ? AND chave = ?`,
    [...nomes.map((n) => (campos[n] ?? null) as string | number | Date | null), negociacaoId, chave],
  );
}

/* ── A conversa ─────────────────────────────────────────────────────────── */

/** O fio do número, com as datas (as mensagens do mesmo número, de todos os pedidos). */
async function conversaDe(pool: Pool, telefone: string): Promise<MensagemDaConversa[]> {
  const d = telefone.replace(/\D/g, "");
  if (d.length < 9) return [];
  try {
    const [rows] = (await pool.execute(
      `SELECT direccao, texto, criadoEm FROM whatsappMensagens WHERE RIGHT(telefone, 9) = RIGHT(?, 9) ORDER BY id DESC LIMIT 200`,
      [d],
    )) as [Array<Record<string, unknown>>, unknown];
    return rows
      .map((r) => ({ direccao: String(r.direccao), texto: String(r.texto ?? ""), em: instanteDaBase(r.criadoEm as Date | string | null) }))
      .filter((m): m is MensagemDaConversa => m.em != null)
      .reverse();
  } catch {
    return [];
  }
}

/** A última mudança do dia deste trabalho (a volta do aviso de data), ou null. */
async function ultimaMudancaDoDia(pool: Pool, negociacaoId: number): Promise<Date | null> {
  try {
    const [rows] = (await pool.execute("SELECT mudadaEm FROM avisosDeDataAoCliente WHERE negociacaoId = ? LIMIT 1", [negociacaoId])) as [
      Array<Record<string, unknown>>,
      unknown,
    ];
    return instanteDaBase((rows[0]?.mudadaEm as Date | string | null) ?? null);
  } catch {
    return null;
  }
}

/* ── Gravar o dia: o mesmo caminho da equipa na Agenda ──────────────────── */

export type ResultadoDaGravacao = "gravado" | "conflito" | "falhou";

const fmt = (d: Date | null) =>
  d
    ? new Intl.DateTimeFormat("pt-PT", {
        timeZone: "Europe/Lisbon",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(d)
    : "sem data";

const ddmm = (d: Date) => {
  const [, m, dia] = diaEmLisboa(d).split("-");
  return `${dia}/${m}`;
};

/**
 * GRAVA O DIA QUE O CLIENTE DISSE. Só passa se o dia do trabalho ainda for o
 * que estava quando ela leu (`antes`): se o parceiro (ou a equipa) marcou
 * entretanto, é «conflito» e não se toca. Depois, o que a rota da Agenda faz:
 * o histórico, o registo que o parceiro vê, a volta do aviso de data (o
 * WhatsApp ao parceiro; o do cliente não sai, porque é ela que lhe confirma) e
 * os avisos no telemóvel. Nunca lança.
 */
export async function gravarODiaPelaVitoria(
  t: ContratadoNaBase,
  em: Date,
  origem: { ditoEm: Date; porQuem?: "cliente" | "equipa" },
): Promise<ResultadoDaGravacao> {
  try {
    const pool = await base();
    const antes = instanteDaBase(t.dataCombinada ?? null);
    const [u] = (await pool.execute(
      `UPDATE negociacoes SET dataCombinada = ?
        WHERE id = ? AND pedidoId = ? AND estado = 'acordada'
          AND execucaoEnviadaEm IS NULL AND confirmadoEm IS NULL AND pagoEm IS NULL AND feitoEm IS NULL
          AND ${antes ? "dataCombinada = ?" : "dataCombinada IS NULL"}`,
      antes ? [em, t.negociacaoId, t.pedidoId, antes] : [em, t.negociacaoId, t.pedidoId],
    )) as [{ affectedRows?: number }, unknown];
    if (Number(u.affectedRows ?? 0) !== 1) {
      // O MySQL conta as linhas MUDADAS: relê antes de dizer que é conflito (d27).
      const [r] = (await pool.execute("SELECT dataCombinada FROM negociacoes WHERE id = ? LIMIT 1", [t.negociacaoId])) as [
        Array<{ dataCombinada: Date | null }>,
        unknown,
      ];
      const agoraNaBase = instanteDaBase(r[0]?.dataCombinada ?? null);
      if (!agoraNaBase || Math.floor(agoraNaBase.getTime() / 60_000) !== Math.floor(em.getTime() / 60_000)) return "conflito";
    }
    const resumo =
      `Dia marcado pela Vitória a partir da mensagem ${origem.porQuem === "equipa" ? "da equipa ao cliente" : "do cliente"} de ${ddmm(origem.ditoEm)}:${t.parceiro || "o parceiro"} fica com o trabalho para ${fmt(em)}` +
      (antes ? ` (estava ${fmt(antes)})` : "") +
      ".";
    await appendOrderHistory(t.pedidoId, { type: "agenda", by: null, message: resumo }).catch(() => {});
    await registarSemFalhar({
      acontecimento: "agenda_marcada",
      pedidoId: t.pedidoId,
      negociacaoId: t.negociacaoId,
      providerId: t.providerId,
      providerNome: t.parceiro,
      autorTipo: "assistente",
      autorNome: "Vitória",
      valor: null,
      resumo,
      visivelProfissional: true,
    });
    // A volta do aviso de data: o parceiro é avisado (WhatsApp dos avisos); o cliente já sabe — é ela que lhe confirma.
    await registarMudancaDeData({ negociacaoId: t.negociacaoId, pedidoId: t.pedidoId, antes, porQuem: "clyon", antesJaLido: true });
    await pool
      .execute("UPDATE avisosDeDataAoCliente SET conhecida = ? WHERE negociacaoId = ? AND fechadoEm IS NULL", [em, t.negociacaoId])
      .catch(() => {});
    try {
      const { avisarProfissionalDoDiaPorPush } = await import("./avisar-por-push");
      await avisarProfissionalDoDiaPorPush({ email: t.emailParceiro, pedidoId: t.pedidoId, negociacaoId: t.negociacaoId, diaTexto: fmt(em) });
    } catch (e) {
      console.error("[dia-dos-contratados] push ao parceiro:", e instanceof Error ? e.message : e);
    }
    try {
      const { avisarOClienteDoPedido } = await import("./avisos-ao-cliente");
      await avisarOClienteDoPedido(t.pedidoId, "dia_pela_clyon", { dia: em, negociacaoId: t.negociacaoId });
    } catch {
      /* a app do cliente é um extra */
    }
    return "gravado";
  } catch (e) {
    console.error("[dia-dos-contratados] o dia não ficou gravado:", e instanceof Error ? e.message : e);
    return "falhou";
  }
}

/* ── A passagem, com o mundo de fora fingível ───────────────────────────── */

export type DependenciasDoDia = {
  agora: Date;
  ensaio: boolean;
  contratados: () => Promise<ContratadoNaBase[]>;
  estados: (ids: number[]) => Promise<Map<string, LinhaDoEstado>>;
  pedidosPeloParceiro: (ids: number[]) => Promise<Set<number>>;
  /** Porque é que a Vitória não pode escrever a este número agora (ou null). «retomar» = a conversa foi entregue pela d138 sem resposta de ninguém. */
  porqueNaoEscreve: (t: ContratadoNaBase) => Promise<{ porque: string } | { retomar: true } | null>;
  jaSaiuHoje: (telefone: string) => Promise<boolean>;
  conversa: (telefone: string) => Promise<MensagemDaConversa[]>;
  ultimaMudanca: (negociacaoId: number) => Promise<Date | null>;
  reservar: (t: ContratadoNaBase, chave: string, coluna: string) => Promise<boolean>;
  desfazer: (t: ContratadoNaBase, chave: string, coluna: string) => Promise<void>;
  marcar: (negociacaoId: number, chave: string, campos: Record<string, unknown>) => Promise<void>;
  gravar: (t: ContratadoNaBase, em: Date, origem: { ditoEm: Date; porQuem?: "cliente" | "equipa" }) => Promise<ResultadoDaGravacao>;
  enviar: (telefone: string, texto: string) => Promise<boolean>;
  retomar: (telefone: string) => Promise<void>;
  passarAEquipa: (telefone: string, motivo: string) => Promise<void>;
  historico: (pedidoId: number, linha: string) => Promise<void>;
};

export type LinhaDoEnsaio = {
  pedidoId: number;
  negociacaoId: number;
  situacao: Situacao;
  /** O que fez (a sério) ou faria (ensaio): «gravar …», «pedir o dia (1.ª)», «perguntar se correu bem», «passar à equipa», «não escreve: …», «espera: …». */
  oQue: string;
};

const quem = (t: ContratadoNaBase): QuemNoTexto => ({ pedidoId: t.pedidoId, servico: t.servico, parceiro: t.parceiro, cliente: t.cliente });

/**
 * UMA PASSAGEM. Para cada contratado sem dia (ou sem hora) ou com o dia
 * passado: lê a conversa antes de escrever; grava o dia que o cliente já deu
 * (e confirma), ou pede-o (1.ª, 2.ª, 3.ª), ou pergunta se correu bem, ou passa
 * à equipa. No ensaio, nada se grava nem sai: só a linha do que faria.
 */
export async function correrODia(d: DependenciasDoDia): Promise<{ linhas: LinhaDoEnsaio[] }> {
  const linhas: LinhaDoEnsaio[] = [];
  const todos = await d.contratados();
  const comSituacao = todos
    .map((t) => ({ t, s: situacaoDoContratado(t, d.agora) }))
    .filter((x): x is { t: ContratadoNaBase; s: Situacao } => x.s != null);
  if (comSituacao.length === 0) return { linhas };
  const ids = comSituacao.map((x) => x.t.negociacaoId);
  const est = await d.estados(ids);
  const peloParceiro = await d.pedidosPeloParceiro(ids);
  // Quantos contratados por fazer tem cada telefone (com dois, um dia dito na conversa pode ser do outro).
  const porTelefone = new Map<string, number>();
  for (const t of todos) if (t.telemovel) porTelefone.set(t.telemovel, (porTelefone.get(t.telemovel) ?? 0) + 1);
  const jaEscritos = new Set<string>();
  let enviadas = 0;

  for (const { t, s } of comSituacao) {
    const linha = (oQue: string) => linhas.push({ pedidoId: t.pedidoId, negociacaoId: t.negociacaoId, situacao: s, oQue });
    if (t.deTeste) {
      linha("não escreve: conta de teste");
      continue;
    }
    if (t.variosDias) {
      linha("não escreve: trabalho de vários dias (fica com a equipa)");
      continue;
    }
    if (!t.telemovel) {
      linha("não escreve: sem telemóvel português");
      continue;
    }
    const chave = chaveDaSituacao(s, t.dataCombinada);
    const e = est.get(`${t.negociacaoId}|${chave}`) ?? null;
    const accao = oQueFazerNaPassagem(t, e, d.agora, { clientePedidoPeloParceiro: peloParceiro.has(t.negociacaoId), ignorarAHora: d.ensaio });
    if (accao.tipo === "nada") {
      linha(`espera: ${accao.porque}`);
      continue;
    }
    if (accao.tipo === "equipa") {
      if (d.ensaio) {
        linha("passar à equipa (3 pedidos do dia sem resposta)");
        continue;
      }
      if (await d.reservar(t, chave, "equipaEm")) {
        await d.passarAEquipa(t.telemovel, accao.motivo).catch(() => {});
        await d.historico(t.pedidoId, `${accao.motivo}: passou à equipa.`).catch(() => {});
      }
      linha("passou à equipa (3 pedidos do dia sem resposta)");
      continue;
    }

    // Vai escrever: primeiro, pode?
    const impedimento = await d.porqueNaoEscreve(t).catch(() => ({ porque: "não consegui ler a conversa" }));
    if (impedimento && "porque" in impedimento) {
      linha(`não escreve: ${impedimento.porque}`);
      continue;
    }
    if (jaEscritos.has(t.telemovel) || (await d.jaSaiuHoje(t.telemovel).catch(() => true))) {
      linha("espera: já saiu hoje uma mensagem automática a este número");
      continue;
    }
    if (!d.ensaio && enviadas >= MENSAGENS_POR_PASSAGEM) {
      linha("espera: tecto da passagem (sai na seguinte)");
      continue;
    }

    // LER A CONVERSA ANTES DE ESCREVER: o dia que ele já deu e ninguém gravou.
    const desde = new Date(
      Math.max(
        (contratadoEm(t) ?? d.agora).getTime(),
        s === "dia_passado" ? ((await d.ultimaMudanca(t.negociacaoId).catch(() => null))?.getTime() ?? 0) : 0,
      ),
    );
    const lido = (porTelefone.get(t.telemovel) ?? 0) > 1 ? ({ tipo: "nada" } as const) : diaNaConversa(await d.conversa(t.telemovel), desde, d.agora);
    if (lido.tipo === "claro") {
      if (d.ensaio) {
        linha(`gravar ${quandoPorExtenso(lido.em)} (da mensagem ${lido.porQuem === "equipa" ? "da equipa ao cliente" : "do cliente"} de ${ddmm(lido.ditoEm)}) e confirmar`);
        continue;
      }
      if (!(await d.reservar(t, chave, "confirmacaoEm"))) {
        linha("espera: a confirmação já estava reservada");
        continue;
      }
      const r = await d.gravar(t, lido.em, { ditoEm: lido.ditoEm, porQuem: lido.porQuem });
      if (r !== "gravado") {
        await d.desfazer(t, chave, "confirmacaoEm").catch(() => {});
        linha(r === "conflito" ? "não gravou: o dia mudou entretanto" : "não gravou: falhou a base");
        continue;
      }
      await d.marcar(t.negociacaoId, chave, { diaGravadoEm: new Date(), diaGravado: lido.em }).catch(() => {});
      if ("retomar" in (impedimento ?? {})) await d.retomar(t.telemovel).catch(() => {});
      const saiu = await d.enviar(t.telemovel, textoDaConfirmacaoDaConversa(quem(t), lido.em)).catch(() => false);
      jaEscritos.add(t.telemovel);
      enviadas++;
      await d
        .historico(t.pedidoId, saiu ? "A Vitória confirmou ao cliente o dia que ele tinha dito na conversa." : "A confirmação do dia ao cliente NÃO saiu (o dia ficou gravado).")
        .catch(() => {});
      linha(`gravou ${quandoPorExtenso(lido.em)} (da mensagem de ${ddmm(lido.ditoEm)})${saiu ? " e confirmou" : " — a confirmação não saiu"}`);
      continue;
    }

    const coluna = accao.tipo === "dia_passado" ? "passadoEm" : `tentativa${accao.tipo === "pedir" ? accao.tentativa : 1}Em`;
    const falta = oQueFaltaMarcar(t.dataCombinada);
    const texto =
      accao.tipo === "dia_passado"
        ? textoDoDiaPassado(quem(t), instanteDaBase(t.dataCombinada ?? null) as Date)
        : textoDoPedidoDoDia(accao.tentativa, quem(t), falta === "hora" ? "hora" : "dia", falta === "hora" ? instanteDaBase(t.dataCombinada ?? null) : null);
    const oQue = accao.tipo === "dia_passado" ? "perguntar se correu bem (ou outro dia)" : `pedir ${falta === "hora" ? "a hora" : "o dia"} (${accao.tentativa}.ª)`;
    if (d.ensaio) {
      linha(`${oQue}${impedimento && "retomar" in impedimento ? " — retoma a conversa que a d138 passou à equipa sem resposta" : ""}`);
      continue;
    }
    if (!(await d.reservar(t, chave, coluna))) {
      linha("espera: já reservado por outra passagem");
      continue;
    }
    if (impedimento && "retomar" in impedimento) {
      await d.retomar(t.telemovel).catch(() => {});
      await d.historico(t.pedidoId, "A Vitória retomou a conversa que tinha passado à equipa por falta de dia (ninguém tinha respondido).").catch(() => {});
    }
    const saiu = await d.enviar(t.telemovel, texto).catch(() => false);
    if (!saiu) {
      await d.desfazer(t, chave, coluna).catch(() => {});
      linha(`${oQue}: não saiu`);
      continue;
    }
    jaEscritos.add(t.telemovel);
    enviadas++;
    await d
      .historico(t.pedidoId, accao.tipo === "dia_passado" ? "A Vitória perguntou ao cliente se o trabalho correu bem (o dia marcado passou sem «Está feito»)." : `A Vitória pediu ao cliente ${falta === "hora" ? "a hora" : "o dia"} (${accao.tentativa}.ª mensagem).`)
      .catch(() => {});
    linha(oQue);
  }
  return { linhas };
}

/** Porque é que a Vitória não escreve agora a este número (ou «retomar»). */
async function porqueNaoEscreve(pool: Pool, t: ContratadoNaBase): Promise<{ porque: string } | { retomar: true } | null> {
  const tel = t.telemovel as string;
  const db = await import("./db");
  const { eParaNaoContactar } = await import("./nao-contactar");
  if (await eParaNaoContactar(tel, { pool }).catch(() => true)) return { porque: "o número está em «não contactar»" };
  if (await db.numeroBloqueadoWhatsApp(tel).catch(() => true)) return { porque: "o número está bloqueado" };
  if (!(await db.whatsappLigado().catch(() => false))) return { porque: "o WhatsApp está desligado" };
  const { aEquipaFalouHaPouco } = await import("./pedido-em-curso");
  const { aEquipaNaConversa } = await import("./pedido-em-curso-na-base");
  const fio = await db.mensagensDoNumeroWhatsApp(tel, 40).catch(() => []);
  const daEquipa = await aEquipaNaConversa(tel).catch(() => ({ respondidaHaSegundos: null, devolvidaHaSegundos: null }));
  if (aEquipaFalouHaPouco(fio, daEquipa)) return { porque: "a equipa falou com o cliente há pouco" };
  if (await db.numeroInterrompidoWhatsApp(tel).catch(() => true)) {
    const entrega = await db.entregaEmVigorWhatsApp(tel).catch(() => null);
    const motivo = (await db.motivoDaEntregaWhatsApp(tel).catch(() => null)) ?? "";
    const daD138 = /^Sem (?:data|hora) h[áa] \d+ dias? — combine já — trabalho #(\d+)/.exec(motivo);
    if (entrega?.quem === "vitoria" && entrega.respostaHaSegundos == null && daD138 && Number(daD138[1]) === t.pedidoId) return { retomar: true };
    return { porque: "a conversa está com a equipa" };
  }
  return null;
}

/**
 * A PASSAGEM (de 10 em 10 minutos, na do assistente). Com o interruptor
 * desligado não faz nada (o ensaio corre pela Mesa). Nunca lança.
 */
export async function correrODiaDosContratados(agora: Date = new Date(), opcoes: { ensaio?: boolean; soOPedido?: number } = {}): Promise<{ linhas: LinhaDoEnsaio[] }> {
  try {
    const ensaio = opcoes.ensaio === true;
    if (!ensaio && !(await diaDosContratadosLigado())) return { linhas: [] };
    const pool = await base();
    const { jaSaiuHojeUmaMensagemAutomatica } = await import("./uma-mensagem-automatica-por-dia");
    const db = await import("./db");
    return await correrODia({
      agora,
      ensaio,
      contratados: () => contratadosPorFazer(pool, opcoes.soOPedido),
      estados: (ids) => estados(pool, ids),
      pedidosPeloParceiro: (ids) => pedidosPeloParceiro(pool, ids),
      porqueNaoEscreve: (t) => porqueNaoEscreve(pool, t),
      jaSaiuHoje: (tel) => jaSaiuHojeUmaMensagemAutomatica({ telefone: tel }, agora, { pool }),
      conversa: (tel) => conversaDe(pool, tel),
      ultimaMudanca: (id) => ultimaMudancaDoDia(pool, id),
      reservar: (t, chave, coluna) => reservar(pool, t, chave, coluna),
      desfazer: (t, chave, coluna) => desfazer(pool, t, chave, coluna),
      marcar: (id, chave, campos) => marcar(pool, id, chave, campos),
      gravar: gravarODiaPelaVitoria,
      enviar: async (tel, texto) => (await import("./whatsapp-cloud")).enviarAvisoWhatsApp(tel, texto, { semLinguaErrada: true }),
      retomar: (tel) => db.retomarNumeroWhatsApp(tel),
      passarAEquipa: async (tel, motivo) => {
        await db.interromperNumeroWhatsApp(tel, motivo.slice(0, 480));
      },
      historico: async (pedidoId, l) => {
        await appendOrderHistory(pedidoId, { type: "note", by: null, message: l });
      },
    });
  } catch (e) {
    console.error("[dia-dos-contratados] a passagem falhou:", e instanceof Error ? e.message : e);
    return { linhas: [] };
  }
}

/* ── A d138 pergunta: a Vitória trata deste? ─────────────────────────────── */

/**
 * OS CONTRATADOS QUE A VITÓRIA TRATA — para a d138 não passar à equipa ao 4.º
 * dia (nem perguntar ela própria ao cliente) o que a Vitória está a tratar:
 * com o interruptor ligado, telemóvel português, sem conta de teste, um só
 * dia, e sem a equipa a ter parado a Vitória (ou a conversa já ter ido à
 * equipa por ela). Na dúvida, nenhum (a d138 segue como sempre).
 */
export async function contratadosQueAVitoriaTrata(): Promise<Set<number>> {
  const s = new Set<number>();
  try {
    if (!(await diaDosContratadosLigado())) return s;
    const pool = await base();
    const todos = await contratadosPorFazer(pool);
    const est = await estados(pool, todos.map((t) => t.negociacaoId));
    for (const t of todos) {
      if (t.deTeste || t.variosDias || !t.telemovel) continue;
      const e = est.get(`${t.negociacaoId}|sem_dia`);
      if (e?.paradoEm || e?.equipaEm) continue;
      s.add(t.negociacaoId);
    }
  } catch {
    return new Set();
  }
  return s;
}

/* ── A resposta do cliente ──────────────────────────────────────────────── */

/**
 * O CLIENTE RESPONDEU A UMA MENSAGEM DESTA ROTINA? Só quando a última
 * mensagem que lhe saiu é dela (a pergunta do dia, a da hora, a do dia
 * passado…), há menos de 7 dias, e o pedido é dele e continua contratado e
 * por fazer. Devolve true se tratou (respondeu, gravou ou passou à equipa).
 * Nunca lança.
 */
export async function responderAoDiaDosContratados(telefone: string, texto: string, agora: Date = new Date()): Promise<boolean> {
  try {
    if (!texto.trim()) return false;
    if (!(await diaDosContratadosLigado())) return false;
    const db = await import("./db");
    const [ultima] = (await db.saidasDoNumeroWhatsApp(telefone, 1)).slice(-1);
    const pedidoId = pedidoDaMensagemDoDia(ultima?.texto);
    if (pedidoId == null) return false;
    const haSegundos = typeof ultima?.haSegundos === "number" ? ultima.haSegundos : null;
    if (haSegundos == null || !aindaContaComoResposta(new Date(agora.getTime() - haSegundos * 1000), agora)) return false;
    const pool = await base();
    const noves = (x: unknown) => String(x ?? "").replace(/\D/g, "").slice(-9);
    const doPedido = (await contratadosPorFazer(pool, pedidoId)).filter((t) => t.telemovel && noves(t.telemovel) === noves(telefone));
    const t = doPedido[0];
    if (!t) return false;
    const sAgora = situacaoDoContratado(t, agora);
    if (sAgora == null) {
      /*
       * O TRABALHO JÁ TEM DIA E HORA POR VIR — o parceiro (ou a equipa) marcou
       * depois da pergunta dela. O mesmo dia confirma-se; outro dia NUNCA se
       * grava por cima: vai à equipa. Um obrigado fica; o resto segue a
       * conversa de sempre.
       */
      const r0 = respostaDoCliente(texto, { pedidoId, situacao: "sem_dia" }, agora);
      if (r0.tipo === "silencio") return true;
      if (r0.tipo !== "gravar") return false;
      const marcadoJa = instanteDaBase(t.dataCombinada ?? null) as Date;
      const { enviarTextoWhatsApp } = await import("./whatsapp-cloud");
      if (Math.floor(marcadoJa.getTime() / 60_000) === Math.floor(r0.em.getTime() / 60_000)) {
        await enviarTextoWhatsApp(telefone, textoDaConfirmacao(quem(t), marcadoJa));
        return true;
      }
      const motivo = `Pedido #${pedidoId}: o cliente pede ${quandoPorExtenso(r0.em)}, mas o parceiro já marcou ${quandoPorExtenso(marcadoJa)} — confirmar com os dois`;
      await enviarTextoWhatsApp(telefone, PASSEI_A_EQUIPA).catch(() => false);
      await db.interromperNumeroWhatsApp(telefone, motivo.slice(0, 480)).catch(() => {});
      await appendOrderHistory(pedidoId, { type: "note", by: null, message: `${motivo}: a Vitória passou a conversa à equipa.` }).catch(() => {});
      return true;
    }
    const s: Situacao = sAgora;
    const chave = chaveDaSituacao(s, t.dataCombinada);
    await garantirALinha(pool, t, chave, t.telemovel);
    const e = (await estados(pool, [t.negociacaoId])).get(`${t.negociacaoId}|${chave}`) ?? null;
    if (e?.paradoEm) return false;
    const marcado = instanteDaBase(t.dataCombinada ?? null);
    const r = respostaDoCliente(
      texto,
      {
        pedidoId,
        situacao: s,
        diaPendente: pedeAHora(ultima?.texto) ? (e?.diaPendente ?? null) : null,
        diaDoTrabalho: marcado && s === "sem_hora" ? diaEmLisboa(marcado) : null,
        jaEsclareceu: e?.esclarecidoEm != null,
      },
      agora,
    );
    await marcar(pool, t.negociacaoId, chave, { respondidoEm: new Date() }).catch(() => {});
    const { enviarTextoWhatsApp } = await import("./whatsapp-cloud");
    const q = quem(t);
    const equipa = async (motivo: string) => {
      await enviarTextoWhatsApp(telefone, PASSEI_A_EQUIPA).catch(() => false);
      await db.interromperNumeroWhatsApp(telefone, motivo.slice(0, 480)).catch(() => {});
      await marcar(pool, t.negociacaoId, chave, { equipaEm: new Date() }).catch(() => {});
      await appendOrderHistory(pedidoId, { type: "note", by: null, message: `${motivo}: a Vitória passou a conversa à equipa.` }).catch(() => {});
    };
    switch (r.tipo) {
      case "silencio":
        return true;
      case "gravar": {
        const g = await gravarODiaPelaVitoria(t, r.em, { ditoEm: agora });
        if (g === "conflito") {
          await equipa(`Pedido #${pedidoId}: o cliente deu ${quandoPorExtenso(r.em)}, mas o dia do trabalho mudou entretanto — confirmar com o cliente e o parceiro`);
          return true;
        }
        if (g === "falhou") {
          await equipa(`Pedido #${pedidoId}: o cliente deu ${quandoPorExtenso(r.em)} e não ficou gravado — marcar à mão`);
          return true;
        }
        await marcar(pool, t.negociacaoId, chave, { diaGravadoEm: new Date(), diaGravado: r.em, diaPendente: null }).catch(() => {});
        await enviarTextoWhatsApp(telefone, textoDaConfirmacao(q, r.em));
        return true;
      }
      case "pedir_hora":
        await marcar(pool, t.negociacaoId, chave, { diaPendente: r.dia }).catch(() => {});
        await enviarTextoWhatsApp(telefone, textoDaHora(q, r.dia));
        return true;
      case "esclarecer":
        await marcar(pool, t.negociacaoId, chave, { esclarecidoEm: new Date() }).catch(() => {});
        await enviarTextoWhatsApp(telefone, textoDoEsclarecimento(q));
        return true;
      case "dia_ja_passou":
        await marcar(pool, t.negociacaoId, chave, { esclarecidoEm: new Date() }).catch(() => {});
        await enviarTextoWhatsApp(telefone, textoDoDiaQueJaPassou(q));
        return true;
      case "sem_problema":
        await enviarTextoWhatsApp(telefone, textoSemProblema(q));
        return true;
      case "correu_bem": {
        // A Vitória NUNCA dá o trabalho por concluído: pede ao parceiro que marque «Está feito» (d176).
        await appendOrderHistory(pedidoId, {
          type: "note",
          by: null,
          message: "O cliente disse à Vitória que o trabalho correu bem. Falta o parceiro marcar «Está feito» (foi-lhe pedido).",
        }).catch(() => {});
        const { enviarAoParceiro } = await import("./trabalho-sem-dia-na-base");
        await enviarAoParceiro(
          {
            negociacaoId: t.negociacaoId,
            pedidoId,
            providerId: t.providerId,
            parceiro: t.parceiro,
            telefoneParceiro: t.telefoneParceiro,
            emailParceiro: t.emailParceiro,
            querWhatsApp: t.querWhatsApp,
            telefoneCliente: null,
            dataCombinada: t.dataCombinada,
          },
          textoAoParceiroDoCorreuBem(pedidoId),
          `Marque «Está feito» — pedido #${pedidoId}`,
          [pedidoId],
        ).catch(() => [] as string[]);
        await enviarTextoWhatsApp(telefone, textoDoCorreuBem(q));
        return true;
      }
      case "equipa":
        await equipa(r.motivo);
        return true;
    }
  } catch (e) {
    console.error("[dia-dos-contratados] não li a resposta do cliente:", e instanceof Error ? e.message : e);
    return false;
  }
}

/* ── A Mesa ─────────────────────────────────────────────────────────────── */

export type VitoriaNoContratado = {
  pedidoId: number;
  negociacaoId: number;
  situacao: Situacao;
  /** O que já fez («Vitória pediu o dia a 02/12 · 2.ª a 04/12»), ou vazio. */
  linha: string;
  /** O que faria agora (o ensaio da passagem), ou vazio. */
  aSeguir: string;
  parado: boolean;
};

/** O ensaio lê as conversas: guarda-se 2 minutos, para a Mesa (que se recarrega muitas vezes) não encher o pool da base. */
const ENSAIO_GUARDADO_MS = 120_000;
let ensaioGuardado: { em: number; linhas: LinhaDoEnsaio[] } | null = null;

/** Para a Mesa: só números de pedido e o que a Vitória fez (nada de pessoas). */
export async function vitoriaNosContratadosParaAMesa(agora: Date = new Date()): Promise<{ ligada: boolean; trabalhos: VitoriaNoContratado[] }> {
  const pool = await base();
  const ligada = await diaDosContratadosLigado();
  if (!ensaioGuardado || agora.getTime() - ensaioGuardado.em > ENSAIO_GUARDADO_MS) {
    ensaioGuardado = { em: agora.getTime(), linhas: (await correrODiaDosContratados(agora, { ensaio: true })).linhas };
  }
  const ensaio = { linhas: ensaioGuardado.linhas };
  const todos = await contratadosPorFazer(pool);
  const est = await estados(pool, todos.map((t) => t.negociacaoId));
  const saida: VitoriaNoContratado[] = [];
  for (const t of todos) {
    const s = situacaoDoContratado(t, agora);
    if (!s) continue;
    const e = est.get(`${t.negociacaoId}|${chaveDaSituacao(s, t.dataCombinada)}`) ?? {};
    const doEnsaio = ensaio.linhas.find((l) => l.negociacaoId === t.negociacaoId);
    saida.push({
      pedidoId: t.pedidoId,
      negociacaoId: t.negociacaoId,
      situacao: s,
      linha: linhaNaMesa(e),
      aSeguir: doEnsaio?.oQue ?? "",
      parado: e.paradoEm != null,
    });
  }
  return { ligada, trabalhos: saida.sort((a, b) => b.pedidoId - a.pedidoId) };
}

/**
 * OS BOTÕES DA EQUIPA no cartão: «Mandar já» (a próxima mensagem sai na
 * passagem, sem esperar pelo prazo — mas nunca duas mensagens automáticas no
 * mesmo dia), «Parar» (a Vitória deixa este trabalho; a d138 volta a passar à
 * equipa ao 4.º dia) e «Retomar». Quem carregou fica no histórico.
 */
export async function accaoDaEquipa(pedidoId: number, accao: "mandar" | "parar" | "retomar", porQuem: string): Promise<{ ok: boolean; texto: string }> {
  const pool = await base();
  const agora = new Date();
  const lista = (await contratadosPorFazer(pool, pedidoId)).filter((t) => situacaoDoContratado(t, agora) != null);
  if (lista.length === 0) return { ok: false, texto: `O pedido #${pedidoId} não tem um contratado sem dia nem com o dia passado.` };
  for (const t of lista) {
    const chave = chaveDaSituacao(situacaoDoContratado(t, agora) as Situacao, t.dataCombinada);
    await garantirALinha(pool, t, chave, t.telemovel);
    if (accao === "parar") await marcar(pool, t.negociacaoId, chave, { paradoEm: new Date(), paradoPor: porQuem.slice(0, 120) });
    else if (accao === "retomar") await marcar(pool, t.negociacaoId, chave, { paradoEm: null, paradoPor: null });
    else await marcar(pool, t.negociacaoId, chave, { mandarJaEm: new Date(), paradoEm: null, paradoPor: null });
  }
  const frase =
    accao === "parar"
      ? `${porQuem} parou a Vitória neste trabalho (o dia fica com a equipa).`
      : accao === "retomar"
        ? `${porQuem} devolveu este trabalho à Vitória.`
        : `${porQuem} pediu à Vitória que mande já a mensagem do dia.`;
  await appendOrderHistory(pedidoId, { type: "note", by: null, message: frase }).catch(() => {});
  ensaioGuardado = null;
  if (accao !== "mandar") return { ok: true, texto: accao === "parar" ? "A Vitória parou neste trabalho." : "A Vitória volta a tratar deste trabalho." };
  if (!(await diaDosContratadosLigado())) return { ok: true, texto: "Fica pedido — mas a rotina está desligada em Configs › Assistente." };
  const r = await correrODiaDosContratados(agora, { soOPedido: pedidoId });
  const feito = r.linhas.map((l) => l.oQue).join("; ");
  return { ok: true, texto: feito ? `Vitória: ${feito}.` : "Fica pedido: sai na próxima passagem." };
}

/** Para o registo: a linha do que fez, por pedido. */
export function resumoDasLinhas(linhas: readonly LinhaDoEnsaio[]): string[] {
  return linhas.map((l) => `#${l.pedidoId} ${l.oQue}`);
}
