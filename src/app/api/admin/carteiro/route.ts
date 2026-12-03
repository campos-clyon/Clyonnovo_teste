import { NextRequest, NextResponse } from "next/server";
import { requireAdminGeral } from "@/lib/admin-auth-helper";
import { eRotinaDoCarteiro, MODOS_DA_ROTINA, type ModoDaRotina } from "@/lib/carteiro-do-cliente";
import { mudarModoDaRotina, painelDoCarteiro } from "@/lib/carteiro-do-cliente-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * O CARTEIRO DO CLIENTE NAS CONFIGS — d197-F1, 03-12-2026.
 *
 * GET: o modo de cada rotina e as contas do ensaio dos últimos 7 dias.
 * POST: muda o modo de uma rotina. Só o administrador; para LIGAR
 * escreve-se «LIGAR». A mudança fica no registo permanente.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdminGeral(req);
  if (err) return err;
  try {
    return NextResponse.json(await painelDoCarteiro(7), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[admin/carteiro]", e);
    return NextResponse.json({ error: "Não foi possível ler o carteiro." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdminGeral(req);
  if (err) return err;
  let corpo: { rotina?: unknown; modo?: unknown; confirmacao?: unknown };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  if (!eRotinaDoCarteiro(corpo.rotina)) return NextResponse.json({ error: "Rotina desconhecida." }, { status: 400 });
  if (!(MODOS_DA_ROTINA as readonly unknown[]).includes(corpo.modo)) {
    return NextResponse.json({ error: "Modo inválido." }, { status: 400 });
  }
  const modo = corpo.modo as ModoDaRotina;
  if (modo === "ligado" && String(corpo.confirmacao ?? "").trim().toUpperCase() !== "LIGAR") {
    return NextResponse.json({ error: "Para ligar, escreva LIGAR." }, { status: 400 });
  }
  try {
    await mudarModoDaRotina(corpo.rotina, modo, colab?.nome?.trim() || "administrador");
    return NextResponse.json(await painelDoCarteiro(7));
  } catch (e) {
    console.error("[admin/carteiro]", e);
    return NextResponse.json({ error: "Não foi possível mudar o carteiro." }, { status: 500 });
  }
}
