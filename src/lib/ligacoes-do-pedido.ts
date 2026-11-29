/**
 * AS LIGAÇÕES DO CLIENTE A UM PEDIDO — d161 (urgência de 29-11-2026, o #705;
 * regra do dono na conversa com o CEO). SÓ NO SERVIDOR (o token confere-se com
 * `node:crypto`).
 *
 * O caso: às 18:30 a equipa mandou a ligação ao cliente; às 18:31 chegou uma
 * proposta nova, e o aviso dela gerou uma ligação nova — que matava a
 * anterior. O cliente carregou em «Aceitar» na ligação morta e nada aconteceu.
 *
 * A regra agora:
 *  1. uma ligação vale pelo menos 3 dias desde que foi criada (o prazo das
 *     propostas); se foi criada com um «válido até» mais tarde, vale até aí
 *     (as de hoje levam 30 dias, `DIAS_DE_VALIDADE`);
 *  2. uma proposta nova ou uma ligação nova NÃO a invalidam — várias ligações
 *     do mesmo pedido valem ao mesmo tempo (as anteriores ficam guardadas, só
 *     o resumo, em `ligacoesAnterioresDoPedido`);
 *  3. enquanto vale, mostra o pedido como está agora (a página lê tudo da
 *     base a cada visita — não é uma fotografia);
 *  4. passado o prazo, ou com o pedido fechado ou cancelado, a página diz
 *     «Esta ligação já não está válida — peça uma nova no WhatsApp».
 *
 * O token continua secreto (32 bytes ao acaso; na base só o SHA-256) e só abre
 * aquele pedido.
 */

import { verificarTokenDeAcesso, type MotivoDeRecusa } from "./pedido-acesso";

export const PRAZO_MINIMO_DA_LIGACAO_DIAS = 3;

const DIA_MS = 24 * 60 * 60 * 1000;

/** O prazo de uma ligação: o «válido até» dela, mas nunca menos de 3 dias desde que foi criada. */
export function prazoDaLigacao(criadaEm: Date, validoAte?: Date | null): Date {
  const minimo = new Date(criadaEm.getTime() + PRAZO_MINIMO_DA_LIGACAO_DIAS * DIA_MS);
  if (!validoAte || Number.isNaN(validoAte.getTime())) return minimo;
  return validoAte.getTime() > minimo.getTime() ? validoAte : minimo;
}

/**
 * Os estados em que o pedido está fechado para as ligações: cancelado,
 * arquivado, recusado. O concluído NÃO fecha — é pela ligação que o cliente
 * paga e avalia depois do trabalho.
 */
export const ESTADOS_QUE_FECHAM_A_LIGACAO = ["cancelado", "arquivado", "rejeitado"] as const;

export function pedidoFechadoParaAsLigacoes(status: unknown): boolean {
  return (ESTADOS_QUE_FECHAM_A_LIGACAO as readonly string[]).includes(String(status ?? "").trim().toLowerCase());
}

export type LigacaoDoPedido =
  | { valido: true }
  | { valido: false; motivo: MotivoDeRecusa | "fechado" };

/**
 * A ligação abre este pedido? O token confere (com a ligação actual ou uma
 * anterior — a leitura da base já trouxe a que corresponde), está no prazo e
 * o pedido não fechou. «fechado» só se diz depois de o token conferir: a quem
 * tenta à sorte não se diz nada.
 */
export function ligacaoDoPedidoValida(
  token: unknown,
  pedido: { acessoTokenHash?: string | null; acessoTokenExpiraEm?: Date | string | null; status?: unknown } | null | undefined,
  agora: Date = new Date(),
): LigacaoDoPedido {
  const r = verificarTokenDeAcesso(token, pedido?.acessoTokenHash ?? null, pedido?.acessoTokenExpiraEm ?? null, agora);
  if (!r.valido) return r;
  if (pedidoFechadoParaAsLigacoes(pedido?.status)) return { valido: false, motivo: "fechado" };
  return { valido: true };
}

/**
 * O PEDIDO ABERTO POR UMA LIGAÇÃO ANTERIOR — a linha de
 * `ligacoesAnterioresDoPedido` junta ao pedido (`hashDaLigacaoAnterior`,
 * `prazoDaLigacaoAnterior`). Sai o pedido com o resumo e o prazo DESSA
 * ligação no lugar dos da actual: quem chama confere-a com
 * `ligacaoDoPedidoValida`, como confere a actual, e o prazo que conta é o dela.
 */
export function pedidoPelaLigacaoAnterior<T extends Record<string, unknown>>(
  linha: T & { hashDaLigacaoAnterior?: unknown; prazoDaLigacaoAnterior?: unknown },
): Omit<T, "hashDaLigacaoAnterior" | "prazoDaLigacaoAnterior"> & {
  acessoTokenHash: string;
  acessoTokenExpiraEm: Date | string | null;
  ligacaoAnterior: true;
} {
  const { hashDaLigacaoAnterior, prazoDaLigacaoAnterior, ...pedido } = linha;
  return {
    ...(pedido as Omit<T, "hashDaLigacaoAnterior" | "prazoDaLigacaoAnterior">),
    acessoTokenHash: String(hashDaLigacaoAnterior ?? ""),
    acessoTokenExpiraEm: (prazoDaLigacaoAnterior as Date | string | null | undefined) ?? null,
    ligacaoAnterior: true,
  };
}
