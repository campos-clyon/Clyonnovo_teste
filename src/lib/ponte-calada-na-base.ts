import { getPool, quandoAPonteVeio } from "./db";
import { segundosDesde } from "./ponte-viva";
import { decidirAvisoDaPonte, ponteEmAvaria } from "./rotinas";
import { BUSINESS_EMAIL } from "./seo-data";

/**
 * A PONTE CALADA — 01-12-2026 (decisão d33).
 *
 * Calada há mais de 5 min entre as 8h e as 23h de Lisboa: soma 1 às rotinas
 * vermelhas (`contarRotinasVermelhas`, painel «Rotinas») e manda UM email ao
 * dono por avaria — nunca por WhatsApp (a ponte é o WhatsApp), nunca a
 * clientes nem parceiros. A régua é pura (`decidirAvisoDaPonte`, em
 * `rotinas.ts`); aqui só se lê o carimbo e se guarda o «já avisei».
 *
 * UMA VEZ POR AVARIA: `whatsappEstado.ponteAvisadaEm` fica preenchida depois
 * do aviso e só volta a NULL quando a ponte volta (carimbo com menos de 1 min).
 * A reserva é um UPDATE condicional — duas passagens ao mesmo tempo não
 * mandam dois emails — e desfaz-se se o email falhar.
 */

/** Há quantos segundos a ponte veio cá (null: nunca veio). Nunca atira. */
export async function haQuantoAPonteVeio(agora = new Date()): Promise<number | null> {
  const quando = await quandoAPonteVeio();
  return segundosDesde(quando, agora);
}

/** O selo: 1 se a ponte está em avaria agora, senão 0. Nunca atira. */
export async function pontePesaNoSelo(agora = new Date()): Promise<number> {
  try {
    return ponteEmAvaria(await haQuantoAPonteVeio(agora), agora) ? 1 : 0;
  } catch {
    return 0;
  }
}

export function textoDoAvisoDaPonte(haSegundos: number): { assunto: string; texto: string } {
  const min = Math.max(5, Math.round(haSegundos / 60));
  return {
    assunto: "A ponte do WhatsApp está calada",
    texto:
      `A ponte do WhatsApp não dá sinal há cerca de ${min} min. ` +
      `Enquanto estiver calada, a Vitória não lê nem responde às conversas.\n\n` +
      `Vê o Railway (a ponte pode precisar de ser reemparelhada) e o selo «Rotinas» das Configs. ` +
      `Este aviso só sai uma vez por avaria; quando a ponte voltar, fica armado para a próxima.`,
  };
}

/**
 * Chamada pela passagem do assistente (de 10 em 10 min). Devolve o que fez.
 * `enviar` é injectável para os testes; por omissão é o email do seguimento.
 */
export async function avisarSeAPonteCalou(
  agora = new Date(),
  enviar?: (p: { para: string; assunto: string; texto: string }) => Promise<boolean>,
): Promise<"enviado" | "falhou" | "rearmado" | "nada"> {
  try {
    const haSegundos = await haQuantoAPonteVeio(agora);
    const pool = await getPool();
    if (!pool) return "nada";
    const [rows] = (await pool.execute("SELECT ponteAvisadaEm FROM whatsappEstado WHERE id = 1")) as [
      Array<{ ponteAvisadaEm: unknown }>,
      unknown,
    ];
    const jaAvisada = rows[0]?.ponteAvisadaEm != null;
    const decisao = decidirAvisoDaPonte({ haSegundos, agora, jaAvisada });
    if (decisao === "rearmar") {
      await pool.execute("UPDATE whatsappEstado SET ponteAvisadaEm = NULL WHERE id = 1");
      return "rearmado";
    }
    if (decisao !== "enviar" || haSegundos == null) return "nada";
    // Reserva atómica: só quem a ganha manda o email.
    const [r] = (await pool.execute(
      "UPDATE whatsappEstado SET ponteAvisadaEm = NOW() WHERE id = 1 AND ponteAvisadaEm IS NULL",
    )) as [{ affectedRows?: number }, unknown];
    if (!r?.affectedRows) return "nada";
    const { assunto, texto } = textoDoAvisoDaPonte(haSegundos);
    const mandar = enviar ?? (await import("./seguimento-da-app-envio")).enviarEmailDoSeguimento;
    // Só ao dono (a caixa da CLYON) — nunca a clientes nem parceiros.
    const ok = await mandar({ para: BUSINESS_EMAIL, assunto, texto }).catch(() => false);
    if (!ok) {
      await pool.execute("UPDATE whatsappEstado SET ponteAvisadaEm = NULL WHERE id = 1").catch(() => {});
      return "falhou";
    }
    return "enviado";
  } catch (e) {
    console.error("[ponte calada]", e instanceof Error ? e.message : e);
    return "nada";
  }
}
