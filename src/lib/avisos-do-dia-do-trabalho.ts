/**
 * OS AVISOS DO DIA DO TRABALHO — d149 (29-11-2026, o dono). PURO.
 *
 * Substitui o lembrete da manhã (`lembrete-do-trabalho-de-hoje.ts`, de 29-09),
 * que saía às 7h a todos os trabalhos do dia e com os dados do cliente. Agora,
 * no estilo curto da d135b («CLYON · …»), ao parceiro (o WhatsApp dos avisos,
 * com o «parar» dele, e a app Pro):
 *
 *  1. O LEMBRETE, 2 HORAS ANTES de cada trabalho com dia e hora marcados
 *     (`dataCombinada` — o que o parceiro marcou; o que o cliente pediu não
 *     conta, como na d138):
 *       «CLYON · Lembrete: hoje às 9:00 tem o trabalho #N (Serviço, Localidade). Bom trabalho!»
 *     Nunca antes das 7h00: um trabalho das 8h às 8h59 é lembrado às 7h00; um
 *     ainda mais cedo (antes das 8h — às 7h00 já não daria uma hora de aviso)
 *     é lembrado na véspera às 20h00 («amanhã às 6:00…»). Um dia sem hora
 *     (meia-noite) é lembrado às 7h00 desse dia («hoje tem o trabalho #N»).
 *     Num trabalho de vários dias (d64), um em cada dia.
 *
 *  2. DEPOIS DA HORA, sem «Está feito»: 3 h depois do início e, de qualquer
 *     forma, às 20h desse dia (um trabalho que começa depois das 18h, a quem às
 *     20h ainda não daria 2 h, é perguntado no dia seguinte às 9h):
 *       «CLYON · O trabalho #N era hoje às 9:00. Já está feito? Marque «Está feito» na app. Se não foi feito, diga-nos o que aconteceu.»
 *     A resposta dele vai a uma pessoa (a porta de sempre: «Profissional
 *     escreveu — responder»). Num trabalho de vários dias, só depois do último.
 *
 *  3. À EQUIPA: no dia seguinte às 10h (e pelo menos 2 h depois da pergunta),
 *     se continuar sem «Está feito», o trabalho passa à equipa — a linha dele
 *     no «Trabalhos com a data passada» da Mesa diz que o parceiro foi
 *     perguntado e não respondeu.
 *
 * As mensagens ao parceiro só das 7h às 21h de Lisboa (a janela dele, a do
 * lembrete de sempre, e não a 9h–20h dos clientes). Cada aviso uma vez por
 * trabalho e por dia (o índice da base é que o garante). Contas de teste fora.
 */

import { diaEmLisboa, instanteDaBase, instanteEmLisboa, pecasEmLisboa, somarDiasAoDia } from "./hora-de-lisboa";
import { diasDoTrabalho, diaNDeM } from "./varios-dias";
import { servicoEmPalavras } from "./servico-em-palavras";
import { HORA_DO_LEMBRETE, ULTIMA_HORA_DO_LEMBRETE } from "./lembrete-do-trabalho-de-hoje";

/** O lembrete sai 2 h antes. */
export const HORAS_ANTES = 2;
/** Nunca antes das 7h00 (a não ser na véspera, às 20h00). */
export const NUNCA_ANTES_DAS = HORA_DO_LEMBRETE;
/** Um trabalho antes das 8h00 é lembrado na véspera, a esta hora. */
export const VESPERA_AS = 20;
/** A partir desta hora de início, o lembrete das 7h00 ainda dá uma hora de aviso. */
export const INICIO_MINIMO_PARA_AS_7 = 8;
/** A pergunta do «Está feito?» sai 3 h depois do início… */
export const HORAS_DEPOIS = 3;
/** …e, de qualquer forma, às 20h desse dia. */
export const ATE_AS = 20;
/** No dia seguinte, a esta hora, passa à equipa. */
export const EQUIPA_NO_DIA_SEGUINTE_AS = 10;
/** A janela das mensagens ao parceiro (Lisboa): a do lembrete de sempre (7h–21h, `lembrete-do-trabalho-de-hoje.ts`). */
export const JANELA_DO_PARCEIRO = Object.freeze({ abre: HORA_DO_LEMBRETE, fecha: ULTIMA_HORA_DO_LEMBRETE });
/** Mensagens por passagem (de 10 em 10 min) — muitas de seguida fazem a Meta desconfiar do número. */
export const AVISOS_POR_PASSAGEM = 8;

type Data = string | Date | null | undefined;
const HORA_MS = 3_600_000;

const minutosDoDia = (d: Date) => {
  const p = pecasEmLisboa(d);
  return p.hora * 60 + p.minuto;
};

/** Tem hora marcada? (meia-noite de Lisboa = só o dia). */
export function temHora(inicio: Date): boolean {
  return minutosDoDia(inicio) !== 0;
}

const as = (dia: string, hora: number) => instanteEmLisboa(`${dia}T${String(hora).padStart(2, "0")}:00`) as Date;

/** «9:00», «14:30» — a hora de Lisboa, sem o zero à frente. */
export function horaCurta(d: Date): string {
  const p = pecasEmLisboa(d);
  return `${p.hora}:${String(p.minuto).padStart(2, "0")}`;
}

/**
 * QUANDO SAI O LEMBRETE. 2 h antes; se isso cair antes das 7h00, às 7h00 (para
 * um trabalho às 8h ou depois); mais cedo ainda, na véspera às 20h00. Sem hora,
 * às 7h00 do dia.
 */
export function horaDoLembrete(inicio: Date): Date {
  const dia = diaEmLisboa(inicio);
  if (!temHora(inicio)) return as(dia, NUNCA_ANTES_DAS);
  const m = minutosDoDia(inicio);
  if (m - HORAS_ANTES * 60 >= NUNCA_ANTES_DAS * 60) return new Date(inicio.getTime() - HORAS_ANTES * HORA_MS);
  if (m >= INICIO_MINIMO_PARA_AS_7 * 60) return as(dia, NUNCA_ANTES_DAS);
  return as(somarDiasAoDia(dia, -1), VESPERA_AS);
}

/**
 * QUANDO SAI O «JÁ ESTÁ FEITO?». 3 h depois do início, mas nunca depois das
 * 20h desse dia; quem começa depois das 18h (às 20h ainda não teria 2 h) é
 * perguntado no dia seguinte às 9h. Sem hora, às 20h do dia.
 */
export function horaDoDepois(inicio: Date): Date {
  const dia = diaEmLisboa(inicio);
  if (!temHora(inicio)) return as(dia, ATE_AS);
  const m = minutosDoDia(inicio);
  if (m + HORAS_DEPOIS * 60 <= ATE_AS * 60) return new Date(inicio.getTime() + HORAS_DEPOIS * HORA_MS);
  if (m + 2 * 60 <= ATE_AS * 60) return as(dia, ATE_AS);
  return as(somarDiasAoDia(dia, 1), 9);
}

/** QUANDO PASSA À EQUIPA: no dia seguinte às 10h, e pelo menos 2 h depois da pergunta. */
export function horaDaEquipa(inicio: Date): Date {
  const dez = as(somarDiasAoDia(diaEmLisboa(inicio), 1), EQUIPA_NO_DIA_SEGUINTE_AS);
  const depois = horaDoDepois(inicio).getTime() + 2 * HORA_MS;
  return new Date(Math.max(dez.getTime(), depois));
}

/** Está na janela do parceiro (7h–21h de Lisboa)? */
export function naJanelaDoParceiro(agora: Date): boolean {
  const h = pecasEmLisboa(agora).hora;
  return h >= JANELA_DO_PARCEIRO.abre && h < JANELA_DO_PARCEIRO.fecha;
}

/* ── O trabalho e o que lhe fazer ───────────────────────────────────────── */

export type TrabalhoDoDia = {
  negociacaoId: number;
  pedidoId: number;
  providerId: number;
  parceiro: string;
  telefoneParceiro: string | null;
  emailParceiro: string | null;
  /** A vontade dele (`whatsappAvisos`, que o «parar» desliga). */
  querWhatsApp: boolean;
  /** Conta de teste (`contaDeTeste`, ou «teste» no nome): fica de fora. */
  deTeste: boolean;
  servico: string | null;
  localidade: string | null;
  /** O dia e a hora que o parceiro marcou. */
  dataCombinada: Data;
  /** d64: os vários dias. */
  diasDoTrabalhoJson?: string | null;
  /** «Está feito» (a prova), confirmado ou dado por feito. */
  feito: boolean;
};

/** O que já se fez a este trabalho, neste dia (`avisosDoDiaDoTrabalho`). */
export type EtapasDoDepois = { depoisEm?: Data; equipaEm?: Data };

export type DiaParaLembrar = { dia: string; inicio: Date; n: number; de: number };

/** Os dias do trabalho, só com a data que o parceiro marcou. */
export function diasMarcados(t: Pick<TrabalhoDoDia, "dataCombinada" | "diasDoTrabalhoJson">): DiaParaLembrar[] {
  const d = instanteDaBase(t.dataCombinada ?? null);
  if (!d) return [];
  const lista = diasDoTrabalho({ dataCombinada: d, dataAgendada: null, diasDoTrabalhoJson: t.diasDoTrabalhoJson ?? null });
  return lista.map((x, i) => ({ dia: x.dia, inicio: new Date(x.inicio), n: i + 1, de: lista.length }));
}

/** O dia a lembrar agora (o lembrete já devido e com o trabalho por começar), ou null. */
export function diaParaLembrar(t: TrabalhoDoDia, agora: Date): DiaParaLembrar | null {
  if (t.feito || t.deTeste || !naJanelaDoParceiro(agora)) return null;
  for (const d of diasMarcados(t)) {
    const fim = temHora(d.inicio) ? d.inicio : as(d.dia, JANELA_DO_PARCEIRO.fecha);
    if (agora.getTime() >= horaDoLembrete(d.inicio).getTime() && agora.getTime() < fim.getTime()) return d;
  }
  return null;
}

/** O último dia (é depois dele que se pergunta pelo «Está feito»). */
export function ultimoDiaMarcado(t: Pick<TrabalhoDoDia, "dataCombinada" | "diasDoTrabalhoJson">): DiaParaLembrar | null {
  const l = diasMarcados(t);
  return l.length ? l[l.length - 1] : null;
}

export type DepoisDaHora = { perguntar: boolean; equipa: boolean; dia: DiaParaLembrar | null };

/**
 * DEPOIS DA HORA. A pergunta: passou a hora dela, ainda não chegou a da
 * equipa (um trabalho de há uma semana não leva «era hoje»), na janela dele, e
 * só uma vez. A equipa: passou a hora dela e a pergunta saiu (ou tentou sair) —
 * os antigos, de antes desta regra, já estão na Mesa sem precisar disto.
 */
export function depoisDaHora(t: TrabalhoDoDia, e: EtapasDoDepois | null | undefined, agora: Date): DepoisDaHora {
  const dia = ultimoDiaMarcado(t);
  if (!dia || t.feito || t.deTeste) return { perguntar: false, equipa: false, dia };
  const et = e ?? {};
  const agoraMs = agora.getTime();
  const depois = horaDoDepois(dia.inicio).getTime();
  const equipa = horaDaEquipa(dia.inicio).getTime();
  const perguntou = instanteDaBase(et.depoisEm ?? null) != null;
  return {
    dia,
    perguntar: !perguntou && agoraMs >= depois && agoraMs < equipa && naJanelaDoParceiro(agora),
    equipa: perguntou && !instanteDaBase(et.equipaEm ?? null) && agoraMs >= equipa,
  };
}

/* ── Os textos ──────────────────────────────────────────────────────────── */

const maiuscula = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** «(Recolha de móveis, Almada)», «(dia 2 de 3, Recolha de móveis, Almada)». */
function entreParenteses(t: Pick<TrabalhoDoDia, "servico" | "localidade">, d?: DiaParaLembrar | null): string {
  const local = String(t.localidade ?? "").replace(/\b\d{4}-\d{3}\b/g, " ").replace(/\s+/g, " ").replace(/^[\s,·-]+|[\s,·-]+$/g, "").trim();
  const partes = [d && d.de > 1 ? diaNDeM(d.n, d.de) : "", maiuscula(servicoEmPalavras(t.servico)), local].filter(Boolean);
  return `(${partes.join(", ")})`;
}

/** «hoje», «amanhã» ou «no dia 30/11» — de `agora` para o dia do trabalho. */
function quandoEmPalavras(dia: string, agora: Date): string {
  const hoje = diaEmLisboa(agora);
  if (dia === hoje) return "hoje";
  if (dia === somarDiasAoDia(hoje, 1)) return "amanhã";
  if (dia === somarDiasAoDia(hoje, -1)) return "ontem";
  const [, m, d] = dia.split("-");
  return `no dia ${d}/${m}`;
}

/** O LEMBRETE. A ligação do pedido vai na linha de baixo. */
export function textoDoLembrete(t: Pick<TrabalhoDoDia, "pedidoId" | "servico" | "localidade">, d: DiaParaLembrar, agora: Date, ligacao: string): string {
  const quando = quandoEmPalavras(d.dia, agora);
  const hora = temHora(d.inicio) ? ` às ${horaCurta(d.inicio)}` : "";
  return `CLYON · Lembrete: ${quando}${hora} tem o trabalho #${t.pedidoId} ${entreParenteses(t, d)}. Bom trabalho!\n${ligacao}`;
}

/** O «JÁ ESTÁ FEITO?». */
export function textoDoDepois(t: Pick<TrabalhoDoDia, "pedidoId">, d: DiaParaLembrar, agora: Date, ligacao: string): string {
  const quando = quandoEmPalavras(d.dia, agora);
  const hora = temHora(d.inicio) ? ` às ${horaCurta(d.inicio)}` : "";
  return (
    `CLYON · O trabalho #${t.pedidoId} era ${quando}${hora}. Já está feito? Marque «Está feito» na app. ` +
    `Se não foi feito, diga-nos o que aconteceu.\n${ligacao}`
  );
}

/** Os títulos na app Pro. */
export const tituloDoLembrete = (pedidoId: number) => `Lembrete — trabalho #${pedidoId}`;
export const tituloDoDepois = (pedidoId: number) => `Já está feito? — trabalho #${pedidoId}`;

/** O motivo no histórico do pedido. */
export function historicoDaEquipa(pedidoId: number, parceiro: string): string {
  return `O trabalho #${pedidoId} passou da data e ${parceiro} não marcou «Está feito» depois da pergunta: passou à equipa (Mesa › Trabalhos com a data passada).`;
}

/* ── A passagem, com o mundo de fora fingível ───────────────────────────── */

export type TipoDoAviso = "depois" | "equipa";

export type DependenciasDoDiaDoTrabalho = {
  agora: Date;
  trabalhos: () => Promise<TrabalhoDoDia[]>;
  /** O que já se fez, por `${negociacaoId}:${dia}`. */
  etapas: (chaves: string[]) => Promise<Map<string, EtapasDoDepois>>;
  /** Reserva o lembrete deste dia (uma vez só). false = já estava. */
  reservarLembrete: (t: TrabalhoDoDia, dia: string) => Promise<boolean>;
  /** Reserva a pergunta ou a equipa (uma vez só). false = já estava. */
  reservar: (t: TrabalhoDoDia, dia: string, tipo: TipoDoAviso) => Promise<boolean>;
  /** A ligação do pedido no painel dele. */
  ligacao: (t: TrabalhoDoDia) => string;
  /** Manda ao parceiro (WhatsApp dos avisos e app Pro): os canais por onde saiu. */
  enviarAoParceiro: (t: TrabalhoDoDia, texto: string, titulo: string, tipo: "lembrete" | "depois", dia: string) => Promise<string[]>;
  historico: (pedidoId: number, linha: string) => Promise<void>;
};

export const chaveDoDia = (negociacaoId: number, dia: string) => `${negociacaoId}:${dia}`;

/** UMA PASSAGEM: os lembretes, as perguntas do «Está feito» e a equipa. Devolve as linhas do que fez. */
export async function correrOsAvisosDoDia(d: DependenciasDoDiaDoTrabalho): Promise<{ linhas: string[] }> {
  const linhas: string[] = [];
  const todos = (await d.trabalhos()).filter((t) => !t.deTeste && !t.feito);
  if (todos.length === 0) return { linhas };
  const etapas = await d.etapas(
    todos.map((t) => ultimoDiaMarcado(t)).map((x, i) => (x ? chaveDoDia(todos[i].negociacaoId, x.dia) : "")).filter(Boolean),
  );
  let mensagens = 0;
  for (const t of todos) {
    // 1. O lembrete.
    const dl = diaParaLembrar(t, d.agora);
    if (dl && mensagens < AVISOS_POR_PASSAGEM && (await d.reservarLembrete(t, dl.dia))) {
      mensagens++;
      const canais = await d.enviarAoParceiro(t, textoDoLembrete(t, dl, d.agora, d.ligacao(t)), tituloDoLembrete(t.pedidoId), "lembrete", dl.dia).catch(() => [] as string[]);
      await d
        .historico(t.pedidoId, canais.length ? `O lembrete do trabalho saiu a ${t.parceiro} (${canais.join(" e ")}).` : `O lembrete do trabalho NÃO saiu a ${t.parceiro}: sem os avisos do WhatsApp ligados nem a app.`)
        .catch(() => {});
      linhas.push(`lembrete #${t.pedidoId} (${canais.join("+") || "sem canal"})`);
    }
    // 2 e 3. Depois da hora.
    const ud = ultimoDiaMarcado(t);
    if (!ud) continue;
    const o = depoisDaHora(t, etapas.get(chaveDoDia(t.negociacaoId, ud.dia)), d.agora);
    if (o.perguntar && mensagens < AVISOS_POR_PASSAGEM && (await d.reservar(t, ud.dia, "depois"))) {
      mensagens++;
      const canais = await d.enviarAoParceiro(t, textoDoDepois(t, ud, d.agora, d.ligacao(t)), tituloDoDepois(t.pedidoId), "depois", ud.dia).catch(() => [] as string[]);
      await d
        .historico(t.pedidoId, canais.length ? `A pergunta «Já está feito?» saiu a ${t.parceiro} (${canais.join(" e ")}).` : `A pergunta «Já está feito?» NÃO saiu a ${t.parceiro}: sem os avisos do WhatsApp ligados nem a app.`)
        .catch(() => {});
      linhas.push(`está feito? #${t.pedidoId} (${canais.join("+") || "sem canal"})`);
    }
    if (o.equipa && (await d.reservar(t, ud.dia, "equipa"))) {
      await d.historico(t.pedidoId, historicoDaEquipa(t.pedidoId, t.parceiro)).catch(() => {});
      linhas.push(`#${t.pedidoId} à equipa (sem «Está feito»)`);
    }
  }
  return { linhas };
}
