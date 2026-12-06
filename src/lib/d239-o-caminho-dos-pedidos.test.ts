import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  caminhoDosPedidos,
  eRepetido,
  estadoFinal,
  intervaloDoPeriodo,
  mesAMes,
  mesesDesde,
  motivoDaPerda,
  pedidosDoPeriodo,
  servicoDoCaminho,
  type PedidoNoCaminho,
} from "./caminho-dos-pedidos";
import { motivoDoResumo } from "./caminho-dos-pedidos-na-base";
import { faixaDoTempo, horasUteis, primeiraPropostaEm, propostasPorPedido, temposDasPropostas } from "./tempos-das-propostas";

// relógio: datas explícitas — todas as contas recebem o instante.

const AGORA = new Date("2026-12-06T12:00:00Z");
const DIA = (d: string) => new Date(`${d}T10:00:00Z`);

let seq = 0;
function pedido(over: Partial<PedidoNoCaminho> = {}): PedidoNoCaminho {
  seq += 1;
  return {
    id: 1000 + seq,
    criadoEm: DIA("2026-11-20"),
    servico: "recolha_moveis",
    canal: "G",
    status: "novo",
    deTeste: false,
    motivoDoFecho: null,
    motivoEscrito: null,
    canceladoPeloCliente: false,
    canceladoNoSeguimento: false,
    arquivadoPor: null,
    comPropostas: false,
    aoCliente: false,
    contratado: false,
    concluido: false,
    confirmado: false,
    pago: false,
    queixa: false,
    estrelas: null,
    recomendou: false,
    ...over,
  };
}

const intervalo = intervaloDoPeriodo("desde-1-11", AGORA);

describe("d239 — o caminho dos pedidos: a conta fecha", () => {
  const lista = [
    pedido(), // em curso
    pedido({ comPropostas: true }), // em curso, com propostas
    pedido({ comPropostas: true, aoCliente: true, contratado: true }), // contratado por fazer
    pedido({ comPropostas: true, aoCliente: true, contratado: true, concluido: true, confirmado: true, pago: true, estrelas: 5, recomendou: true }),
    pedido({ contratado: true, concluido: true, estrelas: 2, queixa: true }), // combinado pela equipa
    pedido({ status: "cancelado", motivoDoFecho: "preco", comPropostas: true }),
    pedido({ status: "cancelado", motivoEscrito: "O cliente escolheu outra empresa", contratado: true }),
    pedido({ status: "cancelado" }), // sem motivo
    pedido({ status: "arquivado", motivoDoFecho: "sem_resposta", arquivadoPor: "validade" }),
    pedido({ status: "arquivado", concluido: true }), // arquivado com o trabalho feito: concluído
    pedido({ status: "cancelado", motivoDoFecho: "repetido" }), // fora
    pedido({ deTeste: true, status: "cancelado" }), // fora
  ];
  const c = caminhoDosPedidos(pedidosDoPeriodo(lista, intervalo), "desde-1-11", intervalo);

  it("chegaram = em curso + contratados por fazer + concluídos + cancelados + arquivados", () => {
    expect(c.conta.chegaram).toBe(10);
    expect(c.conta.soma).toBe(c.conta.chegaram);
    expect(c.conta.fecha).toBe(true);
    expect(c.final.em_curso.n).toBe(2);
    expect(c.final.contratado_por_fazer.n).toBe(1);
    expect(c.final.concluido.n).toBe(3);
    expect(c.final.cancelado.n).toBe(3);
    expect(c.final.arquivado.n).toBe(1);
  });

  it("os de teste e os repetidos ficam fora, contados à parte", () => {
    expect(c.foraDaConta.deTeste).toBe(1);
    expect(c.foraDaConta.repetidos.n).toBe(1);
    const todos = Object.values(c.final).flatMap((x) => x.ids);
    expect(todos).not.toContain(c.foraDaConta.repetidos.ids[0]);
  });

  it("o funil é cumulativo e nunca sobe", () => {
    const n = c.funil.map((f) => f.caixa.n);
    expect(c.funil.map((f) => f.id)).toEqual(["chegaram", "comPropostas", "aoCliente", "contratados", "concluidos", "pagos"]);
    for (let i = 1; i < n.length; i++) expect(n[i]).toBeLessThanOrEqual(n[i - 1]);
    expect(c.funil[0].dosChegados).toBe(100);
    expect(c.funil[0].doAnterior).toBeNull();
    // Concluídos: os três feitos (o cancelado contratado chegou a contratado, não a concluído).
    expect(c.funil.find((f) => f.id === "concluidos")!.caixa.n).toBe(3);
    expect(c.funil.find((f) => f.id === "contratados")!.caixa.n).toBe(5);
  });

  it("cada caixa traz os números dos pedidos, do maior para o menor", () => {
    expect(c.cancelados.caixa.ids.length).toBe(c.cancelados.caixa.n);
    expect([...c.cancelados.caixa.ids].sort((a, b) => b - a)).toEqual(c.cancelados.caixa.ids);
  });

  it("queixas e impressão: 4–5 positiva, 1–3 negativa", () => {
    expect(c.impressao.reclamacoes.n).toBe(1);
    expect(c.impressao.positivas.n).toBe(1);
    expect(c.impressao.negativas.n).toBe(1);
    expect(c.impressao.recomendacoes.n).toBe(1);
  });
});

describe("d239 — os motivos agrupados", () => {
  it("as frases da janela de cancelar vão para a sua categoria", () => {
    expect(motivoDaPerda(pedido({ motivoEscrito: "O cliente escolheu outra empresa" })).categoria).toBe("outra_empresa");
    expect(motivoDaPerda(pedido({ motivoEscrito: "Já foi feito por outra pessoa" })).categoria).toBe("outra_empresa");
    expect(motivoDaPerda(pedido({ motivoEscrito: "O cliente achou o preço alto" })).categoria).toBe("preco");
    expect(motivoDaPerda(pedido({ motivoEscrito: "O cliente desistiu" })).categoria).toBe("desistiu");
    expect(motivoDaPerda(pedido({ motivoEscrito: "Não conseguimos falar com o cliente" })).categoria).toBe("sem_resposta");
  });

  it("a escolha da lista do fecho conta; o texto da equipa com «fora da zona» também", () => {
    expect(motivoDaPerda(pedido({ motivoDoFecho: "ja_nao_precisa" })).categoria).toBe("desistiu");
    expect(motivoDaPerda(pedido({ motivoDoFecho: "sem_parceiro" })).categoria).toBe("sem_parceiro");
    expect(motivoDaPerda(pedido({ motivoDoFecho: "outro", motivoEscrito: "Morada fora da zona de trabalho" })).categoria).toBe("fora_da_zona");
  });

  it("as rotinas que arquivam sozinhas dizem-se no detalhe", () => {
    const m = motivoDaPerda(pedido({ status: "arquivado", motivoDoFecho: "sem_resposta", arquivadoPor: "pedir_o_que_falta" }));
    expect(m.categoria).toBe("sem_resposta");
    expect(m.detalhe).toMatch(/Pedir o que falta/);
    expect(motivoDaPerda(pedido({ arquivadoPor: "validade" })).detalhe).toMatch(/validade/);
  });

  it("sem motivo gravado nunca se empurra para outro", () => {
    expect(motivoDaPerda(pedido({ status: "cancelado" })).categoria).toBe("sem_motivo");
    // Um texto livre sem a escolha da lista não vira «outro».
    expect(motivoDaPerda(pedido({ status: "cancelado", motivoEscrito: "ligou a dizer que não" })).categoria).toBe("sem_motivo");
  });

  it("o cliente que cancelou sozinho conta à parte", () => {
    expect(motivoDaPerda(pedido({ canceladoPeloCliente: true })).categoria).toBe("cliente_cancelou");
    expect(estadoFinal(pedido({ status: "novo", canceladoPeloCliente: true }))).toBe("cancelado");
  });

  it("as percentagens dos motivos somam 100 % dos cancelados", () => {
    const lista = [
      pedido({ status: "cancelado", motivoDoFecho: "preco" }),
      pedido({ status: "cancelado", motivoDoFecho: "preco" }),
      pedido({ status: "cancelado", motivoDoFecho: "ja_nao_precisa" }),
      pedido({ status: "cancelado" }),
    ];
    const c = caminhoDosPedidos(lista, "desde-1-11", intervalo);
    expect(c.cancelados.motivos[0]).toMatchObject({ categoria: "preco", percentagem: 50 });
    expect(c.cancelados.motivos.reduce((s, m) => s + m.caixa.n, 0)).toBe(4);
    expect(c.ondeSePerde[0].categoria).toBe("preco");
    expect(c.ondeSePerde.length).toBeLessThanOrEqual(3);
  });

  it("cancelado fica cancelado — salvo trabalho confirmado ou pago", () => {
    expect(estadoFinal(pedido({ status: "cancelado", contratado: true, concluido: true }))).toBe("cancelado");
    expect(estadoFinal(pedido({ status: "cancelado", confirmado: true, concluido: true }))).toBe("concluido");
    expect(estadoFinal(pedido({ status: "rejeitado" }))).toBe("arquivado");
  });

  it("repetidos: pela lista do fecho ou pela frase", () => {
    expect(eRepetido({ motivoDoFecho: "repetido", motivoEscrito: null })).toBe(true);
    expect(eRepetido({ motivoDoFecho: null, motivoEscrito: "Pedido repetido" })).toBe(true);
    expect(eRepetido({ motivoDoFecho: "preco", motivoEscrito: null })).toBe(false);
  });

  it("o motivo escrito lê-se do resumo do registo", () => {
    expect(motivoDoResumo("Pedido cancelado por CLYON (equipa). Motivo: O cliente desistiu.")).toBe("O cliente desistiu");
    expect(motivoDoResumo("Pedido cancelado por CLYON (equipa).")).toBeNull();
  });
});

describe("d239 — períodos e filtros", () => {
  it("o período conta pelo dia em que o pedido chegou, em Lisboa", () => {
    const nov = intervaloDoPeriodo("mes-2026-11", AGORA);
    expect(nov.desde.toISOString()).toBe("2026-11-01T00:00:00.000Z");
    expect(nov.ate.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    const lista = [pedido({ criadoEm: DIA("2026-10-31") }), pedido({ criadoEm: DIA("2026-11-30") }), pedido({ criadoEm: DIA("2026-12-01") })];
    expect(pedidosDoPeriodo(lista, nov).length).toBe(1);
    expect(pedidosDoPeriodo(lista, intervaloDoPeriodo("7d", AGORA)).length).toBe(2);
  });

  it("filtra por serviço e por canal", () => {
    const lista = [pedido({ servico: "mudanca", canal: "A" }), pedido({ servico: "recolha_monos", canal: "G" }), pedido({ servico: "esvaziamento_casa", canal: "G" })];
    expect(pedidosDoPeriodo(lista, intervalo, { servico: "mudancas" }).length).toBe(1);
    expect(pedidosDoPeriodo(lista, intervalo, { canal: "G" }).length).toBe(2);
    expect(servicoDoCaminho("manutencao_casa")).toBe("manutencao_da_casa");
    expect(servicoDoCaminho("jardinagem")).toBe("outros");
  });

  it("mês a mês: do mais recente para o mais antigo, a conta de cada mês fecha", () => {
    const meses = mesesDesde(DIA("2026-10-15"), AGORA);
    expect(meses).toEqual(["2026-12", "2026-11", "2026-10"]);
    const lista = [pedido({ criadoEm: DIA("2026-10-20"), status: "cancelado" }), pedido({ criadoEm: DIA("2026-11-20"), concluido: true })];
    const linhas = mesAMes(lista, meses, AGORA);
    expect(linhas.find((l) => l.mes === "2026-10")).toMatchObject({ chegaram: 1, cancelados: 1 });
    expect(linhas.find((l) => l.mes === "2026-11")).toMatchObject({ chegaram: 1, concluidos: 1 });
  });
});

describe("d239 — no código", () => {
  const raiz = join(__dirname, "..", "..");
  const ler = (f: string) => readFileSync(join(raiz, f), "utf8").replace(/\r\n/g, "\n");

  it("o bloco está no topo da secção Leads, antes da tabela das origens", () => {
    const admin = ler("src/components/admin/LegacyAdminClient.tsx");
    const leads = admin.indexOf('activeSection === "leads" && (');
    expect(leads).toBeGreaterThan(-1);
    const caminho = admin.indexOf("<CaminhoDosPedidos token={token} />", leads);
    const origens = admin.indexOf("<OrigensDosClientes token={token} />", leads);
    expect(caminho).toBeGreaterThan(leads);
    expect(caminho).toBeLessThan(origens);
  });

  it("a rota pede sessão de administrador e a leitura da base nunca escreve", () => {
    expect(ler("src/app/api/admin/caminho-dos-pedidos/route.ts")).toMatch(/await requireAdmin\(req\)/);
    const base = ler("src/lib/caminho-dos-pedidos-na-base.ts");
    expect(base).not.toMatch(/\b(INSERT|UPDATE|DELETE|ALTER|CREATE TABLE|DROP)\b/);
  });

  it("o canal é o da tabela «De onde vêm os clientes»", () => {
    const base = ler("src/lib/caminho-dos-pedidos-na-base.ts");
    expect(base).toMatch(/canalDoCodigo\(codigo\)/);
    expect(base).toMatch(/codigoDoPedido\(/);
  });
});

describe("d239 R1 — quanto tempo até às propostas", () => {
  // Dezembro: Lisboa = UTC. 2026-12-07 é segunda-feira; 2026-12-06 domingo.
  const t = (s: string) => new Date(`${s}Z`);

  it("as horas contam-se só no atendimento (seg–sáb, 9h–20h de Lisboa)", () => {
    expect(horasUteis(t("2026-12-07T10:00:00"), t("2026-12-07T12:30:00"))).toBe(2.5);
    // Chega às 19h, propostas às 10h do dia seguinte: 1 h + 1 h.
    expect(horasUteis(t("2026-12-07T19:00:00"), t("2026-12-08T10:00:00"))).toBe(2);
    // Sábado 19h → segunda 10h: o domingo não conta.
    expect(horasUteis(t("2026-12-05T19:00:00"), t("2026-12-07T10:00:00"))).toBe(2);
    // De noite não passa tempo.
    expect(horasUteis(t("2026-12-07T21:00:00"), t("2026-12-08T08:00:00"))).toBe(0);
  });

  it("a 1.ª proposta conta as propostas dos parceiros, não só o valor acordado", () => {
    const m = propostasPorPedido([
      { pedidoId: 1, propostasJson: JSON.stringify([{ por: "profissional", valor: 50, criadaEm: "2026-12-07T11:00:00Z", estado: "pendente" }]), estado: "aberta", valorAcordado: null },
      { pedidoId: 1, propostasJson: JSON.stringify([{ por: "profissional", valor: 40, criadaEm: "2026-12-07T10:30:00Z", estado: "pendente" }]), estado: "aberta", valorAcordado: null },
      { pedidoId: 2, propostasJson: "[]", estado: "aberta", valorAcordado: null },
      { pedidoId: 3, propostasJson: "[]", estado: "acordada", valorAcordado: 60 },
      { pedidoId: 4, propostasJson: JSON.stringify([{ por: "profissional", valor: 1, criadaEm: "2026-12-07T10:00:00Z", estado: "pendente" }]), estado: "aberta", deTeste: true },
    ]);
    expect(m.get(1)?.comPropostas).toBe(true);
    expect(m.get(1)?.primeiraPropostaEm?.toISOString()).toBe("2026-12-07T10:30:00.000Z");
    expect(m.get(2)?.comPropostas).toBe(false);
    expect(m.get(3)?.comPropostas).toBe(true);
    expect(m.has(4)).toBe(false);
    expect(primeiraPropostaEm("não é json")).toBeNull();
  });

  it("medianas, a fatia em menos de 3 h e a conversão por faixa", () => {
    const base = { contratado: false, concluido: false };
    const r = temposDasPropostas([
      { id: 1, criadoEm: t("2026-12-07T10:00:00"), primeiraPropostaEm: t("2026-12-07T10:30:00"), aoClienteEm: t("2026-12-07T11:00:00"), ...base, contratado: true, concluido: true },
      { id: 2, criadoEm: t("2026-12-07T10:00:00"), primeiraPropostaEm: t("2026-12-07T11:00:00"), aoClienteEm: t("2026-12-07T15:00:00"), ...base, contratado: true },
      { id: 3, criadoEm: t("2026-12-07T10:00:00"), primeiraPropostaEm: null, aoClienteEm: t("2026-12-10T10:00:00"), ...base },
      { id: 4, criadoEm: t("2026-12-07T10:00:00"), primeiraPropostaEm: null, aoClienteEm: null, ...base },
    ]);
    expect(r.medianaPrimeiraPropostaHoras).toBe(0.8);
    expect(r.medianaAoClienteHoras).toBe(5);
    expect(r.meta).toEqual({ medianaAoClienteHoras: 2, cumpre: false });
    expect(r.aoClienteEm3h).toMatchObject({ n: 1, de: 3, ids: [1] });
    expect(faixaDoTempo(2.9)).toBe("ate3h");
    expect(faixaDoTempo(24)).toBe("de3a24h");
    expect(faixaDoTempo(24.5)).toBe("mais24h");
    const f = Object.fromEntries(r.porFaixa.map((x) => [x.faixa, x]));
    expect(f.ate3h).toMatchObject({ n: 1, contratados: 1, concluidos: 1, pctContratados: 100 });
    expect(f.de3a24h).toMatchObject({ n: 1, contratados: 1, concluidos: 0 });
    expect(f.mais24h).toMatchObject({ n: 1, contratados: 0 });
  });

  it("os dois painéis usam a mesma leitura das propostas (não há duas contas)", () => {
    const raiz = join(__dirname, "..", "..");
    const ler = (f: string) => readFileSync(join(raiz, f), "utf8");
    for (const f of ["src/lib/caminho-do-pedido-na-base.ts", "src/lib/caminho-dos-pedidos-na-base.ts"]) {
      expect(ler(f)).toMatch(/propostasDosPedidosDaBase\(/);
    }
    expect(ler("src/lib/caminho-do-pedido-na-base.ts")).toMatch(/temposDasPropostas\(/);
    expect(ler("src/lib/caminho-dos-pedidos.ts")).toMatch(/temposDasPropostas\(/);
  });
});
