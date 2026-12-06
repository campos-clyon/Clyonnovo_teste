import { createHmac } from "node:crypto";
import {
  balancoDasOrigens,
  codigoDaMensagem,
  codigoDoFormulario,
  codigoDoPedido,
  inicioDoPeriodo,
  origensDosContactos,
  type Balanco,
  type OrigemDoContacto,
  type PedidoDoContacto,
  type Periodo,
  type PorOnde,
  type Toque,
} from "./origens-dos-clientes";
import { instanteDaBase } from "./hora-de-lisboa";

/**
 * DE ONDE VÊM OS CLIENTES, A PARTIR DA BASE — d175 (01-12-2026).
 *
 * Lê o que cada caminho já guarda — as mensagens do WhatsApp (com o «(A1)» no
 * texto), os pedidos (o `codigoDeOrigem` e a `origemDaVisita` do rawOrderJson,
 * e o que lhes aconteceu depois) e os formulários (`leads`) — e passa tudo
 * pelas regras de `origens-dos-clientes.ts`.
 *
 * ONDE O CÓDIGO SE PERDIA: as mensagens do WhatsApp apagam-se aos 60 dias
 * (`registarMensagemWhatsApp`), e os pedidos terminados também (a purga). O
 * «(G7)» da primeira mensagem de uma pessoa ia-se com elas — e com ele a
 * resposta a «de onde veio?». Daqui para a frente fica numa tabela pequena,
 * `origensDosContactos`, que nunca se apaga e não guarda o telefone:
 *
 *   · `chave` — uma impressão do número (HMAC com o segredo do site), que só
 *     serve para reconhecer a mesma pessoa outra vez; não dá para voltar ao
 *     número sem o segredo;
 *   · quando chegou, por onde (whatsapp, pedido, formulário), o primeiro
 *     código que trouxe e quando.
 *
 * Escreve-se em dois sítios: cada mensagem que entra no WhatsApp
 * (`registarOrigemDaMensagem`, chamada por `registarMensagemWhatsApp`) e cada
 * vez que o balanço se lê (o que a leitura encontra nas mensagens, pedidos e
 * formulários e a tabela ainda não tem). Nada se apaga nem se reescreve: o
 * mais antigo ganha sempre (`juntarOrigem`).
 *
 * FICAM DE FORA: os profissionais registados, as contas e os pedidos de
 * teste, os números bloqueados, os candidatos a parceiro e o número da CLYON.
 */

type Linha = Record<string, unknown>;

/**
 * O SEGREDO DAS CHAVES — d184, 01-12-2026. Era o `JWT_SECRET`, o das sessões:
 * trocá-lo depois de uma fuga partia esta tabela sem aviso (todas as chaves
 * mudavam). Agora é um segredo só para isto, `ORIGENS_HMAC_SEGREDO`; enquanto
 * não existir no ambiente, vale o `JWT_SECRET` (as chaves de hoje). No dia em
 * que se puser, as chaves mudam uma vez — e a tabela volta a encher-se pelas
 * mensagens, pedidos e formulários que ainda existam.
 */
export function segredoDasOrigens(env: Record<string, string | undefined> = process.env): string | undefined {
  const proprio = env.ORIGENS_HMAC_SEGREDO?.trim();
  return proprio ? proprio : env.JWT_SECRET;
}

/** A chave de uma pessoa: o HMAC dos últimos 9 dígitos. Sem segredo, null — e a tabela não se usa. */
export function chaveDoContacto(telefone: string | null | undefined, segredo = segredoDasOrigens()): string | null {
  const nove = String(telefone ?? "").replace(/\D/g, "").slice(-9);
  if (nove.length < 9 || !segredo) return null;
  const chave = createHmac("sha256", segredo).update("clyon:origem-do-contacto:v1").digest();
  return createHmac("sha256", chave).update(nove).digest("base64url");
}

let tabelaPronta = false;
async function pool() {
  const { getPool } = await import("./db");
  const p = await getPool();
  if (!p) throw new Error("DB not available");
  if (!tabelaPronta) {
    await p.execute(`
      CREATE TABLE IF NOT EXISTS origensDosContactos (
        chave      VARCHAR(64) NOT NULL PRIMARY KEY,
        primeiroEm DATETIME    NOT NULL,
        porOnde    VARCHAR(12) NOT NULL,
        codigo     VARCHAR(8)  NULL,
        codigoEm   DATETIME    NULL,
        KEY idx_primeiro (primeiroEm)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    // d232: «I0.2» tem 4 caracteres — a coluna nasceu com 3. Alargar uma
    // VARCHAR curta é instantâneo no InnoDB; se já estiver larga, não muda nada.
    try {
      const [col] = (await p.execute(
        `SELECT CHARACTER_MAXIMUM_LENGTH AS n FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'origensDosContactos' AND COLUMN_NAME = 'codigo'`,
      )) as [Array<{ n: number | string | null }>, unknown];
      if (col[0] && Number(col[0].n) < 8) {
        await p.execute(`ALTER TABLE origensDosContactos MODIFY codigo VARCHAR(8) NULL`);
      }
    } catch {
      /* sem permissão ou já larga: os códigos com persona ficam sem o ponto */
    }
    tabelaPronta = true;
  }
  return p;
}

/**
 * Cada mensagem que entra no WhatsApp: a pessoa fica registada no dia da
 * primeira, e o primeiro código que trouxer fica com ela. As mensagens
 * chegam pela ordem do tempo, por isso basta «se ainda não tem código».
 */
export async function registarOrigemDaMensagem(telefone: string, texto: string): Promise<void> {
  const chave = chaveDoContacto(telefone);
  if (!chave) return;
  const codigo = codigoDaMensagem(texto);
  const p = await pool();
  await p.execute(
    `INSERT INTO origensDosContactos (chave, primeiroEm, porOnde, codigo, codigoEm)
     VALUES (?, NOW(), 'whatsapp', ?, IF(? IS NULL, NULL, NOW()))
     ON DUPLICATE KEY UPDATE
       codigoEm = IF(codigo IS NULL AND VALUES(codigo) IS NOT NULL, VALUES(codigoEm), codigoEm),
       codigo = COALESCE(codigo, VALUES(codigo))`,
    [chave, codigo, codigo],
  );
}

const textoOuNull = (v: unknown): string | null => (v == null ? null : String(v));
const ultimos9 = (t: unknown) => String(t ?? "").replace(/\D/g, "").slice(-9);

/** Lê uma tabela que pode ainda não existir: sem ela, nada. */
async function ler(sql: string, params: unknown[] = []): Promise<Linha[]> {
  const { getPool } = await import("./db");
  const p = await getPool();
  if (!p) throw new Error("DB not available");
  try {
    const [l] = (await p.execute(sql, params as never[])) as [Linha[], unknown];
    return l;
  } catch (e) {
    if ((e as { code?: string })?.code === "ER_NO_SUCH_TABLE") return [];
    throw e;
  }
}

/** As mensagens que interessam: a primeira de cada número, e as que trazem código. */
async function lerOWhatsApp(): Promise<Array<{ nove: string; quando: Date; texto: string }>> {
  const [primeiras, comCodigo] = await Promise.all([
    ler(
      `SELECT RIGHT(telefone, 9) AS nove, MIN(criadoEm) AS quando
         FROM whatsappMensagens WHERE direccao = 'in'
        GROUP BY RIGHT(telefone, 9)`,
    ),
    // O filtro fino é o de `codigoDaMensagem`; aqui só se poupa a leitura do resto.
    ler(
      `SELECT RIGHT(telefone, 9) AS nove, criadoEm AS quando, texto
         FROM whatsappMensagens
        WHERE direccao = 'in' AND (texto REGEXP '[(][AGFIOD][0-9]([.][0-9])?[)]' OR texto LIKE '%ncontrei%')
        ORDER BY id`,
    ),
  ]);
  const fora: Array<{ nove: string; quando: Date; texto: string }> = [];
  for (const l of [...primeiras, ...comCodigo]) {
    const quando = instanteDaBase(l.quando as Date | string | null);
    if (!quando) continue;
    fora.push({ nove: String(l.nove ?? ""), quando, texto: String(l.texto ?? "") });
  }
  return fora;
}

type PedidoLido = {
  nove: string;
  quando: Date;
  codigo: string | null;
  servico: string | null;
  aceite: boolean;
  pago: boolean;
  /** d237: o que o cliente disse à Vitória (d233), quando o pedido não tinha código. */
  dito: string | null;
  /** d242: a escolha «Veio por» quando foi a equipa a gravar a origem dita. */
  veioPor: string | null;
};

/** Os pedidos com telefone, sem os de teste, e o que lhes aconteceu (proposta aceite, pago). */
async function lerOsPedidos(): Promise<PedidoLido[]> {
  const db = await import("./db");
  await db.ensureSimulatorOrdersTable();
  await db.ensureNegociacoesTable();
  const { eDeTeste } = await import("./lembrete-do-que-falta");
  const linhas = await ler(
    `SELECT o.id, o.contactPhone, o.contactName, o.contactEmail, o.serviceType, o.createdAt,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.codigoDeOrigem')) END AS codigoDeOrigem,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN JSON_EXTRACT(o.rawOrderJson, '$.origemDaVisita') END AS origemDaVisita,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemPedido')) END AS origemPedido,
            CASE WHEN JSON_VALID(o.rawOrderJson) THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemDita.canal')) END AS origemDita,
            CASE WHEN JSON_VALID(o.rawOrderJson) AND JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemDita.via')) = 'equipa'
                 THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemDita.veioPor')) END AS veioPor,
            EXISTS (SELECT 1 FROM negociacoes n LEFT JOIN providers pr ON pr.id = n.providerId
                     WHERE n.pedidoId = o.id AND COALESCE(pr.contaDeTeste, 0) = 0
                       AND (n.estado = 'acordada' OR n.execucaoEnviadaEm IS NOT NULL
                            OR n.confirmadoEm IS NOT NULL OR n.pagoEm IS NOT NULL)) AS aceite,
            EXISTS (SELECT 1 FROM negociacoes n LEFT JOIN providers pr ON pr.id = n.providerId
                     WHERE n.pedidoId = o.id AND COALESCE(pr.contaDeTeste, 0) = 0 AND n.pagoEm IS NOT NULL) AS pagoNaNegociacao
       FROM simulatorOrders o
      WHERE o.contactPhone IS NOT NULL AND o.contactPhone <> ''`,
  );
  // O pagamento pelo euPago (o modelo de antes de 15-11), lido à parte: a tabela pode faltar.
  const pagos = new Set(
    (
      await ler(
        `SELECT DISTINCT pedidoId FROM pagamentos
          WHERE estado = 'pago' AND pagoEm IS NOT NULL AND ambiente = 'producao' AND COALESCE(deTeste, 0) = 0`,
      ).catch(() => [] as Linha[])
    ).map((l) => Number(l.pedidoId)),
  );
  const fora: PedidoLido[] = [];
  for (const l of linhas) {
    const origemPedido = textoOuNull(l.origemPedido);
    if (origemPedido === "plataforma") continue;
    if (eDeTeste(textoOuNull(l.contactName), textoOuNull(l.contactEmail))) continue;
    const quando = instanteDaBase(l.createdAt as Date | string | null);
    if (!quando) continue;
    fora.push({
      nove: ultimos9(l.contactPhone),
      quando,
      codigo: codigoDoPedido({ codigoDeOrigem: l.codigoDeOrigem, origemDaVisita: l.origemDaVisita, origemPedido }),
      servico: textoOuNull(l.serviceType),
      aceite: Number(l.aceite) === 1,
      pago: Number(l.pagoNaNegociacao) === 1 || pagos.has(Number(l.id)),
      dito: textoOuNull(l.origemDita),
      veioPor: textoOuNull(l.veioPor),
    });
  }
  return fora;
}

/** Os formulários do site com telefone, sem os de teste. */
async function lerOsFormularios(): Promise<Array<{ nove: string; quando: Date; codigo: string; servico: string | null }>> {
  const db = await import("./db");
  await db.ensureLeadsExtended();
  const { eDeTeste } = await import("./lembrete-do-que-falta");
  const linhas = await ler(
    `SELECT telefone, nome, email, tipoServico, pagePath, utmSource, utmMedium, gclid, createdAt
       FROM leads WHERE telefone <> ''`,
  );
  const fora: Array<{ nove: string; quando: Date; codigo: string; servico: string | null }> = [];
  for (const l of linhas) {
    if (eDeTeste(textoOuNull(l.nome), textoOuNull(l.email))) continue;
    const quando = instanteDaBase(l.createdAt as Date | string | null);
    if (!quando) continue;
    fora.push({
      nove: ultimos9(l.telefone),
      quando,
      codigo: codigoDoFormulario({
        utmSource: textoOuNull(l.utmSource),
        utmMedium: textoOuNull(l.utmMedium),
        gclid: textoOuNull(l.gclid),
        pagePath: textoOuNull(l.pagePath),
      }),
      servico: textoOuNull(l.tipoServico) || null,
    });
  }
  return fora;
}

/** Os números que não são clientes: profissionais, bloqueados, candidatos a parceiro, a própria CLYON. */
async function numerosDeFora(): Promise<Set<string>> {
  const db = await import("./db");
  const { eCandidatoPeloMotivo } = await import("./mesa-das-conversas");
  const { TELEFONE_DA_CLYON_DIGITOS } = await import("./telefone-da-clyon");
  const [pros, bloqueados, fechadas, entregues] = await Promise.all([
    db.telefonesDosProfissionaisWhatsApp().catch(() => new Map<string, unknown>()),
    db.listarNumerosBloqueadosWhatsApp().catch(() => []),
    db.listarConversasArquivadasWhatsApp().catch(() => []),
    db.listarNumerosInterrompidosWhatsApp().catch(() => []),
  ]);
  const fora = new Set<string>([ultimos9(TELEFONE_DA_CLYON_DIGITOS)]);
  for (const chave of pros.keys()) fora.add(chave);
  for (const b of bloqueados) fora.add(ultimos9(b.telefone));
  for (const f of [...fechadas, ...entregues]) if (eCandidatoPeloMotivo(f.motivo)) fora.add(ultimos9(f.telefone));
  return fora;
}

/** A tabela guardada, pela chave. */
async function lerAsGuardadas(): Promise<Map<string, OrigemDoContacto>> {
  const p = await pool();
  const [l] = (await p.execute(`SELECT chave, primeiroEm, porOnde, codigo, codigoEm FROM origensDosContactos`)) as [
    Linha[],
    unknown,
  ];
  const mapa = new Map<string, OrigemDoContacto>();
  for (const x of l) {
    const primeiroEm = instanteDaBase(x.primeiroEm as Date | string | null);
    if (!primeiroEm) continue;
    const porOnde = String(x.porOnde) as PorOnde;
    mapa.set(String(x.chave), {
      primeiroEm,
      porOnde: porOnde === "pedido" || porOnde === "formulario" ? porOnde : "whatsapp",
      codigo: textoOuNull(x.codigo),
      codigoEm: instanteDaBase(x.codigoEm as Date | string | null),
    });
  }
  return mapa;
}

const mesmo = (a: Date | null, b: Date | null) => (a?.getTime() ?? null) === (b?.getTime() ?? null);

/** Guarda o que a leitura descobriu e a tabela ainda não tinha. O mais antigo ganha também na base. */
async function guardarOQueFalta(
  antes: ReadonlyMap<string, OrigemDoContacto>,
  depois: ReadonlyMap<string, OrigemDoContacto>,
): Promise<number> {
  const mudadas: Array<[string, OrigemDoContacto]> = [];
  for (const [chave, o] of depois) {
    const a = antes.get(chave);
    if (a && mesmo(a.primeiroEm, o.primeiroEm) && a.codigo === o.codigo && mesmo(a.codigoEm, o.codigoEm)) continue;
    mudadas.push([chave, o]);
  }
  if (mudadas.length === 0) return 0;
  const { toMySQLDateTime } = await import("./db");
  const p = await pool();
  for (let i = 0; i < mudadas.length; i += 200) {
    const lote = mudadas.slice(i, i + 200);
    await p.execute(
      `INSERT INTO origensDosContactos (chave, primeiroEm, porOnde, codigo, codigoEm)
       VALUES ${lote.map(() => "(?, ?, ?, ?, ?)").join(", ")}
       ON DUPLICATE KEY UPDATE
         porOnde = IF(VALUES(primeiroEm) < primeiroEm, VALUES(porOnde), porOnde),
         primeiroEm = LEAST(primeiroEm, VALUES(primeiroEm)),
         codigoEm = IF(VALUES(codigo) IS NOT NULL AND (codigo IS NULL OR VALUES(codigoEm) < codigoEm), VALUES(codigoEm), codigoEm),
         codigo = IF(VALUES(codigoEm) <=> codigoEm AND VALUES(codigo) IS NOT NULL, VALUES(codigo), codigo)`,
      lote.flatMap(([chave, o]) => [
        chave,
        toMySQLDateTime(o.primeiroEm),
        o.porOnde,
        o.codigo,
        o.codigoEm ? toMySQLDateTime(o.codigoEm) : null,
      ]),
    );
  }
  return mudadas.length;
}

export type BalancoNaBase = { balanco: Balanco; falhas: string[]; guardadas: number };

/** O balanço de um período, com tudo o que a base sabe hoje. Um caminho que falhe fica vazio e não cala os outros. */
export async function balancoDasOrigensNaBase(
  periodo: Periodo,
  agora: Date = new Date(),
  /*
   * d184 (01-12-2026): LER NÃO ESCREVE. O ecrã dos Leads lê o balanço e não
   * grava nada; o que a leitura descobre guarda-se na rotina da noite
   * (`guardarAsOrigens`, antes da purga), com `gravar: true`.
   */
  opcoes: { gravar?: boolean } = {},
): Promise<BalancoNaBase> {
  const falhas: string[] = [];
  const falhou = (onde: string) => (e: unknown) => {
    falhas.push(onde);
    console.error(`[origens-dos-clientes] ${onde}:`, e instanceof Error ? e.message : e);
    return null;
  };
  const segredo = segredoDasOrigens();
  const [whatsapp, pedidos, formularios, fora, guardadas] = await Promise.all([
    lerOWhatsApp().catch(falhou("WhatsApp")),
    lerOsPedidos().catch(falhou("pedidos")),
    lerOsFormularios().catch(falhou("formulários")),
    numerosDeFora().catch(() => new Set<string>()),
    segredo ? lerAsGuardadas().catch(falhou("origens guardadas")) : Promise.resolve(null),
  ]);

  // A chave de cada número: a impressão (quando há segredo), para casar com a tabela.
  const cache = new Map<string, string | null>();
  const chaveDe = (nove: string): string | null => {
    if (nove.length < 9 || fora.has(nove)) return null;
    if (!segredo) return nove;
    if (!cache.has(nove)) cache.set(nove, chaveDoContacto(nove, segredo));
    return cache.get(nove) ?? null;
  };
  const chavesDeFora = new Set([...fora].map((n) => (segredo ? chaveDoContacto(n, segredo) : n)).filter(Boolean) as string[]);

  const toques: Toque[] = [];
  for (const m of whatsapp ?? []) {
    const chave = chaveDe(m.nove);
    if (chave) toques.push({ chave, quando: m.quando, codigo: codigoDaMensagem(m.texto), porOnde: "whatsapp" });
  }
  const dosPedidos: PedidoDoContacto[] = [];
  for (const p of pedidos ?? []) {
    const chave = chaveDe(p.nove);
    if (!chave) continue;
    toques.push({ chave, quando: p.quando, codigo: p.codigo, porOnde: "pedido" });
    dosPedidos.push({ chave, criadoEm: p.quando, servico: p.servico, aceite: p.aceite, pago: p.pago, dito: p.dito, veioPor: p.veioPor });
  }
  const servicoSemPedido = new Map<string, string>();
  for (const f of formularios ?? []) {
    const chave = chaveDe(f.nove);
    if (!chave) continue;
    toques.push({ chave, quando: f.quando, codigo: f.codigo, porOnde: "formulario" });
    if (f.servico && !servicoSemPedido.has(chave)) servicoSemPedido.set(chave, f.servico);
  }

  const antes = guardadas ?? new Map<string, OrigemDoContacto>();
  const contactos = origensDosContactos(toques, antes);
  let gravadas = 0;
  if (opcoes.gravar === true && segredo && guardadas) {
    gravadas = await guardarOQueFalta(antes, contactos).catch((e) => {
      falhou("guardar as origens")(e);
      return 0;
    });
  }
  for (const c of chavesDeFora) contactos.delete(c);

  const { nomeDoServico } = await import("./service-categories");
  const balanco = balancoDasOrigens(contactos, dosPedidos, inicioDoPeriodo(periodo, agora), agora, {
    servicoSemPedido,
    nomeDoServico: (id) => nomeDoServico(id),
  });
  return { balanco, falhas, guardadas: gravadas };
}

/**
 * GUARDAR AS ORIGENS NA ROTINA DA NOITE — d184, 01-12-2026. O que a leitura
 * encontra nas mensagens, pedidos e formulários e a tabela ainda não tem,
 * gravado uma vez por dia (às 04h00, antes da purga das 04h30), e não a cada
 * abertura do ecrã. Devolve quantas linhas mudaram.
 */
export async function guardarAsOrigens(agora: Date = new Date()): Promise<number> {
  const r = await balancoDasOrigensNaBase("30d", agora, { gravar: true });
  return r.guardadas;
}
