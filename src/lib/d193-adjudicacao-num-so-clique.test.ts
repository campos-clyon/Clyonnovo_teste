import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * d193 (02-12-2026): «Enviar adjudicação ao cliente» num só clique.
 *
 * No modelo de 15-11 o clique no botão já prepara a mensagem e mostra-a numa
 * caixa editável; nada sai sem o clique em «Enviar pelo WhatsApp».
 */
const ler = (p: string) =>
  readFileSync(join(process.cwd(), p), "utf8")
    .replace(/\r\n/g, "\n")
    // sem comentários: o teste prende o código, não a explicação
    .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "")
    .replace(/^\s*\/\/.*$/gm, "");

const B = ler("src/components/admin/EnviarAdjudicacao.tsx");

describe("d193 — a adjudicação num só clique", () => {
  it("o botão principal abre e, no modelo de 15-11, prepara logo a mensagem", () => {
    expect(B).toMatch(/onClick=\{abrirOuFechar\}/);
    const fn = B.slice(B.indexOf("function abrirOuFechar()"), B.indexOf("function abrirOuFechar()") + 300);
    expect(fn).toMatch(/if \(abrir && novoModelo && preparada == null && !aPreparar\) void preparar\(\);/);
  });

  it("no modelo de 15-11 não aparece o «Preparar a mensagem» (só «Tentar de novo» depois de um erro)", () => {
    expect(B).toContain('(!novoModelo || (erro !== "" && !aPreparar))');
    expect(B).toContain('novoModelo ? "Tentar de novo" : "Preparar a mensagem"');
  });

  it("a mensagem preparada aparece numa caixa editável, com o texto das mesmas fontes", () => {
    expect(B).toContain("const textoPreparado = paraEnviar ? textoDe(paraEnviar) : null;");
    expect(B).toMatch(/<textarea\s+value=\{textoFinal\}\s+onChange=\{\(e\) => setTextoEditado\(e\.target\.value\)\}/);
    expect(B).toContain("mensagemDeAdjudicacao(dadosDe(p), new Date())");
  });

  it("só o clique em «Enviar pelo WhatsApp» abre o WhatsApp, com o texto da caixa", () => {
    const chamadas = B.match(/abrirWhatsAppNaLingua\(/g) ?? [];
    expect(chamadas).toHaveLength(1);
    const i = B.indexOf("abrirWhatsAppNaLingua(adjudicacao.telefone, textoFinal, token)");
    expect(i).toBeGreaterThan(-1);
    const ancora = B.slice(B.lastIndexOf("<a", i), B.indexOf("</a>", i));
    expect(ancora).toContain("onClick=");
    expect(ancora).toContain("Enviar pelo WhatsApp");
    // abrir/preparar nunca abre o WhatsApp nem envia nada
    const fn = B.slice(B.indexOf("function abrirOuFechar()"), B.indexOf("function abrirOuFechar()") + 300);
    expect(fn).not.toMatch(/abrirWhatsApp|window\.open|whatsapp/i);
  });

  it("um texto mudado segue no link e pode repor-se", () => {
    expect(B).toContain("linkDeWhatsApp(adjudicacao.telefone, textoEditado)");
    expect(B).toContain("onClick={() => setTextoEditado(null)}");
  });
});
