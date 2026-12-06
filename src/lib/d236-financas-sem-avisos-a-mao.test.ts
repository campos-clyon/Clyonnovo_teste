import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { comORelogioEm, DEPOIS_DO_MODELO } from "./relogio-dos-testes";
import { eParaTransferir, monteDaNegociacao, type LidoDaBase } from "./por-transferir";
import { METODO_PAGO_AO_PROFISSIONAL } from "./pago-em-mao";

/*
 * d236 (CEO e dono, 06-12-2026) — AS FINANÇAS SEM AVISOS A MÃO.
 *
 * *«Não entendo o porquê da notificação se é tudo automático.»* — o dono. O
 * selo e a faixa «N trabalhos confirmados ficaram por transferir» contavam
 * toda a negociação confirmada com `pagoEm` vazio; desde 15-11 o cliente paga
 * ao profissional diretamente e esses trabalhos nunca ganham `pagoEm`. O cartão
 * «Por transferir» dizia 0,00 € e o selo dizia 2. Agora os dois perguntam pela
 * mesma regra (`por-transferir.ts`, o monte «por_pagar» das Carteiras).
 */

comORelogioEm(DEPOIS_DO_MODELO);

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) =>
  s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^[ \t]*\/\/.*$/gm, "");

const DEPOIS_DO_CORTE = "2026-11-20T10:00:00Z";
const confirmado = { confirmadoEm: "2026-11-21T10:00:00Z", pagoEm: null, negociacaoCriadaEm: DEPOIS_DO_CORTE };
const nada: LidoDaBase = { recebidos: new Map(), doNovoModelo: new Set() };

describe("d236 — o selo só conta o que a CLYON tem mesmo de transferir", () => {
  it("um trabalho do modelo de 15-11 (o cliente pagou ao profissional) nunca entra", () => {
    const lido: LidoDaBase = { recebidos: new Map(), doNovoModelo: new Set([1]) };
    expect(monteDaNegociacao({ negociacaoId: 1, ...confirmado }, lido)).toBe("em_mao");
    expect(eParaTransferir({ negociacaoId: 1, ...confirmado }, lido)).toBe(false);
  });

  it("nem um trabalho pago em dinheiro, nem um registado «pago ao profissional»", () => {
    expect(eParaTransferir({ negociacaoId: 2, formaDePagamento: "dinheiro", ...confirmado }, nada)).toBe(false);
    const registado: LidoDaBase = {
      recebidos: new Map([[3, { metodo: METODO_PAGO_AO_PROFISSIONAL }]]),
      doNovoModelo: new Set([3]),
    };
    expect(eParaTransferir({ negociacaoId: 3, ...confirmado }, registado)).toBe(false);
  });

  it("nem um em que o cliente ainda não pagou à CLYON, nem um já transferido", () => {
    expect(monteDaNegociacao({ negociacaoId: 4, ...confirmado }, nada)).toBe("a_espera_do_cliente");
    expect(eParaTransferir({ negociacaoId: 4, ...confirmado }, nada)).toBe(false);
    const pago: LidoDaBase = { recebidos: new Map([[5, { metodo: "mbway" }]]), doNovoModelo: new Set() };
    expect(eParaTransferir({ negociacaoId: 5, ...confirmado, pagoEm: "2026-11-22T10:00:00Z" }, pago)).toBe(false);
  });

  it("só o que o cliente pagou à CLYON (modelo antigo) e ainda não saiu para o profissional", () => {
    const pago: LidoDaBase = { recebidos: new Map([[6, { metodo: "mbway" }]]), doNovoModelo: new Set() };
    expect(monteDaNegociacao({ negociacaoId: 6, ...confirmado }, pago)).toBe("por_pagar");
    expect(eParaTransferir({ negociacaoId: 6, ...confirmado }, pago)).toBe(true);
  });
});

describe("d236 — o selo e o cartão perguntam pela mesma regra", () => {
  const DB = ler("src/lib/db.ts");
  const novidades = semComentarios(
    DB.slice(DB.indexOf("export async function contarNovidades("), DB.indexOf("/* ── A PAPELEIRA DO SUPORTE")),
  );

  it("contarNovidades conta as Carteiras por porTransferirDesde, e não pela consulta de antes", () => {
    expect(novidades).toContain('await import("./por-transferir-na-base")');
    expect(novidades).toContain("saida.carteiras = (await porTransferirDesde(desde.carteiras)).length;");
    expect(novidades).not.toMatch(/"carteiras",\s*`SELECT COUNT/);
  });

  it("porTransferirDesde lê o modelo e os pagamentos como a lista das Carteiras, e filtra por eParaTransferir", () => {
    const base = semComentarios(ler("src/lib/por-transferir-na-base.ts"));
    expect(base).toContain("await negociacoesPagasComDetalhe(");
    expect(base).toContain("await contratadasNoNovoModelo(");
    expect(base).toContain("eParaTransferir(l, { recebidos, doNovoModelo })");
    expect(base).toContain("n.confirmadoEm > ?");
  });

  it("a lista das Carteiras decide o monte com as mesmas perguntas (modelo, pago ao profissional, cliente pagou)", () => {
    const rota = semComentarios(ler("src/app/api/admin/carteiras/route.ts"));
    expect(rota).toContain("doNovoModelo.has(Number(l.negociacaoId)) &&");
    expect(rota).toContain("!pagoAoProfissionalRegistado(l.formaDePagamento, recebidos.get(Number(l.negociacaoId))?.metodo);");
    expect(rota).toContain("!verificaOPagamento({ negociacaoCriadaEm: (l.negociacaoCriadaEm as Date | string | null) ?? null }) ||");
    expect(rota).toContain("comoEntrou: fecho?.metodo ?? null,");
    expect(rota).toContain("novoModelo: novo,");
    expect(rota).toContain("clientePagou: clienteJaPagou,");
  });
});

describe("d236 — os textos do modelo de hoje, sem alarmes", () => {
  const PAINEL = ler("src/components/admin/AdminCarteirasPanel.tsx");
  const GESTORA = ler("src/components/admin/financas/GestoraDeContas.tsx");

  it("o painel já não pede para «marcar como pago» o que entra sozinho", () => {
    expect(PAINEL).not.toContain("marque como pago aqui");
    expect(PAINEL).not.toContain("enquanto não houver ligação directa");
    expect(PAINEL).toContain("Desde 15/11 o cliente paga ao profissional diretamente, e o que entra pelo euPago fecha-se sozinho.");
  });

  it("o que depende de uma pessoa diz porquê numa linha, a âmbar", () => {
    expect(PAINEL).toContain("deve à CLYON {euros(c.aPagarAClyon ?? 0)} — {PORQUE_DEVE_A_CLYON}");
    expect(PAINEL).toContain("Fecha-se sozinho quando ele paga a referência; só se regista aqui um pagamento feito por outra via.");
    expect(PAINEL).toContain("Registar um pagamento feito por outra via");
  });

  it("a faixa das Finanças deixa de ser vermelha e diz onde está o dinheiro", () => {
    const faixa = GESTORA.slice(GESTORA.indexOf("{novasPorTransferir > 0 && (\n            <p"));
    expect(faixa.slice(0, 400)).toContain("border-amber-500/30 bg-amber-500/10");
    expect(faixa.slice(0, 400)).not.toContain("rose");
    expect(GESTORA).toContain("— está em «A pagar agora».");
  });
});
