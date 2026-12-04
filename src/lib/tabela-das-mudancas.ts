/**
 * A TABELA DAS MUDANÇAS — à hora, e não um valor fechado. 13-10-2026.
 *
 * *«Vamos tratar as mudanças diferente: não temos valores fixos para mudanças,
 * e sim este esquema.»* — o dono, com a tabela que está aqui em baixo. E as
 * decisões dele, às perguntas que se lhe fizeram:
 *
 *   · os valores são SEM IVA, e são o que o CLIENTE paga — a taxa da CLYON já
 *     vem lá dentro (o profissional propõe sobre `valorDoProfissionalPorHora`);
 *   · a mudança é contratada À HORA — a base «hora», ao lado de «total» e
 *     «por carga» (`base-do-preco.ts`);
 *   · antes de alguém ver o trabalho, as horas contam-se pela TIPOLOGIA;
 *   · acima do raio incluído (20 km desde a d209), 1,50 € por cada km A MAIS, ida e volta;
 *   · a tabela PUBLICA-SE no site.
 *
 * Antes disto o motor dava 70 €/h com uma base fixa de 7 horas — 490 € a
 * 735 € sem IVA para qualquer mudança, de um estúdio a um T4 —, e o site
 * dizia «orçamento personalizado» em todo o lado.
 *
 * Um sítio só: o motor, as páginas, o simulador e as mensagens lêem daqui.
 * Mudar um preço é mudar uma linha.
 */

import { TAXA_IVA, type Taxas } from "./taxas-plataforma";
import { baseDoPrecoDoCliente } from "./preco-do-cliente";
// Só o tipo: o preço público lê esta tabela, e esta tabela não o lê de volta em execução.
import type { PrecoPublicoDasMudancas } from "./preco-publico-das-mudancas";

/**
 * A. Mão de obra e viatura.
 *
 * DESDE 04-12-2026 (d209, o CEO e o dono): o preço da hora sai de UMA função,
 * `precoPorHora(pessoas)` — sem IVA, o que o cliente paga, com a taxa da
 * plataforma dentro: 2 pessoas 58 €/h, 3 pessoas 65 €/h, e cada pessoa a mais
 * +7 €/h (4 = 72, 5 = 79…). Eram 40 € (2), 55 € (3) e +13 € por pessoa (d60/d70).
 * As constantes de baixo são esta função, para quem já as lia. Com parceiros
 * na lista, o preço é o de cada um (a tarifa congelada não muda).
 */
export const PRECO_DA_HORA_DUAS_PESSOAS = 58;
export const PRECO_DA_HORA_TRES_PESSOAS = 65;
export const PRECO_POR_PESSOA_A_MAIS_SEM_IVA = 7;
export const PESSOAS_NA_EQUIPA = 3;

/** O preço da hora da referência para n pessoas, sem IVA (2 → 58, 3 → 65, 4 → 72…). Abaixo de 2 conta 2. */
export function precoPorHora(pessoas: number): number {
  const n = Number.isFinite(pessoas) ? Math.max(2, Math.round(pessoas)) : PESSOAS_NA_EQUIPA;
  if (n === 2) return PRECO_DA_HORA_DUAS_PESSOAS;
  return PRECO_DA_HORA_TRES_PESSOAS + (n - PESSOAS_NA_EQUIPA) * PRECO_POR_PESSOA_A_MAIS_SEM_IVA;
}

export const PRECO_POR_HORA = precoPorHora(3);
export const PRECO_POR_HORA_DUAS_PESSOAS = precoPorHora(2);
/*
 * O MÍNIMO DE HORAS DA REFERÊNCIA — 2 horas desde 02-12-2026 (d192, o CEO e o
 * dono; eram 3 desde 13-10). É a fonte única: o site, o simulador, a folha, a
 * Vitória, os emails e as propostas lêem-no daqui — nunca um «mínimo 3 horas»
 * escrito à mão (o teste da d192 chumba-o). O mínimo de cada parceiro da lista
 * é o da tarifa dele.
 */
export const MINIMO_DE_HORAS = 2;

/* ── AS PESSOAS A MAIS NA FOLHA — d70 (o CEO e o dono, 17-11-2026; +7 €/h desde a d209) ──
 *
 * Na folha da mudança (a do parceiro e a folha final da equipa) a equipa vai
 * de 2 a 8 pessoas. Acima de 3, a hora é a da equipa de 3 (a da folha ou a da
 * tarifa congelada) MAIS este valor por cada pessoa a mais, sem IVA — e cada
 * pessoa a mais só entra com o acordo do cliente registado (quem e quando).
 * O simulador, a app de cliente, as páginas e a lista de parceiros continuam
 * com 2 ou 3: «só depois na folha com acordo do cliente» (dono).
 */
export const PESSOAS_DA_FOLHA_MINIMO = 2;
export const PESSOAS_DA_FOLHA_MAXIMO = 8;
export type PessoasDaFolha = 2 | 3 | 4 | 5 | 6 | 7 | 8;
export const PESSOAS_DA_FOLHA: readonly PessoasDaFolha[] = Object.freeze([2, 3, 4, 5, 6, 7, 8] as PessoasDaFolha[]);

/** 2 a 8, inteiro. */
export function ePessoasDaFolha(n: unknown): n is PessoasDaFolha {
  return typeof n === "number" && Number.isInteger(n) && n >= PESSOAS_DA_FOLHA_MINIMO && n <= PESSOAS_DA_FOLHA_MAXIMO;
}

/** Quantas pessoas acima da equipa de 3 (0 com 2 ou 3). */
export function pessoasAMais(pessoas: number): number {
  return Math.max(0, pessoas - PESSOAS_NA_EQUIPA);
}

/**
 * O preço da hora para n pessoas (cêntimos, sem IVA) a partir do da equipa de
 * 3: 6500 com 3 → 7200 com 4 → 10000 com 8 (5 a mais). Com 2 ou 3 devolve o de 3 tal como
 * vem (o de 2 é outro preço, o da tarifa).
 */
export function precoDaHoraParaPessoasCent(precoDaEquipaDe3Cent: number, pessoas: PessoasDaFolha): number {
  return precoDaEquipaDe3Cent + pessoasAMais(pessoas) * Math.round(PRECO_POR_PESSOA_A_MAIS_SEM_IVA * 100);
}

/** O mesmo, em euros (sem IVA). */
export function precoDaHoraParaPessoas(precoDaEquipaDe3: number, pessoas: PessoasDaFolha): number {
  return precoDaHoraParaPessoasCent(Math.round(precoDaEquipaDe3 * 100), pessoas) / 100;
}

/**
 * O ACORDO DO CLIENTE COM AS PESSOAS A MAIS: quando, quem o registou (o papel e
 * o nome) e para quantas pessoas. Fica gravado na folha.
 */
export type QuemRegistaOAcordo = "admin" | "assistente" | "profissional";
export type AcordoDasPessoasAMais = { em: string; por: QuemRegistaOAcordo; nome: string | null; pessoas: PessoasDaFolha };
export const CAIXA_DO_ACORDO_DAS_PESSOAS_A_MAIS = "O cliente concordou com as pessoas a mais";
export const SEM_ACORDO_DAS_PESSOAS_A_MAIS =
  "Com mais de 3 pessoas, marque «O cliente concordou com as pessoas a mais» — sem o acordo dele, a folha não se grava.";

/** Lê o acordo gravado (null se não estiver bem formado). */
export function acordoDasPessoasAMaisDe(v: unknown): AcordoDasPessoasAMais | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.em !== "string" || Number.isNaN(new Date(o.em).getTime())) return null;
  if (o.por !== "admin" && o.por !== "assistente" && o.por !== "profissional") return null;
  if (!ePessoasDaFolha(o.pessoas)) return null;
  return { em: o.em, por: o.por, nome: typeof o.nome === "string" && o.nome.trim() ? o.nome.trim().slice(0, 80) : null, pessoas: o.pessoas };
}

/**
 * O acordo desta gravação: o anterior, se já cobria estas pessoas; senão um
 * novo, agora, por quem grava. Null quando não faz falta (2 ou 3) ou quando a
 * caixa não está marcada — e então quem chama recusa a folha com mais de 3.
 */
export function acordoParaGravar(a: {
  pessoas: PessoasDaFolha;
  marcado: unknown;
  anterior?: AcordoDasPessoasAMais | null;
  quem: { por: QuemRegistaOAcordo; nome: string | null };
  agora: Date;
}): AcordoDasPessoasAMais | null {
  if (a.pessoas <= PESSOAS_NA_EQUIPA || a.marcado !== true) return null;
  if (a.anterior && a.anterior.pessoas >= a.pessoas) return a.anterior;
  return { em: a.agora.toISOString(), por: a.quem.por, nome: a.quem.nome?.trim() ? a.quem.nome.trim().slice(0, 80) : null, pessoas: a.pessoas };
}

/**
 * B. Deslocação — d209 (04-12-2026): incluída até 20 km; acima, 1,50 € por cada
 * km A MAIS, ida e volta: (km − 20) × 2 × 1,50 (110 km → 270 €), mais portagens.
 * Eram 15 km e 1,30 € sobre TODOS os km (d60).
 */
export const RAIO_INCLUIDO_KM = 20;
export const PRECO_POR_KM_LONGE = 1.5;

/** D. Extras. */
export const ELEVADOR_EXTERIOR = 120;
/** «Cada andar para apartamento sem elevador são mais 15 euros por pessoa.» */
export const POR_ANDAR_SEM_ELEVADOR_POR_PESSOA = 15;
export const POR_ANDAR_SEM_ELEVADOR = POR_ANDAR_SEM_ELEVADOR_POR_PESSOA * PESSOAS_NA_EQUIPA;
/* Desmontar e montar móveis acrescenta horas à equipa — desde 11-11-2026 por
 * tipologia (`HORAS_DA_DESMONTAGEM`, mais abaixo); era 1 h para qualquer casa. */

/** C. Materiais de embalamento. */
export type Material = { id: string; nome: string; preco: number; unidade: string };
export const MATERIAIS: Material[] = [
  { id: "caixa", nome: "Caixa pequena/média (cartão simples ou duplo)", preco: 2, unidade: "unidade" },
  { id: "caixa_cabides", nome: "Caixa para cabides (roupa em pé)", preco: 13.5, unidade: "unidade" },
  { id: "plastico_bolha", nome: "Plástico bolha", preco: 22, unidade: "rolo" },
  { id: "filme", nome: "Filme extensível (transparente ou preto), para proteger móveis", preco: 10, unidade: "rolo" },
  { id: "papel", nome: "Papel de embrulho (louças e vidros)", preco: 23, unidade: "resma" },
  { id: "fita", nome: "Fita cola larga de empacotar", preco: 2, unidade: "rolo" },
  { id: "cartao_canelado", nome: "Cartão canelado (proteção de pisos e superfícies)", preco: 30, unidade: "rolo longo" },
];

/**
 * O VALOR DE PARTIDA DE UMA MUDANÇA — por hora, no lado do profissional.
 *
 * Os 50 € são o que o CLIENTE paga sem IVA, com a taxa da CLYON dentro
 * (decisão do dono, 13-10-2026). O valor de partida de uma negociação é o do
 * profissional, e a taxa acresce-lhe: por isso parte-se do valor que, com a
 * taxa, dá os 50 € — 47,62 € com a taxa de 5 %.
 */
export function valorDePartidaPorHora(taxas?: Taxas, pessoas: number = PESSOAS_NA_EQUIPA): number {
  const hora = precoPorHora(pessoas);
  return baseDoPrecoDoCliente(hora, taxas, "sem_iva") ?? hora;
}

/* ──────────────────────────────────────────────────────────────────────────
 * AS HORAS, PELA TIPOLOGIA — EM INTERVALO (11-11-2026)
 *
 * Eram um número só (T3 = 5 h, 13-10-2026). O dono viu cerca de 300 € para um
 * T3 e achou irreal; a pesquisa de mercado de 11-11-2026 confirmou-o: o preço
 * por hora estava certo, as HORAS é que estavam curtas (um T3 é um dia inteiro
 * — 7 a 9 h com 3 pessoas). Decisão do CEO, aprovada pelo dono:
 *
 *   · as horas dizem-se num intervalo [mínimo, máximo], com 3 e com 2 pessoas;
 *   · T3 e T4+ só se fazem com 3 pessoas;
 *   · desmontar e montar soma horas por tipologia, aos dois extremos;
 *   · nunca abaixo do mínimo de horas do parceiro (ou do da referência);
 *   · o material de PROTEÇÃO entra por omissão na estimativa, e o EMBALAMENTO
 *     completo (caixas) só se o cliente o pedir.
 *
 * Um sítio só: a lista dos parceiros, o simulador, as páginas, a referência da
 * app, a Vitória e o aviso ao modelo lêem estas tabelas. O valor final continua
 * a ser o da folha do dia.
 * ────────────────────────────────────────────────────────────────────────── */

export type Tipologia = "itens" | "T0" | "T1" | "T2" | "T3" | "T4+";

/** Todas, do mais pequeno ao maior. «itens» é a pequena mudança: alguns móveis, sem casa inteira. */
export const TIPOLOGIAS: readonly Tipologia[] = Object.freeze(["itens", "T0", "T1", "T2", "T3", "T4+"] as Tipologia[]);

/** Um intervalo de horas: [mínimo, máximo] — iguais quando não há intervalo («3 h»). */
export type IntervaloDeHoras = readonly [minimo: number, maximo: number];

/**
 * As horas com 3 pessoas (carrinha, motorista e dois ajudantes).
 * d192b (02-12-2026): «alguns móveis» passa de 3 h a 2 h (com 2 e com 3 pessoas),
 * para a mudança mais pequena estimar o mínimo publicado (`MINIMO_DE_HORAS`).
 */
export const HORAS_COM_TRES_PESSOAS: Readonly<Record<Tipologia, IntervaloDeHoras>> = Object.freeze({
  itens: [2, 2],
  T0: [3, 4],
  T1: [4, 5],
  T2: [5, 7],
  T3: [7, 9],
  "T4+": [9, 12],
});

/** As horas com 2 pessoas. `null`: a casa não se oferece com 2 (T3 e T4+ só com 3). */
export const HORAS_COM_DUAS_PESSOAS: Readonly<Record<Tipologia, IntervaloDeHoras | null>> = Object.freeze({
  itens: [2, 2],
  T0: [4, 5],
  T1: [5, 6.5],
  T2: [6.5, 9],
  T3: null,
  "T4+": null,
});

/** Desmontar e montar móveis: as horas a mais, por tipologia, nos dois extremos do intervalo. */
export const HORAS_DA_DESMONTAGEM: Readonly<Record<Tipologia, number>> = Object.freeze({
  itens: 0.5,
  T0: 1,
  T1: 1,
  T2: 1.5,
  T3: 2,
  "T4+": 3,
});

/*
 * O ACESSO DIFÍCIL JÁ NÃO É DESMONTAGEM — 26-11-2026 (d132b, o CEO e o dono).
 * A caixa «Acesso difícil ou desmontagem necessária» de cada ponta somava as
 * horas da desmontagem (`HORAS_DA_DESMONTAGEM`); desde a d132 há o extra
 * «Desmontar e montar no destino», peça a peça pela tabela da montagem (75 % da
 * soma) — e com os dois a desmontagem cobrava-se duas vezes. Agora a caixa é só
 * «Acesso difícil» (escadas estreitas, sem elevador, estacionamento longe…) e
 * não soma horas; desmontar e montar conta APENAS pelo extra.
 *
 * Os pedidos antigos ficam como estão: os novos levam `desmontagemSoPelaTabela:
 * true` (gravado na rota do pedido), e só um pedido sem essa marca lê o acesso
 * difícil e a desmontagem como horas, como antes.
 */
export const MARCA_DA_DESMONTAGEM_SO_PELA_TABELA = "desmontagemSoPelaTabela" as const;

/** O texto da caixa de cada ponta (o simulador, o /plataforma/pedir). */
export const CAIXA_DO_ACESSO_DIFICIL = "Acesso difícil (escadas estreitas, sem elevador, estacionamento longe…)";

/** A pergunta da R7 em cada ponta: «Há acesso difícil na casa de onde sai?». */
export const tituloDoAcessoDificil = (onde = "") => `Há acesso difícil${onde}?`;

/** A ajuda dessa pergunta: o que é, e que não soma horas. */
export const AJUDA_DO_ACESSO_DIFICIL =
  "Escadas estreitas, sem elevador, estacionamento longe… O parceiro vê-o antes de propor. A desmontagem e a montagem pedem-se à parte, peça a peça.";

/** O que se diz de desmontar e montar numa mudança (as páginas, a tabela, a Vitória, o modelo). */
export const DESMONTAGEM_NA_MUDANCA =
  "Desmontar e montar móveis conta-se à parte, peça a peça, pela tabela da montagem (75 % da montagem e da desmontagem somadas) — não soma horas.";

/**
 * Este pedido é da regra nova (tem a marca)? Então nunca soma as horas da
 * desmontagem — a desmontagem é o extra. Sem a marca (um pedido antigo), cada
 * leitor lê o acesso difícil e a desmontagem como sempre os leu.
 */
export function desmontagemSoPelaTabela(o: unknown): boolean {
  return !!o && typeof o === "object" && (o as Record<string, unknown>)[MARCA_DA_DESMONTAGEM_SO_PELA_TABELA] === true;
}

/** O acesso difícil numa das pontas (a caixa antiga, que também era a desmontagem). */
export function acessoDificilNumaPonta(o: unknown): boolean {
  if (!o || typeof o !== "object") return false;
  const r = o as Record<string, unknown>;
  const acesso = (k: string) => (r[k] as { difficultAccess?: unknown } | undefined)?.difficultAccess === true;
  return acesso("originAccess") || acesso("destinationAccess");
}

/** Esta casa só se faz com 3 pessoas (T3 e T4+)? Sem tipologia, conta a casa mais pequena. */
export function soComTresPessoas(tipologia: Tipologia | null | undefined): boolean {
  return HORAS_COM_DUAS_PESSOAS[tipologia ?? "itens"] == null;
}

/** A equipa que faz esta casa: a pedida, ou 3 quando a casa só se faz com 3. */
export function pessoasParaACasa(tipologia: Tipologia | null | undefined, pedidas: 2 | 3): 2 | 3 {
  return soComTresPessoas(tipologia) ? 3 : pedidas;
}

/** Num T3 ou maior, com 2 pessoas não: a frase que o diz. */
export const SO_COM_TRES_PESSOAS = "Num T3 ou maior a mudança faz-se com 3 pessoas: as horas e os preços são para 3.";

/** A nota de um T4 ou maior. */
export const NOTA_DO_T4_OU_MAIOR = "Para um T4 ou maior recomendamos 4 pessoas ou duas viaturas — fale connosco.";

/**
 * O INTERVALO DE HORAS de uma casa, com esta equipa: a tabela (numa casa que
 * só se faz com 3, a de 3, mesmo que se peçam 2), mais a desmontagem nos dois
 * extremos, e nunca abaixo de `minimoHoras` — o mínimo do parceiro, ou o da
 * referência. Sem tipologia, conta-se a casa mais pequena.
 */
export function intervaloDeHoras(
  tipologia: Tipologia | null | undefined,
  desmontagem: boolean,
  pessoas: 2 | 3 = 3,
  minimoHoras: number = MINIMO_DE_HORAS,
): IntervaloDeHoras {
  const t = tipologia ?? "itens";
  const tabela = (pessoas === 2 ? HORAS_COM_DUAS_PESSOAS[t] : null) ?? HORAS_COM_TRES_PESSOAS[t];
  const mais = desmontagem ? HORAS_DA_DESMONTAGEM[t] : 0;
  const min = Number.isFinite(minimoHoras) && minimoHoras > 0 ? minimoHoras : 0;
  return [Math.max(min, tabela[0] + mais), Math.max(min, tabela[1] + mais)];
}

/** O meio do intervalo — é por ele que a lista ordena e que o motor estima. */
export function meioDoIntervalo(iv: IntervaloDeHoras): number {
  return (iv[0] + iv[1]) / 2;
}

/** «6,5» — as horas como se escrevem. */
export function horasEscritas(h: number): string {
  const r = Math.round(h * 100) / 100;
  return Number.isInteger(r) ? String(r) : String(r).replace(".", ",");
}

/** «entre 7 e 9 h», ou «3 h» quando os dois extremos são iguais. */
export function intervaloDeHorasEmTexto(iv: IntervaloDeHoras): string {
  return iv[0] === iv[1] ? `${horasEscritas(iv[0])} h` : `entre ${horasEscritas(iv[0])} e ${horasEscritas(iv[1])} h`;
}

/** «7–9 h», curto, para tabelas e para o aviso ao modelo. */
export function intervaloDeHorasCurto(iv: IntervaloDeHoras): string {
  return iv[0] === iv[1] ? `${horasEscritas(iv[0])} h` : `${horasEscritas(iv[0])}–${horasEscritas(iv[1])} h`;
}

/** A tabela das horas numa linha: «alguns móveis 2 h · T0 / estúdio 3–4 h · …». */
export function horasPorTipologiaEmTexto(pessoas: 2 | 3): string {
  return TIPOLOGIAS.map((t) => {
    const iv = pessoas === 2 ? HORAS_COM_DUAS_PESSOAS[t] : HORAS_COM_TRES_PESSOAS[t];
    return `${TIPOLOGIA_POR_EXTENSO[t]} ${iv ? intervaloDeHorasCurto(iv) : "só com 3 pessoas"}`;
  }).join(" · ");
}

/** A desmontagem numa linha: «+0,5 h em alguns móveis · +1 h em T0 / estúdio · …». */
export function desmontagemPorTipologiaEmTexto(): string {
  return TIPOLOGIAS.map((t) => `+${horasEscritas(HORAS_DA_DESMONTAGEM[t])} h em ${TIPOLOGIA_POR_EXTENSO[t]}`).join(" · ");
}

/* ──────────────────────────────────────────────────────────────────────────
 * O MATERIAL, EM DOIS NÍVEIS (11-11-2026)
 *
 *   · a PROTEÇÃO — filme para os móveis, cartão para o chão, plástico bolha
 *     para o que parte — entra por omissão na estimativa;
 *   · o EMBALAMENTO COMPLETO — as caixas e mais plástico bolha — só se o
 *     cliente o pedir, numa linha à parte (`PEDIR_EMBALAMENTO`).
 *
 * As quantidades estão nas unidades da tarifa dos parceiros (caixas, rolos de
 * filme, rolos de plástico bolha), e o cartão em ROLOS: a tarifa conta-o em
 * metros, e um rolo de cartão canelado de proteção conta
 * `METROS_POR_ROLO_DE_CARTAO` metros (um rolo de 1 m × 10 m cobre a entrada,
 * o corredor e as escadas de uma casa até T3; um T4 ou maior leva dois). Na
 * tabela de referência (`MATERIAIS`) o cartão é por rolo.
 * ────────────────────────────────────────────────────────────────────────── */

export const METROS_POR_ROLO_DE_CARTAO = 10;

export type QuantidadesDeMaterial = Readonly<{
  caixas?: number;
  filmeRolos?: number;
  cartaoRolos?: number;
  plasticoBolhaRolos?: number;
}>;

export const PROTECAO_POR_TIPOLOGIA: Readonly<Record<Tipologia, QuantidadesDeMaterial>> = Object.freeze({
  itens: Object.freeze({ filmeRolos: 1 }),
  T0: Object.freeze({ filmeRolos: 1 }),
  T1: Object.freeze({ filmeRolos: 2, cartaoRolos: 1 }),
  T2: Object.freeze({ filmeRolos: 3, cartaoRolos: 1 }),
  T3: Object.freeze({ filmeRolos: 4, cartaoRolos: 1, plasticoBolhaRolos: 1 }),
  "T4+": Object.freeze({ filmeRolos: 6, cartaoRolos: 2, plasticoBolhaRolos: 1 }),
});

/** O embalamento completo, POR CIMA da proteção. `null`: alguns móveis não levam caixas. */
export const EMBALAMENTO_POR_TIPOLOGIA: Readonly<Record<Tipologia, QuantidadesDeMaterial | null>> = Object.freeze({
  itens: null,
  T0: Object.freeze({ caixas: 20, plasticoBolhaRolos: 1 }),
  T1: Object.freeze({ caixas: 30, plasticoBolhaRolos: 1 }),
  T2: Object.freeze({ caixas: 45, plasticoBolhaRolos: 2 }),
  T3: Object.freeze({ caixas: 70, plasticoBolhaRolos: 1 }),
  "T4+": Object.freeze({ caixas: 100, plasticoBolhaRolos: 2 }),
});

/** A opção do ecrã da lista e do simulador. */
export const PEDIR_EMBALAMENTO = "Também preciso de caixas e embalamento";

/** As quantidades na tabela de referência (`MATERIAIS`, por id). */
export function materiaisDeReferencia(q: QuantidadesDeMaterial | null | undefined): Record<string, number> {
  const m: Record<string, number> = {};
  if (!q) return m;
  if (q.caixas) m.caixa = q.caixas;
  if (q.filmeRolos) m.filme = q.filmeRolos;
  if (q.cartaoRolos) m.cartao_canelado = q.cartaoRolos;
  if (q.plasticoBolhaRolos) m.plastico_bolha = q.plasticoBolhaRolos;
  return m;
}

/** «3 rolos de filme, 1 rolo de cartão» — as quantidades, por extenso. */
export function materialEmTexto(q: QuantidadesDeMaterial | null | undefined): string {
  if (!q) return "";
  const p: string[] = [];
  const um = (n: number, s: string, pl: string) => `${n} ${n === 1 ? s : pl}`;
  if (q.caixas) p.push(um(q.caixas, "caixa", "caixas"));
  if (q.filmeRolos) p.push(um(q.filmeRolos, "rolo de filme", "rolos de filme"));
  if (q.cartaoRolos) p.push(um(q.cartaoRolos, "rolo de cartão", "rolos de cartão"));
  if (q.plasticoBolhaRolos) p.push(um(q.plasticoBolhaRolos, "rolo de plástico bolha", "rolos de plástico bolha"));
  return p.join(", ");
}

/** O nome por extenso, para as páginas e os resumos. */
export const TIPOLOGIA_POR_EXTENSO: Record<Tipologia, string> = {
  itens: "alguns móveis",
  T0: "T0 / estúdio",
  T1: "T1",
  T2: "T2",
  T3: "T3",
  "T4+": "T4 ou maior",
};

function semAcentos(t: string): string {
  return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/**
 * A TIPOLOGIA DITA NUMA FRASE — «um T2 pequeno», «estúdio», «moradia V3»,
 * «só alguns móveis». `null` quando a frase não a diz.
 */
export function tipologiaDoTexto(texto: string | null | undefined): Tipologia | null {
  const t = semAcentos(texto ?? "");
  if (!t) return null;
  const m = t.match(/\b[tv]\s?([0-9])\b/);
  if (m) {
    const n = Number(m[1]);
    return n === 0 ? "T0" : n === 1 ? "T1" : n === 2 ? "T2" : n === 3 ? "T3" : "T4+";
  }
  if (/\b(estudio|kitchenette|quarto alugado|um quarto)\b/.test(t)) return "T0";
  if (/\b(alguns|poucos|uns)\s+(moveis|artigos|volumes|objetos|objectos)\b|\bpequena mudanca\b|\bso (uns|alguns|o|a)\b/.test(t)) {
    return "itens";
  }
  return null;
}

/**
 * As horas estimadas, num número só — o MEIO do intervalo com 3 pessoas (a
 * tabela, mais a desmontagem), nunca abaixo do mínimo. Para o motor e para as
 * horas previstas de um pedido. Sem tipologia conhecida, conta-se o mínimo: o
 * profissional diz quantas prevê quando vir o trabalho.
 */
export function horasEstimadas(tipologia: Tipologia | null | undefined, desmontagem = false, pessoas: 2 | 3 = 3): number {
  return Math.max(MINIMO_DE_HORAS, meioDoIntervalo(intervaloDeHoras(tipologia ?? "itens", desmontagem, pessoas)));
}

/*
 * A EQUIPA COM QUE O MOTOR ESTIMA — 17-11-2026 (d71, o CEO e o dono). O motor
 * estimava sempre com a equipa de 3, e por isso nunca dava menos de 3 h × 55 €,
 * quando o site diz «mínimo 3 horas: … com 2 pessoas, … com 3». Agora, na
 * referência (a lista de parceiros vazia), estima com 2 pessoas sempre que a
 * tabela as oferece para a casa (`HORAS_COM_DUAS_PESSOAS` não é null), e com 3
 * só quando a casa só se faz com 3 (T3 e T4+). Com parceiros na lista, o preço
 * continua a ser o da lista (d7), e isto não conta.
 */
export function pessoasDoMotor(tipologia: Tipologia | null | undefined): 2 | 3 {
  return pessoasParaACasa(tipologia, 2);
}

/* ── AS PESSOAS NA EQUIPA DE UM PEDIDO — d209 (o CEO e o dono, 04-12-2026) ──
 *
 * No backoffice, Editar/Criar pedido de Mudança tem o campo «Pessoas na equipa»
 * (2 a 8). Por omissão, pela tipologia, como o motor (`pessoasDoMotor`: T3 ou
 * maior 3 pessoas, o resto 2). Escolher as pessoas mete o valor por hora
 * (`precoPorHora`) e o mínimo. Grava-se no pedido (rawOrderJson, nesta chave)
 * para os parceiros verem (painel, app Pro pela API, Mesa) e para a folha final
 * abrir com as mesmas pessoas.
 */
export const CHAVE_DAS_PESSOAS_DO_PEDIDO = "pessoasNaEquipa" as const;

/** «3», 3 → 3; fora de 2 a 8, ou não inteiro → null. */
export function lerPessoasDoPedido(v: unknown): PessoasDaFolha | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v.trim()) : v;
  return ePessoasDaFolha(n) ? n : null;
}

/** As pessoas gravadas num pedido (o rawOrderJson já lido, ou em texto). */
export function pessoasDoPedido(raw: unknown): PessoasDaFolha | null {
  let o: unknown = raw;
  if (typeof raw === "string") {
    try {
      o = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!o || typeof o !== "object") return null;
  return lerPessoasDoPedido((o as Record<string, unknown>)[CHAVE_DAS_PESSOAS_DO_PEDIDO]);
}

/** As pessoas por omissão de um pedido, pela tipologia que a descrição diz (T3 ou maior: 3). */
export function pessoasPorOmissaoDoPedido(descricao: string | null | undefined): 2 | 3 {
  return pessoasDoMotor(tipologiaDoTexto(descricao));
}

/** «2 pessoas · 58,00 €/h + IVA (71,34 € com IVA)» — a escolha do campo, com o preço. */
export function pessoasComOPrecoEmTexto(pessoas: number): string {
  const h = precoPorHora(pessoas);
  return `${pessoas} pessoas · ${euros(h)}/h + IVA (${comIvaEscrito(h)} com IVA)`;
}

/** O preço da hora da referência para esta equipa, sem IVA (`precoPorHora`). */
export function precoPorHoraDaEquipa(pessoas: number): number {
  return precoPorHora(pessoas);
}

/** O mínimo da referência para esta equipa (as horas mínimas × o preço da hora), sem IVA. */
export function minimoDaMudancaDaEquipa(pessoas: number): number {
  return precoPorHoraDaEquipa(pessoas) * MINIMO_DE_HORAS;
}

/* ──────────────────────────────────────────────────────────────────────────
 * A CONTA
 * ────────────────────────────────────────────────────────────────────────── */

/** Os andares a subir ou descer a pé: acima do r/c, e só sem elevador. */
export function andaresAPe(floor: string | number | null | undefined, hasElevator: string | null | undefined): number {
  if (hasElevator === "yes" || hasElevator === "small") return 0;
  const n = typeof floor === "number" ? floor : Number(String(floor ?? "").replace(/[^\d-]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Os km que se pagam: os que passam do raio incluído (0 até lá). */
export function kmAMais(kmPercurso: number | null | undefined): number {
  const km = Number(kmPercurso);
  if (!Number.isFinite(km) || km <= RAIO_INCLUIDO_KM) return 0;
  return Math.round((km - RAIO_INCLUIDO_KM) * 10) / 10;
}

/** A deslocação (d209): incluída até ao raio; acima, só os km a mais, ida e volta. */
export function deslocacao(kmPercurso: number | null | undefined): number {
  return Math.round(kmAMais(kmPercurso) * 2 * PRECO_POR_KM_LONGE * 100) / 100;
}

export type PontaDaMudanca = { floor?: string | number | null; hasElevator?: string | null };

export type PedidoDeMudanca = {
  tipologia?: Tipologia | null;
  desmontagem?: boolean;
  kmPercurso?: number | null;
  origem?: PontaDaMudanca;
  destino?: PontaDaMudanca;
  elevadorExterior?: boolean;
  /** Quantidades por `Material.id`. */
  materiais?: Record<string, number>;
  /** Somar o material de proteção da tipologia (`PROTECAO_POR_TIPOLOGIA`) — é o que o site estima. */
  protecao?: boolean;
  /** Somar também o embalamento completo (`EMBALAMENTO_POR_TIPOLOGIA`), quando o cliente o pede. */
  embalamento?: boolean;
  /**
   * A equipa: 3 por omissão (as páginas e a referência de uma casa); 2 quando o
   * motor estima com 2 (d71). Numa casa que só se faz com 3, conta 3 na mesma.
   */
  pessoas?: 2 | 3;
};

export type OrcamentoDaMudanca = {
  /** O meio do intervalo (o motor e quem precisa de um número só). */
  horas: number;
  /** O intervalo de horas desta equipa: [mínimo, máximo]. */
  intervalo: IntervaloDeHoras;
  /** A equipa com que se contou (2 ou 3). */
  pessoas: 2 | 3;
  /** O preço da hora dessa equipa, sem IVA. */
  precoPorHora: number;
  maoDeObra: number;
  deslocacao: number;
  andares: number;
  custoDosAndares: number;
  elevadorExterior: number;
  materiais: number;
  /** Tudo, sem IVA, ao meio do intervalo — o que o cliente paga antes do imposto. */
  totalSemIva: number;
  totalComIva: number;
  /** Os dois extremos, sem IVA e com IVA. */
  totalSemIvaMinimo: number;
  totalSemIvaMaximo: number;
  totalComIvaMinimo: number;
  totalComIvaMaximo: number;
  /** A conta linha a linha, para o profissional e para a equipa. */
  linhas: string[];
};

const euros = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;
const arred = (v: number) => Math.round(v * 100) / 100;
/** O mesmo valor com IVA, escrito como a tabela os escreve («61,50 €»). */
const comIvaEscrito = (v: number) => euros(arred(v * (1 + TAXA_IVA)));
/** «250,00–350,00 €», ou um valor só quando os extremos são iguais. */
const eurosDeA = (de: number, ate: number) => (de === ate ? euros(de) : `${euros(de).replace(" €", "")}–${euros(ate)}`);

function somarQuantidades(...qs: Array<Record<string, number> | undefined>): Record<string, number> {
  const r: Record<string, number> = {};
  for (const q of qs) for (const [k, v] of Object.entries(q ?? {})) r[k] = (r[k] ?? 0) + v;
  return r;
}

function valorDosMateriais(q: Record<string, number>): number {
  return arred(MATERIAIS.reduce((s, m) => s + Math.max(0, Math.floor(q[m.id] ?? 0)) * m.preco, 0));
}

/**
 * A ESTIMATIVA DE UMA MUDANÇA, pela tabela de referência (equipa de 3 por
 * omissão; com `pessoas: 2`, a de 2 — o motor desde a d71). É uma
 * estimativa: a mudança paga-se pelas horas feitas no dia. Desde 11-11-2026
 * em intervalo — as horas da tipologia de 3 a 9, de 9 a 12… —, com os totais
 * nos dois extremos e ao meio.
 */
export function orcamentoDaMudanca(p: PedidoDeMudanca): OrcamentoDaMudanca {
  const pessoas = pessoasParaACasa(p.tipologia ?? null, p.pessoas ?? 3);
  const porHora = precoPorHoraDaEquipa(pessoas);
  const intervalo = intervaloDeHoras(p.tipologia ?? null, p.desmontagem === true, pessoas);
  const horas = meioDoIntervalo(intervalo);
  const maoMin = arred(intervalo[0] * porHora);
  const maoMax = arred(intervalo[1] * porHora);
  const desl = deslocacao(p.kmPercurso);
  const andares =
    andaresAPe(p.origem?.floor, p.origem?.hasElevator) + andaresAPe(p.destino?.floor, p.destino?.hasElevator);
  const porAndar = POR_ANDAR_SEM_ELEVADOR_POR_PESSOA * pessoas;
  const custoDosAndares = andares * porAndar;
  const elevador = p.elevadorExterior ? ELEVADOR_EXTERIOR : 0;
  const t = p.tipologia ?? "itens";
  const daProtecao = p.protecao ? materiaisDeReferencia(PROTECAO_POR_TIPOLOGIA[t]) : {};
  const doEmbalamento = p.embalamento ? materiaisDeReferencia(EMBALAMENTO_POR_TIPOLOGIA[t]) : {};
  const valorProtecao = valorDosMateriais(daProtecao);
  const valorEmbalamento = valorDosMateriais(doEmbalamento);
  const valorAvulso = valorDosMateriais(p.materiais ?? {});
  const materiais = valorDosMateriais(somarQuantidades(daProtecao, doEmbalamento, p.materiais));
  const fixo = desl + custoDosAndares + elevador + materiais;
  const totalSemIvaMinimo = arred(maoMin + fixo);
  const totalSemIvaMaximo = arred(maoMax + fixo);
  const totalSemIva = arred((totalSemIvaMinimo + totalSemIvaMaximo) / 2);

  const linhas = [
    `${intervaloDeHorasEmTexto(intervalo).replace(/^entre/, "Entre")} × ${euros(porHora)} (viatura, motorista e ${pessoas === 2 ? "1 ajudante" : "2 ajudantes"}) = ${eurosDeA(maoMin, maoMax)}`,
    desl > 0 ? `Deslocação: ${horasEscritas(kmAMais(p.kmPercurso))} km acima dos ${RAIO_INCLUIDO_KM} × 2 × ${euros(PRECO_POR_KM_LONGE)} = ${euros(desl)} (mais portagens)` : null,
    andares > 0 ? `${andares} ${andares === 1 ? "andar" : "andares"} a pé × ${euros(porAndar)} = ${euros(custoDosAndares)}` : null,
    elevador > 0 ? `Elevador exterior: ${euros(elevador)}` : null,
    valorProtecao > 0 ? `Proteção (${materialEmTexto(PROTECAO_POR_TIPOLOGIA[t])}): ${euros(valorProtecao)}` : null,
    valorEmbalamento > 0 ? `Caixas e embalamento (${materialEmTexto(EMBALAMENTO_POR_TIPOLOGIA[t])}): ${euros(valorEmbalamento)}` : null,
    valorAvulso > 0 ? `Materiais de embalamento: ${euros(valorAvulso)}` : null,
  ].filter((l): l is string => l != null);

  return {
    horas,
    intervalo,
    pessoas,
    precoPorHora: porHora,
    maoDeObra: arred(horas * porHora),
    deslocacao: desl,
    andares,
    custoDosAndares,
    elevadorExterior: elevador,
    materiais,
    totalSemIva,
    totalComIva: arred(totalSemIva * (1 + TAXA_IVA)),
    totalSemIvaMinimo,
    totalSemIvaMaximo,
    totalComIvaMinimo: arred(totalSemIvaMinimo * (1 + TAXA_IVA)),
    totalComIvaMaximo: arred(totalSemIvaMaximo * (1 + TAXA_IVA)),
    linhas,
  };
}

/* ──────────────────────────────────────────────────────────────────────────
 * O QUE SE DIZ — no site, nas mensagens
 * ────────────────────────────────────────────────────────────────────────── */

export const PRECO_POR_HORA_COM_IVA = arred(PRECO_POR_HORA * (1 + TAXA_IVA));
export const PRECO_POR_HORA_DUAS_PESSOAS_COM_IVA = arred(PRECO_POR_HORA_DUAS_PESSOAS * (1 + TAXA_IVA));

/**
 * O «DESDE» DA MUDANÇA À HORA — d17 (o CEO e o dono, 29-11-2026). UMA SÓ FUNÇÃO.
 *
 * Havia três números para o mesmo serviço: 40 €/h no formulário da inicial (a
 * referência com 2 pessoas), 45 €/h nas páginas (o parceiro mais barato da
 * lista) e 55 €/h no texto-modelo do selo das 3 h (a referência com 3). A regra:
 *   · com parceiros na lista, o «desde» é o do parceiro mais barato com 2
 *     pessoas, como o cliente o paga, e é esse em todo o lado;
 *   · a referência (40 €/h com 2 pessoas) só com a lista vazia, e dita como
 *     referência;
 *   · o com IVA vai sempre ao lado.
 * O cartão geral, as páginas, a app (pelo catálogo do servidor) e o texto-modelo
 * lêem daqui; o teste da orquestra (d17) chumba um segundo número.
 */
export type DesdeDaMudanca = {
  semIvaCent: number;
  comIvaCent: number;
  /** O «desde» diz-se sempre com a equipa de 2. */
  pessoas: 2;
  /** `true` com a lista vazia: é a referência, e diz-se como referência. */
  referencia: boolean;
  /**
   * d163: o mais barato é isento e a lista conta já com a fatura única (a partir de
   * 16-12-2026): o total não tem IVA nenhum — diz-se «isento de IVA» (`ivaDoIsento`).
   */
  faturaUnica?: boolean;
  /**
   * d157c: o mais barato é um parceiro isento de IVA — o total por hora tem só o
   * IVA da taxa. Diz-se pelo total («desde 40,92 € por hora com 2 pessoas (IVA
   * incluído)»): «40 € + IVA» seria falso.
   */
  isento?: boolean;
};

export function desdeDaMudanca(pp: PrecoPublicoDasMudancas | null | undefined): DesdeDaMudanca {
  if (pp && pp.tipo === "parceiros") {
    return {
      semIvaCent: pp.desde.semIvaCent,
      comIvaCent: pp.desde.comIvaCent,
      pessoas: 2,
      referencia: false,
      ...(pp.desde.isento ? { isento: true } : {}),
      ...(pp.desde.isento && pp.desde.faturaUnica ? { faturaUnica: true } : {}),
    };
  }
  return {
    semIvaCent: Math.round(PRECO_POR_HORA_DUAS_PESSOAS * 100),
    comIvaCent: Math.round(PRECO_POR_HORA_DUAS_PESSOAS_COM_IVA * 100),
    pessoas: 2,
    referencia: true,
  };
}

/**
 * O «desde» numa frase, com o IVA ao lado: «desde 45,00 € + IVA por hora (55,35 € com
 * IVA) com 2 pessoas»; com a lista vazia, «na referência, desde 40,00 € + IVA por hora
 * (49,20 € com IVA) com 2 pessoas».
 */
/** d157c: o que vai entre parênteses no «desde» de um parceiro isento — o total já tem o IVA (o da taxa). */
export const IVA_INCLUIDO_NO_DESDE = "IVA incluído";

/**
 * d163 (30-11-2026): a partir de 16-12-2026 um parceiro isento fatura o total sem IVA
 * nenhum (a CLYON fatura-lhe a taxa sem IVA) — o «desde» dele diz «isento de IVA».
 */
export const ISENTO_NO_DESDE = "isento de IVA";

/** O que vai entre parênteses no «desde» de um isento: «IVA incluído», ou «isento de IVA» na fatura única. */
export function ivaDoIsento(v: { faturaUnica?: boolean } | null | undefined): string {
  return v?.faturaUnica ? ISENTO_NO_DESDE : IVA_INCLUIDO_NO_DESDE;
}

export function desdeDaMudancaEmTexto(pp: PrecoPublicoDasMudancas | null | undefined): string {
  const d = desdeDaMudanca(pp);
  // d157c: o parceiro isento diz-se pelo total, com «(IVA incluído)» — nunca «X + IVA».
  if (d.isento) return `desde ${euros(d.comIvaCent / 100)} por hora com ${d.pessoas} pessoas (${ivaDoIsento(d)})`;
  const frase = `desde ${euros(d.semIvaCent / 100)} + IVA por hora (${euros(d.comIvaCent / 100)} com IVA) com ${d.pessoas} pessoas`;
  return d.referencia ? `na referência, ${frase}` : frase;
}

/** A deslocação numa frase (d209: só os km a mais pagam). */
export const DESLOCACAO_DA_MUDANCA =
  `O orçamento inclui a deslocação até ${RAIO_INCLUIDO_KM} km; acima, ${euros(PRECO_POR_KM_LONGE)} + IVA (${comIvaEscrito(PRECO_POR_KM_LONGE)} com IVA) por km a mais, ida e volta, mais portagens.`;

/**
 * A MESMA DESLOCAÇÃO, A MEIO DE UMA FRASE E PARA O MODELO — 10-11-2026 (d28).
 *
 * Uma FAQ de cidade dizia «acima de 50 km 1,30 € por km» escrito à mão, e o
 * aviso ao modelo dizia outra regra («percurso >30km: +30min», sem custo de
 * deslocação). Quem fala da distância de uma mudança lê uma destas — o teste
 * da orquestra chumba os números à mão.
 */
export const DESLOCACAO_DA_MUDANCA_CURTA =
  `deslocação incluída até ${RAIO_INCLUIDO_KM} km; acima, ${euros(PRECO_POR_KM_LONGE)} + IVA por cada km a mais, ida e volta`;
export const DESLOCACAO_DA_MUDANCA_PARA_O_MODELO =
  `até ${RAIO_INCLUIDO_KM} km incluída; acima, ${euros(PRECO_POR_KM_LONGE)} s/IVA (${comIvaEscrito(PRECO_POR_KM_LONGE)} c/IVA) por cada km a mais, ida e volta — (km − ${RAIO_INCLUIDO_KM}) × 2 × ${euros(PRECO_POR_KM_LONGE)} —, mais portagens`;

/** O mínimo de uma mudança sem extras: as horas mínimas da equipa, sem IVA. */
export const MINIMO_DA_MUDANCA = PRECO_POR_HORA * MINIMO_DE_HORAS;

/*
 * O MÍNIMO DIZ-SE SEMPRE COM AS PESSOAS — 17-11-2026 (d63, o CEO e o dono). Um
 * «mínimo 120 €» sozinho lia-se como o de qualquer mudança, e o motor, com a
 * equipa de 3, nunca cobra menos de `MINIMO_DA_MUDANCA`. As duas equipas, sempre
 * juntas: «mínimo 2 horas: 116 € + IVA com 2 pessoas, 130 € + IVA com 3» (d192, d209).
 */
/** O mínimo com 2 pessoas (motorista e 1 ajudante), sem IVA. */
export const MINIMO_DA_MUDANCA_DUAS_PESSOAS = PRECO_POR_HORA_DUAS_PESSOAS * MINIMO_DE_HORAS;

/** «116 €», «142,68 €» — sem os cêntimos quando são zero. */
const eurosDoMinimo = (v: number) => (Number.isInteger(arred(v)) ? `${arred(v)} €` : euros(arred(v)));

/** «mínimo 2 horas: 116 € + IVA com 2 pessoas, 130 € + IVA com 3» — onde não se mostra o com IVA. */
export const MINIMO_DA_MUDANCA_EM_TEXTO =
  `mínimo ${MINIMO_DE_HORAS} horas: ${eurosDoMinimo(MINIMO_DA_MUDANCA_DUAS_PESSOAS)} + IVA com 2 pessoas, ` +
  `${eurosDoMinimo(MINIMO_DA_MUDANCA)} + IVA com ${PESSOAS_NA_EQUIPA}`;

/** «mínimo 2 horas: 116 € + IVA (142,68 € com IVA) com 2 pessoas, 130 € + IVA (159,90 € com IVA) com 3» — onde se mostra preço. */
export const MINIMO_DA_MUDANCA_COM_IVA_EM_TEXTO =
  `mínimo ${MINIMO_DE_HORAS} horas: ${eurosDoMinimo(MINIMO_DA_MUDANCA_DUAS_PESSOAS)} + IVA (${eurosDoMinimo(MINIMO_DA_MUDANCA_DUAS_PESSOAS * (1 + TAXA_IVA))} com IVA) com 2 pessoas, ` +
  `${eurosDoMinimo(MINIMO_DA_MUDANCA)} + IVA (${eurosDoMinimo(MINIMO_DA_MUDANCA * (1 + TAXA_IVA))} com IVA) com ${PESSOAS_NA_EQUIPA}`;

/*
 * OS TEXTOS DO PREÇO DA HORA SAÍRAM DAQUI — 11-11-2026. Desde 10–11-11 as
 * mudanças são ao preço de cada parceiro: o «desde», a referência, os títulos,
 * os dados estruturados e o aviso ao modelo estão em
 * `preco-publico-das-mudancas.ts`. Esta tabela fica como REFERÊNCIA (quando
 * não há parceiros na lista) e para o motor que estima.
 */

/** O que pesa numa mudança, sem números: as horas e a tarifa do parceiro. */
export const EXTRAS_DA_MUDANCA =
  "Andares sem elevador pesam nas horas; desmontar e montar móveis conta-se à parte, peça a peça; os km e o material de embalamento " +
  "são os da tarifa do parceiro escolhido.";

/**
 * Uma linha da tabela: o que é, o valor sem IVA e, quando há número, o mesmo
 * com IVA — que vai por baixo, em letra pequena.
 */
export type LinhaDaTabelaDasMudancas = [oQue: string, semIva: string, comIva?: string];

/**
 * A tabela toda, em linhas, para o site e para quem a pedir. Sem IVA, e cada
 * número com o com IVA ao lado desde 31-10-2026 — a tabela de /mudancas dizia
 * «Valores sem IVA (23 %)» por baixo de números nus.
 */
export function tabelaEmLinhas(): Array<{ titulo: string; linhas: LinhaDaTabelaDasMudancas[] }> {
  return [
    {
      titulo: "Mão de obra e viatura",
      linhas: [
        ["Carrinha + motorista + 1 ajudante (2 pessoas)", `${euros(PRECO_POR_HORA_DUAS_PESSOAS)} / hora`, `${comIvaEscrito(PRECO_POR_HORA_DUAS_PESSOAS)} / hora com IVA`],
        ["Carrinha + motorista + 2 ajudantes (3 pessoas)", `${euros(PRECO_POR_HORA)} / hora`, `${comIvaEscrito(PRECO_POR_HORA)} / hora com IVA`],
        ["Cada pessoa a mais", `+${euros(PRECO_POR_PESSOA_A_MAIS_SEM_IVA)} / hora`, `+${comIvaEscrito(PRECO_POR_PESSOA_A_MAIS_SEM_IVA)} / hora com IVA`],
        ["Mínimo", `${MINIMO_DE_HORAS} horas`],
        // d132b (26-11-2026): já não soma horas — conta à parte, pela tabela da montagem.
        ["Desmontagem e montagem de móveis", "à parte, peça a peça, pela tabela da montagem"],
      ],
    },
    {
      titulo: "Deslocação",
      linhas: [
        [`Mudanças locais (até ${RAIO_INCLUIDO_KM} km)`, "incluída na tarifa horária"],
        [
          `Longas distâncias (mais de ${RAIO_INCLUIDO_KM} km)`,
          `${euros(PRECO_POR_KM_LONGE)} por cada km a mais, ida e volta, mais portagens`,
          `${comIvaEscrito(PRECO_POR_KM_LONGE)} / km a mais com IVA`,
        ],
      ],
    },
    {
      titulo: "Acessos",
      linhas: [
        [
          "Cada andar sem elevador",
          `${euros(POR_ANDAR_SEM_ELEVADOR_POR_PESSOA)} por pessoa (${euros(POR_ANDAR_SEM_ELEVADOR)} a equipa)`,
          `${comIvaEscrito(POR_ANDAR_SEM_ELEVADOR_POR_PESSOA)} por pessoa (${comIvaEscrito(POR_ANDAR_SEM_ELEVADOR)} a equipa) com IVA`,
        ],
        [
          "Elevador exterior (andares altos sem elevador)",
          `${euros(ELEVADOR_EXTERIOR)} / serviço`,
          `${comIvaEscrito(ELEVADOR_EXTERIOR)} / serviço com IVA`,
        ],
      ],
    },
    {
      titulo: "Materiais de embalamento",
      linhas: MATERIAIS.map(
        (m): LinhaDaTabelaDasMudancas => [m.nome, `${euros(m.preco)} / ${m.unidade}`, `${comIvaEscrito(m.preco)} / ${m.unidade} com IVA`],
      ),
    },
  ];
}

/* ── A REFERÊNCIA DE UMA CASA, COM A PROTEÇÃO — 11-11-2026 ──────────────── */

/** «310,00–410,00 € + IVA (381,30–504,30 € com IVA)» — o sem IVA nunca sozinho. */
export function faixaDaMudancaEmTexto(deSemIva: number, ateSemIva: number): string {
  return `${eurosDeA(deSemIva, ateSemIva)} + IVA (${eurosDeA(arred(deSemIva * (1 + TAXA_IVA)), arred(ateSemIva * (1 + TAXA_IVA)))} com IVA)`;
}

/** A estimativa de referência de uma casa (equipa de 3, com a proteção, sem andares nem km). */
export function referenciaDaCasa(t: Tipologia, desmontagem = false): OrcamentoDaMudanca {
  return orcamentoDaMudanca({ tipologia: t, desmontagem, protecao: true });
}
