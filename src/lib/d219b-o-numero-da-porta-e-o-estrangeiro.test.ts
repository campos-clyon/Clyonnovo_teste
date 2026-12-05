import { describe, expect, it, vi, beforeEach } from "vitest";

/**
 * d219b (CEO e dono, 05-12-2026) — o #738 a fundo:
 *   1. as rotinas que só tinham o número (o «recebemos», o «sem propostas», o
 *      dia dos contratados, o lembrete do dia) chegam ao cliente estrangeiro
 *      quando o número é o da conversa do WhatsApp;
 *   2. a Vitória pede o número da porta antes do «Já tenho tudo»;
 *   3. a Mesa diz porque é que um pedido incompleto não seguiu para os parceiros.
 */

const linhasDoWhatsApp: Array<{ telefone: string }> = [];
vi.mock("./db", async (original) => ({
  ...(await original<typeof import("./db")>()),
  getPool: async () => ({
    execute: async () => [linhasDoWhatsApp, []],
  }),
}));

import { oClienteJaEscreveuDeste, origemWhatsApp, telemovelDoClienteNaBase } from "./telemovel-do-cliente-na-base";
import {
  lerONumeroDaPorta,
  moradaTemNumeroDaPorta,
  passosEmFalta,
  precisaDoNumeroDaPorta,
  recolhaNova,
  responderNaRecolha,
  type DadosDaRecolha,
  type EstadoDaRecolha,
} from "./whatsapp-recolha";
import { passoDaPergunta } from "./reler-a-conversa";
import { oQueFaltaNoPedido } from "./o-que-falta-no-pedido";
import { linhaDoIncompletoNaMesa } from "./envio-automatico-aos-parceiros";

describe("1. o número estrangeiro da conversa, nas rotinas que só tinham o número", () => {
  beforeEach(() => {
    linhasDoWhatsApp.length = 0;
  });

  it("o português sai logo, sem ir à base", async () => {
    expect(await telemovelDoClienteNaBase("912345678")).toBe("351912345678");
    expect(await telemovelDoClienteNaBase("211234567")).toBeNull();
  });

  it("o estrangeiro: sim se o pedido veio do WhatsApp", async () => {
    expect(origemWhatsApp(JSON.stringify({ origemPedido: "whatsapp" }))).toBe(true);
    expect(origemWhatsApp("{}")).toBe(false);
    expect(await telemovelDoClienteNaBase("+44 7700 900123", { rawOrderJson: '{"origemPedido":"whatsapp"}' })).toBe("447700900123");
  });

  it("o estrangeiro: sim se esse número exacto já nos escreveu; não se só os 9 últimos batem", async () => {
    expect(await telemovelDoClienteNaBase("+44 7700 900123")).toBeNull();
    linhasDoWhatsApp.push({ telefone: "337700900123" });
    expect(await oClienteJaEscreveuDeste("+44 7700 900123")).toBe(false);
    linhasDoWhatsApp.push({ telefone: "447700900123" });
    expect(await telemovelDoClienteNaBase("+44 7700 900123")).toBe("447700900123");
  });
});

// 15:10 em Lisboa, num dia de semana.
const TARDE = new Date("2026-12-03T15:10:00Z");

function conversa(mensagens: string[]) {
  let estado: EstadoDaRecolha = recolhaNova();
  const disse: string[] = [];
  mensagens.forEach((m, i) => {
    const r = responderNaRecolha(estado, m, TARDE, i > 0);
    estado = r.estado;
    disse.push(r.resposta);
  });
  return { estado: () => estado, disse };
}

describe("2. a Vitória pede o número da porta antes do resumo", () => {
  it("a regra: rua sem número pede; com número, «s/n», só a zona ou a rua por confirmar, não", () => {
    expect(moradaTemNumeroDaPorta("Rua das Flores 12")).toBe(true);
    expect(moradaTemNumeroDaPorta("Praceta das Flores, 2675-539 Odivelas")).toBe(false);
    expect(precisaDoNumeroDaPorta({ address: "Praceta das Flores" })).toBe(true);
    expect(precisaDoNumeroDaPorta({ address: "Praceta das Flores s/n" })).toBe(false);
    expect(precisaDoNumeroDaPorta({ address: "Odivelas (rua por confirmar)" })).toBe(false);
    expect(precisaDoNumeroDaPorta({ address: "Praceta das Flores", soAZona: true })).toBe(false);
    expect(precisaDoNumeroDaPorta({})).toBe(false);
  });

  it("a resposta: o número junta-se à rua; «sem número» fica s/n; conversa não conta", () => {
    const d: DadosDaRecolha = { address: "Praceta das Flores" };
    expect(lerONumeroDaPorta(d, "nº 12")).toBe(true);
    expect(d.address).toBe("Praceta das Flores n.º 12");
    const e: DadosDaRecolha = { address: "Praceta das Flores" };
    expect(lerONumeroDaPorta(e, "14b")).toBe(true);
    expect(e.address).toBe("Praceta das Flores n.º 14B");
    const s: DadosDaRecolha = { address: "Praceta das Flores" };
    expect(lerONumeroDaPorta(s, "Não tem número")).toBe(true);
    expect(moradaTemNumeroDaPorta(s.address!)).toBe(true);
    expect(lerONumeroDaPorta({ address: "Praceta das Flores" }, "não sei bem")).toBe(false);
  });

  it("o passo vem logo a seguir à morada, e a pergunta reconhece-se ao reler a conversa", () => {
    const falta = passosEmFalta({ serviceType: "esvaziamento_casa", contactName: "Ana", address: "Praceta das Flores" });
    expect(falta[0]).toBe("numeroDaPorta");
    expect(passoDaPergunta("Obrigada! E o número da porta, por favor? É o que leva o parceiro até si. Se a casa não tiver número, diga-me «sem número».")).toBe("numeroDaPorta");
    expect(passoDaPergunta("Só me falta a rua e o número da porta, por favor — é por aí que o parceiro se orienta.")).toBe("morada");
  });

  it("a conversa do #738: a rua sem número leva à pergunta do número, e não ao resto", () => {
    const c = conversa([
      "Olá! Gostava de pedir um orçamento. Apartamento para esvaziar em Odivelas.",
      "Ana Silva",
      "Praceta das Flores, codigo postal 2675-539.",
    ]);
    expect(c.disse[2]).toMatch(/número da porta/);
    expect(c.disse[2]).not.toMatch(/Já tenho tudo/);
    const depois = conversa([
      "Olá! Gostava de pedir um orçamento. Apartamento para esvaziar em Odivelas.",
      "Ana Silva",
      "Praceta das Flores, codigo postal 2675-539.",
      "nº 7",
    ]);
    expect(depois.estado().dados.address).toMatch(/n\.º 7/);
    expect(depois.disse[3]).not.toMatch(/número da porta/);
  });
});

describe("3. a Mesa diz porque é que o incompleto não seguiu", () => {
  it("a linha diz o que falta; sem faltas, nada", () => {
    // d226b: só o número da porta já não segura o pedido — segue, e pede-se ao cliente.
    expect(linhaDoIncompletoNaMesa(["numeroDaPorta"])).toBe("Segue para os parceiros sem número da porta — a pedir ao cliente.");
    expect(linhaDoIncompletoNaMesa(["descricao"])).toMatch(/^Não seguiu para os parceiros: falta /);
    expect(linhaDoIncompletoNaMesa(["fotografias", "numeroDaPorta"])).toMatch(/^Não seguiu para os parceiros: falta .+ e .+\.$/);
    expect(linhaDoIncompletoNaMesa([])).toBeNull();
    expect(linhaDoIncompletoNaMesa(null)).toBeNull();
  });

  it("o #738 como a Mesa o via: rua sem número conta como falta", () => {
    const faltas = oQueFaltaNoPedido({
      id: 738,
      serviceType: "esvaziamento_casa",
      contactName: "Cliente",
      address: "Praceta das Flores",
      postalCode: "2675-539",
      city: "Odivelas",
      floor: "5",
      hasElevator: "yes",
      parkingDistance: "near",
      description: "Esvaziar o apartamento: móveis e caixas.",
      urgency: "flexible",
      filesJson: JSON.stringify([{ id: "0", url: "https://exemplo.pt/a.jpg" }]),
      rawOrderJson: "{}",
    } as unknown as Parameters<typeof oQueFaltaNoPedido>[0]);
    expect(faltas).toContain("numeroDaPorta");
    expect(linhaDoIncompletoNaMesa(faltas)).toMatch(/número da porta/);
  });
});
