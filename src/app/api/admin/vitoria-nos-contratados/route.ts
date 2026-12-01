import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { accaoDaEquipa, vitoriaNosContratadosParaAMesa } from "@/lib/dia-dos-contratados-da-vitoria-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * A VITÓRIA NOS CONTRATADOS — d180 (01-12-2026). Para a Mesa.
 *
 * GET: cada contratado sem dia (ou com o dia passado sem «Está feito») com o
 * que a Vitória já fez («Vitória pediu o dia a 02/12 · 2.ª a 04/12») e o que
 * faria agora (o ensaio da passagem: nada sai nem se grava). Só números.
 *
 * POST `{ pedidoId, accao: "mandar" | "parar" | "retomar" }`: os botões da
 * equipa no cartão. Quem carregou fica no histórico do pedido.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  try {
    return NextResponse.json(await vitoriaNosContratadosParaAMesa());
  } catch (e) {
    console.error("[api/admin/vitoria-nos-contratados]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Não foi possível ler o que a Vitória fez nos contratados." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;
  let corpo: { pedidoId?: unknown; accao?: unknown };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const pedidoId = Number(corpo.pedidoId);
  const accao = corpo.accao;
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) return NextResponse.json({ error: "Pedido não indicado." }, { status: 400 });
  if (accao !== "mandar" && accao !== "parar" && accao !== "retomar") return NextResponse.json({ error: "Acção desconhecida." }, { status: 400 });
  try {
    const r = await accaoDaEquipa(pedidoId, accao, colab?.nome ?? "A equipa");
    return NextResponse.json(r, { status: r.ok ? 200 : 409 });
  } catch (e) {
    console.error("[api/admin/vitoria-nos-contratados POST]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Não foi possível falar com a Vitória." }, { status: 500 });
  }
}
