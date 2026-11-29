/**
 * A LIGAÇÃO QUE JÁ NÃO ABRE — o que o cliente lê (d161, 29-11-2026, o #705).
 * Sem nada do servidor: serve à página do pedido e aos botões dela.
 *
 * O caso: o cliente carregou em «Aceitar» numa ligação que uma proposta nova
 * tinha matado minutos antes, e nada aconteceu — o erro aparecia no topo da
 * lista, longe do botão. Agora a ligação antiga não morre (ver
 * `ligacoes-do-pedido.ts`) e, quando uma ligação deixa mesmo de valer (passou
 * o prazo, ou o pedido fechou), o cliente lê sempre esta frase, com o botão do
 * WhatsApp da CLYON — nunca um clique mudo.
 */

export const LIGACAO_JA_NAO_VALIDA = "Esta ligação já não está válida — peça uma nova no WhatsApp";

/** A mensagem que o botão do WhatsApp leva já escrita. */
export function pedidoDeNovaLigacao(pedidoId?: number | null): string {
  return Number.isInteger(pedidoId) && Number(pedidoId) > 0
    ? `Olá! A ligação do meu pedido #${pedidoId} já não está válida. Podem enviar-me uma nova?`
    : "Olá! A ligação do meu pedido já não está válida. Podem enviar-me uma nova?";
}

/**
 * A resposta de uma acção diz que a ligação deixou de valer? 401, 403, 404 e
 * 410 vindos da rota do link são isso (inválida, expirada, pedido fechado).
 */
export function respostaDeLigacaoMorta(estado: number, porLigacao: boolean): boolean {
  return porLigacao && (estado === 401 || estado === 403 || estado === 404 || estado === 410);
}
