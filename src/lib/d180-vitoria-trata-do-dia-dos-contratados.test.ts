import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  correuBem,
  diaNaConversa,
  horaNaFrase,
  lerODiaDoCliente,
  linhaNaMesa,
  oQueFazerNaPassagem,
  pedidoDaMensagemDoDia,
  pedeAHora,
  respostaDoCliente,
  situacaoDoContratado,
  textoAoParceiroDoCorreuBem,
  textoDaConfirmacao,
  textoDaConfirmacaoDaConversa,
  textoDaHora,
  textoDoCorreuBem,
  textoDoDiaPassado,
  textoDoDiaQueJaPassou,
  textoDoEsclarecimento,
  textoDoPedidoDoDia,
  textoSemProblema,
  type ContratadoParaAVitoria,
  type MensagemDaConversa,
  type QuemNoTexto,
  aoParceiro,
  comOParceiro,
  doParceiro,
  oParceiro,
} from "./dia-dos-contratados-da-vitoria";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { textoDoLembrete, textoDoUltimoAviso, type DadosDoLembrete } from "./validade-do-orcamento";
import { correrODia, type ContratadoNaBase, type DependenciasDoDia } from "./dia-dos-contratados-da-vitoria-na-base";
import { correrOSemDia, type DependenciasDoSemDia, type TrabalhoParaOSemDia } from "./trabalho-sem-dia";
import { CAPACIDADES, interruptoresPorOmissao } from "./assistente-interruptores";
import { paraTeclado } from "./whatsapp-cloud";

/*
 * d180 — A VITÓRIA TRATA DO DIA DOS CONTRATADOS (01-12-2026, o dono e o CEO).
 * «Nunca falar em cancelar — o objectivo é o trabalho acontecer.» A leitura das
 * datas (claras e ambíguas, passado e futuro, «amanhã», a meia-noite de
 * Lisboa), o dia que não se sobrescreve, uma mensagem por dia, três tentativas
 * e a equipa, e o dia passado que nunca dá o trabalho por concluído.
 * Dezembro: Lisboa = UTC. Telemóvel de exemplo.
 */

const z = (iso: string) => new Date(`${iso}Z`);
// Terça-feira, 1 de Dezembro de 2026, 10h00 em Lisboa.
const TERCA = z("2026-12-01T10:00:00");
const TEL = "351912345678";
const Q: QuemNoTexto = { pedidoId: 710, servico: "recolha_monos", parceiro: "Recolhas Exemplo", cliente: "ana silva" };

function contratado(x: Partial<ContratadoParaAVitoria> = {}): ContratadoParaAVitoria {
  return { negociacaoId: 31, pedidoId: 710, dataCombinada: null, contratadaEm: z("2026-11-30T10:00:00"), ...x };
}

/* ── Ler as datas ───────────────────────────────────────────────────────── */

describe("lerODiaDoCliente: o claro grava-se, o resto pergunta-se", () => {
  it("dia e hora claros, no relógio de Lisboa", () => {
    const sab = lerODiaDoCliente("Pode ser sábado às 10h", TERCA);
    expect(sab).toMatchObject({ tipo: "dia_e_hora", dia: "2026-12-05", hora: "10:00" });
    expect(sab.tipo === "dia_e_hora" && sab.em.toISOString()).toBe("2026-12-05T10:00:00.000Z");
    expect(lerODiaDoCliente("amanhã às 15h30", TERCA)).toMatchObject({ tipo: "dia_e_hora", dia: "2026-12-02", hora: "15:30" });
    expect(lerODiaDoCliente("dia 5 às 9h", TERCA)).toMatchObject({ tipo: "dia_e_hora", dia: "2026-12-05", hora: "09:00" });
    expect(lerODiaDoCliente("5/12 às 14:00, obrigada", TERCA)).toMatchObject({ tipo: "dia_e_hora", dia: "2026-12-05", hora: "14:00" });
    expect(lerODiaDoCliente("Quinta-feira, 10 de dezembro, pelas 9h", TERCA)).toMatchObject({ tipo: "dia_e_hora", dia: "2026-12-10", hora: "09:00" });
  });

  it("a meia-noite de Lisboa: «amanhã» é o amanhã de Lisboa, no Inverno e no Verão", () => {
    // 23h30 de terça em Lisboa (Inverno = UTC): amanhã é quarta, 2/12.
    expect(lerODiaDoCliente("amanhã às 10h", z("2026-12-01T23:30:00"))).toMatchObject({ tipo: "dia_e_hora", dia: "2026-12-02" });
    // 23h30 UTC de 14/07 já é 00h30 de 15/07 em Lisboa (Verão = UTC+1): amanhã é 16/07, e as 10h são 09h UTC.
    const verao = lerODiaDoCliente("amanhã às 10h", z("2026-07-14T23:30:00"));
    expect(verao).toMatchObject({ tipo: "dia_e_hora", dia: "2026-07-16" });
    expect(verao.tipo === "dia_e_hora" && verao.em.toISOString()).toBe("2026-07-16T09:00:00.000Z");
  });

  it("só o dia, só a hora, ou ainda não sabe", () => {
    expect(lerODiaDoCliente("sábado de manhã", TERCA)).toEqual({ tipo: "so_dia", dia: "2026-12-05" });
    expect(lerODiaDoCliente("Pode ser na sexta", TERCA)).toEqual({ tipo: "so_dia", dia: "2026-12-04" });
    expect(lerODiaDoCliente("às 10h", TERCA)).toEqual({ tipo: "so_hora", hora: 10, minuto: 0 });
    expect(lerODiaDoCliente("Ainda não sei, depois digo", TERCA)).toEqual({ tipo: "ainda_nao_sabe" });
  });

  it("o ambíguo nunca se grava", () => {
    for (const frase of [
      "para a semana",
      "de manhã",
      "sexta ou sábado às 10h",
      "até sexta às 10h",
      "não posso sábado às 10h",
      "sábado depois das 14h",
      "sábado entre as 9 e as 11",
      "sábado às 3h",
      "hoje às 11h", // muito em cima: o parceiro tem de o saber a tempo
    ]) {
      expect(lerODiaDoCliente(frase, TERCA).tipo, frase).toBe("ambiguo");
    }
  });

  it("o passado não se grava", () => {
    expect(lerODiaDoCliente("foi ontem", TERCA).tipo).toBe("passado");
    expect(lerODiaDoCliente("hoje às 9h", TERCA).tipo).toBe("passado");
    expect(lerODiaDoCliente("dia 30/11 às 10h", TERCA).tipo).not.toBe("dia_e_hora");
  });

  it("um número solto não é uma hora", () => {
    expect(horaNaFrase("são 3 sofás e 2 colchões")).toBeNull();
    expect(horaNaFrase("4.º andar")).toBeNull();
    expect(horaNaFrase("às 10")).toEqual({ hora: 10, minuto: 0, vaga: false });
    expect(horaNaFrase("10h30")).toEqual({ hora: 10, minuto: 30, vaga: false });
    expect(horaNaFrase("ao meio-dia")).toEqual({ hora: 12, minuto: 0, vaga: false });
  });
});

/* ── A situação ─────────────────────────────────────────────────────────── */

describe("situacaoDoContratado", () => {
  it("sem dia, sem hora, dia passado, ou nada a fazer", () => {
    expect(situacaoDoContratado(contratado(), TERCA)).toBe("sem_dia");
    // Meia-noite de Lisboa = o dia sem a hora.
    expect(situacaoDoContratado(contratado({ dataCombinada: z("2026-12-04T00:00:00") }), TERCA)).toBe("sem_hora");
    expect(situacaoDoContratado(contratado({ dataCombinada: z("2026-11-30T10:00:00") }), TERCA)).toBe("dia_passado");
    expect(situacaoDoContratado(contratado({ dataCombinada: z("2026-12-03T10:00:00") }), TERCA)).toBeNull();
    // Hoje, já com a hora passada: ainda é o dia (o parceiro é perguntado hoje; a Vitória só amanhã).
    expect(situacaoDoContratado(contratado({ dataCombinada: z("2026-12-01T08:00:00") }), TERCA)).toBeNull();
    expect(situacaoDoContratado(contratado({ feito: true }), TERCA)).toBeNull();
  });
});

/* ── Os prazos: 1 por dia, 3 tentativas, e a equipa ─────────────────────── */

describe("oQueFazerNaPassagem: dia 1, 3, 6, e a equipa no dia a seguir à 3.ª", () => {
  const t = contratado();
  it("a 1.ª no dia a seguir à contratação, não no próprio", () => {
    expect(oQueFazerNaPassagem(t, null, z("2026-11-30T15:00:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(t, null, TERCA)).toEqual({ tipo: "pedir", tentativa: 1 });
  });
  it("nunca duas no mesmo dia, e a 2.ª dois dias depois", () => {
    const e = { tentativa1Em: TERCA };
    expect(oQueFazerNaPassagem(t, e, z("2026-12-01T17:00:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(t, e, z("2026-12-02T10:00:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(t, e, z("2026-12-03T10:00:00"))).toEqual({ tipo: "pedir", tentativa: 2 });
  });
  it("a 3.ª três dias depois da 2.ª, e a equipa no dia a seguir à 3.ª", () => {
    const e2 = { tentativa1Em: TERCA, tentativa2Em: z("2026-12-03T10:00:00") };
    expect(oQueFazerNaPassagem(t, e2, z("2026-12-05T10:00:00")).tipo).toBe("nada");
    // 6/12 é domingo (d186): a 3.ª fica para segunda, 7/12, às 9h.
    expect(oQueFazerNaPassagem(t, e2, z("2026-12-06T10:00:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(t, e2, z("2026-12-07T09:00:00"))).toEqual({ tipo: "pedir", tentativa: 3 });
    const e3 = { ...e2, tentativa3Em: z("2026-12-07T09:00:00") };
    expect(oQueFazerNaPassagem(t, e3, z("2026-12-07T18:00:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(t, e3, z("2026-12-08T10:00:00")).tipo).toBe("equipa");
    // Uma 4.ª nunca existe.
    expect(oQueFazerNaPassagem(t, e3, z("2026-12-20T10:00:00")).tipo).toBe("equipa");
    expect(oQueFazerNaPassagem(t, { ...e3, equipaEm: z("2026-12-07T10:00:00") }, z("2026-12-20T10:00:00")).tipo).toBe("nada");
  });
  it("só das 9h às 20h de Lisboa", () => {
    expect(oQueFazerNaPassagem(t, null, z("2026-12-01T08:59:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(t, null, z("2026-12-01T20:00:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(t, null, z("2026-12-01T08:59:00"), { ignorarAHora: true }).tipo).toBe("pedir");
  });
  it("d186: nunca ao domingo — sai na segunda às 9h (também o «Mandar já» e o dia passado)", () => {
    // Contratado sexta 4/12: a 1.ª sai no sábado (o sábado é dia do cliente).
    const sexta = contratado({ contratadaEm: z("2026-12-04T10:00:00") });
    const dom = z("2026-12-06T10:00:00");
    const r = oQueFazerNaPassagem(t, null, dom);
    expect(r.tipo).toBe("nada");
    expect(r.tipo === "nada" && r.porque).toMatch(/domingo.*segunda às 9h/);
    expect(oQueFazerNaPassagem(t, { mandarJaEm: dom }, dom).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(t, { mandarJaEm: dom }, z("2026-12-07T08:59:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(t, { mandarJaEm: dom }, z("2026-12-07T09:00:00"))).toEqual({ tipo: "pedir", tentativa: 1 });
    expect(oQueFazerNaPassagem(sexta, null, z("2026-12-05T10:00:00"))).toEqual({ tipo: "pedir", tentativa: 1 });
    // O ensaio da Mesa diz o passo seguinte mesmo ao domingo (sai quando a janela abrir).
    expect(oQueFazerNaPassagem(t, null, dom, { ignorarAHora: true }).tipo).toBe("pedir");
    // Dia marcado sábado 5/12: a pergunta cairia domingo às 11h — sai segunda às 9h.
    const sab = contratado({ dataCombinada: z("2026-12-05T10:00:00") });
    expect(oQueFazerNaPassagem(sab, null, z("2026-12-06T11:00:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(sab, null, z("2026-12-07T08:59:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(sab, null, z("2026-12-07T09:00:00"))).toEqual({ tipo: "dia_passado" });
    // E sobre o dia a seguir a um dia útil, continuam as 11h.
    const qua = contratado({ dataCombinada: z("2026-12-02T10:00:00") });
    expect(oQueFazerNaPassagem(qua, null, z("2026-12-03T10:00:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(qua, null, z("2026-12-03T11:00:00"))).toEqual({ tipo: "dia_passado" });
  });
  it("d186: a d180 lê a janela do cliente (não a de contacto), num teste que lê a fonte", () => {
    const fonte = readFileSync("src/lib/dia-dos-contratados-da-vitoria.ts", "utf8").replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "");
    expect(fonte).toMatch(/naJanelaDoClienteAutomatica\(agora\)/);
    expect(fonte).not.toMatch(/naJanelaDeContacto\(/);
  });
  it("o «Mandar já» e o pedido do parceiro adiantam; o «Parar» cala", () => {
    expect(oQueFazerNaPassagem(t, { mandarJaEm: TERCA }, z("2026-11-30T15:00:00"))).toEqual({ tipo: "pedir", tentativa: 1 });
    expect(oQueFazerNaPassagem(t, null, z("2026-11-30T15:00:00"), { clientePedidoPeloParceiro: true })).toEqual({ tipo: "pedir", tentativa: 1 });
    expect(oQueFazerNaPassagem(t, { tentativa1Em: TERCA, mandarJaEm: TERCA }, z("2026-12-02T10:00:00"))).toEqual({ tipo: "pedir", tentativa: 2 });
    expect(oQueFazerNaPassagem(t, { paradoEm: TERCA }, z("2026-12-05T10:00:00")).tipo).toBe("nada");
  });
  it("o dia passado: no dia seguinte, a partir das 11h, uma vez", () => {
    const p = contratado({ dataCombinada: z("2026-11-30T10:00:00") });
    expect(oQueFazerNaPassagem(p, null, z("2026-12-01T10:30:00")).tipo).toBe("nada");
    expect(oQueFazerNaPassagem(p, null, z("2026-12-01T11:00:00"))).toEqual({ tipo: "dia_passado" });
    expect(oQueFazerNaPassagem(p, { passadoEm: z("2026-12-01T11:00:00") }, z("2026-12-02T11:00:00")).tipo).toBe("nada");
    // Passou há mais de 10 dias: está na Mesa, com a equipa.
    expect(oQueFazerNaPassagem(contratado({ dataCombinada: z("2026-11-15T10:00:00") }), null, z("2026-12-01T12:00:00")).tipo).toBe("nada");
  });
});

/* ── Ler a conversa antes de escrever ───────────────────────────────────── */

describe("diaNaConversa: o dia que o cliente já deu e ninguém gravou", () => {
  const desde = z("2026-11-30T10:00:00");
  const m = (direccao: string, texto: string, iso: string): MensagemDaConversa => ({ direccao, texto, em: z(iso) });

  it("claro, depois da contratação e sem nada a contrariar: grava", () => {
    const fio = [m("out", "Ficou contratado.", "2026-11-30T10:00:00"), m("in", "Pode ser sábado às 10h?", "2026-11-30T12:00:00"), m("out", "Obrigada!", "2026-11-30T12:01:00")];
    const r = diaNaConversa(fio, desde, TERCA);
    expect(r.tipo).toBe("claro");
    expect(r.tipo === "claro" && r.em.toISOString()).toBe("2026-12-05T10:00:00.000Z");
  });
  it("antes da contratação não conta", () => {
    expect(diaNaConversa([m("in", "sábado às 10h", "2026-11-29T12:00:00")], desde, TERCA).tipo).toBe("nada");
  });
  it("uma mensagem nossa com outro dia, ou ele a desdizer, e já não se grava", () => {
    expect(diaNaConversa([m("in", "sábado às 10h", "2026-11-30T12:00:00"), m("out", "O parceiro só pode domingo, 6/12.", "2026-11-30T13:00:00")], desde, TERCA).tipo).toBe("nada");
    expect(diaNaConversa([m("in", "sábado às 10h", "2026-11-30T12:00:00"), m("in", "afinal não posso, depois digo", "2026-11-30T13:00:00")], desde, TERCA).tipo).toBe("nada");
  });
  it("o último dito manda; se o último é ambíguo, nada", () => {
    const r = diaNaConversa([m("in", "sábado às 10h", "2026-11-30T12:00:00"), m("in", "melhor domingo às 11h", "2026-11-30T13:00:00")], desde, TERCA);
    expect(r.tipo === "claro" && r.em.toISOString()).toBe("2026-12-06T11:00:00.000Z");
    expect(diaNaConversa([m("in", "sábado às 10h", "2026-11-30T12:00:00"), m("in", "ou para a semana", "2026-11-30T13:00:00")], desde, TERCA).tipo).toBe("nada");
  });
  it("o dia que a equipa anunciou ao cliente na conversa e ninguém pôs na Agenda (o caso do #694)", () => {
    const fio = [
      m("in", "Só posso no dia 9/12 ou depois.", "2026-11-30T11:00:00"),
      m("out", "[à mão] Olá! Obrigado pela confirmação. A recolha de monos fica marcada para quarta-feira, 9 de dezembro, às 09:00. Peças a mais pela tabela (15 €, 30 €). As propostas valem até 04/12.", "2026-11-30T12:00:00"),
      m("in", "Ok obrigada", "2026-11-30T12:05:00"),
    ];
    const r = diaNaConversa(fio, desde, TERCA);
    expect(r).toMatchObject({ tipo: "claro", porQuem: "equipa" });
    expect(r.tipo === "claro" && r.em.toISOString()).toBe("2026-12-09T09:00:00.000Z");
    // Anunciado pouco antes de a equipa carregar em «Escolher» também conta (24 h de folga, só as nossas).
    const antes = diaNaConversa([m("out", "Fica marcada para quarta-feira, 9 de dezembro, às 09:00.", "2026-11-30T08:00:00")], desde, TERCA);
    expect(antes.tipo).toBe("claro");
    expect(diaNaConversa([m("in", "quarta, 9/12 às 9h", "2026-11-30T08:00:00")], desde, TERCA).tipo).toBe("nada");
    // Uma mensagem nossa que fala de datas sem anunciar o dia não conta.
    expect(diaNaConversa([m("out", "As propostas ficam válidas até sexta, 04/12, às 18h.", "2026-11-30T12:00:00")], desde, TERCA).tipo).toBe("nada");
  });

  it("um dia que entretanto passou já não se grava", () => {
    expect(diaNaConversa([m("in", "amanhã às 10h", "2026-11-29T12:00:00")], z("2026-11-29T10:00:00"), TERCA).tipo).toBe("nada");
  });
});

/* ── A resposta do cliente ──────────────────────────────────────────────── */

describe("respostaDoCliente", () => {
  const sd = { pedidoId: 710, situacao: "sem_dia" as const };
  it("dia e hora gravam; só o dia pergunta a hora; a hora junta-se ao dia pendente", () => {
    expect(respostaDoCliente("sábado às 10h", sd, TERCA)).toMatchObject({ tipo: "gravar" });
    expect(respostaDoCliente("sábado", sd, TERCA)).toEqual({ tipo: "pedir_hora", dia: "2026-12-05" });
    const r = respostaDoCliente("às 9h30", { ...sd, diaPendente: "2026-12-05" }, TERCA);
    expect(r.tipo === "gravar" && r.em.toISOString()).toBe("2026-12-05T09:30:00.000Z");
    // Só falta a hora: o dia é o do trabalho.
    const h = respostaDoCliente("10h", { pedidoId: 710, situacao: "sem_hora", diaDoTrabalho: "2026-12-04" }, TERCA);
    expect(h.tipo === "gravar" && h.em.toISOString()).toBe("2026-12-04T10:00:00.000Z");
  });
  it("o ambíguo pede uma vez, e à segunda vai à equipa", () => {
    expect(respostaDoCliente("para a semana", sd, TERCA)).toEqual({ tipo: "esclarecer" });
    expect(respostaDoCliente("para a semana", { ...sd, jaEsclareceu: true }, TERCA).tipo).toBe("equipa");
  });
  it("«ainda não sei» é um «sem problema»; um obrigado não pede resposta", () => {
    expect(respostaDoCliente("Ainda não sei, depois aviso", sd, TERCA)).toEqual({ tipo: "sem_problema" });
    expect(respostaDoCliente("Ok obrigada 👍", sd, TERCA)).toEqual({ tipo: "silencio" });
  });
  it("uma pergunta ou uma queixa vão à equipa", () => {
    expect(respostaDoCliente("Quanto fica ao todo?", sd, TERCA).tipo).toBe("equipa");
  });
  it("o dia passado: «correu bem» e «sim» pedem o «Está feito» ao parceiro; «não veio ninguém» vai à equipa; um dia novo grava", () => {
    const dp = { pedidoId: 595, situacao: "dia_passado" as const };
    expect(respostaDoCliente("Correu tudo bem, obrigada", dp, TERCA)).toEqual({ tipo: "correu_bem" });
    expect(respostaDoCliente("Sim!", dp, TERCA)).toEqual({ tipo: "correu_bem" });
    expect(respostaDoCliente("Já levaram tudo", dp, TERCA)).toEqual({ tipo: "correu_bem" });
    expect(respostaDoCliente("Não veio ninguém", dp, TERCA).tipo).toBe("equipa");
    expect(respostaDoCliente("ainda não foi feito", dp, TERCA).tipo).not.toBe("correu_bem");
    // «Não deu» + um dia claro é o dia novo: reagenda-se.
    expect(respostaDoCliente("Não deu jeito, pode ser sábado às 10h?", dp, TERCA)).toMatchObject({ tipo: "gravar" });
    // «Não posso sábado» não é um dia: pergunta-se.
    expect(respostaDoCliente("Não posso sábado às 10h", dp, TERCA).tipo).toBe("esclarecer");
    expect(correuBem("correu mal")).toBe(false);
  });
});

/* ── Os textos ──────────────────────────────────────────────────────────── */

describe("os textos: parceiro, nunca «cancelar», horas de Lisboa, reconhecidos na resposta", () => {
  const sab = z("2026-12-05T10:00:00");
  const marcado = z("2026-12-03T10:00:00");
  const todos = [
    textoDoPedidoDoDia(1, Q),
    textoDoPedidoDoDia(2, Q),
    textoDoPedidoDoDia(3, Q),
    textoDoPedidoDoDia(1, Q, "hora", z("2026-12-04T00:00:00")),
    textoDoPedidoDoDia(2, Q, "hora", z("2026-12-04T00:00:00")),
    textoDoPedidoDoDia(3, Q, "hora", z("2026-12-04T00:00:00")),
    textoDoDiaPassado(Q, marcado),
    textoDaConfirmacao(Q, sab),
    textoDaConfirmacaoDaConversa(Q, sab),
    textoDaHora(Q, "2026-12-05"),
    textoDoEsclarecimento(Q),
    textoDoDiaQueJaPassou(Q),
    textoSemProblema(Q),
    textoDoCorreuBem(Q),
    textoAoParceiroDoCorreuBem(710),
  ];

  it("nunca «cancelar» nem «desistir», nunca «profissional», nunca «no próprio dia», sem valores", () => {
    for (const t of todos) {
      expect(t).not.toMatch(/cancel|desist|profissional|pr[óo]prio dia|€|euro|sem IVA/i);
    }
  });

  it("os textos do CEO, ajustados à voz dela", () => {
    expect(textoDoPedidoDoDia(1, Q)).toBe(
      "Olá, Ana! Aqui é a Vitória, a assistente automática da CLYON. O seu pedido #710 (recolha de monos) está reservado com o parceiro Recolhas Exemplo. Só falta escolher o dia. Que dia e hora lhe dão mais jeito? Pode ser esta semana ou mais à frente: diga-me e eu confirmo com o parceiro.",
    );
    expect(textoDoPedidoDoDia(3, Q)).toContain("pode também ligar-nos: 931 632 622");
    expect(textoDoDiaPassado(Q, marcado)).toContain("estava marcado para quinta-feira, 3/12, às 10:00. Correu tudo bem?");
    expect(textoDaConfirmacao(Q, sab)).toBe(
      "Obrigada, Ana! O pedido #710 ficou marcado para sábado, 5/12, às 10:00, e o parceiro Recolhas Exemplo já foi avisado. Se o parceiro não puder nesse dia, falamos consigo. Perto da data, envio-lhe um lembrete.",
    );
  });

  it("a hora é a de Lisboa também no Verão", () => {
    expect(textoDaConfirmacao(Q, z("2026-07-16T09:00:00"))).toContain("quinta-feira, 16/7, às 10:00");
  });

  it("as mensagens que esperam resposta são reconhecidas pelo pedido, mesmo depois do teclado", () => {
    for (const t of todos.slice(0, 7).concat([textoDaHora(Q, "2026-12-05"), textoDoEsclarecimento(Q), textoDoDiaQueJaPassou(Q), textoSemProblema(Q)])) {
      const comPedido = t.includes("#710") ? t : `${t} (pedido #710)`;
      expect(pedidoDaMensagemDoDia(paraTeclado(comPedido)), t).toBe(710);
    }
    expect(pedidoDaMensagemDoDia(paraTeclado(textoDaConfirmacao(Q, sab)))).toBeNull();
    expect(pedidoDaMensagemDoDia("Olá! O parceiro do seu pedido #558 ainda não conseguiu falar consigo para combinar o dia. Que dia e hora lhe dão jeito?")).toBe(558);
    expect(pedeAHora(paraTeclado(textoDaHora(Q, "2026-12-05")))).toBe(true);
  });

  it("a linha da Mesa", () => {
    expect(linhaNaMesa({ tentativa1Em: z("2026-12-02T10:00:00"), tentativa2Em: z("2026-12-04T10:00:00") })).toBe("Vitória pediu o dia a 02/12 · 2.ª a 04/12");
    expect(linhaNaMesa({ diaGravadoEm: z("2026-12-02T10:00:00"), diaGravado: sab } as never)).toBe("Dia marcado pela Vitória a 02/12 (sábado, 5/12, às 10:00)");
  });
});

/* ── A passagem, com a base fingida ─────────────────────────────────────── */

function naBase(x: Partial<ContratadoNaBase> = {}): ContratadoNaBase {
  return {
    ...contratado(),
    providerId: 7,
    parceiro: "Recolhas Exemplo",
    emailParceiro: null,
    telefoneParceiro: null,
    querWhatsApp: false,
    servico: "recolha_monos",
    cliente: "Ana",
    telemovel: TEL,
    deTeste: false,
    variosDias: false,
    ...x,
  };
}

function mundo(trabalhos: ContratadoNaBase[], extra: Partial<DependenciasDoDia> = {}) {
  const enviadas: Array<{ tel: string; texto: string }> = [];
  const gravados: Array<{ pedidoId: number; em: Date }> = [];
  const reservas = new Map<string, Date>();
  const historico: string[] = [];
  const equipa: string[] = [];
  const d: DependenciasDoDia = {
    agora: TERCA,
    ensaio: false,
    contratados: async () => trabalhos,
    estados: async () => new Map(),
    pedidosPeloParceiro: async () => new Set(),
    porqueNaoEscreve: async () => null,
    jaSaiuHoje: async () => false,
    conversa: async () => [],
    ultimaMudanca: async () => null,
    reservar: async (t, chave, coluna) => {
      const k = `${t.negociacaoId}|${chave}|${coluna}`;
      if (reservas.has(k)) return false;
      reservas.set(k, TERCA);
      return true;
    },
    desfazer: async (t, chave, coluna) => {
      reservas.delete(`${t.negociacaoId}|${chave}|${coluna}`);
    },
    marcar: async () => {},
    gravar: async (t, em) => {
      gravados.push({ pedidoId: t.pedidoId, em });
      return "gravado";
    },
    enviar: async (tel, texto) => {
      enviadas.push({ tel, texto });
      return true;
    },
    retomar: async () => {},
    passarAEquipa: async (_tel, motivo) => {
      equipa.push(motivo);
    },
    historico: async (_p, l) => {
      historico.push(l);
    },
    ...extra,
  };
  return { d, enviadas, gravados, reservas, historico, equipa };
}

describe("correrODia", () => {
  it("pede o dia (1.ª), uma vez: a segunda passagem do mesmo dia não repete", async () => {
    const m = mundo([naBase()]);
    await correrODia(m.d);
    await correrODia(m.d);
    expect(m.enviadas).toHaveLength(1);
    expect(m.enviadas[0].texto).toContain("Só falta escolher o dia");
  });

  it("uma mensagem automática por dia: com outra já enviada hoje, espera", async () => {
    const m = mundo([naBase()], { jaSaiuHoje: async () => true });
    const r = await correrODia(m.d);
    expect(m.enviadas).toHaveLength(0);
    expect(r.linhas[0].oQue).toContain("já saiu hoje");
  });

  it("dois contratados do mesmo número: uma mensagem só nesta passagem", async () => {
    const m = mundo([naBase(), naBase({ negociacaoId: 32, pedidoId: 705 })]);
    await correrODia(m.d);
    expect(m.enviadas).toHaveLength(1);
  });

  it("com o dia claro na conversa: grava e confirma, sem perguntar", async () => {
    const m = mundo([naBase()], {
      conversa: async () => [{ direccao: "in", texto: "Pode ser sábado às 10h", em: z("2026-11-30T12:00:00") }],
    });
    await correrODia(m.d);
    expect(m.gravados.map((g) => g.em.toISOString())).toEqual(["2026-12-05T10:00:00.000Z"]);
    expect(m.enviadas).toHaveLength(1);
    expect(m.enviadas[0].texto).toContain("como ficou combinado");
  });

  it("não sobrescreve: se o dia mudou entretanto (conflito), não confirma nada e desfaz a reserva", async () => {
    const m = mundo([naBase()], {
      conversa: async () => [{ direccao: "in", texto: "sábado às 10h", em: z("2026-11-30T12:00:00") }],
      gravar: async () => "conflito",
    });
    const r = await correrODia(m.d);
    expect(m.enviadas).toHaveLength(0);
    expect(r.linhas[0].oQue).toContain("o dia mudou entretanto");
    expect([...m.reservas.keys()].some((k) => k.endsWith("confirmacaoEm"))).toBe(false);
  });

  it("com dois contratados do mesmo número, o dia da conversa não se grava (pode ser do outro)", async () => {
    const m = mundo([naBase(), naBase({ negociacaoId: 32, pedidoId: 705, dataCombinada: z("2026-12-09T10:00:00") })], {
      conversa: async () => [{ direccao: "in", texto: "sábado às 10h", em: z("2026-11-30T12:00:00") }],
    });
    await correrODia(m.d);
    expect(m.gravados).toHaveLength(0);
    expect(m.enviadas[0].texto).toContain("Só falta escolher o dia");
  });

  it("no ensaio nada sai e nada se grava — só a linha do que faria", async () => {
    const m = mundo([naBase(), naBase({ negociacaoId: 40, pedidoId: 595, telemovel: "351910000001", dataCombinada: z("2026-11-30T10:00:00") })], {
      ensaio: true,
      conversa: async (tel) => (tel === TEL ? [{ direccao: "in", texto: "sábado às 10h", em: z("2026-11-30T12:00:00") }] : []),
    });
    const r = await correrODia({ ...m.d, agora: z("2026-12-01T12:00:00") });
    expect(m.enviadas).toHaveLength(0);
    expect(m.gravados).toHaveLength(0);
    expect(m.reservas.size).toBe(0);
    expect(r.linhas.map((l) => l.oQue)).toEqual([
      "gravar sábado, 5/12, às 10:00 (da mensagem do cliente de 30/11) e confirmar",
      "perguntar se correu bem (ou outro dia)",
    ]);
  });

  it("três tentativas e passa à equipa (nunca uma 4.ª)", async () => {
    const e = { tentativa1Em: TERCA, tentativa2Em: z("2026-12-03T10:00:00"), tentativa3Em: z("2026-12-06T10:00:00") };
    const m = mundo([naBase()], { agora: z("2026-12-07T10:00:00"), estados: async () => new Map([["31|sem_dia", e]]) });
    await correrODia(m.d);
    expect(m.enviadas).toHaveLength(0);
    expect(m.equipa).toHaveLength(1);
    expect(m.equipa[0]).toContain("3 vezes");
  });

  it("a conversa com a equipa, o «não contactar», teste e vários dias: não escreve", async () => {
    const m = mundo([naBase(), naBase({ negociacaoId: 50, deTeste: true }), naBase({ negociacaoId: 51, variosDias: true }), naBase({ negociacaoId: 52, telemovel: null })], {
      porqueNaoEscreve: async () => ({ porque: "a conversa está com a equipa" }),
    });
    const r = await correrODia(m.d);
    expect(m.enviadas).toHaveLength(0);
    expect(r.linhas.map((l) => l.oQue)).toEqual([
      "não escreve: a conversa está com a equipa",
      "não escreve: conta de teste",
      "não escreve: trabalho de vários dias (fica com a equipa)",
      "não escreve: sem telemóvel português",
    ]);
  });

  it("o dia passado pergunta se correu bem — e nunca dá o trabalho por concluído", async () => {
    const m = mundo([naBase({ dataCombinada: z("2026-11-30T10:00:00") })], { agora: z("2026-12-01T12:00:00") });
    await correrODia(m.d);
    expect(m.enviadas).toHaveLength(1);
    expect(m.enviadas[0].texto).toContain("Correu tudo bem?");
    expect(m.gravados).toHaveLength(0);
  });

  it("uma mensagem que não saiu desfaz a reserva (a passagem seguinte tenta)", async () => {
    const m = mundo([naBase()], { enviar: async () => false });
    await correrODia(m.d);
    expect(m.reservas.size).toBe(0);
  });
});

/* ── A d138: a Vitória trata, a equipa não entra ao 4.º dia ─────────────── */

describe("a d138 com a Vitória a tratar", () => {
  const t: TrabalhoParaOSemDia = {
    negociacaoId: 31,
    pedidoId: 710,
    providerId: 7,
    parceiro: "Recolhas Exemplo",
    telefoneParceiro: null,
    emailParceiro: null,
    querWhatsApp: false,
    telefoneCliente: "+351 912 345 678",
    dataCombinada: null,
    contratadaEm: z("2026-11-25T10:00:00"),
  };
  const deps = (aVitoriaTrata?: (x: TrabalhoParaOSemDia) => boolean) => {
    const equipa: string[] = [];
    const d: DependenciasDoSemDia = {
      agora: TERCA,
      trabalhos: async () => [t],
      etapas: async () => new Map([["31:dia", { avisoEm: z("2026-11-25T10:00:00"), lembreteEm: z("2026-11-26T10:00:00"), clientePedidoEm: z("2026-11-26T11:00:00") }]]),
      reservar: async () => true,
      enviarAoParceiro: async () => [],
      passarAEquipa: async (_t, motivo) => {
        equipa.push(motivo);
      },
      naoContactar: async () => false,
      enviarAoCliente: async () => {
        equipa.push("cliente");
        return true;
      },
      historico: async () => {},
      aVitoriaTrata,
    };
    return { d, equipa };
  };
  it("sem a Vitória: ao 4.º dia, à equipa (como sempre)", async () => {
    const x = deps();
    await correrOSemDia(x.d);
    expect(x.equipa.some((m) => m.includes("Sem data"))).toBe(true);
  });
  it("com a Vitória: nem a equipa ao 4.º dia, nem a pergunta antiga ao cliente", async () => {
    const x = deps(() => true);
    await correrOSemDia(x.d);
    expect(x.equipa).toEqual([]);
  });
});

/* ── O interruptor e as guardas no código ───────────────────────────────── */

describe("o interruptor e o código", () => {
  it("a capacidade existe e nasce desligada", () => {
    expect(CAPACIDADES).toContain("dia_dos_contratados");
    expect(interruptoresPorOmissao().dia_dos_contratados).toBe(false);
  });

  const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");
  const BASE = semComentarios(readFileSync("src/lib/dia-dos-contratados-da-vitoria-na-base.ts", "utf8"));

  it("a Vitória nunca dá um trabalho por feito, confirmado ou pago", () => {
    expect(BASE).not.toMatch(/(execucaoEnviadaEm|confirmadoEm|pagoEm|feitoEm)\s*=\s*(UTC_TIMESTAMP|NOW|\?)/);
    expect(BASE).not.toMatch(/confirmarDandoPorEntregue|darPorEntreguePelaClyon|marcarTrabalhoComoFeito/);
  });

  it("a gravação só passa com o dia que ela leu (nunca por cima de um dia marcado entretanto)", () => {
    expect(BASE).toMatch(/dataCombinada = \?"\s*:\s*"dataCombinada IS NULL"/);
  });

  it("a resposta lê-se depois do cancelamento, na conversa de sempre", () => {
    const N = readFileSync("src/lib/whatsapp-negociacao.ts", "utf8");
    const i = N.indexOf("await tratarOCancelamentoPeloCliente(telefone, conteudo.texto)");
    const j = N.indexOf("responderAoDiaDosContratados(telefone, conteudo.texto)");
    expect(i).toBeGreaterThan(-1);
    expect(j).toBeGreaterThan(i);
  });

  it("a passagem do assistente corre-a, e a d138 pergunta-lhe quem ela trata", () => {
    expect(readFileSync("src/app/api/cron/assistente/route.ts", "utf8")).toContain("correrODiaDosContratados()");
    expect(readFileSync("src/lib/trabalho-sem-dia-na-base.ts", "utf8")).toContain("contratadosQueAVitoriaTrata");
  });
});

/* ── d180 v2 (01-12-2026): a gramática, sem escassez, «confirmo», as traduções ── */

describe("d180 v2 — os textos corrigidos (a auditoria dos textos da Vitória)", () => {
  const sab = z("2026-12-05T10:00:00");
  const quinta = z("2026-12-03T10:00:00");
  const sexta = z("2026-12-04T00:00:00");
  /** Com e sem o nome do parceiro, com ponto no nome, com e sem serviço, com e sem o nome do cliente. */
  const QUEM: Record<string, QuemNoTexto> = {
    "com nome": Q,
    "sem nome do parceiro": { ...Q, parceiro: null },
    "parceiro com «Lda.»": { ...Q, parceiro: "Recolhas Exemplo Lda." },
    "parceiro com ponto a meio": { ...Q, parceiro: "J. Exemplo Recolhas" },
    "sem serviço nem cliente": { ...Q, servico: null, cliente: null },
  };
  const pecas = (q: QuemNoTexto): string[] => [
    textoDoPedidoDoDia(1, q),
    textoDoPedidoDoDia(2, q),
    textoDoPedidoDoDia(3, q),
    textoDoPedidoDoDia(1, q, "hora", sexta),
    textoDoPedidoDoDia(2, q, "hora", sexta),
    textoDoPedidoDoDia(3, q, "hora", sexta),
    textoDoDiaPassado(q, quinta),
    textoDoDiaPassado(q, sexta),
    textoDaConfirmacao(q, sab),
    textoDaConfirmacaoDaConversa(q, sab),
    textoDaHora(q, "2026-12-05"),
    textoDoEsclarecimento(q),
    textoDoDiaQueJaPassou(q),
    textoSemProblema(q),
    textoDoCorreuBem(q),
  ];

  it("as contracções certas: nunca «a o», «de o», «em o», «por o», nem «Lda..»", () => {
    for (const [caso, q] of Object.entries(QUEM)) {
      for (const t of pecas(q)) {
        expect(t, `${caso}: ${t}`).not.toMatch(/(?<![\p{L}])(?:a|de|em|por) o (?:parceiro|pedido)/iu);
        expect(t, `${caso}: ${t}`).not.toMatch(/\.\./);
      }
    }
    expect(textoDoCorreuBem(Q)).toContain("Vou pedir ao parceiro Recolhas Exemplo que dê o trabalho por concluído");
    expect(textoDoCorreuBem({ ...Q, parceiro: null })).toContain("Vou pedir ao parceiro que dê o trabalho");
    expect(textoDoPedidoDoDia(2, Q)).toContain("do seu pedido #710 com o parceiro Recolhas Exemplo.");
    expect(textoDoPedidoDoDia(1, { ...Q, parceiro: "Recolhas Exemplo Lda." })).toContain("reservado com o parceiro Recolhas Exemplo Lda. Só falta");
  });

  it("as funções do parceiro na frase", () => {
    expect(oParceiro(Q)).toBe("o parceiro Recolhas Exemplo");
    expect(aoParceiro(Q)).toBe("ao parceiro Recolhas Exemplo");
    expect(doParceiro(Q)).toBe("do parceiro Recolhas Exemplo");
    expect(comOParceiro(Q)).toBe("com o parceiro Recolhas Exemplo");
    const sem = { ...Q, parceiro: "  " };
    expect([oParceiro(sem), aoParceiro(sem), doParceiro(sem), comOParceiro(sem)]).toEqual(["o parceiro", "ao parceiro", "do parceiro", "com o parceiro"]);
  });

  it("sem escassez a fingir, e ela confirma com o parceiro (nunca «eu marco»)", () => {
    for (const q of Object.values(QUEM)) {
      for (const t of pecas(q)) {
        expect(t).not.toMatch(/guardar o seu lugar|lugar na agenda|eu marco|fica marcado com|trato de reagendar|Está tudo certo/i);
      }
    }
    expect(textoDoPedidoDoDia(2, Q)).toBe(
      "Olá, Ana! Ainda não tenho o dia do seu pedido #710 com o parceiro Recolhas Exemplo. Diga-me só o dia e a hora que prefere. Basta algo como «sábado às 10h».",
    );
    expect(textoDoPedidoDoDia(2, Q, "hora", sexta)).toBe(
      "Olá, Ana! Ainda não tenho a hora do seu pedido #710 com o parceiro Recolhas Exemplo, para sexta-feira, 4/12. Diga-me só a hora que prefere. Basta algo como «às 10h».",
    );
    for (const t of [textoDoPedidoDoDia(1, Q), textoDoPedidoDoDia(1, Q, "hora", sexta), textoSemProblema(Q), textoDoDiaPassado(Q, quinta)]) {
      expect(t).toContain("eu confirmo com o parceiro");
    }
    expect(textoDoPedidoDoDia(3, Q)).toContain("Assim que me disser o dia e a hora, confirmo com o parceiro Recolhas Exemplo.");
    // Grava e avisa — mas o parceiro pode não poder.
    expect(textoDaConfirmacaoDaConversa(Q, sab)).toContain("e o parceiro Recolhas Exemplo já foi avisado. Se o parceiro não puder nesse dia, falamos consigo.");
  });

  it("os reconhecedores lêem os textos novos e os que já saíram (v1)", () => {
    for (const q of Object.values(QUEM)) {
      const esperam = [...pecas(q).slice(0, 8), textoDaHora(q, "2026-12-05"), textoDoEsclarecimento(q), textoDoDiaQueJaPassou(q), textoSemProblema(q)];
      for (const t of esperam) {
        const comPedido = t.includes("#710") ? t : `${t} (pedido #710)`;
        expect(pedidoDaMensagemDoDia(paraTeclado(comPedido)), t).toBe(710);
      }
      expect(pedidoDaMensagemDoDia(paraTeclado(textoDaConfirmacao(q, sab)))).toBeNull();
      expect(pedidoDaMensagemDoDia(paraTeclado(textoDoCorreuBem(q)))).toBeNull();
    }
    const jaSairam = [
      "Olá, Ana! Para guardar o seu lugar na agenda de o parceiro Recolhas Exemplo, diga-me só o dia e a hora que prefere para o pedido #710. Basta algo como «sábado às 10h».",
      "Olá, Ana! Para guardar o seu lugar na agenda de o parceiro Recolhas Exemplo, diga-me só a hora que prefere para sexta-feira, 4/12, no pedido #710. Basta algo como «às 10h».",
      "Olá, Ana! Aqui é a Vitória, a assistente automática da CLYON. O seu pedido #710 (recolha de monos) está reservado com o parceiro Recolhas Exemplo. Só falta escolher o dia. Que dia e hora lhe dão mais jeito? Pode ser esta semana ou mais à frente: diga-me e eu marco com o parceiro.",
      "Olá, Ana! Continuo com o pedido #710 (recolha de monos) reservado para si. Assim que me disser o dia e a hora, fica marcado com o parceiro Recolhas Exemplo. Se for mais fácil, pode também ligar-nos: 931 632 622.",
      "Obrigada, Ana! Para marcar sem enganos com o parceiro, diga-me o dia e a hora certos, por exemplo «terça, 8/12, às 10h». (pedido #710)",
    ];
    for (const t of jaSairam) expect(pedidoDaMensagemDoDia(paraTeclado(t)), t).toBe(710);
    expect(pedeAHora(paraTeclado(textoDaHora(Q, "2026-12-05")))).toBe(true);
  });

  it("todas as peças têm tradução fixa em inglês, francês e espanhol — com e sem nomes, com «Lda.»", () => {
    for (const l of ["en", "fr", "es"] as const) {
      for (const [caso, q] of Object.entries(QUEM)) {
        for (const t of pecas(q)) {
          const saiu = traducaoFixa(paraTeclado(t), l);
          const semTraducao = paraTeclado(t)
            .split(/(?<=[.!?])\s+(?=\S)/)
            .filter((f) => traducaoFixa(f, l) == null);
          expect(saiu, `${l} · ${caso} · ${t} · sem tradução: ${semTraducao.join(" | ")}`).not.toBeNull();
          // Nada em português ficou para trás.
          expect(saiu, `${l} · ${t}`).not.toMatch(/parceiro|pedido #|Obrigada|Olá|às \d/);
        }
      }
    }
    expect(traducaoFixa(paraTeclado(textoDoPedidoDoDia(2, Q)), "en")).toBe(
      'Hello, Ana! I don\'t have the day for your request #710 with the partner Recolhas Exemplo yet. Just tell me the day and time you prefer. Something like "Saturday at 10am" is enough.',
    );
    expect(traducaoFixa(paraTeclado(textoDaConfirmacao(Q, sab)), "fr")).toBe(
      "Merci, Ana ! La demande n° 710 est prévue pour samedi 5/12 à 10:00, et le partenaire Recolhas Exemplo a déjà été prévenu. Si le partenaire ne peut pas ce jour-là, nous reviendrons vers vous. À l'approche de la date, je vous enverrai un rappel.",
    );
    expect(traducaoFixa(paraTeclado(textoDaHora(Q, "2026-12-05")), "es")).toBe('¡Gracias, Ana! Sábado, 5/12 queda anotado. ¿A qué hora le viene mejor? Por ejemplo, "a las 10:00".');
    expect(traducaoFixa(paraTeclado(textoDoCorreuBem({ ...Q, parceiro: "J. Exemplo Recolhas" })), "en")).toBe(
      "That's great, Ana! Thank you for letting us know. I'll ask the partner J. Exemplo Recolhas to mark the job as completed on the platform.",
    );
  });

  it("os moldes da d179 já não partem com um parceiro «… Lda.» (o D+1 e o D+3 saem a um estrangeiro)", () => {
    const d: DadosDoLembrete = { pedidoId: 9179, nome: "teodora", servico: "recolha de monos", semIva: 100, total: 123, parceiro: "Recolhas Exemplo Lda.", validaAte: "2026-12-04" };
    for (const l of ["en", "fr", "es"] as const) {
      for (const p of [d, { ...d, unidade: "carga" as const }, { ...d, unidade: "hora" as const }, { ...d, parceiro: "J. Exemplo" }]) {
        for (const t of [textoDoLembrete(p), textoDoLembrete({ ...p, porque: "avaliacao" }), textoDoUltimoAviso(p)]) {
          expect(traducaoFixa(t, l), `${l} · ${t}`).not.toBeNull();
        }
      }
    }
    expect(traducaoFixa(textoDoLembrete(d), "en")).toContain("Recolhas Exemplo Lda.");
  });
});
