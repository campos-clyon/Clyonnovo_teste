import { describe, it, expect } from "vitest";
import { dinheiroDoInicio, type GanhoDoTrabalho } from "./dinheiro-do-inicio";
import { contasDoMes, dividirEntrada, type DadosDasContas, type EntradaDaPlataforma } from "./financas-do-mes";
import { taxaAPassarAClyon } from "./taxa-a-passar-a-clyon";
import { comissaoDaClyon, TAXAS_DE_ORIGEM } from "./taxas-plataforma";

/**
 * d235 — 06-12-2026. O Início conta as taxas do ano pelo DIA DO TRABALHO FEITO
 * (o que a CLYON ganhou: `lucroDoTrabalho`), as Finanças pelo DIA DO PAGAMENTO
 * (o que a CLYON recebeu: `dividirEntrada`). A base é a mesma — a taxa sem IVA
 * (`comissaoDaClyon` = base da fatura de `taxaAPassarAClyon`) —; o que difere é
 * o dia e o que ainda não foi passado. Estes testes obrigam as duas contas a
 * coincidir sobre os mesmos trabalhos e explicam a diferença. Dados inventados.
 */

const ACORDADOS = [60, 120, 250, 480, 1200];

function entradaDoPassado(pedidoId: number, dia: string, acordado: number, parte = 1): EntradaDaPlataforma {
  const p = taxaAPassarAClyon(acordado, TAXAS_DE_ORIGEM)!;
  return dividirEntrada({
    id: pedidoId,
    pedidoId,
    dia,
    metodo: "pro_mbway",
    valor: (p.iva + p.comissao) * parte,
    formaDoTrabalho: null,
    trid: null,
    parte: null,
    comissaoEupago: null,
    conta: null,
    passagemDoNovoModelo: { iva: p.iva, comissao: p.comissao },
  });
}

const ganho = (pedidoId: number, dia: string, acordado: number): GanhoDoTrabalho => ({
  pedidoId,
  dia,
  ganho: comissaoDaClyon(acordado, TAXAS_DE_ORIGEM),
  semValor: false,
});

function taxasDasFinancasNoAno(entradas: EntradaDaPlataforma[], ano: number): number {
  const d: DadosDasContas = { entradas, movimentos: [], categorias: [], gastos: [], assistentes: [] };
  let s = 0;
  for (let m = 1; m <= 12; m++) s += contasDoMes(d, `${ano}-${String(m).padStart(2, "0")}`).receita.taxas;
  return Math.round(s * 100) / 100;
}

function taxasDoInicioNoAno(trabalhos: GanhoDoTrabalho[], hoje: string): number {
  const d: DadosDasContas = { entradas: [], movimentos: [], categorias: [], gastos: [], assistentes: [] };
  return dinheiroDoInicio({ trabalhos, contas: d, hoje }).ano.bruto;
}

describe("a mesma base: a taxa sem IVA", () => {
  it("a taxa do trabalho é a mesma conta no Início e na fatura que o parceiro passa", () => {
    for (const a of ACORDADOS) {
      expect(taxaAPassarAClyon(a, TAXAS_DE_ORIGEM)!.comissao).toBe(comissaoDaClyon(a, TAXAS_DE_ORIGEM));
    }
  });
});

describe("as taxas do ano — Início (dia do trabalho) e Finanças (dia do pagamento)", () => {
  const hoje = "2026-12-06";

  it("com tudo passado no mesmo ano, as duas contas dão o mesmo total", () => {
    const dias = ["2026-02-10", "2026-05-03", "2026-08-21", "2026-11-28", "2026-12-01"];
    const trabalhos = ACORDADOS.map((a, i) => ganho(i + 1, dias[i], a));
    // pagos uns dias depois, às vezes noutro mês
    const entradas = ACORDADOS.map((a, i) => entradaDoPassado(i + 1, dias[i], a));
    expect(taxasDoInicioNoAno(trabalhos, hoje)).toBe(taxasDasFinancasNoAno(entradas, 2026));
    expect(taxasDasFinancasNoAno(entradas, 2026)).toBeGreaterThan(0);
  });

  it("o que o parceiro ainda não passou conta no Início e não nas Finanças — é toda a diferença", () => {
    const trabalhos = ACORDADOS.map((a, i) => ganho(i + 1, "2026-10-15", a));
    const passados = [0, 1, 2];
    const entradas = passados.map((i) => entradaDoPassado(i + 1, "2026-11-03", ACORDADOS[i]));
    const inicio = taxasDoInicioNoAno(trabalhos, hoje);
    const financas = taxasDasFinancasNoAno(entradas, 2026);
    const porPassar = ACORDADOS.filter((_, i) => !passados.includes(i)).reduce((s, a) => s + comissaoDaClyon(a, TAXAS_DE_ORIGEM), 0);
    expect(inicio - financas).toBeCloseTo(porPassar, 2);
  });

  it("um trabalho feito em Dezembro e pago em Janeiro cai em anos diferentes, só no ano do dia que cada um conta", () => {
    const trabalhos = [ganho(1, "2026-12-30", 250)];
    const entradas = [entradaDoPassado(1, "2027-01-04", 250)];
    expect(taxasDoInicioNoAno(trabalhos, "2026-12-31")).toBe(comissaoDaClyon(250, TAXAS_DE_ORIGEM));
    expect(taxasDasFinancasNoAno(entradas, 2026)).toBe(0);
    expect(taxasDasFinancasNoAno(entradas, 2027)).toBe(comissaoDaClyon(250, TAXAS_DE_ORIGEM));
  });
});
