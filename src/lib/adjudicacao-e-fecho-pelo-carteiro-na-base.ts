/**
 * A ADJUDICAÇÃO E O «JÁ FOI FEITO?» DAS 48 H PELO CARTEIRO — d197-F2.1 e
 * F2.7, 03-12-2026. SÓ ENSAIO.
 *
 *   · F2.1 — cada negociação aceite (acordada) nos últimos 3 dias: a
 *     adjudicação sairia ao cliente pelo carteiro, sem esperar pelo clique.
 *     Ficam SEMPRE com a equipa: acima de 500 € com IVA e os trabalhos CLYON
 *     (esses já têm a adjudicação sozinha da d194).
 *   · F2.7 — cada trabalho que o parceiro deu por feito há 48 h ou mais, sem a
 *     confirmação do cliente: a pergunta «já foi feito?» sairia pelo carteiro —
 *     por WhatsApp a quem não tem email.
 *
 * O carteiro só escreve o que faria (canal, janela, uma por dia, duplicados).
 * O texto verdadeiro e o link (que se gera de novo a cada adjudicação) só
 * entram quando o envio ligado for decidido: até lá, estas rotinas não se
 * ligam (`podeLigar: false`). Nada sai, nada se grava no pedido.
 */
import { getPool } from "./db";
import { TAXA_IVA } from "./taxas-plataforma";
import { TECTO_DO_VALOR_UNICO_SOZINHO_COM_IVA } from "./valor-unico-sozinho";

export type ResultadoDoEnsaio = { vistos: number; teria: number; esperam: number; nao: number; comAEquipa: number; falhas: number };
const vazio = (): ResultadoDoEnsaio => ({ vistos: 0, teria: 0, esperam: 0, nao: 0, comAEquipa: 0, falhas: 0 });

/** O texto que ficaria marcado no ensaio — nunca sai (a rotina não se liga). */
export const TEXTO_DO_ENSAIO = (o: string, pedidoId: number) => `[ensaio d197] ${o} do pedido #${pedidoId}`;

function contar(r: ResultadoDoEnsaio, res: unknown) {
  const estado = res && typeof res === "object" && "estado" in res ? (res as { estado: string }).estado : null;
  if (estado === "teria_enviado") r.teria += 1;
  else if (estado === "esperar") r.esperam += 1;
  else if (estado === "nao") r.nao += 1;
  else if (estado == null && res == null) r.falhas += 1;
}

export async function ensaioDaAdjudicacao(agora = new Date()): Promise<ResultadoDoEnsaio> {
  const r = vazio();
  const pool = await getPool();
  if (!pool) return r;
  const { modoDaRotina, porNoCarteiro } = await import("./carteiro-do-cliente-na-base");
  if ((await modoDaRotina("adjudicacao")) === "desligado") return r;
  const [rows] = (await pool.execute(
    `SELECT n.id, n.pedidoId, n.valorAcordado, n.ofertaClyon, o.contactPhone, o.contactEmail
       FROM negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.estado = 'acordada'
        AND n.contratadaEm > NOW() - INTERVAL 3 DAY
        AND o.anonimizadoEm IS NULL
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'rejeitado', 'arquivado'))
      ORDER BY n.id DESC
      LIMIT 100`,
  )) as [Array<Record<string, unknown>>, unknown];
  for (const x of rows) {
    r.vistos += 1;
    const valor = Number(x.valorAcordado);
    const comIva = Number.isFinite(valor) ? valor * (1 + TAXA_IVA) : NaN;
    // Sempre com a equipa: sem valor, acima de 500 € com IVA, e os trabalhos CLYON (d194 já trata).
    if (!Number.isFinite(comIva) || comIva > TECTO_DO_VALOR_UNICO_SOZINHO_COM_IVA || x.ofertaClyon != null) {
      r.comAEquipa += 1;
      continue;
    }
    const pedidoId = Number(x.pedidoId);
    const telefone = (x.contactPhone as string | null) ?? null;
    const email = (x.contactEmail as string | null) ?? null;
    const texto = TEXTO_DO_ENSAIO("adjudicação", pedidoId);
    const res = await porNoCarteiro(
      {
        rotina: "adjudicacao",
        pedidoId,
        evento: `adjudicacao_n${Number(x.id)}`,
        contacto: { telefone, email },
        textos: { whatsapp: telefone ? texto : null, email: email ? { assunto: texto, texto } : null },
        // O negócio fechado é a notícia do dia: passa à frente da «uma por dia» (dentro da janela).
        urgenteDoDia: true,
        agora,
      },
      "ensaio",
    ).catch(() => null);
    contar(r, res);
  }
  return r;
}

export async function ensaioDoFecho48h(agora = new Date()): Promise<ResultadoDoEnsaio> {
  const r = vazio();
  const pool = await getPool();
  if (!pool) return r;
  const { modoDaRotina, porNoCarteiro } = await import("./carteiro-do-cliente-na-base");
  if ((await modoDaRotina("fecho_48h")) === "desligado") return r;
  const [rows] = (await pool.execute(
    `SELECT n.id, n.pedidoId, o.contactPhone, o.contactEmail
       FROM negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.estado = 'acordada'
        AND n.execucaoEnviadaEm IS NOT NULL
        AND n.confirmadoEm IS NULL
        AND n.execucaoEnviadaEm <= NOW() - INTERVAL 48 HOUR
        AND n.execucaoEnviadaEm > NOW() - INTERVAL 10 DAY
        AND o.anonimizadoEm IS NULL
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'rejeitado', 'arquivado'))
      ORDER BY n.id DESC
      LIMIT 100`,
  )) as [Array<Record<string, unknown>>, unknown];
  for (const x of rows) {
    r.vistos += 1;
    const pedidoId = Number(x.pedidoId);
    const telefone = (x.contactPhone as string | null) ?? null;
    const email = (x.contactEmail as string | null) ?? null;
    const texto = TEXTO_DO_ENSAIO("«já foi feito?»", pedidoId);
    const res = await porNoCarteiro(
      {
        rotina: "fecho_48h",
        pedidoId,
        evento: `fecho48_n${Number(x.id)}`,
        contacto: { telefone, email },
        textos: { whatsapp: telefone ? texto : null, email: email ? { assunto: texto, texto } : null },
        agora,
      },
      "ensaio",
    ).catch(() => null);
    contar(r, res);
  }
  return r;
}
