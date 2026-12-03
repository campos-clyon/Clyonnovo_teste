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

describe("d204 fase 2 — vários dias, a mesma conta em todo o lado", () => {
  it("dois dias somam-se e as horas faturadas contam-se uma vez, sobre a soma", async () => {
    const { lerDiasDasHoras, diasParaGravar } = await import("./dias-das-horas");
    const agora = new Date("2026-12-05T20:00:00Z");
    const r = lerDiasDasHoras(
      [
        { dia: "2026-12-03", inicio: "9", fim: "1630" },
        { dia: "2026-12-04", inicio: "08h00", fim: "9:10" },
      ],
      agora,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.horas.minutos).toBe(450 + 70);
    expect(r.horas.horasFaturadas).toBe(8.75);
    expect(diasParaGravar(r.horas)).toContain("2026-12-04");
    // Dia repetido e sobreposição recusam-se.
    expect(lerDiasDasHoras([{ dia: "2026-12-03", inicio: "9", fim: "10" }, { dia: "2026-12-03", inicio: "11", fim: "12" }], agora).ok).toBe(false);
  });

  it("um dia curto conta o mínimo do trabalho, não de cada dia", async () => {
    const { lerDiasDasHoras } = await import("./dias-das-horas");
    const r = lerDiasDasHoras([{ dia: "2026-12-03", inicio: "9", fim: "10" }], new Date("2026-12-05T20:00:00Z"));
    expect(r.ok && r.horas.horasFaturadas).toBe(2);
  });

  it("os ecrãs mandam o mesmo corpo: um dia como sempre, vários em `dias`", async () => {
    const { corpoDosDias, diaAcrescentado, diasIniciais } = await import("./dias-das-horas");
    expect(corpoDosDias([{ dia: "2026-12-03", inicio: "12:15", fim: "14:57" }])).toEqual({ dia: "2026-12-03", inicio: "12:15", fim: "14:57" });
    expect(corpoDosDias([{ dia: "2026-12-03", inicio: "9", fim: "17" }, { dia: "2026-12-04", inicio: "9", fim: "12" }]).dias?.length).toBe(2);
    expect(diaAcrescentado([{ dia: "2026-12-31", inicio: "", fim: "" }], "2026-12-31").dia).toBe("2027-01-01");
    expect(diasIniciais({ dia: null, inicio: "", fim: "" }, "2026-12-03")).toEqual([{ dia: "2026-12-03", inicio: "", fim: "" }]);
  });

  it("o resumo diz os dias, um a um", () => {
    const linha = {
      horasInicioEm: "2026-12-03T09:00:00Z",
      horasFimEm: "2026-12-04T12:00:00Z",
      horasMinutos: 660,
      horasFaturadas: 11,
      valorPorHora: 50,
      valorDasHoras: 550,
      horasMarcadasEm: "2026-12-04T20:00:00Z",
      valorAcordado: 50,
      horasDiasJson: JSON.stringify([
        { dia: "2026-12-03", inicio: "2026-12-03T09:00:00Z", fim: "2026-12-03T17:00:00Z", pausaMin: 0 },
        { dia: "2026-12-04", inicio: "2026-12-04T09:00:00Z", fim: "2026-12-04T12:00:00Z", pausaMin: 0 },
      ]),
    };
    const r = resumoDasHoras(linha, { cliente: 0, profissional: 0.1 }, "iva_incluido", { regime: "isento" })!;
    expect(r.dias.length).toBe(2);
    expect(r.textoParaOCliente).toContain("em 2 dias");
  });
});

describe("d204 fase 2 — no dia do trabalho, sem o «Cheguei»", () => {
  it("o dia chegou (Lisboa) ou passou; antes, não; sem dia, não", async () => {
    const { jaEODiaDoTrabalho } = await import("./varios-dias");
    const dias = [{ dia: "2026-12-03", inicio: "2026-12-03T09:00:00Z" }];
    expect(jaEODiaDoTrabalho(dias, new Date("2026-12-03T00:30:00Z"))).toBe(true);
    expect(jaEODiaDoTrabalho(dias, new Date("2026-12-10T10:00:00Z"))).toBe(true);
    expect(jaEODiaDoTrabalho(dias, new Date("2026-12-02T23:00:00Z"))).toBe(false);
    expect(jaEODiaDoTrabalho([], new Date())).toBe(false);
  });

  it("o servidor deixa marcar num Trabalho CLYON e abre o pedido na folha", () => {
    const h = ler("./horas-no-servidor.ts");
    expect(h).not.toContain("Num Trabalho CLYON as horas combinam-se com a CLYON.");
    expect(h).toContain("const chegadaOk = jaEODia || podeMostrarConcluir(linha, trabalhoClyon);");
    const rota = ler("../app/api/profissionais/meus-pedidos/route.ts");
    expect(rota).toContain("abrirNaFolha: l.estado === \"acordada\" && l.confirmadoEm == null && jaEODia && !horasMarcadas(l),");
    expect(rota).toContain("diaDoTrabalhoChegou: jaEODiaDoTrabalho(dias, agora),");
    // O «Está feito» de um Trabalho CLYON continua a não esperar pelas horas.
    expect(rota).toContain("podeDarPorFeito: podeDarPorFeitoComAsHoras(!trabalhoClyon, l),");
  });

  it("a app Pro e o painel: a folha primeiro, o ajuste no dia, e os mesmos dias", () => {
    const app = ler("../../app-pro/src/componentes/TrabalhoContratado.tsx");
    expect(app).toContain("const naFolha = t.porHora?.abrirNaFolha === true;");
    expect(app).toContain('return !!t.chegouEm || t.diaDoTrabalhoChegou === true;');
    const painel = ler("../app/profissionais/painel/Trabalhos.tsx");
    expect(painel).toContain("const naFolha = fechado && pedido.porHora?.abrirNaFolha === true;");
    expect(painel).toContain("<AjusteNoPainel pedido={pedido} onGravou={onRecarregar} />");
    for (const f of ["../../app-pro/src/componentes/HorasDoTrabalho.tsx", "../app/profissionais/painel/HorasDoTrabalho.tsx"]) {
      const s = ler(f);
      expect(s, f).toContain("corpoDosDias(");
      expect(s, f).toContain("diasIniciais(");
      expect(s, f).toContain("ACRESCENTAR_DIA");
      expect(s, f).toContain("REMOVER_DIA");
    }
    expect(ler("../components/admin/HorasNaMesa.tsx")).toContain("ACRESCENTAR_DIA");
  });
});

describe("d204 fase 2 — o cliente confirma ou contesta, linha a linha", () => {
  it("o «Não concordo» junta as linhas numa frase", async () => {
    const { motivoPorLinhas } = await import("./horas-do-trabalho");
    expect(
      motivoPorLinhas(
        [
          { qual: "horas", dia: "2026-12-03", motivo: "saíram às 14h" },
          { qual: "material", motivo: "  só 2 caixas " },
          { qual: "outro", motivo: "" },
        ],
        "x",
      ),
    ).toBe("Dia 03/12: saíram às 14h · Material: só 2 caixas");
    expect(motivoPorLinhas(undefined, "o de sempre")).toBe("o de sempre");
  });

  it("num Trabalho CLYON as horas passam pela porta do cliente; a contestação passa à equipa com código", () => {
    const agir = ler("./agir-como-cliente.ts");
    expect(agir).toMatch(/a\.pedido\.valorFixoClyon != null && \(accao === "confirmar_horas" \|\| accao === "contestar_horas"\)[\s\S]{0,900}confirmarAsHoras[\s\S]{0,200}contestarAsHoras\(\{ \.\.\.comum, motivo: motivoPorLinhas\(corpo\.linhas, corpo\.motivo\) \}\)[\s\S]{0,200}if \(a\.pedido\.valorFixoClyon != null\) return falha\(403, TRATADO_PELA_CLYON\);/);
    const h = ler("./horas-no-servidor.ts");
    expect(h).toContain('await registarPassagemDoPedido(a.pedidoId, "queixa"');
    expect(h).toContain("avisarAEquipaDoSuporte({");
    expect(h).toContain('avisarProfissional(a.providerId, "horas_contestadas"');
  });

  it("o cliente vê o mesmo total que a conta do pagamento (o #717: 163,17 €)", async () => {
    const { horasDoTrabalhoClyonParaOCliente } = await import("./horas-do-trabalho-clyon");
    const linha = {
      estado: "acordada",
      horasInicioEm: "2026-12-03T12:15:00Z",
      horasFimEm: "2026-12-03T14:57:00Z",
      horasMinutos: 162,
      horasFaturadas: 2.75,
      valorPorHora: 58,
      valorDasHoras: 159.5,
      horasMarcadasEm: "2026-12-03T20:00:00Z",
      valorAcordado: 58,
    };
    const resumo = resumoDasHoras(linha, { cliente: 0, profissional: 0.1 }, "iva_incluido", { regime: "isento" });
    const h = horasDoTrabalhoClyonParaOCliente(linha, resumo)!;
    const conta = contaDoValorAcordado(159.5, { cliente: 0, profissional: 0.1 }, "isento")!;
    expect(h.totalTexto).toBe("163,17 €");
    expect(Math.round(resumo!.cliente.aPagar * 100)).toBe(conta.totalAoClienteCent);
    expect(h.podeResponder).toBe(true);
    expect(h.diaUnico).toBe("2026-12-03");
    // O link, a conta e a app recebem as horas pelo mesmo fim do Trabalho CLYON.
    for (const f of ["../app/pedido/[token]/VistaDoPedido.tsx", "./pedidos-da-conta.ts", "./pedidos-do-cliente.ts"]) {
      expect(ler(f), f).toContain("comAsHorasDoTrabalhoClyon(");
    }
    expect(ler("../components/FimDoTrabalhoClyon.tsx")).toContain("<HorasDoTrabalhoClyonNoEcra");
  });
});
