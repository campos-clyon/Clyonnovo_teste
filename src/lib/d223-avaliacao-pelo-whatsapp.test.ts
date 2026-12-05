/**
 * d223 (05-12-2026) — O PEDIDO DE AVALIAÇÃO PELO WHATSAPP, A TODOS, E A
 * RESPOSTA GRAVADA SEMPRE. Ver `avaliacao-pelo-whatsapp.ts`.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ── A base e o WhatsApp fingidos, para a conversa (o ponto 4 da ordem) ──────
type Linha = Record<string, unknown>;
const mundo = vi.hoisted(() => ({
  linhas: [] as Array<Record<string, unknown>>,
  avaliacoes: [] as Array<{ negociacaoId: number; estrelas: number; comentario: string | null; origem: string; comoDisse?: string | null }>,
  vistos: [] as number[],
  enviadas: [] as string[],
  comentarios: [] as Array<{ negociacaoId: number; comentario: string }>,
}));

vi.mock("./db", () => {
  const pool = {
    execute: async (sql: string, p: unknown[] = []) => {
      const s = sql.replace(/\s+/g, " ");
      if (/^CREATE TABLE/i.test(s.trim())) return [{}, null];
      if (/SELECT \* FROM avaliacoesPeloWhatsApp WHERE estado IN \('pedido', 'nota_pedida'\) AND RIGHT/.test(s)) {
        const nove = String(p[0]);
        return [mundo.linhas.filter((l) => ["pedido", "nota_pedida"].includes(String(l.estado)) && String(l.telefone).endsWith(nove)), null];
      }
      const id = Number(p[p.length - 1]);
      const linha = mundo.linhas.find((l) => Number(l.negociacaoId) === id);
      if (/UPDATE avaliacoesPeloWhatsApp SET estado = 'nota_pedida'/.test(s)) {
        if (!linha || linha.estado !== "pedido") return [{ affectedRows: 0 }, null];
        Object.assign(linha, { estado: "nota_pedida", notaPedidaEm: new Date(), comentarioPendente: p[0] });
        return [{ affectedRows: 1 }, null];
      }
      if (/UPDATE avaliacoesPeloWhatsApp SET estado = 'comentario'/.test(s)) {
        if (!linha) return [{ affectedRows: 0 }, null];
        Object.assign(linha, { estado: "comentario", comentarioPendente: p[0] });
        return [{ affectedRows: 1 }, null];
      }
      if (/UPDATE avaliacoesPeloWhatsApp SET estado = 'gravada'/.test(s)) {
        if (linha) Object.assign(linha, { estado: "gravada", comentarioPendente: null });
        return [{ affectedRows: linha ? 1 : 0 }, null];
      }
      if (/UPDATE negociacoes SET comentario/.test(s)) {
        mundo.comentarios.push({ negociacaoId: Number(p[1]), comentario: String(p[0]) });
        return [{ affectedRows: 1 }, null];
      }
      throw new Error(`SQL inesperado no teste: ${s.slice(0, 80)}`);
    },
  };
  return {
    getPool: async () => pool,
    appendOrderHistory: async () => undefined,
    marcarConcluidoComoVisto: async (id: number) => {
      mundo.vistos.push(id);
    },
    avaliarProfissional: async (
      negociacaoId: number,
      _pedidoId: number,
      estrelas: number,
      comentario: string | null,
      quem: { origem: string; comoDisse?: string | null },
    ) => {
      mundo.avaliacoes.push({ negociacaoId, estrelas, comentario, origem: quem.origem, comoDisse: quem.comoDisse });
      return true;
    },
  };
});
vi.mock("./whatsapp-cloud", () => ({
  enviarTextoWhatsApp: async (_para: string, texto: string) => {
    mundo.enviadas.push(texto);
    return true;
  },
}));

import {
  AVALIACAO_PELO_WHATSAPP_DESDE,
  OBRIGADA_PELA_NOTA,
  OBRIGADA_PELO_COMENTARIO,
  PERGUNTA_SO_A_NOTA,
  decidirARespostaAAvaliacao,
  eRespostaAAvaliacao,
  notaNaRespostaAAvaliacao,
  oQueFazerAoPedidoAberto,
  podePedirAgora,
  respostaAntigaAAvaliacao,
  textoDoLembreteDaAvaliacao,
  textoDoPedidoDeAvaliacao,
} from "./avaliacao-pelo-whatsapp";
import { mesmoNumero, responderAAvaliacaoPeloWhatsApp } from "./avaliacao-pelo-whatsapp-na-base";
import { ePerguntaDoPosTrabalho } from "./pos-trabalho";
import { diaEmLisboa } from "./hora-de-lisboa";
import { afirmaUmaAvaliacaoQueNaoSeGravou } from "./vitoria-agente/guarda";
import { correrFerramenta, estadoNovo, FERRAMENTAS_DA_VITORIA, type DependenciasDasFerramentas } from "./vitoria-agente/ferramentas";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const AGORA = new Date("2026-12-09T11:00:00Z"); // quarta, 11h em Lisboa
const horas = (h: number) => new Date(AGORA.getTime() - h * 3_600_000);
const TELEFONE = "351912345678";

function umPedidoAberto(negociacaoId = 41) {
  mundo.linhas.push({
    negociacaoId,
    pedidoId: 700 + negociacaoId,
    telefone: TELEFONE,
    estado: "pedido",
    pedidoEm: horas(2),
    lembreteEm: null,
    notaPedidaEm: null,
    comentarioPendente: null,
  });
}

beforeEach(() => {
  mundo.linhas.length = 0;
  mundo.avaliacoes.length = 0;
  mundo.vistos.length = 0;
  mundo.enviadas.length = 0;
  mundo.comentarios.length = 0;
});

describe("d223 — a conversa: a resposta grava-se sempre", () => {
  it("pedido → «5, gostei muito» → avaliação gravada (5, as palavras dele, origem whatsapp) e o «por ver» fechado", async () => {
    umPedidoAberto();
    const tratou = await responderAAvaliacaoPeloWhatsApp(TELEFONE, "5, gostei muito", AGORA, { podeFalar: true });
    expect(tratou).toBe(true);
    expect(mundo.avaliacoes).toEqual([
      { negociacaoId: 41, estrelas: 5, comentario: "5, gostei muito", origem: "whatsapp", comoDisse: "Por WhatsApp a 09/12" },
    ]);
    expect(mundo.vistos).toEqual([741]);
    expect(mundo.enviadas).toEqual([OBRIGADA_PELA_NOTA]);
  });

  it("«correu bem» → pergunta só a nota → «4» → gravada com o comentário dele, tal e qual", async () => {
    umPedidoAberto();
    expect(await responderAAvaliacaoPeloWhatsApp(TELEFONE, "correu bem", AGORA, { podeFalar: true })).toBe(true);
    expect(mundo.enviadas).toEqual([PERGUNTA_SO_A_NOTA]);
    expect(mundo.avaliacoes).toEqual([]);
    expect(mundo.vistos).toEqual([]);

    expect(await responderAAvaliacaoPeloWhatsApp(TELEFONE, "4", AGORA, { podeFalar: true })).toBe(true);
    expect(mundo.avaliacoes).toEqual([
      { negociacaoId: 41, estrelas: 4, comentario: "correu bem", origem: "whatsapp", comoDisse: "Por WhatsApp a 09/12" },
    ]);
    expect(mundo.vistos).toEqual([741]);
    expect(mundo.enviadas.at(-1)).toBe(OBRIGADA_PELA_NOTA);
  });

  it("texto sem número, e outra vez sem número depois de perguntar → fica só o comentário (sem estrelas) e fecha", async () => {
    umPedidoAberto();
    await responderAAvaliacaoPeloWhatsApp(TELEFONE, "Foram rápidos", AGORA, { podeFalar: true });
    await responderAAvaliacaoPeloWhatsApp(TELEFONE, "Muito simpáticos, recomendo", AGORA, { podeFalar: true });
    expect(mundo.avaliacoes).toEqual([]);
    expect(mundo.comentarios).toEqual([{ negociacaoId: 41, comentario: "Foram rápidos\nMuito simpáticos, recomendo" }]);
    expect(mundo.vistos).toEqual([741]);
    expect(mundo.enviadas).toEqual([PERGUNTA_SO_A_NOTA, OBRIGADA_PELO_COMENTARIO]);
  });

  it("uma pergunta do cliente não é uma resposta: não grava nada e segue a Vitória de sempre", async () => {
    umPedidoAberto();
    expect(await responderAAvaliacaoPeloWhatsApp(TELEFONE, "Quando chega a fatura?", AGORA, { podeFalar: true })).toBe(false);
    expect(mundo.avaliacoes).toEqual([]);
    expect(mundo.enviadas).toEqual([]);
  });

  it("sem pedido aberto deste número, não toca em nada", async () => {
    expect(await responderAAvaliacaoPeloWhatsApp(TELEFONE, "5", AGORA, { podeFalar: true })).toBe(false);
    expect(mundo.avaliacoes).toEqual([]);
  });

  it("numa conversa de uma pessoa da equipa: grava a nota em silêncio e não responde", async () => {
    umPedidoAberto();
    expect(await responderAAvaliacaoPeloWhatsApp(TELEFONE, "5 estrelas", AGORA, { podeFalar: false })).toBe(false);
    expect(mundo.avaliacoes).toHaveLength(1);
    expect(mundo.enviadas).toEqual([]);
  });

  it("depois de 7 dias já não se aceita (fecha «sem resposta» na rotina)", async () => {
    umPedidoAberto();
    mundo.linhas[0].pedidoEm = new Date(AGORA.getTime() - 8 * 86_400_000);
    expect(await responderAAvaliacaoPeloWhatsApp(TELEFONE, "5", AGORA, { podeFalar: true })).toBe(false);
  });
});

describe("d223 — a nota é a que o cliente escreveu", () => {
  it.each([
    ["5", 5],
    ["5, gostei muito", 5],
    ["4 - correu bem", 4],
    ["Gostei muito, 5", 5],
    ["Dou um 4", 4],
    ["nota 3", 3],
    ["⭐⭐⭐⭐⭐", 5],
    ["Nota máxima!", 5],
    ["Boa tarde\n5", 5],
  ])("«%s» → %s", (texto, nota) => {
    expect(notaNaRespostaAAvaliacao(texto)).toBe(nota);
  });

  it.each(["Correu otimamente!", "Chegaram às 5", "Custou 1.5", "Entre 3 e 4", "Foram 2 pessoas e correu bem"])("«%s» → sem nota", (texto) => {
    expect(notaNaRespostaAAvaliacao(texto)).toBeNull();
  });

  it("cumprimentos e perguntas não são respostas; o resto é", () => {
    expect(eRespostaAAvaliacao("Boa tarde")).toBe(false);
    expect(eRespostaAAvaliacao("Obrigado!")).toBe(false);
    expect(eRespostaAAvaliacao("Já pagaram?")).toBe(false);
    expect(eRespostaAAvaliacao("Boa tarde\nCorreu tudo bem")).toBe(true);
    expect(eRespostaAAvaliacao("O serviço correu muito bem")).toBe(true);
  });

  it("decidir: nunca inventa a nota, nunca reescreve as palavras", () => {
    expect(decidirARespostaAAvaliacao({ notaJaPedida: false, comentarioPendente: null }, "Correu otimamente! Recomendo 🙏")).toEqual({
      tipo: "pedir_nota",
      comentarioPendente: "Correu otimamente! Recomendo 🙏",
    });
    expect(decidirARespostaAAvaliacao({ notaJaPedida: true, comentarioPendente: "Correu bem" }, "5")).toEqual({
      tipo: "gravar",
      estrelas: 5,
      comentario: "Correu bem",
    });
    expect(decidirARespostaAAvaliacao({ notaJaPedida: false, comentarioPendente: null }, "5")).toEqual({ tipo: "gravar", estrelas: 5, comentario: null });
  });
});

describe("d223 — o pedido: a mesma pergunta a todos, um por trabalho, um lembrete", () => {
  const t = { nomeDoCliente: "Ana Silva", parceiro: "Recolhas Exemplo" };

  it("o texto: «de 1 a 5», reconhecido como pergunta de pós-trabalho, sem «profissional», igual para todos (d39)", () => {
    const pedido = textoDoPedidoDeAvaliacao(t, AGORA);
    expect(pedido).toContain("de 1 a 5");
    expect(pedido).toContain("Recolhas Exemplo");
    expect(ePerguntaDoPosTrabalho(pedido)).toBe(true);
    expect(ePerguntaDoPosTrabalho(textoDoLembreteDaAvaliacao(t, AGORA))).toBe(true);
    expect(pedido).not.toMatch(/profissiona/i);
    // A função não recebe nada sobre como correu: não há como convidar só quem ficou contente.
    expect(textoDoPedidoDeAvaliacao.length).toBe(2);
  });

  const base = {
    negociacaoId: 1,
    pedidoId: 2,
    confirmadoEm: horas(30),
    avaliadoEm: null,
    agradecimentoEm: null as Date | null,
    semAgradecimento: true,
  };

  it("Trabalhos CLYON e valor único: pede-se logo (não há agradecimento); nunca a um trabalho com nota", () => {
    expect(podePedirAgora(base, AGORA, diaEmLisboa)).toBe(true);
    expect(podePedirAgora({ ...base, avaliadoEm: horas(1) }, AGORA, diaEmLisboa)).toBe(false);
  });

  it("os da Mesa: depois do agradecimento, num dia antes (d186); sem agradecimento ao fim de 2 dias, na mesma", () => {
    const mesa = { ...base, semAgradecimento: false };
    expect(podePedirAgora({ ...mesa, agradecimentoEm: horas(1) }, AGORA, diaEmLisboa)).toBe(false);
    expect(podePedirAgora({ ...mesa, agradecimentoEm: horas(25) }, AGORA, diaEmLisboa)).toBe(true);
    expect(podePedirAgora({ ...mesa, agradecimentoEm: null }, AGORA, diaEmLisboa)).toBe(false);
    expect(podePedirAgora({ ...mesa, agradecimentoEm: null, confirmadoEm: horas(49) }, AGORA, diaEmLisboa)).toBe(true);
  });

  it("os de antes da d223 não recebem nada sozinhos (o envio em atraso é do dono)", () => {
    const antes = new Date(AVALIACAO_PELO_WHATSAPP_DESDE.getTime() - 60_000);
    expect(podePedirAgora({ ...base, confirmadoEm: antes }, new Date(antes.getTime() + 3 * 86_400_000), diaEmLisboa)).toBe(false);
  });

  it("um lembrete ao 3.º dia, só a quem não disse nada; ao 7.º, fecha sem resposta", () => {
    const dia = (d: number) => new Date(AGORA.getTime() - d * 86_400_000);
    expect(oQueFazerAoPedidoAberto({ estado: "pedido", pedidoEm: dia(2), lembreteEm: null }, AGORA)).toBeNull();
    expect(oQueFazerAoPedidoAberto({ estado: "pedido", pedidoEm: dia(3), lembreteEm: null }, AGORA)).toBe("lembrar");
    expect(oQueFazerAoPedidoAberto({ estado: "pedido", pedidoEm: dia(4), lembreteEm: dia(1) }, AGORA)).toBeNull();
    expect(oQueFazerAoPedidoAberto({ estado: "nota_pedida", pedidoEm: dia(4), lembreteEm: null }, AGORA)).toBeNull();
    expect(oQueFazerAoPedidoAberto({ estado: "pedido", pedidoEm: dia(7), lembreteEm: dia(4) }, AGORA)).toBe("fechar_sem_resposta");
    expect(oQueFazerAoPedidoAberto({ estado: "gravada", pedidoEm: dia(9), lembreteEm: null }, AGORA)).toBeNull();
  });

  it("os números: português com ou sem 351, e estrangeiros inteiros", () => {
    expect(mesmoNumero("912345678", "351912345678")).toBe(true);
    expect(mesmoNumero("+33 6 12 34 56 78", "33612345678")).toBe(true);
    expect(mesmoNumero("33612345678", "351612345678")).toBe(false);
  });
});

describe("d223 — as respostas antigas que ficaram por gravar", () => {
  const m = (direccao: "in" | "out", texto: string, h: number) => ({ direccao, texto, em: horas(h) });

  it("a resposta à pergunta (da Vitória ou à mão), tal e qual, sem os cumprimentos nem as perguntas", () => {
    const r = respostaAntigaAAvaliacao(
      [
        m("out", "Bom dia. Uma última coisa e não volto a incomodar: como é que correu o trabalho?", 50),
        m("in", "Boa tarde", 49),
        m("in", "Correu tudo bem", 49),
        m("in", "Já posso pedir a fatura?", 48),
        m("in", "Foram rápidos e eficientes", 48),
      ],
      null,
    );
    expect(r).toMatchObject({ texto: "Correu tudo bem\nForam rápidos e eficientes", estrelas: null });
  });

  it("sem pergunta de avaliação na conversa, nada", () => {
    expect(respostaAntigaAAvaliacao([m("out", "Está tudo fechado. Obrigada!", 5), m("in", "Obrigado, correu bem", 4)], null)).toBeNull();
  });
});

describe("d223 — a Vitória agente: gravar_avaliacao e a guarda", () => {
  it("a ferramenta existe, strict, no fim (a cache)", () => {
    const f = FERRAMENTAS_DA_VITORIA.at(-1);
    expect(f?.name).toBe("gravar_avaliacao");
    expect(f?.strict).toBe(true);
  });

  const deps = (gravar?: DependenciasDasFerramentas["gravarAvaliacao"]): DependenciasDasFerramentas => ({
    telefone: TELEFONE,
    agora: AGORA,
    pedidosDoTelefone: async () => [712],
    lerPedido: async (id) => ({ id, status: "concluido" }) as never,
    lerConversa: async () => [],
    propostasDoPedido: async () => "",
    oQueOSiteSabe: () => "",
    aoVivo: true,
    gravarAvaliacao: gravar,
  });

  it("a sério: grava pela base e marca a volta; a resposta pode então dizer que ficou registada", async () => {
    const chamadas: Array<[number, number | null]> = [];
    const e = estadoNovo();
    const r = await correrFerramenta(
      "gravar_avaliacao",
      { pedido: 712, nota: 5 },
      deps(async (id, nota) => {
        chamadas.push([id, nota]);
        return { gravada: true };
      }),
      e,
    );
    expect(chamadas).toEqual([[712, 5]]);
    expect(r.resultado.gravada).toBe(true);
    expect(e.avaliacaoGravada).toBe(true);
    const ok = await correrFerramenta("propor_resposta", { texto: "Obrigada! A sua avaliação ficou registada." }, deps(), e);
    expect(ok.resultado.aceite).toBe(true);
  });

  it("nota 0 = sem número: a nota vai vazia (nunca deduzida)", async () => {
    const chamadas: Array<number | null> = [];
    await correrFerramenta("gravar_avaliacao", { pedido: 712, nota: 0 }, deps(async (_id, nota) => (chamadas.push(nota), { gravada: true, soComentario: true })), estadoNovo());
    expect(chamadas).toEqual([null]);
  });

  it("«registei a sua avaliação» sem a ferramenta ter gravado → a guarda recusa", async () => {
    expect(afirmaUmaAvaliacaoQueNaoSeGravou("Obrigada! Registei a sua avaliação.", false)).not.toBeNull();
    expect(afirmaUmaAvaliacaoQueNaoSeGravou("A sua avaliação ficou registada.", false)).not.toBeNull();
    expect(afirmaUmaAvaliacaoQueNaoSeGravou("A sua avaliação ficou registada.", true)).toBeNull();
    expect(afirmaUmaAvaliacaoQueNaoSeGravou("Obrigada pela resposta!", false)).toBeNull();
    const r = await correrFerramenta("propor_resposta", { texto: "Obrigada, registei a sua nota!" }, deps(), estadoNovo());
    expect(r.resultado.aceite).toBe(false);
  });

  it("o aviso ao modelo manda usá-la sempre", () => {
    const aviso = ler("./vitoria-agente/aviso-ao-modelo.ts");
    expect(aviso).toContain("chama SEMPRE gravar_avaliacao");
  });
});

describe("d223 — os caminhos (lidos do código)", () => {
  const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

  it("a ponte grava a resposta ANTES do agente e das regras", () => {
    const s = semComentarios(ler("../app/api/whatsapp/ponte/route.ts"));
    const a = s.indexOf("responderAAvaliacaoPeloWhatsApp(");
    const b = s.indexOf("responderAoClienteAoVivo(telefone");
    expect(a).toBeGreaterThan(-1);
    expect(a).toBeLessThan(b);
  });

  it("as regras (o webhook da Meta) também", () => {
    const s = semComentarios(ler("./whatsapp-negociacao.ts"));
    const corpo = s.slice(s.indexOf("export async function tratarMensagemDoCliente("));
    expect(corpo.indexOf("responderAAvaliacaoPeloWhatsApp(")).toBeGreaterThan(-1);
    expect(corpo.indexOf("responderAAvaliacaoPeloWhatsApp(")).toBeLessThan(corpo.indexOf("podeOWhatsAppFalarCom(telefone)"));
  });

  it("a rotina corre na passagem do assistente, e o pedido antigo já não sai", () => {
    expect(semComentarios(ler("../app/api/cron/assistente/route.ts"))).toContain("correrOsPedidosDeAvaliacao(");
    expect(ler("./assistente-automatico.ts")).toContain('if (n.especie === "avaliacao") continue;');
  });

  it("todos os trabalhos feitos: sem excluir Trabalhos CLYON, valor único, email nem estrangeiros; sem exigir o «pago»", () => {
    const s = semComentarios(ler("./avaliacao-pelo-whatsapp-na-base.ts"));
    const q = s.slice(s.indexOf("async function trabalhosPorPedir("), s.indexOf("const DIAS_DAS_RESPOSTAS_ANTIGAS"));
    expect(q).toContain("n.confirmadoEm IS NOT NULL");
    expect(q).toContain("n.avaliadoEm IS NULL");
    expect(q).not.toMatch(/valorFixoClyon IS NULL|valorUnicoCliente IS NULL|contactEmail|pagoEm/);
    // Um só pedido por trabalho: a chave é o trabalho, reservado antes de enviar.
    expect(s).toContain("negociacaoId       INT UNSIGNED NOT NULL PRIMARY KEY");
    expect(s).toContain("INSERT IGNORE INTO avaliacoesPeloWhatsApp");
  });

  it("conta para a regra de uma mensagem automática por dia", () => {
    expect(ler("./uma-mensagem-automatica-por-dia.ts")).toContain('tabela: "avaliacoesPeloWhatsApp"');
  });
});
