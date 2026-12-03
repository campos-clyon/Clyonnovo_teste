import { NextRequest, NextResponse } from "next/server";
import { requireAdminGeral } from "@/lib/admin-auth-helper";
import { eRotinaDoCarteiro, ensaioLimpo, MODOS_DA_ROTINA, PORQUE_NAO_SE_LIGA, ROTINAS_DO_CARTEIRO, type ModoDaRotina } from "@/lib/carteiro-do-cliente";
import { mudarModoDaRotina, painelDoCarteiro } from "@/lib/carteiro-do-cliente-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * O CARTEIRO DO CLIENTE NAS CONFIGS — d197-F1, 03-12-2026.
 *
 * GET: o modo de cada rotina e as contas do ensaio dos últimos 7 dias; e as
 * contas do ensaio do valor único sozinho (d197-F2.3, 14 dias).
 * POST: muda o modo de uma rotina. Só o administrador; para LIGAR
 * escreve-se «LIGAR». A mudança fica no registo permanente.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdminGeral(req);
  if (err) return err;
  try {
    // d197-F2.3: as contas do ensaio do valor único sozinho (nada sai; só para decidir o limite).
    const { contasDoEnsaioDoValorUnico } = await import("@/lib/valor-unico-sozinho-na-base");
    const valorUnico = await contasDoEnsaioDoValorUnico(14).catch(() => null);
    return NextResponse.json({ ...(await painelDoCarteiro(7)), valorUnico }, { headers: { "Cache-Control": "no-store" } });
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
  if (modo === "ligado") {
    // d197: só se liga o que tem envio ligado, e só com o ensaio limpo (zero fora da janela, zero duplicados).
    if (!ROTINAS_DO_CARTEIRO[corpo.rotina].podeLigar) return NextResponse.json({ error: PORQUE_NAO_SE_LIGA }, { status: 409 });
    const painel = await painelDoCarteiro(7).catch(() => null);
    const contas = painel?.rotinas.find((r) => r.rotina === corpo.rotina)?.contas ?? undefined;
    if (!ensaioLimpo(contas)) {
      return NextResponse.json({ error: "O ensaio ainda não está limpo (é preciso pelo menos uma decisão, zero fora da janela e zero duplicados)." }, { status: 409 });
    }
  }
  try {
    await mudarModoDaRotina(corpo.rotina, modo, colab?.nome?.trim() || "administrador");
    return NextResponse.json(await painelDoCarteiro(7));
  } catch (e) {
    console.error("[admin/carteiro]", e);
    return NextResponse.json({ error: "Não foi possível mudar o carteiro." }, { status: 500 });
  }
}
