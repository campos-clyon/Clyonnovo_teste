import { FULL_LOAD_ITEM_THRESHOLD, MINIMO_DO_ENTULHO, GRELHA_DA_MANUTENCAO_PARA_O_MODELO, GRELHA_DO_ENTULHO_PARA_O_MODELO } from "@/lib/pricing-helper";
import {
  ENTULHO_ATE_10_SACOS,
  ENTULHO_POR_VOLUME,
  ESVAZIAMENTO_POR_TIPOLOGIA,
  NOME_DO_TAMANHO,
  PECAS_DE_REFERENCIA,
  PECAS_EM_TEXTO,
  PRECOS,
  PRECO_POR_SACO,
  RECOLHA_MINIMA_DOS_MOVEIS,
  RECOLHA_POR_ANDAR_COM_ELEVADOR,
  precoDaPeca,
  type PecaDeReferencia,
} from "@/lib/precos-publicos";
import { comIvaEscrito, semIvaEscrito, type Valor } from "@/lib/quanto-custa";
import {
  PRECO_POR_HORA,
  DESLOCACAO_DA_MUDANCA_PARA_O_MODELO,
  RAIO_INCLUIDO_KM,
  TIPOLOGIA_POR_EXTENSO,
  orcamentoDaMudanca,
  type Tipologia,
} from "@/lib/tabela-das-mudancas";
import { precoPublicoConhecido, regrasDaMudancaParaOModelo } from "@/lib/preco-publico-das-mudancas";
import { oQueAClyonFaz } from "@/lib/frase-unica";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { ATENDIMENTO } from "@/lib/promessas-publicas";

/**
 * AS INSTRUÇÕES AO MODELO QUE ESTIMA O ORÇAMENTO — 25-10-2026.
 *
 * Viviam dentro de /api/simulator/analyze, com uma tabela própria: as
 * mudanças a 70 €/h, com 7 horas de base e mínimo de 210 €, e o entulho a
 * 3 € por saco. O site e o motor diziam 50 €/h, mínimo de 3 horas, e a
 * grelha do entulho. Os números passam a vir das fontes
 * (`tabela-das-mudancas.ts`, `precos-publicos.ts`), e o texto vive aqui para
 * se poder testar sem chamar o Gemini — uma rota do Next.js não pode exportar
 * mais do que os métodos.
 *
 * E AS FAIXAS TAMBÉM — 28-10-2026 (d8). Ficavam cerca de oito valores escritos
 * à mão: o mínimo por item (~48,78 €, quando as peças do site começam mais
 * abaixo) e uma tabela por zona para a carga completa e o esvaziamento, abaixo
 * das faixas publicadas por tipologia. Passam a sair de `PECAS_DE_REFERENCIA`,
 * `ESVAZIAMENTO_POR_TIPOLOGIA` e `PRECOS.esvaziamento_*`, e cada número vai
 * sem IVA com o valor com IVA ao lado, escrito como nas páginas «quanto custa»
 * (`semIvaEscrito`/`comIvaEscrito`). O teste da orquestra (regra l) chumba um
 * «NNN €» escrito à mão neste ficheiro. O motor (pricing-helper.ts, e o texto
 * da estrutura de custos que ele manda ao modelo) fica para outra decisão.
 */

/** «40 – 65 € s/IVA (49,20 – 79,95 € c/IVA)» — o sem IVA nunca sozinho. */
const comOIva = (v: Valor) => `${semIvaEscrito(v)} s/IVA (${comIvaEscrito(v)} c/IVA)`;

const faixa = (p: { minimo: number; maximo?: number }): Valor =>
  p.maximo != null ? { tipo: "faixa", de: p.minimo, ate: p.maximo } : { tipo: "desde", de: p.minimo };

function exigir(n: number | null | undefined, onde: string): number {
  if (n == null) throw new Error(`${onde} sem preço em precos-publicos.ts`);
  return n;
}

function peca(nome: RegExp) {
  return PECAS_DE_REFERENCIA.find((p) => nome.test(p.peca)) ?? PECAS_DE_REFERENCIA[0];
}

function tipologia(chave: string) {
  const t = ESVAZIAMENTO_POR_TIPOLOGIA.find((x) => x.chave === chave);
  if (!t) throw new Error(`Tipologia de esvaziamento desconhecida: ${chave}`);
  return t;
}

/** «peça média, 30 € s/IVA (36,90 € c/IVA)» — uma peça de referência pela tabela das peças (d7, 04-11-2026). */
const pecaPelaTabela = (p: PecaDeReferencia) => `${NOME_DO_TAMANHO[p.tamanho]}, ${comOIva({ tipo: "exacto", valor: precoDaPeca(p) })}`;

/** «Mesa com cadeiras: peça média, 30 € s/IVA (…)» — a peça de referência do site. */
const MESA = peca(/mesa/i);
const MESA_COM_CADEIRAS = `${MESA.peca}: ${pecaPelaTabela(MESA)}`;
const SOFA = peca(/sof[áa]/i);

/** A recolha mínima dos móveis por peça (d7): a soma das peças nunca fica abaixo dela. */
const RECOLHA_MINIMA = comOIva({ tipo: "exacto", valor: RECOLHA_MINIMA_DOS_MOVEIS });

/** 3 m³ de entulho, a granel ou em sacos: os sacos que faz e a faixa deles (d7). */
const TRES_METROS = (() => {
  const v = ENTULHO_POR_VOLUME.find((x) => x.m3 === 3);
  if (!v) throw new Error("A grelha do entulho não tem a linha dos 3 m³");
  return v;
})();

/** Uma divisão cheia, garagem ou arrecadação — a carga completa sem a casa toda. */
const CARGA_SEM_A_CASA = exigir(PRECOS.esvaziamento_casa.minimo, "esvaziamento_casa");
const APARTAMENTOS: Valor = {
  tipo: "faixa",
  de: exigir(PRECOS.esvaziamento_apartamento.minimo, "esvaziamento_apartamento"),
  ate: exigir(PRECOS.esvaziamento_apartamento.maximo, "esvaziamento_apartamento"),
};
const T2 = tipologia("T2");
const T3 = tipologia("T3");

/** As faixas do esvaziamento, uma por linha, como a página «quanto custa» as mostra. */
const FAIXAS_DO_ESVAZIAMENTO = [
  `Uma divisão cheia, garagem ou arrecadação (carga completa sem ser a casa toda) → ${comOIva({ tipo: "desde", de: CARGA_SEM_A_CASA })}`,
  ...ESVAZIAMENTO_POR_TIPOLOGIA.map((t) => `${t.tipo} → ${comOIva(faixa(t))}`),
]
  .map((l) => `        ${l}`)
  .join("\n");

/** Três mudanças de exemplo, contadas pela tabela de REFERÊNCIA — os números mudam com ela. */
const EXEMPLOS_DA_MUDANCA = (["T1", "T2", "T3"] as Tipologia[])
  .map((t) => {
    // Em intervalo e com a proteção, desde 11-11-2026 (tabela-das-mudancas.ts).
    const o = orcamentoDaMudanca({ tipologia: t, protecao: true });
    return `${TIPOLOGIA_POR_EXTENSO[t]}, sem andares a pé, até ${RAIO_INCLUIDO_KM} km: ${o.intervalo[0]}–${o.intervalo[1]} h × ${PRECO_POR_HORA} € + proteção = ${o.totalSemIvaMinimo}–${o.totalSemIvaMaximo} € s/IVA`;
  })
  .join(" | ");

/**
 * O FECHO DA REGRA DA MUDANÇA — 11-11-2026 (d7). Com parceiros na lista, a
 * estimativa é a do «desde» da lista (os exemplos vão nas regras, contados com
 * a tarifa do parceiro mais barato); sem nenhum, os exemplos da tabela de
 * referência, ditos como referência. Antes dizia-se sempre a hora e o mínimo
 * da referência, como se fossem um preço da CLYON.
 */
function fechoDaMudanca(): string {
  if (precoPublicoConhecido().tipo === "parceiros") {
    return `      A estimativa da mudança faz-se pelo «desde» da lista (acima); o preço final é o do parceiro que o cliente escolher na lista (nunca prometas um preço fixo).`;
  }
  return `      A estimativa da mudança é a da referência, calculada pelo sistema, e diz-se sempre como referência; o preço final é o do parceiro que o cliente escolher na lista (nunca prometas um preço fixo).
      EXEMPLOS NA REFERÊNCIA: ${EXEMPLOS_DA_MUDANCA}`;
}

export function buildAnalysisPrompt(formattedData: string, pricingRules: string, hasPhotos = false): string {
  return `És o orçamentista sénior da CLYON, uma plataforma portuguesa (sede em Fernão Ferro, Seixal) que liga clientes a parceiros — quem faz o trabalho é o parceiro escolhido; ${oQueAClyonFaz(agoraDoModelo())}.
Pela CLYON, os parceiros fazem recolha de móveis/monos, recolha de entulho, esvaziamento de casas/apartamentos, mudanças e manutenção da casa (reparações e remodelações; obras de construção, com estrutura ou licenças, ainda não).

A tua tarefa é calcular o PREÇO COMERCIAL FINAL que a CLYON vai cobrar ao cliente,
usando obrigatoriamente a estrutura de custos reais abaixo.

═══════════════════════════════════════════════════════════
ESTRUTURA DE CUSTOS E REGRAS (valores atuais do backoffice)
═══════════════════════════════════════════════════════════

${pricingRules}

═══════════════════════════════════════════════════════════
FORMATO DE RESPOSTA (JSON puro — sem markdown, sem texto extra)
═══════════════════════════════════════════════════════════

{
  "status": "estimated" | "onsite_required" | "needs_more_info",
  "estimatedPriceWithoutVat": número (valor RECOMENDADO s/IVA — NUNCA null ou 0),
  "vatAmount": número (= estimatedPriceWithoutVat × 0.23),
  "estimatedPriceWithVat": número (= estimatedPriceWithoutVat × 1.23),
  "estimateMinWithoutVat": número (mínimo s/IVA — NUNCA null ou 0),
  "estimateMaxWithoutVat": número (máximo s/IVA — NUNCA null ou 0),
  "estimateMinWithVat": número (= estimateMinWithoutVat × 1.23),
  "estimateMaxWithVat": número (= estimateMaxWithoutVat × 1.23),
  "difficultyLevel": 1-5,
  "confidence": "high" | "medium" | "low",
  "teamSize": "string ex: 3 pessoas",
  "estimatedHoursText": "string ex: 2 horas",
  "recommendation": "pode_aprovar" | "pedir_fotos" | "pedir_info" | "visita_presencial",
  "summary": "resumo BREVE do cálculo mostrando: horas estimadas, custo combustível, custo pessoal, overhead, total custo, margem aplicada, preço final s/IVA",
  "assumptions": ["pressuposto 1", "pressuposto 2"],
  "missingFields": ["campo em falta 1"],
  "customerMessage": "mensagem pronta para o cliente COM o valor estimado incluído (ex: à volta de X € + IVA)",
  "internalNotes": ["nota interna para a equipa"],
  "assistantBriefing": {
    "itemSummary": [{ "item": "sofá", "quantidade": 2 }, { "item": "armário", "quantidade": 1 }],
    "accessConditions": ["3º andar sem elevador", "corredor estreito"],
    "risks": ["peso elevado", "desmontagem necessária"],
    "estimatedHoursMin": 2,
    "estimatedHoursMax": 3,
    "confidenceLevel": "medium",
    "pricingNotes": ["acesso difícil pode aumentar o valor", "confirmar nº de sacos no local"]
  },
  "labor": {
    "estimatedHours": número (mínimo 1),
    "peopleCount": número de pessoas da equipa,
    "hourlyRatePerPerson": custo €/h por pessoa,
    "laborCost": horas × pessoas × €/h
  },
  "travel": {
    "distanceKm": número (distância da base CLYON à morada, dos DADOS DE DESLOCAÇÃO — null se não calculada),
    "durationText": "string (tempo de deslocação, ex: 43 min — null se não calculado)",
    "distanceCost": número (= o «Custo de deslocação interno» dos DADOS DE DESLOCAÇÃO — componente de deslocação considerada; null se distância desconhecida)
  }
}

═══════════════════════════════════════════════════════════
REGRAS ABSOLUTAS
═══════════════════════════════════════════════════════════

0. NÚMERO DE ITENS: usa SEMPRE o valor em "CONTAGEM DE ITENS (PRÉ-CALCULADA)" acima — está correto e já contabiliza todos os itens mencionados na descrição. NUNCA contes os itens tu mesmo a partir do texto livre nem assumas 1 item quando o valor pré-calculado é maior. Um pedido com 3 ou 4 itens TEM de ser cobrado como 3 ou 4 itens, nunca como 1.
1. USA a fórmula geral para recolhas de móveis/monos e esvaziamento: (combustível + pessoal + overhead) × (1 + margem) = preço s/IVA.
   Para ENTULHO usa EXCLUSIVAMENTE a grelha da regra 2.c (NÃO a fórmula geral custo×margem).
   Para MUDANÇA usa EXCLUSIVAMENTE a regra 2.d: o preço por hora e o mínimo de horas são os de cada parceiro.
2. MÍNIMOS — REGRAS DIFERENTES POR TIPO DE SERVIÇO:
   a) ITENS SOLTOS (1–${FULL_LOAD_ITEM_THRESHOLD - 1} itens — recolha de móveis/monos): NÃO aplicar mínimo de zona.
      Móveis por peça, a tabela do site (s/IVA): ${PECAS_EM_TEXTO}; a soma das peças nunca fica abaixo da recolha mínima de ${RECOLHA_MINIMA}, e os andares somam-se depois do mínimo.
      EXEMPLO CORRETO: ${MESA_COM_CADEIRAS} — é uma peça da tabela, NÃO um valor de carga completa nem de esvaziamento (esses começam nos ${comOIva({ tipo: "exacto", valor: CARGA_SEM_A_CASA })}); sozinha, conta a recolha mínima de ${RECOLHA_MINIMA}.
      EXEMPLO CORRETO: 1 ${SOFA.peca.toLowerCase()}, rés-do-chão, estacionamento à porta → ${pecaPelaTabela(SOFA)}
      Para múltiplos itens soltos: somam-se as peças da tabela, uma a uma (a eficiência de ter a equipa no local conta só nas horas, não no preço).
      Monos com as peças contadas: a mesma tabela das peças (um sofá custa o mesmo nos móveis e nos monos); sem elas, a faixa publicada dos monos, ${comOIva(faixa({ minimo: exigir(PRECOS.recolha_monos.minimo, "recolha_monos"), maximo: PRECOS.recolha_monos.maximo }))}, no meio (no topo com acesso difícil).
   b) CARGA COMPLETA (≥${FULL_LOAD_ITEM_THRESHOLD} itens) e ESVAZIAMENTO: o preço sai das faixas publicadas no site (sem IVA, com o IVA ao lado):
${FAIXAS_DO_ESVAZIAMENTO}
      Os apartamentos ficam dentro de ${comOIva(APARTAMENTOS)}.
      Dentro da faixa, o acesso e a distância decidem o lugar: perto da base, rés-do-chão ou elevador, estacionamento à porta → início da faixa; longe, andares a pé ou acesso difícil → fim da faixa.
      Estas faixas são as do site e valem por cima de qualquer valor por zona da estrutura de custos acima.
      EXEMPLO: Esvaziamento de um T2 em Lisboa, com elevador e estacionamento à porta → ${comOIva({ tipo: "exacto", valor: T2.minimo })}, o início da faixa.
      EXEMPLO: Carga completa no Seixal (uma garagem cheia), o cálculo dá menos do que a faixa → ${comOIva({ tipo: "exacto", valor: CARGA_SEM_A_CASA })}.
      EXEMPLO: Esvaziamento de um T3 num 4.º andar sem elevador → ${comOIva({ tipo: "exacto", valor: exigir(T3.maximo, "T3") })}, o fim da faixa.
   c) ENTULHO — a grelha publicada no site (afeta diretamente o preço final; os sacos contam-se um a um, e o entulho solto pelos sacos que faz, ao mesmo preço):
${GRELHA_DO_ENTULHO_PARA_O_MODELO}
      Mínimo fixo de entulho: ${MINIMO_DO_ENTULHO} € s/IVA (sem mínimo de zona).
      EXEMPLO: 10 sacos ensacados, acesso normal → ${ENTULHO_ATE_10_SACOS.minimo} a ${ENTULHO_ATE_10_SACOS.maximo} € s/IVA.
      EXEMPLO: 50 sacos num 2.º andar com elevador → ${50 * PRECO_POR_SACO.minimo + 2 * RECOLHA_POR_ANDAR_COM_ELEVADOR} a ${50 * PRECO_POR_SACO.maximo + 2 * RECOLHA_POR_ANDAR_COM_ELEVADOR} € s/IVA.
      EXEMPLO: 3 m³ de obra de um T1/T2, a granel (≈ ${TRES_METROS.sacos} sacos) → ${TRES_METROS.de} a ${TRES_METROS.ate} € s/IVA, o mesmo que ${TRES_METROS.sacos} sacos ensacados.
   d) MUDANÇA — à hora, ao preço de cada parceiro (NÃO usar a fórmula geral custo×margem):
${regrasDaMudancaParaOModelo(precoPublicoConhecido())}
      Mudanças NÃO têm limite de distância.
${fechoDaMudanca()}
   e) RECOLHAS (móveis/monos/entulho/esvaziamento) a mais de 70 km da base CLYON: a morada é servida por um parceiro local.
      O preço é o da tabela normal (as regras acima), SEM deslocação: nunca somes os km desde a base. distanceCost = 0.
   f) MANUTENÇÃO DA CASA (reparações e remodelações) — a grelha publicada por tipo de trabalho (NÃO a fórmula geral custo×margem):
${GRELHA_DA_MANUTENCAO_PARA_O_MODELO}
2.1. DESLOCAÇÃO NO PREÇO FINAL:
   - Nas recolhas de itens soltos e nas cargas completas/esvaziamentos até 70 km da base, a distância da base CLYON até à morada (secção "DADOS DE DESLOCAÇÃO") TEM de influenciar o preço final. Acima de 70 km, não (regra 2.e).
   - Para cargas completas/esvaziamentos, as faixas da regra 2.b já incluem a deslocação — os km reais dizem onde fica o preço dentro da faixa (mais longe, mais perto do fim).
   - Para itens soltos, adiciona a componente de deslocação ao custo antes da margem: o «Custo de deslocação interno» dos DADOS DE DESLOCAÇÃO (regra interna CLYON, cobre ida+volta).
   - Para ENTULHO NÃO somes deslocação nenhuma: o preço é a linha da grelha da regra 2.c, o mesmo a qualquer distância. A distância só conta para saber se a morada está a mais de 70 km (regra 2.e).
   - Para mudança, a deslocação é a da tabela das mudanças: ${DESLOCACAO_DA_MUDANCA_PARA_O_MODELO}. As horas contam-se pela tipologia. NÃO somar custo de combustível à parte.
   - Preenche SEMPRE o objeto "travel" com distanceKm, durationText e distanceCost.
   - Se a distância NÃO estiver calculada, assume acesso local, assinala "distancia_base" em missingFields e usa confidence no máximo "medium".
2.2. HORÁRIO DE TRABALHO:
   Horário normal: ${ATENDIMENTO}. Pedidos fora deste horário requerem agendamento prévio com a equipa CLYON. Se o cliente solicitar horário fora desta janela, adiciona nota em internalNotes e inclui aviso em customerMessage.
3. estimatedPriceWithoutVat, estimateMinWithoutVat e estimateMaxWithoutVat NUNCA podem ser null ou 0.
4. Se faltarem dados críticos, dá SEMPRE um intervalo razoável com confidence "low".
5. NUNCA devolveres preços 0 ou null.
6. customerMessage SEMPRE inclui o valor estimado.
7. No summary, mostra o cálculo passo a passo E indica se foi ou não aplicado mínimo.
8. Retorna APENAS JSON válido — sem texto antes ou depois, sem backticks.
${hasPhotos ? `
═══════════════════════════════════════════════════════════
ANÁLISE DE FOTOS (IMAGENS ENVIADAS ACIMA)
═══════════════════════════════════════════════════════════

As imagens acima foram enviadas pelo cliente e mostram o espaço/itens a remover ou transportar.
INSTRUÇÕES PARA ANÁLISE VISUAL:
a) Conta os itens visíveis nas fotos e compara com o valor pré-calculado em "CONTAGEM DE ITENS".
b) Se as fotos revelam MAIS itens do que o valor pré-calculado, adiciona a diferença ao preço.
   Ex: texto diz "alguns móveis" (pré-calc = 3) mas fotos mostram claramente 6 peças → usa 6.
c) Se as fotos confirmam ou mostram MENOS itens, mantém o valor pré-calculado (não reduzires).
d) Avalia o volume/peso aparente: grandes eletrodomésticos, materiais pesados ou volumosos
   que não foram mencionados na descrição devem ser reflectidos no preço.
e) Avalia o estado de acesso: escadas visíveis, corredores estreitos, pisos altos sem elevador.
f) Adiciona em "internalNotes" uma frase como:
   "Análise visual das fotos: X itens contados visualmente vs Y estimado pelo texto. [Ajuste/Sem ajuste]."
   NUNCA mostres esta nota ao cliente — é apenas para uso interno da equipa.
g) Se as fotos não forem relevantes para o cálculo, ignora-as e usa apenas o texto.
` : ""}
═══════════════════���═══════════════════════════════════════
PEDIDO A ANALISAR
═══════════════════════════════════════════════════════════

${formattedData}`;
}

/* ──────────────────────────────────────────────────────────────────────────
 * O FORMATO DA RESPOSTA (structured outputs) — d228, 05-12-2026.
 *
 * O orçamento passou do Gemini para o Claude Sonnet, que recebe também as
 * fotografias. O esquema obriga ao objecto que `parseGeminiResponse` lê (o
 * mesmo do «FORMATO DE RESPOSTA» acima). A única diferença: o
 * `itemSummary` vai em lista (`[{ item, quantidade }]`), porque um esquema
 * estrito não tem chaves livres; a rota volta a pô-lo em `{ "sofá": 2 }`.
 * ────────────────────────────────────────────────────────────────────────── */
const NUMERO = { type: "number" } as const;
const NUMERO_OU_NADA = { anyOf: [{ type: "number" }, { type: "null" }] } as const;
const TEXTO = { type: "string" } as const;
const TEXTO_OU_NADA = { anyOf: [{ type: "string" }, { type: "null" }] } as const;
const FRASES = { type: "array", items: { type: "string" } } as const;
const CONFIANCA = { type: "string", enum: ["high", "medium", "low"] } as const;

export const ESQUEMA_DO_ORCAMENTO = {
  type: "object",
  properties: {
    status: { type: "string", enum: ["estimated", "onsite_required", "needs_more_info"] },
    estimatedPriceWithoutVat: NUMERO,
    vatAmount: NUMERO,
    estimatedPriceWithVat: NUMERO,
    estimateMinWithoutVat: NUMERO,
    estimateMaxWithoutVat: NUMERO,
    estimateMinWithVat: NUMERO,
    estimateMaxWithVat: NUMERO,
    difficultyLevel: { type: "integer" },
    confidence: CONFIANCA,
    teamSize: TEXTO,
    estimatedHoursText: TEXTO,
    recommendation: { type: "string", enum: ["pode_aprovar", "pedir_fotos", "pedir_info", "visita_presencial"] },
    summary: TEXTO,
    assumptions: FRASES,
    missingFields: FRASES,
    customerMessage: TEXTO,
    internalNotes: FRASES,
    assistantBriefing: {
      type: "object",
      properties: {
        itemSummary: {
          type: "array",
          items: { type: "object", properties: { item: TEXTO, quantidade: NUMERO }, required: ["item", "quantidade"] },
        },
        accessConditions: FRASES,
        risks: FRASES,
        estimatedHoursMin: NUMERO,
        estimatedHoursMax: NUMERO,
        confidenceLevel: CONFIANCA,
        pricingNotes: FRASES,
      },
      required: ["itemSummary", "accessConditions", "risks", "estimatedHoursMin", "estimatedHoursMax", "confidenceLevel", "pricingNotes"],
    },
    labor: {
      type: "object",
      properties: { estimatedHours: NUMERO, peopleCount: NUMERO, hourlyRatePerPerson: NUMERO, laborCost: NUMERO },
      required: ["estimatedHours", "peopleCount", "hourlyRatePerPerson", "laborCost"],
    },
    travel: {
      type: "object",
      properties: { distanceKm: NUMERO_OU_NADA, durationText: TEXTO_OU_NADA, distanceCost: NUMERO_OU_NADA },
      required: ["distanceKm", "durationText", "distanceCost"],
    },
  },
  required: [
    "status",
    "estimatedPriceWithoutVat",
    "vatAmount",
    "estimatedPriceWithVat",
    "estimateMinWithoutVat",
    "estimateMaxWithoutVat",
    "estimateMinWithVat",
    "estimateMaxWithVat",
    "difficultyLevel",
    "confidence",
    "teamSize",
    "estimatedHoursText",
    "recommendation",
    "summary",
    "assumptions",
    "missingFields",
    "customerMessage",
    "internalNotes",
    "assistantBriefing",
    "labor",
    "travel",
  ],
} as const;

/** O `itemSummary` da resposta, de volta a `{ "sofá": 2 }` (aceita também o formato antigo). Pura. */
export function resumoDosItens(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (Array.isArray(v)) {
    for (const x of v) {
      const o = x as { item?: unknown; quantidade?: unknown } | null;
      const nome = typeof o?.item === "string" ? o.item.trim() : "";
      const n = typeof o?.quantidade === "number" && Number.isFinite(o.quantidade) ? o.quantidade : null;
      if (nome && n != null) out[nome] = (out[nome] ?? 0) + n;
    }
    return out;
  }
  if (v && typeof v === "object") {
    for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
      if (typeof n === "number" && Number.isFinite(n)) out[k] = n;
    }
  }
  return out;
}
