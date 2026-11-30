import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  eAlarmeDaIa,
  FALHAS_SEGUIDAS_DO_ALARME,
  HORAS_SEM_RESPOSTA_BOA,
  linhaDaFalha,
  linhasDiscretasDaIa,
  type FalhaDaIa,
} from "./saude-da-ia";

/**
 * O ALARME SÓ TOCA QUANDO É AVARIA — 30-11-2026 (decisão d166).
 *
 * O cartão «A IA está a falhar» acendeu-se por UMA ocorrência: o modelo
 * inventou «1 cama» na descrição de um pedido e a guarda travou-o. Era a
 * guarda a funcionar. Agora o cartão só se acende com 3 falhas seguidas ou
 * 24 h sem nenhuma resposta boa; o resto fica numa linha discreta.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

const falha = (o: Partial<FalhaDaIa> = {}): FalhaDaIa => ({
  uso: "descricao",
  motivo: "gemini: demorou mais de 20 s — ficou a descrição das regras",
  falhas: 1,
  quando: "2026-11-30T10:00:00.000Z",
  horasEmFalha: 0,
  travadas: null,
  ...o,
});

const O_CASO_DE_HOJE: FalhaDaIa = falha({
  falhas: 0,
  motivo: "",
  quando: "",
  travadas: {
    hoje: 1,
    inventadas: 1,
    motivo: "gemini-3.6-flash respondeu fora das regras (inventou «1 cama») — ficou a descrição das regras",
    quando: "2026-11-30T10:00:00.000Z",
  },
});

describe("1. o limiar: 3 falhas seguidas, ou 24 h sem nenhuma resposta boa", () => {
  it("os números são os da decisão", () => {
    expect(FALHAS_SEGUIDAS_DO_ALARME).toBe(3);
    expect(HORAS_SEM_RESPOSTA_BOA).toBe(24);
  });

  it("1 ou 2 falhas seguidas não acendem o cartão; 3 acendem", () => {
    expect(eAlarmeDaIa(falha({ falhas: 1 }))).toBe(false);
    expect(eAlarmeDaIa(falha({ falhas: 2 }))).toBe(false);
    expect(eAlarmeDaIa(falha({ falhas: 3 }))).toBe(true);
    expect(eAlarmeDaIa(falha({ falhas: 7 }))).toBe(true);
  });

  it("24 h a tentar sem nenhuma resposta boa acendem, mesmo com poucas falhas", () => {
    expect(eAlarmeDaIa(falha({ falhas: 2, horasEmFalha: 23.9 }))).toBe(false);
    expect(eAlarmeDaIa(falha({ falhas: 2, horasEmFalha: 24 }))).toBe(true);
    expect(eAlarmeDaIa(falha({ falhas: 1, horasEmFalha: 30 }))).toBe(true);
  });

  it("sem falhas (só respostas travadas) nunca é alarme, por mais que sejam", () => {
    expect(eAlarmeDaIa(O_CASO_DE_HOJE)).toBe(false);
    expect(eAlarmeDaIa(falha({ falhas: 0, horasEmFalha: 48, travadas: { hoje: 9, inventadas: 9, motivo: "x", quando: "" } }))).toBe(false);
  });
});

describe("2. a resposta travada pela guarda fica numa linha discreta", () => {
  it("o caso de hoje: 1 invenção travada, com o motivo à vista", () => {
    expect(linhasDiscretasDaIa(O_CASO_DE_HOJE)).toEqual([
      {
        texto: "Descrição dos pedidos: 1 invenção travada hoje (ficou a descrição das regras).",
        motivo: "gemini-3.6-flash respondeu fora das regras (inventou «1 cama») — ficou a descrição das regras",
        quando: "2026-11-30T10:00:00.000Z",
      },
    ]);
  });

  it("no plural, e quando nem todas foram invenções", () => {
    const duas = linhasDiscretasDaIa(falha({ falhas: 0, travadas: { hoje: 2, inventadas: 2, motivo: "x", quando: "" } }));
    expect(duas[0].texto).toBe("Descrição dos pedidos: 2 invenções travadas hoje (ficou a descrição das regras).");
    const mistas = linhasDiscretasDaIa(falha({ falhas: 0, travadas: { hoje: 3, inventadas: 1, motivo: "x", quando: "" } }));
    expect(mistas[0].texto).toBe("Descrição dos pedidos: 3 respostas fora das regras travadas hoje (ficou a descrição das regras).");
    const uma = linhasDiscretasDaIa(falha({ falhas: 0, travadas: { hoje: 1, inventadas: 0, motivo: "x", quando: "" } }));
    expect(uma[0].texto).toBe("Descrição dos pedidos: 1 resposta fora das regras travada hoje (ficou a descrição das regras).");
  });

  it("as falhas reais abaixo do limiar também ficam discretas, a dizer quando seria alarme", () => {
    const l = linhasDiscretasDaIa(falha({ falhas: 2 }));
    expect(l).toHaveLength(1);
    expect(l[0].texto).toBe(
      "Descrição dos pedidos: 2 falha(s) desde a última que correu bem — ainda não é alarme (só com 3 seguidas ou 24 h sem nenhuma resposta boa).",
    );
    expect(l[0].motivo).toContain("demorou mais de 20 s");
  });

  it("um uso em alarme vai para o cartão; as travadas dele continuam discretas", () => {
    const f = falha({ falhas: 3, travadas: { hoje: 1, inventadas: 1, motivo: "y", quando: "" } });
    expect(eAlarmeDaIa(f)).toBe(true);
    expect(linhaDaFalha(f)).toMatch(/^Descrição dos pedidos: 3 falha\(s\) desde a última que correu bem/);
    expect(linhasDiscretasDaIa(f).map((l) => l.texto)).toEqual([
      "Descrição dos pedidos: 1 invenção travada hoje (ficou a descrição das regras).",
    ]);
  });

  it("nada para dizer: nenhuma linha", () => {
    expect(linhasDiscretasDaIa(falha({ falhas: 0 }))).toEqual([]);
  });
});

describe("3. o painel e a base seguem a regra", () => {
  it("o cartão do painel só lista os usos em alarme; o resto vai para as linhas discretas", () => {
    const P = ler("src/components/admin/AdminWhatsAppPanel.tsx");
    expect(P).toContain("const iaEmAlarme = (estado.ia ?? []).filter((f) => eAlarmeDaIa(f));");
    expect(P).toContain("const iaDiscreta = (estado.ia ?? []).flatMap((f) => linhasDiscretasDaIa(f));");
    expect(P).toContain("{iaEmAlarme.length > 0 && (");
    expect(P).not.toContain("(estado.ia?.length ?? 0) > 0 &&");
  });

  it("a descrição manda a resposta fora das regras para as travadas, e as avarias para as falhas", () => {
    const D = ler("src/lib/descricao-pelo-modelo.ts");
    expect(D).toContain('await anotarRespostaTravada("descricao", motivo);');
    expect(D).toContain("if (travada) await anotarTravada(");
  });

  it("na base: a série começa na primeira falha depois da boa, e a travada não lhe mexe", () => {
    const B = ler("src/lib/saude-da-ia-na-base.ts");
    expect(B).toContain("ALTER TABLE saudeDaIa ADD COLUMN primeiraFalhaEm DATETIME NULL");
    expect(B).toContain("primeiraFalhaEm = IF(falhasDesdeOk = 0 OR primeiraFalhaEm IS NULL, NOW(), primeiraFalhaEm),");
    expect(B).toContain("falhasDesdeOk = 0, primeiraFalhaEm = NULL");
    const i = B.indexOf("export async function anotarRespostaTravada(");
    const travada = B.slice(i, B.indexOf("\n}", i));
    expect(travada).not.toContain("falhasDesdeOk");
    expect(travada).not.toContain("okEm");
  });
});
