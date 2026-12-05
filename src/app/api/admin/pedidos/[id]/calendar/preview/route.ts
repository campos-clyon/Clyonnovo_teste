import { NextRequest, NextResponse } from "next/server";
import { getSimulatorOrderById } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth-helper";
import {
  isMudancaType,
  getMovingAddresses,
  generateOperationalSummary,
  buildStructuredDescription,
  buildFullCalendarDescription,
} from "@/lib/calendar-helpers";

export const runtime = "nodejs";

// GET /api/admin/pedidos/[id]/calendar/preview
// Returns the full calendar description (AI summary + structured data)
// that will be sent to Google Calendar. Used by the modal to pre-fill
// the editable description textarea before the user confirms scheduling.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // ⚠️ Isto verificava apenas que existia um token válido, e mais nada.
  //
  // A resposta traz a descrição completa do pedido — nome, telefone, email,
  // morada, andar, elevador e observações do cliente. Com um id na barra do
  // endereço e um token de qualquer conta, dava para percorrer 1, 2, 3… e
  // recolher os dados pessoais de todos os clientes.
  //
  // Passa pelo mesmo crivo da rota irmã, GET /api/admin/pedidos/[id]:
  // administrador, ou assistente com a conta activa.
  const { err } = await requireAdmin(req);
  if (err) return err;

  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isFinite(orderId)) {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const order = await getSimulatorOrderById(orderId);
  if (!order) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });

  let operationalSummary = "";
  let iaUsada = false;
  try {
    operationalSummary = await generateOperationalSummary(order as Record<string, any>);
    iaUsada = true;
  } catch (e: any) {
    console.error("[calendar/preview] o resumo da IA falhou, fica a descrição estruturada:", e?.message);
  }

  const structuredPart = buildStructuredDescription(order as Record<string, any>, null, orderId);
  const calendarDescription = buildFullCalendarDescription(operationalSummary, structuredPart);

  const isMov = isMudancaType(order.serviceType);
  const { originAddress, destinationAddress } = isMov
    ? getMovingAddresses(order as Record<string, any>)
    : { originAddress: "", destinationAddress: "" };

  return NextResponse.json({
    ok: true,
    calendarDescription,
    iaUsada,
    isMov,
    originAddress,
    destinationAddress,
  });
}
