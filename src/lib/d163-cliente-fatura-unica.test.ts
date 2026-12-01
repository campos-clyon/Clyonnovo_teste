import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { taxasDaNegociacao } from "./taxas-plataforma";
import { totalAoCliente } from "./total-ao-cliente";
import { totalAoParceiroEmTexto, UMA_FATURA_PELO_TOTAL } from "./pagar-ao-parceiro-para-o-cliente";
import { contaDoValorFinal, mensagemDoValorFinal } from "./valor-final-ao-cliente";
import { blocoDoPagamentoAoParceiro, FATURAS_NA_ADJUDICACAO } from "./mensagem-de-adjudicacao";
import { textoDoTrabalhoConfirmado } from "./email-proposta";
import { QUEM_FATURA_NA_FATURA_UNICA, QUEM_FATURA_NO_NOVO_MODELO, quemFaturaEmPalavras } from "./identificacao-legal";
import { promessaGeral, PROMESSA_DA_FATURA_UNICA, PROMESSA_DO_NOVO_MODELO, comoSePagaNoSite, COMO_SE_PAGA_NA_FATURA_UNICA, COMO_SE_PAGA_NO_NOVO_MODELO } from "./pagamento-na-plataforma";

// relógio: datas explícitas

/**
 * d163 (CEO e dono, 30-11-2026) — O QUE O CLIENTE VÊ DE UM TRABALHO, antes e
 * depois do corte de 16-12-2026. Decide a data do CONTRATO (as taxas da
 * negociação), nunca o dia de hoje: um contratado a 15-12 lido em Janeiro
 * continua com as duas faturas.
 */

const DEPOIS = new Date("2027-01-10T12:00:00Z");
const ANTES = new Date("2026-12-01T12:00:00Z");
const linha = (contratadaEm: string) => ({ taxaCliente: 0, taxaProfissional: 0.1, estado: "acordada", contratadaEm });
const A_14 = taxasDaNegociacao(linha("2026-12-15 18:00:00"), DEPOIS);
const A_15 = taxasDaNegociacao(linha("2026-12-16 09:00:00"), DEPOIS);

const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");

describe("d163 — o bloco «Pagar a …» de 100 € a 10 %", () => {
  it("contratado a 16-12, com IVA: uma só fatura do parceiro, 123,00 €; sem a fatura da taxa", () => {
    const c = totalAoCliente(100, A_15, "normal")!;
    expect(c.faturaUnica).toBe(true);
    const t = totalAoParceiroEmTexto({ ...c, faturaUnica: c.faturaUnica }, "normal")!;
    expect(t).toBe(`Total: 123,00 € com IVA (100,00 € sem IVA) — ${UMA_FATURA_PELO_TOTAL}.`);
    expect(t).not.toMatch(/taxa da plataforma/);
  });

  it("contratado a 16-12, isento: 100,00 €, uma só fatura, sem IVA nenhum", () => {
    const c = totalAoCliente(100, A_15, "isento")!;
    expect(c.total).toBe(100);
    const t = totalAoParceiroEmTexto({ ...c, faturaUnica: c.faturaUnica }, "isento")!;
    expect(t).toBe(`Total: 100,00 € — ${UMA_FATURA_PELO_TOTAL} (o parceiro é isento de IVA).`);
  });

  it("contratado a 15-12 e lido depois do corte: as duas faturas de hoje, iguais ao cêntimo", () => {
    const n = totalAoCliente(100, A_14, "normal")!;
    expect(n.faturaUnica).toBeUndefined();
    expect(totalAoParceiroEmTexto(n, "normal")).toBe(
      "Total: 123,00 € com IVA (100,00 € sem IVA) — fatura do trabalho 110,70 € e fatura da taxa da plataforma 12,30 €.",
    );
    const i = totalAoCliente(100, A_14, "isento")!;
    expect(totalAoParceiroEmTexto(i, "isento")).toBe(
      "Total: 102,30 € — fatura do trabalho 90,00 € (o parceiro é isento de IVA) e fatura da taxa da plataforma 12,30 €, com IVA.",
    );
  });

  it("o servidor nunca manda ao cliente a fatura «clyon» num trabalho da fatura única", () => {
    const s = ler("src/lib/pagar-ao-parceiro-para-o-cliente.ts");
    expect(s).toMatch(/daTaxa: !unica && faturas\.clyon \?/);
    expect(s).toMatch(/faturaDaTaxa: unica \? 0 : c\.faturaDaTaxa/);
    expect(s).toMatch(/frase: asFaturasAoCliente\(new Date\(\), unica\)/);
    // O site e a app de cliente escondem a linha da fatura da taxa.
    expect(ler("src/components/PagarAoParceiro.tsx")).toMatch(/!visto\.faturaUnica &&/);
    expect(ler("app-cliente/src/componentes/PagarAoParceiro.tsx")).toMatch(/visto\.faturaUnica \? null : visto\.faturas\.daTaxa/);
  });
});

describe("d163 — o valor final", () => {
  const trabalho = (taxas: typeof A_15) => ({
    acordado: 100,
    taxas,
    modelo: "iva_incluido" as const,
    acrescimo: 0,
    formaDePagamento: "plataforma" as const,
    novoModelo: true,
    porHora: null,
    reservaCent: 0,
    semFactura: false,
    acordoFinal: null,
  });

  it("depois do corte: uma só fatura, do parceiro, pelo total — sem a da taxa", () => {
    const r = contaDoValorFinal(trabalho(A_15) as never, [], "normal");
    if (!r.ok || r.conta.modo !== "parceiro") throw new Error("conta");
    expect(r.conta.faturaUnica).toBe(true);
    const m = mensagemDoValorFinal({ pedidoId: 700, cliente: null, conta: r.conta, parceiro: null }, ANTES);
    expect(m).toContain("com uma só fatura, passada por ele pelo total: 123,00 € com IVA (100,00 € sem IVA).");
    expect(m).not.toMatch(/duas faturas|Fatura da taxa/);
  });

  it("antes do corte: as duas faturas, como hoje", () => {
    const r = contaDoValorFinal(trabalho(A_14) as never, [], "normal");
    if (!r.ok || r.conta.modo !== "parceiro") throw new Error("conta");
    expect(r.conta.faturaUnica).toBeUndefined();
    const m = mensagemDoValorFinal({ pedidoId: 700, cliente: null, conta: r.conta, parceiro: null }, ANTES);
    expect(m).toContain("em duas faturas:");
    expect(m).toContain("• Fatura da taxa da plataforma: 12,30 € (com IVA)");
  });
});

describe("d163 — a adjudicação", () => {
  const n = { total: 123, semIva: 100, formas: ["transferencia"] as const };
  it("diz a fatura única só no trabalho que a tem", () => {
    expect(blocoDoPagamentoAoParceiro({ ...n, faturaUnica: true }, null, null)).toContain(FATURAS_NA_ADJUDICACAO.unica);
    expect(blocoDoPagamentoAoParceiro({ ...n, faturaUnica: true }, null, null)).not.toContain("duas faturas");
    expect(blocoDoPagamentoAoParceiro(n, null, null)).toContain(FATURAS_NA_ADJUDICACAO.duas);
  });
});

describe("d163 — o email ao parceiro quando o cliente confirma", () => {
  it("na fatura única: uma fatura pelo total, e só a taxa, sem IVA, à CLYON", () => {
    const t = textoDoTrabalhoConfirmado({
      pedidoId: 700,
      liquido: 90,
      destino: "em_mao",
      divida: { recebidoDoCliente: 123, iva: 0, comissao: 10, total: 10, noNovoModelo: true, faturaUnica: true },
    });
    expect(t.corpo).toContain("Emita-lhe uma só fatura, pelo total");
    expect(t.corpo).toContain("sem IVA");
    expect(t.corpo).not.toMatch(/IVA dela/);
  });
  it("antes do corte: a taxa e o IVA dela, como hoje", () => {
    const t = textoDoTrabalhoConfirmado({
      pedidoId: 700,
      liquido: 90,
      destino: "em_mao",
      divida: { recebidoDoCliente: 123, iva: 2.3, comissao: 10, total: 12.3, noNovoModelo: true },
    });
    expect(t.corpo).toContain("A taxa da plataforma e o IVA dela são da CLYON");
  });
});

describe("d163 — os textos gerais mudam pela data de hoje", () => {
  it("antes de 16-12 os de 15-11; depois, os da fatura única", () => {
    expect(quemFaturaEmPalavras(ANTES)).toBe(QUEM_FATURA_NO_NOVO_MODELO);
    expect(quemFaturaEmPalavras(DEPOIS)).toBe(QUEM_FATURA_NA_FATURA_UNICA);
    expect(promessaGeral(ANTES)).toBe(PROMESSA_DO_NOVO_MODELO);
    expect(promessaGeral(DEPOIS)).toBe(PROMESSA_DA_FATURA_UNICA);
    expect(comoSePagaNoSite(ANTES)).toBe(COMO_SE_PAGA_NO_NOVO_MODELO);
    expect(comoSePagaNoSite(DEPOIS)).toBe(COMO_SE_PAGA_NA_FATURA_UNICA);
    expect(PROMESSA_DA_FATURA_UNICA.clienteCorpo).toContain("uma só fatura");
    expect(PROMESSA_DA_FATURA_UNICA.clienteCorpo).not.toMatch(/empresa parceira/i);
    expect(PROMESSA_DA_FATURA_UNICA.proComoRecebe).toContain("só a taxa da plataforma, sem IVA");
  });
});
