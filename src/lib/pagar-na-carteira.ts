import { registarSemFalhar } from "./db";
import {
  DIAS_DE_PRAZO_DA_REFERENCIA,
  MINUTOS_DO_MBWAY,
  NOME_DO_METODO,
  configuracaoDoEupago,
  identificadorDoAgrupado,
  podeCobrarPeloBackoffice,
  porqueNaoPodeCobrar,
  type MetodoDePagamento,
} from "./eupago";
import { pedirPagamento } from "./pedir-ao-eupago";
import { lerADividaDoTrabalho } from "./cobrar-divida-do-profissional";
import {
  abrirAgrupado,
  agrupadoPorId,
  agrupadoVivoDoProfissional,
  marcarAgrupadoFalhado,
  marcarAgrupadoPedido,
  type PagamentoAgrupado,
} from "./pagamento-agrupado-na-base";
import { escolherOsTrabalhos, mesmosTrabalhos, rotuloDoAgrupado, totalDosItens } from "./pagamento-agrupado";

/**
 * PAGAR NA CARTEIRA — d167 (CEO e dono, 30-11-2026).
 *
 * As duas pontas do pagamento único:
 *
 *   · `gerarPagamentoNaCarteira` — o parceiro carrega em «Pagar» (o total, ou
 *     só os trabalhos que marcou): lê cada dívida pela conta de sempre
 *     (`lerADividaDoTrabalho`), soma, e pede ao euPago UMA referência
 *     Multibanco (entidade 21921, na hora) ou UM pedido MB WAY por esse total.
 *     A referência viva anterior do parceiro fica substituída.
 *   · `aplicarPagamentoNaCarteira` (em `aplicar-pagamento-na-carteira.ts`,
 *     à parte: a rota do parceiro não leva o fecho do pedido) — o euPago confirmou (webhook ou
 *     conferência): cada trabalho em aberto fica pago na sua linha de
 *     `pagamentos`, como se tivesse sido pago sozinho (`darPorPago`), e o que
 *     sobrar fica escrito — nunca se perde.
 *
 * Prazos, lembretes e bloqueio por dívida não mudam: leem as mesmas linhas.
 * Nunca lança para fora: devolve o que aconteceu.
 */

export type ResultadoDoPagamentoNaCarteira =
  | {
      ok: true;
      agrupado: PagamentoAgrupado;
      itens: Array<{ negociacaoId: number; pedidoId: number; valor: number }>;
      /** Já havia uma Multibanco viva para os mesmos trabalhos e o mesmo total. */
      reaproveitado: boolean;
    }
  | { ok: false; porque: string };

/** Um trabalho que se pode pagar já, pelo valor de hoje. */
type Pagavel = { negociacaoId: number; pedidoId: number; valor: number; parte: "trabalho" | "diferenca" | "divida" };

/** O que o parceiro pode pagar hoje, trabalho a trabalho, das negociações dadas (que têm de ser dele). */
export async function pagaveisDoProfissional(
  providerId: number,
  negociacoes: ReadonlyArray<number>,
): Promise<Pagavel[]> {
  const saida: Pagavel[] = [];
  for (const negociacaoId of [...new Set(negociacoes)]) {
    const l = await lerADividaDoTrabalho(negociacaoId);
    if (!l.ok) continue;
    // A sessão diz quem é; o id do corpo nunca é a autorização.
    if (Number(l.t.providerId) !== providerId) continue;
    if (l.aCobrar.jaPaga || !(l.divida.total > 0)) continue;
    // Só depois de feito, como sempre (`gerarReferenciaDaDivida`).
    if (!l.t.libertado) continue;
    saida.push({ negociacaoId, pedidoId: Number(l.t.pedidoId), valor: l.divida.total, parte: l.aCobrar.parte });
  }
  return saida;
}

export async function gerarPagamentoNaCarteira(
  providerId: number,
  opcoes: {
    metodo: MetodoDePagamento;
    /** Só MB WAY. Sem ele, o telemóvel do perfil. */
    telemovel?: string | null;
    telemovelDoPerfil?: string | null;
    /** As dívidas que a carteira mostra (todas as que pode pagar). */
    porPagar: ReadonlyArray<number>;
    /** «Pagar só alguns trabalhos»: as marcadas. `null` = o total. */
    marcadas: ReadonlyArray<number> | null;
    autor: { tipo: "profissional" | "clyon" | "sistema"; nome: string };
  },
): Promise<ResultadoDoPagamentoNaCarteira> {
  try {
    const pagaveis = await pagaveisDoProfissional(providerId, opcoes.porPagar);
    const escolha = escolherOsTrabalhos(pagaveis, opcoes.marcadas);
    if (!escolha.ok) return escolha;
    const itens = escolha.escolhidas;
    const total = totalDosItens(itens);
    const metodo = opcoes.metodo;

    const recusa = porqueNaoPodeCobrar(metodo, total);
    if (recusa) return { ok: false, porque: recusa };
    const conf = configuracaoDoEupago(process.env);
    if (!conf.ok) return { ok: false, porque: conf.falta };
    const porta = podeCobrarPeloBackoffice(conf.config);
    if (!porta.pode) return { ok: false, porque: porta.porque };

    /*
     * A MESMA MULTIBANCO CHEGA — carregar duas vezes em «Pagar» para os mesmos
     * trabalhos e o mesmo total devolve a que já está viva.
     */
    if (metodo === "multibanco") {
      const vivo = await agrupadoVivoDoProfissional(providerId);
      if (
        vivo &&
        vivo.metodo === "multibanco" &&
        Math.abs(vivo.valor - total) < 0.005 &&
        mesmosTrabalhos(vivo.negociacoes, itens.map((i) => i.negociacaoId))
      ) {
        return { ok: true, agrupado: vivo, itens: itens.map(({ parte: _p, ...i }) => i), reaproveitado: true };
      }
    }

    const telemovel = metodo === "mbway" ? (opcoes.telemovel ?? "").trim() || (opcoes.telemovelDoPerfil ?? "").trim() || null : null;
    const agora = Date.now();
    const expiraEm =
      metodo === "mbway"
        ? new Date(agora + MINUTOS_DO_MBWAY * 60_000)
        : new Date(agora + DIAS_DE_PRAZO_DA_REFERENCIA * 86_400_000);

    const id = await abrirAgrupado({
      providerId,
      metodo,
      ambiente: conf.config.ambiente,
      valor: total,
      telemovel,
      expiraEm,
      itens,
    });

    const r = await pedirPagamento(conf.config, metodo, {
      pagamentoId: id,
      identificador: identificadorDoAgrupado(id),
      valor: total,
      telemovel,
      prazo: metodo === "multibanco" ? expiraEm : null,
    });

    const rotulo = rotuloDoAgrupado(total, itens.length);
    const pedidos = itens.map((i) => `#${i.pedidoId}`).join(", ");
    if (!r.ok) {
      await marcarAgrupadoFalhado(id, r.recusa.paraNos);
      await registarSemFalhar({
        acontecimento: "pagamento_falhado",
        pedidoId: itens[0]?.pedidoId ?? null,
        providerId,
        autorTipo: opcoes.autor.tipo,
        autorNome: opcoes.autor.nome,
        resumo: `Pagamento na carteira (${rotulo}) — ${NOME_DO_METODO[metodo]} recusado: ${r.recusa.paraNos}`,
        detalhe: { agrupadoId: id, metodo, valor: total, pedidos: itens.map((i) => i.pedidoId), codigo: r.recusa.codigo },
      });
      return { ok: false, porque: r.recusa.paraOCliente };
    }

    await marcarAgrupadoPedido(id, { referencia: r.referencia, entidade: r.entidade, transacaoId: r.trid });
    await registarSemFalhar({
      acontecimento: "pagamento_pedido",
      pedidoId: itens[0]?.pedidoId ?? null,
      providerId,
      autorTipo: opcoes.autor.tipo,
      autorNome: opcoes.autor.nome,
      resumo:
        `Pagamento na carteira por ${NOME_DO_METODO[metodo]}: ${rotulo} (pedidos ${pedidos}), ` +
        `a pagar pelo parceiro à CLYON. Ainda não está pago.`,
      detalhe: { agrupadoId: id, metodo, valor: total, ambiente: conf.config.ambiente, itens: itens.map(({ parte: _p, ...i }) => i) },
    });

    const agrupado = await agrupadoPorId(id);
    if (!agrupado) return { ok: false, porque: "O pagamento foi gerado mas não se leu de volta." };
    return { ok: true, agrupado, itens: itens.map(({ parte: _p, ...i }) => i), reaproveitado: false };
  } catch (e) {
    console.error("[pagar-na-carteira]", e);
    return { ok: false, porque: e instanceof Error ? e.message : String(e) };
  }
}
