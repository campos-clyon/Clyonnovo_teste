import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { perguntasDoProfissional } from "./ajuda-plataforma";
import { FOLHA_DE_HORAS_RESPOSTA } from "./textos-aos-parceiros";
import { FOLGA_DO_RELOGIO_MS, MINUTOS_DO_ARREDONDAMENTO, minimoDeHorasEmPalavras } from "./horas-do-trabalho";

/* relógio: datas explícitas. d57 (04-12-2026): a folha de horas na Ajuda, com os números das constantes. */
describe("d57 — a pergunta da folha de horas", () => {
  it("está na Ajuda, antes e depois do modelo novo, com a resposta única", () => {
    for (const agora of [new Date("2026-11-01T12:00:00Z"), new Date("2026-12-20T12:00:00Z")]) {
      const r = perguntasDoProfissional(null, agora).find((p) => p.pergunta === "Como preencho a folha de horas numa mudança?");
      expect(r?.resposta).toBe(FOLHA_DE_HORAS_RESPOSTA);
    }
  });

  it("diz o essencial, com os números das constantes", () => {
    expect(FOLHA_DE_HORAS_RESPOSTA).toContain("no dia do trabalho");
    expect(FOLHA_DE_HORAS_RESPOSTA).toContain("acrescente os dias");
    expect(FOLHA_DE_HORAS_RESPOSTA).toContain(`${FOLGA_DO_RELOGIO_MS / 60_000} minutos de folga`);
    expect(FOLHA_DE_HORAS_RESPOSTA).toContain(`(${MINUTOS_DO_ARREDONDAMENTO} minutos)`);
    expect(FOLHA_DE_HORAS_RESPOSTA).toContain(minimoDeHorasEmPalavras());
    expect(FOLHA_DE_HORAS_RESPOSTA).toContain("confirma ou contesta");
    expect(FOLHA_DE_HORAS_RESPOSTA).toContain("não se dá por feito");
    expect(FOLHA_DE_HORAS_RESPOSTA).toContain("«Cheguei»");
  });

  it("a fonte não escreve minutos nem horas à mão", () => {
    const fonte = readFileSync(join(process.cwd(), "src/lib/textos-aos-parceiros.ts"), "utf8");
    const bloco = fonte.slice(fonte.indexOf("export const FOLHA_DE_HORAS_RESPOSTA"));
    const literais = bloco.replace(/\$\{[^}]*\}/g, "");
    expect(literais).not.toMatch(/\b\d+\s*(minutos?|min|horas?|h)\b/i);
  });
});
