import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Texto";
import { ESPACO, LETRA, useCores } from "../tema";

/**
 * d217 (04-12-2026): UMA LINHA, E O RESTO SÓ SE ELE QUISER. O ecrã da
 * negociação tinha parágrafos a mais por cima do campo; os que são consulta
 * (a conta do custo, os itens a mais, porque não há mensagens) ficam
 * recolhidos por omissão, com o título numa linha.
 */
export function Recolhido({ titulo, children, inicial = false }: { titulo: string; children: ReactNode; inicial?: boolean }) {
  const c = useCores();
  const [aberto, setAberto] = useState(inicial);
  return (
    <View style={{ gap: ESPACO.xs }}>
      <Pressable
        onPress={() => setAberto((a) => !a)}
        accessibilityRole="button"
        accessibilityState={{ expanded: aberto }}
        hitSlop={6}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 4, opacity: pressed ? 0.6 : 1 })}
      >
        <Text style={{ color: c.marca, fontWeight: "700", fontSize: LETRA.pequena + 1 }}>{titulo}</Text>
        <Ionicons name={aberto ? "chevron-down" : "chevron-forward"} size={14} color={c.marca} />
      </Pressable>
      {aberto ? children : null}
    </View>
  );
}
