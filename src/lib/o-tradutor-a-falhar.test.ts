import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { esquecerTraducoes, traduzirParaOCliente, traduzirSemLinguaErrada } from "./traduzir-para-o-cliente";
import { MODELO_DA_IA } from "./modelo-da-ia";
import { iaFingida, type IaFingida } from "./ia-fingida-para-testes";
import "./whatsapp-compreensao";

/**
 * O TRADUTOR A FALHAR — 28-10-2026 (decisão d35); no Claude desde a d228.
 *
 * *«demorou mais de 8 s — saiu em português (en)»*, duas vezes, com um cliente
 * que tinha pedido «Do you speak English?». Agora: UMA nova tentativa quando
 * a Anthropic pede para esperar (429, 529) ou o servidor falha; as traduções
 * fixas; e, sem elas, nada sai na língua errada — a conversa passa à equipa
 * (ver `whatsapp-cloud.ts`).
 */

const anotadas: Array<{ uso: string; motivo: string | null }> = [];
vi.mock("./saude-da-ia-na-base", () => ({
  anotarSaudeDaIa: async (uso: string, motivo: string | null) => {
    anotadas.push({ uso, motivo });
  },
  falhasDaIa: async () => [],
}));

const COM_TEMPO = 30_000;

describe("o tradutor a falhar não deixa sair português a um estrangeiro", () => {
  let ia: IaFingida;
  beforeEach(() => {
    anotadas.length = 0;
    esquecerTraducoes();
    ia = iaFingida();
  });
  afterEach(() => ia.largar());

  it("a Anthropic sobrecarregada (529): UMA nova tentativa — e traduz", async () => {
    ia.repor([{ erro: "overloaded_error", estado: 529 }, { texto: "Yes, of course! And what floor is it on?" }]);
    const saiu = await traduzirSemLinguaErrada("Claro que sim! E em que andar é?", "en");
    expect(saiu).toBe("Yes, of course! And what floor is it on?");
    expect(ia.pedidos.map((p) => p.model)).toEqual([MODELO_DA_IA, MODELO_DA_IA]);
    expect(anotadas).toEqual([{ uso: "tradutor", motivo: null }]);
  }, COM_TEMPO);

  it("chave recusada (401): não se insiste", async () => {
    ia.repor([{ erro: "invalid x-api-key", estado: 401 }]);
    await traduzirSemLinguaErrada("Obrigada!", "en");
    expect(ia.chamadas()).toBe(1);
  }, COM_TEMPO);

  it("tudo falha e HÁ tradução fixa: sai a fixa, revista — e o painel conta a falha", async () => {
    ia.repor([{ erro: "internal error", estado: 500 }]);
    const saiu = await traduzirSemLinguaErrada("Claro que sim! E em que andar é?", "en");
    expect(saiu).toBe("Yes, of course! And what floor is it on?");
    // A primeira e a nova tentativa.
    expect(ia.chamadas()).toBe(2);
    const t = anotadas.filter((a) => a.uso === "tradutor");
    expect(t).toHaveLength(1);
    expect(t[0].motivo).toMatch(/saiu pela tradução fixa \(en\)/);
  }, COM_TEMPO);

  it("tudo falha e NÃO há tradução fixa: não sai nada (null) — e o painel di-lo", async () => {
    ia.repor([{ erro: "internal error", estado: 500 }]);
    const saiu = await traduzirSemLinguaErrada("O Joaquim propõe 120 € pela recolha, com a carrinha grande.", "en");
    expect(saiu).toBeNull();
    expect(anotadas.at(-1)?.motivo).toMatch(/sem tradução fixa: não saiu \(en\)/);
  }, COM_TEMPO);

  it("sem chave também: a fixa, ou nada", async () => {
    ia.largar();
    const antes = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      expect(await traduzirSemLinguaErrada("Para quando precisa?", "fr")).toBe("Pour quand en avez-vous besoin ?");
      expect(await traduzirSemLinguaErrada("Uma frase que ninguém traduziu.", "fr")).toBeNull();
      expect(anotadas.at(-1)?.motivo).toMatch(/sem ANTHROPIC_API_KEY/);
    } finally {
      if (antes !== undefined) process.env.ANTHROPIC_API_KEY = antes;
    }
  });

  it("à mão (o painel) e nos avisos, o pior caso continua a ser o português de quem escreveu", async () => {
    ia.repor([{ erro: "invalid x-api-key", estado: 401 }]);
    const escrita = "Bom dia, o Joaquim passa aí amanhã às 10h.";
    expect(await traduzirParaOCliente(escrita, "en")).toBe(escrita);
  }, COM_TEMPO);

  it("em português não se chama ninguém", async () => {
    expect(await traduzirSemLinguaErrada("Olá", "pt")).toBe("Olá");
    expect(await traduzirSemLinguaErrada("Olá", null)).toBe("Olá");
    expect(ia.chamadas()).toBe(0);
  });
});
