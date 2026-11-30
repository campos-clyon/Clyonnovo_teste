import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TESTEMUNHO_DE_UM_PARCEIRO } from "./pagina-de-recrutamento";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("d168: o testemunho na /quero-ser-parceiro", () => {
  it("tem a frase e o nome autorizados, sem outras plataformas", () => {
    expect(TESTEMUNHO_DE_UM_PARCEIRO.frase).toBe(
      "Já estamos habituados a trabalhar com plataformas, mas esta é uma plataforma consolidada. Parabéns pela aplicação!",
    );
    expect(TESTEMUNHO_DE_UM_PARCEIRO.nome).toBe("L cavalcante Multiservice");
    expect(JSON.stringify(TESTEMUNHO_DE_UM_PARCEIRO)).not.toMatch(/oscar/i);
  });
  it("a página mostra-o, antes do formulário, e não diz «Oscar»", () => {
    const page = ler("src/app/quero-ser-parceiro/page.tsx");
    expect(page).toContain("TESTEMUNHO_DE_UM_PARCEIRO.frase");
    expect(page).toContain("TESTEMUNHO_DE_UM_PARCEIRO.nome");
    expect(page.indexOf("TESTEMUNHO_DE_UM_PARCEIRO.frase")).toBeLessThan(page.indexOf("<FormularioDeCandidatura"));
    expect(page).not.toMatch(/oscar/i);
  });
});
