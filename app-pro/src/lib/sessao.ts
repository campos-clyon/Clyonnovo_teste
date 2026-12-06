import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  depoisDeActivar,
  depoisDeAgoraNao,
  depoisDeDesligar,
  lerEstadoDaBiometria as lerEstadoGuardado,
  PEDIDO_AO_GUARDAR,
  precisaDeRenovarOCofre,
  resultadoDoCofre,
  SEM_BIOMETRIA,
  type EstadoDaBiometria,
  type ResultadoDoDesbloqueio,
} from "../../../src/lib/entrar-com-biometria";

/**
 * O token da sessão, guardado no cofre do telemóvel (Keychain no iPhone,
 * Keystore no Android). É o mesmo token do painel no navegador — o site
 * assina-o e confirma-o; a app só o guarda e o manda no cabeçalho.
 *
 * No navegador (só para ver os ecrãs durante o desenvolvimento) não há cofre,
 * e usa-se o localStorage.
 *
 * ENTRAR COM A IMPRESSÃO DIGITAL — d231 (06-12-2026). Com ela activa, o token
 * sai do lugar de sempre e passa para um cofre que só abre com a biometria do
 * telemóvel (`requireAuthentication`, só neste aparelho e com ele
 * desbloqueado). Ao abrir a app, `desbloquear()` pede a impressão digital e
 * põe o token na memória; até lá, `lerToken()` dá nulo e nada sai com sessão.
 * A palavra-passe nunca se guarda. Se a biometria do telemóvel mudar, o
 * sistema invalida o cofre e só a palavra-passe serve. As regras e as frases
 * estão em src/lib/entrar-com-biometria.ts.
 */

const CHAVE = "clyon-pro-sessao";
/** O token, no cofre que só abre com a impressão digital. */
const CHAVE_DO_COFRE = "clyon-pro-sessao-biometria";
/** O estado (activa, desde quando, «Agora não»): sem segredo nenhum. */
const CHAVE_DO_ESTADO = "clyon-pro-biometria";

const opcoesDoCofre = (pedido: string): SecureStore.SecureStoreOptions => ({
  requireAuthentication: true,
  authenticationPrompt: pedido,
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
});

/** O token desta sessão, depois de lido ou guardado: o cofre protegido não se abre a cada pedido. */
let naMemoria: string | null = null;

export async function lerEstadoDaBiometria(): Promise<EstadoDaBiometria> {
  if (Platform.OS === "web") return SEM_BIOMETRIA;
  try {
    return lerEstadoGuardado(await SecureStore.getItemAsync(CHAVE_DO_ESTADO));
  } catch {
    return SEM_BIOMETRIA;
  }
}

async function gravarEstado(e: EstadoDaBiometria): Promise<void> {
  await SecureStore.setItemAsync(CHAVE_DO_ESTADO, JSON.stringify(e));
}

async function apagarOCofre(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(CHAVE_DO_COFRE, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  } catch {
    /* já não estava lá */
  }
}

export async function lerToken(): Promise<string | null> {
  if (naMemoria) return naMemoria;
  if (Platform.OS === "web") {
    try {
      return globalThis.localStorage?.getItem(CHAVE) ?? null;
    } catch {
      return null;
    }
  }
  // Com a impressão digital activa, só `desbloquear()` abre o cofre.
  if ((await lerEstadoDaBiometria()).activa) return null;
  naMemoria = await SecureStore.getItemAsync(CHAVE);
  return naMemoria;
}

/**
 * Guarda o token novo.
 *
 * Sem a impressão digital, no lugar de sempre. Com ela activa:
 * - `"renovacao"` (a renovação ao abrir): fica na memória e só vai ao cofre
 *   quando o do cofre tiver mais de 10 dias (no Android, escrever no cofre
 *   pede a impressão digital outra vez);
 * - `"ja"` (palavra-passe mudada, «sair de todos»: o token do cofre acabou de
 *   ser cortado pelo site): vai já ao cofre, com a impressão digital. Se a
 *   pessoa cancelar, fica só na memória: da próxima vez o site recusa o do
 *   cofre e a app pede a palavra-passe — nunca o guarda fora do cofre.
 */
export async function guardarToken(token: string, quando: "ja" | "renovacao" = "ja"): Promise<void> {
  naMemoria = token;
  if (Platform.OS === "web") {
    try {
      globalThis.localStorage?.setItem(CHAVE, token);
    } catch {
      /* sem armazenamento: a sessão dura até fechar o separador */
    }
    return;
  }
  const e = await lerEstadoDaBiometria();
  if (!e.activa) {
    await SecureStore.setItemAsync(CHAVE, token);
    return;
  }
  if (quando === "renovacao" && !precisaDeRenovarOCofre(e, new Date())) return;
  try {
    await SecureStore.setItemAsync(CHAVE_DO_COFRE, token, opcoesDoCofre(PEDIDO_AO_GUARDAR));
    await gravarEstado({ ...e, guardadoEm: new Date().toISOString() });
  } catch {
    /* cancelou: fica na memória (ver acima) */
  }
}

/** Sair: apaga o token, o do cofre também, e desliga a impressão digital (o «Agora não» fica). */
export async function esquecerToken(): Promise<void> {
  naMemoria = null;
  if (Platform.OS === "web") {
    try {
      globalThis.localStorage?.removeItem(CHAVE);
    } catch {
      /* nada a apagar */
    }
    return;
  }
  await SecureStore.deleteItemAsync(CHAVE);
  await apagarOCofre();
  const e = await lerEstadoDaBiometria();
  if (e.activa) await gravarEstado(depoisDeDesligar(e));
}

/* ------------------------------------------------------------------------ */
/* A impressão digital (d231)                                               */
/* ------------------------------------------------------------------------ */

/** Ao abrir a app com a impressão digital activa: pede-a e, se abrir, o token fica na memória. */
export async function desbloquear(pedido: string): Promise<ResultadoDoDesbloqueio> {
  let r: ResultadoDoDesbloqueio;
  try {
    const valor = await SecureStore.getItemAsync(CHAVE_DO_COFRE, opcoesDoCofre(pedido));
    r = resultadoDoCofre({ valor });
    if (r === "ok") naMemoria = valor;
  } catch {
    r = resultadoDoCofre({ erro: true });
  }
  if (r === "invalida") await desligarNoCofre();
  return r;
}

/**
 * Activa: o token desta sessão passa para o cofre protegido (no Android, o
 * telemóvel pede a impressão digital para o guardar) e sai do lugar de
 * sempre. Devolve se ficou activa.
 */
export async function activarNoCofre(pedido: string): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const token = await lerToken();
  if (!token) return false;
  try {
    await apagarOCofre();
    await SecureStore.setItemAsync(CHAVE_DO_COFRE, token, opcoesDoCofre(pedido));
  } catch {
    return false;
  }
  await gravarEstado(depoisDeActivar(new Date()));
  await SecureStore.deleteItemAsync(CHAVE);
  return true;
}

/**
 * Desliga sem sair: o token da memória volta ao lugar de sempre (se houver
 * sessão aberta) e o cofre apaga-se.
 */
export async function desligarNoCofre(): Promise<void> {
  if (Platform.OS === "web") return;
  const e = await lerEstadoDaBiometria();
  if (naMemoria) await SecureStore.setItemAsync(CHAVE, naMemoria);
  await apagarOCofre();
  await gravarEstado(depoisDeDesligar(e));
}

/** «Agora não»: só volta a perguntar daqui a 30 dias. */
export async function adiarAPergunta(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await gravarEstado(depoisDeAgoraNao(await lerEstadoDaBiometria(), new Date()));
  } catch {
    /* sem cofre: pergunta outra vez da próxima */
  }
}
