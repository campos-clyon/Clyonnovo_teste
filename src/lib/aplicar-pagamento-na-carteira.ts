import { registarSemFalhar } from "./db";
import { NOME_DO_METODO } from "./eupago";
import { abrirPagamento, darPorPago, fecharSemPagar } from "./pagamentos-na-base";
import { lerADividaDoTrabalho } from "./cobrar-divida-do-profissional";
import {
  agrupadoPorId,
  anotarReferenciaNaLinha,
  fecharContasDoAgrupado,
  itensDoAgrupado,
  linhaDoTrabalhoNoAgrupado,
  marcarItem,
  reclamarAgrupadoPago,
} from "./pagamento-agrupado-na-base";
import { repartirOPagamento, rotuloDoAgrupado, tridDoTrabalhoNoAgrupado } from "./pagamento-agrupado";
import { avisarQueOPagamentoEntrou } from "./avisar-pagamento-recebido";
import { fecharSePagoDosDoisLados } from "./fecho-automatico";

/*
 * O PAGAMENTO NA CARTEIRA CONFIRMADO — d167 (CEO e dono, 30-11-2026). À parte
 * de `pagar-na-carteira.ts` (o gerar): só o webhook, a conferência e o
 * backoffice o chamam, e é aqui que entra o fecho do pedido pago dos dois
 * lados — que a rota do parceiro não precisa de levar.
 */

export type ResultadoDeAplicarNaCarteira =
  | { feito: true; aplicados: Array<{ negociacaoId: number; valor: number; pagamentoId: number }>; sobra: number; jaEstava: boolean }
  | { feito: false; porque: string };

/**
 * O euPAGO CONFIRMOU O PAGAMENTO ÚNICO — cada trabalho fica pago em separado.
 *
 * Quem chama já conferiu o valor e a referência (`confereComOAgrupado`, ou
 * `consultaDaPago` na conferência). Aqui: reclama-se o pagamento (uma vez), e
 * cada trabalho ainda por aplicar ganha a sua linha em `pagamentos`, dada por
 * paga pelo caminho de sempre (`darPorPago`, com os seus índices únicos). Um
 * trabalho que já não estava em aberto, ou cujo valor subiu, fica de fora; o
 * dinheiro dele é sobra — crédito do parceiro, registado para a equipa ver.
 *
 * Seguro de repetir: um aviso que rebentou a meio volta e acaba os que faltam.
 */
export async function aplicarPagamentoNaCarteira(
  agrupadoId: number,
  d: { trid: string; valorPago: number | null; comissao: number | null; quando: Date | null },
  autor: { tipo: "sistema" | "clyon"; nome: string },
): Promise<ResultadoDeAplicarNaCarteira> {
  const reclamado = await reclamarAgrupadoPago(agrupadoId, d);
  if (!reclamado.feito) return reclamado;
  const a = await agrupadoPorId(agrupadoId);
  if (!a) return { feito: false, porque: `Não existe o pagamento na carteira #${agrupadoId}.` };

  const itens = await itensDoAgrupado(agrupadoId);
  const porAplicar = itens.filter((i) => i.estado === "por_aplicar");
  // O que já se aplicou numa passagem anterior (a meio) sai do dinheiro que resta.
  const jaAplicado = itens.reduce((s, i) => s + (i.estado === "aplicado" ? Math.round((i.valorAplicado ?? 0) * 100) : 0), 0) / 100;
  const recebido = Math.max(0, (a.valorPago ?? a.valor) - jaAplicado);

  const faltaHoje = new Map<number, number | null>();
  for (const i of porAplicar) {
    const l = await lerADividaDoTrabalho(i.negociacaoId);
    faltaHoje.set(i.negociacaoId, l.ok && !l.aCobrar.jaPaga ? l.divida.total : null);
  }
  const rep = repartirOPagamento(recebido, porAplicar, faltaHoje);

  const aplicados: Array<{ negociacaoId: number; valor: number; pagamentoId: number }> = [];
  let sobra = rep.sobra;
  for (const i of porAplicar) {
    const fora = rep.deFora.find((x) => x.negociacaoId === i.negociacaoId);
    if (fora) {
      await marcarItem(i.id, { estado: "de_fora", nota: fora.porque });
      continue;
    }
    const ap = rep.aplicar.find((x) => x.negociacaoId === i.negociacaoId);
    if (!ap) continue;
    const existente = await linhaDoTrabalhoNoAgrupado(agrupadoId, i.negociacaoId);
    const linhaId =
      existente?.id ??
      (await abrirPagamento({
        negociacaoId: i.negociacaoId,
        pedidoId: i.pedidoId,
        providerId: a.providerId,
        metodo: a.metodo,
        ambiente: a.ambiente,
        valor: ap.valor,
        comFactura: false,
        telemovel: a.telemovel,
        expiraEm: null,
        parte: i.parte,
        agrupadoId,
      }));
    const pago =
      existente?.estado === "pago"
        ? ({ feito: true } as const)
        : await darPorPago(linhaId, i.negociacaoId, {
            trid: tridDoTrabalhoNoAgrupado(agrupadoId, i.negociacaoId),
            valorPago: ap.valor,
            comissao: null,
            quando: d.quando,
          });
    if (!pago.feito) {
      // Já estava paga por outro caminho (o índice único disse-o): o dinheiro fica como sobra.
      await fecharSemPagar(linhaId, "cancelado", { motivo: `Pagamento na carteira #${agrupadoId}: ${pago.porque}` });
      await marcarItem(i.id, { estado: "de_fora", nota: pago.porque });
      sobra = Math.round((sobra + ap.valor) * 100) / 100;
      continue;
    }
    await anotarReferenciaNaLinha(linhaId, { referencia: a.referencia, entidade: a.entidade });
    await marcarItem(i.id, { estado: "aplicado", valorAplicado: ap.valor, pagamentoId: linhaId });
    aplicados.push({ negociacaoId: i.negociacaoId, valor: ap.valor, pagamentoId: linhaId });
    // Os mesmos passos do webhook para um trabalho pago sozinho. Nunca lançam.
    await avisarQueOPagamentoEntrou({ parte: i.parte, pedidoId: i.pedidoId, negociacaoId: i.negociacaoId, providerId: a.providerId });
    await fecharSePagoDosDoisLados({ negociacaoId: i.negociacaoId });
  }

  const totalAplicado = Math.round((jaAplicado + aplicados.reduce((s, x) => s + x.valor, 0)) * 100) / 100;
  const rotulo = rotuloDoAgrupado(a.valorPago ?? a.valor, a.nTrabalhos);
  const nota =
    sobra > 0.005
      ? `Sobraram ${sobra.toFixed(2).replace(".", ",")} € — crédito do parceiro, a ver pela equipa.`
      : null;
  await fecharContasDoAgrupado(agrupadoId, { aplicado: totalAplicado, sobra, nota });

  if (!reclamado.jaEstava || aplicados.length > 0) {
    await registarSemFalhar({
      acontecimento: "pagamento_recebido",
      pedidoId: itens[0]?.pedidoId ?? null,
      providerId: a.providerId,
      autorTipo: autor.tipo,
      autorNome: autor.nome,
      resumo:
        `${NOME_DO_METODO[a.metodo]}: recebido o pagamento na carteira — ${rotulo}. ` +
        `${aplicados.length} trabalho(s) dado(s) por pago(s) em separado.`,
      detalhe: { agrupadoId, valor: a.valorPago, aplicados, deFora: rep.deFora, sobra },
    });
  }
  if (sobra > 0.005) {
    await registarSemFalhar({
      acontecimento: "pagamento_em_duplicado",
      pedidoId: itens[0]?.pedidoId ?? null,
      providerId: a.providerId,
      autorTipo: autor.tipo,
      autorNome: autor.nome,
      resumo:
        `Pagamento na carteira #${agrupadoId}: ${sobra.toFixed(2).replace(".", ",")} € não couberam em nenhum ` +
        `trabalho em aberto — fica como crédito do parceiro, para a equipa ver.`,
      detalhe: { agrupadoId, sobra, deFora: rep.deFora },
    });
  }
  return { feito: true, aplicados, sobra, jaEstava: reclamado.jaEstava };
}
