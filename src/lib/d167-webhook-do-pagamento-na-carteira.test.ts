import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { comORelogioEm } from "./relogio-dos-testes";

/*
 * d167 (CEO e dono, 30-11-2026): O AVISO DO euPAGO DE UM PAGAMENTO NA CARTEIRA.
 *
 * A rota do webhook a sério (assinatura, leitura, conferência do valor), com a
 * base a fingir: o aviso de uma referência pelo total (identificador
 * «clyon-site-grupo-N») marca cada trabalho pago na sua linha; um valor que
 * não bate não paga nada; e uma referência antiga, de um trabalho só, criada
 * antes desta mudança, continua a ser aplicada como sempre. Dados inventados.
 */

const SEGREDO = "segredo-de-teste-d167";
type Divida = { total: number; jaPaga: boolean };
const dividas = new Map<number, Divida>();
const linhas: Array<Record<string, unknown>> = [];
const agrupados: Array<Record<string, unknown>> = [];
const itens: Array<Record<string, unknown>> = [];

vi.mock("@/lib/db", () => ({ registarSemFalhar: vi.fn(async () => {}), getPool: vi.fn(async () => null) }));
vi.mock("@/lib/avisar-pagamento-recebido", () => ({ avisarQueOPagamentoEntrou: vi.fn(async () => {}) }));
vi.mock("@/lib/fecho-automatico", () => ({ fecharSePagoDosDoisLados: vi.fn(async () => {}) }));
vi.mock("@/lib/cobrar-divida-do-profissional", () => ({
  lerADividaDoTrabalho: vi.fn(async (n: number) => {
    const d = dividas.get(n);
    if (!d) return { ok: false, porque: "não existe" };
    return { ok: true, t: { providerId: 31, pedidoId: n + 8000, libertado: true }, aCobrar: { jaPaga: d.jaPaga, parte: "trabalho" }, divida: { total: d.jaPaga ? 0 : d.total } };
  }),
}));
vi.mock("@/lib/pagamentos-na-base", () => ({
  guardarAviso: vi.fn(async () => ({ novo: true, avisoId: 1, aplicado: false, nota: null })),
  avisoFicouAMeio: vi.fn(() => false),
  anotarAviso: vi.fn(async () => {}),
  anotarRecusa: vi.fn(async () => {}),
  anotarFalha: vi.fn(async () => {}),
  darPorReembolsado: vi.fn(async () => ({ feito: true })),
  pagamentoPorId: vi.fn(async (id: number) => {
    const l = linhas.find((x) => x.id === id);
    return l ? { ...l } : null;
  }),
  pagamentosDaNegociacao: vi.fn(async (n: number) => linhas.filter((l) => l.negociacaoId === n).map((l) => ({ ...l }))),
  abrirPagamento: vi.fn(async (d: Record<string, unknown>) => {
    const id = 6000 + linhas.length;
    linhas.push({ id, estado: "pendente", referencia: null, ...d });
    return id;
  }),
  darPorPago: vi.fn(async (id: number, negociacaoId: number) => {
    if (linhas.some((l) => l.negociacaoId === negociacaoId && l.estado === "pago")) return { feito: false, duplicado: true, porque: "já paga" };
    const l = linhas.find((x) => x.id === id);
    if (!l || !["pendente", "cancelado", "substituido"].includes(String(l.estado))) return { feito: false, porque: "fechado" };
    l.estado = "pago";
    dividas.get(negociacaoId)!.jaPaga = true;
    return { feito: true };
  }),
  fecharSemPagar: vi.fn(async () => ({ feito: true })),
}));
vi.mock("@/lib/pagamento-agrupado-na-base", () => ({
  agrupadoPorId: vi.fn(async (id: number) => {
    const a = agrupados.find((x) => x.id === id);
    return a ? { ...a } : null;
  }),
  fecharAgrupadoSemPagar: vi.fn(async (id: number, estado: string) => {
    const a = agrupados.find((x) => x.id === id);
    if (!a || a.estado !== "pendente") return { feito: false, porque: "já não estava pendente" };
    a.estado = estado;
    return { feito: true };
  }),
  reclamarAgrupadoPago: vi.fn(async (id: number, d: Record<string, unknown>) => {
    const a = agrupados.find((x) => x.id === id)!;
    if (a.estado === "pago") return { feito: true, jaEstava: true };
    Object.assign(a, { estado: "pago", valorPago: d.valorPago });
    return { feito: true, jaEstava: false };
  }),
  itensDoAgrupado: vi.fn(async (id: number) => itens.filter((i) => i.agrupadoId === id).map((i) => ({ ...i }))),
  marcarItem: vi.fn(async (itemId: number, d: Record<string, unknown>) => {
    Object.assign(itens.find((x) => x.id === itemId)!, d);
  }),
  fecharContasDoAgrupado: vi.fn(async () => {}),
  linhaDoTrabalhoNoAgrupado: vi.fn(async () => null),
  anotarReferenciaNaLinha: vi.fn(async () => {}),
}));

import { POST } from "@/app/api/pagamentos/webhook/route";
import * as base from "@/lib/pagamentos-na-base";
import * as agr from "@/lib/pagamento-agrupado-na-base";

const antes = {
  chave: process.env.EUPAGO_API_KEY,
  ambiente: process.env.EUPAGO_AMBIENTE,
  segredo: process.env.EUPAGO_WEBHOOK_SEGREDO,
};

function aviso(t: Record<string, unknown>) {
  const corpo = JSON.stringify({
    channel: { name: "CLYON" },
    transaction: { method: "PC:PT", status: "Paid", entity: "21921", ...t },
  });
  const assinatura = crypto.createHmac("sha256", SEGREDO).update(corpo, "utf8").digest("base64");
  return new NextRequest("http://localhost/api/pagamentos/webhook", {
    method: "POST",
    body: corpo,
    headers: { "content-type": "application/json", "x-signature": assinatura },
  });
}

describe("d167 — o webhook de um pagamento na carteira", () => {
  // O relógio de um dia certo, com o modelo de 15-11 em vigor (d29).
  comORelogioEm(new Date("2026-12-01T10:00:00Z"));
  beforeEach(() => {
    process.env.EUPAGO_API_KEY = "chave-de-teste";
    process.env.EUPAGO_AMBIENTE = "sandbox";
    process.env.EUPAGO_WEBHOOK_SEGREDO = SEGREDO;
    dividas.clear();
    linhas.length = 0;
    agrupados.length = 0;
    itens.length = 0;
    for (const n of [1671, 1672, 1673, 1674]) {
      dividas.set(n, { total: 10, jaPaga: false });
      itens.push({ id: n, agrupadoId: 72, negociacaoId: n, pedidoId: n + 8000, valor: 10, parte: "trabalho", estado: "por_aplicar", valorAplicado: null });
    }
    agrupados.push({ id: 72, providerId: 31, metodo: "multibanco", estado: "pendente", ambiente: "sandbox", valor: 40, nTrabalhos: 4, referencia: "900 100 200", entidade: "21921", telemovel: null });
    vi.mocked(base.anotarAviso).mockClear();
    vi.mocked(base.darPorPago).mockClear();
  });
  afterAll(() => {
    process.env.EUPAGO_API_KEY = antes.chave;
    process.env.EUPAGO_AMBIENTE = antes.ambiente;
    process.env.EUPAGO_WEBHOOK_SEGREDO = antes.segredo;
  });

  it("a referência de 40 € paga → os 4 trabalhos ficam pagos, cada um na sua linha de 10 €", async () => {
    const r = await POST(aviso({ identifier: "clyon-site-grupo-72", trid: 555001, reference: "900100200", amount: { value: "40.00", currency: "EUR" } }));
    expect(r.status).toBe(200);
    const pagas = linhas.filter((l) => l.estado === "pago");
    expect(pagas.map((l) => l.negociacaoId)).toEqual([1671, 1672, 1673, 1674]);
    expect(pagas.every((l) => l.valor === 10 && l.agrupadoId === 72)).toBe(true);
    expect(agrupados[0].estado).toBe("pago");
    expect(vi.mocked(base.anotarAviso).mock.calls.at(-1)?.[2]).toEqual({ aplicado: true, nota: null });
  });

  it("um aviso com outro valor não paga nada e fica à vista", async () => {
    const r = await POST(aviso({ identifier: "clyon-site-grupo-72", trid: 555002, reference: "900100200", amount: { value: "10.00", currency: "EUR" } }));
    expect(r.status).toBe(200);
    expect(linhas).toHaveLength(0);
    expect(agrupados[0].estado).toBe("pendente");
    const nota = vi.mocked(base.anotarAviso).mock.calls.at(-1)?.[2] as { aplicado: boolean; nota: string };
    expect(nota.aplicado).toBe(false);
    expect(nota.nota).toContain("40.00");
  });

  it("um «expirado» fecha o pagamento na carteira, e nunca desfaz um pago", async () => {
    await POST(aviso({ identifier: "clyon-site-grupo-72", trid: 555003, status: "Expired", reference: "900100200", amount: { value: "40.00", currency: "EUR" } }));
    expect(vi.mocked(agr.fecharAgrupadoSemPagar)).toHaveBeenCalledWith(72, "expirado", expect.anything());
    expect(agrupados[0].estado).toBe("expirado");
  });

  it("uma referência antiga, de um trabalho só (criada antes da d167), continua a ser aplicada como hoje", async () => {
    linhas.push({ id: 41, negociacaoId: 1671, pedidoId: 9671, providerId: 31, metodo: "multibanco", estado: "pendente", ambiente: "sandbox", valor: 10, referencia: "111222333", entidade: "21921", parte: "trabalho", erro: null, comFactura: false });
    const r = await POST(aviso({ identifier: "clyon-site-41", trid: 555004, reference: "111222333", amount: { value: "10.00", currency: "EUR" } }));
    expect(r.status).toBe(200);
    expect(vi.mocked(base.darPorPago).mock.calls[0][0]).toBe(41);
    expect(linhas.find((l) => l.id === 41)?.estado).toBe("pago");
  });
});
