import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { quandoParaOParceiro, listaParaGuardar } from "../../app-pro/src/lib/trabalhos";
import { DATA_A_COMBINAR } from "./quando-e-o-trabalho";

/**
 * d231 — a app Pro lê o segundo contacto (d211) e as pessoas da equipa (d209)
 * e mostra-os só ao parceiro contratado; sem dia nem palavra do cliente diz
 * «Data a combinar com o cliente» (d226b), da mesma fonte do painel.
 */
const ler = (f: string) => readFileSync(join(__dirname, "..", "..", "app-pro", "src", f), "utf8").replace(/\r\n/g, "\n");

describe("d231 — app Pro: segundo contacto, equipa e data a combinar", () => {
  it("sem data nem urgência diz a frase do painel; com a palavra do cliente não muda", () => {
    expect(quandoParaOParceiro({ dataCombinada: null, dataAgendada: null, urgency: null })).toBe(DATA_A_COMBINAR);
    expect(quandoParaOParceiro({ dataCombinada: null, dataAgendada: null, urgency: "" }, true)).toBe("A combinar");
    expect(quandoParaOParceiro({ dataCombinada: null, dataAgendada: null, urgency: "tomorrow" })).toBe("Amanhã");
    expect(quandoParaOParceiro({ dataCombinada: null, dataAgendada: null, urgency: "flexible" })).toBe("Sem pressa");
  });

  it("o segundo contacto sai dos trabalhos fechados guardados no telemóvel", () => {
    const fechado = { fase: "confirmado", estado: "acordada", segundoContactoNome: "X", segundoContactoTelefone: "910000000" } as never;
    const [g] = listaParaGuardar([fechado]) as unknown as Array<Record<string, unknown>>;
    if (g.segundoContactoTelefone !== undefined) expect(g.segundoContactoTelefone).toBeNull();
  });

  it("o ecrã mostra-os só no bloco do trabalho contratado, sem a frase escrita à mão", () => {
    const contratado = ler("componentes/TrabalhoContratado.tsx");
    expect(contratado).toContain("t.segundoContactoTelefone");
    expect(contratado).toContain("t.pessoasNaEquipa");
    expect(ler("app/trabalho/[id].tsx")).not.toMatch(/Segundo contacto|segundoContacto/);
    expect(ler("app/trabalho/[id].tsx")).toContain("quandoParaOParceiro(t)");
    expect(ler("lib/trabalhos.ts")).not.toContain("Data a combinar");
  });
});
