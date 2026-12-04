/**
 * As comissões da CLYON, num sítio só.
 *
 * Estavam prestes a ficar espalhadas por três ficheiros — o email ao
 * profissional, a página dele e o cálculo do pagamento — e três cópias de uma
 * percentagem é a forma mais rápida de um dia o cliente ver 6 % e a fatura
 * dizer outra coisa.
 *
 * Decidido em 16-08-2026. Não confundir com as da app, que são outras (5 % de
 * reserva ao cliente e 10 % de aceitação ao profissional, com o preço fechado
 * pela CLYON). A divergência é deliberada: testa-se o modelo novo no site
 * antes de lhe tocar na app.
 *
 * TROCADAS EM 07-09-2026. Estavam ao contrário — 6 % ao cliente e 5 % ao
 * profissional — e o dono do negócio corrigiu: "são 6% dos pros e 5% do
 * cliente". O total continua 11 %; o que muda é de que lado sai cada parte.
 * Como todos os ecrãs, emails e mensagens leem estas duas constantes, a troca
 * é aqui e só aqui; os testes em `taxas-plataforma.test.ts` têm os números.
 *
 * O IVA ENTRA — e desde 22-09-2026 é UM SÓ.
 *
 * Dizia aqui que "o IVA não entra nisto", e era verdade a meias. "O cliente
 * pagou 107,52 mas a factura é de apenas 103,32": os 4,20 € de taxa eram
 * somados a seco, sem imposto e sem documento nenhum, em todos os trabalhos
 * desde sempre.
 *
 * Houve depois uma fase de DUAS facturas — a do profissional pelo serviço,
 * com o imposto do regime dele, e a da CLYON pela taxa. Acabou quando uma
 * EMPRESA PARCEIRA passou a facturar tudo ao cliente (a CLYON está isenta
 * pelo artigo 53.º e não pode liquidar imposto — ver `ENTIDADE_QUE_FACTURA`
 * em `entidade-que-factura.ts`):
 *
 *   parceira → cliente:   serviço + taxa, mais 23 % se ele quiser factura
 *   CLYON    → profissional: a comissão de `TAXA_PROFISSIONAL`
 *
 * Ver `contaDoCliente` em baixo.
 */

/**
 * AS TAXAS DE ORIGEM — e porque é que elas continuam a ser constantes.
 *
 * A partir de 15-09-2026 a taxa pode ser mudada no backoffice. Estas duas
 * deixaram de ser "a taxa" e passaram a ser outra coisa: o que valia ANTES de
 * alguém poder mudá-la.
 *
 * Toda a negociação guarda as suas (ver `taxasDaNegociacao`). Uma que não
 * guarde nada é anterior a esta mudança — e o que ela valia era isto. Por isso
 * estes números não podem voltar a mexer-se: mudá-los reescreveria o que já
 * foi facturado.
 */
export const TAXA_CLIENTE = 0.05;
export const TAXA_PROFISSIONAL = 0.06;

/** As duas juntas, como elas viajam pelo código. */
export type Taxas = {
  /** Somada ao valor acordado, no que o cliente paga. */
  cliente: number;
  /** Descontada ao valor acordado, no que o profissional recebe. */
  profissional: number;
  /**
   * d163 (CEO e dono, 30-11-2026): a negociação é da FATURA ÚNICA — contratada a
   * partir de 16-12-2026 (`faturaUnicaDaNegociacao` em `novo-modelo.ts`). O
   * parceiro fatura ao cliente o total e a CLYON fatura-lhe a taxa, sem IVA
   * (`pagamento-directo.ts`). Viaja com as taxas porque é com elas que cada conta
   * se faz; ausente = as duas faturas de antes.
   */
  faturaUnica?: boolean;
  /**
   * d205 (CEO e dono, 03-12-2026): o trabalho do modelo de 15-11 marcado «Sem
   * fatura» nos Pagamentos (`negociacoes.semFactura`). O cliente paga o valor do
   * trabalho, sem IVA por cima; a taxa da plataforma sai dele com o IVA da taxa
   * POR DENTRO (taxa × 23/123), que continua a ser entregue ao Estado — diminui o
   * que fica à CLYON, nunca o que o parceiro recebe (`pagamento-directo.ts`).
   * Viaja com as taxas, como a fatura única; ausente = com fatura.
   */
  semFatura?: boolean;
};

export const TAXAS_DE_ORIGEM: Taxas = {
  cliente: TAXA_CLIENTE,
  profissional: TAXA_PROFISSIONAL,
};

/*
 * ── A FATURA ÚNICA — d163 (CEO e dono, 30-11-2026) ──────────────────────────
 *
 * Nos trabalhos CONTRATADOS a partir de 00:00 de 16-12-2026 em Lisboa, o
 * parceiro fatura ao cliente o total e a CLYON fatura-lhe a taxa, sem IVA
 * (`pagamento-directo.ts`; o resto em `novo-modelo.ts`, que reexporta isto).
 * Vive aqui porque `taxasDaNegociacao` responde por ela e este ficheiro não
 * importa nada (a app e as frases do pagamento lêem-no).
 *
 * SEM RELÓGIO ESCONDIDO (o guarda do relógio, d29): decide-se pelas datas da
 * negociação. Só uma negociação ainda por contratar precisa de saber o dia de
 * hoje — quem mostra uma proposta passa `agora` (`agoraDoModelo()` no servidor);
 * sem ele, conta a criação dela.
 */

/**
 * 00:00 de 16-12-2026 em Lisboa (= UTC em Dezembro, hora de Inverno).
 * d185 (CEO e dono, 01-12-2026): passou de 15-12 para 16-12 — o aviso P2B saiu a
 * 30-11 e 15-12 00:00 ficava a 14 d 13 h dele; os 15 dias contam por inteiro a 16-12.
 */
export const FATURA_UNICA_DESDE = new Date("2026-12-16T00:00:00Z");

const MESES_POR_EXTENSO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** Dezembro em Lisboa = UTC (hora de Inverno): o dia lê-se direito da data UTC. */
function diaDeLisboa(d: Date) {
  return { dia: d.getUTCDate(), mes: d.getUTCMonth(), ano: d.getUTCFullYear() };
}
const _desde = diaDeLisboa(FATURA_UNICA_DESDE);
const _ate = diaDeLisboa(new Date(FATURA_UNICA_DESDE.getTime() - 1));
const _dd = (n: number) => String(n).padStart(2, "0");

/** d185: as datas da fatura única nos textos saem TODAS daqui — nunca «16/12» escrito à mão. */
export const FATURA_UNICA_DESDE_POR_EXTENSO = `${_desde.dia} de ${MESES_POR_EXTENSO[_desde.mes]} de ${_desde.ano}`;
/** «16 de dezembro» */
export const FATURA_UNICA_DESDE_DIA_E_MES = `${_desde.dia} de ${MESES_POR_EXTENSO[_desde.mes]}`;
/** «16/12» */
export const FATURA_UNICA_DESDE_CURTA = `${_dd(_desde.dia)}/${_dd(_desde.mes + 1)}`;
/** O último dia das regras de 15-11 (a véspera): «15 de dezembro de 2026». */
export const CONTRATADOS_ATE_POR_EXTENSO = `${_ate.dia} de ${MESES_POR_EXTENSO[_ate.mes]} de ${_ate.ano}`;
/** «16/12» */
export const CONTRATADOS_ATE_CURTA = `${_dd(_ate.dia)}/${_dd(_ate.mes + 1)}`;

/** O que se contrata AGORA já é da fatura única? */
export function faturaUnicaEmVigor(agora: Date): boolean {
  return agora.getTime() >= FATURA_UNICA_DESDE.getTime();
}

/** O que é preciso saber de uma negociação para dizer se é da fatura única. */
export type NegociacaoParaAFatura = {
  /** Quando o cliente contratou (`negociacoes.contratadaEm`, gravada ao contratar desde 15-11). */
  contratadaEm?: unknown;
  /** O estado: «aberta» ou «aguarda_contratacao» ainda não foi contratada. */
  estado?: unknown;
  /** Trabalho CLYON: quando foi atribuído (não leva `contratadaEm`). */
  atribuidaEm?: unknown;
  /** Quando a negociação nasceu (`createdAt`; nalgumas leituras, `criadaEm`). */
  createdAt?: unknown;
  criadaEm?: unknown;
};

/** Uma data da base: um `Date`, ou o texto sem fuso que o MySQL devolve (em UTC). */
function dataDaBase(v: unknown): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v !== "string" || v.trim() === "") return null;
  const t = v.trim();
  const semFuso = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(t);
  const d = new Date(semFuso ? `${t.replace(" ", "T")}Z` : t);
  return Number.isNaN(d.getTime()) ? null : d;
}

function desdeOCorte(d: Date | null): boolean {
  return d != null && d.getTime() >= FATURA_UNICA_DESDE.getTime();
}

/**
 * ESTA NEGOCIAÇÃO É DA FATURA ÚNICA? — d163. A pergunta única.
 *
 *   · contratada (`contratadaEm`) → pela data do contrato: a partir de 16-12,
 *     sim; antes, não — fica como foi contratada, até ao fim;
 *   · ainda por contratar (aberta, à espera de contratar), ou sem negociação
 *     (`null`: um pedido novo, o simulador) → contrata-se agora: pelo `agora`
 *     dado; sem ele, pela criação da negociação (sem negociação, não);
 *   · contratada sem a data (um Trabalho CLYON, que não grava `contratadaEm`;
 *     ou uma leitura que não a traz) → pela atribuição ou, sem ela, pela criação
 *     da negociação: uma negociação nascida a partir de 16-12 só pode ter sido
 *     contratada depois. Sem data nenhuma, não — nunca se muda a conta de um
 *     trabalho por não se saber quando foi contratado.
 *
 * Antes de 16-12 nenhuma data da base passa do corte: nada muda até lá.
 */
export function faturaUnicaDaNegociacao(n: NegociacaoParaAFatura | null | undefined, agora?: Date): boolean {
  if (agora && !faturaUnicaEmVigor(agora)) return false;
  if (n == null) return agora != null;
  const contratada = dataDaBase(n.contratadaEm);
  if (contratada) return desdeOCorte(contratada);
  if (n.estado === "aberta" || n.estado === "aguarda_contratacao") {
    return agora != null ? true : desdeOCorte(dataDaBase(n.createdAt) ?? dataDaBase(n.criadaEm));
  }
  return desdeOCorte(dataDaBase(n.atribuidaEm) ?? dataDaBase(n.createdAt) ?? dataDaBase(n.criadaEm));
}

/** Nenhuma taxa passa daqui. Uma gralha de 0,06 para 6 não pode chegar à conta. */
export const TAXA_MAXIMA = 0.5;

/**
 * Uma percentagem que se pode usar numa conta de dinheiro — ou nada.
 *
 * ⚠️ O TEXTO VAZIO TEM DE SAIR ANTES DA CONVERSÃO. `Number("")` é zero, e zero
 * é uma taxa legítima: uma coluna vazia virava uma comissão de 0 % em
 * silêncio, sem erro nenhum, e a CLYON deixava de ganhar no trabalho sem
 * ninguém perceber porquê. Foi um teste que o apanhou, não a leitura do
 * código.
 */
function taxaValida(v: unknown): number | null {
  if (typeof v === "string" && v.trim() === "") return null;
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  if (!Number.isFinite(n) || n < 0 || n > TAXA_MAXIMA) return null;
  return n;
}

/**
 * AS TAXAS DE UMA NEGOCIAÇÃO — as que ELA guardou, e não as de hoje.
 *
 * Esta função é a razão de ser da mudança toda. Até 15-09-2026 não havia
 * coluna nenhuma de taxa: todos os números de dinheiro eram calculados ao vivo
 * a partir das constantes — a carteira do profissional, o total do cliente, e
 * até os trabalhos JÁ PAGOS. Mudar a percentagem reescrevia o passado inteiro:
 * o total ganho de cada profissional, o que cada cliente pagou, e os números
 * que já tinham ido em factura.
 *
 * A taxa fica presa quando a negociação NASCE — quando o pedido chega ao
 * profissional — e nunca mais muda. Assim nenhum número que alguém já viu pode
 * mudar: nem a proposta que o cliente recebeu no WhatsApp, nem a carteira, nem
 * uma factura. Uma taxa nova só se aplica a pedidos distribuídos a partir daí.
 *
 * Sem coluna gravada, são as de origem: a linha é anterior a isto existir.
 * Um valor fora do sítio também cai para as de origem — uma conta de dinheiro
 * nunca pode ser feita com um número que não se percebe.
 */
export function taxasDaNegociacao(
  linha: ({ taxaCliente?: unknown; taxaProfissional?: unknown } & NegociacaoParaAFatura) | null | undefined,
  /**
   * d163: o dia de hoje, só para uma negociação ainda por contratar (uma proposta
   * à vista: `agoraDoModelo()` no servidor). Sem ele, decidem as datas dela.
   */
  agora?: Date,
): Taxas {
  const taxas: Taxas = {
    cliente: taxaValida(linha?.taxaCliente) ?? TAXA_CLIENTE,
    profissional: taxaValida(linha?.taxaProfissional) ?? TAXA_PROFISSIONAL,
  };
  /*
   * d163: a fatura única, pela data do contrato (ou, por contratar, pelo `agora`).
   * Só se põe quando é verdade: antes de 16-12 as taxas saem iguais às de sempre.
   */
  if (linha && faturaUnicaDaNegociacao(linha, agora)) taxas.faturaUnica = true;
  return taxas;
}

/**
 * AS TAXAS DE UM TRABALHO DO MODELO DE 15-11 MARCADO «SEM FATURA» — d205.
 * `marca` é a da negociação (`negociacoes.semFactura`: 1, ou `true`). Põe-se
 * só nas contas do modelo de 15-11 (`contaDoPagamentoDirecto`); as do modelo
 * antigo seguem `sem-factura.ts` e nunca a levam.
 */
export function comSemFatura<T extends Taxas>(taxas: T, marca: unknown): T {
  return marca === true || Number(marca) === 1 ? { ...taxas, semFatura: true } : taxas;
}

/**
 * AS TAXAS DE UMA CONTA QUE AINDA NÃO TEM NEGOCIAÇÃO — d163. Um exemplo, o
 * simulador, uma estimativa, uma regra congelada: o que se contratar a partir
 * daqui contrata-se agora, e a fatura única vale se já estiver em vigor.
 */
export function comAFaturaDeAgora(taxas: Taxas, agora: Date): Taxas {
  if (!faturaUnicaEmVigor(agora)) return taxas;
  return { ...taxas, faturaUnica: true };
}

function aosCentimos(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** O que a CLYON fica, sobre o valor acordado. */
export const TAXA_TOTAL = TAXA_CLIENTE + TAXA_PROFISSIONAL;

/**
 * A TAXA DAS MUDANÇAS PELA LISTA DE PARCEIROS — na fonte única desde
 * 11-11-2026 (d7). Vivia em `conta-da-mudanca.ts`, fora do que a orquestra
 * vigia, e a ajuda do parceiro só dizia a taxa das negociações.
 *
 * Numa mudança em que o cliente escolhe o parceiro na lista, a taxa conta-se
 * só sobre as HORAS e os KM, e sai do preço do parceiro; o material não leva
 * taxa. O valor é o de 10-11-2026 e não mudou com a mudança de casa. Cada
 * pedido guarda as regras do dia em que foi escolhido (a tarifa congelada).
 *
 * Uma mudança que chega sem lista (pela Mesa) segue a taxa das negociações.
 */
export const TAXA_DAS_MUDANCAS = 0.1;

/** «10 %» — a taxa das mudanças pela lista, escrita. */
export const TAXA_DAS_MUDANCAS_EM_PONTOS = `${String(Math.round(TAXA_DAS_MUDANCAS * 10000) / 100).replace(".", ",")} %`;

/**
 * A FRASE DA TAXA DAS MUDANÇAS, para o parceiro — a mesma na ajuda, no «Como
 * funciona» e nas páginas /profissionais e /quero-ser-parceiro.
 */
export const TAXA_DAS_MUDANCAS_EM_FRASE =
  `Nas mudanças em que o cliente o escolhe na lista de parceiros, pelos seus preços, a taxa da plataforma é de ${TAXA_DAS_MUDANCAS_EM_PONTOS} ` +
  "e conta só sobre as horas e os km; o material que fornecer não leva taxa.";

/**
 * A mesma regra, sem o número — para quem não lê a taxa em vigor (a lista de
 * perguntas que a app CLYON Pro traz consigo): um número dentro de uma app
 * instalada fica para trás no dia em que a taxa mudar. O número vê-o no ecrã
 * «Preços das mudanças», que o lê do servidor.
 */
export const TAXA_DAS_MUDANCAS_SEM_NUMERO =
  "Nas mudanças em que o cliente o escolhe na lista de parceiros, pelos seus preços, a taxa da plataforma conta só sobre as horas e os km " +
  "(vê-a no ecrã dos seus preços das mudanças); o material que fornecer não leva taxa.";

/**
 * A mesma regra, sem número, para quem ainda não é parceiro (d216): a página
 * /quero-ser-parceiro e a Vitória a falar com candidatos. As percentagens só se
 * mostram ao parceiro, no pedido que lhe é oferecido ou atribuído.
 */
export const TAXA_DAS_MUDANCAS_PARA_CANDIDATOS =
  "Nas mudanças em que o cliente o escolhe na lista de parceiros, pelos seus preços, a taxa da plataforma conta só sobre as horas e os km; " +
  "o material que fornecer não leva taxa.";

/**
 * IVA à taxa normal portuguesa.
 *
 * Aplica-se a todos os trabalhos, e desde 22-09-2026 sem ressalva nenhuma.
 *
 * Houve aqui um aviso longo e havia razão para ele: enquanto era o profissional
 * a facturar o serviço, o imposto era do regime DELE, e mostrar 23 % a quem
 * contratava um isento do artigo 53.º era anunciar-lhe um imposto que ninguém
 * podia entregar ao Estado. Chegou a corrigir-se por perfil, como o aviso
 * sugeria.
 *
 * Deixou de se pôr quando a facturação passou para uma empresa parceira no
 * regime normal: o imposto de uma factura é o de quem a emite, e quem a emite
 * é sempre a mesma. Ver `ENTIDADE_QUE_FACTURA`.
 */
export const TAXA_IVA = 0.23;

/**
 * TODOS OS VALORES NEGOCIADOS SÃO SEM IVA. O imposto SOMA-SE.
 *
 * "Temos de deixar claro que todos os valores praticados são sem IVA,
 * principalmente para os clientes." — decisão de 29-08-2026.
 *
 * Até aqui era ao contrário: os 350 € acordados eram tratados como já
 * incluindo imposto e decompunham-se em 284,55 + 65,45. Agora 350 € são a
 * base, e o IVA acresce.
 *
 * ISTO MUDA O QUE O CLIENTE PAGA, e não é pouco: sobre 350 € acordados com um
 * profissional no regime normal, o total sobe de 371,00 € para 451,50 €. A
 * mudança foi pedida sabendo disso.
 *
 * ⚠️ FICA UM PONTO POR RESOLVER, e é melhor estar escrito do que esquecido: a
 * lei portuguesa (DL 138/90) obriga a mostrar ao CONSUMIDOR o preço final, com
 * imposto incluído. "Sem IVA" é a convenção entre empresas. O que o código faz
 * — e é o que o torna defensável — é mostrar sempre o TOTAL ao cliente, com a
 * decomposição por baixo: ele nunca vê só a base.
 */
export type RegimeIva = "isento" | "normal";

export function regimeDeIva(v: unknown): RegimeIva {
  return v === "normal" ? "normal" : "isento";
}

/**
 * A FACTURA AO CLIENTE LEVA IVA — porque quem a emite está no regime normal.
 *
 * Chamava-se `CLYON_LIQUIDA_IVA`, e o nome era falso: a CLYON está na isenção
 * do artigo 53.º e não liquida imposto nenhum. Quem emite a factura, e por
 * isso quem liquida os 23 %, é a `ENTIDADE_QUE_FACTURA` de
 * `entidade-que-factura.ts` — uma empresa parceira.
 *
 * "Esqueça isso: quem vai facturar será uma empresa parceira." —
 * 22-09-2026.
 *
 * Constante e não um `true` escondido na conta: o regime de quem factura é
 * uma coisa do mundo, muda com a empresa e não com o código, e no dia em que
 * mudar há um sítio para o dizer. Ver `contaDoCliente`.
 */
export const A_FACTURA_LEVA_IVA = true;

export type ContaDoCliente = {
  /** O valor acordado com o profissional, sem imposto. */
  servico: number;
  /**
   * O IMPOSTO DA FACTURA: 23 % sobre o serviço mais a taxa.
   *
   * Uma linha só, porque é uma factura só. Era calculado em duas parcelas, por
   * vendedor, e a razão disso está na nota do `TAXA_IVA` aqui em cima.
   */
  iva: number;
  /** A taxa da CLYON ao cliente: `TAXA_CLIENTE` sobre o serviço. */
  taxa: number;
  /** O acréscimo fixo da CLYON (o «pagar depois»), em euros e sem IVA. Zero quase sempre. */
  acrescimo: number;
  /**
   * SÓ A PARTE DO IMPOSTO QUE CORRESPONDE À TAXA DA CLYON.
   *
   * Existe para o trabalho pago em dinheiro ao profissional, onde o serviço
   * não passa pela CLYON e ela só pode facturar o que é dela. Em tudo o resto
   * quem manda é o `iva`, que é o imposto da factura inteira.
   *
   * Não há `ivaDoServico`: essa separação servia duas facturas de duas
   * empresas, e desde 22-09-2026 a factura é uma só.
   */
  ivaDaTaxa: number;
  /**
   * O SERVIÇO MAIS A TAXA, SEM IMPOSTO — e é ESTE o número que se lhe diz.
   *
   * "Vamos apresentar os valores sempre sem IVA, caso o cliente deseje
   * factura são mais 23 %, deixamos isso claro apenas." — 17-09-2026.
   *
   * Veio de um caso concreto: um cliente que não queria factura leu uma conta
   * cheia de linhas, não percebeu qual era o número dele, e acabou a pagar ao
   * profissional os 280 € dele — sem os 14 € da nossa taxa. Uma conta com
   * quatro linhas e um total que ninguém pediu não é transparência: é ruído,
   * e o ruído sai caro a quem o escreve.
   *
   * NÃO SUBSTITUI `total`. O imposto continua calculado, por vendedor e como
   * sempre — só deixa de ser o número grande, e passa a ser a linha que diz o
   * que acresce a quem quiser factura.
   */
  semIva: number;
  /** O que sai da carteira dele COM FACTURA: serviço + taxa + imposto. */
  total: number;
  /** Se há linha de imposto para mostrar. */
  temIva: boolean;
};

/**
 * A conta inteira do cliente, num sítio só.
 *
 * Existe para que ninguém volte a somar isto à mão. Havia três sítios a
 * multiplicar por 1,06 e um quarto a decompor o IVA ao contrário — e quatro
 * cópias de uma conta de dinheiro são quatro números diferentes à espera de
 * acontecer.
 */
export function contaDoCliente(
  acordado: number,
  /*
   * O REGIME DO PROFISSIONAL SAIU DAQUI — 22-09-2026, e saiu em vez de ficar
   * a ser ignorado.
   *
   * "A CLYON vai emitir as facturas a partir de agora, então vamos ignorar os
   * pros." Um parâmetro que se recebe e não se usa é pior do que parâmetro
   * nenhum: quem o passa acredita que ele conta, e mais cedo ou mais tarde
   * alguém o volta a ligar por o ver ali. Tirado, o compilador aponta os
   * vinte sítios que o passavam e obriga a olhar para cada um.
   *
   * A coluna `providers.regimeIva` FICA, e o profissional continua a
   * declará-la: é a verdade fiscal dele, e é dela que depende a factura que
   * ele passa à CLYON. O que deixou de haver é caminho dela até ao que o
   * cliente paga.
   */
  /*
   * As da negociação, quando quem chama as tem. Sem elas, as de origem — que
   * é o certo para uma linha anterior a haver taxas guardadas, e o que mantém
   * compiláveis os sítios onde não há negociação nenhuma (uma simulação, um
   * texto de ajuda).
   */
  taxas: Taxas = TAXAS_DE_ORIGEM,
  /**
   * UM ACRÉSCIMO FIXO DA CLYON, em euros e sem IVA — 21-09-2026.
   *
   * Nasceu para o «pagar depois da recolha» (+5 €) e é deliberadamente um
   * número em euros e não uma taxa: 5 € num trabalho de 30 € e 5 € num de
   * 900 € são os mesmos 5 €. Entra na base da CLYON — leva o IVA da CLYON por
   * cima, aparece na factura da CLYON — e NUNCA no valor acordado, onde o
   * profissional receberia 4,70 € de 5 € sem ninguém ter decidido isso.
   *
   * Por omissão zero, e com zero nenhum número desta função muda: é o que
   * mantém certos os quarenta totais escritos à mão nos testes. E é também o
   * perigo — um sítio que se esqueça de o passar não dá erro, dá outro número.
   * Ver `forma-de-pagamento.ts` e os testes que percorrem os chamadores.
   */
  acrescimo = 0,
): ContaDoCliente {
  const servico = aosCentimos(acordado);
  const taxa = aosCentimos(servico * taxas.cliente);
  const extra = aosCentimos(Number.isFinite(acrescimo) && acrescimo > 0 ? acrescimo : 0);

  /*
   * DOIS IMPOSTOS, DE DUAS EMPRESAS — 14-09-2026.
   *
   * "O cliente pagou 107,52 mas a factura é de apenas 103,32." Estava certo: a
   * taxa da CLYON era somada a seco, sem imposto e sem documento. O cliente
   * pagava 4,20 € que não apareciam em factura nenhuma, em todos os trabalhos
   * desde sempre.
   *
   * A CLYON passa a assumir as facturas, e a conta passa a ser valor + taxa +
   * IVA. O total dá o mesmo que somar tudo e aplicar 23 % no fim — o imposto é
   * proporcional — MAS NÃO SE PODE CALCULAR ASSIM:
   *
   * um profissional na isenção do artigo 53.º não liquida imposto nenhum. Com
   * uma conta feita no fim sobre a soma, ele levava 23 % sobre o serviço dele
   * — um imposto que não pode emitir e que ninguém pode entregar ao Estado.
   * Calcula-se por vendedor; só a APRESENTAÇÃO é que junta as duas linhas.
   */
  const semIva = aosCentimos(servico + taxa + extra);

  /*
   * UM IMPOSTO SÓ, SOBRE TUDO — 22-09-2026.
   *
   * "A CLYON vai emitir as facturas a partir de agora, então vamos ignorar os
   * pros: tudo deve ser a 23 % caso deseje factura." E, no mesmo dia: "quem
   * vai facturar será uma empresa parceira."
   *
   * Não é uma simplificação do ecrã, é o modelo a mudar de mãos. Quem factura
   * ao cliente é a CLYON, em nome próprio, pelo serviço inteiro — e o imposto
   * de uma factura é o de QUEM A EMITE. O regime do profissional passa a ser
   * assunto entre ele e a CLYON, e deixa de tocar no que o cliente paga.
   *
   * Era por isso que esta conta se fazia por vendedor: enquanto o profissional
   * facturava o serviço ao cliente, um profissional na isenção do artigo 53.º
   * não podia liquidar imposto nenhum, e pôr-lhe 23 % era cobrar ao cliente um
   * imposto que ninguém entregaria ao Estado. Com uma factura só, essa razão
   * desaparece — e o seu contrário passa a ser verdade: isentar parte de uma
   * factura dela seria não liquidar imposto que É devido.
   */
  const iva = A_FACTURA_LEVA_IVA ? aosCentimos(semIva * TAXA_IVA) : 0;

  /*
   * A PARTE DO IMPOSTO QUE É DA TAXA, e não do serviço.
   *
   * Sobrevive para um caso só: o trabalho pago em dinheiro ao profissional. Aí
   * o serviço não passa por nós e não se pode facturar — cobra-se a taxa e o
   * imposto dela. Ver `quantoACLYONCobra` em `eupago.ts`.
   *
   * Em tudo o resto quem manda é o `iva` de cima. Não há `ivaDoServico`: a
   * separação existia para duas facturas de duas empresas, e agora é uma.
   */
  const ivaDaTaxa = A_FACTURA_LEVA_IVA ? aosCentimos((taxa + extra) * TAXA_IVA) : 0;

  return {
    servico,
    iva,
    taxa,
    acrescimo: extra,
    ivaDaTaxa,
    semIva,
    total: aosCentimos(semIva + iva),
    temIva: iva > 0,
  };
}

/**
 * O serviço mais a taxa da CLYON, SEM IVA.
 *
 * Chamava-se `quantoOClientePaga`, e deixou de poder chamar-se: a partir do
 * momento em que o imposto acresce, esta conta já não é o que o cliente paga —
 * é a parte dela que não depende do regime do profissional. Um nome que mente
 * sobre dinheiro acaba numa factura errada, e por isso mudou.
 *
 * Para o que o cliente paga a sério, use `contaDoCliente`.
 */
export function servicoMaisTaxa(acordado: number, taxas: Taxas = TAXAS_DE_ORIGEM): number {
  return aosCentimos(acordado * (1 + taxas.cliente));
}

/**
 * O que o profissional recebe: acordado − `TAXA_PROFISSIONAL`.
 *
 * É este o número que se lhe mostra em todo o lado, incluindo no saldo cativo.
 * Nunca o bruto: mostrar 200 retidos e 188 disponíveis levantava a pergunta
 * "onde foram os 12 €", e a resposta certa é que nunca foram dele.
 *
 * SEM IVA, sempre. O imposto que ele liquida, quando liquida, é dele e vai
 * na factura dele ao cliente; não passa por esta conta.
 */
export function quantoOProfissionalRecebe(
  acordado: number,
  taxas: Taxas = TAXAS_DE_ORIGEM,
): number {
  return aosCentimos(acordado * (1 - taxas.profissional));
}

/**
 * O CONTRÁRIO DE `quantoOProfissionalRecebe` — d61, 16-11-2026: o valor acordado
 * para que o profissional receba `liquido` depois da taxa. É a conta do motor de
 * custos (custo-do-trabalho.ts): custo × (1 + margem) ÷ (1 − taxa). A taxa é a
 * que se passa, nunca um número escrito noutro sítio.
 */
export function acordadoParaReceber(liquido: number, taxas: Taxas = TAXAS_DE_ORIGEM): number {
  const parte = 1 - taxas.profissional;
  return aosCentimos(parte > 0 ? liquido / parte : liquido);
}

/** O que fica para a CLYON sobre um trabalho fechado. */
export function comissaoDaClyon(acordado: number, taxas: Taxas = TAXAS_DE_ORIGEM): number {
  return aosCentimos(servicoMaisTaxa(acordado, taxas) - quantoOProfissionalRecebe(acordado, taxas));
}
