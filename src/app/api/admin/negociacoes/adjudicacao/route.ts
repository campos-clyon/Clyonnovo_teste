import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { linkParaQuemFechou } from "@/lib/link-de-quem-fecha-pelo-whatsapp";
import { lerMotivoDosDadosDoDono, type AdjudicacaoNoNovoModelo } from "@/lib/mensagem-de-adjudicacao";
import { trabalhoVistoPeloBackoffice } from "@/lib/acesso-ao-pagamento";
import { oQueOClienteVeDoParceiro } from "@/lib/pagar-ao-parceiro-para-o-cliente";
import { urlDeAccaoDoPedido } from "@/lib/url-do-site";
import { linkParaPagar } from "@/lib/valores-para-pagamento";
import { ADJUDICACAO_SEM_CONTA_NO_NOVO_MODELO } from "@/lib/referencia-no-novo-modelo";
import { lerBase } from "@/lib/base-do-preco";
import { totalAoCliente } from "@/lib/total-ao-cliente";

export const runtime = "nodejs";

/**
 * PREPARAR A ADJUDICAÇÃO — 03-11-2026 (d15, «Pagamento só pela plataforma»).
 *
 * O «Enviar adjudicação» abre o WhatsApp de quem está ao backoffice com a
 * mensagem escrita; não a manda. O que precisa do servidor é isto:
 *
 *   · O LINK DO PEDIDO (marcado por omissão): onde o cliente paga por MB WAY,
 *     Multibanco ou transferência — o mesmo do «Enviar valores para
 *     pagamento» (d19), com o `?pagar=1` da d20. O token só existe em hash:
 *     gera-se um novo, e o anterior deixa de funcionar (fica no histórico).
 *     Quem já tem conta com o email do pedido vai para a conta.
 *   · OS DADOS DO DONO, só com um motivo escrito, como no «sem factura». O
 *     motivo fica no histórico do pedido, com quem o escreveu.
 *
 * Não envia nada a ninguém e não gera referências do euPago (essas são da
 * rota de sempre, /api/admin/pagamentos/criar).
 */
export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  let corpo: { negociacaoId?: unknown; comLink?: unknown; dadosDoDono?: unknown; motivoDosDadosDoDono?: unknown };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const negociacaoId = Number(corpo.negociacaoId);
  if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) {
    return NextResponse.json({ error: "Negociação não indicada." }, { status: 400 });
  }
  /*
   * O MODELO DE 15-11 — d17 (13-11-2026). Quem decide é o servidor, com os
   * pagamentos lidos (`trabalhoVistoPeloBackoffice` → `negociacaoNoNovoModelo`).
   * No modelo novo o cliente paga ao parceiro: a mensagem leva o texto D, o
   * total do bloco «Pagar a …» e o link do pedido (onde estão os dados para
   * pagar, e só lá). Nem referências ao cliente, nem os dados do dono.
   */
  const acesso = await trabalhoVistoPeloBackoffice(negociacaoId);
  const noNovoModelo = acesso.ok && acesso.trabalho.novoModelo;
  const comLink = noNovoModelo || corpo.comLink === true;
  const dadosDoDono = corpo.dadosDoDono === true;
  if (noNovoModelo && dadosDoDono) {
    return NextResponse.json(
      { error: "No modelo de 15-11 o cliente paga ao parceiro: os dados do dono não entram na adjudicação." },
      { status: 409 },
    );
  }
  const motivo = dadosDoDono ? lerMotivoDosDadosDoDono(corpo.motivoDosDadosDoDono) : null;
  if (motivo && !motivo.ok) return NextResponse.json({ error: motivo.erro }, { status: 400 });
  if (!comLink && !dadosDoDono) return NextResponse.json({ ok: true, link: null });

  const { getPool, appendOrderHistory, existeContaComEmail, substituirTokenDoPedido } = await import("@/lib/db");
  const pool = await getPool();
  if (!pool) return NextResponse.json({ error: "Base indisponível." }, { status: 503 });
  const [linhas] = (await pool.execute(
    `SELECT n.pedidoId, n.estado, n.valorAcordado, o.contactEmail, o.status, o.baseDoPreco
       FROM negociacoes n JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.id = ? LIMIT 1`,
    [negociacaoId],
  )) as [
    Array<{
      pedidoId: number;
      estado: string;
      valorAcordado: unknown;
      contactEmail: string | null;
      status: string | null;
      baseDoPreco: unknown;
    }>,
    unknown,
  ];
  const n = linhas[0];
  if (!n) return NextResponse.json({ error: "Negociação não encontrada." }, { status: 404 });
  if (n.estado !== "acordada" || n.status === "cancelado") {
    return NextResponse.json({ error: "Só se adjudica um trabalho contratado." }, { status: 409 });
  }
  const pedidoId = Number(n.pedidoId);
  const por = colab ? { id: colab.id, nome: colab.nome, role: colab.papel } : null;

  /*
   * NO MODELO NOVO, A CONTA ANTES DO LINK — d54. Sem o total do bloco «Pagar a
   * …» a mensagem cairia no texto antigo («Paga à CLYON»): recusa-se, com o
   * porquê, antes de gerar um link novo (que mataria o anterior).
   */
  let novoModelo: AdjudicacaoNoNovoModelo | null = null;
  if (noNovoModelo && acesso.ok) {
    const visto = await oQueOClienteVeDoParceiro(acesso.trabalho);
    if (visto.conta?.total == null) {
      return NextResponse.json({ error: ADJUDICACAO_SEM_CONTA_NO_NOVO_MODELO }, { status: 409 });
    }
    novoModelo = {
      total: visto.conta.total,
      semIva: visto.conta.semIva,
      formas: visto.opcoes.map((o) => o.id),
      // d163: uma só fatura, do parceiro, pelo total (contratado a partir de 15-12-2026).
      ...(visto.faturaUnica ? { faturaUnica: true } : {}),
      // d186: o parceiro isento de IVA diz-se sem «+ IVA» (o #696: «75 € + IVA = 76,73 €»).
      ...(visto.perfilFiscal.regimeParaAConta === "isento" ? { isento: true } : {}),
      /*
       * d58: por carga, o total acima é de UMA carga; por hora (as horas por
       * confirmar), é a estimativa — a mensagem diz também o valor de uma hora.
       */
      base: lerBase(n.baseDoPreco),
      porHora:
        acesso.trabalho.porHora && !acesso.trabalho.porHora.horasConfirmadas
          ? (() => {
              const h = totalAoCliente(Number(n.valorAcordado), acesso.trabalho.taxas, visto.perfilFiscal.regimeParaAConta);
              return h ? { semIva: h.semIva, total: h.total } : null;
            })()
          : null,
    };
  }

  let link: string | null = null;
  if (comLink) {
    const gerado = await linkParaQuemFechou(pedidoId, {
      emailDoPedido: async () => (typeof n.contactEmail === "string" && n.contactEmail.trim()) || null,
      existeContaComEmail,
      substituirTokenDoPedido,
      site: urlDeAccaoDoPedido(req.headers),
    });
    if (!gerado) return NextResponse.json({ error: "Não foi possível gerar a ligação do pedido." }, { status: 500 });
    // O `?pagar=1` abre no bloco de pagar À CLYON: no modelo novo vai o link do pedido, sem ele (d54).
    link = noNovoModelo ? gerado : linkParaPagar(gerado);
    await appendOrderHistory(pedidoId, {
      type: "note",
      by: por,
      message: noNovoModelo
        ? "Adjudicação preparada com a ligação do pedido, onde estão os dados para pagar ao parceiro (modelo de 15-11). As ligações anteriores continuam a abrir o pedido (d161)."
        : gerado.endsWith("/conta")
          ? "Adjudicação preparada com o pagamento pela plataforma (a conta do cliente)."
          : "Adjudicação preparada com a ligação do pedido, para o cliente pagar pela plataforma. As ligações anteriores continuam a abrir o pedido (d161).",
    });
  }
  if (motivo?.ok) {
    await appendOrderHistory(pedidoId, {
      type: "note",
      by: por,
      message: `Adjudicação com os dados de pagamento do dono (Configs), e não pela plataforma. Motivo: «${motivo.motivo}».`,
    });
  }
  return NextResponse.json({ ok: true, link, novoModelo });
}
