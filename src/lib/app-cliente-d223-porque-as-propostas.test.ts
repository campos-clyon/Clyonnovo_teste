import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PERGUNTA_PORQUE_AS_PROPOSTAS_SAO_DIFERENTES, PORQUE_AS_PROPOSTAS_SAO_DIFERENTES } from "./porque-as-propostas";

/*
 * d223 (05-12-2026): a app de cliente mostra, por cima das propostas, a linha
 * recolhida «Porque é que os valores das propostas são tão diferentes?» com a
 * frase que o servidor devolve — nunca escrita à mão na app.
 */
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^[ \t]*\/\/.*$/gm, "");

describe("d223 app de cliente: porque é que as propostas são diferentes", () => {
  const vista = semComentarios(ler("app-cliente/src/componentes/VistaDoPedido.tsx"));
  const tipos = ler("app-cliente/src/lib/pedidos.ts");

  it("lê a frase do campo da rota e a pergunta da fonte única, numa linha recolhida", () => {
    expect(vista).toContain("r.textos.porqueAsPropostasSaoDiferentes");
    expect(vista).toMatch(/<Recolhido titulo=\{PERGUNTA_PORQUE_AS_PROPOSTAS_SAO_DIFERENTES\}>/);
    expect(vista).toContain('from "../../../src/lib/porque-as-propostas"');
  });

  it("só aparece quando o servidor devolve a frase, e vem por cima das propostas", () => {
    expect(vista).toMatch(/r\.textos\.porqueAsPropostasSaoDiferentes \? \(\s*<Recolhido/);
    expect(vista.indexOf("<Recolhido titulo={PERGUNTA_PORQUE")).toBeLessThan(vista.indexOf("propostas.map("));
  });

  it("a Recolhido fecha por omissão e é acessível", () => {
    const ui = ler("app-cliente/src/componentes/ui.tsx");
    expect(ui).toContain("abertoAoInicio = false");
    expect(ui).toContain("accessibilityState={{ expanded: aberto }}");
    expect(vista).not.toMatch(/PERGUNTA_PORQUE_AS_PROPOSTAS_SAO_DIFERENTES\}\s+abertoAoInicio/);
  });

  it("não escreve a frase nem a pergunta à mão", () => {
    const app = ["app-cliente/src/componentes/VistaDoPedido.tsx", "app-cliente/src/lib/pedidos.ts"].map((f) => semComentarios(ler(f))).join("\n");
    expect(app).not.toContain(PERGUNTA_PORQUE_AS_PROPOSTAS_SAO_DIFERENTES);
    expect(app).not.toContain(PORQUE_AS_PROPOSTAS_SAO_DIFERENTES.slice(0, 40));
    expect(app).not.toMatch(/cada parceiro é uma empresa independente/i);
  });

  it("o tipo da resposta tem o campo (string ou null)", () => {
    expect(tipos).toMatch(/porqueAsPropostasSaoDiferentes\?: string \| null/);
  });
});
