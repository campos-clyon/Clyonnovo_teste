import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import {
  enviarAListaAoCliente,
  listaNaMesa,
  mandarEscolherOutro,
  passarAListaDeParceiros,
} from "@/lib/lista-de-parceiros-no-whatsapp-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * A LISTA DE PARCEIROS DE UMA MUDANÇA, NA MESA — d157 (CEO e dono, 29-11-2026).
 *
 * GET ?pedidoId=: se há parceiros na lista da zona (e porquê, se não há), a
 * mensagem que vai sair, a última lista enviada e o que se sabe do escolhido.
 *
 * POST { accao, pedidoId }:
 *   · «enviar_pela_clyon» — sai pelo WhatsApp da CLYON, na língua da conversa;
 *   · «a_mao» — o «Enviar orçamento» do telemóvel: grava a lista e devolve o
 *     texto (com o link), que o ecrã abre no WhatsApp de quem está na Mesa;
 *   · «passar» — um pedido que nasceu negociação ou Trabalho CLYON, sem ninguém
 *     contratado, passa à lista (as negociações abertas acabam);
 *   · «escolher_outro» — o escolhido não confirmou em 3 h (ou disse que não):
 *     a mesma lista, sem ele, outra vez ao cliente.
 *
 * O número do cliente é o do pedido, lido aqui — nunca um que venha do browser.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  const pedidoId = Number(req.nextUrl.searchParams.get("pedidoId"));
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, ...(await listaNaMesa(pedidoId)) });
  } catch (e) {
    console.error("[admin/lista-de-parceiros GET]", e);
    return NextResponse.json({ error: "Não foi possível ler a lista." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;
  let corpo: { accao?: unknown; pedidoId?: unknown };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const pedidoId = Number(corpo.pedidoId);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  const operador = colab?.nome ?? null;
  try {
    if (corpo.accao === "passar") {
      const r = await passarAListaDeParceiros(pedidoId, operador);
      if (!r.ok) return NextResponse.json({ error: r.erro }, { status: 409 });
      return NextResponse.json({ ok: true, feito: `#${pedidoId}: passou à lista de parceiros (${r.encerradas} negociações acabaram).` });
    }
    if (corpo.accao === "enviar_pela_clyon" || corpo.accao === "a_mao") {
      const r = await enviarAListaAoCliente({ pedidoId, origem: corpo.accao === "a_mao" ? "a_mao" : "clyon", operador });
      if (!r.ok) return NextResponse.json({ error: r.erro }, { status: r.status ?? 400 });
      return NextResponse.json({
        ok: true,
        texto: r.texto,
        telefone: r.telefone,
        feito:
          corpo.accao === "a_mao"
            ? `#${pedidoId}: a lista de ${r.linhas} parceiros está pronta — envie-a no WhatsApp que abriu.`
            : `#${pedidoId}: a lista de ${r.linhas} parceiros foi ao cliente pelo WhatsApp da CLYON.`,
      });
    }
    if (corpo.accao === "escolher_outro") {
      const r = await mandarEscolherOutro({ pedidoId, operador });
      if (!r.ok) return NextResponse.json({ error: r.erro }, { status: r.status ?? 400 });
      return NextResponse.json({ ok: true, feito: `#${pedidoId}: a lista (sem o escolhido) foi outra vez ao cliente — ${r.linhas} parceiros.` });
    }
    return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
  } catch (e) {
    console.error("[admin/lista-de-parceiros POST]", e);
    return NextResponse.json({ error: "Não foi possível." }, { status: 500 });
  }
}
