import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TITULO_DO_HUB_DOS_MOVEIS, TITULO_PROPRIO, cabeNoGoogle, tituloCompleto } from "./titulos-seo";
import { DESCRICAO_DO_HUB_DOS_MOVEIS, DESCRICAO_PROPRIA, LIMITE_DA_DESCRICAO, tamanho } from "./descricoes-seo";
import { PRECOS, RECOLHA_MINIMA_DOS_MOVEIS } from "./precos-publicos";
import { comIva, euros } from "./quanto-custa";

/*
 * d21 — 29-11-2026 (o CEO e o dono). /recolha-monos-lisboa e /recolha-de-moveis
 * passam a ter o preço no título e na descrição: o sem IVA e o com IVA ao lado,
 * lidos da fonte (a recolha mínima). Até 60 caracteres no título (com « | CLYON»)
 * e 155 na descrição; quem faz o trabalho é o parceiro; sem «próprio dia» e sem
 * entulho.
 */
const PAGINAS = [
  { pagina: "/recolha-monos-lisboa", titulo: TITULO_PROPRIO["recolha-monos-lisboa"], descricao: DESCRICAO_PROPRIA["recolha-monos-lisboa"], minimo: PRECOS.recolha_monos.minimo! },
  { pagina: "/recolha-de-moveis", titulo: TITULO_DO_HUB_DOS_MOVEIS, descricao: DESCRICAO_DO_HUB_DOS_MOVEIS, minimo: RECOLHA_MINIMA_DOS_MOVEIS },
];

describe("d21) os títulos de /recolha-monos-lisboa e /recolha-de-moveis com o preço e o IVA", () => {
  it("a recolha mínima é a da fonte: 60 € + IVA = 73,80 € com IVA", () => {
    expect(RECOLHA_MINIMA_DOS_MOVEIS).toBe(60);
    expect(PRECOS.recolha_monos.minimo).toBe(RECOLHA_MINIMA_DOS_MOVEIS);
    expect(euros(comIva(RECOLHA_MINIMA_DOS_MOVEIS))).toBe("73,80 €");
  });

  for (const p of PAGINAS) {
    // d177 (01-12-2026): o preço saiu destes dois títulos — voltou a via grátis da Câmara a
    // /recolha-monos-lisboa e «Lisboa» a /recolha-de-moveis (ver d177-titulos-um-so-padrao.test.ts);
    // o preço com o IVA ao lado ficou na descrição.
    it(`${p.pagina}: o título cabe nos 60, diz Lisboa e não tem o sem IVA sozinho`, () => {
      expect(cabeNoGoogle(p.titulo), tituloCompleto(p.titulo)).toBe(true);
      expect(p.titulo).toMatch(/^(Monos em Lisboa|Recolha de Móveis)/);
      expect(p.titulo).toContain("Lisboa");
      expect(p.titulo).not.toMatch(/\+ IVA(?! = \d+,\d{2} €)/);
    });

    it(`${p.pagina}: a descrição cabe nos 155 e diz o preço com o IVA ao lado`, () => {
      expect(tamanho(p.descricao), p.descricao).toBeLessThanOrEqual(LIMITE_DA_DESCRICAO);
      expect(p.descricao).toContain(`${euros(p.minimo)} + IVA (${euros(comIva(p.minimo))} com IVA)`);
      expect(p.descricao).toMatch(/parceiros/);
    });

    it(`${p.pagina}: sem promessas proibidas, sem entulho e sem a CLYON a fazer o trabalho`, () => {
      for (const t of [p.titulo, p.descricao]) {
        expect(t).not.toMatch(/próprio dia|mesmo dia|hoje|contentor|big ?bag|entulho|levamos|recolhemos|a nossa equipa/i);
      }
    });
  }

  it("a página do hub lê o título e a descrição das fontes (sem números à mão)", () => {
    const t = readFileSync(join(process.cwd(), "src/app/recolha-de-moveis/page.tsx"), "utf8");
    expect(t).toContain("const TITULO_DO_HUB = TITULO_DO_HUB_DOS_MOVEIS;");
    expect(t).toContain("const DESCRICAO_DO_HUB = DESCRICAO_DO_HUB_DOS_MOVEIS;");
  });
});
