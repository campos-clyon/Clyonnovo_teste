import { IDENTIFICACAO, TAXA_IVA } from "@/lib/identificacao-legal";
import { GERADAS_QUE_FAZEM_301, TERRAS_JUNTAS_AO_CONCELHO } from "@/lib/paginas-consolidadas";
import { TELEFONE_DA_CLYON } from "@/lib/telefone-da-clyon";
import { novoModeloEmVigor } from "@/lib/novo-modelo";
import {
  asFaturasAoCliente,
  DUAS_FATURAS_POR_TRABALHO_CURTA,
  faturasPorTrabalho,
  PAGA_DIRETAMENTE_AO_PARCEIRO,
  SO_PARA_OS_DADOS_DO_PEDIDO,
} from "@/lib/pagar-ao-parceiro";
import { comAsFaturasDeHoje } from "@/lib/faturas-nos-textos";

export type RegionKey = "lisboa" | "margem-sul" | "setubal";

export interface RegionData {
  slug: RegionKey;
  name: string;
  shortLabel: string;
  intro: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
}

export interface CityData {
  slug: string;
  name: string;
  region: RegionKey;
  regionLabel: string;
  nearby: string[];
}

export interface ServiceData {
  slug: string;
  name: string;
  shortName: string;
  /**
   * O que a pessoa quer fazer — «retirar móveis», «esvaziar uma casa». Para a
   * mensagem do WhatsApp e o «Precisa de …?» das páginas de cidade, que diziam
   * «Preciso de móveis em Moita» com o nome curto (14-10-2026).
   */
  acao: string;
  category: string;
  description: string;
  longDescription: string;
  primaryKeyword: string;
  keywords: string[];
}

export const SITE_URL = "https://clyon.pt";
export const BUSINESS_NAME = "CLYON";
/** O telefone da CLYON — escrito em telefone-da-clyon.ts (27-10-2026, d12). */
export const BUSINESS_PHONE = TELEFONE_DA_CLYON;
export const BUSINESS_EMAIL = "geral@clyon.pt";
/** A morada da CLYON — a mesma dos Termos e do schema.org (identificacao-legal.ts, 28-10-2026, d1). */
export const BUSINESS_ADDRESS = IDENTIFICACAO.morada;
export const CONTACT_PATH = "/contactos";

export const REGIONS: RegionData[] = [
  {
    slug: "lisboa",
    name: "Lisboa",
    shortLabel: "Lisboa",
    // Dizia «recolha, limpeza e mudanças»: a limpeza é um serviço futuro (25-10-2026).
    intro:
      "Parceiros de recolhas, esvaziamentos, mudanças e manutenção na cidade de Lisboa e nas freguesias à volta.",
    metaTitle: "Recolha de Móveis, Monos e Mudanças em Lisboa",
    // Sem a limpeza pós-obra, que deixou de ser serviço activo (29-09-2026).
    metaDescription:
      "Recolha de móveis e monos, esvaziamentos e mudanças em Lisboa. Parceiros da zona, orçamento gratuito e propostas em menos de 6 horas.",
    keywords: [
      "recolha de móveis lisboa",
      "esvaziamento de casas lisboa",
      "recolha de monos lisboa",
      "mudanças lisboa",
    ],
  },
  {
    slug: "margem-sul",
    name: "Margem Sul",
    shortLabel: "Margem Sul",
    intro:
      "Parceiros na Margem Sul para entulho, móveis, monos, esvaziamentos e mudanças, de Almada ao Montijo.",
    metaTitle: "Recolha de Móveis, Monos e Mudanças na Margem Sul",
    metaDescription:
      "Recolha de móveis e monos, esvaziamentos e mudanças na Margem Sul. Atendimento rápido em Almada, Seixal, Barreiro, Moita, Montijo e arredores.",
    keywords: [
      "recolha de móveis margem sul",
      "esvaziamento de casas margem sul",
      "recolha de monos margem sul",
      "mudanças margem sul",
    ],
  },
  {
    slug: "setubal",
    name: "Setúbal",
    shortLabel: "Setúbal",
    intro:
      "Parceiros em Setúbal, Palmela e Sesimbra para recolhas, esvaziamentos e mudanças.",
    metaTitle: "Recolha de Móveis, Monos e Mudanças em Setúbal",
    // Sem a limpeza pós-obra, que deixou de ser serviço activo (29-09-2026).
    metaDescription:
      "Recolha de móveis e monos, esvaziamentos e mudanças em Setúbal. Parceiros da zona, orçamento gratuito e propostas em menos de 6 horas.",
    keywords: [
      "recolha de móveis setúbal",
      "esvaziamento de casas setúbal",
      "recolha de monos setúbal",
      "mudanças setúbal",
    ],
  },
];

export const CITIES: CityData[] = [
  {
    slug: "lisboa",
    name: "Lisboa",
    region: "lisboa",
    regionLabel: "Lisboa",
    nearby: ["Benfica", "Lumiar", "Alvalade", "Olivais"],
  },
  {
    slug: "benfica",
    name: "Benfica",
    region: "lisboa",
    regionLabel: "Lisboa",
    nearby: ["Lisboa", "Amadora", "Carnaxide"],
  },
  {
    slug: "lumiar",
    name: "Lumiar",
    region: "lisboa",
    regionLabel: "Lisboa",
    nearby: ["Lisboa", "Odivelas", "Loures"],
  },
  {
    slug: "alvalade",
    name: "Alvalade",
    region: "lisboa",
    regionLabel: "Lisboa",
    nearby: ["Lisboa", "Olivais", "Lumiar"],
  },
  {
    slug: "olivais",
    name: "Olivais",
    region: "lisboa",
    regionLabel: "Lisboa",
    nearby: ["Lisboa", "Alvalade", "Loures"],
  },
  {
    slug: "sintra",
    name: "Sintra",
    region: "lisboa",
    regionLabel: "Grande Lisboa",
    nearby: ["Amadora", "Oeiras", "Cascais"],
  },
  {
    slug: "cascais",
    name: "Cascais",
    region: "lisboa",
    regionLabel: "Grande Lisboa",
    nearby: ["Oeiras", "Sintra", "Carnaxide"],
  },
  {
    slug: "oeiras",
    name: "Oeiras",
    region: "lisboa",
    regionLabel: "Grande Lisboa",
    nearby: ["Carnaxide", "Cascais", "Amadora"],
  },
  {
    slug: "amadora",
    name: "Amadora",
    region: "lisboa",
    regionLabel: "Grande Lisboa",
    nearby: ["Benfica", "Lisboa", "Sintra"],
  },
  {
    slug: "loures",
    name: "Loures",
    region: "lisboa",
    regionLabel: "Grande Lisboa",
    nearby: ["Odivelas", "Lumiar", "Lisboa"],
  },
  {
    slug: "odivelas",
    name: "Odivelas",
    region: "lisboa",
    regionLabel: "Grande Lisboa",
    nearby: ["Loures", "Lumiar", "Lisboa"],
  },
  {
    slug: "carnaxide",
    name: "Carnaxide",
    region: "lisboa",
    regionLabel: "Grande Lisboa",
    nearby: ["Oeiras", "Benfica", "Cascais"],
  },
  {
    slug: "monte-abraao",
    name: "Monte Abraão",
    region: "lisboa",
    regionLabel: "Grande Lisboa",
    nearby: ["Queluz", "Massamá", "Sintra", "Amadora"],
  },
  {
    slug: "queluz",
    name: "Queluz",
    region: "lisboa",
    regionLabel: "Grande Lisboa",
    nearby: ["Monte Abraão", "Massamá", "Sintra", "Amadora"],
  },
  {
    slug: "almada",
    name: "Almada",
    region: "margem-sul",
    regionLabel: "Margem Sul",
    // A Costa da Caparica e Corroios saíram a 28-10-2026 (d13): juntaram-se
    // ao concelho, e as páginas delas fazem 301.
    nearby: ["Seixal", "Sesimbra", "Barreiro", "Lisboa"],
  },
  {
    slug: "costa-da-caparica",
    name: "Costa da Caparica",
    region: "margem-sul",
    regionLabel: "Margem Sul",
    nearby: ["Almada", "Corroios", "Seixal"],
  },
  {
    slug: "seixal",
    name: "Seixal",
    region: "margem-sul",
    regionLabel: "Margem Sul",
    // A Amora e Corroios saíram a 28-10-2026 (d13): são do concelho, e as
    // páginas delas fazem 301 para as do Seixal.
    nearby: ["Almada", "Barreiro", "Sesimbra", "Lisboa"],
  },
  {
    slug: "amora",
    name: "Amora",
    region: "margem-sul",
    regionLabel: "Margem Sul",
    nearby: ["Seixal", "Corroios", "Almada"],
  },
  {
    slug: "corroios",
    name: "Corroios",
    region: "margem-sul",
    regionLabel: "Margem Sul",
    nearby: ["Seixal", "Amora", "Almada"],
  },
  {
    slug: "barreiro",
    name: "Barreiro",
    region: "margem-sul",
    regionLabel: "Margem Sul",
    nearby: ["Moita", "Montijo", "Seixal"],
  },
  {
    slug: "moita",
    name: "Moita",
    region: "margem-sul",
    regionLabel: "Margem Sul",
    nearby: ["Barreiro", "Montijo", "Alcochete"],
  },
  {
    slug: "montijo",
    name: "Montijo",
    region: "margem-sul",
    regionLabel: "Margem Sul",
    nearby: ["Moita", "Alcochete", "Barreiro"],
  },
  {
    slug: "alcochete",
    name: "Alcochete",
    region: "margem-sul",
    regionLabel: "Margem Sul",
    nearby: ["Montijo", "Moita", "Palmela"],
  },
  {
    slug: "setubal",
    name: "Setúbal",
    region: "setubal",
    regionLabel: "Setúbal",
    nearby: ["Palmela", "Sesimbra", "Azeitão"],
  },
  {
    slug: "palmela",
    name: "Palmela",
    region: "setubal",
    regionLabel: "Setúbal",
    nearby: ["Setúbal", "Sesimbra", "Montijo"],
  },
  {
    slug: "sesimbra",
    name: "Sesimbra",
    region: "setubal",
    regionLabel: "Setúbal",
    nearby: ["Setúbal", "Palmela", "Seixal"],
  },
];

export const SERVICES: ServiceData[] = [
  {
    slug: "recolha-moveis",
    name: "Recolha de Móveis",
    shortName: "móveis",
    acao: "retirar móveis",
    category: "recolha de móveis",
    description:
      "Recolha profissional de móveis velhos, recheios e volumes grandes com destino responsável.",
    longDescription:
      "Os parceiros retiram sofás, camas, armários, eletrodomésticos e recheios completos com cuidado no acesso, transporte profissional e destino licenciado. É a solução ideal para libertar espaço sem complicações.",
    primaryKeyword: "recolha de móveis",
    keywords: [
      "recolha de móveis",
      "remoção de móveis",
      "levar móveis velhos",
      "recolha de recheio",
    ],
  },
  {
    slug: "recolha-monos",
    name: "Recolha de Monos",
    shortName: "monos",
    acao: "retirar monos",
    category: "recolha de monos",
    description:
      "Recolha de monos, sucata e objetos volumosos com resposta rápida e processo responsável.",
    longDescription:
      "Os parceiros da CLYON recolhem monos, equipamentos antigos, sucata e objetos que ocupam espaço, com triagem simples e trabalho organizado no local. Ideal para garagens, arrecadações, caves e quintais.",
    primaryKeyword: "recolha de monos",
    keywords: [
      "recolha de monos",
      "remoção de monos",
      "retirar monos",
      "recolha de sucata",
    ],
  },
  {
    slug: "recolha-entulho",
    name: "Recolha de Entulho",
    shortName: "entulho",
    acao: "retirar entulho",
    category: "recolha de entulho",
    description:
      "Recolha rápida e organizada de entulho para obras, remodelações e limpezas pesadas.",
    longDescription:
      "Na CLYON, a recolha de entulho é feita por parceiros da zona, com transporte responsável e triagem simples. Recolhem restos de obra, sacos, materiais mistos e resíduos de remodelação, em casas e em espaços comerciais.",
    primaryKeyword: "recolha de entulho",
    keywords: [
      "recolha de entulho",
      "remoção de entulho",
      "limpeza de obra",
      "recolha de restos de obra",
    ],
  },
  {
    slug: "mudancas",
    name: "Mudanças",
    shortName: "mudanças",
    acao: "fazer uma mudança",
    category: "mudanças",
    description:
      "Serviço de mudanças residenciais e comerciais com transporte, apoio e organização.",
    longDescription:
      "Na CLYON, as mudanças são feitas por parceiros: transporte, carga, descarga e organização, com as pessoas e a viatura ajustadas ao volume. O preço de cada proposta fica escrito antes de começar.",
    primaryKeyword: "mudanças",
    keywords: [
      "mudanças",
      "empresa de mudanças",
      "mudanças residenciais",
      "transporte de móveis",
    ],
  },
  {
    slug: "esvaziamento-casas",
    name: "Esvaziamento de Casas",
    shortName: "esvaziamento de casas",
    acao: "esvaziar uma casa",
    category: "esvaziamento de casas",
    description:
      "Esvaziamento completo de casas, apartamentos, lojas e imóveis com apoio profissional.",
    longDescription:
      "Os parceiros da CLYON esvaziam casas: retiram móveis, objetos, resíduos e volumes grandes. É um serviço indicado para heranças, vendas, arrendamentos, mudanças de casa e libertação total do imóvel.",
    primaryKeyword: "esvaziamento de casas",
    keywords: [
      "esvaziamento de casas",
      "esvaziar apartamento",
      "limpeza de imóvel",
      "desocupação de casa",
    ],
  },
];

export function getRegion(slug: string) {
  return REGIONS.find((region) => region.slug === slug);
}

/**
 * AS LOCALIDADES COM PÁGINAS PRÓPRIAS — 28-10-2026 (d13).
 *
 * `CITIES` continua a ter todas as terras onde há profissionais (o simulador,
 * a Vitória e as zonas lêem-na). Desde a d13, a Amora, Corroios e a Costa da
 * Caparica juntaram-se ao concelho (`TERRAS_JUNTAS_AO_CONCELHO`): as páginas
 * delas fazem 301. Quem liga a páginas de cidade, ou as conta («N localidades
 * com página própria»), usa esta lista — um link para uma terra junta seria
 * um link para um redirect.
 */
export const CIDADES_COM_PAGINA: CityData[] = CITIES.filter(
  (city) => !(city.slug in TERRAS_JUNTAS_AO_CONCELHO),
);

/** As localidades de uma região que têm páginas próprias (sem as terras juntas ao concelho). */
export function getRegionCities(regionSlug: RegionKey) {
  return CIDADES_COM_PAGINA.filter((city) => city.region === regionSlug);
}

export function getCity(slug: string) {
  return CITIES.find((city) => city.slug === slug);
}

export function getService(slug: string) {
  return SERVICES.find((service) => service.slug === slug);
}

/**
 * Combinações cidade×serviço que geram página própria.
 *
 * `mudancas-<cidade>` fica de fora: essas URLs são apanhadas por redirects
 * no next.config e nunca chegam a servir esta rota. Estavam a gerar 18
 * páginas HTML que ninguém podia ver — e que, se um redirect falhasse,
 * apareceriam como conteúdo duplicado de /mudancas/<cidade>, que é a página
 * a sério, com conteúdo próprio por cidade.
 */
const SERVICOS_COM_PAGINA_PROPRIA = new Set(["mudancas"]);

/*
 * E, desde 29-09-2026, também ficam de fora as combinações que têm uma
 * página estática a dizer o mesmo (`paginas-consolidadas.ts`): a gerada faz
 * 301 para a estática, e gerá-la no build era voltar a pôr no ar o duplicado
 * que o redirect veio tirar. Esta lista é a que alimenta o build da rota e o
 * sitemap — sair daqui é sair dos dois.
 */
export function getAllCityServiceSlugs() {
  return CITIES.flatMap((city) =>
    SERVICES
      .filter((service) => !SERVICOS_COM_PAGINA_PROPRIA.has(service.slug))
      .filter((service) => !(`${service.slug}-${city.slug}` in GERADAS_QUE_FAZEM_301))
      .map((service) => ({
        slug: [`${service.slug}-${city.slug}`],
        city,
        service,
      })),
  );
}

export function getCityServiceSlug(serviceSlug: string, citySlug: string) {
  return `${serviceSlug}-${citySlug}`;
}

// Para onde deve ir um LINK para um serviço numa cidade não é isto — é
// `caminhoDoServicoNaCidade`, em caminho-da-cidade.ts (29-09-2026).

export function parseCityServiceSlug(fullSlug: string[]) {
  const slug = fullSlug.join("/");

  for (const service of SERVICES) {
    for (const city of CITIES) {
      if (slug === getCityServiceSlug(service.slug, city.slug)) {
        return { city, service };
      }
    }
  }

  return null;
}

export function getRelatedCities(citySlug: string, limit = 4) {
  const current = getCity(citySlug);
  if (!current) return [];

  // Só as que têm páginas próprias: uma terra junta ao concelho (d13) seria
  // um link para um 301 — ou, pior, para a própria página onde se está.
  const preferred = current.nearby
    .map((name) => CIDADES_COM_PAGINA.find((city) => city.name === name))
    .filter((city): city is CityData => Boolean(city) && city!.slug !== current.slug);

  if (preferred.length >= limit) return preferred.slice(0, limit);

  const extra = CIDADES_COM_PAGINA.filter(
    (city) => city.region === current.region && city.slug !== current.slug,
  );

  const merged = [...preferred];
  for (const city of extra) {
    if (!merged.some((item) => item.slug === city.slug)) {
      merged.push(city);
    }
  }

  return merged.slice(0, limit);
}

/**
 * As avaliações reais, e onde se confirmam.
 *
 * Estavam espalhadas pelas páginas como números escritos à mão — "163", "Mais
 * de 160" — e nenhum correspondia a nada que se pudesse contar. Desde
 * 22-08-2026 vêm dos perfis; desde 14-10-2026 cada uma com a sua nota; e
 * desde 28-10-2026 (d1) vivem em `avaliacoes-publicas.ts`, com a fonte e o
 * mês em que foram vistas. Desde o mesmo dia, só as do Google (dono).
 */
export {
  AVALIACOES,
  NOTAS_EM_LINHA,
  NOTAS_EM_FRASE,
  ONDE_ESTA_A_NOTA,
  PERFIL_DO_GOOGLE_VERIFICADO,
  CONTAGENS_EM_LINHA,
  NO_GOOGLE,
  MES_DAS_CONTAGENS,
} from "./avaliacoes-publicas";

/** «23 %», tirado da constante — o imposto não se escreve à mão num texto. */
const IVA_EM_PALAVRAS = `${Math.round(TAXA_IVA * 100)} %`;

/**
 * A nota que acompanha qualquer preço mostrado ao público.
 *
 * OS VALORES SÃO SEM IVA, E ISSO DIZ-SE
 *
 * Em Portugal o preço mostrado ao consumidor tem de incluir os impostos. O que
 * torna isto legítimo aqui é a natureza do número: o que está na grelha é uma
 * ESTIMATIVA, não um preço de venda. O preço a sério é a proposta que o
 * profissional faz.
 *
 * REESCRITA A 30-09-2026, porque a razão que aqui estava deixou de ser verdade
 * duas vezes. Dizia que o site não podia falar de IVA por cada profissional
 * facturar no seu regime; desde 22-09-2026 a factura é uma só, da
 * `ENTIDADE_QUE_FACTURA`, sempre a 23 %. E desde 29-09-2026 o preço de cada
 * proposta já vem com a taxa da plataforma (ver `preco-do-cliente.ts`): a nota
 * antiga deixava o cliente a perguntar se a taxa ainda acrescia. Não acresce,
 * e diz-se.
 *
 * Escrita uma vez para não divergir. Já foi por não estar.
 *
 * E DESDE 01-10-2026, OS PREÇOS DAS PROPOSTAS SÃO COM IVA INCLUÍDO. "Preços de
 * referência do site: FICAM COM OS MESMOS NÚMEROS e a etiqueta «sem IVA», com
 * uma nota curta: «Na proposta, o preço já vem com IVA incluído.»" — decisão
 * do dono. A grelha continua a ser uma estimativa sem imposto; a proposta é o
 * preço final, e é isso que a nota diz. Há factura em todas as vendas.
 */
// d30 (15-11-2026): a fatura do trabalho é do parceiro, com IVA ou isenta — a proposta é o total.
export const NA_PROPOSTA_COM_IVA = "Na proposta, o preço já é o total a pagar: com IVA incluído ou isento, conforme o regime do parceiro.";

export const NOTA_DE_PRECO = {
  /** Uma linha, para pôr junto de uma grelha. */
  curta:
    "Valores orientativos, sem IVA. O preço de cada proposta já inclui a taxa da plataforma. " +
    NA_PROPOSTA_COM_IVA,
  /** Com a explicação de quem factura, para páginas de preços. */
  completa:
    "Valores orientativos, sem IVA. O preço a sério é a proposta que recebe, fechada " +
    `antes de o trabalho começar, e já inclui a taxa da plataforma. ${NA_PROPOSTA_COM_IVA} ` +
    DUAS_FATURAS_POR_TRABALHO_CURTA,
} as const;

/**
 * A NOTA COMPLETA PELA DATA — d163 (30-11-2026): a partir de 16-12-2026 a frase
 * das faturas é a da fatura única (`comAsFaturasDeHoje`). Antes, a de sempre.
 */
export function notaDePrecoCompleta(agora: Date): string {
  return comAsFaturasDeHoje(NOTA_DE_PRECO.completa, agora);
}

/**
 * QUEM PASSA A FACTURA, dito ao público — 30-09-2026.
 *
 * O site dizia três coisas diferentes: «emitimos fatura sempre» (/servicos),
 * «a fatura é emitida pelo profissional que escolher» (/faq) e «nem todos os
 * profissionais emitem fatura» (/contactos). Nenhuma é verdade desde
 * 22-09-2026: quem factura ao cliente é a parceira, e o imposto soma-se ao
 * preço da proposta. Uma frase, para as páginas deixarem de discordar.
 */
/*
 * COM IVA INCLUÍDO DESDE 01-10-2026 — o preço da proposta já leva os 23 %, e
 * há factura em todas as vendas. Dizia «os valores são apresentados sem IVA;
 * se pedir factura, acrescem 23 %».
 * E desde 26-10-2026 sem o nome da parceira (decisão do dono): só a categoria.
 */
/**
 * Desde 15-11-2026 (d10): duas faturas por trabalho. Desde 16-12-2026 (d163):
 * uma só, do parceiro, pelo total (`faturasPorTrabalho`).
 */
export function faturaEmPalavras(agora: Date = new Date()): string {
  if (!novoModeloEmVigor(agora)) return FACTURA_EM_PALAVRAS_ANTIGA;
  return faturasPorTrabalho(agora);
}

/** O ramo antigo de `faturaEmPalavras` (antes de 15-11-2026). */
export const FACTURA_EM_PALAVRAS_ANTIGA =
  `O preço de cada proposta vem com IVA incluído (${IVA_EM_PALAVRAS}) e já inclui a taxa da ` +
  "plataforma. Há fatura em todas as vendas, com o seu NIF se o quiser na fatura.";

/**
 * AS EMPRESAS DESDE 15-11-2026 — d16 (texto J das Vendas). Os pedidos frequentes
 * seguem pelo Trabalho CLYON, que fica no modelo de antes: um só caminho, uma
 * fatura por trabalho. Antes da data, a frase geral de sempre.
 */
export const PAGAMENTO_DAS_EMPRESAS_NO_NOVO_MODELO =
  "Para pedidos frequentes — condomínios, imobiliárias, alojamento local, escritórios — combinamos " +
  "consigo um só caminho: o pedido é organizado pela CLYON, paga por transferência ou referência " +
  "Multibanco e recebe uma fatura por trabalho, com o NIF da empresa. Quem faz o trabalho é sempre um " +
  "parceiro independente da sua zona; a CLYON organiza o pedido, o acordo e a fatura.";

/** O pagamento e a fatura em /empresas, pela data do modelo. */
export function pagamentoDasEmpresas(agora: Date = new Date()): string {
  return novoModeloEmVigor(agora)
    ? PAGAMENTO_DAS_EMPRESAS_NO_NOVO_MODELO
    : `${FACTURA_EM_PALAVRAS_ANTIGA} Para a fatura levar o NIF da empresa, diga-o no pedido.`;
}

/**
 * COMO SE PAGA, quando ainda não se sabe a forma que o cliente vai escolher.
 *
 * As páginas públicas diziam «MB Way, Revolut e Novo Banco, após o serviço»
 * (/faq) e «MB WAY, transferência ou numerário» (/servicos) — nenhuma das duas
 * é o que a plataforma faz. As formas são as de `forma-de-pagamento.ts`, e é
 * lá que se escolhe; isto é só a explicação de antes da escolha.
 *
 * EM DINHEIRO, DESDE 01-10-2026: o cliente paga ao profissional o preço com
 * IVA e não paga nada à parte; o IVA e a comissão é o profissional que os
 * entrega à CLYON (`divida-do-profissional.ts`). Dizia «paga à parte, por
 * referência, a comissão da CLYON» — o modelo de antes do corte.
 *
 * ⚠️ SÃO DUAS FORMAS porque `PAGAR_DEPOIS_LIGADO` está desligado. No dia em que
 * o pós-recolha abrir, esta frase tem de ganhar a terceira.
 */
const COMO_SE_PAGA_NO_MODELO_ANTIGO =
  "No pedido escolhe como prefere pagar: pela plataforma — depois de aceitar a proposta " +
  "recebe uma referência MB WAY ou Multibanco, e o valor fica com a CLYON até confirmar " +
  "que o trabalho está feito; só então é entregue ao parceiro — ou em dinheiro, ao " +
  "parceiro, no fim do trabalho: o mesmo preço, com IVA incluído, sem nada a pagar à parte.";
/** O de sempre (a Vitória ainda o lê — o I&D troca-o pelo `comoSePaga`). */
export const COMO_SE_PAGA = COMO_SE_PAGA_NO_MODELO_ANTIGO;

/**
 * DESDE 15-11-2026 (d10): o cliente paga ao parceiro, e há duas faturas. A
 * frase vem de `pagar-ao-parceiro.ts`, a mesma do simulador e do pedido.
 * Desde 16-12-2026 (d163): uma só fatura, do parceiro (`asFaturasAoCliente`).
 */
export function comoSePaga(agora: Date = new Date()): string {
  return novoModeloEmVigor(agora)
    ? `${PAGA_DIRETAMENTE_AO_PARCEIRO} ${SO_PARA_OS_DADOS_DO_PEDIDO} ${asFaturasAoCliente(agora)}`
    : COMO_SE_PAGA_NO_MODELO_ANTIGO;
}

/**
 * O prazo de resposta, num sítio só.
 *
 * Estava escrito à mão em 104 sítios de 41 ficheiros, e por isso divergiu: a
 * homepage prometia 6 horas no hero e, dois ecrãs abaixo, anunciava "<48h" em
 * letra gigante — na secção cujo título é "Construída para inspirar
 * confiança". O cartão dos 48h chegava a contradizer-se a si próprio, com a
 * descrição a dizer "confirmação de data no próprio dia".
 *
 * Quem compara os dois números não conclui que um deles está errado. Conclui
 * que a casa não sabe quanto tempo demora a responder — e é isso que custa o
 * pedido.
 *
 * Todo o resto do site já dizia 6 horas; o 48 era o caso isolado. Fica aqui
 * para a próxima mudança ser uma linha e não uma caça. (O comentário estava
 * por cima da `NOTA_DE_PRECO`, a descrever a constante errada; desceu para
 * aqui a 30-09-2026.)
 */
export const PRAZO_DE_RESPOSTA = {
  /** Para texto corrido: "Orçamento gratuito em 6 horas." */
  porExtenso: "6 horas",
  /** Para selos e números em destaque. */
  curto: "<6h",
  /**
   * "Propostas em menos de 6 horas" — a primeira metade da promessa do prazo
   * (PROMESSA_DO_PRAZO, promessas-publicas.ts). Dizia «Resposta em…»: o que
   * chega são propostas, e a promessa aprovada a 28-10-2026 (d1) diz assim.
   */
  frase: "Propostas em menos de 6 horas",
} as const;
