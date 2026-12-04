import { describe, expect, it } from "vitest";
import { comissaoEmPalavras, comoRecebe, comoRecebeDoModelo, passosDoProfissional } from "./como-funciona-para-o-profissional";
import { perguntasDoProfissional } from "./ajuda-plataforma";
import { perguntasDaAjuda, explicacaoDoValorEmAtraso, EXPLICACAO_DO_VALOR_EM_ATRASO } from "../../app-pro/src/lib/novo-modelo";
import { fraseDoTrabalhoClyon } from "../../app-pro/src/lib/trabalhos";
import {
  A_FATURA_UNICA_AO_PARCEIRO_NO_TRABALHO,
  AS_DUAS_FATURAS_AO_PARCEIRO,
  asFaturasDoTrabalhoAoParceiro,
  comoRecebeNoNovoModelo,
  faixaDoValorAPassar,
} from "./como-recebe-no-novo-modelo";
import {
  FICA_CONSIGO_E_PASSA_A_CLYON_NO_INICIO,
  FICA_CONSIGO_E_PASSA_SO_A_TAXA_NO_INICIO,
  NOVO_MODELO_DESDE,
  fraseDoQueFicaEPassa,
} from "./novo-modelo";
import { dividasDe, type TrabalhoNaCarteira } from "./carteira";
import { explicacaoDoStandBy } from "./valor-em-atraso";
import { respostaAoProfissional } from "./vitoria-aos-profissionais";
import { FATURAS_DO_TRABALHO_RESPOSTA } from "./textos-aos-parceiros";

/*
 * d163 (CEO e dono, 30-11-2026) — O QUE O PARCEIRO LÊ, antes e depois de
 * 16-12-2026: nos trabalhos contratados a partir desse dia passa ao cliente uma
 * só fatura, pelo total, e à CLYON só a taxa, sem IVA. Os textos gerais pela
 * data (passada sempre); um trabalho pela flag dele.
 */
// relógio: datas explícitas
const ANTES = new Date("2026-12-15T12:00:00Z");
const DEPOIS = new Date("2026-12-16T10:00:00Z");
const T10 = { cliente: 0, profissional: 0.1 };

describe("d163 — «Como funciona» e o exemplo, antes e depois de 16-12", () => {
  it("o exemplo de 350 €: antes, a taxa e o IVA dela; depois, só a taxa (35 €), sem IVA, e uma só fatura", () => {
    const antes = comissaoEmPalavras(T10, "iva_incluido", ANTES).frase;
    const depois = comissaoEmPalavras(T10, "iva_incluido", DEPOIS).frase;
    expect(antes).toContain("passa à CLYON 43,05 € (35 € de taxa da plataforma e 8,05 € de IVA dela)");
    expect(antes).toContain("paga-lhe 430,50 €");
    // O cliente paga o mesmo; o parceiro fica com o mesmo; à CLYON, só a taxa.
    expect(depois).toContain("paga-lhe 430,50 €");
    expect(depois).toContain("fica com 315 € + IVA");
    expect(depois).toContain("passa à CLYON 35 €: só a taxa da plataforma, sem IVA. Passa ao cliente uma só fatura, pelo total.");
  });

  it("os passos e o «Como recebe»: pela data, e na app pelo que o servidor diz", () => {
    const banco = (d: Date) => passosDoProfissional(d).find((p) => p.seccao === "banco")!.texto;
    expect(banco(ANTES)).toContain("Cada trabalho tem duas faturas");
    expect(banco(DEPOIS)).toContain("Passa-lhe uma só fatura, pelo valor total da proposta");
    expect(banco(DEPOIS)).toContain("passa à CLYON só a taxa, sem IVA");
    expect(comoRecebe(ANTES).map((c) => c.forma)).toContain("Passa à CLYON a taxa e o IVA dela");
    expect(comoRecebe(DEPOIS).map((c) => c.forma)).toContain("Passa à CLYON só a taxa, sem IVA");
    expect(comoRecebeDoModelo(true)).toEqual(comoRecebe(ANTES));
    expect(comoRecebeDoModelo(true, true)).toEqual(comoRecebe(DEPOIS));
  });
});

describe("d163 — a Ajuda do parceiro (painel e app)", () => {
  const resposta = (l: ReturnType<typeof perguntasDoProfissional>, p: string) => l.find((q) => q.pergunta === p)!.resposta;

  it("antes de 16-12, duas faturas e a taxa com o IVA dela; depois, uma só fatura e só a taxa", () => {
    const antes = perguntasDoProfissional(null, ANTES);
    const depois = perguntasDoProfissional(null, DEPOIS);
    expect(resposta(antes, "Que IVA devo cobrar?")).toContain("Cada trabalho tem duas faturas");
    expect(resposta(depois, "Que IVA devo cobrar?")).toContain("Passa ao cliente uma só fatura, pelo valor total da proposta");
    expect(resposta(depois, "Que IVA devo cobrar?")).toContain("sem IVA (isenta, artigo 53.º do CIVA)");
    expect(resposta(antes, "O cliente pagou-me: e agora?")).toContain("de IVA dela).");
    // 100 € com a taxa de 11 %: 11 € à CLYON, sem IVA.
    expect(resposta(depois, "O cliente pagou-me: e agora?")).toContain("11 € à CLYON: só a taxa, isenta de IVA.");
    expect(resposta(depois, "O cliente pagou-me: e agora?")).toContain("A taxa da plataforma é da CLYON, sem IVA");
    expect(resposta(depois, "O cliente pagou-me: e agora?")).not.toContain("de IVA dela).");
  });

  it("o painel e a app não têm a data do modelo: a fatura única vem do servidor", () => {
    expect(perguntasDoProfissional(null, NOVO_MODELO_DESDE, true)).toEqual(perguntasDoProfissional(null, DEPOIS));
    expect(perguntasDoProfissional(null, NOVO_MODELO_DESDE, false)).toEqual(perguntasDoProfissional(null, ANTES));
    const app = perguntasDaAjuda(null, true);
    const appUnica = perguntasDaAjuda(null, true, true);
    expect(resposta(app, "Que IVA devo cobrar?")).toContain("Cada trabalho tem duas faturas");
    expect(resposta(appUnica, "Que IVA devo cobrar?")).toContain("uma só fatura");
  });
});

describe("d163 — um trabalho concreto, pela flag dele", () => {
  it("a frase do valor e as faturas do trabalho", () => {
    expect(fraseDoQueFicaEPassa(false, true)).toBe(FICA_CONSIGO_E_PASSA_A_CLYON_NO_INICIO);
    expect(fraseDoQueFicaEPassa(true, true)).toBe(FICA_CONSIGO_E_PASSA_SO_A_TAXA_NO_INICIO);
    expect(FICA_CONSIGO_E_PASSA_SO_A_TAXA_NO_INICIO).toBe("Fica consigo; só a taxa da plataforma passa à CLYON, sem IVA");
    expect(comoRecebeNoNovoModelo({ forma: null, aPassarAClyon: 10, fecho: null, paga: false, faturaUnica: true }, DEPOIS).fraseDoValor).toBe(
      FICA_CONSIGO_E_PASSA_SO_A_TAXA_NO_INICIO,
    );
    expect(comoRecebeNoNovoModelo({ forma: null, aPassarAClyon: 12.3, fecho: null, paga: false }, DEPOIS).fraseDoValor).toBe(
      FICA_CONSIGO_E_PASSA_A_CLYON_NO_INICIO,
    );
    expect(asFaturasDoTrabalhoAoParceiro(false)).toBe(AS_DUAS_FATURAS_AO_PARCEIRO);
    expect(asFaturasDoTrabalhoAoParceiro(true)).toBe(A_FATURA_UNICA_AO_PARCEIRO_NO_TRABALHO);
    expect(A_FATURA_UNICA_AO_PARCEIRO_NO_TRABALHO).not.toMatch(/empresa parceira/i);
  });

  it("a carteira de um trabalho contratado a 16-12 mostra a passar só a taxa; um contratado a 15-12, a taxa e o IVA dela", () => {
    const agora = new Date("2026-12-20T12:00:00Z");
    const feito = (contratadaEm: string): TrabalhoNaCarteira => ({
      negociacaoId: 91,
      estado: "acordada",
      valorAcordado: 100,
      taxaCliente: 0,
      taxaProfissional: 0.1,
      contratadaEm,
      execucaoEnviadaEm: new Date("2026-12-18T10:00:00Z"),
      confirmadoEm: new Date("2026-12-19T10:00:00Z"),
      noNovoModelo: true,
    });
    const [depois] = dividasDe([feito("2026-12-16 09:00:00")], agora);
    const [antes] = dividasDe([feito("2026-12-15 09:00:00")], agora);
    expect(depois).toMatchObject({ total: 10, iva: 0, comissao: 10 });
    expect(antes).toMatchObject({ total: 12.3, iva: 2.3, comissao: 10 });
  });

  it("a faixa do Início e o stand-by: sem IVA, diz-se só a taxa", () => {
    const f = faixaDoValorAPassar([{ total: 10, prazoAte: "2026-12-24T00:00:00Z", semIva: true }], DEPOIS)!;
    expect(f.texto).toMatch(/^A taxa da plataforma de 1 trabalho/);
    const comIva = faixaDoValorAPassar([{ total: 12.3, prazoAte: "2026-12-24T00:00:00Z" }], DEPOIS)!;
    expect(comIva.texto).toMatch(/^A taxa da plataforma e o IVA dela de 1 trabalho/);
    expect(explicacaoDoStandBy([{ total: 10, pedidoId: 700, iva: 0 }])).toContain("10,00 € da taxa da plataforma, sem IVA, por pagar");
    expect(explicacaoDoStandBy([{ total: 12.3, pedidoId: 700 }])).toContain("da taxa da plataforma e do IVA dela por pagar");
  });

  it("a app CLYON Pro: a caixa do valor em atraso e o Trabalho CLYON", () => {
    expect(explicacaoDoValorEmAtraso({ valores: [] })).toBe(EXPLICACAO_DO_VALOR_EM_ATRASO);
    const v = { negociacaoId: 1, pedidoId: 2, total: 10, iva: 0, taxa: 10, nasceuEm: null, prazoAte: null, multibanco: null };
    expect(explicacaoDoValorEmAtraso({ valores: [v] })).toContain("taxa da plataforma de cada trabalho, sem IVA");
    expect(fraseDoTrabalhoClyon({ noNovoModelo: true, aPassarAClyon: 10, faturaUnica: true })).toContain(
      "A taxa da plataforma, sem IVA, passa-a à CLYON (10,00 €)",
    );
    expect(fraseDoTrabalhoClyon({ noNovoModelo: true, aPassarAClyon: 12.3 })).toContain("e o IVA dela passa-os à CLYON (12,30 €)");
  });

  it("a Vitória aos parceiros: a conta da referência sem IVA, e as duas regras ditas", () => {
    const r = respostaAoProfissional("pagar_a_taxa", { porPagar: [{ pedidoId: 700, taxa: 10, ivaDaTaxa: 0, total: 10 }] } as never);
    expect(r).toContain("no trabalho #700, 10,00 € (só a taxa da plataforma, sem IVA)");
    const quem = respostaAoProfissional("quem_me_paga");
    // d55: a frase única das faturas (a mesma da Ajuda), com as datas das constantes.
    expect(quem).toContain(FATURAS_DO_TRABALHO_RESPOSTA);
  });
});
