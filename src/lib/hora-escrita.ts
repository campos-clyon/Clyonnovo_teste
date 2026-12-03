/**
 * A HORA ESCRITA À MÃO — d204 (CEO e dono, 03-12-2026).
 *
 * O caso que a fez nascer é o #717: no telemóvel, a folha do trabalho pedia
 * «HH:MM» e o teclado numérico não tinha «:» nem «h» — ninguém conseguia
 * gravar a hora de início. Agora, em todo o lado onde se escreve uma hora
 * (backoffice, painel do parceiro, app Pro), lê-se o que a pessoa escreveu:
 *
 *   «12» → 12:00 · «9» → 09:00 · «12h» → 12:00 · «1215» → 12:15 ·
 *   «915» → 09:15 · «12h15» · «12:15» · «12.15» · «12,15» → 12:15
 *
 * E, enquanto se escreve, a máscara põe o «:» sozinho («1215» aparece
 * «12:15»), para o teclado só de números chegar.
 *
 * Puro: o site, a app Pro e os testes importam-no.
 */

export type HoraLida = { h: number; m: number };

const SEPARADOR = /[:h.,]/;

/** Lê uma hora escrita de qualquer das maneiras acima. Null se não se lê, ou fora de 00:00–23:59. */
export function lerHoraEscrita(v: unknown): HoraLida | null {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const t = String(v).trim().toLowerCase().replace(/\s+/g, "");
  if (!t) return null;
  let h: number;
  let m: number;
  let x: RegExpExecArray | null;
  if ((x = /^(\d{1,2})[:h.,](\d{2})(?:m(?:in)?)?$/.exec(t))) {
    h = Number(x[1]);
    m = Number(x[2]);
  } else if ((x = /^(\d{1,2})[:h.,]?$/.exec(t))) {
    h = Number(x[1]);
    m = 0;
  } else if ((x = /^(\d{1,2})(\d{2})$/.exec(t))) {
    h = Number(x[1]);
    m = Number(x[2]);
  } else {
    return null;
  }
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return { h, m };
}

const dois = (n: number) => String(n).padStart(2, "0");

/** «HH:MM», ou null. */
export function horaEscritaNormalizada(v: unknown): string | null {
  const l = lerHoraEscrita(v);
  return l ? `${dois(l.h)}:${dois(l.m)}` : null;
}

/**
 * A MÁSCARA, ENQUANTO SE ESCREVE. Fica só com dígitos e um separador (que
 * passa a «:»); só com dígitos, põe o «:» antes dos minutos:
 *   «1» → «1» · «12» → «12» · «121» → «12:1» · «1215» → «12:15» ·
 *   «915» → «9:15» · «9h» → «9:» · «12h15» → «12:15».
 * Nunca mais de 5 caracteres. Não valida: isso é `lerHoraEscrita`.
 */
export function mascaraDaHora(texto: string): string {
  const t = String(texto ?? "").toLowerCase().replace(/[^\d:h.,]/g, "");
  const i = t.search(SEPARADOR);
  if (i >= 0) {
    const antes = t.slice(0, i).replace(/\D/g, "").slice(-2);
    const depois = t.slice(i + 1).replace(/\D/g, "").slice(0, 2);
    if (!antes) return depois ? depois : "";
    return `${antes}:${depois}`;
  }
  const d = t.replace(/\D/g, "").slice(0, 4);
  if (d.length <= 2) return d;
  if (d.length === 3) return Number(d.slice(0, 2)) <= 23 ? `${d.slice(0, 2)}:${d[2]}` : `${d[0]}:${d.slice(1)}`;
  return `${d.slice(0, 2)}:${d.slice(2)}`;
}

/** O que se diz por baixo de um campo de hora. */
export const AJUDA_DA_HORA = "Ex.: 9, 915, 12h15 ou 12:15";
