import { congelarTarifa, MATERIAIS, REGRAS_DAS_MUDANCAS, type RegrasDaConta, type TarifaDasMudancas } from "./conta-da-mudanca";
import {
  modeloDoCartao,
  precoComTaxaAoCliente,
  valorDoCartaoEmTexto,
  type CandidatoDaMudanca,
  type CartaoDoParceiro,
} from "./lista-de-parceiros-da-mudanca";
import { eurosNoCartao, nomeNoCartao, numeroEmTecla, saudacaoDoCartao, validadeNoCartao } from "./propostas-em-cartoes";
import { numeroDaEscolha } from "./a-escolha-e-a-desistencia";
import { diaDaValidade } from "./validade-do-orcamento";
import { instanteEmLisboa } from "./hora-de-lisboa";
import { horasEscritas } from "./tabela-das-mudancas";

/**
 * A LISTA DE PARCEIROS DE UMA MUDANÇA, PELO WHATSAPP — d157 (CEO e dono,
 * 29-11-2026). PURO (sem base, sem rede).
 *
 * O caso: as mudanças registadas no backoffice (do WhatsApp, do telefone, do
 * «Registar pedido» e da Mesa) só tinham dois caminhos — a negociação e o
 * Trabalho CLYON a valor fixo. Passa a haver o terceiro: a equipa manda ao
 * cliente, pelo WhatsApp, os parceiros da zona com os preços que cada um gravou
 * na conta («Preços das mudanças»), e o cliente escolhe. É a lista do simulador
 * (desde 10-11), com as mesmas peças:
 *
 *   · quem aparece: a lista do simulador (`listaDosParceirosDaMudanca`), pela
 *     zona da origem, com «Aparecer na lista» e a elegibilidade de sempre;
 *   · os valores: os da tarifa gravada, com a taxa e o IVA como no cartão da
 *     lista (`precoComTaxaAoCliente`, com o regime do parceiro — isento = só o
 *     IVA da taxa);
 *   · a ordem: pelo preço da hora com 2 pessoas, com IVA (com 3 numa casa que
 *     só se faz com 3), do mais barato para o mais caro; no empate, quem gravou
 *     a tarifa primeiro; até 7 parceiros;
 *   · o que o cliente viu é o que vale: a lista enviada grava-se com o id, a
 *     tarifa e a assinatura de cada linha (`o-que-o-cliente-viu.ts`), e a
 *     resposta («2», o nome, ou o botão da página) congela A TARIFA DESSA LINHA,
 *     mesmo que o parceiro mude o preço depois;
 *   · os cartões são os da d152 (1️⃣…🔟), e as traduções fixas têm as linhas.
 *
 * Os km (d158): o número gravado é de km INCLUÍDOS, contados ida e volta —
 * «inclui *20 km* · depois *0,62 €/km*»; com 0 incluídos, «deslocação *0,62 €/km*»;
 * sem preço do km, a linha não sai. O material não vai na mensagem (está na
 * página da lista).
 */

/** No máximo quantos parceiros vão na mensagem (os mais baratos). */
export const MAXIMO_NA_LISTA_DO_WHATSAPP = 7;

/** O caminho da página da lista (o link próprio, com o token da lista). */
export const CAMINHO_DA_PAGINA_DA_LISTA = "/pedido/parceiros/";

/* ── As frases fixas (as traduções fixas têm-nas todas) ─────────────────── */

export const RESPONDA_COM_O_NUMERO_DO_PARCEIRO = "👉 Responda com o número do parceiro.";
export const PAGA_AS_HORAS_REAIS = "⏱️ Paga as horas reais do dia, ao parceiro, no fim.";
export const VEJA_TUDO_E_ESCOLHA = "📋 Veja tudo e escolha aqui:";
export const NAO_PERCEBI_QUAL_PARCEIRO = "Não percebi qual dos parceiros quer escolher. Responda só com o número do parceiro.";
/** Depois da escolha — curta, sem preços novos (regra 3 da d157). */
export const ficouComOParceiro = (nome: string) =>
  `Ficou com o parceiro ${nomeNoCartao(nome)}. Ele confirma o dia consigo em breve.`;
export const LISTA_JA_ESCOLHIDA = "Já escolheu um parceiro desta lista. Ele confirma o dia consigo em breve.";
/** A página da lista, depois da validade (o «⏳ Válido até …»). */
export const LISTA_JA_NAO_ESTA_VALIDA = "Esta lista já não está válida — fale connosco.";

/** O recuo das linhas debaixo do nome, como nos cartões da d152. */
const RECUO = "      ";

/* ── As linhas da lista ──────────────────────────────────────────────────── */

export type MaterialDaLinha = { nome: string; unidade: string; comIvaCent: number; texto: string };

/** Uma linha da lista, como sai e como fica gravada (o que o cliente viu). */
export type LinhaDaListaDosParceiros = {
  /** O número na mensagem (1️⃣ = 1). */
  n: number;
  providerId: number;
  /** O id opaco do parceiro (o da lista do simulador). */
  id: string;
  nome: string;
  /** A assinatura do preço (`assinaturaDoPreco`) — muda se o parceiro mudar qualquer preço. */
  assinatura: string;
  /** A tarifa tal como estava quando a lista saiu: é ESTA que se congela na escolha. */
  tarifa: TarifaDasMudancas;
  tarifaGravadaEm: string | null;
  isento: boolean;
  hora2ComIvaCent: number;
  hora3ComIvaCent: number | null;
  minimoHoras: number;
  /** O preço de cada km a mais, com IVA; null sem preço do km. */
  kmComIvaCent: number | null;
  /** d158: os km incluídos, ida e volta. */
  kmIncluidos: number;
  materiais: MaterialDaLinha[];
  verificado: boolean;
  /** A nota da CLYON («4,8 em 5 · 12 avaliações»), ou null. */
  nota: string | null;
  /** «Novo na CLYON», sem avaliações que cheguem. */
  novo: string | null;
  /** Com que texto saíram as horas (para a página): «55,35 €/h com IVA (45,00 €/h sem IVA)». */
  hora2Texto: string;
  hora3Texto: string | null;
  kmTexto: string | null;
};

export type EntradaDaLinha = {
  candidato: CandidatoDaMudanca & { tarifa: TarifaDasMudancas; tarifaGravadaEm?: string | null };
  id: string;
  assinatura: string;
  /** O cartão da lista do simulador, para a nota e o «Novo na CLYON». */
  cartao?: Pick<CartaoDoParceiro, "nota" | "novo"> | null;
};

/** A linha de um parceiro, com os valores ao cliente (taxa e IVA pelo regime dele). */
export function linhaDoParceiro(e: EntradaDaLinha, agora: Date = new Date(), regras: RegrasDaConta = REGRAS_DAS_MUDANCAS): Omit<LinhaDaListaDosParceiros, "n"> {
  const t = congelarTarifa(e.candidato.tarifa, regras, agora);
  const modelo = modeloDoCartao(e.candidato, agora);
  const isento = modelo?.regime === "isento";
  const porHora = (cent: number) => precoComTaxaAoCliente(cent, t.regras, modelo);
  const h2 = porHora(t.precoHora2Cent);
  const h3 = t.precoHora3Cent == null ? null : porHora(t.precoHora3Cent);
  const km = t.precoKmCent > 0 ? porHora(t.precoKmCent) : null;
  // O material é da fatura do parceiro: sem taxa; com IVA, menos a quem é isento.
  const ivaDoMaterial = !isento && t.regras.materialComIva ? t.regras.iva : 0;
  const materiais = MATERIAIS.flatMap((m) => {
    const cent = t.materiaisCent[m.chave];
    if (cent == null) return [];
    const v = { semIvaCent: cent, comIvaCent: cent + Math.round(cent * ivaDoMaterial) };
    return [{ nome: m.nome, unidade: m.unidade, comIvaCent: v.comIvaCent, texto: `${valorDoCartaoEmTexto(v, modelo)} por ${m.unidade}` }];
  });
  return {
    providerId: e.candidato.id,
    id: e.id,
    nome: e.candidato.nome,
    assinatura: e.assinatura,
    tarifa: { ...e.candidato.tarifa },
    tarifaGravadaEm: e.candidato.tarifaGravadaEm ?? null,
    isento,
    hora2ComIvaCent: h2.comIvaCent,
    hora3ComIvaCent: h3?.comIvaCent ?? null,
    minimoHoras: t.minimoHoras,
    kmComIvaCent: km?.comIvaCent ?? null,
    kmIncluidos: t.kmMinimo,
    materiais,
    verificado: e.candidato.verificado,
    nota: e.cartao?.nota?.texto ?? null,
    novo: e.cartao?.novo ?? null,
    hora2Texto: valorDoCartaoEmTexto(h2, modelo, "/h"),
    hora3Texto: h3 ? valorDoCartaoEmTexto(h3, modelo, "/h") : null,
    kmTexto: km ? valorDoCartaoEmTexto(km, modelo, "/km") : null,
  };
}

const instante = (v: string | null | undefined): number | null => {
  if (!v) return null;
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : null;
};

/**
 * A ORDEM DA LISTA: pelo preço da hora com 2 pessoas, com IVA (com 3 numa casa
 * que só se faz com 3); no empate, quem gravou a tarifa primeiro; depois o
 * número do parceiro. Até 7, numerados de 1.
 */
export function ordenarALista(
  linhas: ReadonlyArray<Omit<LinhaDaListaDosParceiros, "n">>,
  soComTres = false,
  maximo = MAXIMO_NA_LISTA_DO_WHATSAPP,
): LinhaDaListaDosParceiros[] {
  const preco = (l: Omit<LinhaDaListaDosParceiros, "n">) => (soComTres ? (l.hora3ComIvaCent ?? Number.MAX_SAFE_INTEGER) : l.hora2ComIvaCent);
  return [...linhas]
    .filter((l) => !soComTres || l.hora3ComIvaCent != null)
    .sort((a, b) => {
      const d = preco(a) - preco(b);
      if (d !== 0) return d;
      const ta = instante(a.tarifaGravadaEm);
      const tb = instante(b.tarifaGravadaEm);
      if (ta != null && tb != null && ta !== tb) return ta - tb;
      if (ta != null && tb == null) return -1;
      if (ta == null && tb != null) return 1;
      return a.providerId - b.providerId;
    })
    .slice(0, Math.max(1, maximo))
    .map((l, i) => ({ ...l, n: i + 1 }));
}

/** Renumera uma lista (a mesma, sem quem saiu dela): 1, 2, 3… */
export function renumerar(linhas: ReadonlyArray<LinhaDaListaDosParceiros>): LinhaDaListaDosParceiros[] {
  return linhas.map((l, i) => ({ ...l, n: i + 1 }));
}

/* ── A mensagem ─────────────────────────────────────────────────────────── */

const porHoraNoCartao = (cent: number) => `${eurosNoCartao(cent / 100).replace(/ €$/, "")} €/h`;
const porKmNoCartao = (cent: number) => `${eurosNoCartao(cent / 100).replace(/ €$/, "")} €/km`;

/** «mínimo 2 horas» / «mínimo 1 hora» / «mínimo 3,5 horas» — o do parceiro. */
export function minimoEmTexto(horas: number): string {
  return `mínimo ${horasEscritas(horas)} ${horas === 1 ? "hora" : "horas"}`;
}

/**
 * d158: a linha dos km — «inclui *20 km* · depois *0,62 €/km*»; com 0
 * incluídos, «deslocação *0,62 €/km*»; sem preço do km, null (a linha não sai).
 */
export function linhaDosKm(l: Pick<LinhaDaListaDosParceiros, "kmComIvaCent" | "kmIncluidos">): string | null {
  if (l.kmComIvaCent == null || l.kmComIvaCent <= 0) return null;
  const preco = `*${porKmNoCartao(l.kmComIvaCent)}*`;
  return l.kmIncluidos > 0 ? `inclui *${l.kmIncluidos} km* · depois ${preco}` : `deslocação ${preco}`;
}

export type DadosDaMensagemDaLista = {
  pedidoId: number;
  nomeDoCliente?: string | null;
  linhas: ReadonlyArray<LinhaDaListaDosParceiros>;
  /** Numa casa que só se faz com 3 pessoas: só a linha das 3. */
  soComTres?: boolean;
  enviadaEm: Date;
  /** O link da página da lista (com o token). */
  link: string;
  /** A saudação (`saudacaoDoCartao`); por omissão a 1.ª maneira. */
  saudacao?: string;
};

/** A MENSAGEM DA LISTA. Sem linhas, "". */
export function mensagemDaListaDosParceiros(d: DadosDaMensagemDaLista): string {
  if (d.linhas.length === 0) return "";
  const um = d.linhas.length === 1;
  const linhas: string[] = [d.saudacao ?? saudacaoDoCartao(0, d.enviadaEm, d.nomeDoCliente)];
  linhas.push(`Para a sua mudança (*#${d.pedidoId}*), ${um ? "este" : "estes"}`);
  linhas.push(um ? "parceiro da sua zona tem preço à hora," : "parceiros da sua zona têm preço à hora,");
  linhas.push("*IVA incluído*:");
  for (const l of d.linhas) {
    linhas.push("");
    linhas.push(`${numeroEmTecla(l.n)} *${nomeNoCartao(l.nome)}*`);
    if (!d.soComTres) linhas.push(`${RECUO}2 pessoas: *${porHoraNoCartao(l.hora2ComIvaCent)}*`);
    if (l.hora3ComIvaCent != null) linhas.push(`${RECUO}3 pessoas: *${porHoraNoCartao(l.hora3ComIvaCent)}*`);
    linhas.push(`${RECUO}${minimoEmTexto(l.minimoHoras)}`);
    const km = linhaDosKm(l);
    if (km) linhas.push(`${RECUO}${km}`);
  }
  linhas.push("");
  linhas.push(RESPONDA_COM_O_NUMERO_DO_PARCEIRO);
  linhas.push(PAGA_AS_HORAS_REAIS);
  linhas.push(validadeNoCartao(d.enviadaEm));
  linhas.push(`${VEJA_TUDO_E_ESCOLHA} ${d.link}`);
  return linhas.join("\n");
}

/** O link da página da lista. */
export function linkDaLista(siteUrl: string, token: string): string {
  return `${siteUrl.replace(/\/+$/, "")}${CAMINHO_DA_PAGINA_DA_LISTA}${token}`;
}

/**
 * ATÉ QUANDO A LISTA VALE: o fim do dia do «⏳ Válido até …» (o do envio + 3,
 * em Lisboa) — a mesma data para a resposta pelo número e para o link.
 */
export function validaAteDaLista(enviadaEm: Date): Date {
  const dia = diaDaValidade(enviadaEm);
  return instanteEmLisboa(`${dia}T23:59:59`) ?? new Date(enviadaEm.getTime() + 4 * 86400000);
}

export function listaValida(validaAte: Date | string | null | undefined, agora: Date = new Date()): boolean {
  const t = validaAte instanceof Date ? validaAte.getTime() : validaAte ? new Date(validaAte).getTime() : NaN;
  return Number.isFinite(t) && agora.getTime() <= t;
}

/* ── A resposta do cliente ──────────────────────────────────────────────── */

/**
 * O PEDIDO DE UMA MENSAGEM DA LISTA (em qualquer língua: o «(*#704*)» e o link
 * da página ficam iguais nas traduções), ou null se o texto não é uma lista.
 */
export function pedidoDaMensagemDaLista(texto: string | null | undefined): number | null {
  const t = String(texto ?? "");
  if (!t.includes(CAMINHO_DA_PAGINA_DA_LISTA)) return null;
  const m = /\(\*#(\d+)\*\)/.exec(t);
  const id = Number(m?.[1]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const normalizar = (s: string) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const PALAVRAS_GERAIS = new Set(["mudanca", "mudancas", "transportes", "transporte", "servicos", "multiservice", "multiservicos", "lda", "unipessoal"]);

export type EscolhaNaListaDosParceiros =
  | { tipo: "linha"; linha: LinhaDaListaDosParceiros }
  /** Um número que não está na lista («9» com 3 parceiros). */
  | { tipo: "fora"; numero: number }
  | { tipo: "nada" };

/**
 * O QUE O CLIENTE ESCOLHEU: o número («2», «a 2», «2️⃣», «a segunda») ou o nome
 * («a do Rui», «Mudanças Exemplo»). Um nome que bate em mais do que uma linha não
 * é escolha (fica «nada»: segue a conversa de sempre).
 */
export function escolhaNaListaDosParceiros(texto: string | null | undefined, linhas: ReadonlyArray<LinhaDaListaDosParceiros>): EscolhaNaListaDosParceiros {
  const t = String(texto ?? "").trim();
  if (!t) return { tipo: "nada" };
  const tecla = /^(\d{1,2})️?⃣$/.exec(t);
  const numero = tecla ? Number(tecla[1]) : numeroDaEscolha(t);
  if (numero != null) {
    const linha = linhas.find((l) => l.n === numero);
    return linha ? { tipo: "linha", linha } : { tipo: "fora", numero };
  }
  const dito = ` ${normalizar(t)} `;
  if (dito.trim().length < 3 || dito.trim().split(" ").length > 8) return { tipo: "nada" };
  const inteiro = linhas.filter((l) => {
    const n = normalizar(l.nome);
    return n.length >= 3 && dito.includes(` ${n} `);
  });
  if (inteiro.length === 1) return { tipo: "linha", linha: inteiro[0] };
  // Uma palavra do nome que só esta linha tem («Exemplo», «Fictícias»).
  const porPalavra = linhas.filter((l) =>
    normalizar(l.nome)
      .split(" ")
      .some((p) => p.length >= 4 && !PALAVRAS_GERAIS.has(p) && dito.includes(` ${p} `) && linhas.filter((o) => ` ${normalizar(o.nome)} `.includes(` ${p} `)).length === 1),
  );
  return porPalavra.length === 1 ? { tipo: "linha", linha: porPalavra[0] } : { tipo: "nada" };
}
