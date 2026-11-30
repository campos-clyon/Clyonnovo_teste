import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { resumoPorServico } from "@/lib/resumo-por-servico";
import { linhasDoResumo } from "@/lib/resumo-por-servico-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * O RESUMO POR SERVIÇO, NO INÍCIO — d27, 30-11-2026. SÓ LEITURA (GET, um
 * SELECT). Debaixo de /api/admin/resumo, como o desempenho: quem vê o Início
 * vê isto. Só números e n.º de pedido.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  try {
    const linhas = await linhasDoResumo();
    return NextResponse.json(resumoPorServico(linhas), { headers: { "Cache-Control": "private, max-age=60" } });
  } catch (e) {
    console.error("[admin/resumo/por-servico]", e);
    return NextResponse.json({ error: "Não foi possível carregar o resumo por serviço." }, { status: 500 });
  }
}
