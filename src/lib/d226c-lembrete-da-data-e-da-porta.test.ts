import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { comORelogioEm } from "./relogio-dos-testes";
import {
  devidoDoLembreteDaData,
  historicoDoLembreteDaData,
  lembretesDaDataEnviados,
  linhaDoLembreteDaDataNaMesa,
  LEMBRETES_DA_DATA_NO_MAXIMO,
  oQueFaltaPorExtenso,
  oQueSePede,
  paraEmailDoLembreteDaData,
  porqueNaoComeca,
  porqueParaOCicloDaData,
  primeiroPeloQueFalta,
  proximoLembreteDaData,
  textoDoLembreteDaData,
  type CicloDaDataEDaPorta,
  type PedidoDaDataEDaPorta,
} from "./lembrete-da-data-e-da-porta";
import { pedidoDoEnvioDeModelo } from "./envio-de-modelo";
import { linhaDoIncompletoNaMesa } from "./envio-automatico-aos-parceiros";
import { COM_ISSO_SEGUE, SE_JA_NAO_PRECISAR } from "./lembrete-do-que-falta";
import { FONTES_DAS_MENSAGENS_AUTOMATICAS } from "./uma-mensagem-automatica-por-dia";

/**
 * d226c (CEO e dono, 05-12-2026) — o lembrete da data e do número da porta,
 * depois de o pedido seguir para os parceiros (a d226b deixou-os de travar o
 * envio, e o ciclo do «Pedir o que falta» pára quando o pedido segue).
 *
 * Datas de Dezembro: Lisboa = UTC. 07-12-2026 é segunda-feira; 06-12 é domingo.
 */

// relógio: datas explícitas
const SEG_10H = new Date("2026-12-07T10:00:00Z");
comORelogioEm(SEG_10H);

const ler = (f: string) => readFileSync(join(__dirname, f), "utf8").replace(/\r\n/g, "\n");

const base: PedidoDaDataEDaPorta = {
  id: 950,
  status: "em_negociacao",
  criadoEm: new Date("2026-12-07T09:00:00Z"),
  seguiu: true,
  trabalhoClyon: false,
  anonimizado: false,
  faltas: ["data", "numeroDaPorta"],
  contratadoComData: false,
  propostasAoCliente: false,
  contactName: "Empresa A",
  contactEmail: "geral@empresa-a.example",
  contactPhone: "912345678",
  clienteEscreveuEm: null,
  ultimoPedirOQueFaltaEm: null,
};

describe("1. quem entra", () => {
  it("só o pedido que já seguiu, a que falta a data e/ou a porta", () => {
    expect(porqueNaoComeca(base, SEG_10H)).toBeNull();
    expect(porqueNaoComeca({ ...base, faltas: ["numeroDaPorta"] }, SEG_10H)).toBeNull();
    expect(porqueNaoComeca({ ...base, seguiu: false }, SEG_10H)).toMatch(/ainda não seguiu/);
    expect(porqueNaoComeca({ ...base, faltas: [] }, SEG_10H)).toMatch(/não falta/);
    // Outra falta sozinha (a fotografia) não é deste ciclo.
    expect(porqueNaoComeca({ ...base, faltas: ["fotografias"] }, SEG_10H)).toMatch(/não falta/);
  });

  it("só pede a data e a porta, mesmo com outras faltas", () => {
    expect(oQueSePede(["fotografias", "data", "numeroDaPorta"])).toEqual(["numeroDaPorta", "data"]);
    expect(oQueFaltaPorExtenso(["data", "numeroDaPorta"])).toBe("o número da porta e a data pretendida");
    expect(oQueFaltaPorExtenso(["data"])).toBe("a data pretendida");
  });

  it("de fora: fechado, Trabalho CLYON, contratado com data, propostas já enviadas, antigo, de teste, sem contacto", () => {
    for (const status of ["cancelado", "arquivado", "concluido"]) expect(porqueNaoComeca({ ...base, status }, SEG_10H)).toBe("fechado");
    expect(porqueNaoComeca({ ...base, anonimizado: true }, SEG_10H)).toBe("fechado");
    expect(porqueNaoComeca({ ...base, trabalhoClyon: true }, SEG_10H)).toBe("Trabalho CLYON");
    expect(porqueNaoComeca({ ...base, contratadoComData: true }, SEG_10H)).toMatch(/contratado com data/);
    expect(porqueNaoComeca({ ...base, propostasAoCliente: true }, SEG_10H)).toMatch(/propostas/);
    expect(porqueNaoComeca({ ...base, criadoEm: new Date("2026-12-01T09:00:00Z") }, SEG_10H)).toBe("pedido antigo");
    expect(porqueNaoComeca({ ...base, contactName: "Teste" }, SEG_10H)).toBe("conta de teste");
    expect(porqueNaoComeca({ ...base, contactPhone: null, contactEmail: null }, SEG_10H)).toMatch(/sem telemóvel/);
  });
});

describe("2. o calendário: no máximo 2, aos 30 min e no dia seguinte", () => {
  it("o 1.º 30 min depois de o pedido entrar", () => {
    expect(devidoDoLembreteDaData({}, base)?.toISOString()).toBe("2026-12-07T09:30:00.000Z");
    expect(proximoLembreteDaData({}, base, new Date("2026-12-07T09:20:00Z"))).toBeNull();
    expect(proximoLembreteDaData({}, base, new Date("2026-12-07T09:31:00Z"))).toBe(1);
  });

  it("o 2.º no dia seguinte, à mesma hora; nunca dois no mesmo dia; e acaba aí", () => {
    const c: CicloDaDataEDaPorta = { lembrete1Em: new Date("2026-12-07T09:31:00Z") };
    expect(proximoLembreteDaData(c, base, new Date("2026-12-07T18:00:00Z"))).toBeNull();
    expect(devidoDoLembreteDaData(c, base)?.toISOString()).toBe("2026-12-08T09:31:00.000Z");
    expect(proximoLembreteDaData(c, base, new Date("2026-12-08T09:40:00Z"))).toBe(2);
    const fim = { ...c, lembrete2Em: new Date("2026-12-08T09:40:00Z") };
    expect(devidoDoLembreteDaData(fim, base)).toBeNull();
    expect(proximoLembreteDaData(fim, base, new Date("2026-12-10T10:00:00Z"))).toBeNull();
    expect(lembretesDaDataEnviados(fim)).toBe(LEMBRETES_DA_DATA_NO_MAXIMO);
  });

  it("9h–20h de Lisboa, nunca ao domingo: o que cai fora espera a janela seguinte", () => {
    const tarde = { ...base, criadoEm: new Date("2026-12-07T19:50:00Z") };
    expect(proximoLembreteDaData({}, tarde, new Date("2026-12-07T20:20:00Z"))).toBeNull();
    expect(proximoLembreteDaData({}, tarde, new Date("2026-12-08T08:30:00Z"))).toBeNull();
    expect(proximoLembreteDaData({}, tarde, new Date("2026-12-08T09:00:00Z"))).toBe(1);
    // Um pedido de sábado à noite: no domingo nada; na segunda às 9h.
    const sabado = { ...base, criadoEm: new Date("2026-12-05T19:45:00Z") };
    expect(proximoLembreteDaData({}, sabado, new Date("2026-12-06T11:00:00Z"))).toBeNull();
    expect(proximoLembreteDaData({}, sabado, new Date("2026-12-07T09:05:00Z"))).toBe(1);
  });

  it("nunca com o cliente a escrever há menos de 30 min", () => {
    expect(proximoLembreteDaData({}, { ...base, clienteEscreveuEm: new Date("2026-12-07T09:50:00Z") }, new Date("2026-12-07T10:00:00Z"))).toBeNull();
  });

  it("o «Pedir o que falta» que já saiu conta como o 1.º: a pergunta não se repete", () => {
    const pediu = { ...base, ultimoPedirOQueFaltaEm: new Date("2026-12-07T09:30:00Z") };
    expect(primeiroPeloQueFalta(pediu)?.toISOString()).toBe("2026-12-07T09:30:00.000Z");
    // De antes de o pedido entrar não conta.
    expect(primeiroPeloQueFalta({ ...base, ultimoPedirOQueFaltaEm: new Date("2026-12-06T09:30:00Z") })).toBeNull();
    const c: CicloDaDataEDaPorta = { lembrete1Em: pediu.ultimoPedirOQueFaltaEm, lembrete1PeloQueFalta: true };
    expect(proximoLembreteDaData(c, pediu, new Date("2026-12-07T15:00:00Z"))).toBeNull();
    expect(proximoLembreteDaData(c, pediu, new Date("2026-12-08T09:35:00Z"))).toBe(2);
  });

  it("um «Pedir o que falta» da equipa depois do 1.º empurra o 2.º para o dia seguinte a ele", () => {
    const c: CicloDaDataEDaPorta = { lembrete1Em: new Date("2026-12-07T09:31:00Z") };
    const p = { ...base, ultimoPedirOQueFaltaEm: new Date("2026-12-08T09:00:00Z") };
    expect(proximoLembreteDaData(c, p, new Date("2026-12-08T10:00:00Z"))).toBeNull();
    expect(proximoLembreteDaData(c, p, new Date("2026-12-09T09:05:00Z"))).toBe(2);
  });
});

describe("3. pára", () => {
  const c: CicloDaDataEDaPorta = { lembrete1Em: new Date("2026-12-07T09:31:00Z") };
  it("quando as duas chegam, o pedido fecha, há contratado com data, ou as propostas já foram", () => {
    expect(porqueParaOCicloDaData(c, base, SEG_10H)).toBeNull();
    expect(porqueParaOCicloDaData(c, { ...base, faltas: [] }, SEG_10H)).toMatch(/já chegaram/);
    expect(porqueParaOCicloDaData(c, { ...base, faltas: ["fotografias"] }, SEG_10H)).toMatch(/já chegaram/);
    for (const status of ["cancelado", "arquivado", "concluido"]) expect(porqueParaOCicloDaData(c, { ...base, status }, SEG_10H)).toMatch(/fechado/);
    expect(porqueParaOCicloDaData(c, { ...base, anonimizado: true }, SEG_10H)).toMatch(/fechado/);
    expect(porqueParaOCicloDaData(c, { ...base, contratadoComData: true }, SEG_10H)).toMatch(/contratado com data/);
    expect(porqueParaOCicloDaData(c, { ...base, propostasAoCliente: true }, SEG_10H)).toMatch(/propostas/);
  });

  it("a porta chegou e falta só a data: continua, e pede só a data", () => {
    expect(porqueParaOCicloDaData(c, { ...base, faltas: ["data"] }, SEG_10H)).toBeNull();
  });

  it("o cliente respondeu depois do 1.º; e o prazo do ciclo", () => {
    expect(porqueParaOCicloDaData(c, { ...base, clienteEscreveuEm: new Date("2026-12-07T09:45:00Z") }, SEG_10H)).toBe("o cliente respondeu");
    expect(porqueParaOCicloDaData(c, base, new Date("2026-12-15T10:00:00Z"))).toMatch(/prazo/);
  });
});

describe("4. o texto", () => {
  const pedido = { id: 950, serviceType: "recolha_moveis", city: "Almada" };
  const t1 = textoDoLembreteDaData(1, pedido, ["data", "numeroDaPorta"], SEG_10H);
  const t2 = textoDoLembreteDaData(2, pedido, ["data"], SEG_10H);

  it("diz que já está com os parceiros e pede só o que falta", () => {
    expect(t1).toContain("já está com os parceiros da sua zona");
    expect(t1).toContain("falta só o número da porta e a data pretendida");
    expect(t1).toContain("#950");
    expect(t2).toContain("ainda falta a data pretendida");
    expect(t2).not.toContain("número da porta");
  });

  it("nunca arquiva, nunca cancela, sem «com isso segue», sem o «3»", () => {
    for (const t of [t1, t2]) {
      expect(t).not.toContain(COM_ISSO_SEGUE);
      expect(t).not.toContain(SE_JA_NAO_PRECISAR);
      expect(t).not.toMatch(/arquiv|cancel|responda 3|\b3\b/i);
      expect(t).not.toMatch(/próprio dia/i);
      expect(t).not.toMatch(/profissional/i);
    }
  });

  it("a resposta lê-se como a de um «Pedir o que falta» (d86) e grava-se no pedido", () => {
    expect(pedidoDoEnvioDeModelo(t1)).toBe(950);
    expect(pedidoDoEnvioDeModelo(t2)).toBe(950);
  });

  it("sem nada a pedir, não há texto", () => {
    expect(textoDoLembreteDaData(1, pedido, ["fotografias"], SEG_10H)).toBe("");
  });

  it("por email, sem «responder a esta mensagem»", () => {
    const e = paraEmailDoLembreteDaData(t1);
    expect(e).not.toMatch(/responder a esta mensagem/);
    expect(e).toContain("falta só o número da porta e a data pretendida");
  });

  it("o histórico do pedido diz o quê, por onde e quantos", () => {
    expect(historicoDoLembreteDaData(2, "whatsapp", ["data"])).toMatch(/pelo WhatsApp a data pretendida.*\(2\/2, d226c\)/);
  });
});

describe("5. a Mesa e a uma-por-dia", () => {
  it("a linha da d226b diz quantos lembretes já saíram", () => {
    const l = linhaDoLembreteDaDataNaMesa({ lembrete1Em: new Date("2026-12-07T09:31:00Z") });
    expect(l).toBe("1/2 lembrete enviado");
    expect(linhaDoIncompletoNaMesa(["data"], null, l)).toBe("Segue para os parceiros sem data pretendida — a pedir ao cliente (1/2 lembrete enviado).");
    expect(linhaDoIncompletoNaMesa(["data"])).toBe("Segue para os parceiros sem data pretendida — a pedir ao cliente.");
    expect(linhaDoLembreteDaDataNaMesa(null)).toBeNull();
    expect(
      linhaDoLembreteDaDataNaMesa({ lembrete1Em: new Date("2026-12-07T09:31:00Z"), paradoEm: SEG_10H, paradoPorque: "o cliente respondeu" }),
    ).toBe("1/2 lembrete enviado (parado: o cliente respondeu)");
  });

  it("conta para a uma-por-dia de todas as rotinas", () => {
    const f = FONTES_DAS_MENSAGENS_AUTOMATICAS.find((x) => x.tabela === "lembretesDaDataEDaPorta");
    expect(f?.colunas).toEqual(["lembrete1Em", "lembrete2Em"]);
  });
});

describe("6. na base: nunca arquiva nem cancela, e corre com o cron do que falta", () => {
  const b = ler("lembrete-da-data-e-da-porta-na-base.ts");
  it("não mexe no estado do pedido", () => {
    expect(b).not.toMatch(/UPDATE simulatorOrders/);
    expect(b).not.toMatch(/cancelarPedido|arquivad|'arquivado'/);
    expect(b).not.toMatch(/DELETE /);
  });
  it("debaixo do interruptor «Lembretes do que falta», na janela, e pela uma-por-dia", () => {
    expect(b).toContain("interruptorDoQueFalta()");
    expect(b).toContain("naJanelaDosLembretes(agora)");
    expect(b).toContain("jaSaiuHojeUmaMensagemAutomatica(");
  });
  it("o cron chama a rotina", () => {
    const r = readFileSync(join(__dirname, "..", "app", "api", "cron", "lembretes-do-que-falta", "route.ts"), "utf8");
    expect(r).toContain("rotinaDaDataEDaPorta(");
  });
  it("a resposta ao pedido que já seguiu diz «já seguiu» (nunca «a equipa confere-o»)", () => {
    expect(ler("gravar-a-resposta-ao-que-falta.ts")).toMatch(/envio\?\.estado === "enviado" \|\| envio\?\.estado === "ja_enviado"/);
  });
});
