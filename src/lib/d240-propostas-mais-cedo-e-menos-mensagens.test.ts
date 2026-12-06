import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { comORelogioEm } from "./relogio-dos-testes";

/*
 * d240 (CEO e dono, 06-12-2026 — o plano de conversão, acções R2 a R5).
 *
 *   R2 — as propostas ao cliente mais cedo: a 1.ª mensagem 30 min depois da
 *        1.ª proposta (ou logo à 2.ª); uma proposta sozinha acima da estimativa
 *        do simulador espera pela 2.ª até 1 h; sempre 9h–20h (domingo só com a
 *        conversa viva, d234).
 *   R3 — no máximo UMA mensagem por dia depois das propostas: as novas vão
 *        num resumo (a partir das 11h), nunca repetidas, e nada no dia do «vou
 *        ver» ou de outra automática.
 *   R4 — «já não preciso / desisto / stop / cancel / já contratei» é sempre
 *        desistência: cancela (d93/d94) com a despedida e o porquê.
 *   R5 — a escolha («mais barato», «prefiro a X mas ainda estou a ver») não
 *        fecha: «Reservo X por Y €? Responda SIM.»; só o SIM fecha.
 *
 * A base, o WhatsApp e o fecho são fingidos — nenhuma mensagem sai a ninguém.
 * Parceiros, números e valores INVENTADOS (o repositório é público).
 */

const estado = vi.hoisted(() => ({
  enviados: [] as string[],
  passadas: [] as string[],
  fechos: [] as Array<{ pedidoId: number; negociacaoId: number }>,
  pendentes: [] as Array<Record<string, unknown>>,
  acabados: [] as string[],
  cancelamentos: [] as Array<{ pedidoId: number; mensagem?: string | null }>,
  abertos: [612] as number[],
  propostas: [] as unknown[],
  fio: [] as Array<{ direccao: string; texto: string; haSegundos: number | null }>,
  registo: null as { ferramenta: string; resultadoJson: string } | null,
}));

vi.mock("@/lib/whatsapp-cloud", async (original) => ({
  ...(await original<typeof import("@/lib/whatsapp-cloud")>()),
  enviarTextoWhatsApp: vi.fn(async (_t: string, texto: string) => {
    estado.enviados.push(texto);
    return true;
  }),
}));

vi.mock("@/lib/db", async (original) => ({
  ...(await original<typeof import("@/lib/db")>()),
  interromperNumeroWhatsApp: vi.fn(async (_t: string, porque: string) => {
    estado.passadas.push(porque);
  }),
  appendOrderHistory: vi.fn(async () => {}),
  recolhaWhatsApp: vi.fn(async () => null),
  mensagensDoNumeroWhatsApp: vi.fn(async () => estado.fio),
  negociacoesDoPedido: vi.fn(async () => []),
}));

vi.mock("@/lib/vitoria-agente/accoes-na-base", async (original) => ({
  ...(await original<typeof import("@/lib/vitoria-agente/accoes-na-base")>()),
  propostasParaEscolherDeVerdade: vi.fn(async () => estado.propostas),
  pedidoParaOFechoDeVerdade: vi.fn(async () => ({ status: "pendente", baseDoPreco: "total", temValorUnicoPorDecidir: false, temAcordada: false, jaPago: false })),
  gravarPendente: vi.fn(async (_t: string, p: Record<string, unknown>) => {
    estado.pendentes.push(p);
    estado.registo = { ferramenta: "pendente", resultadoJson: JSON.stringify(p) };
  }),
  acabarPendente: vi.fn(async (_t: string, _p: unknown, como: string) => {
    estado.acabados.push(como);
    estado.registo = null;
  }),
}));

// O registo da Vitória (o pendente do fecho), fingido.
vi.mock("@/lib/vitoria-agente/na-base", async (original) => ({
  ...(await original<typeof import("@/lib/vitoria-agente/na-base")>()),
  garantirTabelas: vi.fn(async () => ({
    execute: vi.fn(async () => [estado.registo ? [estado.registo] : [], []]),
  })),
}));

vi.mock("@/lib/cancelar-pelo-cliente-na-base", async (original) => ({
  ...(await original<typeof import("@/lib/cancelar-pelo-cliente-na-base")>()),
  pedidosAbertosDoTelefone: vi.fn(async () => estado.abertos),
  cancelarEApagarNaHora: vi.fn(async (pedidoId: number, o: { mensagem?: string | null }) => {
    estado.cancelamentos.push({ pedidoId, mensagem: o.mensagem });
    estado.enviados.push(o.mensagem ?? `[cancelado #${pedidoId}, com o porquê]`);
    return { ok: true, encerradas: 1, conversaApagada: true, mensagemPor: "whatsapp" };
  }),
}));

vi.mock("@/lib/whatsapp-negociacao", async (original) => ({
  ...(await original<typeof import("@/lib/whatsapp-negociacao")>()),
  pedidosDoTelefone: vi.fn(async () => [612]),
  fecharAEscolhaDoCliente: vi.fn(async (_t: string, pedidoId: number, negociacaoId: number) => {
    estado.fechos.push({ pedidoId, negociacaoId });
    return true;
  }),
}));

import {
  devidoDasPropostas,
  estadoDoEnvio,
  HORA_DO_RESUMO_DAS_PROPOSTAS,
  linhaDoEnvioNaMesa,
  MAXIMO_DE_MENSAGENS_DAS_PROPOSTAS_POR_DIA,
  MINUTOS_DA_PROPOSTA_ALTA_SOZINHA,
  propostaAltaSozinha,
  topoDaEstimativa,
  type PedidoParaOEnvio,
} from "./envio-das-propostas-ao-cliente";
import { MINUTOS_ATE_A_PRIMEIRA_MENSAGEM } from "./propostas-curtas";
import { disseHojeQueVaiVer, disseQueVaiVerOuComparar } from "./o-cliente-vai-pensar";
import { FONTES_DAS_MENSAGENS_AUTOMATICAS } from "./uma-mensagem-automatica-por-dia";
import { desisteSempre, textoDaListaDasPropostas } from "./a-escolha-e-a-desistencia";
import {
  aceitarAEscolha,
  responderALista,
  responderAoSimDoFecho,
  tratarADesistenciaSempre,
} from "./a-escolha-e-a-desistencia-no-whatsapp";
import { propostasParaOAgente } from "./vitoria-agente/propostas-do-agente";

const MIN = 60_000;
const mais = (d: Date, m: number) => new Date(d.getTime() + m * MIN);
/** Terça, 08-12-2026, 15h00 em Lisboa (UTC no Inverno). */
const TERCA = new Date("2026-12-08T15:00:00Z");
const TEL = "351910000240";

const envio = (o: Partial<PedidoParaOEnvio> = {}): PedidoParaOEnvio => ({
  pedidoId: 612,
  parceiros: 1,
  primeiraEm: mais(TERCA, -10),
  ultimaMudancaEm: mais(TERCA, -10),
  jaEnviado: false,
  melhorComIva: 98.4,
  temTelemovel: true,
  novas: 1,
  ...o,
});

/* ── R2 ──────────────────────────────────────────────────────────────────── */

describe("R2 — as propostas ao cliente mais cedo", () => {
  it("a 1.ª mensagem sai 30 min depois da 1.ª proposta (era 1 h)", () => {
    expect(MINUTOS_ATE_A_PRIMEIRA_MENSAGEM).toBe(30);
    const p = envio();
    expect(devidoDasPropostas(p).toISOString()).toBe(mais(TERCA, 20).toISOString());
    const e = estadoDoEnvio(p, TERCA);
    expect(e).toMatchObject({ tipo: "sai", agora: false, porqueEspera: "prazo" });
    expect(linhaDoEnvioNaMesa(e, true)).toContain("30 min depois da 1.ª proposta");
    expect(estadoDoEnvio(p, mais(TERCA, 21))).toMatchObject({ tipo: "sai", agora: true });
  });

  it("com 2 propostas sai logo (passados os 10 min de assentar)", () => {
    const duas = envio({ parceiros: 2, segundaEm: mais(TERCA, -12), ultimaMudancaEm: mais(TERCA, -12) });
    expect(estadoDoEnvio(duas, TERCA)).toMatchObject({ tipo: "sai", agora: true });
  });

  it("a guarda: uma proposta sozinha acima da estimativa espera pela 2.ª até 1 h", () => {
    expect(MINUTOS_DA_PROPOSTA_ALTA_SOZINHA).toBe(60);
    const alta = envio({ melhorComIva: 430, topoDaEstimativaComIva: 200 });
    expect(propostaAltaSozinha(alta)).toBe(true);
    expect(devidoDasPropostas(alta).toISOString()).toBe(mais(TERCA, 50).toISOString());
    const e = estadoDoEnvio(alta, mais(TERCA, 25));
    expect(e).toMatchObject({ tipo: "sai", agora: false, porqueEspera: "alta" });
    expect(linhaDoEnvioNaMesa(e, true)).toContain("acima da estimativa");
    expect(estadoDoEnvio(alta, mais(TERCA, 51))).toMatchObject({ tipo: "sai", agora: true });
    // A 2.ª chega: sai logo, com as duas.
    const comSegunda = { ...alta, parceiros: 2, segundaEm: mais(TERCA, 5), ultimaMudancaEm: mais(TERCA, 5) };
    expect(propostaAltaSozinha(comSegunda)).toBe(false);
    expect(estadoDoEnvio(comSegunda, mais(TERCA, 16))).toMatchObject({ tipo: "sai", agora: true });
    // Dentro da estimativa, ou sem estimativa: os 30 min.
    expect(propostaAltaSozinha(envio({ melhorComIva: 180, topoDaEstimativaComIva: 200 }))).toBe(false);
    expect(propostaAltaSozinha(envio({ melhorComIva: 430, topoDaEstimativaComIva: null }))).toBe(false);
  });

  it("o topo da estimativa: a faixa do motor, o sem IVA com o IVA, ou a estimativa + 10 %", () => {
    expect(topoDaEstimativa({ maxComIva: 246 })).toBe(246);
    expect(topoDaEstimativa({ maxSemIva: "200" })).toBe(246);
    expect(topoDaEstimativa({ estimativaComIva: 100 })).toBe(110);
    expect(topoDaEstimativa({})).toBeNull();
  });

  it("dentro das 9h–20h: a proposta das 19h50 sai às 9h do dia seguinte; ao domingo só com a conversa viva (d234)", () => {
    const noite = new Date("2026-12-08T19:50:00Z");
    const e = estadoDoEnvio(envio({ primeiraEm: noite, ultimaMudancaEm: noite }), mais(noite, 31));
    expect(e.tipo === "sai" && e.quando.toISOString()).toBe("2026-12-09T09:00:00.000Z");
    const domingo = new Date("2026-12-13T12:00:00Z");
    const sem = estadoDoEnvio(envio({ primeiraEm: mais(domingo, -40), ultimaMudancaEm: mais(domingo, -40) }), domingo);
    expect(sem).toMatchObject({ tipo: "sai", agora: false, porqueEspera: "domingo" });
    const viva = estadoDoEnvio(
      envio({ primeiraEm: mais(domingo, -40), ultimaMudancaEm: mais(domingo, -40), ultimaMensagemDoClienteEm: mais(domingo, -60) }),
      domingo,
    );
    expect(viva).toMatchObject({ tipo: "sai", agora: true });
  });
});

/* ── R3 ──────────────────────────────────────────────────────────────────── */

describe("R3 — uma mensagem por dia depois das propostas", () => {
  const depois = (o: Partial<PedidoParaOEnvio> = {}) =>
    envio({ ultimoEnvioEm: mais(TERCA, -180), primeiraEm: mais(TERCA, -60), ultimaMudancaEm: mais(TERCA, -60), ...o });

  it("já saiu hoje a mensagem das propostas: a nova vai no resumo de amanhã às 11h", () => {
    expect(MAXIMO_DE_MENSAGENS_DAS_PROPOSTAS_POR_DIA).toBe(1);
    expect(HORA_DO_RESUMO_DAS_PROPOSTAS).toBe(11);
    const e = estadoDoEnvio(depois({ enviosHoje: 1 }), TERCA);
    expect(e).toMatchObject({ tipo: "sai", agora: false, porqueEspera: "uma_por_dia" });
    expect(e.tipo === "sai" && e.quando.toISOString()).toBe("2026-12-09T11:00:00.000Z");
    expect(linhaDoEnvioNaMesa(e, true)).toContain("resumo");
  });

  it("no dia seguinte, o resumo não sai antes das 11h", () => {
    const manha = new Date("2026-12-09T09:30:00Z");
    const e = estadoDoEnvio(
      envio({ ultimoEnvioEm: new Date("2026-12-08T15:00:00Z"), primeiraEm: mais(manha, -60), ultimaMudancaEm: mais(manha, -60), enviosHoje: 0 }),
      manha,
    );
    expect(e).toMatchObject({ tipo: "sai", agora: false, porqueEspera: "resumo" });
    expect(e.tipo === "sai" && e.quando.toISOString()).toBe("2026-12-09T11:00:00.000Z");
    expect(estadoDoEnvio(envio({ ultimoEnvioEm: new Date("2026-12-08T15:00:00Z"), enviosHoje: 0 }), new Date("2026-12-09T11:05:00Z"))).toMatchObject({
      tipo: "sai",
      agora: true,
    });
  });

  it("nada no dia em que ele disse «vou ver», nem no dia de outra automática", () => {
    const vaiVer = estadoDoEnvio(depois({ enviosHoje: 0, ultimoEnvioEm: mais(TERCA, -26 * 60), disseQueVaiVerHoje: true }), TERCA);
    expect(vaiVer).toMatchObject({ tipo: "sai", agora: false, porqueEspera: "vai_ver" });
    expect(vaiVer.tipo === "sai" && vaiVer.quando.toISOString()).toBe("2026-12-09T11:00:00.000Z");
    const outra = estadoDoEnvio(depois({ enviosHoje: 0, ultimoEnvioEm: mais(TERCA, -26 * 60), outraAutomaticaHoje: true }), TERCA);
    expect(outra).toMatchObject({ tipo: "sai", agora: false, porqueEspera: "outra_hoje" });
    // A 1.ª mensagem não espera por isso (R2: o mais cedo possível).
    expect(estadoDoEnvio(envio({ primeiraEm: mais(TERCA, -40), ultimaMudancaEm: mais(TERCA, -40), outraAutomaticaHoje: true }), TERCA)).toMatchObject({
      tipo: "sai",
      agora: true,
    });
  });

  it("a edição da mensagem que acabou de sair (d208) não é outra mensagem — continua", () => {
    const saiu = mais(TERCA, -6);
    const e = estadoDoEnvio(
      envio({ ultimoEnvioEm: saiu, editavelAte: mais(saiu, 14), ultimaMudancaEm: mais(TERCA, -2), enviosHoje: 1 }),
      mais(saiu, 12),
    );
    expect(e).toMatchObject({ tipo: "sai", agora: true });
  });

  it("o resumo conta para a uma-por-dia das outras rotinas (o seguimento, a validade)", () => {
    const das = FONTES_DAS_MENSAGENS_AUTOMATICAS.filter((f) => f.tabela === "envioDasPropostasAoCliente").flatMap((f) => f.colunas);
    expect(das).toEqual(["enviadoEm", "ultimoEnvioEm"]);
  });

  it("o «vou ver» lê-se mesmo com mais coisas na frase; o que é de hoje conta, o de ontem não", () => {
    for (const t of ["Vou ver", "Estou a comparar", "Depois digo", "prefiro a Recolhas Inventadas mas ainda estou a ver", "Até quarta digo alguma coisa", "vou ver, está caro"]) {
      expect(disseQueVaiVerOuComparar(t), t).toBe(true);
    }
    for (const t of ["Obrigado", "Já não preciso", "Pode ser amanhã às 10h", "Quanto custa?"]) {
      expect(disseQueVaiVerOuComparar(t), t).toBe(false);
    }
    expect(disseHojeQueVaiVer([{ direccao: "in", texto: "Vou ver", haSegundos: 3600 }], TERCA)).toBe(true);
    expect(disseHojeQueVaiVer([{ direccao: "in", texto: "Vou ver", haSegundos: 20 * 3600 }], TERCA)).toBe(false);
    expect(disseHojeQueVaiVer([{ direccao: "out", texto: "Vou ver", haSegundos: 60 }], TERCA)).toBe(false);
  });

  it("nunca se repete uma proposta já mostrada: a proposta nova vai sozinha (a linha curta, d208), e a rotina lê as já ditas", () => {
    const na = lerCodigo("src/lib/envio-das-propostas-ao-cliente-na-base.ts");
    expect(na).toContain("aPropostaJaFoiDita(");
    expect(na).toContain("plano ? plano.linhaCurtaPt : c.texto");
    expect(na.replace(/\s+/g, " ")).toContain("outraAutomaticaHoje: ultimoEnvioEm != null && temTelemovel");
  });
});

/* ── R4 ──────────────────────────────────────────────────────────────────── */

beforeEach(() => {
  estado.enviados = [];
  estado.passadas = [];
  estado.fechos = [];
  estado.pendentes = [];
  estado.acabados = [];
  estado.cancelamentos = [];
  estado.abertos = [612];
  estado.fio = [];
  estado.registo = null;
});

describe("R4 — «já não preciso / desisto / stop / cancel / já contratei» é sempre desistência", () => {
  comORelogioEm(TERCA);

  it("as frases", () => {
    for (const t of ["Já não preciso", "Desisto", "stop", "Please stop", "STOP", "cancel", "Cancelar", "Já contratei", "Já contratualizei com outra empresa.", "parem de enviar mensagens"]) {
      expect(desisteSempre(t), t).toBe(true);
    }
    for (const t of ["Posso cancelar?", "cancelar a data", "Ainda estou a ver", "Vou ver", "Não pare", "stop by tomorrow?", "talvez já não precise"]) {
      expect(desisteSempre(t), t).toBe(false);
    }
  });

  it("com qualquer última mensagem (aqui, uma resposta da Vitória a uma dúvida): cancela, com a despedida e o porquê", async () => {
    estado.fio = [{ direccao: "out", texto: "O parceiro desmonta o roupeiro, sim.", haSegundos: 120 }];
    expect(await tratarADesistenciaSempre(TEL, "Já não preciso")).toBe(true);
    expect(estado.cancelamentos).toEqual([{ pedidoId: 612, mensagem: null }]);
    expect(estado.enviados.join("\n")).not.toMatch(/em cima da mesa|recusar/i);
    expect(estado.passadas).toEqual([]);
  });

  it("«please stop» não recomeça o pedido: cancela", async () => {
    expect(await tratarADesistenciaSempre(TEL, "please stop")).toBe(true);
    expect(estado.cancelamentos.map((c) => c.pedidoId)).toEqual([612]);
  });

  it("à pergunta do CANCELAR (ou do SIM da d222) a resposta é dela — não daqui", async () => {
    estado.fio = [{ direccao: "out", texto: "Confirma que quer cancelar o pedido #612? Responda CANCELAR.", haSegundos: 60 }];
    expect(await tratarADesistenciaSempre(TEL, "Cancelar")).toBe(false);
    estado.fio = [{ direccao: "out", texto: "Quer mesmo cancelar o pedido #612? Responda SIM para cancelar.", haSegundos: 60 }];
    expect(await tratarADesistenciaSempre(TEL, "cancel")).toBe(false);
    expect(estado.cancelamentos).toEqual([]);
  });

  it("sem pedido aberto não é daqui; com dois e nenhum dito, a equipa confirma qual", async () => {
    estado.abertos = [];
    expect(await tratarADesistenciaSempre(TEL, "stop")).toBe(false);
    estado.abertos = [612, 613];
    expect(await tratarADesistenciaSempre(TEL, "Já não preciso")).toBe(true);
    expect(estado.cancelamentos).toEqual([]);
    expect(estado.passadas[0]).toContain("#612, #613");
  });

  it("as portas: depois da desistência às propostas e da lista, antes da impaciência; o agente não lhe responde", () => {
    const v = lerCodigo("src/lib/whatsapp-negociacao.ts");
    const a = v.indexOf("await d111.tratarADesistencia(telefone, conteudo.texto)");
    const sempre = v.indexOf("await d111.tratarADesistenciaSempre(telefone, conteudo.texto)");
    expect(sempre).toBeGreaterThan(a);
    expect(v.indexOf("if (estaAPerderAPaciencia(conteudo.texto))")).toBeGreaterThan(sempre);
    expect(v.indexOf("tratarOCancelamentoPeloCliente(telefone, conteudo.texto)")).toBeGreaterThan(sempre);
    const no = lerCodigo("src/lib/a-escolha-e-a-desistencia-no-whatsapp.ts");
    expect(no).toMatch(/export async function oCodigoLeEstaResposta[\s\S]*desisteSempre\(texto\)/);
  });
});

describe("R3 — o seguimento e a validade calam-se no dia do «vou ver»", () => {
  const poolVazia = { execute: vi.fn(async () => [[], []]) } as unknown as import("mysql2/promise").Pool;
  const TEL = "+351910000000";

  it("com «vou ver» dito hoje, conta como a mensagem do dia (só para as de depois das propostas)", async () => {
    await comORelogioEm(TERCA, async () => {
      const { jaSaiuHojeUmaMensagemAutomatica } = await import("./uma-mensagem-automatica-por-dia");
      estado.fio = [{ direccao: "in", texto: "Obrigado, vou ver e digo depois", haSegundos: 3600 }];
      expect(await jaSaiuHojeUmaMensagemAutomatica({ telefone: TEL }, new Date(), { pool: poolVazia, depoisDasPropostas: true })).toBe(true);
      // a véspera e as outras não perguntam isto
      expect(await jaSaiuHojeUmaMensagemAutomatica({ telefone: TEL }, new Date(), { pool: poolVazia })).toBe(false);
    });
  });

  it("o «vou ver» de ontem já não cala; e uma resposta qualquer de hoje também não", async () => {
    await comORelogioEm(TERCA, async () => {
      const { jaSaiuHojeUmaMensagemAutomatica } = await import("./uma-mensagem-automatica-por-dia");
      estado.fio = [{ direccao: "in", texto: "Estou a comparar orçamentos", haSegundos: 30 * 3600 }];
      expect(await jaSaiuHojeUmaMensagemAutomatica({ telefone: TEL }, new Date(), { pool: poolVazia, depoisDasPropostas: true })).toBe(false);
      estado.fio = [{ direccao: "in", texto: "Bom dia, a que horas vêm?", haSegundos: 600 }];
      expect(await jaSaiuHojeUmaMensagemAutomatica({ telefone: TEL }, new Date(), { pool: poolVazia, depoisDasPropostas: true })).toBe(false);
    });
  });

  it("o seguimento e a validade pedem-no; a véspera não", () => {
    const seg = lerCodigo("src/lib/seguimento-do-cliente-na-base.ts");
    expect(seg.match(/depoisDasPropostas: true/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(lerCodigo("src/lib/validade-do-orcamento-na-base.ts")).toContain("depoisDasPropostas: true");
  });
});

/* ── R5 ──────────────────────────────────────────────────────────────────── */

const negociacao = (id: number, nome: string, valor: number) => ({
  id,
  estado: "em_negociacao",
  profissionalNome: nome,
  propostasJson: JSON.stringify([{ por: "profissional", estado: "pendente", valor, criadaEm: "2026-12-08T10:00:00Z" }]),
  valorAcordado: null,
  taxaCliente: 0.1,
  taxaProfissional: 0,
  regimeIva: "normal",
  createdAt: "2026-12-08T10:00:00Z",
  updatedAt: "2026-12-08T10:00:00Z",
});

describe("R5 — o fecho só com SIM", () => {
  comORelogioEm(TERCA);

  const duas = () =>
    propostasParaOAgente(
      612,
      [negociacao(3801, "Recolhas Inventadas", 74.85), negociacao(3802, "Monos Fictícios", 90)] as never,
      new Set<number>(),
      "total",
      TERCA,
    );

  it("«mais barato» à lista não fecha: pergunta «Reservo … ? Responda SIM.» e deixa o fecho à espera", async () => {
    estado.propostas = duas();
    expect(estado.propostas.length).toBe(2);
    estado.fio = [{ direccao: "out", texto: textoDaListaDasPropostas(612, estado.propostas as never), haSegundos: 600 }];
    expect(await responderALista(TEL, "Mais barato")).toBe(true);
    expect(estado.fechos).toEqual([]);
    expect(estado.enviados.at(-1)).toMatch(/^Reservo .+ no pedido #612\? Responda SIM\.$/);
    expect(estado.pendentes).toHaveLength(1);
    expect(estado.pendentes[0]).toMatchObject({ tipo: "fecho", pedidoId: 612, peloCodigo: true });
  });

  it("«prefiro a X mas ainda estou a ver» não fecha", async () => {
    estado.propostas = duas();
    estado.fio = [{ direccao: "out", texto: textoDaListaDasPropostas(612, estado.propostas as never), haSegundos: 600 }];
    await responderALista(TEL, "Prefiro a Monos Fictícios mas ainda estou a ver, até quarta digo");
    expect(estado.fechos).toEqual([]);
  });

  it("só o SIM fecha; outra resposta acaba a pergunta e segue a conversa", async () => {
    estado.propostas = duas();
    const p = (estado.propostas as Array<{ negociacaoId: number; parceiro: string }>)[0];
    await aceitarAEscolha(TEL, 612, estado.propostas[0] as never, "teste");
    expect(estado.fechos).toEqual([]);
    expect(await responderAoSimDoFecho(TEL, "ainda estou a ver")).toBe(false);
    expect(estado.acabados).toEqual(["outra resposta"]);
    expect(estado.fechos).toEqual([]);
    await aceitarAEscolha(TEL, 612, estado.propostas[0] as never, "teste");
    expect(await responderAoSimDoFecho(TEL, "SIM")).toBe(true);
    expect(estado.fechos).toEqual([{ pedidoId: 612, negociacaoId: p.negociacaoId }]);
  });

  it("o SIM fora de prazo (mais de 24 h) não fecha", async () => {
    estado.propostas = duas();
    const velho = { tipo: "fecho", pedidoId: 612, negociacaoId: 3801, parceiro: "Recolhas Inventadas", total: 92.07, propostoEm: mais(TERCA, -25 * 60).toISOString(), peloCodigo: true };
    estado.registo = { ferramenta: "pendente", resultadoJson: JSON.stringify(velho) };
    expect(await responderAoSimDoFecho(TEL, "SIM")).toBe(false);
    expect(estado.fechos).toEqual([]);
  });

  it("o pendente do agente não é lido aqui (lê-o o agente)", async () => {
    const doAgente = { tipo: "fecho", pedidoId: 612, negociacaoId: 3801, parceiro: "Recolhas Inventadas", total: 92.07, propostoEm: TERCA.toISOString() };
    estado.registo = { ferramenta: "pendente", resultadoJson: JSON.stringify(doAgente) };
    expect(await responderAoSimDoFecho(TEL, "SIM")).toBe(false);
    expect(estado.acabados).toEqual([]);
  });

  it("o SIM lê-se antes do agente (a ponte) e antes das regras (o despacho)", () => {
    const ponte = lerCodigo("src/app/api/whatsapp/ponte/route.ts");
    expect(ponte.indexOf("responderAoSimDoFecho(telefone, junto)")).toBeGreaterThan(0);
    expect(ponte.indexOf("responderAoSimDoFecho(telefone, junto)")).toBeLessThan(ponte.indexOf("quemRespondeu = await responderAoClienteAoVivo("));
    const v = lerCodigo("src/lib/whatsapp-negociacao.ts");
    expect(v.indexOf("d111.responderAoSimDoFecho(telefone, conteudo.texto)")).toBeLessThan(v.indexOf("await d111.tratarADesistencia(telefone, conteudo.texto)"));
  });
});

function lerCodigo(rel: string): string {
  return readFileSync(join(process.cwd(), rel), "utf8").replace(/\r\n/g, "\n");
}
