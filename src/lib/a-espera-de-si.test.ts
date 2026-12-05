import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { porPagarPorNegociacao, temAccaoPorFazer } from "./a-espera-de-si";

/**
 * d227 (CEO e dono, 05-12-2026): «Trabalhos à espera de si» só com acção a
 * sério; «Excluir marcados» pergunta numa janela da página, longe da procura.
 */
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const PAINEL = ler("src/components/admin/AdminPagamentosPanel.tsx");

const DIA = "2026-11-20T10:00:00Z";

describe("temAccaoPorFazer", () => {
  it("modelo novo com a taxa paga (ou quitada) não está à espera de ninguém", () => {
    const t = { novoModelo: true, dividaDoProfissional: 12, confirmadoEm: DIA, clientePagouEm: DIA, comoEntrou: "multibanco" };
    expect(temAccaoPorFazer(t)).toBe(false);
    expect(temAccaoPorFazer(t, 0)).toBe(false);
  });

  it("modelo novo com a taxa por receber está à espera", () => {
    const t = { novoModelo: true, dividaDoProfissional: 18.45, confirmadoEm: DIA, clientePagouEm: null };
    expect(temAccaoPorFazer(t)).toBe(true);
    expect(temAccaoPorFazer(t, 18.45)).toBe(true);
  });

  it("com a lista «A receber dos profissionais» lida, é ela que manda", () => {
    const t = { novoModelo: true, dividaDoProfissional: 18.45, confirmadoEm: DIA, clientePagouEm: null };
    expect(temAccaoPorFazer(t, 0)).toBe(false);
    const pago = { ...t, clientePagouEm: DIA };
    expect(temAccaoPorFazer(pago, 5)).toBe(true);
  });

  it("pago ao profissional em mão e acertado: resolvido", () => {
    const t = { formaDePagamento: "mbway", comoEntrou: "ao_profissional", confirmadoEm: DIA, clientePagouEm: DIA };
    expect(temAccaoPorFazer(t)).toBe(false);
  });

  it("feito mas por confirmar, no modelo novo: a taxa ainda não nasceu — sem acção", () => {
    const t = { novoModelo: true, dividaDoProfissional: 10, confirmadoEm: null, clientePagouEm: null };
    expect(temAccaoPorFazer(t)).toBe(false);
  });

  it("pago à CLYON: por receber, por confirmar ou por pagar ao parceiro conta; fechado não", () => {
    expect(temAccaoPorFazer({ clientePagouEm: null, confirmadoEm: DIA })).toBe(true);
    expect(temAccaoPorFazer({ clientePagouEm: DIA, confirmadoEm: DIA, pagoEm: null })).toBe(true);
    expect(temAccaoPorFazer({ clientePagouEm: DIA, confirmadoEm: DIA, pagoEm: DIA })).toBe(false);
  });

  it("porPagarPorNegociacao soma por negociação e nunca abaixo de zero", () => {
    const m = porPagarPorNegociacao([
      { negociacaoId: 1, porPagar: 5 },
      { negociacaoId: 1, porPagar: 2.5 },
      { negociacaoId: 2, porPagar: -3 },
    ]);
    expect(m.get(1)).toBe(7.5);
    expect(m.get(2)).toBe(0);
    expect(porPagarPorNegociacao(null).size).toBe(0);
  });
});

describe("o ecrã dos Pagamentos", () => {
  it("«à espera de si» filtra pela regra, e os resolvidos ficam à parte, fechados", () => {
    expect(PAINEL).toContain("temAccaoPorFazer(t, porPagarDaDivida.get(Number(t.negociacaoId)))");
    expect(PAINEL).toContain("linhas: g.linhas.filter(accao)");
    expect(PAINEL).toContain("{JA_RESOLVIDOS} · {contam(resolvidosG.linhas).length}");
    expect(PAINEL).toContain("const [verResolvidos, setVerResolvidos] = useState(false);");
    expect(PAINEL).not.toContain("cada um mostra o que lhe falta — confirmar, receber ou pagar");
  });

  it("«Excluir marcados» pergunta numa janela da página, com o motivo lá dentro", () => {
    const i = PAINEL.indexOf("async function excluirMarcados()");
    const f = PAINEL.slice(i, PAINEL.indexOf("\n  }\n", i));
    expect(f).not.toContain("window.confirm(");
    expect(PAINEL).toContain('role="alertdialog"');
    expect(PAINEL).toContain("Não há volta:");
    expect(PAINEL).toContain("<JanelaDeExcluir");
    // O motivo já não é um campo solto ao lado do botão (parecia uma procura).
    expect(PAINEL).not.toContain('placeholder="motivo (obrigatório) — ex.: conta de teste"');
  });
});
