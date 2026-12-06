import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import {
  caminhoDosPedidos,
  eCanalDoCaminho,
  ePeriodoDoCaminho,
  eServicoDoCaminho,
  intervaloDoPeriodo,
  mesAMes,
  mesesDesde,
  pedidosDoPeriodo,
} from "@/lib/caminho-dos-pedidos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * O CAMINHO DOS PEDIDOS — d239 (06-12-2026). O bloco do topo da secção Leads:
 * só números e números de pedido, sem nomes nem telefones nem dinheiro. Quem
 * vê os Leads vê isto (`requireAdmin`, como as origens). Só leitura.
 *
 * ?periodo=7d|30d|desde-1-11|mes-AAAA-MM  &servico=recolhas|…  &canal=G|A|…
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  const q = new URL(req.url).searchParams;
  const p = q.get("periodo");
  const periodo = ePeriodoDoCaminho(p) ? p : "desde-1-11";
  const s = q.get("servico");
  const c = q.get("canal");
  const filtros = { servico: eServicoDoCaminho(s) ? s : null, canal: eCanalDoCaminho(c) ? c : null };
  try {
    const { pedidosDoCaminhoDaBase } = await import("@/lib/caminho-dos-pedidos-na-base");
    const pedidos = await pedidosDoCaminhoDaBase();
    const agora = new Date();
    const intervalo = intervaloDoPeriodo(periodo, agora);
    const caminho = caminhoDosPedidos(pedidosDoPeriodo(pedidos, intervalo, filtros), periodo, intervalo);
    const primeiro = pedidos.reduce<Date | null>((m, x) => (x.criadoEm && (!m || x.criadoEm < m) ? x.criadoEm : m), null);
    const meses = mesesDesde(primeiro, agora);
    return NextResponse.json({ caminho, meses, mesAMes: mesAMes(pedidos, meses, agora, filtros), filtros });
  } catch (e) {
    console.error("[api/admin/caminho-dos-pedidos]", e);
    return NextResponse.json({ error: "Não foi possível ler o caminho dos pedidos." }, { status: 500 });
  }
}
