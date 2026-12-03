import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  mensagemAoCliente,
  mensagemAoParceiro,
  naLinguaDoCliente,
  notificacaoAoCliente,
  porqueAoCliente,
  quandoSaiAoCliente,
  saiAgora,
  tituloDoCancelamento,
} from "./avisos-do-cancelamento";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";

/**
 * d203 (dono, 03-12-2026): «Sempre que algum pedido seja cancelado, não importa
 * onde seja cancelado, deve ser enviada a mensagem de cancelamento tanto para o
 * cliente quanto para o profissional, e a notificação no aplicativo […]. Sempre,
 * sempre, sempre.»
 *
 * Uma função única (`avisarTodosDoCancelamento`), chamada por `fimDoPedido` — e
 * este teste falha se algum caminho puser um pedido em «cancelado» por fora.
 * Dados inventados: nenhum nome nem contacto de ninguém.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

function ficheiros(pasta: string): string[] {
  const out: string[] = [];
  const raiz = join(process.cwd(), pasta);
  let nomes: string[] = [];
  try {
    nomes = readdirSync(raiz);
  } catch {
    return out;
  }
  for (const n of nomes) {
    if (n === "node_modules" || n.startsWith(".")) continue;
    const p = join(raiz, n);
    if (statSync(p).isDirectory()) out.push(...ficheiros(join(pasta, n)));
    else if (/\.(ts|tsx|js|mjs)$/.test(n) && !/\.test\.(ts|tsx)$/.test(n)) out.push(join(pasta, n));
  }
  return out;
}

/** A função que contém a posição `i` (a última declaração antes dela). */
function funcaoEm(fonte: string, i: number): string {
  const antes = fonte.slice(0, i);
  const todas = [...antes.matchAll(/(?:export\s+)?(?:async\s+)?function\s+(\w+)/g)];
  return todas.length ? todas[todas.length - 1][1] : "(topo)";
}

function corpoDaFuncao(fonte: string, nome: string): string {
  const i = fonte.search(new RegExp(`export async function ${nome}\\(`));
  expect(i, nome).toBeGreaterThan(-1);
  const j = fonte.indexOf("\nexport ", i + 10);
  return fonte.slice(i, j > -1 ? j : undefined);
}

/*
 * As escritas de `status = ?` (ou de uma expressão) no pedido que se conhecem,
 * e o que gravam. Uma nova chumba aqui até alguém confirmar que não grava
 * «cancelado» — ou que passa por `fimDoPedido`.
 */
const ESTADO_POR_PARAMETRO = new Set([
  "src/lib/db.ts:reabrirPedidoCancelado", // volta ao estado de antes (nunca cancelado)
  "src/lib/db.ts:restaurarPedidoArrumado", // volta a atribuído / sem assistente
  "src/lib/db.ts:sairDoPrecisaInfo", // volta do «precisa de informação»
  "src/lib/db.ts:assignSimulatorOrder", // a atribuição a um assistente
  "src/lib/desfazer-concluido-na-base.ts:desfazerConcluido", // sai de concluído para um estado aberto
  "src/lib/resposta-ao-que-falta-na-base.ts:oPedidoFicouCompleto", // sai do «precisa de informação»
]);

describe("d203 — nenhum caminho cancela sem passar pela função única", () => {
  const todos = ["src", "ponte-whatsapp", "app-pro/src", "app-cliente/src"].flatMap(ficheiros).map((f) => f.replace(/\\/g, "/"));

  it("a procura encontra o código (sanidade)", () => {
    expect(todos.length).toBeGreaterThan(500);
    expect(todos).toContain("src/lib/db.ts");
  });

  const escritas: Array<{ ficheiro: string; funcao: string; valor: string }> = [];
  for (const f of todos) {
    const fonte = ler(f);
    for (const m of fonte.matchAll(/UPDATE\s+simulatorOrders\s+SET([\s\S]{0,600}?)(?:\bWHERE\b|[`"]\s*[,)])/g)) {
      const sets = m[1];
      const st = /(?:^|[\s,])status\s*=\s*([^,\s]+)/.exec(sets);
      if (!st) continue;
      escritas.push({ ficheiro: f, funcao: funcaoEm(fonte, m.index ?? 0), valor: st[1] });
    }
  }

  it("só duas escritas literais de «cancelado» no pedido, ambas seguidas de fimDoPedido", () => {
    const cancelam = escritas.filter((e) => /cancel/.test(e.valor));
    expect(cancelam.map((e) => `${e.ficheiro}:${e.funcao}`).sort()).toEqual([
      "src/lib/db.ts:cancelarOrcamentoPeloCliente",
      "src/lib/db.ts:cancelarPedido",
    ]);
    const db = ler("src/lib/db.ts");
    expect(semComentarios(corpoDaFuncao(db, "cancelarPedido"))).toMatch(/fimDoPedido\(pedidoId, \{\s*fim: "cancelado"/);
    expect(semComentarios(corpoDaFuncao(db, "cancelarOrcamentoPeloCliente"))).toMatch(/fimDoPedido\(order\.id, \{ fim: "cancelado"/);
  });

  it("toda a escrita do estado por parâmetro está na lista conhecida", () => {
    const porParametro = escritas.filter((e) => !/^'[a-z_]+'$/.test(e.valor));
    for (const e of porParametro) {
      expect(ESTADO_POR_PARAMETRO, `${e.ficheiro}:${e.funcao} grava o estado por parâmetro — passa por fimDoPedido?`).toContain(
        `${e.ficheiro}:${e.funcao}`,
      );
    }
  });

  it("updateSimulatorOrder: a passagem a «cancelado» chama fimDoPedido com o fim cancelado", () => {
    const corpo = semComentarios(corpoDaFuncao(ler("src/lib/db.ts"), "updateSimulatorOrder"));
    expect(corpo).toMatch(/fimNaBase\.fimDoPedido\(id, \{\s*fim: data\.status === "cancelado" \? "cancelado" : "arquivado"/);
  });

  it("fimDoPedido chama avisarTodosDoCancelamento num cancelamento — e é o único sítio que a chama", () => {
    const fim = semComentarios(ler("src/lib/fim-do-pedido-na-base.ts"));
    expect(fim).toMatch(/if \(o\.fim === "cancelado" && o\.avisar !== false\)[\s\S]{0,200}avisarTodosDoCancelamento\(pedidoId/);
    const chamam = todos.filter((f) => f !== "src/lib/avisos-do-cancelamento-na-base.ts" && /avisarTodosDoCancelamento\(/.test(semComentarios(ler(f))));
    expect(chamam).toEqual(["src/lib/fim-do-pedido-na-base.ts"]);
  });

  it("os avisos antigos do cancelamento já não mandam nada por fora (sem duplicados)", () => {
    const antigo = semComentarios(ler("src/lib/avisar-cancelamento.ts"));
    expect(antigo).toMatch(/if \(fim === "cancelado"\) return;/);
    const db = semComentarios(corpoDaFuncao(ler("src/lib/db.ts"), "updateSimulatorOrder"));
    expect(db).toMatch(/if \(newStatus === "cancelado"\) return;/);
    expect(semComentarios(ler("src/lib/avisar-trabalho-clyon.ts"))).toMatch(/if \(q\.eraDele\) continue;/);
  });

  it("quem já confirma ao cliente diz-o, e quem cancela a pedido do cliente diz que foi ele", () => {
    expect(ler("src/lib/cancelar-pelo-cliente-na-base.ts")).toMatch(/cancelarPedido\(pedidoId, \{ motivo, porQuem: "cliente",[^}]*clienteJaAvisado: true \}\)/);
    expect(ler("src/lib/cancelar-pelo-lembrete.ts")).toMatch(/cancelarPedido\(pedidoId, \{ motivo: MOTIVO, porQuem: "cliente",[^}]*clienteJaAvisado: true \}\)/);
    expect(ler("src/app/api/admin/pedidos/[id]/fora-da-zona/route.ts")).toMatch(/clienteJaAvisado: true/);
    expect(ler("src/lib/agir-como-cliente.ts")).toMatch(/porQuem: "cliente" \}\)/);
    expect(ler("src/app/api/admin/negociacoes/cancelar/route.ts")).toMatch(/chaveDoMotivo: motivoDoFecho\.motivo/);
  });

  it("a fila tem rotina no vercel.json e na lista do painel", () => {
    const crons = (JSON.parse(ler("vercel.json")) as { crons: Array<{ path: string }> }).crons.map((c) => c.path);
    expect(crons).toContain("/api/cron/fila-dos-cancelamentos");
    expect(ler("src/lib/rotinas.ts")).toContain('nome: "fila-dos-cancelamentos"');
  });

  it("o «Arquivar» por falta de resposta (d62/d201) não é cancelar: continua «arquivado»", () => {
    expect(ler("src/lib/arquivar-sem-resposta.ts")).toMatch(/status: "arquivado"/);
    expect(ler("src/lib/validade-do-orcamento-na-base.ts")).toMatch(/updateSimulatorOrder\(pedidoId, \{ status: "arquivado" \}/);
  });
});

describe("d203 — os textos (puros)", () => {
  it("ao cliente, quando a CLYON cancela: o número, o porquê que se pode dizer, e sem custo se nada foi pago", () => {
    const t = mensagemAoCliente({ pedidoId: 901, porQuem: "clyon", chaveDoMotivo: "sem_parceiro", nadaPago: true });
    expect(t).toBe(
      "O seu pedido #901 foi cancelado.\nNão encontrámos um parceiro disponível na zona ou na data.\nNão tem nada a pagar.\nSe tiver alguma dúvida, fale connosco.",
    );
  });

  it("ao cliente que cancelou: a confirmação", () => {
    const t = mensagemAoCliente({ pedidoId: 902, porQuem: "cliente", chaveDoMotivo: "ja_nao_precisa", nadaPago: true });
    expect(t.split("\n")[0]).toBe("Cancelámos o seu pedido #902, como pediu.");
    expect(t).not.toMatch(/Indicou-nos/);
  });

  it("com alguma coisa paga não se promete «nada a pagar»", () => {
    expect(mensagemAoCliente({ pedidoId: 903, porQuem: "clyon", nadaPago: false })).not.toMatch(/nada a pagar/);
  });

  it("o texto livre da equipa e os porquês internos nunca vão ao cliente (d186)", () => {
    expect(porqueAoCliente("preco")).toBeNull();
    expect(porqueAoCliente("outro")).toBeNull();
    expect(porqueAoCliente("O profissional não pode fazer")).toBeNull();
    for (const chave of ["sem_resposta", "preco", "sem_parceiro", "repetido", "ja_nao_precisa", "outro", null]) {
      for (const porQuem of ["cliente", "clyon"] as const) {
        const t = mensagemAoCliente({ pedidoId: 904, porQuem, chaveDoMotivo: chave, nadaPago: true });
        expect(t).not.toMatch(/profissional|taxa|cativo|IVA|€|equipa/i);
        expect(t).toMatch(/#904/);
      }
    }
  });

  it("ao parceiro: o número e o motivo, sem dinheiro nem taxas", () => {
    const t = mensagemAoParceiro({ pedidoId: 905, motivo: "o cliente já não precisa" });
    expect(t).toBe(
      "O pedido #905 foi cancelado.\nMotivo: o cliente já não precisa.\nJá não precisa de ir ao local: o trabalho saiu da sua agenda e está nos seus «Cancelados».",
    );
    expect(mensagemAoParceiro({ pedidoId: 905 })).not.toMatch(/Motivo/);
    expect(t).not.toMatch(/taxa|cativo|€/i);
  });

  it("a notificação na app de cliente: título curto e o essencial", () => {
    const n = notificacaoAoCliente(mensagemAoCliente({ pedidoId: 906, porQuem: "clyon", chaveDoMotivo: "repetido", nadaPago: true }), 906);
    expect(n).toEqual({ title: "Pedido #906 cancelado", body: "O seu pedido #906 foi cancelado. Era um pedido repetido. Não tem nada a pagar." });
  });

  it("todas as variantes têm tradução fixa em inglês, francês e espanhol (o email, a notificação e o WhatsApp)", () => {
    for (const chave of ["sem_resposta", "preco", "sem_parceiro", "repetido", "ja_nao_precisa", "outro", null]) {
      for (const porQuem of ["cliente", "clyon"] as const) {
        for (const nadaPago of [true, false]) {
          const pt = mensagemAoCliente({ pedidoId: 907, porQuem, chaveDoMotivo: chave, nadaPago });
          const n = notificacaoAoCliente(pt, 907);
          for (const lingua of ["en", "fr", "es"] as const) {
            expect(traducaoFixa(pt, lingua), `${lingua}: ${pt}`).not.toBeNull();
            expect(traducaoFixa(n.body, lingua), `${lingua}: ${n.body}`).not.toBeNull();
            expect(traducaoFixa(tituloDoCancelamento(907), lingua)).not.toBeNull();
          }
        }
      }
    }
    expect(naLinguaDoCliente("Cancelámos o seu pedido #12, como pediu.", "en")).toBe("We've cancelled your request #12, as you asked.");
    expect(naLinguaDoCliente(tituloDoCancelamento(12), "fr")).toBe("Demande n° 12 annulée");
    expect(naLinguaDoCliente("O seu pedido #12 foi cancelado.", null)).toBe("O seu pedido #12 foi cancelado.");
  });
});

describe("d203 — a hora (Lisboa; janela d186)", () => {
  const terca22h = new Date("2026-12-01T22:00:00Z"); // 22h em Lisboa (inverno = UTC)
  const terca14h = new Date("2026-12-01T14:00:00Z");
  const sabado21h = new Date("2026-12-05T21:00:00Z");

  it("cancelado pela CLYON fora de horas: o cliente recebe às 9h do dia útil seguinte", () => {
    expect(quandoSaiAoCliente("clyon", terca22h).toISOString()).toBe("2026-12-02T09:00:00.000Z");
    expect(quandoSaiAoCliente("clyon", sabado21h).toISOString()).toBe("2026-12-07T09:00:00.000Z");
    expect(quandoSaiAoCliente("clyon", terca14h)).toEqual(terca14h);
  });

  it("o parceiro e as notificações saem logo; a confirmação a quem cancelou também", () => {
    expect(saiAgora("parceiro", "whatsapp", "clyon", terca22h)).toBe(true);
    expect(saiAgora("cliente", "push", "clyon", terca22h)).toBe(true);
    expect(saiAgora("cliente", "whatsapp", "clyon", terca22h)).toBe(false);
    expect(saiAgora("cliente", "email", "clyon", terca22h)).toBe(false);
    expect(saiAgora("cliente", "whatsapp", "cliente", terca22h)).toBe(true);
    expect(saiAgora("cliente", "whatsapp", "clyon", terca14h)).toBe(true);
  });
});

/* ── A função na base, com uma base de mentira ─────────────────────────── */

type Linha = Record<string, unknown> & { id: number };
const tabela: Linha[] = [];
const enviados: Array<{ canal: string; para: string; texto: string }> = [];
let pedido: Record<string, unknown> = {};

vi.mock("./db", () => ({
  getPool: async () => ({
    execute: async (sql: string, p: unknown[] = []) => {
      if (/CREATE TABLE/.test(sql)) return [[], []];
      if (/FROM simulatorOrders WHERE id = \?/.test(sql)) return [[pedido], []];
      if (/COUNT\(\*\)/.test(sql)) return [[{ n: 0 }], []];
      if (/INSERT IGNORE INTO avisosDoCancelamento/.test(sql)) {
        const [pedidoId, destino, canal, para, titulo, texto, saiA] = p as [number, string, string, string, string, string, Date];
        if (tabela.some((l) => l.pedidoId === pedidoId && l.destino === destino && l.canal === canal)) return [{ affectedRows: 0 }, []];
        const id = tabela.length + 1;
        tabela.push({ id, pedidoId, destino, canal, para, titulo, texto, saiA, tentativas: 0, tentadoEm: null, enviadoEm: null, desistidoEm: null });
        return [{ affectedRows: 1, insertId: id }, []];
      }
      if (/SET tentativas = tentativas \+ 1/.test(sql)) {
        const l = tabela.find((x) => x.id === p[1]);
        if (!l || l.enviadoEm || l.desistidoEm) return [{ affectedRows: 0 }, []];
        l.tentativas = Number(l.tentativas) + 1;
        l.tentadoEm = p[0];
        return [{ affectedRows: 1 }, []];
      }
      if (/SET enviadoEm = \?/.test(sql)) {
        const l = tabela.find((x) => x.id === p[2]);
        if (l) Object.assign(l, { enviadoEm: p[0], resultado: p[1], para: null });
        return [{ affectedRows: 1 }, []];
      }
      if (/SELECT a\.id, a\.pedidoId/.test(sql)) {
        const ate = p[0] as Date;
        return [
          tabela
            .filter((l) => !l.enviadoEm && !l.desistidoEm && (l.saiA as Date).getTime() <= ate.getTime())
            .map((l) => ({ ...l, estadoDoPedido: pedido.status })),
          [],
        ];
      }
      return [{ affectedRows: 1 }, []];
    },
  }),
  linguaDoNumero: async () => null,
  perfilDoProfissional: async (id: number) => ({ phone: `91000000${id}`, email: `parceiro${id}@exemplo.test` }),
}));
vi.mock("./whatsapp-cloud", () => ({
  enviarAvisoWhatsApp: async (para: string, texto: string) => {
    enviados.push({ canal: "whatsapp", para, texto });
    return true;
  },
}));
vi.mock("./seguimento-da-app-envio", () => ({
  enviarEmailDoSeguimento: async (e: { para: string; texto: string }) => {
    enviados.push({ canal: "email", para: e.para, texto: e.texto });
    return true;
  },
}));
vi.mock("./webpush", () => ({
  sendPushToUser: async (para: string, p: { body: string }, app: string) => {
    enviados.push({ canal: `push-${app}`, para, texto: p.body });
    return 1;
  },
}));
vi.mock("./url-do-site", () => ({ urlDeAccao: () => "https://exemplo.test" }));

describe("d203 — avisarTodosDoCancelamento (base de mentira)", () => {
  // Com a suite inteira a correr, o primeiro import pode passar dos 5 s: carrega-se antes, com folga.
  beforeAll(async () => {
    await import("./avisos-do-cancelamento-na-base");
  }, 120_000);
  vi.setConfig({ testTimeout: 30_000 });
  beforeEach(() => {
    tabela.length = 0;
    enviados.length = 0;
    pedido = { contactPhone: "910000001", contactEmail: "cliente@exemplo.test", canceladoPeloCliente: 0, status: "cancelado" };
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  const negociacoes = [
    { id: 1, providerId: 7, estado: "acordada" },
    { id: 2, providerId: 8, estado: "aberta" },
  ];

  it("na janela: cliente (WhatsApp, email, app) e contratado (WhatsApp, email) — uma vez só, mesmo chamada duas vezes", async () => {
    vi.setSystemTime(new Date("2026-12-01T14:00:00Z"));
    const { avisarTodosDoCancelamento } = await import("./avisos-do-cancelamento-na-base");
    const r = await avisarTodosDoCancelamento(500, { porQuem: "clyon", motivo: "repetido", chaveDoMotivo: "repetido", negociacoesAntes: negociacoes });
    expect(r).toEqual({ reservados: 5, enviados: 5, emFila: 0 });
    expect(enviados.map((e) => `${e.canal}:${e.para}`).sort()).toEqual([
      "email:cliente@exemplo.test",
      "email:parceiro7@exemplo.test",
      "push-cliente:cliente@exemplo.test",
      "whatsapp:910000001",
      "whatsapp:910000007",
    ]);
    // O parceiro só com proposta (8) não leva WhatsApp nem email: leva a notificação do fim (d94).
    expect(enviados.some((e) => e.para.includes("8"))).toBe(false);
    const outra = await avisarTodosDoCancelamento(500, { porQuem: "clyon", negociacoesAntes: negociacoes });
    expect(outra.reservados).toBe(0);
    expect(enviados).toHaveLength(5);
    // O contacto sai da linha quando o aviso sai.
    expect(tabela.every((l) => l.para === null)).toBe(true);
  });

  it("fora da janela: o parceiro e a app logo; o cliente fica para as 9h e sai pela fila", async () => {
    vi.setSystemTime(new Date("2026-12-01T22:00:00Z"));
    const m = await import("./avisos-do-cancelamento-na-base");
    const r = await m.avisarTodosDoCancelamento(501, { porQuem: "clyon", negociacoesAntes: negociacoes });
    expect(r).toEqual({ reservados: 5, enviados: 3, emFila: 2 });
    expect(enviados.map((e) => e.canal).sort()).toEqual(["email", "push-cliente", "whatsapp"]);
    // Às 2h a fila não manda nada ao cliente.
    expect((await m.enviarOsAvisosDoCancelamentoEmFila(new Date("2026-12-02T02:00:00Z"))).enviados).toBe(0);
    vi.setSystemTime(new Date("2026-12-02T09:04:00Z"));
    const f = await m.enviarOsAvisosDoCancelamentoEmFila(new Date("2026-12-02T09:04:00Z"));
    expect(f.enviados).toBe(2);
    expect(enviados.filter((e) => e.para === "910000001" || e.para === "cliente@exemplo.test").map((e) => e.canal).sort()).toEqual([
      "email",
      "push-cliente",
      "whatsapp",
    ]);
  });

  it("o cancelamento desfeito antes das 9h: a fila não manda nada", async () => {
    vi.setSystemTime(new Date("2026-12-01T22:00:00Z"));
    const m = await import("./avisos-do-cancelamento-na-base");
    await m.avisarTodosDoCancelamento(502, { porQuem: "clyon", negociacoesAntes: [] });
    pedido.status = "atribuido";
    const f = await m.enviarOsAvisosDoCancelamentoEmFila(new Date("2026-12-02T09:04:00Z"));
    expect(f).toEqual({ enviados: 0, desistidos: 2, falharam: 0 });
  });

  it("cancelado pelo cliente, que já recebeu a confirmação de quem chama: só a app (e o contratado)", async () => {
    vi.setSystemTime(new Date("2026-12-01T22:00:00Z"));
    const { avisarTodosDoCancelamento } = await import("./avisos-do-cancelamento-na-base");
    const r = await avisarTodosDoCancelamento(503, { porQuem: "cliente", clienteJaAvisado: true, negociacoesAntes: negociacoes });
    expect(r.emFila).toBe(0);
    expect(enviados.map((e) => `${e.canal}:${e.para}`).sort()).toEqual([
      "email:parceiro7@exemplo.test",
      "push-cliente:cliente@exemplo.test",
      "whatsapp:910000007",
    ]);
  });

  it("cancelado pelo cliente sem confirmação de quem chama: a confirmação sai logo, mesmo às 22h", async () => {
    vi.setSystemTime(new Date("2026-12-01T22:00:00Z"));
    const { avisarTodosDoCancelamento } = await import("./avisos-do-cancelamento-na-base");
    await avisarTodosDoCancelamento(504, { porQuem: "cliente", negociacoesAntes: [] });
    const w = enviados.find((e) => e.canal === "whatsapp");
    expect(w?.texto.split("\n")[0]).toBe("Cancelámos o seu pedido #504, como pediu.");
  });
});
