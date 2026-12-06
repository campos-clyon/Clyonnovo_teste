import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { CITIES, SERVICES } from "./seo-data";
import { TITULO_DO_HUB_DOS_MOVEIS, TITULO_PROPRIO, cabeNoGoogle, tituloCompleto, tituloDaCidade, tituloDaMudanca } from "./titulos-seo";
import { DESCRICAO_DO_HUB_DOS_MOVEIS, LIMITE_DA_DESCRICAO, tamanho } from "./descricoes-seo";
import { PRECO_POR_ITEM, RECOLHA_MINIMA_DOS_MOVEIS } from "./precos-publicos";
import { comIva, euros } from "./quanto-custa";
import { CIDADES_MUDANCAS } from "./mudancas-cidades";
import { SEM_PARCEIROS, precoDaMudancaNaDescricao, type PrecoPublicoDasMudancas } from "./preco-publico-das-mudancas";
import { preposicaoDe } from "./preposicao-da-terra";

/*
 * d177 — 01-12-2026 (o CEO e o dono). Os títulos com um só padrão de preço: sempre «desde», nunca o
 * sem IVA sozinho — o par «X + IVA = Y» quando cabe, senão «desde Y c/ IVA», senão «Propostas Grátis».
 * «Lisboa» volta a /recolha-de-moveis e a Câmara grátis a /recolha-monos-lisboa (sem dizer que a CLYON
 * é grátis). A descrição de /pequenas-mudancas cabe nos 155 e o H1 diz a terra; os perfis dizem «do
 * Seixal». A cache aquece depois de cada publicação; o CSS continua com noindex e aberto no robots.
 */
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const MINIMO_COM_IVA = euros(comIva(RECOLHA_MINIMA_DOS_MOVEIS)); // "73,80 €"

/** «+ IVA» só seguido de «= <valor com IVA>»; com € tem de haver «desde» ou «referência». */
function segueOPadrao(t: string): boolean {
  if (/\+ IVA(?! = \d+(,\d{2})? €)/.test(t)) return false;
  if (/€/.test(t) && !/(desde|referência) /i.test(t)) return false;
  if (/€/.test(t) && !/c\/ IVA|\+ IVA = /.test(t)) return false;
  return true;
}

describe("d177) os títulos de móveis e monos com um só padrão", () => {
  const moveis = SERVICES.find((s) => s.slug === "recolha-moveis")!;
  const monos = SERVICES.find((s) => s.slug === "recolha-monos")!;

  it("móveis nas cidades: «desde 73,80 € c/ IVA» ou «Propostas Grátis», nunca a peça nem o mínimo sem «desde»", () => {
    for (const c of CITIES) {
      if (c.slug === "lisboa") continue; // título próprio (d5/d2): o benefício
      const t = tituloDaCidade(moveis.name, c.name, moveis.slug, c.slug);
      expect(cabeNoGoogle(t), tituloCompleto(t)).toBe(true);
      // Num nome muito comprido (Costa da Caparica) não cabe nada ao lado: fica só a base.
      expect([`— desde ${MINIMO_COM_IVA} c/ IVA`, "— Propostas Grátis"].some((fim) => t.endsWith(fim)) || !t.includes("—"), t).toBe(true);
      expect(t).not.toMatch(/Peça|€\/Peça/);
    }
    expect(tituloDaCidade(moveis.name, "Oeiras", moveis.slug, "oeiras")).toBe(`Recolha de Móveis em Oeiras — desde ${MINIMO_COM_IVA} c/ IVA`);
  });

  it("todos os títulos de cidade (os quatro serviços) e os próprios seguem o padrão do preço", () => {
    for (const s of SERVICES) {
      for (const c of CITIES) {
        const t = tituloDaCidade(s.name, c.name, s.slug, c.slug);
        expect(segueOPadrao(t), t).toBe(true);
      }
    }
    for (const t of Object.values(TITULO_PROPRIO)) expect(segueOPadrao(t), t).toBe(true);
    expect(segueOPadrao(TITULO_DO_HUB_DOS_MOVEIS)).toBe(true);
  });

  it("/recolha-de-moveis: «Lisboa» no título; a peça e o mínimo, com o IVA ao lado, na descrição", () => {
    // d232 (06-12-2026): o preço com IVA volta ao título, depois de «Lisboa» (d232-titulos-com-preco.test.ts).
    expect(TITULO_DO_HUB_DOS_MOVEIS).toBe(`Recolha de Móveis Usados Lisboa desde ${MINIMO_COM_IVA} c/ IVA`);
    expect(cabeNoGoogle(TITULO_DO_HUB_DOS_MOVEIS)).toBe(true);
    expect(tamanho(DESCRICAO_DO_HUB_DOS_MOVEIS), DESCRICAO_DO_HUB_DOS_MOVEIS).toBeLessThanOrEqual(LIMITE_DA_DESCRICAO);
    expect(DESCRICAO_DO_HUB_DOS_MOVEIS).toContain(`${PRECO_POR_ITEM.pequeno} € + IVA (${euros(comIva(PRECO_POR_ITEM.pequeno))} com IVA)`);
    expect(DESCRICAO_DO_HUB_DOS_MOVEIS).toContain(`${RECOLHA_MINIMA_DOS_MOVEIS} € + IVA (${MINIMO_COM_IVA} com IVA)`);
    expect(DESCRICAO_DO_HUB_DOS_MOVEIS).toMatch(/parceiros/);
  });

  it("/recolha-monos-lisboa: a Câmara grátis e o parceiro — sem dizer que a CLYON é grátis", () => {
    const t = tituloDaCidade(monos.name, "Lisboa", monos.slug, "lisboa");
    expect(t).toBe("Monos em Lisboa: Câmara Grátis ou Parceiro em Casa");
    expect(cabeNoGoogle(t)).toBe(true);
    expect(t).not.toMatch(/CLYON|parceiro grátis|grátis em casa/i);
  });

  it("/recolha-monos-cascais: o serviço («Recolha») e o par sem/com IVA, como Loures (d26)", () => {
    const t = tituloDaCidade(monos.name, "Cascais", monos.slug, "cascais");
    expect(t).toBe(`Monos em Cascais: Recolha desde ${RECOLHA_MINIMA_DOS_MOVEIS} € + IVA = ${MINIMO_COM_IVA}`);
    expect(cabeNoGoogle(t)).toBe(true);
  });
});

describe("d177 → d196) os títulos das mudanças: a palavra-chave primeiro, sem o valor", () => {
  // d196 (03-12-2026): «Mudanças em Almada: preço à hora e propostas» — o par do preço vai na descrição.
  it("as páginas das terras cabem, dizem a terra e não levam número nenhum", () => {
    for (const c of CIDADES_MUDANCAS) {
      const t = tituloDaMudanca(c.nome);
      expect(cabeNoGoogle(t), tituloCompleto(t)).toBe(true);
      expect(t.startsWith("Mudanças "), t).toBe(true);
      expect(t, t).toContain(c.nome);
      expect(t, t).not.toMatch(/€|[0-9]/);
    }
    expect(tituloDaMudanca("Almada")).toBe("Mudanças em Almada: preço à hora e propostas");
    expect(tituloDaMudanca("Monte Abraão")).toBe("Mudanças em Monte Abraão: preço à hora e propostas");
  });
});

describe("d177) /pequenas-mudancas: descrição até 155 e a terra no H1", () => {
  const pagina = ler("src/app/pequenas-mudancas/page.tsx");
  it("a descrição usa o preço sem o «compare parceiros» e a primeira frase cabe nos 155", () => {
    expect(pagina).toContain("precoDaMudancaNaDescricao(preco, { comparar: false })");
    const isento: PrecoPublicoDasMudancas = { tipo: "parceiros", parceiros: 1, desde: { semIvaCent: 4092, comIvaCent: 4092, isento: true } };
    for (const preco of [SEM_PARCEIROS, { tipo: "parceiros", parceiros: 3, desde: { semIvaCent: 4500, comIvaCent: 5535 } } as PrecoPublicoDasMudancas, isento]) {
      const primeira = `Pequenas mudanças em Lisboa, Margem Sul e Setúbal — um quarto, um estúdio, um T0/T1 — à hora, ${precoDaMudancaNaDescricao(preco, { comparar: false })}.`;
      expect(tamanho(primeira), primeira).toBeLessThanOrEqual(LIMITE_DA_DESCRICAO);
      expect(primeira).not.toMatch(/compare parceiros/);
    }
    // Sem a opção, o texto das outras páginas não muda.
    expect(precoDaMudancaNaDescricao(SEM_PARCEIROS)).toBe(precoDaMudancaNaDescricao(SEM_PARCEIROS, {}));
  });
  it("o H1 diz a terra", () => {
    expect(pagina).toContain('h1: "Pequenas mudanças em Lisboa e na Margem Sul"');
  });
});

describe("d177) os perfis com a preposição da terra", () => {
  it("«do Seixal», «da Amadora», «de Lisboa»", () => {
    expect(preposicaoDe("Seixal")).toBe("do");
    expect(preposicaoDe("Amadora")).toBe("da");
    expect(preposicaoDe("Lisboa")).toBe("de");
  });
  it("o perfil escreve a preposição pela terra, e não «km de » para todas", () => {
    const perfil = ler("src/app/profissionais/[slug]/page.tsx");
    expect(perfil).toContain("preposicaoDe(terraDaBase.nome)");
    expect(perfil).not.toContain("km de ` :");
  });
});

describe("d177) a cache aquece depois de cada publicação, sem rajadas nem segredos", () => {
  const wf = ".github/workflows/aquecer-cache.yml";
  it("o workflow corre no «success» da produção e chama o script", () => {
    expect(existsSync(join(process.cwd(), wf))).toBe(true);
    const y = ler(wf);
    expect(y).toMatch(/deployment_status/);
    expect(y).toMatch(/github\.event\.deployment_status\.state == 'success'/);
    expect(y).toMatch(/github\.event\.deployment\.environment == 'Production'/);
    expect(y).toContain("node scripts/aquecer-cache.mjs");
    expect(y).not.toMatch(/secrets\./);
  });
  it("o script pede um de cada vez, espaçado ≥ 1 s, com user-agent da CLYON, e pára num 403/429", () => {
    const s = ler("scripts/aquecer-cache.mjs");
    expect(s).toMatch(/Math\.max\(1000,/);
    expect(s).toMatch(/USER_AGENT = "CLYON-/);
    expect(s).toMatch(/403 \|\| r\.estado === 429/);
    expect(s).not.toMatch(/Promise\.all/);
  });
  it("lê as páginas do sitemap com prioridade ≥ 0,9, da maior para a menor", async () => {
    const { paginasDoSitemap } = await import("../../scripts/aquecer-cache.mjs");
    const xml = [
      "<urlset>",
      "<url><loc>https://clyon.pt/a</loc><priority>0.85</priority></url>",
      "<url><loc>https://clyon.pt</loc><priority>1</priority></url>",
      "<url><loc>https://clyon.pt/b</loc><priority>0.9</priority></url>",
      "<url><loc>https://clyon.pt/c</loc><lastmod>2026-12-01</lastmod><priority>0.98</priority></url>",
      "</urlset>",
    ].join("\r\n");
    expect(paginasDoSitemap(xml, 0.9).map((p: { loc: string }) => p.loc)).toEqual(["https://clyon.pt", "https://clyon.pt/c", "https://clyon.pt/b"]);
  });
});

describe("d177) o CSS de cada publicação fica fora do índice, mas aberto ao Google", () => {
  it("next.config: X-Robots-Tag noindex em /_next/static/:path*", () => {
    const c = ler("next.config.ts");
    const i = c.indexOf('source: "/_next/static/:path*"');
    expect(i).toBeGreaterThan(-1);
    expect(c.slice(i, i + 200)).toMatch(/X-Robots-Tag", value: "noindex/);
  });
  it("robots.txt não fecha /_next/static/ (o Google precisa do CSS para ver a página)", () => {
    expect(ler("src/app/robots.ts")).toMatch(/const ABERTO = \[[^\]]*"\/_next\/static\/"/);
  });
});
