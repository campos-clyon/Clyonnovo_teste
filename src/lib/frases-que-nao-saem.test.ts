import { describe, expect, it } from "vitest";
import { motivoParaBloquear } from "./frases-que-nao-saem";

/**
 * AS FRASES QUE NÃO SAEM — a guarda que ficou quando as lições da Vitória
 * saíram (d213, 04-12-2026). Os casos da d154 (29-11-2026): números que
 * existem noutros preços, ditos onde não valem. Os outros casos da guarda
 * estão em a-vitoria-aprende.test.ts, a-vitoria-depois-da-d60.test.ts e
 * d85-a-vitoria-diz-que-e-automatica.test.ts.
 */
describe("frases-que-nao-saem — a guarda das respostas da Vitória", () => {
  it("os números que existem noutros preços, ditos onde não valem: a faixa antiga dos móveis e a visita paga", () => {
    expect(motivoParaBloquear("A recolha de móveis custa entre 40 € e 120 € sem IVA.")).toMatch(/faixa antiga dos móveis/);
    expect(motivoParaBloquear("A recolha de móveis custa 40 – 120 € + IVA.")).toMatch(/faixa antiga dos móveis/);
    expect(motivoParaBloquear("Se preferir uma visita presencial para orçamento, a deslocação tem um custo de 30,00 €.")).toMatch(/visita/);
    // As mesmas peças, ditas onde valem, passam.
    expect(motivoParaBloquear("Peça média 30 € + IVA (36,90 € com IVA); recolha mínima 60 € + IVA (73,80 € com IVA).")).toBeNull();
    expect(motivoParaBloquear("A visita ao local só acontece se o parceiro a propuser.")).toBeNull();
  });

  it("um preço de antes da d60 não volta (a peça grande sem a primeira a 65 €)", () => {
    expect(motivoParaBloquear("Um sofá conta como peça grande: 50 € + IVA (61,50 € com IVA).")).not.toBeNull();
  });

  it("vazio passa; os motivos já não falam de lições", () => {
    expect(motivoParaBloquear("")).toBeNull();
    for (const t of ["Fica em 37 € no total.", "A taxa é de 15 %.", "Um sofá conta como peça grande: 50 € + IVA (61,50 € com IVA)."]) {
      expect(motivoParaBloquear(t)).not.toMatch(/lição|lições/i);
    }
  });
});
