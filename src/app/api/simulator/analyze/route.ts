import { FalhaDaIa, iaDisponivel, MODELO_DA_IA, perguntarAoModelo, type ParteDaPergunta } from "@/lib/modelo-da-ia";
import type { NextRequest } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { buscarImagemExterna } from "@/lib/url-externo-seguro";
import type { OrderData, EstimateResult, AnalysisSource } from "../../../simulador/types";
import {
  getActivePricingRulesForGemini,
  createPricingSnapshot,
  calculateFastEstimate,
  buildReferenceEstimate,
  FULL_LOAD_ITEM_THRESHOLD,
  custoDaDeslocacao,
  kmDaBaseQueContam,
  custoPorKmActivo,
} from "@/lib/pricing-helper";
import { buildAnalysisPrompt, ESQUEMA_DO_ORCAMENTO, resumoDosItens } from "@/lib/prompt-do-orcamento";
import { servicoParaOModelo } from "@/lib/nome-do-servico-no-orcamento";
import { createLeadEvent } from "@/lib/db";
import { EVENTO_DA_FALHA_DA_IA, motivoDaFalha } from "@/lib/falhas-da-ia";
import {
  PRECO_DA_PRIMEIRA_GRANDE,
  PRECO_POR_ITEM,
  RECOLHA_MINIMA_DOS_MOVEIS,
  RECOLHA_POR_ANDAR_COM_ELEVADOR,
  RECOLHA_POR_ANDAR_E_PECA_GRANDE,
  RECOLHA_POR_ANDAR_SEM_ELEVADOR,
  valorDasGrandes,
} from "@/lib/precos-publicos";
import { valorDosMoveis } from "@/lib/preco-de-referencia";
import { estimativaParaOCliente } from "@/lib/estimativa-para-o-cliente";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { podeAnalisarComOModelo } from "@/lib/tecto-da-analise-de-fotos";

/**
 * A análise inteira (mão de obra, pressupostos, notas internas) só vai à
 * equipa com sessão; ao público vão os números (11-11-2026, ver
 * estimativa-para-o-cliente.ts). Sem cabeçalho de sessão nem se pergunta à base.
 */
async function eDaEquipa(req: NextRequest): Promise<boolean> {
  if (!req.headers.get("authorization")) return false;
  try {
    return (await requireAdmin(req)).err == null;
  } catch {
    return false;
  }
}

/*
 * O modelo é abortado após este tempo — o cliente nunca fica preso. Eram 4 s com
 * o Gemini; o Claude Sonnet (d228, 05-12-2026) lê as fotografias e devolve o
 * JSON inteiro em mais tempo. O formulário espera 20 s de qualquer maneira
 * (a contagem), e a estimativa corre em paralelo com ela.
 */
const PRAZO_DO_MODELO_S = 14;
/*
 * A PESQUISA NA INTERNET POR PEDIDO SAIU — d59, 16-11-2026. Cada análise com
 * pouca confiança ia ao Google pelo modelo (até 8 s) buscar preços de outras
 * empresas. A internet volta só como referência mensal, aprovada nas Configs
 * (d61). A estimativa é a do motor e a das grelhas publicadas.
 */

// ── Determinar analysisSource final ──────────────────────────────────────────
function resolveAnalysisSource(
  baseSource: AnalysisSource,
  analysis: EstimateResult
): AnalysisSource {
  // Fallback de referência — preservar a fonte original
  if (baseSource === "fallback_reference") return "fallback_reference";

  {
    if (baseSource === "gemini" || baseSource === "clyon_pricing") {
      // O modelo não conseguiu calcular preço → marca como referência (o valor «gemini_reference» fica, por compatibilidade com os pedidos gravados)
      if (!analysis.estimatedPriceWithoutVat || analysis.estimatedPriceWithoutVat <= 0) {
        return "gemini_reference";
      }
      return "clyon_pricing";
    }
    if (baseSource === "timeout_fallback" || baseSource === "local_fast_estimate") {
      return baseSource;
    }
    if (analysis.status === "onsite_required" || analysis.confidence === "low") {
      return "needs_human_review";
    }
    return baseSource;
  }
}

/** Uma falha da análise com o modelo, contada para o Início do backoffice (d59). Nunca segura a resposta. */
function contarAFalha(motivo: ReturnType<typeof motivoDaFalha>, servico: string | undefined): void {
  if (!motivo) return;
  void createLeadEvent({ eventType: EVENTO_DA_FALHA_DA_IA, label: motivo, serviceType: servico ?? null }).catch(() => {});
}

export async function POST(req: NextRequest) {
  // Rate limit: 20 análises por IP por 60 segundos
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`analyze:${ip}`, 20, 60);
  if (!rl.allowed) {
    return Response.json(
      { error: "Demasiados pedidos. Aguarde um momento e tente novamente." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  let order: OrderData;
  try {
    const body = await req.json();
    order = body.order;
  } catch {
    return Response.json({ error: "Body JSON inválido" }, { status: 400 });
  }

  const daEquipa = await eDaEquipa(req);
  const responder = (r: EstimateResult) => Response.json(daEquipa ? r : estimativaParaOCliente(r));

  // ── 1. Estimativa rápida local (sempre calculada, < 50ms) ────────────────
  const fastEstimate = await calculateFastEstimate(order as never);

  // ── 2. Preparar ficheiros para o modelo ──────────────────────────────────
  // Preservar previewUrl e base64 das IMAGENS para análise multimodal.
  // Vídeos e ficheiros não-imagem são excluídos (o modelo só lê imagens).
  const orderParaOModelo: OrderData = {
    ...order,
    files: order.files?.map((f) => ({
      id:         f.id,
      name:       f.name,
      size:       f.size,
      type:       f.type,
      mimeType:   f.mimeType,
      // Preservar URL e base64 apenas para imagens — vídeos omitidos
      previewUrl: f.type === "image" ? (f.previewUrl ?? undefined) : undefined,
      base64:     f.type === "image" ? (f.base64 ?? undefined)     : undefined,
    })) ?? [],
  };

  /*
   * O TECTO DO DIA (d232): o modelo é pago e a rota é pública. Passado o tecto
   * (por endereço ou global), cai na estimativa local, sem partir o pedido.
   */
  const comChave = iaDisponivel();
  const tecto = comChave ? await podeAnalisarComOModelo(ip) : ({ pode: true } as const);
  if (!comChave || !tecto.pode) {
    if (!comChave) contarAFalha("sem_chave", order.serviceType);
    return responder({
      ...fastEstimate,
      analysisSource: "clyon_pricing" as AnalysisSource,
      confidence: "medium" as const,
      internalNotes: [
        ...fastEstimate.internalNotes,
        comChave
          ? "Tecto diário da análise com o modelo atingido — usada estimativa local."
          : "ANTHROPIC_API_KEY não configurada — usada estimativa local.",
        ...(fastEstimate.recommendedPriceWithoutVat && fastEstimate.recommendedPriceWithoutVat > (fastEstimate.estimatedPriceWithoutVat ?? 0)
          ? [`VALOR RECOMENDADO EMPRESA: ${fastEstimate.recommendedPriceWithoutVat}€ s/IVA (${fastEstimate.recommendedPriceWithVat}€ c/IVA)`]
          : []),
      ],
    } satisfies EstimateResult);
  }

  // ── 3. Chamar o modelo com prazo rígido ──────────────────────────────────
  let analysis: EstimateResult;
  let baseSource: AnalysisSource = "clyon_pricing";

  try {
    const pricingRules = await getActivePricingRulesForGemini();
    const pricingSnapshot = await createPricingSnapshot();
    // Número de itens já calculado deterministicamente pelo motor local — o modelo
    // NUNCA deve recontar a partir do texto livre (era a causa do bug de subcontagem).
    const resolvedItemCount = fastEstimate.itemCount ?? 1;
    const resolvedIsFullLoad = fastEstimate.isFullLoad ?? false;
    const formattedData = formatOrderDataForPrompt(orderParaOModelo, resolvedItemCount, resolvedIsFullLoad, await custoPorKmActivo());
    // hasPhotos: indica ao modelo que deve analisar as imagens em conjunto
    const hasPhotos = (orderParaOModelo.files ?? []).some(
      (f) => f.type === "image" && (f.base64 || f.previewUrl)
    );
    const prompt = buildAnalysisPrompt(formattedData, pricingRules, hasPhotos);

    // ── Construir partes de imagem para análise multimodal ────────────────
    // Converte URLs do Vercel Blob em base64 para o modelo (só do nosso armazenamento).
    // Máximo de 5 imagens, cada uma com timeout de 2s para não atrasar em excesso.
    // Se uma imagem falhar, é ignorada silenciosamente.
    const imageFiles = (orderParaOModelo.files ?? []).filter(
      (f) => f.type === "image" && (f.base64 || f.previewUrl)
    ).slice(0, 5);

    type ImagePart = { imagem: string; mime: string };

    // Fetch de todas as imagens em paralelo (antes era sequencial — até 10s de latência)
    const imageResults = await Promise.allSettled(
      imageFiles.map(async (f): Promise<ImagePart | null> => {
        if (f.base64) {
          const mimeType = f.mimeType ?? "image/jpeg";
          const data = f.base64.replace(/^data:[^;]+;base64,/, "");
          return data.length > 0 ? { imagem: data, mime: mimeType } : null;
        }
        if (f.previewUrl) {
          // Este `fetch` era direto ao que viesse no corpo do pedido: o
          // servidor ia buscar qualquer endereço que lhe mandassem, incluindo
          // os da rede interna, e a resposta dizia ao atacante se o sítio
          // existia. Agora só vai ao nosso armazenamento — ver
          // src/lib/url-externo-seguro.ts.
          const imagem = await buscarImagemExterna(f.previewUrl);
          if (imagem) {
            return { imagem: imagem.buffer.toString("base64"), mime: imagem.mimeType };
          }
        }
        return null;
      })
    );
    const imageParts = imageResults
      .filter((r): r is PromiseFulfilledResult<ImagePart | null> => r.status === "fulfilled")
      .map((r) => r.value)
      .filter((v): v is ImagePart => v !== null);

    // Construir conteúdo: imagens primeiro (contexto visual), depois o prompt de texto.
    const partes: ParteDaPergunta[] = [...imageParts, prompt];
    const resposta = await perguntarAoModelo({
      uso: "simulador",
      sistema: "És o orçamentista sénior da CLYON. Responde só com o objecto JSON pedido.",
      partes,
      segundos: PRAZO_DO_MODELO_S,
      esquema: ESQUEMA_DO_ORCAMENTO,
      maxTokens: 6000,
    });
    const responseText = resposta.texto;
    analysis = parseGeminiResponse(responseText);
    baseSource = "clyon_pricing";
    if (analysis.customerMessage === RESPOSTA_ILEGIVEL) contarAFalha("resposta_invalida", order.serviceType);

    // Registar na análise se foram usadas fotos (para rastreabilidade interna)
    if (imageParts.length > 0) {
      analysis = {
        ...analysis,
        internalNotes: [
          ...(analysis.internalNotes ?? []),
          `Análise multimodal: ${imageParts.length} foto(s) enviadas ao ${MODELO_DA_IA} para ajuste visual de volume/itens.`,
        ],
      };
    }

    // Zero-price guard: se o modelo devolveu preço 0 ou null, aplicar fallback de referência
    const geminiPrice = analysis.estimatedPriceWithoutVat;
    if (!geminiPrice || geminiPrice <= 0) {
      const ref = buildReferenceEstimate(order as never);
      analysis = {
        ...ref,
        // Manter campos qualitativos do modelo (summary, missingFields, assumptions)
        status: analysis.status === "needs_more_info" ? "needs_more_info" : ref.status,
        summary: analysis.summary || ref.summary,
        missingFields: [...(analysis.missingFields ?? []), ...(ref.missingFields ?? [])],
        assumptions: [...(analysis.assumptions ?? []), ...ref.assumptions],
        internalNotes: [
          ...(analysis.internalNotes ?? []),
          "O modelo devolveu preço 0 ou null — aplicada estimativa de referência.",
          ...ref.internalNotes,
        ],
      } as EstimateResult;
      baseSource = "gemini_reference";
    }

    // Guarda de mínimo (anti-prejuízo): o motor local já sabe o mínimo comercial
    // real (por item, de zona, de entulho ou de mudança) para este pedido —
    // se o Gemini devolver um preço abaixo desse mínimo (ex: por ter avaliado
    // a descrição como tendo menos itens do que realmente tem), o preço é
    // ajustado para o mínimo local, preservando os campos qualitativos do Gemini.
    const localFloor = fastEstimate.estimateMinWithoutVat ?? fastEstimate.estimatedPriceWithoutVat ?? 0;
    if (
      localFloor > 0 &&
      analysis.estimatedPriceWithoutVat !== null &&
      analysis.estimatedPriceWithoutVat < localFloor
    ) {
      const geminiPriceBeforeClamp = analysis.estimatedPriceWithoutVat;
      const vatRate = 0.23;
      const clampedWithVat = Math.round(localFloor * (1 + vatRate) * 100) / 100;
      analysis = {
        ...analysis,
        estimatedPriceWithoutVat: localFloor,
        vatAmount: Math.round(localFloor * vatRate * 100) / 100,
        estimatedPriceWithVat: clampedWithVat,
        estimateMinWithoutVat: localFloor,
        estimateMaxWithoutVat: Math.max(analysis.estimateMaxWithoutVat ?? localFloor, fastEstimate.estimateMaxWithoutVat ?? localFloor),
        internalNotes: [
          ...(analysis.internalNotes ?? []),
          `Preço do modelo (${geminiPriceBeforeClamp}€ s/IVA) estava abaixo do mínimo comercial calculado (${localFloor}€ s/IVA, ${resolvedItemCount} item(ns)) — ajustado para evitar prejuízo.`,
        ],
      } as EstimateResult;
    }

    analysis = {
      ...analysis,
      itemCount: resolvedItemCount,
      isFullLoad: resolvedIsFullLoad,
      estimateMinWithVat: analysis.estimateMinWithoutVat != null ? Math.round(analysis.estimateMinWithoutVat * 1.23 * 100) / 100 : fastEstimate.estimateMinWithVat,
      estimateMaxWithVat: analysis.estimateMaxWithoutVat != null ? Math.round(analysis.estimateMaxWithoutVat * 1.23 * 100) / 100 : fastEstimate.estimateMaxWithVat,
      internalNotes: [
        ...(analysis.internalNotes || []),
        `Preçário usado: ${pricingSnapshot?.timestamp || "default"}`,
      ],
      _pricingSnapshot: pricingSnapshot ?? undefined,
    };
  } catch (error) {
    const isTimeout = error instanceof FalhaDaIa && error.tipo === "tempo";
    console.error(
      "[v0] /api/simulator/analyze:",
      isTimeout ? "o modelo demorou de mais — usando estimativa local" : "Erro do modelo",
      isTimeout ? "" : error
    );
    analysis = {
      ...fastEstimate,
      internalNotes: [
        ...fastEstimate.internalNotes,
        isTimeout
          ? `O modelo (${MODELO_DA_IA}) não respondeu em ${PRAZO_DO_MODELO_S} s. Estimativa rápida local usada.`
          : `Erro do modelo (${MODELO_DA_IA}): ${error instanceof Error ? error.message : String(error)}. Estimativa rápida local usada.`,
      ],
    };
    baseSource = isTimeout ? "timeout_fallback" : "local_fast_estimate";
    contarAFalha(motivoDaFalha({ analysisSource: baseSource }), order.serviceType);
  }

  /*
   * NA MUDANÇA, O PREÇO É O DA TABELA — 25-10-2026.
   *
   * O motor local conta a mudança com `orcamentoDaMudanca` (a tabela à hora de
   * `tabela-das-mudancas.ts`); o Gemini contava com os 70 €/h e as 7 horas de
   * base do aviso antigo, e o número dele ficava por cima do da tabela. A
   * mudança contrata-se à hora: o valor de partida é o da tabela, e o modelo
   * fica com o resto (o resumo, os pressupostos, o que falta saber).
   */
  /*
   * NA GARAGEM, NO SÓTÃO E NA CAVE, A FAIXA PUBLICADA — 29-10-2026. O mesmo que
   * na mudança: o valor é o da grelha (`ESVAZIAMENTO_POR_ESPACO`), e o modelo
   * fica com o resto. Sem volume não há número (proposta com fotografias).
   */
  /*
   * E EM TODA A GRELHA PUBLICADA — 10-11-2026 (d22). O entulho, os móveis por
   * peça (do seletor ou descritos em texto), o esvaziamento pela tipologia e os
   * monos ficavam com o número do modelo, só travado pelo mínimo: o site, a app
   * e a Mesa davam três contas para o mesmo pedido. O motor diz quando o preço
   * saiu de uma grelha publicada (`pelaGrelha`), e aí o número é o dele.
   */
  const daGrelha = fastEstimate.pelaGrelha === true;
  if (daGrelha && fastEstimate.estimatedPriceWithoutVat) {
    analysis = {
      ...analysis,
      estimatedPriceWithoutVat: fastEstimate.estimatedPriceWithoutVat,
      vatAmount: fastEstimate.vatAmount,
      estimatedPriceWithVat: fastEstimate.estimatedPriceWithVat,
      estimateMinWithoutVat: fastEstimate.estimateMinWithoutVat,
      estimateMaxWithoutVat: fastEstimate.estimateMaxWithoutVat,
      estimateMinWithVat: fastEstimate.estimateMinWithVat,
      estimateMaxWithVat: fastEstimate.estimateMaxWithVat,
      labor: fastEstimate.labor ?? analysis.labor,
      customerMessage: fastEstimate.customerMessage,
      internalNotes: [
        ...(analysis.internalNotes ?? []),
        order.serviceType === "mudanca"
          ? `Mudança: preço da tabela à hora (${fastEstimate.estimatedPriceWithoutVat}€ s/IVA), e não o do modelo.`
          : `Preço da grelha publicada (${fastEstimate.estimateMinWithoutVat}–${fastEstimate.estimateMaxWithoutVat}€ s/IVA), e não o do modelo.`,
      ],
    };
  }

  // ── 5. Determinar fonte e confiança finais ───────────────���────────────────
  const analysisSource = resolveAnalysisSource(baseSource, analysis);

  // Confiança: propagar o que o Gemini definiu, ou inferir
  let confidence: "high" | "medium" | "low" = analysis.confidence ?? "medium";
  if (analysis.status === "onsite_required" || analysis.status === "needs_more_info") {
    confidence = "low";
  } else if (analysis.estimatedPriceWithoutVat && analysis.missingFields?.length === 0) {
    confidence = "high";
  }

  // ── 6. Mensagem ao cliente — nunca expor referência externa ──────────────
  let customerMessage = analysis.customerMessage;
  if (
    analysisSource === "web_reference_only" ||
    analysisSource === "needs_human_review" ||
    analysisSource === "gemini_reference" ||
    analysisSource === "fallback_reference" ||
    confidence === "low"
  ) {
    customerMessage =
      "Pedido recebido. A CLYON confere o pedido e envia-o aos parceiros da sua zona.";
  }

  // ── Deslocação — garantir que o resultado leva sempre a distância do pedido ──
  // Se o Gemini não devolveu "travel" (ex: timeout/fallback local), derivamos a
  // partir da distância enviada no pedido para que o admin veja sempre os km.
  let travel = analysis.travel;
  const orderKm = order.distanceFromBase?.distanceKm ?? null;
  if ((!travel || travel.distanceKm == null) && orderKm != null) {
    travel = {
      distanceKm: orderKm,
      durationText: order.distanceFromBase?.durationText ?? null,
      // Longe da base o parceiro é local (d127): sem deslocação desde a base.
      distanceCost: custoDaDeslocacao(kmDaBaseQueContam(order.serviceType, orderKm) ?? 0, await custoPorKmActivo()),
      source: order.distanceFromBase?.isEstimate ? "estimate" : "google",
    };
  }

  // ── 7. Compor resposta final ──────────────────────────────────────────────
  const result: EstimateResult = {
    ...analysis,
    ...(travel ? { travel } : {}),
    analysisSource,
    confidence,
    customerMessage,
    // Preservar valor recomendado calculado localmente como metadado interno.
    // O Gemini não calcula este campo — vem sempre do motor local (calculateFastEstimate).
    recommendedPriceWithoutVat: fastEstimate.recommendedPriceWithoutVat,
    recommendedPriceWithVat: fastEstimate.recommendedPriceWithVat,
    // A taxa de agendamento é uma tabela, não uma estimativa: 29,99 hoje,
    // 14,99 amanhã, 0 até aos 7 dias, 9,99 dos 8 aos 30. Vem sempre do motor
    // local. Se viesse do Gemini, um dia ele inventava um valor e passávamos
    // a cobrar o que um modelo achou — e nem um teste apanharia isso.
    schedulingFee: fastEstimate.schedulingFee,
    schedulingFeeLabel: fastEstimate.schedulingFeeLabel,
  };

  return responder(result);
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatOrderDataForPrompt(order: OrderData, resolvedItemCount: number, isFullLoad: boolean, custoKm: number): string {
  const lines = [
    "=== DADOS DO PEDIDO ===",
    "",
    `Tipo de Serviço: ${getServiceName(order.serviceType)}`,
    `Descrição: ${order.description || "(não fornecida)"}`,
    "",
    "=== CONTAGEM DE ITENS (PRÉ-CALCULADA — NÃO RECALCULAR) ===",
    `Número de Itens: ${resolvedItemCount}`,
    `Classificação: ${isFullLoad ? `Carga completa (≥ ${FULL_LOAD_ITEM_THRESHOLD} itens ou esvaziamento)` : "Itens soltos (cobrança por item)"}`,
    `Volume Estimado: ${order.volumeTier === "carrinha" ? "Enche uma carrinha (poucos itens)" : order.volumeTier === "camiao_caixa" ? "Enche a caixa de um camião (volume médio)" : order.volumeTier === "camiao_lixo" ? "Enche um camião (grande volume)" : order.volumeTier === "incerto" ? "Cliente não tem certeza do volume" : "(não especificado)"}`,
    "Este valor já foi determinado pelo motor de preços CLYON a partir da lista de itens, descrição e/ou selecção de volume. USA EXATAMENTE este número de itens nos teus cálculos — não tentes recontar a partir da descrição em texto livre.",
  ];

  if (order.serviceType === "recolha_entulho") {
    lines.push(
      "",
      "=== DETALHES DO ENTULHO ===",
      `Estado do Entulho: ${
        order.entulhoState === "ensacado"
          ? "Já ensacado"
          : order.entulhoState === "chao"
          ? "No chão/Por ensacar — usar fórmula de tempo × 1.3"
          : order.entulhoState === "misto"
          ? "Misto (alguns ensacados, alguns não)"
          : "(não especificado)"
      }`,
      `Quantidade de Sacos: ${order.entulhoQuantidade || "(não fornecida)"}`,
    );
  }

  if (order.serviceType === "recolha_moveis" && order.movelMode === "item") {
    const p = order.movelItemsPequeno ?? 0;
    const m = order.movelItemsMedio ?? 0;
    const g = order.movelItemsGrande ?? 0;
    lines.push(
      "",
      "=== MODO ITEM (PREÇO FIXO POR TAMANHO) ===",
      `ATENÇÃO: Este pedido usa preço fixo por tamanho — custo laboral ANULADO.`,
      `Itens Pequenos (mesinha, micro-ondas…): ${p} × ${PRECO_POR_ITEM.pequeno} € = ${p * PRECO_POR_ITEM.pequeno} €`,
      `Itens Médios (fogão, frigorífico bar…): ${m} × ${PRECO_POR_ITEM.medio} € = ${m * PRECO_POR_ITEM.medio} €`,
      `Itens Grandes (sofá, armário, frigorífico…): ${g} — a primeira ${PRECO_DA_PRIMEIRA_GRANDE} €, as seguintes ${PRECO_POR_ITEM.grande} € = ${valorDasGrandes(g)} €`,
      // A recolha mínima (d7, 04-11-2026): a soma das peças nunca fica abaixo dela.
      `Subtotal Itens: ${p * PRECO_POR_ITEM.pequeno + m * PRECO_POR_ITEM.medio + valorDasGrandes(g)} € sem IVA (nunca abaixo da recolha mínima de ${RECOLHA_MINIMA_DOS_MOVEIS} € sem IVA)`,
      // Os andares por trabalho (d6 v2, 03-11-2026): a mesma conta da R12 e do motor (`valorDosMoveis`).
      `Andares, somados depois do mínimo: +${RECOLHA_POR_ANDAR_COM_ELEVADOR} € por andar com elevador; sem elevador, +${RECOLHA_POR_ANDAR_E_PECA_GRANDE} € por andar e por peça grande, nunca menos de ${RECOLHA_POR_ANDAR_SEM_ELEVADOR} € por andar; a peça grande que não cabe no elevador conta como escada; o estacionamento a mais de 30 m ou difícil conta como um andar sem elevador. Sem deslocação nem outras taxas.`,
      `Total das peças com os andares: ${valorDosMoveis({ pequeno: p, medio: m, grande: g }, { floor: order.floor, hasElevator: order.hasElevator, parkingDistance: order.parkingDistance, pecasNoElevador: order.pecasNoElevador })?.valor ?? 0} € sem IVA — é este o preço.`,
    );
  }

  if (order.serviceType === "mudanca") {
    const elevLabel = (v?: string) =>
      v === "yes" ? "Sim, funciona" : v === "small" ? "Sim, pequeno" : v === "no" ? "Não tem" : v === "unknown" ? "Não sabe" : "(não especificado)";
    const parkLabel = (v?: string) =>
      v === "door" ? "À porta" : v === "under_20m" ? "Até 20m" : v === "over_30m" ? "Mais de 30m" : v === "difficult" ? "Difícil" : v === "unknown" ? "Não sabe" : "(não especificado)";

    lines.push(
      "",
      "=== MUDANÇA: MORADA DE ORIGEM ===",
      `Morada: ${order.originAddress?.formattedAddress || "(não fornecida)"}`,
      `Localidade: ${order.originAddress?.city || "(não fornecida)"}`,
      `Código Postal: ${order.originAddress?.postalCode || "(não fornecido)"}`,
      "",
      "=== MUDANÇA: ACESSO NA ORIGEM ===",
      `Andar: ${order.originAccess?.floor || "(não fornecido)"}`,
      `Elevador: ${elevLabel(order.originAccess?.hasElevator)}`,
      `Estacionamento: ${parkLabel(order.originAccess?.parkingDistance)}`,
      `Acesso Difícil: ${order.originAccess?.difficultAccess ? "Sim" : "Não"}`,
      "",
      "=== MUDANÇA: MORADA DE DESTINO ===",
      `Morada: ${order.destinationAddress?.formattedAddress || "(não fornecida)"}`,
      `Localidade: ${order.destinationAddress?.city || "(não fornecida)"}`,
      `Código Postal: ${order.destinationAddress?.postalCode || "(não fornecido)"}`,
      "",
      "=== MUDANÇA: ACESSO NO DESTINO ===",
      `Andar: ${order.destinationAccess?.floor || "(não fornecido)"}`,
      `Elevador: ${elevLabel(order.destinationAccess?.hasElevator)}`,
      `Estacionamento: ${parkLabel(order.destinationAccess?.parkingDistance)}`,
      `Acesso Difícil: ${order.destinationAccess?.difficultAccess ? "Sim" : "Não"}`,
      "",
      "=== MUDANÇA: PERCURSO (OBRIGATÓRIO CONSIDERAR NO PREÇO) ===",
      `Base CLYON: Av. Q.ta das Laranjeiras, 2865-688 Fernão Ferro, Portugal`,
      `Distância Base→Origem: ${order.distanceFromBase?.distanceKm ? `${order.distanceFromBase.distanceKm} km${order.distanceFromBase.durationText ? ` · ${order.distanceFromBase.durationText}` : ""}` : "(não calculada)"}`,
      `Distância Origem→Destino: ${order.movingDistance?.distanceKm ? `${order.movingDistance.distanceKm} km` : "(não calculada)"}`,
      `Duração Estimada Origem→Destino: ${order.movingDistance?.durationText || "(não calculada)"}`,
    );
  } else {
    const dKm = order.distanceFromBase?.distanceKm;
    /** Os km que contam: nenhuns a mais de 70 km da base, onde o parceiro é local (d127). */
    const kmQueContam = kmDaBaseQueContam(order.serviceType, dKm);
    const longeDaBase = dKm != null && kmQueContam === 0 && dKm > 0;
    lines.push(
      "",
      "=== LOCALIZAÇÃO ===",
      `Morada: ${order.address?.formattedAddress || "(não fornecida)"}`,
      `Localidade: ${order.address?.city || "(não fornecida)"}`,
      `Código Postal: ${order.address?.postalCode || "(não fornecido)"}`,
      "",
      "=== DADOS DE DESLOCAÇÃO (OBRIGATÓRIO CONSIDERAR NO PREÇO) ===",
      `Base CLYON: Av. Q.ta das Laranjeiras, 2865-688 Fernão Ferro, Portugal`,
      `Morada do cliente: ${order.address?.formattedAddress || order.address?.city || "(não fornecida)"}`,
      `Distância da base: ${dKm ? `${dKm} km` : "(NÃO CALCULADA — assume acesso local e assinala em missingFields)"}`,
      `Tempo estimado de deslocação: ${order.distanceFromBase?.durationText || "(não calculado)"}`,
      // O custo por km do motor (d59): eram 2 € por km, quatro vezes o que o motor conta.
      longeDaBase
        ? `Custo de deslocação interno: 0 € (a morada está a ${dKm} km da base, acima de 70 km — vai a um parceiro local; preço pela tabela normal, sem os km desde a base)`
        : `Custo de deslocação interno (${dKm ? `${dKm} km × 2 (ida e volta) × ${custoKm.toFixed(2).replace(".", ",")} €/km` : "km × 2 (ida e volta) × custo por km"}; nas cargas completas e nos esvaziamentos já está dentro da faixa): ${dKm ? `${custoDaDeslocacao(dKm, custoKm)} €` : "(a confirmar)"}`,
      "",
      "=== CONDIÇÕES DE ACESSO ===",
      `Andar: ${order.floor || "(não fornecido)"}`,
      `Elevador: ${order.hasElevator ? "Sim" : "Não / Não especificado"}`,
      `Estacionamento: ${order.parkingDistance || "(não especificado)"}`,
      `Acesso Difícil: ${order.needsDismantling ? "Sim" : "Não"}`,
    );
  }

  lines.push(
    "",
    "=== URGÊNCIA ===",
    `Urgência: ${order.urgency || "(não especificada)"}`,
    "",
    "=== ITENS ===",
    `Objetos Pesados: ${order.heavyItems?.length ? order.heavyItems.join(", ") : "Nenhum especificado"}`,
    `Fotos/Vídeos Enviados: ${order.files?.length || 0}`,
  );

  return lines.join("\n");
}

/** A mensagem que marca uma resposta do modelo que não se leu (contada como falha, d59). */
const RESPOSTA_ILEGIVEL = "Erro ao analisar";

function parseGeminiResponse(response: string): EstimateResult {
  try {
    let jsonStr = response.trim();
    if (jsonStr.startsWith("```json")) jsonStr = jsonStr.slice(7);
    if (jsonStr.startsWith("```")) jsonStr = jsonStr.slice(3);
    if (jsonStr.endsWith("```")) jsonStr = jsonStr.slice(0, -3);

    const parsed = JSON.parse(jsonStr.trim());

    const diffLevel = Math.max(1, Math.min(5, parsed.difficultyLevel || 2)) as 1 | 2 | 3 | 4 | 5;

    let labor = undefined;
    if (parsed.labor && typeof parsed.labor.estimatedHours === "number") {
      const hrs = Math.max(1, parsed.labor.estimatedHours);
      labor = {
        estimatedHours: hrs,
        peopleCount: 3 as const,
        hourlyRatePerPerson: 9 as const,
        laborCost: Math.round(hrs * 3 * 9 * 100) / 100,
      };
    }

    // Deslocação — o custo que o modelo deu, ou o do motor (km × 2 × custo por km, d59).
    let travel: EstimateResult["travel"] = undefined;
    const tk = parsed.travel?.distanceKm;
    if (parsed.travel && (typeof tk === "number" || tk === null)) {
      const km = typeof tk === "number" ? tk : null;
      const cost =
        typeof parsed.travel.distanceCost === "number"
          ? parsed.travel.distanceCost
          : km !== null
            ? custoDaDeslocacao(km)
            : null;
      travel = {
        distanceKm: km,
        durationText: typeof parsed.travel.durationText === "string" ? parsed.travel.durationText : null,
        distanceCost: cost,
        source: "google",
      };
    }

    const confidence = (["high", "medium", "low"].includes(parsed.confidence)
      ? parsed.confidence
      : "medium") as "high" | "medium" | "low";

    const validRecommendations = ["pode_aprovar", "pedir_fotos", "pedir_info", "visita_presencial"] as const;
    const recommendation = validRecommendations.includes(parsed.recommendation)
      ? (parsed.recommendation as "pode_aprovar" | "pedir_fotos" | "pedir_info" | "visita_presencial")
      : null;

    return {
      status: parsed.status || "estimated",
      estimatedPriceWithoutVat: parsed.estimatedPriceWithoutVat ?? null,
      vatAmount: parsed.vatAmount ?? null,
      estimatedPriceWithVat: parsed.estimatedPriceWithVat ?? null,
      estimateMinWithoutVat: typeof parsed.estimateMinWithoutVat === "number" ? parsed.estimateMinWithoutVat : null,
      estimateMaxWithoutVat: typeof parsed.estimateMaxWithoutVat === "number" ? parsed.estimateMaxWithoutVat : null,
      estimateMinWithVat: typeof parsed.estimateMinWithVat === "number" ? parsed.estimateMinWithVat : null,
      estimateMaxWithVat: typeof parsed.estimateMaxWithVat === "number" ? parsed.estimateMaxWithVat : null,
      difficultyLevel: diffLevel,
      confidence,
      teamSize: typeof parsed.teamSize === "string" ? parsed.teamSize : null,
      estimatedHoursText: typeof parsed.estimatedHoursText === "string" ? parsed.estimatedHoursText : null,
      recommendation,
      summary: parsed.summary || "Análise com base nos dados fornecidos",
      assumptions: Array.isArray(parsed.assumptions) ? parsed.assumptions : [],
      missingFields: Array.isArray(parsed.missingFields) ? parsed.missingFields : [],
      customerMessage: parsed.customerMessage || "Análise completada",
      internalNotes: Array.isArray(parsed.internalNotes) ? parsed.internalNotes : [],
      labor,
      travel,
      assistantBriefing: parsed.assistantBriefing && typeof parsed.assistantBriefing === "object"
        ? {
            // d228: vem em lista (o esquema estrito); volta a `{ "sofá": 2 }`.
            itemSummary: resumoDosItens(parsed.assistantBriefing.itemSummary),
            accessConditions: Array.isArray(parsed.assistantBriefing.accessConditions)
              ? parsed.assistantBriefing.accessConditions
              : [],
            risks: Array.isArray(parsed.assistantBriefing.risks) ? parsed.assistantBriefing.risks : [],
            estimatedHoursMin: typeof parsed.assistantBriefing.estimatedHoursMin === "number"
              ? parsed.assistantBriefing.estimatedHoursMin
              : 1,
            estimatedHoursMax: typeof parsed.assistantBriefing.estimatedHoursMax === "number"
              ? parsed.assistantBriefing.estimatedHoursMax
              : 3,
            confidenceLevel: (["high", "medium", "low"].includes(parsed.assistantBriefing.confidenceLevel)
              ? parsed.assistantBriefing.confidenceLevel
              : "medium") as "high" | "medium" | "low",
            pricingNotes: Array.isArray(parsed.assistantBriefing.pricingNotes)
              ? parsed.assistantBriefing.pricingNotes
              : [],
          }
        : null,
    };
  } catch (error) {
    console.error("[v0] parseGeminiResponse: Erro ao parse JSON", error);
    const diffLevel: 1 | 2 | 3 | 4 | 5 = 2;
    return {
      status: "needs_more_info",
      estimatedPriceWithoutVat: null,
      vatAmount: null,
      estimatedPriceWithVat: null,
      difficultyLevel: diffLevel,
      confidence: "low",
      summary: "Análise incompleta. Por favor, forneça mais informações.",
      assumptions: [],
      missingFields: ["Dados incompletos para análise precisa"],
      customerMessage: RESPOSTA_ILEGIVEL,
      internalNotes: [],
    };
  }
}

function getServiceName(serviceType?: string): string {
  return servicoParaOModelo(serviceType);
}
