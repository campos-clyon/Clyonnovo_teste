/**
 * UM TERMÓMETRO PARA CADA USO DA IA — 27-10-2026 (decisão d7).
 *
 * A compreensão já tinha o dela desde 14-09 (`anotarSaudeDaCompreensao`, a
 * faixa amarela no topo do WhatsApp). Os outros três usos do Gemini falhavam
 * só para a consola da Vercel, que ninguém lê:
 *
 *   · o TRADUTOR cai para português sem aviso — foi assim que esteve morto de
 *     15-09 a 14-10 com um cliente estrangeiro a receber português;
 *   · a LEITURA DAS CONVERSAS só se registava quando fechava alguma, e uma
 *     Vitória que falhava todas parecia uma Vitória sem trabalho;
 *   · a LEITURA DE IMAGENS devolve `null` e a fotografia conta sem a frase.
 *
 * Cada uso anota a última falha (quando, porquê, quantas desde a última que
 * correu bem) e limpa-se à primeira que corra bem. Este ficheiro é PURO (o
 * painel importa-o); a escrita vive em `saude-da-ia-na-base.ts`.
 */

export const USOS_DA_IA = ["tradutor", "leitura", "imagem", "descricao", "leitor"] as const;
export type UsoDaIa = (typeof USOS_DA_IA)[number];

export const NOME_DO_USO: Record<UsoDaIa, string> = {
  tradutor: "Tradutor",
  leitura: "Leitura das conversas",
  imagem: "Leitura das fotografias",
  // 29-10-2026: a descrição dos pedidos, escrita pelo modelo a partir das fontes (descricao-pelo-modelo.ts).
  descricao: "Descrição dos pedidos",
  // 03-11-2026 (d1): a app de cliente lê a descrição e as fotografias e sugere as respostas (ler-pedido-pelo-modelo.ts).
  leitor: "Leitura dos pedidos da app",
};

/** O que acontece enquanto o uso está em baixo — dito para quem lê o painel. */
export const O_QUE_ACONTECE: Record<UsoDaIa, string> = {
  // Desde 28-10-2026 (d35) já não saem em português: tradução fixa, ou a equipa assume.
  tradutor: "as mensagens a clientes estrangeiros saem pelas traduções fixas, ou a conversa passa à equipa",
  leitura: "a Vitória não lê nem fecha as conversas paradas",
  imagem: "as fotografias contam, mas sem a frase do que se vê",
  descricao: "os pedidos ficam com a descrição arrumada pelas regras (o texto da equipa e um bloco com o que o cliente disse)",
  leitor: "a app de cliente não sugere as respostas pela descrição nem pelas fotografias: o cliente responde a todas as perguntas",
};

export function eUsoDaIa(v: unknown): v is UsoDaIa {
  return typeof v === "string" && (USOS_DA_IA as readonly string[]).includes(v);
}

/** Uma falha anotada, como o painel a recebe. */
export type FalhaDaIa = {
  uso: UsoDaIa;
  motivo: string;
  /** Quantas falharam desde a última que correu bem (0: só há respostas travadas). */
  falhas: number;
  /** Quando foi a última falha, em ISO (contado no relógio da base). */
  quando: string;
  /**
   * Quantas horas vão da primeira à última falha desde a última que correu
   * bem — há quanto tempo se tenta sem nenhuma resposta boa (d166).
   */
  horasEmFalha?: number;
  /**
   * As respostas travadas pela guarda HOJE (dia de Lisboa): o modelo
   * respondeu, mas fora das regras, e ficou o caminho das regras (d166).
   * Não são avarias: são a guarda a funcionar.
   */
  travadas?: {
    hoje: number;
    /** Destas, quantas foram por inventar («inventou «1 cama»»). */
    inventadas: number;
    motivo: string;
    quando: string;
  } | null;
};

/* ──────────────────────────────────────────────────────────────────────────
 * O ALARME SÓ TOCA QUANDO É AVARIA — 30-11-2026 (decisão d166).
 *
 * O cartão «A IA está a falhar» acendia-se com UMA ocorrência: a descrição de
 * um pedido em que o modelo inventou «1 cama» e a guarda (`validarAResposta`)
 * a travou. Isso é a guarda a funcionar, não uma avaria. Agora:
 *
 *   · o cartão só aparece com 3 falhas SEGUIDAS sem nenhuma boa pelo meio,
 *     ou quando se tenta há 24 h sem nenhuma resposta boa (da primeira à
 *     última falha da série);
 *   · uma resposta travada por sair das regras não conta como falha: fica
 *     numa linha discreta, com o motivo à vista para quem quiser ver;
 *   · as falhas reais abaixo do limiar também ficam numa linha discreta.
 * ────────────────────────────────────────────────────────────────────────── */

/** Falhas seguidas (sem nenhuma boa pelo meio) que acendem o cartão. */
export const FALHAS_SEGUIDAS_DO_ALARME = 3;
/** Horas a tentar sem nenhuma resposta boa que acendem o cartão. */
export const HORAS_SEM_RESPOSTA_BOA = 24;

/** O cartão «A IA está a falhar» acende-se para este uso? Pura. */
export function eAlarmeDaIa(f: Pick<FalhaDaIa, "falhas" | "horasEmFalha">): boolean {
  if (!(f.falhas >= 1)) return false;
  return f.falhas >= FALHAS_SEGUIDAS_DO_ALARME || (f.horasEmFalha ?? 0) >= HORAS_SEM_RESPOSTA_BOA;
}

/** O que fica no lugar de uma resposta travada — dito para quem lê o painel. */
export const O_QUE_FICA_QUANDO_TRAVADA: Record<UsoDaIa, string> = {
  tradutor: "saiu pela tradução fixa",
  leitura: "a conversa ficou por ler",
  imagem: "a fotografia contou sem a frase",
  descricao: "ficou a descrição das regras",
  leitor: "a app seguiu sem sugestões",
};

/** A linha do cartão de alarme. Pura. */
export function linhaDaFalha(f: FalhaDaIa): string {
  return `${NOME_DO_USO[f.uso]}: ${f.falhas} falha(s) desde a última que correu bem — ${O_QUE_ACONTECE[f.uso]}.`;
}

export type LinhaDiscretaDaIa = { texto: string; motivo: string; quando: string };

/**
 * As linhas discretas de um uso (não alarmantes), cada uma com o motivo à
 * parte: as respostas travadas hoje e, se o cartão não se acendeu, as falhas
 * reais abaixo do limiar. Pura.
 */
export function linhasDiscretasDaIa(f: FalhaDaIa): LinhaDiscretaDaIa[] {
  const linhas: LinhaDiscretaDaIa[] = [];
  const t = f.travadas;
  if (t && t.hoje > 0) {
    const n = t.hoje;
    const so = t.inventadas >= n;
    const nome = so
      ? n === 1
        ? "invenção travada"
        : "invenções travadas"
      : n === 1
        ? "resposta fora das regras travada"
        : "respostas fora das regras travadas";
    linhas.push({
      texto: `${NOME_DO_USO[f.uso]}: ${n} ${nome} hoje (${O_QUE_FICA_QUANDO_TRAVADA[f.uso]}).`,
      motivo: t.motivo,
      quando: t.quando,
    });
  }
  if (f.falhas >= 1 && !eAlarmeDaIa(f)) {
    linhas.push({
      texto:
        `${NOME_DO_USO[f.uso]}: ${f.falhas} falha(s) desde a última que correu bem — ainda não é alarme ` +
        `(só com ${FALHAS_SEGUIDAS_DO_ALARME} seguidas ou ${HORAS_SEM_RESPOSTA_BOA} h sem nenhuma resposta boa).`,
      motivo: f.motivo,
      quando: f.quando,
    });
  }
  return linhas;
}
