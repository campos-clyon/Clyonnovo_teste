import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Keyboard, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./Texto";
import { criarAvisosDoGuardado, depoisDeGravarComSucesso, type AvisoDoGuardado } from "../../../src/lib/depois-de-gravar";
import { ESPACO, LETRA, RAIO, useCores, useEscuro } from "../tema";

/**
 * «GUARDADO» — d155 (29-11-2026). Um só caminho para todos os ecrãs da conta
 * que gravam (Perfil, Serviços e raio, Preços das mudanças, Faturação, Conta
 * bancária, Palavra-passe, avisos no WhatsApp): depois de o site dizer que
 * ficou gravado, o teclado fecha, a conta relê-se, aparece «Guardado» numa
 * faixa verde no fundo (2,5 s) e o ecrã volta ao anterior. A ordem e o texto
 * vêm de `src/lib/depois-de-gravar.ts`, igual na app de cliente.
 *
 * Só se chama quando a gravação correu bem: no erro, o ecrã fica e o erro
 * aparece junto ao campo, como antes.
 */
const avisos = criarAvisosDoGuardado();

export type ComoTerminar = {
  /** O `depoisDeGravar` da Conta (relê o perfil e a carteira). */
  reler?: () => Promise<unknown>;
  /** true nos ecrãs que se abrem da Conta; false quando a gravação é na própria Conta. */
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

/** A faixa verde no fundo. Vive na raiz (`_layout.tsx`), para se ver depois de o ecrã fechar. */
export function FaixaDoGuardado() {
  const c = useCores();
  const escuro = useEscuro();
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
      style={[estilos.faixa, { bottom: margens.bottom + ESPACO.xl, backgroundColor: c.bom, opacity: opacidade }]}
    >
      <Text style={[estilos.texto, { color: escuro ? c.fundo : "#FFFFFF" }]}>{aviso.texto}</Text>
    </Animated.View>
  );
}

const estilos = StyleSheet.create({
  faixa: {
    position: "absolute",
    left: ESPACO.l,
    right: ESPACO.l,
    minHeight: 48,
    borderRadius: RAIO.l,
    paddingHorizontal: ESPACO.l,
    paddingVertical: ESPACO.m,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  texto: { fontSize: LETRA.normal, fontWeight: "700" },
});
