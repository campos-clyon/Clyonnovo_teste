import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TESTEMUNHO_DE_UMA_CLIENTE as T } from "./testemunho-de-uma-cliente";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("d169: o comentário de uma cliente", () => {
  it("tem a frase e «Ana, Lisboa», sem dados de pessoas", () => {
    expect(T.frase).toBe("Serviço e plataforma muito bons! 5 estrelas");
    expect(T.nome).toBe("Ana");
    expect(T.zona).toBe("Lisboa");
    const fonte = ler("src/lib/testemunho-de-uma-cliente.ts");
    expect(fonte).not.toMatch(/\d{9}/);
    expect(fonte).not.toMatch(/#\d/);
  });
  it("aparece na inicial e na recolha de monos, sem dados estruturados de avaliação", () => {
    for (const p of ["src/app/page.tsx", "src/app/recolha-de-monos/page.tsx"]) {
      expect(ler(p)).toContain("<TestemunhoDeUmaCliente");
    }
    const comp = ler("src/components/TestemunhoDeUmaCliente.tsx");
    expect(comp).toContain("TESTEMUNHO_DE_UMA_CLIENTE");
    expect(comp).not.toMatch(/AggregateRating|"Review"|<Star/);
  });
});
