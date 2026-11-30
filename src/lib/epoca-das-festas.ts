/**
 * A ÉPOCA FESTIVA — d173 (30-11-2026, pedido do dono).
 *
 * Uma só fonte para o site e para as duas apps (a app de cliente e a CLYON
 * Pro lêem este ficheiro por caminho relativo, como o taxas-plataforma.ts):
 * de 30-11-2026 a 28-12-2026 é Natal (neve, grinalda, árvore); de 29-12-2026
 * a 3-1-2027 é a passagem de ano (serpentinas, brilhos, «Feliz 2027»); a
 * partir de 4-1-2027 não há decoração nenhuma, sem ninguém mexer.
 *
 * Conta-se pelo DIA DE LISBOA (todos os limites inclusive), seja qual for o
 * fuso de quem olha. Sem imports, de propósito: as apps só podem trazer do
 * site ficheiros sem pacotes, sem `@/` e sem variáveis de ambiente.
 */

export type EpocaFestiva = "natal" | "ano-novo";

/** Os dias, em Lisboa, `AAAA-MM-DD`, ambos inclusive. */
export const CALENDARIO_FESTIVO = {
  natal: { desde: "2026-11-30", ate: "2026-12-28" },
  anoNovo: { desde: "2026-12-29", ate: "2027-01-03" },
} as const;

/** O ano que chega — o «Feliz 2027» da passagem de ano. */
export const ANO_QUE_CHEGA = 2027;

const DIA_EM_LISBOA = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Lisbon",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** `AAAA-MM-DD` do instante, no calendário de Lisboa. */
export function diaFestivoEmLisboa(agora: Date): string {
  const p: Record<string, string> = {};
  for (const x of DIA_EM_LISBOA.formatToParts(agora)) if (x.type !== "literal") p[x.type] = x.value;
  return `${p.year}-${p.month.padStart(2, "0")}-${p.day.padStart(2, "0")}`;
}

/** «natal», «ano-novo» ou null (sem decoração), pelo dia de Lisboa. */
export function epocaFestiva(agora: Date = new Date()): EpocaFestiva | null {
  if (Number.isNaN(agora.getTime())) return null;
  const dia = diaFestivoEmLisboa(agora);
  // Datas AAAA-MM-DD comparam-se como texto.
  if (dia >= CALENDARIO_FESTIVO.natal.desde && dia <= CALENDARIO_FESTIVO.natal.ate) return "natal";
  if (dia >= CALENDARIO_FESTIVO.anoNovo.desde && dia <= CALENDARIO_FESTIVO.anoNovo.ate) return "ano-novo";
  return null;
}
