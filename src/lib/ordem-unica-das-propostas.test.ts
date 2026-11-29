import { describe, expect, it } from "vitest";

/**
 * URGÊNCIA 29-11-2026 — A ORDEM ÚNICA DAS PROPOSTAS E A LISTA GRAVADA.
 *
 * O caso, com dados inventados: 4 propostas no mesmo pedido; a mensagem ao
 * cliente disse-as pela mais barata primeiro; o cliente respondeu «1)»; o
 * sistema leu o «1» pela ordem das negociações na base e fechou com a 4.ª
 * (a mais cara). E a troca de parceiro feita a seguir levou o valor do
 * anterior por cima da proposta do parceiro certo.
 *
 * Aqui: a ordem (pelo total com IVA, o empate pela chegada); a Mesa, a
 * mensagem e a Vitória com os mesmos números; o «1» lido da lista enviada
 * (mesmo «à mão», mesmo com uma proposta mais barata chegada depois); o valor
 * mostrado é o da proposta gravada; e a troca fica com a proposta de quem
 * recebe o trabalho.
 */

import { chegadaDaProposta, numerarAsPropostas, ordenarAsPropostas } from "./ordem-das-propostas";
import { propostasParaOCliente } from "./mensagem-das-propostas";
import { lerAMensagemCurtaDasPropostas, mensagemDasPropostasVariada, type PropostaCurta } from "./propostas-curtas";
import {
  comOsIdsDaListaGravada,
  escolhaNaLista,
  idsDasLinhas,
  lerAListaDasPropostas,
  numeroDaEscolha,
  ultimaSaidaComAListaDasPropostas,
  ultimaSaidaDaVitoria,
} from "./a-escolha-e-a-desistencia";
import { propostasParaOAgente, type NegociacaoParaOAgente } from "./vitoria-agente/propostas-do-agente";
import { propostaDePe, valorDeQuemRecebe } from "./passar-o-trabalho";
import { MARCA_DE_MAO } from "./rajada-do-whatsapp";

const AGORA = new Date("2026-11-28T09:00:00Z");
const PEDIDO = 9101;

const proposta = (valor: number, em: string) => JSON.stringify([{ por: "profissional", valor, estado: "pendente", criadaEm: em }]);

/**
 * As 4 negociações pela ordem da base (a do id), como no caso: a mais cara
 * tem o id mais baixo. Isentas a 145,75 €, 195 € e 220 €; do regime normal a 220 €.
 */
type Neg = {
  id: number;
  estado: string;
  profissionalNome: string;
  propostasJson: string;
  taxaCliente: string;
  taxaProfissional: string;
  criadaEm: string;
  noNovoModelo: true;
  regimeParaOTotal: "isento" | "normal";
};
const neg = (id: number, nome: string, valor: number, regime: "isento" | "normal", em: string): Neg => ({
  id,
  estado: "aberta",
  profissionalNome: nome,
  propostasJson: proposta(valor, em),
  taxaCliente: "0",
  taxaProfissional: "0.1000",
  criadaEm: "2026-11-27T17:00:00Z",
  noNovoModelo: true,
  regimeParaOTotal: regime,
});
const NEGOCIACOES: Neg[] = [
  neg(101, "Parceiro Delta Exemplo", 220, "normal", "2026-11-27T23:40:00Z"),
  neg(102, "Parceiro Beta Exemplo", 195, "isento", "2026-11-27T17:30:00Z"),
  neg(103, "Parceiro Alfa Exemplo", 145.75, "isento", "2026-11-27T17:25:00Z"),
  neg(104, "Parceiro Gama Exemplo", 220, "isento", "2026-11-27T17:24:00Z"),
];

/** As mesmas, como a Vitória agente as lê (o mesmo cálculo da mensagem). */
const paraOAgente = (lista: Neg[]): NegociacaoParaOAgente[] =>
  lista.map(
    (n) =>
      ({
        id: n.id,
        estado: n.estado,
        profissionalNome: n.profissionalNome,
        propostasJson: n.propostasJson,
        createdAt: n.criadaEm,
        updatedAt: n.criadaEm,
        taxaCliente: 0,
        taxaProfissional: 0.1,
        regimeDoProfissional: n.regimeParaOTotal,
      }) as NegociacaoParaOAgente,
  );

/** A mensagem das propostas, como sai ao cliente (a Mesa e a rotina dão-lhe as mesmas propostas). */
function aMensagem(lista: Neg[]): string {
  const curtas: PropostaCurta[] = propostasParaOCliente(lista).map((x) => ({
    negociacaoId: x.negociacaoId ?? null,
    parceiro: x.profissional,
    semIva: x.semIva,
    total: x.total,
    chegadaEm: x.chegadaEm ?? null,
    isento: x.contaDoNovoModelo?.regime === "isento",
  }));
  return mensagemDasPropostasVariada({
    pedidoId: PEDIDO,
    nome: "Cliente",
    servico: "recolha de móveis",
    propostas: curtas,
    agora: AGORA,
    unidade: null,
    nova: false,
    variante: "v1",
  });
}

describe("a ordem única", () => {
  it("pelo total com IVA, do mais barato para o mais caro", () => {
    const l = ordenarAsPropostas([{ t: 30 }, { t: 10 }, { t: 20 }], { total: (x) => x.t });
    expect(l.map((x) => x.t)).toEqual([10, 20, 30]);
  });

  it("no empate, a que chegou primeiro fica à frente (e a sem hora no fim)", () => {
    const l = numerarAsPropostas(
      [
        { nome: "tarde", t: 50, c: Date.parse("2026-11-27T12:00:00Z") },
        { nome: "sem hora", t: 50, c: null },
        { nome: "cedo", t: 50, c: Date.parse("2026-11-27T09:00:00Z") },
        { nome: "barata", t: 40, c: Date.parse("2026-11-28T09:00:00Z") },
      ],
      { total: (x) => x.t, chegada: (x) => x.c },
    );
    expect(l.map((x) => `${x.n} ${x.nome}`)).toEqual(["1 barata", "2 cedo", "3 tarde", "4 sem hora"]);
  });

  it("a chegada é a hora da proposta que está de pé", () => {
    expect(
      chegadaDaProposta([
        { por: "profissional", estado: "recusada", criadaEm: "2026-11-27T09:00:00Z" },
        { por: "profissional", estado: "pendente", criadaEm: "2026-11-27T10:00:00Z" },
      ]),
    ).toBe(Date.parse("2026-11-27T10:00:00Z"));
    expect(chegadaDaProposta([])).toBeNull();
  });

  it("o empate de total desempata-se pela chegada também nas propostas ao cliente", () => {
    const iguais = [neg(201, "Parceiro Tardio Exemplo", 100, "isento", "2026-11-27T12:00:00Z"), neg(202, "Parceiro Cedo Exemplo", 100, "isento", "2026-11-27T08:00:00Z")];
    expect(propostasParaOCliente(iguais).map((x) => x.negociacaoId)).toEqual([202, 201]);
  });
});

describe("a Mesa, a mensagem e a Vitória com os mesmos números", () => {
  it("a mensagem diz as 4 pela ordem única, e a Mesa numera-as igual", () => {
    const daMesa = propostasParaOCliente(NEGOCIACOES).map((x, i) => `${i + 1} ${x.profissional}`);
    expect(daMesa).toEqual(["1 Parceiro Alfa Exemplo", "2 Parceiro Beta Exemplo", "3 Parceiro Gama Exemplo", "4 Parceiro Delta Exemplo"]);
    const lida = lerAMensagemCurtaDasPropostas(aMensagem(NEGOCIACOES));
    expect(lida?.pedidoId).toBe(PEDIDO);
    expect(lida?.linhas.map((l) => `${l.n} ${l.parceiro}`)).toEqual(daMesa);
  });

  it("a Vitória agente numera pela mesma ordem (e não pela da base)", () => {
    const doAgente = propostasParaOAgente(PEDIDO, paraOAgente(NEGOCIACOES), new Set(NEGOCIACOES.map((n) => n.id)));
    expect(doAgente.map((p) => `${p.n} ${p.parceiro}`)).toEqual([
      "1 Parceiro Alfa Exemplo",
      "2 Parceiro Beta Exemplo",
      "3 Parceiro Gama Exemplo",
      "4 Parceiro Delta Exemplo",
    ]);
  });
});

describe("o valor mostrado é o da proposta gravada", () => {
  it("o isento: a proposta dele e o IVA só da taxa da plataforma; o normal: a proposta + 23 % — um só valor por cartão (d152)", () => {
    const texto = aMensagem(NEGOCIACOES);
    // 145,75 € isento, taxa de 10 % (14,575 €) → IVA da taxa 3,35 € → 149,10 € a pagar.
    expect(texto).toContain("1️⃣ *Parceiro Alfa Exemplo*\n      *149,10 €*");
    expect(texto).toContain("2️⃣ *Parceiro Beta Exemplo*\n      *199,49 €*");
    expect(texto).toContain("3️⃣ *Parceiro Gama Exemplo*\n      *225,06 €*");
    // O do regime normal: 220 € + 23 % = 270,60 € — e sem a decomposição.
    expect(texto).toContain("4️⃣ *Parceiro Delta Exemplo*\n      *270,60 €*");
    expect(texto).not.toMatch(/de IVA\)|\+ IVA/);
    // E a Vitória agente conta o mesmo total para cada uma.
    const doAgente = propostasParaOAgente(PEDIDO, paraOAgente(NEGOCIACOES), new Set(NEGOCIACOES.map((n) => n.id)));
    expect(doAgente.map((p) => p.conta.total)).toEqual([149.1, 199.49, 225.06, 270.6]);
  });
});

describe("o «1» fecha com a 1.ª da lista que foi enviada", () => {
  const texto = aMensagem(NEGOCIACOES);
  const lida = lerAListaDasPropostas(texto)!;
  const doAgente = propostasParaOAgente(PEDIDO, paraOAgente(NEGOCIACOES), new Set(NEGOCIACOES.map((n) => n.id)));
  // No envio: a lista gravada, com a negociação de cada linha.
  const gravada = idsDasLinhas(lida.linhas, doAgente);

  it("a lista gravada liga cada linha à negociação certa", () => {
    expect(gravada.map((l) => [l.n, l.negociacaoId, l.total])).toEqual([
      [1, 103, 149.1],
      [2, 102, 199.49],
      [3, 104, 225.06],
      [4, 101, 270.6],
    ]);
  });

  it("uma lista de 4, a resposta «1)»: fecha com a 1.ª da lista (a mais barata), nunca com a 1.ª da base", () => {
    const linhas = comOsIdsDaListaGravada(lida.linhas, gravada);
    const r = escolhaNaLista("1)", linhas, doAgente);
    expect(r.tipo).toBe("escolheu");
    if (r.tipo !== "escolheu") return;
    expect(r.proposta.negociacaoId).toBe(103);
    expect(r.proposta.parceiro).toBe("Parceiro Alfa Exemplo");
    expect(r.proposta.negociacaoId).not.toBe(NEGOCIACOES[0].id);
  });

  it("mesmo que depois chegue uma proposta mais barata (a ordem de agora muda, a lista enviada não)", () => {
    const comNova = [...NEGOCIACOES, neg(105, "Parceiro Novo Exemplo", 90, "isento", "2026-11-28T10:00:00Z")];
    const agora = propostasParaOAgente(PEDIDO, paraOAgente(comNova), new Set(comNova.map((n) => n.id)));
    expect(agora[0].parceiro).toBe("Parceiro Novo Exemplo");
    const r = escolhaNaLista("1", comOsIdsDaListaGravada(lida.linhas, gravada), agora);
    expect(r.tipo === "escolheu" && r.proposta.negociacaoId).toBe(103);
  });

  it("a proposta da linha que já não está de pé não fecha outra: vai à equipa", () => {
    const semAlfa = NEGOCIACOES.filter((n) => n.id !== 103);
    const agora = propostasParaOAgente(PEDIDO, paraOAgente(semAlfa), new Set(semAlfa.map((n) => n.id)));
    expect(escolhaNaLista("1", comOsIdsDaListaGravada(lida.linhas, gravada), agora).tipo).toBe("ja_nao_esta");
  });

  it("a lista mandada «à mão» (o «Enviar orçamento» pelo telemóvel da CLYON) também é a lista", () => {
    // O fio quando o «1)» chega: a última que lhe saiu é a lista, com a marca de «à mão».
    const fio = [{ direccao: "out", texto: `${MARCA_DE_MAO} ${texto}`, haSegundos: 3600 }];
    // Antes: a da Vitória não a via (era «da equipa»), e o «1)» ia ao leitor de sempre.
    expect(ultimaSaidaDaVitoria(fio)).toBeNull();
    const ultima = ultimaSaidaComAListaDasPropostas(fio);
    expect(ultima).not.toBeNull();
    expect(lerAListaDasPropostas(ultima!.semMarca)?.linhas.map((l) => l.parceiro)[0]).toBe("Parceiro Alfa Exemplo");
  });

  it("uma mensagem à mão que não é a lista não conta como lista", () => {
    expect(ultimaSaidaComAListaDasPropostas([{ direccao: "out", texto: `${MARCA_DE_MAO} Bom dia, já ligo.`, haSegundos: 60 }])).toBeNull();
  });

  it("o número de uma escolha pela posição lê-se; um valor não é uma posição", () => {
    expect(numeroDaEscolha("1)")).toBe(1);
    expect(numeroDaEscolha("a 2")).toBe(2);
    expect(numeroDaEscolha("Opção 3")).toBe(3);
    expect(numeroDaEscolha("a primeira")).toBe(1);
    expect(numeroDaEscolha("80")).toBeNull();
    expect(numeroDaEscolha("150 €")).toBeNull();
    expect(numeroDaEscolha("quero o sofá")).toBeNull();
  });
});

describe("passar o trabalho a outro parceiro", () => {
  it("quem tem a sua proposta de pé fica com ela (e marcada aceite), não com o valor do anterior", () => {
    const propostas = JSON.parse(proposta(145.75, "2026-11-27T17:25:00Z"));
    const v = valorDeQuemRecebe({ estado: "morta", propostas }, 220);
    expect(v.daPropostaDele).toBe(true);
    expect(v.valor).toBe(145.75);
    expect(v.propostas?.at(-1)?.estado).toBe("aceite");
  });

  it("sem proposta dele, o valor do trabalho anterior, como sempre", () => {
    expect(valorDeQuemRecebe({ estado: "aberta", propostas: [] }, 220)).toEqual({ valor: 220, daPropostaDele: false, propostas: null });
    expect(valorDeQuemRecebe(null, 120).valor).toBe(120);
  });

  it("uma proposta recusada ou só do cliente não está de pé", () => {
    expect(propostaDePe("aberta", [{ por: "profissional", valor: 100, estado: "recusada", criadaEm: "2026-11-27T10:00:00Z" }])).toBeNull();
    expect(propostaDePe("aberta", [{ por: "cliente", valor: 90, estado: "pendente", criadaEm: "2026-11-27T10:00:00Z" }])).toBeNull();
    expect(propostaDePe("desistida", [{ por: "profissional", valor: 100, estado: "pendente", criadaEm: "2026-11-27T10:00:00Z" }])).toBeNull();
  });
});
