/**
 * AS PROPOSTAS AO CLIENTE EM CARTÕES — d152 (CEO e dono, 29-11-2026, o modelo
 * «A · Cartões»). PURO.
 *
 * O caso: a lista das propostas no WhatsApp lia-se assim, tudo junto —
 * «1) X: 149,10 € (145,75 € + 3,35 € de IVA) 2) Y: …» — e o cliente não
 * percebia qual era o número que pagava. Agora cada proposta é um cartão: o
 * número em tecla (1️⃣), o nome do parceiro em negrito e, por baixo, UM valor
 * só, o total que o cliente paga, com o IVA incluído, sempre com 2 casas
 * («615,00 €»). Sem a decomposição «X € + Y € de IVA».
 *
 *   Olá, Ana! 👋
 *   O seu pedido *#812* (recolha de móveis)
 *   já tem *2 propostas*.
 *   Valores finais, *IVA incluído*:
 *
 *   1️⃣ *Recolhas Exemplo*
 *         *98,40 €*
 *
 *   2️⃣ *Transportes Fictícios*
 *         *123,00 €*
 *
 *   👉 Responda só com o número (ex.: *1*).
 *   ✅ Não paga nada adiantado:
 *        paga ao parceiro no fim.
 *   ⏳ Válido até quarta, 02/12.
 *
 * É o corpo de TODOS os envios da lista: a rotina das propostas (d114/d123), o
 * «Enviar orçamento» e o «Enviar pela CLYON» da Mesa, a lista da Vitória (d111)
 * e a lista da Vitória agente. As maneiras de dizer da d123 mudam só a
 * saudação; a proposta nova reenvia a lista inteira, com os números de agora.
 *
 * A ORDEM E OS NÚMEROS NÃO SÃO DESTE FICHEIRO: vêm da ordem única
 * (`ordem-das-propostas.ts`) — quem chama passa as propostas já ordenadas. E a
 * leitura do texto que saiu (`lerOsCartoes`) dá as linhas que a d111 lê e que
 * ficam gravadas com os ids (`listas-das-propostas-enviadas-na-base.ts`).
 */

import { horaEmLisboa } from "./hora-de-lisboa";
import { AVISO_DA_GUIA_NO_ENTULHO, TALAO_DO_CENTRO_DE_RESIDUOS } from "./guia-no-entulho";
import { diaDaValidade } from "./validade-do-orcamento";
import { linhaDoDiaNoCartao } from "./dias-da-proposta";

/** Os números em tecla, de 1 a 10 (hoje há até 7 propostas num pedido). */
export const NUMEROS_EM_TECLA: readonly string[] = [
  "1️⃣",
  "2️⃣",
  "3️⃣",
  "4️⃣",
  "5️⃣",
  "6️⃣",
  "7️⃣",
  "8️⃣",
  "9️⃣",
  "\u{1F51F}",
];

/** «1️⃣» … «🔟»; acima de 10 (não acontece hoje), «11)». */
export function numeroEmTecla(n: number): string {
  return NUMEROS_EM_TECLA[n - 1] ?? `${n})`;
}

/** O número de uma tecla («1️⃣», «1⃣», «🔟», «11)»), ou null. */
export function numeroDaTecla(s: string): number | null {
  const t = String(s ?? "").trim();
  if (t === "\u{1F51F}") return 10;
  const m = /^(\d{1,2})(?:️?⃣|\))$/.exec(t);
  return m ? Number(m[1]) : null;
}

/** As frases fixas do cartão (as traduções fixas têm-nas todas). */
export const RESPONDA_COM_O_NUMERO_NO_CARTAO = "👉 Responda só com o número (ex.: *1*).";
export const RESPONDA_1_PARA_ACEITAR = "👉 Responda *1* para aceitar.";
export const NADA_ADIANTADO_NO_CARTAO = "✅ Não paga nada adiantado:";
export const PAGA_NO_FIM_NO_CARTAO = "     paga ao parceiro no fim.";
/** Regra 6 da d152: a proposta nova reenvia a lista inteira. */
export const UMA_PROPOSTA_NOVA_LISTA_ATUALIZADA = "Chegou uma nova proposta. Esta é a lista atualizada:";
export const novasPropostasListaAtualizada = (n: number) =>
  n <= 1 ? UMA_PROPOSTA_NOVA_LISTA_ATUALIZADA : `Chegaram ${n} novas propostas. Esta é a lista atualizada:`;
/** A lista da Vitória (d111), quando o cliente responde «1» ao seguimento com várias propostas. */
export const AQUI_TEM_AS_PROPOSTAS = "Aqui tem as propostas 👇";
/** A mesma lista, quando não se percebeu qual quis escolher. */
export const NAO_PERCEBI_QUAL = "Não percebi qual das propostas quer escolher.";

/** O recuo do valor, por baixo do nome. */
const RECUO = "      ";

/** «615,00 €» — sempre com 2 casas. */
export function eurosNoCartao(v: number): string {
  const n = Math.round((Number(v) + Number.EPSILON) * 100) / 100;
  return `${n.toFixed(2).replace(".", ",")} €`;
}

const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);

/**
 * O NOME DO PARCEIRO NO CARTÃO — tal como está na base, só com a maiúscula
 * inicial nas palavras que vêm todas em minúsculas («L cavalcante» → «L
 * Cavalcante»; «de», «da», «e»… ficam, a não ser a primeira). A base não muda.
 */
export function nomeNoCartao(nome: string | null | undefined): string {
  const palavras = String(nome ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.+$/, "")
    .split(" ")
    .filter(Boolean);
  return palavras
    .map((p, i) => {
      if (p !== p.toLowerCase() || !/\p{Ll}/u.test(p.charAt(0))) return p;
      if (i > 0 && PARTICULAS.has(p)) return p;
      return `${p.charAt(0).toUpperCase()}${p.slice(1)}`;
    })
    .join(" ")
    .replace(/\*/g, "");
}

/** O primeiro nome do cliente, para a saudação («Ana»), ou "". */
function primeiroNome(nome: string | null | undefined): string {
  const p = String(nome ?? "").trim().split(/\s+/)[0] ?? "";
  return p.length >= 2 && /^[\p{L}'’-]+$/u.test(p) ? `${p.charAt(0).toUpperCase()}${p.slice(1).toLowerCase()}` : "";
}

/** «Bom dia» / «Boa tarde» / «Boa noite», pela hora de Lisboa. */
function cumprimentoDaHora(agora: Date): string {
  const h = Number(horaEmLisboa(agora).slice(0, 2));
  return h < 13 ? "Bom dia" : h < 20 ? "Boa tarde" : "Boa noite";
}

/** Quantas maneiras de saudar (as 5 da d123). */
export const SAUDACOES = 5;

/**
 * A SAUDAÇÃO — a única coisa que muda entre as 5 maneiras da d123 (`i` de 0 a
 * 4). «Olá, Ana! 👋», «Boa tarde, Ana! 👋», «Olá, Ana! Boas notícias 👋»…
 */
export function saudacaoDoCartao(i: number, agora: Date, nome?: string | null): string {
  const n = primeiroNome(nome);
  const com = (ola: string) => (n ? `${ola}, ${n}!` : `${ola}!`);
  switch (((Math.trunc(i) % SAUDACOES) + SAUDACOES) % SAUDACOES) {
    case 1:
      return `${com(cumprimentoDaHora(agora))} 👋`;
    case 2:
      return `${com("Olá")} Boas notícias 👋`;
    case 3:
      return `${com("Olá")} Temos novidades 👋`;
    case 4:
      return `${com(cumprimentoDaHora(agora))} Boas notícias 👋`;
    default:
      return `${com("Olá")} 👋`;
  }
}

const DIAS_CURTOS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** «⏳ Válido até quarta, 02/12.» — 3 dias depois do envio, em Lisboa (a mesma conta da d62). */
export function validadeNoCartao(enviadoEm: Date): string {
  const dia = diaDaValidade(enviadoEm);
  const [a, m, d] = dia.split("-").map(Number);
  const semana = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return `⏳ Válido até ${DIAS_CURTOS[semana]}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}.`;
}

export type CartaoDaProposta = {
  parceiro: string;
  /** O total que o cliente paga, com IVA (`totalAoCliente`). */
  total: number;
  /** d118: entulho de um parceiro sem a guia verificada — o aviso do Jurídico vai por baixo. */
  semGuia?: boolean;
  /** d118: entulho de um parceiro com a guia verificada (diz-se só quando a lista tem os dois). */
  comGuia?: boolean;
  /** d241: os dias em que o parceiro pode ir, por extenso (`podeIrPorExtenso`); sem dias, sem a linha. */
  podeIr?: string | null;
};

export type DadosDosCartoes = {
  /** A 1.ª linha: a saudação (`saudacaoDoCartao`) ou a da lista da Vitória. */
  saudacao: string;
  /** Uma linha a seguir à saudação (a lista atualizada da proposta nova), ou nada. */
  abertura?: string | null;
  pedidoId: number;
  /** O serviço em palavras: «recolha de móveis». */
  servico?: string | null;
  /** JÁ PELA ORDEM ÚNICA (`ordem-das-propostas.ts`): o 1.º é o 1️⃣. */
  propostas: readonly CartaoDaProposta[];
  unidade?: "carga" | "hora" | null;
  /** A linha da validade (`validadeNoCartao`), quando o envio a conta. */
  validade?: string | null;
};

/** A MENSAGEM EM CARTÕES. Sem propostas, "". */
export function mensagemEmCartoes(d: DadosDosCartoes): string {
  const lista = d.propostas;
  if (lista.length === 0) return "";
  const uma = lista.length === 1;
  const servico = d.servico?.trim() ? ` (${d.servico.trim()})` : "";
  const por = d.unidade === "carga" ? " por carga" : d.unidade === "hora" ? " por hora" : "";
  const temOsDois = lista.some((p) => p.semGuia) && lista.some((p) => p.comGuia);
  const linhas: string[] = [d.saudacao];
  if (d.abertura?.trim()) linhas.push(d.abertura.trim());
  linhas.push(`O seu pedido *#${d.pedidoId}*${servico}`);
  linhas.push(uma ? "já tem *1 proposta*." : `já tem *${lista.length} propostas*.`);
  linhas.push(`${uma ? "Valor final" : "Valores finais"}${por}, *IVA incluído*:`);
  lista.forEach((p, i) => {
    linhas.push("");
    linhas.push(`${numeroEmTecla(i + 1)} *${nomeNoCartao(p.parceiro)}*`);
    linhas.push(`${RECUO}*${eurosNoCartao(p.total)}*${p.comGuia && temOsDois ? ", com guia" : ""}`);
    // d241: «📅 Pode ir terça, 9/12, de manhã, ou quinta, 11/12, à tarde.» — por baixo do valor.
    const dia = linhaDoDiaNoCartao(p.podeIr);
    if (dia) linhas.push(`${RECUO}${dia}`);
    if (p.semGuia) linhas.push(`${RECUO}${AVISO_DA_GUIA_NO_ENTULHO}`);
  });
  // d52b: o talão do centro de resíduos, uma vez, quando há entulho nos cartões.
  if (lista.some((p) => p.semGuia)) {
    linhas.push("");
    linhas.push(TALAO_DO_CENTRO_DE_RESIDUOS);
  }
  linhas.push("");
  linhas.push(uma ? RESPONDA_1_PARA_ACEITAR : RESPONDA_COM_O_NUMERO_NO_CARTAO);
  linhas.push(NADA_ADIANTADO_NO_CARTAO);
  linhas.push(PAGA_NO_FIM_NO_CARTAO);
  if (d.validade?.trim()) linhas.push(d.validade.trim());
  return linhas.join("\n");
}

/** Uma linha lida dos cartões: o número, o parceiro e o valor («149,10 €»). */
export type LinhaDoCartao = { n: number; parceiro: string; valor: string };

const TECLA = "(\\d{1,2}(?:\\uFE0F?\\u20E3|\\))|\\u{1F51F})";
const LINHA_DO_NOME = new RegExp(`^${TECLA}\\s+\\*(.+?)\\*\\s*$`, "u");
const LINHA_DO_VALOR = /^\*(\d[\d.]*,\d{2} €(?: por carga| por hora)?)\*/;

/**
 * OS CARTÕES, LIDOS DO TEXTO QUE SAIU (o registo fica em português): o pedido
 * e as linhas pela ordem em que o cliente as viu — ou null, se o texto não é
 * uma mensagem em cartões.
 */
export function lerOsCartoes(texto: string | null | undefined): { pedidoId: number; linhas: LinhaDoCartao[] } | null {
  const t = String(texto ?? "").replace(/\r/g, "");
  if (!t.includes(RESPONDA_COM_O_NUMERO_NO_CARTAO) && !t.includes(RESPONDA_1_PARA_ACEITAR)) return null;
  const cabeca = /O seu pedido \*#(\d+)\*/.exec(t);
  const pedidoId = Number(cabeca?.[1]);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) return null;
  const linhas: LinhaDoCartao[] = [];
  let aberta: { n: number; parceiro: string } | null = null;
  for (const cru of t.split("\n")) {
    const l = cru.trim();
    if (!l) continue;
    const nome = LINHA_DO_NOME.exec(l);
    if (nome) {
      const n = numeroDaTecla(nome[1]);
      aberta = n != null ? { n, parceiro: nome[2].trim() } : null;
      continue;
    }
    const valor = aberta ? LINHA_DO_VALOR.exec(l) : null;
    if (aberta && valor) {
      linhas.push({ n: aberta.n, parceiro: aberta.parceiro, valor: valor[1] });
      aberta = null;
    }
  }
  return linhas.length > 0 ? { pedidoId, linhas } : null;
}
