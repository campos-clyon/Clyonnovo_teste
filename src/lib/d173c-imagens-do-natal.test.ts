import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { IMAGENS_DO_NATAL, ficheiroDaImagem } from "@/components/festa/DecoracaoFestiva";

/*
 * d173c (01-12-2026) — o dono achou os ramos e a árvore em SVG de má qualidade
 * («centopeias», «desenho infantil»). No Natal passam a ser imagens realistas
 * em public/festa/ (desenho próprio, feito por código). Guarda-se: cada imagem
 * existe, tem a origem e a licença registadas, é leve, tem fundo transparente e
 * as medidas certas; e só se descarrega depois de a página carregar, num canvas.
 */
const raiz = new URL("../../", import.meta.url);
const ler = (p: string) => readFileSync(new URL(p, raiz), "utf8").replace(/\r\n/g, "\n");
const SITE = ler("src/components/festa/DecoracaoFestiva.tsx");
const LICENCAS = ler("public/festa/LICENCAS.md");
const KB = 1024;

/** Largura, altura e se tem alfa, do cabeçalho VP8X de um WebP. */
function cabecalhoWebp(bytes: Buffer) {
  expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
  expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
  expect(bytes.toString("ascii", 12, 16)).toBe("VP8X");
  const flags = bytes[20];
  const w = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
  const h = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
  return { w, h, alfa: (flags & 0x10) !== 0 };
}

const ficheiros = Object.values(IMAGENS_DO_NATAL).flatMap((img) => img.larguras.map((l) => ({ img, l, nome: `${img.nome}-${l}.webp` })));

describe("d173c — as imagens do Natal", () => {
  it("cada imagem existe em public/festa, em WebP com fundo transparente, com a largura do nome e a proporção certa", () => {
    for (const { img, l, nome } of ficheiros) {
      const url = new URL(`public/festa/${nome}`, raiz);
      expect(existsSync(url), nome).toBe(true);
      const c = cabecalhoWebp(readFileSync(url));
      expect(c.w, nome).toBe(l);
      expect(c.alfa, nome).toBe(true);
      expect(Math.abs(c.h - Math.round((l * img.h) / img.w)), nome).toBeLessThanOrEqual(1);
    }
  });

  it("cada uma tem a origem, o autor, a licença e a data registados em LICENCAS.md — e não há imagens sem registo", () => {
    for (const { nome } of ficheiros) expect(LICENCAS, nome).toContain(`\`${nome}\``);
    for (const f of readdirSync(new URL("public/festa/", raiz))) {
      if (f === "LICENCAS.md") continue;
      expect(LICENCAS, f).toContain(`\`${f}\``);
    }
    expect(LICENCAS).toMatch(/\| Origem \| Autor \| Licença \| Data \|/);
    expect(LICENCAS).toMatch(/scripts\/festa\/desenhar-natal\.html/);
    expect(existsSync(new URL("scripts/festa/desenhar-natal.html", raiz))).toBe(true);
  });

  it("leves: cada ficheiro abaixo de 120 KB; tudo o que o computador pode pedir abaixo de 500 KB, o telemóvel abaixo de 250 KB", () => {
    const tam = (n: string) => statSync(new URL(`public/festa/${n}`, raiz)).size;
    for (const { nome } of ficheiros) expect(tam(nome), nome).toBeLessThan(120 * KB);
    const maiores = Object.values(IMAGENS_DO_NATAL).reduce((s, img) => s + tam(`${img.nome}-${img.larguras[img.larguras.length - 1]}.webp`), 0);
    expect(maiores).toBeLessThan(500 * KB);
    // No telemóvel: os dois ramos de cima (as duas variantes, no pior caso) e a árvore clara, nos tamanhos pequenos.
    const telemovel = [IMAGENS_DO_NATAL.ramoCanto, IMAGENS_DO_NATAL.ramoCantoAlto, IMAGENS_DO_NATAL.arvore].reduce((s, img) => s + tam(`${img.nome}-${img.larguras[0]}.webp`), 0);
    expect(telemovel).toBeLessThan(250 * KB);
  });

  it("o telemóvel descarrega o tamanho pequeno; o computador com ecrã de alta densidade, o grande", () => {
    expect(ficheiroDaImagem(IMAGENS_DO_NATAL.arvore, 150, 2)).toBe("/festa/arvore-presentes-400.webp");
    expect(ficheiroDaImagem(IMAGENS_DO_NATAL.arvore, 300, 2)).toBe("/festa/arvore-presentes-800.webp");
    expect(ficheiroDaImagem(IMAGENS_DO_NATAL.ramoCanto, 300, 1)).toBe("/festa/ramo-canto-440.webp");
    // A densidade conta até 2 (um ecrã 3x não pede mais).
    expect(ficheiroDaImagem(IMAGENS_DO_NATAL.ramoCantoAlto, 90, 3)).toBe("/festa/ramo-canto-alto-200.webp");
  });

  it("só se descarregam depois de a página carregar, em prioridade baixa, e pintam-se num canvas (o LCP não muda)", () => {
    expect(SITE).toMatch(/if \(document\.readyState === "complete"\) ocioso\(\);\s*else window\.addEventListener\("load", ocioso, \{ once: true \}\);/);
    expect(SITE).toMatch(/im\.setAttribute\("fetchpriority", "low"\);/);
    expect(SITE).toMatch(/im\.decoding = "async";/);
    expect(SITE).toMatch(/p = depoisDaPagina\(\)\.then\(/);
    expect(SITE).toMatch(/c\.drawImage\(im, 0, 0, cv\.width, cv\.height\);/);
    // Sem <img>: uma imagem grande no primeiro ecrã passaria a ser o LCP.
    expect(SITE).not.toMatch(/<img/);
  });

  it("modo escuro com as mesmas imagens um pouco escurecidas; parado com «reduzir movimento»", () => {
    expect(SITE).toMatch(/html\[data-tema="escuro"\] \.festa-pintura\{filter:brightness\(\.78\) saturate\(\.92\)\}/);
    expect(SITE).toMatch(/@media \(prefers-reduced-motion:reduce\)\{[^@]*\.festa-pintura\{transition:none\}/);
  });

  it("os presentes da árvore vêem-se (no máximo 45 % por trás do cartão ou fora do ecrã) e a estrela sempre", () => {
    expect(SITE).toMatch(/if \(b === 0 && e > 0\) ok = false;/);
    expect(SITE).toMatch(/if \(b === sil\.length - 1 && epoca === "natal" && e \+ \(ibSem - ib\) \* \(jb - ja\) > \(ibSem - ia\) \* \(jb - ja\) \* 0\.45\) ok = false;/);
  });

  it("no telemóvel, no Natal, os dois ramos de cima são os do bloco do título (pequenos, por baixo do menu)", () => {
    expect(SITE).toMatch(/const cantos: QualCanto\[\] = telemovel \? \(natal \? \["ce", "cd"\] : \[\]\) : \["ce", "cd", "be", "bd"\];/);
    expect(SITE).toMatch(/epoca === "natal" \? null : <Grinalda epoca=\{epoca\} onde="cantos" caminho=\{caminho\} soTelemovel \/>/);
  });
});
