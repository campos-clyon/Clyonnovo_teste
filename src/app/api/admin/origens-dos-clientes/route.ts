import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { ePeriodo } from "@/lib/origens-dos-clientes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * DE ONDE VÊM OS CLIENTES — d175 (01-12-2026). O balanço do bloco da secção
 * Leads: só números, sem nomes nem telefones. Quem vê os Leads vê isto
 * (`requireAdmin`, como `/api/admin/leads`).
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  const pedido = new URL(req.url).searchParams.get("periodo");
  const periodo = ePeriodo(pedido) ? pedido : "30d";
  try {
    const { balancoDasOrigensNaBase } = await import("@/lib/origens-dos-clientes-na-base");
    const { balanco, falhas } = await balancoDasOrigensNaBase(periodo);
    return NextResponse.json({ periodo, balanco, falhas });
  } catch (e) {
    console.error("[api/admin/origens-dos-clientes]", e);
    return NextResponse.json({ error: "Não foi possível ler as origens." }, { status: 500 });
  }
}
