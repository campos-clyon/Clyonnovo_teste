import { describe, expect, it } from "vitest";
import {
  FATURA_UNICA_DESDE,
  FATURA_UNICA_DESDE_POR_EXTENSO,
  faturaUnicaDaNegociacao,
  faturaUnicaEmVigor,
  aceitouTermosDoModeloDe15_11,
  VERSAO_DOS_TERMOS,
  VERSAO_DOS_TERMOS_POR_EXTENSO,
} from "./novo-modelo";
import { contaDoPagamentoDirecto, contaDoValorAcordado } from "./pagamento-directo";
import { comAFaturaDeAgora, taxasDaNegociacao, type Taxas } from "./taxas-plataforma";
import { taxaAPassarAClyon } from "./taxa-a-passar-a-clyon";
import { totalAoCliente, precoDoNovoModelo } from "./total-ao-cliente";
import { contaDoNovoModelo } from "./conta-do-pagamento";

/**
 * d163 (CEO e dono, 30-11-2026) — A FATURA ÚNICA, nos trabalhos contratados a
 * partir de 00:00 de 16-12-2026 em Lisboa. As contas antes e depois do corte,
 * nos dois regimes, ao cêntimo: o cliente, o parceiro e a CLYON.
 */

const ANTES = new Date("2026-12-15T23:59:59Z");
const DEPOIS = new Date("2026-12-16T00:00:00Z");
const HOJE = new Date("2026-11-30T12:00:00Z");
const TAXAS: Taxas = { cliente: 0, profissional: 0.1 };
const UNICA: Taxas = { ...TAXAS, faturaUnica: true };

describe("d163 — a data do corte", () => {
  it("é 00:00 de 16-12-2026 em Lisboa (UTC em Dezembro) e os textos dizem-na", () => {
    expect(FATURA_UNICA_DESDE.toISOString()).toBe("2026-12-16T00:00:00.000Z");
    expect(FATURA_UNICA_DESDE_POR_EXTENSO).toBe("16 de dezembro de 2026");
    expect(faturaUnicaEmVigor(ANTES)).toBe(false);
    expect(faturaUnicaEmVigor(DEPOIS)).toBe(true);
  });

  it("antes do corte nunca é fatura única, nem para um contrato «do futuro»", () => {
    expect(faturaUnicaDaNegociacao({ contratadaEm: "2026-12-20 10:00:00" }, HOJE)).toBe(false);
    expect(faturaUnicaDaNegociacao(null, HOJE)).toBe(false);
    expect(faturaUnicaDaNegociacao({ estado: "aberta" }, ANTES)).toBe(false);
  });

  it("depois do corte decide a data do contrato: os contratados antes ficam como estão", () => {
    // contratadaEm vem da base em UTC, sem fuso.
    expect(faturaUnicaDaNegociacao({ estado: "acordada", contratadaEm: "2026-12-15 23:59:59" }, DEPOIS)).toBe(false);
    expect(faturaUnicaDaNegociacao({ estado: "acordada", contratadaEm: "2026-12-16 00:00:00" }, DEPOIS)).toBe(true);
    expect(faturaUnicaDaNegociacao({ estado: "acordada", contratadaEm: new Date("2026-12-01T10:00:00Z") }, new Date("2027-03-01T00:00:00Z"))).toBe(false);
  });

  it("por contratar, ou sem negociação, contrata-se agora", () => {
    expect(faturaUnicaDaNegociacao({ estado: "aberta", createdAt: "2026-12-01 10:00:00" }, DEPOIS)).toBe(true);
    expect(faturaUnicaDaNegociacao({ estado: "aguarda_contratacao" }, DEPOIS)).toBe(true);
    expect(faturaUnicaDaNegociacao(null, DEPOIS)).toBe(true);
  });

  it("sem o dia de hoje não há relógio escondido: decidem as datas da negociação", () => {
    expect(faturaUnicaDaNegociacao({ estado: "aberta", createdAt: "2026-12-17 10:00:00" })).toBe(true);
    expect(faturaUnicaDaNegociacao({ estado: "aberta", createdAt: "2026-12-10 10:00:00" })).toBe(false);
    expect(faturaUnicaDaNegociacao({ estado: "acordada", contratadaEm: "2026-12-16 00:00:01" })).toBe(true);
    expect(faturaUnicaDaNegociacao(null)).toBe(false);
    expect(taxasDaNegociacao({ taxaProfissional: 0.1, estado: "aberta", createdAt: "2026-12-10 10:00:00" })).toEqual({ cliente: 0.05, profissional: 0.1 });
  });

  it("contratada sem data (Trabalho CLYON): pela atribuição ou pela criação; sem nada, fica como estava", () => {
    expect(faturaUnicaDaNegociacao({ estado: "acordada", atribuidaEm: "2026-12-17 09:00:00" }, DEPOIS)).toBe(true);
    expect(faturaUnicaDaNegociacao({ estado: "acordada", atribuidaEm: "2026-12-10 09:00:00", createdAt: "2026-12-20 09:00:00" }, DEPOIS)).toBe(false);
    expect(faturaUnicaDaNegociacao({ estado: "acordada", createdAt: "2026-12-17 09:00:00" }, DEPOIS)).toBe(true);
    expect(faturaUnicaDaNegociacao({ estado: "acordada" }, DEPOIS)).toBe(false);
  });

  it("as taxas da negociação levam a resposta — e só quando é verdade (a forma de sempre antes do corte)", () => {
    const linha = { taxaCliente: 0, taxaProfissional: 0.1, estado: "acordada", contratadaEm: "2026-12-16 08:00:00" };
    expect(taxasDaNegociacao(linha, HOJE)).toEqual({ cliente: 0, profissional: 0.1 });
    expect(taxasDaNegociacao(linha, DEPOIS)).toEqual({ cliente: 0, profissional: 0.1, faturaUnica: true });
    expect(taxasDaNegociacao({ ...linha, contratadaEm: "2026-12-15 08:00:00" }, DEPOIS)).toEqual({ cliente: 0, profissional: 0.1 });
    expect(comAFaturaDeAgora(TAXAS, HOJE)).toEqual(TAXAS);
    expect(comAFaturaDeAgora(TAXAS, DEPOIS)).toEqual(UNICA);
  });
});

describe("d163 — a proposta de 100 € de trabalho (taxa de 10 %), antes e depois", () => {
  const conta = (regime: "normal" | "isento", taxas: Taxas) => contaDoValorAcordado(100, taxas, regime)!;

  it("parceiro com IVA: o cliente paga o mesmo (123,00 €); a referência desce para a taxa sem IVA", () => {
    const antes = conta("normal", TAXAS);
    const depois = conta("normal", UNICA);
    // Antes: duas faturas ao cliente — 90 + 20,70 de IVA e 10 + 2,30 de IVA.
    expect(antes.faturaUnica).toBe(false);
    expect(antes.faturaDoProfissionalCent).toBe(11070);
    expect(antes.faturaDaClyonCent).toBe(1230);
    expect(antes.totalAoClienteCent).toBe(12300);
    expect(antes.aPassarAClyonCent).toBe(1230);
    // Depois: uma fatura do parceiro ao cliente, 100 + 23 de IVA; a da CLYON ao parceiro, 10 sem IVA.
    expect(depois.faturaUnica).toBe(true);
    expect(depois.baseDaFaturaDoProfissionalCent).toBe(10000);
    expect(depois.ivaDoProfissionalCent).toBe(2300);
    expect(depois.faturaDoProfissionalCent).toBe(12300);
    expect(depois.totalAoClienteCent).toBe(12300);
    expect(depois.ivaDaTaxaCent).toBe(0);
    expect(depois.faturaDaClyonCent).toBe(1000);
    expect(depois.aPassarAClyonCent).toBe(1000);
    // O parceiro: fica com 90 sem IVA nos dois (o IVA que recebe entrega-o ao Estado).
    expect(antes.ficaAoProfissionalCent - antes.ivaDoProfissionalCent).toBe(9000);
    expect(depois.ficaAoProfissionalCent - depois.ivaDoProfissionalCent).toBe(9000);
    expect(depois.liquidoDoProfissionalCent).toBe(antes.liquidoDoProfissionalCent);
    // A CLYON: 10 € nos dois (antes, os 2,30 de IVA iam para o Estado).
    expect(antes.aPassarAClyonCent - antes.ivaDaTaxaCent).toBe(1000);
    expect(depois.aPassarAClyonCent - depois.ivaDaTaxaCent).toBe(1000);
  });

  it("parceiro isento: o cliente paga 100,00 € em vez de 102,30 €; o parceiro fica com o mesmo", () => {
    const antes = conta("isento", TAXAS);
    const depois = conta("isento", UNICA);
    expect(antes.totalAoClienteCent).toBe(10230);
    expect(antes.aPassarAClyonCent).toBe(1230);
    expect(depois.totalAoClienteCent).toBe(10000);
    expect(depois.faturaDoProfissionalCent).toBe(10000);
    expect(depois.ivaDoProfissionalCent).toBe(0);
    expect(depois.aPassarAClyonCent).toBe(1000);
    expect(antes.ficaAoProfissionalCent).toBe(9000);
    expect(depois.ficaAoProfissionalCent).toBe(9000);
  });

  it("a referência ao parceiro (o valor em atraso) leva só a taxa: IVA 0, sem a parte do IVA", () => {
    const a = taxaAPassarAClyon(100, TAXAS, "normal")!;
    const d = taxaAPassarAClyon(100, UNICA, "normal")!;
    expect(a).toMatchObject({ iva: 2.3, comissao: 10, total: 12.3 });
    expect(d).toMatchObject({ iva: 0, comissao: 10, total: 10 });
    // Não depende do regime, como antes.
    expect(taxaAPassarAClyon(100, UNICA, "isento")).toMatchObject({ iva: 0, comissao: 10, total: 10 });
  });

  it("o total ao cliente diz que é uma fatura só, e o preço em linhas não conta a taxa duas vezes", () => {
    const t = totalAoCliente(100, UNICA, "normal")!;
    expect(t).toMatchObject({ total: 123, semIva: 100, iva: 23, faturaDoParceiro: 123, faturaDaTaxa: 10, ivaDaTaxa: 0, faturaUnica: true });
    const p = precoDoNovoModelo(t);
    expect(p).toMatchObject({ servico: 90, taxa: 10, semIva: 100, iva: 23, total: 123 });
    expect(totalAoCliente(100, TAXAS, "normal")!.faturaUnica).toBeUndefined();
    expect(precoDoNovoModelo(totalAoCliente(100, TAXAS, "normal")!)).toMatchObject({ servico: 90, taxa: 10, semIva: 100, total: 123 });
  });

  it("a conta do backoffice: fica com o profissional o total menos a taxa; a taxa sem IVA, faturada ao parceiro", () => {
    const c = contaDoNovoModelo(100, UNICA, "normal", false)!;
    expect(c.total).toBe(123);
    expect(c.iva).toBe(0);
    expect(c.profissional).toBe(113);
    const final = c.degraus[c.degraus.length - 1];
    expect(final.valor).toBe(10);
    expect(final.nota).toMatch(/sem IVA/);
    expect(final.nota).not.toMatch(/empresa parceira/i);
  });
});

describe("d163 — ao cêntimo, em muitos valores: ninguém perde, o cliente nunca paga mais de 1 cêntimo", () => {
  const valoresEmCent = [1, 7, 99, 333, 1234, 4999, 5001, 10001, 12345, 35000, 43333, 99999, 123457, 250001];
  for (let v = 100; v <= 60000; v += 137) valoresEmCent.push(v);
  const taxas: Taxas[] = [
    { cliente: 0, profissional: 0.1 },
    { cliente: 0, profissional: 0.15 },
    { cliente: 0.05, profissional: 0.06 },
    { cliente: 0, profissional: 0.12345678 },
  ];

  it("com IVA: o total fica a ±1 cêntimo do de antes; o líquido do parceiro e a parte da CLYON não mudam", () => {
    for (const t of taxas) {
      for (const cent of valoresEmCent) {
        const a = contaDoPagamentoDirecto({ servicoCent: cent, taxas: t, regime: "normal" });
        const d = contaDoPagamentoDirecto({ servicoCent: cent, taxas: { ...t, faturaUnica: true }, regime: "normal" });
        if (!a.ok || !d.ok) throw new Error("conta falhou");
        expect(Math.abs(d.conta.totalAoClienteCent - a.conta.totalAoClienteCent)).toBeLessThanOrEqual(1);
        // O parceiro: o que recebe, menos o IVA que entrega e menos o que passa à CLYON = a base dele.
        expect(d.conta.totalAoClienteCent - d.conta.ivaDoProfissionalCent - d.conta.aPassarAClyonCent).toBe(a.conta.baseDoProfissionalCent);
        expect(a.conta.totalAoClienteCent - a.conta.ivaDoProfissionalCent - a.conta.ivaDaTaxaCent - (a.conta.aPassarAClyonCent - a.conta.ivaDaTaxaCent)).toBe(a.conta.baseDoProfissionalCent);
        // A CLYON: a mesma parte, sem IVA.
        expect(d.conta.aPassarAClyonCent).toBe(a.conta.aPassarAClyonCent - a.conta.ivaDaTaxaCent);
        // Um IVA só, de uma fatura: 23 % de (base + taxa), arredondado ao meio cêntimo.
        expect(d.conta.ivaDoProfissionalCent).toBe(Math.floor((d.conta.baseDaFaturaDoProfissionalCent * 2300 + 5000) / 10000));
      }
    }
  });

  it("isento: o cliente paga exactamente o IVA da taxa a menos; o parceiro fica com o mesmo", () => {
    for (const t of taxas) {
      for (const cent of valoresEmCent) {
        const a = contaDoPagamentoDirecto({ servicoCent: cent, taxas: t, regime: "isento" });
        const d = contaDoPagamentoDirecto({ servicoCent: cent, taxas: { ...t, faturaUnica: true }, regime: "isento" });
        if (!a.ok || !d.ok) throw new Error("conta falhou");
        expect(d.conta.totalAoClienteCent).toBe(a.conta.totalAoClienteCent - a.conta.ivaDaTaxaCent);
        expect(d.conta.ficaAoProfissionalCent).toBe(a.conta.ficaAoProfissionalCent);
        expect(d.conta.ivaDoProfissionalCent).toBe(0);
      }
    }
  });

  it("a reserva do valor único (d39) entra na fatura do parceiro; negativa, a CLYON fatura zero e o crédito fica igual", () => {
    const pos = contaDoPagamentoDirecto({ servicoCent: 10000, taxas: UNICA, regime: "normal", reservaCent: 500 });
    const neg = contaDoPagamentoDirecto({ servicoCent: 10000, taxas: UNICA, regime: "normal", reservaCent: -1500 });
    const negAntes = contaDoPagamentoDirecto({ servicoCent: 10000, taxas: TAXAS, regime: "normal", reservaCent: -1500 });
    if (!pos.ok || !neg.ok || !negAntes.ok) throw new Error("conta falhou");
    expect(pos.conta.baseDaFaturaDoProfissionalCent).toBe(10500);
    expect(pos.conta.aPassarAClyonCent).toBe(1500);
    expect(neg.conta.faturaDaClyonCent).toBe(0);
    expect(neg.conta.creditoAoProfissionalCent).toBe(500);
    expect(neg.conta.creditoAoProfissionalCent).toBe(negAntes.conta.creditoAoProfissionalCent);
    expect(neg.conta.totalAoClienteCent).toBe(negAntes.conta.totalAoClienteCent);
  });
});

describe("d163 — a versão dos Termos", () => {
  it("a nova é a de 30-11 e não mexe no prazo do regime de IVA de quem aceitou a de 15-11", () => {
    expect(VERSAO_DOS_TERMOS).toBe("2026-11-30");
    expect(VERSAO_DOS_TERMOS_POR_EXTENSO).toBe("30 de novembro de 2026");
    expect(aceitouTermosDoModeloDe15_11("2026-11-15")).toBe(true);
    expect(aceitouTermosDoModeloDe15_11("2026-11-30")).toBe(true);
    expect(aceitouTermosDoModeloDe15_11("2026-10-01")).toBe(false);
    expect(aceitouTermosDoModeloDe15_11(null)).toBe(false);
  });
});
