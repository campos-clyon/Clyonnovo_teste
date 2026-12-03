import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { respostaAoProfissional } from "./vitoria-aos-profissionais";
import { REGRA_DA_FATURA_UNICA_PARA_O_MODELO } from "./o-pagamento-da-vitoria";
import { CONTRATADOS_ATE_POR_EXTENSO, FATURA_UNICA_DESDE, FATURA_UNICA_DESDE_DIA_E_MES } from "./taxas-plataforma";
import { ATENDIMENTO } from "./promessas-publicas";

/**
 * d40 + d42 (CEO e dono, 02-12-2026) — as datas da Vitória saem da fonte única
 * (`taxas-plataforma.ts`), nunca escritas à mão.
 */
describe("d40: o bloqueio por falta de regime de IVA", () => {
  const texto = respostaAoProfissional("iban_e_mbway");
  it("vale para todos os parceiros a 16/12 às 00h de Lisboa, sem «Avisamo-lo antes»", () => {
    expect(FATURA_UNICA_DESDE.toISOString()).toBe("2026-12-16T00:00:00.000Z");
    expect(texto).toContain(`a partir de ${FATURA_UNICA_DESDE_DIA_E_MES}, às 00h de Lisboa`);
    expect(texto).toContain("16 de dezembro");
    expect(texto).toContain("todos os parceiros");
    expect(texto).not.toMatch(/Avisamo-lo antes|avisamos com 15 dias|ainda não aceitou os Termos/);
  });
});

describe("d42: a véspera sai da fonte", () => {
  it("a regra da fatura única diz o último dia das duas faturas pela fonte", () => {
    expect(CONTRATADOS_ATE_POR_EXTENSO).toBe("15 de dezembro de 2026");
    expect(REGRA_DA_FATURA_UNICA_PARA_O_MODELO).toContain(`Nos contratados até ${CONTRATADOS_ATE_POR_EXTENSO} há duas faturas`);
    expect(REGRA_DA_FATURA_UNICA_PARA_O_MODELO).not.toContain("14 de dezembro");
  });
  it("nenhum texto da Vitória escreve «14 de dezembro» à mão", () => {
    const dir = join(__dirname);
    const ficheiros = readdirSync(dir, { recursive: true, withFileTypes: false } as never) as unknown as string[];
    const dela = ficheiros.filter((f) => /(vitoria|voz-da|pagamento-da-vitoria)/.test(f) && /\.ts$/.test(f) && !/\.test\.ts$/.test(f));
    expect(dela.length).toBeGreaterThan(5);
    for (const f of dela) {
      const src = readFileSync(join(dir, f), "utf8").split("\n").filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join("\n");
      expect(src, f).not.toMatch(/14 de dezembro/);
    }
  });
  it("o horário dito pela Vitória é o das promessas públicas (seg–sáb 9h–20h, d202)", () => {
    expect(ATENDIMENTO).toBe("de segunda a sábado, das 9h às 20h");
    const voz = readFileSync(join(__dirname, "voz-da-vitoria.ts"), "utf8");
    expect(voz).toContain("ATENDIMENTO_POR_EXTENSO");
    expect(voz).not.toMatch(/8h(00)?\s*(às|-|–)\s*18h/);
  });
});
