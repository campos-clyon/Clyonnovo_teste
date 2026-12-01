import { NextRequest, NextResponse } from "next/server";
import { getOrderByToken, confirmarOrcamento, cancelarOrcamentoPeloCliente } from "@/lib/db";
import { notifyNewOrder } from "@/lib/whatsapp";
import { SITE_URL } from "@/lib/seo-data";
import { limitarRotaPublica } from "@/lib/limite-rota-publica";

export const runtime = "nodejs";

/*
 * O TOKEN DO ORÇAMENTO — em hash e com prazo desde a d184 (01-12-2026), como
 * o acesso ao pedido (ver `setOrcamentoToken` e `getOrderByToken` em db.ts).
 * A aprovação no backoffice (/api/admin/pedidos/[id]/approve) gera-o e
 * manda-o por email; vale `DIAS_DO_LINK_DE_ORCAMENTO` dias. E as travas:
 *
 *   · limite por IP, aqui, para ninguém varrer tokens a partir de uma máquina;
 *   · `getOrderByToken` só pergunta à base por um token com a forma dos que se
 *     geram — o resto é «não encontrado» sem consulta, em todos os caminhos.
 */

// GET /api/orcamento/[token] — devolve dados públicos do pedido para a página do cliente
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const limite = await limitarRotaPublica(req, "orcamento-token-ler", 30, 600);
  if (limite.erro) return limite.erro;

  const { token } = await params;
  const order = await getOrderByToken(token);
  if (!order) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }

  // Só devolve dados necessários — nunca expõe notas internas nem dados de outros pedidos
  const o = order as any;
  return NextResponse.json({
    id:                    order.id,
    serviceType:           order.serviceType,
    address:               order.address,
    city:                  order.city,
    description:           order.description,
    precoFinalIva:         o.precoFinalIva,
    dataAgendada:          o.scheduledDate ?? o.dataAgendada ?? null,
    mensagemCliente:       o.mensagemCliente ?? null,
    status:                order.status,
    confirmadoPeloCliente: Boolean(o.confirmadoPeloCliente),
    confirmadoEm:          o.confirmadoEm ?? null,
    canceladoPeloCliente:  Boolean(o.canceladoPeloCliente),
  });
}

// POST /api/orcamento/[token] — { action: "confirmar" | "cancelar" }
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  // Confirmar e cancelar mexem no pedido e avisam a equipa: mais apertado.
  const limite = await limitarRotaPublica(req, "orcamento-token-agir", 10, 600);
  if (limite.erro) return limite.erro;

  const { token } = await params;
  const body = await req.json().catch(() => ({}));
  const action = body?.action as string | undefined;

  if (action === "confirmar") {
    const result = await confirmarOrcamento(token);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

    // Notificar equipa via WhatsApp
    const order = await getOrderByToken(token);
    if (order) {
      const o = order as any;
      notifyNewOrder({
        id:              order.id,
        contactName:     order.contactName ?? null,
        serviceType:     order.serviceType ?? null,
        city:            order.city ?? null,
        address:         order.address ?? null,
        estimateWithVat: o.precoFinalIva?.toString() ?? null,
        backofficeUrl:   `${SITE_URL}/admin/pedidos/${order.id}`,
      });
    }
    return NextResponse.json({ ok: true, action: "confirmado" });
  }

  if (action === "cancelar") {
    const result = await cancelarOrcamentoPeloCliente(token);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

    // Notificar equipa via WhatsApp
    const order = await getOrderByToken(token);
    if (order) {
      const o = order as any;
      const to = process.env.WHATSAPP_TO_NUMBER;
      if (to) {
        const { sendWhatsAppMessage } = await import("@/lib/whatsapp");
        sendWhatsAppMessage({
          to,
          text: `*Cancelamento CLYON #${order.id}*\n\nO cliente ${order.contactName ?? "desconhecido"} cancelou o pedido na página de orçamento.\n\nVer: ${SITE_URL}/admin/pedidos/${order.id}`,
        }).catch(() => {});
      }
    }
    return NextResponse.json({ ok: true, action: "cancelado" });
  }

  return NextResponse.json({ error: "Ação inválida. Use 'confirmar' ou 'cancelar'." }, { status: 400 });
}
