/**
 * O CADERNO DA d200 — 03-12-2026 (CEO e dono). «Muitas perguntas que ela
 * poderia responder, ela não responde ou ignora; muitas coisas não entende…
 * o formulário não está a ser preenchido como deveria.»
 *
 * Quinze situações tiradas de duas conversas reais (uma mudança e um sofá),
 * com os dados todos inventados: nomes, ruas, números e códigos postais. Cada
 * uma prova a CAUSA, e não só o caso. Corre antes e depois das correcções.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { nomeDoTexto } from "./leitor-da-recolha";
import * as Recolha from "./whatsapp-recolha";
import * as Insistir from "./nao-insistir";
import * as Ponta from "./a-ponta-da-mudanca";
import * as Nif from "./o-nif-depois-do-pedido";
import * as Prop from "./vitoria-agente/propostas-do-agente";
import * as Aviso from "./vitoria-agente/aviso-ao-modelo";
import * as Adj from "./mensagem-de-adjudicacao";
import * as Escolha from "./a-escolha-e-a-desistencia";
import * as Inclui from "./vitoria-agente/o-que-o-servico-inclui";
import { ATENDIMENTO } from "./promessas-publicas";
import { ELEVADOR_EXTERIOR } from "./tabela-das-mudancas";
import { valorSemEComIva } from "./preco-de-referencia";
import { NO_FIM_DO_TRABALHO } from "./quando-se-paga";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;
const R = Recolha as Qualquer;
const P = Ponta as Qualquer;
const N = Nif as Qualquer;
const PR = Prop as Qualquer;
const A = Adj as Qualquer;
const E = Escolha as Qualquer;
const I = Inclui as Qualquer;
const AV = Aviso as Qualquer;

const PERGUNTA_DA_FATURA: string = R.PERGUNTA_DA_FATURA;

describe("d200 — o caderno das dezasseis situações", () => {
  it("1. «Fala doroteia» é a Doroteia, e não a «Fala»", () => {
    expect(nomeDoTexto("Fala doroteia", true)).toBe("Doroteia");
    expect(nomeDoTexto("Fala doroteia")).toBe("Doroteia");
    expect(nomeDoTexto("Olá, aqui é Doroteia Pinhal", false)).toBe("Doroteia Pinhal");
    expect(nomeDoTexto("É a Doroteia", true)).toBe("Doroteia");
  });

  it("2. a morada fora de ordem vai para a ponta certa, limpa, e a correcção manda", () => {
    const origem: Qualquer = {};
    R.guardarMorada(origem, "de vale das amoras.aonde vou sair . É avenida das glicínias altas n20 1D");
    expect(origem.address).toMatch(/^Avenida das Glic[ií]nias Altas,? n\.?º? ?20$/i);
    expect(origem.floor).toBe("1");
    expect(origem.city).toBe("Vale das Amoras");
    expect(origem.moradaDestino).toBeUndefined();

    const destino: Qualquer = { serviceType: "mudanca" };
    R.guardarMorada(destino, "aonde vou morar é na rua dos pinheiros mansos n4 3 esquerdo");
    expect(destino.address).toBeUndefined();
    expect(destino.moradaDestino).toMatch(/Rua dos Pinheiros Mansos,? n\.?º? ?4$/i);
    expect(destino.andarDestino).toBe("3");

    // Disse que NÃO havia elevador, e corrige: a casa de onde sai tem; a nova não.
    const k = P.reencaminharPelaPonta({}, "a casa de onde saio tem elevador; na casa nova não há elevador", "elevadorDestino");
    const d = R.fundirCampos({ serviceType: "mudanca", hasElevator: "no" }, k);
    expect(d.hasElevator).toBe("yes");
    expect(d.elevadorDestino).toBe("no");
  });

  it("3. «O destino aonde vou morar?» é um pedido de explicação, não uma pergunta para anotar", () => {
    const r: string | null = P.esclarecerAPergunta("O destino aonde vou morar?", "moradaDestino");
    expect(r).toBeTruthy();
    expect(r).toMatch(/vai morar/);
    expect(r).not.toMatch(/anotad/i);
  });

  it("4. numa mudança, a data não é a descrição: pergunta-se a casa (T1, T2…) ou os móveis", () => {
    const dados: Qualquer = { serviceType: "mudanca", contactName: "Doroteia", quandoTexto: "amanhã" };
    const pergunta: string = R.perguntaDo("descricao", dados, false);
    const r = Insistir.semRepetirAPergunta(
      { estado: { passo: "descricao", dados }, resposta: pergunta } as Qualquer,
      [
        { direccao: "out", texto: pergunta },
        { direccao: "in", texto: "amanhã de manhã, por volta das 10h" },
      ],
    );
    expect(r.estado.dados.saltados ?? []).not.toContain("descricao");
    expect(r.estado.dados.description).toBeUndefined();
    expect(r.resposta).toMatch(/T1|T2|alguns m[oó]veis/);
    expect(P.respostaServeAoPasso("descricao", "um T2 com poucas coisas", dados)).toBe(true);
  });

  it("5. «Sim» ao NIF depois do pedido registado leva a pedir o número", () => {
    // Na recolha, o NIF continua a não se pedir antes do pedido (decisão do dono de 13-10-2026).
    const pede = N.respostaAoNifDepoisDoPedido(PERGUNTA_DA_FATURA, "Sim");
    expect(pede?.resposta).toMatch(/n[uú]mero/i);
    expect(pede?.nif ?? null).toBeNull();
    const grava = N.respostaAoNifDepoisDoPedido(PERGUNTA_DA_FATURA, "123456789");
    expect(grava?.nif).toBe("123456789");
    // Sem a pergunta da fatura em cima, um «sim» não é do NIF.
    expect(N.respostaAoNifDepoisDoPedido("Ficou marcado para amanhã.", "Sim")).toBeNull();
  });

  it("6. o código postal e o acesso de cada ponta ficam na ponta deles", () => {
    const cp = R.codigoPostalELocalidade("código postal da ribeira das gaivotas seixal 2840-999");
    expect(cp.postalCode).toBe("2840-999");
    expect(cp.city).not.toMatch(/^(c[oó]digo|da|de|do)\b/i);
    expect(cp.city?.toLowerCase()).toMatch(/^ribeira das gaivotas/);

    const d = R.guardarARespostaComoVeio({ serviceType: "mudanca" }, "elevadorDestino", "não tem elevador");
    expect(d.elevadorDestino).toBe("no");
    expect(d.hasElevator).toBeUndefined();
  });

  it("7. origem e destino na mesma frase é uma mudança", () => {
    expect(R.servicoDoTexto("preciso de levar as minhas coisas de vale das amoras para a ribeira das gaivotas")).toBe("mudanca");
  });

  it("8. «Quale seria o preço?» por um sofá: a estimativa de alguns móveis, com o IVA ao lado", () => {
    const nota: string = R.notaDoPrecoPara("Quale seria o preço?", "confirmar", false, "mudanca", null, "levar um sofá de 3 lugares");
    expect(nota).toMatch(/2 h/);
    expect(nota).toMatch(/\+ IVA \(/);
    expect(nota).not.toMatch(/\bT3\b/);
  });

  it("9. a ponte encontra o id da fotografia mesmo quando o WhatsApp Web não o dá em msg.id", () => {
    const ponte = readFileSync(join(process.cwd(), "ponte-whatsapp", "index.js"), "utf8");
    expect(ponte).toMatch(/function idDaMensagem\(/);
    expect(ponte).toMatch(/_data\?\.id/);
    expect(ponte).toMatch(/idDaMensagem\(msg\)/);
  });

  it("10. «Qual é o preço total?» numa proposta à hora: o mínimo de horas × a hora, e o aviso", () => {
    const t: string | null = PR.estimativaDaPropostaAHora({ base: "hora", conta: { total: 59.33 } });
    expect(t).toMatch(/2 h × 59,33 € = 118,66 €/);
    expect(t).toMatch(/horas no dia/);
    expect(PR.estimativaDaPropostaAHora({ base: "trabalho", conta: { total: 120 } })).toBeNull();
  });

  it("11. «Pode ser amanhã até às 16:30?» numa mudança à hora: pergunta-se ao parceiro", () => {
    const prop: Qualquer = { conta: { total: 59.33 }, base: "hora", parceiro: "Mudanças Exemplo", pedidoId: 1 };
    expect(Prop.motivoParaNaoFecharPeloAgente(prop, {}, new Date())).toMatch(/hora/);
    expect(PR.motivoParaNaoFecharPeloAgente(prop, {}, new Date(), { soPerguntar: true })).toBeNull();
  });

  it("12. o pagamento no fim e a morada actualizada respondem-se pelas regras", () => {
    const aviso: string = AV.AVISO_AO_MODELO;
    expect(aviso).toContain(`«O pagamento é depois?»`);
    expect(aviso).toContain(NO_FIM_DO_TRABALHO);
    expect(aviso).toMatch(/morada já foi actualizada/);
    expect(aviso).toMatch(/Nunca peças para voltar a enviar as fotografias/);
  });

  it("13. a adjudicação diz o isento uma vez, e sem «por em dinheiro»", () => {
    const bloco: string = Adj.valorDoBlocoDoNovoModelo({
      base: "hora",
      porHora: { semIva: 48.24, total: 59.33 },
      semIva: 96.48,
      total: 118.66,
      isento: true,
      minimoHoras: 2,
    } as Qualquer);
    expect(bloco.match(/isento/gi)?.length ?? 0).toBe(1);
    expect(A.formasEmPalavras(["dinheiro"])).toBe("em dinheiro no local");
    expect(A.formasEmPalavras(["mbway", "dinheiro"])).not.toMatch(/por em/);
  });

  it("14. o horário da equipa vem de uma só fonte", () => {
    expect(E.mensagemDaEscolhaComAEquipa("Mudanças Exemplo")).toContain(ATENDIMENTO);
  });

  it("16. «A ligação do meu pedido já não está válida» — envia-a ela, e só de um pedido deste telefone", async () => {
    const NL = (await import("./nova-ligacao-do-pedido")) as Qualquer;
    const { quemResponde } = (await import("./vitoria-agente/ao-vivo")) as Qualquer;
    const t = "A ligação do meu pedido já não está válida. Podem enviar-me uma nova?";
    expect(NL.pedeNovaLigacao(t)).toBe(true);
    expect(NL.pedeNovaLigacao("Qual é o preço total?")).toBe(false);
    expect(NL.pedidoDaNovaLigacao(t, [512])).toEqual({ pedidoId: 512 });
    // O número de um pedido que não é deste telefone não conta.
    expect(NL.pedidoDaNovaLigacao("A ligação do pedido #999 não abre", [512, 498])).toEqual({ perguntar: [512, 498] });
    expect(NL.pedidoDaNovaLigacao("A ligação do pedido #498 não abre", [512, 498])).toEqual({ pedidoId: 498 });
    expect(NL.pedidoDaNovaLigacao(t, [])).toBeNull();
    expect(NL.mensagemDaNovaLigacao(512, "https://exemplo.test/pedido/abc")).not.toMatch(/n[aã]o consigo/i);
    // Com o agente ligado, quem a envia é o código.
    const s = { interrompida: false, imagens: 0, videos: 0, texto: t, temPedidos: true, recolhaEmCurso: false, perguntaDeDadosAEspera: false, oCodigoLe: false };
    expect(quemResponde(s).quem).toBe("regras");
  });

  it("15. «Já inclui com elevador exterior?» responde-se pelas regras, com o valor da tabela e o IVA ao lado", () => {
    const m = I.oQueOServicoInclui("mudanca");
    expect(m.elevadorExterior).toContain(valorSemEComIva(ELEVADOR_EXTERIOR));
    expect(m.elevadorExterior).toMatch(/não inclui/i);
    expect(m.elevadorExterior).toMatch(/andares a pé/);
    expect(m.elevadorExterior).toMatch(/confirm/);
  });
});
