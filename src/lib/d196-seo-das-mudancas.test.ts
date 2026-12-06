import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sitemap from "@/app/sitemap";
import { CIDADES_MUDANCAS, getAllCidadeSlugs, getCidadeMudancaBySlug } from "./mudancas-cidades";
import { MUDANCAS_BARATAS, PAGINAS_DE_TIPO_DE_MUDANCA, ZONAS_DAS_MUDANCAS } from "./tipos-de-mudanca";
import { ACTUALIZADO_EM } from "./datas-das-paginas";
import { cabeNoGoogle, tituloCompleto, tituloDaMudanca } from "./titulos-seo";

/**
 * O SEO DAS MUDANÇAS — d196 (03-12-2026, CEO e dono: «top 10 nas mudanças»).
 *
 * As 23 páginas de cidade eram o mesmo molde com o nome trocado (54–62 % de frases
 * iguais), o hub e /mudancas/lisboa disputavam «mudanças lisboa», e não havia página
 * para «mudanças baratas». Isto guarda o que se fez: o texto próprio das oito cidades
 * principais (só factos, sem tempos, distâncias, taxas nem testemunhos), um parágrafo
 * nas outras, os títulos com a palavra-chave primeiro e sem o valor, /mudancas-baratas
 * fora do redireccionamento das cidades, e as ligações por zona no rodapé e na inicial.
 */

const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const OITO = ["lisboa", "almada", "seixal", "setubal", "cascais", "sintra", "oeiras", "amadora"];

const palavras = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

function textoProprio(slug: string): string {
  const c = getCidadeMudancaBySlug(slug)!;
  return [
    c.intro ?? "",
    ...(c.textoLocal ?? []),
    ...(c.guiaLocal ?? []).flatMap((s) => [s.titulo, ...s.paragrafos]),
  ].join(" ");
}

function seisGramas(t: string): Set<string> {
  const p = palavras(t);
  const s = new Set<string>();
  for (let i = 0; i + 6 <= p.length; i++) s.add(p.slice(i, i + 6).join(" "));
  return s;
}

describe("d196) as oito cidades principais têm texto seu", () => {
  it("abertura, guia com acessos e estacionamento, freguesias, e pelo menos 250 palavras próprias", () => {
    for (const slug of OITO) {
      const c = getCidadeMudancaBySlug(slug)!;
      expect(c.intro, slug).toBeTruthy();
      expect(c.guiaLocal?.length ?? 0, slug).toBeGreaterThanOrEqual(3);
      expect(c.freguesias?.length ?? 0, slug).toBeGreaterThanOrEqual(4);
      expect(palavras(textoProprio(slug)).length, slug).toBeGreaterThanOrEqual(250);
      // A autorização para ocupar a via pública é da câmara do concelho.
      expect(textoProprio(slug), slug).toMatch(/Câmara Municipal d[aeo]s? /);
      expect(c.faqs.length, slug).toBeGreaterThanOrEqual(4);
    }
  });

  it("só factos: sem preços, tempos de viagem, distâncias nem promessas que não se fazem", () => {
    for (const c of CIDADES_MUDANCAS) {
      const t = [textoProprio(c.slug), ...c.faqs.flatMap((f) => [f.pergunta, f.resposta])].join(" ");
      expect(t, c.slug).not.toContain("€");
      expect(t, c.slug).not.toMatch(/\d+\s*(minutos|min\b|km\b)/i);
      expect(t, c.slug).not.toMatch(/próprio dia|contentor|big bag/i);
    }
  });

  it("os textos das oito não se repetem entre si (frases de 6 palavras, abaixo de 10 %)", () => {
    const g = OITO.map((s) => [s, seisGramas(textoProprio(s))] as const);
    const acima: string[] = [];
    for (let i = 0; i < g.length; i++) {
      for (let j = i + 1; j < g.length; j++) {
        let comum = 0;
        for (const x of g[i][1]) if (g[j][1].has(x)) comum++;
        const parte = comum / Math.min(g[i][1].size, g[j][1].size);
        if (parte >= 0.1) acima.push(`${g[i][0]} × ${g[j][0]}: ${parte.toFixed(2)}`);
      }
    }
    expect(acima).toEqual([]);
  });

  it("as outras cidades têm pelo menos um parágrafo seu", () => {
    for (const c of CIDADES_MUDANCAS) {
      expect((c.textoLocal?.length ?? 0) + (c.guiaLocal?.length ?? 0), c.slug).toBeGreaterThan(0);
    }
  });

  it("a página da cidade mostra a abertura, o guia e as freguesias, e liga aos guias e às mudanças baratas", () => {
    const P = ler("src/app/mudancas/[cidade]/page.tsx");
    expect(P).toContain("{c.intro ?? (");
    expect(P).toContain("(c.guiaLocal ?? []).map((seccao) => (");
    expect(P).toContain('c.freguesias.join("; ")');
    expect(P).toContain('href: "/mudancas-baratas"');
    expect(P).toContain("/blog/quanto-custa-uma-mudanca-em-lisboa");
    expect(P).toContain("/blog/mudanca-entre-lisboa-e-a-margem-sul");
    expect(P).toContain("image: `${SITE_URL}${IMAGEM_DE_PARTILHA.url}`");
  });
});

describe("d196) títulos, H1 e descrições sem canibalização", () => {
  it("as terras: «Mudanças em X: preço à hora e propostas», nos 60", () => {
    for (const c of CIDADES_MUDANCAS) {
      const t = tituloDaMudanca(c.nome);
      expect(cabeNoGoogle(t), tituloCompleto(t)).toBe(true);
      expect(t).toMatch(/^Mudanças (em|no|na|nos|nas) .+: preço à hora( e propostas)?$/);
    }
    expect(tituloDaMudanca("Lisboa")).toBe("Mudanças em Lisboa: preço à hora e propostas");
  });

  it("o hub é a empresa de mudanças da zona toda, e o H1 diz a zona", () => {
    const H = ler("src/app/mudancas/page.tsx");
    expect(cabeNoGoogle("Empresa de Mudanças Lisboa e Setúbal: preço à hora")).toBe(true);
    expect(H).toContain("Mudanças em Lisboa, Margem Sul e Setúbal\n              </h1>");
    expect(H).not.toContain("Mudanças Residenciais e Comerciais\n");
    expect(H).toContain('"@type": "OfferCatalog"');
    expect(H).toContain("image: `${SITE_URL}${IMAGEM_DE_PARTILHA.url}`");
  });

  it("os tipos: a palavra-chave primeiro, nos 60", () => {
    for (const [f, titulo] of [
      ["src/app/transporte-de-moveis/page.tsx", "Transporte de Móveis em Lisboa: sofá, cama, roupeiro"],
      ["src/app/pequenas-mudancas/page.tsx", "Pequenas Mudanças em Lisboa: estúdio, T0 e T1"],
      // d243 (06-12-2026): a página passou a responder «quanto custa».
      ["src/app/mudancas-baratas/page.tsx", "Mudanças Baratas em Lisboa: quanto custa"],
    ] as const) {
      expect(ler(f), f).toContain(`const titulo = "${titulo}";`);
      expect(cabeNoGoogle(titulo), tituloCompleto(titulo)).toBe(true);
    }
  });

  it("o hub responde ao seguro sem o prometer", () => {
    const H = ler("src/app/mudancas/page.tsx");
    expect(H).toContain("A CLYON não tem seguro próprio para as mudanças.");
    expect(H).toContain("responde pela execução e pelos danos");
  });
});

describe("d196) /mudancas-baratas", () => {
  it("é uma página, não uma cidade: o middleware deixa-a passar, e está no sitemap com data", async () => {
    expect(MUDANCAS_BARATAS.href).toBe("/mudancas-baratas");
    expect(PAGINAS_DE_TIPO_DE_MUDANCA).toContain("/mudancas-baratas");
    expect(ler("src/middleware.ts")).toContain("!PAGINAS_DE_TIPO_DE_MUDANCA.includes(nextUrl.pathname)");
    // d209 (04-12-2026): a tabela das mudanças desta página mudou de preço — a data acompanha.
    expect(ACTUALIZADO_EM["/mudancas-baratas"] >= "2026-12-03").toBe(true);
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/mudancas-baratas");
  }, 30_000);

  it("um H1, preços pelas funções públicas, sem nomear concorrentes nem prometer o mais barato", () => {
    const B = ler("src/app/mudancas-baratas/page.tsx");
    expect(B.match(/<h1[\s>]/g)?.length).toBe(1);
    expect(B).toContain("precoDaMudancaNaCabeca(preco)");
    expect(B).toContain("precoDaMudancaNaDescricao(preco, { comparar: false })");
    expect(B).toContain("MINIMO_DE_HORAS");
    expect(B).not.toMatch(/Fixando|Zaask|Habitissimo|OLX|mais barat[oa] do mercado|próprio dia|contentor|big bag/i);
    expect(B).toContain("dez euros à hora é fiável?");
  });
});

describe("d196) as mudanças por zona ligam todas as cidades", () => {
  it("o rodapé tem as cidades todas, escritas à mão iguais à fonte", () => {
    expect(new Set(ZONAS_DAS_MUDANCAS.map((z) => z.slug))).toEqual(new Set(getAllCidadeSlugs()));
    for (const z of ZONAS_DAS_MUDANCAS) expect(getCidadeMudancaBySlug(z.slug)?.nome, z.slug).toBe(z.nome);
    const F = ler("src/components/Footer.tsx");
    expect(F).toContain("{ZONAS_DAS_MUDANCAS.map((z) => (");
    expect(F).toContain("{MUDANCAS_BARATAS.titulo}");
  });

  it("a página inicial liga às cidades todas", () => {
    const I = ler("src/app/page.tsx");
    expect(I).toContain("Mudanças por zona");
    expect(I).toContain("{CIDADES_MUDANCAS.map((c) => (");
  });
});
