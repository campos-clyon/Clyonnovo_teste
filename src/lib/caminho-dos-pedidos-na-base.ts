/**
 * O CAMINHO DOS PEDIDOS, LIDO DA BASE — d239 (06-12-2026). A conta está em
 * `caminho-dos-pedidos.ts`.
 *
 * SÓ LEITURA: SELECTs, nenhuma escrita (uma tabela que
 * ainda não exista lê-se como vazia). Lê os pedidos com o resumo das
 * negociações, e à parte o que explica o fim de cada um: o motivo escrito no
 * cancelamento (registo permanente), as rotinas que arquivam sozinhas
 * («Pedir o que falta», validade, seguimento), as queixas (passagens à equipa
 * e mensagens do WhatsApp), as recomendações e os pagamentos pelo euPago.
 * Os telefones só servem para juntar as peças e nunca saem daqui.
 *
 * O canal é o mesmo da tabela «De onde vêm os clientes»: o código do pedido
 * (`codigoDoPedido`) e, sem ele, o primeiro código que a pessoa trouxe no
 * WhatsApp (`codigoDaMensagem`).
 *
 * O resultado fica 2 minutos no processo: o ecrã muda de filtro sem voltar à base.
 */
import { ensureNegociacoesTable, ensureProvidersSchema, ensureSimulatorOrdersTable, getPool } from "./db";
import { instanteDaBase } from "./hora-de-lisboa";
import { canalDoCodigo, codigoDaMensagem, codigoDoPedido } from "./origens-dos-clientes";
import type { PedidoNoCaminho, RotinaDoArquivo } from "./caminho-dos-pedidos";
import { aoClienteEm } from "./tempos-das-propostas";

type Linha = Record<string, unknown>;
const CACHE_MS = 2 * 60 * 1000;

/** Pedaços de texto que qualquer frase de `reclamaDoAtendimento` contém — só para não ler as mensagens todas. */
const PISTAS_DE_QUEIXA = ["atendimento", "rob", "bot", "quina", "empresa", "educa", "respeito", "arrogant", "grosseir", "ntip", "malcriad", "ningu", "dicul", "vergonha", "absurdo"];
let cache: { em: number; valor: PedidoNoCaminho[] } | null = null;

const sim = (v: unknown) => Number(v ?? 0) > 0;
const texto = (v: unknown): string | null => (v == null || v === "" ? null : String(v));
const nove = (t: unknown) => String(t ?? "").replace(/\D/g, "").slice(-9);

async function ler(sql: string, params: unknown[] = []): Promise<Linha[]> {
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  try {
    const [l] = (await pool.query(sql, params as never[])) as [Linha[], unknown];
    return l;
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "ER_NO_SUCH_TABLE" || code === "ER_BAD_FIELD_ERROR") return [];
    throw e;
  }
}

/** O motivo escrito no último cancelamento de cada pedido: «… Motivo: X.» do registo permanente. */
export function motivoDoResumo(resumo: string | null | undefined): string | null {
  const m = /Motivo:\s*(.+?)\.?\s*$/i.exec(String(resumo ?? ""));
  return m ? m[1].trim().slice(0, 200) : null;
}

export async function pedidosDoCaminhoDaBase(): Promise<PedidoNoCaminho[]> {
  if (cache && Date.now() - cache.em < CACHE_MS) return cache.valor;
  await Promise.all([ensureSimulatorOrdersTable(), ensureNegociacoesTable(), ensureProvidersSchema()]);
  const { eDeTeste } = await import("./lembrete-do-que-falta");
  const { reclamaDoAtendimento } = await import("./voz-da-vitoria");

  const [pedidos, registos, lembretes, validades, seguimentos, passagens, recomendacoes, euPago, codigosDoWhatsApp, queixasDoWhatsApp, propostas] =
    await Promise.all([
      ler(
        `SELECT o.id, o.createdAt, o.serviceType, o.status, o.contactName, o.contactEmail, o.contactPhone,
                o.motivoDoFecho, o.canceladoPeloCliente, o.propostaEnviadaEm, o.valorUnicoEm, o.precoAceiteEm, o.concluidoEm,
                CASE WHEN JSON_VALID(o.rawOrderJson) THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.codigoDeOrigem')) END AS codigoDeOrigem,
                CASE WHEN JSON_VALID(o.rawOrderJson) THEN JSON_EXTRACT(o.rawOrderJson, '$.origemDaVisita') END AS origemDaVisita,
                CASE WHEN JSON_VALID(o.rawOrderJson) THEN JSON_UNQUOTE(JSON_EXTRACT(o.rawOrderJson, '$.origemPedido')) END AS origemPedido,
                n.comProposta, n.vistoPeloCliente, n.aceite, n.feito, n.confirmado, n.pago, n.estrelas, n.soDeTeste, n.feitoPorTeste
           FROM simulatorOrders o
           LEFT JOIN (
             SELECT x.pedidoId,
                    MAX(CASE WHEN x.valorAcordado IS NOT NULL THEN 1 ELSE 0 END) AS comProposta,
                    MAX(CASE WHEN x.vistoPeloClienteEm IS NOT NULL THEN 1 ELSE 0 END) AS vistoPeloCliente,
                    MAX(CASE WHEN x.estado IN ('aguarda_contratacao', 'acordada') OR x.contratadaEm IS NOT NULL THEN 1 ELSE 0 END) AS aceite,
                    MAX(CASE WHEN COALESCE(x.feitoEm, x.execucaoEnviadaEm, x.confirmadoEm) IS NOT NULL THEN 1 ELSE 0 END) AS feito,
                    MAX(CASE WHEN x.confirmadoEm IS NOT NULL THEN 1 ELSE 0 END) AS confirmado,
                    MAX(CASE WHEN COALESCE(x.pagoEm, x.parceiroConfirmouEm, x.clientePagaAClyonEm) IS NOT NULL THEN 1 ELSE 0 END) AS pago,
                    MAX(x.estrelas) AS estrelas,
                    MIN(COALESCE(p.contaDeTeste, 0)) AS soDeTeste,
                    MAX(CASE WHEN x.estado = 'acordada' OR x.confirmadoEm IS NOT NULL THEN COALESCE(p.contaDeTeste, 0) ELSE 0 END) AS feitoPorTeste
               FROM negociacoes x
               LEFT JOIN providers p ON p.id = x.providerId
              GROUP BY x.pedidoId
           ) n ON n.pedidoId = o.id
          LIMIT 50000`,
      ),
      ler(
        `SELECT r.pedidoId, r.autorTipo, r.resumo
           FROM registoPermanente r
           JOIN (SELECT pedidoId, MAX(id) AS id FROM registoPermanente
                  WHERE acontecimento = 'pedido_cancelado' AND pedidoId IS NOT NULL GROUP BY pedidoId) u ON u.id = r.id`,
      ),
      ler(`SELECT pedidoId FROM lembretesDoQueFalta WHERE arquivadoEm IS NOT NULL`),
      ler(`SELECT pedidoId FROM validadeDosOrcamentos WHERE fechadoEm IS NOT NULL`),
      ler(`SELECT pedidoId, arquivadoEm, canceladoEm FROM seguimentoDoCliente WHERE arquivadoEm IS NOT NULL OR canceladoEm IS NOT NULL`),
      ler(`SELECT RIGHT(telefone, 9) AS nove, criadoEm FROM passagensAEquipa WHERE codigo = 'queixa'`),
      ler(`SELECT DISTINCT pedidoId FROM recomendacoesNoFacebook WHERE estado = 'enviado'`),
      ler(
        `SELECT DISTINCT pedidoId FROM pagamentos
          WHERE estado = 'pago' AND pagoEm IS NOT NULL AND ambiente = 'producao' AND COALESCE(deTeste, 0) = 0`,
      ),
      ler(
        `SELECT RIGHT(telefone, 9) AS nove, criadoEm, texto FROM whatsappMensagens
          WHERE direccao = 'in' AND (texto REGEXP '[(][AGFIOD][0-9]([.][0-9])?[)]' OR texto LIKE '%ncontrei%')
          ORDER BY id`,
      ),
      ler(
        `SELECT RIGHT(telefone, 9) AS nove, criadoEm, texto FROM whatsappMensagens
          WHERE direccao = 'in' AND (${PISTAS_DE_QUEIXA.map(() => "texto LIKE ?").join(" OR ")})`,
        PISTAS_DE_QUEIXA.map((p) => `%${p}%`),
      ),
      import("./tempos-das-propostas-na-base").then((m) => m.propostasDosPedidosDaBase()),
    ]);

  // O motivo escrito e quem cancelou, por pedido.
  const cancelamento = new Map<number, { autor: string | null; motivo: string | null }>();
  for (const r of registos) {
    cancelamento.set(Number(r.pedidoId), { autor: texto(r.autorTipo), motivo: motivoDoResumo(texto(r.resumo)) });
  }
  const arquivadoPor = new Map<number, RotinaDoArquivo>();
  for (const l of lembretes) arquivadoPor.set(Number(l.pedidoId), "pedir_o_que_falta");
  for (const l of validades) if (!arquivadoPor.has(Number(l.pedidoId))) arquivadoPor.set(Number(l.pedidoId), "validade");
  const canceladoNoSeguimento = new Set<number>();
  for (const s of seguimentos) {
    if (s.canceladoEm != null) canceladoNoSeguimento.add(Number(s.pedidoId));
    else if (!arquivadoPor.has(Number(s.pedidoId))) arquivadoPor.set(Number(s.pedidoId), "seguimento");
  }
  const recomendou = new Set(recomendacoes.map((r) => Number(r.pedidoId)));
  const pagoNoEuPago = new Set(euPago.map((r) => Number(r.pedidoId)));

  // O primeiro código que cada número trouxe no WhatsApp (as mensagens vêm pela ordem).
  const primeiroCodigo = new Map<string, string>();
  for (const m of codigosDoWhatsApp) {
    const n = String(m.nove ?? "");
    if (primeiroCodigo.has(n)) continue;
    const c = codigoDaMensagem(String(m.texto ?? ""));
    if (c) primeiroCodigo.set(n, c);
  }
  // As queixas, por número e quando.
  const queixas = new Map<string, Date[]>();
  const juntarQueixa = (n: string, d: Date | null) => {
    if (n.length === 9 && d) queixas.set(n, [...(queixas.get(n) ?? []), d]);
  };
  for (const p of passagens) juntarQueixa(String(p.nove ?? ""), instanteDaBase(p.criadoEm as Date | string | null));
  for (const m of queixasDoWhatsApp) {
    if (reclamaDoAtendimento(String(m.texto ?? ""))) juntarQueixa(String(m.nove ?? ""), instanteDaBase(m.criadoEm as Date | string | null));
  }

  const fora: PedidoNoCaminho[] = [];
  for (const l of pedidos) {
    const id = Number(l.id);
    const criadoEm = instanteDaBase(l.createdAt as Date | string | null);
    const tel = nove(l.contactPhone);
    const codigo =
      codigoDoPedido({ codigoDeOrigem: l.codigoDeOrigem, origemDaVisita: l.origemDaVisita, origemPedido: texto(l.origemPedido) }) ??
      primeiroCodigo.get(tel) ??
      null;
    const c = cancelamento.get(id);
    const pp = propostas.get(id);
    const estrelas = l.estrelas == null ? null : Number(l.estrelas);
    fora.push({
      id,
      criadoEm,
      servico: texto(l.serviceType),
      canal: canalDoCodigo(codigo),
      status: texto(l.status),
      deTeste:
        eDeTeste(texto(l.contactName), texto(l.contactEmail)) ||
        (l.soDeTeste != null && sim(l.soDeTeste)) ||
        sim(l.feitoPorTeste),
      motivoDoFecho: texto(l.motivoDoFecho),
      motivoEscrito: c?.motivo ?? null,
      canceladoPeloCliente: sim(l.canceladoPeloCliente),
      clienteCancelouNoRegisto: c?.autor === "cliente",
      canceladoNoSeguimento: canceladoNoSeguimento.has(id),
      arquivadoPor: arquivadoPor.get(id) ?? null,
      comPropostas: sim(l.comProposta) || (pp?.comPropostas ?? false),
      aoCliente: sim(l.vistoPeloCliente) || l.propostaEnviadaEm != null || l.valorUnicoEm != null,
      primeiraPropostaEm: pp?.primeiraPropostaEm ?? null,
      aoClienteEm: aoClienteEm(
        instanteDaBase(l.propostaEnviadaEm as Date | string | null),
        instanteDaBase(l.valorUnicoEm as Date | string | null),
        pp?.vistoPeloClienteEm ?? null,
      ),
      contratado: sim(l.aceite) || l.precoAceiteEm != null,
      concluido: sim(l.feito) || String(l.status ?? "") === "concluido" || l.concluidoEm != null,
      confirmado: sim(l.confirmado),
      pago: sim(l.pago) || pagoNoEuPago.has(id),
      queixa: criadoEm != null && (queixas.get(tel) ?? []).some((d) => d >= criadoEm),
      estrelas: estrelas != null && Number.isFinite(estrelas) && estrelas >= 1 && estrelas <= 5 ? estrelas : null,
      recomendou: recomendou.has(id),
    });
  }
  cache = { em: Date.now(), valor: fora };
  return fora;
}
