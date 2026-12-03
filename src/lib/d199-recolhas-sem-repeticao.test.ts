import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getAllCityServiceSlugs } from "./seo-data";
import { CIDADES_PRINCIPAIS_D199, RECOLHAS_POR_CIDADE, recolhasDaCidade, textoDoServicoNaCidade } from "./recolhas-por-cidade";

/**
 * AS RECOLHAS E OS ESVAZIAMENTOS POR CIDADE COM TEXTO PRÓPRIO — d199 (03-12-2026).
 *
 * O tratamento da d196 (mudanças) nas páginas do [...slug]: cada página de serviço
 * numa cidade tem texto seu, e as catorze cidades principais têm o texto da cidade
 * (casas, ruas, acessos), as freguesias com o nome oficial e perguntas suas.
 */

const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");

const palavras = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

function seisGramas(t: string): Set<string> {
  const p = palavras(t);
  const s = new Set<string>();
  for (let i = 0; i + 6 <= p.length; i++) s.add(p.slice(i, i + 6).join(" "));
  return s;
}

const NOMES: Record<string, string> = {
  lisboa: "Lisboa", almada: "Almada", seixal: "Seixal", setubal: "Setúbal", cascais: "Cascais", sintra: "Sintra",
  oeiras: "Oeiras", amadora: "Amadora", odivelas: "Odivelas", loures: "Loures", barreiro: "Barreiro", moita: "Moita",
  montijo: "Montijo", palmela: "Palmela",
};

/** O texto próprio de uma página, com o nome da terra neutralizado. */
function textoDaPagina(servico: string, cidade: string): string {
  const c = recolhasDaCidade(cidade);
  const s = textoDoServicoNaCidade(servico, cidade);
  const t = [c?.casasERuas ?? "", ...(s?.texto ?? []), ...(s?.faqs ?? []).flatMap((f) => [f.q, f.a])].join(" ");
  return NOMES[cidade] ? t.split(NOMES[cidade]).join("CIDADE") : t;
}

const PAGINAS = getAllCityServiceSlugs().map((p) => ({ servico: p.service.slug, cidade: p.city.slug, slug: p.slug[0] }));

describe("d199) cada página de recolhas e esvaziamentos por cidade tem texto seu", () => {
  it("todas as páginas geradas têm pelo menos um parágrafo próprio do serviço", () => {
    const sem = PAGINAS.filter((p) => !(textoDoServicoNaCidade(p.servico, p.cidade)?.texto.length));
    expect(sem.map((p) => p.slug)).toEqual([]);
  });

  it("as catorze principais: texto da cidade, freguesias oficiais, pelo menos 120 palavras próprias e uma pergunta sua por página", () => {
    for (const cidade of CIDADES_PRINCIPAIS_D199) {
      const c = recolhasDaCidade(cidade)!;
      expect(c?.casasERuas, cidade).toBeTruthy();
      expect(c.freguesias?.length ?? 0, cidade).toBeGreaterThanOrEqual(4);
      for (const p of PAGINAS.filter((x) => x.cidade === cidade)) {
        const s = textoDoServicoNaCidade(p.servico, cidade)!;
        expect(s.texto.length, p.slug).toBeGreaterThanOrEqual(2);
        expect((s.faqs ?? []).length, p.slug).toBeGreaterThanOrEqual(1);
        expect(palavras(textoDaPagina(p.servico, cidade)).length, p.slug).toBeGreaterThanOrEqual(120);
      }
    }
  });

  it("os textos próprios das principais não se repetem entre cidades do mesmo serviço (frases de 6 palavras, abaixo de 10 %)", () => {
    const acima: string[] = [];
    for (const servico of ["recolha-moveis", "recolha-monos", "recolha-entulho", "esvaziamento-casas"]) {
      const g = PAGINAS.filter((p) => p.servico === servico && (CIDADES_PRINCIPAIS_D199 as readonly string[]).includes(p.cidade))
        .map((p) => [p.slug, seisGramas(textoDaPagina(servico, p.cidade))] as const);
      for (let i = 0; i < g.length; i++) {
        for (let j = i + 1; j < g.length; j++) {
          let comum = 0;
          for (const x of g[i][1]) if (g[j][1].has(x)) comum++;
          const parte = comum / Math.min(g[i][1].size, g[j][1].size);
          if (parte >= 0.1) acima.push(`${g[i][0]} × ${g[j][0]}: ${parte.toFixed(2)}`);
        }
      }
    }
    expect(acima).toEqual([]);
  });

  it("cada página de serviço tem algo seu, mesmo partilhando o texto da cidade: o texto do serviço não se repete entre serviços", () => {
    for (const c of RECOLHAS_POR_CIDADE) {
      const textos = Object.entries(c.porServico).map(([sv, t]) => [sv, seisGramas(t!.texto.join(" "))] as const);
      for (let i = 0; i < textos.length; i++) {
        for (let j = i + 1; j < textos.length; j++) {
          let comum = 0;
          for (const x of textos[i][1]) if (textos[j][1].has(x)) comum++;
          expect(comum / Math.min(textos[i][1].size, textos[j][1].size), `${c.slug}: ${textos[i][0]} × ${textos[j][0]}`).toBeLessThan(0.2);
        }
      }
    }
  });

  it("só factos e as regras da casa: sem preços, tempos, distâncias, «próprio dia», contentores, big bags nem «verificados»", () => {
    for (const c of RECOLHAS_POR_CIDADE) {
      const t = [
        c.casasERuas ?? "",
        ...Object.values(c.porServico).flatMap((s) => [...s!.texto, ...(s!.faqs ?? []).flatMap((f) => [f.q, f.a])]),
      ].join(" ");
      expect(t, c.slug).not.toContain("€");
      expect(t, c.slug).not.toMatch(/\d+\s*(minutos|min\b|km\b|quil[óo]metros)/i);
      expect(t, c.slug).not.toMatch(/próprio dia|mesmo dia|contentor|big bag|verificad/i);
      // A CLYON não faz o trabalho: quem carrega e leva é o parceiro.
      expect(t, c.slug).not.toMatch(/\b(levamos|recolhemos|carregamos|desmontamos|a nossa equipa)\b/i);
    }
  });

  it("os tempos inventados saíram: o Montijo já não diz que a ponte liga «rapidamente» a Lisboa", () => {
    expect(ler("src/lib/city-content.ts")).not.toContain("ligar rapidamente a Lisboa");
  });

  it("a página mostra o texto próprio, as freguesias e as perguntas próprias primeiro, e tira o genérico nas principais", () => {
    const P = ler("src/app/[...slug]/page.tsx");
    expect(P).toContain("const textoProprio = textoDoServicoNaCidade(service.slug, city.slug);");
    expect(P).toContain("{service.name} {emTerra(city.name)}: o que saber antes de pedir");
    expect(P).toContain('{cidadeD199.freguesias.join("; ")}');
    expect(P).toContain("...(textoProprio?.faqs ?? []),");
    expect(P).toContain("comGuia ? todas.filter((f) => /^(Dá para|Que (outras )?zonas)/.test(f.q)) : todas;");
    expect(P).toContain('{temGuia ? "A Câmara, a doação ou um parceiro" : "Um serviço pensado para resolver de forma rápida e segura"}');
  });

});
