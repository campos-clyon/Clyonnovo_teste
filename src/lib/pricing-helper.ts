import { getSimulatorSettings } from "./db";
import type { SimulatorSettingKey, SimulatorSettingsMap } from "./simulator-settings";
import { createSimulatorSettingsMap } from "./simulator-settings";
import type { LaborCost } from "../app/simulador/types";
import {
  MINIMO_DA_MUDANCA_DUAS_PESSOAS,
  MINIMO_DE_HORAS,
  acessoDificilNumaPonta,
  desmontagemSoPelaTabela,
  horasEstimadas,
  minimoDaMudancaDaEquipa,
  pessoasDoMotor,
  precoPorHoraDaEquipa,
  orcamentoDaMudanca,
  tipologiaDoTexto,
  type Tipologia,
} from "./tabela-das-mudancas";
import {
  NA_REFERENCIA_DA_MUDANCA,
  desdeDaListaEmTexto,
  estimativaPelaLista,
  exemploDaListaEmTexto,
  minimoDaMudancaParaOModelo,
  oQueOExemploLeva,
  precoPublicoConhecido,
  regrasDaMudancaParaOModelo,
} from "./preco-publico-das-mudancas";
import {
  ENTULHO_ATE_10_SACOS,
  ENTULHO_POR_VOLUME,
  ESVAZIAMENTO_POR_ESPACO,
  ESVAZIAMENTO_POR_TIPOLOGIA,
  NOME_DO_TAMANHO,
  PRECOS,
  MONOS_SEM_PECAS_CONTADAS,
  MANUTENCAO_POR_TIPO,
  MINIMO_DA_MANUTENCAO,
  NOTA_DOS_MATERIAIS,
  MINIMO_DE_SACOS,
  PECAS_DE_REFERENCIA,
  PRECO_DA_PRIMEIRA_GRANDE,
  PRECO_POR_ITEM,
  PRECO_POR_SACO,
  RECOLHA_MINIMA_DOS_MOVEIS,
  RECOLHA_POR_ANDAR_COM_ELEVADOR,
  RECOLHA_POR_ANDAR_E_PECA_GRANDE,
  RECOLHA_POR_ANDAR_SEM_ELEVADOR,
  valorDasGrandes,
  celulaDaManutencao,
  eEsvaziamentoDeEspaco,
  estimativaDoEspaco,
  pecaEmLinha,
  precoDaPeca,
  precoDosSacos,
  type QuantoDaManutencao,
} from "./precos-publicos";
import { acessoDificilDoEspaco } from "./perguntas-do-espaco";
import { ATENDIMENTO } from "./promessas-publicas";
import {
  MINIMO_DA_MONTAGEM,
  contaDaMontagem,
  extraDaDesmontagem,
  lerPecasDaMontagem,
  lerRespostasDaMontagem,
  pecasEmTexto,
  rotuloDoExtraDaDesmontagem,
} from "./tabela-da-montagem";
import { PESO_DO_SACO, SACOS_POR_BIG_BAG, SACOS_POR_METRO_CUBICO } from "./sacos-de-entulho";
import { comIva, comIvaEscrito, euros, semIvaEscrito, type AcessoDoEntulho, type Valor } from "./quanto-custa";
import {
  estimativaDoEsvaziamento,
  quantidadeDoEntulhoDoPedido,
  valorDoEntulho,
  valorDosMoveis,
  type Estimativa,
  type ItensDosMoveis,
  type QuantidadeDoEntulho,
  type ValorDosMoveis,
} from "./preco-de-referencia";
import {
  QUANTO_TRABALHO,
  TIPOS_DE_TRABALHO,
  lerAcesso,
  lerManutencao,
  lerRecheio,
  lerTipologiaDoEsvaziamento,
  nomeDaOpcao,
  razoesDoAcessoDificil,
} from "./respostas-do-simulador";

/*
 * O MÍNIMO DO ENTULHO É O DOS 10 SACOS DA GRELHA — 17-10-2026. Era 90 €. O
 * dono pôs os 10 sacos a 40–50 € sem IVA, e escolheu baixar o mínimo do
 * simulador para 40 €: o orçamento automático não pede mais do que a grelha
 * pública promete.
 */
export const MINIMO_DO_ENTULHO = ENTULHO_ATE_10_SACOS.minimo;

/*
 * O QUE O MODELO LÊ SOBRE PREÇOS SAI DAS FONTES — 25-10-2026.
 *
 * As instruções ao Gemini tinham a sua própria tabela: 3,00 € por saco de
 * entulho, mudanças a 70 €/h com 7 horas de base e mínimo de 210 €, peças
 * soltas com outros números. O site dizia outra coisa. Passam a ser escritas
 * a partir de `precos-publicos.ts` e `tabela-das-mudancas.ts`.
 *
 * E dizem o mesmo que o motor (25-10-2026, à noite): a grelha não acrescenta o
 * tempo de ensacar — ensacado, no chão ou misto, o preço é a linha da grelha,
 * como em `entulhoPelaGrelha`. O tempo de ensacar só conta nas horas.
 */
export const GRELHA_DO_ENTULHO_PARA_O_MODELO = [
  "ENTULHO — A GRELHA PUBLICADA (valores sem IVA, o que o cliente paga):",
  // Os sacos um a um (d4, 03-11-2026): `PRECO_POR_SACO`, até 10 o mínimo de 10.
  `  - Sacos pequenos (de ${PESO_DO_SACO}): ${PRECO_POR_SACO.minimo.toFixed(2).replace(".", ",")} a ${PRECO_POR_SACO.maximo.toFixed(2).replace(".", ",")} € s/IVA por saco; até ${MINIMO_DE_SACOS} sacos conta o mínimo de ${MINIMO_DE_SACOS}: ${ENTULHO_ATE_10_SACOS.minimo} a ${ENTULHO_ATE_10_SACOS.maximo} € s/IVA`,
  `  - Big bags: cada um conta como ${SACOS_POR_BIG_BAG} sacos (${(SACOS_POR_BIG_BAG * PRECO_POR_SACO.minimo).toFixed(2).replace(".", ",")} a ${(SACOS_POR_BIG_BAG * PRECO_POR_SACO.maximo).toFixed(2).replace(".", ",")} € s/IVA por big bag)`,
  // A granel ao mesmo preço dos sacos (d7, 04-11-2026): era a grelha por m³, desde 120 €.
  `  - A granel (entulho solto, medido em m³): ao mesmo preço dos sacos, contados a ${SACOS_POR_METRO_CUBICO} sacos por m³:`,
  ...ENTULHO_POR_VOLUME.map((v) => `  - ${v.m3} m³ (≈ ${v.sacos} sacos): ${v.de}–${v.ate} € s/IVA`),
  `  - Acima de ${ENTULHO_POR_VOLUME[ENTULHO_POR_VOLUME.length - 1].m3} m³ (cerca de ${ENTULHO_POR_VOLUME[ENTULHO_POR_VOLUME.length - 1].sacos} sacos): proposta com fotografias (confidence "low")`,
  "  - Ensacado, no chão ou misto, o tempo de ensacar não se soma ao preço: contam-se os sacos (no chão, a granel, os sacos que o volume faz)",
  // Os andares por trabalho (d4, 03-11-2026): a mesma conta da referência e do motor (`suplementoDosAndares`).
  `  - Andares, por trabalho (não por m³): +${RECOLHA_POR_ANDAR_COM_ELEVADOR} € s/IVA por andar com elevador (também o pequeno), +${RECOLHA_POR_ANDAR_SEM_ELEVADOR} € s/IVA por andar sem elevador; o estacionamento a mais de 30 m ou difícil conta como mais um andar sem elevador (+${RECOLHA_POR_ANDAR_SEM_ELEVADOR} €); no rés-do-chão nada; se não se sabe se há elevador, não se soma (o parceiro confirma)`,
  `    Exemplo: 50 sacos num 2.º andar com elevador pequeno, estacionamento até 20 m → ${50 * PRECO_POR_SACO.minimo}–${50 * PRECO_POR_SACO.maximo} + ${2 * RECOLHA_POR_ANDAR_COM_ELEVADOR} = ${50 * PRECO_POR_SACO.minimo + 2 * RECOLHA_POR_ANDAR_COM_ELEVADOR}–${50 * PRECO_POR_SACO.maximo + 2 * RECOLHA_POR_ANDAR_COM_ELEVADOR} € s/IVA (não há outra taxa de estacionamento no entulho)`,
].join("\n");

/*
 * A MANUTENÇÃO DA CASA POR TIPO DE TRABALHO — 03-11-2026 (d1 v2, aprovada pelo
 * dono): a grelha de `MANUTENCAO_POR_TIPO`, escrita para o modelo. O mesmo que
 * a referência da app e do site diz.
 */
function celulaParaOModelo(trabalho: string, quanto: QuantoDaManutencao): string {
  const c = celulaDaManutencao(trabalho, quanto);
  if (!c) return "proposta com fotografias";
  const cel = c.celula;
  if (cel.tipo === "faixa") return `${cel.de}–${cel.ate} €`;
  if (cel.tipo === "desde") return `desde ${cel.de} €${cel.porDivisao ? " por divisão" : ""}`;
  return "proposta com fotografias";
}
export const GRELHA_DA_MANUTENCAO_PARA_O_MODELO = [
  `MANUTENÇÃO DA CASA — A GRELHA POR TIPO (valores sem IVA, o que o cliente paga; mínimo ${MINIMO_DA_MANUTENCAO} € s/IVA):`,
  ...Object.keys(MANUTENCAO_POR_TIPO).map(
    (t) =>
      `  - ${nomeDaOpcao(TIPOS_DE_TRABALHO, t) ?? t}: ${QUANTO_TRABALHO.map((q) => `${q.nome.toLowerCase()} ${celulaParaOModelo(t, q.id as QuantoDaManutencao)}`).join(" | ")}`,
  ),
  `  - Materiais: ${NOTA_DOS_MATERIAIS.pintura} ${NOTA_DOS_MATERIAIS.remodelacao.replace(/^O valor/, "Na remodelação, o valor")} Nos outros: ${NOTA_DOS_MATERIAIS.outros.charAt(0).toLowerCase()}${NOTA_DOS_MATERIAIS.outros.slice(1)} Sem multiplicador de materiais.`,
].join("\n");

/*
 * O ENTULHO DO MOTOR É O DA GRELHA — 25-10-2026.
 *
 * O motor contava o entulho pela fórmula de custo (combustível + pessoal +
 * custos fixos, com a margem) e somava-lhe 3 € por saco ensacado: 10 sacos
 * passavam dos 100 €, quando a grelha publicada diz 40 a 50 €. Agora o preço
 * do entulho é a linha da grelha que cabe à quantidade, pela mesma conta da
 * calculadora da página (`referenciaDoEntulho`):
 *   · os sacos um a um desde 03-11-2026 (d4), até 10 o mínimo de 10: a faixa
 *     (a estimativa é o topo da faixa);
 *   · a granel, até 5 m³, os sacos que o volume faz, ao mesmo preço (d7,
 *     04-11-2026; era o «desde» da grelha por m³);
 *   · acima de 5 m³: proposta com fotografias, com uma referência pelos sacos
 *     e a confiança em baixo.
 * Sem quantidade não há linha da grelha: devolve null, e o pedido fica a
 * pedir a quantidade.
 */
export type EntulhoPelaGrelha = {
  sacos: number;
  m3: number;
  /** A estimativa sem IVA. */
  semIva: number;
  /** O intervalo sem IVA — o piso é sempre o da grelha. */
  minimo: number;
  maximo: number;
  /** A linha da grelha, para as notas. */
  linha: string;
  /** Acima do último volume da grelha: a proposta vem das fotografias. */
  proposta: boolean;
};

const arredondar = (v: number) => Math.round(v * 100) / 100;

/*
 * E OS ANDARES — 03-11-2026 (d4): `valorDoEntulho`, a MESMA função da R12 e do
 * simulador do site (preco-de-referencia.ts): os sacos um a um, o granel pelos
 * sacos que faz (d7, 04-11-2026), e os andares por trabalho somados às duas
 * pontas. O estacionamento longe conta aí como mais um andar — por isso, no
 * entulho, não há a taxa fixa do estacionamento difícil.
 */
export function entulhoPelaConta(q: QuantidadeDoEntulho | null, acesso?: AcessoDoEntulho | null): EntulhoPelaGrelha | null {
  const conta = valorDoEntulho(q, acesso);
  if (!conta) return null;
  const { ref, sup, valor } = conta;
  const s = sup.valor;
  const comAndares = (linha: string) =>
    s > 0
      ? `${linha} + ${s} € s/IVA dos andares (${RECOLHA_POR_ANDAR_COM_ELEVADOR} € por andar com elevador, ${RECOLHA_POR_ANDAR_SEM_ELEVADOR} € sem)`
      : linha;
  const sacos = `${Math.max(ref.sacos, MINIMO_DE_SACOS)} sacos × ${PRECO_POR_SACO.minimo}–${PRECO_POR_SACO.maximo} €`;
  if (valor.tipo === "faixa" && ref.valor.tipo === "faixa") {
    return {
      sacos: ref.sacos,
      m3: ref.m3,
      semIva: valor.ate,
      minimo: valor.de,
      maximo: valor.ate,
      linha: comAndares(
        `Grelha do entulho: ${q?.unidade === "m3" ? `a granel ≈ ${ref.m3} m³ = ` : ""}${sacos} = ${ref.valor.de} a ${ref.valor.ate} € s/IVA`,
      ),
      proposta: false,
    };
  }
  // Acima da grelha: proposta com fotografias, com a referência pelos sacos (d7; era 144 €/m³).
  // O ponto é o mesmo de dentro da grelha, o topo (d22, 10-11-2026): era o piso, e 201
  // sacos davam 804 € quando 200 davam 960 € — o preço descia com mais entulho.
  const ultimo = ENTULHO_POR_VOLUME[ENTULHO_POR_VOLUME.length - 1].m3;
  const pelosSacos = precoDosSacos(ref.sacos);
  return {
    sacos: ref.sacos,
    m3: ref.m3,
    semIva: arredondar(pelosSacos.ate + s),
    minimo: arredondar(pelosSacos.de + s),
    maximo: arredondar(pelosSacos.ate + s),
    linha: comAndares(
      `Grelha do entulho: ≈ ${ref.m3} m³, acima de ${ultimo} m³ — proposta com fotografias (referência ${sacos} = ${pelosSacos.de} a ${pelosSacos.ate} € s/IVA)`,
    ),
    proposta: true,
  };
}

/** O entulho escrito à mão («50», «4m3», «22 bigbags») — a mesma leitura do pedido gravado. */
export function entulhoPelaGrelha(quantidade: string | null | undefined, acesso?: AcessoDoEntulho | null): EntulhoPelaGrelha | null {
  return entulhoPelaConta(quantidadeDoEntulhoDoPedido({ entulhoQuantidade: quantidade ?? undefined }), acesso);
}

/*
 * OS MÓVEIS POR PEÇA NO MOTOR — 03-11-2026 (d6 v2: *«essas mudanças são para o
 * nosso motor de preços do app e do site»*). `valorDosMoveis`, a MESMA função
 * da R12: peça a peça, nunca abaixo da recolha mínima (d7, 04-11-2026), mais os
 * andares por trabalho. A Mesa e o backoffice vêem o mesmo número que a app e o
 * site. `null` sem peças.
 */
/*
 * E OS MONOS COM AS PEÇAS CONTADAS — d59, 16-11-2026. Um sofá era 50 € na
 * recolha de móveis e 100 € (o topo da faixa) na de monos. Com as peças
 * contadas (o seletor, a lista ou a descrição), os monos contam-se pela mesma
 * tabela (`valorDosMoveis`); sem elas, a faixa publicada (`monosPelaFaixa`).
 */
export const SERVICOS_POR_PECA: readonly string[] = ["recolha_moveis", "recolha_monos"];

export function moveisPorPeca(input: FastEstimateInput): ValorDosMoveis | null {
  if (!SERVICOS_POR_PECA.includes(input.serviceType ?? "") || input.movelMode !== "item") return null;
  return valorDosMoveis(
    { pequeno: Number(input.movelItemsPequeno) || 0, medio: Number(input.movelItemsMedio) || 0, grande: Number(input.movelItemsGrande) || 0 },
    { floor: input.floor, hasElevator: input.hasElevator, parkingDistance: input.parkingDistance, pecasNoElevador: input.pecasNoElevador },
  );
}

/*
 * O PONTO DA FAIXA NO MOTOR — 10-11-2026 (d22). Uma regra só para todas as
 * faixas publicadas que o motor conta (o entulho, dentro e acima da grelha, o
 * esvaziamento pela tipologia, os monos): o valor do pedido é o TOPO da faixa —
 * a regra que o entulho já seguia desde 25-10-2026 —, o início quando a R12 diz
 * «o início da faixa» (pouca coisa), e o «desde» quando só há «desde». O mínimo
 * e o máximo do pedido são sempre os da faixa. A garagem, o sótão e a cave têm a
 * regra publicada deles (`estimativaDoEspaco`: o meio, ou o topo com acesso
 * difícil) e ficam como estão.
 */
export function pontoDaEstimativa(e: Estimativa): { de: number; ate: number; valor: number } | null {
  switch (e.tipo) {
    case "faixa":
    case "topo":
      return { de: e.de, ate: e.ate, valor: e.ate };
    case "inicio":
      return { de: e.de, ate: e.ate, valor: e.de };
    case "desde":
      return { de: e.de, ate: e.de, valor: e.de };
    case "valor":
      return { de: e.valor, ate: e.valor, valor: e.valor };
    case "proposta":
      return null;
  }
}

/** Uma faixa publicada já posta no seu ponto, com a linha para as notas. */
export type FaixaPublicada = { de: number; ate: number; valor: number; linha: string };

const semAcentosDoMotor = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * A tipologia do esvaziamento — a chave de `ESVAZIAMENTO_POR_TIPOLOGIA`: a dita
 * no pedido (a da grelha, ou a da mudança, «T1» → «T0/T1»), ou a que a descrição
 * diz («T2», «moradia»). `null` sem nenhuma.
 */
export function tipologiaDoEsvaziamentoDoPedido(input: FastEstimateInput): string | null {
  const svc = input.serviceType ?? "";
  if (svc !== "esvaziamento_casa" && svc !== "esvaziamento_apartamento") return null;
  const daGrelha = lerTipologiaDoEsvaziamento(svc, input.tipologia);
  if (daGrelha) return daGrelha;
  const pelaMudanca = (t: Tipologia | null): string | null =>
    t === "T0" || t === "T1" ? "T0/T1" : t === "T2" ? "T2" : t === "T3" ? "T3" : t === "T4+" ? "T4" : null;
  const t = pelaMudanca(tipologiaDoTexto(input.tipologia)) ?? pelaMudanca(tipologiaDoTexto(input.description));
  if (t) return lerTipologiaDoEsvaziamento(svc, t);
  if (/\b(moradia|vivenda)\b/.test(semAcentosDoMotor(input.description ?? ""))) return lerTipologiaDoEsvaziamento(svc, "moradia");
  return null;
}

/** O andar sem elevador ou o estacionamento longe/difícil — as razões da R12 para o topo da faixa. */
function acessoDificilDoPedido(input: FastEstimateInput): boolean {
  return razoesDoAcessoDificil(lerAcesso({ floor: input.floor, hasElevator: input.hasElevator, parkingDistance: input.parkingDistance })).length > 0;
}

/**
 * O ESVAZIAMENTO DE CASA E DE APARTAMENTO PELA TIPOLOGIA — 10-11-2026 (d22). O
 * motor ignorava a tipologia: um T2, publicado a 320–420 €, saía a 250 € (o
 * mínimo de zona de Lisboa). Agora é a linha da grelha, posta na faixa como a
 * R12 a põe (`estimativaDoEsvaziamento`), no ponto do motor. `null` sem
 * tipologia: fica a conta de sempre.
 */
export function esvaziamentoPelaTipologia(input: FastEstimateInput): FaixaPublicada | null {
  const svc = input.serviceType ?? "";
  const r = estimativaDoEsvaziamento(svc, tipologiaDoEsvaziamentoDoPedido(input), lerRecheio(input.recheio), acessoDificilDoPedido(input));
  const p = r ? pontoDaEstimativa(r.estimativa) : null;
  if (!r || !p) return null;
  const faixa = r.linha.maximo != null ? `${r.linha.minimo} a ${r.linha.maximo} €` : `desde ${r.linha.minimo} €`;
  return { ...p, linha: `Grelha do esvaziamento (${r.linha.tipo}): ${faixa} s/IVA → ${p.valor} € s/IVA` };
}

/**
 * OS MONOS PELA FAIXA PUBLICADA — 10-11-2026 (d22): a faixa de
 * `PRECOS.recolha_monos`, sem IVA. Desde a d59 (16-11-2026) o ponto guardado é o
 * MEIO da faixa (era o topo: um mono qualquer valia o mesmo que o pior caso), e
 * o topo com acesso difícil — a regra da garagem. Só sem as peças contadas.
 * Era a fórmula de custo com um mínimo de 48,78 € por item. A carga completa
 * (8 ou mais itens, ou «enche a caixa de um camião») não tem linha publicada e
 * fica com a conta de sempre.
 */
export function monosPelaFaixa(input: FastEstimateInput, cargaCompleta: boolean): FaixaPublicada | null {
  if (input.serviceType !== "recolha_monos" || cargaCompleta) return null;
  const preco = PRECOS.recolha_monos;
  if (preco?.minimo == null || preco.maximo == null) return null;
  const p = pontoDosMonos(preco.minimo, preco.maximo, acessoDificilDoPedido(input), MONOS_SEM_PECAS_CONTADAS);
  return { ...p, linha: `Faixa dos monos: ${preco.minimo} a ${preco.maximo} € s/IVA → ${p.valor} € s/IVA${p.valor === preco.maximo ? " (o topo, pelo acesso difícil)" : " (os monos sem peças contadas)"}` };
}

/**
 * O ponto dos monos sem peças (d59): o ponto dado (desde o acerto da d63, os 65 € de
 * `MONOS_SEM_PECAS_CONTADAS`; sem ele, o meio da faixa), nunca abaixo do piso; o topo
 * com acesso difícil.
 */
export function pontoDosMonos(de: number, ate: number, acessoDificil: boolean, ponto?: number): { de: number; ate: number; valor: number } {
  const normal = Math.min(ate, Math.max(de, ponto ?? Math.round((de + ate) / 2)));
  return { de, ate, valor: acessoDificil ? ate : normal };
}

/** As palavras que contam um item mas não dizem o tamanho dele. */
/* ──────────────────────────────────────────────────────────────────────────
 * A MANUTENÇÃO DA CASA PELA GRELHA — 17-11-2026 (d71, o CEO e o dono).
 *
 * O motor não lia a grelha da manutenção (`MANUTENCAO_POR_TIPO`, a mesma que o
 * simulador e a R12 usam em `grelhaDaManutencao`): ia à fórmula de custo e ao
 * mínimo de zona, e dava 240 € a «trocar uma torneira» — quando a grelha diz
 * 57–100 € + IVA. Agora lê as respostas do simulador (o tipo e o tamanho do
 * trabalho) e, quando o pedido não as traz (o WhatsApp, o formulário curto),
 * tira-as da descrição. Sem célula com número (uma proposta com fotografias, ou
 * nada que se perceba), fica o «desde» publicado do serviço, nunca o mínimo de
 * zona.
 * ────────────────────────────────────────────────────────────────────────── */

/** O tipo de trabalho dito numa frase («trocar uma torneira» → canalização). `null` quando não se percebe. */
export function tipoDeTrabalhoDoTexto(texto: string | null | undefined): string | null {
  const t = semAcentosDoMotor(texto ?? "");
  if (!t.trim()) return null;
  if (/\bremodela/.test(t)) return "remodelacao";
  if (/\bpint(ar|ura|or)\b/.test(t)) return "pintura";
  if (/torneira|canaliz|autoclismo|esgoto|entupi|\bcanos?\b|fuga de agua|sifao|esquentador|lava-?loica|\bralo\b/.test(t)) return "canalizacao";
  if (/eletric|electric|\btomadas?\b|interruptor|disjuntor|quadro eletrico|candeeiro|lampada|\bluz(es)?\b/.test(t)) return "electricidade";
  if (/carpint|dobradica|rodape|\bportas?\b|roupeiro|soalho|\bmadeira\b/.test(t)) return "carpintaria";
  if (/repara|arranjar|consert|prateleira|pendurar|silicone|estore|fechadura/.test(t)) return "pequenas_reparacoes";
  return null;
}

/** Quanto trabalho a frase diz: várias pequenas, uma divisão, uma remodelação; senão, uma pequena. */
export function quantoTrabalhoDoTexto(texto: string | null | undefined, tipo: string | null): string {
  const t = semAcentosDoMotor(texto ?? "");
  if (tipo === "remodelacao") return "remodelacao";
  if (/\b(divisao|sala|quarto|cozinha|casa de banho|wc)\s+(inteir[ao]|toda|completa)\b|\b(toda a|a casa toda|casa inteira)\b/.test(t)) return "uma_divisao";
  if (/\b(varias|varios|algumas|alguns|umas|uns|tres|quatro|cinco)\b|\b[2-9]\s/.test(t)) return "varias_pequenas";
  return "uma_pequena";
}

/**
 * A MONTAGEM DE MÓVEIS PELA TABELA — 26-11-2026 (d132). As peças pela operação
 * (montar, desmontar a metade, os dois a 75 % da soma), os extras e o mínimo do
 * serviço — a mesma conta da R12 e do simulador (`contaDaMontagem`). Sem as
 * peças, o «desde» publicado (o mínimo).
 */
export function montagemPelaTabela(input: FastEstimateInput): FaixaPublicada | null {
  if (input.serviceType !== "montagem_moveis") return null;
  const r = lerRespostasDaMontagem(input as unknown as Record<string, unknown>);
  const andar = floorNumber(input.floor);
  const c = contaDaMontagem(r, { andar, semElevador: input.hasElevator === "no" });
  if (c) {
    const linhaDasPecas = c.pecas.map((p) => `${p.quantidade} × ${p.nome} ${p.unitario} €`).join(" + ");
    const extras = c.extras.map((e) => ` + ${e.rotulo} ${e.valor} €`).join("");
    return {
      de: c.total,
      ate: c.total,
      valor: c.total,
      linha: `Tabela da montagem (${c.operacao}): ${linhaDasPecas}${extras} = ${c.antesDoMinimo} €${c.peloMinimo ? ` → mínimo ${MINIMO_DA_MONTAGEM} €` : ""} s/IVA (${comIva(c.total)} € c/IVA)${c.cozinha ? "; a cozinha à parte, por orçamento" : ""}`,
    };
  }
  const m = MINIMO_DA_MONTAGEM;
  return { de: m, ate: m, valor: m, linha: `Montagem: proposta com fotografias — desde ${m} € s/IVA (${comIva(m)} € c/IVA), o «desde» publicado` };
}


export function manutencaoPelaGrelha(input: FastEstimateInput): FaixaPublicada | null {
  if (input.serviceType !== "manutencao_casa") return null;
  const r = lerManutencao(input as unknown as Record<string, unknown>);
  const tipo = r.tipoDeTrabalho ?? tipoDeTrabalhoDoTexto(input.description);
  const quanto = r.quantoTrabalho ?? (tipo ? quantoTrabalhoDoTexto(input.description, tipo) : null);
  const dito = r.tipoDeTrabalho && r.quantoTrabalho ? "" : " (lido na descrição)";
  const c = tipo && quanto ? celulaDaManutencao(tipo, quanto) : null;
  const qual = c ? `${nomeDaOpcao(TIPOS_DE_TRABALHO, c.trabalho) ?? c.trabalho}, ${(nomeDaOpcao(QUANTO_TRABALHO, c.quanto) ?? c.quanto).toLowerCase()}` : null;
  if (c && c.celula.tipo === "faixa") {
    const { de, ate } = c.celula;
    return {
      de,
      ate,
      valor: ate,
      linha: `Grelha da manutenção (${qual}${dito}): ${de} a ${ate} € s/IVA (${comIva(de)} a ${comIva(ate)} € c/IVA) → ${ate} € s/IVA`,
    };
  }
  if (c && c.celula.tipo === "desde") {
    const de = c.celula.de;
    const porDivisao = c.celula.porDivisao ? " por divisão" : "";
    return { de, ate: de, valor: de, linha: `Grelha da manutenção (${qual}${dito}): desde ${de} € s/IVA (${comIva(de)} € c/IVA)${porDivisao}` };
  }
  // Uma proposta com fotografias, ou nada que se perceba: o «desde» publicado do serviço.
  const m = MINIMO_DA_MANUTENCAO;
  return {
    de: m,
    ate: m,
    valor: m,
    linha: `Manutenção${qual ? ` (${qual}${dito})` : ""}: proposta com fotografias — desde ${m} € s/IVA (${comIva(m)} € c/IVA), o «desde» publicado`,
  };
}

const PALAVRAS_SEM_TAMANHO = /^(monos?|movel|moveis|eletrodomestico|electrodomestico)/;

/**
 * AS PEÇAS DE UM PEDIDO DESCRITO EM TEXTO — 10-11-2026 (d22). A lista de itens
 * do pedido (`heavyItems`) ou a descrição, cada peça pelo seu tamanho
 * (`classifyItem`). `null` quando não se identifica nenhuma peça, ou quando a
 * descrição fala da casa toda («tudo», «carga completa»).
 */
export function pecasDoTexto(input: FastEstimateInput): ItensDosMoveis | null {
  const itens: ItensDosMoveis = { pequeno: 0, medio: 0, grande: 0 };
  let quantos = 0;
  const somar = (frase: string, n: number) => {
    if (!(n > 0)) return;
    const t = classifyItem(frase);
    itens[t] = (itens[t] ?? 0) + n;
    quantos += n;
  };
  const lista = (input.heavyItems ?? []).filter((x) => typeof x === "string" && x.trim());
  if (lista.length > 0) {
    for (const x of lista) somar(x, 1);
  } else {
    const descritos = itensDescritos(input.description ?? "");
    if (!descritos) return null;
    // «monos», «móveis», «eletrodomésticos» não dizem que peça é: a lista pode ser só uma parte.
    if (descritos.some((d) => PALAVRAS_SEM_TAMANHO.test(semAcentosDoMotor(d.frase)))) return null;
    for (const d of descritos) somar(d.frase, d.quantidade);
  }
  return quantos > 0 ? itens : null;
}

/**
 * OS MÓVEIS DESCRITOS EM TEXTO PELA TABELA — 10-11-2026 (d22). O pedido que diz
 * as peças por palavras (o WhatsApp, os contactos, o backoffice, o simulador
 * sem o seletor das peças) conta-se como o seletor: peça a peça
 * (`PRECO_POR_ITEM`), nunca abaixo da recolha mínima, mais os andares —
 * `valorDosMoveis`, a mesma da R12. Com o volume escolhido («enche uma
 * carrinha»…) a lista escrita pode ser só uma parte, e fica a conta de sempre.
 */
export function moveisPelaDescricao(input: FastEstimateInput): ValorDosMoveis | null {
  if (!SERVICOS_POR_PECA.includes(input.serviceType ?? "") || input.movelMode === "item") return null;
  if (input.volumeTier && input.volumeTier !== "incerto") return null;
  const itens = pecasDoTexto(input);
  if (!itens) return null;
  return valorDosMoveis(itens, { floor: input.floor, hasElevator: input.hasElevator, parkingDistance: input.parkingDistance, pecasNoElevador: input.pecasNoElevador });
}

/** «40 € s/IVA (49,20 € c/IVA)» — o sem IVA nunca sozinho, nem no que o modelo lê. */
const comOIvaAoLado = (v: Valor) => `${semIvaEscrito(v)} s/IVA (${comIvaEscrito(v)} c/IVA)`;
const valorExacto = (valor: number): Valor => ({ tipo: "exacto", valor });
function faixaDasFontes(p: { minimo?: number | null; maximo?: number | null } | undefined, onde: string): Valor {
  if (p?.minimo == null) throw new Error(`${onde} sem preço em precos-publicos.ts`);
  return p.maximo != null ? { tipo: "faixa", de: p.minimo, ate: p.maximo } : { tipo: "desde", de: p.minimo };
}

/** As peças de referência do site, uma por linha, para os exemplos do modelo. */
export const PECAS_PARA_O_MODELO = PECAS_DE_REFERENCIA.map(
  (p) => `    ${pecaEmLinha(p)} s/IVA (${euros(comIva(precoDaPeca(p)))} c/IVA)`,
).join("\n");

/*
 * OS ITENS SOLTOS E A CARGA COMPLETA PELA GRELHA PUBLICADA — 10-11-2026 (d28).
 *
 * A estrutura de custos que o motor manda ao modelo ainda tinha a sua tabela,
 * escrita à mão: um mínimo por item que o site nunca publicou, um «desconto de
 * eficiência» por cima dele, e valores por zona para a carga completa e o
 * esvaziamento (a Margem Sul, Almada, Lisboa…), abaixo das faixas por tipologia.
 * A d8 (28-10-2026) tinha-os tirado do prompt (`prompt-do-orcamento.ts`); aqui
 * ficaram «para outra decisão». Passam a ser as linhas das fontes — a tabela das
 * peças, a recolha mínima, os andares, a faixa dos monos e as tipologias do
 * esvaziamento —, cada número sem IVA com o valor com IVA ao lado. O teste da
 * orquestra (regra t) chumba os números antigos.
 */
export const ITENS_SOLTOS_PARA_O_MODELO = [
  `  Móveis por peça, a tabela do site: ${(["pequeno", "medio", "grande"] as const)
    .map((t) =>
      t === "grande"
        ? `${NOME_DO_TAMANHO[t]} ${comOIvaAoLado(valorExacto(PRECO_DA_PRIMEIRA_GRANDE))} a primeira e ${comOIvaAoLado(valorExacto(PRECO_POR_ITEM.grande))} cada uma das seguintes`
        : `${NOME_DO_TAMANHO[t]} ${comOIvaAoLado(valorExacto(PRECO_POR_ITEM[t]))}`,
    )
    .join("; ")}. As peças somam-se uma a uma.`,
  `  Recolha mínima dos móveis: ${comOIvaAoLado(valorExacto(RECOLHA_MINIMA_DOS_MOVEIS))} — a soma das peças nunca fica abaixo dela.`,
  `  Andares, por trabalho e depois do mínimo: +${comOIvaAoLado(valorExacto(RECOLHA_POR_ANDAR_COM_ELEVADOR))} por andar com elevador; sem elevador, +${comOIvaAoLado(valorExacto(RECOLHA_POR_ANDAR_E_PECA_GRANDE))} por andar e por peça grande, nunca menos de ${comOIvaAoLado(valorExacto(RECOLHA_POR_ANDAR_SEM_ELEVADOR))} por andar. A peça grande que não cabe no elevador conta como escada.`,
  `  Monos: com as peças contadas, a mesma tabela das peças (um sofá custa o mesmo nos móveis e nos monos); sem elas, ${comOIvaAoLado(faixaDasFontes(PRECOS.recolha_monos, "recolha_monos"))}: ${comOIvaAoLado(valorExacto(MONOS_SEM_PECAS_CONTADAS))}, e o topo com acesso difícil.`,
].join("\n");

/** A carga completa e o esvaziamento de casa ou apartamento: as faixas publicadas, uma por linha. */
export const CARGA_COMPLETA_PARA_O_MODELO = [
  `  - Uma divisão cheia ou uma carga completa sem ser a casa toda: ${comOIvaAoLado(faixaDasFontes({ minimo: PRECOS.esvaziamento_casa?.minimo }, "esvaziamento_casa"))}`,
  ...ESVAZIAMENTO_POR_TIPOLOGIA.map((t) => `  - ${t.tipo}: ${comOIvaAoLado(faixaDasFontes(t, t.chave))}`),
].join("\n");

/**
 * Carrega todas as configurações de preços ativas do backoffice
 * E devolve um objeto formatado pronto para o Gemini
 */
export async function getActivePricingRulesForGemini() {
  try {
    const settings = await getSimulatorSettings();
    console.log("[pricing-helper] Configurações carregadas:", settings?.length ?? 0, "itens");

    if (!settings || settings.length === 0) {
      console.warn("[pricing-helper] Nenhuma configuração de preços encontrada, usando defaults");
      return getDefaultPricingRules();
    }

    // Converter array para mapa utilizável
    const settingsMap = createSimulatorSettingsMap(settings);

    // Formatar para Gemini (texto legível)
    const result = formatPricingRulesForGemini(settingsMap);
    console.log("[pricing-helper] ✓ Preçário formatado para Gemini (" + result.length + " chars)");
    return result;
  } catch (error) {
    console.error("[pricing-helper] ❌ Erro ao carregar configurações:", error);
    console.log("[pricing-helper] Usando defaults como fallback");
    return getDefaultPricingRules();
  }
}

/**
 * Devolve um mapa estruturado dos preços atuais para cálculos backend
 */
export async function getActivePricingMap(): Promise<SimulatorSettingsMap> {
  try {
    const settings = await getSimulatorSettings();
    console.log("[pricing-helper] getActivePricingMap: Carregados", settings?.length ?? 0, "itens");
    const map = createSimulatorSettingsMap(settings);
    console.log("[pricing-helper] ✓ Mapa de preços criado");
    return map;
  } catch (error) {
    console.error("[pricing-helper] ❌ Erro ao carregar mapa de preços:", error);
    const fallback = createSimulatorSettingsMap([]);
    console.log("[pricing-helper] Usando fallback com defaults");
    return fallback;
  }
}

/**
 * Formata as regras de preço (com fórmula de custo real) em texto legível para o Gemini.
 * Lê os valores configuráveis da DB para que o Gemini use sempre os valores actuais.
 */
/*
 * O TEMPO E OS AGRAVAMENTOS, PARA O MODELO — d59, 16-11-2026: escritos a partir
 * de `TEMPO_DO_MOTOR`, `FULL_LOAD_ITEM_THRESHOLD` e `ESTACIONAMENTO_DIFICIL_EXTRA`,
 * as mesmas constantes que `estimateLaborHours` e `calculateFastEstimate` usam.
 */
const minutos = (h: number) => `${Math.round(h * 60)} min`;
const horas = (h: number) => `${String(h).replace(".", ",")} h`;
export const tempoParaOModelo = (): string => [
  `RECOLHA / MONOS / ESVAZIAMENTO — ITENS SOLTOS (1 a ${FULL_LOAD_ITEM_THRESHOLD - 1} itens):`,
  `  - ${minutos(TEMPO_DO_MOTOR.primeiroItem)} a primeira peça e ${minutos(TEMPO_DO_MOTOR.itemSeguinte)} cada uma das seguintes`,
  `  - Sem elevador: × ${String(TEMPO_DO_MOTOR.semElevador).replace(".", ",")} no tempo total`,
  `  - Elevador pequeno: × ${String(TEMPO_DO_MOTOR.elevadorPequeno).replace(".", ",")} no tempo total`,
  `  - Sem elevador, acima do 2.º andar: +${minutos(TEMPO_DO_MOTOR.porAndarAcimaDoSegundo)} por andar a mais`,
  `  - Estacionamento difícil: +${minutos(TEMPO_DO_MOTOR.estacionamentoDificil)}`,
  `  - Desmontagem: +${minutos(TEMPO_DO_MOTOR.desmontagem)} (em tempo, sem taxa em euros)`,
  "",
  `RECOLHA / ESVAZIAMENTO — CARGA COMPLETA (${FULL_LOAD_ITEM_THRESHOLD} ou mais itens, ou esvaziamento de casa):`,
  `  - Base: ${horas(TEMPO_DO_MOTOR.cargaCompleta)}`,
  `  - Sem elevador: ${horas(TEMPO_DO_MOTOR.cargaCompletaSemElevador)}`,
  `  - Elevador pequeno: ${horas(TEMPO_DO_MOTOR.cargaCompletaElevadorPequeno)}`,
  `  - Estacionamento difícil ou desmontagem: +${horas(TEMPO_DO_MOTOR.cargaCompletaAcessoDificil)}`,
  `  - Nunca menos de ${horas(TEMPO_DO_MOTOR.minimo)} por trabalho`,
].join("\n");

export const agravamentosParaOModelo = (): string => [
  "AGRAVAMENTOS (adicionais ao preço final s/IVA):",
  `  - Estacionamento difícil (taxa fixa): +${ESTACIONAMENTO_DIFICIL_EXTRA} € — só na fórmula de custo; nas grelhas publicadas (peças, monos, entulho, esvaziamento, garagem/sótão/cave) não se soma`,
  "  - A desmontagem NÃO tem taxa em euros: conta só no tempo (acima).",
].join("\n");

/** O texto das regras que o modelo lê — exportado para o teste que o compara com o motor (d59). */
export function textoDasRegrasParaOModelo(settingsMap: SimulatorSettingsMap): string {
  return formatPricingRulesForGemini(settingsMap);
}

function formatPricingRulesForGemini(settingsMap: SimulatorSettingsMap): string {
  const custoKm       = settingsMap.custo_km          ?? CUSTO_KM_POR_OMISSAO;
  const custoHoraPess = settingsMap.custo_hora_pessoa  ?? 9;
  const numPessoas    = settingsMap.num_pessoas_equipa ?? 3;
  const overhead      = settingsMap.overhead_por_servico ?? 17.00;
  const margem        = settingsMap.margem_lucro       ?? 0.50;
  const margemPct     = (margem * 100).toFixed(0);
  const fatorMargem   = (1 + margem).toFixed(2);
  const custoHoraEquipa = custoHoraPess * numPessoas;
  const kmLimiteRecolha   = settingsMap.mudanca_km_limite_recolha ?? 70;

  return `ESTRUTURA DE CUSTOS REAIS CLYON (valores atuais do backoffice):

FÓRMULA UNIVERSAL OBRIGATÓRIA:
  custo_combustivel  = distancia_ida_volta_km × ${custoKm.toFixed(2)} €/km
  custo_pessoal      = horas_estimadas × ${numPessoas} pessoas × ${custoHoraPess} €/h = horas × ${custoHoraEquipa} €/h
  overhead_fixo      = ${overhead.toFixed(2)} € por serviço
  custo_total        = custo_combustivel + custo_pessoal + overhead_fixo
  preco_sem_iva      = custo_total × ${fatorMargem}  (margem ${margemPct}% de lucro sobre custo total)
  preco_com_iva      = preco_sem_iva × 1.23

HORÁRIO DE TRABALHO:
  Horário normal: ${ATENDIMENTO}. Fora deste horário requer agendamento prévio com a equipa.

DISTÂNCIAS:
  Recolhas/esvaziamento: distância base→cliente × 2 (ida + volta), até ${kmLimiteRecolha} km. ACIMA de ${kmLimiteRecolha} km a morada é servida por um parceiro local: preço pela tabela normal, SEM deslocação (nunca os km desde a base).
  Mudança: distância origem→destino (sem volta à base). Sem limite de distância.

HORAS ESTIMADAS POR TIPO DE SERVIÇO:

${tempoParaOModelo()}

${GRELHA_DO_ENTULHO_PARA_O_MODELO}
  Mínimo de entulho: ${MINIMO_DO_ENTULHO} € s/IVA (sem mínimo de zona)

${GRELHA_DA_MANUTENCAO_PARA_O_MODELO}

ENTULHO — tabela de TEMPO (só para as horas e a equipa; o preço do entulho é o da grelha):
  - 1 a 10 sacos: 1h
  - 11 a 30 sacos: 1.5h
  - 31 a 80 sacos: 2.5h
  - 81 a 150 sacos: 4h (1 carga)
  - 151 a 240 sacos: 6h (2 cargas)
  - >240 sacos: calcular proporcionalmente
  - Entulho no chão (não ensacado): × 1.3 no tempo
  - Acesso difícil: +30 min

${regrasDaMudancaParaOModelo(precoPublicoConhecido())}

MÍNIMOS — REGRAS DIFERENTES POR TIPO DE SERVIÇO:

ITENS SOLTOS (1 a ${FULL_LOAD_ITEM_THRESHOLD - 1} itens — recolha de móveis / monos) — a grelha publicada no site:
  NÃO aplicar mínimo de zona.
${ITENS_SOLTOS_PARA_O_MODELO}
  EXEMPLOS — as peças de referência publicadas no site:
${PECAS_PARA_O_MODELO}
    Uma mesa com cadeiras é uma peça da tabela, não um valor de carga completa.

ESVAZIAMENTO DE GARAGEM, SÓTÃO E CAVE (29-10-2026) — a grelha publicada, por faixa de volume (s/IVA):
${ESVAZIAMENTO_POR_ESPACO.map((e) => `  - ${e.espaco}: carrinha ${e.faixas.carrinha.de}–${e.faixas.carrinha.ate} € | caixa de camião ${e.faixas.camiao_caixa.de}–${e.faixas.camiao_caixa.ate} € | camião ${e.faixas.camiao_lixo.de}–${e.faixas.camiao_lixo.ate} €`).join("\n")}
  Acesso difícil (alçapão, escada estreita, mais de 10 degraus, parque com horário, estacionamento longe): o topo da faixa, nunca acima.
  Não são carga completa: só a faixa «camião» leva o mínimo de zona. Sem volume ("não sei"): proposta com fotografias.

CARGA COMPLETA (≥${FULL_LOAD_ITEM_THRESHOLD} itens), ESVAZIAMENTO DE CASA/APARTAMENTO — as faixas publicadas no site:
${CARGA_COMPLETA_PARA_O_MODELO}
  Dentro da faixa, o acesso e a distância decidem o lugar: perto, rés-do-chão ou elevador, estacionamento à porta → o início; longe, andares a pé ou acesso difícil → o fim.

ENTULHO: mínimo fixo ${MINIMO_DO_ENTULHO} € s/IVA — sem mínimo de zona
MUDANÇA: ${minimoDaMudancaParaOModelo(precoPublicoConhecido())} — sem mínimo de zona

${agravamentosParaOModelo()}

A URGÊNCIA NÃO ENTRA NO PREÇO DO TRABALHO.
  Marcar para hoje ou amanhã tem uma taxa de agendamento da CLYON, cobrada
  à parte com a reserva, sem IVA. NÃO a somes ao preço: o preço do trabalho
  é do parceiro e é o mesmo em qualquer dia. A taxa é calculada pelo
  sistema, não por ti.

IVA: 23% → preco_com_iva = preco_sem_iva × 1.23

CAMPO LABOR OBRIGATÓRIO NO JSON:
  "labor": {
    "estimatedHours": número de horas estimadas,
    "peopleCount": ${numPessoas},
    "hourlyRatePerPerson": ${custoHoraPess},
    "laborCost": horas × ${custoHoraEquipa}
  }`;
}

/**
 * Devolve as regras padrão com os valores default (fallback quando DB indisponível)
 */
function getDefaultPricingRules(): string {
  // Criar um mapa de defaults e reutilizar o formatador (o import do topo:
  // o `require` que aqui estava falhava em ESM e caía sempre no texto de baixo).
  try {
    const defaultMap = createSimulatorSettingsMap([]);
    return formatPricingRulesForGemini(defaultMap);
  } catch {
    // Fallback de último recurso — texto literal com defaults
    return `ESTRUTURA DE CUSTOS REAIS CLYON (valores default):

FÓRMULA: custo_combustivel (distancia × ${CUSTO_KM_POR_OMISSAO.toFixed(2)} €/km) + custo_pessoal (horas × ${LABOR_PEOPLE}p × ${LABOR_HOURLY_RATE} €/h) + overhead + margem = preço s/IVA
IVA: 23%
HORÁRIO: ${ATENDIMENTO} (fora deste horário requer agendamento prévio)

${tempoParaOModelo()}
Entulho (só o tempo) 1-10 sacos: 1h, 11-30: 1.5h, 31-80: 2.5h, 81-150: 4h | Mudança: pela tipologia (ver abaixo)

${regrasDaMudancaParaOModelo(precoPublicoConhecido())}

MÍNIMOS (REGRA CRÍTICA):
  ITENS SOLTOS (1-${FULL_LOAD_ITEM_THRESHOLD - 1} itens): SEM mínimo de zona — a grelha publicada no site.
${ITENS_SOLTOS_PARA_O_MODELO}
    Exemplos (as peças de referência do site):
${PECAS_PARA_O_MODELO}
  CARGA COMPLETA (≥${FULL_LOAD_ITEM_THRESHOLD} itens) / ESVAZIAMENTO — as faixas publicadas no site:
${CARGA_COMPLETA_PARA_O_MODELO}
  ENTULHO: mínimo ${MINIMO_DO_ENTULHO}€ s/IVA (sem zona) | MUDANÇA: ${minimoDaMudancaParaOModelo(precoPublicoConhecido())}
${GRELHA_DO_ENTULHO_PARA_O_MODELO}
${GRELHA_DA_MANUTENCAO_PARA_O_MODELO}
  RECOLHAS: acima de ${KM_LIMITE_DA_BASE_POR_OMISSAO} km da base → parceiro local, tabela normal sem deslocação. MUDANÇAS: sem limite de distância.
${agravamentosParaOModelo()}
A URGÊNCIA NÃO ENTRA NO PREÇO DO TRABALHO: a taxa de agendamento é da CLYON, à parte e sem IVA, calculada pelo sistema.`;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ESTIMATIVA RÁPIDA LOCAL (sem Gemini)
// Devolve resultado em < 50ms a partir do preçário em memória.
// ─────────────────────────────────────────────────────────────────────────────

import { taxaPorUrgencia, formatarTaxa } from "./taxa-agendamento";

export interface FastEstimateInput {
  serviceType?: string;
  entulhoState?: string;
  entulhoQuantidade?: string;
  entulhoQuantidadeEnsacados?: string;
  floor?: string;
  hasElevator?: string;
  parkingDistance?: string;
  needsDismantling?: string | boolean;
  distanceFromBase?: { distanceKm?: number };
  movingDistance?: { distanceKm?: number };
  originAccess?: { floor?: string; hasElevator?: string; parkingDistance?: string; difficultAccess?: boolean };
  destinationAccess?: { floor?: string; hasElevator?: string; parkingDistance?: string; difficultAccess?: boolean };
  /** Lista de itens pesados descritos pelo cliente (ex: "sofá 3 lugares", "frigorífico") */
  heavyItems?: string[];
  description?: string;
  /** Numa mudança, a tipologia da casa — T0 a T4+, ou «itens». Ver `tabela-das-mudancas.ts`. */
  tipologia?: string;
  /** Estimativa visual de volume escolhida pelo cliente no formulário */
  volumeTier?: "carrinha" | "camiao_caixa" | "camiao_lixo" | "incerto";
  /** Garagem, sótão e cave: a resposta do acesso (`perguntas-do-espaco.ts`). */
  acessoDoEspaco?: string;
  /** Esvaziamento de casa e de apartamento: quão cheia está (`RECHEIOS`, d22). */
  recheio?: string;
  /*
   * O entulho e os móveis como a R12 os lê (03-11-2026, d4 e d6 v2): as
   * respostas da R7 (`entulho`, `tipoDeSaco`, `quantidade`, `ensacados`,
   * `porEnsacar`), a carga e os big bags do site, e as peças.
   */
  entulho?: string;
  tipoDeSaco?: string;
  quantidade?: string | number;
  ensacados?: string | number;
  porEnsacar?: string | number;
  entulhoVolume?: string;
  entulhoQuantidadePorEnsacar?: string;
  entulhoQuantidadeBigBags?: string;
  movelMode?: string;
  movelItemsPequeno?: number | string;
  movelItemsMedio?: number | string;
  movelItemsGrande?: number | string;
  /** As peças grandes cabem no elevador? «sim», «nao», «nao_sei» (d60). */
  pecasNoElevador?: string;
  /** Manutenção da casa: as respostas do simulador (`TIPOS_DE_TRABALHO`, `QUANTO_TRABALHO`), d71. */
  tipoDeTrabalho?: string;
  quantoTrabalho?: string;
  /** A montagem de móveis (d132): os ids do simulador por categoria. */
  operacaoDaMontagem?: string;
  pecasDaMontagem?: Record<string, unknown>;
  fixarAParede?: number | string;
  retirarEmbalagens?: boolean | string;
  cozinhaNaMontagem?: boolean | string;
  /** Nas recolhas e na mudança (d132): as peças a desmontar, pela tabela da montagem. */
  desmontarPecas?: Record<string, unknown>;
  /** Um pedido de mudança novo (d132b): o acesso difícil não soma as horas da desmontagem. */
  desmontagemSoPelaTabela?: boolean;
}

/**
 * OS CAMPOS DO PEDIDO QUE O MOTOR LÊ — 03-11-2026 (d4 e d6 v2). A rota do pedido
 * (`/api/simulador/pedido`) passava ao motor só o serviço, o acesso e a
 * mudança: o entulho, as peças, o volume e a desmontagem ficavam de fora, e a
 * Mesa via outro número. A rota e o teste de contrato usam esta lista.
 */
export const CAMPOS_DO_PEDIDO_PARA_O_MOTOR = [
  "entulho",
  "tipoDeSaco",
  "quantidade",
  "ensacados",
  "porEnsacar",
  "entulhoState",
  "entulhoQuantidade",
  "entulhoQuantidadeEnsacados",
  "entulhoQuantidadePorEnsacar",
  "entulhoQuantidadeBigBags",
  "entulhoVolume",
  "volumeTier",
  "acessoDoEspaco",
  "recheio",
  "needsDismantling",
  "movelMode",
  "movelItemsPequeno",
  "movelItemsMedio",
  "movelItemsGrande",
  "pecasNoElevador",
  "tipoDeTrabalho",
  "quantoTrabalho",
  "operacaoDaMontagem",
  "pecasDaMontagem",
  "fixarAParede",
  "retirarEmbalagens",
  "cozinhaNaMontagem",
  "desmontarPecas",
  "desmontagemSoPelaTabela",
] as const satisfies ReadonlyArray<keyof FastEstimateInput>;

/** Só os campos de `CAMPOS_DO_PEDIDO_PARA_O_MOTOR` que o pedido tem. */
export function camposDoPedidoParaOMotor(order: Record<string, unknown>): Partial<FastEstimateInput> {
  const out: Record<string, unknown> = {};
  for (const c of CAMPOS_DO_PEDIDO_PARA_O_MOTOR) if (order[c] !== undefined && order[c] !== null) out[c] = order[c];
  return out as Partial<FastEstimateInput>;
}

export interface FastEstimateResult {
  ok: boolean;
  source: "local_fast_estimate" | "fallback_reference";
  status: "estimated" | "onsite_required" | "needs_more_info";
  estimatedPriceWithoutVat: number | null;
  vatAmount: number | null;
  estimatedPriceWithVat: number | null;
  estimateMinWithoutVat?: number | null;
  estimateMaxWithoutVat?: number | null;
  estimateMinWithVat?: number | null;
  estimateMaxWithVat?: number | null;
  /** Número de itens determinado de forma determinística (resolveItemCount) — fonte única de verdade. */
  itemCount?: number;
  /** true quando tratado como carga completa (≥ FULL_LOAD_ITEM_THRESHOLD itens ou esvaziamento) */
  isFullLoad?: boolean;
  /**
   * Valor recomendado s/IVA — mais favorável à empresa que o mínimo absoluto.
   * Garantido apenas para cargas completas (zona + distância + dificuldade).
   * Se igual a estimatedPriceWithoutVat, o preço calculado já era suficiente.
   */
  recommendedPriceWithoutVat?: number | null;
  /** recommendedPriceWithoutVat × 1.23 */
  recommendedPriceWithVat?: number | null;
  labor?: LaborCost;
  difficultyLevel: 1 | 2 | 3 | 4 | 5;
  summary: string;
  assumptions: string[];
  missingFields: string[];
  customerMessage: string;
  internalNotes: string[];
  analysisSource: "local_fast_estimate" | "fallback_reference";
  confidence?: "high" | "medium" | "low";
  /**
   * Taxa de agendamento — o que a CLYON cobra por guardar o dia.
   *
   * FORA do preço do trabalho e SEM IVA, de propósito: o preço do trabalho é
   * do profissional e a taxa é da CLYON. Somar as duas num total só é
   * correcto se ninguém aplicar IVA à segunda.
   */
  schedulingFee?: number;
  /** O mesmo em texto, já formatado, para não haver arredondamentos pelo caminho. */
  schedulingFeeLabel?: string;
  /**
   * O preço saiu de uma grelha publicada (d22, 10-11-2026): os móveis por peça,
   * o entulho dentro da grelha, o esvaziamento pela tipologia, os monos, a
   * garagem/sótão/cave e a mudança à hora. A análise com o modelo não lhe mexe.
   */
  pelaGrelha?: boolean;
}

// ─── Ranges de referência por tipo de serviço ─────────────────────────────────
// Valores mínimos de referência INTERNA — nunca mostrar ao cliente como orçamento final
const SERVICE_REFERENCE_RANGES: Record<string, { min: number; max: number; suggested: number }> = {
  recolha_moveis:            { min: 80,  max: 150, suggested: 110 },
  recolha_monos:             { min: 80,  max: 160, suggested: 115 },
  recolha_entulho:           { min: 120, max: 300, suggested: 180 },
  esvaziamento_apartamento:  { min: 250, max: 600, suggested: 380 },
  esvaziamento_casa:         { min: 300, max: 800, suggested: 500 },
  // Garagem, sótão e cave (29-10-2026): o mínimo e o máximo da grelha publicada.
  esvaziamento_garagem:      { min: 120, max: 420, suggested: 240 },
  esvaziamento_sotao:        { min: 150, max: 480, suggested: 295 },
  esvaziamento_cave:         { min: 140, max: 450, suggested: 275 },
  // Armazém, escritório ou loja (d43, 15-11-2026): sem preço publicado; a referência interna é a da casa.
  esvaziamento_empresa:      { min: 300, max: 800, suggested: 500 },
  // O mínimo é o da tabela com a equipa de 2 (3 h × 40 €, d60/d71) — o mais baixo que o motor estima —, e não os 210 € dos 70 €/h de antes (25-10-2026).
  mudanca:                   { min: MINIMO_DA_MUDANCA_DUAS_PESSOAS, max: 500, suggested: 280 },
  outro:                     { min: 100, max: 250, suggested: 160 },
};

/**
 * Estimativa de referência — usada quando não há dados suficientes para
 * calcular pelo preçário CLYON nem o Gemini conseguiu produzir valor.
 * NUNCA mostrar ao cliente como orçamento final.
 * Assegura que nenhum pedido fica com preço 0 ou null.
 */
export function buildReferenceEstimate(
  input: FastEstimateInput,
  kmLimite: number = KM_LIMITE_DA_BASE_POR_OMISSAO,
): FastEstimateResult {
  const svc = input.serviceType ?? "outro";
  const range = SERVICE_REFERENCE_RANGES[svc] ?? SERVICE_REFERENCE_RANGES["outro"];

  const assumptions: string[] = [
    `Tipo de serviço: ${svc}`,
    `Intervalo de referência mínimo para este tipo: ${range.min}€ a ${range.max}€ s/IVA`,
    "Valor sugerido: ponto médio do intervalo de referência",
  ];
  const missingFields: string[] = [];

  let suggestedBase = range.suggested;

  // Ajuste por distância — usar estimativa de zona quando não há km
  const distKm =
    input.distanceFromBase?.distanceKm ??
    input.movingDistance?.distanceKm ??
    null;

  // Longe da base, o parceiro é local (d127): os km desde a base não entram.
  if (foraDaZonaDaBase(svc, input.distanceFromBase?.distanceKm, kmLimite)) {
    assumptions.push(
      `Morada a ${input.distanceFromBase?.distanceKm} km da base (acima de ${kmLimite} km): parceiro local, sem deslocação desde a base`,
    );
  } else if (distKm && distKm > 0) {
    const distExtra = distKm * 2; // 2€/km como referência
    suggestedBase += distExtra;
    assumptions.push(`Distância: ${distKm} km × 2€/km = +${distExtra.toFixed(0)}€`);
  } else {
    // Sem km → usar estimativa de zona
    const cityRef = (input as any).address?.city ?? (input as any).city ?? "";
    const isLisboa = cityRef.toLowerCase().includes("lisboa") || cityRef.toLowerCase().includes("setúbal");
    const refKm = isLisboa ? 20 : 25;
    const distExtra = refKm * 2;
    suggestedBase += distExtra;
    assumptions.push(`Distância não calculada — estimativa ${refKm} km referência (${isLisboa ? "Grande Lisboa" : "zona genérica"}): +${distExtra.toFixed(0)}€`);
    missingFields.push("distância da base");
  }

  // Mão de obra mínima
  const laborHours = estimateLaborHours(input);
  const labor = calculateLaborCost(laborHours);
  suggestedBase += labor.laborCost;
  assumptions.push(`Mão de obra: ${labor.estimatedHours}h × ${labor.peopleCount}p × ${labor.hourlyRatePerPerson}€/h = ${labor.laborCost}€`);

  // IVA
  const vatRate = 0.23;
  const vatAmount = Math.round(suggestedBase * vatRate * 100) / 100;
  const withVat = Math.round((suggestedBase + vatAmount) * 100) / 100;

  // Guardar min/max com mão de obra incluída
  const minWithLabor = Math.round((range.min + labor.laborCost) * 100) / 100;
  const maxWithLabor = Math.round((range.max + labor.laborCost) * 100) / 100;
  const vatRateRef = 0.23;
  const minWithLaborVat = Math.round(minWithLabor * (1 + vatRateRef) * 100) / 100;
  const maxWithLaborVat = Math.round(maxWithLabor * (1 + vatRateRef) * 100) / 100;
  const itemCount = resolveItemCount(input);

  return {
    ok: true,
    source: "fallback_reference",
    status: "onsite_required",
    estimatedPriceWithoutVat: Math.round(suggestedBase * 100) / 100,
    vatAmount,
    estimatedPriceWithVat: withVat,
    estimateMinWithoutVat: minWithLabor,
    estimateMaxWithoutVat: maxWithLabor,
    estimateMinWithVat: minWithLaborVat,
    estimateMaxWithVat: maxWithLaborVat,
    itemCount,
    isFullLoad: itemCount >= FULL_LOAD_ITEM_THRESHOLD,
    labor,
    difficultyLevel: 2,
    confidence: "low",
    summary: "Estimativa de referência interna (dados insuficientes para calcular pelo preçário CLYON).",
    assumptions,
    missingFields,
    customerMessage: "Pedido recebido para análise. A equipa CLYON irá confirmar os dados e entrar em contacto em breve.",
    internalNotes: [
      "ESTIMATIVA DE REFERENCIA — não usar como orçamento final sem revisão da equipa.",
      `Intervalo de referência: ${range.min}€ a ${range.max}€ s/IVA (sem mão de obra)`,
      `Com mão de obra: ${minWithLabor}€ a ${maxWithLabor}€ s/IVA`,
      `Valor sugerido s/IVA: ${Math.round(suggestedBase * 100) / 100}€, c/IVA: ${withVat}€`,
    ],
    analysisSource: "fallback_reference",
  };
}

/**
 * Tenta extrair o número de itens a partir da descrição em texto livre.
 * Usado quando heavyItems não está populado (pedidos via chat ou texto livre).
 * Devolve null se não conseguir determinar com confiança.
 *
 * Estratégia:
 *  1. Detectar palavras de quantidade explícitas: "3 sofás", "uma mesa e duas cadeiras"
 *  2. Contar ocorrências de palavras-chave de mobiliário
 *  3. Se menciona "carga completa", "tudo", "casa", "quarto" → devolver 6 (carga completa)
 */
export function countItemsFromDescription(description: string): number | null {
  if (!description) return null;
  const d = description.toLowerCase();

  // Carga completa explícita → mínimo de zona
  if (FULL_LOAD_KW.some((kw) => d.includes(kw))) return 6;
  const descritos = itensDescritos(description);
  if (!descritos || descritos.length === 0) return null;
  const total = descritos.reduce((a, x) => a + x.quantidade, 0);
  return total > 0 ? total : null;
}

const FULL_LOAD_KW = ["carga completa", "tudo", "toda a casa", "todo o apartamento", "quarto inteiro", "sala inteira", "escritório inteiro"];

/**
 * Os itens que a descrição nomeia, cada um com a quantidade e a frase que o
 * diz («frigorífico bar», «cama de casal») — para contar e para dizer o
 * tamanho. `null` quando a descrição fala da carga completa.
 */
export function itensDescritos(description: string): Array<{ quantidade: number; frase: string }> | null {
  if (!description) return [];
  const d = description.toLowerCase();
  if (FULL_LOAD_KW.some((kw) => d.includes(kw))) return null;

  // Keywords de itens de mobiliário/eletrodomésticos
  const itemKeywords = [
    "sofá", "sofa", "frigorifico", "frigorífico", "arca", "mesa",
    "cadeira", "cama", "colchão", "colchao", "roupeiro", "armário", "armario",
    "estante", "televisão", "televisao", "televisor", "tv", "maquina", "máquina",
    "micro-ondas", "microondas", "forno", "fogão", "fogao", "mesinha", "computador", "secretária", "secretaria",
    "cadeirão", "cadeirao", "banco", "prateleira", "cómoda", "comoda",
    "beliche", "berço", "berco", "bicicleta", "mono", "móvel", "movel",
    "eletrodoméstico", "electrodomestico", "aparador", "vitrine", "poltrona",
  ];

  // Passagem única: cada ocorrência de keyword conta como pelo menos 1 item;
  // se tiver um quantificador (dígito OU palavra numérica) imediatamente
  // antes, usa esse valor. Isto cobre frases mistas como "uma cama com mesa
  // e 1 frigorífico mais uma máquina de lavar" → cama(1) + mesa(1) +
  // frigorífico(1) + máquina(1) = 4 itens, em vez de a primeira estratégia
  // que encontrasse QUALQUER match "ganhar" e ignorar os restantes itens
  // (bug original: a frase acima devolvia 1 em vez de 4).
  const numberWordMap: Record<string, number> = {
    um: 1, uma: 1, dois: 2, duas: 2,
    "três": 3, tres: 3, quatro: 4, cinco: 5,
    seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  };
  const numberWordsPattern = Object.keys(numberWordMap).join("|");
  const combinedRegex = new RegExp(
    `(?:(\\d+|${numberWordsPattern})\\s+)?(${itemKeywords.join("|")})`,
    "gi"
  );

  const matches = [...d.matchAll(combinedRegex)];
  const out: Array<{ quantidade: number; frase: string }> = [];
  let lastEnd = -1;
  for (const m of matches) {
    const start = m.index ?? 0;
    if (start < lastEnd) continue; // match sobreposto com o anterior — já contado
    const qtyToken = m[1]?.toLowerCase();
    let qty = 1;
    if (qtyToken) {
      const asDigit = parseInt(qtyToken, 10);
      qty = !isNaN(asDigit) ? asDigit : numberWordMap[qtyToken] ?? 1;
    }
    lastEnd = start + m[0].length;
    // A frase da peça: a palavra e o que a qualifica, até à vírgula ou ao «e» seguinte.
    const resto = d.slice(lastEnd, lastEnd + 30).split(/[,.;:\n]| e | com | mais /)[0];
    out.push({ quantidade: qty, frase: `${m[2]}${resto}` });
  }
  return out;
}

/**
 * Limite de itens a partir do qual o pedido passa a ser tratado como "carga
 * completa" (4h base + mínimo de zona) em vez de cobrado item a item.
 * Regra de negócio actual da CLYON: 1 a 7 itens cobra por item,
 * 8 ou mais é carga completa. Ponto único de configuração —
 * alterar aqui se a empresa decidir mudar o limite.
 */
export const FULL_LOAD_ITEM_THRESHOLD = 8;

/**
 * É carga completa (base de 4 h e mínimo de zona)?
 *
 * O esvaziamento de casa e de apartamento é sempre. A garagem, o sótão e a
 * cave (29-10-2026) só na faixa «cheio» (enche um camião): uma garagem com
 * meia carrinha não é uma casa inteira, e saía a 220 €. O resto, a partir de
 * `FULL_LOAD_ITEM_THRESHOLD` itens.
 */
export function eCargaCompleta(svc: string | undefined, volumeTier: string | undefined, itemCount: number): boolean {
  if (eEsvaziamentoDeEspaco(svc)) return volumeTier === "camiao_lixo";
  return svc === "esvaziamento_casa" || svc === "esvaziamento_apartamento" || itemCount >= FULL_LOAD_ITEM_THRESHOLD;
}

/**
 * Mapeia a selecção visual de volume ("Enche uma carrinha", "Enche a
 * caixa de um camião", "Enche um camião") para uma contagem de itens
 * equivalente. Usado quando o cliente não descreveu itens nem enviou
 * heavyItems[], mas escolheu o tier de volume no formulário.
 *
 * carrinha      → 4 itens (abaixo do limiar de carga completa)
 * camiao_caixa  → 10 itens (carga completa)
 * camiao_lixo   → 18 itens (carga completa grande)
 * incerto       → null (não usar como fonte)
 */
function volumeTierToItemCount(tier: FastEstimateInput["volumeTier"]): number | null {
  switch (tier) {
    case "carrinha":     return 4;
    case "camiao_caixa": return 10;
    case "camiao_lixo":  return 18;
    default:             return null;
  }
}

/**
 * Determina o número de itens de forma determinística — fonte ÚNICA de
 * verdade, usada tanto no cálculo de horas (estimateLaborHours) como no
 * mínimo por item e mínimo de zona (applyZoneMinimum), e enviada ao Gemini
 * para que nunca tenha de recontar a partir do texto livre.
 *
 * Prioridade: heavyItems[] (lista explícita do simulador) > contagem na
 * descrição (countItemsFromDescription) > volumeTier (selecção visual
 * no formulário) > 1 (conservador — nunca infla o preço por falta de
 * informação).
 */
export function resolveItemCount(input: FastEstimateInput): number {
  const heavyItemCount = input.heavyItems?.length ?? 0;
  if (heavyItemCount > 0) return heavyItemCount;
  const fromDescription = countItemsFromDescription(input.description ?? "");
  if (fromDescription !== null) return fromDescription;
  const fromVolume = volumeTierToItemCount(input.volumeTier);
  if (fromVolume !== null) return fromVolume;
  return 1;
}

/**
 * Classifica um item descrito em texto como "pequeno", "medio" ou "grande".
 * Heurística baseada em palavras-chave comuns em pedidos CLYON.
 */
export function classifyItem(description: string): "pequeno" | "medio" | "grande" {
  const d = description.toLowerCase();

  /*
   * Os exemplos publicados no seletor das peças (`MovelItemSelector`, d22,
   * 10-11-2026) mandam primeiro: pequeno — micro-ondas, forno, mesinha de
   * cabeceira; médio — fogão, frigorífico bar, cadeirão. E a cama de solteiro é
   * média; a de casal, grande (`PECAS_DE_REFERENCIA`).
   */
  const d0 = semAcentosDoMotor(d);
  if (/micro-?ondas|\bforno\b|mesinha|mesas? de cabeceira/.test(d0)) return "pequeno";
  if (/fogao|frigorificos? (bar|pequeno)|cadeirao|camas? (de )?(solteiro|individual|crianca)/.test(d0)) return "medio";
  if (/camas? (de )?(casal|dupla|king|queen)/.test(d0)) return "grande";
  // Uma cama ou um colchão sem dizer o tamanho: a peça média (nem a pequena, nem a de casal).
  if (/\bcamas?\b|colch/.test(d0)) return "medio";

  // Itens grandes (>2m): sofás, camas, roupeiros, frigoríficos, máquinas, etc.
  const large = [
    "sofá", "sofa", "roupeiro", "guarda-roupa", "guarda roupa", "frigorífico", "frigorifico",
    "máquina de lavar", "maquina de lavar", "cama dupla", "cama casal", "cama king",
    "cama queen", "armário", "armario", "secretária grande", "secretaria grande",
    "estante grande", "aparador", "vitrine", "piano", "camas", "sofas", "cama de casal",
    "estante", "escrivaninha grande", "tv grande", "televisão grande",
  ];
  // Itens médios (1-2m): cadeiras, mesas pequenas, caixas, gavetas, etc.
  const medium = [
    "cadeira", "mesa", "gaveta", "comoda", "cómoda", "criado", "prateleira",
    "caixote", "caixa grande", "microondas", "forno", "ar condicionado", "cadeiras",
    "secretária pequena", "secretaria pequena", "banqueta", "poltrona",
  ];

  if (large.some((kw) => d.includes(kw))) return "grande";
  if (medium.some((kw) => d.includes(kw))) return "medio";
  return "pequeno";
}

function floorNumber(floor?: string): number {
  if (!floor || floor === "rés-do-chão") return 0;
  if (floor === "4º+") return 4;
  return parseInt(floor.replace(/[^\d]/g, ""), 10) || 0;
}

function accessExtra(
  floor?: string,
  hasElevator?: string,
  difficultAccess?: boolean,
  pricing?: SimulatorSettingsMap
): { cost: number; notes: string[] } {
  const notes: string[] = [];
  let cost = 0;
  const n = floorNumber(floor);
  const elevPricePerFloor = pricing?.apartamento_com_elevador_por_andar ?? 3;
  const noElevPricePerFloor = pricing?.apartamento_sem_elevador_por_andar ?? 6;
  const difficultExtra = pricing?.acesso_dificil_extra ?? 30;

  if (n > 0) {
    const hasElev = hasElevator === "yes" || hasElevator === "small";
    const perFloor = hasElev ? elevPricePerFloor : noElevPricePerFloor;
    cost += n * perFloor;
    notes.push(`${n} andares ${hasElev ? "com" : "sem"} elevador: +${(n * perFloor).toFixed(2)}€`);
  }
  if (difficultAccess) {
    cost += difficultExtra;
    notes.push(`Acesso difícil: +${difficultExtra}€`);
  }
  return { cost, notes };
}

// ─── Mão de obra ─────────────────────────────────────────────────────────────
// Regras fixas CLYON:
//   equipa = 3 pessoas
//   valor hora por pessoa = 9€
//   mínimo = 1 hora
// ─────────────────────────────────────────────────────────────────────────────

/*
 * O TEMPO DO MOTOR, NUM SÍTIO SÓ — d59, 16-11-2026. O texto que o modelo lê
 * dizia «carga completa ≥ 6 itens» (o motor conta 8), «desmontagem +30 € / +80
 * €» (o motor conta horas, não euros) e «30 min por item» (o motor conta 30 min
 * a primeira e 18 min cada uma das outras). Agora o motor e o texto lêem estas
 * constantes, e um teste compara os dois.
 */
export const TEMPO_DO_MOTOR = Object.freeze({
  /** Itens soltos: a primeira peça e cada uma das seguintes, em horas. */
  primeiroItem: 0.5,
  itemSeguinte: 0.3,
  /** Multiplicadores do tempo total dos itens soltos. */
  semElevador: 1.5,
  elevadorPequeno: 1.15,
  /** Sem elevador, acima do 2.º andar: por andar a mais, em horas. */
  porAndarAcimaDoSegundo: 10 / 60,
  estacionamentoDificil: 20 / 60,
  /** A desmontagem nos itens soltos (em horas, não em euros). */
  desmontagem: 0.5,
  /** Carga completa: a base e os casos, em horas. */
  cargaCompleta: 4,
  cargaCompletaSemElevador: 6,
  cargaCompletaElevadorPequeno: 4.5,
  /** Carga completa com estacionamento difícil ou desmontagem. */
  cargaCompletaAcessoDificil: 1,
  /** O mínimo de qualquer trabalho. */
  minimo: 1,
});

/** O custo por km por omissão (o das Configs manda): o mesmo do motor e do texto ao modelo. */
export const CUSTO_KM_POR_OMISSAO = 0.5;

/** O limite de km da base CLYON nas recolhas, por omissão (o das Configs manda: `mudanca_km_limite_recolha`). */
export const KM_LIMITE_DA_BASE_POR_OMISSAO = 70;

/**
 * LONGE DA BASE, O PARCEIRO É LOCAL — d127, 25-11-2026.
 *
 * Uma recolha ou um esvaziamento a mais do que o limite da base CLYON
 * (70 km, nas Configs) era estimado pela referência interna com os km
 * contados desde a base (2 € por km, sem tecto): a 400 km, duas peças davam
 * mais de 950 € sem IVA. Mas a plataforma liga o cliente aos parceiros da
 * zona dele: o trabalho é feito por um parceiro local, e os km desde a base
 * não dizem nada. Longe da base, estima-se pela tabela normal (as peças, a
 * recolha mínima, as faixas, os andares) e SEM deslocação — não há dados do
 * parceiro da zona para contar uma. A mudança não entra aqui: a deslocação
 * dela é o percurso origem→destino (tabela das mudanças), não a base.
 */
export function foraDaZonaDaBase(
  servico: string | undefined | null,
  kmDaBase: number | null | undefined,
  kmLimite: number = KM_LIMITE_DA_BASE_POR_OMISSAO,
): boolean {
  if (servico === "mudanca") return false;
  return typeof kmDaBase === "number" && Number.isFinite(kmDaBase) && kmDaBase > kmLimite;
}

/** Os km da base que contam para a deslocação de uma recolha: nenhuns fora da zona da base (d127). */
export function kmDaBaseQueContam(
  servico: string | undefined | null,
  kmDaBase: number | null | undefined,
  kmLimite: number = KM_LIMITE_DA_BASE_POR_OMISSAO,
): number | null {
  if (kmDaBase == null) return null;
  return foraDaZonaDaBase(servico, kmDaBase, kmLimite) ? 0 : kmDaBase;
}

/** O estacionamento difícil fora das grelhas: a taxa fixa que o motor soma, sem IVA. */
export const ESTACIONAMENTO_DIFICIL_EXTRA = 15;

/** A deslocação de uma recolha: km de uma via × 2 (ida e volta) × custo por km, em cêntimos. */
export function custoDaDeslocacao(kmUmaVia: number, custoKm: number = CUSTO_KM_POR_OMISSAO): number {
  return Math.round(kmUmaVia * 2 * custoKm * 100) / 100;
}

/** O custo por km das Configs (ou o de omissão). */
export async function custoPorKmActivo(): Promise<number> {
  try {
    return (await getActivePricingMap()).custo_km ?? CUSTO_KM_POR_OMISSAO;
  } catch {
    return CUSTO_KM_POR_OMISSAO;
  }
}

const LABOR_PEOPLE = 3 as const;
const LABOR_HOURLY_RATE = 9 as const;
const LABOR_MIN_HOURS: number = TEMPO_DO_MOTOR.minimo;

/**
 * Estima horas de trabalho segundo as regras reais da CLYON (documento de custos).
 * Nunca devolve menos de LABOR_MIN_HOURS (1h).
 *
 * MUDANÇA         — base 7h + acesso origen/destino + percurso
 * ENTULHO         — tabela de sacos (1-10→1h, 11-30→1.5h, 31-80→2.5h,
 *                   81-150→4h, 151-240→6h, >240 proporcional)
 *                   + no chão: +30% | acesso difícil: +0.5h
 * RECOLHA/MONO/   — por item (30 min/item) OU carga completa (≥8 itens → 4h)
 * ESVAZIAMENTO    — escala por andar/elevador/estacionamento
 */
/** A tipologia de uma mudança: a escolhida, ou a que a descrição diz. */
function tipologiaDaMudanca(input: FastEstimateInput): Tipologia | null {
  const dita = input.tipologia?.trim();
  if (dita && ["itens", "T0", "T1", "T2", "T3", "T4+"].includes(dita)) return dita as Tipologia;
  return tipologiaDoTexto(dita) ?? tipologiaDoTexto(input.description);
}

/**
 * As horas da desmontagem numa mudança — só num pedido antigo (d132b, 26-11-2026):
 * num novo, o acesso difícil não as soma e a desmontagem é o extra pela tabela
 * da montagem (`desmontarPecas`). Num antigo, «acesso difícil ou desmontagem»
 * numa das pontas, como sempre.
 */
function desmontagemNaMudanca(input: FastEstimateInput): boolean {
  if (desmontagemSoPelaTabela(input)) return false;
  const pedida = input.needsDismantling === true || input.needsDismantling === "true" || input.needsDismantling === "yes";
  return pedida || acessoDificilNumaPonta(input);
}

/**
 * A MENSAGEM AO CLIENTE NUMA MUDANÇA — d7, 11-11-2026. Dizia «Mudança à hora:
 * <preço de referência> + IVA por hora (mínimo 3 h)» como se fosse o preço, com ou sem
 * parceiros. Com parceiros na lista, o «desde» de 2 e de 3 e a estimativa do
 * cartão mais barato; com a lista vazia, a referência, dita como referência.
 */
export function mensagemDaMudanca(
  pelaLista: ReturnType<typeof estimativaPelaLista>,
  horas: number,
  semIva: number,
  comOIva: number,
  /** A equipa com que a referência estimou (d71). */
  pessoas: 2 | 3 = 3,
): string {
  const pp = precoPublicoConhecido();
  if (pelaLista && pp.tipo === "parceiros") {
    return (
      `Mudança à hora, ao preço do parceiro escolhido: ${desdeDaListaEmTexto(pp)}. ` +
      `Estimativa pelo parceiro com o preço mais baixo, ${oQueOExemploLeva(pelaLista)} mínimos dele: ${exemploDaListaEmTexto(pelaLista)}. ` +
      "O total sai das horas, dos km e do material confirmados na folha do dia."
    );
  }
  return (
    `Mudança à hora, ao preço de cada parceiro; ${NA_REFERENCIA_DA_MUDANCA}. ` +
    `Estimativa na referência: cerca de ${horas} h com ${pessoas} pessoas — à volta de ${semIva.toFixed(2)} € + IVA (${comOIva.toFixed(2)} € c/IVA). O total sai das horas feitas no dia.`
  );
}

/**
 * A MENSAGEM AO CLIENTE FORA DA MUDANÇA — d59, 16-11-2026. Dizia «Inclui
 * equipa de 3 pessoas, 1h de trabalho» até numa peça contada pela tabela, onde
 * não há equipa nem horas no preço. Nas grelhas publicadas (as peças, o entulho,
 * o esvaziamento, os monos, a garagem) diz só o valor; na fórmula de custo,
 * a equipa e as horas que ela supõe.
 */
export function mensagemDaEstimativa(pelaGrelha: boolean, semIva: number, comOIva: number, pessoas: number, horas: number): string {
  const valor = `Estimativa de referência: à volta de ${semIva.toFixed(2)} € + IVA (${comOIva.toFixed(2)} € c/IVA).`;
  return pelaGrelha ? `${valor} Pela tabela publicada; o preço é o da proposta do parceiro.` : `${valor} Supõe uma equipa de ${pessoas} pessoas, cerca de ${horas} h de trabalho.`;
}

export function estimateLaborHours(input: FastEstimateInput): number {
  let hours = LABOR_MIN_HOURS;
  const svc = input.serviceType;

  if (svc === "mudanca") {
    /*
     * AS HORAS DA TABELA DO DONO — 13-10-2026. Era uma base fixa de 7 horas
     * para qualquer mudança, de um estúdio a um T4. Agora contam-se pela
     * tipologia (dita no formulário ou na descrição), mais uma hora com
     * desmontagem, nunca abaixo do mínimo de 3. Os andares sem elevador e a
     * distância já não somam horas: pagam-se à parte, pela tabela.
     */
    // Com 2 pessoas quando a tabela as oferece para a casa (d71, 17-11-2026).
    const t = tipologiaDaMudanca(input);
    hours = horasEstimadas(t, desmontagemNaMudanca(input), pessoasDoMotor(t));

  } else if (svc === "recolha_entulho") {
    // Tabela de sacos — cada saco adicional demora menos (não linear)
    const qtd = parseInt((input.entulhoQuantidade ?? "").replace(/[^\d]/g, ""), 10) || 0;
    if (qtd <= 10)       hours = 1;
    else if (qtd <= 30)  hours = 1.5;
    else if (qtd <= 80)  hours = 2.5;
    else if (qtd <= 150) hours = 4;
    else if (qtd <= 240) hours = 6;
    else                 hours = 6 + Math.ceil((qtd - 240) / 80) * 2; // proporcional
    // Entulho no chão (inclui big bags, tratados como sacos no chão): +30% no tempo
    if (
      input.entulhoState === "chao" ||
      input.entulhoState === "misto" ||
      input.entulhoState === "bigbags"
    ) {
      hours = Math.round(hours * 1.3 * 2) / 2;
    }
    // Acesso difícil: +30 min
    if (input.parkingDistance === "difficult" || input.needsDismantling) hours += 0.5;

  } else {
    // Recolha móveis / monos / esvaziamento / outro
    const floor = floorNumber(input.floor);
    const noElev = input.hasElevator === "no";
    const smallElev = input.hasElevator === "small";
    // Fonte única de verdade — usa heavyItems[] ou conta na descrição (nunca 0)
    const itemCount = resolveItemCount(input);
    const isFull = eCargaCompleta(svc, input.volumeTier, itemCount);

    const T = TEMPO_DO_MOTOR;
    if (isFull) {
      // Carga completa: a base, sem elevador, elevador pequeno; acesso difícil ou desmontagem soma.
      hours = T.cargaCompleta;
      if (noElev)       hours = T.cargaCompletaSemElevador;
      else if (smallElev) hours = T.cargaCompletaElevadorPequeno;
      if (input.parkingDistance === "difficult" || input.needsDismantling) hours += T.cargaCompletaAcessoDificil;
    } else {
      // Por item (1 a 7 itens): 30 min primeiro item, ~60% por cada
      // adicional (desconto de eficiência — equipa já está no local).
      // 1 item = 0.5h, 2 = 0.8h, 3 = 1.1h, 4 = 1.4h, …
      hours = Math.max(T.primeiroItem, T.primeiroItem + (itemCount - 1) * T.itemSeguinte);
      // Sem elevador, ou elevador pequeno: o tempo total multiplica
      if (noElev) hours = hours * T.semElevador;
      else if (smallElev) hours = hours * T.elevadorPequeno;
      // Andar acima do 2º sem elevador: por andar adicional
      if (noElev && floor > 2) hours += (floor - 2) * T.porAndarAcimaDoSegundo;
      if (input.parkingDistance === "difficult") hours += T.estacionamentoDificil;
      // Acesso difícil / desmontagem: em horas, nunca em euros
      if (input.needsDismantling === "medium") hours += T.desmontagem;
      else if (input.needsDismantling === "complex" || input.needsDismantling === "true" || input.needsDismantling === true) hours += T.desmontagem;
    }
  }

  // Arredondar a 0.5h e garantir mínimo de 1h
  return Math.max(LABOR_MIN_HOURS, Math.round(hours * 2) / 2);
}

/**
 * Calcula o custo de mão de obra com as regras fixas CLYON.
 * equipa = 3 pessoas, 9€/hora/pessoa, mínimo 1 hora.
 */
export function calculateLaborCost(hours: number): LaborCost {
  const clampedHours = Math.max(LABOR_MIN_HOURS, hours);
  return {
    estimatedHours: clampedHours,
    peopleCount: LABOR_PEOPLE,
    hourlyRatePerPerson: LABOR_HOURLY_RATE,
    laborCost: Math.round(clampedHours * LABOR_PEOPLE * LABOR_HOURLY_RATE * 100) / 100,
  };
}

/**
 * Determina a distância de ida e volta (em km) para o cálculo de combustível.
 * - Recolhas/esvaziamento: base → cliente → base (ida + volta)
 * - Mudança: origem → destino (sem volta à base — não é necessário)
 */
function getDistanceForFuel(input: FastEstimateInput): number {
  if (input.serviceType === "mudanca") {
    return input.movingDistance?.distanceKm ?? 0;
  }
  const oneWay = input.distanceFromBase?.distanceKm ?? 0;
  return oneWay * 2; // ida e volta
}

/**
 * Aplica mínimos comerciais por zona ao preço final sem IVA.
 * Retorna o preço com mínimo aplicado e nota de pressuposto se ajustado.
 *
 * Regra de negócio:
 *   - Entulho: mínimo fixo MINIMO_DO_ENTULHO (40 € s/IVA), sem mínimo de zona
 *   - Mudança: mínimo fixo 150 € s/IVA (sem mínimo de zona)
 *   - Itens soltos (1–7 itens): mínimo 48,78 € s/IVA por item (~60 € c/IVA)
 *     SEM aplicar mínimo de zona — o preço é o real calculado pela fórmula
 *   - Carga completa (≥8 itens), esvaziamento: aplicar mínimo de zona
 */
function applyZoneMinimum(
  priceWithoutVat: number,
  city: string,
  floor: string | undefined,
  hasElevator: string | undefined,
  parkingDistance: string | undefined,
  svc: string | undefined,
  itemCount: number = 1,
  isFullLoad: boolean = false,
  /** Numa mudança, a equipa com que se estimou (d71): o mínimo é o dela. */
  pessoasDaMudanca: 2 | 3 = 3,
): { price: number; note: string | null; minimumThreshold: number } {
  // Entulho: mínimo fixo próprio, sem mínimo de zona
  if (svc === "recolha_entulho") {
    if (priceWithoutVat < MINIMO_DO_ENTULHO) {
      return {
        price: MINIMO_DO_ENTULHO,
        note: `Mínimo de entulho aplicado: ${MINIMO_DO_ENTULHO} € s/IVA`,
        minimumThreshold: MINIMO_DO_ENTULHO,
      };
    }
    return { price: priceWithoutVat, note: null, minimumThreshold: MINIMO_DO_ENTULHO };
  }

  // Mudança: o mínimo da tabela do dono — 3 horas da equipa com que se estimou (13-10-2026; 40 €/h com 2
  // e 55 €/h com 3 desde a d60). Desde a d71 (17-11-2026) o motor estima com 2 quando a casa as admite.
  // Desde a d7 (11-11-2026) só na REFERÊNCIA (lista vazia): com parceiros na lista, o
  // mínimo é o do parceiro e já vem na estimativa pela lista (`estimativaPelaLista`).
  if (svc === "mudanca") {
    if (precoPublicoConhecido().tipo === "parceiros") {
      return { price: priceWithoutVat, note: null, minimumThreshold: 0 };
    }
    const minimo = minimoDaMudancaDaEquipa(pessoasDaMudanca);
    if (priceWithoutVat < minimo) {
      return {
        price: minimo,
        note: `Mínimo da referência aplicado (sem parceiros na lista): ${minimo} € s/IVA, ${comIva(minimo)} € c/IVA (${MINIMO_DE_HORAS} h × ${precoPorHoraDaEquipa(pessoasDaMudanca)} €/h, ${pessoasDaMudanca} pessoas)`,
        minimumThreshold: minimo,
      };
    }
    return { price: priceWithoutVat, note: null, minimumThreshold: minimo };
  }

  // A manutenção da casa vai pela grelha (d71): o mínimo é o «desde» publicado, nunca o de zona.
  if (svc === "manutencao_casa") {
    return { price: Math.max(priceWithoutVat, MINIMO_DA_MANUTENCAO), note: null, minimumThreshold: MINIMO_DA_MANUTENCAO };
  }

  // Garagem, sótão e cave fora da faixa «cheio»: sem mínimo de zona (29-10-2026).
  // Senão a garagem pequena (120–180 €) saía a 220 €.
  if (eEsvaziamentoDeEspaco(svc) && !isFullLoad) {
    return { price: priceWithoutVat, note: null, minimumThreshold: 0 };
  }

  // Itens soltos (1 a FULL_LOAD_ITEM_THRESHOLD-1 itens): NÃO aplicar mínimo de zona
  // Para recolha_moveis/monos sem carga completa, usar mínimo por item com
  // desconto de eficiência: 1º item = 48,78€, cada adicional = 60% (~29,27€).
  // A equipa já está no local — cada item adicional custa menos.
  const isLooseItems = !isFullLoad && (svc === "recolha_moveis" || svc === "recolha_monos") && itemCount < FULL_LOAD_ITEM_THRESHOLD;
  if (isLooseItems) {
    const effectiveCount = Math.max(1, itemCount);
    const perItemMin = 48.78; // ~60 € c/IVA por item (primeiro item)
    const additionalRate = 0.60; // 60% do preço base por item adicional
    const itemMin = Math.round(
      (perItemMin + Math.max(0, effectiveCount - 1) * perItemMin * additionalRate) * 100
    ) / 100;
    if (priceWithoutVat < itemMin) {
      return {
        price: itemMin,
        note: `Mínimo por item aplicado: 1× ${euros(perItemMin)} + ${Math.max(0, effectiveCount - 1)}× ${euros(perItemMin * additionalRate)} (60%) = ${itemMin.toFixed(2)} € s/IVA`,
        minimumThreshold: itemMin,
      };
    }
    return { price: priceWithoutVat, note: null, minimumThreshold: itemMin };
  }

  // Carga completa / esvaziamento: aplicar mínimo de zona
  const c = city.toLowerCase();
  const isLisboa = c.includes("lisboa") || c.includes("lisbon");
  const isLoures = c.includes("loures") || c.includes("alverca") || c.includes("vila franca") || c.includes("cascais") || c.includes("sintra");
  const isAlmada = c.includes("almada") || c.includes("barreiro") || c.includes("setúbal") || c.includes("setubal");
  const isLocal = c.includes("amora") || c.includes("seixal") || c.includes("fernão ferro") || c.includes("fernao ferro") || c.includes("corroios");

  const floorN = floorNumber(floor);
  const noElev = hasElevator === "no";
  const hardParking = parkingDistance === "difficult";
  const isDifficultAccess = (floorN > 2 && noElev) || hardParking;

  let minimum = 220; // default: zona local
  if (isLocal)        minimum = 220;
  else if (isAlmada)  minimum = 230;
  else if (isLisboa)  minimum = isDifficultAccess ? 270 : 250;
  else if (isLoures)  minimum = 270;
  else                minimum = 240; // zona genérica não mapeada

  if (priceWithoutVat < minimum) {
    return { price: minimum, note: `Mínimo de zona aplicado (${city || "zona"}): ${minimum} € s/IVA`, minimumThreshold: minimum };
  }
  return { price: priceWithoutVat, note: null, minimumThreshold: minimum };
}

/**
 * Calcula o valor recomendado pela empresa para cargas completas — mais
 * favorável que o mínimo absoluto (applyZoneMinimum), incorporando zona,
 * distância e dificuldade de acesso. Afecta APENAS o campo
 * recommendedPriceWithoutVat; nunca altera o mínimo absoluto nem o max.
 *
 * Tabela de referência (valores s/IVA):
 *   Margem Sul local / Almada / Barreiro     — 220 €
 *   Lisboa normal, distância ≤ 15 km         — 250 €
 *   Lisboa normal, distância 15-25 km        — 270 €
 *   Lisboa distância > 25 km                 — 300 €
 *   Lisboa andar > 3 sem elevador (qualquer) — 360 €
 *   Loures / Sintra / Cascais / VFX ≤ 20 km — 270 €
 *   Loures / Sintra / Cascais / VFX > 20 km — 300 €
 *
 * Só se aplica a cargas completas (isFullLoad = true).
 * Devolve null para entulho, mudança ou itens soltos.
 */
function applyRecommendedPrice(
  currentPriceSemIva: number,
  city: string,
  floor: string | undefined,
  hasElevator: string | undefined,
  parkingDistance: string | undefined,
  svc: string | undefined,
  isFullLoad: boolean,
  distKmOneWay: number,
): { recommended: number; note: string | null } {
  // Só cargas completas ou esvaziamentos
  if (!isFullLoad || svc === "recolha_entulho" || svc === "mudanca") {
    return { recommended: currentPriceSemIva, note: null };
  }
  if (svc !== "esvaziamento_casa" && svc !== "esvaziamento_apartamento" &&
      svc !== "recolha_moveis" && svc !== "recolha_monos" && svc !== undefined) {
    // outro tipo — não aplicar
  }

  const c = city.toLowerCase();
  const floorN = floorNumber(floor);
  const noElev = hasElevator === "no";
  const hardParking = parkingDistance === "difficult";

  const isLisboa  = c.includes("lisboa") || c.includes("lisbon");
  const isLoures  = c.includes("loures") || c.includes("alverca") || c.includes("vila franca") || c.includes("cascais") || c.includes("sintra");
  const isAlmada  = c.includes("almada") || c.includes("barreiro") || c.includes("setúbal") || c.includes("setubal");
  const isLocal   = c.includes("amora") || c.includes("seixal") || c.includes("fernão ferro") || c.includes("fernao ferro") || c.includes("corroios");

  let recommended: number;
  let zone: string;

  if (isLisboa) {
    // Andar alto sem elevador → máximo agravamento
    if (floorN > 3 && noElev) {
      recommended = 360;
      zone = "Lisboa, andar > 3 sem elevador";
    } else if (hardParking || (floorN > 2 && noElev)) {
      // Acesso difícil qualquer
      recommended = distKmOneWay > 20 ? 300 : 270;
      zone = `Lisboa, acesso difícil, ${distKmOneWay} km`;
    } else {
      // Acesso normal — escala por distância
      if      (distKmOneWay > 25) recommended = 300;
      else if (distKmOneWay > 15) recommended = 270;
      else                         recommended = 250;
      zone = `Lisboa normal, ${distKmOneWay} km`;
    }
  } else if (isLoures) {
    recommended = distKmOneWay > 20 ? 300 : 270;
    zone = `Loures/Sintra/Cascais, ${distKmOneWay} km`;
  } else if (isAlmada || isLocal || c === "") {
    recommended = 220;
    zone = isAlmada ? "Almada/Barreiro" : "Margem Sul local";
  } else {
    // Zona genérica não mapeada
    recommended = 240;
    zone = "zona genérica";
  }

  // O valor recomendado nunca pode ser inferior ao preço actual (que já
  // passou pelo mínimo absoluto de zona)
  recommended = Math.max(recommended, currentPriceSemIva);

  if (recommended > currentPriceSemIva) {
    return {
      recommended,
      note: `Valor recomendado (${zone}): ${recommended} € s/IVA`,
    };
  }
  return { recommended, note: null };
}

/**
 * O EXTRA DA DESMONTAGEM PELA TABELA — 26-11-2026 (d132). Nas recolhas de
 * móveis e de monos e na mudança, as peças a desmontar (e montar no destino)
 * somam-se à estimativa, ao preço da tabela da montagem, como a R12 e o
 * simulador as mostram (numa linha à parte). Sem peças, nada muda.
 */
export async function calculateFastEstimate(input: FastEstimateInput): Promise<FastEstimateResult> {
  const base = await estimativaSemOExtraDaDesmontagem(input);
  const pecas = lerPecasDaMontagem(input.desmontarPecas);
  const extra = extraDaDesmontagem(input.serviceType, pecas);
  if (!extra || base.estimatedPriceWithoutVat == null) return base;
  const mais = (v: number | null | undefined) => (v == null ? v : Math.round((v + extra.valor) * 100) / 100);
  const semIva = mais(base.estimatedPriceWithoutVat) as number;
  const comOIva = comIva(semIva);
  const linha = `${rotuloDoExtraDaDesmontagem(input.serviceType)} pela tabela da montagem (${pecasEmTexto(pecas)}): +${extra.valor} € s/IVA`;
  return {
    ...base,
    estimatedPriceWithoutVat: semIva,
    estimatedPriceWithVat: comOIva,
    vatAmount: Math.round((comOIva - semIva) * 100) / 100,
    estimateMinWithoutVat: mais(base.estimateMinWithoutVat),
    estimateMaxWithoutVat: mais(base.estimateMaxWithoutVat),
    estimateMinWithVat: base.estimateMinWithoutVat == null ? base.estimateMinWithVat : comIva(mais(base.estimateMinWithoutVat) as number),
    estimateMaxWithVat: base.estimateMaxWithoutVat == null ? base.estimateMaxWithVat : comIva(mais(base.estimateMaxWithoutVat) as number),
    recommendedPriceWithoutVat: mais(base.recommendedPriceWithoutVat),
    recommendedPriceWithVat: base.recommendedPriceWithoutVat == null ? base.recommendedPriceWithVat : comIva(mais(base.recommendedPriceWithoutVat) as number),
    assumptions: [...base.assumptions, linha],
    internalNotes: [...base.internalNotes, linha],
  };
}

async function estimativaSemOExtraDaDesmontagem(input: FastEstimateInput): Promise<FastEstimateResult> {
  const pricing = await getActivePricingMap();

  // ── Parâmetros reais da estrutura de custos (da DB) ─────────────────────────
  const custoKm       = pricing.custo_km          ?? CUSTO_KM_POR_OMISSAO;   // €/km
  const custoHoraPess = pricing.custo_hora_pessoa  ?? 9;     // €/hora/pessoa
  const numPessoas    = pricing.num_pessoas_equipa ?? 3;     // pessoas na equipa
  const overhead      = pricing.overhead_por_servico ?? 17.00; // €/serviço
  // "Outro Serviço" é sempre tratado como genérico de risco desconhecido —
  // margem de segurança fixa de 30%, independente da margem configurada no
  // backoffice para os restantes tipos de serviço.
  const margem        = input.serviceType === "outro" ? 0.30 : (pricing.margem_lucro ?? 0.50);
  // Mudança — a tabela do dono, em `tabela-das-mudancas.ts` (13-10-2026). As
  // chaves `mudanca_*_hora` das definições deixaram de mandar aqui: davam 70 €/h.
  // Limite de distância para recolhas (mudanças não têm limite)
  const kmLimiteRecolha   = pricing.mudanca_km_limite_recolha ?? 70;

  const missing: string[] = [];
  const assumptions: string[] = [];
  const notes: string[] = [`Estimativa rápida local — fórmula de custo real CLYON + ${(margem * 100).toFixed(0)}% margem`];

  // ── 1. Horas estimadas ───────────────────────────────────────────────────────
  // A quantidade do entulho como a R12 a lê (d4): os sacos, os big bags, o volume a granel, a carga.
  const quantidadeDoEntulho =
    input.serviceType === "recolha_entulho" ? quantidadeDoEntulhoDoPedido(input as unknown as Record<string, unknown>) : null;
  if (input.serviceType === "recolha_entulho" && !quantidadeDoEntulho) missing.push("quantidade de sacos de entulho");

  const laborHours = estimateLaborHours(input);
  const labor = calculateLaborCost(laborHours);

  // ── 2. Custo de combustível (ida + volta ou percurso de mudança) ─────────────
  // Longe da base (acima do limite das recolhas), o parceiro é local: sem os km desde a base (d127).
  const longeDaBase = foraDaZonaDaBase(input.serviceType, input.distanceFromBase?.distanceKm, kmLimiteRecolha);
  const distKmFuel = longeDaBase ? 0 : getDistanceForFuel(input);
  const custoCombustivel = Math.round(distKmFuel * custoKm * 100) / 100;
  if (longeDaBase) {
    const linha = `Morada a ${input.distanceFromBase?.distanceKm} km da base (acima de ${kmLimiteRecolha} km): vai a um parceiro local — tabela normal, sem deslocação desde a base`;
    assumptions.push(linha);
    notes.push(`${linha}. Confirmar que há parceiro na zona.`);
  } else if (distKmFuel > 0) {
    assumptions.push(`Combustível: ${distKmFuel} km × ${custoKm.toFixed(2)} €/km = ${custoCombustivel.toFixed(2)} €`);
  } else {
    assumptions.push("Distância não calculada — combustível estimado a 0 €");
    missing.push("distância da base");
  }

  // ── 3. Custo de pessoal ──────────────────────────────────────────────────────
  const custoPessoal = Math.round(laborHours * numPessoas * custoHoraPess * 100) / 100;
  assumptions.push(
    `Pessoal: ${laborHours}h × ${numPessoas} pessoas × ${custoHoraPess} €/h = ${custoPessoal.toFixed(2)} €`
  );

  // ── 4. Overhead fixo por serviço ─────────────────────────────────────────────
  assumptions.push(`Overhead fixo: ${overhead.toFixed(2)} €`);

  // ── 4b. Longe da base (d127): já não sai para a referência por km — segue a tabela normal ──
  const svc = input.serviceType;

  // ── 5. Custo total + margem de lucro (fórmula geral) ─────────────────────────
  const custoTotal = custoCombustivel + custoPessoal + overhead;
  let precoSemIva = Math.round(custoTotal * (1 + margem) * 100) / 100;
  /** Numa mudança com parceiros na lista: a estimativa do cartão mais barato (d7, 11-11-2026). */
  let mudancaPelaLista: ReturnType<typeof estimativaPelaLista> = null;

  // ── 5b. Override para mudança: preçário horário comercial ────────────────────
  // O cliente paga taxa horária total (equipa + veículo), mínimo 3 horas.
  // A fórmula geral não se aplica a mudanças.
  /** Numa mudança na referência, a equipa com que se estima (d71): 2 quando a casa as admite. */
  const pessoasDaMudanca = pessoasDoMotor(svc === "mudanca" ? tipologiaDaMudanca(input) : null);
  if (svc === "mudanca") {
    /*
     * A TABELA DAS MUDANÇAS — 13-10-2026. À hora (50 € sem IVA, o que o
     * cliente paga), mínimo 3 horas, mais a deslocação acima de 50 km e os
     * andares sem elevador. Isto é a ESTIMATIVA: a mudança contrata-se à hora
     * e paga-se pelas horas feitas no dia.
     */
    const conta = orcamentoDaMudanca({
      tipologia: tipologiaDaMudanca(input),
      desmontagem: desmontagemNaMudanca(input),
      kmPercurso: input.movingDistance?.distanceKm ?? null,
      origem: { floor: input.originAccess?.floor ?? input.floor, hasElevator: input.originAccess?.hasElevator ?? input.hasElevator },
      destino: { floor: input.destinationAccess?.floor, hasElevator: input.destinationAccess?.hasElevator },
      pessoas: pessoasDaMudanca,
    });
    /*
     * PELA LISTA, QUANDO HÁ PARCEIROS — d7, 11-11-2026. O motor estimava pela
     * referência mesmo com parceiros na lista, e ficava abaixo do que a lista
     * dá. Com parceiros, a estimativa é a do cartão do parceiro com o preço
     * mais baixo para esta casa (as horas, nunca abaixo do mínimo dele, a
     * proteção e os km incluídos dele); a referência fica para a lista vazia.
     */
    mudancaPelaLista = estimativaPelaLista(precoPublicoConhecido(), tipologiaDaMudanca(input), desmontagemNaMudanca(input));
    if (mudancaPelaLista) {
      const e = mudancaPelaLista;
      precoSemIva = Math.round((e.minimo.semIvaCent + e.maximo.semIvaCent) / 2) / 100;
      const linha = `Pela lista de parceiros (o preço mais baixo de hoje, ${oQueOExemploLeva(e)} mínimos dele): ${exemploDaListaEmTexto(e)}`;
      notes.push(`Mudança à hora, ao preço do parceiro — ${linha}`);
      assumptions.push(linha);
    } else {
      precoSemIva = conta.totalSemIva;
      notes.push(`Mudança à hora (tabela de referência, sem parceiros na lista): ${conta.linhas.join(" · ")} = ${precoSemIva}€ s/IVA`);
      assumptions.push(...conta.linhas);
    }
  } else {
    notes.push(
      `Custo total: combustível ${custoCombustivel}€ + pessoal ${custoPessoal}€ + overhead ${overhead}€ = ${custoTotal.toFixed(2)}€ → ×${(1 + margem).toFixed(2)} (margem ${(margem * 100).toFixed(0)}%) = ${precoSemIva}€ s/IVA`
    );
  }

  // ── 6. Entulho: a grelha publicada (25-10-2026) ─────────────────────────────
  // Já não se soma um preço por saco à fórmula: o preço do entulho é a linha
  // da grelha que cabe à quantidade — ver `entulhoPelaGrelha`.
  const grelha =
    svc === "recolha_entulho"
      ? entulhoPelaConta(quantidadeDoEntulho, { floor: input.floor, hasElevator: input.hasElevator, parkingDistance: input.parkingDistance })
      : null;
  if (grelha) {
    precoSemIva = grelha.semIva;
    notes.push(`${grelha.linha} (a grelha publicada substitui a fórmula de custo no entulho)`);
    assumptions.push(grelha.linha);
  }

  // ── 6a. Móveis por peça (d6 v2, 03-11-2026): a conta da R12, um valor fixo ──
  // Peça a peça, nunca abaixo da recolha mínima (d7, 04-11-2026), e os andares
  // por trabalho depois do mínimo; sem mínimo de zona.
  // E os móveis descritos em texto (d22, 10-11-2026): pela mesma tabela, peça a peça.
  const pecasPeloSeletor = moveisPorPeca(input);
  const pecas = pecasPeloSeletor ?? moveisPelaDescricao(input);
  if (pecas) {
    precoSemIva = pecas.valor;
    const c = pecas.itens;
    const linha =
      `${svc === "recolha_monos" ? "Monos pela tabela das peças" : "Móveis por peça"}${pecasPeloSeletor ? "" : " (descritos no pedido)"}: ${c.pequeno} × ${PRECO_POR_ITEM.pequeno} + ${c.medio} × ${PRECO_POR_ITEM.medio} + ${c.grande} grande(s) (${PRECO_DA_PRIMEIRA_GRANDE} a 1.ª, ${PRECO_POR_ITEM.grande} as seguintes) = ${c.pequeno * PRECO_POR_ITEM.pequeno + c.medio * PRECO_POR_ITEM.medio + valorDasGrandes(c.grande)} €` +
      (c.pelaRecolhaMinima ? ` → recolha mínima ${RECOLHA_MINIMA_DOS_MOVEIS} €` : "") +
      (pecas.sup.valor > 0 ? ` + ${pecas.sup.valor} € dos andares` : "") +
      ` = ${pecas.valor} € s/IVA`;
    notes.push(`${linha} (as peças substituem a fórmula de custo)`);
    assumptions.push(linha);
  }

  // ── 6b. Garagem, sótão e cave: a grelha publicada (29-10-2026) ──────────────
  // O valor é o meio da faixa do volume, ou o topo com acesso difícil — nunca
  // acima. Sem volume («não sei») não há número: a proposta sai das fotografias.
  const espaco = eEsvaziamentoDeEspaco(svc)
    ? estimativaDoEspaco(svc, input.volumeTier, acessoDificilDoEspaco(svc, input.acessoDoEspaco, input.parkingDistance))
    : null;
  if (espaco) {
    precoSemIva = espaco.valor;
    const linha = `Grelha do esvaziamento (${svc}): ${espaco.de} a ${espaco.ate} € s/IVA`;
    notes.push(`${linha} (a grelha publicada substitui a fórmula de custo)`);
    assumptions.push(linha);
  } else if (eEsvaziamentoDeEspaco(svc)) {
    missing.push("quantidade (proposta com fotografias)");
  }
  // O entulho de obra que lá esteja não entra na faixa: vai à parte, pela grelha do entulho.
  if (eEsvaziamentoDeEspaco(svc) && /no espa[cç]o h[aá]:.*entulho de obra/i.test(input.description ?? "")) {
    assumptions.push(
      `Entulho de obra: à parte, pela grelha do entulho (até 10 sacos ${ENTULHO_ATE_10_SACOS.minimo}–${ENTULHO_ATE_10_SACOS.maximo} € s/IVA; ${ENTULHO_POR_VOLUME[0].m3} m³, ensacado ou a granel, ${ENTULHO_POR_VOLUME[0].de}–${ENTULHO_POR_VOLUME[0].ate} € s/IVA)`,
    );
  }

  // ── 6c. O esvaziamento pela tipologia e os monos: a faixa publicada (d22) ──
  // No ponto do motor (`pontoDaEstimativa`); o acesso difícil leva ao topo, como na R12.
  // Os monos com as peças contadas já foram pela tabela das peças (d59): a faixa é só sem elas.
  const faixaPublicada =
    esvaziamentoPelaTipologia(input) ?? manutencaoPelaGrelha(input) ?? montagemPelaTabela(input) ?? (pecas ? null : monosPelaFaixa(input, eCargaCompleta(svc, input.volumeTier, resolveItemCount(input))));
  if (faixaPublicada) {
    precoSemIva = faixaPublicada.valor;
    notes.push(`${faixaPublicada.linha} (a grelha publicada substitui a fórmula de custo)`);
    assumptions.push(faixaPublicada.linha);
  }

  // ── 7. Agravamentos adicionais (taxas fixas do documento) ────────────────────
  //
  // ⚠️ A URGÊNCIA SAIU DAQUI. Somava +40 € (hoje) e +20 € (amanhã) ao preço
  // do trabalho, e isso estava errado de duas maneiras:
  //
  //   1. O preço do trabalho é do profissional. Com a urgência lá dentro, ele
  //      ganhava mais por um trabalho de hoje do que pelo mesmo trabalho
  //      daqui a duas semanas — quando o trabalho é exactamente o mesmo.
  //   2. Levava IVA. Uma taxa de 40 € chegava ao cliente como 49,20 €.
  //
  // Passa a ser taxa de agendamento, 100% da CLYON, sem IVA, cobrada com a
  // reserva — devolvida à parte em `schedulingFee` (ver taxa-agendamento.ts).
  // Os valores também mudaram: 40/20 já não existem em lado nenhum.
  let extras = 0;
  // Numa mudança o acesso já está na tabela (andares, elevador exterior). No entulho, o
  // estacionamento longe conta como mais um andar, na grelha (d1 v2, 03-11-2026).
  if (input.parkingDistance === "difficult" && svc !== "mudanca" && svc !== "recolha_entulho" && !espaco && !pecas && !faixaPublicada) { extras += ESTACIONAMENTO_DIFICIL_EXTRA; assumptions.push(`Estacionamento difícil (taxa fixa): +${ESTACIONAMENTO_DIFICIL_EXTRA} €`); }

  // ── 7. Fallback se dados insuficientes ───────────────────────────────────────
  if (missing.length > 0 && precoSemIva <= 0) {
    const ref = buildReferenceEstimate(input, kmLimiteRecolha);
    return {
      ...ref,
      assumptions: [...assumptions, ...ref.assumptions],
      missingFields: [...missing, ...ref.missingFields],
      internalNotes: [
        ...notes,
        `Dados em falta: ${missing.join(", ")} — aplicada estimativa de referência.`,
        ...ref.internalNotes,
      ],
    };
  }

  // ── 8. Aplicar mínimos de zona ───────────────────────────────────────────────
  const city = (input as any).address?.city ?? (input as any).city ?? "";

  // Determinar itemCount — fonte única de verdade (heavyItems[] > descrição > 1)
  const itemCount = resolveItemCount(input);

  const isFull = eCargaCompleta(input.serviceType, input.volumeTier, itemCount);
  const { price: precoComMinimoBruto, note: minNote, minimumThreshold } = applyZoneMinimum(
    precoSemIva + extras,
    city,
    input.floor,
    input.hasElevator,
    input.parkingDistance,
    input.serviceType,
    itemCount,
    isFull,
    pessoasDaMudanca,
  );
  if (minNote) assumptions.push(minNote);
  // Na garagem, no sótão e na cave, o preço fica dentro da faixa, mesmo com o mínimo de zona.
  const precoComMinimo = pecas
    ? pecas.valor
    : faixaPublicada
    ? faixaPublicada.valor
    : espaco
    ? Math.min(espaco.ate, Math.max(espaco.de, precoComMinimoBruto))
    : precoComMinimoBruto;

  // ── 9. Valor recomendado pela empresa (cargas completas) ─────────────────
  // Distância de uma via para cálculo do recomendado (não ida+volta)
  const distKmOneWay = longeDaBase ? 0 : input.distanceFromBase?.distanceKm ?? input.movingDistance?.distanceKm ?? 0;
  const { recommended: precoRecomendado, note: recNote } = applyRecommendedPrice(
    precoComMinimo,
    city,
    input.floor,
    input.hasElevator,
    input.parkingDistance,
    input.serviceType,
    isFull,
    distKmOneWay,
  );
  if (recNote) assumptions.push(recNote);

  // ── 10. IVA e resultado final ─────────────────────────────────────────────
  const vatRate = 0.23;
  const finalSemIva = Math.round(precoComMinimo * 100) / 100;
  // O IVA como a R12 e o site (03-11-2026, d6 v2): arredonda-se o total com IVA
  // (`comIva`), e o IVA é a diferença — havia um cêntimo de diferença entre os dois.
  const withVat = comIva(finalSemIva);
  const vat = Math.round((withVat - finalSemIva) * 100) / 100;

  // Com a grelha publicada, o recomendado é o da grelha: o mínimo de zona não a ultrapassa (d22).
  const pelaGrelha = !!pecas || !!faixaPublicada || !!espaco || svc === "mudanca" || (!!grelha && !grelha.proposta);
  const recSemIva = pecas || faixaPublicada || espaco ? finalSemIva : Math.round(precoRecomendado * 100) / 100;
  const recComIva = comIva(recSemIva);

  // Dificuldade estimada
  const totalFloors =
    floorNumber(input.floor) +
    floorNumber(input.originAccess?.floor) +
    floorNumber(input.destinationAccess?.floor);
  const diff: 1 | 2 | 3 | 4 | 5 =
    totalFloors >= 6 ? 4 : totalFloors >= 4 ? 3 : totalFloors >= 2 ? 2 : 1;

  // Intervalo mínimo/médio/máximo — o mínimo NUNCA pode ficar abaixo do
  // mínimo comercial aplicável (zona/entulho/mudança/por item), para nunca
  // gerar prejuízo; o máximo dá margem de ±10% sobre o valor médio calculado.
  // Taxa de agendamento — à parte do preço do trabalho e sem IVA.
  const taxaAgendamento = taxaPorUrgencia((input as any).urgency);
  if (taxaAgendamento > 0) {
    assumptions.push(`Taxa de agendamento CLYON: ${formatarTaxa(taxaAgendamento)} (sem IVA, paga com a reserva — não entra no preço do trabalho)`);
  }

  // No entulho, o intervalo é o da grelha (mais os agravamentos): nunca abaixo
  // do «desde», e a faixa dos sacos é a da R12. Nos móveis por peça, um valor fixo.
  const extrasDoPreco = Math.round((precoComMinimo - precoSemIva) * 100) / 100;
  const minVal = mudancaPelaLista
    ? mudancaPelaLista.minimo.semIvaCent / 100
    : pecas
    ? pecas.valor
    : faixaPublicada
    ? faixaPublicada.de
    : espaco
    ? espaco.de
    : grelha
    ? Math.max(minimumThreshold, Math.round((grelha.minimo + extrasDoPreco) * 100) / 100)
    : Math.max(minimumThreshold, Math.round(finalSemIva * 0.90 * 100) / 100);
  const maxVal = mudancaPelaLista
    ? mudancaPelaLista.maximo.semIvaCent / 100
    : pecas
    ? pecas.valor
    : faixaPublicada
    ? faixaPublicada.ate
    : espaco
    ? espaco.ate
    : grelha
    ? Math.max(finalSemIva, Math.round((grelha.maximo + extrasDoPreco) * 100) / 100)
    : Math.round(finalSemIva * 1.10 * 100) / 100;
  const minValWithVat = comIva(minVal);
  const maxValWithVat = comIva(maxVal);

  return {
    ok: true,
    source: "local_fast_estimate",
    status: missing.length > 0 ? "needs_more_info" : "estimated",
    estimatedPriceWithoutVat: finalSemIva,
    vatAmount: vat,
    estimatedPriceWithVat: withVat,
    estimateMinWithoutVat: minVal,
    estimateMaxWithoutVat: maxVal,
    estimateMinWithVat: minValWithVat,
    estimateMaxWithVat: maxValWithVat,
    recommendedPriceWithoutVat: recSemIva,
    recommendedPriceWithVat: recComIva,
    itemCount,
    isFullLoad: isFull,
    labor,
    difficultyLevel: diff,
    confidence: missing.length > 0 || grelha?.proposta ? "low" : distKmFuel > 0 || longeDaBase ? "high" : "medium",
    summary: grelha
      ? `Estimativa pela grelha publicada do entulho (${grelha.linha.replace(/^Grelha do entulho: /, "")}).`
      : faixaPublicada
      ? `Estimativa pela grelha publicada (${faixaPublicada.linha}).`
      : pecas
      ? "Estimativa pela tabela publicada das peças."
      : `Estimativa calculada com fórmula de custo real CLYON: combustível + pessoal + overhead × ${(1 + margem).toFixed(2)} (margem ${(margem * 100).toFixed(0)}%).`,
    assumptions,
    missingFields: missing,
    customerMessage:
      svc === "mudanca"
        ? mensagemDaMudanca(mudancaPelaLista, laborHours, finalSemIva, withVat, pessoasDaMudanca)
        : mensagemDaEstimativa(pelaGrelha, finalSemIva, withVat, numPessoas, laborHours),
    internalNotes: [
      ...notes,
      `Itens identificados: ${itemCount} (${isFull ? "carga completa" : "itens soltos"})`,
      `Total s/IVA: ${finalSemIva}€ | IVA 23%: ${vat}€ | Total c/IVA: ${withVat}€`,
      `Intervalo: ${minVal}€ a ${maxVal}€ s/IVA (${minValWithVat}€ a ${maxValWithVat}€ c/IVA)`,
      ...(taxaAgendamento > 0
        ? [`Taxa de agendamento (CLYON, s/IVA, fora do preço do trabalho): ${formatarTaxa(taxaAgendamento)}`]
        : []),
      ...(recSemIva > finalSemIva
        ? [`Valor recomendado (acima do calculado): ${recSemIva}€ s/IVA (${recComIva}€ c/IVA)`]
        : []),
    ],
    analysisSource: "local_fast_estimate",
    schedulingFee: taxaAgendamento,
    schedulingFeeLabel: taxaAgendamento > 0 ? formatarTaxa(taxaAgendamento) : undefined,
    pelaGrelha,
  };
}

/**
 * Snapshot do preçário para guardar junto ao pedido
 */
export async function createPricingSnapshot() {
  try {
    const settingsMap = await getActivePricingMap();
    return {
      timestamp: new Date().toISOString(),
      source: "backoffice_simulator_values",
      entulho_saco_ensacado: settingsMap.entulho_saco_ensacado,
      entulho_saco_chao: settingsMap.entulho_saco_chao,
      entulho_distancia_km: settingsMap.entulho_distancia_km,
      apartamento_com_elevador_por_andar: settingsMap.apartamento_com_elevador_por_andar,
      apartamento_sem_elevador_por_andar: settingsMap.apartamento_sem_elevador_por_andar,
      acesso_dificil_extra: settingsMap.acesso_dificil_extra,
    };
  } catch (error) {
    console.error("[pricing-helper] Erro ao criar snapshot:", error);
    return null;
  }
}
