/**
 * O PEDIDO DE AVALIAÇÃO PELO CARTEIRO — d197-F2.8, 03-12-2026. SÓ ENSAIO.
 *
 * Uma vez por trabalho, depois de pago (as avaliações públicas só contam de
 * trabalhos pagos) e pelo menos um dia depois de o cliente confirmar que está
 * feito: como correu com o parceiro, na plataforma e, se quiser, no Google (a
 * ligação de sempre, `ESCREVER_NO_GOOGLE_URL`). Pelo carteiro: um canal, dentro
 * da janela, uma mensagem por dia, nunca a quem pediu para não ser contactado.
 *
 * Hoje corre só em ensaio (`ensaios-do-carteiro`). Quando um dia se ligar, o
 * pedido de avaliação do assistente antigo (a «avaliacao» do
 * `assistente-automatico.ts`) tem de deixar de sair — fica escrito aqui para
 * essa decisão. Pura, para os testes.
 */
import { ESCREVER_NO_GOOGLE_URL } from "./avaliacoes-publicas";
import { SITE_URL } from "./seo-data";
import type { TextosDaCarta } from "./carteiro-do-cliente";

export type TrabalhoParaAvaliar = {
  negociacaoId: number;
  pedidoId: number;
  nomeDoCliente: string | null;
  parceiro: string | null;
  confirmadoEm: Date | null;
  pagoEm: Date | null;
  avaliadoEm: Date | null;
};

export const UM_DIA_MS = 86_400_000;
/** Depois disto, já não se pede (o trabalho ficou para trás). */
export const AVALIACAO_VALE_DIAS = 14;

/** Pode pedir-se a avaliação deste trabalho, agora? */
export function podePedirAAvaliacao(t: TrabalhoParaAvaliar, agora: Date): boolean {
  if (t.avaliadoEm || !t.confirmadoEm || !t.pagoEm) return false;
  if (agora.getTime() - t.confirmadoEm.getTime() < UM_DIA_MS) return false;
  return agora.getTime() - t.pagoEm.getTime() <= AVALIACAO_VALE_DIAS * UM_DIA_MS;
}

const primeiroNome = (n: string | null) => (n ?? "").trim().split(/\s+/)[0] ?? "";

export function textosDaAvaliacao(t: TrabalhoParaAvaliar): TextosDaCarta {
  const nome = primeiroNome(t.nomeDoCliente);
  const ola = nome ? `Olá ${nome}.` : "Olá.";
  const quem = t.parceiro?.trim() ? `o parceiro ${t.parceiro.trim()}` : "o parceiro";
  const conta = `${SITE_URL}/conta`;
  const corpo =
    `${ola} Como correu o trabalho com ${quem}? Pode deixar a sua avaliação na sua conta CLYON: ${conta}\n\n` +
    `E, se quiser ajudar quem procura, também no Google: ${ESCREVER_NO_GOOGLE_URL}\n\nObrigada!`;
  return {
    app: { titulo: "Como correu o trabalho?", corpo: `Deixe a sua avaliação de ${quem}.`, url: "/conta" },
    whatsapp: corpo,
    email: { assunto: `Como correu o serviço? — pedido #${t.pedidoId}`, texto: corpo },
  };
}

export const EVENTO_DA_AVALIACAO = (negociacaoId: number) => `avaliacao_n${negociacaoId}`;
