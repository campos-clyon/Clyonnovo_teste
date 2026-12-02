import { NextRequest, NextResponse, after } from "next/server";
import { criarPedidoDeAjuda, ajudasDoProfissional, perfilDoProfissional, taxasActuais } from "@/lib/db";
import { tokenDoProfissional } from "@/lib/profissional-auth";
import { sessaoActivaDoProfissional } from "@/lib/sessao-activa-do-profissional";
import { validarPedidoDeAjuda } from "@/lib/ajuda-plataforma";
import { limitarRotaPublica } from "@/lib/limite-rota-publica";
import { faturaUnicaEmVigor, novoModeloEmVigor } from "@/lib/novo-modelo";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";

export const runtime = "nodejs";

/**
 * Pedir ajuda, de dentro da conta.
 *
 * O nome e o email não vêm do formulário — vêm da sessão. Quem escreve já está
 * identificado, e pedir-lhos outra vez era dar-lhe a hipótese de escrever um
 * email errado no momento em que precisa de resposta.
 */
export async function GET(req: NextRequest) {
  const sessao = await sessaoActivaDoProfissional(tokenDoProfissional(req));
  if (!sessao) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  try {
    // As taxas em vigor vão com a lista: a resposta «Quanto é que a CLYON leva?»
    // diz a percentagem de hoje, e não uma escrita à mão (d8, 28-10-2026).
    const [linhas, taxas] = await Promise.all([ajudasDoProfissional(sessao.providerId), taxasActuais()]);
    return NextResponse.json({
      taxas,
      // O modelo das respostas pelo relógio do servidor, nunca o do navegador (d27 parte 3).
      novoModelo: novoModeloEmVigor(agoraDoModelo()),
      // d163: a fatura única já vale (contratados a partir de 16-12-2026) — o painel não tem a data.
      faturaUnica: faturaUnicaEmVigor(agoraDoModelo()),
      pedidos: linhas.map((p) => {
        let respostas: Array<{ texto: string; em: string; por: string }> = [];
        try {
          const l = JSON.parse(p.respostaJson ?? "[]");
          if (Array.isArray(l)) respostas = l;
        } catch {
          /* uma resposta corrompida não pode esconder o pedido todo */
        }
        return {
          id: p.id,
          assunto: p.assunto,
          mensagem: p.mensagem,
          estado: p.estado,
          respostas,
          createdAt: p.createdAt,
        };
      }),
    });
  } catch (error) {
    console.error("[profissionais/ajuda GET]", error);
    return NextResponse.json({ error: "Erro ao carregar" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const sessao = await sessaoActivaDoProfissional(tokenDoProfissional(req));
  if (!sessao) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  // Um travão largo: quem tem um problema a sério escreve duas ou três vezes
  // no mesmo dia, e isso não pode ser tratado como abuso.
  const limite = await limitarRotaPublica(req, "profissional-ajuda", 10, 3600);
  if (limite.erro) return limite.erro;

  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const validacao = validarPedidoDeAjuda(corpo);
  if (!validacao.ok) {
    return NextResponse.json(
      { error: validacao.erros[0].mensagem, erros: validacao.erros },
      { status: 400 },
    );
  }

  try {
    const perfil = await perfilDoProfissional(sessao.providerId);
    const id = await criarPedidoDeAjuda({
      origem: "profissional",
      providerId: sessao.providerId,
      nome: String(perfil?.name ?? sessao.nome),
      email: typeof perfil?.email === "string" ? perfil.email : null,
      assunto: validacao.dados.assunto,
      mensagem: validacao.dados.mensagem,
    });
    // d140: a equipa é avisada já (o push dos avisos da equipa), e não só pelo selo do Suporte.
    const avisar = async () => {
      const { depoisDaAjudaDaPlataforma } = await import("@/lib/mensagem-no-suporte-na-base");
      await depoisDaAjudaDaPlataforma(id, "parceiro");
    };
    try {
      after(avisar);
    } catch {
      void avisar().catch(() => {});
    }
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("[profissionais/ajuda POST]", error);
    return NextResponse.json({ error: "Não foi possível enviar" }, { status: 500 });
  }
}
