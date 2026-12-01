/**
 * OS PASSOS DO FIM DA PASSAGEM DO ASSISTENTE — d34 (CEO e dono, 01-12-2026).
 *
 * Os passos depois das recolhas paradas (avisos à equipa, do suporte, a rua,
 * a pergunta ao parceiro, o trabalho sem dia, o dia do trabalho, os
 * sobrepostos e as conversas que voltaram à Vitória) apanhavam o erro com
 * `.catch(() => …)` e seguiam: a passagem ficava verde, a falha calada. Agora
 * cada passo tem o seu carimbo («assistente-d97», …), que fica a vermelho com
 * o motivo quando o passo rebenta — e um passo nunca estraga os outros.
 *
 * As voltas à Vitória (que falam com o modelo) têm um limite de 45 s: passado
 * esse tempo o passo conta como falhado, e a passagem segue.
 */

import { carimbarPassagem } from "@/lib/licoes-da-vitoria-na-base";

/** O limite das voltas à Vitória (chamadas ao modelo). */
export const LIMITE_DA_VOLTA_MS = 45_000;

export class PassoDemorouDemais extends Error {
  constructor(nome: string, ms: number) {
    super(`o passo «${nome}» passou os ${Math.round(ms / 1000)} s`);
    this.name = "PassoDemorouDemais";
  }
}

/** Corre `fazer`, mas desiste de esperar ao fim de `ms` (o trabalho já começado não se cancela). */
export function comLimiteDeTempo<T>(nome: string, fazer: () => Promise<T>, ms: number): Promise<T> {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rejeitar) => {
    relogio = setTimeout(() => rejeitar(new PassoDemorouDemais(nome, ms)), ms);
  });
  return Promise.race([fazer(), limite]).finally(() => {
    if (relogio) clearTimeout(relogio);
  });
}

export type ResultadoDoPasso<T> = { r: T; falhou: string | null };

/**
 * Corre um passo com carimbo próprio. Se rebentar (ou passar o limite), o
 * carimbo fica «falhou» com o motivo, o erro vai ao registo do servidor e o
 * passo devolve `vazio` — a passagem continua.
 */
export async function passoCarimbado<T extends { linhas?: unknown[] } | null>(
  rotina: string,
  fazer: () => Promise<T>,
  vazio: T,
  opcoes: { limiteMs?: number } = {},
): Promise<ResultadoDoPasso<T>> {
  try {
    const corre = opcoes.limiteMs ? () => comLimiteDeTempo(rotina, fazer, opcoes.limiteMs!) : fazer;
    const r = await carimbarPassagem(rotina, corre, (p) => ({
      ok: true,
      detalhe: { linhas: Array.isArray(p?.linhas) ? p!.linhas!.length : 0 },
    }));
    return { r, falhou: null };
  } catch (e) {
    const motivo = e instanceof Error ? e.message : String(e);
    console.error(`[cron/assistente] ${rotina}:`, motivo);
    return { r: vazio, falhou: motivo };
  }
}
