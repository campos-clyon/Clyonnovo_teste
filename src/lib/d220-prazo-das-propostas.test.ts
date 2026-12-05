import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { HORAS_DAS_PROPOSTAS, PRAZO_DAS_PROPOSTAS } from "./prazo-das-propostas";
import { PRAZO_DE_RESPOSTA } from "./seo-data";
import { AINDA_SEM_PROPOSTAS, PROMESSA_DO_PRAZO, PROPOSTAS_EM_ATE } from "./promessas-publicas";
import { HORAS_DA_PRIMEIRA_PROPOSTA, MINUTOS_DE_QUEM_E_FORTE } from "./cobertura-por-concelho";
import { catalogoDaApp } from "./catalogo-da-app";

/**
 * O PRAZO DAS PROPOSTAS — d220 (dono e CEO, 05-12-2026): «menos de 2 horas»
 * em todo o lado ao mesmo tempo. Um número só (`prazo-das-propostas.ts`); este
 * teste chumba um prazo escrito à mão em qualquer ficheiro do site, do
 * backoffice, da Vitória ou das apps.
 */

const RAIZ = process.cwd();
const PASTAS = ["src", "app-pro/src", "app-cliente/src"];

function ficheiros(pasta: string): string[] {
  const fora: string[] = [];
  for (const nome of readdirSync(pasta)) {
    const c = join(pasta, nome);
    if (nome === "node_modules" || nome.startsWith(".")) continue;
    if (statSync(c).isDirectory()) fora.push(...ficheiros(c));
    else if (/\.(tsx?|json)$/.test(nome) && !/\.test\.tsx?$/.test(nome)) fora.push(c);
  }
  return fora;
}

/** Tira os comentários de bloco ancorados ao princípio da linha e os «//» de linha inteira. */
function semComentarios(s: string): string {
  return s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^[ \t]*\/\/.*$/gm, "");
}

/** As maneiras de escrever a promessa com um número à mão. */
const PROMESSA_A_MAO = [
  /menos de \d+ ?(h|horas)\b/i,
  /propostas (grátis )?em \d+ ?(h|horas)\b/i,
  /or[çc]amento (gratuito )?em \d+ ?(h|horas)\b/i,
  /quotes in \d+ ?h\b/i,
  /(under|less than|within) \d+ hours/i,
  /moins de \d+ heures/i,
];

describe("d220 — o prazo das propostas é um número só", () => {
  it("menos de 2 horas, e os nomes antigos apontam para o mesmo", () => {
    expect(HORAS_DAS_PROPOSTAS).toBe(2);
    expect(PRAZO_DAS_PROPOSTAS.porExtenso).toBe("2 horas");
    expect(PRAZO_DAS_PROPOSTAS.curto).toBe("<2h");
    expect(PRAZO_DAS_PROPOSTAS.frase).toBe("Propostas em menos de 2 horas");
    expect(PRAZO_DE_RESPOSTA).toBe(PRAZO_DAS_PROPOSTAS);
    expect(PROPOSTAS_EM_ATE).toBe("em menos de 2 horas");
    expect(PROMESSA_DO_PRAZO).toContain("Propostas em menos de 2 horas");
    expect(PROMESSA_DO_PRAZO).not.toMatch(/próprio dia|mesmo dia/i);
    expect(AINDA_SEM_PROPOSTAS).toContain("2 horas");
  });

  it("as apps recebem a promessa do servidor (sem texto próprio)", () => {
    expect(JSON.stringify(catalogoDaApp())).toContain("em menos de 2 horas");
  });

  it("o backoffice mede a 1.ª proposta contra o mesmo prazo; a régua de quem é forte é outra coisa", () => {
    expect(HORAS_DA_PRIMEIRA_PROPOSTA).toBe(HORAS_DAS_PROPOSTAS);
    expect(MINUTOS_DE_QUEM_E_FORTE).toBe(6 * 60);
  });

  it("nenhum ficheiro escreve o prazo à mão (as traduções fixas só com o número de hoje)", () => {
    const achados: string[] = [];
    for (const pasta of PASTAS) {
      for (const f of ficheiros(join(RAIZ, pasta))) {
        const rel = relative(RAIZ, f).replace(/\\/g, "/");
        if (rel === "src/lib/prazo-das-propostas.ts") continue;
        const texto = semComentarios(readFileSync(f, "utf8"));
        for (const re of PROMESSA_A_MAO) {
          const g = new RegExp(re.source, "gi");
          for (const m of texto.matchAll(g)) {
            const n = Number((m[0].match(/\d+/) ?? ["0"])[0]);
            // Outros prazos que não são este: o levantamento da carteira (tratado em menos de 24 h) e uma avaliação.
            const antes = texto.slice(Math.max(0, (m.index ?? 0) - 120), (m.index ?? 0));
            if (/levantamento|transfer|tratamos|tratado|arrived/i.test(antes)) continue;
            // As traduções fixas da Vitória são chaves de texto: têm o número, mas só o de hoje.
            if (rel.endsWith("traducoes-fixas-da-vitoria.json") && n === HORAS_DAS_PROPOSTAS) continue;
            achados.push(`${rel}: «${m[0]}»`);
          }
        }
      }
    }
    expect(achados).toEqual([]);
  });

  it("o teste apanha mesmo um prazo à mão", () => {
    const amostra = semComentarios('const x = "Propostas em menos de 6 horas";\n// em menos de 6 horas (comentário)\n');
    expect(PROMESSA_A_MAO.some((re) => re.test(amostra))).toBe(true);
    expect(amostra).not.toContain("comentário");
  });
});
