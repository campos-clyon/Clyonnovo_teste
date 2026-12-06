import { requireOptionalNativeModule } from "expo";
import * as SecureStore from "expo-secure-store";
import { Alert, Platform } from "react-native";
import type * as AutenticacaoLocal from "expo-local-authentication";
import {
  BOTAO_ACTIVAR,
  BOTAO_AGORA_NAO,
  explicacaoDaBiometria,
  PEDIDO_AO_ABRIR,
  PEDIDO_AO_ACTIVAR,
  perguntaDaBiometria,
  podePerguntar,
  tipoDeBiometria,
  type ResultadoDoDesbloqueio,
  type TipoDeBiometria,
} from "../../../src/lib/entrar-com-biometria";
import { activarNoCofre, adiarAPergunta, desbloquear, desligarNoCofre, lerEstadoDaBiometria } from "./sessao";

/**
 * ENTRAR COM A IMPRESSÃO DIGITAL OU O ROSTO — d231 (06-12-2026). O mesmo que
 * app-pro/src/lib/biometria.ts (o teste compara os dois).
 *
 * O MÓDULO NATIVO PODE NÃO ESTAR LÁ. O expo-local-authentication é nativo: só
 * existe nas builds feitas depois da d231. A `runtimeVersion` é a fingerprint,
 * que muda com um pacote nativo novo — por isso nenhuma actualização sem loja
 * com este código chega às builds antigas. Se, mesmo assim, este código correr
 * numa build sem o módulo, `autenticacaoLocal()` dá nulo e a app comporta-se
 * como antes (sem a pergunta, sem o interruptor): o pacote só se carrega
 * depois de confirmar que o módulo nativo existe.
 *
 * O PEDIDO DA IMPRESSÃO DIGITAL é o do cofre (expo-secure-store com
 * `requireAuthentication`): é ele que só entrega o token com a biometria,
 * ligado à chave do telemóvel. Um `authenticateAsync` à parte seria uma
 * segunda pergunta sem proteger nada. Sem recurso ao código do telemóvel: no
 * Android o cofre só aceita biometria forte; no iPhone, a do momento.
 */

let modulo: typeof AutenticacaoLocal | null | undefined;

function autenticacaoLocal(): typeof AutenticacaoLocal | null {
  if (modulo !== undefined) return modulo;
  modulo = null;
  if (Platform.OS === "web") return modulo;
  if (!requireOptionalNativeModule("ExpoLocalAuthentication")) return modulo;
  try {
    modulo = require("expo-local-authentication") as typeof AutenticacaoLocal;
  } catch {
    modulo = null;
  }
  return modulo;
}

/**
 * O telemóvel pode entrar com a biometria? Tem o sensor, tem uma impressão (ou
 * o rosto) registada, e o cofre aceita-a (no Android, só biometria forte —
 * alguns desbloqueios pela cara não chegam). Dá o tipo, para as frases.
 */
export async function biometriaDisponivel(): Promise<TipoDeBiometria | null> {
  const la = autenticacaoLocal();
  if (!la) return null;
  try {
    if (!(await la.hasHardwareAsync())) return null;
    if (!(await la.isEnrolledAsync())) return null;
    if (!SecureStore.canUseBiometricAuthentication()) return null;
    return tipoDeBiometria(await la.supportedAuthenticationTypesAsync()) ?? "digital";
  } catch {
    return null;
  }
}

/**
 * Ao abrir a app com a impressão digital activa. Se o telemóvel já não a tem
 * (apagou as impressões, por exemplo), desliga-se e conta como inválida.
 */
export async function abrirComBiometria(): Promise<ResultadoDoDesbloqueio> {
  if (!(await biometriaDisponivel())) {
    await desligarNoCofre();
    return "invalida";
  }
  return desbloquear(PEDIDO_AO_ABRIR);
}

/** O interruptor e o «Activar»: devolve se ficou activa. */
export async function activarBiometria(): Promise<boolean> {
  if (!(await biometriaDisponivel())) return false;
  return activarNoCofre(PEDIDO_AO_ACTIVAR);
}

export const desligarBiometria = desligarNoCofre;

/**
 * Depois de entrar (com o Google, o link do email ou a palavra-passe): se o telemóvel
 * tiver biometria e não tiver dito «Agora não» há menos de 30 dias, pergunta.
 */
export async function perguntarDepoisDeEntrar(): Promise<void> {
  const tipo = await biometriaDisponivel();
  if (!tipo) return;
  if (!podePerguntar(await lerEstadoDaBiometria(), new Date())) return;
  await new Promise<void>((fim) => {
    Alert.alert(
      perguntaDaBiometria(tipo),
      explicacaoDaBiometria(tipo),
      [
        { text: BOTAO_AGORA_NAO, style: "cancel", onPress: () => void adiarAPergunta().finally(fim) },
        { text: BOTAO_ACTIVAR, onPress: () => void activarBiometria().finally(fim) },
      ],
      // Tocar fora conta como «Agora não».
      { cancelable: true, onDismiss: () => void adiarAPergunta().finally(fim) },
    );
  });
}
