import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Keyboard, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./Texto";
import { criarAvisosDoGuardado, depoisDeGravarComSucesso, type AvisoDoGuardado } from "../../../src/lib/depois-de-gravar";
import { CORES } from "../tema";

/**
 * «GUARDADO» — d155 (29-11-2026), o mesmo da CLYON Pro: depois de o site
 * dizer que ficou gravado, o teclado fecha, os dados relêem-se e aparece
 * «Guardado» numa faixa verde no fundo, que sai sozinha ao fim de 2,5 s. A
 * ordem e o texto vêm de `src/lib/depois-de-gravar.ts`. No Perfil o ecrã é o
 * próprio separador: não volta atrás (`voltar: false`).
 *
 * Só se chama quando a gravação correu bem: no erro, o ecrã fica e diz o erro.
 */
const avisos = criarAvisosDoGuardado();

export type ComoTerminar = {
  /** Relê o que a app mostra (a conta). Corre por trás, sem esperar. */
  reler?: () => Promise<unknown>;
  /** true num ecrã que se abriu por cima de outro; false no próprio separador. */
  voltar: boolean;
};

export function useGravouComSucesso(): (como: ComoTerminar) => void {
  return useCallback((como: ComoTerminar) => {
    depoisDeGravarComSucesso({
      fecharTeclado: () => Keyboard.dismiss(),
      reler: como.reler,
      mostrar: (texto, duraMs) => avisos.mostrar(texto, duraMs),
      voltar: como.voltar ? () => (router.canGoBack() ? router.back() : undefined) : undefined,
    });
  }, []);
}

/*
 * Por cima da barra de baixo dos separadores: 60 da barra + 20 do «Pedir» que
 * sobe dela (ALTURA_DA_BARRA e SUBIDA_DO_PEDIR em app/(app)/_layout.tsx) + folga.
 */
const POR_CIMA_DA_BARRA = 60 + 20 + 16;

/** A faixa verde no fundo. Vive na raiz (`_layout.tsx`), por cima de todos os ecrãs. */
export function FaixaDoGuardado() {
  const margens = useSafeAreaInsets();
  const [aviso, setAviso] = useState<AvisoDoGuardado | null>(null);
  const opacidade = useRef(new Animated.Value(0)).current;

  useEffect(() => avisos.ouvir(setAviso), []);

  useEffect(() => {
    if (!aviso) return;
    opacidade.setValue(0);
    Animated.timing(opacidade, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    AccessibilityInfo.announceForAccessibility(aviso.texto);
    const sair = setTimeout(() => {
      Animated.timing(opacidade, { toValue: 0, duration: 220, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setAviso((a) => (a === aviso ? null : a));
      });
    }, Math.max(0, aviso.duraMs - 220));
    return () => clearTimeout(sair);
  }, [aviso, opacidade]);

  if (!aviso) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[estilos.faixa, { bottom: margens.bottom + POR_CIMA_DA_BARRA, opacity: opacidade }]}
    >
      <Text style={estilos.texto}>{aviso.texto}</Text>
    </Animated.View>
  );
}

const estilos = StyleSheet.create({
  faixa: {
    position: "absolute",
    left: 16,
    right: 16,
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CORES.bom,
    elevation: 6,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  texto: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
});
