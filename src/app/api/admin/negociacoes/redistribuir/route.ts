import { lerBase, unidadeDaBase } from "@/lib/base-do-preco";
import { destinoDoPedidoParaOAviso } from "@/lib/origem-e-destino-no-aviso";
import { lerForma } from "@/lib/forma-de-pagamento";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import {
  getSimulatorOrderById,
  appendOrderHistory,
  negociacoesDoPedido,
  gravarNegociacao,
} from "@/lib/db";
import { distribuirPedido, resumoDaDistribuicao } from "@/lib/distribuir-pedido";
import { ofertaAoRedistribuir } from "@/lib/oferta-clyon";
import { urlDeAccaoDoPedido } from "@/lib/url-do-site";
import { coordenadasDoPedido } from "@/lib/coordenadas-do-pedido";
import { pedidoArrumado, PEDIDO_ARRUMADO_NAO_SE_ENVIA } from "@/lib/pedido-arrumado";
import { JA_FOI_DECIDIDO } from "@/lib/ja-foi-decidido";
import { pagamentosQuePrendem } from "@/lib/pagamentos-na-base";
import { BOTOES_DA_MESA, podeAbrirAMaisParceiros } from "@/lib/escolhidos-sem-resposta";
import { registarEnvioAMais, resumoDosEscolhidos } from "@/lib/escolhidos-sem-resposta-no-servidor";

export const runtime = "nodejs";

/**
 * Voltar a distribuir um pedido aos profissionais elegíveis.
 *
 * A distribuição corre uma vez, quando o pedido é criado. Se nessa altura não
 * havia ninguém que servisse — nenhum aprovado na zona, ninguém a emitir
 * fatura, a guia por verificar — o pedido ficava publicado e sem propostas,
 * para sempre, mesmo depois de a causa ser corrigida.
 *
 * Era um beco sem saída: aprovava-se o profissional que faltava e o pedido
 * continuava parado, sem forma de o acordar.
 *
 * Correr outra vez é seguro: `criarNegociacao` tem ON DUPLICATE KEY sobre o par
 * (pedido, profissional), portanto quem já foi notificado mantém a negociação e
 * o histórico de propostas. Só entram os que faltavam.
 *
 */
export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  let corpo: { pedidoId?: unknown; reabrir?: unknown; voltarAMandar?: unknown };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  const pedidoId = Number(corpo.pedidoId);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  const pedido = await getSimulatorOrderById(pedidoId);
  if (!pedido) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });

  /*
   * UM PEDIDO CANCELADO FICA CANCELADO — 10-11-2026 (d27).
   *
   * Esta rota nunca leu o estado do pedido: o botão está à vista em qualquer
   * estado, e redistribuir um pedido cancelado (ou arquivado, ou rejeitado)
   * reabria as negociações que o cancelamento encerrou e avisava os parceiros
   * de um trabalho que já não existe. Recusa-se aqui, antes de qualquer
   * escrita e de qualquer aviso — incluindo o «reabrir» e o «voltar a mandar».
   */
  if (pedidoArrumado(pedido.status)) {
    return NextResponse.json({ error: PEDIDO_ARRUMADO_NAO_SE_ENVIA }, { status: 409 });
  }
  // d128: fora da zona não vai aos parceiros até a morada estar confirmada.
  {
    const { recusaSeForaDaZona } = await import("@/lib/fora-da-zona-na-base");
    const fora = await recusaSeForaDaZona(pedido);
    if (fora) return NextResponse.json({ error: fora, foraDaZona: true }, { status: 409 });
  }

  /*
   * UM TRABALHO FECHADO NÃO ESTÁ À VENDA — 21-09-2026.
   *
   * O cron do alcance já tinha esta regra por escrito: «mandá-lo a mais um
   * seria pô-lo a orçamentar uma coisa que já não está à venda». Esta rota
   * não a tinha, e o botão passou a estar à vista em qualquer estado. Sem
   * isto, redistribuir o #355 — fechado com a Nova Recolha por 309 € — punha
   * mais sete profissionais a propor sobre um trabalho que já tem dono.
   *
   * Recusa-se com o nome e com a saída: quem quer mesmo mandar a outros tem
   * primeiro de desfazer o fecho, e isso é um gesto à parte, com registo.
   */
  /*
   * OS PARCEIROS QUE O CLIENTE ESCOLHEU — 11-11-2026 (d6). Numa mudança com a
   * lista, a CLYON só abre o pedido a mais parceiros se o cliente o pedir (na
   * lista, no aviso, ou dito à equipa e registado). Voltar a mandar a um que
   * já o tinha não abre a ninguém novo, e passa.
   */
  const escolhidos = await resumoDosEscolhidos(pedidoId);
  const soVoltaAMandar = Number.isInteger(Number(corpo.voltarAMandar)) && Number(corpo.voltarAMandar) > 0;
  if (!soVoltaAMandar && !podeAbrirAMaisParceiros(escolhidos)) {
    return NextResponse.json(
      { error: `O cliente escolheu os parceiros deste pedido. ${BOTOES_DA_MESA.dicaDoEnviarDesligado}`, soAPedidoDoCliente: true },
      { status: 409 },
    );
  }

  const fechada = (await negociacoesDoPedido(pedidoId)).find((n) => n.estado === "acordada");
  if (fechada) {
    /*
     * REABRIR E REDISTRIBUIR — 21-09-2026, um gesto e não dois.
     *
     * "Sim quero Reabrir e redistribuir."
     *
     * O motor recusa `desistir` numa negociação acordada, e recusa bem: um
     * fecho é final para os dois lados. Desfazê-lo é um poder do BACKOFFICE,
     * não uma acção do motor — e por isso vive aqui, com o nome de quem o fez
     * no histórico, e não numa nova entrada de `accoesDisponiveis`.
     *
     * ⚠️ A NEGOCIAÇÃO DESFEITA VOLTA À FILA — corrigido a 22-09-2026.
     *
     * *«Ele foi para recusados mas devia voltar para a fila para todos.»*
     *
     * Estava «desistida», e eu tinha escrito aqui a razão: «quem falhou um
     * trabalho fechado não é a primeira pessoa a quem se manda o mesmo
     * trabalho outra vez». O raciocínio tinha um erro na primeira palavra —
     * **ele não falhou nada**. Quem desfez o fecho fomos nós, e as razões são
     * quase sempre outras: o cliente mudou de ideias, a data mexeu, o valor
     * estava errado. Marcá-lo como quem disse «não estou interessado» é
     * escrever-lhe uma recusa na ficha que ele nunca fez.
     *
     * E era pior do que uma etiqueta injusta: na MESMA chamada, o passo
     * seguinte lê os estados e trata «desistida» como «disse que não» —
     * saltando-o. O único profissional garantidamente interessado, o que já
     * tinha proposto e ganho, era o único que não voltava a ver o pedido. Foi
     * o que aconteceu ao #330: a Revolution propôs 180 €, ficou com o trabalho,
     * e depois de reabrir o pedido não lhe aparecia em lado nenhum senão em
     * «Recusados».
     *
     * «MORTA» é o estado certo: quer dizer «este pedido voltou ao mercado e
     * ele volta a recebê-lo». A distribuição reabre-lhe a linha, com token
     * novo e email — ver `perdeuParaOutro` em `distribuir-pedido.ts`.
     *
     * O fecho desfeito não se perde: fica escrito no histórico do pedido, com
     * o nome de quem o desfez e o valor que lá estava.
     *
     * ⚠️ NÃO SE REABRE O QUE JÁ ACONTECEU. Trabalho enviado como feito,
     * confirmado ou pago tem dinheiro por trás — o do profissional na
     * carteira, ou o do cliente numa referência. Desfazer isso é outra
     * conversa (uma correcção de valor, um reembolso), nunca um clique.
     */
    /*
     * «PAGO» É TAMBÉM O CLIENTE TER PAGO — 10-11-2026 (d27). `pagoEm` na
     * negociação é o que a CLYON pagou ao parceiro; o que o cliente pagou
     * (referência, MB WAY, transferência) vive na tabela dos pagamentos, e
     * desde que contratar abre o pagamento chega ANTES de o trabalho ser
     * feito. Sem o ler, reabria-se um fecho com o dinheiro do cliente cá
     * dentro. Só o que está pago trava: uma referência por pagar não.
     */
    const clienteJaPagou = (await pagamentosQuePrendem([Number(fechada.id)])).some((p) => p.estado === "pago");
    const jaAconteceu =
      fechada.execucaoEnviadaEm != null || fechada.confirmadoEm != null || fechada.pagoEm != null || clienteJaPagou;
    if (corpo.reabrir !== true || jaAconteceu) {
      return NextResponse.json(
        {
          error: jaAconteceu
            ? `Este trabalho está fechado com ${fechada.profissionalNome} e já foi dado como feito, ` +
              "confirmado ou pago. Não se reabre com um clique — corrija o valor ou trate do reembolso primeiro."
            : `Este pedido está fechado com ${fechada.profissionalNome}. Reabrir desfaz esse fecho ` +
              "em nome do cliente e põe o pedido outra vez na fila — para todos, incluindo ele.",
          fechadaCom: fechada.profissionalNome,
          podeReabrir: !jaAconteceu,
        },
        { status: 409 },
      );
    }

    /*
     * COM O ESTADO QUE SE LEU — 10-11-2026 (d27), o padrão da d26. Se entre a
     * leitura e esta escrita a negociação deixou de estar «acordada» (outra
     * pessoa já a reabriu, ou o pedido foi cancelado), não se grava por cima
     * nem se distribui: 409 «já foi decidido».
     */
    const desfeita = await gravarNegociacao(
      Number(fechada.id),
      {
        estado: "morta",
        valorAcordado: null,
        propostasJson: fechada.propostasJson ?? "[]",
      },
      { estado: "acordada", pedidoId },
    );
    if (!desfeita.ok) return NextResponse.json({ error: JA_FOI_DECIDIDO }, { status: 409 });
    await appendOrderHistory(pedidoId, {
      type: "created",
      by: null,
      message:
        `CLYON (${colab?.nome ?? "a CLYON"}) desfez o fecho com ${fechada.profissionalNome} ` +
        `(negociação #${fechada.id}, ${Number(fechada.valorAcordado ?? 0).toFixed(2)} €) em nome do cliente, ` +
        "para redistribuir. Ele volta à fila com os outros.",
    });
  }

  /*
   * VOLTAR A MANDAR A UM PROFISSIONAL EM PARTICULAR.
   *
   * «Quem disse que não fica em paz» é uma boa regra e mantém-se: mandar o
   * mesmo trabalho a quem recusou é o que ensina a ignorar os avisos. Mas é
   * uma regra sobre o que a distribuição faz SOZINHA, e não sobre o que uma
   * pessoa pode decidir olhando para um caso.
   *
   * Existe por uma dívida concreta: os pedidos que já ficaram com uma linha
   * «desistida» escrita por nós, ao reabrir um fecho, antes de isso passar a
   * ser «morta». Para esses, corrigir a regra não chega — a linha errada já
   * está gravada, e sem isto ficavam trancados para sempre.
   *
   * Passa por «morta» e deixa o resto ao caminho de sempre: é a distribuição
   * que decide se ele continua elegível, que lhe dá um token novo e que manda
   * o email. Nada aqui salta uma regra; só desfaz um «não» que ele não disse.
   */
  const voltarAMandar = Number(corpo.voltarAMandar ?? 0);
  if (Number.isInteger(voltarAMandar) && voltarAMandar > 0) {
    const alvo = (await negociacoesDoPedido(pedidoId)).find((n) => n.id === voltarAMandar);
    if (!alvo) {
      return NextResponse.json({ error: "Negociação não encontrada" }, { status: 404 });
    }
    if (alvo.estado !== "desistida" && alvo.estado !== "morta") {
      return NextResponse.json(
        {
          error:
            `A negociação com ${alvo.profissionalNome} está «${alvo.estado}» — ` +
            "só se volta a mandar a quem já saiu.",
        },
        { status: 409 },
      );
    }
    // Com o estado que se leu (10-11-2026, d27): se já não é esse, alguém mexeu primeiro.
    const reposta = await gravarNegociacao(
      Number(alvo.id),
      {
        estado: "morta",
        valorAcordado: null,
        propostasJson: alvo.propostasJson ?? "[]",
      },
      { estado: alvo.estado, pedidoId },
    );
    if (!reposta.ok) {
      // O MySQL conta linhas MUDADAS: uma «morta» já sem valor não muda nada e
      // não é uma recusa. Só é «já decidido» se a linha deixou de estar morta.
      const agora = (await negociacoesDoPedido(pedidoId)).find((n) => n.id === voltarAMandar);
      if (agora?.estado !== "morta") return NextResponse.json({ error: JA_FOI_DECIDIDO }, { status: 409 });
    }
    await appendOrderHistory(pedidoId, {
      type: "created",
      by: null,
      message:
        `CLYON (${colab?.nome ?? "a CLYON"}) voltou a pôr o pedido na fila de ` +
        `${alvo.profissionalNome} (negociação #${alvo.id}).`,
    });
  }

  /*
   * UM DE VALOR FIXO VAI COMO OFERTA — d151 (29-11-2026). O mesmo botão e a
   * mesma regra do raio e das categorias; os novos recebem o valor fixo e a
   * taxa do trabalho para aceitar ou recusar (`ofertaAoRedistribuir`).
   */
  const oferta = ofertaAoRedistribuir(pedido as unknown as Record<string, unknown> & { dataAgendada?: Date | null });

  if (pedido.valorDesejadoCliente == null && !oferta) {
    return NextResponse.json(
      { error: "Este pedido não tem valores — não é um pedido da plataforma." },
      { status: 400 },
    );
  }

  // As coordenadas do trabalho vivem no JSON do formulário, não em colunas.
  /*
   * As coordenadas, indo buscá-las se ainda não existirem.
   *
   * Era uma leitura crua do rawOrderJson: se lá não estivessem, seguia com
   * nulos e a regra caía na lista de zonas de cada profissional. O #205 —
   * uma recolha na Avenida Mouzinho de Albuquerque, em Lisboa — foi enviado
   * três vezes e as três não chegaram a ninguém, comparado contra "palmela,
   * montijo, seixal, amora, setubal", quando a 35 km havia um profissional
   * com raio de 125 km.
   *
   * Geocodificar só na criação não chegava: há mais de cem pedidos na base
   * criados antes disso, e esses não voltam a ser criados. Agora a busca
   * acontece aqui, e o resultado fica gravado — da segunda vez já não há
   * chamada nenhuma ao Google.
   */
  const geo = await coordenadasDoPedido(pedido);
  const lat = geo.lat;
  const lng = geo.lng;
  let fotos = 0;
  try {
    const cru = JSON.parse(pedido.rawOrderJson ?? "{}");
    fotos = Array.isArray(cru?.files) ? cru.files.length : 0;
  } catch {
    /* sem fotos */
  }

  try {
    const r = await distribuirPedido({
      id: pedidoId,
      serviceType: pedido.serviceType ?? null,
      description: pedido.description ?? null,
      city: pedido.city ?? null,
      // d190: para onde vai uma mudança — a localidade e os km, nunca a morada.
      ...destinoDoPedidoParaOAviso(pedido.serviceType, pedido.rawOrderJson),
      urgency: pedido.urgency ?? null,
      quantidadeDeFotos: fotos,
      valorDesejadoCliente: oferta ? oferta.valor : Number(pedido.valorDesejadoCliente),
      precisaFatura: Boolean(pedido.precisaFatura),
      precisaGuiaTransporte: Boolean(pedido.precisaGuiaTransporte),
      baseDoPreco: lerBase(pedido.baseDoPreco),
      formaDePagamento: oferta ? "na_plataforma" : lerForma(pedido.formaDePagamento),
      lat,
      lng,
      baseUrl: urlDeAccaoDoPedido(req.headers),
    }, oferta ? { oferta } : undefined);

    await appendOrderHistory(pedidoId, {
      type: "created",
      by: null,
      message:
        `Redistribuído` +
        (oferta
          ? ` com o mesmo valor fixo (${oferta.valor.toFixed(2).replace(".", ",")} €${unidadeDaBase(lerBase(pedido.baseDoPreco))})`
          : "") +
        `. ` +
        resumoDaDistribuicao(r),
    });
    // A pedido do cliente (d6): fica escrito quando e a quantos, e o selo da Mesa apaga-se.
    if (escolhidos && !soVoltaAMandar && r.receberam > 0) await registarEnvioAMais(pedidoId, r.receberam);

    return NextResponse.json({ ok: true, ...r });
  } catch (error) {
    console.error("[api/admin/negociacoes/redistribuir]", error);
    return NextResponse.json({ error: "Não foi possível redistribuir" }, { status: 500 });
  }
}
