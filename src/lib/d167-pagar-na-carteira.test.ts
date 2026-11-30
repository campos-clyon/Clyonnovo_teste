import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";

/*
 * d167 (CEO e dono, 30-11-2026): PAGAR NA CARTEIRA.
 *
 * «4 trabalhos de 10 € = 40 €… ele paga, fica como pago… os valores em
 * separado, mas foi pago de uma única vez num valor total.» A referência
 * gera-se quando o parceiro carrega em «Pagar» — UMA pelo total, ou só dos
 * trabalhos marcados —, e o pagamento confirmado dá cada trabalho por pago na
 * sua linha. Dados inventados; o euPago é sempre um mock (nada sai daqui).
 */

type Divida = { total: number; jaPaga: boolean; providerId: number; libertado: boolean; pedidoId: number };
const dividas = new Map<number, Divida>();

vi.mock("./db", () => ({ registarSemFalhar: vi.fn(async () => {}), getPool: vi.fn(async () => null) }));
vi.mock("./pedir-ao-eupago", () => ({
  pedirPagamento: vi.fn(async () => ({ ok: true, referencia: "900 100 200", entidade: "21921", trid: null })),
}));
vi.mock("./cobrar-divida-do-profissional", () => ({
  lerADividaDoTrabalho: vi.fn(async (negociacaoId: number) => {
    const d = dividas.get(negociacaoId);
    if (!d) return { ok: false, porque: "Trabalho não encontrado." };
    return {
      ok: true,
      t: { providerId: d.providerId, pedidoId: d.pedidoId, libertado: d.libertado },
      aCobrar: { jaPaga: d.jaPaga, parte: "trabalho" },
      divida: { total: d.jaPaga ? 0 : d.total, iva: 0, comissao: d.total },
    };
  }),
}));

// As linhas de `pagamentos` a fingir: uma por trabalho pago, com o índice único da negociação.
const linhas: Array<Record<string, unknown>> = [];
vi.mock("./pagamentos-na-base", () => ({
  abrirPagamento: vi.fn(async (d: Record<string, unknown>) => {
    const id = 5000 + linhas.length;
    linhas.push({ id, estado: "pendente", ...d });
    return id;
  }),
  darPorPago: vi.fn(async (id: number, negociacaoId: number) => {
    if (linhas.some((l) => l.negociacaoId === negociacaoId && l.estado === "pago")) {
      return { feito: false, duplicado: true, porque: "Este trabalho já tinha um pagamento pago." };
    }
    const l = linhas.find((x) => x.id === id);
    if (l) l.estado = "pago";
    const d = dividas.get(negociacaoId);
    if (d) d.jaPaga = true;
    return { feito: true };
  }),
  fecharSemPagar: vi.fn(async (id: number, estado: string) => {
    const l = linhas.find((x) => x.id === id);
    if (l && l.estado === "pendente") l.estado = estado;
    return { feito: true };
  }),
}));
vi.mock("./avisar-pagamento-recebido", () => ({ avisarQueOPagamentoEntrou: vi.fn(async () => {}) }));
vi.mock("./fecho-automatico", () => ({ fecharSePagoDosDoisLados: vi.fn(async () => {}) }));

// Os pagamentos na carteira a fingir — com a regra «uma viva de cada vez».
const agrupados: Array<Record<string, unknown>> = [];
const itens: Array<Record<string, unknown>> = [];
vi.mock("./pagamento-agrupado-na-base", () => ({
  abrirAgrupado: vi.fn(async (d: Record<string, unknown>) => {
    const id = 70 + agrupados.length;
    agrupados.push({ id, estado: "pendente", referencia: null, entidade: null, valorPago: null, nTrabalhos: (d.itens as unknown[]).length, ...d });
    for (const i of d.itens as Array<Record<string, unknown>>) itens.push({ id: itens.length + 1, agrupadoId: id, estado: "por_aplicar", valorAplicado: null, ...i });
    return id;
  }),
  marcarAgrupadoPedido: vi.fn(async (id: number, r: Record<string, unknown>) => {
    const a = agrupados.find((x) => x.id === id)!;
    Object.assign(a, { referencia: r.referencia, entidade: r.entidade });
    for (const o of agrupados) if (o.id !== id && o.providerId === a.providerId && o.estado === "pendente") o.estado = "substituido";
  }),
  marcarAgrupadoFalhado: vi.fn(async () => {}),
  agrupadoPorId: vi.fn(async (id: number) => {
    const a = agrupados.find((x) => x.id === id);
    return a ? { ...a } : null;
  }),
  agrupadoVivoDoProfissional: vi.fn(async (providerId: number) => {
    const a = [...agrupados].reverse().find((x) => x.providerId === providerId && x.estado === "pendente");
    return a ? { ...a, negociacoes: itens.filter((i) => i.agrupadoId === a.id).map((i) => i.negociacaoId) } : null;
  }),
  itensDoAgrupado: vi.fn(async (id: number) => itens.filter((i) => i.agrupadoId === id).map((i) => ({ ...i }))),
  reclamarAgrupadoPago: vi.fn(async (id: number, d: Record<string, unknown>) => {
    const a = agrupados.find((x) => x.id === id);
    if (!a) return { feito: false, porque: "não existe" };
    if (a.estado === "pago") return { feito: true, jaEstava: true };
    if (!["pendente", "cancelado", "substituido"].includes(String(a.estado))) return { feito: false, porque: `já estava ${a.estado}` };
    Object.assign(a, { estado: "pago", valorPago: d.valorPago });
    return { feito: true, jaEstava: false };
  }),
  marcarItem: vi.fn(async (itemId: number, d: Record<string, unknown>) => {
    const i = itens.find((x) => x.id === itemId);
    if (i && i.estado === "por_aplicar") Object.assign(i, d);
  }),
  fecharContasDoAgrupado: vi.fn(async (id: number, d: Record<string, unknown>) => {
    Object.assign(agrupados.find((x) => x.id === id)!, d);
  }),
  linhaDoTrabalhoNoAgrupado: vi.fn(async (agrupadoId: number, negociacaoId: number) => {
    const l = linhas.find((x) => x.agrupadoId === agrupadoId && x.negociacaoId === negociacaoId);
    return l ? { id: Number(l.id), estado: String(l.estado) } : null;
  }),
  anotarReferenciaNaLinha: vi.fn(async () => {}),
}));

import { gerarPagamentoNaCarteira } from "./pagar-na-carteira";
import { aplicarPagamentoNaCarteira } from "./aplicar-pagamento-na-carteira";
import {
  confereComOAgrupado,
  escolherOsTrabalhos,
  repartirOPagamento,
  rotuloDoAgrupado,
  totalDosItens,
} from "./pagamento-agrupado";
import { idDoAgrupado, idDoIdentificador, identificadorDoAgrupado } from "./eupago";
import { totalDasMarcadas } from "./pagar-na-carteira-no-ecra";
import * as pedir from "./pedir-ao-eupago";
import * as db from "./db";

const PARCEIRO = 31;
const QUATRO = [1671, 1672, 1673, 1674];
const antes = { chave: process.env.EUPAGO_API_KEY, ambiente: process.env.EUPAGO_AMBIENTE };
const autor = { tipo: "profissional" as const, nome: "teste" };

function quatroDividasDe10() {
  dividas.clear();
  QUATRO.forEach((n, i) => dividas.set(n, { total: 10, jaPaga: false, providerId: PARCEIRO, libertado: true, pedidoId: 9100 + i }));
}

describe("d167 — as regras puras", () => {
  it("4 dívidas de 10 € → 40 €; só 2 marcadas → 20 €", () => {
    const d = QUATRO.map((n) => ({ negociacaoId: n, valor: 10 }));
    expect(totalDosItens(d)).toBe(40);
    const dois = escolherOsTrabalhos(d, [1671, 1673]);
    expect(dois.ok && totalDosItens(dois.escolhidas)).toBe(20);
    // O ecrã faz a mesma conta, ao vivo.
    expect(totalDasMarcadas(QUATRO.map((n) => ({ negociacaoId: n, total: 10 })), new Set([1671, 1673]))).toBe(20);
    expect(totalDosItens([{ valor: 0.1 }, { valor: 0.2 }])).toBe(0.3);
  });

  it("nada marcado não paga; um que já não está por pagar não entra às escondidas", () => {
    const d = QUATRO.map((n) => ({ negociacaoId: n }));
    expect(escolherOsTrabalhos(d, null)).toEqual({ ok: true, escolhidas: d });
    expect(escolherOsTrabalhos(d, [])).toEqual({ ok: false, porque: "Marque pelo menos um trabalho." });
    expect(escolherOsTrabalhos(d, [1671, 999]).ok).toBe(false);
    expect(escolherOsTrabalhos([], null).ok).toBe(false);
  });

  it("o identificador do pagamento na carteira nunca cai numa linha de um trabalho", () => {
    expect(identificadorDoAgrupado(72)).toBe("clyon-site-grupo-72");
    expect(idDoAgrupado("clyon-site-grupo-72")).toBe(72);
    expect(idDoIdentificador("clyon-site-grupo-72")).toBeNull();
    expect(idDoAgrupado("clyon-site-72")).toBeNull();
    expect(idDoAgrupado("clyon-site-teste")).toBeNull();
  });

  it("repartir: cada trabalho em aberto pelo que falta hoje; o resto fica como sobra", () => {
    const i = QUATRO.map((n) => ({ negociacaoId: n, valor: 10 }));
    const tudo = repartirOPagamento(40, i, new Map(QUATRO.map((n) => [n, 10])));
    expect(tudo.aplicar.map((a) => a.valor)).toEqual([10, 10, 10, 10]);
    expect(tudo.sobra).toBe(0);
    // Um já pago por outro caminho: fica de fora, os 10 € ficam como sobra.
    const umPago = repartirOPagamento(40, i, new Map([[1671, null], [1672, 10], [1673, 10], [1674, 10]]));
    expect(umPago.aplicar).toHaveLength(3);
    expect(umPago.sobra).toBe(10);
    // O valor de um subiu: não se dá por pago por menos do que deve.
    const subiu = repartirOPagamento(40, i, new Map([[1671, 12], [1672, 10], [1673, 10], [1674, 10]]));
    expect(subiu.deFora).toEqual([{ negociacaoId: 1671, porque: "o valor subiu depois de gerado o pagamento" }]);
    expect(subiu.sobra).toBe(10);
    // Desceu: paga-se o de agora, e a diferença é sobra.
    const desceu = repartirOPagamento(40, i, new Map([[1671, 8], [1672, 10], [1673, 10], [1674, 10]]));
    expect(desceu.aplicar[0]).toEqual({ negociacaoId: 1671, valor: 8 });
    expect(desceu.sobra).toBe(2);
  });

  it("o aviso do euPago confere-se contra o pagamento na carteira (valor e referência)", () => {
    const a = { id: 72, valor: 40, referencia: "900 100 200", ambiente: "producao" as const };
    const aviso = {
      trid: "t1",
      identificador: "clyon-site-grupo-72",
      pagamentoId: null,
      estado: "pago" as const,
      metodo: "PC:PT",
      valor: 40,
      moeda: "EUR",
      comissao: null,
      quando: null,
      entidade: "21921",
      referencia: "900100200",
    };
    expect(confereComOAgrupado(aviso, a, null)).toBeNull();
    expect(confereComOAgrupado({ ...aviso, valor: 10 }, a, null)).toContain("40.00");
    expect(confereComOAgrupado({ ...aviso, referencia: "111" }, a, null)).toContain("referência");
  });

  it("o backoffice diz «1 pagamento de 40,00 € · 4 trabalhos»", () => {
    expect(rotuloDoAgrupado(40, 4)).toBe("1 pagamento de 40,00 € · 4 trabalhos");
    expect(rotuloDoAgrupado(10, 1)).toBe("1 pagamento de 10,00 € · 1 trabalho");
  });
});

describe("d167 — gerar na carteira (euPago a fingir)", () => {
  beforeEach(() => {
    process.env.EUPAGO_API_KEY = "chave-de-teste";
    process.env.EUPAGO_AMBIENTE = "sandbox";
    quatroDividasDe10();
    agrupados.length = 0;
    itens.length = 0;
    linhas.length = 0;
    vi.mocked(pedir.pedirPagamento).mockClear();
  });
  afterAll(() => {
    process.env.EUPAGO_API_KEY = antes.chave;
    process.env.EUPAGO_AMBIENTE = antes.ambiente;
  });

  it("«Pagar»: 4 dívidas de 10 € → UMA referência de 40 € (entidade e referência logo)", async () => {
    const r = await gerarPagamentoNaCarteira(PARCEIRO, { metodo: "multibanco", porPagar: QUATRO, marcadas: null, autor });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.agrupado.valor).toBe(40);
    expect(r.agrupado.entidade).toBe("21921");
    expect(r.agrupado.referencia).toBe("900 100 200");
    expect(r.itens.map((i) => i.negociacaoId)).toEqual(QUATRO);
    expect(vi.mocked(pedir.pedirPagamento)).toHaveBeenCalledTimes(1);
    const [, metodo, dados] = vi.mocked(pedir.pedirPagamento).mock.calls[0];
    expect(metodo).toBe("multibanco");
    expect(dados).toMatchObject({ valor: 40, identificador: identificadorDoAgrupado(r.agrupado.id) });
  });

  it("«Pagar só alguns trabalhos»: só 2 marcadas → referência de 20 €", async () => {
    const r = await gerarPagamentoNaCarteira(PARCEIRO, { metodo: "multibanco", porPagar: QUATRO, marcadas: [1672, 1674], autor });
    expect(r.ok && r.agrupado.valor).toBe(20);
    expect(r.ok && r.itens.map((i) => i.negociacaoId)).toEqual([1672, 1674]);
  });

  it("MB WAY pelo total, com o telemóvel do perfil quando não se escreve outro", async () => {
    const r = await gerarPagamentoNaCarteira(PARCEIRO, {
      metodo: "mbway",
      telemovelDoPerfil: "912345678",
      porPagar: QUATRO,
      marcadas: null,
      autor,
    });
    expect(r.ok).toBe(true);
    const [, metodo, dados] = vi.mocked(pedir.pedirPagamento).mock.calls[0];
    expect(metodo).toBe("mbway");
    expect(dados).toMatchObject({ valor: 40, telemovel: "912345678", prazo: null });
  });

  it("uma referência viva de cada vez: gerar outra substitui a anterior", async () => {
    const a = await gerarPagamentoNaCarteira(PARCEIRO, { metodo: "multibanco", porPagar: QUATRO, marcadas: null, autor });
    const b = await gerarPagamentoNaCarteira(PARCEIRO, { metodo: "multibanco", porPagar: QUATRO, marcadas: [1671], autor });
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(agrupados.find((x) => x.id === a.agrupado.id)?.estado).toBe("substituido");
    expect(agrupados.find((x) => x.id === b.agrupado.id)?.estado).toBe("pendente");
    // Carregar outra vez em «Pagar» para os mesmos trabalhos devolve a mesma, sem ir ao euPago.
    const c = await gerarPagamentoNaCarteira(PARCEIRO, { metodo: "multibanco", porPagar: QUATRO, marcadas: [1671], autor });
    expect(c.ok && c.reaproveitado).toBe(true);
    expect(vi.mocked(pedir.pedirPagamento)).toHaveBeenCalledTimes(2);
  });

  it("os trabalhos de outro parceiro, os por confirmar e os já pagos não entram", async () => {
    dividas.set(1680, { total: 10, jaPaga: false, providerId: 99, libertado: true, pedidoId: 9200 });
    dividas.set(1681, { total: 10, jaPaga: false, providerId: PARCEIRO, libertado: false, pedidoId: 9201 });
    dividas.get(1674)!.jaPaga = true;
    const r = await gerarPagamentoNaCarteira(PARCEIRO, {
      metodo: "multibanco",
      porPagar: [...QUATRO, 1680, 1681],
      marcadas: null,
      autor,
    });
    expect(r.ok && r.agrupado.valor).toBe(30);
    expect(r.ok && r.itens.map((i) => i.negociacaoId)).toEqual([1671, 1672, 1673]);
  });
});

describe("d167 — o euPago confirma: cada trabalho fica pago em separado", () => {
  beforeEach(() => {
    process.env.EUPAGO_API_KEY = "chave-de-teste";
    process.env.EUPAGO_AMBIENTE = "sandbox";
    quatroDividasDe10();
    agrupados.length = 0;
    itens.length = 0;
    linhas.length = 0;
    vi.mocked(db.registarSemFalhar).mockClear();
  });

  it("40 € pagos de uma vez → 4 linhas de 10 €, cada uma paga, com o pagamento único anotado", async () => {
    const g = await gerarPagamentoNaCarteira(PARCEIRO, { metodo: "multibanco", porPagar: QUATRO, marcadas: null, autor });
    if (!g.ok) throw new Error(g.porque);
    const r = await aplicarPagamentoNaCarteira(g.agrupado.id, { trid: "t-40", valorPago: 40, comissao: null, quando: new Date() }, { tipo: "sistema", nome: "euPago" });
    expect(r.feito).toBe(true);
    if (!r.feito) return;
    expect(r.aplicados.map((a) => a.valor)).toEqual([10, 10, 10, 10]);
    expect(r.sobra).toBe(0);
    expect(linhas.filter((l) => l.estado === "pago")).toHaveLength(4);
    expect(linhas.every((l) => l.agrupadoId === g.agrupado.id && l.valor === 10)).toBe(true);
    expect(itens.every((i) => i.estado === "aplicado")).toBe(true);
    const resumo = vi.mocked(db.registarSemFalhar).mock.calls.map((c) => String((c[0] as { resumo?: string }).resumo));
    expect(resumo.some((t) => t.includes("1 pagamento de 40,00 € · 4 trabalhos"))).toBe(true);
    // Repetido (o euPago insiste), não paga nada outra vez.
    const outra = await aplicarPagamentoNaCarteira(g.agrupado.id, { trid: "t-40", valorPago: 40, comissao: null, quando: new Date() }, { tipo: "sistema", nome: "euPago" });
    expect(outra.feito && outra.aplicados).toEqual([]);
    expect(linhas.filter((l) => l.estado === "pago")).toHaveLength(4);
  });

  it("uma referência substituída paga na mesma aplica-se ao que ainda está em aberto; a sobra fica escrita", async () => {
    const velha = await gerarPagamentoNaCarteira(PARCEIRO, { metodo: "multibanco", porPagar: QUATRO, marcadas: null, autor });
    await gerarPagamentoNaCarteira(PARCEIRO, { metodo: "multibanco", porPagar: QUATRO, marcadas: [1671], autor });
    if (!velha.ok) throw new Error(velha.porque);
    expect(agrupados.find((x) => x.id === velha.agrupado.id)?.estado).toBe("substituido");
    // Entretanto o 1671 pagou-se por outro caminho.
    dividas.get(1671)!.jaPaga = true;
    const r = await aplicarPagamentoNaCarteira(velha.agrupado.id, { trid: "t-velha", valorPago: 40, comissao: null, quando: new Date() }, { tipo: "sistema", nome: "euPago" });
    expect(r.feito).toBe(true);
    if (!r.feito) return;
    expect(r.aplicados.map((a) => a.negociacaoId)).toEqual([1672, 1673, 1674]);
    expect(r.sobra).toBe(10);
    expect(agrupados.find((x) => x.id === velha.agrupado.id)?.sobra).toBe(10);
    const duplicado = vi.mocked(db.registarSemFalhar).mock.calls.find((c) => (c[0] as { acontecimento: string }).acontecimento === "pagamento_em_duplicado");
    expect(String((duplicado?.[0] as { resumo?: string })?.resumo)).toContain("crédito do parceiro");
  });

  it("um pagamento expirado já não se aplica", async () => {
    const g = await gerarPagamentoNaCarteira(PARCEIRO, { metodo: "multibanco", porPagar: QUATRO, marcadas: null, autor });
    if (!g.ok) throw new Error(g.porque);
    agrupados.find((x) => x.id === g.agrupado.id)!.estado = "expirado";
    const r = await aplicarPagamentoNaCarteira(g.agrupado.id, { trid: "t", valorPago: 40, comissao: null, quando: null }, { tipo: "sistema", nome: "euPago" });
    expect(r.feito).toBe(false);
    expect(linhas).toHaveLength(0);
  });
});
