import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LIMITE_DA_VOLTA_MS, passoCarimbado } from "./passos-do-assistente";
import { ROTINAS, estadoDaRotina } from "./rotinas";
import { ROTINAS_DA_VITORIA, tituloCurto } from "./o-que-a-vitoria-fez";
import { resumoDaRotinaDasPropostas } from "./envio-das-propostas-ao-cliente-na-base";
import { resumoDaRotinaDoEnvioAutomatico, type ResultadoDaRotinaDoEnvioAutomatico } from "./envio-automatico-aos-parceiros-na-base";
import { resumoSemPropostas } from "./sem-propostas-ao-cliente-na-base";

/**
 * d34 (CEO e dono, 01-12-2026): os passos do fim do cron «assistente» têm
 * carimbo próprio e ficam vermelhos quando rebentam; os três crons de envio
 * deixam de carimbar ok com envios falhados; «pedidos-sem-propostas» entra em
 * «O que a Vitória fez». Nenhuma mensagem real: a base é de mentira.
 */

const inseridas: Array<{ params: unknown[] }> = [];
vi.mock("./db", () => ({
  getPool: async () => ({
    execute: async (sql: string, params: unknown[] = []) => {
      if (/INSERT INTO passagensDasRotinas/.test(sql)) inseridas.push({ params });
      return [[], []];
    },
  }),
}));

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("d34 (a) — cada passo tem o seu carimbo", () => {
  beforeEach(() => {
    inseridas.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("um passo que corre bem fica carimbado ok, com o número de linhas", async () => {
    const { r, falhou } = await passoCarimbado("assistente-d97", async () => ({ linhas: ["a", "b"] }), { linhas: [] as string[] });
    expect(falhou).toBeNull();
    expect(r.linhas).toHaveLength(2);
    expect(inseridas).toHaveLength(1);
    expect(inseridas[0].params[0]).toBe("assistente-d97");
    expect(inseridas[0].params[2]).toBe(1);
  }, 30_000);

  it("um passo que rebenta fica carimbado «falhou» com o motivo — e devolve o vazio, sem estragar a passagem", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { r, falhou } = await passoCarimbado(
      "assistente-d138",
      async () => {
        throw new Error("base indisponível");
      },
      { linhas: [] as string[] },
    );
    expect(falhou).toBe("base indisponível");
    expect(r.linhas).toEqual([]);
    expect(inseridas[0].params[0]).toBe("assistente-d138");
    expect(inseridas[0].params[2]).toBe(0);
    expect(inseridas[0].params[3]).toBe("base indisponível");
  }, 30_000);

  it("as voltas à Vitória têm o limite de 45 s: passado o tempo, o passo conta como falhado", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(LIMITE_DA_VOLTA_MS).toBe(45_000);
    vi.useFakeTimers();
    const p = passoCarimbado("assistente-d112", () => new Promise<{ linhas: string[] }>(() => {}), { linhas: [] }, { limiteMs: LIMITE_DA_VOLTA_MS });
    await vi.advanceTimersByTimeAsync(LIMITE_DA_VOLTA_MS + 1);
    const { falhou } = await p;
    expect(falhou).toContain("45 s");
    expect(inseridas[0].params[0]).toBe("assistente-d112");
    expect(inseridas[0].params[2]).toBe(0);
  }, 30_000);

  it("o passo falhado fica vermelho no painel, com o motivo", () => {
    const rotina = ROTINAS.find((r) => r.nome === "assistente-d97")!;
    const e = estadoDaRotina(rotina, { rotina: rotina.nome, ok: false, motivo: "base indisponível", haSegundos: 30, durouS: 1 }, 86400);
    expect(e.vermelha).toBe(true);
    expect(e.porque).toContain("base indisponível");
  });

  it("o passo declarado em rotinas.ts e usado na rota — nenhum fica sem carimbo, nenhum com .catch calado", () => {
    const rota = ler("src/app/api/cron/assistente/route.ts");
    const passos = ROTINAS.filter((r) => r.passoDe === "assistente").map((r) => r.nome);
    expect(passos).toEqual(
      expect.arrayContaining([
        "assistente-d23",
        "assistente-d69",
        "assistente-d97",
        "assistente-d112",
        "assistente-d138",
        "assistente-d140",
        "assistente-d149",
        "assistente-d159",
        "assistente-d159-cliente",
        "assistente-d180",
      ]),
    );
    for (const nome of passos) expect(rota).toContain(`"${nome}"`);
    expect(rota).not.toMatch(/\.catch\(\(\) => \(\{ linhas/);
    expect(rota).toContain("LIMITE_DA_VOLTA_MS");
    // A volta à Vitória fica depois dos outros passos (fala com o modelo).
    expect(rota.indexOf('"assistente-d112"')).toBeGreaterThan(rota.indexOf('"assistente-d159-cliente"'));
  });
});

describe("d34 (b) — os crons de envio não carimbam ok com envios falhados", () => {
  it("as três rotas deixam de ter «ok: true» fixo no carimbo", () => {
    for (const nome of ["pedidos-sem-propostas", "propostas-ao-cliente", "envio-aos-parceiros"]) {
      const rota = ler(`src/app/api/cron/${nome}/route.ts`);
      const carimbo = rota.slice(rota.indexOf("carimbarPassagem("));
      expect(carimbo).not.toMatch(/ok: true,\s*\n\s*motivo/);
    }
    expect(ler("src/app/api/cron/pedidos-sem-propostas/route.ts")).toContain("ok: p.falhados === 0");
    expect(ler("src/app/api/cron/propostas-ao-cliente/route.ts")).toContain("ok: !p.falhados");
    expect(ler("src/app/api/cron/envio-aos-parceiros/route.ts")).toContain("!p.falhados");
  });

  it("uma nova tentativa antes de «falhou», nos três envios", () => {
    expect(ler("src/lib/sem-propostas-ao-cliente-na-base.ts")).toMatch(/let saiu = await tentar\(\);\s*if \(!saiu\) \{\s*await espera\(PAUSA_ANTES_DA_NOVA_TENTATIVA_MS\);\s*saiu = await tentar\(\)/);
    expect(ler("src/lib/envio-das-propostas-ao-cliente-na-base.ts")).toMatch(/let saiu = await enviarTextoManualWhatsApp[^\n]*\n\s*if \(!saiu\) \{\s*await new Promise[^\n]*\n\s*saiu = await enviarTextoManualWhatsApp/);
    expect(ler("src/lib/envio-automatico-aos-parceiros-na-base.ts")).toMatch(/r\.status >= 500\) \{[^}]*r = await enviar\(\)/);
  });

  it("o resumo diz os falhados (e nunca fica calado quando só há falhas)", () => {
    expect(resumoSemPropostas({ candidatos: 2, enviados: 1, falhados: 1, ficam: 0, esperam: 0 })).toContain("1 falhado(s)");
    expect(resumoDaRotinaDasPropostas({ ligado: true, naFila: 0, ficam: 0, esperam: 0, falhados: 2 })).toContain("2 envio(s) falhado(s)");
    expect(resumoDaRotinaDasPropostas({ ligado: true, naFila: 0, ficam: 0, esperam: 0 })).toBeNull();
    const base: ResultadoDaRotinaDoEnvioAutomatico = {
      desligado: false, foraDaJanela: false, naFila: 0, enviados: 0, ficaram: 0, tiradosDaFila: 0, limpas: 0,
      interrompidos: 0, vistos: 0, enviadosDosNovos: 0, aEsperar: 0, soDaVitoria: false,
    };
    expect(resumoDaRotinaDoEnvioAutomatico({ ...base, falhados: 1 })).toContain("1 envio(s) falhado(s)");
    expect(resumoDaRotinaDoEnvioAutomatico({ ...base, erroDaVarredura: "timeout" })).toContain("timeout");
  });
});

describe("d34 (c) — «pedidos-sem-propostas» entra em «O que a Vitória fez»", () => {
  it("está na lista da Vitória e tem título curto", () => {
    expect(ROTINAS_DA_VITORIA).toContain("pedidos-sem-propostas");
    expect(tituloCurto("pedidos-sem-propostas")).toBe("Pedidos sem propostas");
  });
});
