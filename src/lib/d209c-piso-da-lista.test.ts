/**
 * d209c (04-12-2026, dono: «Esconder da lista») — um parceiro com a tarifa por
 * hora abaixo do piso (`precoPorHora`: 58 €/h com 2 pessoas, 65 €/h com 3) não
 * aparece na lista que o cliente escolhe; os exemplos por tipologia nunca contam
 * abaixo do piso; e o painel dele diz-lho, sem mensagens.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  avisoDaTarifaAbaixoDoPiso,
  porqueFicaDeFora,
  tarifaAbaixoDoPiso,
  type CandidatoDaMudanca,
} from "./lista-de-parceiros-da-mudanca";
import { precoPublicoDosCandidatos, SEM_PARCEIROS } from "./preco-publico-das-mudancas";
import type { TarifaDasMudancas } from "./conta-da-mudanca";

const RAIZ = path.resolve(__dirname, "..", "..");
const ler = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), "utf8").replace(/\r\n/g, "\n");

const TARIFA: TarifaDasMudancas = {
  precoHora2: 60,
  precoHora3: 70,
  minimoHoras: 2,
  precoKm: 0.8,
  kmMinimo: 10,
  kmMaximo: 100,
  caixa: 2,
  cartaoMetro: 2,
  filmeRolo: 8,
  plasticoBolhaRolo: 15,
  aparecerNaLista: true,
};

function candidato(tarifa: TarifaDasMudancas): CandidatoDaMudanca {
  return {
    nome: "Exemplo",
    contaDeTeste: false,
    verificado: true,
    tarifa,
    notaMedia: null,
    avaliacoes: 0,
    isActive: true,
    estado: "aprovado",
    categorias: ["mudanca"],
    raioKm: 50,
    emiteFatura: true,
    emiteGuiaTransporte: false,
    guiaVerificadaEm: null,
  } as CandidatoDaMudanca;
}

const CTX = {
  tipologia: "T1" as const,
  desmontagem: false,
  pessoas: 2 as const,
  kmPercurso: 10,
  formaDePagamento: "na_plataforma" as const,
  cidade: null,
};

describe("o piso da lista", () => {
  it("abaixo do piso da equipa do pedido, fora; no piso, dentro", () => {
    expect(tarifaAbaixoDoPiso({ precoHora2: 57.99, precoHora3: 70 }, 2)).toBe(true);
    expect(tarifaAbaixoDoPiso({ precoHora2: 58, precoHora3: 70 }, 2)).toBe(false);
    expect(tarifaAbaixoDoPiso({ precoHora2: 60, precoHora3: 64 }, 3)).toBe(true);
    expect(tarifaAbaixoDoPiso({ precoHora2: 60, precoHora3: 65 }, 3)).toBe(false);
    expect(porqueFicaDeFora(candidato({ ...TARIFA, precoHora2: 45 }), 10, CTX)).toBe("abaixo_do_piso");
    expect(porqueFicaDeFora(candidato(TARIFA), 10, CTX)).toBeNull();
    // Num T3 (só com 3 pessoas) conta a hora de 3.
    expect(porqueFicaDeFora(candidato({ ...TARIFA, precoHora3: 64 }), 10, { ...CTX, tipologia: "T3" })).toBe("abaixo_do_piso");
    expect(porqueFicaDeFora(candidato({ ...TARIFA, precoHora3: 64 }), 10, CTX)).toBeNull();
  });

  it("todos abaixo do piso: a lista fica vazia e segue-se pela referência", () => {
    expect(precoPublicoDosCandidatos([candidato({ ...TARIFA, precoHora2: 45, precoHora3: 60 })])).toEqual(SEM_PARCEIROS);
  });

  it("os exemplos por tipologia nunca contam abaixo do piso", () => {
    const p = precoPublicoDosCandidatos([
      candidato({ ...TARIFA, precoHora2: 45, precoHora3: 55 }),
      candidato({ ...TARIFA, precoHora2: 59, precoHora3: 64 }),
      candidato({ ...TARIFA, precoHora2: 70, precoHora3: 80 }),
    ]);
    if (p.tipo !== "parceiros") throw new Error("a lista ficou vazia");
    for (const e of [...(p.exemplos ?? []), ...(p.estimativas ?? [])]) {
      const piso = e.pessoas === 3 ? 6500 : 5800;
      // O mínimo da estimativa é, no mínimo, as horas × o piso.
      expect(e.minimo.semIvaCent, `${e.tipologia} ${e.pessoas}`).toBeGreaterThanOrEqual(Math.round(e.horas[0] * piso));
    }
  });

  it("a distribuição normal não passa pelo piso: só a lista que o cliente escolhe", () => {
    expect(ler("src/lib/profissional-elegivel.ts")).not.toMatch(/abaixo_do_piso|tarifaAbaixoDoPiso/);
  });
});

describe("o aviso no painel do parceiro", () => {
  it("diz a referência e onde mudar; nada a dizer acima do piso", () => {
    expect(avisoDaTarifaAbaixoDoPiso({ precoHora2: "45", precoHora3: "70" })).toBe(
      "A sua tarifa está abaixo da referência de 58 €/h (2 pessoas) e não aparece na lista de parceiros que o cliente vê; atualize-a em Conta › Tarifa.",
    );
    expect(avisoDaTarifaAbaixoDoPiso({ precoHora2: "60", precoHora3: "64,5" })).toContain("65 €/h (3 pessoas)");
    expect(avisoDaTarifaAbaixoDoPiso({ precoHora2: "60", precoHora3: "" })).toBeNull();
    expect(avisoDaTarifaAbaixoDoPiso({ precoHora2: "", precoHora3: "" })).toBeNull();
  });

  it("aparece no ecrã da tarifa, sem enviar nada", () => {
    const ecra = ler("src/app/profissionais/painel/PrecosDasMudancas.tsx");
    expect(ecra).toContain("avisoDaTarifaAbaixoDoPiso(campos)");
  });
});
