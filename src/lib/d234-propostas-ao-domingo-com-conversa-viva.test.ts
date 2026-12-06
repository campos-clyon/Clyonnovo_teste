import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  estadoDoEnvio,
  linhaDoEnvioNaMesa,
  ultimaMensagemDoClienteNoFio,
  type PedidoParaOEnvio,
} from "./envio-das-propostas-ao-cliente";
import {
  momentoDeSaida,
  momentoDeSaidaDasPropostas,
  naJanelaDasMensagensAutomaticas,
  naJanelaDasPropostas,
  podeSairAoDomingoPorConversaViva,
} from "./janela-das-mensagens-automaticas";
import { comORelogioEm } from "./relogio-dos-testes";

/*
 * d234 (06-12-2026, CEO e dono): quem nos escreveu nas últimas 24 h tem a
 * conversa viva — as PROPOSTAS saem-lhe também ao domingo, das 9h às 20h. O
 * resto das mensagens automáticas continua sem domingo (d186).
 * Em Dezembro, Lisboa = UTC. 06-12-2026 é um domingo.
 */
const DOMINGO_13H = new Date("2026-12-06T13:00:00Z");
comORelogioEm(DOMINGO_13H);

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const h = (iso: string) => new Date(iso);

function pedido(extra: Partial<PedidoParaOEnvio> = {}): PedidoParaOEnvio {
  return {
    pedidoId: 1,
    parceiros: 2,
    primeiraEm: h("2026-12-06T10:00:00Z"),
    segundaEm: h("2026-12-06T10:30:00Z"),
    ultimaMudancaEm: h("2026-12-06T10:30:00Z"),
    jaEnviado: false,
    ultimoEnvioEm: null,
    enviosHoje: 0,
    melhorComIva: 200,
    temTelemovel: true,
    ...extra,
  };
}

describe("a conversa viva (24 h)", () => {
  it("o cliente escreveu há 2 h: viva; há 30 h: não; sem mensagem: não", () => {
    expect(podeSairAoDomingoPorConversaViva(h("2026-12-06T11:00:00Z"), DOMINGO_13H)).toBe(true);
    expect(podeSairAoDomingoPorConversaViva(h("2026-12-05T07:00:00Z"), DOMINGO_13H)).toBe(false);
    expect(podeSairAoDomingoPorConversaViva(null, DOMINGO_13H)).toBe(false);
    expect(podeSairAoDomingoPorConversaViva(undefined, DOMINGO_13H)).toBe(false);
  });

  it("só conta a mensagem DELE (in); as nossas (out) não", () => {
    const agora = DOMINGO_13H.getTime();
    expect(ultimaMensagemDoClienteNoFio([{ direccao: "out", haSegundos: 60 }], agora)).toBeNull();
    expect(ultimaMensagemDoClienteNoFio(null, agora)).toBeNull();
    const d = ultimaMensagemDoClienteNoFio(
      [
        { direccao: "in", haSegundos: 7200 },
        { direccao: "out", haSegundos: 60 },
        { direccao: "in", haSegundos: 3600 },
      ],
      agora,
    );
    expect(d?.toISOString()).toBe("2026-12-06T12:00:00.000Z");
  });
});

describe("as propostas ao domingo", () => {
  it("domingo, o cliente escreveu há 2 h: saem já", () => {
    const e = estadoDoEnvio(pedido({ ultimaMensagemDoClienteEm: h("2026-12-06T11:00:00Z") }), DOMINGO_13H);
    expect(e.tipo).toBe("sai");
    if (e.tipo !== "sai") return;
    expect(e.agora).toBe(true);
    expect(e.domingoComConversaViva).toBe(true);
    const linha = linhaDoEnvioNaMesa(e, true)!;
    expect(linha).toContain("já");
    expect(linha).toContain("o cliente escreveu nas últimas 24 h");
  });

  it("domingo, o cliente escreveu há 30 h: na segunda às 9h, e a Mesa diz porquê", () => {
    const e = estadoDoEnvio(pedido({ ultimaMensagemDoClienteEm: h("2026-12-05T07:00:00Z") }), DOMINGO_13H);
    expect(e.tipo).toBe("sai");
    if (e.tipo !== "sai") return;
    expect(e.agora).toBe(false);
    expect(e.quando.toISOString()).toBe("2026-12-07T09:00:00.000Z");
    expect(e.porqueEspera).toBe("domingo");
    expect(linhaDoEnvioNaMesa(e, true)).toBe(
      "a Vitória envia ao cliente na segunda às 9h (domingo; o cliente não escreveu nas últimas 24 h)",
    );
  });

  it("domingo, só mensagens nossas: na segunda às 9h", () => {
    const ultima = ultimaMensagemDoClienteNoFio([{ direccao: "out", haSegundos: 600 }], DOMINGO_13H.getTime());
    const e = estadoDoEnvio(pedido({ ultimaMensagemDoClienteEm: ultima }), DOMINGO_13H);
    expect(e.tipo === "sai" && e.quando.toISOString()).toBe("2026-12-07T09:00:00.000Z");
  });

  it("domingo às 21h (fora da janela), conversa viva: o próximo momento permitido — segunda às 9h, pela janela", () => {
    const agora = h("2026-12-06T21:00:00Z");
    const e = estadoDoEnvio(pedido({ ultimaMensagemDoClienteEm: h("2026-12-06T20:30:00Z") }), agora);
    expect(e.tipo === "sai" && e.quando.toISOString()).toBe("2026-12-07T09:00:00.000Z");
    expect(e.tipo === "sai" && e.porqueEspera).toBe("janela");
  });

  it("domingo às 8h, conversa viva: hoje às 9h", () => {
    const agora = h("2026-12-06T08:00:00Z");
    const e = estadoDoEnvio(
      pedido({
        primeiraEm: h("2026-12-06T06:00:00Z"),
        segundaEm: h("2026-12-06T06:30:00Z"),
        ultimaMudancaEm: h("2026-12-06T06:30:00Z"),
        ultimaMensagemDoClienteEm: h("2026-12-06T07:30:00Z"),
      }),
      agora,
    );
    expect(e.tipo === "sai" && e.quando.toISOString()).toBe("2026-12-06T09:00:00.000Z");
    expect(linhaDoEnvioNaMesa(e, true)).toContain("hoje às 9h");
  });

  it("a conversa que deixa de estar viva antes da hora de sair: segunda às 9h", () => {
    // Escreveu sábado às 10h; viva até domingo às 10h. As propostas só podem sair domingo às 11h.
    const agora = h("2026-12-06T09:30:00Z");
    const e = estadoDoEnvio(
      pedido({
        primeiraEm: h("2026-12-06T10:00:00Z"),
        segundaEm: null,
        parceiros: 1,
        ultimaMudancaEm: h("2026-12-06T10:00:00Z"),
        ultimaMensagemDoClienteEm: h("2026-12-05T10:00:00Z"),
      }),
      agora,
    );
    expect(e.tipo === "sai" && e.quando.toISOString()).toBe("2026-12-07T09:00:00.000Z");
  });

  it("a uma por dia (d240; eram 3) fica: sábado com uma já saída, amanhã (domingo) às 11h só com a conversa viva", () => {
    const sabado = h("2026-12-05T15:00:00Z");
    const base = {
      primeiraEm: h("2026-12-05T10:00:00Z"),
      segundaEm: h("2026-12-05T10:30:00Z"),
      ultimaMudancaEm: h("2026-12-05T13:00:00Z"),
      ultimoEnvioEm: h("2026-12-05T12:00:00Z"),
      enviosHoje: 1,
    };
    const viva = estadoDoEnvio(pedido({ ...base, ultimaMensagemDoClienteEm: h("2026-12-05T14:00:00Z") }), sabado);
    expect(viva.tipo === "sai" && viva.quando.toISOString()).toBe("2026-12-06T11:00:00.000Z");
    expect(viva.tipo === "sai" && viva.porqueEspera).toBe("uma_por_dia");
    const semConversa = estadoDoEnvio(pedido(base), sabado);
    expect(semConversa.tipo === "sai" && semConversa.quando.toISOString()).toBe("2026-12-07T11:00:00.000Z");
  });

  it("os 10 min depois de mudar e as 2 h ficam iguais ao domingo", () => {
    const mudou = estadoDoEnvio(
      pedido({ ultimaMudancaEm: h("2026-12-06T12:55:00Z"), ultimaMensagemDoClienteEm: h("2026-12-06T12:00:00Z") }),
      DOMINGO_13H,
    );
    expect(mudou.tipo === "sai" && mudou.porqueEspera).toBe("mudou");
    expect(mudou.tipo === "sai" && mudou.quando.toISOString()).toBe("2026-12-06T13:05:00.000Z");
    const intervalo = estadoDoEnvio(
      pedido({ ultimoEnvioEm: h("2026-12-06T12:00:00Z"), ultimaMensagemDoClienteEm: h("2026-12-06T12:30:00Z") }),
      DOMINGO_13H,
    );
    expect(intervalo.tipo === "sai" && intervalo.quando.toISOString()).toBe("2026-12-06T14:00:00.000Z");
  });

  it("os casos que ficam com uma pessoa continuam a ficar", () => {
    const e = estadoDoEnvio(pedido({ melhorComIva: 900, ultimaMensagemDoClienteEm: h("2026-12-06T12:00:00Z") }), DOMINGO_13H);
    expect(e).toEqual({ tipo: "fica", motivo: "acima_de_500" });
  });

  it("pelo email (sem telemóvel), sem conversa no WhatsApp: a regra do domingo", () => {
    const e = estadoDoEnvio(pedido({ temTelemovel: false, temEmail: true, ultimaMensagemDoClienteEm: null }), DOMINGO_13H);
    expect(e.tipo === "sai" && e.quando.toISOString()).toBe("2026-12-07T09:00:00.000Z");
  });
});

describe("as outras mensagens automáticas continuam sem domingo (d186)", () => {
  it("momentoDeSaida e a janela das automáticas não mudam", () => {
    expect(momentoDeSaida(DOMINGO_13H, DOMINGO_13H).toISOString()).toBe("2026-12-07T09:00:00.000Z");
    expect(naJanelaDasMensagensAutomaticas(DOMINGO_13H)).toBe(false);
    expect(naJanelaDasPropostas(DOMINGO_13H)).toBe(true);
    expect(naJanelaDasPropostas(h("2026-12-06T21:00:00Z"))).toBe(false);
    // Sem conversa viva, as propostas também seguem a d186.
    expect(momentoDeSaidaDasPropostas(DOMINGO_13H, DOMINGO_13H, null).quando.toISOString()).toBe("2026-12-07T09:00:00.000Z");
  });

  it("só o envio das propostas usa a janela de todos os dias", () => {
    const usam = readdirSync(join(process.cwd(), "src/lib"))
      .filter((n) => n.endsWith(".ts") && !n.endsWith(".test.ts"))
      .filter((n) => /naJanelaDasPropostas|momentoDeSaidaDasPropostas/.test(ler(`src/lib/${n}`)))
      .sort();
    expect(usam).toEqual([
      "envio-das-propostas-ao-cliente-na-base.ts",
      "envio-das-propostas-ao-cliente.ts",
      "janela-das-mensagens-automaticas.ts",
    ]);
    const base = ler("src/lib/envio-das-propostas-ao-cliente-na-base.ts");
    expect(base).not.toContain("naJanelaDasMensagensAutomaticas(");
    expect(base).toContain("ultimaMensagemDoClienteEm: cliente.ultimaMensagemDoClienteEm");
  });

  it("a rotina das propostas corre todos os dias (o cron não tem dia da semana)", () => {
    const vercel = JSON.parse(ler("vercel.json")) as { crons?: Array<{ path: string; schedule: string }> };
    const c = vercel.crons?.find((x) => x.path === "/api/cron/propostas-ao-cliente");
    expect(c?.schedule.trim().split(/\s+/)[4]).toBe("*");
  });
});
