import { diasDasHorasDeJson, diaEmPalavras, horaDoDia as hhmm, horasFaturadas, intervaloDasHoras, minutosDoDia } from "./horas-do-trabalho";
export { diasDasHorasDeJson, diaEmPalavras, minutosDoDia };
import { pausaEmMinutos, MAXIMO_DE_DIAS_REAIS, type DiaReal } from "./registo-real";

/**
 * AS HORAS DE UM TRABALHO EM VÁRIOS DIAS — d204 (CEO e dono, 03-12-2026).
 *
 * «Se o trabalho for em vários dias, um botão + para acrescentar dias, cada um
 * com o seu início e fim.» Cada dia lê-se como as horas de sempre
 * (`intervaloDasHoras`: hora de Lisboa, o fim antes do início passa a
 * meia-noite, nunca mais de 18 h seguidas, o fim não pode ser depois de
 * agora), com uma pausa opcional (a do registo real, d67). As horas faturadas
 * contam-se sobre a SOMA, uma vez: ao quarto de hora para cima e nunca menos
 * do mínimo (`horasFaturadas`) — o mínimo é do trabalho, não de cada dia.
 *
 * Gravam-se nas colunas de sempre (o 1.º início, o último fim, os minutos
 * trabalhados), e os dias em `negociacoes.horasDiasJson` e no registo real do
 * pedido: a mesma fonte para a app Pro, o painel, o backoffice, a app de
 * cliente e o site.
 *
 * Puro: o site, a app Pro e os testes importam-no.
 */

export type DiaDasHorasEscrito = { dia?: unknown; inicio?: unknown; fim?: unknown; pausa?: unknown };

export type DiasDasHoras = {
  dias: DiaReal[];
  /** Minutos trabalhados, já sem as pausas, somados. */
  minutos: number;
  horasFaturadas: number;
  inicioEm: Date;
  fimEm: Date;
};

export function lerDiasDasHoras(
  lista: unknown,
  agora: Date = new Date(),
): { ok: true; horas: DiasDasHoras } | { ok: false; erro: string } {
  if (!Array.isArray(lista) || lista.length === 0) return { ok: false, erro: "Indique pelo menos um dia, com o início e o fim." };
  if (lista.length > MAXIMO_DE_DIAS_REAIS) return { ok: false, erro: `No máximo ${MAXIMO_DE_DIAS_REAIS} dias.` };
  const vistos = new Set<string>();
  const dias: DiaReal[] = [];
  let minutos = 0;
  for (const [i, v] of lista.entries()) {
    const o = (v && typeof v === "object" ? v : {}) as DiaDasHorasEscrito;
    const pre = lista.length > 1 ? `Dia ${i + 1}: ` : "";
    const dia = typeof o.dia === "string" ? o.dia.trim() : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return { ok: false, erro: `${pre}indique o dia.` };
    if (vistos.has(dia)) return { ok: false, erro: `${pre}o dia ${dia.slice(8, 10)}/${dia.slice(5, 7)} está repetido.` };
    vistos.add(dia);
    const lido = intervaloDasHoras({ dia, inicio: o.inicio, fim: o.fim }, agora);
    if (!lido.ok) return { ok: false, erro: `${pre}${lido.erro}` };
    const pausaMin = pausaEmMinutos(o.pausa);
    if (!Number.isFinite(pausaMin) || pausaMin < 0) return { ok: false, erro: `${pre}a pausa não é válida (ex.: 30 min · 1 h · 1:30).` };
    if (pausaMin >= lido.intervalo.minutos) return { ok: false, erro: `${pre}a pausa é maior do que o tempo do dia.` };
    minutos += lido.intervalo.minutos - pausaMin;
    dias.push({ dia, inicio: lido.intervalo.inicioEm.toISOString(), fim: lido.intervalo.fimEm.toISOString(), pausaMin });
  }
  dias.sort((a, b) => a.inicio.localeCompare(b.inicio));
  for (let i = 1; i < dias.length; i++) {
    if (dias[i].inicio < dias[i - 1].fim) return { ok: false, erro: "Dois dias sobrepõem-se. Confirme as horas." };
  }
  return {
    ok: true,
    horas: {
      dias,
      minutos,
      horasFaturadas: horasFaturadas(minutos),
      inicioEm: new Date(dias[0].inicio),
      fimEm: new Date(dias[dias.length - 1].fim),
    },
  };
}

/** O que se grava em `horasDiasJson`: os dias só quando dizem mais do que o início e o fim (vários, ou com pausa). */
export function diasParaGravar(h: DiasDasHoras): string | null {
  return h.dias.length > 1 || h.dias.some((d) => d.pausaMin > 0) ? JSON.stringify(h.dias) : null;
}

/** Os dias para os campos dos ecrãs: «AAAA-MM-DD», «HH:MM», «HH:MM», pausa em minutos («» sem pausa). */
export function diasParaOsCampos(dias: DiaReal[]): Array<{ dia: string; inicio: string; fim: string; pausa: string }> {
  return dias.map((d) => ({ dia: d.dia, inicio: hhmm(d.inicio), fim: hhmm(d.fim), pausa: d.pausaMin ? String(d.pausaMin) : "" }));
}


/* ── Os ecrãs (painel, app Pro, backoffice) — d204 ───────────────────────── */

export type DiaNoEcra = { dia: string; inicio: string; fim: string };

/** «AAAA-MM-DD» do dia seguinte (para o «+ Acrescentar dia»). */
export function diaSeguinte(dia: string): string {
  const t = Date.parse(`${dia}T12:00:00Z`);
  if (!Number.isFinite(t)) return dia;
  return new Date(t + 86_400_000).toISOString().slice(0, 10);
}

/** «AAAA-MM-DD» do dia anterior. */
export function diaAnterior(dia: string): string {
  const t = Date.parse(`${dia}T12:00:00Z`);
  if (!Number.isFinite(t)) return dia;
  return new Date(t - 86_400_000).toISOString().slice(0, 10);
}

/** «qua, 03/12» — o dia num botão curto (app Pro). */
export function diaCurto(dia: string): string {
  const t = Date.parse(`${dia}T12:00:00Z`);
  if (!Number.isFinite(t)) return dia;
  const semana = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][new Date(t).getUTCDay()];
  return `${semana}, ${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
}

/** O dia novo do «+ Acrescentar dia»: o seguinte ao último, com as horas por escrever. */
export function diaAcrescentado(dias: DiaNoEcra[], hoje: string): DiaNoEcra {
  const ultimo = dias.length ? dias[dias.length - 1].dia : hoje;
  return { dia: diaSeguinte(ultimo || hoje), inicio: "", fim: "" };
}

/**
 * O CORPO QUE SE ENVIA À ROTA DAS HORAS. Um dia só: `{ dia, inicio, fim }`,
 * como sempre; vários: `{ dias: [...] }` (lido por `lerDiasDasHoras`).
 */
export function corpoDosDias(dias: DiaNoEcra[]): { dia?: string; inicio?: string; fim?: string; dias?: DiaNoEcra[] } {
  if (dias.length <= 1) {
    const d = dias[0];
    return d ? { ...(d.dia ? { dia: d.dia } : {}), inicio: d.inicio, fim: d.fim } : {};
  }
  return { dias };
}

/** Os dias que o ecrã começa por mostrar: os gravados, ou um com o que estava nos campos. */
export function diasIniciais(campos: { dia: string | null; inicio: string; fim: string; dias?: Array<{ dia: string; inicio: string; fim: string }> }, hoje: string): DiaNoEcra[] {
  if (campos.dias && campos.dias.length > 1) return campos.dias.map((d) => ({ dia: d.dia, inicio: d.inicio, fim: d.fim }));
  return [{ dia: campos.dia ?? hoje, inicio: campos.inicio, fim: campos.fim }];
}

export const ACRESCENTAR_DIA = "+ Acrescentar dia";
export const REMOVER_DIA = "Remover este dia";
