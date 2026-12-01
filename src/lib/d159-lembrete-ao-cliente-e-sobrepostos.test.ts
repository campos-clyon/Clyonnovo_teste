import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  correrOsAvisosDoDia,
  horaDoLembrete,
  textoDoLembrete,
  diaParaLembrar,
  type DependenciasDoDiaDoTrabalho,
  type TrabalhoDoDia,
} from "./avisos-do-dia-do-trabalho";
import {
  correrOsAvisosDeSobreposicao,
  marcasDeSobreposicao,
  paresSobrepostos,
  textoDaSobreposicao,
  type Marcado,
  type ParSobreposto,
} from "./trabalhos-sobrepostos";
import {
  correrOsLembretesAoCliente,
  horaDoLembreteAoCliente,
  oServicoDoLembrete,
  textoDoLembreteAoCliente,
  type TrabalhoParaOCliente,
} from "./lembrete-do-dia-ao-cliente";
import { janelaDeChegada, PORQUE_DA_JANELA } from "./janela-de-chegada";
import { respostaDeQuandoChega } from "./quando-chega-o-parceiro";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { CATEGORIAS_COM_PALAVRAS } from "./servico-em-palavras";
import { correrFerramenta, estadoNovo, type DependenciasDasFerramentas, type PedidoParaOAgente } from "./vitoria-agente/ferramentas";
import { AVISO_AO_MODELO } from "./vitoria-agente/aviso-ao-modelo";

/*
 * d159 — o lembrete do dia ao cliente com a janela de chegada, e o aviso de
 * trabalhos sobrepostos ao parceiro (29-11-2026, o dono). Base fingida,
 * nomes inventados, telemóvel de exemplo. Em dezembro, Lisboa = UTC.
 */

const lisboa = (iso: string) => new Date(`${iso}Z`);
const hhmm = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");
const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8").replace(/\r\n/g, "\n");

/* ── 1. Um lembrete por trabalho, mesmo quase à mesma hora (d149) ───────── */

function doDia(x: Partial<TrabalhoDoDia>): TrabalhoDoDia {
  return {
    negociacaoId: 11,
    pedidoId: 701,
    providerId: 7,
    parceiro: "Rui Exemplo",
    telefoneParceiro: "912345678",
    emailParceiro: "parceiro@exemplo.pt",
    querWhatsApp: true,
    deTeste: false,
    servico: "recolha_moveis",
    localidade: "Almada",
    dataCombinada: lisboa("2026-12-01T10:30:00"),
    diasDoTrabalhoJson: null,
    feito: false,
    ...x,
  };
}

describe("d159 (1) — dois trabalhos às 10:30 e às 10:37: dois lembretes, cada um com a sua hora", () => {
  const A = doDia({});
  const B = doDia({ negociacaoId: 12, pedidoId: 702, servico: "recolha_monos", localidade: "Seixal", dataCombinada: lisboa("2026-12-01T10:37:00") });

  it("às 8:30 e às 8:37", () => {
    expect(hhmm(horaDoLembrete(lisboa("2026-12-01T10:30:00")))).toBe("2026-12-01 08:30");
    expect(hhmm(horaDoLembrete(lisboa("2026-12-01T10:37:00")))).toBe("2026-12-01 08:37");
  });

  it("a passagem não junta nem salta o segundo", async () => {
    const reservados = new Set<string>();
    const enviados: string[] = [];
    const deps = (agora: Date): DependenciasDoDiaDoTrabalho => ({
      agora,
      trabalhos: async () => [A, B],
      etapas: async () => new Map(),
      reservarLembrete: async (t, dia) => {
        const k = `${t.negociacaoId}:${dia}`;
        if (reservados.has(k)) return false;
        reservados.add(k);
        return true;
      },
      reservar: async () => true,
      ligacao: () => "https://clyon.pt/profissionais/painel",
      enviarAoParceiro: async (_t, texto) => {
        enviados.push(texto.split("\n")[0]);
        return ["whatsapp"];
      },
      historico: async () => {},
    });
    await correrOsAvisosDoDia(deps(lisboa("2026-12-01T08:30:00")));
    expect(enviados).toEqual(["CLYON · Lembrete: hoje às 10:30 tem o trabalho #701 (Recolha de móveis, Almada). Bom trabalho!"]);
    await correrOsAvisosDoDia(deps(lisboa("2026-12-01T08:40:00")));
    expect(enviados).toEqual([
      "CLYON · Lembrete: hoje às 10:30 tem o trabalho #701 (Recolha de móveis, Almada). Bom trabalho!",
      "CLYON · Lembrete: hoje às 10:37 tem o trabalho #702 (Recolha de monos, Seixal). Bom trabalho!",
    ]);
    await correrOsAvisosDoDia(deps(lisboa("2026-12-01T08:50:00")));
    expect(enviados).toHaveLength(2);
    expect(diaParaLembrar(B, lisboa("2026-12-01T08:36:00"))).toBeNull();
    expect(textoDoLembrete(B, diaParaLembrar(B, lisboa("2026-12-01T08:37:00"))!, lisboa("2026-12-01T08:37:00"), "x")).toMatch(/às 10:37/);
  });
});

/* ── 2. O aviso de trabalhos sobrepostos ao parceiro ─────────────────── */

const m = (negociacaoId: number, pedidoId: number, iso: string, x: Partial<Marcado> = {}): Marcado => ({
  negociacaoId,
  pedidoId,
  providerId: 7,
  inicio: lisboa(iso),
  localidade: "Almada",
  ...x,
});

describe("d159 (2) — trabalhos sobrepostos: o mesmo parceiro, o mesmo dia, menos de 1 h", () => {
  it("10:30 e 10:37 sobrepõem-se; 10:30 e 11:45 não; 59 min sim, 60 não", () => {
    expect(paresSobrepostos([m(11, 701, "2026-12-01T10:30:00"), m(12, 702, "2026-12-01T10:37:00")])).toHaveLength(1);
    expect(paresSobrepostos([m(11, 701, "2026-12-01T10:30:00"), m(12, 702, "2026-12-01T11:45:00")])).toHaveLength(0);
    expect(paresSobrepostos([m(11, 701, "2026-12-01T10:30:00"), m(12, 702, "2026-12-01T11:29:00")])).toHaveLength(1);
    expect(paresSobrepostos([m(11, 701, "2026-12-01T10:30:00"), m(12, 702, "2026-12-01T11:30:00")])).toHaveLength(0);
  });

  it("outro parceiro, outro dia, ou só o dia (sem hora): não", () => {
    expect(paresSobrepostos([m(11, 701, "2026-12-01T10:30:00"), m(12, 702, "2026-12-01T10:37:00", { providerId: 8 })])).toHaveLength(0);
    expect(paresSobrepostos([m(11, 701, "2026-12-01T23:30:00"), m(12, 702, "2026-12-02T00:10:00")])).toHaveLength(0);
    expect(paresSobrepostos([m(11, 701, "2026-12-01T00:00:00"), m(12, 702, "2026-12-01T00:20:00")])).toHaveLength(0);
  });

  it("o texto, curto, com a hora exacta de cada um e a localidade", () => {
    const [p] = paresSobrepostos([m(12, 702, "2026-12-01T10:37:00", { localidade: "2840-123 Seixal" }), m(11, 701, "2026-12-01T10:30:00")]);
    expect(textoDaSobreposicao(p, lisboa("2026-11-29T09:00:00"))).toBe(
      "CLYON · Atenção: na terça, 01/12, tem o #701 às 10:30 (Almada) e o #702 às 10:37 (Seixal). " +
        "Pode ser difícil chegar a tempo aos dois. Se quiser, combine outra hora com um dos clientes e mude-a na app — " +
        "o ideal é pelo menos 1 hora entre eles.",
    );
    expect(textoDaSobreposicao(p, lisboa("2026-11-30T09:00:00"))).toMatch(/^CLYON · Atenção: amanhã, 01\/12, tem/);
    expect(textoDaSobreposicao(p, lisboa("2026-12-01T08:00:00"))).toMatch(/^CLYON · Atenção: hoje, 01\/12, tem/);
  });

  it("uma vez por par, das 8h às 21h; volta só se as horas mudarem e continuarem sobrepostas", async () => {
    const reservas = new Set<string>();
    const saidas: string[] = [];
    let lista = [m(11, 701, "2026-12-01T10:30:00"), m(12, 702, "2026-12-01T10:37:00")];
    const correr = (agora: Date) =>
      correrOsAvisosDeSobreposicao({
        agora,
        marcados: async () => lista,
        reservar: async (p: ParSobreposto) => {
          const k = `${p.a.negociacaoId}-${p.b.negociacaoId}-${p.a.inicio.toISOString()}-${p.b.inicio.toISOString()}`;
          if (reservas.has(k)) return false;
          reservas.add(k);
          return true;
        },
        enviarAoParceiro: async (_p, texto) => {
          saidas.push(texto);
          return ["whatsapp"];
        },
        historico: async () => {},
      });
    await correr(lisboa("2026-11-29T21:10:00")); // fora da janela
    await correr(lisboa("2026-11-30T07:50:00"));
    expect(saidas).toHaveLength(0);
    await correr(lisboa("2026-11-30T08:00:00")); // às 8h seguintes
    expect(saidas).toHaveLength(1);
    await correr(lisboa("2026-11-30T08:10:00"));
    expect(saidas).toHaveLength(1);
    lista = [m(11, 701, "2026-12-01T10:30:00"), m(12, 702, "2026-12-01T10:45:00")]; // mudou e continua sobreposto
    await correr(lisboa("2026-11-30T09:00:00"));
    expect(saidas).toHaveLength(2);
    expect(saidas[1]).toMatch(/o #702 às 10:45/);
    lista = [m(11, 701, "2026-12-01T10:30:00"), m(12, 702, "2026-12-01T11:45:00")]; // já não se sobrepõe
    await correr(lisboa("2026-11-30T10:00:00"));
    expect(saidas).toHaveLength(2);
    // Um trabalho que já começou não conta.
    lista = [m(11, 701, "2026-12-01T10:30:00"), m(12, 702, "2026-12-01T10:50:00")];
    await correr(lisboa("2026-12-01T10:40:00"));
    expect(saidas).toHaveLength(2);
  });

  it("a Agenda marca os dois blocos, cada um com o outro", () => {
    const marcas = marcasDeSobreposicao([m(11, 701, "2026-12-01T10:30:00"), m(12, 702, "2026-12-01T10:37:00"), m(13, 703, "2026-12-01T15:00:00")]);
    expect(marcas.get("11:2026-12-01")).toEqual([702]);
    expect(marcas.get("12:2026-12-01")).toEqual([701]);
    expect(marcas.has("13:2026-12-01")).toBe(false);
    const painel = ler("../components/admin/AdminAgendaPanel.tsx");
    expect(painel).toContain("marcasDeSobreposicao(");
    expect(painel).toContain('sobreposto: comQuem?.length ? "sobreposto" : null');
    expect(ler("../components/GrelhaDeAgenda.tsx")).toContain("ring-amber-400");
  });

  it("na base: contas de teste fora, só contratados por fazer de pedidos vivos, e na passagem do assistente", () => {
    const base = ler("./trabalhos-sobrepostos-na-base.ts");
    expect(base).toContain("contaDeTeste");
    expect(base).toContain("nomeDeTeste(");
    expect(base).toContain("n.estado = 'acordada'");
    expect(base).toContain("o.status NOT IN ('cancelado', 'concluido', 'arquivado', 'rejeitado')");
    expect(ler("../app/api/cron/assistente/route.ts")).toContain("correrOsAvisosDeSobreposicaoNaBase");
  });
});

/* ── 3. O lembrete do dia ao cliente, com a janela de chegada ─────────── */

function doCliente(x: Partial<TrabalhoParaOCliente> = {}): TrabalhoParaOCliente {
  return {
    negociacaoId: 11,
    pedidoId: 701,
    servico: "recolha_monos",
    parceiro: "Recolhas Exemplo",
    clienteNome: "Ana Inventada",
    telemovel: "351912345678",
    deTeste: false,
    dataCombinada: lisboa("2026-12-01T10:30:00"),
    diasDoTrabalhoJson: null,
    feito: false,
    ...x,
  };
}

describe("d159 (3) — o lembrete do dia ao cliente", () => {
  it("a janela é sempre −30/+30: 10:30 → 10:00–11:00; 9:00 → 8:30–9:30; sem hora, nenhuma", () => {
    expect(janelaDeChegada(lisboa("2026-12-01T10:30:00"))).toEqual({ de: "10:00", ate: "11:00" });
    expect(janelaDeChegada(lisboa("2026-12-01T09:00:00"))).toEqual({ de: "8:30", ate: "9:30" });
    expect(janelaDeChegada("2026-12-01 14:15:00")).toEqual({ de: "13:45", ate: "14:45" });
    expect(janelaDeChegada(lisboa("2026-12-01T00:00:00"))).toBeNull();
    expect(janelaDeChegada(null)).toBeNull();
  });

  it("quando: 2 h antes (nunca antes das 9h); antes das 11h, na véspera às 19h (d186: a janela do cliente, 9h–20h)", () => {
    expect(hhmm(horaDoLembreteAoCliente(lisboa("2026-12-01T11:30:00")))).toBe("2026-12-01 09:30");
    expect(hhmm(horaDoLembreteAoCliente(lisboa("2026-12-01T11:00:00")))).toBe("2026-12-01 09:00");
    expect(hhmm(horaDoLembreteAoCliente(lisboa("2026-12-01T10:30:00")))).toBe("2026-11-30 19:00");
    expect(hhmm(horaDoLembreteAoCliente(lisboa("2026-12-01T09:00:00")))).toBe("2026-11-30 19:00");
    expect(hhmm(horaDoLembreteAoCliente(lisboa("2026-12-01T15:00:00")))).toBe("2026-12-01 13:00");
  });

  it("o texto: a categoria em minúsculas, o parceiro, a janela — nunca a hora exacta", () => {
    const hoje = textoDoLembreteAoCliente(doCliente(), lisboa("2026-12-01T10:30:00"), lisboa("2026-12-01T08:30:00"));
    expect(hoje).toBe("Olá, Ana! Lembrete: hoje tem a recolha de monos do pedido #701. O parceiro Recolhas Exemplo deve chegar entre as 10:00 e as 11:00.");
    expect(hoje).not.toMatch(/10:30/);
    const amanha = textoDoLembreteAoCliente(doCliente({ servico: "mudanca" }), lisboa("2026-12-01T09:00:00"), lisboa("2026-11-30T20:00:00"));
    expect(amanha).toBe("Olá, Ana! Lembrete: amanhã tem a mudança do pedido #701. O parceiro Recolhas Exemplo deve chegar entre as 8:30 e as 9:30.");
    expect(oServicoDoLembrete("montagem_moveis")).toBe("a montagem de móveis");
    expect(oServicoDoLembrete("esvaziamento_casa")).toBe("o esvaziamento de casa");
    expect(oServicoDoLembrete("outro")).toBe("o trabalho");
    expect(textoDoLembreteAoCliente(doCliente({ clienteNome: null }), lisboa("2026-12-01T10:30:00"), lisboa("2026-12-01T08:30:00"))).toMatch(/^Olá! Lembrete: hoje/);
    for (const t of [hoje, amanha]) expect(t).not.toMatch(/€|profissional|no próprio dia/i);
  });

  it("uma vez por trabalho; contas de teste, feitos e sem hora fora; nada antes da hora", async () => {
    const reservas = new Set<string>();
    const saidas: Array<{ pedido: number; texto: string }> = [];
    const lista = [
      doCliente(),
      doCliente({ negociacaoId: 12, pedidoId: 702, deTeste: true }),
      doCliente({ negociacaoId: 13, pedidoId: 703, feito: true }),
      doCliente({ negociacaoId: 14, pedidoId: 704, dataCombinada: lisboa("2026-12-01T00:00:00") }),
      doCliente({ negociacaoId: 15, pedidoId: 705, dataCombinada: lisboa("2026-12-01T09:00:00") }),
    ];
    const correr = (agora: Date) =>
      correrOsLembretesAoCliente({
        agora,
        trabalhos: async () => lista,
        reservar: async (t, dia) => {
          const k = `${t.negociacaoId}:${dia}`;
          if (reservas.has(k)) return false;
          reservas.add(k);
          return true;
        },
        porqueNao: async () => null,
        enviar: async (t, texto) => {
          saidas.push({ pedido: t.pedidoId, texto });
          return true;
        },
        fechar: async () => {},
        historico: async () => {},
      });
    // d186: os dois (10:30 e 9:00, antes das 11h) na véspera às 19h — a janela do cliente fecha às 20h.
    await correr(lisboa("2026-11-30T18:50:00"));
    expect(saidas).toHaveLength(0);
    await correr(lisboa("2026-11-30T19:00:00"));
    expect(saidas.map((s) => s.pedido)).toEqual([701, 705]);
    expect(saidas[1].texto).toMatch(/amanhã tem a recolha de monos do pedido #705\. O parceiro Recolhas Exemplo deve chegar entre as 8:30 e as 9:30\./);
    await correr(lisboa("2026-11-30T20:00:00"));
    expect(saidas).toHaveLength(2);
    await correr(lisboa("2026-12-01T09:00:00"));
    expect(saidas).toHaveLength(2);
  });

  it("na base: cancelados e concluídos fora, contas de teste fora, pela Vitória na língua do cliente", () => {
    const base = ler("./lembrete-do-dia-ao-cliente-na-base.ts");
    expect(base).toContain("o.status NOT IN ('cancelado', 'concluido', 'arquivado', 'rejeitado')");
    expect(base).toContain("n.feitoEm IS NULL");
    expect(base).toContain("contaDeTeste");
    expect(base).toContain("eDeTeste(");
    expect(base).toContain("semLinguaErrada: true");
    expect(base).toContain("eParaNaoContactar");
    expect(ler("../app/api/cron/assistente/route.ts")).toContain("correrOsLembretesAoClienteNaBase");
  });

  it("as 4 línguas: traduções fixas para todas as categorias, hoje e amanhã, com e sem nome", () => {
    for (const servico of [...CATEGORIAS_COM_PALAVRAS, "desconhecido"]) {
      for (const [inicio, agora] of [
        [lisboa("2026-12-01T10:30:00"), lisboa("2026-12-01T08:30:00")],
        [lisboa("2026-12-01T09:00:00"), lisboa("2026-11-30T20:00:00")],
      ]) {
        for (const clienteNome of ["Oliver", null]) {
          const pt = textoDoLembreteAoCliente(doCliente({ servico, clienteNome }), inicio, agora)!;
          for (const l of ["en", "fr", "es"] as const) {
            const t = traducaoFixa(pt, l);
            expect(t, `${servico} ${l}: ${pt}`).not.toBeNull();
            expect(t).toMatch(/(#|n° )701/);
            expect(t).toMatch(inicio.getUTCHours() === 10 ? /10:00.*11:00/ : /8:30.*9:30/);
          }
        }
      }
    }
    expect(traducaoFixa("Olá, Oliver! Lembrete: hoje tem a recolha de monos do pedido #701. O parceiro Recolhas Exemplo deve chegar entre as 10:00 e as 11:00.", "en")).toBe(
      "Hello, Oliver! Reminder: today is the day of your bulky items removal (request #701). The partner Recolhas Exemplo should arrive between 10:00 and 11:00.",
    );
  });
});

/* ── 4. A Vitória, com a mesma janela ─────────────────────────────────── */

describe("d159 (4) — a Vitória diz a janela, nunca a hora exacta", () => {
  it("a resposta pronta do «a que horas chega?»", () => {
    const r = respostaDeQuandoChega({ pedidoId: 701, nome: "Rui Inventado", dataCombinada: lisboa("2026-12-01T10:30:00") });
    expect(r.texto).toBe(
      "Pedido #701: O trabalho com Rui está marcado na terça-feira, 1 de dezembro. Rui deve chegar entre as 10:00 e as 11:00. " + PORQUE_DA_JANELA,
    );
    expect(r.texto).not.toMatch(/10:30/);
  });

  it("ler_pedido traz a janelaDeChegada, e o aviso ao modelo diz como a usar", async () => {
    const PEDIDO: PedidoParaOAgente = { id: 701, serviceType: "recolha_monos", status: "em_execucao", city: "Almada", filesJson: "[]" };
    const deps = (over: Partial<DependenciasDasFerramentas> = {}): DependenciasDasFerramentas => ({
      telefone: "351912345678",
      agora: lisboa("2026-11-30T12:00:00"),
      pedidosDoTelefone: async () => [701],
      lerPedido: async (id) => (id === 701 ? PEDIDO : null),
      lerConversa: async () => [],
      propostasDoPedido: async () => "",
      oQueOSiteSabe: () => "",
      ...over,
    });
    const com = await correrFerramenta("ler_pedido", { pedido: 701 }, deps({ trabalhoContratado: async () => ({ dataCombinada: lisboa("2026-12-01T10:30:00") }) }), estadoNovo());
    expect(com.resultado).toMatchObject({ janelaDeChegada: "entre as 10:00 e as 11:00", sobreAJanela: PORQUE_DA_JANELA });
    const sem = await correrFerramenta("ler_pedido", { pedido: 701 }, deps(), estadoNovo());
    expect(sem.resultado).not.toHaveProperty("janelaDeChegada");
    expect(AVISO_AO_MODELO).toContain("janelaDeChegada");
    expect(AVISO_AO_MODELO).toContain("Nunca digas ao cliente a hora certa que o parceiro marcou");
  });
});
