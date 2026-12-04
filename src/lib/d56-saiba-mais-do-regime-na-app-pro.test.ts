import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BOTAO_SAIBA_MAIS_DO_REGIME, SAIBA_MAIS_DO_REGIME } from "../../app-pro/src/lib/novo-modelo";
import { REGIME_DE_IVA_OBRIGATORIO_TEXTO } from "./textos-aos-parceiros";

/** d56: o «Saiba mais» do regime de IVA na Faturação da app CLYON Pro. */
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");

describe("d56 — «Saiba mais» do regime na app Pro", () => {
  it("explica as duas opções sem aconselhar nenhuma", () => {
    expect(SAIBA_MAIS_DO_REGIME).toContain("Isento (art. 53.º)");
    expect(SAIBA_MAIS_DO_REGIME).toContain("Normal — 23 %");
    expect(SAIBA_MAIS_DO_REGIME).toContain("com isenção de IVA");
    expect(SAIBA_MAIS_DO_REGIME).toContain("com IVA");
    expect(SAIBA_MAIS_DO_REGIME).not.toMatch(/regime confirmado|grave-o|recomend|aconselh|escolha o isento|escolha o normal/i);
    expect(SAIBA_MAIS_DO_REGIME.endsWith("Se não souber qual é o seu regime, confirme com o seu contabilista.")).toBe(true);
  });
  it("a data do bloqueio vem do texto do site, nunca escrita à mão", () => {
    expect(SAIBA_MAIS_DO_REGIME).toContain(REGIME_DE_IVA_OBRIGATORIO_TEXTO);
    expect(ler("app-pro/src/lib/novo-modelo.ts")).not.toMatch(/16\/12|16 de dezembro/);
    expect(ler("app-pro/src/app/conta/faturacao.tsx")).not.toMatch(/16\/12|16 de dezembro/);
  });
  it("o botão é acessível, fechado por omissão, e a frase só aparece aberta", () => {
    const f = ler("app-pro/src/app/conta/faturacao.tsx");
    expect(BOTAO_SAIBA_MAIS_DO_REGIME).toBe("Saiba mais");
    expect(f).toContain("useState(false)");
    expect(f).toMatch(/accessibilityRole="button"[\s\S]{0,120}accessibilityState=\{\{ expanded: aberto \}\}/);
    expect(f).toContain("{aberto ? <Text");
    expect(f).toContain("<SaibaMais rotulo={BOTAO_SAIBA_MAIS_DO_REGIME} texto={SAIBA_MAIS_DO_REGIME} />");
  });
});
