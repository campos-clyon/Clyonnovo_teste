import { NextRequest, NextResponse } from "next/server";
import {
  negociacoesDoProfissional,
  levantamentosDoProfissional,
  perfilDoProfissional,
} from "@/lib/db";
import { tokenDoProfissional } from "@/lib/profissional-auth";
import { sessaoActivaDoProfissional } from "@/lib/sessao-activa-do-profissional";
import {
  aPagarAClyonDe,
  carteiraDe,
  cativoPorFazerDe,
  dividasDe,
  eValorAPassarAClyon,
  levantavelDe,
  type TrabalhoNaCarteira,
} from "@/lib/carteira";
import { bloqueioEmDinheiro, explicacaoDoBloqueio, standByDoNovoModelo, venceEm } from "@/lib/bloqueio-por-divida";
import { novoModeloEmVigor } from "@/lib/novo-modelo";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { estadoDosDadosParaReceber } from "@/lib/dados-para-receber";
import { prontoParaReceber } from "@/lib/pronto-para-receber";
import { aceitacaoDoProfissional, aceitouOsTermosAtuais } from "@/lib/aceitacao-dos-termos-na-base";
import { explicacaoDoStandBy, PAGAR_O_VALOR_EM_ATRASO, prazoDoValorEmAtraso } from "@/lib/valor-em-atraso";
import { faixaDoValorAPassar, linhaDoValorAPassar } from "@/lib/como-recebe-no-novo-modelo";
import { pagamentosDaNegociacao } from "@/lib/pagamentos-na-base";
import { trabalhosDaCarteira } from "@/lib/carteira-do-profissional";
import { faseDoTrabalho } from "@/lib/trabalho";
import { quantoOProfissionalRecebe, taxasDaNegociacao } from "@/lib/taxas-plataforma";
import { ibanEncurtado } from "@/lib/iban";
import { SERVICE_CATEGORIES } from "@/lib/service-categories";
import { contaDaCarteira } from "@/lib/trabalhos-da-carteira";
import { levantamentosComData, paraALista } from "@/lib/conta-da-carteira-na-base";
import { negociacoesAPagar } from "@/lib/dividas-a-pagar-na-carteira";
import { agrupadoVivoDoProfissional } from "@/lib/pagamento-agrupado-na-base";
import { regimesDasNegociacoes } from "@/lib/novo-modelo-no-servidor";
import { valorFinalDoTrabalho } from "@/lib/valor-final-para-o-parceiro";

export const runtime = "nodejs";

/**
 * A carteira do profissional: saldos e movimentos.
 *
 * Os saldos são calculados aqui e não guardados numa coluna. Um saldo em
 * coluna é um número que pode discordar dos factos que o produziram — e quando
 * discorda, ninguém sabe qual dos dois está certo. Assim há uma fonte só: os
 * trabalhos e os pedidos de transferência.
 *
 * O IBAN volta encurtado. O completo já está no telemóvel de quem o escreveu, e
 * esta resposta abre-se em qualquer sítio onde ele deixe a sessão iniciada.
 */
export async function GET(req: NextRequest) {
  const sessao = await sessaoActivaDoProfissional(tokenDoProfissional(req));
  if (!sessao) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  try {
    const [linhas, levantamentos, perfil] = await Promise.all([
      negociacoesDoProfissional(sessao.providerId),
      levantamentosDoProfissional(sessao.providerId),
      perfilDoProfissional(sessao.providerId),
    ]);

    const agora = new Date();

    // A conversão vive num sítio só: a rota do levantamento usa a MESMA, e duas
    // cópias de uma regra de dinheiro acabam a discordar sobre quem recebe.
    const trabalhos: TrabalhoNaCarteira[] = await trabalhosDaCarteira(linhas);

    const carteira = carteiraDe(
      trabalhos,
      levantamentos.map((l) => ({ id: l.id, valor: Number(l.valor), estado: l.estado })),
      agora,
    );

    // Os movimentos são a história do saldo: um por trabalho que já conta, mais
    // um por transferência. Sem isto, o profissional vê um número e não tem como
    // o reconstituir — e um saldo que não se explica é um saldo em que não se
    // confia.
    const movimentos = [
      ...linhas
        .filter((l) => faseDoTrabalho(l as never) !== "a_negociar")
        .map((l) => {
          const valor = l.valorAcordado != null ? Number(l.valorAcordado) : 0;
          return {
            tipo: "trabalho" as const,
            id: l.id,
            pedidoId: l.pedidoId,
            titulo:
              SERVICE_CATEGORIES.find((c) => c.id === l.serviceType)?.label ??
              l.serviceType ??
              "Trabalho",
            zona: l.city,
            valor: quantoOProfissionalRecebe(valor, taxasDaNegociacao(l)),
            fase: faseDoTrabalho(l as never),
            data: l.confirmadoEm ?? l.execucaoEnviadaEm ?? l.updatedAt,
          };
        }),
      ...levantamentos.map((l) => ({
        tipo: "levantamento" as const,
        id: l.id,
        pedidoId: null,
        titulo: "Transferência para a sua conta",
        zona: null,
        // Negativo: sai da carteira. Somar tudo numa lista de movimentos tem de
        // dar o saldo, senão a lista não explica nada.
        valor: -Number(l.valor),
        fase: l.estado,
        data: l.processadoEm ?? l.createdAt,
      })),
      /*
       * AS DÍVIDAS ABATIDAS NO SALDO — 01-10-2026. Saem da carteira como um
       * levantamento (negativas), para a lista continuar a somar o saldo.
       */
      ...trabalhos
        .filter((t) => t.dividaAbatida != null)
        .map((t) => {
          const l = linhas.find((x) => x.id === t.negociacaoId);
          const a = t.dividaAbatida!;
          return {
            tipo: "divida_abatida" as const,
            id: t.negociacaoId,
            pedidoId: l?.pedidoId ?? null,
            titulo:
              "IVA e taxa da plataforma pagos à CLYON com o saldo" +
              (a.levantamentoId != null ? ` (transferência #${a.levantamentoId})` : ""),
            zona: null,
            valor: -a.valor,
            fase: "pago",
            data: a.em ?? l?.updatedAt ?? agora,
          };
        }),
    ].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());

    /*
     * A PAGAR À CLYON — 01-10-2026. Em dinheiro com IVA incluído, o cliente
     * pagou-lhe o preço inteiro, e o IVA e a comissão são da CLYON. Cada
     * dívida vai com a referência viva que houver (gerada na confirmação, ou
     * pedida por ele aqui), para a poder pagar sem perguntar a ninguém.
     */
    const dividas = await Promise.all(
      dividasDe(trabalhos, agora)
        .filter((d) => !d.paga)
        .map(async (d) => {
          const l = linhas.find((x) => x.id === d.negociacaoId);
          const viva = (await pagamentosDaNegociacao(d.negociacaoId)).find(
            (p) =>
              p.estado === "pendente" &&
              // Num pago em mão, só a referência da dívida dele (04-11-2026, d9).
              (!d.aParte || p.parte === "divida") &&
              p.valor === d.total &&
              p.referencia != null &&
              (!p.expiraEm || new Date(p.expiraEm).getTime() > agora.getTime()),
          );
          return {
            ...d,
            // d39: com valor único, a parte da CLYON leva a reserva — o painel diz-lho numa só linha.
            comReserva: Boolean(trabalhos.find((t) => t.negociacaoId === d.negociacaoId)?.reservaCent),
            /*
             * ATÉ QUANDO TEM PARA A PAGAR — 01-10-2026. Passado o prazo, deixa
             * de poder propor e aceitar trabalhos em dinheiro. Ver
             * `bloqueio-por-divida.ts`.
             */
            // Sem prazo quando se desconta no saldo: não bloqueia (01-11-2026).
            // d89: um valor a passar à CLYON tem o prazo dos 4 dias (`prazoDoValorEmAtraso`), não o dos 7.
            venceEm: d.descontaNoSaldo
              ? null
              : ((eValorAPassarAClyon(d) ? prazoDoValorEmAtraso(d) : venceEm(d))?.toISOString() ?? null),
            pedidoId: l?.pedidoId ?? null,
            titulo:
              SERVICE_CATEGORIES.find((c) => c.id === l?.serviceType)?.label ??
              l?.serviceType ??
              "Trabalho",
            referencia: viva
              ? {
                  metodo: viva.metodo,
                  entidade: viva.entidade,
                  referencia: viva.referencia,
                  expiraEm: viva.expiraEm,
                }
              : null,
          };
        }),
    );

    /*
     * O «PAGAR» DA CARTEIRA — d167 (CEO e dono, 30-11-2026). O total do que deve
     * (as dívidas acima, sem as que só se descontam no saldo), os trabalhos para
     * «Pagar só alguns trabalhos», o pagamento vivo (a referência que gerou e
     * ainda vale) e o telemóvel do perfil para o MB WAY. A referência gera-se
     * só quando ele carrega em «Pagar» (`/api/profissionais/divida`).
     */
    const aPagar = negociacoesAPagar(dividas);
    const vivo = await agrupadoVivoDoProfissional(sessao.providerId, agora).catch(() => null);
    const pagar =
      aPagar.length > 0 || vivo
        ? {
            total: Math.round(dividas.filter((d) => aPagar.includes(d.negociacaoId)).reduce((s, d) => s + Math.round(d.total * 100), 0)) / 100,
            dividas: dividas
              .filter((d) => aPagar.includes(d.negociacaoId))
              .map((d) => ({ negociacaoId: d.negociacaoId, pedidoId: d.pedidoId, titulo: d.titulo, total: d.total })),
            vivo: vivo
              ? {
                  id: vivo.id,
                  metodo: vivo.metodo,
                  entidade: vivo.entidade,
                  referencia: vivo.referencia,
                  valor: vivo.valor,
                  expiraEm: vivo.expiraEm,
                  negociacoes: vivo.negociacoes,
                }
              : null,
            telemovel: typeof perfil?.phone === "string" ? perfil.phone : null,
          }
        : null;

    const iban = typeof perfil?.iban === "string" ? perfil.iban : "";
    const aPagarAClyon = aPagarAClyonDe(trabalhos, agora);

    /*
     * O BLOQUEIO DOS TRABALHOS EM DINHEIRO — 01-10-2026. Calculado dos MESMOS
     * trabalhos desta carteira, com a referência que já se juntou a cada
     * dívida acima: o painel diz-lhe porquê, com o valor e por onde pagar.
     */
    const bloqueio = bloqueioEmDinheiro(trabalhos, agora);
    const explicacao = bloqueio.bloqueado
      ? explicacaoDoBloqueio(
          bloqueio.dividas.map((d) => {
            const comRef = dividas.find((x) => x.negociacaoId === d.negociacaoId);
            return {
              total: d.total,
              pedidoId: comRef?.pedidoId ?? null,
              multibanco:
                comRef?.referencia?.metodo === "multibanco"
                  ? { entidade: comRef.referencia.entidade, referencia: comRef.referencia.referencia }
                  : null,
            };
          }),
        )
      : "";

    /*
     * O MODELO DE 15-11-2026 — d10. O valor em atraso (a taxa da plataforma e o
     * IVA dela, por trabalho), o stand-by e os dados para receber. `null` antes
     * da data: a app e o painel não mostram nada de novo.
     */
    const agoraDoNovoModelo = agoraDoModelo();
    // d1 (18-11-2026): a versão dos Termos que aceitou, para o cartão «Pronto para
    // receber pedidos». Se a leitura falhar, a linha dos Termos não se mostra.
    const versaoDosTermosAceite: string | null | undefined = novoModeloEmVigor(agoraDoNovoModelo)
      ? await aceitacaoDoProfissional(sessao.providerId).then(
          (a) => a?.versao ?? null,
          () => undefined,
        )
      : undefined;
    // d163 (30-11-2026): a versão nova dos Termos não mexe no prazo do regime de IVA — conta a de 15-11 ou posterior.
    const aceitouParaORegime = novoModeloEmVigor(agoraDoNovoModelo) ? await aceitouOsTermosAtuais(sessao.providerId) : false;
    const novoModelo = novoModeloEmVigor(agoraDoNovoModelo)
      ? (() => {
          const s = standByDoNovoModelo(trabalhos, agoraDoNovoModelo);
          const comReferencia = (negociacaoId: number) => {
            const r = dividas.find((x) => x.negociacaoId === negociacaoId)?.referencia;
            return r?.metodo === "multibanco" ? { entidade: r.entidade, referencia: r.referencia } : null;
          };
          /*
           * d89 (23-11-2026): com as do modelo de 15-11, as dos Trabalhos CLYON que o
           * cliente pagou ao profissional — o mesmo número do backoffice, na mesma caixa.
           */
          const valores = dividasDe(trabalhos, agoraDoNovoModelo)
            .filter((d) => eValorAPassarAClyon(d) && !d.paga)
            .map((d) => ({
              negociacaoId: d.negociacaoId,
              pedidoId: dividas.find((x) => x.negociacaoId === d.negociacaoId)?.pedidoId ?? null,
              total: d.total,
              iva: d.iva,
              taxa: d.comissao,
              nasceuEm: d.nasceuEm ? d.nasceuEm.toISOString() : null,
              prazoAte: prazoDoValorEmAtraso(d)?.toISOString() ?? null,
              multibanco: comReferencia(d.negociacaoId),
              // d55: com valor único, a parte da CLYON leva a reserva — a app diz-lho como o painel.
              comReserva: Boolean(trabalhos.find((t) => t.negociacaoId === d.negociacaoId)?.reservaCent),
              // d89: sem IVA por pagar (um Trabalho CLYON sem fatura), a faixa diz só a taxa.
              semIva: !(d.iva > 0),
              // d163: contratado a partir de 15-12-2026 — a fatura única: só a taxa, sem IVA (o `iva` já vem 0).
              faturaUnica: taxasDaNegociacao(trabalhos.find((t) => t.negociacaoId === d.negociacaoId) ?? null).faturaUnica === true,
              // d4: «A passar à CLYON · X € até dd/mm» no prazo; «Em atraso» só depois dele. A app lê a mesma linha.
              ...(({ estado, linha }) => ({ estado, linha }))(
                linhaDoValorAPassar({ total: d.total, prazoAte: prazoDoValorEmAtraso(d), paga: false }, agoraDoNovoModelo),
              ),
            }));
          return {
            emVigor: true,
            valorEmAtraso: s.porPagar,
            valores,
            // d6 (19-11-2026): a faixa do Início já escrita — o painel e a app CLYON Pro desenham-na tal como vem.
            // Em stand-by não há faixa (manda o `standBy`).
            faixa: s.emStandBy ? null : faixaDoValorAPassar(valores, agoraDoNovoModelo),
            standBy: s.emStandBy
              ? {
                  total: s.total,
                  accao: PAGAR_O_VALOR_EM_ATRASO,
                  explicacao: explicacaoDoStandBy(
                    s.valores.map((v) => ({
                      total: v.total,
                      iva: v.iva,
                      pedidoId: dividas.find((x) => x.negociacaoId === v.negociacaoId)?.pedidoId ?? null,
                      multibanco: comReferencia(v.negociacaoId),
                    })),
                  ),
                  negociacoes: s.valores.map((v) => v.negociacaoId),
                }
              : null,
            dadosParaReceber: perfil
              ? estadoDosDadosParaReceber({ ...perfil, aceitouOsTermosAtuais: aceitouParaORegime }, agoraDoNovoModelo)
              : null,
            // d1: o cartão do Início, linha a linha — o painel e a app CLYON Pro desenham esta lista.
            prontoParaReceber: perfil ? prontoParaReceber({ ...perfil, versaoDosTermosAceite, aceitouOsTermosAtuais: aceitouParaORegime }, agoraDoNovoModelo) : null,
          };
        })()
      : null;

    /*
     * TRABALHO A TRABALHO — 30-10-2026. O que falta receber, o que já recebeu
     * e de que trabalhos, pela mesma conta de `carteiraDe` (ver
     * `trabalhos-da-carteira.ts`). O backoffice lê a mesma função.
     */
    const conta = contaDaCarteira(
      paraALista(trabalhos, linhas),
      levantamentosComData(levantamentos as never),
      agora,
    );

    /*
     * O VALOR FINAL DE CADA TRABALHO DO MODELO DE 15-11 — d182 (CEO e dono,
     * 01-12-2026). O cliente paga-lhe a ele: a linha diz quanto o cliente lhe
     * paga, quanto fica para si e quanto passa à CLYON, pela conta de sempre
     * (`valorFinalDoTrabalho` → `contaDoValorAcordado`), com o regime dele e a
     * reserva do valor único. Nulo nos outros. Nunca derruba a carteira.
     */
    const doNovoModelo = trabalhos.filter((t) => t.noNovoModelo === true);
    const regimesDaCarteira = doNovoModelo.length
      ? await regimesDasNegociacoes(doNovoModelo.map((t) => t.negociacaoId)).catch(() => new Map<number, "normal" | "isento">())
      : new Map<number, "normal" | "isento">();
    const linhasComValorFinal = conta.linhas.map((l) => {
      const t = doNovoModelo.find((x) => x.negociacaoId === l.negociacaoId);
      const n = t ? linhas.find((x) => Number(x.id) === l.negociacaoId) : null;
      const valorFinal =
        t && n
          ? valorFinalDoTrabalho(
              { noNovoModelo: true, regimeParaAConta: regimesDaCarteira.get(l.negociacaoId) ?? "normal", taxas: taxasDaNegociacao(n), reservaCent: t.reservaCent ?? 0, ivaDaTaxaAssumido: t.ivaDaTaxaAssumido === true },
              l.valor,
              true,
            )
          : null;
      return { ...l, valorFinal };
    });

    return NextResponse.json({
      carteira,
      resumo: conta.resumo,
      trabalhos: linhasComValorFinal,
      aPagarAClyon,
      /*
       * O QUE PODE PEDIR — o disponível menos o que deve («abater no saldo»,
       * 01-10-2026). É o mesmo número que a rota do levantamento aceita.
       */
      levantavel: levantavelDe(carteira, aPagarAClyon),
      // A parte do cativo de trabalhos ainda por fazer — a app tira-a do «Para receber» (18-10-2026).
      cativoPorFazer: cativoPorFazerDe(trabalhos, agora),
      bloqueioEmDinheiro: bloqueio.bloqueado
        ? { total: bloqueio.total, explicacao, negociacoes: bloqueio.dividas.map((d) => d.negociacaoId) }
        : null,
      dividas,
      pagar,
      novoModelo,
      movimentos,
      iban: iban ? ibanEncurtado(iban) : "",
      temIban: Boolean(iban),
      titular: perfil?.ibanTitular ?? null,
      temPedidoPendente: levantamentos.some((l) => l.estado === "pedido"),
    });
  } catch (error) {
    console.error("[profissionais/carteira]", error);
    return NextResponse.json({ error: "Erro ao carregar a carteira" }, { status: 500 });
  }
}
