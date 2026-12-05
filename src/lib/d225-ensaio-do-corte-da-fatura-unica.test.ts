// relógio: simulado (vi.setSystemTime) nas duas datas do corte — 15-12-2026 e 16-12-2026
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { catalogoDaApp } from "./catalogo-da-app";
import { perguntasDoProfissional, perguntasDoRegimeEDasFaturas } from "./ajuda-plataforma";
import { A_TAXA_PARA_CANDIDATOS, comoRecebe, depoisDeAprovado, passosDoProfissional } from "./como-funciona-para-o-profissional";
import { blocoDoPagamentoAoParceiro } from "./mensagem-de-adjudicacao";
import { FATURA_UNICA_DESDE, faturaUnicaDaNegociacao, faturaUnicaEmVigor } from "./novo-modelo";
import { passosDeComoFunciona } from "./como-funciona";
import { confiancaDoInicio } from "./grupos-da-app";
import { CONTRATADOS_ATE_COM_ANO, RESSALVA_DOS_CONTRATADOS_ANTES } from "./textos-aos-parceiros";

/**
 * d225 (página 05/12) — O ENSAIO DO CORTE DE 16-12-2026 00h (Lisboa).
 *
 * Corre os textos do catálogo, da adjudicação, do painel e da Ajuda e de
 * /sobre-nos com o relógio simulado em 15-12 (23h59) e em 16-12 (00h). Depois do
 * corte, nenhum texto pode dizer «duas faturas» (nem a fatura da CLYON com IVA ao
 * cliente) fora da ressalva dos trabalhos contratados até 15-12. As datas vêm das
 * constantes, nunca escritas à mão.
 */

const ANTES = new Date(FATURA_UNICA_DESDE.getTime() - 1000);
const DEPOIS = new Date(FATURA_UNICA_DESDE.getTime());

/** Quando a frase das duas faturas ainda pode aparecer depois do corte: a ressalva dos contratados até 15-12. */
const NA_RESSALVA = new RegExp(`contratados? (até|antes d[eo]) ${CONTRATADOS_ATE_COM_ANO.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
const DUAS_FATURAS = /duas\s+faturas|2\s+faturas|segunda\s+fatura|fatura\s+da\s+taxa[^.]{0,40}com\s+IVA|taxa\s+da\s+plataforma,\s+com\s+IVA/i;

/* /sobre-nos lê o preço das mudanças da base: sem base, o mesmo preço de referência. */
vi.mock("@/lib/ler-preco-publico-das-mudancas", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  precoPublicoDasMudancas: async () => null,
}));

/** O HTML de /sobre-nos com o relógio simulado (o JSX clássico pede o React global). */
async function sobreNos(): Promise<string> {
  (globalThis as unknown as { React: unknown }).React = await import("react");
  const pagina = (await import("../app/sobre-nos/page")).default;
  return renderToStaticMarkup(await pagina()).replace(/<[^>]+>/g, ". ").replace(/&nbsp;|&#x27;/g, " ");
}

/** Todos os textos de uma estrutura, um a um. */
function textos(v: unknown, saida: string[] = []): string[] {
  if (typeof v === "string") saida.push(v.replace(/[  ]/g, " "));
  else if (Array.isArray(v)) v.forEach((x) => textos(x, saida));
  else if (v && typeof v === "object") Object.values(v as Record<string, unknown>).forEach((x) => textos(x, saida));
  return saida;
}

/** As frases (por pontos finais) de cada texto: a ressalva isenta a sua própria frase. */
function frasesComDuasFaturas(lista: string[]): string[] {
  const mal: string[] = [];
  for (const t of lista) {
    for (const frase of t.split(/(?<=[.!?])\s+|\n/)) {
      if (DUAS_FATURAS.test(frase) && !NA_RESSALVA.test(frase)) mal.push(frase);
    }
  }
  return mal;
}

/** Os textos de cada superfície, com o relógio (simulado) e o `agora` a dizerem o mesmo dia. */
function superficies(agora: Date): Record<string, string[]> {
  const unica = faturaUnicaDaNegociacao({ estado: "aguarda_contratacao" }, agora);
  const adjudicacao = blocoDoPagamentoAoParceiro(
    { total: 100, semIva: 81.3, formas: ["transferencia", "mbway", "dinheiro"], faturaUnica: unica },
    "Empresa Exemplo",
    null,
  );
  return {
    catalogo: textos(catalogoDaApp()),
    adjudicacao: textos(adjudicacao),
    painel: textos([passosDoProfissional(agora), comoRecebe(agora), depoisDeAprovado(agora), A_TAXA_PARA_CANDIDATOS]),
    ajuda: textos([perguntasDoProfissional(null, agora), perguntasDoRegimeEDasFaturas()]),
    comoFunciona: textos([passosDeComoFunciona(agora), confiancaDoInicio(agora)]),
  };
}

describe("d225 — o ensaio do corte de 16-12-2026 00h de Lisboa", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("o corte é a constante: 16-12 00h em Lisboa, e o relógio simulado cai de cada lado", () => {
    expect(FATURA_UNICA_DESDE.toISOString()).toBe("2026-12-16T00:00:00.000Z");
    vi.setSystemTime(ANTES);
    expect(faturaUnicaEmVigor(new Date())).toBe(false);
    vi.setSystemTime(DEPOIS);
    expect(faturaUnicaEmVigor(new Date())).toBe(true);
  });

  it("depois do corte, nenhum texto do catálogo, da adjudicação, do painel, da Ajuda e de «Como funciona» diz «duas faturas» fora da ressalva", () => {
    vi.setSystemTime(DEPOIS);
    for (const [nome, lista] of Object.entries(superficies(new Date()))) {
      expect({ nome, mal: frasesComDuasFaturas(lista) }).toEqual({ nome, mal: [] });
    }
  });

  it("/sobre-nos, depois do corte, não diz «duas faturas»; antes, di-lo (o teste não está cego)", async () => {
    vi.setSystemTime(DEPOIS);
    expect(frasesComDuasFaturas([await sobreNos()])).toEqual([]);
    vi.setSystemTime(ANTES);
    expect(frasesComDuasFaturas([await sobreNos()]).length).toBeGreaterThan(0);
  }, 30000);

  it("antes do corte, o ensaio apanha as duas faturas (o teste não está cego)", () => {
    vi.setSystemTime(ANTES);
    const todas = Object.values(superficies(new Date())).flat();
    expect(frasesComDuasFaturas(todas).length).toBeGreaterThan(0);
  });

  it("a Ajuda, depois do corte, leva sempre a ressalva dos trabalhos contratados até 15-12", () => {
    for (const agora of [ANTES, DEPOIS, new Date("2027-02-01T12:00:00Z")]) {
      vi.setSystemTime(agora);
      const r = perguntasDoProfissional(null, new Date()).find((p) => p.pergunta === "Quantas faturas tem um trabalho?")?.resposta;
      expect(r).toContain(RESSALVA_DOS_CONTRATADOS_ANTES);
    }
  });

  it("o modelo antigo mantém as duas faturas para os contratados até 15-12, depois do corte", () => {
    vi.setSystemTime(DEPOIS);
    const antigo = perguntasDoProfissional(null, new Date(), false);
    expect(textos(antigo).join(" ")).toMatch(/duas faturas/i);
    expect(blocoDoPagamentoAoParceiro({ total: 100, semIva: 81.3, formas: ["transferencia"], faturaUnica: false }, null, null)).toMatch(/duas faturas/i);
  });
});
