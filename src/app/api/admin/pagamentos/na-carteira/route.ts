import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireAdminGeral } from "@/lib/admin-auth-helper";
import { conferirOPagamentoNaCarteira } from "@/lib/conferir-pagamento-na-carteira";
import { ultimosAgrupados } from "@/lib/pagamento-agrupado-na-base";
import { rotuloDoAgrupado } from "@/lib/pagar-na-carteira-no-ecra";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * OS PAGAMENTOS NA CARTEIRA — d167 (CEO e dono, 30-11-2026). O GET só lê.
 *
 * Cada linha é um pagamento único de um parceiro: «1 pagamento de 40,00 € · 4
 * trabalhos», o meio, a referência, o estado, os pedidos que pagou (cada um
 * pago em separado na sua linha) e a sobra, se houve — crédito do parceiro, à
 * vista da equipa. Só números de pedido e valores: nada de nomes.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  try {
    const lista = await ultimosAgrupados(40);
    return NextResponse.json({
      pagamentos: lista.map((a) => ({
        id: a.id,
        providerId: a.providerId,
        rotulo: rotuloDoAgrupado(a.valorPago ?? a.valor, a.nTrabalhos),
        metodo: a.metodo,
        estado: a.estado,
        valor: a.valor,
        valorPago: a.valorPago,
        entidade: a.entidade,
        referencia: a.referencia,
        criadoEm: a.criadoEm,
        pagoEm: a.pagoEm,
        expiraEm: a.expiraEm,
        sobra: a.sobra,
        nota: a.nota,
        trabalhos: a.itens.map((i) => ({
          pedidoId: i.pedidoId,
          negociacaoId: i.negociacaoId,
          valor: i.valor,
          estado: i.estado,
          valorAplicado: i.valorAplicado,
          pagamentoId: i.pagamentoId,
          nota: i.nota,
        })),
      })),
    });
  } catch (e) {
    console.error("[admin/pagamentos/na-carteira]", e);
    return NextResponse.json({ error: "Não foi possível ler os pagamentos na carteira." }, { status: 500 });
  }
}

/**
 * «JÁ FOI PAGA?» NUM PAGAMENTO NA CARTEIRA — d167. Pergunta ao euPago e, paga
 * e a bater, dá cada trabalho por pago. Mexe em dinheiro: só o administrador
 * (o assistente com os Pagamentos só lê, como em todo o lado).
 */
export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdminGeral(req);
  if (err) return err;
  let corpo: { agrupadoId?: unknown };
  try {
    corpo = (await req.json()) as { agrupadoId?: unknown };
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const r = await conferirOPagamentoNaCarteira(Number(corpo.agrupadoId), colab?.nome ?? "a CLYON");
  return NextResponse.json(r.corpo, { status: r.estado });
}
