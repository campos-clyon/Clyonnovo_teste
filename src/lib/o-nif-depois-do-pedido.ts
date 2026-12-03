/**
 * O NIF DEPOIS DO PEDIDO REGISTADO — d200 (CEO e dono, 03-12-2026).
 *
 *   VITÓRIA: Quer o seu NIF na fatura? Se sim, diga-me o número.
 *   (o pedido fica registado entretanto)
 *   CLIENTE: Sim
 *   VITÓRIA: Pedido #…: ainda à espera de propostas.            ← não ouviu
 *
 * O «Sim» respondia à pergunta da fatura, e a conversa já estava no pedido.
 * Aqui lê-se essa resposta pelo que a Vitória perguntou por último: um «sim»
 * pede o número; um NIF válido grava-se no pedido; um «não» fica sem fatura
 * com NIF. Sem a pergunta da fatura em cima, devolve null e nada muda.
 */
import { nifComControloCerto, nifNaFrase, simOuNaoNaFactura } from "./whatsapp-recolha";

/** A pergunta da fatura, para saber de antemão se uma mensagem pode ser a resposta a ela. */
export const PERGUNTA_DO_NIF_PARA_LER = "Quer o seu NIF na fatura?";
export const PEDIR_O_NUMERO_DO_NIF = "Combinado. Qual é o número do NIF para a fatura?";
export const NIF_GUARDADO = "Obrigada, o NIF fica no seu pedido para a fatura.";
export const SEM_NIF = "Combinado, fica sem NIF na fatura.";
export const NIF_COM_ERRO = "Esse número não parece um NIF válido (são 9 algarismos). Pode confirmar?";

function perguntouOTNif(ultimaDaVitoria: string | null | undefined): boolean {
  const t = (ultimaDaVitoria ?? "").toLowerCase();
  return /\bnif\b/.test(t) && /fatura|factura/.test(t);
}

export type RespostaAoNif = { resposta: string; nif: string | null; precisaFatura: boolean | null };

export function respostaAoNifDepoisDoPedido(
  ultimaDaVitoria: string | null | undefined,
  texto: string,
): RespostaAoNif | null {
  if (!perguntouOTNif(ultimaDaVitoria)) return null;
  const t = texto.trim();
  if (!t || t.length > 160) return null;
  const lido = nifNaFrase(t);
  if (lido) {
    return nifComControloCerto(lido)
      ? { resposta: NIF_GUARDADO, nif: lido, precisaFatura: true }
      : { resposta: NIF_COM_ERRO, nif: null, precisaFatura: true };
  }
  if (/\d{7,}/.test(t)) return { resposta: NIF_COM_ERRO, nif: null, precisaFatura: true };
  const r = simOuNaoNaFactura(t);
  if (r === "sim") return { resposta: PEDIR_O_NUMERO_DO_NIF, nif: null, precisaFatura: true };
  if (r === "nao") return { resposta: SEM_NIF, nif: null, precisaFatura: false };
  return null;
}
