/**
 * «NO LID FOR USER» — d225 (CEO e dono, 05-12-2026).
 *
 * As propostas do #731 (quatro mensagens), e os lembretes do #724 e do #719,
 * nunca saíram: a cada ronda (de 5 em 5 s, durante 2 h) a ponte escrevia nos
 * registos «não saiu para 351… — No LID for user», e ao fim das 2 h o site
 * punha-as nas «Atrasadas na fila». Não era a hora, nem a janela da Meta, nem
 * a língua: era o número.
 *
 * O WhatsApp Web novo fala com cada pessoa por um identificador interno (o
 * LID). Para quem já nos escreveu, o telemóvel conhece-o; para quem só deixou
 * o número no site e nunca escreveu, não — e o `sendMessage` (que abre a
 * conversa com `findOrCreateLatestChat`) falha com «No LID for user». A
 * biblioteca (whatsapp-web.js 1.34.7) tem a função que o vai perguntar ao
 * servidor do WhatsApp — `window.WWebJS.enforceLidAndPnRetrieval` —, mas só a
 * usa nos grupos. Aqui usa-se antes de tentar outra vez:
 *
 *   · o servidor devolve o LID → tenta-se o envio mais uma vez, já com ele;
 *   · o servidor diz que o número não está no WhatsApp → `NumeroSemWhatsApp`:
 *     não adianta tentar de 5 em 5 s durante 2 h; o site risca a mensagem e
 *     diz na Mesa do pedido que o cliente não a recebeu;
 *   · a pergunta falha (rede, página) → o erro de antes: fica na fila, e a
 *     ronda seguinte tenta outra vez.
 *
 * Separado do index.js para se poder testar sem o Chromium.
 */

export class NumeroSemWhatsApp extends Error {}

/** O erro é o do LID que falta? */
export function eFaltaDoLid(e) {
  return /no lid for user/i.test(String(e?.message ?? e ?? ""));
}

/**
 * Pergunta ao WhatsApp pelo LID deste número (corre na página). Devolve
 * `{ lid, telefone }` (booleanos): os dois falsos = o número não está no
 * WhatsApp. Atira se a página não responder.
 */
export async function perguntarOLid(client, chatId) {
  const r = await client.pupPage.evaluate(async (id) => {
    const res = await window.WWebJS.enforceLidAndPnRetrieval(id);
    return { lid: Boolean(res && res.lid), telefone: Boolean(res && res.phone) };
  }, chatId);
  return { lid: Boolean(r?.lid), telefone: Boolean(r?.telefone) };
}

/**
 * ENVIA, E SE FALTAR O LID PERGUNTA-O E TENTA UMA VEZ MAIS. `enviar()` é o
 * envio de sempre (texto ou imagem). Atira `NumeroSemWhatsApp` quando o
 * WhatsApp diz que o número não existe; qualquer outro erro sobe tal como veio.
 */
export async function enviarComOLid(client, chatId, enviar, perguntar = perguntarOLid) {
  try {
    return await enviar();
  } catch (e) {
    if (!eFaltaDoLid(e)) throw e;
    const r = await perguntar(client, chatId);
    if (!r.lid && !r.telefone) throw new NumeroSemWhatsApp("o número não está no WhatsApp");
    return await enviar();
  }
}
