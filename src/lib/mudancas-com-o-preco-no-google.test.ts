import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BLOG_POSTS } from "./blog-data";
import { CIDADES_MUDANCAS } from "./mudancas-cidades";
import { PESSOAS_NA_EQUIPA, PRECO_POR_HORA } from "./tabela-das-mudancas";
import {
  SEM_PARCEIROS,
  precoDaMudancaNaDescricao,
  precoDaMudancaNoTitulo,
  type PrecoPublicoDasMudancas,
} from "./preco-publico-das-mudancas";
import { cabeNoGoogle, tituloCompleto, tituloDaMudanca } from "./titulos-seo";

/*
 * «MANTENHA AS MUDANÇAS A 50 € + IVA POR HORA» — o dono, 14-10-2026.
 *
 * E DESDE 11-11-2026, AO PREÇO DE CADA PARCEIRO: o título e a descrição dizem
 * o preço público — o «desde» dos parceiros da lista, ou, sem nenhum, a
 * referência (e dizem que é referência). As URLs e a estrutura não mudam.
 */
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const COM_PARCEIROS: PrecoPublicoDasMudancas = { tipo: "parceiros", parceiros: 2, desde: { semIvaCent: 4250, comIvaCent: 5228 } };

describe("o preço das mudanças no título", () => {
  it("com parceiros, o «desde» deles; sem nenhum, a referência — sempre com o IVA", () => {
    // d177 (01-12-2026): o padrão dos títulos — o par «+ IVA = …» quando cabe, senão só o com IVA.
    expect(precoDaMudancaNoTitulo(COM_PARCEIROS)[0]).toBe("desde 42,50 €/h + IVA = 52,28 €/h");
    expect(precoDaMudancaNoTitulo(SEM_PARCEIROS)[0]).toBe("referência desde 71,34 €/h c/ IVA");
    // d196 (03-12-2026): o título das terras deixou de levar o valor (vai na descrição).
    expect(tituloDaMudanca("Moita")).toBe("Mudanças na Moita: preço à hora e propostas");
  });

  it("todas as terras cabem nos 60 caracteres, e nenhuma tem o número sem IVA", () => {
    const maus: string[] = [];
    for (const p of [SEM_PARCEIROS, COM_PARCEIROS]) {
      void p;
      for (const c of CIDADES_MUDANCAS) {
        const t = tituloDaMudanca(c.nome);
        // d177: com €, o com IVA está lá («+ IVA = …» ou «c/ IVA»); «+ IVA» nunca sozinho.
        if (!cabeNoGoogle(t) || !t.includes(c.nome) || (t.includes("€") && !/\+ IVA = \d+(,\d{2})? €\/h|c\/ IVA/.test(t)) || /\+ IVA(?! = )/.test(t)) {
          maus.push(`${tituloCompleto(t).length} ${tituloCompleto(t)}`);
        }
      }
    }
    expect(maus).toEqual([]);
  });

  it("a página geral e as das terras usam-no, pelo preço público", () => {
    // d196 (03-12-2026): a página geral é a «empresa de mudanças» da zona toda («Mudanças em Lisboa» é o
    // de /mudancas/lisboa); o par do preço não cabe nos 60 com isso, e vai na descrição.
    const geral = ler("src/app/mudancas/page.tsx");
    expect(geral).toContain('const TITULO_DO_HUB_DAS_MUDANCAS = "Empresa de Mudanças Lisboa e Setúbal: preço à hora";');
    expect(geral).toContain("precoDaMudancaNaDescricao(preco, { comparar: false })");
    expect(ler("src/app/mudancas/[cidade]/page.tsx")).toContain("const title = tituloDaMudanca(c.nome);");
  });
});

describe("o preço das mudanças na descrição", () => {
  it("com parceiros, o «desde» com o com IVA ao lado; sem eles, a referência", () => {
    expect(precoDaMudancaNaDescricao(COM_PARCEIROS)).toBe("desde 42,50 €/h + IVA (52,28 € com IVA), equipa de 2 — compare parceiros e escolha");
    expect(precoDaMudancaNaDescricao(SEM_PARCEIROS)).toContain("referência desde 58 €/h + IVA (71,34 € com IVA), equipa de 2");
    // d196: sem o «— compare parceiros e escolha», para caber «Propostas de parceiros aprovados…».
    for (const f of ["src/app/mudancas/page.tsx", "src/app/mudancas/[cidade]/page.tsx"]) {
      expect(ler(f), f).toContain("${precoDaMudancaNaDescricao(preco, { comparar: false })}.");
    }
  });
});

describe("as terras das mudanças levam a preposição certa", () => {
  it("nada de «Mudanças em Barreiro»", () => {
    const P = ler("src/app/mudancas/[cidade]/page.tsx");
    expect(P).not.toMatch(/\b[Ee]m \$?\{(c\.nome|nome)\}/);
    expect(P).toContain("Mudanças {emTerra(c.nome)}");
  });
});

describe("os artigos de mudanças dizem o modelo e a referência", () => {
  const artigo = (slug: string) => BLOG_POSTS.find((p) => p.slug === slug)!;

  it("«Quanto custa uma mudança em Lisboa» dá as horas e o preço de referência de cada tipologia", () => {
    const a = artigo("quanto-custa-uma-mudanca-em-lisboa");
    const texto = JSON.stringify(a);
    expect(texto).not.toContain("e não de uma tabela");
    expect(texto).toContain("cada parceiro tem o seu preço por hora");
    expect(a.description).toContain(`${PRECO_POR_HORA} €/h + IVA`);
    const linhas = a.sections.flatMap((s) => s.bullets ?? []);
    // Em intervalo e com a proteção (11-11-2026).
    expect(linhas).toContain("T2: entre 5 e 7 h com 3 pessoas — 385–515 € + IVA (473,55–633,45 € com IVA) na referência, com a proteção");
    expect(linhas).toContain("T3: entre 7 e 9 h, só com 3 pessoas — 547–677 € + IVA (672,81–832,71 € com IVA) na referência, com a proteção");
    expect(a.updatedDate).toBe("2026-12-04");
  });

  it("as pequenas mudanças já não prometem «uma a duas horas» — o mínimo são 3, na referência", () => {
    const texto = JSON.stringify(artigo("pequenas-mudancas-em-lisboa-quando-compensa"));
    expect(texto).not.toContain("uma a duas horas");
    // d63: o mínimo diz-se com as pessoas — «mínimo 2 horas: 80 € + IVA (…) com 2 pessoas, 110 € + IVA (…) com 3» (d192).
    expect(texto).toContain("mínimo 2 horas: 116 € + IVA (142,68 € com IVA) com 2 pessoas, 130 € + IVA (159,90 € com IVA) com 3");
  });
});
