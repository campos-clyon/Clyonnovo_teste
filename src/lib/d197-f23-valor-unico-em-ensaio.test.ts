import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  LIMITE_DE_DISPERSAO_PROPOSTO,
  TECTO_DO_VALOR_UNICO_SOZINHO_COM_IVA,
  decidirOValorUnicoSozinho,
  dispersaoDasPropostas,
} from "./valor-unico-sozinho";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

describe("d197-F2.3 — o valor único sozinho, dentro da regra (só ensaio)", () => {
  it("a proposta do I&D: 25 % de dispersão, tecto de 500 € com IVA", () => {
    expect(LIMITE_DE_DISPERSAO_PROPOSTO).toBe(0.25);
    expect(TECTO_DO_VALOR_UNICO_SOZINHO_COM_IVA).toBe(500);
  });

  it("dispersão = (maior − menor) ÷ mediana", () => {
    expect(dispersaoDasPropostas([])).toBeNull();
    expect(dispersaoDasPropostas([100, 120])).toBeCloseTo(20 / 110);
    expect(dispersaoDasPropostas([125, 140, 150])).toBeCloseTo(25 / 140);
  });

  it("faria com 2+ propostas perto umas das outras, até 500 € com IVA", () => {
    const d = decidirOValorUnicoSozinho({ propostasSemIva: [125, 140, 150], aHora: false });
    expect(d).toMatchObject({ tipo: "faria", valorSemIva: 140 });
  });

  it("fica com uma pessoa: poucas propostas, à hora, fora da zona, acima de 500 €, muito afastadas", () => {
    expect(decidirOValorUnicoSozinho({ propostasSemIva: [140], aHora: false })).toMatchObject({ tipo: "pessoa", porque: "poucas_propostas" });
    expect(decidirOValorUnicoSozinho({ propostasSemIva: [140, 150], aHora: true })).toMatchObject({ porque: "a_hora" });
    expect(decidirOValorUnicoSozinho({ propostasSemIva: [140, 150], aHora: false, foraDaZona: true })).toMatchObject({ porque: "fora_da_zona" });
    expect(decidirOValorUnicoSozinho({ propostasSemIva: [400, 420], aHora: false })).toMatchObject({ porque: "acima_de_500" });
    expect(decidirOValorUnicoSozinho({ propostasSemIva: [100, 200], aHora: false })).toMatchObject({ porque: "dispersao" });
    // O limite muda se o dono decidir outro.
    expect(decidirOValorUnicoSozinho({ propostasSemIva: [100, 200], aHora: false, limiteDeDispersao: 1 })).toMatchObject({ tipo: "faria" });
  });

  it("na base só escreve no ensaio: nunca grava o valor único no pedido nem envia nada", () => {
    const base = semComentarios(ler("./valor-unico-sozinho-na-base.ts"));
    expect(base).toMatch(/INSERT INTO valorUnicoEnsaio/);
    expect(base).not.toMatch(/UPDATE simulatorOrders/);
    expect(base).not.toMatch(/valorUnicoCliente\s*=/);
    expect(base).not.toMatch(/enviar|sendPush|porNoCarteiro|interromper/i);
  });

  it("corre nos ensaios do carteiro, que carimbam a passagem", () => {
    const rota = ler("../app/api/cron/ensaios-do-carteiro/route.ts");
    expect(rota).toMatch(/carimbarPassagem\(\s*"ensaios-do-carteiro"/);
    expect(rota).toMatch(/ensaioDoValorUnico\(\)/);
  });
});
