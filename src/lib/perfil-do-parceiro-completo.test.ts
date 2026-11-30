import { describe, it, expect } from "vitest";
import {
  aindaNaoComecou,
  estaPorAprovar,
  fraseDoVisto,
  oQueFaltaAEquipa,
  oQueFaltaAoParceiro,
  vistoDoPerfil,
  type ParceiroParaOVisto,
} from "./perfil-do-parceiro-completo";

/*
 * d172 (30-11-2026): o visto verde / amarelo / vermelho de cada inscrito e o
 * filtro «Por aprovar» (só quem preencheu tudo e ainda não está aprovado).
 */

const CONFIRMADO = "2026-11-20 10:00:00";

/** Um parceiro que preencheu tudo e tem as três confirmações. */
function completo(extra: Partial<ParceiroParaOVisto> = {}): ParceiroParaOVisto {
  return {
    estado: "aprovado",
    nif: "123456789",
    city: "Setúbal",
    raioKm: 60,
    baseLat: "38.52",
    baseLng: "-8.89",
    categorias: JSON.stringify(["recolhas"]),
    dadosParaReceber: { tem: 4, falta: [] },
    nifConfirmadoEm: CONFIRMADO,
    identidadeConfirmadaEm: CONFIRMADO,
    contactoConfirmadoEm: CONFIRMADO,
    ...extra,
  };
}

describe("o visto", () => {
  it("verde: preencheu tudo e a equipa confirmou as três", () => {
    expect(vistoDoPerfil(completo())).toBe("completo");
    expect(fraseDoVisto(completo())).toBe("Perfil completo");
  });

  it("basta um meio de receber: o IBAN com o titular, ou o MB WAY", () => {
    expect(vistoDoPerfil(completo({ dadosParaReceber: { tem: 3, falta: ["mbway"] } }))).toBe("completo");
    expect(vistoDoPerfil(completo({ dadosParaReceber: { tem: 2, falta: ["iban", "titular"] } }))).toBe("completo");
    const semMeio = completo({ dadosParaReceber: { tem: 1, falta: ["titular", "mbway", "regime"] } });
    expect(vistoDoPerfil(semMeio)).toBe("incompleto");
    expect(oQueFaltaAoParceiro(semMeio)).toEqual(["o IBAN com o titular, ou o MB WAY", "o regime de IVA"]);
  });

  it("amarelo: falta-lhe a zona, as categorias ou o NIF", () => {
    expect(oQueFaltaAoParceiro(completo({ baseLat: null }))).toEqual(["a zona"]);
    expect(oQueFaltaAoParceiro(completo({ raioKm: 0 }))).toEqual(["a zona"]);
    expect(oQueFaltaAoParceiro(completo({ city: " " }))).toEqual(["a zona"]);
    expect(oQueFaltaAoParceiro(completo({ categorias: "[]" }))).toEqual(["as categorias"]);
    expect(oQueFaltaAoParceiro(completo({ categorias: "{partido" }))).toEqual(["as categorias"]);
    // Um serviço antigo conta pelo seu grupo.
    expect(oQueFaltaAoParceiro(completo({ categorias: JSON.stringify(["recolha_entulho"]) }))).toEqual([]);
    expect(oQueFaltaAoParceiro(completo({ nif: "" }))).toEqual(["o NIF"]);
    for (const p of [completo({ baseLat: null }), completo({ categorias: "[]" }), completo({ nif: "" })]) {
      expect(vistoDoPerfil(p)).toBe("incompleto");
    }
  });

  it("amarelo também quando só falta a equipa confirmar", () => {
    const p = completo({ identidadeConfirmadaEm: null });
    expect(oQueFaltaAoParceiro(p)).toEqual([]);
    expect(oQueFaltaAEquipa(p)).toEqual(["Identidade"]);
    expect(vistoDoPerfil(p)).toBe("incompleto");
    expect(fraseDoVisto(p)).toBe("Perfil incompleto — falta confirmar: Identidade");
  });

  it("vermelho: sem NIF e sem nenhum dos dados para receber, mesmo com a zona e as categorias da candidatura", () => {
    const p = completo({
      estado: "pendente",
      nif: null,
      dadosParaReceber: { tem: 0, falta: ["iban", "titular", "mbway", "regime"] },
      nifConfirmadoEm: null,
      identidadeConfirmadaEm: null,
      contactoConfirmadoEm: null,
    });
    expect(aindaNaoComecou(p)).toBe(true);
    expect(vistoDoPerfil(p)).toBe("nao_comecou");
    // Sem o resumo dos dados, também não começou (nunca se pinta de verde por falta de leitura).
    expect(vistoDoPerfil({ estado: "pendente" })).toBe("nao_comecou");
  });

  it("com o NIF, ou um só dos dados para receber, já começou", () => {
    expect(vistoDoPerfil(completo({ nifConfirmadoEm: null, dadosParaReceber: { tem: 0, falta: ["iban", "titular", "mbway", "regime"] } }))).toBe("incompleto");
    expect(vistoDoPerfil(completo({ nif: null, dadosParaReceber: { tem: 1, falta: ["iban", "titular", "regime"] } }))).toBe("incompleto");
  });
});

describe("o filtro «Por aprovar»", () => {
  it("só pendentes que preencheram tudo o que é deles (as confirmações são o passo de quem aprova)", () => {
    expect(estaPorAprovar(completo({ estado: "pendente" }))).toBe(true);
    expect(
      estaPorAprovar(completo({ estado: "pendente", nifConfirmadoEm: null, identidadeConfirmadaEm: null, contactoConfirmadoEm: null })),
    ).toBe(true);
  });

  it("quem não preencheu não aparece", () => {
    expect(estaPorAprovar(completo({ estado: "pendente", nif: null }))).toBe(false);
    expect(estaPorAprovar(completo({ estado: "pendente", baseLng: null }))).toBe(false);
    expect(estaPorAprovar(completo({ estado: "pendente", dadosParaReceber: { tem: 0, falta: ["iban", "titular", "mbway", "regime"] } }))).toBe(false);
  });

  it("nem os aprovados, rejeitados ou suspensos", () => {
    for (const estado of ["aprovado", "rejeitado", "suspenso"]) {
      expect(estaPorAprovar(completo({ estado }))).toBe(false);
    }
  });
});
