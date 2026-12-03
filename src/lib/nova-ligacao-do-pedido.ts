/**
 * UMA LIGAÇÃO NOVA DO PEDIDO, PELA PRÓPRIA VITÓRIA — d200 (CEO, 03-12-2026).
 *
 *   CLIENTE: A ligação do meu pedido já não está válida. Podem enviar-me uma nova?
 *   VITÓRIA: Não consigo gerar uma ligação nova por aqui, vou chamar uma pessoa…
 *   (e logo a seguir saiu a ligação do pedido)
 *
 * Ela consegue: é o mesmo mecanismo do link do fecho
 * (`link-de-quem-fecha-pelo-whatsapp.ts`). Só para um pedido DESTE telefone —
 * o número escrito na mensagem tem de ser um dos pedidos abertos dele; sem
 * número, o único que tem; com vários e nenhum escrito, pergunta-se qual.
 * Sem nada do servidor: a parte que fala com a base está em
 * `whatsapp-negociacao.ts`.
 */
import { semAcentos } from "./leitor-da-recolha";

/** Pede uma ligação (link) nova do pedido? «já não está válida», «não abre», «enviem outra». */
export function pedeNovaLigacao(texto: string): boolean {
  const t = semAcentos(texto);
  if (!/\b(ligacao|link|ligacoes|links)\b/.test(t)) return false;
  return (
    /\b(ja nao (esta|e) valid[ao]|nao (esta|e) valid[ao]|invalid[ao]|expir\w*|nao (abre|funciona|da)|deixou de (funcionar|dar|abrir))\b/.test(t) ||
    /\b(nov[ao]|outr[ao])\s+(ligacao|link)\b|\b(ligacao|link)\s+nov[ao]\b/.test(t) ||
    /\b(reenvi\w*|enviar de novo|mandar de novo|enviem|mandem)\b/.test(t)
  );
}

export type QualPedido = { pedidoId: number } | { perguntar: number[] } | null;

/**
 * DE QUE PEDIDO — só dos pedidos abertos deste telefone. Um número escrito que
 * não é dele não conta (nunca a ligação do pedido de outro cliente).
 */
export function pedidoDaNovaLigacao(texto: string, abertosDoTelefone: readonly number[]): QualPedido {
  if (abertosDoTelefone.length === 0) return null;
  const escritos = [...texto.matchAll(/#?\b(\d{2,7})\b/g)].map((m) => Number(m[1])).filter((n) => abertosDoTelefone.includes(n));
  if (escritos.length === 1) return { pedidoId: escritos[0] };
  if (abertosDoTelefone.length === 1) return { pedidoId: abertosDoTelefone[0] };
  return { perguntar: [...abertosDoTelefone].sort((a, b) => b - a) };
}

export function mensagemDaNovaLigacao(pedidoId: number, link: string): string {
  return link.endsWith("/conta")
    ? `Claro! O seu pedido #${pedidoId} está na sua conta, que continua a abrir:\n${link}`
    : `Claro! Aqui tem uma ligação nova para o seu pedido #${pedidoId}:\n${link}`;
}

export function perguntaDeQualPedido(pedidos: readonly number[]): string {
  return `Claro! De que pedido precisa da ligação nova: ${pedidos.map((p) => `#${p}`).join(", ")}?`;
}
