import * as jose from "jose";
import type { NextResponse } from "next/server";

import {
  COOKIE_SESSAO_ADMIN,
  DURACAO_SESSAO_ADMIN_SEGUNDOS,
  getColaboradorSecretKey,
} from "@/lib/colaborador-auth";
import type { PapelDoPainel } from "@/lib/papel-do-painel";

/**
 * A sessão do backoffice — o mesmo token do login por utilizador
 * (`/api/colaboradores/login`), para a entrada por código (d75) e para o
 * administrador que troca o próprio código e continua lá dentro.
 *
 * `setIssuedAt`: a hora a que o token nasceu vai lá dentro, e é o que deixa
 * as rotas recusarem os tokens de antes de uma troca (`senhaAlteradaEm`).
 */
export async function assinarSessaoDoPainel(
  conta: {
    id: number;
    nome: string;
    papel: PapelDoPainel;
  },
  // d184: a renovação pelo batimento mantém a duração da sessão que renova.
  duracaoSegundos: number = DURACAO_SESSAO_ADMIN_SEGUNDOS,
): Promise<string> {
  return new jose.SignJWT({
    id: conta.id,
    nome: conta.nome,
    isAdmin: conta.papel === "admin" ? 1 : 0,
    papel: conta.papel,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${Math.round(duracaoSegundos)}s`)
    .sign(getColaboradorSecretKey());
}

/** O mesmo token no cookie httpOnly que o middleware verifica. */
export function porCookieDaSessao(
  resposta: NextResponse,
  token: string,
  duracaoSegundos: number = DURACAO_SESSAO_ADMIN_SEGUNDOS,
): void {
  resposta.cookies.set(COOKIE_SESSAO_ADMIN, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.round(duracaoSegundos),
  });
}

/** A sessão mais longa que o backoffice dá («manter sessão», d184): 12 h. */
export const DURACAO_MAXIMA_DA_SESSAO_SEGUNDOS = 12 * 60 * 60;

/**
 * RENOVAR ENQUANTO HÁ USO — d184, 01-12-2026. Uma sessão do backoffice dura
 * 8 h (ou 12 h com «manter sessão»), contadas da última renovação: enquanto
 * uma janela estiver aberta, o batimento de cada minuto pede isto, e quando já
 * passou mais de uma hora desde que o token nasceu sai um novo com a mesma
 * duração. Ninguém sai a meio do dia; um token parado (ou apanhado e guardado)
 * caduca sozinho. Devolve null quando ainda não é altura.
 */
export function duracaoARenovar(
  iat: number | undefined,
  exp: number | undefined,
  agoraSegundos: number = Math.floor(Date.now() / 1000),
): number | null {
  if (typeof iat !== "number" || typeof exp !== "number" || exp <= agoraSegundos) return null;
  if (agoraSegundos - iat < 60 * 60) return null;
  return Math.min(Math.max(exp - iat, 60 * 60), DURACAO_MAXIMA_DA_SESSAO_SEGUNDOS);
}
