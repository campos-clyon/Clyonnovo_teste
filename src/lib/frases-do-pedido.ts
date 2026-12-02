import { DIAS_ATE_LIBERTAR_SOZINHO } from "./trabalho";

/**
 * AS FRASES DO PEDIDO QUE O SITE E A APP DE CLIENTE DIZEM IGUAIS — 31-10-2026
 * (decisão d8, a orquestra de sábado).
 *
 * A mesma fase do pedido dizia coisas diferentes no /pedido/[token] e na app:
 * «Às sábado, 31 de outubro, às 13:20.» (a data de `quandoEmLisboa` começa
 * pelo dia da semana e ficava partida a meio da frase), «Pedido #12: há um
 * problema.» num lado e «…com o trabalho.» no outro, e o «7 dias» escrito à
 * mão. Vivem aqui, sem dependências de servidor, porque a app importa este
 * ficheiro directamente (a cadeia fica em src/lib — ver app-pro.test.ts).
 */

/**
 * A data a meio da frase, numa forma única: «no sábado, 31 de outubro, às
 * 13:20», «na sexta-feira, 30 de outubro». Recebe o texto de `quandoEmLisboa`
 * (que começa pelo dia da semana); outra forma («30/10/2026») leva «a».
 */
export function naData(quando: string): string {
  const t = quando.trim();
  const primeira = t.split(/[,\s]/)[0].toLowerCase();
  if (primeira === "sábado" || primeira === "domingo") return `no ${t}`;
  if (/-feira$/.test(primeira)) return `na ${t}`;
  return `a ${t}`;
}

/** «Chegou no sábado, 31 de outubro, às 13:20.» — o «Cheguei» do parceiro. */
export const chegouNaData = (quando: string) => `Chegou ${naData(quando)}.`;

/** «Aceitou este preço no sábado, …» — num Trabalho CLYON; «agora» (acabou de aceitar) fica sem data. */
export const aceitouOPrecoNaData = (quando: string | null | undefined) =>
  quando && quando !== "agora" ? `Aceitou este preço ${naData(quando)}.` : "Aceitou este preço.";

/** «Pago no sábado, …» */
export const pagoNaData = (quando: string | null | undefined) => (quando ? `Pago ${naData(quando)}.` : "Pago.");

/** «Marcado como feito no sábado, …» */
export const marcadoComoFeitoNaData = (quando: string) => `Marcado como feito ${naData(quando)}.`;

/** Depois do «Está feito»: o prazo de `DIAS_ATE_LIBERTAR_SOZINHO`, nunca escrito à mão. */
export const SE_NAO_DISSER_NADA = `Se não disser nada, fica confirmado ${DIAS_ATE_LIBERTAR_SOZINHO} dias depois.`;

/** «Há um problema» — o texto que vai já escrito no WhatsApp da CLYON, no site e na app. */
export const mensagemDoProblema = (pedidoId: number) => `Pedido #${pedidoId}: há um problema.`;

/** «Pedir troca de parceiro» — o texto que vai já escrito no WhatsApp da CLYON, no site e na app. */
export const mensagemDaTrocaDeParceiro = (pedidoId: number) => `Pedido #${pedidoId}: queria pedir a troca de parceiro.`;

export const HA_UM_PROBLEMA = "Há um problema";
export const PEDIR_TROCA_DE_PARCEIRO = "Pedir troca de parceiro";

/*
 * O PEDIDO ARQUIVADO (d83 / d1 de 22-11; d186b, 01-12-2026): «Arquivado», nunca
 * «Cancelado», e a porta aberta — a mesma frase na app, no /conta, no aviso e
 * no email do arquivo. `promessas-publicas.ts` re-exporta-as.
 */
export const ESTADO_ARQUIVADO = "Arquivado";

/*
 * d46 (CEO e dono, 02-12-2026) — UMA SÓ FONTE para a validade da proposta e para
 * o separador dos pedidos que já não correm. O email «Tem uma proposta», a linha
 * do orçamento, o /conta (`/api/users/me/orders`) e a dica do backoffice dizem o
 * mesmo; «Cancelados e arquivados» é o nome do separador do cliente e da equipa
 * (o SQL do separador junta cancelado, rejeitado e arquivado).
 */
/** «Esta proposta é válida até sexta-feira, 03/12.» — `dia` já formatado (`diaDaSemanaEDia`). */
export const estaPropostaEValidaAte = (dia: string) => `Esta proposta é válida até ${dia}.`;

/** O separador dos pedidos fechados sem trabalho: cancelados (pelo cliente ou pela equipa) e arquivados. */
export const SEPARADOR_DOS_CANCELADOS = "Cancelados e arquivados";
export const PEDIDO_ARQUIVADO = "Se ainda precisar, fale connosco e abrimo-lo de novo.";
