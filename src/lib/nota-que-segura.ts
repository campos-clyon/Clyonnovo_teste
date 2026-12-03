/**
 * NOTAS QUE SEGURAM E NOTAS QUE INFORMAM — d197-F2.9, 03-12-2026.
 *
 * Até aqui, qualquer nota interna segurava o envio automático do pedido aos
 * parceiros. Muitas são só informação («prefere manhãs», «tem garagem»). Agora
 * a nota que começa por «Info:» (ou «Informativa:») informa e não segura; todas
 * as outras seguram, como antes — na dúvida, segura. As notas internas continuam
 * só no backoffice. Pura, para os testes e para o ecrã do pedido.
 */
export const PREFIXO_DA_NOTA_INFORMATIVA = /^\s*(info|informativa)\s*[:\-–—]/i;

export const DICA_DA_NOTA_INFORMATIVA =
  "Uma nota interna segura o envio automático aos parceiros. Se for só informação, comece por «Info:».";

/** A nota segura o envio automático? Vazia não segura; «Info: …» não segura; o resto segura. */
export function notaQueSegura(nota: unknown): boolean {
  if (typeof nota !== "string" || nota.trim() === "") return false;
  return !PREFIXO_DA_NOTA_INFORMATIVA.test(nota);
}
