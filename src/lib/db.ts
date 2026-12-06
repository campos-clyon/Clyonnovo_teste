import { semValorParaOInicio, type PedidoPorEnviar, type SemValorNoInicio } from "./pedido-sem-valor";
import { digitosDoTermo } from "./procurar-pedido";
import { textoDoMotivo, type ChaveDoMotivo, type LinhaDosMotivos } from "./motivo-do-fecho";
import { SQL_DO_VERIFICADO } from "@/lib/parceiro-verificado";
import type { TarifaDasMudancas } from "@/lib/conta-da-mudanca";
import { MAXIMO_DE_FOTOGRAFIAS_DA_CARRINHA } from "@/lib/fotografias-da-carrinha";
import { drizzle } from "drizzle-orm/mysql2";
import { ORIGEM_DO_CONTACTO_A_MEIO } from "@/lib/contacto-a-meio";
import { guiaMudouDeFacto } from "@/lib/guia-mudou";
import mysql from "mysql2/promise";
import { createHash as createHashDoNode } from "node:crypto";
import type { ExecuteValues } from "mysql2";
import type { AppDoAparelho } from "@/lib/push-nativo";
import { inicioDoSegundo } from "@/lib/inicio-do-segundo";
import { normalizarCategorias } from "@/lib/service-categories";
import { migrarCategoriasParaGrupos } from "@/lib/categorias-em-grupos";
import { acertarRaiosForaDosLimites } from "@/lib/raio-entre-limites";
import { limparZonasAntigas } from "@/lib/zonas-limpas";
import { SQL_DAS_FATURAS_POR_EMITIR } from "@/lib/faturas-por-emitir";
import { horasPrevistasDaLinha } from "@/lib/horas-do-trabalho";
import { inicioDoDiaEmLisboa, segundaDaSemanaEmLisboa } from "./hora-de-lisboa";
import { HORAS_DO_RASCUNHO } from "./conversa-parada-a-meio";
import { CHEGADA_CONFIRMADA_OBRIGATORIA } from "@/lib/viagem-ate-ao-cliente";
import { eq, desc, inArray } from "drizzle-orm";
import { users, colaboradores, simulatorSettings, galleryMedia, trabalhosRealizados } from "../../drizzle/schema";
import { descricaoSemContactos } from "./filtro-de-contactos";
import type { InsertUser, InsertSimulatorOrder, SimulatorOrder, TrabalhoRealizadoData } from "../../drizzle/schema";
import { foiJuntadoPelaApp } from "./juntado-pela-app";
export type { TrabalhoRealizadoData };
import { defaultsPorGravar } from "@/lib/simulator-settings";
import { carteiraDe, porCobrarDe, recebidoEmMaoDe } from "@/lib/carteira";
import {
  lerForma,
  taxasParaAForma,
  acrescimoDaForma,
  type FormaDePagamento,
} from "@/lib/forma-de-pagamento";
import { oQueReabrir } from "@/lib/cancelamento";
import {
  aindaPorFazerSql,
  estadoParaOProfissionalSql,
  ESTADOS_DE_PEDIDO_FECHADO,
  ESTADOS_DE_PEDIDO_FECHADO_SQL,
  ESTADOS_QUE_TIRAM_DOS_PROS_SQL,
  pedidoArrumado,
} from "@/lib/pedido-arrumado";
import { porQueNaoSeApaga } from "@/lib/fim-do-pedido";
import { IVA_INCLUIDO_DESDE, modeloDeHoje } from "@/lib/iva-incluido";
import { lerBase, type BaseDoPreco } from "@/lib/base-do-preco";
import { lerMudancaDeTaxa, type UltimaMudancaDeTaxa } from "@/lib/ultima-mudanca-de-taxa";
import { profissionalRespondeu } from "@/lib/profissional-respondeu";
import { ONDE_POR_APROVAR } from "@/lib/profissionais-do-painel";
import { choquesDoProfissional, type Marcacao } from "@/lib/choques-de-agenda";
import { quaisPedidosComRespostaDoProfissional, type NegociacaoParaOSelo } from "@/lib/novidades-do-backoffice";
// (30-10-2026) as fotografias deixaram de contar para o prazo e para o selo.
import { sslDaBase } from "@/lib/ssl-da-base";
import {
  ESTADO_DE_VOLTA_DO_PRECISA_INFO_SQL,
  SAIU_DO_PRECISA_INFO,
  eRespostaDeParceiro,
  type PorqueSaiDoPrecisaInfo,
} from "@/lib/precisa-info-ao-avancar";
import { linguaDepoisDaMensagem, linguaValida, type Lingua } from "@/lib/lingua-do-cliente";
import {
  TAXAS_DE_ORIGEM,
  TAXA_MAXIMA,
  taxasDaNegociacao,
  type Taxas,
} from "@/lib/taxas-plataforma";
import { taxasSemFactura } from "@/lib/sem-factura";
import {
  MARCA_DO_ACERTO_D192,
  MINIMO_ANTIGO_D192,
  MINIMO_NOVO_D192,
  tarifaCongeladaComOMinimoNovo,
  type ResultadoDoAcertoD192,
} from "@/lib/acerto-d192-minimo-de-horas";
import { purgaArmada } from "@/lib/retencao";
import {
  FEITO_EM_APAGADO,
  FEITO_EM_AO_CONFIRMAR,
  FEITO_EM_AO_DAR_POR_FEITO,
  FEITO_EM_COM_AS_HORAS,
} from "@/lib/feito-em";
import {
  DIAS_DO_TELEMOVEL_HOJE,
  DIAS_DO_TELEMOVEL_NAS_REGRAS_NOVAS,
  primeiroNome,
} from "@/lib/regras-novas-da-retencao";

let dbInstance: ReturnType<typeof drizzle<typeof import('../../drizzle/schema')>> | null = null;
let poolInstance: mysql.Pool | null = null;

/**
 * A BASE ESTÁ EM UTC, E O SITE PASSA A LÊ-LA ASSIM — 01-10-2026.
 *
 * *«Deve estar sempre no horário de Lisboa… tudo deve ser num único
 * horário.»*
 *
 * O MySQL do Railway corre em UTC: `NOW()`, `CURRENT_TIMESTAMP` e
 * `toMySQLDateTime` escrevem a hora de Greenwich. A ligação não dizia fuso
 * nenhum, e o mysql2 usava o do processo — Lisboa (`instrumentation.ts`). Lia
 * cada hora da base como se fosse de Lisboa, e no Verão tudo o que o servidor
 * gravava sozinho (feito, confirmado, pago, mensagens) aparecia uma hora antes.
 * Foi o que fez o alarme «a ponte não vem há 1 h» a 29-09-2026.
 *
 * Com `"Z"`, o mysql2 lê e escreve em UTC, como o resto da base. As marcações
 * que ele gravava a partir de um `Date` (`dataCombinada`, `dataAgendada`)
 * estavam em hora de Lisboa; convertem-se uma vez, no arranque — ver
 * `fuso-da-base.ts`.
 */
export const FUSO_DA_BASE = "Z";

/** Converte uma Date para string no formato MySQL DATETIME: 'YYYY-MM-DD HH:mm:ss' */
export function toMySQLDateTime(date: Date = new Date()): string {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

/*
 * «TOO MANY CONNECTIONS», OUTRA VEZ — 16-11-2026 (urgência, depois da d44).
 *
 * A base tinha 144 de 151 ligações ocupadas e só 2 a trabalhar: o resto eram
 * ligações paradas. O pool tinha `maxIdle` igual ao `connectionLimit` (o valor
 * por omissão do mysql2), e assim o mysql2 NUNCA fecha uma ligação parada — o
 * vigia das paradas só arranca quando `maxIdle < connectionLimit`. Cada
 * instância da Vercel ficava com até 5 ligações abertas, e uma instância
 * congelada não as devolve: o MySQL só as larga ao fim do `wait_timeout`
 * (8 horas, por omissão). Trinta instâncias chegavam para encher a base.
 *
 * Agora:
 * - no máximo 3 ligações por instância, e só 1 parada, fechada ao fim de 10 s;
 * - cada ligação diz à base que a pode fechar ao fim de 120 s parada
 *   (`wait_timeout` da sessão) — é o que solta as das instâncias congeladas,
 *   que já não correm o vigia; 120 s > 10 s, por isso uma instância viva
 *   fecha sempre as suas primeiro;
 * - um só pool por processo, guardado em `globalThis` (também no `next dev`,
 *   onde o recarregar dos módulos criava pools novos sem fechar os velhos).
 */
export const LIGACOES_POR_INSTANCIA = 3;
export const LIGACOES_PARADAS_POR_INSTANCIA = 1;
export const PARADA_FECHA_AO_FIM_DE_MS = 10_000;
export const A_BASE_FECHA_PARADAS_AO_FIM_DE_S = 120;

/*
 * A BASE COMPRIME O QUE MANDA — d133 (26-11-2026).
 *
 * O MySQL do Railway mandava para fora ~4,8 GB por dia, e o Railway cobra
 * cada GB que sai. Quase tudo é texto: listas da Mesa, das conversas, dos
 * pagamentos, JSON das propostas. Com o protocolo comprimido (zlib, o
 * `compress` do mysql2) a base comprime cada pacote antes de o mandar; texto e
 * JSON encolhem várias vezes. Ensaiado com SSL e o fuso "Z" num MySQL 9: os
 * mesmos resultados, linha a linha.
 */
export const BASE_COMPRIMIDA = true;

const doProcesso = globalThis as typeof globalThis & {
  __poolDaClyon?: mysql.Pool;
};

export async function getPool() {
  if (!process.env.DATABASE_URL) {
    console.warn("[Database] DATABASE_URL not set");
    return null;
  }
  if (!poolInstance && doProcesso.__poolDaClyon) poolInstance = doProcesso.__poolDaClyon;
  if (!poolInstance) {
    poolInstance = mysql.createPool({
      uri: process.env.DATABASE_URL,
      waitForConnections: true,
      connectionLimit: LIGACOES_POR_INSTANCIA,
      maxIdle: LIGACOES_PARADAS_POR_INSTANCIA,
      idleTimeout: PARADA_FECHA_AO_FIM_DE_MS,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      connectTimeout: 20000,
      // SSL necessário para Railway — sem isto o pool falha silenciosamente.
      // Desde 01-10-2026 (decisão do dono) verifica o certificado se houver
      // MYSQL_CA_CERT; sem ela, fica como estava. Ver ssl-da-base.ts.
      ssl: sslDaBase(),
      timezone: FUSO_DA_BASE,
      compress: BASE_COMPRIMIDA,
    });
    const p = poolInstance as unknown as {
      on?: (ev: string, fn: (c: { query: (sql: string, cb: (e: unknown) => void) => void }) => void) => void;
    };
    if (typeof p.on === "function") {
      p.on("connection", (c) => {
        // Corre antes de qualquer consulta desta ligação (os comandos vão em fila).
        c.query(
          `SET SESSION wait_timeout = ${A_BASE_FECHA_PARADAS_AO_FIM_DE_S}`,
          (e) => {
            if (e) console.warn("[Database] wait_timeout da sessão:", (e as Error)?.message);
          },
        );
      });
    }
    doProcesso.__poolDaClyon = poolInstance;
  }
  return poolInstance;
}

export async function getDb() {
  const pool = await getPool();
  if (!pool) return null;
  if (!dbInstance) {
    dbInstance = drizzle(pool) as any;
  }
  return dbInstance;
}

/* ──────────────────────────────────────────────────────────────────────────
 * AS MIGRAÇÕES: PERGUNTAR UMA VEZ EM VEZ DE TENTAR SESSENTA.
 *
 * "Todos os carregamentos demoram enorme tempo. Não é possível optimizar
 * isso?" — 12-09-2026.
 *
 * Cada `ensure…Table` corria a lista inteira de `ALTER TABLE` a cada arranque
 * a frio, uma a uma, e apanhava o «Duplicate column» de cada uma. São 48 na
 * `simulatorOrders` e 11 nas `negociacoes` — cerca de sessenta idas e vindas
 * ao MySQL do Railway ANTES da primeira leitura de verdade. A um par de
 * dezenas de milissegundos por viagem, é mais de um segundo gasto a descobrir
 * que não havia nada para fazer. E o ecrã das negociações chama três destas
 * antes de mostrar seja o que for.
 *
 * A base sabe responder à pergunta certa: que colunas e que índices já tens.
 * Duas consultas, e a seguir só corre o que falta mesmo. Em regime normal —
 * que é sempre, depois da primeira vez — são duas viagens em vez de sessenta.
 *
 * O QUE NÃO MUDA: a lista continua a ser a fonte da verdade, cada comando
 * continua protegido, e o que não se souber ler corre à mesma. Uma migração
 * nova é acrescentada à lista como sempre foi.
 * ────────────────────────────────────────────────────────────────────────── */

const ADD_COLUMN = /ALTER\s+TABLE\s+\S+\s+ADD\s+COLUMN\s+`?(\w+)`?/i;
const CREATE_INDEX = /CREATE\s+(?:UNIQUE\s+)?INDEX\s+`?(\w+)`?/i;

/** Em minúsculas: o MySQL não distingue maiúsculas em nomes de coluna. */
async function jaNaTabela(
  pool: mysql.Pool,
  tabela: string,
): Promise<{ colunas: Set<string>; indices: Set<string> }> {
  const vazio = { colunas: new Set<string>(), indices: new Set<string>() };
  try {
    const [cols, idx] = await Promise.all([
      pool.execute(
        `SELECT COLUMN_NAME AS n FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
        [tabela],
      ),
      pool.execute(
        `SELECT DISTINCT INDEX_NAME AS n FROM information_schema.STATISTICS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
        [tabela],
      ),
    ]);
    const nomes = (r: unknown) =>
      new Set(
        ((r as [Array<{ n: string }>, unknown])[0] ?? []).map((l) => String(l.n).toLowerCase()),
      );
    return { colunas: nomes(cols), indices: nomes(idx) };
  } catch (e) {
    /*
     * Sem information_schema não se fica pior do que se estava: devolve-se
     * vazio, e a lista corre inteira como corria antes. É degradação, não
     * avaria.
     */
    console.error("[migracoes] não li o esquema de", tabela, e instanceof Error ? e.message : e);
    return vazio;
  }
}

/**
 * Corre só o que falta. `etiqueta` é o prefixo dos registos, para se saber de
 * que tabela veio a queixa.
 */
async function correrMigracoes(
  pool: mysql.Pool,
  tabela: string,
  sqls: string[],
  etiqueta: string,
): Promise<void> {
  // Lista vazia é uma tabela que ainda não precisou de nenhuma migração. Ler o
  // esquema para não fazer nada seriam duas viagens ao MySQL por arranque a
  // frio — exactamente o custo que esta função existe para não pagar.
  if (sqls.length === 0) return;
  const { colunas, indices } = await jaNaTabela(pool, tabela);
  for (const sql of sqls) {
    const coluna = sql.match(ADD_COLUMN)?.[1]?.toLowerCase();
    if (coluna && colunas.has(coluna)) continue;
    const indice = sql.match(CREATE_INDEX)?.[1]?.toLowerCase();
    if (indice && indices.has(indice)) continue;
    try {
      await pool.execute(sql);
    } catch (e: any) {
      // "Duplicate column"/"Duplicate key name" continuam a ser silêncio: a
      // migração já lá estava e não se soube ler o nome dela.
      const jaExistia =
        e?.message?.includes("Duplicate column") || e?.message?.includes("Duplicate key name");
      if (!jaExistia) console.error(`[${etiqueta}] migração ignorada:`, e?.message);
    }
  }
}

/**
 * UMA LIGAÇÃO DO POOL, DEVOLVIDA SEMPRE — 15-11-2026 (d44).
 *
 * Abria uma ligação NOVA por chamada (`mysql.createConnection`), ao lado do
 * pool. Com várias funções do Vercel ao mesmo tempo, e o detalhe das comissões
 * a pedir três leituras em paralelo, a base chegou ao limite (151) e respondeu
 * «Too many connections» (ER_CON_COUNT_ERROR). Agora pede uma ligação ao pool
 * (que já tem keep-alive, SSL e o fuso) e devolve-a no `finally`.
 *
 * - Correu bem: `release()` — volta ao pool.
 * - Deu erro: `destroy()` — pode ter ficado a meio de uma transacção ou
 *   partida; não se devolve ao pool uma ligação nesse estado.
 *
 * As transacções continuam a funcionar: tudo o que `fn` faz corre na mesma
 * ligação. Quem chama não pode guardar `conn` para depois de `fn` acabar.
 */
export async function withConnection<T>(
  fn: (conn: mysql.Connection) => Promise<T>,
): Promise<T> {
  const pool = await getPool();
  if (!pool) throw new Error("DATABASE_URL not set");
  const conn = await pool.getConnection();
  let correuBem = false;
  try {
    const r = await fn(conn);
    correuBem = true;
    return r;
  } finally {
    if (correuBem) conn.release();
    else conn.destroy();
  }
}

let simulatorTableEnsured = false;
let galleryMediaTableEnsured = false;

/** Permite ao setup forçar um re-seed dos defaults mesmo que a tabela já tenha sido inicializada. */
export function resetSimulatorTableEnsuredFlag() {
  simulatorTableEnsured = false;
}

/*
 * OS VALORES POR OMISSÃO, UMA VEZ POR PROCESSO — 07-10-2026.
 *
 * O upsert dos defaults corria SEMPRE: vinte e oito INSERT … ON DUPLICATE KEY
 * UPDATE, um de cada vez, a cada leitura dos preços — e quem lê os preços é,
 * entre outros, a lista dos trabalhos do profissional, a cada abertura do
 * painel. Com a função do Vercel longe da base, cada um é uma ida e volta
 * inteira: segundos gastos a regravar o que já lá estava, antes de o painel
 * mostrar seja o que for.
 *
 * O que ele propaga (rótulo, categoria, unidade, descrição) só muda com um
 * deploy, e um deploy arranca processos novos — uma vez por processo chega.
 * E pergunta-se primeiro: uma leitura, e só se grava a linha que falta ou que
 * está diferente (`defaultsPorGravar`). Em regime normal, nenhuma gravação.
 *
 * A guarda só fica posta depois de tudo correr: se uma gravação falhar, a
 * chamada seguinte tenta de novo, como até aqui.
 */
export async function ensureSimulatorSettingsTable() {
  if (simulatorTableEnsured) return;
  const pool = await getPool();
  if (!pool) throw new Error("Database not available");

  // CREATE TABLE apenas se não existir (idempotente)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS simulatorSettings (
      \`key\` varchar(120) NOT NULL PRIMARY KEY,
      label varchar(160) NOT NULL,
      category varchar(40) NOT NULL,
      unit varchar(24) NOT NULL,
      value decimal(10,2) NOT NULL,
      description text NULL,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const [naBase] = (await pool.query(
    "SELECT `key`, label, category, unit, description FROM simulatorSettings",
  )) as [Array<{ key: string; label: string; category: string; unit: string; description: string | null }>, unknown];

  // Upsert de defaults, para que alterações de código (rótulos, descrições) se
  // propaguem à DB sem intervenção manual. O admin pode sempre sobrescrever via
  // UI — upsertSimulatorSetting usa a mesma lógica.
  for (const setting of defaultsPorGravar(naBase)) {
    await db
      .insert(simulatorSettings)
      .values({
        key: setting.key,
        label: setting.label,
        category: setting.category,
        unit: setting.unit,
        value: setting.value.toFixed(2),
        description: setting.description,
      })
      .onDuplicateKeyUpdate({
        set: {
          label: setting.label,
          category: setting.category,
          unit: setting.unit,
          description: setting.description,
          // value NOT updated — admin edits via backoffice are preserved
        },
      });
  }
  simulatorTableEnsured = true;
}

export async function getSimulatorSettings(): Promise<typeof simulatorSettings.$inferSelect[]> {
  await ensureSimulatorSettingsTable();
  const db = await getDb();
  if (!db) return [];
  try {
    const result = await db.select().from(simulatorSettings);
    return result || [];
  } catch (error) {
    console.error("[Database] Error fetching simulator settings:", error);
    return [];
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * AS TAXAS DA PLATAFORMA, MUDÁVEIS NO BACKOFFICE — 15-09-2026.
 *
 * "Os campos das taxas da plataforma devem ser editáveis pelo admin e deve
 * mudar para todos correctamente."
 *
 * Guardam-se em PONTOS PERCENTUAIS (5,00 e 6,00) e não em fracção: a coluna de
 * `simulatorSettings` é DECIMAL(10,2), e 0,05 gravado ali sobrevive por pouco —
 * 0,055 já não. Em pontos, duas casas chegam para meio ponto percentual.
 *
 * MUDAR A TAXA NÃO MEXE EM NADA DO QUE JÁ EXISTE. Cada negociação guarda as
 * suas quando nasce; isto é só o que se grava na PRÓXIMA. Ver
 * `taxasDaNegociacao` em taxas-plataforma.ts para o porquê.
 * ────────────────────────────────────────────────────────────────────────── */

export const CHAVE_TAXA_CLIENTE = "taxa_cliente";
export const CHAVE_TAXA_PROFISSIONAL = "taxa_profissional";

/**
 * Uma percentagem lida da base, em pontos, convertida para fracção.
 *
 * O texto vazio sai antes da conversão, pela mesma razão de `taxaValida`:
 * `Number("")` é zero, e zero é uma taxa legítima.
 */
function fraccaoDePontos(v: unknown, seFaltar: number): number {
  if (typeof v === "string" && v.trim() === "") return seFaltar;
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  if (!Number.isFinite(n) || n < 0) return seFaltar;
  const f = n / 100;
  return f > TAXA_MAXIMA ? seFaltar : f;
}

/**
 * As taxas em vigor HOJE — as que a próxima negociação vai guardar.
 *
 * Sem linha na base, as de origem. Sem base sequer, as de origem: um erro de
 * ligação não pode virar uma taxa de zero por cento.
 *
 * Sem cache de propósito. Isto corre quando nasce uma negociação — dezenas de
 * vezes por dia, não milhares — e uma cache aqui era um sítio onde a taxa que
 * se vê no painel e a que se grava podiam discordar durante uns minutos, em
 * dinheiro, sem ninguém perceber porquê.
 */
export async function taxasActuais(): Promise<Taxas> {
  try {
    await ensureSimulatorSettingsTable();
    const pool = await getPool();
    if (!pool) return TAXAS_DE_ORIGEM;
    const [linhas] = (await pool.execute(
      "SELECT `key`, value FROM simulatorSettings WHERE `key` IN (?, ?)",
      [CHAVE_TAXA_CLIENTE, CHAVE_TAXA_PROFISSIONAL],
    )) as any[];
    const porChave = new Map(
      (linhas as Array<{ key: string; value: unknown }>).map((l) => [l.key, l.value]),
    );
    return {
      cliente: fraccaoDePontos(porChave.get(CHAVE_TAXA_CLIENTE), TAXAS_DE_ORIGEM.cliente),
      profissional: fraccaoDePontos(
        porChave.get(CHAVE_TAXA_PROFISSIONAL),
        TAXAS_DE_ORIGEM.profissional,
      ),
    };
  } catch (e) {
    console.error("[taxasActuais] não li as taxas, uso as de origem:", e);
    return TAXAS_DE_ORIGEM;
  }
}

/**
 * AS TAXAS DE UMA NEGOCIAÇÃO A NASCER — as do PEDIDO, e só num pedido novo as
 * de hoje. 22-10-2026, sobre a regra geral dos 11 %: *«Só os pedidos novos.
 * Essa forma de trabalhar de 11 % funciona apenas para as negociações.»* — o
 * dono.
 *
 * Um pedido que já tem negociações continua com as taxas com que nasceu: o
 * profissional que entra depois — mais nomes, uma redistribuição, reabrir —
 * leva as mesmas, e o cliente nunca vê duas propostas contadas de duas
 * maneiras. Sem nenhuma, as de hoje (`taxasActuais`).
 *
 * Não contam as ofertas da CLYON (valor fixo, com a taxa que se escolhe),
 * as marcadas sem factura (as taxas juntaram-se depois) nem
 * as em dinheiro de antes do IVA incluído (`taxasParaAForma` transformou-as).
 * Falhar a leitura dá as de hoje, como antes disto existir.
 */
export async function taxasParaUmaNegociacaoNova(pedidoId: number): Promise<Taxas> {
  try {
    await ensureNegociacoesTable();
    const pool = await getPool();
    if (pool) {
      const [linhas] = (await pool.execute(
        `SELECT taxaCliente, taxaProfissional FROM negociacoes
          WHERE pedidoId = ? AND ofertaClyon IS NULL AND COALESCE(semFactura, 0) = 0
            AND taxaCliente IS NOT NULL AND taxaProfissional IS NOT NULL
            AND NOT (formaDePagamento = 'dinheiro' AND createdAt < ?)
          ORDER BY id LIMIT 1`,
        [pedidoId, IVA_INCLUIDO_DESDE],
      )) as [Array<{ taxaCliente: unknown; taxaProfissional: unknown }>, unknown];
      if (linhas[0]) return taxasDaNegociacao(linhas[0]);
    }
  } catch (e) {
    console.error("[taxasParaUmaNegociacaoNova] não li as do pedido, uso as de hoje:", e);
  }
  return taxasActuais();
}

/**
 * Mudar as taxas. Devolve as que ficaram.
 *
 * Recusa o que não for um número entre 0 e `TAXA_MAXIMA` — uma gralha de 6
 * para 60 não pode chegar à conta de ninguém. E escreve no registo permanente
 * quem mudou, de quanto para quanto: uma percentagem que muda sozinha, sem
 * nome nem data, é a pior linha de um livro de contas.
 */
export async function guardarTaxas(
  novas: { cliente: number; profissional: number },
  quem: string,
  perfil: string | null = null,
): Promise<Taxas> {
  const valida = (n: number, nome: string) => {
    if (!Number.isFinite(n) || n < 0 || n > TAXA_MAXIMA) {
      throw new Error(
        `A taxa d${nome} tem de estar entre 0 % e ${Math.round(TAXA_MAXIMA * 100)} %.`,
      );
    }
    return Math.round(n * 10000) / 10000;
  };
  const cliente = valida(novas.cliente, "o cliente");
  const profissional = valida(novas.profissional, "o profissional");

  const antes = await taxasActuais();

  await upsertSimulatorSetting({
    key: CHAVE_TAXA_CLIENTE,
    label: "Taxa da plataforma ao cliente",
    category: "taxas",
    unit: "%",
    value: (cliente * 100).toFixed(2),
    description: "Somada ao valor acordado, no que o cliente paga.",
  });
  await upsertSimulatorSetting({
    key: CHAVE_TAXA_PROFISSIONAL,
    label: "Taxa da plataforma ao profissional",
    category: "taxas",
    unit: "%",
    value: (profissional * 100).toFixed(2),
    description: "Descontada ao valor acordado, no que o profissional recebe.",
  });

  const pct = (n: number) => `${(n * 100).toFixed(2).replace(".", ",")} %`;
  await registarSemFalhar({
    acontecimento: "taxas_alteradas",
    autorTipo: "clyon",
    autorNome: quem,
    resumo:
      `Taxas da plataforma alteradas: cliente ${pct(antes.cliente)} → ${pct(cliente)}, ` +
      `profissional ${pct(antes.profissional)} → ${pct(profissional)}. ` +
      "Só se aplica a negociações criadas a partir de agora.",
    detalhe: { antes, depois: { cliente, profissional }, perfil },
  });

  return { cliente, profissional };
}

/**
 * A ÚLTIMA LINHA `taxas_alteradas` do registo permanente — para o ecrã das
 * Taxas dizer quem mudou, quando, e de quanto para quanto (d2, 12-11-2026).
 * Só leitura. Ver `ultima-mudanca-de-taxa.ts`.
 */
export async function ultimaMudancaDasTaxas(): Promise<UltimaMudancaDeTaxa | null> {
  const [linha] = await registoParaOBackoffice({ acontecimento: "taxas_alteradas", limite: 1 });
  return lerMudancaDeTaxa(linha ?? null);
}

export async function upsertSimulatorSetting(data: {
  key: string;
  label: string;
  category: string;
  unit: string;
  value: string;
  description?: string | null;
}) {
  await ensureSimulatorSettingsTable();
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .insert(simulatorSettings)
    .values(data)
    .onDuplicateKeyUpdate({
      set: {
        label: data.label,
        category: data.category,
        unit: data.unit,
        value: data.value,
        description: data.description ?? null,
      },
    });
}

export async function ensureGalleryMediaTable() {
  if (galleryMediaTableEnsured) return;

  const pool = await getPool();
  if (!pool) throw new Error("Database not available");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS galleryMedia (
      id varchar(120) NOT NULL PRIMARY KEY,
      section varchar(32) NOT NULL,
      title varchar(180) NOT NULL,
      subtitle text NULL,
      description text NULL,
      alt varchar(220) NOT NULL,
      imageUrl longtext NOT NULL,
      \`order\` int NOT NULL DEFAULT 1,
      isActive int NOT NULL DEFAULT 1,
      projectKey varchar(160) NULL,
      phase varchar(24) NULL,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE galleryMedia
    MODIFY COLUMN imageUrl longtext NOT NULL
  `);

  galleryMediaTableEnsured = true;
}

export async function getGalleryMediaItems() {
  await ensureGalleryMediaTable();
  const db = await getDb();
  if (!db) return [];
  return db.select().from(galleryMedia);
}

/**
 * A galeria SEM as imagens — d133 (26-11-2026).
 *
 * As imagens vivem na coluna `imageUrl` em base64 (~11 MB as 25). A página
 * /trabalhos só precisa do endereço de cada uma: para as guardadas em base64
 * chega uma marca de versão (CRC32, calculada NA BASE) para o `?v=` da rota
 * que as serve. Antes, cada regeneração da página puxava os 11 MB inteiros.
 */
export type LinhaDaGaleriaSemAImagem = {
  id: string;
  section: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  alt: string;
  order: number;
  isActive: number;
  projectKey: string | null;
  phase: string | null;
  urlExterna: string | null;
  versaoDaImagem: string | null;
};

export async function getGalleryMediaItemsSemAImagem(): Promise<LinhaDaGaleriaSemAImagem[]> {
  await ensureGalleryMediaTable();
  const pool = await getPool();
  if (!pool) return [];
  const [linhas] = (await pool.query(
    `SELECT id, section, title, subtitle, description, alt, \`order\`, isActive, projectKey, phase,
            CASE WHEN imageUrl LIKE 'data:image/%' THEN NULL ELSE imageUrl END AS urlExterna,
            CASE WHEN imageUrl LIKE 'data:image/%' THEN LOWER(HEX(CRC32(imageUrl))) ELSE NULL END AS versaoDaImagem
       FROM galleryMedia`,
  )) as [LinhaDaGaleriaSemAImagem[], unknown];
  return linhas;
}

/**
 * Uma linha da galeria, e só essa.
 *
 * A rota que serve cada imagem lia a galeria INTEIRA — todas as imagens, cada
 * uma com o seu base64 — para devolver uma. Aqui vem só a pedida. Uma falha da
 * base propaga-se (não há `catch`): quem chama tem de distinguir "não existe"
 * de "não consegui ler".
 */
export async function getGalleryMediaItemById(id: string) {
  await ensureGalleryMediaTable();
  const db = await getDb();
  if (!db) return null;
  const [linha] = await db.select().from(galleryMedia).where(eq(galleryMedia.id, id)).limit(1);
  return linha ?? null;
}

export async function replaceGalleryMediaItems(
  items: Array<{
    id: string;
    section: string;
    title: string;
    subtitle?: string | null;
    description?: string | null;
    alt: string;
    imageUrl: string;
    order: number;
    isActive: boolean;
    projectKey?: string | null;
    phase?: string | null;
  }>,
) {
  await ensureGalleryMediaTable();
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  for (const item of items) {
    await db
      .insert(galleryMedia)
      .values({
        id: item.id,
        section: item.section,
        title: item.title,
        subtitle: item.subtitle ?? null,
        description: item.description ?? null,
        alt: item.alt,
        imageUrl: item.imageUrl,
        order: item.order,
        isActive: item.isActive ? 1 : 0,
        projectKey: item.projectKey ?? null,
        phase: item.phase ?? null,
      })
      .onDuplicateKeyUpdate({
        set: {
          section: item.section,
          title: item.title,
          subtitle: item.subtitle ?? null,
          description: item.description ?? null,
          alt: item.alt,
          imageUrl: item.imageUrl,
          order: item.order,
          isActive: item.isActive ? 1 : 0,
          projectKey: item.projectKey ?? null,
          phase: item.phase ?? null,
        },
      });
  }

  if (items.length === 0) {
    await db.delete(galleryMedia);
    return;
  }

  const idsToDelete = (await db.select({ id: galleryMedia.id }).from(galleryMedia))
    .map((row) => row.id)
    .filter((id) => !items.some((item) => item.id === id));

  if (idsToDelete.length > 0) {
    await db.delete(galleryMedia).where(inArray(galleryMedia.id, idsToDelete));
  }
}

// ─── User helpers ─────────────────────────────────────����─────────────────────

let usersSchemaEnsured = false;

/**
 * Garante que a tabela `users` tem todas as colunas necessárias para a área
 * de conta do cliente (phone, morada, faturação, avatar, notificações).
 * Seguro para correr múltiplas vezes — usa cache de flag e hasColumn().
 * Também cria índices UNIQUE em `email` e `phone` se não existirem.
 */
export async function ensureUsersSchema(): Promise<void> {
  if (usersSchemaEnsured) return;

  // Usa withConnection (ssl + connectTimeout) em vez de getPool — necessário para Railway
  await withConnection(async (conn) => {
    // 1. Garantir que a tabela existe com schema completo (cobre instalações novas)
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        name          VARCHAR(255) NULL,
        email         VARCHAR(255) NOT NULL,
        openId        VARCHAR(255) NULL,
        loginMethod   VARCHAR(40)  NOT NULL DEFAULT 'google',
        role          VARCHAR(40)  NOT NULL DEFAULT 'user',
        phone         VARCHAR(30)  NULL,
        addressLine   VARCHAR(255) NULL,
        addressNumber VARCHAR(20)  NULL,
        postalCode    VARCHAR(20)  NULL,
        addressCity   VARCHAR(120) NULL,
        nif           VARCHAR(20)  NULL,
        billingName   VARCHAR(160) NULL,
        billingNif    VARCHAR(20)  NULL,
        billingAddress    VARCHAR(255) NULL,
        billingPostalCode VARCHAR(20)  NULL,
        billingCity   VARCHAR(120) NULL,
        avatarUrl     TEXT         NULL,
        notifOrderStatus  TINYINT(1) NOT NULL DEFAULT 1,
        notifWeeklyDigest TINYINT(1) NOT NULL DEFAULT 0,
        notifWhatsapp     TINYINT(1) NOT NULL DEFAULT 0,
        lastSignedIn  DATETIME NULL,
        deletedAt     TIMESTAMP NULL,
        createdAt     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log("[ensureUsersSchema] tabela users verificada/criada");

    // 1b. Corrigir colunas NOT NULL que bloqueiam INSERT (caso a tabela já existisse com schema antigo)
    try {
      // openId pode ser NOT NULL sem default — impede criação de utilizadores Google OAuth
      await conn.execute(
        "ALTER TABLE users MODIFY COLUMN openId VARCHAR(64) NULL DEFAULT NULL"
      );
    } catch { /* coluna pode não existir ainda — ignorar */ }

    // 2. Adicionar colunas em falta para instâncias com schema antigo (idempotente)
    const columnsToAdd: Array<{ name: string; sql: string }> = [
      { name: "phone",             sql: "ALTER TABLE users ADD COLUMN phone VARCHAR(30) NULL" },
      { name: "addressLine",       sql: "ALTER TABLE users ADD COLUMN addressLine VARCHAR(255) NULL" },
      { name: "addressNumber",     sql: "ALTER TABLE users ADD COLUMN addressNumber VARCHAR(20) NULL" },
      { name: "postalCode",        sql: "ALTER TABLE users ADD COLUMN postalCode VARCHAR(20) NULL" },
      { name: "addressCity",       sql: "ALTER TABLE users ADD COLUMN addressCity VARCHAR(120) NULL" },
      { name: "nif",               sql: "ALTER TABLE users ADD COLUMN nif VARCHAR(20) NULL" },
      { name: "billingName",       sql: "ALTER TABLE users ADD COLUMN billingName VARCHAR(160) NULL" },
      { name: "billingNif",        sql: "ALTER TABLE users ADD COLUMN billingNif VARCHAR(20) NULL" },
      { name: "billingAddress",    sql: "ALTER TABLE users ADD COLUMN billingAddress VARCHAR(255) NULL" },
      { name: "billingPostalCode", sql: "ALTER TABLE users ADD COLUMN billingPostalCode VARCHAR(20) NULL" },
      { name: "billingCity",       sql: "ALTER TABLE users ADD COLUMN billingCity VARCHAR(120) NULL" },
      { name: "avatarUrl",         sql: "ALTER TABLE users ADD COLUMN avatarUrl TEXT NULL" },
      { name: "notifOrderStatus",  sql: "ALTER TABLE users ADD COLUMN notifOrderStatus TINYINT(1) NOT NULL DEFAULT 1" },
      { name: "notifWeeklyDigest", sql: "ALTER TABLE users ADD COLUMN notifWeeklyDigest TINYINT(1) NOT NULL DEFAULT 0" },
      { name: "notifWhatsapp",     sql: "ALTER TABLE users ADD COLUMN notifWhatsapp TINYINT(1) NOT NULL DEFAULT 0" },
      { name: "deletedAt",         sql: "ALTER TABLE users ADD COLUMN deletedAt TIMESTAMP NULL" },
      // A sessão da app de cliente (d8, 27-10-2026): o corte dos tokens e a última abertura.
      { name: "sessoesClienteDesde", sql: "ALTER TABLE users ADD COLUMN sessoesClienteDesde DATETIME NULL" },
      { name: "appClienteAbertaEm",  sql: "ALTER TABLE users ADD COLUMN appClienteAbertaEm DATETIME NULL" },
      { name: "appClienteVersao",    sql: "ALTER TABLE users ADD COLUMN appClienteVersao VARCHAR(40) NULL" },
    ];

    for (const col of columnsToAdd) {
      try {
        const [existRows] = await conn.execute(
          `SELECT COUNT(*) AS cnt FROM information_schema.columns
           WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = ?`,
          [col.name],
        ) as [Array<{ cnt: number }>, unknown];
        if (Number(existRows[0]?.cnt ?? 0) === 0) {
          await conn.execute(col.sql);
          console.log(`[ensureUsersSchema] coluna adicionada: ${col.name}`);
        }
      } catch (err) {
        console.error(`[ensureUsersSchema] erro coluna ${col.name}:`, String(err).slice(0, 120));
      }
    }

    // Índice UNIQUE em email
    try {
      const [emailIdx] = await conn.execute(
        `SELECT COUNT(*) AS cnt FROM information_schema.statistics
         WHERE table_schema = DATABASE() AND table_name = 'users' AND index_name = 'users_email_unique'`,
      ) as [Array<{ cnt: number }>, unknown];
      if (Number(emailIdx[0]?.cnt ?? 0) === 0) {
        await conn.execute("ALTER TABLE users ADD UNIQUE INDEX users_email_unique (email)");
        console.log("[ensureUsersSchema] índice users_email_unique criado");
      }
    } catch (err) {
      console.error("[ensureUsersSchema] índice email:", String(err).slice(0, 120));
    }

    // Índice UNIQUE em phone (NULLs múltiplos permitidos em MySQL)
    try {
      const [phoneIdx] = await conn.execute(
        `SELECT COUNT(*) AS cnt FROM information_schema.statistics
         WHERE table_schema = DATABASE() AND table_name = 'users' AND index_name = 'users_phone_unique'`,
      ) as [Array<{ cnt: number }>, unknown];
      if (Number(phoneIdx[0]?.cnt ?? 0) === 0) {
        await conn.execute("ALTER TABLE users ADD UNIQUE INDEX users_phone_unique (phone)");
        console.log("[ensureUsersSchema] índice users_phone_unique criado");
      }
    } catch (err) {
      console.error("[ensureUsersSchema] índice phone:", String(err).slice(0, 120));
    }
  });

  usersSchemaEnsured = true;
  console.log("[ensureUsersSchema] schema verificado com sucesso");
}

// ─── Providers (empresas parceiras) ──────────────────────────────────────────

let providersSchemaEnsured = false;
// Sobe sempre que a lista de colunas cresce. O guarda booleano sozinho só
// deixava as migrações correr em arranques frios — um processo já quente
// continuava a servir pedidos contra uma tabela sem as colunas novas, e a
// falhar em consultas que as nomeiam.
const VERSAO_DOS_PROFISSIONAIS = 12;
let versaoDosProfissionais = 0;

/**
 * Garante que as tabelas `providers` e `provider_coverage` existem.
 * Base do marketplace (CLYON_Plano_Mestre_Definitivo v3.0, secção 6.2) —
 * ainda sem UI/API a consumir, só o schema. Segue o mesmo padrão idempotente
 * de ensureUsersSchema(): CREATE TABLE IF NOT EXISTS + ALTER TABLE ADD COLUMN
 * condicional, para instâncias que já tenham uma versão anterior da tabela.
 */
export async function ensureProvidersSchema(): Promise<void> {
  if (providersSchemaEnsured && versaoDosProfissionais >= VERSAO_DOS_PROFISSIONAIS) return;

  await withConnection(async (conn) => {
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS providers (
        id             INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        name           VARCHAR(255) NOT NULL,
        slug           VARCHAR(100) NOT NULL,
        phone          VARCHAR(30)  NULL,
        email          VARCHAR(255) NULL,
        nif            VARCHAR(20)  NULL,
        city           VARCHAR(120) NULL,
        isClyon        TINYINT(1)   NOT NULL DEFAULT 0,
        isActive       TINYINT(1)   NOT NULL DEFAULT 1,
        commissionRate DECIMAL(5,2) NOT NULL DEFAULT 15.00,
        createdAt      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log("[ensureProvidersSchema] tabela providers verificada/criada");

    // Colunas adicionadas depois da criação inicial (idempotente)
    const providerColumnsToAdd: Array<{ name: string; sql: string }> = [
      { name: "passwordHash", sql: "ALTER TABLE providers ADD COLUMN passwordHash VARCHAR(255) NULL" },

      // ── Plataforma (16-08-2026) ──────────────────────────────────────────
      // Estes profissionais são os do SITE, em MySQL — os mesmos que entram na
      // app nova (app-pro/), pelas APIs do site.
      {
        name: "categorias",
        sql: "ALTER TABLE providers ADD COLUMN categorias TEXT NULL",
      },
      {
        name: "raioKm",
        sql: "ALTER TABLE providers ADD COLUMN raioKm INT NULL",
      },
      {
        name: "zonas",
        sql: "ALTER TABLE providers ADD COLUMN zonas TEXT NULL",
      },
      {
        name: "emiteFatura",
        sql: "ALTER TABLE providers ADD COLUMN emiteFatura TINYINT(1) NOT NULL DEFAULT 0",
      },
      {
        name: "emiteGuiaTransporte",
        sql: "ALTER TABLE providers ADD COLUMN emiteGuiaTransporte TINYINT(1) NOT NULL DEFAULT 0",
      },
      {
        name: "numeroTransportador",
        sql: "ALTER TABLE providers ADD COLUMN numeroTransportador VARCHAR(60) NULL",
      },
      // A verificação vive numa coluna própria, e não num booleano junto da
      // declaração, porque são coisas diferentes: uma é o que ele diz, a outra
      // é o que nós confirmámos. Um distintivo que o próprio liga sozinho vale
      // menos do que nenhum — o cliente confia nele.
      {
        name: "guiaVerificadaEm",
        sql: "ALTER TABLE providers ADD COLUMN guiaVerificadaEm DATETIME NULL DEFAULT NULL",
      },
      {
        name: "guiaVerificadaPor",
        sql: "ALTER TABLE providers ADD COLUMN guiaVerificadaPor VARCHAR(120) NULL",
      },
      /*
       * A PROVA DO REGISTO E O DESTINO — 12-11-2026 (d5, `guia-de-residuos.ts`).
       * A prova é um ficheiro que só o administrador vê: o endereço fica aqui e
       * nunca sai para um browser (o administrador abre-a pela rota dele). O
       * destino é o operador licenciado onde ele descarrega o entulho.
       */
      {
        name: "provaDaGuiaUrl",
        sql: "ALTER TABLE providers ADD COLUMN provaDaGuiaUrl VARCHAR(600) NULL",
      },
      {
        name: "provaDaGuiaNome",
        sql: "ALTER TABLE providers ADD COLUMN provaDaGuiaNome VARCHAR(160) NULL",
      },
      {
        name: "provaDaGuiaEm",
        sql: "ALTER TABLE providers ADD COLUMN provaDaGuiaEm DATETIME NULL DEFAULT NULL",
      },
      {
        name: "destinoDosResiduos",
        sql: "ALTER TABLE providers ADD COLUMN destinoDosResiduos VARCHAR(200) NULL",
      },
      // Ninguém entra aprovado. 'pendente' → 'aprovado' | 'rejeitado' | 'suspenso'.
      {
        name: "estado",
        sql: "ALTER TABLE providers ADD COLUMN estado VARCHAR(20) NOT NULL DEFAULT 'pendente'",
      },
      // Onde fica a base dele. Sem coordenadas o raioKm não passa de um número
      // no formulário: não há como medir distância, e a elegibilidade fica
      // reduzida a comparar nomes de cidades.
      {
        name: "baseLat",
        sql: "ALTER TABLE providers ADD COLUMN baseLat DECIMAL(10,7) NULL DEFAULT NULL",
      },
      {
        name: "baseLng",
        sql: "ALTER TABLE providers ADD COLUMN baseLng DECIMAL(10,7) NULL DEFAULT NULL",
      },
      // Os custos DELE, para a sugestão de valor ser calculada com os números
      // dele e não com os de referência da CLYON. Nulos = usa a referência.
      // Ver `sugestao-para-o-profissional.ts`.
      /*
       * A FOTOGRAFIA DA VIATURA — 14-09-2026.
       *
       * "Vamos adicionar a opção de colocar a foto do camião no perfil, para
       * nós sabermos qual é o camião/carrinha."
       *
       * O tipoVeiculo já existia e diz «carrinha» ou «camião» — uma palavra
       * que não distingue uma carrinha de caixa aberta de uma fechada, e é
       * essa diferença que decide se um sofá apanha chuva. A fotografia diz
       * numa vez o que a palavra nunca disse.
       *
       * É o endereço no Blob, como as fotos dos pedidos: a coluna guarda o
       * URL e mais nada, e o ficheiro vive onde vivem os outros.
       */
      {
        name: "fotoViaturaUrl",
        sql: "ALTER TABLE providers ADD COLUMN fotoViaturaUrl VARCHAR(500) NULL DEFAULT NULL",
      },
      /*
       * AS VIATURAS, NO PLURAL — 19-09-2026.
       *
       * "Vamos colocar a opção deles colocarem fotos dos veículos."
       *
       * Era uma. Quem tem uma carrinha de caixa aberta e um camião tinha de
       * escolher qual mostrava, e quem tem uma só não conseguia mostrar o
       * interior — que é o que decide se um sofá cabe e se apanha chuva.
       *
       * `fotoViaturaUrl` FICA, e passa a ser a primeira da lista. Meia dúzia
       * de sítios lêem-na — o cartão do perfil, a ficha no backoffice, a
       * anonimização — e trocá-los todos por uma lista era mexer em coisas que
       * funcionam para mostrar uma fotografia a mais. Quem escreve mantém as
       * duas de acordo, num sítio só: ver `guardarFotosDaViatura`.
       */
      {
        name: "fotosViaturaJson",
        sql: "ALTER TABLE providers ADD COLUMN fotosViaturaJson TEXT NULL DEFAULT NULL",
      },
      {
        name: "custoKm",
        sql: "ALTER TABLE providers ADD COLUMN custoKm DECIMAL(6,2) NULL DEFAULT NULL",
      },
      {
        name: "custoHoraPessoa",
        sql: "ALTER TABLE providers ADD COLUMN custoHoraPessoa DECIMAL(6,2) NULL DEFAULT NULL",
      },
      {
        name: "pessoasNaEquipa",
        sql: "ALTER TABLE providers ADD COLUMN pessoasNaEquipa TINYINT NULL DEFAULT NULL",
      },
      // Os custos fixos ANUAIS dele, por rubrica (Via Verde, manutenção, IUC,
      // inspecção, seguro), em JSON; os trabalhos por mês que os dividem; e a
      // margem que quer. "Vamos deixar o pro responder com os dados dele."
      {
        name: "custosFixosJson",
        sql: "ALTER TABLE providers ADD COLUMN custosFixosJson TEXT NULL DEFAULT NULL",
      },
      {
        name: "trabalhosPorMes",
        sql: "ALTER TABLE providers ADD COLUMN trabalhosPorMes INT NULL DEFAULT NULL",
      },
      {
        name: "margemPercent",
        sql: "ALTER TABLE providers ADD COLUMN margemPercent DECIMAL(5,2) NULL DEFAULT NULL",
      },
      // O tempo médio de um trabalho, em horas, deslocação e recolha incluídas —
      // "assim não usaremos esse dado pela IA e sim o estipulado pelo pro".
      {
        name: "horasPorTrabalho",
        sql: "ALTER TABLE providers ADD COLUMN horasPorTrabalho DECIMAL(5,2) NULL DEFAULT NULL",
      },
      // O seguro de risco: uma percentagem dos custos directos de cada
      // trabalho, posta de lado para partidos, cancelamentos e imprevistos.
      {
        name: "riscoPercent",
        sql: "ALTER TABLE providers ADD COLUMN riscoPercent DECIMAL(5,2) NULL DEFAULT NULL",
      },
      // Definir a palavra-passe por link, e nunca por palavra-passe enviada
      // por email: um email é copiado, reencaminhado e fica na caixa para
      // sempre. O que vai no email é um token de uso único, guardado com hash
      // como todos os outros deste projecto.
      {
        name: "senhaTokenHash",
        sql: "ALTER TABLE providers ADD COLUMN senhaTokenHash VARCHAR(64) NULL DEFAULT NULL",
      },
      {
        name: "senhaTokenExpiraEm",
        sql: "ALTER TABLE providers ADD COLUMN senhaTokenExpiraEm DATETIME NULL DEFAULT NULL",
      },
      {
        name: "ultimoAcesso",
        sql: "ALTER TABLE providers ADD COLUMN ultimoAcesso DATETIME NULL DEFAULT NULL",
      },
      // O regime de IVA é DELE, não nosso — ver inscricao-profissional.ts.
      // 'isento' por omissão: entre mostrar imposto a mais e a menos, o
      // primeiro é o que cria um problema a alguém.
      {
        name: "regimeIva",
        sql: "ALTER TABLE providers ADD COLUMN regimeIva VARCHAR(10) NOT NULL DEFAULT 'isento'",
      },
      /*
       * QUANDO CONFIRMOU O REGIME DE IVA — d10, 12-11-2026. A coluna de cima
       * nasceu com 'isento' por omissão, e por isso não diz se ele escolheu ou
       * se ficou o de omissão. No modelo de 15-11 o cliente vê o tipo de fatura
       * ao escolher (`perfil-fiscal.ts`): só conta o confirmado. Nula = por
       * confirmar; preenche-se na inscrição e quando ele grava o perfil.
       */
      {
        name: "regimeIvaConfirmadoEm",
        sql: "ALTER TABLE providers ADD COLUMN regimeIvaConfirmadoEm DATETIME NULL DEFAULT NULL",
      },

      // ── Carteira (18-08-2026) ────────────────────────────────────────────
      // Para onde vai o dinheiro dele. Guardado inteiro porque é preciso
      // inteiro para transferir; ao ecrã só volta encurtado — ver iban.ts.
      { name: "iban", sql: "ALTER TABLE providers ADD COLUMN iban VARCHAR(34) NULL DEFAULT NULL" },
      // O nome do titular pode não ser o do profissional (conta da empresa, do
      // cônjuge), e um nome que não bate com o IBAN é transferência devolvida.
      {
        name: "ibanTitular",
        sql: "ALTER TABLE providers ADD COLUMN ibanTitular VARCHAR(120) NULL DEFAULT NULL",
      },
      /*
       * MB WAY — o outro caminho para o dinheiro.
       *
       * "Deveríamos ver o IBAN dos pros, nome completo e morada fiscal, assim
       * como o MB WAY como outra opção de pagamento."
       *
       * Dos três profissionais com trabalho por pagar hoje, DOIS não têm IBAN.
       * Enquanto o pagamento for feito à mão pelo banco, não ter para onde
       * transferir é o mesmo que não haver pagamento — e um número de MB WAY é
       * uma coisa que toda a gente tem à mão e sabe de cor.
       *
       * Fica no telemóvel dele, mas em campo PRÓPRIO: o número de contacto e o
       * número que recebe dinheiro podem não ser o mesmo, e assumir que são é
       * mandar dinheiro para o sítio errado.
       */
      {
        name: "mbway",
        sql: "ALTER TABLE providers ADD COLUMN mbway VARCHAR(20) NULL DEFAULT NULL",
      },
      /*
       * QUANDO MUDARAM O IBAN, O TITULAR OU O MB WAY — d1, 12-11-2026.
       * Só acrescenta: as contas de antes ficam a NULL (não se sabe), e só
       * uma mudança a sério daqui para a frente a preenche. Ver
       * `dados-de-pagamento-mudados.ts`.
       */
      {
        name: "ibanMudadoEm",
        sql: "ALTER TABLE providers ADD COLUMN ibanMudadoEm DATETIME NULL DEFAULT NULL",
      },

      // ── Morada fiscal (19-08-2026) ───────────────────────────────────────
      // A da declaração de actividade, que pode não ser onde ele trabalha. Vai
      // na fatura ao cliente. Separada da cidade de base de propósito: essa
      // serve para calcular distâncias, esta para documentos.
      {
        name: "moradaFiscal",
        sql: "ALTER TABLE providers ADD COLUMN moradaFiscal VARCHAR(200) NULL DEFAULT NULL",
      },
      {
        name: "codigoPostalFiscal",
        sql: "ALTER TABLE providers ADD COLUMN codigoPostalFiscal VARCHAR(12) NULL DEFAULT NULL",
      },
      {
        name: "localidadeFiscal",
        sql: "ALTER TABLE providers ADD COLUMN localidadeFiscal VARCHAR(120) NULL DEFAULT NULL",
      },

      // Com que veículo trabalha. Não é ficha técnica: um sofá de três lugares
      // não entra numa carrinha pequena, e mandar-lhe esse pedido é fazer-lhe
      // perder a viagem — e ao cliente, o dia.
      {
        name: "tipoVeiculo",
        sql: "ALTER TABLE providers ADD COLUMN tipoVeiculo VARCHAR(60) NULL DEFAULT NULL",
      },
      // As viaturas da lista única (d36, 02-12-2026): as chaves de viaturas.ts
      // separadas por vírgula. O tipoVeiculo passa a ser derivado delas.
      {
        name: "viaturas",
        sql: "ALTER TABLE providers ADD COLUMN viaturas VARCHAR(80) NULL DEFAULT NULL",
      },

      /*
       * ── O SIM DELE AOS AVISOS NO WHATSAPP (20-09-2026) ─────────────────
       *
       * O telefone dele está gravado desde a inscrição, mas foi pedido como
       * CONTACTO DE TRABALHO — para lhe ligarmos, ou para o cliente lhe ligar
       * depois de contratado. Não foi pedido para lhe mandarmos mensagens, e
       * a diferença entre as duas coisas é o RGPD inteiro.
       *
       * Por isso o consentimento é uma coluna e não um pressuposto, e vem com
       * a DATA: «ele aceitou» sem dizer quando não prova nada a ninguém.
       *
       * NASCE A ZERO PARA TODA A GENTE, incluindo para quem já cá está. Liga
       * cada um por si, no painel dele — "Só ele, no painel", 20-09-2026. Não
       * há botão no backoffice de propósito: um consentimento que o dono pode
       * dar por outra pessoa não é consentimento nenhum.
       */
      {
        name: "whatsappAvisos",
        sql: "ALTER TABLE providers ADD COLUMN whatsappAvisos TINYINT(1) NOT NULL DEFAULT 0",
      },
      {
        name: "whatsappAvisosEm",
        sql: "ALTER TABLE providers ADD COLUMN whatsappAvisosEm DATETIME NULL DEFAULT NULL",
      },
      /*
       * CONTA DE TESTE — 01-10-2026.
       *
       * «O Fred é uma conta teste, não deve ser levada a sério; quero poder
       * excluir tudo sem restrição.» Marca-se no backoffice, e os trabalhos
       * de uma conta destas excluem-se nos Pagamentos mesmo com dinheiro
       * registado — ver `excluirTrabalho`. Nasce a zero para toda a gente.
       */
      {
        name: "contaDeTeste",
        sql: "ALTER TABLE providers ADD COLUMN contaDeTeste TINYINT(1) NOT NULL DEFAULT 0",
      },
      // Quem responde pela empresa — o responsável da empresa — para a adjudicação ao cliente (22-10-2026).
      {
        name: "responsavel",
        sql: "ALTER TABLE providers ADD COLUMN responsavel VARCHAR(120) NULL DEFAULT NULL",
      },
      /*
       * O CORTE DAS SESSÕES — 25-10-2026. Mudar ou repor a palavra-passe, ou
       * «Sair de todos os aparelhos», põe isto em agora, e os tokens emitidos
       * antes deixam de entrar (ver `corte-das-sessoes.ts`). Nasce vazio:
       * ninguém sai por causa desta coluna.
       */
      {
        name: "sessoesDesde",
        sql: "ALTER TABLE providers ADD COLUMN sessoesDesde DATETIME NULL DEFAULT NULL",
      },
      /*
       * QUEM TEM A APP CLYON PRO — 27-10-2026 (ver app-pro-no-telemovel.ts).
       * Quando a app abriu pela última vez e com que versão, e o Gmail do
       * telemóvel que ele escreveu no painel para o teste da Play Store.
       * Nascem vazias: nada se apaga nem se reescreve.
       */
      {
        name: "appAbertaEm",
        sql: "ALTER TABLE providers ADD COLUMN appAbertaEm DATETIME NULL DEFAULT NULL",
      },
      {
        name: "appVersao",
        sql: "ALTER TABLE providers ADD COLUMN appVersao VARCHAR(40) NULL DEFAULT NULL",
      },
      {
        name: "gmailDoTeste",
        sql: "ALTER TABLE providers ADD COLUMN gmailDoTeste VARCHAR(120) NULL DEFAULT NULL",
      },
      {
        name: "gmailDoTesteEm",
        sql: "ALTER TABLE providers ADD COLUMN gmailDoTesteEm DATETIME NULL DEFAULT NULL",
      },
      /*
       * O AVISO «JÁ PODE ENTRAR NO TESTE» — 18-11-2026 (d6). Quando o Gmail
       * dele aparece numa lista da Play colada no backoffice, sai um aviso, e
       * só um: esta data. Nasce vazia; só se escreve ao colar uma lista.
       */
      {
        name: "avisoDaListaDaPlayEm",
        sql: "ALTER TABLE providers ADD COLUMN avisoDaListaDaPlayEm DATETIME NULL DEFAULT NULL",
      },
      /*
       * AS TRÊS CONFIRMAÇÕES DO «VERIFICADO» — 01-11-2026 (dono: «Selo só nos
       * que tiverem os 3»). NIF, identidade e contacto, cada um com a data e
       * quem confirmou. Nascem vazias: ninguém fica verificado sem a equipa o
       * marcar. Ver `parceiro-verificado.ts`.
       */
      { name: "nifConfirmadoEm", sql: "ALTER TABLE providers ADD COLUMN nifConfirmadoEm DATETIME NULL DEFAULT NULL" },
      { name: "nifConfirmadoPor", sql: "ALTER TABLE providers ADD COLUMN nifConfirmadoPor VARCHAR(120) NULL DEFAULT NULL" },
      {
        name: "identidadeConfirmadaEm",
        sql: "ALTER TABLE providers ADD COLUMN identidadeConfirmadaEm DATETIME NULL DEFAULT NULL",
      },
      {
        name: "identidadeConfirmadaPor",
        sql: "ALTER TABLE providers ADD COLUMN identidadeConfirmadaPor VARCHAR(120) NULL DEFAULT NULL",
      },
      {
        name: "contactoConfirmadoEm",
        sql: "ALTER TABLE providers ADD COLUMN contactoConfirmadoEm DATETIME NULL DEFAULT NULL",
      },
      {
        name: "contactoConfirmadoPor",
        sql: "ALTER TABLE providers ADD COLUMN contactoConfirmadoPor VARCHAR(120) NULL DEFAULT NULL",
      },
      /*
       * QUEM APROVOU, E QUANDO — 04-11-2026 (d10.2, dois pares de olhos). Só o
       * administrador aprova, e não quem fez as confirmações. Nascem vazias: os
       * aprovados de antes ficam aprovados, sem este registo. Ver
       * `parceiro-verificado.ts`.
       */
      { name: "aprovadoEm", sql: "ALTER TABLE providers ADD COLUMN aprovadoEm DATETIME NULL DEFAULT NULL" },
      { name: "aprovadoPor", sql: "ALTER TABLE providers ADD COLUMN aprovadoPor VARCHAR(120) NULL DEFAULT NULL" },
      /*
       * A FICHA NO GOOGLE — 11-11-2026. O parceiro propõe (`googlePlaceIdProposto`),
       * o administrador confirma (`googlePlaceId`, quando e quem). Só o
       * place_id: a nota, as avaliações, o nome e a morada da ficha NÃO se
       * guardam (termos da Google Maps Platform) — ver `ficha-no-google.ts`.
       */
      { name: "googlePlaceId", sql: "ALTER TABLE providers ADD COLUMN googlePlaceId VARCHAR(300) NULL DEFAULT NULL" },
      {
        name: "googlePlaceIdProposto",
        sql: "ALTER TABLE providers ADD COLUMN googlePlaceIdProposto VARCHAR(300) NULL DEFAULT NULL",
      },
      {
        name: "googlePlaceConfirmadoEm",
        sql: "ALTER TABLE providers ADD COLUMN googlePlaceConfirmadoEm DATETIME NULL DEFAULT NULL",
      },
      {
        name: "googlePlaceConfirmadoPor",
        sql: "ALTER TABLE providers ADD COLUMN googlePlaceConfirmadoPor VARCHAR(120) NULL DEFAULT NULL",
      },
    ];
    for (const col of providerColumnsToAdd) {
      try {
        const [existRows] = await conn.execute(
          `SELECT COUNT(*) AS cnt FROM information_schema.columns
           WHERE table_schema = DATABASE() AND table_name = 'providers' AND column_name = ?`,
          [col.name],
        ) as [Array<{ cnt: number }>, unknown];
        if (Number(existRows[0]?.cnt ?? 0) === 0) {
          await conn.execute(col.sql);
          console.log(`[ensureProvidersSchema] coluna adicionada: ${col.name}`);
        }
      } catch (err) {
        console.error(`[ensureProvidersSchema] erro coluna ${col.name}:`, String(err).slice(0, 120));
      }
    }

    try {
      const [slugIdx] = await conn.execute(
        `SELECT COUNT(*) AS cnt FROM information_schema.statistics
         WHERE table_schema = DATABASE() AND table_name = 'providers' AND index_name = 'providers_slug_unique'`,
      ) as [Array<{ cnt: number }>, unknown];
      if (Number(slugIdx[0]?.cnt ?? 0) === 0) {
        await conn.execute("ALTER TABLE providers ADD UNIQUE INDEX providers_slug_unique (slug)");
        console.log("[ensureProvidersSchema] índice providers_slug_unique criado");
      }
    } catch (err) {
      console.error("[ensureProvidersSchema] índice slug:", String(err).slice(0, 120));
    }

    await conn.execute(`
      CREATE TABLE IF NOT EXISTS provider_coverage (
        id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        providerId INT UNSIGNED NOT NULL,
        zone       VARCHAR(100) NOT NULL,
        isActive   TINYINT(1)   NOT NULL DEFAULT 1,
        createdAt  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log("[ensureProvidersSchema] tabela provider_coverage verificada/criada");

    try {
      const [providerIdx] = await conn.execute(
        `SELECT COUNT(*) AS cnt FROM information_schema.statistics
         WHERE table_schema = DATABASE() AND table_name = 'provider_coverage' AND index_name = 'provider_coverage_providerId_idx'`,
      ) as [Array<{ cnt: number }>, unknown];
      if (Number(providerIdx[0]?.cnt ?? 0) === 0) {
        await conn.execute("ALTER TABLE provider_coverage ADD INDEX provider_coverage_providerId_idx (providerId)");
        console.log("[ensureProvidersSchema] índice provider_coverage_providerId_idx criado");
      }
    } catch (err) {
      console.error("[ensureProvidersSchema] índice providerId:", String(err).slice(0, 120));
    }

    // As categorias passam a grupos (29-10-2026), com cópia antes — ver categorias-em-grupos.ts.
    try {
      await migrarCategoriasParaGrupos(conn as unknown as Parameters<typeof migrarCategoriasParaGrupos>[0]);
    } catch (err) {
      console.error("[ensureProvidersSchema] categorias→grupos:", String(err).slice(0, 160));
    }

    // As zonas antigas saem (01-11-2026), com cópia antes — ver zonas-limpas.ts.
    try {
      await limparZonasAntigas(conn as unknown as Parameters<typeof limparZonasAntigas>[0]);
    } catch (err) {
      console.error("[ensureProvidersSchema] zonas antigas:", String(err).slice(0, 160));
    }

    // O raio vai de 60 a 500 km (d150, 29-11-2026), com cópia antes — ver raio-entre-limites.ts.
    try {
      await acertarRaiosForaDosLimites(conn as unknown as Parameters<typeof acertarRaiosForaDosLimites>[0]);
    } catch (err) {
      console.error("[ensureProvidersSchema] raio d150:", String(err).slice(0, 160));
    }
  });

  providersSchemaEnsured = true;
  versaoDosProfissionais = VERSAO_DOS_PROFISSIONAIS;
  console.log("[ensureProvidersSchema] schema verificado com sucesso");
}

// ── Profissionais do site (plataforma) ──────────────────────────────────────

export type InscricaoDeProfissional = {
  name: string;
  slug: string;
  email: string;
  phone: string | null;
  nif: string | null;
  city: string | null;
  moradaFiscal: string | null;
  codigoPostalFiscal: string | null;
  localidadeFiscal: string | null;
  tipoVeiculo: string | null;
  /** As viaturas da lista única (d36), já em texto (`textoDasViaturas`). Null nas de antes. */
  viaturas?: string | null;
  categorias: string[];
  zonas: string[];
  raioKm: number | null;
  emiteFatura: boolean;
  regimeIva: string;
  emiteGuiaTransporte: boolean;
  numeroTransportador: string | null;
  /** O operador licenciado onde descarrega o entulho (d5, 12-11-2026). */
  destinoDosResiduos?: string | null;
  /** Desde 15-11-2026 (d10): para o cliente lhe pagar. Nulos antes. */
  iban?: string | null;
  ibanTitular?: string | null;
  mbway?: string | null;
  /** O regime escolhido na inscrição fica confirmado (d10). */
  regimeConfirmado?: boolean;
  baseLat: number | null;
  baseLng: number | null;
};

/**
 * Grava uma inscrição.
 *
 * Entra sempre como `pendente` e com a guia **por verificar**, mesmo que ele
 * a tenha declarado e tenha escrito o número. Confirmar o registo de
 * transportador é trabalho de uma pessoa, e é o que separa um distintivo em
 * que o cliente pode confiar de um que qualquer um liga sozinho.
 */
export async function criarProfissional(dados: InscricaoDeProfissional): Promise<number> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [res] = await pool.execute(
    `INSERT INTO providers
       (name, slug, email, phone, nif, city,
        moradaFiscal, codigoPostalFiscal, localidadeFiscal, tipoVeiculo, viaturas,
        categorias, zonas, raioKm,
        emiteFatura, regimeIva, regimeIvaConfirmadoEm, emiteGuiaTransporte, numeroTransportador, destinoDosResiduos,
        iban, ibanTitular, mbway,
        baseLat, baseLng, estado, isActive, isClyon)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, IF(? = 1, UTC_TIMESTAMP(), NULL), ?, ?, ?, ?, ?, ?, ?, ?, 'pendente', 1, 0)`,
    [
      dados.name,
      dados.slug,
      dados.email,
      dados.phone,
      dados.nif,
      dados.city,
      dados.moradaFiscal,
      dados.codigoPostalFiscal,
      dados.localidadeFiscal,
      dados.tipoVeiculo,
      dados.viaturas ?? null,
      // Sempre na forma de grupos (29-10-2026).
      JSON.stringify(normalizarCategorias(dados.categorias)),
      JSON.stringify(dados.zonas),
      dados.raioKm,
      dados.emiteFatura ? 1 : 0,
      dados.regimeIva,
      // Quem emite fatura escolheu o regime na inscrição: fica confirmado (d10).
      (dados.regimeConfirmado ?? dados.emiteFatura) ? 1 : 0,
      dados.emiteGuiaTransporte ? 1 : 0,
      dados.numeroTransportador,
      dados.destinoDosResiduos ?? null,
      dados.iban ?? null,
      dados.ibanTitular ?? null,
      dados.mbway ?? null,
      dados.baseLat,
      dados.baseLng,
    ],
  ) as any[];

  return Number(res.insertId);
}

/** Uma linha de `providers` na forma que a regra de elegibilidade entende. */
export type ProfissionalNaBase = {
  id: number;
  name: string;
  email: string | null;
  /** O telemóvel, em cru como ele o escreveu. Quem o valida é `telemovelParaWhatsApp`. */
  telefone: string | null;
  /** Disse que sim aos avisos de pedido novo no WhatsApp? Ver `whatsappAvisos`. */
  avisaPorWhatsApp: boolean;
  isActive: boolean;
  estado: string | null;
  categorias: string[];
  zonas: string[];
  raioKm: number | null;
  emiteFatura: boolean;
  emiteGuiaTransporte: boolean;
  guiaVerificadaEm: Date | string | null;
  baseLat: number | null;
  baseLng: number | null;
  /** d41: os dados para receber impedem-no de aceitar e propor — fica fora da distribuição (`dadosImpedemAceitar`). */
  dadosParaReceberImpedem?: boolean;
};

function listaDeJson(valor: unknown): string[] {
  if (typeof valor !== "string") return [];
  try {
    const lista = JSON.parse(valor);
    return Array.isArray(lista) ? lista.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Os profissionais candidatos a receber um pedido.
 *
 * Filtra no SQL só o que é barato e não muda por pedido — activos e aprovados.
 * O resto (categoria, distância, documentos) fica para a regra em
 * `profissional-elegivel.ts`, que é onde está escrita e testada. Duplicá-la
 * aqui em SQL era garantir que um dia as duas discordavam.
 */
export async function profissionaisActivos(): Promise<ProfissionalNaBase[]> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return [];

  const [rows] = await pool.execute(
    `SELECT id, name, email, phone, whatsappAvisos, isActive, estado, categorias, zonas, raioKm,
            emiteFatura, emiteGuiaTransporte, guiaVerificadaEm, baseLat, baseLng,
            iban, ibanTitular, mbway, regimeIva, regimeIvaConfirmadoEm, aprovadoEm
       FROM providers
      WHERE isActive = 1 AND estado = 'aprovado' AND isClyon = 0`,
  ) as any[];
  const { dadosImpedemAceitar } = await import("@/lib/dados-para-receber");
  const { agoraDoModelo } = await import("@/lib/relogio-do-modelo");
  const agoraDoNovoModelo = agoraDoModelo();

  return (rows as Array<Record<string, unknown>>).map((r) => ({
    id: Number(r.id),
    name: String(r.name ?? ""),
    email: (r.email as string) ?? null,
    telefone: (r.phone as string) ?? null,
    avisaPorWhatsApp: Number(r.whatsappAvisos) === 1,
    isActive: Number(r.isActive) === 1,
    estado: (r.estado as string) ?? null,
    categorias: listaDeJson(r.categorias),
    zonas: listaDeJson(r.zonas),
    raioKm: r.raioKm == null ? null : Number(r.raioKm),
    emiteFatura: Number(r.emiteFatura) === 1,
    emiteGuiaTransporte: Number(r.emiteGuiaTransporte) === 1,
    guiaVerificadaEm: (r.guiaVerificadaEm as Date | null) ?? null,
    baseLat: r.baseLat == null ? null : Number(r.baseLat),
    baseLng: r.baseLng == null ? null : Number(r.baseLng),
    dadosParaReceberImpedem: dadosImpedemAceitar(r, agoraDoNovoModelo),
  }));
}

// ── Negociações ─────────────────────────────────────────────────────────────

let negociacoesEnsured = false;

/**
 * A TAXA DO PROFISSIONAL COM OITO CASAS — v18 (11-11-2026).
 *
 * Na folha da mudança o material não leva taxa: a taxa que se grava ao
 * confirmar é a efectiva (a das horas e dos km a dividir pelo total), para o
 * pagamento dar ao cêntimo o que a folha disse ao parceiro. Com quatro casas
 * (DECIMAL(6,4)) um total de 500 € podia errar uns cêntimos. Alarga-se uma vez:
 * lê-se a escala no information_schema e só se mexe se ainda for menor do que 8
 * — nunca a cada arranque. Alargar não muda nenhum valor guardado.
 */
async function alargarATaxaDoProfissional(pool: mysql.Pool): Promise<void> {
  try {
    const [linhas] = (await pool.execute(
      `SELECT NUMERIC_SCALE AS escala FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'negociacoes' AND COLUMN_NAME = 'taxaProfissional' LIMIT 1`,
    )) as [Array<{ escala: number | string | null }>, unknown];
    const escala = Number(linhas[0]?.escala ?? 8);
    if (!(escala < 8)) return;
    await pool.execute("ALTER TABLE negociacoes MODIFY COLUMN taxaProfissional DECIMAL(10,8) NULL DEFAULT NULL");
  } catch (e) {
    console.error("[negociacoes] não alarguei a taxa do profissional:", e instanceof Error ? e.message : e);
  }
}
// Sobe sempre que a lista de colunas cresce. Sem isto, um processo já quente
// nunca corria as migrações novas — o guarda booleano sozinho garantia que só
// arranques frios as viam.
const VERSAO_DAS_NEGOCIACOES = 31;
let versaoDasNegociacoes = 0;

/**
 * Uma negociação por par (pedido, profissional).
 *
 * As propostas ficam em JSON e não numa tabela própria de propósito: lêem-se e
 * escrevem-se sempre inteiras, o motor em `negociacao.ts` trabalha sobre o
 * array completo, e não há consulta nenhuma que precise de uma proposta
 * isolada. Uma tabela filha traria junções e uma ordem para garantir, a troco
 * de nada.
 *
 * O token é o acesso do profissional a este pedido — mesmo desenho do link do
 * cliente: 256 bits, só o hash guardado. Ele não tem conta, e obrigá-lo a
 * criar uma antes de responder era perder a resposta.
 */
export async function ensureNegociacoesTable(): Promise<void> {
  if (negociacoesEnsured && versaoDasNegociacoes >= VERSAO_DAS_NEGOCIACOES) return;
  const pool = await getPool();
  if (!pool) return;

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS negociacoes (
      id                  INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      pedidoId            INT NOT NULL,
      providerId          INT UNSIGNED NOT NULL,
      acessoTokenHash     VARCHAR(64) NOT NULL,
      acessoTokenExpiraEm DATETIME NULL DEFAULT NULL,
      estado              VARCHAR(30) NOT NULL DEFAULT 'aberta',
      valorAcordado       DECIMAL(10,2) NULL DEFAULT NULL,
      propostasJson       LONGTEXT NULL,
      createdAt           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY negociacoes_pedido_provider (pedidoId, providerId),
      KEY negociacoes_token (acessoTokenHash),
      KEY negociacoes_pedido (pedidoId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // v2 (18-08-2026) — o que acontece DEPOIS de fechado.
  //
  // A fase do trabalho lê-se destas datas e não de uma coluna de estado: duas
  // fontes para o mesmo facto acabam sempre por discordar. A regra está em
  // trabalho.ts, com testes.
  const colunas = [
    `ALTER TABLE negociacoes ADD COLUMN execucaoEnviadaEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN provaJson LONGTEXT NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN confirmadoEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN pagoEm DATETIME NULL DEFAULT NULL`,
    // v3 (20-08-2026) — a avaliação do profissional, pelo cliente.
    //
    // Vive na negociação e não numa tabela à parte: uma avaliação é sempre de
    // UM trabalho, e é o trabalho que prova que houve serviço. Sem essa
    // ligação, qualquer pessoa avalia qualquer profissional.
    `ALTER TABLE negociacoes ADD COLUMN estrelas TINYINT NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN comentario VARCHAR(600) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN avaliadoEm DATETIME NULL DEFAULT NULL`,
    /*
     * v4 (22-08-2026) — arquivar, de cada lado.
     *
     * Duas colunas e não uma: arquivar é um gesto de arrumação de quem o faz,
     * e não um estado do trabalho. O profissional pode querer tirar da vista
     * um trabalho que perdeu há três meses sem que isso mude nada para o
     * cliente — e o contrário também.
     *
     * Uma coluna partilhada faria com que arrumar a minha lista arrumasse a
     * do outro, que é exactamente o tipo de efeito que ninguém espera de um
     * botão que diz "arquivar".
     *
     * É uma DATA e não um booleano: saber QUANDO alguém arquivou é a
     * diferença entre poder responder a "isto desapareceu-me da lista" e ter
     * de encolher os ombros.
     */
    /*
     * Quando o profissional ABRIU este trabalho pela primeira vez.
     *
     * Sem isto, "novo" queria dizer "está no separador dos novos" — e por isso
     * o distintivo ficava em todos os cartões para sempre, mesmo nos que ele já
     * tinha lido dez vezes. Um aviso que nunca se apaga deixa de ser um aviso.
     *
     * É por profissional, e vive na negociação porque é isso que a negociação
     * é: o par (pedido, profissional). O mesmo pedido pode estar por abrir para
     * um e lido há três dias para outro.
     */
    `ALTER TABLE negociacoes ADD COLUMN abertoProfissionalEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN arquivadoProfissionalEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN arquivadoClienteEm DATETIME NULL DEFAULT NULL`,
    /*
     * O DIA QUE OS DOIS MARCARAM, depois de fechar o negocio.
     *
     * `simulatorOrders.dataAgendada` e o que o CLIENTE pediu, e fica como
     * esta: e a promessa que lhe foi feita. Esta e o que ficou combinado ao
     * telefone -- e e ela que manda na agenda. Guardar as duas e o que permite
     * ver que um trabalho pedido para quinta acabou combinado para sabado;
     * escrever por cima perdia essa informacao para sempre.
     */
    `ALTER TABLE negociacoes ADD COLUMN dataCombinada DATETIME NULL DEFAULT NULL`,
    /*
     * QUANTO TEMPO LEVA O TRABALHO — 03-10-2026.
     *
     * «Deixe eu mudar o tempo estimado para realizar o trabalho.» Muda-se na
     * agenda, puxando a borda de baixo do bloco. NULL é «não se disse», e a
     * grelha desenha as duas horas do costume (`DURACAO_PADRAO_MIN`).
     */
    `ALTER TABLE negociacoes ADD COLUMN duracaoMinutos SMALLINT NULL DEFAULT NULL`,
    // v-app (18-10-2026) — o trabalho no terreno, pela app do profissional.
    // Datas e não uma coluna de estado, como as de cima: «a caminho» e
    // «chegou» lêem-se de quando aconteceram. O ajuste no local é uma lista,
    // como as propostas e a prova — ver `ajuste-no-local.ts`.
    `ALTER TABLE negociacoes ADD COLUMN aCaminhoEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN chegouEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN ajustesJson LONGTEXT NULL DEFAULT NULL`,
    /*
     * O ÍNDICE QUE FALTAVA AO PAINEL DO PROFISSIONAL.
     *
     * A tabela tem `UNIQUE KEY (pedidoId, providerId)` — e um índice só serve
     * a partir da coluna da ESQUERDA. Uma consulta por `providerId` não o
     * podia usar, e varria a tabela inteira: de trinta em trinta segundos,
     * por cada painel de profissional aberto, contra um pool de cinco
     * ligações. Era isso que punha "Os meus trabalhos" a demorar.
     */
    `CREATE INDEX idx_negociacoes_provider ON negociacoes (providerId, updatedAt)`,
    /*
     * A TAXA FICA PRESA À NEGOCIAÇÃO — 15-09-2026.
     *
     * "Os campos das taxas da plataforma devem ser editáveis pelo admin e deve
     * mudar para todos correctamente."
     *
     * Não havia coluna nenhuma de taxa, e todos os números de dinheiro eram
     * calculados AO VIVO a partir das constantes — a carteira do profissional,
     * o total do cliente, e até os trabalhos já pagos. Tornar a percentagem
     * editável sem isto reescrevia o passado inteiro: o total ganho de cada
     * profissional, o que cada cliente pagou, e os números que já tinham ido
     * em factura.
     *
     * Gravam-se quando a negociação NASCE e nunca mais mudam. NULL quer dizer
     * "anterior a isto existir", e nesse caso valem as de origem (5 % e 6 %) —
     * ver `taxasDaNegociacao`. Não se faz backfill de propósito: um UPDATE em
     * massa numa tabela de dinheiro, para gravar o que a ausência já diz, é
     * risco sem ganho.
     */
    `ALTER TABLE negociacoes ADD COLUMN taxaCliente DECIMAL(6,4) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN taxaProfissional DECIMAL(6,4) NULL DEFAULT NULL`,
    /*
     * COMO O CLIENTE PAGA, congelado com as taxas — 21-09-2026.
     *
     * Nulo = «anterior a haver escolha» = na plataforma. Sem backfill, pela
     * mesma razão das taxas: uma linha antiga lê-se como o que ela era.
     *
     * ⚠️ O ACRÉSCIMO VAI EM EUROS NUMA COLUNA PRÓPRIA, e NUNCA dentro de
     * `taxaCliente`: essa é DECIMAL(6,4) e `taxaValida` rejeita em silêncio
     * tudo acima de `TAXA_MAXIMA` — um 5 escrito lá cai nas taxas de origem
     * sem erro nenhum e vira 5 %. Ver `forma-de-pagamento.ts`.
     */
    `ALTER TABLE negociacoes ADD COLUMN formaDePagamento VARCHAR(16) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN acrescimoPagamento DECIMAL(10,2) NULL DEFAULT NULL`,
    /*
     * O QUE FICOU DITO SOBRE O PAGAMENTO quando o trabalho se deu por feito —
     * 29-09-2026. Ver `pagamento-declarado.ts`.
     *
     * É uma DECLARAÇÃO e não um recebimento: não desbloqueia dinheiro nenhum.
     * Os Pagamentos mostram-na à frente do «Já recebemos», e é lá que se
     * confirma. Nulo = confirmado antes de haver esta pergunta.
     */
    `ALTER TABLE negociacoes ADD COLUMN pagamentoParaQue VARCHAR(16) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN pagamentoComo VARCHAR(20) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN pagamentoDeclaradoEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN pagamentoDeclaradoPor VARCHAR(120) NULL DEFAULT NULL`,
    /*
     * O ESTADO QUE O CANCELAMENTO APAGOU — 30-09-2026.
     *
     * «Esse pedido está nos cancelados por engano, como restauro ele?» — o
     * #320. Cancelar punha TODAS as negociações em «morta» sem deixar escrito
     * em que estado estava cada uma, e por isso não havia como voltar atrás.
     * Nulo = nunca foi encerrada por um cancelamento (ou já foi reposta).
     * Ver `reabrirPedidoCancelado`.
     */
    `ALTER TABLE negociacoes ADD COLUMN estadoAntesDeCancelar VARCHAR(30) NULL DEFAULT NULL`,
    /*
     * v8 (02-10-2026) — os trabalhos CLYON de valor fixo. Ver `oferta-clyon.ts`.
     *
     * `ofertaClyon` diz como a oferta chegou a ESTE profissional — «distribuida»
     * (a CLYON escolhe entre os que aceitarem) ou «directa» (só a ele: aceitar
     * fecha). Nulo = uma negociação como as outras. `atribuidaEm` é quando o
     * trabalho ficou dele — a escolha da CLYON, ou o aceitar de uma directa.
     */
    `ALTER TABLE negociacoes ADD COLUMN ofertaClyon VARCHAR(12) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN atribuidaEm DATETIME NULL DEFAULT NULL`,
    /*
     * v9 (21-10-2026) — sem factura. Ver `sem-factura.ts`. `taxasComFacturaJson`
     * guarda as taxas de antes, para «Com factura» as repor.
     */
    `ALTER TABLE negociacoes ADD COLUMN semFactura TINYINT NOT NULL DEFAULT 0`,
    `ALTER TABLE negociacoes ADD COLUMN taxasComFacturaJson VARCHAR(80) NULL DEFAULT NULL`,
    /*
     * v10 (25-10-2026, d19) — o motivo de um pagamento sem factura, escrito
     * onde se marca (Pagamentos) ou se declara (ao confirmar). Nulo por
     * omissão: os de antes ficam «sem motivo registado». Ver `lerMotivoSemFactura`.
     */
    `ALTER TABLE negociacoes ADD COLUMN motivoSemFactura VARCHAR(300) NULL DEFAULT NULL`,
    /*
     * v11 (28-10-2026, d4) — QUEM CONFIRMOU: «cliente», «clyon» ou «prazo». O
     * painel dizia «Confirmado pelo cliente» a todos. Nulo nos de antes: aí o
     * ecrã diz só «Confirmado». Ver `tituloDoConfirmado` (fim-do-trabalho.ts).
     */
    `ALTER TABLE negociacoes ADD COLUMN confirmadoPor VARCHAR(12) NULL DEFAULT NULL`,
    /*
     * v12 (28-10-2026, S11) — quando o CLIENTE viu esta proposta pela primeira
     * vez (app, página do link ou conta). Só para a medida do E2 (quanto tempo
     * leva a ver uma proposta); não muda a novidade. Ver `marcarVistoPeloCliente`.
     */
    `ALTER TABLE negociacoes ADD COLUMN vistoPeloClienteEm DATETIME NULL DEFAULT NULL`,
    /*
     * v13 (30-10-2026) — A VIAGEM ATÉ AO CLIENTE: «Estou próximo» entre o «a
     * caminho» e o «cheguei», e quando o CLIENTE confirmou que ele chegou. O
     * concluir só aparece com as duas confirmações. Ver viagem-ate-ao-cliente.ts.
     */
    `ALTER TABLE negociacoes ADD COLUMN proximoEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN chegadaConfirmadaEm DATETIME NULL DEFAULT NULL`,
    /*
     * v14 (31-10-2026) — AS HORAS DO TRABALHO POR HORA e os MATERIAIS da
     * proposta. O profissional marca o início e o fim (hora de Lisboa, gravada
     * em UTC), o site conta as horas faturadas (ao quarto de hora, para cima,
     * mínimo 3) e o total; o cliente confirma ou contesta; confirmadas, o
     * `valorAcordado` passa a ser o total e o valor por hora fica em
     * `valorPorHora`. Ver horas-do-trabalho.ts e materiais-da-proposta.ts.
     */
    `ALTER TABLE negociacoes ADD COLUMN valorPorHora DECIMAL(10,2) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN horasInicioEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN horasFimEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN horasMinutos SMALLINT NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN horasFaturadas DECIMAL(5,2) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN valorDasHoras DECIMAL(10,2) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN horasMarcadasEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN horasConfirmadasEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN horasConfirmadasPor VARCHAR(12) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN horasContestadasEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN horasContestacao VARCHAR(300) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN materiaisJson TEXT NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN materiaisUsadosJson TEXT NULL DEFAULT NULL`,
    /*
     * v15 (31-10-2026, d6) — DE ONDE VEM A AVALIAÇÃO: «cliente» ou «equipa»,
     * quem a gravou e, nas da equipa, como é que o cliente a deu. Nulas nas
     * de antes. Ver `origem-da-avaliacao.ts`.
     */
    `ALTER TABLE negociacoes ADD COLUMN avaliacaoOrigem VARCHAR(10) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN avaliadoPor VARCHAR(120) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN avaliacaoComoDisse VARCHAR(300) NULL DEFAULT NULL`,
    /*
     * v16 (04-11-2026, d10.3) — O CONTACTO DO CLIENTE NO MOMENTO DA AVALIAÇÃO:
     * 1 = verificado e diferente do do parceiro, 0 = não. O pedido é arquivado
     * ao fim do prazo e a prova ia com ele. Nula nas de antes. Ver
     * `avaliacao-que-conta.ts`.
     */
    `ALTER TABLE negociacoes ADD COLUMN avaliacaoContactoVerificado TINYINT NULL DEFAULT NULL`,
    /*
     * v17 (10-11-2026) — A MUDANÇA COM O PARCEIRO ESCOLHIDO PELO CLIENTE. A
     * tarifa dele congelada no momento da escolha (`congelarTarifa`, JSON), a
     * equipa escolhida (2 ou 3) e o prazo para responder (3 h entre as 9h e as
     * 20h de Lisboa). Nulas em todas as outras. Ver lista-de-parceiros-da-mudanca.ts.
     */
    `ALTER TABLE negociacoes ADD COLUMN tarifaCongeladaJson TEXT NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN pessoasEscolhidas TINYINT NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN prazoRespostaEm DATETIME NULL DEFAULT NULL`,
    /*
     * v18 (11-11-2026) — A FOLHA DA MUDANÇA (folha-da-mudanca.ts): a folha que o
     * parceiro enviou (pausas, pessoas, km, material e a conta pela tarifa
     * congelada), o histórico de cada edição, os lembretes ao cliente (2 h e
     * 24 h) e quando foi à Mesa como «Folha por confirmar» (48 h). Nulas em
     * todas as negociações que não são de uma mudança com a lista.
     */
    `ALTER TABLE negociacoes ADD COLUMN folhaJson LONGTEXT NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN folhaHistoricoJson LONGTEXT NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN folhaLembrete2hEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN folhaLembrete24hEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN folhaNaMesaEm DATETIME NULL DEFAULT NULL`,
    /*
     * v19 (11-11-2026) — O RASCUNHO DA FOLHA: o que o parceiro vai guardando
     * durante o dia (início, pausas, equipa, km e quantidades), antes de
     * enviar a folha. Não avisa ninguém e não conta para nada; enviar a folha
     * limpa-o. Nula em todas as outras.
     */
    `ALTER TABLE negociacoes ADD COLUMN folhaRascunhoJson TEXT NULL DEFAULT NULL`,
    /*
     * v20 (12-11-2026, d10) — O MODELO DE 15-11-2026 (`novo-modelo.ts`): o regime
     * de IVA do parceiro congelado quando o trabalho é contratado (a conta do
     * cliente não pode mudar a meio) e como o cliente escolheu pagar ao parceiro
     * (transferência, MB WAY ou dinheiro — `pagar-ao-parceiro.ts`). Nulas em
     * todas as negociações de antes, que seguem o modelo antigo.
     */
    `ALTER TABLE negociacoes ADD COLUMN regimeDoProfissional VARCHAR(10) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN pagarAoParceiroPor VARCHAR(20) NULL DEFAULT NULL`,
    /*
     * v21 (13-11-2026, d15) — O FECHO DO MODELO NOVO (`fecho-do-modelo-novo.ts`):
     * quando o cliente respondeu «Ainda não» à pergunta «O trabalho já foi
     * feito?», quando lhe foi o email, e o link desse email (só o hash, com
     * validade; serve só para responder a esta pergunta). Nulas em todas as
     * outras. Aditivas: nada se apaga.
     */
    `ALTER TABLE negociacoes ADD COLUMN fechoNaoEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN fechoEmailEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN fechoTokenHash VARCHAR(64) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN fechoTokenExpiraEm DATETIME NULL DEFAULT NULL`,
    `CREATE INDEX idx_negociacoes_fecho_token ON negociacoes (fechoTokenHash)`,
    /*
     * v22 (15-11-2026, d36) — QUANDO O TRABALHO FOI FEITO (`feito-em.ts`): o
     * instante em que foi dado por feito, ou o fim da folha num trabalho à
     * hora. Nula nas de antes (não se preenche — ver feito-em.ts). Aditiva.
     */
    `ALTER TABLE negociacoes ADD COLUMN feitoEm DATETIME NULL DEFAULT NULL`,
    /*
     * v23 (15-11-2026, d28) — QUANDO O CLIENTE CONTRATOU, no modelo de 15-11
     * (`dados-de-pagamento-mudados.ts`): para o bloco «Pagar a …» avisar se os
     * dados de pagamento do parceiro mudaram depois. Nula nas de antes (lê-se
     * então a abertura da negociação). Aditiva.
     */
    `ALTER TABLE negociacoes ADD COLUMN contratadaEm DATETIME NULL DEFAULT NULL`,
    /*
     * v24 (19-11-2026, d5) — OS DADOS DE PAGAMENTO CONFIRMADOS COM O PARCEIRO
     * (`dados-de-pagamento-por-confirmar.ts`): quando e quem carregou em
     * «Confirmei com o parceiro» na Mesa. Nulas = por confirmar. Aditivas.
     */
    `ALTER TABLE negociacoes ADD COLUMN dadosPagamentoConfirmadosEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN dadosPagamentoConfirmadosPor VARCHAR(120) NULL DEFAULT NULL`,
    /*
     * v25 (20-11-2026, d78) — O ACORDO FINAL COM O CLIENTE (`acordo-final.ts`):
     * o valor, sem IVA, que o cliente paga quando fica abaixo do que já se pagou
     * ao profissional (a CLYON suporta a diferença), e o motivo. Nulas = sem
     * acordo, a conta de sempre. Aditivas: nada se apaga.
     */
    `ALTER TABLE negociacoes ADD COLUMN acordoFinalCliente DECIMAL(10,2) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN acordoFinalMotivo VARCHAR(300) NULL DEFAULT NULL`,
    /*
     * v26 (21-11-2026, d82) — O CLIENTE PAGA À CLYON (`cliente-paga-a-clyon.ts`):
     * num Trabalho CLYON do modelo de 15-11, o administrador passa-o ao caminho
     * em que o cliente paga à CLYON e a CLYON paga ao profissional. Quando, por
     * quem e porquê; e o histórico das passagens e dos desfazer, com o antes e o
     * depois (nada se apaga). Nulas = o caminho de sempre. Aditivas.
     */
    `ALTER TABLE negociacoes ADD COLUMN clientePagaAClyonEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN clientePagaAClyonPor VARCHAR(120) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN clientePagaAClyonMotivo VARCHAR(300) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN clientePagaAClyonHistoricoJson TEXT NULL`,
    /*
     * v27 (23-11-2026, d3) — O PAGAMENTO AO PARCEIRO FICA REGISTADO
     * (`pagamento-registado.ts`): quando o cliente disse «Já paguei» e como
     * (transferência, MB WAY ou dinheiro), quando o parceiro disse «Sim, recebi»
     * e quando disse «Ainda não recebi». O «Pago» é só o `parceiroConfirmouEm`.
     * Datas em UTC. Nulas = por pagar. Aditivas: nada se apaga.
     */
    `ALTER TABLE negociacoes ADD COLUMN clienteDisseQuePagouEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN formaDita VARCHAR(20) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN parceiroConfirmouEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN parceiroNegouEm DATETIME NULL DEFAULT NULL`,
    /*
     * v28 (26-11-2026, d137) — A EMPRESA TIRADA DO TRABALHO (`tirar-a-empresa.ts`):
     * quando a equipa a tirou de um trabalho atribuído e ainda por fazer. A
     * negociação fica «morta»; com esta data não volta no «Voltar a oferecer a
     * todos» nem na distribuição (só escolhida à mão). Nula = nunca foi tirada.
     */
    `ALTER TABLE negociacoes ADD COLUMN retiradaEm DATETIME NULL DEFAULT NULL`,
    /*
     * v29 (27-11-2026, d144) — «ADICIONAR À MINHA AGENDA»: o dia (o
     * `dataCombinada`) que estava marcado quando o profissional pôs o trabalho
     * no calendário dele. Se o dia mudar depois, o botão diz-lhe «O dia mudou —
     * actualize na sua agenda» (`textos-da-agenda-do-profissional.ts`). Nula =
     * nunca o pôs. Em UTC, como o `dataCombinada`.
     */
    `ALTER TABLE negociacoes ADD COLUMN agendaAdicionadaPara DATETIME NULL DEFAULT NULL`,
    /*
     * v30 (01-12-2026, d188) — A CLYON ASSUME O IVA DA TAXA (`iva-da-taxa-assumido.ts`):
     * num trabalho do modelo de 15-11, o administrador marcou que a CLYON fica com o
     * IVA da taxa por sua conta; o parceiro passa só a taxa (`taxaAPassarAClyon`).
     * Quando, por quem e porquê. Nulas = a conta de sempre. Aditivas.
     */
    `ALTER TABLE negociacoes ADD COLUMN ivaDaTaxaAssumidoPelaClyonEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN ivaDaTaxaAssumidoPelaClyonPor VARCHAR(120) NULL DEFAULT NULL`,
    `ALTER TABLE negociacoes ADD COLUMN ivaDaTaxaAssumidoPelaClyonMotivo VARCHAR(300) NULL DEFAULT NULL`,
    /*
     * v31 (03-12-2026, d204) — AS HORAS EM VÁRIOS DIAS (`dias-das-horas.ts`): cada dia
     * com o início, o fim e a pausa (instantes ISO), quando quem fez o trabalho os
     * escreve. As colunas de sempre ficam com a soma (o 1.º início, o último fim, os
     * minutos trabalhados). Nula = um dia só, como antes. Aditiva.
     */
    `ALTER TABLE negociacoes ADD COLUMN horasDiasJson TEXT NULL DEFAULT NULL`,
  ];
  await correrMigracoes(pool, "negociacoes", colunas, "negociacoes");
  await alargarATaxaDoProfissional(pool);

  negociacoesEnsured = true;
  versaoDasNegociacoes = VERSAO_DAS_NEGOCIACOES;
}

export type NegociacaoNaBase = {
  id: number;
  /** Sem factura (21-10-2026) — ver `sem-factura.ts`. */
  semFactura?: number | null;
  pedidoId: number;
  providerId: number;
  acessoTokenHash: string;
  acessoTokenExpiraEm: Date | string | null;
  estado: string;
  valorAcordado: string | null;
  propostasJson: string | null;
  execucaoEnviadaEm?: Date | string | null;
  provaJson?: string | null;
  confirmadoEm?: Date | string | null;
  pagoEm?: Date | string | null;
  /** A comissão com que ESTA negociação nasceu. Nulas = as de origem. */
  taxaCliente?: string | number | null;
  taxaProfissional?: string | number | null;
  /**
   * Como o cliente paga — vem no `SELECT n.*` e faltava no tipo, e por isso
   * havia ecrãs que nunca o passavam adiante: o do pedido mostrava a conta de
   * quem paga pela plataforma a quem ia pagar em notas. Nula = na plataforma.
   */
  formaDePagamento?: string | null;
  acrescimoPagamento?: string | number | null;
  /**
   * Quando a negociação abriu. Decide o modelo do preço — com IVA incluído
   * desde `IVA_INCLUIDO_DESDE` — e se a carteira verifica o pagamento. Vem no
   * `SELECT n.*`; está no tipo para quem a lê não ter de adivinhar.
   */
  createdAt?: Date | string | null;
  /** Trabalho CLYON de valor fixo — ver `oferta-clyon.ts`. Vêm no `SELECT *`. */
  ofertaClyon?: string | null;
  atribuidaEm?: Date | string | null;
  /** As horas de um trabalho por hora e os materiais (v14, 31-10-2026). Vêm no `SELECT n.*`. */
  valorPorHora?: string | number | null;
  horasInicioEm?: Date | string | null;
  horasFimEm?: Date | string | null;
  horasMinutos?: number | string | null;
  horasFaturadas?: string | number | null;
  valorDasHoras?: string | number | null;
  horasMarcadasEm?: Date | string | null;
  horasConfirmadasEm?: Date | string | null;
  horasConfirmadasPor?: string | null;
  horasContestadasEm?: Date | string | null;
  horasContestacao?: string | null;
  /** d204: os dias das horas (JSON), ou nulo com um dia só. */
  horasDiasJson?: string | null;
  materiaisJson?: string | null;
  materiaisUsadosJson?: string | null;
  chegouEm?: Date | string | null;
};

/**
 * Mata todas as negociações de um pedido, para ele poder recomeçar.
 *
 * "Morta" e não apagada: o histórico de quem propôs o quê continua a existir
 * para quem for ver o pedido, e o registo permanente não fica com buracos.
 * As que voltarem a ser elegíveis são REPOSTAS a seguir, pela distribuição;
 * as que já não servirem — mudou o serviço, o profissional deixou de estar
 * no raio — ficam mortas e desaparecem do painel dele, que é o que se quer.
 *
 * Devolve quantas matou.
 */
/**
 * Cancelar um pedido: o cliente desistiu e o trabalho não vai acontecer.
 *
 * O #225 foi isto. Duas propostas na mesa, 250 € e 350 €, e o Sr. Valter a
 * responder pelo WhatsApp: "obtivemos mais algumas ofertas, das quais pelo
 * menos uma é mais competitiva". Não havia forma de o dizer ao sistema. O
 * pedido ficava na mesa como se ainda houvesse alguém a decidir, e o
 * profissional que lá tinha uma proposta continuava à espera de uma resposta
 * que nunca ia chegar.
 *
 * Cancelar NÃO É APAGAR. O pedido fica, o histórico fica, o registo permanente
 * fica — no dia em que alguém perguntar o que aconteceu ao #225, a resposta
 * existe. O que muda é o estado e o fim das negociações vivas.
 *
 * Devolve quantas negociações encerrou, ou `null` se o pedido não existe.
 */
export async function cancelarPedido(
  pedidoId: number,
  /** d94: o motivo que vai na notificação a cada profissional («Pedido #N cancelado — motivo»). */
  opcoes: {
    motivo?: string | null;
    /** d203: quem cancelou, a escolha da lista do fecho e se o cliente já foi avisado por quem chama (`avisarTodosDoCancelamento`). */
    porQuem?: "cliente" | "clyon";
    chaveDoMotivo?: string | null;
    clienteJaAvisado?: boolean;
  } = {},
): Promise<{ encerradas: number } | null> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return null;

  const [linhas] = (await pool.execute(
    "SELECT id FROM simulatorOrders WHERE id = ? LIMIT 1",
    [pedidoId],
  )) as [Array<{ id: number }>, unknown];
  if (!linhas[0]) return null;

  // Mortas, e não "desistidas": desistir é um acto de uma das partes, com
  // consequências entre elas. Aqui não desistiu ninguém — o trabalho deixou
  // de existir, e as negociações vão com ele.
  //
  // COM MEMÓRIA, desde 30-09-2026: cada uma guarda o estado em que estava, e
  // o pedido guarda o dele. Um cancelamento por engano passa a ter volta —
  // ver `reabrirPedidoCancelado`.
  //
  // PELA FUNÇÃO ÚNICA DO FIM DO PEDIDO — d94 (23-11-2026): fecha-as («tudo»,
  // com a memória), grava o estado do pedido e só depois deixa a cada
  // profissional envolvido a notificação «Pedido #N cancelado — motivo».
  const { fimDoPedido } = await import("./fim-do-pedido-na-base");
  const { encerradas } = await fimDoPedido(pedidoId, {
    fim: "cancelado",
    como: "tudo",
    motivo: opcoes.motivo ?? null,
    porQuem: opcoes.porQuem,
    chaveDoMotivo: opcoes.chaveDoMotivo ?? null,
    clienteJaAvisado: opcoes.clienteJaAvisado,
    depoisDeFechar: async () => {
      try {
        await pool.execute(
          "UPDATE simulatorOrders SET statusAntesDeCancelar = status WHERE id = ? AND status <> 'cancelado'",
          [pedidoId],
        );
      } catch (e) {
        // Mesmo princípio: sem a memória, cancela-se na mesma.
        console.error("[cancelarPedido] sem memória do estado do pedido:", e);
      }
      await pool.execute(
        "UPDATE simulatorOrders SET status = 'cancelado', updatedAt = NOW() WHERE id = ?",
        [pedidoId],
      );
    },
  });
  await fecharPagamentosAbertosDoPedido(pedidoId, "cancelado");
  // d130: o parceiro reservado à espera do sim do cliente é avisado de que não avança.
  try {
    const { largarAReserva } = await import("./sim-do-cliente-na-base");
    await largarAReserva(pedidoId, "cancelado", { quem: null, por: null });
  } catch (e) {
    console.error("[cancelarPedido] a reserva do valor fixo:", e);
  }
  return { encerradas };
}

/**
 * OS PAGAMENTOS ABERTOS FECHAM COM O PEDIDO — 02-11-2026. Cancelar, arquivar
 * ou rejeitar um pedido fecha as referências e os MB WAY ainda pendentes (ver
 * `fecharPagamentosDoPedido`). Nunca rebenta: o pedido fecha na mesma, e a
 * conferência de hora a hora apanha o que aqui falhar.
 */
export async function fecharPagamentosAbertosDoPedido(pedidoId: number, estadoDoPedido: string): Promise<void> {
  try {
    const [{ fecharPagamentosDoPedido }, { motivoDoPedidoFechado }] = await Promise.all([
      import("./pagamentos-na-base"),
      import("./conferir-o-pagamento"),
    ]);
    await fecharPagamentosDoPedido(pedidoId, motivoDoPedidoFechado(estadoDoPedido));
  } catch (e) {
    console.error("[pagamentos] não fechou os pagamentos do pedido", pedidoId, e);
  }
}

/**
 * DESFAZER UM CANCELAMENTO — 30-09-2026.
 *
 * «Esse pedido está nos cancelados por engano, como restauro ele?» — o #320,
 * com nove profissionais e três propostas. Cancelar era a única acção do
 * backoffice sem volta: o pedido mudava de estado e TODAS as negociações iam
 * para «morta», sem ficar escrito em que estado estava cada uma.
 *
 * Desde hoje o cancelamento guarda essa memória (`estadoAntesDeCancelar`,
 * `statusAntesDeCancelar`) e isto repõe-na tal e qual. Os cancelados antes
 * disso não a têm, e reconstroem-se a partir do que ficou gravado: a hora do
 * cancelamento e as recusas no registo permanente, e as propostas de cada
 * negociação. A regra está em `oQueReabrir`, em `cancelamento.ts`, com
 * testes.
 *
 * AS PROPOSTAS NUNCA SAÍRAM DE LÁ — o cancelamento só mudou a palavra do
 * estado —, por isso reabrir devolve-as como estavam, pendentes incluídas.
 *
 * NÃO AVISA NINGUÉM, como cancelar também não avisa: um engano desfeito em
 * silêncio é o melhor desfecho para quem nem chegou a dar por ele.
 */
export async function reabrirPedidoCancelado(pedidoId: number): Promise<
  | {
      ok: true;
      reabertas: Array<{ negociacaoId: number; profissionalNome: string; estado: string }>;
      statusDeVolta: string;
      /** Verdadeiro quando o cancelamento é anterior à memória, e o estado foi deduzido. */
      reconstruido: boolean;
    }
  | { ok: false; porque: "nao_existe" | "nao_esta_cancelado" }
> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [pedidos] = (await pool.execute(
    "SELECT status, statusAntesDeCancelar, assignedToId FROM simulatorOrders WHERE id = ? LIMIT 1",
    [pedidoId],
  )) as [
    Array<{ status: string | null; statusAntesDeCancelar: string | null; assignedToId: number | null }>,
    unknown,
  ];
  const pedido = pedidos[0];
  if (!pedido) return { ok: false, porque: "nao_existe" };
  if (pedido.status !== "cancelado") return { ok: false, porque: "nao_esta_cancelado" };

  const [mortas] = (await pool.execute(
    `SELECT n.id, n.estadoAntesDeCancelar, n.valorAcordado, n.propostasJson,
            n.execucaoEnviadaEm, n.confirmadoEm, n.dataCombinada, n.updatedAt,
            pr.name AS profissionalNome
       FROM negociacoes n
       LEFT JOIN providers pr ON pr.id = n.providerId
      WHERE n.pedidoId = ? AND n.estado = 'morta'`,
    [pedidoId],
  )) as [Array<Record<string, unknown>>, unknown];

  const gravadas = mortas.filter(
    (n) => typeof n.estadoAntesDeCancelar === "string" && n.estadoAntesDeCancelar !== "",
  );
  const reconstruido = gravadas.length === 0;

  let alvo: Array<{ id: number; estado: string }>;
  if (!reconstruido) {
    alvo = gravadas.map((n) => ({
      id: Number(n.id),
      estado: estadoRepostoValido(String(n.estadoAntesDeCancelar)),
    }));
  } else {
    /*
     * CANCELADO ANTES DE HAVER MEMÓRIA — reconstrói-se.
     *
     * QUAIS: as que o cancelamento encerrou. Uma negociação que já estava
     * morta antes (perdeu para outro profissional) não pode voltar; o sinal é
     * a hora — o cancelamento mexeu nelas, e `updatedAt` mudou nesse
     * instante. A hora do cancelamento está no registo permanente. Sem ela,
     * vão todas, e a lista que se devolve diz quais foram.
     *
     * COMO: as recusas que ficaram no registo voltam a recusas; o resto
     * decide-se pelas propostas. Ver `oQueReabrir`.
     */
    let quando: Date | null = null;
    const desistiram = new Set<number>();
    try {
      const [r] = (await pool.execute(
        `SELECT MAX(ocorridoEm) AS quando FROM registoPermanente
          WHERE pedidoId = ? AND acontecimento = 'pedido_cancelado'`,
        [pedidoId],
      )) as [Array<{ quando: Date | string | null }>, unknown];
      quando = r[0]?.quando ? new Date(r[0].quando) : null;
      const [d] = (await pool.execute(
        `SELECT DISTINCT negociacaoId FROM registoPermanente
          WHERE pedidoId = ? AND acontecimento = 'negociacao_desistida' AND negociacaoId IS NOT NULL`,
        [pedidoId],
      )) as [Array<{ negociacaoId: number }>, unknown];
      for (const x of d) desistiram.add(Number(x.negociacaoId));
    } catch (e) {
      console.error("[reabrirPedidoCancelado] registo ilegível, vão todas:", e);
    }
    // Cinco minutos de folga: o registo escreve-se DEPOIS de as negociações
    // mudarem, e o relógio das duas tabelas é o mesmo servidor.
    const candidatas = mortas.filter(
      (n) =>
        !quando ||
        (n.updatedAt != null && new Date(n.updatedAt as string).getTime() >= quando.getTime() - 5 * 60_000),
    );
    alvo = oQueReabrir(
      candidatas.map((n) => ({
        id: Number(n.id),
        valorAcordado: n.valorAcordado,
        propostasJson: (n.propostasJson as string | null) ?? null,
        execucaoEnviadaEm: n.execucaoEnviadaEm,
        confirmadoEm: n.confirmadoEm,
        dataCombinada: n.dataCombinada,
        desistiu: desistiram.has(Number(n.id)),
      })),
    );
  }

  for (const a of alvo) {
    await pool.execute(
      "UPDATE negociacoes SET estado = ?, estadoAntesDeCancelar = NULL WHERE id = ? AND estado = 'morta'",
      [a.estado, a.id],
    );
  }

  /*
   * O PEDIDO VOLTA AO ESTADO EM QUE ESTAVA — ou, sem memória, ao de quem o
   * tem: «atribuído» se alguém o assumiu, «por atribuir» se não. Nenhum dos
   * dois muda o bloco da mesa: esse lê-se das negociações.
   */
  const statusDeVolta =
    pedido.statusAntesDeCancelar && pedido.statusAntesDeCancelar !== "cancelado"
      ? pedido.statusAntesDeCancelar
      : Number(pedido.assignedToId) > 0
        ? "atribuido"
        : "sem_assistente";
  await pool.execute(
    `UPDATE simulatorOrders SET status = ?, statusAntesDeCancelar = NULL, updatedAt = NOW()
      WHERE id = ? AND status = 'cancelado'`,
    [statusDeVolta, pedidoId],
  );
  // d94: o pedido voltou — um cancelamento a seguir volta a avisar.
  await (await import("./fim-do-pedido-na-base")).esquecerFimDoPedido(pedidoId);

  const nomes = new Map(mortas.map((n) => [Number(n.id), String(n.profissionalNome ?? "")]));
  return {
    ok: true,
    reabertas: alvo.map((a) => ({
      negociacaoId: a.id,
      profissionalNome: nomes.get(a.id) ?? "",
      estado: a.estado,
    })),
    statusDeVolta,
    reconstruido,
  };
}

/**
 * RESTAURAR UM PEDIDO ARRUMADO — 16-10-2026.
 *
 * *«Coloque a opção de restaurar pedido cancelado.»* — nos Trabalhos CLYON,
 * cujo separador «Cancelados» junta os cancelados, os arquivados e os
 * rejeitados: saíram todos dos profissionais (`pedido-arrumado.ts`).
 *
 *   · Cancelado volta por `reabrirPedidoCancelado`: cada negociação ao
 *     estado em que estava, ou deduzido, nos cancelamentos sem memória.
 *   · Arquivado ou rejeitado volta ao estado de quem o tem — «atribuído» se
 *     alguém o assumiu, «por atribuir» se não — e as negociações que o
 *     arquivo encerrou voltam como estavam
 *     (`reabrirNegociacoesDeUmPedidoArrumado`). Pela base e não por
 *     `updateSimulatorOrder`: esse manda ao cliente o email da mudança de
 *     estado, e restaurar não é notícia para o cliente.
 *
 * Não avisa ninguém: quem chama é que sabe a quem dizer que voltou.
 */
export async function restaurarPedidoArrumado(pedidoId: number): Promise<
  | { ok: true; estadoAntes: string; statusDeVolta: string; reconstruido: boolean }
  | { ok: false; porque: "nao_existe" | "nao_esta_arrumado" }
> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT status, assignedToId FROM simulatorOrders WHERE id = ? LIMIT 1",
    [pedidoId],
  )) as [Array<{ status: string | null; assignedToId: number | null }>, unknown];
  const p = linhas[0];
  if (!p) return { ok: false, porque: "nao_existe" };
  const estadoAntes = String(p.status ?? "");

  if (estadoAntes === "cancelado") {
    const r = await reabrirPedidoCancelado(pedidoId);
    if (!r.ok) return { ok: false, porque: r.porque === "nao_existe" ? "nao_existe" : "nao_esta_arrumado" };
    return { ok: true, estadoAntes, statusDeVolta: r.statusDeVolta, reconstruido: r.reconstruido };
  }
  if (!pedidoArrumado(estadoAntes)) return { ok: false, porque: "nao_esta_arrumado" };

  const statusDeVolta = Number(p.assignedToId) > 0 ? "atribuido" : "sem_assistente";
  const [r] = (await pool.execute(
    "UPDATE simulatorOrders SET status = ?, updatedAt = NOW() WHERE id = ? AND status = ?",
    [statusDeVolta, pedidoId, estadoAntes],
  )) as [{ affectedRows?: number }, unknown];
  if (Number(r?.affectedRows ?? 0) === 0) return { ok: false, porque: "nao_esta_arrumado" };
  await reabrirNegociacoesDeUmPedidoArrumado(pedidoId);
  // d94: o pedido voltou — um arquivo a seguir volta a avisar.
  await (await import("./fim-do-pedido-na-base")).esquecerFimDoPedido(pedidoId);
  return { ok: true, estadoAntes, statusDeVolta, reconstruido: false };
}

/** Só estados a que uma negociação viva pode voltar. Outra coisa qualquer lê-se como «aberta». */
function estadoRepostoValido(estado: string): string {
  return ["aberta", "aguarda_contratacao", "acordada", "desistida"].includes(estado)
    ? estado
    : "aberta";
}

/**
 * Marca um trabalho como aberto pelo profissional — a primeira vez, e só ela.
 *
 * `IS NULL` no WHERE de propósito: o que interessa é QUANDO ele o viu pela
 * primeira vez, não a última. Reescrever a data a cada abertura faria um
 * trabalho lido há uma semana parecer acabado de ler.
 *
 * O providerId no WHERE não é zelo a mais: sem ele, um id de negociação
 * adivinhado deixava marcar como visto o trabalho de outra pessoa.
 */
export async function marcarTrabalhoComoAberto(
  negociacaoId: number,
  providerId: number,
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return false;
  const [r] = (await pool.execute(
    `UPDATE negociacoes SET abertoProfissionalEm = NOW()
      WHERE id = ? AND providerId = ? AND abertoProfissionalEm IS NULL`,
    [negociacaoId, providerId],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0) > 0;
}

export async function matarNegociacoesDoPedido(
  pedidoId: number,
  /**
   * Guardar em `estadoAntesDeCancelar` o estado de cada uma antes de a matar.
   * Só o cancelamento o pede: é o único encerramento que se pode querer
   * desfazer. O «recomeçar do zero» mata para logo a seguir repor.
   */
  opcoes: { lembrarOEstado?: boolean } = {},
): Promise<number> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return 0;
  const semMemoria = "UPDATE negociacoes SET estado = 'morta' WHERE pedidoId = ? AND estado <> 'morta'";
  if (opcoes.lembrarOEstado) {
    try {
      const [r] = (await pool.execute(
        // O estado de antes lê-se ANTES de se escrever «morta»: o MySQL aplica
        // as atribuições da esquerda para a direita.
        "UPDATE negociacoes SET estadoAntesDeCancelar = estado, estado = 'morta' WHERE pedidoId = ? AND estado <> 'morta'",
        [pedidoId],
      )) as [{ affectedRows?: number }, unknown];
      return Number(r?.affectedRows ?? 0);
    } catch (e) {
      // A memória é um extra. Uma coluna que ainda não chegou à base não pode
      // impedir ninguém de cancelar: cancela-se como antes, sem ela.
      console.error("[matarNegociacoesDoPedido] sem memória do estado:", e);
    }
  }
  const [r] = (await pool.execute(semMemoria, [pedidoId])) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0);
}

/**
 * UM PEDIDO ARQUIVADO OU CANCELADO SAI DOS PROFISSIONAIS — 08-10-2026.
 *
 * Encerra as negociações que ainda estão por fazer (`aindaPorFazer`, em
 * `pedido-arrumado.ts`): passam a «morta» e o profissional vê-as nos
 * Recusados. Guarda o estado de cada uma, como o cancelamento, para o pedido
 * poder voltar do arquivo tal como estava. O que já foi feito, confirmado ou
 * pago não se toca: é dinheiro dele.
 *
 * Devolve quantas encerrou.
 */
export async function fecharNegociacoesDeUmPedidoArrumado(pedidoId: number): Promise<number> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return 0;
  const onde = `WHERE pedidoId = ? AND ${aindaPorFazerSql()}`;
  try {
    const [r] = (await pool.execute(
      // O estado de antes lê-se ANTES de se escrever «morta» (esquerda para a direita).
      `UPDATE negociacoes SET estadoAntesDeCancelar = estado, estado = 'morta' ${onde}`,
      [pedidoId],
    )) as [{ affectedRows?: number }, unknown];
    return Number(r?.affectedRows ?? 0);
  } catch (e) {
    // Sem a coluna da memória, encerra-se na mesma.
    console.error("[fecharNegociacoesDeUmPedidoArrumado] sem memória do estado:", e);
  }
  const [r] = (await pool.execute(`UPDATE negociacoes SET estado = 'morta' ${onde}`, [pedidoId])) as [
    { affectedRows?: number },
    unknown,
  ];
  return Number(r?.affectedRows ?? 0);
}

/**
 * O PEDIDO SAIU DO ARQUIVO — as negociações que o arquivo encerrou voltam ao
 * estado em que estavam. Só as que têm a memória: uma que já estava morta
 * antes (perdeu para outro profissional) não tem, e fica como está.
 *
 * Um cancelamento desfeito pelo botão «Reabrir» passa por
 * `reabrirPedidoCancelado`, que faz o mesmo e ainda reconstrói os antigos.
 */
export async function reabrirNegociacoesDeUmPedidoArrumado(pedidoId: number): Promise<number> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return 0;
  const [r] = (await pool.execute(
    `UPDATE negociacoes SET estado = estadoAntesDeCancelar, estadoAntesDeCancelar = NULL
      WHERE pedidoId = ? AND estado = 'morta'
        AND estadoAntesDeCancelar IN ('aberta', 'aguarda_contratacao', 'acordada', 'desistida')`,
    [pedidoId],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0);
}

export async function criarNegociacao(
  dados: {
    pedidoId: number;
    providerId: number;
    acessoTokenHash: string;
    acessoTokenExpiraEm: Date;
    propostasJson: string;
    /**
     * Como o cliente escolheu pagar. Decide as taxas que ESTA negociação grava
     * e o acréscimo — em dinheiro, a comissão do profissional passa para a taxa
     * do cliente e ele fica a zero. Em falta, a forma de sempre.
     */
    formaDePagamento?: FormaDePagamento;
    /**
     * UM TRABALHO CLYON DE VALOR FIXO — 02-10-2026. As taxas são as da oferta
     * (zero: o valor fixo é o que ele recebe) e não as de hoje, e fica escrito
     * como lhe chegou. Ver `oferta-clyon.ts`.
     */
    oferta?: { modo: "distribuida" | "directa"; taxas: { cliente: number; profissional: number } };
    /**
     * A MUDANÇA COM O PARCEIRO ESCOLHIDO PELO CLIENTE — 10-11-2026. A tarifa
     * dele congelada (JSON de `congelarTarifa`), a equipa escolhida, o prazo
     * para responder e as taxas da mudança (a da plataforma só do lado dele).
     * Só no INSERT: uma negociação que já existia não é reescrita por aqui.
     */
    mudanca?: {
      tarifaCongeladaJson: string;
      pessoas: 2 | 3;
      prazoRespostaEm: Date;
      taxas: { cliente: number; profissional: number };
    };
  },
  /**
   * Recomeçar do zero: se já houver negociação com este profissional, ela é
   * REPOSTA em vez de mantida — estado, propostas, valor acordado e o token
   * de acesso, tudo de novo.
   *
   * Existe porque um pedido registado com o valor errado fica encalhado: o
   * profissional aceita os 121 € que saíram por engano, o cliente só tem 30,
   * e corrigir o valor não muda nada do que já foi proposto. Sem isto, a
   * única saída era desistir de cada negociação à mão e o pedido morria com
   * elas.
   */
  { reabrir = false }: { reabrir?: boolean } = {},
): Promise<number> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  // Se o pedido for redistribuído ao mesmo profissional, não se cria outra
  // negociação nem se apaga a que existe — o histórico de propostas dele é o
  // que dá sentido ao estado actual.
  const aoRepetir = reabrir
    ? `id = LAST_INSERT_ID(id),
       estado = 'aberta', valorAcordado = NULL,
       propostasJson = VALUES(propostasJson),
       acessoTokenHash = VALUES(acessoTokenHash),
       acessoTokenExpiraEm = VALUES(acessoTokenExpiraEm),
       execucaoEnviadaEm = NULL, provaJson = NULL, feitoEm = NULL,
       aCaminhoEm = NULL, proximoEm = NULL, chegouEm = NULL, chegadaConfirmadaEm = NULL, ajustesJson = NULL,
       valorPorHora = NULL, horasInicioEm = NULL, horasFimEm = NULL, horasMinutos = NULL, horasFaturadas = NULL, valorDasHoras = NULL, horasMarcadasEm = NULL, horasConfirmadasEm = NULL, horasConfirmadasPor = NULL, horasContestadasEm = NULL, horasContestacao = NULL, horasDiasJson = NULL, materiaisUsadosJson = NULL, materiaisJson = NULL,
       folhaJson = NULL, folhaHistoricoJson = NULL, folhaLembrete2hEm = NULL, folhaLembrete24hEm = NULL, folhaNaMesaEm = NULL, folhaRascunhoJson = NULL,
       confirmadoEm = NULL, pagoEm = NULL,
       estrelas = NULL, comentario = NULL, avaliadoEm = NULL,
       avaliacaoOrigem = NULL, avaliadoPor = NULL, avaliacaoComoDisse = NULL,
       arquivadoProfissionalEm = NULL,
       createdAt = CURRENT_TIMESTAMP,
       taxaCliente = VALUES(taxaCliente),
       taxaProfissional = VALUES(taxaProfissional),
       formaDePagamento = VALUES(formaDePagamento),
       acrescimoPagamento = VALUES(acrescimoPagamento),
       ofertaClyon = VALUES(ofertaClyon),
       id = LAST_INSERT_ID(id)`
    : `id = LAST_INSERT_ID(id)`;
  // `id = LAST_INSERT_ID(id)` nos dois ramos (18-10-2026): sem ele, reabrir
  // devolvia um insertId sem sentido, e o aviso no telemóvel levava o número
  // errado do trabalho. Não muda nenhum dado.
  /*
   * REABRIR TAMBÉM RENOVA A TAXA, e é a única linha daquele UPDATE que mexe em
   * dinheiro. Reabrir substitui as propostas todas: o que o cliente tinha visto
   * deixa de existir por decisão de quem reabriu, e não há promessa a proteger.
   * Uma negociação reaberta é uma negociação a nascer outra vez.
   *
   * E POR ISSO RENOVA TAMBÉM A DATA DE NASCIMENTO — 01-10-2026. O `createdAt`
   * decide o modelo do preço (`IVA_INCLUIDO_DESDE`, em `iva-incluido.ts`) e se
   * a carteira verifica o pagamento (`VERIFICAR_PAGAMENTO_DESDE`). As taxas e
   * a forma gravadas aqui são as de HOJE — em dinheiro, as do modelo de hoje —,
   * e uma linha com taxas de hoje e data de antes do corte lia-se no modelo
   * errado: o cliente via o preço sem IVA de uma negociação gravada para o
   * receber com IVA, e o profissional ficava com uma dívida que ninguém criou.
   */

  /*
   * A TAXA QUE ESTA NEGOCIAÇÃO VAI TER PARA SEMPRE.
   *
   * Grava-se no nascimento e não se lhe toca mais. É o que permite mudar a
   * percentagem no backoffice sem reescrever o que já foi prometido: nem a
   * proposta que o cliente recebeu no WhatsApp, nem a carteira do
   * profissional, nem uma factura já emitida.
   */
  /*
   * E A FORMA DE PAGAMENTO DECIDE AS TAXAS — 21-09-2026.
   *
   * Em dinheiro, o profissional recebe o acordado inteiro em mão e a CLYON
   * cobra os dois lados ao cliente: `taxasParaAForma` transforma as taxas de
   * hoje em `cliente: 0.11, profissional: 0` antes de as gravar. A partir
   * daqui ninguém precisa de saber que houve dinheiro — a conta, a carteira e
   * as facturas seguem as taxas gravadas, como sempre seguiram.
   */
  const forma = lerForma(dados.formaDePagamento);
  /*
   * O MODELO DE HOJE — a negociação nasce agora, e em dinheiro as taxas que
   * grava dependem dele (`taxasParaAForma`). 01-10-2026.
   */
  const taxas = dados.oferta
    ? dados.oferta.taxas
    : dados.mudanca
      ? taxasParaAForma(forma, dados.mudanca.taxas, modeloDeHoje())
      : taxasParaAForma(forma, await taxasParaUmaNegociacaoNova(dados.pedidoId), modeloDeHoje());
  // Numa oferta não há acréscimo nenhum: o valor fixo é o valor, e acabou.
  const acrescimo = dados.oferta ? 0 : acrescimoDaForma(forma);

  // As colunas da mudança só entram quando há mudança: as outras negociações
  // não dependem de a migração v17 ter corrido.
  const daMudanca = dados.mudanca
    ? {
        colunas: "tarifaCongeladaJson, pessoasEscolhidas, prazoRespostaEm, ",
        marcas: "?, ?, ?, ",
        valores: [dados.mudanca.tarifaCongeladaJson, dados.mudanca.pessoas, dados.mudanca.prazoRespostaEm],
      }
    : { colunas: "", marcas: "", valores: [] as Array<string | number | Date> };
  const [res] = await pool.execute(
    `INSERT INTO negociacoes
       (${daMudanca.colunas}pedidoId, providerId, acessoTokenHash, acessoTokenExpiraEm, propostasJson, ofertaClyon,
        taxaCliente, taxaProfissional, formaDePagamento, acrescimoPagamento)
     VALUES (${daMudanca.marcas}?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE ${aoRepetir}`,
    [
      ...daMudanca.valores,
      dados.pedidoId,
      dados.providerId,
      dados.acessoTokenHash,
      dados.acessoTokenExpiraEm,
      dados.propostasJson,
      dados.oferta?.modo ?? null,
      taxas.cliente,
      taxas.profissional,
      forma,
      acrescimo > 0 ? acrescimo : null,
    ],
  ) as any[];

  return Number(res.insertId);
}

export async function negociacaoPorTokenHash(
  hash: string,
): Promise<NegociacaoNaBase | undefined> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = await pool.execute(
    "SELECT * FROM negociacoes WHERE acessoTokenHash = ? LIMIT 1",
    [hash],
  ) as any[];
  // d101 (24-11-2026): com o interruptor «Reserva do valor único» desligado, a reserva gravada não conta.
  return (await (await import("./reserva-na-base")).semAReservaSeDesligada(rows as NegociacaoNaBase[]))[0];
}

export async function negociacoesDoPedido(pedidoId: number): Promise<
  Array<
    NegociacaoNaBase & {
      profissionalNome: string;
      profissionalTelefone: string | null;
      emiteFatura: number;
      regimeIva: string;
      guiaVerificadaEm: Date | null;
    }
  >
> {
  await ensureNegociacoesTable();
  // As confirmações do «verificado» vivem em providers (01-11-2026).
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = await pool.execute(
    // O telefone sai da consulta mas só chega ao ecrã depois de contratado —
    // quem decide isso é quem monta a resposta, não esta função.
    `SELECT n.*, p.name AS profissionalNome, p.phone AS profissionalTelefone,
            p.emiteFatura, p.regimeIva, p.guiaVerificadaEm,
            p.regimeIvaConfirmadoEm, p.emiteGuiaTransporte,
            -- A transição de 7 dias da guia (d10 v2, 04-11-2026): o estado e quando foi aprovado.
            p.estado AS profissionalEstado, p.aprovadoEm,
            ${SQL_DO_VERIFICADO} AS parceiroVerificado
       FROM negociacoes n
       JOIN providers p ON p.id = n.providerId
      WHERE n.pedidoId = ?
      ORDER BY n.updatedAt DESC`,
    [pedidoId],
  ) as any[];
  // d101 (24-11-2026): com o interruptor «Reserva do valor único» desligado, a reserva gravada não conta.
  return (await import("./reserva-na-base")).semAReservaSeDesligada(rows as any[]);
}

/**
 * Arruma ou desarruma um trabalho na lista de quem o pediu.
 *
 * Só mexe na coluna do LADO que pediu. Arquivar é arrumação de quem o faz, e
 * não um estado do trabalho: um profissional a tirar da vista uma negociação
 * que perdeu há três meses não pode mexer no que o cliente vê.
 *
 * Verifica que a negociação é mesmo dele antes de escrever. Sem essa condição
 * no WHERE, um id trocado no corpo do pedido arquivava o trabalho de outra
 * pessoa — e ela só daria por isso quando fosse procurá-lo e não o
 * encontrasse.
 */
export async function arquivarNegociacao(
  negociacaoId: number,
  quem: { providerId: number } | { clienteEmail: string },
  arquivar: boolean,
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const quando = arquivar ? toMySQLDateTime() : null;

  if ("providerId" in quem) {
    const [r] = (await pool.execute(
      `UPDATE negociacoes SET arquivadoProfissionalEm = ?
        WHERE id = ? AND providerId = ?`,
      [quando, negociacaoId, quem.providerId],
    )) as any[];
    return Number(r?.affectedRows ?? 0) > 0;
  }

  // Do lado do cliente a ligação é pelo pedido, que é onde o email vive.
  const [r] = (await pool.execute(
    `UPDATE negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId
        SET n.arquivadoClienteEm = ?
      WHERE n.id = ? AND o.contactEmail = ?`,
    [quando, negociacaoId, quem.clienteEmail.trim().toLowerCase()],
  )) as any[];
  return Number(r?.affectedRows ?? 0) > 0;
}

/** O que `gravarNegociacao` devolve: gravou (e quantas outras fechou), ou alguém decidiu primeiro. */
export type NegociacaoGravada = { ok: true; encerradas: number } | { ok: false; porque: "ja_decidido" };

/**
 * GRAVA O QUE O MOTOR DECIDIU — e, desde 10-11-2026 (d26), só se ninguém
 * decidiu primeiro.
 *
 * Cada porta lê a negociação, passa-a pelo motor e grava o resultado. Entre
 * ler e gravar cabe outra pessoa: o cliente a contratar um parceiro enquanto a
 * equipa, em nome dele, contrata outro — e cada um fechava a sua proposta e
 * matava a do outro, ou ficavam dois contratados no mesmo pedido.
 *
 * Com `seAinda` (o estado que a porta leu, e o pedido):
 *
 *   · a escrita leva a condição — `WHERE estado = o que se leu`. Se a linha já
 *     não está assim, não grava e devolve `ja_decidido`;
 *   · um FECHO (`acordada`) faz-se numa só transacção: prende o pedido e as
 *     suas negociações (a mesma ordem de `atribuirOfertaClyon`), recusa se
 *     outra já está contratada, grava esta e encerra as restantes. Quem chega
 *     em segundo espera pela tranca e encontra o trabalho já entregue.
 *
 * Sem `seAinda` grava como sempre (a redistribuição e as contrapropostas da
 * conversa, que não fecham nada).
 */
export async function gravarNegociacao(
  id: number,
  dados: { estado: string; valorAcordado: number | null; propostasJson: string },
  seAinda?: { estado: string; pedidoId: number },
): Promise<NegociacaoGravada> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const r = await gravarNegociacaoSemOPrecisaInfo(pool, id, dados, seAinda);
  // d146b: contratado — as perguntas da Vitória aos parceiros deste pedido (d97, as datas da d136) fecham logo.
  if (r.ok && seAinda && dados.estado === "acordada") {
    await import("./vitoria-agente/perguntas-fecham-com-o-pedido").then((m) => m.fecharAsPerguntasDoPedido(seAinda.pedidoId, "contratado")).catch(() => 0);
    // d197-F1: o diário de eventos do pedido (quem fez fica «sistema»: a porta não sabe quem carregou).
    await import("./pedido-eventos").then((m) => m.registarEventoDoPedido(seAinda.pedidoId, "adjudicado", "sistema")).catch(() => 0);
  }
  // d110: a primeira resposta de um parceiro tira o pedido de «precisa info».
  if (r.ok && eRespostaDeParceiro(dados)) await sairDoPrecisaInfoPelaNegociacao(id, "proposta").catch(() => {});
  return r;
}

async function gravarNegociacaoSemOPrecisaInfo(
  pool: mysql.Pool,
  id: number,
  dados: { estado: string; valorAcordado: number | null; propostasJson: string },
  seAinda?: { estado: string; pedidoId: number },
): Promise<NegociacaoGravada> {
  if (!seAinda) {
    await pool.execute(
      "UPDATE negociacoes SET estado = ?, valorAcordado = ?, propostasJson = ? WHERE id = ?",
      [dados.estado, dados.valorAcordado, dados.propostasJson, id],
    );
    return { ok: true, encerradas: 0 };
  }

  const gravarSeAinda = "UPDATE negociacoes SET estado = ?, valorAcordado = ?, propostasJson = ? WHERE id = ? AND estado = ?";
  const valores = [dados.estado, dados.valorAcordado, dados.propostasJson, id, seAinda.estado];

  if (dados.estado !== "acordada") {
    const [r] = (await pool.execute(gravarSeAinda, valores)) as any[];
    return Number(r?.affectedRows ?? 0) > 0 ? { ok: true, encerradas: 0 } : { ok: false, porque: "ja_decidido" };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    // Primeiro o pedido, depois as negociações — sempre por esta ordem.
    await conn.execute("SELECT id FROM simulatorOrders WHERE id = ? FOR UPDATE", [seAinda.pedidoId]);
    const [linhas] = (await conn.execute("SELECT id, estado FROM negociacoes WHERE pedidoId = ? FOR UPDATE", [
      seAinda.pedidoId,
    ])) as [Array<{ id: number; estado: string }>, unknown];
    if (linhas.some((l) => Number(l.id) !== id && l.estado === "acordada")) {
      await conn.rollback();
      return { ok: false, porque: "ja_decidido" };
    }
    const [r] = (await conn.execute(gravarSeAinda, valores)) as any[];
    if (Number(r?.affectedRows ?? 0) === 0) {
      await conn.rollback();
      return { ok: false, porque: "ja_decidido" };
    }
    /*
     * O REGIME DO PARCEIRO CONGELA AO CONTRATAR — d10, desde 15-11-2026. É ele que
     * decide o total que o cliente paga ao parceiro (com IVA ou isento): o número
     * que o cliente viu não muda se o perfil mudar depois. Sem o regime
     * confirmado, conta como com IVA (`perfil-fiscal.ts`). Antes da data, nada.
     */
    {
      const { NOVO_MODELO_DESDE, REGIME_DE_IVA_OBRIGATORIO } = await import("./novo-modelo");
      const { agoraDoModelo } = await import("./relogio-do-modelo");
      if (agoraDoModelo().getTime() >= NOVO_MODELO_DESDE.getTime()) {
        const confirmado = REGIME_DE_IVA_OBRIGATORIO ? "p.regimeIvaConfirmadoEm IS NOT NULL AND " : "";
        await conn.execute(
          `UPDATE negociacoes n JOIN providers p ON p.id = n.providerId
              SET n.regimeDoProfissional = CASE WHEN ${confirmado}p.regimeIva IN ('normal', 'isento') THEN p.regimeIva ELSE 'normal' END
            WHERE n.id = ? AND n.regimeDoProfissional IS NULL AND n.ofertaClyon IS NULL`,
          [id],
        );
        // E quando contratou (d28): os dados de pagamento que mudarem depois avisam o cliente.
        await conn.execute(
          "UPDATE negociacoes SET contratadaEm = UTC_TIMESTAMP() WHERE id = ? AND contratadaEm IS NULL AND ofertaClyon IS NULL",
          [id],
        );
      }
    }
    const [outras] = (await conn.execute(
      `UPDATE negociacoes SET estado = 'morta'
        WHERE pedidoId = ? AND id <> ? AND estado IN ('aberta', 'aguarda_contratacao')`,
      [seAinda.pedidoId, id],
    )) as any[];
    await conn.commit();
    return { ok: true, encerradas: Number(outras?.affectedRows ?? 0) };
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * Substitui o token de acesso de um pedido.
 *
 * Existe porque só guardamos o hash: se o email não chegar — spam, endereço
 * errado, Resend em baixo — o token em claro perde-se e o cliente fica sem
 * forma de voltar ao próprio pedido. Não havia como reenviar, e isso era uma
 * falha do desenho, não um caso raro.
 *
 * Emitir um token novo invalida o antigo, o que também serve para revogar um
 * link que tenha sido reencaminhado por engano.
 */
export async function substituirTokenDoPedido(
  pedidoId: number,
  hash: string,
  expiraEm: Date,
): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  /*
   * d161 (29-11-2026, o #705): A LIGAÇÃO ANTIGA NÃO MORRE. Gerar uma nova
   * (uma proposta que chega, a Mesa, a adjudicação) já não apaga a que o
   * cliente tem na mão: a anterior fica guardada (só o resumo) e continua a
   * abrir o mesmo pedido até ao prazo dela, ou até o pedido fechar. Ver
   * `ligacoes-do-pedido.ts`.
   */
  await guardarALigacaoAnterior(pool, pedidoId, hash);
  await pool.execute(
    "UPDATE simulatorOrders SET acessoTokenHash = ?, acessoTokenExpiraEm = ? WHERE id = ?",
    [hash, expiraEm, pedidoId],
  );
}

/* ── As ligações anteriores do cliente (d161) ─────────────────────────── */

let ligacoesAnterioresProntas = false;

export const SQL_DAS_LIGACOES_ANTERIORES = `CREATE TABLE IF NOT EXISTS ligacoesAnterioresDoPedido (
    hash      VARCHAR(64) NOT NULL PRIMARY KEY,
    pedidoId  INT UNSIGNED NOT NULL,
    expiraEm  DATETIME NULL DEFAULT NULL,
    guardadaEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_ligacoes_anteriores_pedido (pedidoId)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

async function tabelaDasLigacoesAnteriores(pool: NonNullable<Awaited<ReturnType<typeof getPool>>>): Promise<void> {
  if (ligacoesAnterioresProntas) return;
  await pool.execute(SQL_DAS_LIGACOES_ANTERIORES);
  ligacoesAnterioresProntas = true;
}

/**
 * Guarda a ligação de agora do pedido antes de ela dar lugar a outra (d161).
 * Só o resumo e o prazo — o token em claro nunca esteve na base. O prazo
 * guardado é o maior entre o dela e o mínimo da regra (3 dias desde que foi
 * criada, `PRAZO_MINIMO_DA_LIGACAO_DIAS`). Nunca lança: falhar aqui não pode
 * impedir a ligação nova de sair.
 */
async function guardarALigacaoAnterior(
  pool: NonNullable<Awaited<ReturnType<typeof getPool>>>,
  pedidoId: number,
  hashNovo: string,
): Promise<void> {
  try {
    await tabelaDasLigacoesAnteriores(pool);
    await pool.execute(
      `INSERT IGNORE INTO ligacoesAnterioresDoPedido (hash, pedidoId, expiraEm)
       SELECT acessoTokenHash, id, acessoTokenExpiraEm
         FROM simulatorOrders
        WHERE id = ? AND acessoTokenHash IS NOT NULL AND acessoTokenHash <> ?`,
      [pedidoId, hashNovo],
    );
  } catch (e) {
    console.error("[ligacoes-do-pedido] não guardei a ligação anterior:", e instanceof Error ? e.message : e);
  }
}

/** O mesmo, para o link de um profissional a um pedido. */
export async function substituirTokenDaNegociacao(
  negociacaoId: number,
  hash: string,
  expiraEm: Date,
): Promise<void> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    "UPDATE negociacoes SET acessoTokenHash = ?, acessoTokenExpiraEm = ? WHERE id = ?",
    [hash, expiraEm, negociacaoId],
  );
}

/** Pedidos recentes com as negociações de cada um, para o painel. */
/**
 * Pedidos do simulador que ainda não são da plataforma.
 *
 * São os que entraram pelo formulário de orçamento do site: têm estimativa mas
 * não têm valor pedido pelo cliente, e por isso nunca foram distribuídos a
 * ninguém. Aparecem no backoffice para se poder decidir, um a um, quais valem
 * a pena mandar aos profissionais.
 *
 * Um a um de propósito. Quem preencheu o simulador pediu um orçamento à CLYON,
 * não pediu para entrar num mercado — promover o pedido faz-lhe chegar um email
 * com propostas de terceiros, e isso não pode acontecer por omissão.
 */
/**
 * OS PEDIDOS ABERTOS QUE PODEM CHEGAR A MAIS ALGUÉM.
 *
 * Já estão na plataforma (têm negociações), ninguém foi contratado, e ainda
 * estão dentro do prazo de retenção. É a lista que a passagem de alcance
 * revisita — ver `alcancar-pedidos.ts` para o porquê de isto existir.
 *
 * Devolve só os ids: o que a distribuição precisa é do pedido inteiro, e esse
 * vai-se buscar um a um, com as coordenadas gravadas pelo caminho.
 */
export async function pedidosAbertosParaAlcancar(dias: number, limite: number): Promise<number[]> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT o.id
       FROM simulatorOrders o
      WHERE EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id)
        -- Contratado e o trabalho e de alguem: manda-lo a mais um seria
        -- po-lo a orcamentar uma coisa que ja nao esta a venda.
        AND NOT EXISTS (
          SELECT 1 FROM negociacoes a WHERE a.pedidoId = o.id AND a.estado = 'acordada'
        )
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'concluido', 'arquivado'))
        AND o.createdAt >= NOW() - INTERVAL ? DAY
      ORDER BY o.createdAt DESC
      LIMIT ?`,
    [String(Math.max(1, Math.floor(dias))), String(Math.max(1, Math.floor(limite)))],
  )) as any[];
  return (rows as Array<{ id: number }>).map((r) => Number(r.id));
}

export async function pedidosPorPromover(limite = 20): Promise<
  Array<{
    id: number;
    serviceType: string | null;
    city: string | null;
    contactName: string | null;
    contactEmail: string | null;
    /** Telemóvel, morada e código postal: é por aqui que a busca da mesa os encontra. */
    contactPhone: string | null;
    address: string | null;
    postalCode: string | null;
    estimateTotal: string | null;
    valorDesejadoCliente: string | null;
    /** O que o cliente escreveu, com IVA (desde 01-10-2026). Ver `orcamento-do-cliente.ts`. */
    valorDoClienteComIva: string | null;
    urgency: string | null;
    createdAt: Date;
    /** O estado: `precisa_info` = pergunta ao cliente por responder (d50). */
    status: string | null;
    /** O slug de onde entrou — ver `origemPeloSlug` em `acesso.ts`. */
    origem: string | null;
    /** Pelo trabalho todo, por carga ou por hora (22-10-2026) — passa ao «Valor fixo». */
    baseDoPreco: string | null;
    /** A nota do pedido — a mesma da Mesa e do ecrã do pedido (26-10-2026, d29). */
    notasInternas: string | null;
    /*
     * PARA O «PEDIR O QUE FALTA» — 26-10-2026 (d31). A rota da Mesa passa-os
     * a `oQueFaltaNoPedido` e devolve ao painel só as chaves do que falta.
     */
    floor: string | null;
    hasElevator: string | null;
    parkingDistance: string | null;
    description: string | null;
    filesJson: string | null;
    dataAgendada: Date | null;
    /**
     * Só as partes do `rawOrderJson` que dizem o que falta (o destino de uma
     * mudança, a tipologia, o entulho, o código postal guardado), num JSON
     * pequeno: o inteiro traz o formulário todo e os endereços das fotografias.
     */
    rawDoQueFalta: string | null;
  }>
> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];
  await ensureNegociacoesTable();
  // O critério é NÃO TER NEGOCIAÇÕES, e não "não ter valor". Desde que o
  // simulador público passou a perguntar quanto a pessoa conta gastar, um
  // pedido pode ter valor e continuar sem ter ido a lado nenhum — e era
  // precisamente esse que desaparecia desta lista.
  const [rows] = await pool.execute(
    `SELECT o.id, o.serviceType, o.city, o.contactName, o.contactEmail,
            -- Para a busca da mesa: "numero, nome ou pedido... ate mesmo por
            -- morada ou regiao". Este bloco e o maior da mesa, e era o unico
            -- com busca propria — que nao procurava por nenhuma destas.
            o.contactPhone, o.address, o.postalCode,
            o.estimateTotal, o.valorDesejadoCliente, o.valorDoClienteComIva, o.urgency, o.createdAt, o.baseDoPreco,
            -- O estado, para o selo das 4 h (d50): com pergunta ao cliente (precisa_info) nao fica vermelho.
            o.status,
            -- A nota do pedido, a mesma da Mesa (26-10-2026, d29).
            o.notasInternas,
            -- O QUE FALTA NO PEDIDO (26-10-2026, d31): o resto do pedido e, do
            -- rawOrderJson, so as partes que o dizem -- ver o-que-falta-no-pedido.ts.
            o.floor, o.hasElevator, o.parkingDistance, o.description, o.filesJson, o.dataAgendada,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN CAST(JSON_OBJECT(
              'tipologia', JSON_EXTRACT(o.rawOrderJson, '$.tipologia'),
              'destinationAddress', JSON_EXTRACT(o.rawOrderJson, '$.destinationAddress'),
              'destinationAccess', JSON_EXTRACT(o.rawOrderJson, '$.destinationAccess'),
              'entulhoQuantidade', JSON_EXTRACT(o.rawOrderJson, '$.entulhoQuantidade'),
              'entulhoQuantidadeDita', JSON_EXTRACT(o.rawOrderJson, '$.entulhoQuantidadeDita'),
              'entulhoQuantidadeEnsacados', JSON_EXTRACT(o.rawOrderJson, '$.entulhoQuantidadeEnsacados'),
              'entulhoQuantidadePorEnsacar', JSON_EXTRACT(o.rawOrderJson, '$.entulhoQuantidadePorEnsacar'),
              'entulhoQuantidadeBigBags', JSON_EXTRACT(o.rawOrderJson, '$.entulhoQuantidadeBigBags'),
              'entulhoVolume', JSON_EXTRACT(o.rawOrderJson, '$.entulhoVolume'),
              'address', JSON_OBJECT('postalCode', JSON_EXTRACT(o.rawOrderJson, '$.address.postalCode')),
              'originAddress', JSON_OBJECT('postalCode', JSON_EXTRACT(o.rawOrderJson, '$.originAddress.postalCode'))
            ) AS CHAR) ELSE NULL END AS rawDoQueFalta,
            -- DE ONDE ENTROU. "Os pedidos novos deviam mostrar a origem: Wpp,
            -- Formulario, contacto, Simulador" -- 29-09-2026. As mesmas tres
            -- chaves, pela mesma ordem, que a lista de Pedidos ja le.
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN COALESCE(
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemPedido')),
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$._source')),
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.source'))
            ) ELSE NULL END AS origem
       FROM simulatorOrders o
       LEFT JOIN negociacoes n ON n.pedidoId = o.id
      WHERE n.id IS NULL
        /*
         * Sem email TAMBÉM entra.
         *
         * A condicao era contactEmail IS NOT NULL, e fazia sentido enquanto
         * todos os pedidos vinham do site — sem email não havia como mandar o
         * link ao cliente. Deixou de fazer quando a equipa passou a registar
         * os que chegam por telefone: quem liga raramente dá o email, e nesses
         * é a CLYON que responde às propostas.
         *
         * O #205 foi criado, ficou sem email, e desapareceu desta lista.
         * Existia na base, não existia em ecrã nenhum onde se pudesse enviar.
         */
        -- A mesma lista de todo o backoffice: faltava o «rejeitado» (18-11-2026).
        AND (o.status IS NULL OR o.status NOT IN ${ESTADOS_DE_PEDIDO_FECHADO_SQL})
      ORDER BY o.createdAt DESC
      LIMIT ?`,
    [String(limite)],
  ) as any[];
  return rows as any[];
}

/** Passa um pedido do simulador a pedido da plataforma. */
export async function promoverPedidoAPlataforma(
  pedidoId: number,
  valorDesejado: number,
  hash: string,
  expiraEm: Date,
): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  /*
   * O token é escrito, não preservado.
   *
   * Havia aqui um COALESCE, para não invalidar um link que o cliente já
   * pudesse ter recebido. A protecção estava no sítio errado: quem chama isto
   * já garantiu que o pedido não tem negociação nenhuma, e sem negociações não
   * há proposta a que responder — o link antigo não serve para nada.
   *
   * Com o COALESCE, uma segunda tentativa gravava o hash antigo e enviava ao
   * cliente o token novo. Os dois não correspondiam, e o link que ele abria
   * dizia-lhe que não existia.
   *
   * d215 (04-12-2026): como as outras rotações (d161), a ligação de antes fica
   * guardada e continua a abrir o mesmo pedido até ao prazo dela — a que o
   * cliente recebeu antes da promoção não morre.
   */
  await guardarALigacaoAnterior(pool, pedidoId, hash);
  const [res] = await pool.execute(
    `UPDATE simulatorOrders
        SET valorDesejadoCliente = ?,
            acessoTokenHash = ?,
            acessoTokenExpiraEm = ?
      WHERE id = ?`,
    [valorDesejado, hash, expiraEm, pedidoId],
  ) as any[];
  if (Number(res.affectedRows ?? 0) > 0) return true;

  /*
   * Zero linhas alteradas não quer dizer que o pedido não exista.
   *
   * O MySQL conta linhas MUDADAS, não encontradas. Uma segunda tentativa com
   * exactamente o mesmo valor e o mesmo token não muda nada — e a resposta
   * era "este pedido já tinha sido promovido", com o pedido a ficar preso
   * outra vez. Aqui pergunta-se o que interessa mesmo: existe?
   */
  const [linhas] = await pool.execute(
    "SELECT id FROM simulatorOrders WHERE id = ? LIMIT 1",
    [pedidoId],
  ) as any[];
  return (linhas as unknown[]).length > 0;
}

export async function pedidosComNegociacoes(limite = 30, soOPedido?: number): Promise<
  Array<{
    id: number;
    serviceType: string | null;
    city: string | null;
    contactName: string | null;
    contactEmail: string | null;
    /**
     * O telemóvel do cliente — para o orçamento poder sair daqui por WhatsApp.
     *
     * Metade destes pedidos chega sem email (o simulador não o exige) e é por
     * WhatsApp que se fala com eles. Sem este campo, a mesa tinha a mensagem
     * pronta e não tinha para onde a mandar: copiava-se, abria-se o WhatsApp à
     * parte, procurava-se a conversa. Três passos onde devia haver um.
     */
    contactPhone: string | null;
    /** A morada e o código postal — o que a busca da mesa procura. */
    address: string | null;
    postalCode: string | null;
    valorDesejadoCliente: string | null;
    /**
     * De onde veio o pedido: "backoffice", "hero_quote_form",
     * "formulario_contactos", "plataforma", ou null se for do simulador.
     *
     * Sai por JSON_EXTRACT e nao por trazer o `rawOrderJson` inteiro, que
     * carrega o formulario todo e os URLs das fotos — dezenas de kilobytes por
     * pedido, para ler uma palavra.
     */
    origem: string | null;
    status: string | null;
    /**
     * A nota que a equipa escreveu sobre este pedido.
     *
     * A mesma coluna que o ecrã do pedido já escrevia — e não um campo novo:
     * duas notas sobre a mesma coisa acabam a dizer coisas diferentes, e a
     * que fica por ler é sempre a que tinha a informação.
     */
    notasInternas: string | null;
    /** Quando o admin abriu este pedido DEPOIS de concluído. Null = por ver. */
    concluidoVistoEm: Date | null;
    linkExpiraEm: Date | null;
    /** O dia que o cliente pediu — ver `ainda-nao-esta-na-data.ts` (14-10-2026). */
    dataAgendada: Date | null;
    /** Quando o orçamento foi ao cliente (21-10-2026) — ver `marcarOrcamentoEnviado`. */
    propostaEnviadaEm: Date | null;
    /** As horas previstas (pedido por hora, 31-10-2026). */
    horasPrevistas: number;
    /** O valor único ao cliente, sem IVA (d39, 15-11-2026) — null sem ele. */
    valorUnicoCliente: number | null;
    valorUnicoEm: Date | null;
    /** O resumo da escolha dos parceiros numa mudança (d6): o aviso ao cliente, o que ele respondeu e se pediu à CLYON. */
    escolhidosJson: string | null;
    createdAt: Date;
    negociacoes: Array<{
      id: number;
      providerId: number;
      profissionalNome: string;
      profissionalEmail: string | null;
      profissionalTelefone?: string | null;
      profissionalResponsavel?: string | null;
      estado: string;
      valorAcordado: string | null;
      propostasJson: string | null;
      execucaoEnviadaEm: Date | null;
      provaJson: string | null;
      confirmadoEm: Date | null;
      pagoEm: Date | null;
      estrelas: number | null;
      avaliadoEm: Date | null;
      criadaEm: Date;
      actualizadaEm: Date;
    }>;
  }>
> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return [];

  /*
   * O criterio e TER NEGOCIACOES, e nao "ter valor".
   *
   * Era `valorDesejadoCliente IS NOT NULL`, e isso partia a lista em dois
   * sitios ao mesmo tempo:
   *
   *   · pedidos COM negociacoes vivas e SEM valor nao apareciam em lado
   *     nenhum. Os #196, #199 e #200 tinham propostas de profissionais a
   *     espera de resposta e nao existiam em ecra nenhum do backoffice — nao
   *     havia como os abrir, nem como responder por eles;
   *   · pedidos COM valor e SEM negociacoes apareciam aqui E na lista de
   *     "fora da plataforma" logo acima, o mesmo pedido duas vezes, uma a
   *     dizer que ja tinha sido enviado e outra a oferecer envia-lo.
   *
   * Com este criterio as duas listas passam a ser exactamente complementares:
   * ou o pedido tem negociacoes e esta aqui, ou nao tem e esta na de promover.
   * Nunca nas duas, nunca em nenhuma.
   */
  await ensureConcluidosVistosTable();
  /*
   * O QUE AINDA ESTÁ EM JOGO NUNCA CAI FORA DO LIMITE.
   *
   * "Não encontro esse trabalho (…) os trabalhos que ainda não foram
   * concluídos mas foram criados e não finalizados devem estar em algum
   * lugar." — 18-09-2026. Era o #298: contratado com a TRSul, com a data já
   * passada, e invisível na mesa.
   *
   * A ordem era só por data, com um limite. À trigésima primeira entrada, um
   * trabalho contratado e por fazer desaparecia do ecrã sem aviso nenhum — e
   * a busca do painel filtra o que está carregado, por isso procurar pelo
   * número também não o trazia de volta. Um trabalho combinado com um
   * cliente, com dinheiro por mover, saía do backoffice só porque entretanto
   * tinham entrado trinta pedidos novos.
   *
   * Com a ordem de baixo, o limite passa a cortar SÓ pela cauda do que já
   * acabou. Se um dia cortar alguma coisa, corta um cancelado ou um
   * concluído — que têm prateleira própria e não esperam por ninguém.
   *
   * Pela coluna `status` e não pelo `confirmadoEm` da negociação: a conclusão
   * a sério lê-se lá (ver `pedidoConcluido`, no painel), e essa não está
   * nesta linha. O engano possível é um trabalho confirmado ficar do lado dos
   * vivos — que é o lado seguro do engano: aparece a mais, nunca a menos.
   */
  const [pedidos] = await pool.execute(
    `SELECT o.id, o.serviceType, o.city, o.contactName, o.contactEmail, o.contactPhone,
            -- A morada e o codigo postal vem para a mesa por causa da BUSCA.
            -- "Ate mesmo por morada ou regiao" — quem tem uma rua na mao nao
            -- tem o numero do pedido, e era o numero que a mesa exigia.
            o.address, o.postalCode,
            o.valorDesejadoCliente, o.baseDoPreco, o.createdAt, o.status, v.vistoEm AS concluidoVistoEm,
            -- As horas previstas de um pedido por hora, para o total estimado da Mesa (31-10-2026).
            o.description AS descricaoDasHoras,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN CAST(JSON_OBJECT(
              'tipologia', JSON_EXTRACT(o.rawOrderJson, '$.tipologia'),
              'needsDismantling', JSON_EXTRACT(o.rawOrderJson, '$.needsDismantling')
            ) AS CHAR) ELSE NULL END AS rawDasHoras,
            -- A NOTA DO PEDIDO, para a mesa a poder mostrar sem abrir nada.
            --
            -- "O Sr. Olímpio Ramalhete pediu para esperar ate segunda para tomar uma
            -- decisao; se tivesse como colocarmos uma etiqueta no pedido dele
            -- ou uma anotacao, seria mais facil." -- 19-09-2026.
            --
            -- A coluna ja existia e ja se escrevia no ecra do pedido. O que
            -- faltava era chegar aqui: uma nota que so se le abrindo o pedido
            -- um a um nao serve para decidir o que fazer a seguir.
            o.notasInternas,
            -- A validade do link do cliente serve de MARCA DE VERSAO.
            --
            -- Cada token novo poe uma data nova (agora + 30 dias), por isso
            -- duas datas diferentes sao dois tokens diferentes. E como o ecra
            -- guarda o texto do link que gerou, e o unico modo de ele saber
            -- que alguem o substituiu entretanto -- e foi isso que aconteceu
            -- ao link da D. Albertina: uma proposta da Sthefanny rodou o token
            -- tres horas antes de ele o copiar.
            o.acessoTokenExpiraEm,
            -- O dia que o cliente pediu: avisa-se antes de dar por feito o que ainda la nao chegou (14-10-2026).
            o.dataAgendada,
            -- Quando o orcamento foi ao cliente: passa a «A aguardar cliente» (21-10-2026).
            o.propostaEnviadaEm,
            -- O valor único ao cliente (d39, 15-11-2026).
            o.valorUnicoCliente, o.valorUnicoEm,
            ${RESUMO_DA_ESCOLHA_SQL} AS escolhidosJson,
            COALESCE(
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemPedido')),
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$._source')),
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.source'))
            ) AS origem
       FROM simulatorOrders o
       LEFT JOIN concluidosVistos v ON v.pedidoId = o.id
      WHERE EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id)
        -- Os Trabalhos CLYON de valor fixo tratam-se na pagina deles: ali
        -- escolhe-se quem o faz numa transaccao (atribuirOfertaClyon), e o
        -- "aceitar em nome do cliente" desta mesa passava-lhe por cima.
        -- Decisao do dono, 06-10-2026: "so em Trabalhos CLYON".
        AND o.valorFixoClyon IS NULL
        ${soOPedido != null ? "AND o.id = ?" : ""}
      -- O que ainda esta em jogo primeiro: o limite corta so pela cauda do
      -- que ja acabou. Ver a nota acima.
      ORDER BY (o.status IN ('cancelado','concluido','arquivado')) ASC, o.id DESC
      LIMIT ?`,
    // d161: com `soOPedido`, só esse — o «Enviar orçamento» lê-o fresco na hora do clique.
    soOPedido != null ? [String(Math.trunc(Number(soOPedido))), String(limite)] : [String(limite)],
  ) as any[];

  const linhas = pedidos as Array<Record<string, unknown>>;
  if (linhas.length === 0) return [];

  const ids = linhas.map((p) => Number(p.id));
  const [negs] = await pool.execute(
    // As propostas vêm inteiras: sem elas o painel mostra o desfecho e esconde
    // como se lá chegou — que é justamente o que se quer ver quando uma
    // negociação corre mal.
    `SELECT n.id, n.pedidoId, n.providerId, n.estado, n.valorAcordado, n.propostasJson,
            n.taxaCliente, n.taxaProfissional, n.contratadaEm, n.atribuidaEm, n.formaDePagamento, n.acrescimoPagamento,
            n.execucaoEnviadaEm, n.provaJson, n.confirmadoEm, n.pagoEm,
            -- A nota, para o painel saber se ja ha alguma e nao a pedir duas vezes.
            n.estrelas, n.avaliadoEm, n.dataCombinada,
            -- Com ou sem factura, para a conta em degraus do trabalho fechado (15-10-2026).
            n.pagamentoParaQue, n.semFactura,
            n.createdAt AS criadaEm, n.updatedAt AS actualizadaEm,
            -- Quando o cliente abriu as propostas (S11): o selo «ainda não as viu» da Mesa (d6, 23-11-2026).
            n.vistoPeloClienteEm,
            -- As horas de um trabalho por hora e os materiais da proposta (v14, 31-10-2026).
            n.valorPorHora, n.horasInicioEm, n.horasFimEm, n.horasMinutos, n.horasFaturadas, n.valorDasHoras,
            n.horasMarcadasEm, n.horasConfirmadasEm, n.horasConfirmadasPor, n.horasContestadasEm, n.horasContestacao, n.horasDiasJson,
            n.materiaisJson, n.materiaisUsadosJson,
            -- A viagem, para o cartão saber da chegada por confirmar (d3, 31-10-2026).
            n.aCaminhoEm, n.chegouEm, n.chegadaConfirmadaEm,
            -- O parceiro escolhido pelo cliente numa mudança, e o prazo dele (10-11-2026).
            n.prazoRespostaEm, n.pessoasEscolhidas, (n.tarifaCongeladaJson IS NOT NULL) AS escolhidoPeloCliente,
            -- A folha da mudança (v18, 11-11-2026): se há, e se foi à Mesa às 48 h.
            (n.folhaJson IS NOT NULL) AS temFolha, n.folhaNaMesaEm,
            p.name AS profissionalNome, p.email AS profissionalEmail,
            -- Para a adjudicação ao cliente: quem o contacta, e por onde (23-10-2026).
            p.phone AS profissionalTelefone, p.responsavel AS profissionalResponsavel,
            -- O REGIME DE IVA DE QUEM FACTURA.
            --
            -- A partir de 29-08-2026 o valor acordado e SEM IVA e o imposto
            -- soma-se por cima -- mas so quando quem executa esta no regime
            -- normal. Sem esta coluna, o "Cobrar ao cliente" do backoffice
            -- ficava 23% abaixo do que ha mesmo a cobrar.
            p.regimeIva
       FROM negociacoes n
       JOIN providers p ON p.id = n.providerId
      WHERE n.pedidoId IN (${ids.map(() => "?").join(",")})`,
    ids,
  ) as any[];

  const porPedido = new Map<number, any[]>();
  for (const n of negs as Array<Record<string, unknown>>) {
    const k = Number(n.pedidoId);
    if (!porPedido.has(k)) porPedido.set(k, []);
    porPedido.get(k)!.push(n);
  }

  return linhas.map((p) => ({
    id: Number(p.id),
    serviceType: (p.serviceType as string) ?? null,
    city: (p.city as string) ?? null,
    contactName: (p.contactName as string) ?? null,
    contactEmail: (p.contactEmail as string) ?? null,
    contactPhone: (p.contactPhone as string) ?? null,
    address: (p.address as string) ?? null,
    postalCode: (p.postalCode as string) ?? null,
    valorDesejadoCliente: (p.valorDesejadoCliente as string) ?? null,
    baseDoPreco: (p.baseDoPreco as string) ?? null,
    // As horas que se esperam num pedido por hora (mínimo 3) — ver horas-do-trabalho.ts.
    horasPrevistas: horasPrevistasDaLinha({
      serviceType: p.serviceType,
      description: p.descricaoDasHoras,
      rawOrderJson: p.rawDasHoras,
    }),
    origem: (p.origem as string) ?? null,
    status: (p.status as string) ?? null,
    notasInternas: (p.notasInternas as string) ?? null,
    concluidoVistoEm: (p.concluidoVistoEm as Date) ?? null,
    /* A marca de versão do link do cliente — ver o comentário na consulta. */
    linkExpiraEm: (p.acessoTokenExpiraEm as Date) ?? null,
    dataAgendada: (p.dataAgendada as Date) ?? null,
    propostaEnviadaEm: (p.propostaEnviadaEm as Date) ?? null,
    valorUnicoCliente: p.valorUnicoCliente == null ? null : Number(p.valorUnicoCliente),
    valorUnicoEm: (p.valorUnicoEm as Date) ?? null,
    escolhidosJson: (p.escolhidosJson as string) ?? null,
    createdAt: p.createdAt as Date,
    negociacoes: porPedido.get(Number(p.id)) ?? [],
  }));
}

/*
 * Concluídos "por ver": o carimbo é do SITE, não do pedido.
 *
 * Vive numa tabela própria e não numa coluna de simulatorOrders porque o
 * contrato dessa tabela é o da app antiga — o
 * backoffice não lhe acrescenta colunas por conta própria. E sobrevive à
 * purga dos 60 dias sem drama: apagar um pedido deixa aqui uma linha órfã
 * inofensiva, que nunca mais faz JOIN com nada.
 */
let concluidosVistosReady = false;
async function ensureConcluidosVistosTable() {
  if (concluidosVistosReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS concluidosVistos (
      pedidoId BIGINT UNSIGNED NOT NULL PRIMARY KEY,
      vistoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  concluidosVistosReady = true;
}

export async function marcarConcluidoComoVisto(pedidoId: number): Promise<void> {
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) return;
  await ensureConcluidosVistosTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "INSERT INTO concluidosVistos (pedidoId) VALUES (?) ON DUPLICATE KEY UPDATE pedidoId = pedidoId",
    [pedidoId],
  );
}

/**
 * Fecha as restantes negociações de um pedido quando uma é fechada.
 *
 * Sem isto, o cliente contratava alguém e os outros profissionais continuavam
 * a ver o pedido em aberto — a propor valores para um trabalho que já tinha
 * dono. É a promessa que o ecrã do cliente faz, e tem de ser verdade.
 */
export async function encerrarOutrasNegociacoes(
  pedidoId: number,
  excepto: number,
): Promise<number> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return 0;
  const [res] = await pool.execute(
    `UPDATE negociacoes
        SET estado = 'morta'
      WHERE pedidoId = ? AND id <> ? AND estado IN ('aberta', 'aguarda_contratacao')`,
    [pedidoId, excepto],
  ) as any[];
  return Number(res.affectedRows ?? 0);
}

// ─── Os trabalhos CLYON de valor fixo ────────────────────────────────────────
//
// «Pedido oferecido pela CLYON, valor fixo» — 02-10-2026. As regras vivem em
// `oferta-clyon.ts`; aqui fica o que precisa da base. Um pedido é uma oferta
// quando tem `valorFixoClyon` (o que o profissional recebe), e cada negociação
// que nasceu dela tem `ofertaClyon` com o modo — «distribuida» ou «directa».

/**
 * Marca o pedido como trabalho CLYON de valor fixo.
 *
 * `valorDesejadoCliente` recebe o mesmo número: é «o valor que a CLYON pôs no
 * pedido», e é dele que o cartão do profissional lê o número grande. Com as
 * taxas da oferta a zero, o líquido que ele vê é o próprio valor fixo.
 */
export async function marcarPedidoComoOfertaClyon(
  pedidoId: number,
  valor: number,
  /** O preço ao cliente, sem IVA (08-10-2026). Nulo deixa o que lá estiver. */
  precoAoCliente: number | null = null,
  /** A taxa do Trabalho CLYON, 0,10 / 0,15 / 0,20 (08-10-2026). Nula deixa o que lá estiver. */
  taxa: number | null = null,
  /** Pelo trabalho todo, por carga ou por hora (22-10-2026). Nula deixa o que lá estiver. */
  base: BaseDoPreco | null = null,
  /**
   * O motivo de uma taxa abaixo do escalão (25-10-2026, d18) — vai com a taxa:
   * com taxa, grava-se o que vier (nulo quando não fica abaixo); sem taxa, fica
   * o que lá estiver. Ver `lerMotivoDaTaxa`.
   */
  motivoDaTaxa: string | null = null,
): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = (await pool.execute(
    `UPDATE simulatorOrders
        SET valorFixoClyon = ?, valorDesejadoCliente = ?,
            precoClienteClyon = COALESCE(?, precoClienteClyon),
            taxaClyon = COALESCE(?, taxaClyon),
            motivoTaxaClyon = IF(? IS NULL, motivoTaxaClyon, ?),
            baseDoPreco = COALESCE(?, baseDoPreco)
      WHERE id = ?`,
    [valor, valor, precoAoCliente, taxa, taxa, motivoDaTaxa, base, pedidoId],
  )) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/**
 * O PREÇO AO CLIENTE de um Trabalho CLYON que já existe — 08-10-2026.
 *
 * Para os que foram oferecidos antes de o formulário o pedir, e para corrigir
 * um engano. Só num Trabalho CLYON: num pedido normal o que conta é o valor
 * negociado com o profissional. Devolve o que lá estava, para o histórico
 * dizer de quanto para quanto — ou `undefined` se não é um Trabalho CLYON.
 */
export async function definirPrecoAoClienteClyon(
  pedidoId: number,
  preco: number | null,
): Promise<{ antes: number | null } | undefined> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT precoClienteClyon FROM simulatorOrders WHERE id = ? AND valorFixoClyon IS NOT NULL LIMIT 1",
    [pedidoId],
  )) as [Array<{ precoClienteClyon: string | null }>, unknown];
  if (!linhas[0]) return undefined;
  await pool.execute(
    "UPDATE simulatorOrders SET precoClienteClyon = ? WHERE id = ? AND valorFixoClyon IS NOT NULL",
    [preco, pedidoId],
  );
  const antes = linhas[0].precoClienteClyon;
  return { antes: antes == null ? null : Number(antes) };
}

/** Um profissional a quem um Trabalho CLYON voltou a ser perguntado. */
export type ProfissionalAAvisar = {
  negociacaoId: number;
  providerId: number;
  profissional: string;
  telefone: string | null;
  /** Já era dele (estava atribuído): agora é só a ele que se pergunta. */
  eraDele: boolean;
  /** Disse que sim aos avisos no WhatsApp (`whatsappAvisos`). */
  avisaPorWhatsApp: boolean;
};

/** A proposta da CLYON, pendente, com o valor de agora — como a oferta nasce. */
function propostaDaClyonComOValor(valor: number): string {
  return JSON.stringify([{ por: "cliente", valor, criadaEm: new Date(), estado: "pendente" }]);
}

/** A proposta da CLYON já aceite — num trabalho que fica com quem o tem (11-11-2026). */
function propostaDaClyonAceite(valor: number): string {
  return JSON.stringify([{ por: "cliente", valor, criadaEm: new Date(), estado: "aceite" }]);
}

/**
 * MUDAR O VALOR OU A TAXA DE UM TRABALHO CLYON — 08-10-2026.
 *
 * *«Caso o valor seja alterado, mesmo que os pros já tenham aceitado, ele deve
 * aparecer novamente com o valor actualizado para aceitar.»* E, decidido com
 * o dono: se já havia um profissional escolhido, o trabalho fica com ele à
 * espera de que aceite o valor novo — é só a ele que se pergunta; se recusar,
 * volta a ser oferecido aos outros (`reabrirOsOutrosDoTrabalhoClyon`).
 *
 * Numa transacção: o pedido e as negociações dele, trancados. Cada negociação
 * viva — por responder, aceite à espera de escolha, ou atribuída — volta a
 * «aberta» com a proposta da CLYON no valor novo e as taxas novas, sem valor
 * acordado. As recusadas e as mortas ficam como estão — a não ser que não haja
 * vivas nenhumas (todos recusaram): aí o valor novo é a razão para voltar a
 * perguntar, e volta a quem o tinha recusado e a quem ficara de fora (as
 * mortas por um cancelamento guardaram o estado, e não contam).
 *
 * Recusa-se num trabalho já feito (execução enviada ou confirmada: o dinheiro
 * já tem dono) e num pedido arrumado (cancelado, arquivado, rejeitado).
 *
 * DESDE 11-11-2026 (dono, o #505): com alguém atribuído, o trabalho FICA com
 * ele — muda o valor acordado e a taxa da negociação dele, sem voltar a pedir
 * «aceito» e sem tocar em mais ninguém. Redistribuir é um botão à parte. Com o
 * cliente já a ter pago (ou o profissional já pago), recusa-se («ja_pago»).
 */
export async function mudarValorDoTrabalhoClyon(
  pedidoId: number,
  valor: number,
  taxa: number,
  /**
   * Pelo trabalho todo, por carga ou por hora — 22-10-2026. Mudá-la é mudar o
   * que o número quer dizer: conta como um valor novo. Nula deixa a que lá está.
   */
  base: BaseDoPreco | null = null,
  /**
   * O motivo de uma taxa abaixo do escalão (25-10-2026, d18), já lido por
   * `lerMotivoDaTaxa`: nulo quando a taxa não fica abaixo. Grava-se com a taxa.
   */
  motivoDaTaxa: string | null = null,
): Promise<
  | {
      ok: true;
      antes: { valor: number; taxa: number | null; base: BaseDoPreco };
      avisar: ProfissionalAAvisar[];
      /** O valor, a taxa e a unidade eram os mesmos: só se escreveu o motivo, e ninguém foi incomodado. */
      soOMotivo?: boolean;
      /**
       * Já estava atribuído (11-11-2026): o trabalho FICOU com ele, com o valor
       * e a taxa novos, sem ter de voltar a aceitar. Mais ninguém foi tocado.
       */
      mantem?: { negociacaoId: number; providerId: number; profissional: string };
    }
  | { ok: false; porque: "nao_e_clyon" | "arrumado" | "ja_feito" | "igual" | "ja_pago" }
> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [pedidos] = (await conn.execute(
      "SELECT id, status, valorFixoClyon, taxaClyon, motivoTaxaClyon, baseDoPreco FROM simulatorOrders WHERE id = ? FOR UPDATE",
      [pedidoId],
    )) as [
      Array<{
        status: string | null;
        valorFixoClyon: string | null;
        taxaClyon: string | null;
        motivoTaxaClyon?: string | null;
        baseDoPreco: string | null;
      }>,
      unknown,
    ];
    const p = pedidos[0];
    if (!p || p.valorFixoClyon == null) {
      await conn.rollback();
      return { ok: false, porque: "nao_e_clyon" };
    }
    if (pedidoArrumado(p.status)) {
      await conn.rollback();
      return { ok: false, porque: "arrumado" };
    }
    /*
     * O MESMO VALOR E A MESMA TAXA não são uma mudança: gravá-los outra vez
     * tirava o trabalho a quem o tem e voltava a pedir-lhe «aceito» por nada.
     */
    const baseAntes = lerBase(p.baseDoPreco);
    if (
      Math.abs(Number(p.valorFixoClyon) - valor) < 0.005 &&
      p.taxaClyon != null &&
      Math.abs(Number(p.taxaClyon) - taxa) < 1e-9 &&
      (base == null || base === baseAntes)
    ) {
      /*
       * SÓ O MOTIVO — 25-10-2026 (d18). Um trabalho que já estava abaixo do
       * escalão sem motivo escrito pode recebê-lo sem mexer em mais nada: o
       * valor e a taxa ficam, e ninguém volta a ter de aceitar.
       */
      if (motivoDaTaxa != null && motivoDaTaxa !== (p.motivoTaxaClyon ?? null)) {
        await conn.execute("UPDATE simulatorOrders SET motivoTaxaClyon = ? WHERE id = ?", [motivoDaTaxa, pedidoId]);
        await conn.commit();
        return {
          ok: true,
          soOMotivo: true,
          antes: { valor: Number(p.valorFixoClyon), taxa: Number(p.taxaClyon), base: baseAntes },
          avisar: [],
        };
      }
      await conn.rollback();
      return { ok: false, porque: "igual" };
    }
    const [negs] = (await conn.execute(
      `SELECT n.id, n.providerId, n.estado, n.ofertaClyon, n.execucaoEnviadaEm, n.confirmadoEm, n.pagoEm,
              n.estadoAntesDeCancelar, pr.name AS profissional, pr.phone AS telefone,
              COALESCE(pr.whatsappAvisos, 0) AS whatsappAvisos
         FROM negociacoes n
         JOIN providers pr ON pr.id = n.providerId
        WHERE n.pedidoId = ?
        FOR UPDATE`,
      [pedidoId],
    )) as [
      Array<{
        id: number;
        providerId: number;
        estado: string;
        ofertaClyon: string | null;
        execucaoEnviadaEm: Date | null;
        confirmadoEm: Date | null;
        pagoEm?: Date | null;
        estadoAntesDeCancelar: string | null;
        profissional: string | null;
        telefone: string | null;
        whatsappAvisos: number;
      }>,
      unknown,
    ];
    if (negs.some((n) => n.execucaoEnviadaEm != null || n.confirmadoEm != null)) {
      await conn.rollback();
      return { ok: false, porque: "ja_feito" };
    }

    /*
     * JÁ ATRIBUÍDO, FICA COM ELE — 11-11-2026 (dono, o #505 com o Jorge).
     * *«Só queria mudar o valor porque já está acordado com ele. Redistribuir
     * tem de ser uma opção à parte. Apenas notifique o profissional que já foi
     * atribuído, sem remover o trabalho dele.»*
     *
     * A negociação dele continua «acordada»: muda o valor acordado e a taxa
     * (a conta em degraus de sempre sai deles e do preço do pedido), e a
     * proposta da CLYON passa a ser a do valor novo, já aceite. Ninguém mais é
     * tocado. Se o cliente já pagou, ou ele já recebeu, não se muda aqui: o
     * pagamento ficava diferente do trabalho.
     */
    const atribuida = negs.find((n) => n.estado === "acordada");
    if (atribuida) {
      let clientePagou = false;
      try {
        const [pagos] = (await conn.execute(
          "SELECT COUNT(*) AS pagos FROM pagamentos WHERE negociacaoPaga = ? AND pagoEm IS NOT NULL",
          [atribuida.id],
        )) as [Array<{ pagos: number }>, unknown];
        clientePagou = Number(pagos[0]?.pagos ?? 0) > 0;
      } catch {
        /* sem tabela, sem pagamento */
      }
      if (clientePagou || atribuida.pagoEm != null) {
        await conn.rollback();
        return { ok: false, porque: "ja_pago" };
      }
    }

    await conn.execute(
      `UPDATE simulatorOrders
          SET valorFixoClyon = ?, taxaClyon = ?, precoClienteClyon = ?, valorDesejadoCliente = ?,
              baseDoPreco = COALESCE(?, baseDoPreco), updatedAt = NOW()
        WHERE id = ?`,
      [valor, taxa, valor, valor, base, pedidoId],
    );
    // O motivo vai com a taxa (25-10-2026, d18): nulo quando ela não fica abaixo do escalão.
    await conn.execute("UPDATE simulatorOrders SET motivoTaxaClyon = ? WHERE id = ?", [motivoDaTaxa, pedidoId]);

    if (atribuida) {
      await conn.execute(
        `UPDATE negociacoes
            SET valorAcordado = ?, taxaCliente = 0, taxaProfissional = ?, propostasJson = ?
          WHERE id = ? AND estado = 'acordada'`,
        [valor, taxa, propostaDaClyonAceite(valor), atribuida.id],
      );
      await conn.commit();
      const dele: ProfissionalAAvisar = {
        negociacaoId: Number(atribuida.id),
        providerId: Number(atribuida.providerId),
        profissional: String(atribuida.profissional ?? ""),
        telefone: atribuida.telefone ?? null,
        eraDele: true,
        avisaPorWhatsApp: Number(atribuida.whatsappAvisos) === 1,
      };
      return {
        ok: true,
        antes: { valor: Number(p.valorFixoClyon), taxa: p.taxaClyon == null ? null : Number(p.taxaClyon), base: baseAntes },
        avisar: [dele],
        mantem: { negociacaoId: dele.negociacaoId, providerId: dele.providerId, profissional: dele.profissional },
      };
    }

    const propostas = propostaDaClyonComOValor(valor);
    const avisar: ProfissionalAAvisar[] = [];
    const viva = (e: string) => e === "aberta" || e === "aguarda_contratacao" || e === "acordada";
    const semNinguem = !negs.some((n) => viva(n.estado));
    for (const n of negs) {
      const deVolta =
        semNinguem && (n.estado === "desistida" || (n.estado === "morta" && n.estadoAntesDeCancelar == null));
      if (!viva(n.estado) && !deVolta) continue;
      const eraDele = n.estado === "acordada";
      await conn.execute(
        `UPDATE negociacoes
            SET estado = 'aberta', valorAcordado = NULL, propostasJson = ?,
                taxaCliente = 0, taxaProfissional = ?, atribuidaEm = NULL,
                ofertaClyon = ?
          WHERE id = ?`,
        // Já era dele: pergunta-se só a ele, e aceitar volta a fechar.
        [propostas, taxa, eraDele ? "directa" : (n.ofertaClyon ?? "distribuida"), n.id],
      );
      avisar.push({
        negociacaoId: Number(n.id),
        providerId: Number(n.providerId),
        profissional: String(n.profissional ?? ""),
        telefone: n.telefone ?? null,
        eraDele,
        avisaPorWhatsApp: Number(n.whatsappAvisos) === 1,
      });
    }
    await conn.commit();
    return {
      ok: true,
      antes: { valor: Number(p.valorFixoClyon), taxa: p.taxaClyon == null ? null : Number(p.taxaClyon), base: baseAntes },
      avisar,
    };
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * QUEM TEM UM TRABALHO CLYON NAS MÃOS — para o avisar de que foi cancelado
 * (08-10-2026). As negociações vivas: por responder, aceites à espera de
 * escolha, e a atribuída enquanto não estiver feita. E se o trabalho já foi
 * feito (execução enviada ou confirmada), para o cancelamento o recusar.
 */
/*
 * VOLTAR A OFERECER A QUEM RECUSOU — 19-10-2026, o «Voltar a mandar» da Mesa
 * nos Trabalhos CLYON. Com o MESMO valor: quem recusou volta a tê-lo em aberto,
 * para aceitar ou recusar. A um só (`negociacaoId`) ou a todos os que
 * recusaram. Só antes de haver quem o faça — depois disso, troca-se o
 * profissional. Os que saíram por um cancelamento não voltam por aqui.
 */
export async function voltarAOferecerTrabalhoClyon(
  pedidoId: number,
  negociacaoId: number | null,
): Promise<
  | { ok: true; valor: number; taxa: number | null; avisar: ProfissionalAAvisar[] }
  | { ok: false; porque: "nao_e_clyon" | "arrumado" | "atribuido" | "ninguem" }
> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [pedidos] = (await conn.execute(
      "SELECT valorFixoClyon, taxaClyon, status FROM simulatorOrders WHERE id = ? LIMIT 1 FOR UPDATE",
      [pedidoId],
    )) as [Array<{ valorFixoClyon: string | null; taxaClyon: string | null; status: string | null }>, unknown];
    const p = pedidos[0];
    if (!p || p.valorFixoClyon == null) {
      await conn.rollback();
      return { ok: false, porque: "nao_e_clyon" };
    }
    if (p.status === "cancelado" || p.status === "arquivado") {
      await conn.rollback();
      return { ok: false, porque: "arrumado" };
    }
    const [negs] = (await conn.execute(
      `SELECT n.id, n.providerId, n.estado, n.estadoAntesDeCancelar, n.ofertaClyon, n.retiradaEm,
              pr.name AS profissional, pr.phone AS telefone, COALESCE(pr.whatsappAvisos, 0) AS whatsappAvisos
         FROM negociacoes n
         JOIN providers pr ON pr.id = n.providerId
        WHERE n.pedidoId = ?
        FOR UPDATE`,
      [pedidoId],
    )) as [
      Array<{
        id: number;
        providerId: number;
        estado: string;
        estadoAntesDeCancelar: string | null;
        ofertaClyon: string | null;
        retiradaEm: Date | null;
        profissional: string | null;
        telefone: string | null;
        whatsappAvisos: number;
      }>,
      unknown,
    ];
    if (negs.some((n) => n.estado === "acordada")) {
      await conn.rollback();
      return { ok: false, porque: "atribuido" };
    }
    const recusou = (n: { estado: string; estadoAntesDeCancelar: string | null }) =>
      n.estado === "desistida" || (n.estado === "morta" && n.estadoAntesDeCancelar == null);
    // d137: a empresa tirada do trabalho não volta no «a todos» — só escolhida à mão.
    const alvos = negs.filter((n) =>
      negociacaoId == null ? recusou(n) && n.retiradaEm == null : recusou(n) && Number(n.id) === negociacaoId,
    );
    if (alvos.length === 0) {
      await conn.rollback();
      return { ok: false, porque: "ninguem" };
    }
    const valor = Number(p.valorFixoClyon);
    const propostas = propostaDaClyonComOValor(valor);
    const avisar: ProfissionalAAvisar[] = [];
    for (const n of alvos) {
      await conn.execute(
        `UPDATE negociacoes
            SET estado = 'aberta', valorAcordado = NULL, propostasJson = ?, atribuidaEm = NULL,
                ofertaClyon = ?, retiradaEm = NULL
          WHERE id = ?`,
        [propostas, n.ofertaClyon ?? "distribuida", n.id],
      );
      avisar.push({
        negociacaoId: Number(n.id),
        providerId: Number(n.providerId),
        profissional: String(n.profissional ?? ""),
        telefone: n.telefone ?? null,
        eraDele: false,
        avisaPorWhatsApp: Number(n.whatsappAvisos) === 1,
      });
    }
    await conn.commit();
    return { ok: true, valor, taxa: p.taxaClyon == null ? null : Number(p.taxaClyon), avisar };
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * MUDAR O TIPO A MEIO — 20-10-2026 (a Mesa e os Trabalhos CLYON num só, fase 4).
 *
 * *«Passar a negociação» quando ninguém aceita o valor fixo, e o contrário
 * enquanto ninguém foi contratado* — decisão do dono.
 *
 * Os dois caminhos fazem o mesmo à mesa: as negociações abertas e as recusas
 * passam a «morta», e a distribuição que vem a seguir (o «Negociação» ou a
 * oferta a valor fixo de sempre) reabre-as com o tipo novo — `criarNegociacao`
 * com `reabrir` repõe as propostas, o link e o `ofertaClyon`. A recusa de um
 * valor fixo não é recusar o trabalho: numa negociação, quem recusou pode
 * propor o seu. Para negociação, o pedido perde o valor fixo, o preço ao
 * cliente e a taxa.
 *
 * Quem aceitou, ou já tem o trabalho, trava a mudança: aí há um compromisso.
 * Devolve os nomes de quem tinha a negociação aberta, para o histórico.
 */
export async function prepararAMudancaDeTipo(
  pedidoId: number,
  para: "negociacao" | "valor_fixo",
): Promise<
  | { ok: true; tinham: string[] }
  | { ok: false; porque: "nao_existe" | "ja_e" | "fechado" | "comprometido" }
> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [pedidos] = (await conn.execute(
      "SELECT valorFixoClyon, status FROM simulatorOrders WHERE id = ? LIMIT 1 FOR UPDATE",
      [pedidoId],
    )) as [Array<{ valorFixoClyon: string | null; status: string | null }>, unknown];
    const p = pedidos[0];
    if (!p) {
      await conn.rollback();
      return { ok: false, porque: "nao_existe" };
    }
    if ((p.valorFixoClyon != null) === (para === "valor_fixo")) {
      await conn.rollback();
      return { ok: false, porque: "ja_e" };
    }
    if (pedidoArrumado(p.status) || p.status === "concluido") {
      await conn.rollback();
      return { ok: false, porque: "fechado" };
    }
    const [negs] = (await conn.execute(
      `SELECT n.estado, pr.name AS profissional
         FROM negociacoes n
         JOIN providers pr ON pr.id = n.providerId
        WHERE n.pedidoId = ?
        FOR UPDATE`,
      [pedidoId],
    )) as [Array<{ estado: string; profissional: string | null }>, unknown];
    if (negs.some((n) => n.estado === "acordada" || n.estado === "aguarda_contratacao")) {
      await conn.rollback();
      return { ok: false, porque: "comprometido" };
    }
    await conn.execute(
      `UPDATE negociacoes SET estado = 'morta', updatedAt = NOW()
        WHERE pedidoId = ? AND estado IN ('aberta', 'desistida')`,
      [pedidoId],
    );
    if (para === "negociacao") {
      await conn.execute(
        "UPDATE simulatorOrders SET valorFixoClyon = NULL, precoClienteClyon = NULL, taxaClyon = NULL, updatedAt = NOW() WHERE id = ?",
        [pedidoId],
      );
    }
    await conn.commit();
    return {
      ok: true,
      tinham: negs.filter((n) => n.estado === "aberta").map((n) => String(n.profissional ?? "")),
    };
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

/** O que dizer quando a mudança de tipo não se faz. */
export const PORQUE_NAO_MUDA_DE_TIPO: Record<"nao_existe" | "ja_e" | "fechado" | "comprometido", [string, number]> = {
  nao_existe: ["Pedido não encontrado.", 404],
  ja_e: ["O pedido já é desse tipo.", 409],
  fechado: ["Este pedido está fechado (concluído, cancelado ou arquivado) — restaure-o primeiro.", 409],
  comprometido: [
    "Alguém já aceitou ou já tem o trabalho — há um compromisso. Desista dessa negociação, ou cancele, primeiro.",
    409,
  ],
};

export async function quemTemOTrabalhoClyon(pedidoId: number): Promise<{
  eClyon: boolean;
  jaFeito: boolean;
  vivos: ProfissionalAAvisar[];
}> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [pedidos] = (await pool.execute(
    "SELECT valorFixoClyon FROM simulatorOrders WHERE id = ? LIMIT 1",
    [pedidoId],
  )) as [Array<{ valorFixoClyon: string | null }>, unknown];
  const eClyon = pedidos[0]?.valorFixoClyon != null;
  const [negs] = (await pool.execute(
    `SELECT n.id, n.providerId, n.estado, n.execucaoEnviadaEm, n.confirmadoEm,
            pr.name AS profissional, pr.phone AS telefone, COALESCE(pr.whatsappAvisos, 0) AS whatsappAvisos
       FROM negociacoes n
       JOIN providers pr ON pr.id = n.providerId
      WHERE n.pedidoId = ?`,
    [pedidoId],
  )) as [
    Array<{
      id: number;
      providerId: number;
      estado: string;
      execucaoEnviadaEm: Date | null;
      confirmadoEm: Date | null;
      profissional: string | null;
      telefone: string | null;
      whatsappAvisos: number;
    }>,
    unknown,
  ];
  return {
    eClyon,
    jaFeito: negs.some((n) => n.execucaoEnviadaEm != null || n.confirmadoEm != null),
    vivos: negs
      .filter((n) => n.estado === "aberta" || n.estado === "aguarda_contratacao" || n.estado === "acordada")
      .map((n) => ({
        negociacaoId: Number(n.id),
        providerId: Number(n.providerId),
        profissional: String(n.profissional ?? ""),
        telefone: n.telefone ?? null,
        eraDele: n.estado === "acordada",
        avisaPorWhatsApp: Number(n.whatsappAvisos) === 1,
      })),
  };
}

/**
 * QUANDO O ÚLTIMO RECUSA, VOLTA AOS OUTROS — 08-10-2026.
 *
 * Num Trabalho CLYON em que o escolhido recusou o valor novo (ou recusou e não
 * sobra ninguém a quem a pergunta esteja feita), os profissionais que tinham
 * ficado de fora quando ele foi escolhido voltam a tê-lo para aceitar, no
 * valor de agora. Esses são os «mortos» sem memória de estado — os que um
 * cancelamento matou guardaram o estado (`estadoAntesDeCancelar`) e não
 * contam.
 *
 * Não faz nada se ainda houver alguém com a pergunta feita, se o pedido não
 * for um Trabalho CLYON activo, ou se não houver ninguém para trazer de volta.
 */
/**
 * GRAVAR A RESPOSTA A UM TRABALHO CLYON — só se o valor que ele viu ainda for
 * o que está em cima da mesa (08-10-2026).
 *
 * Desde que o valor se pode mudar depois de oferecido, um ecrã aberto há uma
 * hora pode estar a mostrar 350 € quando a CLYON já pôs 250 €. Aceitar ali
 * prendia-o a um número que nunca leu. Tranca-se a linha, lê-se a proposta
 * pendente, e só se grava se for a mesma — o que também fecha a corrida
 * com uma mudança de valor que entre ao mesmo tempo.
 */
export async function gravarRespostaAOfertaClyon(
  negociacaoId: number,
  valorQueViu: number | null,
  dados: { estado: string; valorAcordado: number | null; propostasJson: string },
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [linhas] = (await conn.execute(
      "SELECT propostasJson FROM negociacoes WHERE id = ? FOR UPDATE",
      [negociacaoId],
    )) as [Array<{ propostasJson: string | null }>, unknown];
    if (!linhas[0]) {
      await conn.rollback();
      return false;
    }
    if (valorQueViu != null) {
      let pendente: number | null = null;
      try {
        const lista = JSON.parse(linhas[0].propostasJson ?? "[]");
        if (Array.isArray(lista)) {
          for (let i = lista.length - 1; i >= 0; i--) {
            if (lista[i]?.estado === "pendente") {
              pendente = Number(lista[i].valor);
              break;
            }
          }
        }
      } catch {
        pendente = null;
      }
      if (pendente == null || !Number.isFinite(pendente) || Math.abs(pendente - valorQueViu) >= 0.005) {
        await conn.rollback();
        return false;
      }
    }
    await conn.execute(
      "UPDATE negociacoes SET estado = ?, valorAcordado = ?, propostasJson = ? WHERE id = ?",
      [dados.estado, dados.valorAcordado, dados.propostasJson, negociacaoId],
    );
    await conn.commit();
    return true;
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

export async function reabrirOsOutrosDoTrabalhoClyon(
  pedidoId: number,
): Promise<{ valor: number; taxa: number; quem: ProfissionalAAvisar[] }> {
  const nada = { valor: 0, taxa: 0, quem: [] as ProfissionalAAvisar[] };
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return nada;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [pedidos] = (await conn.execute(
      "SELECT status, valorFixoClyon, taxaClyon FROM simulatorOrders WHERE id = ? FOR UPDATE",
      [pedidoId],
    )) as [Array<{ status: string | null; valorFixoClyon: string | null; taxaClyon: string | null }>, unknown];
    const p = pedidos[0];
    if (!p || p.valorFixoClyon == null || pedidoArrumado(p.status)) {
      await conn.rollback();
      return nada;
    }
    const [negs] = (await conn.execute(
      `SELECT n.id, n.providerId, n.estado, n.estadoAntesDeCancelar,
              pr.name AS profissional, pr.phone AS telefone, COALESCE(pr.whatsappAvisos, 0) AS whatsappAvisos
         FROM negociacoes n
         JOIN providers pr ON pr.id = n.providerId
        WHERE n.pedidoId = ?
        FOR UPDATE`,
      [pedidoId],
    )) as [
      Array<{
        id: number;
        providerId: number;
        estado: string;
        estadoAntesDeCancelar: string | null;
        profissional: string | null;
        telefone: string | null;
        whatsappAvisos: number;
      }>,
      unknown,
    ];
    if (negs.some((n) => n.estado === "aberta" || n.estado === "aguarda_contratacao" || n.estado === "acordada")) {
      await conn.rollback();
      return nada;
    }
    const deFora = negs.filter((n) => n.estado === "morta" && n.estadoAntesDeCancelar == null);
    if (deFora.length === 0) {
      await conn.rollback();
      return nada;
    }
    const valor = Number(p.valorFixoClyon);
    const taxa = p.taxaClyon == null ? 0 : Number(p.taxaClyon);
    const propostas = propostaDaClyonComOValor(valor);
    for (const n of deFora) {
      await conn.execute(
        `UPDATE negociacoes
            SET estado = 'aberta', valorAcordado = NULL, propostasJson = ?,
                taxaCliente = 0, taxaProfissional = ?, atribuidaEm = NULL, ofertaClyon = 'distribuida'
          WHERE id = ?`,
        [propostas, taxa, n.id],
      );
    }
    await conn.commit();
    return { valor, taxa, quem: deFora.map((n) => ({
      negociacaoId: Number(n.id),
      providerId: Number(n.providerId),
      profissional: String(n.profissional ?? ""),
      telefone: n.telefone ?? null,
      eraDele: false,
      avisaPorWhatsApp: Number(n.whatsappAvisos) === 1,
    })) };
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

export type AtribuicaoDaOferta =
  | { ok: true; pedidoId: number; providerId: number; encerradas: number }
  | { ok: false; porque: "nao_encontrada" | "nao_e_oferta" | "nao_aceitou" | "ja_atribuida" };

/**
 * DAR O TRABALHO A UM PROFISSIONAL QUE ACEITOU A OFERTA — numa transacção.
 *
 * Chamada pela escolha no backoffice e pelo «aceitar» de uma oferta directa.
 * As duas podem acontecer ao mesmo tempo para o mesmo trabalho (dois cliques,
 * dois profissionais), e só uma pode ganhar: o que conta é a base, e não o
 * que o ecrã de cada um julgava.
 *
 * A ORDEM DAS TRANCAS É SEMPRE A MESMA — primeiro o pedido, depois as
 * negociações. Prender primeiro a negociação de cada um e só depois o pedido
 * deixava duas transacções a esperar uma pela outra: cada uma segurava a sua
 * negociação e precisava da do outro para a pôr «morta».
 */
export async function atribuirOfertaClyon(negociacaoId: number): Promise<AtribuicaoDaOferta> {
  await ensureNegociacoesTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  // Sem tranca: só para saber de que pedido é. O estado relê-se depois de preso.
  const [soPedido] = (await pool.execute("SELECT pedidoId FROM negociacoes WHERE id = ? LIMIT 1", [
    negociacaoId,
  ])) as [Array<{ pedidoId: number }>, unknown];
  if (!soPedido[0]) return { ok: false, porque: "nao_encontrada" };
  const pedidoId = Number(soPedido[0].pedidoId);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute("SELECT id FROM simulatorOrders WHERE id = ? FOR UPDATE", [pedidoId]);
    const [linhas] = (await conn.execute(
      `SELECT id, providerId, estado, ofertaClyon FROM negociacoes
        WHERE pedidoId = ? FOR UPDATE`,
      [pedidoId],
    )) as [Array<{ id: number; providerId: number; estado: string; ofertaClyon: string | null }>, unknown];
    const esta = linhas.find((l) => Number(l.id) === negociacaoId);
    const desistir = async (porque: Exclude<AtribuicaoDaOferta, { ok: true }>["porque"]) => {
      await conn.rollback();
      return { ok: false as const, porque };
    };
    if (!esta) return await desistir("nao_encontrada");
    if (!esta.ofertaClyon) return await desistir("nao_e_oferta");
    if (linhas.some((l) => l.estado === "acordada")) return await desistir("ja_atribuida");
    if (esta.estado !== "aguarda_contratacao") return await desistir("nao_aceitou");

    await conn.execute("UPDATE negociacoes SET estado = 'acordada', atribuidaEm = NOW() WHERE id = ?", [
      negociacaoId,
    ]);
    const [res] = (await conn.execute(
      `UPDATE negociacoes SET estado = 'morta'
        WHERE pedidoId = ? AND id <> ? AND estado IN ('aberta', 'aguarda_contratacao')`,
      [pedidoId, negociacaoId],
    )) as any[];
    await conn.commit();
    // d146b: atribuído — as perguntas da Vitória aos parceiros deste pedido fecham logo.
    await import("./vitoria-agente/perguntas-fecham-com-o-pedido").then((m) => m.fecharAsPerguntasDoPedido(pedidoId, "contratado")).catch(() => 0);
    return {
      ok: true,
      pedidoId,
      providerId: Number(esta.providerId),
      encerradas: Number(res.affectedRows ?? 0),
    };
  } catch (e) {
    try {
      await conn.rollback();
    } catch {
      /* a ligação já caiu — o erro de cima é o que interessa */
    }
    throw e;
  } finally {
    conn.release();
  }
}

export type AtribuicaoDirecta =
  | {
      ok: true;
      pedidoId: number;
      negociacaoId: number;
      providerId: number;
      profissional: string;
      valor: number;
      taxa: number;
      /** Os outros que tinham a oferta em aberto e ficaram de fora. */
      encerradas: number;
    }
  | {
      ok: false;
      porque: "nao_e_clyon" | "arrumado" | "ja_feito" | "outro_tem" | "ja_e_dele" | "sem_profissional" | "sem_taxa";
      detalhe?: string;
    };

/**
 * ATRIBUIR DIRECTAMENTE UM TRABALHO CLYON — 11-11-2026 (dono, o #591).
 *
 * *«Quero só atribuir o pedido a ele e ficar ligado a ele, sem ele ter de
 * fazer nada.»* O acordo foi feito por fora (ao telefone, em pessoa): a
 * negociação dele nasce, ou volta, já «acordada», com o valor fixo e a taxa
 * do pedido — sem oferta para aceitar e sem distribuir a mais ninguém. Quem
 * tinha a oferta em aberto fica «morta», como quando a CLYON escolhe.
 *
 * Numa transacção, com as trancas pela ordem de sempre (o pedido, depois as
 * negociações). Recusa-se num pedido arrumado, num trabalho já feito, e quando
 * outro profissional já o tem (aí é «Trocar profissional»).
 */
export async function atribuirDirectamenteTrabalhoClyon(
  pedidoId: number,
  providerId: number,
): Promise<AtribuicaoDirecta> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [provs] = (await pool.execute(
    "SELECT id, name, estado FROM providers WHERE id = ? AND isClyon = 0 LIMIT 1",
    [providerId],
  )) as [Array<{ id: number; name: string | null; estado: string | null }>, unknown];
  const prov = provs[0];
  if (!prov || prov.estado === "apagado") return { ok: false, porque: "sem_profissional" };

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [pedidos] = (await conn.execute(
      "SELECT id, status, valorFixoClyon, taxaClyon, dataAgendada FROM simulatorOrders WHERE id = ? FOR UPDATE",
      [pedidoId],
    )) as [
      Array<{ status: string | null; valorFixoClyon: string | null; taxaClyon: string | null; dataAgendada: Date | null }>,
      unknown,
    ];
    const p = pedidos[0];
    const desistir = async (porque: Exclude<AtribuicaoDirecta, { ok: true }>["porque"], detalhe?: string) => {
      await conn.rollback();
      return { ok: false as const, porque, detalhe };
    };
    if (!p || p.valorFixoClyon == null) return await desistir("nao_e_clyon");
    if (pedidoArrumado(p.status)) return await desistir("arrumado");
    if (p.taxaClyon == null) return await desistir("sem_taxa");
    const [negs] = (await conn.execute(
      `SELECT n.id, n.providerId, n.estado, n.execucaoEnviadaEm, n.confirmadoEm, pr.name AS profissional
         FROM negociacoes n
         LEFT JOIN providers pr ON pr.id = n.providerId
        WHERE n.pedidoId = ?
        FOR UPDATE`,
      [pedidoId],
    )) as [
      Array<{
        id: number;
        providerId: number;
        estado: string;
        execucaoEnviadaEm: Date | null;
        confirmadoEm: Date | null;
        profissional: string | null;
      }>,
      unknown,
    ];
    if (negs.some((n) => n.execucaoEnviadaEm != null || n.confirmadoEm != null)) return await desistir("ja_feito");
    const acordada = negs.find((n) => n.estado === "acordada");
    if (acordada) {
      return Number(acordada.providerId) === providerId
        ? await desistir("ja_e_dele")
        : await desistir("outro_tem", String(acordada.profissional ?? ""));
    }

    const valor = Number(p.valorFixoClyon);
    const taxa = Number(p.taxaClyon);
    let negociacaoId = Number(negs.find((n) => Number(n.providerId) === providerId)?.id ?? 0);
    if (!negociacaoId) {
      // O acesso é pelo painel; o token desta linha não sai para lado nenhum.
      const { randomBytes, createHash } = await import("crypto");
      const hash = createHash("sha256").update(randomBytes(32)).digest("hex");
      const [r] = (await conn.execute(
        `INSERT INTO negociacoes (pedidoId, providerId, acessoTokenHash, acessoTokenExpiraEm, propostasJson)
         VALUES (?, ?, ?, NULL, '[]')`,
        [pedidoId, providerId, hash],
      )) as [{ insertId?: number }, unknown];
      negociacaoId = Number(r.insertId);
    }
    await conn.execute(
      `UPDATE negociacoes
          SET estado = 'acordada', valorAcordado = ?, propostasJson = ?,
              taxaCliente = 0, taxaProfissional = ?, formaDePagamento = 'na_plataforma', acrescimoPagamento = NULL,
              ofertaClyon = 'directa', atribuidaEm = NOW(), estadoAntesDeCancelar = NULL,
              -- O dia do pedido é o dia combinado, se ainda não houver outro.
              dataCombinada = COALESCE(dataCombinada, ?)
        WHERE id = ?`,
      [valor, propostaDaClyonAceite(valor), taxa, p.dataAgendada ?? null, negociacaoId],
    );
    const [res] = (await conn.execute(
      `UPDATE negociacoes SET estado = 'morta'
        WHERE pedidoId = ? AND id <> ? AND estado IN ('aberta', 'aguarda_contratacao')`,
      [pedidoId, negociacaoId],
    )) as any[];
    await conn.commit();
    return {
      ok: true,
      pedidoId,
      negociacaoId,
      providerId,
      profissional: String(prov.name ?? ""),
      valor,
      taxa,
      encerradas: Number(res?.affectedRows ?? 0),
    };
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

export type OfertaClyonNaBase = {
  pedidoId: number;
  servico: string | null;
  localidade: string | null;
  morada: string | null;
  dataAgendada: Date | null;
  valorFixo: number;
  /** O que o cliente paga, sem IVA. Nulo nos que ainda não o têm (08-10-2026). */
  precoAoCliente: number | null;
  /** A taxa (0,10 / 0,15 / 0,20). Nula nos antigos: o valor era o que o pro recebia. */
  taxa: number | null;
  /** Porque fica abaixo do escalão (25-10-2026, d18); nulo quando não fica, ou nos de antes. */
  motivoDaTaxa: string | null;
  cliente: string | null;
  telefone: string | null;
  /** d211: o segundo contacto, opcional. */
  segundoContactoNome: string | null;
  segundoContactoTelefone: string | null;
  estadoDoPedido: string | null;
  criadoEm: Date | null;
  /** A nota do pedido, a mesma da Mesa (19-10-2026). */
  notasInternas: string | null;
  /** Quando se abriu, já concluído — o «por ver» da Mesa (19-10-2026). */
  concluidoVistoEm: Date | null;
  /** Quando a proposta foi ao cliente (21-10-2026); nula se ainda não foi, ou se o preço mudou. */
  propostaEnviadaEm: Date | null;
  /** Quando o cliente aceitou esse preço na app (28-10-2026, S7); nula sem resposta. */
  precoAceiteEm: Date | null;
  /** De onde entrou o pedido (`origemPedido` do rawOrderJson). */
  origem: string | null;
  /** Pelo trabalho todo, por carga ou por hora (22-10-2026). */
  base: string | null;
  /** d164: a viatura da proposta por carga (chave de `viaturas.ts`); nula sem escolha. */
  viaturaDaCarga?: string | null;
  negociacoes: Array<{
    negociacaoId: number;
    providerId: number;
    profissional: string;
    /** O telefone e quem responde pela empresa — vão na adjudicação ao cliente (22-10-2026). */
    telefone: string | null;
    responsavel: string | null;
    estado: string;
    modo: string | null;
    dataCombinada: Date | null;
    atribuidaEm: Date | null;
    /** A última mudança da negociação — num «aceitou», é quando aceitou (d14, «Do nosso lado»). */
    actualizadaEm: Date | null;
    execucaoEnviadaEm: Date | null;
    confirmadoEm: Date | null;
    pagoEm: Date | null;
    /** A prova do trabalho feito (nota e fotografias), a nota e o comentário — como na Mesa. */
    provaJson: string | null;
    estrelas: number | null;
    comentario: string | null;
    avaliadoEm: Date | null;
    /** Sem factura (21-10-2026) — sem IVA ao cliente. */
    semFactura: boolean;
    /** Quando entrou o pagamento do cliente (05-11-2026, d19); nulo enquanto não. */
    clientePagouEm: Date | null;
    /** d82: passado pelo administrador ao caminho em que o cliente paga à CLYON. */
    clientePagaAClyon: { em: Date | null; por: string | null; motivo: string | null } | null;
    /** d137: quando a equipa tirou esta empresa do trabalho; nula = nunca. */
    retiradaEm?: Date | null;
  }>;
};

/** Os trabalhos CLYON, os mais recentes primeiro, cada um com quem o recebeu. */
/*
 * A PROPOSTA FOI AO CLIENTE — 21-10-2026. Marca-se quando sai pelo WhatsApp
 * da CLYON e quando se abre no WhatsApp de quem está ao backoffice; limpa-se
 * quando o valor ou o preço mudam. Só toca em Trabalhos CLYON.
 */
/*
 * OS TRABALHOS CLYON COM O PREÇO NO CLIENTE — 28-10-2026 (d12). Só leitura, e
 * larga: o prazo, quem aceitou e quem foi escolhido decidem-se em
 * `ficaSemEfeito` (prazo-do-cliente-clyon.ts), com as datas lidas em UTC.
 */
export async function trabalhosClyonComOPrecoNoCliente(): Promise<
  Array<{
    id: number;
    valorFixoClyon: number | null;
    status: string | null;
    propostaEnviadaEm: Date | null;
    serviceType: string | null;
    city: string | null;
    /** As respostas do cliente — 31-10-2026 (d2). Ver `clienteRespondeu`. */
    precoAceiteEm?: Date | null;
    ultimaMensagemDoClienteEm?: Date | null;
    passadaAUmaPessoaEm?: Date | null;
    semEfeitoAvisadoEm?: Date | null;
  }>
> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];
  const [linhas] = (await pool.execute(
    `SELECT id, valorFixoClyon, status, propostaEnviadaEm, serviceType, city, precoAceiteEm, contactPhone
       FROM simulatorOrders
      WHERE valorFixoClyon IS NOT NULL AND propostaEnviadaEm IS NOT NULL
        AND (status IS NULL OR status NOT IN ('arquivado', 'cancelado', 'concluido', 'rejeitado'))
      ORDER BY id ASC
      LIMIT 200`,
  )) as [Array<Record<string, unknown>>, unknown];
  const ids = linhas.map((l) => Number(l.id));
  const [respostas, avisados] = await Promise.all([
    respostasDoClienteNoWhatsApp(linhas.map((l) => (l.contactPhone as string) ?? null)),
    semEfeitoJaAvisado(ids),
  ]);
  const data = (v: unknown) => (v ? new Date(v as string) : null);
  return linhas.map((l) => {
    const r = respostas.get(noveDigitos(l.contactPhone));
    return {
      id: Number(l.id),
      valorFixoClyon: l.valorFixoClyon == null ? null : Number(l.valorFixoClyon),
      status: (l.status as string) ?? null,
      propostaEnviadaEm: data(l.propostaEnviadaEm),
      serviceType: (l.serviceType as string) ?? null,
      city: (l.city as string) ?? null,
      precoAceiteEm: data(l.precoAceiteEm),
      ultimaMensagemDoClienteEm: r?.ultimaMensagemEm ?? null,
      passadaAUmaPessoaEm: r?.passadaEm ?? null,
      semEfeitoAvisadoEm: avisados.get(Number(l.id)) ?? null,
    };
  });
}

/** Os últimos nove algarismos de um telefone — como a ponte e a Mesa os comparam. Vazio abaixo de nove. */
function noveDigitos(v: unknown): string {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : "";
}

/*
 * O CLIENTE RESPONDEU NO WHATSAPP? — 31-10-2026 (d2). Só leitura. Para cada
 * telefone, a última mensagem que ELE escreveu («in») e quando a conversa
 * passou a uma pessoa (`whatsappInterrompidos`) — dos últimos 30 dias. Quem
 * compara com o envio do preço é `clienteRespondeu` (prazo-do-cliente-clyon.ts):
 * as duas datas e a `propostaEnviadaEm` lêem-se da base da mesma maneira.
 * Falha fechada: se a leitura falhar, lança — a rotina não arquiva sem saber
 * se o cliente respondeu (a Mesa apanha o erro e mostra o resto).
 */
export async function respostasDoClienteNoWhatsApp(
  telefones: Array<string | null>,
): Promise<Map<string, { ultimaMensagemEm: Date | null; passadaEm: Date | null; ultimaDaVitoriaEm?: Date | null }>> {
  const m = new Map<string, { ultimaMensagemEm: Date | null; passadaEm: Date | null; ultimaDaVitoriaEm?: Date | null }>();
  const noves = [...new Set(telefones.map(noveDigitos).filter(Boolean))];
  if (noves.length === 0) return m;
  const pool = await getPool();
  if (!pool) return m;
  const data = (v: unknown) => (v ? new Date(v as string) : null);
  const vazio = () => ({ ultimaMensagemEm: null as Date | null, passadaEm: null as Date | null, ultimaDaVitoriaEm: null as Date | null });
  const marcas = noves.map(() => "?").join(",");
  try {
    await ensureWhatsappMensagensTable();
    const [linhas] = (await pool.execute(
      `SELECT RIGHT(telefone, 9) AS t, MAX(criadoEm) AS em
         FROM whatsappMensagens
        WHERE direccao = 'in' AND criadoEm > NOW() - INTERVAL 30 DAY
          AND RIGHT(telefone, 9) IN (${marcas})
        GROUP BY RIGHT(telefone, 9)`,
      noves,
    )) as [Array<{ t: string; em: unknown }>, unknown];
    for (const l of linhas) {
      const r = m.get(String(l.t)) ?? vazio();
      r.ultimaMensagemEm = data(l.em);
      m.set(String(l.t), r);
    }
    // d119: a última resposta da Vitória (não à mão) — com ela depois da do cliente, não é «connosco».
    const [daVitoria] = (await pool.execute(
      `SELECT RIGHT(telefone, 9) AS t, MAX(criadoEm) AS em
         FROM whatsappMensagens
        WHERE direccao = 'out' AND texto NOT LIKE '[à mão]%' AND criadoEm > NOW() - INTERVAL 30 DAY
          AND RIGHT(telefone, 9) IN (${marcas})
        GROUP BY RIGHT(telefone, 9)`,
      noves,
    )) as [Array<{ t: string; em: unknown }>, unknown];
    for (const l of daVitoria) {
      const r = m.get(String(l.t)) ?? vazio();
      r.ultimaDaVitoriaEm = data(l.em);
      m.set(String(l.t), r);
    }
  } catch (err) {
    console.error("[respostasDoClienteNoWhatsApp] mensagens:", err);
    throw err;
  }
  try {
    await ensureWhatsappEstadoTables();
    const [linhas] = (await pool.execute(
      `SELECT RIGHT(telefone, 9) AS t, MAX(criadoEm) AS em
         FROM whatsappInterrompidos
        WHERE RIGHT(telefone, 9) IN (${marcas})
        GROUP BY RIGHT(telefone, 9)`,
      noves,
    )) as [Array<{ t: string; em: unknown }>, unknown];
    for (const l of linhas) {
      const r = m.get(String(l.t)) ?? vazio();
      r.passadaEm = data(l.em);
      m.set(String(l.t), r);
    }
  } catch (err) {
    console.error("[respostasDoClienteNoWhatsApp] passadas a uma pessoa:", err);
    throw err;
  }
  return m;
}

/*
 * OS QUE A ROTINA DAS 72 HORAS JÁ ARQUIVOU — 31-10-2026 (d2). Lê-se no registo
 * permanente (cada arquivamento deixa lá a linha do pedido, «prazo do
 * cliente»), e por isso conta também os de antes desta regra. Um pedido
 * restaurado depois disso não volta a receber o «sem efeito».
 */
export async function semEfeitoJaAvisado(ids: number[]): Promise<Map<number, Date>> {
  const m = new Map<number, Date>();
  const limpos = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (limpos.length === 0) return m;
  const pool = await getPool();
  if (!pool) return m;
  try {
    await ensureRegistoTable();
    const [linhas] = (await pool.execute(
      `SELECT pedidoId, MAX(ocorridoEm) AS em
         FROM registoPermanente
        WHERE acontecimento = 'negociacao_encerrada' AND autorNome = 'prazo do cliente'
          AND pedidoId IN (${limpos.map(() => "?").join(",")})
        GROUP BY pedidoId`,
      limpos,
    )) as [Array<{ pedidoId: number; em: unknown }>, unknown];
    for (const l of linhas) if (l.em) m.set(Number(l.pedidoId), new Date(l.em as string));
  } catch (err) {
    // Sem esta leitura, a rotina não sabe se já avisou: não arquiva ninguém nesta passagem.
    console.error("[semEfeitoJaAvisado]", err);
    throw err;
  }
  return m;
}

export async function marcarPropostaEnviada(pedidoId: number): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "UPDATE simulatorOrders SET propostaEnviadaEm = NOW(), updatedAt = updatedAt WHERE id = ? AND valorFixoClyon IS NOT NULL",
    [pedidoId],
  );
  // d110: o orçamento foi ao cliente — já não se espera pelo «precisa info».
  await sairDoPrecisaInfo(pedidoId, "orcamento").catch(() => {});
}

/**
 * A VIATURA DA PROPOSTA POR CARGA — d164 (30-11-2026). Grava-se com a proposta
 * (o «Enviar pela CLYON» e o «Enviar proposta ao cliente»). Só uma chave de
 * `viaturas.ts`; outra coisa não se grava.
 */
export async function gravarViaturaDaCarga(pedidoId: number, chave: string): Promise<void> {
  const { chaveDaViaturaValida } = await import("./viaturas");
  if (!chaveDaViaturaValida(chave)) return;
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("UPDATE simulatorOrders SET viaturaDaCarga = ?, updatedAt = updatedAt WHERE id = ?", [chave, pedidoId]);
}

/*
 * O ORÇAMENTO DE UMA NEGOCIAÇÃO FOI AO CLIENTE — 21-10-2026. A mesma coluna
 * dos Trabalhos CLYON (`marcarPropostaEnviada`), num pedido que negoceia:
 * «Enviar orçamento» e «Já enviei» na Mesa. Não se limpa: uma proposta que
 * chegue depois é que diz que o cliente ainda não a viu (`orcamentoEnviadoCobre`).
 */
/**
 * HÁ QUANTOS MINUTOS FOI A PROPOSTA AO CLIENTE — 15-11-2026 (d47). Pelo relógio
 * da base (`NOW()` contra `NOW()`), sem fusos pelo meio. Null se nunca foi.
 * O «Enviar pela CLYON» pergunta antes de mandar outra vez a quem já a teve há
 * pouco: ao #623 saiu duas vezes, em português e em inglês.
 */
export async function minutosDesdeAPropostaEnviada(pedidoId: number): Promise<number | null> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    "SELECT TIMESTAMPDIFF(MINUTE, propostaEnviadaEm, NOW()) AS ha FROM simulatorOrders WHERE id = ? AND propostaEnviadaEm IS NOT NULL LIMIT 1",
    [pedidoId],
  )) as [Array<{ ha: number | string | null }>, unknown];
  const ha = rows[0]?.ha;
  return ha == null ? null : Number(ha);
}

/** Abaixo disto, mandar a proposta outra vez pede confirmação (d47). */
export const MINUTOS_PARA_REENVIAR_A_PROPOSTA = 30;

export async function marcarOrcamentoEnviado(pedidoId: number): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "UPDATE simulatorOrders SET propostaEnviadaEm = NOW(), updatedAt = updatedAt WHERE id = ? AND valorFixoClyon IS NULL",
    [pedidoId],
  );
  // d110: o orçamento foi ao cliente — já não se espera pelo «precisa info».
  await sairDoPrecisaInfo(pedidoId, "orcamento").catch(() => {});
}

/**
 * O PEDIDO QUE AVANÇOU SAI DE «PRECISA INFO» — 24-11-2026 (d110, o #658).
 * Seguiu para os parceiros, chegou a primeira resposta de um parceiro, ou o
 * orçamento foi ao cliente: volta ao estado de um pedido em negociação
 * («atribuído» se alguém o tem, «por atribuir» se não — a regra de
 * `estadoDeVoltaDoPrecisaInfo`), com uma linha no histórico. Pela base, sem o
 * email da mudança de estado, e só se ainda está em «precisa info» (a guarda
 * no UPDATE). Devolve se saiu. Ver `precisa-info-ao-avancar.ts`.
 */
export async function sairDoPrecisaInfo(pedidoId: number, porque: PorqueSaiDoPrecisaInfo): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return false;
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders SET status = ${ESTADO_DE_VOLTA_DO_PRECISA_INFO_SQL}, updatedAt = NOW()
      WHERE id = ? AND status = 'precisa_info'`,
    [pedidoId],
  )) as [{ affectedRows?: number }, unknown];
  const saiu = Number(r?.affectedRows ?? 0) > 0;
  if (saiu) {
    await appendOrderHistory(pedidoId, { type: "note", by: null, message: SAIU_DO_PRECISA_INFO[porque] }).catch(() => {});
  }
  return saiu;
}

/** O mesmo, a partir de uma negociação: o pedido dela, se ainda estiver em «precisa info». */
async function sairDoPrecisaInfoPelaNegociacao(negociacaoId: number, porque: PorqueSaiDoPrecisaInfo): Promise<boolean> {
  const pool = await getPool();
  if (!pool) return false;
  const [linhas] = (await pool.execute(
    `SELECT o.id FROM negociacoes n JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.id = ? AND o.status = 'precisa_info' LIMIT 1`,
    [negociacaoId],
  )) as [Array<{ id: number }>, unknown];
  const pedidoId = Number(linhas[0]?.id ?? 0);
  return pedidoId > 0 ? sairDoPrecisaInfo(pedidoId, porque) : false;
}

/*
 * O VALOR ÚNICO AO CLIENTE — 15-11-2026 (d39). Grava-se (ou tira-se, com null)
 * num pedido que negoceia e ainda está aberto; as negociações não mudam.
 * Devolve se gravou: um Trabalho CLYON, um fechado ou um já contratado não.
 */
export async function gravarValorUnico(pedidoId: number, valor: number | null): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders SET valorUnicoCliente = ?, valorUnicoEm = ${valor == null ? "NULL" : "NOW()"}, updatedAt = updatedAt
      WHERE id = ? AND valorFixoClyon IS NULL
        AND (status IS NULL OR status NOT IN ('cancelado','rejeitado','arquivado','concluido'))
        AND NOT EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = simulatorOrders.id AND n.estado = 'acordada')`,
    [valor, pedidoId],
  )) as any[];
  return Number(r?.affectedRows ?? 0) === 1;
}

/**
 * A NOTA QUE CONTA E O «VERIFICADO» DE CADA PARCEIRO — para o «Escolher por
 * mim» do valor único (d39). A mesma regra da lista das mudanças. Se a leitura
 * falhar, sem notas (nunca todas).
 */
export async function parceirosParaOValorUnico(
  ids: number[],
): Promise<Map<number, { nota: { media: number; quantas: number } | null; verificado: boolean }>> {
  const m = new Map<number, { nota: { media: number; quantas: number } | null; verificado: boolean }>();
  const limpos = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (limpos.length === 0) return m;
  const { SQL_AVALIACAO_QUE_CONTA } = await import("@/lib/avaliacao-que-conta");
  await ensureProvidersSchema();
  await ensureNegociacoesTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return m;
  const marcas = limpos.map(() => "?").join(",");
  const [v] = (await pool.execute(
    `SELECT p.id, ${SQL_DO_VERIFICADO} AS verificado FROM providers p WHERE p.id IN (${marcas})`,
    limpos,
  )) as [Array<{ id: number; verificado: number }>, unknown];
  for (const l of v) m.set(Number(l.id), { nota: null, verificado: Number(l.verificado) === 1 });
  try {
    const [n] = (await pool.execute(
      `SELECT n.providerId, AVG(n.estrelas) AS media, COUNT(*) AS quantas
         FROM negociacoes n
         LEFT JOIN simulatorOrders o ON o.id = n.pedidoId
         JOIN providers p ON p.id = n.providerId
        WHERE n.providerId IN (${marcas})
          AND n.estado = 'acordada' AND n.confirmadoEm IS NOT NULL AND n.estrelas IS NOT NULL
          AND ${SQL_AVALIACAO_QUE_CONTA()}
        GROUP BY n.providerId`,
      limpos,
    )) as [Array<{ providerId: number; media: string | number | null; quantas: number }>, unknown];
    for (const l of n) {
      const k = Number(l.providerId);
      if (l.media != null && m.has(k)) m.set(k, { ...m.get(k)!, nota: { media: Number(l.media), quantas: Number(l.quantas) } });
    }
  } catch (e) {
    console.error("[valor único] as notas não se leram:", e instanceof Error ? e.message : e);
  }
  return m;
}

export async function limparPropostaEnviada(pedidoId: number): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return;
  /*
   * E O «ACEITO ESTE PREÇO» COM ELA — 28-10-2026 (S7). O cliente aceitou um
   * preço que deixou de ser o certo: volta a pedir-se a resposta dele.
   */
  await pool.execute(
    `UPDATE simulatorOrders SET propostaEnviadaEm = NULL, precoAceiteEm = NULL, updatedAt = updatedAt
      WHERE id = ? AND (propostaEnviadaEm IS NOT NULL OR precoAceiteEm IS NOT NULL)`,
    [pedidoId],
  );
}

/**
 * «ACEITO ESTE PREÇO» — 28-10-2026 (d8 fase 2, S7; P2 do dono). O cliente
 * aceita, na app, o preço que a CLYON lhe enviou num Trabalho CLYON. Numa só
 * escrita, e só se o preço que ele viu (`propostaEnviadaEm`, a versão) ainda
 * for o que está enviado, e se ainda não tiver resposta: se a equipa mudou o
 * valor entretanto, não grava. Devolve se gravou.
 */
export async function aceitarPrecoClyon(pedidoId: number, versao: Date): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders SET precoAceiteEm = NOW(), updatedAt = updatedAt
      WHERE id = ? AND valorFixoClyon IS NOT NULL AND propostaEnviadaEm = ? AND precoAceiteEm IS NULL`,
    [pedidoId, versao],
  )) as any[];
  return Number(r?.affectedRows ?? 0) === 1;
}

export async function ofertasClyon(limite = 100): Promise<OfertaClyonNaBase[]> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  await ensureConcluidosVistosTable();
  const pool = await getPool();
  if (!pool) return [];
  const [pedidos] = (await pool.execute(
    `SELECT o.id, o.serviceType, o.city, o.address, o.dataAgendada, o.valorFixoClyon, o.precoClienteClyon, o.taxaClyon,
            o.motivoTaxaClyon,
            o.contactName, o.contactPhone, o.status, o.createdAt, o.baseDoPreco,
            o.segundoContactoNome, o.segundoContactoTelefone,
            -- Como na Mesa (19-10-2026): a nota, o «por ver» e de onde entrou.
            o.notasInternas, v.vistoEm AS concluidoVistoEm,
            o.propostaEnviadaEm, o.precoAceiteEm, o.viaturaDaCarga,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN COALESCE(
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemPedido')),
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$._source')),
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.source'))
            ) END AS origem
       FROM simulatorOrders o
       LEFT JOIN concluidosVistos v ON v.pedidoId = o.id
      WHERE o.valorFixoClyon IS NOT NULL
      ORDER BY o.id DESC
      -- Até mil: é o que a procura pede, para um trabalho antigo se encontrar (19-10-2026).
      LIMIT ${Math.max(1, Math.min(1000, Math.floor(limite)))}`,
  )) as [Array<Record<string, unknown>>, unknown];
  if (pedidos.length === 0) return [];

  const ids = pedidos.map((p) => Number(p.id));
  const [negs] = (await pool.execute(
    `SELECT n.id, n.pedidoId, n.providerId, p.name AS profissional, p.phone AS telefoneDoProfissional,
            p.responsavel, n.estado, n.ofertaClyon,
            n.dataCombinada, n.atribuidaEm, n.execucaoEnviadaEm, n.confirmadoEm, n.pagoEm,
            n.provaJson, n.estrelas, n.comentario, n.avaliadoEm, n.semFactura,
            n.clientePagaAClyonEm, n.clientePagaAClyonPor, n.clientePagaAClyonMotivo,
            n.updatedAt AS actualizadaEm, n.retiradaEm
       FROM negociacoes n
       JOIN providers p ON p.id = n.providerId
      WHERE n.pedidoId IN (${ids.map(() => "?").join(",")})
      ORDER BY n.id ASC`,
    ids,
  )) as [Array<Record<string, unknown>>, unknown];

  const data = (v: unknown) => (v ? new Date(v as string) : null);
  /*
   * O CLIENTE JÁ PAGOU? — 05-11-2026 (d19): o «Enviar valores para pagamento»
   * só aparece enquanto não. À parte, e sem deitar a lista abaixo se a tabela
   * dos pagamentos não existir.
   */
  const pagouEm = new Map<number, Date>();
  if (negs.length > 0) {
    try {
      const negIds = negs.map((n) => Number(n.id));
      const [pagos] = (await pool.execute(
        `SELECT negociacaoPaga, MAX(pagoEm) AS pagoEm FROM pagamentos
          WHERE negociacaoPaga IN (${negIds.map(() => "?").join(",")}) AND pagoEm IS NOT NULL
          GROUP BY negociacaoPaga`,
        negIds,
      )) as [Array<Record<string, unknown>>, unknown];
      for (const p of pagos) {
        const d = data(p.pagoEm);
        if (d) pagouEm.set(Number(p.negociacaoPaga), d);
      }
    } catch (e) {
      console.error("[ofertasClyon] pagamentos do cliente", e);
    }
  }
  const porPedido = new Map<number, OfertaClyonNaBase["negociacoes"]>();
  for (const n of negs) {
    const k = Number(n.pedidoId);
    if (!porPedido.has(k)) porPedido.set(k, []);
    porPedido.get(k)!.push({
      clientePagouEm: pagouEm.get(Number(n.id)) ?? null,
      // d137: a empresa tirada do trabalho.
      retiradaEm: data(n.retiradaEm),
      negociacaoId: Number(n.id),
      providerId: Number(n.providerId),
      profissional: String(n.profissional ?? ""),
      telefone: (n.telefoneDoProfissional as string) ?? null,
      responsavel: (n.responsavel as string) ?? null,
      estado: String(n.estado ?? ""),
      modo: (n.ofertaClyon as string) ?? null,
      dataCombinada: data(n.dataCombinada),
      atribuidaEm: data(n.atribuidaEm),
      actualizadaEm: data(n.actualizadaEm),
      execucaoEnviadaEm: data(n.execucaoEnviadaEm),
      confirmadoEm: data(n.confirmadoEm),
      pagoEm: data(n.pagoEm),
      provaJson: (n.provaJson as string) ?? null,
      estrelas: n.estrelas == null ? null : Number(n.estrelas),
      comentario: (n.comentario as string) ?? null,
      avaliadoEm: data(n.avaliadoEm),
      semFactura: Number(n.semFactura) === 1,
      // d82: o administrador passou-o ao caminho em que o cliente paga à CLYON.
      clientePagaAClyon: n.clientePagaAClyonEm
        ? {
            em: data(n.clientePagaAClyonEm),
            por: (n.clientePagaAClyonPor as string) ?? null,
            motivo: (n.clientePagaAClyonMotivo as string) ?? null,
          }
        : null,
    });
  }

  return pedidos.map((p) => ({
    pedidoId: Number(p.id),
    servico: (p.serviceType as string) ?? null,
    localidade: (p.city as string) ?? null,
    morada: (p.address as string) ?? null,
    dataAgendada: data(p.dataAgendada),
    valorFixo: Number(p.valorFixoClyon),
    precoAoCliente: p.precoClienteClyon == null ? null : Number(p.precoClienteClyon),
    taxa: p.taxaClyon == null ? null : Number(p.taxaClyon),
    motivoDaTaxa: ((p.motivoTaxaClyon as string) ?? "").trim() || null,
    cliente: (p.contactName as string) ?? null,
    telefone: (p.contactPhone as string) ?? null,
    segundoContactoNome: (p.segundoContactoNome as string) ?? null,
    segundoContactoTelefone: (p.segundoContactoTelefone as string) ?? null,
    estadoDoPedido: (p.status as string) ?? null,
    criadoEm: data(p.createdAt),
    notasInternas: (p.notasInternas as string) ?? null,
    concluidoVistoEm: data(p.concluidoVistoEm),
    propostaEnviadaEm: data(p.propostaEnviadaEm),
    precoAceiteEm: data(p.precoAceiteEm),
    origem: (p.origem as string) ?? null,
    base: (p.baseDoPreco as string) ?? null,
    // d164: a viatura da proposta por carga.
    viaturaDaCarga: (p.viaturaDaCarga as string) ?? null,
    negociacoes: porPedido.get(Number(p.id)) ?? [],
  }));
}

/**
 * A NEGOCIAÇÃO QUE O CLIENTE PAGA, NUM TRABALHO CLYON — 05-11-2026 (d19, o
 * «Enviar valores para pagamento»). A acordada (quem ficou com o trabalho),
 * sem factura ou não, se já se pagou ao profissional e se o cliente já pagou.
 * Nula quando ninguém ficou com ele.
 */
export async function aNegociacaoDoTrabalhoClyon(pedidoId: number): Promise<{
  negociacaoId: number;
  dataCombinada: Date | null;
  semFactura: boolean;
  pagoAoProfissionalEm: Date | null;
  clientePagouEm: Date | null;
} | null> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT id, dataCombinada, semFactura, pagoEm FROM negociacoes
      WHERE pedidoId = ? AND estado = 'acordada' AND ofertaClyon IS NOT NULL
      ORDER BY id DESC LIMIT 1`,
    [pedidoId],
  )) as [Array<Record<string, unknown>>, unknown];
  const n = linhas[0];
  if (!n) return null;
  const data = (v: unknown) => (v ? new Date(v as string) : null);
  let clientePagouEm: Date | null = null;
  try {
    const [pagos] = (await pool.execute(
      "SELECT MAX(pagoEm) AS pagoEm FROM pagamentos WHERE negociacaoPaga = ? AND pagoEm IS NOT NULL",
      [Number(n.id)],
    )) as [Array<Record<string, unknown>>, unknown];
    clientePagouEm = data(pagos[0]?.pagoEm);
  } catch {
    /* sem tabela, sem pagamento */
  }
  return {
    negociacaoId: Number(n.id),
    dataCombinada: data(n.dataCombinada),
    semFactura: Number(n.semFactura) === 1,
    pagoAoProfissionalEm: data(n.pagoEm),
    clientePagouEm,
  };
}

/**
 * Este telefone é de um cliente com um trabalho CLYON em curso? Devolve o pedido.
 *
 * O cliente destes trabalhos fala com a CLYON e não com o assistente: o que
 * ele escrever vai para uma pessoa. Ver `tratarMensagemDoCliente`.
 */
export async function pedidoClyonActivoDoTelefone(telefone: string): Promise<number | null> {
  try {
    const noves = telefone.replace(/\D/g, "").slice(-9);
    if (noves.length !== 9) return null;
    await ensureSimulatorOrdersTable();
    const pool = await getPool();
    if (!pool) return null;
    const [rows] = (await pool.execute(
      `SELECT o.id FROM simulatorOrders o
        WHERE o.valorFixoClyon IS NOT NULL
          AND RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) = ?
          AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'rejeitado', 'arquivado', 'concluido'))
          AND o.createdAt > NOW() - INTERVAL 120 DAY
        ORDER BY o.id DESC
        LIMIT 1`,
      [noves],
    )) as [Array<{ id: number }>, unknown];
    return rows[0] ? Number(rows[0].id) : null;
  } catch (e) {
    console.error("[pedidoClyonActivoDoTelefone]", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * PASSAR UM TRABALHO FECHADO PARA OUTRO PROFISSIONAL — 01-10-2026.
 *
 * *«Esse trabalho já foi concluído por outra empresa. Como é que o admin pode
 * marcar no painel para finalizar o pedido, e até editar a empresa?»* — o
 * #368, fechado com a Nova Recolha e feito por outra. O negócio ficava preso a
 * quem não o fez: a carteira dava o dinheiro a um e o trabalho era de outro.
 *
 * O NEGÓCIO MUDA DE MÃOS TAL COMO ESTAVA: o mesmo valor, as mesmas taxas, a
 * mesma forma de pagamento e o dia combinado. O cliente não pode passar a ver
 * outra conta por causa de uma troca que não é dele — e as taxas de hoje
 * podem não ser as do dia em que fechou. As referências de pagamento já
 * geradas acompanham o trabalho.
 *
 * Quem o tinha fica «morta», como quem perde para outro. Não se troca depois
 * de confirmado ou pago: aí o dinheiro já tem dono, e mudar-lho é outra
 * conversa.
 */
export async function passarOTrabalhoAOutroProfissional(
  pedidoId: number,
  novoProviderId: number,
): Promise<
  | { ok: true; negociacaoId: number; deQuem: string; paraQuem: string; valor: number | null; daPropostaDele?: boolean }
  | { ok: false; porque: string }
> {
  await ensureNegociacoesTable();
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [fechadas] = (await pool.execute(
    `SELECT n.id, n.providerId, n.valorAcordado, n.taxaCliente, n.taxaProfissional, n.contratadaEm,
            n.formaDePagamento, n.acrescimoPagamento, n.dataCombinada, n.duracaoMinutos,
            n.confirmadoEm, n.pagoEm, pr.name AS profissionalNome,
            -- Num Trabalho CLYON a marca, a data e a proposta passam também (19-10-2026).
            n.ofertaClyon, n.atribuidaEm, n.propostasJson
       FROM negociacoes n LEFT JOIN providers pr ON pr.id = n.providerId
      WHERE n.pedidoId = ? AND n.estado = 'acordada'`,
    [pedidoId],
  )) as [Array<Record<string, unknown>>, unknown];
  if (fechadas.length !== 1) {
    return { ok: false, porque: "Este pedido não tem um trabalho fechado para passar." };
  }
  const antes = fechadas[0];
  const antesId = Number(antes.id);
  // O que passa para o outro, tal como estava. A base devolve tipos soltos; o
  // mysql2 quer valores que saiba escrever.
  const comoEstava = [
    antes.valorAcordado ?? null,
    antes.taxaCliente ?? null,
    antes.taxaProfissional ?? null,
    antes.formaDePagamento ?? null,
    antes.acrescimoPagamento ?? null,
    antes.dataCombinada ?? null,
    // A duração vai com o dia: é do trabalho, não de quem o faz (03-10-2026).
    antes.duracaoMinutos ?? null,
  ] as Array<string | number | Date | null>;
  if (antes.confirmadoEm || antes.pagoEm) {
    return {
      ok: false,
      porque: "Este trabalho já foi confirmado ou pago — já não se troca quem o fez.",
    };
  }
  if (Number(antes.providerId) === novoProviderId) {
    return { ok: false, porque: "Esse já é o profissional deste trabalho." };
  }

  const [novos] = (await pool.execute(
    "SELECT id, name, estado FROM providers WHERE id = ? AND isClyon = 0 LIMIT 1",
    [novoProviderId],
  )) as [Array<{ id: number; name: string; estado: string | null }>, unknown];
  const novo = novos[0];
  if (!novo || novo.estado === "apagado") {
    return { ok: false, porque: "Profissional não encontrado." };
  }

  let paraId = 0;
  /*
   * URGÊNCIA 29-11-2026 (o #695): quem recebe o trabalho e tem a SUA proposta
   * de pé neste pedido fica com ela (e com as taxas da negociação dele) — é a
   * que o cliente escolheu. Sem ela, o valor do trabalho anterior, como sempre.
   * Ver `passar-o-trabalho.ts`.
   */
  let valorFicou: number | null = antes.valorAcordado != null ? Number(antes.valorAcordado) : null;
  let daPropostaDele = false;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // A linha dele neste pedido — a que já tinha, ou uma nova. O acesso é pelo
    // painel; o token desta linha não sai para lado nenhum.
    const [dele] = (await conn.execute(
      "SELECT id, estado, propostasJson, taxaCliente, taxaProfissional FROM negociacoes WHERE pedidoId = ? AND providerId = ? LIMIT 1 FOR UPDATE",
      [pedidoId, novoProviderId],
    )) as [Array<{ id: number; estado: string | null; propostasJson: string | null; taxaCliente: unknown; taxaProfissional: unknown }>, unknown];
    paraId = dele[0] ? Number(dele[0].id) : 0;
    if (dele[0] && !antes.ofertaClyon) {
      const { valorDeQuemRecebe } = await import("./passar-o-trabalho");
      let propostasDele: import("./negociacao").Proposta[] = [];
      try {
        const l = JSON.parse(String(dele[0].propostasJson ?? "[]"));
        propostasDele = Array.isArray(l) ? (l as import("./negociacao").Proposta[]) : [];
      } catch {
        propostasDele = [];
      }
      const v = valorDeQuemRecebe({ estado: dele[0].estado, propostas: propostasDele }, valorFicou);
      if (v.daPropostaDele && v.valor != null) {
        daPropostaDele = true;
        valorFicou = v.valor;
        comoEstava[0] = v.valor;
        if (dele[0].taxaCliente != null) comoEstava[1] = dele[0].taxaCliente as string | number;
        if (dele[0].taxaProfissional != null) comoEstava[2] = dele[0].taxaProfissional as string | number;
        await conn.execute("UPDATE negociacoes SET propostasJson = ? WHERE id = ?", [JSON.stringify(v.propostas ?? propostasDele), paraId]);
      }
    }
    if (!paraId) {
      const { randomBytes, createHash } = await import("crypto");
      const hash = createHash("sha256").update(randomBytes(32)).digest("hex");
      const [r] = (await conn.execute(
        `INSERT INTO negociacoes (pedidoId, providerId, acessoTokenHash, acessoTokenExpiraEm, propostasJson)
         VALUES (?, ?, ?, NULL, '[]')`,
        [pedidoId, novoProviderId, hash],
      )) as [{ insertId?: number }, unknown];
      paraId = Number(r.insertId);
    }

    await conn.execute(
      `UPDATE negociacoes
          SET estado = 'acordada', valorAcordado = ?,
              taxaCliente = ?, taxaProfissional = ?,
              formaDePagamento = ?, acrescimoPagamento = ?, dataCombinada = ?, duracaoMinutos = ?,
              execucaoEnviadaEm = NULL, provaJson = NULL, feitoEm = NULL, confirmadoEm = NULL, pagoEm = NULL,
              aCaminhoEm = NULL, proximoEm = NULL, chegouEm = NULL, chegadaConfirmadaEm = NULL, ajustesJson = NULL,
              valorPorHora = NULL, horasInicioEm = NULL, horasFimEm = NULL, horasMinutos = NULL, horasFaturadas = NULL, valorDasHoras = NULL, horasMarcadasEm = NULL, horasConfirmadasEm = NULL, horasConfirmadasPor = NULL, horasContestadasEm = NULL, horasContestacao = NULL, horasDiasJson = NULL, materiaisUsadosJson = NULL,
              folhaJson = NULL, folhaHistoricoJson = NULL, folhaLembrete2hEm = NULL, folhaLembrete24hEm = NULL, folhaNaMesaEm = NULL, folhaRascunhoJson = NULL
        WHERE id = ?`,
      [...comoEstava, paraId],
    );
    /*
     * UM TRABALHO CLYON CONTINUA A SÊ-LO — 19-10-2026. Sem a marca, a
     * negociação nova contava como uma do site (nos Pagamentos, a conta saía
     * pelas taxas e não pelo valor fixo), e o profissional não a via como
     * Trabalho CLYON.
     */
    /*
     * d163 (30-11-2026): O CONTRATO VAI COM O TRABALHO. A data em que o cliente
     * contratou decide a fatura única (`faturaUnicaDaNegociacao`); passar o
     * trabalho a outro parceiro não é contratar de novo — sem isto, um trabalho
     * contratado antes de 16-12 e passado depois mudava de conta.
     */
    if (antes.contratadaEm) {
      await conn.execute("UPDATE negociacoes SET contratadaEm = ? WHERE id = ?", [antes.contratadaEm as Date | string, paraId]);
    }
    if (antes.ofertaClyon) {
      await conn.execute(
        `UPDATE negociacoes
            SET ofertaClyon = ?, atribuidaEm = COALESCE(?, NOW()), propostasJson = COALESCE(?, propostasJson)
          WHERE id = ?`,
        [String(antes.ofertaClyon), (antes.atribuidaEm as Date | null) ?? null, (antes.propostasJson as string | null) ?? null, paraId],
      );
    }
    await conn.execute("UPDATE negociacoes SET estado = 'morta' WHERE id = ?", [antesId]);
    await conn.commit();
  } catch (e) {
    try {
      await conn.rollback();
    } catch {
      /* a ligação já caiu — o erro de cima é o que interessa */
    }
    throw e;
  } finally {
    conn.release();
  }

  // As referências de pagamento seguem o trabalho. Uma falha aqui não desfaz
  // a troca: fica no registo do servidor, e corrige-se nos Pagamentos.
  try {
    await pool.execute(
      "UPDATE pagamentos SET negociacaoId = ?, providerId = ? WHERE negociacaoId = ?",
      [paraId, novoProviderId, antesId],
    );
    await pool.execute("UPDATE pagamentos SET negociacaoPaga = ? WHERE negociacaoPaga = ?", [
      paraId,
      antesId,
    ]);
  } catch (e) {
    console.error("[passarOTrabalhoAOutroProfissional] pagamentos não acompanharam:", e);
  }

  return {
    ok: true,
    negociacaoId: paraId,
    deQuem: String(antes.profissionalNome ?? ""),
    paraQuem: String(novo.name ?? ""),
    valor: valorFicou,
    daPropostaDele,
  };
}

/**
 * «JÁ ESTÁ FEITO» SEM A PROVA DO PROFISSIONAL — 01-10-2026.
 *
 * A confirmação exige `execucaoEnviadaEm`: é o profissional a dizer que fez.
 * Quando o trabalho foi feito por quem não o diz — outra empresa, ou um
 * profissional que nunca carrega no botão —, a CLYON escreve essa data por
 * ele, sem prova, e a seguir confirma como sempre. Só num trabalho fechado e
 * ainda por entregar.
 */
export async function darPorEntreguePelaClyon(
  negociacaoId: number,
  pedidoId: number,
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE negociacoes SET execucaoEnviadaEm = NOW(), ${FEITO_EM_AO_DAR_POR_FEITO}
      WHERE id = ? AND pedidoId = ? AND estado = 'acordada' AND execucaoEnviadaEm IS NULL`,
    [negociacaoId, pedidoId],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0) > 0;
}

/**
 * DESFAZ O «DADO POR ENTREGUE» DA CLYON — 10-11-2026 (d27).
 *
 * Só para quando a confirmação que vinha a seguir não ficou gravada (ver
 * `confirmar-sem-prova.ts`). Não toca num trabalho confirmado, nem num que
 * tenha a prova do parceiro: esses não foram dados por entregues por nós.
 */
export async function retirarEntregaDadaPelaClyon(
  negociacaoId: number,
  pedidoId: number,
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE negociacoes SET execucaoEnviadaEm = NULL, ${FEITO_EM_APAGADO}
      WHERE id = ? AND pedidoId = ? AND estado = 'acordada'
        AND execucaoEnviadaEm IS NOT NULL AND confirmadoEm IS NULL AND provaJson IS NULL`,
    [negociacaoId, pedidoId],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0) > 0;
}

/** Marca a guia de transporte como verificada por alguém. */
export async function verificarGuiaDeTransporte(
  providerId: number,
  quem: string,
): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    "UPDATE providers SET guiaVerificadaEm = NOW(), guiaVerificadaPor = ? WHERE id = ?",
    [quem.slice(0, 120), providerId],
  );
}

/**
 * Altera o perfil de um profissional — só os campos que vierem.
 *
 * Constrói o UPDATE a partir do que foi pedido, e não a partir de um objeto
 * completo: com um objeto completo, mudar o raio reescrevia as categorias com
 * o que estivesse em memória no painel, que pode estar desactualizado.
 */
export async function actualizarProfissional(
  providerId: number,
  alteracoes: {
    categorias?: string[];
    zonas?: string[];
    raioKm?: number;
    emiteFatura?: boolean;
    regimeIva?: string;
    emiteGuiaTransporte?: boolean;
    numeroTransportador?: string | null;
    destinoDosResiduos?: string | null;
  },
): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const partes: string[] = [];
  const valores: ExecuteValues[] = [];

  // A ficha do backoffice manda o número em cada gravação: o que conta é se
  // mudou (`guia-mudou.ts`, 20-10-2026), senão gravar desfazia a verificação.
  let guiaAntes: { emiteGuiaTransporte: unknown; numeroTransportador: unknown } | undefined;
  if (alteracoes.numeroTransportador) {
    const [linhas] = (await pool.execute(
      "SELECT emiteGuiaTransporte, numeroTransportador FROM providers WHERE id = ? LIMIT 1",
      [providerId],
    )) as any[];
    guiaAntes = (linhas as Array<{ emiteGuiaTransporte: unknown; numeroTransportador: unknown }>)[0];
  }

  if (alteracoes.categorias !== undefined) {
    partes.push("categorias = ?");
    valores.push(JSON.stringify(normalizarCategorias(alteracoes.categorias)));
  }
  if (alteracoes.zonas !== undefined) {
    partes.push("zonas = ?");
    valores.push(JSON.stringify(alteracoes.zonas));
  }
  if (alteracoes.raioKm !== undefined) {
    partes.push("raioKm = ?");
    valores.push(alteracoes.raioKm);
  }
  if (alteracoes.emiteFatura !== undefined) {
    partes.push("emiteFatura = ?");
    valores.push(alteracoes.emiteFatura ? 1 : 0);
  }
  if (alteracoes.regimeIva !== undefined) {
    partes.push("regimeIva = ?");
    valores.push(alteracoes.regimeIva);
  }
  if (alteracoes.emiteGuiaTransporte !== undefined) {
    partes.push("emiteGuiaTransporte = ?");
    valores.push(alteracoes.emiteGuiaTransporte ? 1 : 0);
    // Desligar a guia apaga também a verificação: o que foi confirmado foi um
    // número que ele já não declara ter. Manter o distintivo seria mentir.
    if (!alteracoes.emiteGuiaTransporte) {
      partes.push("guiaVerificadaEm = NULL", "guiaVerificadaPor = NULL");
    }
  }
  if (alteracoes.numeroTransportador !== undefined) {
    partes.push("numeroTransportador = ?");
    valores.push(alteracoes.numeroTransportador);
    // Um número novo não vem verificado. Se ficasse verificado, bastava trocar
    // o número depois da confirmação para ter um distintivo sobre um registo
    // que ninguém viu.
    if (
      alteracoes.numeroTransportador &&
      guiaMudouDeFacto(guiaAntes, { numeroTransportador: alteracoes.numeroTransportador })
    ) {
      partes.push("guiaVerificadaEm = NULL", "guiaVerificadaPor = NULL");
    }
  }

  if (alteracoes.destinoDosResiduos !== undefined) {
    partes.push("destinoDosResiduos = ?");
    valores.push(alteracoes.destinoDosResiduos);
  }

  if (partes.length === 0) return;

  valores.push(providerId);
  await pool.execute(`UPDATE providers SET ${partes.join(", ")} WHERE id = ?`, valores);
}

/**
 * A PROVA DO REGISTO DE TRANSPORTADOR — 12-11-2026 (d5).
 *
 * Grava o endereço do ficheiro novo e devolve o do anterior, para sair do Blob
 * DEPOIS de a base já ter o novo (a mesma ordem das fotografias da viatura).
 * Só se escreve aqui: o `actualizarPerfilDoProfissional` não aceita estas
 * colunas, e nenhuma rota do parceiro devolve o endereço.
 */
export async function guardarProvaDaGuia(
  providerId: number,
  url: string,
  nome: string,
): Promise<{ anterior: string | null }> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute("SELECT provaDaGuiaUrl FROM providers WHERE id = ? LIMIT 1", [
    providerId,
  ])) as any[];
  const anterior = ((linhas as Array<{ provaDaGuiaUrl: string | null }>)[0]?.provaDaGuiaUrl ?? null) || null;
  await pool.execute(
    "UPDATE providers SET provaDaGuiaUrl = ?, provaDaGuiaNome = ?, provaDaGuiaEm = NOW() WHERE id = ?",
    [url.slice(0, 600), nome.slice(0, 160), providerId],
  );
  return { anterior: anterior && anterior !== url ? anterior : null };
}

/** Tira a prova (o parceiro apagou-a). Devolve o endereço que saiu, para o tirar do Blob. */
export async function apagarProvaDaGuia(providerId: number): Promise<string | null> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute("SELECT provaDaGuiaUrl FROM providers WHERE id = ? LIMIT 1", [
    providerId,
  ])) as any[];
  const url = ((linhas as Array<{ provaDaGuiaUrl: string | null }>)[0]?.provaDaGuiaUrl ?? null) || null;
  await pool.execute(
    "UPDATE providers SET provaDaGuiaUrl = NULL, provaDaGuiaNome = NULL, provaDaGuiaEm = NULL WHERE id = ?",
    [providerId],
  );
  return url;
}

/** O endereço da prova, só para a rota do administrador. */
export async function provaDaGuiaDe(
  providerId: number,
): Promise<{ url: string; nome: string | null } | null> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return null;
  const [linhas] = (await pool.execute(
    "SELECT provaDaGuiaUrl, provaDaGuiaNome FROM providers WHERE id = ? LIMIT 1",
    [providerId],
  )) as any[];
  const l = (linhas as Array<{ provaDaGuiaUrl: string | null; provaDaGuiaNome: string | null }>)[0];
  return l?.provaDaGuiaUrl ? { url: l.provaDaGuiaUrl, nome: l.provaDaGuiaNome ?? null } : null;
}

/**
 * A PROVA PELA INSCRIÇÃO — 12-11-2026 (d5). A inscrição não tem sessão: quem
 * envia a prova a seguir mostra o convite que acabou de gastar. Vale só para o
 * profissional que esse convite criou, na primeira hora, e só enquanto ele não
 * tiver prova nenhuma — depois disso é no painel, com a sessão dele.
 */
export async function profissionalDaInscricaoRecente(tokenHash: string): Promise<number | null> {
  await ensureConvitesTable();
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return null;
  const [linhas] = (await pool.execute(
    `SELECT c.providerId
       FROM convitesProfissionais c
       JOIN providers p ON p.id = c.providerId
      WHERE c.tokenHash = ? AND c.usadoEm IS NOT NULL AND c.revogadoEm IS NULL
        AND c.usadoEm > NOW() - INTERVAL 60 MINUTE
        AND p.provaDaGuiaUrl IS NULL AND p.estado = 'pendente'
      LIMIT 1`,
    [tokenHash],
  )) as any[];
  const id = Number((linhas as Array<{ providerId: unknown }>)[0]?.providerId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Guarda as coordenadas da base, para quando a geocodificação corre mais tarde. */
export async function definirBaseDoProfissional(
  providerId: number,
  lat: number,
  lng: number,
): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute("UPDATE providers SET baseLat = ?, baseLng = ? WHERE id = ?", [
    lat,
    lng,
    providerId,
  ]);
}

/**
 * Quanta actividade cada profissional teve.
 *
 * É o que separa um painel de gestão de uma lista de nomes: sem isto não se
 * sabe se um profissional está a trabalhar, se recebe pedidos e nunca responde,
 * ou se nunca recebeu nada — e cada um desses casos pede uma acção diferente.
 */
export async function actividadeDosProfissionais(): Promise<
  Map<number, { recebidos: number; comProposta: number; fechados: number }>
> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  const mapa = new Map<number, { recebidos: number; comProposta: number; fechados: number }>();
  if (!pool) return mapa;

  /*
   * So contam as negociacoes cujo pedido ainda existe.
   *
   * Apagar um pedido deixava as negociacoes dele para tras — a limpeza
   * transaccional so chegou depois, e ficaram tres orfas na base. A carteira do
   * profissional e a lista de trabalhos dele ja faziam JOIN com os pedidos e
   * portanto ignoravam-nas; esta consulta contava tudo.
   *
   * O resultado era o pior tipo de numero errado: o backoffice dizia que o Fred
   * tinha 8 trabalhos e 2 fechados, o painel dele mostrava 5 e 0, e nenhum dos
   * dois estava avariado. Um numero que nao bate com o outro ecra nao se
   * discute — deixa-se de olhar para ele.
   */
  /*
   * «RESPONDEU» — 12-11-2026 (d8). Contava `JSON_LENGTH(propostasJson) > 1`,
   * e a negociação nasce vazia: a primeira proposta do profissional não
   * entrava. A conta passou para `profissionalRespondeu` — uma proposta dele,
   * ou a aceitação —, linha a linha.
   */
  const [rows] = await pool.execute(
    `SELECT n.providerId, n.estado, n.propostasJson
       FROM negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId`,
  ) as any[];

  for (const r of rows as Array<Record<string, unknown>>) {
    const id = Number(r.providerId);
    const a = mapa.get(id) ?? { recebidos: 0, comProposta: 0, fechados: 0 };
    a.recebidos += 1;
    if (profissionalRespondeu(r.propostasJson, r.estado)) a.comProposta += 1;
    if (r.estado === "acordada") a.fechados += 1;
    mapa.set(id, a);
  }
  return mapa;
}

/**
 * AS NEGOCIAÇÕES PARA MEDIR A RAPIDEZ — 28-10-2026 (d5). Só leitura: o envio,
 * a abertura e as propostas de cada uma, desde `desde`. A conta faz-se em
 * `tempo-de-resposta.ts`. Como a actividade, só as de pedidos que existem.
 */
export async function negociacoesParaMedirARapidez(desde: Date): Promise<
  Array<{
    providerId: number;
    createdAt: Date | string | null;
    abertoProfissionalEm: Date | string | null;
    propostasJson: string | null;
    ofertaClyon: string | null;
  }>
> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT n.providerId, n.createdAt, n.abertoProfissionalEm, n.propostasJson, n.ofertaClyon
       FROM negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.createdAt >= ?`,
    [desde],
  )) as any[];
  return rows as Array<{
    providerId: number;
    createdAt: Date | string | null;
    abertoProfissionalEm: Date | string | null;
    propostasJson: string | null;
    ofertaClyon: string | null;
  }>;
}

/**
 * Guarda o token com que o profissional vai definir a palavra-passe.
 *
 * Só o hash, como em todos os tokens deste projecto. O valor em claro existe
 * apenas dentro do link que segue no email.
 */
export async function guardarTokenDePalavraPasse(
  providerId: number,
  hash: string,
  expiraEm: Date,
): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    "UPDATE providers SET senhaTokenHash = ?, senhaTokenExpiraEm = ? WHERE id = ?",
    [hash, expiraEm, providerId],
  );
}

export type ProfissionalPorToken = {
  id: number;
  name: string;
  email: string | null;
  estado: string;
  senhaTokenHash: string | null;
  senhaTokenExpiraEm: Date | string | null;
};

export async function profissionalPorTokenDeSenha(
  hash: string,
): Promise<ProfissionalPorToken | undefined> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = await pool.execute(
    `SELECT id, name, email, estado, senhaTokenHash, senhaTokenExpiraEm
       FROM providers WHERE senhaTokenHash = ? LIMIT 1`,
    [hash],
  ) as any[];
  return (rows as ProfissionalPorToken[])[0];
}

/**
 * Grava a palavra-passe e queima o token.
 *
 * Queimar é a parte que importa: um token de definição que continuasse válido
 * depois de usado deixava quem apanhasse o email antigo trocar a palavra-passe
 * outra vez, e ficar com a conta.
 */
export async function definirPalavraPasseDoProfissional(
  providerId: number,
  passwordHash: string,
): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  // A palavra-passe nova fecha as sessões abertas noutros aparelhos (25-10-2026):
  // quem a mudou recebe um token novo na mesma resposta.
  await pool.execute(
    `UPDATE providers
        SET passwordHash = ?, senhaTokenHash = NULL, senhaTokenExpiraEm = NULL, sessoesDesde = ?
      WHERE id = ?`,
    [passwordHash, inicioDoSegundo(), providerId],
  );
}

/**
 * «Sair de todos os aparelhos» (25-10-2026): os tokens emitidos antes de agora
 * deixam de entrar. Não apaga nada — só muda o corte da conta.
 */
export async function fecharSessoesDoProfissional(providerId: number, desde: Date = new Date()): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute("UPDATE providers SET sessoesDesde = ? WHERE id = ?", [inicioDoSegundo(desde), providerId]);
}

/** O email pedido já é o de outra conta de profissional. */
export class EmailDeOutraConta extends Error {}

/**
 * Muda o email de entrada de um profissional — só pelo backoffice, e só pelo
 * administrador (ver `CAMPOS_SO_DO_ADMINISTRADOR` em edicao-profissional).
 *
 * Duas guardas na mesma operação:
 *   · recusa um email que já seja de OUTRA conta. `profissionalParaEntrar`
 *     procura por email e fica com a primeira linha: com duas contas no mesmo
 *     endereço, uma delas deixava de conseguir entrar, sem erro nenhum;
 *   · queima o link de palavra-passe que estivesse por usar. Foi para o
 *     endereço antigo — e quem lá está é precisamente quem pode já não dever
 *     entrar.
 */
export async function mudarEmailDoProfissional(
  providerId: number,
  email: string,
): Promise<{ mudou: boolean; antes: string | null }> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  // O de antes, para o registo e para saber se mudou mesmo (d24, 10-11-2026).
  const [actual] = (await pool.execute("SELECT email FROM providers WHERE id = ? LIMIT 1", [providerId])) as any[];
  const antes: string | null = (actual as Array<{ email: string | null }>)[0]?.email?.trim().toLowerCase() ?? null;
  const [outros] = await pool.execute(
    "SELECT id FROM providers WHERE LOWER(TRIM(email)) = ? AND id <> ? LIMIT 1",
    [email.trim().toLowerCase(), providerId],
  ) as any[];
  if ((outros as unknown[]).length > 0) {
    throw new EmailDeOutraConta("Esse email já é de outra conta de profissional.");
  }
  await pool.execute(
    // Um email novo tira a confirmação do contacto (01-11-2026), se mudou mesmo.
    `UPDATE providers
        SET contactoConfirmadoEm = IF(email <=> ?, contactoConfirmadoEm, NULL),
            contactoConfirmadoPor = IF(email <=> ?, contactoConfirmadoPor, NULL),
            email = ?, senhaTokenHash = NULL, senhaTokenExpiraEm = NULL
      WHERE id = ?`,
    [email.trim().toLowerCase(), email.trim().toLowerCase(), email.trim().toLowerCase(), providerId],
  );
  return { mudou: antes !== email.trim().toLowerCase(), antes };
}

export type ProfissionalParaEntrar = {
  id: number;
  name: string;
  email: string | null;
  estado: string;
  isActive: number;
  passwordHash: string | null;
};

export async function profissionalParaEntrar(
  email: string,
): Promise<ProfissionalParaEntrar | undefined> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = await pool.execute(
    `SELECT id, name, email, estado, isActive, passwordHash
       FROM providers WHERE email = ? AND isClyon = 0 LIMIT 1`,
    [email],
  ) as any[];
  return (rows as ProfissionalParaEntrar[])[0];
}

export async function registarAcessoDoProfissional(providerId: number): Promise<void> {
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("UPDATE providers SET ultimoAcesso = NOW() WHERE id = ?", [providerId]);
}

/**
 * Os pedidos que este profissional tem em mão.
 *
 * É a lista que faltava: com um link por email e por pedido, quem tivesse cinco
 * pedidos em aberto tinha cinco emails e nenhuma vista de conjunto.
 */
export async function negociacoesDoProfissional(providerId: number): Promise<
  Array<{
    id: number;
    pedidoId: number;
    estado: string;
    valorAcordado: string | null;
    /** A comissão com que esta negociação nasceu. Nulas = as de origem. */
    taxaCliente: string | null;
    taxaProfissional: string | null;
    /** d163: quando foi contratada (ou atribuída, num Trabalho CLYON) — decide a fatura única. */
    contratadaEm?: Date | string | null;
    atribuidaEm?: Date | string | null;
    propostasJson: string | null;
    updatedAt: Date;
    /**
     * Quando a negociação foi aberta. É o marco da carteira para saber se
     * verifica o pagamento do cliente — `VERIFICAR_PAGAMENTO_DESDE`, 01-10-2026.
     */
    createdAt: Date;
    execucaoEnviadaEm: Date | null;
    /** Quando ficou feito (d36, 15-11-2026) — `feito-em.ts`. */
    feitoEm?: Date | null;
    provaJson: string | null;
    confirmadoEm: Date | null;
    /** «cliente», «clyon» ou «prazo» — nulo nos de antes de 28-10-2026. */
    confirmadoPor: string | null;
    pagoEm: Date | null;
    aCaminhoEm: Date | null;
    /** «Estou próximo» (v13, 30-10-2026). */
    proximoEm: Date | null;
    chegouEm: Date | null;
    /** O cliente confirmou que ele chegou (v13, 30-10-2026). */
    chegadaConfirmadaEm: Date | null;
    /** As horas do trabalho por hora e os materiais (v14, 31-10-2026) — ver horas-do-trabalho.ts. */
    valorPorHora: string | number | null;
    horasInicioEm: Date | null;
    horasFimEm: Date | null;
    horasMinutos: number | null;
    horasFaturadas: string | number | null;
    valorDasHoras: string | number | null;
    horasMarcadasEm: Date | null;
    horasConfirmadasEm: Date | null;
    horasConfirmadasPor: string | null;
    horasContestadasEm: Date | null;
    horasContestacao: string | null;
    horasDiasJson: string | null;
    materiaisJson: string | null;
    materiaisUsadosJson: string | null;
    /** A tipologia e a desmontagem do pedido, em JSON pequeno — para as horas previstas. */
    rawDasHoras: string | null;
    semFactura?: number | null;
    /** Como o cliente escolheu pagar ao parceiro no modelo de 15-11 (d4, 18-11-2026) — `pagar-ao-parceiro.ts`. */
    pagarAoParceiroPor?: string | null;
    /** O pagamento ao parceiro registado (d3, 23-11-2026) e o que a conta do total lê. */
    clienteDisseQuePagouEm?: Date | string | null;
    formaDita?: string | null;
    parceiroConfirmouEm?: Date | string | null;
    parceiroNegouEm?: Date | string | null;
    regimeDoProfissional?: string | null;
    regimeIva?: string | null;
    regimeIvaConfirmadoEm?: Date | string | null;
    /** «total», «carga» ou «hora» — o `o.baseDoPreco` do SELECT. */
    baseDoPreco: string | null;
    /** d36: a viatura gravada na proposta por carga (`viaturas.ts`), ou null. */
    viaturaDaCarga?: string | null;
    ajustesJson: string | null;
    estrelas: number | null;
    comentario: string | null;
    avaliadoEm: Date | null;
    arquivadoProfissionalEm: Date | null;
    serviceType: string | null;
    city: string | null;
    urgency: string | null;
    description: string | null;
    valorDesejadoCliente: string | null;
    precisaFatura: number | null;
    precisaGuiaTransporte: number | null;
    filesJson: string | null;
    address: string | null;
    contactName: string | null;
    contactPhone: string | null;
    /** d211: o segundo contacto — como o telefone do cliente, só depois de contratado. */
    segundoContactoNome?: string | null;
    segundoContactoTelefone?: string | null;
    /*
     * O acesso ao local, que decide quanto tempo o trabalho leva — e que
     * chegava sempre vazio: a API declarava-os, a consulta nunca os trazia.
     */
    floor: string | null;
    hasElevator: string | null;
    abertoProfissionalEm: Date | null;
    /** d144: o dia que estava marcado quando ele o pôs na agenda dele (nulo = nunca). */
    agendaAdicionadaPara?: Date | null;
    moradaDestino: string | null;
    localidadeDestino: string | null;
    andarDestino: string | null;
    elevadorDestino: string | null;
    estacionamentoDestino: string | null;
    percursoKm: string | null;
    /** d209: as pessoas na equipa da mudança, marcadas no backoffice. */
    pessoasNaEquipa?: string | null;
    entulhoEstado: string | null;
    entulhoQuantidade: string | null;
    entulhoQuantidadeDita?: string | null;
    parkingDistance: string | null;
    /* Para a distancia ate ao trabalho. Saem em texto do JSON; ver a nota. */
    pedidoLat: string | null;
    pedidoLng: string | null;
    baseLat: string | number | null;
    baseLng: string | number | null;
    /** Quantos OUTROS profissionais já puseram um número neste pedido. */
    concorrentes: number | null;
    /** Como o cliente paga. Nulo = na plataforma. Ver `forma-de-pagamento.ts`. */
    formaDePagamento: string | null;
    acrescimoPagamento: string | number | null;
    /** Trabalho CLYON de valor fixo: como lhe chegou, e o valor. Ver `oferta-clyon.ts`. */
    ofertaClyon: string | null;
    valorFixoClyon: string | null;
    /** O estado do pedido: arquivado ou cancelado, é um trabalho perdido. Ver `pedido-arrumado.ts`. */
    estadoDoPedido: string | null;
    /** d2: o motivo do fecho e se o orçamento foi — para o fecho pela validade não se ler como «cancelado». */
    motivoDoFechoDoPedido: string | null;
    propostaEnviadaDoPedido: number | null;
  }>
> {
  await ensureNegociacoesTable();
  /*
   * E TAMBEM a tabela dos pedidos.
   *
   * Esta consulta le SETE colunas de `simulatorOrders` -- baseDoPreco,
   * createdAt, dataAgendada, o acesso ao local -- e nao garantia nenhuma
   * delas. Enquanto as colunas ja existirem passa despercebido; no dia em que
   * se acrescenta uma nova e o painel do profissional e a primeira coisa a ser
   * aberta, a consulta parte com "Unknown column" e ele ve "Erro ao listar"
   * sem nada por tras.
   *
   * As migracoes correm uma vez por processo, por isso isto nao custa nada a
   * partir da segunda chamada.
   */
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = await pool.execute(
    `SELECT n.id, n.pedidoId,
            -- UM PEDIDO ARQUIVADO OU CANCELADO E UM TRABALHO PERDIDO (08-10-2026):
            -- o que ainda estava por fazer le-se como morta e vai para os
            -- Recusados. Cobre os arrumados antes de o arquivar as encerrar. O
            -- que ja foi feito fica como esta -- ver pedido-arrumado.ts.
            ${estadoParaOProfissionalSql("n.", "o.")} AS estado,
            n.valorAcordado, n.propostasJson, n.updatedAt,
            -- A abertura da negociacao: o marco do corte de 01-10-2026 na
            -- carteira (VERIFICAR_PAGAMENTO_DESDE). Sem ela, um trabalho novo
            -- contava como antigo e deixava levantar o que nao foi pago.
            n.createdAt,
            n.taxaCliente, n.taxaProfissional, n.contratadaEm, n.atribuidaEm, n.formaDePagamento, n.acrescimoPagamento,
            n.execucaoEnviadaEm, n.feitoEm, n.provaJson, n.confirmadoEm, n.confirmadoPor, n.pagoEm,
            n.aCaminhoEm, n.proximoEm, n.chegouEm, n.chegadaConfirmadaEm, n.ajustesJson,
            n.valorPorHora, n.horasInicioEm, n.horasFimEm, n.horasMinutos, n.horasFaturadas, n.valorDasHoras,
            n.horasMarcadasEm, n.horasConfirmadasEm, n.horasConfirmadasPor, n.horasContestadasEm, n.horasContestacao, n.horasDiasJson,
            n.materiaisJson, n.materiaisUsadosJson, n.semFactura,
            -- d4: como o cliente paga ao parceiro (modelo de 15-11), para o «Como recebe».
            n.pagarAoParceiroPor,
            -- O pagamento ao parceiro registado (d3, 23-11-2026) e o que a conta do total lê.
            n.clienteDisseQuePagouEm, n.formaDita, n.parceiroConfirmouEm, n.parceiroNegouEm,
            n.regimeDoProfissional, p.regimeIva, p.regimeIvaConfirmadoEm,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN CAST(JSON_OBJECT(
              'tipologia', JSON_EXTRACT(o.rawOrderJson, '$.tipologia'),
              'needsDismantling', JSON_EXTRACT(o.rawOrderJson, '$.needsDismantling')
            ) AS CHAR) ELSE NULL END AS rawDasHoras,
            n.estrelas, n.comentario, n.avaliadoEm, n.arquivadoProfissionalEm,
            n.ofertaClyon, o.valorFixoClyon, o.status AS estadoDoPedido,
            o.motivoDoFecho AS motivoDoFechoDoPedido, (o.propostaEnviadaEm IS NOT NULL) AS propostaEnviadaDoPedido,
            o.serviceType, o.city, o.urgency, o.description, o.descricaoComContactos, o.valorDesejadoCliente,
            o.precisaFatura, o.precisaGuiaTransporte, o.filesJson, o.dataAgendada,
            -- d64: os varios dias do trabalho (nulo com um dia so).
            o.diasDoTrabalhoJson,
            -- d67: o registo real (inicio, fim e pausa de cada dia).
            o.registoRealJson,
            -- O numero e pelo trabalho todo ou por cada carga. Sem isto, ele
            -- propunha sobre uma unidade e o cliente lia outra.
            o.baseDoPreco,
            -- d36: a viatura prometida ao cliente numa proposta por carga.
            o.viaturaDaCarga,
            -- O dia em que o cliente fez o pedido. Nao e enfeite: e o ZERO de
            -- "amanha". A palavra fica gravada como o cliente a escreveu e
            -- le-se sempre em relacao a hoje, por isso um pedido de segunda a
            -- dizer "amanha" continuava a prometer amanha na quinta. Com a
            -- data de criacao a conta faz-se de onde deve.
            o.createdAt AS pedidoCriadoEm,
            -- O acesso ao local: andar, elevador e estacionamento. Sao o que
            -- separa "duas horas" de "uma tarde" e o profissional decidia sem
            -- eles -- a API ja os anunciava, esta consulta e que nunca os foi
            -- buscar.
            n.abertoProfissionalEm, n.dataCombinada, n.duracaoMinutos,
            -- d144: o dia que estava marcado quando ele o pos na agenda dele.
            n.agendaAdicionadaPara,
            -- QUANTOS OUTROS JA PROPUSERAM NESTE PEDIDO.
            --
            -- A conta que ele faz antes de decidir se vale a pena responder:
            -- zero propostas e uma corrida de um, seis e uma corrida que
            -- provavelmente ja perdeu. O cartao dele so sabia da negociacao
            -- DELE, e por isso so sabia dizer "sem propostas ainda" -- que e a
            -- mesma frase para o pedido que ninguem quis e para aquele em que
            -- ele e o primeiro de sete.
            --
            -- So as vivas: um concorrente que desistiu ja nao e concorrencia.
            -- E JSON_LENGTH e nao JSON_SEARCH porque o profissional propoe
            -- sempre primeiro -- havendo proposta, houve um profissional a
            -- por um numero na mesa. A subconsulta usa a chave
            -- negociacoes_pedido (sem crases: isto vive dentro de um template
            -- literal, e uma crase fecha-o a meio da consulta).
            (SELECT COUNT(*) FROM negociacoes c
              WHERE c.pedidoId = n.pedidoId AND c.id <> n.id
                AND c.estado IN ('aberta', 'aguarda_contratacao', 'acordada')
                AND JSON_VALID(c.propostasJson) AND JSON_LENGTH(c.propostasJson) > 0
            ) AS concorrentes,
            o.floor, o.hasElevator, o.parkingDistance,
            -- O que so alguns servicos tem, e sem o qual eles propoem as
            -- cegas: para onde vai uma mudanca (e o acesso do outro lado), e
            -- quantos sacos tem um entulho. Sai em texto pela mesma razao que
            -- as coordenadas -- um pedido sem estes campos e o caso normal.
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.destinationAddress.formattedAddress'))
                 END AS moradaDestino,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.destinationAddress.city'))
                 END AS localidadeDestino,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.destinationAccess.floor'))
                 END AS andarDestino,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.destinationAccess.hasElevator'))
                 END AS elevadorDestino,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.destinationAccess.parkingDistance'))
                 END AS estacionamentoDestino,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.movingDistance.distanceKm'))
                 END AS percursoKm,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.pessoasNaEquipa'))
                 END AS pessoasNaEquipa,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.entulhoState'))
                 END AS entulhoEstado,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.entulhoQuantidade'))
                 END AS entulhoQuantidade,
            -- O que o cliente escreveu, quando nao eram sacos («4 m3»).
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.entulhoQuantidadeDita'))
                 END AS entulhoQuantidadeDita,
            -- As coordenadas do trabalho, para lhe dizer a quantos km fica.
            -- Saem por JSON_UNQUOTE e nao por CAST: um CAST de um nulo de
            -- JSON rebenta a consulta inteira, e um pedido sem morada
            -- geocodificada e coisa normal. Chegam em texto e leem-se em JS.
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.address.lat'))
                 END AS pedidoLat,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.address.lng'))
                 END AS pedidoLng,
            p.baseLat, p.baseLng,
            -- Saem da consulta, mas nao da API: quem decide se chegam ao ecra e
            -- vistaParaOEstado, e so quando o trabalho e mesmo dele.
            o.address, o.contactName, o.contactPhone, o.contactEmail,
            o.segundoContactoNome, o.segundoContactoTelefone
       FROM negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId
       JOIN providers p ON p.id = n.providerId
      WHERE n.providerId = ?
      ORDER BY
        FIELD(n.estado, 'aberta', 'aguarda_contratacao', 'acordada', 'desistida', 'morta'),
        n.updatedAt DESC
      LIMIT 200`,
    [providerId],
  ) as any[];
  return rows as any[];
}

/**
 * AS MUDANÇAS EM QUE O CLIENTE O ESCOLHEU — 11-11-2026 (fase 2). Para cada
 * negociação dele com a tarifa congelada: a tarifa, a equipa, o prazo e, do
 * pedido, as horas e o percurso que o cliente viu (`escolhaDosParceirosJson`).
 *
 * À parte de `negociacoesDoProfissional` de propósito: se as colunas da v17
 * faltassem, a lista dele não partia — quem chama apanha o erro, o mapa fica
 * vazio e o ecrã fica como antes. Só as linhas com tarifa: o JSON grande do
 * pedido nunca sai inteiro.
 */
export type MudancaEscolhidaNaBase = {
  tarifaCongeladaJson: string;
  pessoasEscolhidas: number | null;
  prazoRespostaEm: Date | string | null;
  horas: string | null;
  km: string | null;
  /** d157b: de onde veio a escolha (`escolhaDosParceirosJson.via`). */
  via?: string | null;
  /** A folha da mudança (v18) e o histórico dela. */
  folhaJson: string | null;
  folhaHistoricoJson: string | null;
  folhaNaMesaEm: Date | string | null;
  /** O rascunho da folha (v19); null sem ele. */
  folhaRascunhoJson?: string | null;
  /** O percurso guardado no pedido (km, minutos, traçado) — ver mapa-do-percurso.ts. */
  percursoJson: string | null;
  cidadeOrigem: string | null;
  cidadeDestino: string | null;
};

export async function mudancasEscolhidasDoProfissional(providerId: number): Promise<Map<number, MudancaEscolhidaNaBase>> {
  const mapa = new Map<number, MudancaEscolhidaNaBase>();
  await ensureNegociacoesTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return mapa;
  const [rows] = (await pool.execute(
    `SELECT n.id, n.tarifaCongeladaJson, n.pessoasEscolhidas, n.prazoRespostaEm,
            CASE WHEN JSON_VALID(o.escolhaDosParceirosJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.escolhaDosParceirosJson, '$.horas')) END AS horas,
            CASE WHEN JSON_VALID(o.escolhaDosParceirosJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.escolhaDosParceirosJson, '$.kmPercurso')) END AS km,
            CASE WHEN JSON_VALID(o.escolhaDosParceirosJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.escolhaDosParceirosJson, '$.via')) END AS via,
            n.folhaJson, n.folhaHistoricoJson, n.folhaNaMesaEm, n.folhaRascunhoJson, o.percursoJson,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.originAddress.city')) END AS cidadeOrigem,
            CASE WHEN JSON_VALID(o.rawOrderJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.destinationAddress.city')) END AS cidadeDestino
       FROM negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.providerId = ? AND n.tarifaCongeladaJson IS NOT NULL
      LIMIT 200`,
    [providerId],
  )) as any[];
  for (const r of rows as any[]) {
    mapa.set(Number(r.id), {
      tarifaCongeladaJson: String(r.tarifaCongeladaJson),
      pessoasEscolhidas: r.pessoasEscolhidas != null ? Number(r.pessoasEscolhidas) : null,
      prazoRespostaEm: r.prazoRespostaEm ?? null,
      horas: r.horas ?? null,
      km: r.km ?? null,
      via: r.via && r.via !== "null" ? String(r.via) : null,
      folhaJson: r.folhaJson ?? null,
      folhaHistoricoJson: r.folhaHistoricoJson ?? null,
      folhaNaMesaEm: r.folhaNaMesaEm ?? null,
      folhaRascunhoJson: r.folhaRascunhoJson ?? null,
      percursoJson: r.percursoJson ?? null,
      cidadeOrigem: r.cidadeOrigem && r.cidadeOrigem !== "null" ? String(r.cidadeOrigem) : null,
      cidadeDestino: r.cidadeDestino && r.cidadeDestino !== "null" ? String(r.cidadeDestino) : null,
    });
  }
  return mapa;
}

/**
 * Existe uma conta com este email?
 *
 * Decide para onde apontar um aviso de proposta: quem tem conta vai para
 * /conta, e o link que ele guardou continua válido. Quem não tem precisa de um
 * token novo — e cada token novo mata o anterior, por isso só se emite quando
 * não há alternativa.
 */
export async function existeContaComEmail(email: string): Promise<boolean> {
  const pool = await getPool();
  if (!pool) return false;
  try {
    const [rows] = await pool.execute(
      "SELECT 1 FROM users WHERE LOWER(TRIM(email)) = ? AND deletedAt IS NULL LIMIT 1",
      [email.trim().toLowerCase()],
    ) as any[];
    return (rows as unknown[]).length > 0;
  } catch {
    // Sem resposta, assume-se que não tem: um token novo funciona sempre, e
    // um link para /conta que peça login a quem não a tem é um beco.
    return false;
  }
}

// ── Pedidos de ajuda da plataforma ──────────────────────────────────────────

let ajudaEnsured = false;

/**
 * Os pedidos de ajuda de quem usa a plataforma.
 *
 * Tabela nossa, em MySQL, e não a da app antiga: escrever lá dentro obrigava a
 * inventar um utilizador para alguém que não existia naquela base — os
 * profissionais da plataforma vivem aqui, em `providers`.
 */
let ligacoesEnsured = false;

/**
 * A tabela dos links de entrada.
 *
 * Guarda o HASH e nunca o token. Quem leia esta tabela — ou uma cópia de
 * segurança que se perca — não consegue entrar na conta de ninguém.
 *
 * `usadoEm` é o que garante o uso único, e a chave única sobre o hash é o que
 * impede duas linhas para o mesmo token.
 */
export async function ensureLigacoesDeEntradaTable(): Promise<void> {
  if (ligacoesEnsured) return;
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS ligacoesDeEntrada (
      id        INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      email     VARCHAR(200) NOT NULL,
      tokenHash CHAR(64) NOT NULL,
      expiraEm  DATETIME NOT NULL,
      usadoEm   DATETIME NULL DEFAULT NULL,
      criadoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY ligacao_hash (tokenHash),
      KEY ligacao_email (email),
      KEY ligacao_expira (expiraEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  /*
   * O LINK DA APP DE CLIENTE PRESO AO TELEMÓVEL — 28-10-2026 (S1). A prova é o
   * SHA-256 do código que a app guardou no cofre; nula = um link do site. E
   * quantas vezes a app perguntou de quem é o link (no máximo 10). Ver
   * `entrada-na-app.ts`.
   */
  await correrMigracoes(
    pool,
    "ligacoesDeEntrada",
    [
      `ALTER TABLE ligacoesDeEntrada ADD COLUMN provaDoAparelho CHAR(64) NULL DEFAULT NULL`,
      `ALTER TABLE ligacoesDeEntrada ADD COLUMN verificacoes INT NOT NULL DEFAULT 0`,
    ],
    "ligacoesDeEntrada",
  );
  ligacoesEnsured = true;
}

/**
 * Cria uma ligação e mata as anteriores do mesmo email.
 *
 * Quem pede um link novo é porque o primeiro não serviu. Deixar o anterior a
 * valer era deixar duas chaves da mesma casa em circulação — e a mais antiga
 * é a que já pode ter sido reencaminhada.
 */
export async function criarLigacaoDeEntrada(
  email: string,
  tokenHash: string,
  expiraEm: Date,
  /** A prova do aparelho, num link pedido pela app de cliente (S1). Nula = do site. */
  provaDoAparelho: string | null = null,
): Promise<void> {
  await ensureLigacoesDeEntradaTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const norm = email.trim().toLowerCase();

  await pool.execute(
    "UPDATE ligacoesDeEntrada SET usadoEm = NOW() WHERE email = ? AND usadoEm IS NULL",
    [norm],
  );
  await pool.execute(
    "INSERT INTO ligacoesDeEntrada (email, tokenHash, expiraEm, provaDoAparelho) VALUES (?, ?, ?, ?)",
    [norm, tokenHash, expiraEm, provaDoAparelho ? provaDoAparelho.toLowerCase() : null],
  );

  // Limpeza a passar: sem isto a tabela cresce para sempre com linhas que já
  // não abrem nada. Uma semana chega para investigar um abuso e não é
  // guardar endereços de correio sem razão.
  await pool.execute(
    "DELETE FROM ligacoesDeEntrada WHERE expiraEm < DATE_SUB(NOW(), INTERVAL 7 DAY)",
  );
}

/**
 * Consome uma ligação. Devolve o email se abriu, ou o motivo por que não.
 *
 * O consumo é UM ÚNICO UPDATE com a condição `usadoEm IS NULL` lá dentro. É
 * isso que torna o uso único verdadeiro: se dois pedidos chegarem ao mesmo
 * tempo com o mesmo token — o utilizador a carregar duas vezes, um
 * pré-carregador do cliente de email a seguir o link antes dele — o InnoDB
 * serializa-os na linha e só um vê `affectedRows = 1`. Ler primeiro e escrever
 * depois deixava a janela aberta entre as duas coisas, e nessa janela os dois
 * entravam.
 */
export async function consumirLigacaoDeEntrada(
  tokenHash: string,
): Promise<{ ok: true; email: string } | { ok: false; motivo: "desconhecido" | "expirado" | "usado" | "daApp" }> {
  await ensureLigacoesDeEntradaTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  /*
   * SÓ OS LINKS DO SITE — 28-10-2026 (S1). Um link pedido pela app de cliente
   * (com prova do aparelho) só serve na app, no telemóvel que o pediu: aqui não
   * se gasta, e a pessoa ouve «Este link é para a app CLYON».
   */
  const [res] = await pool.execute(
    `UPDATE ligacoesDeEntrada
        SET usadoEm = NOW()
      WHERE tokenHash = ? AND usadoEm IS NULL AND expiraEm > NOW() AND provaDoAparelho IS NULL`,
    [tokenHash],
  ) as any[];

  if (Number(res.affectedRows ?? 0) === 1) {
    const [linhas] = await pool.execute(
      "SELECT email FROM ligacoesDeEntrada WHERE tokenHash = ? LIMIT 1",
      [tokenHash],
    ) as any[];
    const email = (linhas as Array<{ email: string }>)[0]?.email;
    if (email) return { ok: true, email };
  }

  // Não abriu. Saber PORQUÊ só é possível para quem já tem o token na mão, e
  // por isso não revela nada a quem anda a sondar — mas muda o que se diz à
  // pessoa, e "expirou, peça outro" leva-a a um sítio diferente de "já foi
  // usado".
  const [linhas] = await pool.execute(
    "SELECT expiraEm, usadoEm, provaDoAparelho FROM ligacoesDeEntrada WHERE tokenHash = ? LIMIT 1",
    [tokenHash],
  ) as any[];
  const l = (linhas as Array<{ expiraEm: Date; usadoEm: Date | null; provaDoAparelho: string | null }>)[0];
  if (!l) return { ok: false, motivo: "desconhecido" };
  if (l.usadoEm) return { ok: false, motivo: "usado" };
  if (new Date(l.expiraEm).getTime() <= Date.now()) return { ok: false, motivo: "expirado" };
  if (l.provaDoAparelho) return { ok: false, motivo: "daApp" };
  return { ok: false, motivo: "expirado" };
}

/** Um link de entrada, como está na base (S1). Lê; não gasta. */
export type LigacaoDeEntradaNaBase = {
  email: string;
  expiraEm: Date;
  usadoEm: Date | null;
  provaDoAparelho: string | null;
  verificacoes: number;
};

export async function ligacaoDeEntradaPorHash(tokenHash: string): Promise<LigacaoDeEntradaNaBase | null> {
  await ensureLigacoesDeEntradaTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT email, expiraEm, usadoEm, provaDoAparelho, verificacoes FROM ligacoesDeEntrada WHERE tokenHash = ? LIMIT 1",
    [tokenHash],
  )) as any[];
  const l = (linhas as LigacaoDeEntradaNaBase[])[0];
  return l ? { ...l, verificacoes: Number(l.verificacoes ?? 0) } : null;
}

/**
 * GASTA UM LINK DA APP — numa só escrita, com a condição da prova (S1). Dois
 * toques seguidos não o gastam duas vezes: o InnoDB serializa-os na linha e só
 * um vê `affectedRows = 1`. Quem chama já confirmou o código do aparelho.
 */
export async function consumirLigacaoDeEntradaDaApp(tokenHash: string, prova: string): Promise<boolean> {
  await ensureLigacoesDeEntradaTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = (await pool.execute(
    `UPDATE ligacoesDeEntrada
        SET usadoEm = NOW()
      WHERE tokenHash = ? AND usadoEm IS NULL AND expiraEm > NOW() AND provaDoAparelho = ?`,
    [tokenHash, prova.toLowerCase()],
  )) as any[];
  return Number(res.affectedRows ?? 0) === 1;
}

/**
 * CONTA UMA VERIFICAÇÃO DO LINK (R1a) — no máximo `maximo` por link. Devolve
 * `false` quando já se esgotaram (ou o link não existe).
 */
export async function contarVerificacaoDaLigacao(tokenHash: string, maximo: number): Promise<boolean> {
  await ensureLigacoesDeEntradaTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = (await pool.execute(
    "UPDATE ligacoesDeEntrada SET verificacoes = verificacoes + 1 WHERE tokenHash = ? AND verificacoes < ?",
    [tokenHash, maximo],
  )) as any[];
  return Number(res.affectedRows ?? 0) === 1;
}

export async function ensureAjudaTable(): Promise<void> {
  if (ajudaEnsured) return;
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS pedidosDeAjuda (
      id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      origem      VARCHAR(20) NOT NULL DEFAULT 'profissional',
      providerId  INT UNSIGNED NULL DEFAULT NULL,
      nome        VARCHAR(120) NULL,
      email       VARCHAR(200) NULL,
      assunto     VARCHAR(40) NOT NULL,
      mensagem    TEXT NOT NULL,
      estado      VARCHAR(20) NOT NULL DEFAULT 'open',
      respostaJson LONGTEXT NULL,
      tratadoPor  VARCHAR(120) NULL,
      fechadoEm   DATETIME NULL DEFAULT NULL,
      createdAt   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY ajuda_estado (estado),
      KEY ajuda_provider (providerId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  ajudaEnsured = true;
}

export type PedidoDeAjudaNaBase = {
  id: number;
  origem: string;
  providerId: number | null;
  nome: string | null;
  email: string | null;
  assunto: string;
  mensagem: string;
  estado: string;
  respostaJson: string | null;
  tratadoPor: string | null;
  fechadoEm: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export async function criarPedidoDeAjuda(dados: {
  origem: string;
  providerId: number | null;
  nome: string | null;
  email: string | null;
  assunto: string;
  mensagem: string;
}): Promise<number> {
  await ensureAjudaTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = await pool.execute(
    `INSERT INTO pedidosDeAjuda (origem, providerId, nome, email, assunto, mensagem)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [dados.origem, dados.providerId, dados.nome, dados.email, dados.assunto, dados.mensagem],
  ) as any[];
  return Number(res.insertId);
}

/** Os pedidos de ajuda de um profissional, para ele ver o que já escreveu. */
export async function ajudasDoProfissional(providerId: number): Promise<PedidoDeAjudaNaBase[]> {
  await ensureAjudaTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = await pool.execute(
    "SELECT * FROM pedidosDeAjuda WHERE providerId = ? ORDER BY createdAt DESC LIMIT 50",
    [providerId],
  ) as any[];
  return rows as PedidoDeAjudaNaBase[];
}

/* ──────────────────────────────────────────────────────────────────────────
 * QUEM JÁ LEU O QUÊ, NA CAIXA DE ENTRADA DO SUPORTE — 16-09-2026.
 *
 * "Já abri as 3 mensagens novas mas os pontos verdes ainda estão presentes."
 *
 * E estavam bem: o ponto verde nunca quis dizer «por ler» — dizia «à espera de
 * resposta», que é outra coisa e não se apaga por se abrir a conversa. Faltava
 * a primeira: uma marca de leitura.
 *
 * POR COLABORADOR, e não partilhada. Dois assistentes na mesma caixa cada um
 * tem as suas mensagens por ler; se fosse partilhada, o primeiro a abrir
 * escondia-a ao segundo — que é exactamente o contrário do que um contador de
 * não-lidas serve para fazer.
 *
 * A `chave` é a da conversa (`pedido:283`, `plataforma:12`) e não um id de
 * tabela: as conversas vêm de sítios diferentes — pedidos de ajuda da
 * plataforma e respostas dentro do histórico de um pedido — e nenhum deles tem
 * onde guardar isto.
 * ────────────────────────────────────────────────────────────────────────── */
let suporteLidoReady = false;
async function ensureSuporteLidoTable() {
  if (suporteLidoReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS suporteLido (
      colaboradorId INT NOT NULL,
      chave         VARCHAR(120) NOT NULL,
      lidoEm        DATETIME NOT NULL,
      PRIMARY KEY (colaboradorId, chave)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  suporteLidoReady = true;
}

/** Até quando é que este colaborador já leu cada conversa. */
export async function leiturasDoSuporte(
  colaboradorId: number,
): Promise<Record<string, string>> {
  try {
    await ensureSuporteLidoTable();
    const pool = await getPool();
    if (!pool) return {};
    const [linhas] = (await pool.execute(
      "SELECT chave, lidoEm FROM suporteLido WHERE colaboradorId = ?",
      [colaboradorId],
    )) as any[];
    const saida: Record<string, string> = {};
    for (const l of linhas as Array<{ chave: string; lidoEm: Date | string }>) {
      saida[l.chave] = toMySQLDateTime(new Date(l.lidoEm));
    }
    return saida;
  } catch (e) {
    /*
     * Sem marcas, tudo aparece por ler — e isso é o lado seguro do engano.
     * Ao contrário, uma falha de leitura escondia mensagens que ninguém viu.
     */
    console.error("[leiturasDoSuporte]", e);
    return {};
  }
}

/**
 * Marca uma conversa como lida até agora.
 *
 * `NOW()` do MySQL e não a hora do browser: as mensagens são gravadas com o
 * relógio do servidor, e um portátil dois minutos adiantado marcava como lidas
 * mensagens que ainda não tinham chegado.
 */
export async function marcarSuporteLido(
  colaboradorId: number,
  chave: string,
): Promise<void> {
  await ensureSuporteLidoTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `INSERT INTO suporteLido (colaboradorId, chave, lidoEm)
     VALUES (?, ?, NOW())
     ON DUPLICATE KEY UPDATE lidoEm = NOW()`,
    [colaboradorId, chave.slice(0, 120)],
  );
}

/* ── O SELO VERMELHO DE CADA SECÇÃO ─────────────────────────────────────── */

/**
 * ATÉ QUANDO É QUE ESTE COLABORADOR JÁ VIU CADA SECÇÃO.
 *
 * "Coloque todas as categorias para terem notificações como no supp, mas devem
 * sumir ao abrir ou visualizar." — 17-09-2026.
 *
 * Uma marca por pessoa e por secção, como a do suporte: duas pessoas na mesma
 * conta mantêm cada uma a sua, senão a primeira a abrir apagava o aviso à
 * segunda — e a segunda nunca saberia que tinha entrado um pedido.
 */
let backofficeVistoReady = false;
async function ensureBackofficeVistoTable() {
  if (backofficeVistoReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS backofficeVisto (
      colaboradorId INT NOT NULL,
      seccao        VARCHAR(40) NOT NULL,
      vistoEm       DATETIME NOT NULL,
      PRIMARY KEY (colaboradorId, seccao)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  backofficeVistoReady = true;
}

export async function vistosDoBackoffice(
  colaboradorId: number,
): Promise<Record<string, string>> {
  try {
    await ensureBackofficeVistoTable();
    const pool = await getPool();
    if (!pool) return {};
    const [linhas] = (await pool.execute(
      "SELECT seccao, vistoEm FROM backofficeVisto WHERE colaboradorId = ?",
      [colaboradorId],
    )) as any[];
    const saida: Record<string, string> = {};
    for (const l of linhas as Array<{ seccao: string; vistoEm: Date | string }>) {
      saida[String(l.seccao)] = toMySQLDateTime(new Date(l.vistoEm));
    }
    return saida;
  } catch (e) {
    console.error("[vistosDoBackoffice]", e);
    return {};
  }
}

/**
 * Marca uma secção como vista AGORA.
 *
 * `NOW()` do MySQL e não a hora do browser: as linhas são gravadas com o
 * relógio do servidor, e um portátil dois minutos adiantado marcava como
 * vistas coisas que ainda não tinham chegado.
 */
export async function marcarSeccaoVista(
  colaboradorId: number,
  seccao: string,
): Promise<void> {
  await ensureBackofficeVistoTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `INSERT INTO backofficeVisto (colaboradorId, seccao, vistoEm)
     VALUES (?, ?, NOW())
     ON DUPLICATE KEY UPDATE vistoEm = NOW()`,
    [colaboradorId, seccao.slice(0, 40)],
  );
}

/**
 * QUANTAS COISAS NOVAS HÁ EM CADA SECÇÃO, desde o instante que lhe for dado.
 *
 * Uma consulta por secção, e cada uma conta o que ALI é novidade — que não é
 * a mesma coisa em todas:
 *
 *   · pedidos       — pedidos que entraram e ainda estão em jogo;
 *   · profissionais — quem se inscreveu;
 *   · agenda        — trabalhos marcados ou remarcados;
 *   · whatsapp      — mensagens que ELES nos mandaram (as nossas não são aviso);
 *   · carteiras     — trabalhos confirmados, que é quando o dinheiro mexe;
 *   · levantamentos — pedidos de levantamento por processar;
 *   · negociacoes_clyon — pedidos em que um profissional respondeu;
 *   · trabalhos_clyon   — trabalhos novos de outra pessoa, e quem aceitou;
 *   · pagamentos    — o que os clientes pagaram pelo euPago;
 *   · contas        — contas novas.
 *
 * `quem` é quem pergunta: o que ele próprio fez não lhe acende o selo.
 *
 * Cada uma no seu `try`: uma tabela em baixo apaga o número dela e não os dos
 * outros. Um selo a menos é um problema pequeno; um menu que não desenha é um
 * backoffice que não abre.
 */
export async function contarNovidades(
  desde: Record<string, Date>,
  quem: { nome?: string | null } = {},
  /**
   * ONDE ESTÃO — 19-10-2026. *«Tinha uma notificação em Pedidos, mas quando
   * abri não disse onde era.»* Nas secções de «Pedidos», além de quantas,
   * escreve-se aqui QUAIS (os números dos pedidos), para o ecrã os mostrar.
   */
  onde?: Record<string, number[]>,
): Promise<Record<string, number>> {
  const saida: Record<string, number> = {};
  const pool = await getPool();
  if (!pool) return saida;

  const um = async (seccao: string, sql: string, params: ExecuteValues[]) => {
    try {
      const [linhas] = (await pool.execute(sql, params)) as any[];
      saida[seccao] = Number((linhas as Array<{ n: number }>)[0]?.n ?? 0);
    } catch (e) {
      console.error(`[contarNovidades:${seccao}]`, e instanceof Error ? e.message : e);
    }
  };
  /** Como `um`, mas a consulta devolve os pedidos (`id`): conta-os e guarda quais. */
  const quais = async (seccao: string, sql: string, params: ExecuteValues[]) => {
    try {
      const [linhas] = (await pool.execute(sql, params)) as any[];
      const ids = (linhas as Array<{ id: number }>).map((l) => Number(l.id));
      saida[seccao] = ids.length;
      if (onde) onde[seccao] = ids.slice(0, 20);
    } catch (e) {
      console.error(`[contarNovidades:${seccao}]`, e instanceof Error ? e.message : e);
    }
  };

  /*
   * ⚠️ O SELO DOS PEDIDOS SÓ CONTA O QUE ESTÁ NA LISTA «NOVOS».
   *
   * *«O "Pedidos" marca 1 notificação mas não tem pedidos novos — já foi tudo
   * visualizado.»* — 29-09-2026. O cartão «Novos» dizia 0, e dizia bem.
   *
   * Contava-se `createdAt > ?` — tudo o que ENTROU desde que se abriu a secção
   * Pedidos —, e não o que está POR VER. Um pedido criado à mão no backoffice,
   * ou aberto directamente na mesa das Negociações, ou chegado pelo WhatsApp e
   * já lido por lá, entrava no selo e não aparecia em «Novos»: já tinha
   * `viewedAt`. O selo apontava para uma lista que não tinha nada.
   *
   * É o mesmo erro que o das Carteiras (18-09-2026), com a mesma lição: um
   * selo que aponta para uma lista conta as linhas DESSA lista. Agora são as
   * duas condições juntas — entrou desde que abriu Pedidos E ninguém o abriu
   * ainda —, com os mesmos estados excluídos que o cartão «Novos» exclui em
   * `countSimulatorOrdersByStatus`. O selo nunca pode ser maior que o cartão.
   */
  await quais(
    "pedidos",
    `SELECT id FROM simulatorOrders
      WHERE createdAt > ?
        AND viewedAt IS NULL
        AND (status IS NULL OR status NOT IN ('arquivado','concluido','cancelado'))
      ORDER BY id DESC`,
    [desde.pedidos],
  );

  await um(
    "profissionais",
    "SELECT COUNT(*) AS n FROM providers WHERE createdAt > ? AND isClyon = 0",
    [desde.profissionais],
  );
  /*
   * AS CANDIDATURAS DO SITE TAMBÉM ACENDEM O SELO — 17-10-2026.
   *
   * *«Acabei de notar este pedido porque entrei para ver, mas não havia
   * notificações.»* — o dono, com uma candidatura de /quero-ser-parceiro à
   * espera. O selo só contava os profissionais inscritos; a candidatura vive
   * noutra tabela até ser aprovada, e não contava. Soma-se à parte, para uma
   * tabela que ainda não exista não apagar o número dos inscritos.
   */
  try {
    const [linhas] = (await pool.execute(
      "SELECT COUNT(*) AS n FROM candidaturasProfissionais WHERE estado IN ('nova','convidada') AND criadoEm > ?",
      [desde.profissionais],
    )) as any[];
    saida.profissionais = (saida.profissionais ?? 0) + Number((linhas as Array<{ n: number }>)[0]?.n ?? 0);
  } catch (e) {
    console.error("[contarNovidades:candidaturas]", e instanceof Error ? e.message : e);
  }
  /*
   * OS ERROS DAS APPS JÁ NÃO SOMAM AQUI — d172 (30-11-2026). Contavam de
   * 25-10-2026 até à d172, quando estavam no separador «Erros da app» desta
   * secção; passaram para o Suporte, que tem o seu próprio número (a fila de
   * quem espera), e o bloco diz quantos houve nos últimos 7 dias.
   *
   * E OS GMAILS PARA O TESTE DA CLYON PRO — 27-10-2026. Os escritos desde que
   * se abriu a secção; estão nos Inscritos (o Gmail no perfil, o «Copiar os
   * N sem app» no topo, d172). Antes de a coluna existir, não há nada a somar.
   */
  try {
    const [linhas] = (await pool.execute(
      "SELECT COUNT(*) AS n FROM providers WHERE gmailDoTesteEm > ?",
      [desde.profissionais],
    )) as any[];
    saida.profissionais = (saida.profissionais ?? 0) + Number((linhas as Array<{ n: number }>)[0]?.n ?? 0);
  } catch (e) {
    if ((e as { code?: string })?.code !== "ER_BAD_FIELD_ERROR") {
      console.error("[contarNovidades:gmailsDoTeste]", e instanceof Error ? e.message : e);
    }
  }

  /*
   * A agenda muda por duas vias — um trabalho novo marcado, ou um remarcado —
   * e as duas interessam a quem a lê de manhã. `updatedAt` apanha as duas.
   *
   * ⚠️ ERA `actualizadaEm` — 17-10-2026. Essa coluna não existe: é o nome que
   * `updatedAt` leva nas outras consultas (`AS actualizadaEm`). A consulta
   * falhava sempre, o `try` engolia o erro, e o selo da Agenda nunca acendeu.
   */
  // E um AJUSTE NO LOCAL por responder (18-10-2026): o profissional está à
  // porta à espera, e a CLYON pode responder pelo cliente na ficha da Agenda.
  await um(
    "agenda",
    `SELECT COUNT(*) AS n FROM negociacoes
      WHERE estado = 'acordada'
        AND (dataCombinada IS NOT NULL OR ajustesJson LIKE '%"estado":"pendente"%')
        AND updatedAt > ?`,
    [desde.agenda],
  );

  /*
   * Só as que vêm de fora. Contar as nossas punha o selo a acender por causa
   * do que nós próprios acabámos de escrever.
   */
  await um(
    "whatsapp",
    "SELECT COUNT(*) AS n FROM whatsappMensagens WHERE direccao = 'in' AND criadoEm > ?",
    [desde.whatsapp],
  );

  // Os formulários do site desde que se abriu a secção Leads (d175) — as linhas de «Últimos leads».
  await um("leads", "SELECT COUNT(*) AS n FROM leads WHERE createdAt > ?", [desde.leads]);

  /*
   * ⚠️ O SELO DAS CARTEIRAS SÓ CONTA O QUE AINDA ESTÁ POR TRANSFERIR.
   *
   * *«Carteira marca que tem notificação mas quando abro não há nada.»*
   * — 18-09-2026. E não havia mesmo: o ecrã dizia «POR TRANSFERIR 0,00 €,
   * 0 profissionais».
   *
   * Contava-se `confirmadoEm > ?` e mais nada — ou seja, qualquer trabalho
   * confirmado nas últimas horas, INCLUINDO os que já tinham sido pagos ao
   * profissional. Um trabalho confirmado e pago no mesmo dia acendia o selo e
   * não deixava nada para ver.
   *
   * As duas condições que faltavam são as mesmas que a consulta das carteiras
   * usa para decidir o que aparece no ecrã: `pagoEm IS NULL` (senão já não há
   * o que transferir) e `isClyon = 0` (os trabalhos da própria casa não
   * entram naquela lista). Um selo que aponta para uma lista tem de contar as
   * linhas dessa lista, e não outras parecidas.
   */
  /*
   * d236 (06-12-2026): SÓ O QUE A CLYON TEM MESMO DE TRANSFERIR. Desde 15-11 o
   * cliente paga ao parceiro diretamente, e esses trabalhos nunca ganham
   * `pagoEm`: a consulta de antes contava-os, e o selo dizia 2 com o cartão «Por
   * transferir» a 0,00 €. Agora a conta é a do cartão (`porTransferirDesde`:
   * confirmado desde que se olhou, `pagoEm` vazio, `isClyon = 0`, e no monte
   * «por_pagar» das Carteiras).
   */
  try {
    const { porTransferirDesde } = await import("./por-transferir-na-base");
    saida.carteiras = (await porTransferirDesde(desde.carteiras)).length;
  } catch (e) {
    console.error("[contarNovidades:carteiras]", e instanceof Error ? e.message : e);
  }

  await um(
    "levantamentos",
    "SELECT COUNT(*) AS n FROM levantamentos WHERE estado = 'pedido' AND createdAt > ?",
    [desde.levantamentos],
  );

  /*
   * ── E MAIS QUATRO — 17-10-2026, *«deve ter sempre notificações»* ──────────
   *
   * Com a mesma regra das Carteiras e dos Pedidos: um selo que aponta para
   * uma lista conta as linhas DESSA lista.
   */

  /*
   * NEGOCIAÇÕES — os pedidos da mesa (os que não são Trabalho CLYON, ainda em
   * jogo) em que um profissional respondeu. A conta é a de
   * `pedidosComRespostaDoProfissional`, que lê as propostas.
   */
  try {
    const [linhas] = (await pool.execute(
      `SELECT n.pedidoId, n.estado, n.propostasJson, n.updatedAt, n.execucaoEnviadaEm, n.confirmadoEm
         FROM negociacoes n
         JOIN simulatorOrders o ON o.id = n.pedidoId
        WHERE o.valorFixoClyon IS NULL
          AND (o.status IS NULL OR o.status NOT IN ('cancelado','concluido','arquivado'))
          AND n.estado IN ('aberta','aguarda_contratacao','acordada')
          AND n.updatedAt > ?`,
      [desde.negociacoes_clyon],
    )) as any[];
    const ids = quaisPedidosComRespostaDoProfissional(linhas as NegociacaoParaOSelo[], desde.negociacoes_clyon);
    saida.negociacoes_clyon = ids.length;
    if (onde) onde.negociacoes_clyon = ids.slice(0, 20);
  } catch (e) {
    console.error("[contarNovidades:negociacoes_clyon]", e instanceof Error ? e.message : e);
  }

  /*
   * TRABALHOS CLYON — o separador que abre, «Por atribuir»: ainda sem ninguém
   * contratado, nem arquivado nem cancelado. Conta o trabalho novo que OUTRA
   * pessoa ofereceu (o registo `pedido_distribuido` guarda quem foi), e o
   * trabalho em que um profissional aceitou e falta escolher.
   *
   * E O DADO POR FEITO SEM FOTOGRAFIAS — 26-10-2026 (d22): fica «Por
   * confirmar com o cliente», e só um colega o confirma. Nas Negociações já
   * conta (`quaisPedidosComRespostaDoProfissional` lê qualquer «feito»); aqui,
   * onde só se contava o que está por atribuir, entra à parte.
   */
  await quais(
    "trabalhos_clyon",
    `SELECT o.id FROM simulatorOrders o
      WHERE o.valorFixoClyon IS NOT NULL
        AND (o.status IS NULL OR o.status NOT IN ('arquivado','cancelado'))
        AND ((
          NOT EXISTS (SELECT 1 FROM negociacoes a WHERE a.pedidoId = o.id AND a.estado = 'acordada')
          AND (
            EXISTS (SELECT 1 FROM registoPermanente r
                     WHERE r.pedidoId = o.id AND r.acontecimento = 'pedido_distribuido'
                       AND r.ocorridoEm > ? AND (r.autorNome IS NULL OR r.autorNome <> ?))
            OR EXISTS (SELECT 1 FROM negociacoes i
                        WHERE i.pedidoId = o.id AND i.estado = 'aguarda_contratacao' AND i.updatedAt > ?)
            -- O cliente aceitou o preço na app (28-10-2026, S7): escolha quem o faz.
            OR o.precoAceiteEm > ?
          )
        ) OR EXISTS (SELECT 1 FROM negociacoes f
                      WHERE f.pedidoId = o.id AND f.estado = 'acordada'
                        AND f.confirmadoEm IS NULL AND f.execucaoEnviadaEm > ?
                        ))
      ORDER BY o.id DESC`,
    [desde.trabalhos_clyon, quem.nome ?? "", desde.trabalhos_clyon, desde.trabalhos_clyon, desde.trabalhos_clyon],
  );

  /*
   * PAGAMENTOS — o que um cliente pagou pelo euPago (MB WAY ou Multibanco),
   * que se marca sozinho. O que se regista à mão — transferência, numerário —
   * foi alguém daqui que o fez, e não é aviso. O painel abre em «Recebidos»
   * quando há algum, que é a lista onde eles estão.
   */
  await um(
    "pagamentos",
    `SELECT COUNT(*) AS n FROM pagamentos pg
       JOIN negociacoes n ON n.id = pg.negociacaoPaga AND n.estado = 'acordada'
      WHERE pg.pagoEm > ? AND pg.metodo IN ('mbway','multibanco') AND pg.deTeste = 0`,
    [desde.pagamentos],
  );

  /*
   * CONTAS — as que nasceram desde que se olhou, e que a lista mostra (as
   * apagadas vão para uma lista à parte). Inclui as que nascem pelo pedido,
   * com «Guardar os meus dados».
   */
  await um(
    "contas",
    "SELECT COUNT(*) AS n FROM users WHERE deletedAt IS NULL AND createdAt > ?",
    [desde.contas],
  );
  /*
   * d106 (24-11-2026, texto v3 da d107): um «Não consegui» com «Outro» na
   * ligação do convite da app acende o selo de Contas (o Programa da app vive
   * lá), para alguém responder. Antes de a tabela existir, não há nada.
   */
  try {
    const [linhas] = (await pool.execute(
      "SELECT COUNT(*) AS n FROM percursoDoConviteDaApp WHERE naoConseguiMotivo = 'outro' AND naoConseguiEm > ?",
      [desde.contas],
    )) as any[];
    saida.contas = Number(saida.contas ?? 0) + Number((linhas as Array<{ n: number }>)[0]?.n ?? 0);
  } catch (e) {
    if ((e as { code?: string })?.code !== "ER_NO_SUCH_TABLE") {
      console.error("[contarNovidades:contas/percurso]", e instanceof Error ? e.message : e);
    }
  }

  /*
   * ASSISTENTES — 31-10-2026: as marcações da agenda das assistentes feitas ou
   * mudadas desde que se olhou; são as primeiras de «Últimas marcações», no
   * ecrã que a secção abre. A rota só as mostra ao administrador. Antes de a
   * tabela existir (nenhuma assistente marcou nada), não há nada a contar.
   */
  try {
    const [linhas] = (await pool.execute(
      "SELECT COUNT(*) AS n FROM ausenciasDosAssistentes WHERE actualizadaEm > ?",
      [desde.equipa],
    )) as any[];
    saida.equipa = Number((linhas as Array<{ n: number }>)[0]?.n ?? 0);
  } catch (e) {
    if ((e as { code?: string })?.code !== "ER_NO_SUCH_TABLE") {
      console.error("[contarNovidades:equipa]", e instanceof Error ? e.message : e);
    }
  }

  return saida;
}

/**
 * O QUE ESTÁ POR FAZER, E NÃO SE APAGA POR SE OLHAR — 26-10-2026 (d25).
 *
 * *«No pedido 435 eu marquei como já recebemos, mas não marquei que nós
 * pagámos o profissional. Esse pedido não podia ter sido fechado.»* — o dono.
 *
 * O selo dos Pagamentos contava só o que chegou pelo euPago desde que se
 * olhou, e apagava-se ao abrir. Um trabalho com o dinheiro do cliente
 * recebido e o profissional por pagar não acendia nada — e foi assim que o
 * #435 se perdeu. Este número é uma fila de trabalho, como o do Suporte: fica
 * enquanto houver o que fazer, e só se apaga fazendo («Já pagámos»).
 *
 * É a mesma regra de `faltaPagarAoProfissional` (dinheiro-do-trabalho.ts), e
 * as mesmas linhas do grupo «Recebido do cliente — falta pagar ao
 * profissional» do ecrã: um trabalho fechado, com o pagamento do cliente dado
 * por pago, sem `pagoEm`, que não foi pago em mão. As contas de teste ficam de
 * fora — o dinheiro delas é a fingir.
 */
export async function contarPorFazer(): Promise<Record<string, number>> {
  const saida: Record<string, number> = {};
  const pool = await getPool();
  if (!pool) return saida;
  try {
    /*
     * d104 (24-11-2026): os do modelo de 15-11 ficam de fora — o pagamento
     * deles é a taxa que o PARCEIRO passou à CLYON, não o do cliente. O modelo
     * de cada um sai de `contratadasNoNovoModelo`, o mesmo dos Pagamentos, e a
     * conta de `porPagarAoProfissionalNoSelo`, a do grupo do ecrã.
     */
    const [linhas] = (await pool.execute(
      `SELECT n.id, n.ofertaClyon, n.estado, n.execucaoEnviadaEm, n.provaJson, n.confirmadoEm,
              n.pagoEm, n.formaDePagamento, o.createdAt AS pedidoCriadoEm,
              pg.metodo AS comoEntrou, pg.pagoEm AS clientePagouEm
         FROM negociacoes n
         JOIN providers pr ON pr.id = n.providerId
         JOIN pagamentos pg ON pg.negociacaoPaga = n.id
         LEFT JOIN simulatorOrders o ON o.id = n.pedidoId
        WHERE n.estado = 'acordada' AND n.valorAcordado IS NOT NULL
          AND n.pagoEm IS NULL
          AND pg.pagoEm IS NOT NULL
          AND pg.metodo <> 'ao_profissional'
          AND (n.formaDePagamento IS NULL OR n.formaDePagamento <> 'dinheiro')
          AND COALESCE(pr.contaDeTeste, 0) = 0`,
    )) as [Array<Record<string, unknown>>, unknown];
    const { contratadasNoNovoModelo } = await import("./novo-modelo-no-servidor");
    const { porPagarAoProfissionalNoSelo } = await import("./dinheiro-do-trabalho");
    const { agoraDoModelo } = await import("./relogio-do-modelo");
    const candidatos = linhas.map((l) => ({
      id: Number(l.id),
      ofertaClyon: l.ofertaClyon,
      estado: l.estado,
      execucaoEnviadaEm: l.execucaoEnviadaEm,
      provaJson: l.provaJson,
      confirmadoEm: l.confirmadoEm,
      pagoEm: l.pagoEm,
      formaDePagamento: l.formaDePagamento,
      pedidoCriadoEm: (l.pedidoCriadoEm as Date | string | null) ?? null,
    }));
    const doNovoModelo = await contratadasNoNovoModelo(candidatos, agoraDoModelo());
    saida.pagamentos = porPagarAoProfissionalNoSelo(
      linhas.map((l) => ({
        id: Number(l.id),
        formaDePagamento: (l.formaDePagamento as string) ?? null,
        comoEntrou: (l.comoEntrou as string) ?? null,
        clientePagouEm: l.clientePagouEm ? String(l.clientePagouEm) : null,
        pagoEm: l.pagoEm ? String(l.pagoEm) : null,
      })),
      doNovoModelo,
    );
  } catch (e) {
    console.error("[contarPorFazer:pagamentos]", e instanceof Error ? e.message : e);
  }
  /*
   * AS FATURAS POR EMITIR — 27-10-2026 (d16). Cada pagamento confirmado com
   * fatura fica no selo dos Pagamentos até alguém a marcar emitida. Sem a
   * coluna (os Pagamentos ainda não abriram depois do deploy) não há nada.
   */
  try {
    const [linhas] = (await pool.execute(`SELECT COUNT(*) AS n ${SQL_DAS_FATURAS_POR_EMITIR}`)) as any[];
    saida.pagamentos = (saida.pagamentos ?? 0) + Number((linhas as Array<{ n: number }>)[0]?.n ?? 0);
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code !== "ER_NO_SUCH_TABLE" && code !== "ER_BAD_FIELD_ERROR") {
      console.error("[contarPorFazer:faturas]", e instanceof Error ? e.message : e);
    }
  }
  /*
   * O QUE OS PROFISSIONAIS DEVEM — 11-11-2026 (dono: «Sim, acende»). Cada
   * trabalho pago em mão com o IVA ou a taxa da plataforma por pagar (pendente
   * ou parcial) acende o selo dos Pagamentos, como no separador «A receber dos
   * profissionais». A mesma conta (`dividasDosProfissionais`); as contas de
   * teste ficam de fora.
   */
  try {
    const { dividasDosProfissionais } = await import("./cobrancas-na-base");
    const { estadoDaCobranca } = await import("./cobrancas-ao-profissional");
    const porProfissional = await dividasDosProfissionais();
    const ids = [...porProfissional.keys()];
    let teste = new Set<number>();
    if (ids.length > 0) {
      const [l] = (await pool.query("SELECT id FROM providers WHERE id IN (?) AND COALESCE(contaDeTeste, 0) = 1", [
        ids,
      ])) as any[];
      teste = new Set((l as Array<{ id: number }>).map((r) => Number(r.id)));
    }
    let porCobrar = 0;
    for (const [pid, dividas] of porProfissional) {
      if (teste.has(pid)) continue;
      porCobrar += dividas.filter((d) => estadoDaCobranca(d.partes) !== "pago").length;
    }
    saida.pagamentos = (saida.pagamentos ?? 0) + porCobrar;
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code !== "ER_NO_SUCH_TABLE" && code !== "ER_BAD_FIELD_ERROR") {
      console.error("[contarPorFazer:aReceberDosProfissionais]", e instanceof Error ? e.message : e);
    }
  }
  /*
   * O FECHO DO MODELO NOVO — 13-11-2026 (d15). Os contratados do modelo de
   * 15-11 com a data passada há mais de 24 h e sem «Está feito» ficam no selo
   * da Mesa até alguém (o parceiro, o cliente ou a equipa) fechar o trabalho —
   * uma fila, que não se apaga por se olhar. Antes de 15-11 não vai à base.
   */
  try {
    const { trabalhosSemFechoNaBase } = await import("./fecho-do-modelo-novo-na-base");
    const { linhasDoFecho } = await import("./fecho-do-modelo-novo");
    const { agoraDoModelo } = await import("./relogio-do-modelo");
    const agora = agoraDoModelo();
    const semFecho = linhasDoFecho(await trabalhosSemFechoNaBase(agora), agora).length;
    if (semFecho > 0) saida.negociacoes_clyon = (saida.negociacoes_clyon ?? 0) + semFecho;
  } catch (e) {
    console.error("[contarPorFazer:fechoDoModeloNovo]", e instanceof Error ? e.message : e);
  }
  /*
   * FORA DA ZONA — d128 (25-11-2026): um pedido aberto acima do limite da zona
   * espera que uma pessoa confirme a morada com o cliente. Conta no selo da
   * Mesa enquanto estiver marcado (não se apaga por se olhar).
   */
  try {
    const { todosOsForaDaZona } = await import("./fora-da-zona-na-base");
    const fora = (await todosOsForaDaZona()).size;
    if (fora > 0) saida.negociacoes_clyon = (saida.negociacoes_clyon ?? 0) + fora;
  } catch (e) {
    console.error("[contarPorFazer:foraDaZona]", e instanceof Error ? e.message : e);
  }
  /*
   * AS MENSAGENS ATRASADAS NA FILA — 27-10-2026 (d7). Mais de 2 h e não
   * saíram sozinhas: ficam no selo do WhatsApp até alguém as enviar ou
   * descartar. Sem a coluna (a ponte ainda não passou) não há nada a somar.
   */
  try {
    const [linhas] = (await pool.execute(
      "SELECT COUNT(*) AS n FROM whatsappFila WHERE enviadoEm IS NULL AND atrasadaEm IS NOT NULL AND criadoEm >= NOW() - INTERVAL 48 HOUR",
    )) as any[];
    saida.whatsapp = (saida.whatsapp ?? 0) + Number((linhas as Array<{ n: number }>)[0]?.n ?? 0);
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code !== "ER_NO_SUCH_TABLE" && code !== "ER_BAD_FIELD_ERROR") {
      console.error("[contarPorFazer:filaAtrasada]", e instanceof Error ? e.message : e);
    }
  }
  return saida;
}

/* ── A PAPELEIRA DO SUPORTE ─────────────────────────────────────────────── */

/**
 * O QUE FOI APAGADO DA CAIXA DE ENTRADA DO SUPORTE.
 *
 * "Me dê a opção de poder apagar uma conversa ou mensagem." — 17-09-2026.
 *
 * A caixa do suporte não é dona de nada: mostra o que está no `historyJson`
 * de um pedido e na tabela da ajuda. Apagar a sério
 * arrancava uma linha do histórico de um pedido — que é o registo de
 * operações desse pedido, e a prova do que foi dito ao cliente — e do lado
 * dele a mensagem ficava na mesma, porque a conversa é dele também.
 *
 * Então guarda-se aqui O QUE NÃO SE QUER VER, com quem o escondeu e quando.
 * A lista é pequena por natureza (limpezas de teste, enganos) e a volta atrás
 * é apagar a linha.
 *
 * A chave é a da conversa (`pedido:133`) ou a de uma mensagem
 * (`pedido:133#4ab2xy`) — ver `chaveDaMensagem`.
 */
let suporteApagadoReady = false;
async function ensureSuporteApagadoTable() {
  if (suporteApagadoReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS suporteApagado (
      chave     VARCHAR(190) NOT NULL,
      apagadoEm DATETIME NOT NULL,
      apagadoPor VARCHAR(120) NULL,
      PRIMARY KEY (chave)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  suporteApagadoReady = true;
}

/** As chaves escondidas. Uma falha devolve lista vazia — mostra tudo. */
export async function apagadosDoSuporte(): Promise<string[]> {
  try {
    await ensureSuporteApagadoTable();
    const pool = await getPool();
    if (!pool) return [];
    const [linhas] = (await pool.execute("SELECT chave FROM suporteApagado")) as any[];
    return (linhas as Array<{ chave: string }>).map((l) => String(l.chave));
  } catch (e) {
    /*
     * O LADO SEGURO DO ENGANO É MOSTRAR A MAIS.
     *
     * Sem esta lista, uma conversa apagada volta a aparecer — chato, e
     * visível. Ao contrário, uma falha a ler escondia conversas que ninguém
     * mandou esconder, e ninguém dava por isso: é o género de avaria que só
     * se descobre quando um cliente pergunta porque não lhe respondemos.
     */
    console.error("[apagadosDoSuporte]", e);
    return [];
  }
}

/** Esconde uma conversa, ou uma mensagem, da caixa de entrada do suporte. */
export async function apagarDoSuporte(chave: string, por: string | null): Promise<void> {
  await ensureSuporteApagadoTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `INSERT INTO suporteApagado (chave, apagadoEm, apagadoPor)
     VALUES (?, NOW(), ?)
     ON DUPLICATE KEY UPDATE apagadoEm = NOW(), apagadoPor = VALUES(apagadoPor)`,
    [chave.slice(0, 190), (por ?? "").slice(0, 120) || null],
  );
}

/**
 * Volta a mostrar o que estava escondido.
 *
 * A conversa inteira arrasta consigo as mensagens dela: quem repõe uma
 * conversa quer o fio como ele era, e não um fio com buracos que ele já não
 * se lembra de ter feito.
 */
export async function reporNoSuporte(chave: string): Promise<void> {
  await ensureSuporteApagadoTable();
  const pool = await getPool();
  if (!pool) return;
  /*
   * SEM `LIKE`, de propósito.
   *
   * O prefixo faz-se aqui e a base recebe igualdades. Um `LIKE` obrigava a
   * escapar o `%` e o `_` da chave — hoje nenhuma os tem, e no dia em que
   * tivesse, um `%` esvaziava a papeleira inteira sem ninguém perceber
   * porquê. Esta tabela tem uma mão-cheia de linhas por natureza: são
   * limpezas de testes e enganos, não é um registo que cresça.
   */
  const [linhas] = (await pool.execute("SELECT chave FROM suporteApagado")) as any[];
  const alvos = (linhas as Array<{ chave: string }>)
    .map((l) => String(l.chave))
    .filter((k) => k === chave || k.startsWith(`${chave}#`));
  if (alvos.length === 0) return;
  const marcas = alvos.map(() => "?").join(", ");
  await pool.execute(`DELETE FROM suporteApagado WHERE chave IN (${marcas})`, alvos);
}

export async function ajudasParaAdmin(estado?: string): Promise<PedidoDeAjudaNaBase[]> {
  await ensureAjudaTable();
  const pool = await getPool();
  if (!pool) return [];
  // Mais antigo primeiro: numa lista de apoio, quem espera há mais tempo é
  // quem tem de aparecer em cima.
  const [rows] = estado
    ? ((await pool.execute(
        "SELECT * FROM pedidosDeAjuda WHERE estado = ? ORDER BY createdAt ASC LIMIT 200",
        [estado],
      )) as any[])
    : ((await pool.execute(
        "SELECT * FROM pedidosDeAjuda ORDER BY createdAt ASC LIMIT 200",
      )) as any[]);
  return rows as PedidoDeAjudaNaBase[];
}

export async function responderPedidoDeAjuda(
  id: number,
  dados: { respostaJson: string; estado: string; tratadoPor: string },
): Promise<void> {
  await ensureAjudaTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `UPDATE pedidosDeAjuda
        SET respostaJson = ?, estado = ?, tratadoPor = ?,
            fechadoEm = CASE WHEN ? = 'closed' THEN NOW() ELSE NULL END
      WHERE id = ?`,
    [dados.respostaJson, dados.estado, dados.tratadoPor, dados.estado, id],
  );
}

// ── Convites a profissionais ────────────────────────────────────────────────

let convitesEnsured = false;

/**
 * O convite que abre a inscrição.
 *
 * Tabela própria e não uma linha em `providers` com estado "convidado": quem
 * foi convidado ainda não é profissional nenhum — não tem categorias, não tem
 * zonas, e não pode aparecer em consulta nenhuma de distribuição. Uma linha
 * meia-feita na tabela principal acaba sempre por escapar para um sítio onde
 * não devia estar.
 *
 * Do token guarda-se só o hash, como em todos os outros deste projecto. O que
 * seguiu no email não volta a existir de nosso lado.
 */
export async function ensureConvitesTable(): Promise<void> {
  if (convitesEnsured) return;
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS convitesProfissionais (
      id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      nome        VARCHAR(120) NOT NULL,
      email       VARCHAR(200) NOT NULL,
      telefone    VARCHAR(30) NULL,
      tipoVeiculo VARCHAR(60) NULL,
      nota        VARCHAR(500) NULL,
      tokenHash   VARCHAR(64) NOT NULL,
      expiraEm    DATETIME NOT NULL,
      usadoEm     DATETIME NULL DEFAULT NULL,
      providerId  INT UNSIGNED NULL DEFAULT NULL,
      revogadoEm  DATETIME NULL DEFAULT NULL,
      emailEnviado TINYINT(1) NOT NULL DEFAULT 0,
      criadoPor   VARCHAR(120) NULL,
      createdAt   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY convites_token (tokenHash),
      KEY convites_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  convitesEnsured = true;
}

export type ConviteNaBase = {
  id: number;
  nome: string;
  email: string;
  telefone: string | null;
  tipoVeiculo: string | null;
  nota: string | null;
  tokenHash: string;
  expiraEm: Date;
  usadoEm: Date | null;
  providerId: number | null;
  revogadoEm: Date | null;
  emailEnviado: number;
  criadoPor: string | null;
  createdAt: Date;
};

export async function criarConvite(dados: {
  nome: string;
  email: string;
  telefone: string | null;
  tipoVeiculo: string | null;
  nota: string | null;
  tokenHash: string;
  expiraEm: Date;
  criadoPor: string;
}): Promise<number> {
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = await pool.execute(
    `INSERT INTO convitesProfissionais
       (nome, email, telefone, tipoVeiculo, nota, tokenHash, expiraEm, criadoPor)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dados.nome,
      dados.email,
      dados.telefone,
      dados.tipoVeiculo,
      dados.nota,
      dados.tokenHash,
      dados.expiraEm,
      dados.criadoPor,
    ],
  ) as any[];
  return Number(res.insertId);
}

export async function convitePorTokenHash(hash: string): Promise<ConviteNaBase | undefined> {
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = await pool.execute(
    "SELECT * FROM convitesProfissionais WHERE tokenHash = ? LIMIT 1",
    [hash],
  ) as any[];
  return (rows as ConviteNaBase[])[0];
}

/** Um convite por usar para este email, se existir. */
export async function convitePorEmail(email: string): Promise<ConviteNaBase | undefined> {
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = await pool.execute(
    `SELECT * FROM convitesProfissionais
      WHERE email = ? AND usadoEm IS NULL AND revogadoEm IS NULL
      ORDER BY createdAt DESC LIMIT 1`,
    [email],
  ) as any[];
  return (rows as ConviteNaBase[])[0];
}

/**
 * ARRUMA OS CONVITES DE QUEM JÁ TEM CONTA.
 *
 * O defeito que isto limpa está descrito em `consumirConvitesDoEmail`: a
 * aprovação de uma candidatura criava a conta e deixava o convite "por usar"
 * para sempre. Isso já não acontece — mas os convites que ficaram órfãos antes
 * da correcção continuavam a encher a lista dos que esperam resposta, com um
 * botão de "Reenviar" ao lado de gente que está inscrita e aprovada.
 *
 * Uma consulta, e é ESCRITA e não maquilhagem: a linha passa a dizer a
 * verdade, em vez de a lista a esconder. Corrigir isto num ecrã que lê deixava
 * o mesmo engano em todos os outros sítios que leiam a tabela.
 *
 * Nunca lança. Uma arrumação que falhe não pode impedir alguém de ver a lista.
 */
async function arrumarConvitesDeQuemJaTemConta(): Promise<void> {
  const pool = await getPool();
  if (!pool) return;
  await pool
    .execute(
      `UPDATE convitesProfissionais c
         JOIN providers p ON LOWER(TRIM(p.email)) = LOWER(TRIM(c.email))
          SET c.usadoEm = COALESCE(c.usadoEm, NOW()), c.providerId = p.id
        WHERE c.usadoEm IS NULL AND c.revogadoEm IS NULL`,
    )
    .catch((e) => {
      console.error("[convites] não arrumei os de quem já tem conta:", e?.message);
    });
}

export async function listarConvites(): Promise<ConviteNaBase[]> {
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) return [];
  // Antes de mostrar, arruma. Ver o porquê logo acima.
  await arrumarConvitesDeQuemJaTemConta();
  const [rows] = await pool.execute(
    `SELECT * FROM convitesProfissionais
      ORDER BY (usadoEm IS NULL AND revogadoEm IS NULL) DESC, createdAt DESC
      LIMIT 200`,
  ) as any[];
  return rows as ConviteNaBase[];
}

/**
 * Marca o convite como usado, e a quem deu origem.
 *
 * A condição vai no UPDATE: dois envios do formulário ao mesmo tempo — o duplo
 * toque no botão, que acontece — só conseguem gravar o primeiro.
 */
export async function marcarConviteUsado(id: number, providerId: number): Promise<boolean> {
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  // d184: o convite já vem reservado (`reservarConvite`); aqui liga-se à conta criada.
  const [res] = await pool.execute(
    `UPDATE convitesProfissionais
        SET usadoEm = COALESCE(usadoEm, NOW()), providerId = ?
      WHERE id = ? AND providerId IS NULL AND revogadoEm IS NULL`,
    [providerId, id],
  ) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/**
 * O CONVITE GASTA-SE ANTES DE A CONTA NASCER — d184, 01-12-2026. Marcava-se
 * depois de criar a conta, e dois envios ao mesmo tempo criavam DUAS contas
 * com o mesmo convite (só o segundo UPDATE falhava, já tarde). Agora a
 * inscrição reserva-o primeiro, num UPDATE só com `usadoEm IS NULL`: o segundo
 * envio fica com 0 linhas e recebe «já foi usado». Se a conta não chegar a
 * nascer, `libertarConvite` devolve-o.
 */
export async function reservarConvite(id: number): Promise<boolean> {
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = await pool.execute(
    `UPDATE convitesProfissionais SET usadoEm = NOW()
      WHERE id = ? AND usadoEm IS NULL AND revogadoEm IS NULL`,
    [id],
  ) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

export async function libertarConvite(id: number): Promise<void> {
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "UPDATE convitesProfissionais SET usadoEm = NULL WHERE id = ? AND providerId IS NULL",
    [id],
  );
}

/**
 * FECHA OS CONVITES ABERTOS DE QUEM JÁ TEM CONTA.
 *
 * Há DUAS portas para alguém se tornar profissional, e durante meses só uma
 * delas fechava o convite atrás de si:
 *
 *   · o convite é enviado, a pessoa preenche o formulário, e a inscrição
 *     gasta o convite — `marcarConviteUsado`;
 *   · a CANDIDATURA é aprovada no painel, que cria a conta directamente e
 *     nunca soube que havia um convite.
 *
 * Pela segunda porta, o convite ficava "por usar" para sempre. O resultado
 * era o ecrã a dizer "4 convites à espera de resposta" sobre gente que já
 * estava inscrita e aprovada na lista logo abaixo — com botões de "Reenviar"
 * que mandariam um convite a quem já tem conta.
 *
 * Fecha-se pelo EMAIL, e não pelo id, porque quem aprova a candidatura não
 * tem o convite na mão: tem a pessoa. Devolve quantos fechou, para quem
 * chamar poder dizer o que aconteceu.
 */
export async function consumirConvitesDoEmail(
  email: string,
  providerId: number,
): Promise<number> {
  const limpo = (email ?? "").trim().toLowerCase();
  if (!limpo) return 0;
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) return 0;
  const [res] = (await pool.execute(
    `UPDATE convitesProfissionais
        SET usadoEm = NOW(), providerId = ?
      WHERE LOWER(TRIM(email)) = ? AND usadoEm IS NULL AND revogadoEm IS NULL`,
    [providerId, limpo],
  )) as [{ affectedRows: number }, unknown];
  return Number(res.affectedRows ?? 0);
}

export async function revogarConvite(id: number): Promise<void> {
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "UPDATE convitesProfissionais SET revogadoEm = NOW() WHERE id = ? AND usadoEm IS NULL",
    [id],
  );
}

/**
 * Apaga convites da lista, de vez.
 *
 * ANULAR NÃO É APAGAR, e era só isso que havia. `revogarConvite` marca a data
 * e o convite fica na lista para sempre — bom para quem quer saber o que
 * aconteceu, mau para uma lista que só cresce e onde já ninguém encontra os
 * convites que interessam.
 *
 * APAGAR UM CONVITE USADO NÃO APAGA O PROFISSIONAL. É o convite que guarda o
 * `providerId`, e não o contrário: não há chave estrangeira nenhuma a apontar
 * para cá. Quem já se inscreveu fica onde está, com a conta dele — o que
 * desaparece é a linha que diz por onde entrou.
 *
 * Devolve quantas linhas saíram, que é o que quem carregou no botão quer
 * saber: o resultado do conjunto, não o de cada uma.
 */
export async function apagarConvites(ids: number[]): Promise<number> {
  const limpos = [...new Set(ids)].filter((id) => Number.isInteger(id) && id > 0);
  if (limpos.length === 0) return 0;
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) return 0;
  // Os ids são inteiros verificados um a um acima; os `?` são o que impede o
  // resto.
  const marcas = limpos.map(() => "?").join(", ");
  const [res] = (await pool.execute(
    `DELETE FROM convitesProfissionais WHERE id IN (${marcas})`,
    limpos,
  )) as [{ affectedRows?: number }, unknown];
  return res?.affectedRows ?? 0;
}

/** Um token novo para o mesmo convite — o anterior deixa de servir. */
export async function renovarConvite(
  id: number,
  tokenHash: string,
  expiraEm: Date,
): Promise<void> {
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `UPDATE convitesProfissionais
        SET tokenHash = ?, expiraEm = ?, revogadoEm = NULL
      WHERE id = ? AND usadoEm IS NULL`,
    [tokenHash, expiraEm, id],
  );
}

export async function marcarConviteEnviado(id: number, enviado: boolean): Promise<void> {
  await ensureConvitesTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("UPDATE convitesProfissionais SET emailEnviado = ? WHERE id = ?", [
    enviado ? 1 : 0,
    id,
  ]);
}

/**
 * Avaliar o profissional — pelo cliente, ou pela equipa em nome dele.
 *
 * A condição está no UPDATE: só se avalia um trabalho fechado, confirmado, e
 * ainda não avaliado. Ler antes e decidir em JavaScript deixava a janela onde
 * dois toques no botão gravam duas vezes — e uma segunda avaliação por cima da
 * primeira apagava o que a pessoa tinha escrito.
 *
 * DE ONDE VEM (d6, 31-10-2026): cada avaliação guarda a origem («cliente» ou
 * «equipa»), quem a gravou e, nas da equipa, como é que o cliente a deu. A do
 * CLIENTE substitui uma da equipa (a voz dele vale mais do que a nossa por
 * ele); uma da equipa nunca passa por cima de nada. Ver `origem-da-avaliacao.ts`.
 */
export async function avaliarProfissional(
  negociacaoId: number,
  pedidoId: number,
  estrelas: number,
  comentario: string | null,
  quem: { origem: "cliente" | "equipa" | "whatsapp"; por: string | null; comoDisse?: string | null },
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const porCimaDaEquipa =
    quem.origem === "cliente"
      ? "(avaliadoEm IS NULL OR avaliacaoOrigem IN ('equipa', 'whatsapp') OR (avaliacaoOrigem IS NULL AND ofertaClyon IS NOT NULL))"
      : "avaliadoEm IS NULL";
  const [res] = await pool.execute(
    `UPDATE negociacoes
        SET estrelas = ?, comentario = ?, avaliadoEm = NOW(),
            avaliacaoOrigem = ?, avaliadoPor = ?, avaliacaoComoDisse = ?
      WHERE id = ? AND pedidoId = ? AND estado = 'acordada'
        AND confirmadoEm IS NOT NULL AND ${porCimaDaEquipa}`,
    [
      estrelas,
      comentario,
      quem.origem,
      (quem.por ?? (quem.origem === "cliente" ? "cliente" : "CLYON")).slice(0, 120),
      // d223: a do WhatsApp também diz como veio («Por WhatsApp a 05/12»).
      quem.origem !== "cliente" ? (quem.comoDisse ?? null) : null,
      negociacaoId,
      pedidoId,
    ],
  ) as any[];
  const gravou = Number(res.affectedRows ?? 0) > 0;
  if (gravou) {
    // d197-F1: o diário de eventos do pedido.
    await import("./pedido-eventos")
      .then((m) => m.registarEventoDoPedido(pedidoId, "avaliado", quem.origem === "equipa" ? "equipa" : "cliente"))
      .catch(() => 0);
  }
  /*
   * O CONTACTO DO CLIENTE, NESTE MOMENTO — 04-11-2026 (d10.3). Verificado e
   * diferente do do parceiro? Grava-se agora porque o pedido é arquivado ao fim
   * do prazo. À parte e sem falhar: uma conta que corra mal nunca desfaz a
   * nota — fica NULL, e o perfil lê-a pelo pedido. Ver `avaliacao-que-conta.ts`.
   */
  if (gravou) {
    const { SQL_CONTACTO_NO_MOMENTO } = await import("@/lib/avaliacao-que-conta");
    await pool
      .execute(`UPDATE negociacoes SET avaliacaoContactoVerificado = ${SQL_CONTACTO_NO_MOMENTO} WHERE id = ?`, [
        negociacaoId,
      ])
      .catch((e) => console.error("[avaliarProfissional] o contacto não ficou gravado:", e));
  }
  return gravou;
}

/** As avaliações de um profissional, da mais recente para a mais antiga. */
export async function avaliacoesDoProfissional(providerId: number): Promise<
  Array<{ estrelas: number; comentario: string | null; avaliadoEm: Date }>
> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = await pool.execute(
    `SELECT estrelas, comentario, avaliadoEm
       FROM negociacoes
      WHERE providerId = ? AND avaliadoEm IS NOT NULL
      ORDER BY avaliadoEm DESC
      LIMIT 100`,
    [providerId],
  ) as any[];
  return rows as any[];
}

// ── Testadores do MVP ───────────────────────────────────────────────────────

let testadoresEnsured = false;

/**
 * Quem pode entrar no ambiente de testes.
 *
 * Tabela própria, e não os `colaboradores`: um colaborador entra no backoffice,
 * e um testador não pode. Reaproveitar a tabela era dar as chaves da gestão a
 * quem só devia poder experimentar o fluxo do cliente.
 *
 * A palavra-passe é definida por quem cria a conta, no backoffice, e entregue
 * fora do sistema. Sem convite por email de propósito: durante o MVP os
 * testadores são pessoas conhecidas, e um email a menos é uma superfície a
 * menos.
 */
export async function ensureTestadoresTable(): Promise<void> {
  if (testadoresEnsured) return;
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS testadoresMvp (
      id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      nome         VARCHAR(120) NOT NULL,
      utilizador   VARCHAR(60) NOT NULL,
      passwordHash VARCHAR(255) NOT NULL,
      papel        VARCHAR(20) NOT NULL DEFAULT 'cliente',
      activo       TINYINT(1) NOT NULL DEFAULT 1,
      ultimoAcesso DATETIME NULL DEFAULT NULL,
      criadoPor    VARCHAR(120) NULL,
      createdAt    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY testadores_utilizador (utilizador)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  testadoresEnsured = true;
}

export type TestadorNaBase = {
  id: number;
  nome: string;
  utilizador: string;
  passwordHash: string;
  papel: string;
  activo: number;
  ultimoAcesso: Date | null;
  criadoPor: string | null;
  createdAt: Date;
};

export async function testadorPorUtilizador(
  utilizador: string,
): Promise<TestadorNaBase | undefined> {
  await ensureTestadoresTable();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = await pool.execute(
    "SELECT * FROM testadoresMvp WHERE utilizador = ? LIMIT 1",
    [utilizador],
  ) as any[];
  return (rows as TestadorNaBase[])[0];
}

export async function listarTestadores(): Promise<TestadorNaBase[]> {
  await ensureTestadoresTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = await pool.execute(
    `SELECT id, nome, utilizador, papel, activo, ultimoAcesso, criadoPor, createdAt,
            '' AS passwordHash
       FROM testadoresMvp ORDER BY createdAt DESC LIMIT 100`,
  ) as any[];
  return rows as TestadorNaBase[];
}

export async function criarTestador(dados: {
  nome: string;
  utilizador: string;
  passwordHash: string;
  papel: string;
  criadoPor: string;
}): Promise<number> {
  await ensureTestadoresTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = await pool.execute(
    `INSERT INTO testadoresMvp (nome, utilizador, passwordHash, papel, criadoPor)
     VALUES (?, ?, ?, ?, ?)`,
    [dados.nome, dados.utilizador, dados.passwordHash, dados.papel, dados.criadoPor],
  ) as any[];
  return Number(res.insertId);
}

export async function definirEstadoDoTestador(id: number, activo: boolean): Promise<void> {
  await ensureTestadoresTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("UPDATE testadoresMvp SET activo = ? WHERE id = ?", [activo ? 1 : 0, id]);
}

export async function definirPalavraPasseDoTestador(
  id: number,
  passwordHash: string,
): Promise<void> {
  await ensureTestadoresTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("UPDATE testadoresMvp SET passwordHash = ? WHERE id = ?", [passwordHash, id]);
}

export async function registarAcessoDoTestador(id: number): Promise<void> {
  await ensureTestadoresTable();
  const pool = await getPool();
  if (!pool) return;
  try {
    await pool.execute("UPDATE testadoresMvp SET ultimoAcesso = NOW() WHERE id = ?", [id]);
  } catch {
    /* saber quando alguém entrou é útil, não é crítico */
  }
}

// ── Execução do trabalho e carteira ───────────────────────────────

/**
 * O TRABALHO NO TERRENO: «A CAMINHO» E «CHEGUEI» — app do profissional, 18-10-2026.
 *
 * Só no trabalho dele, fechado e ainda por dar por feito. Devolve `true` só da
 * PRIMEIRA vez: um segundo toque não volta a avisar o cliente. «Cheguei» sem
 * «a caminho» antes marca os dois — ninguém chega sem ter saído.
 */
export async function registarEtapaNoTerreno(
  negociacaoId: number,
  providerId: number,
  etapa: "a_caminho" | "proximo" | "chegou",
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  /*
   * PELA ORDEM — 30-10-2026: «a caminho» → «próximo» → «cheguei». Cada passo só
   * se grava se o anterior já está e o próprio ainda não (a condição é a mesma
   * de `podeMarcar`, em viagem-ate-ao-cliente.ts).
   *
   * SEM ORDEM OBRIGATÓRIA — d2, 03-11-2026: com CHEGADA_CONFIRMADA_OBRIGATORIA
   * desligado, cada passo grava-se se nem ele nem os seguintes estão marcados
   * («Cheguei» sem «Estou próximo»; nunca para trás).
   */
  const sql = !CHEGADA_CONFIRMADA_OBRIGATORIA
    ? etapa === "a_caminho"
      ? `UPDATE negociacoes SET aCaminhoEm = NOW()
          WHERE id = ? AND providerId = ? AND estado = 'acordada'
            AND execucaoEnviadaEm IS NULL AND aCaminhoEm IS NULL
            AND proximoEm IS NULL AND chegouEm IS NULL`
      : etapa === "proximo"
        ? `UPDATE negociacoes SET proximoEm = NOW()
            WHERE id = ? AND providerId = ? AND estado = 'acordada'
              AND execucaoEnviadaEm IS NULL
              AND proximoEm IS NULL AND chegouEm IS NULL`
        : `UPDATE negociacoes SET chegouEm = NOW()
            WHERE id = ? AND providerId = ? AND estado = 'acordada'
              AND execucaoEnviadaEm IS NULL AND chegouEm IS NULL`
    : etapa === "a_caminho"
      ? `UPDATE negociacoes SET aCaminhoEm = NOW()
          WHERE id = ? AND providerId = ? AND estado = 'acordada'
            AND execucaoEnviadaEm IS NULL AND aCaminhoEm IS NULL`
      : etapa === "proximo"
        ? `UPDATE negociacoes SET proximoEm = NOW()
            WHERE id = ? AND providerId = ? AND estado = 'acordada'
              AND execucaoEnviadaEm IS NULL AND aCaminhoEm IS NOT NULL
              AND proximoEm IS NULL AND chegouEm IS NULL`
        : `UPDATE negociacoes SET chegouEm = NOW()
            WHERE id = ? AND providerId = ? AND estado = 'acordada'
              AND execucaoEnviadaEm IS NULL AND aCaminhoEm IS NOT NULL
              AND proximoEm IS NOT NULL AND chegouEm IS NULL`;
  const [res] = (await pool.execute(sql, [negociacaoId, providerId])) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/**
 * O CLIENTE CONFIRMA QUE O PROFISSIONAL CHEGOU — 30-10-2026. Só depois do
 * «Cheguei», uma vez, num trabalho fechado e ainda por dar por feito. O
 * pedidoId é a prova de que é o dono do pedido (quem chama já a fez).
 */
export async function confirmarChegadaPeloCliente(negociacaoId: number, pedidoId: number): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = (await pool.execute(
    `UPDATE negociacoes SET chegadaConfirmadaEm = NOW()
      WHERE id = ? AND pedidoId = ? AND estado = 'acordada'
        AND execucaoEnviadaEm IS NULL AND chegouEm IS NOT NULL
        AND chegadaConfirmadaEm IS NULL`,
    [negociacaoId, pedidoId],
  )) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/**
 * AS CHEGADAS POR CONFIRMAR DE UM NÚMERO — d3, 31-10-2026. Os trabalhos deste
 * telemóvel com o «Cheguei» nas últimas `horas` e a confirmação por dar: é a
 * eles, e só a eles, que o «SIM» do WhatsApp pode responder (ver
 * `chegada-pelo-whatsapp.ts`). Nunca lança: sem base, não há nada a confirmar.
 */
export async function chegadasPorConfirmarDoTelefone(
  telefone: string,
  horas: number,
): Promise<import("./chegada-pelo-whatsapp").ChegadaPorConfirmar[]> {
  try {
    const noves = telefone.replace(/\D/g, "").slice(-9);
    if (noves.length !== 9) return [];
    await ensureNegociacoesTable();
    const pool = await getPool();
    if (!pool) return [];
    const [rows] = (await pool.execute(
      `SELECT n.id AS negociacaoId, n.pedidoId, n.providerId, n.aCaminhoEm, n.proximoEm, n.chegouEm,
              n.chegadaConfirmadaEm, n.ofertaClyon, o.valorFixoClyon
         FROM negociacoes n
         JOIN simulatorOrders o ON o.id = n.pedidoId
        WHERE n.estado = 'acordada' AND n.execucaoEnviadaEm IS NULL
          AND n.chegouEm IS NOT NULL AND n.chegadaConfirmadaEm IS NULL
          AND n.chegouEm >= NOW() - INTERVAL ? HOUR
          AND RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) = ?
        ORDER BY n.chegouEm DESC
        LIMIT 5`,
      [String(Math.max(1, Math.floor(horas))), noves],
    )) as [Array<Record<string, unknown>>, unknown];
    return rows.map((r) => ({
      negociacaoId: Number(r.negociacaoId),
      pedidoId: Number(r.pedidoId),
      providerId: Number(r.providerId),
      aCaminhoEm: (r.aCaminhoEm as Date | null) ?? null,
      proximoEm: (r.proximoEm as Date | null) ?? null,
      chegouEm: (r.chegouEm as Date | null) ?? null,
      chegadaConfirmadaEm: (r.chegadaConfirmadaEm as Date | null) ?? null,
      ofertaClyon: (r.ofertaClyon as string | null) ?? null,
      valorFixoClyon: (r.valorFixoClyon as string | number | null) ?? null,
    }));
  } catch (e) {
    console.error("[chegadasPorConfirmarDoTelefone]", e instanceof Error ? e.message : e);
    return [];
  }
}

/**
 * AS HORAS DO TRABALHO, MARCADAS PELO PROFISSIONAL — 31-10-2026 (v14). Só o
 * do trabalho, num trabalho fechado, ainda por confirmar, e com as horas
 * ainda por confirmar: corrigir depois de um «Não concordo» é marcar outra
 * vez, e isso limpa a contestação (o histórico do pedido guarda-a). Os
 * números vêm já contados de `horas-do-trabalho.ts`; o valor por hora fica
 * gravado ao lado, porque confirmadas as horas o `valorAcordado` passa a ser
 * o total.
 */
export async function gravarHorasDoTrabalho(
  negociacaoId: number,
  providerId: number,
  h: {
    inicioEm: Date;
    fimEm: Date;
    minutos: number;
    horasFaturadas: number;
    valorPorHora: number;
    valorDasHoras: number;
    materiaisUsadosJson: string | null;
    /** d204: os dias (JSON de `DiaReal[]`), ou nulo com um dia só sem pausa. */
    diasJson?: string | null;
  },
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = (await pool.execute(
    `UPDATE negociacoes
        SET horasInicioEm = ?, horasFimEm = ?, horasMinutos = ?, horasFaturadas = ?,
            valorPorHora = ?, valorDasHoras = ?, materiaisUsadosJson = ?, horasDiasJson = ?,
            horasMarcadasEm = NOW(), horasContestadasEm = NULL, horasContestacao = NULL,
            ${FEITO_EM_COM_AS_HORAS}
      WHERE id = ? AND providerId = ? AND estado = 'acordada'
        AND confirmadoEm IS NULL AND horasConfirmadasEm IS NULL`,
    [
      toMySQLDateTime(h.inicioEm),
      toMySQLDateTime(h.fimEm),
      Math.round(h.minutos),
      h.horasFaturadas,
      h.valorPorHora,
      h.valorDasHoras,
      h.materiaisUsadosJson,
      h.diasJson ?? null,
      negociacaoId,
      providerId,
    ],
  )) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/**
 * AS HORAS CONFIRMADAS — pelo cliente (link, conta, app) ou pela CLYON
 * (backoffice). No MESMO update o total marcado passa a ser o valor do
 * trabalho (`valorAcordado`), e é com ele que os pagamentos, a conta em
 * degraus e a carteira passam a contar. O valor por hora fica em
 * `valorPorHora`. O pedidoId é a prova de que é o pedido certo.
 */
export async function confirmarHorasDoTrabalho(
  negociacaoId: number,
  pedidoId: number,
  por: "cliente" | "clyon",
  /**
   * Numa folha da mudança (v18): a taxa efectiva do profissional (o material
   * sem taxa) e a linha do histórico. Sem ela, nada muda nas outras.
   */
  folha?: {
    taxaProfissional: number;
    edicao: unknown;
    /**
     * A FOLHA VISTA (11-11-2026): o texto da folha com que a taxa foi contada
     * e que o cliente tem no ecrã. Só confirma se a gravada ainda for esta —
     * no mesmo comando; uma correcção do parceiro a meio devolve false.
     */
    folhaJson?: string | null;
  } | null,
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = (await pool.execute(
    folha
      ? `UPDATE negociacoes
        SET horasConfirmadasEm = NOW(), horasConfirmadasPor = ?,
            valorPorHora = COALESCE(valorPorHora, valorAcordado),
            valorAcordado = valorDasHoras,
            taxaProfissional = ?,
            ${HISTORICO_DA_FOLHA_MAIS}
      WHERE id = ? AND pedidoId = ? AND estado = 'acordada'
        AND confirmadoEm IS NULL AND horasMarcadasEm IS NOT NULL
        AND horasConfirmadasEm IS NULL AND valorDasHoras IS NOT NULL
        AND folhaJson IS NOT NULL${folha.folhaJson != null ? " AND folhaJson = ?" : ""}`
      : `UPDATE negociacoes
        SET horasConfirmadasEm = NOW(), horasConfirmadasPor = ?,
            valorPorHora = COALESCE(valorPorHora, valorAcordado),
            valorAcordado = valorDasHoras
      WHERE id = ? AND pedidoId = ? AND estado = 'acordada'
        AND confirmadoEm IS NULL AND horasMarcadasEm IS NOT NULL
        AND horasConfirmadasEm IS NULL AND valorDasHoras IS NOT NULL`,
    folha
      ? [por, folha.taxaProfissional, JSON.stringify(folha.edicao), negociacaoId, pedidoId, ...(folha.folhaJson != null ? [folha.folhaJson] : [])]
      : [por, negociacaoId, pedidoId],
  )) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/**
 * O CLIENTE NÃO CONCORDA COM AS HORAS — o motivo fica, e o trabalho aparece
 * na Mesa até alguém as corrigir (o profissional, ao marcar outra vez) ou as
 * confirmar (a CLYON).
 */
export async function contestarHorasDoTrabalho(
  negociacaoId: number,
  pedidoId: number,
  motivo: string,
  /** Numa folha da mudança (v18): a linha do histórico. */
  edicaoDaFolha?: unknown,
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  if (edicaoDaFolha) {
    const [r] = (await pool.execute(
      `UPDATE negociacoes
          SET horasContestadasEm = NOW(), horasContestacao = ?,
              ${HISTORICO_DA_FOLHA_MAIS}
        WHERE id = ? AND pedidoId = ? AND estado = 'acordada'
          AND confirmadoEm IS NULL AND horasMarcadasEm IS NOT NULL
          AND horasConfirmadasEm IS NULL`,
      [motivo.slice(0, 300), JSON.stringify(edicaoDaFolha), negociacaoId, pedidoId],
    )) as any[];
    return Number(r.affectedRows ?? 0) > 0;
  }
  const [res] = (await pool.execute(
    `UPDATE negociacoes
        SET horasContestadasEm = NOW(), horasContestacao = ?
      WHERE id = ? AND pedidoId = ? AND estado = 'acordada'
        AND confirmadoEm IS NULL AND horasMarcadasEm IS NOT NULL
        AND horasConfirmadasEm IS NULL`,
    [motivo.slice(0, 300), negociacaoId, pedidoId],
  )) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/* ──────────────────────────────────────────────────────────────────────────
 * A FOLHA DA MUDANÇA — v18 (11-11-2026). As regras e a conta estão em
 * folha-da-mudanca.ts (puro); aqui só se lê e se escreve.
 * ────────────────────────────────────────────────────────────────────────── */

/** Acrescenta uma linha (JSON, no parâmetro) ao histórico da folha, no mesmo UPDATE. */
const HISTORICO_DA_FOLHA_MAIS =
  "folhaHistoricoJson = JSON_ARRAY_APPEND(COALESCE(IF(JSON_VALID(folhaHistoricoJson), folhaHistoricoJson, NULL), JSON_ARRAY()), '$', CAST(? AS JSON))";

export type FolhaDaNegociacaoNaBase = {
  id: number;
  pedidoId: number;
  providerId: number;
  estado: string;
  tarifaCongeladaJson: string | null;
  pessoasEscolhidas: number | null;
  taxaCliente: string | number | null;
  folhaJson: string | null;
  folhaHistoricoJson: string | null;
  folhaNaMesaEm: Date | string | null;
  /** O «Não concordo» do cliente à folha que está gravada (null sem ele). */
  horasContestadasEm?: Date | string | null;
  /** O rascunho que o parceiro foi guardando (v19); null sem ele. */
  folhaRascunhoJson?: string | null;
  /** Os km do percurso que o cliente viu (`escolhaDosParceirosJson`). */
  kmPercurso: string | null;
};

/** A tarifa congelada, a equipa, a folha e os km do percurso de uma negociação. Null se não existir. */
export async function folhaDaNegociacao(negociacaoId: number): Promise<FolhaDaNegociacaoNaBase | null> {
  await ensureNegociacoesTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT n.id, n.pedidoId, n.providerId, n.estado, n.tarifaCongeladaJson, n.pessoasEscolhidas, n.taxaCliente,
            n.folhaJson, n.folhaHistoricoJson, n.folhaNaMesaEm, n.horasContestadasEm, n.folhaRascunhoJson,
            CASE WHEN JSON_VALID(o.escolhaDosParceirosJson)
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.escolhaDosParceirosJson, '$.kmPercurso')) END AS kmPercurso
       FROM negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.id = ? LIMIT 1`,
    [negociacaoId],
  )) as [FolhaDaNegociacaoNaBase[], unknown];
  return linhas[0] ?? null;
}

/**
 * GRAVA A FOLHA — as horas (nas colunas de sempre, para o fim e o dinheiro as
 * lerem como lêem as outras), a folha, e uma linha no histórico, num UPDATE
 * só. Enviar outra vez limpa o «Não concordo», os lembretes e a Mesa: é uma
 * folha nova à espera do cliente.
 */
export async function gravarFolhaDoTrabalho(
  negociacaoId: number,
  providerId: number,
  h: {
    inicioEm: Date;
    fimEm: Date;
    minutos: number;
    horasFaturadas: number;
    valorPorHora: number;
    valorDasHoras: number;
    folhaJson: string;
    edicao: unknown;
  },
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = (await pool.execute(
    `UPDATE negociacoes
        SET horasInicioEm = ?, horasFimEm = ?, horasMinutos = ?, horasFaturadas = ?,
            valorPorHora = ?, valorDasHoras = ?, materiaisUsadosJson = NULL,
            horasMarcadasEm = NOW(), horasContestadasEm = NULL, horasContestacao = NULL, horasDiasJson = NULL,
            ${FEITO_EM_COM_AS_HORAS},
            folhaJson = ?, folhaLembrete2hEm = NULL, folhaLembrete24hEm = NULL, folhaNaMesaEm = NULL, folhaRascunhoJson = NULL,
            ${HISTORICO_DA_FOLHA_MAIS}
      WHERE id = ? AND providerId = ? AND estado = 'acordada'
        AND confirmadoEm IS NULL AND horasConfirmadasEm IS NULL
        AND tarifaCongeladaJson IS NOT NULL`,
    [
      toMySQLDateTime(h.inicioEm),
      toMySQLDateTime(h.fimEm),
      Math.round(h.minutos),
      h.horasFaturadas,
      h.valorPorHora,
      h.valorDasHoras,
      h.folhaJson,
      JSON.stringify(h.edicao),
      negociacaoId,
      providerId,
    ],
  )) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/**
 * GUARDA O RASCUNHO DA FOLHA (v19) — só a coluna do rascunho, na negociação
 * DELE, num trabalho fechado com tarifa congelada e ainda sem a folha
 * confirmada. Não toca nas horas, na folha enviada, nos lembretes nem no
 * histórico: o cliente não fica a saber de nada.
 */
export async function gravarRascunhoDaFolha(negociacaoId: number, providerId: number, rascunhoJson: string): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = (await pool.execute(
    `UPDATE negociacoes
        SET folhaRascunhoJson = ?
      WHERE id = ? AND providerId = ? AND estado = 'acordada'
        AND confirmadoEm IS NULL AND horasConfirmadasEm IS NULL
        AND tarifaCongeladaJson IS NOT NULL`,
    [rascunhoJson, negociacaoId, providerId],
  )) as any[];
  // O MySQL conta linhas MUDADAS: o mesmo rascunho gravado duas vezes dá 0 — conta-se as que casaram.
  return Number(res.affectedRows ?? 0) > 0 || /Rows matched: [1-9]/.test(String(res.info ?? ""));
}

export type FolhaPorResponder = {
  id: number;
  pedidoId: number;
  providerId: number;
  folhaJson: string;
  horasMarcadasEm: Date | string | null;
  folhaLembrete2hEm: Date | string | null;
  folhaLembrete24hEm: Date | string | null;
};

/** As folhas enviadas à espera do cliente (sem resposta e ainda fora da Mesa) — para a rotina dos lembretes. */
export async function folhasPorResponder(): Promise<FolhaPorResponder[]> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return [];
  const [linhas] = (await pool.execute(
    `SELECT id, pedidoId, providerId, folhaJson, horasMarcadasEm, folhaLembrete2hEm, folhaLembrete24hEm
       FROM negociacoes
      WHERE folhaJson IS NOT NULL AND estado = 'acordada' AND confirmadoEm IS NULL
        AND horasMarcadasEm IS NOT NULL AND horasConfirmadasEm IS NULL
        AND horasContestadasEm IS NULL AND folhaNaMesaEm IS NULL
      ORDER BY horasMarcadasEm ASC
      LIMIT 200`,
  )) as [FolhaPorResponder[], unknown];
  return linhas;
}

/**
 * Marca o passo da rotina (lembrete das 2 h, das 24 h, ou a Mesa) — só se a
 * folha ainda estiver à espera e o passo por dar: duas passagens ao mesmo
 * tempo não mandam o lembrete duas vezes (quem chega em segundo recebe false).
 */
export async function marcarPassoDaFolha(
  negociacaoId: number,
  passo: "lembrete_2h" | "lembrete_24h" | "mesa",
  edicao: unknown,
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const coluna = passo === "lembrete_2h" ? "folhaLembrete2hEm" : passo === "lembrete_24h" ? "folhaLembrete24hEm" : "folhaNaMesaEm";
  // O lembrete das 24 h dá também o das 2 h por dado (uma passagem atrasada não manda os dois).
  const tambem = passo === "lembrete_24h" ? ", folhaLembrete2hEm = COALESCE(folhaLembrete2hEm, NOW())" : "";
  const [res] = (await pool.execute(
    `UPDATE negociacoes
        SET ${coluna} = NOW()${tambem}, ${HISTORICO_DA_FOLHA_MAIS}
      WHERE id = ? AND ${coluna} IS NULL AND folhaJson IS NOT NULL AND estado = 'acordada'
        AND confirmadoEm IS NULL AND horasMarcadasEm IS NOT NULL AND horasConfirmadasEm IS NULL
        AND horasContestadasEm IS NULL AND folhaNaMesaEm IS NULL`,
    [JSON.stringify(edicao), negociacaoId],
  )) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

export type PercursoDoMapaNaBase = {
  negociacaoId: number;
  pedidoId: number;
  providerId: number;
  estado: string;
  /** A fase do trabalho e o arquivo do parceiro: acabado, o mapa volta às localidades. */
  execucaoEnviadaEm: Date | string | null;
  confirmadoEm: Date | string | null;
  pagoEm: Date | string | null;
  arquivadoProfissionalEm: Date | string | null;
  rawOrderJson: string | null;
  percursoJson: string | null;
};

/** O que o mapa do percurso precisa de uma negociação DELE (a rota confere o providerId). */
export async function percursoDaNegociacao(negociacaoId: number, providerId: number): Promise<PercursoDoMapaNaBase | null> {
  await ensureNegociacoesTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT n.id AS negociacaoId, n.pedidoId, n.providerId, n.estado,
            n.execucaoEnviadaEm, n.confirmadoEm, n.pagoEm, n.arquivadoProfissionalEm,
            o.rawOrderJson, o.percursoJson
       FROM negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.id = ? AND n.providerId = ? AND n.tarifaCongeladaJson IS NOT NULL
      LIMIT 1`,
    [negociacaoId, providerId],
  )) as [PercursoDoMapaNaBase[], unknown];
  return linhas[0] ?? null;
}

/**
 * A tarifa congelada de UMA negociação dele (11-11-2026) — para a guarda da
 * proposta. Sem base, rebenta: quem chama recusa a proposta em vez de a deixar
 * passar sem conferir. Null quando a negociação não tem tarifa congelada.
 */
export async function tarifaCongeladaDaNegociacao(
  negociacaoId: number,
  providerId: number,
): Promise<{ tarifaCongeladaJson: string | null; pessoasEscolhidas: number | null } | null> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    "SELECT tarifaCongeladaJson, pessoasEscolhidas FROM negociacoes WHERE id = ? AND providerId = ? LIMIT 1",
    [negociacaoId, providerId],
  )) as [Array<{ tarifaCongeladaJson: string | null; pessoasEscolhidas: number | null }>, unknown];
  const l = linhas[0];
  if (!l || l.tarifaCongeladaJson == null) return null;
  return { tarifaCongeladaJson: String(l.tarifaCongeladaJson), pessoasEscolhidas: l.pessoasEscolhidas != null ? Number(l.pessoasEscolhidas) : null };
}

/**
 * O prazo do escolhido e a marca do aviso ao cliente, para a resposta dele
 * dizer se chegou depois do prazo (d6). Null se não for uma mudança escolhida
 * ou se a leitura falhar — a resposta segue na mesma.
 */
export async function prazoDoEscolhido(
  negociacaoId: number,
  providerId: number,
): Promise<{ prazoRespostaEm: Date | string | null; marcaSemResposta: string | null } | null> {
  try {
    await ensureNegociacoesTable();
    await ensureSimulatorOrdersTable();
    const pool = await getPool();
    if (!pool) return null;
    const [linhas] = (await pool.execute(
      `SELECT n.prazoRespostaEm,
              CASE WHEN JSON_VALID(o.escolhaDosParceirosJson)
                   THEN CAST(JSON_EXTRACT(o.escolhaDosParceirosJson, '$.semResposta') AS CHAR) END AS marca
         FROM negociacoes n
         JOIN simulatorOrders o ON o.id = n.pedidoId
        WHERE n.id = ? AND n.providerId = ? AND n.tarifaCongeladaJson IS NOT NULL
        LIMIT 1`,
      [negociacaoId, providerId],
    )) as [Array<{ prazoRespostaEm: Date | string | null; marca: string | null }>, unknown];
    const l = linhas[0];
    return l ? { prazoRespostaEm: l.prazoRespostaEm ?? null, marcaSemResposta: l.marca ?? null } : null;
  } catch (e) {
    console.error("[escolhidos sem resposta] o prazo do escolhido não se leu:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Guarda o percurso no pedido — uma vez: não escreve por cima de um que já lá esteja. */
export async function guardarPercursoDoPedido(pedidoId: number, percursoJson: string): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("UPDATE simulatorOrders SET percursoJson = ? WHERE id = ? AND percursoJson IS NULL", [percursoJson, pedidoId]);
}

/**
 * OS MATERIAIS DA PROPOSTA — incluídos, ou à parte com o preço de cada um
 * (31-10-2026). Gravam-se com a proposta do profissional; a última manda.
 */
export async function gravarMateriaisDaProposta(
  negociacaoId: number,
  providerId: number,
  materiaisJson: string,
): Promise<void> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `UPDATE negociacoes SET materiaisJson = ?, updatedAt = updatedAt
      WHERE id = ? AND providerId = ? AND confirmadoEm IS NULL AND horasMarcadasEm IS NULL`,
    [materiaisJson, negociacaoId, providerId],
  );
}

/** Uma negociação com o que o terreno e o ajuste precisam: o profissional e o cliente. */
export type NegociacaoNoTerreno = {
  id: number;
  pedidoId: number;
  providerId: number;
  estado: string;
  valorAcordado: string | number | null;
  ajustesJson: string | null;
  execucaoEnviadaEm: Date | null;
  confirmadoEm: Date | null;
  pagoEm: Date | null;
  aCaminhoEm?: Date | null;
  proximoEm?: Date | null;
  chegouEm?: Date | null;
  chegadaConfirmadaEm?: Date | null;
  /** As horas (v14, 31-10-2026). */
  valorPorHora?: string | number | null;
  horasInicioEm?: Date | null;
  horasFimEm?: Date | null;
  horasMinutos?: number | null;
  horasFaturadas?: string | number | null;
  valorDasHoras?: string | number | null;
  horasMarcadasEm?: Date | null;
  horasConfirmadasEm?: Date | null;
  horasConfirmadasPor?: string | null;
  horasContestadasEm?: Date | null;
  horasContestacao?: string | null;
  horasDiasJson?: string | null;
  materiaisJson?: string | null;
  materiaisUsadosJson?: string | null;
  semFactura?: number | null;
  formaDePagamento: string | null;
  taxaCliente: string | number | null;
  taxaProfissional: string | number | null;
  createdAt: Date | null;
  ofertaClyon: string | null;
  profissionalNome: string;
  profissionalEmail: string | null;
  profissionalTelefone: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  serviceType: string | null;
  baseDoPreco: string | null;
  valorFixoClyon: string | number | null;
};

export async function negociacaoNoTerreno(negociacaoId: number): Promise<NegociacaoNoTerreno | null> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT n.id, n.pedidoId, n.providerId, n.estado, n.valorAcordado, n.ajustesJson,
            n.execucaoEnviadaEm, n.confirmadoEm, n.pagoEm, n.formaDePagamento,
            n.aCaminhoEm, n.proximoEm, n.chegouEm, n.chegadaConfirmadaEm,
            n.valorPorHora, n.horasInicioEm, n.horasFimEm, n.horasMinutos, n.horasFaturadas, n.valorDasHoras,
            n.horasMarcadasEm, n.horasConfirmadasEm, n.horasConfirmadasPor, n.horasContestadasEm, n.horasContestacao, n.horasDiasJson,
            n.materiaisJson, n.materiaisUsadosJson, n.semFactura,
            n.taxaCliente, n.taxaProfissional, n.contratadaEm, n.atribuidaEm, n.createdAt, n.ofertaClyon,
            p.name AS profissionalNome, p.email AS profissionalEmail, p.phone AS profissionalTelefone,
            o.contactName, o.contactEmail, o.contactPhone, o.serviceType, o.baseDoPreco, o.valorFixoClyon
       FROM negociacoes n
       JOIN providers p ON p.id = n.providerId
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.id = ? LIMIT 1`,
    [negociacaoId],
  )) as [NegociacaoNoTerreno[], unknown];
  return linhas[0] ?? null;
}

/**
 * GRAVA OS AJUSTES (e o valor novo, quando há) — só se ninguém mexeu entretanto.
 *
 * `antes` é o `ajustesJson` que a rota leu: se outra resposta chegou primeiro
 * (o cliente e a CLYON ao mesmo tempo, dois toques), a condição falha e nada
 * se grava — devolve `false` e a rota diz para recarregar. O valor só muda
 * quando se passa `valorAcordado` (aprovação, ou uma descida).
 */
export async function gravarAjustes(
  negociacaoId: number,
  dados: { antes: string | null; depois: string; valorAcordado: number | null; providerId?: number },
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = (await pool.execute(
    `UPDATE negociacoes
        SET ajustesJson = ?, valorAcordado = COALESCE(?, valorAcordado)
      WHERE id = ? AND estado = 'acordada' AND execucaoEnviadaEm IS NULL
        AND (ajustesJson <=> ?)
        ${dados.providerId != null ? "AND providerId = ?" : ""}`,
    [
      dados.depois,
      dados.valorAcordado,
      negociacaoId,
      dados.antes,
      ...(dados.providerId != null ? [dados.providerId] : []),
    ],
  )) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/**
 * O profissional diz que está feito, e prova-o.
 *
 * A condição está no UPDATE e não em código antes dele. Ler o estado, decidir
 * em JavaScript e só depois gravar deixa uma janela entre a leitura e a escrita
 * — e é nessa janela que dois toques no mesmo botão gravam duas vezes. Aqui, a
 * segunda tentativa não encontra linha nenhuma para actualizar.
 *
 * O providerId vem da sessão. Sem ele na cláusula, um id no corpo do pedido
 * dava para marcar como feito o trabalho de outra pessoa.
 */
export async function registarExecucao(
  negociacaoId: number,
  providerId: number,
  provaJson: string,
): Promise<boolean> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = await pool.execute(
    `UPDATE negociacoes
        SET execucaoEnviadaEm = NOW(), provaJson = ?, ${FEITO_EM_AO_DAR_POR_FEITO}
      WHERE id = ? AND providerId = ? AND estado = 'acordada'
        AND execucaoEnviadaEm IS NULL`,
    [provaJson, negociacaoId, providerId],
  ) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/**
 * O cliente confirma que está feito, e o valor deixa de estar preso.
 *
 * O pedidoId é a prova de que quem confirma é o dono do pedido: quem chega aqui
 * veio pelo token do pedido, e o token não abre outro.
 */
export async function confirmarExecucao(
  negociacaoId: number,
  pedidoId: number,
  /*
   * O que ficou dito sobre o pagamento — só a CLYON a traz, quando confirma
   * em nome do cliente. Vai no MESMO update que a confirmação: gravada à
   * parte, uma falha entre os dois deixava um trabalho confirmado sem a
   * resposta que se deu para o confirmar.
   */
  /*
   * `motivoSemFactura` (25-10-2026, d19): declarado «sem factura», o motivo
   * escrito vai no mesmo update; com factura fica nulo.
   */
  declaracao?: { paraQue: string; como: string; por: string; motivoSemFactura?: string | null },
  /*
   * QUEM CONFIRMA — 28-10-2026 (d4): o cliente (link, conta, app) ou a CLYON
   * (Mesa, Trabalhos CLYON). Vai no mesmo update. O prazo grava-se em
   * `libertarTrabalhosPorPrazo`.
   */
  por: "cliente" | "clyon" | null = null,
): Promise<boolean> {
  await ensureNegociacoesTable();
  // `concluidoEm` (08-10-2026): sem a coluna, o pedido não fechava e a
  // negociação ficava confirmada — e a guarda do UPDATE não deixava repetir.
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = (declaracao
    ? await pool.execute(
        `UPDATE negociacoes
            SET confirmadoEm = NOW(),
                pagamentoParaQue = ?, pagamentoComo = ?,
                pagamentoDeclaradoEm = NOW(), pagamentoDeclaradoPor = ?,
                motivoSemFactura = ?, confirmadoPor = ?, ${FEITO_EM_AO_CONFIRMAR}
          WHERE id = ? AND pedidoId = ? AND estado = 'acordada'
            AND execucaoEnviadaEm IS NOT NULL AND confirmadoEm IS NULL
            AND (horasMarcadasEm IS NULL OR horasConfirmadasEm IS NOT NULL)`,
        [
          declaracao.paraQue,
          declaracao.como,
          declaracao.por.slice(0, 120),
          declaracao.paraQue === "sem_factura" ? (declaracao.motivoSemFactura ?? null) : null,
          por,
          negociacaoId,
          pedidoId,
        ],
      )
    : await pool.execute(
        `UPDATE negociacoes
            SET confirmadoEm = NOW(), confirmadoPor = ?, ${FEITO_EM_AO_CONFIRMAR}
          WHERE id = ? AND pedidoId = ? AND estado = 'acordada'
            AND execucaoEnviadaEm IS NOT NULL AND confirmadoEm IS NULL
            AND (horasMarcadasEm IS NULL OR horasConfirmadasEm IS NOT NULL)`,
        [por, negociacaoId, pedidoId],
      )) as any[];
  const gravou = Number(res.affectedRows ?? 0) > 0;

  /*
   * O pedido segue o trabalho: confirmado o trabalho, o pedido esta REALIZADO.
   *
   * Sem isto, um pedido cujo trabalho ja foi confirmado e pago continuava na
   * lista dos activos do backoffice, ao lado dos que ainda precisam de
   * alguem — e a lista dos activos e a lista do que ha para FAZER.
   *
   * So depois de a negociacao gravar (se nao gravou, nao ha o que fechar), e
   * sem tocar em cancelados nem arquivados: quem arquivou decidiu onde o
   * pedido vive, e uma confirmacao tardia nao desfaz essa arrumacao.
   */
  if (gravou) {
    await pool.execute(
      `UPDATE simulatorOrders SET concluidoEm = IF(status = 'concluido', concluidoEm, NOW()), status = 'concluido', updatedAt = NOW()
        WHERE id = ? AND status NOT IN ('cancelado', 'arquivado')`,
      [pedidoId],
    );
  }
  return gravou;
}

/**
 * Grava a libertação por prazo dos trabalhos a que o cliente nunca voltou.
 *
 * A carteira já os conta como libertados a partir da data — ver carteira.ts —
 * mas convém que a base concorde com o ecrã: quem for ler a tabela daqui a um
 * ano não tem de saber a regra de cor.
 */
export async function libertarTrabalhosPorPrazo(
  dias: number,
): Promise<Array<{ negociacaoId: number; pedidoId: number }>> {
  await ensureNegociacoesTable();
  // `concluidoEm` (08-10-2026) — a mesma razão do confirmarExecucao.
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];

  /*
   * Primeiro QUAIS, depois o UPDATE — e não um UPDATE cego com affectedRows.
   *
   * A libertação por prazo é dinheiro a ficar disponível, e o profissional
   * tem de ser avisado de cada um. Um contador não diz a quem: devolvem-se as
   * linhas, e o UPDATE vai por id para que o que se avisa seja EXACTAMENTE o
   * que se libertou — entre o SELECT e um UPDATE por condição podia entrar
   * mais um trabalho, avisado nunca.
   *
   * DESDE 30-10-2026 (dono) TODOS, com ou sem fotografias: o prazo conta a partir
   * do «Está feito». Antes (26-10, d22) só os que tinham fotografias.
   */
  const [linhas] = (await pool.execute(
    `SELECT id, pedidoId FROM negociacoes
      WHERE estado = 'acordada' AND confirmadoEm IS NULL
        AND execucaoEnviadaEm IS NOT NULL
        AND execucaoEnviadaEm <= DATE_SUB(NOW(), INTERVAL ? DAY)
        -- As horas de um trabalho por hora confirmam-se antes (31-10-2026).
        AND (horasMarcadasEm IS NULL OR horasConfirmadasEm IS NOT NULL)
        `,
    [dias],
  )) as any[];
  const alvos = (linhas as Array<{ id: number; pedidoId: number }>).map((l) => ({
    negociacaoId: Number(l.id),
    pedidoId: Number(l.pedidoId),
  }));
  if (alvos.length === 0) return [];

  // Quem confirmou: o prazo (28-10-2026, d4) — ver `tituloDoConfirmado`.
  await pool.execute(
    `UPDATE negociacoes SET confirmadoEm = NOW(), confirmadoPor = 'prazo', ${FEITO_EM_AO_CONFIRMAR}
      WHERE id IN (${alvos.map(() => "?").join(",")}) AND confirmadoEm IS NULL`,
    alvos.map((a) => a.negociacaoId),
  );
  // Os pedidos seguem os trabalhos — mesma regra do confirmarExecucao.
  await pool.execute(
    `UPDATE simulatorOrders SET concluidoEm = IF(status = 'concluido', concluidoEm, NOW()), status = 'concluido', updatedAt = NOW()
      WHERE id IN (${alvos.map(() => "?").join(",")})
        AND status NOT IN ('cancelado', 'arquivado')`,
    alvos.map((a) => a.pedidoId),
  );
  return alvos;
}

let levantamentosEnsured = false;

/**
 * Os pedidos de transferência do saldo.
 *
 * Uma linha por pedido, e o estado nunca se apaga: um pedido recusado tem de
 * continuar a ver-se, com o motivo, senão o profissional só sabe que o dinheiro
 * voltou e não porquê.
 *
 * O IBAN fica copiado na linha. Guardar só o do perfil parecia mais limpo até
 * ao dia em que alguém o muda entre o pedido e a transferência — e depois não
 * há forma de saber para onde o dinheiro foi realmente enviado.
 */
export async function ensureLevantamentosTable(): Promise<void> {
  if (levantamentosEnsured) return;
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS levantamentos (
      id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      providerId    INT UNSIGNED NOT NULL,
      valor         DECIMAL(10,2) NOT NULL,
      iban          VARCHAR(34) NOT NULL,
      titular       VARCHAR(120) NULL,
      estado        VARCHAR(20) NOT NULL DEFAULT 'pedido',
      nota          VARCHAR(255) NULL,
      processadoPor VARCHAR(120) NULL,
      processadoEm  DATETIME NULL DEFAULT NULL,
      createdAt     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY levantamentos_provider (providerId),
      KEY levantamentos_estado (estado)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  levantamentosEnsured = true;
}

export type LevantamentoNaBase = {
  id: number;
  providerId: number;
  valor: string;
  iban: string;
  titular: string | null;
  estado: string;
  nota: string | null;
  processadoPor: string | null;
  processadoEm: Date | null;
  createdAt: Date;
};

/* ──────────────────────────────────────────────────────────────────────────
 * O LIVRO DE MOVIMENTOS DA CARTEIRA — Fase 1 do plano dos pagamentos.
 *
 * Ver `src/lib/livro-da-carteira.ts` para o porquê e as regras. Aqui está só a
 * parte que fala com o MySQL.
 *
 * NADA NESTA TABELA SE REESCREVE. Uma linha é um facto que aconteceu; corrigir
 * um engano é lançar um movimento novo. É a única forma de o saldo se
 * conseguir explicar daqui a um ano — e de se poder comparar com o extracto do
 * euPago, que também não reescreve o passado.
 * ────────────────────────────────────────────────────────────────────────── */
let movimentosReady = false;
export async function ensureMovimentosTable() {
  if (movimentosReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS movimentosDaCarteira (
      id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      providerId     INT UNSIGNED NOT NULL,
      tipo           VARCHAR(30) NOT NULL,
      valor          DECIMAL(10,2) NOT NULL,
      disponivelEm   DATETIME NULL DEFAULT NULL,
      chave          VARCHAR(120) NOT NULL,
      negociacaoId   INT UNSIGNED NULL,
      pedidoId       INT NULL,
      levantamentoId INT UNSIGNED NULL,
      referencia     VARCHAR(80) NULL,
      nota           VARCHAR(255) NULL,
      criadoEm       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_movimento (chave),
      KEY idx_provider (providerId, disponivelEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  movimentosReady = true;
}

/**
 * Lança movimentos. Lançar o mesmo duas vezes não faz nada na segunda.
 *
 * A idempotência é a `UNIQUE KEY` em `chave`, e não um `if` antes do INSERT: o
 * `if` tem uma janela entre a verificação e a escrita, e dois webhooks do
 * euPago a chegar ao mesmo tempo cabem lá dentro. O índice não tem janela.
 *
 * `INSERT IGNORE` e não `ON DUPLICATE KEY UPDATE`: o que já foi lançado não se
 * actualiza — é um facto passado. Se o valor estivesse errado, a correcção é
 * outro movimento.
 *
 * Devolve quantos entraram mesmo, que é o que permite dizer «já estava tudo
 * lançado» em vez de «lancei 300 outra vez».
 */
export async function lancarMovimentos(
  movimentos: Array<{
    providerId: number;
    tipo: string;
    valor: number;
    disponivelEm: Date | null;
    chave: string;
    negociacaoId?: number | null;
    pedidoId?: number | null;
    levantamentoId?: number | null;
    referencia?: string | null;
    nota?: string | null;
  }>,
): Promise<number> {
  if (movimentos.length === 0) return 0;
  await ensureMovimentosTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  let entraram = 0;
  for (const m of movimentos) {
    const [r] = (await pool.execute(
      `INSERT IGNORE INTO movimentosDaCarteira
         (providerId, tipo, valor, disponivelEm, chave,
          negociacaoId, pedidoId, levantamentoId, referencia, nota)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        m.providerId,
        m.tipo,
        m.valor,
        m.disponivelEm ? toMySQLDateTime(m.disponivelEm) : null,
        m.chave.slice(0, 120),
        m.negociacaoId ?? null,
        m.pedidoId ?? null,
        m.levantamentoId ?? null,
        m.referencia ?? null,
        m.nota ? m.nota.slice(0, 255) : null,
      ],
    )) as any[];
    entraram += Number((r as { affectedRows?: number })?.affectedRows ?? 0);
  }
  return entraram;
}

export type MovimentoNaBase = {
  id: number;
  providerId: number;
  tipo: string;
  valor: string;
  disponivelEm: Date | null;
  chave: string;
  negociacaoId: number | null;
  pedidoId: number | null;
  levantamentoId: number | null;
  referencia: string | null;
  nota: string | null;
  criadoEm: Date;
};

export async function movimentosDoProfissional(
  providerId: number,
): Promise<MovimentoNaBase[]> {
  await ensureMovimentosTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    "SELECT * FROM movimentosDaCarteira WHERE providerId = ? ORDER BY id ASC",
    [providerId],
  )) as any[];
  return rows as MovimentoNaBase[];
}

/**
 * OS TRABALHOS E OS LEVANTAMENTOS DE TODOS, EM DUAS CONSULTAS.
 *
 * Duas, e não duas por profissional: com quarenta profissionais eram oitenta
 * idas ao MySQL, cada uma a pagar a latência do Vercel até ao Railway, para uma
 * conferência que se quer poder correr sempre que apetecer.
 */
async function tudoOQueOLivroPrecisa(): Promise<
  Map<
    number,
    {
      trabalhos: Array<Record<string, unknown>>;
      levantamentos: Array<{ id: number; valor: number; estado: string; criadoEm: Date }>;
    }
  >
> {
  await ensureNegociacoesTable();
  await ensureLevantamentosTable();
  const pool = await getPool();
  if (!pool) return new Map();

  const [nLinhas] = (await pool.execute(
    `SELECT id, providerId, pedidoId, estado, valorAcordado,
            taxaCliente, taxaProfissional, contratadaEm, atribuidaEm, formaDePagamento,
            execucaoEnviadaEm, provaJson, confirmadoEm, pagoEm, createdAt
       FROM negociacoes`,
  )) as any[];
  /*
   * QUEM JÁ PAGOU — e vem de uma consulta à parte, não de um JOIN.
   *
   * A tabela `pagamentos` nasce à primeira utilização (`garantirTabelas` em
   * `pagamentos-na-base.ts`). Um JOIN contra ela partia esta função em qualquer
   * base onde ainda não existisse — o que inclui a de hoje e qualquer cópia de
   * segurança restaurada.
   */
  // A mesma pergunta da carteira do painel, pelos mesmos trabalhos: os que
  // `verificaOPagamento` verifica (01-10-2026, «só para trabalhos novos»).
  // Com o detalhe (01-10-2026): a dívida abatida no saldo é um movimento do
  // livro, e só se sabe pelo método do pagamento. Ver `camposDoPagamento`.
  const { pagamentosAVerificarComDetalhe, camposDoPagamento } = await import(
    "@/lib/carteira-do-profissional"
  );
  const pagos = await pagamentosAVerificarComDetalhe(
    nLinhas as Array<{ id: number; createdAt: Date | null; formaDePagamento: string | null }>,
  );
  const [lLinhas] = (await pool.execute(
    "SELECT id, providerId, valor, estado, createdAt FROM levantamentos",
  )) as any[];

  const porProvider = new Map<
    number,
    {
      trabalhos: Array<Record<string, unknown>>;
      levantamentos: Array<{ id: number; valor: number; estado: string; criadoEm: Date }>;
    }
  >();
  const doProvider = (id: number) => {
    if (!porProvider.has(id)) porProvider.set(id, { trabalhos: [], levantamentos: [] });
    return porProvider.get(id)!;
  };

  for (const n of nLinhas as Array<Record<string, any>>) {
    doProvider(Number(n.providerId)).trabalhos.push({
      negociacaoId: Number(n.id),
      pedidoId: n.pedidoId != null ? Number(n.pedidoId) : null,
      estado: n.estado,
      valorAcordado: n.valorAcordado != null ? Number(n.valorAcordado) : null,
      taxaCliente: n.taxaCliente,
      taxaProfissional: n.taxaProfissional,
      // Em dinheiro o valor nunca passou pela CLYON: a carteira põe-no noutro
      // cesto e o livro não lhe escreve movimento nenhum. Ver `carteira.ts`.
      formaDePagamento: (n.formaDePagamento as string | null) ?? null,
      execucaoEnviadaEm: n.execucaoEnviadaEm,
      // Sem fotografias não há data de libertação até a CLYON confirmar
      // (26-10-2026) — ver `quandoLiberta`.
      provaJson: (n.provaJson as string | null) ?? null,
      confirmadoEm: n.confirmadoEm,
      pagoEm: n.pagoEm,
      // O CLIENTE a pagar à CLYON — não confundir com `pagoEm`, que é a CLYON
      // a pagar ao profissional — e, em dinheiro com IVA incluído, a dívida
      // dele paga ou abatida. Ver `carteira-do-profissional.ts`.
      ...camposDoPagamento(
        { id: Number(n.id), createdAt: n.createdAt ?? null, formaDePagamento: n.formaDePagamento },
        pagos,
      ),
      negociacaoCriadaEm: n.createdAt ?? null,
    });
  }
  for (const l of lLinhas as Array<Record<string, any>>) {
    doProvider(Number(l.providerId)).levantamentos.push({
      id: Number(l.id),
      valor: Number(l.valor),
      estado: String(l.estado),
      criadoEm: l.createdAt,
    });
  }
  return porProvider;
}

export type DivergenciaDoLivro = {
  providerId: number;
  campo: string;
  carteiraDeHoje: number;
  livro: number;
};

export type ConferenciaDoLivro = {
  profissionais: number;
  /** Movimentos que o livro deveria ter, contados a partir do que já existe. */
  movimentosEsperados: number;
  /** Quantos estão mesmo gravados. */
  movimentosGravados: number;
  /** Os que faltam lançar. Zero depois de construído. */
  porLancar: number;
  /**
   * ONDE É QUE OS DOIS CAMINHOS DISCORDAM.
   *
   * Tem de ser uma lista vazia. É a única coisa que autoriza a trocar os
   * leitores: enquanto houver uma linha aqui, há um profissional que ia ver o
   * saldo mudar — e a promessa desta fase é que nenhum veja.
   */
  divergencias: DivergenciaDoLivro[];
};

/**
 * CONFERIR O LIVRO CONTRA A CARTEIRA DE HOJE, profissional a profissional.
 *
 * Não escreve nada. Corre os dois caminhos sobre os mesmos dados reais e
 * compara os cinco números de cada carteira.
 *
 * Os testes já provam a equivalência sobre quinhentas carteiras geradas. Isto
 * prova-a sobre as que existem mesmo — que é outra coisa, porque os dados reais
 * têm formas que ninguém inventa: uma negociação sem valor, um levantamento de
 * um profissional apagado, uma data que ficou a nulo em 2026.
 */
export async function conferirOLivro(): Promise<ConferenciaDoLivro> {
  const { carteiraDoLivro, livroDe } = await import("@/lib/livro-da-carteira");
  const tudo = await tudoOQueOLivroPrecisa();

  const pool = await getPool();
  await ensureMovimentosTable();
  const [gLinhas] = pool
    ? ((await pool.execute("SELECT chave FROM movimentosDaCarteira")) as any[])
    : [[]];
  const gravadas = new Set(
    (gLinhas as Array<{ chave: string }>).map((l) => l.chave),
  );

  const agora = new Date();
  const divergencias: DivergenciaDoLivro[] = [];
  let esperados = 0;
  let porLancar = 0;

  for (const [providerId, { trabalhos, levantamentos }] of tudo) {
    const livro = livroDe(providerId, trabalhos as never, levantamentos as never);
    esperados += livro.length;
    for (const m of livro) if (!gravadas.has(m.chave)) porLancar += 1;

    const hoje = carteiraDe(trabalhos as never, levantamentos as never, agora);
    /*
     * O «por cobrar» não sai do livro — é trabalho feito e NÃO pago, ou seja,
     * exactamente o que ainda não é um movimento. Calcula-se das negociações,
     * com a mesma função que a carteira de hoje usa, e entra na comparação
     * como os outros: se um dia divergir, é porque um dos dois caminhos deixou
     * de contar um trabalho, e isso é o que este ecrã existe para apanhar.
     */
    // O «recebido em mão» também vem de fora, pela mesma razão do «por cobrar»:
    // dinheiro que nunca passou pela CLYON não é um movimento do livro.
    const doLivro = carteiraDoLivro(
      livro,
      agora,
      porCobrarDe(trabalhos as never),
      recebidoEmMaoDe(trabalhos as never, agora),
    );
    for (const campo of [
      "porCobrar",
      "cativo",
      "disponivel",
      "aCaminho",
      "levantado",
      // A dívida abatida no saldo tem movimento próprio no livro (01-10-2026).
      "abatidoEmDividas",
      "totalGanho",
    ] as const) {
      if (hoje[campo] !== doLivro[campo]) {
        divergencias.push({
          providerId,
          campo,
          carteiraDeHoje: hoje[campo],
          livro: doLivro[campo],
        });
      }
    }
  }

  return {
    profissionais: tudo.size,
    movimentosEsperados: esperados,
    movimentosGravados: gravadas.size,
    porLancar,
    divergencias,
  };
}

/**
 * ESCREVER O LIVRO a partir do que já existe.
 *
 * Pode correr as vezes que quiser: a chave única de cada movimento faz a
 * segunda passagem não lançar nada. É de propósito que é assim e não uma
 * migração de uma vez só — uma migração que falhe a meio deixa metade do livro
 * escrito e ninguém sabe qual metade.
 */
export async function construirOLivro(): Promise<{
  lancados: number;
  profissionais: number;
}> {
  const { livroDe } = await import("@/lib/livro-da-carteira");
  const tudo = await tudoOQueOLivroPrecisa();
  let lancados = 0;
  for (const [providerId, { trabalhos, levantamentos }] of tudo) {
    const livro = livroDe(providerId, trabalhos as never, levantamentos as never);
    lancados += await lancarMovimentos(livro);
  }
  return { lancados, profissionais: tudo.size };
}

/** Quantas linhas tem o livro, ao todo. Para o ecrã saber se já foi construído. */
export async function quantosMovimentos(): Promise<number> {
  try {
    await ensureMovimentosTable();
    const pool = await getPool();
    if (!pool) return 0;
    const [r] = (await pool.execute(
      "SELECT COUNT(*) AS n FROM movimentosDaCarteira",
    )) as any[];
    return Number((r as Array<{ n: number }>)[0]?.n ?? 0);
  } catch {
    return 0;
  }
}

export async function levantamentosDoProfissional(
  providerId: number,
): Promise<LevantamentoNaBase[]> {
  await ensureLevantamentosTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = await pool.execute(
    `SELECT * FROM levantamentos WHERE providerId = ? ORDER BY createdAt DESC LIMIT 200`,
    [providerId],
  ) as any[];
  return rows as LevantamentoNaBase[];
}

/**
 * UM PEDIDO DE TRANSFERÊNCIA DE CADA VEZ — e, desde 10-11-2026 (d27), mesmo
 * com dois toques no botão.
 *
 * A rota lia «não tem nenhum pedido em espera» e só depois gravava: dois
 * toques seguidos liam os dois «nenhum» e ficavam dois pedidos do mesmo
 * saldo. A leitura e a escrita passam a ser uma só transacção, com a linha do
 * parceiro presa (`FOR UPDATE`): quem chega em segundo espera, encontra o
 * primeiro pedido e recebe `null` — a rota responde «já tem um pedido».
 */
export async function criarLevantamento(dados: {
  providerId: number;
  valor: number;
  iban: string;
  titular: string | null;
}): Promise<number | null> {
  await ensureLevantamentosTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute("SELECT id FROM providers WHERE id = ? FOR UPDATE", [dados.providerId]);
    const [emEspera] = (await conn.execute(
      "SELECT id FROM levantamentos WHERE providerId = ? AND estado = 'pedido' LIMIT 1",
      [dados.providerId],
    )) as [unknown[], unknown];
    if (emEspera.length > 0) {
      await conn.rollback();
      return null;
    }
    const [res] = (await conn.execute(
      `INSERT INTO levantamentos (providerId, valor, iban, titular) VALUES (?, ?, ?, ?)`,
      [dados.providerId, dados.valor, dados.iban, dados.titular],
    )) as any[];
    await conn.commit();
    return Number(res.insertId);
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

/** Os pedidos de transferência, para o backoffice. */
export async function levantamentosParaAdmin(): Promise<
  Array<
    LevantamentoNaBase & {
      profissionalNome: string | null;
      profissionalResponsavel: string | null;
      ibanMudadoEm: Date | string | null;
    }
  >
> {
  await ensureLevantamentosTable();
  // A coluna `ibanMudadoEm` nasce no esquema dos providers (d1, 12-11-2026).
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = await pool.execute(
    `SELECT l.*, p.name AS profissionalNome, p.responsavel AS profissionalResponsavel,
            p.ibanMudadoEm AS ibanMudadoEm
       FROM levantamentos l
       LEFT JOIN providers p ON p.id = l.providerId
      ORDER BY FIELD(l.estado, 'pedido', 'pago', 'recusado'), l.createdAt DESC
      LIMIT 200`,
  ) as any[];
  return rows as any[];
}

/** Um levantamento, por id — para quem o acabou de marcar saber de quem é. */
export async function levantamentoPorId(id: number): Promise<LevantamentoNaBase | null> {
  await ensureLevantamentosTable();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute("SELECT * FROM levantamentos WHERE id = ? LIMIT 1", [id])) as any[];
  return ((rows as LevantamentoNaBase[])[0] ?? null);
}

export async function marcarLevantamento(
  id: number,
  estado: "pago" | "recusado",
  quem: string,
  nota?: string,
): Promise<boolean> {
  await ensureLevantamentosTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [res] = await pool.execute(
    `UPDATE levantamentos
        SET estado = ?, processadoPor = ?, processadoEm = NOW(), nota = ?
      WHERE id = ? AND estado = 'pedido'`,
    [estado, quem, nota ?? null, id],
  ) as any[];
  return Number(res.affectedRows ?? 0) > 0;
}

/**
 * O hash da palavra-passe, para quem já tem sessão e quer mudá-la.
 *
 * Por id e não por email: a sessão guarda o id, e ir buscar o email primeiro
 * para depois procurar por ele era dar duas oportunidades de trocar de pessoa
 * pelo caminho.
 */
export async function palavraPasseGuardada(providerId: number): Promise<string | null> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = await pool.execute(
    "SELECT passwordHash FROM providers WHERE id = ? LIMIT 1",
    [providerId],
  ) as any[];
  const linha = (rows as Array<{ passwordHash: string | null }>)[0];
  return linha?.passwordHash ?? null;
}

/**
 * O regime de IVA de um profissional, lido da base NO MOMENTO.
 *
 * Não vem da sessão de propósito. A sessão é um token assinado que dura dias,
 * e um regime de IVA guardado lá dentro fica velho no dia em que ele passa da
 * isenção ao regime normal — sem ninguém dar por isso, e com o cliente a
 * receber uma mensagem com 23 % a menos do que vai pagar.
 */
export async function regimeDeIvaDoProfissional(providerId: number): Promise<string | null> {
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    "SELECT regimeIva FROM providers WHERE id = ? LIMIT 1",
    [providerId],
  )) as [Array<{ regimeIva: string | null }>, unknown];
  return rows[0]?.regimeIva ?? null;
}

/** O perfil completo do profissional, para ele próprio ver e editar. */
/**
 * A base e os custos de um profissional — o que a sugestão de valor precisa.
 *
 * Só isto, e não o perfil inteiro: a página do pedido pelo link do email
 * chama-o para calcular a conta dele, e não tem de carregar IBAN nem morada
 * fiscal para saber quantos quilómetros são.
 */
export async function custosEBaseDoProfissional(providerId: number): Promise<{
  /*
   * A CARRINHA DELE, na mesma leitura que os custos -- 29-09-2026.
   *
   * Nao e um custo, mas e a mesma linha da mesma tabela e o mesmo pedido: o
   * feed le isto UMA vez para a lista inteira, e passou a precisar dela para
   * dizer o que uma carga vale na carrinha dele (ver `carga-da-carrinha.ts`).
   * Uma segunda consulta por causa de uma coluna era mais um ida-e-volta em
   * cada abertura do painel.
   */
  tipoVeiculo: string | null;
  baseLat: number | null;
  baseLng: number | null;
  custoKm: number | null;
  custoHoraPessoa: number | null;
  pessoasNaEquipa: number | null;
  custosFixosAnuais: Record<string, number | null> | null;
  trabalhosPorMes: number | null;
  margemPercent: number | null;
  horasPorTrabalho: number | null;
  riscoPercent: number | null;
} | undefined> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = (await pool.execute(
    `SELECT tipoVeiculo, baseLat, baseLng, custoKm, custoHoraPessoa, pessoasNaEquipa,
            custosFixosJson, trabalhosPorMes, margemPercent, horasPorTrabalho, riscoPercent
       FROM providers WHERE id = ? LIMIT 1`,
    [providerId],
  )) as [Array<Record<string, unknown>>, unknown];
  const r = rows[0];
  if (!r) return undefined;
  const n = (v: unknown) => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
  return {
    tipoVeiculo: typeof r.tipoVeiculo === "string" && r.tipoVeiculo.trim() ? r.tipoVeiculo : null,
    baseLat: n(r.baseLat),
    baseLng: n(r.baseLng),
    custoKm: n(r.custoKm),
    custoHoraPessoa: n(r.custoHoraPessoa),
    pessoasNaEquipa: n(r.pessoasNaEquipa),
    custosFixosAnuais: custosFixosDeJson(r.custosFixosJson),
    trabalhosPorMes: n(r.trabalhosPorMes),
    margemPercent: n(r.margemPercent),
    horasPorTrabalho: n(r.horasPorTrabalho),
    riscoPercent: n(r.riscoPercent),
  };
}

/** O JSON dos custos fixos anuais, lido com cuidado: números ou null por rubrica. */
export function custosFixosDeJson(json: unknown): Record<string, number | null> | null {
  if (typeof json !== "string" || !json.trim()) return null;
  try {
    const bruto = JSON.parse(json);
    if (!bruto || typeof bruto !== "object") return null;
    const limpo: Record<string, number | null> = {};
    for (const [k, v] of Object.entries(bruto as Record<string, unknown>)) {
      const x = Number(v);
      limpo[k] = v == null || v === "" || !Number.isFinite(x) ? null : x;
    }
    return limpo;
  } catch {
    return null;
  }
}

export async function perfilDoProfissional(
  providerId: number,
): Promise<Record<string, unknown> | undefined> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = await pool.execute(
    /*
     * ⚠️ ESTA LISTA E A RESPOSTA DA ROTA TEM DE DIZER O MESMO.
     *
     * "Porque e que sempre que salvo a morada base e saio e volto la, ele esta
     * a pedir novamente como se nao tivesse salvo? Loop sem fim."
     *
     * A gravacao funcionava — as coordenadas estavam na base, certas. O que
     * faltava era aqui: `baseLat` e `baseLng` nunca eram lidas, a rota
     * devolvia null, e o ecra concluia "ainda nao escolheu da lista". Todas as
     * vezes, para sempre, sobre uma base que estava correcta.
     *
     * O `mbway` tinha o mesmo problema, acrescentado horas antes.
     *
     * E a terceira vez nesta sessao com esta forma exacta: um campo declarado
     * na resposta e ausente da consulta. Ha um teste que compara as duas e
     * chumba quando divergem.
     */
    `SELECT id, name, email, phone, nif, city,
            baseLat, baseLng,
            moradaFiscal, codigoPostalFiscal, localidadeFiscal, tipoVeiculo, viaturas, fotoViaturaUrl,
            categorias, zonas, raioKm,
            emiteFatura, regimeIva, regimeIvaConfirmadoEm, emiteGuiaTransporte, numeroTransportador,
            destinoDosResiduos, provaDaGuiaNome, provaDaGuiaEm, aprovadoEm,
            guiaVerificadaEm, estado, isActive, iban, ibanTitular, mbway, ibanMudadoEm, responsavel, createdAt,
            custoKm, custoHoraPessoa, pessoasNaEquipa,
            custosFixosJson, trabalhosPorMes, margemPercent, horasPorTrabalho, riscoPercent,
            whatsappAvisos, whatsappAvisosEm
       FROM providers WHERE id = ? LIMIT 1`,
    [providerId],
  ) as any[];
  return (rows as Array<Record<string, unknown>>)[0];
}

/**
 * O profissional muda os seus próprios dados.
 *
 * Só as colunas desta lista. O `estado` e o `guiaVerificadaEm` não estão cá —
 * um profissional que se pudesse aprovar a si próprio, ou dar-se a guia por
 * verificada, tornava a verificação um enfeite.
 */
export async function actualizarPerfilDoProfissional(
  providerId: number,
  dados: Record<string, unknown>,
  /**
   * `confirmarRegime`: ele ESCOLHEU o regime de IVA neste ecrã (d19, 13-11-2026).
   * Só isto carimba `regimeIvaConfirmadoEm`; o regime que vem sem escolha grava-se
   * e fica como estava (por confirmar, ou confirmado de antes).
   *
   * d27 (15-11-2026): o perfil do profissional já não lhe passa o regime sem
   * escolha — decide antes, contra a base (`regime-sem-confirmar.ts`). Sem
   * escolha só o grava o administrador (a correcção do backoffice).
   */
  opcoes: { confirmarRegime?: boolean } = {},
): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const permitidas = [
    "name",
    "phone",
    "nif",
    "city",
    "categorias",
    "zonas",
    "raioKm",
    "emiteFatura",
    "regimeIva",
    "emiteGuiaTransporte",
    "numeroTransportador",
    // O destino do entulho (d5, 12-11-2026). A PROVA não está cá: grava-se só pela rota dela.
    "destinoDosResiduos",
    "moradaFiscal",
    "codigoPostalFiscal",
    "localidadeFiscal",
    "tipoVeiculo",
    "viaturas",
    "fotoViaturaUrl",
    "iban",
    "ibanTitular",
    "mbway",
    "responsavel",
    "baseLat",
    "baseLng",
    "custoKm",
    "custoHoraPessoa",
    "pessoasNaEquipa",
    "custosFixosJson",
    "trabalhosPorMes",
    "margemPercent",
    "horasPorTrabalho",
    "riscoPercent",
  ];
  /*
   * ⚠️ ESTA LISTA TEM DE CRESCER COM A ROTA QUE A ALIMENTA.
   *
   * "Eu preenchi todos os campos, inclusive o do MB WAY, mas aqui diz que não."
   *
   * E dizia bem. O `mbway` chegava aqui no objecto e era descartado, porque a
   * lista de permitidos nao o conhecia — e o que nao esta na lista sai em
   * SILENCIO. O ecra dizia "Guardado as 15:52" sobre um campo que nunca foi
   * gravado.
   *
   * A lista existe por uma boa razao: as chaves vao para a lista de COLUNAS do
   * SQL, e uma consulta preparada parametriza valores, nao identificadores.
   * Mas o silencio e o problema, nao o filtro.
   *
   * E a QUARTA vez nesta sessao com esta forma — um campo que uma ponta manda e
   * a outra deita fora sem se queixar. Ha um teste que compara esta lista com o
   * que a rota do perfil escreve em `mudancas`, e chumba quando divergem.
   */
  const colunas = permitidas.filter((c) => dados[c] !== undefined);
  if (colunas.length === 0) return;

  /*
   * UM NIF OU UM TELEFONE NOVO NÃO VEM CONFIRMADO — 01-11-2026. As
   * confirmações do «verificado» (`parceiro-verificado.ts`) caem quando o
   * valor muda de facto; guardar o mesmo valor não as tira. Vão ANTES na lista
   * do SET: o MySQL aplica-as da esquerda para a direita, e assim comparam com
   * o valor antigo.
   */
  const quedas: string[] = [];
  const valoresDasQuedas: unknown[] = [];
  for (const [coluna, em, por] of [
    ["nif", "nifConfirmadoEm", "nifConfirmadoPor"],
    ["phone", "contactoConfirmadoEm", "contactoConfirmadoPor"],
  ] as const) {
    if (!colunas.includes(coluna)) continue;
    quedas.push(`${em} = IF(${coluna} <=> ?, ${em}, NULL)`, `${por} = IF(${coluna} <=> ?, ${por}, NULL)`);
    valoresDasQuedas.push(dados[coluna], dados[coluna]);
  }
  /*
   * A DATA DA MUDANÇA DOS DADOS DE PAGAMENTO — d1, 12-11-2026. Quando o IBAN,
   * o titular ou o MB WAY mudam DE FACTO, `ibanMudadoEm` passa a agora; gravar
   * o mesmo valor deixa-a como estava. Antes na lista do SET, como as quedas:
   * compara com o valor antigo.
   */
  const dePagamento = (["iban", "ibanTitular", "mbway"] as const).filter((c) => colunas.includes(c));
  if (dePagamento.length > 0) {
    quedas.push(
      `ibanMudadoEm = IF(${dePagamento.map((c) => `${c} <=> ?`).join(" AND ")}, ibanMudadoEm, UTC_TIMESTAMP())`,
    );
    valoresDasQuedas.push(...dePagamento.map((c) => dados[c]));
  }
  /*
   * O REGIME DE IVA SÓ FICA CONFIRMADO QUANDO ELE O ESCOLHE — d19, 13-11-2026.
   * É a resposta dele à pergunta «com IVA ou isento?» que o cliente lê ao
   * escolher no modelo de 15-11 (`perfil-fiscal.ts`). Até aqui carimbava-se
   * sempre que `regimeIva` vinha no corpo — e o ecrã mandava-o sempre, com
   * «isento» posto por omissão: quem gravou só o NIF ficou «isento
   * confirmado» sem ter respondido. Agora só com `confirmarRegime`.
   */
  if (colunas.includes("regimeIva") && opcoes.confirmarRegime === true) {
    quedas.push("regimeIvaConfirmadoEm = UTC_TIMESTAMP()");
  }

  await pool.execute(
    `UPDATE providers SET ${[...quedas, ...colunas.map((c) => `${c} = ?`)].join(", ")} WHERE id = ?`,
    [...valoresDasQuedas, ...colunas.map((c) => dados[c]), providerId] as ExecuteValues[],
  );
}

/**
 * O endereço da fotografia da viatura, e mais nada.
 *
 * Existe para quem vai substituí-la ou tirá-la precisar de saber qual era a
 * anterior para a apagar do Blob. `perfilDoProfissional` traria a linha
 * inteira — trinta colunas, incluindo IBAN e morada fiscal — para se ler um
 * campo.
 */
export async function urlDaFotoDaViatura(providerId: number): Promise<string | null> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return null;
  const [linhas] = (await pool.execute(
    "SELECT fotoViaturaUrl FROM providers WHERE id = ? LIMIT 1",
    [providerId],
  )) as any[];
  return (linhas as Array<{ fotoViaturaUrl: string | null }>)[0]?.fotoViaturaUrl ?? null;
}

/*
 * `trocarFotoDaViatura` SAIU DAQUI — 19-09-2026.
 *
 * Trocava UMA fotografia, e as viaturas passaram a ser várias: "vamos colocar
 * a opção deles colocarem fotos dos veículos". Quem grava agora é
 * `guardarFotosDaViatura`, que faz o mesmo sobre uma lista — mesma
 * transacção, mesmo `FOR UPDATE`, e as órfãs devolvidas a quem chama para
 * serem apagadas do Blob depois de a transacção fechar.
 *
 * Ficava como código morto com um teste à volta a dar-lhe ar de vivo.
 */

/**
 * QUANTAS FOTOGRAFIAS DE VIATURA CABEM NUM PERFIL.
 *
 * Quatro desde 04-11-2026 (decisão d17), as mesmas da candidatura — eram seis.
 * Sem limite, um perfil com trinta fotografias é um perfil que ninguém abre —
 * e trinta ficheiros no Blob por cada profissional que descobre o botão.
 * Quem já tinha cinco ou seis não perde nenhuma: ver `guardarFotosDaViatura`.
 */
export const MAX_FOTOS_DA_VIATURA = MAXIMO_DE_FOTOGRAFIAS_DA_CARRINHA;

/**
 * A lista, lida com cuidado: um JSON estragado não pode calar o perfil.
 *
 * Exportada para a ficha do profissional no backoffice (19-10-2026), que lê
 * as duas colunas na mesma consulta da lista e não pode ir buscar as
 * fotografias perfil a perfil.
 */
export function lerFotos(json: unknown, principal: string | null): string[] {
  if (typeof json === "string" && json.trim()) {
    try {
      const l = JSON.parse(json);
      if (Array.isArray(l)) {
        const urls = l.map(String).filter((u) => u.trim());
        if (urls.length > 0) return urls;
      }
    } catch {
      /* cai para a de baixo */
    }
  }
  /*
   * SEM LISTA, VALE A ANTIGA. É o que faz os perfis de antes de 19-09-2026
   * continuarem a mostrar a viatura que já lá estava, sem migração nenhuma a
   * correr sobre a base.
   */
  return principal ? [principal] : [];
}

/** As fotografias das viaturas dele, por ordem. A primeira é a que o representa. */
export async function fotosDaViatura(providerId: number): Promise<string[]> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return [];
  const [linhas] = (await pool.execute(
    "SELECT fotosViaturaJson, fotoViaturaUrl FROM providers WHERE id = ? LIMIT 1",
    [providerId],
  )) as any[];
  const l = (linhas as Array<{ fotosViaturaJson: string | null; fotoViaturaUrl: string | null }>)[0];
  return l ? lerFotos(l.fotosViaturaJson, l.fotoViaturaUrl) : [];
}

/**
 * GRAVA A LISTA, E MANTÉM A COLUNA ANTIGA DE ACORDO COM ELA.
 *
 * `fotoViaturaUrl` passou a ser a PRIMEIRA da lista, e é isso que deixa o
 * cartão do perfil continuar a funcionar sem saber que há mais. Duas colunas a
 * dizer a mesma coisa só se aguentam se houver um sítio só a escrevê-las — é
 * este.
 *
 * Devolve o que ficou de fora, para quem chama poder apagar do Blob: uma
 * fotografia sem ponteiro na base é um ficheiro público que ninguém sabe que
 * existe.
 */
export async function guardarFotosDaViatura(
  providerId: number,
  urls: string[],
): Promise<{ fotos: string[]; orfas: string[] }> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [linhas] = (await conn.execute(
      "SELECT fotosViaturaJson, fotoViaturaUrl FROM providers WHERE id = ? LIMIT 1 FOR UPDATE",
      [providerId],
    )) as any[];
    const l = (linhas as Array<{ fotosViaturaJson: string | null; fotoViaturaUrl: string | null }>)[0];
    const antes = l ? lerFotos(l.fotosViaturaJson, l.fotoViaturaUrl) : [];

    /*
     * O TECTO NUNCA APAGA AS QUE JÁ LÁ ESTAVAM — 04-11-2026 (d17).
     *
     * O limite desceu de seis para quatro. Cortar a lista em quatro deitava
     * fora, sem ninguém pedir, a quinta e a sexta de quem as pôs quando cabiam
     * seis — eram devolvidas como órfãs e saíam do Blob. O tecto é o maior dos
     * dois: quatro, ou as que ele já tinha. Acrescentar acima de quatro é a
     * rota do envio que recusa.
     */
    const tecto = Math.max(MAX_FOTOS_DA_VIATURA, antes.length);
    const fotos = [...new Set(urls.map((u) => String(u).trim()).filter(Boolean))].slice(0, tecto);

    await conn.execute(
      "UPDATE providers SET fotosViaturaJson = ?, fotoViaturaUrl = ? WHERE id = ?",
      [JSON.stringify(fotos), fotos[0] ?? null, providerId],
    );
    await conn.commit();

    return { fotos, orfas: antes.filter((u) => !fotos.includes(u)) };
  } catch (e) {
    try {
      await conn.rollback();
    } catch {
      /* já houve rollback ou commit */
    }
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * Mexer no número de transportador põe a guia outra vez por verificar.
 *
 * Sem isto, bastava inscrever-se com um número verdadeiro, ser verificado, e
 * trocá-lo depois — e o distintivo que o cliente vê passava a garantir um
 * número que ninguém confirmou.
 */
export async function invalidarVerificacaoDaGuia(providerId: number): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "UPDATE providers SET guiaVerificadaEm = NULL, guiaVerificadaPor = NULL WHERE id = ?",
    [providerId],
  );
}

/**
 * Aprova, rejeita ou suspende um profissional.
 *
 * Aprovar grava QUEM e QUANDO (04-11-2026, d10.2): `aprovadoPor` é o nome de
 * quem está no backoffice. As regras de quem pode estão na rota e em
 * `parceiro-verificado.ts`; aqui só se escreve.
 */
export async function definirEstadoDoProfissional(
  providerId: number,
  estado: "pendente" | "aprovado" | "rejeitado" | "suspenso",
  quem: string | null = null,
): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  if (estado === "aprovado") {
    await pool.execute(
      "UPDATE providers SET estado = ?, aprovadoEm = NOW(), aprovadoPor = ? WHERE id = ?",
      [estado, quem ? quem.slice(0, 120) : null, providerId],
    );
    return;
  }
  await pool.execute("UPDATE providers SET estado = ? WHERE id = ?", [estado, providerId]);
}

/** Já existe alguém inscrito com este email? */
export async function profissionalPorEmail(email: string): Promise<{ id: number } | undefined> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = await pool.execute(
    "SELECT id FROM providers WHERE email = ? LIMIT 1",
    [email],
  ) as any[];
  return (rows as Array<{ id: number }>)[0];
}

/**
 * Constrói um slug livre a partir do nome.
 *
 * A coluna é UNIQUE: dois "Transportes Silva" a inscreverem-se rebentavam o
 * INSERT do segundo com um erro de chave duplicada que ele leria como "o site
 * está avariado".
 */
export async function slugLivreParaProfissional(nome: string): Promise<string> {
  await ensureProvidersSchema();
  const base =
    nome
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "profissional";

  const pool = await getPool();
  if (!pool) return base;

  for (let n = 0; n < 50; n++) {
    const tentativa = n === 0 ? base : `${base}-${n + 1}`;
    const [rows] = await pool.execute(
      "SELECT 1 FROM providers WHERE slug = ? LIMIT 1",
      [tentativa],
    ) as any[];
    if ((rows as unknown[]).length === 0) return tentativa;
  }
  return `${base}-${Date.now()}`;
}

export async function upsertUser(values: InsertUser) {
  const db = await getDb();
  if (!db) return;
  try {
    const updateSet: Partial<InsertUser> = {
      name: values.name,
      email: values.email,
      loginMethod: values.loginMethod,
      lastSignedIn: new Date(),
    };
    if (values.openId === process.env.OWNER_OPEN_ID) {
      values.role = "admin";
      updateSet.role = "admin";
    }
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0] ?? undefined;
}

// ─── Colaboradores helpers ───────────────────────────────────────────────────

export async function getColaboradorByNome(nome: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(colaboradores).where(eq(colaboradores.nome, nome)).limit(1);
  return result[0] ?? undefined;
}

export async function getColaboradorById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(colaboradores).where(eq(colaboradores.id, id)).limit(1);
  return result[0] ?? undefined;
}

/**
 * Garante que a coluna funcao da tabela colaboradores aceita o valor 'assistente'.
 * Seguro para correr múltiplas vezes — falha silenciosamente se o enum já existir.
 */
/**
 * Garante que a tabela colaboradores tem todos os campos necessários.
 * Usa ALTER TABLE … ADD COLUMN IF NOT EXISTS (seguro para correr múltiplas vezes).
 */
/**
 * Verifica se coluna existe em tabela (compatível com MySQL/MariaDB antigos)
 */
async function hasColumn(tableName: string, columnName: string): Promise<boolean> {
  const pool = await getPool();
  if (!pool) return false;

  try {
    const [rows] = await pool.execute(
      `SELECT COUNT(*) AS count
       FROM information_schema.columns
       WHERE table_schema = DATABASE()
         AND table_name = ?
         AND column_name = ?`,
      [tableName, columnName]
    );
    const count = Number((rows as any[])[0]?.count ?? 0);
    return count > 0;
  } catch (error) {
    console.error(`[v0] hasColumn erro: ${error}`);
    return false;
  }
}

export async function ensureColaboradoresSchema(): Promise<void> {
  const pool = await getPool();
  if (!pool) return;


  try {
    // Garantir enum actualizado (MODIFY sempre funciona)
    await pool.execute(
      `ALTER TABLE colaboradores MODIFY COLUMN funcao ENUM('motorista','ajudante','admin','assistente') NOT NULL`
    );
  } catch (error) {
  }

  try {
    // valorHora passa a ser opcional
    await pool.execute(
      `ALTER TABLE colaboradores MODIFY COLUMN valorHora DECIMAL(6,2) DEFAULT '0.00'`
    );
  } catch (error) {
  }

  // Lista de colunas a adicionar com verificação
  const columnsToAdd = [
    {
      name: "valorDiaria",
      sql: `ALTER TABLE colaboradores ADD COLUMN valorDiaria DECIMAL(6,2) DEFAULT NULL`,
    },
    {
      name: "paymentModel",
      sql: `ALTER TABLE colaboradores ADD COLUMN paymentModel ENUM('hourly','daily','commission','none') DEFAULT 'hourly'`,
    },
    {
      name: "commissionType",
      sql: `ALTER TABLE colaboradores ADD COLUMN commissionType ENUM('profit_percent','gross_percent','fixed_per_closed_request','none') DEFAULT NULL`,
    },
    {
      name: "commissionPercent",
      sql: `ALTER TABLE colaboradores ADD COLUMN commissionPercent DECIMAL(5,2) DEFAULT NULL`,
    },
    {
      name: "commissionFixedAmount",
      sql: `ALTER TABLE colaboradores ADD COLUMN commissionFixedAmount DECIMAL(8,2) DEFAULT NULL`,
    },
    {
      name: "commissionNotes",
      sql: `ALTER TABLE colaboradores ADD COLUMN commissionNotes TEXT DEFAULT NULL`,
    },
    {
      name: "canReceiveSimulatorRequests",
      sql: `ALTER TABLE colaboradores ADD COLUMN canReceiveSimulatorRequests TINYINT(1) NOT NULL DEFAULT 0`,
    },
    {
      name: "participatesInTimeTracking",
      sql: `ALTER TABLE colaboradores ADD COLUMN participatesInTimeTracking TINYINT(1) NOT NULL DEFAULT 1`,
    },
    {
      name: "active",
      sql: `ALTER TABLE colaboradores ADD COLUMN active TINYINT(1) NOT NULL DEFAULT 1`,
    },
    {
      name: "createdAt",
      sql: `ALTER TABLE colaboradores ADD COLUMN createdAt DATETIME DEFAULT CURRENT_TIMESTAMP`,
    },
    {
      name: "updatedAt",
      sql: `ALTER TABLE colaboradores ADD COLUMN updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`,
    },
    {
      name: "costPerAcceptedOrder",
      sql: `ALTER TABLE colaboradores ADD COLUMN costPerAcceptedOrder DECIMAL(8,2) DEFAULT '6.00'`,
    },
    {
      name: "totalPaid",
      sql: `ALTER TABLE colaboradores ADD COLUMN totalPaid DECIMAL(10,2) DEFAULT '0.00'`,
    },
    /*
     * Quando a palavra-passe mudou pela última vez — 30-09-2026.
     *
     * As rotas do backoffice recusam os tokens emitidos antes disto: mudar a
     * palavra-passe passa a fechar as sessões que já estavam abertas. Ver
     * `conta-do-painel.ts`, que também a garante sozinho (uma vez por
     * instância) antes de a ler. Fica FORA do schema do drizzle de propósito:
     * lá, uma coluna que ainda não existisse na base partia todos os
     * `select()` da tabela, incluindo o do login.
     */
    {
      name: "senhaAlteradaEm",
      sql: `ALTER TABLE colaboradores ADD COLUMN senhaAlteradaEm DATETIME NULL DEFAULT NULL`,
    },
  ];

  // Verificar e adicionar cada coluna individualmente
  for (const col of columnsToAdd) {
    try {
      const exists = await hasColumn("colaboradores", col.name);
      if (!exists) {
        await pool.execute(col.sql);
      } else {
      }
    } catch (error) {
      console.error(`[v0] ensureColaboradoresSchema erro ao adicionar ${col.name}:`, String(error).slice(0, 100));
    }
  }

  // Assistentes existentes: garantir canReceiveSimulatorRequests=1 e participatesInTimeTracking=0
  try {
    await pool.execute(
      `UPDATE colaboradores SET canReceiveSimulatorRequests=1, participatesInTimeTracking=0 WHERE funcao='assistente' AND canReceiveSimulatorRequests=0`
    );
  } catch (error) {
  }

}

/** @deprecated Use ensureColaboradoresSchema */
export async function ensureColaboradoresEnum(): Promise<void> {
  return ensureColaboradoresSchema();
}

/**
 * Garante que WANDERSON existe e tem isAdmin=1 e funcao='admin'.
 * Retorna o registo actualizado.
 */
export async function upsertWandersonAdmin(senhaHash?: string): Promise<{ id: number; nome: string; isAdmin: number; funcao: string }> {
  const pool = await getPool();
  if (!pool) throw new Error("Database not available");
  await ensureColaboradoresEnum();

  const [[existing]] = await pool.execute(
    "SELECT id, nome, funcao, isAdmin FROM colaboradores WHERE nome = ? LIMIT 1",
    ["WANDERSON"]
  ) as any[];

  if (existing) {
    // Garantir isAdmin=1 e funcao='admin'
    await pool.execute(
      "UPDATE colaboradores SET isAdmin = 1, funcao = 'admin', updatedAt = NOW() WHERE id = ?",
      [existing.id]
    );
    return { id: existing.id, nome: "WANDERSON", isAdmin: 1, funcao: "admin" };
  }

  // Criar WANDERSON se não existir.
  //
  // ⚠️ Aqui estava uma palavra-passe de administrador escrita à mão no
  // código, passada ao bcrypt como valor por omissão. Um segredo no código
  // não é um segredo: fica no repositório, no histórico do git e em qualquer
  // cópia que alguém tenha. Se a conta de produção tivesse nascido por este
  // caminho e nunca tivesse sido mudada, quem lesse o código entrava no
  // backoffice como administrador.
  //
  // Passa a ser obrigatório dizer qual é. Sem hash, esta função recusa criar
  // a conta em vez de a criar com uma palavra-passe que toda a gente sabe.
  if (!senhaHash) {
    throw new Error(
      "upsertWandersonAdmin: a conta WANDERSON não existe e não foi indicada uma palavra-passe. " +
      "Criar uma conta de administrador com palavra-passe por omissão não é aceitável — " +
      "passe um hash bcrypt em senhaHash.",
    );
  }
  await pool.execute(
    "INSERT INTO colaboradores (nome, senha, funcao, valorHora, isAdmin) VALUES (?, ?, 'admin', '0', 1)",
    ["WANDERSON", senhaHash]
  );
  const [[created]] = await pool.execute(
    "SELECT id, nome, funcao, isAdmin FROM colaboradores WHERE nome = ? LIMIT 1",
    ["WANDERSON"]
  ) as any[];
  return created as { id: number; nome: string; isAdmin: number; funcao: string };
}

export async function getAllColaboradores() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(colaboradores);
}

export type ColaboradorFuncao = "motorista" | "ajudante" | "admin" | "assistente";
export type PaymentModel = "hourly" | "daily" | "commission" | "none";
export type CommissionType = "profit_percent" | "gross_percent" | "fixed_per_closed_request" | "none";

export interface CreateColaboradorData {
  nome: string;
  senha: string;
  funcao: ColaboradorFuncao;
  isAdmin?: number;
  // Modelo de pagamento
  paymentModel?: PaymentModel;
  valorHora?: string | null;
  valorDiaria?: string | null;
  // Comissão (para assistentes)
  commissionType?: CommissionType | null;
  commissionPercent?: string | null;
  commissionFixedAmount?: string | null;
  commissionNotes?: string | null;
  // Flags
  canReceiveSimulatorRequests?: number;
  participatesInTimeTracking?: number;
  active?: number;
}

export async function createColaborador(data: CreateColaboradorData) {
  const pool = await getPool();
  if (!pool) throw new Error("Database not available");

  // Garantir schema actualizado (incluindo novos campos)
  await ensureColaboradoresSchema();

  // Derivar defaults por funcao
  const isAssistente = data.funcao === "assistente";
  const isAdmin = data.funcao === "admin";
  const paymentModel = data.paymentModel ?? (isAssistente ? "commission" : isAdmin ? "none" : "hourly");
  const valorHora = isAssistente || isAdmin ? "0.00" : (data.valorHora ? String(parseFloat(data.valorHora)) : "0.00");
  const canReceive = data.canReceiveSimulatorRequests ?? (isAssistente ? 1 : 0);
  const participates = data.participatesInTimeTracking ?? (isAssistente ? 0 : 1);

  await pool.execute(
    `INSERT INTO colaboradores
      (nome, senha, funcao, valorHora, valorDiaria, isAdmin, paymentModel,
       commissionType, commissionPercent, commissionFixedAmount, commissionNotes,
       canReceiveSimulatorRequests, participatesInTimeTracking, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      data.nome,
      data.senha,
      data.funcao,
      valorHora,
      data.valorDiaria ?? null,
      data.isAdmin ?? 0,
      paymentModel,
      data.commissionType ?? null,
      data.commissionPercent ?? null,
      data.commissionFixedAmount ?? null,
      data.commissionNotes ?? null,
      canReceive,
      participates,
    ]
  );
}

export interface UpdateColaboradorData {
  nome?: string;
  senha?: string;
  funcao?: ColaboradorFuncao;
  isAdmin?: number;
  paymentModel?: PaymentModel;
  valorHora?: string | null;
  valorDiaria?: string | null;
  commissionType?: CommissionType | null;
  commissionPercent?: string | null;
  commissionFixedAmount?: string | null;
  commissionNotes?: string | null;
  canReceiveSimulatorRequests?: number;
  participatesInTimeTracking?: number;
  active?: number;
}

export async function updateColaborador(id: number, data: UpdateColaboradorData) {
  const pool = await getPool();
  if (!pool) throw new Error("Database not available");
  await ensureColaboradoresSchema();

  const allowed = [
    "nome", "senha", "funcao", "isAdmin", "paymentModel",
    "valorHora", "valorDiaria", "commissionType", "commissionPercent",
    "commissionFixedAmount", "commissionNotes",
    "canReceiveSimulatorRequests", "participatesInTimeTracking", "active",
  ] as const;

  const entries = Object.entries(data).filter(
    ([k, v]) => allowed.includes(k as typeof allowed[number]) && v !== undefined
  );
  if (!entries.length) return;

  const setParts = entries.map(([k]) => `${k} = ?`).join(", ");
  const values = entries.map(([, v]) => v ?? null);
  await pool.execute(`UPDATE colaboradores SET ${setParts}, updatedAt = NOW() WHERE id = ?`, [...values, id]);
}

export async function deleteColaborador(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(colaboradores).where(eq(colaboradores.id, id));
}


// ─── Leads helpers ───────────────────────────────────────────────────────────

let _leadsExtended = false;
export async function ensureLeadsExtended(): Promise<void> {
  if (_leadsExtended) return;
  const pool = await getPool();
  if (!pool) return;

  // Garantir que a tabela existe antes de qualquer ALTER TABLE ou SELECT
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS leads (
      id                  INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      nome                VARCHAR(120) NOT NULL DEFAULT '',
      telefone            VARCHAR(40)  NOT NULL DEFAULT '',
      email               VARCHAR(120) NOT NULL DEFAULT '',
      localidade          VARCHAR(120) NOT NULL DEFAULT '',
      tipoServico         VARCHAR(80)  NOT NULL DEFAULT '',
      preferenciaContacto VARCHAR(40)  NOT NULL DEFAULT '',
      mensagem            TEXT         NULL,
      pagePath            VARCHAR(255) NULL,
      pageUrl             VARCHAR(512) NULL,
      utmSource           VARCHAR(120) NULL,
      utmMedium           VARCHAR(120) NULL,
      utmCampaign         VARCHAR(120) NULL,
      gclid               VARCHAR(200) NULL,
      origem              VARCHAR(120) NULL,
      canal               VARCHAR(60)  NULL,
      status              VARCHAR(40)  NOT NULL DEFAULT 'novo',
      notasInternas       TEXT         NULL,
      createdAt           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Adicionar colunas opcionais que podem não existir em instâncias antigas.
  // Verificamos se a coluna existe antes de tentar adicionar, evitando depender
  // de "IF NOT EXISTS" que nem sempre está disponível em versões mais antigas.
  const [existingCols] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads'`
  ) as [Array<{ COLUMN_NAME: string }>, unknown];
  const colSet = new Set(existingCols.map(r => r.COLUMN_NAME));

  const migrations: Array<[string, string]> = [
    ["origem",        "VARCHAR(120) NULL DEFAULT NULL"],
    ["canal",         "VARCHAR(60)  NULL DEFAULT NULL"],
    ["status",        "VARCHAR(40)  NOT NULL DEFAULT 'novo'"],
    ["notasInternas", "TEXT         NULL"],
    ["updatedAt",     "DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
  ];
  for (const [col, def] of migrations) {
    if (!colSet.has(col)) {
      try {
        await pool.execute(`ALTER TABLE leads ADD COLUMN ${col} ${def}`);
      } catch (err) {
        console.error(`[ensureLeadsExtended] Erro ao adicionar coluna ${col}:`, err);
      }
    }
  }

  _leadsExtended = true;
}

export async function createLead(data: {
  nome: string; telefone: string; email: string; localidade: string;
  tipoServico: string; preferenciaContacto: string; mensagem?: string | null;
  pagePath?: string | null; pageUrl?: string | null;
  utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null;
  gclid?: string | null;
  /** Formulário/ponto de entrada, ex: "formulario_contactos", "quero_contratar_header" */
  origem?: string | null;
  /** Canal de envio: "whatsapp" | "email" | "simulador" | "quero_contratar" */
  canal?: string | null;
}) {
  try {
    await ensureLeadsExtended();
    await withConnection(async (conn) => {
      await conn.execute(
        `INSERT INTO leads (nome, telefone, email, localidade, tipoServico, preferenciaContacto,
                            mensagem, pagePath, pageUrl, utmSource, utmMedium, utmCampaign, gclid,
                            origem, canal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [data.nome, data.telefone, data.email, data.localidade, data.tipoServico,
         data.preferenciaContacto, data.mensagem ?? null, data.pagePath ?? null,
         data.pageUrl ?? null, data.utmSource ?? null, data.utmMedium ?? null,
         data.utmCampaign ?? null, data.gclid ?? null,
         data.origem ?? null, data.canal ?? null],
      );
    });
  } catch (err) {
    console.error("[db/createLead] Erro ao inserir lead:", err);
    throw err;
  }
}

export async function getAllLeads() {
  const rows = await withConnection(async (conn) => {
    const [r] = await conn.execute(
      `SELECT id, nome, telefone, email, localidade, tipoServico, preferenciaContacto,
              mensagem, pagePath, pageUrl, utmSource, utmMedium, utmCampaign, gclid,
              status, notasInternas, createdAt
       FROM leads ORDER BY createdAt DESC LIMIT 500`,
    );
    return r;
  });
  return rows as Record<string, unknown>[];
}

export async function updateLeadStatus(id: number, status: string, notasInternas?: string) {
  await withConnection(async (conn) => {
    if (notasInternas !== undefined) {
      await conn.execute(`UPDATE leads SET status = ?, notasInternas = ? WHERE id = ?`, [status, notasInternas, id]);
    } else {
      await conn.execute(`UPDATE leads SET status = ? WHERE id = ?`, [status, id]);
    }
  });
}

let _leadEventsExtended = false;

/**
 * Garante que leadEvents tem as colunas alargadas.
 * Seguro para correr múltiplas vezes — usa IF NOT EXISTS via information_schema.
 */
async function ensureLeadEventsExtended(): Promise<void> {
  if (_leadEventsExtended) return;
  const pool = await getPool();
  if (!pool) return;
  const newCols: Array<{ name: string; sql: string }> = [
    { name: "action",            sql: "ALTER TABLE leadEvents ADD COLUMN action VARCHAR(160) DEFAULT NULL" },
    { name: "label",             sql: "ALTER TABLE leadEvents ADD COLUMN label VARCHAR(160) DEFAULT NULL" },
    { name: "phone",             sql: "ALTER TABLE leadEvents ADD COLUMN phone VARCHAR(30) DEFAULT NULL" },
    { name: "email",             sql: "ALTER TABLE leadEvents ADD COLUMN email VARCHAR(320) DEFAULT NULL" },
    { name: "name",              sql: "ALTER TABLE leadEvents ADD COLUMN name VARCHAR(160) DEFAULT NULL" },
    { name: "message",           sql: "ALTER TABLE leadEvents ADD COLUMN message TEXT DEFAULT NULL" },
    { name: "simulatorData",     sql: "ALTER TABLE leadEvents ADD COLUMN simulatorData JSON DEFAULT NULL" },
    // colunas usadas pelo /api/admin/lead-events SELECT
    { name: "serviceType",       sql: "ALTER TABLE leadEvents ADD COLUMN serviceType VARCHAR(120) DEFAULT NULL" },
    { name: "location",          sql: "ALTER TABLE leadEvents ADD COLUMN location VARCHAR(160) DEFAULT NULL" },
    { name: "contactPreference", sql: "ALTER TABLE leadEvents ADD COLUMN contactPreference VARCHAR(60) DEFAULT NULL" },
  ];
  for (const col of newCols) {
    const exists = await hasColumn("leadEvents", col.name);
    if (!exists) {
      try { await pool.execute(col.sql); } catch {}
    }
  }
  _leadEventsExtended = true;
}

/*
 * O CONTACTO DE QUEM PAROU A MEIO (14-10-2026) — ver contacto-a-meio.ts.
 * Um só por telefone: quem volta ao passo 1 três vezes não fica três vezes
 * na lista da equipa.
 */
export async function guardarContactoAMeio(data: {
  nome: string;
  telefone: string;
  tipoServico: string;
  pagePath?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  gclid?: string | null;
}): Promise<void> {
  await ensureLeadsExtended();
  await withConnection(async (conn) => {
    await conn.execute(
      `DELETE FROM leads WHERE origem = ? AND telefone = ? AND status = 'novo'`,
      [ORIGEM_DO_CONTACTO_A_MEIO, data.telefone],
    );
  });
  await createLead({
    nome: data.nome,
    telefone: data.telefone,
    email: "",
    localidade: "",
    tipoServico: data.tipoServico,
    preferenciaContacto: "telefone",
    mensagem: "Começou o pedido na página inicial e não chegou a enviar.",
    pagePath: data.pagePath ?? "/",
    pageUrl: null,
    utmSource: data.utmSource ?? null,
    utmMedium: data.utmMedium ?? null,
    utmCampaign: data.utmCampaign ?? null,
    gclid: data.gclid ?? null,
    origem: ORIGEM_DO_CONTACTO_A_MEIO,
    canal: "telefone",
  });
}

/** Terminou o pedido: deixa de estar «a meio», e a equipa não lhe liga por isso. */
export async function esquecerContactoAMeio(telefone: string): Promise<void> {
  await ensureLeadsExtended();
  await withConnection(async (conn) => {
    await conn.execute(`DELETE FROM leads WHERE origem = ? AND telefone = ?`, [
      ORIGEM_DO_CONTACTO_A_MEIO,
      telefone,
    ]);
  });
}

/** Os que ficaram a meio há mais de `dias`: saem na purga da noite. Devolve quantos. */
export async function purgarContactosAMeio(dias: number, opcoes: { aSerio?: boolean } = {}): Promise<number> {
  const aSerio = opcoes.aSerio !== false;
  const n = Math.max(1, Math.floor(dias));
  await ensureLeadsExtended();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [linhas] = (await pool.execute(
    `SELECT COUNT(*) AS n FROM leads WHERE origem = ? AND createdAt < NOW() - INTERVAL ${n} DAY`,
    [ORIGEM_DO_CONTACTO_A_MEIO],
  )) as [Array<{ n: number | string }>, unknown];
  const quantos = Number(linhas[0]?.n ?? 0);
  if (!aSerio || quantos === 0) return quantos;
  await pool.execute(`DELETE FROM leads WHERE origem = ? AND createdAt < NOW() - INTERVAL ${n} DAY`, [
    ORIGEM_DO_CONTACTO_A_MEIO,
  ]);
  return quantos;
}

export async function createLeadEvent(data: {
  eventType: string;
  action?: string | null;
  pagePath?: string | null;
  pageUrl?: string | null;
  label?: string | null;
  phone?: string | null;
  email?: string | null;
  name?: string | null;
  serviceType?: string | null;
  location?: string | null;
  message?: string | null;
  simulatorData?: string | null;
  contactPreference?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  gclid?: string | null;
}) {
  await ensureLeadEventsExtended();
  try {
    await withConnection(async (conn) => {
      await conn.execute(
        `INSERT INTO leadEvents
           (eventType, action, pagePath, pageUrl, label, phone, email, name,
            serviceType, location, message, simulatorData,
            contactPreference, utmSource, utmMedium, utmCampaign, gclid)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(data.eventType).slice(0, 80),
          data.action ? String(data.action).slice(0, 160) : null,
          data.pagePath ?? null,
          data.pageUrl ?? null,
          data.label ? String(data.label).slice(0, 160) : null,
          data.phone ? String(data.phone).slice(0, 30) : null,
          data.email ? String(data.email).slice(0, 320) : null,
          data.name ? String(data.name).slice(0, 160) : null,
          data.serviceType ?? null,
          data.location ?? null,
          data.message ?? null,
          data.simulatorData ?? null,
          data.contactPreference ?? null,
          data.utmSource ?? null,
          data.utmMedium ?? null,
          data.utmCampaign ?? null,
          data.gclid ?? null,
        ],
      );
    });
    console.log("[db/createLeadEvent] Evento gravado:", data.eventType);
  } catch (err) {
    console.warn("[db/createLeadEvent] Erro ao gravar evento:", data.eventType, err);
  }
}

// ─── Leads helpers END ───────────────────────────────────────────────────────


// ─── SimulatorOrders ────────────────────────────────���─────────────────────────

let _simulatorOrdersEnsured = false;
// Bump this version number any time new migrations are added so the guard re-runs.
// Esteve em 6 durante as migrações v7 a v11: como cada ALTER é idempotente e o
// guarda reinicia a cada arranque frio, elas acabaram por correr na mesma — mas
// num processo que ficasse quente nunca teriam corrido. Agora acompanha a
// última migração da lista.
// 16 — duas colunas no mesmo dia (02-10-2026): `valorDoClienteComIva` e
// `valorFixoClyon`. Cada uma subiu a versão para 15 sem saber da outra; um
// processo quente que já tivesse corrido a 15 de uma nunca via a outra.
// 17 — `concluidoEm` (08-10-2026), para as quinzenas das comissões.
// 18 — `precoClienteClyon` (08-10-2026), o preço ao cliente de um Trabalho CLYON.
// 19 — `taxaClyon` e `lucroManual` (08-10-2026), a comissão sobre o lucro.
// 21 — `propostaEnviadaEm` (21-10-2026), quando a proposta de um Trabalho
// CLYON foi ao cliente.
// 22 — `motivoTaxaClyon` (25-10-2026), o motivo de uma taxa abaixo do escalão.
// 23 — `anonimizadoEm` (26-10-2026, d32), quando o pedido perdeu os dados de quem o fez.
// 25 — `fontesDaDescricao` (29-10-2026), as fontes de que a descrição se escreve.
// 28 — `escolhaDosParceirosJson` (10-11-2026), a lista que o cliente viu numa mudança e o que escolheu.
// 30 — `valorUnicoCliente` e `valorUnicoEm` (15-11-2026, d39), o valor único ao cliente.
// 36 — `descricaoComContactos` (23-11-2026, d2), a descrição como o cliente a escreveu, com o telefone ou o email que tapámos — só a equipa a vê.
// 31 — `descricaoOriginal`, `linguaDaDescricao` e `descricaoPorTraduzir` (15-11-2026, d46), a descrição sempre em português.
// 37 — `viaturaDaCarga` (30-11-2026, d164), a viatura de uma proposta por carga.
// 38 — `orcamentoTokenExpiraEm` (01-12-2026, d184), o prazo do link de orçamento.
// 40 — `DROP TABLE licoesDaVitoria` (04-12-2026, d213), as lições da Vitória saem.
const MIGRATION_VERSION = 40;
let _migrationVersion = 0;

export async function ensureSimulatorOrdersTable() {
  if (_simulatorOrdersEnsured && _migrationVersion >= MIGRATION_VERSION) return;
  const pool = await getPool();
  if (!pool) return;
  /*
   * As consultas que levam o parceiro ao cliente lêem as confirmações do
   * «verificado» em providers (01-11-2026). Quem as faz chama esta função
   * antes; garantir aqui as colunas, uma vez por instância, impede um
   * «Unknown column» numa instância que ainda não passou pelos profissionais.
   */
  try {
    await ensureProvidersSchema();
  } catch (err) {
    console.error("[ensureSimulatorOrdersTable] providers:", String(err).slice(0, 160));
  }
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS simulatorOrders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      serviceType VARCHAR(80),
      description TEXT,
      filesJson TEXT,
      address TEXT,
      city VARCHAR(120),
      floor VARCHAR(40),
      hasElevator VARCHAR(20),
      parkingDistance VARCHAR(30),
      contactName VARCHAR(120),
      contactPhone VARCHAR(30),
      contactEmail VARCHAR(200),
      urgency VARCHAR(30),
      estimateMin DECIMAL(10,2),
      estimateMax DECIMAL(10,2),
      estimateTotal DECIMAL(10,2),
      estimateJson TEXT,
      distanceKm DECIMAL(8,2),
      distanceText VARCHAR(60),
      status VARCHAR(40) NOT NULL DEFAULT 'pendente',
      priority VARCHAR(20) DEFAULT 'normal',
      notasInternas TEXT,
      precoFinal DECIMAL(10,2),
      precoFinalIva DECIMAL(10,2),
      mensagemCliente TEXT,
      assignedToId INT,
      assignedToName VARCHAR(120),
      assignedAt TIMESTAMP NULL DEFAULT NULL,
      chatJson LONGTEXT,
      historyJson LONGTEXT,
      reviewJson TEXT,
      colaboradorId INT,
      dataAgendada TIMESTAMP NULL DEFAULT NULL,
      viewedAt TIMESTAMP NULL DEFAULT NULL,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  // Migração: adicionar colunas novas se a tabela já existia (sem falhar se já existem)
  const migrations = [
    `ALTER TABLE simulatorOrders MODIFY COLUMN status VARCHAR(40) NOT NULL DEFAULT 'pendente'`,
    // Each ALTER is wrapped in try/catch above — safe to run on every cold start
    `ALTER TABLE simulatorOrders ADD COLUMN priority VARCHAR(20) DEFAULT 'normal'`,
    `ALTER TABLE simulatorOrders ADD COLUMN precoFinalIva DECIMAL(10,2)`,
    `ALTER TABLE simulatorOrders ADD COLUMN mensagemCliente TEXT`,
    `ALTER TABLE simulatorOrders ADD COLUMN assignedToId INT`,
    `ALTER TABLE simulatorOrders ADD COLUMN assignedToName VARCHAR(120)`,
    `ALTER TABLE simulatorOrders ADD COLUMN assignedAt TIMESTAMP NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN chatJson LONGTEXT`,
    `ALTER TABLE simulatorOrders ADD COLUMN historyJson LONGTEXT`,
    `ALTER TABLE simulatorOrders ADD COLUMN reviewJson TEXT`,
    `ALTER TABLE simulatorOrders ADD COLUMN viewedAt TIMESTAMP NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN postalCode VARCHAR(20)`,
    `ALTER TABLE simulatorOrders ADD COLUMN parkingDistance VARCHAR(60)`,
    `ALTER TABLE simulatorOrders ADD COLUMN city VARCHAR(120)`,
    // v3 migrations — rawOrderJson stores full form data (origin/dest for mudanca), acceptedAt tracks when assistant accepted
    `ALTER TABLE simulatorOrders ADD COLUMN rawOrderJson LONGTEXT`,
    `ALTER TABLE simulatorOrders ADD COLUMN acceptedAt TIMESTAMP NULL DEFAULT NULL`,
    // v4 migrations — calendar scheduling fields
    `ALTER TABLE simulatorOrders ADD COLUMN scheduledDate DATE NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN scheduledStartTime VARCHAR(10) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN scheduledEndTime VARCHAR(10) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN calendarEventId VARCHAR(255) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN calendarEventUrl TEXT NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN calendarStatus VARCHAR(30) NULL DEFAULT 'not_scheduled'`,
    `ALTER TABLE simulatorOrders ADD COLUMN calendarNotes TEXT NULL DEFAULT NULL`,
    // v5 migrations — extended analysis JSON (includes externalMarketEstimate, analysisSource, confidence)
    `ALTER TABLE simulatorOrders ADD COLUMN analysisJsonExtended LONGTEXT NULL DEFAULT NULL`,
    // v6 migrations — target Google Calendar identity (which calendar the event was sent to)
    `ALTER TABLE simulatorOrders ADD COLUMN calendarTargetId VARCHAR(255) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN calendarTargetName VARCHAR(255) NULL DEFAULT NULL`,
    // v7 migrations — token de orçamento para página pública de confirmação pelo cliente
    `ALTER TABLE simulatorOrders ADD COLUMN orcamentoToken VARCHAR(64) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN confirmadoPeloCliente TINYINT(1) NULL DEFAULT 0`,
    `ALTER TABLE simulatorOrders ADD COLUMN confirmadoEm TIMESTAMP NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN canceladoPeloCliente TINYINT(1) NULL DEFAULT 0`,
    `ALTER TABLE simulatorOrders ADD COLUMN canceladoPeloClienteEm TIMESTAMP NULL DEFAULT NULL`,
    // v8 migrations — pagamento fixo por trabalho (snapshot do valor em vigor no momento da atribuição)
    `ALTER TABLE simulatorOrders ADD COLUMN valorPagoAssistente DECIMAL(8,2) NULL DEFAULT NULL`,
    // v9 migrations — atribuição a empresa parceira do marketplace (portal do parceiro)
    `ALTER TABLE simulatorOrders ADD COLUMN providerId INT UNSIGNED NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN providerAcceptedAt TIMESTAMP NULL DEFAULT NULL`,
    // v10 migrations — marcações recorrentes (desconto) e avaliação do cliente pós-conclusão
    `ALTER TABLE simulatorOrders ADD COLUMN recurrenceFrequency VARCHAR(20) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN recurringDiscountPercent DECIMAL(5,2) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN clientRating TINYINT NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN clientRatingComment TEXT NULL DEFAULT NULL`,
    // v11 migrations — quando o assistente abriu pela última vez a aba Histórico
    // (usado para contar respostas de cliente por ler e mostrar badge)
    `ALTER TABLE simulatorOrders ADD COLUMN historyReadAt DATETIME NULL DEFAULT NULL`,
    // v12 — plataforma: o cliente passa a dizer quanto quer pagar, e o pedido
    // passa a abrir-se por link. O máximo é privado: ver pedido-valores.ts,
    // que é onde a regra está escrita e testada.
    `ALTER TABLE simulatorOrders ADD COLUMN valorMinimoCliente DECIMAL(10,2) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN valorMaximoCliente DECIMAL(10,2) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN precisaFatura TINYINT(1) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN precisaGuiaTransporte TINYINT(1) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN acessoTokenHash VARCHAR(64) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN acessoTokenExpiraEm DATETIME NULL DEFAULT NULL`,
    // Sem índice, abrir um link obrigava a varrer a tabela inteira a cada
    // visita — e o link é a porta normal de entrada do cliente, não um caso raro.
    `CREATE INDEX idx_simulatorOrders_acessoTokenHash ON simulatorOrders (acessoTokenHash)`,
    // v13 — o mínimo e o máximo dão lugar a UM valor desejado (18-08-2026).
    // As colunas antigas ficam: apagá-las perdia o histórico dos pedidos já
    // criados, e não custam nada onde estão.
    `ALTER TABLE simulatorOrders ADD COLUMN valorDesejadoCliente DECIMAL(10,2) NULL DEFAULT NULL`,
    // O que o numero MEDE: o trabalho todo, ou cada carga.
    //
    // "Temos de ter aqui a opcao de colocar valor por carga ou valor total."
    // Um numero sozinho nao diz o que mede, e numa recolha de entulho "150 EUR"
    // tanto pode ser o trabalho inteiro como cada viagem ao aterro. Ver
    // `base-do-preco.ts`. Por omissao 'total', que e o que todos os pedidos
    // que ja existem sempre quiseram dizer.
    `ALTER TABLE simulatorOrders ADD COLUMN baseDoPreco VARCHAR(10) NULL DEFAULT NULL`,
    // A escolha do cliente ao pedir. Copia-se para cada negociação ao
    // distribuir; é lá que fica congelada. Ver `forma-de-pagamento.ts`.
    `ALTER TABLE simulatorOrders ADD COLUMN formaDePagamento VARCHAR(16) NULL DEFAULT NULL`,
    // O NIF que o cliente quer na factura — 01-10-2026. Com os preços a IVA
    // incluído há factura em todas as vendas; a pergunta passou a ser só esta.
    // É um dado pessoal: sai com o resto ao apagar a conta.
    `ALTER TABLE simulatorOrders ADD COLUMN nifFactura VARCHAR(20) NULL DEFAULT NULL`,
    // O estado em que o pedido estava quando foi cancelado — para o poder
    // repor se tiver sido por engano. Ver `reabrirPedidoCancelado`.
    `ALTER TABLE simulatorOrders ADD COLUMN statusAntesDeCancelar VARCHAR(40) NULL DEFAULT NULL`,
    // v15 — «Quanto conta gastar?» passa a ser COM IVA (decisão do dono,
    // 01-10-2026). O que o cliente escreveu fica aqui, tal e qual; em
    // `valorDesejadoCliente` grava-se o equivalente do profissional. Nula nos
    // pedidos anteriores ao IVA incluído e em todos os que ele não escreveu.
    // Ver `orcamento-do-cliente.ts`.
    `ALTER TABLE simulatorOrders ADD COLUMN valorDoClienteComIva DECIMAL(10,2) NULL DEFAULT NULL`,
    // O valor fixo de um trabalho CLYON — o que o profissional RECEBE. Nulo =
    // um pedido como os outros. Ver `oferta-clyon.ts` (02-10-2026).
    `ALTER TABLE simulatorOrders ADD COLUMN valorFixoClyon DECIMAL(10,2) NULL DEFAULT NULL`,
    // v17 — QUANDO FICOU CONCLUÍDO (08-10-2026). As comissões dos assistentes
    // contam-se por quinzenas, pelo dia da conclusão; o `updatedAt` mexe com
    // qualquer edição e fazia um trabalho saltar de período. Nula nos que já
    // estavam concluídos: aí vale a confirmação da negociação, ou o `updatedAt`.
    `ALTER TABLE simulatorOrders ADD COLUMN concluidoEm DATETIME NULL DEFAULT NULL`,
    // …e os que já estavam concluídos ganham-na AGORA, uma vez: a confirmação
    // da negociação, ou a última mexida até hoje. Sem isto, a data deles era
    // o `updatedAt`, que anda com qualquer edição — um trabalho de 10/09
    // mexido a 20/10 passava a contar na quinzena de 20/10. `updatedAt =
    // o.updatedAt` impede o ON UPDATE de o pôr a agora. Idempotente: só toca
    // em concluídos ainda sem data.
    `UPDATE simulatorOrders o
       LEFT JOIN (
         SELECT pedidoId, MAX(confirmadoEm) AS confirmadoEm
           FROM negociacoes
          WHERE confirmadoEm IS NOT NULL
          GROUP BY pedidoId
       ) n ON n.pedidoId = o.id
        SET o.concluidoEm = COALESCE(n.confirmadoEm, o.updatedAt), o.updatedAt = o.updatedAt
      WHERE o.status = 'concluido' AND o.concluidoEm IS NULL`,
    // v18 — O PREÇO AO CLIENTE DE UM TRABALHO CLYON, sem IVA (08-10-2026).
    // O valor fixo é o que o profissional recebe; o que o cliente paga era
    // combinado «por fora» e não ficava em lado nenhum. A comissão da sócia
    // conta-se sobre ele: «os valores negociados menos o IVA, 11 % desses
    // valores». Ver `comissoesPorPeriodo` em assistentes.ts.
    `ALTER TABLE simulatorOrders ADD COLUMN precoClienteClyon DECIMAL(10,2) NULL DEFAULT NULL`,
    // v19 — A TAXA DE UM TRABALHO CLYON, 0,10 / 0,15 / 0,20 (08-10-2026): o valor
    // passa a ser o preço ao cliente, sem IVA, e o profissional recebe o valor
    // menos a taxa. Nula nos antigos, em que o valor era o que ele recebia.
    `ALTER TABLE simulatorOrders ADD COLUMN taxaClyon DECIMAL(5,4) NULL DEFAULT NULL`,
    // …e o LUCRO escrito à mão, num trabalho fechado sem negociação: a comissão
    // da sócia é sobre o lucro, e aí não há outra fonte para ele.
    `ALTER TABLE simulatorOrders ADD COLUMN lucroManual DECIMAL(10,2) NULL DEFAULT NULL`,
    // v20 — A DATA DA CONCLUSÃO CORRIGIDA À MÃO (14-10-2026). Os concluídos
    // antes de 08-10 sem negociação ficaram com a data da última mexida; quem
    // souber o dia certo corrige-o no painel das comissões, e esta marca diz
    // que a data deixou de ser uma estimativa. Ver `definirDataDeConclusao`.
    `ALTER TABLE simulatorOrders ADD COLUMN concluidoEmManual TINYINT(1) NULL DEFAULT NULL`,
    // v21 — QUANDO A PROPOSTA FOI AO CLIENTE (21-10-2026). Num Trabalho CLYON,
    // depois de «Enviar proposta ao cliente» ou «Enviar pela CLYON» a vez é
    // do cliente: o pedido sai de «Precisa de si» e vai para «A aguardar
    // cliente». Volta a nulo quando o valor ou o preço mudam — a proposta
    // que ele tem deixou de ser a certa. Ver `blocoNaMesaDoTrabalho`.
    `ALTER TABLE simulatorOrders ADD COLUMN propostaEnviadaEm DATETIME NULL DEFAULT NULL`,
    // v24 — O CLIENTE ACEITOU O PREÇO DA CLYON (28-10-2026, S7): o «Aceito este
    // preço» da app de cliente. Volta a nulo quando o valor ou o preço mudam,
    // com a `propostaEnviadaEm`. Ver `aceitarPrecoClyon`.
    `ALTER TABLE simulatorOrders ADD COLUMN precoAceiteEm DATETIME NULL DEFAULT NULL`,
    // v22 — O MOTIVO DE UMA TAXA ABAIXO DO ESCALÃO (25-10-2026, d18). Quem
    // escolhe à mão uma taxa abaixo da do escalão escreve porquê; sem ele não
    // se grava. Nulo por omissão: nos de antes, e quando a taxa não fica abaixo.
    // Ver `lerMotivoDaTaxa` em oferta-clyon.ts.
    `ALTER TABLE simulatorOrders ADD COLUMN motivoTaxaClyon VARCHAR(300) NULL DEFAULT NULL`,
    // v23 — QUANDO O PEDIDO FOI ANONIMIZADO (26-10-2026, d32). Um pedido com
    // trabalho, 90 dias depois de fechado, perde o nome (fica o primeiro), o
    // telefone, o email, a morada, a descrição e as fotografias; a linha fica.
    // Nula em todos até o dono ligar as regras novas. Ver
    // `regras-novas-da-retencao.ts`.
    `ALTER TABLE simulatorOrders ADD COLUMN anonimizadoEm DATETIME NULL DEFAULT NULL`,
    // v25 — AS FONTES DA DESCRIÇÃO (29-10-2026). O texto da equipa, o que o
    // cliente disse e a Vitória juntou, o que se viu nas fotografias — à
    // parte, em JSON, para a descrição se escrever sempre a partir delas e
    // nunca a partir do texto já escrito (sem blocos repetidos, sem deriva).
    // Nula nos pedidos de antes: nascem da descrição que têm, na primeira vez
    // que mudarem. Ver `fontes-da-descricao.ts`.
    `ALTER TABLE simulatorOrders ADD COLUMN fontesDaDescricao LONGTEXT NULL DEFAULT NULL`,
    // v26 — JUNTAR À CONTA UM PEDIDO SEM EMAIL, SÓ COM A MESA (29-10-2026, achado alto
    // da Segurança, R13). Quem tem o link de um pedido do WhatsApp pedia para o juntar
    // à conta dele e ficava logo com a morada completa. Agora o pedido fica à espera
    // da Mesa (`juntarAContaPedidoPor`, o email que o pediu) e só a equipa o liga;
    // `contaJuntadaEm` marca os ligados assim, para «Desligar da conta».
    `ALTER TABLE simulatorOrders ADD COLUMN juntarAContaPedidoPor VARCHAR(200) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN juntarAContaPedidoEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN contaJuntadaEm DATETIME NULL DEFAULT NULL`,
    // v27 — O PEDIDO PELO LINK, SEM CONTA (29-10-2026, S16/S17): o corte das sessões
    // de convidado, o código de junção por WhatsApp (resumo, prazo, tentativas), a
    // alteração à espera da Mesa e os pormenores escritos pelo cliente, à parte.
    `ALTER TABLE simulatorOrders ADD COLUMN convidadosDesde DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN juntarCodigoHash CHAR(64) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN juntarCodigoExpiraEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN juntarCodigoTentativas INT NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN alteracaoPendenteJson LONGTEXT NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN alteracaoPendenteEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN pormenoresDoCliente LONGTEXT NULL DEFAULT NULL`,
    // v28 — A ESCOLHA DOS PARCEIROS NUMA MUDANÇA (10-11-2026): os cartões que o
    // cliente viu (preços, horas, km, estimativas), a equipa e quem escolheu — a
    // prova do que lhe foi mostrado. Ver lista-de-parceiros-da-mudanca.ts.
    `ALTER TABLE simulatorOrders ADD COLUMN escolhaDosParceirosJson LONGTEXT NULL DEFAULT NULL`,
    // v29 — O PERCURSO DE UMA MUDANÇA (11-11-2026): km, minutos e o traçado do
    // Routes, guardados uma vez para o mapa não pagar duas chamadas. Ver
    // mapa-do-percurso.ts.
    `ALTER TABLE simulatorOrders ADD COLUMN percursoJson MEDIUMTEXT NULL DEFAULT NULL`,
    // v30 — O VALOR ÚNICO AO CLIENTE (15-11-2026, d39). Numa negociação com
    // várias propostas, a CLYON manda-lhe um valor só, sem nomes; as propostas
    // continuam vivas e a CLYON escolhe o parceiro. Sem IVA, como o valor fixo.
    // Nulo em todos os outros pedidos. Ver `valor-unico.ts`.
    `ALTER TABLE simulatorOrders ADD COLUMN valorUnicoCliente DECIMAL(10,2) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN valorUnicoEm DATETIME NULL DEFAULT NULL`,
    // v31 — A DESCRIÇÃO SEMPRE EM PORTUGUÊS (15-11-2026, d46). O texto como o
    // cliente o escreveu noutra língua fica aqui, à parte, com a língua; a
    // descrição é a traduzida. «Por traduzir» quando o tradutor falhou — a
    // equipa vê-o no pedido. Nulos nos pedidos em português e nos de antes.
    // Ver `descricao-em-portugues.ts`.
    `ALTER TABLE simulatorOrders ADD COLUMN descricaoOriginal LONGTEXT NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN linguaDaDescricao VARCHAR(5) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN descricaoPorTraduzir TINYINT(1) NULL DEFAULT NULL`,
    // v32 — O MOTIVO DE CANCELAR OU ARQUIVAR (16-11-2026, d54). Uma chave de
    // `MOTIVOS_DO_FECHO` (motivo-do-fecho.ts), quando, e — com «Preço» — quanto
    // o cliente queria pagar. Aditivo: nulos em todos os pedidos de antes.
    `ALTER TABLE simulatorOrders ADD COLUMN motivoDoFecho VARCHAR(30) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN motivoDoFechoEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN quantoQueriaPagar DECIMAL(10,2) NULL DEFAULT NULL`,
    // v33 — O CUSTO REAL DO TRABALHO (16-11-2026, d61 fase a, modo sombra). O que
    // custo-do-trabalho.ts calcula depois de o pedido ser gravado: km, portagens,
    // pessoas × horas, deposição, saída, o preço do motor e a grelha. Só para a
    // Mesa e para aprender; o cliente não o vê. Nulo nos pedidos de antes.
    `ALTER TABLE simulatorOrders ADD COLUMN custoJson LONGTEXT NULL DEFAULT NULL`,
    // v34 — UM TRABALHO EM VÁRIOS DIAS (18-11-2026, d64). A lista dos dias (início
    // em Lisboa, cargas previstas e feitas por dia); nula com um dia só, que é o
    // `dataAgendada` de sempre. Ver varios-dias.ts.
    `ALTER TABLE simulatorOrders ADD COLUMN diasDoTrabalhoJson TEXT NULL DEFAULT NULL`,
    // v35 — O REGISTO REAL (18-11-2026, d67): por dia, o início e o fim reais e a
    // pausa total; o plano fica em dataAgendada / diasDoTrabalhoJson. Ver registo-real.ts.
    `ALTER TABLE simulatorOrders ADD COLUMN registoRealJson TEXT NULL DEFAULT NULL`,
    // v36 — OS CONTACTOS NA DESCRIÇÃO (23-11-2026, d2). A descrição que o cliente
    // escreve passa pelo filtro de contactos (`filtro-de-contactos.ts`); o que ele
    // escreveu, com o telefone ou o email, fica aqui — só a equipa o vê, e o
    // parceiro contratado. Nulo quando nada foi tapado e nos pedidos de antes.
    `ALTER TABLE simulatorOrders ADD COLUMN descricaoComContactos LONGTEXT NULL DEFAULT NULL`,
    // v37 — A VIATURA DA CARGA (30-11-2026, d164). Numa proposta por carga, a
    // viatura que a equipa escolheu (`viaturas.ts`: carrinha_10m3,
    // carrinha_16m3, camiao_19_22m3). Nula nos de antes: aí vale a do valor.
    `ALTER TABLE simulatorOrders ADD COLUMN viaturaDaCarga VARCHAR(20) NULL DEFAULT NULL`,
    // v38 — O LINK DE ORÇAMENTO COM PRAZO (01-12-2026, d184). Com prazo, a
    // coluna `orcamentoToken` guarda o resumo sha-256 do token, não o token.
    // Nulo = um token antigo, em claro (ver `migrarTokensDeOrcamentoAntigos`).
    `ALTER TABLE simulatorOrders ADD COLUMN orcamentoTokenExpiraEm DATETIME NULL DEFAULT NULL`,
    // v39 — O SEGUNDO CONTACTO (04-12-2026, d211). Opcional, nome e telefone
    // de outra pessoa a contactar no dia (`segundo-contacto.ts`). Visto por
    // quem vê o telefone do cliente; nunca recebe mensagens automáticas.
    `ALTER TABLE simulatorOrders ADD COLUMN segundoContactoNome VARCHAR(120) NULL DEFAULT NULL`,
    `ALTER TABLE simulatorOrders ADD COLUMN segundoContactoTelefone VARCHAR(40) NULL DEFAULT NULL`,
    // v40 — AS LIÇÕES DA VITÓRIA SAEM (04-12-2026, d213). A Vitória responde pelo
    // agente e pelo que o site diz; as lições acabaram, por ordem do dono, sem
    // cópia. Só esta tabela: as passagens das rotinas ficam.
    `DROP TABLE IF EXISTS licoesDaVitoria`,
    // Os pedidos que já existem passam a ter o valor desejado igual ao que
    // pediram como mínimo — era esse o número que o profissional via.
    `UPDATE simulatorOrders SET valorDesejadoCliente = valorMinimoCliente
      WHERE valorDesejadoCliente IS NULL AND valorMinimoCliente IS NOT NULL`,
  ];
  await correrMigracoes(pool, "simulatorOrders", migrations, "simulatorOrders");
  _simulatorOrdersEnsured = true;
  _migrationVersion = MIGRATION_VERSION;
}

export async function createSimulatorOrder(data: InsertSimulatorOrder): Promise<number> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  /*
   * A DESCRIÇÃO EM PORTUGUÊS — 15-11-2026 (d46). Todos os pedidos nascem aqui
   * (o simulador, o formulário da inicial, o backoffice, a Vitória): o que
   * vier noutra língua traduz-se antes de gravar, e o original fica à parte.
   * Quem já a traduziu (a Vitória) manda `linguaDaDescricao` — não se repete.
   */
  let porTraduzir: string | null = null;
  if (typeof data.description === "string" && data.description.trim() && data.linguaDaDescricao === undefined) {
    const { descricaoEmPortugues } = await import("./descricao-em-portugues");
    const t = await descricaoEmPortugues(data.description);
    if (t.original != null) {
      data = {
        ...data,
        description: t.descricao,
        descricaoOriginal: t.original,
        linguaDaDescricao: t.lingua,
        descricaoPorTraduzir: t.porTraduzir ? 1 : 0,
      };
      if (t.porTraduzir) porTraduzir = t.motivo ?? "o tradutor não respondeu";
    }
  }
  /*
   * OS CONTACTOS FICAM FORA DA DESCRIÇÃO — d2 (23-11-2026). Um telefone ou um
   * email escrito na descrição chegava a todos os parceiros da zona antes de o
   * cliente escolher: o negócio fechava-se por fora, sem registo. Passa pelo
   * mesmo filtro das conversas; o que o cliente escreveu fica à parte
   * (`descricaoComContactos`), só para a equipa e para o parceiro contratado.
   */
  if (typeof data.description === "string" && data.description.trim()) {
    const f = descricaoSemContactos(data.description);
    if (f.descricaoComContactos) data = { ...data, description: f.description, descricaoComContactos: f.descricaoComContactos };
  }
  /*
   * A DISTÂNCIA À BASE FICA GRAVADA — d128 (25-11-2026). A da morada, ou a da
   * ORIGEM numa mudança (a coluna `distanceKm` de uma mudança é o percurso),
   * em `rawOrderJson.kmDaBase`: é a que decide o «fora da zona» (fora-da-zona.ts).
   * Sem coordenadas nem medida, não se grava nada.
   */
  if (typeof data.rawOrderJson === "string" && data.rawOrderJson.trim().startsWith("{")) {
    try {
      const { kmDaBaseDoPedido, BASE_DA_ZONA } = await import("./fora-da-zona");
      const raw = JSON.parse(data.rawOrderJson) as Record<string, unknown>;
      const base = {
        lat: Number(process.env.CLYON_BASE_LAT) || BASE_DA_ZONA.lat,
        lng: Number(process.env.CLYON_BASE_LNG) || BASE_DA_ZONA.lng,
      };
      const km = kmDaBaseDoPedido(typeof data.serviceType === "string" ? data.serviceType : null, raw, base);
      if (km) data = { ...data, rawOrderJson: JSON.stringify({ ...raw, kmDaBase: km }) };
    } catch {
      /* sem a distância, grava-se na mesma */
    }
  }
  const cols = Object.keys(data).filter((k) => (data as Record<string, unknown>)[k] !== undefined);
  const vals = cols.map((k) => (data as Record<string, unknown>)[k]);
  const placeholders = cols.map(() => "?").join(", ");
  const sql = `INSERT INTO simulatorOrders (${cols.join(", ")}) VALUES (${placeholders})`;
  const [result] = await pool.execute(sql, vals as ExecuteValues[]) as any[];
  const insertId = result.insertId ?? 0;
  /*
   * O CUSTO REAL (d61, modo sombra): calcula-se e grava-se DEPOIS, fora do
   * caminho de quem pediu — nunca o faz esperar, nunca faz o pedido falhar.
   */
  if (insertId) {
    void import("./custo-do-trabalho-no-servidor")
      .then((m) => m.agendarOCustoDoTrabalho(insertId))
      .catch((e) => console.error("[custo do trabalho] não agendei:", e instanceof Error ? e.message : e));
  }
  if (porTraduzir && insertId) {
    await appendOrderHistory(insertId, {
      type: "created",
      by: null,
      message: `A descrição veio noutra língua e ficou POR TRADUZIR (o tradutor falhou: ${porTraduzir.slice(0, 160)}). Traduza-a antes de a enviar aos parceiros.`,
    }).catch(() => {});
  }
  return insertId;
}

export async function getAllSimulatorOrders(filters?: {
  status?: string;
  search?: string;
}): Promise<SimulatorOrder[]> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) {
    console.error("[v0] getAllSimulatorOrders: ❌ Pool indisponível!");
    return [];
  }
  const conditions: string[] = [];
  const params: ExecuteValues[] = [];
  
  // Handle special filters
  if (filters?.status === "sem_assistente") {
    conditions.push("(assignedToId IS NULL OR assignedToId = 0) AND status NOT IN ('cancelado','confirmado','concluido','arquivado')");
  } else if (filters?.status === "pendente") {
    // "Novos" = any status but NOT viewed yet (viewedAt IS NULL)
    conditions.push("viewedAt IS NULL AND status != 'arquivado'");
  } else if (filters?.status) {
    conditions.push("status = ?");
    params.push(filters.status);
  } else {
    // Vista por defeito ("todos os status activos"): exclui pedidos arquivados
    conditions.push("status != 'arquivado'");
  }
  
  if (filters?.search) {
    /*
     * «#450» OU «450» É TAMBÉM O NÚMERO DO PEDIDO — 17-10-2026. A procura em
     * todo o lado (`procurar-em-todo-o-lado.ts`) traz aqui com «#450», e esta
     * lista só procurava no nome, no telefone, na morada e na descrição.
     */
    /*
     * UM TELEFONE, UM NIF — d79 (20-11-2026), a barra única do backoffice.
     * «+351 912 345 678», «912.345.678» e «912345678» são o mesmo telemóvel:
     * comparam-se os dígitos, sem o indicativo. O NIF da fatura também.
     */
    const digitos = digitosDoTermo(filters.search);
    const numero = /^#?\s*(\d{1,9})$/.exec(filters.search.trim());
    const SO_DIGITOS = "REPLACE(REPLACE(REPLACE(REPLACE(contactPhone, ' ', ''), '.', ''), '-', ''), '+', '')";
    if (digitos) {
      conditions.push(`(id = ? OR ${SO_DIGITOS} LIKE ? OR nifFactura LIKE ?)`);
      params.push(Number(digitos), `%${digitos}%`, `%${digitos}%`);
    } else if (numero) {
      conditions.push("(id = ? OR contactName LIKE ? OR contactPhone LIKE ? OR address LIKE ? OR description LIKE ?)");
      const s = `%${numero[1]}%`;
      params.push(Number(numero[1]), s, s, s, s);
    } else {
      // Também o email, a localidade e o código postal (d79).
      conditions.push(
        "(contactName LIKE ? OR contactPhone LIKE ? OR address LIKE ? OR description LIKE ? OR contactEmail LIKE ? OR city LIKE ? OR postalCode LIKE ?)",
      );
      const s = `%${filters.search}%`;
      params.push(s, s, s, s, s, s, s);
    }
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  // Só os campos que a lista mostra — os JSON grandes (chatHistory, estimate)
  // ficam de fora de propósito, que é o que mantém o ecrã rápido.
  //
  // ⚠️ MAS FALTAVAM QUATRO QUE A LISTA USA, e o ecrã mentia sem dar erro:
  //
  //   rawOrderJson  → a coluna Origem dizia "Simulador" a TODOS os pedidos,
  //                   incluindo os que vieram do formulário de contactos
  //   city          → a coluna Localidade estava sempre a "—"
  //   urgency       → a coluna Urgência estava sempre a "—"
  //   viewedAt      → o filtro "Novos" é `!viewedAt` no cliente; sem o campo,
  //                   TODOS os pedidos passavam por novos
  //
  // O rawOrderJson não vem inteiro: só se extrai dele o slug da origem, em
  // SQL. Trazer o JSON completo de 100 pedidos para mostrar uma etiqueta era
  // desfazer a optimização para resolver o sintoma.
  const [rows] = await pool.execute(
    `SELECT id, contactName, contactPhone, address, serviceType, status, precoFinal, estimateTotal,
            createdAt, dataAgendada, assignedToId, assignedToName, priority,
            city, urgency, viewedAt,
            CASE WHEN JSON_VALID(rawOrderJson) THEN COALESCE(
              JSON_UNQUOTE(JSON_EXTRACT(rawOrderJson, '$.origemPedido')),
              JSON_UNQUOTE(JSON_EXTRACT(rawOrderJson, '$._source')),
              JSON_UNQUOTE(JSON_EXTRACT(rawOrderJson, '$.source'))
            ) ELSE NULL END AS origemSlug
     FROM simulatorOrders ${where} ORDER BY id DESC LIMIT 100`,
    params,
  ) as any[];
  const result = rows as SimulatorOrder[];
  return result;
}

export async function getSimulatorOrderById(id: number): Promise<SimulatorOrder | undefined> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = await pool.execute("SELECT * FROM simulatorOrders WHERE id = ? LIMIT 1", [id]) as any[];
  return (rows as SimulatorOrder[])[0];
}

/**
 * Procura o pedido a que um link de acesso corresponde.
 *
 * Procura-se pelo *hash* porque é isso que está gravado — o token em claro
 * existe só dentro do link que o cliente recebeu. Quem calcula o hash é o
 * chamador, com `hashDeToken`, e é ele que verifica a validade com
 * `verificarTokenDeAcesso`: aqui só se faz a leitura.
 */
export async function getSimulatorOrderByAcessoTokenHash(
  hash: string,
): Promise<SimulatorOrder | undefined> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = await pool.execute(
    "SELECT * FROM simulatorOrders WHERE acessoTokenHash = ? LIMIT 1",
    [hash],
  ) as any[];
  const actual = (rows as SimulatorOrder[])[0];
  if (actual) return actual;
  /*
   * d161: UMA LIGAÇÃO ANTERIOR DO MESMO PEDIDO. O pedido sai com o resumo e o
   * prazo DESSA ligação no lugar dos da actual — assim quem chama confere-a
   * com `verificarTokenDeAcesso` como sempre, e o prazo que conta é o dela.
   * Só enquanto o pedido tem ligação (um pedido anonimizado perde todas: a
   * coluna fica a NULL) — o fechado ou cancelado decide-o quem chama
   * (`ligacaoDoPedidoValida`), para mostrar a mensagem certa.
   */
  try {
    await tabelaDasLigacoesAnteriores(pool);
    const [antigas] = await pool.execute(
      `SELECT o.*, l.hash AS hashDaLigacaoAnterior, l.expiraEm AS prazoDaLigacaoAnterior
         FROM ligacoesAnterioresDoPedido l
         JOIN simulatorOrders o ON o.id = l.pedidoId
        WHERE l.hash = ? AND o.acessoTokenHash IS NOT NULL
        LIMIT 1`,
      [hash],
    ) as any[];
    const a = (antigas as Array<Record<string, unknown>>)[0];
    if (!a) return undefined;
    const { pedidoPelaLigacaoAnterior } = await import("./ligacoes-do-pedido");
    return pedidoPelaLigacaoAnterior(a) as unknown as SimulatorOrder;
  } catch (e) {
    console.error("[ligacoes-do-pedido] não li as ligações anteriores:", e instanceof Error ? e.message : e);
    return undefined;
  }
}

export async function markOrderAsViewed(id: number): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    "UPDATE simulatorOrders SET viewedAt = CURRENT_TIMESTAMP WHERE id = ? AND viewedAt IS NULL",
    [id]
  );
}

/**
 * A DESCRIÇÃO E AS FONTES DE QUE ELA SE ESCREVE — 29-10-2026. Fora da lista
 * do PATCH genérico de propósito: as fontes só as escreve quem as sabe ler
 * (`descricao-do-pedido-na-base.ts` e a rota de editar o pedido). Com
 * `descricaoAntes`, só grava se a descrição ainda for essa — quem escreveu
 * entretanto (a equipa, outra mensagem) não é apagado. Devolve se gravou.
 */
export async function gravarDescricaoEFontes(
  id: number,
  descricao: string | undefined,
  fontesJson: string,
  descricaoAntes?: string | null,
  /** A tradução da d46: o original (se havia outra língua), a língua e o «por traduzir». */
  traducao?: { original: string | null; lingua: string | null; porTraduzir: boolean },
): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  let sets = descricao !== undefined ? "description = ?, fontesDaDescricao = ?" : "fontesDaDescricao = ?";
  const vals: ExecuteValues[] = descricao !== undefined ? [descricao, fontesJson] : [fontesJson];
  if (descricao !== undefined && traducao) {
    // O original só muda quando há um novo noutra língua; o «por traduzir» acompanha sempre a descrição.
    sets += ", descricaoPorTraduzir = ?";
    vals.push(traducao.porTraduzir ? 1 : 0);
    if (traducao.original != null) {
      sets += ", descricaoOriginal = ?, linguaDaDescricao = ?";
      vals.push(traducao.original, traducao.lingua);
    }
  }
  let onde = "id = ?";
  vals.push(id);
  if (descricaoAntes !== undefined) {
    onde += " AND COALESCE(description, '') = ?";
    vals.push(descricaoAntes ?? "");
  }
  const [r] = (await pool.execute(`UPDATE simulatorOrders SET ${sets} WHERE ${onde}`, vals)) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0) > 0;
}

/**
 * Colunas de simulatorOrders que o backoffice pode escrever.
 *
 * Gerada a partir do tipo aceite por updateSimulatorOrder — se um campo for
 * acrescentado ao tipo tem de ser acrescentado aqui, de propósito: é esta
 * lista, e não o corpo do pedido, que decide o que entra no SQL.
 */
const COLUNAS_PEDIDO_EDITAVEIS = new Set<string>([
  "status", "priority", "notasInternas", "precoFinal", "precoFinalIva", "mensagemCliente",
  "colaboradorId", "dataAgendada", "assignedToId", "assignedToName", "assignedAt", "serviceType",
  "description", "contactName", "contactPhone", "contactEmail", "address", "city",
  // d211: o segundo contacto, opcional.
  "segundoContactoNome", "segundoContactoTelefone",
  "postalCode", "floor", "hasElevator", "parkingDistance", "urgency", "rawOrderJson",
  "acceptedAt", "scheduledDate", "scheduledStartTime", "scheduledEndTime", "calendarEventId", "calendarEventUrl",
  "calendarStatus", "calendarNotes", "analysisJsonExtended", "calendarTargetId", "calendarTargetName", "recurrenceFrequency",
  "recurringDiscountPercent", "clientRating", "clientRatingComment", "historyReadAt",
  // Os tres da plataforma. Faltavam, e o editor mandava-os na mesma: a lista
  // ignora o que nao conhece EM SILENCIO, e o `as Parameters<...>` no editor
  // calava o TypeScript. Resultado: gravar o pedido #228 com 30 EUR deixava
  // 121,43 na base, a fotografia anexada evaporava-se e a caixa da fatura nao
  // guardava. O ecra dava o pedido por actualizado e nao era verdade.
  "valorDesejadoCliente", "precisaFatura", "filesJson", "baseDoPreco",
  // A forma de pagamento. Sem isto aqui, o editor do backoffice mandava-a e
  // a lista ignorava-a em silêncio — exactamente o que aconteceu ao #228.
  "formaDePagamento",
]);

export async function updateSimulatorOrder(
  id: number,
  data: Partial<{
    status: string;
    priority: string;
    notasInternas: string | null;
    precoFinal: string | null;
    precoFinalIva: string | null;
    mensagemCliente: string | null;
    colaboradorId: number;
    // Date TAMBEM: o editor manda um Date e o driver sabe grava-lo. O tipo e
    // que dizia so string, e o molde do editor engolia o erro.
    dataAgendada: Date | string | null;
    assignedToId: number | null;
    assignedToName: string | null;
    assignedAt: string | null;
    serviceType: string | null;
    description: string | null;
    contactName: string | null;
    contactPhone: string | null;
    contactEmail: string | null;
    /** d211: o segundo contacto, opcional (`segundo-contacto.ts`). */
    segundoContactoNome: string | null;
    segundoContactoTelefone: string | null;
    address: string | null;
    city: string | null;
    postalCode: string | null;
    floor: string | null;
    hasElevator: string | null;
    parkingDistance: string | null;
    urgency: string | null;
    /** "total" ou "carga" — o que o valor MEDE. Ver `base-do-preco.ts`. */
    baseDoPreco: string | null;
    rawOrderJson: string | null;
    acceptedAt: Date | string | null;
    scheduledDate: string | null;
    scheduledStartTime: string | null;
    scheduledEndTime: string | null;
    calendarEventId: string | null;
    calendarEventUrl: string | null;
    calendarStatus: string | null;
    calendarNotes: string | null;
    analysisJsonExtended: string | null;
    calendarTargetId: string | null;
    calendarTargetName: string | null;
    recurrenceFrequency: string | null;
    recurringDiscountPercent: number | null;
    clientRating: number | null;
    clientRatingComment: string | null;
    historyReadAt: string | null;
    valorDesejadoCliente: string | null;
    precisaFatura: number;
    filesJson: string | null;
    formaDePagamento: string | null;
  }>,
  /** d94: o motivo que vai na notificação aos profissionais, quando o pedido passa a cancelado/arquivado. */
  opcoesDoFim: { motivo?: string | null; porQuem?: "cliente" | "clyon"; chaveDoMotivo?: string | null; clienteJaAvisado?: boolean } = {},
) {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  // Capturar estado + contacto ANTES da atualização, para saber se o estado
  // mudou e a quem notificar.
  let prevForNotify:
    | { status: string; contactEmail: string | null; contactName: string | null; serviceType: string | null }
    | null = null;
  if (data.status !== undefined) {
    const [prevRows] = (await pool.execute(
      "SELECT status, contactEmail, contactName, serviceType FROM simulatorOrders WHERE id = ? LIMIT 1",
      [id],
    )) as [Array<{ status: string; contactEmail: string | null; contactName: string | null; serviceType: string | null }>, unknown];
    prevForNotify = prevRows[0] ?? null;
  }

  // ⚠️ As chaves deste objeto vão para a LISTA DE COLUNAS do SQL, e uma
  // consulta preparada parametriza valores, não identificadores. Como o
  // PATCH de /api/admin/pedidos faz `const { id, ...fields } = body` e passa
  // isto diretamente, os nomes das colunas vinham do corpo do pedido: uma
  // chave como `status = 'x', outraColuna` acrescentava SQL à instrução.
  //
  // Só um administrador autenticado lá chegava — mas o updateColaborador,
  // logo acima neste ficheiro, já filtra por lista de permitidos, e não há
  // razão para este ser a excepção. Uma coluna que não esteja na lista é
  // ignorada em silêncio, como já acontecia com campos desconhecidos.
  const entries = Object.entries(data).filter(
    ([k, v]) => v !== undefined && COLUNAS_PEDIDO_EDITAVEIS.has(k),
  );
  if (!entries.length) return;
  /*
   * O DIA EM QUE FICOU CONCLUÍDO — 08-10-2026. Só na passagem a «concluído»:
   * guardar outra vez um pedido já concluído não lhe muda a data. Vai antes
   * do `status` porque o MySQL avalia as atribuições da esquerda para a
   * direita, e aí o `status` ainda é o de antes.
   */
  const quandoConcluiu =
    data.status === "concluido" ? "concluidoEm = IF(status = 'concluido', concluidoEm, NOW()), " : "";
  const sets = quandoConcluiu + entries.map(([k]) => `${k} = ?`).join(", ");
  const vals = [...entries.map(([, v]) => v), id];
  await pool.execute(`UPDATE simulatorOrders SET ${sets} WHERE id = ?`, vals);

  // Cancelado, arquivado ou rejeitado: os pagamentos abertos fecham (02-11-2026).
  if (data.status && ["cancelado", "arquivado", "rejeitado"].includes(data.status)) {
    await fecharPagamentosAbertosDoPedido(id, data.status);
  }

  /*
   * ARQUIVAR, CANCELAR OU REJEITAR TIRA O PEDIDO DOS PROFISSIONAIS — 08-10-2026.
   *
   * O «Arquivar» do backoffice e o estado mudado no pedido vêm todos por
   * aqui, do administrador ou de um assistente. Mudavam a palavra e mais
   * nada: o #418, que o cliente desistiu, continuava atribuído ao
   * profissional. E ao sair do arquivo, volta tudo como estava. Uma falha
   * aqui não desfaz a mudança: o painel do profissional já lê o pedido
   * arrumado como perdido (`negociacoesDoProfissional`).
   */
  /*
   * PELA FUNÇÃO ÚNICA DO FIM DO PEDIDO — d94 (23-11-2026): fecha as que estavam
   * por fazer (como antes) e deixa a cada profissional envolvido a notificação
   * («Pedido #N arquivado — motivo», «Pedido #N cancelado — motivo»). Ao sair
   * do arquivo, as notificações esquecem-se: um fim a seguir volta a avisar.
   */
  if (data.status !== undefined && prevForNotify && data.status !== prevForNotify.status) {
    const antes = pedidoArrumado(prevForNotify.status);
    const depois = pedidoArrumado(data.status);
    try {
      const fimNaBase = await import("./fim-do-pedido-na-base");
      if (depois && !antes) {
        await fimNaBase.fimDoPedido(id, {
          fim: data.status === "cancelado" ? "cancelado" : "arquivado",
          como: "por_fazer",
          motivo: opcoesDoFim.motivo ?? null,
          // d203: num cancelamento, os avisos ao cliente e ao contratado saem daqui (`avisarTodosDoCancelamento`).
          porQuem: opcoesDoFim.porQuem ?? "clyon",
          chaveDoMotivo: opcoesDoFim.chaveDoMotivo ?? null,
          clienteJaAvisado: opcoesDoFim.clienteJaAvisado,
        });
      } else if (antes && !depois) {
        await reabrirNegociacoesDeUmPedidoArrumado(id);
        await fimNaBase.esquecerFimDoPedido(id);
      }
    } catch (e) {
      console.error("[updateSimulatorOrder] negociações do pedido arrumado:", e);
    }
  }

  // Notificar o cliente por email quando o estado muda de facto — assíncrono,
  // respeita a preferência notifOrderStatus e nunca bloqueia a atualização.
  if (data.status !== undefined && prevForNotify && data.status !== prevForNotify.status) {
    const to = prevForNotify.contactEmail;
    const newStatus = data.status;
    if (to) {
      (async () => {
        const { statusTriggersEmail, sendOrderStatusEmail } = await import("@/lib/email-status");
        if (!statusTriggersEmail(newStatus)) return;
        // d203: o cancelado avisa pela função única (`avisarTodosDoCancelamento`, chamada por `fimDoPedido`) — sem duplicados.
        if (newStatus === "cancelado") return;
        // Opt-out explícito: só não envia se existir um utilizador com a preferência desligada.
        const [uRows] = (await pool.execute(
          "SELECT notifOrderStatus FROM users WHERE LOWER(TRIM(email)) = LOWER(TRIM(?)) LIMIT 1",
          [to],
        )) as [Array<{ notifOrderStatus: number }>, unknown];
        if (uRows[0] && Number(uRows[0].notifOrderStatus) === 0) return;

        // Email
        await sendOrderStatusEmail({
          to,
          clienteName: prevForNotify!.contactName,
          serviceType: prevForNotify!.serviceType,
          orderId: id,
          status: newStatus,
        });

        // Web Push (navegador) — para os mesmos estados relevantes ao cliente.
        const { sendPushToUser } = await import("@/lib/webpush");
        const { STATUS_PUSH } = await import("@/lib/email-status");
        const push = STATUS_PUSH[newStatus];
        if (push) {
          await sendPushToUser(to, {
            title: push.title,
            body: push.body,
            url: "/conta",
            tag: `pedido-${id}`,
            // A app de cliente abre ESTE pedido ao tocar no aviso (S19, 29-10-2026).
            pedidoId: id,
            tipo: newStatus,
          }, "cliente");
        }
      })().catch((err) => console.error("[updateSimulatorOrder] falha na notificação de estado:", err));
    }
  }

  // Exportação para Google Sheets quando o pedido passa a concluído — assíncrona,
  // nunca bloqueia nem falha a atualização do pedido em si (ver google-sheets.ts).
  // Import dinâmico para evitar dependência circular no módulo (db.ts <-> google-sheets.ts).
  if (data.status === "concluido") {
    const [rows] = await pool.execute(
      `SELECT id, createdAt, serviceType, city, estimateTotal, precoFinal, precoFinalIva, providerId,
              contactName, contactEmail
       FROM simulatorOrders WHERE id = ? LIMIT 1`,
      [id],
    ) as [any[], unknown];
    const orderForExport = rows[0];
    if (orderForExport) {
      import("@/lib/google-sheets")
        .then(({ exportCompletedOrderToSheet }) => exportCompletedOrderToSheet(orderForExport))
        .catch((err) => console.error("[updateSimulatorOrder] falha ao carregar google-sheets:", err));

      // Pedido de avaliação ao cliente.
      //
      // Isto vivia no botão "concluir" do portal dos parceiros. Com o portal
      // fechado, quem marca um trabalho como concluído é a administração — e
      // sem mudar isto de sítio, o cliente deixava de ser convidado a avaliar
      // e o ecrã de avaliação da conta dele ficava sem ninguém a chegar lá.
      if (orderForExport.contactEmail) {
        import("@/lib/email-avaliacao")
          .then(({ sendReviewRequestEmail }) => sendReviewRequestEmail({
            to:          orderForExport.contactEmail,
            clienteName: orderForExport.contactName ?? "Cliente",
            serviceType: orderForExport.serviceType ?? null,
            orderId:     Number(id),
          }))
          .catch((err) => console.error("[updateSimulatorOrder] falha no email de avaliação:", err));
      }
    }
  }
}

/**
 * Uma tentativa de apagar que se recusou a apagar.
 *
 * Não é um erro genérico de propósito: quem carregou no botão tem de saber
 * qual dos trabalhos é que está no ar, para poder ir tratar dele em vez de
 * ficar a olhar para "não foi possível apagar".
 */
export class TrabalhoEmCurso extends Error {
  constructor(
    readonly pedidoId: number,
    readonly detalhes: Array<{ negociacaoId: number; profissional: string; valor: string | null }>,
  ) {
    const quem = detalhes
      .map((d) => `${d.profissional}${d.valor ? ` (${d.valor} €)` : ""}`)
      .join(", ");
    super(
      `O pedido #${pedidoId} tem trabalho fechado e por confirmar com ${quem}. ` +
        `Enquanto o trabalho não for confirmado, apagar o pedido tira-lhe a morada ` +
        `e o valor da carteira.`,
    );
    this.name = "TrabalhoEmCurso";
  }
}

/**
 * UM PEDIDO COM DINHEIRO NÃO SE APAGA — d94 (dono, 23-11-2026). Pago, com
 * referências, faturas, dívidas, movimentos na carteira ou numa comissão: o
 * «Apagar» recusa e diz porquê (cancelar ou arquivar em vez disso). É uma
 * `TrabalhoEmCurso` para as rotas que já tratam a recusa (409, com a frase) a
 * tratarem também esta, sem mudar nenhuma.
 */
export class PedidoComDinheiro extends TrabalhoEmCurso {
  constructor(
    pedidoId: number,
    readonly razoes: string[],
  ) {
    super(pedidoId, []);
    this.message = porQueNaoSeApaga(pedidoId, razoes);
    this.name = "PedidoComDinheiro";
  }
}

/**
 * Apaga um pedido, e o que estava agarrado a ele.
 *
 * Apagava só a linha de simulatorOrders. Nao ha chaves estrangeiras nesta base
 * — verificado — por isso as negociacoes ficavam orfas: linhas a apontar para
 * um pedidoId que ja nao existe.
 *
 * A consulta do painel do profissional faz JOIN com simulatorOrders, portanto
 * essas negociacoes desapareciam do ecra dele em silencio. Se ele tinha um
 * trabalho fechado, o registo do que foi combinado sumia de um lado e ficava a
 * ocupar espaco do outro, sem forma de lhe chegar.
 *
 * Vai tudo junto, e numa transaccao: metade apagado e' pior do que nada
 * apagado.
 *
 * O QUE PASSOU A ACONTECER ANTES DE APAGAR
 *
 * Duas coisas, e as duas nasceram do mesmo estrago já consumado: os pedidos
 * #196, #199 e #200 foram apagados e deixaram três negociações órfãs, duas
 * delas com negócio fechado. Ninguém sabe hoje o que foi combinado nesses
 * trabalhos, porque o histórico vivia dentro da linha do pedido.
 *
 *   1. RECUSA-SE a apagar um pedido cujo trabalho está fechado e por
 *      confirmar. Nessa altura o profissional ainda precisa da morada para lá
 *      ir, e tem o valor cativo na carteira — que é calculada por JOIN com
 *      esta tabela e portanto desaparece com ela. Não é uma escolha de
 *      interface: quem apaga pode não ser quem sabe disto, e a única guarda
 *      que serve é a que está do lado da base.
 *
 *   2. ESCREVE no registo permanente, dentro da mesma transacção, um retrato
 *      do que se está a apagar: quem era o cliente, que serviço, que zona, e a
 *      linha de cada negociação com o valor. Fotografias não — o registo
 *      guarda que houve prova, não a prova.
 *
 * O `motivo` é obrigatório e não tem valor por omissão. Um registo que diz que
 * um pedido foi apagado sem dizer porquê responde a metade da pergunta que
 * alguém virá fazer.
 */
/**
 * O ARQUIVO DOS PEDIDOS APAGADOS.
 *
 * Um pedido por linha, com o retrato completo: a linha do pedido, as
 * negociações todas e os endereços das fotografias que foram com ele. É o que
 * permite responder a «o que é que esse cliente pediu em Maio» depois de a
 * purga ter passado.
 *
 * ISTO ESTENDE A RETENÇÃO, e quem manda nisso é o dono dos dados. A purga
 * apaga ao fim de 60 ou 90 dias; este arquivo guarda o conteúdo para lá disso,
 * fora da vista do cliente e só acessível a quem tem sessão de administração.
 * Se um dia for preciso apagar de vez — um pedido de eliminação, por exemplo —
 * é esta tabela que também tem de ser limpa.
 *
 * E É, DESDE 01-10-2026: *«Anonimizar ao fim de 12 meses»*, e quando o cliente
 * apaga a conta — decisão do dono. Ver `anonimizarArquivoAntigo` (no cron da
 * purga) e `anonimizarArquivoDoCliente` (em `apagarContaDeCliente`).
 */
let arquivoDePedidosEnsured = false;
export async function ensureArquivoDePedidosTable(): Promise<void> {
  if (arquivoDePedidosEnsured) return;
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS arquivoDePedidos (
      id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      pedidoId     INT UNSIGNED NOT NULL,
      motivo       VARCHAR(200) NULL,
      clienteNome  VARCHAR(200) NULL,
      clienteEmail VARCHAR(200) NULL,
      dados        LONGTEXT NOT NULL,
      criadoEm     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY arquivo_pedido (pedidoId),
      KEY arquivo_data (criadoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  /*
   * v2 (01-10-2026) — QUANDO E PORQUE É QUE A CÓPIA FICOU SEM NINGUÉM.
   *
   * *«Anonimizar ao fim de 12 meses»*, e quando o cliente apaga a conta —
   * decisão do dono, 01-10-2026. A linha fica; estas duas dizem que já não
   * diz de quem era, e impedem a purga de a voltar a ler todas as noites.
   * Ver `arquivo-anonimo.ts`.
   */
  await correrMigracoes(
    pool,
    "arquivoDePedidos",
    [
      `ALTER TABLE arquivoDePedidos ADD COLUMN anonimizadoEm DATETIME NULL DEFAULT NULL`,
      `ALTER TABLE arquivoDePedidos ADD COLUMN anonimizadoMotivo VARCHAR(20) NULL DEFAULT NULL`,
    ],
    "arquivoDePedidos",
  );
  arquivoDePedidosEnsured = true;
}

/**
 * TIRAR AS PESSOAS DO ARQUIVO — as linhas que `onde` escolhe, uma a uma.
 *
 * Uma a uma porque `dados` é JSON e reescreve-se em JavaScript, pela lista do
 * que FICA (`dadosDoArquivoAnonimizados`), e não em SQL pela lista do que sai.
 * O `anonimizadoEm IS NULL` está no SELECT e outra vez no UPDATE: duas
 * passagens ao mesmo tempo não anonimizam a mesma linha duas vezes, e uma já
 * anonimizada nunca é relida.
 *
 * As colunas pessoais saem TODAS no mesmo UPDATE — a lista está em
 * `COLUNAS_PESSOAIS_DO_ARQUIVO`, e um teste confere que cada uma é atribuída
 * aqui.
 */
async function anonimizarLinhasDoArquivo(
  pool: mysql.Pool,
  onde: string,
  args: ExecuteValues[],
  motivo: "prazo" | "conta_cliente",
  limite: number,
): Promise<number> {
  const { dadosDoArquivoAnonimizados } = await import("@/lib/arquivo-anonimo");
  const n = Math.max(1, Math.min(5000, Math.floor(limite)));
  const [linhas] = (await pool.execute(
    `SELECT id, dados FROM arquivoDePedidos
      WHERE (${onde}) AND anonimizadoEm IS NULL
      ORDER BY id ASC
      LIMIT ${n}`,
    args,
  )) as [Array<{ id: number; dados: string | null }>, unknown];

  let feitas = 0;
  for (const l of linhas) {
    const [r] = (await pool.execute(
      `UPDATE arquivoDePedidos
          SET clienteNome = NULL,
              clienteEmail = NULL,
              motivo = NULL,
              dados = ?,
              anonimizadoEm = NOW(),
              anonimizadoMotivo = ?
        WHERE id = ? AND anonimizadoEm IS NULL`,
      [dadosDoArquivoAnonimizados(l.dados), motivo, Number(l.id)],
    )) as [{ affectedRows?: number }, unknown];
    feitas += Number(r?.affectedRows ?? 0);
  }
  return feitas;
}

/**
 * O ARQUIVO AO FIM DE 12 MESES — corre no cron da purga.
 *
 * *«Anonimizar ao fim de 12 meses»* — decisão do dono, 01-10-2026.
 *
 * Conta-se de `criadoEm`, a data em que a cópia foi arquivada (o pedido em si
 * já tinha 60 ou 90 dias nessa altura). O relógio é só o do MySQL: `criadoEm`
 * é escrito pelo `CURRENT_TIMESTAMP` dele e comparado com o `NOW()` dele.
 *
 * Em modo seco (`aSerio: false`) conta e não toca em nada, como a purga. Com
 * um tecto por passagem: o que sobrar fica para a noite seguinte, e diz-se.
 */
export async function anonimizarArquivoAntigo(
  meses: number,
  opcoes: { aSerio?: boolean; limite?: number } = {},
): Promise<{ anonimizadas: number; restantes: number; aSerio: boolean }> {
  const aSerio = opcoes.aSerio !== false;
  const m = Math.max(1, Math.min(120, Math.floor(meses)));
  const limite = Math.max(1, Math.floor(opcoes.limite ?? 500));
  await ensureArquivoDePedidosTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  // A mesma condição para contar e para anonimizar: o modo seco não pode
  // dizer um número e a passagem a sério fazer outro.
  const antiga = `criadoEm < NOW() - INTERVAL ${m} MONTH`;

  const contar = async () => {
    const [c] = (await pool.execute(
      `SELECT COUNT(*) AS n FROM arquivoDePedidos WHERE ${antiga} AND anonimizadoEm IS NULL`,
    )) as [Array<{ n: number }>, unknown];
    return Number(c[0]?.n ?? 0);
  };

  if (!aSerio) return { anonimizadas: await contar(), restantes: 0, aSerio: false };

  const anonimizadas = await anonimizarLinhasDoArquivo(pool, antiga, [], "prazo", limite);
  return { anonimizadas, restantes: await contar(), aSerio: true };
}

/**
 * O ARQUIVO DE QUEM APAGA A CONTA — chamado por `apagarContaDeCliente`.
 *
 * *«E também quando o cliente apaga a conta»* — decisão do dono, 01-10-2026.
 * Até aqui o apagar da conta anonimizava os pedidos vivos e o registo
 * permanente, e a cópia dos pedidos JÁ APAGADOS ficava com o nome e o email
 * dele, sem prazo.
 *
 * O email normaliza-se como no resto (`trim().toLowerCase()`), e compara-se
 * com a coluna também normalizada: a cópia guarda o `contactEmail` tal como o
 * pedido o tinha. Sem tecto — é o pedido de uma pessoa, e tem de ficar feito.
 */
export async function anonimizarArquivoDoCliente(email: string): Promise<number> {
  const alvo = email.trim().toLowerCase();
  // Sem alvo não se anonimiza o arquivo inteiro. Um engano aqui não tem volta.
  if (!alvo) return 0;
  await ensureArquivoDePedidosTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  let total = 0;
  for (;;) {
    const feitas = await anonimizarLinhasDoArquivo(
      pool,
      "LOWER(TRIM(clienteEmail)) = ?",
      [alvo],
      "conta_cliente",
      500,
    );
    total += feitas;
    if (feitas === 0) break;
  }
  return total;
}

export type LinhaDoArquivo = {
  id: number;
  pedidoId: number;
  motivo: string | null;
  clienteNome: string | null;
  clienteEmail: string | null;
  criadoEm: string;
  tamanho: number;
};

/**
 * A lista, sem o conteúdo.
 *
 * O `dados` de cada linha pode ter dezenas de kilobytes; a lista serve para
 * escolher qual se quer, e trazê-los todos para desenhar uma tabela era
 * arrastar o arquivo inteiro a cada abertura do ecrã.
 */
export async function arquivosDePedidos(limite = 200): Promise<LinhaDoArquivo[]> {
  await ensureArquivoDePedidosTable();
  const pool = await getPool();
  if (!pool) return [];
  const n = Math.max(1, Math.min(500, Math.floor(limite)));
  const [linhas] = (await pool.execute(
    `SELECT id, pedidoId, motivo, clienteNome, clienteEmail, criadoEm,
            CHAR_LENGTH(dados) AS tamanho
       FROM arquivoDePedidos
      ORDER BY id DESC
      LIMIT ${n}`,
  )) as [Array<Record<string, unknown>>, unknown];
  return linhas.map((l) => ({
    id: Number(l.id),
    pedidoId: Number(l.pedidoId),
    motivo: (l.motivo as string) ?? null,
    clienteNome: (l.clienteNome as string) ?? null,
    clienteEmail: (l.clienteEmail as string) ?? null,
    criadoEm: String(l.criadoEm),
    tamanho: Number(l.tamanho ?? 0),
  }));
}

/** Um arquivo inteiro, para descarregar. */
export async function arquivoDoPedido(
  id: number,
): Promise<{ pedidoId: number; criadoEm: string; dados: string } | null> {
  await ensureArquivoDePedidosTable();
  const pool = await getPool();
  if (!pool) return null;
  const [linhas] = (await pool.execute(
    "SELECT pedidoId, criadoEm, dados FROM arquivoDePedidos WHERE id = ? LIMIT 1",
    [Math.floor(id)],
  )) as [Array<Record<string, unknown>>, unknown];
  const l = linhas[0];
  if (!l) return null;
  return {
    pedidoId: Number(l.pedidoId),
    criadoEm: String(l.criadoEm),
    dados: String(l.dados),
  };
}

export async function deleteSimulatorOrder(
  id: number,
  contexto: {
    motivo: string;
    autorNome?: string | null;
    autorTipo?: "clyon" | "cliente" | "sistema";
    /**
     * Deixa passar um trabalho fechado e por confirmar.
     *
     * Só `excluirTrabalho` o passa, e depois de verificar por outra via: que
     * nenhum dinheiro se moveu. Nenhuma rota o passa directamente — o botão
     * «Excluir trabalho» dos Pagamentos vai por `excluirTrabalho`. A purga não
     * o passa (a guarda dela está no SELECT, e esta fica armada por cima).
     */
    mesmoComTrabalhoEmCurso?: boolean;
    /**
     * O que fica escrito no registo. A purga dos 60 dias escreve
     * `pedido_expurgado`; um botão do backoffice, `pedido_apagado`. Não é a
     * mesma coisa: um foi a decisão de alguém, o outro foi o prazo.
     */
    acontecimento?: "pedido_apagado" | "pedido_expurgado";
    /**
     * d94: o motivo que a equipa escreveu ao apagar — vai na notificação a cada
     * profissional que tinha o pedido («Pedido #N apagado — motivo»). Sem ele,
     * a notificação sai sem motivo; o `motivo` acima é o do registo interno.
     */
    motivoAoProfissional?: string | null;
  },
) {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  await ensureRegistoTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  // Ler ANTES de apagar. Depois de o DELETE correr não há a quem perguntar.
  // O estado e o preço final desde 26-10-2026 (d32, parte C): o arquivo
  // prometia guardar a história do pedido e não guardava nem como acabou nem
  // por quanto.
  const [pedidos] = (await pool.execute(
    `SELECT id, serviceType, city, contactName, contactEmail, valorDesejadoCliente, createdAt,
            filesJson, calendarEventId, calendarTargetId,
            status, precoFinal, precoFinalIva, concluidoEm, scheduledDate,
            valorFixoClyon, precoClienteClyon, taxaClyon, lucroManual, assignedToName
       FROM simulatorOrders WHERE id = ? LIMIT 1`,
    [id],
  )) as any[];
  const pedido = (pedidos as any[])[0] ?? null;

  const [negs] = (await pool.execute(
    `SELECT n.id, n.providerId, n.estado, n.valorAcordado, n.confirmadoEm,
            n.execucaoEnviadaEm, n.pagoEm, n.provaJson, p.name AS profissionalNome
       FROM negociacoes n
       LEFT JOIN providers p ON p.id = n.providerId
      WHERE n.pedidoId = ?`,
    [id],
  )) as any[];
  const negociacoes = negs as Array<Record<string, any>>;

  /*
   * AS FOTOGRAFIAS, ANTES DE APAGAR A LINHA.
   *
   * Apagava-se o pedido e os ficheiros ficavam no Blob para sempre — as do
   * pedido (`filesJson`) e as da prova de execução (`provaJson`). É o contrário
   * do que se quer ao apagar: o registo guarda que houve prova, a prova em si
   * tem de ir-se com o pedido.
   *
   * Recolhem-se aqui e apagam-se DEPOIS de a transacção fechar. Uma chamada de
   * rede a meio dela prende a linha na base enquanto se espera pela internet.
   */
  const fotos: string[] = [];
  try {
    const lista = pedido?.filesJson ? JSON.parse(pedido.filesJson) : [];
    if (Array.isArray(lista)) {
      for (const f of lista) if (f && typeof f.url === "string") fotos.push(f.url);
    }
  } catch {
    /* um JSON estragado não pode impedir o apagar */
  }
  for (const n of negociacoes) {
    if (!n.provaJson) continue;
    try {
      const prova = JSON.parse(n.provaJson);
      if (Array.isArray(prova?.fotos)) {
        for (const u of prova.fotos) if (typeof u === "string") fotos.push(u);
      }
    } catch {
      /* idem */
    }
  }

  /*
   * COM DINHEIRO, NÃO — d94 (dono, 23-11-2026). O «Apagar» do backoffice lê
   * primeiro o dinheiro do pedido (`dinheiroDoPedido`): pago, referências,
   * faturas, dívidas, carteira, comissões. Havendo algum, recusa com a razão.
   * A purga não passa por aqui (apaga o que terminou há 60 dias, pela regra
   * dela) e o «Excluir trabalho» já verificou que nenhum dinheiro se moveu.
   */
  const daPurgaOuExcluir =
    (contexto.acontecimento ?? "pedido_apagado") === "pedido_expurgado" || contexto.mesmoComTrabalhoEmCurso === true;
  if (!daPurgaOuExcluir && pedido) {
    const { oQuePrendeOPedidoNaBase } = await import("./fim-do-pedido-na-base");
    const razoes = await oQuePrendeOPedidoNaBase(id);
    if (razoes.length > 0) throw new PedidoComDinheiro(id, razoes);
  }

  const emCurso = negociacoes.filter(
    (n) => n.estado === "acordada" && n.confirmadoEm == null,
  );
  if (emCurso.length > 0 && !contexto.mesmoComTrabalhoEmCurso) {
    throw new TrabalhoEmCurso(
      id,
      emCurso.map((n) => ({
        negociacaoId: Number(n.id),
        profissional: (n.profissionalNome as string) ?? `#${n.providerId}`,
        valor: n.valorAcordado != null ? String(n.valorAcordado) : null,
      })),
    );
  }

  await ensureArquivoDePedidosTable();

  /*
   * O ARQUIVO NASCE ANÓNIMO — 26-10-2026 (d32, parte C), com as regras novas.
   *
   * *«O arquivo dos apagados é anónimo desde o início (sem nome nem email nem
   * texto da prova) e guarda o estado e o preço final.»* E, na versão 2: fica
   * o primeiro nome, com a localidade, para a equipa encontrar o pedido.
   *
   * Em ensaio (interruptor desligado) o arquivo escreve-se como sempre: as
   * regras novas só contam. Ligadas, a cópia sai já como a anonimização dos
   * 12 meses a deixaria — mais o primeiro nome —, e as linhas da PURGA no
   * registo deixam de levar o email e o nome inteiro do cliente.
   */
  const anonimoDesdeOInicio = await regrasNovasValem();
  const daPurga = (contexto.acontecimento ?? "pedido_apagado") === "pedido_expurgado";
  const semClienteNoRegisto = anonimoDesdeOInicio && daPurga;
  const { dadosDoArquivoAnonimizados, motivoQueFicaNoArquivo } = await import("@/lib/arquivo-anonimo");

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    /*
     * O ARQUIVO, ESCRITO ANTES DE A LINHA SE IR — 16-09-2026.
     *
     * "leve os arquivos dos nossos históricos de pedidos que foram apagados
     * para as configs, assim o admin pode baixar e visualizar quando
     * necessário."
     *
     * O `registoPermanente` guardava um resumo: quem, que serviço, que zona,
     * quanto, quantas fotografias. Serve para provar que o pedido existiu, não
     * para o voltar a ler — e o que desaparecia com a linha era o resto: a
     * descrição, as negociações todas e o `historyJson`, onde vivem as
     * conversas de suporte escritas dentro do pedido.
     *
     * Dentro da MESMA transacção do apagar, pela mesma razão que o retrato: ou
     * as duas coisas acontecem, ou nenhuma acontece. Um arquivo escrito e um
     * apagar falhado dava dois pedidos onde havia um.
     *
     * NA BASE E NÃO NO BLOB. Isto leva nome, email, telefone e morada de
     * clientes. As fotografias já vivem num Blob público com nome aleatório;
     * um ficheiro com a ficha completa de alguém não pode viver assim. Aqui
     * sai por uma rota de administração, a quem tem sessão.
     */
    await conn.execute(
      `INSERT INTO arquivoDePedidos (pedidoId, motivo, clienteNome, clienteEmail, dados)
       VALUES (?, ?, ?, ?, ?)`,
      anonimoDesdeOInicio
        ? [
            id,
            motivoQueFicaNoArquivo(contexto.motivo),
            primeiroNome(pedido?.contactName),
            null,
            dadosDoArquivoAnonimizados(JSON.stringify({ pedido, negociacoes, fotografias: fotos })),
          ]
        : [
            id,
            contexto.motivo,
            (pedido?.contactName as string) ?? null,
            (pedido?.contactEmail as string) ?? null,
            JSON.stringify({ pedido, negociacoes, fotografias: fotos }),
          ],
    );

    /*
     * O retrato, escrito dentro da transacção.
     *
     * Fora dela, uma falha a meio deixava história de um pedido que continuou
     * a existir, ou um pedido apagado sem história. As duas coisas ou
     * acontecem juntas ou não acontecem.
     */
    await registarNaTransaccao(conn, {
      acontecimento: contexto.acontecimento ?? "pedido_apagado",
      pedidoId: id,
      clienteEmail: semClienteNoRegisto ? null : ((pedido?.contactEmail as string) ?? null),
      clienteNome: semClienteNoRegisto ? primeiroNome(pedido?.contactName) : ((pedido?.contactName as string) ?? null),
      autorTipo: contexto.autorTipo ?? "clyon",
      autorNome: contexto.autorNome ?? null,
      servicoTipo: (pedido?.serviceType as string) ?? null,
      zona: (pedido?.city as string) ?? null,
      valorCliente:
        pedido?.valorDesejadoCliente != null ? Number(pedido.valorDesejadoCliente) : null,
      resumo: `Pedido apagado — ${contexto.motivo}.`,
      detalhe: {
        motivo: contexto.motivo,
        criadoEm: pedido?.createdAt ?? null,
        // Quantas havia, e não quais: o registo guarda que houve prova, não a prova.
        fotografias: fotos.length,
        /*
         * O PONTEIRO PARA O EVENTO, GUARDADO ANTES DE SE PERDER.
         *
         * A tentativa de o apagar vem depois da transacção e pode falhar — a
         * Google em baixo, a chave por renovar. Sem isto escrito, o id ia-se
         * com a linha e ficava um evento com o nome, o telefone e a morada do
         * cliente numa agenda que ninguém volta a abrir, sem forma de lá
         * chegar. Um id de agenda não é dado pessoal; é o que permite apagar
         * à mão o que ficou.
         */
        calendarEventId: (pedido?.calendarEventId as string) ?? null,
        calendarTargetId: (pedido?.calendarTargetId as string) ?? null,
        /*
         * O NÚMERO DO PROFISSIONAL, E NÃO O NOME DELE.
         *
         * Esta linha-retrato não leva `providerId` na coluna — leva vários
         * profissionais dentro do detalhe. E `anonimizarRegisto` procura por
         * `clienteEmail = ? OR providerId = ?`: quando o profissional apagava
         * a conta, esta linha não casava com o WHERE, o `detalheJson` não era
         * limpo, e o nome dele ficava aqui dentro para sempre. É à letra o
         * erro que o comentário da própria tabela descreve — limpar as colunas
         * do nome e deixá-lo escrito dentro do JSON ao lado.
         *
         * O nome não se perde: há uma linha por profissional logo a seguir,
         * com `providerId` na coluna, e essa a anonimização apanha.
         */
        negociacoes: negociacoes.map((n) => ({
          id: Number(n.id),
          providerId: Number(n.providerId),
          estado: n.estado,
          valorAcordado: n.valorAcordado != null ? Number(n.valorAcordado) : null,
          execucaoEnviadaEm: n.execucaoEnviadaEm ?? null,
          confirmadoEm: n.confirmadoEm ?? null,
          pagoEm: n.pagoEm ?? null,
        })),
      },
    });

    /*
     * Uma linha por profissional, e não só o retrato de cima.
     *
     * O retrato serve ao backoffice, que procura por pedido. O profissional
     * procura por `providerId` — e sem uma linha dele, um trabalho que ele fez
     * desaparecia do histórico dele no dia em que o pedido fosse apagado. É
     * justamente o que já aconteceu e o que isto existe para impedir.
     */
    for (const n of negociacoes) {
      await registarNaTransaccao(conn, {
        acontecimento: contexto.acontecimento ?? "pedido_apagado",
        pedidoId: id,
        negociacaoId: Number(n.id),
        providerId: Number(n.providerId),
        providerNome: (n.profissionalNome as string) ?? null,
        clienteEmail: semClienteNoRegisto ? null : ((pedido?.contactEmail as string) ?? null),
        autorTipo: contexto.autorTipo ?? "clyon",
        autorNome: contexto.autorNome ?? null,
        estadoAntes: n.estado as string,
        valor: n.valorAcordado != null ? Number(n.valorAcordado) : null,
        servicoTipo: (pedido?.serviceType as string) ?? null,
        zona: (pedido?.city as string) ?? null,
        resumo: `O pedido foi apagado — ${contexto.motivo}.`,
        // Ele vê que o pedido deixou de existir e com que valor ficou. O
        // motivo interno da CLYON não lhe diz respeito, mas o facto sim: sem
        // isto, um trabalho sumia-lhe do ecrã sem explicação nenhuma.
        visivelProfissional: true,
      });
    }

    // Primeiro as filhas. Ao contrario, uma falha a meio deixava o pedido
    // apagado e as negociacoes penduradas — exactamente o estado a evitar.
    /*
     * Os avisos por enviar saem PRIMEIRO de todas, e por uma razão que não é
     * de arrumação: cada linha guarda o telefone de um profissional e um
     * token que abre este pedido. Deixá-las cá punha o assistente a mandar
     * mensagens sobre um pedido apagado, com um link que já não vai dar a
     * lado nenhum. O `try` é porque a tabela só nasce à primeira
     * distribuição depois de 20-09-2026, e uma purga não pode cair por causa
     * de uma tabela que ainda não existe.
     */
    try {
      await conn.execute("DELETE FROM avisosAoProfissional WHERE pedidoId = ?", [id]);
    } catch {
      /* sem tabela não há nada para apagar */
    }
    await conn.execute("DELETE FROM negociacoes WHERE pedidoId = ?", [id]);
    // d161: as ligações anteriores do cliente vão com o pedido (só resumos, mas abriam-no).
    try {
      await conn.execute("DELETE FROM ligacoesAnterioresDoPedido WHERE pedidoId = ?", [id]);
    } catch {
      /* sem tabela não há nada para apagar */
    }
    await conn.execute("DELETE FROM simulatorOrders WHERE id = ?", [id]);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  /*
   * O FIM DO PEDIDO CHEGA A QUEM O TINHA — d94 (23-11-2026). Pela função única:
   * cada profissional que o via ou negociava fica com UMA notificação
   * («Pedido #N apagado — motivo»), sem ligação (o pedido já não existe). Da
   * purga, nenhuma: um pedido terminado há 60 dias não é notícia. Nunca lança.
   */
  if (pedido) {
    await import("./fim-do-pedido-na-base")
      .then(({ fimDoPedido }) =>
        fimDoPedido(id, {
          fim: "apagado",
          motivo: contexto.motivoAoProfissional ?? null,
          negociacoesAntes: negociacoes as never,
          avisar: (contexto.acontecimento ?? "pedido_apagado") !== "pedido_expurgado",
        }),
      )
      .catch((e) => console.error("[deleteSimulatorOrder] notificações do apagado:", e instanceof Error ? e.message : e));
  }

  // Só com a linha já apagada, e com a ligação já devolvida ao pool. Uma que
  // falhe fica no erro do Blob e não desfaz o apagar — o registo já diz
  // quantas havia. As que outro pedido ainda usa ficam: uma cópia feita com
  // «Duplicar» leva as fotografias do original (16-10-2026).
  const fotosApagadas = await apagarFotosDoBlob(await semAsQueOutroPedidoUsa(fotos));

  /*
   * E O EVENTO NA AGENDA DO GOOGLE, pela mesma ordem e pela mesma razão.
   *
   * Ele leva o nome do cliente, o telefone, a morada e o andar. Apagava-se o
   * pedido e ele ficava lá — e o `calendarEventId`, que era a única forma de
   * lhe chegar, ia-se com a linha. Agora fica escrito no registo acima antes
   * de a linha se ir, e a tentativa de o apagar é aqui: fora da transacção,
   * porque é uma chamada de rede, e a prender a ligação à base enquanto se
   * espera pela Google seria pagar com o caminho crítico.
   *
   * Falhar não desfaz nada nem atira: o pedido já está apagado.
   */
  const { apagarEventoDoCalendario } = await import("./apagar-evento-do-calendario");
  const evento = await apagarEventoDoCalendario(
    (pedido?.calendarEventId as string) ?? null,
    (pedido?.calendarTargetId as string) ?? null,
  );
  const ficouNaAgenda =
    evento.erro || evento.naoEncontrado ? ((pedido?.calendarEventId as string) ?? null) : null;

  /*
   * UM EVENTO QUE FICOU TEM DE SER DITO A ALGUÉM.
   *
   * A purga da noite conta-os no resumo. O caminho HUMANO não contava nada: as
   * três rotas que apagam um pedido no backoffice não olham para o que esta
   * função devolve, e respondiam «Pedido excluído com sucesso» com o nome, o
   * telefone e a morada do cliente ainda na agenda partilhada. E é justamente
   * o caminho humano que se usa quando alguém pede o apagamento dos dados.
   *
   * Escreve-se aqui, e não em cada rota, porque aqui é onde se sabe. O registo
   * é lido pelo painel da retenção — é lá que isto aparece, com o id que
   * permite ir à agenda apagá-lo à mão.
   */
  if (ficouNaAgenda) {
    /*
     * Primeiro a lista de arrumação, que é o que faz alguma coisa acontecer.
     * O registo é para se ler; a lista é para o cron voltar a tentar amanhã.
     * E sobrevive à anonimização, que apaga o detalhe do registo — era aí que
     * o ponteiro se perdia, justamente no pedido de apagamento.
     */
    await guardarEventoPorApagar(
      ficouNaAgenda,
      (pedido?.calendarTargetId as string) ?? null,
      id,
      evento.erro ?? "404 — evento ou agenda",
    );
    await registarSemFalhar({
      acontecimento: contexto.acontecimento ?? "pedido_apagado",
      pedidoId: id,
      autorTipo: "sistema",
      autorNome: "agenda",
      resumo:
        `O pedido #${id} foi apagado, mas o evento na agenda do Google NÃO saiu` +
        (evento.naoEncontrado
          ? " — a Google respondeu 404, que tanto pode ser o evento como a agenda não estar partilhada."
          : ` — ${evento.erro}`),
      detalhe: {
        calendarEventId: ficouNaAgenda,
        calendarTargetId: (pedido?.calendarTargetId as string) ?? null,
        naoEncontrado: Boolean(evento.naoEncontrado),
      },
    });
  }

  return {
    fotos: fotos.length,
    fotosApagadas,
    eventoApagado: evento.apagado,
    /** Não saiu da agenda — por erro ou por 404. O id é por onde se lá chega. */
    eventoNaAgenda: ficouNaAgenda,
    /** 404: o evento OU a agenda. Muitos de seguida são configuração partida. */
    eventoNaoEncontrado: Boolean(evento.naoEncontrado),
  };
}

/**
 * Um trabalho onde o dinheiro já se moveu. Diz porquê, uma razão por coisa.
 */
export class TrabalhoComDinheiro extends Error {
  constructor(
    readonly pedidoId: number,
    readonly razoes: string[],
  ) {
    super(
      `O pedido #${pedidoId} não se exclui: ${razoes.join("; ")}. ` +
        `Um trabalho onde já entrou ou saiu dinheiro fica na base.`,
    );
    this.name = "TrabalhoComDinheiro";
  }
}

/**
 * EXCLUIR UM TRABALHO QUE NÃO ERA A SÉRIO — 01-10-2026.
 *
 * *«Esse trabalho 200 foi um teste, quero excluir.»*
 *
 * O #200 é dos que já tinham sido apagados (ver o comentário de
 * `deleteSimulatorOrder`): o pedido saiu, a negociação fechada ficou, órfã, e
 * aparecia nos Pagamentos como «por receber 774,90 €» sem cliente, sem
 * telefone e sem morada. Nenhum botão chegava lá: «Apagar pedido» recusa um
 * trabalho fechado e por confirmar — e bem, porque é a guarda que impede um
 * clique de tirar ao profissional a morada e o valor da carteira.
 *
 * AQUI A GUARDA É OUTRA, E É MAIS ESTREITA: NENHUM DINHEIRO SE MOVEU.
 *
 * Um trabalho a sério que correu mal não se exclui — cancela-se, e fica a
 * história. Um teste exclui-se. O que os distingue sem depender de quem
 * carrega no botão é o dinheiro, e por isso é ele que decide, verificado aqui e
 * não no ecrã. Recusa-se, e diz-se porquê, se em QUALQUER negociação do pedido:
 *
 *   · a CLYON já pagou ao profissional (`pagoEm`);
 *   · o cliente já pagou, foi reembolsado, ou tem uma referência viva por
 *     pagar (`pagamentosQuePrendem`);
 *   · há movimentos no livro da carteira — o livro não se reescreve, e um
 *     movimento a apontar para um trabalho que não existe deixava de bater.
 *
 * Passando, vai pelo caminho de sempre: `deleteSimulatorOrder` escreve o pedido
 * e as negociações no arquivo dos apagados, deixa o retrato no registo (com
 * uma linha que o profissional vê), e apaga as fotografias e o evento da
 * agenda. Funciona com o pedido ainda na base ou já órfão.
 *
 * CONTAS DE TESTE, SEM RESTRIÇÃO — 01-10-2026.
 *
 * *«O Fred é uma conta teste, não deve ser levada a sério; quero poder excluir
 * tudo sem restrição.»* Uma negociação de um profissional marcado como conta
 * de teste (`providers.contaDeTeste`) não conta para a guarda do dinheiro: o
 * que lá está registado é a fingir. Depois de apagar, leva consigo as linhas
 * dele no livro da carteira e os recebimentos registados À MÃO. Os registos do
 * euPago ficam — esses são dinheiro que passou mesmo, e a conciliação com o
 * extracto deles precisa de todos.
 *
 * As negociações de contas REAIS no mesmo pedido continuam guardadas pelo
 * dinheiro: se uma delas o tiver, recusa-se como antes.
 *
 * Devolve `null` se a negociação não existir.
 */
export async function excluirTrabalho(
  negociacaoId: number,
  contexto: { motivo: string; autorNome: string | null },
) {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [esta] = (await pool.execute(
    "SELECT pedidoId FROM negociacoes WHERE id = ? LIMIT 1",
    [negociacaoId],
  )) as any[];
  const pedidoId = (esta as Array<{ pedidoId: number }>)[0]?.pedidoId;
  if (pedidoId == null) return null;

  // Todas as negociações do pedido, e não só a do botão: são todas apagadas
  // com ele, e o dinheiro de qualquer uma (de uma conta real) prende o pedido.
  const [linhas] = (await pool.execute(
    `SELECT n.id, n.providerId, n.pagoEm, p.name AS profissional,
            COALESCE(p.contaDeTeste, 0) AS contaDeTeste
       FROM negociacoes n
       LEFT JOIN providers p ON p.id = n.providerId
      WHERE n.pedidoId = ?`,
    [Number(pedidoId)],
  )) as any[];
  const negociacoes = linhas as Array<Record<string, any>>;
  const ids = negociacoes.map((n) => Number(n.id));
  const deTeste = negociacoes.filter((n) => Number(n.contaDeTeste) === 1).map((n) => Number(n.id));
  const reais = negociacoes.filter((n) => Number(n.contaDeTeste) !== 1);
  const idsReais = reais.map((n) => Number(n.id));
  const nome = (id: number) => {
    const n = negociacoes.find((x) => Number(x.id) === id);
    return (n?.profissional as string) ?? `o profissional #${n?.providerId ?? "?"}`;
  };
  const euros = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;

  const razoes: string[] = [];
  for (const n of reais) {
    if (n.pagoEm != null) razoes.push(`a CLYON já pagou a ${nome(Number(n.id))}`);
  }

  const { pagamentosQuePrendem } = await import("@/lib/pagamentos-na-base");
  for (const p of await pagamentosQuePrendem(idsReais)) {
    razoes.push(
      p.estado === "pendente"
        ? `há uma referência de ${euros(p.valor)} por pagar, ainda válida`
        : p.estado === "reembolsado"
          ? `houve um pagamento de ${euros(p.valor)} devolvido ao cliente`
          : `o cliente já pagou ${euros(p.valor)}`,
    );
  }

  await ensureMovimentosTable();
  if (idsReais.length > 0) {
    const [movs] = (await pool.execute(
      `SELECT COUNT(*) AS n FROM movimentosDaCarteira
        WHERE negociacaoId IN (${idsReais.map(() => "?").join(", ")})`,
      idsReais,
    )) as any[];
    const quantos = Number((movs as Array<{ n: number }>)[0]?.n ?? 0);
    if (quantos > 0) {
      razoes.push(
        quantos === 1
          ? "há um movimento no livro da carteira"
          : `há ${quantos} movimentos no livro da carteira`,
      );
    }
  }

  if (razoes.length > 0) throw new TrabalhoComDinheiro(Number(pedidoId), razoes);

  const apagado = await deleteSimulatorOrder(Number(pedidoId), {
    motivo: contexto.motivo,
    autorNome: contexto.autorNome,
    mesmoComTrabalhoEmCurso: true,
  });

  /*
   * O DINHEIRO A FINGIR DAS CONTAS DE TESTE sai depois de o pedido sair. Se
   * isto falhar, o trabalho já foi — e o que fica são linhas de teste
   * penduradas, que não somam a ninguém a sério.
   */
  const limpos = { movimentos: 0, recebimentosAMao: 0 };
  if (deTeste.length > 0) {
    const lista = deTeste.map(() => "?").join(", ");
    const [m] = (await pool.execute(
      `DELETE FROM movimentosDaCarteira WHERE negociacaoId IN (${lista})`,
      deTeste,
    )) as [{ affectedRows?: number }, unknown];
    limpos.movimentos = Number(m?.affectedRows ?? 0);
    try {
      const [p] = (await pool.execute(
        `DELETE FROM pagamentos
          WHERE (negociacaoId IN (${lista}) OR negociacaoPaga IN (${lista}))
            AND metodo IN ('transferencia', 'numerario', 'ao_profissional')`,
        [...deTeste, ...deTeste],
      )) as [{ affectedRows?: number }, unknown];
      limpos.recebimentosAMao = Number(p?.affectedRows ?? 0);
    } catch (e) {
      // Sem a tabela não há recebimentos a limpar.
      if ((e as { code?: string })?.code !== "ER_NO_SUCH_TABLE") throw e;
    }
  }

  return {
    pedidoId: Number(pedidoId),
    negociacoes: ids.length,
    deTeste: deTeste.length > 0,
    limpos,
    ...apagado,
  };
}

// ── Web Push: subscrições do navegador ───────────────────────────────────────
let pushTableReady = false;
async function ensurePushSubscriptionsTable() {
  if (pushTableReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS pushSubscriptions (
      id        INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      userEmail VARCHAR(255) NOT NULL,
      endpoint  VARCHAR(600) NOT NULL,
      p256dh    VARCHAR(255) NOT NULL,
      auth      VARCHAR(255) NOT NULL,
      app       VARCHAR(10)  NOT NULL DEFAULT 'web',
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_endpoint (endpoint),
      KEY idx_email (userEmail)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  /*
   * DE QUE APP É CADA APARELHO — 25-10-2026 (ver `push-nativo.ts`).
   *
   * A coluna nasce com «web» por omissão, e só da primeira vez: os tokens da
   * Expo que já lá estavam eram todos da app do profissional, a única que
   * havia, e passam a «pro». Nada se apaga.
   */
  const { colunas } = await jaNaTabela(pool, "pushSubscriptions");
  if (!colunas.has("app")) {
    await correrMigracoes(
      pool,
      "pushSubscriptions",
      ["ALTER TABLE pushSubscriptions ADD COLUMN app VARCHAR(10) NOT NULL DEFAULT 'web'"],
      "pushSubscriptions",
    );
    try {
      await pool.execute(
        "UPDATE pushSubscriptions SET app = 'pro' WHERE app = 'web' AND (endpoint LIKE 'ExponentPushToken[%' OR endpoint LIKE 'ExpoPushToken[%')",
      );
    } catch (e) {
      console.error("[pushSubscriptions] não marquei os telemóveis da app:", e instanceof Error ? e.message : e);
    }
  }
  pushTableReady = true;
}

export interface StoredPushSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
  /** De que app é o aparelho: «pro», «cliente» ou «web» (o navegador). */
  app?: AppDoAparelho;
}

/**
 * Guarda um aparelho. `app` diz de que app é: o navegador (por omissão), a
 * app do profissional («pro») ou a do cliente («cliente»). O mesmo token que
 * passe para outra conta ou outra app fica com a última.
 */
export async function savePushSubscription(
  email: string,
  sub: StoredPushSubscription,
  app: AppDoAparelho = "web",
) {
  await ensurePushSubscriptionsTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `INSERT INTO pushSubscriptions (userEmail, endpoint, p256dh, auth, app)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE userEmail = VALUES(userEmail), p256dh = VALUES(p256dh), auth = VALUES(auth), app = VALUES(app)`,
    [email.trim().toLowerCase(), sub.endpoint, sub.p256dh, sub.auth, app],
  );
}

export async function deletePushSubscription(endpoint: string) {
  await ensurePushSubscriptionsTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("DELETE FROM pushSubscriptions WHERE endpoint = ?", [endpoint]);
}

export async function getPushSubscriptionsByEmail(email: string): Promise<StoredPushSubscription[]> {
  await ensurePushSubscriptionsTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    "SELECT endpoint, p256dh, auth, app FROM pushSubscriptions WHERE userEmail = ?",
    [email.trim().toLowerCase()],
  )) as [StoredPushSubscription[], unknown];
  return rows;
}

// ── Os erros da app CLYON Pro — 25-10-2026 ─────────────────────────────────
//
// Sem dados de pessoas: a versão da app, o ecrã, a mensagem já limpa e
// quando (ver `erros-da-app.ts`). Nem a conta, nem o endereço de onde veio.
// Desde 28-10-2026 (d9) as linhas com mais de 30 dias saem na purga da noite
// — `purgarErrosDaApp`, mais abaixo.
let errosDaAppProntos = false;
async function ensureErrosDaAppTable() {
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  if (errosDaAppProntos) return pool;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS errosDaApp (
      id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      app        VARCHAR(10)  NOT NULL DEFAULT 'pro',
      versao     VARCHAR(20)  NOT NULL DEFAULT '?',
      ecra       VARCHAR(60)  NOT NULL DEFAULT '?',
      mensagem   VARCHAR(200) NOT NULL,
      quando     DATETIME     NOT NULL,
      recebidoEm DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_recebido (recebidoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  // A app de cliente manda também o id do EAS Update (S3, 28-10-2026).
  await correrMigracoes(
    pool,
    "errosDaApp",
    [`ALTER TABLE errosDaApp ADD COLUMN idDoUpdate VARCHAR(40) NULL DEFAULT NULL`],
    "errosDaApp",
  );
  errosDaAppProntos = true;
  return pool;
}

export async function registarErroDaApp(e: {
  app: "pro" | "cliente";
  versao: string;
  ecra: string;
  mensagem: string;
  quando: Date;
  idDoUpdate?: string | null;
}): Promise<void> {
  const pool = await ensureErrosDaAppTable();
  await pool.execute(
    "INSERT INTO errosDaApp (app, versao, ecra, mensagem, quando, idDoUpdate) VALUES (?, ?, ?, ?, ?, ?)",
    [e.app, e.versao, e.ecra, e.mensagem, e.quando, e.idDoUpdate ?? null],
  );
}

export type GrupoDeErrosDaApp = {
  /** De que app: «pro» ou «cliente» (S3, 28-10-2026). */
  app?: string;
  versao: string;
  ecra: string;
  mensagem: string;
  vezes: number;
  ultimo: Date | string;
};

/**
 * OS ERROS DAS DUAS APPS — 28-10-2026 (S3). O mesmo resumo, com a app de
 * cada grupo: o separador «Erros da app» mostra a CLYON Pro e a app de
 * cliente, com a coluna «App».
 */
export async function resumoDosErrosDasApps(
  dias: number,
): Promise<{ total: number; porApp: Record<string, number>; grupos: GrupoDeErrosDaApp[] }> {
  const pool = await ensureErrosDaAppTable();
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  const [contas] = (await pool.execute(
    "SELECT app, COUNT(*) AS n FROM errosDaApp WHERE recebidoEm > ? GROUP BY app",
    [desde],
  )) as [Array<{ app: string; n: number }>, unknown];
  const [grupos] = (await pool.execute(
    `SELECT app, versao, ecra, mensagem, COUNT(*) AS vezes, MAX(quando) AS ultimo
       FROM errosDaApp
      WHERE recebidoEm > ?
      GROUP BY app, versao, ecra, mensagem
      ORDER BY ultimo DESC
      LIMIT 40`,
    [desde],
  )) as [GrupoDeErrosDaApp[], unknown];
  const porApp: Record<string, number> = {};
  for (const c of contas) porApp[c.app] = Number(c.n);
  return {
    total: Object.values(porApp).reduce((a, b) => a + b, 0),
    porApp,
    grupos: grupos.map((g) => ({ ...g, vezes: Number(g.vezes) })),
  };
}

/**
 * Os erros dos últimos `dias`: quantos foram, e os mais recentes agrupados —
 * o mesmo erro no mesmo ecrã e na mesma versão é uma linha, com as vezes.
 */
export async function resumoDosErrosDaApp(
  dias: number,
  app: "pro" | "cliente" = "pro",
): Promise<{ total: number; grupos: GrupoDeErrosDaApp[] }> {
  const pool = await ensureErrosDaAppTable();
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  const [total] = (await pool.execute(
    "SELECT COUNT(*) AS n FROM errosDaApp WHERE app = ? AND recebidoEm > ?",
    [app, desde],
  )) as [Array<{ n: number }>, unknown];
  const [grupos] = (await pool.execute(
    `SELECT versao, ecra, mensagem, COUNT(*) AS vezes, MAX(quando) AS ultimo
       FROM errosDaApp
      WHERE app = ? AND recebidoEm > ?
      GROUP BY versao, ecra, mensagem
      ORDER BY ultimo DESC
      LIMIT 30`,
    [app, desde],
  )) as [GrupoDeErrosDaApp[], unknown];
  return {
    total: Number(total[0]?.n ?? 0),
    grupos: grupos.map((g) => ({ ...g, vezes: Number(g.vezes) })),
  };
}

/**
 * OS ERROS DA APP COM MAIS DE `dias` — 28-10-2026 (d9). Corre na purga da
 * noite, à parte das regras dos pedidos. A seco (`aSerio: false`) só conta.
 *
 * A idade conta-se na base: `recebidoEm` é escrito pelo relógio dela
 * (CURRENT_TIMESTAMP), e comparar com o NOW() dela não depende do fuso de
 * quem lê. Aos 2000 de cada vez; o que sobrar sai na noite seguinte.
 */
export async function purgarErrosDaApp(dias: number, opcoes: { aSerio?: boolean } = {}): Promise<number> {
  const aSerio = opcoes.aSerio !== false;
  const n = Math.max(1, Math.floor(dias));
  const pool = await ensureErrosDaAppTable();
  if (!aSerio) {
    const [linhas] = (await pool.execute(
      `SELECT COUNT(*) AS n FROM errosDaApp WHERE recebidoEm < NOW() - INTERVAL ${n} DAY`,
    )) as [Array<{ n: number | string }>, unknown];
    return Number(linhas[0]?.n ?? 0);
  }
  const [r] = (await pool.execute(
    `DELETE FROM errosDaApp WHERE recebidoEm < NOW() - INTERVAL ${n} DAY LIMIT 2000`,
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0);
}

// ── A fila do WhatsApp: o que o site quer dizer, à espera da ponte ──────────
//
// O servidor não chega ao WhatsApp do Winapp — é o Winapp que vem cá. Cada
// mensagem que o site quer mandar fica aqui; a ponte vem buscá-las de poucos
// em poucos segundos, envia-as pelo WhatsApp emparelhado, e confirma. Uma
// linha só se apaga por confirmação: se o Winapp cair entre buscar e enviar,
// a mensagem volta a sair na ronda seguinte em vez de se perder.
let filaWhatsAppReady = false;
async function ensureFilaWhatsAppTable() {
  if (filaWhatsAppReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappFila (
      id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone  VARCHAR(32) NOT NULL,
      texto     TEXT NOT NULL,
      criadoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      enviadoEm DATETIME NULL,
      KEY idx_por_enviar (enviadoEm, criadoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  /*
   * A HORA A PARTIR DA QUAL ESTA RESPOSTA PODE SAIR — 14-09-2026.
   *
   * É aqui que vive o «tempo de resposta» do assistente. A ponte não recebe a
   * resposta, vem BUSCÁ-LA: basta a linha não ser entregue antes da hora e o
   * atraso acontece sozinho, ao segundo, sem ninguém a dormir à espera e sem
   * cron nenhum.
   *
   * NULL quer dizer «pode sair já», que é o que todas as linhas antigas são —
   * e é por isso que a coluna nasce NULL em vez de NOW(): uma fila cheia no
   * momento da migração não pode ficar toda com a data da migração.
   *
   * Em tabela que já existe o CREATE acima não acrescenta coluna nenhuma; daí
   * o ALTER à parte, que falha em silêncio quando ela já lá está.
   */
  await pool
    .execute("ALTER TABLE whatsappFila ADD COLUMN enviarApartirDe DATETIME NULL DEFAULT NULL")
    .catch(() => {});
  /*
   * O PRAZO DA FILA — 27-10-2026 (d7). `atrasadaEm`: passou de 2 h na fila
   * e já não sai sozinha (fica na Mesa para a equipa decidir). `soltaEm`: a
   * equipa carregou em «Enviar» — a idade passa a contar daí. Ver
   * `fila-do-cliente.ts`. Aditivas: nascem NULL e nada do que existe muda.
   */
  for (const sql of [
    "ALTER TABLE whatsappFila ADD COLUMN atrasadaEm DATETIME NULL DEFAULT NULL",
    "ALTER TABLE whatsappFila ADD COLUMN soltaEm DATETIME NULL DEFAULT NULL",
    /*
     * QUEM DESCARTOU, E PORQUÊ — d124 (25-11-2026). Uma mensagem descartada
     * continua na fila, riscada (`enviadoEm`), mas agora diz quem a tirou
     * («sozinha» ou o nome de quem carregou) e porquê («pedido já fechado»).
     */
    "ALTER TABLE whatsappFila ADD COLUMN descartadaEm DATETIME NULL DEFAULT NULL",
    "ALTER TABLE whatsappFila ADD COLUMN descartadaPor VARCHAR(80) NULL DEFAULT NULL",
    "ALTER TABLE whatsappFila ADD COLUMN descartadaPorque VARCHAR(160) NULL DEFAULT NULL",
    /*
     * UMA IMAGEM POR URL — d164 (30-11-2026). Com `imagemUrl`, a linha é uma
     * imagem (a viatura da proposta por carga) e o `texto` é a legenda. A ponte
     * vai buscá-la ao site e envia-a; nula em todas as outras linhas.
     */
    "ALTER TABLE whatsappFila ADD COLUMN imagemUrl VARCHAR(500) NULL DEFAULT NULL",
    /*
     * A EDIÇÃO DA MENSAGEM DAS PROPOSTAS — d208 (03-12-2026). `waId`: o id
     * que o WhatsApp deu à mensagem quando saiu (a ponte devolve-o no PATCH).
     * `editarWaId`: esta linha não é uma mensagem nova, é a edição dessa. Se a
     * edição falhar, sai `seFalhar` (a linha curta) no lugar dela; o
     * `registoJson` diz o que muda no fio (em português) quando a edição sai.
     */
    "ALTER TABLE whatsappFila ADD COLUMN waId VARCHAR(160) NULL DEFAULT NULL",
    "ALTER TABLE whatsappFila ADD COLUMN editarWaId VARCHAR(160) NULL DEFAULT NULL",
    "ALTER TABLE whatsappFila ADD COLUMN seFalhar TEXT NULL",
    "ALTER TABLE whatsappFila ADD COLUMN registoJson TEXT NULL",
    /*
     * O SEGUNDO CAMINHO: O EMAIL — d229 (05-12-2026). `emailAutoEm`: a linha
     * pode seguir sozinha por email (ficou atrasada, ou o número não está no
     * WhatsApp). `porEmailEm`: seguiu por email — saiu da fila e a ponte
     * nunca a leva. Ver `email-sem-whatsapp.ts`.
     */
    "ALTER TABLE whatsappFila ADD COLUMN emailAutoEm DATETIME NULL DEFAULT NULL",
    "ALTER TABLE whatsappFila ADD COLUMN porEmailEm DATETIME NULL DEFAULT NULL",
  ]) {
    await pool.execute(sql).catch(() => {});
  }
  filaWhatsAppReady = true;
}

export async function guardarNaFilaWhatsApp(
  telefone: string,
  texto: string,
  /** Segundos a esperar antes de a ponte a poder levar. Ver `assistente-tempo-de-resposta`. */
  atrasoSegundos = 0,
): Promise<void> {
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  /*
   * A LIMPEZA ANDA À BOLEIA DA ESCRITA, como nas mensagens.
   *
   * `whatsappFila` guarda o telefone e o TEXTO de cada resposta que sai — e as
   * respostas do assistente citam o nome, a morada e o resumo do pedido.
   * `whatsappMensagens` tem limpeza aos 60 dias desde sempre; a fila não tinha
   * nenhuma. O único DELETE por número, no apagar da conversa, tem
   * `enviadoEm IS NULL` — apaga só o que ainda não saiu. Ou seja: apagar a
   * conversa, apagar o pedido, apagar a conta — nada tocava nas linhas já
   * entregues, que ficavam desde o primeiro dia da ponte.
   *
   * Sessenta dias, o mesmo prazo das mensagens, e só o que já foi entregue: o
   * que está por sair não tem idade que chegue e ainda é trabalho por fazer.
   * O LIMIT trava o custo de cada passagem.
   */
  await pool
    .execute(
      "DELETE FROM whatsappFila WHERE enviadoEm IS NOT NULL AND enviadoEm < NOW() - INTERVAL 60 DAY LIMIT 200",
    )
    .catch(() => {});

  const espera = Math.max(0, Math.min(600, Math.floor(atrasoSegundos)));
  if (espera === 0) {
    // Sem atraso a coluna fica NULL, e não NOW(): é a diferença entre «pode
    // sair já» e «pôde sair naquele instante», e só a primeira é verdade.
    await pool.execute("INSERT INTO whatsappFila (telefone, texto) VALUES (?, ?)", [
      telefone,
      texto,
    ]);
    return;
  }
  /*
   * A conta é do MySQL e não do Node. A comparação na leitura é feita contra
   * o NOW() do servidor da base; somar aqui em JavaScript metia dois relógios
   * na mesma decisão, e a diferença entre eles aparecia como segundos a mais
   * ou a menos no atraso — o género de erro que ninguém liga ao relógio.
   */
  await pool.execute(
    "INSERT INTO whatsappFila (telefone, texto, enviarApartirDe) VALUES (?, ?, NOW() + INTERVAL ? SECOND)",
    [telefone, texto, espera],
  );
}

/**
 * UMA IMAGEM NA FILA — d164 (30-11-2026). Entra com o MESMO atraso que o texto
 * que a precede (quem chama passa-o), para nunca sair antes dele; a ordem da
 * fila (criadoEm, id) põe-na logo a seguir.
 */
export async function guardarImagemNaFilaWhatsApp(
  telefone: string,
  imagemUrl: string,
  legenda: string,
  atrasoSegundos = 0,
): Promise<void> {
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const espera = Math.max(0, Math.min(600, Math.floor(atrasoSegundos)));
  if (espera === 0) {
    await pool.execute("INSERT INTO whatsappFila (telefone, texto, imagemUrl) VALUES (?, ?, ?)", [
      telefone,
      legenda.slice(0, 1024),
      imagemUrl.slice(0, 500),
    ]);
    return;
  }
  await pool.execute(
    "INSERT INTO whatsappFila (telefone, texto, imagemUrl, enviarApartirDe) VALUES (?, ?, ?, NOW() + INTERVAL ? SECOND)",
    [telefone, legenda.slice(0, 1024), imagemUrl.slice(0, 500), espera],
  );
}

export interface MensagemNaFilaWhatsApp {
  id: number;
  telefone: string;
  texto: string;
  /** d164: a linha é uma imagem por URL, e o `texto` é a legenda. */
  imagem?: string | null;
  /** d208: a linha é a EDIÇÃO da mensagem com este id do WhatsApp (o `texto` é o novo). */
  editar?: string | null;
}

/** d208: o que muda no fio (em português) quando a edição sai, e a linha curta se falhar. */
export type RegistoDaEdicaoWhatsApp = { antigoPt: string; novoPt: string; seFalharPt: string };

/**
 * A EDIÇÃO NA FILA — d208. A ponte vai buscá-la como as outras e, em vez de
 * enviar, edita a mensagem `waId`. Sem atraso: a janela do WhatsApp é curta.
 */
export async function guardarEdicaoNaFilaWhatsApp(
  telefone: string,
  waId: string,
  texto: string,
  seFalhar: string,
  registo: RegistoDaEdicaoWhatsApp,
): Promise<void> {
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    "INSERT INTO whatsappFila (telefone, texto, editarWaId, seFalhar, registoJson) VALUES (?, ?, ?, ?, ?)",
    [telefone, texto, waId.slice(0, 160), seFalhar, JSON.stringify(registo)],
  );
}

/**
 * A ÚLTIMA MENSAGEM DE TEXTO QUE SAIU PELA PONTE A ESTE TELEFONE — d208. O id
 * do WhatsApp (só a ponte nova o devolve), há quantos minutos saiu, e se fala
 * do pedido. As imagens e as edições não contam. Nunca lança.
 */
export async function ultimaSaidaPelaPonteWhatsApp(
  telefone: string,
): Promise<{ id: number; waId: string | null; texto: string; haMinutos: number } | null> {
  try {
    const t9 = soDigitos(telefone).slice(-9);
    if (t9.length < 9) return null;
    await ensureFilaWhatsAppTable();
    const pool = await getPool();
    if (!pool) return null;
    const [rows] = (await pool.execute(
      `SELECT id, waId, texto, enviadoEm IS NOT NULL AS saiu, TIMESTAMPDIFF(SECOND, enviadoEm, NOW()) AS haS
         FROM whatsappFila
        WHERE RIGHT(telefone, 9) = ? AND imagemUrl IS NULL AND editarWaId IS NULL AND descartadaEm IS NULL
          AND criadoEm >= NOW() - INTERVAL 1 DAY
        ORDER BY id DESC LIMIT 1`,
      [t9],
    )) as [Array<{ id: number; waId: string | null; texto: string; saiu: number; haS: number | string | null }>, unknown];
    const r = rows[0];
    if (!r || Number(r.saiu) !== 1 || r.haS == null) return null;
    return { id: Number(r.id), waId: r.waId ? String(r.waId) : null, texto: String(r.texto ?? ""), haMinutos: Number(r.haS) / 60 };
  } catch (e) {
    console.error("[whatsapp/fila] não li a última saída:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** d208: os ids que o WhatsApp deu às mensagens que a ponte enviou (fila → waId). Nunca lança. */
export async function guardarIdsDoWhatsAppNaFila(ids: Record<string, unknown> | null | undefined): Promise<void> {
  try {
    const pares = Object.entries(ids ?? {})
      .map(([id, waId]) => [Number(id), String(waId ?? "").trim()] as const)
      .filter(([id, waId]) => Number.isInteger(id) && id > 0 && waId.length > 0 && waId.length <= 160);
    if (pares.length === 0) return;
    await ensureFilaWhatsAppTable();
    const pool = await getPool();
    if (!pool) return;
    for (const [id, waId] of pares) {
      await pool.execute("UPDATE whatsappFila SET waId = ? WHERE id = ? AND editarWaId IS NULL", [waId, id]);
    }
  } catch (e) {
    console.error("[whatsapp/fila] não guardei os ids do WhatsApp:", e instanceof Error ? e.message : e);
  }
}

/**
 * A EDIÇÃO SAIU — d208: o fio (em português) passa a dizer o texto novo, no
 * lugar do antigo, para quem lê a conversa no backoffice. Nunca lança.
 */
export async function registarAsEdicoesQueSairam(ids: number[]): Promise<void> {
  try {
    const limpos = ids.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (limpos.length === 0) return;
    await ensureFilaWhatsAppTable();
    const pool = await getPool();
    if (!pool) return;
    const [rows] = (await pool.execute(
      `SELECT id, telefone, registoJson FROM whatsappFila WHERE editarWaId IS NOT NULL AND id IN (${limpos.map(() => "?").join(",")})`,
      limpos,
    )) as [Array<{ id: number; telefone: string; registoJson: string | null }>, unknown];
    for (const r of rows) {
      const reg = JSON.parse(String(r.registoJson ?? "null")) as RegistoDaEdicaoWhatsApp | null;
      if (!reg?.antigoPt || !reg?.novoPt) continue;
      await ensureWhatsappMensagensTable();
      await pool.execute(
        `UPDATE whatsappMensagens SET texto = ?
          WHERE direccao = 'out' AND RIGHT(telefone, 9) = ? AND texto = ? AND criadoEm >= NOW() - INTERVAL 1 DAY
          ORDER BY id DESC LIMIT 1`,
        [reg.novoPt.slice(0, 4096), soDigitos(r.telefone).slice(-9), reg.antigoPt.slice(0, 4096)],
      );
    }
  } catch (e) {
    console.error("[whatsapp/fila] não registei a edição no fio:", e instanceof Error ? e.message : e);
  }
}

/**
 * A EDIÇÃO NÃO SAIU — d208: a linha da edição fica riscada (descartada «pela
 * ponte», com o porquê) e, no lugar dela, sai a linha curta. Devolve o telefone
 * e a linha curta em português (para o fio), ou null se não havia nada a fazer.
 */
export async function aEdicaoFalhouNaFila(
  id: number,
  porque: string,
): Promise<{ telefone: string; seFalharPt: string } | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    "SELECT id, telefone, seFalhar, registoJson FROM whatsappFila WHERE id = ? AND editarWaId IS NOT NULL AND enviadoEm IS NULL LIMIT 1",
    [id],
  )) as [Array<{ id: number; telefone: string; seFalhar: string | null; registoJson: string | null }>, unknown];
  const r = rows[0];
  if (!r) return null;
  // Só uma passagem risca (e só essa põe a linha curta na fila): sem duplicados.
  const [riscada] = (await pool.execute(
    `UPDATE whatsappFila SET enviadoEm = NOW(), descartadaEm = NOW(), descartadaPor = 'ponte', descartadaPorque = ?
      WHERE id = ? AND enviadoEm IS NULL`,
    [`a edição não saiu: ${porque || "sem motivo"}`.slice(0, 160), id],
  )) as [{ affectedRows: number }, unknown];
  if (Number(riscada.affectedRows) !== 1) return null;
  const seFalhar = String(r.seFalhar ?? "").trim();
  if (!seFalhar) return null;
  await pool.execute("INSERT INTO whatsappFila (telefone, texto) VALUES (?, ?)", [r.telefone, seFalhar]);
  const reg = JSON.parse(String(r.registoJson ?? "null")) as RegistoDaEdicaoWhatsApp | null;
  return { telefone: r.telefone, seFalharPt: String(reg?.seFalharPt ?? seFalhar) };
}

/** Uma mensagem da fila ainda por enviar — para o painel a marcar como enviada à mão. */
export async function mensagemDaFilaWhatsApp(id: number): Promise<MensagemNaFilaWhatsApp | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    "SELECT id, telefone, texto FROM whatsappFila WHERE id = ? AND enviadoEm IS NULL LIMIT 1",
    [id],
  )) as [Array<{ id: number; telefone: string; texto: string }>, unknown];
  const r = rows[0];
  return r ? { id: Number(r.id), telefone: r.telefone, texto: r.texto } : null;
}

export async function filaWhatsAppPorEnviar(limite = 20): Promise<MensagemNaFilaWhatsApp[]> {
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return [];
  /*
   * Mais velhas primeiro: numa conversa, a ordem é significado.
   *
   * E NADA ANTES DA HORA — é aqui que o «tempo de resposta» do assistente
   * acontece. A ponte vem buscar de poucos em poucos segundos; a linha que
   * ainda não pode sair simplesmente não vem nesta ronda, e vem na seguinte.
   * O NULL é o passado inteiro da tabela, e quer dizer «pode sair já».
   */
  // As atrasadas não estão aqui: têm a caixa delas na Mesa (`filaWhatsAppAtrasadas`, d7).
  const [rows] = (await pool.execute(
    `SELECT id, telefone, texto FROM whatsappFila
      WHERE enviadoEm IS NULL AND atrasadaEm IS NULL AND imagemUrl IS NULL AND editarWaId IS NULL
        AND (enviarApartirDe IS NULL OR enviarApartirDe <= NOW())
      ORDER BY criadoEm ASC, id ASC
      LIMIT ${Math.max(1, Math.min(100, Math.floor(limite)))}`,
  )) as [Array<{ id: number; telefone: string; texto: string }>, unknown];
  return rows.map((r) => ({ id: Number(r.id), telefone: r.telefone, texto: r.texto }));
}

/**
 * O QUE A PONTE LEVA — com o prazo da fila (27-10-2026, d7).
 *
 * Igual a `filaWhatsAppPorEnviar`, mas cada linha passa por
 * `oQueFazerNaFila` (`fila-do-cliente.ts`): com mais de 2 h fica marcada
 * «atrasada» e não sai; fora da hora de falar só sai a resposta a quem está a
 * escrever agora. As idades contam-se na base, com o relógio da base dos dois
 * lados (como `quandoAPonteVeio`).
 */
export async function filaWhatsAppParaAPonte(
  limite = 20,
  agora: Date = new Date(),
  /**
   * d164: a ponte sabe enviar imagens (diz-o no cabeçalho `X-Ponte-Imagens`).
   * Uma ponte antiga não as recebe — ficam na fila até a nova chegar, em vez de
   * sair uma mensagem vazia.
   */
  comImagens = false,
  /** d208: a ponte sabe editar (cabeçalho `X-Ponte-Edita`). Uma antiga não recebe as edições. */
  comEdicoes = false,
): Promise<MensagemNaFilaWhatsApp[]> {
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return [];
  const { oQueFazerNaFila } = await import("./fila-do-cliente");
  const { horaDeFalar } = await import("./assistente-interruptores");
  await descartarAtrasadasVelhas(pool as never);
  const [rows] = (await pool.execute(
    `SELECT id, telefone, texto, imagemUrl, editarWaId, (soltaEm IS NOT NULL) AS solta,
            TIMESTAMPDIFF(SECOND, COALESCE(soltaEm, criadoEm), NOW()) AS idadeS
       FROM whatsappFila
      WHERE enviadoEm IS NULL AND atrasadaEm IS NULL
        AND (enviarApartirDe IS NULL OR enviarApartirDe <= NOW())
        ${comImagens ? "" : "AND imagemUrl IS NULL"}
        ${comEdicoes ? "" : "AND editarWaId IS NULL"}
      ORDER BY criadoEm ASC, id ASC
      LIMIT 100`,
  )) as [
    Array<{
      id: number;
      telefone: string;
      texto: string;
      imagemUrl: string | null;
      editarWaId?: string | null;
      solta: number;
      idadeS: number | string;
    }>,
    unknown,
  ];
  if (rows.length === 0) return [];

  // De noite: quando escreveu cada cliente pela última vez (só então se pergunta).
  const escreveu = new Map<string, number>();
  if (!horaDeFalar(agora)) {
    const t9 = [...new Set(rows.map((r) => soDigitos(r.telefone).slice(-9)))].filter((t) => t.length === 9);
    if (t9.length > 0) {
      try {
        const [ult] = (await pool.execute(
          `SELECT RIGHT(telefone, 9) AS t9, TIMESTAMPDIFF(SECOND, MAX(criadoEm), NOW()) AS haS
             FROM whatsappMensagens
            WHERE direccao = 'in' AND criadoEm >= NOW() - INTERVAL 1 DAY
              AND RIGHT(telefone, 9) IN (${t9.map(() => "?").join(",")})
            GROUP BY RIGHT(telefone, 9)`,
          t9,
        )) as [Array<{ t9: string; haS: number | string }>, unknown];
        for (const u of ult) escreveu.set(String(u.t9), Number(u.haS));
      } catch {
        /* sem saber, ninguém está «a falar agora»: espera pela manhã */
      }
    }
  }

  const sai: MensagemNaFilaWhatsApp[] = [];
  const atrasadas: number[] = [];
  for (const r of rows) {
    const destino = oQueFazerNaFila(
      {
        idadeS: Number(r.idadeS ?? 0),
        soltaPelaEquipa: Number(r.solta) === 1,
        clienteEscreveuHaS: escreveu.get(soDigitos(r.telefone).slice(-9)) ?? null,
      },
      agora,
    );
    if (destino === "atrasada") atrasadas.push(Number(r.id));
    else if (destino === "sai" && sai.length < Math.max(1, Math.min(100, Math.floor(limite)))) {
      sai.push(
        r.imagemUrl
          ? { id: Number(r.id), telefone: r.telefone, texto: r.texto, imagem: r.imagemUrl }
          : r.editarWaId
            ? { id: Number(r.id), telefone: r.telefone, texto: r.texto, editar: String(r.editarWaId) }
            : { id: Number(r.id), telefone: r.telefone, texto: r.texto },
      );
    }
  }
  if (atrasadas.length > 0) {
    await pool
      .execute(
        `UPDATE whatsappFila SET atrasadaEm = NOW(), emailAutoEm = NOW()
          WHERE atrasadaEm IS NULL AND enviadoEm IS NULL AND id IN (${atrasadas.map(() => "?").join(",")})`,
        atrasadas,
      )
      .catch((e) => console.error("[whatsapp/fila] não marquei as atrasadas:", e instanceof Error ? e.message : e));
  }
  return sai;
}

export type MensagemAtrasadaWhatsApp = MensagemNaFilaWhatsApp & {
  /** Há quantos minutos entrou na fila. */
  haMinutos: number;
};

/**
 * As atrasadas com mais de 48 h saem da caixa sozinhas, descartadas (não
 * chegaram a sair) — 10-11-2026. Corre ao abrir a Mesa e em cada passagem
 * da ponte; o LIMIT trava o custo.
 */
async function descartarAtrasadasVelhas(
  pool: { execute: (sql: string, p?: unknown[]) => Promise<unknown> },
  /** Ao abrir a Mesa olha-se sempre para os pedidos; na ponte, no máximo uma vez por minuto. */
  sempre = false,
): Promise<void> {
  const { PRAZO_PARA_DESCARTAR_S } = await import("./fila-do-cliente");
  const { PORQUE_DESCARTADA, DESCARTADA_SOZINHA } = await import("./arrumar-o-whatsapp");
  await pool
    .execute(
      `UPDATE whatsappFila SET enviadoEm = NOW(), descartadaEm = NOW(), descartadaPor = ?, descartadaPorque = ?
        WHERE enviadoEm IS NULL AND atrasadaEm IS NOT NULL
          AND criadoEm < NOW() - INTERVAL ${PRAZO_PARA_DESCARTAR_S} SECOND
        LIMIT 200`,
      [DESCARTADA_SOZINHA, PORQUE_DESCARTADA.velha],
    )
    .catch((e) => console.error("[whatsapp/fila] não descartei as velhas:", e instanceof Error ? e.message : e));
  if (!sempre && Date.now() - atrasadasVistasPeloPedidoEm < 60_000) return;
  atrasadasVistasPeloPedidoEm = Date.now();
  await descartarAtrasadasDePedidosArrumados(pool).catch((e) =>
    console.error("[whatsapp/fila] não descartei as dos pedidos fechados:", e instanceof Error ? e.message : e),
  );
}

let atrasadasVistasPeloPedidoEm = 0;

/**
 * AS ATRASADAS DE UM PEDIDO QUE JÁ ANDOU — d124 (25-11-2026). Uma resposta que
 * ficou na fila sobre um pedido que entretanto contratou um parceiro, ou que
 * fechou, já não serve ao cliente: descarta-se sozinha (não sai), com o
 * porquê escrito. A regra é `porqueDescartarSozinha` (arrumar-o-whatsapp.ts).
 */
async function descartarAtrasadasDePedidosArrumados(pool: {
  execute: (sql: string, p?: unknown[]) => Promise<unknown>;
}): Promise<void> {
  const { porqueDescartarSozinha, vivoEUltimo, DESCARTADA_SOZINHA, NEGOCIACOES_CONTRATADAS_SQL } = await import(
    "./arrumar-o-whatsapp"
  );
  const [atrasadas] = (await pool.execute(
    `SELECT id, telefone, TIMESTAMPDIFF(SECOND, criadoEm, NOW()) AS idadeS
       FROM whatsappFila
      WHERE enviadoEm IS NULL AND atrasadaEm IS NOT NULL
      LIMIT 200`,
  )) as [Array<{ id: number; telefone: string; idadeS: number | string }>, unknown];
  if (atrasadas.length === 0) return;
  const chaves = [...new Set(atrasadas.map((a) => soDigitos(a.telefone).slice(-9)))].filter((c) => c.length === 9);
  if (chaves.length === 0) return;
  const [pedidos] = (await pool.execute(
    `SELECT o.id, o.status, RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) AS chave,
            EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id AND n.estado IN ${NEGOCIACOES_CONTRATADAS_SQL}) AS negociacaoContratada
       FROM simulatorOrders o
      WHERE RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) IN (${chaves.map(() => "?").join(",")})
      ORDER BY o.id DESC
      LIMIT 1000`,
    chaves,
  )) as [Array<{ id: number; status: string | null; chave: string; negociacaoContratada: number | string }>, unknown];
  const porChave = new Map<string, Array<{ id: number; status: string | null; negociacaoContratada: boolean }>>();
  for (const p of pedidos) {
    const lista = porChave.get(String(p.chave)) ?? [];
    lista.push({
      id: Number(p.id),
      status: p.status == null ? null : String(p.status),
      negociacaoContratada: Number(p.negociacaoContratada) === 1,
    });
    porChave.set(String(p.chave), lista);
  }
  const porPorque = new Map<string, number[]>();
  for (const a of atrasadas) {
    const { vivo, ultimo } = vivoEUltimo(porChave.get(soDigitos(a.telefone).slice(-9)) ?? []);
    const porque = porqueDescartarSozinha({ atrasada: true, idadeS: Number(a.idadeS ?? 0), vivo, ultimo });
    if (!porque) continue;
    porPorque.set(porque, [...(porPorque.get(porque) ?? []), Number(a.id)]);
  }
  for (const [porque, ids] of porPorque) {
    await pool.execute(
      `UPDATE whatsappFila SET enviadoEm = NOW(), descartadaEm = NOW(), descartadaPor = ?, descartadaPorque = ?
        WHERE enviadoEm IS NULL AND atrasadaEm IS NOT NULL AND id IN (${ids.map(() => "?").join(",")})`,
      [DESCARTADA_SOZINHA, porque, ...ids],
    );
  }
}

/**
 * «Descartar» pela equipa (uma mensagem da fila que não chega a sair) — com
 * quem e porquê (d124). Devolve se riscou alguma.
 */
export async function descartarDaFilaWhatsApp(id: number, porQuem: string | null, porque: string): Promise<boolean> {
  if (!Number.isInteger(id) || id <= 0) return false;
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return false;
  const [r] = (await pool.execute(
    `UPDATE whatsappFila SET enviadoEm = NOW(), descartadaEm = NOW(), descartadaPor = ?, descartadaPorque = ?
      WHERE id = ? AND enviadoEm IS NULL`,
    [(porQuem || "equipa").slice(0, 80), porque.slice(0, 160), id],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0) > 0;
}

/**
 * O NÚMERO NÃO ESTÁ NO WHATSAPP — d225 (05-12-2026). A ponte perguntou o LID
 * ao WhatsApp («No LID for user») e ele disse que o número não existe: esta
 * linha e as outras que esperam por este número saem da fila riscadas «pela
 * ponte», com o porquê — em vez de se tentarem de 5 em 5 s durante 2 h e
 * caírem nas atrasadas. A Mesa do pedido diz que o cliente não as recebeu
 * (`entrega-das-propostas.ts`). Devolve quantas riscou.
 */
export async function numeroSemWhatsAppNaFila(id: number, porque: string): Promise<number> {
  if (!Number.isInteger(id) || id <= 0) return 0;
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return 0;
  const [rows] = (await pool.execute("SELECT telefone FROM whatsappFila WHERE id = ? LIMIT 1", [id])) as [
    Array<{ telefone: string }>,
    unknown,
  ];
  const telefone = rows[0]?.telefone;
  if (!telefone) return 0;
  const { PORQUE_SEM_WHATSAPP } = await import("./entrega-das-propostas");
  const [r] = (await pool.execute(
    `UPDATE whatsappFila SET emailAutoEm = IF(atrasadaEm IS NULL, NOW(), emailAutoEm),
            enviadoEm = NOW(), descartadaEm = NOW(), descartadaPor = 'ponte', descartadaPorque = ?
      WHERE enviadoEm IS NULL AND editarWaId IS NULL AND RIGHT(telefone, 9) = RIGHT(?, 9)`,
    [(porque && !/não está no whatsapp/i.test(porque) ? `${PORQUE_SEM_WHATSAPP} — ${porque}` : PORQUE_SEM_WHATSAPP).slice(0, 160), telefone],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0);
}

export type MensagemDescartadaWhatsApp = MensagemNaFilaWhatsApp & {
  /** Há quantos minutos foi descartada — contado pela base. */
  haMinutos: number;
  por: string | null;
  porque: string | null;
};

/** As descartadas dos últimos dias, com quem e porquê — o registo que a Mesa mostra recolhido (d124). */
export async function filaWhatsAppDescartadas(dias = 7, limite = 40): Promise<MensagemDescartadaWhatsApp[]> {
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT id, telefone, texto, descartadaPor, descartadaPorque,
            TIMESTAMPDIFF(MINUTE, descartadaEm, NOW()) AS haMinutos
       FROM whatsappFila
      WHERE descartadaEm IS NOT NULL
        AND descartadaEm >= NOW() - INTERVAL ${Math.max(1, Math.min(60, Math.floor(dias)))} DAY
      ORDER BY descartadaEm DESC, id DESC
      LIMIT ${Math.max(1, Math.min(100, Math.floor(limite)))}`,
  )) as [
    Array<{ id: number; telefone: string; texto: string; descartadaPor: string | null; descartadaPorque: string | null; haMinutos: number | string }>,
    unknown,
  ];
  return rows.map((r) => ({
    id: Number(r.id),
    telefone: r.telefone,
    texto: r.texto,
    haMinutos: Math.max(0, Number(r.haMinutos ?? 0)),
    por: r.descartadaPor,
    porque: r.descartadaPorque,
  }));
}

/** As atrasadas — a caixa da Mesa onde a equipa decide (d7). */
export async function filaWhatsAppAtrasadas(limite = 50): Promise<MensagemAtrasadaWhatsApp[]> {
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return [];
  await descartarAtrasadasVelhas(pool as never, true);
  const [rows] = (await pool.execute(
    `SELECT id, telefone, texto, TIMESTAMPDIFF(MINUTE, criadoEm, NOW()) AS haMinutos
       FROM whatsappFila
      WHERE enviadoEm IS NULL AND atrasadaEm IS NOT NULL
      ORDER BY criadoEm ASC, id ASC
      LIMIT ${Math.max(1, Math.min(100, Math.floor(limite)))}`,
  )) as [Array<{ id: number; telefone: string; texto: string; haMinutos: number | string }>, unknown];
  return rows.map((r) => ({
    id: Number(r.id),
    telefone: r.telefone,
    texto: r.texto,
    haMinutos: Math.max(0, Number(r.haMinutos ?? 0)),
  }));
}

/**
 * d229: a fila do WhatsApp com as colunas de hoje, e as atrasadas arrumadas
 * (as velhas e as de pedidos fechados saem) — para o email sem WhatsApp.
 */
/** d229: só as colunas de hoje (quem lê a fila sem passar por aqui). */
export async function garantirAFilaDoWhatsApp(): Promise<void> {
  await ensureFilaWhatsAppTable();
}

export async function arrumarAFilaParaOEmail(): Promise<boolean> {
  // As atrasadas lidas como a Mesa as lê: arruma as velhas e as de pedidos fechados.
  await filaWhatsAppAtrasadas(1);
  return (await getPool()) != null;
}

/**
 * «Enviar» numa atrasada: a equipa decidiu — sai na ronda seguinte da ponte,
 * e a idade passa a contar daqui (não volta a ficar atrasada logo a seguir).
 */
export async function soltarAtrasadaWhatsApp(id: number): Promise<boolean> {
  if (!Number.isInteger(id) || id <= 0) return false;
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return false;
  const [r] = (await pool.execute(
    `UPDATE whatsappFila SET atrasadaEm = NULL, soltaEm = NOW(), emailAutoEm = NULL
      WHERE id = ? AND enviadoEm IS NULL AND atrasadaEm IS NOT NULL AND porEmailEm IS NULL`,
    [id],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0) > 0;
}

// ── Os avisos de pedido novo aos profissionais ──────────────────────────────
//
// "sempre que publicarmos um pedido / enviar aos profissionais o assistente
//  enviar mensagens no wpp para os pro falando sobre o pedido novo" — 20-09-2026.
//
// PORQUE É QUE ISTO É UMA FILA E NÃO UM ENVIO.
//
// Um pedido chega a sete, oito, nove profissionais de uma vez. Mandar ali
// mesmo, dentro do ciclo da distribuição, punha oito primeiros contactos a
// sair do mesmo número no mesmo segundo — que é o padrão de envio em massa
// que faz a Meta banir um número. E não custa um cliente: custa o NÚMERO, e
// um número banido cala a plataforma inteira, a recolha e as propostas com
// ela.
//
// ⚠️ E NÃO BASTAVA PÔR NA `whatsappFila`: as linhas entram lá todas com o
// mesmo `enviarApartirDe` (o atraso do assistente é um número global, não por
// destinatário), tornam-se elegíveis no mesmo instante, e a ponte despacha-as
// numa volta seguida. Enfileirar ali adiava a composição, não a transmissão.
// O espaçamento a sério é esta tabela mais o tecto por passagem em
// `avisosAoProfissionalPorSair` — uma mão-cheia de dez em dez minutos.
//
// UMA LINHA POR (PEDIDO, PROFISSIONAL), PARA SEMPRE. A chave única é o que
// impede a redistribuição e a passagem horária do alcance de o avisarem outra
// vez do mesmo trabalho. Um profissional que receba duas vezes o #310 não
// volta a ler nenhuma.
//
// O TEXTO É GRAVADO JÁ ESCRITO, como na `whatsappFila`, porque leva lá dentro
// o token do link dele — que só existe em claro no instante em que a
// negociação nasce (na base fica um hash). Sem ele a mensagem não tem a única
// coisa accionável que tem. Apaga-se no instante em que a linha sai, e de
// qualquer maneira a linha morre às 24 horas.
let avisosAoProfissionalReady = false;
async function ensureAvisosAoProfissionalTable() {
  if (avisosAoProfissionalReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS avisosAoProfissional (
      id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      pedidoId    INT NOT NULL,
      providerId  INT NOT NULL,
      telefone    VARCHAR(32) NOT NULL,
      texto       TEXT NULL,
      criadoEm    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      validoAte   DATETIME NOT NULL,
      enviadoEm   DATETIME NULL,
      porqueNaoSaiu VARCHAR(40) NULL,
      UNIQUE KEY uq_pedido_pro (pedidoId, providerId),
      KEY idx_por_sair (enviadoEm, porqueNaoSaiu, criadoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  avisosAoProfissionalReady = true;
}

/**
 * Põe um aviso na fila. NUNCA lança.
 *
 * A distribuição é o sítio onde o trabalho CHEGA ao profissional — a
 * negociação já está criada a este ponto. Um aviso que não se consegue
 * enfileirar não pode desfazer isso, tal como o email não desfaz.
 *
 * Devolve `false` quando já lá estava, que é o caso normal numa
 * redistribuição e não é erro nenhum.
 */
export async function porNaFilaDeAvisosAoProfissional(dados: {
  pedidoId: number;
  providerId: number;
  telefone: string;
  texto: string;
  /** Horas até a linha deixar de valer. Um aviso de ontem não interessa a ninguém. */
  validoPorHoras?: number;
}): Promise<boolean> {
  try {
    await ensureAvisosAoProfissionalTable();
    const pool = await getPool();
    if (!pool) return false;
    const horas = Math.max(1, Math.floor(dados.validoPorHoras ?? 24));
    const [r] = (await pool.execute(
      `INSERT IGNORE INTO avisosAoProfissional
         (pedidoId, providerId, telefone, texto, validoAte)
       VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))`,
      [
        dados.pedidoId,
        dados.providerId,
        dados.telefone,
        dados.texto.slice(0, 4096),
        String(horas),
      ],
    )) as any[];
    return Number((r as { affectedRows?: number }).affectedRows ?? 0) > 0;
  } catch (e) {
    console.error("[avisosAoProfissional] não enfileirou", e);
    return false;
  }
}

/**
 * REPOR O AVISO DE UM PEDIDO A UM PROFISSIONAL — 08-10-2026.
 *
 * A fila guarda um aviso por pedido e profissional (`uq_pedido_pro`), e
 * `porNaFilaDeAvisosAoProfissional` ignora o segundo. Quando o valor de um
 * Trabalho CLYON muda, ou volta a ser oferecido, o profissional tem de saber —
 * e o texto de antes já não é verdade. Aqui o aviso volta a estar por sair,
 * com o texto novo, como se nunca tivesse saído.
 */
export async function reporAvisoAoProfissional(dados: {
  pedidoId: number;
  providerId: number;
  telefone: string;
  texto: string;
  validoPorHoras?: number;
}): Promise<boolean> {
  try {
    await ensureAvisosAoProfissionalTable();
    const pool = await getPool();
    if (!pool) return false;
    const horas = Math.max(1, Math.floor(dados.validoPorHoras ?? 24));
    await pool.execute(
      `INSERT INTO avisosAoProfissional (pedidoId, providerId, telefone, texto, validoAte)
       VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))
       ON DUPLICATE KEY UPDATE telefone = VALUES(telefone), texto = VALUES(texto),
         validoAte = VALUES(validoAte), criadoEm = NOW(), enviadoEm = NULL, porqueNaoSaiu = NULL`,
      [dados.pedidoId, dados.providerId, dados.telefone, dados.texto.slice(0, 4096), String(horas)],
    );
    return true;
  } catch (e) {
    console.error("[avisosAoProfissional] não repôs", e);
    return false;
  }
}

/**
 * O AVISO ANTIGO NA FILA NÃO SAI — 08-10-2026. Quando se avisa alguém
 * directamente com um texto novo, o que ainda estava por sair (com o valor e
 * o link de antes) fica dado como substituído — e o texto apagado, como em
 * `fecharAvisoAoProfissional`: leva o token do link.
 */
export async function substituirAvisoPorSairAoProfissional(pedidoId: number, providerId: number): Promise<void> {
  try {
    await ensureAvisosAoProfissionalTable();
    const pool = await getPool();
    if (!pool) return;
    await pool.execute(
      `UPDATE avisosAoProfissional SET texto = NULL, porqueNaoSaiu = 'substituido'
        WHERE pedidoId = ? AND providerId = ? AND enviadoEm IS NULL AND porqueNaoSaiu IS NULL`,
      [pedidoId, providerId],
    );
  } catch (e) {
    console.error("[avisosAoProfissional] não fechou", e);
  }
}

export type AvisoAoProfissionalPorSair = {
  id: number;
  pedidoId: number;
  providerId: number;
  telefone: string;
  texto: string;
};

/**
 * Os avisos que podem sair AGORA — poucos de cada vez, e é o ponto todo.
 *
 * O limite é o espaçamento. Com uma mão-cheia por passagem de dez minutos, os
 * oito profissionais de um pedido são avisados ao longo de vinte minutos em
 * vez de num segundo. É mais lento do que o ideal para ele — quem responde
 * primeiro leva o trabalho — e é a troca aceite: o email e o push já saíram no
 * instante, sem tecto nenhum.
 *
 * RE-CONFIRMA TUDO À SAÍDA, porque entre enfileirar e enviar passaram minutos:
 * o profissional pode ter desligado os avisos, ter sido desactivado, ou ter
 * respondido ao pedido pelo painel. E o pedido pode ter sido cancelado ou
 * fechado com outro — avisar alguém de um trabalho que já não está à venda é
 * a pior mensagem que a CLYON lhe pode mandar.
 */
export async function avisosAoProfissionalPorSair(
  limite = 4,
): Promise<AvisoAoProfissionalPorSair[]> {
  try {
    await ensureAvisosAoProfissionalTable();
    const pool = await getPool();
    if (!pool) return [];
    const n = Math.max(1, Math.min(20, Math.floor(limite)));
    const [rows] = (await pool.execute(
      `SELECT a.id, a.pedidoId, a.providerId, a.telefone, a.texto
         FROM avisosAoProfissional a
         JOIN providers p ON p.id = a.providerId
         JOIN negociacoes n ON n.pedidoId = a.pedidoId AND n.providerId = a.providerId
         JOIN simulatorOrders o ON o.id = a.pedidoId
        WHERE a.enviadoEm IS NULL
          AND a.porqueNaoSaiu IS NULL
          AND a.validoAte > NOW()
          AND a.texto IS NOT NULL
          AND p.isActive = 1 AND p.estado = 'aprovado' AND p.whatsappAvisos = 1
          AND n.estado = 'aberta'
          AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'concluido', 'arquivado'))
          AND NOT EXISTS (
            SELECT 1 FROM negociacoes x
             WHERE x.pedidoId = a.pedidoId AND x.estado = 'acordada'
          )
        ORDER BY a.criadoEm ASC, a.id ASC
        LIMIT ${n}`,
    )) as [Array<Record<string, unknown>>, unknown];
    return rows.map((r) => ({
      id: Number(r.id),
      pedidoId: Number(r.pedidoId),
      providerId: Number(r.providerId),
      telefone: String(r.telefone),
      texto: String(r.texto ?? ""),
    }));
  } catch (e) {
    console.error("[avisosAoProfissional] não leu a fila", e);
    return [];
  }
}

/**
 * Fecha uma linha — saiu, ou não vai sair.
 *
 * O TEXTO É APAGADO NOS DOIS CASOS. Ele leva lá o token do link, e o token é
 * uma chave: quem o tiver abre o pedido sem passar por senha nenhuma. Depois
 * de a mensagem estar no telemóvel dele, esta cópia não serve para mais nada.
 */
export async function fecharAvisoAoProfissional(
  id: number,
  porqueNaoSaiu: string | null = null,
): Promise<void> {
  try {
    await ensureAvisosAoProfissionalTable();
    const pool = await getPool();
    if (!pool) return;
    await pool.execute(
      `UPDATE avisosAoProfissional
          SET texto = NULL,
              enviadoEm = ${porqueNaoSaiu ? "NULL" : "NOW()"},
              porqueNaoSaiu = ?
        WHERE id = ?`,
      [porqueNaoSaiu, id],
    );
  } catch (e) {
    console.error("[avisosAoProfissional] não fechou", e);
  }
}

/**
 * As linhas que passaram da validade, limpas do texto.
 *
 * Corre à boleia da passagem e NÃO gasta do tecto de envios: descartar não é
 * falar com ninguém. Sem isto, um aviso que nunca saiu — porque o interruptor
 * esteve em baixo uma semana — guardava o token e o telefone para sempre.
 */
export async function limparAvisosAoProfissionalVencidos(): Promise<number> {
  try {
    await ensureAvisosAoProfissionalTable();
    const pool = await getPool();
    if (!pool) return 0;
    const [r] = (await pool.execute(
      `UPDATE avisosAoProfissional
          SET texto = NULL, porqueNaoSaiu = 'fora de prazo'
        WHERE enviadoEm IS NULL AND porqueNaoSaiu IS NULL AND validoAte <= NOW()`,
    )) as any[];
    return Number((r as { affectedRows?: number }).affectedRows ?? 0);
  } catch {
    return 0;
  }
}

/**
 * Ele escreveu «parar». Desliga-lhe os avisos, pelo número.
 *
 * PELOS ÚLTIMOS NOVE DÍGITOS, como todo o resto do WhatsApp desta casa: o
 * número chega do WhatsApp com indicativo (`351912345678`) e na ficha dele
 * pode estar gravado de seis maneiras — com espaços, com `+351`, com `00351`,
 * ou só os nove. Comparar em cru era ter um opt-out que falha para metade das
 * pessoas, o que é o mesmo que não ter nenhum.
 *
 * Não devolve nada e não lança: quem chama isto está a meio de responder à
 * ponte, e uma falha aqui não pode fazer cair a mensagem que a pessoa mandou.
 */
export async function desligarAvisosPeloTelefone(telefone: string): Promise<boolean> {
  try {
    await ensureProvidersSchema();
    const pool = await getPool();
    if (!pool) return false;
    const noves = telefone.replace(/\D/g, "").slice(-9);
    if (noves.length !== 9) return false;
    // Devolve se desligou mesmo alguém: é isso que decide se se confirma. Um
    // cliente que escreva «parar» não era de ninguém, e não leva resposta.
    const [r] = (await pool.execute(
      `UPDATE providers
          SET whatsappAvisos = 0, whatsappAvisosEm = NULL
        WHERE whatsappAvisos = 1
          AND RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', ''), 9) = ?`,
      [noves],
    )) as [{ affectedRows?: number }, unknown];
    return Number(r?.affectedRows ?? 0) > 0;
  } catch (e) {
    console.error("[desligarAvisosPeloTelefone]", e);
    return false;
  }
}

/**
 * COMO ESTÁ A FILA DOS AVISOS — 21-09-2026.
 *
 * "Acabei de adicionar trabalho novo mas Revolution não recebeu mensagem no
 *  wpp a avisar."
 *
 * A resposta era invisível. Três fechaduras e uma fila entre a distribuição e
 * o envio — e nenhum ecrã dizia em qual delas o aviso ficou. Quem pergunta
 * «porque é que não chegou» tem de poder ver: quantos estão por sair, quantos
 * saíram, e quantos não saíram e porquê.
 */
export async function comoEstaAFilaDeAvisos(): Promise<{
  porSair: number;
  enviados: number;
  naoSairam: number;
}> {
  const vazio = { porSair: 0, enviados: 0, naoSairam: 0 };
  try {
    await ensureAvisosAoProfissionalTable();
    const pool = await getPool();
    if (!pool) return vazio;
    const [linhas] = (await pool.execute(
      `SELECT
         SUM(enviadoEm IS NULL AND porqueNaoSaiu IS NULL) AS porSair,
         SUM(enviadoEm IS NOT NULL) AS enviados,
         SUM(porqueNaoSaiu IS NOT NULL) AS naoSairam
       FROM avisosAoProfissional`,
    )) as [Array<Record<string, unknown>>, unknown];
    const l = linhas[0] ?? {};
    return {
      porSair: Number(l.porSair ?? 0),
      enviados: Number(l.enviados ?? 0),
      naoSairam: Number(l.naoSairam ?? 0),
    };
  } catch {
    return vazio;
  }
}

/**
 * ⚠️ UM AVISO A QUEM O PEDIU NÃO É UMA CONVERSA — e não pára na mesma porta.
 *
 * *«Essa função não está funcionando: os pros que activaram não recebem
 * nada.»* — 29-09-2026.
 *
 * O aviso saía por `enviarTextoWhatsApp`, que pergunta a
 * `podeOWhatsAppFalarCom` — e essa recusa os números cuja conversa foi
 * ENTREGUE A UMA PESSOA. A ponte faz essa entrega sozinha sempre que alguém
 * da CLYON escreve à mão a um número. Ora a equipa fala com os profissionais
 * pelo WhatsApp todos os dias: os números deles ficavam entregues, o aviso
 * batia na porta, e era arquivado «não saiu» à primeira tentativa. Sem erro,
 * sem ninguém saber.
 *
 * A entrega existe para o CÉREBRO se calar numa conversa que uma pessoa está
 * a ter — não para impedir um aviso que o próprio profissional ligou no
 * painel dele. Aqui só contam as duas coisas que valem para toda a gente: o
 * WhatsApp ligado, e o número não estar bloqueado. A vontade dele já foi
 * vista na fila (`whatsappAvisos = 1`), e «parar» continua a desligá-la.
 */
export async function podeAvisarONumeroWhatsApp(telefone: string): Promise<boolean> {
  if (!(await whatsappLigado())) return false;
  if (await numeroBloqueadoWhatsApp(telefone)) return false;
  return true;
}

/**
 * ESTE NÚMERO É DE UM PROFISSIONAL?
 *
 * Quando os avisos passam a chegar, os profissionais passam a responder — «ok»,
 * «obrigado», «ainda está disponível?». Sem isto, o cérebro lia-os como um
 * cliente novo e respondia «Diga-me o que precisa de levar». Já tinha
 * acontecido uma vez com uma transportadora.
 */
export async function profissionalDoTelefone(
  telefone: string,
): Promise<{ id: number; nome: string; avisos: boolean } | null> {
  try {
    const noves = telefone.replace(/\D/g, "").slice(-9);
    if (noves.length !== 9) return null;
    await ensureProvidersSchema();
    const pool = await getPool();
    if (!pool) return null;
    const [rows] = (await pool.execute(
      `SELECT id, name, whatsappAvisos FROM providers
        WHERE isClyon = 0 AND (estado IS NULL OR estado <> 'apagado')
          AND RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', ''), 9) = ?
        LIMIT 1`,
      [noves],
    )) as [Array<{ id: number; name: string; whatsappAvisos: number }>, unknown];
    const p = rows[0];
    return p ? { id: Number(p.id), nome: String(p.name ?? ""), avisos: Number(p.whatsappAvisos) === 1 } : null;
  } catch (e) {
    console.error("[profissionalDoTelefone]", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * OS PROFISSIONAIS DA MESA DO WHATSAPP — 13-11-2026 (decisão d21).
 *
 * Os telefones das fichas de profissional, pela chave da mesa (os últimos 9
 * dígitos), para o separador «Profissionais». O mesmo critério de
 * `profissionalDoTelefone`: sem a conta da CLYON e sem os apagados. As colunas
 * (`phone`, `isClyon`, `estado`, `name`) estão no CREATE TABLE de
 * `providers` e no ALTER do `estado`. Lança se a base falhar — quem chama
 * decide (a mesa segue sem o separador).
 */
export async function telefonesDosProfissionaisWhatsApp(): Promise<Map<string, { id: number; nome: string }>> {
  const mapa = new Map<string, { id: number; nome: string }>();
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return mapa;
  const [rows] = (await pool.execute(
    `SELECT id, name, RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', ''), 9) AS chave
       FROM providers
      WHERE isClyon = 0 AND (estado IS NULL OR estado <> 'apagado')
        AND phone IS NOT NULL AND phone <> ''
      ORDER BY id DESC`,
  )) as [Array<{ id: number; name: string | null; chave: string | null }>, unknown];
  for (const r of rows) {
    const chave = String(r.chave ?? "");
    if (chave.length < 9 || mapa.has(chave)) continue;
    mapa.set(chave, { id: Number(r.id), nome: String(r.name ?? "") });
  }
  return mapa;
}

/**
 * A CONTA DO CLIENTE COM ESTE TELEFONE — 26-10-2026 (decisão d30).
 *
 * *«Antes de iniciar os pedidos, olhar pelo número de telefone daquele
 * cliente, se ele já tem cadastro.»* — o dono. Quem tem conta não tem de dizer
 * o nome outra vez à Vitória. Pelos últimos 9 dígitos, como os pedidos; as
 * contas da equipa (administradores) ficam de fora. Na dúvida — a base a
 * falhar —, `null`: pergunta-se, como antes.
 */
export async function contaDoClientePeloTelefone(
  telefone: string,
): Promise<{ id: number; nome: string | null } | null> {
  try {
    const noves = telefone.replace(/\D/g, "").slice(-9);
    if (noves.length !== 9) return null;
    const pool = await getPool();
    if (!pool) return null;
    const [rows] = (await pool.execute(
      `SELECT id, name FROM users
        WHERE deletedAt IS NULL AND (role IS NULL OR role <> 'admin')
          AND RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', ''), 9) = ?
        ORDER BY id DESC
        LIMIT 1`,
      [noves],
    )) as [Array<{ id: number; name: string | null }>, unknown];
    const u = rows[0];
    if (!u) return null;
    const nome = typeof u.name === "string" && u.name.trim() ? u.name.trim().slice(0, 120) : null;
    return { id: Number(u.id), nome };
  } catch (e) {
    console.error("[contaDoClientePeloTelefone]", e instanceof Error ? e.message : e);
    return null;
  }
}

// ─── Os lembretes do trabalho do dia ─────────────────────────────────────────

let lembretesDeAgendaReady = false;
async function ensureLembretesDeAgendaTable() {
  if (lembretesDeAgendaReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  /*
   * UM POR TRABALHO E POR DIA — o índice é que o garante.
   *
   * Por dia, e não por trabalho: se o dia for remarcado, o novo dia tem o seu
   * lembrete. E a reserva é um INSERT IGNORE antes de enviar, para duas
   * passagens do cron que se cruzem não mandarem o mesmo lembrete duas vezes.
   */
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS lembretesDeAgenda (
      id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      negociacaoId   INT NOT NULL,
      dia            DATE NOT NULL,
      criadoEm       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      enviadoEm      DATETIME NULL,
      porqueNaoSaiu  VARCHAR(40) NULL,
      UNIQUE KEY uq_negociacao_dia (negociacaoId, dia)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  lembretesDeAgendaReady = true;
}

export type TrabalhoParaLembrar = {
  negociacaoId: number;
  pedidoId: number;
  providerId: number;
  profissional: string;
  telefoneDoProfissional: string | null;
  dataCombinada: Date | null;
  dataAgendada: Date | null;
  servico: string | null;
  localidade: string | null;
  morada: string | null;
  cliente: string | null;
  telefoneDoCliente: string | null;
  /** d64: os vários dias do trabalho — o lembrete chega em cada um. */
  diasDoTrabalhoJson?: string | null;
};

/**
 * Os trabalhos fechados cujo dia está perto de hoje, de quem quer avisos.
 *
 * A janela na consulta é larga de propósito (de ontem a depois de amanhã): o
 * «é hoje?» decide-se em Lisboa, em `naAgenda`, e não num `CURDATE()` de um
 * servidor em UTC. `dia` é o dia de hoje em Lisboa, e deixa de fora quem já
 * teve o lembrete.
 */
export async function trabalhosParaLembrar(dia: string, limite = 30): Promise<TrabalhoParaLembrar[]> {
  try {
    await ensureLembretesDeAgendaTable();
    await ensureSimulatorOrdersTable();
    const pool = await getPool();
    if (!pool) return [];
    const [rows] = (await pool.execute(
      `SELECT n.id AS negociacaoId, n.pedidoId, n.providerId, n.dataCombinada,
              o.dataAgendada, o.diasDoTrabalhoJson, o.serviceType, o.city, o.address, o.contactName, o.contactPhone,
              p.name AS profissional, p.phone AS telefoneDoProfissional
         FROM negociacoes n
         JOIN providers p ON p.id = n.providerId
         JOIN simulatorOrders o ON o.id = n.pedidoId
        WHERE n.estado = 'acordada'
          AND n.execucaoEnviadaEm IS NULL AND n.confirmadoEm IS NULL AND n.pagoEm IS NULL
          AND p.isActive = 1 AND p.whatsappAvisos = 1
          AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'concluido', 'arquivado'))
          AND (COALESCE(n.dataCombinada, o.dataAgendada)
              BETWEEN DATE_SUB(NOW(), INTERVAL 1 DAY) AND DATE_ADD(NOW(), INTERVAL 2 DAY)
            -- d64: num trabalho em vários dias, também nos dias seguintes ao primeiro.
            OR o.diasDoTrabalhoJson LIKE ?)
          AND NOT EXISTS (
            SELECT 1 FROM lembretesDeAgenda l WHERE l.negociacaoId = n.id AND l.dia = ?
          )
        LIMIT ${Math.max(1, Math.min(100, Math.floor(limite)))}`,
      [`%"dia":"${dia}"%`, dia],
    )) as [Array<Record<string, unknown>>, unknown];
    return rows.map((r) => ({
      negociacaoId: Number(r.negociacaoId),
      pedidoId: Number(r.pedidoId),
      providerId: Number(r.providerId),
      profissional: String(r.profissional ?? ""),
      telefoneDoProfissional: (r.telefoneDoProfissional as string) ?? null,
      dataCombinada: (r.dataCombinada as Date) ?? null,
      dataAgendada: (r.dataAgendada as Date) ?? null,
      diasDoTrabalhoJson: (r.diasDoTrabalhoJson as string) ?? null,
      servico: (r.serviceType as string) ?? null,
      localidade: (r.city as string) ?? null,
      morada: (r.address as string) ?? null,
      cliente: (r.contactName as string) ?? null,
      telefoneDoCliente: (r.contactPhone as string) ?? null,
    }));
  } catch (e) {
    console.error("[trabalhosParaLembrar]", e instanceof Error ? e.message : e);
    return [];
  }
}

/** Reserva o lembrete de hoje. `false` = outra passagem já o reservou. */
export async function reservarLembrete(negociacaoId: number, dia: string): Promise<boolean> {
  try {
    await ensureLembretesDeAgendaTable();
    const pool = await getPool();
    if (!pool) return false;
    const [r] = (await pool.execute(
      "INSERT IGNORE INTO lembretesDeAgenda (negociacaoId, dia) VALUES (?, ?)",
      [negociacaoId, dia],
    )) as [{ affectedRows?: number }, unknown];
    return Number(r?.affectedRows ?? 0) > 0;
  } catch (e) {
    console.error("[reservarLembrete]", e instanceof Error ? e.message : e);
    return false;
  }
}

export async function fecharLembrete(
  negociacaoId: number,
  dia: string,
  porqueNaoSaiu: string | null,
): Promise<void> {
  try {
    const pool = await getPool();
    if (!pool) return;
    await pool.execute(
      `UPDATE lembretesDeAgenda
          SET enviadoEm = ${porqueNaoSaiu ? "NULL" : "NOW()"}, porqueNaoSaiu = ?
        WHERE negociacaoId = ? AND dia = ?`,
      [porqueNaoSaiu, negociacaoId, dia],
    );
  } catch (e) {
    console.error("[fecharLembrete]", e instanceof Error ? e.message : e);
  }
}

// ─── O aviso ao cliente e ao profissional quando o dia do trabalho muda ──────
//
// «Sim, avise o cliente pelo WhatsApp.» e, no mesmo dia, «Avise também o
// profissional quando a data mudar.» — 01-10-2026. Os textos e as decisões
// vivem em `aviso-de-data-ao-cliente.ts` e `aviso-de-data-ao-profissional.ts`;
// aqui fica só o que precisa da base.
//
// UMA LINHA POR TRABALHO (negociação), reaproveitada a cada volta de mudanças.
// Uma volta começa na primeira mudança depois do último aviso e acaba quando a
// passagem do assistente a fecha — os dois lados de uma vez. `versao` sobe a
// cada mudança: a passagem só fecha a volta que leu, e uma mudança que entre
// entre a leitura e o fecho não se perde.
//
//   · `conhecida` — o dia que o CLIENTE sabia no início da volta;
//   · `proSabe` / `proPrecisaDeAviso` — o mesmo para o PROFISSIONAL, que só é
//     avisado do que a CLYON lhe mudou: o que ele próprio marcou, já sabe.
//     A regra está em `proximaVolta`, testada sem base.
//
// As datas são DATETIME, como `dataCombinada` e `dataAgendada`: copiam-se de
// uma delas e têm de se ler da mesma maneira.
//
// Sem nome, sem telefone: os números lêem-se do pedido e do profissional na
// hora de enviar.
let avisosDeDataReady = false;
async function ensureAvisosDeDataTable() {
  if (avisosDeDataReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS avisosDeDataAoCliente (
      negociacaoId        INT NOT NULL PRIMARY KEY,
      pedidoId            INT NOT NULL,
      conhecida           DATETIME NULL,
      versao              INT NOT NULL DEFAULT 1,
      mudadaEm            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      fechadoEm           DATETIME NULL,
      porqueNaoSaiu       VARCHAR(40) NULL,
      proSabe             DATETIME NULL,
      proPrecisaDeAviso   TINYINT(1) NOT NULL DEFAULT 0,
      porqueNaoSaiuAoPro  VARCHAR(40) NULL,
      KEY idx_por_sair (fechadoEm, mudadaEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  /*
   * O lado do profissional chegou umas horas depois da tabela, que já existia
   * na base. O CREATE não acrescenta colunas a uma tabela que já lá está; daí
   * os ALTER à parte, que falham em silêncio quando a coluna já existe.
   */
  for (const coluna of [
    "proSabe DATETIME NULL",
    "proPrecisaDeAviso TINYINT(1) NOT NULL DEFAULT 0",
    "porqueNaoSaiuAoPro VARCHAR(40) NULL",
  ]) {
    await pool.execute(`ALTER TABLE avisosDeDataAoCliente ADD COLUMN ${coluna}`).catch(() => {});
  }
  avisosDeDataReady = true;
}

/**
 * «Este trabalho mudou de dia» — chamada pelas duas rotas que gravam a data.
 *
 * `antes` é a `dataCombinada` que estava; sem ela, toda a gente sabia o dia que
 * o cliente pediu (`dataAgendada`), e é esse que conta.
 *
 * Lê a volta e escreve a seguinte DENTRO de uma transacção, com a linha presa
 * (`FOR UPDATE`): duas mudanças ao mesmo tempo no mesmo trabalho — o arrasto do
 * backoffice e o «Marcar» do profissional — não podem ler as duas a mesma volta.
 *
 * NUNCA LANÇA. A data já está gravada quando isto corre: um aviso que não se
 * consegue registar não pode desfazer a mudança nem virar erro no ecrã.
 */
export async function registarMudancaDeData(dados: {
  negociacaoId: number;
  pedidoId: number;
  antes: Date | null;
  porQuem: "clyon" | "profissional";
  /**
   * Quem chama já sabe o «antes», e `null` quer mesmo dizer «não havia dia».
   * É a edição do pedido (`avisar-quem-tem-o-trabalho.ts`): quando regista, a
   * `dataAgendada` da base já é a nova, e lê-la aqui dava o dia novo como o
   * velho — e o primeiro dia marcado nunca era avisado.
   */
  antesJaLido?: boolean;
}): Promise<void> {
  let conn: mysql.PoolConnection | null = null;
  try {
    await ensureAvisosDeDataTable();
    const pool = await getPool();
    if (!pool) return;
    const { proximaVolta } = await import("@/lib/aviso-de-data-ao-cliente");
    conn = await pool.getConnection();
    await conn.beginTransaction();

    let antes = dados.antes;
    if (!antes && !dados.antesJaLido) {
      const [o] = (await conn.execute("SELECT dataAgendada FROM simulatorOrders WHERE id = ? LIMIT 1", [
        dados.pedidoId,
      ])) as [Array<{ dataAgendada: Date | null }>, unknown];
      antes = o[0]?.dataAgendada ? new Date(o[0].dataAgendada) : null;
    }

    const [linhas] = (await conn.execute(
      `SELECT fechadoEm, conhecida, proSabe, proPrecisaDeAviso
         FROM avisosDeDataAoCliente WHERE negociacaoId = ? LIMIT 1 FOR UPDATE`,
      [dados.negociacaoId],
    )) as [
      Array<{ fechadoEm: Date | null; conhecida: Date | null; proSabe: Date | null; proPrecisaDeAviso: number }>,
      unknown,
    ];
    const l = linhas[0];
    const data = (v: Date | null) => (v ? new Date(v) : null);
    const nova = proximaVolta(
      l
        ? {
            aberta: l.fechadoEm == null,
            conhecida: data(l.conhecida),
            proSabe: data(l.proSabe),
            proPrecisaDeAviso: Number(l.proPrecisaDeAviso) === 1,
          }
        : null,
      { antes, porQuem: dados.porQuem },
    );

    await conn.execute(
      `INSERT INTO avisosDeDataAoCliente
         (negociacaoId, pedidoId, conhecida, proSabe, proPrecisaDeAviso, mudadaEm)
       VALUES (?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
         pedidoId = VALUES(pedidoId),
         conhecida = VALUES(conhecida),
         proSabe = VALUES(proSabe),
         proPrecisaDeAviso = VALUES(proPrecisaDeAviso),
         versao = versao + 1,
         mudadaEm = NOW(),
         fechadoEm = NULL,
         porqueNaoSaiu = NULL,
         porqueNaoSaiuAoPro = NULL`,
      [dados.negociacaoId, dados.pedidoId, nova.conhecida, nova.proSabe, nova.proPrecisaDeAviso ? 1 : 0],
    );
    await conn.commit();
  } catch (e) {
    try {
      await conn?.rollback();
    } catch {
      /* a ligação já caiu — o erro de cima é o que interessa */
    }
    console.error("[registarMudancaDeData]", e instanceof Error ? e.message : e);
  } finally {
    conn?.release();
  }
}

export type AvisoDeDataPorSair = {
  negociacaoId: number;
  pedidoId: number;
  versao: number;
  conhecida: Date | null;
  proSabe: Date | null;
  proPrecisaDeAviso: boolean;
  dataCombinada: Date | null;
  estado: string;
  estadoDoPedido: string | null;
  confirmadoEm: Date | null;
  pagoEm: Date | null;
  execucaoEnviadaEm: Date | null;
  servico: string | null;
  localidade: string | null;
  cliente: string | null;
  telefoneDoCliente: string | null;
  profissional: string | null;
  telefoneDoProfissional: string | null;
};

/**
 * As voltas cuja data já assentou — a última mudança tem mais de `minutos`.
 *
 * A conta do tempo é do MySQL (`NOW()` dos dois lados), pela razão escrita em
 * `guardarNaFilaWhatsApp`: dois relógios na mesma decisão dão segundos a mais
 * ou a menos que ninguém liga ao relógio.
 */
export async function avisosDeDataPorSair(minutos: number, limite: number): Promise<AvisoDeDataPorSair[]> {
  try {
    await ensureAvisosDeDataTable();
    const pool = await getPool();
    if (!pool) return [];
    /*
     * A limpeza à boleia, como na fila: as voltas fechadas há um mês já não
     * servem para nada, e as que ficaram abertas de um trabalho apagado (a
     * purga leva o pedido, esta linha fica sem par no JOIN) nunca mais saem.
     */
    await pool
      .execute(
        `DELETE FROM avisosDeDataAoCliente
          WHERE (fechadoEm IS NOT NULL AND fechadoEm < NOW() - INTERVAL 30 DAY)
             OR (fechadoEm IS NULL AND mudadaEm < NOW() - INTERVAL 30 DAY)
          LIMIT 200`,
      )
      .catch(() => {});
    const [rows] = (await pool.execute(
      `SELECT a.negociacaoId, a.pedidoId, a.versao, a.conhecida, a.proSabe, a.proPrecisaDeAviso,
              n.dataCombinada, n.estado, n.confirmadoEm, n.pagoEm, n.execucaoEnviadaEm,
              o.status AS estadoDoPedido, o.serviceType, o.city, o.contactName, o.contactPhone,
              p.name AS profissional, p.phone AS telefoneDoProfissional
         FROM avisosDeDataAoCliente a
         JOIN negociacoes n ON n.id = a.negociacaoId
         JOIN simulatorOrders o ON o.id = a.pedidoId
         LEFT JOIN providers p ON p.id = n.providerId
        WHERE a.fechadoEm IS NULL
          AND a.mudadaEm <= NOW() - INTERVAL ? MINUTE
        ORDER BY a.mudadaEm ASC
        LIMIT ${Math.max(1, Math.min(100, Math.floor(limite)))}`,
      [String(Math.max(0, Math.floor(minutos)))],
    )) as [Array<Record<string, unknown>>, unknown];
    const data = (v: unknown) => (v ? new Date(v as string) : null);
    return rows.map((r) => ({
      negociacaoId: Number(r.negociacaoId),
      pedidoId: Number(r.pedidoId),
      versao: Number(r.versao),
      conhecida: data(r.conhecida),
      proSabe: data(r.proSabe),
      proPrecisaDeAviso: Number(r.proPrecisaDeAviso) === 1,
      dataCombinada: data(r.dataCombinada),
      estado: String(r.estado ?? ""),
      estadoDoPedido: (r.estadoDoPedido as string) ?? null,
      confirmadoEm: data(r.confirmadoEm),
      pagoEm: data(r.pagoEm),
      execucaoEnviadaEm: data(r.execucaoEnviadaEm),
      servico: (r.serviceType as string) ?? null,
      localidade: (r.city as string) ?? null,
      cliente: (r.contactName as string) ?? null,
      telefoneDoCliente: (r.contactPhone as string) ?? null,
      profissional: (r.profissional as string) ?? null,
      telefoneDoProfissional: (r.telefoneDoProfissional as string) ?? null,
    }));
  } catch (e) {
    console.error("[avisosDeDataPorSair]", e instanceof Error ? e.message : e);
    return [];
  }
}

/**
 * Fecha a volta que se leu — e só essa, e os dois lados de uma vez.
 *
 * Se entretanto alguém voltou a mexer na data, `versao` já subiu e isto não
 * toca em nada: a volta continua aberta e sai na passagem seguinte, com o dia
 * novo. Cada `porque…` NULL quer dizer que esse lado saiu.
 */
export async function fecharAvisoDeData(
  negociacaoId: number,
  versao: number,
  porqueNaoSaiu: string | null,
  porqueNaoSaiuAoPro: string | null,
): Promise<void> {
  try {
    const pool = await getPool();
    if (!pool) return;
    await pool.execute(
      `UPDATE avisosDeDataAoCliente
          SET fechadoEm = NOW(), porqueNaoSaiu = ?, porqueNaoSaiuAoPro = ?
        WHERE negociacaoId = ? AND versao = ? AND fechadoEm IS NULL`,
      [porqueNaoSaiu, porqueNaoSaiuAoPro, negociacaoId, versao],
    );
  } catch (e) {
    console.error("[fecharAvisoDeData]", e instanceof Error ? e.message : e);
  }
}

/**
 * Este número levou um aviso de data há menos de `horas`? Devolve o pedido.
 *
 * É o que faz a resposta dele ir para uma pessoa e não para o assistente —
 * ver `aviso-de-data-ao-cliente.ts`. Só conta o que SAIU (`porqueNaoSaiu`
 * NULL), e compara os últimos nove dígitos, como o resto da casa.
 *
 * Na dúvida (base em baixo), `null`: a conversa segue como seguia antes.
 */
export async function avisoDeDataRecente(
  telefone: string,
  horas: number,
): Promise<{ pedidoId: number } | null> {
  try {
    const noves = telefone.replace(/\D/g, "").slice(-9);
    if (noves.length !== 9) return null;
    await ensureAvisosDeDataTable();
    const pool = await getPool();
    if (!pool) return null;
    const [rows] = (await pool.execute(
      `SELECT a.pedidoId
         FROM avisosDeDataAoCliente a
         JOIN simulatorOrders o ON o.id = a.pedidoId
        WHERE a.fechadoEm IS NOT NULL
          AND a.porqueNaoSaiu IS NULL
          AND a.fechadoEm >= NOW() - INTERVAL ? HOUR
          AND RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) = ?
        ORDER BY a.fechadoEm DESC
        LIMIT 1`,
      [String(Math.max(1, Math.floor(horas))), noves],
    )) as [Array<{ pedidoId: number }>, unknown];
    return rows[0] ? { pedidoId: Number(rows[0].pedidoId) } : null;
  } catch (e) {
    console.error("[avisoDeDataRecente]", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Quantos profissionais activos já disseram que sim. Para o cartão do painel. */
export async function quantosProfissionaisQueremAvisos(): Promise<{
  sim: number;
  total: number;
}> {
  try {
    await ensureProvidersSchema();
    const pool = await getPool();
    if (!pool) return { sim: 0, total: 0 };
    const [rows] = (await pool.execute(
      `SELECT COUNT(*) AS total, SUM(whatsappAvisos = 1) AS sim
         FROM providers
        WHERE isActive = 1 AND estado = 'aprovado' AND isClyon = 0`,
    )) as [Array<{ total: number; sim: number | null }>, unknown];
    return {
      sim: Number(rows[0]?.sim ?? 0),
      total: Number(rows[0]?.total ?? 0),
    };
  } catch {
    return { sim: 0, total: 0 };
  }
}

/**
 * Ele disse que sim, ou que não. É o próprio a decidir e mais ninguém.
 *
 * A DATA É A PROVA. Guardar só o «sim» deixava-nos sem resposta no dia em que
 * alguém pergunta desde quando — e essa pergunta faz-se sempre depois de uma
 * queixa. Ao desligar, a data é limpa: o consentimento acabou naquele momento
 * e guardar a data de um sim revogado só serviria para o confundir com um vivo.
 */
export async function definirAvisosNoWhatsApp(
  providerId: number,
  quer: boolean,
): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `UPDATE providers
        SET whatsappAvisos = ?, whatsappAvisosEm = ${quer ? "NOW()" : "NULL"}
      WHERE id = ?`,
    [quer ? 1 : 0, providerId],
  );
}

// ── Números bloqueados no WhatsApp da plataforma ────────────────────────────
//
// O mesmo gesto do ecrã "Bloqueados" do Winapp, mas para o cérebro DAQUI: um
// número bloqueado não recebe nada do site (nem propostas, nem respostas) e o
// que ele escrever é ignorado. Serve para os contactos pessoais e para quem
// o dono decidir que o assunto não é com o site. Compara-se pelos últimos 9
// dígitos, como no resto do WhatsApp da plataforma.
let bloqueadosWhatsAppReady = false;
async function ensureWhatsappBloqueadosTable() {
  if (bloqueadosWhatsAppReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappBloqueados (
      id        INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone  VARCHAR(32) NOT NULL,
      nota      VARCHAR(255) NULL,
      criadoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_telefone (telefone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  bloqueadosWhatsAppReady = true;
}

function soDigitos(telefone: string): string {
  return telefone.replace(/\D/g, "");
}

export async function bloquearNumeroWhatsApp(telefone: string, nota?: string): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) throw new Error("Número demasiado curto");
  await ensureWhatsappBloqueadosTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `INSERT INTO whatsappBloqueados (telefone, nota) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE nota = VALUES(nota)`,
    [digitos, nota?.trim() || null],
  );
}

export async function desbloquearNumeroWhatsApp(telefone: string): Promise<void> {
  await ensureWhatsappBloqueadosTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "DELETE FROM whatsappBloqueados WHERE RIGHT(telefone, 9) = RIGHT(?, 9)",
    [soDigitos(telefone)],
  );
}

export async function listarNumerosBloqueadosWhatsApp(): Promise<
  Array<{ telefone: string; nota: string | null; criadoEm: string }>
> {
  await ensureWhatsappBloqueadosTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    "SELECT telefone, nota, criadoEm FROM whatsappBloqueados ORDER BY criadoEm DESC",
  )) as [Array<{ telefone: string; nota: string | null; criadoEm: string }>, unknown];
  return rows;
}

export async function numeroBloqueadoWhatsApp(telefone: string): Promise<boolean> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return false;
  await ensureWhatsappBloqueadosTable();
  const pool = await getPool();
  if (!pool) return false;
  const [rows] = (await pool.execute(
    "SELECT 1 FROM whatsappBloqueados WHERE RIGHT(telefone, 9) = RIGHT(?, 9) LIMIT 1",
    [digitos],
  )) as [unknown[], unknown];
  return rows.length > 0;
}

// ── Conversas interrompidas e o interruptor geral ───────────────────────────
//
// Interromper é o gesto do meio: o número continua a ser cliente (nada de
// bloqueio), mas quem fala agora é uma PESSOA — o cérebro cala-se até alguém
// carregar em "Devolver ao site". É posto pelo backoffice, ou pelo próprio
// Winapp quando o dono responde à mão no WhatsApp: responder à mão é a forma
// mais natural de dizer "esta é minha".
//
// O interruptor geral corta tudo de uma vez. Sem linha na tabela está LIGADO:
// o cérebro nasceu a funcionar e desligar é a excepção — e quem o desliga vê
// no painel um interruptor vermelho, não uma ausência.
let whatsappEstadoReady = false;
async function ensureWhatsappEstadoTables() {
  if (whatsappEstadoReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappInterrompidos (
      id        INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone  VARCHAR(32) NOT NULL,
      motivo    VARCHAR(255) NULL,
      criadoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_telefone (telefone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappEstado (
      id            TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      ligado        TINYINT(1) NOT NULL DEFAULT 1,
      actualizadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  /*
   * A SAÚDE DA COMPREENSÃO — a avaria que não se via.
   *
   * A 14-09-2026 a quota do modelo (então o Gemini) esgotou-se. O assistente passou o dia a
   * responder por palavras-chave a clientes que escreviam frases normais
   * («Sim serve», «Aceito a proposta da Revolution»), e não houve UM sinal em
   * lado nenhum: a falha é apanhada e o caminho antigo segue, que é o
   * comportamento certo — mas ninguém ficou a saber. O dono descobriu a ler
   * uma conversa à mão, um dia depois.
   *
   * Duas colunas na linha de estado que já existe: quando falhou pela última
   * vez, e porquê, nas palavras de quem recusou. Limpa-se à primeira leitura
   * que corra bem.
   */
  for (const sql of [
    `ALTER TABLE whatsappEstado ADD COLUMN compreensaoFalhouEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE whatsappEstado ADD COLUMN compreensaoMotivo VARCHAR(400) NULL DEFAULT NULL`,
    /*
     * QUEM ESTÁ DE CASTIGO POR FALTA DE QUOTA, E ATÉ QUANDO.
     *
     * Com o `gemini-2.5-flash` esgotado, cada frase de cada cliente gastava
     * uma chamada condenada antes de chegar ao modelo que ainda podia
     * responder. O «descanso» saiu na d228 (05-12-2026), com o Gemini; a
     * coluna fica (aditiva), sem uso.
     */
    `ALTER TABLE whatsappEstado ADD COLUMN modelosEmDescanso TEXT NULL DEFAULT NULL`,
    /*
     * QUANDO A PONTE VEIO CÁ PELA ÚLTIMA VEZ.
     *
     * Quando ela morre, o site continua a parecer normal: o assistente
     * escreve, a fila enche-se, e ninguém vê. Uma cliente ficou sem resposta
     * uma manhã inteira e a pergunta «porquê?» não tinha onde ser respondida.
     * Ver `ponte-viva.ts`.
     */
    `ALTER TABLE whatsappEstado ADD COLUMN ponteVistaEm DATETIME NULL DEFAULT NULL`,
    // d33 (01-12-2026): quando o email da ponte calada saiu nesta avaria (NULL = armado).
    `ALTER TABLE whatsappEstado ADD COLUMN ponteAvisadaEm DATETIME NULL DEFAULT NULL`,
    /*
     * QUEM ENTREGOU, E QUANDO A EQUIPA RESPONDEU — 25-11-2026 (d112). A
     * entrega feita porque uma pessoa respondeu volta à Vitória ao fim de 24 h
     * sem a equipa (`volta-a-vitoria.ts`); as feitas por uma razão ficam. O
     * `quem` separa-as daqui para a frente (as antigas lêem-se pelo motivo), o
     * `respostaEm` é a última resposta à mão que a ponte avisou, e o
     * `retomadaAteId` a última mensagem do cliente que a Vitória já tratou
     * quando a conversa voltou.
     */
    `ALTER TABLE whatsappInterrompidos ADD COLUMN quem VARCHAR(16) NULL DEFAULT NULL`,
    `ALTER TABLE whatsappInterrompidos ADD COLUMN respostaEm DATETIME NULL DEFAULT NULL`,
    `ALTER TABLE whatsappInterrompidos ADD COLUMN retomadaAteId BIGINT UNSIGNED NULL DEFAULT NULL`,
    // d197-F0 (03-12-2026): o código do motivo (`motivos-de-passagem.ts`), para contar.
    `ALTER TABLE whatsappInterrompidos ADD COLUMN codigo VARCHAR(32) NULL DEFAULT NULL`,
    /*
     * d197-F0 — O DIÁRIO DAS PASSAGENS. A entrega apaga-se quando a conversa
     * volta à Vitória; para contar as passagens por motivo, cada entrega nova
     * (ou com motivo novo) deixa aqui uma linha. Só números e o motivo da
     * equipa; o telefone fica para juntar ao pedido no painel.
     */
    `CREATE TABLE IF NOT EXISTS passagensAEquipa (
      id        INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone  VARCHAR(32) NOT NULL,
      codigo    VARCHAR(32) NOT NULL,
      motivo    VARCHAR(255) NULL,
      quem      VARCHAR(16) NULL,
      criadoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_passagens_em (criadoEm),
      KEY idx_passagens_codigo (codigo, criadoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  ]) {
    await pool.execute(sql).catch(() => {});
  }
  whatsappEstadoReady = true;
}

/**
 * A última leitura correu bem, ou não — e porquê.
 *
 * Nunca atira: isto é um termómetro, e um termómetro avariado não pode
 * impedir o assistente de responder. `null` limpa — a leitura voltou.
 */
export async function anotarSaudeDaCompreensao(motivo: string | null): Promise<void> {
  try {
    await ensureWhatsappEstadoTables();
    const pool = await getPool();
    if (!pool) return;
    await pool.execute(
      motivo == null
        ? `INSERT INTO whatsappEstado (id, compreensaoFalhouEm, compreensaoMotivo)
           VALUES (1, NULL, NULL)
           ON DUPLICATE KEY UPDATE compreensaoFalhouEm = NULL, compreensaoMotivo = NULL`
        : `INSERT INTO whatsappEstado (id, compreensaoFalhouEm, compreensaoMotivo)
           VALUES (1, NOW(), ?)
           ON DUPLICATE KEY UPDATE compreensaoFalhouEm = NOW(), compreensaoMotivo = VALUES(compreensaoMotivo)`,
      motivo == null ? [] : [motivo.slice(0, 400)],
    );
  } catch {
    /* um termómetro não trava o doente */
  }
}

/**
 * A ponte esteve cá agora. Carimba-se a hora e mais nada.
 *
 * NUNCA ATIRA, e é por isso que quem chama não precisa de esperar por ela: é
 * um relógio ao lado da porta, e um relógio avariado não pode fechar a porta.
 * A ponte bate aqui de cinco em cinco segundos — se este `UPDATE` falhar, o
 * seguinte corrige, e o pior que acontece é o painel dizer que ela demorou.
 */
export async function carimbarPonte(): Promise<void> {
  try {
    await ensureWhatsappEstadoTables();
    const pool = await getPool();
    if (!pool) return;
    await pool.execute(
      `INSERT INTO whatsappEstado (id, ponteVistaEm) VALUES (1, NOW())
       ON DUPLICATE KEY UPDATE ponteVistaEm = NOW()`,
    );
  } catch {
    /* um relógio não tranca a porta */
  }
}

/**
 * Quando a ponte veio pela última vez. `null` = nunca, ou não se conseguiu ler.
 *
 * ⚠️ A IDADE CONTA-SE NA BASE, COM O RELÓGIO DA BASE DOS DOIS LADOS
 * — 29-09-2026.
 *
 * O painel dizia «A ponte não vem há 1 h» com a ponte viva, a receber
 * mensagens e a carimbar de cinco em cinco segundos. Uma tarde e uma noite à
 * procura de uma avaria na ponte, no Railway e no Serverless — e a avaria era
 * o relógio deste lado.
 *
 * O carimbo é escrito pelo MySQL com `NOW()`, que no Railway é UTC. E era lido
 * pelo `mysql2`, que converte um DATETIME para `Date` no fuso DO PROCESSO — e o
 * processo do site corre em `Europe/Lisbon`, porque `instrumentation.ts` o põe
 * assim no arranque. «20:56» escrito em UTC era lido como «20:56 de Lisboa»,
 * ou seja 19:56 UTC: uma hora no passado. No Verão, o painel dizia «há 1 h»
 * SEMPRE, com a ponte morta ou viva. No Inverno Lisboa é UTC e o erro some —
 * que é a pior espécie de avaria, a que volta com a mudança da hora.
 *
 * `TIMESTAMPDIFF(SECOND, ponteVistaEm, NOW())` faz a conta com o mesmo relógio
 * nos dois termos, e o fuso de quem lê deixa de entrar. O resultado volta como
 * um instante verdadeiro (agora menos a idade), para o painel continuar a
 * receber uma HORA e a contar com o relógio de quem está a olhar.
 */
export async function quandoAPonteVeio(): Promise<Date | null> {
  try {
    await ensureWhatsappEstadoTables();
    const pool = await getPool();
    if (!pool) return null;
    const [rows] = (await pool.execute(
      "SELECT TIMESTAMPDIFF(SECOND, ponteVistaEm, NOW()) AS haSegundos FROM whatsappEstado WHERE id = 1",
    )) as [Array<{ haSegundos: number | string | null }>, unknown];
    const bruto = rows[0]?.haSegundos;
    if (bruto == null) return null;
    const haSegundos = Number(bruto);
    if (!Number.isFinite(haSegundos)) return null;
    // Um carimbo «no futuro» é o relógio da base a acertar-se: conta como agora.
    return new Date(Date.now() - Math.max(0, haSegundos) * 1000);
  } catch {
    return null;
  }
}

/** O que o painel mostra sobre a compreensão: null quando está de pé. */
export async function saudeDaCompreensao(): Promise<{ quando: string; motivo: string } | null> {
  try {
    await ensureWhatsappEstadoTables();
    const pool = await getPool();
    if (!pool) return null;
    const [rows] = (await pool.execute(
      "SELECT compreensaoFalhouEm, compreensaoMotivo FROM whatsappEstado WHERE id = 1",
    )) as [Array<{ compreensaoFalhouEm: Date | null; compreensaoMotivo: string | null }>, unknown];
    const r = rows[0];
    if (!r?.compreensaoFalhouEm) return null;
    return {
      quando: String(r.compreensaoFalhouEm),
      motivo: r.compreensaoMotivo ?? "sem motivo registado",
    };
  } catch {
    return null;
  }
}

/**
 * ENTREGAR A CONVERSA A UMA PESSOA — o assistente cala-se até alguém a devolver.
 *
 * QUEM ENTREGA — 10-11-2026 (d23). Quando é a Vitória (por omissão: todas as
 * portas dela chamam isto sem o terceiro argumento), a equipa do WhatsApp
 * recebe um aviso no telemóvel, com o n.º do pedido ou o contacto — antes, a
 * conversa ficava calada e ninguém sabia. Quando é uma pessoa («pessoa»: a
 * resposta à mão no telemóvel, o botão do backoffice, o fecho desfeito), quem
 * a entregou já a tem — não se avisa ninguém. Só a PRIMEIRA entrega avisa: um
 * número já entregue que volta a passar aqui só muda o motivo.
 */
export async function interromperNumeroWhatsApp(
  telefone: string,
  motivo?: string,
  quem: "vitoria" | "pessoa" = "vitoria",
  codigoExplicito?: import("./motivos-de-passagem").CodigoDePassagem | null,
): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) throw new Error("Número demasiado curto");
  await ensureWhatsappEstadoTables();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const jaEstava = await numeroInterrompidoWhatsApp(digitos).catch(() => false);
  /*
   * E A RESPOSTA À MÃO NÃO APAGA UMA RAZÃO — 25-11-2026 (d112). Quem fez a
   * entrega fica escrito, e a resposta à mão marca a hora (`respostaEm`). Se a
   * conversa já estava entregue por uma razão (o cliente pediu uma pessoa, um
   * limite da Vitória, o «Assumir»), a resposta à mão a seguir não lhe troca o
   * motivo: continua com a equipa, sem prazo. Ver `volta-a-vitoria.ts`.
   */
  const { entregaPorResposta, guardaOMotivoDeAntes } = await import("./volta-a-vitoria");
  const agora = { motivo: motivo?.trim() || null, quem };
  const porResposta = entregaPorResposta(agora);
  const antes = await entregaDoNumeroWhatsApp(digitos).catch(() => null);
  if (guardaOMotivoDeAntes(antes ? { ...antes, emVigor: jaEstava } : null, agora)) {
    await pool.execute(
      "UPDATE whatsappInterrompidos SET respostaEm = CURRENT_TIMESTAMP WHERE RIGHT(telefone, 9) = RIGHT(?, 9)",
      [digitos],
    );
    return;
  }
  const { codigoDoMotivo } = await import("./motivos-de-passagem");
  const codigo = codigoDoMotivo(agora.motivo, codigoExplicito);
  await pool.execute(
    `INSERT INTO whatsappInterrompidos (telefone, motivo, quem, respostaEm, codigo)
       VALUES (?, ?, ?, ${porResposta ? "CURRENT_TIMESTAMP" : "NULL"}, ?)
     ON DUPLICATE KEY UPDATE motivo = VALUES(motivo), quem = VALUES(quem), respostaEm = VALUES(respostaEm), codigo = VALUES(codigo)`,
    [digitos, agora.motivo, quem, codigo],
  );
  // d197-F0: uma linha no diário quando a entrega é nova ou o motivo mudou (não conta duas vezes a mesma).
  if (!jaEstava || (antes?.motivo ?? null) !== agora.motivo) {
    await pool
      .execute("INSERT INTO passagensAEquipa (telefone, codigo, motivo, quem) VALUES (?, ?, ?, ?)", [
        digitos,
        codigo,
        agora.motivo ? agora.motivo.slice(0, 255) : null,
        quem,
      ])
      .catch(() => {});
  }
  if (quem === "vitoria" && !jaEstava) {
    const { avisarAEquipaDaEntrega } = await import("./avisos-a-equipa-na-base");
    await avisarAEquipaDaEntrega(digitos, motivo?.trim() || null);
  }
}

/**
 * UMA PASSAGEM À EQUIPA QUE NÃO VEM DA CONVERSA — d204 (03-12-2026): a
 * contestação das horas. Uma linha no diário das passagens (d197-F0), pelo
 * telefone do pedido, com o código. Nunca lança.
 */
export async function registarPassagemDoPedido(
  pedidoId: number,
  codigo: import("./motivos-de-passagem").CodigoDePassagem,
  motivo: string,
): Promise<void> {
  try {
    await ensureWhatsappEstadoTables();
    const pool = await getPool();
    if (!pool) return;
    const [l] = (await pool.execute("SELECT contactPhone FROM simulatorOrders WHERE id = ? LIMIT 1", [pedidoId])) as any[];
    const digitos = soDigitos(String(l?.[0]?.contactPhone ?? ""));
    if (digitos.length < 9) return;
    await pool.execute("INSERT INTO passagensAEquipa (telefone, codigo, motivo, quem) VALUES (?, ?, ?, ?)", [
      digitos,
      codigo,
      motivo.slice(0, 255),
      "pessoa",
    ]);
  } catch {
    /* um diário avariado não impede a contestação */
  }
}

export async function retomarNumeroWhatsApp(telefone: string): Promise<void> {
  await ensureWhatsappEstadoTables();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "DELETE FROM whatsappInterrompidos WHERE RIGHT(telefone, 9) = RIGHT(?, 9)",
    [soDigitos(telefone)],
  );
}

/** Uma entrega, como está na base — com o que a d112 precisa para saber se ainda vale. */
type EntregaNaBase = {
  telefone: string;
  motivo: string | null;
  criadoEm: string;
  quem: "vitoria" | "pessoa" | null;
  entregueHaSegundos: number | null;
  respostaHaSegundos: number | null;
  retomadaAteId: number | null;
};

const COLUNAS_DA_ENTREGA = `telefone, motivo, criadoEm, quem, retomadaAteId,
       TIMESTAMPDIFF(SECOND, criadoEm, CURRENT_TIMESTAMP) AS entregueHa,
       TIMESTAMPDIFF(SECOND, respostaEm, CURRENT_TIMESTAMP) AS respostaHa`;

function entregaDaLinha(r: Record<string, unknown>): EntregaNaBase {
  const n = (v: unknown) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const quem = r.quem === "vitoria" || r.quem === "pessoa" ? r.quem : null;
  return {
    telefone: String(r.telefone ?? ""),
    motivo: r.motivo == null ? null : String(r.motivo),
    criadoEm: String(r.criadoEm ?? ""),
    quem,
    entregueHaSegundos: n(r.entregueHa),
    respostaHaSegundos: n(r.respostaHa),
    retomadaAteId: n(r.retomadaAteId),
  };
}

/** A entrega deste número, tal como está na base (em vigor ou não), ou null. */
async function entregaDoNumeroWhatsApp(digitos: string): Promise<EntregaNaBase | null> {
  await ensureWhatsappEstadoTables();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    `SELECT ${COLUNAS_DA_ENTREGA} FROM whatsappInterrompidos WHERE RIGHT(telefone, 9) = RIGHT(?, 9) LIMIT 1`,
    [digitos],
  )) as [Array<Record<string, unknown>>, unknown];
  return rows[0] ? entregaDaLinha(rows[0]) : null;
}

/**
 * QUAIS DESTAS ENTREGAS JÁ VOLTARAM À VITÓRIA — 25-11-2026 (d112, d116). Só
 * as feitas porque uma pessoa respondeu à mão (`entregaPorResposta`) se
 * olham, e desde a d116 voltam logo, salvo as de um profissional registado.
 * Devolve as chaves (últimos 9 dígitos) das que voltaram. Lança se a base
 * falhar — quem chama decide (na dúvida, a conversa fica com a equipa).
 */
async function entregasQueVoltaramAVitoria(entregas: EntregaNaBase[]): Promise<Set<string>> {
  const { entregaPorResposta, voltouAVitoria } = await import("./volta-a-vitoria");
  const voltaram = new Set<string>();
  const porResposta = entregas.filter((e) => entregaPorResposta(e));
  if (porResposta.length === 0) return voltaram;
  const profissionais = await telefonesDosProfissionaisWhatsApp();
  for (const e of porResposta) {
    const chave = soDigitos(e.telefone).slice(-9);
    if (chave.length !== 9) continue;
    if (voltouAVitoria({ motivo: e.motivo, quem: e.quem, profissional: profissionais.has(chave) })) voltaram.add(chave);
  }
  return voltaram;
}

/**
 * AS CONVERSAS ENTREGUES A UMA PESSOA — todas as linhas, com `voltouAVitoria`
 * nas que já voltaram (d112; desde a d116, logo depois de uma resposta à mão).
 * As que voltaram continuam na tabela: o registo não se apaga.
 */
export async function listarNumerosInterrompidosWhatsApp(): Promise<
  Array<{
    telefone: string;
    motivo: string | null;
    criadoEm: string;
    quem: "vitoria" | "pessoa" | null;
    retomadaAteId: number | null;
    voltouAVitoria: boolean;
  }>
> {
  await ensureWhatsappEstadoTables();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT ${COLUNAS_DA_ENTREGA} FROM whatsappInterrompidos ORDER BY criadoEm DESC`,
  )) as [Array<Record<string, unknown>>, unknown];
  const entregas = rows.map(entregaDaLinha);
  // Na dúvida (a leitura falhou), nenhuma voltou: ficam com a equipa.
  const voltaram = await entregasQueVoltaramAVitoria(entregas).catch((e) => {
    console.error("[whatsapp] o prazo das entregas não se leu:", e instanceof Error ? e.message : e);
    return new Set<string>();
  });
  return entregas.map((e) => ({
    telefone: e.telefone,
    motivo: e.motivo,
    criadoEm: e.criadoEm,
    quem: e.quem,
    retomadaAteId: e.retomadaAteId,
    voltouAVitoria: voltaram.has(soDigitos(e.telefone).slice(-9)),
  }));
}

/** A última mensagem do cliente que a Vitória já tratou quando a conversa voltou (d112). */
export async function marcarRetomadaWhatsApp(telefone: string, ateId: number): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9 || !Number.isInteger(ateId) || ateId <= 0) return;
  await ensureWhatsappEstadoTables();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "UPDATE whatsappInterrompidos SET retomadaAteId = ? WHERE RIGHT(telefone, 9) = RIGHT(?, 9)",
    [ateId, digitos],
  );
}

/**
 * A CONVERSA ESTÁ ENTREGUE A UMA PESSOA? — e por isso a Vitória cala-se nela.
 * Desde 25-11-2026 (d112, d116), a entrega feita porque alguém respondeu à mão deixa
 * de calar (salvo a de um profissional; `volta-a-vitoria.ts`). Se
 * essa conta falhar, fica entregue.
 */
export async function numeroInterrompidoWhatsApp(telefone: string): Promise<boolean> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return false;
  const entrega = await entregaDoNumeroWhatsApp(digitos);
  if (!entrega) return false;
  const voltaram = await entregasQueVoltaramAVitoria([entrega]).catch(() => new Set<string>());
  return !voltaram.has(soDigitos(entrega.telefone).slice(-9));
}

/**
 * A ENTREGA EM VIGOR DESTE NÚMERO — quem a fez, há quanto tempo, e há quanto
 * a equipa respondeu à mão; ou null (não está entregue). Para a d123: a
 * entrega da Vitória sem resposta há mais de 2 h já não prende as propostas
 * (`aEntregaPrendeAsPropostas`).
 */
export async function entregaEmVigorWhatsApp(
  telefone: string,
): Promise<{ quem: "vitoria" | "pessoa" | null; entregueHaSegundos: number | null; respostaHaSegundos: number | null } | null> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return null;
  const entrega = await entregaDoNumeroWhatsApp(digitos);
  if (!entrega) return null;
  const voltaram = await entregasQueVoltaramAVitoria([entrega]).catch(() => new Set<string>());
  if (voltaram.has(soDigitos(entrega.telefone).slice(-9))) return null;
  return { quem: entrega.quem, entregueHaSegundos: entrega.entregueHaSegundos, respostaHaSegundos: entrega.respostaHaSegundos };
}

/** O motivo com que a conversa foi entregue a uma pessoa (o último), ou null — d111. */
export async function motivoDaEntregaWhatsApp(telefone: string): Promise<string | null> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return null;
  await ensureWhatsappEstadoTables();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    "SELECT motivo FROM whatsappInterrompidos WHERE RIGHT(telefone, 9) = RIGHT(?, 9) LIMIT 1",
    [digitos],
  )) as [Array<{ motivo: string | null }>, unknown];
  return rows[0]?.motivo ?? null;
}

export async function whatsappLigado(): Promise<boolean> {
  await ensureWhatsappEstadoTables();
  const pool = await getPool();
  if (!pool) return false;
  const [rows] = (await pool.execute(
    "SELECT ligado FROM whatsappEstado WHERE id = 1",
  )) as [Array<{ ligado: number }>, unknown];
  return rows.length === 0 || Number(rows[0].ligado) === 1;
}

export async function definirWhatsappLigado(ligado: boolean): Promise<void> {
  await ensureWhatsappEstadoTables();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `INSERT INTO whatsappEstado (id, ligado) VALUES (1, ?)
     ON DUPLICATE KEY UPDATE ligado = VALUES(ligado)`,
    [ligado ? 1 : 0],
  );
}

// ── O registo das conversas do WhatsApp ─────────────────────────────────────
//
// Cada mensagem que entra ou sai fica aqui — é o que faz do painel um sítio
// onde se VÊ a conversa em vez de se adivinhar. Sessenta dias e apaga-se,
// como os pedidos ([[retencao-registo]]): o registo é operacional, não é
// arquivo. As acções de negócio continuam no registoPermanente, que é doutro
// material.
let mensagensWhatsAppReady = false;
async function ensureWhatsappMensagensTable() {
  if (mensagensWhatsAppReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappMensagens (
      id       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone VARCHAR(32) NOT NULL,
      direccao VARCHAR(3) NOT NULL,
      texto    TEXT NOT NULL,
      criadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_tel (telefone, id),
      KEY idx_criado (criadoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  mensagensWhatsAppReady = true;
}

export async function registarMensagemWhatsApp(
  telefone: string,
  direccao: "in" | "out",
  texto: string,
): Promise<number | null> {
  const digitos = telefone.replace(/\D/g, "");
  if (!digitos || !texto.trim()) return null;
  await ensureWhatsappMensagensTable();
  const pool = await getPool();
  if (!pool) return null;
  // O id volta a quem chama: é por ele que se sabe se uma mensagem foi a
  // última de uma rajada. Ver `rajada-do-whatsapp.ts`.
  const [inserida] = (await pool.execute(
    "INSERT INTO whatsappMensagens (telefone, direccao, texto) VALUES (?, ?, ?)",
    [digitos, direccao, texto.slice(0, 4096)],
  )) as [{ insertId?: number }, unknown];
  const id = Number(inserida?.insertId ?? 0) || null;

  /*
   * A LÍNGUA APANHA-SE AQUI, e não no webhook.
   *
   * Por aqui passa TUDO o que entra, venha da Meta, da ponte ou do painel — é
   * o único sítio onde isso é verdade. Posta no webhook, a detecção ficava de
   * fora do caminho da ponte, e o primeiro cliente estrangeiro a entrar por lá
   * levava português outra vez.
   *
   * Só o que ELES escrevem conta: o que sai é nosso e é sempre português, e
   * contá-lo era ensinar o sistema que toda a gente fala português.
   *
   * Falhar aqui não pode travar o registo da mensagem — a conversa vale mais
   * do que a língua em que ela é respondida.
   */
  /*
   * REVISTA A CADA MENSAGEM — 28-10-2026 (decisão d35). Era só a primeira
   * evidente, e ficava para sempre: quem começou em português e perguntou
   * «Do you speak English?» continuava a ler português. Agora muda quando ele
   * pede outra língua ou escreve nela de forma clara, e volta ao português
   * quando ele volta — um «ok» ou um «yes» não mudam nada. Ver
   * `linguaDepoisDaMensagem`.
   */
  if (direccao === "in") {
    const actual = await linguaDoNumero(digitos).catch(() => null);
    const nova = linguaDepoisDaMensagem(texto, actual);
    if (nova) {
      await porLinguaDoNumero(digitos, nova).catch(() => {});
    }
    /*
     * DE ONDE VEIO — d175 (01-12-2026). O «(A1)» desta mensagem apagava-se
     * com ela aos 60 dias, e com ele a origem da pessoa. Fica guardada à parte,
     * sem o número (`origens-dos-clientes-na-base.ts`). Falhar aqui não trava
     * o registo da mensagem.
     */
    await import("./origens-dos-clientes-na-base")
      .then((m) => m.registarOrigemDaMensagem(digitos, texto))
      .catch((e) => console.error("[whatsapp] origem do contacto:", e instanceof Error ? e.message : e));
  }

  // A limpeza anda à boleia da escrita: sem cron próprio, sem tabela a
  // crescer para sempre. O LIMIT trava o custo de cada passagem.
  await pool
    .execute("DELETE FROM whatsappMensagens WHERE criadoEm < NOW() - INTERVAL 60 DAY LIMIT 200")
    .catch(() => {});
  return id;
}

/**
 * AS MENSAGENS COM O NÚMERO DE ORDEM — para juntar uma rajada.
 *
 * Ver `rajada-do-whatsapp.ts`. `mensagensDoNumeroWhatsApp` não traz o id,
 * e sem ele não se sabe qual foi a última a chegar nem onde acabou a última
 * resposta nossa: duas mensagens no mesmo segundo têm o mesmo `criadoEm`.
 */
/**
 * O QUE SE VIU NA FOTOGRAFIA, ao lado da marca dela — 21-10-2026.
 *
 * «[fotografia]» passa a «[fotografia] cerca de 30 sacos de entulho»: a
 * Vitória lê-o na rajada (`oQueSeViuNaRajada`), e quem abre a conversa no
 * painel também. Só mexe numa marca ainda nua — nunca no que o cliente
 * escreveu.
 */
export async function anotarOQueSeViuNaFotografiaWhatsApp(id: number, visto: string): Promise<void> {
  if (!Number.isInteger(id) || id <= 0 || !visto.trim()) return;
  await ensureWhatsappMensagensTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("UPDATE whatsappMensagens SET texto = ? WHERE id = ? AND texto = '[fotografia]'", [
    `[fotografia] ${visto.trim()}`.slice(0, 4096),
    id,
  ]);
}

export async function mensagensComIdDoNumeroWhatsApp(
  telefone: string,
  limite = 40,
): Promise<Array<{ id: number; direccao: string; texto: string }>> {
  const digitos = telefone.replace(/\D/g, "");
  if (digitos.length < 9) return [];
  await ensureWhatsappMensagensTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT id, direccao, texto FROM whatsappMensagens
      WHERE RIGHT(telefone, 9) = RIGHT(?, 9)
      ORDER BY id DESC
      LIMIT ${Math.max(1, Math.min(200, Math.floor(limite)))}`,
    [digitos],
  )) as [Array<{ id: number; direccao: string; texto: string }>, unknown];
  return rows.reverse().map((r) => ({ ...r, id: Number(r.id) }));
}

/**
 * UM NÚMERO DE CADA VEZ — a tranca que impede duas respostas cruzadas.
 *
 * *«Com quem estou a falar?» … «Com quem estou a falar?»* — a mesma pergunta
 * duas vezes no mesmo segundo, 29-09-2026. A guarda contra repetições lê o que
 * já saiu; duas execuções ao mesmo tempo liam as duas «nada saiu ainda» e
 * mandavam as duas.
 *
 * `GET_LOCK` do MySQL, na MESMA ligação do princípio ao fim — a tranca é da
 * ligação, e devolver a ligação ao pool a meio largava-a sem ninguém saber.
 * Espera até 25 s pela vez: a ponte tem 30 s de paciência, e uma resposta
 * atrasada é melhor do que duas.
 *
 * Sem base, ou sem tranca a tempo, corre na mesma. Calar o assistente por
 * causa de uma tranca é pior do que o problema que ela resolve.
 */
export async function comTrancaDoNumeroWhatsApp<T>(
  telefone: string,
  fazer: () => Promise<T>,
): Promise<T> {
  const pool = await getPool();
  const nome = `clyon:wa:${telefone.replace(/\D/g, "").slice(-9)}`;
  if (!pool) return fazer();
  let ligacao: Awaited<ReturnType<typeof pool.getConnection>> | null = null;
  let trancado = false;
  try {
    ligacao = await pool.getConnection();
    const [r] = (await ligacao.query("SELECT GET_LOCK(?, 25) AS ok", [nome])) as [
      Array<{ ok: number | null }>,
      unknown,
    ];
    trancado = Number(r?.[0]?.ok) === 1;
    if (!trancado) console.warn("[whatsapp] sem tranca a tempo para", nome, "— sigo sem ela");
  } catch (e) {
    console.error("[whatsapp] tranca:", e instanceof Error ? e.message : e);
  }
  try {
    return await fazer();
  } finally {
    if (ligacao) {
      if (trancado) await ligacao.query("SELECT RELEASE_LOCK(?)", [nome]).catch(() => {});
      ligacao.release();
    }
  }
}

export interface ConversaWhatsApp {
  telefone: string;
  ultimaMensagem: string;
  direccao: string;
  quando: string;
}

export async function conversasWhatsApp(limite = 30): Promise<ConversaWhatsApp[]> {
  await ensureWhatsappMensagensTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT m.telefone, m.texto, m.direccao, m.criadoEm
       FROM whatsappMensagens m
       JOIN (SELECT telefone, MAX(id) AS mid FROM whatsappMensagens GROUP BY telefone) u
         ON u.mid = m.id
      ORDER BY m.id DESC
      LIMIT ${Math.max(1, Math.min(100, Math.floor(limite)))}`,
  )) as [Array<{ telefone: string; texto: string; direccao: string; criadoEm: string }>, unknown];
  return rows.map((r) => ({
    telefone: r.telefone,
    ultimaMensagem: r.texto,
    direccao: r.direccao,
    quando: String(r.criadoEm),
  }));
}

/**
 * ⚠️ A IDADE VEM CONTADA DA BASE, E NAO DO CARIMBO.
 *
 * `criadoEm` e um DATETIME escrito pelo relogio do MySQL (UTC no Railway) e
 * lido pelo mysql2 no fuso do PROCESSO, que e `Europe/Lisbon`
 * (`src/instrumentation.ts`). No Verao isso da um instante UMA HORA NO
 * PASSADO — e quem o comparar com `Date.now()` acha que toda a mensagem
 * dos ultimos sessenta minutos e antiga.
 *
 * Nao e teorico. A guarda contra repeticoes (`jaFoiDito`, janela de dez
 * minutos) NUNCA disparou por causa disto: o erro do relogio e seis vezes
 * maior do que a janela que ela vigia. A 30-09-2026, na conversa da Elvira,
 * a mesma pergunta saiu duas vezes no mesmo minuto, tres vezes na mesma
 * conversa, com o guarda vivo e bem colocado.
 *
 * E o mesmo erro que ja tinha feito o painel dizer «a ponte nao vem ha 1 h»
 * com a ponte viva (commit 8a36f0a), e cura-se da mesma maneira: a conta
 * faz-se DENTRO da base, onde os dois lados da subtraccao vem do mesmo
 * relogio, seja ele qual for.
 *
 * O `criadoEm` continua a sair, para quem so o quer mostrar.
 */
export async function mensagensDoNumeroWhatsApp(
  telefone: string,
  limite = 100,
): Promise<Array<{ direccao: string; texto: string; criadoEm: string; haSegundos: number | null }>> {
  const digitos = telefone.replace(/\D/g, "");
  if (digitos.length < 9) return [];
  await ensureWhatsappMensagensTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT direccao, texto, criadoEm,
            TIMESTAMPDIFF(SECOND, criadoEm, CURRENT_TIMESTAMP) AS haSegundos
       FROM whatsappMensagens
      WHERE RIGHT(telefone, 9) = RIGHT(?, 9)
      ORDER BY id DESC
      LIMIT ${Math.max(1, Math.min(300, Math.floor(limite)))}`,
    [digitos],
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.reverse().map((r) => ({
    direccao: String(r.direccao),
    texto: String(r.texto),
    criadoEm: String(r.criadoEm),
    haSegundos: Number.isFinite(Number(r.haSegundos)) ? Number(r.haSegundos) : null,
  }));
}

/**
 * SO O QUE O ASSISTENTE DISSE — e por isso as fotografias nao o empurram.
 *
 * A guarda contra repeticoes lia as 20 ultimas mensagens da conversa, nos
 * dois sentidos. A Elvira mandou DEZASSEIS fotografias de uma vez, e cada
 * uma fica gravada como uma linha: as vinte enchiam-se so com as fotos dela,
 * e a pergunta que o assistente tinha feito um minuto antes caia para fora
 * da janela. A guarda olhava e nao via a repeticao que estava ali.
 *
 * Vinte SAIDAS sao vinte respostas do assistente — o que ele disse nesta
 * conversa, e nada do que entrou. E a lista que a pergunta «ja disse isto?»
 * precisa, e a unica que o que entra nao dilui.
 */
export async function saidasDoNumeroWhatsApp(
  telefone: string,
  limite = 20,
): Promise<Array<{ direccao: string; texto: string; criadoEm: string; haSegundos: number | null }>> {
  const digitos = telefone.replace(/\D/g, "");
  if (digitos.length < 9) return [];
  await ensureWhatsappMensagensTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT direccao, texto, criadoEm,
            TIMESTAMPDIFF(SECOND, criadoEm, CURRENT_TIMESTAMP) AS haSegundos
       FROM whatsappMensagens
      WHERE RIGHT(telefone, 9) = RIGHT(?, 9) AND direccao = 'out'
      ORDER BY id DESC
      LIMIT ${Math.max(1, Math.min(300, Math.floor(limite)))}`,
    [digitos],
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.reverse().map((r) => ({
    direccao: String(r.direccao),
    texto: String(r.texto),
    criadoEm: String(r.criadoEm),
    haSegundos: Number.isFinite(Number(r.haSegundos)) ? Number(r.haSegundos) : null,
  }));
}

/*
 * ARQUIVAR UMA CONVERSA — arrumação, e não esquecimento.
 *
 * A lista das conversas é a mesa de quem atende: o que lá está é o que ainda
 * pede alguma coisa. Uma conversa já tratada continua a ocupar uma linha, e
 * ao fim de vinte linhas ninguém encontra a que interessa — foi o que o ecrã
 * ficou a ser.
 *
 * Arquivar tira-a da mesa e não apaga nada: o fio inteiro continua lá, basta
 * pedir as arquivadas. É uma DATA e não um booleano, como nas negociações
 * ([[arquivar-de-cada-lado]]) — saber QUANDO se arrumou é metade da história.
 */
let arquivadasWhatsAppReady = false;
async function ensureWhatsappArquivadasTable() {
  if (arquivadasWhatsAppReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappArquivadas (
      id       INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone VARCHAR(32) NOT NULL,
      criadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_telefone (telefone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  /*
   * O PORQUÊ E QUEM FECHOU — 21-10-2026. Arquivar passou a ser «fechar»
   * na mesa das conversas (`mesa-das-conversas.ts`): fica o motivo e quem a
   * deu por resolvida — alguém da equipa, ou a Vitória depois de a ler.
   */
  for (const sql of [
    "ALTER TABLE whatsappArquivadas ADD COLUMN motivo VARCHAR(300) NULL",
    "ALTER TABLE whatsappArquivadas ADD COLUMN porQuem VARCHAR(20) NULL",
  ]) {
    try {
      await pool.execute(sql);
    } catch {
      /* a coluna já existe */
    }
  }
  arquivadasWhatsAppReady = true;
}

export async function arquivarConversaWhatsApp(
  telefone: string,
  arquivar: boolean,
  /** Ao fechar: porquê, e quem — «equipa» ou «vitoria» (21-10-2026). */
  fecho: { motivo?: string | null; porQuem?: "equipa" | "vitoria" } = {},
): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) throw new Error("Número demasiado curto");
  await ensureWhatsappArquivadasTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  if (arquivar) {
    // Voltar a arquivar uma já arquivada actualiza a data: o que interessa é
    // quando foi a última vez que alguém a deu por tratada.
    const motivo = fecho.motivo?.trim() ? fecho.motivo.trim().slice(0, 300) : null;
    const porQuem = fecho.porQuem ?? "equipa";
    await pool.execute(
      `INSERT INTO whatsappArquivadas (telefone, motivo, porQuem) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE criadoEm = NOW(), motivo = VALUES(motivo), porQuem = VALUES(porQuem)`,
      [digitos, motivo, porQuem],
    );
    return;
  }
  await pool.execute("DELETE FROM whatsappArquivadas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [
    digitos,
  ]);
}

export async function listarConversasArquivadasWhatsApp(): Promise<
  Array<{ telefone: string; criadoEm: string; motivo: string | null; porQuem: string | null; haSegundos: number | null }>
> {
  await ensureWhatsappArquivadasTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT telefone, criadoEm, motivo, porQuem,
            TIMESTAMPDIFF(SECOND, criadoEm, CURRENT_TIMESTAMP) AS haSegundos
       FROM whatsappArquivadas ORDER BY criadoEm DESC`,
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.map((r) => ({
    telefone: String(r.telefone),
    criadoEm: String(r.criadoEm),
    motivo: r.motivo == null ? null : String(r.motivo),
    porQuem: r.porQuem == null ? null : String(r.porQuem),
    haSegundos: Number.isFinite(Number(r.haSegundos)) ? Number(r.haSegundos) : null,
  }));
}

/* ──────────────────────────────────────────────────────────────────────────
 * AS CONVERSAS GUARDADAS PARA CONTINUAR — 21-10-2026.
 *
 * *«Criasse aqui dentro essa opção de guardar esses contactos para a gente
 * depois continuar, caso ele ficasse parado.»* — o dono. Uma marca por cima
 * do estado da conversa, com uma nota do que falta.
 * ────────────────────────────────────────────────────────────────────────── */

let guardadasWhatsAppReady = false;

async function ensureWhatsappGuardadasTable() {
  if (guardadasWhatsAppReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappGuardadas (
      id       INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone VARCHAR(32) NOT NULL,
      nota     VARCHAR(500) NULL,
      criadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_telefone (telefone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  guardadasWhatsAppReady = true;
}

/** Guarda (ou tira dos guardados) uma conversa, com a nota do que falta. */
export async function guardarConversaWhatsApp(telefone: string, guardar: boolean, nota?: string | null): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) throw new Error("Número demasiado curto");
  await ensureWhatsappGuardadasTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  if (guardar) {
    const limpa = nota?.trim() ? nota.trim().slice(0, 500) : null;
    await pool.execute(
      `INSERT INTO whatsappGuardadas (telefone, nota) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE nota = VALUES(nota), criadoEm = NOW()`,
      [digitos, limpa],
    );
    return;
  }
  await pool.execute("DELETE FROM whatsappGuardadas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos]);
}

/**
 * A FOTOGRAFIA QUE NÃO ABRIU, PARA A EQUIPA — 18-11-2026. Guarda a conversa
 * com a nota (separador «Guardadas» da Mesa) sem apagar a nota que a equipa
 * lá tivesse: junta-a no fim, uma vez só. Ver `deixarAFotografiaParaAEquipa`
 * na rota da ponte.
 */
export async function anotarFotografiaNoTelemovelWhatsApp(telefone: string, nota: string): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) throw new Error("Número demasiado curto");
  await ensureWhatsappGuardadasTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [rows] = (await pool.execute(
    "SELECT telefone, nota FROM whatsappGuardadas WHERE RIGHT(telefone, 9) = RIGHT(?, 9) LIMIT 1",
    [digitos],
  )) as [Array<Record<string, unknown>>, unknown];
  const existente = rows[0];
  if (!existente) {
    await pool.execute("INSERT INTO whatsappGuardadas (telefone, nota) VALUES (?, ?)", [digitos, nota.slice(0, 500)]);
    return;
  }
  const antes = existente.nota == null ? "" : String(existente.nota);
  if (antes.includes(nota)) return;
  const junta = (antes ? `${antes} · ${nota}` : nota).slice(0, 500);
  await pool.execute("UPDATE whatsappGuardadas SET nota = ? WHERE telefone = ?", [junta, String(existente.telefone)]);
}

export async function listarConversasGuardadasWhatsApp(): Promise<
  Array<{ telefone: string; nota: string | null; criadoEm: string }>
> {
  await ensureWhatsappGuardadasTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    "SELECT telefone, nota, criadoEm FROM whatsappGuardadas ORDER BY criadoEm DESC",
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.map((r) => ({
    telefone: String(r.telefone),
    nota: r.nota == null ? null : String(r.nota),
    criadoEm: String(r.criadoEm),
  }));
}

/* ──────────────────────────────────────────────────────────────────────────
 * O QUE A VITÓRIA LEU EM CADA CONVERSA — 21-10-2026.
 *
 * *«Tanto a gente quanto o assistente sozinho pode ler as mensagens e ele
 * mesmo fechar o fluxo. Não estou a dizer que ele tenha de responder aos
 * clientes: lê as conversas e identifica que aquele serviço já foi
 * concluído.»* — o dono. Uma linha por número: até que mensagem leu, o que
 * concluiu e porquê. Vale até chegar mensagem nova.
 * ────────────────────────────────────────────────────────────────────────── */

let leiturasWhatsAppReady = false;

async function ensureWhatsappLeiturasTable() {
  if (leiturasWhatsAppReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappLeituras (
      id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone      VARCHAR(32) NOT NULL,
      ateMensagemId INT UNSIGNED NOT NULL,
      estado        VARCHAR(30) NOT NULL,
      motivo        VARCHAR(300) NULL,
      lidaEm        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_telefone (telefone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  leiturasWhatsAppReady = true;
}

export async function guardarLeituraDaConversaWhatsApp(
  telefone: string,
  ateMensagemId: number,
  estado: string,
  motivo: string | null,
): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9 || !Number.isInteger(ateMensagemId) || ateMensagemId <= 0) return;
  await ensureWhatsappLeiturasTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `INSERT INTO whatsappLeituras (telefone, ateMensagemId, estado, motivo) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE ateMensagemId = VALUES(ateMensagemId), estado = VALUES(estado),
                             motivo = VALUES(motivo), lidaEm = NOW()`,
    [digitos, ateMensagemId, estado.slice(0, 30), motivo ? motivo.slice(0, 300) : null],
  );
}

/** As leituras, pela chave dos últimos 9 dígitos. */
export async function leiturasDasConversasWhatsApp(): Promise<
  Map<
    string,
    { ateMensagemId: number; estado: string; motivo: string | null; lidaEm: string; lidaHaSegundos: number | null }
  >
> {
  const mapa = new Map<
    string,
    { ateMensagemId: number; estado: string; motivo: string | null; lidaEm: string; lidaHaSegundos: number | null }
  >();
  await ensureWhatsappLeiturasTable();
  const pool = await getPool();
  if (!pool) return mapa;
  const [rows] = (await pool.execute(
    `SELECT telefone, ateMensagemId, estado, motivo, lidaEm,
            TIMESTAMPDIFF(SECOND, lidaEm, CURRENT_TIMESTAMP) AS lidaHaSegundos
       FROM whatsappLeituras`,
  )) as [Array<Record<string, unknown>>, unknown];
  for (const r of rows) {
    const ha = Number(r.lidaHaSegundos);
    mapa.set(String(r.telefone).replace(/\D/g, "").slice(-9), {
      ateMensagemId: Number(r.ateMensagemId),
      estado: String(r.estado),
      motivo: r.motivo == null ? null : String(r.motivo),
      lidaEm: String(r.lidaEm),
      // Para saber se o telemóvel tem novidades depois da leitura (23-10-2026).
      lidaHaSegundos: r.lidaHaSegundos == null || !Number.isFinite(ha) ? null : ha,
    });
  }
  return mapa;
}

/**
 * A ÚLTIMA MENSAGEM DE CADA LADO, POR NÚMERO — 21-10-2026.
 *
 * O que a mesa das conversas precisa para decidir em que pé está cada uma:
 * quem falou por último, o quê, e há quanto tempo (contado pela base — ver
 * `mesa-das-conversas.ts`). As mais recentes primeiro, até `limite`.
 */
export async function factosDasConversasWhatsApp(limite = 800): Promise<
  Array<{
    telefone: string;
    ultimaEntrada: { id: number; texto: string; quando: string; haSegundos: number | null } | null;
    ultimaSaida: { id: number; texto: string; quando: string; haSegundos: number | null } | null;
  }>
> {
  await ensureWhatsappMensagensTable();
  const pool = await getPool();
  if (!pool) return [];
  const [grupos] = (await pool.execute(
    `SELECT MAX(telefone) AS telefone,
            MAX(CASE WHEN direccao = 'in' THEN id END) AS entradaId,
            MAX(CASE WHEN direccao = 'out' THEN id END) AS saidaId,
            MAX(id) AS ultimoId
       FROM whatsappMensagens
      GROUP BY RIGHT(telefone, 9)
      ORDER BY ultimoId DESC
      LIMIT ${Math.max(1, Math.min(3000, Math.floor(limite)))}`,
  )) as [Array<Record<string, unknown>>, unknown];
  const ids = grupos
    .flatMap((g) => [g.entradaId, g.saidaId])
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0);
  const porId = new Map<number, { id: number; texto: string; quando: string; haSegundos: number | null }>();
  for (let i = 0; i < ids.length; i += 500) {
    const fatia = ids.slice(i, i + 500);
    const [linhas] = (await pool.execute(
      `SELECT id, texto, criadoEm, TIMESTAMPDIFF(SECOND, criadoEm, CURRENT_TIMESTAMP) AS haSegundos
         FROM whatsappMensagens WHERE id IN (${fatia.map(() => "?").join(", ")})`,
      fatia,
    )) as [Array<Record<string, unknown>>, unknown];
    for (const l of linhas) {
      porId.set(Number(l.id), {
        id: Number(l.id),
        texto: String(l.texto ?? ""),
        quando: String(l.criadoEm),
        haSegundos: Number.isFinite(Number(l.haSegundos)) ? Number(l.haSegundos) : null,
      });
    }
  }
  return grupos.map((g) => ({
    telefone: String(g.telefone),
    ultimaEntrada: porId.get(Number(g.entradaId)) ?? null,
    ultimaSaida: porId.get(Number(g.saidaId)) ?? null,
  }));
}

/**
 * Os pedidos de cada número, para a mesa das conversas: o vivo, se houver, e
 * o último. A chave são os últimos 9 dígitos, como em `pedidosDoTelefone`.
 */
export async function pedidosPorTelefoneWhatsApp(): Promise<
  Map<
    string,
    {
      vivo: { id: number; status: string | null } | null;
      ultimo: { id: number; status: string | null };
      /** O nome do contacto do pedido mais recente que o tem — a Mesa mostra-o no lugar do número (d124). */
      nome?: string | null;
    }
  >
> {
  const mapa = new Map<
    string,
    { vivo: { id: number; status: string | null } | null; ultimo: { id: number; status: string | null }; nome?: string | null }
  >();
  const pool = await getPool();
  if (!pool) return mapa;
  const [rows] = (await pool.execute(
    `SELECT id, status, contactName, RIGHT(REGEXP_REPLACE(COALESCE(contactPhone, ''), '[^0-9]', ''), 9) AS chave
       FROM simulatorOrders
      WHERE contactPhone IS NOT NULL AND contactPhone <> ''
      ORDER BY id DESC
      LIMIT 5000`,
  )) as [Array<Record<string, unknown>>, unknown];
  // A mesma lista de todo o backoffice (`pedido-arrumado.ts`): faltava o «rejeitado» (18-11-2026).
  const FECHADOS: readonly string[] = ESTADOS_DE_PEDIDO_FECHADO;
  for (const r of rows) {
    const chave = String(r.chave ?? "");
    if (chave.length < 9) continue;
    const pedido = { id: Number(r.id), status: r.status == null ? null : String(r.status) };
    const ja = mapa.get(chave);
    const vivo = !FECHADOS.includes(pedido.status ?? "");
    const nome = typeof r.contactName === "string" && r.contactName.trim() ? r.contactName.trim() : null;
    if (!ja) {
      mapa.set(chave, { vivo: vivo ? pedido : null, ultimo: pedido, nome });
    } else {
      if (!ja.vivo && vivo) ja.vivo = pedido;
      if (!ja.nome && nome) ja.nome = nome;
    }
  }
  return mapa;
}

/* ──────────────────────────────────────────────────────────────────────────
 * O RETRATO DO TELEMÓVEL — 23-10-2026.
 *
 * *«Quero ter a noção de quais clientes já foram respondidos, quais não
 * foram, quem foi o último a mandar mensagem.»* — o dono. O site só sabe o que
 * lhe passou pelas mãos; o WhatsApp sabe tudo. De 10 em 10 minutos a ponte lê
 * a lista das conversas do telemóvel e manda, de cada uma, a última mensagem:
 * de quem foi, quando (em segundos Unix, sem fuso nenhum), o que dizia, e
 * quantas estão por abrir. Uma linha por número — a chave são os últimos 9
 * dígitos. Ver `ultimaPalavra` em `mesa-das-conversas.ts`.
 * ────────────────────────────────────────────────────────────────────────── */

let noTelemovelWhatsAppReady = false;

async function ensureWhatsappNoTelemovelTable() {
  if (noTelemovelWhatsAppReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappNoTelemovel (
      chave      CHAR(9) NOT NULL PRIMARY KEY,
      telefone   VARCHAR(32) NOT NULL,
      deMim      TINYINT(1) NOT NULL,
      quandoUnix BIGINT NOT NULL,
      texto      VARCHAR(400) NULL,
      porLer     INT NOT NULL DEFAULT 0,
      arquivada  TINYINT(1) NOT NULL DEFAULT 0,
      vistoEm    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_quando (quandoUnix)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  noTelemovelWhatsAppReady = true;
}

export type ConversaNoTelemovel = {
  telefone: string;
  deMim: boolean;
  /** Segundos Unix. */
  quando: number;
  texto: string;
  porLer: number;
  arquivada: boolean;
};

/** Guarda o retrato que a ponte tirou. Devolve quantas conversas ficaram. */
export async function guardarRetratoDoTelemovelWhatsApp(conversas: ConversaNoTelemovel[]): Promise<number> {
  await ensureWhatsappNoTelemovelTable();
  const pool = await getPool();
  if (!pool) return 0;
  const linhas = conversas
    .map((c) => ({ ...c, digitos: soDigitos(c.telefone) }))
    .filter((c) => c.digitos.length >= 9 && Number.isFinite(c.quando) && c.quando > 0);
  for (let i = 0; i < linhas.length; i += 200) {
    const fatia = linhas.slice(i, i + 200);
    await pool.execute(
      `INSERT INTO whatsappNoTelemovel (chave, telefone, deMim, quandoUnix, texto, porLer, arquivada)
       VALUES ${fatia.map(() => "(?, ?, ?, ?, ?, ?, ?)").join(", ")}
       ON DUPLICATE KEY UPDATE telefone = VALUES(telefone), deMim = VALUES(deMim), quandoUnix = VALUES(quandoUnix),
                               texto = VALUES(texto), porLer = VALUES(porLer), arquivada = VALUES(arquivada),
                               vistoEm = CURRENT_TIMESTAMP`,
      fatia.flatMap((c) => [
        c.digitos.slice(-9),
        c.digitos,
        c.deMim ? 1 : 0,
        Math.floor(c.quando),
        c.texto.slice(0, 400),
        Math.max(0, Math.floor(c.porLer) || 0),
        c.arquivada ? 1 : 0,
      ]),
    );
  }
  /*
   * O que é velho de mais para a mesa sai. Eram (e são, em ensaio) 90 dias, com
   * o comentário a dizer «o fio também só guarda 60»; com as regras novas da
   * retenção ligadas (d32, parte G) passa a ser mesmo 60, como o fio.
   */
  const diasDoTelemovel = (await regrasNovasValem()) ? DIAS_DO_TELEMOVEL_NAS_REGRAS_NOVAS : DIAS_DO_TELEMOVEL_HOJE;
  await pool
    .execute(`DELETE FROM whatsappNoTelemovel WHERE quandoUnix < UNIX_TIMESTAMP() - ${diasDoTelemovel} * 86400 LIMIT 500`)
    .catch(() => {});
  return linhas.length;
}

/** O retrato, pela chave dos últimos 9 dígitos — e há quanto tempo a ponte o tirou. */
export async function retratoDoTelemovelWhatsApp(): Promise<{
  porChave: Map<
    string,
    { deMim: boolean; haSegundos: number | null; quando: string; texto: string; porLer: number; arquivada: boolean }
  >;
  tiradoHaSegundos: number | null;
}> {
  const porChave = new Map<
    string,
    { deMim: boolean; haSegundos: number | null; quando: string; texto: string; porLer: number; arquivada: boolean }
  >();
  await ensureWhatsappNoTelemovelTable();
  const pool = await getPool();
  if (!pool) return { porChave, tiradoHaSegundos: null };
  const [rows] = (await pool.execute(
    `SELECT chave, deMim, quandoUnix, texto, porLer, arquivada,
            CAST(UNIX_TIMESTAMP() AS SIGNED) - quandoUnix AS haSegundos,
            TIMESTAMPDIFF(SECOND, vistoEm, CURRENT_TIMESTAMP) AS vistoHa
       FROM whatsappNoTelemovel`,
  )) as [Array<Record<string, unknown>>, unknown];
  let tiradoHaSegundos: number | null = null;
  for (const r of rows) {
    const quandoUnix = Number(r.quandoUnix);
    const ha = Number(r.haSegundos);
    porChave.set(String(r.chave), {
      deMim: Number(r.deMim) === 1,
      // Um carimbo «no futuro» é o relógio de um dos lados adiantado: conta como agora.
      haSegundos: Number.isFinite(ha) ? Math.max(0, ha) : null,
      quando: new Date(quandoUnix * 1000).toISOString(),
      texto: String(r.texto ?? ""),
      porLer: Number(r.porLer) || 0,
      arquivada: Number(r.arquivada) === 1,
    });
    const visto = Number(r.vistoHa);
    if (Number.isFinite(visto) && (tiradoHaSegundos == null || visto < tiradoHaSegundos)) tiradoHaSegundos = visto;
  }
  return { porChave, tiradoHaSegundos };
}

/* ──────────────────────────────────────────────────────────────────────────
 * «JÁ RESPONDI» — 23-10-2026.
 *
 * Respondeu-se por telefone, ou noutro sítio, ou a mensagem não pedia
 * resposta: a conversa sai do «Por responder» e fica à espera do cliente.
 * Vale até o cliente voltar a escrever — guarda-se só quando.
 * ────────────────────────────────────────────────────────────────────────── */

let respondidasWhatsAppReady = false;

async function ensureWhatsappRespondidasTable() {
  if (respondidasWhatsAppReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappRespondidas (
      id       INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone VARCHAR(32) NOT NULL,
      criadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_telefone (telefone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  respondidasWhatsAppReady = true;
}

export async function marcarRespondidaWhatsApp(telefone: string, respondida: boolean): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) throw new Error("Número demasiado curto");
  await ensureWhatsappRespondidasTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  if (respondida) {
    await pool.execute(
      `INSERT INTO whatsappRespondidas (telefone) VALUES (?)
       ON DUPLICATE KEY UPDATE criadoEm = CURRENT_TIMESTAMP`,
      [digitos],
    );
    return;
  }
  await pool.execute("DELETE FROM whatsappRespondidas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos]);
}

/** Os «Já respondi», pela chave dos últimos 9 dígitos. */
export async function respondidasWhatsApp(): Promise<Map<string, { haSegundos: number | null; quando: string }>> {
  const mapa = new Map<string, { haSegundos: number | null; quando: string }>();
  await ensureWhatsappRespondidasTable();
  const pool = await getPool();
  if (!pool) return mapa;
  const [rows] = (await pool.execute(
    `SELECT telefone, criadoEm, TIMESTAMPDIFF(SECOND, criadoEm, CURRENT_TIMESTAMP) AS haSegundos
       FROM whatsappRespondidas`,
  )) as [Array<Record<string, unknown>>, unknown];
  for (const r of rows) {
    const ha = Number(r.haSegundos);
    mapa.set(String(r.telefone).replace(/\D/g, "").slice(-9), {
      haSegundos: Number.isFinite(ha) ? Math.max(0, ha) : null,
      quando: String(r.criadoEm),
    });
  }
  return mapa;
}

/*
 * APAGAR UMA CONVERSA — e tudo o que a faria continuar sozinha.
 *
 * Apagar só o fio deixava a conversa viva onde não se vê: a recolha a meio
 * punha o assistente a retomar no passo antigo à mensagem seguinte, e o que
 * estivesse na fila saía a seguir — respostas de uma conversa que o painel
 * já dizia não existir.
 *
 * O que NÃO se toca é o bloqueio e a entrega a uma pessoa. Esses não são
 * história, são decisões em vigor: desfazem-se onde foram tomadas, e apagar
 * o fio não pode devolver a palavra ao assistente sem ninguém ter pedido.
 */
export async function apagarConversaWhatsApp(
  telefone: string,
  /**
   * d126 (25-11-2026): o que ainda está na fila da ponte por sair fica — a
   * mensagem do cancelamento entra na fila um instante antes de a conversa se
   * apagar, e sem isto nunca chegava ao cliente. Só as linhas já entregues
   * (que guardam o texto da conversa) saem.
   */
  opcoes: { deixarOQueEstaPorSair?: boolean } = {},
): Promise<number> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) throw new Error("Número demasiado curto");
  await ensureWhatsappMensagensTable();
  await ensureWhatsappRecolhasTable();
  await ensureFilaWhatsAppTable();
  await ensureWhatsappArquivadasTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    "DELETE FROM whatsappMensagens WHERE RIGHT(telefone, 9) = RIGHT(?, 9)",
    [digitos],
  )) as [{ affectedRows?: number }, unknown];
  await pool
    .execute("DELETE FROM whatsappRecolhas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos])
    .catch(() => {});
  /*
   * A FILA INTEIRA, E NÃO SÓ O QUE AINDA NÃO SAIU.
   *
   * Isto tinha `enviadoEm IS NULL`, e a intenção era boa: travar o que estava
   * à espera de sair. Mas o efeito era prometer o apagar da conversa e deixar
   * metade dela — cada linha já entregue guarda o TEXTO da resposta, e as
   * respostas do assistente citam o nome, a morada e o resumo do pedido. O
   * painel dizia «conversa apagada» e o fio continuava numa tabela ao lado.
   * Verificado a 15-09-2026.
   */
  await pool
    .execute(
      `DELETE FROM whatsappFila WHERE RIGHT(telefone, 9) = RIGHT(?, 9)${opcoes.deixarOQueEstaPorSair ? " AND enviadoEm IS NOT NULL" : ""}`,
      [digitos],
    )
    .catch(() => {});
  // Arquivada e apagada não é estado nenhum: sem fio, a linha sai da mesa por si.
  await pool
    .execute("DELETE FROM whatsappArquivadas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos])
    .catch(() => {});
  // E a nota de «guardada para continuar» e o que a Vitória leu (21-10-2026).
  await ensureWhatsappGuardadasTable().catch(() => {});
  await pool
    .execute("DELETE FROM whatsappGuardadas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos])
    .catch(() => {});
  await ensureWhatsappLeiturasTable().catch(() => {});
  await pool
    .execute("DELETE FROM whatsappLeituras WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos])
    .catch(() => {});
  // E o «Já respondi» e o retrato do telemóvel (23-10-2026).
  await ensureWhatsappRespondidasTable().catch(() => {});
  await pool
    .execute("DELETE FROM whatsappRespondidas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos])
    .catch(() => {});
  await ensureWhatsappNoTelemovelTable().catch(() => {});
  await pool.execute("DELETE FROM whatsappNoTelemovel WHERE chave = RIGHT(?, 9)", [digitos]).catch(() => {});
  // E o «Devolver ao site» (d73, 21-11-2026) — sem tabela ainda, não há nada a apagar.
  await pool.execute("DELETE FROM whatsappDevolvidas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos]).catch(() => {});
  // E os lembretes da conversa parada a meio (d93, 23-11-2026). O «não contactar» NÃO sai: é uma decisão do cliente em vigor.
  await pool.execute("DELETE FROM conversasParadas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos]).catch(() => {});
  return Number(r?.affectedRows ?? 0);
}

/**
 * EXCLUIR — A VITÓRIA ESQUECE ESTE NÚMERO. 23-10-2026.
 *
 * *«O cliente desistiu do pedido. Devia haver um botão para excluir o pedido
 * e, aqui no assistente, todos os dados — e se o cliente voltasse a
 * contactar, começava do zero, como se não soubéssemos nada dele.»* — o dono,
 * sobre o pedido #484.
 *
 * Vai: a conversa e tudo o que a faria continuar (`apagarConversaWhatsApp`),
 * a entrega a uma pessoa (sem isto a Vitória ficava calada quando ele
 * voltasse), as fotografias à espera de pedido, a língua, e os pedidos deste
 * número — pelo `deleteSimulatorOrder`, que os guarda no arquivo dos apagados
 * (Configs) e deixa o registo.
 *
 * FICAM os pedidos com trabalho combinado ou pago: são a história do dinheiro
 * (pagamentos, carteiras, comissões dos assistentes), e não fazem a Vitória
 * lembrar-se de nada — `pedidosDoTelefone` só vê pedidos abertos. Se um
 * desses ainda estiver aberto, não se exclui nada: é um cliente com trabalho
 * a andar, e diz-se porquê. O bloqueio também fica: é uma decisão em vigor.
 */
export class NumeroComTrabalhoAberto extends Error {
  constructor(readonly pedidoId: number) {
    super(`O pedido #${pedidoId} tem trabalho combinado e ainda está aberto — feche-o primeiro nos Trabalhos.`);
    this.name = "NumeroComTrabalhoAberto";
  }
}

export async function esquecerNumeroWhatsApp(
  telefone: string,
  autorNome: string | null,
): Promise<{ pedidosApagados: number[]; pedidosQueFicam: number[]; mensagens: number }> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) throw new Error("Número demasiado curto");
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [pedidos] = (await pool.execute(
    `SELECT o.id, o.status,
            EXISTS (SELECT 1 FROM negociacoes n
                     WHERE n.pedidoId = o.id AND (n.estado = 'acordada' OR n.pagoEm IS NOT NULL)) AS comTrabalho
       FROM simulatorOrders o
      WHERE RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) = RIGHT(?, 9)`,
    [digitos],
  )) as [Array<{ id: number; status: string | null; comTrabalho: number }>, unknown];

  const FECHADOS = ["cancelado", "concluido", "arquivado"];
  const comTrabalho = pedidos.filter((p) => Number(p.comTrabalho) === 1);
  const aberto = comTrabalho.find((p) => !FECHADOS.includes(p.status ?? ""));
  if (aberto) throw new NumeroComTrabalhoAberto(Number(aberto.id));

  const pedidosApagados: number[] = [];
  for (const p of pedidos.filter((x) => Number(x.comTrabalho) !== 1)) {
    await deleteSimulatorOrder(Number(p.id), {
      motivo: "excluído com a conversa do WhatsApp (o cliente desistiu)",
      autorNome,
    });
    pedidosApagados.push(Number(p.id));
  }

  const mensagens = await apagarConversaWhatsApp(digitos);
  await retomarNumeroWhatsApp(digitos);
  await ensureWhatsappFotosPendentesTable().catch(() => {});
  const [fotos] = (await pool
    .execute("SELECT id, url FROM whatsappFotosPendentes WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos])
    .catch(() => [[]])) as [Array<{ id: number; url: string }>, unknown];
  if (fotos.length > 0) {
    await apagarFotosDoBlob(fotos.map((f) => f.url)).catch(() => {});
    await pool
      .execute("DELETE FROM whatsappFotosPendentes WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos])
      .catch(() => {});
  }
  await ensureWhatsappLinguasTable().catch(() => {});
  await pool.execute("DELETE FROM whatsappLinguas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [digitos]).catch(() => {});

  return {
    pedidosApagados,
    pedidosQueFicam: comTrabalho.map((p) => Number(p.id)),
    mensagens,
  };
}

/*
 * LIMPAR A FILA — a saída quando o cérebro se repete.
 *
 * Pedida ao ver duas vezes o mesmo menu de dez serviços à espera de sair
 * para o mesmo número: descartar uma a uma são dois gestos por mensagem, e o
 * que se quer naquele momento é que NADA daquilo saia.
 *
 * Não se apaga a linha — marca-se como saída, que é o que a tira da fila. A
 * fila é o registo do que o Winapp veio buscar; um DELETE apagava a prova de
 * que a mensagem chegou a existir.
 */
/**
 * Limpar o que está por sair PARA UM NÚMERO — a irmã pequena da de cima.
 *
 * Serve à releitura da conversa: se ficou na fila uma pergunta do passo
 * antigo, ela sai depois da retoma e o cliente recebe duas perguntas
 * diferentes com dois minutos de intervalo. É um defeito que o «Recomeçar do
 * zero» já tem hoje e que não vale a pena herdar.
 */
export async function limparFilaWhatsAppDoNumero(telefone: string): Promise<number> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return 0;
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return 0;
  const [r] = (await pool.execute(
    `UPDATE whatsappFila SET enviadoEm = NOW()
      WHERE enviadoEm IS NULL AND RIGHT(telefone, 9) = RIGHT(?, 9)`,
    [digitos],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0);
}

export async function limparFilaWhatsApp(): Promise<number> {
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return 0;
  const [r] = (await pool.execute(
    "UPDATE whatsappFila SET enviadoEm = NOW() WHERE enviadoEm IS NULL",
  )) as [{ affectedRows?: number }, unknown];
  return Number(r?.affectedRows ?? 0);
}

/*
 * A RECOLHA DE UM PEDIDO PELO WHATSAPP — onde cada número vai na conversa.
 *
 * Uma linha por número: o passo em que está e o que já respondeu, em JSON.
 * Termina quando o pedido nasce (fica o pedidoId) ou quando a pessoa
 * desiste (apaga-se). Uma recolha parada há mais de um dia recomeça — quem
 * volta passado uma semana não se lembra do que estava a responder.
 */
let whatsappRecolhasReady = false;
async function ensureWhatsappRecolhasTable() {
  if (whatsappRecolhasReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappRecolhas (
      id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone      VARCHAR(32) NOT NULL,
      passo         VARCHAR(40) NOT NULL,
      dadosJson     TEXT NULL,
      pedidoId      INT NULL,
      criadoEm      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      actualizadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_recolha_telefone (telefone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  whatsappRecolhasReady = true;
}

export interface RecolhaWhatsApp {
  telefone: string;
  passo: string;
  dados: Record<string, unknown>;
  pedidoId: number | null;
  actualizadoEm: string;
}

export async function recolhaWhatsApp(telefone: string): Promise<RecolhaWhatsApp | null> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return null;
  await ensureWhatsappRecolhasTable();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    "SELECT telefone, passo, dadosJson, pedidoId, actualizadoEm FROM whatsappRecolhas WHERE RIGHT(telefone, 9) = RIGHT(?, 9) LIMIT 1",
    [digitos],
  )) as [Array<{ telefone: string; passo: string; dadosJson: string | null; pedidoId: number | null; actualizadoEm: string }>, unknown];
  const r = rows[0];
  if (!r) return null;
  let dados: Record<string, unknown> = {};
  try {
    dados = r.dadosJson ? JSON.parse(r.dadosJson) : {};
  } catch {
    dados = {};
  }
  return {
    telefone: r.telefone,
    passo: r.passo,
    dados,
    pedidoId: r.pedidoId != null ? Number(r.pedidoId) : null,
    actualizadoEm: String(r.actualizadoEm),
  };
}

export async function guardarRecolhaWhatsApp(
  telefone: string,
  passo: string,
  dados: Record<string, unknown>,
): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return;
  await ensureWhatsappRecolhasTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    /*
     * ⚠️ O `pedidoId` NAO SE TOCA AQUI — 30-09-2026.
     *
     * Escrevia-se `pedidoId = NULL` em cada gravacao. Quer dizer: o numero do
     * pedido que esta conversa acabou de criar era apagado pela gravacao
     * seguinte, e a partir dai o assistente deixava de saber que ja tinha
     * registado alguma coisa para aquela pessoa.
     *
     * Na conversa da Elvira isso fechou o circulo: registado o #402, a
     * mensagem seguinte comecou uma recolha nova, essa recolha gravou-se, e
     * a gravacao apagou o #402 da linha. Ficou a poder registar-lhe um
     * segundo pedido pelo mesmo trabalho.
     *
     * Uma recolha NOVA marca-se com `recomecarRecolhaWhatsApp`, que e
     * explicito e faz-se num sitio so. Gravar um passo e gravar um passo.
     */
    `INSERT INTO whatsappRecolhas (telefone, passo, dadosJson, pedidoId)
     VALUES (?, ?, ?, NULL)
     ON DUPLICATE KEY UPDATE passo = VALUES(passo), dadosJson = VALUES(dadosJson)`,
    [digitos, passo, JSON.stringify(dados)],
  );
}

/**
 * COMECAR UMA RECOLHA NOVA NUM NUMERO QUE JA TEVE UMA.
 *
 * O unico sitio que desliga o `pedidoId`, e e preciso que seja unico: era
 * `guardarRecolhaWhatsApp` a faze-lo em toda a gravacao, sem ninguem o ter
 * pedido, e o efeito era o assistente esquecer-se do pedido que tinha
 * acabado de registar.
 *
 * Aqui e ao contrario: quem chama isto esta mesmo a dizer «este pedido
 * fechou-se, o que vier a seguir e outro».
 */
/**
 * LIGAR A CONVERSA AO PEDIDO QUE A EQUIPA REGISTOU — 07-10-2026.
 *
 * Quando o pedido nasce no backoffice a partir de uma conversa (botão
 * «Criar pedido» do painel do WhatsApp), a recolha a meio fica com o
 * `pedidoId`. É o que o cérebro já lê: com pedido vivo, quem escreve é tratado
 * como quem já tem pedido (`responderAQuemJaTemPedido`) — e um SIM atrasado à
 * pergunta «Está tudo certo?» não regista um segundo. Sem recolha nenhuma,
 * nasce uma linha só com o pedido, pela mesma razão.
 */
export async function ligarRecolhaWhatsAppAoPedido(telefone: string, pedidoId: number): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return;
  await ensureWhatsappRecolhasTable();
  const pool = await getPool();
  if (!pool) return;
  const [r] = (await pool.execute(
    "UPDATE whatsappRecolhas SET pedidoId = ? WHERE RIGHT(telefone, 9) = RIGHT(?, 9)",
    [pedidoId, digitos],
  )) as [{ affectedRows: number }, unknown];
  if (r.affectedRows > 0) return;
  await pool.execute(
    "INSERT INTO whatsappRecolhas (telefone, passo, dadosJson, pedidoId) VALUES (?, 'confirmar', NULL, ?)",
    [digitos, pedidoId],
  );
}

export async function recomecarRecolhaWhatsApp(telefone: string): Promise<void> {
  await apagarRecolhaWhatsApp(telefone);
}

export async function apagarRecolhaWhatsApp(telefone: string): Promise<void> {
  await ensureWhatsappRecolhasTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("DELETE FROM whatsappRecolhas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [
    soDigitos(telefone),
  ]);
}

/* ──────────────────────────────────────────────────────────────────────────
 * AS FOTOGRAFIAS À ESPERA DO PEDIDO — 10-10-2026.
 *
 * O Telmo mandou dezoito fotografias dos móveis antes de qualquer pergunta; o
 * Romão mandou nove a meio da conversa; o Maximiano duas, com a primeira
 * mensagem. Nenhuma chegou ao pedido: a ponte só guardava uma fotografia num
 * pedido que JÁ existisse, e numa conversa nova ainda não há pedido nenhum —
 * era deitada fora sem uma palavra. No fim o assistente ainda dizia «Se tiver
 * fotografias, envie-as agora», a quem as tinha acabado de mandar.
 *
 * Ficam aqui, já no Blob, até o pedido nascer — pela conversa
 * (`registarPedidoDaRecolha`) ou pelo botão «Criar pedido» do painel — e aí
 * entram no pedido como as outras. As que nunca chegam a pedido nenhum saem
 * na purga da noite, com o ficheiro do Blob e tudo: são fotografias da casa
 * de alguém.
 * ────────────────────────────────────────────────────────────────────────── */

/**
 * Quanto tempo uma fotografia espera pelo pedido da conversa dela — o mesmo
 * que o rascunho da recolha (d98, 23-11-2026). Eram 48 horas, e o rascunho
 * passou a 7 dias na d93: a cliente que retomava a conversa ao terceiro dia
 * registava o pedido e as fotografias já não entravam nele.
 */
export const HORAS_DAS_FOTOS_PENDENTES = HORAS_DO_RASCUNHO;

let whatsappFotosPendentesReady = false;
async function ensureWhatsappFotosPendentesTable() {
  if (whatsappFotosPendentesReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappFotosPendentes (
      id        INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      telefone  VARCHAR(32)  NOT NULL,
      url       VARCHAR(600) NOT NULL,
      nome      VARCHAR(200) NOT NULL,
      tamanho   INT UNSIGNED NOT NULL DEFAULT 0,
      tipo      VARCHAR(60)  NOT NULL DEFAULT 'image/jpeg',
      criadoEm  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_fotos_pendentes_telefone (telefone),
      KEY idx_fotos_pendentes_criado (criadoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  whatsappFotosPendentesReady = true;
}

export type FotoPendente = { url: string; name: string; size: number; type: string };

export async function guardarFotoPendenteWhatsApp(telefone: string, foto: FotoPendente): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return;
  await ensureWhatsappFotosPendentesTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "INSERT INTO whatsappFotosPendentes (telefone, url, nome, tamanho, tipo) VALUES (?, ?, ?, ?, ?)",
    [
      digitos,
      foto.url.slice(0, 600),
      foto.name.slice(0, 200),
      Math.max(0, Math.round(foto.size)),
      foto.type.slice(0, 60),
    ],
  );
}

/** Quantas fotografias deste número estão à espera de pedido. */
export async function contarFotosPendentesWhatsApp(telefone: string): Promise<number> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return 0;
  await ensureWhatsappFotosPendentesTable();
  const pool = await getPool();
  if (!pool) return 0;
  const [rows] = (await pool.execute(
    `SELECT COUNT(*) AS n FROM whatsappFotosPendentes
      WHERE RIGHT(telefone, 9) = RIGHT(?, 9)
        AND criadoEm > NOW() - INTERVAL ${HORAS_DAS_FOTOS_PENDENTES} HOUR`,
    [digitos],
  )) as [Array<{ n: number | string }>, unknown];
  return Number(rows[0]?.n ?? 0);
}

/**
 * JUNTAR FICHEIROS AO PEDIDO NUMA SÓ INSTRUÇÃO — 23-11-2026 (d98).
 *
 * Era ler o `filesJson`, juntar em código e gravar a lista inteira. Quatro
 * fotografias da mesma rajada chegavam em paralelo pela ponte, cada uma lia a
 * lista antes de a outra a gravar, e ficava no pedido só a última. Agora a
 * base junta-as ela própria (`JSON_MERGE_PRESERVE` de duas listas = a de lá
 * seguida das novas), com a linha trancada pelo próprio UPDATE: nenhuma se
 * perde. Um `filesJson` vazio ou ilegível recomeça a lista, como antes.
 *
 * `executor`: a ligação da transacção, quando há uma (ver
 * `anexarFotosPendentesAoPedido`). Devolve se o pedido existia.
 */
export const SQL_DE_JUNTAR_FICHEIROS_AO_PEDIDO = `UPDATE simulatorOrders
    SET filesJson = JSON_MERGE_PRESERVE(
          CASE WHEN JSON_VALID(filesJson)
               THEN (CASE WHEN JSON_TYPE(filesJson) = 'ARRAY' THEN filesJson ELSE JSON_ARRAY() END)
               ELSE JSON_ARRAY() END,
          CAST(? AS JSON))
  WHERE id = ?`;

export type FicheiroDoPedido = { url: string; name: string; size: number; type: string };

export async function juntarFicheirosAoPedido(
  pedidoId: number,
  novos: FicheiroDoPedido[],
  executor?: Pick<mysql.PoolConnection, "execute">,
): Promise<boolean> {
  if (novos.length === 0) return false;
  await ensureSimulatorOrdersTable();
  const quem = executor ?? (await getPool());
  if (!quem) return false;
  const [r] = (await quem.execute(SQL_DE_JUNTAR_FICHEIROS_AO_PEDIDO, [JSON.stringify(novos), pedidoId])) as [
    { affectedRows?: number },
    unknown,
  ];
  return Number(r?.affectedRows ?? 0) > 0;
}

/**
 * Passa as fotografias à espera deste número para o pedido — e devolve
 * quantas foram. Saem da fila só depois de estarem no pedido: uma falha a
 * meio deixa-as à espera, e não perdidas.
 *
 * NUMA TRANSACÇÃO, COM AS LINHAS TRANCADAS — 23-11-2026 (d98). Duas junções
 * ao mesmo tempo (a conversa a registar o pedido e o «Criar pedido» do
 * painel, ou o site e a ponte) liam as mesmas fotografias e punham-nas duas
 * vezes; e o `filesJson` lido-alterado-gravado perdia a fotografia que
 * entrasse pelo meio. Agora o `FOR UPDATE` deixa a segunda à espera da
 * primeira — e, quando passa, já não há nada para juntar — e a lista cresce
 * na própria base (`juntarFicheirosAoPedido`).
 */
export async function anexarFotosPendentesAoPedido(telefone: string, pedidoId: number): Promise<number> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return 0;
  await ensureWhatsappFotosPendentesTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return 0;
  const conn = await pool.getConnection();
  let juntas = 0;
  try {
    await conn.beginTransaction();
    const [rows] = (await conn.execute(
      `SELECT id, url, nome, tamanho, tipo FROM whatsappFotosPendentes
        WHERE RIGHT(telefone, 9) = RIGHT(?, 9)
          AND criadoEm > NOW() - INTERVAL ${HORAS_DAS_FOTOS_PENDENTES} HOUR
        ORDER BY id
        FOR UPDATE`,
      [digitos],
    )) as [Array<{ id: number; url: string; nome: string; tamanho: number; tipo: string }>, unknown];
    if (rows.length === 0) {
      await conn.rollback();
      return 0;
    }
    const existia = await juntarFicheirosAoPedido(
      pedidoId,
      rows.map((r) => ({ url: r.url, name: r.nome, size: Number(r.tamanho), type: r.tipo })),
      conn,
    );
    if (!existia) {
      await conn.rollback();
      return 0;
    }
    const ids = rows.map((r) => Number(r.id));
    await conn.execute(
      `DELETE FROM whatsappFotosPendentes WHERE id IN (${ids.map(() => "?").join(", ")})`,
      ids,
    );
    await conn.commit();
    juntas = rows.length;
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
  await appendOrderHistory(pedidoId, {
    type: "created",
    by: null,
    message:
      (juntas === 1 ? "Uma fotografia enviada" : `${juntas} fotografias enviadas`) +
      " por WhatsApp antes do registo — anexadas ao pedido.",
  }).catch(() => {});
  return juntas;
}

/**
 * AS QUE FICARAM À ESPERA COM O PEDIDO JÁ FEITO — 23-11-2026 (d98).
 *
 * Até à d98 uma fotografia ficava à espera sempre que a conversa estava a meio
 * e o pedido aberto não tinha propostas — mesmo com o pedido já registado
 * (e o site e o formulário da página inicial nunca as iam buscar). Para cada
 * número com fotografias à espera e um pedido aberto criado nos últimos
 * `dias`, devolve o pedido mais recente e quantas são. O telefone fica cá
 * dentro: quem chama só precisa do número do pedido.
 */
export async function pendentesComPedidoAberto(
  dias = HORAS_DAS_FOTOS_PENDENTES / 24,
): Promise<Array<{ telefone: string; pedidoId: number; fotografias: number }>> {
  await ensureWhatsappFotosPendentesTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];
  const n = Math.max(1, Math.floor(dias));
  const [grupos] = (await pool.execute(
    `SELECT RIGHT(telefone, 9) AS tel, COUNT(*) AS n FROM whatsappFotosPendentes
      WHERE criadoEm > NOW() - INTERVAL ${HORAS_DAS_FOTOS_PENDENTES} HOUR
      GROUP BY RIGHT(telefone, 9)`,
  )) as [Array<{ tel: string; n: number | string }>, unknown];
  const lista: Array<{ telefone: string; pedidoId: number; fotografias: number }> = [];
  for (const g of grupos) {
    const tel = String(g.tel ?? "");
    if (tel.length < 9) continue;
    const [pedidos] = (await pool.execute(
      `SELECT id FROM simulatorOrders
        WHERE RIGHT(REGEXP_REPLACE(COALESCE(contactPhone, ''), '[^0-9]', ''), 9) = ?
          AND (status IS NULL OR status NOT IN ('cancelado', 'concluido', 'arquivado'))
          AND createdAt > NOW() - INTERVAL ${n} DAY
        ORDER BY createdAt DESC
        LIMIT 1`,
      [tel],
    )) as [Array<{ id: number }>, unknown];
    const id = Number(pedidos[0]?.id ?? 0);
    if (id > 0) lista.push({ telefone: tel, pedidoId: id, fotografias: Number(g.n ?? 0) });
  }
  return lista;
}

/**
 * A PURGA DAS QUE NUNCA CHEGARAM A PEDIDO — com o ficheiro do Blob.
 *
 * Corre com as recolhas abandonadas, ao mesmo prazo: uma conversa que não deu
 * pedido nenhum não tem razão para guardar as fotografias da casa de alguém.
 * Devolve quantas saíram (ou sairiam, a seco).
 */
export async function purgarFotosPendentesDoWhatsApp(
  dias: number,
  opcoes: { aSerio?: boolean } = {},
): Promise<number> {
  const aSerio = opcoes.aSerio !== false;
  const n = Math.max(1, Math.floor(dias));
  await ensureWhatsappFotosPendentesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [rows] = (await pool.execute(
    `SELECT id, url FROM whatsappFotosPendentes WHERE criadoEm < NOW() - INTERVAL ${n} DAY LIMIT 500`,
  )) as [Array<{ id: number; url: string }>, unknown];
  if (!aSerio || rows.length === 0) return rows.length;
  await apagarFotosDoBlob(rows.map((r) => r.url));
  const ids = rows.map((r) => Number(r.id));
  await pool.execute(
    `DELETE FROM whatsappFotosPendentes WHERE id IN (${ids.map(() => "?").join(", ")})`,
    ids,
  );
  return rows.length;
}

export async function listarRecolhasWhatsAppEmCurso(): Promise<
  Array<{ telefone: string; passo: string; actualizadoEm: string }>
> {
  await ensureWhatsappRecolhasTable();
  const pool = await getPool();
  if (!pool) return [];
  /*
   * QUEM JÁ TEM UM PEDIDO A ANDAR NÃO ESTÁ «A MEIO» DE NADA — 17-09-2026.
   *
   * "Os clientes estão a reclamar que recebem muitas informações (…) enviar
   * mensagens mais precisas, sem spam."
   *
   * Isto olhava só para a tabela das recolhas e perguntava uma coisa:
   * `pedidoId IS NULL` — esta conversa não chegou a criar um pedido. O que
   * não vê é que a pessoa pode ter criado o pedido POR OUTRO CAMINHO: pelo
   * site, pelo telefone, pelo backoffice.
   *
   * Foi o que aconteceu ao Vasco Sobral. Tinha uma recolha antiga por acabar
   * no WhatsApp e o pedido #322 contratado e marcado para a manhã seguinte.
   * No mesmo dia recebeu «ficámos a meio do seu pedido, continue de onde
   * parámos» e, horas depois, «se entretanto já não precisa, não se preocupe
   * em responder» — sobre um trabalho que estava agendado.
   *
   * Duas mensagens erradas valem mais do que dez certas: quem as lê deixa de
   * acreditar nas outras. Agora pergunta-se também se aquele número tem
   * pedido vivo, pelos últimos 9 dígitos, como em `pedidosDoTelefone`.
   */
  const [rows] = (await pool.execute(
    `SELECT r.telefone, r.passo, r.actualizadoEm
       FROM whatsappRecolhas r
      WHERE r.pedidoId IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM simulatorOrders o
           WHERE RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9)
                 = RIGHT(REGEXP_REPLACE(r.telefone, '[^0-9]', ''), 9)
             AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'arquivado'))
        )
      ORDER BY r.actualizadoEm DESC
      LIMIT 50`,
  )) as [Array<{ telefone: string; passo: string; actualizadoEm: string }>, unknown];
  return rows.map((r) => ({ ...r, actualizadoEm: String(r.actualizadoEm) }));
}

/**
 * A pergunta que TODO o envio e TODA a resposta fazem primeiro: o cérebro
 * pode falar com este número? Três nãos possíveis — o interruptor geral, o
 * bloqueio, a conversa entregue a uma pessoa. Qualquer um deles cala tudo.
 */
export async function podeOWhatsAppFalarCom(telefone: string): Promise<boolean> {
  if (!(await whatsappLigado())) return false;
  if (await numeroBloqueadoWhatsApp(telefone)) return false;
  if (await numeroInterrompidoWhatsApp(telefone)) return false;
  return true;
}

export async function marcarFilaWhatsAppEnviadas(ids: number[]): Promise<void> {
  const limpos = ids.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0);
  if (limpos.length === 0) return;
  await ensureFilaWhatsAppTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `UPDATE whatsappFila SET enviadoEm = NOW() WHERE id IN (${limpos.map(() => "?").join(",")})`,
    limpos,
  );
}

export async function countSimulatorOrdersByStatus(): Promise<Record<string, number>> {
  try {
    await ensureSimulatorOrdersTable();
    const pool = await getPool();
    if (!pool) {
      console.error("[v0] countSimulatorOrdersByStatus: ❌ Pool indisponível");
      return { total: 0 };
    }
    
    
    /*
     * «NOVOS» É O QUE NINGUÉM ABRIU **E AINDA ESTÁ EM JOGO**.
     *
     * "Diz que tem 3 pedidos novos mas se já foi visto tem que ficar em 0."
     * — 17-09-2026. O cartão dizia 3 e a lista, com o filtro «Novos»
     * escolhido, aparecia vazia.
     *
     * O `pendente_viewed` varria a tabela inteira — incluindo arquivados,
     * concluídos e cancelados. E do outro lado, `pedidoNoFiltro` manda um
     * arquivado para a prateleira dos arquivados e um concluído para a dos
     * realizados, aconteça o que acontecer ao `viewedAt`. Ou seja: três
     * pedidos que ninguém abriu, mas que já saíram da fila, ficavam a contar
     * para sempre num cartão onde era impossível chegar a eles.
     *
     * Já tinha havido uma divergência entre este número e aquela lista, e a
     * lição é a mesma: uma palavra, uma definição.
     */
    const [countRows] = await pool.execute(
      `SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'pendente' THEN 1 ELSE 0 END) as pendente_status,
        SUM(CASE WHEN viewedAt IS NULL
                  AND (status IS NULL OR status NOT IN ('arquivado','concluido','cancelado'))
                 THEN 1 ELSE 0 END) as pendente_viewed,
        SUM(CASE WHEN status = 'atribuido' THEN 1 ELSE 0 END) as atribuido,
        SUM(CASE WHEN status = 'em_analise' THEN 1 ELSE 0 END) as em_analise,
        SUM(CASE WHEN status = 'aprovado' THEN 1 ELSE 0 END) as aprovado,
        SUM(CASE WHEN status = 'confirmado' THEN 1 ELSE 0 END) as confirmado,
        SUM(CASE WHEN status = 'presencial_recomendado' THEN 1 ELSE 0 END) as presencial,
        SUM(CASE WHEN status = 'arquivado' THEN 1 ELSE 0 END) as arquivado,
        SUM(CASE WHEN status = 'concluido' THEN 1 ELSE 0 END) as concluido,
        SUM(CASE WHEN (assignedToId IS NULL OR assignedToId = 0) AND status NOT IN ('cancelado','confirmado','concluido','arquivado') THEN 1 ELSE 0 END) as sem_assistente
       FROM simulatorOrders`
    ) as any[];
    
    const row = (countRows as any[])[0];
    const result: Record<string, number> = {};
    
    // Mapear resultados
    result["total"] = Number(row?.total ?? 0);
    result["pendente"] = Number(row?.pendente_viewed ?? 0); // Novos = viewedAt IS NULL
    result["atribuido"] = Number(row?.atribuido ?? 0);
    result["em_analise"] = Number(row?.em_analise ?? 0);
    result["aprovado"] = Number(row?.aprovado ?? 0);
    result["confirmado"] = Number(row?.confirmado ?? 0);
    result["presencial_recomendado"] = Number(row?.presencial ?? 0);
    result["sem_assistente"] = Number(row?.sem_assistente ?? 0);
    // Sem estas duas, o chip "Arquivados" mostrava sempre zero e o "Total
    // activos" tinha de adivinhar o que subtrair.
    result["arquivado"] = Number(row?.arquivado ?? 0);
    result["concluido"] = Number(row?.concluido ?? 0);
    
    return result;
  } catch (err: any) {
    console.error("[v0] countSimulatorOrdersByStatus: ❌ Erro =", err.message);
    return { total: 0 };
  }
}

// ─── Assistentes (colaboradores que gerem pedidos) ───────────────────────────

export async function getActiveAssistants(): Promise<Array<{ id: number; nome: string; funcao: string; isAdmin: number }>> {
  const pool = await getPool();
  if (!pool) {
    console.error("[v0] getActiveAssistants: ❌ Pool indisponível!");
    return [];
  }
  // Apenas assistentes activos que podem receber pedidos do simulador
  const [rows] = await pool.execute(
    `SELECT id, nome, funcao, isAdmin FROM colaboradores
     WHERE funcao = 'assistente'
       AND isAdmin = 0
       AND (active IS NULL OR active = 1)
       AND (canReceiveSimulatorRequests IS NULL OR canReceiveSimulatorRequests = 1)
     ORDER BY nome ASC`
  ) as any[];
  const result = rows as any[];
  return result;
}

export async function countActiveOrdersByAssistant(): Promise<Record<number, number>> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) {
    console.error("[v0] countActiveOrdersByAssistant: ❌ Pool indisponível!");
    return {};
  }
  const [rows] = await pool.execute(
    `SELECT assignedToId, COUNT(*) AS total FROM simulatorOrders
     WHERE assignedToId IS NOT NULL
       AND status NOT IN ('confirmado','concluido','cancelado','rejeitado')
     GROUP BY assignedToId`
  ) as any[];
  const result: Record<number, number> = {};
  for (const row of rows as any[]) result[Number(row.assignedToId)] = Number(row.total);
  return result;
}

export async function pickLeastLoadedAssistant(): Promise<{ id: number; nome: string } | null> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  const [assistants, counts] = await Promise.all([
    getActiveAssistants(),
    countActiveOrdersByAssistant(),
  ]);
  
  if (!assistants.length) {
    return null;
  }

  // Desempate: assistente que recebeu pedido há mais tempo tem prioridade
  const lastAssigned: Record<number, string> = {};
  if (pool) {
    try {
      const [rows] = await pool.execute(
        `SELECT assignedToId, MAX(assignedAt) AS lastAt FROM simulatorOrders
         WHERE assignedToId IS NOT NULL GROUP BY assignedToId`
      ) as any[];
      for (const row of rows as any[]) lastAssigned[Number(row.assignedToId)] = String(row.lastAt ?? "");
    } catch (e) {
      console.error("[v0] pickLeastLoadedAssistant: Erro ao buscar lastAssigned:", e);
    }
  }

  let best: { id: number; nome: string } | null = null;
  let bestCount = Infinity;
  let bestLastAt = "9999-12-31";

  for (const a of assistants) {
    const c = counts[a.id] ?? 0;
    const lastAt = lastAssigned[a.id] ?? "0000-01-01";
    if (c < bestCount || (c === bestCount && lastAt < bestLastAt)) {
      bestCount = c;
      bestLastAt = lastAt;
      best = { id: a.id, nome: a.nome };
    }
  }
  
  return best;
}

/**
 * O CLIENTE VIU ESTAS PROPOSTAS — 28-10-2026 (d8 fase 2, S11). Grava a data na
 * primeira leitura e as seguintes não a mudam. `updatedAt = updatedAt`: ver
 * uma proposta não é actividade, e a ordem das propostas (a última actividade
 * em cima) não pode mudar por isso.
 */
export async function marcarVistoPeloCliente(negociacaoIds: number[]): Promise<void> {
  const ids = [...new Set(negociacaoIds.filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) return;
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `UPDATE negociacoes SET vistoPeloClienteEm = NOW(), updatedAt = updatedAt
      WHERE id IN (${ids.map(() => "?").join(",")}) AND vistoPeloClienteEm IS NULL`,
    ids,
  );
}

/**
 * JUNTA UM PEDIDO SEM EMAIL À CONTA — 28-10-2026 (d8 fase 2, S6, R10).
 *
 * Um pedido feito pelo WhatsApp não tem email; quem abre o link dele na app de
 * cliente, com sessão, pode juntá-lo à conta. Só se o email ainda estiver
 * vazio, numa só escrita: dois toques (ou duas contas) não o juntam duas vezes.
 */
/*
 * JUNTAR À CONTA UM PEDIDO SEM EMAIL — 29-10-2026 (Segurança, R13).
 *
 * Até aqui, quem tinha o link de um pedido do WhatsApp juntava-o à conta dele
 * numa só escrita e passava a ver a morada completa e a mandar no pedido. O
 * link pode ter sido reencaminhado, ou fotografado. Agora:
 *   · a app só PEDE a junção (`pedirJuncaoAConta`): fica à espera da Mesa;
 *   · a equipa confirma (`aprovarJuncaoAConta`) ou recusa (`recusarJuncaoAConta`);
 *   · um pedido ligado assim pode ser desligado (`desligarDaConta`).
 */

/** Pede a junção; `false` se o pedido já tem email ou outra conta já pediu. */
export async function pedirJuncaoAConta(pedidoId: number, email: string): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const e = email.trim().toLowerCase();
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders SET juntarAContaPedidoPor = ?, juntarAContaPedidoEm = NOW(), updatedAt = updatedAt
      WHERE id = ? AND (contactEmail IS NULL OR TRIM(contactEmail) = '')
        AND (juntarAContaPedidoPor IS NULL OR juntarAContaPedidoPor = ?)`,
    [e, pedidoId, e],
  )) as any[];
  return Number(r?.affectedRows ?? 0) === 1;
}

/** A Mesa confirma: o email que pediu passa a ser o do pedido. Devolve-o, ou `null`. */
export async function aprovarJuncaoAConta(pedidoId: number): Promise<string | null> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [rows] = (await pool.execute(
    `SELECT juntarAContaPedidoPor AS email FROM simulatorOrders WHERE id = ? LIMIT 1`,
    [pedidoId],
  )) as any[];
  const email = String(rows?.[0]?.email ?? "").trim().toLowerCase();
  if (!email) return null;
  // Uma só escrita, com as duas condições: ainda sem email, e ainda o mesmo pedido de junção.
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders
        SET contactEmail = juntarAContaPedidoPor, contaJuntadaEm = NOW(),
            juntarAContaPedidoPor = NULL, juntarAContaPedidoEm = NULL
      WHERE id = ? AND (contactEmail IS NULL OR TRIM(contactEmail) = '') AND juntarAContaPedidoPor = ?`,
    [pedidoId, email],
  )) as any[];
  return Number(r?.affectedRows ?? 0) === 1 ? email : null;
}

/** A Mesa recusa o pedido de junção. */
export async function recusarJuncaoAConta(pedidoId: number): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders SET juntarAContaPedidoPor = NULL, juntarAContaPedidoEm = NULL
      WHERE id = ? AND juntarAContaPedidoPor IS NOT NULL`,
    [pedidoId],
  )) as any[];
  return Number(r?.affectedRows ?? 0) === 1;
}

/**
 * «Desligar da conta»: tira o email de um pedido que foi ligado a uma conta
 * pela app (`contaJuntadaEm`, ou — nos ligados entre 28 e 29-10-2026, antes da
 * coluna — o registo «juntado à conta» no histórico). Devolve o email tirado.
 */
export async function desligarDaConta(pedidoId: number): Promise<string | null> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [rows] = (await pool.execute(
    `SELECT contactEmail, contaJuntadaEm, historyJson FROM simulatorOrders WHERE id = ? LIMIT 1`,
    [pedidoId],
  )) as any[];
  const o = rows?.[0];
  const email = String(o?.contactEmail ?? "").trim().toLowerCase();
  if (!o || !email) return null;
  if (!o.contaJuntadaEm && !foiJuntadoPelaApp(o.historyJson)) return null;
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders SET contactEmail = NULL, contaJuntadaEm = NULL WHERE id = ? AND LOWER(TRIM(contactEmail)) = ?`,
    [pedidoId, email],
  )) as any[];
  return Number(r?.affectedRows ?? 0) === 1 ? email : null;
}

export async function appendOrderHistory(
  orderId: number,
  entry: {
    type: string;
    by?: { id: number; nome: string; role: string } | null;
    message: string;
    /** d140: a resposta da Vitória que passou à equipa — a mensagem continua por responder. */
    passaAEquipa?: boolean;
    motivo?: string;
  }
): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return;
  const now = toMySQLDateTime();
  const [rows] = await pool.execute("SELECT historyJson FROM simulatorOrders WHERE id = ? LIMIT 1", [orderId]) as any[];
  const existing: any[] = [];
  try { if ((rows as any[])[0]?.historyJson) existing.push(...JSON.parse((rows as any[])[0].historyJson)); } catch {}
  existing.push({ ...entry, createdAt: now });
  await pool.execute("UPDATE simulatorOrders SET historyJson=?, updatedAt=NOW() WHERE id=?", [JSON.stringify(existing), orderId]);
}

export async function assignSimulatorOrder(
  orderId: number,
  assignee: { id: number; nome: string } | null,
  actor: { id: number; nome: string; role: string } | null
): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return;

  const newStatus = assignee ? "atribuido" : "pendente";
  const isAuto = actor === null;
  const message = assignee
    ? isAuto
      ? `Pedido atribuído automaticamente a ${assignee.nome}.`
      : `Pedido reatribuído a ${assignee.nome} por ${actor?.nome ?? "—"}.`
    : actor
      ? `Atribuição removida por ${actor.nome}.`
      : "Pedido sem assistente atribuído.";

  // Obter snapshot do valor de pagamento actual para este trabalho.
  // Guardado no pedido no momento da atribuição para evitar recalcular retroativamente
  // se o valor global for alterado mais tarde.
  let valorPagoAssistente: number | null = null;
  if (assignee) {
    try {
      const settings = await getSimulatorSettings();
      const entry = settings.find((s) => s.key === "pagamento_assistente_por_trabalho");
      valorPagoAssistente = entry ? parseFloat(String(entry.value)) : 7.00;
    } catch {
      valorPagoAssistente = 7.00; // fallback
    }
  }

  const [rows] = await pool.execute("SELECT historyJson FROM simulatorOrders WHERE id = ? LIMIT 1", [orderId]) as any[];
  const existing: any[] = [];
  try { if ((rows as any[])[0]?.historyJson) existing.push(...JSON.parse((rows as any[])[0].historyJson)); } catch {}
  existing.push({ type: "assigned", by: actor ?? null, message, createdAt: toMySQLDateTime() });

  await pool.execute(
    `UPDATE simulatorOrders SET assignedToId=?, assignedToName=?, assignedAt=?, status=?, historyJson=?, valorPagoAssistente=?, updatedAt=NOW() WHERE id=?`,
    [assignee?.id ?? null, assignee?.nome ?? null, assignee ? new Date() : null, newStatus, JSON.stringify(existing), valorPagoAssistente, orderId]
  );
}

export async function approveSimulatorOrder(
  orderId: number,
  data: { precoFinal: number; precoFinalIva: number; mensagemCliente: string; notasInternas?: string; reviewedBy: { id: number; nome: string; role: string } }
): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return false;
  const reviewJson = JSON.stringify({ ...data, reviewedAt: toMySQLDateTime() });
  /*
   * SÓ NUM PEDIDO QUE AINDA SE PODE APROVAR — 10-11-2026 (d27). A condição
   * vai no UPDATE: um pedido cancelado, arquivado, rejeitado ou concluído
   * entre a leitura da rota e esta escrita não volta a «aprovado». Devolve se
   * gravou; sem gravar, não há linha no histórico nem email.
   */
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders SET status='aprovado', precoFinal=?, precoFinalIva=?, mensagemCliente=?, notasInternas=COALESCE(?,notasInternas), reviewJson=?, updatedAt=NOW()
      WHERE id=? AND (status IS NULL OR status NOT IN ${ESTADOS_DE_PEDIDO_FECHADO_SQL})`,
    [data.precoFinal, data.precoFinalIva, data.mensagemCliente, data.notasInternas ?? null, reviewJson, orderId]
  )) as any[];
  if (Number(r?.affectedRows ?? 0) === 0) return false;
  await appendOrderHistory(orderId, {
    type: "approved",
    by: data.reviewedBy,
    message: `Pedido aprovado por ${data.reviewedBy.nome}. Valor: ${data.precoFinal}€ + IVA.`,
  });
  return true;
}

export async function getSimulatorOrdersByAssistant(assignedToId: number): Promise<SimulatorOrder[]> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) {
    console.error("[v0] getSimulatorOrdersByAssistant: ❌ Pool indisponível!");
    return [];
  }
  // Assistente vê:
  //  1. pedidos explicitamente atribuídos a si (assignedToId = ?)
  //  2. pedidos na fila geral: assignedToId IS NULL — inclui status 'pendente' e 'sem_assistente'
  // Nunca vê pedidos atribuídos a outro assistente.
  const [rows] = await pool.execute(
    `SELECT id, contactName, contactPhone, address, serviceType, status, precoFinal, estimateTotal,
            createdAt, updatedAt, dataAgendada, assignedToId, assignedToName, priority, viewedAt,
            description, urgency, distanceKm
     FROM simulatorOrders
     WHERE assignedToId = ?
        OR (assignedToId IS NULL AND status IN ('pendente', 'sem_assistente', 'novo'))
     ORDER BY createdAt DESC
     LIMIT 200`,
    [assignedToId]
  ) as any[];
  const result = rows as SimulatorOrder[];
  return result;
}

export function calculateOrderPriority(order: {
  urgency?: string | null;
  description?: string | null;
  estimateTotal?: string | null;
}): "baixa" | "normal" | "alta" | "urgente" {
  const desc = (order.description ?? "").toLowerCase();
  const urgency = (order.urgency ?? "").toLowerCase();
  if (urgency.includes("hoje") || urgency.includes("urgente")) return "urgente";
  if (urgency.includes("amanh")) return "alta";
  if (desc.includes("casa cheia") || desc.includes("esvaziamento") || desc.includes("obra pesada")) return "alta";
  const total = parseFloat(order.estimateTotal ?? "0");
  if (total > 400) return "alta";
  if (!order.description && !order.urgency) return "baixa";
  return "normal";
}

// ─── Helpers de permissão e roles ───────────────────────────────────────────

export type EffectiveRole = "admin_geral" | "assistente" | "motorista" | "ajudante" | "colaborador";

/**
 * Fonte única de verdade para o role efectivo de um utilizador.
 * Admin geral é determinado por isAdmin=1, independentemente de funcao.
 */
export function getEffectiveRole(user: { isAdmin: number; funcao: string }): EffectiveRole {
  if (user.isAdmin) return "admin_geral";
  if (user.funcao === "assistente") return "assistente";
  if (user.funcao === "motorista") return "motorista";
  if (user.funcao === "ajudante") return "ajudante";
  return "colaborador";
}

export function canViewRequest(
  user: { isAdmin: number; id: number },
  request: { assignedToId?: number | null }
): boolean {
  if (user.isAdmin) return true;
  return request.assignedToId === user.id;
}

export function canEditRequest(
  user: { isAdmin: number; id: number },
  request: { assignedToId?: number | null }
): boolean {
  if (user.isAdmin) return true;
  return request.assignedToId === user.id;
}

export function canManageUsers(user: { isAdmin: number }): boolean {
  return !!user.isAdmin;
}

// ─── Orçamento token ─────────────────────────────────────────────────────────

/**
 * O LINK DE ORÇAMENTO, EM HASH E COM PRAZO — d184, 01-12-2026.
 *
 * Era guardado em claro e não caducava: quem lesse a base (ou uma cópia dela)
 * abria a página de orçamento de qualquer cliente, com morada e descrição,
 * para sempre. Agora a coluna guarda o resumo sha-256 e o link vale
 * `DIAS_DO_LINK_DE_ORCAMENTO` dias. Como o token já não se pode reler, cada
 * aprovação gera um novo (o email dessa aprovação leva-o).
 *
 * Os links já enviados não se partem: `migrarTokensDeOrcamentoAntigos` passa
 * os antigos a hash com o prazo contado de hoje.
 */
export const DIAS_DO_LINK_DE_ORCAMENTO = 30;

export function hashDoTokenDeOrcamento(token: string): string {
  return createHashDoNode("sha256").update(token).digest("hex");
}

function prazoDoLinkDeOrcamento(agora: Date = new Date()): Date {
  return new Date(agora.getTime() + DIAS_DO_LINK_DE_ORCAMENTO * 86_400_000);
}

let _tokensDeOrcamentoMigrados = false;
/** Os tokens em claro (sem prazo) passam a hash, com o prazo a contar de agora. Uma vez por instância. */
export async function migrarTokensDeOrcamentoAntigos(pool: mysql.Pool): Promise<void> {
  if (_tokensDeOrcamentoMigrados) return;
  await pool.execute(
    `UPDATE simulatorOrders SET orcamentoToken = SHA2(orcamentoToken, 256), orcamentoTokenExpiraEm = ?
      WHERE orcamentoToken IS NOT NULL AND orcamentoTokenExpiraEm IS NULL`,
    [prazoDoLinkDeOrcamento()],
  );
  _tokensDeOrcamentoMigrados = true;
}

export async function setOrcamentoToken(orderId: number): Promise<string> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("Database not available");
  const { randomBytes } = await import("crypto");
  const token = randomBytes(32).toString("hex");
  await pool.execute(
    "UPDATE simulatorOrders SET orcamentoToken = ?, orcamentoTokenExpiraEm = ? WHERE id = ?",
    [hashDoTokenDeOrcamento(token), prazoDoLinkDeOrcamento(), orderId]
  );
  return token;
}

/*
 * A forma dos tokens de orçamento: os 64 caracteres hexadecimais que o
 * `setOrcamentoToken` sempre gerou (desde 03-07-2026, quando a coluna nasceu).
 * Um texto com outra forma não é um token nosso, e não custa uma consulta.
 */
const FORMA_DO_TOKEN_DE_ORCAMENTO = /^[a-f0-9]{64}$/;

export async function getOrderByToken(token: string): Promise<SimulatorOrder | null> {
  if (typeof token !== "string" || !FORMA_DO_TOKEN_DE_ORCAMENTO.test(token)) return null;
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return null;
  await migrarTokensDeOrcamentoAntigos(pool).catch((e) =>
    console.error("[getOrderByToken] migração dos tokens:", e instanceof Error ? e.message : e),
  );
  /*
   * d184: pelo resumo e dentro do prazo. A segunda condição é para um token em
   * claro que um servidor antigo tenha gravado depois da migração (sem prazo):
   * aí a coluna tem o próprio token, e a migração seguinte passa-o a hash.
   */
  const [rows] = await pool.execute(
    `SELECT * FROM simulatorOrders
      WHERE (orcamentoToken = ? AND orcamentoTokenExpiraEm > ?)
         OR (orcamentoToken = ? AND orcamentoTokenExpiraEm IS NULL)
      LIMIT 1`,
    [hashDoTokenDeOrcamento(token), new Date(), token]
  ) as any[];
  return (rows as SimulatorOrder[])[0] ?? null;
}

export async function confirmarOrcamento(token: string): Promise<{ ok: boolean; error?: string }> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return { ok: false, error: "Serviço temporariamente indisponível. Tente mais tarde." };
  const order = await getOrderByToken(token);
  if (!order) return { ok: false, error: "Pedido não encontrado." };
  if ((order as any).canceladoPeloCliente) return { ok: false, error: "Este pedido já foi cancelado." };
  /*
   * O LINK ANTIGO NÃO REABRE UM PEDIDO FECHADO — 10-11-2026 (d27).
   *
   * Só se olhava para o cancelamento feito pelo próprio cliente nesta página.
   * Um pedido cancelado, arquivado ou rejeitado pela equipa (ou já concluído)
   * voltava a «confirmado» com um toque no link do email, que não caduca. A
   * condição vai também no UPDATE, para o que mudar entre ler e gravar.
   */
  if (pedidoArrumado(order.status)) return { ok: false, error: "Este pedido já foi cancelado." };
  if (order.status === "concluido") return { ok: false, error: "Este pedido já foi concluído." };
  if ((order as any).confirmadoPeloCliente) return { ok: true }; // idempotente
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders SET confirmadoPeloCliente = 1, confirmadoEm = NOW(), status = 'confirmado', updatedAt = NOW()
      WHERE orcamentoToken = ? AND COALESCE(canceladoPeloCliente, 0) = 0
        AND (status IS NULL OR status NOT IN ${ESTADOS_DE_PEDIDO_FECHADO_SQL})`,
    // d184: o que a coluna tem (o resumo), lido por `getOrderByToken`.
    [(order as any).orcamentoToken]
  )) as any[];
  if (Number(r?.affectedRows ?? 0) === 0) return { ok: false, error: "Este pedido já foi cancelado." };
  await appendOrderHistory(order.id, {
    type: "client_confirmed",
    by: null,
    message: "Cliente confirmou o orçamento através da página de confirmação.",
  });
  return { ok: true };
}

export async function cancelarOrcamentoPeloCliente(token: string): Promise<{ ok: boolean; error?: string }> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return { ok: false, error: "Serviço temporariamente indisponível. Tente mais tarde." };
  const order = await getOrderByToken(token);
  if (!order) return { ok: false, error: "Pedido não encontrado." };
  if ((order as any).canceladoPeloCliente) return { ok: true }; // idempotente
  if ((order as any).confirmadoPeloCliente) return { ok: false, error: "O pedido já foi confirmado e não pode ser cancelado aqui. Por favor contacte a CLYON diretamente." };
  await pool.execute(
    "UPDATE simulatorOrders SET canceladoPeloCliente = 1, canceladoPeloClienteEm = NOW(), status = 'cancelado', updatedAt = NOW() WHERE orcamentoToken = ?",
    // d184: o que a coluna tem (o resumo), lido por `getOrderByToken`.
    [(order as any).orcamentoToken]
  );
  // Os profissionais deixam de o ter em mão (08-10-2026, `pedido-arrumado.ts`) —
  // pela função única do fim do pedido, que também os avisa (d94, 23-11-2026).
  await import("./fim-do-pedido-na-base")
    .then(({ fimDoPedido }) =>
      // d203: a confirmação ao cliente («Cancelámos o seu pedido #N») e o aviso ao contratado saem daqui.
      fimDoPedido(order.id, { fim: "cancelado", como: "por_fazer", motivo: "o cliente cancelou", porQuem: "cliente", chaveDoMotivo: "ja_nao_precisa" }),
    )
    .catch((e) => console.error("[cancelarOrcamentoPeloCliente] negociações:", e));
  await appendOrderHistory(order.id, {
    type: "client_cancelled",
    by: null,
    message: "Cliente cancelou o pedido através da página de confirmação.",
  });
  return { ok: true };
}

// ─── SimulatorOrders END ──────────────────────────────────────────────────────

// ─── Pagamentos de Assistentes ────────────────────────────────────────────────

export interface PagamentoAssistente {
  assistenteId: number;
  assistenteNome: string;
  totalTrabalhos: number;
  totalEuros: number;
  /** Detalhe por trabalho atribuído no período */
  trabalhos: Array<{
    pedidoId: number;
    assignedAt: string;
    valorPago: number;
    serviceType: string | null;
    city: string | null;
  }>;
}

export async function getPagamentosAssistente(opts: {
  from: Date;
  to: Date;
  assistenteId?: number;
}): Promise<PagamentoAssistente[]> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];

  // Query única: todos os pedidos atribuídos no período com assistente e valor snapshot
  const [rows] = await pool.execute(
    `SELECT
       assignedToId,
       assignedToName,
       id            AS pedidoId,
       assignedAt,
       COALESCE(valorPagoAssistente, 7.00) AS valorPago,
       serviceType,
       city
     FROM simulatorOrders
     WHERE assignedToId IS NOT NULL
       AND COALESCE(assignedAt, updatedAt, createdAt) >= ?
       AND COALESCE(assignedAt, updatedAt, createdAt) <= ?
       ${opts.assistenteId ? "AND assignedToId = ?" : ""}
     ORDER BY assignedToId, COALESCE(assignedAt, updatedAt) DESC`,
    opts.assistenteId
      ? [opts.from, opts.to, opts.assistenteId]
      : [opts.from, opts.to]
  ) as any[];

  const rowList = rows as any[];

  // Agrupar por assistente
  const map = new Map<number, PagamentoAssistente>();
  for (const r of rowList) {
    const id = Number(r.assignedToId);
    if (!map.has(id)) {
      map.set(id, {
        assistenteId:   id,
        assistenteNome: r.assignedToName ?? `Assistente ${id}`,
        totalTrabalhos: 0,
        totalEuros:     0,
        trabalhos:      [],
      });
    }
    const entry = map.get(id)!;
    const valor = parseFloat(String(r.valorPago ?? 7));
    entry.totalTrabalhos += 1;
    entry.totalEuros     += valor;
    entry.trabalhos.push({
      pedidoId:    Number(r.pedidoId),
      assignedAt:  r.assignedAt instanceof Date ? r.assignedAt.toISOString() : String(r.assignedAt),
      valorPago:   valor,
      serviceType: r.serviceType ?? null,
      city:        r.city ?? null,
    });
  }

  return Array.from(map.values()).sort((a, b) => b.totalEuros - a.totalEuros);
}

// ─── Trabalhos Realizados ──────────────────────��──────────────────────────────

let trabalhosTableEnsured = false;

export async function ensureTrabalhosTable(): Promise<void> {
  if (trabalhosTableEnsured) return;
  const pool = await getPool();
  if (!pool) throw new Error("Database not available");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS trabalhos_realizados (
      id           INT AUTO_INCREMENT PRIMARY KEY,
      fotosJson    TEXT NOT NULL,
      tipoServico  VARCHAR(64) NOT NULL,
      localidade   VARCHAR(120) NOT NULL,
      descricao    TEXT NULL,
      publicado    TINYINT(1) NOT NULL DEFAULT 0,
      createdAt    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  trabalhosTableEnsured = true;
}

function rowToTrabalho(row: typeof trabalhosRealizados.$inferSelect): TrabalhoRealizadoData {
  let fotos: string[] = [];
  try { fotos = JSON.parse(row.fotosJson || "[]"); } catch {}
  return {
    id:          row.id,
    fotos,
    tipoServico: row.tipoServico,
    localidade:  row.localidade,
    descricao:   row.descricao ?? null,
    publicado:   Boolean(row.publicado),
    createdAt:   row.createdAt,
    updatedAt:   row.updatedAt,
  };
}

export async function listTrabalhos(opts?: { publicadoOnly?: boolean }): Promise<TrabalhoRealizadoData[]> {
  await ensureTrabalhosTable();
  const db = await getDb();
  if (!db) return [];
  const rows = opts?.publicadoOnly
    ? await db.select().from(trabalhosRealizados).where(eq(trabalhosRealizados.publicado, 1)).orderBy(desc(trabalhosRealizados.createdAt))
    : await db.select().from(trabalhosRealizados).orderBy(desc(trabalhosRealizados.createdAt));
  return rows.map(rowToTrabalho);
}

export async function getTrabalho(id: number): Promise<TrabalhoRealizadoData | null> {
  await ensureTrabalhosTable();
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(trabalhosRealizados).where(eq(trabalhosRealizados.id, id));
  return rows[0] ? rowToTrabalho(rows[0]) : null;
}

export async function createTrabalho(data: {
  fotos: string[];
  tipoServico: string;
  localidade: string;
  descricao?: string | null;
  publicado?: boolean;
}): Promise<number> {
  await ensureTrabalhosTable();
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(trabalhosRealizados).values({
    fotosJson:   JSON.stringify(data.fotos),
    tipoServico: data.tipoServico,
    localidade:  data.localidade,
    descricao:   data.descricao ?? null,
    publicado:   data.publicado ? 1 : 0,
  });
  return (result as any)[0]?.insertId ?? 0;
}

export async function updateTrabalho(id: number, data: {
  fotos?: string[];
  tipoServico?: string;
  localidade?: string;
  descricao?: string | null;
  publicado?: boolean;
}): Promise<void> {
  await ensureTrabalhosTable();
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const patch: Record<string, unknown> = {};
  if (data.fotos !== undefined)       patch.fotosJson   = JSON.stringify(data.fotos);
  if (data.tipoServico !== undefined)  patch.tipoServico = data.tipoServico;
  if (data.localidade !== undefined)   patch.localidade  = data.localidade;
  if ("descricao" in data)             patch.descricao   = data.descricao ?? null;
  if (data.publicado !== undefined)    patch.publicado   = data.publicado ? 1 : 0;
  if (Object.keys(patch).length === 0) return;
  await db.update(trabalhosRealizados).set(patch as any).where(eq(trabalhosRealizados.id, id));
}

export async function deleteTrabalho(id: number): Promise<void> {
  await ensureTrabalhosTable();
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(trabalhosRealizados).where(eq(trabalhosRealizados.id, id));
}

// ─── Trabalhos END ────────────────────────────────────────────────────────────

// ── Registo permanente ──────────────────────────────────────────────────────

/**
 * A linha de história que sobrevive ao pedido.
 *
 * PORQUE É QUE ISTO PRECISA DE EXISTIR
 *
 * O único histórico que este site tinha vivia dentro da própria linha do
 * pedido, na coluna `historyJson`. Isso quer dizer que morria com ele: apagar
 * um pedido levava consigo quem propôs o quê, quem aceitou, por quanto, e em
 * que dia. Já aconteceu — os pedidos #196, #199 e #200 foram apagados e
 * deixaram três negociações órfãs, duas delas com negócio fechado, sem
 * nenhuma forma de saber o que se tinha passado.
 *
 * A partir do momento em que os pedidos passam a ser apagados aos 60 dias, o
 * que hoje é um acidente passa a ser a regra. Sem esta tabela, ao fim de dois
 * meses a CLYON não conseguiria responder a "quanto é que eu recebi por aquele
 * trabalho de Junho" — nem ao cliente, nem ao profissional, nem a um tribunal.
 *
 * DUAS METADES, DE PROPÓSITO
 *
 * As colunas estão separadas em duas famílias e a separação não é estética:
 *
 *   · A METADE QUE FICA — pedidoId, datas, estados, valores, taxa, tipo de
 *     serviço e zona. É contabilidade: quanto foi cobrado, quanto a CLYON
 *     reteve, quando. Conserva-se por obrigação legal e para defesa em caso de
 *     litígio (RGPD art. 17.º, n.º 3, als. b) e e)).
 *
 *   · A METADE QUE SAI — nome, email, resumo e detalhe. São os identificadores
 *     e o texto livre. Quando alguém exerce o direito ao apagamento, é isto que
 *     desaparece, e a linha de contabilidade fica de pé sem ninguém lá dentro.
 *
 * O `resumo` e o `detalheJson` saem com os identificadores porque são TEXTO
 * LIVRE. Limpar as colunas do nome e deixar o JSON é exactamente o erro que
 * este projecto já comete com o `rawOrderJson`: apaga-se o `contactName` e o
 * nome continua lá dentro, escrito por extenso.
 *
 * O QUE NUNCA ENTRA AQUI
 *
 * Fotografias. Nem os ficheiros, nem os URLs deles. Uma foto de dentro de uma
 * casa é o dado mais sensível que este site recolhe, e guardá-la para sempre
 * numa tabela que nunca se apaga seria transformar uma decisão de negócio
 * ("guardar a história") na decisão oposta ("guardar tudo"). O registo guarda
 * que houve prova de execução e em que dia; a prova em si vai-se com o pedido.
 */

let registoEnsured = false;
// Sobe sempre que a lista de colunas cresce. O guarda booleano sozinho só
// deixava as migrações novas passar em arranques frios, e um processo já
// quente nunca as via — a mesma razão que está escrita nas negociações.
const VERSAO_DO_REGISTO = 1;
let versaoDoRegisto = 0;

export async function ensureRegistoTable(): Promise<void> {
  if (registoEnsured && versaoDoRegisto >= VERSAO_DO_REGISTO) return;
  const pool = await getPool();
  if (!pool) return;

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS registoPermanente (
      id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      acontecimento       VARCHAR(40) NOT NULL,
      ocorridoEm          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

      pedidoId            INT NULL DEFAULT NULL,
      negociacaoId        INT UNSIGNED NULL DEFAULT NULL,
      levantamentoId      INT UNSIGNED NULL DEFAULT NULL,
      providerId          INT UNSIGNED NULL DEFAULT NULL,
      clienteEmail        VARCHAR(255) NULL DEFAULT NULL,

      clienteNome         VARCHAR(160) NULL DEFAULT NULL,
      providerNome        VARCHAR(160) NULL DEFAULT NULL,
      autorTipo           VARCHAR(20) NULL DEFAULT NULL,
      autorNome           VARCHAR(160) NULL DEFAULT NULL,
      resumo              VARCHAR(500) NULL DEFAULT NULL,
      detalheJson         LONGTEXT NULL DEFAULT NULL,

      estadoAntes         VARCHAR(30) NULL DEFAULT NULL,
      estadoDepois        VARCHAR(30) NULL DEFAULT NULL,
      valor               DECIMAL(10,2) NULL DEFAULT NULL,
      valorCliente        DECIMAL(10,2) NULL DEFAULT NULL,
      valorProfissional   DECIMAL(10,2) NULL DEFAULT NULL,
      taxaClyon           DECIMAL(10,2) NULL DEFAULT NULL,

      servicoTipo         VARCHAR(60) NULL DEFAULT NULL,
      zona                VARCHAR(120) NULL DEFAULT NULL,

      visivelCliente      TINYINT(1) NOT NULL DEFAULT 0,
      visivelProfissional TINYINT(1) NOT NULL DEFAULT 0,

      anonimizadoEm       DATETIME NULL DEFAULT NULL,
      anonimizadoMotivo   VARCHAR(40) NULL DEFAULT NULL,
      sujeitoAnonimo      VARCHAR(16) NULL DEFAULT NULL,

      KEY registo_pedido (pedidoId),
      KEY registo_negociacao (negociacaoId),
      KEY registo_cliente (clienteEmail, ocorridoEm),
      KEY registo_profissional (providerId, ocorridoEm),
      KEY registo_quando (ocorridoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  registoEnsured = true;
  versaoDoRegisto = VERSAO_DO_REGISTO;
}

/**
 * O que aconteceu. Vocabulário fechado, e a razão é prática.
 *
 * Uma coluna de texto livre para o tipo de acontecimento enche-se ao fim de um
 * ano de variantes escritas à mão — "proposta", "proposta_feita", "propôs" —
 * e depois não há forma de contar quantas propostas houve. Com um tipo
 * fechado, acrescentar um acontecimento novo obriga a passar por aqui, e o
 * TypeScript apanha quem escrever ao lado.
 */
export type Acontecimento =
  // O pedido
  | "pedido_criado"
  | "pedido_editado"
  | "pedido_distribuido"
  | "pedido_cancelado"
  /* O cancelamento foi desfeito — era engano. Ver `reabrirPedidoCancelado`. */
  | "pedido_reaberto"
  /* Realizado — pelo fecho automático (pago dos dois lados) ou pela lista dele (d76, 20-11-2026). */
  | "pedido_concluido"
  | "pedido_apagado"
  | "pedido_expurgado"
  /*
   * O PEDIDO PERDEU OS DADOS DE QUEM O FEZ — 26-10-2026 (d32, parte A). Um
   * pedido com trabalho, 90 dias depois de fechado: a linha fica com os
   * valores, sai o que identifica o cliente. Só com as regras novas ligadas.
   */
  | "pedido_anonimizado"
  /*
   * O INTERRUPTOR DAS REGRAS NOVAS DA RETENÇÃO — ligado ou desligado, por
   * quem e quando (d32). É a única coisa que as tira do ensaio.
   */
  | "retencao_regras_novas"
  // A negociação
  | "negociacao_criada"
  | "proposta_feita"
  | "proposta_aceite"
  | "negociacao_fechada"
  | "negociacao_desistida"
  | "negociacao_encerrada"
  // O trabalho
  | "execucao_enviada"
  | "execucao_confirmada"
  /* «Ainda não foi feito»: o concluído desfeito pela equipa — d176, 01-12-2026 (desfazer-concluido.ts). */
  | "execucao_desfeita"
  | "avaliacao_feita"
  /* O profissional avaliou o cliente (29-10-2026). Só o cliente vê as estrelas. */
  | "cliente_avaliado"
  /* A equipa (só o administrador) removeu uma avaliação ao cliente (01-11-2026). */
  | "avaliacao_ao_cliente_removida"
  // O dinheiro
  | "levantamento_pedido"
  | "levantamento_pago"
  /* O pagamento ao parceiro fica registado — d3, 23-11-2026 (`pagamento-registado.ts`). */
  | "cliente_diz_que_pagou"
  | "parceiro_recebeu"
  | "parceiro_nao_recebeu"
  /*
   * A COMISSÃO DE UM ASSISTENTE, POR PERÍODO — 08-10-2026. Pagar fotografa o
   * período (ver `comissoesPagas` em assistentes.ts); anular apaga essa
   * fotografia — e é por isso que fica aqui, onde nada se apaga.
   */
  | "comissao_paga"
  | "comissao_anulada"
  /*
   * A SAÍDA DE UMA ASSISTENTE e os trabalhos que contam depois dela por
   * excepção — d40, 15-11-2026 (ver saida-da-assistente.ts).
   */
  | "assistente_saida"
  | "comissao_excepcao"
  /*
   * O valor de um trabalho ja fechado foi corrigido.
   *
   * Acontece porque numa boa parte dos trabalhos o orcamento fecha-se a porta,
   * com as coisas a vista: combina-se 135 e o trabalho sao 230. Mudar um numero
   * ja combinado e uma decisao com duas pessoas do lado de la, e daqui a tres
   * meses ninguem se lembra porque. Por isso fica registado a parte.
   */
  | "valor_corrigido"
  /* O profissional marcou ou mudou o dia do trabalho. */
  | "agenda_marcada"
  /* O trabalho no terreno, pela app do profissional — 18-10-2026. */
  | "a_caminho"
  | "proximo_do_local"
  | "chegou_ao_local"
  /* O cliente confirmou que o profissional chegou — 30-10-2026. */
  | "chegada_confirmada"
  /* As horas do trabalho por hora — 31-10-2026. */
  | "horas_marcadas"
  | "horas_confirmadas"
  | "horas_contestadas"
  /* O ajuste no local: pedido pelo profissional, respondido pelo cliente ou pela CLYON. */
  | "ajuste_pedido"
  | "ajuste_respondido"
  | "ajuste_cancelado"
  /*
   * O ASSISTENTE AUTOMÁTICO VIU ALGUMA COISA QUE A EQUIPA TEM DE RESOLVER.
   *
   * Hoje é um só caso e é o que interessa: um pedido que passou dois dias sem
   * uma única proposta. Isso não se resolve falando com o cliente — dizer-lhe
   * "ainda ninguém respondeu" é anunciar-lhe que a plataforma está vazia.
   * Resolve-se falando com os profissionais ou mexendo no valor de partida, e
   * por isso o aviso vem para dentro.
   */
  | "assistente_alerta"
  /*
   * O LIVRO DE MOVIMENTOS DA CARTEIRA FOI CONSTRUÍDO.
   *
   * Não muda saldo nenhum — escreve à parte o que já era verdade. Fica no
   * registo porque é o momento a partir do qual passa a haver um livro, e um
   * dia alguém vai querer saber quando é que ele começou.
   */
  | "livro_construido"
  /*
   * O CLIENTE PAGOU NO SITE — fase 2 do plano dos pagamentos.
   *
   * São quatro e não um, porque são quatro momentos com consequências
   * diferentes. O «pedido» é uma referência gerada, e não prova nada. O
   * «recebido» é dinheiro que entrou. O «falhado» é o que explica um cliente ao
   * telefone a dizer que tentou e não conseguiu.
   *
   * E o «em duplicado» é o que nenhuma integração escreve no primeiro dia e
   * toda a gente acaba por precisar: o cliente pagou o MB WAY e pagou TAMBÉM a
   * referência Multibanco que tinha ficado aberta. É dinheiro a mais na nossa
   * conta que é dele, e tem de aparecer a alguém para ser devolvido.
   */
  | "pagamento_pedido"
  | "pagamento_recebido"
  | "pagamento_falhado"
  | "pagamento_em_duplicado"
  /* A FATURA DE UM PAGAMENTO CONFIRMADO FOI EMITIDA — 27-10-2026 (d16). */
  | "fatura_emitida"
  /*
   * A DÍVIDA DO PROFISSIONAL PAGA COM O SALDO DELE — «abater no saldo»,
   * decisão do dono de 01-10-2026. Escreve-se quando a CLYON marca um
   * levantamento como pago e o que ficou no disponível chega para uma dívida
   * de um trabalho em dinheiro. Leva o número do levantamento. Ver
   * `abater-dividas-no-saldo.ts`.
   */
  | "divida_abatida"
  /*
   * A DÍVIDA DO PROFISSIONAL FECHADA POR OUTRO CAMINHO — 01-11-2026. Paga por
   * ele à CLYON (transferência, MB WAY, numerário), registada à mão pela
   * equipa; ou quitada no acerto de 01-11-2026 («tudo quitado até esta data»,
   * decisão do dono). Nenhuma das duas sai do saldo. Ver `pagamento-da-divida.ts`.
   */
  | "divida_paga_pelo_profissional"
  // O IVA e a taxa da plataforma de uma dívida marcados um a um, e desfeitos (11-11-2026). Ver cobrancas-ao-profissional.ts.
  | "parte_da_divida_paga"
  | "parte_da_divida_desfeita"
  | "divida_quitada"
  // Um pagamento registado à mão corrigido pelo administrador: fatura e valor (04-11-2026, d9).
  | "pagamento_corrigido"
  // Uma referência do cliente por pagar anulada no backoffice pelo administrador (16-11-2026, d52).
  | "referencia_anulada"
  // Um aviso do euPago por aplicar dispensado pelo administrador, com motivo (19-11-2026, d72).
  | "aviso_dispensado"
  // O comprovativo (foto ou PDF) junto a um pagamento registado à mão (d66, 18-11-2026).
  | "comprovativo_do_pagamento"
  // Uma transferência vista no extrato do banco (d1, 19-11-2026): quem e quando.
  | "pagamento_conferido_no_extrato"
  // O modelo de 15-11-2026 (d10): uma fatura do trabalho junta ao pedido, e como o cliente escolheu pagar ao parceiro.
  | "fatura_do_trabalho"
  | "forma_de_pagar_ao_parceiro"
  // O fecho do modelo novo (d15, 13-11-2026): a resposta do cliente a «O trabalho já foi feito?» e o interruptor do email.
  | "fecho_respondido"
  | "fecho_interruptor"
  /* d197-F1 (03-12-2026): o modo de uma rotina do carteiro do cliente (desligado / ensaio / ligado). */
  | "carteiro_interruptor"
  // A Vitória aos profissionais (d21, 13-11-2026): o interruptor das Configs.
  | "vitoria_profissionais_interruptor"
  // A validade dos orçamentos (d62, 18-11-2026): o interruptor das Configs.
  | "validade_orcamentos_interruptor"
  // A reserva do valor único (d101, 24-11-2026): o interruptor das Configs.
  | "reserva_valor_unico_interruptor"
  // Os lembretes do que falta (d71, 19-11-2026): o interruptor das Configs e o arquivo sem resposta.
  | "lembretes_do_que_falta_interruptor"
  | "whatsapp_pela_meta_interruptor"
  | "whatsapp_meta_erro"
  | "lembrete_do_que_falta"
  // O seguimento do cliente (d83, 21-11-2026): o «Falei com o cliente», o arquivo sem resposta e o interruptor das Configs.
  | "seguimento_do_cliente"
  | "seguimento_do_cliente_interruptor"
  // O envio automático aos parceiros dos pedidos completos pela Vitória (d87, 22-11-2026): o interruptor das Configs.
  | "envio_automatico_interruptor"
  // As propostas ao cliente enviadas pela Vitória (d88, 23-11-2026): o interruptor das Configs.
  | "envio_das_propostas_interruptor"
  // A mensagem gentil da Vitória a quem fica calado (d25 v2, 14-11-2026): o interruptor das Configs.
  | "vitoria_seguimento_interruptor"
  // A Vitória agente em ensaio (d85, 22-11-2026): o interruptor das Configs.
  | "vitoria_agente_ensaio"
  // O aviso a todos os profissionais (d11, 15-11-2026): versões, envio, parar, o interruptor e cada destinatário.
  | "aviso_profissionais"
  | "aviso_profissionais_destinatario"
  // «Avisar no WhatsApp» quem não usa a CLYON Pro (d134, 26-11-2026): um por profissional, com quem enviou.
  | "aviso_da_app_pro"
  | "fecho_perguntado"
  /*
   * O QUE O CLIENTE DISSE QUE PAGOU, na hora de dar o trabalho por feito —
   * com ou sem factura, e por onde. Não é dinheiro que entrou: é o que fica
   * escrito para se confirmar depois nos Pagamentos. Ver
   * `pagamento-declarado.ts`.
   */
  | "pagamento_declarado"
  // As contas
  | "conta_apagada"
  /*
   * A EQUIPA MUDOU O EMAIL, O NOME, O TELEFONE OU O NIF DE UM CLIENTE — d24,
   * 10-11-2026. Quem, quando, e o antes e o depois (no detalhe).
   */
  | "conta_dados_mudados"
  /* O administrador mudou o email de entrada de um parceiro (d24). */
  | "profissional_email_mudado"
  /* O administrador mudou o IBAN, o titular ou o MB WAY de um parceiro no backoffice (d5, 19-11-2026). */
  | "profissional_pagamento_mudado"
  /* O administrador mudou o regime de IVA ou o «emite fatura» de um parceiro (d5). */
  | "profissional_fiscal_mudado"
  /* «Confirmei com o parceiro»: os dados de pagamento passam a chegar ao cliente (d5). */
  | "dados_de_pagamento_confirmados"
  /* O regime de IVA confirmado desceu o total de uma contratada sem pagamento (d2, 19-11-2026). */
  | "regime_acertado"
  /*
   * O administrador aprovou um parceiro (d68, 18-11-2026). O resumo diz
   * «aprovado e confirmado pela mesma pessoa» quando foi ele a fazer alguma das
   * três confirmações.
   */
  | "profissional_aprovado"
  /* O administrador mudou o email de um pedido, e com ele a conta onde aparece (d24). */
  | "pedido_email_mudado"
  /* O trabalho fechado passou para outro profissional. Ver `passarOTrabalhoAOutroProfissional`. */
  | "profissional_trocado"
  /* d137: a equipa tirou a empresa de um trabalho atribuído e ainda por fazer. Ver `tirar-a-empresa.ts`. */
  | "profissional_retirado"
  /*
   * ALGUÉM MUDOU A COMISSÃO DA CLYON.
   *
   * É a única coisa no backoffice que muda quanto a empresa cobra, e a única
   * que muda o dinheiro de todos os trabalhos futuros de uma vez. Uma
   * percentagem que aparece diferente sem nome nem data é a pior linha de um
   * livro de contas — daqui a um ano ninguém sabe quando passou de 6 para 7,
   * nem quem decidiu.
   *
   * Não afecta nada do que já existe: cada negociação leva a sua taxa gravada
   * desde que nasce.
   */
  | "taxas_alteradas"
  /* d206: a equipa excluiu uma candidatura que nunca foi conta. Só o número fica — ver `excluirCandidatura`. */
  | "candidatura_excluida";

export type LinhaDoRegisto = {
  acontecimento: Acontecimento;
  pedidoId?: number | null;
  negociacaoId?: number | null;
  levantamentoId?: number | null;
  providerId?: number | null;
  clienteEmail?: string | null;
  clienteNome?: string | null;
  providerNome?: string | null;
  /**
   * Quem carregou no botão.
   *
   * "assistente" entrou a 12-09-2026, com o assistente automático. Não é
   * cosmético: quando ele fecha um negócio de trezentos euros está a executar
   * a decisão do CLIENTE, mas quem interpretou a frase foi um modelo. No dia
   * de um desacordo, a diferença entre "o cliente disse que sim no site" e "o
   * cliente escreveu uma frase que o assistente leu como sim" é a história
   * toda — e sem esta palavra na coluna não havia forma de a contar.
   */
  autorTipo?: "cliente" | "profissional" | "clyon" | "sistema" | "assistente" | null;
  autorNome?: string | null;
  resumo?: string | null;
  detalhe?: unknown;
  estadoAntes?: string | null;
  estadoDepois?: string | null;
  valor?: number | null;
  valorCliente?: number | null;
  valorProfissional?: number | null;
  taxaClyon?: number | null;
  servicoTipo?: string | null;
  zona?: string | null;
  /**
   * Quem vê esta linha no histórico dele.
   *
   * Por omissão, ninguém além do backoffice. Uma linha só chega ao cliente ou
   * ao profissional se alguém disser explicitamente que sim — o contrário
   * levava notas internas e decisões da CLYON para dentro do painel de quem
   * não tem nada a ver com elas, e essa é a espécie de fuga que só se descobre
   * depois de acontecer.
   */
  visivelCliente?: boolean;
  visivelProfissional?: boolean;
};

/**
 * As colunas na ordem em que entram.
 *
 * Exportada, e a lista de valores logo a seguir também, por uma razão só: são
 * duas listas paralelas e a base não tem como saber que uma delas ficou uma
 * entrada mais curta. Um campo acrescentado num sítio e esquecido no outro não
 * dá erro nenhum — desloca todos os valores seguintes uma coluna para o lado,
 * e a partir daí os valores acordados vão parar à coluna da taxa. Há um teste
 * a comparar os comprimentos, e é por isso que estas duas são públicas.
 */
export const COLUNAS_DO_REGISTO = [
  "acontecimento",
  "pedidoId",
  "negociacaoId",
  "levantamentoId",
  "providerId",
  "clienteEmail",
  "clienteNome",
  "providerNome",
  "autorTipo",
  "autorNome",
  "resumo",
  "detalheJson",
  "estadoAntes",
  "estadoDepois",
  "valor",
  "valorCliente",
  "valorProfissional",
  "taxaClyon",
  "servicoTipo",
  "zona",
  "visivelCliente",
  "visivelProfissional",
] as const;

export function valoresDoRegisto(l: LinhaDoRegisto): ExecuteValues[] {
  const corta = (s: string | null | undefined, n: number) =>
    s == null ? null : String(s).slice(0, n);
  return [
    l.acontecimento,
    l.pedidoId ?? null,
    l.negociacaoId ?? null,
    l.levantamentoId ?? null,
    l.providerId ?? null,
    // O email vai normalizado porque é a chave por onde o histórico do cliente
    // é procurado. "Ana@Gmail.com " e "ana@gmail.com" são a mesma pessoa e
    // tinham de dar a mesma lista.
    l.clienteEmail ? l.clienteEmail.trim().toLowerCase().slice(0, 255) : null,
    corta(l.clienteNome, 160),
    corta(l.providerNome, 160),
    l.autorTipo ?? null,
    corta(l.autorNome, 160),
    corta(l.resumo, 500),
    l.detalhe === undefined ? null : JSON.stringify(l.detalhe),
    corta(l.estadoAntes, 30),
    corta(l.estadoDepois, 30),
    l.valor ?? null,
    l.valorCliente ?? null,
    l.valorProfissional ?? null,
    l.taxaClyon ?? null,
    corta(l.servicoTipo, 60),
    corta(l.zona, 120),
    l.visivelCliente ? 1 : 0,
    l.visivelProfissional ? 1 : 0,
  ];
}

function sqlDeInsercao(): string {
  return (
    `INSERT INTO registoPermanente (${COLUNAS_DO_REGISTO.join(", ")}) ` +
    `VALUES (${COLUNAS_DO_REGISTO.map(() => "?").join(", ")})`
  );
}

/**
 * Escreve uma linha no registo. Lança se falhar.
 *
 * Usar esta quando a linha É o trabalho — apagar um pedido, pagar um
 * levantamento. Se o registo não conseguir ser escrito, a operação não deve
 * seguir: um pedido apagado sem rasto é precisamente o que esta tabela existe
 * para impedir.
 */
export async function registar(linha: LinhaDoRegisto): Promise<void> {
  await ensureRegistoTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(sqlDeInsercao(), valoresDoRegisto(linha));
}

/**
 * Escreve uma linha e engole o erro.
 *
 * Usar esta quando a linha é o ACOMPANHAMENTO de outra coisa que já aconteceu
 * — o cliente propôs, o profissional aceitou. A proposta já está gravada na
 * negociação; falhar a escrever a nota sobre ela não pode desfazer-lhe o
 * trabalho nem devolver-lhe um erro.
 *
 * A diferença entre as duas não é de estilo. É a pergunta "se isto falhar,
 * perde-se alguma coisa que não exista em mais lado nenhum?".
 */
export async function registarSemFalhar(linha: LinhaDoRegisto): Promise<void> {
  try {
    await registar(linha);
  } catch (err) {
    console.error("[registo] não gravou:", linha.acontecimento, err);
  }
}

/**
 * Escreve dentro de uma transacção que já está aberta.
 *
 * Existe por causa do apagar. `deleteSimulatorOrder` apaga as negociações e o
 * pedido dentro de uma transacção; se o registo fosse escrito fora dela, uma
 * falha a meio deixava história de um pedido que continuou a existir, ou um
 * pedido apagado sem história. As duas coisas ou acontecem juntas ou não
 * acontecem.
 */
export async function registarNaTransaccao(
  conn: mysql.PoolConnection,
  linha: LinhaDoRegisto,
): Promise<void> {
  await conn.execute(sqlDeInsercao(), valoresDoRegisto(linha));
}

/**
 * Uma etiqueta curta e aleatória para agrupar as linhas de quem foi apagado.
 *
 * Sem isto, anonimizar transformava a história de uma pessoa num monte de
 * linhas soltas: a contabilidade continuava a bater no total, mas deixava de
 * haver forma de ver que aqueles seis movimentos foram do mesmo cliente. Com
 * a etiqueta, a sequência mantém-se legível e continua a não existir caminho
 * nenhum de volta ao nome — porque nenhum é guardado.
 */
function etiquetaAnonima(): string {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 12; i++) {
    s += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  }
  return s;
}

/**
 * Tira a pessoa do registo e deixa a contabilidade de pé.
 *
 * É o ÚNICO UPDATE que esta tabela admite. Tudo o resto é inserir e ler — uma
 * tabela de história que se pode editar não é história nenhuma.
 *
 * Depois disto, a linha continua a dizer que no dia 12 de Junho houve um
 * trabalho de recolha de móveis em Lisboa, fechado por 340 €, dos quais a
 * CLYON reteve 34. Deixa de dizer de quem.
 */
export async function anonimizarRegisto(
  alvo: { clienteEmail?: string; providerId?: number },
  motivo: "conta_cliente" | "conta_profissional" | "pedido_do_titular",
): Promise<number> {
  await ensureRegistoTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const onde: string[] = [];
  const args: ExecuteValues[] = [];
  if (alvo.clienteEmail) {
    onde.push("clienteEmail = ?");
    args.push(alvo.clienteEmail.trim().toLowerCase());
  }
  if (alvo.providerId != null) {
    onde.push("providerId = ?");
    args.push(alvo.providerId);
  }
  // Sem alvo não se anonimiza a tabela inteira. Um engano aqui não tem volta.
  if (onde.length === 0) return 0;

  const [r] = (await pool.execute(
    `UPDATE registoPermanente
        SET clienteEmail = NULL,
            clienteNome = NULL,
            providerNome = NULL,
            autorNome = NULL,
            resumo = NULL,
            detalheJson = NULL,
            anonimizadoEm = NOW(),
            anonimizadoMotivo = ?,
            sujeitoAnonimo = COALESCE(sujeitoAnonimo, ?)
      WHERE (${onde.join(" OR ")}) AND anonimizadoEm IS NULL`,
    [motivo, etiquetaAnonima(), ...args],
  )) as any[];

  return Number(r?.affectedRows ?? 0);
}

export type LinhaLidaDoRegisto = {
  id: number;
  acontecimento: string;
  ocorridoEm: Date;
  pedidoId: number | null;
  negociacaoId: number | null;
  providerId: number | null;
  clienteEmail: string | null;
  clienteNome: string | null;
  providerNome: string | null;
  autorTipo: string | null;
  autorNome: string | null;
  resumo: string | null;
  detalheJson: string | null;
  estadoAntes: string | null;
  estadoDepois: string | null;
  valor: string | null;
  valorCliente: string | null;
  valorProfissional: string | null;
  taxaClyon: string | null;
  servicoTipo: string | null;
  zona: string | null;
  anonimizadoEm: Date | null;
};

/** O histórico de um cliente, para o painel dele. */
export async function registoDoCliente(
  email: string,
  limite = 200,
): Promise<LinhaLidaDoRegisto[]> {
  await ensureRegistoTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT * FROM registoPermanente
      WHERE clienteEmail = ? AND visivelCliente = 1 AND anonimizadoEm IS NULL
      ORDER BY ocorridoEm DESC
      LIMIT ?`,
    [email.trim().toLowerCase(), String(limite)],
  )) as any[];
  return rows as LinhaLidaDoRegisto[];
}

/*
 * `registoDoProfissional` SAIU — 29-10-2026 (S19, BO36). Nunca foi chamado: o
 * profissional fica a saber do que a CLYON faz pelos avisos (`avisos-do-backoffice.ts`).
 * A marca `visivelProfissional` continua nas linhas, para quando houver ecrã.
 */
/**
 * O registo inteiro, para o backoffice.
 *
 * É o único sítio que vê tudo: as linhas invisíveis aos dois lados (notas
 * internas, quem editou o quê, quem apagou o quê) e as já anonimizadas.
 */
export async function registoParaOBackoffice(filtros: {
  pedidoId?: number;
  providerId?: number;
  clienteEmail?: string;
  acontecimento?: string;
  limite?: number;
} = {}): Promise<LinhaLidaDoRegisto[]> {
  await ensureRegistoTable();
  const pool = await getPool();
  if (!pool) return [];

  const onde: string[] = [];
  const args: ExecuteValues[] = [];
  if (filtros.pedidoId != null) {
    onde.push("pedidoId = ?");
    args.push(filtros.pedidoId);
  }
  if (filtros.providerId != null) {
    onde.push("providerId = ?");
    args.push(filtros.providerId);
  }
  if (filtros.clienteEmail) {
    onde.push("clienteEmail = ?");
    args.push(filtros.clienteEmail.trim().toLowerCase());
  }
  if (filtros.acontecimento) {
    onde.push("acontecimento = ?");
    args.push(filtros.acontecimento);
  }

  const [rows] = (await pool.execute(
    `SELECT * FROM registoPermanente
      ${onde.length ? `WHERE ${onde.join(" AND ")}` : ""}
      ORDER BY ocorridoEm DESC
      LIMIT ?`,
    [...args, String(filtros.limite ?? 300)],
  )) as any[];
  return rows as LinhaLidaDoRegisto[];
}

/**
 * AS NOITES DA PURGA — uma linha por noite, para o painel da Retenção.
 *
 * *«O painel da Retenção mostra um resumo por noite em vez de ser inundado por
 * linhas de cada pedido (e mais de 20 linhas, com paginação).»* — d32, parte G.
 *
 * O resumo da noite é a linha `pedido_expurgado` SEM pedido; as de cada pedido
 * apagado têm o número dele e ficam de fora. Por páginas, das mais recentes
 * para as mais antigas.
 */
export async function noitesDaPurga(
  pagina = 1,
  porPagina = 20,
): Promise<{ noites: LinhaLidaDoRegisto[]; total: number }> {
  await ensureRegistoTable();
  const pool = await getPool();
  if (!pool) return { noites: [], total: 0 };
  const n = Math.max(1, Math.min(100, Math.floor(porPagina)));
  const salto = (Math.max(1, Math.floor(pagina)) - 1) * n;
  const onde = "acontecimento = 'pedido_expurgado' AND pedidoId IS NULL";
  const [c] = (await pool.execute(`SELECT COUNT(*) AS n FROM registoPermanente WHERE ${onde}`)) as [
    Array<{ n: number }>,
    unknown,
  ];
  const [rows] = (await pool.execute(
    `SELECT * FROM registoPermanente WHERE ${onde} ORDER BY ocorridoEm DESC, id DESC LIMIT ${n} OFFSET ${salto}`,
  )) as any[];
  return { noites: rows as LinhaLidaDoRegisto[], total: Number(c[0]?.n ?? 0) };
}

/* ──────────────────────────────────────────────────────────────────────────
 * O INTERRUPTOR DAS REGRAS NOVAS DA RETENÇÃO — 26-10-2026 (d32).
 *
 * *«As regras novas entram em MODO ENSAIO. (…) Só passam a valer a sério
 * quando o dono as ligar (um interruptor nas Configs → Retenção, desligado
 * por omissão, com a data e quem ligou no registo permanente).»*
 *
 * DESLIGADO POR OMISSÃO, E DESLIGADO NA DÚVIDA: sem linha na tabela, sem
 * tabela, ou com a base a falhar, as regras novas NÃO valem. Um erro de
 * leitura nunca pode ser o que liga uma coisa que apaga.
 *
 * E VALEM SÓ COM A PURGA ARMADA: o interruptor diz «estas regras em vez das
 * outras»; o `PURGA_ARMADA` continua a dizer se a purga apaga de todo.
 * ────────────────────────────────────────────────────────────────────────── */

export const CHAVE_DAS_REGRAS_NOVAS = "regras_d32";

export type InterruptorDaRetencao = {
  ligado: boolean;
  mudadoEm: string | null;
  porQuem: string | null;
};

let interruptoresDaRetencaoReady = false;
async function ensureInterruptoresDaRetencao(): Promise<void> {
  if (interruptoresDaRetencaoReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS retencaoInterruptores (
      chave     VARCHAR(40) NOT NULL PRIMARY KEY,
      ligado    TINYINT(1) NOT NULL DEFAULT 0,
      mudadoEm  DATETIME NULL DEFAULT NULL,
      porQuem   VARCHAR(120) NULL DEFAULT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  interruptoresDaRetencaoReady = true;
}

export async function interruptorDasRegrasNovas(): Promise<InterruptorDaRetencao> {
  const desligado: InterruptorDaRetencao = { ligado: false, mudadoEm: null, porQuem: null };
  try {
    await ensureInterruptoresDaRetencao();
    const pool = await getPool();
    if (!pool) return desligado;
    const [rows] = (await pool.execute(
      "SELECT ligado, mudadoEm, porQuem FROM retencaoInterruptores WHERE chave = ? LIMIT 1",
      [CHAVE_DAS_REGRAS_NOVAS],
    )) as [Array<{ ligado: number; mudadoEm: Date | string | null; porQuem: string | null }>, unknown];
    const l = rows[0];
    if (!l) return desligado;
    return {
      ligado: Number(l.ligado) === 1,
      mudadoEm: l.mudadoEm ? new Date(l.mudadoEm).toISOString() : null,
      porQuem: l.porQuem ?? null,
    };
  } catch (e) {
    console.error("[retenção] não li o interruptor das regras novas — ficam desligadas:", e instanceof Error ? e.message : e);
    return desligado;
  }
}

/** As regras novas valem a sério? Só com a purga armada E o interruptor ligado. */
export async function regrasNovasValem(): Promise<boolean> {
  if (!purgaArmada()) return false;
  return (await interruptorDasRegrasNovas()).ligado;
}

/**
 * Liga ou desliga, e escreve no registo quem e quando — na MESMA transacção:
 * um interruptor mudado sem linha no registo é exactamente o que a d32 pediu
 * que não acontecesse.
 */
export async function mudarInterruptorDasRegrasNovas(
  ligar: boolean,
  porQuem: string,
): Promise<InterruptorDaRetencao> {
  await ensureInterruptoresDaRetencao();
  await ensureRegistoTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const antes = await interruptorDasRegrasNovas();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute(
      `INSERT INTO retencaoInterruptores (chave, ligado, mudadoEm, porQuem) VALUES (?, ?, NOW(), ?)
       ON DUPLICATE KEY UPDATE ligado = VALUES(ligado), mudadoEm = VALUES(mudadoEm), porQuem = VALUES(porQuem)`,
      [CHAVE_DAS_REGRAS_NOVAS, ligar ? 1 : 0, porQuem.slice(0, 120)],
    );
    await registarNaTransaccao(conn, {
      acontecimento: "retencao_regras_novas",
      autorTipo: "clyon",
      autorNome: porQuem,
      estadoAntes: antes.ligado ? "ligadas" : "em ensaio",
      estadoDepois: ligar ? "ligadas" : "em ensaio",
      resumo: ligar
        ? `Regras novas da retenção LIGADAS por ${porQuem} (d32): passam a valer a sério na próxima noite da purga.`
        : `Regras novas da retenção DESLIGADAS por ${porQuem}: voltam ao ensaio — contam e não mudam nada.`,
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
  return interruptorDasRegrasNovas();
}

// ─── Registo permanente END ──────────────────────────────────────────────────

/**
 * Apagar a conta de um profissional.
 *
 * PORQUE É QUE SÓ DEPOIS DE SUSPENDER
 *
 * Suspender é o que trava a distribuição. Apagar directamente alguém activo
 * deixava a porta aberta a um pedido novo chegar-lhe a meio do apagar — uma
 * negociação criada para uma conta que está a desaparecer, e ninguém a
 * responder do outro lado.
 *
 * Suspender primeiro torna isso impossível, e dá o passo atrás que uma acção
 * sem volta merece ter.
 *
 * O QUE IMPEDE O APAGAR
 *
 * Dinheiro por pagar, transferências por processar e trabalhos a decorrer. Um
 * profissional a quem se deve não deixa de existir por lhe apagarmos a linha
 * na tabela — a dívida fica, sem nome nem IBAN para a pagar.
 *
 * A CARTEIRA É LIDA SEM PASSAR POR `negociacoesDoProfissional`
 *
 * Essa função faz `JOIN simulatorOrders`, e é INNER: uma negociação cujo
 * pedido já foi apagado desaparece dela — e da carteira que dela se calcula.
 * Como os pedidos são expurgados aos 60 dias, um profissional com dinheiro por
 * levantar de um trabalho antigo apareceria aqui a não dever nada, e a conta
 * dele seria apagada com o saldo lá dentro.
 *
 * As negociações são lidas cruas, direitas à tabela. O cálculo é o mesmo
 * `carteiraDe` que ele vê no ecrã dele — se fosse reescrito em SQL, mais cedo
 * ou mais tarde os dois números discordavam, e o que decide apagar uma conta
 * não pode ser o que está errado.
 *
 * DOIS MODOS, CONFORME HAJA PASSADO
 *
 *   · sem história nenhuma — a linha sai mesmo da tabela. Nada lhe aponta;
 *   · com história — a linha fica, vazia de tudo o que é pessoal.
 *
 * O segundo não é meia medida. Um trabalho feito em Julho continua a existir
 * para o CLIENTE que o pagou, e as negociações apontam a esta linha por número.
 * Removê-la fazia desaparecer o trabalho do histórico de quem não pediu nada —
 * e a aritmética da carteira dele passava a somar sobre linhas órfãs.
 *
 * O registo permanente nunca se apaga: fica anonimizado, pela mesma regra que
 * já vale para as contas de cliente.
 */
export class ContaComPendencias extends Error {
  constructor(readonly motivos: string[]) {
    super(`Não é possível apagar esta conta: ${motivos.join("; ")}.`);
    this.name = "ContaComPendencias";
  }
}

export type ApagarProfissionalResultado = {
  modo: "removido" | "anonimizado";
  nome: string;
  /** Quantas negociações ficaram a apontar à linha anonimizada. */
  negociacoes: number;
  /** Linhas do registo permanente que perderam o nome. */
  registosAnonimizados: number;
  /**
   * A fotografia da viatura saiu mesmo do Blob?
   *
   * Falso quando não havia nenhuma — e também quando o Blob recusou. Nesse
   * segundo caso fica escrito nos registos: a conta já se foi, e a fotografia
   * de uma carrinha com a matrícula à vista continua a responder no endereço
   * público onde estava.
   */
  fotoDaViaturaApagada: boolean;
  /**
   * Linhas da folha do Google Sheets onde o nome dele deu lugar a
   * «Profissional removido». Zero quando não há folha configurada.
   */
  linhasDaFolha: number;
};

export async function apagarProfissional(
  providerId: number,
  quem: string,
): Promise<ApagarProfissionalResultado> {
  await ensureProvidersSchema();
  await ensureLevantamentosTable();
  await ensureRegistoTable();
  /*
   * A pushSubscriptions só nasce quando alguém activa notificações — em
   * produção nunca ninguém activou, a tabela não existia, e o DELETE dela
   * estoirava a transacção inteira: "Erro ao apagar a conta" por causa de
   * uma tabela de avisos vazia. Garante-se antes, como as outras.
   */
  await ensurePushSubscriptionsTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // `FOR UPDATE` para que nada mude entre a verificação e o apagar.
    const [pLinhas] = (await conn.execute(
      // A fotografia da viatura vem daqui porque daqui a pouco a coluna é
      // limpa: depois do UPDATE já não há por onde saber o endereço do
      // ficheiro, e ele fica no Blob, público, para sempre.
      "SELECT id, name, email, estado, provaDaGuiaUrl, fotoViaturaUrl, fotosViaturaJson FROM providers WHERE id = ? LIMIT 1 FOR UPDATE",
      [providerId],
    )) as any[];
    const p = (
      pLinhas as Array<{
        id: number;
        name: string;
        email: string | null;
        estado: string | null;
        /** A prova do registo de transportador (d5): sai do Blob com a viatura. */
        provaDaGuiaUrl?: string | null;
        fotoViaturaUrl: string | null;
        fotosViaturaJson: string | null;
      }>
    )[0];
    if (!p) {
      await conn.rollback();
      throw new ContaComPendencias(["a conta já não existe"]);
    }
    if (p.estado !== "suspenso") {
      await conn.rollback();
      throw new ContaComPendencias(["a conta tem de estar suspensa primeiro"]);
    }

    // Negociações cruas — sem passar pelos pedidos, que podem já ter sido
    // expurgados sem que isso apague o dinheiro que geraram.
    const [nLinhas] = (await conn.execute(
      `SELECT id, estado, valorAcordado, taxaCliente, taxaProfissional, contratadaEm, atribuidaEm, provaJson,
              execucaoEnviadaEm, confirmadoEm, pagoEm, createdAt
         FROM negociacoes WHERE providerId = ?`,
      [providerId],
    )) as any[];
    const negociacoes = nLinhas as Array<{
      id: number;
      estado: string;
      valorAcordado: string | number | null;
      taxaCliente: string | null;
      taxaProfissional: string | null;
      execucaoEnviadaEm: Date | null;
      /** Sem fotografias, o prazo não corre (26-10-2026) — ver `prazoCorre`. */
      provaJson: string | null;
      confirmadoEm: Date | null;
      pagoEm: Date | null;
      /** O marco do corte de 01-10-2026 — ver `verificaOPagamento`. */
      createdAt: Date | null;
    }>;

    const [lLinhas] = (await conn.execute(
      "SELECT id, valor, estado FROM levantamentos WHERE providerId = ?",
      [providerId],
    )) as any[];
    const levantamentos = (
      lLinhas as Array<{ id: number; valor: string | number; estado: string }>
    ).map((l) => ({
      id: l.id,
      valor: Number(l.valor),
      estado: l.estado as "pedido" | "pago" | "recusado",
    }));

    const motivos: string[] = [];

    const aDecorrer = negociacoes.filter((n) => n.estado === "acordada" && n.confirmadoEm == null);
    if (aDecorrer.length > 0) {
      motivos.push(
        aDecorrer.length === 1
          ? "há um trabalho contratado por confirmar"
          : `há ${aDecorrer.length} trabalhos contratados por confirmar`,
      );
    }

    const { trabalhosDaCarteira } = await import("@/lib/carteira-do-profissional");
    const carteira = carteiraDe(
      // A MESMA conversão do painel dele — incluindo saber se o cliente já
      // pagou. Isto decide se uma conta pode ser apagada, e apagá-la com
      // dinheiro dele à espera seria irreversível.
      (await trabalhosDaCarteira(negociacoes as never)) as never,
      levantamentos,
      new Date(),
    );

    const euros = (n: number) => n.toFixed(2).replace(".", ",");
    if (carteira.cativo > 0) motivos.push(`tem ${euros(carteira.cativo)} € cativos`);
    /*
     * Trabalho feito e por cobrar também trava. É o caso mais fácil de
     * esquecer — o dinheiro não está cá, e por isso não aparece em nenhum dos
     * outros números — e é o pior de apagar: fica um trabalho feito, um
     * cliente por cobrar, e ninguém a quem pagar quando ele pagar.
     */
    if (carteira.porCobrar > 0) {
      motivos.push(`tem ${euros(carteira.porCobrar)} € de trabalho feito por cobrar`);
    }
    if (carteira.disponivel > 0) motivos.push(`tem ${euros(carteira.disponivel)} € por levantar`);
    if (carteira.aCaminho > 0)
      motivos.push(`tem ${euros(carteira.aCaminho)} € em transferência por processar`);

    if (motivos.length > 0) {
      await conn.rollback();
      throw new ContaComPendencias(motivos);
    }

    // Há passado? Então a linha fica — as negociações apontam-lhe por número, e
    // o cliente que o contratou continua a ter direito ao histórico dele.
    // Os números, e não só a contagem: são eles que permitem ir tirar o nome
    // dele da folha do Google Sheets, mais abaixo.
    const [oLinhas] = (await conn.execute(
      "SELECT id FROM simulatorOrders WHERE providerId = ?",
      [providerId],
    )) as any[];
    const pedidosDele = (oLinhas as Array<{ id: number }>).map((l) => Number(l.id));
    const temPassado =
      negociacoes.length > 0 || levantamentos.length > 0 || pedidosDele.length > 0;

    await registarNaTransaccao(conn, {
      acontecimento: "conta_apagada",
      providerId,
      providerNome: p.name,
      autorTipo: "clyon",
      autorNome: quem,
      estadoAntes: "suspenso",
      estadoDepois: temPassado ? "anonimizada" : "removida",
      resumo: `Conta de profissional apagada por ${quem}`,
    });

    if (temPassado) {
      /*
       * Tudo o que identifica a pessoa sai. O que fica é um número e uma
       * etiqueta, para as negociações antigas terem a que se agarrar.
       *
       * `slug` também é limpo — é único na tabela, e um slug com o nome dele lá
       * dentro sobreviveria a tudo o resto.
       *
       * ⚠️ ESTA LISTA TEM DE CRESCER COM A TABELA. O `mbway` foi acrescentado
       * a `providers` meses depois desta função, e não entrou aqui: uma conta
       * apagada ficava com o número de telemóvel que recebe dinheiro, intacto,
       * para sempre. As três colunas da morada fiscal tinham o mesmo problema —
       * só a rua saía, o código postal e a localidade ficavam.
       *
       * A 14-09-2026 aconteceu outra vez, e com duas de cada vez: a
       * `fotoViaturaUrl` (a viatura dele, com a matrícula à vista) e o
       * `senhaTokenHash` — o token de definição de palavra-passe. Esse é o
       * que assusta: uma conta apagada ficava com uma credencial viva lá
       * dentro. Hoje a rota de definir senha recusa o estado «apagado», e é
       * por isso que nunca foi explorável; mas a guarda estava toda do lado de
       * lá, e a credencial não tinha razão nenhuma para continuar aqui.
       *
       * Há um teste que compara esta lista com as colunas REAIS da tabela e
       * chumba quando aparece uma que não está decidida de um lado ou do outro.
       * Antes comparava a lista consigo própria, que é como as três passaram.
       */
      await conn.execute(
        `UPDATE providers
            SET name = 'Profissional removido',
                slug = CONCAT('removido-', id),
                email = NULL, phone = NULL, nif = NULL, city = NULL,
                passwordHash = NULL, senhaTokenHash = NULL, senhaTokenExpiraEm = NULL,
                iban = NULL, ibanTitular = NULL, mbway = NULL, responsavel = NULL,
                moradaFiscal = NULL, codigoPostalFiscal = NULL, localidadeFiscal = NULL,
                numeroTransportador = NULL,
                provaDaGuiaUrl = NULL, provaDaGuiaNome = NULL,
                fotoViaturaUrl = NULL, fotosViaturaJson = NULL,
                categorias = NULL, zonas = NULL,
                baseLat = NULL, baseLng = NULL,
                gmailDoTeste = NULL,
                googlePlaceId = NULL, googlePlaceIdProposto = NULL,
                isActive = 0, estado = 'apagado'
          WHERE id = ?`,
        [providerId],
      );
    } else {
      await conn.execute("DELETE FROM providers WHERE id = ?", [providerId]);
    }

    // Estas saem nos dois casos: cobertura, convites e avisos não são história
    // de ninguém, e um convite por usar seria uma porta de entrada deixada
    // aberta para uma conta que já não existe.
    await conn.execute("DELETE FROM provider_coverage WHERE providerId = ?", [providerId]);
    /*
     * E OS AVISOS POR ENVIAR, que guardam o TELEFONE dele e um token de
     * acesso. Uma conta apagada com uma linha destas por sair deixava o
     * número numa tabela e, pior, punha o assistente a escrever a alguém
     * que já cá não está. A tabela pode não existir ainda — nasce à
     * primeira distribuição depois de 20-09-2026 — e por isso vai dentro
     * de um `try`: não é ela que pode fazer cair o apagar de uma conta.
     */
    try {
      await conn.execute("DELETE FROM avisosAoProfissional WHERE providerId = ?", [providerId]);
    } catch {
      /* sem tabela não há nada para apagar */
    }
    // E a agenda dele (d35): os dias em que não podia trabalhar não são história de ninguém.
    try {
      await conn.execute("DELETE FROM indisponibilidades WHERE providerId = ?", [providerId]);
    } catch {
      /* sem tabela não há nada para apagar */
    }
    await conn.execute("DELETE FROM convitesProfissionais WHERE providerId = ?", [providerId]);
    if (p.email) {
      await conn.execute("DELETE FROM convitesProfissionais WHERE email = ?", [p.email]);
      await conn.execute("DELETE FROM pushSubscriptions WHERE userEmail = ?", [p.email]);
    }

    await conn.commit();

    const registosAnonimizados = await anonimizarRegisto({ providerId }, "conta_profissional");

    /*
     * A FOTOGRAFIA DA VIATURA, DEPOIS DA TRANSACÇÃO.
     *
     * A mesma ordem das fotografias dos pedidos e do evento na agenda: a base
     * fecha primeiro, e só depois se vai buscar o que vive fora dela. Uma
     * chamada ao Blob a meio da transacção prende a linha de `providers`
     * enquanto se espera pela internet.
     *
     * Vale nos DOIS casos — anonimizada ou apagada a sério. Até 14-09-2026 não
     * valia em nenhum: a coluna nem sequer era limpa, e a fotografia de uma
     * carrinha, com a matrícula à vista, ficava num endereço público para
     * sempre. "Se o pro foi removido, ele deveria ter sido 100% apagado."
     */
    /*
     * TODAS, e não só a primeira — 19-09-2026, quando as viaturas passaram a
     * ser várias. Limpar a coluna antiga e deixar as outras cinco no Blob era
     * fazer metade do trabalho e ficar com a consciência tranquila.
     */
    const fotosDeleteViatura = lerFotos(p.fotosViaturaJson, p.fotoViaturaUrl);
    // A prova do registo de transportador (d5, 12-11-2026) tem o nome e o NIF dele: sai também.
    if (p.provaDaGuiaUrl) {
      const saiu = await apagarFotosDoBlob([p.provaDaGuiaUrl]).catch(() => 0);
      if (saiu < 1) console.error(`[apagarProfissional] a prova da guia de #${providerId} ficou no Blob`);
    }
    let fotoDaViaturaApagada = false;
    if (fotosDeleteViatura.length > 0) {
      const sairam = await apagarFotosDoBlob(fotosDeleteViatura);
      fotoDaViaturaApagada = sairam >= fotosDeleteViatura.length;
      if (!fotoDaViaturaApagada) {
        console.error(
          `[apagarProfissional] ${fotosDeleteViatura.length - sairam} fotografia(s) da viatura de #${providerId} ficaram no Blob:`,
          fotosDeleteViatura,
        );
      }
    }

    /*
     * E O NOME DELE NA FOLHA DO GOOGLE SHEETS.
     *
     * Cada pedido concluído escreve na folha uma linha com o nome de quem o
     * fez. Nada voltava lá — nem a purga, nem isto: a base ficava anonimizada
     * e o nome continuava numa folha partilhada, ao lado de trabalhos, valores
     * e localidades. Verificado a 15-09-2026.
     *
     * Import dinâmico porque `google-sheets.ts` importa deste ficheiro; e
     * depois do commit, como tudo o que vive fora da base.
     */
    let linhasDaFolha = 0;
    if (pedidosDele.length > 0) {
      const { limparNomeDoProfissionalNaFolha } = await import("./google-sheets");
      linhasDaFolha = await limparNomeDoProfissionalNaFolha(pedidosDele).catch(() => 0);
    }

    return {
      modo: temPassado ? "anonimizado" : "removido",
      nome: p.name,
      negociacoes: negociacoes.length,
      registosAnonimizados,
      fotoDaViaturaApagada,
      linhasDaFolha,
    };
  } catch (e) {
    try {
      await conn.rollback();
    } catch {
      /* já houve rollback ou commit */
    }
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * Apagar a conta de um cliente.
 *
 * O QUE ESTAVA AQUI ANTES, E PORQUE É QUE NÃO CHEGAVA
 *
 * O ecrã dizia "Os pedidos existentes ficam anonimizados". Não ficavam. O
 * apagar limpava a linha em `users` e mais nada — o nome, o telefone, o email,
 * a morada completa e as fotografias da casa continuavam em `simulatorOrders`,
 * exactamente onde estavam. A promessa era do ecrã; o código não a cumpria.
 *
 * Não havia guarda nenhum: um cliente com um trabalho contratado por confirmar
 * podia apagar-se a meio, e o profissional ficava a trabalhar para ninguém,
 * com o dinheiro preso entre os dois.
 *
 * E o email ficava na linha. `getOrCreateUser` procura `WHERE email = ? AND
 * deletedAt IS NULL`: quem apagasse a conta e voltasse a entrar com o Google
 * apanhava um erro, porque a linha existia para o INSERT e não existia para o
 * SELECT. Baralhar o email resolve as duas coisas de uma vez.
 *
 * O QUE FICA, E PORQUÊ
 *
 * O tipo de serviço, a cidade, o valor e a data ficam. Não identificam
 * ninguém, e são o registo de trabalho do PROFISSIONAL que o executou — o
 * direito ao apagamento de um não apaga a vida profissional do outro.
 *
 * Sai tudo o resto: nome, telefone, email, morada exacta, a descrição escrita
 * à mão (que pode dizer qualquer coisa), as conversas, o histórico e as
 * fotografias. E o token de acesso, para o link do pedido deixar de abrir.
 *
 * As fotografias não se apagam aqui: os URLs saem para quem chamou, que as
 * remove do Blob depois da transacção fechar. Uma chamada de rede a meio de
 * uma transacção prende a linha na base de dados enquanto se espera pela
 * internet.
 */
export type ApagarContaDeClienteResultado = {
  pedidos: number;
  registosAnonimizados: number;
  /** Linhas da cópia dos pedidos apagados que perderam o nome e o email dele. */
  arquivosAnonimizados: number;
  /** URLs das fotografias, para quem chamou as remover do Blob. */
  fotos: string[];
  /**
   * Os eventos na agenda do Google, para quem chamou os remover — pela mesma
   * razão e da mesma maneira que as fotografias.
   *
   * ESTE ERA O BURACO MAIOR DOS TRÊS, e é o caminho do RGPD: a pessoa escreve
   * ELIMINAR em /conta e espera que os dados dela se vão. A linha do pedido
   * era anonimizada, as fotografias saíam do Blob — e o evento, com o nome, o
   * telefone, a morada, o andar e a descrição que ela própria escreveu, ficava
   * na agenda partilhada. Nem a purga lá chegava: um pedido que foi agendado
   * tem quase sempre negociação com valor, e a guarda do dinheiro protege-o
   * para sempre. Ficaria lá indefinidamente.
   */
  eventos: Array<{ eventId: string; calendarId: string | null }>;
};

export async function apagarContaDeCliente(
  email: string,
  quem: string,
): Promise<ApagarContaDeClienteResultado> {
  await ensureUsersSchema();
  await ensureRegistoTable();
  // O mesmo remedio do apagarProfissional: sem isto, o DELETE da
  // pushSubscriptions estoirava numa base onde ninguem activou avisos.
  await ensurePushSubscriptionsTable();
  // O traçado do percurso sai com a morada (11-11-2026): a coluna tem de existir.
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const alvo = email.trim().toLowerCase();
  if (!alvo) throw new ContaComPendencias(["falta o email da conta"]);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [oLinhas] = (await conn.execute(
      // O evento vem daqui pela mesma razão das fotografias: o UPDATE que se
      // segue anonimiza a linha, e é a última oportunidade de saber o que
      // havia. O `calendarEventId` em si não é apagado — enquanto o evento não
      // sair da agenda, é ele o ponteiro que lá chega.
      `SELECT id, filesJson, calendarEventId, calendarTargetId
         FROM simulatorOrders WHERE LOWER(contactEmail) = ? FOR UPDATE`,
      [alvo],
    )) as any[];
    const pedidos = oLinhas as Array<{
      id: number;
      filesJson: string | null;
      calendarEventId: string | null;
      calendarTargetId: string | null;
    }>;

    /*
     * Trabalhos por fechar.
     *
     * `acordada` sem `confirmadoEm` quer dizer que alguém está a trabalhar e
     * que há dinheiro cativo. Apagar o cliente aqui deixava o profissional sem
     * a quem entregar e sem a quem cobrar.
     */
    if (pedidos.length > 0) {
      const ids = pedidos.map((p) => p.id);
      const [nLinhas] = (await conn.execute(
        `SELECT COUNT(*) AS n FROM negociacoes
          WHERE pedidoId IN (${ids.map(() => "?").join(",")})
            AND estado = 'acordada' AND confirmadoEm IS NULL`,
        ids,
      )) as any[];
      const aDecorrer = Number((nLinhas as Array<{ n: number }>)[0]?.n ?? 0);
      if (aDecorrer > 0) {
        await conn.rollback();
        throw new ContaComPendencias([
          aDecorrer === 1
            ? "tem um trabalho contratado por confirmar"
            : `tem ${aDecorrer} trabalhos contratados por confirmar`,
        ]);
      }
    }

    // As fotografias, antes de a coluna ser limpa.
    const fotos: string[] = [];
    for (const p of pedidos) {
      if (!p.filesJson) continue;
      try {
        const lista = JSON.parse(p.filesJson);
        if (Array.isArray(lista)) {
          for (const f of lista) {
            if (f && typeof f.url === "string") fotos.push(f.url);
          }
        }
      } catch {
        /* JSON estragado — não há URLs a salvar dele */
      }
    }

    // E os eventos, recolhidos aqui e apagados por quem chamou.
    const eventos: Array<{ eventId: string; calendarId: string | null }> = [];
    for (const p of pedidos) {
      const ev = (p.calendarEventId ?? "").trim();
      // `clyon-order-...` é marcador nosso de antes de haver agenda; do lado
      // da Google não existe evento nenhum com esse id.
      if (!ev || ev.startsWith("clyon-order-")) continue;
      eventos.push({ eventId: ev, calendarId: p.calendarTargetId ?? null });
    }

    if (pedidos.length > 0) {
      await conn.execute(
        `UPDATE simulatorOrders
            SET contactName = NULL, contactPhone = NULL, contactEmail = NULL,
                nifFactura = NULL,
                segundoContactoNome = NULL, segundoContactoTelefone = NULL,
                address = NULL, floor = NULL,
                description = NULL, fontesDaDescricao = NULL, descricaoOriginal = NULL, descricaoComContactos = NULL, filesJson = NULL,
                rawOrderJson = NULL, percursoJson = NULL, chatJson = NULL, historyJson = NULL,
                acessoTokenHash = NULL, acessoTokenExpiraEm = NULL
          WHERE LOWER(contactEmail) = ?`,
        [alvo],
      );
    }

    await registarNaTransaccao(conn, {
      acontecimento: "conta_apagada",
      clienteEmail: alvo,
      autorTipo: "cliente",
      autorNome: quem,
      estadoDepois: "anonimizada",
      resumo: `Conta de cliente apagada a pedido do titular (${pedidos.length} pedido(s))`,
    });

    /*
     * AS SESSÕES DA APP DE CLIENTE MORREM AQUI (d8, 27-10-2026): o corte em
     * agora, antes de o email ser baralhado. Numa base sem a coluna não pára o
     * apagar — a conta apagada já não é encontrada pelo email, e uma conta
     * nova com o mesmo email não aceita tokens de antes de nascer
     * (`sessaoActivaDoCliente`).
     */
    try {
      await conn.execute("UPDATE users SET sessoesClienteDesde = ? WHERE email = ?", [inicioDoSegundo(new Date()), alvo]);
    } catch (err) {
      if ((err as { code?: string })?.code !== "ER_BAD_FIELD_ERROR") throw err;
    }

    /*
     * O email é baralhado, e não só apagado.
     *
     * É a chave única da tabela. Deixá-lo lá com `deletedAt` preenchido fazia
     * com que voltar a entrar com o Google desse erro — o INSERT via a linha,
     * o SELECT seguinte não. Assim a pessoa pode voltar, e volta como conta
     * nova, que é o que apagar a conta quer dizer.
     */
    // A conta (o id), para as conversas — que se ligam pelo id, não pelo email.
    const [cLinhas] = (await conn.execute("SELECT id FROM users WHERE email = ?", [alvo])) as any[];
    const contaIds = (cLinhas as Array<{ id: number }>).map((u) => Number(u.id));

    await conn.execute(
      `UPDATE users
          SET name = 'Utilizador eliminado',
              email = CONCAT('apagado-', id, '@removido.invalid'),
              phone = NULL, addressLine = NULL, addressNumber = NULL,
              postalCode = NULL, addressCity = NULL, nif = NULL,
              billingName = NULL, billingNif = NULL, billingAddress = NULL,
              billingPostalCode = NULL, billingCity = NULL,
              avatarUrl = NULL, openId = NULL,
              deletedAt = NOW(), updatedAt = NOW()
        WHERE email = ?`,
      [alvo],
    );

    await conn.execute("DELETE FROM pushSubscriptions WHERE userEmail = ?", [alvo]);

    /*
     * A PALAVRA-PASSE E OS LINKS DA CONTA — 01-11-2026. A palavra-passe está
     * presa ao id (que fica, com o email baralhado) e sai aqui; os links de
     * confirmar/repor ainda por usar morrem com ela. As tabelas nascem no
     * primeiro registo; sem elas, não há nada para apagar.
     */
    for (const [sql, valores] of [
      [`DELETE FROM clientePalavrasPasse WHERE userId IN (${contaIds.map(() => "?").join(", ") || "NULL"})`, contaIds],
      ["DELETE FROM clienteLinksDaConta WHERE email = ?", [alvo]],
    ] as Array<[string, unknown[]]>) {
      try {
        await conn.execute(sql, valores as any[]);
      } catch (err) {
        if ((err as { code?: string })?.code !== "ER_NO_SUCH_TABLE") throw err;
      }
    }

    /*
     * O PROGRAMA DE ACESSO ANTECIPADO DA APP — 11-11-2026. A inscrição (o
     * email que foi, ou ia, para a lista de testadores da Play) sai na mesma
     * transacção: pelo email da conta e pelo id. Sem a tabela, nada a apagar.
     */
    {
      const { apagarInscricaoNaTransaccao } = await import("./programa-da-app-na-base");
      await apagarInscricaoNaTransaccao(conn, alvo, contaIds);
    }

    /*
     * AS AVALIAÇÕES QUE OS PARCEIROS LHE DERAM — 01-11-2026 (decisão do dono).
     * Guardam-se enquanto a conta existir, sem prazo na purga, e saem aqui,
     * na mesma transacção. Ligadas ao email, com um comentário sobre ele:
     * ficar com elas depois de apagar a conta era o que a Privacidade (§6)
     * promete que não acontece. A tabela nasce à primeira avaliação; sem
     * ela, não há nada para apagar.
     */
    try {
      await conn.execute("DELETE FROM avaliacoesAoCliente WHERE clienteEmail = ?", [alvo]);
    } catch (err) {
      if ((err as { code?: string })?.code !== "ER_NO_SUCH_TABLE") throw err;
    }

    await conn.commit();

    const registosAnonimizados = await anonimizarRegisto({ clienteEmail: alvo }, "conta_cliente");

    /*
     * E A CÓPIA DOS PEDIDOS JÁ APAGADOS — 01-10-2026.
     *
     * *«Anonimizar ao fim de 12 meses», e também quando o cliente apaga a
     * conta* — decisão do dono. A cópia em `arquivoDePedidos` guardava o nome
     * e o email dele, e sobrevivia a isto. Segue o padrão do registo: depois
     * do commit, pelo mesmo email normalizado.
     */
    const arquivosAnonimizados = await anonimizarArquivoDoCliente(alvo);

    /*
     * AS CONVERSAS (Segurança M2, 30-10-2026): a «Suporte CLYON» sai já e as
     * de pedido ficam anónimas. Depois do commit, como o registo; uma falha
     * aqui não desfaz o apagar, mas fica no registo de erros.
     */
    try {
      const { apagarConversasDaConta } = await import("./conversas-na-base");
      for (const id of contaIds) await apagarConversasDaConta(id);
    } catch (err) {
      console.error("[apagarContaDeCliente] conversas", err instanceof Error ? err.message : err);
    }

    return { pedidos: pedidos.length, registosAnonimizados, arquivosAnonimizados, fotos, eventos };
  } catch (e) {
    try {
      await conn.rollback();
    } catch {
      /* já houve rollback ou commit */
    }
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * AS FOTOGRAFIAS QUE OUTRO PEDIDO AINDA USA NÃO SE APAGAM — 16-10-2026.
 *
 * «Duplicar», no editor do pedido, faz um pedido novo com as fotografias do
 * original — os mesmos ficheiros, pelos mesmos endereços. Apagar o original,
 * à mão ou pela purga dos 60 dias depois de cancelado, apagava-as também à
 * cópia, que pode estar a meio. Corre DEPOIS de a linha sair: só contam os
 * pedidos que ficam. Na dúvida, fica — um ficheiro a mais no Blob é melhor
 * do que um trabalho sem fotografias.
 */
export async function semAsQueOutroPedidoUsa(urls: string[]): Promise<string[]> {
  if (urls.length === 0) return [];
  const pool = await getPool();
  if (!pool) return [];
  const livres: string[] = [];
  for (const url of [...new Set(urls)]) {
    // O endereço é texto dentro do JSON: o % e o _ do LIKE escapam-se.
    const padrao = `%${url.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    try {
      const [r] = (await pool.execute(
        "SELECT id FROM simulatorOrders WHERE filesJson LIKE ? OR rawOrderJson LIKE ? LIMIT 1",
        [padrao, padrao],
      )) as [Array<{ id: number }>, unknown];
      if (r.length === 0) livres.push(url);
    } catch (e) {
      console.error("[semAsQueOutroPedidoUsa] não deu para ver se está em uso — fica:", url, e);
    }
  }
  return livres;
}

/**
 * Apagar fotografias do Blob, uma a uma e sem estoirar.
 *
 * Uma que falhe não pode levar as outras atrás: o que falta apagar continua a
 * ser dados pessoais de alguém que pediu para os ver apagados, e desistir ao
 * primeiro erro deixava o resto lá.
 *
 * Devolve quantas saíram, para quem chamou poder registar a diferença.
 */
export async function apagarFotosDoBlob(urls: string[]): Promise<number> {
  if (urls.length === 0) return 0;
  let apagadas = 0;
  const { del } = await import("@vercel/blob");
  for (const url of urls) {
    try {
      await del(url);
      apagadas += 1;
    } catch (e) {
      console.error("[apagarFotosDoBlob] falhou", url, e);
    }
  }
  return apagadas;
}

/**
 * A PURGA DOS 60 DIAS — o que o código prometia e ninguém tinha construído.
 *
 * Havia o acontecimento `pedido_expurgado` no registo, a opção
 * `mesmoComTrabalhoEmCurso` "para a purga automática", e comentários a dizer
 * "os pedidos são expurgados aos 60 dias" como se fosse verdade. Não havia
 * cron, e nada emitia o acontecimento. Verificado a 10-09-2026: as fotografias
 * nem sequer saíam do Blob quando se apagava um pedido à mão.
 *
 * "Temos de ter o histórico completo do pedido para caso de processos
 * judiciais, mas temos que eliminar as imagens e os pedidos da base de dados."
 *
 * O QUE CONTA COMO TERMINADO
 *
 * Um pedido concluído, cancelado ou arquivado há mais de N dias. A data é o
 * `updatedAt`: não há coluna com o momento em que terminou, e qualquer edição
 * posterior empurra a data para a frente. É a direcção certa de errar —
 * atrasa a purga, nunca a adianta.
 *
 * O QUE NUNCA SE PURGA
 *
 * Um pedido com uma negociação `acordada` sem `pagoEm`. Cobre as duas coisas
 * que a carteira precisa de encontrar: o trabalho por confirmar, e o dinheiro
 * confirmado e ainda por pagar ao profissional. `deleteSimulatorOrder` apaga
 * as negociações com o pedido, e a carteira lê-as cruas precisamente para
 * sobreviver à purga — se as apagássemos com dinheiro lá dentro, a dívida
 * desaparecia com elas. Por isso a guarda está no SELECT, e
 * `mesmoComTrabalhoEmCurso` NÃO se passa: o guarda de dentro fica armado por
 * cima deste.
 *
 * UM DE CADA VEZ, E NÃO UM DELETE EM MASSA
 *
 * Cada pedido passa por `deleteSimulatorOrder`: o retrato no registo, as
 * negociações, a linha e as fotografias do Blob — na mesma transacção que o
 * botão do backoffice usa. É essa a parte que serve os processos judiciais. Um
 * DELETE em bloco apagava tudo sem deixar retrato nenhum.
 *
 * Há um tecto por passagem. O cron é diário: um atraso acumulado limpa-se em
 * dias, sem uma rajada contra o Blob. O que ficou por fazer é devolvido, para
 * ninguém ler "0" onde devia ler "ainda faltam 300".
 */
export const PEDIDOS_POR_PASSAGEM_DA_PURGA = 100;

export type ResultadoDaPurga = {
  elegiveis: number;
  expurgados: number;
  falhados: Array<{ pedidoId: number; erro: string }>;
  fotosApagadas: number;
  /** Eventos tirados da agenda do Google — o nome, o telefone e a morada iam neles. */
  eventosApagados: number;
  /**
   * Eventos que a Google não deixou apagar. O id de cada um fica no registo do
   * pedido (`calendarEventId` no detalhe), que é por onde se lá chega à mão.
   */
  eventosQueFicaram: number;
  /**
   * Destes, quantos foram 404.
   *
   * A Google responde 404 tanto a «este evento já não existe» como a «esta
   * agenda não está partilhada contigo». Um ou dois são normais; cem seguidos
   * são a agenda a ter deixado de estar partilhada — e sem este número
   * separado isso lia-se no registo como cem apagados com sucesso.
   */
  eventosNaoEncontrados: number;
  /** Elegíveis que não couberam nesta passagem. */
  restantes: number;
  /**
   * Correu a sério? Em modo seco nada foi apagado: `expurgados` e
   * `fotosApagadas` passam a ser o que TERIA sido apagado.
   */
  aSerio: boolean;
  /** Em modo seco, os pedidos que estavam na mira. */
  naMira: number[];
};

/**
 * Quantas fotografias estes pedidos têm, sem lhes tocar.
 *
 * Só o modo seco usa isto. É a mesma leitura que `deleteSimulatorOrder` faz
 * antes de apagar — e está escrita aqui outra vez de propósito, em vez de se
 * extrair a de lá: aquela é a função que apaga a sério, e mexer-lhe para
 * ganhar uma contagem que não apaga nada seria pôr em risco o caminho crítico
 * pelo lado errado. Uma contagem que erre por baixo num relatório é um
 * incómodo; um apagar que erre é irreversível.
 */
async function contarFotografiasDe(ids: number[]): Promise<number> {
  if (ids.length === 0) return 0;
  const pool = await getPool();
  if (!pool) return 0;
  const marcas = ids.map(() => "?").join(",");
  const [oLinhas] = (await pool.execute(
    `SELECT filesJson FROM simulatorOrders WHERE id IN (${marcas})`,
    ids,
  )) as any[];
  const [nLinhas] = (await pool.execute(
    `SELECT provaJson FROM negociacoes WHERE pedidoId IN (${marcas}) AND provaJson IS NOT NULL`,
    ids,
  )) as any[];

  let n = 0;
  for (const o of oLinhas as Array<{ filesJson: string | null }>) {
    try {
      const lista = o.filesJson ? JSON.parse(o.filesJson) : [];
      if (Array.isArray(lista)) for (const f of lista) if (f && typeof f.url === "string") n += 1;
    } catch {
      /* um JSON estragado conta zero, e não estoira o relatório */
    }
  }
  for (const g of nLinhas as Array<{ provaJson: string | null }>) {
    try {
      const prova = g.provaJson ? JSON.parse(g.provaJson) : null;
      if (Array.isArray(prova?.fotos)) for (const u of prova.fotos) if (typeof u === "string") n += 1;
    } catch {
      /* idem */
    }
  }
  return n;
}

/**
 * Quantos destes pedidos têm evento na agenda do Google, sem lhes tocar.
 *
 * Também só o modo seco. É o número que se quer ver antes de armar: diz
 * quantos eventos com nome, telefone e morada vão sair da agenda na primeira
 * passagem a sério. `clyon-order-...` não conta — é um marcador nosso de antes
 * de haver agenda, e não existe evento nenhum do lado da Google.
 */
async function contarEventosDe(ids: number[]): Promise<number> {
  if (ids.length === 0) return 0;
  const pool = await getPool();
  if (!pool) return 0;
  const marcas = ids.map(() => "?").join(",");
  const [linhas] = (await pool.execute(
    `SELECT COUNT(*) AS n FROM simulatorOrders
      WHERE id IN (${marcas})
        AND calendarEventId IS NOT NULL
        AND calendarEventId <> ''
        AND calendarEventId NOT LIKE 'clyon-order-%'`,
    ids,
  )) as any[];
  return Number((linhas as Array<{ n: number }>)[0]?.n ?? 0);
}

/* ──────────────────────────────────────────────────────────────────────────
 * OS EVENTOS QUE FICARAM POR APAGAR — a lista de coisas por arrumar.
 *
 * Quando a Google recusa apagar um evento, o pedido já se foi e o `eventId`
 * é a única forma de lá voltar. Estava escrito no detalhe do registo
 * permanente — e isso tinha um buraco que a revisão apanhou: `anonimizarRegisto`
 * põe `detalheJson = NULL` em todas as linhas do titular. Ou seja, o ponteiro
 * desaparecia exactamente no dia em que a pessoa pedia o apagamento, que é
 * quando ele fazia falta.
 *
 * Esta tabela não é história, é uma lista de tarefas: só ids de eventos e de
 * agendas, nada que identifique ninguém, e cada linha sai dela assim que o
 * evento sair da agenda. Por isso pode — e deve — sobreviver à anonimização.
 *
 * O cron da purga tenta-as todas as noites. Uma avaria da Google que dure dois
 * dias arruma-se sozinha ao terceiro.
 * ────────────────────────────────────────────────────────────────────────── */

/** Ao fim de tantas noites a responder 404, a linha sai da lista. */
const TENTATIVAS_ATE_DESISTIR = 20;

let eventosPorApagarReady = false;
async function ensureEventosPorApagarTable() {
  if (eventosPorApagarReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS eventosPorApagar (
      id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      eventId    VARCHAR(255) NOT NULL,
      calendarId VARCHAR(255) NULL,
      pedidoId   INT NULL,
      tentativas INT NOT NULL DEFAULT 1,
      ultimoErro VARCHAR(300) NULL,
      criadoEm   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      tentadoEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_evento (eventId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  eventosPorApagarReady = true;
}

/**
 * Põe um evento na lista, ou conta mais uma tentativa se já lá estava.
 *
 * Nunca atira: quem chama está a acabar de apagar um pedido ou uma conta, e
 * não pode ver essa operação falhar por causa da lista de arrumação.
 */
export async function guardarEventoPorApagar(
  eventId: string,
  calendarId: string | null,
  pedidoId: number | null,
  erro: string | null,
): Promise<void> {
  try {
    await ensureEventosPorApagarTable();
    const pool = await getPool();
    if (!pool) return;
    await pool.execute(
      `INSERT INTO eventosPorApagar (eventId, calendarId, pedidoId, ultimoErro)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         tentativas = tentativas + 1,
         ultimoErro = VALUES(ultimoErro),
         calendarId = COALESCE(VALUES(calendarId), calendarId)`,
      [eventId, calendarId, pedidoId, erro ? erro.slice(0, 300) : null],
    );
  } catch (e) {
    console.error("[guardarEventoPorApagar] não gravou", eventId, e);
  }
}

export type ResultadoDosEventosPorApagar = {
  tentados: number;
  apagados: number;
  ficaram: number;
  /** Desistiu-se ao fim de muitas noites a 404 — provavelmente já lá não está. */
  desistidos: number;
};

/**
 * Tenta outra vez os eventos que ficaram. Corre no cron da purga.
 *
 * Sai da lista quando o evento sai da agenda, e também quando a Google diz 410
 * («foi apagado») — nos dois casos o trabalho está feito. Um 404 mantém-se na
 * lista, porque pode ser a agenda a ter deixado de estar partilhada e isso
 * arranja-se; ao fim de `TENTATIVAS_ATE_DESISTIR` noites desiste-se, com o id
 * escrito nos registos.
 */
export async function tentarOsEventosPorApagar(
  limite = 50,
): Promise<ResultadoDosEventosPorApagar> {
  await ensureEventosPorApagarTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const n = Math.max(1, Math.min(500, Math.floor(limite)));
  const [linhas] = (await pool.execute(
    `SELECT id, eventId, calendarId, pedidoId, tentativas
       FROM eventosPorApagar ORDER BY tentadoEm ASC LIMIT ${n}`,
  )) as any[];
  const lista = linhas as Array<{
    id: number;
    eventId: string;
    calendarId: string | null;
    pedidoId: number | null;
    tentativas: number;
  }>;
  if (lista.length === 0) return { tentados: 0, apagados: 0, ficaram: 0, desistidos: 0 };

  const { apagarEventoDoCalendario } = await import("./apagar-evento-do-calendario");
  let apagados = 0;
  let ficaram = 0;
  let desistidos = 0;

  for (const l of lista) {
    const fim = await apagarEventoDoCalendario(l.eventId, l.calendarId);
    if (fim.apagado || fim.naoExistia) {
      await pool.execute("DELETE FROM eventosPorApagar WHERE id = ?", [l.id]).catch(() => {});
      if (fim.apagado) apagados += 1;
      continue;
    }
    if (fim.naoEncontrado && l.tentativas + 1 >= TENTATIVAS_ATE_DESISTIR) {
      await pool.execute("DELETE FROM eventosPorApagar WHERE id = ?", [l.id]).catch(() => {});
      desistidos += 1;
      console.warn(
        `[tentarOsEventosPorApagar] desisti do evento ${l.eventId} ao fim de ${l.tentativas + 1} noites a 404`,
      );
      continue;
    }
    await guardarEventoPorApagar(
      l.eventId,
      l.calendarId,
      l.pedidoId,
      fim.erro ?? "404 — evento ou agenda",
    );
    ficaram += 1;
  }

  return { tentados: lista.length, apagados, ficaram, desistidos };
}

/** Quantos estão à espera. Para o painel da retenção. */
export async function quantosEventosPorApagar(): Promise<number> {
  try {
    await ensureEventosPorApagarTable();
    const pool = await getPool();
    if (!pool) return 0;
    const [linhas] = (await pool.execute(
      "SELECT COUNT(*) AS n FROM eventosPorApagar",
    )) as any[];
    return Number((linhas as Array<{ n: number }>)[0]?.n ?? 0);
  } catch {
    return 0;
  }
}

/**
 * @param opcoes.aSerio  Falso = modo seco: conta o que apagaria e não apaga.
 */
export async function purgarPedidosTerminados(
  dias: number,
  opcoes: { aSerio?: boolean; diasDosAbandonados?: number } = {},
): Promise<ResultadoDaPurga> {
  const aSerio = opcoes.aSerio !== false;
  const n = Math.max(1, Math.floor(dias));
  const diasDosAbandonados = opcoes.diasDosAbandonados ?? n;
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const abandonados = Math.max(n, Math.floor(diasDosAbandonados));

  /*
   * O RELOGIO DA RETENCAO E O DA ULTIMA COISA QUE ACONTECEU — ao pedido OU as
   * negociacoes dele.
   *
   * Era so `o.updatedAt`, e `gravarNegociacao` nao lhe toca: uma negociacao
   * podia estar a andar — propostas a chegar, o cliente a responder — com o
   * relogio do pedido parado ha noventa dias. A purga levava-a por baixo de
   * uma conversa viva.
   *
   * `negociacoes.updatedAt` e ON UPDATE CURRENT_TIMESTAMP, por isso qualquer
   * mexida numa negociacao refresca-o sozinha. Escrito uma vez e usado duas,
   * para os dois prazos nao poderem divergir.
   */
  const relogio = `GREATEST(
          o.updatedAt,
          COALESCE((SELECT MAX(g2.updatedAt) FROM negociacoes g2 WHERE g2.pedidoId = o.id), o.updatedAt)
        )`;

  const condicao = `
       FROM simulatorOrders o
      WHERE
        /*
         * O DINHEIRO NUNCA SE APAGA — e é por isto que esta linha vem primeiro.
         *
         * "Quero que garanta que os valores gerados pelos trabalhos concluidos
         * nao sejam apagados das contas dos pros nem da nossa base."
         * — 14-09-2026.
         *
         * A carteira do profissional e CALCULADA a partir das linhas de
         * negociacoes (ver carteiraDe): o total ganho, os movimentos que
         * explicam o saldo, e o proprio disponivel quando o trabalho ja foi
         * libertado e ainda nao levantado. Apagar a linha mudava o numero na
         * conta dele.
         *
         * PROTEGE-SE PELA PROVA, E NAO PELA PALAVRA DO ESTADO. Uma primeira
         * versao desta guarda dizia so estado = 'acordada', e tinha um
         * buraco que tres revisores independentes encontraram no mesmo dia:
         * matarNegociacoesDoPedido poe TODAS as negociacoes de um pedido em
         * 'morta' — sem olhar a pagoEm, confirmadoEm ou
         * execucaoEnviadaEm — e cancelarPedido chama-a sempre. Cancelar um
         * pedido com trabalho feito e PAGO desarmava a guarda, e sessenta dias
         * depois o dinheiro saia da conta do profissional.
         *
         * Um valor combinado, um trabalho entregue, uma confirmacao ou um
         * pagamento sao factos: ficam gravados nas colunas e nenhum cancelar
         * os apaga. O estado e uma palavra que muda.
         *
         * aguarda_contratacao entra tambem: o profissional ja aceitou e so
         * falta o cliente fechar. E uma negociacao viva, nao um resto.
         */
        NOT EXISTS (
          SELECT 1 FROM negociacoes g
           WHERE g.pedidoId = o.id
             AND (
               g.estado IN ('acordada', 'aguarda_contratacao')
               OR g.valorAcordado IS NOT NULL
               OR g.execucaoEnviadaEm IS NOT NULL
               OR g.confirmadoEm IS NOT NULL
               OR g.pagoEm IS NOT NULL
             )
        )
        AND (
          /* Os que acabaram: o prazo conta a partir do fim. */
          (COALESCE(o.status, 'pendente') IN ('concluido', 'cancelado', 'arquivado')
             AND ${relogio} < NOW() - INTERVAL ${n} DAY)
          /* Os abandonados a meio: nunca tiveram fim, por isso esperam mais. */
          OR (COALESCE(o.status, 'pendente') NOT IN ('concluido', 'cancelado', 'arquivado')
             AND ${relogio} < NOW() - INTERVAL ${abandonados} DAY)
        )
        /*
         * UM TRABALHO MARCADO PARA O FUTURO NÃO É LIXO ANTIGO.
         *
         * O relógio da purga é a última vez que a LINHA mexeu, e não o dia do
         * trabalho. Uma mudança reservada em Janeiro para 20 de Julho fica com
         * o relógio parado em Janeiro: ninguém lhe volta a tocar, e em Abril os
         * noventa dias dos abandonados apanhavam-na. Antes isto era mau — o
         * pedido ia-se e o trabalho continuava na agenda. Desde que a purga
         * passou a apagar o evento, é pior: some a linha E some o evento, e a
         * equipa não aparece no dia.
         *
         * Enquanto a data marcada não passar, o pedido não se toca. Depois de
         * passar, os prazos de cima voltam a mandar.
         */
        AND (o.scheduledDate IS NULL OR o.scheduledDate < CURDATE())
        /*
         * UM CONCLUÍDO COM PREÇO NUNCA SE APAGA — 26-10-2026 (d32, parte D).
         *
         * Um trabalho fechado à mão, sem acordo na plataforma, tem o preço no
         * próprio pedido (preço final, lucro escrito à mão, ou o valor de um
         * Trabalho CLYON). Apagá-lo aos 60 dias tirava-o das comissões por
         * pagar e do relatório, e o preço perdia-se — o arquivo não o
         * guardava. Esta é a metade da d32 que PROTEGE, e por isso vale já:
         * travar um apagar nunca estraga nada. A outra metade (anonimizar em
         * vez de apagar) espera pelo interruptor das regras novas.
         */
        AND NOT (COALESCE(o.status, 'pendente') = 'concluido'
                 AND (o.precoFinal IS NOT NULL OR o.lucroManual IS NOT NULL
                      OR o.valorFixoClyon IS NOT NULL OR o.precoClienteClyon IS NOT NULL))`;

  const [cont] = (await pool.execute(`SELECT COUNT(*) AS n ${condicao}`)) as any[];
  const elegiveis = Number((cont as Array<{ n: number }>)[0]?.n ?? 0);

  const [linhas] = (await pool.execute(
    `SELECT o.id ${condicao} ORDER BY o.updatedAt ASC LIMIT ${PEDIDOS_POR_PASSAGEM_DA_PURGA}`,
  )) as any[];
  const ids = (linhas as Array<{ id: number }>).map((l) => Number(l.id));

  /*
   * MODO SECO — a trava enquanto não houver cópia de segurança verificada.
   *
   * A auditoria de 11-09-2026 apanhou o que faltava a este trabalho: uma purga
   * diária e irreversível sem ninguém ter confirmado que há de onde recuperar.
   * A condição está apertada, mas "apertada" não é "reversível".
   *
   * Por omissão conta e não apaga. Arma-se com PURGA_ARMADA=sim, depois de se
   * ver no registo o número real da primeira passagem.
   */
  if (!aSerio) {
    return {
      elegiveis,
      expurgados: ids.length,
      falhados: [],
      fotosApagadas: await contarFotografiasDe(ids),
      eventosApagados: await contarEventosDe(ids),
      eventosQueFicaram: 0,
      eventosNaoEncontrados: 0,
      restantes: Math.max(0, elegiveis - ids.length),
      aSerio: false,
      naMira: ids,
    };
  }

  let expurgados = 0;
  let fotosApagadas = 0;
  let eventosApagados = 0;
  let eventosQueFicaram = 0;
  let eventosNaoEncontrados = 0;
  const falhados: Array<{ pedidoId: number; erro: string }> = [];
  for (const id of ids) {
    try {
      const r = await deleteSimulatorOrder(id, {
        motivo: `retenção de ${n} dias`,
        autorTipo: "sistema",
        autorNome: "retenção",
        acontecimento: "pedido_expurgado",
      });
      expurgados += 1;
      fotosApagadas += r.fotosApagadas;
      if (r.eventoApagado) eventosApagados += 1;
      // Um evento que ficou na agenda é dado pessoal que sobreviveu à purga.
      // Conta-se para que apareça no resumo em vez de passar em silêncio.
      if (r.eventoNaAgenda) eventosQueFicaram += 1;
      if (r.eventoNaoEncontrado) eventosNaoEncontrados += 1;
    } catch (e) {
      // Um que falhe não pode parar os outros — e fica dito qual, e porquê.
      falhados.push({ pedidoId: id, erro: e instanceof Error ? e.message : String(e) });
    }
  }

  return {
    elegiveis,
    expurgados,
    falhados,
    fotosApagadas,
    eventosApagados,
    eventosQueFicaram,
    eventosNaoEncontrados,
    restantes: Math.max(0, elegiveis - ids.length),
    aSerio: true,
    naMira: [],
  };
}

export type ResultadoDasRecolhas = {
  /** As que ficaram a meio e já passaram do prazo. */
  abandonadas: number;
  /** As que apontam para um pedido que já não existe — o pedido foi-se, a cópia ficou. */
  orfas: number;
  aSerio: boolean;
};

/**
 * AS RECOLHAS DO WHATSAPP QUE JÁ NÃO SERVEM A NINGUÉM.
 *
 * `whatsappRecolhas` é o bloco de notas do assistente: por cada número, o que
 * a pessoa já respondeu — nome, morada, código postal, o que tem para levar —
 * em JSON. Apagava-se por telefone (quando a pessoa pede, ou quando a conversa
 * é apagada) e nunca pela idade. Uma conversa abandonada a meio guardava a
 * morada de alguém indefinidamente. Verificado a 14-09-2026.
 *
 * DUAS COISAS SAEM, E SÃO DIFERENTES:
 *
 *   · as ABANDONADAS — sem `pedidoId`, paradas há mais do que o prazo. Nunca
 *     deram pedido nenhum, e o assistente já nem as lê passadas 24 horas;
 *
 *   · as ÓRFÃS — com `pedidoId` de um pedido que JÁ NÃO EXISTE. Estas são a
 *     fuga que a purga dos pedidos abria sozinha: o pedido era expurgado aos
 *     60 dias, com as fotografias e tudo, e a morada do cliente sobrevivia
 *     aqui numa linha que ninguém olhava. Não têm prazo — assim que o pedido
 *     deixa de existir, a cópia deixa de ter razão de ser.
 *
 * Corre DEPOIS da purga dos pedidos, na mesma passagem, para levar já as
 * órfãs que ela acabou de criar.
 */
export async function purgarRecolhasDoWhatsApp(
  dias: number,
  opcoes: { aSerio?: boolean } = {},
): Promise<ResultadoDasRecolhas> {
  const aSerio = opcoes.aSerio !== false;
  const n = Math.max(1, Math.floor(dias));
  await ensureWhatsappRecolhasTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  /*
   * A mesma condição escrita uma vez para contar e para apagar. Duas cópias
   * podiam divergir — e a divergência que interessa é a pior: o modo seco a
   * dizer um número e a passagem a sério a apagar outro.
   */
  const abandonada = `r.pedidoId IS NULL AND r.actualizadoEm < NOW() - INTERVAL ${n} DAY`;
  const orfa = `r.pedidoId IS NOT NULL AND o.id IS NULL`;

  if (!aSerio) {
    const [linhas] = (await pool.execute(
      `SELECT
         SUM(CASE WHEN ${abandonada} THEN 1 ELSE 0 END) AS abandonadas,
         SUM(CASE WHEN ${orfa} THEN 1 ELSE 0 END) AS orfas
         FROM whatsappRecolhas r
         LEFT JOIN simulatorOrders o ON o.id = r.pedidoId`,
    )) as any[];
    const c = (linhas as Array<{ abandonadas: number | null; orfas: number | null }>)[0];
    return {
      abandonadas: Number(c?.abandonadas ?? 0),
      orfas: Number(c?.orfas ?? 0),
      aSerio: false,
    };
  }

  // As órfãs primeiro: são as que não têm prazo nenhum a correr a favor delas.
  const [rOrfas] = (await pool.execute(
    `DELETE r FROM whatsappRecolhas r
       LEFT JOIN simulatorOrders o ON o.id = r.pedidoId
      WHERE ${orfa}`,
  )) as any[];
  const [rAbandonadas] = (await pool.execute(
    `DELETE r FROM whatsappRecolhas r
      WHERE ${abandonada}`,
  )) as any[];

  return {
    orfas: Number((rOrfas as { affectedRows?: number })?.affectedRows ?? 0),
    abandonadas: Number((rAbandonadas as { affectedRows?: number })?.affectedRows ?? 0),
    aSerio: true,
  };
}

/* ──────────────────────────────────────────────────────────────────────────
 * O RESUMO DO BACKOFFICE — o que precisa de si, hoje.
 *
 * "Essa tela de início já não condiz com as novas ferramentas, está
 * desactualizada. Vamos colocá-la no modo actual, com informações precisas
 * como num painel bem planeado." — 12-09-2026.
 *
 * O Início contava os pedidos do simulador por estados que já não se usam —
 * seis caixas a zero — e os leads do site. Nada sobre a plataforma que
 * entretanto nasceu: as negociações, a agenda, o assistente do WhatsApp, as
 * carteiras, os levantamentos, quem se candidatou.
 *
 * Este resumo conta só o que ALGUÉM TEM DE FAZER. Um painel bem planeado não
 * é um painel com muitos números: é um que, se estiver todo a zero, diz que
 * não há nada à espera de si — e que, quando não está, diz onde carregar.
 *
 * Uma consulta por linha, todas indexadas ou sobre tabelas pequenas, e todas
 * com `.catch` à volta: um número que falhe devolve null e o cartão diz que
 * não sabe. Um painel que rebenta por causa de um contador é pior do que um
 * contador em falta.
 * ────────────────────────────────────────────────────────────────────────── */

export type ResumoDoBackoffice = {
  /** Pedidos na mesa que ainda não foram a profissional nenhum. */
  porEnviar: number | null;
  /** Propostas à espera de uma resposta da CLYON, pelo cliente. */
  esperamResposta: number | null;
  /** Trabalhos contratados cujo dia já passou e ninguém deu por feito. */
  atrasados: number | null;
  /** Trabalhos contratados sem dia marcado. */
  semData: number | null;
  /** Transferências pedidas pelos profissionais e ainda por pagar. */
  levantamentosPorPagar: number | null;
  /** Quanto é que essas transferências somam, em euros. */
  levantamentosEmEuros: number | null;
  /** Candidaturas pelo site por tratar (novas e convites antigos por usar). */
  candidaturas: number | null;
  /** Profissionais à espera de aprovação. */
  profissionaisPorAprovar: number | null;
  /** Conversas de WhatsApp entregues a uma pessoa. */
  conversasEntregues: number | null;
  /** Mensagens do assistente à espera de sair. */
  filaDoWhatsApp: number | null;
  /** O assistente está ligado? */
  whatsappLigado: boolean | null;
  /** Trabalhos a decorrer — contratados, com dia, ainda por fazer. */
  aDecorrer: number | null;
  /**
   * Por enviar há 4 h ou mais sem valor nem pergunta (d50, 16-11-2026) — a
   * regra de `pedido-sem-valor.ts`, pelo n.º do pedido. `null` se a leitura falhar.
   */
  semValor: SemValorNoInicio[] | null;
  /** Pedidos desde segunda-feira com o custo real fora da grelha (d61, modo sombra). */
  foraDaGrelhaSemana: number | null;
  /** Pedidos abertos aceites pelo cliente e ainda só com a zona — «aceites sem rua» (d69). */
  aceitesSemRua: number | null;
  /** Dados por feitos pelo profissional e ainda por confirmar (d56). */
  feitosPorConfirmar: number | null;
};

/** Um número de uma consulta que pode falhar sem levar o painel atrás. */
async function conta(sql: string, args: ExecuteValues[] = []): Promise<number | null> {
  try {
    const pool = await getPool();
    if (!pool) return null;
    const [linhas] = (await pool.execute(sql, args)) as any[];
    const n = (linhas as Array<{ n: unknown }>)[0]?.n;
    const v = Number(n);
    return Number.isFinite(v) ? v : null;
  } catch (e) {
    console.error("[resumo]", sql.slice(0, 60), e instanceof Error ? e.message : e);
    return null;
  }
}

/** Os por enviar (o mesmo critério da lista da Mesa), só com o que a regra das 4 h precisa. */
async function semValorDoInicio(): Promise<SemValorNoInicio[] | null> {
  try {
    const pool = await getPool();
    if (!pool) return null;
    const [linhas] = (await pool.execute(
      `SELECT o.id, o.serviceType, o.status, o.createdAt FROM simulatorOrders o
        WHERE (o.status IS NULL OR o.status NOT IN ('cancelado','concluido','arquivado'))
          AND NOT EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id)
        ORDER BY o.id DESC LIMIT 300`,
    )) as any[];
    return semValorParaOInicio(linhas as PedidoPorEnviar[], new Date());
  } catch (e) {
    console.error("[resumo] sem valor:", e instanceof Error ? e.message : e);
    return null;
  }
}

export async function resumoDoBackoffice(): Promise<ResumoDoBackoffice> {
  await ensureSimulatorOrdersTable().catch(() => {});
  await ensureNegociacoesTable().catch(() => {});

  const activo = "(o.status IS NULL OR o.status NOT IN ('cancelado','concluido','arquivado'))";
  /*
   * O SEGUIMENTO DO CLIENTE — d83 v2 (22-11-2026). Os pedidos com o ciclo a
   * correr não estão à espera de nós: a Vitória fala com o cliente à hora
   * marcada. A mesma conta do `emCurso` da Mesa (`pedidosEmSeguimentoActivo`);
   * sem a leitura, o «à espera de si» conta como antes.
   */
  const emSeguimento = import("./seguimento-do-cliente-na-base")
    .then((m) => m.pedidosEmSeguimentoActivo())
    .then((l) => l.map((x) => x.pedidoId).filter((id) => Number.isInteger(id) && id > 0))
    .catch(() => [] as number[]);

  const [
    porEnviar,
    esperamResposta,
    atrasados,
    semData,
    levantamentosPorPagar,
    somaLevantamentos,
    candidaturas,
    profissionaisPorAprovar,
    conversasEntregues,
    filaDoWhatsApp,
    aDecorrer,
    ligado,
  ] = await Promise.all([
    // Na mesa e nunca enviado: o espelho exacto da lista "por promover".
    conta(
      `SELECT COUNT(*) AS n FROM simulatorOrders o
        WHERE ${activo} AND NOT EXISTS (SELECT 1 FROM negociacoes n WHERE n.pedidoId = o.id)`,
    ),
    /*
     * À espera de uma resposta NOSSA.
     *
     * Só as que a CLYON conduz — pedido registado pela equipa, ou cliente sem
     * email, que é quem não tem como responder sozinho. Nas outras a bola está
     * do lado do cliente, e pô-las aqui era pedir à equipa que respondesse por
     * quem pode falar por si.
     */
    emSeguimento.then((foraDaConta) =>
      conta(
      `SELECT COUNT(*) AS n FROM negociacoes g
         JOIN simulatorOrders o ON o.id = g.pedidoId
        WHERE ${activo}
          ${foraDaConta.length > 0 ? `AND o.id NOT IN (${foraDaConta.map(() => "?").join(",")})` : ""}
          AND g.estado IN ('aberta','aguarda_contratacao')
          AND JSON_SEARCH(g.propostasJson, 'one', 'pendente', NULL, '$[*].estado') IS NOT NULL
          AND (
            COALESCE(
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemPedido')),
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$._source'))
            ) = 'backoffice'
            OR o.contactEmail IS NULL OR TRIM(o.contactEmail) = ''
          )`,
      foraDaConta,
      ),
    ),
    // O dia passou e ninguém deu o trabalho por feito.
    conta(
      `SELECT COUNT(*) AS n FROM negociacoes g
         JOIN simulatorOrders o ON o.id = g.pedidoId
        WHERE g.estado = 'acordada' AND g.execucaoEnviadaEm IS NULL
          AND COALESCE(g.dataCombinada, o.dataAgendada) IS NOT NULL
          AND COALESCE(g.dataCombinada, o.dataAgendada) < NOW()
          -- d64: num trabalho em vários dias, só depois do ÚLTIMO dia.
          AND (o.diasDoTrabalhoJson IS NULL
            OR JSON_UNQUOTE(JSON_EXTRACT(o.diasDoTrabalhoJson, CONCAT('$[', JSON_LENGTH(o.diasDoTrabalhoJson) - 1, '].dia')))
               < DATE_FORMAT(NOW(), '%Y-%m-%d'))`,
    ),
    // Contratado e sem dia: um atraso que ainda não começou a contar.
    conta(
      `SELECT COUNT(*) AS n FROM negociacoes g
         JOIN simulatorOrders o ON o.id = g.pedidoId
        WHERE g.estado = 'acordada' AND g.execucaoEnviadaEm IS NULL
          AND COALESCE(g.dataCombinada, o.dataAgendada) IS NULL`,
    ),
    conta("SELECT COUNT(*) AS n FROM levantamentos WHERE estado = 'pedido'"),
    conta("SELECT COALESCE(SUM(valor), 0) AS n FROM levantamentos WHERE estado = 'pedido'"),
    // `convidada` conta: é o convite antigo por usar, de quem ainda não tem conta.
    conta(
      "SELECT COUNT(*) AS n FROM candidaturasProfissionais WHERE estado IN ('nova','convidada')",
    ),
    // O mesmo filtro do separador dos Profissionais (d8, 12-11-2026): sem as contas da CLYON.
    conta(`SELECT COUNT(*) AS n FROM providers WHERE ${ONDE_POR_APROVAR}`),
    // d112: sem as que voltaram à Vitória (24 h sem a equipa depois de uma resposta à mão).
    listarNumerosInterrompidosWhatsApp()
      .then((l) => l.filter((e) => !e.voltouAVitoria).length)
      .catch(() => null),
    conta("SELECT COUNT(*) AS n FROM whatsappFila WHERE enviadoEm IS NULL"),
    conta(
      `SELECT COUNT(*) AS n FROM negociacoes g
        WHERE g.estado = 'acordada' AND g.confirmadoEm IS NULL`,
    ),
    whatsappLigado().catch(() => null),
  ]);
  const semValor = await semValorDoInicio();
  /*
   * FORA DA GRELHA ESTA SEMANA (d61, modo sombra): os pedidos desde segunda-feira
   * (em Lisboa) cujo custo real ficou acima do tecto ou abaixo do chão.
   */
  const foraDaGrelhaSemana = await conta(
    `SELECT COUNT(*) AS n FROM simulatorOrders
      WHERE createdAt >= ? AND custoJson IS NOT NULL AND JSON_VALID(custoJson)
        AND JSON_UNQUOTE(JSON_EXTRACT(custoJson, '$.foraDaFaixa')) IN ('acima_do_tecto', 'abaixo_do_chao')`,
    [inicioDoDiaEmLisboa(segundaDaSemanaEmLisboa(new Date()))],
  );
  // ACEITES SEM RUA (d69): o cliente aceitou e o pedido continua só com a zona.
  const aceitesSemRua = await import("./rua-depois-do-aceite-na-base")
    .then((m) => m.contarAceitesSemRua())
    .catch(() => null);
  // FEITOS POR CONFIRMAR (d56): o profissional deu por feito e falta a confirmação.
  const feitosPorConfirmar = await conta(
    `SELECT COUNT(*) AS n FROM negociacoes g
      WHERE g.estado = 'acordada' AND g.execucaoEnviadaEm IS NOT NULL AND g.confirmadoEm IS NULL`,
  );

  return {
    porEnviar,
    esperamResposta,
    atrasados,
    semData,
    levantamentosPorPagar,
    levantamentosEmEuros: somaLevantamentos,
    candidaturas,
    profissionaisPorAprovar,
    conversasEntregues,
    filaDoWhatsApp,
    whatsappLigado: ligado,
    aDecorrer,
    semValor,
    foraDaGrelhaSemana,
    aceitesSemRua,
    feitosPorConfirmar,
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * O ASSISTENTE AUTOMÁTICO — os interruptores e o registo do que ele fez.
 *
 * "Quero que o bot do WhatsApp seja um assistente da CLYON automático que faça
 * a gestão de conversas, trabalhos e clientes. E cada uma dessas ferramentas
 * deve ter a opção de o admin parar, caso esteja a cometer erros." —
 * 12-09-2026.
 *
 * Duas tabelas, e cada uma responde a uma pergunta:
 *
 *   assistenteInterruptores — o que ele pode fazer. Seis linhas, no máximo.
 *   assistenteAvisos        — o que já disse, a quem, sobre o quê, e quantas
 *                             vezes insistiu.
 *
 * A SEGUNDA É A QUE FAZ A PRIMEIRA VALER ALGUMA COISA. Sem ela, "parar caso
 * esteja a cometer erros" obriga alguém a ler conversas uma a uma até
 * encontrar o erro — e o erro descobre-se sempre tarde demais. Com ela, o
 * painel mostra a lista do que saiu e de onde veio.
 *
 * A chave única de cada aviso é o que impede a mesma novidade de ser contada
 * duas vezes. É por isso que ela é UNIQUE na base e não uma verificação em
 * memória: dois crons sobrepostos — que a Vercel permite — mandariam a mesma
 * mensagem duas vezes, e o segundo INSERT tem de falhar.
 * ──────────────────────────────────────────────────────────────────────────── */

let assistenteReady = false;
const VERSAO_DO_ASSISTENTE = 1;
let versaoDoAssistente = 0;

export async function ensureAssistenteTables(): Promise<void> {
  if (assistenteReady && versaoDoAssistente >= VERSAO_DO_ASSISTENTE) return;
  const pool = await getPool();
  if (!pool) return;

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS assistenteInterruptores (
      capacidade    VARCHAR(20) NOT NULL PRIMARY KEY,
      ligado        TINYINT(1) NOT NULL DEFAULT 0,
      actualizadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      porQuem       VARCHAR(120) NULL DEFAULT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS assistenteAvisos (
      id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      chave         VARCHAR(160) NOT NULL,
      especie       VARCHAR(40) NOT NULL,
      telefone      VARCHAR(32) NOT NULL,
      pedidoId      INT NULL DEFAULT NULL,
      negociacaoId  INT UNSIGNED NULL DEFAULT NULL,
      texto         VARCHAR(1000) NULL DEFAULT NULL,
      enviadoEm     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      toques        TINYINT NOT NULL DEFAULT 0,
      ultimoToqueEm DATETIME NULL DEFAULT NULL,
      fechadoEm     DATETIME NULL DEFAULT NULL,
      fechadoPorque VARCHAR(40) NULL DEFAULT NULL,
      -- O RETRATO DE ANTES, para o "não era isto" das 24 horas.
      --
      -- Só é escrito quando o assistente FECHA um negócio. Guarda o estado da
      -- negociação e a lista das que morreram com o fecho, porque desfazer sem
      -- as ressuscitar deixava o cliente sem as outras propostas -- que é
      -- metade do estrago que se está a tentar desfazer.
      desfazerJson  LONGTEXT NULL DEFAULT NULL,
      UNIQUE KEY uq_chave (chave),
      KEY idx_tel (telefone, id),
      KEY idx_abertos (fechadoEm, especie),
      KEY idx_quando (enviadoEm)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  /*
   * AS COLUNAS QUE VIEREM A SEGUIR ENTRAM AQUI, e não no CREATE acima.
   *
   * A partir do primeiro deploy estas tabelas JÁ EXISTEM em produção, e um
   * `CREATE TABLE IF NOT EXISTS` com uma coluna nova não a acrescenta a
   * ninguém: não dá erro, não faz nada, e descobre-se pelo primeiro `Unknown
   * column`. O gancho fica montado desde já, com as listas vazias — sair daqui
   * custa zero viagens ao MySQL enquanto não houver nada para correr (ver
   * `correrMigracoes`), e evita que a próxima alteração se lembre tarde de mais
   * de onde é que ela devia ter ido.
   */
  await correrMigracoes(pool, "assistenteAvisos", [], "assistenteAvisos");
  await correrMigracoes(pool, "assistenteInterruptores", [], "assistenteInterruptores");

  assistenteReady = true;
  versaoDoAssistente = VERSAO_DO_ASSISTENTE;
}

/**
 * A ÚLTIMA LEITURA QUE CORREU BEM.
 *
 * Sem isto, uma avaria da base devolvia os valores de FÁBRICA — e dois desses
 * nascem ligados. Ou seja: o dono desligava o "fechar" porque o assistente
 * estava a fechar negócios errados, o MySQL tinha um soluço, e o assistente
 * voltava a fechar negócios errados sem ninguém ter carregado em nada.
 *
 * Um travão que se solta sozinho quando alguma coisa corre mal não é um
 * travão. Guardado o último estado bom, uma avaria mantém a decisão que a
 * pessoa tomou, seja ela ligar ou desligar.
 */
let ultimosInterruptores: Record<string, boolean> | null = null;

/**
 * Os seis interruptores, como estão agora.
 *
 * Uma capacidade SEM LINHA fica no valor de fábrica dela — ver
 * `interruptoresPorOmissao` em assistente-interruptores.ts, e a razão de nem
 * todas nascerem desligadas está lá escrita.
 */
export async function interruptoresDoAssistente(): Promise<Record<string, boolean>> {
  const { interruptoresPorOmissao, interruptoresNaDuvida, eCapacidade } = await import(
    "@/lib/assistente-interruptores"
  );
  try {
    await ensureAssistenteTables();
    const pool = await getPool();
    if (!pool) return ultimosInterruptores ?? interruptoresNaDuvida();
    const [rows] = (await pool.execute(
      "SELECT capacidade, ligado FROM assistenteInterruptores",
    )) as [Array<{ capacidade: string; ligado: number }>, unknown];
    /*
     * A leitura CORREU. Uma tabela vazia é uma instalação nova, e aí o que já
     * funcionava continua a funcionar — é `interruptoresPorOmissao`. Não
     * confundir com o caso de baixo, em que não se sabe o que lá está.
     */
    const r: Record<string, boolean> = interruptoresPorOmissao();
    for (const l of rows) {
      if (eCapacidade(l.capacidade)) r[l.capacidade] = Number(l.ligado) === 1;
    }
    ultimosInterruptores = r;
    return r;
  } catch (e) {
    /*
     * NÃO SE CONSEGUIU LER. A memória do último estado bom vale mais do que
     * qualquer palpite; sem ela, `interruptoresNaDuvida` deixa passar o que
     * é conversa e trava o que mexe em dinheiro.
     */
    console.error("[assistente] não li os interruptores:", e instanceof Error ? e.message : e);
    return ultimosInterruptores ?? interruptoresNaDuvida();
  }
}

export async function definirInterruptorDoAssistente(
  capacidade: string,
  ligado: boolean,
  porQuem?: string | null,
): Promise<void> {
  const { eCapacidade } = await import("@/lib/assistente-interruptores");
  if (!eCapacidade(capacidade)) throw new Error("Capacidade desconhecida.");
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `INSERT INTO assistenteInterruptores (capacidade, ligado, porQuem) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE ligado = VALUES(ligado), porQuem = VALUES(porQuem)`,
    [capacidade, ligado ? 1 : 0, porQuem?.slice(0, 120) ?? null],
  );
  // A memória do último estado bom fica desactualizada no instante em que
  // alguém carrega no botão. Apaga-se, para a leitura seguinte ir à base.
  ultimosInterruptores = null;
}

/**
 * O assistente pode fazer ISTO agora?
 *
 * Duas perguntas, e as duas têm de dizer que sim: o interruptor geral do
 * WhatsApp (o "Desligar tudo", que corta tudo de uma vez) e o desta
 * capacidade. O geral manda sobre o particular — desligar tudo tem de querer
 * dizer tudo, senão o botão vermelho é uma mentira.
 */
export async function assistentePode(capacidade: string): Promise<boolean> {
  if (!(await whatsappLigado())) return false;
  const estado = await interruptoresDoAssistente();
  return estado[capacidade] === true;
}

/**
 * A SEMEADURA — o dia em que o assistente é instalado.
 *
 * No instante em que as capacidades novas se ligam, há meses de pedidos na
 * base com propostas por responder, negócios fechados e trabalhos por
 * confirmar. TODOS eles são, à letra da derivação, "novidades por contar". Sem
 * isto, a estreia do assistente seria uma rajada de mensagens sobre coisas que
 * os clientes já sabem há semanas — e o botão vermelho seria carregado antes
 * do almoço.
 *
 * A semeadura marca tudo o que existe HOJE como já sabido, sem mandar nada. A
 * partir daí ele só fala de coisas que aconteçam depois de ter chegado.
 *
 * DEVOLVE `true` SÓ A QUEM GANHAR A CORRIDA. A marca é uma linha com chave
 * primária, e o `INSERT IGNORE` faz o resto: duas passagens sobrepostas — que
 * a Vercel permite — não semeiam as duas. A capacidade `__semeado` não é uma
 * capacidade: `eCapacidade` não a conhece, por isso nunca aparece no painel
 * nem pode ser ligada por ninguém.
 */
export async function faltaSemearOAssistente(): Promise<boolean> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return false;
  const [rows] = (await pool.execute(
    "SELECT 1 FROM assistenteInterruptores WHERE capacidade = '__semeado' LIMIT 1",
  )) as [unknown[], unknown];
  return rows.length === 0;
}

/**
 * Marca tudo o que lhe derem como já sabido, numa ida só à base.
 *
 * UMA CONSULTA E NÃO DUAS POR LINHA. Uma base com uns meses de vida tem
 * facilmente umas centenas de situações por marcar; a duas consultas cada
 * (reservar, fechar) são quase mil viagens ao Railway dentro de uma função da
 * Vercel que tem segundos para viver. O que acontecia a seguir era o pior de
 * todos os mundos: a função morria a meio, a marca já estava posta, e as
 * situações que ficaram por marcar iam ser anunciadas aos clientes como
 * novidades.
 *
 * As linhas entram já FECHADAS. Não são avisos à espera de resposta — são o
 * retrato do que existia no dia em que ele chegou.
 */
export async function semearAvisosDoAssistente(
  linhas: Array<{
    chave: string;
    especie: string;
    telefone: string;
    pedidoId: number | null;
    negociacaoId: number | null;
  }>,
): Promise<number> {
  if (linhas.length === 0) return 0;
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return 0;

  let marcadas = 0;
  const PORVEZ = 200;
  for (let i = 0; i < linhas.length; i += PORVEZ) {
    const lote = linhas.slice(i, i + PORVEZ);
    const valores: ExecuteValues[] = [];
    for (const l of lote) {
      valores.push(
        l.chave.slice(0, 160),
        l.especie.slice(0, 40),
        soDigitos(l.telefone),
        l.pedidoId ?? null,
        l.negociacaoId ?? null,
      );
    }
    const [r] = (await pool.execute(
      `INSERT IGNORE INTO assistenteAvisos
         (chave, especie, telefone, pedidoId, negociacaoId, fechadoEm, fechadoPorque)
       VALUES ${lote.map(() => "(?, ?, ?, ?, ?, NOW(), 'antes_do_assistente')").join(", ")}`,
      valores,
    )) as [{ affectedRows: number }, unknown];
    marcadas += Number(r.affectedRows ?? 0);
  }
  return marcadas;
}

/**
 * A marca da semeadura, posta DEPOIS de ela ter corrido.
 *
 * Estava a ser posta antes, para servir de tranca contra duas passagens
 * sobrepostas. Mas essa ordem trocava uma corrida improvável por uma avaria
 * provável: se a função morresse a meio da semeadura — e ela é longa —, a marca
 * ficava posta e o que sobrasse por marcar seria anunciado aos clientes como
 * novidade. Meses de propostas velhas de uma vez.
 *
 * Agora a marca vem no fim. Duas passagens a semear ao mesmo tempo fazem o
 * mesmo trabalho duas vezes, e o `INSERT IGNORE` trata disso sem uma queixa.
 * Uma passagem que morra a meio deixa a marca por pôr, e a seguinte acaba o
 * que faltava — que é exactamente o que se quer.
 */
export async function marcarAssistenteComoSemeado(): Promise<void> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return;
  await pool
    .execute(
      `INSERT IGNORE INTO assistenteInterruptores (capacidade, ligado, porQuem)
       VALUES ('__semeado', 1, 'instalacao')`,
    )
    .catch(() => {});
}

export type AvisoDoAssistente = {
  id: number;
  chave: string;
  especie: string;
  telefone: string;
  pedidoId: number | null;
  negociacaoId: number | null;
  texto: string | null;
  enviadoEm: string;
  toques: number;
  ultimoToqueEm: string | null;
  fechadoEm: string | null;
  fechadoPorque: string | null;
};

/**
 * Marca uma novidade como contada. Devolve o id só da PRIMEIRA vez.
 *
 * É esta função que decide se a mensagem sai: escreve-se a chave ANTES de
 * falar, e quem perder a corrida não fala. O contrário — falar e depois
 * registar — deixava a janela onde dois crons sobrepostos mandam a mesma
 * novidade duas vezes ao mesmo cliente.
 *
 * `jaExistia` SEPARA AS DUAS MANEIRAS DE NÃO RESERVAR, e a distinção não é
 * cosmética: "já foi contado" quer dizer cala-te, e "a base não respondeu"
 * quer dizer fala à mesma. Com um `null` a dizer as duas coisas, uma avaria de
 * base de dados calava a proposta de um cliente para sempre — e o pior erro
 * possível aqui é o silêncio, não a repetição.
 */
export async function reservarAvisoDoAssistente(dados: {
  chave: string;
  especie: string;
  telefone: string;
  pedidoId?: number | null;
  negociacaoId?: number | null;
}): Promise<{ id: number | null; jaExistia: boolean }> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return { id: null, jaExistia: false };
  try {
    const [r] = (await pool.execute(
      `INSERT INTO assistenteAvisos (chave, especie, telefone, pedidoId, negociacaoId)
       VALUES (?, ?, ?, ?, ?)`,
      [
        dados.chave.slice(0, 160),
        dados.especie.slice(0, 40),
        soDigitos(dados.telefone),
        dados.pedidoId ?? null,
        dados.negociacaoId ?? null,
      ],
    )) as [{ insertId: number }, unknown];
    return { id: Number(r.insertId) || null, jaExistia: false };
  } catch (e: any) {
    /*
     * "Já foi contado" é a resposta certa, e não um erro.
     *
     * Pergunta-se pelo CÓDIGO primeiro e pelo texto só depois. O texto do
     * MySQL muda com a versão e com o idioma do servidor; num servidor que
     * responda noutra língua, "Duplicate entry" nunca casa — e aí um aviso
     * repetido passava a ser lido como avaria, escrevia-se um erro nos
     * registos a cada passagem, e o painel do assistente enchia-se de ruído
     * sobre uma coisa que estava a funcionar como devia.
     */
    const duplicado =
      e?.code === "ER_DUP_ENTRY" ||
      e?.errno === 1062 ||
      String(e?.message ?? "").includes("Duplicate entry");
    if (!duplicado) console.error("[assistente] não reservei o aviso:", e?.message);
    return { id: null, jaExistia: duplicado };
  }
}

/** Desfaz a reserva quando a mensagem NÃO chegou a sair — senão perdia-se para sempre. */
export async function libertarAvisoDoAssistente(id: number): Promise<void> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("DELETE FROM assistenteAvisos WHERE id = ?", [id]).catch(() => {});
}

/** O que saiu mesmo, para o painel mostrar a frase e não só a espécie. */
export async function guardarTextoDoAviso(id: number, texto: string): Promise<void> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return;
  await pool
    .execute("UPDATE assistenteAvisos SET texto = ? WHERE id = ?", [texto.slice(0, 1000), id])
    .catch(() => {});
}

/**
 * O aviso deixou de fazer sentido — e diz-se porquê.
 *
 * "respondeu", "resolvido" (o estado mudou sozinho), "esgotou" (três toques e
 * ninguém disse nada), "desligado" (o admin parou a capacidade a meio).
 */
export async function fecharAvisoDoAssistente(id: number, porque: string): Promise<void> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return;
  await pool
    .execute(
      "UPDATE assistenteAvisos SET fechadoEm = NOW(), fechadoPorque = ? WHERE id = ? AND fechadoEm IS NULL",
      [porque.slice(0, 40), id],
    )
    .catch(() => {});
}

export async function marcarToqueDoAssistente(id: number): Promise<void> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return;
  await pool
    .execute(
      "UPDATE assistenteAvisos SET toques = toques + 1, ultimoToqueEm = NOW() WHERE id = ?",
      [id],
    )
    .catch(() => {});
}

function linhaDoAviso(r: Record<string, unknown>): AvisoDoAssistente {
  return {
    id: Number(r.id),
    chave: String(r.chave),
    especie: String(r.especie),
    telefone: String(r.telefone),
    pedidoId: r.pedidoId == null ? null : Number(r.pedidoId),
    negociacaoId: r.negociacaoId == null ? null : Number(r.negociacaoId),
    texto: r.texto == null ? null : String(r.texto),
    enviadoEm: String(r.enviadoEm),
    toques: Number(r.toques ?? 0),
    ultimoToqueEm: r.ultimoToqueEm == null ? null : String(r.ultimoToqueEm),
    fechadoEm: r.fechadoEm == null ? null : String(r.fechadoEm),
    fechadoPorque: r.fechadoPorque == null ? null : String(r.fechadoPorque),
  };
}

/**
 * Os avisos ainda por fechar. É a lista de quem pode levar um lembrete.
 *
 * Vem com o instante do ÚLTIMO contacto (o lembrete, ou o aviso original se
 * ainda não houve nenhum): é dele que a escada dos tempos conta.
 */
export async function avisosPorFechar(limite = 200): Promise<AvisoDoAssistente[]> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT id, chave, especie, telefone, pedidoId, negociacaoId, texto,
            enviadoEm, toques, ultimoToqueEm, fechadoEm, fechadoPorque
       FROM assistenteAvisos
      WHERE fechadoEm IS NULL
      ORDER BY id ASC
      LIMIT ${Math.max(1, Math.min(500, Math.floor(limite)))}`,
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.map(linhaDoAviso);
}

/** O que o assistente andou a fazer — a lista do separador dele no painel. */
export async function avisosDoAssistente(limite = 60): Promise<AvisoDoAssistente[]> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT id, chave, especie, telefone, pedidoId, negociacaoId, texto,
            enviadoEm, toques, ultimoToqueEm, fechadoEm, fechadoPorque
       FROM assistenteAvisos
      ORDER BY id DESC
      LIMIT ${Math.max(1, Math.min(200, Math.floor(limite)))}`,
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.map(linhaDoAviso);
}

/**
 * Fecha os avisos a que o cliente já respondeu.
 *
 * Uma consulta só, e do lado da base: "existe mensagem DELE mais recente do
 * que o último contacto nosso?". Fazê-lo em código obrigava a ir buscar as
 * mensagens de cada número, uma viagem por aviso.
 *
 * Devolve quantos fechou, porque um cron que não diz o que fez é um cron que
 * ninguém sabe se correu.
 */
export async function fecharAvisosComResposta(): Promise<number> {
  await ensureAssistenteTables();
  await ensureWhatsappMensagensTable();
  const pool = await getPool();
  if (!pool) return 0;
  const [r] = (await pool.execute(
    `UPDATE assistenteAvisos a
        SET a.fechadoEm = NOW(), a.fechadoPorque = 'respondeu'
      WHERE a.fechadoEm IS NULL
        AND EXISTS (
          SELECT 1 FROM whatsappMensagens m
           WHERE m.criadoEm > NOW() - INTERVAL 30 DAY
             AND m.criadoEm > COALESCE(a.ultimoToqueEm, a.enviadoEm)
             AND m.direccao = 'in'
             AND RIGHT(m.telefone, 9) = RIGHT(a.telefone, 9)
        )`,
  )) as [{ affectedRows: number }, unknown];
  return Number(r.affectedRows ?? 0);
}

/**
 * Limpeza. E APAGAR AQUI LIBERTA A CHAVE ÚNICA — é por isso que é selectivo.
 *
 * Cada linha desta tabela é a prova de que uma novidade já foi contada. Apagar
 * uma linha devolve o direito de contar outra vez a mesma coisa ao mesmo
 * cliente. O que impede isso de acontecer é a janela dos sete dias
 * (`DIAS_DE_NOVIDADE`) — passado esse prazo a transição deixa de ser novidade
 * e o assistente já não a anuncia, mesmo sem a linha lá estar.
 *
 * Ainda assim: só se apagam as FECHADAS, que são as que já não estão à espera
 * de nada. Uma linha aberta de há muito tempo é uma conversa que ficou por
 * resolver, e essa vale a pena ver antes de desaparecer — por isso só sai aos
 * seis meses, quando já não há ninguém que se lembre dela.
 */
export async function limparAvisosVelhos(): Promise<number> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return 0;
  const [r] = (await pool.execute(
    `DELETE FROM assistenteAvisos
      WHERE (fechadoEm IS NOT NULL AND enviadoEm < NOW() - INTERVAL 60 DAY)
         OR enviadoEm < NOW() - INTERVAL 180 DAY
      LIMIT 300`,
  )) as [{ affectedRows: number }, unknown];
  return Number(r.affectedRows ?? 0);
}

export type PedidoParaOAssistente = {
  id: number;
  contactName: string | null;
  contactPhone: string | null;
  /** d102 (e): quem tem email já recebe a confirmação e a avaliação por lá. Opcional para os testes antigos. */
  contactEmail?: string | null;
  serviceType: string | null;
  status: string | null;
  createdAt: Date;
  dataAgendada: Date | null;
  /** Pelo trabalho todo ou por carga. Opcional só para os testes antigos. */
  baseDoPreco?: string | null;
  negociacoes: Array<{
    id: number;
    estado: string;
    valorAcordado: string | null;
    propostasJson: string | null;
    execucaoEnviadaEm: Date | null;
    /**
     * A prova do «está feito» (26-10-2026): sem fotografias o assistente não
     * conta ao cliente que chegaram, nem lhe promete o prazo — confirma um
     * colega. Opcional só para os testes que montam pedidos à mão.
     */
    provaJson?: string | null;
    confirmadoEm: Date | null;
    pagoEm: Date | null;
    /** d186: o cliente disse que pagou ao parceiro, ou declarou o pagamento ao confirmar — o trabalho está pago. */
    clienteDisseQuePagouEm?: Date | null;
    pagamentoDeclaradoEm?: Date | null;
    dataCombinada: Date | null;
    avaliadoEm: Date | null;
    profissionalNome: string;
    regimeIva: string | null;
    actualizadaEm: Date;
    /*
     * As taxas e a forma com que ESTA negociação nasceu. A consulta já as lia
     * e deitava-as fora: o assistente dizia ao cliente um preço feito com as
     * de origem. Opcionais só para os testes que montam pedidos à mão.
     */
    taxaCliente?: string | number | null;
    taxaProfissional?: string | number | null;
    /** d163: quando foi contratada / atribuída — decidem a fatura única (`taxasDaNegociacao`). */
    contratadaEm?: Date | string | null;
    atribuidaEm?: Date | string | null;
    formaDePagamento?: string | null;
    /**
     * Quando a negociação abriu — decide o modelo do preço (01-10-2026): com
     * IVA incluído desde `IVA_INCLUIDO_DESDE`. Opcional só para os testes
     * que montam pedidos à mão (sem ela, o modelo de antes).
     */
    criadaEm?: Date | null;
    /** Trabalho CLYON (valor fixo) — fica no modelo antigo (d10). */
    ofertaClyon?: string | null;
    /**
     * d10: segue o modelo de 15-11-2026 (o cliente paga ao parceiro)? Posto pelo
     * assistente antes de falar (`segueONovoModelo`); sem ele, o de antes.
     */
    noNovoModelo?: boolean;
    /** d5 (21-11): os dados de pagamento do parceiro por confirmar — a Vitória não manda procurar o IBAN no pedido. Posto por `marcarONovoModelo`. */
    dadosPorConfirmar?: boolean;
    /**
     * d17: o regime congelado ao contratar e a confirmação do perfil — o total
     * do modelo novo depende deles (`totalAoClienteDaNegociacao`). Opcionais
     * só para os testes que montam pedidos à mão.
     */
    regimeDoProfissional?: string | null;
    regimeIvaConfirmadoEm?: Date | string | null;
  }>;
};

/**
 * Os pedidos que o assistente tem de olhar em cada passagem.
 *
 * SÓ OS QUE TÊM TELEFONE, porque é por aí que ele fala, e só os dos últimos
 * quatro meses: um pedido de Fevereiro não tem novidades para dar em Setembro,
 * e varrer a tabela inteira de dez em dez minutos contra um pool de cinco
 * ligações era a melhor forma de pôr o painel lento outra vez.
 *
 * Os pedidos SEM negociações vêm também — é neles que se vê a falta de
 * propostas, que é um problema de oferta e não de conversa.
 */
export async function pedidosParaOAssistente(limite = 120): Promise<PedidoParaOAssistente[]> {
  await ensureSimulatorOrdersTable();
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return [];

  const [pedidos] = (await pool.execute(
    `SELECT o.id, o.contactName, o.contactPhone, o.contactEmail, o.serviceType, o.status,
            o.createdAt, o.dataAgendada, o.baseDoPreco
       FROM simulatorOrders o
      WHERE o.contactPhone IS NOT NULL AND TRIM(o.contactPhone) <> ''
        AND o.createdAt > NOW() - INTERVAL 120 DAY
        AND (o.status IS NULL OR o.status NOT IN ('cancelado','rejeitado','arquivado'))
        -- Os trabalhos CLYON de valor fixo: o cliente fala com a CLYON, e o
        -- dono decidiu que nao leva mensagens automaticas (02-10-2026). So o
        -- aviso da data, que tem passagem propria.
        AND o.valorFixoClyon IS NULL
        -- O valor único (d39, 15-11-2026): o cliente fala com a CLYON, e as
        -- propostas (com os nomes) não lhe são anunciadas.
        AND o.valorUnicoCliente IS NULL
      ORDER BY o.createdAt DESC
      LIMIT ${Math.max(1, Math.min(500, Math.floor(limite)))}`,
  )) as [Array<Record<string, unknown>>, unknown];

  if (pedidos.length === 0) return [];
  const ids = pedidos.map((p) => Number(p.id));

  const [negs] = (await pool.execute(
    `SELECT n.id, n.pedidoId, n.estado, n.valorAcordado, n.propostasJson,
            n.taxaCliente, n.taxaProfissional, n.contratadaEm, n.atribuidaEm, n.formaDePagamento, n.acrescimoPagamento,
            n.execucaoEnviadaEm, n.provaJson, n.confirmadoEm, n.pagoEm, n.dataCombinada, n.avaliadoEm,
            n.clienteDisseQuePagouEm, n.pagamentoDeclaradoEm,
            n.updatedAt AS actualizadaEm, n.createdAt AS criadaEm, n.ofertaClyon,
            n.regimeDoProfissional,
            p.name AS profissionalNome, p.regimeIva, p.regimeIvaConfirmadoEm
       FROM negociacoes n
       JOIN providers p ON p.id = n.providerId
      WHERE n.pedidoId IN (${ids.map(() => "?").join(",")})`,
    ids,
  )) as [Array<Record<string, unknown>>, unknown];

  const porPedido = new Map<number, PedidoParaOAssistente["negociacoes"]>();
  for (const n of negs) {
    const k = Number(n.pedidoId);
    if (!porPedido.has(k)) porPedido.set(k, []);
    porPedido.get(k)!.push({
      id: Number(n.id),
      estado: String(n.estado),
      valorAcordado: n.valorAcordado == null ? null : String(n.valorAcordado),
      propostasJson: n.propostasJson == null ? null : String(n.propostasJson),
      execucaoEnviadaEm: (n.execucaoEnviadaEm as Date) ?? null,
      provaJson: n.provaJson == null ? null : String(n.provaJson),
      confirmadoEm: (n.confirmadoEm as Date) ?? null,
      pagoEm: (n.pagoEm as Date) ?? null,
      clienteDisseQuePagouEm: (n.clienteDisseQuePagouEm as Date) ?? null,
      pagamentoDeclaradoEm: (n.pagamentoDeclaradoEm as Date) ?? null,
      dataCombinada: (n.dataCombinada as Date) ?? null,
      avaliadoEm: (n.avaliadoEm as Date) ?? null,
      profissionalNome: String(n.profissionalNome ?? ""),
      regimeIva: n.regimeIva == null ? null : String(n.regimeIva),
      actualizadaEm: (n.actualizadaEm as Date) ?? new Date(0),
      criadaEm: (n.criadaEm as Date) ?? null,
      taxaCliente: (n.taxaCliente as string | number | null) ?? null,
      taxaProfissional: (n.taxaProfissional as string | number | null) ?? null,
      contratadaEm: (n.contratadaEm as Date | string | null) ?? null,
      atribuidaEm: (n.atribuidaEm as Date | string | null) ?? null,
      formaDePagamento: n.formaDePagamento == null ? null : String(n.formaDePagamento),
      ofertaClyon: n.ofertaClyon == null ? null : String(n.ofertaClyon),
      regimeDoProfissional: n.regimeDoProfissional == null ? null : String(n.regimeDoProfissional),
      regimeIvaConfirmadoEm: (n.regimeIvaConfirmadoEm as Date | string | null) ?? null,
    });
  }

  return pedidos.map((p) => ({
    id: Number(p.id),
    contactName: (p.contactName as string) ?? null,
    contactPhone: (p.contactPhone as string) ?? null,
    contactEmail: (p.contactEmail as string) ?? null,
    serviceType: (p.serviceType as string) ?? null,
    status: (p.status as string) ?? null,
    createdAt: p.createdAt as Date,
    dataAgendada: (p.dataAgendada as Date) ?? null,
    baseDoPreco: (p.baseDoPreco as string) ?? null,
    negociacoes: porPedido.get(Number(p.id)) ?? [],
  }));
}

/* ────────────────────────────────────────────────────────────────────────────
 * O "NÃO ERA ISTO" — desfazer um fecho do assistente, durante 24 horas.
 *
 * Marcar um negócio como aceite liberta um compromisso de centenas de euros
 * entre duas pessoas, e quem interpretou a frase do cliente foi um modelo de
 * linguagem. Não basta escrever no histórico que foi o assistente: tem de
 * haver caminho de volta enquanto o erro ainda é recente.
 *
 * VINTE E QUATRO HORAS, e não para sempre. Passado um dia, o profissional já
 * organizou o dia dele à volta do trabalho, e desfazer deixa de ser uma
 * correcção para passar a ser um segundo estrago. A partir daí resolve-se
 * falando com as duas pessoas, que é como se resolve mesmo.
 *
 * DESFAZER ENTREGA A CONVERSA A UMA PESSOA. Quem desfez vai ter de falar com o
 * cliente, e deixar o assistente a mandar mensagens por cima disso seria
 * exactamente o erro a repetir-se.
 * ──────────────────────────────────────────────────────────────────────────── */

export const HORAS_PARA_DESFAZER = 24;

/** Uma negociação que morreu com o fecho, e o estado exacto em que estava. */
export type NegociacaoEncerrada = { id: number; estado: string };

export type RetratoDoFecho = {
  pedidoId: number;
  negociacaoId: number;
  /** Como estava a negociação ANTES do fecho. */
  estadoAntes: string;
  propostasAntes: string | null;
  valorAntes: number | null;
  /**
   * As que morreram por causa deste fecho, e que voltam com ele — cada uma
   * COM O ESTADO QUE TINHA.
   *
   * Guardar só os números e repô-las todas como "aberta" achatava a diferença
   * entre uma negociação onde ninguém tinha proposto nada e outra onde o
   * profissional já tinha aceitado e faltava o cliente fechar. A segunda
   * voltaria a pedir ao cliente uma decisão que ele já tinha tomado.
   */
  encerradas: NegociacaoEncerrada[];
};

export async function guardarDesfazerDoAviso(id: number, retrato: RetratoDoFecho): Promise<void> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return;
  await pool
    .execute("UPDATE assistenteAvisos SET desfazerJson = ? WHERE id = ?", [
      JSON.stringify(retrato),
      id,
    ])
    .catch(() => {});
}

export type FechoDesfazivel = {
  id: number;
  enviadoEm: string;
  retrato: RetratoDoFecho;
  /** Ainda dá para desfazer, ou já passaram as 24 horas? */
  aTempo: boolean;
};

/**
 * Os fechos do assistente que ainda estão dentro da janela de arrependimento.
 *
 * UM RELÓGIO SÓ, E É O DA BASE. `enviadoEm` é escrito pelo `CURRENT_TIMESTAMP`
 * do MySQL; compará-lo com o `Date.now()` do Node é misturar dois relógios que
 * podem estar em fusos diferentes — o Railway em UTC, a Vercel em UTC, e a
 * ligação sem `timezone` declarada. Uma hora de diferença transformava a janela
 * de 24 horas em 23 ou 25, e a de 25 é a que deixa desfazer o que já não devia.
 * Por isso quem responde "ainda dá?" é o próprio MySQL.
 */
export async function fechosDesfaziveis(): Promise<FechoDesfazivel[]> {
  await ensureAssistenteTables();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT id, enviadoEm, desfazerJson,
            (enviadoEm > NOW() - INTERVAL ${HORAS_PARA_DESFAZER} HOUR) AS aTempo
       FROM assistenteAvisos
      WHERE desfazerJson IS NOT NULL
        AND enviadoEm > NOW() - INTERVAL ${HORAS_PARA_DESFAZER * 2} HOUR
      ORDER BY id DESC
      LIMIT 30`,
  )) as [Array<Record<string, unknown>>, unknown];

  const lista: FechoDesfazivel[] = [];
  for (const r of rows) {
    let retrato: RetratoDoFecho | null = null;
    try {
      const lido = JSON.parse(String(r.desfazerJson)) as RetratoDoFecho;
      /*
       * As linhas antigas guardavam `encerradas` como uma lista de números.
       * Lê-se na mesma — repostas como "aberta", que era o comportamento
       * dessas — em vez de se deitar fora um desfazer que ainda vale.
       */
      const cruas = (lido as unknown as { encerradas?: unknown }).encerradas;
      lido.encerradas = Array.isArray(cruas)
        ? cruas.map((e) =>
            typeof e === "number" ? { id: e, estado: "aberta" } : (e as NegociacaoEncerrada),
          )
        : [];
      retrato = lido;
    } catch {
      retrato = null;
    }
    if (!retrato) continue;
    lista.push({
      id: Number(r.id),
      enviadoEm: String(r.enviadoEm),
      retrato,
      aTempo: Number(r.aTempo) === 1,
    });
  }
  return lista;
}

/**
 * Põe tudo como estava. Devolve o que fez, ou a razão de não ter feito.
 *
 * O retrato é a única fonte do que ESTAVA: repor "o que devia lá estar" a
 * partir do estado de agora seria adivinhar, e adivinhar sobre dinheiro é o
 * que se está a tentar corrigir. Mas o estado de AGORA manda sobre se se pode
 * desfazer de todo — ver o guarda logo a seguir.
 *
 * TUDO NUMA TRANSACÇÃO. São quatro escritas, e um desfazer que corra metade é
 * pior do que um que não corra nenhuma: ficava uma negociação aberta com as
 * irmãs mortas, ou o contrário, e ninguém saberia qual das duas metades tinha
 * passado.
 */
export async function desfazerFechoDoAssistente(
  avisoId: number,
): Promise<{ ok: true; pedidoId: number; repostas: number } | { ok: false; erro: string }> {
  const lista = await fechosDesfaziveis();
  const alvo = lista.find((f) => f.id === avisoId);
  if (!alvo) return { ok: false, erro: "Esse fecho já não está na lista." };
  if (!alvo.aTempo) {
    return {
      ok: false,
      erro: `Passaram mais de ${HORAS_PARA_DESFAZER} horas. A partir daqui fale com as duas pessoas.`,
    };
  }

  const pool = await getPool();
  if (!pool) return { ok: false, erro: "Base de dados indisponível." };
  const r = alvo.retrato;

  /*
   * O TRABALHO JÁ ANDOU? ENTÃO NÃO SE DESFAZ.
   *
   * Se o profissional já enviou a prova, se o cliente já confirmou, ou se o
   * dinheiro já foi levantado, desfazer não é uma correcção: é apagar um
   * trabalho feito. A negociação voltaria a "aberta" com o valor acordado a
   * NULL, e o profissional via a carteira dele encolher por causa de um botão
   * do backoffice. Vinte e quatro horas chegam para dar por um engano; o que
   * não chega é para o desfazer depois de alguém ter ido lá a casa.
   */
  const [estadoAgora] = (await pool.execute(
    `SELECT estado, execucaoEnviadaEm, confirmadoEm, pagoEm
       FROM negociacoes WHERE id = ? LIMIT 1`,
    [r.negociacaoId],
  )) as [Array<Record<string, unknown>>, unknown];
  const n = estadoAgora[0];
  if (!n) return { ok: false, erro: "Essa negociação já não existe." };
  if (n.execucaoEnviadaEm != null || n.confirmadoEm != null || n.pagoEm != null) {
    return {
      ok: false,
      erro:
        "O trabalho já avançou (há prova enviada, confirmação ou pagamento). " +
        "Desfazer aqui apagava trabalho feito — fale com as duas pessoas.",
    };
  }
  if (n.estado !== "acordada") {
    return {
      ok: false,
      erro: `Esta negociação já não está fechada (está "${String(n.estado)}"). Não há fecho para desfazer.`,
    };
  }

  const conn = await pool.getConnection();
  let repostas = 0;
  try {
    await conn.beginTransaction();

    await conn.execute(
      "UPDATE negociacoes SET estado = ?, valorAcordado = ?, propostasJson = ? WHERE id = ?",
      [r.estadoAntes, r.valorAntes, r.propostasAntes, r.negociacaoId],
    );

    for (const e of r.encerradas) {
      const id = Number(e?.id);
      if (!Number.isInteger(id) || id <= 0) continue;
      const [res] = (await conn.execute(
        "UPDATE negociacoes SET estado = ? WHERE id = ? AND estado = 'morta'",
        [e.estado || "aberta", id],
      )) as [{ affectedRows: number }, unknown];
      repostas += Number(res.affectedRows ?? 0);
    }

    // A marca sai: um fecho desfeito não se desfaz outra vez.
    await conn.execute(
      "UPDATE assistenteAvisos SET desfazerJson = NULL, fechadoEm = NOW(), fechadoPorque = 'desfeito' WHERE id = ?",
      [avisoId],
    );

    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    console.error("[assistente] desfazer falhou:", e instanceof Error ? e.message : e);
    return { ok: false, erro: "Não foi possível desfazer. Nada foi alterado." };
  } finally {
    conn.release();
  }

  await registarSemFalhar({
    acontecimento: "negociacao_encerrada",
    pedidoId: r.pedidoId,
    negociacaoId: r.negociacaoId,
    autorTipo: "clyon",
    autorNome: "desfazer",
    estadoAntes: "acordada",
    estadoDepois: r.estadoAntes,
    resumo:
      `Fecho do assistente desfeito no backoffice. ` +
      (repostas > 0 ? `${repostas} negociação(ões) reposta(s).` : "Sem outras para repor."),
  });

  // Quem desfez vai ter de falar com o cliente. O assistente cala-se aí.
  const telefone = await telefoneDoPedido(r.pedidoId);
  if (telefone) {
    await interromperNumeroWhatsApp(telefone, "Fecho desfeito - fale com o cliente", "pessoa").catch(() => {});
  }

  return { ok: true, pedidoId: r.pedidoId, repostas };
}


async function telefoneDoPedido(pedidoId: number): Promise<string | null> {
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    "SELECT contactPhone FROM simulatorOrders WHERE id = ? LIMIT 1",
    [pedidoId],
  )) as [Array<{ contactPhone: string | null }>, unknown];
  return rows[0]?.contactPhone ?? null;
}

/**
 * A CATEGORIA DE CADA PEDIDO — uma consulta para a lista toda.
 *
 * "O assistente deve ter categorias mais robustas para gerir os pedidos e
 * marcar tudo bem organizado." — 12-09-2026.
 *
 * A regra vive em `assistente-categorias.ts` e é pura; o que falta é dar-lhe
 * as negociações. Uma consulta por pedido punha trinta viagens ao Railway para
 * desenhar uma tabela, contra um pool de cinco ligações — que é exactamente a
 * doença que o painel acabou de deixar de ter. Uma só, com `IN`, e o
 * agrupamento faz-se aqui.
 *
 * Devolve um mapa por id. Um pedido sem linha no mapa é um pedido sem
 * negociações, e quem lê trata-o como tal.
 *
 * d123 na lista antiga (26-11-2026): com `etiquetas`, põe nele a etiqueta da
 * fase quando as propostas ainda não foram ao cliente («Propostas por enviar»),
 * pela mesma regra da Mesa (`etiquetaDasPropostasPorEnviar`).
 */
export async function categoriasDosPedidos(
  ids: number[],
  etiquetas?: Record<number, string>,
  agora: Date = new Date(),
): Promise<Record<number, string>> {
  const limpos = ids.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0);
  if (limpos.length === 0) return {};
  await ensureNegociacoesTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return {};

  const { categoriaDoPedido } = await import("@/lib/assistente-categorias");
  const { etiquetaDasPropostasPorEnviar } = await import("@/lib/do-nosso-lado");

  const [linhas] = (await pool.execute(
    `SELECT o.id, o.status, o.contactEmail, o.propostaEnviadaEm,
            COALESCE(
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemPedido')),
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$._source')),
              JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.source'))
            ) AS origem,
            n.estado, n.propostasJson, n.execucaoEnviadaEm, n.confirmadoEm, n.pagoEm,
            n.updatedAt AS actualizadaEm
       FROM simulatorOrders o
       LEFT JOIN negociacoes n ON n.pedidoId = o.id
      WHERE o.id IN (${limpos.map(() => "?").join(",")})`,
    limpos,
  )) as [Array<Record<string, unknown>>, unknown];

  const porPedido = new Map<
    number,
    { status: string | null; origem: string | null; contactEmail: string | null; propostaEnviadaEm: Date | null; negociacoes: any[] }
  >();
  for (const l of linhas) {
    const id = Number(l.id);
    if (!porPedido.has(id)) {
      porPedido.set(id, {
        status: (l.status as string) ?? null,
        origem: (l.origem as string) ?? null,
        contactEmail: (l.contactEmail as string) ?? null,
        propostaEnviadaEm: (l.propostaEnviadaEm as Date) ?? null,
        negociacoes: [],
      });
    }
    // O LEFT JOIN devolve uma linha com as colunas da negociação a null quando
    // o pedido não tem nenhuma. Essa linha não é uma negociação vazia — é a
    // ausência delas, e contá-la punha um pedido por distribuir a parecer que
    // tinha uma negociação em estado nenhum.
    if (l.estado == null) continue;
    porPedido.get(id)!.negociacoes.push({
      estado: String(l.estado),
      propostasJson: l.propostasJson == null ? null : String(l.propostasJson),
      execucaoEnviadaEm: (l.execucaoEnviadaEm as Date) ?? null,
      confirmadoEm: (l.confirmadoEm as Date) ?? null,
      pagoEm: (l.pagoEm as Date) ?? null,
      actualizadaEm: (l.actualizadaEm as Date) ?? null,
    });
  }

  const r: Record<number, string> = {};
  for (const [id, p] of porPedido) {
    r[id] = categoriaDoPedido(p);
    if (etiquetas) {
      const e = etiquetaDasPropostasPorEnviar(r[id], { id, ...p } as never, agora);
      if (e) etiquetas[id] = e;
    }
  }
  return r;
}

/* ────────────────────────────────────────────────────────────────────────────
 * A CAIXA DE ENTRADA DO SUPORTE — os pedidos que têm conversa lá dentro.
 *
 * "Hoje recebi uma mensagem vinda de uma cliente com dúvida no seu pedido, mas
 * ela ficou presa ao pedido e agora não sei qual era." — 13-09-2026.
 *
 * Era literal. Uma resposta de cliente é gravada como uma linha no
 * `historyJson` do pedido — e não havia consulta nenhuma, em lado nenhum, que
 * procurasse essas linhas. Para encontrar a mensagem dela era preciso abrir os
 * pedidos um a um.
 *
 * O `LIKE` sobre o JSON não é bonito e é o caminho certo aqui: a alternativa
 * era uma tabela de mensagens e uma migração do histórico todo, para resolver
 * um ecrã. A consulta está apertada dos dois lados — só os últimos seis meses,
 * e com tecto — e o `historyJson` é lido uma vez por pedido, não por mensagem.
 * ──────────────────────────────────────────────────────────────────────────── */

export type PedidoComConversa = {
  id: number;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  serviceType: string | null;
  historyJson: string | null;
  updatedAt: Date | null;
};

export async function pedidosComConversa(limite = 120): Promise<PedidoComConversa[]> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];

  /*
   * As três marcas são os `type` que `conversas-de-suporte` reconhece. Escritas
   * aqui à letra porque um `IN` não atravessa um LONGTEXT — e se alguém
   * acrescentar um quarto tipo lá, tem de o acrescentar aqui: é por isso que o
   * teste compara as duas listas.
   */
  const [rows] = (await pool.execute(
    `SELECT id, contactName, contactEmail, contactPhone, serviceType, historyJson, updatedAt
       FROM simulatorOrders
      WHERE historyJson IS NOT NULL
        AND createdAt > NOW() - INTERVAL 180 DAY
        AND (historyJson LIKE '%"client_reply"%'
          OR historyJson LIKE '%"info_requested"%'
          OR historyJson LIKE '%"message_to_client"%')
      ORDER BY updatedAt DESC
      LIMIT ${Math.max(1, Math.min(400, Math.floor(limite)))}`,
  )) as [Array<Record<string, unknown>>, unknown];

  return rows.map((r) => ({
    id: Number(r.id),
    contactName: (r.contactName as string) ?? null,
    contactEmail: (r.contactEmail as string) ?? null,
    contactPhone: (r.contactPhone as string) ?? null,
    serviceType: (r.serviceType as string) ?? null,
    historyJson: (r.historyJson as string) ?? null,
    updatedAt: (r.updatedAt as Date) ?? null,
  }));
}

/**
 * Um pedido de ajuda da plataforma, pelo id — para responder a um sem ler 200.
 */
export async function ajudaPorId(id: number): Promise<PedidoDeAjudaNaBase | undefined> {
  await ensureAjudaTable();
  const pool = await getPool();
  if (!pool) return undefined;
  const [rows] = (await pool.execute(
    "SELECT * FROM pedidosDeAjuda WHERE id = ? LIMIT 1",
    [id],
  )) as [PedidoDeAjudaNaBase[], unknown];
  return rows[0];
}

/**
 * Os fios recentes do WhatsApp, de uma só vez.
 *
 * A caixa de entrada precisa do FIO de cada número, não da última linha. Pedir
 * primeiro a lista dos números e depois um fio de cada vez são quarenta idas à
 * base por cada abertura do ecrã, numa ligação de cinco — e o ecrã abre-se
 * muitas vezes por dia.
 *
 * Aqui traz-se um bloco das mensagens mais recentes e agrupa-se em memória. O
 * corte é pelo NÚMERO DE MENSAGENS e não por número de conversas: uma conversa
 * comprida pode empurrar as outras para fora do bloco, e nesse caso o que fica
 * de fora é sempre o mais antigo — que é o que se quer perder primeiro.
 *
 * AS ARQUIVADAS NÃO VÊM. Arquivar é o gesto de dar uma conversa por tratada, e
 * uma caixa de entrada nova que as fizesse voltar todas desfazia meses de
 * arrumação no primeiro dia. Continuam onde sempre estiveram — no painel do
 * WhatsApp, que sabe mostrá-las.
 */
export async function fiosRecentesWhatsApp(
  limiteMensagens = 500,
): Promise<Array<{ telefone: string; mensagens: Array<{ direccao: string; texto: string; criadoEm: string }> }>> {
  await ensureWhatsappMensagensTable();
  const pool = await getPool();
  if (!pool) return [];

  const arrumadas = new Set(
    (await listarConversasArquivadasWhatsApp().catch(() => []))
      .map((a) => String(a.telefone).replace(/\D/g, "").slice(-9))
      .filter(Boolean),
  );
  const [rows] = (await pool.execute(
    `SELECT telefone, direccao, texto, criadoEm FROM whatsappMensagens
      ORDER BY id DESC
      LIMIT ${Math.max(1, Math.min(2000, Math.floor(limiteMensagens)))}`,
  )) as [Array<{ telefone: string; direccao: string; texto: string; criadoEm: string }>, unknown];

  /*
   * Agrupa-se pelos ÚLTIMOS NOVE DÍGITOS, e não pelo número como está escrito.
   * O mesmo telemóvel entra às vezes com indicativo e outras sem — agrupar
   * pelo texto do número partia a conversa de uma pessoa em duas, cada uma com
   * metade do que foi dito. É o mesmo critério de `mensagensDoNumeroWhatsApp`.
   *
   * As linhas vêm da mais nova para a mais velha; cada fio é invertido no fim
   * para se ler de cima para baixo, como numa conversa.
   */
  const porNumero = new Map<
    string,
    { telefone: string; mensagens: Array<{ direccao: string; texto: string; criadoEm: string }> }
  >();
  for (const r of rows) {
    const chave = String(r.telefone).replace(/\D/g, "").slice(-9);
    if (!chave || arrumadas.has(chave)) continue;
    const m = { direccao: r.direccao, texto: r.texto, criadoEm: String(r.criadoEm) };
    const fio = porNumero.get(chave);
    // O primeiro a chegar é o mais recente: é esse o número que se mostra.
    if (fio) fio.mensagens.push(m);
    else porNumero.set(chave, { telefone: r.telefone, mensagens: [m] });
  }
  return [...porNumero.values()].map((f) => ({
    telefone: f.telefone,
    mensagens: f.mensagens.reverse(),
  }));
}

/* ────────────────────────────────────────────────────────────────────────────
 * A LÍNGUA DE CADA NÚMERO.
 *
 * "O bot devia adaptar a língua do cliente, ele está a ignorar que o cliente
 * não sabe português." — 14-09-2026.
 *
 * Uma linha por telemóvel, e só quando NÃO é português: o português é o padrão
 * e não precisa de ser escrito. Assim a tabela tem o tamanho do problema — os
 * estrangeiros — e não o tamanho da lista de clientes.
 *
 * A decisão é do `lingua-do-cliente`, que não fala com ninguém. Aqui só se
 * guarda o que ele deu por evidente.
 * ──────────────────────────────────────────────────────────────────────────── */

let linguasWhatsAppReady = false;
async function ensureWhatsappLinguasTable() {
  if (linguasWhatsAppReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS whatsappLinguas (
      telefone   VARCHAR(32) NOT NULL PRIMARY KEY,
      lingua     VARCHAR(8)  NOT NULL,
      criadoEm   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      alteradoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  linguasWhatsAppReady = true;
}

/** A língua guardada para um número, ou null — e null quer dizer português. */
export async function linguaDoNumero(telefone: string): Promise<Lingua | null> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return null;
  try {
    await ensureWhatsappLinguasTable();
    const pool = await getPool();
    if (!pool) return null;
    const [rows] = (await pool.execute(
      "SELECT lingua FROM whatsappLinguas WHERE RIGHT(telefone, 9) = RIGHT(?, 9) LIMIT 1",
      [digitos],
    )) as [Array<{ lingua: string }>, unknown];
    const lida = rows[0]?.lingua;
    return linguaValida(lida) ? lida : null;
  } catch {
    /*
     * Falhar a ler a língua escreve em português, que é o comportamento de
     * sempre. Nunca pode impedir a mensagem de sair.
     */
    return null;
  }
}

/**
 * Guardar a língua de um número — e NUNCA voltar atrás sozinho.
 *
 * Uma pessoa que escreve em inglês manda «ok» e «sim» pelo meio, como toda a
 * gente. Se cada mensagem pudesse redecidir, um «sim» a meio da conversa
 * devolvia-a ao português e a seguinte voltava ao inglês — o assistente a
 * mudar de língua de balão para balão. Escreve-se uma vez e fica.
 */
export async function guardarLinguaDoNumero(telefone: string, lingua: Lingua): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return;
  await ensureWhatsappLinguasTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    "INSERT IGNORE INTO whatsappLinguas (telefone, lingua) VALUES (?, ?)",
    [digitos, lingua],
  );
}

/** Do painel: corrigir à mão o que a detecção não apanhou, ou apanhou mal. */
export async function porLinguaDoNumero(telefone: string, lingua: Lingua | null): Promise<void> {
  const digitos = soDigitos(telefone);
  if (digitos.length < 9) return;
  await ensureWhatsappLinguasTable();
  const pool = await getPool();
  if (!pool) return;
  if (!lingua || lingua === "pt") {
    // Voltar ao português é APAGAR a linha, e não escrever "pt": o padrão vive
    // na ausência, e uma linha a dizer "pt" é uma linha que alguém lê ao contrário.
    await pool.execute("DELETE FROM whatsappLinguas WHERE RIGHT(telefone, 9) = RIGHT(?, 9)", [
      digitos,
    ]);
    return;
  }
  await pool.execute(
    `INSERT INTO whatsappLinguas (telefone, lingua) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE lingua = VALUES(lingua)`,
    [digitos, lingua],
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * AS CONFIGURAÇÕES DO ASSISTENTE — as que não são um sim/não.
 *
 * "Quero adicionar configurações para o assistente, A PRIMEIRA será tempo de
 * resposta." — 14-09-2026.
 *
 * «A primeira» é a palavra que desenha esta tabela. Uma coluna por definição
 * obrigava a uma migração por cada ideia; chave e valor em texto aguentam as
 * que vierem sem tocar no esquema. O preço é a validação passar a ser de quem
 * lê — e é por isso que cada leitura tem a sua função com o seu tipo, em vez
 * de andar por aí um `string | null` que cada sítio interpreta à sua maneira.
 *
 * Os interruptores ficam onde estão: são sete booleanos com uma tabela feita
 * para eles, e enfiá-los aqui como "sim"/"nao" era perder o tipo para ganhar
 * uma tabela a menos.
 * ──────────────────────────────────────────────────────────────────────────── */

let configuracoesDoAssistenteReady = false;
async function ensureConfiguracoesDoAssistente() {
  if (configuracoesDoAssistenteReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS assistenteConfiguracoes (
      chave         VARCHAR(40) NOT NULL PRIMARY KEY,
      valor         VARCHAR(200) NOT NULL,
      actualizadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      porQuem       VARCHAR(120) NULL DEFAULT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  configuracoesDoAssistenteReady = true;
}

export async function configuracaoDoAssistente(chave: string): Promise<string | null> {
  try {
    await ensureConfiguracoesDoAssistente();
    const pool = await getPool();
    if (!pool) return null;
    const [rows] = (await pool.execute(
      "SELECT valor FROM assistenteConfiguracoes WHERE chave = ? LIMIT 1",
      [chave],
    )) as [Array<{ valor: string }>, unknown];
    return rows[0]?.valor ?? null;
  } catch (e) {
    // Falhar a ler uma configuração não pode calar o assistente: quem chama
    // fica com a omissão, que é sempre o comportamento de sempre.
    console.error("[assistente] não li a configuração", chave, e instanceof Error ? e.message : e);
    return null;
  }
}

export async function definirConfiguracaoDoAssistente(
  chave: string,
  valor: string,
  porQuem?: string | null,
): Promise<void> {
  await ensureConfiguracoesDoAssistente();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `INSERT INTO assistenteConfiguracoes (chave, valor, porQuem) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE valor = VALUES(valor), porQuem = VALUES(porQuem)`,
    [chave.slice(0, 40), valor.slice(0, 200), porQuem?.slice(0, 120) ?? null],
  );
  atrasoLembrado = null;
}

/* ────────────────────────────────────────────────────────────────────────────
 * AS CONFIGURAÇÕES DA PLATAFORMA EM TEXTO — 27-10-2026.
 *
 * A primeira: os métodos de pagamento da mensagem de adjudicação
 * (`metodos-de-pagamento.ts`). Não cabem em `simulatorSettings` (o valor é
 * DECIMAL) nem em `assistenteConfiguracoes` (200 caracteres, e é do
 * assistente). Chave e texto, como lá, com quem mudou e quando.
 * ──────────────────────────────────────────────────────────────────────────── */

let plataformaConfiguracoesReady = false;
export async function ensurePlataformaConfiguracoes() {
  if (plataformaConfiguracoesReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS plataformaConfiguracoes (
      chave         VARCHAR(60) NOT NULL PRIMARY KEY,
      valor         TEXT NOT NULL,
      actualizadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      porQuem       VARCHAR(120) NULL DEFAULT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  plataformaConfiguracoesReady = true;
}

/** Os métodos de pagamento da adjudicação, como estão nas Configs — `null` sem texto ou sem base. */
export async function metodosDePagamentoDaAdjudicacao(): Promise<string | null> {
  const { CHAVE_DOS_METODOS_DE_PAGAMENTO, limparMetodosDePagamento } = await import(
    "@/lib/metodos-de-pagamento"
  );
  await ensurePlataformaConfiguracoes();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    "SELECT valor FROM plataformaConfiguracoes WHERE chave = ? LIMIT 1",
    [CHAVE_DOS_METODOS_DE_PAGAMENTO],
  )) as [Array<{ valor: string }>, unknown];
  return limparMetodosDePagamento(rows[0]?.valor ?? null);
}

/** Guardar (ou apagar, com vazio) os métodos de pagamento. Devolve o que ficou. */
export async function guardarMetodosDePagamentoDaAdjudicacao(
  texto: unknown,
  porQuem: string,
): Promise<string | null> {
  const { CHAVE_DOS_METODOS_DE_PAGAMENTO, limparMetodosDePagamento } = await import(
    "@/lib/metodos-de-pagamento"
  );
  const limpo = limparMetodosDePagamento(texto);
  await ensurePlataformaConfiguracoes();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  if (!limpo) {
    await pool.execute("DELETE FROM plataformaConfiguracoes WHERE chave = ?", [CHAVE_DOS_METODOS_DE_PAGAMENTO]);
    return null;
  }
  await pool.execute(
    `INSERT INTO plataformaConfiguracoes (chave, valor, porQuem) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE valor = VALUES(valor), porQuem = VALUES(porQuem)`,
    [CHAVE_DOS_METODOS_DE_PAGAMENTO, limpo, porQuem.slice(0, 120)],
  );
  return limpo;
}

/**
 * A CONTA PARA A TRANSFERÊNCIA BANCÁRIA — 02-11-2026. O IBAN e o titular,
 * escritos pelo administrador nas Configs; nunca no código (repositório
 * público). `null` quando não há, ou quando o que está guardado não confere.
 */
export async function contaDaTransferencia(): Promise<import("@/lib/transferencia-bancaria").ContaDaTransferencia | null> {
  const { CHAVE_DA_CONTA_DA_TRANSFERENCIA, contaLimpa } = await import("@/lib/transferencia-bancaria");
  await ensurePlataformaConfiguracoes();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    "SELECT valor FROM plataformaConfiguracoes WHERE chave = ? LIMIT 1",
    [CHAVE_DA_CONTA_DA_TRANSFERENCIA],
  )) as [Array<{ valor: string }>, unknown];
  return contaLimpa(rows[0]?.valor ?? null);
}

/**
 * Guardar (ou apagar, com IBAN e titular vazios) a conta da transferência.
 * Um IBAN que não confere não se guarda: devolve `{ ok: false }`.
 */
export async function guardarContaDaTransferencia(
  dados: { iban?: unknown; titular?: unknown },
  porQuem: string,
): Promise<{ ok: true; conta: import("@/lib/transferencia-bancaria").ContaDaTransferencia | null } | { ok: false; erro: string }> {
  const { CHAVE_DA_CONTA_DA_TRANSFERENCIA, contaLimpa } = await import("@/lib/transferencia-bancaria");
  await ensurePlataformaConfiguracoes();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const vazio = !String(dados.iban ?? "").trim() && !String(dados.titular ?? "").trim();
  if (vazio) {
    await pool.execute("DELETE FROM plataformaConfiguracoes WHERE chave = ?", [CHAVE_DA_CONTA_DA_TRANSFERENCIA]);
    return { ok: true, conta: null };
  }
  const conta = contaLimpa({ iban: dados.iban, titular: dados.titular });
  if (!conta) return { ok: false, erro: "O IBAN não confere, ou falta o titular." };
  await pool.execute(
    `INSERT INTO plataformaConfiguracoes (chave, valor, porQuem) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE valor = VALUES(valor), porQuem = VALUES(porQuem)`,
    [CHAVE_DA_CONTA_DA_TRANSFERENCIA, JSON.stringify(conta), porQuem.slice(0, 120)],
  );
  return { ok: true, conta };
}

/*
 * O atraso é lido a CADA mensagem que sai. Guardá-lo por um minuto tira essa
 * consulta do caminho da resposta sem custar nada em frescura: mudá-lo no
 * painel apaga a memória, e portanto a mudança vê-se já.
 */
let atrasoLembrado: { valor: number; ate: number } | null = null;

/** Quantos segundos o assistente espera antes de a resposta poder sair. */
export async function atrasoDeRespostaDoAssistente(): Promise<number> {
  const { CHAVE_DO_ATRASO, atrasoGuardado, SEM_ATRASO } = await import(
    "@/lib/assistente-tempo-de-resposta"
  );
  if (atrasoLembrado && atrasoLembrado.ate > Date.now()) return atrasoLembrado.valor;
  try {
    const cru = await configuracaoDoAssistente(CHAVE_DO_ATRASO);
    const valor = cru == null ? SEM_ATRASO : atrasoGuardado(cru);
    atrasoLembrado = { valor, ate: Date.now() + 60_000 };
    return valor;
  } catch {
    return SEM_ATRASO;
  }
}

/**
 * Quantos trabalhos este profissional levou até ao fim.
 *
 * "Quero que deixe esse perfil mais pro, com coisas legais para eles."
 * — 14-09-2026. É o número que ele quer ver: não o que falta preencher, o que
 * já fez. Conta-se o CONFIRMADO pelo cliente, e não o acordado — um trabalho
 * fechado e nunca feito não é um trabalho feito.
 *
 * Falhar devolve zero: o cartão do perfil mostra menos, e nunca um erro.
 */
export async function trabalhosConcluidosDoProfissional(providerId: number): Promise<number> {
  try {
    await ensureNegociacoesTable();
    const pool = await getPool();
    if (!pool) return 0;
    const [rows] = (await pool.execute(
      "SELECT COUNT(*) AS n FROM negociacoes WHERE providerId = ? AND confirmadoEm IS NOT NULL",
      [providerId],
    )) as [Array<{ n: number }>, unknown];
    return Number(rows[0]?.n ?? 0);
  } catch {
    return 0;
  }
}

/**
 * COM OU SEM FACTURA — 21-10-2026, acertado a 22-10-2026. Ver `sem-factura.ts`.
 *
 * Sem factura: as duas taxas juntam-se do lado do profissional (uma vez — as
 * de antes ficam guardadas, para a história). Com factura: só a marca muda —
 * as taxas ficam, e o profissional recebe o mesmo; o IVA vai por cima.
 * Numa negociação fechada e paga pela plataforma, antes de o pagamento do
 * cliente estar registado; depois de se pagar ao profissional, só quando ele
 * recebe o mesmo.
 */
export async function mudarAFacturaDaNegociacao(
  negociacaoId: number,
  semFactura: boolean,
  /**
   * O motivo, já lido por `lerMotivoSemFactura` (25-10-2026, d19): fica com a
   * marca «sem factura»; «com factura» limpa-o (o histórico guarda o de antes).
   */
  motivoSemFactura: string | null = null,
): Promise<
  | { ok: true; pedidoId: number; valor: number; antes: Taxas; depois: Taxas }
  | {
      ok: false;
      porque: "nao_existe" | "nao_fechado" | "em_dinheiro" | "ja_entrou" | "pro_ja_pago" | "ja_esta";
    }
> {
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [linhas] = (await conn.execute(
      `SELECT pedidoId, estado, valorAcordado, taxaCliente, taxaProfissional, contratadaEm, atribuidaEm, formaDePagamento,
              pagoEm, ofertaClyon, semFactura, taxasComFacturaJson
         FROM negociacoes WHERE id = ? LIMIT 1 FOR UPDATE`,
      [negociacaoId],
    )) as [Array<Record<string, unknown>>, unknown];
    const n = linhas[0];
    const recusar = async (porque: "nao_existe" | "nao_fechado" | "em_dinheiro" | "ja_entrou" | "pro_ja_pago" | "ja_esta") => {
      await conn.rollback();
      return { ok: false as const, porque };
    };
    if (!n) return recusar("nao_existe");
    if (n.estado !== "acordada" || n.valorAcordado == null) return recusar("nao_fechado");
    if (lerForma(n.formaDePagamento) === "dinheiro") return recusar("em_dinheiro");
    // O cliente já pagou? (A tabela dos pagamentos pode ainda não existir: então não pagou.)
    try {
      const [pagos] = (await conn.execute(
        "SELECT 1 FROM pagamentos WHERE negociacaoPaga = ? AND pagoEm IS NOT NULL LIMIT 1",
        [negociacaoId],
      )) as [unknown[], unknown];
      if (pagos.length > 0) return recusar("ja_entrou");
    } catch {
      /* sem tabela, sem pagamento */
    }
    /*
     * d205 (03-12-2026): no modelo de 15-11 a taxa paga-se em partes (IVA e taxa,
     * `cobrancasAoProfissional`). Uma parte já marcada como paga prende a fatura,
     * como o pagamento registado — o que ele pagou foi pela conta de antes.
     */
    try {
      const [partes] = (await conn.execute(
        "SELECT 1 FROM cobrancasAoProfissional WHERE negociacaoId = ? AND activa = 1 LIMIT 1",
        [negociacaoId],
      )) as [unknown[], unknown];
      if (partes.length > 0) return recusar("ja_entrou");
    } catch {
      /* sem tabela, sem partes pagas */
    }
    if ((Number(n.semFactura) === 1) === semFactura) return recusar("ja_esta");
    const antes = taxasDaNegociacao(n);
    // Sem factura juntam-se as taxas (se ainda não estão); com factura ficam como estão (22-10-2026).
    const depois: Taxas = semFactura ? taxasSemFactura(antes) : antes;
    const juntou = depois.cliente !== antes.cliente || depois.profissional !== antes.profissional;
    if (n.pagoEm != null && depois.profissional !== antes.profissional) return recusar("pro_ja_pago");
    if (juntou) {
      await conn.execute(
        `UPDATE negociacoes
            SET taxaCliente = ?, taxaProfissional = ?, semFactura = 1, taxasComFacturaJson = ?
          WHERE id = ?`,
        [depois.cliente, depois.profissional, JSON.stringify(antes), negociacaoId],
      );
    } else {
      await conn.execute("UPDATE negociacoes SET semFactura = ? WHERE id = ?", [semFactura ? 1 : 0, negociacaoId]);
    }
    // O motivo vai com a marca, na mesma transacção (25-10-2026, d19).
    await conn.execute("UPDATE negociacoes SET motivoSemFactura = ? WHERE id = ?", [
      semFactura ? motivoSemFactura : null,
      negociacaoId,
    ]);
    await conn.commit();
    return { ok: true, pedidoId: Number(n.pedidoId), valor: Number(n.valorAcordado), antes, depois };
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * AS MARCAÇÕES DE QUEM PODE SER ESCOLHIDO — 21-10-2026. Ver `choques-de-agenda.ts`.
 * Os trabalhos já contratados destes profissionais, não cancelados nem
 * arquivados, com dia de ontem para a frente: o combinado com ele, ou o que o
 * cliente pediu — o mesmo dia que a Agenda desenha.
 */
export async function marcacoesDosProfissionais(providerIds: number[]): Promise<Marcacao[]> {
  const ids = [...new Set(providerIds.filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) return [];
  await ensureNegociacoesTable();
  const pool = await getPool();
  if (!pool) return [];
  const [linhas] = (await pool.execute(
    `SELECT n.pedidoId, n.providerId, n.duracaoMinutos,
            COALESCE(n.dataCombinada, o.dataAgendada) AS inicio
       FROM negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.estado = 'acordada'
        AND n.providerId IN (${ids.map(() => "?").join(",")})
        AND (o.status IS NULL OR o.status NOT IN ${ESTADOS_QUE_TIRAM_DOS_PROS_SQL})
        AND COALESCE(n.dataCombinada, o.dataAgendada) >= NOW() - INTERVAL 1 DAY`,
    ids,
  )) as [Array<{ pedidoId: number; providerId: number; duracaoMinutos: number | null; inicio: Date | string | null }>, unknown];
  return linhas
    .map((l) => ({
      pedidoId: Number(l.pedidoId),
      providerId: Number(l.providerId),
      inicio: l.inicio instanceof Date ? l.inicio : new Date(String(l.inicio ?? "")),
      duracaoMin: l.duracaoMinutos == null ? null : Number(l.duracaoMinutos),
    }))
    .filter((m) => !Number.isNaN(m.inicio.getTime()));
}

/**
 * Os pedidos da Mesa com o choque de cada negociação ainda por fechar — quem
 * aceitar, a essa hora, já tem outro trabalho. Ver `choques-de-agenda.ts`.
 */
export async function comOsChoquesDaAgenda<
  P extends {
    id: number;
    dataAgendada: Date | string | null;
    negociacoes: Array<{ providerId: number; estado: string }>;
  },
>(pedidos: P[]): Promise<P[]> {
  const POR_FECHAR = new Set(["aberta", "aguarda_contratacao"]);
  const ids = pedidos.flatMap((p) => p.negociacoes.filter((n) => POR_FECHAR.has(n.estado)).map((n) => Number(n.providerId)));
  if (ids.length === 0) return pedidos;
  const marcacoes = await marcacoesDosProfissionais(ids);
  if (marcacoes.length === 0) return pedidos;
  return pedidos.map((p) => {
    const inicio = p.dataAgendada ? new Date(p.dataAgendada) : null;
    return {
      ...p,
      negociacoes: p.negociacoes.map((n) =>
        POR_FECHAR.has(n.estado)
          ? { ...n, choques: choquesDoProfissional({ pedidoId: p.id, inicio }, Number(n.providerId), marcacoes) }
          : n,
      ),
    };
  });
}

/**
 * «SAIR DE TODOS OS APARELHOS» NA APP DE CLIENTE — 29-10-2026 (S22). O corte
 * em agora: nenhuma sessão da app emitida antes vale (`sessaoActivaDoCliente`).
 * Devolve se a conta existia.
 */
export async function cortarSessoesDoCliente(email: string): Promise<boolean> {
  await ensureUsersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute("UPDATE users SET sessoesClienteDesde = ? WHERE LOWER(TRIM(email)) = ?", [
    inicioDoSegundo(new Date()),
    email.trim().toLowerCase(),
  ])) as any[];
  return Number(r?.affectedRows ?? 0) > 0;
}

/* ══════════════════════════════════════════════════════════════════════════
 * O PEDIDO PELO LINK, SEM CONTA — 29-10-2026 (S16, S17; regras da Segurança
 * em seguranca-d3.json). Ver `sessao-de-convidado.ts` e `alteracoes-do-cliente.ts`.
 * ══════════════════════════════════════════════════════════════════════════ */

let convidadosReady = false;

/**
 * UMA LINHA POR TELEMÓVEL E PEDIDO (R2). Na base só os resumos: a chave da
 * sessão (SHA-256) e a prova do aparelho (SHA-256 do código). Sai com o
 * pedido (ON DELETE CASCADE): a purga apaga o pedido e as sessões com ele.
 */
async function ensureConvidadosTable() {
  if (convidadosReady) return;
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS convidadosDoPedido (
      id              INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      pedidoId        INT          NOT NULL,
      provaDoAparelho CHAR(64)     NOT NULL,
      sessaoHash      CHAR(64)     NOT NULL,
      criadaEm        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
      expiraEm        DATETIME     NOT NULL,
      ultimoUsoEm     DATETIME     NULL DEFAULT NULL,
      revogadaEm      DATETIME     NULL DEFAULT NULL,
      UNIQUE KEY uq_convidado_sessao (sessaoHash),
      KEY idx_convidado_pedido (pedidoId, provaDoAparelho),
      CONSTRAINT fk_convidado_pedido FOREIGN KEY (pedidoId) REFERENCES simulatorOrders(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  convidadosReady = true;
}

/** Quantos telemóveis podem abrir o mesmo pedido pelo link (P12 (a)). */
export const TELEMOVEIS_POR_PEDIDO = 3;
/** Quantos telemóveis NOVOS por pedido em 24 horas (R20). */
export const TELEMOVEIS_NOVOS_POR_DIA = 3;

/**
 * Abre (ou renova) a sessão de convidado deste telemóvel neste pedido — numa
 * transacção com o pedido bloqueado (R8): duas aberturas ao mesmo tempo não
 * dão um 4.º telemóvel. O mesmo telemóvel reutiliza o seu lugar (R9).
 */
export async function abrirSessaoDeConvidado(c: {
  pedidoId: number;
  prova: string;
  sessaoHash: string;
  expiraEm: Date;
}): Promise<"ok" | "muitosAparelhos" | "temConta" | "naoExiste"> {
  await ensureConvidadosTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [ped] = (await conn.execute(
      "SELECT id, contactEmail FROM simulatorOrders WHERE id = ? FOR UPDATE",
      [c.pedidoId],
    )) as [Array<{ id: number; contactEmail: string | null }>, unknown];
    if (!ped[0]) {
      await conn.rollback();
      return "naoExiste";
    }
    if ((ped[0].contactEmail ?? "").trim()) {
      await conn.rollback();
      return "temConta";
    }
    const [activas] = (await conn.execute(
      `SELECT c.id, c.provaDoAparelho, c.criadaEm
         FROM convidadosDoPedido c
         JOIN simulatorOrders o ON o.id = c.pedidoId
        WHERE c.pedidoId = ? AND c.revogadaEm IS NULL AND c.expiraEm > NOW()
          AND (o.convidadosDesde IS NULL OR c.criadaEm >= o.convidadosDesde)`,
      [c.pedidoId],
    )) as [Array<{ id: number; provaDoAparelho: string }>, unknown];
    const minha = activas.find((a) => a.provaDoAparelho === c.prova);
    if (minha) {
      await conn.execute(
        "UPDATE convidadosDoPedido SET sessaoHash = ?, expiraEm = ?, ultimoUsoEm = NOW() WHERE id = ?",
        [c.sessaoHash, c.expiraEm, minha.id],
      );
      await conn.commit();
      return "ok";
    }
    const provas = new Set(activas.map((a) => a.provaDoAparelho));
    const [hoje] = (await conn.execute(
      `SELECT COUNT(DISTINCT provaDoAparelho) AS n FROM convidadosDoPedido
        WHERE pedidoId = ? AND criadaEm > NOW() - INTERVAL 1 DAY`,
      [c.pedidoId],
    )) as [Array<{ n: number }>, unknown];
    if (provas.size >= TELEMOVEIS_POR_PEDIDO || Number(hoje[0]?.n ?? 0) >= TELEMOVEIS_NOVOS_POR_DIA) {
      await conn.rollback();
      return "muitosAparelhos";
    }
    await conn.execute(
      "INSERT INTO convidadosDoPedido (pedidoId, provaDoAparelho, sessaoHash, expiraEm, ultimoUsoEm) VALUES (?, ?, ?, ?, NOW())",
      [c.pedidoId, c.prova, c.sessaoHash, c.expiraEm],
    );
    await conn.commit();
    return "ok";
  } catch (e) {
    try {
      await conn.rollback();
    } catch {
      /* já fechada */
    }
    throw e;
  } finally {
    conn.release();
  }
}

export type SessaoDeConvidadoNaBase = {
  id: number;
  pedidoId: number;
  provaDoAparelho: string;
  criadaEm: Date;
  expiraEm: Date;
  revogadaEm: Date | null;
  convidadosDesde: Date | null;
  contactEmail: string | null;
};

/** A sessão pela chave (já em resumo), com o que é preciso para a validar (R4). */
export async function sessaoDeConvidadoPorHash(sessaoHash: string): Promise<SessaoDeConvidadoNaBase | null> {
  await ensureConvidadosTable();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    `SELECT c.id, c.pedidoId, c.provaDoAparelho, c.criadaEm, c.expiraEm, c.revogadaEm,
            o.convidadosDesde, o.contactEmail
       FROM convidadosDoPedido c
       JOIN simulatorOrders o ON o.id = c.pedidoId
      WHERE c.sessaoHash = ? LIMIT 1`,
    [sessaoHash],
  )) as [SessaoDeConvidadoNaBase[], unknown];
  return rows[0] ?? null;
}

export async function tocarSessaoDeConvidado(id: number): Promise<void> {
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("UPDATE convidadosDoPedido SET ultimoUsoEm = NOW() WHERE id = ?", [id]);
}

/**
 * «CORTAR O ACESSO PELO LINK» (R11): revoga todas as sessões de convidado do
 * pedido e marca o corte no pedido. Quem chama roda o token do link.
 */
export async function cortarAcessoDeConvidados(pedidoId: number): Promise<number> {
  await ensureConvidadosTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute("UPDATE simulatorOrders SET convidadosDesde = NOW() WHERE id = ?", [pedidoId]);
  const [r] = (await pool.execute(
    "UPDATE convidadosDoPedido SET revogadaEm = NOW() WHERE pedidoId = ? AND revogadaEm IS NULL",
    [pedidoId],
  )) as any[];
  return Number(r?.affectedRows ?? 0);
}

/** As sessões abertas de um pedido, para a Mesa: só os 8 primeiros da prova e as horas. */
export async function convidadosAbertosDoPedido(
  pedidoId: number,
): Promise<Array<{ prova8: string; criadaEm: Date; ultimoUsoEm: Date | null }>> {
  await ensureConvidadosTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT c.provaDoAparelho, c.criadaEm, c.ultimoUsoEm
       FROM convidadosDoPedido c JOIN simulatorOrders o ON o.id = c.pedidoId
      WHERE c.pedidoId = ? AND c.revogadaEm IS NULL AND c.expiraEm > NOW()
        AND (o.convidadosDesde IS NULL OR c.criadaEm >= o.convidadosDesde)
      ORDER BY c.criadaEm`,
    [pedidoId],
  )) as [Array<{ provaDoAparelho: string; criadaEm: Date; ultimoUsoEm: Date | null }>, unknown];
  return rows.map((r) => ({ prova8: r.provaDoAparelho.slice(0, 8), criadaEm: r.criadaEm, ultimoUsoEm: r.ultimoUsoEm }));
}

/* ── A junção pelo código no WhatsApp (R13) ───────────────────────────── */

export const TENTATIVAS_DO_CODIGO = 5;
export const MINUTOS_DO_CODIGO = 10;

/** Guarda o resumo do código, a conta que o pediu e o prazo; zera as tentativas. */
export async function guardarCodigoDeJuncao(pedidoId: number, email: string, codigoHash: string): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const e = email.trim().toLowerCase();
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders
        SET juntarAContaPedidoPor = ?, juntarAContaPedidoEm = NOW(), juntarCodigoHash = ?,
            juntarCodigoExpiraEm = NOW() + INTERVAL ${MINUTOS_DO_CODIGO} MINUTE, juntarCodigoTentativas = 0,
            updatedAt = updatedAt
      WHERE id = ? AND (contactEmail IS NULL OR TRIM(contactEmail) = '')
        AND (juntarAContaPedidoPor IS NULL OR juntarAContaPedidoPor = ?)`,
    [e, codigoHash, pedidoId, e],
  )) as any[];
  return Number(r?.affectedRows ?? 0) === 1;
}

/**
 * Confere o código: certo → liga o pedido à conta (uma só escrita, só se
 * ainda estiver sem email). Errado → conta uma tentativa. Cinco erradas ou o
 * prazo passado → o código morre.
 */
export async function conferirCodigoDeJuncao(
  pedidoId: number,
  email: string,
  codigoHash: string,
): Promise<"juntado" | "errado" | "expirado" | "semCodigo"> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const e = email.trim().toLowerCase();
  const [rows] = (await pool.execute(
    `SELECT juntarCodigoHash, juntarCodigoTentativas, juntarAContaPedidoPor,
            (juntarCodigoExpiraEm > NOW()) AS dentroDoPrazo
       FROM simulatorOrders WHERE id = ? LIMIT 1`,
    [pedidoId],
  )) as [Array<{ juntarCodigoHash: string | null; juntarCodigoTentativas: number | null; juntarAContaPedidoPor: string | null; dentroDoPrazo: number }>, unknown];
  const p = rows[0];
  if (!p || !p.juntarCodigoHash || (p.juntarAContaPedidoPor ?? "") !== e) return "semCodigo";
  if (!Number(p.dentroDoPrazo) || Number(p.juntarCodigoTentativas ?? 0) >= TENTATIVAS_DO_CODIGO) return "expirado";
  const { timingSafeEqual } = await import("node:crypto");
  const a = Buffer.from(p.juntarCodigoHash, "utf8");
  const b = Buffer.from(codigoHash, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await pool.execute(
      "UPDATE simulatorOrders SET juntarCodigoTentativas = COALESCE(juntarCodigoTentativas, 0) + 1 WHERE id = ?",
      [pedidoId],
    );
    return "errado";
  }
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders
        SET contactEmail = juntarAContaPedidoPor, contaJuntadaEm = NOW(),
            juntarAContaPedidoPor = NULL, juntarAContaPedidoEm = NULL,
            juntarCodigoHash = NULL, juntarCodigoExpiraEm = NULL, juntarCodigoTentativas = NULL
      WHERE id = ? AND (contactEmail IS NULL OR TRIM(contactEmail) = '') AND juntarAContaPedidoPor = ? AND juntarCodigoHash = ?`,
    [pedidoId, e, codigoHash],
  )) as any[];
  if (Number(r?.affectedRows ?? 0) !== 1) return "semCodigo";
  // As sessões de convidado do pedido morrem: passou a ser de uma conta (D3.5).
  try {
    await ensureConvidadosTable();
    await pool.execute("UPDATE convidadosDoPedido SET revogadaEm = NOW() WHERE pedidoId = ? AND revogadaEm IS NULL", [pedidoId]);
  } catch (err) {
    console.error("[conferirCodigoDeJuncao] sessões de convidado:", err);
  }
  return "juntado";
}

/* ── As alterações do cliente (S17) ───────────────────────────────────── */

/** Guarda uma alteração à espera da Mesa — só se não houver outra (D2). */
export async function guardarAlteracaoPendente(pedidoId: number, json: string): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders SET alteracaoPendenteJson = ?, alteracaoPendenteEm = NOW(), updatedAt = NOW()
      WHERE id = ? AND alteracaoPendenteEm IS NULL`,
    [json, pedidoId],
  )) as any[];
  return Number(r?.affectedRows ?? 0) === 1;
}

/** Tira a alteração pendente (aplicada ou não), devolvendo-a. */
export async function tirarAlteracaoPendente(pedidoId: number): Promise<string | null> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [rows] = (await pool.execute(
    "SELECT alteracaoPendenteJson FROM simulatorOrders WHERE id = ? AND alteracaoPendenteEm IS NOT NULL LIMIT 1",
    [pedidoId],
  )) as [Array<{ alteracaoPendenteJson: string | null }>, unknown];
  if (!rows[0]) return null;
  const [r] = (await pool.execute(
    "UPDATE simulatorOrders SET alteracaoPendenteJson = NULL, alteracaoPendenteEm = NULL WHERE id = ? AND alteracaoPendenteEm IS NOT NULL",
    [pedidoId],
  )) as any[];
  return Number(r?.affectedRows ?? 0) === 1 ? rows[0].alteracaoPendenteJson ?? "{}" : null;
}

/**
 * Os pormenores escritos pelo cliente — À PARTE (R17): nunca reescrevem a
 * descrição e não entram no modelo que a escreve (`fontesDaDescricao`).
 */
export async function juntarPormenoresDoCliente(pedidoId: number, texto: string): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [rows] = (await pool.execute("SELECT pormenoresDoCliente FROM simulatorOrders WHERE id = ? LIMIT 1", [pedidoId])) as [
    Array<{ pormenoresDoCliente: string | null }>,
    unknown,
  ];
  let lista: Array<{ texto: string; em: string }> = [];
  try {
    const l = JSON.parse(rows[0]?.pormenoresDoCliente ?? "[]");
    if (Array.isArray(l)) lista = l;
  } catch {
    lista = [];
  }
  lista.push({ texto, em: new Date().toISOString() });
  await pool.execute("UPDATE simulatorOrders SET pormenoresDoCliente = ?, updatedAt = NOW() WHERE id = ?", [
    JSON.stringify(lista.slice(-20)),
    pedidoId,
  ]);
}

/** As alterações do cliente à espera da Mesa (S17), as mais antigas primeiro. */
export async function alteracoesPendentes(): Promise<
  Array<{ id: number; serviceType: string | null; city: string | null; alteracaoPendenteJson: string | null; alteracaoPendenteEm: Date }>
> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute(
    `SELECT id, serviceType, city, alteracaoPendenteJson, alteracaoPendenteEm
       FROM simulatorOrders WHERE alteracaoPendenteEm IS NOT NULL
      ORDER BY alteracaoPendenteEm ASC LIMIT 100`,
  )) as [Array<{ id: number; serviceType: string | null; city: string | null; alteracaoPendenteJson: string | null; alteracaoPendenteEm: Date }>, unknown];
  return rows;
}

/* ══════════════════════════════════════════════════════════════════════════
 * OS PREÇOS DAS MUDANÇAS DE CADA PROFISSIONAL — 10-11-2026 (fase 1).
 * Uma linha por profissional. A conta e os limites estão em
 * `conta-da-mudanca.ts`; aqui só se lê e grava. Nada disto chega ao cliente
 * nesta fase.
 * ══════════════════════════════════════════════════════════════════════════ */

let tarifasDasMudancasReady = false;

/** As colunas que vieram depois da primeira versão entram aqui (idempotente). */
const MIGRACOES_DAS_TARIFAS_DAS_MUDANCAS: string[] = [
  "ALTER TABLE tarifasDasMudancas ADD COLUMN aparecerNaLista TINYINT(1) NOT NULL DEFAULT 0",
  "ALTER TABLE tarifasDasMudancas ADD COLUMN actualizadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP",
];

export async function ensureTarifasDasMudancasTable(): Promise<void> {
  if (tarifasDasMudancasReady) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS tarifasDasMudancas (
      providerId        INT UNSIGNED NOT NULL PRIMARY KEY,
      precoHora2        DECIMAL(7,2) NOT NULL,
      precoHora3        DECIMAL(7,2) NULL DEFAULT NULL,
      minimoHoras       DECIMAL(4,1) NOT NULL,
      precoKm           DECIMAL(5,2) NOT NULL,
      kmMinimo          INT          NOT NULL DEFAULT 0,
      kmMaximo          INT          NOT NULL,
      caixa             DECIMAL(6,2) NULL DEFAULT NULL,
      cartaoMetro       DECIMAL(6,2) NULL DEFAULT NULL,
      filmeRolo         DECIMAL(6,2) NULL DEFAULT NULL,
      plasticoBolhaRolo DECIMAL(6,2) NULL DEFAULT NULL,
      aparecerNaLista   TINYINT(1)   NOT NULL DEFAULT 0,
      actualizadoEm     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await correrMigracoes(pool, "tarifasDasMudancas", MIGRACOES_DAS_TARIFAS_DAS_MUDANCAS, "tarifasDasMudancas");
  tarifasDasMudancasReady = true;
  // d192 (02-12-2026): os registos com o mínimo de 3 horas passam a 2 — uma vez só.
  try {
    await acertarOMinimoDeHorasD192();
  } catch (e) {
    console.error("[d192] o acerto do mínimo de horas falhou:", e instanceof Error ? e.message : e);
  }
}

let acertoD192Visto = false;

/**
 * O ACERTO DA d192 (ver `acerto-d192-minimo-de-horas.ts`): as tarifas das
 * mudanças e as tarifas congeladas das negociações por fazer, com o mínimo de
 * 3 horas, passam a 2. Corre UMA vez: quem chega primeiro grava a marca em
 * `acertosDeDados` (INSERT IGNORE — duas funções ao mesmo tempo não o correm
 * duas vezes); se falhar a meio, a transacção desfaz-se e a marca sai, para
 * se tentar de novo. Conta antes e depois e grava os números na marca.
 * Nunca toca nas negociações concluídas, pagas, com o pagamento declarado ou
 * com a folha de horas marcada. A data de cada tarifa (`actualizadoEm`, o
 * desempate da lista) fica como estava.
 */
export async function acertarOMinimoDeHorasD192(): Promise<ResultadoDoAcertoD192 | null> {
  if (acertoD192Visto) return null;
  const pool = await getPool();
  if (!pool) return null;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS acertosDeDados (
      marca         VARCHAR(60) NOT NULL PRIMARY KEY,
      feitoEm       DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      resultadoJson TEXT        NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  const [marcou] = (await pool.execute(
    "INSERT IGNORE INTO acertosDeDados (marca) VALUES (?)",
    [MARCA_DO_ACERTO_D192],
  )) as [{ affectedRows?: number }, unknown];
  if (Number(marcou?.affectedRows ?? 0) === 0) {
    acertoD192Visto = true;
    return null;
  }
  await ensureNegociacoesTable();
  const POR_FAZER = `tarifaCongeladaJson IS NOT NULL AND confirmadoEm IS NULL AND pagoEm IS NULL
       AND pagamentoDeclaradoEm IS NULL AND horasMarcadasEm IS NULL AND horasConfirmadasEm IS NULL
       AND estado <> 'morta'`;
  try {
    const r = await withConnection(async (conn) => {
      await conn.beginTransaction();
      try {
        const contarTarifas = async () => {
          const [l] = (await conn.execute(
            "SELECT COUNT(*) AS n FROM tarifasDasMudancas WHERE minimoHoras = ?",
            [MINIMO_ANTIGO_D192],
          )) as [Array<{ n: number }>, unknown];
          return Number(l[0]?.n ?? 0);
        };
        const tarifasAntes = await contarTarifas();
        const [ut] = (await conn.execute(
          "UPDATE tarifasDasMudancas SET minimoHoras = ?, actualizadoEm = actualizadoEm WHERE minimoHoras = ?",
          [MINIMO_NOVO_D192, MINIMO_ANTIGO_D192],
        )) as [{ affectedRows?: number }, unknown];
        const tarifasMudadas = Number(ut?.affectedRows ?? 0);
        const tarifasDepois = await contarTarifas();

        const lerNegociacoes = async (onde: string) => {
          const [l] = (await conn.execute(
            `SELECT id, tarifaCongeladaJson FROM negociacoes WHERE ${onde}`,
          )) as [Array<{ id: number; tarifaCongeladaJson: string | null }>, unknown];
          return l.filter((x) => tarifaCongeladaComOMinimoNovo(x.tarifaCongeladaJson) != null);
        };
        const porFazer = await lerNegociacoes(POR_FAZER);
        let negociacoesMudadas = 0;
        for (const n of porFazer) {
          const novo = tarifaCongeladaComOMinimoNovo(n.tarifaCongeladaJson);
          if (novo == null) continue;
          const [un] = (await conn.execute(
            "UPDATE negociacoes SET tarifaCongeladaJson = ?, updatedAt = updatedAt WHERE id = ? AND tarifaCongeladaJson = ?",
            [novo, n.id, n.tarifaCongeladaJson],
          )) as [{ affectedRows?: number }, unknown];
          negociacoesMudadas += Number(un?.affectedRows ?? 0);
        }
        const negociacoesDepois = (await lerNegociacoes(POR_FAZER)).length;
        const negociacoesQueFicaram = (await lerNegociacoes("tarifaCongeladaJson IS NOT NULL")).length - negociacoesDepois;
        const resultado: ResultadoDoAcertoD192 = {
          tarifasAntes,
          tarifasMudadas,
          tarifasDepois,
          negociacoesAntes: porFazer.length,
          negociacoesMudadas,
          negociacoesDepois,
          negociacoesQueFicaram,
        };
        await conn.execute("UPDATE acertosDeDados SET resultadoJson = ? WHERE marca = ?", [
          JSON.stringify(resultado),
          MARCA_DO_ACERTO_D192,
        ]);
        await conn.commit();
        return resultado;
      } catch (e) {
        await conn.rollback();
        throw e;
      }
    });
    acertoD192Visto = true;
    console.log("[d192] mínimo de horas acertado:", JSON.stringify(r));
    return r;
  } catch (e) {
    // Desfeito: tira a marca para se tentar na próxima vez.
    await pool.execute("DELETE FROM acertosDeDados WHERE marca = ?", [MARCA_DO_ACERTO_D192]).catch(() => undefined);
    throw e;
  }
}

/** Os números do acerto da d192, como ficaram gravados — ou null se ainda não correu. */
export async function resultadoDoAcertoD192(): Promise<{ feitoEm: string; resultado: ResultadoDoAcertoD192 | null } | null> {
  const pool = await getPool();
  if (!pool) return null;
  try {
    const [l] = (await pool.execute(
      "SELECT feitoEm, resultadoJson FROM acertosDeDados WHERE marca = ? LIMIT 1",
      [MARCA_DO_ACERTO_D192],
    )) as [Array<{ feitoEm: Date | string; resultadoJson: string | null }>, unknown];
    const r = l[0];
    if (!r) return null;
    return {
      feitoEm: r.feitoEm instanceof Date ? r.feitoEm.toISOString() : String(r.feitoEm),
      resultado: r.resultadoJson ? (JSON.parse(r.resultadoJson) as ResultadoDoAcertoD192) : null,
    };
  } catch {
    return null;
  }
}

export type LinhaDaTarifaDasMudancas = TarifaDasMudancas & { actualizadoEm: string | null };

function numeroOuNull(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function tarifaDasMudancasDe(providerId: number): Promise<LinhaDaTarifaDasMudancas | null> {
  await ensureTarifasDasMudancasTable();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    `SELECT precoHora2, precoHora3, minimoHoras, precoKm, kmMinimo, kmMaximo,
            caixa, cartaoMetro, filmeRolo, plasticoBolhaRolo, aparecerNaLista, actualizadoEm
       FROM tarifasDasMudancas WHERE providerId = ? LIMIT 1`,
    [providerId],
  )) as [Array<Record<string, unknown>>, unknown];
  const r = rows[0];
  if (!r) return null;
  const em = r.actualizadoEm;
  return {
    precoHora2: Number(r.precoHora2),
    precoHora3: numeroOuNull(r.precoHora3),
    minimoHoras: Number(r.minimoHoras),
    precoKm: Number(r.precoKm),
    kmMinimo: Number(r.kmMinimo),
    kmMaximo: Number(r.kmMaximo),
    caixa: numeroOuNull(r.caixa),
    cartaoMetro: numeroOuNull(r.cartaoMetro),
    filmeRolo: numeroOuNull(r.filmeRolo),
    plasticoBolhaRolo: numeroOuNull(r.plasticoBolhaRolo),
    aparecerNaLista: Number(r.aparecerNaLista) === 1,
    actualizadoEm: em instanceof Date ? em.toISOString() : em ? String(em) : null,
  };
}

/** Grava a tarifa inteira (já validada por `validarTarifa`). */
export async function gravarTarifaDasMudancas(providerId: number, t: TarifaDasMudancas): Promise<void> {
  await ensureTarifasDasMudancasTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const valores = [
    t.precoHora2, t.precoHora3, t.minimoHoras, t.precoKm, t.kmMinimo, t.kmMaximo,
    t.caixa, t.cartaoMetro, t.filmeRolo, t.plasticoBolhaRolo, t.aparecerNaLista ? 1 : 0,
  ];
  await pool.execute(
    `INSERT INTO tarifasDasMudancas
       (providerId, precoHora2, precoHora3, minimoHoras, precoKm, kmMinimo, kmMaximo,
        caixa, cartaoMetro, filmeRolo, plasticoBolhaRolo, aparecerNaLista, actualizadoEm)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
     ON DUPLICATE KEY UPDATE
       precoHora2 = VALUES(precoHora2), precoHora3 = VALUES(precoHora3),
       minimoHoras = VALUES(minimoHoras), precoKm = VALUES(precoKm),
       kmMinimo = VALUES(kmMinimo), kmMaximo = VALUES(kmMaximo),
       caixa = VALUES(caixa), cartaoMetro = VALUES(cartaoMetro),
       filmeRolo = VALUES(filmeRolo), plasticoBolhaRolo = VALUES(plasticoBolhaRolo),
       aparecerNaLista = VALUES(aparecerNaLista), actualizadoEm = NOW()`,
    [providerId, ...valores],
  );
}

/** As categorias gravadas do profissional, em grupos (para saber se faz mudanças). */
export async function categoriasDoProfissional(providerId: number): Promise<string[]> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) return [];
  const [rows] = (await pool.execute("SELECT categorias FROM providers WHERE id = ? LIMIT 1", [providerId])) as [
    Array<{ categorias: string | null }>,
    unknown,
  ];
  const cru = rows[0]?.categorias ?? null;
  let lista = listaDeJson(cru);
  if (lista.length === 0 && typeof cru === "string" && cru.trim() && !cru.trim().startsWith("[")) {
    lista = cru.split(",").map((x) => x.trim()).filter(Boolean);
  }
  return normalizarCategorias(lista);
}

/* ══════════════════════════════════════════════════════════════════════════
 * A LISTA DOS PARCEIROS DAS MUDANÇAS — 10-11-2026 (fase 2).
 * Os candidatos (perfil, tarifa, nota que conta) numa ida à base; a regra de
 * quem entra está em `lista-de-parceiros-da-mudanca.ts`, e não aqui.
 * ══════════════════════════════════════════════════════════════════════════ */

export type CandidatoDaMudancaNaBase = import("@/lib/lista-de-parceiros-da-mudanca").CandidatoDaMudanca & {
  email: string | null;
  telefone: string | null;
  avisaPorWhatsApp: boolean;
  baseLat: number | null;
  baseLng: number | null;
  /** O place_id da ficha do Google CONFIRMADA por um administrador (nunca a proposta). */
  googlePlaceId: string | null;
  /** d157: quando o parceiro gravou a tarifa (o desempate da lista no WhatsApp). */
  tarifaGravadaEm?: string | null;
};

export async function candidatosDaListaDasMudancas(): Promise<CandidatoDaMudancaNaBase[]> {
  const { eContaDeTeste } = await import("@/lib/perfil-publico-do-profissional");
  const { SQL_AVALIACAO_QUE_CONTA } = await import("@/lib/avaliacao-que-conta");
  await ensureProvidersSchema();
  await ensureTarifasDasMudancasTable();
  await ensureNegociacoesTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];
  const { dadosImpedemAceitar } = await import("@/lib/dados-para-receber");
  const { agoraDoModelo } = await import("@/lib/relogio-do-modelo");
  const agoraDoNovoModelo = agoraDoModelo();
  const [rows] = (await pool.execute(
    `SELECT p.id, p.name, p.email, p.phone, p.whatsappAvisos, p.isActive, p.estado, p.categorias, p.raioKm,
            p.emiteFatura, p.emiteGuiaTransporte, p.guiaVerificadaEm, p.baseLat, p.baseLng,
            p.regimeIva, p.regimeIvaConfirmadoEm, p.iban, p.ibanTitular, p.mbway, p.aprovadoEm,
            COALESCE(p.contaDeTeste, 0) AS contaDeTeste,
            ${SQL_DO_VERIFICADO} AS parceiroVerificado,
            CASE WHEN p.googlePlaceConfirmadoEm IS NOT NULL THEN p.googlePlaceId END AS googlePlaceConfirmado,
            t.precoHora2, t.precoHora3, t.minimoHoras, t.precoKm, t.kmMinimo, t.kmMaximo,
            t.caixa, t.cartaoMetro, t.filmeRolo, t.plasticoBolhaRolo, t.aparecerNaLista, t.actualizadoEm AS tarifaGravadaEm
       FROM providers p
       JOIN tarifasDasMudancas t ON t.providerId = p.id
      WHERE p.isActive = 1 AND p.estado = 'aprovado' AND p.isClyon = 0 AND t.aparecerNaLista = 1`,
  )) as [Array<Record<string, unknown>>, unknown];
  if (rows.length === 0) return [];

  // A nota que conta (d10.3) — se a conta falhar, nenhuma nota, e nunca todas.
  const notas = new Map<number, { media: number; quantas: number }>();
  try {
    const ids = rows.map((r) => Number(r.id));
    const [n] = (await pool.execute(
      `SELECT n.providerId, AVG(n.estrelas) AS media, COUNT(*) AS quantas
         FROM negociacoes n
         LEFT JOIN simulatorOrders o ON o.id = n.pedidoId
         JOIN providers p ON p.id = n.providerId
        WHERE n.providerId IN (${ids.map(() => "?").join(",")})
          AND n.estado = 'acordada' AND n.confirmadoEm IS NOT NULL AND n.estrelas IS NOT NULL
          AND ${SQL_AVALIACAO_QUE_CONTA()}
        GROUP BY n.providerId`,
      ids,
    )) as [Array<{ providerId: number; media: string | number | null; quantas: number }>, unknown];
    for (const l of n) {
      if (l.media != null) notas.set(Number(l.providerId), { media: Number(l.media), quantas: Number(l.quantas) });
    }
  } catch (e) {
    console.error("[lista das mudanças] as notas não se leram; saem sem nota:", e instanceof Error ? e.message : e);
  }

  return rows.map((r) => {
    const id = Number(r.id);
    const nome = String(r.name ?? "");
    const nota = notas.get(id);
    return {
      id,
      nome,
      email: (r.email as string) ?? null,
      telefone: (r.phone as string) ?? null,
      avisaPorWhatsApp: Number(r.whatsappAvisos) === 1,
      isActive: Number(r.isActive) === 1,
      estado: (r.estado as string) ?? null,
      categorias: listaDeJson(r.categorias),
      raioKm: r.raioKm == null ? null : Number(r.raioKm),
      emiteFatura: Number(r.emiteFatura) === 1,
      emiteGuiaTransporte: Number(r.emiteGuiaTransporte) === 1,
      guiaVerificadaEm: (r.guiaVerificadaEm as Date | null) ?? null,
      baseLat: r.baseLat == null ? null : Number(r.baseLat),
      baseLng: r.baseLng == null ? null : Number(r.baseLng),
      // d41: sem os dados para receber, não pode aceitar nem propor — não entra na lista.
      dadosParaReceberImpedem: dadosImpedemAceitar(r, agoraDoNovoModelo),
      contaDeTeste: Number(r.contaDeTeste) === 1 || eContaDeTeste(nome),
      verificado: Number(r.parceiroVerificado) === 1,
      tarifa: {
        precoHora2: Number(r.precoHora2),
        precoHora3: numeroOuNull(r.precoHora3),
        minimoHoras: Number(r.minimoHoras),
        precoKm: Number(r.precoKm),
        kmMinimo: Number(r.kmMinimo),
        kmMaximo: Number(r.kmMaximo),
        caixa: numeroOuNull(r.caixa),
        cartaoMetro: numeroOuNull(r.cartaoMetro),
        filmeRolo: numeroOuNull(r.filmeRolo),
        plasticoBolhaRolo: numeroOuNull(r.plasticoBolhaRolo),
        aparecerNaLista: Number(r.aparecerNaLista) === 1,
      },
      notaMedia: nota ? nota.media : null,
      avaliacoes: nota ? nota.quantas : 0,
      // d3 (18-11-2026): o regime de IVA do perfil — o cartão faz a conta do modelo de 15-11 com ele.
      regimeIva: (r.regimeIva as string | null) ?? null,
      regimeIvaConfirmadoEm: (r.regimeIvaConfirmadoEm as Date | null) ?? null,
      googlePlaceId: typeof r.googlePlaceConfirmado === "string" && r.googlePlaceConfirmado ? r.googlePlaceConfirmado : null,
      tarifaGravadaEm: r.tarifaGravadaEm instanceof Date ? r.tarifaGravadaEm.toISOString() : r.tarifaGravadaEm ? String(r.tarifaGravadaEm) : null,
    };
  });
}

/* ══════════════════════════════════════════════════════════════════════════
 * A FICHA DO PARCEIRO NO GOOGLE — 11-11-2026.
 * Só o place_id se guarda (proposto pelo parceiro, confirmado por um
 * administrador). A nota e o resto pedem-se ao Google no momento —
 * `ficha-no-google.ts`.
 * ══════════════════════════════════════════════════════════════════════════ */

export type FichaDoGoogleNaBase = {
  placeId: string | null;
  proposto: string | null;
  confirmadoEm: Date | null;
  confirmadoPor: string | null;
};

export async function fichaDoGoogleDoProfissional(providerId: number): Promise<FichaDoGoogleNaBase | null> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [rows] = (await pool.execute(
    `SELECT googlePlaceId, googlePlaceIdProposto, googlePlaceConfirmadoEm, googlePlaceConfirmadoPor
       FROM providers WHERE id = ? LIMIT 1`,
    [providerId],
  )) as [Array<Record<string, unknown>>, unknown];
  const r = rows[0];
  if (!r) return null;
  const confirmadoEm = (r.googlePlaceConfirmadoEm as Date | null) ?? null;
  return {
    // Sem a data da confirmação, não há ficha confirmada.
    placeId: confirmadoEm ? ((r.googlePlaceId as string | null) ?? null) : null,
    proposto: (r.googlePlaceIdProposto as string | null) ?? null,
    confirmadoEm,
    confirmadoPor: (r.googlePlaceConfirmadoPor as string | null) ?? null,
  };
}

/** O parceiro propõe uma ficha. A já confirmada continua a contar até um administrador confirmar a nova. */
export async function proporFichaDoGoogle(providerId: number, placeId: string): Promise<void> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  // Propor a que já está confirmada não deixa nada à espera.
  await pool.execute(
    `UPDATE providers
        SET googlePlaceIdProposto = CASE WHEN googlePlaceId = ? AND googlePlaceConfirmadoEm IS NOT NULL THEN NULL ELSE ? END,
            updatedAt = updatedAt
      WHERE id = ?`,
    [placeId, placeId, providerId],
  );
}

/**
 * O administrador confirma a ficha proposta — a que ele viu (`placeId`): se
 * entretanto o parceiro propôs outra, não se confirma nada.
 */
export async function confirmarFichaDoGoogle(providerId: number, placeId: string, porQuem: string): Promise<boolean> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE providers
        SET googlePlaceId = googlePlaceIdProposto, googlePlaceIdProposto = NULL,
            googlePlaceConfirmadoEm = NOW(), googlePlaceConfirmadoPor = ?, updatedAt = updatedAt
      WHERE id = ? AND googlePlaceIdProposto = ?`,
    [porQuem.slice(0, 120), providerId, placeId],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r.affectedRows ?? 0) > 0;
}

/** O administrador recusa a ficha proposta (a que ele viu). A confirmada, se houver, fica. */
export async function recusarFichaDoGoogle(providerId: number, placeId: string): Promise<boolean> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE providers SET googlePlaceIdProposto = NULL, updatedAt = updatedAt
      WHERE id = ? AND googlePlaceIdProposto = ?`,
    [providerId, placeId],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r.affectedRows ?? 0) > 0;
}

/** O administrador tira a ficha confirmada: a nota do Google deixa de aparecer já. */
export async function retirarFichaDoGoogle(providerId: number): Promise<boolean> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const [r] = (await pool.execute(
    `UPDATE providers
        SET googlePlaceId = NULL, googlePlaceConfirmadoEm = NULL, googlePlaceConfirmadoPor = NULL, updatedAt = updatedAt
      WHERE id = ? AND googlePlaceId IS NOT NULL`,
    [providerId],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r.affectedRows ?? 0) > 0;
}

/** Grava no pedido a lista que o cliente viu e o que escolheu (a prova). */
/** d157b: de onde veio a escolha dos parceiros deste pedido (`escolhaDosParceirosJson.via`), ou null. */
export async function viaDaEscolhaDoPedido(pedidoId: number): Promise<string | null> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return null;
  const [rows] = (await pool.execute(
    `SELECT JSON_UNQUOTE(JSON_EXTRACT(escolhaDosParceirosJson, '$.via')) AS via
       FROM simulatorOrders WHERE id = ? AND JSON_VALID(escolhaDosParceirosJson) LIMIT 1`,
    [pedidoId],
  )) as [Array<{ via: string | null }>, unknown];
  const v = rows[0]?.via;
  return v && v !== "null" ? String(v) : null;
}

export async function gravarEscolhaDosParceiros(pedidoId: number, escolha: unknown): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute("UPDATE simulatorOrders SET escolhaDosParceirosJson = ? WHERE id = ?", [
    JSON.stringify(escolha),
    pedidoId,
  ]);
}

/* ── OS ESCOLHIDOS SEM RESPOSTA — 11-11-2026 (d6) ───────────────────────────
 * Tudo vive dentro de `escolhaDosParceirosJson` (sem coluna nova): a marca do
 * aviso ao cliente (`semResposta`), o que ele respondeu (`decisaoDoCliente`),
 * se pediu à CLYON que procure (`procurarMais`) e o envio a mais parceiros
 * (`enviadoAMais`). As regras e os textos: `escolhidos-sem-resposta.ts`. */

/** O resumo pequeno da escolha (sem os cartões vistos), para a Mesa e para o cliente. */
const RESUMO_DA_ESCOLHA_SQL = `CASE WHEN JSON_VALID(o.escolhaDosParceirosJson) THEN CAST(JSON_OBJECT(
              'em', JSON_EXTRACT(o.escolhaDosParceirosJson, '$.em'),
              'procurarMais', JSON_EXTRACT(o.escolhaDosParceirosJson, '$.procurarMais'),
              'semResposta', JSON_EXTRACT(o.escolhaDosParceirosJson, '$.semResposta'),
              'decisao', JSON_EXTRACT(o.escolhaDosParceirosJson, '$.decisaoDoCliente'),
              'enviadoAMais', JSON_EXTRACT(o.escolhaDosParceirosJson, '$.enviadoAMais')
            ) AS CHAR) END`;

export type PedidoComEscolhidosNaBase = {
  id: number;
  /** d157: de onde veio a escolha (`escolhaDosParceirosJson.via`). */
  via?: string | null;
  status: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  procurarMais: boolean;
  jaAvisado: boolean;
  negociacoes: Array<{
    id: number;
    estado: string | null;
    propostasJson: string | null;
    confirmadoEm: Date | string | null;
    prazoRespostaEm: Date | string | null;
    escolhidoPeloCliente: number;
    profissionalNome: string | null;
  }>;
};

/**
 * Os pedidos de mudança com parceiros escolhidos pelo cliente, por fechar e
 * AINDA SEM AVISO, com TODAS as negociações de cada um (para saber se alguém
 * respondeu). O prazo confere-se fora, no relógio de Lisboa — a base lê-se em UTC.
 */
export async function pedidosComEscolhidosPorResponder(limite = 200): Promise<PedidoComEscolhidosNaBase[]> {
  await ensureNegociacoesTable();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];
  const [pedidos] = (await pool.execute(
    `SELECT o.id, o.status, o.contactName, o.contactPhone, o.contactEmail,
            JSON_UNQUOTE(JSON_EXTRACT(o.escolhaDosParceirosJson, '$.procurarMais')) AS procurarMais,
            JSON_UNQUOTE(JSON_EXTRACT(o.escolhaDosParceirosJson, '$.via')) AS via
       FROM simulatorOrders o
      WHERE o.status NOT IN ('cancelado', 'concluido', 'arquivado', 'rejeitado')
        AND o.escolhaDosParceirosJson IS NOT NULL AND JSON_VALID(o.escolhaDosParceirosJson)
        AND JSON_EXTRACT(o.escolhaDosParceirosJson, '$.semResposta') IS NULL
        AND EXISTS (SELECT 1 FROM negociacoes n
                     WHERE n.pedidoId = o.id AND n.tarifaCongeladaJson IS NOT NULL AND n.prazoRespostaEm IS NOT NULL)
      ORDER BY o.id DESC
      LIMIT ?`,
    [String(limite)],
  )) as [Array<Record<string, unknown>>, unknown];
  if (pedidos.length === 0) return [];
  const ids = pedidos.map((p) => Number(p.id));
  const [negs] = (await pool.execute(
    `SELECT n.id, n.pedidoId, n.estado, n.propostasJson, n.confirmadoEm, n.prazoRespostaEm,
            (n.tarifaCongeladaJson IS NOT NULL) AS escolhidoPeloCliente, p.name AS profissionalNome
       FROM negociacoes n
       LEFT JOIN providers p ON p.id = n.providerId
      WHERE n.pedidoId IN (${ids.map(() => "?").join(",")})
      ORDER BY n.id`,
    ids,
  )) as [Array<Record<string, unknown>>, unknown];
  return pedidos.map((p) => ({
    id: Number(p.id),
    status: (p.status as string) ?? null,
    contactName: (p.contactName as string) ?? null,
    contactPhone: (p.contactPhone as string) ?? null,
    contactEmail: (p.contactEmail as string) ?? null,
    procurarMais: String(p.procurarMais) === "true",
    // d157: «lista_no_whatsapp» = a escolha veio da lista mandada pelo WhatsApp.
    via: typeof p.via === "string" && p.via !== "null" ? p.via : null,
    jaAvisado: false,
    negociacoes: negs
      .filter((n) => Number(n.pedidoId) === Number(p.id))
      .map((n) => ({
        id: Number(n.id),
        estado: (n.estado as string) ?? null,
        propostasJson: (n.propostasJson as string) ?? null,
        confirmadoEm: (n.confirmadoEm as Date | string | null) ?? null,
        prazoRespostaEm: (n.prazoRespostaEm as Date | string | null) ?? null,
        escolhidoPeloCliente: Number(n.escolhidoPeloCliente) === 1 ? 1 : 0,
        profissionalNome: (n.profissionalNome as string) ?? null,
      })),
  }));
}

/**
 * RESERVA O AVISO AO CLIENTE — uma vez por pedido. A marca só se grava se
 * ainda não houver nenhuma: `true` é de quem a gravou; quem chegar depois
 * (outra passagem, outra instância) recebe `false` e cala-se.
 */
export async function reservarAvisoSemResposta(pedidoId: number, marca: unknown): Promise<boolean> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return false;
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders
        SET escolhaDosParceirosJson = JSON_SET(escolhaDosParceirosJson, '$.semResposta', CAST(? AS JSON))
      WHERE id = ? AND JSON_VALID(escolhaDosParceirosJson)
        AND JSON_EXTRACT(escolhaDosParceirosJson, '$.semResposta') IS NULL`,
    [JSON.stringify(marca), pedidoId],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r.affectedRows ?? 0) === 1;
}

/** Fecha a marca com os canais por onde o aviso saiu (só por cima de uma marca que já lá esteja). */
export async function fecharAvisoSemResposta(pedidoId: number, marca: unknown): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `UPDATE simulatorOrders
        SET escolhaDosParceirosJson = JSON_SET(escolhaDosParceirosJson, '$.semResposta', CAST(? AS JSON))
      WHERE id = ? AND JSON_VALID(escolhaDosParceirosJson)
        AND JSON_EXTRACT(escolhaDosParceirosJson, '$.semResposta') IS NOT NULL`,
    [JSON.stringify(marca), pedidoId],
  );
}

/** As chaves da escolha que se podem mudar depois de o pedido seguir (nunca a prova do que o cliente viu). */
const CHAVES_QUE_MUDAM_NA_ESCOLHA = ["decisaoDoCliente", "procurarMais", "enviadoAMais", "escolhidos", "prazoRespostaEm"] as const;

/**
 * MUDA PEDAÇOS DA ESCOLHA, numa só escrita (`JSON_SET`): o que o cliente
 * respondeu, o pedido à CLYON, o envio a mais parceiros. Só num pedido que
 * tenha escolha gravada; devolve `false` se não havia.
 */
export async function mudarEscolhaDoPedido(
  pedidoId: number,
  mudancas: Partial<Record<(typeof CHAVES_QUE_MUDAM_NA_ESCOLHA)[number], unknown>>,
): Promise<boolean> {
  const chaves = CHAVES_QUE_MUDAM_NA_ESCOLHA.filter((c) => mudancas[c] !== undefined);
  if (chaves.length === 0) return false;
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return false;
  const [r] = (await pool.execute(
    `UPDATE simulatorOrders
        SET escolhaDosParceirosJson = JSON_SET(escolhaDosParceirosJson, ${chaves.map((c) => `'$.${c}', CAST(? AS JSON)`).join(", ")})
      WHERE id = ? AND escolhaDosParceirosJson IS NOT NULL AND JSON_VALID(escolhaDosParceirosJson)`,
    [...chaves.map((c) => JSON.stringify(mudancas[c])), pedidoId],
  )) as [{ affectedRows?: number }, unknown];
  return Number(r.affectedRows ?? 0) === 1;
}

/**
 * A escolha de um pedido, para as acções do cliente e da equipa: o resumo
 * (`escolhidosDeJson` lê-o), quem ele escolheu e a equipa. Null num pedido
 * sem parceiros escolhidos.
 */
export async function escolhaDoPedido(pedidoId: number): Promise<{
  resumoJson: string;
  escolhidos: Array<{ id?: string; providerId?: number; nome?: string }>;
  pessoas: number | null;
} | null> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return null;
  const [linhas] = (await pool.execute(
    `SELECT ${RESUMO_DA_ESCOLHA_SQL} AS resumoJson,
            CAST(JSON_EXTRACT(o.escolhaDosParceirosJson, '$.escolhidos') AS CHAR) AS escolhidos,
            JSON_UNQUOTE(JSON_EXTRACT(o.escolhaDosParceirosJson, '$.pessoas')) AS pessoas
       FROM simulatorOrders o
      WHERE o.id = ? AND o.escolhaDosParceirosJson IS NOT NULL AND JSON_VALID(o.escolhaDosParceirosJson)
      LIMIT 1`,
    [pedidoId],
  )) as [Array<{ resumoJson: string | null; escolhidos: string | null; pessoas: string | null }>, unknown];
  const l = linhas[0];
  if (!l?.resumoJson) return null;
  let escolhidos: Array<{ id?: string; providerId?: number; nome?: string }> = [];
  try {
    const lista = JSON.parse(l.escolhidos ?? "[]");
    if (Array.isArray(lista)) escolhidos = lista;
  } catch {
    escolhidos = [];
  }
  return { resumoJson: l.resumoJson, escolhidos, pessoas: l.pessoas != null && Number.isFinite(Number(l.pessoas)) ? Number(l.pessoas) : null };
}

/* O interruptor «Lista de parceiros nas mudanças» (Configs) — 10-11-2026.
 * Ligado por omissão (o dono pediu a lista); desligado, as mudanças voltam ao
 * caminho de antes (o pedido vai à Mesa). */
const CHAVE_DA_LISTA_DAS_MUDANCAS = "listaDeParceirosNasMudancas";

export async function listaDeParceirosNasMudancasLigada(): Promise<boolean> {
  try {
    await ensurePlataformaConfiguracoes();
    const pool = await getPool();
    if (!pool) return true;
    const [rows] = (await pool.execute("SELECT valor FROM plataformaConfiguracoes WHERE chave = ? LIMIT 1", [
      CHAVE_DA_LISTA_DAS_MUDANCAS,
    ])) as [Array<{ valor: string }>, unknown];
    return rows[0]?.valor !== "0";
  } catch (e) {
    console.error("[lista das mudanças] não li o interruptor — fica ligado:", e instanceof Error ? e.message : e);
    return true;
  }
}

export async function mudarListaDeParceirosNasMudancas(ligar: boolean, porQuem: string): Promise<boolean> {
  await ensurePlataformaConfiguracoes();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(
    `INSERT INTO plataformaConfiguracoes (chave, valor, porQuem) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE valor = VALUES(valor), porQuem = VALUES(porQuem)`,
    [CHAVE_DA_LISTA_DAS_MUDANCAS, ligar ? "1" : "0", porQuem.slice(0, 120)],
  );
  return ligar;
}

/* ────────────────────────────────────────────────────────────────────────────
 * O MOTIVO DE CANCELAR OU ARQUIVAR — d54, 16-11-2026. Ver `motivo-do-fecho.ts`.
 * Só colunas do pedido (v32 de `ensureSimulatorOrdersTable`); nada de dados de pessoas.
 * ──────────────────────────────────────────────────────────────────────────── */

/** Grava o motivo (e, com «Preço», quanto o cliente queria pagar) e escreve-o no histórico. */
export async function gravarMotivoDoFecho(
  pedidoId: number,
  motivo: ChaveDoMotivo,
  quantoQueriaPagar: number | null,
  by: { id: number; nome: string; role: string } | null = null,
): Promise<void> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `UPDATE simulatorOrders SET motivoDoFecho = ?, motivoDoFechoEm = UTC_TIMESTAMP(), quantoQueriaPagar = ? WHERE id = ?`,
    [motivo, quantoQueriaPagar, pedidoId],
  );
  await appendOrderHistory(pedidoId, { type: "note", by, message: textoDoMotivo(motivo, quantoQueriaPagar) }).catch(() => {});
}

/** Os fechados dos últimos 7 dias, por serviço e por motivo. */
export async function motivosDoFechoDaSemana(): Promise<LinhaDosMotivos[]> {
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) return [];
  const [linhas] = (await pool.execute(
    `SELECT serviceType, motivoDoFecho AS motivo, COUNT(*) AS n FROM simulatorOrders
      WHERE motivoDoFecho IS NOT NULL AND motivoDoFechoEm >= UTC_TIMESTAMP() - INTERVAL 7 DAY
      GROUP BY serviceType, motivoDoFecho`,
  )) as any[];
  return (linhas as Array<Record<string, unknown>>).map((l) => ({
    serviceType: l.serviceType == null ? null : String(l.serviceType),
    motivo: l.motivo == null ? null : String(l.motivo),
    n: Number(l.n),
  }));
}
