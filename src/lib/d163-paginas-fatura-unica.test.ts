// relógio: datas explícitas
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AS_DUAS_FATURAS,
  A_FATURA_UNICA,
  DUAS_FATURAS_POR_TRABALHO,
  DUAS_FATURAS_POR_TRABALHO_CURTA,
  FATURA_UNICA_POR_TRABALHO,
  FATURA_UNICA_POR_TRABALHO_CURTA,
} from "./pagar-ao-parceiro";
import { comAsFaturasDeHoje, comAsFaturasDeHojeEmTudo } from "./faturas-nos-textos";
import { PRECO_FECHADO, precoFechado } from "./promessas-publicas";
import { NOTA_DE_PRECO, comoSePaga, faturaEmPalavras, notaDePrecoCompleta } from "./seo-data";
import { confiancaDoInicio } from "./grupos-da-app";
import { IVA_INCLUIDO_NO_DESDE, ISENTO_NO_DESDE, ivaDoIsento } from "./tabela-das-mudancas";
import { valorDoCartaoEmTexto } from "./lista-de-parceiros-da-mudanca";

/**
 * d163 (CEO e dono, 30-11-2026) — AS PÁGINAS PÚBLICAS E A FATURA ÚNICA. Até
 * 14-12-2026 os textos ficam letra a letra como hoje (duas faturas); a partir
 * de 15-12-2026, uma só fatura, do parceiro, pelo total.
 */

const ANTES = new Date("2026-12-14T23:59:59Z");
const DEPOIS = new Date("2026-12-15T00:00:00Z");
/** Os euros saem com espaços inquebráveis: compara-se com espaços normais. */
const esp = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");

describe("d163 — a troca da frase das faturas nos textos", () => {
  it("antes do corte o texto sai igual; depois, cada frase das duas faturas dá a da fatura única", () => {
    const texto = `Olá. ${DUAS_FATURAS_POR_TRABALHO} E ainda: ${DUAS_FATURAS_POR_TRABALHO_CURTA} Por fim: ${AS_DUAS_FATURAS}`;
    expect(comAsFaturasDeHoje(texto, ANTES)).toBe(texto);
    const depois = comAsFaturasDeHoje(texto, DEPOIS);
    expect(depois).toBe(`Olá. ${FATURA_UNICA_POR_TRABALHO} E ainda: ${FATURA_UNICA_POR_TRABALHO_CURTA} Por fim: ${A_FATURA_UNICA}`);
    expect(depois).not.toMatch(/duas faturas/i);
  });

  it("em todos os textos de um objecto, sem tocar no resto", () => {
    const artigo = { titulo: "X", n: 3, faq: [{ question: "Q?", answer: `Sim. ${DUAS_FATURAS_POR_TRABALHO_CURTA}` }], quando: null };
    expect(comAsFaturasDeHojeEmTudo(artigo, ANTES)).toEqual(artigo);
    const d = comAsFaturasDeHojeEmTudo(artigo, DEPOIS);
    expect(d.faq[0].answer).toBe(`Sim. ${FATURA_UNICA_POR_TRABALHO_CURTA}`);
    expect(d.n).toBe(3);
    expect(d.quando).toBeNull();
    // O original fica como estava.
    expect(artigo.faq[0].answer).toContain(DUAS_FATURAS_POR_TRABALHO_CURTA);
  });
});

describe("d163 — as frases públicas pela data", () => {
  it("o preço fechado e a nota completa da grelha", () => {
    expect(precoFechado(ANTES)).toBe(PRECO_FECHADO);
    expect(precoFechado(DEPOIS)).toContain(FATURA_UNICA_POR_TRABALHO_CURTA);
    expect(notaDePrecoCompleta(ANTES)).toBe(NOTA_DE_PRECO.completa);
    expect(notaDePrecoCompleta(DEPOIS)).toContain(FATURA_UNICA_POR_TRABALHO_CURTA);
    expect(notaDePrecoCompleta(DEPOIS)).not.toMatch(/duas faturas/i);
  });

  it("quem passa a fatura e como se paga (seo-data)", () => {
    expect(faturaEmPalavras(ANTES)).toBe(DUAS_FATURAS_POR_TRABALHO);
    expect(faturaEmPalavras(DEPOIS)).toBe(FATURA_UNICA_POR_TRABALHO);
    expect(FATURA_UNICA_POR_TRABALHO).toContain("inclui a remuneração da plataforma, paga pelo parceiro");
    expect(comoSePaga(ANTES)).toContain(AS_DUAS_FATURAS);
    expect(comoSePaga(DEPOIS)).toContain(A_FATURA_UNICA);
    expect(comoSePaga(DEPOIS)).not.toMatch(/duas faturas/i);
  });

  it("o Início da app de cliente", () => {
    expect(confiancaDoInicio(ANTES).map((f) => f.titulo)).toContain("Duas faturas, juntas ao pedido");
    const depois = confiancaDoInicio(DEPOIS);
    expect(depois.map((f) => f.titulo)).toContain("Uma só fatura, junta ao pedido");
    expect(JSON.stringify(depois)).not.toMatch(/duas faturas|taxa da plataforma/i);
  });

  it("o isento: «IVA incluído» até 14-12 (o IVA da taxa); «isento de IVA» na fatura única", () => {
    expect(ivaDoIsento({})).toBe(IVA_INCLUIDO_NO_DESDE);
    expect(ivaDoIsento({ faturaUnica: true })).toBe(ISENTO_NO_DESDE);
    const isentoAntes = { novoModelo: true, regime: "isento" as const };
    const isentoDepois = { ...isentoAntes, faturaUnica: true };
    expect(esp(valorDoCartaoEmTexto({ semIvaCent: 5000, comIvaCent: 5115 }, isentoAntes, "/h"))).toBe("51,15 €/h com IVA (50,00 €/h sem IVA · parceiro isento de IVA)");
    expect(esp(valorDoCartaoEmTexto({ semIvaCent: 5000, comIvaCent: 5000 }, isentoDepois, "/h"))).toBe("50,00 €/h (parceiro isento de IVA)");
  });
});

describe("d163 — as páginas desenham a frase do dia", () => {
  it("as páginas do servidor passam o relógio do modelo; as do browser, o dia do browser", () => {
    expect(ler("src/components/precos/PaginaDePreco.tsx")).toContain("comAsFaturasDeHojeEmTudo(dada, agoraDoModelo())");
    expect(ler("src/app/blog/[slug]/page.tsx")).toContain("comAsFaturasDeHojeEmTudo(publicado, agoraDoModelo())");
    expect(ler("src/app/recolha-de-entulho/page.tsx")).toContain("comAsFaturasDeHojeEmTudo(faqs, agora)");
    expect(ler("src/app/regioes/[region]/page.tsx")).toContain("precoFechado(agoraDoModelo())");
    expect(ler("src/app/sobre-nos/page.tsx")).toContain("comAsFaturasDeHoje(");
    expect(ler("src/app/servicos/[slug]/page.tsx")).toContain("unica ? ESCOLHE_NA_FATURA_UNICA : ESCOLHE_NO_NOVO_MODELO");
    expect(ler("src/app/simulador/SimulatorThreePhaseForm.tsx")).toContain("{faturasPorTrabalhoCurta(new Date())}");
    expect(ler("src/app/plataforma/pedir/components/ValoresEFaturacao.tsx")).toContain("{asFaturasAoCliente(new Date())}");
    expect(ler("src/app/orcamento-recolha-lisboa/LandingClient.tsx")).toContain("{precoFechado(new Date())}");
  });
});
