/**
 * O LEMBRETE DA DATA E DO NÚMERO DA PORTA — d226c (CEO e dono, 05-12-2026:
 * «Sim, aplica»). PURO.
 *
 * Desde a d226b a data e o número da porta já não travam o envio aos
 * parceiros: o pedido sai aos 10 minutos e o parceiro lê «Data a combinar com
 * o cliente». Mas o ciclo do «Pedir o que falta» (d71/d88) pára logo que o
 * pedido segue — e como o 1.º lembrete só sai aos 30 minutos, os pedidos a que
 * só faltava a data ou a porta ficavam sem lembrete nenhum.
 *
 * Este é um ciclo à parte, só para a data e o número da porta, que corre
 * DEPOIS de o pedido seguir:
 *
 *   · entra só um pedido que já seguiu para os parceiros (tem negociações, e
 *     não é um Trabalho CLYON) e a que ainda falta a data e/ou a porta;
 *   · no máximo 2 lembretes: o 1.º 30 minutos depois de o pedido entrar, o 2.º
 *     no dia seguinte à mesma hora (ou às 10h); nunca dois no mesmo dia;
 *   · o «Pedir o que falta» que já saiu (o ciclo da d71, o «Recebemos» que o
 *     levou, ou a equipa à mão) conta como o 1.º — não se repete a pergunta;
 *     e o 2.º conta-se da última pergunta, seja de quem for;
 *   · pára logo que as duas cheguem; quando o pedido fecha (cancelado,
 *     arquivado, concluído, apagado); quando há parceiro contratado com data
 *     marcada; quando o cliente responde; e quando as propostas já lhe foram
 *     (aí a escolha é dele: um «1» ou «aceito a do…» não se lê como a data);
 *   · NUNCA arquiva nem cancela o pedido, e não oferece o «3» (cancelar): só
 *     pede a informação;
 *   · das 9h às 20h de Lisboa, nunca ao domingo (d186); o que fica fora sai na
 *     janela seguinte; e nunca no dia em que já saiu outra automática a esse
 *     cliente (a uma-por-dia comum, d85).
 *
 * A mensagem fala pela Vitória e leva as frases do modelo (d86, `envio-de-modelo.ts`):
 * a resposta do cliente é lida e gravada pela `gravarARespostaAoQueFalta`,
 * como a de qualquer «Pedir o que falta».
 *
 * A base, a rotina e o envio estão em `lembrete-da-data-e-da-porta-na-base.ts`.
 */

import { faltasQueSeguemComOPedido } from "./envio-automatico-aos-parceiros";
import { diaEmLisboa } from "./hora-de-lisboa";
import { podeSairAgora } from "./janela-das-mensagens-automaticas";
import {
  canalDoLembrete,
  eDeTeste,
  MINUTOS_ANTES_DO_PRIMEIRO,
  MINUTOS_DE_SOSSEGO,
  noDiaSeguinte,
  type CanalDoLembrete,
} from "./lembrete-do-que-falta";
import {
  cumprimentoPelaHora,
  listaPorExtenso,
  oPedidoEmPalavras,
  PODE_RESPONDER_COM_O_QUE_FALTA,
  rotuloDaFalta,
  VITORIA_NO_AUTOMATICO,
  type ChaveDaFalta,
  type PedidoDaMensagem,
} from "./mensagem-do-que-falta";
import { pedidoFechado } from "./pedido-arrumado";

/** No máximo, quantos lembretes (o «Pedir o que falta» que já saiu conta como o 1.º). */
export const LEMBRETES_DA_DATA_NO_MAXIMO = 2;
/** Só entra num ciclo novo um pedido criado há menos disto. */
export const DIAS_PARA_COMECAR = 3;
/** Um ciclo que ainda não acabou pára ao fim disto (contado da entrada do pedido). */
export const DIAS_DO_CICLO = 7;

export type NumeroDoLembreteDaData = 1 | 2;

/** O pedido, como as regras o vêem. */
export type PedidoDaDataEDaPorta = {
  id: number;
  status: string | null;
  criadoEm: Date | null;
  /** Já seguiu para os parceiros: tem negociações. */
  seguiu: boolean;
  /** Um Trabalho CLYON (valor fixo): combinado à mão, sem mensagens automáticas. */
  trabalhoClyon: boolean;
  /** Anonimizado pela purga (ou apagado). */
  anonimizado: boolean;
  /** O que falta (`oQueFaltaNoPedido`) — daqui só se pede a data e o número da porta. */
  faltas: readonly ChaveDaFalta[];
  /** Há parceiro contratado (negociação acordada) com data combinada. */
  contratadoComData: boolean;
  /** As propostas já foram ao cliente (d88). */
  propostasAoCliente: boolean;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  /** d219: o número é o da conversa do WhatsApp. */
  daConversa?: boolean;
  /** A última mensagem do cliente no WhatsApp. */
  clienteEscreveuEm: Date | null;
  /** A conversa está com uma pessoa da equipa (d73). */
  comUmaPessoa?: boolean;
  /** O número está bloqueado no WhatsApp da plataforma. */
  bloqueado?: boolean;
  /** O cliente fala outra língua e a mensagem não tem tradução fixa. */
  linguaSemTraducao?: string | null;
  /** O último «Pedir o que falta» que saiu (o ciclo da d71, o «Recebemos» que o levou, ou a equipa à mão). */
  ultimoPedirOQueFaltaEm: Date | null;
};

/** O ciclo de um pedido. */
export type CicloDaDataEDaPorta = {
  lembrete1Em?: Date | null;
  lembrete2Em?: Date | null;
  /** O 1.º foi o «Pedir o que falta» que já tinha saído (não saiu nada deste ciclo). */
  lembrete1PeloQueFalta?: boolean;
  paradoEm?: Date | null;
  paradoPorque?: string | null;
};

/** O que este ciclo pede: só a data e o número da porta (`FALTAS_QUE_NAO_TRAVAM_O_ENVIO`, d226b). */
export function oQueSePede(faltas: readonly unknown[] | null | undefined): ChaveDaFalta[] {
  return faltasQueSeguemComOPedido(faltas);
}

const valida = (d: Date | null | undefined): d is Date => d instanceof Date && !Number.isNaN(d.getTime());
const dias = (n: number) => n * 86_400_000;

/**
 * PORQUE NÃO COMEÇA UM CICLO NOVO — ou null (começa). Pura. A ordem: fechado;
 * ainda não seguiu; Trabalho CLYON; não falta a data nem a porta; contratado
 * com data; as propostas já foram; pedido antigo; de teste; sem contacto.
 */
export function porqueNaoComeca(p: PedidoDaDataEDaPorta, agora: Date, emailsDeTeste: ReadonlySet<string> = new Set()): string | null {
  if (p.anonimizado || pedidoFechado(p.status)) return "fechado";
  if (!p.seguiu) return "ainda não seguiu para os parceiros";
  if (p.trabalhoClyon) return "Trabalho CLYON";
  if (oQueSePede(p.faltas).length === 0) return "não falta a data nem o número da porta";
  if (p.contratadoComData) return "já há parceiro contratado com data marcada";
  if (p.propostasAoCliente) return "as propostas já foram ao cliente";
  if (!valida(p.criadoEm) || agora.getTime() - p.criadoEm.getTime() > dias(DIAS_PARA_COMECAR)) return "pedido antigo";
  if (eDeTeste(p.contactName, p.contactEmail, emailsDeTeste)) return "conta de teste";
  if (!canalDoLembreteDaData(p)) return "sem telemóvel nem email";
  return null;
}

/** Por onde vai — o mesmo do «Pedir o que falta»: o WhatsApp, senão o email, senão nada. */
export function canalDoLembreteDaData(p: Pick<PedidoDaDataEDaPorta, "contactPhone" | "contactEmail" | "daConversa">): CanalDoLembrete | null {
  return canalDoLembrete(p);
}

/**
 * PORQUE PÁRA UM CICLO A CORRER — ou null. Pura. As duas chegaram; o pedido
 * fechou; parceiro contratado com data; as propostas já foram ao cliente; o
 * cliente respondeu depois do 1.º; passou o prazo do ciclo.
 */
export function porqueParaOCicloDaData(c: CicloDaDataEDaPorta, p: PedidoDaDataEDaPorta, agora: Date): string | null {
  if (valida(c.paradoEm)) return null;
  if (p.anonimizado || pedidoFechado(p.status)) return "o pedido foi fechado";
  if (oQueSePede(p.faltas).length === 0) return "a data e o número da porta já chegaram";
  if (p.contratadoComData) return "já há parceiro contratado com data marcada";
  if (p.propostasAoCliente) return "as propostas já foram ao cliente: o dia e a porta combinam-se com o parceiro";
  if (valida(c.lembrete1Em) && valida(p.clienteEscreveuEm) && p.clienteEscreveuEm.getTime() > c.lembrete1Em.getTime()) return "o cliente respondeu";
  if (valida(p.criadoEm) && agora.getTime() - p.criadoEm.getTime() > dias(DIAS_DO_CICLO)) return "passou o prazo do ciclo";
  return null;
}

/**
 * O «PEDIR O QUE FALTA» QUE JÁ SAIU E CONTA COMO O 1.º — o instante, ou null.
 * Pura. Só conta o que saiu depois de o pedido entrar.
 */
export function primeiroPeloQueFalta(p: Pick<PedidoDaDataEDaPorta, "ultimoPedirOQueFaltaEm" | "criadoEm">): Date | null {
  const u = p.ultimoPedirOQueFaltaEm;
  if (!valida(u)) return null;
  if (valida(p.criadoEm) && u.getTime() < p.criadoEm.getTime() - 60_000) return null;
  return u;
}

/** Quantos lembretes já contam (0 a 2). */
export function lembretesDaDataEnviados(c: CicloDaDataEDaPorta | null | undefined): number {
  if (!c) return 0;
  return [c.lembrete1Em, c.lembrete2Em].filter(valida).length;
}

/** A última pergunta: o 1.º deste ciclo, ou um «Pedir o que falta» que saiu depois dele. */
function ultimaPergunta(c: CicloDaDataEDaPorta, p: Pick<PedidoDaDataEDaPorta, "ultimoPedirOQueFaltaEm">): Date | null {
  const datas = [c.lembrete2Em, c.lembrete1Em, p.ultimoPedirOQueFaltaEm].filter(valida);
  if (datas.length === 0) return null;
  return datas.reduce((a, b) => (b.getTime() > a.getTime() ? b : a));
}

/**
 * A PARTIR DE QUANDO SAI O LEMBRETE SEGUINTE — ou null (já saíram os dois, ou
 * parou). Pura. O 1.º 30 minutos depois de o pedido entrar; o 2.º no dia
 * seguinte à última pergunta (`noDiaSeguinte`: à mesma hora, ou às 10h).
 */
export function devidoDoLembreteDaData(c: CicloDaDataEDaPorta, p: Pick<PedidoDaDataEDaPorta, "criadoEm" | "ultimoPedirOQueFaltaEm">): Date | null {
  if (valida(c.paradoEm)) return null;
  if (!valida(c.lembrete1Em)) return valida(p.criadoEm) ? new Date(p.criadoEm.getTime() + MINUTOS_ANTES_DO_PRIMEIRO * 60_000) : null;
  if (valida(c.lembrete2Em)) return null;
  const ultima = ultimaPergunta(c, p);
  return ultima ? noDiaSeguinte(ultima) : null;
}

/**
 * O LEMBRETE QUE TOCA AGORA — 1, 2 ou null. Pura. Já passou a hora dele e
 * estamos na janela (9h–20h de Lisboa, sem domingo); nunca no dia da última
 * pergunta; e nunca com o cliente a escrever há menos de 30 min.
 */
export function proximoLembreteDaData(c: CicloDaDataEDaPorta, p: PedidoDaDataEDaPorta, agora: Date): NumeroDoLembreteDaData | null {
  const devido = devidoDoLembreteDaData(c, p);
  if (!devido || !podeSairAgora(devido, agora)) return null;
  const n: NumeroDoLembreteDaData = valida(c.lembrete1Em) ? 2 : 1;
  const ultima = ultimaPergunta(c, p);
  if (ultima && diaEmLisboa(ultima) === diaEmLisboa(agora)) return null;
  if (valida(p.clienteEscreveuEm) && agora.getTime() - p.clienteEscreveuEm.getTime() < MINUTOS_DE_SOSSEGO * 60_000) return null;
  return n;
}

/* ── Os textos ───────────────────────────────────────────────────────────── */

const ARTIGO: Partial<Record<ChaveDaFalta, string>> = { numeroDaPorta: "o", data: "a" };

/** «o número da porta e a data pretendida» — pelos rótulos do «Pedir o que falta» (`rotuloDaFalta`). */
export function oQueFaltaPorExtenso(faltas: readonly unknown[] | null | undefined, servico?: string | null): string {
  return listaPorExtenso(oQueSePede(faltas).map((c) => `${ARTIGO[c] ?? ""} ${rotuloDaFalta(c, servico)}`.trim()));
}

/**
 * A MENSAGEM — curta, pela Vitória, ao cliente «os parceiros». Diz que o
 * pedido já está com eles e pede só o que falta; sem «com isso segue» (já
 * seguiu), sem opções de cancelar. Leva as frases do modelo (d86): a
 * apresentação da Vitória, «pedido #N» e «Pode responder a esta mensagem com o
 * que falta.» — é por elas que a resposta se lê e grava no pedido. Sem nada a
 * pedir, "".
 */
export function textoDoLembreteDaData(n: NumeroDoLembreteDaData, p: PedidoDaMensagem, faltas: readonly unknown[] | null | undefined, quando: Date): string {
  const falta = oQueFaltaPorExtenso(faltas, p.serviceType);
  if (!falta) return "";
  const emPalavras = oPedidoEmPalavras(p);
  const doPedido = `#${p.id}${emPalavras ? ` (${emPalavras})` : ""}`;
  const meio =
    n === 1
      ? `O seu pedido ${doPedido} já está com os parceiros da sua zona. Para combinarem o serviço consigo, falta só ${falta}.`
      : `O seu pedido ${doPedido} continua com os parceiros da sua zona. Para combinarem o serviço consigo, ainda falta ${falta}.`;
  return [`${cumprimentoPelaHora(quando)}! ${VITORIA_NO_AUTOMATICO}`, meio, PODE_RESPONDER_COM_O_QUE_FALTA].join("\n\n");
}

/** Por email ninguém lê «responder a esta mensagem»: sai a frase, e o rodapé do email diz como responder (d229). */
export function paraEmailDoLembreteDaData(texto: string): string {
  return texto.replace(`\n\n${PODE_RESPONDER_COM_O_QUE_FALTA}`, "").trim();
}

/** O assunto do email (sem travessões). */
export function assuntoDoLembreteDaData(pedidoId: number, faltas: readonly unknown[] | null | undefined, servico?: string | null): string {
  return `Pedido #${pedidoId}: falta ${oQueFaltaPorExtenso(faltas, servico)}`;
}

/** O que fica no histórico do pedido. */
export function historicoDoLembreteDaData(n: NumeroDoLembreteDaData, canal: CanalDoLembrete, faltas: readonly unknown[] | null | undefined, servico?: string | null): string {
  return `Pedido ao cliente ${canal === "whatsapp" ? "pelo WhatsApp" : "por email"} ${oQueFaltaPorExtenso(faltas, servico)} — o pedido já seguiu para os parceiros; automático, pela Vitória (${n}/${LEMBRETES_DA_DATA_NO_MAXIMO}, d226c).`;
}

/* ── A Mesa ──────────────────────────────────────────────────────────────── */

/**
 * O PEDAÇO DA LINHA DA MESA — «1/2 lembretes da data e da porta enviados», com
 * «(parado: …)» se parou. Sem ciclo, null. Pura.
 */
export function linhaDoLembreteDaDataNaMesa(c: CicloDaDataEDaPorta | null | undefined): string | null {
  if (!c) return null;
  const n = lembretesDaDataEnviados(c);
  const base = `${n}/${LEMBRETES_DA_DATA_NO_MAXIMO} ${n === 1 ? "lembrete enviado" : "lembretes enviados"}`;
  return valida(c.paradoEm) && c.paradoPorque ? `${base} (parado: ${c.paradoPorque})` : base;
}
