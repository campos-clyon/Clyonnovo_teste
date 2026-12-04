/**
 * O SEGUNDO CONTACTO DO PEDIDO — d211 (04-12-2026).
 *
 * Opcional, só NOME e TELEFONE: outra pessoa a contactar no dia (quem abre a
 * porta, quem fica na casa). Escreve-se no backoffice (Criar/Editar pedido) e
 * no simulador do site, no passo dos contactos.
 *
 * AS REGRAS
 *   · Os dois em branco: não há segundo contacto (nulo, nulo).
 *   · Só um preenchido não grava: pede-se o outro.
 *   · O telefone valida-se como o principal NESSA porta: no simulador pela
 *     regra pública (`problemaDoTelefone`); no backoffice como o telefone do
 *     cliente lá — texto, cortado ao tamanho da coluna.
 *
 * QUEM O VÊ: quem já vê o telefone do cliente, pelas mesmas regras — a equipa
 * sempre; o parceiro só depois de contratado (`CAMPOS_VISIVEIS_DEPOIS_DE_CONTRATADO`)
 * e só enquanto há trabalho (`semContactoDepoisDoFim`).
 *
 * NUNCA recebe mensagens automáticas (Vitória, emails, lembretes, d186): é só
 * para pessoas lerem. Sai na anonimização com os dados do cliente (d93/d94,
 * arquivo, purga, conta apagada).
 */
import { problemaDoTelefone } from "./telefone-do-cliente";

export const COLUNAS_DO_SEGUNDO_CONTACTO = ["segundoContactoNome", "segundoContactoTelefone"] as const;

export const ROTULO_DO_SEGUNDO_CONTACTO = "Outra pessoa a contactar no dia, se quiser";

/** Do tamanho das colunas (migração v39). */
export const MAXIMO_DO_NOME = 120;
export const MAXIMO_DO_TELEFONE = 40;

export const MENSAGENS_DO_SEGUNDO_CONTACTO = {
  faltaTelefone: "Indique também o telefone do segundo contacto (ou apague o nome).",
  faltaNome: "Indique também o nome do segundo contacto (ou apague o telefone).",
} as const;

export type SegundoContactoLido =
  | { ok: true; segundoContactoNome: string | null; segundoContactoTelefone: string | null }
  | { ok: false; erro: string; campo: "segundoContactoNome" | "segundoContactoTelefone" };

function textoLimpo(v: unknown, maximo: number): string {
  const s = typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
  return s.trim().slice(0, maximo);
}

/**
 * Lê o par vindo de um formulário. `porta` diz que regra do telefone vale:
 * «publica» (simulador) ou «backoffice».
 */
export function lerSegundoContacto(
  nome: unknown,
  telefone: unknown,
  porta: "publica" | "backoffice",
): SegundoContactoLido {
  const n = textoLimpo(nome, MAXIMO_DO_NOME);
  const t = typeof telefone === "string" || typeof telefone === "number" ? String(telefone).trim() : "";
  if (!n && !t) return { ok: true, segundoContactoNome: null, segundoContactoTelefone: null };
  if (n && !t) return { ok: false, erro: MENSAGENS_DO_SEGUNDO_CONTACTO.faltaTelefone, campo: "segundoContactoTelefone" };
  if (!n && t) return { ok: false, erro: MENSAGENS_DO_SEGUNDO_CONTACTO.faltaNome, campo: "segundoContactoNome" };
  if (porta === "publica") {
    const problema = problemaDoTelefone(t);
    if (problema) return { ok: false, erro: problema, campo: "segundoContactoTelefone" };
  }
  return { ok: true, segundoContactoNome: n, segundoContactoTelefone: t.slice(0, MAXIMO_DO_TELEFONE) };
}

/** Para mostrar: «Nome · telefone», ou nulo sem segundo contacto. */
export function segundoContactoEmTexto(nome: string | null | undefined, telefone: string | null | undefined): string | null {
  const n = (nome ?? "").trim();
  const t = (telefone ?? "").trim();
  if (!n && !t) return null;
  return [n, t].filter(Boolean).join(" · ");
}
