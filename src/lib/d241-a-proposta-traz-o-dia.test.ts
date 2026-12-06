import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { comORelogioEm } from "./relogio-dos-testes";
import {
  DESTAQUE_DOS_DIAS,
  ESCOLHA_VAZIA,
  TITULO_DOS_DIAS,
  alternarODia,
  comOsDiasDoParceiro,
  diaPorExtenso,
  diasCurtos,
  diasDoParceiro,
  diasDoParceiroDoJson,
  diasParaEnviar,
  diasParaEscolher,
  instanteDoDia,
  lerDiasDaProposta,
  mudarODia,
  oQueOClienteLe,
  podeIrPorExtenso,
  type DiaDoParceiro,
} from "./dias-da-proposta";
import { diaDoParceiroEscolhido, oParceiroJaDisseODia } from "./dia-do-parceiro-na-escolha";
import { aceitar, propor, type Negociacao } from "./negociacao";
import { lerOsCartoes, mensagemEmCartoes } from "./propostas-em-cartoes";
import { mensagemDasPropostasVariada } from "./propostas-curtas";
import { propostasParaOCliente } from "./mensagem-das-propostas";
import { propostasParaOAgente } from "./vitoria-agente/propostas-do-agente";
import { correrFerramenta, estadoNovo, NOTA_DOS_DIAS_DA_PROPOSTA } from "./vitoria-agente/ferramentas";
import { AVISO_AO_MODELO } from "./vitoria-agente/aviso-ao-modelo";
import { CONVERSAS_DE_TESTE, ferramentasDoCaso, type CasoDeTeste } from "./vitoria-agente/conversas-de-teste";
import { VOU_PERGUNTAR_AOS_PARCEIROS } from "./vitoria-agente/disponibilidade";
import type { PerguntaAoParceiro } from "./vitoria-agente/pendentes";

/**
 * d241 — A PROPOSTA TRAZ O DIA (06-12-2026, M1 do plano de conversão).
 * Parceiros e pedidos inventados (o repositório é público).
 *
 * Metade das conversas perdidas pergunta «quando?». Agora o parceiro, ao
 * propor, diz (se quiser) 1–2 dias em que pode ir; a mensagem das propostas
 * diz «📅 Pode ir terça, 8/12, de manhã, ou quinta, 10/12, às 15h»; a Vitória
 * responde ao «quando?» com esses dias sem perguntar a ninguém; e se o cliente
 * escolhe a proposta e um desses dias, o dia vai no fecho (d131) e fica
 * `dataCombinada` com o SIM. A app antiga, sem o campo, continua a propor.
 */

const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");

/** Domingo, 06-12-2026, 10h00 em Lisboa (inverno: Lisboa = UTC). */
const DOMINGO = new Date("2026-12-06T10:00:00Z");
const TERCA_MANHA: DiaDoParceiro = { dia: "2026-12-08", periodo: "manha" };
const QUINTA_15H: DiaDoParceiro = { dia: "2026-12-10", hora: "15:00" };
const DIAS = [TERCA_MANHA, QUINTA_15H];

/* ── 1. O campo, validado ───────────────────────────────────────────────── */

describe("o que o parceiro manda", () => {
  it("sem o campo (app antiga) é null: nada muda; vazio, de propósito, é []", () => {
    expect(lerDiasDaProposta(undefined, DOMINGO)).toBeNull();
    expect(lerDiasDaProposta(null, DOMINGO)).toBeNull();
    expect(lerDiasDaProposta([], DOMINGO)).toEqual([]);
  });

  it("aceita até 2 dias, de amanhã a 30 dias, com manhã/tarde ou hora; o resto sai", () => {
    expect(
      lerDiasDaProposta(
        [
          { dia: "2026-12-06", periodo: "manha" }, // hoje: sem «no próprio dia»
          { dia: "2026-12-05" }, // passado
          { dia: "2027-02-01" }, // mais de 30 dias
          { dia: "2026-02-30" }, // não existe
          { dia: "2026-12-08", periodo: "manha" },
          { dia: "2026-12-08", periodo: "tarde" }, // repetido
          { dia: "2026-12-10", hora: "15h00", periodo: "manha" }, // a hora manda
          { dia: "2026-12-11", periodo: "tarde" }, // o 3.º não entra
        ],
        DOMINGO,
      ),
    ).toEqual(DIAS);
    expect(lerDiasDaProposta([{ dia: "2026-12-07", periodo: "noite" }], DOMINGO)).toEqual([{ dia: "2026-12-07" }]);
  });
});

/* ── 2. Na proposta: gravado na entrada que ele acabou de fazer ─────────── */

describe("os dias ficam na proposta (propostasJson), sem migração", () => {
  const vazia: Negociacao = { estado: "aberta", propostas: [] };

  it("propor com dias grava-os na proposta nova; a contraproposta do cliente não os apaga", () => {
    const r = propor(vazia, "profissional", 120, DOMINGO);
    if (!r.ok) throw new Error(r.erro);
    const comDias = comOsDiasDoParceiro(r.negociacao.propostas, lerDiasDaProposta(DIAS, DOMINGO));
    expect(comDias.at(-1)).toMatchObject({ por: "profissional", valor: 120, estado: "pendente", diasDoParceiro: DIAS });
    const c = propor({ ...r.negociacao, propostas: comDias }, "cliente", 100, DOMINGO);
    if (!c.ok) throw new Error(c.erro);
    expect(c.negociacao.propostas[0]).toMatchObject({ estado: "recusada", diasDoParceiro: DIAS });
    expect(diasDoParceiro(c.negociacao.propostas, DOMINGO)).toEqual(DIAS);
  });

  it("aceitar o valor do cliente com dias grava-os na entrada aceite", () => {
    const r = propor(vazia, "profissional", 120, DOMINGO);
    if (!r.ok) throw new Error(r.erro);
    const c = propor(r.negociacao, "cliente", 100, DOMINGO);
    if (!c.ok) throw new Error(c.erro);
    const a = aceitar(c.negociacao, "profissional", DOMINGO);
    if (!a.ok) throw new Error(a.erro);
    const com = comOsDiasDoParceiro(a.negociacao.propostas, lerDiasDaProposta([TERCA_MANHA], DOMINGO));
    expect(com.at(-1)).toMatchObject({ por: "cliente", estado: "aceite", diasDoParceiro: [TERCA_MANHA] });
  });

  it("app antiga (sem o campo): a proposta segue igual e vale o último que ele disse; [] apaga", () => {
    const antes = [{ por: "profissional", valor: 120, criadaEm: DOMINGO, estado: "recusada", diasDoParceiro: DIAS }];
    const nova = [...antes, { por: "profissional", valor: 110, criadaEm: DOMINGO, estado: "pendente" }];
    expect(comOsDiasDoParceiro(nova, lerDiasDaProposta(undefined, DOMINGO))).toEqual(nova);
    expect(diasDoParceiro(nova, DOMINGO)).toEqual(DIAS);
    expect(diasDoParceiro(comOsDiasDoParceiro(nova, []), DOMINGO)).toEqual([]);
    expect(diasDoParceiroDoJson(JSON.stringify([{ por: "profissional", valor: 90, criadaEm: DOMINGO, estado: "pendente" }]), DOMINGO)).toEqual([]);
    expect(diasDoParceiroDoJson("estragado", DOMINGO)).toEqual([]);
  });

  it("os dias que já passaram não contam", () => {
    const quarta = new Date("2026-12-09T10:00:00Z");
    expect(diasDoParceiro([{ diasDoParceiro: DIAS }], quarta)).toEqual([QUINTA_15H]);
  });

  it("as duas rotas da proposta lêem o campo e a app manda-o só se ele mexeu", () => {
    for (const f of ["src/app/api/profissionais/negociacao/route.ts", "src/app/api/negociacao/[token]/route.ts"]) {
      const s = ler(f);
      expect(s, f).toMatch(/comOsDiasDoParceiro\(resultado\.negociacao\.propostas, lerDiasDaProposta\(/);
      expect(s, f).toContain('corpo.accao === "propor" || corpo.accao === "aceitar"');
    }
    expect(diasParaEnviar(ESCOLHA_VAZIA)).toBeUndefined();
    const app = ler("app-pro/src/app/trabalho/[id].tsx");
    expect(app).toContain('dias: p.accao === "propor" || p.accao === "aceitar" ? diasParaEnviar(dias) : undefined');
    expect(app).toContain("<DiasDaProposta escolha={dias} aoMudar={setDias} />");
    const web = ler("src/app/profissionais/pedidos/[token]/NegociacaoProfissional.tsx");
    expect(web).toContain('dias: accao === "propor" || accao === "aceitar" ? diasParaEnviar(dias) : undefined');
    expect(web.match(/<CamposDosDias /g)?.length).toBe(2);
  });
});

/* ── 3. O ecrã (painel e app): a mesma escolha ──────────────────────────── */

describe("o campo «Dias em que pode ir (opcional)»", () => {
  comORelogioEm(DOMINGO);

  it("os textos, os 14 dias a partir de amanhã e no máximo 2", () => {
    expect(TITULO_DOS_DIAS).toBe("Dias em que pode ir (opcional)");
    expect(DESTAQUE_DOS_DIAS).toBe("Propostas com dia são escolhidas mais vezes.");
    const d = diasParaEscolher(new Date());
    expect(d).toHaveLength(14);
    expect(d[0]).toEqual({ dia: "2026-12-07", rotulo: "seg 7/12" });
    expect(d[1]).toEqual({ dia: "2026-12-08", rotulo: "ter 8/12" });
    let e = alternarODia(ESCOLHA_VAZIA, "2026-12-10");
    e = alternarODia(e, "2026-12-08");
    e = alternarODia(e, "2026-12-09"); // o 3.º não entra
    e = mudarODia(e, "2026-12-10", { quando: "hora", hora: "15:00" });
    expect(diasParaEnviar(e)).toEqual(DIAS);
    expect(oQueOClienteLe(e)).toBe("O cliente lê: «Pode ir terça, 8/12, de manhã, ou quinta, 10/12, às 15h.»");
    expect(diasParaEnviar(alternarODia(alternarODia(e, "2026-12-08"), "2026-12-10"))).toEqual([]);
  });
});

/* ── 4. O que o cliente lê ──────────────────────────────────────────────── */

describe("a mensagem das propostas diz o dia de cada parceiro (PT-PT, hora de Lisboa)", () => {
  comORelogioEm(DOMINGO);

  it("por extenso, com o dia da semana contado no calendário de Lisboa", () => {
    expect(diaPorExtenso(TERCA_MANHA)).toBe("terça, 8/12, de manhã");
    expect(diaPorExtenso(QUINTA_15H)).toBe("quinta, 10/12, às 15h");
    expect(diaPorExtenso({ dia: "2026-12-11", periodo: "tarde" })).toBe("sexta, 11/12, à tarde");
    expect(diaPorExtenso({ dia: "2026-12-12", hora: "09:30" })).toBe("sábado, 12/12, às 9h30");
    expect(podeIrPorExtenso(DIAS)).toBe("terça, 8/12, de manhã, ou quinta, 10/12, às 15h");
    expect(podeIrPorExtenso([])).toBeNull();
    expect(diasCurtos(DIAS)).toBe("ter 8/12 manhã · qui 10/12 15:00");
  });

  it("o instante: a hora de Lisboa (inverno = UTC, verão = UTC+1); manhã 9h, tarde 14h", () => {
    expect(instanteDoDia(TERCA_MANHA)?.toISOString()).toBe("2026-12-08T09:00:00.000Z");
    expect(instanteDoDia(QUINTA_15H)?.toISOString()).toBe("2026-12-10T15:00:00.000Z");
    expect(instanteDoDia({ dia: "2026-12-11", periodo: "tarde" })?.toISOString()).toBe("2026-12-11T14:00:00.000Z");
    expect(instanteDoDia({ dia: "2027-07-06", periodo: "manha" })?.toISOString()).toBe("2027-07-06T08:00:00.000Z");
  });

  it("o cartão leva «📅 Pode ir …» por baixo do valor; sem dias, como antes; a leitura dos cartões não muda", () => {
    const texto = mensagemEmCartoes({
      saudacao: "Olá! 👋",
      pedidoId: 9001,
      servico: "recolha de monos",
      propostas: [
        { parceiro: "Recolhas Tejo", total: 98.4, podeIr: podeIrPorExtenso(DIAS) },
        { parceiro: "Sado Serviços", total: 123 },
      ],
    });
    expect(texto).toContain("1️⃣ *Recolhas Tejo*\n      *98,40 €*\n      📅 Pode ir terça, 8/12, de manhã, ou quinta, 10/12, às 15h.\n\n2️⃣ *Sado Serviços*\n      *123,00 €*\n\n");
    expect(texto.match(/📅/g)?.length).toBe(1);
    expect(lerOsCartoes(texto)?.linhas).toEqual([
      { n: 1, parceiro: "Recolhas Tejo", valor: "98,40 €" },
      { n: 2, parceiro: "Sado Serviços", valor: "123,00 €" },
    ]);
  });

  it("das negociações à mensagem da rotina: o podeIr vem da proposta de cada parceiro", () => {
    const neg = (id: number, valor: number, dias?: DiaDoParceiro[]) => ({
      id,
      estado: "aberta",
      profissionalNome: id === 1 ? "Recolhas Tejo" : "Sado Serviços",
      propostasJson: JSON.stringify([{ por: "profissional", valor, criadaEm: DOMINGO, estado: "pendente", ...(dias ? { diasDoParceiro: dias } : {}) }]),
      createdAt: DOMINGO,
      taxaCliente: 0,
      taxaProfissional: 0.1,
    });
    const lista = propostasParaOCliente([neg(1, 80, DIAS), neg(2, 100)] as Parameters<typeof propostasParaOCliente>[0], DOMINGO);
    expect(lista.find((p) => p.profissional === "Recolhas Tejo")?.podeIr).toBe("terça, 8/12, de manhã, ou quinta, 10/12, às 15h");
    expect(lista.find((p) => p.profissional === "Sado Serviços")).not.toHaveProperty("podeIr");
    const msg = mensagemDasPropostasVariada({
      pedidoId: 9001,
      propostas: lista.map((x) => ({ negociacaoId: x.negociacaoId ?? null, parceiro: x.profissional, semIva: x.semIva, total: x.total, podeIr: x.podeIr ?? null })),
      agora: DOMINGO,
      nova: false,
      variante: "v1",
    });
    expect(msg).toContain("📅 Pode ir terça, 8/12, de manhã, ou quinta, 10/12, às 15h.");
    // A rotina e o «Enviar orçamento» da Mesa passam-no.
    expect(ler("src/lib/envio-das-propostas-ao-cliente-na-base.ts")).toContain("podeIr: x.podeIr ?? null");
    expect(ler("src/lib/texto-do-orcamento-da-mesa.ts")).toContain("podeIr: x.podeIr ?? null");
  });

  it("a Mesa mostra os dias do parceiro na proposta", () => {
    const mesa = ler("src/components/admin/AdminNegociacoesPanel.tsx");
    expect(mesa).toContain("pode ir {dias}");
    expect(mesa).toContain("Pode ir {podeIrPorExtenso(diasDoParceiroDoJson(negociacao.propostasJson, new Date()))}.");
  });
});

/* ── 5. «Quando?» respondido com os dias ────────────────────────────────── */

const DOIS = CONVERSAS_DE_TESTE[1];
const comDias = (c: CasoDeTeste, quais: Array<DiaDoParceiro[] | null>): CasoDeTeste => ({
  ...c,
  negociacoes: c.negociacoes.map((n, i) => {
    const lista = JSON.parse(String(n.propostasJson)) as Array<Record<string, unknown>>;
    const dias = quais[i];
    return { ...n, propostasJson: JSON.stringify(dias ? lista.map((p) => ({ ...p, diasDoParceiro: dias })) : lista) };
  }),
});
const propostasDe = (c: CasoDeTeste) => propostasParaOAgente(c.pedidoId, c.negociacoes, new Set(c.negociacoes.map((n) => Number(n.id))), c.pedido.baseDoPreco, DOMINGO);

describe("a Vitória responde ao «quando?» com os dias da proposta", () => {
  comORelogioEm(DOMINGO);

  it("as propostas do agente trazem podeIr (e listaParaOCliente o «📅 Pode ir …»)", async () => {
    const caso = comDias(DOIS, [DIAS, null]);
    const lista = propostasDe(caso);
    const tejo = lista.find((p) => p.parceiro === "Recolhas Tejo");
    expect(tejo?.podeIr).toBe("terça, 8/12, de manhã, ou quinta, 10/12, às 15h");
    expect(lista.find((p) => p.parceiro === "Sado Serviços")).not.toHaveProperty("podeIr");
    const r = await correrFerramenta("propostas_vivas", { pedido: DOIS.pedidoId }, ferramentasDoCaso(caso, { agora: DOMINGO, propostasParaEscolher: async () => lista }), estadoNovo());
    expect(JSON.stringify(r.resultado)).toContain("📅 Pode ir terça, 8/12, de manhã, ou quinta, 10/12, às 15h.");
  });

  it("todos com dias e um «quando?» geral: nada sai para os parceiros nem para a equipa", async () => {
    const caso = comDias(DOIS, [DIAS, [{ dia: "2026-12-09", periodo: "tarde" }]]);
    const lista = propostasDe(caso);
    const e = estadoNovo();
    const r = await correrFerramenta("perguntar_datas_aos_parceiros", { pedido: DOIS.pedidoId, quando: "" }, ferramentasDoCaso(caso, { agora: DOMINGO, propostasParaEscolher: async () => lista }), e);
    expect(e.pendente ?? null).toBeNull();
    expect(e.fraseObrigatoria ?? null).toBeNull();
    expect(e.passouAEquipa ?? null).toBeNull();
    expect(r.resultado).toMatchObject({ perguntaPreparada: false, nota: NOTA_DOS_DIAS_DA_PROPOSTA });
    expect(JSON.stringify(r.resultado)).toContain("quarta, 9/12, à tarde");
  });

  it("um com dias e outro sem: só o outro é perguntado, e o primeiro diz-se já", async () => {
    const caso = comDias(DOIS, [DIAS, null]);
    const lista = propostasDe(caso);
    const e = estadoNovo();
    const r = await correrFerramenta("perguntar_datas_aos_parceiros", { pedido: DOIS.pedidoId, quando: "esta semana" }, ferramentasDoCaso(caso, { agora: DOMINGO, propostasParaEscolher: async () => lista }), e);
    const p = e.pendente as PerguntaAoParceiro;
    expect(p.ronda?.map((x) => x.parceiro)).toEqual(["Sado Serviços"]);
    expect(e.fraseObrigatoria).toBe(VOU_PERGUNTAR_AOS_PARCEIROS);
    expect(r.resultado).toMatchObject({ jaDisseramOsDias: [{ parceiro: "Recolhas Tejo", podeIr: "terça, 8/12, de manhã, ou quinta, 10/12, às 15h" }] });
  });

  it("um dia que não é dos dele pergunta-se, como antes (d136)", () => {
    expect(oParceiroJaDisseODia(DIAS, "", DOMINGO)).toBe(true);
    expect(oParceiroJaDisseODia(DIAS, "terça", DOMINGO)).toBe(true);
    expect(oParceiroJaDisseODia(DIAS, "sábado", DOMINGO)).toBe(false);
    expect(oParceiroJaDisseODia(DIAS, "até quarta", DOMINGO)).toBe(true);
    expect(oParceiroJaDisseODia([QUINTA_15H], "até quarta", DOMINGO)).toBe(false);
    expect(oParceiroJaDisseODia([], "", DOMINGO)).toBe(false);
  });

  it("o aviso ao modelo diz a regra", () => {
    expect(AVISO_AO_MODELO).toContain("Pergunta «quando?» e uma proposta de propostas_vivas traz podeIr");
    expect(AVISO_AO_MODELO).toContain("sem perguntar a esse parceiro nem passar à equipa");
  });
});

/* ── 6. Aceitar com um dia do parceiro ──────────────────────────────────── */

describe("o cliente escolhe a proposta e um dos dias dele: o dia vai no fecho", () => {
  comORelogioEm(DOMINGO);

  it("um dia dele: o instante dele (manhã 9h, ou a hora dele); com a hora do cliente nesse dia, a do cliente", () => {
    expect(diaDoParceiroEscolhido("Fico com a da Recolhas Tejo, terça de manhã", DIAS, DOMINGO)).toEqual({
      em: "2026-12-08T09:00:00.000Z",
      dito: "terça, 8/12, de manhã",
    });
    expect(diaDoParceiroEscolhido("a primeira, dia 10/12", DIAS, DOMINGO)?.em).toBe("2026-12-10T15:00:00.000Z");
    expect(diaDoParceiroEscolhido("a primeira, terça às 10h", DIAS, DOMINGO)?.em).toBe("2026-12-08T10:00:00.000Z");
  });

  it("outro dia, ou nenhum dia: não se grava por aqui (nunca se escolhe por ele)", () => {
    expect(diaDoParceiroEscolhido("Fico com a da Recolhas Tejo, sábado", DIAS, DOMINGO)).toBeNull();
    expect(diaDoParceiroEscolhido("Fico com a da Recolhas Tejo", DIAS, DOMINGO)).toBeNull();
    expect(diaDoParceiroEscolhido("terça", [], DOMINGO)).toBeNull();
  });

  it("pelo caminho que já existe: o dia do fecho (d131/d136) e o dia dos contratados (d235)", () => {
    const ronda = ler("src/lib/vitoria-agente/pergunta-ao-parceiro-na-base.ts");
    expect(ronda).toContain("diaDoParceiroEscolhido(textoDoCliente, diasDoParceiroDoJson(");
    const wa = ler("src/lib/whatsapp-negociacao.ts");
    expect(wa).toContain("diaDoParceiroNosContratados(texto, pedidos, new Date())");
    expect(wa).toContain("const d = doParceiro ?? quandoSera(lidaAData, agora);");
    // O fecho grava a dataCombinada com o SIM (d131), e o dia dos contratados pela Agenda (d235).
    expect(wa).toMatch(/UPDATE negociacoes SET dataCombinada = \? WHERE id = \? AND pedidoId = \? AND estado = 'acordada'/);
    expect(ler("src/lib/dia-do-parceiro-nos-contratados-na-base.ts")).toContain("escolherOContratadoParaODia(");
  });
});
