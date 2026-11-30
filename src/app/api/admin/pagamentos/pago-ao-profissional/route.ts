import { NextRequest, NextResponse } from "next/server";
import { fecharSePagoDosDoisLados } from "@/lib/fecho-automatico";
import { requireAdminGeral } from "@/lib/admin-auth-helper";
import { getPool, appendOrderHistory, registarSemFalhar } from "@/lib/db";
import { foiPagoEmMaoPor } from "@/lib/pago-em-mao";
import { avisarProfissionalPagoPorPush } from "@/lib/avisar-por-push";
import { quantoOProfissionalRecebe, taxasDaNegociacao } from "@/lib/taxas-plataforma";
import { PAGAR_ANTES_DO_CLIENTE, podePagarAoProfissional } from "@/lib/pagar-antes-do-cliente";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * «JÁ PAGÁMOS AO PROFISSIONAL» — DITO NOS PAGAMENTOS, E SEM ESPERAR PELO CLIENTE.
 *
 * *«Tem trabalhos que já recebemos mas ainda não pagámos os pros, e tem pedidos
 * que ainda não pagaram mas já pagámos os pros.»* — 25-09-2026.
 *
 * O botão das Carteiras só marca como pago o que o cliente já CONFIRMOU — é a
 * regra certa para decidir QUANDO pagar. Mas este ecrã não decide nada: anota
 * o que já aconteceu. E aconteceu a CLYON adiantar o pagamento a um
 * profissional antes de o cliente pagar, ou antes de ele carregar no botão de
 * confirmar. Sem isto, esse trabalho ficava para sempre em «por pagar» e o
 * próximo a olhar para a lista pagava outra vez.
 *
 * POR ISSO NÃO SE EXIGE CONFIRMAÇÃO NEM PAGAMENTO DO CLIENTE — mas fica dito no
 * histórico quando foi adiantado, para quem fizer as contas depois saber que a
 * CLYON está a descoberto nesse trabalho.
 *
 * Os guardas estão no SQL: só um trabalho acordado e ainda sem `pagoEm`. Dois
 * cliques não pagam duas vezes.
 */
export async function POST(req: NextRequest) {
  // Só o administrador — 03-10-2026, decisão do dono: nesta secção o assistente
  // só vê; mexer em dinheiro ou em taxas é do administrador. Ver
  // `ESCRITAS_SO_DO_ADMINISTRADOR` em papel-do-painel.ts.
  const { err, colab } = await requireAdminGeral(req);
  if (err) return err;

  let corpo: { negociacaoId?: unknown; motivo?: unknown };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const negociacaoId = Number(corpo.negociacaoId);
  if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) {
    return NextResponse.json({ error: "Trabalho não indicado." }, { status: 400 });
  }

  const pool = await getPool();
  if (!pool) return NextResponse.json({ error: "Base indisponível" }, { status: 503 });

  try {
    const [linhas] = (await pool.execute(
      `SELECT n.pedidoId, n.valorAcordado, n.taxaCliente, n.taxaProfissional, n.contratadaEm, n.atribuidaEm,
              n.formaDePagamento, n.confirmadoEm, n.ofertaClyon, o.valorFixoClyon, n.parceiroConfirmouEm,
              pr.name AS profissional, pr.email AS emailDoProfissional,
              pg.pagoEm AS clientePagouEm, pg.metodo AS comoEntrou
         FROM negociacoes n
         JOIN providers pr ON pr.id = n.providerId
         LEFT JOIN simulatorOrders o ON o.id = n.pedidoId
         LEFT JOIN pagamentos pg ON pg.negociacaoPaga = n.id
        WHERE n.id = ? LIMIT 1`,
      [negociacaoId],
    )) as [Array<Record<string, unknown>>, unknown];

    const l = linhas[0];
    if (!l) return NextResponse.json({ error: "Trabalho não encontrado." }, { status: 404 });

    // Em dinheiro o profissional recebeu do cliente, no local: não há nada a transferir.
    // E o mesmo quando ficou registado que o cliente lhe pagou em mão (01-11-2026).
    if (foiPagoEmMaoPor(l.formaDePagamento, l.comoEntrou)) {
      return NextResponse.json(
        { error: "Este trabalho é pago em mão ao profissional — a CLYON não lhe transfere nada." },
        { status: 409 },
      );
    }

    // d5 (22/11): num Trabalho CLYON o profissional recebe depois do cliente; antes, só com motivo escrito.
    const pode = podePagarAoProfissional(l, corpo.motivo);
    if (!pode.ok) {
      return NextResponse.json({ error: PAGAR_ANTES_DO_CLIENTE, pedeMotivo: true }, { status: 409 });
    }

    const [res] = (await pool.execute(
      `UPDATE negociacoes SET pagoEm = NOW()
        WHERE id = ? AND estado = 'acordada' AND pagoEm IS NULL`,
      [negociacaoId],
    )) as [{ affectedRows?: number }, unknown];

    if (Number(res?.affectedRows ?? 0) === 0) {
      return NextResponse.json(
        { error: "Não há nada para marcar: ou o trabalho não está fechado, ou já foi pago." },
        { status: 409 },
      );
    }

    const recebe =
      l.valorAcordado != null
        ? quantoOProfissionalRecebe(Number(l.valorAcordado), taxasDaNegociacao(l))
        : null;
    const quanto = recebe != null ? `${recebe.toFixed(2).replace(".", ",")} €` : "o valor acordado";
    const porQuem = colab?.nome ?? "a CLYON";

    const adiantado = [
      // d3 (23-11-2026): no modelo de 15-11 o «pagou» é o «Recebi» do parceiro (o registo), não o euPago.
      l.clientePagouEm == null && l.parceiroConfirmouEm == null ? "o cliente ainda não pagou" : null,
      l.confirmadoEm == null ? "o cliente ainda não confirmou o trabalho" : null,
    ].filter(Boolean);
    const nota =
      (adiantado.length > 0 ? ` ADIANTADO: ${adiantado.join(" e ")}.` : "") +
      (pode.adiantadoPor ? ` Pago antes de o cliente pagar, com o motivo: ${pode.adiantadoPor}.` : "");

    const mensagem =
      `Pagamento a ${String(l.profissional)} marcado como feito por ${porQuem} — ${quanto}. ` +
      `Transferência feita fora da plataforma.${nota}`;

    await appendOrderHistory(Number(l.pedidoId), { type: "created", by: null, message: mensagem });

    await registarSemFalhar({
      acontecimento: "levantamento_pago",
      pedidoId: Number(l.pedidoId),
      negociacaoId,
      autorTipo: "clyon",
      autorNome: porQuem,
      valor: recebe,
      resumo: mensagem,
      ...(pode.adiantadoPor ? { detalhe: { decisao: "d5", adiantadoPor: pode.adiantadoPor } } : {}),
    });

    // «Já pagámos» no telemóvel do profissional (27-10-2026), depois de gravado. Nunca lança.
    if (recebe != null) {
      await avisarProfissionalPagoPorPush({
        email: typeof l.emailDoProfissional === "string" ? l.emailDoProfissional : null,
        valor: recebe,
        pedidoId: Number(l.pedidoId),
        negociacaoId,
      });
    }

    /*
     * PAGO ANTES DE O CLIENTE CONFIRMAR — 29-10-2026 (BO27, decisão do dono):
     * NÃO fecha o trabalho para o cliente. Continua por confirmar até ele
     * confirmar (`faseParaOCliente`), e não lhe chega aviso nenhum daqui — o
     * pagamento ao profissional não é notícia do cliente.
     */
    // d76 (20-11-2026): se este era o segundo dos dois pagamentos, o pedido fica realizado. Nunca lança.
    await fecharSePagoDosDoisLados({ negociacaoId });

    return NextResponse.json({ ok: true, pago: recebe, adiantado: adiantado.length > 0 });
  } catch (e) {
    console.error("[admin/pagamentos/pago-ao-profissional]", e);
    const porque = e instanceof Error ? e.message : String(e);
    return NextResponse.json(
      { error: "Não foi possível marcar como pago.", detalhe: porque.slice(0, 300) },
      { status: 500 },
    );
  }
}
