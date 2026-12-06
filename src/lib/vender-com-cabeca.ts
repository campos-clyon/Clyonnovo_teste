/*
 * VENDER COM CABEÇA — d238 (CEO e dono, 06-12-2026). PURO.
 *
 * *«Quero que a Vitória seja uma vendedora sénior muito experiente, que
 * converta muito bem e não nos deixe ter tanta desistência.»* — o dono. Duas
 * técnicas, em português de Portugal e na voz dela (segura, calorosa, sem
 * pressão, focada no que o cliente valoriza):
 *
 * 1. QUANDO O CLIENTE VEM POR INDICAÇÃO («a minha vizinha passou-me o vosso
 *    contacto»): agradece numa linha e pergunta, UMA vez e sem atrasar o
 *    pedido, o que essa pessoa lhe contou de nós. A resposta grava-se no
 *    pedido como «o que o cliente valoriza» (rapidez, preço justo, cuidado,
 *    pontualidade, simpatia, confiança), e a Vitória reforça esses pontos com
 *    o que é verdade — nunca uma promessa nova. A origem do pedido fica
 *    «Recomendação» (a d233 já não pergunta «como nos encontrou?»).
 *
 * 2. QUANDO O CLIENTE DEIXA DE RESPONDER: nada que cobre resposta («Alguma
 *    novidade?», «Conseguiu analisar?», «Segunda oportunidade…»). Os toques
 *    automáticos alternam entre TIRAR A PRESSÃO («Se agora não for o melhor
 *    momento, esteja à vontade…», com o prazo só quando há validade real) e
 *    DAR ALGO ÚTIL ligado ao pedido (uma dica curta e verdadeira do tipo de
 *    serviço, `dicaParaOServico`). O último toque fecha com a porta aberta,
 *    sem culpa. O número de toques é o de antes (não se insiste mais).
 *
 * Aqui só as regras e os textos; a base está em `vender-com-cabeca-na-base.ts`.
 * Uma frase nova da Vitória leva a tradução fixa (traducoes-fixas-da-vitoria.json).
 */

import { HORA_DO_FECHO } from "./validade-da-proposta";
import { PROPRIO_DIA } from "./frases-proibidas";

const semAcentos = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/* ── 1. A indicação ──────────────────────────────────────────────────────── */

/**
 * O CLIENTE DIZ QUE VEIO POR INDICAÇÃO? Frases em que alguém nos recomendou
 * ou lhe passou o contacto — em português, inglês, francês e espanhol. Não
 * basta a palavra solta («recomendam desmontar o sofá?» não é uma
 * indicação): tem de haver quem recomendou, passou o contacto ou nos usou.
 */
const INDICACAO = new RegExp(
  [
    // pt
    "recomendou(?:-nos|-vos|-me)?",
    "recomendaram(?:-nos|-vos|-me)?",
    "(?:me|nos) recomend(?:ou|aram)",
    "foi-me recomendad[oa]",
    "fui recomendad[oa]",
    "por recomendacao",
    "recomendacao d[eoa]s?\\s",
    "indic(?:ou|aram)(?:-me|-nos|-vos)?",
    "(?:me|nos) indic(?:ou|aram)",
    "foi-me indicad[oa]",
    "por indicacao",
    "(?:passou|passaram|deu|deram)-me o (?:vosso |seu )?(?:contacto|numero|telefone|whatsapp)",
    "(?:me|nos) (?:passou|passaram|deu|deram) o (?:vosso |seu )?(?:contacto|numero|telefone|whatsapp)",
    "(?:usou|usaram|contratou|contrataram)-vos",
    "vos (?:usou|usaram|contratou|contrataram)",
    "(?:ja )?(?:trabalhou|trabalharam) convosco",
    "(?:falou|falaram)-me (?:bem )?(?:de vos|da clyon)",
    "(?:me|nos) (?:falou|falaram) (?:bem )?(?:de vos|da clyon)",
    // en
    "recommended (?:you|clyon|your company|me to)",
    "(?:you were|you've been|you have been) recommended",
    "referred (?:me|us)",
    "gave me your (?:number|contact)",
    // fr
    "(?:m'a|m'ont|nous a|nous ont) recommande",
    "(?:m'a|m'ont) donne votre (?:numero|contact)",
    // es
    "(?:me|nos) (?:recomendo|recomendaron)",
    "(?:me|nos) (?:dio|dieron) (?:su|vuestro) (?:numero|contacto)",
  ].join("|"),
);

/** Quem recomendou, como a Vitória o diz ao cliente: «o seu vizinho», «a sua amiga». */
const RELACOES: Record<string, string> = {
  vizinho: "o seu vizinho",
  vizinha: "a sua vizinha",
  amigo: "o seu amigo",
  amiga: "a sua amiga",
};

/** Nomes que não são de quem recomendou («a Clyon passou-me…» não é uma pessoa). */
const NAO_E_UM_NOME = new Set(["clyon", "vitoria", "google", "internet", "olx"]);

export type QuemRecomendou = { quem: string | null };

/**
 * A INDICAÇÃO NA MENSAGEM — ou null. `quem` é como a Vitória o diz: o nome
 * («o Vasco», «a Rita»), a relação («a sua vizinha»), ou null (a pergunta
 * fica sem nome: «o que é que lhe contaram de nós?»).
 */
export function veioPorIndicacao(texto: string | null | undefined): QuemRecomendou | null {
  const original = String(texto ?? "").replace(/\s+/g, " ").trim();
  if (!original) return null;
  const t = semAcentos(original);
  if (!INDICACAO.test(t)) return null;
  // Um nome próprio logo antes do verbo: «O Vasco passou-me…», «foi a Rita que me recomendou».
  const nome = /(?:^|[\s,.!])([OoAa]) ([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]{2,})(?= (?:é que |e que |que )?(?:me |nos |vos )?(?:passou|passaram|deu|deram|recomendou|indicou|falou|usou|contratou|trabalhou|disse))/.exec(
    original,
  );
  if (nome && !NAO_E_UM_NOME.has(semAcentos(nome[2]))) {
    return { quem: `${nome[1].toLowerCase()} ${nome[2]}` };
  }
  const rel = /\b(?:o meu|a minha|um|uma|o|a|minha|meu) (vizinh[oa]|amig[oa])\b/.exec(t);
  if (rel) return { quem: RELACOES[rel[1]] ?? null };
  return { quem: null };
}

/** A pergunta, uma vez por cliente. Começa pelo obrigado (uma linha). */
export function perguntaDaIndicacao(quem: string | null | undefined): string {
  const q = (quem ?? "").trim();
  return q
    ? `Que bom, obrigada pela confiança! Já agora, o que é que ${q} lhe contou de nós?`
    : "Que bom, obrigada pela confiança! Já agora, o que é que lhe contaram de nós?";
}

/** A marca pela qual se reconhece a pergunta no fio (sem acentos). */
export function eAPerguntaDaIndicacao(texto: string | null | undefined): boolean {
  return typeof texto === "string" && /ja agora, o que e que .{0,60}(?:lhe contou|lhe contaram) de nos\?/.test(semAcentos(texto));
}

type LinhaDoFio = { direccao?: string; texto?: string; haSegundos?: number | null };

/** A pergunta já saiu nesta conversa? (uma vez por cliente). */
export function jaPerguntouAIndicacaoNoFio(fio: ReadonlyArray<LinhaDoFio> | null | undefined): boolean {
  return Array.isArray(fio) && fio.some((m) => m?.direccao === "out" && eAPerguntaDaIndicacao(m.texto));
}

/** Quanto tempo a pergunta espera pela resposta. */
export const HORAS_PARA_A_RESPOSTA_DA_INDICACAO = 72;

/**
 * A PERGUNTA AINDA ESPERA RESPOSTA, no fim do fio? A última mensagem com ela,
 * há menos de 72 h, sem mais de quatro mensagens dele depois (a mesma regra
 * do «como nos encontrou?», d233).
 */
export function esperaARespostaDaIndicacao(fio: ReadonlyArray<LinhaDoFio> | null | undefined): boolean {
  if (!Array.isArray(fio)) return false;
  let dele = 0;
  for (let i = fio.length - 1; i >= 0; i--) {
    const m = fio[i];
    if (m?.direccao === "in") {
      if (++dele > 4) return false;
      continue;
    }
    if (m?.direccao !== "out" || !eAPerguntaDaIndicacao(m.texto)) continue;
    return !(m.haSegundos != null && m.haSegundos > HORAS_PARA_A_RESPOSTA_DA_INDICACAO * 3600);
  }
  return false;
}

/* ── O que o cliente valoriza ────────────────────────────────────────────── */

export const PONTOS = ["pontualidade", "preco", "cuidado", "rapidez", "simpatia", "confianca"] as const;
export type PontoValorizado = (typeof PONTOS)[number];

/** Como a Mesa e o pedido os dizem. */
export const PONTOS_POR_EXTENSO: Record<PontoValorizado, string> = {
  pontualidade: "pontualidade",
  preco: "preço justo",
  cuidado: "cuidado com as coisas",
  rapidez: "rapidez",
  simpatia: "simpatia",
  confianca: "parceiros de confiança",
};

const PISTAS_DO_QUE_VALORIZA: Record<PontoValorizado, RegExp> = {
  pontualidade:
    /\b(pontua\w*|a horas|a hora certa|na hora|chegaram (a|na) hora|cumpr\w*|on time|punctual\w*|ponctu\w*|a l'heure|puntual\w*|a tiempo)\b/,
  preco:
    /\b(precos?|bom preco|preco justo|barat[oa]s?|em conta|acessive(l|is)|nao (e|eram|foi|foram|sao) car[oa]s?|nao cobra\w*|price\w*|cheap\w*|affordable|fair price|prix|pas cher|precio\w*|economic[oa]s?)\b/,
  cuidado:
    /\b(cuidad\w*|delicad\w*|nada (se )?(partiu|estragou|riscou)|sem estragar|careful\w*|with care|soign\w*|avec soin|con cuidado)\b/,
  rapidez: /\b(rapid\w*|depressa|despachad\w*|nao demor\w*|em pouco tempo|fast|quick\w*|vite|velocidad|enseguida)\b/,
  simpatia:
    /\b(simpatic\w*|simpatia|amave(l|is)|educad\w*|atencios\w*|prestave(l|is)|friendly|kind|polite|sympa\w*|gentil\w*|amable\w*)\b/,
  confianca:
    /\b(confian\w*|confiave(l|is)|seri[oa]s?|seriedade|profission\w*|honest\w*|de palavra|trust\w*|reliable|fiable\w*|serieux|serieuse)\b/,
};

/** O que a resposta diz que ele valoriza — pela ordem em que ele o disse. Vazio = não se lê. */
export function oQueValoriza(texto: string | null | undefined): PontoValorizado[] {
  const t = semAcentos(String(texto ?? "")).replace(/\s+/g, " ").trim();
  if (!t) return [];
  const achados: Array<{ p: PontoValorizado; i: number }> = [];
  for (const p of PONTOS) {
    const m = PISTAS_DO_QUE_VALORIZA[p].exec(t);
    if (m) achados.push({ p, i: m.index });
  }
  return achados.sort((a, b) => a.i - b.i).map((a) => a.p);
}

/**
 * A resposta é SÓ isso? (curta e sem pergunta: «Que são pontuais e
 * cuidadosos»). Então agradece-se e retoma-se a pergunta do pedido; com mais
 * coisas, grava-se em silêncio e a mensagem segue o caminho de sempre.
 */
export function eSoOQueValoriza(texto: string | null | undefined): boolean {
  const t = String(texto ?? "").trim();
  if (!t || /\?/.test(t) || oQueValoriza(t).length === 0) return false;
  return t.split(/\s+/).filter(Boolean).length <= 20;
}

/** O obrigado a quem respondeu. */
export const OBRIGADA_PELO_QUE_LHE_CONTARAM = "Obrigada por me contar! Fica anotado, para o termos em conta no seu pedido.";

/** O que fica gravado no pedido (`oQueValoriza` no rawOrderJson, e na recolha antes do registo). */
export type OQueValoriza = {
  pontos: PontoValorizado[];
  /** As palavras dele, curtas (até 160 caracteres). */
  palavras: string;
  /** Quando respondeu (ISO). */
  em: string;
};

/** A indicação dita no WhatsApp, guardada na recolha até o pedido nascer. */
export type IndicacaoDita = {
  quem: string | null;
  /** As palavras dele (até 160 caracteres). */
  palavras: string;
  em: string;
};

export function palavrasCurtas(texto: string): string {
  const t = texto.replace(/\s+/g, " ").trim();
  return t.length > 160 ? `${t.slice(0, 159)}…` : t;
}

/** Lê o `oQueValoriza` guardado (no pedido ou na recolha) — ou null. */
export function lerOQueValoriza(v: unknown): OQueValoriza | null {
  let o = v;
  if (typeof o === "string") {
    try {
      o = JSON.parse(o);
    } catch {
      return null;
    }
  }
  if (!o || typeof o !== "object") return null;
  const r = o as Partial<OQueValoriza>;
  const pontos = Array.isArray(r.pontos) ? r.pontos.filter((p): p is PontoValorizado => (PONTOS as readonly string[]).includes(String(p))) : [];
  if (pontos.length === 0) return null;
  return { pontos, palavras: typeof r.palavras === "string" ? r.palavras : "", em: typeof r.em === "string" ? r.em : "" };
}

/**
 * O REFORÇO, numa frase e só com o que é verdade no código de hoje: o dia e a
 * hora combinam-se com o parceiro e ficam na agenda dele (d235); não se paga
 * nada adiantado e o valor da proposta já leva o IVA (desde 15-11); cada
 * proposta mostra quem é o parceiro e as avaliações, quando as há (o selo fica
 * onde o campo dele o mostra, não numa frase solta — regra q da orquestra).
 * Nunca a promessa do mesmo dia, nunca que a CLYON faz o trabalho.
 */
export const REFORCOS: Record<PontoValorizado, string> = {
  pontualidade: "Sei que a pontualidade conta para si: o dia e a hora ficam combinados com o parceiro e ficam na agenda dele.",
  preco: "Sei que o preço conta para si: o valor da proposta já leva o IVA, e não paga nada adiantado.",
  cuidado: "Sei que o cuidado com as suas coisas conta para si: ao combinar com o parceiro, diga-lhe o que precisa de mais atenção.",
  rapidez: "Sei que a rapidez conta para si: o dia é o que combinar com o parceiro, e pode pedir-lhe o mais cedo que lhe der jeito.",
  simpatia: "Sei que a simpatia conta para si: nas propostas vê as avaliações de outros clientes, quando as há.",
  confianca: "Sei que a confiança conta para si: em cada proposta vê quem é o parceiro e o que outros clientes disseram dele, quando há avaliações.",
};

/** O reforço do primeiro ponto que ele disse — ou vazio. */
export function reforcoDoQueValoriza(pontos: readonly PontoValorizado[] | null | undefined): string {
  const p = (pontos ?? []).find((x) => x in REFORCOS);
  return p ? REFORCOS[p] : "";
}

/** «Valoriza: pontualidade, preço justo — «são pontuais»» — para a Mesa e o pedido. */
export function linhaDoQueValoriza(v: OQueValoriza | null | undefined): string | null {
  if (!v || v.pontos.length === 0) return null;
  const pontos = v.pontos.map((p) => PONTOS_POR_EXTENSO[p]).join(", ");
  return `Valoriza (veio por recomendação): ${pontos}${v.palavras ? ` — «${v.palavras}»` : ""}`;
}

/** A linha do histórico do pedido. */
export function linhaDoHistoricoDoQueValoriza(v: OQueValoriza): string {
  return `${linhaDoQueValoriza(v)} (dito pelo cliente no WhatsApp).`;
}

/** A regra para a Vitória agente (o prompt): reforçar, sem prometer. */
export const O_QUE_VALORIZA_NO_PROMPT =
  `Se ler_pedido trouxer oQueOClienteValoriza (o que a pessoa que o recomendou lhe contou de nós: pontualidade, preco, cuidado, rapidez, simpatia, confianca), ao falar das propostas e do dia reforça esses pontos numa frase, só com o que é verdade (o dia e a hora combinam-se com o parceiro e ficam na agenda dele; não paga nada adiantado; o valor da proposta já leva o IVA; a proposta mais em conta, se for o preço). Nunca uma promessa nova, nunca «no ${PROPRIO_DIA}», e o trabalho é do parceiro escolhido.`;

/* ── 2. Quando o cliente deixa de responder ──────────────────────────────── */

/** (a) Tirar a pressão — a primeira frase. */
export const SE_AGORA_NAO_FOR_O_MOMENTO = "Se agora não for o melhor momento, esteja à vontade.";

/** O último toque: a porta aberta, sem culpa. */
export function aUltimaMensagemSobre(pedidoId: number, servico: string): string {
  return `Não lhe quero ocupar mais tempo com o pedido #${pedidoId} (${servico}): esta é a última mensagem que lhe mando sobre ele.`;
}

/** O que acontece amanhã, dito sem ultimato (o arquivo é às `HORA_DO_FECHO`). */
export const AMANHA_ARQUIVO_SEM_COMPROMISSO = `Amanhã às ${HORA_DO_FECHO}h arquivo-o, sem compromisso nenhum; se mais tarde precisar, é só responder aqui e abrimo-lo de novo.`;

/**
 * (b) DAR ALGO ÚTIL — o banco de dicas, revisto: curtas, verdadeiras, sem
 * ligações nem telefones. Por tipo de serviço (o `serviceType` do pedido).
 */
export const DICAS = {
  recolha: [
    "Uma dica: o que ainda estiver em bom estado pode ser doado a uma instituição de solidariedade, e para os monos a câmara municipal da sua zona costuma ter recolha gratuita, com marcação.",
    "Uma dica para o dia: deixar as peças junto à porta ou perto do elevador, com o caminho livre até à saída, poupa tempo e evita riscos nas paredes.",
  ],
  entulho: [
    "Uma dica para o dia: os sacos bem fechados e juntos num só sítio, de acesso fácil, tornam a carga mais rápida.",
    "Uma dica: se puder, deixe o entulho separado de madeiras, metais ou móveis velhos; assim o parceiro sabe logo o que leva.",
  ],
  esvaziamento: [
    "Uma dica para o esvaziamento: antes do dia, separe e marque o que é para ficar (documentos, fotografias, objetos de valor), para nada se perder por engano.",
    "Uma dica: o que estiver em bom estado pode ser doado a uma instituição de solidariedade, e o que for para ficar convém sair da casa antes do dia.",
  ],
  mudanca: [
    "Uma dica para a mudança: na véspera, deixe as caixas fechadas e identificadas por divisão, e uma mala à parte com o essencial para os primeiros dias.",
    "Uma dica para a mudança: no dia da saída, tire uma fotografia aos contadores da luz, da água e do gás; poupa dúvidas com as contas.",
  ],
  manutencao: [
    "Uma dica: uma fotografia de perto e outra mais afastada do que há a fazer (e as medidas, se as tiver) ajudam o parceiro a dar um valor certo, sem surpresas.",
    "Uma dica: se a reparação depender de uma peça ou de um material que já tenha, diga-o ao parceiro; o valor fica mais justo.",
  ],
  outro: [
    "Uma dica para o dia: um acesso livre até à porta e a indicação de onde a carrinha pode parar poupam tempo ao parceiro.",
    "Uma dica: fotografias do que há a fazer ajudam o parceiro a dar um valor certo, sem surpresas.",
  ],
} as const;

export type GrupoDaDica = keyof typeof DICAS;

/** O grupo de dicas de um tipo de serviço. */
export function grupoDaDica(serviceType: string | null | undefined): GrupoDaDica {
  const s = String(serviceType ?? "");
  if (s === "recolha_entulho") return "entulho";
  if (s.startsWith("recolha_")) return "recolha";
  if (s.startsWith("esvaziamento_")) return "esvaziamento";
  if (s === "mudanca") return "mudanca";
  if (s === "manutencao_casa") return "manutencao";
  return "outro";
}

/** A dica do tipo certo; `indice` escolhe qual (a validade usa a 1.ª, o seguimento a 2.ª — nunca a mesma duas vezes). */
export function dicaParaOServico(serviceType: string | null | undefined, indice = 0): string {
  const lista = DICAS[grupoDaDica(serviceType)];
  return lista[Math.abs(Math.trunc(indice)) % lista.length];
}

/** Todas as dicas (para as traduções e os testes). */
export function todasAsDicas(): string[] {
  return Object.values(DICAS).flat();
}

/**
 * O QUE NUNCA SE DIZ a quem deixou de responder: cobrar resposta, pôr prazo
 * de pressão, ou chamar «oportunidade» ao pedido dele.
 */
export const FRASES_QUE_COBRAM =
  /novidade|conseguiu (analisar|ver|pensar)|ja conseguiu|segunda oportunidade|ultimo lembrete|ultima oportunidade|ainda quer avancar|o que falta para decidir|continua a espera da sua resposta|nao tivemos (resposta|noticias)|terá de o abrir|tera de o abrir/;

/** Um texto cobra resposta? (para os testes e a guarda). */
export function cobraResposta(texto: string): boolean {
  return FRASES_QUE_COBRAM.test(semAcentos(texto));
}
