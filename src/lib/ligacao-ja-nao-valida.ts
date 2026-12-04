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

/**
 * A LIGAÇÃO QUE CHEGOU CORTADA — d215 (04-12-2026). Um token que não tem a forma
 * de um token (43 caracteres de A–Z, a–z, 0–9, «_» e «-») não é uma ligação que
 * expirou: é uma ligação partida a meio (um «…» do WhatsApp, uma cópia a meias).
 * Diz-se isso, e o caminho certo — sem tocar na base.
 */
export const LIGACAO_CORTADA =
  "Esta ligação chegou cortada — toque na ligação completa da mensagem ou peça uma nova no WhatsApp";

/** As ligações do pedido levam sempre 32 bytes em base64url (`gerarTokenDeAcesso`): 43 caracteres. */
const FORMA_DO_TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** O token do endereço não tem a forma de um token (cortado, com «…», caracteres a mais ou a menos)? */
export function ligacaoCortada(token: unknown): boolean {
  if (typeof token !== "string") return true;
  let t = token;
  try {
    t = decodeURIComponent(token);
  } catch {
    return true;
  }
  return !FORMA_DO_TOKEN.test(t);
}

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
