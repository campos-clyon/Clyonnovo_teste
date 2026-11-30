import { NextRequest, NextResponse } from "next/server";
import { getPool, perfilDoProfissional } from "@/lib/db";
import { tokenDoProfissional } from "@/lib/profissional-auth";
import { sessaoActivaDoProfissional } from "@/lib/sessao-activa-do-profissional";
import { limitarRotaPublica } from "@/lib/limite-rota-publica";
import { gerarPagamentoNaCarteira } from "@/lib/pagar-na-carteira";
import { negociacoesAPagarDoProfissional } from "@/lib/dividas-a-pagar-na-carteira";

export const runtime = "nodejs";

/**
 * O PARCEIRO PAGA À CLYON, NA CARTEIRA — d167 (CEO e dono, 30-11-2026).
 *
 * «No momento em que o profissional clicar em pagar, já aparece a entidade e a
 *  referência. Ou o MB Way.» — o dono. Já não há uma referência por trabalho:
 * este botão gera, na hora, UMA referência Multibanco (ou um pedido MB WAY)
 * pelo total do que deve — ou só dos trabalhos marcados em «Pagar só alguns
 * trabalhos» (`negociacoes`). A anterior viva fica substituída.
 *
 * Uma app antiga que ainda mande um só `negociacaoId` recebe o mesmo: um
 * pagamento na carteira só desse trabalho.
 *
 * O id do corpo NUNCA é a autorização: os trabalhos têm de ser dele (é a
 * sessão que o diz), e a conta não vem do ecrã — é a de sempre, no servidor.
 */
export async function POST(req: NextRequest) {
  const sessao = await sessaoActivaDoProfissional(tokenDoProfissional(req));
  if (!sessao) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  // Cada pedido é uma ida ao euPago (e, no MB WAY, uma notificação no telemóvel).
  const limite = await limitarRotaPublica(req, "profissional-divida", 10, 600);
  if (limite.erro) return limite.erro;

  let corpo: { negociacaoId?: unknown; negociacoes?: unknown; metodo?: unknown; telemovel?: unknown };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const metodo = corpo.metodo === "mbway" ? "mbway" : "multibanco";

  let marcadas: number[] | null = null;
  if (Array.isArray(corpo.negociacoes)) {
    marcadas = corpo.negociacoes.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (marcadas.length === 0) return NextResponse.json({ error: "Marque pelo menos um trabalho." }, { status: 400 });
  } else if (corpo.negociacaoId != null) {
    // A app antiga: um trabalho só.
    const negociacaoId = Number(corpo.negociacaoId);
    if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) {
      return NextResponse.json({ error: "Trabalho não indicado." }, { status: 400 });
    }
    const pool = await getPool();
    if (!pool) return NextResponse.json({ error: "Base indisponível" }, { status: 503 });
    const [linhas] = (await pool.execute("SELECT providerId FROM negociacoes WHERE id = ? LIMIT 1", [negociacaoId])) as [
      Array<{ providerId: number }>,
      unknown,
    ];
    // «Não existe» e «não é seu» respondem igual — ver `acesso-ao-pagamento.ts`.
    if (!linhas[0] || Number(linhas[0].providerId) !== sessao.providerId) {
      return NextResponse.json({ error: "Trabalho não encontrado." }, { status: 404 });
    }
    marcadas = [negociacaoId];
  }

  const [porPagar, perfil] = await Promise.all([
    negociacoesAPagarDoProfissional(sessao.providerId),
    perfilDoProfissional(sessao.providerId),
  ]);
  const r = await gerarPagamentoNaCarteira(sessao.providerId, {
    metodo,
    telemovel: typeof corpo.telemovel === "string" ? corpo.telemovel : null,
    telemovelDoPerfil: typeof perfil?.phone === "string" ? perfil.phone : null,
    porPagar,
    marcadas,
    autor: { tipo: "profissional", nome: "o parceiro, na carteira" },
  });
  if (!r.ok) return NextResponse.json({ error: r.porque }, { status: 400 });
  const a = r.agrupado;
  return NextResponse.json({
    ok: true,
    reaproveitada: r.reaproveitado,
    referencia: {
      metodo: a.metodo,
      entidade: a.entidade,
      referencia: a.referencia,
      expiraEm: a.expiraEm,
      valor: a.valor,
    },
    pagamento: { id: a.id, total: a.valor, negociacoes: r.itens.map((i) => i.negociacaoId) },
  });
}
