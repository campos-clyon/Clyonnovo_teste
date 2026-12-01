import { marcasDasNegociacoes } from "./marcas-da-divida-na-base";
import { oQueFaltaDaDivida } from "./cobrancas-ao-profissional";
import { registarSemFalhar } from "./db";
import { trabalhoVistoPeloBackoffice } from "./acesso-ao-pagamento";
import {
  DIAS_DE_PRAZO_DA_REFERENCIA,
  MINUTOS_DO_MBWAY,
  NOME_DO_METODO,
  configuracaoDoEupago,
  podeCobrarPeloBackoffice,
  porqueNaoPodeCobrar,
  type MetodoDePagamento,
} from "./eupago";
import { pedirPagamento } from "./pedir-ao-eupago";
import {
  abrirPagamento,
  fecharSemPagar,
  marcarFalhado,
  marcarPedido,
  pagamentosDaNegociacao,
  substituirAsAnteriores,
  type Pagamento,
} from "./pagamentos-na-base";
import { dividaDoProfissional, temDividaDoProfissional, type DividaDoProfissional } from "./divida-do-profissional";
import { dividaACobrar, pagoAoProfissionalRegistado } from "./pago-em-mao";
import { lerParte } from "./parte-do-pagamento";
import { taxaAPassarAClyon } from "./taxa-a-passar-a-clyon";
import { dividasDoProfissional } from "./cobrancas-na-base";
import { motivoDaAnulacao } from "./anular-a-referencia";

/**
 * A REFERÊNCIA COM QUE O PROFISSIONAL PAGA À CLYON O IVA E A COMISSÃO DE UM
 * TRABALHO PAGO EM DINHEIRO — 01-10-2026.
 *
 * "O profissional fica a DEVER à CLYON o IVA + a comissão e paga essa dívida
 *  por REFERÊNCIA MB WAY/Multibanco, gerada quando o trabalho em dinheiro é
 *  confirmado (pelo cliente ou pelo prazo dos 7 dias)." — decisão do dono.
 *
 * ⚠️ d167 (CEO e dono, 30-11-2026): JÁ NÃO HÁ REFERÊNCIA AUTOMÁTICA POR
 * TRABALHO. A confirmação e o parceiro na carteira passaram para o pagamento
 * na carteira (`pagar-na-carteira.ts`: uma referência pelo total, gerada
 * quando ele carrega em «Pagar»). Esta função fica para o backoffice («Gerar
 * referência» de um trabalho, e o «Refazer sem a reserva»), e `lerADividaDoTrabalho`
 * é a conta de cada dívida para os dois caminhos. O que estava escrito antes:
 *
 * Três portas, e a mesma função:
 *
 *   · AUTOMÁTICA, na confirmação — `avisarProfissionalTrabalhoConfirmado`, por
 *     onde passam os quatro caminhos que confirmam (o cliente pelo link, pela
 *     conta, a CLYON no backoffice, e o prazo). Gera uma Multibanco, que vale
 *     dias e não precisa de ninguém ao telemóvel naquele minuto;
 *   · O PROFISSIONAL, na carteira — Multibanco nova se a de antes expirou, ou
 *     MB WAY para o telemóvel dele;
 *   · O BACKOFFICE — o cartão «Gerar referência» do trabalho, que já sabe que
 *     quem paga é o profissional (`quantoSePedeNesteTrabalho`).
 *
 * REUTILIZA A CASA TODA: a linha em `pagamentos` é igual à de um cliente (o
 * webhook dá-a por paga sem saber quem pagou, e `negociacaoPaga` fecha a
 * dívida pelo mesmo índice único), a porta é a do backoffice
 * (`podeCobrarPeloBackoffice` — basta haver chave), e a ida ao euPago é a de
 * sempre. NÃO É `A_PLATAFORMA_COBRA`: esse interruptor fecha a porta ao
 * CLIENTE que paga sozinho pelo link («fica só o backoffice», 21-09-2026); a
 * dívida do profissional nasce de uma decisão do dono de 01-10-2026 que manda
 * gerá-la sozinha na confirmação.
 *
 * Nunca lança: quem chama está a meio de outra coisa (uma confirmação, um
 * email). Devolve o que aconteceu, para o email e o ecrã o poderem dizer.
 *
 * O QUE ACONTECE SE O PROFISSIONAL NÃO PAGAR — «Abater no saldo + bloquear»,
 * decisão do dono de 01-10-2026:
 *
 *   · o que deve fica reservado no disponível dele (só levanta o resto —
 *     `levantavelDe` em `carteira.ts`), e quando a CLYON marca um levantamento
 *     como pago as dívidas que cabem no saldo que ficou são dadas por pagas
 *     com ele, por escrito (`abater-dividas-no-saldo.ts`);
 *   · passados `DIAS_PARA_PAGAR_A_DIVIDA` dias sem pagar, deixa de poder
 *     propor e aceitar trabalhos em dinheiro, e a distribuição deixa de lhos
 *     mandar (`bloqueio-por-divida.ts`).
 *
 * Não há lembretes nem suspensão da conta; os pela plataforma continuam.
 */

export type ResultadoDaDivida =
  | {
      ok: true;
      pagamento: Pagamento;
      divida: DividaDoProfissional;
      /** Já havia uma Multibanco viva para esta dívida, e é essa que vale. */
      reaproveitada: boolean;
    }
  | { ok: false; porque: string; divida?: DividaDoProfissional; jaPaga?: boolean };

/** Um cêntimo de folga: o valor viaja em vírgula flutuante. */
const CENTIMO = 0.005;
/** Menos do que isto por correr, a referência nova leva o prazo de sempre (e não o da antiga). */
const HORAS_MINIMAS_PARA_HERDAR_O_PRAZO = 12;

/**
 * AS REFERÊNCIAS QUE O VALOR DEIXOU PARA TRÁS — d160 (CEO e dono, 29-11-2026).
 * Um trabalho corrigido depois de confirmado ficava com a Multibanco gerada na
 * confirmação no valor antigo, e era essa que se mostrava. As pendentes desta
 * dívida, vivas, de um valor que já não é o que falta. Puro.
 */
export function referenciasDeOutroValor<
  L extends { estado: string; metodo: string; valor: number; referencia: string | null; expiraEm: Date | string | null },
>(desta: ReadonlyArray<L>, total: number, agora: number): L[] {
  return desta.filter(
    (l) =>
      l.estado === "pendente" &&
      (l.metodo === "multibanco" || l.metodo === "mbway") &&
      l.referencia != null &&
      Math.abs(l.valor - total) > CENTIMO &&
      (!l.expiraEm || new Date(l.expiraEm).getTime() > agora),
  );
}

/**
 * O PRAZO DA REFERÊNCIA NOVA QUANDO SUBSTITUI OUTRA — d160: o mesmo da antiga
 * (uma correcção do valor não dá nem tira dias ao parceiro). Com menos de
 * `HORAS_MINIMAS_PARA_HERDAR_O_PRAZO` horas por correr, o de sempre — uma
 * referência que morre hoje não serve a ninguém. Puro.
 */
export function prazoHerdado(
  antigas: ReadonlyArray<{ metodo: string; expiraEm: Date | string | null }>,
  agora: number,
): Date | null {
  let melhor: Date | null = null;
  for (const l of antigas) {
    if (l.metodo !== "multibanco" || !l.expiraEm) continue;
    const d = new Date(l.expiraEm);
    if (Number.isNaN(d.getTime())) continue;
    if (d.getTime() - agora < HORAS_MINIMAS_PARA_HERDAR_O_PRAZO * 3_600_000) continue;
    if (!melhor || d.getTime() > melhor.getTime()) melhor = d;
  }
  return melhor;
}

/**
 * A DÍVIDA DE UM TRABALHO, PELA CONTA DE SEMPRE — d167 (CEO e dono, 30-11-2026).
 * O que `gerarReferenciaDaDivida` fazia antes de pedir a referência, agora à
 * parte: o pagamento na carteira (vários trabalhos numa só referência,
 * `pagar-na-carteira.ts`) lê cada dívida por aqui, para o valor de cada uma
 * ser exactamente o de hoje. Não fala com o euPago nem escreve nada.
 */
export async function lerADividaDoTrabalho(negociacaoId: number): Promise<
  | {
      ok: true;
      t: Extract<Awaited<ReturnType<typeof trabalhoVistoPeloBackoffice>>, { ok: true }>["trabalho"];
      jaHa: Pagamento[];
      acerto: Awaited<ReturnType<typeof dividasDoProfissional>>[number] | null;
      aCobrar: NonNullable<ReturnType<typeof dividaACobrar>>;
      divida: DividaDoProfissional;
      desta: Pagamento[];
      deOutroValor: Pagamento[];
    }
  | { ok: false; porque: string }
> {
  const acesso = await trabalhoVistoPeloBackoffice(negociacaoId);
  if (!acesso.ok) return { ok: false, porque: acesso.erro };
  const t = acesso.trabalho;

  /*
   * EM DINHEIRO, OU PAGO EM MÃO NUM TRABALHO DA PLATAFORMA — 04-11-2026
   * (d9). O segundo caso lê-se das linhas de `pagamentos` (o registo
   * «pago ao profissional»), e as referências dele vivem à parte (`parte =
   * 'divida'`): a negociação já está paga pelo registo. Ver `dividaACobrar`.
   */
  const jaHa = await pagamentosDaNegociacao(negociacaoId);
  /*
   * O ACERTO DA FOLHA FINAL — d38 v2. Num trabalho já pago, a folha final que
   * lhe deu menos do que se lhe transferiu deixa-o a dever a diferença. O
   * valor é o da carteira dele (`dividasDe`), nunca outra conta.
   */
  const outraDivida =
    t.novoModelo ||
    temDividaDoProfissional(t.formaDePagamento, t.modelo) ||
    jaHa.some((l) => l.estado === "pago" && pagoAoProfissionalRegistado(t.formaDePagamento, l.metodo));
  // Só quando não há outra: é a única dívida que um trabalho pago pela plataforma pode ter.
  const acerto = outraDivida
    ? null
    : ((await dividasDoProfissional(t.providerId)).find(
        (d) => d.negociacaoId === negociacaoId && d.acertoDaFolhaFinal === true,
      ) ?? null);
  const aCobrar = dividaACobrar(
    {
      negociacaoId,
      formaDePagamento: t.formaDePagamento,
      /*
       * O MODELO DE 15-11 (d10): em qualquer forma, o parceiro recebeu do
       * cliente e passa à CLYON a taxa da plataforma e o IVA dela — uma
       * referência por trabalho (`taxa-a-passar-a-clyon.ts`).
       */
      dividaEmDinheiro: t.novoModelo
        ? taxaAPassarAClyon(t.acordado, t.taxas, "normal", t.reservaCent ?? 0, t.ivaDaTaxaAssumido === true)
        : temDividaDoProfissional(t.formaDePagamento, t.modelo)
          ? dividaDoProfissional(t.acordado, t.taxas)
          : null,
      acordado: t.acordado,
      taxas: t.taxas,
      acertoContra: acerto?.totalDaDivida ?? null,
    },
    jaHa,
  );
  if (!aCobrar) {
    return { ok: false, porque: "Este trabalho não tem nada a pagar pelo profissional." };
  }
  /*
   * SÓ O QUE FALTA — 11-11-2026 (dono). O IVA e a taxa pagam-se cada um por
   * si (`cobrancas-ao-profissional.ts`): com uma parte já marcada, a
   * referência é da outra.
   */
  const marcas = (await marcasDasNegociacoes([negociacaoId])).get(negociacaoId) ?? [];
  const divida = oQueFaltaDaDivida(aCobrar.divida, marcas);
  // As referências DESTA dívida — num pago em mão, só as da parte «divida».
  const desta = jaHa.filter((l) => lerParte(l.parte) === aCobrar.parte);
  // As pendentes vivas de um valor que já não é o que falta (d160).
  const deOutroValor = referenciasDeOutroValor(desta, divida.total, Date.now());
  return { ok: true, t, jaHa, acerto, aCobrar, divida, desta, deOutroValor };
}

export async function gerarReferenciaDaDivida(
  negociacaoId: number,
  opcoes: {
    metodo?: MetodoDePagamento;
    /** Só MB WAY. Sem ele, o telemóvel do profissional. */
    telemovel?: string | null;
    /** Quem pediu, para o registo permanente. */
    autor: { tipo: "sistema" | "profissional" | "clyon"; nome: string };
    /**
     * SÓ PARA SUBSTITUIR — d160 (29-11-2026). Depois de o valor (ou a taxa) de
     * um trabalho confirmado mudar: só se gera se houver uma referência
     * pendente desta dívida de outro valor, e a nova (Multibanco, com o prazo
     * da antiga) substitui-a. Sem nada para substituir, não se gera nada — o
     * parceiro pede-a na carteira, como sempre. Ver `acompanharOValorNaReferencia`.
     */
    soParaSubstituir?: boolean;
  },
): Promise<ResultadoDaDivida> {
  try {
    const lida = await lerADividaDoTrabalho(negociacaoId);
    if (!lida.ok) return { ok: false, porque: lida.porque };
    const { t, acerto, aCobrar, divida, desta, deOutroValor } = lida;
    if (!aCobrar.jaPaga && !(divida.total > 0)) {
      /*
       * JÁ NÃO HÁ NADA A PAGAR, E HAVIA UMA REFERÊNCIA — d160. Deixa de valer
       * na plataforma com o motivo da anulação: se for paga na mesma, o aviso
       * entra fora de vigor e fica à vista, para devolver.
       */
      if (opcoes.soParaSubstituir) {
        for (const l of deOutroValor) {
          await fecharSemPagar(l.id, "cancelado", {
            motivo: motivoDaAnulacao(opcoes.autor.nome, "o valor do trabalho mudou e já não há nada a pagar"),
          });
        }
      }
      return { ok: false, porque: "Já está paga.", divida, jaPaga: true };
    }
    if (opcoes.soParaSubstituir && (aCobrar.jaPaga || deOutroValor.length === 0)) {
      return { ok: false, porque: "Não há referência de outro valor para substituir.", divida, jaPaga: aCobrar.jaPaga };
    }
    /*
     * SÓ DEPOIS DE FEITO. Antes da confirmação o cliente ainda não pagou nada
     * ao profissional — pedir-lhe o IVA de um dinheiro que não recebeu era
     * cobrar adiantado.
     */
    if (!t.libertado) {
      return { ok: false, porque: "O trabalho ainda não foi confirmado.", divida };
    }

    const metodo: MetodoDePagamento = opcoes.soParaSubstituir ? "multibanco" : (opcoes.metodo ?? "multibanco");
    const recusa = porqueNaoPodeCobrar(metodo, divida.total);
    if (recusa) return { ok: false, porque: recusa, divida };

    const conf = configuracaoDoEupago(process.env);
    if (!conf.ok) return { ok: false, porque: conf.falta, divida };
    const porta = podeCobrarPeloBackoffice(conf.config);
    if (!porta.pode) return { ok: false, porque: porta.porque, divida };

    if (aCobrar.jaPaga) {
      return { ok: false, porque: "Já está paga.", divida, jaPaga: true };
    }

    /*
     * UMA MULTIBANCO VIVA CHEGA — a mesma regra do backoffice: a que ele já
     * tem continua válida no homebanking, e uma segunda é como se paga duas
     * vezes. O MB WAY é o contrário: pede-se outro e fecha-se o anterior.
     */
    if (metodo === "multibanco") {
      const viva = desta.find(
        (l) =>
          l.estado === "pendente" &&
          l.metodo === "multibanco" &&
          l.valor === divida.total &&
          l.referencia != null &&
          (!l.expiraEm || new Date(l.expiraEm).getTime() > Date.now()),
      );
      if (viva) {
        // Havia também uma de outro valor ao lado: passa a substituída (d160) — nunca duas pendentes.
        if (deOutroValor.length > 0) await substituirAsAnteriores(viva.id);
        return { ok: true, pagamento: viva, divida, reaproveitada: true };
      }
    } else {
      for (const l of desta) {
        if (l.estado === "pendente" && l.metodo === "mbway") {
          await fecharSemPagar(l.id, "cancelado", { motivo: "Pedido outro MB WAY para a dívida." });
        }
      }
    }

    const telemovel =
      metodo === "mbway" ? (opcoes.telemovel ?? "").trim() || t.telefoneDoProfissional : null;
    const agora = Date.now();
    /*
     * UMA MULTIBANCO QUE SUBSTITUI OUTRA DE OUTRO VALOR LEVA O PRAZO DELA —
     * d160. A antiga passa a `substituido` quando o euPago aceitar esta
     * (`marcarPedido` → `substituirAsAnteriores`): nunca duas pendentes.
     */
    const herdado = metodo === "multibanco" ? prazoHerdado(deOutroValor, agora) : null;
    const expiraEm =
      metodo === "mbway"
        ? new Date(agora + MINUTOS_DO_MBWAY * 60_000)
        : (herdado ?? new Date(agora + DIAS_DE_PRAZO_DA_REFERENCIA * 86_400_000));

    const pagamentoId = await abrirPagamento({
      negociacaoId,
      pedidoId: t.pedidoId,
      providerId: t.providerId,
      metodo,
      ambiente: conf.config.ambiente,
      valor: divida.total,
      // A factura da venda é ao cliente e é do preço inteiro; esta linha não
      // é uma venda. Fica sem factura.
      comFactura: false,
      telemovel,
      expiraEm,
      // Num pago em mão, à parte: paga, não toca na negociação (04-11-2026, d9).
      parte: aCobrar.parte,
    });

    const r = await pedirPagamento(conf.config, metodo, {
      pagamentoId,
      valor: divida.total,
      telemovel,
      prazo: metodo === "multibanco" ? expiraEm : null,
    });

    if (!r.ok) {
      await marcarFalhado(pagamentoId, r.recusa.paraNos);
      await registarSemFalhar({
        acontecimento: "pagamento_falhado",
        pedidoId: t.pedidoId,
        negociacaoId,
        providerId: t.providerId,
        autorTipo: opcoes.autor.tipo,
        autorNome: opcoes.autor.nome,
        resumo: `Dívida do profissional — ${NOME_DO_METODO[metodo]} recusado: ${r.recusa.paraNos}`,
        detalhe: { pagamentoId, metodo, valor: divida.total, codigo: r.recusa.codigo },
      });
      return { ok: false, porque: r.recusa.paraOCliente, divida };
    }

    await marcarPedido(pagamentoId, {
      referencia: r.referencia,
      entidade: r.entidade,
      transacaoId: r.trid,
    });

    await registarSemFalhar({
      acontecimento: "pagamento_pedido",
      pedidoId: t.pedidoId,
      negociacaoId,
      providerId: t.providerId,
      autorTipo: opcoes.autor.tipo,
      autorNome: opcoes.autor.nome,
      resumo:
        `${NOME_DO_METODO[metodo]}: gerados ${divida.total.toFixed(2).replace(".", ",")} € de ${divida.iva > 0 ? "IVA e " : ""}` +
        `taxa da plataforma, a pagar pelo profissional (` +
        (t.novoModelo
          ? divida.iva > 0
            ? "o cliente pagou-lhe o trabalho; é a taxa da plataforma e o IVA dela"
            : "o cliente pagou-lhe o trabalho; é só a taxa da plataforma, sem IVA (fatura única)"
          : aCobrar.caso === "acerto"
            ? `${acerto?.rotulo ?? "acerto da folha final"}: a folha final deu-lhe menos do que se lhe transferiu`
            : aCobrar.caso === "em_mao"
            ? "o cliente pagou-lhe em mão"
            : "trabalho pago em dinheiro") +
        ")" +
        (deOutroValor.length > 0
          ? `; substitui ${deOutroValor
              .map((l) => `a ${l.referencia ?? l.metodo} de ${l.valor.toFixed(2).replace(".", ",")} €`)
              .join(" e ")}, que deixa de valer`
          : "") +
        ". Ainda não está pago.",
      detalhe: {
        pagamentoId,
        metodo,
        valor: divida.total,
        iva: divida.iva,
        comissao: divida.comissao,
        ambiente: conf.config.ambiente,
        substitui: deOutroValor.map((l) => l.id),
      },
    });

    const linha = (await pagamentosDaNegociacao(negociacaoId)).find((l) => l.id === pagamentoId);
    if (!linha) return { ok: false, porque: "A referência foi gerada mas não se leu de volta.", divida };
    return { ok: true, pagamento: linha, divida, reaproveitada: false };
  } catch (e) {
    console.error("[cobrar-divida-do-profissional]", e);
    return { ok: false, porque: e instanceof Error ? e.message : String(e) };
  }
}

/** O motivo gravado na referência que o valor novo deixou para trás (d167). */
export const MOTIVO_DO_VALOR_MUDADO = "o valor do trabalho mudou; o parceiro paga o valor novo na carteira";

/**
 * A REFERÊNCIA DA DÍVIDA ACOMPANHA O VALOR CORRIGIDO — d160 (CEO e dono,
 * 29-11-2026), e desde a d167 (30-11-2026) SEM GERAR OUTRA. Chama-se depois de
 * gravar um valor (ou uma taxa) novo num trabalho fechado — «Corrigir o
 * valor», a folha final, «Corrigir o pagamento». Se o parceiro tinha uma
 * referência por pagar de outro valor, ela deixa de valer na plataforma
 * (cancelada com o motivo da anulação); e o pagamento na carteira que cobria
 * este trabalho por outro valor passa a substituído. O parceiro vê na carteira
 * o total novo e gera a referência lá, em «Pagar».
 *
 * O euPAGO NÃO FICA A SABER: a integração não tem forma documentada de anular
 * uma referência (`anular-a-referencia.ts`). Se a antiga for paga na mesma, o
 * aviso entra fora de vigor (`pagamentoForaDeVigor`), não fecha a dívida e
 * fica à vista nos Pagamentos, para devolver. Um pagamento na carteira
 * substituído aplica-se ao que ainda estiver em aberto (`repartirOPagamento`).
 *
 * JÁ PAGA, NÃO SE MEXE. Nunca lança. Devolve a dívida de agora (para o aviso
 * dizer quanto deve), ou `null` quando não havia nada a deixar para trás.
 */
export async function acompanharOValorNaReferencia(
  negociacaoId: number,
  autor: { tipo: "sistema" | "profissional" | "clyon"; nome: string },
): Promise<{ divida: DividaDoProfissional; anuladas: Pagamento[]; agrupados: number } | null> {
  try {
    const l = await lerADividaDoTrabalho(negociacaoId);
    if (!l.ok || l.aCobrar.jaPaga) return null;
    const anuladas: Pagamento[] = [];
    for (const p of l.deOutroValor) {
      const r = await fecharSemPagar(p.id, "cancelado", { motivo: motivoDaAnulacao(autor.nome, MOTIVO_DO_VALOR_MUDADO) });
      if (r.feito) anuladas.push(p);
    }
    const { substituirOsAgrupadosDoTrabalho } = await import("./pagamento-agrupado-na-base");
    const agrupados = await substituirOsAgrupadosDoTrabalho(
      negociacaoId,
      l.divida.total,
      `O valor do #${l.t.pedidoId} mudou para ${l.divida.total.toFixed(2).replace(".", ",")} €: o parceiro paga o novo na carteira.`,
    );
    if (anuladas.length === 0 && agrupados === 0) return null;
    await registarSemFalhar({
      acontecimento: "referencia_anulada",
      pedidoId: l.t.pedidoId,
      negociacaoId,
      providerId: l.t.providerId,
      autorTipo: autor.tipo,
      autorNome: autor.nome,
      resumo:
        `O valor do trabalho mudou: ${anuladas.length > 0 ? anuladas.map((p) => `a referência ${p.referencia ?? p.metodo} de ${p.valor.toFixed(2).replace(".", ",")} €`).join(" e ") + " deixou de valer" : ""}` +
        `${anuladas.length > 0 && agrupados > 0 ? "; " : ""}${agrupados > 0 ? `${agrupados} pagamento(s) na carteira substituído(s)` : ""}. ` +
        `O parceiro paga ${l.divida.total.toFixed(2).replace(".", ",")} € na carteira.`,
      detalhe: { anuladas: anuladas.map((p) => p.id), agrupados, valor: l.divida.total },
    });
    return { divida: l.divida, anuladas, agrupados };
  } catch (e) {
    console.error("[cobrar-divida-do-profissional] acompanhar o valor:", e);
    return null;
  }
}

/** O que o aviso ao parceiro leva depois da correcção — só o valor novo (d167: sem números de referência). Puro. */
export function aPagarParaOAviso(r: { divida: Pick<DividaDoProfissional, "total"> }): { valor: number } {
  return { valor: r.divida.total };
}

