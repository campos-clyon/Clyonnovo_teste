import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { artigosDasMudancasD198, GUIAS_D198 } from "./blog-mudancas-d198";
import { artigosPublicados } from "./artigos-do-blog";
import { artigosDoServico } from "./blog-zonas";
import { SEM_PARCEIROS, dizAHoraOuOMinimoDaReferencia, precoPublicoDosCandidatos, type PrecoPublicoDasMudancas } from "./preco-publico-das-mudancas";
import { calcularMudanca, desdeEmTexto } from "./calculadora-da-mudanca";

/**
 * OS QUATRO GUIAS DAS MUDANÇAS — d198 (o CEO e o dono, 03-12-2026).
 *
 * Guarda o que a ordem pediu: quatro artigos no ar e no hub das mudanças, cada um
 * com pelo menos 900 palavras, títulos nos 60 (com « | CLYON») e descrições nos
 * 155; os preços só pelas funções (a calculadora), com o IVA ao lado; ligações à
 * calculadora, a /mudancas-baratas, a /pequenas-mudancas e às cidades; e nada do
 * que não se promete — «verificados», «no próprio dia», contentores, big bags.
 */

const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

const TARIFA = {
  precoHora2: 60,
  precoHora3: 70,
  minimoHoras: 2,
  precoKm: 1,
  kmMinimo: 20,
  kmMaximo: 100,
  caixa: 2,
  cartaoMetro: 1.5,
  filmeRolo: 9,
  plasticoBolhaRolo: 12,
  aparecerNaLista: true,
};
const COM_LISTA: PrecoPublicoDasMudancas = precoPublicoDosCandidatos([
  {
    nome: "Exemplo",
    contaDeTeste: false,
    verificado: true,
    tarifa: TARIFA,
    notaMedia: null,
    avaliacoes: 0,
    isActive: true,
    estado: "aprovado",
    categorias: ["mudanca"],
    raioKm: 50,
    emiteFatura: true,
    emiteGuiaTransporte: false,
    guiaVerificadaEm: null,
  } as never,
]);

const texto = (a: { intro: string; sections: Array<{ title: string; paragraphs: string[]; bullets?: string[] }>; faq: Array<{ question: string; answer: string }> }) =>
  [a.intro, ...a.sections.flatMap((s) => [s.title, ...s.paragraphs, ...(s.bullets ?? [])]), ...a.faq.flatMap((f) => [f.question, f.answer])].join(" ");

const SLUGS = [
  "quanto-custa-uma-mudanca-em-almada-seixal-e-setubal",
  "mudanca-sem-elevador-tempo-e-preco",
  "quantas-horas-demora-uma-mudanca-t1-t2-t3",
  "preco-por-km-numa-mudanca",
];

describe("d198) os quatro guias das mudanças", () => {
  it("a lista de exemplo tem parceiros", () => {
    expect(COM_LISTA.tipo).toBe("parceiros");
  });

  it("estão no ar, no sitemap do blog e no hub das mudanças", () => {
    const publicados = artigosPublicados().map((a) => a.slug);
    const doHub = artigosDoServico("mudancas").map((a) => a.slug);
    for (const s of SLUGS) {
      expect(publicados, s).toContain(s);
      expect(doHub, s).toContain(s);
    }
    expect(Object.values(GUIAS_D198).map((g) => g.href)).toEqual(expect.arrayContaining(SLUGS.map((s) => `/blog/${s}`)));
  });

  for (const preco of [COM_LISTA, SEM_PARCEIROS]) {
    describe(preco.tipo, () => {
      const artigos = artigosDasMudancasD198(preco);

      it("pelo menos 900 palavras, título nos 60 e descrição nos 155", () => {
        for (const a of artigos) {
          const palavras = texto(a).split(/\s+/).filter(Boolean).length;
          expect(palavras, a.slug).toBeGreaterThanOrEqual(900);
          expect([...`${a.metaTitle ?? a.title} | CLYON`].length, a.slug).toBeLessThanOrEqual(60);
          expect(a.description.length, a.slug).toBeLessThanOrEqual(155);
          expect(a.description.length, a.slug).toBeGreaterThan(60);
        }
      });

      it("ligam à calculadora, às mudanças baratas, às pequenas mudanças e às cidades", () => {
        for (const a of artigos) {
          const t = texto(a);
          expect(t, a.slug).toContain("(/mudancas#calculadora)");
          expect(t, a.slug).toContain("(/mudancas-baratas)");
          expect(t, a.slug).toContain("(/pequenas-mudancas)");
          expect(t, a.slug).toMatch(/\(\/mudancas\/(almada|seixal|setubal|lisboa)\)/);
        }
      });

      it("o preço de cada casa é o da calculadora, com o IVA ao lado", () => {
        const r = calcularMudanca(preco, { tipologia: "T2" });
        const t2 = desdeEmTexto(r.total!.minimo, r.total!.maximo);
        for (const a of artigos.filter((x) => x.slug !== "mudanca-sem-elevador-tempo-e-preco")) expect(texto(a), a.slug).toContain(t2);
        for (const a of artigos) {
          for (const m of texto(a).matchAll(/\d+(?:,\d+)? € \+ IVA(?! \(|\/h| por hora \()/g)) expect.fail(`${a.slug}: «${m[0]}» sem o com IVA ao lado`);
        }
      });

      it("a referência só se diz como referência, e só com a lista vazia", () => {
        for (const a of artigos) {
          for (const f of texto(a).split(/(?<=[.!?;])\s+/)) {
            if (preco.tipo === "parceiros") expect(f, a.slug).not.toMatch(/na refer[êe]ncia/i);
            if (dizAHoraOuOMinimoDaReferencia(f, preco)) {
              expect(preco.tipo, f).toBe("referencia");
              expect(f).toMatch(/refer[êe]ncia/i);
            }
          }
        }
      });

      it("sem o que não se promete nem tempos de percurso", () => {
        for (const a of artigos) {
          const t = texto(a);
          expect(t, a.slug).not.toMatch(/verificad|próprio dia|contentor|big bag|a nossa equipa/i);
          expect(t, a.slug).not.toMatch(/\d+\s*(minutos|min\b)/i);
          for (const f of a.faq) expect(f.answer, a.slug).not.toMatch(/^Sim|^Pode fazer/);
        }
      });
    });
  }

  it("as cidades, /precos/mudancas e /mudancas-baratas ligam aos guias novos", () => {
    const cidade = ler("src/app/mudancas/[cidade]/page.tsx");
    expect(cidade).toContain("...guiasDaCidade(c),");
    expect(cidade).toContain('new Set(["almada", "seixal", "setubal"])');
    expect(cidade).toContain("GUIAS_DA_CIDADE.horas, GUIAS_DA_CIDADE.semElevador");
    expect(ler("src/app/precos/mudancas/page.tsx")).toContain("GUIAS_D198.km,");
    expect(ler("src/app/mudancas-baratas/page.tsx")).toContain("[GUIAS_D198.horas, GUIAS_D198.semElevador, GUIAS_D198.km]");
  });
});
