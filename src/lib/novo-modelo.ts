/**
 * O MODELO DE 15-11-2026 — o cliente paga ao parceiro — d10 (CEO e dono,
 * 12-11-2026).
 *
 * O cliente paga o trabalho diretamente ao parceiro que contratou (transferência,
 * MB WAY ou dinheiro no local — escolhe o cliente). O parceiro passa à CLYON a
 * taxa da plataforma e o IVA dela, por referência Multibanco ou MB WAY do
 * euPago, uma por trabalho. Duas faturas por trabalho: a da taxa (emitida pela
 * empresa parceira da CLYON) e a do trabalho (emitida pelo parceiro).
 *
 * ESTE FICHEIRO É O SÍTIO ÚNICO DA DATA E DOS INTERRUPTORES. Nada do modelo novo
 * se decide noutro lado: as rotas, os ecrãs e as contas perguntam
 * `novoModeloEmVigor(agora)` e `eDoNovoModelo(negociacao, agora)`.
 *
 * ⚠️ ANTES DA DATA, NADA MUDA. Todas as funções daqui devolvem «modelo antigo»
 * enquanto `agora` for anterior a `NOVO_MODELO_DESDE`. É o que deixa o código
 * estar na main dias antes, inerte.
 *
 * Puro e sem importações de servidor: os ecrãs do cliente e do profissional
 * importam isto.
 */
import { inicioDoDiaEmLisboa, instanteDaBase } from "./hora-de-lisboa";
import { FATURA_UNICA_DESDE as FATURA_UNICA_DATA } from "./taxas-plataforma";

/**
 * A ENTRADA EM VIGOR — 00:00 de 15-11-2026 em Lisboa. Em Novembro Lisboa está em
 * UTC (hora de Inverno), por isso «Z» é a meia-noite de Lisboa.
 */
export const NOVO_MODELO_DESDE = new Date("2026-11-15T00:00:00Z");

/** Como os Termos a dizem. Um teste confere que bate com a data de cima. */
export const NOVO_MODELO_DESDE_POR_EXTENSO = "15 de novembro de 2026";

/**
 * A VERSÃO DOS TERMOS E DA PRIVACIDADE DO MODELO NOVO — d20 (CEO e dono,
 * 13-11-2026). Nasce da data única do modelo: a página mostra-a no topo, a caixa
 * de aceitação di-la, e é ela que se grava quando o parceiro aceita. Um teste
 * confere que as três são a mesma.
 *
 * d6 (CEO e dono, 23-11-2026): é uma constante PRÓPRIA, separada de
 * `NOVO_MODELO_DESDE` (que manda nas regras de 15-11). Quando o texto novo dos
 * Termos for publicado, muda-se aqui, com a data real da publicação, e todos
 * os parceiros voltam a aceitar; `NOVO_MODELO_DESDE` não se toca.
 */
export const VERSAO_DOS_TERMOS_ATUAL = "2026-11-30";

/** O nome de sempre: é a versão em vigor (d6, 23-11-2026: já não nasce de `NOVO_MODELO_DESDE`). */
export const VERSAO_DOS_TERMOS = VERSAO_DOS_TERMOS_ATUAL;

/**
 * Como a página e a caixa a dizem — d163 (CEO e dono, 30-11-2026): a versão
 * publicada a 30-11, com as regras da fatura única que valem a partir de
 * `FATURA_UNICA_DESDE` (16-12). Um teste confere que bate com a de cima.
 */
export const VERSAO_DOS_TERMOS_POR_EXTENSO = "30 de novembro de 2026";

/**
 * A VERSÃO DOS TERMOS DO MODELO DE 15-11 — a primeira que trouxe o regime de IVA
 * obrigatório. d163 (30-11-2026): a versão nova (30-11) não mexe no prazo do
 * regime (d6) — quem aceitou a de 15-11 OU uma posterior conta como «aceitou os
 * Termos» para `regimeDeIvaImpedeDesde`. As versões são datas ISO: comparam-se
 * como texto.
 */
export const VERSAO_DOS_TERMOS_DO_MODELO_DE_15_11 = "2026-11-15";

/** Aceitou a versão de 15-11 ou uma posterior? É o que conta para o prazo do regime de IVA (d6). */
export function aceitouTermosDoModeloDe15_11(versao: unknown): boolean {
  return typeof versao === "string" && /^\d{4}-\d{2}-\d{2}$/.test(versao) && versao >= VERSAO_DOS_TERMOS_DO_MODELO_DE_15_11;
}

/*
 * ── A FATURA ÚNICA — d163 (CEO e dono, 30-11-2026) ──────────────────────────
 *
 * Nos trabalhos CONTRATADOS a partir de 00:00 de 16-12-2026 em Lisboa:
 *
 *   1. o parceiro passa ao cliente UMA só fatura, pelo valor total da proposta
 *      (o trabalho e a taxa da plataforma), com IVA ou isenta, conforme o regime
 *      dele;
 *   2. a CLYON passa ao parceiro a fatura da taxa da plataforma, SEM IVA
 *      (isenta, art. 53.º do CIVA);
 *   3. o parceiro passa à CLYON só a taxa, sem IVA (a referência do euPago deixa
 *      de levar o IVA da taxa).
 *
 * O preço ao cliente: com IVA, (trabalho + taxa) × 1,23 — o de antes, a menos de
 * um cêntimo de arredondamento (o IVA passa a ser de uma fatura só); isento,
 * trabalho + taxa, sem IVA sobre a taxa. O que fica ao parceiro não muda.
 *
 * Os contratados antes ficam como estão, até ao fim. A data decide-se num sítio só
 * (`faturaUnicaDaNegociacao`, em `taxas-plataforma.ts`); a conta está em
 * `pagamento-directo.ts`, e as taxas de uma negociação levam a resposta
 * (`taxasDaNegociacao`).
 */

/*
 * A data e a pergunta vivem em `taxas-plataforma.ts` (que não importa nada — a
 * app e as frases do pagamento lêem-no) e saem daqui também, com o resto do modelo.
 */
export {
  FATURA_UNICA_DESDE,
  faturaUnicaEmVigor,
  faturaUnicaDaNegociacao,
  type NegociacaoParaAFatura,
  /** Como os Termos e os avisos a dizem — lidas da data (d185), nunca escritas à mão. */
  FATURA_UNICA_DESDE_POR_EXTENSO,
  FATURA_UNICA_DESDE_CURTA,
  CONTRATADOS_ATE_POR_EXTENSO,
  CONTRATADOS_ATE_CURTA,
} from "./taxas-plataforma";

/** O nome que os textos do Jurídico usam (exec-d10-juridico, §0). */
export const PAGAMENTO_AO_PARCEIRO_DESDE_POR_EXTENSO = NOVO_MODELO_DESDE_POR_EXTENSO;

/** A versão dos Termos de 15-11 por extenso — a das regras anteriores (d163). */
export const VERSAO_DOS_TERMOS_DE_15_11_POR_EXTENSO = NOVO_MODELO_DESDE_POR_EXTENSO;

/**
 * OS DIAS PARA PAGAR O VALOR EM ATRASO — decisão do dono (12-11-2026): 4 dias
 * sem pagar, e a conta fica em stand-by. Contam-se do fecho do trabalho (o mesmo
 * instante em que o valor nasce — `quandoLiberta` da carteira).
 */
export const DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO = 4;

/**
 * O FIM DO AVISO DO IBAN, DO MB WAY E DO REGIME DE IVA aos parceiros aprovados
 * antes de 15-11 — 7 dias de transição (dono, 12-11-2026). 23:59:59 de 22-11 em
 * Lisboa (= UTC em Novembro). Até lá avisa-se; depois, sem eles, não aceita
 * nem envia propostas. Os aprovados a partir de 15-11 precisam deles desde o
 * primeiro dia.
 */
export const IBAN_E_MBWAY_OBRIGATORIOS_ATE = new Date("2026-11-22T23:59:59Z");

/** Como os Termos o dizem. */
export const IBAN_E_MBWAY_OBRIGATORIOS_ATE_POR_EXTENSO = "22 de novembro de 2026";

/**
 * O QUE FICA E O QUE PASSA — d4 (CEO e dono, 18-11-2026). Uma só frase para o
 * valor que o parceiro vê no modelo de 15-11: a /profissionais, o email da
 * contraproposta, o painel e o que a app CLYON Pro lê pela rota diziam só
 * «a taxa», e o que passa à CLYON é a taxa da plataforma E o IVA dela. O teste
 * da orquestra chumba «passa(m) à CLYON» sem «IVA» no que o parceiro lê.
 */
export const FICA_CONSIGO = "fica consigo";
export const A_TAXA_E_O_IVA_DELA_PASSAM_A_CLYON = "a taxa da plataforma e o IVA dela passam à CLYON";
export const FICA_CONSIGO_E_PASSA_A_CLYON = `${FICA_CONSIGO}; ${A_TAXA_E_O_IVA_DELA_PASSAM_A_CLYON}`;

/** A mesma frase, a começar uma linha. */
export const FICA_CONSIGO_E_PASSA_A_CLYON_NO_INICIO =
  FICA_CONSIGO_E_PASSA_A_CLYON.charAt(0).toUpperCase() + FICA_CONSIGO_E_PASSA_A_CLYON.slice(1);

/**
 * A FATURA ÚNICA — d163 (CEO e dono, 30-11-2026). Nos trabalhos contratados a
 * partir de 16-12-2026 a CLYON fatura a taxa ao parceiro sem IVA (art. 53.º):
 * o que passa à CLYON é só a taxa. As frases de cima ficam para os contratados
 * antes; escolhe-se pela flag do trabalho (`fraseDoQueFicaEPassa`).
 */
export const SO_A_TAXA_PASSA_A_CLYON_SEM_IVA = "só a taxa da plataforma passa à CLYON, sem IVA";
export const FICA_CONSIGO_E_PASSA_SO_A_TAXA = `${FICA_CONSIGO}; ${SO_A_TAXA_PASSA_A_CLYON_SEM_IVA}`;
export const FICA_CONSIGO_E_PASSA_SO_A_TAXA_NO_INICIO =
  FICA_CONSIGO_E_PASSA_SO_A_TAXA.charAt(0).toUpperCase() + FICA_CONSIGO_E_PASSA_SO_A_TAXA.slice(1);

/** «Fica consigo; …» — a do trabalho: só a taxa, sem IVA, na fatura única; a taxa e o IVA dela antes. */
export function fraseDoQueFicaEPassa(faturaUnica: boolean, noInicio = false): string {
  if (faturaUnica) return noInicio ? FICA_CONSIGO_E_PASSA_SO_A_TAXA_NO_INICIO : FICA_CONSIGO_E_PASSA_SO_A_TAXA;
  return noInicio ? FICA_CONSIGO_E_PASSA_A_CLYON_NO_INICIO : FICA_CONSIGO_E_PASSA_A_CLYON;
}

/*
 * ── OS DOIS PRAZOS — d1 (CEO e dono, 18-11-2026) ─────────────────────────────
 *
 * Até aqui faltar qualquer um dos quatro (IBAN, titular, MB WAY, regime de IVA)
 * impedia a 23-11. Passam a ser dois prazos, cada um com a sua regra:
 *
 *   · O MEIO DE RECEBER — basta UM: o IBAN com o titular, OU o número MB WAY.
 *     Aos aprovados antes de 15-11, só aviso até `IBAN_E_MBWAY_OBRIGATORIOS_ATE`
 *     (22-11, 23:59:59 em Lisboa); a partir de 23-11, sem nenhum dos dois, não
 *     aceita nem envia propostas. Os aprovados depois de 15-11, desde o início.
 *   · O REGIME DE IVA — só aviso, para todos, até `REGIME_DE_IVA_EM_AVISO_ATE`
 *     (15-12, 23:59:59 em Lisboa; d40); a partir de 16-12, com a fatura única, sem
 *     ele confirmado, não aceita nem envia propostas. Os aprovados desde 01-12
 *     entram já com a regra.
 *
 * As datas fazem-se em hora de Lisboa (`inicioDoDiaEmLisboa`), nunca no fuso de
 * quem corre o código.
 */

/** 00:00 de 23-11-2026 em Lisboa: a partir daqui, sem nenhum meio de receber, impede. */
export const MEIO_DE_RECEBER_OBRIGATORIO_DESDE = inicioDoDiaEmLisboa("2026-11-23");

/**
 * d40 (CEO e dono, 02-12-2026): o regime de IVA impede TODOS os parceiros no mesmo
 * instante da fatura única — 00:00 de 16-12-2026 em Lisboa (`FATURA_UNICA_DESDE`,
 * `taxas-plataforma.ts`). Já não há duas datas (uma para quem aceitou os Termos,
 * outra para quem não): o aviso saiu a 30-11 e os 15 dias do P2B contam por inteiro
 * a 16-12. Sem o regime confirmado, a partir daqui não aceita nem envia propostas.
 */
export const REGIME_DE_IVA_OBRIGATORIO_DESDE = FATURA_UNICA_DATA;

/** O último instante do aviso do regime, para todos: 23:59:59 de 15-12-2026 em Lisboa. */
export const REGIME_DE_IVA_EM_AVISO_ATE = new Date(REGIME_DE_IVA_OBRIGATORIO_DESDE.getTime() - 1000);

/**
 * Quem é aprovado a partir de 00:00 de 01-12-2026 (Lisboa) entra já com a regra:
 * precisa do regime de IVA confirmado desde o primeiro dia, como já precisa do
 * meio de receber (os aprovados antes têm o aviso até `REGIME_DE_IVA_EM_AVISO_ATE`).
 */
export const REGIME_DE_IVA_DESDE_O_PRIMEIRO_DIA_PARA_APROVADOS_DESDE = inicioDoDiaEmLisboa("2026-12-01");

/**
 * O PRAZO DO REGIME DE IVA — d6 (23-11-2026), unificado na d40 (02-12-2026).
 *
 * O P2B (Regulamento 2019/1150) pede 15 dias de aviso. O aviso real saiu a 30-11
 * (`AVISO_DO_REGIME_DE_IVA_ENVIADO_EM`), por isso o bloqueio vale para todos a
 * partir de `REGIME_DE_IVA_OBRIGATORIO_DESDE` (16-12) — e nunca antes de aviso + 15 dias.
 */
export const DIAS_DE_AVISO_DO_REGIME_DE_IVA = 15;

/**
 * O INSTANTE em que o aviso real foi enviado aos parceiros: 30-11-2026, 11h (UTC =
 * Lisboa em Novembro). Só o dia importa; 15-12 00:00 ficava a 14 d 13 h dele.
 */
export const AVISO_DO_REGIME_DE_IVA_ENVIADO_EM: Date = new Date("2026-11-30T11:00:00Z");

/** A partir de quando o regime de IVA em falta impede QUALQUER parceiro (a mesma para todos). */
export function regimeDeIvaImpedeDesde(avisoEnviadoEm: Date = AVISO_DO_REGIME_DE_IVA_ENVIADO_EM): Date {
  const depoisDosDias = avisoEnviadoEm.getTime() + DIAS_DE_AVISO_DO_REGIME_DE_IVA * 24 * 3600 * 1000;
  return new Date(Math.max(REGIME_DE_IVA_OBRIGATORIO_DESDE.getTime(), depoisDosDias));
}

/** Como o aviso o diz. Um teste confere que bate com a data de cima. */
export const REGIME_DE_IVA_EM_AVISO_ATE_POR_EXTENSO = "15 de dezembro de 2026";

/*
 * ── AS TRÊS PERGUNTAS AINDA SEM RESPOSTA DO DONO — interruptores ─────────────
 *
 * Postos como o CEO propôs (ordem d10, 12-11-2026). Mudar uma resposta é mudar
 * UMA linha daqui, e os testes de `novo-modelo.test.ts` provam os dois lados.
 */

/**
 * (1) O CORTE. Que trabalhos de antes de 15-11 seguem o modelo antigo?
 *
 *   · "ja_pago_a_clyon" (o do CEO) — só os que o cliente JÁ PAGOU à CLYON (a caução,
 *     ou o valor inteiro, pela plataforma). Contratados mas sem nada pago entram
 *     no modelo novo a 15-11.
 *   · "data_de_contratacao" (a variante A do Jurídico) — tudo o que foi
 *     contratado antes de 15-11 segue o antigo até ao fim.
 *
 * Nas duas, um trabalho que já FECHOU antes de 15-11 (o valor do profissional à
 * CLYON já nasceu) fica no antigo: ninguém vê mudar um número que já nasceu.
 */
export type CorteDoModelo = "ja_pago_a_clyon" | "data_de_contratacao";
export const CORTE_DO_MODELO: CorteDoModelo = "ja_pago_a_clyon";

/**
 * (2) Os Trabalhos CLYON (valor fixo, a CLYON combina com o cliente) ficam no modelo antigo.
 *
 * d33 (CEO e dono, 15-11-2026, proposta A) e d54 (17-11-2026): os criados a partir de
 * `TRABALHOS_CLYON_NO_NOVO_MODELO_DESDE` passam ao modelo de 15-11; os de antes
 * seguem no antigo até ao fim. A regra é uma só — `trabalhoClyonDoModeloAntigo`
 * (em baixo), pela criação do pedido — e já a perguntam o portão do modelo
 * (`eDoNovoModelo` e as funções do servidor, que lêem a data da base), os
 * Pagamentos, as Carteiras, a carteira do profissional, o fecho, o acesso ao
 * pagamento, a vista da negociação, o aviso da proposta, a Vitória e a retenção.
 *
 * DESLIGADO desde 17-11-2026 (d54, CEO e dono): os Trabalhos CLYON criados a
 * partir de 15-11-2026 seguem o modelo novo — o cliente paga ao parceiro, e o
 * parceiro passa à CLYON a taxa (a referência nasce na confirmação). A página do
 * pedido mostra-lhes o bloco «Pagar a …» (`PagarAoParceiro`, que pergunta ao
 * servidor), as mensagens dizem «Paga ao parceiro», e o backoffice não gera
 * referências ao cliente. Os criados antes continuam no antigo, até ao fim.
 */
export const TRABALHOS_CLYON_NO_MODELO_ANTIGO = false;

/*
 * O interruptor como os testes o querem ver — d33. Os testes provam os dois
 * lados do corte com o interruptor desligado sem mudar a linha de cima
 * (`interruptorDosTrabalhosClyonParaOsTestes(false)`, e `null` no fim). Nada
 * fora dos testes o chama: em produção vale sempre a constante.
 */
let interruptorDosTestes: boolean | null = null;

/** Só para os testes: `false` simula o interruptor desligado; `null` volta à constante. */
export function interruptorDosTrabalhosClyonParaOsTestes(v: boolean | null): void {
  interruptorDosTestes = v;
}

/** Todos os Trabalhos CLYON ficam no antigo (o interruptor ligado)? */
export function trabalhosClyonTodosNoModeloAntigo(): boolean {
  return interruptorDosTestes ?? TRABALHOS_CLYON_NO_MODELO_ANTIGO;
}

/**
 * A CRIAÇÃO QUE PASSA UM TRABALHO CLYON AO MODELO DE 15-11 — d54 (17-11-2026):
 * 00:00 de 15-11-2026 em Lisboa (= UTC em Novembro, hora de Inverno), o mesmo
 * instante do modelo. Era 16-11 (d33).
 */
export const TRABALHOS_CLYON_NO_NOVO_MODELO_DESDE = NOVO_MODELO_DESDE;

/** Como os Termos a dizem: «a partir de …». Um teste confere que bate com a data. */
export const TRABALHOS_CLYON_NO_NOVO_MODELO_DESDE_POR_EXTENSO = "15 de novembro de 2026";

/** O último dia dos Trabalhos CLYON do modelo antigo, como os Termos o dizem: «registados até …». */
export const TRABALHOS_CLYON_NO_MODELO_ANTIGO_ATE_POR_EXTENSO = "14 de novembro de 2026";

/**
 * (3) O regime de IVA é obrigatório no perfil. Desde a d1 (18-11-2026) tem o seu
 * prazo: sem ele confirmado, até 30-11 (`REGIME_DE_IVA_EM_AVISO_ATE`) avisa-se,
 * o cliente vê «a confirmar» e a conta faz-se como com IVA; a partir de 01-12,
 * não aceita nem envia propostas.
 */
export const REGIME_DE_IVA_OBRIGATORIO = true;

/*
 * ── O RELÓGIO ───────────────────────────────────────────────────────────────
 *
 * As funções daqui recebem `agora` (os testes passam a data que querem). O
 * servidor passa `agoraDoModelo()` de `relogio-do-modelo.ts`, que aceita uma data
 * simulada fora da produção. Este ficheiro não lê o ambiente: a app CLYON Pro
 * partilha-o (só regras puras).
 */

/** O modelo novo já vale? */
export function novoModeloEmVigor(agora: Date = new Date()): boolean {
  return agora.getTime() >= NOVO_MODELO_DESDE.getTime();
}

function comoData(v: unknown): Date | null {
  if (v == null || v === "") return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** O que é preciso saber de uma negociação para dizer em que modelo está. */
export type NegociacaoParaOModelo = {
  /** Trabalho CLYON de valor fixo (`negociacoes.ofertaClyon`). */
  ofertaClyon?: unknown;
  /**
   * d33 — quando nasceu o PEDIDO (`simulatorOrders.createdAt`). Só conta num
   * Trabalho CLYON, e só com o interruptor desligado (`trabalhoClyonDoModeloAntigo`).
   */
  pedidoCriadoEm?: Date | string | null;
  /** Quando o cliente pagou à CLYON (a caução ou o total). `null` = nada pago. */
  clientePagouEm?: Date | string | null;
  /**
   * d58 — num Trabalho CLYON, quando o CLIENTE pagou à CLYON, SEJA QUAL FOR A DATA
   * (`clientePagouOTrabalhoClyon` de `taxa-a-passar-a-clyon.ts`). Com ela, o
   * Trabalho CLYON fica no antigo (`trabalhoClyonDoModeloAntigo`).
   */
  clientePagouAClyonEm?: Date | string | null;
  /** Quando ficou contratada (o «acordada»). Para a variante "data_de_contratacao". */
  contratadaEm?: Date | string | null;
  /** Quando o trabalho fechou (o valor do profissional à CLYON nasce aqui). */
  fechadoEm?: Date | string | null;
};

function eTrabalhoClyon(v: unknown): boolean {
  return v != null && v !== "" && v !== 0 && v !== "0";
}

/**
 * UM TRABALHO CLYON SEGUE O MODELO DE 15-11? — d33 (CEO e dono, 15-11-2026).
 *
 * Pela CRIAÇÃO do pedido do Trabalho CLYON (`simulatorOrders.createdAt`): criado
 * a partir de `TRABALHOS_CLYON_NO_NOVO_MODELO_DESDE` → modelo novo (o cliente
 * paga ao parceiro; a CLYON fatura a taxa do escalão); criado antes → modelo
 * antigo, até ao fim. É a data do PEDIDO, e não a de cada negociação: uma
 * negociação nova num Trabalho CLYON antigo (outro parceiro, o mesmo pedido)
 * não muda o que o cliente já aceitou.
 *
 * A data vem da base: um `Date` ou o texto sem fuso (`instanteDaBase`, lido em
 * UTC). Sem data, fica no ANTIGO — nunca se passa um trabalho ao modelo novo
 * por não se saber quando nasceu.
 */
export function trabalhoClyonNoNovoModelo(criadoEm: Date | string | null | undefined, agora: Date): boolean {
  if (!novoModeloEmVigor(agora)) return false;
  const criado = instanteDaBase(criadoEm ?? null);
  if (!criado) return false;
  return criado.getTime() >= TRABALHOS_CLYON_NO_NOVO_MODELO_DESDE.getTime();
}

/**
 * É UM TRABALHO CLYON DO MODELO ANTIGO (a CLYON recebe do cliente e paga ao
 * profissional)? — d33. A PERGUNTA ÚNICA de todos os sítios que antes decidiam
 * só por `ofertaClyon` (ou pelo `valorFixoClyon` do pedido): as contas do
 * backoffice, a carteira, o fecho, a vista do cliente, as mensagens e a Vitória.
 *
 * Não é Trabalho CLYON → `false`. Com o interruptor ligado, todo o Trabalho
 * CLYON é do antigo (como sempre foi). Desligado, só os criados antes do corte.
 */
export function trabalhoClyonDoModeloAntigo(
  n: {
    ofertaClyon?: unknown;
    valorFixoClyon?: unknown;
    pedidoCriadoEm?: Date | string | null;
    /**
     * d58 (CEO e dono, 17-11-2026): o cliente já pagou à CLYON (euPago, ou
     * transferência/numerário anotados como pagos à CLYON — nunca o que o
     * profissional pagou). O dinheiro está com a CLYON e é a CLYON que paga ao
     * profissional: fica no antigo, seja qual for a data. O #623 (criado a 15-11,
     * pago pelo cliente por MB WAY a 17-11) mostrava a conta do modelo novo.
     */
    clientePagouAClyonEm?: Date | string | null;
    /**
     * d122 (dono e CEO, 25-11-2026): o trabalho já andou — feito e confirmado,
     * ou a CLYON já pagou ao profissional. Um de antes do corte que já andou fica
     * no antigo, como foi.
     */
    confirmadoEm?: Date | string | null;
    pagoAoProfissionalEm?: Date | string | null;
  },
  agora: Date = new Date(),
): boolean {
  const clyon = eTrabalhoClyon(n.ofertaClyon) || (n.valorFixoClyon != null && n.valorFixoClyon !== "");
  if (!clyon) return false;
  if (trabalhosClyonTodosNoModeloAntigo()) return true;
  if (comoData(n.clientePagouAClyonEm) != null) return true;
  if (trabalhoClyonNoNovoModelo(n.pedidoCriadoEm, agora)) return false;
  /*
   * d122 (25-11-2026), o dono: «Ao parceiro». Num Trabalho CLYON o cliente paga
   * o valor todo, com IVA, diretamente ao parceiro, que fatura o trabalho e
   * passa à CLYON a taxa — o modelo de 15-11. Os de antes do corte que ainda
   * não foram pagos (nem à CLYON, nem ao profissional, nem confirmados) passam
   * a ele; os que já andaram ficam como foram. Antes do modelo em vigor, todos
   * no antigo.
   */
  if (!novoModeloEmVigor(agora)) return true;
  // Sem a data do pedido, fica no antigo — nunca se passa ao novo por não se saber quando nasceu.
  if (instanteDaBase(n.pedidoCriadoEm ?? null) == null) return true;
  /*
   * O QUE JÁ ANDOU CONTA-SE À DATA DA d122, E SÓ ATÉ ELA — 27-11-2026 (o #558).
   * Contava a qualquer hora: um Trabalho CLYON de antes do corte que estava no
   * modelo de 15-11 voltava ao antigo no instante em que era confirmado — a
   * carteira e a app Pro passavam a dizer «o cliente ainda não pagou» (por
   * receber, como se a CLYON lhe devesse), quando o cliente lhe tinha pago a
   * ele. «Como foi» é o que já tinha andado quando a regra mudou; depois disso,
   * confirmar ou fechar não muda o modelo.
   */
  return andouAntesDaD122(n.confirmadoEm) || andouAntesDaD122(n.pagoAoProfissionalEm);
}

/**
 * QUANDO A d122 ENTROU — 25-11-2026, 15h20 de Lisboa (fde0607c). Um Trabalho
 * CLYON de antes do corte que foi confirmado (ou pago ao profissional pela
 * CLYON) antes disto fica no antigo, como foi; depois, nunca muda por isso.
 */
export const TRABALHOS_CLYON_ANTIGOS_AO_PARCEIRO_DESDE = new Date("2026-11-25T14:20:00Z");

function andouAntesDaD122(v: Date | string | null | undefined): boolean {
  const d = instanteDaBase(v ?? null);
  return d != null && d.getTime() < TRABALHOS_CLYON_ANTIGOS_AO_PARCEIRO_DESDE.getTime();
}

/**
 * UM TRABALHO CLYON QUE SEGUE O MODELO DE 15-11, PELO PEDIDO — d54. Para o que
 * ainda não tem pagamentos para ler (a proposta ao cliente, a lista dos Trabalhos
 * CLYON): Trabalho CLYON, o modelo em vigor e criado a partir do corte. Onde há
 * uma negociação contratada, quem decide é o servidor com os pagamentos lidos
 * (`negociacaoNoNovoModelo`): um pago à CLYON antes de mudar fica no antigo.
 */
export function trabalhoClyonDoNovoModelo(
  n: {
    ofertaClyon?: unknown;
    valorFixoClyon?: unknown;
    pedidoCriadoEm?: Date | string | null;
    /** d58: o cliente pagou à CLYON — fica no antigo (`trabalhoClyonDoModeloAntigo`). */
    clientePagouAClyonEm?: Date | string | null;
    /** d122: o que já andou fica no antigo, como foi. */
    confirmadoEm?: Date | string | null;
    pagoAoProfissionalEm?: Date | string | null;
  },
  agora: Date = new Date(),
): boolean {
  const clyon = eTrabalhoClyon(n.ofertaClyon) || (n.valorFixoClyon != null && n.valorFixoClyon !== "");
  if (!clyon || !novoModeloEmVigor(agora)) return false;
  return !trabalhoClyonDoModeloAntigo(n, agora);
}

/**
 * ESTA NEGOCIAÇÃO SEGUE O MODELO NOVO?
 *
 * Antes da data, nunca. Depois, sim — menos: um Trabalho CLYON (pergunta 2);
 * um trabalho que o cliente já pagou à CLYON (pergunta 1, as duas variantes);
 * um contratado antes de 15-11 (só na variante "data_de_contratacao"); e um
 * trabalho que fechou antes de 15-11.
 */
export function eDoNovoModelo(n: NegociacaoParaOModelo, agora: Date = new Date()): boolean {
  if (!novoModeloEmVigor(agora)) return false;
  if (
    trabalhoClyonDoModeloAntigo(
      // d122: o trabalho que já fechou fica como foi.
      { ofertaClyon: n.ofertaClyon, pedidoCriadoEm: n.pedidoCriadoEm, clientePagouAClyonEm: n.clientePagouAClyonEm, confirmadoEm: n.fechadoEm },
      agora,
    )
  )
    return false;
  if (comoData(n.clientePagouEm) != null) return false;
  const fechado = comoData(n.fechadoEm);
  if (fechado && fechado.getTime() < NOVO_MODELO_DESDE.getTime()) return false;
  if (CORTE_DO_MODELO === "data_de_contratacao") {
    const contratada = comoData(n.contratadaEm);
    if (contratada && contratada.getTime() < NOVO_MODELO_DESDE.getTime()) return false;
  }
  return true;
}

/**
 * UM PEDIDO NOVO (ainda sem negociação) — o simulador, as páginas, a Vitória.
 * Vale o modelo de hoje: o que dali nascer nasce agora.
 */
export function pedidoNovoNoNovoModelo(agora: Date = new Date()): boolean {
  return novoModeloEmVigor(agora);
}
