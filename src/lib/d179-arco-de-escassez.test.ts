import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AS_TRES_OPCOES,
  A_MAIS_EM_CONTA,
  aUltimaSaidaE,
  ESCOLHER_AGORA_NAO_E_JA,
  ESCOLHER_AGORA_NAO_OBRIGA,
  HORA_DO_FECHO,
  lerRespostaAoLembrete,
  MELHOR_RELACAO_PRECO_AVALIACAO,
  melhorProposta,
  O_ARQUIVADO_E_APAGADO,
  porqueEstaProposta,
  SE_NAO_TIVERMOS_RESPOSTA,
  textoDoFechoAoCliente,
  textoDoLembrete,
  textoDoUltimoAviso,
  type DadosDoLembrete,
  type PropostaCandidata,
} from "./validade-do-orcamento";
import {
  AS_OPCOES_DO_SEGUIMENTO,
  eMensagemDoSeguimento,
  paraEmail,
  textoDaMensagem1,
  textoDaMensagem2,
  textoDaMensagem3,
  textoDoFechoDoSeguimento,
} from "./seguimento-do-cliente";
import { DIAS_DE_RETENCAO_DOS_PEDIDOS } from "./retencao";
import { decidirComAsRegrasNovas } from "./regras-novas-da-retencao";
import { O_DIA_DO_TRABALHO } from "./promessas-publicas";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";

/**
 * d179 (CEO e dono, 01-12-2026) — O ARCO DE ESCASSEZ DOS LEMBRETES DA VITÓRIA.
 * A 2.ª mensagem é a segunda oportunidade, a 3.ª é a última (o arquivo e o
 * apagar), o fecho diz que arquivou e quando apaga. Escassez só verdadeira.
 * Nomes, números e parceiros inventados (o repositório é público).
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

const BASE: DadosDoLembrete = {
  pedidoId: 9179,
  nome: "teodora exemplo",
  servico: "recolha de monos",
  semIva: 100,
  total: 123,
  parceiro: "Recolhas Exemplo",
  validaAte: "2026-12-04",
};

/** Os casos: com e sem nome, valor fechado, por carga, por hora, valor único (sem parceiro), sem IVA a acrescer. */
const CASOS: Record<string, DadosDoLembrete> = {
  "com nome": BASE,
  "sem nome": { ...BASE, nome: null },
  "por carga": { ...BASE, unidade: "carga", semIva: 120, total: 147.6 },
  "por hora": { ...BASE, unidade: "hora", semIva: 50, total: 61.5 },
  "valor único (sem parceiro)": { ...BASE, parceiro: null },
  "sem IVA a acrescer": { ...BASE, semIva: 100, total: 100 },
  "sem o dia": { ...BASE, validaAte: null },
};

const todos = (): string[] => {
  const ms: string[] = [];
  for (const d of Object.values(CASOS)) {
    for (const porque of [null, "avaliacao", "preco"] as const) ms.push(textoDoLembrete({ ...d, porque }));
    ms.push(textoDoUltimoAviso(d));
  }
  ms.push(textoDoFechoAoCliente(9179));
  for (const resposta of ["vai_pensar", "nao_atendeu", "outra_data"] as const) {
    for (const nome of ["Teodora", null]) {
      const s = { pedidoId: 9179, nome, servico: "recolha de monos", resposta };
      ms.push(textoDaMensagem1(s), textoDaMensagem2(s), textoDaMensagem3(s), textoDaMensagem3({ ...s, hora: "10:00" }), textoDaMensagem3({ ...s, hora: "11:30" }));
    }
  }
  ms.push(textoDoFechoDoSeguimento(9179));
  return ms;
};

describe("d179 — os três textos, como saem", () => {
  it("D+1, a 2.ª mensagem (d238: tirar a pressão): em aberto até ao dia real, a proposta, porque é esta, as três opções no fim", () => {
    expect(textoDoLembrete({ ...BASE, porque: "avaliacao" })).toBe(
      "Olá, Teodora! Se agora não for o melhor momento, esteja à vontade. " +
        "As propostas do pedido #9179 (recolha de monos) ficam em aberto até sexta-feira, 04/12; se não fizer sentido avançar agora, falamos noutra altura. " +
        "O parceiro Recolhas Exemplo faz por 123 € com IVA (100 € + IVA). " +
        "É a proposta com melhor relação entre preço e avaliação das que recebeu. " +
        AS_TRES_OPCOES,
    );
    expect(textoDoLembrete({ ...BASE, porque: "preco" })).toContain(A_MAIS_EM_CONTA);
    // Sem porquê (uma proposta só, ou empate), nenhuma das duas frases.
    const sem = textoDoLembrete(BASE);
    expect(sem).not.toContain(MELHOR_RELACAO_PRECO_AVALIACAO);
    expect(sem).not.toContain(A_MAIS_EM_CONTA);
    // Sem nome: «Olá!».
    expect(textoDoLembrete(CASOS["sem nome"]).startsWith("Olá! Se agora não for o melhor momento, esteja à vontade. As propostas do pedido #9179")).toBe(true);
    // Sem o dia (já passou, ou não há): nenhum prazo — «ficam guardadas».
    const semDia = textoDoLembrete(CASOS["sem o dia"]);
    expect(semDia).not.toContain("garantido");
    expect(semDia).not.toContain("em aberto até");
    expect(semDia).toContain("ficam guardadas");
  });

  it("D+1 por carga e por hora: a regra da base logo a seguir ao valor; num valor único, «O parceiro faz por»; sem IVA a acrescer, só o total", () => {
    const carga = textoDoLembrete(CASOS["por carga"]);
    expect(carga).toContain("O parceiro Recolhas Exemplo faz por 147,60 € com IVA (120 € + IVA) por carga.");
    expect(carga).not.toContain("É o total");
    expect(textoDoLembrete(CASOS["por hora"])).toContain("61,50 € com IVA (50 € + IVA) por hora.");
    expect(textoDoLembrete(CASOS["valor único (sem parceiro)"])).toContain("O parceiro faz por 123 € com IVA (100 € + IVA).");
    const isento = textoDoLembrete(CASOS["sem IVA a acrescer"]);
    expect(isento).toContain("O parceiro Recolhas Exemplo faz por 100 €.");
    expect(isento).not.toMatch(/\+ IVA/);
  });

  it("D+3, a última (d238): uma dica, a última mensagem, a proposta, amanhã às 18h arquivo-o sem compromisso, as opções", () => {
    expect(textoDoUltimoAviso(BASE)).toBe(
      "Olá, Teodora! Uma dica para o dia: um acesso livre até à porta e a indicação de onde a carrinha pode parar poupam tempo ao parceiro. " +
        "Não lhe quero ocupar mais tempo com o pedido #9179 (recolha de monos): esta é a última mensagem que lhe mando sobre ele. " +
        "O parceiro Recolhas Exemplo faz por 123 € com IVA (100 € + IVA). " +
        `Amanhã às ${HORA_DO_FECHO}h arquivo-o, sem compromisso nenhum; se mais tarde precisar, é só responder aqui e abrimo-lo de novo. ` +
        AS_TRES_OPCOES,
    );
    expect(textoDoUltimoAviso(CASOS["sem nome"]).startsWith("Olá! Uma dica para o dia:")).toBe(true);
    // Se o D+2 já deu a dica, a última não a repete.
    expect(textoDoUltimoAviso({ ...BASE, jaDeuADica: true })).not.toContain("Uma dica");
    expect(textoDoUltimoAviso(CASOS["por carga"])).toContain("por carga.");
  });

  it("D+4 às 18h, o fecho (d238): para não ficar pendente, arquivado sem compromisso, responda e abrimo-lo de novo, apagado ao fim de N dias", () => {
    expect(textoDoFechoAoCliente(9179)).toBe(
      "Para não ficar pendente, o pedido #9179 foi arquivado, sem compromisso nenhum da sua parte. Se ainda precisar, responda a esta mensagem e abrimo-lo de novo. " +
        `Se ninguém lhe mexer, um pedido arquivado é apagado ${DIAS_DE_RETENCAO_DOS_PEDIDOS} dias depois; fica só um registo sem o seu contacto.`,
    );
  });

  it("o seguimento do «vou pensar» (d83/d90, d238): alterna tirar a pressão e uma dica, a 3.ª com a porta aberta, o mesmo fecho", () => {
    const s = { pedidoId: 9179, nome: "Teodora", servico: "recolha de monos", resposta: "vai_pensar" as const };
    // Par: a 1.ª tira a pressão; ímpar: a 1.ª dá a dica e a 2.ª tira a pressão.
    expect(textoDaMensagem1({ ...s, pedidoId: 9180 })).toBe(
      `Olá, Teodora! Se agora não for o melhor momento, esteja à vontade. O seu pedido #9180 (recolha de monos) fica guardado; se não fizer sentido avançar agora, falamos noutra altura. ${AS_OPCOES_DO_SEGUIMENTO}`,
    );
    expect(textoDaMensagem2(s)).toBe(
      `Olá, Teodora! Se agora não for o melhor momento, esteja à vontade. O seu pedido #9179 (recolha de monos) fica guardado; se não fizer sentido avançar agora, falamos noutra altura. ${AS_OPCOES_DO_SEGUIMENTO}`,
    );
    expect(textoDaMensagem3({ ...s, hora: "10:00" })).toBe(
      "Olá, Teodora! Não lhe quero ocupar mais tempo com o pedido #9179 (recolha de monos): esta é a última mensagem que lhe mando sobre ele. " +
        `Amanhã às 18h arquivo-o, sem compromisso nenhum; se mais tarde precisar, é só responder aqui e abrimo-lo de novo. ${AS_OPCOES_DO_SEGUIMENTO}`, // d186: o arquivo às 18h
    );
    expect(textoDoFechoDoSeguimento(9179)).toBe(textoDoFechoAoCliente(9179));
  });
});

describe("d179 — escassez só verdadeira", () => {
  it("a frase da retenção vem da constante da purga (nunca o número à mão)", () => {
    expect(O_ARQUIVADO_E_APAGADO).toBe(`Se ninguém lhe mexer, um pedido arquivado é apagado ${DIAS_DE_RETENCAO_DOS_PEDIDOS} dias depois; fica só um registo sem o seu contacto.`);
    const fonte = ler("src/lib/validade-do-orcamento.ts");
    // d185: a frase do Jurídico — o relógio é o da última mexida, e fica um registo sem o contacto.
    expect(fonte).toContain("apagado ${DIAS_DE_RETENCAO_DOS_PEDIDOS} dias depois; fica só um registo sem o seu contacto.");
    expect(fonte).not.toMatch(/apagad[oa]s? ao fim de \d/);
    expect(ler("src/lib/seguimento-do-cliente.ts")).not.toMatch(/apagad[oa]s? ao fim de \d/);
  });

  it("é verdade na purga de hoje: os arquivados saem aos DIAS_DE_RETENCAO_DOS_PEDIDOS (o cron passa a constante, o SQL conta os arquivados)", () => {
    const cron = ler("src/app/api/cron/purgar-pedidos/route.ts");
    expect(cron).toMatch(/purgarPedidosTerminados\(DIAS_DE_RETENCAO_DOS_PEDIDOS,/);
    const db = ler("src/lib/db.ts");
    const i = db.indexOf("export async function purgarPedidosTerminados(");
    expect(i).toBeGreaterThan(-1);
    const corpo = db.slice(i, i + 6000);
    expect(corpo).toMatch(/IN \('concluido', 'cancelado', 'arquivado'\)\s+AND \$\{relogio\} < NOW\(\) - INTERVAL \$\{n\} DAY/);
  });

  it("é verdade nas regras novas da d32 (com o interruptor ligado): um arquivado sem trabalho nem dinheiro apaga-se aos mesmos dias", () => {
    const p = (diasParado: number) => ({
      id: 9179,
      status: "arquivado",
      diasParado,
      dataMarcadaPassou: true,
      temPreco: false,
      anonimizado: false,
      negociacoes: [],
    });
    expect(decidirComAsRegrasNovas(p(DIAS_DE_RETENCAO_DOS_PEDIDOS - 1)).faz).toBe("fica");
    expect(decidirComAsRegrasNovas(p(DIAS_DE_RETENCAO_DOS_PEDIDOS)).faz).toBe("apagar");
  });

  it("a hora do arquivo vem de HORA_DO_FECHO; o dia do «garantido até» só vai se ainda não passou", () => {
    expect(SE_NAO_TIVERMOS_RESPOSTA).toContain(`Amanhã às ${HORA_DO_FECHO}h`);
    const base = ler("src/lib/validade-do-orcamento-na-base.ts");
    expect(base).toContain("validaAte: diaDaValidade(c.desde) >= diaEmLisboa(agora) ? diaDaValidade(c.desde) : null,");
    expect(base).toContain("porque: tem.porque ?? null,");
    expect((base.match(/porqueEstaProposta\(candidatas, escolhida\)/g) ?? []).length).toBe(2);
    // Acabou o A/B da d91 no D+1.
    expect(base).not.toContain("varianteDoLembrete");
    expect(ler("src/lib/validade-do-orcamento.ts")).not.toContain("varianteDoLembrete");
    // O seguimento diz a hora do ciclo.
    expect(ler("src/lib/seguimento-do-cliente-na-base.ts")).toContain("hora: horaDoCiclo(c),");
  });

  it("«melhor relação preço/avaliação» só quando a escolhida ganhou pela avaliação; «a mais em conta» só quando é mesmo a mais barata", () => {
    const p = (id: number, total: number, media: number | null): PropostaCandidata => ({
      negociacaoId: id,
      parceiro: `Parceiro ${id}`,
      semIva: total / 1.23,
      total,
      nota: media == null ? null : { media, quantas: 5 },
    });
    // Até 10 % mais cara, com melhor avaliação → escolhida pela avaliação.
    const a = [p(1, 100, 3.5), p(2, 108, 4.8)];
    expect(porqueEstaProposta(a, melhorProposta(a))).toBe("avaliacao");
    // A mais barata, mais barata do que todas → «a mais em conta».
    const b = [p(1, 100, 4), p(2, 150, 4.9)];
    expect(porqueEstaProposta(b, melhorProposta(b))).toBe("preco");
    // Uma só → nada.
    const c = [p(1, 100, 4)];
    expect(porqueEstaProposta(c, melhorProposta(c))).toBeNull();
    // Trabalho CLYON: todos ao mesmo valor; ganha a melhor nota → avaliação; sem notas → nada.
    const d = [p(1, 100, 4.2), p(2, 100, 4.9)];
    expect(porqueEstaProposta(d, melhorProposta(d))).toBe("avaliacao");
    const e = [p(1, 100, null), p(2, 100, null)];
    expect(porqueEstaProposta(e, melhorProposta(e))).toBeNull();
    expect(porqueEstaProposta([], null)).toBeNull();
  });

  it("a promessa do dia é a única (O_DIA_DO_TRABALHO)", () => {
    expect(ESCOLHER_AGORA_NAO_OBRIGA).toContain(O_DIA_DO_TRABALHO);
    expect(ESCOLHER_AGORA_NAO_E_JA).toContain(O_DIA_DO_TRABALHO);
  });
});

describe("d179 — as regras de sempre", () => {
  it("«parceiro», nunca «profissional»; sem «próprio dia»/«mesmo dia»; sem vagas inventadas; o trabalho é do parceiro", () => {
    for (const t of todos()) {
      expect(t).not.toMatch(/profissiona/i);
      expect(t).not.toMatch(/pr[oó]prio dia|mesmo dia/i);
      expect(t).not.toMatch(/\bvagas?\b|só restam|últimas? vagas?/i);
      expect(t).not.toMatch(/\b(levamos|recolhemos|fazemos|carregamos)\b/i);
      expect(t).not.toMatch(/assistente online|virtual/i);
      expect((t.match(/\p{Extended_Pictographic}/gu) ?? []).length).toBeLessThanOrEqual(1);
    }
  });

  it("o sem IVA nunca sozinho", () => {
    for (const t of todos()) {
      const semIva = t.match(/[\d ,]+ € \+ IVA/g) ?? [];
      const comIva = t.match(/[\d ,]+ € com IVA/g) ?? [];
      expect(comIva.length, t).toBeGreaterThanOrEqual(semIva.length);
    }
  });

  it("as três opções letra a letra no fim: o «1», o «2» e o «3» continuam a ler-se", () => {
    for (const d of Object.values(CASOS)) {
      for (const t of [textoDoLembrete(d), textoDoLembrete({ ...d, porque: "avaliacao" }), textoDoUltimoAviso(d)]) {
        expect(t.endsWith(AS_TRES_OPCOES)).toBe(true);
        expect(aUltimaSaidaE(t, d.pedidoId)).toBe("lembrete");
      }
    }
    expect(lerRespostaAoLembrete("1")).toBe("avancar");
    expect(lerRespostaAoLembrete("3")).toBe("cancelar");
    for (const resposta of ["vai_pensar", "nao_atendeu", "outra_data"] as const) {
      const s = { pedidoId: 9179, nome: null, servico: "recolha de monos", resposta, hora: "10:00" };
      for (const t of [textoDaMensagem2(s), textoDaMensagem3(s)]) {
        expect(t.endsWith(AS_OPCOES_DO_SEGUIMENTO)).toBe(true);
        expect(eMensagemDoSeguimento(t, 9179)).toBe(true);
      }
    }
  });

  it("por email, o fecho e as opções não dizem «responda» (d102)", () => {
    const fecho = paraEmail(textoDoFechoDoSeguimento(9179), null);
    expect(fecho).not.toMatch(/responda/i);
    expect(fecho).toContain("fale connosco pelo WhatsApp");
    expect(fecho).toContain(O_ARQUIVADO_E_APAGADO);
    const terceira = paraEmail(textoDaMensagem3({ pedidoId: 9179, nome: null, servico: "recolha de monos", resposta: "vai_pensar" }), null);
    expect(terceira).not.toContain("Responda 1");
  });

  it("têm tradução fixa em inglês, francês e espanhol (sem ela, o cliente estrangeiro não recebe a mensagem)", () => {
    for (const l of ["en", "fr", "es"] as const) {
      const faltam = todos().filter((m) => traducaoFixa(m, l) == null);
      // A frase que falta, para a ver logo.
      const frases = faltam.flatMap((m) => m.split(/(?<=[.!?])\s+(?=\S)/)).filter((f) => traducaoFixa(f, l) == null);
      expect(frases, l).toEqual([]);
      expect(faltam, l).toEqual([]);
    }
    expect(traducaoFixa(textoDoLembrete({ ...BASE, porque: "avaliacao" }), "en")).toContain("best balance between price and rating");
    expect(traducaoFixa(textoDoUltimoAviso(BASE), "en")).toContain("Tomorrow at 6 pm I'll archive it, with no obligation at all");
    expect(traducaoFixa(textoDoFechoAoCliente(9179), "en")).toContain(`If nobody touches it, an archived request is deleted ${DIAS_DE_RETENCAO_DOS_PEDIDOS} days later; only a record without your contact details is kept.`);
    expect(traducaoFixa(textoDaMensagem3({ pedidoId: 9179, nome: null, servico: "recolha de monos", resposta: "vai_pensar", hora: "11:30" }), "fr")).toContain(
      "Demain à 18h je l'archive", // d186: o arquivo às 18h, seja qual for a hora do ciclo
    );
  });
});
