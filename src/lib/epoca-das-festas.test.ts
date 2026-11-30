import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ANO_QUE_CHEGA, CALENDARIO_FESTIVO, diaFestivoEmLisboa, epocaFestiva } from "./epoca-das-festas";

/*
 * d173 — a época festiva conta-se pelo dia de Lisboa (inverno: Lisboa = UTC).
 * Relógio fixo: `epocaFestiva()` sem argumento lê o `Date` do sistema.
 */
afterEach(() => {
  vi.useRealTimers();
});

function as(iso: string) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(iso));
  return epocaFestiva();
}

describe("epocaFestiva — as fronteiras, com o relógio fixo", () => {
  it("antes de 30/11 não há decoração", () => {
    expect(as("2026-11-29T23:59:00Z")).toBeNull();
  });
  it("30/11 00:00 de Lisboa já é Natal", () => {
    expect(as("2026-11-30T00:00:00Z")).toBe("natal");
  });
  it("28/12 23:59 de Lisboa ainda é Natal", () => {
    expect(as("2026-12-28T23:59:00Z")).toBe("natal");
    expect(as("2026-12-28T23:59:59.999Z")).toBe("natal");
  });
  it("29/12 00:00 de Lisboa é a passagem de ano", () => {
    expect(as("2026-12-29T00:00:00Z")).toBe("ano-novo");
  });
  it("3/1 23:59 de Lisboa ainda é a passagem de ano", () => {
    expect(as("2027-01-03T23:59:59Z")).toBe("ano-novo");
  });
  it("4/1 00:00 de Lisboa desliga-se sozinho", () => {
    expect(as("2027-01-04T00:00:00Z")).toBeNull();
    expect(as("2027-06-01T12:00:00Z")).toBeNull();
    expect(as("2027-12-20T12:00:00Z")).toBeNull();
  });
  it("conta o dia de Lisboa, não o de quem olha (Paris já está a 29/12)", () => {
    // 23:30 de Lisboa a 28/12 = 00:30 de Paris a 29/12.
    expect(epocaFestiva(new Date("2026-12-29T00:30:00+01:00"))).toBe("natal");
    expect(diaFestivoEmLisboa(new Date("2026-12-29T00:30:00+01:00"))).toBe("2026-12-28");
  });
  it("uma data inválida não decora", () => {
    expect(epocaFestiva(new Date("nada"))).toBeNull();
  });
  it("o calendário é o da ordem d173", () => {
    expect(CALENDARIO_FESTIVO).toEqual({
      natal: { desde: "2026-11-30", ate: "2026-12-28" },
      anoNovo: { desde: "2026-12-29", ate: "2027-01-03" },
    });
    expect(ANO_QUE_CHEGA).toBe(2027);
  });
});

describe("epoca-das-festas.ts é legível pelas apps", () => {
  it("não importa nada", () => {
    const fonte = readFileSync(new URL("./epoca-das-festas.ts", import.meta.url), "utf8");
    expect(fonte).not.toMatch(/^\s*import\s/m);
    expect(fonte).not.toMatch(/process\.env|require\(/);
  });
});
