import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/*
 * d160 (CEO e dono, 29-11-2026): a referência da taxa ao parceiro acompanha o
 * valor corrigido. Um trabalho confirmado com a Multibanco da confirmação por
 * pagar, corrigido depois para um valor mais baixo: fica UMA só referência
 * pendente, com o valor novo e o prazo da antiga; a antiga passa a
 * «substituido». Dados inventados.
 *
 * d167 (CEO e dono, 30-11-2026): a correcção já não gera outra referência —
 * a antiga deixa de valer (cancelada com o motivo) e o parceiro paga o valor
 * novo na carteira, em «Pagar». O aviso diz quanto deve, sem números.
 */

const linhas: Array<Record<string, unknown>> = [];
const trabalho = {
  pedidoId: 9160,
  negociacaoId: 1600,
  providerId: 16,
  profissionalNome: "Exemplo",
  acordado: 145.75,
  regime: "normal",
  taxas: { cliente: 0, profissional: 0.1 },
  formaDePagamento: "plataforma",
  acrescimo: 0,
  modelo: "iva_incluido",
  libertado: true,
  novoModelo: true,
  reservaCent: 0,
  porHora: null,
  telefoneDoCliente: null,
  telefoneDoProfissional: "910000000",
  nomeDoCliente: null,
  emailDoCliente: null,
};

vi.mock("./db", () => ({ registarSemFalhar: vi.fn(async () => {}), getPool: vi.fn(async () => null) }));
vi.mock("./acesso-ao-pagamento", () => ({
  trabalhoVistoPeloBackoffice: vi.fn(async () => ({ ok: true, trabalho: { ...trabalho } })),
}));
vi.mock("./marcas-da-divida-na-base", () => ({ marcasDasNegociacoes: vi.fn(async () => new Map()) }));
vi.mock("./pagamento-agrupado-na-base", () => ({ substituirOsAgrupadosDoTrabalho: vi.fn(async () => 0) }));
vi.mock("./cobrancas-na-base", () => ({ dividasDoProfissional: vi.fn(async () => []) }));
vi.mock("./pedir-ao-eupago", () => ({
  pedirPagamento: vi.fn(async () => ({ ok: true, referencia: "111 222 333", entidade: "12345", trid: "t-160" })),
}));
// A base a fingir, com a regra de `substituirAsAnteriores` (mesma conta, outro valor ou mesmo método).
function substituir(novoId: number) {
  const nova = linhas.find((l) => l.id === novoId);
  if (!nova) return;
  const daDivida = (l: Record<string, unknown>) => l.parte === "divida";
  for (const l of linhas) {
    if (l.id === novoId || l.estado !== "pendente" || daDivida(l) !== daDivida(nova)) continue;
    if (l.metodo === nova.metodo || Math.abs(Number(l.valor) - Number(nova.valor)) > 0.011) l.estado = "substituido";
  }
}
vi.mock("./pagamentos-na-base", () => ({
  pagamentosDaNegociacao: vi.fn(async () => linhas.map((l) => ({ ...l }))),
  abrirPagamento: vi.fn(async (d: Record<string, unknown>) => {
    const id = 700 + linhas.length;
    linhas.unshift({ id, estado: "pendente", referencia: null, entidade: null, ...d });
    return id;
  }),
  marcarPedido: vi.fn(async (id: number, r: Record<string, unknown>) => {
    const l = linhas.find((x) => x.id === id);
    if (l) Object.assign(l, { referencia: r.referencia, entidade: r.entidade });
    substituir(id);
  }),
  substituirAsAnteriores: vi.fn(async (id: number) => substituir(id)),
  marcarFalhado: vi.fn(async () => {}),
  fecharSemPagar: vi.fn(async (id: number, estado: string) => {
    const l = linhas.find((x) => x.id === id);
    if (l && l.estado === "pendente") l.estado = estado;
    return { feito: true };
  }),
}));

import {
  acompanharOValorNaReferencia,
  gerarReferenciaDaDivida,
  prazoHerdado,
  referenciasDeOutroValor,
} from "./cobrar-divida-do-profissional";
import { referenciaVivaDaDivida } from "./referencia-da-divida-no-backoffice";
import { avisoAoProfissional } from "./avisos-do-backoffice";
import * as pedir from "./pedir-ao-eupago";
import * as base from "./pagamentos-na-base";

const antes = { chave: process.env.EUPAGO_API_KEY, ambiente: process.env.EUPAGO_AMBIENTE };
const PRAZO_ANTIGO = new Date(Date.now() + 2.5 * 86_400_000);
const pendentes = () => linhas.filter((l) => l.estado === "pendente");

describe("d160 — a referência da taxa ao parceiro acompanha o valor corrigido", () => {
  beforeEach(() => {
    process.env.EUPAGO_API_KEY = "chave-de-teste";
    process.env.EUPAGO_AMBIENTE = "sandbox";
    trabalho.acordado = 145.75;
    linhas.length = 0;
    // A Multibanco da confirmação, ainda do valor antigo (220 € a 10 %: 22 € + 23 % = 27,06 €).
    linhas.push({
      id: 600,
      estado: "pendente",
      metodo: "multibanco",
      valor: 27.06,
      parte: "trabalho",
      referencia: "999 000 111",
      entidade: "12345",
      expiraEm: PRAZO_ANTIGO,
    });
    vi.mocked(pedir.pedirPagamento).mockClear();
    vi.mocked(base.abrirPagamento).mockClear();
  });
  afterAll(() => {
    process.env.EUPAGO_API_KEY = antes.chave;
    process.env.EUPAGO_AMBIENTE = antes.ambiente;
  });

  it("valor corrigido com referência pendente → a antiga deixa de valer e não se gera outra (d167: paga-se na carteira)", async () => {
    const r = await acompanharOValorNaReferencia(1600, { tipo: "clyon", nome: "teste" });
    expect(r).not.toBeNull();
    expect(r!.divida.total).toBe(17.93);
    expect(r!.anuladas.map((p) => p.id)).toEqual([600]);
    expect(vi.mocked(pedir.pedirPagamento)).not.toHaveBeenCalled();
    expect(vi.mocked(base.abrirPagamento)).not.toHaveBeenCalled();
    expect(pendentes()).toHaveLength(0);
    expect(linhas.find((l) => l.id === 600)?.estado).toBe("cancelado");
  });

  it("a seguir, nada mais: já não há nada de outro valor", async () => {
    await acompanharOValorNaReferencia(1600, { tipo: "clyon", nome: "teste" });
    const outra = await acompanharOValorNaReferencia(1600, { tipo: "clyon", nome: "teste" });
    expect(outra).toBeNull();
    expect(vi.mocked(pedir.pedirPagamento)).not.toHaveBeenCalled();
  });

  it("sem referência pendente, a correcção não gera nenhuma (o parceiro pede-a na carteira)", async () => {
    linhas[0].estado = "expirado";
    expect(await acompanharOValorNaReferencia(1600, { tipo: "clyon", nome: "teste" })).toBeNull();
    expect(vi.mocked(pedir.pedirPagamento)).not.toHaveBeenCalled();
  });

  it("já paga, não se mexe", async () => {
    linhas[0].estado = "pago";
    expect(await acompanharOValorNaReferencia(1600, { tipo: "clyon", nome: "teste" })).toBeNull();
    expect(vi.mocked(pedir.pedirPagamento)).not.toHaveBeenCalled();
    expect(linhas[0].estado).toBe("pago");
  });

  it("o «Gerar referência» do backoffice também substitui a de outro valor, com o mesmo prazo", async () => {
    const r = await gerarReferenciaDaDivida(1600, { metodo: "multibanco", autor: { tipo: "clyon", nome: "teste" } });
    expect(r.ok && !r.reaproveitada).toBe(true);
    expect(pendentes()).toHaveLength(1);
    expect(pendentes()[0].valor).toBe(17.93);
    expect((pendentes()[0].expiraEm as Date).getTime()).toBe(PRAZO_ANTIGO.getTime());
  });

  it("com uma do valor certo já ao lado, reaproveita-a e a de outro valor fica substituída", async () => {
    linhas.unshift({ id: 601, estado: "pendente", metodo: "multibanco", valor: 17.93, parte: "trabalho", referencia: "5", entidade: "1", expiraEm: PRAZO_ANTIGO });
    const r = await gerarReferenciaDaDivida(1600, { metodo: "multibanco", autor: { tipo: "clyon", nome: "teste" } });
    expect(r.ok && r.reaproveitada).toBe(true);
    expect(pendentes().map((l) => l.id)).toEqual([601]);
  });
});

describe("d160 — as regras puras", () => {
  const agora = Date.now();
  it("só contam as pendentes vivas de outro valor", () => {
    const l = [
      { id: 1, estado: "pendente", metodo: "multibanco", valor: 27.06, referencia: "1", expiraEm: new Date(agora + 3_600_000) },
      { id: 2, estado: "pendente", metodo: "multibanco", valor: 17.93, referencia: "2", expiraEm: null },
      { id: 3, estado: "pendente", metodo: "multibanco", valor: 27.06, referencia: "3", expiraEm: new Date(agora - 1) },
      { id: 4, estado: "substituido", metodo: "multibanco", valor: 27.06, referencia: "4", expiraEm: null },
    ];
    expect(referenciasDeOutroValor(l, 17.93, agora).map((x) => x.id)).toEqual([1]);
  });
  it("o prazo herda-se só com folga", () => {
    const longe = new Date(agora + 2 * 86_400_000);
    expect(prazoHerdado([{ metodo: "multibanco", expiraEm: longe }], agora)?.getTime()).toBe(longe.getTime());
    expect(prazoHerdado([{ metodo: "multibanco", expiraEm: new Date(agora + 3_600_000) }], agora)).toBeNull();
    expect(prazoHerdado([{ metodo: "mbway", expiraEm: longe }], agora)).toBeNull();
  });
  it("o backoffice não mostra como viva uma referência de outro valor", () => {
    const l = [{ estado: "pendente", metodo: "multibanco", valor: 27.06, parte: "trabalho", referencia: "1", entidade: "1", expiraEm: null }];
    expect(referenciaVivaDaDivida({ aParte: false, total: 17.93 }, l, new Date())).toBeNull();
    expect(referenciaVivaDaDivida({ aParte: false, total: 27.06 }, l, new Date())).not.toBeNull();
  });
  it("o aviso ao parceiro diz quanto deve, sem números de referência (d167)", () => {
    const a = avisoAoProfissional("valor_corrigido", 9160, { referencia: { valor: 17.93 } });
    expect(a.body).not.toContain("Ref.");
    expect(a.body).not.toContain("Ent.");
    expect(a.body).toContain("Deve 17,93 € à CLYON — pague na carteira");
    expect(a.body).toContain("A referência anterior deixou de valer");
    expect(avisoAoProfissional("valor_corrigido", 9160).body).toContain("Toque para ver");
  });
});

describe("d160 — os caminhos que mudam o valor chamam a regra antes do aviso", () => {
  const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
  for (const [nome, ficheiro] of [
    ["Corrigir o valor", "src/app/api/admin/negociacoes/valor/route.ts"],
    ["Folha final", "src/lib/folha-final-no-servidor.ts"],
  ] as const) {
    it(nome, () => {
      const s = ler(ficheiro);
      const regra = s.indexOf("await acompanharOValorNaReferencia(");
      const aviso = s.indexOf('"valor_corrigido", {');
      expect(regra).toBeGreaterThan(0);
      expect(aviso).toBeGreaterThan(regra);
      expect(s).toContain("referencia: novaReferencia ? aPagarParaOAviso(novaReferencia) : null");
    });
  }
});
