import { verifyColaboradorToken } from "./colaborador-auth";
import { resumoDoToken } from "./sessoes-do-backoffice";
import { terminarAoSair } from "./sessoes-do-backoffice-na-base";

/**
 * «SAIR» ANULA O TOKEN — d184, 01-12-2026. Usada por `/api/admin/sessao/sair`.
 *
 * Só se grava um token com assinatura nossa — um texto qualquer não enche a
 * tabela. Não exige que a sessão ainda valha: quem sai já está a dizer que
 * quer sair, e o pior que alguém consegue é terminar a sessão que tem na mão.
 * Nunca lança: sair nunca falha do lado de quem carrega no botão.
 */
export async function anularOTokenAoSair(token: string | null): Promise<boolean> {
  if (!token) return false;
  const colab = await verifyColaboradorToken(token);
  if (!colab) return false;
  try {
    const exp = (colab as { exp?: unknown }).exp;
    await terminarAoSair(await resumoDoToken(token), colab.id, typeof exp === "number" ? new Date(exp * 1000) : null);
    return true;
  } catch (e) {
    console.error("[sair-do-backoffice] não consegui anular o token:", e instanceof Error ? e.message : e);
    return false;
  }
}
