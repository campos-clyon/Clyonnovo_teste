import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { TITULO_DA_RECOLHA_GRATUITA, TITULO_DO_HUB_DOS_MOVEIS, cabeNoGoogle, tituloCompleto, tituloDaCidade } from "./titulos-seo";
import {
  DESCRICAO_DA_RECOLHA_GRATUITA,
  DESCRICAO_DO_HUB_DOS_MOVEIS,
  LIMITE_DA_DESCRICAO,
  descricaoDaCidade,
  tamanho,
} from "./descricoes-seo";
import { PRECO_POR_ITEM, RECOLHA_MINIMA_DOS_MOVEIS } from "./precos-publicos";
import { comIva, euros } from "./quanto-custa";
import { SERVICES } from "./seo-data";

/*
 * d232 — 06-12-2026 (o CEO e o dono). Três páginas de recolha
 * de móveis — /recolha-gratuita-de-moveis-usados, /recolha-de-moveis
 * e /recolha-moveis-oeiras — com o preço com IVA no título e na descrição,
 * lido das fontes. A página da recolha gratuita não promete «grátis» à CLYON.
 */
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const MINIMO_COM_IVA = euros(comIva(RECOLHA_MINIMA_DOS_MOVEIS)); // "73,80 €"
const PAR_DO_MINIMO = `${euros(RECOLHA_MINIMA_DOS_MOVEIS)} + IVA (${MINIMO_COM_IVA} com IVA)`;

const moveis = SERVICES.find((s) => s.slug === "recolha-moveis")!;
const PAGINAS = [
  { pagina: "/recolha-gratuita-de-moveis-usados", titulo: TITULO_DA_RECOLHA_GRATUITA, descricao: DESCRICAO_DA_RECOLHA_GRATUITA },
  { pagina: "/recolha-de-moveis", titulo: TITULO_DO_HUB_DOS_MOVEIS, descricao: DESCRICAO_DO_HUB_DOS_MOVEIS },
  {
    pagina: "/recolha-moveis-oeiras",
    titulo: tituloDaCidade(moveis.name, "Oeiras", moveis.slug, "oeiras"),
    descricao: descricaoDaCidade(moveis.slug, moveis.name, "Oeiras", "oeiras"),
  },
];

describe("d232) títulos com o preço com IVA em três páginas de recolha de móveis", () => {
  for (const p of PAGINAS) {
    it(`${p.pagina}: o título cabe nos 60 e diz «desde ${MINIMO_COM_IVA} c/ IVA»`, () => {
      expect(cabeNoGoogle(p.titulo), tituloCompleto(p.titulo)).toBe(true);
      expect(p.titulo).toContain(`desde ${MINIMO_COM_IVA} c/ IVA`);
      expect(p.titulo).not.toMatch(/\+ IVA/);
    });

    it(`${p.pagina}: a descrição cabe nos 155 e diz o mínimo com o IVA ao lado`, () => {
      expect(tamanho(p.descricao), p.descricao).toBeLessThanOrEqual(LIMITE_DA_DESCRICAO);
      expect(p.descricao).toContain(PAR_DO_MINIMO);
      // Nenhum «X € + IVA» sem o valor com IVA logo a seguir.
      expect(p.descricao).not.toMatch(/€ \+ IVA(?! \(\d+,\d{2} € com IVA\))/);
    });

    it(`${p.pagina}: sem promessas proibidas e sem a CLYON a fazer o trabalho`, () => {
      for (const t of [p.titulo, p.descricao]) {
        expect(t).not.toMatch(/próprio dia|mesmo dia|hoje|contentor|big ?bag|entulho|levamos|recolhemos|a nossa equipa/i);
      }
    });
  }

  it("/recolha-de-moveis: «Lisboa» continua no título (d177)", () => {
    expect(TITULO_DO_HUB_DOS_MOVEIS).toContain("Lisboa");
    expect(TITULO_DO_HUB_DOS_MOVEIS).toMatch(/^Recolha de Móveis Usados/);
    expect(DESCRICAO_DO_HUB_DOS_MOVEIS).toContain(`${PRECO_POR_ITEM.pequeno} € + IVA (${euros(comIva(PRECO_POR_ITEM.pequeno))} com IVA)`);
  });

  it("/recolha-gratuita-de-moveis-usados: doar primeiro; a CLYON nunca «grátis»", () => {
    expect(TITULO_DA_RECOLHA_GRATUITA).toMatch(/^Doar Móveis Usados/);
    expect(TITULO_DA_RECOLHA_GRATUITA).not.toMatch(/grát|gratuit|de graça/i);
    expect(DESCRICAO_DA_RECOLHA_GRATUITA).toMatch(/doar/i);
    // O «grátis» da descrição é o das câmaras, nunca o do parceiro.
    expect(DESCRICAO_DA_RECOLHA_GRATUITA).toMatch(/monos grátis das câmaras/);
    expect(DESCRICAO_DA_RECOLHA_GRATUITA).toMatch(/parceiro[^.]*mínimo/);
    const pagina = ler("src/app/recolha-gratuita-de-moveis-usados/page.tsx");
    expect(pagina).toContain("title: TITULO_DA_RECOLHA_GRATUITA,");
    expect(pagina).toContain("description: DESCRICAO_DA_RECOLHA_GRATUITA,");
    // O preço do título está na página: a secção do serviço pago diz a recolha mínima.
    expect(pagina).toContain("{RECOLHA_MINIMA_COM_IVA}");
  });

  it("os preços saem das fontes: nada de «73,80» escrito à mão", () => {
    for (const f of ["src/lib/titulos-seo.ts", "src/lib/descricoes-seo.ts", "src/app/recolha-gratuita-de-moveis-usados/page.tsx"]) {
      const sem = ler(f).replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "").replace(/^\s*\/\/.*$/gm, "").replace(/\/\/ .*$/gm, "");
      expect(sem, f).not.toMatch(/73,80|60 € \+ IVA/);
    }
  });
});
