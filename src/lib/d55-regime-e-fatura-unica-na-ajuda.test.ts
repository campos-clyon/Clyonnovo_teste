import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { perguntasDoProfissional } from "./ajuda-plataforma";
import {
  FATURAS_DO_TRABALHO_RESPOSTA,
  FATURA_UNICA_TEXTO,
  REGIME_DE_IVA_OBRIGATORIO_TEXTO,
  RESSALVA_DOS_CONTRATADOS_ANTES,
} from "./textos-aos-parceiros";
import { CONTRATADOS_ATE_COM_ANO, DIA_DO_BLOQUEIO_DO_REGIME, ECRA_DO_REGIME, FATURA_UNICA_DESDE_COM_ANO } from "./textos-aos-parceiros";
import { REGIME_DE_IVA_OBRIGATORIO_DESDE } from "./novo-modelo";
import { dataPorExtensoEmLisboa } from "./hora-de-lisboa";

/* relógio: datas explícitas (a Ajuda recebe a data por parâmetro).
 *
 * d55 (04-12-2026): o regime de IVA e a fatura única dizem-se numa só redacção
 * (`textos-aos-parceiros.ts`), lida pela Ajuda e pela Vitória; as datas vêm das
 * constantes, nunca escritas à mão.
 */
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const dec = new Date("2026-12-20T12:00:00Z");

describe("d55 — a Ajuda diz o regime de IVA e a fatura única", () => {
  const perguntas = perguntasDoProfissional(null, dec, true);
  const resposta = (p: string) => perguntas.find((x) => x.pergunta === p)?.resposta;

  it("tem as duas perguntas novas, com o texto único", () => {
    expect(resposta("Tenho de confirmar o regime de IVA?")).toBe(REGIME_DE_IVA_OBRIGATORIO_TEXTO);
    expect(resposta("Quantas faturas tem um trabalho?")).toBe(FATURAS_DO_TRABALHO_RESPOSTA);
  });

  it("o regime: a data é a do bloqueio no código, o ecrã é o da app, sem aconselhar nem «confirmado»", () => {
    expect(DIA_DO_BLOQUEIO_DO_REGIME).toBe(dataPorExtensoEmLisboa(REGIME_DE_IVA_OBRIGATORIO_DESDE));
    expect(REGIME_DE_IVA_OBRIGATORIO_TEXTO).toContain(`A partir de ${DIA_DO_BLOQUEIO_DO_REGIME}, às 00h de Lisboa`);
    expect(REGIME_DE_IVA_OBRIGATORIO_TEXTO).toContain("não poderá aceitar pedidos nem enviar propostas");
    expect(REGIME_DE_IVA_OBRIGATORIO_TEXTO).toContain(`Indique-o em ${ECRA_DO_REGIME}; tem de corresponder à verdade.`);
    expect(REGIME_DE_IVA_OBRIGATORIO_TEXTO).toContain("confirme com o seu contabilista");
    expect(REGIME_DE_IVA_OBRIGATORIO_TEXTO).not.toMatch(/confirmado|grave|recomend|aconselh|isento|23 ?%/i);
  });

  it("a fatura única: uma só do parceiro, a CLYON só a taxa isenta de IVA, e a ressalva sempre", () => {
    expect(FATURA_UNICA_TEXTO).toContain(`contratados até ${CONTRATADOS_ATE_COM_ANO} mantêm as duas faturas`);
    expect(FATURA_UNICA_TEXTO).toContain(`a partir de ${FATURA_UNICA_DESDE_COM_ANO} há uma só fatura ao cliente, a do parceiro`);
    expect(FATURA_UNICA_TEXTO).toContain("apenas a taxa da plataforma, isenta de IVA");
    expect(RESSALVA_DOS_CONTRATADOS_ANTES).toContain(CONTRATADOS_ATE_COM_ANO);
    expect(FATURAS_DO_TRABALHO_RESPOSTA).toContain(RESSALVA_DOS_CONTRATADOS_ANTES);
  });

  it("as perguntas existem antes e depois da data (a ressalva não depende dela)", () => {
    for (const agora of [new Date("2026-12-01T12:00:00Z"), dec, new Date("2027-03-01T12:00:00Z")]) {
      const r = perguntasDoProfissional(null, agora).find((x) => x.pergunta === "Quantas faturas tem um trabalho?")?.resposta;
      expect(r).toContain(CONTRATADOS_ATE_COM_ANO);
    }
  });
});

describe("d55 — sem datas escritas à mão, e a Vitória não diverge", () => {
  it("textos-aos-parceiros.ts não escreve datas da fatura única", () => {
    const fonte = ler("src/lib/textos-aos-parceiros.ts").replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "").replace(/\/\/.*$/gm, "");
    expect(fonte).not.toMatch(/\b1[56]\s*\/\s*12\b|\b1[56] de dezembro\b/i);
  });

  it("a Vitória, se diz a fatura única, lê as datas das constantes e não as escreve", () => {
    const fonte = ler("src/lib/vitoria-aos-profissionais.ts").replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "").replace(/\/\/.*$/gm, "");
    expect(fonte).not.toMatch(/\b1[56]\s*\/\s*12\b|\b1[56] de dezembro\b/i);
  });
});
