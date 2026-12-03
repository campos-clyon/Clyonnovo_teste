import { momentoDeSaida, naJanelaDasMensagensAutomaticas } from "./janela-das-mensagens-automaticas";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import type { Lingua } from "./lingua-do-cliente";
import { motivoLimpo } from "./fim-do-pedido";

/**
 * UM CANCELAMENTO AVISA SEMPRE OS DOIS LADOS — d203 (dono, 03-12-2026).
 *
 * *«Sempre que algum pedido seja cancelado, não importa onde seja cancelado,
 * deve ser enviada a mensagem de cancelamento tanto para o cliente quanto para
 * o profissional, e a notificação no aplicativo, caso tenha a conta, tanto para
 * o cliente quanto para o profissional. Sempre, sempre, sempre.»*
 *
 * Todos os caminhos que cancelam passam por `fimDoPedido` (d94); é lá que se
 * chama `avisarTodosDoCancelamento` (`avisos-do-cancelamento-na-base.ts`):
 *
 *   · cliente: WhatsApp + email (se o tiver) + notificação na app de cliente;
 *   · parceiro contratado: WhatsApp + email + notificação na CLYON Pro;
 *   · parceiros com proposta em aberto: a notificação do fim (d94, a de sempre).
 *
 * Este ficheiro é puro: as frases, a língua e a hora. Ao cliente, o WhatsApp e
 * o email saem na janela da d186 (9h–20h de Lisboa, sem domingo); fora dela
 * ficam na fila e saem às 9h seguintes. Quando foi o próprio cliente a
 * cancelar, a mensagem é a confirmação do que ele acabou de fazer — uma
 * resposta, que sai logo, como as confirmações de sempre (d93/d85).
 */

export type QuemCancelou = "cliente" | "clyon";
export type CanalDoAviso = "whatsapp" | "email" | "push";

/**
 * O PORQUÊ QUE O CLIENTE PODE LER — só a escolha da lista do fecho (d54), e só
 * as que lhe dizem alguma coisa. O texto livre da equipa é para o parceiro e
 * nunca vai ao cliente (d186: sem motivos internos). «Preço» e «Outro» não se
 * dizem.
 */
const PORQUE_AO_CLIENTE: Record<string, string> = {
  sem_parceiro: "Não encontrámos um parceiro disponível na zona ou na data.",
  repetido: "Era um pedido repetido.",
  sem_resposta: "Não conseguimos falar consigo.",
  ja_nao_precisa: "Indicou-nos que já não precisa.",
};

export function porqueAoCliente(chaveDoMotivo: string | null | undefined): string | null {
  return chaveDoMotivo ? (PORQUE_AO_CLIENTE[chaveDoMotivo] ?? null) : null;
}

export const NADA_A_PAGAR = "Não tem nada a pagar.";
export const SE_TIVER_DUVIDAS = "Se tiver alguma dúvida, fale connosco.";
export const ESTAMOS_AQUI = "Se precisar de nós outra vez, estamos aqui.";

/** O título — no telemóvel e no assunto do email. */
export function tituloDoCancelamento(pedidoId: number): string {
  return `Pedido #${pedidoId} cancelado`;
}

/**
 * A MENSAGEM AO CLIENTE, em português (o WhatsApp traduz-se no envio, como
 * todas as da Vitória; o email e a notificação por `naLinguaDoCliente`).
 *
 *   «O seu pedido #N foi cancelado.» / «Cancelámos o seu pedido #N, como pediu.»
 *   [o porquê, se for dos que se dizem]
 *   «Não tem nada a pagar.» — só quando nada foi pago
 */
export function mensagemAoCliente(c: {
  pedidoId: number;
  porQuem: QuemCancelou;
  /** A escolha da lista do fecho (d54). */
  chaveDoMotivo?: string | null;
  /** Nada pago (nem referência paga, nem pago ao parceiro, nem trabalho feito). Na dúvida, false. */
  nadaPago: boolean;
}): string {
  const linhas: string[] = [];
  if (c.porQuem === "cliente") {
    linhas.push(`Cancelámos o seu pedido #${c.pedidoId}, como pediu.`);
  } else {
    linhas.push(`O seu pedido #${c.pedidoId} foi cancelado.`);
    const porque = porqueAoCliente(c.chaveDoMotivo);
    if (porque) linhas.push(porque);
  }
  if (c.nadaPago) linhas.push(NADA_A_PAGAR);
  linhas.push(c.porQuem === "cliente" ? ESTAMOS_AQUI : SE_TIVER_DUVIDAS);
  return linhas.join("\n");
}

/** A notificação na app de cliente: o título e a primeira linha (e o «nada a pagar»). */
export function notificacaoAoCliente(mensagem: string, pedidoId: number): { title: string; body: string } {
  const linhas = mensagem.split("\n");
  const corpo = linhas.filter((l) => l !== SE_TIVER_DUVIDAS && l !== ESTAMOS_AQUI).join(" ");
  return { title: tituloDoCancelamento(pedidoId), body: corpo };
}

/**
 * NA LÍNGUA DO CLIENTE, pelas traduções fixas (d35) — o email e a notificação
 * não passam pelo tradutor do WhatsApp. Sem tradução fixa, em português (um
 * aviso de cancelamento não pode ficar por dar).
 */
export function naLinguaDoCliente(texto: string, lingua: Lingua | null | undefined): string {
  if (!lingua || lingua === "pt") return texto;
  return traducaoFixa(texto, lingua) ?? texto;
}

/**
 * A MENSAGEM AO PARCEIRO CONTRATADO — WhatsApp e email. Com o motivo que a
 * equipa escolheu ou escreveu (é o que «o parceiro vai ler»); sem valores,
 * taxas nem o dinheiro retido.
 */
export function mensagemAoParceiro(c: { pedidoId: number; motivo?: string | null }): string {
  const m = motivoLimpo(c.motivo);
  const linhas = [`O pedido #${c.pedidoId} foi cancelado.`];
  if (m) linhas.push(`Motivo: ${/[.!?…]$/.test(m) ? m : `${m}.`}`);
  linhas.push("Já não precisa de ir ao local: o trabalho saiu da sua agenda e está nos seus «Cancelados».");
  return linhas.join("\n");
}

/**
 * QUANDO SAI ao cliente o WhatsApp e o email. A confirmação de quem acabou de
 * cancelar sai logo (é uma resposta); o aviso de um cancelamento da CLYON, na
 * janela da d186 — fora dela, às 9h do dia útil seguinte.
 */
export function quandoSaiAoCliente(porQuem: QuemCancelou, agora: Date): Date {
  if (porQuem === "cliente") return agora;
  return momentoDeSaida(agora, agora);
}

/** Já pode sair? O parceiro e as notificações saem sempre logo; o cliente, como acima. */
export function saiAgora(destino: "cliente" | "parceiro", canal: CanalDoAviso, porQuem: QuemCancelou, agora: Date): boolean {
  if (destino === "parceiro" || canal === "push" || porQuem === "cliente") return true;
  return naJanelaDasMensagensAutomaticas(agora);
}

/** O destino na chave única (pedido + destinatário + canal): «cliente» ou «p<id do parceiro>». */
export function destinoDoAviso(providerId?: number | null): string {
  return providerId != null && Number(providerId) > 0 ? `p${Number(providerId)}` : "cliente";
}

/** Quantas vezes a rotina tenta um que falhou antes de desistir (e o deixar no registo). */
export const TENTATIVAS_DO_AVISO = 4;
