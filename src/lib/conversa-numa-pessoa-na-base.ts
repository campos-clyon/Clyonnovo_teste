/**
 * d234c (06-12-2026, dono: «Não, lembretes seguem») — A ENTREGA, LIDA NA BASE.
 *
 * Ver `conversa-numa-pessoa.ts`. A entrega em vigor deste número (a de uma
 * resposta à mão que já voltou à Vitória não conta, d116), o motivo e quem a
 * fez — e, só nas antigas sem motivo, a última mensagem nossa do fio. Quem
 * decide é `aEntregaTravaOAutomatico`.
 */
import { aEntregaTravaOAutomatico, ultimaNossa } from "./conversa-numa-pessoa";

/**
 * A CONVERSA DESTE NÚMERO TRAVA O AUTOMÁTICO (propostas, lembretes da
 * validade, seguimento)? Sem entrega, ou com a entrega de quem só escreveu
 * pelo telemóvel (o orçamento à mão, o «*»), não. Sem conseguir ler a base,
 * sim (falha fechada, como a d234b).
 */
export async function conversaTravaOAutomatico(telefone: string | null | undefined): Promise<boolean> {
  const tel = String(telefone ?? "");
  if (tel.replace(/\D/g, "").length < 9) return false;
  try {
    const db = await import("./db");
    const vigor = await db.entregaEmVigorWhatsApp(tel);
    if (!vigor) return false;
    const motivo = await db.motivoDaEntregaWhatsApp(tel);
    const semMotivo = !String(motivo ?? "").trim();
    const fio = semMotivo ? await db.mensagensDoNumeroWhatsApp(tel, 20) : null;
    return aEntregaTravaOAutomatico({ motivo, quem: vigor.quem, ultimaNossa: ultimaNossa(fio) });
  } catch {
    return true;
  }
}
