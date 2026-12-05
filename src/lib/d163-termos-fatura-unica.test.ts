import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FATURA_UNICA_DESDE,
  FATURA_UNICA_DESDE_POR_EXTENSO,
  VERSAO_DOS_TERMOS_DE_15_11_POR_EXTENSO,
  VERSAO_DOS_TERMOS_POR_EXTENSO,
} from "./novo-modelo";
import { CONTRATADOS_ATE_POR_EXTENSO } from "@/components/RegrasAnteriores";
import { EMPRESA_PARCEIRA_AO_PUBLICO } from "./identificacao-legal";

/**
 * d163 (CEO e dono, 30-11-2026) — OS TERMOS E A PRIVACIDADE DA FATURA ÚNICA.
 *
 * A versão de 30-11 publica-se já e vale para os trabalhos contratados a partir
 * de 16-12-2026: uma só fatura, do parceiro, pelo total; a CLYON fatura a taxa ao
 * parceiro, isenta (art. 53.º do CIVA); o preço inclui a remuneração da
 * plataforma, paga pelo parceiro. Sem a empresa que faturava, nem como quem
 * fatura nem como destinatária de dados. O texto de 15-11 fica nas caixas dos
 * contratados até 15-12 (`data-regras-ate-15-12`), já desde hoje.
 *
 * As páginas desenham-se com o relógio do modelo a 30-11 (o modelo de 15-11 em
 * vigor; a fatura única publicada, ainda por entrar).
 */

(globalThis as { React?: typeof React }).React = React;

const agora = new Date("2026-11-30T12:00:00Z");
vi.mock("@/lib/relogio-do-modelo", () => ({ agoraDoModelo: () => agora }));
vi.mock("@/lib/db", async (original) => ({
  ...(await original<typeof import("@/lib/db")>()),
  taxasActuais: async () => ({ cliente: 0, profissional: 0.1 }),
}));

const texto = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ");

/** O texto novo: sem as caixas das regras anteriores (as de 15-11 e as de antes). */
const soOTextoNovo = (html: string) =>
  texto(
    html
      .replace(/<div data-regras-ate-15-12=""[\s\S]*?<\/div>/g, " ")
      .replace(/<div data-regras-anteriores=""[\s\S]*?<\/div>/g, " "),
  );
const asCaixasAte14De12 = (html: string) =>
  (html.match(/<div data-regras-ate-15-12=""[\s\S]*?<\/div>/g) ?? []).map(texto).join(" ");

async function termos(): Promise<string> {
  const mod = await import("@/app/termos/page");
  return renderToStaticMarkup(await mod.default());
}
async function privacidade(): Promise<string> {
  const mod = await import("@/app/privacidade/page");
  return renderToStaticMarkup(React.createElement(mod.default));
}

describe("d163 — a versão de 30-11, em vigor a partir de 16-12", () => {
  it("os dias batem: 15-12 é o último dia das regras de 15-11", () => {
    expect(VERSAO_DOS_TERMOS_POR_EXTENSO).toBe("30 de novembro de 2026");
    expect(FATURA_UNICA_DESDE_POR_EXTENSO).toBe("16 de dezembro de 2026");
    expect(VERSAO_DOS_TERMOS_DE_15_11_POR_EXTENSO).toBe("15 de novembro de 2026");
    const vespera = new Date(FATURA_UNICA_DESDE.getTime() - 1);
    expect(vespera.toISOString().slice(0, 10)).toBe("2026-12-15");
    expect(CONTRATADOS_ATE_POR_EXTENSO).toBe("15 de dezembro de 2026");
  });

  it("os Termos: o cabeçalho, a fatura única e, nas caixas, o texto de 15-11", { timeout: 120_000 }, async () => {
    const html = await termos();
    const t = texto(html);
    expect(t).toContain(`Versão de ${VERSAO_DOS_TERMOS_POR_EXTENSO}. Em vigor a partir de ${FATURA_UNICA_DESDE_POR_EXTENSO}`);
    expect(t).toContain(`vale a versão de ${VERSAO_DOS_TERMOS_DE_15_11_POR_EXTENSO}`);
    expect(t).toContain("Última atualização: 1 de dezembro de 2026."); // d185

    const novo = soOTextoNovo(html);
    expect(novo).not.toMatch(/empresa parceira/i);
    expect(novo).not.toContain(EMPRESA_PARCEIRA_AO_PUBLICO);
    expect(novo).toContain("Cada trabalho tem uma só fatura: a do parceiro, pelo valor total da proposta");
    expect(novo).toContain("Cada trabalho tem uma só fatura, a do parceiro, pelo valor total da proposta");
    expect(novo).toContain("inclui a remuneração da plataforma, paga pelo parceiro");
    expect(novo).toMatch(/a CLYON que a fatura ao parceiro, isenta de IVA \(art\. 53\.º do CIVA\)/);
    expect(novo).toMatch(/A CLYON emite-lhe a si, por cada trabalho, a fatura da taxa da plataforma, isenta de IVA \(art\. 53\.º do CIVA\)/);
    expect(novo).toContain("paga-a à CLYON sem IVA");
    // Ao cliente: nada da taxa a passar «por conta da CLYON», nem duas faturas.
    expect(novo).not.toContain("por conta da CLYON");
    expect(novo).not.toContain("duas faturas");

    // As caixas dos contratados até 15-12: o texto de hoje, tal e qual (§2, §6, §7, §7-A, §10).
    const caixas = asCaixasAte14De12(html);
    expect((html.match(/data-regras-ate-15-12=""/g) ?? []).length).toBe(6);
    expect(caixas).toContain(`Trabalhos contratados até ${CONTRATADOS_ATE_POR_EXTENSO}: continuam com as regras da versão de ${VERSAO_DOS_TERMOS_DE_15_11_POR_EXTENSO}, até ao fim.`);
    expect(caixas).toContain("Cada trabalho tem duas faturas: a da taxa da plataforma, emitida");
    expect(caixas).toContain("Cada trabalho tem duas faturas, as duas juntas ao pedido");
    expect(caixas).toContain("a taxa da plataforma recebe-a o parceiro consigo, por conta da CLYON");
    expect(caixas).toContain(EMPRESA_PARCEIRA_AO_PUBLICO);
    // As regras de antes de 15-11 continuam na sua caixa, como estavam.
    expect((html.match(/data-regras-anteriores=""/g) ?? []).length).toBe(3);
  });

  it("a Privacidade: a CLYON fatura a taxa ao parceiro (10 anos) e a empresa que faturava sai", { timeout: 120_000 }, async () => {
    const html = await privacidade();
    const t = texto(html);
    expect(t).toContain(`Versão de ${VERSAO_DOS_TERMOS_POR_EXTENSO}. Em vigor a partir de ${FATURA_UNICA_DESDE_POR_EXTENSO}`);
    expect(t).toContain("Última atualização: 5 de dezembro de 2026."); // d228 (era d185)

    const novo = soOTextoNovo(html);
    expect(novo).not.toMatch(/empresa parceira/i);
    expect(novo).not.toContain(EMPRESA_PARCEIRA_AO_PUBLICO);
    expect(novo).toContain("se os quiser na fatura do parceiro");
    expect(novo).toContain("A taxa da plataforma é faturada pela CLYON ao parceiro.");
    expect(novo).toContain("A fatura da taxa da plataforma ao parceiro , com o NIF e a morada fiscal dele: 10 anos (art. 52.º do CIVA)");
    expect(novo).toContain("O NIF e a morada fiscal servem também para a CLYON lhe emitir a fatura da taxa da plataforma");
    expect(novo).not.toMatch(/Faturação — a /);

    // A empresa que faturava fica nas caixas dos contratados até 15-12 (§1 e destinatários).
    const caixas = asCaixasAte14De12(html);
    expect(caixas).toContain(EMPRESA_PARCEIRA_AO_PUBLICO);
    expect(caixas).toContain("Recebe os dados de faturação — nome, NIF e morada — e o valor da taxa.");
  });
});
