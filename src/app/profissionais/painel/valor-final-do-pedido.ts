import { valorFinalDoTrabalho, type ValorFinalParaOParceiro } from "@/lib/valor-final-para-o-parceiro";
import type { Pedido } from "./tipos";

/*
 * d182 (CEO e dono, 01-12-2026): a conta do valor final para os ecrãs do painel —
 * sem JSX, para os testes a lerem (e compararem com a app e o backoffice).
 */

/** A conta de um valor deste pedido — ou `null` fora do modelo de 15-11 (o servidor decide). */
export function valorFinalDoPedido(
  p: Pick<Pedido, "noNovoModelo" | "regimeParaAConta" | "taxas" | "reservaCent" | "ivaDaTaxaAssumido">,
  valor: number | null | undefined,
  doAcordado = false,
): ValorFinalParaOParceiro | null {
  if (!p.taxas) return null;
  return valorFinalDoTrabalho(
    {
      noNovoModelo: p.noNovoModelo,
      regimeParaAConta: p.regimeParaAConta,
      taxas: p.taxas,
      reservaCent: p.reservaCent,
      // d188: a CLYON assumiu o IVA da taxa — o que passa à CLYON é só a taxa.
      ivaDaTaxaAssumido: p.ivaDaTaxaAssumido,
    },
    valor,
    doAcordado,
  );
}

/**
 * O valor final do cartão — sobre o mesmo valor que o número grande do cartão
 * escolhe (`valorNoCartao` nos novos; o acordado; o que o cliente propõe), mas
 * antes da taxa: é sobre ele que o cliente paga.
 */
export function valorFinalDoCartaoDoPainel(p: Pedido, separador: string): ValorFinalParaOParceiro | null {
  if (p.noNovoModelo !== true) return null;
  if (p.estado === "acordada") return p.recebeSeFechado != null ? valorFinalDoPedido(p, p.valorAcordado, true) : null;
  if (separador === "novos") {
    if (p.mudancaEscolhida) return valorFinalDoPedido(p, p.mudancaEscolhida.hora);
    if (p.valorDaClyon != null) return valorFinalDoPedido(p, p.valorDoTrabalhoDaClyon);
    if (p.sugestao) return valorFinalDoPedido(p, p.sugestao.precoSugerido);
    return null;
  }
  return p.recebeSeAceitar != null ? valorFinalDoPedido(p, p.querPagar) : null;
}
