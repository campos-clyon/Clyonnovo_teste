/**
 * O MODELO DA IA — um só caminho para o Claude, num só sítio. d228, 05-12-2026.
 *
 * «Tira a API do Gemini e usa somente o Sonnet… pode usar o Sonnet para as
 * fotos em vez do Gemini.» — o dono, 05-12-2026.
 *
 * Até aqui cada leitura (a compreensão do WhatsApp, as fotografias, o
 * tradutor, a leitura das conversas, a descrição dos pedidos, o leitor da
 * app, o resumo da agenda e a análise do simulador) falava com o Gemini pela
 * sua própria canalização. Passam todas por aqui, para o Claude Sonnet 5.5,
 * com a mesma chave (`ANTHROPIC_API_KEY`), o mesmo modelo e a mesma recolha
 * do servidor da Vitória agente (`vitoria-agente/custo.ts`).
 *
 * O que fica igual em todas:
 *  - NUNCA FALHA CALADO: devolve o texto, ou atira uma `FalhaDaIa` com o
 *    motivo em português — e quem chama segue pelas regras, como antes, e
 *    escreve o motivo no termómetro do painel («A IA está a falhar»);
 *  - o prazo é de quem chama («demorou mais de N s», a frase de sempre);
 *  - um 429 (limite de pedidos), um 529 (sobrecarga) ou um 5xx têm UMA nova
 *    tentativa, se ainda houver tempo;
 *  - a conta sem créditos diz-se com todas as letras (não é uma avaria do
 *    código: é carregar a conta da Anthropic);
 *  - cada chamada fica no registo da Vitória (`vitoriaAccoes`, ferramenta
 *    «ia-<uso>»), com os tokens e o custo — fora do tecto do agente, que só
 *    conta as chamadas dele (`ferramenta = 'chamada'`).
 *
 * O ÁUDIO NÃO PASSA POR AQUI: o Claude não transcreve áudio, e o áudio fica
 * no Gemini até o dono decidir (`whatsapp-audio.ts`).
 */

import Anthropic from "@anthropic-ai/sdk";
import {
  BETA_DA_RECOLHA,
  custoDoModeloEmUsd,
  MODELO_DA_VITORIA_AGENTE,
  USO_VAZIO,
  usoDe,
  type UsoSomado,
} from "./vitoria-agente/custo";

/** O modelo de todas as leituras: o mesmo da Vitória agente. */
export const MODELO_DA_IA = MODELO_DA_VITORIA_AGENTE;

/** Os usos — o nome que fica no registo (`ia-<uso>`). */
export type UsoDoModelo =
  | "compreensao"
  | "imagem"
  | "tradutor"
  | "leitura"
  | "descricao"
  | "leitor"
  | "agenda"
  | "simulador"
  | "teste";

/** Uma parte do que se mostra ao modelo: texto, uma imagem em base64, ou o endereço de uma imagem. */
export type ParteDaPergunta = string | { imagem: string; mime?: string | null } | { url: string };

/** A parte do SDK que se usa — nos testes, um cliente fingido (nunca se chama a API num teste). */
export type ClienteDaIa = {
  beta: {
    messages: {
      create: (
        p: Anthropic.Beta.MessageCreateParamsNonStreaming,
        o?: { signal?: AbortSignal; maxRetries?: number; timeout?: number },
      ) => Promise<Anthropic.Beta.BetaMessage>;
    };
  };
};

export type TipoDaFalha =
  | "sem-chave"
  | "creditos"
  | "chave"
  | "limite"
  | "sobrecarga"
  | "servidor"
  | "tempo"
  | "ligacao"
  | "recusou"
  | "cortada"
  | "pedido"
  | "outro";

/** A falha, com o tipo (para quem decide se tenta outra vez) e o motivo em português (para o painel). */
export class FalhaDaIa extends Error {
  readonly tipo: TipoDaFalha;
  constructor(tipo: TipoDaFalha, motivo: string) {
    super(motivo);
    this.name = "FalhaDaIa";
    this.tipo = tipo;
  }
}

/** O que voltou de uma pergunta. */
export type RespostaDaIa = {
  texto: string;
  modelo: string;
  uso: UsoSomado;
  custoUsd: number;
  ms: number;
  stopReason: string | null;
};

/** O registo de uma chamada. Nunca deve lançar. */
export type LinhaDoRegistoDaIa = {
  uso: UsoDoModelo;
  modelo: string;
  tokens: UsoSomado;
  custoUsd: number;
  erro: string | null;
  ms: number;
};

/* ── As portas (os testes trocam-nas) ─────────────────────────────────────── */

let clienteDeTeste: ClienteDaIa | null = null;
let registarDeTeste: ((l: LinhaDoRegistoDaIa) => Promise<void>) | null = null;

/**
 * SÓ PARA OS TESTES: um cliente fingido e um registo que não vai à base.
 * `null` repõe o de verdade.
 */
export function usarNosTestes(portas: { cliente?: ClienteDaIa | null; registar?: ((l: LinhaDoRegistoDaIa) => Promise<void>) | null } | null): void {
  clienteDeTeste = portas?.cliente ?? null;
  registarDeTeste = portas?.registar ?? null;
}

/** A chave do ambiente. */
export function chaveDaIa(env: Record<string, string | undefined> = process.env): string | null {
  const k = String(env.ANTHROPIC_API_KEY ?? "").trim();
  return k.length > 0 ? k : null;
}

/** Há com quem falar? Sem chave nem se tenta — e quem chama fica com as regras. */
export function iaDisponivel(): boolean {
  return clienteDeTeste != null || chaveDaIa() != null;
}

let clienteGuardado: { chave: string; cliente: ClienteDaIa } | null = null;

/** O cliente de verdade (um por chave, para reaproveitar as ligações), ou null sem chave. */
function cliente(): ClienteDaIa | null {
  if (clienteDeTeste) return clienteDeTeste;
  const chave = chaveDaIa();
  if (!chave) return null;
  if (clienteGuardado?.chave !== chave) {
    // As novas tentativas são feitas aqui (com o prazo de quem chama), não pelo SDK.
    clienteGuardado = { chave, cliente: new Anthropic({ apiKey: chave, maxRetries: 0 }) as unknown as ClienteDaIa };
  }
  return clienteGuardado.cliente;
}

/* ── As falhas em palavras ────────────────────────────────────────────────── */

/** O estado HTTP de um erro do SDK (ou de um fingido nos testes). */
function estadoDe(e: unknown): number | null {
  const s = (e as { status?: unknown } | null)?.status;
  return typeof s === "number" ? s : null;
}

/** Os créditos da conta acabaram? (A Anthropic responde 400 «credit balance is too low».) */
export function eFaltaDeCreditos(mensagem: string, estado: number | null = null): boolean {
  return estado === 402 || /credit balance|cr[eé]ditos?|billing|plans?\s*&\s*billing|purchase credits/i.test(mensagem);
}

/** Um erro qualquer, na nossa língua. Puro. */
export function falhaDe(e: unknown): FalhaDaIa {
  if (e instanceof FalhaDaIa) return e;
  const estado = estadoDe(e);
  const msg = e instanceof Error ? e.message : String(e);
  const curta = msg.replace(/\s+/g, " ").slice(0, 220);
  if (eFaltaDeCreditos(msg, estado)) {
    return new FalhaDaIa(
      "creditos",
      "A conta da Anthropic está sem créditos — é preciso carregá-la (console.anthropic.com › Billing). Até lá, as regras.",
    );
  }
  if (estado === 401) return new FalhaDaIa("chave", "A chave da Anthropic não é válida (ANTHROPIC_API_KEY na Vercel).");
  if (estado === 403) return new FalhaDaIa("chave", `A chave da Anthropic não tem acesso a este modelo: ${curta}`);
  if (estado === 429) return new FalhaDaIa("limite", "A Anthropic pediu para esperar (429, limite de pedidos), e a nova tentativa também falhou.");
  if (estado === 529 || /overloaded/i.test(msg)) {
    return new FalhaDaIa("sobrecarga", "A Anthropic está sobrecarregada (529), e a nova tentativa também falhou.");
  }
  if (estado != null && estado >= 500) return new FalhaDaIa("servidor", `A Anthropic falhou do lado dela (${estado}): ${curta}`);
  if (estado === 400 || estado === 413 || estado === 422) return new FalhaDaIa("pedido", `A Anthropic recusou o pedido (${estado}): ${curta}`);
  if (e instanceof Anthropic.APIConnectionError || /fetch failed|ECONNRESET|ETIMEDOUT|socket|network/i.test(msg)) {
    return new FalhaDaIa("ligacao", `Sem ligação à Anthropic: ${curta}`);
  }
  return new FalhaDaIa("outro", curta || "erro desconhecido");
}

/** Vale a pena tentar outra vez já (o limite, a sobrecarga, o servidor)? */
function valeANovaTentativa(e: unknown): boolean {
  const estado = estadoDe(e);
  if (estado == null) return false;
  if (eFaltaDeCreditos(e instanceof Error ? e.message : String(e), estado)) return false;
  return estado === 429 || estado === 529 || estado >= 500;
}

/** Quanto esperar antes da nova tentativa: o que a Anthropic pediu, com tecto. */
function esperaAntesDaNova(e: unknown, tectoMs: number): number {
  const h = (e as { headers?: { get?: (k: string) => string | null } } | null)?.headers;
  const pedido = Number(h?.get?.("retry-after"));
  const ms = Number.isFinite(pedido) && pedido > 0 ? pedido * 1000 : 800;
  return Math.max(0, Math.min(ms, tectoMs, 2500));
}

/* ── A pergunta ───────────────────────────────────────────────────────────── */

/** Os formatos de imagem que o Claude lê. */
const MIMES_DE_IMAGEM = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

/** O tipo de uma imagem como o Claude o quer: um dos quatro, e JPEG na dúvida (como antes). Puro. */
export function mimeParaOClaude(mime: string | null | undefined): "image/jpeg" | "image/png" | "image/gif" | "image/webp" {
  const base = String(mime ?? "").split(";")[0].trim().toLowerCase();
  const normal = base === "image/jpg" ? "image/jpeg" : base;
  return (MIMES_DE_IMAGEM.has(normal) ? normal : "image/jpeg") as "image/jpeg";
}

/** Uma imagem acima disto (em bytes) não se manda: a API recusa o pedido inteiro. */
export const BYTES_POR_IMAGEM = 5 * 1024 * 1024;

/** Os bytes de um base64 (sem o descodificar). Puro. */
export function bytesDoBase64(b64: string): number {
  const limpo = b64.replace(/\s+/g, "");
  const pad = limpo.endsWith("==") ? 2 : limpo.endsWith("=") ? 1 : 0;
  return Math.floor((limpo.length * 3) / 4) - pad;
}

/** As partes no formato da API. Puro. */
export function blocosDaPergunta(partes: readonly ParteDaPergunta[]): Anthropic.Beta.BetaContentBlockParam[] {
  const blocos: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const p of partes) {
    if (typeof p === "string") {
      if (p.trim()) blocos.push({ type: "text", text: p });
    } else if ("url" in p) {
      blocos.push({ type: "image", source: { type: "url", url: p.url } });
    } else {
      const data = p.imagem.replace(/^data:[^;]+;base64,/, "").replace(/\s+/g, "");
      if (!data || bytesDoBase64(data) > BYTES_POR_IMAGEM) continue;
      blocos.push({ type: "image", source: { type: "base64", media_type: mimeParaOClaude(p.mime), data } });
    }
  }
  return blocos;
}

/**
 * O ESQUEMA COMO O CLAUDE O QUER — todos os objectos com
 * `additionalProperties: false` (obrigatório nos structured outputs). Puro.
 */
export function esquemaEstrito(esquema: unknown): Record<string, unknown> {
  const passar = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(passar);
    if (!v || typeof v !== "object") return v;
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) o[k] = passar(x);
    if (o.type === "object" && o.additionalProperties === undefined) o.additionalProperties = false;
    return o;
  };
  return passar(esquema) as Record<string, unknown>;
}

export type PerguntaAoModelo = {
  uso: UsoDoModelo;
  /** As instruções (o aviso ao modelo). */
  sistema: string;
  /** Guardar as instruções na cache de prompt — só quando são fixas e longas (senão paga-se a escrita sem a leitura). */
  guardarInstrucoes?: boolean;
  partes: readonly ParteDaPergunta[] | string;
  /** O prazo total, em segundos (a nova tentativa cabe lá dentro). */
  segundos: number;
  /** O formato da resposta (structured outputs). Sem ele, texto livre. */
  esquema?: unknown;
  maxTokens?: number;
  esforco?: "low" | "medium" | "high";
};

/** O texto das respostas (sem o pensamento). Puro. */
function textoDe(m: Anthropic.Beta.BetaMessage): string {
  return m.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

/** Grava a chamada no registo da Vitória. Nunca lança. */
async function registar(l: LinhaDoRegistoDaIa): Promise<void> {
  try {
    if (registarDeTeste) return await registarDeTeste(l);
    const { registarAccao } = await import("./vitoria-agente/na-base");
    await registarAccao({
      ferramenta: `ia-${l.uso}`,
      modelo: l.modelo,
      uso: l.tokens,
      custoUsd: l.custoUsd,
      erro: l.erro,
      resultado: { ms: l.ms },
      ensaio: false,
    });
  } catch {
    /* um registo avariado não pode calar a leitura */
  }
}

/**
 * UMA PERGUNTA AO CLAUDE. Devolve o texto, ou atira uma `FalhaDaIa` com o
 * motivo (nunca devolve vazio em silêncio: uma resposta vazia é uma falha).
 */
export async function perguntarAoModelo(p: PerguntaAoModelo): Promise<RespostaDaIa> {
  const c = cliente();
  if (!c) throw new FalhaDaIa("sem-chave", "Falta a ANTHROPIC_API_KEY neste ambiente.");
  const partes = typeof p.partes === "string" ? [p.partes] : p.partes;
  const conteudo = blocosDaPergunta(partes);
  if (conteudo.length === 0) throw new FalhaDaIa("pedido", "Não havia nada para mostrar ao modelo.");

  const params: Anthropic.Beta.MessageCreateParamsNonStreaming = {
    model: MODELO_DA_IA,
    max_tokens: p.maxTokens ?? 4000,
    betas: [BETA_DA_RECOLHA],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: {
      effort: p.esforco ?? "low",
      ...(p.esquema ? { format: { type: "json_schema" as const, schema: esquemaEstrito(p.esquema) } } : {}),
    },
    system: [
      p.guardarInstrucoes
        ? { type: "text", text: p.sistema, cache_control: { type: "ephemeral" } }
        : { type: "text", text: p.sistema },
    ],
    messages: [{ role: "user", content: conteudo }],
  };

  const comecou = Date.now();
  const prazoMs = Math.max(1000, p.segundos * 1000);
  const restam = () => prazoMs - (Date.now() - comecou);
  let tokens = USO_VAZIO;
  let modelo = MODELO_DA_IA;

  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const controlo = new AbortController();
    let relogio: ReturnType<typeof setTimeout> | undefined;
    try {
      const resposta = await Promise.race([
        c.beta.messages.create(params, { signal: controlo.signal, maxRetries: 0, timeout: Math.max(1000, restam()) }),
        new Promise<never>((_, rejeitar) => {
          relogio = setTimeout(() => {
            controlo.abort();
            rejeitar(new FalhaDaIa("tempo", `demorou mais de ${Math.round(prazoMs / 1000)} s`));
          }, Math.max(0, restam()));
        }),
      ]).finally(() => clearTimeout(relogio));

      tokens = usoDe(resposta.usage);
      modelo = resposta.model ?? MODELO_DA_IA;
      const custoUsd = custoDoModeloEmUsd(modelo, tokens);
      const ms = Date.now() - comecou;
      const texto = textoDe(resposta);
      let erro: FalhaDaIa | null = null;
      if (resposta.stop_reason === "refusal") erro = new FalhaDaIa("recusou", "O modelo recusou responder (e a recolha do servidor também).");
      else if (resposta.stop_reason === "max_tokens") erro = new FalhaDaIa("cortada", "A resposta do modelo ficou cortada (max_tokens).");
      else if (!texto) erro = new FalhaDaIa("outro", `${modelo} devolveu uma resposta vazia.`);
      await registar({ uso: p.uso, modelo, tokens, custoUsd, erro: erro?.message ?? null, ms });
      if (erro) throw erro;
      return { texto, modelo, uso: tokens, custoUsd, ms, stopReason: resposta.stop_reason ?? null };
    } catch (e) {
      if (e instanceof FalhaDaIa) {
        if (e.tipo === "tempo") await registar({ uso: p.uso, modelo, tokens: USO_VAZIO, custoUsd: 0, erro: e.message, ms: Date.now() - comecou });
        throw e;
      }
      const sobra = restam();
      if (tentativa === 0 && valeANovaTentativa(e) && sobra > 3000) {
        await new Promise((r) => setTimeout(r, esperaAntesDaNova(e, sobra - 2500)));
        continue;
      }
      const falha = falhaDe(e);
      const mensagem =
        tentativa === 0 && (falha.tipo === "limite" || falha.tipo === "sobrecarga")
          ? falha.message.replace(", e a nova tentativa também falhou.", " — sem tempo para nova tentativa.")
          : falha.message;
      const final = new FalhaDaIa(falha.tipo, mensagem);
      await registar({ uso: p.uso, modelo, tokens: USO_VAZIO, custoUsd: 0, erro: final.message, ms: Date.now() - comecou });
      throw final;
    }
  }
  /* inalcançável: a segunda volta devolve ou atira */
  throw new FalhaDaIa("outro", "a leitura falhou sem motivo registado");
}

/** O primeiro objecto JSON de um texto (com ou sem blocos de código à volta). Puro; null se não houver. */
export function jsonDoTexto(texto: string): unknown {
  let t = texto.trim();
  if (t.startsWith("```")) t = t.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(t);
  } catch {
    const i = t.indexOf("{");
    const j = t.lastIndexOf("}");
    if (i < 0 || j <= i) return null;
    try {
      return JSON.parse(t.slice(i, j + 1));
    } catch {
      return null;
    }
  }
}

/** Uma pergunta com resposta em JSON (com o esquema, se houver). Devolve o objecto lido e a resposta crua. */
export async function perguntarJsonAoModelo(p: PerguntaAoModelo): Promise<{ json: unknown; resposta: RespostaDaIa }> {
  const resposta = await perguntarAoModelo(p);
  return { json: jsonDoTexto(resposta.texto), resposta };
}
