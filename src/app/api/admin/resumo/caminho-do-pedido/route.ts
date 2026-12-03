import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { caminhoDoPedidoDaBase } from "@/lib/caminho-do-pedido-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * O CAMINHO DO PEDIDO, NO INÍCIO — d197-F0, 03-12-2026.
 *
 * Só leitura, debaixo de /api/admin/resumo (quem vê o Início vê isto). Os
 * pedidos dos últimos `?dias=` (7, 30 ou 90; 30 por omissão): quantos chegaram
 * a cada passo, em quanto tempo, e as passagens à equipa por motivo. Só
 * contagens, sem dados de pessoas.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  try {
    const pedido = Number(req.nextUrl.searchParams.get("dias"));
    const dias = pedido === 7 || pedido === 90 ? pedido : 30;
    return NextResponse.json(await caminhoDoPedidoDaBase(dias), {
      headers: { "Cache-Control": "private, max-age=60" },
    });
  } catch (e) {
    console.error("[admin/resumo/caminho-do-pedido]", e);
    return NextResponse.json({ error: "Não foi possível carregar o caminho do pedido." }, { status: 500 });
  }
}
