import { NextRequest, NextResponse } from "next/server";
import { requireAdminGeral } from "@/lib/admin-auth-helper";
import { estadoDasRotinas, contarVermelhas, ponteEmAvaria } from "@/lib/rotinas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * AS ROTINAS, no backoffice — 27-10-2026 (decisão d7).
 *
 * Uma linha por rotina da Vercel: a última passagem (há quantos segundos, no
 * relógio da base), se correu bem e porquê, e vermelha quando falhou ou
 * passou mais de 2× o intervalo sem passar (`rotinas.ts`). Só leitura, e só
 * do administrador: fora da lista do assistente (`papel-do-painel.ts`) e com
 * `requireAdminGeral` como segunda tranca.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdminGeral(req);
  if (err) return err;
  try {
    const { ultimaPassagemDeCadaRotina } = await import("@/lib/licoes-da-vitoria-na-base");
    const { ultimas, carimbosHaSegundos } = await ultimaPassagemDeCadaRotina();
    const estados = estadoDasRotinas(ultimas, carimbosHaSegundos);
    // d1 (23-11-2026): o espaço da base — o alarme dos 85 % do volume do Railway. Uma falha a medir não derruba as rotinas.
    const { medirOEspaco } = await import("@/lib/espaco-da-base-na-base");
    const espaco = await medirOEspaco().catch(() => null);
    // d33 (01-12-2026): a ponte do WhatsApp calada soma 1.
    const { haQuantoAPonteVeio } = await import("@/lib/ponte-calada-na-base");
    const ponteHaS = await haQuantoAPonteVeio().catch(() => null);
    const ponteCalada = ponteEmAvaria(ponteHaS, new Date());
    return NextResponse.json({
      estados,
      vermelhas: contarVermelhas(estados) + (espaco?.alarme ? 1 : 0) + (ponteCalada ? 1 : 0),
      espaco,
      ponte: { calada: ponteCalada, haSegundos: ponteHaS },
    });
  } catch (e) {
    console.error("[admin/rotinas GET]", e);
    return NextResponse.json({ error: "As rotinas não carregaram." }, { status: 500 });
  }
}
