import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { desfazerConcluido } from "@/lib/desfazer-concluido-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * «AINDA NÃO FOI FEITO» — d176 (CEO e dono, 01-12-2026). Desfaz o concluído
 * de um pedido dado por feito por engano: o trabalho volta a acordado com o
 * mesmo parceiro e o mesmo valor. Só sem dinheiro recebido, faturas, nota ou
 * referências — senão 409 com o porquê. Não envia nada a ninguém; devolve o
 * que o concluído já tinha mandado (`jaSaiu`), para a equipa saber.
 *
 * O botão está no cartão da Mesa (negociações e Trabalhos CLYON).
 */
export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  let corpo: { pedidoId?: unknown };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }
  const pedidoId = Number(corpo.pedidoId);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  try {
    const r = await desfazerConcluido(pedidoId, `CLYON (${colab?.nome ?? "a equipa"})`);
    if (!r.ok) return NextResponse.json({ error: r.erro, razoes: r.razoes }, { status: r.status });
    return NextResponse.json(r);
  } catch (e) {
    console.error("[api/admin/negociacoes/desfazer-concluido]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Não foi possível desfazer o concluído." }, { status: 500 });
  }
}
