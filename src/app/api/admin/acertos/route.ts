import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { resultadoDoAcertoD192 } from "@/lib/db";

/**
 * OS ACERTOS DE DADOS QUE JÁ CORRERAM — d192 (02-12-2026). Só lê: quando
 * correu o acerto do mínimo de horas e quantos registos mudou (números, nunca
 * nomes). O acerto corre sozinho, uma vez, ao ler as tarifas das mudanças.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  return NextResponse.json({ d192: await resultadoDoAcertoD192() }, { headers: { "Cache-Control": "no-store" } });
}
