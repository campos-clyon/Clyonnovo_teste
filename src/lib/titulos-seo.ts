import { emTerra } from "./preposicao-da-terra";
import { ENTULHO_ATE_10_SACOS, PRECOS, RECOLHA_MINIMA_DOS_MOVEIS } from "./precos-publicos";
import { comIva, euros } from "./quanto-custa";

/**
 * OS TÍTULOS QUE O GOOGLE MOSTRA INTEIROS.
 *
 * O Google corta o título por volta dos 60 caracteres, e o que fica de fora
 * não desaparece em silêncio: ele reescreve o que sobra com pedaços da
 * página. Foi o que aconteceu em Lisboa — «Recolha de Móveis em Lisboa —
 * Hoje ou Amanhã, 40 – 120 € | CLYON» tem 64, o Google cortou o «€ | CLYON»,
 * e o resultado mostrava «40 – 120», um intervalo sem unidade que não quer
 * dizer nada a quem está a decidir onde clicar.
 *
 * O `layout.tsx` acrescenta « | CLYON» a tudo (`template: "%s | CLYON"`), e
 * esses oito caracteres contam. Por isso o que se escreve aqui tem de caber
 * em 52 — e `comExtra` garante-o por construção, deitando fora a parte
 * dispensável em vez de deixar o Google escolher por nós.
 */

export const LIMITE_DO_GOOGLE = 60;

/** O que o template do layout acrescenta a todos os títulos. */
export const SUFIXO_DA_MARCA = " | CLYON";

/** O título completo, como aparece no separador e no Google. */
export function tituloCompleto(titulo: string): string {
  return `${titulo}${SUFIXO_DA_MARCA}`;
}

/** Cabe no Google depois de a marca ser acrescentada? */
export function cabeNoGoogle(titulo: string): boolean {
  return tituloCompleto(titulo).length <= LIMITE_DO_GOOGLE;
}

/**
 * A base com o extra atrás, quando o conjunto cabe; só a base, quando não.
 *
 * O extra é sempre a parte que se pode perder — o preço, o prazo — e a base
 * é a que não se pode: o serviço e a terra. Assim uma terra de nome comprido
 * perde o preço em vez de perder o nome.
 */
export function comExtra(base: string, extra: string): string {
  return comOPrimeiroQueCabe(base, extra);
}

/** O primeiro título inteiro que cabe nos 60 (com a marca); senão, o de reserva. */
export function primeiroQueCabe(titulos: string[], reserva: string): string {
  return titulos.find(cabeNoGoogle) ?? reserva;
}

/** Como `comExtra`, mas tenta os extras por ordem e fica com o primeiro que cabe. */
export function comOPrimeiroQueCabe(base: string, ...extras: string[]): string {
  for (const extra of extras) {
    const completo = `${base} — ${extra}`;
    if (cabeNoGoogle(completo)) return completo;
  }
  return base;
}

/*
 * O PREÇO VAI COM «+ IVA» (14-10-2026). «Deixe o preço sem IVA mas com a
 * informação» — os 50 títulos de cidade diziam «40 – 120 €» e o cliente via
 * 23 % a mais na proposta. Onde «+ IVA» não cabe, o título leva outra coisa,
 * e não o número sozinho.
 */
/*
 * UM SÓ PADRÃO PARA O PREÇO NO TÍTULO — d177 (01-12-2026, o CEO e o dono).
 *
 * Entre 27 e 30-11 os títulos de móveis misturavam três formas («15–65 €/Peça + IVA»,
 * «Desde 60 € + IVA» e «60 € + IVA = 73,80 €» sem «desde», que parecia um preço fixo).
 * Agora o preço no título diz sempre «desde» e nunca o sem IVA sozinho (d13):
 *   1. o par, quando cabe — «desde 60 € + IVA = 73,80 €» (d13, d21, d26);
 *   2. senão, só o com IVA — «desde 73,80 € c/ IVA», a forma do entulho (d9);
 *   3. senão, o benefício — «Propostas Grátis».
 * Nas páginas de cidade dos móveis o par com «desde» não cabe ao lado de «Recolha de Móveis
 * em <terra>»; fica a 2. A peça (desde 15 € + IVA) vai na descrição, com o mínimo.
 */
// «desde 73,80 € c/ IVA» — a recolha mínima dos móveis, com IVA (d177).
const MOVEIS_DESDE_COM_IVA = `desde ${euros(comIva(RECOLHA_MINIMA_DOS_MOVEIS))} c/ IVA`;
const SEM_PRECO = "Propostas Grátis";

/*
 * d21 (29-11-2026, o CEO e o dono): o preço no título, o sem IVA e o com IVA ao lado — a recolha
 * mínima, das fontes. «60 € + IVA = 73,80 €» é a forma da d13 (o par entre parênteses não cabe nos 60).
 */
const DESDE_COM_IVA_AO_LADO = (v: number) => `desde ${v} € + IVA = ${euros(comIva(v))}`;
/**
 * O título de /recolha-de-moveis: «Recolha de Móveis Usados em Lisboa e Setúbal».
 * d177 (01-12-2026): «Lisboa» volta ao título (a d21 tinha-o trocado pelo preço, e a procura é
 * «recolha de móveis lisboa»). O preço com o IVA ao lado não cabe nos 60 com Lisboa e «Usados»:
 * vai na descrição (DESCRICAO_DO_HUB_DOS_MOVEIS).
 */
/*
 * d232 (06-12-2026, o CEO e o dono): o preço
 * de entrada com IVA volta ao título, a seguir a «Lisboa» — «desde 73,80 € c/ IVA», a recolha
 * mínima, das fontes (nunca o sem IVA sozinho). Fica a primeira forma que cabe nos 60.
 */
export const TITULO_DO_HUB_DOS_MOVEIS = primeiroQueCabe(
  [
    `Recolha de Móveis Usados em Lisboa — ${MOVEIS_DESDE_COM_IVA}`,
    `Recolha de Móveis Usados Lisboa ${MOVEIS_DESDE_COM_IVA}`,
    `Recolha de Móveis Usados — ${MOVEIS_DESDE_COM_IVA}`,
  ],
  "Recolha de Móveis Usados em Lisboa e Setúbal",
);

/*
 * /recolha-gratuita-de-moveis-usados — d232 (06-12-2026). A página responde a quem quer DOAR (as
 * instituições e a recolha de monos das câmaras são de graça; a CLYON não). O título diz as duas
 * vias, sem prometer «grátis» à CLYON: doar, ou a recolha por um parceiro desde o mínimo com IVA.
 */
export const TITULO_DA_RECOLHA_GRATUITA = primeiroQueCabe(
  [`Doar Móveis Usados ou Recolha ${MOVEIS_DESDE_COM_IVA}`],
  "Doar Móveis Usados em Lisboa: Quem Recolhe de Graça",
);

/*
 * O ENTULHO PELO PREÇO DE ENTRADA — 27-10-2026 (d9). «desde 120 €/m³» assustava
 * quem tem cinco ou dez sacos. No título o par sem/com IVA não cabe: vai só o
 * valor com IVA, «c/ IVA», nunca o sem IVA sozinho. Sai das constantes.
 */
export const ENTULHO_DESDE_COM_IVA = `desde ${euros(comIva(ENTULHO_ATE_10_SACOS.minimo))} c/ IVA`; // "desde 49,20 € c/ IVA"

/*
 * MONOS: «CÂMARA OU DE CASA» — 31-10-2026 (d7). Nestes cinco concelhos a
 * pesquisa pergunta pela recolha da Câmara, e o título igual ao das páginas de
 * móveis não lhe respondia (impressões sem cliques, ou a de móveis à frente).
 * O título e a descrição dizem as duas vias; as outras 21 páginas de monos
 * ficam como estavam, para comparar.
 */
export const MONOS_CAMARA_OU_DE_CASA = ["cascais", "oeiras", "odivelas", "sintra", "queluz"] as const;

export function monosCamaraOuDeCasa(citySlug: string): boolean {
  return (MONOS_CAMARA_OU_DE_CASA as readonly string[]).includes(citySlug);
}

/*
 * A TERRA JUNTA NO TÍTULO — 17-11-2026 (d68).
 *
 * /recolha-moveis-amora faz 301 para a do Seixal desde a d13, e a página do
 * Seixal já tinha a secção da Amora — mas o título, a descrição e o H1 só
 * diziam «no Seixal», e quem procura «recolha de móveis Amora» não via a terra
 * no Google. Nestas páginas a terra junta vai ao lado do concelho: «no Seixal
 * e na Amora». Chave: o caminho da página (sem a barra). Valor: a terra.
 */
export const TERRA_JUNTA_NO_TITULO: Readonly<Record<string, string>> = {
  "recolha-moveis-seixal": "Amora",
};

/** «no Seixal e na Amora» na página que fala da terra junta; senão «no Seixal». */
export function emTerraDaPagina(serviceSlug: string, citySlug: string, cityName: string): string {
  const terra = TERRA_JUNTA_NO_TITULO[`${serviceSlug}-${citySlug}`];
  return terra ? `${emTerra(cityName)} e ${emTerra(terra)}` : emTerra(cityName);
}

/*
 * OS TÍTULOS PRÓPRIOS — 23-11-2026 (d96).
 *
 * As 15 páginas de cidade que o Google pôs de lado («Rastreada, mas não
 * indexada») e três com muitas impressões e poucos cliques têm um título
 * escrito para elas, que responde primeiro à pergunta de quem procura (a
 * recolha da Câmara ou da junta dali) e depois diz quando vale um parceiro.
 * Têm «:» em vez de « — », por isso não passam por `comOPrimeiroQueCabe`.
 * Lidos antes das regras gerais; um que não caiba nos 60 cai na regra geral.
 *
 * /recolha-moveis-lisboa: o título da d5 de 23-11 (o benefício, sem o preço); a d96 pôs o «desde» da
 * peça e a d2 de 24-11 repõe o benefício. O mínimo com IVA vai na descrição.
 *
 * /recolha-monos-cascais: a Cascais Ambiente dá prazos que se contradizem (24 h
 * no folheto, 24 ou 48 h de antecedência na página do serviço) — vai a versão
 * sem prazo.
 */
export const TITULO_PROPRIO: Readonly<Record<string, string>> = {
  "recolha-monos-odivelas": "Monos em Odivelas: Junta Grátis ou Parceiro em Casa",
  "recolha-monos-sesimbra": "Monos em Sesimbra: Câmara Grátis ou Parceiro em Casa",
  "recolha-monos-montijo": "Monos no Montijo: Câmara Grátis ou Parceiro em Casa",
  "recolha-monos-carnaxide": "Monos em Carnaxide: Grátis até 1 m³ ou de Casa",
  "recolha-monos-olivais": "Monos nos Olivais: Câmara Grátis ou Parceiro em Casa",
  "esvaziamento-casas-almada": "Esvaziamento de Casas em Almada e Cacilhas",
  "esvaziamento-casas-seixal": "Esvaziamento de Casas no Seixal, Amora e Corroios",
  "esvaziamento-casas-oeiras": "Esvaziamento de Casas em Oeiras e Algés",
  "esvaziamento-casas-barreiro": "Esvaziamento de Casas no Barreiro e no Lavradio",
  "esvaziamento-casas-queluz": "Esvaziamento de Casas em Queluz, Belas e Massamá",
  "esvaziamento-casas-monte-abraao": "Esvaziamento de Casas em Monte Abraão e Massamá",
  "esvaziamento-casas-alcochete": "Esvaziamento de Casas em Alcochete e no Samouco",
  "esvaziamento-casas-carnaxide": "Esvaziamento de Casas em Carnaxide e Queijas",
  "esvaziamento-casas-olivais": "Esvaziamento de Casas nos Olivais e na Encarnação",
  "recolha-entulho-loures": "Recolha de Entulho em Loures: SIMAR ou a Saco",
  // d177 (01-12-2026): volta a via grátis da Câmara, que é o que mais se procura, e o parceiro como a
  // outra via (a CLYON não diz que é grátis). A d21 tinha posto o preço; ele fica na descrição.
  "recolha-monos-lisboa": "Monos em Lisboa: Câmara Grátis ou Parceiro em Casa",
  // d26 (30-11-2026): o serviço e o preço sem IVA com o com IVA ao lado; a Cascais Ambiente só no corpo da página.
  // d177: com «Recolha», como Loures.
  "recolha-monos-cascais": `Monos em Cascais: Recolha ${DESDE_COM_IVA_AO_LADO(PRECOS.recolha_monos.minimo ?? RECOLHA_MINIMA_DOS_MOVEIS)}`,
  "recolha-monos-loures": `Monos em Loures: Recolha ${DESDE_COM_IVA_AO_LADO(PRECOS.recolha_monos.minimo ?? RECOLHA_MINIMA_DOS_MOVEIS)}`,
  "recolha-moveis-lisboa": "Recolha de Móveis em Lisboa: De Casa, Sem Esperar",
};

/**
 * O título de uma página de cidade + serviço.
 *
 * Sem « | CLYON»: quem o acrescenta é o template do layout. Escrevê-lo aqui
 * dá «… | CLYON | CLYON», que é o que oito páginas do site mostravam no
 * Google.
 */
export function tituloDaCidade(
  serviceName: string,
  cityName: string,
  serviceSlug: string,
  citySlug: string,
): string {
  const proprio = TITULO_PROPRIO[`${serviceSlug}-${citySlug}`];
  if (proprio && cabeNoGoogle(proprio)) return proprio;

  if (serviceSlug === "recolha-moveis") {
    const base = `Recolha de Móveis ${emTerra(cityName)}`;
    /*
     * 30-09-2026: Lisboa e Almada diziam «— Hoje, 40 – 120 €». A CLYON não
     * pode prometer a recolha hoje: o que cumpre é o prazo das propostas, e a
     * data combina-se com o profissional. O prazo com o preço não cabe nos
     * 60 caracteres, e o preço pesa mais no clique — ficam como as outras
     * cidades. 27-10-2026 (d12): Setúbal dizia «…, em 6h»; o prazo diz-se
     * sempre «em menos de 2 horas», e isso vai na descrição.
     */
    /*
     * d68: com a terra junta, «no Seixal e na Amora» com o preço não cabe nos
     * 60; vai «Seixal e Amora» — o preço pesa mais no clique do que o artigo.
     * O H1 e a descrição dizem-no por inteiro (`emTerraDaPagina`).
     */
    const terraJunta = TERRA_JUNTA_NO_TITULO[`${serviceSlug}-${citySlug}`];
    if (terraJunta) {
      const curta = `Recolha de Móveis ${cityName} e ${terraJunta}`;
      for (const extra of [MOVEIS_DESDE_COM_IVA, SEM_PRECO]) {
        for (const b of [`Recolha de Móveis ${emTerraDaPagina(serviceSlug, citySlug, cityName)}`, curta]) {
          if (cabeNoGoogle(`${b} — ${extra}`)) return `${b} — ${extra}`;
        }
      }
      return `Recolha de Móveis ${emTerraDaPagina(serviceSlug, citySlug, cityName)}`;
    }
    // Lisboa tem título próprio desde a d96 (TITULO_PROPRIO, em cima); a d5 dava «De Casa, Sem Esperar».
    // d177: «desde 73,80 € c/ IVA» ou, nos nomes compridos, «Propostas Grátis» (ver em cima).
    return comOPrimeiroQueCabe(base, MOVEIS_DESDE_COM_IVA, SEM_PRECO);
  }

  // 23-11-2026 (d5, da d7 de 22/11): o Seixal de monos diz as três terras que procuram.
  if (serviceSlug === "recolha-monos" && citySlug === "seixal") {
    const t = "Recolha de Monos no Seixal, Amora e Corroios";
    if (cabeNoGoogle(t)) return t;
  }

  if (serviceSlug === "recolha-monos" && monosCamaraOuDeCasa(citySlug)) {
    // 31-10-2026 (d7): quem procura nestes concelhos pergunta pela Câmara.
    const titulo = `Recolha de Monos ${emTerra(cityName)}: Câmara ou de Casa`;
    return cabeNoGoogle(titulo) ? titulo : `Monos ${emTerra(cityName)}: Câmara ou de Casa`;
  }

  if (serviceSlug === "recolha-monos") {
    const base = `Recolha de Monos ${emTerra(cityName)}`;
    // A alternativa à câmara é a promessa que ganha esta pesquisa: quem já
    // descobriu que a recolha municipal demora semanas procura exactamente
    // isto. Vale mais do que o preço no título.
    // 27-10-2026 (d9): o que a Câmara não faz — de dentro de casa, sem esperar.
    // Igual nas 26 terras; sem «em 6h» no título (o prazo vai na descrição).
    return comOPrimeiroQueCabe(base, "De Casa, Sem Esperar", "Sem Esperar a Câmara");
  }

  if (serviceSlug === "recolha-entulho") {
    /*
      SEM BIG BAGS NO TÍTULO — é o que aparece no Google.

      Prometia «Big Bags» a quem procurava, e a CLYON não os tem: a recolha é
      a saco de 25 a 30 kg. Um título que promete o que a página não cumpre traz
      cliques que se perdem no primeiro parágrafo. Ver `sacos-de-entulho.ts`.
    */
    const base = `Recolha de Entulho ${emTerra(cityName)}`;
    // 27-10-2026 (d9): o preço de entrada com IVA, ou «a Saco ou a Granel».
    return comOPrimeiroQueCabe(base, ENTULHO_DESDE_COM_IVA, "a Saco ou a Granel");
  }

  return comExtra(`${serviceName} ${emTerra(cityName)}`, SEM_PRECO);
}

/**
 * O título de uma página de mudanças numa terra: «Mudanças em Almada: preço à hora e propostas».
 *
 * d196 (03-12-2026, «top 10 nas mudanças»): a palavra-chave primeiro e sem o valor no título. Desde
 * a d177 levava «— desde 45 €/h + IVA = 55,35 €/h», o mesmo par nas 26 cidades, que gastava o
 * título todo em números e repetia o que a descrição já diz. O preço («desde X € + IVA (Y € com
 * IVA)») fica na descrição e na página, pelo preço público (`preco-publico-das-mudancas.ts`).
 */
export const DEPOIS_DA_TERRA_NA_MUDANCA = ["preço à hora e propostas", "preço à hora"] as const;

export function tituloDaMudanca(nome: string): string {
  const base = `Mudanças ${emTerra(nome)}`;
  for (const extra of DEPOIS_DA_TERRA_NA_MUDANCA) {
    if (cabeNoGoogle(`${base}: ${extra}`)) return `${base}: ${extra}`;
  }
  return base;
}
