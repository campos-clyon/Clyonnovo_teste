import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mensagemEmCartoes, lerOsCartoes, validadeNoCartao } from "./propostas-em-cartoes";
import {
  acrescentarAosCartoes,
  editaOuLinhaCurta,
  juntarALinhaCurtaALista,
  lerALinhaDaPropostaQueChegouDepois,
  linhaDaPropostaQueChegouDepois,
  numerarAsNovas,
} from "./proposta-que-chega-depois";
import { comOsIdsDaListaGravada, escolhaNaLista, lerAListaDasPropostas } from "./a-escolha-e-a-desistencia";
import { estadoDoEnvio, type PedidoParaOEnvio } from "./envio-das-propostas-ao-cliente";
import { paraTeclado } from "./whatsapp-cloud";
import * as ponte from "../../ponte-whatsapp/editar-mensagem.js";

/*
 * O CADERNO DA d208 (CEO e dono, 03-12-2026) — dados inventados.
 *
 * O caso (o #728): a mensagem das propostas saiu com 3, e a 4.ª chegou uns 3
 * minutos depois. Até 15 min, a ponte edita a mensagem e a 4.ª entra no fim
 * com o número 4; depois disso, sai só uma linha curta com o 4 — nunca a lista
 * toda outra vez —, e o «4» escolhe a 4.ª, o «2» a 2.ª, como o cliente as viu.
 */

const PEDIDO = 9876;
const ENVIADA = new Date("2026-12-03T10:00:00Z");
const TRES = [
  { parceiro: "Recolhas Exemplo", total: 98.4 },
  { parceiro: "Transportes Ficticios", total: 123 },
  { parceiro: "Mudancas Imaginarias", total: 150 },
];
const QUE_SAIU = paraTeclado(
  mensagemEmCartoes({
    saudacao: "Olá, Ana! 👋",
    pedidoId: PEDIDO,
    servico: "recolha de móveis",
    propostas: TRES,
    validade: validadeNoCartao(ENVIADA),
  }),
);
const QUARTA = numerarAsNovas(3, [{ parceiro: "Carrinhas de Teste", total: 110.7 }]);

const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");

describe("d208 — 1. até 15 min, a mensagem edita-se", () => {
  it("a 4.ª entra no fim, com o número 4, e o resto fica igual", () => {
    const novo = acrescentarAosCartoes(QUE_SAIU, QUARTA)!;
    expect(novo).not.toBeNull();
    const lidos = lerOsCartoes(novo)!;
    expect(lidos.pedidoId).toBe(PEDIDO);
    expect(lidos.linhas.map((l) => [l.n, l.parceiro, l.valor])).toEqual([
      [1, "Recolhas Exemplo", "98,40 €"],
      [2, "Transportes Ficticios", "123,00 €"],
      [3, "Mudancas Imaginarias", "150,00 €"],
      [4, "Carrinhas de Teste", "110,70 €"],
    ]);
    expect(novo).toContain("já tem *4 propostas*.");
    expect(novo).not.toContain("já tem *3 propostas*.");
    // A saudação, o «👉», o «paga no fim» e a validade ficam como estavam.
    expect(novo.startsWith("Olá, Ana! 👋")).toBe(true);
    expect(novo).toContain(validadeNoCartao(ENVIADA));
    expect(novo.indexOf("4️⃣ *Carrinhas de Teste*")).toBeLessThan(novo.indexOf("👉"));
    // É a lista que a escolha lê.
    expect(lerAListaDasPropostas(novo)?.linhas.length).toBe(4);
  });

  it("de 1 proposta para 2: o plural e a linha do número mudam", () => {
    const uma = mensagemEmCartoes({ saudacao: "Olá! 👋", pedidoId: PEDIDO, propostas: [TRES[0]] });
    const novo = acrescentarAosCartoes(uma, numerarAsNovas(1, [TRES[1]]))!;
    expect(novo).toContain("já tem *2 propostas*.");
    expect(novo).toContain("Valores finais, *IVA incluído*:");
    expect(novo).toContain("👉 Responda só com o número (ex.: *1*).");
    expect(novo).not.toContain("Responda *1* para aceitar");
  });

  it("números que não continuam os da mensagem, ou um texto que não é dos cartões: não se edita", () => {
    expect(acrescentarAosCartoes(QUE_SAIU, numerarAsNovas(5, [{ parceiro: "X", total: 1 }]))).toBeNull();
    expect(acrescentarAosCartoes("Bom dia, como posso ajudar?", QUARTA)).toBeNull();
  });

  it("edita-se aos 3 min pela ponte; aos 15, sem id do WhatsApp, ou com outra mensagem depois, linha curta", () => {
    const base = { waId: "true_351900000000@c.us_3EB0ABC", eAUltima: true, textoEditado: "x" };
    expect(editaOuLinhaCurta({ ...base, saiuHaMinutos: 3 })).toBe("editar");
    expect(editaOuLinhaCurta({ ...base, saiuHaMinutos: 15 })).toBe("linha_curta");
    expect(editaOuLinhaCurta({ ...base, saiuHaMinutos: 3, waId: null })).toBe("linha_curta");
    expect(editaOuLinhaCurta({ ...base, saiuHaMinutos: 3, eAUltima: false })).toBe("linha_curta");
    expect(editaOuLinhaCurta({ ...base, saiuHaMinutos: 3, textoEditado: null })).toBe("linha_curta");
  });
});

describe("d208 — 2. depois dos 15 min, uma linha curta (e os números batem)", () => {
  const LINHA = linhaDaPropostaQueChegouDepois(PEDIDO, QUARTA);

  it("a linha diz só a nova, com o número 4, e «1 a 4»", () => {
    expect(LINHA).toBe(
      `Chegou mais uma proposta para o seu pedido #${PEDIDO}: 4️⃣ Carrinhas de Teste — 110,70 € (IVA incluído). Responda com o número da que prefere (1 a 4).`,
    );
    expect(LINHA).not.toContain("Recolhas Exemplo");
    const duas = linhaDaPropostaQueChegouDepois(PEDIDO, numerarAsNovas(3, [TRES[0], TRES[1]]));
    expect(duas).toContain("Chegaram mais 2 propostas para o seu pedido");
    expect(duas).toContain("(1 a 5)");
  });

  it("lê-se do fio (já com o «—» passado a «-» pelo teclado)", () => {
    const noFio = paraTeclado(LINHA);
    expect(lerALinhaDaPropostaQueChegouDepois(noFio)).toEqual({
      pedidoId: PEDIDO,
      linhas: [{ n: 4, parceiro: "Carrinhas de Teste", valor: "110,70 €" }],
    });
    expect(lerAListaDasPropostas(noFio)?.linhas.map((l) => l.n)).toEqual([4]);
  });

  it("o «4» escolhe a 4.ª e o «2» a 2.ª — pela lista gravada (a de antes mais a nova)", () => {
    const antes = [
      { n: 1, negociacaoId: 501, parceiro: "Recolhas Exemplo", total: 98.4 },
      { n: 2, negociacaoId: 502, parceiro: "Transportes Ficticios", total: 123 },
      { n: 3, negociacaoId: 503, parceiro: "Mudancas Imaginarias", total: 150 },
    ];
    const gravada = juntarALinhaCurtaALista(antes, [{ n: 4, negociacaoId: 504, parceiro: "Carrinhas de Teste", total: 110.7 }]);
    expect(gravada.map((l) => l.n)).toEqual([1, 2, 3, 4]);
    const lida = lerAListaDasPropostas(paraTeclado(LINHA))!;
    const linhas = comOsIdsDaListaGravada(lida.linhas, gravada);
    expect(linhas.map((l) => [l.n, l.negociacaoId])).toEqual([
      [1, 501],
      [2, 502],
      [3, 503],
      [4, 504],
    ]);
    const propostas = [504, 501, 503, 502].map((id) => ({ negociacaoId: id, parceiro: `P${id}`, comoOClienteVe: "", base: "total" })) as never[];
    const quatro = escolhaNaLista("4", linhas, propostas);
    expect(quatro.tipo === "escolheu" && (quatro.proposta as { negociacaoId: number }).negociacaoId).toBe(504);
    const dois = escolhaNaLista("2", linhas, propostas);
    expect(dois.tipo === "escolheu" && (dois.proposta as { negociacaoId: number }).negociacaoId).toBe(502);
  });

  it("uma lista inteira (começa no 1) não leva linhas de outra lista gravada", () => {
    const lida = lerAListaDasPropostas(QUE_SAIU)!;
    const velha = [{ n: 4, negociacaoId: 999, parceiro: "Antiga", total: 1 }];
    expect(comOsIdsDaListaGravada(lida.linhas, velha).map((l) => l.n)).toEqual([1, 2, 3]);
  });
});

describe("d208 — 3. as regras do envio: a edição não é mensagem nova", () => {
  const base: PedidoParaOEnvio = {
    pedidoId: PEDIDO,
    parceiros: 4,
    primeiraEm: new Date("2026-12-03T09:00:00Z"),
    ultimaMudancaEm: new Date("2026-12-03T10:03:00Z"),
    jaEnviado: false,
    ultimoEnvioEm: ENVIADA,
    enviosHoje: 3,
    novas: 1,
    melhorComIva: 98.4,
    temTelemovel: true,
  };
  const editavel = { ...base, editavelAte: new Date(ENVIADA.getTime() + 14 * 60_000) };

  it("a 4.ª aos 3 min sai na janela da edição (aos 12 min no máximo), mesmo com 3 mensagens hoje", () => {
    const e = estadoDoEnvio(editavel, new Date("2026-12-03T10:12:00Z"));
    expect(e).toMatchObject({ tipo: "sai", agora: true });
    // Sem a janela da edição: as 2 h e as 3 por dia da d123.
    const semEdicao = estadoDoEnvio(base, new Date("2026-12-03T10:12:00Z"));
    expect(semEdicao).toMatchObject({ tipo: "sai", agora: false });
  });

  it("a que chega depois dos 14 min já não é edição: vai no resumo de amanhã às 11h (d240: uma por dia; era 2 h depois)", () => {
    const tarde = { ...editavel, ultimaMudancaEm: new Date("2026-12-03T10:20:00Z"), enviosHoje: 1 };
    const e = estadoDoEnvio(tarde, new Date("2026-12-03T10:31:00Z"));
    expect(e.tipo === "sai" && e.quando.toISOString()).toBe("2026-12-04T11:00:00.000Z");
    // Sem outra mensagem hoje (a de antes foi ontem), as 2 h da d123 continuam.
    const deOntem = { ...tarde, enviosHoje: 0, editavelAte: null, ultimoEnvioEm: new Date("2026-12-02T18:00:00Z") };
    const o = estadoDoEnvio(deOntem, new Date("2026-12-03T10:31:00Z"));
    expect(o.tipo === "sai" && o.quando.toISOString()).toBe("2026-12-03T11:00:00.000Z");
  });

  it("fora da janela d186 (depois das 20h de Lisboa) também não edita: fica para a manhã", () => {
    const noite = {
      ...editavel,
      ultimoEnvioEm: new Date("2026-12-03T19:58:00Z"),
      ultimaMudancaEm: new Date("2026-12-03T20:01:00Z"),
      editavelAte: new Date("2026-12-03T20:12:00Z"),
    };
    const e = estadoDoEnvio(noite, new Date("2026-12-03T20:05:00Z"));
    expect(e).toMatchObject({ tipo: "sai", agora: false });
  });
});

describe("d208 — 4. a ponte edita (whatsapp-web.js, com um cliente falso)", () => {
  const cliente = (msg: unknown) => ({ getMessageById: async () => msg });

  it("edita a mensagem nossa e devolve o id", async () => {
    let recebeu = "";
    const msg = {
      fromMe: true,
      edit: async (t: string) => {
        recebeu = t;
        return { id: { _serialized: "true_351900000000@c.us_3EB0ABC" } };
      },
    };
    expect(await ponte.editarMensagem(cliente(msg), "true_351900000000@c.us_3EB0ABC", "texto novo")).toBe(
      "true_351900000000@c.us_3EB0ABC",
    );
    expect(recebeu).toBe("texto novo");
  });

  it("o WhatsApp já não deixa (edit devolve null), a mensagem não é nossa, ou não existe: EdicaoQueNaoSaiu", async () => {
    await expect(ponte.editarMensagem(cliente({ fromMe: true, edit: async () => null }), "x", "t")).rejects.toBeInstanceOf(
      ponte.EdicaoQueNaoSaiu,
    );
    await expect(ponte.editarMensagem(cliente({ fromMe: false, edit: async () => ({}) }), "x", "t")).rejects.toBeInstanceOf(
      ponte.EdicaoQueNaoSaiu,
    );
    await expect(ponte.editarMensagem(cliente(null), "x", "t")).rejects.toBeInstanceOf(ponte.EdicaoQueNaoSaiu);
    await expect(
      ponte.editarMensagem({ getMessageById: async () => Promise.reject(new Error("página")) }, "x", "t"),
    ).rejects.toBeInstanceOf(ponte.EdicaoQueNaoSaiu);
  });

  it("o PATCH leva o id do WhatsApp de cada mensagem que sai", () => {
    expect(ponte.corpoDaConfirmacao(12, "abc")).toEqual({ ids: [12], waIds: { 12: "abc" } });
    expect(ponte.corpoDaConfirmacao(12, null)).toEqual({ ids: [12] });
  });

  it("os fios ligados: o cabeçalho, a edição no despacho, o Dockerfile, a rota e a fila", () => {
    const index = ler("ponte-whatsapp/index.js");
    expect(index).toContain('"X-Ponte-Edita": "1"');
    expect(index).toContain("if (m.editar) await editar(m.editar, m.texto);");
    expect(index).toContain("waId = await enviar(m.telefone, m.texto);");
    expect(index).toContain("edicaoFalhou: { id: m.id, porque: e.message }");
    expect(ler("ponte-whatsapp/Dockerfile")).toContain("editar-mensagem.js");
    expect(JSON.parse(ler("ponte-whatsapp/package.json")).dependencies["whatsapp-web.js"]).toMatch(/^1\.(2[4-9]|3\d)\./);
    const rota = ler("src/app/api/whatsapp/ponte/route.ts");
    expect(rota).toContain("aEdicaoFalhouNaFila(");
    expect(rota).toContain("guardarIdsDoWhatsAppNaFila(");
    expect(rota.match(/ponteComEdicoes\(req\)/g)?.length).toBe(2);
    const db = ler("src/lib/db.ts");
    expect(db).toContain('${comEdicoes ? "" : "AND editarWaId IS NULL"}');
    const envio = ler("src/lib/envio-das-propostas-ao-cliente-na-base.ts");
    expect(envio).toContain("planoDaPropostaNova(c, telefoneDoCliente)");
    expect(envio).toContain("editarMensagemDasPropostasWhatsApp(");
  });
});
