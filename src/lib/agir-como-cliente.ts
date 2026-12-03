import { after } from "next/server";
import { valorUnicoDaLinha } from "./valor-unico-ao-cliente";
import { avisarProfissionalTrabalhoConfirmado } from "@/lib/avisar-confirmacao";
import { responderAoAjuste, respostaDoCorpo, type RespostaDaRota } from "@/lib/responder-ajuste";
import {
  negociacoesDoPedido,
  gravarNegociacao,
  appendOrderHistory,
  confirmarExecucao,
  avaliarProfissional,
  getSimulatorOrderById,
  perfilDoProfissional,
  cancelarPedido,
  gravarMotivoDoFecho,
  registarSemFalhar,
  aceitarPrecoClyon,
  interromperNumeroWhatsApp,
} from "@/lib/db";
import { avisarProfissionalDaChegadaConfirmada, confirmarAChegada } from "@/lib/confirmar-a-chegada";
import { confirmarAsHoras, contestarAsHoras } from "@/lib/horas-no-servidor";
import { CONFIRME_AS_HORAS_PRIMEIRO, horasNaoTravamOFim, motivoPorLinhas } from "@/lib/horas-do-trabalho";
import { precoDaPropostaClyon } from "@/lib/proposta-clyon-ao-cliente";
import { textosDaConta, isoOuNulo } from "@/lib/pedido-para-a-app";
import { notaDoPrecoParaOCliente } from "@/lib/itens-a-mais";
import { lerBase } from "@/lib/base-do-preco";
import { motivoDoFechoDoTexto } from "@/lib/motivo-do-fecho";
import { oQueSeDesfaz, resumoDoCancelamento } from "@/lib/cancelamento";
import { propor, aceitar, desistir, contratar, type Negociacao, type Proposta } from "@/lib/negociacao";
import { avisarQueFoiContratado, avisarQueOClienteRecusou } from "@/lib/email-trabalho";
import { avisarDaProposta } from "@/lib/avisar-da-proposta";
import { avisarProfissionalContratadoPorPush } from "@/lib/avisar-por-push";
import { avisarQuemFicouSemOTrabalho, quemFicaSemOTrabalho } from "@/lib/avisar-quem-perdeu";
import { avisarDoCancelamento } from "@/lib/avisar-cancelamento";
import { tService } from "@/lib/translations";
import { validarAvaliacao } from "@/lib/avaliacao-profissional";
import { quantoOProfissionalRecebe, taxasDaNegociacao } from "@/lib/taxas-plataforma";
import { valorDaPropostaDoCliente } from "@/lib/preco-do-cliente";
import { modeloDaNegociacao } from "@/lib/iva-incluido";
import { dividaDoProfissional, temDividaDoProfissional } from "@/lib/divida-do-profissional";
import { modoDaOferta } from "@/lib/oferta-clyon";
import { guiaImpedeANegociacao } from "@/lib/guia-na-base";
import { AVISO_DA_GUIA_NO_ENTULHO } from "@/lib/guia-no-entulho";
import { JA_FOI_DECIDIDO } from "@/lib/ja-foi-decidido";
import { agirSobreOsEscolhidos, eAccaoDosEscolhidos } from "@/lib/escolhidos-sem-resposta-no-servidor";
import { ACCAO_DO_FECHO, lerRespostaDoFecho } from "@/lib/fecho-do-modelo-novo";
import { responderAoFecho } from "@/lib/fecho-do-modelo-novo-na-base";
import { ACCAO_JA_PAGUEI, dizerQueJaPagou } from "@/lib/pagamento-registado-no-servidor";

/**
 * O CLIENTE AGE NUM PEDIDO — uma função só, para as três portas (d8, R8,
 * 28-10-2026).
 *
 * Havia duas rotas a fazer o mesmo, cada uma à sua maneira: o link do email
 * (`/api/negociacao/[token]`, lado do cliente) e a conta
 * (`/api/users/me/negociacao`, que a app de cliente também usa, com o Bearer).
 * E não faziam o mesmo:
 *
 *   · CANCELAR O PEDIDO FALHAVA NAS DUAS. O ecrã manda `cancelar_pedido` sem
 *     `negociacaoId` — é o pedido que se cancela, não uma proposta. O link
 *     procurava a negociação antes de chegar ao cancelar e respondia 404; a
 *     conta pedia o id (400) e nem conhecia a acção.
 *   · CONTRATAR PELA CONTA NÃO AVISAVA O PROFISSIONAL. O link mandava o email
 *     com a morada e o aviso no telemóvel; a conta fechava o negócio calada.
 *   · A NOTA DE QUEM RECUSA O AJUSTE só passava pelo link.
 *
 * Agora as portas só provam de quem é o pedido — o token do link, ou o email
 * da sessão (cookie do site ou Bearer da app) — e tudo o resto passa por aqui.
 * Uma acção nova do cliente entra aqui, e chega às três ao mesmo tempo.
 *
 * Quem chama já confirmou que o pedido é do cliente. Esta função não lê
 * sessão nenhuma.
 */

/** As acções que só o cliente faz. O link do profissional recusa-as (403). */
export const ACCOES_SO_DO_CLIENTE = [
  "cancelar_pedido",
  "confirmar",
  "confirmar_chegada",
  // As horas de um trabalho por hora (31-10-2026): só o cliente as confirma ou contesta.
  "confirmar_horas",
  "contestar_horas",
  "avaliar",
  "contratar",
  "aprovar_ajuste",
  "recusar_ajuste",
  // Os escolhidos sem resposta (d6, 11-11-2026): só o cliente espera, escolhe outro ou pede à CLYON que procure.
  "ver_escolhidos",
  "esperar_pelos_escolhidos",
  "lista_para_escolher_outro",
  "escolher_outros_parceiros",
  "pedir_a_clyon_que_procure",
  // O fecho do modelo novo (d15, 13-11-2026): «O trabalho já foi feito?», 48 h depois da data sem «Está feito».
  "trabalho_ja_feito",
  // O pagamento ao parceiro registado (d3, 23-11-2026): «Já paguei a {parceiro}».
  "ja_paguei",
] as const;

export function eAccaoSoDoCliente(accao: unknown): boolean {
  return typeof accao === "string" && (ACCOES_SO_DO_CLIENTE as readonly string[]).includes(accao);
}

/** Por onde o cliente chegou — só para o histórico do pedido. */
export type PortaDoCliente = "link" | "conta" | "app" | "convidado";

const NO_HISTORICO: Record<PortaDoCliente, string> = {
  link: "contratado pelo cliente",
  conta: "contratado pelo cliente, na conta",
  app: "contratado pelo cliente, na app",
  // O link do pedido aberto na app, sem conta (S16, 29-10-2026).
  convidado: "contratado pelo cliente, pela ligação na app",
};

export type CorpoDoCliente = {
  accao?: unknown;
  /** O valor do profissional — só um ecrã de antes de 29-09-2026 o manda. */
  valor?: unknown;
  /** O que o cliente escreveu: o que ele paga — ver `valorDaPropostaDoCliente`. */
  preco?: unknown;
  negociacaoId?: unknown;
  /** O motivo de cancelar, ou a nota de quem recusa um ajuste. */
  motivo?: unknown;
  /** d204: o «Não concordo» linha a linha — [{ qual: "horas" | "material" | "outro", dia?, motivo }]. */
  linhas?: unknown;
  nota?: unknown;
  estrelas?: unknown;
  comentario?: unknown;
  /** A versão do preço da CLYON que ele viu (`valorClyon.versao`) — S7. */
  versao?: unknown;
  /** A marca da folha da mudança que ele tem no ecrã (`horas.folha.marca`) — o-que-o-cliente-viu.ts. */
  marcaDaFolha?: unknown;
  /** Como pagou, em «Já paguei» (d3): «transferencia», «mbway» ou «dinheiro». */
  forma?: unknown;
  /** A resposta a «O trabalho já foi feito?» (d15): «sim» ou «nao». */
  resposta?: unknown;
  /** «Escolher outro parceiro» (d6): os ids dos cartões escolhidos e a assinatura do preço de cada um. */
  parceiros?: unknown;
  assinaturas?: unknown;
};

const TRATADO_PELA_CLYON = "Este trabalho é tratado directamente pela CLYON.";
/** d39: o orçamento é o valor único — responde-se à CLYON. */
export const VALOR_UNICO_PELA_CLYON =
  "O orçamento deste pedido é o valor que a CLYON lhe enviou. Para aceitar, responda SIM na conversa com a CLYON.";

/** Por onde confirmou — só para o histórico do pedido. */
const NA_PORTA: Record<PortaDoCliente, string> = {
  link: "pela ligação do pedido",
  conta: "na conta",
  app: "na app",
  convidado: "pela ligação na app",
};

function falha(status: number, error: string, mais: Record<string, unknown> = {}): RespostaDaRota {
  return { status, corpo: { ok: false, error, ...mais } };
}

function propostasDe(json: string | null): Proposta[] {
  if (!json) return [];
  try {
    const l = JSON.parse(json);
    return Array.isArray(l) ? (l as Proposta[]) : [];
  } catch {
    return [];
  }
}

function textoCurto(v: unknown, maximo: number): string | null {
  return typeof v === "string" && v.trim().length > 0 ? v.trim().slice(0, maximo) : null;
}

export async function agirComoCliente(a: {
  /** O pedido, já provado como dele por quem chama. */
  pedido: { id: number; valorFixoClyon?: unknown };
  corpo: CorpoDoCliente;
  /** O nome de quem está a agir, quando se sabe (a sessão do site). */
  autorNome: string | null;
  porta: PortaDoCliente;
  /** O endereço dos links dos emails — `urlDeAccaoDoPedido(req.headers)`. */
  baseUrl: string;
  agora?: Date;
}): Promise<RespostaDaRota> {
  const pedidoId = Number(a.pedido.id);
  const corpo = a.corpo ?? {};
  const accao = corpo.accao;

  /*
   * «ACEITO ESTE PREÇO» — 28-10-2026 (S7; P2 do dono). A única acção que um
   * Trabalho CLYON aceita, e por agora só pela app (o site continua sem
   * mostrar o preço: P8 por responder).
   */
  if (accao === "aceitar_preco_clyon") {
    // Desde 29-10-2026 (S20, P8 (a)) também pelo link do pedido e pela conta do site.
    if (a.pedido.valorFixoClyon == null) return falha(403, TRATADO_PELA_CLYON);
    return aceitarOPrecoDaClyon(pedidoId, corpo.versao);
  }

  /*
   * «COMO CORREU COM {NOME}?» NUM TRABALHO CLYON — d6, 31-10-2026. Depois de a
   * CLYON confirmar o trabalho, o cliente avalia quem o fez, na app e no link,
   * pela negociação de quem ficou com ele (a R5 manda-lhe o id, e só esse). A
   * nota dele substitui a «nota pela CLYON» (`avaliarProfissional`).
   */
  if (accao === "avaliar" && a.pedido.valorFixoClyon != null) {
    return avaliarOTrabalhoClyon(pedidoId, corpo, a.porta);
  }

  /*
   * UM TRABALHO CLYON NÃO SE TRATA PELO LADO DO CLIENTE — 02-10-2026. O
   * cliente combinou o preço com a CLYON e é com ela que fala; as negociações
   * do pedido são o que a CLYON paga ao profissional, e o cliente nem as vê
   * (`negociacoesParaOCliente`). Nenhuma acção passa — cancelar incluído —,
   * menos o «Aceito este preço» e, depois de confirmado, avaliar (d6).
   */
  /*
   * d204 (03-12-2026, o #717): NUM TRABALHO CLYON À HORA, AS HORAS TAMBÉM SÃO
   * DO CLIENTE. O parceiro marca-as e o cliente confirma ou contesta — no link,
   * na conta e na app —, pela negociação contratada do pedido (só essa). O
   * ajuste do valor de um Trabalho CLYON continua a responder-se pela CLYON
   * (`responder-ajuste.ts`).
   */
  if (a.pedido.valorFixoClyon != null && (accao === "confirmar_horas" || accao === "contestar_horas")) {
    const negociacaoId = Number(a.corpo?.negociacaoId); // a do Trabalho CLYON (d204)
    if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) return falha(400, "Pedido ou negociação em falta.");
    const linha = (await negociacoesDoPedido(pedidoId)).find((n) => n.id === negociacaoId && n.estado === "acordada");
    if (!linha) return falha(404, "Negociação não encontrada.");
    const comum = { negociacaoId, pedidoId, providerId: Number(linha.providerId), onde: NA_PORTA[a.porta], autorNome: a.autorNome, linha };
    const r =
      accao === "confirmar_horas"
        ? await confirmarAsHoras({ ...comum, por: "cliente", marcaVista: corpo.marcaDaFolha })
        : await contestarAsHoras({ ...comum, motivo: motivoPorLinhas(corpo.linhas, corpo.motivo) });
    return { status: r.status, corpo: r.corpo };
  }

  if (a.pedido.valorFixoClyon != null) return falha(403, TRATADO_PELA_CLYON);

  try {
    /*
     * ── Cancelar o pedido inteiro ──────────────────────────────────────────
     *
     * "Essa opção deve ser absoluta: tanto a CLYON quanto o Valter devem ter
     * esse direito." Não precisa de negociação nenhuma: é o pedido que se
     * cancela. Passa sempre, mesmo com trabalho contratado ou já feito — aí o
     * motivo deixa de ser opcional, porque o profissional que perde o
     * trabalho tem direito a saber porquê.
     */
    if (accao === "cancelar_pedido") {
      const motivo = textoCurto(corpo.motivo, 300);
      const existentes = await negociacoesDoPedido(pedidoId);
      const desfaz = oQueSeDesfaz(existentes);

      if (desfaz.motivoObrigatorio && !motivo) {
        return falha(
          422,
          `Este pedido está ${desfaz.ponto} com ${desfaz.profissional}. ` +
            `Para cancelar diga porquê — o parceiro tem direito a saber.`,
          { precisaDeMotivo: true, aviso: desfaz },
        );
      }

      /*
       * IGUAL EM TODO O LADO — d102 (CEO e dono, 24-11-2026). Sem acordo, data,
       * pagamento, referência viva nem fatura, o cancelamento do painel e da app
       * é o da conversa (d93): cancela, avisa os parceiros, apaga os dados na
       * hora, «não contactar», e a mensagem ao cliente a confirmar. Com uma
       * dessas excepções, o cancelamento continua a ser o de sempre (é direito
       * do cliente, com o motivo), os dados ficam (a lei obriga a guardar o que
       * se pagou ou faturou) e o pedido passa à equipa, que trata do resto.
       */
      const { lerOPedidoParaCancelar, cancelarEApagarNaHora } = await import("./cancelar-pelo-cliente-na-base");
      const { porqueFicaComAEquipa } = await import("./cancelar-pelo-cliente");
      const lido = await lerOPedidoParaCancelar(pedidoId);
      if (!lido) return falha(404, "Pedido não encontrado.");
      const ficaComAEquipa = porqueFicaComAEquipa(lido);
      if (!ficaComAEquipa) {
        const d = await cancelarEApagarNaHora(pedidoId, {
          origem: a.porta === "convidado" ? "link" : a.porta,
          verificarTelefone: false,
          motivo: motivo || null,
        });
        if (d.ok) return { status: 200, corpo: { ok: true, cancelado: true, encerradas: d.encerradas, dadosApagados: true } };
        if (!d.daEquipa) return falha(500, "Não foi possível cancelar. Tente novamente.");
      }

      // d203: a confirmação ao cliente («Cancelámos o seu pedido #N») e o aviso ao contratado saem da função única.
      const r = await cancelarPedido(pedidoId, { motivo: motivo || "o cliente cancelou", porQuem: "cliente" });
      if (!r) return falha(404, "Pedido não encontrado.");
      // d14: o motivo fica no pedido (a medição da d7 lê-o) — o dito pelo cliente, ou «já não precisa».
      await gravarMotivoDoFecho(pedidoId, motivoDoFechoDoTexto(motivo) ?? "ja_nao_precisa", null, null).catch(() => {});
      // d102: a excepção passa à equipa — a conversa fica com uma pessoa, com o motivo.
      if (ficaComAEquipa && lido.contactPhone) {
        await interromperNumeroWhatsApp(
          lido.contactPhone,
          `Pedido #${pedidoId}: o cliente cancelou (${ficaComAEquipa}) — tratar do resto com ele e com o parceiro`,
          "pessoa",
        ).catch(() => {});
      }
      // Os profissionais com proposta ou contratados ficam a saber, com o motivo (S19, BO24).
      await avisarDoCancelamento({ pedidoId, negociacoes: existentes, motivo, porQuem: "cliente" });

      const frase = resumoDoCancelamento(desfaz, "o cliente", motivo);
      await appendOrderHistory(pedidoId, {
        type: "created",
        by: null,
        message: `${frase} ${r.encerradas} ${
          r.encerradas === 1 ? "negociação encerrada" : "negociações encerradas"
        }.`,
      });
      await registarSemFalhar({
        acontecimento: "pedido_cancelado",
        pedidoId,
        autorTipo: "cliente",
        autorNome: a.autorNome,
        valor: desfaz.valor,
        resumo: frase,
      });
      return { status: 200, corpo: { ok: true, cancelado: true, encerradas: r.encerradas } };
    }

    /*
     * ── Os escolhidos sem resposta (d6, 11-11-2026) ────────────────────────
     * Numa mudança com a lista: esperar, escolher outro parceiro ou pedir à
     * CLYON que procure. É sobre o pedido, não sobre uma negociação.
     */
    if (eAccaoDosEscolhidos(accao)) {
      return await agirSobreOsEscolhidos({ pedido: a.pedido, accao: String(accao), corpo, baseUrl: a.baseUrl, agora: a.agora });
    }

    // ── O resto é sobre UMA negociação do pedido ─────────────────────────
    const negociacaoId = Number(corpo.negociacaoId);
    if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) {
      return falha(400, "Pedido ou negociação em falta.");
    }
    // Procura-se dentro das negociações DESTE pedido: um id de outra pessoa
    // não passa, porque o pedido já é dele.
    const todas = await negociacoesDoPedido(pedidoId);
    const linha = todas.find((n) => n.id === negociacaoId);
    if (!linha) return falha(404, "Negociação não encontrada.");
    if (modoDaOferta(linha.ofertaClyon)) return falha(403, TRATADO_PELA_CLYON);

    // ── O ajuste no local (18-10-2026), com a nota de quem recusa ────────
    const respostaAoAjuste = respostaDoCorpo(accao);
    if (respostaAoAjuste) {
      const r = await responderAoAjuste({
        negociacaoId,
        resposta: respostaAoAjuste,
        porQuem: "cliente",
        autorNome: a.autorNome,
        nota: textoCurto(corpo.motivo, 500) ?? textoCurto(corpo.nota, 500),
      });
      // O valor acordado novo é o do profissional (d10): ao cliente, só que respondeu.
      if (r.status !== 200) return r;
      return { status: 200, corpo: { ok: true, ajusteRespondido: true, estadoDoAjuste: r.corpo.estadoDoAjuste } };
    }

    /*
     * ── «O TRABALHO JÁ FOI FEITO?» — d15, 13-11-2026 ──────────────────────
     * No modelo de 15-11, 48 h depois da data sem o «Está feito» do parceiro.
     * O «Sim» fecha o trabalho numa transacção (as guardas da d27) e a taxa
     * nasce; o «Ainda não» fica escrito. A regra e a base em
     * `fecho-do-modelo-novo*.ts` — a mesma para o link do email.
     */
    if (accao === ACCAO_DO_FECHO) {
      const resposta = lerRespostaDoFecho(corpo.resposta);
      if (!resposta) return falha(400, "Diga se o trabalho já foi feito.");
      return responderAoFecho({ negociacaoId, pedidoId, resposta, onde: NA_PORTA[a.porta], agora: a.agora });
    }

    /*
     * ── «JÁ PAGUEI A {PARCEIRO}» — d3, 23-11-2026 ─────────────────────────
     * No modelo de 15-11 o cliente paga diretamente ao parceiro; a CLYON só
     * regista (não toca no dinheiro). Fica «à espera do Recebi» do parceiro.
     */
    if (accao === ACCAO_JA_PAGUEI) {
      return dizerQueJaPagou({ pedidoId, negociacaoId, forma: corpo.forma, onde: NA_PORTA[a.porta], autorNome: a.autorNome });
    }

    // ── Confirmar que o profissional chegou (30-10-2026) ─────────────────
    // Só depois do «Cheguei» dele, uma vez. Com as duas confirmações, as duas
    // apps mostram o passo para concluir (viagem-ate-ao-cliente.ts).
    // As mesmas regras para o WhatsApp e o backoffice (d3, 31-10-2026): confirmar-a-chegada.ts.
    if (accao === "confirmar_chegada") {
      const quem = { negociacaoId, pedidoId, providerId: Number(linha.providerId) };
      const gravou = await confirmarAChegada({ ...quem, onde: NA_PORTA[a.porta], autorTipo: "cliente", autorNome: a.autorNome });
      if (!gravou) return falha(409, "O parceiro ainda não disse que chegou, ou a chegada já está confirmada.");
      after(() => avisarProfissionalDaChegadaConfirmada(quem));
      return { status: 200, corpo: { ok: true, chegadaConfirmada: true } };
    }

    // ── As horas de um trabalho por hora (31-10-2026) ────────────────────
    // Confirmar, ou dizer que não concorda (com o porquê — vai à Mesa). Só
    // depois de o parceiro as marcar; ver horas-do-trabalho.ts.
    if (accao === "confirmar_horas" || accao === "contestar_horas") {
      const comum = {
        negociacaoId,
        pedidoId,
        providerId: Number(linha.providerId),
        onde: NA_PORTA[a.porta],
        autorNome: a.autorNome,
        linha,
      };
      const r =
        accao === "confirmar_horas"
          ? await confirmarAsHoras({ ...comum, por: "cliente", marcaVista: corpo.marcaDaFolha })
          : await contestarAsHoras({ ...comum, motivo: motivoPorLinhas(corpo.linhas, corpo.motivo) });
      return { status: r.status, corpo: r.corpo };
    }

    // ── Confirmar que o trabalho está feito ──────────────────────────────
    // Não passa pelo motor das propostas: a regra desta fase está em trabalho.ts.
    if (accao === "confirmar") {
      // Num trabalho por hora, as horas confirmam-se antes (31-10-2026).
      if (!horasNaoTravamOFim(linha)) return falha(409, CONFIRME_AS_HORAS_PRIMEIRO, { faltamAsHoras: true });
      const gravou = await confirmarExecucao(negociacaoId, pedidoId, undefined, "cliente");
      if (!gravou) return falha(409, "Este trabalho não está à espera de confirmação.");
      await appendOrderHistory(pedidoId, {
        type: "created",
        by: null,
        message: `Cliente confirmou o trabalho da negociação #${negociacaoId}. Valor libertado.`,
      });
      after(() => avisarProfissionalTrabalhoConfirmado({ pedidoId, negociacaoId }));
      return { status: 200, corpo: { ok: true, confirmado: true } };
    }

    // ── Avaliar o profissional ───────────────────────────────────────────
    // Só depois de confirmar, e uma vez: é a avaliação que conta no perfil.
    if (accao === "avaliar") {
      const validacao = validarAvaliacao(corpo);
      if (!validacao.ok) return falha(400, validacao.erros[0].mensagem);
      const gravou = await avaliarProfissional(
        negociacaoId,
        pedidoId,
        validacao.dados.estrelas,
        validacao.dados.comentario,
        // d6: a origem fica escrita — esta é do cliente.
        { origem: "cliente", por: "cliente" },
      );
      if (!gravou) return falha(409, "Só pode avaliar depois de confirmar o trabalho, e uma vez.");
      return { status: 200, corpo: { ok: true, avaliado: true } };
    }

    /*
     * ── A GUIA ANTES DE CONTRATAR (04-11-2026, d10.1) ────────────────────
     * Aceitar a proposta dele ou contratá-lo fecha o trabalho. Num trabalho
     * que exige a guia de resíduos, só com ela verificada pela CLYON — nas
     * quatro portas, porque todas passam por aqui. Ver `guia-antes-de-contratar.ts`.
     */
    /*
     * ── O VALOR ÚNICO (d39, 15-11-2026) ──────────────────────────────────
     * Com o valor único enviado, o cliente responde à CLYON e é a CLYON quem
     * aceita a proposta do parceiro: pelo lado dele, nenhuma proposta se
     * aceita, se contrapropõe nem se recusa (ele nem as vê).
     */
    if (
      valorUnicoDaLinha((a.pedido as { valorUnicoCliente?: unknown }).valorUnicoCliente) != null &&
      linha.estado !== "acordada" &&
      ["aceitar", "contratar", "propor", "recusar", "desistir"].includes(String(accao))
    ) {
      return falha(409, VALOR_UNICO_PELA_CLYON);
    }

    /*
     * d121 (25-11-2026), a regra da d118: o cliente lê a frase do Jurídico antes
     * de aceitar (`avisoDaGuia` em pedido-para-a-app.ts), e aceitar vale como a
     * confirmação — o ecrã manda `semGuiaConfirmado`. Sem a marca (uma app que
     * ainda não mostra a frase), recusa com a frase, para ele a ler.
     */
    if ((accao === "aceitar" || accao === "contratar") && (await guiaImpedeANegociacao(negociacaoId))) {
      if ((a.corpo as { semGuiaConfirmado?: unknown } | undefined)?.semGuiaConfirmado !== true) {
        return falha(409, AVISO_DA_GUIA_NO_ENTULHO, { guiaPorVerificar: true, pedeConfirmacaoDaGuia: true });
      }
    }

    // ── O motor das propostas ────────────────────────────────────────────
    const agora = a.agora ?? new Date();
    const estadoActual: Negociacao = {
      estado: linha.estado as Negociacao["estado"],
      valorAcordado: linha.valorAcordado != null ? Number(linha.valorAcordado) : null,
      propostas: propostasDe(linha.propostasJson),
    };

    let resultado;
    switch (accao) {
      case "propor": {
        // O que ele escreveu é o que paga — vira aqui o valor do profissional,
        // com as taxas e no modelo DAQUELA negociação.
        /*
         * d17 (13-11-2026): no modelo de 15-11 o preço escrito é o total das duas
         * faturas, e a volta é a conta inversa do cartão, pelo regime do parceiro
         * (`valorDoPrecoEscrito`). Um ecrã antigo que mande `valor` lê-se como sempre.
         */
        const { negociacoesNoNovoModelo } = await import("./novo-modelo-no-servidor");
        const { agoraDoModelo } = await import("./relogio-do-modelo");
        const { valorDoPrecoEscrito } = await import("./total-ao-cliente");
        const noNovo = (await negociacoesNoNovoModelo([linha], agoraDoModelo())).has(Number(linha.id));
        const temPreco = corpo.preco !== undefined && corpo.preco !== null && corpo.preco !== "";
        const valor =
          noNovo && temPreco
            ? (valorDoPrecoEscrito(
                linha,
                typeof corpo.preco === "string" ? Number(corpo.preco.trim().replace(",", ".")) : Number(corpo.preco),
                modeloDaNegociacao(linha.createdAt),
                true,
                // d163: uma proposta por contratar segue a fatura de hoje.
                agoraDoModelo(),
              )?.valor ?? Number.NaN)
            : valorDaPropostaDoCliente(corpo, taxasDaNegociacao(linha), modeloDaNegociacao(linha.createdAt));
        resultado = propor(estadoActual, "cliente", valor, agora);
        break;
      }
      case "aceitar":
        resultado = aceitar(estadoActual, "cliente", agora);
        break;
      case "contratar":
        resultado = contratar(estadoActual, agora);
        break;
      case "desistir":
        resultado = desistir(estadoActual, "cliente", agora);
        break;
      default:
        return falha(400, "Ação desconhecida.");
    }

    if (!resultado.ok) return falha(409, resultado.erro);

    const nova = resultado.negociacao;
    // Quem fica sem o trabalho — lido antes de encerrar, avisado depois (28-10-2026, d5).
    const perdem = nova.estado === "acordada" ? quemFicaSemOTrabalho(todas, negociacaoId) : [];
    /*
     * SÓ SE NINGUÉM DECIDIU PRIMEIRO — 10-11-2026 (d26). A escrita leva o
     * estado que se leu, e o fecho (esta contratada, as outras encerradas)
     * faz-se numa só transacção: de dois fechos ao mesmo tempo passa um, e o
     * outro lê «já foi decidido» sem avisar ninguém.
     */
    const gravou = await gravarNegociacao(
      negociacaoId,
      {
        estado: nova.estado,
        valorAcordado: nova.valorAcordado ?? null,
        propostasJson: JSON.stringify(nova.propostas),
      },
      { estado: linha.estado, pedidoId },
    );
    if (!gravou.ok) return falha(409, JA_FOI_DECIDIDO, { jaDecidido: true });

    /*
     * FECHAR UMA FECHA AS OUTRAS, e o profissional fica a saber — pelas três
     * portas. Sem o aviso, quem contratava pela conta deixava o profissional à
     * espera de abrir o site para descobrir que tinha trabalho.
     */
    if (nova.estado === "acordada") {
      const encerradas = gravou.encerradas;
      await appendOrderHistory(pedidoId, {
        type: "created",
        by: null,
        message:
          `Negociação #${negociacaoId} fechada em ${nova.valorAcordado} € (${NO_HISTORICO[a.porta]}).` +
          (encerradas > 0 ? ` ${encerradas} outra(s) negociação(ões) encerrada(s).` : ""),
      });
      await avisarQueFoiContratadoSemFalhar({
        pedidoId,
        negociacaoId,
        providerId: Number(linha.providerId),
        linha,
        valorAcordado: nova.valorAcordado ?? null,
        baseUrl: a.baseUrl,
      });
      if (encerradas > 0) await avisarQuemFicouSemOTrabalho({ pedidoId, quem: perdem, porque: "outro" });
    }

    // O cliente não seguiu com a proposta dele: o profissional fica a saber (28-10-2026, d5).
    if (accao === "desistir" && nova.estado === "desistida") {
      await avisarQuemFicouSemOTrabalho({
        pedidoId,
        quem: [{ negociacaoId, providerId: Number(linha.providerId) }],
        porque: "desistiu",
      });
      // E por email, com o mesmo texto (S8): o link, a conta e a app.
      try {
        const alvo = await perfilDoProfissional(Number(linha.providerId));
        if (alvo?.email) {
          await avisarQueOClienteRecusou({
            paraEmail: String(alvo.email),
            paraNome: (alvo.name as string | null) ?? null,
            pedidoId,
            baseUrl: a.baseUrl,
          });
        }
      } catch (err) {
        console.error("[agir-como-cliente] email da recusa não saiu:", err);
      }
    }

    // Avisar o outro lado de uma proposta nova. Nunca lança: já está gravada.
    if (accao === "propor" && nova.valorAcordado == null) {
      const ultima = nova.propostas[nova.propostas.length - 1];
      if (ultima) {
        await avisarDaProposta({
          pedidoId,
          negociacaoId,
          quemPropos: "cliente",
          valor: ultima.valor,
          baseUrl: a.baseUrl,
        });
      }
    }

    /*
     * NENHUMA PORTA RECEBE OS VALORES DO MOTOR — a app desde f7910713, o site
     * desde 28-10-2026 (d10). `valorAcordado` e as `propostas` são valores do
     * profissional, sem taxa nem IVA. Quem mostra volta a ler o pedido (a app
     * pela R5; a página do link e a conta pelo servidor), que os dá já no
     * preço do cliente.
     */
    return { status: 200, corpo: { ok: true, estado: nova.estado } };
  } catch (err) {
    console.error("[agir-como-cliente]", err);
    return falha(500, "Não foi possível guardar. Tente novamente.");
  }
}

export const PRECO_MUDOU = "O preço mudou entretanto. Veja o novo valor.";
export const PRECO_JA_NAO_ESPERA = "Este preço já não está à espera de resposta.";

/**
 * O CLIENTE ACEITA O PREÇO DA CLYON (S7). Só o preço que ele viu (a versão) e
 * só enquanto espera resposta: sem preço enviado, já aceite, já com
 * profissional ou cancelado → 409. Avisa a equipa: o cartão e o selo dos
 * Trabalhos CLYON (pela data) e o histórico interno do pedido.
 */
/** O cliente avalia quem fez o Trabalho CLYON (d6, 31-10-2026). */
async function avaliarOTrabalhoClyon(pedidoId: number, corpo: CorpoDoCliente, porta: PortaDoCliente): Promise<RespostaDaRota> {
  const validacao = validarAvaliacao(corpo);
  if (!validacao.ok) return falha(400, validacao.erros[0].mensagem);
  const linha = (await negociacoesDoPedido(pedidoId)).find((n) => n.estado === "acordada");
  if (!linha) return falha(409, "Só pode avaliar depois de a CLYON confirmar o trabalho.");
  // Se a app mandou o id, tem de ser o de quem ficou com o trabalho.
  const pedidoNegociacao = Number(corpo.negociacaoId);
  if (corpo.negociacaoId != null && pedidoNegociacao !== Number(linha.id)) return falha(404, "Negociação não encontrada.");
  const gravou = await avaliarProfissional(Number(linha.id), pedidoId, validacao.dados.estrelas, validacao.dados.comentario, {
    origem: "cliente",
    por: "cliente",
  });
  if (!gravou) return falha(409, "Só pode avaliar depois de a CLYON confirmar o trabalho, e uma vez.");
  await appendOrderHistory(pedidoId, {
    type: "created",
    by: null,
    message: `Cliente avaliou o trabalho com ${validacao.dados.estrelas} ${validacao.dados.estrelas === 1 ? "estrela" : "estrelas"} (${NA_PORTA[porta]}).`,
  });
  return { status: 200, corpo: { ok: true, avaliado: true } };
}

async function aceitarOPrecoDaClyon(pedidoId: number, versao: unknown): Promise<RespostaDaRota> {
  try {
    const pedido = (await getSimulatorOrderById(pedidoId)) as
      | (Record<string, unknown> & { id: number; status?: string | null })
      | undefined;
    if (!pedido || pedido.valorFixoClyon == null) return falha(403, TRATADO_PELA_CLYON);
    const enviadoEm = pedido.propostaEnviadaEm as Date | string | null | undefined;
    const cancelado =
      ["cancelado", "rejeitado", "arquivado"].includes(String(pedido.status ?? "")) ||
      Number(pedido.canceladoPeloCliente) === 1;
    const comProfissional = (await negociacoesDoPedido(pedidoId)).some((n) => n.estado === "acordada");
    // d130: atribuído sem o sim, com o sim pedido ao cliente — aceita-se na mesma.
    const simDoCliente = await import("./sim-do-cliente-na-base");
    const faltaOSim = comProfissional && (await simDoCliente.reservaDoPedido(pedidoId).catch(() => null))?.tipo === "falta_o_sim";
    if (!enviadoEm || pedido.precoAceiteEm || (comProfissional && !faltaOSim) || cancelado) return falha(409, PRECO_JA_NAO_ESPERA);
    if (typeof versao !== "string" || versao !== isoOuNulo(enviadoEm)) return falha(409, PRECO_MUDOU);
    const momento = enviadoEm instanceof Date ? enviadoEm : new Date(enviadoEm);
    if (!(await aceitarPrecoClyon(pedidoId, momento))) return falha(409, PRECO_MUDOU);

    const preco = precoDaPropostaClyon({
      valorFixo: Number(pedido.valorFixoClyon),
      taxa: pedido.taxaClyon == null ? null : Number(pedido.taxaClyon),
      precoAoCliente: pedido.precoClienteClyon == null ? null : Number(pedido.precoClienteClyon),
    });
    const texto = preco
      ? textosDaConta(preco, notaDoPrecoParaOCliente(lerBase(pedido.baseDoPreco), "clyon", (pedido.serviceType as string | null) ?? null)).principal
      : null;
    await appendOrderHistory(pedidoId, {
      type: "created",
      by: null,
      message: texto ? `O cliente aceitou o preço de ${texto} na app.` : "O cliente aceitou o preço na app.",
    });
    // d130: o parceiro reservado fica com o trabalho (ou o «falta o sim» sai).
    const { urlDeAccao } = await import("./url-do-site");
    await simDoCliente.depoisDoSimDoCliente(pedidoId, { quem: "o cliente (app)", por: null, baseUrl: urlDeAccao() });
    return { status: 200, corpo: { ok: true, aceite: true } };
  } catch (err) {
    console.error("[agir-como-cliente] aceitar o preço:", err);
    return falha(500, "Não foi possível guardar. Tente novamente.");
  }
}

/**
 * O PROFISSIONAL FOI CONTRATADO: email (com a morada, que só agora lhe pode
 * ser dada) e aviso no telemóvel. Um aviso que falhe não desfaz o negócio:
 * fica no registo de erros e o trabalho continua na conta dele.
 */
export async function avisarQueFoiContratadoSemFalhar(c: {
  pedidoId: number;
  negociacaoId: number;
  providerId: number;
  linha: {
    taxaCliente?: string | number | null;
    taxaProfissional?: string | number | null;
    formaDePagamento?: string | null;
    createdAt?: Date | string | null;
  };
  valorAcordado: number | null;
  baseUrl: string;
  /** d131: o dia combinado em palavras (o que o parceiro confirmou à Vitória). */
  quando?: string | null;
}): Promise<void> {
  const { pedidoId, negociacaoId, providerId, linha } = c;
  try {
    const [alvo, doPedido] = await Promise.all([
      perfilDoProfissional(providerId),
      getSimulatorOrderById(pedidoId),
    ]);
    if (!alvo?.email) return;
    /*
     * As taxas e a forma DA LINHA — 29-09-2026. São elas que dizem quanto ele
     * recebe e se recebe da CLYON depois da confirmação ou do cliente, em mão.
     */
    await avisarQueFoiContratado({
      paraEmail: String(alvo.email),
      paraNome: String(alvo.name ?? ""),
      pedidoId,
      serviceType: doPedido?.serviceType ?? null,
      morada: doPedido?.address ?? null,
      contactoNome: doPedido?.contactName ?? null,
      contactoTelefone: doPedido?.contactPhone ?? null,
      recebeLiquido:
        c.valorAcordado != null
          ? quantoOProfissionalRecebe(c.valorAcordado, taxasDaNegociacao(linha))
          : null,
      formaDePagamento: linha.formaDePagamento ?? null,
      criadaEm: linha.createdAt ?? null,
      // d10: contratado a partir de 15-11 (nada pago à CLYON), o cliente paga-lhe a ele.
      novoModelo: await (async () => {
        if (c.valorAcordado == null) return null;
        const { segueONovoModelo } = await import("./novo-modelo-no-servidor");
        if (!(await segueONovoModelo({ id: negociacaoId }))) return null;
        const { taxaAPassarAClyon } = await import("./taxa-a-passar-a-clyon");
        const { perfilFiscalDoParceiro } = await import("./perfil-fiscal");
        const regime = perfilFiscalDoParceiro(alvo as object).regimeParaAConta;
        // d163: a linha foi lida antes de contratar — a fatura única decide-se pelo contrato, que é agora.
        const { agoraDoModelo } = await import("./relogio-do-modelo");
        const taxasDela = taxasDaNegociacao(linha, agoraDoModelo());
        const t = taxaAPassarAClyon(
          c.valorAcordado,
          taxasDela,
          regime,
          // d39: a reserva do valor único (a linha vem com n.*).
          (await import("./reserva")).reservaDaLinha(linha as { reservaCent?: unknown }),
          // d188: a marca da CLYON que assume o IVA da taxa (a linha vem com n.*).
          (await import("./iva-da-taxa-assumido")).ivaDaTaxaAssumidoDaLinha(linha as { ivaDaTaxaAssumidoPelaClyonEm?: unknown }),
        );
        // d4: o regime vai no email — «com IVA» só a quem tem regime normal.
        return t
          ? { recebidoDoCliente: t.recebidoDoCliente, aPassarAClyon: t.total, regime, ...(taxasDela.faturaUnica ? { faturaUnica: true } : {}) }
          : null;
      })(),
      dividaEmDinheiro:
        c.valorAcordado != null &&
        !(await (await import("./novo-modelo-no-servidor")).segueONovoModelo({ id: negociacaoId })) &&
        temDividaDoProfissional(linha.formaDePagamento, modeloDaNegociacao(linha.createdAt))
          ? dividaDoProfissional(c.valorAcordado, taxasDaNegociacao(linha))
          : null,
      quando: c.quando ?? null,
      baseUrl: c.baseUrl,
    });

    // E no telemóvel: ele tem de combinar o dia com o cliente, e cada hora
    // que passa sem saber é uma hora a menos para o fazer.
    // d182: no modelo de 15-11, o valor final — «o cliente paga-lhe X; fica para si Y», como os ecrãs.
    const valorFinal = await (await import("./valor-final-do-parceiro-no-servidor")).valorFinalDoParceiroNoServidor(
      negociacaoId,
      c.valorAcordado,
      // d163: contratado agora — a fatura única decide-se pelo relógio do modelo, como no email acima.
      taxasDaNegociacao(linha, (await import("./relogio-do-modelo")).agoraDoModelo()),
      true,
    );
    await avisarProfissionalContratadoPorPush({
      email: String(alvo.email),
      servico: tService(doPedido?.serviceType) || "Trabalho",
      valorQueRecebe:
        valorFinal?.ficaParaSi ??
        (c.valorAcordado != null
          ? quantoOProfissionalRecebe(c.valorAcordado, taxasDaNegociacao(linha))
          : 0),
      clientePaga: valorFinal?.clientePaga ?? null,
      pedidoId,
      negociacaoId,
    });
  } catch (err) {
    console.error("[agir-como-cliente] aviso de contratação não saiu:", err);
  }
}
