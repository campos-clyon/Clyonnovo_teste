/**
 * A GUARDA DOS € (e do resto) DA VITÓRIA AGENTE — d85, fase 0. PURO.
 *
 * Nenhum texto do agente chega a um cliente sem passar por aqui. Bloqueia:
 *
 *  1. um valor em euros que não veio de um resultado de ferramenta DESTA
 *     conversa (o preço de um pedido vem das propostas; a referência vem do
 *     que o site sabe — o modelo nunca o inventa nem o calcula);
 *  2. um preço «sem IVA» / «+ IVA» sem o valor com IVA ao lado;
 *  3. «profissional» — ao cliente diz-se «parceiro»;
 *  4. palavras do Brasil (é português de Portugal);
 *  5. as promessas e frases proibidas de sempre (`motivoParaBloquear`: no
 *     próprio dia, contentores, big bags, fazer-se passar por uma pessoa, a CLYON a fazer o
 *     trabalho, percentagens que não são o IVA).
 *
 * Um texto bloqueado não sai: volta-se às regras de sempre.
 */

import { motivoParaBloquear } from "../frases-que-nao-saem";
import { DIZ_QUE_NAO_BATE_CERTO } from "../trabalho-clyon-na-conversa";
import { eurosNoTexto } from "../o-que-o-site-sabe";
import { FATURA_UNICA_DESDE_CURTA } from "../taxas-plataforma";

/** As chaves numéricas que trazem euros nos resultados das ferramentas. */
const CHAVE_DE_EUROS = /(valor|preco|preço|total|iva|euro|minimo|mínimo|maximo|máximo|desde|pagar|custo)/i;

/**
 * OS EUROS QUE AS FERRAMENTAS DERAM nesta conversa: os escritos nos textos
 * («40 € + IVA (49,20 € com IVA)») e os números das chaves de dinheiro.
 */
export function eurosDosResultados(resultados: readonly unknown[]): number[] {
  const out = new Set<number>();
  const juntar = (v: number) => {
    if (Number.isFinite(v) && v > 0) out.add(Math.round(v * 100) / 100);
  };
  const andar = (v: unknown, chave: string, fundo: number) => {
    if (fundo > 8 || v == null) return;
    if (typeof v === "string") {
      for (const e of eurosNoTexto(v)) juntar(e);
      return;
    }
    if (typeof v === "number") {
      if (CHAVE_DE_EUROS.test(chave)) juntar(v);
      return;
    }
    if (Array.isArray(v)) {
      for (const x of v) andar(x, chave, fundo + 1);
      return;
    }
    if (typeof v === "object") {
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) andar(x, k, fundo + 1);
    }
  };
  for (const r of resultados) andar(r, "", 0);
  return [...out];
}

/**
 * d92: o pagamento diz-se só pelas regras do modelo (`REGRAS_DO_PAGAMENTO_PARA_O_MODELO`):
 * paga ao parceiro que contratou, nada adiantado, a fatura do parceiro. «Só paga depois
 * do trabalho feito» e «a CLYON guarda o dinheiro» não são garantias do modelo de 15-11.
 */
const PROMESSA_DO_PAGAMENTO =
  /(s[óo]\s+(?:paga|pagar[aá]?|pague)\s+(?:depois|no\s+fim|quando)|paga(?:r)?\s+(?:s[óo]|apenas)\s+(?:depois|no\s+fim)|(?:a\s+CLYON|a\s+plataforma)\s+(?:guarda|ret[ée]m|segura)\s+o\s+(?:seu\s+)?dinheiro|dinheiro\s+(?:fica\s+)?(?:cativo|guardado))/i;

const PALAVRAS_DO_BRASIL = /(?<!\p{L})(voc[eê]s?|celular(es)?|equipe|cadastr\p{L}*|[oô]nibus|caminh[aã]o|banheiro|geladeira)(?!\p{L})/iu;

/** Tira os valores em euros (já conferidos) antes da guarda geral, que só conhece os preços do site. */
function semOsEuros(texto: string): string {
  const NUM = String.raw`\d{1,3}(?:[  ]\d{3})+(?:,\d{1,2})?|\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
  return texto
    .replace(new RegExp(String.raw`(${NUM})(?:\s*(?:€|euros?)?\s*(?:–|-|a|até)\s*(${NUM}))?\s*(?:€|euros?\b|eur\b)`, "gi"), "[valor] €")
    .replace(new RegExp(String.raw`€\s*(${NUM})`, "g"), "€ [valor]");
}

/**
 * O PORQUÊ DE NÃO DEIXAR SAIR ESTE TEXTO, ou null se pode sair. `eurosPermitidos`
 * são os de `eurosDosResultados` desta conversa.
 */
export function motivoParaBloquearOAgente(texto: string | null | undefined, eurosPermitidos: readonly number[]): string | null {
  const t = String(texto ?? "").trim();
  if (!t) return "Sem texto.";
  if (t.length > 1200) return "Texto longo de mais para o WhatsApp.";

  for (const v of eurosNoTexto(t)) {
    if (!eurosPermitidos.some((p) => Math.abs(p - v) < 0.011)) {
      return `Tem ${String(v).replace(".", ",")} €, que não veio de nenhuma ferramenta desta conversa.`;
    }
  }
  const semIva = /(\+\s*IVA\b|\bsem\s+IVA\b|\bs\/\s*IVA\b|\bIVA\s+[àa]\s+parte\b)/i.test(t);
  // d92: «85,00 € + IVA = 86,96 €» (como a mensagem das propostas o diz) já leva o com IVA ao lado.
  const comIva = /(\bcom\s+IVA\b|\bIVA\s+inclu[ií]do\b|\bisento\s+de\s+IVA\b|\+\s*IVA\s*=\s*\d)/i.test(t);
  if (semIva && !comIva) return "Um preço sem IVA sozinho — diz-se sempre também o valor com IVA.";
  if (/\bprofissiona(l|is)\b/i.test(t)) return "Ao cliente diz-se «parceiro» (a palavra antiga não se usa).";
  // d120 (o #558): nunca «não bate certo» nem desculpas por uma mensagem anterior que estava certa.
  if (DIZ_QUE_NAO_BATE_CERTO.test(t)) {
    return "Diz ao cliente que um valor não bate certo: compara o com IVA com o com IVA e o sem IVA com o sem IVA (100 € + IVA = 123 € é o mesmo valor) e, se baterem, confirma-o («Sim, 100 € + IVA = 123 €, o total»); se diferirem mesmo, passa à equipa sem o dizer.";
  }
  if (PROMESSA_DO_PAGAMENTO.test(t)) return `Promete como se paga o que o modelo de pagamento não garante: paga ao parceiro que contratou, nada adiantado, com a fatura do parceiro (d163: uma só, pelo total, nos contratados a partir de ${FATURA_UNICA_DESDE_CURTA}).`;
  const brasil = PALAVRAS_DO_BRASIL.exec(t);
  if (brasil) return `«${brasil[0]}» não é português de Portugal.`;
  return motivoParaBloquear(semOsEuros(t));
}

/*
 * O FECHO QUE NÃO HOUVE — d210 (04-12-2026, o #670). A cliente respondeu SIM
 * à pergunta do fecho 50 min depois (o prazo era de 30), e o agente escreveu
 * «Registei o seu SIM» sem nada fechado: o pedido ficou «A aguardar cliente».
 * Quem fecha é sempre o código (o SIM lido em `ao-vivo.ts`), nunca o texto do
 * modelo — por isso um texto do agente que diga que reservou, fechou ou
 * registou a escolha não sai.
 */

/**
 * Na primeira pessoa ou «fica/ficou reservado»: nunca é verdade num texto do
 * agente. d235: nem «Fechado com …», «marquei», «fica marcado» — essas frases
 * só saem do código, depois de a gravação ter dado certo.
 */
const AFIRMA_QUE_FECHOU =
  /(?<!\p{L})(?:reservei|fechei|contratei|marquei|(?:fica|ficou)\s+(?:j[áa]\s+)?marcad[oa]|registei\s+(?:o\s+seu\s+sim|o\s+sim|a\s+sua\s+(?:escolha|resposta|aceita[çc][ãa]o|reserva|confirma[çc][ãa]o)|a\s+reserva|o\s+fecho)|(?:fica|ficou)\s+(?:j[áa]\s+)?(?:reservad[oa]|contratad[oa]))(?!\p{L})/iu;

/** d235: «Fechado com …» a abrir uma frase é a notícia do fecho — só o código a dá. («já está fechado com» é estado, e não se apanha.) */
const ANUNCIA_O_FECHO = /(?:^|[.!?\n]\s*)fechado\s+com(?!\p{L})/iu;

/** «Está reservado / contratado»: só com o pedido contratado nos resultados desta volta. */
const DIZ_QUE_ESTA_FECHADO = /(?<!\p{L})(?:j[áa]\s+)?est[áa]\s+(?:j[áa]\s+)?(?:reservad[oa]|contratad[oa])(?!\p{L})/iu;

/** Os resultados das ferramentas desta volta dizem que o pedido já está contratado (ou concluído). */
export function resultadosDizemContratado(resultados: readonly unknown[]): boolean {
  try {
    return /Contratad|Conclu[ií]do|"acordada"|Pre[çc]o aceite/.test(JSON.stringify(resultados));
  } catch {
    return false;
  }
}

/**
 * O PORQUÊ DE UM TEXTO QUE DIZ QUE FECHOU SEM FECHO, ou null. `jaContratado`:
 * as ferramentas desta volta mostraram o pedido contratado (aí «está
 * contratado» é verdade; «reservei» nunca é).
 */
export function afirmaUmFechoQueNaoHouve(texto: string | null | undefined, jaContratado = false): string | null {
  const t = String(texto ?? "");
  const m = AFIRMA_QUE_FECHOU.exec(t) ?? ANUNCIA_O_FECHO.exec(t) ?? (jaContratado ? null : DIZ_QUE_ESTA_FECHADO.exec(t));
  if (!m) return null;
  return `Diz «${m[0].trim()}», mas nada foi fechado nesta volta: quem fecha é o sistema, com o SIM à pergunta de aceitar_proposta. Se o cliente quer esta proposta, chama aceitar_proposta; se não der, passar_a_equipa.`;
}

/*
 * d223 (05-12-2026): «A sua avaliação ficou registada» sem nada gravado — o
 * dono viu-o muitas vezes: a Vitória agradecia como se tivesse guardado, e o
 * «por ver» ficava aberto. Como a d210: só se diz depois de gravar_avaliacao
 * ter gravado nesta volta.
 */
const AFIRMA_QUE_GRAVOU_A_AVALIACAO =
  /(?<!\p{L})(?:(?:registei|registamos|registámos|guardei|gravei|anotei|tomei\s+nota)(?!\p{L})[^.!?\n]{0,60}(?:avalia|nota|coment|palavras|opini|estrelas)|(?:avalia[çc][ãa]o|nota|coment[áa]rio|palavras|opini[ãa]o)[^.!?\n]{0,40}(?:fic(?:a|ou)|foi|est[áa])\s+(?:j[áa]\s+)?(?:registad|guardad|gravad|anotad))/iu;

/** O porquê de um texto que diz que gravou a avaliação sem a ter gravado, ou null. */
export function afirmaUmaAvaliacaoQueNaoSeGravou(texto: string | null | undefined, gravada: boolean): string | null {
  if (gravada) return null;
  const m = AFIRMA_QUE_GRAVOU_A_AVALIACAO.exec(String(texto ?? ""));
  if (!m) return null;
  return `Diz «${m[0].trim()}», mas nada foi gravado nesta volta: chama gravar_avaliacao (com a nota que o cliente escreveu, ou 0) e só depois de ela devolver gravada: true agradeces dizendo que ficou registada.`;
}

/** A mensagem ao cliente quando o texto do agente dizia que fechou e não fechou (d210). */
export const NADA_FICOU_RESERVADO =
  "Obrigada pela resposta! Ainda não ficou nada reservado: uma pessoa da equipa confirma consigo a reserva já a seguir, por aqui.";
