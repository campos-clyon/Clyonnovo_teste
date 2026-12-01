import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

/**
 * «O botão "Ver todos" está com o texto descentralizado» — o dono, 17-10-2026.
 *
 * Os outros botões da faixa da inicial são `inline-flex items-center` com
 * 44 px de altura; o «Ver todos» não tinha nem uma coisa nem outra, esticava
 * até à altura da linha e o texto ficava lá em cima.
 */
describe("o «Ver todos» da inicial", () => {
  it("alinha o texto como os outros botões da faixa", () => {
    const inicial = ler("src/app/page.tsx");
    const classes = inicial.match(/href="\/simulador"\s*className="([^"]+)"\s*>\s*Ver todos/)?.[1] ?? "";
    for (const c of ["inline-flex", "items-center", "min-h-[44px]"]) expect(classes, c).toContain(c);
  });
});

/**
 * d185 (CEO e dono, 01-12-2026): desde 15-11 o cliente paga diretamente ao
 * parceiro — transferência, MB WAY ou dinheiro no local. O Multibanco (entidade
 * e referência) é só do parceiro, para a taxa: sai do rodapé, que aparece em
 * todas as páginas. (Antes, 17-10: «Multibanco: entidade e referência».)
 */
describe("os pagamentos do rodapé", () => {
  it("são as formas de pagar ao parceiro, lidas da mesma lista do pedido", () => {
    const rodape = ler("src/components/Footer.tsx");
    expect(rodape).toMatch(/COMO_PAGAR_AO_PARCEIRO\.map/);
    expect(rodape).toContain("COMO_PAGAR_EM_PALAVRAS[c].curta");
    const codigo = rodape.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "");
    expect(codigo).not.toMatch(/Multibanco/);
    expect(codigo).toContain("Paga ao parceiro");
  });
});
