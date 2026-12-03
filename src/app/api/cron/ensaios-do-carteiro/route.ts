import { NextRequest, NextResponse } from "next/server";
import { carimbarPassagem } from "@/lib/licoes-da-vitoria-na-base";
import { bearerConfere } from "@/lib/segredo-igual";

/**
 * OS ENSAIOS DO CARTEIRO — de 15 em 15 min (d197, 03-12-2026).
 *
 * As automações novas da d197 correm primeiro aqui, EM ENSAIO: escrevem o que
 * fariam e não enviam nada a clientes nem a parceiros, nem mudam pedidos.
 *   · F2.3 — o valor único sozinho dentro da regra (`valorUnicoEnsaio`);
 *   · F2.8 — o pedido de avaliação depois de pago, pelo carteiro em ensaio.
 * As contas aparecem nas Configs, no cartão do carteiro.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  // Falha fechada, como os outros crons: sem CRON_SECRET, recusa.
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron/ensaios-do-carteiro] CRON_SECRET não definido — recusado");
    return NextResponse.json({ error: "Não configurado" }, { status: 503 });
  }
  if (!bearerConfere(req.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  try {
    const r = await carimbarPassagem(
      "ensaios-do-carteiro",
      async () => {
        const { ensaioDoValorUnico } = await import("@/lib/valor-unico-sozinho-na-base");
        const valorUnico = await ensaioDoValorUnico();
        const { ensaioDaAvaliacao } = await import("@/lib/avaliacao-pelo-carteiro-na-base");
        const avaliacao = await ensaioDaAvaliacao(new Date());
        return { valorUnico, avaliacao };
      },
      (p) => ({
        ok: p.valorUnico.falhas + p.avaliacao.falhas === 0,
        motivo: `valor único: ${p.valorUnico.faria} faria, ${p.valorUnico.pessoa} com uma pessoa${p.valorUnico.falhas ? `, ${p.valorUnico.falhas} falha(s)` : ""} · avaliação: ${p.avaliacao.teria} teria pedido, ${p.avaliacao.esperam} à espera`,
        detalhe: p,
      }),
    );
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    console.error("[cron/ensaios-do-carteiro]", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
