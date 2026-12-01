import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * d173b (01-12-2026, «quero mais decoração», pedido do dono) — o Natal das duas
 * apps mais cheio: grinaldas de pinheiro com geada, luzes e bolas nos dois
 * cantos de cima de todos os ecrãs; no Início, o topo em azul de inverno com
 * a neve acumulada, ramos nos cantos de baixo, a árvore grande atrás do título
 * e mais flocos. O que se guarda: nada nativo de novo (chega por atualização),
 * as animações no motor nativo, o modo escuro e «reduzir movimento»
 * respeitados, e nada por cima de botões ou textos.
 */
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

const FESTA = ler("app-pro/src/componentes/Festa.tsx");
const INICIO_PRO = ler("app-pro/src/app/(app)/index.tsx");
const INICIO_CLIENTE = ler("app-cliente/src/app/(app)/index.tsx");

describe("a decoração mais cheia, só com o que as apps já têm", () => {
  it("as duas apps têm o mesmo ficheiro e nenhum pacote novo", () => {
    expect(ler("app-cliente/src/componentes/Festa.tsx")).toBe(FESTA);
    for (const app of ["app-pro", "app-cliente"]) {
      const pacote = ler(`${app}/package.json`);
      expect(pacote).not.toMatch(/react-native-svg|lottie|reanimated|skia/);
    }
  });

  it("todas as animações correm no motor nativo e não há relógios a correr no JS", () => {
    expect(FESTA.match(/useNativeDriver: true/g)?.length).toBeGreaterThanOrEqual(4);
    expect(FESTA).not.toMatch(/useNativeDriver: false|setInterval|requestAnimationFrame/);
  });

  it("as grinaldas ficam por baixo da barra do telemóvel e rasas por cima do «voltar» e dos botões", () => {
    expect(FESTA).toMatch(/style=\{\{ position: "absolute", top, left: 0, right: 0, height: ALTURA_DA_GRINALDA, overflow: "hidden" \}\}/);
    // Funda só colada à beira (antes do «voltar», a 16 px); 12 px por cima dele; as bolas a meio.
    expect(FESTA).toMatch(/return x < 12 \? 36 : x < 70 \? 12 : 15;/);
    expect(FESTA).toMatch(/if \(!p \|\| p\.x < 72\) return;/);
  });

  it("modo escuro: as grinaldas, o céu, a árvore e a neve mudam de tons", () => {
    expect(ler("app-pro/src/app/_layout.tsx")).toContain("<GrinaldaNoTopo escuro={escuro} />");
    expect(INICIO_PRO).toContain("<CenarioDoInicio altura={fimDaNeve} escuro={escuro} />");
    expect(INICIO_PRO).toContain("<NeveNoInicio escuro={escuro} />");
    // d173c: a árvore (imagem) vai até à neve, mas encolhe se não couber antes do «Olá».
    expect(INICIO_PRO).toMatch(/<ArvoreDaEpoca altura=\{alturaDaArvore\} escuro=\{escuro\} \/>/);
    expect(INICIO_PRO).toMatch(/Math\.min\(fimDaNeve - margens\.top - 2, alturaDaArvoreQueCabe\(inicioDaDireita - inicioDaArvore - 4\)\)/);
    expect(FESTA).toContain('const [cima, baixo] = escuro ? ["#1B3A5C", "#122036"] : ["#BDE6F2", "#EAF7FB"];');
  });

  it("«reduzir movimento»: as luzes ficam acesas e os flocos parados", () => {
    expect(FESTA).toMatch(/menos\s*\?\s*\[1, 1\]/);
    expect(FESTA).toMatch(/if \(menos\) \{\s*v\.setValue\(1\);\s*return;/);
  });

  it("no Início: o céu e a neve vêm primeiro (por trás de tudo), a neve a cair também, e a faixa da neve só na época", () => {
    for (const inicio of [INICIO_PRO, INICIO_CLIENTE]) {
      const ceu = inicio.indexOf("<CenarioDoInicio");
      const neve = inicio.indexOf("<NeveNoInicio");
      expect(ceu).toBeGreaterThan(0);
      expect(neve).toBeGreaterThan(ceu);
      expect(inicio).toContain("<EspacoDaNeve aoMedir={setFimDaNeve} />");
    }
    // A neve a cair vem logo a seguir ao céu, antes do topo e da lista: nunca tapa textos nem botões.
    expect(INICIO_PRO.indexOf("<NeveNoInicio")).toBeLessThan(INICIO_PRO.indexOf("<View style={[estilos.cabeca"));
    expect(INICIO_CLIENTE.indexOf("<NeveNoInicio")).toBeLessThan(INICIO_CLIENTE.indexOf("<Topo />"));
    expect(FESTA).toMatch(/if \(!epoca\) return null;\s*return <View style=\{\{ height: ALTURA_DA_NEVE \}\}/);
  });

  it("a árvore grande fica atrás do título e não apanha toques; «Feliz 2027» ao lado dele na passagem de ano", () => {
    // d173c: logo a seguir ao fim do título (a imagem nunca fica por baixo das letras).
    expect(INICIO_PRO).toMatch(/<View pointerEvents="none" style=\{\{ position: "absolute", top: 0, left: inicioDaArvore \}\}>/);
    expect(INICIO_PRO).toContain('const inicioDaArvore = ESPACO.l + larguraDoTitulo + (epoca === "natal" ? 6 : 4);');
    expect(INICIO_CLIENTE).toMatch(/<View pointerEvents="none" style=\{\{ position: "absolute", right: -10, top: -6 \}\}>/);
    for (const inicio of [INICIO_PRO, INICIO_CLIENTE]) expect(inicio).toMatch(/<SinalDaEpoca altura=\{\d+\}/);
    expect(FESTA).toMatch(/if \(epoca !== "ano-novo"\) return null;/);
  });

  it("na época, o topo ganha espaço por cima para as grinaldas não tocarem nos botões", () => {
    expect(INICIO_PRO).toContain("cabecaDaEpoca: { paddingTop: ESPACO.m + 6 }");
    expect(INICIO_CLIENTE).toContain("paddingTop: epoca ? 16 : 8");
  });
});
