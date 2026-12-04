/**
 * AS PAUSAS QUE SÓ FORAM NEGRITO — d214 (CEO e dono, 04-12-2026). PURO.
 *
 * Até à d214, cada «*» de uma mensagem à mão pausava a Vitória, até o negrito
 * do WhatsApp — e a lista do «Enviar orçamento» (d152) tem-no em todas as
 * linhas. Uma vez, a passagem do assistente revê as pausas «(*)» em vigor: a
 * que veio de uma mensagem cujo único «*» era negrito volta ao site; a que
 * veio de um «*» sozinho fica.
 */
import { sinalDaEquipa, SINAL_PARA_PAUSAR } from "./pausa-da-vitoria";

/** A chave da passagem única (em `vitoriaAgenteDefinicoes`). */
export const CHAVE_DAS_PAUSAS_DO_NEGRITO = "d214_pausas_do_negrito";

/** Minutos antes e depois da pausa em que se procura a mensagem que a fez. */
export const MINUTOS_ANTES_DA_PAUSA = 10;
export const MINUTOS_DEPOIS_DA_PAUSA = 2;

/**
 * ESTA PAUSA FOI SÓ NEGRITO? A mensagem à mão que a fez tinha «*» (pela regra
 * de antes pausava) e, pela regra de agora, não pausa. Sem mensagem, não se
 * sabe: fica.
 */
export function pausaFoiSoNegrito(mensagemQueAFez: string | null | undefined): boolean {
  const t = String(mensagemQueAFez ?? "");
  if (!t.includes(SINAL_PARA_PAUSAR)) return false;
  return sinalDaEquipa(t) !== "pausar";
}

/** A nota no histórico do pedido quando a conversa volta ao site. */
export function notaDaPausaDesfeita(quando: string): string {
  return `A Vitória voltou a esta conversa (d214): a pausa de ${quando} veio do negrito de uma mensagem (*texto*), e não de um «*» da equipa.`;
}
