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
 * O COFRE DO TELEMÓVEL (Keychain no iPhone, Keystore no Android).
 *
 * - O token da sessão do cliente: o site assina-o (`POST /api/cliente/entrar`)
 *   e confirma-o; a app só o guarda e o manda no cabeçalho.
 * - O email e a forma de entrar, para a app dizer com que conta se entrou (a
 *   renovação da sessão só devolve o token).
 * - O token dos avisos que o site guardou (R6), para o tirar ao sair.
 * - O código do aparelho (`codigo-do-aparelho.ts`).
 *
 * No navegador (só para ver os ecrãs durante o desenvolvimento) não há cofre,
 * e usa-se o localStorage.
 *
 * ENTRAR COM A IMPRESSÃO DIGITAL — d231 (06-12-2026), como na CLYON Pro. Com
 * ela activa, o token sai do lugar de sempre para um cofre que só abre com a
 * biometria do telemóvel (`requireAuthentication`, só neste aparelho e com
 * ele desbloqueado). Ao abrir a app, `desbloquear()` pede-a e põe o token na
 * memória; até lá, `lerToken()` dá nulo e a app fica como sem conta. A
 * palavra-passe nunca se guarda. As regras estão em
 * src/lib/entrar-com-biometria.ts.
 */

/** A morada da barra de cima (morada-do-cliente.ts): apaga-se ao sair. */
export const CHAVE_DA_MORADA = "clyon-cliente-morada";
const TOKEN = "clyon-cliente-sessao";
const EMAIL = "clyon-cliente-email";
const ENTRADA = "clyon-cliente-entrada";
const AVISOS = "clyon-cliente-aviso";

export async function lerDoCofre(chave: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return globalThis.localStorage?.getItem(chave) ?? null;
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(chave);
  } catch {
    return null;
  }
}

export async function guardarNoCofre(chave: string, valor: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      globalThis.localStorage?.setItem(chave, valor);
    } catch {
      /* sem armazenamento: dura até fechar o separador */
    }
    return;
  }
  await SecureStore.setItemAsync(chave, valor);
}

export async function apagarDoCofre(chave: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      globalThis.localStorage?.removeItem(chave);
    } catch {
      /* nada a apagar */
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(chave);
  } catch {
    /* já não estava lá */
  }
}

/** O token no cofre que só abre com a impressão digital. */
const TOKEN_DO_COFRE = "clyon-cliente-sessao-biometria";
/** O estado da impressão digital (activa, desde quando, «Agora não»): sem segredo. */
const ESTADO_DA_BIOMETRIA = "clyon-cliente-biometria";

const opcoesDoCofre = (pedido: string): SecureStore.SecureStoreOptions => ({
  requireAuthentication: true,
  authenticationPrompt: pedido,
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
});

/** O token desta sessão, depois de lido ou guardado: o cofre protegido não se abre a cada pedido. */
let naMemoria: string | null = null;

export async function lerEstadoDaBiometria(): Promise<EstadoDaBiometria> {
  if (Platform.OS === "web") return SEM_BIOMETRIA;
  return lerEstadoGuardado(await lerDoCofre(ESTADO_DA_BIOMETRIA));
}

const gravarEstado = (e: EstadoDaBiometria) => guardarNoCofre(ESTADO_DA_BIOMETRIA, JSON.stringify(e));

async function apagarOCofreDaBiometria(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await SecureStore.deleteItemAsync(TOKEN_DO_COFRE, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  } catch {
    /* já não estava lá */
  }
}

export async function lerToken(): Promise<string | null> {
  if (naMemoria) return naMemoria;
  // Com a impressão digital activa, só `desbloquear()` abre o cofre.
  if ((await lerEstadoDaBiometria()).activa) return null;
  naMemoria = await lerDoCofre(TOKEN);
  return naMemoria;
}

/**
 * Guarda o token novo. Com a impressão digital activa: `"renovacao"` (ao
 * abrir) fica na memória e só vai ao cofre de 10 em 10 dias (no Android,
 * escrever no cofre pede a impressão digital); `"ja"` (palavra-passe mudada:
 * o do cofre foi cortado) vai já, com a impressão digital — se cancelar, fica
 * só na memória e nunca fora do cofre.
 */
export async function guardarToken(token: string, quando: "ja" | "renovacao" = "ja"): Promise<void> {
  naMemoria = token;
  const e = await lerEstadoDaBiometria();
  if (!e.activa) {
    await guardarNoCofre(TOKEN, token);
    return;
  }
  if (quando === "renovacao" && !precisaDeRenovarOCofre(e, new Date())) return;
  try {
    await SecureStore.setItemAsync(TOKEN_DO_COFRE, token, opcoesDoCofre(PEDIDO_AO_GUARDAR));
    await gravarEstado({ ...e, guardadoEm: new Date().toISOString() });
  } catch {
    /* cancelou: fica na memória */
  }
}

/** Ao abrir a app com a impressão digital activa: pede-a e, se abrir, o token fica na memória. */
export async function desbloquear(pedido: string): Promise<ResultadoDoDesbloqueio> {
  let r: ResultadoDoDesbloqueio;
  try {
    const valor = await SecureStore.getItemAsync(TOKEN_DO_COFRE, opcoesDoCofre(pedido));
    r = resultadoDoCofre({ valor });
    if (r === "ok") naMemoria = valor;
  } catch {
    r = resultadoDoCofre({ erro: true });
  }
  if (r === "invalida") await desligarNoCofre();
  return r;
}

/** Activa: o token desta sessão passa para o cofre protegido e sai do lugar de sempre. Devolve se ficou activa. */
export async function activarNoCofre(pedido: string): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const token = await lerToken();
  if (!token) return false;
  try {
    await apagarOCofreDaBiometria();
    await SecureStore.setItemAsync(TOKEN_DO_COFRE, token, opcoesDoCofre(pedido));
  } catch {
    return false;
  }
  await gravarEstado(depoisDeActivar(new Date()));
  await apagarDoCofre(TOKEN);
  return true;
}

/** Desliga sem sair: o token da memória volta ao lugar de sempre (se houver sessão aberta) e o cofre apaga-se. */
export async function desligarNoCofre(): Promise<void> {
  if (Platform.OS === "web") return;
  const e = await lerEstadoDaBiometria();
  if (naMemoria) await guardarNoCofre(TOKEN, naMemoria);
  await apagarOCofreDaBiometria();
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

export const lerEmail = () => lerDoCofre(EMAIL);
export const guardarEmail = (email: string) => guardarNoCofre(EMAIL, email);
export const lerEntrada = () => lerDoCofre(ENTRADA);
export const guardarEntrada = (entrada: string) => guardarNoCofre(ENTRADA, entrada);
export const lerTokenDosAvisos = () => lerDoCofre(AVISOS);
export const guardarTokenDosAvisos = (token: string) => guardarNoCofre(AVISOS, token);
export const esquecerTokenDosAvisos = () => apagarDoCofre(AVISOS);

/** Sair: apaga a sessão, o cofre da impressão digital também, e desliga-a (o «Agora não» fica). */
export async function esquecerSessao(): Promise<void> {
  naMemoria = null;
  await apagarDoCofre(TOKEN);
  await apagarOCofreDaBiometria();
  const e = await lerEstadoDaBiometria();
  if (e.activa) await gravarEstado(depoisDeDesligar(e));
  await apagarDoCofre(EMAIL);
  await apagarDoCofre(ENTRADA);
  await apagarDoCofre(AVISOS);
  await apagarDoCofre(CHAVE_DA_MORADA);
}
