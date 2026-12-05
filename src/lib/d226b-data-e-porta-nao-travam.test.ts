import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { comORelogioEm } from "./relogio-dos-testes";
import {
  FALTAS_QUE_NAO_TRAVAM_O_ENVIO,
  faltasQueSeguemComOPedido,
  faltasQueTravamOEnvio,
  linhaDoIncompletoNaMesa,
  porqueNaoSegueSozinho,
  type CandidatoAoEnvioAutomatico,
} from "./envio-automatico-aos-parceiros";
import { DATA_A_COMBINAR, quandoEOTrabalho } from "./quando-e-o-trabalho";
import {
  JA_SEGUIU_E_PODE_ENVIAR_O_QUE_FALTA,
  PODE_ENVIAR_O_QUE_FALTA,
  respostaAoQueFalta,
} from "./resposta-ao-que-falta";

/**
 * d226b (CEO e dono, 05-12-2026: «Sim, aplica») — a data e o número da porta
 * deixam de travar o envio automático aos parceiros. As outras faltas travam
 * como antes; o dia que já passou continua a travar; o parceiro lê «Data a
 * combinar com o cliente» e nunca «null», «undefined» ou vazio.
 */

// Sexta, 4 de dezembro de 2026, às 15h de Lisboa.
const AGORA = new Date("2026-12-04T15:00:00Z");
comORelogioEm(AGORA);

const ler = (f: string) => readFileSync(join(__dirname, f), "utf8").replace(/\r\n/g, "\n");

const base: CandidatoAoEnvioAutomatico = {
  status: "sem_assistente",
  serviceType: "recolha_moveis",
  contactName: "Cliente",
  contactEmail: "cliente@exemplo.pt",
  faltas: [],
  codigoPostal: "1000-100",
  dataAgendada: null,
  agora: AGORA,
};

describe("1. a data e o número da porta já não dão «incompleto»", () => {
  it("só a data, só a porta, ou as duas: segue", () => {
    expect(porqueNaoSegueSozinho({ ...base, faltas: ["data"] })).toBeNull();
    expect(porqueNaoSegueSozinho({ ...base, faltas: ["numeroDaPorta"] })).toBeNull();
    expect(porqueNaoSegueSozinho({ ...base, faltas: ["numeroDaPorta", "data"] })).toBeNull();
  });

  it("as outras faltas travam como antes", () => {
    for (const f of ["fotografias", "descricao", "morada", "localidade", "codigoPostal", "andar", "elevador", "tipologia", "nome"] as const) {
      expect(porqueNaoSegueSozinho({ ...base, faltas: [f] })).toBe("incompleto");
      expect(porqueNaoSegueSozinho({ ...base, faltas: [f, "data", "numeroDaPorta"] })).toBe("incompleto");
    }
  });

  it("a lista das que não travam é só esta", () => {
    expect([...FALTAS_QUE_NAO_TRAVAM_O_ENVIO].sort()).toEqual(["data", "numeroDaPorta"]);
    expect(faltasQueTravamOEnvio(["data", "fotografias", "numeroDaPorta"])).toEqual(["fotografias"]);
    expect(faltasQueSeguemComOPedido(["data", "fotografias", "numeroDaPorta"])).toEqual(["numeroDaPorta", "data"]);
    expect(faltasQueTravamOEnvio(null)).toEqual([]);
  });
});

describe("4. o dia que já passou continua a travar", () => {
  it("«data_passada»", () => {
    expect(porqueNaoSegueSozinho({ ...base, dataAgendada: "2026-12-02T10:00:00Z" })).toBe("data_passada");
    expect(porqueNaoSegueSozinho({ ...base, faltas: ["numeroDaPorta"], dataAgendada: "2026-12-01T10:00:00Z" })).toBe("data_passada");
    expect(porqueNaoSegueSozinho({ ...base, dataAgendada: "2026-12-04T09:00:00Z" })).toBeNull();
  });
});

describe("5. a linha da Mesa", () => {
  it("só data/porta: não diz «Não seguiu»", () => {
    const l = linhaDoIncompletoNaMesa(["data", "numeroDaPorta"], "recolha_moveis");
    expect(l).not.toMatch(/^Não seguiu/);
    expect(l).toBe("Segue para os parceiros sem número da porta e data pretendida — a pedir ao cliente.");
    expect(linhaDoIncompletoNaMesa(["data"])).toBe("Segue para os parceiros sem data pretendida — a pedir ao cliente.");
  });

  it("com outra falta, diz o que falta como antes", () => {
    expect(linhaDoIncompletoNaMesa(["fotografias", "data"])).toMatch(/^Não seguiu para os parceiros: falta fotografias e data pretendida\.$/);
  });
});

describe("3. o parceiro lê «Data a combinar com o cliente»", () => {
  it("sem data e sem urgência", () => {
    const q = quandoEOTrabalho({ dataAgendada: null, urgency: null }, AGORA);
    expect(q.dia).toBe(DATA_A_COMBINAR);
    expect(q.dia).toBe("Data a combinar com o cliente");
    expect(q.passou).toBe(false);
    for (const t of [q.curto, q.dia, q.aviso ?? ""]) {
      expect(t.trim()).not.toBe("");
      expect(t).not.toMatch(/null|undefined|NaN/);
    }
    expect(quandoEOTrabalho({ urgency: "  " }, AGORA).dia).toBe(DATA_A_COMBINAR);
  });

  it("«sem pressa» dito pelo cliente continua «sem pressa»", () => {
    expect(quandoEOTrabalho({ urgency: "flexible" }, AGORA).curto).toBe("Sem pressa");
  });

  it("a página do pedido do parceiro usa a mesma conta", () => {
    const pagina = readFileSync(join(__dirname, "..", "app", "profissionais", "pedidos", "[token]", "page.tsx"), "utf8");
    expect(pagina).toContain("quandoEOTrabalho(");
  });
});

describe("2. continua a pedir-se ao cliente", () => {
  it("a resposta ao que falta pede a data mesmo depois de seguir, sem prometer que «com isso segue»", () => {
    const t = respostaAoQueFalta({
      pedidoId: 900,
      nome: null,
      servico: "recolha_moveis",
      anotado: ["fotografias"],
      quando: null,
      faltam: ["data"],
      apresentar: false,
      jaSeguiu: true,
    } as Parameters<typeof respostaAoQueFalta>[0]);
    expect(t).toContain("Ainda falta:");
    expect(t).toContain("- Data pretendida");
    expect(t).toContain(JA_SEGUIU_E_PODE_ENVIAR_O_QUE_FALTA);
    expect(t).not.toContain(PODE_ENVIAR_O_QUE_FALTA);
  });

  it("a resposta só segue para os parceiros pelas faltas que travam", () => {
    const g = ler("gravar-a-resposta-ao-que-falta.ts");
    expect(g).toMatch(/if \(faltasQueTravamOEnvio\(fim\.faltas\)\.length === 0\)/);
  });

  it("a rotina dos «Orçamentos novos» só deixa de fora pelas faltas que travam", () => {
    const b = ler("envio-automatico-aos-parceiros-na-base.ts");
    expect(b).toMatch(/if \(faltasQueTravamOEnvio\(faltas\)\.length > 0\) continue;/);
    expect(b).not.toMatch(/if \(arrumarAsFaltas\(faltas\)\.length > 0\) continue;/);
  });

  it("o «Pedir o que falta» continua a listar a data e a porta", () => {
    const m = ler("mensagem-do-que-falta.ts");
    expect(m).toContain('"numeroDaPorta",');
    expect(m).toContain('"data",');
  });
});
