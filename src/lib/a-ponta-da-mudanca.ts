/**
 * AS DUAS PONTAS DE UMA MUDANÇA — d200 (CEO e dono, 03-12-2026).
 *
 * Numa mudança, o cliente não responde pela ordem das perguntas. A conversa
 * que deu origem a isto (os dados aqui são inventados):
 *
 *   VITÓRIA: Qual é a morada?
 *   CLIENTE: de vale das amoras.aonde vou sair . É avenida das glicínias altas n20 1D
 *   …
 *   VITÓRIA: Qual é a morada do destino?
 *   CLIENTE: O destino aonde vou morar?
 *   VITÓRIA: Boa pergunta! Deixo-a anotada…                       ← não percebeu
 *
 * A morada ficou com a conversa toda dentro («de vale das amoras.aonde vou
 * sair . É…»), a porta «1D» (1.º direito) não foi lida como andar, e o que ele
 * disse da casa nova foi parar à casa de onde sai. As regras eram a da
 * pergunta em cima: «uma resposta curta pertence à última pergunta».
 *
 * Aqui, o que a PRÓPRIA FRASE diz manda sobre a pergunta em cima: «aonde vou
 * sair», «de onde saio» é a origem; «aonde vou morar», «a casa nova» é o
 * destino. E a morada sai limpa: sem as palavras da conversa, com a
 * localidade que vinha à frente, e com «n20 1D» escrito «n.º 20, 1º Dto».
 *
 * Sem importar `whatsapp-recolha.ts` (que usa isto): só o leitor e a tabela.
 */
import { falaDeCoisas, semAcentos } from "./leitor-da-recolha";
import { tipologiaDoTexto } from "./tabela-das-mudancas";
import type { CamposCrus } from "./whatsapp-compreensao";
import type { DadosDaRecolha, PassoDaRecolha } from "./whatsapp-recolha";

export type Ponta = "origem" | "destino";

/** As palavras que dizem «a casa de onde saio». Lidas sem acentos e em minúsculas. */
const MARCA_DA_ORIGEM =
  /\b(?:a?\s?onde\s+(?:vou|vamos)\s+sair|de\s+onde\s+(?:saio|saimos|vou\s+sair|vamos\s+sair)|(?:casa|morada|sitio)\s+(?:de\s+onde|atual|actual|antiga|velha|de\s+origem|de\s+saida|de\s+recolha)|onde\s+(?:moro|vivo|estou)\s+agora|origem|ponto\s+de\s+partida)\b/g;

/** As palavras que dizem «a casa para onde vou». */
const MARCA_DO_DESTINO =
  /\b(?:a?\s?onde\s+(?:vou|vamos)\s+(?:morar|viver|ficar)|para\s+onde\s+(?:vou|vamos)|(?:vou|vamos)\s+(?:morar|viver)\s+(?:para|em|na|no)|(?:casa|morada)\s+nova|nova\s+(?:casa|morada)|destino|morada\s+de\s+(?:entrega|chegada))\b/g;

type Marca = { ponta: Ponta; em: number };

function marcas(texto: string): Marca[] {
  const t = semAcentos(texto);
  const l: Marca[] = [];
  for (const m of t.matchAll(MARCA_DA_ORIGEM)) l.push({ ponta: "origem", em: m.index ?? 0 });
  for (const m of t.matchAll(MARCA_DO_DESTINO)) l.push({ ponta: "destino", em: m.index ?? 0 });
  return l.sort((a, b) => a.em - b.em);
}

/** A ponta de que a frase fala — ou null, se não diz nenhuma (ou diz as duas). */
export function pontaDaFrase(texto: string): Ponta | null {
  const l = marcas(texto);
  if (l.length === 0) return null;
  return l.every((m) => m.ponta === l[0].ponta) ? l[0].ponta : null;
}

/**
 * O TEXTO DE CADA PONTA. A frase parte-se nas pausas (ponto, ponto e vírgula,
 * linha); cada pedaço é da ponta que nomeia, e o que não nomeia nenhuma é da
 * ponta do pedaço de trás (ou, no princípio, da primeira que aparecer). Com
 * uma ponta só, é tudo dela.
 */
export function pedacosPorPonta(texto: string): { origem?: string; destino?: string } {
  const l = marcas(texto);
  if (l.length === 0) return {};
  const primeira = l[0].ponta;
  if (l.every((m) => m.ponta === primeira)) return { [primeira]: texto };
  const partes = texto.split(/(?<=[.;\n!?])\s*/);
  const out: { origem?: string[]; destino?: string[] } = {};
  let atual: Ponta = primeira;
  for (const p of partes) {
    if (!p.trim()) continue;
    const dela = marcas(p);
    if (dela.length > 0) atual = dela[0].ponta;
    (out[atual] ??= []).push(p.trim());
  }
  return {
    ...(out.origem ? { origem: out.origem.join(" ") } : {}),
    ...(out.destino ? { destino: out.destino.join(" ") } : {}),
  };
}

const INICIO_DE_RUA =
  /(?:^|[\s,.:;(])((?:rua|r\.|avenida|av\.?|travessa|trav\.?|tv\.?|largo|lgo\.?|praceta|pct\.?|pra[cç]a|estrada|estr\.?|beco|cal[cç]ada|alameda|caminho|urbaniza[cç][aã]o|urb\.?|bairro|quinta|qta\.?|rotunda|azinhaga|p[aá]tio)\s+\S)/i;

const LIGACOES = new Set(["da", "das", "de", "do", "dos", "e"]);

/** «vale das amoras» → «Vale das Amoras». */
export function comMaiusculas(t: string): string {
  return t
    .split(/\s+/)
    .filter(Boolean)
    .map((p, i) => (i > 0 && LIGACOES.has(p.toLowerCase()) ? p.toLowerCase() : p[0].toUpperCase() + p.slice(1)))
    .join(" ");
}

const LADO_CURTO: Record<string, string> = { d: "Dto", e: "Esq", f: "Frente" };

/**
 * O NÚMERO E O ANDAR ESCRITOS À PRESSA — «n20 1D» é o n.º 20, 1.º direito;
 * «n4 3 esquerdo» é o n.º 4, 3.º esquerdo. Escreve-os como o resto da
 * plataforma os lê («n.º 20, 1º Dto»), para o andar sair da morada.
 */
export function numeroEAndarEscritos(t: string): string {
  // Só quando o número vem colado ao andar e ao lado — o resto da morada fica como ele a escreveu.
  return t
    .replace(/\bn\s*[.ºo°]*\s*(\d{1,4})\s*,?\s*(\d{1,2})\s*([def])(?![\p{L}\d])/giu, (_, n, a, l) => `n.º ${n}, ${a}º ${LADO_CURTO[String(l).toLowerCase()]}`)
    .replace(
      /\bn\s*[.ºo°]*\s*(\d{1,4})\s*,?\s*(\d{1,2})\s*(?:º|o)?\s+(esq\w*|dto|dta|dir\w*|frente)\b/gi,
      (_, n, a, l) => `n.º ${n}, ${a}º ${/^e/i.test(l) ? "Esq" : /^f/i.test(l) ? "Frente" : "Dto"}`,
    );
}

/** As palavras da conversa à volta de uma morada — as marcas das pontas, «é», «fica», «a morada é». */
function semAsPalavrasDaConversa(t: string): string {
  return t
    .replace(/\b(?:a\s?onde|de onde|para onde)\s+(?:vou|vamos)\s+(?:sair|morar|viver|ficar)\b/gi, " ")
    .replace(/(?:de onde\s+(?:saio|saimos|saímos)|casa nova|nova casa|morada nova|a origem|o destino|origem|destino)/gi, " ")
    .replace(/(?:^|[\s.,;:])(?:é|fica|a\s+morada\s+(?:e|é))(?=\s|$)/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s.,;:-]+|[\s.,;:-]+$/g, "")
    .replace(/\s*[.,;:]\s*$/, "");
}

/**
 * A MORADA LIMPA — a rua (com o número e o andar escritos como devem ser) e
 * a localidade que ele disse à frente dela («de vale das amoras… É avenida…»).
 */
export function limparMoradaDaConversa(texto: string): { morada: string; localidade: string | null } {
  const rua = INICIO_DE_RUA.exec(texto);
  if (!rua) return { morada: numeroEAndarEscritos(texto.trim()), localidade: null };
  const inicio = (rua.index ?? 0) + rua[0].indexOf(rua[1]);
  const antes = texto.slice(0, inicio);
  let depois = texto.slice(inicio).trim();
  // A rua escrita toda em minúsculas ganha as maiúsculas (até ao número).
  const ateAoNumero = depois.search(/\s(?:n\s*[.ºo°]*\s*)?\d/i);
  const nome = ateAoNumero > 0 ? depois.slice(0, ateAoNumero) : depois;
  if (nome === nome.toLowerCase()) depois = comMaiusculas(nome) + depois.slice(nome.length);
  depois = numeroEAndarEscritos(depois);
  const limpoAntes = semAsPalavrasDaConversa(antes)
    .split(/[.;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .pop() ?? "";
  const loc =
    limpoAntes.match(/(?:^|\s)(?:de|da|do|em|no|na)\s+([\p{L}][\p{L}' -]{1,40}?)\s*$/u) ??
    limpoAntes.match(/^([\p{L}][\p{L}' -]{1,40}?)\s*$/u);
  const palavras = loc ? loc[1].trim().split(/\s+/) : [];
  const localidade =
    loc && palavras.length <= 5 && !/^(?:na|no|em|a|o)$/i.test(palavras[palavras.length - 1] ?? "") ? comMaiusculas(loc[1].trim()) : null;
  return { morada: depois, localidade };
}

/** O elevador dito num pedaço da frase — "yes", "no" ou null. */
function elevadorNoPedaco(t: string): "yes" | "no" | null {
  const s = semAcentos(t);
  if (/\b(?:sem elevador|nao (?:tem|ha|temos|existe) elevador|elevador nao (?:tem|ha))\b/.test(s)) return "no";
  if (/\b(?:tem|ha|com|temos|existe|possui) (?:um )?elevador\b/.test(s)) return "yes";
  return null;
}

const PARA_O_DESTINO: Array<[keyof CamposCrus, keyof CamposCrus]> = [
  ["morada", "moradaDestino"],
  ["codigoPostal", "codigoPostalDestino"],
  ["andar", "andarDestino"],
  ["elevador", "elevadorDestino"],
  ["estacionamento", "estacionamentoDestino"],
];

const PASSOS_DO_DESTINO: readonly PassoDaRecolha[] = ["moradaDestino", "codigoPostalDestino", "andarDestino", "elevadorDestino", "estacionamentoDestino"];
const PASSOS_DA_ORIGEM: readonly PassoDaRecolha[] = ["morada", "codigoPostal", "andar", "elevador", "estacionamento"];

/**
 * OS CAMPOS NA PONTA QUE A FRASE DIZ — e não na da pergunta em cima. Quando a
 * frase fala de uma ponta só, o que o modelo leu para a outra passa para ela.
 * E o elevador dito de cada ponta vai para a sua, a substituir o que estava
 * (uma correcção dele manda sobre o que disse antes).
 */
export function reencaminharPelaPonta(k: CamposCrus, texto: string, _passo?: PassoDaRecolha): CamposCrus {
  const pedacos = pedacosPorPonta(texto);
  if (!pedacos.origem && !pedacos.destino) return k;
  const out: CamposCrus = { ...k };
  const so = pedacos.origem && !pedacos.destino ? "origem" : !pedacos.origem && pedacos.destino ? "destino" : null;
  for (const [o, d] of PARA_O_DESTINO) {
    if (so === "destino" && out[o] && !out[d]) {
      out[d] = out[o];
      delete out[o];
    } else if (so === "origem" && out[d] && !out[o]) {
      out[o] = out[d];
      delete out[d];
    }
  }
  const eo = pedacos.origem ? elevadorNoPedaco(pedacos.origem) : null;
  const ed = pedacos.destino ? elevadorNoPedaco(pedacos.destino) : null;
  if (eo) out.elevador = eo === "yes" ? "sim" : "não";
  if (ed) out.elevadorDestino = ed === "yes" ? "sim" : "não";
  return out;
}

const EXPLICACAO: Partial<Record<PassoDaRecolha, string>> = {
  morada: "Falo da morada de onde saem as coisas (a casa onde estão hoje).",
  codigoPostal: "Falo do código postal da casa de onde saem as coisas.",
  andar: "Falo do andar da casa de onde saem as coisas.",
  elevador: "Pergunto se a casa de onde saem as coisas tem elevador.",
  estacionamento: "Pergunto se a carrinha consegue parar perto da porta da casa de onde saem as coisas.",
  moradaDestino: "Sim, é isso: a casa para onde vai morar, o destino da mudança.",
  codigoPostalDestino: "Falo do código postal da casa para onde vai morar.",
  andarDestino: "Falo do andar da casa para onde vai morar.",
  elevadorDestino: "Pergunto se a casa para onde vai morar tem elevador.",
  estacionamentoDestino: "Pergunto se a carrinha consegue parar perto da porta da casa para onde vai morar.",
  descricao: "Preciso de saber o que é para levar: a casa toda (T1, T2…) ou só alguns móveis, e quais.",
  quando: "Pergunto o dia que prefere para o serviço (e a hora, se tiver preferência).",
};

/**
 * «O DESTINO AONDE VOU MORAR?» — não é uma pergunta para a equipa: é ele a
 * confirmar o que se lhe pergunta. Explica-se a pergunta, e ela segue.
 * Null quando a mensagem não é isso.
 */
export function esclarecerAPergunta(texto: string, passo: PassoDaRecolha): string | null {
  const t = semAcentos(texto).trim();
  if (!t || t.split(/\s+/).length > 14) return null;
  const confusao = /\b(como assim|o que (?:e|quer dizer)|nao percebi|nao entendi|qual (?:morada|andar|elevador)|e o que)\b/.test(t);
  if (!t.includes("?") && !confusao) return null;
  const ponta = pontaDaFrase(texto);
  if (PASSOS_DO_DESTINO.includes(passo)) {
    if (ponta === "destino" || confusao) return EXPLICACAO[passo] ?? null;
    if (ponta === "origem") return "Essa é a casa de onde sai. Agora pergunto pela casa para onde vai morar.";
  }
  if (PASSOS_DA_ORIGEM.includes(passo)) {
    if (ponta === "origem" || confusao) return EXPLICACAO[passo] ?? null;
    if (ponta === "destino") return "A casa para onde vai morar pergunto já a seguir. Primeiro, a casa de onde saem as coisas.";
  }
  if ((passo === "descricao" || passo === "quando") && confusao) return EXPLICACAO[passo] ?? null;
  return null;
}

const SO_DATA =
  /\b(?:amanha|hoje|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|de manha|a tarde|ao fim do dia|semana|\d{1,2}\s*h(?:\d{2})?|\d{1,2}:\d{2}|\d{1,2}\/\d{1,2})\b/;

/** É só uma data ou uma hora («amanhã de manhã, por volta das 10h»)? */
function eSoUmaData(texto: string): boolean {
  const t = semAcentos(texto);
  return SO_DATA.test(t) && t.split(/\s+/).length <= 12 && !falaDeCoisas(texto) && tipologiaDoTexto(texto) == null;
}

/**
 * A RESPOSTA SERVE À PERGUNTA? Uma data não é a descrição; numa mudança, a
 * descrição tem de dizer a casa (T1, T2…) ou as coisas. Quando não serve, a
 * pergunta faz-se outra vez, por outras palavras — em vez de a guardar no
 * campo errado.
 */
export function respostaServeAoPasso(passo: PassoDaRecolha, texto: string, dados: DadosDaRecolha): boolean {
  const t = semAcentos(texto);
  if (passo === "descricao") {
    if (eSoUmaData(texto)) return false;
    if (dados.serviceType === "mudanca") {
      return (
        tipologiaDoTexto(texto) != null ||
        falaDeCoisas(texto) ||
        /\b(casa|apartamento|moradia|vivenda|tudo|recheio|moveis|caixas|quarto|sala|cozinha)\b/.test(t)
      );
    }
    return true;
  }
  if (passo === "quando" || passo === "nome") return true;
  return !eSoUmaData(texto) || /\d{4}\s*-?\s*\d{3}/.test(t);
}

/** Numa mudança, a pergunta da descrição por outras palavras (lida como a mesma pergunta). */
export const DESCRICAO_DA_MUDANCA_POR_OUTRAS_PALAVRAS =
  "Por palavras suas, o que é para levar: a casa toda (T1, T2, T3…) ou só alguns móveis? Se forem só alguns, diga-me quais.";

/** A pergunta por outras palavras, quando há uma — ou null (repete-se a de sempre). */
export function perguntaPorOutrasPalavras(passo: PassoDaRecolha, dados: DadosDaRecolha): string | null {
  if (passo === "descricao" && dados.serviceType === "mudanca") return DESCRICAO_DA_MUDANCA_POR_OUTRAS_PALAVRAS;
  return null;
}

/** As peças soltas («um sofá», «a cama e o frigorífico») — numa mudança, é «alguns móveis». */
export function soAlgumasPecas(texto: string | null | undefined): boolean {
  const t = semAcentos(texto ?? "");
  if (!t || tipologiaDoTexto(t) != null) return false;
  if (/\b(casa toda|tudo|recheio|apartamento inteiro|moradia)\b/.test(t)) return false;
  return /\b(sofas?|camas?|colchao|colchoes|frigorificos?|maquinas? de lavar|armarios?|roupeiros?|mesas?|cadeiras?|comodas?|estantes?|movel|moveis|televisao|secretarias?)\b/.test(t);
}
