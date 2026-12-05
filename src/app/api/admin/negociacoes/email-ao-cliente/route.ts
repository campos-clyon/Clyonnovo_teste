import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { textoLivre, MAXIMO_DO_TEXTO_LIVRE } from "@/lib/email-sem-whatsapp";

export const runtime = "nodejs";

/**
 * «ESCREVER AO CLIENTE POR EMAIL» — d229 (CEO e dono, 05-12-2026).
 *
 * Para quem não tem WhatsApp: o texto livre da equipa vai ao email do pedido
 * (nunca a um endereço que venha do corpo da chamada), com o assunto
 * «Pedido #N — mensagem da CLYON», pelo remetente de sempre, e fica no
 * histórico do pedido com quem o escreveu.
 */
export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  let corpo: { pedidoId?: unknown; texto?: unknown };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }
  const pedidoId = Number(corpo.pedidoId);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }
  const texto = textoLivre(corpo.texto);
  if (!texto) {
    return NextResponse.json({ error: `Escreva a mensagem (até ${MAXIMO_DO_TEXTO_LIVRE} caracteres).` }, { status: 400 });
  }
  const { escreverAoClientePorEmail } = await import("@/lib/email-sem-whatsapp-na-base");
  const r = await escreverAoClientePorEmail(pedidoId, texto, colab ? { id: colab.id, nome: colab.nome, role: colab.papel } : null);
  if (!r.ok) return NextResponse.json({ error: r.porque }, { status: 409 });
  return NextResponse.json({ ok: true });
}
