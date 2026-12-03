/**
 * OS TIPOS DE MUDANÇA COM PÁGINA PRÓPRIA, E O CAMINHO PARA PEDIR UMA — 09-10-2026.
 *
 * *«Quero fortalecer a nossa presença nas mudanças tanto quanto nas recolhas.»*
 * Quem procura «transporte de móveis» ou «mudança de escritório» não escreve
 * «mudanças», e caía numa página que não falava do caso dele. Cada tipo tem a
 * sua página, e todas as páginas de mudanças ligam às três — por isso a lista
 * vive aqui, uma vez.
 *
 * NÃO IMPORTA NADA, de propósito: o rodapé é um componente de cliente e lê
 * daqui os endereços; não pode arrastar as cidades nem o resto do site para o
 * browser (ver «o que vai para o browser» em seo-tecnico.test.ts).
 */

/**
 * O simulador já aberto em «Mudança» — quem chega de uma página de mudanças
 * não tem de escolher o serviço outra vez (`servico-na-ligacao.ts`).
 */
export const PEDIR_MUDANCA = "/simulador?servico=mudanca";

export const TIPOS_DE_MUDANCA = [
  {
    href: "/transporte-de-moveis",
    titulo: "Transporte de móveis",
    resumo: "Um sofá, uma cama, um roupeiro ou poucos volumes, de uma morada para outra.",
  },
  {
    href: "/pequenas-mudancas",
    titulo: "Pequenas mudanças",
    resumo: "Um quarto, um estúdio ou um T0/T1 — quando não é preciso um camião grande.",
  },
  {
    href: "/mudancas-de-escritorio",
    titulo: "Mudanças de escritório",
    resumo: "Escritórios, lojas e consultórios, com fatura e hora fora do expediente.",
  },
] as const;

/**
 * d196 (03-12-2026): «Mudanças baratas» — não é um tipo de mudança, é como pagar menos em
 * qualquer uma; tem página própria e liga-se de todas as de mudanças e do rodapé.
 */
export const MUDANCAS_BARATAS = { href: "/mudancas-baratas", titulo: "Mudanças baratas" } as const;

/**
 * AS CIDADES COM PÁGINA DE MUDANÇAS, PARA O RODAPÉ — d196 (03-12-2026). O rodapé vai para o
 * browser e não pode importar `mudancas-cidades.ts`; por isso estão aqui escritas à mão, e
 * o teste (d196-seo-das-mudancas.test.ts) confere-as com `getAllCidadeSlugs()`.
 */
export const ZONAS_DAS_MUDANCAS: ReadonlyArray<{ slug: string; nome: string }> = [
  { slug: "lisboa", nome: "Lisboa" },
  { slug: "almada", nome: "Almada" },
  { slug: "seixal", nome: "Seixal" },
  { slug: "setubal", nome: "Setúbal" },
  { slug: "cascais", nome: "Cascais" },
  { slug: "sintra", nome: "Sintra" },
  { slug: "oeiras", nome: "Oeiras" },
  { slug: "amadora", nome: "Amadora" },
  { slug: "odivelas", nome: "Odivelas" },
  { slug: "loures", nome: "Loures" },
  { slug: "barreiro", nome: "Barreiro" },
  { slug: "montijo", nome: "Montijo" },
  { slug: "moita", nome: "Moita" },
  { slug: "palmela", nome: "Palmela" },
  { slug: "sesimbra", nome: "Sesimbra" },
  { slug: "alcochete", nome: "Alcochete" },
  { slug: "carnaxide", nome: "Carnaxide" },
  { slug: "queluz", nome: "Queluz" },
  { slug: "monte-abraao", nome: "Monte Abraão" },
  { slug: "benfica", nome: "Benfica" },
  { slug: "alvalade", nome: "Alvalade" },
  { slug: "olivais", nome: "Olivais" },
  { slug: "lumiar", nome: "Lumiar" },
];

/** Os endereços das páginas /mudancas-*, para o middleware não os tratar como cidades. */
export const PAGINAS_DE_TIPO_DE_MUDANCA: readonly string[] = [...TIPOS_DE_MUDANCA.map((t) => t.href), MUDANCAS_BARATAS.href];
