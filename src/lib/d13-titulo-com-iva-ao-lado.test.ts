import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CITIES, SERVICES } from "./seo-data";
import { RECOLHA_MINIMA_DOS_MOVEIS } from "./precos-publicos";
import { comIva, euros } from "./quanto-custa";
import { cabeNoGoogle, tituloDaCidade } from "./titulos-seo";

/**
 * d13 (27-11-2026): nos títulos de recolha de móveis o valor com IVA vai ao lado
 * do valor sem IVA («60 € + IVA = 73,80 €», pelo mínimo das constantes) sempre que cabe nos 60 caracteres;
 * o og:title e o twitter:title são o mesmo título (o Next copia-o do Open Graph).
 */
describe("o título dos móveis com o IVA ao lado", () => {
  const moveis = SERVICES.find((s) => s.slug === "recolha-moveis")!;
  const titulos = CITIES.map((c) => tituloDaCidade(moveis.name, c.name, moveis.slug, c.slug));

  it("todos cabem nos 60 caracteres, com a marca", () => {
    for (const t of titulos) expect(cabeNoGoogle(t), t).toBe(true);
  });

  // d177 (01-12-2026): o par com «desde» não cabe ao lado de «Recolha de Móveis em <terra>»; vai o
  // valor com IVA, com «desde» («desde 73,80 € c/ IVA»). O sem IVA nunca sozinho continua a regra.
  it("o valor com IVA está no título, com «desde»; nunca o sem IVA sozinho", () => {
    const comIvaDesde = `desde ${euros(comIva(RECOLHA_MINIMA_DOS_MOVEIS))} c/ IVA`;
    expect(titulos.filter((t) => t.includes(comIvaDesde)).length).toBeGreaterThan(10);
    for (const t of titulos) {
      if (/\d\s*€/.test(t)) expect(t, t).toMatch(/desde .*(c\/ IVA|\+ IVA = \d+,\d{2} €)/);
      expect(t, t).not.toMatch(/\+ IVA(?! = \d+,\d{2} €)/);
    }
  });

  it("a página de cidade não define um twitter próprio que perca o título", () => {
    const pagina = readFileSync(join(process.cwd(), "src/app/[...slug]/page.tsx"), "utf8");
    expect(pagina).toMatch(/openGraph: og\(\{\s*title,/);
  });
});
