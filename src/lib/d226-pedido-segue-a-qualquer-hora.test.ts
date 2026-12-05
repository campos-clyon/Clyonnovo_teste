import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  comHaQuantoTempo,
  historicoDoEnvioDeNoite,
  horaDeSaida,
  proximaPassagem,
} from "./envio-automatico-aos-parceiros";
import { PRAZO_DO_POR_DECIDIR_S, avisosDoPorDecidir } from "./avisos-a-equipa";

/**
 * d226 (CEO e dono, 05-12-2026: «Sim, acelera») — o pedido completo segue
 * para os parceiros a qualquer hora (painel e app); o WhatsApp ao parceiro e o
 * aviso ao cliente continuam nas janelas deles (d7, d186). O que fica retido
 * diz porquê e há quanto tempo, e avisa a equipa aos 30 minutos.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semNotas = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

describe("a próxima passagem da rotina, a qualquer hora", () => {
  it("às 22h31 de Lisboa é às 22h45 — já não às 9h00 do dia seguinte", () => {
    const t = new Date("2026-11-23T22:31:00Z");
    expect(proximaPassagem(t).toISOString()).toBe("2026-11-23T22:45:00.000Z");
    // O WhatsApp aos parceiros continua a sair só às 9h00 (d7).
    expect(horaDeSaida(t).toISOString()).toBe("2026-11-24T09:00:00.000Z");
  });
  it("num quarto certo, é esse", () => {
    const t = new Date("2026-11-23T03:15:00Z");
    expect(proximaPassagem(t).toISOString()).toBe(t.toISOString());
  });
  it("o histórico da noite diz por onde chegou e quando sai o WhatsApp", () => {
    expect(historicoDoEnvioDeNoite()).toBe(
      "Seguiu fora das 9h–20h: os parceiros já o têm no painel e na app (notificação); o aviso pelo WhatsApp sai às 9h00.",
    );
  });
});

describe("há quanto tempo está retido (Mesa)", () => {
  const criado = new Date("2026-12-05T10:00:00Z");
  it("só nas linhas «Não seguiu…»", () => {
    const agora = new Date("2026-12-05T10:45:00Z");
    expect(comHaQuantoTempo("Não seguiu para os parceiros: falta o número da porta.", criado, agora)).toBe(
      "Não seguiu para os parceiros: falta o número da porta. Retido há 45 min.",
    );
    expect(comHaQuantoTempo("Segue sozinho às 10:15, para 3 parceiros.", criado, agora)).toBe("Segue sozinho às 10:15, para 3 parceiros.");
    expect(comHaQuantoTempo(null, criado, agora)).toBeNull();
  });
  it("em horas e em dias", () => {
    expect(comHaQuantoTempo("Não seguiu sozinho para os parceiros: sem parceiros na zona.", criado, new Date("2026-12-05T13:10:00Z"))).toContain("Retido há 3 h.");
    expect(comHaQuantoTempo("Não seguiu sozinho para os parceiros: sem parceiros na zona.", criado, new Date("2026-12-06T11:00:00Z"))).toContain("Retido há 1 dia.");
    expect(comHaQuantoTempo("Não seguiu sozinho para os parceiros: sem parceiros na zona.", criado, new Date("2026-12-08T11:00:00Z"))).toContain("Retido há 3 dias.");
  });
  it("sem data, a linha fica como está", () => {
    expect(comHaQuantoTempo("Não seguiu x.", null, new Date())).toBe("Não seguiu x.");
  });
});

describe("o aviso à equipa: 30 minutos e o porquê", () => {
  it("o prazo é de 30 minutos", () => {
    expect(PRAZO_DO_POR_DECIDIR_S).toBe(30 * 60);
  });
  it("com o porquê, diz-o; sem ele, o texto de sempre", () => {
    const agora = new Date("2026-12-05T11:00:00Z");
    const criadoEm = new Date("2026-12-05T10:20:00Z");
    const [com] = avisosDoPorDecidir([{ id: 9, criadoEm, porque: "Não seguiu sozinho para os parceiros: fora da zona — confirmar a morada com o cliente." }], agora);
    expect(com.corpo).toBe("Pedido #9: ainda não foi a ninguém. Não seguiu sozinho para os parceiros: fora da zona — confirmar a morada com o cliente.");
    const [sem] = avisosDoPorDecidir([{ id: 9, criadoEm }], agora);
    expect(sem.corpo).toContain("decida se é valor fixo ou negociação");
  });
});

describe("o código: a noite já não segura o envio", () => {
  const BASE = semNotas(ler("src/lib/envio-automatico-aos-parceiros-na-base.ts"));
  it("sem a fila das 9h00 no envio, e com o aviso ao cliente na janela dele", () => {
    expect(BASE).not.toContain("historicoDaFila(");
    expect(BASE).not.toContain("async function porNaFila(");
    expect(BASE).toContain("if (!naJanelaDoClienteAutomatica(agora))");
    expect(BASE).toContain("historicoDoEnvioDeNoite()");
  });
  it("o WhatsApp aos parceiros continua a sair só na janela de contacto (horaDeFalar)", () => {
    const ASSISTENTE = ler("src/lib/assistente-automatico.ts");
    expect(ASSISTENTE).toContain('if (podeFazer("avisar_profissional") && horaDeFalar(agora))');
  });
  it("a Mesa e o aviso à equipa dizem porque ficou", () => {
    expect(semNotas(ler("src/app/api/admin/negociacoes/promover/route.ts"))).toContain("comHaQuantoTempo(");
    expect(semNotas(ler("src/lib/avisos-a-equipa-na-base.ts"))).toContain("porque: porque.get(Number(p.id)) ?? null");
  });
});
