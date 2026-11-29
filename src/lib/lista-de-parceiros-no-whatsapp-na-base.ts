import { randomBytes } from "node:crypto";
import {
  appendOrderHistory,
  candidatosDaListaDasMudancas,
  getPool,
  getSimulatorOrderById,
  listaDeParceirosNasMudancasLigada,
  matarNegociacoesDoPedido,
  mensagensDoNumeroWhatsApp,
  negociacoesDoPedido,
} from "./db";
import { hashDeToken } from "./pedido-acesso";
import { listaDosParceirosDaMudanca, type PedidoDaLista } from "./parceiros-da-mudanca";
import { enviarAosEscolhidos, pedidoDaListaDoPedido, type EscolhaPreparada } from "./mudanca-com-parceiros-escolhidos";
import type { CartaoDoParceiro } from "./lista-de-parceiros-da-mudanca";
import type { Ponto } from "./distancia-entre-pontos";
import type { IntervaloDeHoras } from "./tabela-das-mudancas";
import { VIA_DA_LISTA_NO_WHATSAPP } from "./escolhidos-sem-resposta";
import { urlDeAccao } from "./url-do-site";
import { semMarcaDeMao } from "./rajada-do-whatsapp";
import {
  escolhaNaListaDosParceiros,
  ficouComOParceiro,
  LISTA_JA_ESCOLHIDA,
  linhaDoParceiro,
  linkDaLista,
  listaValida,
  mensagemDaListaDosParceiros,
  NAO_PERCEBI_QUAL_PARCEIRO,
  ordenarALista,
  pedidoDaMensagemDaLista,
  renumerar,
  validaAteDaLista,
  type LinhaDaListaDosParceiros,
} from "./lista-de-parceiros-no-whatsapp";

/**
 * A LISTA DE PARCEIROS PELO WHATSAPP, NA BASE E NOS CANAIS — d157 (29-11-2026).
 * As regras e os textos estão em `lista-de-parceiros-no-whatsapp.ts` (puro).
 *
 * Cada lista que sai fica numa linha de `listasDosParceirosNoWhatsApp`: as
 * linhas como o cliente as viu (o id, a tarifa e a assinatura de cada uma), o
 * contexto da mudança (as moradas, os km, as horas), o hash do token do link
 * próprio da página da lista, e a escolha. Nunca se apaga; mandar outra vez é
 * uma linha nova, e a mais recente é a que vale.
 */

type Pool = NonNullable<Awaited<ReturnType<typeof getPool>>>;

let tabelaPronta = false;

export const SQL_DA_TABELA_DAS_LISTAS_DOS_PARCEIROS = `CREATE TABLE IF NOT EXISTS listasDosParceirosNoWhatsApp (
    id                  INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    pedidoId            INT UNSIGNED NOT NULL,
    telefone            VARCHAR(20) NOT NULL,
    enviadaEm           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    enviadaEmIso        VARCHAR(30) NOT NULL,
    validaAteIso        VARCHAR(30) NOT NULL,
    origem              VARCHAR(16) NOT NULL,
    operador            VARCHAR(120) NULL DEFAULT NULL,
    tokenHash           CHAR(64) NOT NULL,
    soComTres           TINYINT(1) NOT NULL DEFAULT 0,
    linhasJson          MEDIUMTEXT NOT NULL,
    contextoJson        MEDIUMTEXT NOT NULL,
    escolhidaN          INT NULL DEFAULT NULL,
    escolhidaProviderId INT UNSIGNED NULL DEFAULT NULL,
    escolhidaEm         DATETIME NULL DEFAULT NULL,
    escolhidaPor        VARCHAR(16) NULL DEFAULT NULL,
    UNIQUE KEY uq_listas_dos_parceiros_token (tokenHash),
    KEY idx_listas_dos_parceiros_telefone (telefone, id),
    KEY idx_listas_dos_parceiros_pedido (pedidoId, id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

async function aTabela(): Promise<Pool | null> {
  const pool = await getPool();
  if (!pool) return null;
  if (!tabelaPronta) {
    await pool.execute(SQL_DA_TABELA_DAS_LISTAS_DOS_PARCEIROS);
    tabelaPronta = true;
  }
  return pool;
}

const noveDigitos = (t: string | null | undefined) => String(t ?? "").replace(/\D/g, "").slice(-9);

/** O contexto da mudança, guardado com a lista: é o que a escolha usa para enviar ao escolhido. */
export type ContextoDaListaGravada = {
  pedidoDaLista: PedidoDaLista;
  kmPercurso: number;
  horas: IntervaloDeHoras;
  origemPonto: Ponto;
  zonaPonto: Ponto;
  destinoPonto: Ponto;
  /** Os cartões da lista do simulador, sem a nota do Google (a prova do que se viu). */
  cartoes: CartaoDoParceiro[];
};

export type ListaGravada = {
  id: number;
  pedidoId: number;
  telefone: string;
  enviadaEm: string;
  validaAte: string;
  origem: string;
  operador: string | null;
  soComTres: boolean;
  linhas: LinhaDaListaDosParceiros[];
  contexto: ContextoDaListaGravada;
  escolhidaN: number | null;
  escolhidaProviderId: number | null;
  escolhidaPor: string | null;
  /** Há quantos segundos saiu (relógio da base, o mesmo das mensagens). */
  haSegundos: number | null;
};

function lerLinha(r: Record<string, unknown>): ListaGravada | null {
  try {
    const linhas = JSON.parse(String(r.linhasJson ?? "[]"));
    const contexto = JSON.parse(String(r.contextoJson ?? "{}"));
    if (!Array.isArray(linhas)) return null;
    return {
      id: Number(r.id),
      pedidoId: Number(r.pedidoId),
      telefone: String(r.telefone ?? ""),
      enviadaEm: String(r.enviadaEmIso ?? ""),
      validaAte: String(r.validaAteIso ?? ""),
      origem: String(r.origem ?? ""),
      operador: (r.operador as string | null) ?? null,
      soComTres: Number(r.soComTres) === 1,
      linhas: linhas as LinhaDaListaDosParceiros[],
      contexto: contexto as ContextoDaListaGravada,
      escolhidaN: r.escolhidaN == null ? null : Number(r.escolhidaN),
      escolhidaProviderId: r.escolhidaProviderId == null ? null : Number(r.escolhidaProviderId),
      escolhidaPor: (r.escolhidaPor as string | null) ?? null,
      haSegundos: Number.isFinite(Number(r.haSegundos)) ? Number(r.haSegundos) : null,
    };
  } catch {
    return null;
  }
}

const COLUNAS = `id, pedidoId, telefone, enviadaEmIso, validaAteIso, origem, operador, soComTres, linhasJson, contextoJson,
  escolhidaN, escolhidaProviderId, escolhidaPor, TIMESTAMPDIFF(SECOND, enviadaEm, CURRENT_TIMESTAMP) AS haSegundos`;

export async function listaPeloToken(token: string): Promise<ListaGravada | null> {
  if (typeof token !== "string" || token.length < 20 || token.length > 200 || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  const pool = await aTabela();
  if (!pool) return null;
  const [rows] = (await pool.execute(`SELECT ${COLUNAS} FROM listasDosParceirosNoWhatsApp WHERE tokenHash = ? LIMIT 1`, [hashDeToken(token)])) as [
    Array<Record<string, unknown>>,
    unknown,
  ];
  return rows[0] ? lerLinha(rows[0]) : null;
}

/** A última lista de um pedido (a que vale), ou null. */
export async function ultimaListaDoPedido(pedidoId: number): Promise<ListaGravada | null> {
  const pool = await aTabela();
  if (!pool) return null;
  const [rows] = (await pool.execute(`SELECT ${COLUNAS} FROM listasDosParceirosNoWhatsApp WHERE pedidoId = ? ORDER BY id DESC LIMIT 1`, [pedidoId])) as [
    Array<Record<string, unknown>>,
    unknown,
  ];
  return rows[0] ? lerLinha(rows[0]) : null;
}

/** A última lista que saiu a este telefone (de qualquer pedido), ou null. */
export async function ultimaListaDoTelefone(telefone: string): Promise<ListaGravada | null> {
  const tel = noveDigitos(telefone);
  if (tel.length < 9) return null;
  const pool = await aTabela();
  if (!pool) return null;
  const [rows] = (await pool.execute(`SELECT ${COLUNAS} FROM listasDosParceirosNoWhatsApp WHERE telefone = ? ORDER BY id DESC LIMIT 1`, [tel])) as [
    Array<Record<string, unknown>>,
    unknown,
  ];
  return rows[0] ? lerLinha(rows[0]) : null;
}

/* ── A lista de um pedido, feita agora ──────────────────────────────────── */

const FECHADOS = new Set(["cancelado", "concluido", "arquivado", "rejeitado"]);
const VIVAS = new Set(["aberta", "aguarda_contratacao", "acordada"]);

type Pedido = NonNullable<Awaited<ReturnType<typeof getSimulatorOrderById>>> & Record<string, unknown>;

export type ListaPreparada =
  | {
      ok: true;
      pedido: Pedido;
      telefone: string;
      linhas: LinhaDaListaDosParceiros[];
      soComTres: boolean;
      contexto: ContextoDaListaGravada;
    }
  | { ok: false; porque: string };

function oPedidoParaALista(pedido: Pedido): Record<string, unknown> {
  let cru: Record<string, unknown> = {};
  try {
    cru = JSON.parse(String(pedido.rawOrderJson ?? "{}")) as Record<string, unknown>;
  } catch {
    cru = {};
  }
  return {
    ...cru,
    serviceType: "mudanca",
    // O backoffice grava a origem em `address`; o simulador em `originAddress`.
    originAddress: cru.originAddress ?? cru.address,
    pessoas: cru.pessoas ?? 2,
    formaDePagamento: pedido.formaDePagamento ?? cru.formaDePagamento,
  };
}

/** Os parceiros da zona com preço para este pedido, prontos a sair — ou porque não há. */
export async function prepararAListaDoPedido(pedidoId: number, agora: Date = new Date()): Promise<ListaPreparada> {
  const pedido = (await getSimulatorOrderById(pedidoId)) as Pedido | undefined;
  if (!pedido) return { ok: false, porque: "Pedido não encontrado." };
  if (String(pedido.serviceType ?? "") !== "mudanca") return { ok: false, porque: "A lista de parceiros é só para mudanças." };
  if (FECHADOS.has(String(pedido.status ?? ""))) return { ok: false, porque: "O pedido já está fechado." };
  if (!(await listaDeParceirosNasMudancasLigada())) return { ok: false, porque: "A «Lista de parceiros nas mudanças» está desligada nas Configs." };
  const lido = pedidoDaListaDoPedido(oPedidoParaALista(pedido));
  if (!lido.ok) return { ok: false, porque: `${lido.erro} Corrija o pedido e volte a abrir.` };
  const candidatos = await candidatosDaListaDasMudancas();
  const lista = await listaDosParceirosDaMudanca(lido.pedido, agora, candidatos, { comFiltroDoPagamento: true });
  if (!lista.ok) return { ok: false, porque: lista.erro };
  const porId = new Map(candidatos.map((c) => [c.id, c]));
  const cartoes = new Map(lista.cartoes.map((c) => [c.id, c]));
  const linhas = lista.escolhiveis.flatMap((e) => {
    const c = porId.get(e.providerId);
    if (!c || !c.tarifa) return [];
    return [linhaDoParceiro({ candidato: { ...c, tarifa: e.tarifa }, id: e.id, assinatura: cartoes.get(e.id)?.assinatura ?? "", cartao: cartoes.get(e.id) ?? null }, agora)];
  });
  const ordenadas = ordenarALista(linhas, lido.pedido.soComTres);
  if (ordenadas.length === 0) {
    return {
      ok: false,
      porque:
        "Não há nenhum parceiro na lista da zona da origem: nenhum gravou preços com «Aparecer na lista», ou nenhum aceita esta distância" +
        (lido.pedido.soComTres ? " com 3 pessoas (a casa só se faz com 3)." : "."),
    };
  }
  const telefone = String(pedido.contactPhone ?? "");
  return {
    ok: true,
    pedido,
    telefone,
    linhas: ordenadas,
    soComTres: lido.pedido.soComTres,
    contexto: {
      pedidoDaLista: lido.pedido,
      kmPercurso: lista.kmPercurso,
      horas: lista.horas,
      origemPonto: lista.origemPonto,
      zonaPonto: lista.zonaPonto,
      destinoPonto: lista.destinoPonto,
      cartoes: lista.cartoes.map((c) => ({ ...c, notaGoogle: null })),
    },
  };
}

/* ── O caminho do pedido: tem de estar livre ─────────────────────────────── */

export type CaminhoDoPedido = {
  /** Alguém já está contratado: a lista não se manda. */
  contratado: string | null;
  /** Negociações abertas ou um Trabalho CLYON: primeiro «Passar a lista de parceiros». */
  precisaDePassar: boolean;
  vivas: number;
  trabalhoClyon: boolean;
};

export async function caminhoDoPedido(pedido: Pedido): Promise<CaminhoDoPedido> {
  const negs = await negociacoesDoPedido(Number(pedido.id));
  const contratada = negs.find(
    (n) => n.estado === "acordada" || (n as { contratadaEm?: unknown }).contratadaEm != null || n.confirmadoEm != null || (n as { pagoEm?: unknown }).pagoEm != null,
  );
  // A negociação do escolhido de uma lista nossa não conta como «outro caminho».
  const vivas = negs.filter((n) => VIVAS.has(String(n.estado)) && (n as { tarifaCongeladaJson?: unknown }).tarifaCongeladaJson == null).length;
  const trabalhoClyon = pedido.valorFixoClyon != null && String(pedido.valorFixoClyon) !== "";
  return {
    contratado: contratada ? String(contratada.profissionalNome ?? "Alguém") : null,
    precisaDePassar: vivas > 0 || trabalhoClyon,
    vivas,
    trabalhoClyon,
  };
}

/**
 * «PASSAR A LISTA DE PARCEIROS» — um pedido de mudança que nasceu como
 * negociação ou Trabalho CLYON, com ninguém contratado: as negociações abertas
 * acabam (os profissionais vêem-nas nos Recusados), o valor fixo sai, e o
 * pedido fica pronto para a lista.
 */
export async function passarAListaDeParceiros(pedidoId: number, operador: string | null): Promise<{ ok: true; encerradas: number } | { ok: false; erro: string }> {
  const pedido = (await getSimulatorOrderById(pedidoId)) as Pedido | undefined;
  if (!pedido) return { ok: false, erro: "Pedido não encontrado." };
  if (String(pedido.serviceType ?? "") !== "mudanca") return { ok: false, erro: "A lista de parceiros é só para mudanças." };
  if (FECHADOS.has(String(pedido.status ?? ""))) return { ok: false, erro: "O pedido já está fechado." };
  const caminho = await caminhoDoPedido(pedido);
  if (caminho.contratado) return { ok: false, erro: `${caminho.contratado} já está contratado: a lista já não se manda.` };
  const encerradas = await matarNegociacoesDoPedido(pedidoId);
  const pool = await getPool();
  if (pool && caminho.trabalhoClyon) {
    await pool.execute("UPDATE simulatorOrders SET valorFixoClyon = NULL, taxaClyon = NULL, precoClienteClyon = NULL WHERE id = ?", [pedidoId]);
  }
  await appendOrderHistory(pedidoId, {
    type: "note",
    by: null,
    message:
      `Passou à lista de parceiros, por ${operador ?? "a CLYON"}: ` +
      `${encerradas} ${encerradas === 1 ? "negociação acabou" : "negociações acabaram"}${caminho.trabalhoClyon ? " e o valor fixo saiu" : ""}. ` +
      "Falta mandar a lista ao cliente.",
  });
  return { ok: true, encerradas };
}

/* ── Mandar a lista ─────────────────────────────────────────────────────── */

export type OrigemDaListaDosParceiros = "clyon" | "a_mao" | "outro";

export type ListaEnviada = { ok: true; texto: string; telefone: string; listaId: number; linhas: number } | { ok: false; erro: string; status?: number };

function novoToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashDeToken(token) };
}

async function gravarALista(a: {
  pedidoId: number;
  telefone: string;
  origem: OrigemDaListaDosParceiros;
  operador: string | null;
  linhas: LinhaDaListaDosParceiros[];
  soComTres: boolean;
  contexto: ContextoDaListaGravada;
  enviadaEm: Date;
  hash: string;
}): Promise<number> {
  const pool = await aTabela();
  if (!pool) throw new Error("Sem base.");
  const [r] = (await pool.execute(
    `INSERT INTO listasDosParceirosNoWhatsApp
       (pedidoId, telefone, enviadaEmIso, validaAteIso, origem, operador, tokenHash, soComTres, linhasJson, contextoJson)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      a.pedidoId,
      noveDigitos(a.telefone),
      a.enviadaEm.toISOString(),
      validaAteDaLista(a.enviadaEm).toISOString(),
      a.origem,
      a.operador ? a.operador.slice(0, 120) : null,
      a.hash,
      a.soComTres ? 1 : 0,
      JSON.stringify(a.linhas),
      JSON.stringify(a.contexto),
    ],
  )) as [{ insertId?: number }, unknown];
  return Number(r.insertId ?? 0);
}

/** Manda (ou só grava, «a_mao») uma lista com estas linhas. */
async function mandar(a: {
  pedido: Pedido;
  telefone: string;
  linhas: LinhaDaListaDosParceiros[];
  soComTres: boolean;
  contexto: ContextoDaListaGravada;
  origem: OrigemDaListaDosParceiros;
  operador: string | null;
  agora: Date;
}): Promise<ListaEnviada> {
  if (noveDigitos(a.telefone).length < 9) return { ok: false, erro: "O pedido não tem telemóvel.", status: 400 };
  const { numeroBloqueadoWhatsApp, retomarNumeroWhatsApp } = await import("./db");
  if (await numeroBloqueadoWhatsApp(a.telefone).catch(() => false)) {
    return { ok: false, erro: "Este número está bloqueado. Desbloqueie-o primeiro, no ecrã do WhatsApp.", status: 409 };
  }
  const { token, hash } = novoToken();
  const texto = mensagemDaListaDosParceiros({
    pedidoId: Number(a.pedido.id),
    nomeDoCliente: (a.pedido.contactName as string | null) ?? null,
    linhas: a.linhas,
    soComTres: a.soComTres,
    enviadaEm: a.agora,
    link: linkDaLista(urlDeAccao(), token),
  });
  if (a.origem === "clyon") {
    // Na língua da conversa, ou não sai (d88) — como o «Enviar pela CLYON» das propostas.
    const { orcamentoNaLinguaDaConversa } = await import("./lingua-da-conversa");
    const naLingua = await orcamentoNaLinguaDaConversa(a.telefone, texto, { guardar: true });
    if (!naLingua.ok) return { ok: false, erro: `Não saiu: ${naLingua.motivo}.`, status: 409 };
  }
  // A lista grava-se ANTES de sair: a resposta pode chegar logo a seguir.
  const listaId = await gravarALista({ ...a, pedidoId: Number(a.pedido.id), enviadaEm: a.agora, hash });
  if (a.origem === "clyon") {
    const { enviarTextoManualWhatsApp } = await import("./whatsapp-cloud");
    const saiu = await enviarTextoManualWhatsApp(a.telefone, texto, { semLinguaErrada: true });
    if (!saiu) {
      return {
        ok: false,
        erro: "Não saiu. Ou não há canal configurado, ou a janela de 24 horas desde a última mensagem dele já fechou — use «Enviar orçamento», do seu WhatsApp.",
        status: 400,
      };
    }
    // A resposta («2», o nome) lê-se pelo código: a conversa volta ao site.
    await retomarNumeroWhatsApp(a.telefone).catch(() => {});
  }
  await appendOrderHistory(Number(a.pedido.id), {
    type: "note",
    by: null,
    message:
      `Lista de parceiros ${a.origem === "clyon" ? "enviada ao cliente pelo WhatsApp da CLYON" : "aberta para enviar do telemóvel"}, por ${a.operador ?? "a CLYON"}: ` +
      a.linhas.map((l) => `${l.n}) ${l.nome}`).join(", ") +
      ". A resposta (o número, o nome ou o botão da página) congela a tarifa da linha que ele viu e envia o pedido a esse parceiro.",
  });
  return { ok: true, texto, telefone: a.telefone, listaId, linhas: a.linhas.length };
}

/** «ENVIAR LISTA AO CLIENTE» (pela CLYON) e o «Enviar orçamento» do telemóvel (`a_mao`: só grava e devolve o texto). */
export async function enviarAListaAoCliente(a: {
  pedidoId: number;
  origem: OrigemDaListaDosParceiros;
  operador: string | null;
  agora?: Date;
}): Promise<ListaEnviada> {
  const agora = a.agora ?? new Date();
  const prep = await prepararAListaDoPedido(a.pedidoId, agora);
  if (!prep.ok) return { ok: false, erro: prep.porque, status: 409 };
  const caminho = await caminhoDoPedido(prep.pedido);
  if (caminho.contratado) return { ok: false, erro: `${caminho.contratado} já está contratado: a lista já não se manda.`, status: 409 };
  if (caminho.precisaDePassar) {
    return { ok: false, erro: "Este pedido ainda está noutro caminho (negociação ou valor fixo): use primeiro «Passar a lista de parceiros».", status: 409 };
  }
  return mandar({ ...prep, origem: a.origem, operador: a.operador, agora });
}

/**
 * «MANDAR ESCOLHER OUTRO DA LISTA» — o escolhido não confirmou em 3 h, ou
 * disse que não: a MESMA lista (as mesmas tarifas que o cliente viu), sem ele,
 * renumerada. A negociação aberta dele acaba (o cliente vai escolher outro).
 */
export async function mandarEscolherOutro(a: { pedidoId: number; operador: string | null; agora?: Date }): Promise<ListaEnviada> {
  const agora = a.agora ?? new Date();
  const ultima = await ultimaListaDoPedido(a.pedidoId);
  if (!ultima) return { ok: false, erro: "Este pedido não tem lista de parceiros enviada.", status: 409 };
  const pedido = (await getSimulatorOrderById(a.pedidoId)) as Pedido | undefined;
  if (!pedido) return { ok: false, erro: "Pedido não encontrado.", status: 404 };
  const caminho = await caminhoDoPedido(pedido);
  if (caminho.contratado) return { ok: false, erro: `${caminho.contratado} já está contratado.`, status: 409 };
  const negs = await negociacoesDoPedido(a.pedidoId);
  const disseQueNao = new Set(negs.filter((n) => n.estado === "desistida").map((n) => Number(n.providerId)));
  const fora = new Set<number>([...disseQueNao]);
  if (ultima.escolhidaProviderId != null) fora.add(ultima.escolhidaProviderId);
  const linhas = renumerar(ultima.linhas.filter((l) => !fora.has(l.providerId)));
  if (linhas.length === 0) return { ok: false, erro: "Não há mais nenhum parceiro nesta lista. Passe à negociação, ou mande a lista outra vez mais tarde.", status: 409 };
  if (ultima.escolhidaProviderId != null) {
    const pool = await getPool();
    await pool?.execute("UPDATE negociacoes SET estado = 'morta' WHERE pedidoId = ? AND providerId = ? AND estado = 'aberta'", [a.pedidoId, ultima.escolhidaProviderId]);
  }
  return mandar({
    pedido,
    telefone: String(pedido.contactPhone ?? ""),
    linhas,
    soComTres: ultima.soComTres,
    contexto: ultima.contexto,
    origem: "clyon",
    operador: a.operador,
    agora,
  });
}

/* ── A escolha ──────────────────────────────────────────────────────────── */

export type ResultadoDaEscolha =
  | { ok: true; nome: string; pedidoId: number }
  | { ok: false; porque: "expirada" | "ja_escolhida" | "sem_linha" | "fechado" | "contratado" | "falhou"; nome?: string; pedidoId: number };

/**
 * O CLIENTE ESCOLHEU A LINHA `n` DESTA LISTA — pelo WhatsApp ou pelo botão da
 * página. Congela a tarifa DESSA LINHA (a que ele viu, não a de agora) e envia
 * o pedido só a esse parceiro, como o simulador, com o prazo das 3 h. Uma
 * escolha por lista: a segunda não faz nada.
 */
export async function escolherDaLista(l: ListaGravada, n: number, via: "whatsapp" | "pagina", agora: Date = new Date()): Promise<ResultadoDaEscolha> {
  const pedidoId = l.pedidoId;
  if (l.escolhidaN != null) {
    const ja = l.linhas.find((x) => x.n === l.escolhidaN);
    return { ok: false, porque: "ja_escolhida", nome: ja?.nome, pedidoId };
  }
  if (!listaValida(l.validaAte, agora)) return { ok: false, porque: "expirada", pedidoId };
  const linha = l.linhas.find((x) => x.n === n);
  if (!linha) return { ok: false, porque: "sem_linha", pedidoId };
  const pedido = (await getSimulatorOrderById(pedidoId)) as Pedido | undefined;
  if (!pedido || FECHADOS.has(String(pedido.status ?? ""))) return { ok: false, porque: "fechado", pedidoId };
  if ((await caminhoDoPedido(pedido)).contratado) return { ok: false, porque: "contratado", pedidoId };

  // Uma escolha por lista, gravada antes do envio: duas respostas seguidas não mandam dois pedidos.
  const pool = await aTabela();
  if (!pool) return { ok: false, porque: "falhou", pedidoId };
  const [r] = (await pool.execute(
    `UPDATE listasDosParceirosNoWhatsApp SET escolhidaN = ?, escolhidaProviderId = ?, escolhidaEm = CURRENT_TIMESTAMP, escolhidaPor = ?
      WHERE id = ? AND escolhidaN IS NULL`,
    [linha.n, linha.providerId, via, l.id],
  )) as [{ affectedRows?: number }, unknown];
  if (Number(r.affectedRows ?? 0) !== 1) return { ok: false, porque: "ja_escolhida", nome: linha.nome, pedidoId };

  const escolha: EscolhaPreparada = {
    pedidoDaLista: l.contexto.pedidoDaLista,
    pessoas: l.contexto.pedidoDaLista.pessoas,
    // A TARIFA DA LINHA QUE ELE VIU — mesmo que o parceiro a tenha mudado depois.
    escolhidos: [{ id: linha.id, providerId: linha.providerId, nome: linha.nome, tarifa: linha.tarifa, distanciaKm: null }],
    cartoesVistos: l.contexto.cartoes ?? [],
    kmPercurso: l.contexto.kmPercurso,
    horas: l.contexto.horas,
    origemPonto: l.contexto.origemPonto,
    zonaPonto: l.contexto.zonaPonto,
    destinoPonto: l.contexto.destinoPonto,
    procurarMais: false,
  };
  let fotos = 0;
  try {
    const cru = JSON.parse(String(pedido.rawOrderJson ?? "{}"));
    fotos = Array.isArray(cru?.files) ? cru.files.length : 0;
  } catch {
    fotos = 0;
  }
  try {
    await enviarAosEscolhidos(
      {
        id: pedidoId,
        description: (pedido.description as string | null) ?? null,
        city: (pedido.city as string | null) ?? null,
        urgency: (pedido.urgency as string | null) ?? null,
        quantidadeDeFotos: fotos,
        valorDesejadoCliente: pedido.valorDesejadoCliente != null ? Number(pedido.valorDesejadoCliente) : null,
        precisaFatura: Number(pedido.precisaFatura) === 1,
        formaDePagamento: pedido.formaDePagamento,
        baseUrl: urlDeAccao(),
      },
      escolha,
      agora,
      { via: VIA_DA_LISTA_NO_WHATSAPP, listaId: l.id, n: linha.n, assinatura: linha.assinatura },
    );
  } catch (e) {
    console.error("[d157] o envio ao escolhido falhou:", e instanceof Error ? e.message : e);
    return { ok: false, porque: "falhou", nome: linha.nome, pedidoId };
  }
  // Chegou-lhe? (deixou de ser elegível, disse que não a este pedido…) Sem a negociação dele, a equipa trata.
  const chegou = (await negociacoesDoPedido(pedidoId).catch(() => [])).some(
    (n) => Number(n.providerId) === linha.providerId && VIVAS.has(String(n.estado)) && (n as { tarifaCongeladaJson?: unknown }).tarifaCongeladaJson != null,
  );
  if (!chegou) return { ok: false, porque: "falhou", nome: linha.nome, pedidoId };
  await appendOrderHistory(pedidoId, {
    type: "note",
    by: null,
    message:
      `Lista de parceiros: o cliente escolheu o n.º ${linha.n}, ${linha.nome} (${via === "pagina" ? "pela página da lista" : "pelo WhatsApp"}). ` +
      "Ficou com a tarifa que viu na lista; o pedido foi a ele para confirmar o dia (3 h; sem resposta, a conversa passa à equipa).",
  });
  return { ok: true, nome: linha.nome, pedidoId };
}

/* ── A resposta no WhatsApp ─────────────────────────────────────────────── */

async function enviar(telefone: string, texto: string, entregue: boolean): Promise<void> {
  const w = await import("./whatsapp-cloud");
  // Numa conversa entregue a uma pessoa, a resposta à escolha sai como a equipa (o cérebro está calado).
  if (entregue) await w.enviarTextoManualWhatsApp(telefone, texto, { semLinguaErrada: true }).catch(() => false);
  else await w.enviarTextoWhatsApp(telefone, texto).catch(() => false);
}

async function passarAEquipa(telefone: string, motivo: string, entregue: boolean): Promise<void> {
  const { MENSAGEM_DE_PASSAR_A_UMA_PESSOA } = await import("./voz-da-vitoria");
  if (!entregue) await enviar(telefone, MENSAGEM_DE_PASSAR_A_UMA_PESSOA, false);
  const { interromperNumeroWhatsApp } = await import("./db");
  await interromperNumeroWhatsApp(telefone, motivo.slice(0, 480)).catch(() => {});
}

/**
 * A ÚLTIMA LISTA DESTE TELEFONE, SE A MENSAGEM QUE ELE RESPONDE FOR ELA: a
 * última que lhe saiu é a lista, ou nada lhe saiu depois dela (a lista do
 * «Enviar orçamento», do telemóvel, pode nem estar no fio). Válida e por
 * escolher.
 */
export async function listaAQueResponde(telefone: string, agora: Date = new Date()): Promise<ListaGravada | null> {
  const l = await ultimaListaDoTelefone(telefone).catch(() => null);
  if (!l || l.escolhidaN != null || !listaValida(l.validaAte, agora)) return null;
  const fio = await mensagensDoNumeroWhatsApp(telefone, 15).catch(() => []);
  const ultimaSaida = [...fio].reverse().find((m) => m.direccao === "out") ?? null;
  if (!ultimaSaida) return l;
  if (pedidoDaMensagemDaLista(semMarcaDeMao(ultimaSaida.texto)) === l.pedidoId) return l;
  // Saiu antes da lista (ou com ela): nada se disse depois.
  if (ultimaSaida.haSegundos != null && l.haSegundos != null && ultimaSaida.haSegundos + 5 >= l.haSegundos) return l;
  return null;
}

/**
 * A RESPOSTA À LISTA DE PARCEIROS: o número ou o nome escolhe (congela a tarifa
 * dessa linha e envia ao parceiro); a desistência cancela (o caminho único da
 * d111); um número fora da lista pergunta outra vez. Devolve true quando tratou.
 * `entregue`: a conversa está com uma pessoa (o cérebro calado) — a escolha
 * explícita lê-se na mesma.
 */
export async function responderAListaDosParceiros(telefone: string, texto: string, opcoes: { entregue?: boolean } = {}): Promise<boolean> {
  const entregue = opcoes.entregue === true;
  const t = String(texto ?? "").trim();
  if (!t) return false;
  const l = await listaAQueResponde(telefone);
  if (!l) return false;
  const { desisteClaramente } = await import("./a-escolha-e-a-desistencia");
  if (desisteClaramente(t)) {
    if (entregue) return false;
    const { desistirDoPedido } = await import("./a-escolha-e-a-desistencia-no-whatsapp");
    await desistirDoPedido(telefone, l.pedidoId, "resposta à lista de parceiros");
    return true;
  }
  const e = escolhaNaListaDosParceiros(t, l.linhas);
  if (e.tipo === "nada") return false;
  if (e.tipo === "fora") {
    await enviar(telefone, NAO_PERCEBI_QUAL_PARCEIRO, entregue);
    return true;
  }
  const r = await escolherDaLista(l, e.linha.n, "whatsapp");
  if (r.ok) {
    await enviar(telefone, ficouComOParceiro(r.nome), entregue);
    return true;
  }
  if (r.porque === "ja_escolhida") {
    await enviar(telefone, LISTA_JA_ESCOLHIDA, entregue);
    return true;
  }
  await passarAEquipa(
    telefone,
    `Pedido #${l.pedidoId}: escolheu o n.º ${e.linha.n} (${e.linha.nome}) da lista de parceiros, mas ${
      r.porque === "contratado" ? "já há alguém contratado" : r.porque === "fechado" ? "o pedido está fechado" : r.porque === "expirada" ? "a lista já não estava válida" : "o envio ao parceiro falhou"
    } — confirmar`,
    entregue,
  );
  return true;
}

/** O código lê esta resposta (e não a Vitória agente)? Nunca lança. */
export async function aListaDosParceirosLeEstaResposta(telefone: string, texto: string): Promise<boolean> {
  try {
    const l = await listaAQueResponde(telefone);
    if (!l) return false;
    const { desisteClaramente } = await import("./a-escolha-e-a-desistencia");
    return desisteClaramente(texto) || escolhaNaListaDosParceiros(texto, l.linhas).tipo !== "nada";
  } catch {
    return false;
  }
}

/* ── O que a Mesa vê ────────────────────────────────────────────────────── */

export type ListaNaMesa = {
  disponivel: boolean;
  porque: string | null;
  /** A mensagem que vai sair (com «(link)» no lugar do link, que só nasce no envio). */
  previa: string | null;
  linhas: Array<Pick<LinhaDaListaDosParceiros, "n" | "nome" | "hora2Texto" | "hora3Texto" | "minimoHoras" | "kmTexto" | "kmIncluidos">>;
  contratado: string | null;
  precisaDePassar: boolean;
  vivas: number;
  trabalhoClyon: boolean;
  ultima: null | {
    enviadaEm: string;
    validaAte: string;
    valida: boolean;
    origem: string;
    operador: string | null;
    escolhido: string | null;
    escolhidoN: number | null;
    /** O que se sabe do escolhido: «à espera da confirmação», «confirmou», «disse que não», «sem resposta em 3 h». */
    estadoDoEscolhido: string | null;
    podeMandarOutro: boolean;
  };
};

export async function listaNaMesa(pedidoId: number, agora: Date = new Date()): Promise<ListaNaMesa> {
  const [prep, ultima] = await Promise.all([prepararAListaDoPedido(pedidoId, agora), ultimaListaDoPedido(pedidoId).catch(() => null)]);
  const pedido = prep.ok ? prep.pedido : ((await getSimulatorOrderById(pedidoId)) as Pedido | undefined);
  const caminho = pedido ? await caminhoDoPedido(pedido) : { contratado: null, precisaDePassar: false, vivas: 0, trabalhoClyon: false };
  let estadoDoEscolhido: string | null = null;
  let podeMandarOutro = false;
  if (ultima?.escolhidaProviderId != null) {
    const negs = await negociacoesDoPedido(pedidoId);
    const n = negs.find((x) => Number(x.providerId) === ultima.escolhidaProviderId);
    const { semRespostaDosEscolhidos, temResposta } = await import("./escolhidos-sem-resposta");
    const prazoPassou =
      n != null &&
      semRespostaDosEscolhidos(
        [{ estado: n.estado, propostasJson: n.propostasJson ?? null, confirmadoEm: n.confirmadoEm ?? null, escolhidoPeloCliente: 1, prazoRespostaEm: (n as { prazoRespostaEm?: Date | string | null }).prazoRespostaEm ?? null, profissionalNome: n.profissionalNome }],
        agora,
      ) != null;
    if (!n) estadoDoEscolhido = "o pedido não lhe chegou — ver o histórico";
    else if (n.estado === "desistida") estadoDoEscolhido = "disse que não";
    else if (n.estado === "morta") estadoDoEscolhido = "saiu (o pedido mudou de caminho)";
    else if (temResposta({ estado: n.estado, propostasJson: n.propostasJson ?? null, confirmadoEm: n.confirmadoEm ?? null })) estadoDoEscolhido = "respondeu — fechar com o cliente na Mesa";
    else estadoDoEscolhido = prazoPassou ? "sem resposta em 3 h" : "à espera da confirmação (3 h)";
    podeMandarOutro = !caminho.contratado && (n == null || n.estado === "desistida" || prazoPassou);
  }
  const previa = prep.ok
    ? mensagemDaListaDosParceiros({
        pedidoId,
        nomeDoCliente: (prep.pedido.contactName as string | null) ?? null,
        linhas: prep.linhas,
        soComTres: prep.soComTres,
        enviadaEm: agora,
        link: "(ligação da página da lista)",
      })
    : null;
  return {
    disponivel: prep.ok,
    porque: prep.ok ? null : prep.porque,
    previa,
    linhas: prep.ok ? prep.linhas.map(({ n, nome, hora2Texto, hora3Texto, minimoHoras, kmTexto, kmIncluidos }) => ({ n, nome, hora2Texto, hora3Texto, minimoHoras, kmTexto, kmIncluidos })) : [],
    contratado: caminho.contratado,
    precisaDePassar: caminho.precisaDePassar,
    vivas: caminho.vivas,
    trabalhoClyon: caminho.trabalhoClyon,
    ultima: ultima
      ? {
          enviadaEm: ultima.enviadaEm,
          validaAte: ultima.validaAte,
          valida: listaValida(ultima.validaAte, agora),
          origem: ultima.origem,
          operador: ultima.operador,
          escolhido: ultima.linhas.find((x) => x.n === ultima.escolhidaN)?.nome ?? null,
          escolhidoN: ultima.escolhidaN,
          estadoDoEscolhido,
          podeMandarOutro,
        }
      : null,
  };
}
