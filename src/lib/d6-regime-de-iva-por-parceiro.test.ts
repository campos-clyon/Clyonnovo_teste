// relógio: datas explícitas em todas as chamadas — nada aqui lê o dia de hoje.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AVISO_DO_REGIME_DE_IVA_ENVIADO_EM,
  DIAS_DE_AVISO_DO_REGIME_DE_IVA,
  FATURA_UNICA_DESDE,
  NOVO_MODELO_DESDE,
  REGIME_DE_IVA_OBRIGATORIO_DESDE,
  VERSAO_DOS_TERMOS,
  VERSAO_DOS_TERMOS_ATUAL,
  regimeDeIvaImpedeDesde,
} from "./novo-modelo";
import { dadosImpedemAceitar, estadoDosDadosParaReceber } from "./dados-para-receber";

/**
 * D6 (CEO e dono, 23-11-2026) — o prazo do regime de IVA; unificado na d40
 * (02-12-2026): vale para TODOS os parceiros no mesmo instante da fatura única
 * (00:00 de 16-12-2026 em Lisboa), tenham ou não aceitado os Termos. O aviso real
 * saiu a 30-11 e os 15 dias do P2B contam por inteiro a 16-12.
 */
const comMeio = { iban: "PT50000000000000000000000", ibanTitular: "Parceiro de teste", mbway: "", estado: "aprovado", aprovadoEm: "2026-10-01" };
const semRegime = { ...comMeio, regimeIva: "", regimeIvaConfirmadoEm: null };
const DIA_2_12 = new Date("2026-12-02T12:00:00Z");
const DIA_15_12_FIM = new Date("2026-12-15T23:59:30Z");
const DIA_16_12 = new Date("2026-12-16T00:00:01Z");

describe("d6 / d40 — o prazo do regime de IVA é o mesmo para todos", () => {
  it("a versão dos Termos tem constante própria, separada de NOVO_MODELO_DESDE", () => {
    // d163 (30-11-2026): a versão da fatura única; o prazo do regime conta a de 15-11 ou posterior.
    expect(VERSAO_DOS_TERMOS_ATUAL).toBe("2026-11-30");
    expect(VERSAO_DOS_TERMOS).toBe(VERSAO_DOS_TERMOS_ATUAL);
    const fonte = readFileSync(join(process.cwd(), "src/lib/novo-modelo.ts"), "utf8");
    expect(fonte).toMatch(/export const VERSAO_DOS_TERMOS_ATUAL = "\d{4}-\d{2}-\d{2}";/);
    expect(fonte).not.toMatch(/VERSAO_DOS_TERMOS_ATUAL\s*=\s*NOVO_MODELO_DESDE/);
    expect(NOVO_MODELO_DESDE.toISOString().slice(0, 10)).toBe("2026-11-15");
  });

  it("o bloqueio vale desde o instante da fatura única, para quem aceitou os Termos e para quem não", () => {
    expect(REGIME_DE_IVA_OBRIGATORIO_DESDE.getTime()).toBe(FATURA_UNICA_DESDE.getTime());
    expect(regimeDeIvaImpedeDesde().getTime()).toBe(FATURA_UNICA_DESDE.getTime());
    for (const aceitou of [true, false, undefined]) {
      const p = { ...semRegime, aceitouOsTermosAtuais: aceitou };
      expect(estadoDosDadosParaReceber(p, DIA_2_12).estado).toBe("aviso");
      expect(dadosImpedemAceitar(p, DIA_2_12)).toBe(false);
      expect(dadosImpedemAceitar(p, DIA_15_12_FIM)).toBe(false);
      expect(dadosImpedemAceitar(p, DIA_16_12)).toBe(true);
    }
  });

  it("o aviso tem a data real (30-11) e a faixa mostra o dia a todos", () => {
    expect(AVISO_DO_REGIME_DE_IVA_ENVIADO_EM.toISOString().slice(0, 10)).toBe("2026-11-30");
    for (const aceitou of [true, false]) {
      const e = estadoDosDadosParaReceber({ ...semRegime, aceitouOsTermosAtuais: aceitou }, DIA_2_12);
      expect(e.estado).toBe("aviso");
      if (e.estado === "aviso") {
        expect(e.ate).toBe("15 de dezembro de 2026");
        expect(e.frase).toContain("15 de dezembro de 2026");
        expect(e.frase).not.toMatch(/Avisamo-lo/);
      }
    }
  });

  it("nunca antes de aviso + 15 dias: o aviso de 30-11 + 15 dias cabe antes de 16-12", () => {
    const fim = AVISO_DO_REGIME_DE_IVA_ENVIADO_EM.getTime() + DIAS_DE_AVISO_DO_REGIME_DE_IVA * 24 * 3600 * 1000;
    expect(fim).toBeLessThanOrEqual(FATURA_UNICA_DESDE.getTime());
    // Um aviso mais tardio empurra o bloqueio (nunca bloqueia antes dos 15 dias).
    expect(regimeDeIvaImpedeDesde(new Date("2026-12-10T10:00:00Z")).getTime()).toBe(new Date("2026-12-25T10:00:00Z").getTime());
  });

  it("o aprovado depois de 01-12 entra já com a regra; o aprovado antes tem o aviso", () => {
    const novo = { ...semRegime, aprovadoEm: "2026-12-02T09:00:00Z", aceitouOsTermosAtuais: false };
    expect(dadosImpedemAceitar(novo, new Date("2026-12-02T10:00:00Z"))).toBe(true);
    const e = estadoDosDadosParaReceber(novo, new Date("2026-12-02T10:00:00Z"));
    expect(e.estado === "impede" && e.falta).toEqual(["regime"]);
    // Já com o regime confirmado, nada o impede.
    expect(dadosImpedemAceitar({ ...novo, regimeIva: "normal", regimeIvaConfirmadoEm: "2026-12-02T09:30:00Z" }, new Date("2026-12-02T10:00:00Z"))).toBe(false);
    // O de antes de 01-12 continua só com o aviso até 15-12.
    expect(dadosImpedemAceitar({ ...semRegime, aprovadoEm: "2026-11-20T09:00:00Z" }, new Date("2026-12-02T10:00:00Z"))).toBe(false);
  });

  it("o impedimento do servidor já não depende de ter aceitado os Termos", () => {
    const f = readFileSync(join(process.cwd(), "src/lib/novo-modelo-no-servidor.ts"), "utf8");
    expect(f).toContain("estadoDosDadosParaReceber(perfil, agora)");
    expect(f).not.toContain("aceitouOsTermosAtuais: await aceitouOsTermosAtuais(providerId)");
  });
});
