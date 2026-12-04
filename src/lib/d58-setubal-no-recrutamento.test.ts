import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DESCRICAO_DO_RECRUTAMENTO,
  FRASE_DAS_ZONAS_NO_PRIMEIRO_ECRA,
  NOMES_DAS_ZONAS_DO_RECRUTAMENTO,
  NOTA_DE_ZONA_JA_COBERTA,
  TITULO_DO_RECRUTAMENTO,
  ZONAS_DO_RECRUTAMENTO,
  ZONAS_NO_TITULO,
} from "./pagina-de-recrutamento";

/* d58 (04-12-2026): Setúbal no recrutamento; título, descrição, bloco e primeiro ecrã não divergem. */
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("d58 — Setúbal no recrutamento", () => {
  it("o título e a descrição cabem no Google", () => {
    expect([...`${TITULO_DO_RECRUTAMENTO} | CLYON`].length).toBeLessThanOrEqual(60);
    expect([...DESCRICAO_DO_RECRUTAMENTO].length).toBeLessThanOrEqual(155);
  });

  it("o título e a descrição só nomeiam zonas que o bloco nomeia, e o bloco nomeia todas", () => {
    const bloco = `${ZONAS_DO_RECRUTAMENTO.titulo} ${ZONAS_DO_RECRUTAMENTO.texto} ${ZONAS_DO_RECRUTAMENTO.terras}`;
    for (const z of NOMES_DAS_ZONAS_DO_RECRUTAMENTO) {
      expect(bloco).toContain(z);
      expect(DESCRICAO_DO_RECRUTAMENTO).toContain(z);
      expect(FRASE_DAS_ZONAS_NO_PRIMEIRO_ECRA).toContain(z);
    }
    for (const z of ZONAS_NO_TITULO) {
      expect(NOMES_DAS_ZONAS_DO_RECRUTAMENTO).toContain(z);
      expect(TITULO_DO_RECRUTAMENTO).toContain(z);
      expect(ZONAS_DO_RECRUTAMENTO.titulo).toContain(z);
    }
    expect(ZONAS_DO_RECRUTAMENTO.texto).toMatch(/Palmela/);
    expect(ZONAS_DO_RECRUTAMENTO.texto).toMatch(/Azeitão/);
  });

  it("Almada e Seixal não entram; ligação ?zona=setubal; sem «profissional» ao público", () => {
    const tudo = [TITULO_DO_RECRUTAMENTO, DESCRICAO_DO_RECRUTAMENTO, FRASE_DAS_ZONAS_NO_PRIMEIRO_ECRA, JSON.stringify(ZONAS_DO_RECRUTAMENTO), NOTA_DE_ZONA_JA_COBERTA].join(" ");
    expect(tudo).not.toMatch(/Almada|Seixal|profission/i);
    expect(ZONAS_DO_RECRUTAMENTO.ligacoes.map((l) => l.href)).toContain("/quero-ser-parceiro?zona=setubal#candidatura");
  });

  it("a página usa a frase do primeiro ecrã e o formulário a nota; a data da página é de hoje", () => {
    expect(ler("src/app/quero-ser-parceiro/page.tsx")).toContain("{FRASE_DAS_ZONAS_NO_PRIMEIRO_ECRA}");
    expect(ler("src/app/quero-ser-parceiro/FormularioDeCandidatura.tsx")).toContain("{NOTA_DE_ZONA_JA_COBERTA}");
    expect(ler("src/lib/datas-das-paginas.ts")).toMatch(/"\/quero-ser-parceiro": "2026-12-04"/);
  });
});
