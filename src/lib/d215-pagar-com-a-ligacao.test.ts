// relógio: datas explícitas — o token e o «agora» do modelo vêm fixos daqui.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";

/**
 * d215 (CEO e dono, 04-12-2026) — QUEM TEM A LIGAÇÃO VÁLIDA VÊ COMO PAGAR.
 *
 * As mensagens de fecho dizem «os dados para pagar estão no seu pedido». Quem
 * abria o pedido só pela ligação, sem conta, não via o IBAN nem o MB WAY (d4) e
 * ficava sem forma de pagar. Agora: ligação válida + trabalho contratado → vê os
 * dados do parceiro contratado, só para ler; o «Já paguei» continua a pedir conta.
 * Dados fictícios.
 */

const AGORA = new Date("2026-12-04T12:00:00Z");
const IBAN_FICTICIO = "PT50000000000000000000099";

const estado = vi.hoisted(() => ({
  pedido: null as null | Record<string, unknown>,
  linha: null as null | Record<string, unknown>,
  sessao: null as null | { user: { email: string } },
  jaPaguei: 0,
}));

vi.mock("./db", () => ({
  getSimulatorOrderById: async () => estado.pedido,
  negociacoesDoPedido: async () => (estado.linha ? [estado.linha] : []),
  getSimulatorOrderByAcessoTokenHash: async () => null,
  getPool: async () => null,
  registarSemFalhar: async () => {},
}));
vi.mock("./cliente-auth", () => ({ sessaoDoCliente: async () => estado.sessao }));
vi.mock("./limite-rota-publica", () => ({ limitarRotaPublica: async () => ({ erro: null }) }));
vi.mock("./relogio-do-modelo", () => ({ agoraDoModelo: () => AGORA }));
vi.mock("./novo-modelo", async (orig) => ({ ...(await orig<object>()), novoModeloEmVigor: () => true }));
vi.mock("./pagamentos-na-base", () => ({ pagamentosDaNegociacao: async () => [] }));
vi.mock("./taxa-a-passar-a-clyon", async (orig) => ({ ...(await orig<object>()), negociacaoNoNovoModelo: () => true }));
vi.mock("./pagamento-registado-no-servidor", () => ({
  dizerQueJaPagou: async () => {
    estado.jaPaguei += 1;
    return { status: 200, corpo: { ok: true } };
  },
}));
vi.mock("./pagar-ao-parceiro-para-o-cliente", () => ({
  oQueOClienteVeDoParceiro: async () => ({
    pagaAoParceiro: true,
    frase: "Paga diretamente ao parceiro que contratou.",
    parceiro: "Parceiro Exemplo",
    paraPagar: { iban: IBAN_FICTICIO, titular: "Parceiro Exemplo", mbway: "910000000" },
    semDados: null,
    registo: { estado: "por_pagar", pago: false, texto: null, podeDizerQuePagou: true, botao: "Já paguei", total: 123, confirmacoes: { mbway: "?" } },
    dadosPorConfirmar: false,
    dadosMudaram: null,
    perfilFiscal: { fatura: "Fatura com IVA", guia: null, regimeParaAConta: "normal" },
    totalEmTexto: "Total: 123,00 € com IVA (100,00 € sem IVA)",
    conta: { semIva: 100, faturaDoParceiro: 110, ivaDoParceiro: 10, faturaDaTaxa: 13, ivaDaTaxa: 2, total: 123 },
    comoPagar: "mbway",
    opcoes: [{ id: "mbway", curta: "MB WAY", cliente: "x" }],
    faturas: { frase: "f", daTaxa: { url: "https://exemplo.invalid/a", nome: null }, doTrabalho: null },
  }),
}));

import { gerarTokenDeAcesso } from "./pedido-acesso";
import { CABECALHO_DO_TOKEN_DO_PAGAMENTO } from "./cabecalho-do-pagamento";
import { trabalhoQueSePodePagar } from "./acesso-ao-pagamento";
import { GET, POST } from "../app/api/pagamentos/ao-parceiro/route";
import { LIGACAO_CORTADA, ligacaoCortada } from "./ligacao-ja-nao-valida";
import { ligacaoDoPedidoValida, pedidoPelaLigacaoAnterior } from "./ligacoes-do-pedido";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (f: string) => f.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

const ligacao = gerarTokenDeAcesso(new Date("2026-12-01T10:00:00Z"));

function pedidoCom(estadoDaNegociacao: string, status = "confirmado") {
  estado.pedido = {
    id: 9001,
    status,
    contactEmail: "cliente@exemplo.invalid",
    acessoTokenHash: ligacao.hash,
    acessoTokenExpiraEm: ligacao.expiraEm,
    createdAt: new Date("2026-12-01T10:00:00Z"),
  };
  estado.linha = {
    id: 77,
    providerId: 5,
    profissionalNome: "Parceiro Exemplo",
    estado: estadoDaNegociacao,
    valorAcordado: 100,
    regimeIva: "normal",
    createdAt: new Date("2026-12-02T10:00:00Z"),
  };
}

function pedidoGet(token?: string) {
  return new NextRequest("http://localhost/api/pagamentos/ao-parceiro?pedidoId=9001&negociacaoId=77", {
    headers: token ? { [CABECALHO_DO_TOKEN_DO_PAGAMENTO]: token } : {},
  });
}

function pedidoPost(corpo: Record<string, unknown>, token?: string) {
  return new NextRequest("http://localhost/api/pagamentos/ao-parceiro", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { [CABECALHO_DO_TOKEN_DO_PAGAMENTO]: token } : {}) },
    body: JSON.stringify({ pedidoId: 9001, negociacaoId: 77, ...corpo }),
  });
}

beforeEach(() => {
  estado.sessao = null;
  estado.jaPaguei = 0;
  pedidoCom("acordada");
});

describe("d215 (1) — a ligação válida de um trabalho contratado vê os dados do parceiro", () => {
  it("ligação válida + acordada → o IBAN e o MB WAY do parceiro contratado, só para ler", async () => {
    const r = await GET(pedidoGet(ligacao.token));
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.convidado).toBe(true);
    expect(j.paraPagar).toEqual({ iban: IBAN_FICTICIO, titular: "Parceiro Exemplo", mbway: "910000000" });
    expect(j.totalEmTexto).toContain("123,00 €");
    // Nada de escrever nem de ver mais do que o necessário.
    expect(j.opcoes).toEqual([]);
    expect(j.registo.podeDizerQuePagou).toBe(false);
    expect(j).not.toHaveProperty("faturas");
    expect(j).not.toHaveProperty("conta");
    expect(j).not.toHaveProperty("comoPagar");
    expect(JSON.stringify(j)).not.toMatch(/confirmacoes|regimeParaAConta|exemplo\.invalid/);
    // E o cartão de criar conta diz a verdade: registar é da conta.
    expect(j.cartao.texto).toContain("Para registar o pagamento");
    expect(j.cartao.texto).not.toContain("ver os dados de pagamento");
  });

  it("ligação válida + negociação por fechar → não vê nada (409)", async () => {
    for (const e of ["aberta", "aguarda_contratacao", "recusada"]) {
      pedidoCom(e);
      const r = await GET(pedidoGet(ligacao.token));
      expect(r.status).toBe(409);
      expect(JSON.stringify(await r.json())).not.toContain(IBAN_FICTICIO);
    }
  });

  it("sem ligação, ou com uma ligação inválida, não vê nada (404)", async () => {
    const outra = gerarTokenDeAcesso(new Date("2026-12-01T10:00:00Z"));
    for (const token of [undefined, outra.token, "curta", ligacao.token.slice(0, 20)]) {
      const r = await GET(pedidoGet(token));
      expect(r.status).toBe(404);
      expect(JSON.stringify(await r.json())).not.toContain(IBAN_FICTICIO);
    }
  });

  it("uma ligação expirada não vê nada", async () => {
    const velha = gerarTokenDeAcesso(new Date("2026-10-01T10:00:00Z"));
    estado.pedido = { ...estado.pedido, acessoTokenHash: velha.hash, acessoTokenExpiraEm: velha.expiraEm };
    const r = await GET(pedidoGet(velha.token));
    expect(r.status).toBe(404);
  });

  it("um pedido fechado: a ligação já não conta como ligação válida — só o cartão, sem IBAN", async () => {
    pedidoCom("acordada", "cancelado");
    const r = await GET(pedidoGet(ligacao.token));
    const j = await r.json();
    expect(JSON.stringify(j)).not.toContain(IBAN_FICTICIO);
  });

  it("com a conta, a vista completa (como antes)", async () => {
    estado.sessao = { user: { email: "cliente@exemplo.invalid" } };
    const j = await (await GET(pedidoGet())).json();
    expect(j.convidado).toBeUndefined();
    expect(j.opcoes.length).toBe(1);
    expect(j.registo.podeDizerQuePagou).toBe(true);
  });
});

describe("d215 (1) — escrever continua a ser só com a conta", () => {
  it("«Já paguei» com a ligação e sem conta → 403, e nada fica registado", async () => {
    const r = await POST(pedidoPost({ jaPaguei: true, forma: "mbway" }, ligacao.token));
    expect(r.status).toBe(403);
    const j = await r.json();
    expect(j.convidado).toBe(true);
    expect(estado.jaPaguei).toBe(0);
  });

  it("escolher como paga, com a ligação e sem conta → 403", async () => {
    const r = await POST(pedidoPost({ comoPagar: "mbway" }, ligacao.token));
    expect(r.status).toBe(403);
  });

  it("com a conta, o «Já paguei» regista", async () => {
    estado.sessao = { user: { email: "cliente@exemplo.invalid" } };
    const r = await POST(pedidoPost({ jaPaguei: true, forma: "mbway" }));
    expect(r.status).toBe(200);
    expect(estado.jaPaguei).toBe(1);
  });
});

describe("d215 (1) — a sessão de convidado da app", () => {
  it("só abre o pedido dela, e conta como ligação", async () => {
    const a = await trabalhoQueSePodePagar(9001, 77, { convidadoDoPedido: 9001 }, AGORA);
    expect(a.ok && a.trabalho.porLigacao).toBe(true);
    expect(a.ok && a.trabalho.porSessao).toBe(false);
    const b = await trabalhoQueSePodePagar(9001, 77, { convidadoDoPedido: 9002 }, AGORA);
    expect(b.ok).toBe(false);
  });

  it("a R5 do convidado leva os dados só pela vista da ligação, e só com o convidado da porta", () => {
    const l = ler("src/lib/pedidos-do-cliente.ts");
    const i = l.indexOf("export async function pedidoDoConvidadoParaAApp(");
    const corpo = semComentarios(l.slice(i));
    expect(corpo).toContain("vistoParaQuemTemALigacao(await oQueOClienteVeDoParceiro(acesso.trabalho))");
    expect(corpo).toContain("{ convidadoDoPedido: Number(convidado.pedidoId) }");
    expect(corpo).toContain("!acesso.trabalho.porLigacao");
    expect(corpo).not.toContain("pagamentoParaAApp(");
    const rota = ler("src/app/api/cliente/pedidos/[id]/route.ts");
    expect(rota).toContain("await pedidoDoConvidadoParaAApp(pedidoId, new Date(), convidado);");
  });

  it("a app e o site desenham o bloco só para ler", () => {
    const v = semComentarios(ler("app-cliente/src/componentes/VistaDoPedido.tsx"));
    expect(v).toContain("daR5={p.pagarComALigacao}");
    const t = semComentarios(ler("app-cliente/src/componentes/TrabalhoClyon.tsx"));
    expect(t).toContain("daR5={pedido.pagarComALigacao}");
    const s = ler("src/components/PagarAoParceiro.tsx");
    expect(s).toContain("const soLeitura = soParaVer || visto.convidado === true;");
    expect(s).toContain("{!soLeitura && visto.opcoes");
    expect(s).toContain("{!soLeitura && visto.registo?.podeDizerQuePagou");
  });
});

describe("d215 (2) — a ligação cortada diz-se cortada", () => {
  it("um token sem a forma de um token é «cortada»; um token bem formado não", () => {
    expect(ligacaoCortada(ligacao.token)).toBe(false);
    for (const t of [ligacao.token.slice(0, 30) + "…", ligacao.token.slice(0, 30) + "%E2%80%A6", "abc", ligacao.token + "x", "a".repeat(42) + "!", "%E0%A4%A"]) {
      expect(ligacaoCortada(t)).toBe(true);
    }
    expect(LIGACAO_CORTADA).toBe("Esta ligação chegou cortada — toque na ligação completa da mensagem ou peça uma nova no WhatsApp");
  });

  it("a página mostra a frase da ligação cortada antes de ir à base", () => {
    const p = semComentarios(ler("src/app/pedido/[token]/page.tsx"));
    const i = p.indexOf("if (ligacaoCortada(token))");
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(p.indexOf("getSimulatorOrderByAcessoTokenHash(hashDeToken(token))"));
    expect(p).toContain("titulo={LIGACAO_CORTADA}");
  });
});

describe("d215 (3) — a promoção à plataforma guarda a ligação de antes", () => {
  it("promoverPedidoAPlataforma guarda a anterior antes de escrever a nova", () => {
    const DB = semComentarios(ler("src/lib/db.ts"));
    const i = DB.indexOf("export async function promoverPedidoAPlataforma(");
    const corpo = DB.slice(i, DB.indexOf("\n}\n", i));
    expect(corpo.indexOf("await guardarALigacaoAnterior(pool, pedidoId, hash);")).toBeGreaterThan(0);
    expect(corpo.indexOf("await guardarALigacaoAnterior(")).toBeLessThan(corpo.indexOf("UPDATE simulatorOrders"));
  });

  it("a ligação de antes da promoção continua a abrir o pedido (pela regra das anteriores, d161)", () => {
    const antes = gerarTokenDeAcesso(new Date("2026-12-03T10:00:00Z"));
    const depois = gerarTokenDeAcesso(new Date("2026-12-03T11:00:00Z"));
    const pedidoAgora = { id: 9001, status: "sem_assistente", acessoTokenHash: depois.hash, acessoTokenExpiraEm: depois.expiraEm };
    const pelaAnterior = pedidoPelaLigacaoAnterior({ ...pedidoAgora, hashDaLigacaoAnterior: antes.hash, prazoDaLigacaoAnterior: antes.expiraEm });
    expect(ligacaoDoPedidoValida(antes.token, pelaAnterior, AGORA)).toEqual({ valido: true });
    expect(pelaAnterior.id).toBe(9001);
  });
});
