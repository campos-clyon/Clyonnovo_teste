import { useCallback, useSyncExternalStore } from "react";
import type { Leitura } from "../../../src/lib/leituras-guardadas";
import { leituras } from "../lib/leituras";

/**
 * A ÚLTIMA LEITURA DE UMA CHAVE, E O ECRÃ MUDA QUANDO ELA MUDA — d153.
 * Todos os ecrãs que pedem a mesma chave vêem o mesmo valor no mesmo instante.
 */
export function useLeitura<T>(chave: string): Leitura<T> | null {
  const ouvir = useCallback((f: () => void) => leituras.ouvir(chave, f), [chave]);
  const ler = useCallback(() => leituras.ultima<T>(chave), [chave]);
  return useSyncExternalStore(ouvir, ler, ler);
}
