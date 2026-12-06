import { JANELA_DE_CONTACTO, eDomingoEmLisboa, naJanelaDeContacto, naJanelaDoClienteAutomatica } from "./janela-de-contacto";
import { diaEmLisboa, instanteEmLisboa, pecasEmLisboa, somarDiasAoDia } from "./hora-de-lisboa";

/**
 * A JANELA DAS MENSAGENS AUTOMÁTICAS DA D88 — 23-11-2026 (CEO e dono).
 *
 * O «Pedir o que falta» sozinho (passo 1) e as propostas que vão ao cliente
 * sozinhas (passo 3) saem na janela de contacto (`janela-de-contacto.ts`, das 9h às 20h de Lisboa). O que fica fora — um
 * pedido que entra às 22h, uma proposta que chega às 6h, uma mensagem que
 * não saiu ontem porque já tinha saído outra automática nesse dia — sai às 9h,
 * nunca antes: às 8h seria cedo para quem não está à espera de nada.
 *
 * PURO, e sempre na hora de Lisboa (o servidor corre em UTC).
 */

export const JANELA_DAS_MENSAGENS_AUTOMATICAS = { das: JANELA_DE_CONTACTO.abre, as: JANELA_DE_CONTACTO.fecha } as const;
/** A hora a que sai o que ficou para depois (fora de horas, ou de outro dia). */
export const HORA_DO_QUE_FICOU_PARA_DEPOIS = JANELA_DE_CONTACTO.abre;

const dois = (n: number) => String(n).padStart(2, "0");

/** Na janela do cliente (9h–20h de Lisboa, de segunda a sábado — d186: nunca ao domingo)? */
export function naJanelaDasMensagensAutomaticas(agora: Date): boolean {
  return naJanelaDoClienteAutomatica(agora);
}

/** d186: o que cairia num domingo sai na segunda às 9h. */
function semDomingo(d: Date): Date {
  if (Number.isNaN(d.getTime()) || !eDomingoEmLisboa(d)) return d;
  return aHoraDoDia(somarDiasAoDia(diaEmLisboa(d), 1), HORA_DO_QUE_FICOU_PARA_DEPOIS);
}

/** Um dia (YYYY-MM-DD) a uma hora de Lisboa, como instante. */
export function aHoraDoDia(dia: string, hora: number, minuto = 0): Date {
  return instanteEmLisboa(`${dia}T${dois(hora)}:${dois(minuto)}`) ?? new Date(Number.NaN);
}

/** O primeiro instante na janela a partir de `d`: ele mesmo, ou — se cair fora — as 9h a seguir. */
function primeiroNaJanela(d: Date): Date {
  const { hora } = pecasEmLisboa(d);
  const dia = diaEmLisboa(d);
  if (hora >= JANELA_DAS_MENSAGENS_AUTOMATICAS.as) return aHoraDoDia(somarDiasAoDia(dia, 1), HORA_DO_QUE_FICOU_PARA_DEPOIS);
  if (hora < JANELA_DAS_MENSAGENS_AUTOMATICAS.das) return aHoraDoDia(dia, HORA_DO_QUE_FICOU_PARA_DEPOIS);
  return d;
}

/**
 * QUANDO SAI uma mensagem que podia sair a partir de `devido`, vista `agora`.
 * Pura. Se `devido` cai fora da janela, às 9h a seguir; se `agora` já passou
 * disso e está fora da janela, às 9h a seguir a `agora`; e uma que ficou de
 * outro dia (fora de horas, ou travada pela uma-por-dia), nunca antes das 9h.
 */
export function momentoDeSaida(devido: Date, agora: Date): Date {
  return semDomingo(momentoDeSaidaNaSemana(devido, agora));
}

function momentoDeSaidaNaSemana(devido: Date, agora: Date): Date {
  const m = primeiroNaJanela(devido);
  if (agora.getTime() <= m.getTime()) return m;
  const { hora } = pecasEmLisboa(agora);
  const dia = diaEmLisboa(agora);
  if (hora >= JANELA_DAS_MENSAGENS_AUTOMATICAS.as) return aHoraDoDia(somarDiasAoDia(dia, 1), HORA_DO_QUE_FICOU_PARA_DEPOIS);
  if (hora < JANELA_DAS_MENSAGENS_AUTOMATICAS.das || (dia !== diaEmLisboa(m) && hora < HORA_DO_QUE_FICOU_PARA_DEPOIS)) {
    return aHoraDoDia(dia, HORA_DO_QUE_FICOU_PARA_DEPOIS);
  }
  return agora;
}

/** Já pode sair agora? Pura. */
export function podeSairAgora(devido: Date | null | undefined, agora: Date): boolean {
  if (!(devido instanceof Date) || Number.isNaN(devido.getTime())) return false;
  return agora.getTime() >= momentoDeSaida(devido, agora).getTime();
}

/** «23/11 às 9h», «24/11 às 14h35» — o instante em Lisboa, curto, para os cartões. */
export function diaEHoraCurtos(instante: Date): string {
  const p = pecasEmLisboa(instante);
  return `${dois(p.dia)}/${dois(p.mes)} às ${p.hora}h${p.minuto ? dois(p.minuto) : ""}`;
}

/**
 * d234 (06-12-2026, CEO e dono) — AS PROPOSTAS AO DOMINGO COM A CONVERSA VIVA.
 *
 * A d186 diz «nunca ao domingo» às mensagens automáticas. Mas quem nos
 * escreveu (uma mensagem DELE, recebida no WhatsApp — não nossa) há menos de
 * 24 h está à espera da resposta: as PROPOSTAS (e a edição/actualização delas,
 * d208/d225 — o mesmo envio) saem-lhe também ao domingo, sempre das 9h às 20h
 * de Lisboa. Só as propostas: tudo o resto continua sem domingo.
 */
export const HORAS_DA_CONVERSA_VIVA = 24;

/**
 * A conversa está viva em `agora` — o cliente escreveu-nos há menos de 24 h
 * (e não no futuro)? Pura. Sem mensagem dele, não.
 */
export function podeSairAoDomingoPorConversaViva(ultimaMensagemDoClienteEm: Date | null | undefined, agora: Date): boolean {
  if (!(ultimaMensagemDoClienteEm instanceof Date) || Number.isNaN(ultimaMensagemDoClienteEm.getTime())) return false;
  if (Number.isNaN(agora.getTime())) return false;
  const ha = agora.getTime() - ultimaMensagemDoClienteEm.getTime();
  return ha >= -60_000 && ha < HORAS_DA_CONVERSA_VIVA * 3600_000;
}

/**
 * QUANDO SAEM AS PROPOSTAS (d234) — como `momentoDeSaida`, mas o domingo só
 * empurra para segunda se, nesse momento, a conversa já não estiver viva.
 * `peloDomingo`: foi o domingo que o empurrou; `domingoComConversaViva`: sai
 * a um domingo porque o cliente escreveu nas últimas 24 h. Pura.
 */
export function momentoDeSaidaDasPropostas(
  devido: Date,
  agora: Date,
  ultimaMensagemDoClienteEm: Date | null | undefined,
): { quando: Date; peloDomingo: boolean; domingoComConversaViva: boolean } {
  const m = momentoDeSaidaNaSemana(devido, agora);
  if (Number.isNaN(m.getTime()) || !eDomingoEmLisboa(m)) return { quando: m, peloDomingo: false, domingoComConversaViva: false };
  if (podeSairAoDomingoPorConversaViva(ultimaMensagemDoClienteEm, m)) return { quando: m, peloDomingo: false, domingoComConversaViva: true };
  return { quando: semDomingo(m), peloDomingo: true, domingoComConversaViva: false };
}

/** d234: na janela das 9h–20h de Lisboa, QUALQUER dia — só para as rotinas das propostas (o domingo decide-se pedido a pedido). */
export function naJanelaDasPropostas(agora: Date): boolean {
  return naJanelaDeContacto(agora);
}
