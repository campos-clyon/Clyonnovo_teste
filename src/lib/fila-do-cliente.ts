/**
 * AS MENSAGENS AO CLIENTE TÊM PRAZO NA FILA — 27-10-2026 (decisão d7).
 *
 * A ponte vem buscar a fila de poucos em poucos segundos. Se ela parar umas
 * horas (Railway em baixo, telemóvel desemparelhado), tudo o que ficou para
 * trás saía de rajada quando voltasse — respostas velhas, fora de contexto, à
 * noite, e todas do mesmo número (o padrão que faz a Meta banir um número).
 * Os avisos ao profissional já tinham 24 h de validade; as do cliente não
 * tinham nenhuma.
 *
 * A REGRA, pura (o «teste da conversa» corre-a sem base):
 *
 *   · mais de 2 h na fila → «atrasada»: não sai sozinha. Fica na Mesa das
 *     conversas, com selo, para a equipa decidir — enviar ou descartar;
 *   · fora da hora de falar (20h–9h de Lisboa) → espera, a não ser que o
 *     cliente esteja a falar AGORA (escreveu há menos de meia hora): a
 *     Vitória continua a responder a quem lhe escreve de noite, mas nada
 *     que ficou para trás sai sozinho a essa hora;
 *   · a equipa carregou em «Enviar» → sai (a decisão foi de uma pessoa).
 *
 * `db.ts` (`filaWhatsAppParaAPonte`) lê a idade e a última mensagem do
 * cliente no relógio da base, e pergunta aqui o que fazer a cada linha.
 */
import { HORA_A_QUE_ACORDA, HORA_A_QUE_ADORMECE, horaDeFalar } from "./assistente-interruptores";
import { diaEmLisboa, instanteEmLisboa, somarDiasAoDia } from "./hora-de-lisboa";

/** Duas horas na fila e já não sai sozinha. */
export const PRAZO_DA_FILA_S = 2 * 3600;

/**
 * DOIS DIAS E JÁ NÃO SE DECIDE — 10-11-2026 (dono: «pode corrigir»). Uma
 * atrasada que ninguém enviou em 48 h já não serve ao cliente (respostas de
 * 5 e 8 dias, uma com o preço antigo das peças, 32 €, ficaram na Mesa à
 * espera de um gesto). Passado este prazo sai sozinha da caixa, descartada
 * como o botão «Descartar»: não chega a sair, e o selo deixa de a contar.
 */
export const PRAZO_PARA_DESCARTAR_S = 48 * 3600;

/** O cliente escreveu há menos disto: a conversa está viva, e a Vitória responde. */
export const CONVERSA_VIVA_S = 30 * 60;

export type DestinoNaFila = "sai" | "espera" | "atrasada";

export type LinhaDaFila = {
  /** Há quantos segundos entrou na fila (ou foi solta pela equipa). */
  idadeS: number;
  /** A equipa carregou em «Enviar» numa atrasada. */
  soltaPelaEquipa?: boolean;
  /** Há quantos segundos o cliente escreveu pela última vez — `null` = nunca, ou não se sabe. */
  clienteEscreveuHaS: number | null;
};

/**
 * QUANTO TEMPO DA ESPERA FOI NA HORA DE FALAR — d225. Os segundos entre
 * `desde` e `ate` que caem dentro das 9h–20h de Lisboa, dia a dia (no máximo
 * 10 dias para trás). A noite não conta.
 */
export function segundosNaHoraDeFalar(desde: Date, ate: Date): number {
  if (!(ate.getTime() > desde.getTime())) return 0;
  const inicio = Math.max(desde.getTime(), ate.getTime() - 10 * 86400_000);
  let dia = diaEmLisboa(new Date(inicio));
  const ultimo = diaEmLisboa(ate);
  const hh = (h: number) => String(h).padStart(2, "0");
  let total = 0;
  for (let i = 0; i < 12; i++) {
    const abre = instanteEmLisboa(`${dia}T${hh(HORA_A_QUE_ACORDA)}:00`)?.getTime();
    const fecha = instanteEmLisboa(`${dia}T${hh(HORA_A_QUE_ADORMECE)}:00`)?.getTime();
    if (abre != null && fecha != null) {
      total += Math.max(0, Math.min(fecha, ate.getTime()) - Math.max(abre, inicio));
    }
    if (dia >= ultimo) break;
    dia = somarDiasAoDia(dia, 1);
  }
  return Math.round(total / 1000);
}

/**
 * O QUE FAZER A UMA LINHA DA FILA.
 *
 * d225 (05-12-2026): A NOITE NÃO CONTA PARA O PRAZO. Uma mensagem posta na
 * fila às 22h esperava pela manhã («espera») e às 9h já tinha 11 h — caía nas
 * atrasadas sem nunca ter tido a vez de sair. Agora o prazo das 2 h conta só
 * o tempo que ela passou na hora de falar (`segundosNaHoraDeFalar`): a das
 * 22h sai às 9h; a das 19h30 que não saiu até às 20h tem até às 10h30. Fora
 * da hora, o que não é para quem está a escrever agora espera.
 */
export function oQueFazerNaFila(linha: LinhaDaFila, agora: Date): DestinoNaFila {
  if (linha.soltaPelaEquipa) return linha.idadeS > PRAZO_DA_FILA_S ? "atrasada" : "sai";
  if (!horaDeFalar(agora)) {
    const viva = linha.clienteEscreveuHaS != null && linha.clienteEscreveuHaS <= CONVERSA_VIVA_S;
    return viva && linha.idadeS <= PRAZO_DA_FILA_S ? "sai" : "espera";
  }
  const naHora = segundosNaHoraDeFalar(new Date(agora.getTime() - Math.max(0, linha.idadeS) * 1000), agora);
  return naHora > PRAZO_DA_FILA_S ? "atrasada" : "sai";
}
