import { describe, expect, it } from "vitest";
// relógio: datas explícitas
import { respostaFrequente } from "./perguntas-frequentes-da-vitoria";
import { A_FATURA_UNICA_DO_TRABALHO, AS_DUAS_FATURAS_DO_TRABALHO, asFaturasDoTrabalho } from "./voz-da-vitoria";
import {
  pagaAoContratado,
  PAGA_AO_CONTRATADO,
  REGRA_DA_FATURA_UNICA_PARA_O_MODELO,
  REGRAS_DO_PAGAMENTO_PARA_O_MODELO,
  regrasDoPagamentoParaOModelo,
} from "./o-pagamento-da-vitoria";
import { A_FATURA_UNICA } from "./pagar-ao-parceiro";
import { precoDaLinhaDoNovoModelo, propostasParaOCliente, trabalhoFechado } from "./mensagem-das-propostas";
import { totalDaVitoria, totalEmPalavrasDoNovoModelo, comoOIvaVaiNoTotal, quemPassaAFatura } from "./o-total-da-vitoria";
import { propostasParaOAgente } from "./vitoria-agente/propostas-do-agente";
import { AVISO_AO_MODELO, mensagemDoTurno } from "./vitoria-agente/aviso-ao-modelo";
import { aFaturaSaiSempre, A_FATURA_SAI_SEMPRE } from "./orcamento-a-meio";
import { valorCurto } from "./propostas-curtas";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";

/**
 * d163 (CEO e dono, 30-11-2026) — A VITÓRIA E A FATURA ÚNICA. Nos trabalhos
 * contratados a partir de 15-12-2026 há uma só fatura, do parceiro, pelo total;
 * a de um parceiro isento não leva IVA nenhum. Antes do corte, tudo como hoje.
 */

const ANTES = new Date("2026-12-14T12:00:00Z");
const DEPOIS = new Date("2026-12-15T09:00:00Z");

const PROPOSTA = JSON.stringify([{ por: "profissional", estado: "pendente", valor: 100, criadaEm: "2026-12-10T10:00:00Z" }]);
const ISENTO_ABERTA = {
  id: 1,
  estado: "aberta",
  profissionalNome: "Parceiro A",
  propostasJson: PROPOSTA,
  taxaCliente: 0,
  taxaProfissional: 0.1,
  criadaEm: "2026-12-10 10:00:00",
  noNovoModelo: true,
  regimeParaOTotal: "isento" as const,
};

describe("d163 — «passam fatura?»", () => {
  it("antes de 15-12 diz as duas faturas; depois, uma só, do parceiro, pelo total", () => {
    expect(respostaFrequente("Passam fatura?", ANTES)).toContain(AS_DUAS_FATURAS_DO_TRABALHO);
    const depois = respostaFrequente("Passam fatura?", DEPOIS) ?? "";
    expect(depois).toContain(A_FATURA_UNICA_DO_TRABALHO);
    expect(depois).not.toMatch(/duas faturas/);
    expect(asFaturasDoTrabalho(ANTES)).toBe(AS_DUAS_FATURAS_DO_TRABALHO);
    expect(asFaturasDoTrabalho(ANTES, true)).toBe(A_FATURA_UNICA_DO_TRABALHO);
    expect(aFaturaSaiSempre(ANTES)).toBe(A_FATURA_SAI_SEMPRE);
    expect(aFaturaSaiSempre(DEPOIS)).toContain(A_FATURA_UNICA_DO_TRABALHO);
  });

  it("a quem contratou: as faturas DESTE trabalho", () => {
    expect(pagaAoContratado(false)).toBe(PAGA_AO_CONTRATADO);
    expect(pagaAoContratado(false, true)).toContain(A_FATURA_UNICA);
    expect(pagaAoContratado(true, true)).toContain(A_FATURA_UNICA);
    expect(pagaAoContratado(false, true)).not.toMatch(/duas faturas/);
  });
});

describe("d163 — a proposta de 100 € (taxa de 10 %) de um parceiro isento", () => {
  it("por contratar, antes do corte: 102,30 € com o IVA da taxa; depois: 100,00 €, sem IVA nenhum", () => {
    const [a] = propostasParaOCliente([ISENTO_ABERTA], ANTES);
    expect(a.total).toBe(102.3);
    expect(precoDaLinhaDoNovoModelo(a)).toBe("102,30 € no total — parceiro isento de IVA (100,00 € + 2,30 € de IVA da taxa da plataforma)");
    const [d] = propostasParaOCliente([ISENTO_ABERTA], DEPOIS);
    expect(d.total).toBe(100);
    expect(d.faturaUnica).toBe(true);
    const linha = precoDaLinhaDoNovoModelo(d);
    expect(linha).toBe("100,00 € no total — parceiro isento de IVA: não leva IVA nenhum");
    expect(linha).not.toMatch(/IVA da taxa/);
  });

  it("contratada: decide a data do contrato, e não o dia em que se lê", () => {
    const acordada = { ...ISENTO_ABERTA, estado: "acordada" };
    expect(trabalhoFechado([{ ...acordada, contratadaEm: "2026-12-16 10:00:00" }])?.total).toBe(100);
    expect(trabalhoFechado([{ ...acordada, contratadaEm: "2026-12-14 10:00:00" }], DEPOIS)?.total).toBe(102.3);
  });

  it("a frase do total da Vitória não diz «IVA incluído» a um isento da fatura única", () => {
    const linha = { taxaCliente: 0, taxaProfissional: 0.1, regimeDoProfissional: "isento", estado: "aberta" };
    const t = totalDaVitoria(linha, 100, true, DEPOIS)!;
    expect(t.total).toBe(100);
    const frase = totalEmPalavrasDoNovoModelo(t, linha);
    expect(frase).not.toMatch(/IVA incluído/);
    expect(frase).toMatch(/não leva IVA nenhum/);
    expect(frase).toMatch(/é a única fatura/);
    expect(comoOIvaVaiNoTotal(t)).not.toMatch(/IVA incluído/);
    const antes = totalDaVitoria(linha, 100, true, ANTES)!;
    expect(antes.total).toBe(102.3);
    expect(comoOIvaVaiNoTotal(antes)).toMatch(/^IVA incluído \(/);
    expect(quemPassaAFatura(linha)).toBe("Fatura com isenção de IVA (art. 53.º), passada pelo parceiro.");
  });

  it("o agente: a explicação e a conta dizem uma só fatura, sem «IVA da taxa»", () => {
    const linha = { ...ISENTO_ABERTA, regimeDoProfissional: "isento", createdAt: "2026-12-10 10:00:00" };
    const [d] = propostasParaOAgente(700, [linha], new Set([1]), "total", DEPOIS);
    expect(d.conta.total).toBe(100);
    expect(d.conta.ivaDaTaxa).toBe(0);
    expect(d.explicacaoDoIva).toMatch(/uma só fatura/);
    expect(d.explicacaoDoIva).toMatch(/Não leva IVA nenhum/);
    const [a] = propostasParaOAgente(700, [linha], new Set([1]), "total", ANTES);
    expect(a.conta.total).toBe(102.3);
    expect(a.explicacaoDoIva).toMatch(/O único IVA, 2,30 €/);
  });

  it("a linha curta: «100 € (isento de IVA)»", () => {
    expect(valorCurto({ semIva: 100, total: 100, isento: true })).toMatch(/^100(,00)? € \(isento de IVA\)$/);
  });
});

describe("d163 — o que o modelo lê", () => {
  it("as regras do pagamento: as de hoje até 14-12; a partir de 15-12, a da fatura única", () => {
    expect(regrasDoPagamentoParaOModelo(ANTES)).toBe(REGRAS_DO_PAGAMENTO_PARA_O_MODELO);
    const depois = regrasDoPagamentoParaOModelo(DEPOIS);
    expect(depois).toContain(REGRA_DA_FATURA_UNICA_PARA_O_MODELO);
    expect(depois.join(" ")).not.toMatch(/^Há duas faturas por trabalho/m);
  });

  it("o aviso fixo não leva datas; a regra do dia vai na mensagem do turno, só a partir de 15-12", () => {
    expect(AVISO_AO_MODELO).not.toMatch(/\b20\d\d\b|dezembro/);
    expect(AVISO_AO_MODELO).toMatch(/Regra das faturas de hoje/);
    expect(mensagemDoTurno(ANTES, [{ direccao: "in", texto: "Olá" }], [1])).not.toMatch(/Regra das faturas/);
    expect(mensagemDoTurno(DEPOIS, [{ direccao: "in", texto: "Olá" }], [1])).toContain(REGRA_DA_FATURA_UNICA_PARA_O_MODELO);
  });
});

describe("d163 — as traduções fixas", () => {
  it("a frase nova e a linha do isento existem em inglês, francês e espanhol", () => {
    for (const lingua of ["en", "fr", "es"] as const) {
      expect(traducaoFixa(A_FATURA_UNICA_DO_TRABALHO, lingua), lingua).toBeTruthy();
      expect(traducaoFixa(A_FATURA_UNICA, lingua), lingua).toBeTruthy();
      expect(traducaoFixa("Parceiro A: 100,00 € no total — parceiro isento de IVA: não leva IVA nenhum", lingua), lingua).toBeTruthy();
    }
    expect(traducaoFixa(A_FATURA_UNICA_DO_TRABALHO, "en")).toMatch(/single invoice/);
  });
});
