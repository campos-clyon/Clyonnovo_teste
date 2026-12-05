import { fazManutencaoDaCasa, servicosPorExtenso } from "./servicos-da-vitoria";
import { semFalarDaImagem } from "./sem-falar-da-imagem";
import { iaDisponivel, MODELO_DA_IA, perguntarAoModelo } from "./modelo-da-ia";

/**
 * O QUE SE VÊ NUMA FOTOGRAFIA DO CLIENTE — 21-10-2026.
 *
 * *«Quer que a Vitória passe também a ver o que está nas imagens?» — «Sim,
 * quero.»* — o dono, no dia a seguir a ela ter aprendido a agradecê-las.
 *
 * A ponte traz a fotografia já descarregada; o modelo (o Claude Sonnet desde a
 * d228, 05-12-2026 — era o Gemini) diz numa frase o que nela é para levar ou
 * fazer. A frase fica no fio a seguir à marca — «[fotografia] cerca de 30
 * sacos de entulho numa sala» —, vai para a descrição do pedido, e quando o
 * cliente ainda não disse o serviço é por ela que a Vitória o adivinha (e
 * diz que adivinhou, para ele corrigir).
 *
 * Cada fotografia é uma chamada ao modelo, e isso custa: só se vêem as de
 * quem ainda não tem pedido, e só as primeiras de cada rajada
 * (`IMAGENS_VISTAS_POR_RAJADA`). Os vídeos não se vêem — a ponte não os
 * descarrega.
 */

/** Quantas fotografias de uma rajada se mostram ao modelo — o resto conta, mas não se vê. */
export const IMAGENS_VISTAS_POR_RAJADA = 6;

/*
 * O QUE A CLYON FAZ, DITO AO MODELO, É A LISTA DO SITE — 25-10-2026.
 *
 * Dizia «recolhas, esvaziamentos e mudanças», e a manutenção da casa
 * (reparações e remodelações) voltou nesse dia: uma torneira a pingar ou uma
 * parede por pintar também são «para fazer», e é pela frase que a Vitória
 * adivinha o serviço (`aplicarOQueSeViu`). A frase dos serviços sai de
 * `servicosPorExtenso`, e a das reparações só enquanto a manutenção lá estiver.
 */
export const INSTRUCAO_DA_IMAGEM =
  `Esta fotografia foi enviada por WhatsApp por um cliente da CLYON, uma plataforma portuguesa que liga clientes a parceiros de ${servicosPorExtenso()}, ` +
  "para pedir um orçamento. Diz numa frase curta (no máximo 20 palavras), " +
  "em português de Portugal, o que se vê que é para levar ou fazer: o tipo de coisas e mais ou menos " +
  "quantas, e o sítio se se perceber (sótão, garagem, sala, rua, quintal). Chama as coisas pelo nome: " +
  "«entulho» (sacos de obra, tijolos, caliça, terra), «móveis» (sofá, mesa, armário, cama…), " +
  "«eletrodomésticos», «colchão», «caixas», «sacos», «ramos e restos de jardim». " +
  (fazManutencaoDaCasa()
    ? "Se for um arranjo na casa, diz o que é para reparar, pintar ou remodelar, e onde " +
      "(«torneira a pingar na cozinha», «parede para pintar na sala», «casa de banho para remodelar»). "
    : "") +
  "Começa logo pelas coisas, sem «Na imagem» nem «Vejo». Sem preços, sem cumprimentos, sem falar de pessoas. " +
  "Se a fotografia não mostrar nada para levar ou fazer (uma captura de ecrã, um documento, uma pessoa, " +
  "uma paisagem), devolve exatamente: (nada)";

/** A frase do modelo, limpa — ou `null` quando não há nada para levar. Pura. */
export function limparOQueSeVe(bruto: string | null | undefined): string | null {
  if (!bruto) return null;
  let t = bruto
    .trim()
    .replace(/^["“«']+|["”»']+$/g, "")
    .replace(/^(na|nesta)\s+(imagem|fotografia|foto)[^,:]*[,:]\s*/i, "")
    .replace(/^vejo\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  // d141: nem «a imagem mostra», nem «na fotografia 2» a meio da frase.
  t = semFalarDaImagem(t);
  if (!t || /^\(?\s*nada\s*\)?\.?$/i.test(t)) return null;
  t = t.replace(/[.\s]+$/, "");
  return `${t.charAt(0).toLowerCase()}${t.slice(1)}`.slice(0, 300);
}

/**
 * Pergunta ao modelo o que se vê. Nunca atira: sem chave, sem resposta ou
 * com o modelo em baixo, devolve `null` — e a fotografia conta na mesma,
 * como antes, só sem a frase.
 */
/**
 * O TERMÓMETRO DESTE USO — 27-10-2026 (d7). Ver `saude-da-ia.ts`. Nunca atira.
 */
async function anotar(uso: "tradutor" | "leitura" | "imagem", motivo: string | null): Promise<void> {
  try {
    const { anotarSaudeDaIa } = await import("./saude-da-ia-na-base");
    await anotarSaudeDaIa(uso, motivo);
  } catch {
    /* sem base, sem termómetro — e o resto segue na mesma */
  }
}

export async function verAImagem(base64: string, mime: string | null): Promise<string | null> {
  // Sem chave não se anota aqui: a passagem da leitura das conversas já o diz (d7).
  if (!iaDisponivel() || !base64) return null;
  const comecou = Date.now();
  try {
    /*
     * Pouco tempo de propósito: a resposta ao cliente ainda espera pela rajada
     * depois disto, e a rota da ponte tem 60 s ao todo. 20 s, como a escada
     * do Gemini (14 + 6); a nova tentativa de um 429/529 cabe lá dentro.
     */
    const r = await perguntarAoModelo({
      uso: "imagem",
      sistema: INSTRUCAO_DA_IMAGEM,
      guardarInstrucoes: false,
      partes: [{ imagem: base64, mime }, "O que se vê nesta fotografia que seja para levar ou fazer?"],
      segundos: 20,
      maxTokens: 1500,
    });
    const visto = limparOQueSeVe(r.texto);
    console.log(`[whatsapp/imagem] ${r.modelo}: ${visto ? `«${visto.slice(0, 60)}»` : "nada para levar"}, ${Date.now() - comecou} ms`);
    await anotar("imagem", null);
    return visto;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[whatsapp/imagem] ${MODELO_DA_IA} falhou aos ${Date.now() - comecou} ms:`, msg);
    await anotar("imagem", `${MODELO_DA_IA}: ${msg}`);
    return null;
  }
}
