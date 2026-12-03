import { NextRequest, NextResponse } from "next/server";
import { enviarOsAvisosDoCancelamentoEmFila } from "@/lib/avisos-do-cancelamento-na-base";
import { bearerConfere } from "@/lib/segredo-igual";
import { carimbarPassagem } from "@/lib/licoes-da-vitoria-na-base";

export const runtime = "nodejs";

/**
 * OS AVISOS DO CANCELAMENTO QUE FICARAM NA FILA — d203 (dono, 03-12-2026).
 *
 * De 10 em 10 minutos: o WhatsApp e o email ao cliente de um cancelamento
 * feito fora da janela (saem às 9h do dia útil seguinte, d186) e os que
 * falharam (até quatro tentativas). Nada sai de um pedido que já não está
 * cancelado. O trabalho é `enviarOsAvisosDoCancelamentoEmFila`.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron/fila-dos-cancelamentos] CRON_SECRET não definido — recusado");
    return NextResponse.json({ error: "Não configurado" }, { status: 503 });
  }
  if (!bearerConfere(req.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  try {
    const r = await carimbarPassagem(
      "fila-dos-cancelamentos",
      () => enviarOsAvisosDoCancelamentoEmFila(),
      (a) => ({
        ok: a.falharam === 0,
        motivo: a.enviados + a.desistidos + a.falharam > 0 ? `${a.enviados} enviado(s), ${a.falharam} por tentar outra vez, ${a.desistidos} de pedidos que voltaram` : null,
      }),
    );
    return NextResponse.json({ ok: true, ...r });
  } catch (error) {
    console.error("[cron/fila-dos-cancelamentos]", error);
    return NextResponse.json({ error: "Falhou" }, { status: 500 });
  }
}
