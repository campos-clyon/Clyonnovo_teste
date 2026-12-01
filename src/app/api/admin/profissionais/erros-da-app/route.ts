import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { resumoDosErrosDasApps } from "@/lib/db";
import { DIAS_DOS_ERROS } from "@/lib/erros-da-app";
import { sinaisParaOBackoffice } from "@/lib/sinais-da-app-de-cliente-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * OS ERROS DA APP CLYON PRO, PARA A EQUIPA — 25-10-2026.
 *
 * Quantos houve nos últimos 7 dias e os mais recentes, agrupados (o mesmo
 * erro no mesmo ecrã e na mesma versão conta-se uma vez, com as vezes ao
 * lado). Mostra-se no bloco «Erros das apps» do Suporte (d172); a contagem de cada app e o selo do menu vêm dos mesmos números (d37, 01-12-2026).
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  try {
    // As duas apps, com a app de cada grupo (S3, 28-10-2026).
    const erros = await resumoDosErrosDasApps(DIAS_DOS_ERROS);
    // d37 (01-12-2026): os «Algo não funciona?» da app de cliente, a segunda
    // linha do bloco. Sem o email da conta (esse fica nas Contas, só para o
    // administrador); se falhar, o bloco sai só com os erros.
    let algoNaoFunciona: { id: number; texto: string; onde: string; versao: string; recebidoEm: string }[] | undefined;
    try {
      const { problemas } = await sinaisParaOBackoffice(DIAS_DOS_ERROS);
      algoNaoFunciona = problemas.map((p) => ({
        id: p.id,
        texto: p.texto,
        onde: p.onde,
        versao: p.versao,
        recebidoEm: p.recebidoEm instanceof Date ? p.recebidoEm.toISOString() : String(p.recebidoEm),
      }));
    } catch (e) {
      console.error("[admin/profissionais/erros-da-app:algo-nao-funciona]", e instanceof Error ? e.message : e);
    }
    return NextResponse.json({ dias: DIAS_DOS_ERROS, ...erros, algoNaoFunciona });
  } catch (e) {
    console.error("[admin/profissionais/erros-da-app]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Não consegui ler os erros da app." }, { status: 500 });
  }
}
