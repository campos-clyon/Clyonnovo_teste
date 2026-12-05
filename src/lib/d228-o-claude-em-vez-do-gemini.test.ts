import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  esquemaEstrito,
  falhaDe,
  FalhaDaIa,
  MODELO_DA_IA,
  perguntarJsonAoModelo,
  usarNosTestes,
  type ClienteDaIa,
  type LinhaDoRegistoDaIa,
} from "./modelo-da-ia";
import { compreender, ESQUEMA_DA_COMPREENSAO } from "./whatsapp-compreensao";
import { verAImagem } from "./whatsapp-imagem";
import { esquecerTraducoes, traduzirSemLinguaErrada } from "./traduzir-para-o-cliente";
import { ESQUEMA_DO_ORCAMENTO, resumoDosItens } from "./prompt-do-orcamento";

/**
 * O CLAUDE EM VEZ DO GEMINI — d228, 05-12-2026.
 *
 * «Tira a API do Gemini e usa somente o Sonnet… pode usar o Sonnet para as
 * fotos em vez do Gemini.» — o dono. Tudo com um cliente da Anthropic
 * FINGIDO: nunca se chama a API num teste.
 *
 * relógio: datas explícitas — a compreensão recebe o dia (05-12-2026) por
 * parâmetro; a chamada sem data sai antes do modelo (sem chave).
 */

const anotadas: Array<{ uso: string; motivo: string | null }> = [];
vi.mock("./saude-da-ia-na-base", () => ({
  anotarSaudeDaIa: async (uso: string, motivo: string | null) => {
    anotadas.push({ uso, motivo });
  },
  anotarRespostaTravada: async () => {},
  falhasDaIa: async () => [],
}));
vi.mock("@/lib/db", () => ({
  anotarSaudeDaCompreensao: async () => {},
}));

type Params = Parameters<ClienteDaIa["beta"]["messages"]["create"]>[0];
const pedidos: Params[] = [];
const registadas: LinhaDoRegistoDaIa[] = [];
/** O que cada chamada devolve, pela ordem (o que sobra repete a última). */
let guiao: Array<{ texto?: string; erro?: Error; stop?: string }> = [];

const mensagem = (texto: string, stop = "end_turn") =>
  ({
    id: "msg_teste",
    type: "message",
    role: "assistant",
    model: MODELO_DA_IA,
    content: [{ type: "text", text: texto }],
    stop_reason: stop,
    usage: { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  }) as never;

const erroComEstado = (status: number, msg: string) => Object.assign(new Error(msg), { status });

beforeEach(() => {
  pedidos.length = 0;
  registadas.length = 0;
  anotadas.length = 0;
  guiao = [];
  esquecerTraducoes();
  usarNosTestes({
    cliente: {
      beta: {
        messages: {
          create: async (p) => {
            pedidos.push(p);
            const r = guiao[Math.min(pedidos.length - 1, guiao.length - 1)] ?? { erro: new Error("sem guião") };
            if (r.erro) throw r.erro;
            return mensagem(r.texto ?? "", r.stop);
          },
        },
      },
    },
    registar: async (l) => {
      registadas.push(l);
    },
  });
});

afterEach(() => usarNosTestes(null));

describe("as fotografias vão ao Sonnet, com visão", () => {
  it("a fotografia do WhatsApp vai em base64 e volta a frase de sempre", async () => {
    guiao = [{ texto: "Na imagem, cerca de 30 sacos de entulho numa sala." }];
    const visto = await verAImagem("aGVsbG8=", "image/jpeg; charset=binary");
    expect(visto).toBe("cerca de 30 sacos de entulho numa sala");
    const p = pedidos[0];
    expect(p.model).toBe("claude-sonnet-5-5");
    const blocos = (p.messages[0].content as Array<{ type: string; source?: { type: string; media_type: string; data: string } }>);
    expect(blocos[0]).toMatchObject({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: "aGVsbG8=" } });
    expect(registadas[0]).toMatchObject({ uso: "imagem", modelo: MODELO_DA_IA, erro: null });
    expect(registadas[0].custoUsd).toBeGreaterThan(0);
    expect(anotadas.at(-1)).toEqual({ uso: "imagem", motivo: null });
  });

  it("foto → JSON: o esquema vai como structured output, estrito, e o JSON volta lido", async () => {
    guiao = [{ texto: '{"sugestoes":[{"campo":"quantidade","valor":"3","confianca":0.9,"porque":"três sacos","origem":"foto"}],"nasFotografias":"três sacos"}' }];
    const esquema = {
      type: "object",
      properties: {
        sugestoes: { type: "array", items: { type: "object", properties: { campo: { type: "string" } }, required: ["campo"] } },
        nasFotografias: { type: "string" },
      },
      required: ["sugestoes", "nasFotografias"],
    };
    const { json } = await perguntarJsonAoModelo({
      uso: "leitor",
      sistema: "lê",
      partes: [{ imagem: "aGVsbG8=", mime: "image/heic" }, "o pedido"],
      segundos: 5,
      esquema,
    });
    expect((json as { nasFotografias: string }).nasFotografias).toBe("três sacos");
    const formato = pedidos[0].output_config?.format as { type: string; schema: Record<string, unknown> };
    expect(formato.type).toBe("json_schema");
    expect(formato.schema.additionalProperties).toBe(false);
    const item = ((formato.schema.properties as Record<string, { items: Record<string, unknown> }>).sugestoes).items;
    expect(item.additionalProperties).toBe(false);
    // Um tipo que o Claude não lê vai como JPEG (como antes); o texto vem depois da imagem.
    const blocos = pedidos[0].messages[0].content as Array<{ type: string; source?: { media_type: string } }>;
    expect(blocos.map((b) => b.type)).toEqual(["image", "text"]);
    expect(blocos[0].source?.media_type).toBe("image/jpeg");
  });

  it("o esquema do orçamento do simulador é estrito, e o resumo dos itens volta ao formato de sempre", () => {
    const e = esquemaEstrito(ESQUEMA_DO_ORCAMENTO);
    expect(e.additionalProperties).toBe(false);
    const briefing = (e.properties as Record<string, Record<string, unknown>>).assistantBriefing;
    expect(briefing.additionalProperties).toBe(false);
    expect(resumoDosItens([{ item: "sofá", quantidade: 2 }, { item: "sofá", quantidade: 1 }, { item: "armário", quantidade: 1 }])).toEqual({
      sofá: 3,
      armário: 1,
    });
    expect(resumoDosItens({ cama: 1 })).toEqual({ cama: 1 });
  });
});

describe("a compreensão de uma mensagem vai ao Sonnet", () => {
  it("lê os campos pelo esquema, e não chama a API sem chave", async () => {
    guiao = [{ texto: '{"intencao":"informar","campos":{"nome":"Ana","descricao":"um sofá","andar":"2º"},"resposta":""}' }];
    const lido = await compreender("Bom dia, sou a Ana e tenho um sofá para levar no 2º andar", {}, new Date("2026-12-05T10:00:00Z"), "O que precisa de levar?");
    expect(lido).toEqual({ intencao: "informar", campos: { nome: "Ana", descricao: "um sofá", andar: "2º" } });
    const p = pedidos[0];
    expect(p.model).toBe("claude-sonnet-5-5");
    expect(p.output_config?.effort).toBe("low");
    const formato = p.output_config?.format as { schema: Record<string, unknown> };
    expect(formato.schema).toEqual(esquemaEstrito(ESQUEMA_DA_COMPREENSAO));
    expect(registadas[0].uso).toBe("compreensao");

    usarNosTestes(null);
    const antes = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      expect(await compreender("olá", {})).toBeNull();
    } finally {
      if (antes !== undefined) process.env.ANTHROPIC_API_KEY = antes;
    }
  });
});

describe("a tradução vai ao Sonnet", () => {
  it("traduz, e guarda a tradução para a mesma frase não pagar duas vezes", async () => {
    guiao = [{ texto: "What floor is it on?" }];
    expect(await traduzirSemLinguaErrada("Em que andar é?", "en")).toBe("What floor is it on?");
    expect(await traduzirSemLinguaErrada("Em que andar é?", "en")).toBe("What floor is it on?");
    expect(pedidos).toHaveLength(1);
    expect(registadas[0].uso).toBe("tradutor");
    expect(anotadas.at(-1)).toEqual({ uso: "tradutor", motivo: null });
  });

  it("sem créditos, não sai em português: diz porquê no termómetro (e não insiste)", async () => {
    guiao = [{ erro: erroComEstado(400, "Your credit balance is too low to access the Anthropic API.") }];
    const saiu = await traduzirSemLinguaErrada("Uma frase que não tem tradução fixa nenhuma, de certeza.", "en");
    expect(saiu).toBeNull();
    expect(pedidos).toHaveLength(1);
    expect(anotadas.at(-1)?.motivo).toMatch(/sem créditos/);
    expect(anotadas.at(-1)?.motivo).toMatch(/console\.anthropic\.com/);
  });
});

describe("as falhas da Anthropic dizem-se, e o 429 e o 529 têm nova tentativa", () => {
  it("um 429 e depois a resposta: tenta outra vez e responde", async () => {
    guiao = [{ erro: erroComEstado(429, "rate_limit_error") }, { texto: '{"ok":true}' }];
    const { json } = await perguntarJsonAoModelo({ uso: "teste", sistema: "s", partes: "t", segundos: 10 });
    expect(json).toEqual({ ok: true });
    expect(pedidos).toHaveLength(2);
  });

  it("dois 529 seguidos: falha com o motivo da sobrecarga", async () => {
    guiao = [{ erro: erroComEstado(529, "overloaded_error") }];
    await expect(perguntarJsonAoModelo({ uso: "teste", sistema: "s", partes: "t", segundos: 10 })).rejects.toMatchObject({
      tipo: "sobrecarga",
      message: expect.stringMatching(/529/),
    });
    expect(pedidos).toHaveLength(2);
    expect(registadas.at(-1)?.erro).toMatch(/sobrecarregada/);
  });

  it("os motivos em palavras", () => {
    expect(falhaDe(erroComEstado(401, "invalid x-api-key")).tipo).toBe("chave");
    expect(falhaDe(erroComEstado(400, "Your credit balance is too low")).tipo).toBe("creditos");
    expect(falhaDe(erroComEstado(500, "boom")).tipo).toBe("servidor");
    expect(falhaDe(new Error("fetch failed")).tipo).toBe("ligacao");
    expect(falhaDe(new FalhaDaIa("tempo", "demorou mais de 5 s")).message).toBe("demorou mais de 5 s");
  });

  it("uma resposta recusada ou vazia é uma falha, nunca um silêncio", async () => {
    guiao = [{ texto: "", stop: "refusal" }];
    await expect(perguntarJsonAoModelo({ uso: "teste", sistema: "s", partes: "t", segundos: 5 })).rejects.toMatchObject({ tipo: "recusou" });
    guiao = [{ texto: "" }];
    pedidos.length = 0;
    await expect(perguntarJsonAoModelo({ uso: "teste", sistema: "s", partes: "t", segundos: 5 })).rejects.toBeInstanceOf(FalhaDaIa);
  });
});

describe("o Gemini só fica no áudio", () => {
  const ficheiros = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? ficheiros(p) : /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });

  it("o @google/generative-ai só é importado pelo áudio", () => {
    const quem = ficheiros(join(process.cwd(), "src"))
      .filter((f) => /from\s+["']@google\/generative-ai["']|import\(\s*["']@google\/generative-ai["']/.test(readFileSync(f, "utf8")))
      .map((f) => f.replace(/\\/g, "/").replace(/^.*\/src\//, "src/"));
    expect(quem).toEqual(["src/lib/whatsapp-audio.ts"]);
  });

  it("a GEMINI_API_KEY só é lida pelo áudio", () => {
    const quem = ficheiros(join(process.cwd(), "src"))
      .filter((f) => /process\.env\.GEMINI_/.test(readFileSync(f, "utf8")))
      .map((f) => f.replace(/\\/g, "/").replace(/^.*\/src\//, "src/"));
    expect(quem).toEqual(["src/lib/whatsapp-audio.ts"]);
  });
});
