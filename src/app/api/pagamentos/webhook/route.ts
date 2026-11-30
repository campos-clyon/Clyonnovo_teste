import { NextRequest, NextResponse } from "next/server";
import { registarSemFalhar } from "@/lib/db";
import { configuracaoDoEupago, idDoAgrupado, NOME_DO_METODO, type Ambiente } from "@/lib/eupago";
import { confereComOAgrupado } from "@/lib/pagamento-agrupado";
import { agrupadoPorId, fecharAgrupadoSemPagar } from "@/lib/pagamento-agrupado-na-base";
import { aplicarPagamentoNaCarteira } from "@/lib/aplicar-pagamento-na-carteira";
import {
  ambienteDaAssinatura,
  assinaturaValida,
  confereComOPedido,
  formaDoCorpo,
  lerAvisoDoEupago,
  todosOsSegredos,
  type AvisoDoEupago,
} from "@/lib/webhook-do-eupago";
import { pagamentoForaDeVigor } from "@/lib/conferir-o-pagamento";
import { avisarQueOPagamentoEntrou } from "@/lib/avisar-pagamento-recebido";
import { fecharSePagoDosDoisLados } from "@/lib/fecho-automatico";
import {
  anotarAviso,
  anotarFalha,
  anotarRecusa,
  avisoFicouAMeio,
  darPorPago,
  darPorReembolsado,
  fecharSemPagar,
  guardarAviso,
  pagamentoPorId,
  pagamentosDaNegociacao,
  type Pagamento,
} from "@/lib/pagamentos-na-base";
import { daMesmaConta } from "@/lib/parte-do-pagamento";
import { anotacaoDoFechoSemPagar } from "@/lib/dispensar-aviso-do-eupago";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POR ONDE O DINHEIRO ENTRA.
 *
 * É o euPago a dizer-nos que uma transacção mudou de estado, e é a ÚNICA forma
 * de sabermos que um cliente pagou. Configura-se uma vez no backoffice deles:
 * Gestão → Canais → Listagem de Canais → Editar → Webhooks 2.0.
 *
 * O CÓDIGO QUE SE DEVOLVE É UMA INSTRUÇÃO, e não um detalhe de cortesia:
 *
 *   200 → «recebido, não voltes». O euPago risca a comunicação da lista.
 *   500 → «não consegui, volta». Ele insiste de 2 em 2 minutos, três vezes, e
 *         depois de hora a hora durante 24 horas — e manda o aviso de «Erro de
 *         Webhook 2.0» para o email da conta, que é um canal que não depende
 *         do nosso servidor estar de pé.
 *
 * Por isso a regra é: 500 quando o problema é NOSSO e tem conserto; 200 quando
 * percebemos o aviso e não há nada a fazer com ele. Responder 200 a um erro
 * nosso perde o pagamento em silêncio e para sempre.
 *
 * ⚠️ E NADA AQUI ACREDITA NO QUE LHE DIZEM. A assinatura prova que veio do
 * euPago; não prova que o valor é o nosso. Ver `confereComOPedido`.
 */

/** Uma resposta curta: o euPago não lê o corpo, só o código. */
const OK = () => NextResponse.json({ ok: true });
const VOLTA = (porque: string) => NextResponse.json({ ok: false, porque }, { status: 500 });

function euros(n: number | null): string {
  return n == null ? "—" : `${n.toFixed(2).replace(".", ",")} €`;
}

export async function POST(req: NextRequest) {
  try {
    return await receber(req);
  } catch (e) {
    // O que rebentar fora dos caminhos previstos também volta como 500 — e fica à vista.
    return falhar(`Excepção na rota: ${e instanceof Error ? e.message : String(e)}`.slice(0, 255), 0);
  }
}

async function receber(req: NextRequest) {
  /*
   * ⚠️ QUEM BATEU E NÃO ENTROU FICA REGISTADO — e é o que separa duas
   * histórias que apareciam como o mesmo silêncio: «o euPago não está a
   * chamar» (endereço errado, ou no canal errado) e «está a chamar e nós é que
   * recusamos» (segredo em falta, ou um segredo que já não é o dele). A
   * primeira resolve-se no backoffice deles; a segunda no nosso.
   *
   * O CORPO NÃO SE GUARDA: quem chega aqui ainda não provou ser o euPago.
   */
  const tinhaAssinatura = Boolean(req.headers.get("x-signature"));

  const conf = configuracaoDoEupago(process.env);
  if (!conf.ok || !conf.config.segredoDoWebhook) {
    /*
     * SEM SEGREDO NÃO SE VERIFICA NADA, E O QUE NÃO SE VERIFICA NÃO SE ACEITA.
     *
     * Responde-se 500 e não 200 de propósito: o euPago guarda o aviso e volta
     * durante 24 horas. Se a variável faltar num deploy, há um dia inteiro
     * para a pôr sem perder um único pagamento.
     */
    console.error(
      "[eupago webhook] sem segredo configurado:",
      conf.ok ? "falta EUPAGO_WEBHOOK_SEGREDO" : conf.falta,
    );
    await anotarRecusa(conf.ok ? "sem segredo configurado" : "euPago por configurar", {
      tinhaAssinatura,
      tamanho: Number(req.headers.get("content-length") ?? 0),
    });
    return VOLTA("A plataforma não está configurada para receber avisos.");
  }

  const corpoCru = await req.text();
  const cabecalho = req.headers.get("x-signature");
  if (!assinaturaValida(corpoCru, cabecalho, todosOsSegredos(conf.config))) {
    /*
     * 401, e não 500: quem chegou aqui sem assinatura válida não é o euPago —
     * ou é, com outro segredo. Nos dois casos, aceitar era deixar qualquer
     * pessoa dar trabalhos por pagos. O euPago repete na mesma, e a repetição
     * é a janela para trocar o segredo se tiver sido isso.
     */
    console.warn("[eupago webhook] assinatura inválida");
    await anotarRecusa(tinhaAssinatura ? "assinatura não confere" : "veio sem assinatura", {
      tinhaAssinatura,
      tamanho: corpoCru.length,
    });
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(corpoCru);
  } catch {
    return falhar("Corpo que não é JSON.", corpoCru.length);
  }

  const leitura = lerAvisoDoEupago(json);
  if (!leitura.ok) {
    console.error("[eupago webhook]", leitura.porque);
    // A forma do corpo (só os nomes dos campos) vai com a falha — 16-11-2026 (d50).
    return leitura.retentar ? falhar(leitura.porque, corpoCru.length, formaDoCorpo(json)) : OK();
  }
  const aviso = leitura.aviso;
  // De que ambiente é o aviso: o do segredo que o assinou (27-10-2026, d16).
  const ambienteDoAviso = ambienteDaAssinatura(corpoCru, cabecalho, conf.config);

  try {
    /*
     * A IDEMPOTÊNCIA, e é o índice único que a garante — não este `if`.
     *
     * Se o aviso já cá estava E FOI TRATADO, responde-se 200 para o euPago
     * parar de insistir e não se toca em mais nada. É isto que faz um aviso
     * repetido não creditar a dobrar.
     *
     * ⚠️ MAS UM AVISO GUARDADO QUE FICOU A MEIO aplica-se outra vez —
     * 27-10-2026 (d16). Se a primeira vez rebentou entre guardar e aplicar
     * (a base caiu, um timeout), a rota respondeu 500 e o euPago voltou;
     * responder 200 a esta repetição sem aplicar perdia o pagamento.
     */
    const guardado = await guardarAviso(aviso, corpoCru);
    if (!guardado.novo && !avisoFicouAMeio(guardado)) return OK();

    /*
     * UM PAGAMENTO NA CARTEIRA — d167 (30-11-2026): uma referência pelo total
     * de vários trabalhos do mesmo parceiro. O fio é `pagamentosAgrupados`.
     */
    const agrupadoId = aviso.pagamentoId == null ? idDoAgrupado(aviso.identificador) : null;
    if (agrupadoId != null) return await aplicarAgrupado(aviso, agrupadoId, ambienteDoAviso);

    if (aviso.pagamentoId == null) {
      // Do euPago, mas de outro produto na mesma conta. Fica guardado — a
      // conciliação precisa de o ver — e não se faz nada com ele.
      await anotarAviso(aviso.trid, aviso.estado, {
        aplicado: false,
        nota: `Identificador alheio: ${aviso.identificador ?? "(nenhum)"}.`,
      });
      return OK();
    }

    const pagamento = await pagamentoPorId(aviso.pagamentoId);
    if (!pagamento) {
      await anotarAviso(aviso.trid, aviso.estado, {
        aplicado: false,
        nota: `Não existe o pagamento ${aviso.pagamentoId}.`,
      });
      console.error("[eupago webhook] pagamento inexistente:", aviso.pagamentoId);
      return OK();
    }

    return await aplicar(aviso, pagamento, ambienteDoAviso);
  } catch (e) {
    /*
     * Uma falha nossa — a base em baixo, um timeout — é exactamente o caso do
     * 500: o euPago volta, e o pagamento não se perde.
     */
    console.error("[eupago webhook] falhou a aplicar", aviso.trid, e);
    return falhar(
      `Erro ao aplicar o aviso ${aviso.trid}: ${e instanceof Error ? e.message : String(e)}`.slice(0, 255),
      corpoCru.length,
      formaDoCorpo(json),
    );
  }
}

async function aplicar(aviso: AvisoDoEupago, p: Pagamento, ambienteDoAviso: Ambiente | null) {
  const comum = {
    pedidoId: p.pedidoId,
    negociacaoId: p.negociacaoId,
    providerId: p.providerId,
    autorTipo: "sistema" as const,
    autorNome: "euPago",
  };

  /*
   * UM AVISO DE OUTRO AMBIENTE NÃO MEXE NESTE PAGAMENTO — nem para o pagar,
   * nem para o fechar (27-10-2026, d16). Fica guardado, por aplicar e à vista.
   */
  if (ambienteDoAviso && ambienteDoAviso !== p.ambiente) {
    const nota = `O aviso vem do ambiente ${ambienteDoAviso} e o pagamento foi gerado em ${p.ambiente}.`;
    await anotarAviso(aviso.trid, aviso.estado, { aplicado: false, nota });
    console.error("[eupago webhook]", nota, p.id);
    return OK();
  }

  if (aviso.estado === "pago") {
    /*
     * ⚠️ O VALOR CONFERE-SE ANTES DE SE CREDITAR SEJA O QUE FOR.
     *
     * A assinatura prova que o aviso veio do euPago. Não prova que é do nosso
     * valor: uma referência antiga de um valor que entretanto mudou chega
     * assinada na mesma. Dar por pago um trabalho de 105 € com um aviso de
     * 5 € é perder 100 € e ainda mandar o profissional trabalhar.
     */
    const esperado = { pagamentoId: p.id, valor: p.valor, referencia: p.referencia, ambiente: p.ambiente };
    const diferenca = confereComOPedido(aviso, esperado, ambienteDoAviso);
    if (diferenca) {
      await anotarAviso(aviso.trid, aviso.estado, { aplicado: false, nota: diferenca });
      console.error("[eupago webhook] valor não confere:", diferenca);
      await registarSemFalhar({
        ...comum,
        acontecimento: "pagamento_falhado",
        resumo: `Aviso de pagamento recusado — ${diferenca}`,
        detalhe: { pagamentoId: p.id, trid: aviso.trid, valorDoAviso: aviso.valor },
      });
      // 200: percebemos, e repetir dava o mesmo. Fica por aplicar, à vista.
      return OK();
    }

    /*
     * ⚠️ UMA REFERÊNCIA ANTIGA DE OUTRO VALOR NÃO FECHA O PEDIDO — 27-10-2026
     * (d16). O valor bate com o DELA, mas já não é o que se pede: entretanto
     * gerou-se outra. Fica por aplicar, à vista, para devolver ao cliente.
     */
    // A dívida do profissional e o pagamento do cliente não contam um contra o outro (04-11-2026, d9).
    const foraDeVigor = pagamentoForaDeVigor(p, daMesmaConta(p, await pagamentosDaNegociacao(p.negociacaoId)));
    if (foraDeVigor) {
      await anotarAviso(aviso.trid, aviso.estado, { aplicado: false, nota: foraDeVigor });
      await registarSemFalhar({
        ...comum,
        acontecimento: "pagamento_em_duplicado",
        resumo: `${euros(aviso.valor)} recebidos numa referência que já não está em vigor — há valor a devolver ao cliente.`,
        detalhe: { pagamentoId: p.id, trid: aviso.trid, valor: aviso.valor, porque: foraDeVigor },
      });
      console.error("[eupago webhook] referência fora de vigor paga:", p.id);
      return OK();
    }

    // O aviso fica aplicado na mesma transacção que dá o pagamento por pago.
    const r = await darPorPago(
      p.id,
      p.negociacaoId,
      {
        trid: aviso.trid,
        valorPago: aviso.valor,
        comissao: aviso.comissao,
        quando: aviso.quando,
      },
      { trid: aviso.trid, estado: aviso.estado },
    );

    if (r.feito) {
      // O cliente e o parceiro ficam a saber — o mesmo aviso da conferência de
      // hora a hora, uma vez por pagamento (10-11-2026, d26). As regras (a
      // dívida do profissional não é aviso do cliente) vivem lá dentro.
      await avisarQueOPagamentoEntrou(p);
      await registarSemFalhar({
        ...comum,
        acontecimento: "pagamento_recebido",
        resumo:
          `${NOME_DO_METODO[p.metodo]}: recebidos ${euros(aviso.valor)}` +
          `${aviso.comissao ? ` (euPago: ${euros(aviso.comissao)})` : ""}.`,
        detalhe: {
          pagamentoId: p.id,
          trid: aviso.trid,
          valor: aviso.valor,
          comissao: aviso.comissao,
        },
      });
      // d76 (20-11-2026): se este era o segundo dos dois pagamentos, o pedido fica realizado. Nunca lança.
      await fecharSePagoDosDoisLados({ negociacaoId: p.negociacaoId });
      return OK();
    }

    if (r.duplicado) {
      /*
       * O CLIENTE PAGOU DUAS VEZES. Acontece, e da forma mais banal: pagou o
       * MB WAY e pagou TAMBÉM a referência Multibanco que tinha ficado aberta.
       *
       * Não é um erro a esconder num `catch` — é dinheiro na nossa conta que é
       * dele. Sai identificado, com acontecimento próprio, para alguém o
       * devolver. Responder 200 porque repetir o aviso não muda nada.
       */
      await anotarAviso(aviso.trid, aviso.estado, { aplicado: false, nota: r.porque });
      await registarSemFalhar({
        ...comum,
        acontecimento: "pagamento_em_duplicado",
        resumo: `Pagamento a mais de ${euros(aviso.valor)} — há valor a devolver ao cliente.`,
        detalhe: { pagamentoId: p.id, trid: aviso.trid, valor: aviso.valor },
      });
      console.error("[eupago webhook] PAGAMENTO EM DUPLICADO no pagamento", p.id);
      return OK();
    }

    await anotarAviso(aviso.trid, aviso.estado, { aplicado: false, nota: r.porque });
    return OK();
  }

  if (aviso.estado === "reembolsado") {
    /*
     * Não se confere o valor: um reembolso pode ser PARCIAL, e por isso o
     * valor do aviso não tem de bater com o do pagamento. O que o estado diz é
     * que já não se pode contar com ele.
     */
    const r = await darPorReembolsado(p.id, { trid: aviso.trid, valor: aviso.valor });
    await anotarAviso(aviso.trid, aviso.estado, {
      aplicado: r.feito,
      nota: r.feito ? null : r.porque,
    });
    return OK();
  }

  const fecho =
    aviso.estado === "expirado" ? "expirado" : aviso.estado === "cancelado" ? "cancelado" : "falhado";
  const r = await fecharSemPagar(p.id, fecho, {
    trid: aviso.trid,
    motivo: `O euPago disse: ${aviso.estado}.`,
  });
  /*
   * Um «expirado» que chegue depois do «pago» não desfaz nada, e não é um
   * erro: é a ordem de chegada. Não moveu dinheiro, por isso fica dado por
   * resolvido, com a nota a dizê-lo, e não conta no alarme (19-11-2026, d72).
   * Um «pago» num pagamento já fechado continua por aplicar (acima).
   */
  await anotarAviso(aviso.trid, aviso.estado, anotacaoDoFechoSemPagar(aviso.estado, r));
  return OK();
}

/**
 * O AVISO DE UM PAGAMENTO NA CARTEIRA — d167 (CEO e dono, 30-11-2026).
 *
 * As mesmas regras de um trabalho: o ambiente e o valor conferem-se antes de
 * se creditar nada; um «expirado» atrasado não desfaz um pago. Pago, cada
 * trabalho que cobria e ainda está em aberto fica pago em separado
 * (`aplicarPagamentoNaCarteira`); o que sobrar fica escrito, para a equipa.
 * Um pagamento substituído por outro, se for pago na mesma, aceita-se.
 */
async function aplicarAgrupado(aviso: AvisoDoEupago, agrupadoId: number, ambienteDoAviso: Ambiente | null) {
  const a = await agrupadoPorId(agrupadoId);
  if (!a) {
    await anotarAviso(aviso.trid, aviso.estado, { aplicado: false, nota: `Não existe o pagamento na carteira #${agrupadoId}.` });
    return OK();
  }
  if (ambienteDoAviso && ambienteDoAviso !== a.ambiente) {
    await anotarAviso(aviso.trid, aviso.estado, {
      aplicado: false,
      nota: `O aviso vem do ambiente ${ambienteDoAviso} e o pagamento na carteira #${a.id} foi gerado em ${a.ambiente}.`,
    });
    return OK();
  }
  const comum = { providerId: a.providerId, autorTipo: "sistema" as const, autorNome: "euPago" };

  if (aviso.estado === "pago") {
    const diferenca = confereComOAgrupado(aviso, a, ambienteDoAviso);
    if (diferenca) {
      await anotarAviso(aviso.trid, aviso.estado, { aplicado: false, nota: diferenca });
      await registarSemFalhar({
        ...comum,
        acontecimento: "pagamento_falhado",
        resumo: `Aviso do pagamento na carteira #${a.id} recusado — ${diferenca}`,
        detalhe: { agrupadoId: a.id, trid: aviso.trid, valorDoAviso: aviso.valor },
      });
      return OK();
    }
    const r = await aplicarPagamentoNaCarteira(
      a.id,
      { trid: aviso.trid, valorPago: aviso.valor, comissao: aviso.comissao, quando: aviso.quando },
      { tipo: "sistema", nome: "euPago" },
    );
    await anotarAviso(aviso.trid, aviso.estado, r.feito ? { aplicado: true, nota: null } : { aplicado: false, nota: r.porque });
    return OK();
  }

  if (aviso.estado === "reembolsado") {
    // Raro, e a repartir à mão: fica por aplicar, à vista nos Pagamentos.
    await anotarAviso(aviso.trid, aviso.estado, {
      aplicado: false,
      nota: `Reembolso do pagamento na carteira #${a.id} (${euros(aviso.valor)}) — ver à mão os trabalhos que pagou.`,
    });
    return OK();
  }

  const fecho = aviso.estado === "expirado" ? "expirado" : aviso.estado === "cancelado" ? "cancelado" : "falhado";
  const r = await fecharAgrupadoSemPagar(a.id, fecho, { trid: aviso.trid, motivo: `O euPago disse: ${aviso.estado}.` });
  await anotarAviso(aviso.trid, aviso.estado, anotacaoDoFechoSemPagar(aviso.estado, r));
  return OK();
}

/**
 * UM 500 NUNCA MAIS FICA ESCONDIDO — 02-11-2026.
 *
 * Desde o primeiro dia, todos os avisos verdadeiros levaram 500 (o corpo vinha
 * em `transaction`, no singular) e o painel dizia «0 avisos, 0 recusas»: o
 * 500 não se gravava em lado nenhum. Agora cada 500 de um aviso assinado fica
 * em `avisosRecusados` com o código 500 e o motivo — nunca o corpo — e o
 * painel diz «está a chamar e nós falhamos».
 */
async function falhar(porque: string, tamanho: number, forma?: string) {
  console.error("[eupago webhook] 500:", porque, forma ?? "");
  await anotarFalha(porque, { tamanho, forma: forma ?? null });
  return VOLTA(porque);
}
