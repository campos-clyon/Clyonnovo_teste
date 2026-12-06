/**
 * d230 (06-12-2026) — O PEDIDO DE RECOMENDAÇÃO NO FACEBOOK depois de uma
 * avaliação de 4 ou 5 pelo WhatsApp. Ver `recomendacao-no-facebook.ts`.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ── A base e o WhatsApp fingidos ─────────────────────────────────────────────
const mundo = vi.hoisted(() => ({
  agora: new Date("2026-12-09T11:00:00Z"),
  avaliacoes: [] as Array<Record<string, unknown>>,
  recomendacoes: [] as Array<Record<string, unknown>>,
  enviadas: [] as Array<{ para: string; texto: string }>,
  historico: [] as Array<{ pedidoId: number; message: string }>,
  sqls: [] as string[],
  jaSaiuHoje: false,
}));

vi.mock("./db", () => {
  const pool = {
    execute: async (sql: string, p: unknown[] = []) => {
      const s = sql.replace(/\s+/g, " ").trim();
      mundo.sqls.push(s);
      if (/^CREATE TABLE/i.test(s)) return [{}, null];
      // As da d223.
      if (/SELECT \* FROM avaliacoesPeloWhatsApp WHERE estado IN \('pedido', 'nota_pedida'\) AND RIGHT/.test(s)) {
        return [mundo.avaliacoes.filter((l) => ["pedido", "nota_pedida"].includes(String(l.estado)) && String(l.telefone).endsWith(String(p[0]))), null];
      }
      if (/SELECT \* FROM avaliacoesPeloWhatsApp WHERE estado IN/.test(s)) return [[], null];
      if (/UPDATE avaliacoesPeloWhatsApp SET estado = 'gravada'/.test(s)) {
        const l = mundo.avaliacoes.find((x) => Number(x.negociacaoId) === Number(p[p.length - 1]));
        if (l) l.estado = "gravada";
        return [{ affectedRows: l ? 1 : 0 }, null];
      }
      // As da d230.
      const rec = (id: unknown) => mundo.recomendacoes.find((r) => Number(r.negociacaoId) === Number(id));
      if (/^SELECT negociacaoId FROM recomendacoesNoFacebook WHERE negociacaoId = \?/.test(s)) {
        return [mundo.recomendacoes.filter((r) => Number(r.negociacaoId) === Number(p[0])), null];
      }
      if (/^SELECT negociacaoId, telefone, enviadoEm FROM recomendacoesNoFacebook WHERE estado = 'enviado' AND RIGHT/.test(s)) {
        return [mundo.recomendacoes.filter((r) => r.estado === "enviado" && String(r.telefone).endsWith(String(p[0]))), null];
      }
      if (/^INSERT IGNORE INTO recomendacoesNoFacebook/.test(s)) {
        if (rec(p[0])) return [{ affectedRows: 0 }, null];
        mundo.recomendacoes.push({ negociacaoId: p[0], pedidoId: p[1], telefone: p[2], estrelas: p[3], estado: p[4], via: p[5], enviadoEm: null, criadoEm: mundo.agora });
        return [{ affectedRows: 1 }, null];
      }
      if (/^UPDATE recomendacoesNoFacebook SET estado = 'enviado', enviadoEm = UTC_TIMESTAMP\(\) WHERE negociacaoId = \?/.test(s)) {
        const r = rec(p[0]);
        if (!r || (/AND estado = 'a_enviar'/.test(s) && r.estado !== "a_enviar")) return [{ affectedRows: 0 }, null];
        Object.assign(r, { estado: "enviado", enviadoEm: mundo.agora });
        return [{ affectedRows: 1 }, null];
      }
      if (/^UPDATE recomendacoesNoFacebook SET estado = 'a_enviar', enviadoEm = NULL/.test(s)) {
        Object.assign(rec(p[0]) ?? {}, { estado: "a_enviar", enviadoEm: null });
        return [{ affectedRows: 1 }, null];
      }
      if (/^UPDATE recomendacoesNoFacebook SET estado = 'desistido'/.test(s)) {
        Object.assign(rec(p[0]) ?? {}, { estado: "desistido" });
        return [{ affectedRows: 1 }, null];
      }
      if (/^DELETE FROM recomendacoesNoFacebook/.test(s)) {
        mundo.recomendacoes = mundo.recomendacoes.filter((r) => !(Number(r.negociacaoId) === Number(p[0]) && ["a_responder", "a_enviar"].includes(String(r.estado))));
        return [{ affectedRows: 1 }, null];
      }
      if (/^SELECT negociacaoId, pedidoId, telefone, criadoEm FROM recomendacoesNoFacebook WHERE estado = 'a_enviar'/.test(s)) {
        return [mundo.recomendacoes.filter((r) => r.estado === "a_enviar"), null];
      }
      if (/^SELECT COUNT\(\*\) AS n FROM recomendacoesNoFacebook/.test(s)) {
        return [[{ n: mundo.recomendacoes.filter((r) => r.estado === "enviado").length }], null];
      }
      throw new Error(`SQL inesperado no teste: ${s.slice(0, 90)}`);
    },
  };
  return {
    getPool: async () => pool,
    appendOrderHistory: async (pedidoId: number, h: { message: string }) => {
      mundo.historico.push({ pedidoId, message: h.message });
    },
    marcarConcluidoComoVisto: async () => undefined,
    avaliarProfissional: async () => true,
    podeOWhatsAppFalarCom: async () => true,
    mensagensDoNumeroWhatsApp: async () => [],
  };
});
vi.mock("./whatsapp-cloud", () => ({
  enviarTextoWhatsApp: async (para: string, texto: string) => {
    mundo.enviadas.push({ para, texto });
    return true;
  },
}));
vi.mock("./nao-contactar", () => ({ eParaNaoContactar: async () => false }));
vi.mock("./uma-mensagem-automatica-por-dia", () => ({ jaSaiuHojeUmaMensagemAutomatica: async () => mundo.jaSaiuHoje }));
vi.mock("./pedido-em-curso-na-base", () => ({ aEquipaNaConversa: async () => ({ respondidaHaSegundos: null, devolvidaHaSegundos: null }) }));

import {
  DIAS_ENTRE_PEDIDOS_AO_MESMO_CLIENTE,
  LINK_DAS_RECOMENDACOES_DO_FACEBOOK,
  NOTA_RECOMENDACAO_ENVIADA,
  mensagemDeRecomendacaoSozinha,
  podePedirARecomendacao,
  respostaANotaComORecomendar,
} from "./recomendacao-no-facebook";
import { correrAsRecomendacoesAEspera } from "./recomendacao-no-facebook-na-base";
import { OBRIGADA_PELA_NOTA } from "./avaliacao-pelo-whatsapp";
import { responderAAvaliacaoPeloWhatsApp } from "./avaliacao-pelo-whatsapp-na-base";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { horaDeFalarAoCliente } from "./assistente-interruptores";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

const LINK = "https://www.facebook.com/exemplo-da-clyon/reviews";
const AGORA = new Date("2026-12-09T11:00:00Z"); // quarta, 11h em Lisboa
const DOMINGO = new Date("2026-12-13T11:00:00Z");
const SEGUNDA_10H = new Date("2026-12-14T10:00:00Z");
const SEGUNDA_21H = new Date("2026-12-14T21:00:00Z");
const DIA = 86_400_000;
const TELEFONE = "351912345678";

function umPedidoDeAvaliacaoAberto(negociacaoId: number) {
  mundo.avaliacoes.push({
    negociacaoId,
    pedidoId: 700 + negociacaoId,
    telefone: TELEFONE,
    estado: "pedido",
    pedidoEm: new Date(AGORA.getTime() - 2 * 3_600_000),
    lembreteEm: null,
    notaPedidaEm: null,
    comentarioPendente: null,
  });
}

beforeEach(() => {
  mundo.agora = AGORA;
  mundo.avaliacoes.length = 0;
  mundo.recomendacoes = [];
  mundo.enviadas.length = 0;
  mundo.historico.length = 0;
  mundo.sqls.length = 0;
  mundo.jaSaiuHoje = false;
});

describe("d230 — as regras (puras)", () => {
  it("o link vem de UMA constante (d230b: a página de recomendações do Facebook) — e vazio nada sai", () => {
    expect(LINK_DAS_RECOMENDACOES_DO_FACEBOOK).toBe("https://www.facebook.com/61581848216126/reviews");
    expect(podePedirARecomendacao({ link: "", estrelas: 5, jaHaPedidoDesteTrabalho: false, ultimoPedidoAoNumeroEm: null }, AGORA)).toBe(false);
    expect(podePedirARecomendacao({ link: "facebook.com/sem-https", estrelas: 5, jaHaPedidoDesteTrabalho: false, ultimoPedidoAoNumeroEm: null }, AGORA)).toBe(false);
  });

  it("só com nota 4 ou 5; nunca 1 a 3", () => {
    const pede = (estrelas: number) => podePedirARecomendacao({ link: LINK, estrelas, jaHaPedidoDesteTrabalho: false, ultimoPedidoAoNumeroEm: null }, AGORA);
    expect([1, 2, 3, 4, 5].map(pede)).toEqual([false, false, false, true, true]);
  });

  it("uma só vez por trabalho, e nunca outra vez ao mesmo número nos 90 dias seguintes", () => {
    const base = { link: LINK, estrelas: 5 };
    expect(podePedirARecomendacao({ ...base, jaHaPedidoDesteTrabalho: true, ultimoPedidoAoNumeroEm: null }, AGORA)).toBe(false);
    expect(podePedirARecomendacao({ ...base, jaHaPedidoDesteTrabalho: false, ultimoPedidoAoNumeroEm: new Date(AGORA.getTime() - 30 * DIA) }, AGORA)).toBe(false);
    expect(
      podePedirARecomendacao({ ...base, jaHaPedidoDesteTrabalho: false, ultimoPedidoAoNumeroEm: new Date(AGORA.getTime() - (DIAS_ENTRE_PEDIDOS_AO_MESMO_CLIENTE + 1) * DIA) }, AGORA),
    ).toBe(true);
  });

  it("o texto: curto, PT-PT, «parceiros», sem pressão nem nada em troca, o link sozinho na última linha", () => {
    for (const t of [respostaANotaComORecomendar(OBRIGADA_PELA_NOTA, LINK), mensagemDeRecomendacaoSozinha(LINK)]) {
      const linhas = t.split("\n");
      expect(linhas.at(-1)).toBe(LINK);
      expect(t).toContain("parceiros");
      expect(t).toContain("sem compromisso");
      expect(t.length).toBeLessThan(400);
      expect(t).not.toMatch(/desconto|oferta|oferecemos|prémio|sorteio|ganhe|vale|assistente online|virtual|profissional/i);
    }
    expect(respostaANotaComORecomendar(OBRIGADA_PELA_NOTA, LINK).startsWith(OBRIGADA_PELA_NOTA)).toBe(true);
  });

  it("tem tradução fixa em inglês, francês e espanhol (o link passa tal e qual)", () => {
    for (const lingua of ["en", "fr", "es"] as const) {
      for (const t of [respostaANotaComORecomendar(OBRIGADA_PELA_NOTA, LINK), mensagemDeRecomendacaoSozinha(LINK)]) {
        const fixa = traducaoFixa(t, lingua);
        expect(fixa, `${lingua}: ${t}`).not.toBeNull();
        expect(fixa?.split("\n").at(-1)).toBe(LINK);
      }
    }
  });
});

describe("d230 — na resposta à nota", () => {
  it("sem link (a constante vazia): só o agradecimento de sempre, e nem se toca na tabela", async () => {
    umPedidoDeAvaliacaoAberto(41);
    expect(await responderAAvaliacaoPeloWhatsApp(TELEFONE, "5, gostei muito", AGORA, { podeFalar: true, linkDaRecomendacao: "" })).toBe(true);
    expect(mundo.enviadas.map((e) => e.texto)).toEqual([OBRIGADA_PELA_NOTA]);
    expect(mundo.sqls.some((s) => s.includes("recomendacoesNoFacebook"))).toBe(false);
  });

  it("nota 5 com link: o agradecimento e o pedido na mesma mensagem; fica «enviado» e a nota no histórico", async () => {
    umPedidoDeAvaliacaoAberto(41);
    expect(await responderAAvaliacaoPeloWhatsApp(TELEFONE, "5", AGORA, { podeFalar: true, linkDaRecomendacao: LINK })).toBe(true);
    expect(mundo.enviadas.map((e) => e.texto)).toEqual([respostaANotaComORecomendar(OBRIGADA_PELA_NOTA, LINK)]);
    expect(mundo.recomendacoes).toMatchObject([{ negociacaoId: 41, estado: "enviado", via: "resposta", estrelas: 5 }]);
    expect(mundo.historico).toContainEqual({ pedidoId: 741, message: NOTA_RECOMENDACAO_ENVIADA });
    expect(NOTA_RECOMENDACAO_ENVIADA).toBe("Pedido de recomendação no Facebook enviado (d230)");
  });

  it("nota 3: só o agradecimento, sem pedido nem linha", async () => {
    umPedidoDeAvaliacaoAberto(41);
    await responderAAvaliacaoPeloWhatsApp(TELEFONE, "3", AGORA, { podeFalar: true, linkDaRecomendacao: LINK });
    expect(mundo.enviadas.map((e) => e.texto)).toEqual([OBRIGADA_PELA_NOTA]);
    expect(mundo.recomendacoes).toEqual([]);
  });

  it("outro trabalho do mesmo número, dias depois, também com 5: já não se pede (90 dias)", async () => {
    umPedidoDeAvaliacaoAberto(41);
    await responderAAvaliacaoPeloWhatsApp(TELEFONE, "5", AGORA, { podeFalar: true, linkDaRecomendacao: LINK });
    mundo.enviadas.length = 0;
    const depois = new Date(AGORA.getTime() + 20 * DIA);
    mundo.agora = depois;
    mundo.avaliacoes.push({ ...mundo.avaliacoes[0], negociacaoId: 42, pedidoId: 742, estado: "pedido", pedidoEm: new Date(depois.getTime() - 3_600_000) });
    await responderAAvaliacaoPeloWhatsApp(TELEFONE, "4", depois, { podeFalar: true, linkDaRecomendacao: LINK });
    expect(mundo.enviadas.map((e) => e.texto)).toEqual([OBRIGADA_PELA_NOTA]);
    expect(mundo.recomendacoes.map((r) => r.negociacaoId)).toEqual([41]);
  });
});

describe("d230 — o que fica à espera (a conversa nas mãos de uma pessoa, ou a ferramenta do agente)", () => {
  it("sem a Vitória poder falar: nada sai na hora; fica «a_enviar» para a passagem do assistente", async () => {
    umPedidoDeAvaliacaoAberto(41);
    await responderAAvaliacaoPeloWhatsApp(TELEFONE, "5", AGORA, { podeFalar: false, linkDaRecomendacao: LINK });
    expect(mundo.enviadas).toEqual([]);
    expect(mundo.recomendacoes).toMatchObject([{ negociacaoId: 41, estado: "a_enviar", via: "rotina" }]);
  });

  it("a passagem: ao domingo e depois das 20h não sai; segunda às 10h sai, uma vez", async () => {
    mundo.agora = new Date("2026-12-12T18:00:00Z");
    mundo.recomendacoes.push({ negociacaoId: 41, pedidoId: 741, telefone: TELEFONE, estrelas: 5, estado: "a_enviar", via: "rotina", enviadoEm: null, criadoEm: mundo.agora });
    const passar = (quando: Date) => {
      mundo.agora = quando;
      return correrAsRecomendacoesAEspera(quando, { podeFalar: true, horaDeFalarAoCliente: horaDeFalarAoCliente(quando), link: LINK });
    };
    expect((await passar(DOMINGO)).enviadas).toBe(0);
    expect((await passar(SEGUNDA_21H)).enviadas).toBe(0);
    expect(mundo.enviadas).toEqual([]);
    const r = await passar(SEGUNDA_10H);
    expect(r.enviadas).toBe(1);
    expect(r.aoTodo).toBe(1);
    expect(mundo.enviadas).toEqual([{ para: TELEFONE, texto: mensagemDeRecomendacaoSozinha(LINK) }]);
    expect(mundo.historico).toContainEqual({ pedidoId: 741, message: NOTA_RECOMENDACAO_ENVIADA });
    expect((await passar(new Date(SEGUNDA_10H.getTime() + 600_000))).enviadas).toBe(0);
    expect(mundo.enviadas).toHaveLength(1);
  });

  it("a passagem respeita a uma mensagem automática por dia", async () => {
    mundo.recomendacoes.push({ negociacaoId: 41, pedidoId: 741, telefone: TELEFONE, estrelas: 5, estado: "a_enviar", via: "rotina", enviadoEm: null, criadoEm: AGORA });
    mundo.jaSaiuHoje = true;
    expect((await correrAsRecomendacoesAEspera(AGORA, { podeFalar: true, horaDeFalarAoCliente: true, link: LINK })).enviadas).toBe(0);
    expect(mundo.enviadas).toEqual([]);
    expect(mundo.recomendacoes[0].estado).toBe("a_enviar");
  });

  it("à espera há mais de 3 dias: desiste, sem enviar", async () => {
    mundo.recomendacoes.push({ negociacaoId: 41, pedidoId: 741, telefone: TELEFONE, estrelas: 5, estado: "a_enviar", via: "rotina", enviadoEm: null, criadoEm: new Date(AGORA.getTime() - 4 * DIA) });
    const r = await correrAsRecomendacoesAEspera(AGORA, { podeFalar: true, horaDeFalarAoCliente: true, link: LINK });
    expect(r).toMatchObject({ enviadas: 0, desistidas: 1 });
    expect(mundo.enviadas).toEqual([]);
  });

  it("sem link, a passagem nem toca na base", async () => {
    const r = await correrAsRecomendacoesAEspera(AGORA, { podeFalar: true, horaDeFalarAoCliente: true, link: "" });
    expect(r).toEqual({ enviadas: 0, desistidas: 0, aoTodo: null, linhas: [] });
    expect(mundo.sqls).toEqual([]);
  });
});

describe("d230 — no código", () => {
  it("o link vem só da constante: nenhum endereço do Facebook escrito no resto do código", () => {
    for (const f of ["./recomendacao-no-facebook-na-base.ts", "./avaliacao-pelo-whatsapp-na-base.ts"]) {
      expect(semComentarios(ler(f))).not.toMatch(/facebook\.com|fb\.me/i);
    }
    // d230b: o único endereço é o da constante.
    const daConstante = semComentarios(ler("./recomendacao-no-facebook.ts")).match(/facebook\.com/gi) ?? [];
    expect(daConstante.length).toBe(1);
  });

  it("a ferramenta do agente guarda o pedido para a passagem (nunca o envia ela)", () => {
    const s = semComentarios(ler("./avaliacao-pelo-whatsapp-na-base.ts"));
    const g = s.slice(s.indexOf("export async function gravarAvaliacaoDoAgente("), s.indexOf("export type ResumoDasAvaliacoes"));
    expect(g).toContain("reservarARecomendacao(");
    expect(g).toContain('via: "rotina"');
  });

  it("o que sai na passagem conta para a regra de uma mensagem automática por dia", () => {
    expect(ler("./uma-mensagem-automatica-por-dia.ts")).toContain('tabela: "recomendacoesNoFacebook"');
  });

  it("a passagem do assistente corre-a e conta-a na actividade", () => {
    expect(semComentarios(ler("./avaliacao-pelo-whatsapp-na-base.ts"))).toContain("correrAsRecomendacoesAEspera(");
    expect(ler("../app/api/cron/assistente/route.ts")).toContain("pedido(s) de recomendação no Facebook");
  });
});
