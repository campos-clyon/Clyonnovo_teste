import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { trabalhosSemEstaFeitoParaAMesa } from "@/lib/avisos-do-dia-do-trabalho-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * OS TRABALHOS QUE PASSARAM À EQUIPA SEM «ESTÁ FEITO» — d149, 29-11-2026. A
 * data passou, a Vitória perguntou ao parceiro «Já está feito?» e no dia
 * seguinte às 10h continuava igual. O cartão «Do nosso lado» põe-nos no
 * «Trabalhos com a data passada», a dizer que o parceiro foi perguntado. Só
 * números de pedido. Só leitura.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  try {
    return NextResponse.json({ pedidos: await trabalhosSemEstaFeitoParaAMesa() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[admin/negociacoes/sem-esta-feito]", e instanceof Error ? e.message : e);
    return NextResponse.json({ pedidos: [], error: "Não foi possível ler." }, { status: 500 });
  }
}
