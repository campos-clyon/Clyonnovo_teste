import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ESCALOES_DA_TAXA,
  escaloesEmPalavras,
  escolhaATaxa,
  lerTaxaDoTrabalho,
  taxaPeloValor,
  taxasPermitidas,
  TAXAS_DO_TRABALHO_CLYON,
  type EscaloesDaTaxa,
} from "./oferta-clyon";

/**
 * A TAXA DE UM TRABALHO CLYON VAI PELO VALOR (d216): dois escalões — abaixo do
 * limite, uma taxa; do limite para cima, a outra — e só essas duas se podem
 * escolher. Testa-se com escalões FICTÍCIOS (o repositório é público); dos em
 * vigor guarda-se a forma, sem os números.
 */

/** Fictícios: abaixo de 100 €, 4 %; de 100 € para cima, 8 %. */
const F: EscaloesDaTaxa = { limite: 100, abaixo: 0.04, acima: 0.08 };

describe("o escalão de cada valor, sem IVA", () => {
  it.each([
    [10, 0.04],
    [99.99, 0.04],
    [100, 0.08],
    [5000, 0.08],
  ])("%s € → %s", (valor, taxa) => {
    expect(taxaPeloValor(valor, F)).toBe(taxa);
  });

  it("só há as duas taxas, e a rota recusa qualquer outra", () => {
    expect(taxasPermitidas(F)).toEqual([0.04, 0.08]);
    expect(lerTaxaDoTrabalho("8", F)).toEqual({ ok: true, taxa: 0.08 });
    expect(lerTaxaDoTrabalho("4 %", F)).toEqual({ ok: true, taxa: 0.04 });
    expect(lerTaxaDoTrabalho(0.08, F)).toEqual({ ok: true, taxa: 0.08 });
    for (const v of ["12", 0.12, "", null, "abc"]) expect(lerTaxaDoTrabalho(v, F).ok, String(v)).toBe(false);
    expect(escolhaATaxa(F)).toBe("Escolha a taxa: 4 % ou 8 %.");
    expect(escaloesEmPalavras(F)).toBe("Pelo valor sem IVA: abaixo de 100 € → 4 % · de 100 € para cima → 8 %.");
  });
});

describe("os escalões em vigor (d216)", () => {
  const { limite, abaixo, acima } = ESCALOES_DA_TAXA;

  it("são dois, a taxa sobe com o valor, e a mais alta é o máximo que se pode escolher", () => {
    expect(TAXAS_DO_TRABALHO_CLYON).toEqual([abaixo, acima]);
    expect(acima).toBeGreaterThan(abaixo);
    expect(taxaPeloValor(limite - 0.01)).toBe(abaixo);
    expect(taxaPeloValor(limite)).toBe(acima);
    expect(taxaPeloValor(limite * 100)).toBe(acima);
    expect(lerTaxaDoTrabalho(acima + 0.05).ok).toBe(false);
  });

  it("todo o valor dá uma das taxas que a rota aceita", () => {
    for (const v of [0, limite - 0.01, limite, limite + 0.01, 10_000]) {
      expect(TAXAS_DO_TRABALHO_CLYON).toContain(taxaPeloValor(v));
    }
  });
});

describe("o ecrã escolhe a taxa do escalão, e deixa mudar à mão", () => {
  const ECRA = readFileSync(join(process.cwd(), "src/components/admin/ValorETaxaDoTrabalho.tsx"), "utf8");

  it("escrever o valor escolhe a taxa do escalão", () => {
    expect(ECRA).toContain("onChange={(e) => mudarValor(e.target.value)}");
    expect(ECRA).toContain("if (novo.ok) onTaxa(taxaPeloValor(novo.valor));");
  });

  it("sem taxa nenhuma, escolhe a do escalão; uma já gravada fica até o valor mudar", () => {
    expect(ECRA).toContain("if (taxa == null && doEscalao != null) onTaxa(doEscalao);");
  });

  it("os botões são só as taxas permitidas, e diz quando a escolhida não é a do escalão", () => {
    expect(ECRA).toContain("{TAXAS_DO_TRABALHO_CLYON.map((t) => {");
    expect(ECRA).toContain("onClick={() => onTaxa(t)}");
    expect(ECRA).toContain("Escolhida à mão: o escalão deste valor é");
  });
});
