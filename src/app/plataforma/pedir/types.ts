export type ServiceType =
  | "recolha_moveis"
  | "recolha_monos"
  | "recolha_entulho"
  | "esvaziamento_casa"
  | "esvaziamento_apartamento"
  | "esvaziamento_garagem"
  | "esvaziamento_sotao"
  | "esvaziamento_cave"
  | "esvaziamento_empresa"
  | "mudanca"
  | "montagem_moveis"
  | "jardinagem"
  | "manutencao_casa"
  | "outro";

export type LocationZone = "A" | "B" | "C" | "D";

export interface UploadedFile {
  id: string;
  file?: File;
  previewUrl?: string;
  type?: "image" | "video";
  name: string;
  size: number;
  mimeType?: string;
  base64?: string;
}

export interface AddressData {
  formattedAddress?: string;
  /** A via, sem número. */
  street?: string;
  /** O número de porta — o que a pesquisa devolveu, ou o que o cliente escreveu. */
  streetNumber?: string;
  city?: string;
  postalCode?: string;
  lat?: number;
  lng?: number;
  placeId?: string;
}

export type AddressStatus = "empty" | "typing" | "selected" | "manual_confirmed";
export type DistanceStatus = "idle" | "calculating" | "calculated" | "error";

export interface DistanceFromBase {
  distanceMeters?: number;
  distanceKm?: number;
  durationSeconds?: number;
  durationText?: string;
  calculatedAt?: string;
  isEstimate?: boolean; // true quando calculado por Haversine (sem Google Maps)
}

export interface ReceiverData {
  name?: string;
  phone?: string;
  email?: string;
}

// ── Mudança: condições de acesso por local ──────────────────────────────────
export interface MovingAccess {
  floor?: string;
  hasElevator?: "yes" | "small" | "no" | "unknown";
  parkingDistance?: "door" | "under_20m" | "over_30m" | "difficult" | "unknown";
  difficultAccess?: boolean;
  accessNotes?: string;
}

// ── Mudança: distância origem → destino ──────────────────────────────────────
export interface MovingDistance {
  distanceMeters?: number;
  distanceKm?: number;
  durationSeconds?: number;
  durationText?: string;
  calculatedAt?: string;
  isEstimate?: boolean;
}

export interface OrderData {
  serviceType?: ServiceType;
  description?: string;
  files?: UploadedFile[];
  locationZone?: LocationZone;
  city?: string;
  address?: AddressData;
  addressStatus?: AddressStatus;
  distanceFromBase?: DistanceFromBase;
  distanceStatus?: DistanceStatus;
  floor?: string;
  hasElevator?: "yes" | "small" | "no" | "unknown";
  parkingDistance?: "door" | "under_20m" | "over_30m" | "difficult" | "unknown";
  needsDismantling?: "no" | "simple" | "medium" | "complex" | "unknown";
  heavyItems?: string[];
  urgency?: "no" | "today" | "tomorrow" | "this_week" | "flexible";
  receiver?: ReceiverData;
  // Campos específicos para entulho
  entulhoState?: "ensacado" | "chao" | "misto" | "bigbags" | "unknown";
  entulhoQuantidade?: string;
  entulhoQuantidadeEnsacados?: string;   // misto: sacos já ensacados
  entulhoQuantidadePorEnsacar?: string;  // misto: sacos por ensacar
  entulhoQuantidadeBigBags?: string;     // big bags: nº de big bags (1 = 38 sacos, SACOS_POR_BIG_BAG)
  entulhoVolume?: "carrinha" | "camiao_caixa" | "camiao_lixo" | "incerto"; // estimativa visual
  entulhoQuantidadeIncerta?: boolean;    // cliente marcou "não tenho a certeza"
  // Estimativa visual de quantidade — recolha_moveis, recolha_monos, esvaziamento_casa,
  // esvaziamento_apartamento (categorias onde "quanto enche" é a pergunta certa).
  volumeTier?: "carrinha" | "camiao_caixa" | "camiao_lixo" | "incerto";
  quantityExact?: string;
  // Campos específicos para mudança (dois endereços)
  originAddress?: AddressData;
  originAddressValue?: string;
  originAddressStatus?: AddressStatus;
  destinationAddress?: AddressData;
  destinationAddressValue?: string;
  destinationAddressStatus?: AddressStatus;
  originAccess?: MovingAccess;
  destinationAccess?: MovingAccess;
  movingDistance?: MovingDistance;
  movingDistanceStatus?: DistanceStatus;
  /** Marcação recorrente (só relevante para categorias tipo jardinagem/manutenção) */
  recurrenceFrequency?: "semanal" | "quinzenal" | null;
  // ── Móveis: modo de cálculo (Carga vs Item) ──────────────────────────────
  /** "carga" → estima por volume (comportamento padrão); "item" → preço fixo por tamanho */
  movelMode?: "carga" | "item";
  /** Nº de itens pequenos (micro-ondas, mesinha de cabeceira…) — 25 €/un, máx 20 */
  movelItemsPequeno?: number;
  /** Nº de itens médios (fogão, frigorífico bar…) — 50 €/un */
  movelItemsMedio?: number;
  /** Nº de itens grandes (sofá, armário, frigorífico, máquina de lavar…) — 60 €/un */
  movelItemsGrande?: number;

  // ── Plataforma (16-08-2026) ──────────────────────────────────────────────
  /**
   * Quanto o cliente está disposto a pagar. Não confundir com a estimativa do
   * motor: esta é a decisão dele, aquela é a opinião nossa.
   *
   * Guardado como texto porque é o que o input devolve, e converter a cada
   * tecla estragava "80," a meio de ser escrito. A validação é feita por
   * `validarValorDesejado` (src/lib/pedido-valores.ts) — no envio, e outra vez
   * no servidor.
   */
  valorDesejadoCliente?: string;
  /**
   * QUER O NIF NA FACTURA — 01-10-2026. Era «precisa de fatura?», e com os
   * preços a IVA incluído há factura em todas as vendas: a pergunta deixou de
   * mudar o preço e passou a ser só se a factura leva o NIF dele. A coluna
   * `precisaFatura` fica, com este sentido.
   */
  precisaFatura?: boolean;
  /** O NIF para a factura, quando o quer lá. Opcional; 9 dígitos. */
  nifFactura?: string;
  /** Se precisa de guia de transporte (e-GAR) — exige transportador licenciado. */
  precisaGuiaTransporte?: boolean;
  /**
   * Como quer pagar: "na_plataforma", "dinheiro" ou "pos_recolha". Escolhe-se
   * ao pedir — antes de existir profissional nenhum — e é o profissional quem
   * mais precisa de o saber. Ver `src/lib/forma-de-pagamento.ts`.
   */
  formaDePagamento?: string;
  // ── Montagem de móveis (d132, 26-11-2026): os ids de simulador-por-categoria.ts ──
  operacaoDaMontagem?: "montar" | "desmontar" | "os_dois";
  pecasDaMontagem?: Record<string, number>;
  fixarAParede?: number;
  retirarEmbalagens?: boolean;
  cozinhaNaMontagem?: boolean;
  /** Nas recolhas e na mudança: as peças a desmontar (e montar no destino), pela tabela da montagem. */
  desmontarPecas?: Record<string, number>;
}

export type EstimateStatus = "estimated" | "needs_more_info" | "onsite_required";
export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export type AnalysisSource =
  | "clyon_pricing"
  | "clyon_pricing_plus_web_reference"
  | "web_reference_only"
  | "needs_human_review"
  | "gemini_reference"
  | "fallback_reference"
  | "gemini"
  | "local_fast_estimate"
  | "timeout_fallback";

/** Custo de mão de obra calculado segundo a regra CLYON */
export interface LaborCost {
  estimatedHours: number;   // nunca < 1
  peopleCount: 3;           // fixo
  hourlyRatePerPerson: 9;   // fixo — 9€/hora/pessoa
  laborCost: number;        // = estimatedHours × 3 × 9
}

/** Fonte de informação consultada na pesquisa externa */
export interface ExternalSource {
  title: string;
  url: string;
  snippet?: string;
}

/**
 * Estimativa de referência obtida por pesquisa externa (antiga, d59). Os valores «gemini» e
 * «gemini_reference» ficam por compatibilidade com os pedidos gravados (d228: o modelo é o Claude).
 * Apenas para uso interno no backoffice — nunca exposta ao cliente.
 */
export interface ExternalMarketEstimate {
  minWithoutVat: number | null;
  maxWithoutVat: number | null;
  suggestedWithoutVat: number | null;
  reasoning: string;
  sources: ExternalSource[];
  searchedAt: string;
  confidence: "high" | "medium" | "low";
}

export interface EstimateResult {
  status: EstimateStatus;
  estimatedPriceWithoutVat: number | null;
  vatAmount: number | null;
  estimatedPriceWithVat: number | null;
  /**
   * Taxa de agendamento da CLYON — FORA do preço do trabalho e SEM IVA.
   *
   * Não somar ao total com IVA nem aplicar-lhe 23%: o preço do trabalho é do
   * profissional e leva IVA; a taxa é da CLYON, é exacta ao cêntimo e paga-se
   * com a reserva. São duas contas diferentes, mostradas à parte de propósito.
   */
  schedulingFee?: number;
  schedulingFeeLabel?: string;
  /** Limite inferior do intervalo estimado (sem IVA) */
  estimateMinWithoutVat?: number | null;
  /** Limite superior do intervalo estimado (sem IVA) */
  estimateMaxWithoutVat?: number | null;
  difficultyLevel: DifficultyLevel;
  summary: string;
  assumptions: string[];
  missingFields: string[];
  customerMessage: string;
  internalNotes: string[];
  /** Equipa estimada (ex: "2 a 3 pessoas") */
  teamSize?: string | null;
  /** Horas estimadas em texto (ex: "1 a 2 horas") */
  estimatedHoursText?: string | null;
  /** Recomendação de acção para o admin */
  recommendation?: "pode_aprovar" | "pedir_fotos" | "pedir_info" | "visita_presencial" | null;
  /** Limite inferior do intervalo estimado (com IVA) */
  estimateMinWithVat?: number | null;
  /** Limite superior do intervalo estimado (com IVA) */
  estimateMaxWithVat?: number | null;
  /** Número de itens resolvido para o cálculo de mínimos */
  itemCount?: number | null;
  /** Indica se o pedido foi tratado como carga completa (≥ FULL_LOAD_ITEM_THRESHOLD) */
  isFullLoad?: boolean | null;
  /** Detalhes de mão de obra (sempre presente quando status = "estimated") */
  labor?: LaborCost;
  /**
   * Componente de deslocação considerada no cálculo (base CLYON → morada).
   * distanceCost é interno (regra CLYON: km × 2 €) e nunca é detalhado ao cliente.
   */
  travel?: {
    distanceKm: number | null;
    durationText?: string | null;
    distanceCost?: number | null;
    /** Origem do valor: "google" (Routes API), "manual" (admin) ou "estimate" (Haversine) */
    source?: "google" | "manual" | "estimate" | null;
  };
  /** Fonte da análise — preçário CLYON tem sempre prioridade */
  analysisSource?: AnalysisSource;
  /** Confiança geral da análise */
  confidence?: "high" | "medium" | "low";
  /**
   * Valor recomendado s/IVA — mais favorável à empresa do que o mínimo absoluto.
   * Aplicado a cargas completas para garantir margens estratégicas por zona e
   * distância. Nunca inferior ao mínimo absoluto (applyZoneMinimum).
   * Se igual ao estimatedPriceWithoutVat, o preço já estava acima do recomendado.
   */
  recommendedPriceWithoutVat?: number | null;
  /** recommendedPriceWithoutVat × 1.23 */
  recommendedPriceWithVat?: number | null;
  /**
   * Referência de mercado obtida por pesquisa externa.
   * APENAS para uso interno (assistente/admin). Nunca mostrar ao cliente.
   */
  externalMarketEstimate?: ExternalMarketEstimate;
  _pricingSnapshot?: Record<string, unknown>;
  /** Briefing estruturado para o assistente — gerado pelo motor IA (nunca exposto ao cliente) */
  assistantBriefing?: AssistantBriefing | null;
}

/** Briefing estruturado para o assistente CLYON — gerado pelo motor IA */
export interface AssistantBriefing {
  /** Contagem de itens por tipo (ex: { "sofá": 2, "armário": 1 }) */
  itemSummary: Record<string, number>;
  /** Condições de acesso observadas (andar, elevador, corredor, etc.) */
  accessConditions: string[];
  /** Riscos identificados (peso, desmontagem, espaço, etc.) */
  risks: string[];
  /** Tempo estimado mínimo em horas */
  estimatedHoursMin: number;
  /** Tempo estimado máximo em horas */
  estimatedHoursMax: number;
  /** Nível de confiança na estimativa */
  confidenceLevel: "high" | "medium" | "low";
  /** Notas sobre o preço (o que pode alterar o valor) */
  pricingNotes: string[];
}

export type ChatMessageRole = "assistant" | "user";

export interface ChatMessage {
  id: string;
  role: ChatMessageRole;
  content: string;
  timestamp: Date;
  quickReplies?: string[];
  showContactForm?: boolean;
  showAddressField?: boolean;
  showUpload?: boolean;
  files?: UploadedFile[];
}

export type ChatStep =
  | "service_type"
  | "description"
  | "files"
  | "city"
  | "address"
  | "floor"
  | "elevator"
  | "parking"
  | "dismantling"
  | "heavy_items"
  | "urgency"
  | "receiver"
  | "complete";
