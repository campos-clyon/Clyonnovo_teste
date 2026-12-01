import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * d173 (30-11-2026) — a decoração da época no site e nas duas apps. O que se
 * guarda aqui: um só calendário (src/lib/epoca-das-festas.ts) em todo o lado,
 * nada que apanhe toques ou que o leitor de ecrã leia, o backoffice de fora,
 * «reduzir movimento» respeitado, e nas apps só o que já existe (sem módulos
 * nativos novos — chega por EAS Update).
 */
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

const SITE = ler("src/components/festa/DecoracaoFestiva.tsx");
const CHROME = ler("src/components/SiteChrome.tsx");
const FESTA_PRO = ler("app-pro/src/componentes/Festa.tsx");
const FESTA_CLIENTE = ler("app-cliente/src/componentes/Festa.tsx");

describe("o site", () => {
  it("decide a época pelo calendário único, no navegador, e carrega o desenho à parte", () => {
    expect(CHROME).toMatch(/import \{ epocaFestiva, type EpocaFestiva \} from "@\/lib\/epoca-das-festas"/);
    expect(CHROME).toMatch(/dynamic\(\(\) => import\("@\/components\/festa\/DecoracaoFestiva"\), \{ ssr: false \}\)/);
    expect(CHROME).toMatch(/useEffect\(\(\) => \{\s*setEpoca\(epocaFestiva\(\)\);/);
  });

  it("fica fora do backoffice, do painel de testes e dos comprovativos", () => {
    expect(CHROME).toContain('const SEM_DECORACAO = ["/admin", "/plataforma", "/comprovativo"];');
    expect(CHROME).toMatch(/epoca && !semDecoracao \? <DecoracaoFestiva/);
  });

  it("nada da decoração apanha toques nem é lido; pára com «reduzir movimento»; não se imprime", () => {
    for (const classe of ["festa-camada", "festa-grinalda", "festa-arvore", "festa-pintura"]) {
      const regra = SITE.match(new RegExp(`\\.${classe}\\{[^}]*\\}`));
      expect(regra?.[0], classe).toContain("pointer-events:none");
    }
    expect(SITE).toMatch(/@media \(prefers-reduced-motion:reduce\)\{[^@]*\.festa-queda\{animation:none/);
    expect(SITE).toMatch(/@media print\{\.festa-camada,\.festa-grinalda,\.festa-arvore,\.festa-canto,\.festa-heroi,\.festa-pintura\{display:none!important\}\}/);
    expect(SITE.match(/aria-hidden/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("sem <img> nem next/image: as imagens do Natal (d173c) pintam-se num canvas, que não conta para o LCP", () => {
    expect(SITE).not.toMatch(/<img|next\/image|\.png|\.jpg|\.gif/);
    expect(SITE).toMatch(/<canvas ref=\{ref\} className=\{pronta \? "festa-pintura pronta" : "festa-pintura"\}/);
  });

  it("a árvore só se põe num sítio vazio (nunca por cima de texto, de um botão ou de um cartão)", () => {
    expect(SITE).toMatch(/function retanguloLivre\(/);
    // d173b: a árvore procura-se numa grelha medida no ecrã; a estrela vê-se sempre.
    expect(SITE).toMatch(/const proibidoInteira = integral\(\(i, j\) => perto\(i, j, \(e\) => e === 1 \|\| e === 3\)\)/);
    expect(SITE).toMatch(/if \(b === 0 && e > 0\) ok = false;/);
    expect(SITE).toMatch(/a,button,input,select,textarea,label,img,svg,video,canvas,iframe,picture,\[role=button\]/);
  });

  it("a grinalda por baixo do menu passa a fio no topo se a faixa não estiver vazia", () => {
    expect(SITE).toMatch(/if \(onde === "cantos" \|\| !medida\.faixaLivre\)/);
    expect(CHROME).toMatch(/const grinalda = doProfissional \? "cantos" : isBare \|\| isDashboard \? "fio-no-topo" : "sob-o-menu";/);
  });
});

describe("as duas apps", () => {
  it("têm o mesmo Festa.tsx", () => {
    expect(FESTA_CLIENTE).toBe(FESTA_PRO);
  });

  it("lêem o calendário do site", () => {
    expect(FESTA_PRO).toContain('from "../../../src/lib/epoca-das-festas";');
    expect(FESTA_PRO).toMatch(/useState<EpocaFestiva \| null>\(\(\) => epocaFestiva\(\)\)/);
    // Volta a ver o dia quando a app regressa ao ecrã (aberta de um dia para o outro).
    expect(FESTA_PRO).toMatch(/if \(s === "active"\) setEpoca\(epocaFestiva\(\)\)/);
  });

  it("só com View e Animated: sem SVG nem outro módulo nativo", () => {
    const imports = [...FESTA_PRO.matchAll(/from "([^"]+)"/g)].map((m) => m[1]).sort();
    expect(imports).toEqual(["../../../src/lib/epoca-das-festas", "./Texto", "react", "react-native", "react-native-safe-area-context"]);
    for (const app of ["app-pro", "app-cliente"]) expect(ler(`${app}/package.json`)).not.toContain("react-native-svg");
    // O Text com o limite da letra, nunca o de react-native.
    expect(FESTA_PRO).not.toMatch(/import \{[^}]*\bText\b[^}]*\} from "react-native"/);
  });

  it("nada apanha toques nem é lido, e «reduzir movimento» pára tudo", () => {
    // d173b: grinaldas, céu do Início, neve, árvore e «Feliz 2027»; d173c: a árvore do Natal (imagem) e o fogo de artifício, cada um na sua caixa.
    expect(FESTA_PRO.match(/pointerEvents="none" \{\.\.\.ESCONDIDO\}/g)?.length).toBe(6);
    expect(FESTA_PRO.match(/\{\.\.\.ESCONDIDO\}/g)?.length).toBe(6);
    expect(FESTA_PRO).toContain("AccessibilityInfo.isReduceMotionEnabled()");
    expect(FESTA_PRO).toMatch(/if \(menos\) \{\s*v\.setValue\(fase\);\s*return;/);
  });

  it("a grinalda em todos os ecrãs, a neve e a árvore no Início", () => {
    for (const app of ["app-pro", "app-cliente"]) {
      expect(ler(`${app}/src/app/_layout.tsx`)).toMatch(/<GrinaldaNoTopo( escuro=\{escuro\})? \/>/);
      const inicio = ler(`${app}/src/app/(app)/index.tsx`);
      expect(inicio).toMatch(/<NeveNoInicio( escuro=\{escuro\})? \/>/);
      expect(inicio).toMatch(/<ArvoreDaEpoca altura=\{[^}]+\}( escuro=\{escuro\})? \/>/);
    }
  });

  it("a app de cliente publica-se quando o calendário muda", () => {
    expect(ler(".github/workflows/atualizar-app-cliente.yml")).toMatch(/^ +src\/lib\/epoca-das-festas\.ts$/m);
  });
});
