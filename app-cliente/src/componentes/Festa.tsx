import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, useWindowDimensions, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ANO_QUE_CHEGA, epocaFestiva, type EpocaFestiva } from "../../../src/lib/epoca-das-festas";
import { Text } from "./Texto";

/*
 * A DECORAÇÃO DA ÉPOCA — d173 (30-11-2026) e d173b (01-12-2026, «quero mais
 * decoração», pedido do dono). O calendário é o do site
 * (src/lib/epoca-das-festas.ts), pelo dia de Lisboa, e volta a ver-se sempre
 * que a app regressa ao ecrã:
 *  - Natal (até 28/12): grinaldas de pinheiro cheias nos dois cantos de cima de
 *    todos os ecrãs, com bolas azuis e prateadas e um cordão de luzes; no
 *    Início, o topo em azul-claro de inverno com neve acumulada na base, a
 *    árvore grande atrás do título (estrela dourada, bolas, luzes, presentes) e
 *    muitos flocos a cair.
 *  - Passagem de ano (29/12 a 3/1): a mesma presença com festões prateados e
 *    dourados, fogo de artifício, serpentinas, confetes e «Feliz 2027».
 *  - A partir de 4/1: nada.
 *
 * Só View, Text e Animated (nada nativo de novo: chega por atualização). Tudo
 * `pointerEvents="none"` e escondido do leitor de ecrã; as animações correm no
 * motor nativo (useNativeDriver) e, com «reduzir movimento», fica tudo parado e
 * aceso. As grinaldas ficam por baixo da barra do telemóvel e rasas por cima do
 * «voltar» e dos botões do topo. ESTE FICHEIRO É IGUAL NAS DUAS APPS (o teste
 * compara).
 */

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

/** Os ramos de pinheiro (do mais escuro ao mais claro) e as pontas novas. */
const PINHO = {
  claro: ["#0B4A3F", "#0E5C4C", "#137260", "#1C8A70"],
  escuro: ["#11594A", "#167060", "#1D8872", "#2BA286"],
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

/** As grinaldas nos dois cantos de cima, em todos os ecrãs, por cima de tudo e sem tocar em nada. */
export function GrinaldaNoTopo({ escuro = false }: { escuro?: boolean }) {
  const epoca = useEpocaFestiva();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const luzes = useDuasLuzes(useMenosMovimento());
  const comprimento = Math.round(Math.min(200, Math.max(120, width * 0.4)));
  const ramos = useMemo(() => {
    if (!epoca) return null;
    const natal = epoca === "natal";
    const paleta = natal ? PINHO[escuro ? "escuro" : "claro"] : FESTAO;
    const bolas = natal ? [COR.azul, COR.prata, COR.marca] : [COR.ouro, COR.prata, COR.azul];
    return [desenharRamo(comprimento, paleta, natal, bolas, 7), desenharRamo(comprimento, paleta, natal, [...bolas].reverse(), 11)];
  }, [epoca, escuro, comprimento]);
  if (!epoca || !ramos) return null;
  return (
    <View pointerEvents="none" {...ESCONDIDO} style={{ position: "absolute", top, left: 0, right: 0, height: ALTURA_DA_GRINALDA, overflow: "hidden" }}>
      <RamoDoCanto ramo={ramos[0]} comprimento={comprimento} direita={false} luzes={luzes} />
      <RamoDoCanto ramo={ramos[1]} comprimento={comprimento} direita luzes={luzes} />
    </View>
  );
}

/* ── O topo do Início: céu de inverno e neve acumulada ──────────────────── */

/** A faixa de neve que o Início ganha por baixo do topo, na época (onde assentam os presentes). */
export const ALTURA_DA_NEVE = 34;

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
  const luzes = useDuasLuzes(useMenosMovimento(), 1500);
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
    // Os ramos dos cantos de baixo, na neve: galhos a subir de cada canto, sem passar da faixa da neve.
    const natal = epoca === "natal";
    const paleta = natal ? PINHO[escuro ? "escuro" : "claro"] : FESTAO;
    const ramos: Agulha[] = [];
    const luzesDosRamos: [Ponto[], Ponto[]] = [[], []];
    const bolas: Ponto[] = [];
    const topoDaNeve = altura - ALTURA_DA_NEVE - 2;
    for (const direita of [false, true]) {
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

/** Os quatro andares da árvore, numa caixa de 100 × 130: bico, base e altura. */
const ANDARES = [
  { bico: 15, base: 36, alto: 24 },
  { bico: 27, base: 54, alto: 28 },
  { bico: 42, base: 72, alto: 32 },
  { bico: 59, base: 92, alto: 38 },
];

/** Meia largura da árvore à altura y (0 fora dela). */
function meiaLargura(y: number): number {
  let m = 0;
  for (const a of ANDARES) if (y >= a.bico && y <= a.bico + a.alto) m = Math.max(m, ((y - a.bico) / a.alto) * (a.base / 2));
  return m;
}

function Andar({ bico, base, alto, cor, sombra }: { bico: number; base: number; alto: number; cor: string; sombra: string }) {
  const recortes = [];
  for (let x = 50 - base / 2 + 4.5; x <= 50 + base / 2 - 4.5; x += 8) recortes.push(<Bolinha key={x} x={x} y={bico + alto - 2} d={9} cor={cor} />);
  return (
    <>
      <View
        style={{
          position: "absolute",
          left: 50 - base / 2,
          top: bico,
          width: 0,
          height: 0,
          borderLeftWidth: base / 2,
          borderRightWidth: base / 2,
          borderBottomWidth: alto,
          borderLeftColor: "transparent",
          borderRightColor: "transparent",
          borderBottomColor: cor,
        }}
      />
      {recortes}
      {/* O lado de lá, um pouco mais escuro. */}
      <View
        style={{
          position: "absolute",
          left: 50,
          top: bico,
          width: 0,
          height: 0,
          borderRightWidth: base / 2,
          borderBottomWidth: alto,
          borderRightColor: "transparent",
          borderBottomColor: sombra,
        }}
      />
    </>
  );
}

function Presente({ x, y, w, h, cor, fita }: { x: number; y: number; w: number; h: number; cor: string; fita: string }) {
  return (
    <>
      <View style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 1.5, backgroundColor: cor }}>
        <View style={{ position: "absolute", left: 0, top: 0, width: w, height: 3, backgroundColor: "rgba(0,0,0,0.12)" }} />
        <View style={{ position: "absolute", left: w / 2 - 1.2, top: 0, width: 2.4, height: h, backgroundColor: fita }} />
        <View style={{ position: "absolute", left: 0, top: h * 0.42, width: w, height: 2.4, backgroundColor: fita }} />
      </View>
      {/* O laço: duas argolas e o nó. */}
      <View style={{ position: "absolute", left: x + w / 2 - 6.5, top: y - 4.5, width: 6, height: 5, borderRadius: 3, borderWidth: 1.5, borderColor: fita }} />
      <View style={{ position: "absolute", left: x + w / 2 + 0.5, top: y - 4.5, width: 6, height: 5, borderRadius: 3, borderWidth: 1.5, borderColor: fita }} />
      <Bolinha x={x + w / 2} y={y - 0.5} d={3} cor={fita} />
    </>
  );
}

const BOLAS_DA_ARVORE: Ponto[] = [
  { x: 44, y: 31, d: 4.5, cor: COR.azul },
  { x: 57, y: 35, d: 4, cor: COR.prata },
  { x: 36, y: 49, d: 5, cor: COR.prata },
  { x: 52, y: 51, d: 5.5, cor: COR.azul },
  { x: 66, y: 47, d: 4.5, cor: COR.marca },
  { x: 25, y: 68, d: 5.5, cor: COR.azul },
  { x: 43, y: 69, d: 5, cor: COR.marca },
  { x: 60, y: 66, d: 6, cor: COR.prata },
  { x: 76, y: 69, d: 5, cor: COR.azul },
  { x: 17, y: 91, d: 6, cor: COR.prata },
  { x: 35, y: 89, d: 6.5, cor: COR.azul },
  { x: 53, y: 86, d: 6, cor: COR.prata },
  { x: 70, y: 89, d: 6.5, cor: COR.marca },
  { x: 85, y: 93, d: 5, cor: COR.branco },
];

function Arvore({ escuro, luzes, brilho }: { escuro: boolean; luzes: [Opacidade, Opacidade]; brilho: Animated.Value }) {
  const desenho = useMemo(() => {
    const r = semente(25);
    // O festão de contas prateadas, aos laços, por dentro da árvore.
    const contas: Ponto[] = [];
    for (const [x0, y0, x1, y1] of [
      [34, 35, 64, 31],
      [26, 54, 76, 47],
      [16, 76, 84, 68],
      [8, 96, 92, 89],
    ]) {
      for (let t = 0; t <= 1; t += 0.045) {
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t + 3.5 * Math.sin(Math.PI * t);
        if (Math.abs(x - 50) < meiaLargura(y) - 2) contas.push({ x, y, d: 1.9, cor: COR.prataClara });
      }
    }
    const pontos: [Ponto[], Ponto[]] = [[], []];
    for (let i = 0; pontos[0].length + pontos[1].length < 22 && i < 400; i++) {
      const y = 20 + r() * 76;
      const x = 50 + (r() * 2 - 1) * (meiaLargura(y) - 3);
      if (meiaLargura(y) < 5) continue;
      pontos[(pontos[0].length + pontos[1].length) % 2].push({ x, y, d: 2.6, cor: r() < 0.6 ? COR.luz : COR.luzBranca });
    }
    const neve: Ponto[] = [];
    for (const a of ANDARES) for (let i = 0; i < 4; i++) neve.push({ x: 50 + (r() * 2 - 1) * (a.base / 2 - 6), y: a.bico + a.alto - 4.5, d: 2.6 + r() * 1.4, cor: COR.branco });
    // As pontas dos ramos: agulhas a cair para fora na base e nos lados de cada andar, algumas com geada.
    const galhos: Agulha[] = [];
    const tons = escuro ? ["#2FB592", "#22917A", "#1B7E69"] : ["#1C8C72", "#127A61", "#0E5C4C"];
    for (const a of ANDARES) {
      for (let x = 50 - a.base / 2 + 3; x <= 50 + a.base / 2 - 3; x += 3.6) {
        const an = (x < 50 ? 112 : 68) + (r() - 0.5) * 30;
        galhos.push({ x, y: a.bico + a.alto + 1, c: 7, a: an, cor: r() < 0.3 ? GEADA : tons[Math.floor(r() * 3)] });
      }
      for (let t = 0.25; t <= 0.95; t += 0.14) {
        for (const lado of [-1, 1]) {
          const an = lado < 0 ? 150 + (r() - 0.5) * 20 : 30 + (r() - 0.5) * 20;
          galhos.push({ x: 50 + lado * (t * a.base) / 2, y: a.bico + t * a.alto, c: 6.5, a: an, cor: r() < 0.3 ? GEADA : tons[Math.floor(r() * 3)] });
        }
      }
    }
    return { contas, pontos, neve, galhos };
  }, [escuro]);
  const verdes = escuro ? ["#2AA387", "#22917A", "#1B7E69", "#146B59"] : ["#1C8C72", "#16795F", "#116650", "#0C5543"];
  const halo = brilho.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.9] });
  return (
    <>
      {/* O pinheiro, ligeiramente transparente: o título lê-se sempre por cima. */}
      <View style={{ position: "absolute", left: 0, top: 0, width: 100, height: 130, opacity: escuro ? 0.6 : 0.52 }}>
        <View style={{ position: "absolute", left: 45, top: 95, width: 10, height: 14, backgroundColor: escuro ? "#7A5638" : "#6B4A32" }} />
        {ANDARES.map((a, i) => (
          <Andar key={i} {...a} cor={verdes[i]} sombra="rgba(0,30,25,0.14)" />
        ))}
        <Agulhas lista={desenho.galhos} />
        {desenho.neve.map((p, i) => (
          <Bolinha key={i} {...p} opacidade={0.9} />
        ))}
      </View>
      <View style={{ position: "absolute", left: 0, top: 0, width: 100, height: 130, opacity: escuro ? 0.92 : 0.86 }}>
        {desenho.contas.map((p, i) => (
          <Bolinha key={i} {...p} />
        ))}
        {BOLAS_DA_ARVORE.map((b, i) => (
          <Bola key={i} {...b} />
        ))}
      </View>
      <Luzes pontos={desenho.pontos[0]} opacidade={luzes[0]} />
      <Luzes pontos={desenho.pontos[1]} opacidade={luzes[1]} />
      {/* A estrela dourada, com o brilho a respirar. */}
      <Animated.View style={{ position: "absolute", left: 37, top: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: "rgba(255,221,120,0.5)", opacity: halo }} />
      <Text allowFontScaling={false} style={{ position: "absolute", left: 36, top: -3, width: 28, textAlign: "center", color: COR.ouro, fontSize: 24, lineHeight: 28 }}>
        ★
      </Text>
      <Presente x={8} y={111} w={24} h={19} cor={COR.azul} fita={COR.prataClara} />
      <Presente x={31} y={118} w={18} h={12} cor={COR.prata} fita={COR.marca} />
      <Presente x={57} y={107} w={23} h={23} cor={COR.marca} fita={COR.prataClara} />
      <Presente x={79} y={117} w={16} h={13} cor="#E8F7FB" fita={COR.azul} />
    </>
  );
}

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

/**
 * Atrás do título do Início: no Natal a árvore grande (estrela, bolas, luzes e
 * presentes aos pés), na passagem de ano o fogo de artifício e as serpentinas.
 * Desenhada numa caixa de 100 × 130 e escalada para `altura`; quem a põe decide
 * onde (fica por trás do que vier a seguir).
 */
export function ArvoreDaEpoca({ altura, escuro = false }: { altura: number; escuro?: boolean }) {
  const epoca = useEpocaFestiva();
  const menos = useMenosMovimento();
  const luzes = useDuasLuzes(menos, 1300);
  const brilho = usePiscar(menos, 1900);
  if (!epoca || altura <= 0) return null;
  const k = altura / 130;
  return (
    <View pointerEvents="none" {...ESCONDIDO} style={{ width: 100 * k, height: altura }}>
      <View style={{ width: 100, height: 130, transform: [{ scale: k }], transformOrigin: "top left" }}>
        {epoca === "natal" ? <Arvore escuro={escuro} luzes={luzes} brilho={brilho} /> : <FogoDeArtificio luzes={luzes} brilho={brilho} />}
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
