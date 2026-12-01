import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * d173c (01-12-2026, o dono achou o desenho do Natal fraco) — nas duas apps,
 * os ramos e a árvore desenhados com View dão lugar às MESMAS imagens do site
 * (public/festa, obra própria da CLYON): o ramo de abeto com geada, luzes e
 * bolas nos cantos de cima de todos os ecrãs, o ramo de baixo a sair da neve
 * no Início e a árvore com presentes ao lado do título. O que se guarda: as
 * imagens existem nas duas apps e são as do site byte a byte, estão no
 * LICENCAS.md, são leves, o Festa.tsx usa-as todas pelo Image do react-native
 * (nada nativo de novo — a fingerprint da Pro não muda), nunca apanham toques
 * nem são lidas, ficam rasas por cima do «voltar» e dos botões, apagam-se um
 * pouco no modo escuro, e a passagem de ano fica como estava.
 */
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const lerBytes = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url));
const tamanho = (p: string) => statSync(new URL(`../../${p}`, import.meta.url)).size;

const APPS = ["app-pro", "app-cliente"] as const;
const IMAGENS = ["ramo-canto-440.webp", "ramo-baixo-440.webp", "arvore-presentes-400.webp"];
const FESTA = ler("app-pro/src/componentes/Festa.tsx");

/** O corpo de uma função do Festa.tsx (até à função seguinte do mesmo nível). */
function corpo(nome: string): string {
  const i = FESTA.search(new RegExp(`\\nexport function ${nome}\\(`));
  expect(i, nome).toBeGreaterThan(-1);
  const resto = FESTA.slice(i + 1);
  const fim = resto.slice(1).search(/\n(export )?(function|const) /);
  return fim < 0 ? resto : resto.slice(0, fim + 1);
}

describe("as imagens do Natal nas duas apps", () => {
  it("cada app tem as três imagens, iguais às do site byte a byte, e mais nenhuma", () => {
    for (const app of APPS) {
      const pasta = readdirSync(new URL(`../../${app}/assets/festa`, import.meta.url)).sort();
      expect(pasta).toEqual([...IMAGENS, "LICENCAS.md"].sort());
      for (const img of IMAGENS) expect(lerBytes(`${app}/assets/festa/${img}`).equals(lerBytes(`public/festa/${img}`)), `${app}/${img}`).toBe(true);
    }
  });

  it("são leves: cada uma abaixo de 60 KB e as três abaixo de 150 KB", () => {
    for (const app of APPS) {
      const pesos = IMAGENS.map((img) => tamanho(`${app}/assets/festa/${img}`));
      for (const p of pesos) expect(p).toBeLessThan(60 * 1024);
      expect(pesos.reduce((a, b) => a + b, 0)).toBeLessThan(150 * 1024);
    }
  });

  it("cada imagem tem a sua linha no LICENCAS.md, como obra própria da CLYON (o mesmo ficheiro nas duas apps)", () => {
    const licencas = ler("app-pro/assets/festa/LICENCAS.md");
    expect(ler("app-cliente/assets/festa/LICENCAS.md")).toBe(licencas);
    for (const img of IMAGENS) expect(licencas).toMatch(new RegExp(`\\| \`${img.replace(/\./g, "\\.")}\` \\|[^\\n]*\\| CLYON \\| Obra própria da CLYON`));
    expect(licencas).toContain("public/festa/LICENCAS.md");
  });
});

describe("o Festa.tsx usa as imagens", () => {
  it("o mesmo ficheiro nas duas apps, e as três imagens pedidas com require", () => {
    expect(ler("app-cliente/src/componentes/Festa.tsx")).toBe(FESTA);
    for (const img of IMAGENS) expect(FESTA).toContain(`require("../../assets/festa/${img}")`);
  });

  it("pelo Image do react-native, sem pacotes novos (a fingerprint fica a da build)", () => {
    expect(FESTA).toMatch(/import \{[^}]*\bImage\b[^}]*\} from "react-native";/);
    expect(FESTA.match(/<Image\b/g)?.length).toBe(1);
    expect(FESTA).toContain("fadeDuration={0}");
    for (const app of APPS) expect(ler(`${app}/package.json`)).not.toMatch(/"expo-image"|react-native-svg|react-native-fast-image/);
    // A fingerprint da build da Play (o publicar-app-pro.mjs pára se mudar).
    expect(ler("scripts/publicar-app-pro.mjs")).toContain('FINGERPRINT_DA_BUILD = "dcf63afc942dbf9bc6465f4ec788580612025532"');
  });

  it("os cantos direitos são os esquerdos ao espelho", () => {
    expect(FESTA).toContain("espelho ? { transform: [{ scaleX: -1 }] } : null");
    expect(corpo("GrinaldaNoTopo")).toMatch(/lugar=\{\{ right: -ramo\.dx, top: -ramo\.dy \}\} espelho escuro=\{escuro\}/);
    expect(corpo("CenarioDoInicio")).toMatch(/lugar=\{\{ right: 0, bottom: -RAMO_DE_BAIXO\.afundado \}\} espelho escuro=\{escuro\}/);
  });

  it("no Natal: ramos de cima em todos os ecrãs, ramos de baixo e árvore no Início — cada um dentro de uma caixa que não apanha toques nem é lida", () => {
    for (const [nome, imagem] of [
      ["GrinaldaNoTopo", "IMAGENS.ramoDoCanto"],
      ["CenarioDoInicio", "IMAGENS.ramoDeBaixo"],
      ["ArvoreDaEpoca", "IMAGENS.arvore"],
    ] as const) {
      const c = corpo(nome);
      expect(c, nome).toContain(`imagem={${imagem}}`);
      expect(c, nome).toContain('pointerEvents="none" {...ESCONDIDO}');
      expect(c, nome).toMatch(/epoca === "natal"/);
    }
    // A Imagem só se usa dentro destas três.
    const usos = [...FESTA.matchAll(/<Imagem /g)].length;
    const dentro = ["GrinaldaNoTopo", "CenarioDoInicio", "ArvoreDaEpoca"].reduce((n, f) => n + [...corpo(f).matchAll(/<Imagem /g)].length, 0);
    expect(usos).toBe(dentro);
  });

  it("os ramos de cima ficam metade fora do ecrã: só as pontas, rasas por cima do «voltar» e dos botões", () => {
    // Medido na imagem: até 20 px colado à beira, até 15 px a partir de 14 px dela (o «voltar» começa a 16 px).
    expect(FESTA).toContain("export const RAMO_DE_CIMA = { largura: 110, dx: 14, dy: 54 } as const;");
    expect(FESTA).toContain("const ALTURA_DA_GRINALDA = 40;");
    expect(corpo("GrinaldaNoTopo")).toMatch(/top, left: 0, right: 0, height: ALTURA_DA_GRINALDA, overflow: "hidden"/);
    // Os de baixo enterrados na neve, que lhes tapa o pé (desenhados antes dos montes).
    expect(FESTA).toContain("export const RAMO_DE_BAIXO = { largura: 110, afundado: 30 } as const;");
    const cenario = corpo("CenarioDoInicio");
    expect(cenario.indexOf("IMAGENS.ramoDeBaixo")).toBeLessThan(cenario.indexOf("desenho.montes.map"));
  });

  it("modo escuro: as imagens um pouco apagadas; «reduzir movimento»: o brilho da estrela parado", () => {
    expect(FESTA).toMatch(/const OPACIDADE_DAS_IMAGENS = \{ claro: 1, escuro: 0\.\d+ \};/);
    expect(FESTA).toContain('opacity: OPACIDADE_DAS_IMAGENS[escuro ? "escuro" : "claro"]');
    expect(FESTA.match(/<Imagem [^>]*escuro=\{escuro\}/g)?.length).toBe([...FESTA.matchAll(/<Imagem /g)].length);
    expect(corpo("ArvoreDaEpoca")).toContain("const brilho = usePiscar(menos, 1900);");
  });

  it("a passagem de ano fica como estava (festões, fogo de artifício, «Feliz 2027»)", () => {
    expect(corpo("GrinaldaNoTopo")).toContain("desenharRamo(comprimento, FESTAO");
    expect(corpo("ArvoreDaEpoca")).toContain("<FogoDeArtificio luzes={luzes} brilho={brilho} />");
    expect(corpo("SinalDaEpoca")).toContain("{String(ANO_QUE_CHEGA)}");
    // Sem a árvore e os pinheiros desenhados do d173b.
    expect(FESTA).not.toMatch(/\bconst PINHO\b|\bfunction Andar\b|\bfunction Presente\b|\bBOLAS_DA_ARVORE\b/);
  });
});

describe("nos Inícios, a árvore ao lado do texto e nunca por cima dele", () => {
  it("Pro: logo a seguir a «Trabalhos», e encolhe antes do «Olá»", () => {
    const inicio = ler("app-pro/src/app/(app)/index.tsx");
    expect(inicio).toContain("onLayout={(e) => setInicioDaDireita(e.nativeEvent.layout.x)}");
    expect(inicio).toContain("alturaDaArvoreQueCabe(inicioDaDireita - inicioDaArvore - 4)");
  });

  it("cliente: o texto de «Do que precisa?» deixa à direita o lugar da árvore", () => {
    const inicio = ler("app-cliente/src/app/(app)/index.tsx");
    expect(inicio).toContain("const ESPACO_DA_ARVORE = Math.ceil(larguraDaArvore(ALTURA_DA_ARVORE)) - 10 + 6;");
    expect(inicio).toContain('paddingRight: epoca === "natal" ? ESPACO_DA_ARVORE : 0');
    expect(inicio).toMatch(/<View pointerEvents="none" style=\{\{ position: "absolute", right: -10, top: -6 \}\}>/);
    expect(inicio).toContain("Math.min(ALTURA_DA_ARVORE, alturaDoTitulo + 14)");
  });
});

describe("as notas desta atualização", () => {
  it("a primeira nota de cada app fala das imagens do Natal", () => {
    const notas = JSON.parse(ler("src/lib/notas-das-apps.json")) as Record<"pro" | "cliente", { id: string; nota: string }[]>;
    // d182: a nota do Natal já não é a primeira da Pro (veio a do valor final) — procura-se pelo id.
    const pro = notas.pro.find((n) => n.id === "pro-2026-12-01-2");
    const cliente = notas.cliente.find((n) => n.id === "cliente-2026-12-01-2");
    expect(pro).toBeDefined();
    expect(cliente).toBeDefined();
    for (const n of [pro, cliente]) expect(n?.nota).toMatch(/imagens/);
  });
});
