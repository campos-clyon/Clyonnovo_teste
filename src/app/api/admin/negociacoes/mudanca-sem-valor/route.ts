import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { mudancasAHoraSemValorNaMesa } from "@/lib/mudanca-a-hora-sem-valor-na-base";
import { precoPublicoDasMudancas } from "@/lib/ler-preco-publico-das-mudancas";
import { precoPublicoParaFora } from "@/lib/preco-publico-das-mudancas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * AS MUDANÇAS À HORA SEM O VALOR ENVIADO NA MESA — d14, 27-11-2026. Os pedidos
 * de mudança à hora dos últimos 30 dias, abertos, sem valor enviado ao cliente
 * e com 3 h ou mais desde que entraram. O cartão «Do nosso lado» faz deles uma
 * linha com o texto-modelo. Só leitura; só números de pedido.
 *
 * d17 (29-11-2026): leva também o preço público das mudanças (o mesmo da rota
 * pública), para o texto-modelo dizer o «desde» que o cliente viu nas páginas.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  const [pedidos, preco] = await Promise.all([mudancasAHoraSemValorNaMesa(), precoPublicoDasMudancas()]);
  return NextResponse.json({ pedidos, precoPublico: precoPublicoParaFora(preco) }, { headers: { "Cache-Control": "no-store" } });
}
