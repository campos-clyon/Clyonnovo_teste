import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AVISO_DA_CALCULADORA,
  BOTAO_DA_CALCULADORA,
  CASAS_DA_CALCULADORA,
  calcularMudanca,
  desdeEmTexto,
  horaDaEquipa,
} from "./calculadora-da-mudanca";
import {
  HORAS_COM_DUAS_PESSOAS,
  HORAS_COM_TRES_PESSOAS,
  MINIMO_DE_HORAS,
  desdeDaMudanca,
  TIPOLOGIAS,
  intervaloDeHoras,
  pessoasParaACasa,
  precoPorHoraDaEquipa,
} from "./tabela-das-mudancas";
import { TAXA_IVA } from "./taxas-plataforma";
import { HORA_DE_REFERENCIA, SEM_PARCEIROS, type PrecoPublicoDasMudancas } from "./preco-publico-das-mudancas";
import { PEDIR_MUDANCA } from "./tipos-de-mudanca";

/*
 * d196b (03-12-2026): a calculadora das mudanças diz as horas da tabela e o preço
 * público, nada mais. Nenhum número escrito aqui: tudo sai da tabela e do preço.
 */

// Uma lista de parceiros feita dos próprios valores da tabela — 2 pessoas e 3 pessoas.
const desde = { semIvaCent: desdeDaMudanca(SEM_PARCEIROS).semIvaCent, comIvaCent: desdeDaMudanca(SEM_PARCEIROS).comIvaCent };
const COM_PARCEIROS: PrecoPublicoDasMudancas = { tipo: "parceiros", parceiros: 1, desde, desde3: HORA_DE_REFERENCIA };
const SO_COM_2: PrecoPublicoDasMudancas = { tipo: "parceiros", parceiros: 1, desde };

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const COMPONENTE = ler("src/components/mudancas/CalculadoraDaMudanca.tsx");
const LIB = ler("src/lib/calculadora-da-mudanca.ts");

describe("calculadora da mudança — as contas são as da tabela", () => {
  for (const t of TIPOLOGIAS) {
    for (const pedidas of [2, 3] as const) {
      it(`${t} com ${pedidas} pessoas: horas da tabela × preço da hora`, () => {
        for (const preco of [COM_PARCEIROS, SEM_PARCEIROS]) {
          const r = calcularMudanca(preco, { tipologia: t, pessoas: pedidas });
          const pessoas = pessoasParaACasa(t, pedidas);
          expect(r.pessoas).toBe(pessoas);
          expect(r.horas).toEqual(intervaloDeHoras(t, false, pessoas, MINIMO_DE_HORAS));
          const tabela = (pessoas === 2 ? HORAS_COM_DUAS_PESSOAS[t] : null) ?? HORAS_COM_TRES_PESSOAS[t];
          expect(r.horas[0]).toBe(Math.max(MINIMO_DE_HORAS, tabela[0]));
          expect(r.horas[1]).toBe(Math.max(MINIMO_DE_HORAS, tabela[1]));
          const hora = horaDaEquipa(preco, pessoas)!;
          expect(r.porHora).toEqual(hora);
          expect(r.total!.minimo.semIvaCent).toBe(Math.round(r.horas[0] * hora.semIvaCent));
          expect(r.total!.maximo.comIvaCent).toBe(Math.round(r.horas[1] * hora.comIvaCent));
        }
      });
    }
  }

  it("com a lista vazia, a hora é a da referência da equipa, com o IVA", () => {
    for (const p of [2, 3] as const) {
      const h = horaDaEquipa(SEM_PARCEIROS, p)!;
      expect(h.semIvaCent).toBe(Math.round(precoPorHoraDaEquipa(p) * 100));
      expect(h.comIvaCent).toBe(Math.round(h.semIvaCent * (1 + TAXA_IVA)));
    }
    expect(horaDaEquipa(SEM_PARCEIROS, 2)).toEqual({ semIvaCent: desde.semIvaCent, comIvaCent: desde.comIvaCent });
  });

  it("com parceiros, 2 pessoas é o «desde» e 3 pessoas o «desde3»", () => {
    expect(horaDaEquipa(COM_PARCEIROS, 2)).toEqual(desde);
    expect(horaDaEquipa(COM_PARCEIROS, 3)).toEqual(HORA_DE_REFERENCIA);
    // Sem preço com 3 pessoas na lista: sem número inventado.
    const r = calcularMudanca(SO_COM_2, { tipologia: "T3" });
    expect(r.porHora).toBeNull();
    expect(r.total).toBeNull();
  });

  it("«alguns móveis» estima o mínimo publicado", () => {
    const r = calcularMudanca(COM_PARCEIROS, { tipologia: "itens" });
    expect(r.horas).toEqual([MINIMO_DE_HORAS, MINIMO_DE_HORAS]);
  });

  it("o mínimo dos parceiros da lista, se for maior, sobe as horas", () => {
    const de = MINIMO_DE_HORAS + 1;
    const r = calcularMudanca({ ...COM_PARCEIROS, minimoHoras: { de, ate: de } }, { tipologia: "itens" });
    expect(r.horas).toEqual([de, de]);
  });

  it("andares sem elevador não mudam as horas: a tabela não tem essa regra (diz-se a frase)", () => {
    const sem = calcularMudanca(COM_PARCEIROS, { tipologia: "T2" });
    const exemplo = calcularMudanca(COM_PARCEIROS, {
      tipologia: "T2",
      origem: { floor: 2, hasElevator: "no" },
      destino: { floor: 0, hasElevator: null },
    });
    expect(exemplo.andaresAPe).toBe(2);
    expect(exemplo.horas).toEqual(sem.horas);
    expect(exemplo.total).toEqual(sem.total);
    expect(calcularMudanca(COM_PARCEIROS, { tipologia: "T2", origem: { floor: 2, hasElevator: "yes" } }).andaresAPe).toBe(0);
  });

  it("o sem IVA nunca sozinho; o isento diz-se pelo total", () => {
    const r = calcularMudanca(COM_PARCEIROS, { tipologia: "T2" });
    expect(desdeEmTexto(r.total!.minimo, r.total!.maximo)).toMatch(/^desde .+ € \+ IVA \(.+ € com IVA\)$/);
    expect(desdeEmTexto(r.porHora!)).toMatch(/^desde .+ € \+ IVA \(.+ € com IVA\)$/);
    const isento = { ...desde, isento: true };
    expect(desdeEmTexto(isento)).not.toContain("+ IVA");
    expect(desdeEmTexto(isento)).toContain("IVA incluído");
  });

  it("as casas são as da tabela, pela ordem dela", () => {
    expect(CASAS_DA_CALCULADORA.map((c) => c.id)).toEqual([...TIPOLOGIAS]);
  });
});

describe("calculadora da mudança — o que diz e onde está", () => {
  it("diz que é estimativa, «parceiros aprovados», e o botão vai ao simulador das mudanças", () => {
    expect(AVISO_DA_CALCULADORA).toContain("estimativa");
    expect(AVISO_DA_CALCULADORA).toContain("parceiros aprovados");
    expect(BOTAO_DA_CALCULADORA).toBe("Pedir propostas grátis");
    expect(PEDIR_MUDANCA).toBe("/simulador?servico=mudanca");
    expect(COMPONENTE).toContain("href={PEDIR_MUDANCA}");
  });

  it("sem «verificados», sem «próprio dia», sem outra Offer", () => {
    for (const s of [COMPONENTE, LIB]) {
      expect(s).not.toMatch(/verificad/i);
      expect(s).not.toMatch(/pr[óo]prio dia/i);
      expect(s).not.toMatch(/"@type":\s*"Offer"|Offer"/);
    }
  });

  it("nenhum preço escrito à mão no componente nem na lib", () => {
    for (const s of [COMPONENTE, LIB]) {
      const semComentarios = s.replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/^\s*\/\/.*$/gm, "");
      expect(semComentarios).not.toMatch(/\d+(,\d+)?\s*€/);
      expect(semComentarios).not.toMatch(/\d+\s*(h|horas)\b/);
    }
  });

  it("está nas cinco páginas", () => {
    for (const p of [
      "src/app/mudancas/page.tsx",
      "src/app/mudancas/[cidade]/page.tsx",
      "src/app/mudancas-baratas/page.tsx",
      "src/app/precos/mudancas/page.tsx",
    ]) {
      expect(ler(p)).toContain("<CalculadoraDaMudanca preco={preco} />");
    }
    expect(ler("src/app/pequenas-mudancas/page.tsx")).toMatch(/<PaginaDeTipoDeMudanca\s+calculadora\b/);
    expect(ler("src/components/mudancas/PaginaDeTipoDeMudanca.tsx")).toContain("{calculadora && <CalculadoraDaMudanca preco={preco} />}");
  });
});
