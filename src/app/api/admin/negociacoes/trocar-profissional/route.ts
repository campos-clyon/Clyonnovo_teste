import { NextRequest, NextResponse } from "next/server";
import { avisarCliente, avisarProfissional, avisarProfissionaisDoPedido } from "@/lib/avisos-do-backoffice";
import { requireAdmin } from "@/lib/admin-auth-helper";
import {
  appendOrderHistory,
  registarSemFalhar,
  passarOTrabalhoAOutroProfissional,
} from "@/lib/db";
import { guiaImpedeOProfissional } from "@/lib/guia-na-base";
import { confirmouSemGuia, notaSemGuia, RECUSA_SEM_A_CONFIRMACAO_DA_GUIA } from "@/lib/guia-no-backoffice";

export const runtime = "nodejs";

/**
 * TROCAR A EMPRESA DE UM TRABALHO FECHADO — 01-10-2026.
 *
 * «Esse trabalho já foi concluído por outra empresa. Como é que o admin pode
 * marcar no painel para finalizar o pedido, e até editar a empresa?» — o #368.
 * A regra de como o negócio muda de mãos está em
 * `passarOTrabalhoAOutroProfissional`.
 *
 * NÃO AVISA NINGUÉM: quem perdeu e quem ganhou já sabem — foi um deles que fez
 * o trabalho. Fica escrito quem trocou, de quem para quem e por quanto.
 */
export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  let corpo: { pedidoId?: unknown; providerId?: unknown };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  const pedidoId = Number(corpo.pedidoId);
  const providerId = Number(corpo.providerId);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0 || !Number.isInteger(providerId) || providerId <= 0) {
    return NextResponse.json({ error: "Pedido ou profissional inválido." }, { status: 400 });
  }

  try {
    // A guia antes de contratar (04-11-2026, d10.1): passar-lhe o trabalho é contratá-lo.
    // d121 (25-11-2026): sem guia verificada, passa-se com o sim explícito; sem ele, 409 com a frase nova.
    const semGuia = await guiaImpedeOProfissional(pedidoId, providerId);
    if (semGuia && !confirmouSemGuia(corpo)) {
      return NextResponse.json(RECUSA_SEM_A_CONFIRMACAO_DA_GUIA, { status: 409 });
    }
    const r = await passarOTrabalhoAOutroProfissional(pedidoId, providerId);
    if (!r.ok) return NextResponse.json({ error: r.porque }, { status: 409 });

    const porQuem = colab?.nome ?? "a equipa";
    const valor = r.valor != null ? ` (${r.valor.toFixed(2).replace(".", ",")} €)` : "";
    // Urgência 29-11 (o #695): quem tinha a sua proposta de pé fica com ela — o resumo diz qual.
    const resumo = r.daPropostaDele
      ? `Trabalho passado de ${r.deQuem || "—"} para ${r.paraQuem} por CLYON (${porQuem})${valor}. ` +
        `Pelo valor da proposta de ${r.paraQuem} neste pedido (e as taxas dela); ${r.deQuem || "o anterior"} deixa de o ter.`
      : `Trabalho passado de ${r.deQuem || "—"} para ${r.paraQuem} por CLYON (${porQuem})${valor}. ` +
        `Mesmo valor e mesmas taxas; ${r.deQuem || "o anterior"} deixa de o ter.`;

    await appendOrderHistory(pedidoId, { type: "created", by: null, message: resumo });
    if (semGuia) await appendOrderHistory(pedidoId, { type: "note", by: null, message: notaSemGuia(porQuem) }).catch(() => {});
    await registarSemFalhar({
      acontecimento: "profissional_trocado",
      pedidoId,
      negociacaoId: r.negociacaoId,
      providerId,
      autorTipo: "clyon",
      autorNome: porQuem,
      valor: r.valor,
      resumo,
    });

    // S19 (BO35): o cliente e o profissional novo ficam a saber.
    await avisarCliente(pedidoId, "trocado", { negociacaoId: r.negociacaoId });
    await avisarProfissional(providerId, "passou_para_si", { pedidoId, negociacaoId: r.negociacaoId });

    return NextResponse.json({ ...r, resumo });
  } catch (error) {
    console.error("[api/admin/negociacoes/trocar-profissional]", error);
    return NextResponse.json({ error: "Não foi possível trocar o profissional." }, { status: 500 });
  }
}
