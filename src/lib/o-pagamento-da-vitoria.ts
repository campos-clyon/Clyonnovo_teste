/**
 * O PAGAMENTO, DITO PELA VITÓRIA — d10, desde 15-11-2026 (`novo-modelo.ts`).
 *
 * A partir de 15-11 o cliente paga o trabalho diretamente ao parceiro que
 * contratou (transferência, MB WAY ou dinheiro no local — escolhe ele), recebe
 * duas faturas (a do trabalho, do parceiro, e a da taxa da plataforma) — desde
 * 15-12-2026 (d163), nos contratados a partir daí, uma só, do parceiro, pelo total — e não
 * paga nada adiantado. As frases gerais vêm de `pagar-ao-parceiro.ts` (as do
 * simulador e do pedido); aqui ficam só as que a Vitória junta no WhatsApp.
 *
 * O IBAN E O MB WAY DO PARCEIRO NUNCA SAEM DA BOCA DELA (dono, 12-11-2026): só
 * aparecem no pedido do cliente que o contratou. A Vitória diz onde estão, e
 * mais nada — nem os escreve, nem os pede.
 *
 * Antes da data nada disto se diz: quem chama pergunta `novoModeloEmVigor` (os
 * textos gerais) ou o servidor (`segueONovoModelo`, os de um trabalho).
 *
 * Puro.
 */
import { A_FATURA_UNICA, AS_DUAS_FATURAS } from "./pagar-ao-parceiro";
import { FATURA_UNICA_DESDE_POR_EXTENSO } from "./novo-modelo";
import { CONTRATADOS_ATE_POR_EXTENSO, faturaUnicaEmVigor } from "./taxas-plataforma";
import { DADOS_DE_PAGAMENTO_A_CONFIRMAR } from "./dados-de-pagamento-por-confirmar";
import { COMO_SE_PAGA_NA_FATURA_UNICA, COMO_SE_PAGA_NO_NOVO_MODELO } from "./pagamento-na-plataforma";

/** Não há nada a pagar antes, nem dinheiro à guarda de ninguém. */
export const SEM_PAGAMENTO_ADIANTADO =
  "Não há nenhum pagamento adiantado nem valor retido: o trabalho paga-se diretamente ao parceiro que contratar.";

/** Onde estão o IBAN e o MB WAY do parceiro — sem os dizer. */
export const OS_DADOS_DO_PARCEIRO_ESTAO_NO_PEDIDO =
  "O IBAN e o MB WAY do parceiro aparecem no seu pedido, depois de o contratar — é por lá que os vê. Se a CLYON ainda estiver a confirmar os dados dele, o pedido diz isso e pode pagar em dinheiro no local. Por segurança, não os mando por aqui.";

/** A quem já contratou: como paga, onde vê os dados dele, e as duas faturas. */
export const PAGA_AO_CONTRATADO =
  "Paga-lhe diretamente — por transferência, MB WAY ou dinheiro no local, como preferir; o IBAN e o MB WAY dele estão no seu pedido. " +
  AS_DUAS_FATURAS;

/**
 * d5 (21-11-2026): com os dados de pagamento do parceiro por confirmar (d5 de
 * 19-11) o pedido não mostra IBAN nem MB WAY — a Vitória não manda o cliente
 * procurá-los. Diz a frase única e lembra o dinheiro no local.
 */
export const PAGA_AO_CONTRATADO_POR_CONFIRMAR =
  `Paga-lhe diretamente. ${DADOS_DE_PAGAMENTO_A_CONFIRMAR} Pode sempre pagar em dinheiro no local. ` + AS_DUAS_FATURAS;

/**
 * d163 (CEO e dono, 30-11-2026): nos trabalhos contratados a partir de 15-12-2026,
 * uma só fatura — a do parceiro, pelo total. As frases de cima ficam para os de antes.
 */
export const PAGA_AO_CONTRATADO_FATURA_UNICA =
  "Paga-lhe diretamente — por transferência, MB WAY ou dinheiro no local, como preferir; o IBAN e o MB WAY dele estão no seu pedido. " +
  A_FATURA_UNICA;

export const PAGA_AO_CONTRATADO_POR_CONFIRMAR_FATURA_UNICA =
  `Paga-lhe diretamente. ${DADOS_DE_PAGAMENTO_A_CONFIRMAR} Pode sempre pagar em dinheiro no local. ` + A_FATURA_UNICA;

/**
 * A frase de «como paga a quem contratou», pelo estado dos dados dele e pelas
 * faturas DESTE trabalho (`unica`: `taxasDaNegociacao(linha).faturaUnica`, d163).
 */
export function pagaAoContratado(dadosPorConfirmar: boolean, unica = false): string {
  if (unica) return dadosPorConfirmar ? PAGA_AO_CONTRATADO_POR_CONFIRMAR_FATURA_UNICA : PAGA_AO_CONTRATADO_FATURA_UNICA;
  return dadosPorConfirmar ? PAGA_AO_CONTRATADO_POR_CONFIRMAR : PAGA_AO_CONTRATADO;
}

/** «Como se paga?» no modelo novo: ao parceiro, só para os dados do pedido, as duas faturas, nada adiantado. */
/*
 * d16 (I&D, 13-11-2026): o mesmo texto do site («como se paga» de 15-11, com «pague só
 * para esses dados»), e o «nada adiantado» da Vitória a seguir.
 */
export const COMO_SE_PAGA_NO_WHATSAPP = `${COMO_SE_PAGA_NO_NOVO_MODELO} ${SEM_PAGAMENTO_ADIANTADO}`;

/** d163: o mesmo, com a fatura única (o que se contrata a partir de 15-12). */
export const COMO_SE_PAGA_NO_WHATSAPP_NA_FATURA_UNICA = `${COMO_SE_PAGA_NA_FATURA_UNICA} ${SEM_PAGAMENTO_ADIANTADO}`;

/** «Como se paga?» no WhatsApp, pela data de hoje (`agora` passado por quem chama). */
export function comoSePagaNoWhatsApp(agora: Date): string {
  return faturaUnicaEmVigor(agora) ? COMO_SE_PAGA_NO_WHATSAPP_NA_FATURA_UNICA : COMO_SE_PAGA_NO_WHATSAPP;
}

/**
 * O QUE O MODELO TEM DE SABER — as regras do aviso ao modelo, no modelo novo.
 * Sem as palavras antigas: o modelo repete o que lê.
 */
export const REGRAS_DO_PAGAMENTO_PARA_O_MODELO = [
  "O cliente paga o trabalho só ao parceiro que contratou, por transferência, MB WAY ou dinheiro no local. Nunca digas que paga alguma coisa adiantada, nem que é a plataforma que guarda ou recebe esse dinheiro.",
  "Há duas faturas por trabalho: a do trabalho, emitida pelo parceiro, e a da taxa da plataforma.",
  "O IBAN e o número de MB WAY de um parceiro só aparecem no pedido do cliente que o contratou. Nunca os escrevas nem os peças nesta conversa; se o cliente os pedir, diz-lhe que estão no pedido dele — e, se a CLYON ainda estiver a confirmar os dados do parceiro, que o pedido o diz e que pode pagar em dinheiro no local.",
  // d3 (23-11-2026): o pagamento fica registado, e só o parceiro o confirma.
  "O pagamento fica registado no pedido: o cliente carrega em «Já paguei» e o parceiro responde «Sim, recebi». A CLYON só regista; não recebe nem guarda o dinheiro. Só o parceiro confirma que recebeu: nunca digas que um pagamento está confirmado antes disso.",
] as const;

/**
 * A REGRA DAS FATURAS A PARTIR DE 16-12-2026 — d163 (CEO e dono, 30-11-2026).
 * Diz as duas: os trabalhos contratados até 15-12 continuam com duas faturas, até ao fim.
 */
export const REGRA_DA_FATURA_UNICA_PARA_O_MODELO =
  `Nos trabalhos contratados a partir de ${FATURA_UNICA_DESDE_POR_EXTENSO} há uma só fatura: a do parceiro ao cliente, pelo valor total da proposta, com IVA ou isenta conforme o regime dele. O preço da proposta já inclui a remuneração da plataforma, que é paga pelo parceiro: o cliente não recebe fatura da taxa. Nos contratados até ${CONTRATADOS_ATE_POR_EXTENSO} há duas faturas: a do trabalho, emitida pelo parceiro, e a da taxa da plataforma.`;

/**
 * As regras do pagamento com a regra das faturas datada (as duas datas, d163). O aviso
 * fixo ao agente não leva datas (a cache): lá vai a de sempre, e a mensagem do turno
 * junta a regra do dia (`mensagemDoTurno`).
 */
export const REGRAS_DO_PAGAMENTO_COM_A_FATURA_UNICA: readonly string[] = REGRAS_DO_PAGAMENTO_PARA_O_MODELO.map((r) =>
  r.startsWith("Há duas faturas por trabalho") ? REGRA_DA_FATURA_UNICA_PARA_O_MODELO : r,
);

/** As regras do pagamento que o modelo lê HOJE (d163: as faturas mudam a 15-12). */
export function regrasDoPagamentoParaOModelo(agora: Date): readonly string[] {
  return faturaUnicaEmVigor(agora) ? REGRAS_DO_PAGAMENTO_COM_A_FATURA_UNICA : REGRAS_DO_PAGAMENTO_PARA_O_MODELO;
}
