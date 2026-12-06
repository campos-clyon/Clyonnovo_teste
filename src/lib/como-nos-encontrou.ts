/*
 * «JÁ AGORA, COMO NOS ENCONTROU?» — d233 (CEO e dono, 06-12-2026).
 *
 * Quase metade das conversas do WhatsApp chega sem código de origem: a pessoa
 * escreveu à mão (o perfil do Google, uma recomendação, o número guardado). A
 * estratégia orgânica de 06-12 pede que a Vitória pergunte, UMA vez e de
 * forma leve, a quem chegou sem código — nunca a primeira coisa, nunca a
 * atrasar o pedido. Por isso a pergunta vai no fim da mensagem «Pedido #N
 * registado!»: o pedido já existe, já seguiu o seu caminho, e a pergunta é
 * só um «já agora».
 *
 * A resposta grava-se no pedido (`origemDita` no rawOrderJson, ao lado do
 * `codigoDeOrigem`), só se o pedido ainda não tiver origem conhecida — nunca
 * sobrescreve. Se não responder, não se insiste. A parceiros não se pergunta.
 *
 * Aqui só as regras puras; a base em `como-nos-encontrou-na-base.ts`.
 */

/** A pergunta, tal e qual — é também a marca pela qual se reconhece no fio. */
export const PERGUNTA_COMO_NOS_ENCONTROU =
  "Já agora, como nos encontrou? (Google, Instagram, Facebook, recomendação de alguém…)";

/** O obrigado a quem respondeu só isso. */
export const OBRIGADA_POR_NOS_DIZER = "Obrigada por nos dizer! Fica anotado.";

/** Os canais que a resposta pode dar. */
export const CANAIS_DITOS = {
  google: "Google",
  instagram: "Instagram",
  facebook: "Facebook",
  recomendacao: "Recomendação de alguém",
  outro: "Outro",
} as const;
export type CanalDito = keyof typeof CANAIS_DITOS;

/** O que fica gravado no pedido. */
export type OrigemDita = {
  canal: CanalDito;
  /** As palavras dele, curtas (até 120 caracteres). */
  palavras: string;
  /** Quando respondeu (ISO). */
  em: string;
};

const semAcentos = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Ele trouxe a marca da pergunta? (lê-se sem acentos e sem as reticências). */
export function eAPerguntaDaOrigem(texto: string | null | undefined): boolean {
  return typeof texto === "string" && /ja agora,? como nos encontrou\?/.test(semAcentos(texto));
}

/** A conversa já tem a pergunta, numa mensagem que saiu? (uma vez por cliente). */
export function jaPerguntouNoFio(fio: ReadonlyArray<{ direccao?: string; texto?: string }> | null | undefined): boolean {
  return Array.isArray(fio) && fio.some((m) => m?.direccao === "out" && eAPerguntaDaOrigem(m.texto));
}

/** O pedido da mensagem que levou a pergunta: «Pedido #812 registado! … como nos encontrou?» → 812. */
export function pedidoDaPergunta(textoQueSaiu: string | null | undefined): number | null {
  if (!eAPerguntaDaOrigem(textoQueSaiu)) return null;
  const m = String(textoQueSaiu).match(/pedido #(\d+)/i);
  return m ? Number(m[1]) : null;
}

/*
 * AS PALAVRAS DE CADA CANAL. Em português e nas línguas que a Vitória fala
 * (inglês, francês, espanhol). A ordem conta: «uma amiga viu no Instagram» é
 * Instagram (o canal), e só sem canal nenhum é uma recomendação.
 */
const PISTAS: Array<{ canal: Exclude<CanalDito, "outro">; re: RegExp }> = [
  { canal: "instagram", re: /\b(instagram|insta|ig)\b/ },
  { canal: "facebook", re: /\b(facebook|face|fb)\b/ },
  { canal: "google", re: /\b(google|gogle|googl|pesquis\w*|procur\w* na (internet|net)|internet|maps|search\w*|recherch\w*|busqu\w*|busca\w*)\b/ },
  {
    canal: "recomendacao",
    // Sem «mãe», «pai», «filho» soltos: «as fotografias da casa da minha mãe» não é uma recomendação.
    re: /\b(recomend\w*|recommand\w*|recommend\w*|indicou|indicaram|indicacao|amig[oa]s?|friends?|amie?s?|vizinh[oa]s?|neighbou?rs?|vecin[oa]s?|familiar(es)?|conhecid[oa]s?|colegas?|boca a boca|word of mouth|(me|nos) (disse|disseram|falou|falaram|passou|passaram|deu|deram)\b|disseram-me|falaram-me|passaram-me|deram-me|referred|referral)\b/,
  },
];

/** Outros sítios ditos, que não são nenhum dos de cima. */
const OUTROS =
  /\b(tiktok|youtube|olx|fixando|zaask|idealista|custo justo|linkedin|panfleto|folheto|flyer|ja conhecia|ja tinha o (numero|contacto)|cliente antig[oa]|ja (fiz|tinha feito) (um )?pedido|ja usei)\b/;

/**
 * O canal que a resposta diz — ou null quando não fala da origem (uma
 * fotografia, uma pergunta, «obrigado»). Uma resposta que não se lê não se
 * grava, e não se volta a perguntar.
 */
export function canalDaResposta(texto: string | null | undefined): CanalDito | null {
  const t = semAcentos(String(texto ?? "")).replace(/\s+/g, " ").trim();
  if (!t) return null;
  for (const p of PISTAS) if (p.re.test(t)) return p.canal;
  if (OUTROS.test(t)) return "outro";
  return null;
}

/**
 * A resposta é SÓ a origem? (curta e sem pergunta: «Instagram», «Pelo
 * Google», «Foi uma amiga que me recomendou»). Então agradece-se e acaba
 * aqui; com mais coisas («Google. E podem vir sábado?»), grava-se a origem
 * em silêncio e a mensagem segue o caminho de sempre.
 */
export function eSoARespostaDaOrigem(texto: string | null | undefined): boolean {
  const t = String(texto ?? "").trim();
  if (!t || /\?/.test(t) || canalDaResposta(t) == null) return false;
  return t.split(/\s+/).filter(Boolean).length <= 8;
}

/** As palavras dele para o pedido: uma linha, até 120 caracteres. */
export function palavrasDaOrigem(texto: string): string {
  const t = texto.replace(/\s+/g, " ").trim();
  return t.length > 120 ? `${t.slice(0, 119)}…` : t;
}

/** O rawOrderJson já diz de onde veio? (código do WhatsApp, visita ao site, ou dito antes). */
export function origemConhecidaNoPedido(raw: Record<string, unknown> | null | undefined): boolean {
  if (!raw) return false;
  const tem = (v: unknown) =>
    v != null && v !== "" && !(typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0);
  return tem(raw.codigoDeOrigem) || tem(raw.origemDaVisita) || tem(raw.origemDita);
}

/** Um pedido anterior do número, no que esta regra precisa dele. */
export type PedidoAnteriorDaOrigem = {
  /** Já tem origem conhecida (`origemConhecidaNoPedido`). */
  origemConhecida: boolean;
  /** Já se lhe perguntou (`origemPerguntada` no rawOrderJson). */
  perguntada: boolean;
};

/**
 * PERGUNTA-SE? Só a um cliente (nunca a um parceiro), cuja conversa chegou sem
 * código de origem, que não tem pedidos anteriores com origem nem já ouviu a
 * pergunta (nesta conversa ou num pedido anterior).
 */
export function devePerguntarComoNosEncontrou(x: {
  /** O código da conversa (`origemDaConversa`): com ele, já se sabe. */
  codigoDaConversa: string | null;
  /** É o número de um parceiro. */
  eParceiro: boolean;
  /** Os OUTROS pedidos do número (sem o que acabou de nascer). */
  pedidosAnteriores: readonly PedidoAnteriorDaOrigem[];
  /** A pergunta já saiu nesta conversa. */
  jaPerguntadaNoFio: boolean;
}): boolean {
  if (x.codigoDaConversa) return false;
  if (x.eParceiro) return false;
  if (x.jaPerguntadaNoFio) return false;
  return !x.pedidosAnteriores.some((p) => p.origemConhecida || p.perguntada);
}

/** A linha do histórico do pedido: «Como nos encontrou (dito pelo cliente no WhatsApp): Instagram.» */
export function linhaDoHistoricoDaOrigem(canal: CanalDito): string {
  return `Como nos encontrou (dito pelo cliente no WhatsApp): ${CANAIS_DITOS[canal]}.`;
}

/** O canal gravado num pedido, por extenso — ou null. Para quem lê o pedido (Mesa, «De onde vêm os clientes»). */
export function origemDitaPorExtenso(raw: Record<string, unknown> | null | undefined): string | null {
  const o = raw?.origemDita as Partial<OrigemDita> | undefined;
  if (!o || typeof o !== "object" || typeof o.canal !== "string" || !(o.canal in CANAIS_DITOS)) return null;
  return `${CANAIS_DITOS[o.canal as CanalDito]} (dito pelo cliente)`;
}

/** Quanto tempo a pergunta fica à espera da resposta: depois disso, já não se lê. */
export const HORAS_PARA_A_RESPOSTA_DA_ORIGEM = 72;

/**
 * O pedido da pergunta que ainda espera resposta, no fim do fio: a última
 * mensagem com a pergunta, há menos de 72 h, sem mais de quatro mensagens dele
 * depois (fotografias, um «obrigado») — mais do que isso, a conversa seguiu e
 * já não se lê nada como a resposta. Os automáticos que saíram depois («Recebi
 * a fotografia…») não a tapam.
 */
export function pedidoDaPerguntaNoFio(
  fio: ReadonlyArray<{ direccao?: string; texto?: string; haSegundos?: number | null }> | null | undefined,
): number | null {
  if (!Array.isArray(fio)) return null;
  let dele = 0;
  for (let i = fio.length - 1; i >= 0; i--) {
    const m = fio[i];
    if (m?.direccao === "in") {
      if (++dele > 4) return null;
      continue;
    }
    if (m?.direccao !== "out") continue;
    const id = pedidoDaPergunta(m.texto);
    if (id == null) continue;
    if (m.haSegundos != null && m.haSegundos > HORAS_PARA_A_RESPOSTA_DA_ORIGEM * 3600) return null;
    return id;
  }
  return null;
}
