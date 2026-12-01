/**
 * Utilitário para leitura/escrita consistente das credenciais do colaborador.
 *
 * A leitura tenta localStorage primeiro; se não encontrar, tenta
 * sessionStorage — sessões antigas ficaram gravadas nos dois sítios.
 *
 * Isto guarda o nome e o id para o painel mostrar quem está a trabalhar. Quem
 * decide se a pessoa entra é o cookie httpOnly que o middleware verifica; o
 * que está aqui é comodidade, não é tranca.
 */

const KEYS = {
  token: "colaborador_token",
  nome: "colaborador_nome",
  id: "colaborador_id",
  isAdmin: "colaborador_isAdmin",
  funcao: "colaborador_funcao",
  /** "admin" | "assistente" — o que o login devolveu. */
  papel: "colaborador_papel",
} as const;

function isBrowser() {
  return typeof window !== "undefined";
}

/** Lê um valor de localStorage ou sessionStorage (nessa ordem). */
export function getColaboradorItem(key: keyof typeof KEYS): string | null {
  if (!isBrowser()) return null;
  return localStorage.getItem(KEYS[key]) ?? sessionStorage.getItem(KEYS[key]);
}

/**
 * O TOKEN RENOVADO — d184, 01-12-2026. O batimento devolve um token novo
 * quando falta pouco para o antigo caducar; guarda-se onde o antigo estava
 * (localStorage com «manter sessão», sessionStorage sem ele).
 */
export function trocarTokenGuardado(novo: string) {
  if (!isBrowser() || !novo) return;
  if (localStorage.getItem(KEYS.token) != null) localStorage.setItem(KEYS.token, novo);
  else if (sessionStorage.getItem(KEYS.token) != null) sessionStorage.setItem(KEYS.token, novo);
  else return;
  window.dispatchEvent(new CustomEvent(EVENTO_TOKEN_RENOVADO, { detail: novo }));
}

/** O evento desta janela quando o token muda (as outras recebem o `storage`). */
export const EVENTO_TOKEN_RENOVADO = "clyon:token-renovado";

/**
 * Quem guarda o token em estado (`useAdminAuth`, o painel antigo) ouve aqui a
 * renovação — nesta janela e nas outras —, para não continuar a usar o token
 * velho até ele caducar. Devolve a função que deixa de ouvir.
 */
export function aoRenovarOToken(fazer: (novo: string) => void): () => void {
  if (!isBrowser()) return () => {};
  const nesta = (e: Event) => {
    const novo = (e as CustomEvent<unknown>).detail;
    if (typeof novo === "string" && novo) fazer(novo);
  };
  const noutra = (e: StorageEvent) => {
    if (e.key === KEYS.token && e.newValue) fazer(e.newValue);
  };
  window.addEventListener(EVENTO_TOKEN_RENOVADO, nesta);
  window.addEventListener("storage", noutra);
  return () => {
    window.removeEventListener(EVENTO_TOKEN_RENOVADO, nesta);
    window.removeEventListener("storage", noutra);
  };
}

/**
 * Termina a sessão: os dois storages e o cookie.
 *
 * O cookie de sessão é httpOnly, portanto não se apaga daqui — pede-se ao
 * servidor. Isto vive dentro desta função de propósito: há sete sítios que a
 * chamam (sair, palavra-passe alterada, 401 numa chamada, conta sem
 * permissão…) e qualquer um deles que se esquecesse do cookie deixava a
 * porta aberta com o painel a dizer que a sessão tinha terminado.
 */
export function clearColaboradorStorage() {
  if (!isBrowser()) return;
  // O token que sai, lido ANTES de limpar: o servidor anula-o (d184) — e é
  // este, não o que o cookie tiver nesse instante, que se anula.
  const token = getColaboradorItem("token");
  Object.values(KEYS).forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
  // keepalive: o pedido chega mesmo que a navegação a seguir seja imediata
  void fetch("/api/admin/sessao/sair", {
    method: "POST",
    keepalive: true,
    ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  }).catch(() => {});
}
