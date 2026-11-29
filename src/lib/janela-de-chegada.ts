/**
 * A JANELA DE CHEGADA DO PARCEIRO — d159 (29-11-2026, o dono). PURO.
 *
 * Ao cliente nunca se diz a hora exacta a que o parceiro chega: diz-se uma
 * janela, a hora marcada 30 minutos antes e 30 minutos depois (10:30 →
 * «entre as 10:00 e as 11:00»). A hora marcada mantém-se; a janela é o
 * trânsito e os imprevistos. Ao parceiro vai sempre a hora exacta.
 *
 * UMA SÓ FONTE: o lembrete do dia ao cliente (`lembrete-do-dia-ao-cliente.ts`),
 * a resposta pronta do «a que horas chega?» (`quando-chega-o-parceiro.ts`) e o
 * que a Vitória agente lê do pedido (`vitoria-agente/ferramentas.ts`) usam esta
 * função e estas frases.
 */

import { instanteDaBase, pecasEmLisboa } from "./hora-de-lisboa";

/** Minutos antes e depois da hora marcada. */
export const MINUTOS_DA_JANELA = 30;

export type JanelaDeChegada = {
  /** «10:00» — a hora de Lisboa, sem o zero à frente («8:30»). */
  de: string;
  /** «11:00». */
  ate: string;
};

const MINUTO = 60_000;

/** «9:00», «14:30» — a hora de Lisboa, sem o zero à frente (como nos avisos ao parceiro). */
function hora(d: Date): string {
  const p = pecasEmLisboa(d);
  return `${p.hora}:${String(p.minuto).padStart(2, "0")}`;
}

/**
 * A janela de uma hora marcada; null sem hora (meia-noite de Lisboa = só o
 * dia) ou sem data.
 */
export function janelaDeChegada(marcada: Date | string | null | undefined): JanelaDeChegada | null {
  const d = instanteDaBase(marcada ?? null);
  if (!d) return null;
  const p = pecasEmLisboa(d);
  if (p.hora === 0 && p.minuto === 0) return null;
  return {
    de: hora(new Date(d.getTime() - MINUTOS_DA_JANELA * MINUTO)),
    ate: hora(new Date(d.getTime() + MINUTOS_DA_JANELA * MINUTO)),
  };
}

/** «entre as 10:00 e as 11:00». */
export const entreAsHoras = (j: JanelaDeChegada) => `entre as ${j.de} e as ${j.ate}`;

/** «Rui deve chegar entre as 10:00 e as 11:00.» */
export const fraseDaJanela = (quem: string, j: JanelaDeChegada) => `${quem} deve chegar ${entreAsHoras(j)}.`;

/** O porquê da janela, dito ao cliente que pergunta a hora. */
export const PORQUE_DA_JANELA =
  "A hora marcada mantém-se, mas com trânsito ou algum imprevisto o parceiro pode chegar até 30 minutos antes ou depois.";

/** A regra, para o aviso ao modelo da Vitória agente. */
export const REGRA_DA_JANELA_PARA_O_MODELO =
  "Se o cliente perguntar a que horas chega o parceiro de um trabalho contratado, responde com a janelaDeChegada que ler_pedido te deu (ex.: «deve chegar entre as 10:00 e as 11:00») e explica que a hora marcada se mantém, mas com trânsito ou algum imprevisto o parceiro pode chegar até 30 minutos antes ou depois. Nunca digas ao cliente a hora certa que o parceiro marcou; sem janelaDeChegada, diz o dia marcado e que a hora a combina o parceiro.";
