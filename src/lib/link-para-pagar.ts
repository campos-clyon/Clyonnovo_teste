/**
 * O LINK ABRE NO PAGAMENTO — 05-11-2026 (d20). O link do pedido leva `?pagar=1`:
 * a página abre com o ecrã no bloco de pagar. Só no link do pedido; a `/conta`
 * (quem tem conta) fica como está. Num módulo à parte desde 02-12-2026 (d194):
 * a Vitória prepara a adjudicação sem levar a conta em degraus.
 */
export function linkParaPagar(link: string): string {
  if (!link.includes("/pedido/") || /[?&]pagar=1(?:&|$)/.test(link)) return link;
  return `${link}${link.includes("?") ? "&" : "?"}pagar=1`;
}
