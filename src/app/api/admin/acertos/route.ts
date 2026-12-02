import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { resultadoDoAcertoD192 } from "@/lib/db";
import { acertarAsReferenciasD195SemFalhar, resultadoDoAcertoD195 } from "@/lib/acerto-d195-na-base";

/**
 * OS ACERTOS DE DADOS QUE JÁ CORRERAM — d192 (02-12-2026). Só lê: quando
 * correu o acerto do mínimo de horas e quantos registos mudou (números, nunca
 * nomes). O acerto corre sozinho, uma vez, ao ler as tarifas das mudanças.
 *
 * d195 (02-12-2026): e o das referências antigas, por trabalho, da dívida do
 * parceiro (anuladas, substituídas pelo «Pagar» da carteira). Corre sozinho,
 * uma vez, na conferência de hora a hora; se ainda não correu, esta leitura
 * corre-o (uma vez só — a marca em `acertosDeDados`) e devolve os números.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  await acertarAsReferenciasD195SemFalhar();
  const [d192, d195] = await Promise.all([resultadoDoAcertoD192(), resultadoDoAcertoD195()]);
  return NextResponse.json({ d192, d195 }, { headers: { "Cache-Control": "no-store" } });
}
