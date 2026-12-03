/**
 * EDITAR A MENSAGEM DAS PROPOSTAS — d208 (CEO e dono, 03-12-2026).
 *
 * Uma proposta nova que chega até 15 min depois da mensagem das propostas
 * entra NESSA mensagem (o WhatsApp deixa editar durante 15 min), em vez de
 * sair outra. O site põe na fila uma linha com `editar` (o id do WhatsApp da
 * mensagem que saiu, que a ponte lhe devolveu no PATCH) e o texto novo; aqui
 * vai-se buscar a mensagem e edita-se.
 *
 * whatsapp-web.js 1.34.7: `client.getMessageById(id)` e `Message.edit(texto)`,
 * que devolve a mensagem editada, ou null quando o WhatsApp já não deixa
 * (`canEditText` falso: passou o prazo, ou não é nossa). Qualquer falha é uma
 * `EdicaoQueNaoSaiu`: não adianta tentar outra vez — o site risca a edição e
 * manda a linha curta no lugar dela.
 *
 * Separado do index.js para se poder testar sem o Chromium.
 */

export class EdicaoQueNaoSaiu extends Error {}

/** Edita a mensagem `waId` para `texto`. Devolve o id da mensagem editada; atira `EdicaoQueNaoSaiu`. */
export async function editarMensagem(client, waId, texto) {
  if (!waId || !String(texto ?? "").trim()) throw new EdicaoQueNaoSaiu("sem mensagem ou sem texto");
  let msg;
  try {
    msg = await client.getMessageById(waId);
  } catch (e) {
    throw new EdicaoQueNaoSaiu(`não encontrei a mensagem (${e?.message ?? e})`);
  }
  if (!msg) throw new EdicaoQueNaoSaiu("a mensagem já não está no WhatsApp Web");
  if (!msg.fromMe) throw new EdicaoQueNaoSaiu("a mensagem não é nossa");
  if (typeof msg.edit !== "function") throw new EdicaoQueNaoSaiu("esta versão do whatsapp-web.js não edita");
  let editada;
  try {
    editada = await msg.edit(texto);
  } catch (e) {
    throw new EdicaoQueNaoSaiu(`o WhatsApp recusou a edição (${e?.message ?? e})`);
  }
  if (!editada) throw new EdicaoQueNaoSaiu("o WhatsApp já não deixa editar (passou o prazo)");
  return editada.id?._serialized ?? waId;
}

/** O PATCH de uma mensagem que saiu: o id da fila e, se houver, o id que o WhatsApp lhe deu. */
export function corpoDaConfirmacao(id, waId) {
  return waId ? { ids: [id], waIds: { [id]: waId } } : { ids: [id] };
}
