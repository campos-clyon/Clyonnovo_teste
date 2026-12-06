/**
 * ENTRAR COM A IMPRESSÃO DIGITAL OU O ROSTO — d231 (06-12-2026, dono).
 *
 * As duas apps (CLYON Pro e a de cliente) passam a abrir com o desbloqueio do
 * telemóvel. Depois de entrar a primeira vez, a app pergunta se quer; nas
 * vezes seguintes pede a impressão digital (ou o rosto) e só então usa a
 * sessão guardada.
 *
 * Aqui ficam só as regras e as frases, iguais nas duas apps (puro: sem
 * pacotes nem `process.env`, para a app o poder importar). O cofre, a
 * pergunta e o desbloqueio estão em `app-*\/src/lib/biometria.ts` e
 * `app-*\/src/lib/sessao.ts`.
 *
 * O que nunca se guarda: a palavra-passe. O que se guarda no cofre protegido
 * pela biometria é o token da sessão que a app já usava (30 dias, cortado pelo
 * site ao sair, ao mudar a palavra-passe ou em «sair de todos»). Se o site o
 * cortar, a impressão digital não serve de nada: o site responde 401 e a app
 * volta ao Entrar normal.
 */

/** O que o telemóvel tem: a impressão digital, o rosto, ou os dois (há Android com ambos). */
export type TipoDeBiometria = "digital" | "rosto" | "ambos";

/**
 * Os números do `AuthenticationType` do expo-local-authentication (1 = impressão
 * digital, 2 = reconhecimento facial, 3 = íris). Copiados aqui para este
 * ficheiro não importar o pacote; o teste compara-os com os do pacote.
 */
export const TIPOS_DO_TELEMOVEL = { digital: 1, rosto: 2, iris: 3 } as const;

/** O tipo a dizer ao utilizador, a partir da lista do telemóvel. A íris conta como rosto (é na cara). */
export function tipoDeBiometria(tipos: readonly number[]): TipoDeBiometria | null {
  const digital = tipos.includes(TIPOS_DO_TELEMOVEL.digital);
  const rosto = tipos.includes(TIPOS_DO_TELEMOVEL.rosto) || tipos.includes(TIPOS_DO_TELEMOVEL.iris);
  if (digital && rosto) return "ambos";
  if (digital) return "digital";
  if (rosto) return "rosto";
  return null;
}

const NOME: Record<TipoDeBiometria, string> = {
  digital: "a impressão digital",
  rosto: "o rosto",
  ambos: "a impressão digital ou o rosto",
};

export const nomeDaBiometria = (t: TipoDeBiometria): string => NOME[t];

/** A pergunta depois de entrar a primeira vez. */
export const perguntaDaBiometria = (t: TipoDeBiometria): string => `Entrar da próxima vez com ${NOME[t]}?`;

/** O texto por baixo da pergunta. */
export const explicacaoDaBiometria = (t: TipoDeBiometria): string =>
  `Da próxima vez que abrir a app, entra com ${NOME[t]} do telemóvel, sem escrever a palavra-passe. A palavra-passe nunca fica guardada no telemóvel.`;

/** O interruptor da Conta / do Perfil. */
export const rotuloDoInterruptor = (t: TipoDeBiometria): string => `Entrar com ${NOME[t]}`;

export const dicaDoInterruptor = (activa: boolean): string =>
  activa
    ? "Ao abrir a app, o telemóvel pede-a antes de entrar. Ao sair da conta, desliga-se."
    : "Ao abrir a app, entra sem escrever a palavra-passe.";

/** O que o telemóvel mostra quando pede a impressão digital. */
export const PEDIDO_AO_ABRIR = "Entrar na app";
export const PEDIDO_AO_ACTIVAR = "Confirme para ativar";
export const PEDIDO_AO_GUARDAR = "Confirme para continuar a entrar assim";

export const BOTAO_ACTIVAR = "Ativar";
export const BOTAO_AGORA_NAO = "Agora não";

/** O botão do Entrar quando a pessoa cancelou o pedido do telemóvel. */
export const botaoDeDesbloquear = (t: TipoDeBiometria): string => `Entrar com ${NOME[t]}`;

/** Quando o cofre já não abre: a biometria do telemóvel mudou (uma impressão nova, por exemplo). */
export const BIOMETRIA_MUDOU =
  "O desbloqueio do telemóvel mudou desde a última vez. Por segurança, entre com a palavra-passe e ative-o outra vez.";

/** O «Agora não» só volta a perguntar passados estes dias. */
export const DIAS_SEM_PERGUNTAR = 30;

/**
 * O token guardado no cofre renova-se quando tem mais de estes dias.
 *
 * Porquê não sempre: no Android, escrever no cofre protegido também pede a
 * impressão digital. A app renova a sessão sempre que abre (os 30 dias contam
 * de novo), mas o token novo fica só na memória; o do cofre só se troca de
 * dez em dez dias — uma segunda confirmação, no máximo, a cada dez dias. Quem
 * não abrir a app durante 20 dias seguidos volta a escrever a palavra-passe.
 */
export const DIAS_PARA_RENOVAR_O_COFRE = 10;

const DIA = 24 * 60 * 60 * 1000;

/** O que fica no telemóvel (fora do cofre protegido): nada de segredo, só o estado. */
export type EstadoDaBiometria = {
  activa: boolean;
  /** Quando o token do cofre foi lá posto (ISO). */
  guardadoEm: string | null;
  /** Depois de «Agora não»: não pergunta antes desta data (ISO). */
  agoraNaoAte: string | null;
};

export const SEM_BIOMETRIA: EstadoDaBiometria = { activa: false, guardadoEm: null, agoraNaoAte: null };

const dataOuNulo = (v: unknown): string | null =>
  typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null;

/** Lê o estado guardado; o que não se perceber conta como desligado. */
export function lerEstadoDaBiometria(texto: string | null | undefined): EstadoDaBiometria {
  if (!texto) return SEM_BIOMETRIA;
  try {
    const o = JSON.parse(texto) as Record<string, unknown>;
    if (!o || typeof o !== "object") return SEM_BIOMETRIA;
    const guardadoEm = dataOuNulo(o.guardadoEm);
    return {
      // Activa sem data do cofre não se percebe: desligada (leva ao Entrar normal).
      activa: o.activa === true && guardadoEm !== null,
      guardadoEm: o.activa === true ? guardadoEm : null,
      agoraNaoAte: dataOuNulo(o.agoraNaoAte),
    };
  } catch {
    return SEM_BIOMETRIA;
  }
}

/** Pode perguntar depois de entrar? Não se já está activa, nem antes de passarem os 30 dias do «Agora não». */
export function podePerguntar(e: EstadoDaBiometria, agora: Date): boolean {
  if (e.activa) return false;
  if (!e.agoraNaoAte) return true;
  return agora.getTime() >= Date.parse(e.agoraNaoAte);
}

/** O estado depois de «Agora não». */
export function depoisDeAgoraNao(e: EstadoDaBiometria, agora: Date): EstadoDaBiometria {
  return { ...e, activa: false, guardadoEm: null, agoraNaoAte: new Date(agora.getTime() + DIAS_SEM_PERGUNTAR * DIA).toISOString() };
}

/** O estado depois de activar (o token acabou de entrar no cofre). */
export function depoisDeActivar(agora: Date): EstadoDaBiometria {
  return { activa: true, guardadoEm: agora.toISOString(), agoraNaoAte: null };
}

/** O estado depois de desligar (pelo interruptor, ao sair, ou porque o cofre já não abre). Guarda o «Agora não». */
export function depoisDeDesligar(e: EstadoDaBiometria): EstadoDaBiometria {
  return { activa: false, guardadoEm: null, agoraNaoAte: e.agoraNaoAte };
}

/** O token do cofre já devia ser trocado pelo renovado? */
export function precisaDeRenovarOCofre(e: EstadoDaBiometria, agora: Date): boolean {
  if (!e.activa || !e.guardadoEm) return false;
  return agora.getTime() - Date.parse(e.guardadoEm) >= DIAS_PARA_RENOVAR_O_COFRE * DIA;
}

/**
 * O que aconteceu ao pedir a impressão digital ao abrir:
 * - `ok`: o cofre abriu e deu o token;
 * - `cancelado`: a pessoa cancelou ou falhou (o cofre fica; o Entrar mostra o botão para tentar outra vez);
 * - `invalida`: o cofre já não abre — a biometria do telemóvel mudou, ou o telemóvel deixou de a ter.
 *   Desliga-se e apaga-se; só a palavra-passe serve.
 */
export type ResultadoDoDesbloqueio = "ok" | "cancelado" | "invalida";

/**
 * Lê o resultado do cofre: `null` (o Android e o iPhone dão nulo quando a
 * chave foi invalidada por uma impressão nova) = inválida; um erro (cancelar,
 * falhar, bloqueado por tentativas) = cancelado; texto = ok.
 */
export function resultadoDoCofre(r: { valor: string | null } | { erro: true }): ResultadoDoDesbloqueio {
  if ("erro" in r) return "cancelado";
  return r.valor ? "ok" : "invalida";
}
