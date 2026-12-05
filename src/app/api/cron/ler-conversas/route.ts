import { NextRequest, NextResponse } from "next/server";
import { registarSemFalhar } from "@/lib/db";
import { carimbarPassagem } from "@/lib/passagens-das-rotinas";
import { lerAsConversasParadas } from "@/lib/ler-as-conversas";
import { bearerConfere } from "@/lib/segredo-igual";

/**
 * A VITÓRIA LÊ AS CONVERSAS PARADAS — de 15 em 15 minutos (21-10-2026).
 *
 * Ver `ler-as-conversas.ts`: lê as que têm novidades e estão paradas há duas
 * horas, e fecha sozinha as que acabaram, com o porquê. Nunca escreve ao
 * cliente.
 */

export const runtime = "nodejs";

export const maxDuration = 120;

export async function GET(req: NextRequest) {
  // Falha fechada, como os outros crons: sem CRON_SECRET, recusa.
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron/ler-conversas] CRON_SECRET não definido — recusado");
    return NextResponse.json({ error: "Não configurado" }, { status: 503 });
  }
  if (!bearerConfere(req.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  /*
   * d225 (05-12-2026): ANTES DE LER, FECHAM-SE SOZINHAS as que não pedem nada —
   * o cliente calado há 3 dias sem nada nosso pendente, os cartões sem
   * mensagens, os pedidos acabados ou marcados sem nada pendente, os avisos
   * aos parceiros que não pedem resposta (`fecho-sozinho-das-conversas.ts`).
   * Uma mensagem nova reabre. Se falhar, a leitura corre na mesma.
   */
  let fechoSozinho: { fechadas: number; porMotivo: Record<string, number> } | null = null;
  try {
    const { fecharSozinhasAsConversasParadas } = await import("@/lib/fecho-sozinho-das-conversas-na-base");
    fechoSozinho = await fecharSozinhasAsConversasParadas();
    if (fechoSozinho.fechadas > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "fecho das conversas paradas",
        resumo: `Fecharam sozinhas ${fechoSozinho.fechadas} conversa(s) sem nada pendente (d225).`,
        detalhe: { porMotivo: fechoSozinho.porMotivo },
      });
    }
  } catch (e) {
    console.error("[cron/ler-conversas] o fecho das paradas falhou:", e instanceof Error ? e.message : e);
  }

  try {
    /*
     * Cada passagem carimbada (27-10-2026, d7): sem chave, com leituras
     * falhadas ou parada pelo relógio, diz-se — dantes só se escrevia quando
     * fechava alguma, e uma Vitória que falhava todas parecia sem trabalho.
     */
    const r = await carimbarPassagem("ler-conversas", () => lerAsConversasParadas(), (p) => ({
      ok: Boolean(process.env.ANTHROPIC_API_KEY) && p.falhas === 0,
      motivo: !process.env.ANTHROPIC_API_KEY
        ? "sem ANTHROPIC_API_KEY — a Vitória não consegue ler"
        : [
            p.falhas > 0 ? `${p.falhas} leitura(s) falharam` : null,
            p.deixadasPeloRelogio > 0 ? `${p.deixadasPeloRelogio} deixada(s) para a passagem seguinte (tempo)` : null,
          ]
            .filter(Boolean)
            .join("; ") || null,
      detalhe: { lidas: p.lidas, fechadas: p.fechadas, falhas: p.falhas, porLer: p.porLer, deixadasPeloRelogio: p.deixadasPeloRelogio },
    }));
    if (r.fechadas > 0 || r.falhas > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "leitura das conversas",
        resumo:
          `A Vitória leu ${r.lidas} conversa(s) e fechou ${r.fechadas}; ficam ${r.porLer} por ler.` +
          (r.falhas > 0 ? ` ${r.falhas} leitura(s) falharam.` : ""),
        detalhe: { linhas: r.linhas.slice(0, 40) },
      });
    }
    return NextResponse.json({ ok: true, ...r, fechoSozinho });
  } catch (error) {
    console.error("[cron/ler-conversas]", error);
    return NextResponse.json({ error: "Erro na leitura das conversas" }, { status: 500 });
  }
}
