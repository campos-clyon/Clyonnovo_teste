import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AJUDA_DO_RAIO,
  MENSAGEM_DO_RAIO,
  RAIO_MAXIMO_KM,
  RAIO_MINIMO_KM,
  RAIO_POR_OMISSAO_KM,
  RAIO_RECOMENDADO_KM,
  raioDentroDosLimites,
  raioValido,
  validarInscricao,
} from "./inscricao-profissional";
import { validarEdicao } from "./edicao-profissional";
import { ONDE_O_RAIO_ESTA_FORA, raioAcertado } from "./raio-entre-limites";
import { DEPOIS_DO_MODELO } from "./relogio-dos-testes";

/**
 * d150 (29-11-2026): o raio de cada parceiro vai de 60 a 500 km, e o
 * recomendado (e o de uma conta nova) é 100. Uma fonte só, em
 * `inscricao-profissional.ts`; ninguém escreve 1 ou 30 à mão de novo.
 */
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const semComentarios = (s: string) =>
  s
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "")
    .replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");

describe("os números do raio", () => {
  it("mínimo 60, máximo 500, recomendado 100 — e a conta nova nasce no recomendado", () => {
    expect([RAIO_MINIMO_KM, RAIO_MAXIMO_KM, RAIO_RECOMENDADO_KM]).toEqual([60, 500, 100]);
    expect(RAIO_POR_OMISSAO_KM).toBe(RAIO_RECOMENDADO_KM);
    expect(MENSAGEM_DO_RAIO).toBe("O raio vai de 60 a 500 km.");
    expect(AJUDA_DO_RAIO).toBe("Recomendado: 100 km");
  });

  it("valida e acerta nos limites", () => {
    expect(raioValido(59)).toBe(false);
    expect(raioValido("60")).toBe(true);
    expect(raioValido(500)).toBe(true);
    expect(raioValido(501)).toBe(false);
    expect(raioValido("")).toBe(false);
    expect(raioDentroDosLimites(10)).toBe(60);
    expect(raioDentroDosLimites("900")).toBe(500);
    expect(raioDentroDosLimites("abc")).toBeNull();
  });
});

describe("a inscrição e a edição recusam fora de 60–500, com a mesma frase", () => {
  const inscricao = {
    nome: "Recolhas Exemplo Lda",
    email: "exemplo@exemplo.pt",
    telefone: "912345678",
    cidade: "Almada",
    categorias: ["recolha"],
    tipoVeiculo: "",
  };
  const doRaio = (r: { ok: boolean; erros?: { campo: string; mensagem: string }[] }) =>
    r.ok ? undefined : r.erros?.find((e) => e.campo === "raioKm")?.mensagem;

  it("inscrição", () => {
    expect(doRaio(validarInscricao({ ...inscricao, raioKm: 30 }, DEPOIS_DO_MODELO) as never)).toBe(MENSAGEM_DO_RAIO);
    expect(doRaio(validarInscricao({ ...inscricao, raioKm: 501 }, DEPOIS_DO_MODELO) as never)).toBe(MENSAGEM_DO_RAIO);
    expect(doRaio(validarInscricao({ ...inscricao, raioKm: 60 }, DEPOIS_DO_MODELO) as never)).toBeUndefined();
    expect(doRaio(validarInscricao({ ...inscricao, raioKm: "500" }, DEPOIS_DO_MODELO) as never)).toBeUndefined();
  });

  it("edição (painel e backoffice)", () => {
    expect(doRaio(validarEdicao({ raioKm: 1 }) as never)).toBe(MENSAGEM_DO_RAIO);
    expect(doRaio(validarEdicao({ raioKm: 30 }) as never)).toBe(MENSAGEM_DO_RAIO);
    expect(validarEdicao({ raioKm: 60 }).ok).toBe(true);
    expect(validarEdicao({ raioKm: 500 }).ok).toBe(true);
  });
});

describe("os parceiros que já existiam entram nos limites", () => {
  it("nulo ou abaixo sobe para 60; acima desce para 500; o resto fica", () => {
    expect(raioAcertado(null)).toBe(60);
    expect(raioAcertado(30)).toBe(60);
    expect(raioAcertado("1")).toBe(60);
    expect(raioAcertado(650)).toBe(500);
    expect(raioAcertado(125)).toBe(125);
  });

  it("só toca nos de fora, nunca na conta da CLYON nem nas apagadas, e corre ao arrancar com cópia antes", () => {
    expect(ONDE_O_RAIO_ESTA_FORA).toMatch(/raioKm IS NULL OR raioKm < 60 OR raioKm > 500/);
    expect(ONDE_O_RAIO_ESTA_FORA).toContain("isClyon = 0");
    expect(ONDE_O_RAIO_ESTA_FORA).toContain("'apagado'");
    const migracao = semComentarios(ler("src/lib/raio-entre-limites.ts"));
    expect(migracao).not.toMatch(/\bDELETE\b|\bDROP\b|TRUNCATE/i);
    expect(migracao.indexOf("INSERT IGNORE")).toBeGreaterThan(-1);
    expect(migracao.indexOf("INSERT IGNORE")).toBeLessThan(migracao.indexOf("UPDATE providers"));
    expect(semComentarios(ler("src/lib/db.ts"))).toMatch(/await acertarRaiosForaDosLimites\(/);
  });
});

describe("ninguém escreve o raio à mão", () => {
  // A fonte (inscricao-profissional.ts) define os números: vê-se no último teste.
  const FICHEIROS = [
    "src/lib/edicao-profissional.ts",
    "src/app/api/profissionais/perfil/route.ts",
    "src/app/api/profissionais/inscricao/route.ts",
    "src/app/api/admin/candidaturas/route.ts",
    "src/app/api/admin/profissionais/[id]/route.ts",
    "src/app/profissionais/InscricaoForm.tsx",
    "src/app/profissionais/painel/Perfil.tsx",
    "src/components/admin/AdminProfissionaisPanel.tsx",
  ];

  it.each(FICHEIROS)("%s não tem 1, 30 (nem outro número) escrito como raio", (f) => {
    const codigo = semComentarios(ler(f));
    // `raioKm ?? 30`, `raioKm: "30"`, `: 30` ao lado do raio, `RAIO_MINIMO_KM = 1`…
    expect(codigo).not.toMatch(/raio\w*\s*(\?\?|\|\||:|=)\s*["'`]?\d+["'`]?\s*[,;)\n]/i);
    expect(codigo).not.toMatch(/raio\w*\s*!=\s*null\s*\?[^:\n]*:\s*\d+/i);
    // Os limites do campo lêem as constantes.
    expect(codigo).not.toMatch(/\b(min|max)=\{\s*\d+\s*\}[^\n]*\n[^\n]*(raio|RAIO)/);
  });

  it("os campos onde se escolhe o raio usam o mínimo, o máximo e mostram o recomendado", () => {
    const form = semComentarios(ler("src/app/profissionais/InscricaoForm.tsx"));
    expect(form).toContain("min={RAIO_MINIMO_KM}");
    expect(form).toContain("max={RAIO_MAXIMO_KM}");
    expect(form).toContain("AJUDA_DO_RAIO");
    expect(form).toContain("String(RAIO_POR_OMISSAO_KM)");
    const perfil = semComentarios(ler("src/app/profissionais/painel/Perfil.tsx"));
    expect(perfil).toContain("min={RAIO_MINIMO_KM}");
    expect(perfil).toContain("max={RAIO_MAXIMO_KM}");
    expect(perfil).toContain("{AJUDA_DO_RAIO}");
  });

  it("o GET do perfil devolve os limites para a app Pro", () => {
    const rota = semComentarios(ler("src/app/api/profissionais/perfil/route.ts"));
    expect(rota).toMatch(/raioMinimoKm:\s*RAIO_MINIMO_KM/);
    expect(rota).toMatch(/raioMaximoKm:\s*RAIO_MAXIMO_KM/);
    expect(rota).toMatch(/raioRecomendadoKm:\s*RAIO_RECOMENDADO_KM/);
    expect(rota).toMatch(/raioKm:\s*p\.raioKm != null \? Number\(p\.raioKm\) : RAIO_POR_OMISSAO_KM/);
  });

  it("a fonte define os números uma vez", () => {
    const fonte = semComentarios(ler("src/lib/inscricao-profissional.ts"));
    expect(fonte).toMatch(/RAIO_MINIMO_KM\s*=\s*60;/);
    expect(fonte).toMatch(/RAIO_MAXIMO_KM\s*=\s*500;/);
    expect(fonte).toMatch(/RAIO_RECOMENDADO_KM\s*=\s*100;/);
    expect(fonte).toMatch(/RAIO_POR_OMISSAO_KM\s*=\s*RAIO_RECOMENDADO_KM;/);
  });
});
