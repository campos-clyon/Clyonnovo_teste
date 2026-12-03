import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { horaEscritaNormalizada, lerHoraEscrita, mascaraDaHora } from "./hora-escrita";
import { clienteDasHoras, horasFaturadas, intervaloDasHoras, lerHora, resumoDasHoras, totalDasHoras } from "./horas-do-trabalho";
import { horaEscrita } from "./registo-real";
import { contaDoValorAcordado } from "./pagamento-directo";
import { sePagaPelaNegociacao } from "./trabalho-clyon-paga-se";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8").replace(/\r\n/g, "\n");

describe("d204 — a hora escrita à mão", () => {
  it("lê as maneiras de escrever uma hora", () => {
    const casos: Array<[string, string | null]> = [
      ["12", "12:00"],
      ["9", "09:00"],
      ["12h", "12:00"],
      ["1215", "12:15"],
      ["915", "09:15"],
      ["0915", "09:15"],
      ["12h15", "12:15"],
      ["12:15", "12:15"],
      ["12.15", "12:15"],
      ["12,15", "12:15"],
      [" 12 : 15 ", "12:15"],
      ["24:00", null],
      ["12:60", null],
      ["12:1", null],
      ["abc", null],
      ["", null],
    ];
    for (const [escrito, esperado] of casos) expect(horaEscritaNormalizada(escrito), escrito).toBe(esperado);
  });

  it("a máscara põe o «:» sozinho enquanto se escreve", () => {
    const passos: Array<[string, string]> = [
      ["1", "1"],
      ["12", "12"],
      ["121", "12:1"],
      ["1215", "12:15"],
      ["12155", "12:15"],
      ["915", "9:15"],
      ["9h", "9:"],
      ["12h15", "12:15"],
      ["12.15", "12:15"],
      ["12:", "12:"],
    ];
    for (const [escrito, esperado] of passos) expect(mascaraDaHora(escrito), escrito).toBe(esperado);
    // O que a máscara deixa no fim lê-se.
    expect(lerHoraEscrita(mascaraDaHora("1215"))).toEqual({ h: 12, m: 15 });
  });

  it("as leituras de sempre passam pela mesma (horas do trabalho, registo real)", () => {
    expect(lerHora("1215")).toEqual({ h: 12, m: 15 });
    expect(lerHora("12h")).toEqual({ h: 12, m: 0 });
    expect(horaEscrita("1457")).toBe("14:57");
    const r = intervaloDasHoras({ dia: "2026-12-03", inicio: "1215", fim: "14h57" }, new Date("2026-12-03T20:00:00Z"));
    expect(r.ok && r.intervalo.minutos).toBe(162);
  });
});

describe("d204 — o #717: a conta das horas", () => {
  it("12:15 → 14:57 = 2 h 42 → 2,75 h (ao quarto de hora, acima do mínimo de 2 h)", () => {
    expect(horasFaturadas(162)).toBe(2.75);
    expect(totalDasHoras(58, 2.75)).toBe(159.5);
    // Abaixo do mínimo, cobra-se o mínimo.
    expect(horasFaturadas(70)).toBe(2);
  });

  it("parceiro isento, modelo de 15-11: só a taxa leva IVA — o cliente paga 163,17 €", () => {
    const taxas = { cliente: 0, profissional: 0.1 };
    const c = contaDoValorAcordado(159.5, taxas, "isento")!;
    expect(c.faturaDoProfissionalCent).toBe(14355);
    expect(c.taxaCent).toBe(1595);
    expect(c.ivaDaTaxaCent).toBe(367);
    expect(c.faturaDaClyonCent).toBe(1962);
    expect(c.totalAoClienteCent).toBe(16317);
    const cliente = clienteDasHoras(159.5, taxas, "iva_incluido", { regime: "isento" });
    expect(cliente.total).toBe(163.17);
    expect(cliente.aPagar).toBe(163.17);
  });

  it("o resumo das horas diz o que o cliente paga pela mesma conta, e não 196,19 €", () => {
    const linha = {
      horasInicioEm: "2026-12-03T12:15:00Z",
      horasFimEm: "2026-12-03T14:57:00Z",
      horasMinutos: 162,
      horasFaturadas: 2.75,
      valorPorHora: 58,
      valorDasHoras: 159.5,
      horasMarcadasEm: "2026-12-03T20:00:00Z",
      valorAcordado: 58,
    };
    const r = resumoDasHoras(linha, { cliente: 0, profissional: 0.1 }, "iva_incluido", { regime: "isento" })!;
    expect(r.cliente.total).toBe(163.17);
    expect(r.textoParaAEquipa).toContain("163,17 €");
    expect(r.textoParaAEquipa).not.toContain("196,19");
    // Sem o modelo novo, a conta de sempre.
    expect(resumoDasHoras(linha, { cliente: 0, profissional: 0.1 }, "iva_incluido")!.cliente.total).toBe(196.19);
  });

  it("um Trabalho CLYON à hora com as horas confirmadas continua a pagar-se pela negociação", () => {
    const pedido = { valorFixoClyon: 58, taxaClyon: 0.1 };
    expect(sePagaPelaNegociacao(pedido, { valorAcordado: 58 })).toBe(true);
    expect(sePagaPelaNegociacao(pedido, { valorAcordado: 159.5, valorPorHora: 58, horasConfirmadasEm: "2026-12-03T20:00:00Z" })).toBe(true);
    expect(sePagaPelaNegociacao(pedido, { valorAcordado: 159.5, valorPorHora: 58 })).toBe(false);
  });

  it("a folha preenchida pela equipa num Trabalho CLYON confirma-se pela CLYON, pela porta de sempre", () => {
    const rota = ler("../app/api/admin/negociacoes/horas/route.ts");
    expect(rota).toMatch(/r\.status === 200 && trabalhoClyon[\s\S]{0,400}confirmarAsHoras\(\{[\s\S]{0,200}por: "clyon"/);
  });
});

describe("d204 — o #725: o mínimo de horas vem do site, não da app compilada", () => {
  it("a rota manda o aviso da base com o MINIMO_DE_HORAS de hoje, e a app usa-o", () => {
    const rota = ler("../app/api/profissionais/meus-pedidos/route.ts");
    expect(rota).toContain("avisoDaBaseAoProfissional: avisoDaBase(lerBase(");
    const app = ler("../../app-pro/src/lib/trabalhos.ts");
    expect(app).toContain("t.avisoDaBaseAoProfissional !== undefined ? t.avisoDaBaseAoProfissional : avisoDaBase(");
  });
  it("o aviso diz o mínimo da tabela (2 h desde a d192)", async () => {
    const { avisoDaBase } = await import("./base-do-preco");
    const { MINIMO_DE_HORAS } = await import("./tabela-das-mudancas");
    expect(avisoDaBase("hora")).toContain(`mínimo ${MINIMO_DE_HORAS} horas`);
  });
});

describe("d204 — à hora, o preço por hora do Trabalho CLYON não se troca pelo total", () => {
  it("com as horas confirmadas não há «valor desalinhado» nem o preço do pedido acompanha", async () => {
    const { precoClyonAcompanha, precoClyonDesalinhado, precoDoTrabalhoClyonDaLinha } = await import("./corrigir-trabalho-clyon");
    const linha = { ofertaClyon: "x", valorFixoClyon: "58.00", taxaClyon: "0.10", precoClienteClyon: "58.00", valorPorHora: "58.00", horasConfirmadasEm: new Date() };
    const t = precoDoTrabalhoClyonDaLinha(linha);
    expect(precoClyonDesalinhado(t, 159.5)).toBe(false);
    expect(precoClyonAcompanha(t, 170)).toBeNull();
    // Sem as horas confirmadas, como sempre.
    const antes = precoDoTrabalhoClyonDaLinha({ ...linha, horasConfirmadasEm: null });
    expect(precoClyonDesalinhado(antes, 159.5)).toBe(true);
  });
});
