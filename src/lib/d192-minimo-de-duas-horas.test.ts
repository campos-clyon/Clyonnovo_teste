import { describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MINIMO_DE_HORAS, MINIMO_DA_MUDANCA, MINIMO_DA_MUDANCA_DUAS_PESSOAS, MINIMO_DA_MUDANCA_EM_TEXTO } from "./tabela-das-mudancas";
import { MINIMO_DE_HORAS_FATURADAS, horasFaturadas } from "./horas-do-trabalho";
import { avisoDaBase, basePorExtenso } from "./base-do-preco";
import { tarifaCongeladaComOMinimoNovo } from "./acerto-d192-minimo-de-horas";

/*
 * d192 (02-12-2026, o CEO e o dono): as mudanças à hora passam de MÍNIMO 3
 * HORAS para MÍNIMO 2 HORAS, em todo o lado. A fonte é `MINIMO_DE_HORAS`; os
 * textos lêem-na. Os prazos de 3 horas (os escolhidos têm 3 h para responder,
 * o atrasado da Agenda, o envio ao cliente) não são este número.
 */

const RAIZ = join(__dirname, "..", "..");

/** Os comentários fora — só com a regra ancorada (ver tirar-comentarios-sem-comer-codigo). */
const semComentarios = (s: string) =>
  s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^[ \t]*\/\/.*$/gm, "");

/** «mínimo 3 horas», «mínimo de 3 h», «minimum 3 hours», «minimum de 3 heures», «mínimo 3 horas» (es). */
const MINIMO_DE_TRES_HORAS =
  /m[íi]nim[oau]m? (?:de |of )?(?:3|tr[êe]s|three|trois) ?(?:h(?![a-zà-ú])|horas?|hours?|heures?)/iu;

describe("d192 — o mínimo das mudanças à hora é de 2 horas", () => {
  it("a fonte diz 2, e o que dela deriva acompanha", () => {
    expect(MINIMO_DE_HORAS).toBe(2);
    expect(MINIMO_DE_HORAS_FATURADAS).toBe(MINIMO_DE_HORAS);
    expect(MINIMO_DA_MUDANCA_DUAS_PESSOAS).toBe(116); // d209: 2 × 58
    expect(MINIMO_DA_MUDANCA).toBe(130); // d209: 2 × 65
    expect(MINIMO_DA_MUDANCA_EM_TEXTO).toContain("mínimo 2 horas");
    // 1 h 30 min cobra-se como 2 h; 2 h 10 min como 2,25 h.
    expect(horasFaturadas(90)).toBe(2);
    expect(horasFaturadas(130)).toBe(2.25);
  });

  it("o aviso e a base por hora lêem a fonte", () => {
    expect(avisoDaBase("hora")).toContain("mínimo 2 horas");
    expect(basePorExtenso("hora")).toContain("mínimo de 2");
  });

  it("nenhum texto ao cliente ou ao parceiro diz «mínimo (de) 3 horas»", () => {
    const ficheiros = execSync("git ls-files src app-cliente", { cwd: RAIZ, encoding: "utf8" })
      .split(/\r?\n/)
      .filter((f) => /\.(tsx?|json|md)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.includes("node_modules"));
    expect(ficheiros.length).toBeGreaterThan(100);
    const fora: string[] = [];
    for (const f of ficheiros) {
      const texto = f.endsWith(".json") ? readFileSync(join(RAIZ, f), "utf8") : semComentarios(readFileSync(join(RAIZ, f), "utf8"));
      texto.split(/\r?\n/).forEach((linha, i) => {
        if (MINIMO_DE_TRES_HORAS.test(linha)) fora.push(`${f}:${i + 1} — ${linha.trim().slice(0, 100)}`);
      });
    }
    expect(fora).toEqual([]);
  });

  it("a regra apanha o mínimo de 3 horas, e não os prazos de 3 horas", () => {
    expect("Este valor é POR HORA (mínimo 3 horas).").toMatch(MINIMO_DE_TRES_HORAS);
    expect("com 3, minimum 3 hours.").toMatch(MINIMO_DE_TRES_HORAS);
    expect("minimum 3 heures").toMatch(MINIMO_DE_TRES_HORAS);
    expect("Os parceiros que escolher têm 3 horas para responder").not.toMatch(MINIMO_DE_TRES_HORAS);
    expect("mínimo 2 horas").not.toMatch(MINIMO_DE_TRES_HORAS);
  });

  it("o acerto dos registos só muda a tarifa congelada com 3 horas, e só o mínimo", () => {
    const t = { versao: 1, congeladaEm: "2026-12-01T10:00:00.000Z", precoHora2Cent: 4000, minimoHoras: 3, regras: {}, materiaisCent: {} };
    const novo = tarifaCongeladaComOMinimoNovo(JSON.stringify(t));
    expect(novo).not.toBeNull();
    expect(JSON.parse(novo!)).toEqual({ ...t, minimoHoras: 2 });
    expect(tarifaCongeladaComOMinimoNovo(JSON.stringify({ ...t, minimoHoras: 4 }))).toBeNull();
    expect(tarifaCongeladaComOMinimoNovo(JSON.stringify({ ...t, minimoHoras: 2 }))).toBeNull();
    expect(tarifaCongeladaComOMinimoNovo("não é json")).toBeNull();
    expect(tarifaCongeladaComOMinimoNovo(null)).toBeNull();
  });

  it("o acerto na base corre uma vez, poupa o que já foi feito e guarda a data da tarifa", () => {
    const db = readFileSync(join(RAIZ, "src/lib/db.ts"), "utf8");
    const i = db.indexOf("export async function acertarOMinimoDeHorasD192");
    expect(i).toBeGreaterThan(-1);
    const corpo = db.slice(i, db.indexOf("export async function resultadoDoAcertoD192"));
    expect(corpo).toContain("INSERT IGNORE INTO acertosDeDados");
    for (const guarda of ["confirmadoEm IS NULL", "pagoEm IS NULL", "pagamentoDeclaradoEm IS NULL", "horasMarcadasEm IS NULL", "horasConfirmadasEm IS NULL"]) {
      expect(corpo).toContain(guarda);
    }
    expect(corpo).toContain("actualizadoEm = actualizadoEm");
    expect(corpo).toContain("rollback");
  });
});
