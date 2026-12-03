import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contaDoValorAcordado, ivaPorDentro } from "./pagamento-directo";
import { taxaAPassarAClyon } from "./taxa-a-passar-a-clyon";
import {
  CLIENTE_PAGA_SEM_FATURA,
  TAXA_POR_RECEBER_DO_PARCEIRO,
  contaDoNovoModelo,
  contaFecha,
  fraseDaContaSemFatura,
} from "./conta-do-pagamento";
import { comSemFatura, taxasDaNegociacao } from "./taxas-plataforma";
import { valorFinalParaOParceiro, textosDoValorFinal } from "./valor-final-para-o-parceiro";
import { linhasDasFaturas } from "./faturas-do-trabalho-no-ecra";
import { noNovoModelo, type TrabalhoParaGerir } from "./trabalhos-para-gerir";
import { pagouSemFactura } from "./sem-factura";

/*
 * d205 (CEO e dono, 03-12-2026) — «Sem fatura» no modelo de 15-11. O cliente
 * paga o valor do trabalho (sem IVA por cima). A taxa da plataforma sai dele e
 * é tratada como COM IVA INCLUÍDO: o IVA da taxa (taxa × 23/123) continua
 * registado e a entregar ao Estado — diminui o que fica à CLYON, nunca o que o
 * Estado recebe nem o que o parceiro recebe.
 */

const taxas = { cliente: 0, profissional: 0.1 };
const sf = { ...taxas, semFatura: true };

describe("d205 — a conta sem fatura", () => {
  it("o cliente paga o valor base; o IVA da taxa fica registado, por dentro, e é > 0", () => {
    const c = contaDoValorAcordado(350, sf, "normal")!;
    expect(c.semFatura).toBe(true);
    expect(c.totalAoClienteCent).toBe(35000); // = valor base
    expect(c.aPassarAClyonCent).toBe(3500); // a taxa inteira, IVA incluído
    expect(c.ivaDaTaxaCent).toBe(654); // 35 × 23/123 = 6,544…
    expect(c.ivaDaTaxaCent).toBeGreaterThan(0);
    expect(c.baseDaFaturaDaClyonCent).toBe(3500 - 654); // fica à CLYON
    expect(c.ivaDoProfissionalCent).toBe(0);
  });

  it("o parceiro recebe o mesmo que com fatura (sem IVA)", () => {
    const com = contaDoValorAcordado(350, taxas, "normal")!;
    const sem = contaDoValorAcordado(350, sf, "normal")!;
    expect(sem.baseDoProfissionalCent).toBe(com.baseDoProfissionalCent);
    expect(sem.ficaAoProfissionalCent).toBe(com.baseDoProfissionalCent);
  });

  it("a dívida do parceiro: IVA e taxa em partes, somam a taxa; o cliente pagou o valor", () => {
    const d = taxaAPassarAClyon(350, sf)!;
    expect(d.recebidoDoCliente).toBe(350);
    expect(d.total).toBe(35);
    expect(d.iva).toBe(6.54);
    expect(d.iva).toBeGreaterThan(0);
    expect(Math.round((d.iva + d.comissao) * 100) / 100).toBe(d.total);
    // d188 não se soma: sem fatura o IVA já está dentro da taxa.
    expect(taxaAPassarAClyon(350, sf, "normal", 0, true)).toEqual(d);
  });

  it("tem precedência sobre a fatura única", () => {
    const c = contaDoValorAcordado(350, { ...sf, faturaUnica: true }, "normal")!;
    expect(c.totalAoClienteCent).toBe(35000);
    expect(c.ivaDaTaxaCent).toBe(654);
    expect(c.faturaUnica).toBe(false);
  });

  it("o IVA por dentro arredonda ao cêntimo", () => {
    expect(ivaPorDentro(12300, 2300)).toBe(2300);
    expect(ivaPorDentro(0, 2300)).toBe(0);
  });

  it("a conta em degraus fecha e diz o que o cliente paga, o IVA ao Estado e o que fica à CLYON", () => {
    const c = contaDoNovoModelo(350, sf, "normal", false)!;
    expect(c.semFatura).toBe(true);
    expect(c.total).toBe(350);
    expect(c.iva).toBe(6.54);
    expect(c.clyon).toBe(28.46);
    expect(contaFecha(c)).toBe(true);
    expect(c.degraus[0].rotulo).toBe(CLIENTE_PAGA_SEM_FATURA);
    expect(c.degraus.at(-1)).toMatchObject({ rotulo: TAXA_POR_RECEBER_DO_PARCEIRO, valor: 35, final: true });
    const frase = fraseDaContaSemFatura(c);
    expect(frase).toBe(
      "Cliente paga 350,00 € (IVA incluído na taxa da plataforma) · IVA a entregar ao Estado: 6,54 € · Fica para a CLYON: 28,46 €",
    );
    expect(c.notas.join(" ")).toContain(frase);
  });

  it("a marca da negociação chega às taxas do modelo de 15-11 (e nunca às do antigo)", () => {
    const base = taxasDaNegociacao({ taxaCliente: 0, taxaProfissional: 0.1 });
    expect(comSemFatura(base, 1).semFatura).toBe(true);
    expect(comSemFatura(base, true).semFatura).toBe(true);
    expect(comSemFatura(base, 0)).toBe(base);
    expect(comSemFatura(base, null)).toBe(base);
    expect(taxasDaNegociacao({ taxaCliente: 0, taxaProfissional: 0.1, semFactura: 1 } as never).semFatura).toBeUndefined();
  });

  it("o parceiro vê o valor sem IVA por cima e a taxa com IVA incluído; a fatura do trabalho continua dele", () => {
    const v = valorFinalParaOParceiro(350, sf, "normal")!;
    expect(v.clientePaga).toBe(350);
    expect(v.ficaParaSi).toBe(315);
    expect(v.passaAClyon).toBe(35);
    expect(v.ivaNoQuePassa).toBe(6.54);
    expect(textosDoValorFinal(v).passaAClyon).toContain("IVA incluído");
    const linhas = linhasDasFaturas(350, sf, "normal")!;
    expect(linhas[0].quemJunta).toMatch(/obrigação de faturar o trabalho continua a ser do parceiro/);
  });
});

function trabalho(extra: Partial<TrabalhoParaGerir> = {}): TrabalhoParaGerir {
  return {
    negociacaoId: 1,
    pedidoId: 595,
    providerId: 7,
    cliente: null,
    telefoneDoCliente: null,
    cidade: null,
    servico: null,
    profissional: "Parceiro de teste",
    contaDeTeste: false,
    valorAcordado: 350,
    taxas: sf,
    clientePaga: 350,
    declarado: null,
    profissionalRecebe: 315,
    dividaDoProfissional: null,
    ivaIncluido: true,
    semFactura: true,
    podeMudarFactura: true,
    porqueNaoMudaFactura: null,
    pagouSemFactura: true,
    motivoSemFactura: "motivo de teste",
    formaDePagamento: "plataforma",
    comoEntrou: null,
    clientePagouEm: null,
    confirmadoEm: "2026-11-20T12:00:00.000Z",
    pagoEm: null,
    fase: "a_receber",
    recebido: false,
    dataDoTrabalho: null,
    feitoEm: null,
    pedidoCriadoEm: null,
    agendadoPara: null,
    conta: null,
    taxaAbaixo: null,
    taxaEmMao: null,
    correccao: null,
    ...extra,
  };
}

describe("d205 — nos Pagamentos", () => {
  it("o botão volta, activo, enquanto a taxa não foi paga; o total do cliente = valor base", () => {
    const t = noNovoModelo(trabalho(), { regimeDoProfissional: "normal" });
    expect(t.podeMudarFactura).toBe(true);
    expect(t.porqueNaoMudaFactura).toBeNull();
    expect(t.clientePaga).toBe(350);
    expect(t.dividaDoProfissional).toBe(35);
    expect(t.conta?.semFatura).toBe(true);
    expect(t.conta?.iva).toBeGreaterThan(0);
  });

  it("antes de marcar, diz o que fica sem fatura", () => {
    const t = noNovoModelo(trabalho({ taxas, semFactura: false }), {});
    expect(t.seSemFatura).toEqual({ total: 350, iva: 6.54, clyon: 28.46, profissional: 315 });
  });

  it("trava depois de o parceiro pagar a taxa (toda ou uma parte), e em dinheiro", () => {
    expect(noNovoModelo(trabalho({ clientePagouEm: "2026-11-21T10:00:00.000Z", comoEntrou: "multibanco" }), {}).podeMudarFactura).toBe(false);
    expect(noNovoModelo(trabalho(), {}, 6.54).podeMudarFactura).toBe(false);
    expect(noNovoModelo(trabalho({ formaDePagamento: "dinheiro" }), {}).podeMudarFactura).toBe(false);
  });

  it("volta a contar como «sem fatura» no mês", () => {
    expect(pagouSemFactura({ semFactura: 1 }, "2026-11-20T12:00:00.000Z")).toBe(true);
  });

  it("o botão é só do administrador e pede o motivo", () => {
    const rota = readFileSync(join(__dirname, "..", "app", "api", "admin", "pagamentos", "factura", "route.ts"), "utf8");
    expect(rota).toContain("requireAdminGeral");
    expect(rota).toContain("lerMotivoSemFactura");
  });
});
