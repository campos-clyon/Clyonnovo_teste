/**
 * A RESPOSTA A UM PEDIDO ARQUIVADO PELA VALIDADE — d207 (CEO e dono, 03-12-2026).
 *
 *   19:00  CLYON:   Como não tivemos resposta, o pedido #… foi arquivado. Se
 *                   ainda precisar, responda a esta mensagem e abrimo-lo de novo.
 *   20:03  CLIENTE: 2
 *   20:03  VITÓRIA: Fica anotado: recolha de monos. Qual é a morada?   ← pedido novo
 *
 * O «2» respondia ao último lembrete («Responda 1 para avançar, 2 se tiver
 * dúvidas ou quiser outra data, ou 3 se já não precisar.»), e o arquivo dizia
 * «responda e abrimo-lo de novo». Agora, com o arquivo como a última mensagem
 * da CLYON (e há menos de `DIAS_PARA_REABRIR_O_ARQUIVADO` dias), a resposta é a
 * ESSE pedido: «1» reabre e avança, «2» reabre e pergunta a dúvida ou a data,
 * «3» confirma que fica fechado, e o resto reabre-o e segue. Só um pedido
 * claramente novo («é outra coisa», «outro pedido») começa outro.
 *
 * Sem nada do servidor: a base está em `arquivado-pela-validade-na-base.ts`.
 */
import { lerRespostaAoLembrete, type RespostaAoLembrete } from "./validade-do-orcamento";

/** Os dias em que uma resposta ao arquivo ainda o reabre (a validade não tem outro prazo para isto). */
export const DIAS_PARA_REABRIR_O_ARQUIVADO = 14;

const semAcentos = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/** O pedido do arquivo, se a mensagem for o fecho da validade («o pedido #N foi arquivado»). */
export function pedidoDoArquivo(ultimaSaida: string | null | undefined): number | null {
  const m = /\bo pedido #(\d+) foi arquivado\b/.exec(ultimaSaida ?? "");
  return m ? Number(m[1]) : null;
}

/** Diz claramente que é outra coisa — um pedido novo, e não o arquivado. */
export function eUmPedidoNovo(texto: string): boolean {
  const t = semAcentos(texto);
  return /\b(e outra coisa|outra coisa|outro (pedido|servico)|novo pedido|pedido novo|nao e esse|nao e (sobre )?esse pedido|nova (recolha|mudanca)|(recolha|mudanca) nova)\b/.test(t);
}

export type RespostaAoArquivado = { pedidoId: number; leitura: RespostaAoLembrete | null };

/**
 * A mensagem dele responde ao arquivo? Devolve o pedido e a leitura do menu
 * do último lembrete («1», «2», «3» ou as palavras de sempre), ou null.
 */
export function respostaAoArquivado(ultimaSaida: string | null | undefined, texto: string): RespostaAoArquivado | null {
  const pedidoId = pedidoDoArquivo(ultimaSaida);
  if (pedidoId == null || !texto.trim()) return null;
  if (eUmPedidoNovo(texto)) return null;
  return { pedidoId, leitura: lerRespostaAoLembrete(texto) };
}

/** «2» — reaberto, e a pergunta da dúvida ou da data. */
export function perguntaDepoisDeReabrir(pedidoId: number): string {
  return `Voltei a abrir o seu pedido #${pedidoId}. Qual é a dúvida, ou que data prefere? Diga-me e eu trato do resto.`;
}

/** O resto («ainda preciso») — reaberto, e a conversa segue. */
export function avisoDeReaberto(pedidoId: number): string {
  return `Voltei a abrir o seu pedido #${pedidoId}.`;
}

/** «3» — já não precisa: fica como está, arquivado. */
export function ficaArquivado(pedidoId: number): string {
  return `Combinado, o pedido #${pedidoId} fica arquivado. Obrigada, e se voltar a precisar, estamos por aqui.`;
}
