import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { comORelogioEm } from "./relogio-dos-testes";

/*
 * d195 (CEO e dono, 02-12-2026): AS REFERÊNCIAS ANTIGAS, POR TRABALHO, DA DÍVIDA
 * DO PARCEIRO PASSAM A ANULADAS — paga-se tudo em «Pagar», na carteira.
 *
 *   1. o acerto: uma vez, só as do parceiro (nunca as do cliente, nunca as da
 *      carteira), com o motivo da anulação e a contagem antes/depois;
 *   2. paga na mesma, a anulada aplica-se à dívida (webhook e conferência) —
 *      nunca se perde; a dívida já paga fica «em duplicado», à vista;
 *   3. nenhum ecrã, texto ou mensagem ao parceiro mostra uma referência por
 *      trabalho.
 *
 * Dados inventados (repositório público).
 */

const SEGREDO = "segredo-de-teste-d195";

const m = vi.hoisted(() => ({
  linhas: [] as Array<Record<string, unknown>>,
  dividas: new Map<number, { parte: "trabalho" | "divida"; total: number; jaPaga: boolean } | null>(),
  registo: [] as Array<Record<string, unknown>>,
  pedidasAoParceiro: [] as number[],
  marcas: new Set<string>(),
  resultado: null as string | null,
}));

vi.mock("@/lib/db", () => {
  const execute = vi.fn(async (sql: string, args: unknown[] = []) => {
    if (/CREATE TABLE IF NOT EXISTS acertosDeDados/.test(sql)) return [{}, []];
    if (/INSERT IGNORE INTO acertosDeDados/.test(sql)) {
      const marca = String(args[0]);
      if (m.marcas.has(marca)) return [{ affectedRows: 0 }, []];
      m.marcas.add(marca);
      return [{ affectedRows: 1 }, []];
    }
    if (/UPDATE acertosDeDados SET resultadoJson/.test(sql)) {
      m.resultado = String(args[0]);
      return [{ affectedRows: 1 }, []];
    }
    if (/DELETE FROM acertosDeDados/.test(sql)) {
      m.marcas.delete(String(args[0]));
      return [{ affectedRows: 1 }, []];
    }
    if (/SELECT DISTINCT negociacaoId FROM pagamentos/.test(sql)) {
      const ns = [
        ...new Set(
          m.linhas
            .filter((l) => l.estado === "pendente" && ["multibanco", "mbway"].includes(String(l.metodo)) && l.referencia != null && l.agrupadoId == null)
            .map((l) => l.negociacaoId),
        ),
      ];
      return [ns.map((negociacaoId) => ({ negociacaoId })), []];
    }
    if (/FROM registoPermanente/.test(sql)) {
      return [m.pedidasAoParceiro.map((pagamentoId) => ({ detalheJson: JSON.stringify({ pagamentoId, metodo: "multibanco" }) })), []];
    }
    if (/SELECT COUNT\(\*\) AS n FROM pagamentos WHERE estado = 'pendente' AND id IN/.test(sql)) {
      return [[{ n: m.linhas.filter((l) => (args as number[]).includes(Number(l.id)) && l.estado === "pendente").length }], []];
    }
    if (/SELECT feitoEm, resultadoJson FROM acertosDeDados/.test(sql)) {
      return [m.resultado ? [{ feitoEm: new Date("2026-12-02T12:00:00Z"), resultadoJson: m.resultado }] : [], []];
    }
    throw new Error("SQL inesperado: " + sql);
  });
  return {
    getPool: vi.fn(async () => ({ execute })),
    ensureRegistoTable: vi.fn(async () => {}),
    registarSemFalhar: vi.fn(async (l: Record<string, unknown>) => {
      m.registo.push(l);
    }),
  };
});

vi.mock("@/lib/cobrar-divida-do-profissional", () => ({
  lerADividaDoTrabalho: vi.fn(async (n: number) => {
    const d = m.dividas.get(n);
    if (!d) return { ok: false, porque: "Este trabalho não tem nada a pagar pelo profissional." };
    return {
      ok: true,
      t: { providerId: 31, pedidoId: n + 8000, libertado: true },
      aCobrar: { jaPaga: d.jaPaga, parte: d.parte, divida: { total: d.total } },
      divida: { total: d.jaPaga ? 0 : d.total, iva: 1 },
    };
  }),
}));

vi.mock("@/lib/avisar-pagamento-recebido", () => ({ avisarQueOPagamentoEntrou: vi.fn(async () => {}) }));
vi.mock("@/lib/fecho-automatico", () => ({ fecharSePagoDosDoisLados: vi.fn(async () => {}) }));
vi.mock("@/lib/pagamentos-na-base", () => ({
  guardarAviso: vi.fn(async () => ({ novo: true, avisoId: 1, aplicado: false, nota: null })),
  avisoFicouAMeio: vi.fn(() => false),
  anotarAviso: vi.fn(async () => {}),
  anotarRecusa: vi.fn(async () => {}),
  anotarFalha: vi.fn(async () => {}),
  darPorReembolsado: vi.fn(async () => ({ feito: true })),
  pagamentoPorId: vi.fn(async (id: number) => {
    const l = m.linhas.find((x) => x.id === id);
    return l ? { ...l } : null;
  }),
  pagamentosDaNegociacao: vi.fn(async (n: number) => m.linhas.filter((l) => l.negociacaoId === n).map((l) => ({ ...l }))),
  darPorPago: vi.fn(async (id: number, negociacaoId: number) => {
    if (m.linhas.some((l) => l.negociacaoId === negociacaoId && l.estado === "pago")) {
      return { feito: false, duplicado: true, porque: "Este trabalho já tinha um pagamento pago." };
    }
    const l = m.linhas.find((x) => x.id === id);
    if (!l || !["pendente", "cancelado", "substituido"].includes(String(l.estado))) return { feito: false, porque: "fechado" };
    l.estado = "pago";
    return { feito: true };
  }),
  fecharSemPagar: vi.fn(async (id: number, estado: string, d: { motivo?: string } = {}) => {
    const l = m.linhas.find((x) => x.id === id);
    if (!l || l.estado !== "pendente") return { feito: false, porque: "O pagamento já não estava pendente." };
    l.estado = estado;
    l.erro = d.motivo ?? null;
    return { feito: true };
  }),
}));
vi.mock("@/lib/pagamento-agrupado-na-base", () => ({ agrupadoPorId: vi.fn(async () => null) }));

import { POST } from "@/app/api/pagamentos/webhook/route";
import * as base from "@/lib/pagamentos-na-base";
import { acertarAsReferenciasPorTrabalhoD195, resultadoDoAcertoD195 } from "./acerto-d195-na-base";
import {
  MOTIVO_GRAVADO_D195,
  eAnuladaPelaD195,
  eReferenciaPorTrabalhoDoParceiro,
} from "./acerto-d195-referencias-por-trabalho";
import { MOTIVO_DA_REFERENCIA_ANULADA, eReferenciaAnulada, motivoDaAnulacao } from "./anular-a-referencia";
import { pagamentoForaDeVigor } from "./conferir-o-pagamento";
import { explicacaoDoBloqueio } from "./bloqueio-por-divida";
import { explicacaoDoStandBy } from "./valor-em-atraso";
import { DIVIDA_PAGA_NA_CARTEIRA, mensagemParaPagarNaCarteira } from "./referencia-da-divida-no-backoffice";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) =>
  s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^[ \t]*\/\/.*$/gm, "");

const linha = (x: Record<string, unknown>) => ({
  id: 1,
  negociacaoId: 1951,
  pedidoId: 9951,
  providerId: 31,
  metodo: "multibanco",
  estado: "pendente",
  ambiente: "sandbox",
  valor: 17.5,
  referencia: "100 200 300",
  entidade: "11111",
  parte: "trabalho",
  agrupadoId: null,
  erro: null,
  comFactura: false,
  // Longe no futuro: a 05-12-2026 a data antiga (esse mesmo dia) expirou e o teste passou a chumbar.
  expiraEm: new Date("2099-12-05T00:00:00Z"),
  ...x,
});

describe("d195 — a regra: que referências são do parceiro, por trabalho", () => {
  const divida = { parte: "trabalho" as const, total: 17.5, pedidaAoParceiro: false };

  it("a pendente do valor da dívida, numa dívida em dinheiro / modelo de 15-11, é do parceiro", () => {
    expect(eReferenciaPorTrabalhoDoParceiro(linha({}) as never, divida)).toBe(true);
    expect(eReferenciaPorTrabalhoDoParceiro(linha({ metodo: "mbway" }) as never, divida)).toBe(true);
  });

  it("uma do preço do trabalho (maior do que a taxa) é do cliente — fica, salvo se o registo a disser pedida ao parceiro", () => {
    expect(eReferenciaPorTrabalhoDoParceiro(linha({ valor: 175 }) as never, divida)).toBe(false);
    expect(eReferenciaPorTrabalhoDoParceiro(linha({ valor: 175 }) as never, { ...divida, pedidaAoParceiro: true })).toBe(true);
  });

  it("a parte «divida» (pago em mão, acerto da folha) é sempre do parceiro; a de outra parte, nunca", () => {
    expect(eReferenciaPorTrabalhoDoParceiro(linha({ parte: "divida", valor: 99 }) as never, { ...divida, parte: "divida" })).toBe(true);
    expect(eReferenciaPorTrabalhoDoParceiro(linha({ parte: "trabalho" }) as never, { ...divida, parte: "divida" })).toBe(false);
    expect(eReferenciaPorTrabalhoDoParceiro(linha({ parte: "diferenca" }) as never, divida)).toBe(false);
  });

  it("nunca a de um pagamento na carteira, nem uma que não esteja por pagar, nem sem referência", () => {
    expect(eReferenciaPorTrabalhoDoParceiro(linha({ agrupadoId: 72 }) as never, divida)).toBe(false);
    for (const estado of ["pago", "cancelado", "substituido", "expirado", "falhado"]) {
      expect(eReferenciaPorTrabalhoDoParceiro(linha({ estado }) as never, divida)).toBe(false);
    }
    expect(eReferenciaPorTrabalhoDoParceiro(linha({ referencia: null }) as never, divida)).toBe(false);
    expect(eReferenciaPorTrabalhoDoParceiro(linha({ metodo: "transferencia" }) as never, divida)).toBe(false);
  });

  it("o motivo gravado é o da anulação, com a marca (d195), e distingue-se das outras anuladas", () => {
    expect(MOTIVO_GRAVADO_D195.startsWith(MOTIVO_DA_REFERENCIA_ANULADA)).toBe(true);
    expect(MOTIVO_GRAVADO_D195).toContain("substituída pelo Pagar da carteira (d195)");
    expect(MOTIVO_GRAVADO_D195.length).toBeLessThanOrEqual(255);
    expect(eAnuladaPelaD195({ estado: "cancelado", erro: MOTIVO_GRAVADO_D195 })).toBe(true);
    expect(eReferenciaAnulada({ estado: "cancelado", erro: MOTIVO_GRAVADO_D195 })).toBe(true);
    expect(eAnuladaPelaD195({ estado: "cancelado", erro: motivoDaAnulacao("Admin", "o cliente pagou por fora") })).toBe(false);
    expect(eAnuladaPelaD195({ estado: "pendente", erro: MOTIVO_GRAVADO_D195 })).toBe(false);
  });
});

describe("d195 — o acerto, uma vez, com a contagem antes e depois", () => {
  // As linhas expiram a 05-12-2026: sem o relógio fixo, a contagem das vivas mudava nesse dia (d219).
  comORelogioEm(new Date("2026-12-02T10:00:00Z"));
  beforeEach(() => {
    m.linhas.length = 0;
    m.dividas.clear();
    m.registo.length = 0;
    m.pedidasAoParceiro.length = 0;
    m.marcas.clear();
    m.resultado = null;
  });

  it("anula as do parceiro e deixa as do cliente e as da carteira; corre uma vez só", async () => {
    // Dívida em dinheiro / modelo de 15-11: a do valor da dívida (viva) e uma expirada.
    m.dividas.set(1951, { parte: "trabalho", total: 17.5, jaPaga: false });
    m.linhas.push(linha({ id: 11 }), linha({ id: 12, expiraEm: new Date("2026-11-28T00:00:00Z") }));
    // Um pago em mão: a referência da parte «divida».
    m.dividas.set(1952, { parte: "divida", total: 30, jaPaga: false });
    m.linhas.push(linha({ id: 21, negociacaoId: 1952, parte: "divida", valor: 30 }));
    // Um trabalho do cliente (sem dívida do parceiro): a referência do cliente fica.
    m.dividas.set(1953, null);
    m.linhas.push(linha({ id: 31, negociacaoId: 1953, valor: 250 }));
    // Uma linha de um pagamento na carteira, e uma do cliente na dívida em dinheiro (maior): ficam.
    m.linhas.push(linha({ id: 13, agrupadoId: 72 }), linha({ id: 14, valor: 150 }));
    // De outro valor, mas que o registo diz pedida ao parceiro («a pagar pelo profissional»): também se anula.
    m.dividas.set(1954, { parte: "trabalho", total: 17.5, jaPaga: false });
    m.linhas.push(linha({ id: 16, negociacaoId: 1954, valor: 27.06 }));
    m.pedidasAoParceiro.push(16);

    const r = await acertarAsReferenciasPorTrabalhoD195();
    expect(r).toEqual({ antes: 4, vivasAntes: 3, anuladas: 4, depois: 0, deixadas: 2, euPagoAvisado: false });
    for (const id of [11, 12, 21, 16]) {
      const l = m.linhas.find((x) => x.id === id)!;
      expect(l.estado).toBe("cancelado");
      expect(l.erro).toBe(MOTIVO_GRAVADO_D195);
    }
    for (const id of [13, 14, 31]) expect(m.linhas.find((x) => x.id === id)!.estado).toBe("pendente");
    // O registo: uma linha por anulada, sem nomes, a dizer que se aplica à dívida se for paga.
    expect(m.registo.filter((l) => l.acontecimento === "referencia_anulada")).toHaveLength(4);
    expect(String(m.registo[0].resumo)).toContain("aplica-se à dívida do parceiro");
    // Gravado, e lido de volta pela rota dos acertos.
    expect((await resultadoDoAcertoD195())?.resultado).toEqual(r);
    // Segunda vez: a marca já está — não faz nada.
    m.linhas.push(linha({ id: 15 }));
    expect(await acertarAsReferenciasPorTrabalhoD195()).toBeNull();
    expect(m.linhas.find((x) => x.id === 15)!.estado).toBe("pendente");
  });

});

const antes = {
  chave: process.env.EUPAGO_API_KEY,
  ambiente: process.env.EUPAGO_AMBIENTE,
  segredo: process.env.EUPAGO_WEBHOOK_SEGREDO,
};

function aviso(t: Record<string, unknown>) {
  const corpo = JSON.stringify({
    channel: { name: "CLYON" },
    transaction: { method: "PC:PT", status: "Paid", entity: "11111", ...t },
  });
  const assinatura = crypto.createHmac("sha256", SEGREDO).update(corpo, "utf8").digest("base64");
  return new NextRequest("http://localhost/api/pagamentos/webhook", {
    method: "POST",
    body: corpo,
    headers: { "content-type": "application/json", "x-signature": assinatura },
  });
}

describe("d195 — paga na mesma, a anulada aplica-se à dívida e nunca se perde", () => {
  comORelogioEm(new Date("2026-12-02T10:00:00Z"));
  beforeEach(() => {
    process.env.EUPAGO_API_KEY = "chave-de-teste";
    process.env.EUPAGO_AMBIENTE = "sandbox";
    process.env.EUPAGO_WEBHOOK_SEGREDO = SEGREDO;
    m.linhas.length = 0;
    vi.mocked(base.darPorPago).mockClear();
    vi.mocked(base.anotarAviso).mockClear();
  });
  afterAll(() => {
    process.env.EUPAGO_API_KEY = antes.chave;
    process.env.EUPAGO_AMBIENTE = antes.ambiente;
    process.env.EUPAGO_WEBHOOK_SEGREDO = antes.segredo;
  });

  it("a regra pura: a anulada pela d195 está em vigor; a anulada pela equipa (d52) continua para devolver", () => {
    const d195 = linha({ id: 41, estado: "cancelado", erro: MOTIVO_GRAVADO_D195 });
    expect(pagamentoForaDeVigor(d195 as never, [d195] as never)).toBeNull();
    const d52 = linha({ id: 42, estado: "cancelado", erro: motivoDaAnulacao("Admin", "pagou por fora") });
    expect(pagamentoForaDeVigor(d52 as never, [d52] as never)).toMatch(/devolver/);
  });

  it("o aviso «pago» de uma anulada pela d195 dá a dívida por paga", async () => {
    m.linhas.push(linha({ id: 41, estado: "cancelado", erro: MOTIVO_GRAVADO_D195, referencia: "100200300" }));
    const r = await POST(aviso({ identifier: "clyon-site-41", trid: 1950001, reference: "100200300", amount: { value: "17.50", currency: "EUR" } }));
    expect(r.status).toBe(200);
    expect(vi.mocked(base.darPorPago).mock.calls[0][0]).toBe(41);
    expect(m.linhas[0].estado).toBe("pago");
  });

  it("se a dívida já estava paga pela carteira, entra «em duplicado» e fica à vista — não se perde", async () => {
    m.linhas.push(
      linha({ id: 43, estado: "pago", agrupadoId: 72, referencia: null }),
      linha({ id: 44, estado: "cancelado", erro: MOTIVO_GRAVADO_D195, referencia: "100200301" }),
    );
    const r = await POST(aviso({ identifier: "clyon-site-44", trid: 1950002, reference: "100200301", amount: { value: "17.50", currency: "EUR" } }));
    expect(r.status).toBe(200);
    expect(vi.mocked(base.darPorPago).mock.calls[0][0]).toBe(44);
    const nota = vi.mocked(base.anotarAviso).mock.calls.at(-1)?.[2] as { aplicado: boolean; nota: string };
    expect(nota.aplicado).toBe(false);
    expect(nota.nota).toContain("já tinha um pagamento pago");
  });

  it("a conferência de hora a hora continua a perguntar pelas anuladas da d195 (e corre o acerto)", () => {
    const sql = ler("src/lib/pagamentos-na-base.ts");
    const f = sql.slice(sql.indexOf("export async function pendentesParaSondar"));
    expect(f).toContain("WHERE (estado = 'pendente' OR (estado = 'cancelado' AND erro LIKE ?))");
    expect(f).toContain("[LIKE_DA_D195, metodo === \"mbway\" ? \"mbway\" : \"multibanco\"]");
    const cron = semComentarios(ler("src/app/api/cron/conferir-pagamentos/route.ts"));
    expect(cron).toContain('await (await import("@/lib/acerto-d195-na-base")).acertarAsReferenciasD195SemFalhar();');
    expect(cron).toContain("pagamentoForaDeVigor(p, daMesmaConta(p, await pagamentosDaNegociacao(p.negociacaoId)))");
    const rota = semComentarios(ler("src/app/api/admin/acertos/route.ts"));
    expect(rota).toContain("await acertarAsReferenciasD195SemFalhar();");
    expect(rota).toContain("return NextResponse.json({ d192, d195 }");
  });
});

describe("d195 — ao parceiro, nunca uma referência por trabalho: sempre «Carteira → Pagar»", () => {
  it("a carteira (painel e app CLYON Pro) não junta referência a nenhuma dívida", () => {
    const rota = semComentarios(ler("src/app/api/profissionais/carteira/route.ts"));
    expect(rota).not.toContain("pagamentosDaNegociacao");
    expect(rota).toContain("referencia: null as null |");
    const bloqueio = semComentarios(ler("src/lib/bloqueio-do-profissional.ts"));
    expect(bloqueio).not.toContain("pagamentosDaNegociacao");
    expect(bloqueio.match(/multibanco: null,/g)).toHaveLength(2);
    const painel = semComentarios(ler("src/app/profissionais/painel/Carteira.tsx"));
    expect(painel).not.toContain("d.referencia");
    expect(painel).toContain("Pague em «Pagar», no topo da carteira.");
  });

  it("as frases do bloqueio e do stand-by não levam entidade nem referência, e mandam ao «Pagar»", () => {
    const mb = { entidade: "11111", referencia: "100 200 300" };
    const b = explicacaoDoBloqueio([{ total: 17.5, pedidoId: 9951, multibanco: mb }]);
    const s = explicacaoDoStandBy([{ total: 17.5, pedidoId: 9951, multibanco: mb, iva: 3.27 }]);
    for (const t of [b, s]) {
      expect(t).toContain("pedido #9951");
      expect(t).not.toContain("11111");
      expect(t).not.toContain("100 200 300");
      expect(t).toContain("«Pagar»");
    }
  });

  it("o email do trabalho não promete referência por trabalho", () => {
    expect(ler("src/lib/email-trabalho.ts")).not.toContain("por referência MB WAY ou Multibanco");
  });

  it("o backoffice já não gera referência da dívida: dá a mensagem para pagar na carteira", () => {
    const rota = semComentarios(ler("src/app/api/admin/pagamentos/a-receber-dos-profissionais/route.ts"));
    expect(rota).not.toContain("gerarReferenciaDaDivida");
    expect(rota).toContain("const mensagem = mensagemParaPagarNaCarteira({");
    const criar = semComentarios(ler("src/app/api/admin/pagamentos/criar/route.ts"));
    expect(criar).toContain("if (doProfissional) return NextResponse.json({ error: DIVIDA_PAGA_NA_CARTEIRA }, { status: 409 });");
    expect(DIVIDA_PAGA_NA_CARTEIRA).toContain("«Pagar»");
    const msg = mensagemParaPagarNaCarteira({ pedidoId: 9951, total: 17.5, divida: { iva: 3.27 }, nome: "Exemplo Teste" });
    expect(msg).toContain("Boa tarde, Exemplo!");
    expect(msg).toContain("17,50 €");
    expect(msg).toContain("o IVA e a taxa da plataforma do pedido #9951");
    expect(msg).toContain("carregue em «Pagar»");
    expect(msg).not.toMatch(/Entidade|Referência:/);
    expect(mensagemParaPagarNaCarteira({ pedidoId: null, total: 5, divida: { iva: 0 }, nome: null })).toContain("Falta passar à CLYON 5,00 € — a taxa da plataforma,");
  });
});
