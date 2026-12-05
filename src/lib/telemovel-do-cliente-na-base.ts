import { telemovelDoCliente, telemovelPortugues } from "./lembrete-do-que-falta";

/**
 * O NÚMERO PARA O WHATSAPP DO CLIENTE, COM A BASE — d219b (CEO e dono,
 * 05-12-2026). A regra é a de `telemovelDoCliente` (d219, o #738): um
 * telemóvel português, sempre; um número estrangeiro, só quando é o da
 * conversa — o pedido veio do WhatsApp, ou o cliente já nos escreveu desse
 * número. Aqui vê-se a segunda parte na base, para as rotinas que só tinham o
 * número (o «recebemos o pedido», o «sem propostas», o dia dos contratados, o
 * lembrete do dia). Na dúvida (a base falhou), não: um primeiro contacto para
 * um número estrangeiro mal escrito chega a outra pessoa.
 */

/** O pedido veio da conversa do WhatsApp (`origemPedido`, como `slugDaOrigem`)? Pura. */
export function origemWhatsApp(rawOrderJson: unknown): boolean {
  try {
    const raw = (typeof rawOrderJson === "string" ? JSON.parse(rawOrderJson || "{}") : (rawOrderJson ?? {})) as Record<string, unknown>;
    const slug = raw.origemPedido ?? raw._source ?? raw.source ?? null;
    return typeof slug === "string" && slug.trim() === "whatsapp";
  } catch {
    return false;
  }
}

const digitos = (v: unknown) => {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.startsWith("00") ? d.slice(2) : d;
};

/** Este número exacto já nos escreveu pelo WhatsApp? Na dúvida, não. */
export async function oClienteJaEscreveuDeste(telefone: string): Promise<boolean> {
  const d = digitos(telefone);
  if (d.length < 9) return false;
  try {
    const { getPool } = await import("./db");
    const pool = await getPool();
    if (!pool) return false;
    const [linhas] = (await pool.execute(
      "SELECT DISTINCT telefone FROM whatsappMensagens WHERE direccao = 'in' AND RIGHT(telefone, 9) = ? LIMIT 20",
      [d.slice(-9)],
    )) as [Array<{ telefone: unknown }>, unknown];
    return linhas.some((l) => digitos(l.telefone) === d);
  } catch {
    return false;
  }
}

/** O número para o WhatsApp deste cliente, ou null — o português logo; o estrangeiro só o da conversa. */
export async function telemovelDoClienteNaBase(
  telefone: string | null | undefined,
  opcoes: { rawOrderJson?: unknown } = {},
): Promise<string | null> {
  const pt = telemovelPortugues(telefone);
  if (pt) return pt;
  if (!telemovelDoCliente(telefone, true)) return null;
  const daConversa = origemWhatsApp(opcoes.rawOrderJson) || (await oClienteJaEscreveuDeste(String(telefone)));
  return telemovelDoCliente(telefone, daConversa);
}
