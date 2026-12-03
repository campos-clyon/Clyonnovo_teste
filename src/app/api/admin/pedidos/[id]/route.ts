import { NextRequest, NextResponse } from "next/server";
import { avisarDoCancelamento } from "@/lib/avisar-cancelamento";
import { motivoAoProfissional, motivoLimpo } from "@/lib/fim-do-pedido";
import { gravarMotivoDoFecho, negociacoesDoPedido } from "@/lib/db";
import { exigirMotivoDoFecho, fechaOPedido } from "@/lib/motivo-do-fecho";
import { saidaDoConcluidoRecusada } from "@/lib/desfazer-concluido";
import { getSimulatorOrderById, updateSimulatorOrder, markOrderAsViewed, deleteSimulatorOrder, TrabalhoEmCurso } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { instanteEmLisboa } from "@/lib/hora-de-lisboa";
import {
  emailDoPedidoMuda,
  registarEmailDoPedidoMudado,
  SO_O_ADMINISTRADOR_MUDA_O_EMAIL_DO_PEDIDO,
} from "@/lib/email-do-pedido";

export const runtime = "nodejs";

// Administrador, ou assistente com a conta activa. O DELETE, mais abaixo,
// volta a perguntar pelo papel: apagar é só do administrador.
async function authenticate(req: NextRequest) {
  return requireAdmin(req);
}

// GET /api/admin/pedidos/[id]
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { err, colab } = await authenticate(req);
  if (err) return err;
  const { id } = await params;

  const order = await getSimulatorOrderById(Number(id));
  if (!order) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });

  // Mark as viewed when opened (if not already viewed)
  if (order.viewedAt === null || order.viewedAt === undefined) {
    await markOrderAsViewed(Number(id)).catch(() => {});
  }

  /*
   * QUEM TEM O TRABALHO — 11-11-2026 (o #505). O editor diz, antes de gravar
   * o valor, com quem o trabalho fica; e o «Duplicar» propõe o mesmo.
   */
  let atribuido: { providerId: number; profissional: string } | null = null;
  try {
    const n = (await negociacoesDoPedido(Number(id))).find((x) => x.estado === "acordada");
    if (n) atribuido = { providerId: Number(n.providerId), profissional: String(n.profissionalNome ?? "") };
  } catch {
    /* sem negociações legíveis, sem atribuído */
  }

  /*
   * A DESCRIÇÃO NOUTRA LÍNGUA (d46): o painel mostra o botão «Traduzir para
   * português» nos pedidos antigos que ainda a têm assim. A detecção é a do
   * servidor — a mesma que traduz ao gravar.
   */
  let descricaoNoutraLingua = false;
  try {
    const { temOutraLingua } = await import("@/lib/descricao-em-portugues");
    descricaoNoutraLingua = temOutraLingua(order.description);
  } catch {
    /* sem detecção, sem botão */
  }

  return NextResponse.json({ order: { ...order, descricaoNoutraLingua }, atribuido });
}

// PATCH /api/admin/pedidos/[id]
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { err, colab } = await authenticate(req);
  if (err) return err;
  const { id } = await params;

  const order = await getSimulatorOrderById(Number(id));
  if (!order) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Body JSON inválido." }, { status: 400 });
  }

  // O email do pedido é do administrador, e fica registado (d24, 10-11-2026).
  const emailDoPedido = emailDoPedidoMuda(
    order.contactEmail,
    "contactEmail" in body ? (body.contactEmail ?? "") : undefined,
  );
  if (emailDoPedido.muda && colab?.papel !== "admin") {
    return NextResponse.json({ ok: false, error: SO_O_ADMINISTRADOR_MUDA_O_EMAIL_DO_PEDIDO, message: SO_O_ADMINISTRADOR_MUDA_O_EMAIL_DO_PEDIDO }, { status: 403 });
  }

  // d176: um concluído só volta a um estado aberto pelo «Ainda não foi feito» (desfazer-concluido.ts).
  const saidaRecusada = saidaDoConcluidoRecusada(order.status, body.status);
  if (saidaRecusada) return NextResponse.json({ ok: false, error: saidaRecusada, message: saidaRecusada }, { status: 409 });

  // Ao tomar um pedido sem enviar assignedAt, preenche agora
  if (body.assignedToId != null && !body.assignedAt) {
    body.assignedAt = new Date();
  }

  /*
   * A DATA DO CAMPO É HORA DE LISBOA — 01-10-2026.
   *
   * Chegava em texto, `2026-10-01T15:00`, e ia tal e qual para a base, que a
   * guardava como se fosse a hora certa. Com a base lida em UTC (`db.ts`),
   * passa a ir como instante: as 15h de Lisboa, e não as 15h de Greenwich.
   */
  if (typeof body.dataAgendada === "string" && body.dataAgendada.trim()) {
    const d = instanteEmLisboa(body.dataAgendada);
    if (!d) return NextResponse.json({ ok: false, message: "Data inválida." }, { status: 400 });
    body.dataAgendada = d;
  }

  // S19 (BO10): «Rejeitar»/cancelar pelo modal avisa quem tinha proposta ou trabalho (o cliente já recebe o aviso do estado).
  const fecha =
    typeof body.status === "string" &&
    ["cancelado", "rejeitado", "arquivado"].includes(body.status) &&
    !["cancelado", "rejeitado", "arquivado"].includes(String(order.status ?? ""));
  // d54 (16-11-2026): cancelar, rejeitar ou arquivar pede a escolha do motivo.
  const motivoDoFecho = fechaOPedido(order.status, body.status) ? exigirMotivoDoFecho(body) : null;
  if (motivoDoFecho && !motivoDoFecho.ok) {
    return NextResponse.json({ ok: false, error: motivoDoFecho.erro, message: motivoDoFecho.erro, precisaDeMotivo: true }, { status: 422 });
  }
  // Não são colunas que se escrevam por aqui: gravam-se à parte, depois.
  delete body.motivoDoFecho;
  delete body.quantoQueriaPagar;
  const negociacoesAntes = fecha ? await negociacoesDoPedido(Number(id)).catch(() => []) : [];

  try {
    await updateSimulatorOrder(Number(id), body as Parameters<typeof updateSimulatorOrder>[1], {
      motivo: motivoAoProfissional(null, motivoDoFecho?.ok ? motivoDoFecho.motivo : null),
      // d203: num cancelamento, o porquê que pode ir ao cliente (`avisarTodosDoCancelamento`).
      porQuem: "clyon",
      chaveDoMotivo: motivoDoFecho?.ok ? motivoDoFecho.motivo : null,
    });
  } catch (err: any) {
    console.error("[v0] PATCH /api/admin/pedidos/[id] updateSimulatorOrder error:", err?.message);
    return NextResponse.json(
      { ok: false, message: "Não foi possível atualizar o pedido. " + (err?.message ?? "") },
      { status: 500 }
    );
  }

  if (emailDoPedido.muda) {
    await registarEmailDoPedidoMudado({
      pedidoId: Number(id),
      antes: emailDoPedido.antes,
      depois: emailDoPedido.depois,
      colab,
      onde: "ficha do pedido",
    });
  }

  if (motivoDoFecho?.ok) {
    await gravarMotivoDoFecho(
      Number(id),
      motivoDoFecho.motivo,
      motivoDoFecho.quantoQueriaPagar,
      colab ? { id: colab.id, nome: colab.nome, role: colab.papel } : null,
    ).catch((e) => console.error("[pedidos/[id]] motivo:", e instanceof Error ? e.message : e));
  }

  if (fecha) {
    await avisarDoCancelamento({ pedidoId: Number(id), negociacoes: negociacoesAntes, motivo: null, porQuem: "clyon", semAvisoAoCliente: true });
  }

  const updated = await getSimulatorOrderById(Number(id));
  return NextResponse.json({ ok: true, order: updated, message: "Pedido atualizado com sucesso." });
}

// DELETE /api/admin/pedidos/[id]
// Apenas admin geral pode excluir pedidos.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { err, colab } = await authenticate(req);
  if (err) return err;
  if (colab!.papel !== "admin") {
    return NextResponse.json({ error: "Apenas administradores podem apagar pedidos." }, { status: 403 });
  }
  const { id } = await params;

  const order = await getSimulatorOrderById(Number(id));
  if (!order) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });

  // d94: o motivo para os profissionais que o tinham — opcional, no corpo.
  const corpo = (await req.json().catch(() => null)) as { motivo?: unknown } | null;
  const motivoAoProfissional = motivoLimpo(typeof corpo?.motivo === "string" ? corpo.motivo : null);
  try {
    await deleteSimulatorOrder(Number(id), {
      motivo: motivoAoProfissional?.slice(0, 120) || "apagado no backoffice",
      autorNome: colab!.nome ?? null,
      motivoAoProfissional,
    });
  } catch (e) {
    if (e instanceof TrabalhoEmCurso) {
      return NextResponse.json({ error: e.message }, { status: 409 });
    }
    throw e;
  }
  return NextResponse.json({ ok: true, message: "Pedido apagado." });
}
