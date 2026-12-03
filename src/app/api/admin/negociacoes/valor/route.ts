import { NextRequest, NextResponse } from "next/server";
import { avisarCliente, avisarProfissional, avisarProfissionaisDoPedido } from "@/lib/avisos-do-backoffice";
import { lerForma, excedeONumerario, MAXIMO_EM_NUMERARIO } from "@/lib/forma-de-pagamento";
import { modeloDaNegociacao } from "@/lib/iva-incluido";
import { valorEmNumerario } from "@/lib/divida-do-profissional";
import { requireAdminGeral } from "@/lib/admin-auth-helper";
import { acompanharOValorNaReferencia, aPagarParaOAviso } from "@/lib/cobrar-divida-do-profissional";
import { assumirPedidoSeLivre } from "@/lib/assistentes";
import { getPool, appendOrderHistory, registarSemFalhar } from "@/lib/db";
import {
  quantoOProfissionalRecebe,
  contaDoCliente,
  taxasDaNegociacao,
} from "@/lib/taxas-plataforma";
import { acordoPedeMotivo } from "@/lib/acordos-fora-da-regra";
import {
  precoClyonAcompanha,
  precoClyonDesalinhado,
  precoDoTrabalhoClyonDaLinha,
} from "@/lib/corrigir-trabalho-clyon";

export const runtime = "nodejs";

/**
 * CORRIGIR O VALOR DE UM TRABALHO JÁ FECHADO.
 *
 * "Me dê a opção de editar o valor, pois tem trabalhos que o orçamento é no
 * local e que muda — ex.: esse trabalho foi 230."
 *
 * O valor acordado era imutável depois do aperto de mão, e a realidade não é
 * assim: numa boa parte dos trabalhos o orçamento fecha-se à porta, com as
 * coisas à vista. O #242 foi combinado a 135 € e o trabalho foram 230 — sem
 * esta rota, o profissional recebia 128,25 € de um trabalho de 218,50 €, e a
 * única saída era pagar-lhe por fora, fora da carteira e fora das contas.
 *
 * O VALOR MEXE EM TUDO O RESTO, e por isso é uma rota e não um UPDATE:
 * do valor acordado saem o que o profissional recebe, o que o cliente paga, o
 * IVA e a comissão da casa. Aqui muda-se um número só e tudo o resto volta a
 * ser calculado a partir dele — em vez de ficarem quatro números gravados a
 * discordar uns dos outros.
 *
 * FICA SEMPRE REGISTO. Mudar um valor combinado depois de combinado é uma
 * decisão com duas pessoas do lado de lá, e daqui a três meses ninguém se
 * lembra porque é que 135 passaram a 230. O histórico do pedido guarda o antes,
 * o depois, quem mudou e porquê.
 */
export async function POST(req: NextRequest) {
  // Só o administrador — 03-10-2026, decisão do dono: nesta secção o assistente
  // só vê; mexer em dinheiro ou em taxas é do administrador. Ver
  // `ESCRITAS_SO_DO_ADMINISTRADOR` em papel-do-painel.ts.
  const { err, colab } = await requireAdminGeral(req);
  if (err) return err;

  let corpo: { negociacaoId?: unknown; valor?: unknown; motivo?: unknown };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const negociacaoId = Number(corpo.negociacaoId);
  if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) {
    return NextResponse.json({ error: "Trabalho não indicado." }, { status: 400 });
  }

  const valor = Number(corpo.valor);
  if (!Number.isFinite(valor) || valor <= 0) {
    return NextResponse.json({ error: "O valor tem de ser um número acima de zero." }, { status: 400 });
  }
  /*
   * Um tecto, e não por desconfiança: um dedo a mais no teclado transforma
   * 230 em 2300, e o erro só aparece na transferência. Cem mil euros é muito
   * acima de qualquer trabalho real desta plataforma e muito abaixo de um
   * engano de tecla.
   */
  if (valor > 100_000) {
    return NextResponse.json(
      { error: "Valor acima do razoável. Confirme antes de gravar." },
      { status: 400 },
    );
  }
  const novo = Math.round(valor * 100) / 100;

  const motivo =
    typeof corpo.motivo === "string" && corpo.motivo.trim().length > 0
      ? corpo.motivo.trim().slice(0, 300)
      : null;

  const pool = await getPool();
  if (!pool) return NextResponse.json({ error: "Base indisponível" }, { status: 503 });

  try {
    const [linhas] = (await pool.execute(
      `SELECT n.pedidoId, n.providerId, n.estado, n.valorAcordado, n.confirmadoEm, n.pagoEm, n.formaDePagamento,
              n.taxaCliente, n.taxaProfissional, n.contratadaEm, n.atribuidaEm, n.createdAt,
              p.name AS profissionalNome, p.regimeIva,
              -- O preço do Trabalho CLYON acompanha a correcção (19-10-2026).
              n.ofertaClyon, o.valorFixoClyon, o.taxaClyon, o.precoClienteClyon, o.serviceType,
              -- d204: à hora com as horas confirmadas, o preço por hora do pedido fica.
              n.valorPorHora, n.horasConfirmadasEm
         FROM negociacoes n JOIN providers p ON p.id = n.providerId
         LEFT JOIN simulatorOrders o ON o.id = n.pedidoId
        WHERE n.id = ? LIMIT 1`,
      [negociacaoId],
    )) as [
      Array<{
        pedidoId: number;
        providerId: number;
        estado: string;
        valorAcordado: string | null;
        taxaCliente: string | null;
        taxaProfissional: string | null;
        confirmadoEm: Date | null;
        pagoEm: Date | null;
        formaDePagamento: string | null;
        createdAt: Date | null;
        profissionalNome: string;
        regimeIva: string | null;
        ofertaClyon: string | null;
        valorFixoClyon: string | null;
        taxaClyon: string | null;
        precoClienteClyon: string | null;
        valorPorHora: string | null;
        horasConfirmadasEm: Date | null;
        serviceType: string | null;
      }>,
      unknown,
    ];
    const linha = linhas[0];
    if (!linha) return NextResponse.json({ error: "Trabalho não encontrado." }, { status: 404 });
    // Um assistente que corrige o valor de um trabalho sem responsável fica com ele.
    await assumirPedidoSeLivre(Number(linha.pedidoId), colab);

    /*
     * SÓ SE CORRIGE O QUE ESTÁ FECHADO.
     *
     * Numa negociação a decorrer o valor muda-se propondo — é isso que a
     * negociação é. Mexer no número por baixo, enquanto os dois lados estão a
     * responder um ao outro, seria mudar as regras a meio do jogo.
     */
    if (linha.estado !== "acordada") {
      return NextResponse.json(
        {
          error:
            "Este trabalho ainda não está fechado. Enquanto se negoceia, o valor muda-se com uma proposta.",
        },
        { status: 409 },
      );
    }

    const antigo = linha.valorAcordado != null ? Number(linha.valorAcordado) : null;
    const clyon = precoDoTrabalhoClyonDaLinha(linha);
    // O mesmo valor só se aceita para acertar o preço de um Trabalho CLYON que ficou para trás.
    if (antigo != null && Math.abs(antigo - novo) < 0.005 && !precoClyonDesalinhado(clyon, novo)) {
      return NextResponse.json({ error: "O valor é o mesmo." }, { status: 400 });
    }

    /*
     * O TECTO DO NUMERÁRIO VERIFICA-SE AQUI TAMBÉM — 21-09-2026.
     *
     * «O #242 foi combinado a 135 € e o trabalho foram 230.» Um tecto que só
     * se verifica ao contratar é um tecto que a correcção do valor salta. Em
     * dinheiro, um valor acima do legal não se corrige para lá: muda-se a forma
     * de pagamento primeiro.
     */
    /*
     * E O QUE SE MEDE É O QUE PASSA EM NOTAS — 01-10-2026. Com IVA incluído o
     * cliente dá ao profissional o preço inteiro, com IVA, e não o acordado.
     */
    if (
      lerForma(linha.formaDePagamento) === "dinheiro" &&
      excedeONumerario(
        valorEmNumerario(novo, taxasDaNegociacao(linha), modeloDaNegociacao(linha.createdAt)),
      )
    ) {
      return NextResponse.json(
        {
          error:
            `Este trabalho é pago em dinheiro e a lei não permite numerário a partir de ` +
            `${MAXIMO_EM_NUMERARIO} €. Mude a forma de pagamento antes de corrigir o valor.`,
        },
        { status: 409 },
      );
    }

    /*
     * ABAIXO DO PREÇO MÍNIMO EXIGE MOTIVO — d6 de 22/11/2026. O #651 fechou a
     * 25 € sem IVA (mínimo 60 €): um acordo fora da regra grava-se, mas não em
     * silêncio — o motivo fica no histórico do pedido.
     */
    const abaixo = acordoPedeMotivo(linha.serviceType, novo, motivo);
    if (abaixo.pede) {
      return NextResponse.json({ error: abaixo.erro, precisaMotivo: true }, { status: 409 });
    }

    /*
     * JÁ PAGO EXIGE MOTIVO.
     *
     * Depois da transferência, o número deixou de ser uma combinação e passou
     * a ser um facto contabilístico. Ainda se corrige — um engano registado é
     * pior do que um engano corrigido — mas não em silêncio.
     */
    if (linha.pagoEm && !motivo) {
      return NextResponse.json(
        {
          error:
            "Este trabalho já foi pago. Para mudar o valor agora, escreva o motivo — fica no histórico.",
          precisaMotivo: true,
        },
        { status: 409 },
      );
    }

    await pool.execute("UPDATE negociacoes SET valorAcordado = ? WHERE id = ?", [
      novo,
      negociacaoId,
    ]);

    /*
     * O PREÇO DO TRABALHO CLYON ACOMPANHA — 19-10-2026. Sem isto, a conta do
     * pagamento continuava no preço antigo do pedido (o #447). Ver
     * `corrigir-trabalho-clyon.ts`.
     */
    const acompanha = precoClyonAcompanha(clyon, novo);
    if (acompanha) {
      await pool.execute(
        `UPDATE simulatorOrders
            SET valorFixoClyon = ?,
                precoClienteClyon = COALESCE(?, precoClienteClyon),
                valorDesejadoCliente = COALESCE(?, valorDesejadoCliente)
          WHERE id = ? AND valorFixoClyon IS NOT NULL`,
        [
          acompanha.valorFixoClyon,
          acompanha.precoClienteClyon ?? null,
          acompanha.precoClienteClyon ?? null,
          linha.pedidoId,
        ],
      );
    }

    const taxas = taxasDaNegociacao(linha);
    const recebe = quantoOProfissionalRecebe(novo, taxas);
    const conta = contaDoCliente(novo, taxas);
    const eur = (v: number) => v.toFixed(2).replace(".", ",") + " €";

    const porQuem = colab?.nome ?? "a CLYON";

    /*
     * A REFERÊNCIA DA TAXA ACOMPANHA O VALOR — d160 (CEO e dono, 29-11-2026).
     * O #695 passou de 220 € para 145,75 € depois de confirmado e a Multibanco
     * da confirmação ficou no valor antigo: se o parceiro a pagasse, pagava a
     * mais. Havendo uma referência por pagar de outro valor, gera-se a do valor
     * certo (mesmo prazo) e a antiga fica substituída. Nunca lança.
     */
    const novaReferencia = await acompanharOValorNaReferencia(negociacaoId, { tipo: "clyon", nome: porQuem });

    const conta_ =
      `Valor de ${linha.profissionalNome} corrigido de ` +
      `${antigo != null ? eur(antigo) : "(sem valor)"} para ${eur(novo)} por ${porQuem}. ` +
      `Ele passa a receber ${eur(recebe)}; o cliente paga ${eur(conta.total)}.` +
      (linha.pagoEm ? " ATENÇÃO: o trabalho já estava pago." : "") +
      (novaReferencia
        ? ` A referência da taxa por pagar deixou de valer: o parceiro paga ${eur(novaReferencia.divida.total)} na carteira (d167).`
        : "") +
      (motivo ? ` Motivo: ${motivo}` : "");

    await appendOrderHistory(linha.pedidoId, {
      type: "valor_corrigido",
      by: null,
      message: conta_,
    });

    await registarSemFalhar({
      acontecimento: "valor_corrigido",
      pedidoId: linha.pedidoId,
      negociacaoId,
      autorTipo: "clyon",
      autorNome: porQuem,
      valor: novo,
      resumo: conta_,
    });

    // S19 (BO14): o cliente e o profissional ficam a saber do valor novo.
    await avisarCliente(Number(linha.pedidoId), "preco_mudou", { negociacaoId });
    // d160: com a referência nova da taxa, quando a correcção a substituiu.
    await avisarProfissional(Number(linha.providerId), "valor_corrigido", {
      pedidoId: Number(linha.pedidoId),
      negociacaoId,
      referencia: novaReferencia ? aPagarParaOAviso(novaReferencia) : null,
    });

    return NextResponse.json({
      ok: true,
      valorAcordado: novo,
      recebe,
      clientePaga: conta.total,
      jaPago: Boolean(linha.pagoEm),
      referenciaNova: novaReferencia ? aPagarParaOAviso(novaReferencia) : null,
    });
  } catch (e) {
    console.error("[api/admin/negociacoes/valor]", e);
    return NextResponse.json({ error: "Não foi possível gravar o valor." }, { status: 500 });
  }
}
