import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  correrOSemDia,
  lembreteDoDia,
  mensagemAoParceiroDoSemDia,
  MENSAGENS_POR_PASSAGEM,
  pedidosDoAvisoSemDia,
  type DependenciasDoSemDia,
  type EtapaDoSemDia,
  type EtapasDoSemDia,
  type TrabalhoParaOSemDia,
} from "./trabalho-sem-dia";
import { diaEmLisboa } from "./hora-de-lisboa";

/*
 * d212 — O LEMBRETE DE CADA DIA (CEO e dono, 04-12-2026): «sempre que passar
 * de um dia» sem data e hora, o parceiro é lembrado. O aviso logo a seguir à
 * contratação; depois UM lembrete por dia enquanto faltar o dia ou a hora; ao
 * 4.º dia a equipa e o vermelho, e os lembretes continuam. Janela 9h–20h, sem
 * domingo, uma mensagem por parceiro por dia. Base fingida, dados inventados.
 */

const lisboa = (iso: string) => new Date(`${iso}Z`); // Dezembro: Lisboa = UTC
/** Terça-feira, 1 de dezembro de 2026, 10h. */
const CONTRATO = "2026-12-01T10:00:00";

function trabalho(x: Partial<TrabalhoParaOSemDia> = {}): TrabalhoParaOSemDia {
  return {
    negociacaoId: 21,
    pedidoId: 801,
    providerId: 9,
    parceiro: "Parceiro Exemplo",
    telefoneParceiro: "912345678",
    emailParceiro: "parceiro@exemplo.pt",
    querWhatsApp: true,
    telefoneCliente: "910000009",
    dataCombinada: null,
    contratadaEm: lisboa(CONTRATO),
    ...x,
  };
}

function mundo(lista: TrabalhoParaOSemDia[]) {
  const etapas = new Map<string, EtapasDoSemDia & Record<string, unknown>>();
  const aoParceiro: Array<{ dia: string; texto: string; pedidos: number[]; providerId: number }> = [];
  const equipa: string[] = [];
  const col: Record<EtapaDoSemDia, keyof EtapasDoSemDia> = { aviso: "avisoEm", lembrete: "lembreteEm", equipa: "equipaEm", cliente: "clientePerguntadoEm" };
  const deps = (agora: Date): DependenciasDoSemDia => ({
    agora,
    // Só existe depois de contratado.
    trabalhos: async () => lista.filter((t) => !t.contratadaEm || new Date(t.contratadaEm as Date).getTime() <= agora.getTime()),
    etapas: async (chaves) => new Map(chaves.filter((c) => etapas.has(c)).map((c) => [c, { ...etapas.get(c)! }])),
    reservar: async (t, falta, etapa) => {
      const k = `${t.negociacaoId}:${falta}`;
      const e = etapas.get(k) ?? {};
      const ja = e[col[etapa]] as Date | undefined;
      if (ja && (etapa !== "lembrete" || diaEmLisboa(ja) === diaEmLisboa(agora))) return false;
      etapas.set(k, { ...e, [col[etapa]]: agora });
      return true;
    },
    enviarAoParceiro: async (t, texto, _titulo, pedidos) => {
      aoParceiro.push({ dia: diaEmLisboa(agora), texto, pedidos, providerId: t.providerId });
      return ["whatsapp"];
    },
    passarAEquipa: async (_t, motivo) => {
      equipa.push(motivo);
    },
    naoContactar: async () => false,
    enviarAoCliente: async () => true,
    historico: async () => {},
  });
  /** As passagens de 10 em 10 min de um dia inteiro (das 7h às 22h). */
  const umDia = async (dia: string) => {
    for (let h = 7; h <= 22; h++) for (const m of ["00", "10", "30", "50"]) await correrOSemDia(deps(lisboa(`${dia}T${String(h).padStart(2, "0")}:${m}:00`)));
  };
  return { deps, etapas, aoParceiro, equipa, umDia };
}

describe("d212 — um lembrete por dia enquanto faltar o dia", () => {
  it("três dias seguidos sem dia: o aviso no dia, e um lembrete na quarta, na quinta e na sexta — um só por dia", async () => {
    const m = mundo([trabalho()]);
    await m.umDia("2026-12-01");
    await m.umDia("2026-12-02");
    await m.umDia("2026-12-03");
    await m.umDia("2026-12-04");
    expect(m.aoParceiro.map((x) => x.dia)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(m.aoParceiro[0].texto).toBe("CLYON · Combine o dia e a hora com o cliente e marque-os no pedido #801 (app ou painel).");
    for (const x of m.aoParceiro.slice(1)) {
      expect(x.texto).toBe("CLYON · O trabalho #801 ainda não tem dia marcado. Marque-o hoje na app ou no painel.");
    }
    // Ao 3.º dia ainda não é da equipa.
    expect(m.equipa).toEqual([]);
  });

  it("ao 4.º dia a equipa (uma vez) e os lembretes continuam; ao domingo nada, na segunda volta", async () => {
    const m = mundo([trabalho()]);
    for (const d of ["01", "02", "03", "04", "05", "06", "07"]) await m.umDia(`2026-12-${d}`);
    // 05 é sábado, 06 domingo, 07 segunda.
    expect(m.aoParceiro.map((x) => x.dia)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-07"]);
    expect(m.equipa).toEqual(["Sem data há 4 dias — combine já — trabalho #801 com Parceiro Exemplo"]);
  });

  it("contratado depois das 20h: o aviso às 9h do dia seguinte, e o lembrete só no outro", async () => {
    const m = mundo([trabalho({ contratadaEm: lisboa("2026-12-01T21:07:00") })]);
    await m.umDia("2026-12-01");
    await m.umDia("2026-12-02");
    await m.umDia("2026-12-03");
    expect(m.aoParceiro.map((x) => x.dia)).toEqual(["2026-12-02", "2026-12-03"]);
    expect(m.aoParceiro[0].texto).toMatch(/^CLYON · Combine o dia/);
    expect(m.aoParceiro[1].texto).toMatch(/^CLYON · O trabalho #801 ainda não tem dia/);
  });

  it("marcado o dia, os lembretes param; marcado o dia sem hora, passa a lembrar a hora", async () => {
    const t = trabalho();
    const m = mundo([t]);
    await m.umDia("2026-12-01");
    await m.umDia("2026-12-02");
    t.dataCombinada = "2026-12-10T00:00:00.000Z";
    await m.umDia("2026-12-03");
    t.dataCombinada = "2026-12-10T10:00:00.000Z";
    await m.umDia("2026-12-04");
    await m.umDia("2026-12-05");
    expect(m.aoParceiro.map((x) => x.dia)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    // No dia em que passou a faltar só a hora, sai o aviso da hora (é outra etapa).
    expect(m.aoParceiro[2].texto).toContain("falta a hora");
  });
});

describe("d212 — uma mensagem por parceiro por dia, com os pedidos dele todos", () => {
  it("dois trabalhos do mesmo parceiro, um sem dia e outro sem hora: um só lembrete por dia, com os dois", async () => {
    const m = mundo([
      trabalho(),
      trabalho({ negociacaoId: 22, pedidoId: 802, dataCombinada: "2026-12-12T00:00:00.000Z" }),
    ]);
    await m.umDia("2026-12-01");
    await m.umDia("2026-12-02");
    const deQuarta = m.aoParceiro.filter((x) => x.dia === "2026-12-02");
    expect(deQuarta).toHaveLength(1);
    expect(deQuarta[0].texto).toBe("CLYON · Ainda falta marcar o dia no trabalho #801 e a hora no #802. Marque-os hoje na app ou no painel.");
    expect(deQuarta[0].pedidos).toEqual([801, 802]);
    // E no dia do contrato, um só aviso com os dois.
    expect(m.aoParceiro.filter((x) => x.dia === "2026-12-01")).toHaveLength(1);
  });

  it("um contratado de ontem (lembrete) e um de hoje (aviso) saem na mesma mensagem", async () => {
    const m = mundo([trabalho(), trabalho({ negociacaoId: 23, pedidoId: 803, contratadaEm: lisboa("2026-12-02T08:00:00") })]);
    await m.umDia("2026-12-01");
    await m.umDia("2026-12-02");
    const deQuarta = m.aoParceiro.filter((x) => x.dia === "2026-12-02");
    expect(deQuarta).toHaveLength(1);
    expect(deQuarta[0].texto).toBe(
      "CLYON · Combine o dia e a hora com o cliente e marque-os no pedido #803 (app ou painel).\nO trabalho #801 ainda não tem dia marcado. Marque-o hoje na app ou no painel.",
    );
    expect(pedidosDoAvisoSemDia(deQuarta[0].texto)).toEqual([803, 801]);
  });

  it("o trabalho que fica sem dia depois do lembrete de hoje espera pelo de amanhã (um só por dia ao parceiro)", async () => {
    const m = mundo([trabalho()]);
    await m.umDia("2026-12-01");
    await m.umDia("2026-12-02");
    const outro = trabalho({ negociacaoId: 24, pedidoId: 804, contratadaEm: lisboa("2026-11-30T10:00:00") });
    // Entra agora (a meio do dia), já com o aviso de antes.
    m.etapas.set("24:dia", { avisoEm: lisboa("2026-11-30T10:00:00") });
    const m2 = { ...m };
    const lista = [trabalho(), outro];
    await correrOSemDia({ ...m2.deps(lisboa("2026-12-02T15:00:00")), trabalhos: async () => lista });
    expect(m.aoParceiro.filter((x) => x.dia === "2026-12-02")).toHaveLength(1);
  });

  it("o tecto por passagem continua: o que sobra sai na passagem seguinte", async () => {
    const muitos = Array.from({ length: MENSAGENS_POR_PASSAGEM + 2 }, (_, i) => trabalho({ negociacaoId: 100 + i, pedidoId: 900 + i, providerId: 50 + i }));
    const m = mundo(muitos);
    await correrOSemDia(m.deps(lisboa("2026-12-01T10:00:00")));
    expect(m.aoParceiro).toHaveLength(MENSAGENS_POR_PASSAGEM);
    await correrOSemDia(m.deps(lisboa("2026-12-01T10:10:00")));
    expect(m.aoParceiro).toHaveLength(MENSAGENS_POR_PASSAGEM + 2);
  });

  it("os textos: curtos, com o número e onde marcar", () => {
    expect(lembreteDoDia([801, 805], [])).toBe("CLYON · Os trabalhos #801 e #805 ainda não têm dia marcado. Marque-os hoje na app ou no painel.");
    expect(lembreteDoDia([], [802])).toBe("CLYON · O trabalho #802 ainda não tem hora marcada. Marque-a hoje na app ou no painel.");
    expect(mensagemAoParceiroDoSemDia([{ tipo: "lembrete", falta: "dia", pedidoId: 801 }])).toBe(lembreteDoDia([801], []));
  });

  it("na base, o lembrete reserva-se uma vez por dia de Lisboa", () => {
    const naBase = readFileSync(new URL("./trabalho-sem-dia-na-base.ts", import.meta.url), "utf8");
    expect(naBase).toContain("AND (${col} IS NULL OR ${col} < ?)");
    expect(naBase).toContain('const deHoje = etapa === "lembrete" ? inicioDoDiaEmLisboa(diaEmLisboa(agora)) : null;');
  });
});
