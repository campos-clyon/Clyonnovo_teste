/**
 * A VERSÃO DO BACKOFFICE — d161 (29-11-2026, o #705). PURO.
 *
 * O caso: um separador do backoffice aberto antes da d152 (publicada às 15h30)
 * continuou a correr o código velho até às 18h31 e mandou ao cliente a lista
 * das propostas no formato antigo. Agora cada separador sabe com que versão
 * foi carregado (`VERSAO_DO_SITE`, posta no build pelo next.config) e pergunta
 * ao servidor qual está no ar. Quando são diferentes:
 *  - se não há nada a meio (nada escrito numa caixa, nada com o foco), o
 *    separador recarrega-se sozinho;
 *  - se há, aparece uma faixa a pedir para recarregar.
 */

/** A versão com que este código foi construído (no browser, a do separador). */
export const VERSAO_DESTE_CODIGO: string = process.env.VERSAO_DO_SITE ?? "";

/** A versão que o servidor está a correr agora. */
export function versaoDoServidor(): string {
  return process.env.VERSAO_DO_SITE || process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "";
}

/** De quanto em quanto tempo o separador pergunta (e sempre que volta a ficar à vista). */
export const INTERVALO_DA_VERSAO_MS = 2 * 60 * 1000;

/** Há uma versão nova? Só com as duas conhecidas — sem saber, não se recarrega nada. */
export function haVersaoNova(desteSeparador: string | null | undefined, doServidor: string | null | undefined): boolean {
  const a = String(desteSeparador ?? "").trim();
  const b = String(doServidor ?? "").trim();
  return a.length > 0 && b.length > 0 && a !== b;
}

/** O que fazer com uma versão nova: recarregar já, só se não houver nada a meio. */
export function oQueFazerComAVersaoNova(nova: boolean, haCoisasAMeio: boolean): "nada" | "recarregar" | "avisar" {
  if (!nova) return "nada";
  return haCoisasAMeio ? "avisar" : "recarregar";
}
