import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { decidirAvisoDaPonte, ponteEmAvaria, dentroDaJanelaDaPonte } from "./rotinas";

/**
 * d33 (01-12-2026): a ponte do WhatsApp calada — régua pura, selo e email
 * ao dono uma vez por avaria. Nenhuma mensagem real sai: o envio é simulado.
 */

// Dezembro: Lisboa = UTC.
const as = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 1, h, m));
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("a régua da ponte", () => {
  it("a janela é das 8h (inclusive) às 23h (exclusive) de Lisboa", () => {
    expect(dentroDaJanelaDaPonte(as(7, 59))).toBe(false);
    expect(dentroDaJanelaDaPonte(as(8, 0))).toBe(true);
    expect(dentroDaJanelaDaPonte(as(22, 59))).toBe(true);
    expect(dentroDaJanelaDaPonte(as(23, 0))).toBe(false);
  });
  it("usa a hora de Lisboa, não a UTC, no verão", () => {
    // 22h30 UTC em Julho = 23h30 de Lisboa: fora.
    expect(dentroDaJanelaDaPonte(new Date(Date.UTC(2026, 6, 1, 22, 30)))).toBe(false);
    expect(dentroDaJanelaDaPonte(new Date(Date.UTC(2026, 6, 1, 7, 30)))).toBe(true);
  });
  it("só é avaria com mais de 5 min", () => {
    expect(ponteEmAvaria(300, as(12))).toBe(false);
    expect(ponteEmAvaria(301, as(12))).toBe(true);
    expect(ponteEmAvaria(null, as(12))).toBe(false);
  });
  it("fora da janela não é avaria nem manda email", () => {
    expect(ponteEmAvaria(9999, as(3))).toBe(false);
    expect(decidirAvisoDaPonte({ haSegundos: 9999, agora: as(3), jaAvisada: false })).toBe("nada");
  });
  it("manda uma vez por avaria", () => {
    expect(decidirAvisoDaPonte({ haSegundos: 400, agora: as(12), jaAvisada: false })).toBe("enviar");
    expect(decidirAvisoDaPonte({ haSegundos: 4000, agora: as(13), jaAvisada: true })).toBe("nada");
  });
  it("re-arma quando a ponte volta, e só então", () => {
    expect(decidirAvisoDaPonte({ haSegundos: 3, agora: as(12), jaAvisada: true })).toBe("rearmar");
    expect(decidirAvisoDaPonte({ haSegundos: 150, agora: as(12), jaAvisada: true })).toBe("nada");
    expect(decidirAvisoDaPonte({ haSegundos: 3, agora: as(12), jaAvisada: false })).toBe("nada");
    // re-armada, a avaria seguinte volta a mandar
    expect(decidirAvisoDaPonte({ haSegundos: 700, agora: as(15), jaAvisada: false })).toBe("enviar");
  });
});

describe("a ligação à base e ao selo", () => {
  let estado: { avisada: Date | null; haSegundos: number | null; agora: Date };
  const mandados: Array<{ para: string; assunto: string; texto: string }> = [];
  beforeEach(() => {
    vi.resetModules();
    mandados.length = 0;
    estado = { avisada: null, haSegundos: 600, agora: as(12) };
    vi.doMock("./db", () => ({
      quandoAPonteVeio: async () => (estado.haSegundos == null ? null : new Date(estado.agora.getTime() - estado.haSegundos * 1000)),
      getPool: async () => ({
        execute: async (sql: string) => {
          if (/^SELECT ponteAvisadaEm/.test(sql)) return [[{ ponteAvisadaEm: estado.avisada }], []];
          if (/ponteAvisadaEm = NOW\(\) WHERE id = 1 AND ponteAvisadaEm IS NULL/.test(sql)) {
            if (estado.avisada) return [{ affectedRows: 0 }, []];
            estado.avisada = new Date();
            return [{ affectedRows: 1 }, []];
          }
          if (/ponteAvisadaEm = NULL/.test(sql)) {
            estado.avisada = null;
            return [{ affectedRows: 1 }, []];
          }
          return [[], []];
        },
      }),
    }));
  });
  const enviar = async (p: { para: string; assunto: string; texto: string }) => {
    mandados.push(p);
    return true;
  };

  it("um email por avaria, só à caixa da CLYON, e re-arma quando volta", async () => {
    const { avisarSeAPonteCalou } = await import("./ponte-calada-na-base");
    expect(await avisarSeAPonteCalou(as(12), enviar)).toBe("enviado");
    expect(await avisarSeAPonteCalou(as(12), enviar)).toBe("nada");
    expect(mandados).toHaveLength(1);
    expect(mandados[0].para).toBe("geral@clyon.pt");
    estado.haSegundos = 4;
    estado.agora = as(12, 20);
    expect(await avisarSeAPonteCalou(as(12, 20), enviar)).toBe("rearmado");
    estado.haSegundos = 900;
    estado.agora = as(14);
    expect(await avisarSeAPonteCalou(as(14), enviar)).toBe("enviado");
    expect(mandados).toHaveLength(2);
  });

  it("se o email falhar, fica armado para a passagem seguinte", async () => {
    const { avisarSeAPonteCalou } = await import("./ponte-calada-na-base");
    expect(await avisarSeAPonteCalou(as(12), async () => false)).toBe("falhou");
    expect(estado.avisada).toBeNull();
    expect(await avisarSeAPonteCalou(as(12), enviar)).toBe("enviado");
  });

  it("a ponte calada soma 1 ao selo; viva ou fora de horas, 0", async () => {
    const { pontePesaNoSelo } = await import("./ponte-calada-na-base");
    expect(await pontePesaNoSelo(as(12))).toBe(1);
    expect(await pontePesaNoSelo(as(3))).toBe(0);
    estado.haSegundos = 5;
    expect(await pontePesaNoSelo(as(12))).toBe(0);
  });
});

describe("os fios estão ligados", () => {
  it("o selo, o painel e a passagem do assistente usam a régua", () => {
    expect(ler("src/lib/licoes-da-vitoria-na-base.ts")).toContain("pontePesaNoSelo");
    expect(ler("src/app/api/admin/rotinas/route.ts")).toContain("ponteEmAvaria");
    expect(ler("src/app/api/cron/assistente/route.ts")).toContain("avisarSeAPonteCalou");
    expect(ler("src/lib/ponte-calada-na-base.ts")).not.toMatch(/whatsapp.*enviar|enfileirar/i);
  });
});
