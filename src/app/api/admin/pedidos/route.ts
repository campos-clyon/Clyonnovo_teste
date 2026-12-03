import { NextRequest, NextResponse } from "next/server";
import {
  getAllSimulatorOrders,
  updateSimulatorOrder,
  deleteSimulatorOrder,
  TrabalhoEmCurso,
  countSimulatorOrdersByStatus,
  getSimulatorOrderById,
  categoriasDosPedidos,
} from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { exigirMotivoDoFecho, fechaOPedido } from "@/lib/motivo-do-fecho";
import { saidaDoConcluidoRecusada } from "@/lib/desfazer-concluido";
import { motivoAoProfissional, motivoLimpo } from "@/lib/fim-do-pedido";
import { gravarMotivoDoFecho } from "@/lib/db";
import { instanteEmLisboa } from "@/lib/hora-de-lisboa";
import {
  emailDoPedidoMuda,
  registarEmailDoPedidoMudado,
  SO_O_ADMINISTRADOR_MUDA_O_EMAIL_DO_PEDIDO,
} from "@/lib/email-do-pedido";

export const runtime = "nodejs";

function sanitizeOrders(orders: any[]): any[] {
  return orders.map((o) => {
    const safe: Record<string, unknown> = { ...o };
    for (const k of Object.keys(safe)) {
      const v = safe[k];
      if (v !== null && typeof v === "object" && !(v instanceof Date) && !Array.isArray(v)) {
        safe[k] = typeof v.toString === "function" && v.toString() !== "[object Object]"
          ? v.toString()
          : JSON.stringify(v);
      }
    }
    return safe;
  });
}

// GET /api/admin/pedidos?status=pendente&search=foo
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") ?? undefined;
  const search = searchParams.get("search") ?? undefined;

  // Havia aqui um segundo ramo, para o assistente, que devolvia só os pedidos
  // dele mais os da fila geral. Sem a função de assistente, quem entra vê tudo.
  const [orders, counts] = await Promise.all([
    getAllSimulatorOrders({ status: status !== "todos" ? status : undefined, search }),
    countSimulatorOrdersByStatus(),
  ]);

  /*
   * A FASE de cada pedido — derivada das negociações, não guardada.
   *
   * O `status` diz o que a CLYON fez com o pedido (atribuído, em análise,
   * cancelado). Não diz nada sobre o que interessa a quem gere: se já houve
   * proposta, se o cliente aceitou, se o trabalho está feito. Isso vive nas
   * negociações e calcula-se — ver `categoriaDoPedido`.
   *
   * Uma consulta a mais para a lista toda, e não uma por linha. Se falhar, a
   * lista aparece na mesma sem a coluna: uma fase em falta não pode esconder
   * os pedidos.
   */
  // d123 na lista antiga: «Propostas por enviar» até sair mesmo, pela regra da Mesa.
  const etiquetasDaFase: Record<number, string> = {};
  const categorias = await categoriasDosPedidos(
    (orders as Array<{ id: number }>).map((o) => Number(o.id)),
    etiquetasDaFase,
  ).catch(() => ({}));

  return NextResponse.json({
    orders: sanitizeOrders(orders),
    counts,
    categorias,
    etiquetasDaFase,
    role: "admin_geral",
  });
}

// PATCH /api/admin/pedidos  — { id, ...fields }
export async function PATCH(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  const body = await req.json();
  const { id, motivoDoFecho: _motivo, quantoQueriaPagar: _quanto, ...fields } = body;
  if (!id) return NextResponse.json({ error: "Falta o identificador do pedido." }, { status: 400 });

  // d54 (16-11-2026): cancelar, rejeitar ou arquivar pede a escolha do motivo.
  let motivoDoFecho: ReturnType<typeof exigirMotivoDoFecho> | null = null;
  if (typeof fields.status === "string") {
    const antes = await getSimulatorOrderById(Number(id));
    if (!antes) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
    // d176: um concluído só volta a um estado aberto pelo «Ainda não foi feito» (desfazer-concluido.ts).
    const saidaRecusada = saidaDoConcluidoRecusada(antes.status, fields.status);
    if (saidaRecusada) return NextResponse.json({ error: saidaRecusada }, { status: 409 });
    if (fechaOPedido(antes.status, fields.status)) {
      motivoDoFecho = exigirMotivoDoFecho(body);
      if (!motivoDoFecho.ok) return NextResponse.json({ error: motivoDoFecho.erro, precisaDeMotivo: true }, { status: 422 });
    }
  }

  // O email do pedido é do administrador, e fica registado (d24, 10-11-2026).
  let emailDoPedido = emailDoPedidoMuda(null, undefined);
  if ("contactEmail" in fields) {
    const actual = await getSimulatorOrderById(Number(id));
    if (!actual) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
    emailDoPedido = emailDoPedidoMuda(actual.contactEmail, fields.contactEmail ?? "");
    if (emailDoPedido.muda && colab?.papel !== "admin") {
      return NextResponse.json({ error: SO_O_ADMINISTRADOR_MUDA_O_EMAIL_DO_PEDIDO }, { status: 403 });
    }
  }

  const updateData: Record<string, unknown> = { ...fields };
  if (updateData.dataAgendada && typeof updateData.dataAgendada === "string") {
    // Hora de Lisboa sem fuso, ou um instante com fuso — ver `hora-de-lisboa.ts`.
    // Uma data que não se lê não se grava: não pode virar «agora» nem 1970.
    const d = instanteEmLisboa(updateData.dataAgendada);
    if (!d) return NextResponse.json({ error: "Data inválida." }, { status: 400 });
    updateData.dataAgendada = d;
  }

  await updateSimulatorOrder(Number(id), updateData as Parameters<typeof updateSimulatorOrder>[1], {
    motivo: motivoAoProfissional(null, motivoDoFecho?.ok ? motivoDoFecho.motivo : null),
    // d203: num cancelamento, o porquê que pode ir ao cliente (`avisarTodosDoCancelamento`).
    porQuem: "clyon",
    chaveDoMotivo: motivoDoFecho?.ok ? motivoDoFecho.motivo : null,
  });
  if (emailDoPedido.muda) {
    await registarEmailDoPedidoMudado({
      pedidoId: Number(id),
      antes: emailDoPedido.antes,
      depois: emailDoPedido.depois,
      colab,
      onde: "lista dos pedidos",
    });
  }
  if (motivoDoFecho?.ok) {
    await gravarMotivoDoFecho(
      Number(id),
      motivoDoFecho.motivo,
      motivoDoFecho.quantoQueriaPagar,
      colab ? { id: colab.id, nome: colab.nome, role: colab.papel } : null,
    ).catch((e) => console.error("[pedidos PATCH] motivo:", e instanceof Error ? e.message : e));
  }
  const order = await getSimulatorOrderById(Number(id));
  return NextResponse.json({ ok: true, order });
}

// DELETE /api/admin/pedidos?id=123  — apenas admin geral
export async function DELETE(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Falta o identificador do pedido." }, { status: 400 });

  // d94: o motivo para os profissionais vem no corpo (nunca no endereço) — opcional.
  const corpo = (await req.json().catch(() => null)) as { motivo?: unknown } | null;
  const motivoAoProfissional = motivoLimpo(typeof corpo?.motivo === "string" ? corpo.motivo : null);
  try {
    await deleteSimulatorOrder(Number(id), {
      motivo: motivoAoProfissional?.slice(0, 120) || searchParams.get("motivo")?.slice(0, 120) || "apagado no backoffice",
      autorNome: colab?.nome ?? null,
      motivoAoProfissional,
    });
  } catch (e) {
    // 409 e nao 500: nada correu mal: a base recusou-se, e tem razao. O texto
    // do erro nomeia o profissional e o valor, para haver o que fazer a
    // seguir em vez de so uma porta fechada.
    if (e instanceof TrabalhoEmCurso) {
      return NextResponse.json({ error: e.message }, { status: 409 });
    }
    throw e;
  }
  return NextResponse.json({ ok: true });
}
