/**
 * O CARTEIRO DO CLIENTE — d197-F1, 03-12-2026.
 *
 * Havia ~20 motores a falar com o cliente, cada um com a sua janela, a sua
 * idempotência e a sua leitura da «uma por dia» (a d186 alinhou-os à mão). O
 * carteiro é UM sítio que decide, para cada mensagem automática ao cliente:
 *
 *  - o CANAL: a app de cliente se ele a tem activa; senão o WhatsApp; senão o
 *    email. Com a ponte do WhatsApp calada e um email, vai por email;
 *  - a HORA: a janela do cliente (d186: 9h–20h de Lisboa, sem domingo,
 *    `naJanelaDoClienteAutomatica`) — fora dela, espera;
 *  - UMA POR DIA: se já saiu hoje uma automática a este contacto
 *    (`jaSaiuHojeUmaMensagemAutomatica`, que já responde «sim» a quem está em
 *    «não contactar»), espera pelo dia seguinte;
 *  - NÃO CONTACTAR (d93): nunca;
 *  - DUPLICADOS: a chave `pedido:evento:versão` é reservada na base ANTES de
 *    enviar (o padrão d87/d97); a segunda tentativa com a mesma chave não sai.
 *
 * Cada rotina que passa pelo carteiro tem o seu interruptor com três posições
 * (Configs → «O carteiro»): desligado, ensaio (o carteiro só escreve o que
 * faria, nada sai por ele) e ligado. Uma rotina nova nasce em ensaio; só se
 * liga depois de o ensaio mostrar zero fora da janela e zero duplicados.
 *
 * Este ficheiro é puro; a base e o envio estão em `carteiro-do-cliente-na-base.ts`.
 */
import { naJanelaDoClienteAutomatica } from "./janela-de-contacto";
import { diaEmLisboa } from "./hora-de-lisboa";

export type CanalDoCarteiro = "app" | "whatsapp" | "email";
export type ModoDaRotina = "desligado" | "ensaio" | "ligado";
export const MODOS_DA_ROTINA: readonly ModoDaRotina[] = ["desligado", "ensaio", "ligado"];

/**
 * AS ROTINAS QUE PASSAM PELO CARTEIRO — uma de cada vez. Cada uma nasce em
 * ensaio (`modoPorOmissao`) e diz o que é, para o painel.
 */
export const ROTINAS_DO_CARTEIRO = {
  sem_propostas: {
    nome: "Pedido sem propostas (d102)",
    oQue: "O aviso ao cliente de que o pedido ainda não tem propostas, ou não há parceiros na zona.",
    decisao: "d102",
    podeLigar: true,
  },
  adjudicacao: {
    nome: "Negócio fechado — adjudicação (d197 2.1)",
    oQue: "A mensagem de adjudicação ao cliente quando aceita uma proposta, sem esperar pelo clique da equipa.",
    decisao: "d197",
    podeLigar: false,
  },
  fecho_48h: {
    nome: "O trabalho já foi feito? — 48 h (d197 2.7)",
    oQue: "A pergunta ao cliente 48 h depois de o parceiro dizer que está feito, por email ou WhatsApp.",
    decisao: "d197",
    podeLigar: false,
  },
  avaliacao: {
    nome: "Pedir a avaliação (d197 2.8)",
    oQue: "Uma vez, depois de o trabalho estar pago: a avaliação na plataforma e no Google.",
    decisao: "d197",
    podeLigar: false,
  },
} as const;

/**
 * d197-F2: as rotinas novas correm só em ENSAIO (`ensaios-do-carteiro`): o envio
 * ligado delas ainda não existe, e por isso não se podem ligar. A que se pode
 * ligar, só com o ensaio limpo (`ensaioLimpo`) — o servidor confere.
 */
export const PORQUE_NAO_SE_LIGA = "Esta rotina ainda só corre em ensaio: o envio ligado vem numa decisão própria.";

export type RotinaDoCarteiro = keyof typeof ROTINAS_DO_CARTEIRO;
export const ROTINAS: readonly RotinaDoCarteiro[] = Object.keys(ROTINAS_DO_CARTEIRO) as RotinaDoCarteiro[];

export function eRotinaDoCarteiro(v: unknown): v is RotinaDoCarteiro {
  return typeof v === "string" && v in ROTINAS_DO_CARTEIRO;
}

/** Uma rotina nova nasce em ensaio; na dúvida (valor estranho), ensaio. */
export function lerModo(v: unknown): ModoDaRotina {
  return v === "desligado" || v === "ligado" || v === "ensaio" ? v : "ensaio";
}

/** A chave contra duplicados: o pedido, o evento e a versão do evento. */
export function chaveDaCarta(pedidoId: number, evento: string, versao: number | string = 1): string {
  return `${pedidoId}:${evento}:${versao}`.slice(0, 120);
}

export type TextosDaCarta = {
  app?: { titulo: string; corpo: string; url?: string } | null;
  whatsapp?: string | null;
  email?: { assunto: string; texto: string } | null;
};

export type ContactoDaCarta = {
  telefone?: string | null;
  email?: string | null;
  /** Tem a app de cliente com um aparelho registado. */
  appActiva?: boolean;
  /** A ponte do WhatsApp foi vista há pouco. Sem saber, conta como viva. */
  ponteViva?: boolean;
};

const temTelefone = (t: string | null | undefined) => String(t ?? "").replace(/\D/g, "").length >= 9;
const temEmail = (e: string | null | undefined) => /.+@.+\..+/.test(String(e ?? "").trim());

/**
 * Os canais, pela ordem: app → WhatsApp → email. Só os que têm texto e
 * contacto. Com a ponte calada, o WhatsApp passa para depois do email.
 */
export function canaisDaCarta(c: ContactoDaCarta, t: TextosDaCarta): CanalDoCarteiro[] {
  const app = c.appActiva && temEmail(c.email) && t.app ? (["app"] as const) : [];
  const wa = temTelefone(c.telefone) && t.whatsapp?.trim() ? (["whatsapp"] as const) : [];
  const mail = temEmail(c.email) && t.email?.texto?.trim() ? (["email"] as const) : [];
  return c.ponteViva === false ? [...app, ...mail, ...wa] : [...app, ...wa, ...mail];
}

export type DecisaoDoCarteiro =
  | { tipo: "enviar"; canal: CanalDoCarteiro; depois: CanalDoCarteiro[] }
  | { tipo: "esperar"; porque: "fora_da_janela" | "ja_saiu_hoje" }
  | { tipo: "nao"; porque: "nao_contactar" | "sem_canal" };

export const PORQUES_DO_CARTEIRO: Readonly<Record<string, string>> = Object.freeze({
  fora_da_janela: "fora da janela do cliente (9h–20h, sem domingo)",
  ja_saiu_hoje: "já saiu hoje uma mensagem automática a este contacto",
  nao_contactar: "o cliente pediu para não ser contactado",
  sem_canal: "sem app, telemóvel ou email para esta mensagem",
  duplicado: "esta mensagem já tinha saído (a mesma chave)",
});

/**
 * A DECISÃO — pura. Pela ordem: não contactar › janela › uma por dia › canal.
 * `urgenteDoDia` deixa passar a uma-por-dia (só o que o cliente está à
 * espera no próprio dia do trabalho, como o lembrete d159 — nunca a janela).
 */
export function decidirACarta(d: {
  agora: Date;
  contacto: ContactoDaCarta;
  textos: TextosDaCarta;
  jaSaiuHoje: boolean;
  naoContactar: boolean;
  urgenteDoDia?: boolean;
}): DecisaoDoCarteiro {
  if (d.naoContactar) return { tipo: "nao", porque: "nao_contactar" };
  if (!naJanelaDoClienteAutomatica(d.agora)) return { tipo: "esperar", porque: "fora_da_janela" };
  if (d.jaSaiuHoje && !d.urgenteDoDia) return { tipo: "esperar", porque: "ja_saiu_hoje" };
  const canais = canaisDaCarta(d.contacto, d.textos);
  if (canais.length === 0) return { tipo: "nao", porque: "sem_canal" };
  return { tipo: "enviar", canal: canais[0], depois: canais.slice(1) };
}

/** Uma linha do registo do carteiro, para as contas do ensaio. */
export type LinhaDoCarteiro = {
  chave: string;
  rotina: string;
  modo: string;
  estado: string;
  /** Os últimos 9 dígitos do telefone, ou o email — só para contar duplicados por pessoa. */
  contacto: string | null;
  evento: string;
  decididoEm: Date | null;
  repetidas: number;
};

export type ContasDoEnsaio = {
  rotina: string;
  teriaEnviado: number;
  /** Decisões «enviar» fora da janela do cliente — tem de ser zero. */
  foraDaJanela: number;
  /** O mesmo contacto com o mesmo evento a sair mais de uma vez no mesmo dia, ou mais de uma automática por dia — tem de ser zero. */
  duplicados: number;
  /** Tentativas da rotina que a chave travou (a protecção a funcionar). */
  travadasPelaChave: number;
  naoSaem: number;
};

/** As contas do ensaio de cada rotina — o que decide se pode ser ligada. */
export function contasDoEnsaio(linhas: readonly LinhaDoCarteiro[]): ContasDoEnsaio[] {
  const porRotina = new Map<string, LinhaDoCarteiro[]>();
  for (const l of linhas) porRotina.set(l.rotina, [...(porRotina.get(l.rotina) ?? []), l]);
  return [...porRotina.entries()].map(([rotina, ls]) => {
    const enviar = ls.filter((l) => l.estado === "teria_enviado" || l.estado === "enviado");
    const vistos = new Map<string, number>();
    for (const l of enviar) {
      if (!l.contacto || !l.decididoEm) continue;
      const k = `${l.contacto}|${diaEmLisboa(l.decididoEm)}`;
      vistos.set(k, (vistos.get(k) ?? 0) + 1);
    }
    return {
      rotina,
      teriaEnviado: enviar.length,
      foraDaJanela: enviar.filter((l) => l.decididoEm && !naJanelaDoClienteAutomatica(l.decididoEm)).length,
      duplicados: [...vistos.values()].reduce((s, n) => s + Math.max(0, n - 1), 0),
      travadasPelaChave: ls.reduce((s, l) => s + Math.max(0, Number(l.repetidas) || 0), 0),
      naoSaem: ls.filter((l) => l.estado === "nao").length,
    };
  });
}

/** Pode ligar-se? Só com ensaio (alguma decisão), zero fora da janela e zero duplicados. */
export function ensaioLimpo(c: ContasDoEnsaio | undefined): boolean {
  return Boolean(c && c.teriaEnviado > 0 && c.foraDaJanela === 0 && c.duplicados === 0);
}
