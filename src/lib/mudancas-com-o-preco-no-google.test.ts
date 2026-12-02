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
    expect(precoDaMudancaNoTitulo(SEM_PARCEIROS)[0]).toBe("referência desde 49,20 €/h c/ IVA");
    expect(tituloDaMudanca("Moita")).toBe("Mudanças na Moita — referência 49,20 €/h c/ IVA");
    // Com cêntimos o par não cabe na Moita: fica só o com IVA.
    expect(tituloDaMudanca("Moita", COM_PARCEIROS)).toBe("Mudanças na Moita — desde 52,28 €/h c/ IVA");
    expect(tituloDaMudanca("Almada", { ...COM_PARCEIROS, desde: { semIvaCent: 4500, comIvaCent: 5535 } })).toBe("Mudanças em Almada — desde 45 €/h + IVA = 55,35 €/h");
  });

  it("todas as terras cabem nos 60 caracteres, e nenhuma tem o número sem IVA", () => {
    const maus: string[] = [];
    for (const p of [SEM_PARCEIROS, COM_PARCEIROS]) {
      for (const c of CIDADES_MUDANCAS) {
        const t = tituloDaMudanca(c.nome, p);
        // d177: com €, o com IVA está lá («+ IVA = …» ou «c/ IVA»); «+ IVA» nunca sozinho.
        if (!cabeNoGoogle(t) || !t.includes(c.nome) || (t.includes("€") && !/\+ IVA = \d+(,\d{2})? €\/h|c\/ IVA/.test(t)) || /\+ IVA(?! = )/.test(t)) {
          maus.push(`${tituloCompleto(t).length} ${tituloCompleto(t)}`);
        }
      }
    }
    expect(maus).toEqual([]);
  });

  it("a página geral e as das terras usam-no, pelo preço público", () => {
    // d177: a página geral fica sempre «Lisboa e Setúbal» («Mudanças em Lisboa» é o de /mudancas/lisboa),
    // com « — » ou «:» para o preço caber.
    const geral = ler("src/app/mudancas/page.tsx");
    expect(geral).toContain("for (const extra of precoDaMudancaNoTitulo(preco))");
    expect(geral).toContain('const BASE_DO_HUB = "Mudanças em Lisboa e Setúbal";');
    expect(geral).toContain("[`${BASE_DO_HUB} — ${extra}`, `${BASE_DO_HUB}: ${extra}`]");
    expect(ler("src/app/mudancas/[cidade]/page.tsx")).toContain("const title = tituloDaMudanca(c.nome, preco);");
  });
});

describe("o preço das mudanças na descrição", () => {
  it("com parceiros, o «desde» com o com IVA ao lado; sem eles, a referência", () => {
    expect(precoDaMudancaNaDescricao(COM_PARCEIROS)).toBe("desde 42,50 €/h + IVA (52,28 € com IVA), equipa de 2 — compare parceiros e escolha");
    expect(precoDaMudancaNaDescricao(SEM_PARCEIROS)).toContain("referência desde 40 €/h + IVA (49,20 € com IVA), equipa de 2");
    for (const f of ["src/app/mudancas/page.tsx", "src/app/mudancas/[cidade]/page.tsx"]) {
      expect(ler(f), f).toContain("${precoDaMudancaNaDescricao(preco)}.");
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
    expect(linhas).toContain("T2: entre 5 e 7 h com 3 pessoas — 335–445 € + IVA (412,05–547,35 € com IVA) na referência, com a proteção");
    expect(linhas).toContain("T3: entre 7 e 9 h, só com 3 pessoas — 477–587 € + IVA (586,71–722,01 € com IVA) na referência, com a proteção");
    expect(a.updatedDate).toBe("2026-11-16");
  });

  it("as pequenas mudanças já não prometem «uma a duas horas» — o mínimo são 3, na referência", () => {
    const texto = JSON.stringify(artigo("pequenas-mudancas-em-lisboa-quando-compensa"));
    expect(texto).not.toContain("uma a duas horas");
    // d63: o mínimo diz-se com as pessoas — «mínimo 2 horas: 80 € + IVA (…) com 2 pessoas, 110 € + IVA (…) com 3» (d192).
    expect(texto).toContain("mínimo 2 horas: 80 € + IVA (98,40 € com IVA) com 2 pessoas, 110 € + IVA (135,30 € com IVA) com 3");
  });
});
