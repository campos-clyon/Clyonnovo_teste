/**
 * AS PROPOSTAS CHEGARAM AO CLIENTE? — d225 (CEO e dono, 05-12-2026). PURO.
 *
 * O caso (o #731): a mensagem das propostas e três linhas «Chegou mais uma
 * proposta…» ficaram na fila da ponte — o número não tinha o LID no WhatsApp
 * Web («No LID for user», ver `ponte-whatsapp/numero-sem-lid.js`) — e ao fim
 * de 2 h passaram às «Atrasadas na fila». Para o site, tinham saído: o pedido
 * ficou «A aguardar cliente», as propostas «ditas», e a validade mandou os
 * lembretes («continua à espera», «último lembrete») sobre propostas que o
 * cliente nunca viu.
 *
 * A pergunta faz-se à fila (`whatsappFila`): a mensagem das propostas de um
 * pedido é a que fala dele (`#731`) e traz os números em tecla (1️⃣, 2️⃣…) —
 * os cartões, a linha curta, a lista dos parceiros —, em qualquer língua.
 *
 *   · uma delas SAIU (enviada, não descartada) → chegaram;
 *   · nenhuma saiu e há uma à espera há 15 min ou mais → presas na fila;
 *   · nenhuma saiu e foram riscadas (sem WhatsApp, descartadas) → não saíram;
 *   · nenhuma na fila (orçamento mandado à mão, do telemóvel) → não se sabe, e
 *     não se diz nada (o lado de sempre).
 */

/** Uma linha da fila da ponte, como a regra a precisa. */
export type LinhaDaFilaDasPropostas = {
  id: number;
  texto: string;
  /** `enviadoEm` preenchido — saiu, ou foi riscada (descartada também a preenche). */
  saiu: boolean;
  descartada: boolean;
  porqueDescartada: string | null;
  atrasada: boolean;
  /** Há quantos minutos entrou na fila. */
  haMinutos: number;
  /** d229: seguiu por email (sem WhatsApp) — chegou ao cliente por lá. */
  porEmail?: boolean;
};

/** O que a ponte escreve quando o WhatsApp diz que o número não existe (d225). */
export const PORQUE_SEM_WHATSAPP = "o número não está no WhatsApp (d225)";
/** As mensagens das propostas que ficaram presas e entraram numa só, atualizada (d225). */
export const PORQUE_JUNTADA = "juntada na lista atualizada das propostas (d225)";
/** A linha da Mesa. */
export const PROPOSTAS_POR_CHEGAR = "O cliente ainda não recebeu as propostas";
/** Uma mensagem na fila há menos disto ainda está a sair (a ponte leva 20–45 s entre cada). */
export const MINUTOS_A_SAIR = 15;

const TECLA = /\d️?⃣|\u{1F51F}/u;

/** É uma mensagem das propostas deste pedido? (o `#N` dele e os números em tecla). */
export function eMensagemDasPropostas(texto: string | null | undefined, pedidoId: number): boolean {
  const t = String(texto ?? "");
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) return false;
  if (!new RegExp(`#${pedidoId}(?!\\d)`).test(t)) return false;
  return TECLA.test(t);
}

export type EntregaDasPropostas = {
  estado: "presa" | "nao_saiu";
  /** O porquê, numa frase curta (sem dados do cliente). */
  porque: string;
  /** Há quantos minutos entrou na fila a mais antiga que não chegou. */
  desdeMinutos: number;
};

const horas = (min: number) => (min >= 120 ? `${Math.round(min / 60)} h` : `${Math.max(1, Math.round(min))} min`);

/**
 * O CLIENTE RECEBEU AS PROPOSTAS DESTE PEDIDO? `null` = chegaram, estão a sair
 * agora, ou não se sabe; senão, porque não chegaram.
 */
export function entregaDasPropostas(
  linhas: readonly LinhaDaFilaDasPropostas[],
  pedidoId: number,
): EntregaDasPropostas | null {
  const dele = linhas.filter((l) => eMensagemDasPropostas(l.texto, pedidoId));
  if (dele.length === 0) return null;
  if (dele.some((l) => l.saiu && !l.descartada)) return null;
  // d229: seguiram por email — chegaram ao cliente pelo segundo caminho.
  if (dele.some((l) => l.porEmail)) return null;
  const pendentes = dele.filter((l) => !l.saiu);
  if (pendentes.some((l) => l.haMinutos < MINUTOS_A_SAIR)) return null;
  const desde = Math.max(...dele.map((l) => l.haMinutos));
  if (pendentes.length > 0) {
    const atrasada = pendentes.some((l) => l.atrasada);
    return {
      estado: "presa",
      porque: atrasada
        ? `presas na fila há ${horas(desde)} (já não saem sozinhas — ver «Atrasadas na fila» no WhatsApp)`
        : `na fila há ${horas(desde)}, sem sair`,
      desdeMinutos: desde,
    };
  }
  const semWhatsApp = dele.some((l) => (l.porqueDescartada ?? "").includes("não está no WhatsApp"));
  return {
    estado: "nao_saiu",
    porque: semWhatsApp
      ? "o número não está no WhatsApp — falar por telefone ou email"
      : `não saíram (riscadas da fila${dele[0]?.porqueDescartada ? `: ${dele[0].porqueDescartada}` : ""})`,
    desdeMinutos: desde,
  };
}

/** A linha da Mesa, ou null. */
export function linhaDasPropostasPorChegar(e: EntregaDasPropostas | null): string | null {
  return e ? `${PROPOSTAS_POR_CHEGAR} — ${e.porque}.` : null;
}

/**
 * AS QUE SE JUNTAM — d225. Antes de pôr na fila uma mensagem das propostas
 * nova, as deste pedido que ainda não saíram (à espera ou atrasadas) saem da
 * fila e a nova leva a lista inteira: uma só mensagem, atualizada. Se nenhuma
 * das de antes chegou, a nova é a 1.ª mensagem (não «chegou mais uma»).
 */
export function oQueJuntar(
  linhas: readonly LinhaDaFilaDasPropostas[],
  pedidoId: number,
): { pendentes: number[]; algumaChegou: boolean } {
  const dele = linhas.filter((l) => eMensagemDasPropostas(l.texto, pedidoId));
  return {
    pendentes: dele.filter((l) => !l.saiu).map((l) => l.id),
    algumaChegou: dele.some((l) => (l.saiu && !l.descartada) || l.porEmail === true),
  };
}
