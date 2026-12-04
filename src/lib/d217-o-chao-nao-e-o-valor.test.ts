import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AVISO_ABAIXO_DO_CHAO,
  AVISO_MUITO_ABAIXO_DO_SUGERIDO,
  COMO_PREENCHER_O_CHAO,
  PERGUNTA_DA_SUGESTAO,
  RESPOSTA_DA_SUGESTAO,
  atalhosDoValor,
  avisoDoValor,
  baseDaProposta,
  coloqueOSeuValor,
  exemploDoValor,
  fraseDoChao,
  muitoAbaixoDoSugerido,
} from "./o-chao-nao-e-o-valor";
import { perguntasDoProfissional } from "./ajuda-plataforma";
import notas from "./notas-das-apps.json";
import { DEPOIS_DO_MODELO } from "./relogio-dos-testes";

/**
 * d217 (04-12-2026): a base dos atalhos e do exemplo é o «Valor sugerido pela
 * CLYON» do pedido (sem IVA, na unidade dele), não a conta do custo; a conta
 * do custo fica recolhida e é só o chão; uma proposta muito abaixo do sugerido
 * (ou do chão) pede confirmação, sem bloquear.
 */
const raiz = join(__dirname, "..", "..");
const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "");
const ler = (rel: string) => semComentarios(readFileSync(join(raiz, rel), "utf8"));
const PAINEL = ler("src/app/profissionais/pedidos/[token]/NegociacaoProfissional.tsx");
const APP = ler("app-pro/src/app/trabalho/[id].tsx");
const TRABALHOS = ler("src/app/profissionais/painel/Trabalhos.tsx");
const LINK = ler("src/app/profissionais/pedidos/[token]/page.tsx");

describe("d217 — a base, o exemplo e os atalhos (o #732: 350 € sem IVA)", () => {
  it("partem do valor sugerido do pedido, não da conta do custo", () => {
    expect(baseDaProposta(350, 90.66)).toBe(350);
    expect(baseDaProposta(null, 90.66)).toBe(90.66);
    expect(baseDaProposta(0, null)).toBeNull();
    expect(exemploDoValor(350)).toBe(280);
    expect(atalhosDoValor(350).map((a) => a.valor)).toEqual([280, 315, 385, 420]);
    expect(atalhosDoValor(350).map((a) => a.rotulo)).toEqual(["−20 %", "−10 %", "+10 %", "+20 %"]);
    expect(atalhosDoValor(null)).toEqual([]);
  });

  it("por hora e por carga, na unidade do pedido (valores pequenos ao cêntimo)", () => {
    expect(atalhosDoValor(50).map((a) => a.valor)).toEqual([40, 45, 55, 60]);
    expect(exemploDoValor(18)).toBe(14.4);
    expect(coloqueOSeuValor("hora")).toBe("Coloque o seu valor por hora (sem IVA)");
    expect(coloqueOSeuValor("carga")).toBe("Coloque o seu valor por carga (sem IVA)");
    expect(coloqueOSeuValor("total")).toBe("Coloque o seu valor (sem IVA)");
  });
});

describe("d217 — o aviso antes de enviar", () => {
  it("avisa mais de 40 % abaixo do sugerido", () => {
    expect(avisoDoValor(105, 350)).toBe(AVISO_MUITO_ABAIXO_DO_SUGERIDO); // o caso do #732
    expect(muitoAbaixoDoSugerido(209, 350)).toBe(true);
    expect(muitoAbaixoDoSugerido(210, 350)).toBe(false); // 40 % certos não avisa
    expect(muitoAbaixoDoSugerido(350, 350)).toBe(false);
  });

  it("abaixo do chão avisa também, a dizer que dá prejuízo", () => {
    expect(avisoDoValor(90, 100, 95)).toBe(AVISO_ABAIXO_DO_CHAO);
    expect(avisoDoValor(95, 100, 95)).toBeNull();
  });

  it("sem valor ou sem referência, não avisa", () => {
    expect(avisoDoValor(null, 300)).toBeNull();
    expect(avisoDoValor(Number.NaN, 300)).toBeNull();
    expect(avisoDoValor(50, null)).toBeNull();
  });
});

describe("d217 — os ecrãs (site e app) leem a mesma fonte", () => {
  for (const [nome, fonte] of [
    ["painel do site", PAINEL],
    ["app Pro", APP],
  ] as const) {
    it(`o ${nome}: atalhos e exemplo do valor sugerido, conta recolhida, aviso`, () => {
      expect(fonte).toMatch(/from "[./@a-z-]*o-chao-nao-e-o-valor"/);
      for (const peca of [
        "atalhosDoValor(baseProposta)",
        "exemploDoValor(baseProposta)",
        "coloqueOSeuValor(",
        "fraseDoChao(",
        "{VER_O_SEU_CUSTO}",
        "{COMO_PREENCHER_O_CHAO}",
        "{BOTAO_ENVIAR_NA_MESMA}",
        "{BOTAO_REVER_O_VALOR}",
      ]) {
        expect(fonte).toContain(peca);
      }
      expect(fonte).toMatch(/avisoDoValor\(\s*[^,]+,\s*baseProposta,\s*sugestao\w*\??\.custoMinimo/);
      // Os atalhos antigos (+10/+20/+40 % sobre a conta do custo) e o «Custo mínimo» saíram.
      expect(fonte).not.toMatch(/\[0\.1, 0\.2, 0\.4\]/);
      expect(fonte).not.toContain(">Custo mínimo<");
    });
  }

  it("no painel, a conta do custo abre-se em «Ver o seu custo» (recolhida por omissão)", () => {
    const i = PAINEL.indexOf("<details");
    expect(i).toBeGreaterThan(-1);
    expect(PAINEL.slice(i, i + 20)).not.toContain("open");
    expect(PAINEL.indexOf("{VER_O_SEU_CUSTO}")).toBeGreaterThan(i);
  });

  it("na app, a conta do custo fica debaixo do campo, recolhida", () => {
    expect(APP).toContain("<Recolhido titulo={VER_O_SEU_CUSTO}>");
    expect(APP.indexOf("<Recolhido titulo={VER_O_SEU_CUSTO}>")).toBeGreaterThan(APP.indexOf('accessibilityLabel="Valor a propor, sem IVA"'));
    expect(APP).not.toContain('"Escreva o valor, por exemplo 120,50."');
  });

  it("o painel e o link do email passam o valor sugerido do pedido", () => {
    expect(TRABALHOS).toMatch(/valorSugeridoDoPedido=\{pedido\.valorDaClyon != null \? \(pedido\.valorDoTrabalhoDaClyon \?\? null\) : null\}/);
    expect(LINK).toContain("valorSugeridoDoPedido={minimo}");
  });
});

describe("d217 — os textos, a Ajuda e a nota da app", () => {
  it("a frase do chão diz que não é o valor a propor", () => {
    expect(fraseDoChao("90,66 €")).toBe("Não é o valor a propor: é só o seu chão. Abaixo de 90,66 € tem prejuízo.");
    expect(COMO_PREENCHER_O_CHAO).toContain("proponha a partir do valor sugerido, não do chão");
  });

  it("a Ajuda do parceiro tem a pergunta da Sugestão CLYON", () => {
    const p = perguntasDoProfissional(null, DEPOIS_DO_MODELO).find((x) => x.pergunta === PERGUNTA_DA_SUGESTAO);
    expect(p?.resposta).toBe(RESPOSTA_DA_SUGESTAO);
    expect(PERGUNTA_DA_SUGESTAO).toBe("A Sugestão CLYON é o preço a propor?");
    expect(RESPOSTA_DA_SUGESTAO).toContain("Valor sugerido pela CLYON");
  });

  it("a nota nova da app Pro cabe em 220 caracteres", () => {
    const n = notas.pro.find((x) => x.id === "pro-2026-12-04-3");
    expect(n).toBeDefined();
    expect(n!.nota.length).toBeLessThanOrEqual(220);
    expect(n!.nota).toContain("valor sugerido");
  });
});
