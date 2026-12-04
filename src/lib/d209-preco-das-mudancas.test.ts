import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import {
  CHAVE_DAS_PESSOAS_DO_PEDIDO,
  DESLOCACAO_DA_MUDANCA,
  DESLOCACAO_DA_MUDANCA_PARA_O_MODELO,
  PRECO_POR_HORA,
  PRECO_POR_HORA_DUAS_PESSOAS,
  PRECO_POR_HORA_COM_IVA,
  PRECO_POR_HORA_DUAS_PESSOAS_COM_IVA,
  PRECO_POR_PESSOA_A_MAIS_SEM_IVA,
  RAIO_INCLUIDO_KM,
  PRECO_POR_KM_LONGE,
  deslocacao,
  kmAMais,
  lerPessoasDoPedido,
  orcamentoDaMudanca,
  pessoasDoPedido,
  pessoasPorOmissaoDoPedido,
  precoDaHoraParaPessoas,
  precoPorHora,
  valorDePartidaPorHora,
} from "./tabela-das-mudancas";
import { deslocacaoNaMensagem, fraseDaBase, regraDaBase } from "./frase-da-base";
import { avisoDaBaseParaOCliente } from "./base-do-preco";
import { precoDaMudancaNoWhatsApp, SEM_PARCEIROS } from "./preco-publico-das-mudancas";
import { camposExtraDoPedido } from "./campos-extra-do-pedido";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";

/*
 * d209 — O PREÇO NOVO DAS MUDANÇAS (o CEO e o dono, 04-12-2026).
 *
 *   · a hora sem IVA (o que o cliente paga, a taxa dentro) sai de UMA função,
 *     `precoPorHora(pessoas)`: 2 = 58 €, 3 = 65 €, cada pessoa a mais +7 €;
 *   · a deslocação: incluída até 20 km; acima, (km − 20) × 2 × 1,50 €;
 *   · o backoffice grava as «Pessoas na equipa» no pedido;
 *   · a mensagem ao cliente diz a deslocação (`DESLOCACAO_DA_MUDANCA`);
 *   · nenhuma página escreve o preço da hora ou do km à mão.
 */

describe("d209 — a fonte única", () => {
  it("58 €/h com 2 pessoas, 65 €/h com 3, +7 €/h por cada pessoa a mais", () => {
    expect(precoPorHora(2)).toBe(58);
    expect(precoPorHora(3)).toBe(65);
    expect(precoPorHora(4)).toBe(72);
    expect(precoPorHora(5)).toBe(79);
    expect(precoPorHora(8)).toBe(100);
    expect(PRECO_POR_HORA_DUAS_PESSOAS).toBe(58);
    expect(PRECO_POR_HORA).toBe(65);
    expect(PRECO_POR_PESSOA_A_MAIS_SEM_IVA).toBe(7);
    // Com IVA (23 %): 71,34 € e 79,95 €.
    expect(PRECO_POR_HORA_DUAS_PESSOAS_COM_IVA).toBe(71.34);
    expect(PRECO_POR_HORA_COM_IVA).toBe(79.95);
    // A folha das pessoas a mais soma o mesmo +7 à hora da equipa de 3.
    expect(precoDaHoraParaPessoas(65, 4)).toBe(72);
    expect(precoDaHoraParaPessoas(65, 8)).toBe(100);
  });

  it("a deslocação: incluída até 20 km; acima, (km − 20) × 2 × 1,50 € — 110 km dão 270 €", () => {
    expect(RAIO_INCLUIDO_KM).toBe(20);
    expect(PRECO_POR_KM_LONGE).toBe(1.5);
    expect(deslocacao(0)).toBe(0);
    expect(deslocacao(20)).toBe(0);
    expect(deslocacao(21)).toBe(3);
    expect(deslocacao(110)).toBe(270);
    expect(kmAMais(110)).toBe(90);
    expect(deslocacao(null)).toBe(0);
  });

  it("a estimativa de um T2 com 2 pessoas, de Lisboa a 110 km: a hora de 58 € e 270 € de deslocação", () => {
    const o = orcamentoDaMudanca({ tipologia: "T2", pessoas: 2, kmPercurso: 110 });
    expect(o.precoPorHora).toBe(58);
    expect(o.deslocacao).toBe(270);
    expect(o.linhas.join(" ")).toContain("90 km acima dos 20 × 2 × 1,50 € = 270,00 €");
  });

  it("o valor de partida por hora segue as pessoas", () => {
    expect(valorDePartidaPorHora(undefined, 2)).toBeLessThanOrEqual(58);
    expect(valorDePartidaPorHora(undefined, 4)).toBeGreaterThan(valorDePartidaPorHora(undefined, 3));
  });
});

describe("d209 — as pessoas na equipa do pedido", () => {
  it("lê 2 a 8, por omissão pela tipologia (T3 ou maior: 3)", () => {
    expect(lerPessoasDoPedido("4")).toBe(4);
    expect(lerPessoasDoPedido(9)).toBeNull();
    expect(lerPessoasDoPedido("")).toBeNull();
    expect(pessoasDoPedido(JSON.stringify({ [CHAVE_DAS_PESSOAS_DO_PEDIDO]: 3 }))).toBe(3);
    expect(pessoasDoPedido("{estragado")).toBeNull();
    expect(pessoasPorOmissaoDoPedido("Mudança de um T2 em Almada")).toBe(2);
    expect(pessoasPorOmissaoDoPedido("Mudança de um T3 para Setúbal")).toBe(3);
  });

  it("a Mesa mostra as pessoas na equipa", () => {
    expect(camposExtraDoPedido({ serviceType: "mudanca", pessoasNaEquipa: 4 })).toContainEqual({ rotulo: "Pessoas na equipa", valor: "4 pessoas" });
  });

  it("o backoffice tem o campo, grava-o e mete o valor por hora da equipa", () => {
    const form = readFileSync(join(process.cwd(), "src/components/admin/RegistarPedido.tsx"), "utf8");
    expect(form).toContain("Pessoas na equipa");
    expect(form).toMatch(/k === "pessoasNaEquipa"/);
    const campos = readFileSync(join(process.cwd(), "src/lib/campos-do-servico.ts"), "utf8");
    expect(campos).toMatch(/paraOJson\[CHAVE_DAS_PESSOAS_DO_PEDIDO\]/);
    const api = readFileSync(join(process.cwd(), "src/app/api/profissionais/meus-pedidos/route.ts"), "utf8");
    expect(api).toMatch(/pessoasNaEquipa: lerPessoasDoPedido/);
  });
});

describe("d209 — a deslocação na mensagem ao cliente", () => {
  it("a frase da fonte diz os 20 km incluídos e o 1,50 € por km a mais, com o IVA ao lado", () => {
    expect(DESLOCACAO_DA_MUDANCA).toContain("até 20 km");
    expect(DESLOCACAO_DA_MUDANCA).toContain("1,50 € + IVA (1,85 € com IVA) por km a mais");
    expect(DESLOCACAO_DA_MUDANCA_PARA_O_MODELO).toContain("por cada km a mais");
  });

  it("numa mudança à hora, o orçamento, a página do pedido e a Vitória dizem-na; nos outros serviços não", () => {
    expect(regraDaBase("hora", "mudanca")).toContain(DESLOCACAO_DA_MUDANCA);
    expect(fraseDaBase("hora", "mudanca", { semIva: 58, total: 71.34 })).toContain(DESLOCACAO_DA_MUDANCA);
    expect(regraDaBase("hora", "manutencao_casa")).not.toContain(DESLOCACAO_DA_MUDANCA);
    expect(deslocacaoNaMensagem("mudanca", { deslocacaoDoParceiro: true })).toBeNull();
    expect(avisoDaBaseParaOCliente("hora", null, "mudanca")).toContain(DESLOCACAO_DA_MUDANCA);
    expect(avisoDaBaseParaOCliente("hora", null, "mudanca", true)).not.toContain(DESLOCACAO_DA_MUDANCA);
    expect(precoDaMudancaNoWhatsApp(SEM_PARCEIROS)).toContain(DESLOCACAO_DA_MUDANCA);
  });

  it("a frase da deslocação tem tradução fixa", () => {
    expect(traducaoFixa(DESLOCACAO_DA_MUDANCA, "en")).toBeTruthy();
  });
});

/* ── Nenhuma página escreve o preço à mão ─────────────────────────────────── */

const RAIZ = process.cwd();
const PASTAS = ["src/app", "src/components", "src/lib", "app-pro/src", "app-cliente/src"];
function ficheiros(p: string): string[] {
  const abs = join(RAIZ, p);
  if (!existsSync(abs)) return [];
  if (statSync(abs).isFile()) return [p];
  return readdirSync(abs).flatMap((n) => ficheiros(`${p}/${n}`));
}
const FONTES = PASTAS.flatMap(ficheiros).filter(
  (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !/\.d\.ts$/.test(f) && f !== "src/lib/tabela-das-mudancas.ts",
);

/** Os textos de um ficheiro (strings, partes fixas dos templates e JSX) — os comentários nunca entram. */
function textosDe(f: string): Array<{ linha: number; texto: string }> {
  const fonte = readFileSync(join(RAIZ, f), "utf8");
  const sf = ts.createSourceFile(f, fonte, ts.ScriptTarget.Latest, true, f.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const saida: Array<{ linha: number; texto: string }> = [];
  const visitar = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isJsxText(n)) {
      saida.push({ linha: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, texto: n.text });
    } else if (ts.isTemplateExpression(n)) {
      saida.push({
        linha: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1,
        texto: n.head.text + n.templateSpans.map((s) => `‹›${s.literal.text}`).join(""),
      });
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return saida;
}

/* A hora e o km das mudanças, novos e antigos, como se escreveriam à mão. */
const A_MAO: RegExp[] = [
  // a hora (58/65/72 de hoje; 40/55 de antes), sem ou com IVA, «/h», «/hora», «por hora»
  /(?<![\d,.])(?:58|65|72|40|55)(?:,00)? ?€ ?(?:\+ ?IVA ?)?(?:\/ ?h(?:ora)?(?![a-zà-ú])|por hora)/i,
  // o com IVA da hora (71,34 / 79,95 de hoje; 49,20 / 67,65 de antes)
  /(?<![\d,.])(?:71,34|79,95|67,65)\b/,
  /(?<![\d,.])49,20 ?€ ?(?:\/ ?h|por hora)/i,
  // o km da referência (1,50 de hoje; 1,30 de antes)
  /(?<![\d,.])1,[35]0 ?€ ?(?:\+ ?IVA ?)?(?:\/ ?km|por (?:cada )?km)/i,
  // o raio incluído (20 de hoje; 15 de antes)
  /(?<![\d,.])(?:20|15) ?km (?:incluíd|de percurso)/i,
];

describe("d209 — nenhuma página escreve o preço das mudanças à mão", () => {
  it("a hora, o km e o raio da referência só pela fonte (tabela-das-mudancas.ts)", () => {
    const achados: string[] = [];
    for (const f of FONTES) {
      for (const { linha, texto } of textosDe(f)) {
        for (const re of A_MAO) {
          const m = re.exec(texto);
          if (m) achados.push(`${f}:${linha} «${m[0]}»`);
        }
      }
    }
    expect(achados).toEqual([]);
    // Lê todas as páginas: no servidor do GitHub passa dos 5 s por omissão (d215).
  }, 30_000);
});
