import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { estadoDoPedido, faseDaPagina, faseDoPedido, fasesCompativeis, FASES_DO_PEDIDO, type EntradaDoEstado } from "./estado-do-pedido";
import { estadoDoPedidoAoCliente } from "./estado-do-pedido-ao-cliente";
import { estadoDoPedidoParaOCliente } from "./pedido-para-a-app";
import { quemNegoceia } from "./quem-negoceia";
import { VALOR_UNICO_EM_PREPARACAO } from "./promessas-publicas";
import {
  canaisDaCarta,
  chaveDaCarta,
  contasDoEnsaio,
  decidirACarta,
  ensaioLimpo,
  lerModo,
  ROTINAS,
  type LinhaDoCarteiro,
} from "./carteiro-do-cliente";
import { FONTES_DAS_MENSAGENS_AUTOMATICAS } from "./uma-mensagem-automatica-por-dia";
import { correrFerramenta, estadoNovo } from "./vitoria-agente/ferramentas";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

/** 03-12-2026 (quinta) em Lisboa: 10h = dentro; 21h = fora; domingo 06-12 às 10h = fora. */
const QUINTA_10H = new Date("2026-12-03T10:00:00Z");
const QUINTA_21H = new Date("2026-12-03T21:00:00Z");
const DOMINGO_10H = new Date("2026-12-06T10:00:00Z");

describe("d197-F1 — a fonte única do estado do pedido", () => {
  const base: EntradaDoEstado = { status: "novo", trabalhoClyon: false, contratado: null, comPropostas: 0, enviado: false };

  it("a frase ao cliente é a da tabela S9 (a app e a conta não podem divergir)", () => {
    const casos: EntradaDoEstado[] = [
      base,
      { ...base, enviado: true },
      { ...base, enviado: true, comPropostas: 2 },
      { ...base, valorUnico: true },
      { ...base, valorUnico: true, valorUnicoAceite: true },
      { ...base, trabalhoClyon: true },
      { ...base, trabalhoClyon: true, precoEnviado: true },
      { ...base, trabalhoClyon: true, precoAceite: true },
      { ...base, status: "cancelado" },
      { ...base, status: "concluido" },
      { ...base, precisaDeSi: true },
      { ...base, contratado: { fase: "a_executar", profissionalNome: "Parceiro X" } },
      { ...base, contratado: { fase: "a_confirmar", profissionalNome: "Parceiro X" } },
      { ...base, contratado: { fase: "pago", profissionalNome: "Parceiro X" } },
    ];
    for (const c of casos) {
      const e = estadoDoPedido(c);
      expect(e.frases.cliente).toBe(estadoDoPedidoParaOCliente(c));
      expect(FASES_DO_PEDIDO).toContain(e.fase);
      expect(e.frases.parceiro).toBeTruthy();
      expect(e.proximoPasso).toBeTruthy();
    }
  });

  it("cada fase tem quem age; as fechadas não têm prazo", () => {
    expect(estadoDoPedido(base).quemAge).toBe("equipa");
    expect(estadoDoPedido({ ...base, enviado: true }).quemAge).toBe("parceiro");
    expect(estadoDoPedido({ ...base, enviado: true, comPropostas: 1 }).quemAge).toBe("cliente");
    expect(estadoDoPedido({ ...base, status: "concluido" })).toMatchObject({ quemAge: "ninguem", prazoHoras: null });
  });

  it("PARIDADE com a página do pedido (d53): os mesmos pedidos, a mesma fase", () => {
    type Caso = { pedido: Record<string, unknown>; negs: Array<{ estado: string }>; entrada: Partial<EntradaDoEstado> };
    const comEmail = { contactEmail: "a@b.pt", rawOrderJson: null };
    const semEmail = { contactEmail: "", rawOrderJson: null };
    const casos: Caso[] = [
      { pedido: comEmail, negs: [], entrada: {} },
      { pedido: comEmail, negs: [{ estado: "aberta" }], entrada: { enviado: true } },
      { pedido: comEmail, negs: [{ estado: "aberta" }], entrada: { enviado: true, comPropostas: 1 } },
      { pedido: semEmail, negs: [{ estado: "aberta" }], entrada: { enviado: true } },
      { pedido: semEmail, negs: [{ estado: "aberta" }], entrada: { enviado: true, comPropostas: 2 } },
      { pedido: { ...comEmail, rawOrderJson: JSON.stringify({ origemPedido: "backoffice" }) }, negs: [{ estado: "aberta" }], entrada: { enviado: true } },
      {
        pedido: { ...comEmail, valorUnicoCliente: 200, valorUnicoEm: "2026-12-01 10:00:00", valorUnicoAceiteEm: "2026-12-01 12:00:00" },
        negs: [{ estado: "aberta" }],
        entrada: { enviado: true, valorUnico: true, valorUnicoAceite: true },
      },
      { pedido: comEmail, negs: [{ estado: "acordada" }], entrada: { enviado: true, contratado: { fase: "a_executar", profissionalNome: "X" } } },
    ];
    for (const c of casos) {
      const daPagina = faseDaPagina(estadoDoPedidoAoCliente(c.pedido, c.negs));
      const origem = (() => {
        try {
          return JSON.parse(String(c.pedido.rawOrderJson ?? "{}")).origemPedido ?? "simulador";
        } catch {
          return "simulador";
        }
      })();
      const aClyonResponde = quemNegoceia({ origem, contactEmail: (c.pedido.contactEmail as string) ?? null }) === "clyon";
      const daTabela = faseDoPedido({ ...base, ...c.entrada, aClyonResponde });
      expect(fasesCompativeis(daPagina, daTabela), JSON.stringify({ c, daPagina, daTabela })).toBe(true);
    }
  });

  it("quando é a CLYON que responde, a frase é a do valor em preparação (a mesma da página)", () => {
    const e = estadoDoPedido({ ...base, enviado: true, aClyonResponde: true });
    expect(e.fase).toBe("valor_unico_em_preparacao");
    expect(e.frases.cliente).toBe(VALOR_UNICO_EM_PREPARACAO);
  });

  it("o site, a página do pedido e a Vitória lêem a fonte única", () => {
    expect(ler("./pedidos-do-cliente.ts")).toMatch(/const estado = estadoDoPedido\(\{/);
    expect(ler("../app/pedido/[token]/VistaDoPedido.tsx")).toMatch(/from "@\/lib\/estado-do-pedido"/);
    expect(ler("./vitoria-agente/na-base.ts")).toMatch(/estadoDoPedidoDaBase\(id\)/);
  });

  it("a Vitória recebe a fase e a frase em vez do status cru", async () => {
    const e = estadoNovo();
    const deps = {
      telefone: "912345678",
      agora: QUINTA_10H,
      pedidosDoTelefone: async () => [9],
      lerPedido: async () => ({ id: 9, status: "aprovado", contactPhone: "912345678" }),
      lerConversa: async () => [],
      propostasDoPedido: async () => "",
      oQueOSiteSabe: () => "",
      estadoDoPedido: async () => ({ fase: "aos_parceiros", frase: "À espera de propostas" }),
    };
    const r = await correrFerramenta("pedidos_do_cliente", {}, deps as never, e);
    const p = (r.resultado as { pedidos: Array<Record<string, unknown>> }).pedidos[0];
    expect(p.estado).toBe("À espera de propostas");
    expect(p.fase).toBe("aos_parceiros");
  });
});

describe("d197-F1 — o carteiro do cliente", () => {
  const textos = { whatsapp: "Olá", email: { assunto: "A", texto: "B" }, app: { titulo: "T", corpo: "C" } };
  const contacto = { telefone: "912345678", email: "a@b.pt", appActiva: false, ponteViva: true };

  it("canal: app → WhatsApp → email; com a ponte calada, o email antes do WhatsApp", () => {
    expect(canaisDaCarta({ ...contacto, appActiva: true }, textos)).toEqual(["app", "whatsapp", "email"]);
    expect(canaisDaCarta(contacto, textos)).toEqual(["whatsapp", "email"]);
    expect(canaisDaCarta({ ...contacto, ponteViva: false }, textos)).toEqual(["email", "whatsapp"]);
    expect(canaisDaCarta({ telefone: null, email: "a@b.pt" }, textos)).toEqual(["email"]);
    expect(canaisDaCarta({ telefone: null, email: null }, textos)).toEqual([]);
  });

  it("não contactar › janela (9h–20h, sem domingo) › uma por dia › canal", () => {
    const d = (o: Partial<Parameters<typeof decidirACarta>[0]>) =>
      decidirACarta({ agora: QUINTA_10H, contacto, textos, jaSaiuHoje: false, naoContactar: false, ...o });
    expect(d({ naoContactar: true })).toEqual({ tipo: "nao", porque: "nao_contactar" });
    expect(d({ agora: QUINTA_21H })).toEqual({ tipo: "esperar", porque: "fora_da_janela" });
    expect(d({ agora: DOMINGO_10H })).toEqual({ tipo: "esperar", porque: "fora_da_janela" });
    expect(d({ jaSaiuHoje: true })).toEqual({ tipo: "esperar", porque: "ja_saiu_hoje" });
    expect(d({ jaSaiuHoje: true, urgenteDoDia: true }).tipo).toBe("enviar");
    // O urgente do dia nunca passa a janela.
    expect(d({ agora: QUINTA_21H, urgenteDoDia: true }).tipo).toBe("esperar");
    expect(d({ contacto: { telefone: null, email: null } })).toEqual({ tipo: "nao", porque: "sem_canal" });
    expect(d({})).toEqual({ tipo: "enviar", canal: "whatsapp", depois: ["email"] });
  });

  it("chave pedido:evento:versão; o modo nasce em ensaio", () => {
    expect(chaveDaCarta(12, "adjudicado", 2)).toBe("12:adjudicado:2");
    expect(lerModo(undefined)).toBe("ensaio");
    expect(lerModo("ligado")).toBe("ligado");
    expect(lerModo("qualquer")).toBe("ensaio");
  });

  it("as contas do ensaio apanham fora da janela e duplicados", () => {
    const l = (o: Partial<LinhaDoCarteiro>): LinhaDoCarteiro => ({
      chave: "1:x:1",
      rotina: "avaliacao",
      modo: "ensaio",
      estado: "teria_enviado",
      contacto: "912345678",
      evento: "x",
      decididoEm: QUINTA_10H,
      repetidas: 0,
      ...o,
    });
    const limpas = contasDoEnsaio([l({}), l({ chave: "2:x:1", contacto: "911111111", repetidas: 3 })]);
    expect(limpas[0]).toMatchObject({ teriaEnviado: 2, foraDaJanela: 0, duplicados: 0, travadasPelaChave: 3 });
    expect(ensaioLimpo(limpas[0])).toBe(true);
    const sujas = contasDoEnsaio([l({}), l({ chave: "2:x:1" }), l({ chave: "3:x:1", contacto: "9", decididoEm: QUINTA_21H })]);
    expect(sujas[0]).toMatchObject({ duplicados: 1, foraDaJanela: 1 });
    expect(ensaioLimpo(sujas[0])).toBe(false);
    expect(ensaioLimpo(undefined)).toBe(false);
  });

  it("o que o carteiro envia conta na «uma por dia» de todas as rotinas", () => {
    const f = FONTES_DAS_MENSAGENS_AUTOMATICAS.find((x) => x.tabela === "carteiroDoCliente");
    expect(f?.colunas).toEqual(["enviadoEm"]);
    expect(f?.filtro).toMatch(/v\.estado = 'enviado'/);
  });

  it("reserva a chave ANTES de enviar, e só quem a ganha envia", () => {
    const s = ler("./carteiro-do-cliente-na-base.ts");
    const reserva = s.indexOf("INSERT IGNORE INTO carteiroDoCliente");
    const envio = s.indexOf("enviarPeloCanal(canal, contacto");
    expect(reserva).toBeGreaterThan(-1);
    expect(envio).toBeGreaterThan(reserva);
    // Em ensaio nunca envia: o ramo do ensaio volta antes da reserva.
    const ensaio = s.indexOf('if (modo === "ensaio")');
    expect(ensaio).toBeGreaterThan(-1);
    expect(ensaio).toBeLessThan(reserva);
  });

  it("todas as rotinas do carteiro nascem em ensaio (nenhuma ligada no código)", () => {
    expect(ROTINAS.length).toBeGreaterThan(0);
    const s = ler("./carteiro-do-cliente-na-base.ts");
    expect(s).toMatch(/return lerModo\(rows\[0\]\?\.valor\)/);
    expect(s).not.toMatch(/return "ligado"/);
  });

  it("o pedido sem propostas (d102) é a primeira rotina a passar pelo carteiro, em sombra", () => {
    const s = ler("./sem-propostas-ao-cliente-na-base.ts");
    expect(s).toMatch(/modoDaRotina\("sem_propostas"\)/);
    expect(s).toMatch(/porNoCarteiro\(/);
  });

  it("o diário de eventos é escrito na adjudicação e no fim do pedido", () => {
    expect(ler("./db.ts")).toMatch(/registarEventoDoPedido\(seAinda\.pedidoId, "adjudicado"/);
    expect(ler("./fim-do-pedido-na-base.ts")).toMatch(/registarEventoDoPedido\(pedidoId, o\.fim/);
    expect(ler("./pedido-eventos.ts")).toMatch(/UNIQUE KEY uq_pedido_evento_versao \(pedidoId, evento, versao\)/);
  });
});
