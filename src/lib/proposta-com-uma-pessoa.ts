import { LIMITE_DA_MELHOR_COM_IVA, type EstadoDoEnvio, type MotivoComUmaPessoa } from "./envio-das-propostas-ao-cliente";
import { diaEmLisboa, pecasEmLisboa } from "./hora-de-lisboa";
import { aHoraDoDia } from "./janela-das-mensagens-automaticas";
import type { AvisoAEquipa } from "./avisos-a-equipa";

/**
 * AS PROPOSTAS QUE A ROTINA NÃO ENVIA TÊM RELÓGIO — d25 (CEO e dono, 30-11-2026).
 *
 * A rotina das propostas (`envio-das-propostas-ao-cliente.ts`) diz as propostas
 * ao cliente sozinha, mas há pedidos que deixa com uma pessoa: a melhor proposta
 * acima de 500 € com IVA, a mudança à hora, o valor único da equipa e o
 * Trabalho CLYON. Esses ficavam parados sem que ninguém desse por isso.
 *
 *   1. O SELO NA MESA: às 3 h desde que a proposta chegou e continua por
 *      enviar, o cartão diz há quantas horas e porquê.
 *   2. O AVISO DAS 9h (Lisboa): se a espera passou a noite, a equipa recebe o
 *      aviso — pelos avisos à equipa de sempre (`avisos-a-equipa.ts`).
 *
 * SÓ PARA DENTRO. Nada sai ao cliente: nem o selo nem o aviso falam com ele.
 * PURO: o relógio e os dados vêm de quem chama; a hora é sempre a de Lisboa.
 */

/** Às 3 h por enviar, a Mesa põe o selo. */
export const HORAS_PARA_O_SELO_DA_PROPOSTA = 3;
/** A hora (Lisboa) a partir da qual sai o aviso do que passou a noite. */
export const HORA_DO_AVISO_DAS_PROPOSTAS = 9;

/** Os motivos que ficam com uma pessoa e pedem relógio. */
export const MOTIVOS_COM_RELOGIO: readonly MotivoComUmaPessoa[] = ["acima_de_500", "a_hora", "valor_unico", "trabalho_clyon"];

/** O texto-modelo de cada motivo: o que a equipa tem de fazer, e porquê. */
export const TEXTO_POR_MOTIVO: Record<string, string> = {
  acima_de_500: `a melhor proposta passa dos ${LIMITE_DA_MELHOR_COM_IVA} € com IVA, envia a equipa`,
  a_hora: "mudança à hora (a folha do dia), envia a equipa",
  valor_unico: "tem o valor único da equipa, envia a equipa",
  trabalho_clyon: "é um Trabalho CLYON, envia a equipa",
};

export type PropostaComUmaPessoa = {
  pedidoId: number;
  motivo: MotivoComUmaPessoa;
  /** Quando chegou a 1.ª proposta que ainda está por enviar. */
  desde: Date;
};

/** O que a Mesa e o aviso lêem de um pedido: o motivo e desde quando. Null se a rotina o envia (ou já enviou). */
export function propostaComUmaPessoa(pedidoId: number, estado: EstadoDoEnvio, desde: Date | null | undefined): PropostaComUmaPessoa | null {
  if (estado.tipo !== "fica" || !desde || Number.isNaN(desde.getTime())) return null;
  if (!MOTIVOS_COM_RELOGIO.includes(estado.motivo)) return null;
  return { pedidoId, motivo: estado.motivo, desde };
}

/** Há quantas horas inteiras. */
export function horasPorEnviar(desde: Date, agora: Date): number {
  return Math.max(0, Math.floor((agora.getTime() - desde.getTime()) / 3_600_000));
}

/** O selo da Mesa: «propostas por enviar há 5 h» (o motivo vai no title, em TEXTO_POR_MOTIVO) — ou null antes das 3 h. */
export function seloDaPropostaComUmaPessoa(motivo: string, desde: Date, agora: Date): string | null {
  const texto = TEXTO_POR_MOTIVO[motivo];
  if (!texto) return null;
  const horas = horasPorEnviar(desde, agora);
  if (horas < HORAS_PARA_O_SELO_DA_PROPOSTA) return null;
  return `propostas por enviar há ${horas} h`;
}

/** A espera passou a noite? Começou antes das 9h de hoje (Lisboa) e já são as 9h ou mais. */
export function passouANoite(desde: Date, agora: Date): boolean {
  if (pecasEmLisboa(agora).hora < HORA_DO_AVISO_DAS_PROPOSTAS) return false;
  return desde.getTime() < aHoraDoDia(diaEmLisboa(agora), HORA_DO_AVISO_DAS_PROPOSTAS).getTime();
}

/** Os avisos das 9h: um por pedido e por espera (a chave leva o pedido; a espera é o `desde`). */
export function avisosDasPropostasComUmaPessoa(linhas: readonly PropostaComUmaPessoa[], agora: Date): AvisoAEquipa[] {
  const out: AvisoAEquipa[] = [];
  for (const l of linhas) {
    if (!passouANoite(l.desde, agora)) continue;
    const texto = TEXTO_POR_MOTIVO[l.motivo];
    if (!texto) continue;
    out.push({
      chave: `proposta_pessoa:p${l.pedidoId}`,
      tipo: "proposta_pessoa",
      pedidoId: l.pedidoId,
      telefone: null,
      desde: l.desde,
      seccao: "mesa",
      titulo: "Propostas por enviar desde ontem",
      corpo: `Pedido #${l.pedidoId}: ${texto}. A rotina não as envia ao cliente.`,
      url: `/admin?section=negociacoes_clyon&procurar=${encodeURIComponent(`#${l.pedidoId}`)}`,
    });
  }
  return out;
}
