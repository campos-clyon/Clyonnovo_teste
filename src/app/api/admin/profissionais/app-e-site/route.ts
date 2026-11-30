import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { appESiteDosParceiros } from "@/lib/app-e-site-dos-parceiros-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * QUEM USA A APP E QUEM USA O SITE — d171 (30-11-2026).
 *
 * Debaixo de /api/admin/profissionais/, e por isso só para quem tem a secção
 * Profissionais (papel-do-painel.ts). Só lê. Sai o nome do parceiro, as
 * datas e, para o aviso da app, se há WhatsApp — nunca o telefone nem o email.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  try {
    return NextResponse.json(await appESiteDosParceiros(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[admin/profissionais/app-e-site]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Não consegui ler a lista." }, { status: 500 });
  }
}
