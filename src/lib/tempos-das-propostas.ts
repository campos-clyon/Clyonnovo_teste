/**
 * QUANTO TEMPO ATÉ ÀS PROPOSTAS — d239 (R1 do plano de conversão, dono, 06-12-2026).
 *
 * Uma conta só, para os dois painéis que a mostram: «O caminho dos pedidos»
 * (Leads) e o «Caminho do pedido» do Início (d197).
 *
 *  - A 1.ª PROPOSTA de um pedido é a primeira proposta de um parceiro
 *    (`por: "profissional"` no `propostasJson`) ou o «aceito o valor» dele
 *    (proposta aceite, ou a negociação em `aguarda_contratacao`/`acordada`) —
 *    a mesma regra de `profissional-respondeu.ts`. Contar só o `valorAcordado`
 *    deixava de fora quem propôs e não fechou.
 *  - AO CLIENTE é o primeiro destes: as propostas enviadas ao cliente
 *    (`propostaEnviadaEm`), o orçamento da CLYON (`valorUnicoEm`) ou o cliente
 *    a abrir uma proposta (`vistoPeloClienteEm`).
 *  - As HORAS contam-se só no horário de atendimento (segunda a sábado,
 *    9h–20h de Lisboa, `horario-de-atendimento.ts`): um pedido que chega às 19h
 *    e tem propostas às 10h do dia seguinte esperou 2 horas, não 15.
 *  - A META: mediana «Ao cliente» abaixo de 2 horas; a faixa boa é «< 3 h».
 *
 * Pura: datas entram, números saem. Contas de teste ficam fora (as propostas
 * de parceiros de teste não contam).
 */
import { ATENDIMENTO_ABRE_AS, ATENDIMENTO_FECHA_AS, DIAS_COM_ATENDIMENTO } from "./horario-de-atendimento";
import { diaEmLisboa, instanteEmLisboa, somarDiasAoDia } from "./hora-de-lisboa";
import { profissionalRespondeu } from "./profissional-respondeu";
import { HORAS_DAS_PROPOSTAS } from "./prazo-das-propostas";

/** A meta é o prazo prometido ao cliente (`prazo-das-propostas.ts`): uma só fonte. */
export const META_DA_MEDIANA_AO_CLIENTE_HORAS = HORAS_DAS_PROPOSTAS;
export const HORAS_DA_FAIXA_RAPIDA = 3;
export const HORAS_DA_FAIXA_MEDIA = 24;

const HORA = 3_600_000;

/** O dia da semana (0 = domingo) de um «AAAA-MM-DD». */
const diaDaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();

/** As horas entre dois instantes, contadas só no horário de atendimento (Lisboa). */
export function horasUteis(desde: Date, ate: Date): number {
  if (!(desde instanceof Date) || !(ate instanceof Date) || !(ate > desde)) return 0;
  let total = 0;
  let dia = diaEmLisboa(desde);
  const ultimo = diaEmLisboa(ate);
  for (let i = 0; i < 400 && dia <= ultimo; i++, dia = somarDiasAoDia(dia, 1)) {
    if (!DIAS_COM_ATENDIMENTO.includes(diaDaSemana(dia))) continue;
    const abre = instanteEmLisboa(`${dia}T${String(ATENDIMENTO_ABRE_AS).padStart(2, "0")}:00`);
    const fecha = instanteEmLisboa(`${dia}T${String(ATENDIMENTO_FECHA_AS).padStart(2, "0")}:00`);
    if (!abre || !fecha) continue;
    const a = Math.max(abre.getTime(), desde.getTime());
    const b = Math.min(fecha.getTime(), ate.getTime());
    if (b > a) total += b - a;
  }
  return Math.round((total / HORA) * 100) / 100;
}

/** Uma negociação, como vem da base. */
export type NegociacaoDasPropostas = {
  pedidoId: unknown;
  propostasJson: unknown;
  estado: unknown;
  valorAcordado?: unknown;
  vistoPeloClienteEm?: Date | null;
  deTeste?: boolean;
};

export type PropostasDoPedido = {
  comPropostas: boolean;
  primeiraPropostaEm: Date | null;
  vistoPeloClienteEm: Date | null;
};

function dataValida(v: unknown): Date | null {
  if (v == null || v === "") return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** A data da primeira proposta (ou aceitação) do parceiro numa negociação. */
export function primeiraPropostaEm(propostasJson: unknown): Date | null {
  let lista: unknown = propostasJson;
  if (typeof lista === "string") {
    try {
      lista = JSON.parse(lista);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(lista)) return null;
  let melhor: Date | null = null;
  for (const p of lista) {
    if (!p || typeof p !== "object") continue;
    const x = p as { por?: unknown; estado?: unknown; criadaEm?: unknown };
    if (x.por !== "profissional" && x.estado !== "aceite") continue;
    const d = dataValida(x.criadaEm);
    if (d && (!melhor || d < melhor)) melhor = d;
  }
  return melhor;
}

/** As propostas de cada pedido, juntando as negociações (sem as dos parceiros de teste). */
export function propostasPorPedido(negociacoes: readonly NegociacaoDasPropostas[]): Map<number, PropostasDoPedido> {
  const mapa = new Map<number, PropostasDoPedido>();
  for (const n of negociacoes) {
    if (n.deTeste) continue;
    const id = Number(n.pedidoId);
    if (!Number.isInteger(id) || id <= 0) continue;
    const r = mapa.get(id) ?? { comPropostas: false, primeiraPropostaEm: null, vistoPeloClienteEm: null };
    const respondeu = profissionalRespondeu(n.propostasJson, n.estado) || (n.valorAcordado != null && n.valorAcordado !== "");
    if (respondeu) r.comPropostas = true;
    const em = primeiraPropostaEm(n.propostasJson);
    if (em && (!r.primeiraPropostaEm || em < r.primeiraPropostaEm)) r.primeiraPropostaEm = em;
    const visto = dataValida(n.vistoPeloClienteEm);
    if (visto && (!r.vistoPeloClienteEm || visto < r.vistoPeloClienteEm)) r.vistoPeloClienteEm = visto;
    mapa.set(id, r);
  }
  return mapa;
}

/** O primeiro instante em que o cliente teve propostas: o mais cedo dos três sinais. */
export function aoClienteEm(...sinais: Array<Date | null | undefined>): Date | null {
  let melhor: Date | null = null;
  for (const s of sinais) if (s instanceof Date && !Number.isNaN(s.getTime()) && (!melhor || s < melhor)) melhor = s;
  return melhor;
}

export function mediana(valores: readonly number[]): number | null {
  if (valores.length === 0) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  const r = v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  return Math.round(r * 10) / 10;
}

export type FaixaDoTempo = "ate3h" | "de3a24h" | "mais24h";
export const FAIXAS_DO_TEMPO: ReadonlyArray<{ id: FaixaDoTempo; rotulo: string }> = [
  { id: "ate3h", rotulo: "Até 3 h" },
  { id: "de3a24h", rotulo: "De 3 a 24 h" },
  { id: "mais24h", rotulo: "Mais de 24 h" },
];

export function faixaDoTempo(horas: number): FaixaDoTempo {
  if (horas < HORAS_DA_FAIXA_RAPIDA) return "ate3h";
  if (horas <= HORAS_DA_FAIXA_MEDIA) return "de3a24h";
  return "mais24h";
}

/** Um pedido, com o que a conta dos tempos precisa. */
export type PedidoDosTempos = {
  id: number;
  criadoEm: Date | null;
  primeiraPropostaEm: Date | null;
  aoClienteEm: Date | null;
  contratado: boolean;
  concluido: boolean;
};

export type LinhaDaFaixa = {
  faixa: FaixaDoTempo;
  rotulo: string;
  ids: number[];
  n: number;
  contratados: number;
  concluidos: number;
  /** % dos desta faixa. */
  pctContratados: number;
  pctConcluidos: number;
};

export type TemposDasPropostas = {
  /** Mediana, em horas de atendimento, desde a chegada. */
  medianaPrimeiraPropostaHoras: number | null;
  medianaAoClienteHoras: number | null;
  /** Quantos pedidos entram em cada mediana (os que têm a data). */
  comDataDaProposta: number;
  comDataAoCliente: number;
  /** Dos que tiveram propostas no cliente (com data), quantos em menos de 3 h de atendimento. */
  aoClienteEm3h: { n: number; de: number; ids: number[]; percentagem: number };
  meta: { medianaAoClienteHoras: number; cumpre: boolean | null };
  porFaixa: LinhaDaFaixa[];
};

const pct = (parte: number, todo: number) => (todo > 0 ? Math.round((parte / todo) * 1000) / 10 : 0);

export function temposDasPropostas(pedidos: readonly PedidoDosTempos[]): TemposDasPropostas {
  const horasProposta: number[] = [];
  const horasCliente: Array<{ p: PedidoDosTempos; h: number }> = [];
  for (const p of pedidos) {
    if (!p.criadoEm) continue;
    if (p.primeiraPropostaEm && p.primeiraPropostaEm >= p.criadoEm) horasProposta.push(horasUteis(p.criadoEm, p.primeiraPropostaEm));
    if (p.aoClienteEm && p.aoClienteEm >= p.criadoEm) horasCliente.push({ p, h: horasUteis(p.criadoEm, p.aoClienteEm) });
  }
  const medianaAoCliente = mediana(horasCliente.map((x) => x.h));
  const rapidos = horasCliente.filter((x) => faixaDoTempo(x.h) === "ate3h");
  const porFaixa = FAIXAS_DO_TEMPO.map(({ id, rotulo }) => {
    const dentro = horasCliente.filter((x) => faixaDoTempo(x.h) === id).map((x) => x.p);
    const contratados = dentro.filter((p) => p.contratado || p.concluido).length;
    const concluidos = dentro.filter((p) => p.concluido).length;
    return {
      faixa: id,
      rotulo,
      ids: dentro.map((p) => p.id).sort((a, b) => b - a),
      n: dentro.length,
      contratados,
      concluidos,
      pctContratados: pct(contratados, dentro.length),
      pctConcluidos: pct(concluidos, dentro.length),
    };
  });
  return {
    medianaPrimeiraPropostaHoras: mediana(horasProposta),
    medianaAoClienteHoras: medianaAoCliente,
    comDataDaProposta: horasProposta.length,
    comDataAoCliente: horasCliente.length,
    aoClienteEm3h: {
      n: rapidos.length,
      de: horasCliente.length,
      ids: rapidos.map((x) => x.p.id).sort((a, b) => b - a),
      percentagem: pct(rapidos.length, horasCliente.length),
    },
    meta: {
      medianaAoClienteHoras: META_DA_MEDIANA_AO_CLIENTE_HORAS,
      cumpre: medianaAoCliente == null ? null : medianaAoCliente < META_DA_MEDIANA_AO_CLIENTE_HORAS,
    },
    porFaixa,
  };
}
