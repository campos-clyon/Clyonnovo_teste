/*
 * «EM MOITA» DENUNCIA TEXTO AUTOMÁTICO — 14-10-2026.
 *
 * As páginas de cidade escreviam «em» antes de qualquer nome: «Recolha de
 * Móveis em Moita», «Mudanças em Barreiro», «em Seixal». Quem é de lá diz na
 * Moita, no Barreiro, no Seixal — e lê o resto da página como escrito por
 * uma máquina. Estas terras levam artigo; as outras ficam com «em» e «de».
 *
 * Uma terra nova com artigo entra aqui. As que não estão levam «em».
 */
const ARTIGO: Record<string, "o" | "a" | "os" | "as"> = {
  Lumiar: "o",
  Olivais: "os",
  Amadora: "a",
  // «na Amora», «da Amora» — como se diz lá (28-10-2026, d13).
  Amora: "a",
  "Costa da Caparica": "a",
  Seixal: "o",
  Barreiro: "o",
  Moita: "a",
  Montijo: "o",
  // As terras que a Vitória lê no link de um anúncio (16-11-2026, d48): «na Mina de Água».
  "Mina de Água": "a",
  Damaia: "a",
  Reboleira: "a",
  Brandoa: "a",
  Buraca: "a",
  "Venda Nova": "a",
  Falagueira: "a",
  Venteira: "a",
  Pontinha: "a",
  // As regiões que as páginas de cidade nomeiam («noutras zonas da Margem Sul»).
  "Margem Sul": "a",
  "Grande Lisboa": "a",
};

const EM = { o: "no", a: "na", os: "nos", as: "nas" } as const;
const DE = { o: "do", a: "da", os: "dos", as: "das" } as const;

/** «na Moita», «no Barreiro», «em Lisboa». */
export function emTerra(nome: string): string {
  const artigo = ARTIGO[nome];
  return artigo ? `${EM[artigo]} ${nome}` : `em ${nome}`;
}

/** «da Moita», «do Barreiro», «de Lisboa». */
export function deTerra(nome: string): string {
  const artigo = ARTIGO[nome];
  return artigo ? `${DE[artigo]} ${nome}` : `de ${nome}`;
}

/**
 * Só a preposição de `deTerra` — «do», «da» ou «de» —, para quando o nome vai à parte (numa
 * ligação): «até 30 km do <a>Seixal</a>». d177 (01-12-2026): os perfis diziam «de Seixal».
 */
export function preposicaoDe(nome: string): string {
  const artigo = ARTIGO[nome];
  return artigo ? DE[artigo] : "de";
}

/** «para a Moita», «para o Barreiro», «para Lisboa». */
export function paraTerra(nome: string): string {
  const artigo = ARTIGO[nome];
  return artigo ? `para ${artigo} ${nome}` : `para ${nome}`;
}

/** Para o começo de uma frase: «Na Moita», «Em Lisboa». */
export function emTerraNoInicio(nome: string): string {
  const texto = emTerra(nome);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
