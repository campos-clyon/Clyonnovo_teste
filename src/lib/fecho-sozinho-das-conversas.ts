/**
 * AS CONVERSAS QUE FECHAM SOZINHAS — d225 (CEO e dono, 05-12-2026). PURO.
 *
 * O Apoio limpou o WhatsApp do backoffice e encontrou 65 conversas em «À
 * espera do cliente» com o cliente calado há mais de 3 dias, ~30 cartões «Sem
 * mensagens guardadas», pedidos agendados sem nada pendente a ocupar a lista,
 * e um aviso de cancelamento a um parceiro em «Vez do cliente». Nada disto
 * pedia um gesto da equipa — mas só saía da lista com o «Fechar».
 *
 * A regra lê a linha da Mesa (`naMesa`) e diz se fecha, e com que motivo. O
 * fecho grava-se como o «Fechar» (`whatsappArquivadas`, `porQuem: vitoria`):
 * fica em «Resolvidas» com o porquê, e uma mensagem nova do cliente reabre-a
 * sozinha (`reabertaDepoisDoFecho`, como na d207).
 *
 * Nunca fecha: o que está por responder (a vez é nossa), o que a equipa
 * guardou, o que tem mensagens por abrir no telemóvel, o que está bloqueado
 * ou já resolvido.
 */

import type { ConversaNaMesa } from "./mesa-das-conversas";

/** Três dias calado, e nada nosso pendente. */
export const CALADO_HA_S = 3 * 86400;
/** Um pedido agendado (ou em curso) sem nada pendente na conversa, um dia depois da última palavra. */
export const COM_O_PEDIDO_MARCADO_S = 86400;
/** Um aviso a um parceiro que não pede resposta, duas horas depois. */
export const AVISO_AO_PARCEIRO_S = 2 * 3600;

/** A marca do motivo — por ela se sabe (e se conta) que fechou sozinha. */
export const FECHOU_SOZINHA = "fechou sozinha (d225)";

/** Os estados do pedido (como a Mesa os escreve) que já têm parceiro marcado. */
const PEDIDO_MARCADO = new Set(["agendado", "confirmado", "em curso"]);

export type LinhaParaOFecho = Pick<
  ConversaNaMesa,
  | "estado"
  | "quemFalou"
  | "haSegundos"
  | "ultimaMensagem"
  | "porLerNoTelemovel"
  | "guardada"
  | "profissional"
  | "pedido"
  | "porque"
> & {
  /**
   * O pedido da linha já tem parceiro contratado (negociação aceite/agendada).
   * O estado do pedido na Mesa fica muitas vezes «novo» (o #736): quem sabe é
   * a negociação. Posto pela passagem na base.
   */
  contratado?: boolean;
};

const dias = (s: number) => Math.floor(s / 86400);

/** A última mensagem nossa pede resposta? (uma pergunta — «inclui transporte?»). */
function pedeResposta(texto: string | null | undefined): boolean {
  return String(texto ?? "").includes("?");
}

/**
 * FECHA SOZINHA? Devolve o motivo (curto, sem dados de ninguém), ou null.
 */
export function motivoParaFecharSozinha(l: LinhaParaOFecho): string | null {
  if (l.estado === "resolvida" || l.estado === "bloqueada" || l.estado === "por_responder") return null;
  if (l.guardada) return null;
  if ((l.porLerNoTelemovel ?? 0) > 0) return null;

  // Cartões sem mensagem nenhuma (nem no site, nem no telemóvel).
  if (l.haSegundos == null && l.quemFalou == null) return `sem mensagens guardadas — ${FECHOU_SOZINHA}`;
  const ha = l.haSegundos ?? 0;

  // O pedido acabou (concluído, cancelado, arquivado) e a vez não é nossa.
  if (l.pedido?.fechado) return `pedido #${l.pedido.id} ${l.pedido.estado} — ${FECHOU_SOZINHA}`;

  // Um aviso automático a um parceiro, que não pede resposta (o cancelamento, um pedido novo…).
  if (l.profissional && l.quemFalou === "vitoria" && ha >= AVISO_AO_PARCEIRO_S && !pedeResposta(l.ultimaMensagem)) {
    return `aviso ao parceiro, não pede resposta — ${FECHOU_SOZINHA}`;
  }

  // O pedido tem parceiro marcado e a conversa não tem nada pendente.
  if (
    l.estado === "com_pedido" &&
    l.pedido &&
    (l.contratado || PEDIDO_MARCADO.has(l.pedido.estado)) &&
    l.quemFalou !== "cliente" &&
    ha >= COM_O_PEDIDO_MARCADO_S
  ) {
    const como = l.contratado && !PEDIDO_MARCADO.has(l.pedido.estado) ? "com parceiro contratado" : l.pedido.estado;
    return `pedido #${l.pedido.id} ${como}, nada pendente na conversa — ${FECHOU_SOZINHA}`;
  }

  // O cliente calado há 3 dias, e a última palavra foi nossa (ou um agradecimento dele).
  if ((l.estado === "a_espera" || l.estado === "a_meio" || l.estado === "com_pedido") && ha >= CALADO_HA_S) {
    return `o cliente não escreve há ${dias(ha)} dias e não há nada nosso pendente — ${FECHOU_SOZINHA}`;
  }
  return null;
}
