import type { MetadataRoute } from "next";

import {
  REGIONS,
  SITE_URL,
  getAllCityServiceSlugs,
} from "@/lib/seo-data";
import { artigosPublicados } from "@/lib/artigos-do-blog";
import { getAllCidadeSlugs } from "@/lib/mudancas-cidades";
import { actualizadoEm } from "@/lib/datas-das-paginas";
import { profissionaisParaOSitemap } from "@/lib/perfil-publico-do-profissional";

const staticPages = [
  { url: `${SITE_URL}`, priority: 1.0, changeFrequency: "weekly" as const },
  {
    url: `${SITE_URL}/recolha-de-moveis`,
    priority: 0.98,
    changeFrequency: "weekly" as const,
  },
  { url: `${SITE_URL}/recolha-de-sofas`, priority: 0.92, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/recolha-de-camas`, priority: 0.92, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/recolha-de-armarios`, priority: 0.92, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/recolha-de-eletrodomesticos`, priority: 0.92, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/recolha-gratuita-de-moveis-usados`, priority: 0.90, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/recolha-de-moveis-urgente`, priority: 0.91, changeFrequency: "weekly" as const },
  // /recolha-de-sofa-lisboa saiu a 29-09-2026: juntou-se a /recolha-de-sofas
  // (301 no next.config, ver `paginas-consolidadas.ts`).
  { url: `${SITE_URL}/retirar-moveis-velhos`, priority: 0.91, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/esvaziamento-de-casas`, priority: 0.96, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/esvaziamento-de-casas-amadora`, priority: 0.93, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/recolha-de-monos-amadora`, priority: 0.93, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/recolha-de-entulho`, priority: 0.97, changeFrequency: "weekly" as const },
  // Duas páginas reais que estavam fora do sitemap sem razão nenhuma: existem,
  // respondem 200 e o site liga-lhes a partir do menu. O Google chegava-lhes
  // por links e não por declaração nossa — o que as põe no fim da fila.
  { url: `${SITE_URL}/recolha-de-monos`, priority: 0.96, changeFrequency: "weekly" as const },
  // /areas-de-atuacao saiu a 15-10-2026: juntou-se a /regioes (301, ver
  // `paginas-consolidadas.ts`).
  { url: `${SITE_URL}/mudancas`, priority: 0.96, changeFrequency: "weekly" as const },
  // Os três tipos de mudança com página própria (09-10-2026, `tipos-de-mudanca.ts`).
  { url: `${SITE_URL}/transporte-de-moveis`, priority: 0.92, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/pequenas-mudancas`, priority: 0.9, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/mudancas-de-escritorio`, priority: 0.9, changeFrequency: "weekly" as const },
  // d196 (03-12-2026): como pagar menos numa mudança.
  { url: `${SITE_URL}/mudancas-baratas`, priority: 0.9, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/servicos`, priority: 0.95, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/precos`, priority: 0.82, changeFrequency: "weekly" as const },
  // As páginas «quanto custa», uma por serviço (17-10-2026, `quanto-custa.ts`).
  { url: `${SITE_URL}/precos/recolha-de-entulho`, priority: 0.9, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/precos/recolha-de-monos-e-moveis`, priority: 0.9, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/precos/esvaziamento-de-casas`, priority: 0.9, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/precos/mudancas`, priority: 0.9, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/simulador`, priority: 0.95, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/trabalhos`, priority: 0.85, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/avaliacoes`, priority: 0.8, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/faq`, priority: 0.75, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/sobre-nos`, priority: 0.75, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/contactos`, priority: 0.7, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/termos`, priority: 0.4, changeFrequency: "yearly" as const },
  // As outras duas páginas legais (23-10-2026): indexáveis, e o pente fino
  // acusava-as fora do sitemap. Prioridade baixa, como os termos.
  { url: `${SITE_URL}/privacidade`, priority: 0.4, changeFrequency: "yearly" as const },
  { url: `${SITE_URL}/cookies`, priority: 0.3, changeFrequency: "yearly" as const },
  { url: `${SITE_URL}/blog`, priority: 0.7, changeFrequency: "weekly" as const },
  { url: `${SITE_URL}/regioes`, priority: 0.9, changeFrequency: "weekly" as const },
  // A candidatura de parceiros é uma página de recrutamento, e é no Google que
  // um transportador procura com quem trabalhar. Vive fora de /profissionais
  // de propósito: essa secção está atrás do portão do MVP, e uma página que o
  // Google não pode ler não recruta ninguém.
  { url: `${SITE_URL}/quero-ser-parceiro`, priority: 0.85, changeFrequency: "monthly" as const },
  // Para empresas, condomínios e senhorios (14-10-2026, auditoria de SEO).
  { url: `${SITE_URL}/empresas`, priority: 0.85, changeFrequency: "monthly" as const },
  // Armazéns, escritórios e lojas (d43, 15-11-2026).
  { url: `${SITE_URL}/esvaziamento-de-armazens-e-escritorios`, priority: 0.85, changeFrequency: "monthly" as const },
  // As páginas em inglês (14-10-2026) — os slugs de paginas-em-ingles.ts; um teste confere.
  { url: `${SITE_URL}/en/junk-removal-lisbon`, priority: 0.85, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/en/junk-removal-cascais`, priority: 0.8, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/en/junk-removal-oeiras`, priority: 0.8, changeFrequency: "monthly" as const },
  /*
   * SEIS PÁGINAS QUE EXISTEM E NÃO ESTAVAM AQUI — 29-09-2026.
   *
   * Confirmadas uma a uma no site ao vivo: respondem 200, têm canónico
   * próprio e não são noindex. O menu e os cartões de serviço da homepage
   * já lhes ligavam; o Google chegava lá pelos links e não por declaração
   * nossa, o que as punha no fim da fila de rastreio.
   *
   * As de /servicos são as de `GERADAS` em servicos/[slug]/page.tsx —
   * um page.tsx não pode exportar a lista, por isso o teste do sitemap
   * confere que cada uma que a rota gera e é indexável está aqui.
   *
   * 25-10-2026: saíram /limpeza-de-quintais, /servicos/manutencao-casa e
   * /servicos/montagem-moveis — serviços fora do plano, com noindex
   * (`PAGINAS_FORA_DO_PLANO`). As páginas continuam a abrir.
   *
   * 25-10-2026, à noite: a manutenção da casa voltou ao plano, e
   * /servicos/manutencao-casa voltou para aqui.
   *
   * 26-11-2026 (d132): a montagem de móveis voltou ao plano, e
   * /servicos/montagem-moveis voltou para aqui.
   */
  { url: `${SITE_URL}/como-funciona`, priority: 0.8, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/orcamento-recolha-lisboa`, priority: 0.8, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/servicos/esvaziamento-apartamento`, priority: 0.85, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/servicos/manutencao-casa`, priority: 0.8, changeFrequency: "monthly" as const },
  { url: `${SITE_URL}/servicos/montagem-moveis`, priority: 0.8, changeFrequency: "monthly" as const },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  /*
   * O `lastModified` SÓ QUANDO HÁ UMA DATA VERDADEIRA — 28-10-2026 (d1).
   *
   * Foi a data do build (157 páginas «mudadas» a cada envio) e depois a do
   * git por grupos (145 páginas com a mesma data, porque um botão no modelo
   * das cidades as carimbava todas). Agora: os artigos com a data deles, os
   * perfis com a da base, as páginas de `ACTUALIZADO_EM` (datas-das-paginas.ts)
   * com a data em que o texto mudou — e as outras sem `lastmod`.
   */

  const regionPages = REGIONS.map((region) => ({
    url: `${SITE_URL}/regioes/${region.slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  // Páginas prioritárias com dados reais do Search Console (maior oportunidade)
  const priorityPages = [
    "recolha-monos-lisboa",
    "recolha-moveis-lisboa",
    "recolha-moveis-setubal",
    "recolha-moveis-almada",
    "recolha-moveis-amadora",
    "recolha-moveis-sintra",
    "recolha-moveis-oeiras",
    "recolha-moveis-cascais",
    "recolha-moveis-carnaxide",
    "recolha-moveis-monte-abraao",
    "recolha-moveis-queluz",
    "recolha-moveis-seixal",
    "recolha-entulho-setubal",
    "recolha-entulho-lisboa",
    "recolha-entulho-seixal",
    "esvaziamento-casas-lisboa",
  ];

  /*
   * As páginas cidade × serviço saem da MESMA lista que o build da rota
   * [...slug] — `getAllCityServiceSlugs` (29-09-2026).
   *
   * Isto cruzava aqui CITIES × SERVICES à mão e tirava as mudanças com um
   * `if` próprio (as /mudancas-lisboa com hífen redireccionam para
   * /mudancas/lisboa, que entram mais abaixo). Duas listas que dizem o mesmo
   * divergem: as páginas que se juntaram a uma estática — a gerada
   * /esvaziamento-casas-amadora faz 301 para /esvaziamento-de-casas-amadora —
   * continuavam a ser pedidas ao Google aqui. Um sitemap com um redirect
   * ensina-o a desconfiar do sitemap todo.
   */
  const localPages = getAllCityServiceSlugs().map(({ slug: partes, service }) => {
    const slug = partes.join("/");
    const isPriority = priorityPages.includes(slug);
    // Uma página de cidade com data verdadeira em datas-das-paginas.ts leva-a (d68, 17-11-2026).
    const data = actualizadoEm(`/${slug}`);

    return {
      url: `${SITE_URL}/${slug}`,
      ...(data ? { lastModified: data } : {}),
      changeFrequency: isPriority ? "weekly" as const : "monthly" as const,
      priority:
        // Páginas prioritárias do Search Console
        slug === "recolha-monos-lisboa" ? 0.98
        : slug === "recolha-moveis-lisboa" ? 0.97
        : slug === "recolha-moveis-setubal" ? 0.95
        : slug === "recolha-moveis-almada" ? 0.95
        : slug === "recolha-moveis-amadora" ? 0.93
        : slug === "recolha-moveis-sintra" ? 0.93
        : slug === "recolha-moveis-oeiras" ? 0.93
        : slug === "recolha-moveis-cascais" ? 0.93
        : slug === "recolha-entulho-setubal" ? 0.94
        : slug === "recolha-entulho-lisboa" ? 0.94
        : slug === "esvaziamento-casas-lisboa" ? 0.92
        // Outras páginas de recolha de móveis
        : service.slug === "recolha-moveis" ? 0.9
        // (Havia aqui um ramo para "mudanças em Lisboa" que nunca corria: as
        // mudanças não entram nesta lista.)
        // Default
        : 0.85,
    };
  });

  // Só os artigos no ar: o retirado faz 301 (ver `artigos-do-blog.ts`).
  //
  // A data é a do último retoque quando o houve, e a da publicação quando não
  // (29-09-2026) — a mesma regra do `dateModified` no schema do artigo. Com a
  // da publicação sempre, um artigo reescrito continuava a dizer ao Google que
  // não mudava desde Março.
  const blogPages = artigosPublicados().map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: new Date(post.updatedDate ?? post.publishDate),
    changeFrequency: "monthly" as const,
    priority: 0.72,
  }));

  // Páginas por cidade em /mudancas/[cidade] — pSEO real com conteúdo único
  // Com a data verdadeira de datas-das-paginas.ts, quando a tem (d96, 23-11-2026); as outras sem `lastmod`.
  const mudancasCidadePages = getAllCidadeSlugs().map((slug) => {
    const data = actualizadoEm(`/mudancas/${slug}`);
    return {
      url: `${SITE_URL}/mudancas/${slug}`,
      ...(data ? { lastModified: data } : {}),
      changeFrequency: "weekly" as const,
      priority: 0.94,
    };
  });

  /*
   * AS PÁGINAS DOS PROFISSIONAIS — as únicas do sitemap que não são escritas.
   *
   * Todas as outras entradas deste ficheiro saem de listas nossas: serviços,
   * cidades, artigos. Estas saem da base, e crescem sozinhas à medida que
   * profissionais são aprovados. É conteúdo que nenhum concorrente pode copiar,
   * porque é feito das avaliações dos trabalhos que eles fizeram.
   *
   * SE A BASE ESTIVER EM BAIXO, o sitemap sai sem elas em vez de sair a 500.
   * Um sitemap com menos páginas é um problema pequeno; um sitemap que não
   * responde faz o Google desistir de o pedir.
   */
  const profissionaisPages = (await profissionaisParaOSitemap()).map(({ slug, ultimaMudanca }) => ({
    url: `${SITE_URL}/profissionais/${slug}`,
    // A última mudança na base, e não a hora do pedido (14-10-2026); sem ela,
    // sem `lastmod` (28-10-2026).
    ...(ultimaMudanca ? { lastModified: ultimaMudanca } : {}),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  return [
    // Cada uma com a data em que o texto dela mudou, se a tiver (datas-das-paginas.ts).
    ...staticPages.map((page) => {
      const data = actualizadoEm(page.url.slice(SITE_URL.length) || "/");
      return data ? { ...page, lastModified: data } : page;
    }),
    ...regionPages,
    ...blogPages,
    ...localPages,
    ...mudancasCidadePages,
    ...profissionaisPages,
  ];
}
