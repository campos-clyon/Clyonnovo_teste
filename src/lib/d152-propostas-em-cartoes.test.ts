import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * d152 (CEO e dono, 29-11-2026, o modelo «A · Cartões») — A MENSAGEM DAS
 * PROPOSTAS EM CARTÕES, UM SÓ VALOR COM IVA.
 *
 *   · um cartão por parceiro: o número em tecla (1️⃣…🔟), o nome em negrito e,
 *     por baixo, o total que o cliente paga, com IVA, sempre com 2 casas;
 *   · sem «X € + Y € de IVA»; a ordem e os números da ordem única;
 *   · com 1 proposta, «já tem *1 proposta*» e «Responda *1* para aceitar»;
 *   · a proposta nova reenvia a lista inteira, com os números de agora;
 *   · as 5 maneiras da d123 mudam só a saudação;
 *   · nas 4 línguas (as traduções fixas); o «1️⃣» lê-se como «1».
 *
 * Nomes, pedidos e valores INVENTADOS (o repositório é público).
 */

import {
  lerOsCartoes,
  mensagemEmCartoes,
  nomeNoCartao,
  numeroDaTecla,
  numeroEmTecla,
  saudacaoDoCartao,
  validadeNoCartao,
} from "./propostas-em-cartoes";
import { escolherAVariante, mensagemDasPropostasVariada, type PropostaCurta } from "./propostas-curtas";
import {
  comOsIdsDaListaGravada,
  escolhaNaLista,
  idsDasLinhas,
  lerAListaDasPropostas,
  numeroDaEscolha,
  textoDaListaDasPropostas,
} from "./a-escolha-e-a-desistencia";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { textoDoOrcamentoDaMesa } from "./texto-do-orcamento-da-mesa";
import { propostasParaOAgente, type NegociacaoParaOAgente } from "./vitoria-agente/propostas-do-agente";
import { listaEmCartoesDoAgente } from "./vitoria-agente/ferramentas";

/** Sábado, 28-11-2026, 10h00 em Lisboa (inverno: UTC+0) — a validade é terça, 01/12. */
const SABADO = new Date("2026-11-28T10:00:00Z");
const PEDIDO = 9152;

const p = (negociacaoId: number, parceiro: string, total: number, chegadaEm = negociacaoId): PropostaCurta => ({
  negociacaoId,
  parceiro,
  semIva: total,
  total,
  chegadaEm,
});

const CINCO: PropostaCurta[] = [
  // Pela ordem da base (fora de ordem de propósito): a mensagem ordena pela ordem única.
  p(5, "Transportes Gama Exemplo", 615),
  p(2, "Mudanças Beta Exemplo", 306.9),
  p(4, "l exemplo multiservice", 409.2),
  p(1, "Parceiro Alfa Exemplo", 149.1),
  p(3, "TRExemplo", 319.8),
];

const mensagem = (propostas: PropostaCurta[], o: { nova?: boolean; novas?: number; variante?: string } = {}) =>
  mensagemDasPropostasVariada({
    pedidoId: PEDIDO,
    nome: "Cláudio Inventado",
    servico: "recolha de móveis",
    propostas,
    agora: SABADO,
    nova: o.nova ?? false,
    novas: o.novas,
    variante: o.variante ?? (propostas.length === 1 ? "u1" : o.nova ? "n1" : "v1"),
    validaDesde: SABADO,
  });

const FIM = ["", "👉 Responda só com o número (ex.: *1*).", "✅ Não paga nada adiantado:", "     paga ao parceiro no fim.", "⏳ Válido até terça, 01/12."];

describe("o texto exacto", () => {
  it("com 5 propostas — o modelo aprovado", () => {
    expect(mensagem(CINCO)).toBe(
      [
        "Olá, Cláudio! 👋",
        "O seu pedido *#9152* (recolha de móveis)",
        "já tem *5 propostas*.",
        "Valores finais, *IVA incluído*:",
        "",
        "1️⃣ *Parceiro Alfa Exemplo*",
        "      *149,10 €*",
        "",
        "2️⃣ *Mudanças Beta Exemplo*",
        "      *306,90 €*",
        "",
        "3️⃣ *TRExemplo*",
        "      *319,80 €*",
        "",
        "4️⃣ *L Exemplo Multiservice*",
        "      *409,20 €*",
        "",
        "5️⃣ *Transportes Gama Exemplo*",
        "      *615,00 €*",
        ...FIM,
      ].join("\n"),
    );
  });

  it("com 1 proposta — «1 proposta» e «Responda *1* para aceitar»", () => {
    expect(mensagem([p(1, "Parceiro Alfa Exemplo", 149.1)])).toBe(
      [
        "Olá, Cláudio! 👋",
        "O seu pedido *#9152* (recolha de móveis)",
        "já tem *1 proposta*.",
        "Valor final, *IVA incluído*:",
        "",
        "1️⃣ *Parceiro Alfa Exemplo*",
        "      *149,10 €*",
        "",
        "👉 Responda *1* para aceitar.",
        "✅ Não paga nada adiantado:",
        "     paga ao parceiro no fim.",
        "⏳ Válido até terça, 01/12.",
      ].join("\n"),
    );
  });

  it("com 7 propostas — de 1️⃣ a 7️⃣, e o empate pela que chegou primeiro", () => {
    const sete = [
      p(7, "Sétimo Exemplo", 700),
      p(6, "Sexto Exemplo", 600),
      p(5, "Quinto Exemplo", 500),
      p(4, "Quarto Exemplo", 400),
      // Empate a 300 €: a que chegou primeiro (a 2) fica à frente.
      p(3, "Terceiro Exemplo", 300, 30),
      p(2, "Segundo Exemplo", 300, 20),
      p(1, "Primeiro Exemplo", 100),
    ];
    expect(mensagem(sete)).toBe(
      [
        "Olá, Cláudio! 👋",
        "O seu pedido *#9152* (recolha de móveis)",
        "já tem *7 propostas*.",
        "Valores finais, *IVA incluído*:",
        "",
        "1️⃣ *Primeiro Exemplo*",
        "      *100,00 €*",
        "",
        "2️⃣ *Segundo Exemplo*",
        "      *300,00 €*",
        "",
        "3️⃣ *Terceiro Exemplo*",
        "      *300,00 €*",
        "",
        "4️⃣ *Quarto Exemplo*",
        "      *400,00 €*",
        "",
        "5️⃣ *Quinto Exemplo*",
        "      *500,00 €*",
        "",
        "6️⃣ *Sexto Exemplo*",
        "      *600,00 €*",
        "",
        "7️⃣ *Sétimo Exemplo*",
        "      *700,00 €*",
        ...FIM,
      ].join("\n"),
    );
  });

  it("até 10, em tecla; o nome só ganha a maiúscula inicial quando vem em minúsculas", () => {
    expect(Array.from({ length: 10 }, (_, i) => numeroEmTecla(i + 1)).join(" ")).toBe("1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟");
    expect(nomeNoCartao("L cavalcante exemplo")).toBe("L Cavalcante Exemplo");
    expect(nomeNoCartao("mudanças de exemplo")).toBe("Mudanças de Exemplo");
    expect(nomeNoCartao("TRExemplo")).toBe("TRExemplo");
    expect(nomeNoCartao("  EXEMPLO   Lda ")).toBe("EXEMPLO Lda");
  });

  it("as 5 maneiras da d123 mudam só a saudação; o corpo é sempre este", () => {
    const textos = [1, 2, 3, 4, 5].map((i) => mensagem(CINCO, { variante: `v${i}` }));
    expect(new Set(textos).size).toBe(5);
    expect(new Set(textos.map((t) => t.split("\n").slice(1).join("\n"))).size).toBe(1);
    expect(textos.map((t) => t.split("\n")[0])).toEqual([
      "Olá, Cláudio! 👋",
      "Bom dia, Cláudio! 👋",
      "Olá, Cláudio! Boas notícias 👋",
      "Olá, Cláudio! Temos novidades 👋",
      "Bom dia, Cláudio! Boas notícias 👋",
    ]);
    expect(saudacaoDoCartao(0, SABADO, null)).toBe("Olá! 👋");
    expect(validadeNoCartao(SABADO)).toBe("⏳ Válido até terça, 01/12.");
  });

  it("um só valor por parceiro: sem a conta do IVA, sem o «sem IVA», sem promessas que não se fazem", () => {
    const t = mensagem(CINCO);
    expect(t).not.toMatch(/\+ IVA|de IVA\)|sem IVA|\(\d/);
    expect(t).not.toMatch(/profissiona|próprio dia|contentor|big ?bag|black friday|sexta-feira negra|fatura|taxa/i);
    expect(t).toContain("parceiro");
  });
});

/* ── O total com IVA: um isento e um do regime normal, pela Mesa ─────────── */

const proposta = (valor: number, em: string) => JSON.stringify([{ por: "profissional", valor, estado: "pendente", criadaEm: em }]);
const neg = (id: number, nome: string, valor: number, regime: "isento" | "normal", em: string) => ({
  id,
  estado: "aberta",
  profissionalNome: nome,
  propostasJson: proposta(valor, em),
  taxaCliente: "0",
  taxaProfissional: "0.1000",
  criadaEm: "2026-11-27T17:00:00Z",
  noNovoModelo: true as const,
  regimeParaOTotal: regime,
});
const NEGOCIACOES = [
  neg(201, "Parceiro Normal Exemplo", 220, "normal", "2026-11-27T18:00:00Z"),
  neg(202, "Parceiro Isento Exemplo", 145.75, "isento", "2026-11-27T17:30:00Z"),
];

describe("o total com IVA de um isento e de um do regime normal", () => {
  const t = textoDoOrcamentoDaMesa(
    { id: PEDIDO, contactName: "Cláudio Inventado", serviceType: "recolha_monos", city: "Almada", negociacoes: NEGOCIACOES },
    SABADO,
  );

  it("o isento: 145,75 € + o IVA só da taxa da plataforma (3,35 €) = 149,10 €; o normal: 220 € + 23 % = 270,60 €", () => {
    expect(t).toContain("1️⃣ *Parceiro Isento Exemplo*\n      *149,10 €*");
    expect(t).toContain("2️⃣ *Parceiro Normal Exemplo*\n      *270,60 €*");
    expect(t).not.toMatch(/145,75|220,00|3,35|\+ IVA|de IVA\)/);
    expect(t.split("\n").at(-1)).toBe("⏳ Válido até terça, 01/12.");
  });

  it("a Vitória agente dá a mesma lista (sem a saudação) e os mesmos totais", () => {
    const doAgente = propostasParaOAgente(
      PEDIDO,
      NEGOCIACOES.map(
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
      ),
      new Set(NEGOCIACOES.map((n) => n.id)),
    );
    const lista = listaEmCartoesDoAgente(PEDIDO, "recolha_monos", doAgente)!;
    expect(lista.startsWith("O seu pedido *#9152* (recolha de monos)")).toBe(true);
    expect(t).toContain(lista.split("\n⏳")[0]);
    expect(listaEmCartoesDoAgente(PEDIDO, "recolha_monos", [])).toBeNull();
  });
});

/* ── As 4 línguas ────────────────────────────────────────────────────────── */

describe("nas 4 línguas, pelas traduções fixas", () => {
  const pt = mensagem(CINCO);

  it("em inglês, o texto inteiro", () => {
    expect(traducaoFixa(pt, "en")).toBe(
      [
        "Hello, Cláudio! 👋",
        "Your request *#9152* (furniture removal)",
        "already has *5 quotes*.",
        "Final prices, *VAT included*:",
        "",
        "1️⃣ *Parceiro Alfa Exemplo*",
        "      *149,10 €*",
        "",
        "2️⃣ *Mudanças Beta Exemplo*",
        "      *306,90 €*",
        "",
        "3️⃣ *TRExemplo*",
        "      *319,80 €*",
        "",
        "4️⃣ *L Exemplo Multiservice*",
        "      *409,20 €*",
        "",
        "5️⃣ *Transportes Gama Exemplo*",
        "      *615,00 €*",
        "",
        "👉 Just reply with the number (e.g. *1*).",
        "✅ You pay nothing upfront:",
        "     you pay the partner at the end.",
        "⏳ Valid until Tuesday, 01/12.",
      ].join("\n"),
    );
  });

  it("em francês e espanhol, as linhas da casa", () => {
    const fr = traducaoFixa(pt, "fr")!;
    expect(fr).toContain("Votre demande *#9152* (enlèvement de meubles)");
    expect(fr).toContain("a déjà *5 devis*.");
    expect(fr).toContain("Prix finaux, *TVA incluse* :");
    expect(fr).toContain("1️⃣ *Parceiro Alfa Exemplo*\n      *149,10 €*");
    expect(fr).toContain("⏳ Valable jusqu'au mardi 01/12.");
    const es = traducaoFixa(pt, "es")!;
    expect(es).toContain("Su pedido *#9152* (recogida de muebles)");
    expect(es).toContain("Precios finales, *IVA incluido*:");
    expect(es).toContain("👉 Responda solo con el número (p. ej.: *1*).");
    expect(es).toContain("⏳ Válido hasta el martes, 01/12.");
  });

  it("todas as maneiras, com 1 e com várias, a nova, sem nome, por carga, e a lista da Vitória", () => {
    const textos = [
      ...[1, 2, 3, 4, 5].map((i) => mensagem(CINCO, { variante: `v${i}` })),
      ...[1, 2, 3, 4, 5].map((i) => mensagem([CINCO[3]], { variante: `u${i}` })),
      ...[1, 2, 3, 4, 5].map((i) => mensagem(CINCO, { nova: true, novas: i === 1 ? 1 : 2, variante: `n${i}` })),
      mensagemDasPropostasVariada({ pedidoId: PEDIDO, propostas: CINCO, agora: new Date("2026-11-28T21:00:00Z"), nova: false, variante: "v2", unidade: "carga" }),
      mensagemDasPropostasVariada({ pedidoId: PEDIDO, propostas: [CINCO[0]], agora: SABADO, nova: false, variante: "u1", unidade: "hora" }),
      textoDaListaDasPropostas(PEDIDO, [{ parceiro: "Parceiro Alfa Exemplo", comoOClienteVe: "75,00 € + IVA = 92,07 €", base: "total" }]),
      textoDaListaDasPropostas(PEDIDO, [{ parceiro: "Parceiro Alfa Exemplo", comoOClienteVe: "75,00 € + IVA = 92,07 €", base: "total" }], true),
    ];
    for (const t of textos) {
      for (const lingua of ["en", "fr", "es"] as const) {
        const fixa = traducaoFixa(t, lingua);
        expect(fixa, `${lingua}: ${t}`).not.toBeNull();
        expect(fixa, `${lingua}: ${t}`).not.toMatch(/\b(proposta|propostas|parceiro|adiantado|Válido até|O seu pedido)\b/);
      }
    }
  });
});

/* ── A leitura: o «1️⃣» é o 1, e a lista gravada com os ids ──────────────── */

describe("a resposta lê-se da lista que saiu", () => {
  const texto = mensagem(CINCO);
  const lida = lerAListaDasPropostas(texto)!;
  const propostas = CINCO.map((x) => ({ negociacaoId: x.negociacaoId!, parceiro: x.parceiro, conta: { total: x.total } }));

  it("os cartões lêem-se: o pedido e as 5 linhas, pela ordem que o cliente viu", () => {
    expect(lerOsCartoes(texto)).toEqual(lida);
    expect(lida.pedidoId).toBe(PEDIDO);
    expect(lida.linhas.map((l) => [l.n, l.parceiro, l.valor])).toEqual([
      [1, "Parceiro Alfa Exemplo", "149,10 €"],
      [2, "Mudanças Beta Exemplo", "306,90 €"],
      [3, "TRExemplo", "319,80 €"],
      [4, "L Exemplo Multiservice", "409,20 €"],
      [5, "Transportes Gama Exemplo", "615,00 €"],
    ]);
    // A lista gravada liga cada número à negociação certa (o nome com a maiúscula do cartão também bate).
    expect(idsDasLinhas(lida.linhas, propostas).map((l) => [l.n, l.negociacaoId, l.total])).toEqual([
      [1, 1, 149.1],
      [2, 2, 306.9],
      [3, 3, 319.8],
      [4, 4, 409.2],
      [5, 5, 615],
    ]);
  });

  it("«1️⃣», «1», «1)», «a 1», «opção 1» e «a primeira» são o 1", () => {
    for (const dito of ["1️⃣", "1⃣", "1", "1)", "a 1", "opção 1", "a primeira"]) expect(numeroDaEscolha(dito), dito).toBe(1);
    expect(numeroDaEscolha("🔟")).toBe(10);
    expect(numeroDaTecla("1️⃣")).toBe(1);
    expect(numeroDaTecla("🔟")).toBe(10);
    const linhas = comOsIdsDaListaGravada(lida.linhas, idsDasLinhas(lida.linhas, propostas));
    for (const dito of ["1️⃣", "1", "1)", "a 1", "opção 1"]) {
      const r = escolhaNaLista(dito, linhas, propostas as never);
      expect(r.tipo, dito).toBe("escolheu");
      if (r.tipo === "escolheu") expect(r.proposta.negociacaoId, dito).toBe(1);
    }
    const quatro = escolhaNaLista("4️⃣", linhas, propostas as never);
    expect(quatro.tipo === "escolheu" && quatro.proposta.negociacaoId).toBe(4);
  });

  it("com 1 proposta, o «1️⃣» e o «sim» aceitam-na", () => {
    const uma = lerAListaDasPropostas(mensagem([CINCO[3]]))!;
    expect(uma.linhas).toEqual([{ n: 1, parceiro: "Parceiro Alfa Exemplo", valor: "149,10 €" }]);
    for (const dito of ["1️⃣", "sim"]) expect(escolhaNaLista(dito, uma.linhas, [propostas[3]] as never).tipo, dito).toBe("escolheu");
  });
});

/* ── A proposta nova reenvia a lista inteira ──────────────────────────────── */

describe("a proposta nova depois de uma lista", () => {
  it("reenvia a lista COMPLETA com a numeração de agora — e é essa que passa a valer", () => {
    const antes = [p(2, "Mudanças Beta Exemplo", 306.9), p(5, "Transportes Gama Exemplo", 615)];
    const primeira = lerAListaDasPropostas(mensagem(antes))!;
    expect(primeira.linhas.map((l) => l.parceiro)).toEqual(["Mudanças Beta Exemplo", "Transportes Gama Exemplo"]);
    // Chega uma mais barata: a nova lista leva as três, e a nova é agora a 1.
    const agora = [...antes, p(1, "Parceiro Alfa Exemplo", 149.1)];
    const t = mensagem(agora, { nova: true, novas: 1, variante: escolherAVariante("n", PEDIDO, 2) });
    expect(t.split("\n")[1]).toBe("Chegou uma nova proposta. Esta é a lista atualizada:");
    expect(t).toContain("já tem *3 propostas*.");
    const nova = lerAListaDasPropostas(t)!;
    expect(nova.linhas.map((l) => [l.n, l.parceiro])).toEqual([
      [1, "Parceiro Alfa Exemplo"],
      [2, "Mudanças Beta Exemplo"],
      [3, "Transportes Gama Exemplo"],
    ]);
    const propostas = agora.map((x) => ({ negociacaoId: x.negociacaoId!, parceiro: x.parceiro, conta: { total: x.total } }));
    const gravada = idsDasLinhas(nova.linhas, propostas);
    const r = escolhaNaLista("1️⃣", comOsIdsDaListaGravada(nova.linhas, gravada), propostas as never);
    expect(r.tipo === "escolheu" && r.proposta.negociacaoId).toBe(1);
    expect(mensagem(agora, { nova: true, novas: 2 })).toContain("Chegaram 2 novas propostas. Esta é a lista atualizada:");
  });

  it("as traduções fixas não levam escapes de meio emoji (o build da Vercel parte com eles)", () => {
    const json = readFileSync(join(process.cwd(), "src/lib/traducoes-fixas-da-vitoria.json"), "utf8");
    expect(json).not.toMatch(/\\\\u[dD][89a-fA-F][0-9a-fA-F]{2}/);
  });

  it("sem propostas, nada sai", () => {
    expect(mensagemEmCartoes({ saudacao: "Olá! 👋", pedidoId: PEDIDO, propostas: [] })).toBe("");
  });
});
