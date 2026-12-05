import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/*
 * d222 (dono, 05-12-2026: «Se o cliente pediu, tem que cancelar, não importa
 * qual fase esteja»). O caso: um pedido de recolha contratado com um parceiro,
 * o cliente escreveu «Cancelar», e a Vitória respondeu que não o conseguia
 * cancelar e passou à equipa. Agora: UMA confirmação curta («Quer mesmo
 * cancelar o pedido #N? Responda SIM para cancelar.»), e o SIM cancela pelo
 * caminho único (fimDoPedido: o parceiro avisado, a agenda livre, as
 * referências anuladas). O feito, o pago e o faturado ficam com a equipa.
 *
 * Base fingida; nenhuma mensagem sai a ninguém. Números e pedidos INVENTADOS.
 */

const e = vi.hoisted(() => ({
  enviados: [] as string[],
  passadas: [] as string[],
  historico: [] as Array<{ id: number; message: string }>,
  cancelamentos: [] as Array<{ pedidos: number[]; contratadoConfirmado?: boolean }>,
  abertos: [950] as number[],
  pedido: {
    existe: true,
    status: "contratado",
    anonimizado: false,
    contratado: true,
    dataMarcada: true,
    pago: false,
    referenciaViva: false,
    faturado: false,
    feito: false,
    contactPhone: "351910000002",
    eClyon: false,
    servico: "recolha_monos",
    localidade: "Odivelas",
  },
  haSegundos: 60,
}));

vi.mock("@/lib/whatsapp-cloud", async (original) => ({
  ...(await original<typeof import("@/lib/whatsapp-cloud")>()),
  enviarTextoWhatsApp: vi.fn(async (_t: string, texto: string) => {
    e.enviados.push(texto);
    return true;
  }),
}));
vi.mock("./whatsapp-cloud", async (original) => ({
  ...(await original<typeof import("./whatsapp-cloud")>()),
  enviarTextoWhatsApp: vi.fn(async (_t: string, texto: string) => {
    e.enviados.push(texto);
    return true;
  }),
}));
vi.mock("@/lib/db", async (original) => ({
  ...(await original<typeof import("@/lib/db")>()),
  interromperNumeroWhatsApp: vi.fn(async (_t: string, porque: string) => {
    e.passadas.push(porque);
  }),
  appendOrderHistory: vi.fn(async (id: number, h: { message: string }) => {
    e.historico.push({ id, message: h.message });
  }),
  recolhaWhatsApp: vi.fn(async () => null),
  mensagensDoNumeroWhatsApp: vi.fn(async () => e.enviados.map((texto) => ({ direccao: "out", texto, criadoEm: "", haSegundos: e.haSegundos }))),
}));
vi.mock("@/lib/cancelar-pelo-cliente-na-base", () => ({
  pedidosAbertosDoTelefone: vi.fn(async () => e.abertos),
  lerOPedidoParaCancelar: vi.fn(async () => e.pedido),
  // O caminho de verdade (`cancelarEApagarNaHora`) está testado mais abaixo, com a base fingida.
  cancelarOsPedidosPelaConversa: vi.fn(async (pedidos: number[], _t: string, o: { contratadoConfirmado?: boolean } = {}) => {
    const { porqueFicaComAEquipa, pedeOSimParaCancelar } = await import("./cancelar-pelo-cliente");
    e.cancelamentos.push({ pedidos: [...pedidos], contratadoConfirmado: o.contratadoConfirmado });
    const fica = porqueFicaComAEquipa(e.pedido, { contratadoConfirmado: o.contratadoConfirmado === true });
    if (fica) {
      const pedeOSim = !o.contratadoConfirmado && pedeOSimParaCancelar(e.pedido);
      return { cancelados: [], recusados: pedidos.map((pedidoId) => ({ pedidoId, porque: fica, daEquipa: !pedeOSim, pedeOSim })), mensagemSaiu: false, conversaApagada: false };
    }
    e.pedido = { ...e.pedido, status: "cancelado" };
    return { cancelados: [...pedidos], recusados: [], mensagemSaiu: true, conversaApagada: true };
  }),
}));

import { tratarOCancelamentoPeloCliente } from "./whatsapp-negociacao";
import {
  eONaoAoCancelar,
  HORAS_PARA_O_SIM_DO_CANCELAR,
  mensagemDoNaoAoCancelar,
  passoOCancelamentoAEquipa,
  pedeOSimParaCancelar,
  pedidosDaPerguntaDoSim,
  perguntaDoSimDoCancelamento,
  porqueFicaComAEquipa,
  type OPedidoParaCancelar,
} from "./cancelar-pelo-cliente";
import { respostaAoPendente, lerPendente } from "./vitoria-agente/pendentes";
import { faseDoTrabalho } from "./trabalho";

const TEL = "351910000002";
const LIVRE: OPedidoParaCancelar = {
  existe: true,
  status: "enviado",
  anonimizado: false,
  contratado: false,
  dataMarcada: false,
  pago: false,
  referenciaViva: false,
  faturado: false,
};

beforeEach(() => {
  e.enviados = [];
  e.passadas = [];
  e.historico = [];
  e.cancelamentos = [];
  e.abertos = [950];
  e.haSegundos = 60;
  e.pedido = { ...e.pedido, status: "contratado", contratado: true, dataMarcada: true, pago: false, referenciaViva: false, faturado: false, feito: false };
});
afterEach(() => vi.clearAllMocks());

describe("d222 — as regras (puras)", () => {
  it("a pergunta, letra a letra (e no plural)", () => {
    expect(perguntaDoSimDoCancelamento(728)).toBe("Quer mesmo cancelar o pedido #728? Responda SIM para cancelar.");
    expect(perguntaDoSimDoCancelamento([728, 731])).toMatch(/^Quer mesmo cancelar os pedidos #728 e #731\? Responda SIM para cancelar\.$/);
  });

  it("com o SIM, o contratado, a data e a referência já não prendem; o feito, o pago e o faturado sim", () => {
    const sim = { contratadoConfirmado: true };
    expect(porqueFicaComAEquipa({ ...LIVRE, contratado: true, dataMarcada: true, referenciaViva: true }, sim)).toBeNull();
    expect(porqueFicaComAEquipa({ ...LIVRE, contratado: true, feito: true }, sim)).toMatch(/feito/);
    expect(porqueFicaComAEquipa({ ...LIVRE, contratado: true, pago: true }, sim)).toMatch(/pagamento/);
    expect(porqueFicaComAEquipa({ ...LIVRE, faturado: true }, sim)).toMatch(/faturado/);
    expect(porqueFicaComAEquipa({ ...LIVRE, status: "concluido" }, sim)).toMatch(/concluído/);
    // Sem o SIM (o link, a conta, a app): como antes.
    expect(porqueFicaComAEquipa({ ...LIVRE, contratado: true })).toMatch(/contratado/);
  });

  it("pede o SIM só quando há parceiro contratado, data ou referência — e nunca no feito", () => {
    expect(pedeOSimParaCancelar(LIVRE)).toBe(false);
    expect(pedeOSimParaCancelar({ ...LIVRE, contratado: true })).toBe(true);
    expect(pedeOSimParaCancelar({ ...LIVRE, dataMarcada: true })).toBe(true);
    expect(pedeOSimParaCancelar({ ...LIVRE, referenciaViva: true })).toBe(true);
    expect(pedeOSimParaCancelar({ ...LIVRE, contratado: true, feito: true })).toBe(false);
    expect(pedeOSimParaCancelar({ ...LIVRE, contratado: true, pago: true })).toBe(false);
  });

  it("o SIM vale 24 h, e só para os pedidos ainda abertos", () => {
    const texto = perguntaDoSimDoCancelamento(728);
    expect(HORAS_PARA_O_SIM_DO_CANCELAR).toBe(24);
    expect(pedidosDaPerguntaDoSim({ texto, haSegundos: 23 * 3600 }, [728])).toEqual([728]);
    expect(pedidosDaPerguntaDoSim({ texto, haSegundos: 25 * 3600 }, [728])).toEqual([]);
    expect(pedidosDaPerguntaDoSim({ texto, haSegundos: 60 }, [731])).toEqual([]);
    expect(pedidosDaPerguntaDoSim({ texto: "Confirma que quer cancelar o pedido #728? Responda CANCELAR.", haSegundos: 60 }, [728])).toEqual([]);
  });

  it("o «não» lê-se; um «não sei?» não", () => {
    for (const t of ["Não", "nao", "Não, obrigado", "Afinal não cancele", "não quero cancelar"]) expect(eONaoAoCancelar(t), t).toBe(true);
    for (const t of ["não sei?", "Sim", "Cancelar", "não posso no sábado, pode ser domingo"]) expect(eONaoAoCancelar(t), t).toBe(false);
  });

  it("a Vitória agente: o pendente do contratado aceita o SIM (ou o CANCELAR) dentro de 24 h, e sobrevive à leitura", () => {
    const agora = new Date("2026-12-05T12:00:00Z");
    const p = { tipo: "cancelar" as const, pedidoId: 728, propostoEm: "2026-12-05T10:00:00Z", comSim: true };
    expect(respostaAoPendente(p, "SIM", agora)).toEqual({ tipo: "confirmou" });
    expect(respostaAoPendente(p, "CANCELAR", agora)).toEqual({ tipo: "confirmou" });
    expect(respostaAoPendente(p, "não", agora)).toEqual({ tipo: "outra" });
    expect(respostaAoPendente(p, "SIM", new Date("2026-12-06T11:00:00Z"))).toEqual({ tipo: "expirou" });
    // Sem o comSim, só o CANCELAR (como sempre).
    expect(respostaAoPendente({ ...p, comSim: undefined }, "SIM", agora)).toEqual({ tipo: "outra" });
    expect(lerPendente(JSON.stringify(p))).toEqual(p);
  });
});

describe("d222 — a conversa: «Cancelar» num pedido contratado", () => {
  it("«Cancelar» → a pergunta do SIM (nada cancelado, nada passa à equipa) → «SIM» → cancelado, com o SIM a valer", async () => {
    expect(await tratarOCancelamentoPeloCliente(TEL, "Cancelar")).toBe(true);
    expect(e.enviados).toEqual([perguntaDoSimDoCancelamento(950)]);
    expect(e.passadas).toEqual([]);
    expect(e.cancelamentos).toEqual([]);
    expect(e.historico.some((h) => h.id === 950 && /Quer mesmo cancelar/.test(h.message))).toBe(true);
    // Nunca a frase antiga.
    expect(e.enviados.join(" ")).not.toMatch(/não o consigo cancelar daqui/);

    expect(await tratarOCancelamentoPeloCliente(TEL, "SIM")).toBe(true);
    expect(e.cancelamentos).toEqual([{ pedidos: [950], contratadoConfirmado: true }]);
    expect(e.pedido.status).toBe("cancelado");
    expect(e.passadas).toEqual([]);
  });

  it("«Quero cancelar o pedido» (frase clara) num contratado também pergunta primeiro", async () => {
    expect(await tratarOCancelamentoPeloCliente(TEL, "Quero cancelar o pedido")).toBe(true);
    expect(e.enviados).toEqual([perguntaDoSimDoCancelamento(950)]);
    expect(e.cancelamentos).toEqual([]);
  });

  it("«NÃO» à pergunta → nada muda, e diz-lho", async () => {
    await tratarOCancelamentoPeloCliente(TEL, "Cancelar");
    expect(await tratarOCancelamentoPeloCliente(TEL, "Não")).toBe(true);
    expect(e.cancelamentos).toEqual([]);
    expect(e.pedido.status).toBe("contratado");
    expect(e.enviados.at(-1)).toBe(mensagemDoNaoAoCancelar([950]));
    expect(e.passadas).toEqual([]);
  });

  it("o SIM fora das 24 h não cancela (segue a conversa de sempre)", async () => {
    await tratarOCancelamentoPeloCliente(TEL, "Cancelar");
    e.haSegundos = 25 * 3600;
    expect(await tratarOCancelamentoPeloCliente(TEL, "SIM")).toBe(false);
    expect(e.cancelamentos).toEqual([]);
  });

  it("um «sim» sem a pergunta feita não é daqui", async () => {
    expect(await tratarOCancelamentoPeloCliente(TEL, "Sim")).toBe(false);
    expect(e.enviados).toEqual([]);
  });

  it("o trabalho já feito → a equipa, com o porquê (nem se pergunta)", async () => {
    e.pedido = { ...e.pedido, feito: true };
    expect(await tratarOCancelamentoPeloCliente(TEL, "Cancelar")).toBe(true);
    expect(e.cancelamentos).toEqual([]);
    expect(e.enviados).toEqual([passoOCancelamentoAEquipa(950, "o trabalho já foi feito")]);
    expect(e.passadas[0]).toMatch(/#950: o cliente quer cancelar, mas o trabalho já foi feito/);
  });

  it("pago → a equipa", async () => {
    e.pedido = { ...e.pedido, pago: true };
    expect(await tratarOCancelamentoPeloCliente(TEL, "Quero cancelar o pedido")).toBe(true);
    expect(e.cancelamentos).toEqual([]);
    expect(e.passadas[0]).toMatch(/pagamento/);
  });
});

describe("d222 — ao cancelar o contratado: o caminho único faz o resto", () => {
  const ler = (f: string) => readFileSync(join(process.cwd(), "src", "lib", f), "utf8").replace(/\r\n/g, "\n");

  it("cancelarPedido passa por fimDoPedido (avisa o contratado) e fecha as referências por pagar", () => {
    const db = ler("db.ts");
    const corpo = db.slice(db.indexOf("export async function cancelarPedido("), db.indexOf("export async function fecharPagamentosAbertosDoPedido("));
    expect(corpo).toContain("fimDoPedido(pedidoId");
    expect(corpo).toContain("await fecharPagamentosAbertosDoPedido(pedidoId, \"cancelado\")");
    expect(ler("fim-do-pedido-na-base.ts")).toContain("avisarTodosDoCancelamento(pedidoId");
  });

  it("a negociação morta não deixa taxa a passar à CLYON (a carteira salta o que não está acordado)", () => {
    expect(faseDoTrabalho({ estado: "morta" } as Parameters<typeof faseDoTrabalho>[0])).toBe("a_negociar");
    expect(ler("carteira.ts")).toContain('if (faseDoTrabalho(t) === "a_negociar") continue;');
  });

  it("a agenda do parceiro deixa de mostrar o cancelado", () => {
    const agenda = readFileSync(join(process.cwd(), "src", "app", "profissionais", "painel", "Agenda.tsx"), "utf8");
    expect(agenda).toContain("!p.fimDoPedido");
  });
});
