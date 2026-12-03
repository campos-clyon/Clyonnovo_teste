/**
 * O PEDIDO DE AVALIAÇÃO PELO CARTEIRO, NA BASE — d197-F2.8, 03-12-2026.
 *
 * Varre os trabalhos pagos e por avaliar e põe cada um no carteiro, SEMPRE em
 * ensaio: o carteiro só escreve o que faria (canal, janela, uma por dia). Nada
 * sai — a rotina «avaliacao» não se pode ligar (`podeLigar: false`).
 */
import { getPool } from "./db";
import { instanteDaBase } from "./hora-de-lisboa";
import { EVENTO_DA_AVALIACAO, podePedirAAvaliacao, textosDaAvaliacao, type TrabalhoParaAvaliar } from "./avaliacao-pelo-carteiro";

export type ResultadoDoEnsaioDaAvaliacao = { vistos: number; teria: number; esperam: number; nao: number; falhas: number };

export async function ensaioDaAvaliacao(agora = new Date()): Promise<ResultadoDoEnsaioDaAvaliacao> {
  const r: ResultadoDoEnsaioDaAvaliacao = { vistos: 0, teria: 0, esperam: 0, nao: 0, falhas: 0 };
  const pool = await getPool();
  if (!pool) return r;
  const [rows] = (await pool.execute(
    `SELECT n.id AS negociacaoId, n.pedidoId, n.confirmadoEm, n.avaliadoEm,
            COALESCE(n.pagoEm, n.clienteDisseQuePagouEm, n.pagamentoDeclaradoEm) AS pagoEm,
            o.contactName, o.contactPhone, o.contactEmail, p.name AS parceiro
       FROM negociacoes n
       JOIN simulatorOrders o ON o.id = n.pedidoId
       JOIN providers p ON p.id = n.providerId
      WHERE n.estado = 'acordada'
        AND n.avaliadoEm IS NULL
        AND n.confirmadoEm IS NOT NULL
        AND COALESCE(n.pagoEm, n.clienteDisseQuePagouEm, n.pagamentoDeclaradoEm) > NOW() - INTERVAL 15 DAY
        AND o.anonimizadoEm IS NULL
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'rejeitado'))
      ORDER BY n.id DESC
      LIMIT 100`,
  )) as [Array<Record<string, unknown>>, unknown];
  if (rows.length === 0) return r;
  const { modoDaRotina, porNoCarteiro } = await import("./carteiro-do-cliente-na-base");
  // Desligada nas Configs, nem o ensaio corre.
  if ((await modoDaRotina("avaliacao")) === "desligado") return r;
  for (const x of rows) {
    const t: TrabalhoParaAvaliar = {
      negociacaoId: Number(x.negociacaoId),
      pedidoId: Number(x.pedidoId),
      nomeDoCliente: (x.contactName as string | null) ?? null,
      parceiro: (x.parceiro as string | null) ?? null,
      confirmadoEm: instanteDaBase(x.confirmadoEm as Date | string | null),
      pagoEm: instanteDaBase(x.pagoEm as Date | string | null),
      avaliadoEm: instanteDaBase(x.avaliadoEm as Date | string | null),
    };
    if (!podePedirAAvaliacao(t, agora)) continue;
    r.vistos += 1;
    const telefone = (x.contactPhone as string | null) ?? null;
    const email = (x.contactEmail as string | null) ?? null;
    const textos = textosDaAvaliacao(t);
    const res = await porNoCarteiro(
      {
        rotina: "avaliacao",
        pedidoId: t.pedidoId,
        evento: EVENTO_DA_AVALIACAO(t.negociacaoId),
        versao: 1,
        contacto: { telefone, email },
        textos: { ...textos, whatsapp: telefone ? textos.whatsapp : null, email: email ? textos.email : null },
        agora,
      },
      // Sempre ensaio: esta rotina ainda não tem envio ligado.
      "ensaio",
    ).catch(() => null);
    const estado = res && "estado" in res ? res.estado : null;
    if (estado === "teria_enviado") r.teria += 1;
    else if (estado === "esperar") r.esperam += 1;
    else if (estado === "nao") r.nao += 1;
    else if (estado == null) r.falhas += 1;
  }
  return r;
}
