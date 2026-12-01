import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { temArvore } from "@/components/festa/DecoracaoFestiva";

/*
 * d173b (01-12-2026) — o dono quis mais decoração, como na imagem que mandou:
 * fundo azul-gelo com geada, ramos de pinheiro nos quatro cantos do bloco do
 * título, árvore grande (na margem à direita do formulário quando há espaço;
 * clara, por trás do título, no telemóvel), neve acumulada em baixo e mais
 * flocos. O que se guarda aqui é o que não pode mudar com o desenho: tudo atrás
 * do conteúdo ou sem toques, nunca por cima de texto pequeno, e leve.
 */
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const SITE = ler("src/components/festa/DecoracaoFestiva.tsx");

describe("d173b — o cenário do primeiro ecrã", () => {
  it("vai ATRÁS do conteúdo, dentro do bloco do título, sem apanhar toques", () => {
    expect(SITE).toMatch(/\.festa-heroi\{position:absolute;inset:0;overflow:hidden;pointer-events:none\}/);
    expect(SITE).toMatch(/\.festa-heroi \*\{pointer-events:none\}/);
    expect(SITE).toMatch(/novo\.style\.isolation = "isolate";/);
    // z 1 só quando o conteúdo do bloco já tem z-index ≥ 2 (fica por baixo dele); senão -1.
    expect(SITE).toMatch(/z >= 2 \? 1 : -1/);
    // E repõe o estilo do bloco ao sair da página.
    expect(SITE).toMatch(/if \(alvo && antes\) Object\.assign\(alvo\.style, antes\);/);
  });

  it("a árvore clara nunca fica por trás de texto pequeno, de um botão ou de um campo", () => {
    // Estado 1 = texto pequeno, botão, campo, imagem; 3 = letra grande do título.
    expect(SITE).toMatch(/const grande = tamanho >= 24 \|\| \(tamanho >= 18\.66 && peso >= 700\);/);
    expect(SITE).toMatch(/const proibidoClara = integral\(\(i, j\) => perto\(i, j, \(e\) => e === 1\)\)/);
    // d173c: a imagem clara leva cada ponto para perto do branco (fica ~1/4 da cor) e a 90 %.
    expect(SITE).toMatch(/const CLARA_RESTO = 0\.24;/);
    expect(SITE).toMatch(/p\[i\] = 255 - \(255 - p\[i\]\) \* CLARA_RESTO;/);
    expect(SITE).toMatch(/p\[i \+ 3\] = p\[i \+ 3\] \* 0\.9;/);
    expect(SITE).toMatch(/clara=\{l\.clara\}/);
  });

  it("os ramos dos cantos medem-se: nada da página dentro do quarto de elipse", () => {
    expect(SITE).toMatch(/const livre = pontos\.every\(\(\[x, y\]\) => \(x \/ w\) \*\* 2 \+ \(y \/ h\) \*\* 2 >= 1\);/);
    // d173c: no Natal, a imagem (larga ou alta) com a sua proporção, pela mesma regra.
    expect(SITE).toMatch(/const cabe = \(w: number, h: number\) => pontos\.every\(\(\[x, y\]\) => \(x \/ w\) \*\* 2 \+ \(y \/ h\) \*\* 2 >= 1\);/);
    // No menu, só um botão de fundo opaco pode ter um ramo por trás.
    expect(SITE).toMatch(/if \(a\.matches\(CONTROLOS\) && opaco\(getComputedStyle\(a\)\.backgroundColor\)\) esconde = true;/);
  });

  it("leve: os ramos do Natal são imagens num canvas (d173c); os da passagem de ano, SVG numa camada que não se volta a pintar", () => {
    expect(SITE).not.toMatch(/<img|next\/image|\.png|\.jpg|\.gif/);
    expect(SITE).toMatch(/willChange: "transform"/);
    expect(SITE).toMatch(/natal \? <RamoPintado key=\{r\.canto\} r=\{r\} \/> : <RamalheteDoCanto key=\{r\.canto\} r=\{r\} anoNovo \/>/);
    // 64 flocos no computador, metade no telemóvel.
    expect(SITE).toMatch(/flocos\(anoNovo \? 26 : 64, anoNovo\)/);
    expect(SITE).toMatch(/@media \(max-width:639px\)\{\.festa-queda:nth-child\(even\)\{display:none\}\}/);
  });

  it("com «reduzir movimento» fica parada (luzes e estrelas dos ramos e da árvore incluídas)", () => {
    expect(SITE).toMatch(/@media \(prefers-reduced-motion:reduce\)\{[^@]*\.festa-balanco,\.festa-luz,\.festa-estrela,\.festa-papel\{animation:none\}/);
  });

  it("a inicial e as páginas de serviço levam o cenário; as outras não", () => {
    for (const c of ["/", "/recolha-de-moveis", "/esvaziamento-de-casas", "/mudancas", "/servicos", "/orcamento-recolha-lisboa"]) {
      expect(temArvore(c), c).toBe(true);
    }
    for (const c of ["/contactos", "/blog", "/profissionais/painel", "/simulador", "/precos"]) {
      expect(temArvore(c), c).toBe(false);
    }
  });
});
