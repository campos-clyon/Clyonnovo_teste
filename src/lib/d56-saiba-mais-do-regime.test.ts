import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { REGIME_DE_IVA_EXPLICACAO, REGIME_DE_IVA_SAIBA_MAIS_ROTULO } from "./textos-aos-parceiros";

describe("d56 — «Saiba mais» do regime de IVA", () => {
  it("o texto não tem data à mão nem «regime confirmado» nem «grave-o»", () => {
    expect(REGIME_DE_IVA_EXPLICACAO).not.toMatch(/\d{1,2}\/\d{1,2}|\d{1,2} de (dezembro|janeiro)|regime confirmado|grave-o/i);
  });
  it("não aconselha regime e termina com o contabilista", () => {
    expect(REGIME_DE_IVA_EXPLICACAO).not.toMatch(/recomend|aconselh|deve escolher|escolha o/i);
    expect(REGIME_DE_IVA_EXPLICACAO).toContain("Isento de IVA (art. 53.º");
    expect(REGIME_DE_IVA_EXPLICACAO).toContain("Normal — 23 %");
    expect(REGIME_DE_IVA_EXPLICACAO.endsWith("Se não souber qual é o seu regime, confirme com o seu contabilista.")).toBe(true);
  });
  it("o painel usa a constante, fechado por omissão e acessível", () => {
    const src = readFileSync("src/app/profissionais/painel/Perfil.tsx", "utf8").replace(/\r/g, "");
    expect(src).toContain("useState(false);\n");
    expect(src).toMatch(/const \[regimeSaibaMais, setRegimeSaibaMais\] = useState\(false\)/);
    expect(src).toContain("aria-expanded={regimeSaibaMais}");
    expect(src).toContain('aria-controls="regime-de-iva-saiba-mais"');
    expect(src).toContain("{REGIME_DE_IVA_EXPLICACAO}");
    expect(src).toContain(REGIME_DE_IVA_SAIBA_MAIS_ROTULO.length ? "{REGIME_DE_IVA_SAIBA_MAIS_ROTULO}" : "");
  });
});
