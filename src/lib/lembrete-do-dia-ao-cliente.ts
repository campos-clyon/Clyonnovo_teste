/**
 * O LEMBRETE DO DIA AO CLIENTE — d159 (29-11-2026, o dono). PURO.
 *
 * No dia do trabalho, ao cliente, pelo WhatsApp da Vitória (na língua dele: o
 * tradutor e, se falhar, as traduções fixas):
 *
 *   «Olá, Ana! Lembrete: hoje tem a recolha de monos do pedido #N. O parceiro
 *    Recolhas Tejo deve chegar entre as 10:00 e as 11:00.»
 *
 * A janela é SEMPRE a hora marcada −30/+30 min (`janela-de-chegada.ts`): ao
 * parceiro vai a hora exacta, ao cliente nunca.
 *
 * QUANDO: 2 h antes da hora marcada, nunca antes das 9h — um trabalho antes das
 * 11h é lembrado na véspera às 19h («amanhã»). Sai na janela do cliente, das 9h
 * às 20h de Lisboa (d186, 01-12-2026; o que ficar fora espera
 * pelas 9h, e já diz «hoje»), e só até à hora marcada. Ao domingo, só o
 * lembrete de um trabalho desse mesmo dia (a véspera de uma segunda não sai). Uma vez por trabalho e por dia marcado (se o dia mudar, o novo dia
 * leva o seu); num trabalho de vários dias, só o primeiro.
 *
 * SÓ trabalhos contratados com dia E hora (o que o parceiro marcou), por
 * fazer, de pedidos vivos (nem cancelados nem concluídos). Contas de teste
 * fora (o parceiro ou o cliente). Sem preços, sem promessas, «parceiro».
 */

import { diaEmLisboa, instanteEmLisboa, pecasEmLisboa, somarDiasAoDia } from "./hora-de-lisboa";
import { JANELA_DE_CONTACTO, eDomingoEmLisboa, naJanelaDeContacto } from "./janela-de-contacto";
import { diasMarcados } from "./avisos-do-dia-do-trabalho";
import { entreAsHoras, janelaDeChegada } from "./janela-de-chegada";
import { CATEGORIAS_COM_PALAVRAS, servicoEmPalavras } from "./servico-em-palavras";

/** 2 h antes da hora marcada… */
export const HORAS_ANTES_AO_CLIENTE = 2;
/** …nunca antes das 9h (a janela abre): um trabalho antes das 11h é lembrado na véspera… */
export const HORA_MINIMA_DO_DIA = JANELA_DE_CONTACTO.abre + HORAS_ANTES_AO_CLIENTE;
/** …às 19h (a última hora da janela do cliente — d186). */
export const VESPERA_AO_CLIENTE_AS = JANELA_DE_CONTACTO.fecha - 1;
/** A janela do envio ao cliente (Lisboa): a de contacto, desde a d186. */
export const JANELA_DO_CLIENTE = JANELA_DE_CONTACTO;
/** Mensagens por passagem. */
export const LEMBRETES_AO_CLIENTE_POR_PASSAGEM = 8;

const HORA_MS = 3_600_000;

type Data = string | Date | null | undefined;

export type TrabalhoParaOCliente = {
  negociacaoId: number;
  pedidoId: number;
  servico: string | null;
  /** O nome do parceiro (o da proposta). */
  parceiro: string;
  /** O nome do cliente (só o primeiro vai na mensagem). */
  clienteNome: string | null;
  /** O telemóvel do cliente («3519XXXXXXXX»), ou null. */
  telemovel: string | null;
  /** Conta de teste — do parceiro ou do cliente: fica de fora. */
  deTeste: boolean;
  /** O dia e a hora que o parceiro marcou. */
  dataCombinada: Data;
  diasDoTrabalhoJson?: string | null;
  feito: boolean;
};

/** A que horas sai: 2 h antes; antes das 10h, na véspera às 20h. */
export function horaDoLembreteAoCliente(inicio: Date): Date {
  const p = pecasEmLisboa(inicio);
  if (p.hora < HORA_MINIMA_DO_DIA) {
    const vespera = somarDiasAoDia(diaEmLisboa(inicio), -1);
    return instanteEmLisboa(`${vespera}T${String(VESPERA_AO_CLIENTE_AS).padStart(2, "0")}:00`) as Date;
  }
  return new Date(inicio.getTime() - HORAS_ANTES_AO_CLIENTE * HORA_MS);
}

export function naJanelaDoCliente(agora: Date): boolean {
  return naJanelaDeContacto(agora);
}

/** O dia a lembrar agora ao cliente (o primeiro dia, com hora), ou null. */
export function diaParaLembrarAoCliente(t: TrabalhoParaOCliente, agora: Date): { dia: string; inicio: Date } | null {
  if (t.feito || t.deTeste || !t.telemovel || !naJanelaDoCliente(agora)) return null;
  const primeiro = diasMarcados(t)[0];
  if (!primeiro || !janelaDeChegada(primeiro.inicio)) return null;
  const ms = agora.getTime();
  if (ms < horaDoLembreteAoCliente(primeiro.inicio).getTime() || ms >= primeiro.inicio.getTime()) return null;
  // d186: ao domingo, só o lembrete de um trabalho desse mesmo dia.
  if (eDomingoEmLisboa(agora) && primeiro.dia !== diaEmLisboa(agora)) return null;
  return { dia: primeiro.dia, inicio: primeiro.inicio };
}

const FEMININOS = /^(recolha|mudança|montagem|jardinagem|manutenção)/;

/** «a recolha de monos», «o esvaziamento de casa», «a mudança»; sem serviço conhecido, «o trabalho». */
export function oServicoDoLembrete(tipo: string | null | undefined): string {
  if (!tipo || tipo === "outro" || !CATEGORIAS_COM_PALAVRAS.includes(tipo)) return "o trabalho";
  const nome = servicoEmPalavras(tipo).toLowerCase();
  return `${FEMININOS.test(nome) ? "a" : "o"} ${nome}`;
}

/** O primeiro nome do cliente, ou null (um nome de teste ou vazio não se diz). */
function primeiroNome(nome: string | null | undefined): string | null {
  const p = String(nome ?? "").trim().split(/\s+/)[0] ?? "";
  if (!p || /[!?.]/.test(p) || p.length > 30) return null;
  return p.charAt(0).toUpperCase() + p.slice(1);
}

/** O LEMBRETE AO CLIENTE, em português (o envio traduz). */
export function textoDoLembreteAoCliente(t: Pick<TrabalhoParaOCliente, "pedidoId" | "servico" | "parceiro" | "clienteNome">, inicio: Date, agora: Date): string | null {
  const janela = janelaDeChegada(inicio);
  if (!janela) return null;
  const dia = diaEmLisboa(inicio);
  const hoje = diaEmLisboa(agora);
  const quando = dia === hoje ? "hoje" : dia === somarDiasAoDia(hoje, 1) ? "amanhã" : null;
  if (!quando) return null;
  const nome = primeiroNome(t.clienteNome);
  const parceiro = String(t.parceiro ?? "").replace(/\s+/g, " ").trim();
  const quem = parceiro ? `O parceiro ${parceiro}` : "O parceiro";
  return `Olá${nome ? `, ${nome}` : ""}! Lembrete: ${quando} tem ${oServicoDoLembrete(t.servico)} do pedido #${t.pedidoId}. ${quem} deve chegar ${entreAsHoras(janela)}.`;
}

/* ── A passagem, com o mundo de fora fingível ───────────────────────────── */

export type DependenciasDoLembreteAoCliente = {
  agora: Date;
  trabalhos: () => Promise<TrabalhoParaOCliente[]>;
  /** Reserva o lembrete deste trabalho e deste dia (uma vez só). false = já estava. */
  reservar: (t: TrabalhoParaOCliente, dia: string) => Promise<boolean>;
  /** Porque não se pode escrever a este cliente agora (não contactar, bloqueado…), ou null. */
  porqueNao: (t: TrabalhoParaOCliente) => Promise<string | null>;
  /** Manda pelo WhatsApp da Vitória (na língua do cliente, ou nada). Saiu? */
  enviar: (t: TrabalhoParaOCliente, texto: string) => Promise<boolean>;
  /** Fecha a reserva: saiu, ou porque não saiu. */
  fechar: (t: TrabalhoParaOCliente, dia: string, porqueNaoSaiu: string | null) => Promise<void>;
  historico: (pedidoId: number, linha: string) => Promise<void>;
};

/** UMA PASSAGEM: os lembretes do dia aos clientes. Devolve as linhas do que fez. */
export async function correrOsLembretesAoCliente(d: DependenciasDoLembreteAoCliente): Promise<{ linhas: string[] }> {
  const linhas: string[] = [];
  let enviados = 0;
  for (const t of await d.trabalhos()) {
    if (enviados >= LEMBRETES_AO_CLIENTE_POR_PASSAGEM) break;
    const dl = diaParaLembrarAoCliente(t, d.agora);
    if (!dl) continue;
    const texto = textoDoLembreteAoCliente(t, dl.inicio, d.agora);
    if (!texto) continue;
    if (!(await d.reservar(t, dl.dia))) continue;
    const porque = await d.porqueNao(t).catch(() => "não consegui ler o número");
    if (porque) {
      await d.fechar(t, dl.dia, porque).catch(() => {});
      await d.historico(t.pedidoId, `O lembrete do dia ao cliente não saiu: ${porque} (d159).`).catch(() => {});
      linhas.push(`lembrete ao cliente #${t.pedidoId} não saiu (${porque})`);
      continue;
    }
    enviados++;
    const saiu = await d.enviar(t, texto).catch(() => false);
    await d.fechar(t, dl.dia, saiu ? null : "o WhatsApp não saiu").catch(() => {});
    await d
      .historico(
        t.pedidoId,
        saiu
          ? "A Vitória lembrou o cliente pelo WhatsApp do dia do trabalho, com a janela de chegada do parceiro (d159)."
          : "O lembrete do dia ao cliente NÃO saiu pelo WhatsApp (bloqueado, desligado ou sem tradução) (d159).",
      )
      .catch(() => {});
    linhas.push(`lembrete ao cliente #${t.pedidoId} (${saiu ? "whatsapp" : "não saiu"})`);
  }
  return { linhas };
}
