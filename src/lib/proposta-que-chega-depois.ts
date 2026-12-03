/**
 * A PROPOSTA QUE CHEGA DEPOIS DA MENSAGEM DAS PROPOSTAS — d208 (CEO e dono,
 * 03-12-2026). PURO.
 *
 * O caso (o #728): a mensagem com 3 propostas saiu ao cliente e, uns 3 minutos
 * depois, chegou a 4.ª. Até aqui saía a lista INTEIRA outra vez (d152), com os
 * números de agora — e a ordem podia mudar debaixo do cliente.
 *
 *   1. Até 15 min depois da mensagem das propostas (o limite do WhatsApp para
 *      editar), a ponte EDITA essa mensagem: os cartões que lá estão ficam, e a
 *      nova entra no fim, com o número seguinte (`acrescentarAosCartoes`).
 *   2. Depois disso (ou se a edição falhar), sai só uma linha curta
 *      (`linhaDaPropostaQueChegouDepois`) — nunca a lista toda outra vez. Os
 *      números continuam os que o cliente já viu (1 a 3) e a nova é o 4.
 *
 * A numeração que vale é a da lista gravada (`listas-das-propostas-enviadas-na-base.ts`):
 * a edição grava a lista inteira de novo; a linha curta grava-se junta à lista
 * de antes (`juntarALinhaCurtaALista`).
 */

import { AVISO_DA_GUIA_NO_ENTULHO, TALAO_DO_CENTRO_DE_RESIDUOS } from "./guia-no-entulho";
import {
  eurosNoCartao,
  lerOsCartoes,
  nomeNoCartao,
  numeroDaTecla,
  numeroEmTecla,
  RESPONDA_1_PARA_ACEITAR,
  RESPONDA_COM_O_NUMERO_NO_CARTAO,
} from "./propostas-em-cartoes";

/** O WhatsApp deixa editar uma mensagem durante 15 min. */
export const MINUTOS_DO_WHATSAPP_PARA_EDITAR = 15;
/**
 * A edição pede-se até aqui (minutos depois da mensagem): a ponte vai buscá-la
 * à fila de 5 em 5 s, e o minuto de folga cobre a volta.
 */
export const MINUTOS_PARA_PEDIR_A_EDICAO = MINUTOS_DO_WHATSAPP_PARA_EDITAR - 1;
/** Dentro da janela da edição, a espera depois de um parceiro mudar o valor acaba antes disto (minutos depois da mensagem). */
export const MINUTOS_ATE_A_EDICAO_SAIR = MINUTOS_PARA_PEDIR_A_EDICAO - 2;

/** Uma proposta nova, com o número que leva (o seguinte ao último que o cliente viu). */
export type PropostaQueChegouDepois = {
  n: number;
  parceiro: string;
  /** O total que o cliente paga, com IVA (como nos cartões). */
  total: number;
  /** d118: entulho de um parceiro sem a guia verificada. */
  semGuia?: boolean;
};

/** O RECUO do valor por baixo do nome — o mesmo dos cartões. */
const RECUO = "      ";

const porUnidade = (unidade?: "carga" | "hora" | null) =>
  unidade === "carga" ? " por carga" : unidade === "hora" ? " por hora" : "";

/** Os números das novas: a seguir ao maior que o cliente já viu, pela ordem dada. */
export function numerarAsNovas<P extends { parceiro: string; total: number; semGuia?: boolean }>(
  maiorJaVisto: number,
  novas: readonly P[],
): Array<P & { n: number }> {
  const base = Math.max(0, Math.trunc(Number(maiorJaVisto) || 0));
  return novas.map((p, i) => ({ ...p, n: base + i + 1 }));
}

/**
 * OS CARTÕES COM AS NOVAS NO FIM — a mensagem que a ponte põe no lugar da que
 * saiu. Tudo o que lá estava fica igual (a saudação, os cartões, os números, a
 * validade); só mudam a contagem («já tem *4 propostas*»), o plural e a linha
 * do número quando era uma só. Devolve null se o texto não for uma mensagem em
 * cartões, se os números não continuarem os de lá, ou se a nova trouxer o aviso
 * da guia a uma mensagem que não o tinha (aí sai a linha curta).
 */
export function acrescentarAosCartoes(
  textoQueSaiu: string | null | undefined,
  novas: readonly PropostaQueChegouDepois[],
): string | null {
  const t = String(textoQueSaiu ?? "").replace(/\r/g, "");
  const lidos = lerOsCartoes(t);
  if (!lidos || novas.length === 0) return null;
  const maior = Math.max(...lidos.linhas.map((l) => l.n));
  if (novas.some((p, i) => p.n !== maior + i + 1)) return null;
  if (novas.some((p) => p.semGuia) && !t.includes(TALAO_DO_CENTRO_DE_RESIDUOS)) return null;

  const linhas = t.split("\n");
  const fim = linhas.findIndex((l) => l.trim() === RESPONDA_COM_O_NUMERO_NO_CARTAO || l.trim() === RESPONDA_1_PARA_ACEITAR);
  if (fim < 0) return null;
  // Os cartões acabam antes do talão (se houver) e da linha em branco que precede o «👉».
  const talao = linhas.findIndex((l) => l.trim() === TALAO_DO_CENTRO_DE_RESIDUOS);
  let antes = talao >= 0 && talao < fim ? talao : fim;
  while (antes > 0 && linhas[antes - 1].trim() === "") antes -= 1;

  const blocos = novas.flatMap((p) => [
    "",
    `${numeroEmTecla(p.n)} *${nomeNoCartao(p.parceiro)}*`,
    // Como `mensagemEmCartoes`: só o total; a unidade («por carga») está na linha de cima.
    `${RECUO}*${eurosNoCartao(p.total)}*`,
    ...(p.semGuia ? [`${RECUO}${AVISO_DA_GUIA_NO_ENTULHO}`] : []),
  ]);
  const juntas = [...linhas.slice(0, antes), ...blocos, ...linhas.slice(antes)];

  const total = lidos.linhas.length + novas.length;
  return juntas
    .map((l) => {
      if (/^já tem \*\d+ propostas?\*\.$/.test(l.trim())) return `já tem *${total} propostas*.`;
      if (/^Valor final( por carga| por hora)?, \*IVA incluído\*:$/.test(l.trim())) return l.replace("Valor final", "Valores finais");
      if (l.trim() === RESPONDA_1_PARA_ACEITAR) return RESPONDA_COM_O_NUMERO_NO_CARTAO;
      return l;
    })
    .join("\n");
}

/** A abertura da linha curta — é por ela que a linha se reconhece na conversa. */
export const CHEGOU_MAIS_UMA = "Chegou mais uma proposta para o seu pedido";
export const chegaramMais = (n: number) => `Chegaram mais ${n} propostas para o seu pedido`;

/**
 * A LINHA CURTA — depois dos 15 min, ou quando a edição falha:
 *
 *   «Chegou mais uma proposta para o seu pedido #728: 4️⃣ Nome — 98,40 € (IVA
 *    incluído). Responda com o número da que prefere (1 a 4).»
 *
 * Nunca a lista toda outra vez. `ate` é o maior número que o cliente pode
 * escolher (as de antes e as novas).
 */
export function linhaDaPropostaQueChegouDepois(
  pedidoId: number,
  novas: readonly PropostaQueChegouDepois[],
  unidade?: "carga" | "hora" | null,
): string {
  if (novas.length === 0) return "";
  const ate = Math.max(...novas.map((p) => p.n));
  const itens = novas.map((p) => `${numeroEmTecla(p.n)} ${nomeNoCartao(p.parceiro)} — ${eurosNoCartao(p.total)}${porUnidade(unidade)}`);
  const lista = itens.length === 1 ? itens[0] : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
  const abertura = novas.length === 1 ? CHEGOU_MAIS_UMA : chegaramMais(novas.length);
  const guia = novas.some((p) => p.semGuia) ? ` ${AVISO_DA_GUIA_NO_ENTULHO}` : "";
  return `${abertura} #${pedidoId}: ${lista} (IVA incluído).${guia} Responda com o número da que prefere (1 a ${ate}).`;
}

const TECLA = "(\\d{1,2}(?:\\uFE0F?\\u20E3|\\))|\\u{1F51F})";
const ITEM = new RegExp(`${TECLA} (.+?) [—-] (\\d[\\d.]*,\\d{2} €(?: por carga| por hora)?)`, "gu");

/**
 * A LINHA CURTA, LIDA DO TEXTO QUE SAIU (o registo em português, já com o «—»
 * passado a «-» pelo teclado): o pedido e as linhas novas — ou null.
 */
export function lerALinhaDaPropostaQueChegouDepois(
  texto: string | null | undefined,
): { pedidoId: number; linhas: Array<{ n: number; parceiro: string; valor: string }> } | null {
  const t = String(texto ?? "").replace(/\r/g, "").trim();
  const cabeca = /^(?:Chegou mais uma proposta|Chegaram mais \d+ propostas) para o seu pedido #(\d+):/.exec(t);
  if (!cabeca || !/Responda com o número da que prefere \(1 a \d+\)\.?$/.test(t)) return null;
  const linhas: Array<{ n: number; parceiro: string; valor: string }> = [];
  const corpo = t.slice(cabeca[0].length).replace(/ \(IVA incluído\)\.[\s\S]*$/, "");
  for (const m of corpo.matchAll(ITEM)) {
    const n = numeroDaTecla(m[1]);
    if (n != null) linhas.push({ n, parceiro: m[2].replace(/^e /, "").trim(), valor: m[3] });
  }
  return linhas.length > 0 ? { pedidoId: Number(cabeca[1]), linhas } : null;
}

/**
 * A LISTA QUE VALE DEPOIS DA LINHA CURTA — as linhas que o cliente já tinha
 * (a lista gravada de antes), mais as novas. Uma linha nova com o número de uma
 * de antes fica a nova (não acontece: os números continuam). Por número.
 */
export function juntarALinhaCurtaALista<L extends { n: number }>(antes: readonly L[] | null | undefined, novas: readonly L[]): L[] {
  const porNumero = new Map<number, L>();
  for (const l of antes ?? []) porNumero.set(l.n, l);
  for (const l of novas) porNumero.set(l.n, l);
  return [...porNumero.values()].sort((a, b) => a.n - b.n);
}

/**
 * EDITA-SE, OU SAI A LINHA CURTA? Pura. Edita-se quando a mensagem das
 * propostas saiu pela ponte (tem o id do WhatsApp), há menos de 14 min, é a
 * última que saiu ao cliente, e os cartões aceitam as novas.
 */
export function editaOuLinhaCurta(a: {
  /** Há quantos minutos saiu a mensagem das propostas (pela ponte), ou null. */
  saiuHaMinutos: number | null;
  /** O id do WhatsApp dessa mensagem (só a ponte nova o devolve). */
  waId: string | null;
  /** É a última mensagem que saiu a este cliente. */
  eAUltima: boolean;
  /** O texto editado (`acrescentarAosCartoes`), ou null. */
  textoEditado: string | null;
}): "editar" | "linha_curta" {
  if (!a.waId || !a.eAUltima || !a.textoEditado) return "linha_curta";
  if (a.saiuHaMinutos == null || !Number.isFinite(a.saiuHaMinutos)) return "linha_curta";
  return a.saiuHaMinutos >= 0 && a.saiuHaMinutos < MINUTOS_PARA_PEDIR_A_EDICAO ? "editar" : "linha_curta";
}
