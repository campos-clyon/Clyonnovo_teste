import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * «EMPRESA PARCEIRA DA CLYON» SÓ NOS TERMOS E NA PRIVACIDADE — d162 (CEO e dono,
 * 30-11-2026: «De todo o lado»).
 *
 * A frase saiu dos ecrãs, das mensagens, dos emails, da Vitória, da app CLYON Pro
 * e das páginas em inglês: ao cliente diz-se só que a fatura do trabalho é passada
 * pelo parceiro, e que há a fatura da taxa da plataforma. Os Termos e a
 * Privacidade mudam na ordem da facturação, à parte. O backoffice (com o nome
 * real) fica de fora.
 *
 * Lê o código sem os comentários (os comentários contam a história e podem
 * citá-la) e chumba se a frase voltar a um texto visível.
 */

const RAIZ = join(__dirname, "..", "..");

const FORA = [
  /^src\/app\/termos\//,
  /^src\/app\/privacidade\//,
  /^src\/components\/admin\//,
  /^src\/app\/admin\//,
  /^src\/app\/api\/admin\//,
  /\.test\.tsx?$/,
  // A constante vive aqui para os Termos e a Privacidade (ver o teste de baixo).
  /^src\/lib\/identificacao-legal\.ts$/,
];

function ficheiros(): string[] {
  const todos = execFileSync("git", ["ls-files", "src", "app-pro/src"], { cwd: RAIZ, encoding: "utf8" })
    .split(/\r?\n/)
    .filter((f) => /\.(tsx?|json|mjs)$/.test(f));
  return todos.filter((f) => !FORA.some((r) => r.test(f)));
}

/** Tira só os comentários de bloco que começam a linha e os de linha inteira (sem comer `image/*`). */
function semComentarios(s: string): string {
  return s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^[ \t]*\/\/.*$/gm, "");
}

const PROIBIDAS = [
  /empresa parceira da CLYON/i,
  /parceira da CLYON/i,
  /CLYON's partner company/i,
  /entreprise partenaire de CLYON/i,
  /empresa colaboradora de CLYON/i,
  /\bEMPRESA_PARCEIRA_AO_PUBLICO\b/,
  /\bEMPRESA_PARCEIRA_EM_INGLES\b/,
];

describe("d162 — «empresa parceira da CLYON» só nos Termos e na Privacidade", () => {
  const lista = ficheiros();

  it("lê os ficheiros que importam (o painel, a app Pro, a Vitória, o /en)", () => {
    for (const f of [
      "src/app/profissionais/painel/PainelDoProfissional.tsx",
      "app-pro/src/app/(app)/conta.tsx",
      "src/lib/voz-da-vitoria.ts",
      "src/app/en/[pagina]/page.tsx",
      "src/lib/traducoes-fixas-da-vitoria.json",
    ]) {
      expect(lista, f).toContain(f);
    }
  });

  it("nenhum texto visível fora dos Termos e da Privacidade diz quem emite a fatura da taxa", () => {
    const achados: string[] = [];
    for (const f of lista) {
      const s = semComentarios(readFileSync(join(RAIZ, f), "utf8"));
      for (const r of PROIBIDAS) if (r.test(s)) achados.push(`${f}: ${r}`);
    }
    expect(achados).toEqual([]);
  });

  it("a constante só a importam os Termos e a Privacidade", () => {
    const quem = execFileSync("git", ["grep", "-l", "EMPRESA_PARCEIRA_AO_PUBLICO", "--", "src", "app-pro/src"], {
      cwd: RAIZ,
      encoding: "utf8",
    })
      .split(/\r?\n/)
      .filter(Boolean)
      .filter((f) => !/\.test\.tsx?$/.test(f));
    expect(quem.sort()).toEqual(["src/app/privacidade/page.tsx", "src/app/termos/page.tsx", "src/lib/identificacao-legal.ts"]);
  });

  it("o rodapé do painel e o da app CLYON Pro dizem o mesmo", () => {
    const frase = /A CLYON liga clientes a profissionais independentes\. Quem executa o trabalho e passa a fatura é o\s+profissional\./;
    expect(readFileSync(join(RAIZ, "src/app/profissionais/painel/PainelDoProfissional.tsx"), "utf8")).toMatch(frase);
    expect(readFileSync(join(RAIZ, "app-pro/src/app/(app)/conta.tsx"), "utf8")).toMatch(frase);
  });
});
