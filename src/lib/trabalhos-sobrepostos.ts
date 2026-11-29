/**
 * TRABALHOS SOBREPOSTOS — d159 (29-11-2026, o dono). PURO.
 *
 * Na Agenda, o mesmo parceiro tinha dois trabalhos na mesma terça, um às 10:30
 * e outro às 10:37. Cada um leva o seu lembrete (d149), mas chegar a tempo aos
 * dois é difícil. A regra: dois trabalhos contratados do MESMO parceiro, no
 * MESMO dia, com MENOS DE 1 HORA entre as horas marcadas, estão sobrepostos.
 *
 *  - Ao parceiro vai UMA mensagem de aviso por par («CLYON · Atenção: …»). Não
 *    se muda nada sozinho: ele decide se combina outra hora com um dos
 *    clientes. Sai na passagem do assistente (de 10 em 10 min) a seguir à
 *    sobreposição passar a existir — venha a hora de onde vier (app, painel,
 *    backoffice ou Vitória) —, entre as 8h e as 21h de Lisboa; fora disso, às
 *    8h seguintes. Volta a avisar só se as horas mudarem e continuarem
 *    sobrepostas (a assinatura do par leva as duas horas).
 *  - Na Agenda do backoffice, os dois blocos levam o sinal âmbar «sobreposto».
 *
 * Só com hora marcada dos dois lados (a meia-noite é «só o dia»), só o que o
 * parceiro marcou (`dataCombinada`; num trabalho de vários dias, cada dia),
 * só trabalhos por fazer e ainda por começar. Contas de teste fora.
 */

import { diaEmLisboa, pecasEmLisboa, somarDiasAoDia } from "./hora-de-lisboa";

/** Menos do que isto entre as horas marcadas = sobrepostos. */
export const MINUTOS_MINIMOS_ENTRE_TRABALHOS = 60;
/** A janela do aviso ao parceiro (Lisboa): das 8h às 21h. */
export const JANELA_DA_SOBREPOSICAO = Object.freeze({ abre: 8, fecha: 21 });
/** Avisos por passagem — muitos de seguida fazem a Meta desconfiar do número. */
export const SOBREPOSICOES_POR_PASSAGEM = 8;

const MINUTO = 60_000;

/** Um dia de um trabalho, com a hora marcada. */
export type Marcado = {
  negociacaoId: number;
  pedidoId: number;
  providerId: number;
  inicio: Date;
  localidade?: string | null;
};

export type ParSobreposto = {
  /** O mais cedo primeiro. */
  a: Marcado;
  b: Marcado;
  /** O dia, em Lisboa (AAAA-MM-DD). */
  dia: string;
  /** Os minutos entre as duas horas. */
  minutos: number;
};

const temHora = (d: Date) => {
  const p = pecasEmLisboa(d);
  return !(p.hora === 0 && p.minuto === 0);
};

/** Os pares sobrepostos (mesmo parceiro, mesmo dia, menos de 1 h), do mais cedo para o mais tarde. */
export function paresSobrepostos(lista: ReadonlyArray<Marcado>): ParSobreposto[] {
  const validos = lista
    .filter((m) => m.inicio instanceof Date && !Number.isNaN(m.inicio.getTime()) && temHora(m.inicio))
    .sort((x, y) => x.inicio.getTime() - y.inicio.getTime() || x.negociacaoId - y.negociacaoId);
  const pares: ParSobreposto[] = [];
  for (let i = 0; i < validos.length; i++) {
    for (let j = i + 1; j < validos.length; j++) {
      const a = validos[i];
      const b = validos[j];
      if (a.providerId !== b.providerId || a.negociacaoId === b.negociacaoId) continue;
      const minutos = Math.round((b.inicio.getTime() - a.inicio.getTime()) / MINUTO);
      if (minutos >= MINUTOS_MINIMOS_ENTRE_TRABALHOS) continue;
      const dia = diaEmLisboa(a.inicio);
      if (dia !== diaEmLisboa(b.inicio)) continue;
      pares.push({ a, b, dia, minutos });
    }
  }
  return pares;
}

/**
 * A assinatura do par: as duas negociações e as duas horas. Muda quando uma
 * das horas muda — e só então se volta a avisar.
 */
export function assinaturaDoPar(p: ParSobreposto): { negA: number; negB: number; assinatura: string } {
  const [x, y] = p.a.negociacaoId < p.b.negociacaoId ? [p.a, p.b] : [p.b, p.a];
  return { negA: x.negociacaoId, negB: y.negociacaoId, assinatura: `${x.inicio.toISOString()}|${y.inicio.toISOString()}` };
}

/** As marcas da Agenda: `${negociacaoId}:${dia}` → os pedidos com que se sobrepõe. */
export function marcasDeSobreposicao(lista: ReadonlyArray<Marcado>): Map<string, number[]> {
  const m = new Map<string, number[]>();
  const juntar = (x: Marcado, outro: number, dia: string) => {
    const k = `${x.negociacaoId}:${dia}`;
    const l = m.get(k) ?? [];
    if (!l.includes(outro)) l.push(outro);
    m.set(k, l);
  };
  for (const p of paresSobrepostos(lista)) {
    juntar(p.a, p.b.pedidoId, p.dia);
    juntar(p.b, p.a.pedidoId, p.dia);
  }
  return m;
}

/** Está na janela do aviso (8h–21h de Lisboa)? */
export function naJanelaDaSobreposicao(agora: Date): boolean {
  const h = pecasEmLisboa(agora).hora;
  return h >= JANELA_DA_SOBREPOSICAO.abre && h < JANELA_DA_SOBREPOSICAO.fecha;
}

/* ── O texto ────────────────────────────────────────────────────────────── */

const DIAS_DA_SEMANA = ["no domingo", "na segunda", "na terça", "na quarta", "na quinta", "na sexta", "no sábado"];

/** «hoje, 01/12», «amanhã, 01/12», «na terça, 01/12». */
export function diaDoAviso(dia: string, agora: Date): string {
  const [, m, d] = dia.split("-");
  const curto = `${d}/${m}`;
  const hoje = diaEmLisboa(agora);
  if (dia === hoje) return `hoje, ${curto}`;
  if (dia === somarDiasAoDia(hoje, 1)) return `amanhã, ${curto}`;
  const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
  return `${DIAS_DA_SEMANA[semana]}, ${curto}`;
}

const horaCurta = (d: Date) => {
  const p = pecasEmLisboa(d);
  return `${p.hora}:${String(p.minuto).padStart(2, "0")}`;
};

/** «Almada» — sem o código postal. Vazio sem localidade. */
function localidadeLimpa(l: string | null | undefined): string {
  return String(l ?? "")
    .replace(/\b\d{4}-\d{3}\b/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,·-]+|[\s,·-]+$/g, "")
    .trim();
}

const umTrabalho = (m: Marcado) => {
  const l = localidadeLimpa(m.localidade);
  return `o #${m.pedidoId} às ${horaCurta(m.inicio)}${l ? ` (${l})` : ""}`;
};

/** O AVISO AO PARCEIRO. */
export function textoDaSobreposicao(p: ParSobreposto, agora: Date): string {
  return (
    `CLYON · Atenção: ${diaDoAviso(p.dia, agora)}, tem ${umTrabalho(p.a)} e ${umTrabalho(p.b)}. ` +
    "Pode ser difícil chegar a tempo aos dois. Se quiser, combine outra hora com um dos clientes e mude-a na app — " +
    "o ideal é pelo menos 1 hora entre eles."
  );
}

/** O título na app Pro. */
export const tituloDaSobreposicao = (p: ParSobreposto) => `Trabalhos sobrepostos — #${p.a.pedidoId} e #${p.b.pedidoId}`;

/* ── A passagem, com o mundo de fora fingível ───────────────────────────── */

export type DependenciasDaSobreposicao = {
  agora: Date;
  /** Os dias marcados, por fazer e ainda por começar (já sem as contas de teste). */
  marcados: () => Promise<Marcado[]>;
  /** Reserva o aviso deste par com estas horas (uma vez só). false = já tinha saído. */
  reservar: (p: ParSobreposto) => Promise<boolean>;
  /** Manda ao parceiro (WhatsApp dos avisos e app Pro): os canais por onde saiu. */
  enviarAoParceiro: (p: ParSobreposto, texto: string, titulo: string) => Promise<string[]>;
  historico: (pedidoId: number, linha: string) => Promise<void>;
};

/** UMA PASSAGEM: os avisos de trabalhos sobrepostos. Devolve as linhas do que fez. */
export async function correrOsAvisosDeSobreposicao(d: DependenciasDaSobreposicao): Promise<{ linhas: string[]; pares: ParSobreposto[] }> {
  const linhas: string[] = [];
  const agoraMs = d.agora.getTime();
  const futuros = (await d.marcados()).filter((m) => m.inicio.getTime() > agoraMs);
  const pares = paresSobrepostos(futuros);
  if (!naJanelaDaSobreposicao(d.agora)) return { linhas, pares };
  let enviados = 0;
  for (const p of pares) {
    if (enviados >= SOBREPOSICOES_POR_PASSAGEM) break;
    if (!(await d.reservar(p))) continue;
    enviados++;
    const canais = await d.enviarAoParceiro(p, textoDaSobreposicao(p, d.agora), tituloDaSobreposicao(p)).catch(() => [] as string[]);
    const linha = canais.length
      ? `O aviso de trabalhos sobrepostos (#${p.a.pedidoId} e #${p.b.pedidoId}, ${p.minutos} min entre eles) saiu ao parceiro (${canais.join(" e ")}).`
      : `O aviso de trabalhos sobrepostos (#${p.a.pedidoId} e #${p.b.pedidoId}) NÃO saiu ao parceiro: sem os avisos do WhatsApp ligados nem a app.`;
    await d.historico(p.a.pedidoId, linha).catch(() => {});
    await d.historico(p.b.pedidoId, linha).catch(() => {});
    linhas.push(`sobrepostos #${p.a.pedidoId}+#${p.b.pedidoId} (${canais.join("+") || "sem canal"})`);
  }
  return { linhas, pares };
}
