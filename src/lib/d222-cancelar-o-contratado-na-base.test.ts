import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/*
 * d222 (dono, 05-12-2026) — o caminho de verdade (`cancelarEApagarNaHora`)
 * com um pedido contratado: sem o SIM, volta com «pede o SIM» e nada muda;
 * com o SIM, cancela pelo caminho único (`cancelarPedido` → `fimDoPedido`),
 * avisa quem tinha proposta e deixa a nota «cancelado a pedido do cliente
 * pelo WhatsApp». O feito fica com a equipa. E a mensagem do fecho já não
 * repete o parágrafo do que aparecer a mais (o #728).
 *
 * Base fingida; nenhuma mensagem sai a ninguém. Números e pedidos INVENTADOS.
 */

const e = vi.hoisted(() => ({
  ordem: [] as string[],
  historico: [] as string[],
  cancelarCom: [] as Array<Record<string, unknown>>,
  avisos: [] as number[],
  pedido: { id: 960, status: "contratado", contactPhone: "351910000003", contratado: true, feito: false, dataMarcada: true },
}));

const pool = vi.hoisted(() => ({
  execute: async (sql: string) => {
    const p = e.pedido;
    if (/FROM simulatorOrders o WHERE o\.id = \?/.test(sql)) {
      return [
        [
          {
            id: p.id,
            status: p.status,
            anonimizadoEm: null,
            contactPhone: p.contactPhone,
            contactEmail: null,
            valorFixoClyon: null,
            serviceType: "recolha_monos",
            city: "Loures",
            scheduledDate: p.dataMarcada ? "2026-12-09" : null,
            dataAgendada: null,
          },
        ],
        [],
      ];
    }
    if (/FROM negociacoes n/.test(sql) && /n\.estado = 'acordada'/.test(sql)) return [p.contratado ? [{ x: 1 }] : [], []];
    if (/FROM negociacoes n/.test(sql)) return [p.feito ? [{ x: 1 }] : [], []];
    if (/SELECT id, status, contactPhone FROM simulatorOrders/.test(sql)) return [[{ id: p.id, status: p.status, contactPhone: p.contactPhone }], []];
    return [[], []];
  },
}));

vi.mock("./db", async (original) => ({
  ...(await original<typeof import("./db")>()),
  getPool: vi.fn(async () => pool),
  ensureSimulatorOrdersTable: vi.fn(async () => {}),
  ensureNegociacoesTable: vi.fn(async () => {}),
  negociacoesDoPedido: vi.fn(async () => [{ id: 1, providerId: 7, estado: "acordada" }, { id: 2, providerId: 8, estado: "proposta" }]),
  cancelarPedido: vi.fn(async (id: number, o: Record<string, unknown>) => {
    e.ordem.push(`cancelar #${id}`);
    e.cancelarCom.push(o);
    e.pedido.status = "cancelado";
    return { encerradas: 2 };
  }),
  gravarMotivoDoFecho: vi.fn(async () => {}),
  appendOrderHistory: vi.fn(async (_id: number, h: { message: string }) => {
    e.historico.push(h.message);
  }),
  registarSemFalhar: vi.fn(async () => {}),
  quemTemOTrabalhoClyon: vi.fn(async () => ({ vivos: [] })),
  apagarConversaWhatsApp: vi.fn(async () => 1),
}));
vi.mock("./avisar-cancelamento", () => ({
  avisarDoCancelamento: vi.fn(async (a: { pedidoId: number }) => {
    e.avisos.push(a.pedidoId);
  }),
}));
vi.mock("./validade-do-orcamento-na-base", () => ({ marcarCicloTerminado: vi.fn(async () => {}) }));
vi.mock("./seguimento-do-cliente-na-base", () => ({ pararSeguimento: vi.fn(async () => true) }));
vi.mock("./whatsapp-cloud", () => ({
  enviarTextoWhatsApp: vi.fn(async (_t: string, texto: string) => {
    e.ordem.push(`mensagem: ${texto}`);
    return true;
  }),
}));
vi.mock("./nao-contactar", () => ({
  marcarParaNaoContactar: vi.fn(async () => true),
  marcarEmailParaNaoContactar: vi.fn(async () => true),
  chaveDoNumero: () => "x".repeat(64),
}));
vi.mock("./porque-cancelou-na-base", () => ({ registarAPerguntaDoPorque: vi.fn(async () => true) }));
vi.mock("./regras-novas-na-base", () => ({ anonimizarPedido: vi.fn(async (id: number) => ({ pedidoId: id })) }));

import { cancelarEApagarNaHora, cancelarOsPedidosPelaConversa } from "./cancelar-pelo-cliente-na-base";
import { NOTA_DO_CANCELADO_PELO_SIM } from "./cancelar-pelo-cliente";
import { notaDoServicoParaOCliente } from "./itens-a-mais";

const TEL = "351910000003";

beforeEach(() => {
  e.ordem = [];
  e.historico = [];
  e.cancelarCom = [];
  e.avisos = [];
  e.pedido = { id: 960, status: "contratado", contactPhone: TEL, contratado: true, feito: false, dataMarcada: true };
});
afterEach(() => vi.clearAllMocks());

describe("d222 — cancelar o contratado, na base", () => {
  it("sem o SIM: volta com «pede o SIM», e nada se cancela", async () => {
    const r = await cancelarEApagarNaHora(960, { origem: "conversa", telefone: TEL, verificarTelefone: true });
    expect(r).toMatchObject({ ok: false, daEquipa: false, pedeOSim: true });
    expect(e.ordem).toEqual([]);
    const v = await cancelarOsPedidosPelaConversa([960], TEL);
    expect(v.cancelados).toEqual([]);
    expect(v.recusados[0]).toMatchObject({ pedidoId: 960, pedeOSim: true });
  });

  it("pelo link, pela conta e pela app (sem o SIM da conversa): como antes, fica com a equipa", async () => {
    const r = await cancelarEApagarNaHora(960, { origem: "link", verificarTelefone: false });
    expect(r).toMatchObject({ ok: false, daEquipa: true });
    expect(e.ordem).toEqual([]);
  });

  it("com o SIM: cancela pelo caminho único (o cliente, «já não precisa»), avisa quem tinha proposta, e fica a nota", async () => {
    const r = await cancelarOsPedidosPelaConversa([960], TEL, { contratadoConfirmado: true });
    expect(r.cancelados).toEqual([960]);
    expect(e.ordem[0]).toBe("cancelar #960");
    expect(e.cancelarCom[0]).toMatchObject({ porQuem: "cliente", chaveDoMotivo: "ja_nao_precisa" });
    expect(e.avisos).toEqual([960]);
    expect(e.historico).toContain(NOTA_DO_CANCELADO_PELO_SIM);
    expect(NOTA_DO_CANCELADO_PELO_SIM).toMatch(/Cancelado a pedido do cliente pelo WhatsApp/);
    expect(e.historico.some((h) => /o parceiro contratado foi avisado/.test(h))).toBe(true);
  });

  it("o trabalho já feito: nem com o SIM — fica com a equipa", async () => {
    e.pedido.feito = true;
    const r = await cancelarOsPedidosPelaConversa([960], TEL, { contratadoConfirmado: true });
    expect(r.cancelados).toEqual([]);
    expect(r.recusados[0]).toMatchObject({ pedidoId: 960, porque: "o trabalho já foi feito", daEquipa: true });
    expect(e.ordem).toEqual([]);
  });
});

describe("d222 — a mensagem do fecho diz o que aparecer a mais UMA vez (o #728)", () => {
  const NEG = readFileSync(join(process.cwd(), "src", "lib", "whatsapp-negociacao.ts"), "utf8").replace(/\r\n/g, "\n");
  const i = NEG.indexOf("async function fecharPeloCliente(");
  const corpo = NEG.slice(i, NEG.indexOf("async function recusarUmaNaBase", i));

  it("pelo trabalho todo, a nota da base sai só pelos pormenores (pelo serviço do pedido)", () => {
    expect(corpo).toContain('alvo.base === "total" ? notaDoServicoParaOCliente(servicoDoPedido) : ""');
    expect(corpo).toContain('alvo.base === "total" ? "" : comNotaDaCarga(alvo.base)');
    expect(corpo).not.toContain("extraNoLocal(servicoDoPedido");
  });

  it("a frase dos monos tem o parágrafo uma vez", () => {
    const nota = notaDoServicoParaOCliente("recolha_monos");
    expect(nota.match(/O que aparecer a mais combina-se consigo antes de carregar/g)?.length).toBe(1);
    expect(nota).toMatch(/^Inclui o que está nas fotografias e na descrição\./);
  });
});
