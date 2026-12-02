/**
 * DE ONDE PODE SAIR UMA IMAGEM PELO WHATSAPP — d189 (02-12-2026).
 *
 * O site manda imagens por URL (d164: a viatura da proposta por carga), à Meta
 * ou à fila da ponte, e a ponte vai buscá-las. Até aqui bastava ser https.
 * Agora só passam os sítios que são nossos: o próprio site (as imagens de
 * `public/`) e o armazenamento público do Vercel Blob onde ficam os envios.
 *
 * A ponte (ponte-whatsapp/index.js) tem a MESMA lista, escrita à mão (corre
 * noutro sítio e não importa TypeScript); o teste d189 prende as duas iguais.
 */

/** Anfitriões aceites tal e qual. */
export const ANFITRIOES_DAS_IMAGENS_DO_WHATSAPP = ["clyon.pt", "www.clyon.pt"] as const;

/** Sufixos aceites (o Vercel Blob público: `<store>.public.blob.vercel-storage.com`). */
export const SUFIXOS_DAS_IMAGENS_DO_WHATSAPP = [".public.blob.vercel-storage.com"] as const;

/** O endereço, se for https de um sítio nosso; senão null. */
export function urlDeImagemDoWhatsApp(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const texto = valor.trim();
  if (!texto || texto.length > 500) return null;
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.port && url.port !== "443") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  const ok =
    (ANFITRIOES_DAS_IMAGENS_DO_WHATSAPP as readonly string[]).includes(host) ||
    SUFIXOS_DAS_IMAGENS_DO_WHATSAPP.some((s) => host.endsWith(s) && host.length > s.length);
  return ok ? url.href : null;
}
