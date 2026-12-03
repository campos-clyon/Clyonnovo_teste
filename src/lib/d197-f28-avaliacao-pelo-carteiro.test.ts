import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { podePedirAAvaliacao, textosDaAvaliacao, EVENTO_DA_AVALIACAO, type TrabalhoParaAvaliar } from "./avaliacao-pelo-carteiro";
import { ESCREVER_NO_GOOGLE_URL } from "./avaliacoes-publicas";
import { ROTINAS_DO_CARTEIRO } from "./carteiro-do-cliente";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const AGORA = new Date("2026-12-03T12:00:00Z");
const dias = (n: number) => new Date(AGORA.getTime() - n * 86_400_000);
const T = (over: Partial<TrabalhoParaAvaliar> = {}): TrabalhoParaAvaliar => ({
  negociacaoId: 9,
  pedidoId: 700,
  nomeDoCliente: "Ana Maria",
  parceiro: "Rui",
  confirmadoEm: dias(2),
  pagoEm: dias(1),
  avaliadoEm: null,
  ...over,
});

describe("d197-F2.8 — o pedido de avaliação pelo carteiro (ensaio)", () => {
  it("só depois de pago, um dia depois de confirmado, uma vez, e só nos 14 dias depois do pagamento", () => {
    expect(podePedirAAvaliacao(T(), AGORA)).toBe(true);
    expect(podePedirAAvaliacao(T({ pagoEm: null }), AGORA)).toBe(false);
    expect(podePedirAAvaliacao(T({ confirmadoEm: dias(0.5) }), AGORA)).toBe(false);
    expect(podePedirAAvaliacao(T({ avaliadoEm: dias(0) }), AGORA)).toBe(false);
    expect(podePedirAAvaliacao(T({ pagoEm: dias(20), confirmadoEm: dias(21) }), AGORA)).toBe(false);
  });

  it("o texto: «parceiro», a plataforma e o Google; nada de «no próprio dia»", () => {
    const t = textosDaAvaliacao(T());
    expect(t.whatsapp).toContain("Olá Ana.");
    expect(t.whatsapp).toContain("o parceiro Rui");
    expect(t.whatsapp).toContain("https://clyon.pt/conta");
    expect(t.whatsapp).toContain(ESCREVER_NO_GOOGLE_URL);
    expect(t.email?.assunto).toContain("#700");
    expect(JSON.stringify(t)).not.toMatch(/próprio dia|assistente online|virtual/i);
    // Uma chave por trabalho: a mesma negociação nunca pede duas vezes.
    expect(EVENTO_DA_AVALIACAO(9)).toBe("avaliacao_n9");
  });

  it("as rotinas novas não se ligam; a d102 liga-se só com o ensaio limpo", () => {
    expect(ROTINAS_DO_CARTEIRO.sem_propostas.podeLigar).toBe(true);
    expect(ROTINAS_DO_CARTEIRO.avaliacao.podeLigar).toBe(false);
    expect(ROTINAS_DO_CARTEIRO.adjudicacao.podeLigar).toBe(false);
    expect(ROTINAS_DO_CARTEIRO.fecho_48h.podeLigar).toBe(false);
    const rota = ler("../app/api/admin/carteiro/route.ts");
    expect(rota).toMatch(/!ROTINAS_DO_CARTEIRO\[corpo\.rotina\]\.podeLigar/);
    expect(rota).toMatch(/!ensaioLimpo\(contas\)/);
  });

  it("na base, a avaliação vai sempre ao carteiro em ensaio, e o ensaio conta a «uma por dia»", () => {
    const base = ler("./avaliacao-pelo-carteiro-na-base.ts");
    expect(base).toMatch(/porNoCarteiro\([\s\S]*"ensaio",\s*\)/);
    expect(base).not.toMatch(/"ligado"/);
    const carteiro = ler("./carteiro-do-cliente-na-base.ts");
    expect(carteiro).toMatch(/modo === "ensaio" && quemConta != null && \(await oEnsaioJaTeriaEnviadoHoje/);
    expect(ler("../app/api/cron/ensaios-do-carteiro/route.ts")).toMatch(/ensaioDaAvaliacao\(/);
  });
});
