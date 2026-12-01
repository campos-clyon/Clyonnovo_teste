import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eDomingoEmLisboa, naJanelaDeContacto, naJanelaDoClienteAutomatica } from "./janela-de-contacto";
import { momentoDeSaida, naJanelaDasMensagensAutomaticas } from "./janela-das-mensagens-automaticas";
import { naJanelaDaValidade, oParceiroFazPor, valorComIvaPrimeiro } from "./validade-do-orcamento";
import {
  instantesDoCiclo,
  naJanelaDoSeguimento,
  proximoPassoDoSeguimento,
  semRespostaAteAmanha,
  textoDaMensagem2,
  textoDaMensagem3,
  type CicloDoSeguimento,
} from "./seguimento-do-cliente";
import { naJanelaDosLembretes, devidoDoProximoPasso, paraEmailDoQueFalta, textoDoArquivo, textoDoLembrete2, textoDoLembrete3 } from "./lembrete-do-que-falta";
import { proximoPassoDaConversaParada } from "./conversa-parada-a-meio";
import { horaDeFalar, horaDeFalarAoCliente } from "./assistente-interruptores";
import { diaParaLembrarAoCliente, type TrabalhoParaOCliente } from "./lembrete-do-dia-ao-cliente";
import { naJanelaDoEnvioAutomatico } from "./envio-automatico-aos-parceiros";
import { dentroDaJanelaDoWhatsApp } from "./aviso-aos-profissionais";
import { FONTES_DAS_MENSAGENS_AUTOMATICAS, jaSaiuHojeUmaMensagemAutomatica } from "./uma-mensagem-automatica-por-dia";
import { novidadesDoPedido } from "./assistente-automatico";
import type { PedidoParaOAssistente } from "./db";
import { avisoAoCliente } from "./avisos-ao-cliente";
import { valorComIva } from "./extra-no-local";
import { valorDoBlocoDoNovoModelo } from "./mensagem-de-adjudicacao";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { OS_LIMITES } from "./vitoria-agente/prompt-da-vitoria";
import { foraDoPlanoPorExtenso, servicosPorExtenso } from "./servicos-da-vitoria";
import { mensagemDePedidoRegistado } from "./whatsapp-recolha";

/**
 * d186 (CEO e dono, 01-12-2026) — AS MENSAGENS AUTOMÁTICAS A FALAR A MESMA LÍNGUA.
 * Horário ao cliente 9h–20h, sem domingo (ao domingo só o lembrete do próprio
 * trabalho, se for nesse dia); uma automática por dia, também a do assistente
 * antigo; um só arco de escassez e o arquivo às 18h; isentos sem «+ IVA».
 */

const SRC = join(__dirname, "..");
const ler = (f: string) => readFileSync(join(SRC, f), "utf8");

// Dezembro em Lisboa é UTC. 6-12-2026 é domingo; 7-12 segunda; 5-12 sábado.
const em = (dia: number, h: number, m = 0) => new Date(Date.UTC(2026, 11, dia, h, m));

describe("d186 — nenhuma mensagem automática ao cliente fora das 9h–20h, nem ao domingo", () => {
  const doCliente: Array<[string, (d: Date) => boolean]> = [
    ["naJanelaDoClienteAutomatica", naJanelaDoClienteAutomatica],
    ["naJanelaDasMensagensAutomaticas (d88, d102, d112)", naJanelaDasMensagensAutomaticas],
    ["naJanelaDaValidade (d62/d179)", naJanelaDaValidade],
    ["naJanelaDoSeguimento (d83/d90)", naJanelaDoSeguimento],
    ["naJanelaDosLembretes (pedir o que falta)", naJanelaDosLembretes],
    ["horaDeFalarAoCliente (assistente antigo, rua)", horaDeFalarAoCliente],
  ];

  it("hora a hora, uma semana inteira (segunda 30/11 a domingo 6/12)", () => {
    for (let dia = 30; dia <= 36; dia++) {
      for (let h = 0; h < 24; h++) {
        const quando = new Date(Date.UTC(2026, 10, dia, h, 30));
        const esperado = h >= 9 && h < 20 && quando.getUTCDay() !== 0;
        for (const [nome, f] of doCliente) expect(f(quando), `${nome} ${quando.toISOString()}`).toBe(esperado);
      }
    }
  });

  it("o domingo é de Lisboa", () => {
    expect(eDomingoEmLisboa(em(6, 10))).toBe(true);
    expect(eDomingoEmLisboa(em(5, 23, 59))).toBe(false);
    expect(eDomingoEmLisboa(em(7, 0, 1))).toBe(false);
  });

  it("ao parceiro fica como estava (9h–20h, também ao domingo)", () => {
    expect(naJanelaDeContacto(em(6, 10))).toBe(true);
    expect(horaDeFalar(em(6, 10))).toBe(true);
    expect(naJanelaDoEnvioAutomatico(em(6, 10))).toBe(true);
    expect(dentroDaJanelaDoWhatsApp(em(6, 10))).toBe(true);
  });

  it("o que cai ao domingo sai na segunda às 9h", () => {
    expect(momentoDeSaida(em(6, 10), em(6, 10)).toISOString()).toBe("2026-12-07T09:00:00.000Z");
    expect(momentoDeSaida(em(5, 21), em(5, 21)).toISOString()).toBe("2026-12-07T09:00:00.000Z");
    expect(momentoDeSaida(em(4, 14), em(5, 10)).toISOString()).toBe("2026-12-05T10:00:00.000Z");
  });

  it("o seguimento e a conversa parada não andam ao domingo", () => {
    const c: CicloDoSeguimento = { voltarEm: em(6, 10), canal: "whatsapp" };
    expect(proximoPassoDoSeguimento(c, em(6, 11))).toBeNull();
    expect(proximoPassoDoSeguimento(c, em(7, 11))).toBe("mensagem1");
    expect(proximoPassoDaConversaParada({ desde: em(5, 10), lembrete1Em: em(5, 12) }, em(6, 11))).toBeNull();
    expect(proximoPassoDaConversaParada({ desde: em(5, 10), lembrete1Em: em(5, 12) }, em(7, 11))).not.toBeNull();
  });

  const trabalho = (inicio: Date): TrabalhoParaOCliente => ({
    negociacaoId: 1,
    pedidoId: 701,
    servico: "recolha_monos",
    parceiro: "Recolhas Exemplo",
    clienteNome: "Ana",
    telemovel: "351912345678",
    deTeste: false,
    dataCombinada: inicio,
    feito: false,
  });

  it("o lembrete do dia (d159): 9h–20h; ao domingo só o trabalho desse dia", () => {
    // Trabalho de segunda às 9h30: a véspera seria domingo — não sai; sai segunda às 9h, «hoje».
    expect(diaParaLembrarAoCliente(trabalho(em(7, 9, 30)), em(6, 19, 30))).toBeNull();
    expect(diaParaLembrarAoCliente(trabalho(em(7, 9, 30)), em(7, 9, 5))).not.toBeNull();
    // Trabalho de domingo às 15h: sai no domingo, 2 h antes.
    expect(diaParaLembrarAoCliente(trabalho(em(6, 15)), em(6, 13, 5))).not.toBeNull();
    // Trabalho de quarta às 10h30 (antes das 11h): véspera às 19h, nunca às 20h.
    expect(diaParaLembrarAoCliente(trabalho(em(9, 10, 30)), em(8, 18, 59))).toBeNull();
    expect(diaParaLembrarAoCliente(trabalho(em(9, 10, 30)), em(8, 19, 5))).not.toBeNull();
    expect(diaParaLembrarAoCliente(trabalho(em(9, 10, 30)), em(8, 20, 5))).toBeNull();
    // Nunca às 8h.
    expect(diaParaLembrarAoCliente(trabalho(em(9, 12)), em(9, 8, 30))).toBeNull();
  });

  it("o email das 48 h lê a janela do cliente (não a da equipa)", () => {
    const f = ler("lib/fecho-do-modelo-novo-na-base.ts");
    expect(f).toMatch(/emHorario:\s*naJanelaDoClienteAutomatica\(agora\)/);
    expect(f).not.toMatch(/emHorario:\s*emHorarioDaEquipa/);
  });

  it("ao registar ao domingo, diz «a partir de segunda-feira», e isso tem tradução", () => {
    const t = mensagemDePedidoRegistado(512, true, "Oliver", false, false, em(6, 15));
    expect(t).toContain("a partir de segunda-feira, às 9h");
    for (const l of ["en", "fr", "es"] as const) expect(traducaoFixa(t, l), l).toBeTruthy();
    expect(mensagemDePedidoRegistado(512, true, "Oliver", false, false, em(8, 22))).toContain("a partir das 9h");
  });
});

describe("d186 — uma mensagem automática por dia, também a do assistente antigo", () => {
  it("o registo do assistente antigo conta na regra (só o que saiu ao cliente)", () => {
    const f = FONTES_DAS_MENSAGENS_AUTOMATICAS.find((x) => x.tabela === "assistenteAvisos");
    expect(f).toBeTruthy();
    expect(f!.colunas).toEqual(expect.arrayContaining(["enviadoEm", "ultimoToqueEm"]));
    expect(f!.filtro).toMatch(/texto IS NOT NULL/);
    expect(f!.filtro).toMatch(/'vespera'/);
    expect(f!.filtro).toMatch(/'agradecimento'/);
    expect(f!.filtro).not.toMatch(/sem_propostas/);
  });

  it("dois avisos automáticos não saem no mesmo dia: a véspera de hoje trava as outras rotinas", async () => {
    const hoje = em(2, 14);
    const pool = {
      execute: async (sql: string) => {
        if (/FROM assistenteAvisos/.test(sql)) return [[{ enviadoEm: em(2, 9), ultimoToqueEm: null, telefone: "351912345678" }], []];
        return [[], []];
      },
    };
    expect(await jaSaiuHojeUmaMensagemAutomatica({ telefone: "912345678" }, hoje, { pool: pool as never })).toBe(true);
    const ontem = { execute: async (sql: string) => (/FROM assistenteAvisos/.test(sql) ? [[{ enviadoEm: em(1, 9), ultimoToqueEm: null, telefone: "351912345678" }], []] : [[], []]) };
    expect(await jaSaiuHojeUmaMensagemAutomatica({ telefone: "912345678" }, hoje, { pool: ontem as never })).toBe(false);
  });

  it("o assistente antigo consulta a regra antes de cada novidade E de cada lembrete; a recolha parada é só da d93", () => {
    const f = ler("lib/assistente-automatico.ts");
    const corpo = f.slice(f.indexOf("export async function correrOAssistente"));
    expect((corpo.match(/jaSaiuHojeUmaMensagemAutomatica\(/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(corpo).not.toMatch(/reservarAvisoDoAssistente\(\{\s*chave: chaveDaRecolha/);
    expect(corpo).toMatch(/fecharAvisoDoAssistente\(a\.id, "d93"\)/);
    expect(corpo).toMatch(/oAgradecimentoSaiuAntesDeHoje/);
  });

  const neg = (o: Partial<PedidoParaOAssistente["negociacoes"][number]>): PedidoParaOAssistente["negociacoes"][number] =>
    ({
      id: 9,
      estado: "acordada",
      valorAcordado: "100",
      propostasJson: "[]",
      execucaoEnviadaEm: null,
      confirmadoEm: null,
      pagoEm: null,
      dataCombinada: null,
      avaliadoEm: null,
      profissionalNome: "Recolhas Exemplo",
      regimeIva: null,
      actualizadaEm: em(1, 9),
      criadaEm: em(1, 8),
      ...o,
    }) as PedidoParaOAssistente["negociacoes"][number];
  const pedido = (n: PedidoParaOAssistente["negociacoes"][number], dataAgendada: Date | null = null): PedidoParaOAssistente =>
    ({
      id: 697,
      contactName: "Ana Exemplo",
      contactPhone: "912345678",
      contactEmail: null,
      serviceType: "recolha_monos",
      status: "confirmado",
      createdAt: em(1, 8),
      dataAgendada,
      baseDoPreco: null,
      negociacoes: [n],
    }) as unknown as PedidoParaOAssistente;
  const especies = (p: PedidoParaOAssistente, agora: Date) => novidadesDoPedido(p, agora).map((x) => x.especie);

  it("a véspera antiga não sai quando o lembrete do dia (d159) a cobre (dia e hora do parceiro)", () => {
    expect(especies(pedido(neg({ dataCombinada: em(3, 9) })), em(2, 14))).not.toContain("vespera");
    // Só com o dia do pedido (sem hora do parceiro), a d159 não lembra: a véspera fica.
    expect(especies(pedido(neg({}), em(3, 0)), em(2, 14))).toContain("vespera");
  });

  it("o #666: «Está tudo fechado» nunca antes do dia marcado, e no passado", () => {
    const n = neg({ dataCombinada: em(3, 10, 37), execucaoEnviadaEm: em(1, 15), confirmadoEm: em(1, 17) });
    expect(especies(pedido(n), em(2, 17))).not.toContain("agradecimento");
    const noDia = novidadesDoPedido(pedido(n), em(3, 17)).find((x) => x.especie === "agradecimento");
    expect(noDia?.texto).toContain("tratou do trabalho");
    expect(noDia?.texto).not.toContain("trata do trabalho");
  });

  it("a avaliação só depois de pago", () => {
    const base = { execucaoEnviadaEm: em(1, 15), confirmadoEm: em(1, 17) };
    expect(especies(pedido(neg(base)), em(3, 12))).not.toContain("avaliacao");
    expect(especies(pedido(neg({ ...base, clienteDisseQuePagouEm: em(1, 18) })), em(3, 12))).toContain("avaliacao");
  });
});

describe("d186 — um só arco de escassez, e o arquivo às 18h", () => {
  const d = { pedidoId: 663, nome: "Ana", servico: "recolha de monos", resposta: "vai_pensar" as const, hora: "10:00" };

  it("o seguimento não repete o que a validade já disse", () => {
    const m2 = textoDaMensagem2({ ...d, validadeJaDisse: { segundaOportunidade: true } });
    const m3 = textoDaMensagem3({ ...d, validadeJaDisse: { segundaOportunidade: true, ultimoLembrete: true } });
    expect(m2).not.toMatch(/segunda oportunidade/i);
    expect(m3).not.toMatch(/último lembrete/i);
    // Sem a validade pelo meio, o arco da d179 continua.
    expect(textoDaMensagem2(d)).toMatch(/Segunda oportunidade/);
    for (const l of ["en", "fr", "es"] as const) {
      expect(traducaoFixa(m2, l), `m2 ${l}`).toBeTruthy();
      expect(traducaoFixa(m3, l), `m3 ${l}`).toBeTruthy();
    }
  });

  it("as três sequências arquivam às 18h", () => {
    expect(semRespostaAteAmanha("10:00")).toContain("amanhã às 18h");
    const c: CicloDoSeguimento = { voltarEm: em(1, 10), canal: "whatsapp", mensagem1Em: em(1, 10), mensagem2Em: em(2, 10), mensagem3Em: em(3, 10) };
    expect(instantesDoCiclo(c).fecho.toISOString()).toBe("2026-12-04T18:00:00.000Z");
    expect(proximoPassoDoSeguimento(c, em(4, 10, 30))).toBeNull();
    expect(proximoPassoDoSeguimento(c, em(4, 18, 1))).toBe("arquivar");
    expect(devidoDoProximoPasso({ lembrete1Em: em(1, 10), lembrete2Em: em(2, 11), lembrete3Em: em(3, 14, 20) })?.toISOString()).toBe(
      "2026-12-04T18:00:00.000Z",
    );
    const p = { id: 812, serviceType: "recolha_monos", city: "Lisboa" };
    expect(textoDoLembrete3(p, ["fotografias"] as never, em(3, 14))).toContain("até amanhã às 18h");
    expect(ler("lib/validade-da-proposta.ts")).toMatch(/export const HORA_DO_FECHO = 18;/); // d185 mudou-a para cá
  });

  it("o arquivo do «Pedir o que falta» diz os 60 dias, e o email não manda responder", () => {
    const p = { id: 812, serviceType: "recolha_monos", city: "Lisboa" };
    expect(textoDoArquivo(p, em(4, 18))).toContain("um pedido arquivado é apagado 60 dias depois");
    for (const t of [textoDoLembrete2(p, ["fotografias"] as never, em(2, 10)), textoDoLembrete3(p, ["fotografias"] as never, em(3, 10)), textoDoArquivo(p, em(4, 18))]) {
      for (const link of ["https://clyon.pt/pedido/abc", null]) {
        const e = paraEmailDoQueFalta(t, link);
        expect(e).not.toMatch(/Responda 1|responda 2|Basta responder|responder por aqui/i);
        expect(e).toMatch(/WhatsApp/);
      }
    }
    expect(paraEmailDoQueFalta(textoDoLembrete2(p, ["fotografias"] as never, em(2, 10)), "https://clyon.pt/pedido/abc")).toContain("https://clyon.pt/pedido/abc");
  });
});

describe("d186 — ao cliente sem motivos internos, e o arquivo é arquivo", () => {
  it("o push do cancelamento não leva o motivo da equipa", () => {
    const a = avisoAoCliente("cancelado", { pedidoId: 630, motivo: "O profissional não pode fazer" });
    expect(a.body).not.toMatch(/profissional|O cliente desistiu/);
    expect(a.body).toContain("foi cancelado");
  });

  it("arquivar diz-se arquivado (push, email do rejeitado, rota)", () => {
    const a = avisoAoCliente("arquivado", { pedidoId: 630 });
    expect(a.title).toBe("Pedido arquivado");
    expect(a.body).toContain("60 dias");
    expect(a.body).not.toMatch(/cancelad/);
    expect(ler("lib/email-status.ts")).toMatch(/rejeitado:\s*\{ title: "Pedido arquivado"/);
    expect(ler("app/api/admin/pedidos/[id]/reject/route.ts")).toMatch(/fim: "arquivado"/);
  });
});

describe("d186 — parceiro isento de IVA: o valor verdadeiro", () => {
  it("nunca «75 € + IVA = 76,73 €»", () => {
    expect(valorComIva(75, 76.73, true)).toBe("76,73 € (parceiro isento de IVA — só a taxa da plataforma leva IVA)");
    expect(valorComIva(75, 75, true)).toBe("75 € (parceiro isento de IVA)");
    expect(valorComIva(105, 129.15)).toBe("105 € + IVA = 129,15 €");
    expect(valorComIvaPrimeiro(75, 76.73, null, true)).not.toMatch(/\+ IVA/);
    expect(valorDoBlocoDoNovoModelo({ total: 76.73, semIva: 75, isento: true })).not.toMatch(/\+ IVA/);
    expect(valorDoBlocoDoNovoModelo({ total: 76.73, semIva: 75, base: "carga", isento: true })).not.toMatch(/\+ IVA/);
  });

  it("o lembrete da validade com um isento, e a tradução dele", () => {
    for (const t of [
      oParceiroFazPor({ parceiro: "Recolhas Exemplo", semIva: 75, total: 76.73, isento: true }),
      oParceiroFazPor({ parceiro: null, semIva: 75, total: 76.73, isento: true }),
      oParceiroFazPor({ parceiro: "Recolhas Exemplo", semIva: 75, total: 75, isento: true }),
      // Com ponto no nome (a d180 v2 abriu os moldes a «… Lda.»).
      oParceiroFazPor({ parceiro: "Recolhas Exemplo, Lda.", semIva: 75, total: 76.73, isento: true }),
    ]) {
      expect(t).not.toMatch(/\+ IVA/);
      for (const l of ["en", "fr", "es"] as const) expect(traducaoFixa(t, l), `${t} ${l}`).toBeTruthy();
    }
  });
});

describe("d186 — o prompt, as lições, os textos ao parceiro e as traduções", () => {
  it("sem estimativa de preço na conversa (regra de 11/10)", () => {
    expect(OS_LIMITES).not.toMatch(/o que podes dar é a estimativa/);
    expect(OS_LIMITES).toMatch(/não dás estimativas de preço/);
    expect(ler("lib/o-que-o-site-sabe.ts")).not.toMatch(/podes dizer a estimativa pela tabela/);
  });

  it("só os serviços do plano: a montagem está (d132), a jardinagem não", () => {
    expect(servicosPorExtenso()).toMatch(/montagem/i);
    expect(foraDoPlanoPorExtenso()).toMatch(/jardinagem/i);
    expect(OS_LIMITES).toMatch(/Nunca enumeres nem ofereças um serviço que lá não esteja/);
  });

  it("o Trabalho CLYON só «com IVA» quando há IVA", () => {
    expect(ler("lib/vitoria-agente/aviso-ao-modelo.ts")).not.toMatch(/paga o valor todo, com IVA, diretamente/);
  });

  it("as lições com «duas faturas» já não se aprovam", () => {
    const f = ler("lib/licoes-da-vitoria-na-base.ts");
    const corpo = f.slice(f.indexOf("function deFaturaAntigaHoje"), f.indexOf("export type DecisaoSobreALicao"));
    expect(corpo).not.toMatch(/if \(!faturaUnicaEmVigor\(agoraDoModelo\(\)\)\) return null;/);
  });

  it("ao parceiro, sem o modelo antigo", () => {
    expect(ler("lib/avisos-antes-de-cotar.ts")).not.toMatch(/cobra a taxa dela/);
    const dados = ler("lib/email-dados-de-pagamento-do-profissional.ts");
    expect(dados).not.toMatch(/os seus levantamentos|transferirmos/);
    const proposta = ler("lib/email-proposta.ts");
    expect(proposta).not.toMatch(/não tem prazo|menos de 24 horas/);
  });

  it("as traduções fixas sem «mismo día», «jour même» nem «antes de mañana»", () => {
    const j = ler("lib/traducoes-fixas-da-vitoria.json");
    expect(j).not.toMatch(/mismo día|jour même|antes de mañana/);
    expect(j).not.toMatch(/aplica-se IVA de 23%/);
  });
});
