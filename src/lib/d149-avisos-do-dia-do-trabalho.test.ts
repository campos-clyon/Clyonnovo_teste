import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  correrOsAvisosDoDia,
  depoisDaHora,
  diaParaLembrar,
  horaDaEquipa,
  horaDoDepois,
  horaDoLembrete,
  textoDoDepois,
  textoDoLembrete,
  type DependenciasDoDiaDoTrabalho,
  type EtapasDoDepois,
  type TrabalhoDoDia,
} from "./avisos-do-dia-do-trabalho";
import { comOsSemEstaFeito, LINHA_DO_SEM_ESTA_FEITO, type LinhaDoNossoLado } from "./do-nosso-lado";

/*
 * d149 — OS AVISOS DO DIA DO TRABALHO (29-11-2026, o dono). O lembrete 2 h
 * antes (nunca antes das 7h; antes das 8h, na véspera às 20h), o «Já está
 * feito?» depois da hora, a equipa no dia seguinte às 10h. Base fingida,
 * telemóvel de exemplo.
 */

const lisboa = (iso: string) => new Date(`${iso}Z`); // Novembro e Dezembro: Lisboa = UTC
const hhmm = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");
const LIGACAO = "https://clyon.pt/profissionais/painel?ecra=trabalhos&trabalho=11";

function trabalho(x: Partial<TrabalhoDoDia> = {}): TrabalhoDoDia {
  return {
    negociacaoId: 11,
    pedidoId: 558,
    providerId: 7,
    parceiro: "Rui Exemplo",
    telefoneParceiro: "912345678",
    emailParceiro: "parceiro@exemplo.pt",
    querWhatsApp: true,
    deTeste: false,
    servico: "recolha_moveis",
    localidade: "Almada",
    dataCombinada: lisboa("2026-12-02T09:00:00"),
    diasDoTrabalhoJson: null,
    feito: false,
    ...x,
  };
}

function mundo(lista: TrabalhoDoDia[]) {
  const lembretes = new Set<string>();
  const etapas = new Map<string, EtapasDoDepois>();
  const aoParceiro: Array<{ texto: string; tipo: string }> = [];
  const historia: string[] = [];
  const deps = (agora: Date): DependenciasDoDiaDoTrabalho => ({
    agora,
    trabalhos: async () => lista,
    etapas: async (chaves) => new Map(chaves.filter((c) => etapas.has(c)).map((c) => [c, { ...etapas.get(c)! }])),
    reservarLembrete: async (t, dia) => {
      const k = `${t.negociacaoId}:${dia}`;
      if (lembretes.has(k)) return false;
      lembretes.add(k);
      return true;
    },
    reservar: async (t, dia, tipo) => {
      const k = `${t.negociacaoId}:${dia}`;
      const e = etapas.get(k) ?? {};
      const col = tipo === "depois" ? "depoisEm" : "equipaEm";
      if (e[col]) return false;
      etapas.set(k, { ...e, [col]: agora });
      return true;
    },
    ligacao: () => LIGACAO,
    enviarAoParceiro: async (_t, texto, _titulo, tipo) => {
      aoParceiro.push({ texto, tipo });
      return ["whatsapp", "app"];
    },
    historico: async (id, l) => {
      historia.push(`#${id} ${l}`);
    },
  });
  return { deps, aoParceiro, historia, etapas };
}

describe("d149 — a hora do lembrete", () => {
  it("às 9h → 7h00; às 8h → 7h00; às 6h → véspera às 20h00; às 15h → 13h00", () => {
    expect(hhmm(horaDoLembrete(lisboa("2026-12-02T09:00:00")))).toBe("2026-12-02 07:00");
    expect(hhmm(horaDoLembrete(lisboa("2026-12-02T08:00:00")))).toBe("2026-12-02 07:00");
    expect(hhmm(horaDoLembrete(lisboa("2026-12-02T06:00:00")))).toBe("2026-12-01 20:00");
    expect(hhmm(horaDoLembrete(lisboa("2026-12-02T15:00:00")))).toBe("2026-12-02 13:00");
  });

  it("às 8h30 → 7h00 (nunca antes das 7h); às 7h30 → véspera; às 10h15 → 8h15", () => {
    expect(hhmm(horaDoLembrete(lisboa("2026-12-02T08:30:00")))).toBe("2026-12-02 07:00");
    expect(hhmm(horaDoLembrete(lisboa("2026-12-02T07:30:00")))).toBe("2026-12-01 20:00");
    expect(hhmm(horaDoLembrete(lisboa("2026-12-02T10:15:00")))).toBe("2026-12-02 08:15");
  });

  it("é a hora de Lisboa também no Verão (UTC+1): às 9h de Lisboa → 7h de Lisboa", () => {
    // 2027-07-02 09:00 em Lisboa = 08:00 UTC; o lembrete às 07:00 de Lisboa = 06:00 UTC.
    expect(horaDoLembrete(new Date("2027-07-02T08:00:00Z")).toISOString()).toBe("2027-07-02T06:00:00.000Z");
    expect(horaDoLembrete(new Date("2027-07-02T05:00:00Z")).toISOString()).toBe("2027-07-01T19:00:00.000Z");
  });

  it("decide-se por passagem: antes da hora nada, depois sim, e nunca depois do início", () => {
    const t = trabalho();
    expect(diaParaLembrar(t, lisboa("2026-12-02T06:50:00"))).toBeNull();
    expect(diaParaLembrar(t, lisboa("2026-12-02T07:00:00"))?.dia).toBe("2026-12-02");
    expect(diaParaLembrar(t, lisboa("2026-12-02T08:59:00"))?.dia).toBe("2026-12-02");
    expect(diaParaLembrar(t, lisboa("2026-12-02T09:00:00"))).toBeNull();
    // Às 6h: a véspera às 20h, e às 7h do dia já não (o trabalho começou).
    const cedo = trabalho({ dataCombinada: lisboa("2026-12-02T06:00:00") });
    expect(diaParaLembrar(cedo, lisboa("2026-12-01T19:59:00"))).toBeNull();
    expect(diaParaLembrar(cedo, lisboa("2026-12-01T20:00:00"))?.dia).toBe("2026-12-02");
    expect(diaParaLembrar(cedo, lisboa("2026-12-02T07:00:00"))).toBeNull();
  });

  it("feito, conta de teste ou fora da janela do parceiro (7h–21h): nada", () => {
    expect(diaParaLembrar(trabalho({ feito: true }), lisboa("2026-12-02T07:10:00"))).toBeNull();
    expect(diaParaLembrar(trabalho({ deTeste: true }), lisboa("2026-12-02T07:10:00"))).toBeNull();
    const tarde = trabalho({ dataCombinada: lisboa("2026-12-03T06:30:00") });
    expect(diaParaLembrar(tarde, lisboa("2026-12-02T21:05:00"))).toBeNull();
  });
});

describe("d149 — os textos (curtos, «CLYON · …», sem dados do cliente)", () => {
  it("o lembrete: hoje às 9:00, o n.º, o serviço e a localidade, e a ligação", () => {
    const t = trabalho();
    const d = diaParaLembrar(t, lisboa("2026-12-02T07:00:00"))!;
    expect(textoDoLembrete(t, d, lisboa("2026-12-02T07:00:00"), LIGACAO)).toBe(
      `CLYON · Lembrete: hoje às 9:00 tem o trabalho #558 (Recolha de móveis, Almada). Bom trabalho!\n${LIGACAO}`,
    );
  });

  it("na véspera diz «amanhã»; num dia sem hora, só «hoje»", () => {
    const cedo = trabalho({ dataCombinada: lisboa("2026-12-02T06:00:00") });
    const a = lisboa("2026-12-01T20:00:00");
    expect(textoDoLembrete(cedo, diaParaLembrar(cedo, a)!, a, LIGACAO)).toContain("Lembrete: amanhã às 6:00 tem o trabalho #558");
    const semHora = trabalho({ dataCombinada: lisboa("2026-12-02T00:00:00") });
    const b = lisboa("2026-12-02T07:00:00");
    expect(textoDoLembrete(semHora, diaParaLembrar(semHora, b)!, b, LIGACAO)).toContain("Lembrete: hoje tem o trabalho #558 (");
  });

  it("o «Já está feito?»", () => {
    const t = trabalho();
    const o = depoisDaHora(t, null, lisboa("2026-12-02T12:00:00"));
    expect(textoDoDepois(t, o.dia!, lisboa("2026-12-02T12:00:00"), LIGACAO)).toBe(
      `CLYON · O trabalho #558 era hoje às 9:00. Já está feito? Marque «Está feito» na app. Se não foi feito, diga-nos o que aconteceu.\n${LIGACAO}`,
    );
  });

  it("nem «IA» nem «virtual», nem o nome ou o telefone do cliente", () => {
    const src = readFileSync(new URL("./avisos-do-dia-do-trabalho.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/\bIA\b|virtual|intelig[eê]ncia artificial/i);
    expect(src).not.toMatch(/contactName|contactPhone|telefoneCliente/);
  });
});

describe("d149 — depois da hora", () => {
  it("3 h depois do início; de qualquer forma às 20h; depois das 18h, no dia seguinte às 9h", () => {
    expect(hhmm(horaDoDepois(lisboa("2026-12-02T09:00:00")))).toBe("2026-12-02 12:00");
    expect(hhmm(horaDoDepois(lisboa("2026-12-02T17:30:00")))).toBe("2026-12-02 20:00");
    expect(hhmm(horaDoDepois(lisboa("2026-12-02T18:00:00")))).toBe("2026-12-02 20:00");
    expect(hhmm(horaDoDepois(lisboa("2026-12-02T19:00:00")))).toBe("2026-12-03 09:00");
    expect(hhmm(horaDoDepois(lisboa("2026-12-02T00:00:00")))).toBe("2026-12-02 20:00");
  });

  it("a equipa no dia seguinte às 10h (e pelo menos 2 h depois da pergunta)", () => {
    expect(hhmm(horaDaEquipa(lisboa("2026-12-02T09:00:00")))).toBe("2026-12-03 10:00");
    expect(hhmm(horaDaEquipa(lisboa("2026-12-02T19:00:00")))).toBe("2026-12-03 11:00");
  });

  it("pergunta uma vez, só entre a hora dela e a da equipa; um trabalho antigo não leva «era hoje»", () => {
    const t = trabalho();
    expect(depoisDaHora(t, null, lisboa("2026-12-02T11:59:00")).perguntar).toBe(false);
    expect(depoisDaHora(t, null, lisboa("2026-12-02T12:00:00")).perguntar).toBe(true);
    expect(depoisDaHora(t, { depoisEm: lisboa("2026-12-02T12:00:00") }, lisboa("2026-12-02T12:10:00")).perguntar).toBe(false);
    expect(depoisDaHora(t, null, lisboa("2026-12-03T10:00:00")).perguntar).toBe(false);
    expect(depoisDaHora(trabalho({ feito: true }), null, lisboa("2026-12-02T12:00:00")).perguntar).toBe(false);
  });

  it("a equipa só depois da pergunta, uma vez", () => {
    const t = trabalho();
    expect(depoisDaHora(t, null, lisboa("2026-12-03T10:00:00")).equipa).toBe(false);
    expect(depoisDaHora(t, { depoisEm: lisboa("2026-12-02T12:00:00") }, lisboa("2026-12-03T09:59:00")).equipa).toBe(false);
    expect(depoisDaHora(t, { depoisEm: lisboa("2026-12-02T12:00:00") }, lisboa("2026-12-03T10:00:00")).equipa).toBe(true);
    expect(depoisDaHora(t, { depoisEm: lisboa("2026-12-02T12:00:00"), equipaEm: lisboa("2026-12-03T10:00:00") }, lisboa("2026-12-03T10:10:00")).equipa).toBe(false);
  });

  it("num trabalho de vários dias, só depois do último", () => {
    const t = trabalho({ diasDoTrabalhoJson: JSON.stringify([{ inicio: "2026-12-02T09:00" }, { inicio: "2026-12-03T09:00" }]) });
    expect(depoisDaHora(t, null, lisboa("2026-12-02T12:00:00")).perguntar).toBe(false);
    expect(depoisDaHora(t, null, lisboa("2026-12-03T12:00:00")).perguntar).toBe(true);
  });
});

describe("d149 — a passagem, de ponta a ponta (base fingida)", () => {
  it("lembrete às 7h, pergunta às 12h, equipa no dia seguinte às 10h — e nada repetido", async () => {
    const m = mundo([trabalho()]);
    const passar = (iso: string) => correrOsAvisosDoDia(m.deps(lisboa(iso)));
    await passar("2026-12-02T06:50:00");
    expect(m.aoParceiro).toHaveLength(0);
    await passar("2026-12-02T07:00:00");
    await passar("2026-12-02T07:10:00");
    expect(m.aoParceiro.map((x) => x.tipo)).toEqual(["lembrete"]);
    await passar("2026-12-02T12:00:00");
    await passar("2026-12-02T12:10:00");
    expect(m.aoParceiro.map((x) => x.tipo)).toEqual(["lembrete", "depois"]);
    await passar("2026-12-03T10:00:00");
    await passar("2026-12-03T10:10:00");
    expect(m.historia.filter((h) => h.includes("passou à equipa"))).toHaveLength(1);
    expect(m.aoParceiro).toHaveLength(2);
  });

  it("marcado «Está feito», nada mais sai", async () => {
    const t = trabalho();
    const m = mundo([t]);
    await correrOsAvisosDoDia(m.deps(lisboa("2026-12-02T07:00:00")));
    t.feito = true;
    await correrOsAvisosDoDia(m.deps(lisboa("2026-12-02T12:00:00")));
    await correrOsAvisosDoDia(m.deps(lisboa("2026-12-03T10:00:00")));
    expect(m.aoParceiro).toHaveLength(1);
    expect(m.historia.join(" ")).not.toContain("passou à equipa");
  });

  it("as contas de teste ficam de fora", async () => {
    const m = mundo([trabalho({ deTeste: true })]);
    await correrOsAvisosDoDia(m.deps(lisboa("2026-12-02T07:00:00")));
    await correrOsAvisosDoDia(m.deps(lisboa("2026-12-02T12:00:00")));
    expect(m.aoParceiro).toHaveLength(0);
  });
});

describe("d149 — na Mesa (o «Trabalhos com a data passada»)", () => {
  it("a linha que lá estava diz que o parceiro foi perguntado; a que faltava entra", () => {
    const agora = lisboa("2026-12-03T11:00:00");
    const linhas: LinhaDoNossoLado[] = [{ tipo: "data_passada", pedidoId: 558, telefone: null, esperaS: 100, oQue: "a hora passou e ninguém disse «Está feito»" }];
    const out = comOsSemEstaFeito(linhas, [{ pedidoId: 558, desde: "2026-12-03T10:00:00.000Z" }, { pedidoId: 601, desde: "2026-12-03T10:00:00.000Z" }], agora);
    expect(out.map((l) => [l.pedidoId, l.oQue])).toEqual([
      [558, LINHA_DO_SEM_ESTA_FEITO],
      [601, LINHA_DO_SEM_ESTA_FEITO],
    ]);
  });
});

describe("d149 — as ligações", () => {
  const ler = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  it("a passagem do assistente corre os avisos do dia, e o lembrete da manhã antigo saiu", () => {
    expect(ler("../app/api/cron/assistente/route.ts")).toContain("correrOsAvisosDoDiaDoTrabalho()");
    expect(ler("./assistente-automatico.ts")).not.toContain("trabalhosParaLembrar(");
  });
  it("o WhatsApp respeita o interruptor e a vontade dele («parar»), e vai também à app Pro", () => {
    const src = ler("./avisos-do-dia-do-trabalho-na-base.ts");
    expect(src).toContain('t.querWhatsApp && (await assistentePode("avisar_profissional")');
    expect(src).toContain("enviarAvisoWhatsApp(telemovel, texto)");
    expect(src).toContain('sendPushToUser(');
    expect(src).toContain("COALESCE(p.contaDeTeste, 0) AS contaDeTeste");
    expect(src).toContain("reservarLembrete(t.negociacaoId, dia)");
  });
  it("a Mesa lê os que passaram à equipa", () => {
    expect(ler("../components/admin/DoNossoLado.tsx")).toContain("/api/admin/negociacoes/sem-esta-feito");
  });
});
