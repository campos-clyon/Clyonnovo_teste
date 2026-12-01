import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  NADA_ACONTECEU,
  SO_PELO_AINDA_NAO_FOI_FEITO,
  fraseDoDesfeito,
  porqueNaoSeDesfaz,
  saidaDoConcluidoRecusada,
  statusDeVoltaDoConcluido,
  trabalhoConfirmadoDe,
  type TrabalhoConfirmado,
} from "./desfazer-concluido";
import { dividasDe, type TrabalhoNaCarteira } from "./carteira";
import { faseDoTrabalho } from "./trabalho";
import { estadoParaOProfissional } from "./pedido-arrumado";
import { separadorDe, trabalhoFechado } from "../../app-pro/src/lib/trabalhos";
import { oQueMudou, textoDoVoltouAosContratados } from "./avisos-do-profissional";

/*
 * d176 (CEO e dono, 01-12-2026) — «Ainda não foi feito»: desfazer um concluído
 * marcado por engano (o #697). Ver desfazer-concluido.ts.
 */

const semNotas = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

// O #697 como estava: acordado com o parceiro a 70 €, dado por feito e confirmado pela CLYON, sem prova.
const CONFIRMADO: TrabalhoConfirmado = {
  id: 4422,
  estado: "acordada",
  confirmadoEm: "2026-11-30T18:02:49.000Z",
  confirmadoPor: "clyon",
  execucaoEnviadaEm: "2026-11-30T18:02:49.000Z",
  provaJson: null,
  pagoEm: null,
  avaliadoEm: null,
  clienteDisseQuePagouEm: null,
  parceiroConfirmouEm: null,
  clientePagaAClyonEm: null,
};

describe("d176 — quando deixa desfazer", () => {
  it("sem dinheiro, faturas, nota nem referências: deixa", () => {
    expect(porqueNaoSeDesfaz({ statusDoPedido: "concluido", trabalho: CONFIRMADO, jaAconteceu: NADA_ACONTECEU })).toEqual([]);
  });

  it("não deixa com pagamento recebido, por qualquer porta", () => {
    const r = (t: Partial<TrabalhoConfirmado>, d: Partial<typeof NADA_ACONTECEU> = {}) =>
      porqueNaoSeDesfaz({ statusDoPedido: "concluido", trabalho: { ...CONFIRMADO, ...t }, jaAconteceu: { ...NADA_ACONTECEU, ...d } });
    expect(r({ pagoEm: "2026-12-01T10:00:00Z" })).toContain("o parceiro já foi pago");
    expect(r({ clientePagaAClyonEm: "2026-12-01T10:00:00Z" })).toContain("a CLYON já recebeu do cliente");
    expect(r({ clienteDisseQuePagouEm: "2026-12-01T10:00:00Z" })).toContain("o cliente já disse que pagou ao parceiro");
    expect(r({ parceiroConfirmouEm: "2026-12-01T10:00:00Z" })).toContain("o parceiro já confirmou que recebeu");
    expect(r({}, { pagamentosPagos: 1 })).toContain("tem um pagamento recebido");
    expect(r({}, { dividas: 1 })).toContain("a taxa ou o IVA já foram marcados como recebidos");
    expect(r({}, { comprovativos: 1 })).toContain("tem comprovativos de pagamento");
    expect(r({}, { movimentosDaCarteira: 1 })).toContain("tem movimentos na carteira do parceiro");
  });

  it("não deixa com faturas juntas nem com nota dada", () => {
    const d = porqueNaoSeDesfaz({ statusDoPedido: "concluido", trabalho: CONFIRMADO, jaAconteceu: { ...NADA_ACONTECEU, faturas: 2 } });
    expect(d).toEqual(["tem faturas juntas"]);
    const n = porqueNaoSeDesfaz({
      statusDoPedido: "concluido",
      trabalho: { ...CONFIRMADO, avaliadoEm: "2026-12-01T10:00:00Z" },
      jaAconteceu: NADA_ACONTECEU,
    });
    expect(n).toEqual(["já tem nota dada"]);
  });

  it("não deixa com uma referência por pagar (anula-se primeiro) nem com a referência da carteira do parceiro", () => {
    expect(porqueNaoSeDesfaz({ statusDoPedido: "concluido", trabalho: CONFIRMADO, jaAconteceu: { ...NADA_ACONTECEU, pagamentosPorPagar: 1 } })[0]).toMatch(
      /referência por pagar/,
    );
    expect(
      porqueNaoSeDesfaz({ statusDoPedido: "concluido", trabalho: CONFIRMADO, jaAconteceu: { ...NADA_ACONTECEU, naReferenciaDaCarteira: 1 } }),
    ).toEqual(["entra numa referência que o parceiro gerou na carteira"]);
    expect(porqueNaoSeDesfaz({ statusDoPedido: "concluido", trabalho: CONFIRMADO, jaAconteceu: { ...NADA_ACONTECEU, comissoes: 1 } })).toEqual([
      "entra numa comissão de assistente já paga",
    ]);
  });

  it("um pedido arrumado ou sem trabalho confirmado não tem concluído para desfazer", () => {
    expect(porqueNaoSeDesfaz({ statusDoPedido: "cancelado", trabalho: CONFIRMADO, jaAconteceu: NADA_ACONTECEU })).toHaveLength(1);
    expect(porqueNaoSeDesfaz({ statusDoPedido: "concluido", trabalho: null, jaAconteceu: NADA_ACONTECEU })).toEqual([
      "não tem um trabalho confirmado para desfazer",
    ]);
    expect(trabalhoConfirmadoDe([{ ...CONFIRMADO, estado: "morta" }, { ...CONFIRMADO, confirmadoEm: null }])).toBeNull();
    expect(trabalhoConfirmadoDe([{ ...CONFIRMADO, id: 1, estado: "morta" }, CONFIRMADO])?.id).toBe(4422);
  });

  it("o pedido volta ao estado de quem o tem", () => {
    expect(statusDeVoltaDoConcluido(15)).toBe("atribuido");
    expect(statusDeVoltaDoConcluido(null)).toBe("sem_assistente");
  });
});

describe("d176 — a guarda de estado (d27): concluído só volta atrás por esta porta", () => {
  it("nos editores, concluído → aberto recusa; arrumar ou ficar concluído deixa", () => {
    for (const s of ["pendente", "sem_assistente", "atribuido", "em_analise", "aprovado", "novo"]) {
      expect(saidaDoConcluidoRecusada("concluido", s), s).toBe(SO_PELO_AINDA_NAO_FOI_FEITO);
    }
    for (const s of ["concluido", "arquivado", "cancelado", "rejeitado", undefined]) {
      expect(saidaDoConcluidoRecusada("concluido", s), String(s)).toBeNull();
    }
    expect(saidaDoConcluidoRecusada("atribuido", "pendente")).toBeNull();
  });

  it("os dois editores do pedido usam a guarda antes de gravar", () => {
    const um = semNotas(ler("src/app/api/admin/pedidos/[id]/route.ts"));
    const i = um.indexOf("saidaDoConcluidoRecusada(order.status, body.status)");
    expect(i).toBeGreaterThan(-1);
    expect(i).toBeLessThan(um.indexOf("await updateSimulatorOrder("));
    const lista = semNotas(ler("src/app/api/admin/pedidos/route.ts"));
    const j = lista.indexOf("saidaDoConcluidoRecusada(antes.status, fields.status)");
    expect(j).toBeGreaterThan(-1);
    expect(j).toBeLessThan(lista.indexOf("await updateSimulatorOrder("));
  });

  it("só desfazer-concluido-na-base.ts escreve `confirmadoEm = NULL` (a confirmação não anda para trás por outro lado)", () => {
    const ficheiros: string[] = [];
    const andar = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) andar(p);
        else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)) ficheiros.push(p);
      }
    };
    andar(join(process.cwd(), "src"));
    const com = ficheiros.filter((f) => /confirmadoEm\s*=\s*NULL/.test(semNotas(readFileSync(f, "utf8"))));
    expect(com.map((f) => f.replace(/\\/g, "/").replace(/^.*\/src\//, "src/")).sort()).toEqual([
      "src/lib/db.ts",
      "src/lib/desfazer-concluido-na-base.ts",
    ]);
    // Em db.ts, só as duas linhas que limpam uma negociação inteira para outro
    // começo (o upsert da negociação e o «passar a outro profissional»), com a
    // prova e o pagamento — nunca uma confirmação a andar para trás. Uma terceira chumba.
    const db = semNotas(ler("src/lib/db.ts"));
    const linhas = db.split(/\r?\n/).filter((l) => /confirmadoEm\s*=\s*NULL/.test(l));
    expect(linhas).toHaveLength(2);
    for (const l of linhas) expect(l).toMatch(/pagoEm = NULL/);
  });

  it("o UPDATE confere tudo no WHERE e só tira o «dado por entregue» sem prova do parceiro", () => {
    const base = semNotas(ler("src/lib/desfazer-concluido-na-base.ts"));
    const u = base.slice(base.indexOf("UPDATE negociacoes"), base.indexOf("UPDATE simulatorOrders"));
    expect(u).toMatch(/AND estado = 'acordada' AND confirmadoEm IS NOT NULL/);
    for (const c of ["pagoEm IS NULL", "avaliadoEm IS NULL", "clientePagaAClyonEm IS NULL", "clienteDisseQuePagouEm IS NULL", "parceiroConfirmouEm IS NULL"]) {
      expect(u, c).toContain(c);
    }
    expect(u).toContain("execucaoEnviadaEm = IF(provaJson IS NULL, NULL, execucaoEnviadaEm)");
    // O pedido só sai de «concluído» (nunca de um arrumado).
    expect(base).toMatch(/UPDATE simulatorOrders SET status = \?, concluidoEm = NULL, updatedAt = NOW\(\)\s+WHERE id = \? AND status = 'concluido'/);
    // Nada se apaga.
    expect(base).not.toMatch(/DELETE\s+FROM/i);
  });
});

/* ── A base, com uma ligação fingida ──────────────────────────────────────── */

const estado = vi.hoisted(() => ({
  sql: [] as Array<{ sql: string; args: unknown[] }>,
  registos: [] as Array<Record<string, unknown>>,
  historico: [] as string[],
  commit: 0,
  rollback: 0,
  contagens: {} as Record<string, number>,
  negociacao: null as Record<string, unknown> | null,
  pedido: { id: 697, status: "concluido", assignedToId: null } as Record<string, unknown> | null,
  enviados: [] as Array<{ chave: string; enviadoEm: string }>,
}));

vi.mock("@/lib/db", () => {
  const conn = {
    beginTransaction: async () => {},
    commit: async () => {
      estado.commit++;
    },
    rollback: async () => {
      estado.rollback++;
    },
    release: () => {},
    execute: async (sql: string, args: unknown[] = []) => {
      estado.sql.push({ sql, args });
      if (/FROM simulatorOrders WHERE id = \? LIMIT 1 FOR UPDATE/.test(sql)) return [estado.pedido ? [estado.pedido] : [], []];
      if (/FROM negociacoes n LEFT JOIN providers/.test(sql)) return [estado.negociacao ? [estado.negociacao] : [], []];
      if (/^SELECT COUNT\(\*\)/.test(sql.trim())) {
        const k = Object.keys(estado.contagens).find((t) => sql.includes(t));
        return [[{ n: k ? estado.contagens[k] : 0 }], []];
      }
      if (/FROM assistenteAvisos/.test(sql)) return [estado.enviados, []];
      if (/^UPDATE negociacoes/.test(sql.trim())) return [{ affectedRows: estado.negociacao ? 1 : 0 }, []];
      if (/^UPDATE simulatorOrders/.test(sql.trim())) return [{ affectedRows: 1 }, []];
      return [[], []];
    },
  };
  return {
    ensureNegociacoesTable: async () => {},
    ensureSimulatorOrdersTable: async () => {},
    ensureRegistoTable: async () => {},
    getPool: async () => ({ getConnection: async () => conn }),
    registarNaTransaccao: async (_c: unknown, linha: Record<string, unknown>) => {
      estado.registos.push(linha);
    },
    appendOrderHistory: async (_id: number, e: { message: string }) => {
      estado.historico.push(e.message);
    },
  };
});

describe("d176 — desfazer na base (o #697)", () => {
  beforeEach(() => {
    estado.sql = [];
    estado.registos = [];
    estado.historico = [];
    estado.commit = 0;
    estado.rollback = 0;
    estado.contagens = {};
    estado.enviados = [];
    estado.pedido = { id: 697, status: "concluido", assignedToId: null };
    estado.negociacao = {
      ...CONFIRMADO,
      valorAcordado: "70.00",
      parceiro: "Parceiro Teste",
      pagamentoParaQue: "com_factura",
      pagamentoComo: "ao_profissional",
      pagamentoDeclaradoEm: "2026-11-30T18:02:49.000Z",
      pagamentoDeclaradoPor: "Colaborador",
      feitoEm: "2026-11-30T18:02:49.000Z",
    };
  });

  it("volta a acordado com o mesmo parceiro e valor, sai de «concluído», e fica no histórico e no registo", async () => {
    const { desfazerConcluido } = await import("./desfazer-concluido-na-base");
    const r = await desfazerConcluido(697, "CLYON (Colaborador)", new Date("2026-12-01T12:40:00Z"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.negociacaoId).toBe(4422);
    expect(r.valor).toBe(70);
    expect(r.statusDeVolta).toBe("sem_assistente");
    expect(r.ficaEntregue).toBe(false);
    expect(estado.commit).toBe(1);
    expect(estado.rollback).toBe(0);
    const u = estado.sql.find((s) => s.sql.trim().startsWith("UPDATE negociacoes"));
    expect(u?.sql).toContain("confirmadoEm = NULL");
    expect(u?.args).toEqual([4422, 697]);
    const p = estado.sql.find((s) => s.sql.trim().startsWith("UPDATE simulatorOrders"));
    expect(p?.args).toEqual(["sem_assistente", 697]);
    // Histórico: quem e quando, em hora de Lisboa (inverno: = UTC).
    expect(estado.historico).toHaveLength(1);
    expect(estado.historico[0]).toMatch(/^Concluído desfeito por CLYON \(Colaborador\) em 01\/12\/2026 · 12:40 — o trabalho ainda não foi feito\./);
    expect(estado.historico[0]).toContain("volta a acordada com Parceiro Teste por 70,00 €, à espera do dia do trabalho");
    // Registo permanente com os valores de antes — nada se perde.
    expect(estado.registos).toHaveLength(1);
    expect(estado.registos[0].acontecimento).toBe("execucao_desfeita");
    expect(estado.registos[0].detalhe).toMatchObject({ pedidoStatusAntes: "concluido", confirmadoPor: "clyon", pagamentoParaQue: "com_factura" });
    // Diz o que já tinha saído; não envia nada.
    expect(r.jaSaiu[0]).toMatch(/aviso «trabalho confirmado» ao parceiro/);
  });

  it("diz se o agradecimento ou a avaliação da Vitória já tinham saído ao cliente", async () => {
    estado.enviados = [{ chave: "obrigado:4422", enviadoEm: "2026-12-01T09:10:00Z" }];
    const { desfazerConcluido } = await import("./desfazer-concluido-na-base");
    const r = await desfazerConcluido(697, "CLYON (Colaborador)");
    expect(r.ok && r.jaSaiu.some((j) => j.startsWith("o agradecimento da Vitória ao cliente"))).toBe(true);
  });

  it("com fatura junta: recusa, não escreve nada e diz porquê", async () => {
    estado.contagens = { faturasDoTrabalho: 1 };
    const { desfazerConcluido } = await import("./desfazer-concluido-na-base");
    const r = await desfazerConcluido(697, "CLYON (Colaborador)");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(409);
    expect(r.erro).toBe("O concluído do pedido #697 não se desfaz: tem faturas juntas.");
    expect(estado.sql.some((s) => /^UPDATE/.test(s.sql.trim()))).toBe(false);
    expect(estado.rollback).toBe(1);
    expect(estado.historico).toHaveLength(0);
  });

  it("com pagamento recebido ou nota dada: recusa", async () => {
    const { desfazerConcluido } = await import("./desfazer-concluido-na-base");
    estado.contagens = { "estado = 'pago'": 1 };
    let r = await desfazerConcluido(697, "x");
    expect(!r.ok && r.razoes).toEqual(["tem um pagamento recebido"]);
    estado.contagens = {};
    estado.negociacao = { ...estado.negociacao, avaliadoEm: "2026-12-01T09:00:00Z" };
    r = await desfazerConcluido(697, "x");
    expect(!r.ok && r.razoes).toEqual(["já tem nota dada"]);
    expect(estado.sql.some((s) => /^UPDATE/.test(s.sql.trim()))).toBe(false);
  });

  it("com a prova do parceiro, ela fica: volta a «feito, por confirmar»", async () => {
    estado.negociacao = { ...estado.negociacao, provaJson: '{"fotos":["a.jpg"]}' };
    const { desfazerConcluido } = await import("./desfazer-concluido-na-base");
    const r = await desfazerConcluido(697, "x");
    expect(r.ok && r.ficaEntregue).toBe(true);
    expect(estado.historico[0]).toContain("com a prova que o parceiro enviou à espera de confirmação");
  });
});

describe("d176 — o que o concluído disparou volta sozinho com as colunas", () => {
  const n697 = {
    negociacaoId: 4422,
    estado: "acordada",
    valorAcordado: 70,
    taxaCliente: 0,
    taxaProfissional: 0.1,
    noNovoModelo: true,
    formaDePagamento: "na_plataforma",
    negociacaoCriadaEm: "2026-11-28T09:48:13.000Z",
    pagoEm: null,
  };
  const agora = new Date("2026-12-01T12:40:00Z");

  it("a taxa a passar à CLYON (8,61 €) existe com o concluído e desaparece ao desfazer", () => {
    const antes = dividasDe(
      [{ ...n697, confirmadoEm: "2026-11-30T18:02:49.000Z", execucaoEnviadaEm: "2026-11-30T18:02:49.000Z" } as unknown as TrabalhoNaCarteira],
      agora,
    );
    expect(antes).toHaveLength(1);
    expect(antes[0].totalDaDivida).toBeCloseTo(8.61, 2);
    const depois = dividasDe([{ ...n697, confirmadoEm: null, execucaoEnviadaEm: null } as unknown as TrabalhoNaCarteira], agora);
    expect(depois).toEqual([]);
  });

  it("a app Pro volta a ver o trabalho como marcado (Contratados), não terminado", () => {
    const desfeito = { estado: "acordada", confirmadoEm: null, execucaoEnviadaEm: null, pagoEm: null };
    expect(faseDoTrabalho(desfeito as never)).toBe("a_executar");
    expect(estadoParaOProfissional(desfeito, "sem_assistente")).toBe("acordada");
    expect(trabalhoFechado({ estado: "acordada", fase: "a_executar", confirmadoEm: null, pagoEm: null })).toBe(false);
    expect(separadorDe({ estado: "acordada", confirmadoEm: null, pagoEm: null, propostas: null } as never)).toBe("contratados");
    // Antes de desfazer, estava nos Terminados.
    expect(separadorDe({ estado: "acordada", confirmadoEm: "2026-11-30T18:02:49.000Z", pagoEm: null, propostas: null } as never)).toBe("terminados");
  });
});

describe("d176 — o botão", () => {
  it("está nos dois cartões (Mesa e Trabalhos CLYON) e pergunta antes de chamar a rota", () => {
    const botao = semNotas(ler("src/components/admin/AindaNaoFoiFeito.tsx"));
    expect(botao).toContain("window.confirm(perguntaAntesDeDesfazer(pedidoId, parceiro))");
    expect(botao.indexOf("window.confirm(")).toBeLessThan(botao.indexOf('fetch("/api/admin/negociacoes/desfazer-concluido"'));
    expect(botao).toContain("Ainda não foi feito");
    expect(semNotas(ler("src/components/admin/AdminNegociacoesPanel.tsx"))).toMatch(/\{concluido && acordada\?\.confirmadoEm && \(\s*<AindaNaoFoiFeito/);
    expect(semNotas(ler("src/components/admin/TrabalhoClyon.tsx"))).toMatch(/\{a\?\.confirmadoEm && \(\s*<AindaNaoFoiFeito/);
  });

  it("a rota só chama a porta única, com o colaborador da sessão, e só avisa o parceiro (d185)", () => {
    const rota = semNotas(ler("src/app/api/admin/negociacoes/desfazer-concluido/route.ts"));
    expect(rota).toContain("requireAdmin(req)");
    expect(rota).toContain("desfazerConcluido(pedidoId, `CLYON (${colab?.nome ?? \"a equipa\"})`)");
    expect(rota).not.toMatch(/avisar|sendPush|enviar|WhatsApp/i);
    const base = semNotas(ler("src/lib/desfazer-concluido-na-base.ts"));
    // d185: um só aviso, ao parceiro, por push (e o sino vê a fase voltar), depois do commit; ao cliente, nada.
    const avisos = base.match(/avisar\w*\(|sendPush|enviarTexto|enviarAviso/g) ?? [];
    expect([...new Set(avisos)]).toEqual(["avisarProfissionalDoDesfeitoPorPush("]);
    expect(base.indexOf("await avisarProfissionalDoDesfeitoPorPush(")).toBeGreaterThan(base.indexOf("await conn.commit()"));
    expect(textoDoVoltouAosContratados(697)).toBe("O trabalho #697 voltou aos Contratados — ainda não foi feito.");
  });
});

describe("d185 — o parceiro sabe que o trabalho voltou aos Contratados", () => {
  it("o sino (painel e app) diz «voltou aos Contratados — ainda não foi feito», e não «Foi contratado»", () => {
    const { avisos } = oQueMudou(new Map([[1, "confirmado"]]), [{ negociacaoId: 1, pedidoId: 697, fase: "a_executar" }], new Date("2026-12-01T12:00:00Z"));
    expect(avisos).toHaveLength(1);
    expect(avisos[0].texto).toBe("O trabalho #697 voltou aos Contratados — ainda não foi feito.");
  });
});
