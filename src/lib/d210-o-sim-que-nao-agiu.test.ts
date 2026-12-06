import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * d210 — O SIM QUE NÃO AGIU (CEO e dono, 04-12-2026).
 *
 * Dois casos do mesmo dia (sem dados reais; o repositório é público):
 *
 *  · o #670: a Vitória propôs o fecho («Reservo … Responda SIM.»), a cliente
 *    respondeu SIM 50 minutos depois — o prazo era de 30. O SIM caiu no
 *    agente, que escreveu «Registei o seu SIM» sem nada fechado;
 *  · o #732: a cliente respondeu SIM ao resumo, o pedido nasceu 67 s depois e
 *    a função da ponte (60 s) foi cortada a meio do envio aos parceiros — sem a
 *    mensagem do registo e sem passagem à equipa.
 */

import { responderAoVivo, notaDoFechoCaducado, type DependenciasAoVivo } from "./vitoria-agente/ao-vivo";
import { respostaAoPendente, type Pendente } from "./vitoria-agente/pendentes";
import {
  HORAS_PARA_O_SIM_DO_FECHO,
  MINUTOS_PARA_O_SIM,
  motivoParaNaoFecharNoSim,
  perguntaDoFecho,
  type PropostaDoAgente,
} from "./vitoria-agente/propostas-do-agente";
import { afirmaUmFechoQueNaoHouve, NADA_FICOU_RESERVADO, resultadosDizemContratado } from "./vitoria-agente/guarda";
import { AGORA_DOS_CASOS, CONVERSAS_DE_TESTE, propostasDoCaso } from "./vitoria-agente/conversas-de-teste";
import type { ResultadoDoAgente } from "./vitoria-agente/cliente";
import { MARCA_DO_VIGIA, motivoDoVigia } from "./vigia-do-registo";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

const CASO = CONVERSAS_DE_TESTE.find((c) => propostasDoCaso(c).length > 0)!;
const PROPOSTA: PropostaDoAgente = propostasDoCaso(CASO)[0];
const FECHO: Pendente = {
  tipo: "fecho",
  pedidoId: CASO.pedidoId,
  negociacaoId: PROPOSTA.negociacaoId,
  parceiro: PROPOSTA.parceiro,
  total: PROPOSTA.conta.total,
  propostoEm: AGORA_DOS_CASOS.toISOString(),
};
const daqui = (min: number) => new Date(AGORA_DOS_CASOS.getTime() + min * 60_000);

function resultadoDoAgente(texto: string): ResultadoDoAgente {
  return {
    estado: "ok",
    texto,
    motivo: null,
    teriaFeito: [],
    recusadas: [],
    uso: {} as ResultadoDoAgente["uso"],
    custoUsd: 0,
    idas: 1,
    modelo: null,
    pendente: null,
    mensagemDeEquipa: null,
  };
}

function mundo(opcoes: { agora: Date; propostas?: PropostaDoAgente[]; textoDoAgente?: string }) {
  let pendente: Pendente | null = FECHO;
  const fechos: string[] = [];
  const enviadas: string[] = [];
  const passagens: Array<{ motivo: string; mensagem: string | null; codigo: unknown }> = [];
  const notas: Array<string | undefined> = [];
  const deps: DependenciasAoVivo = {
    agora: opcoes.agora,
    interruptores: async () => ({ conversa: true, aceitar: true }),
    situacao: async () => ({ temPedidos: true, interrompida: false, recolhaEmCurso: false, perguntaDeDadosAEspera: false }),
    regras: async () => {},
    pendente: async () => pendente,
    acabarPendente: async () => {
      pendente = null;
    },
    gravarPendente: async () => {},
    propostasParaEscolher: async () => opcoes.propostas ?? [PROPOSTA],
    fecharPeloBotao: async (p, n) => void fechos.push(`ct:${p}:${n}`),
    cancelarPeloCancelar: async () => ({ ok: true }),
    marcarPerguntaDoCancelar: async () => {},
    correrOAgente: async (_prazo, nota) => {
      notas.push(nota);
      return resultadoDoAgente(opcoes.textoDoAgente ?? "Posso ajudar em mais alguma coisa?");
    },
    perguntarAoParceiro: async () => ({ ok: true }),
    enviar: async (t) => {
      enviadas.push(t);
      return true;
    },
    passarAEquipa: async (motivo, mensagem, codigo) => {
      passagens.push({ motivo, mensagem, codigo });
      if (mensagem) enviadas.push(mensagem);
    },
    registar: async () => {},
  };
  return { deps, fechos, enviadas, passagens, notas };
}

/* ── 1. O SIM ao fecho vale 24 h ─────────────────────────────────────────── */

describe("o SIM ao fecho proposto pela Vitória vale 24 h (o #670)", () => {
  it("o SIM 50 min depois fecha pela via de sempre (o botão «Contratar»), sem ir ao agente", async () => {
    const m = mundo({ agora: daqui(50) });
    expect(await responderAoVivo({ tipo: "texto", texto: "SIM" }, m.deps)).toBe("codigo");
    expect(m.fechos).toEqual([`ct:${CASO.pedidoId}:${PROPOSTA.negociacaoId}`]);
    expect(m.notas).toEqual([]);
    expect(m.enviadas.join(" ")).not.toMatch(/registei/i);
  });

  it("23 h depois ainda fecha; passado o prazo, o pendente expira", () => {
    expect(HORAS_PARA_O_SIM_DO_FECHO).toBe(24);
    expect(respostaAoPendente(FECHO, "SIM", daqui(50)).tipo).toBe("confirmou");
    expect(respostaAoPendente(FECHO, "SIM", daqui(23 * 60)).tipo).toBe("confirmou");
    expect(respostaAoPendente(FECHO, "SIM", daqui(24 * 60 + 1)).tipo).toBe("expirou");
    expect(motivoParaNaoFecharNoSim(FECHO as never, daqui(50), [PROPOSTA])).toBeNull();
    // O SIM ao resumo da recolha (em ensaio) continua com os seus 30 minutos.
    expect(MINUTOS_PARA_O_SIM).toBe(30);
  });

  it("a proposta mudou: não fecha — a cliente ouve a verdade e a conversa passa à equipa", async () => {
    const mudada = { ...PROPOSTA, conta: { ...PROPOSTA.conta, total: PROPOSTA.conta.total + 20 } };
    const m = mundo({ agora: daqui(50), propostas: [mudada] });
    expect(await responderAoVivo({ tipo: "texto", texto: "SIM" }, m.deps)).toBe("codigo");
    expect(m.fechos).toEqual([]);
    expect(m.passagens).toHaveLength(1);
    expect(m.passagens[0].motivo).toMatch(/mudou/);
    expect(m.passagens[0].mensagem).toMatch(/ainda não reservei nada/);
  });

  it("a proposta já não está de pé: o mesmo — equipa, e nunca «registei»", async () => {
    const m = mundo({ agora: daqui(50), propostas: [] });
    await responderAoVivo({ tipo: "texto", texto: "SIM" }, m.deps);
    expect(m.fechos).toEqual([]);
    expect(m.passagens[0].motivo).toMatch(/já não está disponível/);
    expect(m.enviadas.join(" ")).not.toMatch(/registei/i);
  });

  it("o SIM com a pergunta caducada vai ao agente com a nota de que nada ficou reservado", async () => {
    const m = mundo({ agora: daqui(25 * 60) });
    expect(await responderAoVivo({ tipo: "texto", texto: "SIM" }, m.deps)).toBe("agente");
    expect(m.fechos).toEqual([]);
    expect(m.notas[0]).toBe(notaDoFechoCaducado(FECHO as never));
    expect(m.notas[0]).toMatch(/NADA ficou reservado/);
    expect(m.notas[0]).toMatch(/aceitar_proposta/);
  });
});

/* ── 2. A guarda: «Registei o seu SIM» sem fecho não sai ─────────────────── */

describe("a guarda do fecho que não houve", () => {
  it("as frases do caso e as parecidas são travadas; as que não afirmam um fecho passam", () => {
    for (const t of [
      "Obrigada! Registei o seu SIM para o pedido #670. O dia combina-se com o parceiro.",
      "Reservei o parceiro para si.",
      "Fica reservado, obrigada!",
      "Ficou contratado o parceiro.",
      "Já fechei o pedido.",
      "Registei a sua escolha.",
      "O seu pedido está reservado.",
      "Já está contratado.",
    ]) {
      expect(afirmaUmFechoQueNaoHouve(t), t).not.toBeNull();
    }
    for (const t of [
      perguntaDoFecho(PROPOSTA),
      "O dia combina-se com o parceiro depois de fechar.",
      "Está registado o seu pedido #729 (recolha de monos).",
      "Ainda não ficou nada reservado.",
      "Registei a data que prefere.",
    ]) {
      expect(afirmaUmFechoQueNaoHouve(t), t).toBeNull();
    }
  });

  it("«está contratado» passa quando as ferramentas desta volta mostram o pedido contratado; «reservei» nunca", () => {
    const contratado = [{ pedido: 1, estado: "Contratado — o parceiro combina o dia consigo" }];
    expect(resultadosDizemContratado(contratado)).toBe(true);
    expect(resultadosDizemContratado([{ estado: "Tem propostas" }])).toBe(false);
    expect(afirmaUmFechoQueNaoHouve("O seu pedido já está contratado.", true)).toBeNull();
    expect(afirmaUmFechoQueNaoHouve("Reservei-lhe o parceiro.", true)).not.toBeNull();
  });

  it("se o texto do agente diz que registou sem fecho, não sai: sai a verdade e passa à equipa na Mesa", async () => {
    const m = mundo({
      agora: daqui(25 * 60),
      textoDoAgente: "Obrigada! Registei o seu SIM para o pedido #670. O dia combina-se com o parceiro.",
    });
    expect(await responderAoVivo({ tipo: "texto", texto: "SIM" }, m.deps)).toBe("agente");
    expect(m.enviadas).toEqual([NADA_FICOU_RESERVADO]);
    expect(m.passagens).toHaveLength(1);
    expect(m.passagens[0].codigo).toBe("escolha_por_confirmar");
    expect(NADA_FICOU_RESERVADO).toMatch(/Ainda não ficou nada reservado/);
  });

  it("a guarda está nos três sítios do agente, e a regra no aviso ao modelo", () => {
    const ferr = ler("src/lib/vitoria-agente/ferramentas.ts");
    expect(ferr).toContain("if (!motivo) motivo = afirmaUmFechoQueNaoHouve(t, resultadosDizemContratado(estado.resultados));");
    expect(ferr).toContain("afirmaUmFechoQueNaoHouve(mensagem, resultadosDizemContratado(estado.resultados))");
    expect(ler("src/lib/vitoria-agente/cliente.ts")).toContain("afirmaUmFechoQueNaoHouve(textoSolto, resultadosDizemContratado(estado.resultados))");
    expect(ler("src/lib/vitoria-agente/ao-vivo.ts")).toContain("const fechoQueNaoHouve = afirmaUmFechoQueNaoHouve(r.texto, true);");
    expect(ler("src/lib/vitoria-agente/aviso-ao-modelo.ts")).toContain("nunca digas que registaste, reservaste ou fechaste");
  });
});

/* ── 3. O registo: a mensagem primeiro, e o vigia (o #732) ───────────────── */

describe("o SIM ao resumo: a mensagem do registo sai logo, e o vigia apanha o que ficar a meio", () => {
  const neg = ler("src/lib/whatsapp-negociacao.ts");
  const registo = neg.slice(neg.indexOf("export async function registarARecolha("), neg.indexOf("type DadosDaRecolhaNoRegisto"));

  it("a mensagem «Pedido #N registado» sai antes do envio aos parceiros, que corre depois de responder", () => {
    const mensagem = registo.indexOf("mensagemDePedidoRegistado(id, comFotos, dados.contactName, opcoes.sozinho === true, jaSeguiu, new Date(), doRegisto)");
    const envio = registo.indexOf("seguirSozinhoParaOsParceiros(id, {");
    expect(mensagem).toBeGreaterThan(0);
    expect(envio).toBeGreaterThan(mensagem);
    expect(registo).toContain("await depoisDeResponder(seguir);");
    expect(registo).toContain("const jaSeguiu = false;");
    expect(neg).toContain('const { after } = await import("next/server");');
  });

  it("o vigia: há mais de 3 min sem mensagem ao cliente → equipa, uma vez; com a mensagem, nada", () => {
    const base = { pedidoId: 9001, minutos: 5, saiuMensagem: false, temEnvio: false, jaVigiado: false };
    expect(motivoDoVigia(base)).toMatch(/^O registo automático falhou: o pedido #9001 .* nem o envio aos parceiros começou/);
    expect(motivoDoVigia({ ...base, temEnvio: true })).not.toMatch(/envio aos parceiros/);
    expect(motivoDoVigia({ ...base, minutos: 2 })).toBeNull();
    expect(motivoDoVigia({ ...base, minutos: 200 })).toBeNull();
    expect(motivoDoVigia({ ...base, saiuMensagem: true })).toBeNull();
    expect(motivoDoVigia({ ...base, jaVigiado: true })).toBeNull();
  });

  it("o vigia corre na passagem do assistente, marca o histórico e passa com o código do registo", () => {
    const cron = ler("src/app/api/cron/assistente/route.ts");
    expect(cron).toContain('await passo("assistente-d210", () => correrOVigiaDoRegisto(), { linhas: [] as string[] });');
    const naBase = ler("src/lib/vigia-do-registo-na-base.ts");
    expect(naBase).toContain('await interromperNumeroWhatsApp(telefone, motivo, "vitoria", "registo_falhou");');
    expect(naBase).toContain("message: `${MARCA_DO_VIGIA}: ${motivo}.`");
    expect(MARCA_DO_VIGIA).toBe("Vigia do registo (d210)");
  });
});
