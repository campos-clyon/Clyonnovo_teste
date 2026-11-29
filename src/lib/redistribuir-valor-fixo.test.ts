import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ofertaAoRedistribuir } from "./oferta-clyon";

/**
 * REDISTRIBUIR TAMBÉM NOS DE VALOR FIXO — d151 (29-11-2026).
 *
 * «Coloca a opção de redistribuir aqui» — o dono, no cartão de valor fixo da
 * Mesa («À espera de propostas»). O botão é o das negociações (a mesma função
 * do painel e a mesma rota); num de valor fixo, os parceiros novos recebem a
 * mesma oferta — o valor e a taxa do trabalho — e não uma negociação aberta.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (f: string) =>
  f.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("a oferta de quem redistribui um de valor fixo", () => {
  it("o mesmo valor fixo e a taxa do trabalho, a vários", () => {
    const quando = new Date("2026-12-03T09:00:00Z");
    expect(ofertaAoRedistribuir({ valorFixoClyon: "55.00", taxaClyon: "0.15", dataAgendada: quando })).toEqual({
      valor: 55,
      modo: "distribuida",
      taxas: { cliente: 0, profissional: 0.15 },
      quando,
    });
  });

  it("um antigo, sem taxa escrita: sem taxas (ficam as da oferta antiga)", () => {
    const o = ofertaAoRedistribuir({ valorFixoClyon: 120, taxaClyon: null });
    expect(o).toEqual({ valor: 120, modo: "distribuida", quando: null });
    expect(o).not.toHaveProperty("taxas");
  });

  it("um pedido que não é de valor fixo segue como negociação", () => {
    expect(ofertaAoRedistribuir({ valorFixoClyon: null, taxaClyon: null })).toBeNull();
    expect(ofertaAoRedistribuir({})).toBeNull();
    expect(ofertaAoRedistribuir({ valorFixoClyon: "" })).toBeNull();
    expect(ofertaAoRedistribuir({ valorFixoClyon: "abc" })).toBeNull();
  });
});

describe("a rota de redistribuir manda a oferta nos de valor fixo", () => {
  const ROTA = semComentarios(ler("src/app/api/admin/negociacoes/redistribuir/route.ts"));
  const corpo = ROTA.slice(ROTA.indexOf("export async function POST("));

  it("lê a oferta do pedido e passa-a à distribuição", () => {
    expect(corpo).toContain("ofertaAoRedistribuir(");
    expect(corpo).toMatch(/oferta \? \{ oferta \} : undefined\)/);
    expect(corpo).toContain("valorDesejadoCliente: oferta ? oferta.valor");
  });

  it("as recusas de sempre continuam antes de distribuir", () => {
    const distribui = corpo.indexOf("distribuirPedido(");
    expect(corpo.indexOf("pedidoArrumado(pedido.status)")).toBeLessThan(distribui);
    expect(corpo.indexOf("recusaSeForaDaZona")).toBeLessThan(distribui);
    expect(corpo.indexOf('n.estado === "acordada"')).toBeLessThan(distribui);
  });
});

describe("o botão no cartão de valor fixo", () => {
  const CARTAO = semComentarios(ler("src/components/admin/TrabalhoClyon.tsx"));
  const PAINEL = semComentarios(ler("src/components/admin/AdminNegociacoesPanel.tsx"));

  it("o painel passa a mesma função das negociações", () => {
    expect(PAINEL).toContain("onRedistribuir={() => void redistribuir(t.pedidoId)}");
    expect(PAINEL).toContain("aRedistribuir={ocupado === `r${t.pedidoId}`}");
  });

  it("aparece enquanto ninguém o tem, no estilo dos outros da barra", () => {
    const i = CARTAO.indexOf("onClick={onRedistribuir}");
    expect(i).toBeGreaterThan(0);
    const antes = CARTAO.slice(CARTAO.lastIndexOf("{onRedistribuir", i), i);
    expect(antes).toContain("!a");
    expect(antes).toContain('r.fase === "a_espera"');
    const botao = CARTAO.slice(i, CARTAO.indexOf("</button>", i));
    expect(botao).toContain("Redistribuir");
    expect(botao).toContain("rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium");
    expect(botao).not.toContain("rounded-full");
  });
});
