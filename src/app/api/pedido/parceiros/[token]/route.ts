import { NextRequest, NextResponse } from "next/server";
import { limitarPorConta, limitarRotaPublica } from "@/lib/limite-rota-publica";
import { escolherDaLista, listaPeloToken } from "@/lib/lista-de-parceiros-no-whatsapp-na-base";
import { ficouComOParceiro, LISTA_JA_ESCOLHIDA, LISTA_JA_NAO_ESTA_VALIDA } from "@/lib/lista-de-parceiros-no-whatsapp";

export const runtime = "nodejs";

/**
 * «ESCOLHER ESTE PARCEIRO» NA PÁGINA DA LISTA — d157 (29-11-2026).
 *
 * O token é só desta lista (hash na base, com a validade do «⏳ Válido até…»):
 * não abre o pedido nem a conta. Um POST, nunca um GET: quem abre o link não
 * escolhe nada sem tocar no botão. Faz o MESMO que responder com o número no
 * WhatsApp (`escolherDaLista`): congela a tarifa da linha que se viu e envia o
 * pedido a esse parceiro, para confirmar o dia.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const limite = await limitarRotaPublica(req, "pedido-parceiros", 20, 300);
  if (limite.erro) return limite.erro;

  const { token } = await params;
  let corpo: { n?: unknown };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ ok: false, error: "Pedido inválido." }, { status: 400 });
  }
  const n = Number(corpo.n);
  if (!Number.isInteger(n) || n < 1 || n > 10) return NextResponse.json({ ok: false, error: "Escolha um parceiro da lista." }, { status: 400 });

  const lista = await listaPeloToken(token).catch(() => null);
  if (!lista) return NextResponse.json({ ok: false, error: "Ligação inválida." }, { status: 403 });
  const porPedido = await limitarPorConta("pedido-parceiros", `pedido:${lista.pedidoId}`, 10, 300);
  if (porPedido.erro) return porPedido.erro;

  try {
    const r = await escolherDaLista(lista, n, "pagina");
    if (r.ok) return NextResponse.json({ ok: true, texto: ficouComOParceiro(r.nome) });
    if (r.porque === "ja_escolhida") return NextResponse.json({ ok: false, error: LISTA_JA_ESCOLHIDA }, { status: 409 });
    if (r.porque === "expirada") return NextResponse.json({ ok: false, error: LISTA_JA_NAO_ESTA_VALIDA }, { status: 410 });
    return NextResponse.json(
      { ok: false, error: "Não foi possível escolher agora. Fale connosco pelo WhatsApp e tratamos disso." },
      { status: 409 },
    );
  } catch (e) {
    console.error("[pedido/parceiros]", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, error: "Não foi possível guardar. Tente novamente." }, { status: 500 });
  }
}
