import { useEffect, useRef, useState } from "react";
import { Pressable } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Text } from "./Texto";
import { LETRA, useCores } from "../tema";

/**
 * «COPIAR» A REFERÊNCIA DO PAGAR — d43 (02-12-2026). Um toque põe a referência
 * Multibanco na área de transferência (só os algarismos, sem espaços), para
 * colar no homebanking. Precisa do módulo nativo `expo-clipboard`, por isso
 * entra na build nativa seguinte; até lá a referência continua selecionável.
 */
export function CopiarReferencia({ referencia }: { referencia: string | null | undefined }) {
  const c = useCores();
  const [copiada, setCopiada] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (relogio.current) clearTimeout(relogio.current);
  }, []);
  const numero = (referencia ?? "").replace(/\s+/g, "");
  if (!numero) return null;
  async function copiar() {
    try {
      await Clipboard.setStringAsync(numero);
      setCopiada(true);
      setFalhou(false);
    } catch {
      setFalhou(true);
      setCopiada(false);
    }
    if (relogio.current) clearTimeout(relogio.current);
    relogio.current = setTimeout(() => {
      setCopiada(false);
      setFalhou(false);
    }, 2500);
  }
  return (
    <Pressable onPress={() => void copiar()} accessibilityRole="button" accessibilityLabel="Copiar a referência" hitSlop={8} style={{ alignSelf: "flex-start", paddingVertical: 4 }}>
      <Text style={{ color: falhou ? c.mau : c.marca, fontWeight: "700", fontSize: LETRA.pequena + 1 }}>
        {falhou ? "Não foi possível copiar — toque na referência e mantenha" : copiada ? "Referência copiada" : "Copiar a referência"}
      </Text>
    </Pressable>
  );
}
