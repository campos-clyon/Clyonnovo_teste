import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PASSAGEM_VALE_S,
  PRAZO_DA_PASSAGEM_S,
  TITULO_DA_PASSAGEM_SEM_RESPOSTA,
  avisosDasPassagensSemResposta,
} from "./avisos-a-equipa";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const AGORA = new Date("2026-12-03T12:00:00Z");
const ha = (min: number) => new Date(AGORA.getTime() - min * 60_000);

describe("d197-F2.2 — a passagem à equipa com prazo de 30 min", () => {
  it("o prazo é 30 min e a janela acaba nas 16 h", () => {
    expect(PRAZO_DA_PASSAGEM_S).toBe(1800);
    expect(PASSAGEM_VALE_S).toBe(16 * 3600);
  });

  it("avisa só as passagens entre 30 min e 16 h, uma vez por passagem", () => {
    const a = avisosDasPassagensSemResposta(
      [
        { telefone: "+351 210 000 001", pedidoId: 41, motivo: "Pediu para falar com uma pessoa", desde: ha(31) },
        { telefone: "+351 210 000 002", pedidoId: null, motivo: null, desde: ha(10) },
        { telefone: "+351 210 000 003", pedidoId: 7, motivo: "x", desde: ha(17 * 60) },
      ],
      AGORA,
    );
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ tipo: "passagem_sem_resposta", pedidoId: 41, titulo: TITULO_DA_PASSAGEM_SEM_RESPOSTA, url: "/admin?section=whatsapp" });
    expect(a[0].corpo).toContain("Pedido #41");
    // A mesma passagem, mais tarde, dá a mesma chave (não avisa duas vezes).
    const b = avisosDasPassagensSemResposta([{ telefone: "+351 210 000 001", pedidoId: 41, motivo: "y", desde: ha(31) }], new Date(AGORA.getTime() + 20 * 60_000));
    expect(b[0].chave).toBe(a[0].chave);
  });

  it("a base lê as passagens da Vitória sem resposta, entre 30 min e 16 h; o aviso entra na corrida da equipa", () => {
    const base = ler("./avisos-a-equipa-na-base.ts");
    expect(base).toMatch(/lerPassagensSemResposta: async/);
    expect(base).toMatch(/quem = 'vitoria' AND respostaEm IS NULL/);
    expect(base).toMatch(/INTERVAL 30 MINUTE/);
    const avisos = ler("./avisos-a-equipa.ts");
    expect(avisos).toMatch(/deps\s*\.lerPassagensSemResposta\(\)/);
  });
});
