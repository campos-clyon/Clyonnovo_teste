import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, useWindowDimensions, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ANO_QUE_CHEGA, epocaFestiva, type EpocaFestiva } from "../../../src/lib/epoca-das-festas";
import { Text } from "./Texto";

/*
 * A DECORAÇÃO DA ÉPOCA — d173 (30-11-2026, pedido do dono). A mesma do site:
 * no Natal (até 28/12) neve, grinalda de pinheiro com bolas azuis e prateadas
 * e luzes, e a árvore com a estrela e os presentes ao lado do título do Início;
 * na passagem de ano (29/12 a 3/1) serpentinas, brilhos e «Feliz 2027»; a
 * partir de 4/1 nada. O calendário é o do site (src/lib/epoca-das-festas.ts), pelo
 * dia de Lisboa, e volta a ver-se sempre que a app regressa ao ecrã.
 *
 * Só com o que a app já tem (View, Animated): nada nativo de novo. Tudo
 * `pointerEvents="none"` e escondido do leitor de ecrã; com «reduzir
 * movimento» fica parado. ESTE FICHEIRO É IGUAL NAS DUAS APPS (o teste compara).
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

/** As luzes acendem e apagam devagar; com «reduzir movimento» ficam acesas. */
function usePiscar(menos: boolean): Animated.Value {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (menos) {
      v.setValue(1);
      return;
    }
    const ciclo = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    ciclo.start();
    return () => ciclo.stop();
  }, [menos, v]);
  return v;
}

const ESCONDIDO = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };

const COR = {
  pinho: ["#0B4A3F", "#12735E", "#2F9A79"],
  ouro: "#E9B949",
  luz: "#FFE39A",
  azul: "#00B4CC",
  marca: "#007A8C",
  prata: "#CBD5E1",
};

/* ── A grinalda discreta do topo de todos os ecrãs ──────────────────────── */

const PERIODO = 72;
const ALTURA_DA_GRINALDA = 11;

function curva(x: number) {
  const t = (((x % PERIODO) + PERIODO) % PERIODO) / PERIODO;
  return 4 * 4 * t * (1 - t); // desce 4 px a meio de cada laço
}

function RamoDeNatal({ largura, brilho }: { largura: number; brilho: Animated.Value }) {
  const agulhas = [];
  for (let x = 0, i = 0; x < largura + 4; x += 4, i++) {
    const y = 1 + curva(x);
    agulhas.push(
      <View
        key={`a${x}`}
        style={{ position: "absolute", left: x - 3, top: y, width: 7, height: 6, borderRadius: 3.5, backgroundColor: COR.pinho[i % 3] }}
      />,
    );
  }
  const enfeites = [];
  for (let x = PERIODO / 2, i = 0; x < largura; x += PERIODO, i++) {
    const y = 1 + curva(x);
    const cor = [COR.azul, COR.prata, COR.marca][i % 3];
    enfeites.push(
      <View key={`b${x}`} style={{ position: "absolute", left: x - 3.5, top: y + 2, width: 7, height: 7, borderRadius: 3.5, backgroundColor: cor }} />,
    );
    for (const [dx, par] of [[-PERIODO / 4, 0], [PERIODO / 4, 1]] as const) {
      const xl = x + dx;
      const opacidade = par ? brilho.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }) : brilho.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
      enfeites.push(
        <Animated.View
          key={`l${xl}`}
          style={{ position: "absolute", left: xl - 2, top: 1 + curva(xl) + 1.5, width: 4, height: 4, borderRadius: 2, backgroundColor: COR.luz, opacity: opacidade, shadowColor: COR.ouro, shadowOpacity: 0.9, shadowRadius: 3, shadowOffset: { width: 0, height: 0 } }}
        />,
      );
    }
  }
  return (
    <>
      {agulhas}
      {enfeites}
    </>
  );
}

function FioDeAnoNovo({ largura, brilho }: { largura: number; brilho: Animated.Value }) {
  const pecas = [];
  for (let x = 0; x < largura + 3; x += 3) {
    pecas.push(<View key={`f${x}`} style={{ position: "absolute", left: x, top: 2 + curva(x), width: 3, height: 1.5, backgroundColor: COR.prata }} />);
  }
  for (let x = PERIODO / 2, i = 0; x < largura; x += PERIODO, i++) {
    const cor = [COR.ouro, COR.azul, COR.prata][i % 3];
    pecas.push(
      <View
        key={`s${x}`}
        style={{ position: "absolute", left: x - 1.5, top: 3 + curva(x), width: 3, height: 7, borderRadius: 1, backgroundColor: cor, transform: [{ rotate: i % 2 ? "22deg" : "-22deg" }] }}
      />,
    );
    const xb = x + PERIODO / 4;
    pecas.push(
      <Animated.View key={`b${x}`} style={{ position: "absolute", left: xb - 5, top: curva(xb) - 2, opacity: brilho }}>
        <Text allowFontScaling={false} style={{ color: COR.ouro, fontSize: 9, lineHeight: 11 }}>
          ✦
        </Text>
      </Animated.View>,
    );
  }
  return <>{pecas}</>;
}

/** A grinalda fina por baixo da barra do telemóvel, em todos os ecrãs, por cima de tudo e sem tocar em nada. */
export function GrinaldaNoTopo() {
  const epoca = useEpocaFestiva();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const brilho = usePiscar(useMenosMovimento());
  if (!epoca) return null;
  return (
    <View pointerEvents="none" {...ESCONDIDO} style={{ position: "absolute", top, left: 0, right: 0, height: ALTURA_DA_GRINALDA, overflow: "hidden" }}>
      {epoca === "natal" ? <RamoDeNatal largura={width} brilho={brilho} /> : <FioDeAnoNovo largura={width} brilho={brilho} />}
    </View>
  );
}

/* ── A neve (ou as serpentinas) do Início ───────────────────────────────── */

function semente(n: number) {
  let s = n * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function Floco({ x, tam, dur, fase, alturaDoEcra, anoNovo, cor, menos }: { x: number; tam: number; dur: number; fase: number; alturaDoEcra: number; anoNovo: boolean; cor: string; menos: boolean }) {
  const v = useRef(new Animated.Value(fase)).current;
  useEffect(() => {
    if (menos) {
      v.setValue(fase);
      return;
    }
    let vivo = true;
    const volta = () =>
      Animated.loop(Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true })).start();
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
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [-20, alturaDoEcra + 20] });
  const translateX = v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 10, 0, -10, 0] });
  const rotate = v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "540deg"] });
  const estilo: ViewStyle = anoNovo
    ? { width: tam * 0.6, height: tam * 1.4, borderRadius: 1, backgroundColor: cor }
    : { width: tam, height: tam, borderRadius: tam / 2, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "rgba(0,150,180,0.45)" };
  return (
    <Animated.View
      style={[
        { position: "absolute", left: x, top: 0, opacity: anoNovo ? 0.85 : 0.9 },
        estilo,
        { transform: anoNovo ? [{ translateY }, { translateX }, { rotate }] : [{ translateY }, { translateX }] },
      ]}
    />
  );
}

/** Neve leve (ou serpentinas) por cima do Início — pouca, e nunca apanha um toque. */
export function NeveNoInicio() {
  const epoca = useEpocaFestiva();
  const menos = useMenosMovimento();
  const { width, height } = useWindowDimensions();
  const anoNovo = epoca === "ano-novo";
  const flocos = useMemo(() => {
    const r = semente(anoNovo ? 2027 : 1225);
    const cores = [COR.ouro, COR.prata, COR.azul];
    return Array.from({ length: anoNovo ? 10 : 14 }, (_, i) => ({
      x: r() * (width - 8),
      tam: anoNovo ? 5 + r() * 3 : 4 + r() * 4,
      dur: (anoNovo ? 15000 : 10000) + r() * 9000,
      fase: r(),
      cor: cores[i % 3],
    }));
  }, [anoNovo, width]);
  if (!epoca) return null;
  return (
    <View pointerEvents="none" {...ESCONDIDO} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }}>
      {flocos.map((f, i) => (
        <Floco key={i} {...f} alturaDoEcra={height} anoNovo={anoNovo} menos={menos} />
      ))}
    </View>
  );
}

/* ── A árvore com a estrela e os presentes, ao lado do título ───────────── */

function Triangulo({ base, altura, cor, topo }: { base: number; altura: number; cor: string; topo: number }) {
  return (
    <View
      style={{
        position: "absolute",
        top: topo,
        left: (30 - base) / 2,
        width: 0,
        height: 0,
        borderLeftWidth: base / 2,
        borderRightWidth: base / 2,
        borderBottomWidth: altura,
        borderLeftColor: "transparent",
        borderRightColor: "transparent",
        borderBottomColor: cor,
      }}
    />
  );
}

function Ponto({ x, y, d, cor }: { x: number; y: number; d: number; cor: string }) {
  return <View style={{ position: "absolute", left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: cor }} />;
}

function Presente({ x, y, w, h, cor, fita }: { x: number; y: number; w: number; h: number; cor: string; fita: string }) {
  return (
    <View style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 1, backgroundColor: cor }}>
      <View style={{ position: "absolute", left: w / 2 - 0.75, top: 0, width: 1.5, height: h, backgroundColor: fita }} />
      <View style={{ position: "absolute", left: 0, top: h * 0.35, width: w, height: 1.5, backgroundColor: fita }} />
    </View>
  );
}

/** A árvore, desenhada numa caixa de 36 × 40 e escalada para a altura pedida. */
function Arvore({ brilho }: { brilho: Animated.Value }) {
  const luz = brilho.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });
  return (
    <View style={{ width: 36, height: 40 }}>
      <View style={{ position: "absolute", left: 3, top: 0, width: 30, height: 40 }}>
        <View style={{ position: "absolute", left: 13, top: 30, width: 4, height: 5, backgroundColor: "#6B4A32" }} />
        <Triangulo base={30} altura={15} cor="#0B5244" topo={17} />
        <Triangulo base={23} altura={12} cor="#0F6653" topo={10} />
        <Triangulo base={15} altura={9} cor="#14806A" topo={4} />
        <Ponto x={12} y={14} d={2.6} cor={COR.azul} />
        <Ponto x={18} y={11} d={2.2} cor={COR.prata} />
        <Ponto x={10} y={21} d={3} cor={COR.prata} />
        <Ponto x={19} y={20} d={3} cor={COR.azul} />
        <Ponto x={7} y={29} d={3.2} cor={COR.marca} />
        <Ponto x={15} y={28} d={3.2} cor={COR.prata} />
        <Ponto x={23} y={27} d={3.2} cor={COR.azul} />
        <Animated.View style={{ position: "absolute", left: 0, top: 0, width: 30, height: 34, opacity: luz }}>
          <Ponto x={15} y={16} d={1.8} cor={COR.luz} />
          <Ponto x={6} y={24} d={1.8} cor={COR.luz} />
          <Ponto x={24} y={22} d={1.8} cor={COR.luz} />
          <Ponto x={11} y={31} d={1.8} cor={COR.luz} />
          <Ponto x={20} y={31} d={1.8} cor={COR.luz} />
        </Animated.View>
        <Text allowFontScaling={false} style={{ position: "absolute", left: 9, top: -1, width: 12, textAlign: "center", color: COR.ouro, fontSize: 10, lineHeight: 12 }}>
          ★
        </Text>
      </View>
      <Presente x={23} y={31} w={10} h={9} cor={COR.azul} fita="#F1F5F9" />
      <Presente x={1} y={33} w={9} h={7} cor={COR.prata} fita={COR.marca} />
      <Presente x={31} y={35} w={5} h={5} cor={COR.marca} fita={COR.prata} />
    </View>
  );
}

function FelizAnoNovo({ brilho }: { brilho: Animated.Value }) {
  return (
    <View style={{ width: 44, height: 40, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{ position: "absolute", left: 0, top: 2, opacity: brilho }}>
        <Text allowFontScaling={false} style={{ color: COR.ouro, fontSize: 9 }}>
          ✦
        </Text>
      </Animated.View>
      <Animated.View style={{ position: "absolute", right: 0, bottom: 2, opacity: brilho.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }) }}>
        <Text allowFontScaling={false} style={{ color: COR.prata, fontSize: 8 }}>
          ✦
        </Text>
      </Animated.View>
      <Text allowFontScaling={false} style={{ color: "#64748B", fontSize: 9, lineHeight: 11, fontWeight: "700" }}>
        Feliz
      </Text>
      <Text allowFontScaling={false} style={{ color: "#C9971C", fontSize: 15, lineHeight: 18, fontWeight: "900" }}>
        {String(ANO_QUE_CHEGA)}
      </Text>
    </View>
  );
}

/** Ao lado do título do Início: a árvore no Natal, «Feliz 2027» na passagem de ano. Não muda a altura da linha. */
export function ArvoreDaEpoca({ altura = 36 }: { altura?: number }) {
  const epoca = useEpocaFestiva();
  const brilho = usePiscar(useMenosMovimento());
  if (!epoca) return null;
  const k = altura / 40;
  return (
    <View pointerEvents="none" {...ESCONDIDO} style={{ width: (epoca === "natal" ? 36 : 44) * k, height: altura }}>
      <View style={{ transform: [{ scale: k }], transformOrigin: "top left" }}>
        {epoca === "natal" ? <Arvore brilho={brilho} /> : <FelizAnoNovo brilho={brilho} />}
      </View>
    </View>
  );
}
