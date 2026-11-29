import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";

/*
 * d158 (dono, 29-11-2026): o número que o parceiro grava é de km INCLUÍDOS,
 * contados ida e volta. A conta está em conta-da-mudanca.test.ts e
 * folha-da-mudanca.test.ts; aqui, que nenhum texto volta a dizer «mínimo de km».
 */

const raiz = join(__dirname, "..", "..");
const ler = (f: string) => readFileSync(join(raiz, f), "utf8");

describe("d158 — nenhum texto diz «mínimo de km»", () => {
  it("em src/ e na app Pro (fora dos testes)", () => {
    const ficheiros = execSync("git ls-files src app-pro/src", { cwd: raiz, encoding: "utf8" })
      .split("\n")
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f));
    const culpados = ficheiros.filter((f) => /km(\s|\*)+m[ií]nimos?\b|m[ií]nimos? de km\b|m[ií]nimo de \d+ km\b|m[ií]nimo de \{[^}\n]*\} km\b/i.test(ler(f)));
    expect(culpados).toEqual([]);
  });
});
