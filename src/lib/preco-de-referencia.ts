import {
  ENTULHO_ATE_10_SACOS,
  ENTULHO_POR_VOLUME,
  ESVAZIAMENTO_POR_TIPOLOGIA,
  MINIMO_DE_SACOS,
  NOME_DO_TAMANHO,
  PECAS_EM_TEXTO,
  PRECOS,
  PRECO_DA_PRIMEIRA_GRANDE,
  PRECO_MAXIMO_DA_PECA,
  PRECO_POR_ITEM,
  PRECO_POR_SACO,
  RECOLHA_MINIMA_DOS_MOVEIS,
  RECOLHA_POR_ANDAR_COM_ELEVADOR,
  RECOLHA_POR_ANDAR_E_PECA_GRANDE,
  RECOLHA_POR_ANDAR_SEM_ELEVADOR,
  celulaDaManutencao,
  valorDasGrandes,
  eEsvaziamentoDeEspaco,
  estimativaDoEspaco,
  maisIva,
  notaDosMateriais,
  precoDaPeca,
  type PecaDeReferencia,
} from "./precos-publicos";
import {
  comIva,
  comOSuplemento,
  contaDosSacosEmTexto,
  euros,
  linhasDosAndares,
  referenciaDoEntulho,
  suplementoDosAndares,
  type AcessoDoEntulho,
  type ReferenciaDoEntulho,
  type SuplementoDosAndares,
  type UnidadeDoEntulho,
  type Valor,
} from "./quanto-custa";
import {
  HORAS_DA_DESMONTAGEM,
  MINIMO_DE_HORAS,
  PESSOAS_NA_EQUIPA,
  PRECO_POR_HORA,
  RAIO_INCLUIDO_KM,
  TIPOLOGIA_POR_EXTENSO,
  horasEscritas,
  desdeDaMudanca,
  IVA_INCLUIDO_NO_DESDE,
  acessoDificilNumaPonta,
  desmontagemSoPelaTabela,
  intervaloDeHorasEmTexto,
  orcamentoDaMudanca,
  pessoasParaACasa,
  type IntervaloDeHoras,
  type OrcamentoDaMudanca,
  type PedidoDeMudanca,
  type Tipologia,
} from "./tabela-das-mudancas";
import { PERGUNTAS_DO_ESPACO, acessoDificilDoEspaco } from "./perguntas-do-espaco";
import {
  COZINHA_SO_POR_ORCAMENTO,
  MINIMO_DA_MONTAGEM,
  OPERACOES_DA_MONTAGEM,
  contaDaMontagem,
  extraDaDesmontagem,
  lerPecasDaMontagem,
  lerRespostasDaMontagem,
  pecasEmTexto,
  rotuloDoExtraDaDesmontagem,
  type PecasDaMontagem,
  type RespostasDaMontagem,
} from "./tabela-da-montagem";
import {
  estimativaPelaLista,
  oQueOExemploLeva,
  precoPublicoConhecido,
  REFERENCIA_DA_MUDANCA,
  type PrecoPublicoDasMudancas,
} from "./preco-publico-das-mudancas";
import { faixaEmTexto } from "./lista-de-parceiros-da-mudanca";
import { horasDaMudanca } from "./lista-de-parceiros-da-mudanca";
import { referenciaEmTresLinhas, type PrecoEmTresLinhas } from "./preco-em-tres-linhas";
import { TAXA_IVA } from "./taxas-plataforma";
import { PESO_DO_SACO, SACOS_POR_CARGA, SACOS_POR_METRO_CUBICO, lerQuantidadeDeEntulho } from "./sacos-de-entulho";
import { eAoNivelDaRua } from "./res-do-chao";
import {
  CARGAS_DO_ENTULHO,
  QUANTO_TRABALHO,
  REPETICOES,
  TIPOS_DE_TRABALHO,
  ZONAS_EM_FRASE,
  inteiroDaResposta,
  lerAcesso,
  lerDesmontagem,
  lerEntulho,
  lerManutencao,
  lerRecheio,
  lerTipologiaDoEsvaziamento,
  localidadeServida,
  nomeDaOpcao,
  numeroDoAndar,
  razoesDoAcessoDificil,
  type AcessoDoPedido,
  type EntulhoDoPedido,
  type EstadoDoEntulho,
  type MedidaDoEntulho,
  type Recheio,
  type RespostasDaManutencao,
} from "./respostas-do-simulador";

/**
 * O PREÇO DE REFERÊNCIA, IGUAL NO SITE E NA APP — 29-10-2026 (S13, P10 (a)).
 *
 * *«O simulador do site e o da app mostram o preço de referência de cada
 * serviço com o IVA ao lado, igual nos dois.»* — o dono, 29-10-2026.
 *
 * Puro (sem base, sem React): o simulador do site lê-o no browser, e a R12
 * (`POST /api/cliente/referencia`) devolve à app exactamente as mesmas frases.
 * Nenhum número se escreve aqui: saem de `precos-publicos.ts` e de
 * `tabela-das-mudancas.ts`. O sem IVA nunca vai sozinho.
 *
 * Nunca o motor (`/api/simulator/analyze`): a estimativa calculada para o
 * pedido deixou de se mostrar a 18-09 porque ancorava o preço antes das
 * propostas (P10 (b), não escolhida).
 */

/** «40 – 120 €» */
const faixa = (de: number, ate: number) => `${euros(de).replace(" €", "")} – ${euros(ate)}`;
/** «49,20 – 147,60 €» */
const faixaComIva = (de: number, ate: number) => `${euros(comIva(de)).replace(" €", "")} – ${euros(comIva(ate))}`;

/** «30 – 100 € + IVA (36,90 – 123 € com IVA)» */
export const faixaSemEComIva = (de: number, ate: number) => `${faixa(de, ate)} + IVA (${faixaComIva(de, ate)} com IVA)`;

/** «80 € + IVA (98,40 € com IVA)» */
export const valorSemEComIva = (v: number) => `${euros(v)} + IVA (${euros(comIva(v))} com IVA)`;

/** «desde 60 € + IVA (73,80 € com IVA)» — o «desde» de um serviço (d63, 17-11-2026). */
export const desdeSemEComIva = (v: number) => `desde ${valorSemEComIva(v)}`;

/*
 * O SEM IVA NUNCA SOZINHO, TAMBÉM NAS LISTAS — 31-10-2026 (ordem do CEO).
 *
 * O artigo do sofá listava as peças só com o sem IVA, e os cartões de
 * /contactos e as grelhas do esvaziamento mostravam o número nu por cima de
 * «Valores orientativos, sem IVA». Cada valor leva o com IVA ao lado.
 */

/** «peça grande, 50 € + IVA (61,50 € com IVA)» — o preço de uma peça de `PECAS_DE_REFERENCIA` (d7: pela tabela das peças). */
export const precoDaPecaComOIva = (p: PecaDeReferencia) => `${NOME_DO_TAMANHO[p.tamanho]}, ${valorSemEComIva(precoDaPeca(p))}`;

/** «Sofá de 2 a 3 lugares: peça grande, 50 € + IVA (61,50 € com IVA)» — as peças de `PECAS_DE_REFERENCIA`. */
export const pecaComOIvaAoLado = (p: PecaDeReferencia) => `${p.peca}: ${precoDaPecaComOIva(p)}`;

/** «260 – 350 € + IVA (319,80 – 430,50 € com IVA)», «desde 450 € + IVA (553,50 € com IVA)» — uma linha de `ESVAZIAMENTO_POR_TIPOLOGIA`. */
export function esvaziamentoComOIvaAoLado(chave: string): string {
  const t = ESVAZIAMENTO_POR_TIPOLOGIA.find((x) => x.chave === chave);
  if (!t) throw new Error(`Tipologia de esvaziamento desconhecida: ${chave}`);
  return t.maximo != null ? faixaSemEComIva(t.minimo, t.maximo) : `desde ${valorSemEComIva(t.minimo)}`;
}

/*
 * OS MÓVEIS POR PEÇA, NA FRASE — 03-11-2026 (decisão d6 v2). A recolha de
 * móveis deixou de ser «40 – 120 €» pelo trabalho: é peça a peça, com o com IVA
 * de cada uma ao lado.
 */
const PECAS_PELA_ORDEM = ["pequeno", "medio", "grande"] as const;
const NOMES_DAS_PECAS: Readonly<Record<(typeof PECAS_PELA_ORDEM)[number], string>> = { pequeno: "pequena", medio: "média", grande: "grande" };

/** «18,45 / 36,90 / 79,95 e 61,50 €» — o com IVA de cada peça (pequena, média, a primeira grande e as seguintes, d60). */
export const PECAS_COM_IVA =
  `${[PRECO_POR_ITEM.pequeno, PRECO_POR_ITEM.medio, PRECO_DA_PRIMEIRA_GRANDE].map((v) => euros(comIva(v)).replace(" €", "")).join(" / ")} ` +
  `e ${euros(comIva(PRECO_POR_ITEM.grande))}`;

/** «60 € + IVA (73,80 € com IVA)» — a recolha mínima dos móveis (d7, 04-11-2026). */
export const RECOLHA_MINIMA_COM_IVA = valorSemEComIva(RECOLHA_MINIMA_DOS_MOVEIS);

/** «A recolha mínima, 60 € + IVA (73,80 € com IVA), já inclui o parceiro ir a casa, carregar e levar tudo ao destino certo.» */
export const O_QUE_INCLUI_A_RECOLHA_MINIMA = `A recolha mínima, ${RECOLHA_MINIMA_COM_IVA}, já inclui o parceiro ir a casa, carregar e levar tudo ao destino certo.`;

/**
 * «por peça: pequena 15 €, média 30 €, grande 50 € + IVA (18,45 / 36,90 / 61,50
 * € com IVA); recolha mínima 60 € + IVA (73,80 € com IVA)» — a frase pública dos
 * móveis (d6; a recolha mínima desde a d7).
 */
export const MOVEIS_POR_PECA = `por peça: ${PECAS_EM_TEXTO} + IVA (${PECAS_COM_IVA} com IVA); recolha mínima ${RECOLHA_MINIMA_COM_IVA}`;

/**
 * «por peça, 15 a 50 € + IVA (18,45 a 61,50 € com IVA), mínimo 60 € + IVA» —
 * onde a frase inteira não cabe (descrições, cartões).
 */
export const MOVEIS_POR_PECA_CURTO = `por peça, ${euros(PRECO_POR_ITEM.pequeno).replace(" €", "")} a ${euros(PRECO_MAXIMO_DA_PECA)} + IVA (${euros(comIva(PRECO_POR_ITEM.pequeno)).replace(" €", "")} a ${euros(comIva(PRECO_MAXIMO_DA_PECA))} com IVA), mínimo ${euros(RECOLHA_MINIMA_DOS_MOVEIS)} + IVA`;

/**
 * «Recolhem desde uma única peça. Cada peça conta pela tabela (pequena 15 €,
 * média 30 €, grande 50 € + IVA) e cada recolha tem um mínimo de 60 € + IVA
 * (73,80 € com IVA), que já inclui ir a sua casa, carregar e levar ao destino
 * certo.» — a resposta do /faq a «Recolhem apenas uma peça?» (d7, 04-11-2026; era
 * «Não há mínimo de volume»).
 */
export const DESDE_UMA_PECA =
  `Recolhem desde uma única peça. Cada peça conta pela tabela (${PECAS_EM_TEXTO} + IVA) e cada recolha tem um mínimo de ` +
  `${RECOLHA_MINIMA_COM_IVA}, que já inclui ir a sua casa, carregar e levar ao destino certo.`;

/** «65 € + IVA (79,95 € com IVA)» — uma peça grande sozinha (um sofá, um armário, uma cama de casal): a primeira grande (d60). */
export const PECA_GRANDE = `${euros(PRECO_DA_PRIMEIRA_GRANDE)} + IVA (${euros(comIva(PRECO_DA_PRIMEIRA_GRANDE))} com IVA)`;

/** «…, mais 5 € + IVA por andar com elevador e 15 € + IVA por andar sem elevador» — os andares dos móveis por peça (d6). */
export const ANDARES_DOS_MOVEIS =
  `mais ${euros(RECOLHA_POR_ANDAR_COM_ELEVADOR)} + IVA por andar com elevador e, sem elevador, ${euros(RECOLHA_POR_ANDAR_E_PECA_GRANDE)} + IVA por andar e por peça grande ` +
  `(nunca menos de ${euros(RECOLHA_POR_ANDAR_SEM_ELEVADOR)} + IVA por andar); a peça grande que não cabe no elevador conta como escada`;

/**
 * «por peça: … (… com IVA); recolha mínima 60 € + IVA (73,80 € com IVA); e,
 * depois do mínimo, mais 5 € + IVA por andar com elevador e 15 € + IVA por andar
 * sem elevador» — os andares somam-se DEPOIS do mínimo (d7).
 */
export const MOVEIS_POR_PECA_COM_OS_ANDARES = `${MOVEIS_POR_PECA}; e, depois do mínimo, ${ANDARES_DOS_MOVEIS}`;

/** «por peça: pequena 18,45 €, média 36,90 €, grande 61,50 € com IVA; recolha mínima 49,20 € com IVA» — a linha pequena de um cartão. */
export const MOVEIS_POR_PECA_COM_IVA =
  `por peça: ${NOMES_DAS_PECAS.pequeno} ${euros(comIva(PRECO_POR_ITEM.pequeno))}, ${NOMES_DAS_PECAS.medio} ${euros(comIva(PRECO_POR_ITEM.medio))}, ` +
  `${NOMES_DAS_PECAS.grande} ${euros(comIva(PRECO_DA_PRIMEIRA_GRANDE))} a primeira e ${euros(comIva(PRECO_POR_ITEM.grande))} as seguintes com IVA; ` +
  `recolha mínima ${euros(comIva(RECOLHA_MINIMA_DOS_MOVEIS))} com IVA`;

/**
 * Só o com IVA da etiqueta de um serviço — «49,20 – 147,60 € com IVA»,
 * «desde 307,50 € com IVA», «desde 147,60 €/m³ com IVA», «61,50 €/hora com
 * IVA» —, para a linha pequena por baixo de `maisIva(etiqueta)` num cartão
 * onde a frase inteira não cabe. `null` quando o serviço não publica preço.
 */
export function comIvaDaEtiqueta(servico: string, pp: PrecoPublicoDasMudancas = precoPublicoConhecido()): string | null {
  const p = PRECOS[servico];
  if (!p || p.minimo == null) return null;
  if (servico === "mudanca") {
    // Ao preço de cada parceiro (11-11-2026): o «desde» da lista, ou a referência.
    // Sem parceiros, a referência — e dita como referência também na linha do com IVA (d7).
    // O com IVA da MESMA etiqueta (d62/d63, 17-11-2026): a etiqueta diz a equipa de 2 (40 €/h),
    // e por baixo ia o com IVA da equipa de 3 (67,65 €/h, de 55 €/h).
    // d17 (29-11-2026): o número é o da função única.
    const d = desdeDaMudanca(pp);
    return `${d.referencia ? "referência " : ""}desde ${euros(d.comIvaCent / 100)}/hora com IVA`;
  }
  if (servico === "recolha_moveis") return MOVEIS_POR_PECA_COM_IVA;
  const u = p.unidade ? `/${p.unidade}` : "";
  if (p.maximo != null && !/^desde\b/.test(p.etiqueta)) return `${faixaComIva(p.minimo, p.maximo)}${u} com IVA`;
  return `desde ${euros(comIva(p.minimo))}${u} com IVA`;
}

/**
 * A LINHA GRANDE DE UM CARTÃO, a que vai por cima de `comIvaDaEtiqueta` — 17-11-2026
 * (d62/d63). É `maisIva(etiqueta)`, salvo na mudança com parceiros na lista: aí
 * diz o «desde» da lista, para o sem IVA e o com IVA serem do mesmo preço (a
 * etiqueta fixa diz a referência, que com a lista sai de cena).
 */
export function etiquetaDoCartao(servico: string, pp: PrecoPublicoDasMudancas = precoPublicoConhecido()): string | null {
  const p = PRECOS[servico];
  if (!p) return null;
  if (servico === "mudanca") {
    // d17: a lista e a referência pela função única (a referência diz «referência»).
    const d = desdeDaMudanca(pp);
    // d157c: de um parceiro isento, o total — nunca «X + IVA».
    if (d.isento) return `desde ${euros(d.comIvaCent / 100)}/hora (${IVA_INCLUIDO_NO_DESDE})`;
    return `${d.referencia ? "referência " : ""}desde ${euros(d.semIvaCent / 100)}/hora + IVA`;
  }
  return maisIva(p.etiqueta);
}

/**
 * A ETIQUETA DE UM CARTÃO COM O IVA AO LADO — 17-11-2026 (acerto da d63): «desde
 * 60 € + IVA (73,80 € com IVA)», «160 – 192 €/m³ + IVA (196,80 – 236,16 €/m³ com
 * IVA)». Os números de `PRECOS`, tal e qual a etiqueta os diz (o «desde» fica
 * «desde»: o tecto dos monos é só da estimativa). Para os cartões de /empresas e
 * /sobre-nos, onde o sem IVA ia sozinho. `null` quando o serviço não publica preço.
 */
export function etiquetaComOIvaAoLado(servico: string, pp: PrecoPublicoDasMudancas = precoPublicoConhecido()): string | null {
  const p = PRECOS[servico];
  if (!p || p.minimo == null) return null;
  if (servico === "recolha_moveis") return MOVEIS_POR_PECA;
  if (servico === "mudanca") {
    // Com parceiros na lista, o «desde» da lista (d2 de 22/11): a referência de 40 €/h só com a lista vazia (d7 de 11/11).
    // A referência da equipa de 2 (d60) só com a lista vazia; o número é o da função única (d17).
    const d = desdeDaMudanca(pp);
    if (d.isento) return `desde ${euros(d.comIvaCent / 100)}/hora (${IVA_INCLUIDO_NO_DESDE})`;
    return `${d.referencia ? "referência " : ""}desde ${euros(d.semIvaCent / 100)}/hora + IVA (${euros(d.comIvaCent / 100)}/hora com IVA)`;
  }
  const u = p.unidade ? `/${p.unidade}` : "";
  if (p.maximo != null && !/^desde\b/.test(p.etiqueta)) return `${faixa(p.minimo, p.maximo)}${u} + IVA (${faixaComIva(p.minimo, p.maximo)}${u} com IVA)`;
  return `desde ${euros(p.minimo)}${u} + IVA (${euros(comIva(p.minimo))}${u} com IVA)`;
}

/*
 * O ENTULHO NUMA FRASE — 04-11-2026 (decisão d7): por saco, e o m³ (ensacado
 * ou a granel) ao mesmo preço. Para as respostas das páginas de cidade e do
 * blog, onde dizia «desde 120 €/m³».
 */
const centimosDoSaco = (v: number) => v.toFixed(2).replace(".", ",");

/** «4,00 a 4,80 €» e «4,92 a 5,90 €» — o saco por extenso, sem e com IVA. */
const PRECO_POR_SACO_POR_EXTENSO = `${centimosDoSaco(PRECO_POR_SACO.minimo)} a ${centimosDoSaco(PRECO_POR_SACO.maximo)} €`;
const PRECO_POR_SACO_COM_IVA_POR_EXTENSO = `${centimosDoSaco(comIva(PRECO_POR_SACO.minimo))} a ${centimosDoSaco(comIva(PRECO_POR_SACO.maximo))} €`;

/** «4,00–4,80 € + IVA (4,92–5,90 € com IVA)» — um saco de obra. */
export const SACO_COM_IVA =
  `${centimosDoSaco(PRECO_POR_SACO.minimo)}–${centimosDoSaco(PRECO_POR_SACO.maximo)} € + IVA ` +
  `(${centimosDoSaco(comIva(PRECO_POR_SACO.minimo))}–${centimosDoSaco(comIva(PRECO_POR_SACO.maximo))} € com IVA)`;

/**
 * «por saco, 4,00–4,80 € + IVA (4,92–5,90 € com IVA), com o mínimo de 10 sacos;
 * 1 m³, uns 40 sacos, ensacado ou a granel, fica em 160 – 192 € + IVA (196,80 –
 * 236,16 € com IVA)».
 */
export const ENTULHO_EM_FRASE =
  `por saco, ${SACO_COM_IVA}, com o mínimo de ${MINIMO_DE_SACOS} sacos; ` +
  `${ENTULHO_POR_VOLUME[0].m3} m³, uns ${ENTULHO_POR_VOLUME[0].sacos} sacos, ensacado ou a granel, fica em ${faixaSemEComIva(ENTULHO_POR_VOLUME[0].de, ENTULHO_POR_VOLUME[0].ate)}`;

/**
 * A resposta do /faq a «Há custo de deslocação?» (d7, 04-11-2026): nos móveis
 * por peça e no entulho em sacos a deslocação já está no preço — a recolha
 * mínima dos móveis e o mínimo de 10 sacos do entulho. Nos outros, a proposta.
 */
export const A_DESLOCACAO_NO_PRECO =
  `Nos móveis por peça e no entulho em sacos, a deslocação já está no preço: a recolha mínima é de ${RECOLHA_MINIMA_COM_IVA} nos móveis, ` +
  `e de ${MINIMO_DE_SACOS} sacos, ${faixaSemEComIva(ENTULHO_ATE_10_SACOS.minimo, ENTULHO_ATE_10_SACOS.maximo)}, no entulho. ` +
  "Nos outros serviços, entra na proposta de cada parceiro.";

/**
 * A resposta da FAQ de /recolha-de-entulho a «Quanto custa?» (d7, 04-11-2026,
 * o texto do Apoio): o saco, o mínimo de 10, o granel ao mesmo preço e os
 * andares por recolha.
 */
export const ENTULHO_NA_FAQ =
  `Cada saco de ${PESO_DO_SACO} conta ${PRECO_POR_SACO_POR_EXTENSO} + IVA (${PRECO_POR_SACO_COM_IVA_POR_EXTENSO} com IVA), ` +
  `com um mínimo de ${MINIMO_DE_SACOS} sacos por recolha: ${euros(ENTULHO_ATE_10_SACOS.minimo).replace(" €", "")} a ${euros(ENTULHO_ATE_10_SACOS.maximo)} + IVA ` +
  `(${euros(comIva(ENTULHO_ATE_10_SACOS.minimo)).replace(" €", "")} a ${euros(comIva(ENTULHO_ATE_10_SACOS.maximo))} com IVA). ` +
  "Solto, a granel, conta-se pelo mesmo preço dos sacos. " +
  `Os andares somam por recolha: +${euros(RECOLHA_POR_ANDAR_COM_ELEVADOR)} + IVA por andar com elevador, +${euros(RECOLHA_POR_ANDAR_SEM_ELEVADOR)} + IVA sem elevador.`;

/** A nota que vai por baixo de qualquer preço de referência (G2). */
export const NOTA_DOS_PRECOS =
  "Valor de referência. O preço de cada trabalho é o da proposta do parceiro escolhido, e a proposta já é o total a pagar, com IVA ou isento conforme o regime dele.";

/** O rótulo da linha do serviço (nas listas de preços; já não no simulador, desde a d6). */
export const ROTULO_DA_REFERENCIA = "Preço de referência";

/*
 * «ESTIMATIVA» — 03-11-2026 (decisão d6): *«Remova o Preço de referência de todo
 * o simulador»* — o dono. O bloco do simulador (site e app) mostra só a
 * estimativa do que o cliente escolheu, com a conta à vista no porquê; a linha
 * geral da faixa do serviço deixou de aparecer.
 */
export const ROTULO_DA_ESTIMATIVA = "Estimativa";

/**
 * O preço de referência de um serviço, já com o IVA ao lado, ou `null` quando
 * o serviço não publica preço («Outro serviço»).
 */
export function precoDeReferencia(servico: string | null | undefined, pp: PrecoPublicoDasMudancas = precoPublicoConhecido()): string | null {
  if (!servico) return null;
  if (servico === "recolha_moveis") return MOVEIS_POR_PECA;
  if (servico === "mudanca") {
    // Ao preço de cada parceiro (11-11-2026): o «desde» conhecido (equipa de 2), ou a referência.
    const d = desdeDaMudanca(pp);
    if (!d.referencia) {
      if (d.isento) return `desde ${euros(d.comIvaCent / 100)}/hora, equipa de 2 (${IVA_INCLUIDO_NO_DESDE}) — cada parceiro tem o seu preço`;
      return `desde ${euros(d.semIvaCent / 100)}/hora + IVA (${euros(d.comIvaCent / 100)}/hora com IVA), equipa de 2 — cada parceiro tem o seu preço`;
    }
    return REFERENCIA_DA_MUDANCA;
  }
  if (servico === "recolha_entulho") {
    // O m³ ao preço dos sacos, ensacado ou a granel (d7, 04-11-2026): era «desde 120 €/m³».
    const umMetro = ENTULHO_POR_VOLUME[0];
    return (
      `10 sacos ${faixaSemEComIva(ENTULHO_ATE_10_SACOS.minimo, ENTULHO_ATE_10_SACOS.maximo)}; ` +
      `${umMetro.m3} m³ (${umMetro.sacos} sacos, ou a granel) ${faixaSemEComIva(umMetro.de, umMetro.ate)}`
    );
  }
  const p = PRECOS[servico];
  if (!p || p.minimo == null) return null;
  // Garagem, sótão e cave (29-10-2026): «desde», e a faixa só com o volume escolhido.
  if (eEsvaziamentoDeEspaco(servico)) return `desde ${valorSemEComIva(p.minimo)}`;
  // Os monos (d62/d63, 17-11-2026): o tecto é só da estimativa do motor; o texto público diz o «desde».
  if (p.tectoSoNaEstimativa) return `desde ${valorSemEComIva(p.minimo)}`;
  if (p.maximo != null) return faixaSemEComIva(p.minimo, p.maximo);
  return `desde ${valorSemEComIva(p.minimo)}`;
}

/** «Preço de referência: 40 – 120 € + IVA (49,20 – 147,60 € com IVA)» */
export function linhaDeReferencia(servico: string | null | undefined): string | null {
  const texto = precoDeReferencia(servico);
  return texto ? `${ROTULO_DA_REFERENCIA}: ${texto}` : null;
}

/* ── Móveis por item ─────────────────────────────────────────────────── */

export type ItensDosMoveis = { pequeno?: number; medio?: number; grande?: number };
export type TamanhoDoItem = keyof typeof PRECO_POR_ITEM;

const inteiro = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(99, Math.floor(n))) : 0);

/** «25 €/un + IVA (30,75 € com IVA)» — a etiqueta de cada tamanho. */
export function precoDoItem(tamanho: TamanhoDoItem): string {
  // A grande: a primeira a 65 €, as seguintes a 50 € (d60).
  if (tamanho === "grande") {
    return `${euros(PRECO_DA_PRIMEIRA_GRANDE)} a 1.ª e ${euros(PRECO_POR_ITEM.grande)} as seguintes + IVA (${euros(comIva(PRECO_DA_PRIMEIRA_GRANDE))} e ${euros(comIva(PRECO_POR_ITEM.grande))} com IVA)`;
  }
  const v = PRECO_POR_ITEM[tamanho];
  return `${euros(v)}/un + IVA (${euros(comIva(v))} com IVA)`;
}

/**
 * A conta das peças, sem IVA: `soma` peça a peça e `total`, que nunca fica
 * abaixo da recolha mínima (d7, 04-11-2026: `RECOLHA_MINIMA_DOS_MOVEIS`, 60 €;
 * na d6 não havia mínimo, e antes era 80 €). `pelaRecolhaMinima` diz se o
 * mínimo subiu a soma. Sem peças, tudo a zero.
 */
export function contaDosItens(itens: ItensDosMoveis): {
  quantos: number;
  pequeno: number;
  medio: number;
  grande: number;
  soma: number;
  total: number;
  pelaRecolhaMinima: boolean;
} {
  const pequeno = inteiro(itens.pequeno);
  const medio = inteiro(itens.medio);
  const grande = inteiro(itens.grande);
  const quantos = pequeno + medio + grande;
  // As grandes: a primeira a 65 €, as seguintes a 50 € (d60, 16-11-2026).
  const soma = pequeno * PRECO_POR_ITEM.pequeno + medio * PRECO_POR_ITEM.medio + valorDasGrandes(grande);
  const pelaRecolhaMinima = quantos > 0 && soma < RECOLHA_MINIMA_DOS_MOVEIS;
  return { quantos, pequeno, medio, grande, soma, total: pelaRecolhaMinima ? RECOLHA_MINIMA_DOS_MOVEIS : soma, pelaRecolhaMinima };
}

/** «Total estimado» — no seletor das peças e no resumo (d6: era «Total de referência»). */
export const ROTULO_DO_TOTAL_DOS_ITENS = "Total estimado";

/** «140 € + IVA (172,20 € com IVA).» — só as peças (já com a recolha mínima), sem os andares. `null` sem itens. */
export function totalDosItens(itens: ItensDosMoveis): string | null {
  const c = contaDosItens(itens);
  return c.quantos === 0 ? null : `${valorSemEComIva(c.total)}.`;
}

/* ── Mudança ─────────────────────────────────────────────────────────── */

export const ROTULO_DA_ESTIMATIVA_DA_MUDANCA = "Estimativa para a sua mudança";

/** A equipa e as horas da lista, para o «desde» (`horasDaMudanca`). */
export type HorasDaLista = { horas: IntervaloDeHoras; pessoas: 2 | 3 };

/** A casa e a desmontagem, para a estimativa pela lista (d7): a conta do cartão, com a proteção. */
export type CasaDaLista = { tipologia: Tipologia | null; desmontagem: boolean };

/** O preço da hora mais baixo da lista para esta equipa, em euros sem IVA; null sem ele. */
function desdeDaEquipa(preco: PrecoPublicoDasMudancas, pessoas: 2 | 3): number | null {
  if (preco.tipo !== "parceiros") return null;
  const v = pessoas === 3 ? preco.desde3 : preco.desde;
  return v ? v.semIvaCent / 100 : null;
}

/**
 * A estimativa de uma mudança, pelo preço público — desde 11-11-2026 EM INTERVALO:
 *   · com parceiros na lista — «entre 5 e 7 h com 3 pessoas — desde 310 – 434 € + IVA
 *     (…), ao preço por hora mais baixo da lista, sem o material. …»;
 *   · sem eles — «entre 5 e 7 h com 3 pessoas — 310 – 410 € + IVA (…) na
 *     referência, com a proteção. …».
 * `lista` são as horas da casa com a equipa da lista (2 pessoas, ou 3 num T3 ou maior).
 */
export function estimativaDaMudanca(
  conta: Pick<OrcamentoDaMudanca, "intervalo" | "totalSemIvaMinimo" | "totalSemIvaMaximo">,
  preco: PrecoPublicoDasMudancas = precoPublicoConhecido(),
  lista?: HorasDaLista,
  casa?: CasaDaLista,
): string {
  /*
   * COM A PROTEÇÃO, COMO O CARTÃO DO PASSO 3 — d7, 11-11-2026. O passo 2 dizia
   * «desde … sem o material» e o cartão da lista somava a proteção e os km:
   * cerca de 240 € a mais entre dois ecrãs seguidos, num T2. Passa a ser a
   * conta do cartão do parceiro com o preço mais baixo (`estimativaPelaLista`).
   */
  const pelaLista = casa ? estimativaPelaLista(preco, casa.tipologia, casa.desmontagem) : null;
  if (pelaLista) {
    return (
      `${intervaloDeHorasEmTexto(pelaLista.horas)} com ${pelaLista.pessoas} pessoas — desde ${faixaEmTexto(pelaLista.minimo, pelaLista.maximo)}, ` +
      `pelo parceiro com o preço mais baixo, ${oQueOExemploLeva(pelaLista)} mínimos dele. ` +
      "Na lista vê a conta de cada parceiro para o seu percurso; o total sai do que confirma na folha do dia."
    );
  }
  const desde = lista ? desdeDaEquipa(preco, lista.pessoas) : null;
  if (lista && desde != null) {
    const [de, ate] = [Math.round(lista.horas[0] * desde * 100) / 100, Math.round(lista.horas[1] * desde * 100) / 100];
    return (
      `${intervaloDeHorasEmTexto(lista.horas)} com ${lista.pessoas} pessoas — desde ${de === ate ? valorSemEComIva(de) : faixaSemEComIva(de, ate)}, ` +
      "ao preço por hora mais baixo da lista, sem o material. " +
      "Na lista vê a conta de cada parceiro, com os km e a proteção; o total sai do que confirma na folha do dia."
    );
  }
  const [de, ate] = [conta.totalSemIvaMinimo, conta.totalSemIvaMaximo];
  return (
    `${intervaloDeHorasEmTexto(conta.intervalo)} com ${PESSOAS_NA_EQUIPA} pessoas — ${de === ate ? valorSemEComIva(de) : faixaSemEComIva(de, ate)} na referência, com a proteção. ` +
    "Cada parceiro tem o seu preço por hora; o total sai das horas, dos km e do material que confirma na folha do dia."
  );
}

/** O «desde» da lista em euros sem IVA, nos dois extremos (a conta do cartão, com a proteção), ou null sem parceiros para esta equipa. */
function totalDesdeDaLista(preco: PrecoPublicoDasMudancas, lista: HorasDaLista, casa?: CasaDaLista): [number, number] | null {
  const pelaLista = casa ? estimativaPelaLista(preco, casa.tipologia, casa.desmontagem) : null;
  if (pelaLista) return [pelaLista.minimo.semIvaCent / 100, pelaLista.maximo.semIvaCent / 100];
  const desde = desdeDaEquipa(preco, lista.pessoas);
  return desde == null ? null : [Math.round(lista.horas[0] * desde * 100) / 100, Math.round(lista.horas[1] * desde * 100) / 100];
}

/* ── Garagem, sótão e cave ───────────────────────────────────────────── */

export const ROTULO_DA_ESTIMATIVA_DO_ESPACO = ROTULO_DA_ESTIMATIVA;

/** Sem número para «não sei»: a proposta sai das fotografias. */
export const PROPOSTA_COM_FOTOGRAFIAS = "Proposta com fotografias.";

/**
 * «120 – 180 € + IVA (147,60 – 221,40 € com IVA)», e com acesso difícil «o topo
 * da faixa»; «Proposta com fotografias.» quando não sabe o volume.
 */
export function estimativaDoEspacoEmPalavras(servico: string, volume: string, acessoDificil = false): string {
  const e = estimativaDoEspaco(servico, volume, acessoDificil);
  if (!e) return PROPOSTA_COM_FOTOGRAFIAS;
  const faixa = faixaSemEComIva(e.de, e.ate);
  return acessoDificil ? `${valorSemEComIva(e.ate)}, o topo da faixa (${faixa}), pelo acesso difícil.` : `${faixa}.`;
}

/* ── O pedido inteiro (R12 e o simulador do site) ────────────────────── */

/*
 * A REFERÊNCIA QUE SE ADAPTA — 03-11-2026 (decisão d1, ordem do CEO com o sim
 * do dono).
 *
 * *«A referência nunca muda.»* — o dono, na app de cliente: ficava «10 sacos
 * 40–50 € + IVA» até ao fim, mesmo com 50 sacos. A R12 ignorava o entulho que a
 * app mandava, não lia o acesso nem a manutenção, e a conta do entulho era
 * sempre `null`.
 *
 * Agora a referência é a de AQUELE pedido: a categoria e as respostas dela
 * (`simulador-por-categoria.ts`), o andar, o elevador, o estacionamento e a
 * localidade mudam a direcção do valor — e cada mudança diz porquê, em linhas
 * curtas (`porque`). Desde a d4 e a d6 (03-11-2026) o entulho e os móveis
 * mostram a conta nessas linhas, com «+ IVA» em cada número: «50 sacos ×
 * 4,00–4,80 € = 200–240 € + IVA», «2 peças grandes × 50 € = 100 € + IVA»,
 * «2.º andar com elevador: +10 € + IVA».
 *
 * NENHUM NÚMERO NOVO. O entulho é a calculadora da página (`referenciaDoEntulho`,
 * a grelha lida ao contrário); o esvaziamento, a linha de
 * `ESVAZIAMENTO_POR_TIPOLOGIA`; o acesso difícil leva ao TOPO da faixa
 * publicada, nunca acima (a regra da garagem, `acessoDificilDoEspaco`); a
 * mudança é a tabela, que já conta os andares (não se conta duas vezes). Onde
 * não há regra publicada — a manutenção por tipo, um suplemento de zona —, não
 * se inventa: fica o «desde», e o porquê diz que entra na proposta.
 */

export type PedidoParaReferencia = {
  servico: string;
  /** Garagem, sótão e cave: a faixa do volume e se o acesso é difícil (29-10-2026). */
  volume?: string | null;
  acessoDificil?: boolean;
  /** Garagem, sótão e cave: a resposta de «Como se chega…?» (para o porquê). */
  acessoDoEspaco?: string | null;
  movelModo?: "carga" | "item";
  itens?: ItensDosMoveis;
  mudanca?: PedidoDeMudanca;
  /** O entulho, já lido (`lerEntulho`): o estado e como disse a quantidade (d1). */
  entulho?: EntulhoDoPedido | null;
  /** Esvaziamento de casa ou de apartamento: a chave de `ESVAZIAMENTO_POR_TIPOLOGIA` (d1). */
  tipologia?: string | null;
  recheio?: Recheio | null;
  manutencao?: RespostasDaManutencao;
  /** A montagem de móveis (d132): a operação, as peças pela tabela, os extras, a cozinha. */
  montagem?: RespostasDaMontagem;
  /** Nas recolhas e na mudança (d132): as peças a desmontar (e montar no destino), pela tabela da montagem. */
  desmontarPecas?: PecasDaMontagem;
  /** O andar, o elevador e o estacionamento (todos menos a mudança, que os tem em cada ponta). */
  acesso?: AcessoDoPedido;
  localidade?: string | null;
  /** A descrição e as fotografias: hoje não mexem no número; vão ao ajuste aprendido (Fase 2). */
  descricao?: string | null;
  fotografias?: number | null;
};

export type LinhaDeReferencia = { rotulo: string; texto: string };

export type ReferenciaDoPedido = {
  linhas: LinhaDeReferencia[];
  nota: string;
  conta: PrecoEmTresLinhas | null;
  /**
   * Porque é esta a estimativa — linhas curtas. No entulho e nos móveis, a conta
   * com «+ IVA» (d4, d6): «50 sacos × 4,00–4,80 € = 200–240 € + IVA».
   */
  porque: string[];
};

/** Uma estimativa, sempre a partir de números publicados. */
export type Estimativa =
  | { tipo: "faixa"; de: number; ate: number }
  | { tipo: "topo"; de: number; ate: number; motivo: string }
  | { tipo: "inicio"; de: number; ate: number; motivo: string }
  | { tipo: "desde"; de: number }
  | { tipo: "valor"; valor: number }
  | { tipo: "proposta" };

const tres = (de: number, ate: number | null, desde = false) => referenciaEmTresLinhas(de, ate, comIva, TAXA_IVA, desde);

/** A estimativa numa frase, com o IVA ao lado — as mesmas frases da garagem (29-10-2026). */
function escritaDaEstimativa(e: Estimativa): string {
  switch (e.tipo) {
    case "faixa":
      return `${faixaSemEComIva(e.de, e.ate)}.`;
    case "topo":
      return `${valorSemEComIva(e.ate)}, o topo da faixa (${faixaSemEComIva(e.de, e.ate)}), ${e.motivo}.`;
    case "inicio":
      return `desde ${valorSemEComIva(e.de)}, o início da faixa (${faixaSemEComIva(e.de, e.ate)}), ${e.motivo}.`;
    case "desde":
      return `desde ${valorSemEComIva(e.de)}.`;
    case "valor":
      return `${valorSemEComIva(e.valor)}.`;
    case "proposta":
      return PROPOSTA_COM_FOTOGRAFIAS;
  }
}

/** O número de uma estimativa, sem IVA (d59): o piso da faixa ou do «desde», o topo no topo, o valor. */
function numeroDaEstimativa(e: Estimativa): number | null {
  switch (e.tipo) {
    case "faixa":
    case "inicio":
    case "desde":
      return e.de;
    case "topo":
      return e.ate;
    case "valor":
      return e.valor;
    case "proposta":
      return null;
  }
}

/** A mesma estimativa em três linhas (Serviço / IVA / Total). `null` sem número. */
function contaDaEstimativa(e: Estimativa): PrecoEmTresLinhas | null {
  switch (e.tipo) {
    case "faixa":
      return tres(e.de, e.ate);
    case "topo":
      return tres(e.ate, null);
    case "inicio":
    case "desde":
      return tres(e.de, null, true);
    case "valor":
      return tres(e.valor, null);
    case "proposta":
      return null;
  }
}

/* ── O ajuste aprendido (Fase 2, do I&D) ───────────────────────────────── */

export type AjusteAprendido = { fator: number; porque: string | null };

/** Neutro: fator 1, sem porquê. */
export const SEM_AJUSTE: AjusteAprendido = Object.freeze({ fator: 1, porque: null }) as AjusteAprendido;

/**
 * O PONTO ÚNICO DOS AJUSTES APRENDIDOS — 03-11-2026 (d1). Mais tarde, os valores
 * que o admin e os assistentes põem nos trabalhos ensinam a referência; o I&D
 * liga-o aqui na Fase 2. Hoje devolve neutro.
 *
 * Regra do CEO: o aprendido move a referência só DENTRO da faixa publicada
 * (`dentroDaFaixa`). Sair dela é uma decisão na página — um preço muda em todo
 * o lado, ou não muda.
 */
export function ajusteAprendido(_servico: string, _contexto: PedidoParaReferencia): AjusteAprendido {
  return SEM_AJUSTE;
}

/** Move as duas pontas de uma faixa pelo fator, sem nunca sair dela. Com o fator 1, a faixa fica. */
export function dentroDaFaixa(de: number, ate: number, fator: number): { de: number; ate: number } {
  if (!Number.isFinite(fator) || fator <= 0 || fator === 1) return { de, ate };
  const mover = (v: number) => Math.min(ate, Math.max(de, Math.round(v * fator)));
  return { de: mover(de), ate: mover(ate) };
}

function comAjuste(e: Estimativa, a: AjusteAprendido): Estimativa {
  if (e.tipo !== "faixa" || a.fator === 1) return e;
  const f = dentroDaFaixa(e.de, e.ate, a.fator);
  return f.de === f.ate ? { tipo: "valor", valor: f.de } : { tipo: "faixa", de: f.de, ate: f.ate };
}

/* ── A manutenção da casa: o ponto da grelha por tipo ───────────────────── */

/**
 * A GRELHA DA MANUTENÇÃO POR TIPO DE TRABALHO — o ponto único onde entra (d1).
 * Desde a v2 (03-11-2026, aprovada pelo dono) lê `MANUTENCAO_POR_TIPO` de
 * `precos-publicos.ts`: a faixa (ou o «desde») do tipo e do tamanho do
 * trabalho, ou `estimativa: null` quando é proposta com fotografias, e a nota
 * dos materiais. `null` enquanto não houver as duas respostas: fica o
 * «desde 57 € + IVA» do serviço.
 */
export function grelhaDaManutencao(
  r: RespostasDaManutencao,
): { estimativa: Estimativa | null; porDivisao: boolean; nota: string | null; trabalho: string } | null {
  const c = celulaDaManutencao(r.tipoDeTrabalho, r.quantoTrabalho);
  if (!c) return null;
  const cel = c.celula;
  const estimativa: Estimativa | null =
    cel.tipo === "faixa" ? { tipo: "faixa", de: cel.de, ate: cel.ate } : cel.tipo === "desde" ? { tipo: "desde", de: cel.de } : null;
  return {
    estimativa,
    porDivisao: cel.tipo === "desde" && cel.porDivisao === true,
    nota: estimativa ? notaDosMateriais(c.trabalho) : null,
    trabalho: c.trabalho,
  };
}

/* ── As linhas do porquê ───────────────────────────────────────────────── */

const ENTRA_NA_PROPOSTA = "o parceiro tem-no em conta na proposta";
const PELO_ACESSO = "pelo acesso difícil";
const m3EmTexto = (m3: number) => String(m3).replace(".", ",");
const sacosEmTexto = (n: number) => `${n} ${n === 1 ? "saco" : "sacos"}`;
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const minusculaDe = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const MAIOR_VOLUME_DO_ENTULHO = ENTULHO_POR_VOLUME[ENTULHO_POR_VOLUME.length - 1].m3;

/** O acesso difícil por palavras: o da garagem, do sótão e da cave, o andar sem elevador, o estacionamento. */
function razoesDoAcesso(p: PedidoParaReferencia): string[] {
  const r: string[] = [];
  if (eEsvaziamentoDeEspaco(p.servico) && p.acessoDoEspaco) {
    const o = PERGUNTAS_DO_ESPACO[p.servico]?.acesso.opcoes.find((x) => x.valor === p.acessoDoEspaco && x.dificil);
    if (o) r.push(o.texto);
  }
  r.push(...razoesDoAcessoDificil(p.acesso));
  if (r.length === 0 && p.acessoDificil) r.push("Acesso difícil");
  return r;
}

/* ── O entulho e os móveis: uma só conta para a R12, o site e o motor ───── */

export type QuantidadeDoEntulho = { quantidade: number; unidade: UnidadeDoEntulho };

/**
 * A quantidade do entulho na unidade da calculadora (`referenciaDoEntulho`): os
 * sacos e os big bags contam-se saco a saco; o volume a granel em m³; as cargas
 * («Enche uma carrinha») em sacos — menos no chão, onde são entulho solto e vão
 * a granel, em m³ (d4, 03-11-2026). Desde a d7 (04-11-2026) o m³ conta-se pelos
 * sacos que faz (40), ao mesmo preço: a unidade só muda o porquê.
 */
export function quantidadeDoEntulho(m: MedidaDoEntulho, estado?: EstadoDoEntulho | null): QuantidadeDoEntulho | null {
  switch (m.tipo) {
    case "sacos":
      return { quantidade: m.sacos, unidade: "sacos" };
    case "carga":
      return estado === "chao" ? { quantidade: m.sacos / SACOS_POR_METRO_CUBICO, unidade: "m3" } : { quantidade: m.sacos, unidade: "sacos" };
    case "bigbags":
      return { quantidade: m.bigBags, unidade: "bigbags" };
    case "volume":
      return { quantidade: m.m3, unidade: "m3" };
    case "misto":
      return { quantidade: m.ensacados + m.porEnsacar, unidade: "sacos" };
    case "acima":
      return null;
  }
}

export type ValorDoEntulho = { ref: ReferenciaDoEntulho; sup: SuplementoDosAndares; valor: Valor };

/**
 * O VALOR DO ENTULHO — 03-11-2026 (d4; e d6 v2: *«essas mudanças são para o
 * nosso motor de preços do app e do site»*). A mesma função para a R12, o
 * simulador do site e o motor (`pricing-helper.ts`): a quantidade pela grelha
 * (`referenciaDoEntulho` — os sacos um a um, e o granel pelos sacos que faz,
 * desde a d7) e os andares por trabalho (`suplementoDosAndares`). Acima da
 * grelha, proposta, sem andares.
 */
export function valorDoEntulho(q: QuantidadeDoEntulho | null, acesso: AcessoDoEntulho | null | undefined): ValorDoEntulho | null {
  const ref = q ? referenciaDoEntulho(q.quantidade, q.unidade) : null;
  if (!ref) return null;
  const sup = suplementoDosAndares(acesso);
  return { ref, sup, valor: ref.valor.tipo === "orcamento" ? ref.valor : comOSuplemento(ref.valor, sup.valor) };
}

/**
 * A quantidade do entulho de um pedido gravado, para o motor: a mesma leitura da
 * R12 (`lerEntulho` e `quantidadeDoEntulho`). Por cima, duas coisas que só o
 * pedido gravado tem: o texto livre com a unidade («4m3», «22 bigbags», do
 * WhatsApp e do backoffice), que ganha aos sacos lidos só pelo número; e, no
 * chão, a carga do simulador do site (`entulhoVolume`), que é a granel, como na
 * R12 — o site grava também os sacos dela em `entulhoQuantidade`.
 */
export function quantidadeDoEntulhoDoPedido(c: Record<string, unknown>): QuantidadeDoEntulho | null {
  const e = lerEntulho(c);
  const semQuantidadeDita = inteiroDaResposta(c.quantidade) == null;
  const carga = CARGAS_DO_ENTULHO.find((x) => x.id === c.entulhoVolume);
  if (e?.estado === "chao" && carga && semQuantidadeDita) {
    return quantidadeDoEntulho({ tipo: "carga", id: carga.id, sacos: SACOS_POR_CARGA[carga.id] }, "chao");
  }
  if (!e?.medida) return null;
  if (e.medida.tipo === "sacos" && semQuantidadeDita && typeof c.entulhoQuantidade === "string") {
    const lida = lerQuantidadeDeEntulho(c.entulhoQuantidade);
    if (lida.sacos && lida.unidade === "m3") return { quantidade: lida.sacos / SACOS_POR_METRO_CUBICO, unidade: "m3" };
    if (lida.sacos && lida.unidade === "bigbags") return { quantidade: lida.sacos, unidade: "sacos" };
  }
  return quantidadeDoEntulho(e.medida, e.estado);
}

export type ValorDosMoveis = { itens: ReturnType<typeof contaDosItens>; sup: SuplementoDosAndares; valor: number };

/**
 * O VALOR DOS MÓVEIS POR PEÇA — 03-11-2026 (d6 v2). Peça a peça
 * (`PRECO_POR_ITEM`), nunca abaixo da recolha mínima (d7, 04-11-2026: 60 €), e
 * os andares por trabalho somados DEPOIS do mínimo: um valor fixo. A mesma
 * função para a R12, o simulador do site e o motor. `null` sem peças.
 * Exemplos do dono: 1 peça pequena no rés-do-chão = 60 € + IVA; 1 média num 3.º
 * andar sem elevador = 60 + 45 = 105 € + IVA; 2 grandes + 1 média num 2.º andar
 * com elevador = 140 € + IVA.
 */
export function valorDosMoveis(itens: ItensDosMoveis, acesso: AcessoDoEntulho | null | undefined): ValorDosMoveis | null {
  const c = contaDosItens(itens);
  if (c.quantos === 0) return null;
  // Os andares a pé contam as peças grandes (d60): 8 € por andar e por peça grande, nunca menos de 15 €.
  const sup = suplementoDosAndares(acesso, { pecasGrandes: c.grande });
  return { itens: c, sup, valor: Math.round((c.total + sup.valor) * 100) / 100 };
}

const NOMES_DOS_TAMANHOS = { pequeno: ["peça pequena", "peças pequenas"], medio: ["peça média", "peças médias"], grande: ["peça grande", "peças grandes"] } as const;
const TAMANHOS_DAS_GRANDES_PARA_AS_PEQUENAS = ["grande", "medio", "pequeno"] as const;

/**
 * «2 peças grandes × 50 € = 100 € + IVA» — uma linha por tamanho, só os que têm
 * peças, das grandes para as pequenas. Abaixo da recolha mínima, uma linha só
 * (d7): «1 peça pequena (15 €): conta a recolha mínima de 60 € + IVA».
 */
function porqueDosItens(c: ReturnType<typeof contaDosItens>): string[] {
  const comPecas = TAMANHOS_DAS_GRANDES_PARA_AS_PEQUENAS.filter((t) => c[t] > 0);
  if (c.pelaRecolhaMinima) {
    const pecas = comPecas.map((t) => `${c[t]} ${c[t] === 1 ? NOMES_DOS_TAMANHOS[t][0] : NOMES_DOS_TAMANHOS[t][1]}`).join(" e ");
    return [`${pecas} (${euros(c.soma)}): conta a recolha mínima de ${euros(RECOLHA_MINIMA_DOS_MOVEIS)} + IVA`];
  }
  return comPecas.map((t) => {
    const nome = c[t] === 1 ? NOMES_DOS_TAMANHOS[t][0] : NOMES_DOS_TAMANHOS[t][1];
    // As grandes (d60): «1 peça grande × 65 €», «3 peças grandes: 65 € + 2 × 50 € = 165 € + IVA».
    if (t === "grande") {
      return c.grande === 1
        ? `1 ${nome} × ${euros(PRECO_DA_PRIMEIRA_GRANDE)} = ${euros(PRECO_DA_PRIMEIRA_GRANDE)} + IVA`
        : `${c.grande} ${nome}: ${euros(PRECO_DA_PRIMEIRA_GRANDE)} a primeira + ${c.grande - 1} × ${euros(PRECO_POR_ITEM.grande)} = ${euros(valorDasGrandes(c.grande))} + IVA`;
    }
    return `${c[t]} ${nome} × ${euros(PRECO_POR_ITEM[t])} = ${euros(c[t] * PRECO_POR_ITEM[t])} + IVA`;
  });
}

/**
 * A conta do entulho à vista (d4): os sacos um a um («50 sacos × 4,00–4,80 € =
 * 200–240 € + IVA», «1 big bag = 38 sacos × …»). A granel, desde a d7
 * (04-11-2026), a mesma conta pelos sacos que faz: «Até 1 m³ a granel ≈ 40
 * sacos × 4,00–4,80 € = 160–192 € + IVA».
 */
function porqueDaQuantidade(m: MedidaDoEntulho, ref: ReferenciaDoEntulho | null, aGranel = false): string {
  if (m.tipo === "acima" || !ref) return `Mais de ${MAIOR_VOLUME_DO_ENTULHO} m³: o parceiro faz a proposta a partir das fotografias.`;
  const carga = m.tipo === "carga" ? (CARGAS_DO_ENTULHO.find((c) => c.id === m.id)?.nome ?? m.id) : null;
  if (ref.valor.tipo === "orcamento") return `${carga ? `${carga} ≈ ` : ""}${sacosEmTexto(ref.sacos)} ≈ ${m3EmTexto(ref.m3)} m³.`;
  switch (m.tipo) {
    case "bigbags":
      return contaDosSacosEmTexto(ref.sacos, `${m.bigBags} ${m.bigBags === 1 ? "big bag" : "big bags"}`);
    case "misto":
      return contaDosSacosEmTexto(ref.sacos, `${sacosEmTexto(m.ensacados)} cheios e cerca de ${m.porEnsacar} por ensacar`);
    case "volume":
      return contaDosSacosEmTexto(ref.sacos, `Até ${m3EmTexto(m.m3)} m³ a granel`, "≈");
    case "carga":
      return contaDosSacosEmTexto(ref.sacos, aGranel ? `${carga}, a granel` : (carga ?? undefined), "≈");
    default:
      return contaDosSacosEmTexto(ref.sacos);
  }
}

/** O porquê da estimativa da mudança, pela tabela: as horas, a desmontagem, os andares a pé, os km. */
function porqueDaMudanca(m: PedidoDeMudanca, o: OrcamentoDaMudanca): string[] {
  const l: string[] = [];
  if (m.tipologia) l.push(`${maiuscula(TIPOLOGIA_POR_EXTENSO[m.tipologia])}: ${intervaloDeHorasEmTexto(o.intervalo)} da equipa de ${PESSOAS_NA_EQUIPA}${m.desmontagem ? ", com a desmontagem" : ""}.`);
  if (m.desmontagem) l.push(`Desmontar e montar: mais ${horasEscritas(HORAS_DA_DESMONTAGEM[m.tipologia ?? "itens"])} h, nos dois extremos.`);
  if (o.andares > 0) l.push(`${o.andares} ${o.andares === 1 ? "andar" : "andares"} a pé, sem elevador: a tabela conta cada um.`);
  if (o.deslocacao > 0) l.push(`${Number(m.kmPercurso).toFixed(0)} km de percurso: acima de ${RAIO_INCLUIDO_KM} km contam-se todos, ida e volta.`);
  return l;
}

/*
 * O ESVAZIAMENTO PELA TIPOLOGIA, UMA SÓ VEZ — 10-11-2026 (d22). A R12, o
 * simulador do site e o motor (`pricing-helper.ts`) lêem a mesma linha de
 * `ESVAZIAMENTO_POR_TIPOLOGIA` e põem-na no mesmo sítio da faixa: o topo com
 * acesso difícil ou muito cheia, o início com pouca coisa, a faixa inteira no
 * resto; a moradia só tem o «desde». `null` sem tipologia da grelha.
 */
export function estimativaDoEsvaziamento(
  servico: string,
  tipologia: string | null | undefined,
  recheio: Recheio | null | undefined,
  acessoDificil: boolean,
): { linha: (typeof ESVAZIAMENTO_POR_TIPOLOGIA)[number]; estimativa: Estimativa } | null {
  if (servico !== "esvaziamento_casa" && servico !== "esvaziamento_apartamento") return null;
  const t = ESVAZIAMENTO_POR_TIPOLOGIA.find((x) => x.chave === tipologia && (servico === "esvaziamento_casa" || x.maximo != null));
  if (!t) return null;
  let e: Estimativa;
  if (t.maximo == null) e = { tipo: "desde", de: t.minimo };
  else if (acessoDificil) e = { tipo: "topo", de: t.minimo, ate: t.maximo, motivo: PELO_ACESSO };
  else if (recheio === "muito") e = { tipo: "topo", de: t.minimo, ate: t.maximo, motivo: "por estar muito cheia" };
  else if (recheio === "pouco") e = { tipo: "inicio", de: t.minimo, ate: t.maximo, motivo: "por haver pouca coisa" };
  else e = { tipo: "faixa", de: t.minimo, ate: t.maximo };
  return { linha: t, estimativa: e };
}

/* ── O pedido inteiro ──────────────────────────────────────────────────── */

/** A estimativa escrita e em três linhas (`null` quando não cabe numa conta destas, como o «por divisão»). */
type Especifica = { texto: string; conta: PrecoEmTresLinhas | null; valor?: number | null; estimativa?: Estimativa };

/** A faixa publicada de um serviço (30 – 100), ou `null` quando é «desde», por unidade ou não tem. */
function faixaDoServico(servico: string): { de: number; ate: number } | null {
  const preco = PRECOS[servico];
  if (!preco || preco.minimo == null || preco.maximo == null || preco.unidade) return null;
  // Um «desde» não tem faixa — salvo quando o tecto é só da estimativa (os monos, d63).
  if (/^desde\b/.test(preco.etiqueta) && !preco.tectoSoNaEstimativa) return null;
  return { de: preco.minimo, ate: preco.maximo };
}

/** Os serviços sem conta pelas respostas: a estimativa é a faixa (ou o «desde») publicada. */
// A montagem saiu daqui a 26-11-2026 (d132): conta-se pela tabela (`tabela-da-montagem.ts`).
const SEM_CONTA_PELAS_RESPOSTAS: readonly string[] = ["recolha_monos", "jardinagem"];

/**
 * A ESTIMATIVA DO QUE O CLIENTE ESCOLHEU — a do site e a da app (R12). Desde a
 * d6 (03-11-2026) é uma linha só, «Estimativa», e só quando há o que estimar:
 * os móveis peça a peça com os andares, o entulho pela quantidade com os
 * andares, a faixa do espaço, a mudança pela tipologia, o esvaziamento pela
 * tipologia, a manutenção pelo tipo, o topo da faixa pelo acesso — e, nos
 * serviços sem perguntas de preço (monos, montagem, jardinagem), a faixa
 * publicada. A linha geral do serviço («Preço de referência») saiu. A conta em
 * três linhas é a da estimativa. A nota, sempre. E o porquê.
 */
export function referenciaDoPedido(p: PedidoParaReferencia): ReferenciaDoPedido {
  return referenciaEValor(p).referencia;
}

/**
 * O número da estimativa, sem IVA (o piso numa faixa ou num «desde», o topo no
 * topo), ou null sem número — para as contas do browser (o registo do
 * simulador, d59). Não se mostra, nem sai pela R12.
 */
export function valorDaReferencia(p: PedidoParaReferencia): number | null {
  return referenciaEValor(p).valor;
}

/**
 * A ESTIMATIVA DA GRELHA, com a forma (valor, faixa, «desde») — d61, 16-11-2026.
 * Só para o motor de custos (custo-do-trabalho.ts) saber o chão e o tecto; não
 * muda nada do que se mostra. `null` quando a conta não é por esta grelha
 * (mudança, manutenção) ou não há número.
 */
export function estimativaDaGrelha(p: PedidoParaReferencia): Estimativa | null {
  return referenciaEValor(p).estimativa;
}

function referenciaEValor(p: PedidoParaReferencia): { referencia: ReferenciaDoPedido; valor: number | null; estimativa: Estimativa | null } {
  const linhas: LinhaDeReferencia[] = [];
  const porque: string[] = [];

  const ajuste = ajusteAprendido(p.servico, p);
  const razoes = razoesDoAcesso(p);
  const daEstimativa = (e: Estimativa): Especifica => {
    const final = comAjuste(e, ajuste);
    return { texto: escritaDaEstimativa(final), conta: contaDaEstimativa(final), valor: numeroDaEstimativa(final), estimativa: final };
  };
  let especifica: Especifica | null = null;
  /** O acesso difícil moveu a referência para o topo da faixa? (senão, entra na proposta) */
  let acessoNoTopo = false;
  /** O entulho e os móveis por peça dizem o acesso à sua maneira (os andares na conta): as razões não se repetem. */
  let acessoDito = false;
  /** A mudança conta os andares na tabela; a manutenção e «Outro serviço» não têm faixa. */
  const acessoConta = !["mudanca", "manutencao_casa", "outro"].includes(p.servico);

  // Os monos com as peças contadas pela mesma tabela das peças (d59, 16-11-2026): um sofá custa o mesmo nos dois.
  const monosComPecas = p.servico === "recolha_monos" && !!p.itens && contaDosItens(p.itens).quantos > 0;
  if ((p.servico === "recolha_moveis" && p.movelModo === "item" && p.itens) || monosComPecas) {
    // Os móveis por peça (d6 v2): peça a peça, nunca abaixo da recolha mínima (d7), mais os andares por trabalho — um valor fixo.
    acessoDito = true;
    const v = valorDosMoveis(p.itens ?? {}, p.acesso);
    if (v) {
      especifica = daEstimativa({ tipo: "valor", valor: v.valor });
      porque.push(...porqueDosItens(v.itens), ...linhasDosAndares(v.sup, p.acesso));
    } else {
      porque.push(...linhasDosAndares(suplementoDosAndares(p.acesso), p.acesso));
    }
  } else if (p.servico === "recolha_moveis") {
    // Por volume (o modo de sempre do simulador do site) não há conta (d6): a proposta sai das
    // fotografias, e a conta por peça fica dita, com a recolha mínima (d7).
    especifica = daEstimativa({ tipo: "proposta" });
    porque.push(
      `Por volume, o parceiro faz a proposta a partir das fotografias. Por peça: ${PECAS_EM_TEXTO} + IVA; recolha mínima ${euros(RECOLHA_MINIMA_DOS_MOVEIS)} + IVA.`,
    );
  } else if (eEsvaziamentoDeEspaco(p.servico) && p.volume) {
    // Garagem, sótão e cave (29-10-2026): a faixa do volume, e o topo com acesso difícil.
    const e = estimativaDoEspaco(p.servico, p.volume, razoes.length > 0);
    acessoNoTopo = !!e;
    especifica = daEstimativa(
      !e ? { tipo: "proposta" } : razoes.length > 0 ? { tipo: "topo", de: e.de, ate: e.ate, motivo: PELO_ACESSO } : { tipo: "faixa", de: e.de, ate: e.ate },
    );
    if (!e) porque.push("Sem saber quanto há, a proposta sai das fotografias.");
  } else if (p.servico === "mudanca" && p.mudanca?.tipologia) {
    // A mudança à hora (13-10-2026): a tabela, que já conta os andares e os km.
    // Desde 11-11-2026, o preço público: o «desde» dos parceiros com 2 pessoas, ou a referência.
    // Desde 11-11-2026 em intervalo, com a proteção na referência; num T3 ou maior, a equipa de 3.
    const o = orcamentoDaMudanca({ ...p.mudanca, protecao: true });
    const pp = precoPublicoConhecido();
    const tip = p.mudanca.tipologia ?? null;
    const lista: HorasDaLista = { horas: horasDaMudanca(tip, p.mudanca.desmontagem === true, 2), pessoas: pessoasParaACasa(tip, 2) };
    const casa: CasaDaLista = { tipologia: tip, desmontagem: p.mudanca.desmontagem === true };
    const desde = totalDesdeDaLista(pp, lista, casa);
    especifica = {
      texto: estimativaDaMudanca(o, pp, lista, casa),
      conta: desde != null ? tres(desde[0], desde[1], true) : tres(o.totalSemIvaMinimo, o.totalSemIvaMaximo),
      valor: desde != null ? desde[0] : o.totalSemIvaMinimo,
    };
    porque.push(...porqueDaMudanca(p.mudanca, o));
  } else if (p.servico === "recolha_entulho" && (p.entulho || p.acesso)) {
    // O entulho (d4, 03-11-2026): os sacos um a um, o granel ao mesmo preço (d7), e os andares por trabalho.
    acessoDito = true;
    const estado = p.entulho?.estado ?? null;
    const medida = p.entulho?.medida ?? null;
    const q = medida ? quantidadeDoEntulho(medida, estado) : null;
    const v = medida ? valorDoEntulho(q, p.acesso) : null;
    if (medida && medida.tipo === "acima") {
      especifica = daEstimativa({ tipo: "proposta" });
      porque.push(porqueDaQuantidade(medida, null));
    } else if (medida && v) {
      const e: Estimativa =
        v.valor.tipo === "faixa" ? { tipo: "faixa", de: v.valor.de, ate: v.valor.ate } : v.valor.tipo === "desde" ? { tipo: "desde", de: v.valor.de } : { tipo: "proposta" };
      especifica = daEstimativa(e);
      porque.push(porqueDaQuantidade(medida, v.ref, q?.unidade === "m3"));
      if (v.ref.valor.tipo === "orcamento") porque.push(`Acima de ${MAIOR_VOLUME_DO_ENTULHO} m³, o parceiro faz a proposta a partir das fotografias.`);
      else porque.push(...linhasDosAndares(v.sup, p.acesso));
    } else {
      if (estado) porque.push("Sem a quantidade, a proposta sai das fotografias.");
      porque.push(...linhasDosAndares(suplementoDosAndares(p.acesso), p.acesso));
    }
    if (estado === "chao") porque.push("No chão, a granel: o tempo de carga entra na proposta.");
    if (estado === "misto") porque.push("O que está por ensacar: o tempo de carga entra na proposta.");
  } else if ((p.servico === "esvaziamento_casa" || p.servico === "esvaziamento_apartamento") && p.tipologia) {
    // O esvaziamento pela tipologia da grelha publicada; o recheio e o acesso posicionam-no na faixa.
    const r = estimativaDoEsvaziamento(p.servico, p.tipologia, p.recheio, razoes.length > 0);
    if (r) {
      const { linha: t, estimativa: e } = r;
      acessoNoTopo = t.maximo != null;
      especifica = daEstimativa(e);
      porque.push(`${t.tipo}: a linha da grelha do esvaziamento.`);
      if (e.tipo === "inicio") porque.push("Pouca coisa: o início da faixa.");
      if (p.recheio === "muito") porque.push(t.maximo != null ? "Muito cheia: o topo da faixa." : `Muito cheia: ${ENTRA_NA_PROPOSTA}.`);
    }
  } else if (p.servico === "manutencao_casa" && p.manutencao) {
    // Reparações e remodelações pela grelha por tipo (d1 v2, 03-11-2026, `MANUTENCAO_POR_TIPO`).
    const m = p.manutencao;
    const g = grelhaDaManutencao(m);
    const tipo = nomeDaOpcao(TIPOS_DE_TRABALHO, m.tipoDeTrabalho);
    const quanto = nomeDaOpcao(QUANTO_TRABALHO, m.quantoTrabalho);
    // «Remodelação, uma remodelação» diz-se uma vez.
    const oQue = m.tipoDeTrabalho === "remodelacao" && m.quantoTrabalho === "remodelacao" ? tipo : [tipo, quanto && tipo ? minusculaDe(quanto) : quanto].filter(Boolean).join(", ");
    if (g && g.estimativa) {
      // O «desde 57 €» de «Outro trabalho» é o mínimo do serviço: diz-se que a proposta sai da descrição.
      const doMinimo = g.estimativa.tipo === "desde" && !g.porDivisao && g.estimativa.de === PRECOS.manutencao_casa.minimo;
      const final = comAjuste(g.estimativa, ajuste);
      const texto = escritaDaEstimativa(final);
      especifica = g.porDivisao
        ? { texto: texto.replace(/\.$/, " por divisão."), conta: null, valor: numeroDaEstimativa(final) }
        : { texto, conta: contaDaEstimativa(final), valor: numeroDaEstimativa(final) };
      if (oQue) porque.push(doMinimo ? `${oQue}: a proposta sai da descrição e das fotografias.` : `${oQue}: a linha da grelha da manutenção.`);
    } else if (g) {
      especifica = daEstimativa({ tipo: "proposta" });
      if (oQue) porque.push(`${oQue}: o parceiro faz a proposta a partir da descrição e das fotografias.`);
    } else if (oQue) {
      porque.push(`${oQue}: a proposta sai da descrição e das fotografias.`);
    }
    if (g?.nota) porque.push(g.nota);
    const rep = nomeDaOpcao(REPETICOES, m.repeticao);
    if (rep && m.repeticao !== "pontual") porque.push(`${rep}: ${ENTRA_NA_PROPOSTA}.`);
  }

  if (p.servico === "montagem_moveis") {
    // A montagem pela tabela (d132, 26-11-2026): peça a peça pela operação, os extras e o mínimo do serviço.
    acessoDito = true;
    const r = p.montagem ?? lerRespostasDaMontagem({});
    const andar = p.acesso?.floor != null ? numeroDoAndar(p.acesso.floor) : null;
    const c = contaDaMontagem(r, { andar, semElevador: p.acesso?.hasElevator === "no" });
    if (c) {
      especifica = daEstimativa({ tipo: "valor", valor: c.total });
      const op = OPERACOES_DA_MONTAGEM.find((o) => o.id === c.operacao)?.nome ?? "";
      for (const x of c.pecas) porque.push(`${op}: ${x.quantidade} × ${x.nome} × ${euros(x.unitario)} = ${euros(x.subtotal)} + IVA.`);
      for (const e of c.extras) porque.push(`${e.rotulo}: +${euros(e.valor)} + IVA.`);
      if (c.peloMinimo) porque.push(`O mínimo do serviço: ${euros(MINIMO_DA_MONTAGEM)} + IVA.`);
    } else {
      especifica = daEstimativa({ tipo: "desde", de: MINIMO_DA_MONTAGEM });
      porque.push(r.operacao ? "Sem as peças contadas, a proposta sai da descrição e das fotografias." : "Diga se é para montar, desmontar ou os dois, e quantas peças.");
    }
    if (r.cozinha) porque.push(COZINHA_SO_POR_ORCAMENTO);
  }

  // Os outros serviços com faixa (os monos, o apartamento sem tipologia): o acesso leva ao topo.
  if (!especifica && razoes.length > 0 && acessoConta && !acessoDito && !eEsvaziamentoDeEspaco(p.servico)) {
    const f = faixaDoServico(p.servico);
    if (f) {
      especifica = daEstimativa({ tipo: "topo", de: f.de, ate: f.ate, motivo: PELO_ACESSO });
      acessoNoTopo = true;
    }
  }
  // Os serviços sem perguntas de preço (monos, montagem, jardinagem): a estimativa é a faixa (ou o «desde») publicada.
  if (!especifica && SEM_CONTA_PELAS_RESPOSTAS.includes(p.servico)) {
    const preco = PRECOS[p.servico];
    if (preco?.minimo != null) {
      especifica = daEstimativa(preco.maximo != null && (!/^desde\b/.test(preco.etiqueta) || preco.tectoSoNaEstimativa) ? { tipo: "faixa", de: preco.minimo, ate: preco.maximo } : { tipo: "desde", de: preco.minimo });
    }
  }
  if (acessoConta && !acessoDito) for (const r of razoes) porque.push(`${r}: ${acessoNoTopo ? "o topo da faixa" : ENTRA_NA_PROPOSTA}.`);

  // O extra da desmontagem pela tabela da montagem (d132): nas recolhas e na mudança, numa linha à parte.
  const extra = p.desmontarPecas ? extraDaDesmontagem(p.servico, p.desmontarPecas) : null;

  // A localidade: só a regra publicada (a mudança conta os km acima de 50). Fora das zonas, a proposta depende da zona.
  if (p.localidade && localidadeServida(p.localidade) === false) {
    porque.push(`${p.localidade.trim()}: a proposta depende da zona (os parceiros trabalham em ${ZONAS_EM_FRASE}).`);
  }
  if (ajuste.porque) porque.push(ajuste.porque);

  if (especifica) linhas.push({ rotulo: ROTULO_DA_ESTIMATIVA, texto: especifica.texto });
  if (extra && p.desmontarPecas) {
    const rotulo = rotuloDoExtraDaDesmontagem(p.servico);
    linhas.push({ rotulo, texto: `${valorSemEComIva(extra.valor)}.` });
    porque.push(`${rotulo}: ${pecasEmTexto(p.desmontarPecas)}, pela tabela da montagem (${p.servico === "mudanca" ? "75 % da montagem e da desmontagem somadas" : "metade da montagem"}).`);
  }
  return { referencia: { linhas, nota: NOTA_DOS_PRECOS, conta: especifica?.conta ?? null, porque }, valor: especifica?.valor != null ? especifica.valor + (extra?.valor ?? 0) : null, estimativa: especifica?.estimativa ?? null };
}


/**
 * A REFERÊNCIA EM TRÊS LINHAS — «Serviço / IVA / Total» (02-11-2026, o resumo
 * do Pedir na app de cliente). Os mesmos números das linhas de cima: os do
 * pedido (os móveis por item, o espaço com o volume, a mudança com o tamanho da
 * casa, o entulho pela quantidade, o esvaziamento pela tipologia, o topo pelo
 * acesso) e, sem eles, a faixa (ou o «desde») do serviço. `null` quando o preço
 * não cabe numa conta destas (por hora sem tipologia, o entulho sem quantidade,
 * «Outro serviço»): aí ficam as linhas.
 */
export function contaDaReferencia(p: PedidoParaReferencia): PrecoEmTresLinhas | null {
  return referenciaDoPedido(p).conta;
}

/** Uma linha como se lê no ecrã: «Rótulo: texto». */
export const linhaEscrita = (l: LinhaDeReferencia) => `${l.rotulo}: ${l.texto}`;

/* ── O corpo da R12 ──────────────────────────────────────────────────── */

const ANDAR = (v: unknown) => (typeof v === "string" && v.length <= 20 ? v : typeof v === "number" && Number.isFinite(v) ? v : null);
const ELEVADOR = (v: unknown) => (typeof v === "string" && v.length <= 20 ? v : null);
const TIPOLOGIAS = ["itens", "T0", "T1", "T2", "T3", "T4+"] as const;

function ponta(v: unknown): { floor: string | number | null; hasElevator: string | null } | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  return { floor: ANDAR(o.floor ?? o.andar), hasElevator: ELEVADOR(o.hasElevator ?? o.elevador) };
}

/**
 * Lê o corpo da R12 sem confiar em nada. `null` se o serviço não vier.
 *
 * O corpo de sempre (a app de hoje): `{ servico, movelModo?, itens?, volume?,
 * acessoDificil?, acessoDoEspaco?, estacionamento?, tipologia?, kmPercurso?,
 * origem?, destino?, desmontagem?, entulho?: { estado, modo, sacos, volume } }`.
 *
 * E o de 03-11-2026 (d1), com os ids das perguntas da R7
 * (`simulador-por-categoria.ts`): `entulho` (o estado), `tipoDeSaco`,
 * `quantidade`, `ensacados`, `porEnsacar`, `entulhoVolume`; `tipologia` e
 * `recheio` no esvaziamento; `tipoDeTrabalho`, `quantoTrabalho`, `materiais`,
 * `repeticao` na manutenção; `floor`, `hasElevator`, `parkingDistance`;
 * `localidade`; `descricao` e `fotografias` (para o ajuste aprendido).
 */
export function lerPedidoParaReferencia(corpo: unknown): PedidoParaReferencia | null {
  if (!corpo || typeof corpo !== "object") return null;
  const c = corpo as Record<string, unknown>;
  if (typeof c.servico !== "string" || !/^[a-z_]{2,40}$/.test(c.servico)) return null;
  const p: PedidoParaReferencia = { servico: c.servico };
  if (c.movelModo === "item" || c.movelModo === "carga") p.movelModo = c.movelModo;
  if (c.itens && typeof c.itens === "object") {
    const i = c.itens as Record<string, unknown>;
    p.itens = { pequeno: inteiro(i.pequeno), medio: inteiro(i.medio), grande: inteiro(i.grande) };
  }
  if (typeof c.volume === "string" && c.volume.length <= 20) p.volume = c.volume;
  // Garagem, sótão e cave (d5, 31-10-2026): a app manda a resposta do acesso e o
  // estacionamento, e o «acesso difícil» decide-se aqui, pela regra do simulador.
  const curto = (v: unknown) => (typeof v === "string" && v.length <= 40 ? v : null);
  if (c.acessoDificil === true || acessoDificilDoEspaco(c.servico, curto(c.acessoDoEspaco), curto(c.estacionamento ?? c.parkingDistance))) p.acessoDificil = true;
  if (eEsvaziamentoDeEspaco(c.servico) && curto(c.acessoDoEspaco)) p.acessoDoEspaco = curto(c.acessoDoEspaco);
  if (c.servico === "mudanca") {
    const tipologia = TIPOLOGIAS.find((t) => t === c.tipologia) ?? null;
    const km = typeof c.kmPercurso === "number" && Number.isFinite(c.kmPercurso) && c.kmPercurso >= 0 && c.kmPercurso < 5000 ? c.kmPercurso : null;
    // d132b (26-11-2026): num pedido novo a desmontagem não soma horas — é o extra pela tabela (`desmontarPecas`).
    const desmontagem = !desmontagemSoPelaTabela(c) && lerDesmontagem(c.desmontagem) === true;
    p.mudanca = { tipologia, kmPercurso: km, desmontagem, origem: ponta(c.origem), destino: ponta(c.destino) };
  } else {
    // O andar, o elevador e o estacionamento (d1): levam a faixa ao topo.
    const acesso = lerAcesso({ floor: c.floor, hasElevator: c.hasElevator, parkingDistance: c.parkingDistance ?? c.estacionamento, pecasNoElevador: c.pecasNoElevador });
    if (acesso.floor || acesso.hasElevator || acesso.parkingDistance) p.acesso = acesso;
  }
  if (c.servico === "recolha_entulho") {
    const e = lerEntulho(c);
    if (e) p.entulho = e;
  }
  if (c.servico === "esvaziamento_casa" || c.servico === "esvaziamento_apartamento") {
    const t = lerTipologiaDoEsvaziamento(c.servico, c.tipologia);
    if (t) p.tipologia = t;
    const r = lerRecheio(c.recheio);
    if (r) p.recheio = r;
  }
  if (c.servico === "manutencao_casa") p.manutencao = lerManutencao(c);
  if (c.servico === "montagem_moveis") p.montagem = lerRespostasDaMontagem(c);
  // O extra da desmontagem pela tabela (d132): só onde existe, e só com peças.
  if (c.servico === "recolha_moveis" || c.servico === "recolha_monos" || c.servico === "mudanca") {
    const d = lerPecasDaMontagem(c.desmontarPecas);
    if (Object.keys(d).length > 0) p.desmontarPecas = d;
  }
  const localidade = curto(c.localidade);
  if (localidade && localidade.trim()) p.localidade = localidade.trim();
  if (typeof c.descricao === "string" && c.descricao.trim()) p.descricao = c.descricao.trim().slice(0, 2000);
  const fotografias = inteiroDaResposta(c.fotografias, 50);
  if (fotografias != null) p.fotografias = fotografias;
  return p;
}

/* ── O simulador do site, pelo mesmo caminho ───────────────────────────── */

/** O que o formulário do simulador do site sabe (`src/app/simulador/types.ts`). */
export type FormularioDoSimulador = {
  serviceType?: string;
  movelMode?: "carga" | "item";
  movelItemsPequeno?: number;
  movelItemsMedio?: number;
  movelItemsGrande?: number;
  volumeTier?: string;
  acessoDoEspaco?: string;
  entulhoState?: string;
  entulhoQuantidade?: string;
  entulhoQuantidadeEnsacados?: string;
  entulhoQuantidadePorEnsacar?: string;
  entulhoQuantidadeIncerta?: boolean;
  /** A carga escolhida («carrinha», «camiao_caixa», «camiao_lixo», «incerto»). */
  entulhoVolume?: string;
  floor?: string;
  hasElevator?: string;
  parkingDistance?: string;
  /** As peças grandes cabem no elevador? (d60) */
  pecasNoElevador?: string;
  tipologia?: string;
  /** Esvaziamento: quão cheia está (`RECHEIOS`). */
  recheio?: string;
  originAccess?: { floor?: string; hasElevator?: string; difficultAccess?: boolean };
  destinationAccess?: { floor?: string; hasElevator?: string; difficultAccess?: boolean };
  movingDistance?: { distanceKm?: number };
  address?: { city?: string };
  /** A montagem (d132): os mesmos ids do simulador por categoria. */
  operacaoDaMontagem?: string;
  pecasDaMontagem?: Record<string, number>;
  fixarAParede?: number;
  retirarEmbalagens?: boolean;
  cozinhaNaMontagem?: boolean;
  /** Nas recolhas e na mudança (d132): as peças a desmontar, pela tabela da montagem. */
  desmontarPecas?: Record<string, number>;
  /** Um pedido de mudança novo (d132b): o acesso difícil não soma as horas da desmontagem. */
  desmontagemSoPelaTabela?: boolean;
};

/**
 * O FORMULÁRIO DO SITE NO CORPO DA R12 — 03-11-2026 (d1, a orquestra). O
 * simulador do site lê a referência por `lerPedidoParaReferencia` e
 * `referenciaDoPedido`, como a R12: para o mesmo pedido, o site e a app dizem o
 * mesmo número e o mesmo porquê. O site conta o entulho em sacos (as cargas já
 * convertidas, `SACOS_POR_CARGA`) — menos a carga no chão, que vai a granel
 * (d4); a mudança, com a desmontagem do «acesso difícil» de cada ponta só num
 * pedido antigo (d132b, 26-11-2026: num novo, a desmontagem é o extra pela
 * tabela da montagem, e o formulário vivo é sempre novo).
 */
export function corpoDoSimuladorDoSite(f: FormularioDoSimulador): Record<string, unknown> | null {
  const s = f.serviceType;
  if (!s) return null;
  const corpo: Record<string, unknown> = { servico: s };
  if (s === "recolha_moveis") {
    corpo.movelModo = f.movelMode;
    if (f.movelMode === "item") corpo.itens = { pequeno: f.movelItemsPequeno ?? 0, medio: f.movelItemsMedio ?? 0, grande: f.movelItemsGrande ?? 0 };
  }
  if (eEsvaziamentoDeEspaco(s)) {
    corpo.volume = f.volumeTier;
    corpo.acessoDoEspaco = f.acessoDoEspaco;
  }
  if (s === "recolha_entulho") {
    corpo.entulho = f.entulhoState === "bigbags" ? "ensacado" : f.entulhoState;
    if (f.entulhoState === "misto") {
      corpo.ensacados = f.entulhoQuantidadeEnsacados;
      corpo.porEnsacar = f.entulhoQuantidadePorEnsacar;
    }
    const cargaNoChao = f.entulhoState === "chao" && CARGAS_DO_ENTULHO.some((c) => c.id === f.entulhoVolume);
    if (cargaNoChao) {
      // No chão, «Enche uma carrinha» é entulho solto: a granel, pela grelha por m³ (d4, 03-11-2026).
      corpo.entulhoVolume = f.entulhoVolume;
    } else if (!f.entulhoQuantidadeIncerta && f.entulhoQuantidade) {
      corpo.tipoDeSaco = "pequeno";
      corpo.quantidade = f.entulhoQuantidade;
    }
  }
  if (s === "esvaziamento_casa" || s === "esvaziamento_apartamento") {
    // A tipologia e o recheio do esvaziamento (d22, 10-11-2026), quando o formulário os tem.
    if (f.tipologia) corpo.tipologia = f.tipologia;
    if (f.recheio) corpo.recheio = f.recheio;
  }
  if (s === "montagem_moveis") {
    corpo.operacaoDaMontagem = f.operacaoDaMontagem;
    corpo.pecasDaMontagem = f.pecasDaMontagem;
    corpo.fixarAParede = f.fixarAParede;
    corpo.retirarEmbalagens = f.retirarEmbalagens === true;
    corpo.cozinhaNaMontagem = f.cozinhaNaMontagem === true;
  }
  if (f.desmontarPecas && (s === "recolha_moveis" || s === "recolha_monos" || s === "mudanca")) corpo.desmontarPecas = f.desmontarPecas;
  if (s === "mudanca") {
    corpo.tipologia = f.tipologia;
    corpo.kmPercurso = f.movingDistance?.distanceKm;
    if (desmontagemSoPelaTabela(f)) corpo.desmontagemSoPelaTabela = true;
    else corpo.desmontagem = acessoDificilNumaPonta(f);
    corpo.origem = f.originAccess;
    corpo.destino = f.destinationAccess;
  } else {
    corpo.floor = f.floor;
    corpo.hasElevator = eAoNivelDaRua(f.floor) ? undefined : f.hasElevator;
    corpo.parkingDistance = f.parkingDistance;
    if (f.pecasNoElevador) corpo.pecasNoElevador = f.pecasNoElevador;
  }
  corpo.localidade = f.address?.city;
  return corpo;
}

/** O número da estimativa do formulário do site, sem IVA (d59) — a mesma conta. */
export function valorDoSimuladorDoSite(f: FormularioDoSimulador): number | null {
  const pedido = lerPedidoParaReferencia(corpoDoSimuladorDoSite({ ...f, desmontagemSoPelaTabela: true }));
  return pedido ? valorDaReferencia(pedido) : null;
}

/** A referência do formulário do site — a mesma conta da R12. */
export function referenciaDoSimuladorDoSite(f: FormularioDoSimulador): ReferenciaDoPedido | null {
  // O formulário vivo é sempre um pedido novo (d132b).
  const pedido = lerPedidoParaReferencia(corpoDoSimuladorDoSite({ ...f, desmontagemSoPelaTabela: true }));
  return pedido ? referenciaDoPedido(pedido) : null;
}
