import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  avisoDoRaio,
  escolhasDoRaio,
  LIMITES_DO_RAIO,
  limitesDoRaio,
  prenderORaio,
  raioDentro,
  recomendadoDoRaio,
} from "../../app-pro/src/lib/raio";

/**
 * d150 (29-11-2026, decisão do dono) — O RAIO NA APP PRO VAI DE 60 A 500 KM,
 * RECOMENDADO 100. Os limites vêm do perfil (raioMinimoKm, raioMaximoKm,
 * raioRecomendadoKm); um site de antes não os manda e valem os da constante
 * única da app (app-pro/src/lib/raio.ts).
 */

const cru = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const semNotas = (f: string) =>
  cru(f)
    .replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s+/g, " ");

describe("d150 — os limites do raio", () => {
  it("sem os campos do servidor: 60, 500 e 100 da constante", () => {
    expect(LIMITES_DO_RAIO).toEqual({ minimoKm: 60, maximoKm: 500, recomendadoKm: 100 });
    expect(limitesDoRaio(null)).toEqual({ minimoKm: 60, maximoKm: 500, recomendadoKm: 100 });
    expect(limitesDoRaio({})).toEqual({ minimoKm: 60, maximoKm: 500, recomendadoKm: 100 });
    expect(limitesDoRaio({ raioMinimoKm: null, raioMaximoKm: Number.NaN, raioRecomendadoKm: -3 })).toEqual({
      minimoKm: 60,
      maximoKm: 500,
      recomendadoKm: 100,
    });
  });

  it("com os campos do servidor, valem os dele", () => {
    expect(limitesDoRaio({ raioMinimoKm: 70, raioMaximoKm: 400, raioRecomendadoKm: 120 })).toEqual({
      minimoKm: 70,
      maximoKm: 400,
      recomendadoKm: 120,
    });
    // um recomendado fora dos limites fica preso a eles
    expect(limitesDoRaio({ raioMinimoKm: 60, raioMaximoKm: 500, raioRecomendadoKm: 900 }).recomendadoKm).toBe(500);
  });

  it("os botões −10/+10 ficam presos a 60–500", () => {
    const l = limitesDoRaio(null);
    expect(prenderORaio(60 - 10, l)).toBe(60);
    expect(prenderORaio(25 + 10, l)).toBe(60);
    expect(prenderORaio(500 + 10, l)).toBe(500);
    expect(prenderORaio(110, l)).toBe(110);
    expect(prenderORaio(Number.NaN, l)).toBe(60);
  });

  it("dentro e fora, o aviso e o recomendado", () => {
    const l = limitesDoRaio(null);
    expect(raioDentro(60, l)).toBe(true);
    expect(raioDentro(500, l)).toBe(true);
    expect(raioDentro(59, l)).toBe(false);
    expect(raioDentro(501, l)).toBe(false);
    expect(raioDentro(Number.NaN, l)).toBe(false);
    expect(avisoDoRaio(l)).toBe("O raio vai de 60 a 500 km.");
    expect(recomendadoDoRaio(l)).toBe("Recomendado: 100 km");
  });

  it("as escolhas rápidas cabem todas nos limites e têm o recomendado", () => {
    const l = limitesDoRaio(null);
    const e = escolhasDoRaio(l);
    expect(e).toEqual([60, 100, 150, 200, 300, 500]);
    for (const r of e) expect(raioDentro(r, l)).toBe(true);
  });
});

describe("d150 — o ecrã «Serviços e raio»", () => {
  const S = semNotas("app-pro/src/app/conta/servicos.tsx");

  it("lê os limites do perfil e já não deixa ir de 1 a 500", () => {
    expect(S).toContain("const limites = limitesDoRaio(perfil);");
    expect(S).not.toContain("Math.max(1,");
    expect(S).not.toContain("Math.min(500,");
    expect(S).not.toMatch(/\[\s*25\s*,\s*50\s*,/);
    expect(S).toContain("escolhasDoRaio(limites)");
    expect(S.match(/prenderORaio\(/g)?.length).toBe(2);
  });

  it("o campo escrito: aviso fora dos limites e o gravar não vai ao site", () => {
    expect(S).toContain("<TextInput value={raio}");
    expect(S).toContain('{raioForaDosLimites ? <Mensagem tom="aviso" texto={avisoDoRaio(limites)} /> : null}');
    const gravar = S.slice(S.indexOf("async function gravar()"));
    expect(gravar.indexOf("if (raioForaDosLimites)")).toBeGreaterThan(-1);
    expect(gravar.indexOf("if (raioForaDosLimites)")).toBeLessThan(gravar.indexOf('pedir("/api/profissionais/perfil"'));
    expect(gravar).toContain("formulario.mostrarErros({ raioKm: avisoDoRaio(limites) });");
  });

  it("mostra o recomendado e o atalho para o pôr", () => {
    expect(S).toContain("{recomendadoDoRaio(limites)}");
    expect(S).toContain("setRaio(String(limites.recomendadoKm));");
  });

  it("o tipo do perfil aceita os três campos do servidor", () => {
    const CONTA = cru("app-pro/src/lib/conta.ts");
    for (const campo of ["raioMinimoKm", "raioMaximoKm", "raioRecomendadoKm"]) {
      expect(CONTA).toContain(`${campo}?: number | null;`);
    }
  });
});
