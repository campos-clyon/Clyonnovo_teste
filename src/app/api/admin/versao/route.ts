import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { versaoDoServidor } from "@/lib/versao-do-backoffice";

/**
 * A VERSÃO QUE ESTÁ PUBLICADA AGORA — d161 (29-11-2026). O backoffice pergunta
 * de vez em quando; se não for a dele, há uma versão nova (ver
 * `VersaoNovaDoBackoffice`). Sem cache: a resposta é sempre a do servidor que
 * está no ar.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  return NextResponse.json({ versao: versaoDoServidor() }, { headers: { "Cache-Control": "no-store" } });
}
