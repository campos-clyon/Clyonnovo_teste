import { NextRequest, NextResponse } from "next/server";
import { COOKIE_SESSAO_ADMIN } from "@/lib/colaborador-auth";
import { tokenDoCabecalho } from "@/lib/sessoes-do-backoffice";
import { anularOTokenAoSair } from "@/lib/sair-do-backoffice";

export const runtime = "nodejs";

/**
 * POST /api/admin/sessao/sair
 *
 * Apaga o cookie de sessão do backoffice. É preciso ser o servidor a fazê-lo:
 * o cookie é httpOnly, portanto o botão de sair não lhe chega a partir da
 * página. Sem isto, sair limpava o localStorage e deixava o cookie de pé — e
 * o middleware continuava a abrir a porta.
 *
 * E ANULA O TOKEN — d184, 01-12-2026. O token que sai (o do cabeçalho, que o
 * `clearColaboradorStorage` manda; sem ele, o do cookie) fica terminado na
 * base, com os anteriores do mesmo navegador (`anularOTokenAoSair`): quem o
 * tenha apanhado deixa de entrar já, e não daqui a horas quando caducar.
 *
 * Não exige sessão válida: quem chama já está a dizer que quer sair. O pior
 * que alguém consegue com isto é terminar a sessão que tem na mão.
 */
export async function POST(req: NextRequest) {
  await anularOTokenAoSair(
    tokenDoCabecalho(req.headers.get("authorization")) ?? req.cookies.get(COOKIE_SESSAO_ADMIN)?.value ?? null,
  );

  const resposta = NextResponse.json({ ok: true });
  resposta.cookies.set(COOKIE_SESSAO_ADMIN, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return resposta;
}
