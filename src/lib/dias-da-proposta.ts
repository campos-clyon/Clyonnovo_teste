/**
 * A PROPOSTA TRAZ O DIA — d241 (06-12-2026, M1 do plano de conversão). PURO.
 *
 * Metade das conversas perdidas pergunta «quando?», e a resposta chegava horas
 * depois (ou nunca): a proposta dizia o preço, mas não quando o parceiro podia
 * ir. Agora, ao propor (ou ao aceitar o valor do cliente), o parceiro indica,
 * se quiser, 1 ou 2 dias em que pode ir — cada um de manhã, à tarde ou a uma
 * hora. É facultativo, mas destacado («Propostas com dia são escolhidas mais
 * vezes»).
 *
 * ONDE FICA: na própria proposta, dentro de `propostasJson` (o campo
 * `diasDoParceiro` da entrada que ele acabou de fazer). Sem coluna nova nem
 * migração: quem já lê as propostas lê os dias. Vale o último que ele disse —
 * a entrada mais recente que traz o campo; uma app antiga, que não manda nada,
 * não apaga o que lá estava; uma lista vazia, mandada de propósito, apaga.
 *
 * O DIA é o do calendário de Lisboa («AAAA-MM-DD») e a hora é a do relógio de
 * Lisboa: o dia da semana conta-se no papel, nunca no fuso do servidor ou do
 * telemóvel. Manhã = 9h e tarde = 14h, como no resto da Vitória
 * (`interpretarQuando`).
 *
 * Só dias a partir de amanhã (sem «no próprio dia») e até 30 dias à frente.
 *
 * Este ficheiro é lido pelo site, pelo backoffice e pela app Pro: só importa a
 * hora de Lisboa.
 */

import { diaEmLisboa, instanteEmLisboa, somarDiasAoDia } from "./hora-de-lisboa";

export type PeriodoDoDia = "manha" | "tarde";

export type DiaDoParceiro = {
  /** O dia, «AAAA-MM-DD», no calendário de Lisboa. */
  dia: string;
  /** De manhã ou à tarde (sem hora). */
  periodo?: PeriodoDoDia;
  /** «HH:MM», no relógio de Lisboa (manda sobre o período). */
  hora?: string;
};

/** No máximo dois dias por proposta. */
export const MAXIMO_DE_DIAS = 2;
/** Quantos dias à frente se mostram para escolher (a partir de amanhã). */
export const DIAS_PARA_ESCOLHER = 14;
/** Até quantos dias à frente se aceita. */
export const DIAS_A_FRENTE_NO_MAXIMO = 30;

/** Os textos do campo — os mesmos no painel do site e na app Pro. */
export const TITULO_DOS_DIAS = "Dias em que pode ir (opcional)";
export const DESTAQUE_DOS_DIAS = "Propostas com dia são escolhidas mais vezes.";
export const AJUDA_DOS_DIAS = "Escolha até 2 dias e diga se é de manhã, à tarde ou a que horas. O cliente vê-os ao lado do seu valor.";
export const ROTULO_MANHA = "Manhã";
export const ROTULO_TARDE = "Tarde";
export const ROTULO_HORA = "Hora";

const DIA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const HORA_HHMM = /^([01]?\d|2[0-3])[:hH]([0-5]\d)$/;

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const SEMANA_CURTA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function partes(dia: string): { a: number; m: number; d: number } | null {
  const x = DIA_ISO.exec(dia);
  if (!x) return null;
  const a = Number(x[1]);
  const m = Number(x[2]);
  const d = Number(x[3]);
  const t = new Date(Date.UTC(a, m - 1, d));
  if (t.getUTCFullYear() !== a || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return { a, m, d };
}

/** 0 = domingo … 6 = sábado, contado no papel (sem fuso). */
export function diaDaSemana(dia: string): number | null {
  const p = partes(dia);
  return p ? new Date(Date.UTC(p.a, p.m - 1, p.d)).getUTCDay() : null;
}

/** «09:00» a partir de «9:00», «9h00», «09h00»; ou null. */
export function horaNormalizada(v: unknown): string | null {
  const x = HORA_HHMM.exec(String(v ?? "").trim());
  return x ? `${x[1].padStart(2, "0")}:${x[2]}` : null;
}

/**
 * O QUE VEIO NO CORPO DO POST, validado. `null` = não veio nada (uma app
 * antiga): não se toca no que lá estava. `[]` = veio vazio (ele tirou os
 * dias). Os dias fora da janela (hoje, o passado, mais de 30 dias) e os
 * estragados saem; os repetidos contam uma vez; no máximo 2, pela ordem dele.
 */
export function lerDiasDaProposta(v: unknown, agora: Date): DiaDoParceiro[] | null {
  if (v === undefined || v === null) return null;
  if (!Array.isArray(v)) return null;
  const hoje = diaEmLisboa(agora);
  const primeiro = somarDiasAoDia(hoje, 1);
  const ultimo = somarDiasAoDia(hoje, DIAS_A_FRENTE_NO_MAXIMO);
  const out: DiaDoParceiro[] = [];
  for (const cru of v) {
    if (out.length >= MAXIMO_DE_DIAS) break;
    if (!cru || typeof cru !== "object") continue;
    const o = cru as Record<string, unknown>;
    const dia = String(o.dia ?? "").trim();
    if (!partes(dia) || dia < primeiro || dia > ultimo) continue;
    if (out.some((x) => x.dia === dia)) continue;
    const hora = horaNormalizada(o.hora);
    const periodo = o.periodo === "manha" || o.periodo === "tarde" ? o.periodo : undefined;
    out.push(hora ? { dia, hora } : periodo ? { dia, periodo } : { dia });
  }
  return out;
}

/** Os dias de uma entrada guardada (já validados quando se gravaram; aqui só a forma). */
function diasGuardados(v: unknown): DiaDoParceiro[] | null {
  if (!Array.isArray(v)) return null;
  const out: DiaDoParceiro[] = [];
  for (const cru of v) {
    if (!cru || typeof cru !== "object") continue;
    const o = cru as Record<string, unknown>;
    const dia = String(o.dia ?? "");
    if (!partes(dia)) continue;
    const hora = horaNormalizada(o.hora);
    const periodo = o.periodo === "manha" || o.periodo === "tarde" ? o.periodo : undefined;
    out.push(hora ? { dia, hora } : periodo ? { dia, periodo } : { dia });
  }
  return out.slice(0, MAXIMO_DE_DIAS);
}

/**
 * OS DIAS DO PARCEIRO NESTA NEGOCIAÇÃO: os da entrada mais recente que os
 * traz (vale o último que ele disse), sem os que já passaram (de hoje para
 * trás, em Lisboa). Sem nenhum: [].
 */
export function diasDoParceiro(propostas: ReadonlyArray<unknown> | null | undefined, agora: Date): DiaDoParceiro[] {
  const lista = Array.isArray(propostas) ? propostas : [];
  const hoje = diaEmLisboa(agora);
  for (let i = lista.length - 1; i >= 0; i--) {
    const p = lista[i] as { diasDoParceiro?: unknown } | null;
    if (!p || typeof p !== "object" || !("diasDoParceiro" in p)) continue;
    return (diasGuardados(p.diasDoParceiro) ?? []).filter((d) => d.dia > hoje);
  }
  return [];
}

/** O mesmo, lido do `propostasJson` da base. */
export function diasDoParceiroDoJson(json: string | null | undefined, agora: Date): DiaDoParceiro[] {
  if (!json) return [];
  try {
    const l = JSON.parse(json);
    return Array.isArray(l) ? diasDoParceiro(l, agora) : [];
  } catch {
    return [];
  }
}

/**
 * GRAVAR OS DIAS NA ENTRADA QUE ELE ACABOU DE FAZER: a última da lista (a
 * proposta nova, ou a do cliente que ele aceitou). `null` (não veio nada):
 * a lista fica como estava.
 */
export function comOsDiasDoParceiro<T extends object>(propostas: readonly T[], dias: DiaDoParceiro[] | null): T[] {
  if (dias === null || propostas.length === 0) return [...propostas];
  const out = [...propostas];
  out[out.length - 1] = { ...out[out.length - 1], diasDoParceiro: dias };
  return out;
}

/** «9/12». */
function diaEMes(dia: string): string {
  const p = partes(dia);
  return p ? `${p.d}/${p.m}` : dia;
}

/** «às 15h», «às 9h30». */
function horaPorExtenso(hora: string): string {
  const [h, m] = hora.split(":");
  return `às ${Number(h)}h${m === "00" ? "" : m}`;
}

/** «terça, 9/12, de manhã», «quinta, 11/12, às 15h», «sábado, 13/12». */
export function diaPorExtenso(d: DiaDoParceiro): string {
  const s = diaDaSemana(d.dia);
  const nome = s == null ? "" : `${SEMANA[s]}, `;
  const quando = d.hora ? `, ${horaPorExtenso(d.hora)}` : d.periodo === "manha" ? ", de manhã" : d.periodo === "tarde" ? ", à tarde" : "";
  return `${nome}${diaEMes(d.dia)}${quando}`;
}

/** «ter 9/12 manhã · qui 11/12 15:00» — a forma curta da Mesa. */
export function diasCurtos(dias: readonly DiaDoParceiro[]): string {
  return dias
    .map((d) => {
      const s = diaDaSemana(d.dia);
      const q = d.hora ?? (d.periodo === "manha" ? "manhã" : d.periodo === "tarde" ? "tarde" : "");
      return `${s == null ? "" : `${SEMANA_CURTA[s]} `}${diaEMes(d.dia)}${q ? ` ${q}` : ""}`;
    })
    .join(" · ");
}

/**
 * «terça, 9/12, de manhã, ou quinta, 11/12, à tarde» — o que vem depois de
 * «pode ir». Sem dias: null.
 */
export function podeIrPorExtenso(dias: readonly DiaDoParceiro[]): string | null {
  if (dias.length === 0) return null;
  return dias.map(diaPorExtenso).join(", ou ");
}

/** A linha do cartão ao cliente: «📅 Pode ir terça, 9/12, de manhã, ou quinta, 11/12, à tarde.» */
export function linhaDoDiaNoCartao(podeIr: string | null | undefined): string | null {
  const t = String(podeIr ?? "").trim();
  return t ? `📅 Pode ir ${t}.` : null;
}

/** Os dias de uma negociação já em palavras (para a mensagem ao cliente), ou null. */
export function podeIrDaNegociacao(propostasJson: string | null | undefined, agora: Date): string | null {
  return podeIrPorExtenso(diasDoParceiroDoJson(propostasJson, agora));
}

/** O instante de um dia do parceiro: a hora dele; sem hora, manhã = 9h, tarde = 14h, sem nada = 9h. */
export function instanteDoDia(d: DiaDoParceiro): Date | null {
  const hora = d.hora ?? (d.periodo === "tarde" ? "14:00" : "09:00");
  return instanteEmLisboa(`${d.dia}T${hora}:00`);
}

/** Os dias para escolher no ecrã: de amanhã a `DIAS_PARA_ESCOLHER` dias, com «ter 9/12». */
export function diasParaEscolher(agora: Date, quantos = DIAS_PARA_ESCOLHER): Array<{ dia: string; rotulo: string }> {
  const hoje = diaEmLisboa(agora);
  return Array.from({ length: quantos }, (_, i) => {
    const dia = somarDiasAoDia(hoje, i + 1);
    const s = diaDaSemana(dia) ?? 0;
    return { dia, rotulo: `${SEMANA_CURTA[s]} ${diaEMes(dia)}` };
  });
}

/* ── O campo no ecrã (painel do site e app Pro) ─────────────────────────── */

export type QuandoNoDia = "manha" | "tarde" | "hora";

/** O que o ecrã guarda enquanto ele escolhe. */
export type EscolhaDosDias = {
  /** Ele mexeu no campo? Sem mexer, nada vai no POST (fica o que lá estava). */
  mexido: boolean;
  dias: Array<{ dia: string; quando: QuandoNoDia; hora: string }>;
};

export const ESCOLHA_VAZIA: EscolhaDosDias = { mexido: false, dias: [] };

/** Tocar num dia: escolhe-o (de manhã, para começar) ou tira-o. Mais de 2, não entra. */
export function alternarODia(e: EscolhaDosDias, dia: string): EscolhaDosDias {
  if (e.dias.some((d) => d.dia === dia)) return { mexido: true, dias: e.dias.filter((d) => d.dia !== dia) };
  if (e.dias.length >= MAXIMO_DE_DIAS) return e;
  return { mexido: true, dias: [...e.dias, { dia, quando: "manha" as const, hora: "" }].sort((a, b) => a.dia.localeCompare(b.dia)) };
}

/** Mudar a manhã, a tarde ou a hora de um dia escolhido. */
export function mudarODia(e: EscolhaDosDias, dia: string, campo: Partial<{ quando: QuandoNoDia; hora: string }>): EscolhaDosDias {
  return { mexido: true, dias: e.dias.map((d) => (d.dia === dia ? { ...d, ...campo } : d)) };
}

/** O que vai no corpo do POST — `undefined` se ele não mexeu (a rota deixa o que lá estava). */
export function diasParaEnviar(e: EscolhaDosDias): DiaDoParceiro[] | undefined {
  if (!e.mexido) return undefined;
  return e.dias.map((d) => {
    if (d.quando === "hora") {
      const h = horaNormalizada(d.hora);
      return h ? { dia: d.dia, hora: h } : { dia: d.dia };
    }
    return { dia: d.dia, periodo: d.quando };
  });
}

/** «O cliente lê: «Pode ir terça, 9/12, de manhã.»» — o que ele vê antes de enviar; null sem dias. */
export function oQueOClienteLe(e: EscolhaDosDias): string | null {
  const t = podeIrPorExtenso(diasParaEnviar({ ...e, mexido: true }) ?? []);
  return t ? `O cliente lê: «Pode ir ${t}.»` : null;
}
