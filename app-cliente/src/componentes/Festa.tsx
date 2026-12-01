import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Image, type ImageSourcePropType, type ImageStyle, useWindowDimensions, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ANO_QUE_CHEGA, epocaFestiva, type EpocaFestiva } from "../../../src/lib/epoca-das-festas";
import { Text } from "./Texto";

/*
 * A DECORAÇÃO DA ÉPOCA — d173 (30-11-2026), d173b (01-12-2026, «quero mais
 * decoração») e d173c (01-12-2026: o desenho estava fraco — os ramos e a árvore
 * passam a ser as MESMAS imagens do site, public/festa). O calendário é o do
 * site (src/lib/epoca-das-festas.ts), pelo dia de Lisboa, e volta a ver-se
 * sempre que a app regressa ao ecrã:
 *  - Natal (até 28/12): ramos de abeto com geada, luzes e bolas azuis e
 *    prateadas (imagem) a entrar pelos dois cantos de cima de todos os ecrãs;
 *    no Início, o topo em azul-claro de inverno com neve acumulada, ramos a
 *    sair da neve nos cantos de baixo, a árvore com presentes (imagem) ao lado
 *    do título e muitos flocos a cair.
 *  - Passagem de ano (29/12 a 3/1): como estava — festões prateados e
 *    dourados, fogo de artifício, serpentinas, confetes e «Feliz 2027».
 *  - A partir de 4/1: nada.
 *
 * As imagens (assets/festa, obra própria da CLYON — LICENCAS.md lá dentro) vão
 * com o Image do react-native: nada nativo de novo, chega por atualização. Tudo
 * `pointerEvents="none"` e escondido do leitor de ecrã; as animações correm no
 * motor nativo (useNativeDriver) e, com «reduzir movimento», fica tudo parado e
 * aceso; no modo escuro as imagens ficam um pouco apagadas. Os ramos de cima
 * ficam por baixo da barra do telemóvel e rasos por cima do «voltar» e dos
 * botões do topo (só fundos colados à beira). ESTE FICHEIRO É IGUAL NAS DUAS
 * APPS (o teste compara).
 */

/** As imagens do site (public/festa, d173c), com o tamanho original para guardar a proporção. */
type ImagemDaFesta = { fonte: ImageSourcePropType; w: number; h: number };
const IMAGENS: Record<"ramoDoCanto" | "ramoDeBaixo" | "arvore", ImagemDaFesta> = {
  ramoDoCanto: { fonte: require("../../assets/festa/ramo-canto-440.webp"), w: 440, h: 350 },
  ramoDeBaixo: { fonte: require("../../assets/festa/ramo-baixo-440.webp"), w: 440, h: 350 },
  arvore: { fonte: require("../../assets/festa/arvore-presentes-400.webp"), w: 400, h: 520 },
};

/** Opacidade das imagens: no modo escuro um pouco apagadas, para não brilharem sobre o azul-noite. */
const OPACIDADE_DAS_IMAGENS = { claro: 1, escuro: 0.78 };

/**
 * Uma imagem da festa com a largura dada (a altura segue a proporção), posta
 * onde `lugar` disser; `espelho` vira-a (os cantos direitos são os esquerdos ao
 * espelho, como no site).
 */
function Imagem({ imagem, largura, lugar, espelho = false, escuro = false }: { imagem: ImagemDaFesta; largura: number; lugar: ImageStyle; espelho?: boolean; escuro?: boolean }) {
  return (
    <Image
      source={imagem.fonte}
      fadeDuration={0}
      resizeMode="contain"
      style={[
        { position: "absolute", width: largura, height: (largura * imagem.h) / imagem.w, opacity: OPACIDADE_DAS_IMAGENS[escuro ? "escuro" : "claro"] },
        lugar,
        espelho ? { transform: [{ scaleX: -1 }] } : null,
      ]}
    />
  );
}

export function useEpocaFestiva(): EpocaFestiva | null {
  const [epoca, setEpoca] = useState<EpocaFestiva | null>(() => epocaFestiva());
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") setEpoca(epocaFestiva());
    });
    return () => sub.remove();
  }, []);
  return epoca;
}

function useMenosMovimento(): boolean {
  const [menos, setMenos] = useState(false);
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (vivo) setMenos(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setMenos);
    return () => {
      vivo = false;
      sub.remove();
    };
  }, []);
  return menos;
}

/** Vai de 1 a 0 e volta, devagar; com «reduzir movimento» fica em 1. */
function usePiscar(menos: boolean, meiaVolta = 1400): Animated.Value {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (menos) {
      v.setValue(1);
      return;
    }
    const ciclo = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0, duration: meiaVolta, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: meiaVolta, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    ciclo.start();
    return () => ciclo.stop();
  }, [menos, meiaVolta, v]);
  return v;
}

type Opacidade = number | Animated.AnimatedInterpolation<number>;

/** Duas meias-luzes desencontradas (uma acende quando a outra apaga); com «reduzir movimento», as duas acesas. */
function useDuasLuzes(menos: boolean, meiaVolta?: number): [Opacidade, Opacidade] {
  const v = usePiscar(menos, meiaVolta);
  return useMemo(
    () =>
      menos
        ? [1, 1]
        : [v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }), v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] })],
    [menos, v],
  );
}

const ESCONDIDO = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };

const COR = {
  ouro: "#E9B949",
  luz: "#FFE39A",
  luzBranca: "#FFF3D1",
  halo: "rgba(255,214,110,0.42)",
  azul: "#00B4CC",
  marca: "#007A8C",
  prata: "#CBD5E1",
  prataClara: "#E8EEF5",
  branco: "#FFFFFF",
};

/** O festão da passagem de ano: prata e ouro. */
const FESTAO = ["#B8C2CF", "#D5DCE5", "#E2C06A", "#C9A24A", "#EEF2F6"];

type Ponto = { x: number; y: number; d: number; cor: string };

function semente(n: number) {
  let s = n * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function misturar(a: string, b: string, t: number): string {
  const ca = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const cb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(",")})`;
}

function Bolinha({ x, y, d, cor, opacidade }: Ponto & { opacidade?: number }) {
  return (
    <View
      style={{ position: "absolute", left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: cor, opacity: opacidade }}
    />
  );
}

/** Uma bola de Natal com o brilho em cima à esquerda. */
function Bola({ x, y, d, cor }: Ponto) {
  return (
    <>
      <Bolinha x={x} y={y} d={d} cor={cor} />
      <Bolinha x={x - d * 0.2} y={y - d * 0.22} d={Math.max(1.4, d * 0.3)} cor={COR.branco} opacidade={0.8} />
    </>
  );
}

/** Um grupo de luzes (com o halo à volta) que acende e apaga junto. */
function Luzes({ pontos, opacidade }: { pontos: Ponto[]; opacidade: Opacidade }) {
  return (
    <Animated.View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, opacity: opacidade }}>
      {pontos.map((p, i) => (
        <Fragment key={i}>
          <Bolinha x={p.x} y={p.y} d={p.d * 2.4} cor={COR.halo} />
          <Bolinha {...p} />
        </Fragment>
      ))}
    </Animated.View>
  );
}

/* ── As grinaldas dos cantos, em todos os ecrãs ─────────────────────────── */

const ALTURA_DA_GRINALDA = 40;

/**
 * Até onde a grinalda pode descer (px abaixo da barra do telemóvel): funda só
 * colada à beira do ecrã (antes do «voltar», que começa a 16 px), rasa por
 * cima do «voltar» e dos botões redondos do topo, e as bolas penduradas só a
 * meio, longe deles.
 */
function fundoPermitido(x: number): number {
  return x < 12 ? 36 : x < 70 ? 12 : 15;
}

/** Uma agulha de pinheiro: um traço fino com centro (x, y), comprimento c e ângulo a (graus). */
type Agulha = { x: number; y: number; c: number; a: number; cor: string };

const GEADA = "#EAF6FA";

/**
 * Um galho de pinheiro: um eixo (que pode curvar) com agulhas dos dois lados,
 * mais curtas na ponta, algumas brancas de geada. Só fica a agulha que
 * `aceitar` deixar (assim nunca desce para cima de um botão).
 */
function galho(
  x0: number,
  y0: number,
  graus: number,
  curva: number,
  comprimento: number,
  paleta: readonly string[],
  geada: boolean,
  r: () => number,
  aceitar: (x: number, y: number) => boolean,
  agulhas: Agulha[],
  eixo: Ponto[],
  camadas = 1,
) {
  let x = x0;
  let y = y0;
  let a = (graus * Math.PI) / 180;
  const passo = 2.3;
  for (let s = 0; s <= comprimento; s += passo) {
    const c = 3.5 + 5 * Math.min(1, ((1 - s / comprimento) * 1.7));
    for (let k = 0; k < camadas; k++) {
      for (const lado of [-1, 1]) {
        // A segunda camada, mais curta e mais aberta, dá o volume do ramo.
        const an = a + lado * (0.85 + k * 0.35 + r() * 0.3);
        const ck = c * (1 - k * 0.25);
        const fx = x + Math.cos(an) * ck;
        const fy = y + Math.sin(an) * ck;
        if (!aceitar(fx, fy) || !aceitar(x, y)) continue;
        const branca = geada && r() < 0.3;
        agulhas.push({ x: (x + fx) / 2, y: (y + fy) / 2, c: ck, a: (an * 180) / Math.PI, cor: branca ? GEADA : paleta[Math.floor(r() * paleta.length)] });
      }
    }
    if (aceitar(x, y)) eixo.push({ x, y, d: 0, cor: "" });
    x += Math.cos(a) * passo;
    y += Math.sin(a) * passo;
    a += (curva * Math.PI * passo) / 180;
  }
}

function Agulhas({ lista }: { lista: Agulha[] }) {
  return (
    <>
      {lista.map((g, i) => (
        <View
          key={i}
          style={{ position: "absolute", left: g.x - g.c / 2, top: g.y - 1, width: g.c, height: 2, borderRadius: 1, backgroundColor: g.cor, transform: [{ rotate: `${g.a}deg` }] }}
        />
      ))}
    </>
  );
}

type Ramo = { fundo: Ponto[]; agulhas: Agulha[]; luzes: [Ponto[], Ponto[]]; bolas: (Ponto & { fio: number })[] };

/**
 * O canto de cima: um galho comprido ao longo do topo (com uma ligeira curva),
 * outro mais curto por baixo dele e um a descer colado à beira do ecrã; luzes
 * pelo galho comprido e bolas penduradas a meio. Do canto (x = 0) para dentro.
 */
function desenharRamo(comprimento: number, paleta: readonly string[], geada: boolean, coresDasBolas: readonly string[], n: number): Ramo {
  const r = semente(n);
  const L = comprimento;
  const aceitar = (x: number, y: number) => y >= -4 && y <= fundoPermitido(x);
  const agulhas: Agulha[] = [];
  const eixo: Ponto[] = [];
  galho(-6, 3, 6, -12 / L, L, paleta, geada, r, aceitar, agulhas, eixo, 2);
  const eixoDoTopo = [...eixo];
  galho(-4, 5, 12, -0.18, 46, paleta, geada, r, aceitar, agulhas, eixo, 2);
  galho(1, -2, 86, 0, 32, paleta, geada, r, aceitar, agulhas, eixo);
  // Por baixo das agulhas, o volume escuro do ramo.
  const fundo: Ponto[] = eixoDoTopo.filter((_, i) => i % 2 === 0).map((p) => ({ x: p.x, y: Math.min(p.y + 1, 9), d: 6, cor: paleta[0] }));
  const luzes: [Ponto[], Ponto[]] = [[], []];
  eixoDoTopo.forEach((p, i) => {
    if (i % 5 !== 2 || p.x < 6 || p.x > L - 4) return;
    const k = Math.floor(i / 5);
    luzes[k % 2].push({ x: p.x, y: Math.min(p.y + 2.5, fundoPermitido(p.x) - 2), d: 4, cor: k % 3 === 1 ? COR.luzBranca : COR.luz });
  });
  const bolas: (Ponto & { fio: number })[] = [];
  [0.5, 0.72, 0.93].forEach((f, i) => {
    const p = eixoDoTopo[Math.round(f * (eixoDoTopo.length - 1))];
    if (!p || p.x < 72) return;
    const d = [8.5, 7.5, 9][i];
    bolas.push({ x: p.x, y: p.y + 4 + d / 2, d, cor: coresDasBolas[i % coresDasBolas.length], fio: 4 });
  });
  // Uma bola pequena no galho que desce pela beira.
  bolas.push({ x: 6, y: 29, d: 8, cor: coresDasBolas[coresDasBolas.length > 1 ? 1 : 0], fio: 4 });
  return { fundo, agulhas, luzes, bolas };
}

/** As bolas com o fio, a tampa e o brilho. */
function BolasPenduradas({ bolas }: { bolas: (Ponto & { fio: number })[] }) {
  return (
    <>
      {bolas.map((b, i) => (
        <Fragment key={i}>
          <View style={{ position: "absolute", left: b.x - 0.5, top: b.y - b.d / 2 - b.fio, width: 1, height: b.fio, backgroundColor: COR.prata }} />
          <View style={{ position: "absolute", left: b.x - 1.4, top: b.y - b.d / 2 - 1.2, width: 2.8, height: 2, borderRadius: 0.6, backgroundColor: "#94A3B8" }} />
          <Bola {...b} />
        </Fragment>
      ))}
    </>
  );
}

function RamoDoCanto({ ramo, comprimento, direita, luzes }: { ramo: Ramo; comprimento: number; direita: boolean; luzes: [Opacidade, Opacidade] }) {
  const lugar: ViewStyle = direita ? { right: 0, transform: [{ scaleX: -1 }] } : { left: 0 };
  return (
    <View style={[{ position: "absolute", top: 0, width: comprimento + 6, height: ALTURA_DA_GRINALDA }, lugar]}>
      {ramo.fundo.map((p, i) => (
        <Bolinha key={i} {...p} />
      ))}
      <Agulhas lista={ramo.agulhas} />
      <Luzes pontos={ramo.luzes[0]} opacidade={luzes[0]} />
      <Luzes pontos={ramo.luzes[1]} opacidade={luzes[1]} />
      <BolasPenduradas bolas={ramo.bolas} />
    </View>
  );
}

/**
 * Onde fica o ramo do canto de cima (a imagem ramo-canto, 110 × 87): metade
 * fora do ecrã, para cima e para o lado, de modo que só se vêem as pontas de
 * baixo do ramo — até 20 px colado à beira e até 15 px por cima do «voltar»
 * (que começa a 16 px), do título e dos botões; acaba a ~52 px da beira.
 * Medido na imagem (scratchpad do d173c): nunca passa de ALTURA_DA_GRINALDA.
 */
export const RAMO_DE_CIMA = { largura: 110, dx: 14, dy: 54 } as const;

/** Os ramos nos dois cantos de cima, em todos os ecrãs, por cima de tudo e sem tocar em nada. */
export function GrinaldaNoTopo({ escuro = false }: { escuro?: boolean }) {
  const epoca = useEpocaFestiva();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // As luzes a piscar são só as dos festões da passagem de ano (no Natal, as imagens já as trazem).
  const luzes = useDuasLuzes(useMenosMovimento() || epoca !== "ano-novo");
  const comprimento = Math.round(Math.min(200, Math.max(120, width * 0.4)));
  // Na passagem de ano, os festões desenhados (como estavam); no Natal, as imagens.
  const ramos = useMemo(() => {
    if (epoca !== "ano-novo") return null;
    const bolas = [COR.ouro, COR.prata, COR.azul];
    return [desenharRamo(comprimento, FESTAO, false, bolas, 7), desenharRamo(comprimento, FESTAO, false, [...bolas].reverse(), 11)];
  }, [epoca, comprimento]);
  if (!epoca) return null;
  const ramo = RAMO_DE_CIMA;
  return (
    <View pointerEvents="none" {...ESCONDIDO} style={{ position: "absolute", top, left: 0, right: 0, height: ALTURA_DA_GRINALDA, overflow: "hidden" }}>
      {epoca === "natal" ? (
        <>
          <Imagem imagem={IMAGENS.ramoDoCanto} largura={ramo.largura} lugar={{ left: -ramo.dx, top: -ramo.dy }} escuro={escuro} />
          <Imagem imagem={IMAGENS.ramoDoCanto} largura={ramo.largura} lugar={{ right: -ramo.dx, top: -ramo.dy }} espelho escuro={escuro} />
        </>
      ) : ramos ? (
        <>
          <RamoDoCanto ramo={ramos[0]} comprimento={comprimento} direita={false} luzes={luzes} />
          <RamoDoCanto ramo={ramos[1]} comprimento={comprimento} direita luzes={luzes} />
        </>
      ) : null}
    </View>
  );
}

/* ── O topo do Início: céu de inverno e neve acumulada ──────────────────── */

/** A faixa de neve que o Início ganha por baixo do topo, na época (onde assentam os presentes). */
export const ALTURA_DA_NEVE = 34;

/**
 * Os ramos dos cantos de baixo do Início (a imagem ramo-baixo, 110 × 87),
 * enterrados 30 px abaixo do fim do céu: sobem no máximo 39 px colados à beira
 * e 32 px a 16 px dela — cabem na neve e no espaço por baixo do título e do sino.
 */
export const RAMO_DE_BAIXO = { largura: 110, afundado: 30 } as const;

/** O espaço da neve acumulada, por baixo do topo do Início; diz onde acaba (para o céu). Nada fora da época. */
export function EspacoDaNeve({ aoMedir }: { aoMedir: (fim: number) => void }) {
  const epoca = useEpocaFestiva();
  if (!epoca) return null;
  return <View style={{ height: ALTURA_DA_NEVE }} onLayout={(e) => aoMedir(e.nativeEvent.layout.y + e.nativeEvent.layout.height)} />;
}

/** Uma serpentina: fita aos ziguezagues, feita de pedacinhos. */
function serpentina(x0: number, y0: number, comprimento: number, amplitude: number, cor: string): (Ponto & { angulo: number })[] {
  const pecas: (Ponto & { angulo: number })[] = [];
  for (let s = 0; s <= comprimento; s += 4.5) {
    const y = y0 + amplitude * Math.sin(s / 8);
    const dy = (amplitude / 8) * Math.cos(s / 8);
    pecas.push({ x: x0 + s, y, d: 6, cor, angulo: (Math.atan(dy) * 180) / Math.PI });
  }
  return pecas;
}

/**
 * O fundo do topo do Início: azul-claro de inverno (azul-noite no modo escuro),
 * luzinhas desfocadas e, em baixo, a neve acumulada; na passagem de ano também
 * confetes e serpentinas. Vai do cimo do ecrã até `altura` (o fim do EspacoDaNeve).
 */
export function CenarioDoInicio({ altura, escuro = false }: { altura: number; escuro?: boolean }) {
  const epoca = useEpocaFestiva();
  const { width } = useWindowDimensions();
  const luzes = useDuasLuzes(useMenosMovimento() || epoca !== "ano-novo", 1500);
  const desenho = useMemo(() => {
    if (!epoca || altura <= 0) return null;
    const r = semente(Math.round(width) + 17);
    const [cima, baixo] = escuro ? ["#1B3A5C", "#122036"] : ["#BDE6F2", "#EAF7FB"];
    const N = 16;
    const faixas = Array.from({ length: N }, (_, i) => misturar(cima, baixo, i / (N - 1)));
    const manchas: Ponto[] = Array.from({ length: 6 }, () => ({
      x: r() * width,
      y: r() * altura * 0.7,
      d: 28 + r() * 44,
      cor: escuro ? "rgba(125,211,252,0.08)" : "rgba(255,255,255,0.4)",
    }));
    const estrelas: Ponto[] = Array.from({ length: 10 }, () => ({ x: r() * width, y: 4 + r() * altura * 0.6, d: 1.4 + r() * 1.2, cor: COR.branco }));
    const montes: { x: number; w: number; v: number }[] = [];
    const n = Math.ceil(width / 70) + 2;
    for (let i = 0; i < n; i++) montes.push({ x: -40 + (i * (width + 80)) / (n - 1) + (r() - 0.5) * 20, w: 120 + r() * 70, v: 12 + r() * 9 });
    const cintilas: Ponto[] = Array.from({ length: 12 }, () => ({
      x: r() * width,
      y: altura - 3 - r() * 7,
      d: 1.6 + r() * 1.2,
      cor: r() < 0.5 ? "#7FDBEA" : escuro ? "#FFFFFF" : "#B9E9F3",
    }));
    const confetes: (Ponto & { angulo: number })[] = [];
    const fitas: (Ponto & { angulo: number })[] = [];
    if (epoca === "ano-novo") {
      const cores = [COR.ouro, COR.prata, COR.azul, COR.marca];
      for (let i = 0; i < 18; i++) confetes.push({ x: r() * width, y: 6 + r() * (altura - 30), d: 4 + r() * 3, cor: cores[i % 4], angulo: r() * 180 });
      fitas.push(...serpentina(width * 0.04, altura * 0.22, width * 0.26, 5, COR.ouro));
      fitas.push(...serpentina(width * 0.62, altura * 0.16, width * 0.32, 6, COR.azul));
      fitas.push(...serpentina(width * 0.3, altura * 0.62, width * 0.3, 4, COR.prata));
    }
    // Na passagem de ano, os festões dos cantos de baixo, na neve (como estavam); no Natal são as imagens (mais abaixo).
    const natal = epoca === "natal";
    const paleta = FESTAO;
    const ramos: Agulha[] = [];
    const luzesDosRamos: [Ponto[], Ponto[]] = [[], []];
    const bolas: Ponto[] = [];
    const topoDaNeve = altura - ALTURA_DA_NEVE - 2;
    for (const direita of natal ? [] : [false, true]) {
      const rr = semente(direita ? 41 : 31);
      const local: Agulha[] = [];
      const eixo: Ponto[] = [];
      const aceitar = (_x: number, y: number) => y >= topoDaNeve && y <= altura + 6;
      galho(-6, altura + 1, -9, 0.07, Math.min(120, width * 0.3), paleta, natal, rr, aceitar, local, eixo, 2);
      const eixoDeBaixo = [...eixo];
      galho(-4, altura + 2, -30, 0.25, 44, paleta, natal, rr, aceitar, local, eixo);
      galho(-2, altura + 3, -60, 0.35, 30, paleta, natal, rr, aceitar, local, eixo);
      const x = (v: number) => (direita ? width - v : v);
      for (const g of local) ramos.push({ ...g, x: x(g.x), a: direita ? 180 - g.a : g.a });
      eixoDeBaixo.forEach((p, i) => {
        if (i % 5 === 2) luzesDosRamos[Math.floor(i / 5) % 2].push({ x: x(p.x), y: p.y - 2, d: 4, cor: i % 3 ? COR.luz : COR.luzBranca });
      });
      const cores = natal ? [COR.azul, COR.prata, COR.marca] : [COR.ouro, COR.prata, COR.azul];
      bolas.push({ x: x(26), y: altura - 10, d: 10, cor: cores[direita ? 1 : 0] });
      bolas.push({ x: x(44), y: altura - 6, d: 8, cor: cores[direita ? 0 : 1] });
      bolas.push({ x: x(12), y: altura - 20, d: 7, cor: cores[2] });
    }
    // Flocos de cristal parados no céu, finos.
    const cristais: Ponto[] = natal
      ? Array.from({ length: 5 }, () => ({ x: 8 + r() * (width - 24), y: 6 + r() * Math.max(10, altura - ALTURA_DA_NEVE - 26), d: 9 + r() * 6, cor: escuro ? "rgba(221,243,250,0.55)" : "rgba(255,255,255,0.95)" }))
      : [];
    return { faixas, manchas, estrelas, montes, cintilas, confetes, fitas, ramos, luzesDosRamos, bolas, cristais };
  }, [epoca, altura, escuro, width]);
  if (!epoca || !desenho) return null;
  const alturaDaFaixa = Math.ceil(altura / desenho.faixas.length) + 1;
  const neve = escuro ? "#C5D9E8" : COR.branco;
  const sombraDaNeve = escuro ? "rgba(0,0,0,0.28)" : "rgba(0,122,140,0.16)";
  return (
    <View pointerEvents="none" {...ESCONDIDO} style={{ position: "absolute", top: 0, left: 0, right: 0, height: altura, overflow: "hidden" }}>
      {desenho.faixas.map((cor, i) => (
        <View key={`c${i}`} style={{ position: "absolute", left: 0, right: 0, top: i * (alturaDaFaixa - 1), height: alturaDaFaixa, backgroundColor: cor }} />
      ))}
      {desenho.manchas.map((p, i) => (
        <Bolinha key={`m${i}`} {...p} />
      ))}
      {desenho.estrelas.map((p, i) => (
        <Bolinha key={`e${i}`} {...p} opacidade={escuro ? 0.75 : 0.9} />
      ))}
      {desenho.cristais.map((p, i) => (
        <View key={`x${i}`} style={{ position: "absolute", left: p.x - p.d / 2, top: p.y - p.d / 2, width: p.d, height: p.d }}>
          <Bracos tam={p.d} cor={p.cor} n={3} />
        </View>
      ))}
      {desenho.fitas.map((p, i) => (
        <View
          key={`s${i}`}
          style={{ position: "absolute", left: p.x - 3, top: p.y - 1.1, width: 6, height: 2.2, borderRadius: 1, backgroundColor: p.cor, opacity: 0.75, transform: [{ rotate: `${p.angulo}deg` }] }}
        />
      ))}
      {desenho.confetes.map((p, i) => (
        <View
          key={`k${i}`}
          style={{ position: "absolute", left: p.x, top: p.y, width: p.d * 0.55, height: p.d, borderRadius: 1, backgroundColor: p.cor, opacity: 0.7, transform: [{ rotate: `${p.angulo}deg` }] }}
        />
      ))}
      {/* No Natal, os ramos dos cantos de baixo (a imagem ramo-baixo) a sair da neve, que lhes tapa o pé. */}
      {epoca === "natal" ? (
        <>
          <Imagem imagem={IMAGENS.ramoDeBaixo} largura={RAMO_DE_BAIXO.largura} lugar={{ left: 0, bottom: -RAMO_DE_BAIXO.afundado }} escuro={escuro} />
          <Imagem imagem={IMAGENS.ramoDeBaixo} largura={RAMO_DE_BAIXO.largura} lugar={{ right: 0, bottom: -RAMO_DE_BAIXO.afundado }} espelho escuro={escuro} />
        </>
      ) : null}
      {/* A neve acumulada: montes (meias-elipses) com uma sombra fina por cima. */}
      {desenho.montes.map((m, i) => (
        <View
          key={`o${i}`}
          style={{ position: "absolute", left: m.x - m.w / 2, top: altura - m.w / 2 - 1.5, width: m.w, height: m.w, borderRadius: m.w / 2, backgroundColor: sombraDaNeve, transform: [{ scaleY: (2 * m.v) / m.w }] }}
        />
      ))}
      {desenho.montes.map((m, i) => (
        <View
          key={`n${i}`}
          style={{ position: "absolute", left: m.x - m.w / 2, top: altura - m.w / 2, width: m.w, height: m.w, borderRadius: m.w / 2, backgroundColor: neve, transform: [{ scaleY: (2 * m.v) / m.w }] }}
        />
      ))}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 5, backgroundColor: neve }} />
      {desenho.cintilas.map((p, i) => (
        <Bolinha key={`t${i}`} {...p} opacidade={0.9} />
      ))}
      <Agulhas lista={desenho.ramos} />
      <Luzes pontos={desenho.luzesDosRamos[0]} opacidade={luzes[0]} />
      <Luzes pontos={desenho.luzesDosRamos[1]} opacidade={luzes[1]} />
      {desenho.bolas.map((b, i) => (
        <Bola key={`b${i}`} {...b} />
      ))}
    </View>
  );
}

/* ── A neve (ou os confetes) a cair no Início ───────────────────────────── */

type Forma = "bola" | "cristal" | "fita" | "brilho";

/** Um floco de cristal (seis braços) ou um brilho (quatro), feito de barrinhas. */
function Bracos({ tam, cor, n }: { tam: number; cor: string; n: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <View
          key={i}
          style={{ position: "absolute", left: 0, top: tam / 2 - 0.7, width: tam, height: 1.4, borderRadius: 0.7, backgroundColor: cor, transform: [{ rotate: `${(i * 180) / n}deg` }] }}
        />
      ))}
      {n === 3
        ? Array.from({ length: 12 }, (_, i) => {
            const braco = (Math.floor(i / 2) * Math.PI) / 3;
            const lado = i % 2 ? 1 : -1;
            const c = tam * 0.2;
            const px = tam / 2 + Math.cos(braco) * tam * 0.32;
            const py = tam / 2 + Math.sin(braco) * tam * 0.32;
            const an = braco + (lado * Math.PI) / 4;
            return (
              <View
                key={`v${i}`}
                style={{
                  position: "absolute",
                  left: px + (Math.cos(an) * c) / 2 - c / 2,
                  top: py + (Math.sin(an) * c) / 2 - 0.6,
                  width: c,
                  height: 1.2,
                  borderRadius: 0.6,
                  backgroundColor: cor,
                  transform: [{ rotate: `${(an * 180) / Math.PI}deg` }],
                }}
              />
            );
          })
        : null}
      <Bolinha x={tam / 2} y={tam / 2} d={n === 3 ? 1.8 : 2.4} cor={cor} />
    </>
  );
}

function Floco({
  x,
  tam,
  dur,
  fase,
  cor,
  forma,
  balanco,
  alturaDoEcra,
  menos,
  escuro,
}: {
  x: number;
  tam: number;
  dur: number;
  fase: number;
  cor: string;
  forma: Forma;
  balanco: number;
  alturaDoEcra: number;
  menos: boolean;
  escuro: boolean;
}) {
  const v = useRef(new Animated.Value(fase)).current;
  useEffect(() => {
    if (menos) {
      v.setValue(fase);
      return;
    }
    let vivo = true;
    const volta = () => Animated.loop(Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true })).start();
    v.setValue(fase);
    Animated.timing(v, { toValue: 1, duration: (1 - fase) * dur, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
      if (!finished || !vivo) return;
      v.setValue(0);
      volta();
    });
    return () => {
      vivo = false;
      v.stopAnimation();
    };
  }, [menos, dur, fase, v]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [-24, alturaDoEcra + 24] });
  const translateX = v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, balanco, 0, -balanco, 0] });
  const rotate = v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", forma === "bola" ? "0deg" : "540deg"] });
  let corpo: ViewStyle;
  if (forma === "bola") {
    corpo = { width: tam, height: tam, borderRadius: tam / 2, backgroundColor: cor, borderWidth: escuro || tam < 4 ? 0 : 1, borderColor: "rgba(0,150,180,0.35)" };
  } else if (forma === "fita") {
    corpo = { width: tam * 0.6, height: tam * 1.4, borderRadius: 1, backgroundColor: cor };
  } else {
    corpo = { width: tam, height: tam };
  }
  return (
    <Animated.View style={[{ position: "absolute", left: x, top: 0, opacity: 0.9 }, corpo, { transform: [{ translateY }, { translateX }, { rotate }] }]}>
      {forma === "cristal" ? <Bracos tam={tam} cor={cor} n={3} /> : forma === "brilho" ? <Bracos tam={tam} cor={cor} n={2} /> : null}
    </Animated.View>
  );
}

/** A neve (ou os confetes) por cima do Início: flocos de vários tamanhos, e nunca apanha um toque. */
export function NeveNoInicio({ escuro = false }: { escuro?: boolean }) {
  const epoca = useEpocaFestiva();
  const menos = useMenosMovimento();
  const { width, height } = useWindowDimensions();
  const anoNovo = epoca === "ano-novo";
  const flocos = useMemo(() => {
    const r = semente(anoNovo ? 2027 : 1225);
    const confetes = [COR.ouro, COR.prata, COR.azul, COR.marca];
    return Array.from({ length: anoNovo ? 30 : 36 }, (_, i) => {
      const grande = i % 6 === 0;
      const forma: Forma = anoNovo ? (grande ? "brilho" : "fita") : grande ? "cristal" : "bola";
      const tam = grande ? 11 + r() * 5 : anoNovo ? 5 + r() * 3 : 2.5 + r() * 5;
      const cor = anoNovo ? (forma === "brilho" ? COR.ouro : confetes[i % 4]) : forma === "cristal" ? (escuro ? "#DDF3FA" : "#8FD3E6") : COR.branco;
      return {
        x: r() * (width - 12),
        tam,
        // Os maiores, mais perto, caem mais depressa.
        dur: (anoNovo ? 15000 : 9000) + (1 - Math.min(tam, 16) / 16) * 9000 + r() * 4000,
        fase: r(),
        cor,
        forma,
        balanco: 6 + r() * 12,
      };
    });
  }, [anoNovo, width, escuro]);
  if (!epoca) return null;
  return (
    <View pointerEvents="none" {...ESCONDIDO} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }}>
      {flocos.map((f, i) => (
        <Floco key={i} {...f} alturaDoEcra={height} menos={menos} escuro={escuro} />
      ))}
    </View>
  );
}

/* ── A árvore grande (ou o fogo de artifício), atrás do título ──────────── */

/** Um foguete aberto: raios à volta de um centro vazio (nunca por cima de letras), metade a piscar de cada vez. */
function Estoiro({ cx, cy, raio, cores, luzes }: { cx: number; cy: number; raio: number; cores: [string, string]; luzes: [Opacidade, Opacidade] }) {
  const raios: [ReactNode[], ReactNode[]] = [[], []];
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n;
    const comp = raio * 0.42;
    const meio = raio * 0.68;
    const cor = cores[i % 2];
    raios[i % 2].push(
      <Fragment key={i}>
        <View
          style={{
            position: "absolute",
            left: cx + Math.cos(a) * meio - comp / 2,
            top: cy + Math.sin(a) * meio - 0.8,
            width: comp,
            height: 1.6,
            borderRadius: 0.8,
            backgroundColor: cor,
            transform: [{ rotate: `${(a * 180) / Math.PI}deg` }],
          }}
        />
        <Bolinha x={cx + Math.cos(a) * raio} y={cy + Math.sin(a) * raio} d={2.4} cor={cor} />
      </Fragment>,
    );
  }
  return (
    <>
      <Animated.View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, opacity: luzes[0] }}>{raios[0]}</Animated.View>
      <Animated.View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, opacity: luzes[1] }}>{raios[1]}</Animated.View>
    </>
  );
}

function FogoDeArtificio({ luzes, brilho }: { luzes: [Opacidade, Opacidade]; brilho: Animated.Value }) {
  const fitas = useMemo(() => [...serpentina(4, 70, 40, 4, COR.ouro), ...serpentina(54, 112, 40, 4, COR.azul)], []);
  return (
    <>
      <View style={{ position: "absolute", left: 0, top: 0, width: 100, height: 130, opacity: 0.6 }}>
        <Estoiro cx={50} cy={38} raio={34} cores={[COR.ouro, COR.prata]} luzes={luzes} />
        <Estoiro cx={16} cy={100} raio={15} cores={[COR.azul, COR.prata]} luzes={luzes} />
        <Estoiro cx={84} cy={102} raio={17} cores={[COR.ouro, COR.azul]} luzes={luzes} />
        {fitas.map((p, i) => (
          <View
            key={i}
            style={{ position: "absolute", left: p.x - 3, top: p.y - 1.1, width: 6, height: 2.2, borderRadius: 1, backgroundColor: p.cor, transform: [{ rotate: `${p.angulo}deg` }] }}
          />
        ))}
      </View>
      {[
        [8, 8, 11, COR.ouro],
        [88, 14, 9, COR.prata],
        [30, 80, 8, COR.ouro],
        [70, 76, 10, COR.prata],
      ].map(([x, y, t, cor], i) => (
        <Animated.View key={i} style={{ position: "absolute", left: x as number, top: y as number, opacity: i % 2 ? brilho : brilho.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }) }}>
          <Text allowFontScaling={false} style={{ color: cor as string, fontSize: t as number, lineHeight: (t as number) + 2 }}>
            ✦
          </Text>
        </Animated.View>
      ))}
    </>
  );
}

/** A largura da árvore com presentes (a imagem tem 200 × 260) para uma dada altura. */
export function larguraDaArvore(altura: number): number {
  return (altura * IMAGENS.arvore.w) / IMAGENS.arvore.h;
}

/** E a altura da árvore que cabe numa dada largura. */
export function alturaDaArvoreQueCabe(largura: number): number {
  return (largura * IMAGENS.arvore.h) / IMAGENS.arvore.w;
}

/**
 * Ao lado do título do Início: no Natal a árvore com presentes (a imagem do
 * site: estrela dourada, bolas azuis e prateadas, luzes, presentes aos pés) com
 * o brilho da estrela a respirar; na passagem de ano o fogo de artifício e as
 * serpentinas (desenhados numa caixa de 100 × 130, escalada). `altura` é a da
 * árvore; quem a põe decide onde.
 */
export function ArvoreDaEpoca({ altura, escuro = false }: { altura: number; escuro?: boolean }) {
  const epoca = useEpocaFestiva();
  const menos = useMenosMovimento();
  const luzes = useDuasLuzes(menos || epoca !== "ano-novo", 1300);
  const brilho = usePiscar(menos, 1900);
  if (!epoca || altura <= 0) return null;
  if (epoca === "natal") {
    const largura = larguraDaArvore(altura);
    const d = largura * 0.26;
    return (
      <View pointerEvents="none" {...ESCONDIDO} style={{ width: largura, height: altura }}>
        {/* O brilho à volta da estrela (por trás da imagem, que fica nítida). */}
        <Animated.View
          style={{
            position: "absolute",
            left: largura * 0.5 - d / 2,
            top: altura * 0.08 - d / 2,
            width: d,
            height: d,
            borderRadius: d / 2,
            backgroundColor: "rgba(255,221,120,0.5)",
            opacity: brilho.interpolate({ inputRange: [0, 1], outputRange: escuro ? [0.1, 0.35] : [0.2, 0.75] }),
          }}
        />
        <Imagem imagem={IMAGENS.arvore} largura={largura} lugar={{ left: 0, top: 0 }} escuro={escuro} />
      </View>
    );
  }
  const k = altura / 130;
  return (
    <View pointerEvents="none" {...ESCONDIDO} style={{ width: 100 * k, height: altura }}>
      <View style={{ width: 100, height: 130, transform: [{ scale: k }], transformOrigin: "top left" }}>
        <FogoDeArtificio luzes={luzes} brilho={brilho} />
      </View>
    </View>
  );
}

/** Ao lado do título, só na passagem de ano: «Feliz 2027», com brilhos. Não muda a altura da linha. */
export function SinalDaEpoca({ altura = 36, escuro = false }: { altura?: number; escuro?: boolean }) {
  const epoca = useEpocaFestiva();
  const brilho = usePiscar(useMenosMovimento());
  if (epoca !== "ano-novo") return null;
  return (
    <View pointerEvents="none" {...ESCONDIDO} style={{ width: 56, height: altura, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: brilho }}>
        <Text allowFontScaling={false} style={{ color: COR.ouro, fontSize: 10 }}>
          ✦
        </Text>
      </Animated.View>
      <Animated.View style={{ position: "absolute", right: 0, bottom: 0, opacity: brilho.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }) }}>
        <Text allowFontScaling={false} style={{ color: escuro ? COR.prataClara : COR.prata, fontSize: 9 }}>
          ✦
        </Text>
      </Animated.View>
      <Text allowFontScaling={false} style={{ color: escuro ? "#CBD5E1" : "#5A6B78", fontSize: 10, lineHeight: 12, fontWeight: "700" }}>
        Feliz
      </Text>
      <Text
        allowFontScaling={false}
        style={{
          color: escuro ? "#F2C94C" : "#B07D12",
          fontSize: 18,
          lineHeight: 21,
          fontWeight: "900",
          textShadowColor: escuro ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.9)",
          textShadowRadius: 3,
        }}
      >
        {String(ANO_QUE_CHEGA)}
      </Text>
    </View>
  );
}
