import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { A_TAXA_PARA_CANDIDATOS } from "./como-funciona-para-o-profissional";
import { TAXA_DAS_MUDANCAS_PARA_CANDIDATOS } from "./taxas-plataforma";
import { promptDaVitoria } from "./vitoria-agente/prompt-da-vitoria";

/**
 * d216 (CEO e dono, 04-12-2026) — AS PERCENTAGENS SÓ A QUEM TEM O TRABALHO.
 *
 * Nas páginas públicas e de recrutamento, e no que a Vitória diz a quem se
 * candidata, não há percentagens nem escalões: há «uma taxa da plataforma só
 * quando há trabalho feito». O detalhe vê-o o parceiro no pedido oferecido ou
 * atribuído, na app, na carteira e na fatura. Os Termos dizem a taxa (contrato).
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const PERCENTAGEM = /\d\s?%/;

describe("a quem se candidata, sem números", () => {
  it("as frases não têm percentagens e dizem quando há taxa", () => {
    expect(A_TAXA_PARA_CANDIDATOS).not.toMatch(PERCENTAGEM);
    expect(A_TAXA_PARA_CANDIDATOS).toContain("só quando há trabalho feito");
    expect(A_TAXA_PARA_CANDIDATOS).toContain("quanto fica para si");
    expect(TAXA_DAS_MUDANCAS_PARA_CANDIDATOS).not.toMatch(PERCENTAGEM);
  });

  it("/quero-ser-parceiro já não faz a conta da comissão com as taxas em vigor", () => {
    const P = ler("src/app/quero-ser-parceiro/page.tsx");
    expect(P).toContain("{A_TAXA_PARA_CANDIDATOS}");
    expect(P).toContain("{TAXA_DAS_MUDANCAS_PARA_CANDIDATOS}");
    expect(P).not.toContain("comissaoEmPalavras(");
    expect(P).not.toContain("taxasActuais(");
  });

  it("a Vitória, a falar com candidatos, diz a regra das mudanças sem o número", () => {
    const prompt = promptDaVitoria(new Date("2026-12-04T10:00:00Z"));
    const bloco = prompt.slice(prompt.indexOf("PARA QUEM QUER SER PARCEIRO"));
    expect(bloco).toContain(TAXA_DAS_MUDANCAS_PARA_CANDIDATOS);
    expect(bloco.slice(0, 900)).not.toMatch(PERCENTAGEM);
  });
});

describe("um Trabalho CLYON só se grava com uma das taxas permitidas", () => {
  it("oferecer e mudar o valor passam pela mesma leitura da taxa", () => {
    const ROTA = ler("src/app/api/admin/trabalhos-clyon/route.ts");
    expect(ROTA.split("const taxa = lerTaxaDoTrabalho(corpo.taxa);").length - 1).toBe(2);
  });

  it("a cópia de um trabalho com uma taxa que já não se oferece começa sem taxa (fica a do escalão)", () => {
    const F = ler("src/components/admin/FormularioDaOferta.tsx");
    expect(F).toContain("taxaInicial != null && lerTaxaDoTrabalho(taxaInicial).ok ? taxaInicial : null");
  });
});
