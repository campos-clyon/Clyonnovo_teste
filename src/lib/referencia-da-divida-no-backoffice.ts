import { mensagemDaReferencia } from "./mensagem-da-referencia";
import { lerParte } from "./parte-do-pagamento";
import type { DividaNaCarteira } from "./carteira";

/**
 * A REFERÊNCIA DA DÍVIDA DO PROFISSIONAL, VISTA DO BACKOFFICE — d89 (CEO e dono,
 * 23-11-2026). Puro: a rota de Pagamentos › A receber dos profissionais e os
 * testes lêem isto.
 *
 * Um Trabalho CLYON que o cliente pagou ao profissional deixa-o a dever a taxa
 * (e o IVA, com fatura). A referência dessa dívida é à parte (`parte = 'divida'`):
 * a negociação já está fechada pelo registo «pago ao profissional». O ecrã só a
 * mostrava nas do modelo de 15-11 — e parecia não haver referência nenhuma.
 */

type LinhaDaReferencia = {
  estado: string;
  metodo: string;
  valor: number;
  parte?: unknown;
  referencia: string | null;
  entidade: string | null;
  expiraEm: Date | string | null;
};

/**
 * A referência viva desta dívida: pendente, com número, não expirada — numa
 * dívida à parte, só as da parte «divida» e do valor que falta (a mesma regra da
 * carteira dele). `null` quando não há.
 */
export function referenciaVivaDaDivida<L extends LinhaDaReferencia>(
  d: Pick<DividaNaCarteira, "aParte" | "total">,
  linhas: ReadonlyArray<L>,
  agora: Date,
): L | null {
  return (
    linhas.find(
      (p) =>
        p.estado === "pendente" &&
        p.referencia != null &&
        (!d.aParte || lerParte(p.parte) === "divida") &&
        /*
         * DO VALOR QUE FALTA, EM TODAS — d160 (29-11-2026). Só se olhava ao valor
         * nas dívidas à parte: no #695, corrigido depois de confirmado, o ecrã
         * mostrava a Multibanco de 27,06 € de uma dívida que já era 17,93 €. A
         * mesma regra da carteira dele.
         */
        Math.abs(p.valor - d.total) <= 0.005 &&
        (!p.expiraEm || new Date(p.expiraEm).getTime() > agora.getTime()),
    ) ?? null
  );
}

/**
 * O TEXTO PARA MANDAR AO PROFISSIONAL — a mensagem de sempre das referências
 * (`mensagemDaReferencia`), com o que esta paga dito como é: sem IVA, só a taxa.
 * A equipa copia-o ou abre o WhatsApp com ele; nunca se manda sozinho.
 */
export function mensagemDaDividaAoProfissional(o: {
  pedidoId: number | null;
  pagamento: {
    metodo: string;
    valor: number;
    entidade: string | null;
    referencia: string | null;
    telemovel?: string | null;
    expiraEm: Date | string | null;
  };
  divida: { iva: number };
  nome: string | null;
}): string {
  const expira = o.pagamento.expiraEm ? new Date(o.pagamento.expiraEm) : null;
  const pedido = o.pedidoId != null ? ` do pedido #${o.pedidoId}` : "";
  return mensagemDaReferencia({
    pedidoId: o.pedidoId ?? 0,
    metodo: o.pagamento.metodo === "mbway" ? "mbway" : "multibanco",
    valor: o.pagamento.valor,
    entidade: o.pagamento.entidade,
    referencia: o.pagamento.referencia,
    telemovel: o.pagamento.telemovel ?? null,
    expiraEm: expira && !Number.isNaN(expira.getTime()) ? expira : null,
    cliente: o.nome,
    paraOProfissional: true,
    oQueParaOProfissional:
      o.divida.iva > 0
        ? `o IVA e a taxa da plataforma${pedido}, que o cliente lhe pagou diretamente`
        : `a taxa da plataforma${pedido}, que o cliente lhe pagou diretamente`,
  });
}

/**
 * SEM REFERÊNCIA POR TRABALHO — d195 (CEO e dono, 02-12-2026). O parceiro paga o
 * que deve à CLYON na carteira, em «Pagar»: gera-se lá, na hora, uma referência
 * pelo total (`pagar-na-carteira.ts`). O backoffice já não gera nem manda uma
 * referência de um trabalho; o «Gerar referência» da dívida passou a dar à
 * equipa esta mensagem, que o manda à carteira.
 */
export const DIVIDA_PAGA_NA_CARTEIRA =
  "O parceiro paga o que deve à CLYON na carteira dele, em «Pagar» (uma referência pelo total, gerada na hora). " +
  "Já não se geram referências por trabalho: nos Pagamentos, na dívida deste trabalho, há a mensagem pronta para lho dizer.";

/** A mensagem para o parceiro pagar na carteira — sem entidade nem referência. Puro. */
export function mensagemParaPagarNaCarteira(o: {
  pedidoId: number | null;
  total: number;
  divida: { iva: number };
  nome: string | null;
}): string {
  const nome = (o.nome ?? "").trim().split(/\s+/)[0] || "";
  const pedido = o.pedidoId != null ? ` do pedido #${o.pedidoId}` : "";
  const oQue = o.divida.iva > 0 ? `o IVA e a taxa da plataforma${pedido}` : `a taxa da plataforma${pedido}`;
  return [
    nome ? `Boa tarde, ${nome}!` : "Boa tarde!",
    "",
    `Falta passar à CLYON ${o.total.toFixed(2).replace(".", ",")} € — ${oQue}, que o cliente lhe pagou diretamente.`,
    "",
    "Pague na sua carteira (app CLYON Pro ou painel do parceiro): carregue em «Pagar» e aparece logo a referência Multibanco, ou o pedido MB WAY, pelo total do que tem em aberto.",
    "",
    "As referências antigas, de um trabalho só, já não valem. Obrigado!",
  ].join("\n");
}
