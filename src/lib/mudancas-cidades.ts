/**
 * Dados por cidade para as páginas /mudancas/[cidade].
 *
 * Cada cidade tem conteúdo genuinamente diferente — rotas comuns, pontos de referência locais, FAQ específico e
 * schema.org LocalBusiness com areaServed. É o padrão do pSEO que o
 * Fixando/Habitissimo usam para ranquear em long-tails ("mudanças
 * alcochete", "mudanças barreiro").
 *
 * Para adicionar uma cidade nova: copia um objeto existente, muda os
 * campos. Não é preciso mexer em código.
 *
 * NÃO HÁ PREÇOS AQUI — decisão de 22-08-2026
 *
 * Este ficheiro tinha `precoMin`/`precoMax` por cidade (de 140 a 220 € de
 * piso) e eram esses números que alimentavam o herói, o cartão de faixa, a
 * meta description e o `AggregateOffer` das treze páginas indexadas.
 * O motor factura a mudança a partir de 490 € — sete horas a 70 €/h. Eram
 * 340 € de diferença entre o que o Google mostrava e o que a factura dizia,
 * multiplicados por treze páginas.
 *
 * Os campos foram removidos, e não substituídos por outro número: enquanto o
 * site e o motor não estiverem alinhados, a mudança anuncia orçamento
 * personalizado. As FAQ "quanto custa" ficaram — a pergunta é real e traz
 * tráfego — mas respondem com o que faz variar o preço, não com um valor.
 *
 * E DESDE 13-10-2026 HÁ UM PREÇO QUE SE PODE DIZER: a tabela à hora do dono
 * (`tabela-das-mudancas.ts`) — o mesmo número no site e no motor. As FAQ
 * dizem-no, a partir da constante; e continua a não haver faixa por cidade.
 *
 * DESDE 11-11-2026 CADA PARCEIRO TEM O SEU PREÇO: as FAQ dizem o modelo, sem
 * número (`modelo-da-mudanca.ts`); o «desde» real está no topo da página.
 */

import { PRAZO_DAS_PROPOSTAS } from "./prazo-das-propostas";
import { MODELO_DA_MUDANCA_CURTO } from "./modelo-da-mudanca";
// Sem «@/»: o next.config e o middleware lêem este ficheiro (ver a nota abaixo).
import { TERRAS_JUNTAS_AO_CONCELHO } from "./paginas-consolidadas";

export interface CidadeMudanca {
  /** slug URL, ex.: "alcochete" — usado em /mudancas/[slug] */
  slug: string;
  /** Nome oficial, ex.: "Alcochete" */
  nome: string;
  /** Distrito, ex.: "Setúbal" */
  distrito: string;
  // 30-09-2026: aqui estavam `distanceKm` e `tempoMedio`, a distância à
  // «base CLYON» em Fernão Ferro. A CLYON é uma plataforma: quem faz a
  // mudança é um profissional da zona, a partir da base dele. Os números
  // eram internos e nem batiam com os de cidades-local.ts (Montijo a 6 km
  // aqui e a 16 km lá, Sesimbra a 25 e a 12).
  //
  // ESTE FICHEIRO NÃO IMPORTA NADA, de propósito: o next.config.ts importa-o
  // (getAllCidadeSlugs) e não resolve os caminhos «@/…» que seo-data usa.
  // Por isso o prazo «6 horas» está escrito à mão aqui, e só aqui.
  /** Coordenadas para schema.org */
  geo: { lat: number; lng: number };
  // Aqui estavam `precoMin`/`precoMax`. Ver a nota no topo do ficheiro: o
  // site anunciava a partir de 150 € e o motor factura a partir de 490 €.
  /** Rotas mais comuns a partir desta cidade */
  rotasComuns: string[];
  /** Zonas / pontos de referência conhecidos da cidade */
  landmarks: string[];
  /** Curiosidade ou desafio logístico local (parking, ruas estreitas, etc.) */
  desafio: string;
  /** FAQ específico da cidade (2-3 perguntas) */
  faqs: Array<{ pergunta: string; resposta: string }>;
  /** Testemunho — deixa null se não tiveres real ainda */
  testemunho: { autor: string; texto: string; rating: number } | null;
  /** URLs de páginas relacionadas para internal linking (cidades vizinhas) */
  cidadesVizinhas: string[]; // slugs
  /**
   * d96 (23-11-2026): o texto corrido da cidade, em parágrafos, mostrado depois do
   * herói («Mudar no Seixal: o que convém saber»). Sem preços: o preço sai do
   * cartão do topo (a lista de parceiros).
   */
  textoLocal?: string[];
  /**
   * d96: a abertura da description desta cidade («Mudanças no Seixal, da Amora a
   * Fernão Ferro»), a que a página junta o preço vivo da lista, e a frase que
   * segue se couber.
   */
  descricaoLocal?: { abertura: string; depois: string };
  /** d96: a linha de baixo do cartão desta cidade em /mudancas (era «Propostas em menos de 6 horas» nas 23). */
  linhaNoHub?: string;
  /**
   * d196 (03-12-2026): a abertura do herói, própria da cidade. Sem ela, a frase geral
   * («Mudanças residenciais e comerciais em X por parceiros da zona…»).
   */
  intro?: string;
  /**
   * d196: o guia da cidade, em secções (os acessos e percursos, os bairros e os prédios,
   * o estacionamento e a autorização da câmara). Só factos que se podem confirmar: sem
   * tempos de viagem, sem distâncias, sem taxas, sem testemunhos, sem números de mudanças.
   */
  guiaLocal?: Array<{ titulo: string; paragrafos: string[] }>;
  /** d196: as freguesias do concelho (ou a da página), pelos nomes oficiais desde 2013. */
  freguesias?: string[];
}

/**
 * Todas as cidades com texto de mudanças, incluindo as terras que se
 * juntaram ao concelho a 28-10-2026 (d13). O texto delas fica aqui para o dia
 * em que se desfaça a junção — basta tirar a terra de
 * `TERRAS_JUNTAS_AO_CONCELHO` —, mas ninguém lê esta lista por fora: as
 * páginas, os links e os redirects lêem `CIDADES_MUDANCAS`.
 */
const TODAS_AS_CIDADES_MUDANCAS: CidadeMudanca[] = [
  {
    slug: "lisboa",
    nome: "Lisboa",
    distrito: "Lisboa",
    geo: { lat: 38.7223, lng: -9.1393 },
    rotasComuns: [
      "Lisboa → Cascais",
      "Lisboa → Oeiras",
      "Lisboa → Almada (ponte 25 de Abril)",
      "Lisboa → Sintra",
    ],
    landmarks: [
      "Alfama e Graça — ruas estreitas exigem carrinha pequena",
      "Chiado, Bairro Alto — restrições de circulação em horas de ponta",
      "Parque das Nações — acessos fáceis, ideal para mudanças rápidas",
      "Alvalade, Areeiro — prédios antigos, muitos sem elevador",
    ],
    desafio:
      "Lisboa central tem ruas apertadas em Alfama, Graça e Bairro Alto — pedem carrinha de dimensão adequada e, às vezes, cordas de descida quando o acesso pela escada não é viável — diga-o no pedido. Zonas ZER (Zona de Emissões Reduzidas) exigem veículos compatíveis.",
    faqs: [
      {
        pergunta: "Fazem mudanças na Baixa e Chiado com restrições de acesso?",
        resposta:
          "Sim. O parceiro pode tratar da licença de estacionamento (EMEL ou câmara) em zonas de acesso condicionado como Chiado, Baixa e Bairro Alto; o custo vem discriminado na proposta.",
      },
      // d196: duas perguntas que só se fazem em Lisboa.
      {
        pergunta: "Vivo num prédio antigo sem elevador em Alfama ou na Graça. Como corre a mudança?",
        resposta:
          "Tudo desce pela escada, e os móveis grandes quase sempre desmontados, porque as escadas destes prédios são estreitas e com curvas. Se a carrinha não chega à porta, as peças vão a pé até à rua onde ela pode parar. Diga no pedido o andar, a largura da escada (se souber) e onde a carrinha consegue ficar: o parceiro conta com mais pessoas ou mais horas, e isso fica na proposta.",
      },
      {
        pergunta: "Posso mudar de Lisboa para a Margem Sul no mesmo pedido?",
        resposta:
          "Sim, é uma das mudanças mais comuns: pela ponte 25 de Abril para Almada, o Seixal ou Setúbal, ou pela Vasco da Gama para o Montijo, Alcochete ou a Moita. A portagem paga-se ao entrar em Lisboa e entra na proposta, com os km pela tarifa do parceiro.",
      },
      {
        pergunta: "Quanto custa uma mudança dentro de Lisboa?",
        resposta:
          "Depende do volume, da complexidade dos acessos e da distância entre as duas moradas — e a mudança paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + `: no simulador vê os parceiros, a nota e o preço de cada um. Prédios sem elevador em bairros antigos como Alfama ou Graça exigem subida manual e mais tempo, e isso pesa. Diga a tipologia e as duas moradas: recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
    ],
    // 30-09-2026: estava aqui um testemunho de «Mariana R., Chiado» que não
    // existe em reviews-data.ts. Testemunho que não se pode mostrar de onde
    // veio não entra.
    testemunho: null,
    cidadesVizinhas: ["oeiras", "cascais", "sintra", "almada"],
    linhaNoHub: "De Alfama ao Parque das Nações, com licença de estacionamento",
    // d196 (03-12-2026): o texto próprio de Lisboa.
    intro:
      "De um T1 em Arroios para uma casa em Benfica, ou de Campo de Ourique para a outra margem do Tejo: em Lisboa cada bairro tem as suas escadas, as suas ruas e o seu estacionamento. Diga as duas moradas e compare as propostas de parceiros aprovados com atividade na cidade.",
    guiaLocal: [
      {
        titulo: "Os bairros e os prédios",
        paragrafos: [
          "Lisboa tem quase todos os tipos de casa, e a mudança depende disso. Em Alfama, na Mouraria, no Castelo e na Graça as ruas são estreitas e inclinadas, há becos e escadinhas onde nenhuma carrinha entra, e muitos prédios antigos de três ou quatro pisos não têm elevador. Na Baixa, de traçado pombalino, as ruas são direitas, mas há pouco sítio para parar e o trânsito é condicionado.",
          "Nas Avenidas Novas, em Arroios, no Areeiro e em Campo de Ourique, os prédios da primeira metade do século XX têm muitas vezes elevadores estreitos, onde um roupeiro ou um sofá de três lugares não entra: desmonta-se ou desce pela escada. No Parque das Nações, em Telheiras, no Alto do Lumiar e nos Olivais os prédios são mais recentes, com elevadores maiores e, muitas vezes, garagem com acesso para a carga.",
        ],
      },
      {
        titulo: "Acessos e percursos",
        paragrafos: [
          "Para a Margem Sul, o Tejo atravessa-se pela ponte 25 de Abril (A2), na direção de Almada, do Seixal e de Setúbal, ou pela ponte Vasco da Gama (A12), na direção do Montijo e de Alcochete; nas duas, a portagem cobra-se no sentido de Lisboa. Para Oeiras e Cascais sai-se pela A5 ou pela Marginal, para a Amadora e Sintra pelo IC19, e a Segunda Circular e a CRIL ligam estas saídas por dentro.",
          "Dentro da cidade, uma mudança que começa cedo apanha as ruas mais livres e os lugares de cargas e descargas ainda vazios — e numa mudança paga à hora, o tempo à espera de um lugar também conta.",
        ],
      },
      {
        titulo: "Estacionar e a autorização para ocupar a via pública",
        paragrafos: [
          "É o que mais vezes se esquece numa mudança em Lisboa. Na maior parte da cidade o estacionamento é pago e gerido pela EMEL, e os lugares de cargas e descargas têm horário. Reservar lugares à porta ou ocupar parte da rua com a carrinha durante a carga pede autorização da Câmara Municipal de Lisboa, pedida com antecedência.",
          "No Bairro Alto, em Alfama, no Castelo e noutras zonas históricas, o acesso de carros é condicionado a moradores e a cargas e descargas. Diga no pedido se já tem a autorização ou se quer que o parceiro trate dela: o custo, quando existe, vem na proposta.",
        ],
      },
    ],
    freguesias: [
      "Ajuda", "Alcântara", "Alvalade", "Areeiro", "Arroios", "Avenidas Novas", "Beato", "Belém",
      "Benfica", "Campo de Ourique", "Campolide", "Carnide", "Estrela", "Lumiar", "Marvila", "Misericórdia",
      "Olivais", "Parque das Nações", "Penha de França", "Santa Clara", "Santa Maria Maior", "Santo António",
      "São Domingos de Benfica", "São Vicente",
    ],
  },
  {
    slug: "alcochete",
    nome: "Alcochete",
    distrito: "Setúbal",
    geo: { lat: 38.7548, lng: -8.9694 },
    rotasComuns: [
      "Alcochete → Lisboa (ponte Vasco da Gama)",
      "Alcochete → Montijo",
      "Alcochete → Barreiro",
      "Alcochete → Setúbal",
    ],
    landmarks: [
      "Centro histórico — casas baixas com bom acesso de carrinha",
      "Zona ribeirinha — cuidado com estacionamento em época estival",
      "Passil e São Francisco — trajetos rurais",
      "Freeport Outlet e áreas comerciais — acessos rápidos pela A12",
    ],
    desafio:
      "Alcochete tem, no centro histórico junto ao rio, ruas onde a largura da carrinha conta — diga a rua no pedido, para o parceiro vir com a viatura certa.",
    faqs: [
      {
        // d196: dizia «entre 25 a 40 minutos» — um tempo de viagem que ninguém mediu. Fica o que pesa nas horas.
        pergunta: "Quanto tempo demora uma mudança de Alcochete para Lisboa?",
        resposta:
          "Depende sobretudo do volume, dos andares e do elevador nas duas moradas, e da hora a que se atravessa a ponte Vasco da Gama: fora das horas de ponta a viagem pesa menos nas horas pagas. Diga a tipologia e as duas moradas, e cada proposta diz as horas que o parceiro prevê.",
      },
      {
        pergunta: "Fazem mudanças a partir de Alcochete para o Alentejo?",
        resposta:
          "Depende do parceiro: alguns fazem rotas para fora da região, com o custo da distância na proposta. Indique o destino no pedido.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["montijo", "barreiro", "seixal", "lisboa"],
    linhaNoHub: "Vila de casas baixas, perto da Vasco da Gama",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "O concelho de Alcochete tem três freguesias — Alcochete, Samouco e São Francisco — e liga-se a Lisboa pela ponte Vasco da Gama e ao Montijo e a Setúbal pela A12. Na vila, junto ao rio, há casas baixas e ruas estreitas, onde a largura da carrinha conta; no Passil, em São Francisco e nas urbanizações à volta, moradias com portão. Para reservar o espaço da carrinha numa rua apertada do centro, a autorização é da Câmara Municipal de Alcochete.",
    ],
  },
  {
    slug: "barreiro",
    nome: "Barreiro",
    distrito: "Setúbal",
    geo: { lat: 38.6656, lng: -9.0722 },
    rotasComuns: [
      "Barreiro → Lisboa (ponte 25 de Abril)",
      "Barreiro → Seixal",
      "Barreiro → Moita",
      "Barreiro → Almada",
    ],
    landmarks: [
      "Barreiro Velho — ruas históricas e prédios antigos sem elevador",
      "Alto do Seixalinho — zona residencial nova, acessos fáceis",
      "Verderena e Santo André — prédios de anos 80/90, elevador comum",
      "Zona ribeirinha — estacionamento condicionado no verão",
    ],
    desafio:
      "O Barreiro Velho tem prédios sem elevador em ruas estreitas — nestes casos, o parceiro pode precisar de mais uma pessoa, e isso vem na proposta. As zonas novas do Alto do Seixalinho e Santo André têm boas condições de acesso.",
    faqs: [
      {
        pergunta: "Quanto custa uma mudança do Barreiro para Lisboa?",
        resposta:
          `Depende do volume, do andar e do bairro de destino em Lisboa. A portagem da ponte entra na proposta, sem surpresas. Receba propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Fazem mudanças no Barreiro Velho, onde as ruas são estreitas?",
        resposta:
          "Sim. Diga a rua no pedido, para o parceiro vir com a carrinha certa para o centro histórico. O parceiro pode tratar da licença de estacionamento (EMEL ou câmara); o custo vem discriminado na proposta.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["seixal", "moita", "almada", "lisboa"],
    linhaNoHub: "Do centro antigo ao Alto do Seixalinho",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "O Barreiro tem quatro freguesias: Alto do Seixalinho, Santo André e Verderena; Barreiro e Lavradio; Palhais e Coina; e Santo António da Charneca. O Barreiro Velho e o Lavradio têm ruas antigas e prédios baixos, muitos sem elevador; o Alto do Seixalinho e Santo André cresceram em prédios de habitação; em Santo António da Charneca, Palhais e Coina há mais moradias, com portão. Ocupar a rua com a carrinha durante a carga pede autorização da Câmara Municipal do Barreiro.",
    ],
  },
  {
    slug: "montijo",
    nome: "Montijo",
    distrito: "Setúbal",
    geo: { lat: 38.7062, lng: -8.9741 },
    rotasComuns: [
      "Montijo → Lisboa (ponte Vasco da Gama)",
      "Montijo → Alcochete",
      "Montijo → Palmela",
      "Montijo → Setúbal",
    ],
    landmarks: [
      "Centro urbano — prédios de 4-5 andares com/sem elevador",
      "Afonsoeiro e Sarilhos Grandes — moradias em zonas rurais",
      "Atalaia — zona nova de expansão residencial",
      "Base Aérea do Montijo — acessos condicionados em datas militares",
    ],
    desafio:
      "Montijo tem uma mistura de centro urbano com moradias em zonas rurais (Sarilhos, Canha). Nas moradias das zonas rurais, o acesso de carrinha deve ser confirmado antes — diga-o no pedido.",
    faqs: [
      {
        pergunta: "Quanto custa mudança no Montijo?",
        resposta:
          `Depende do volume, do andar e dos acessos. Diga a tipologia e as moradas e recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Fazem mudanças de/para o Aeroporto do Montijo?",
        resposta:
          "Sim. O pedido chega aos parceiros que trabalham na zona, incluindo as áreas próximas da futura infraestrutura aeroportuária. Descreva a mudança para receber propostas.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["alcochete", "palmela", "setubal", "lisboa"],
    linhaNoHub: "Para Lisboa pela ponte Vasco da Gama",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "O Montijo é um concelho em duas partes. A cidade e as freguesias junto ao Tejo — Montijo e Afonsoeiro, Atalaia e Alto Estanqueiro-Jardia, Sarilhos Grandes — ficam ao lado da ponte Vasco da Gama e da A12; Canha e Pegões, a leste e separadas do resto do concelho, são terras de quintas e montes, onde a morada é muitas vezes um caminho de terra. Na cidade há prédios de habitação e um centro de ruas estreitas, onde a autorização para ocupar a via é da Câmara Municipal do Montijo.",
    ],
  },
  {
    slug: "sintra",
    nome: "Sintra",
    distrito: "Lisboa",
    geo: { lat: 38.8029, lng: -9.3817 },
    rotasComuns: [
      "Sintra → Lisboa",
      "Sintra → Cascais",
      "Sintra → Mafra",
      "Sintra → Oeiras",
    ],
    landmarks: [
      "Centro histórico UNESCO — acesso muito condicionado, requer autorização",
      "Estefânia — zona residencial com prédios antigos",
      "Massamá, Queluz, Rio de Mouro — zonas urbanas densas",
      "Colares e Cabo da Roca — rotas litorais, acessos rurais",
    ],
    desafio:
      "Sintra vai desde vilas históricas com ruas medievais até bairros urbanos densos como Massamá e Queluz. No centro histórico, o acesso de veículos maiores é restrito e pede autorização da autarquia.",
    faqs: [
      {
        pergunta: "Fazem mudanças no centro histórico de Sintra?",
        resposta:
          "Sim, mas o centro histórico UNESCO tem restrições rigorosas de acesso e pede carrinhas mais pequenas. O parceiro pode tratar da licença de estacionamento (EMEL ou câmara); o custo vem discriminado na proposta.",
      },
      {
        // d196: sem o «~25 km centro-a-centro», que não é a distância de nenhuma mudança em concreto.
        pergunta: "Quanto custa uma mudança Sintra → Lisboa?",
        resposta:
          "A distância pesa no orçamento, tal como o volume e os acessos nas duas pontas. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + `, e os km pela tarifa dele: no simulador vê os parceiros, a nota e o preço de cada um. Receba propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Fazem mudanças em Colares e nas aldeias da serra?",
        resposta:
          "Sim. Em Colares, na Azóia ou em São João das Lampas as casas são muitas vezes moradias com caminho de acesso estreito ou em terra, onde uma carrinha grande não passa. Diga no pedido como se chega à porta — se há portão, rampa ou degraus — e o parceiro vem com a viatura que serve, ou conta com mais viagens.",
      },
      {
        pergunta: "Moro no Cacém e nunca há lugar à porta do prédio. O que faço?",
        resposta:
          "Peça com antecedência à Câmara Municipal de Sintra a autorização para reservar o espaço da carrinha durante a carga, ou combine com o parceiro quem a pede. Sem esse lugar, cada móvel faz o caminho a pé até onde a carrinha ficou, e numa mudança à hora isso paga-se.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["oeiras", "cascais", "lisboa"],
    linhaNoHub: "Da Vila ao Cacém e a Mem Martins",
    // d196 (03-12-2026): o texto próprio de Sintra.
    intro:
      "Da Vila, com as ruas estreitas do centro histórico, aos prédios do Cacém, de Rio de Mouro e de Mem Martins, e às moradias de Colares: Sintra é um concelho grande e muito diferente de uma ponta à outra. Diga onde mora e para onde vai, e compare as propostas de parceiros aprovados da zona.",
    guiaLocal: [
      {
        titulo: "Cada freguesia, a sua mudança",
        paragrafos: [
          "Sintra é o segundo concelho mais populoso do país, a seguir a Lisboa, e a maior parte das casas fica na faixa urbana junto à linha do comboio: Agualva e Mira-Sintra, Cacém e São Marcos, Algueirão-Mem Martins, Rio de Mouro, Massamá e Monte Abraão, Queluz e Belas. Aí são sobretudo apartamentos em prédios de vários andares, em ruas onde o estacionamento está quase sempre ocupado.",
          "A norte e a oeste muda tudo: em Colares, em São João das Lampas e Terrugem e em Almargem do Bispo, Pêro Pinheiro e Montelavar predominam as moradias e as casas de aldeia, com quintal, arrecadação e, por vezes, um caminho estreito até à porta. Nestas, o volume costuma estar também fora de casa — garagem, anexos, móveis de jardim — e convém fotografá-lo para o pedido.",
        ],
      },
      {
        titulo: "A Vila de Sintra e o centro histórico",
        paragrafos: [
          "O centro histórico faz parte da Paisagem Cultural de Sintra, Património Mundial da UNESCO. As ruas são estreitas, sobem e descem, muitas têm sentido único e o trânsito é condicionado em várias zonas, sobretudo nos dias de mais visitantes. Uma carrinha grande pode não passar: o parceiro vem numa viatura mais pequena e faz mais viagens, ou leva as peças a pé no último troço.",
        ],
      },
      {
        titulo: "Acessos, estacionamento e autorização",
        paragrafos: [
          "Para Lisboa e para a Amadora sai-se pelo IC19, que nas horas de ponta enche nos dois sentidos; para Cascais há a A16, e em Queluz e Belas a CREL (A9) liga a Oeiras e a Loures. Marcar a mudança fora dessas horas encurta o dia de trabalho.",
          "Ocupar a rua com a carrinha durante a carga, ou reservar lugares à porta, pede autorização da Câmara Municipal de Sintra. Na Vila é o primeiro passo a tratar; nos bairros de prédios é o que decide se a carrinha fica à porta ou ao fundo da rua.",
        ],
      },
    ],
    freguesias: [
      "Agualva e Mira-Sintra", "Algueirão-Mem Martins", "Almargem do Bispo, Pêro Pinheiro e Montelavar",
      "Cacém e São Marcos", "Casal de Cambra", "Colares", "Massamá e Monte Abraão", "Queluz e Belas",
      "Rio de Mouro", "Santa Maria e São Miguel, São Martinho e São Pedro de Penaferrim",
      "São João das Lampas e Terrugem",
    ],
  },
  {
    slug: "oeiras",
    nome: "Oeiras",
    distrito: "Lisboa",
    geo: { lat: 38.6979, lng: -9.3086 },
    rotasComuns: [
      "Oeiras → Lisboa",
      "Oeiras → Cascais",
      "Oeiras → Amadora",
      "Oeiras → Sintra",
    ],
    landmarks: [
      "Centro de Oeiras — prédios de anos 60/70, elevador comum",
      "Paço de Arcos — junto ao rio, boas condições de acesso",
      "Carnaxide e Linda-a-Velha — zonas residenciais densas",
      "Taguspark e zonas empresariais — mudanças de escritório comuns",
    ],
    desafio:
      "Oeiras tem muito prédio dos anos 60/70 com elevadores pequenos que só levam 2-3 caixas de cada vez — vale a pena dizer no pedido se o elevador é pequeno. Zonas empresariais (Taguspark) costumam pedir mudanças fora de horas.",
    faqs: [
      {
        pergunta: "Fazem mudanças de escritório em Oeiras?",
        resposta:
          "Sim, especialmente na zona do Taguspark e Lagoas Park. Se precisar fora do horário laboral ou ao fim de semana, para não interromper a atividade, diga-o no pedido — as propostas dizem quem o pode fazer.",
      },
      {
        // d196: sem o «~15 km», que não é a distância de nenhuma mudança em concreto.
        pergunta: "Quanto custa mudança Oeiras → Lisboa?",
        resposta:
          `O caminho é curto, mas o trânsito na A5 em horas de ponta pode alongar o serviço — por isso muitas mudanças se fazem cedo ou ao fim do dia. O valor depende do volume e dos acessos; recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Mudo de Algés para Lisboa. Preciso de autorização nas duas câmaras?",
        resposta:
          "Para reservar o lugar da carrinha ou ocupar a rua, cada câmara trata da sua: a de Oeiras na morada de origem e a de Lisboa na de destino. Diga as duas moradas no pedido e se já tratou de alguma; o parceiro diz se pede as autorizações, e o custo, se houver, vem na proposta.",
      },
      {
        pergunta: "O elevador do meu prédio é pequeno. Os móveis passam?",
        resposta:
          "Nos prédios das décadas de 60 e 70 de Algés, Linda-a-Velha e do centro de Oeiras, muitas vezes não. Os roupeiros, as camas e os sofás grandes descem desmontados ou pela escada. Peça a desmontagem e a montagem no pedido, para virem na proposta.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["cascais", "amadora", "sintra", "lisboa"],
    linhaNoHub: "Algés, Paço de Arcos e a linha",
    // d196 (03-12-2026): o texto próprio de Oeiras.
    intro:
      "De um apartamento em Algés para uma moradia em Barcarena, ou de Paço de Arcos para Lisboa: em Oeiras mudam-se casas e também muitos escritórios. Diga as duas moradas, o andar e o tamanho do elevador, e compare as propostas de parceiros aprovados da linha.",
    guiaLocal: [
      {
        titulo: "As freguesias e os prédios",
        paragrafos: [
          "O concelho de Oeiras tem cinco freguesias, e a casa típica muda de uma para a outra. Em Algés, Linda-a-Velha, Cruz Quebrada-Dafundo e no centro de Oeiras há muitos prédios das décadas de 60 e 70, com elevadores pequenos e escadas apertadas; em Miraflores, torres mais recentes, com garagem. Paço de Arcos e Caxias juntam o núcleo antigo, junto ao rio, a urbanizações novas. Em Barcarena e em Queijas há mais moradias, com espaço para a carrinha encostar.",
        ],
      },
      {
        titulo: "Acessos e percursos",
        paragrafos: [
          "Para Lisboa sai-se pela A5 ou pela Marginal, à beira do Tejo; de Algés e de Linda-a-Velha, a CRIL leva a Benfica, à Amadora e ao norte da cidade; e a CREL (A9) começa junto ao Estádio Nacional, no Jamor, e segue por Queluz até Loures. Para Cascais, a A5 e a Marginal servem as duas.",
          "Em Porto Salvo ficam o Taguspark e o Lagoas Park, onde se fazem muitas mudanças de escritório. Nestes parques as cargas e descargas têm regras e horários próprios, combinados com a gestão do edifício — avise-a com tempo e diga no pedido se a mudança tem de ser fora do horário de expediente.",
        ],
      },
      {
        titulo: "Estacionar e a autorização da câmara",
        paragrafos: [
          "Em Algés, em Linda-a-Velha e no centro de Oeiras as ruas de prédios estão quase sempre cheias. Para guardar o espaço da carrinha à porta ou ocupar parte da via durante a carga, a autorização é da Câmara Municipal de Oeiras; peça-a com antecedência, ou combine com o parceiro quem trata. Num condomínio ou num edifício de escritórios, reserve também o elevador para a hora da mudança.",
        ],
      },
    ],
    freguesias: [
      "Algés, Linda-a-Velha e Cruz Quebrada-Dafundo", "Barcarena", "Carnaxide e Queijas",
      "Oeiras e São Julião da Barra, Paço de Arcos e Caxias", "Porto Salvo",
    ],
  },
  {
    slug: "carnaxide",
    nome: "Carnaxide",
    distrito: "Lisboa",
    geo: { lat: 38.7145, lng: -9.2376 },
    rotasComuns: [
      "Carnaxide → Lisboa (A5)",
      "Carnaxide → Oeiras",
      "Carnaxide → Amadora",
      "Carnaxide → Cascais",
    ],
    landmarks: [
      "Linda-a-Velha — zona residencial densa, muitos prédios dos anos 80",
      "Carnaxide Centro — blocos de apartamentos com elevadores modernos",
      "Queijas — moradias unifamiliares com bons acessos",
      "Zona Industrial de Carnaxide — mudanças de escritório e armazém",
    ],
    desafio:
      "Carnaxide tem uma mistura de prédios de anos 80 com elevadores de dimensão reduzida e moradias com acesso direto pela A5. O trânsito na IC19 e A5 em horas de ponta é o principal factor de tempo — convém marcar fora dos picos.",
    faqs: [
      {
        pergunta: "Fazem mudanças de Carnaxide para Lisboa?",
        resposta:
          `Sim, pela A5 ou pela CRIL; fora das horas de ponta a viagem pesa menos nas horas pagas. O preço depende do volume e dos acessos nas duas moradas; recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Conseguem entrar na Zona Industrial de Carnaxide com camião?",
        resposta:
          "Sim, a Zona Industrial tem boas vias de acesso para veículos de grande porte. Se a mudança tiver de ser ao fim de semana, para não interferir com os negócios, diga-o no pedido.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["oeiras", "amadora", "lisboa", "sintra"],
    linhaNoHub: "Urbanizações com condomínio, perto da A5",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "Carnaxide pertence ao concelho de Oeiras — à freguesia de Carnaxide e Queijas — e fica entre a A5 e a CRIL, com Lisboa, a Amadora e Alfragide ao lado. No núcleo antigo e em bairros como a Outurela e a Portela há prédios de habitação de várias épocas; em Queijas e nas urbanizações com condomínio, garagens e portarias com regras próprias para a carga. Para reservar o lugar da carrinha na rua, a autorização é da Câmara Municipal de Oeiras.",
    ],
  },
  {
    slug: "corroios",
    nome: "Corroios",
    distrito: "Setúbal",
    geo: { lat: 38.6336, lng: -9.1559 },
    rotasComuns: [
      "Corroios → Seixal",
      "Corroios → Almada",
      "Corroios → Barreiro",
      "Corroios → Lisboa (ponte 25 de Abril)",
    ],
    landmarks: [
      "Corroios Centro — blocos de apartamentos dos anos 80 e 90",
      "Bairro da Palmeirinha — zona residencial consolidada",
      "Quinta de S. Nicolau — moradias com acesso fácil de carrinha",
      "Zona próxima do Metro Sul do Tejo — acesso condicionado em horas de pico",
    ],
    desafio:
      "Os prédios dos anos 80 em Corroios têm frequentemente elevadores pequenos, que obrigam a mais viagens — diga-o no pedido para vir contado na proposta.",
    faqs: [
      {
        pergunta: "Quanto custa uma mudança em Corroios?",
        resposta:
          `Depende do volume, do andar e do elevador. Receba propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Fazem mudanças Corroios → Lisboa?",
        resposta:
          `Sim, pela ponte 25 de Abril o trajeto é rápido e a portagem entra na proposta. O valor depende do volume e dos acessos nas duas moradas — diga os dados e recebe propostas em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["seixal", "almada", "barreiro", "montijo"],
  },
  {
    slug: "palmela",
    nome: "Palmela",
    distrito: "Setúbal",
    geo: { lat: 38.5676, lng: -8.9025 },
    rotasComuns: [
      "Palmela → Setúbal",
      "Palmela → Montijo",
      "Palmela → Almada",
      "Palmela → Lisboa (A2)",
    ],
    landmarks: [
      "Palmela histórica — castelo medieval, ruas estreitas no centro",
      "Quinta do Anjo — zona residencial dispersa, moradias",
      "Pinhal Novo — nó rodoviário, bom acesso de carrinha grande",
      "Área vitivinícola — Quinta da Bacalhoa e arredores rurais",
    ],
    desafio:
      "Palmela tem um centro histórico medieval com ruas muito estreitas que exigem carrinha pequena. As zonas periféricas (Quinta do Anjo, Pinhal Novo) têm excelentes acessos pela A2/A12. Para o castelo e o centro antigo, a rota deve ser confirmada antes — diga a rua no pedido.",
    faqs: [
      {
        pergunta: "Conseguem fazer mudança no centro histórico de Palmela?",
        resposta:
          "Sim, com viaturas mais pequenas. Para as ruas junto ao castelo, o parceiro pode tratar da licença de estacionamento (EMEL ou câmara); o custo vem discriminado na proposta.",
      },
      {
        pergunta: "Fazem mudanças de Palmela para Lisboa?",
        resposta:
          `Sim, pela A2 e pela ponte 25 de Abril, ou pela A12 e pela Vasco da Gama, com a portagem na proposta. O preço depende do volume, da tipologia e dos acessos, e as propostas chegam-lhe grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["montijo", "setubal", "almada", "alcochete"],
    linhaNoHub: "A vila em encosta e o Pinhal Novo plano",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "Palmela tem quatro freguesias: Palmela, Pinhal Novo, Quinta do Anjo, e Poceirão e Marateca. A vila fica numa encosta, à volta do castelo, com ruas estreitas e a subir; o Pinhal Novo é plano, com prédios e moradias à volta da estação; Quinta do Anjo, Poceirão e Marateca são sobretudo moradias e quintas. A A2 e a A12 atravessam o concelho. Numa rua apertada da vila, ocupar a via pede autorização da Câmara Municipal de Palmela.",
    ],
  },
  {
    slug: "odivelas",
    nome: "Odivelas",
    distrito: "Lisboa",
    geo: { lat: 38.7952, lng: -9.1853 },
    rotasComuns: [
      "Odivelas → Lisboa",
      "Odivelas → Loures",
      "Odivelas → Sintra (A8)",
      "Odivelas → Amadora",
    ],
    landmarks: [
      "Odivelas Centro — zona densamente habitada, prédios anos 80/90",
      "Famões e Pontinha — zonas residenciais com moradias e prédios baixos",
      "Ramada — zona empresarial com bons acessos para carrinha grande",
      "Póvoa de Santo Adrião — bairro misto, elevadores na maioria dos prédios",
    ],
    desafio:
      "Odivelas é uma das zonas mais densamente habitadas da Grande Lisboa — o trânsito nas horas de ponta (IC17, CRIL) pode atrasar significativamente. Convém marcar de manhã cedo ou ao fim de semana. Prédios dos anos 80 têm elevadores de tamanho variável.",
    faqs: [
      {
        pergunta: "Quanto custa mudança em Odivelas?",
        resposta:
          `A distância é média, mas o trânsito na IC17 e na CRIL pode alongar o serviço — por isso compensa começar cedo. O valor depende do volume, do andar e do elevador; recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Fazem mudanças de Odivelas para Sintra ou Cascais?",
        resposta:
          "Sim. Para Sintra sai-se pela CREL ou pelo IC19, e para Cascais pela CRIL e pela A5; os km entram na proposta, pela tarifa do parceiro. Diga as duas moradas e o volume.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["lisboa", "amadora", "sintra", "loures"],
    linhaNoHub: "Ruas em rampa, da Ramada a Caneças",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "Odivelas tem quatro freguesias: Odivelas; Pontinha e Famões; Póvoa de Santo Adrião e Olival Basto; e Ramada e Caneças. Muitas ruas são em rampa, sobretudo para a Ramada e Caneças, e no centro e na Póvoa há muitos prédios de vários andares. Liga-se a Lisboa pela Calçada de Carriche, pela CRIL e pela Radial de Odivelas (IC22). Reservar o espaço da carrinha à porta pede autorização da Câmara Municipal de Odivelas.",
    ],
  },
  {
    slug: "lumiar",
    nome: "Lumiar",
    distrito: "Lisboa",
    geo: { lat: 38.7700, lng: -9.1570 },
    rotasComuns: [
      "Lumiar → Lisboa Centro",
      "Lumiar → Odivelas",
      "Lumiar → Loures",
      "Lumiar → Parque das Nações",
    ],
    landmarks: [
      "Alta de Lisboa — empreendimento moderno, elevadores amplos",
      "Telheiras — prédios residenciais, zona consolidada",
      "Quinta das Conchas e Museu do Traje — ruas largas com bom acesso",
      "Aeroporto Humberto Delgado — zona envolvente com tráfego intenso",
    ],
    desafio:
      "Lumiar combina bairros antigos como Telheiras com novos empreendimentos na Alta de Lisboa — os novos têm excelentes acessos e elevadores espaçosos. A proximidade com o aeroporto pode criar congestionamento na Segunda Circular.",
    faqs: [
      {
        pergunta: "Fazem mudanças em Telheiras e Alta de Lisboa?",
        resposta:
          "Sim, o pedido chega aos parceiros que trabalham em toda a freguesia do Lumiar. Alta de Lisboa tem acessos modernos e amplos. Telheiras é uma zona residencial tranquila com bom estacionamento de apoio.",
      },
      {
        pergunta: "Quanto custa mudança no Lumiar?",
        resposta:
          `Depende do volume, do elevador e do percurso até ao destino — a Alta de Lisboa tem acessos amplos, Telheiras tem prédios mais antigos. Receba propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["lisboa", "odivelas", "loures", "amadora"],
    linhaNoHub: "Telheiras e Alta de Lisboa, garagens baixas",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "O Lumiar é uma freguesia do norte de Lisboa com bairros de épocas diferentes: o núcleo antigo do Paço do Lumiar, a Quinta das Conchas, parte de Telheiras e parte da Alta de Lisboa. Nos prédios mais recentes há elevador e garagem, mas muitas garagens têm o teto baixo para uma carrinha — diga a altura, se a souber. A Segunda Circular, o Eixo Norte-Sul e a Calçada de Carriche passam junto à freguesia. Reservar o lugar da carrinha pede autorização da Câmara Municipal de Lisboa.",
    ],
  },
  {
    slug: "sesimbra",
    nome: "Sesimbra",
    distrito: "Setúbal",
    geo: { lat: 38.4439, lng: -9.1014 },
    rotasComuns: [
      "Sesimbra → Almada",
      "Sesimbra → Setúbal",
      "Sesimbra → Lisboa (A2 + ponte)",
      "Sesimbra → Costa da Caparica",
    ],
    landmarks: [
      "Vila de Sesimbra — ruas estreitas junto ao porto e castelo",
      "Quinta do Conde — zona residencial interior, bons acessos",
      "Azóia e Santana — aldeias rurais, caminhos de terra possíveis",
      "Zona balnear — estacionamento muito condicionado em julho/agosto",
    ],
    desafio:
      "A vila de Sesimbra tem acesso condicionado em época estival — de junho a setembro o centro histórico tem trânsito proibido a veículos pesados em determinadas horas. Por isso as mudanças na vila fazem-se de manhã cedo ou fora de época.",
    faqs: [
      {
        pergunta: "Fazem mudanças no centro de Sesimbra no verão?",
        resposta:
          "Sim, mas no verão a carga e descarga na vila faz-se cedo, antes de as restrições de acesso apertarem. Indique a data no pedido e combine a hora com o parceiro.",
      },
      {
        pergunta: "Quanto custa mudança em Sesimbra?",
        resposta:
          `Depende do volume, dos acessos e da época do ano — no verão a carga na vila tem de ser feita de manhã cedo, e isso condiciona o planeamento. Para Lisboa, a portagem da ponte entra na proposta. Receba propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["almada", "seixal", "palmela", "setubal"],
    linhaNoHub: "A vila a pique e a Quinta do Conde",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "Sesimbra tem três freguesias: Castelo, Santiago e Quinta do Conde. A vila desce a pique até ao mar, com ruas estreitas e escadas, e no verão quase sem estacionamento; a Quinta do Conde é sobretudo de moradias; e a freguesia do Castelo junta aldeias e urbanizações espalhadas, da Lagoa de Albufeira ao Meco. O concelho liga-se ao Seixal e à A2 pela N378. Na vila, a autorização para ocupar a via é da Câmara Municipal de Sesimbra.",
    ],
  },
  {
    slug: "costa-da-caparica",
    nome: "Costa da Caparica",
    distrito: "Setúbal",
    geo: { lat: 38.6412, lng: -9.2353 },
    rotasComuns: [
      "Costa da Caparica → Almada",
      "Costa da Caparica → Lisboa (ponte 25 de Abril)",
      "Costa da Caparica → Setúbal",
      "Costa da Caparica → Seixal",
    ],
    landmarks: [
      "Caparica Praia — zona balnear, estacionamento muito condicionado no verão",
      "São João — zona residencial interior, prédios de 3-4 andares",
      "Charneca da Caparica — moradias e condomínios, bons acessos",
      "Trafaria — porta fluvial, zona histórica com ruas estreitas",
    ],
    desafio:
      "Costa da Caparica é popular no verão — entre junho e setembro o estacionamento de suporte à mudança na frente de mar é quase impossível. Recomenda-se mudar fora de época ou muito cedo de manhã. No inverno as condições são excelentes.",
    faqs: [
      {
        pergunta: "É difícil fazer mudança na Costa da Caparica no verão?",
        resposta:
          "Na zona de praia, sim — o estacionamento é totalmente tomado. No verão, as mudanças fazem-se de manhã cedo — combine a hora com o parceiro. Fora de época é muito simples.",
      },
      {
        pergunta: "Quanto custa mudança Costa da Caparica → Lisboa?",
        resposta:
          `Pela ponte 25 de Abril, e a portagem entra na proposta. O valor depende do volume e dos acessos; recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["almada", "seixal", "sesimbra", "barreiro"],
  },
  /*
   * AS TREZE QUE FALTAVAM — 09-10-2026. *«Quero fortalecer a nossa presença
   * nas mudanças tanto quanto nas recolhas.»* As recolhas tinham página nas 26
   * localidades de CITIES; as mudanças tinham 13, e faltavam precisamente
   * Almada, Seixal, Setúbal, Cascais e Amadora (a auditoria de 11-09 chamava a
   * isto «o buraco»). As zonas, os acessos e o estacionamento saem do que
   * cidades-local.ts já diz de cada uma — nada aqui é inventado: sem tempos de
   * viagem, sem distâncias, sem testemunhos.
   */
  {
    slug: "almada",
    nome: "Almada",
    distrito: "Setúbal",
    geo: { lat: 38.679, lng: -9.1569 },
    rotasComuns: [
      "Almada → Lisboa (ponte 25 de Abril)",
      "Almada → Seixal",
      "Almada → Costa da Caparica",
      "Almada → Setúbal",
    ],
    landmarks: [
      "Almada velha e Cacilhas — sobre a arriba, com ruas curtas, inclinadas e escadinhas entre patamares",
      "Cacilhas — estacionar perto da porta é difícil a qualquer hora",
      "Pragal e Feijó — zona nova, com garagem e elevador",
      "Charneca de Caparica — moradias, com espaço para encostar a carrinha",
    ],
    desafio:
      "Almada velha e Cacilhas ficam sobre a arriba: ruas curtas e inclinadas, com escadinhas entre patamares, onde a carrinha nem sempre chega à porta. Diga no pedido se há degraus entre a rua e a entrada — é isso que decide quantas pessoas são precisas.",
    faqs: [
      {
        pergunta: "Mudo de Cacilhas e a carrinha não chega à porta. O que muda na proposta?",
        resposta:
          "Mais pessoas ou mais horas, porque as peças vão a pé até à carrinha. Diga no pedido quantos degraus ou metros há entre a porta e o sítio onde a carrinha pode parar, e o andar. Com isso o parceiro põe na proposta a equipa certa, e no simulador compara o preço por hora de cada um.",
      },
      {
        pergunta: "Fazem mudanças de Almada para Lisboa?",
        resposta:
          `Sim. A travessia é pela ponte 25 de Abril, e a portagem entra na proposta. Diga as duas moradas e os andares: recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      // d196: era uma segunda pergunta sobre as escadinhas de Cacilhas; passa a ser a da Costa no verão.
      {
        pergunta: "Vou mudar para a Costa da Caparica no verão. O que convém saber?",
        resposta:
          "Que entre junho e setembro, sobretudo ao fim de semana, as ruas perto da praia enchem e quase não há onde parar. Marque a mudança para um dia de semana e de manhã cedo, e trate antes da autorização para reservar o lugar da carrinha. Diga no pedido o andar e se o prédio tem elevador.",
      },
      {
        pergunta: "Quanto custa uma mudança em Almada?",
        resposta:
          "Depende do volume, dos acessos nas duas moradas e da distância entre elas: um T2 no Pragal, com elevador e garagem, e um T2 em Almada velha, sem elevador, não custam o mesmo. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["seixal", "lisboa", "sesimbra", "barreiro"],
    // d96 (23-11-2026): o texto próprio, a pergunta local e a abertura da description.
    textoLocal: [
      "Almada tem três tipos de mudança. Em Almada velha e em Cacilhas, sobre a arriba, há ruas curtas e inclinadas e escadinhas entre patamares, e muitos prédios anteriores aos anos 60 sem elevador: a carrinha nem sempre chega à porta, e o caminho até ela faz-se a pé. No Pragal e no Feijó há elevador e garagem. Na Charneca de Caparica e na Sobreda são moradias, com espaço para encostar.",
      "Para Lisboa atravessa-se a ponte 25 de Abril, com a portagem paga no sentido de Lisboa; na Costa da Caparica, entre junho e setembro, estacionar perto da praia é o maior obstáculo. Diga as duas moradas, os andares e se há degraus entre a rua e a entrada.",
      "O que não segue para a casa nova pode ir pela junta: as juntas de Almada recolhem monos grátis à porta, por marcação na linha verde de cada uma (a de Almada, Cova da Piedade, Pragal e Cacilhas é o 800 100 304), e o Ecocentro de Almada, na Sobreda, recebe móveis, colchões e sofás.",
    ],
    descricaoLocal: { abertura: "Mudanças em Almada, de Cacilhas à Charneca", depois: `Propostas em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.` },
    linhaNoHub: "Cacilhas, Pragal e a ponte 25 de Abril",
    // d196 (03-12-2026): a abertura, o guia e as freguesias.
    intro:
      "Das escadinhas de Almada velha às moradias da Charneca de Caparica, e daqui para Lisboa pela ponte 25 de Abril: em Almada a mesma tipologia pode ser uma mudança simples ou um dia de escadas. Diga as duas moradas e compare as propostas de parceiros aprovados da Margem Sul.",
    guiaLocal: [
      {
        titulo: "Acessos e percursos",
        paragrafos: [
          "Do centro e do Pragal sai-se para Lisboa pela A2 e pela ponte 25 de Abril; a Costa da Caparica e a Charneca ligam-se pelo IC20, e o Seixal e Setúbal pela A2, no sentido sul. No centro, na Cova da Piedade e no Laranjeiro passam as linhas do Metro Sul do Tejo: a carrinha não pode parar sobre os carris, e o ponto de carga fica muitas vezes numa rua ao lado.",
        ],
      },
      {
        titulo: "As freguesias e as casas",
        paragrafos: [
          "Almada tem cinco freguesias, e cada uma pede uma mudança diferente. Em Almada, Cova da Piedade, Pragal e Cacilhas convivem o núcleo antigo, sem elevador e com ruas a descer para o rio, e as torres do Pragal, com garagem. Em Laranjeiro e Feijó há sobretudo prédios de habitação de vários andares — diga se o elevador leva móveis ou só pessoas. Na Caparica e Trafaria e na Charneca de Caparica e Sobreda predominam as moradias, com portão; na Costa da Caparica, prédios perto da praia.",
        ],
      },
      {
        titulo: "Estacionar e a autorização da câmara",
        paragrafos: [
          "Em Cacilhas e no centro de Almada estacionar é difícil a qualquer hora. Reservar o espaço da carrinha à porta, ou ocupar parte do passeio durante a carga, pede autorização da Câmara Municipal de Almada: trate dela com antecedência, ou combine com o parceiro quem a pede. Numa mudança paga à hora, é o passo que mais tempo poupa.",
        ],
      },
    ],
    freguesias: [
      "Almada, Cova da Piedade, Pragal e Cacilhas", "Caparica e Trafaria", "Charneca de Caparica e Sobreda",
      "Costa da Caparica", "Laranjeiro e Feijó",
    ],
  },
  {
    slug: "seixal",
    nome: "Seixal",
    distrito: "Setúbal",
    geo: { lat: 38.6401, lng: -9.1015 },
    rotasComuns: [
      "Seixal → Lisboa (ponte 25 de Abril)",
      "Seixal → Almada",
      "Seixal → Barreiro",
      "Fernão Ferro → Sesimbra",
    ],
    landmarks: [
      "Fernão Ferro — moradias com quintal, acesso directo de carrinha",
      "Paio Pires e Arrentela — ruas largas, estacionamento sem dificuldade",
      "Amora e Cruz de Pau — prédios de quatro a seis andares",
      "Corroios — torres com elevador no Miratejo; moradias com garagem em Santa Marta do Pinhal e Vale de Milhaços",
    ],
    desafio:
      "O Seixal é dos concelhos onde mais vezes se encosta a carrinha à porta: bairros de moradias e ruas largas. O que pesa é o contrário — o concelho é espalhado, e de Fernão Ferro a Paio Pires ainda é trajeto. Diga as duas moradas no pedido.",
    faqs: [
      {
        pergunta: "Mudar do Seixal para Lisboa custa mais por causa da ponte?",
        resposta:
          "A portagem da ponte 25 de Abril paga-se no sentido de Lisboa e entra na proposta, tal como o tempo de travessia. A mudança paga-se à hora, ao preço de cada parceiro, e no simulador vê a lista com a nota e o preço de cada um. Marcar fora das horas de ponta da ponte encurta o dia.",
      },
      {
        pergunta: "Fazem mudanças dentro do concelho do Seixal?",
        resposta:
          `Sim — entre Fernão Ferro, Paio Pires, Arrentela, Amora ou Corroios, ou para fora do concelho. O pedido chega a parceiros com atividade na zona, e as propostas chegam em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Uma moradia com quintal muda alguma coisa?",
        resposta:
          "Ajuda na carga, porque a carrinha encosta à porta. Conte com o que está fora de casa — móveis de jardim, arrecadação, ferramentas: é o que mais se esquece no pedido e faz crescer o volume no dia.",
      },
      // d196: a pergunta do preço para Lisboa repetia a primeira (a da ponte); passa a ser a do núcleo antigo.
      {
        pergunta: "Vou mudar para o núcleo antigo do Seixal. A carrinha chega à porta?",
        resposta:
          "Nem sempre. Junto à baía, no Seixal e em Arrentela, as ruas são estreitas e as casas baixas, e uma carrinha grande pode ter de ficar no largo mais próximo. Diga a rua no pedido: o parceiro vem com uma viatura mais pequena ou conta com o último troço a pé, e isso fica na proposta.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["almada", "barreiro", "sesimbra", "lisboa"],
    // d96 (23-11-2026): o texto próprio, a pergunta local e a abertura da description.
    textoLocal: [
      "No concelho do Seixal, a maior parte das mudanças é fácil à porta e longa no caminho. Em Fernão Ferro, Santa Marta do Pinhal e Vale de Milhaços são moradias, onde a carrinha encosta ao portão; na Amora, na Cruz de Pau e no Miratejo são prédios de quatro a seis andares, a maioria com elevador. Entre Fernão Ferro e Paio Pires ainda é caminho, e para Lisboa há a ponte 25 de Abril, com a portagem paga no sentido de Lisboa.",
      "Numa moradia, o que mais vezes fica de fora do pedido é o que está fora de casa: garagem, arrecadação, móveis de jardim, ferramentas. Fotografe-os e diga-os, para a equipa e as horas da proposta não ficarem curtas.",
      "E o que não vai para a casa nova? A Câmara do Seixal recolhe monos sem custo até 8 m³, com marcação pela Linha Seixal Limpo, 210 976 011, num dia fixo por semana para cada freguesia. Marque com tempo, para não ficar com o sofá velho na casa que está a entregar.",
    ],
    descricaoLocal: { abertura: "Mudanças no Seixal, da Amora a Fernão Ferro", depois: `Propostas em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.` },
    linhaNoHub: "Moradias em Fernão Ferro, prédios na Amora",
    // d196 (03-12-2026): a abertura, o guia e as freguesias.
    intro:
      "Da Amora a Fernão Ferro, de Corroios a Paio Pires, ou do Seixal para Lisboa pela ponte 25 de Abril: no concelho do Seixal a carrinha encosta muitas vezes à porta, e o que pesa é o caminho e o que está fora de casa. Compare as propostas de parceiros aprovados da Margem Sul.",
    guiaLocal: [
      {
        titulo: "Acessos e percursos",
        paragrafos: [
          "A A2 atravessa o concelho: é por ela que se vai a Lisboa, pela ponte 25 de Abril, e a Setúbal, no sentido sul. A sul, a A33 — a circular interior da Península de Setúbal — liga a zona de Coina à A12 e à ponte Vasco da Gama, útil para mudanças para o Montijo ou para Alcochete. Dentro do concelho, a N10 junta a Cruz de Pau, o Fogueteiro e Paio Pires.",
        ],
      },
      {
        titulo: "As freguesias e as casas",
        paragrafos: [
          "O concelho tem quatro freguesias: Amora; Corroios; Fernão Ferro; e Seixal, Arrentela e Aldeia de Paio Pires. Fernão Ferro cresceu em moradias com quintal; a Amora, a Cruz de Pau e o Miratejo, em Corroios, em prédios de vários andares; e os núcleos antigos do Seixal e de Arrentela, junto à baía, têm ruas estreitas e casas baixas, onde a largura da carrinha conta.",
        ],
      },
      {
        titulo: "Estacionar e a autorização da câmara",
        paragrafos: [
          "Nas zonas de moradias a carrinha encosta ao portão sem mais. Nas ruas de prédios da Amora e de Corroios, onde os lugares estão quase sempre ocupados, e nos núcleos antigos, ocupar a via pública durante a carga pede autorização da Câmara Municipal do Seixal. Peça-a com tempo ou pergunte ao parceiro se trata dela; se tiver custo, entra na proposta.",
        ],
      },
    ],
    freguesias: ["Amora", "Corroios", "Fernão Ferro", "Seixal, Arrentela e Aldeia de Paio Pires"],
  },
  {
    slug: "setubal",
    nome: "Setúbal",
    distrito: "Setúbal",
    geo: { lat: 38.5244, lng: -8.8882 },
    rotasComuns: [
      "Setúbal → Lisboa",
      "Setúbal → Palmela",
      "Setúbal → Sesimbra",
      "Setúbal → Azeitão",
    ],
    landmarks: [
      "Centro histórico — calçada estreita entre a Avenida e o mercado, com trânsito condicionado",
      "Bela Vista e Manteigadas — blocos com acesso de carrinha até junto da entrada",
      "Avenida Luísa Todi — estacionamento difícil",
      "Azeitão e bairros periféricos — estacionar é fácil",
    ],
    desafio:
      "No centro histórico de Setúbal as ruas de calçada são estreitas e o trânsito é condicionado entre a Avenida e o mercado: a carrinha pode ter de parar longe, e o transporte até à porta faz-se a pé. Diga a rua no pedido — é o que decide a viatura e o número de pessoas.",
    faqs: [
      {
        pergunta: "Fazem mudanças de Setúbal para Lisboa?",
        resposta:
          `Sim. O trajeto e as portagens entram na proposta. Propostas em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}; o trabalho faz-se no dia que combinar com o parceiro.`,
      },
      {
        pergunta: "E no centro histórico, com trânsito condicionado?",
        resposta:
          "Diga a rua e o andar no pedido. Onde a carrinha não pode parar à porta, o parceiro conta com o transporte a pé ou com uma viatura mais pequena — e isso vem na proposta, em vez de aparecer como surpresa no dia.",
      },
      // d196: duas perguntas próprias de Setúbal.
      {
        pergunta: "Mudo para Azeitão. É diferente de uma mudança na cidade?",
        resposta:
          "Normalmente é mais simples à porta: são moradias, com portão e espaço para a carrinha. O que pesa é o que está fora de casa — garagem, anexos, móveis de jardim — e o caminho. Fotografe tudo o que vai e diga-o no pedido, para as horas da proposta não ficarem curtas.",
      },
      {
        pergunta: "Fazem mudanças de Setúbal para Palmela ou para Sesimbra?",
        resposta:
          "Sim. O pedido chega a parceiros com atividade no distrito, e os km entram na proposta pela tarifa de cada um. Em Sesimbra, a vila tem ruas íngremes e estreitas junto ao mar: diga a rua e o andar, para o parceiro vir com a viatura certa.",
      },
      {
        pergunta: "Quanto custa uma mudança em Setúbal?",
        resposta:
          "Depende do volume, dos andares e dos acessos nas duas moradas, e da distância entre elas. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["palmela", "sesimbra", "seixal"],
    linhaNoHub: "Do centro histórico a Azeitão",
    // d196 (03-12-2026): o texto próprio de Setúbal.
    intro:
      "Do Troino e das Fontainhas, com ruas de calçada estreitas, aos blocos da Bela Vista e às moradias de Azeitão, ou de Setúbal para Lisboa: cada bairro da cidade pede uma mudança diferente. Diga as duas moradas e compare as propostas de parceiros aprovados do distrito.",
    guiaLocal: [
      {
        titulo: "Os bairros e as casas",
        paragrafos: [
          "Setúbal tem cinco freguesias. No centro histórico — a união de São Julião, Nossa Senhora da Anunciada e Santa Maria da Graça — e nos antigos bairros de pescadores do Troino e das Fontainhas as ruas são estreitas, de calçada, e muitas casas antigas não têm elevador. Junto à Avenida Luísa Todi e à Praça do Bocage há mais prédios, mas também mais trânsito e menos lugares para parar.",
          "Em São Sebastião ficam a Bela Vista e as Manteigadas, com blocos de habitação onde a carrinha chega perto da entrada; em Gâmbia, Pontes e Alto da Guerra e no Sado, casas e quintas fora da cidade; e Azeitão, já na encosta da Arrábida, é terra de moradias com portão e espaço para encostar.",
        ],
      },
      {
        titulo: "Acessos e percursos",
        paragrafos: [
          "Para Lisboa há dois caminhos: a A2, pela ponte 25 de Abril, ou a A12, pela ponte Vasco da Gama. O parceiro escolhe o que serve melhor as duas moradas, e as portagens entram na proposta. Palmela fica ao lado, Azeitão liga-se pela N10, e Sesimbra pela estrada que passa por Azeitão.",
        ],
      },
      {
        titulo: "Estacionar e a autorização da câmara",
        paragrafos: [
          "No centro os lugares são poucos, e os de cargas e descargas têm horário. Para reservar o espaço da carrinha ou parar numa rua estreita durante a carga, a autorização é da Câmara Municipal de Setúbal: peça-a com antecedência, ou combine com o parceiro quem trata. Nas ruas pedonais e de trânsito condicionado da Baixa, o último troço faz-se muitas vezes a pé, e isso conta nas horas.",
        ],
      },
    ],
    freguesias: [
      "Azeitão (São Lourenço e São Simão)", "Gâmbia-Pontes-Alto da Guerra", "Sado", "São Sebastião",
      "Setúbal (São Julião, Nossa Senhora da Anunciada e Santa Maria da Graça)",
    ],
  },
  {
    slug: "cascais",
    nome: "Cascais",
    distrito: "Lisboa",
    geo: { lat: 38.6979, lng: -9.4215 },
    rotasComuns: [
      "Cascais → Lisboa (A5 ou Marginal)",
      "Cascais → Oeiras",
      "Cascais → Sintra",
      "Estoril → Carcavelos",
    ],
    landmarks: [
      "Cascais e Estoril — junto à marina e à baía, estacionar é difícil ao fim de semana e no Verão",
      "Parede e Carcavelos — zonas residenciais, estacionamento tranquilo nas ruas interiores",
      "Alcabideche — moradias com portão e jardim",
      "Moradias — dá para encostar a carrinha, mas há muitas vezes escadas exteriores até à porta",
    ],
    desafio:
      "Em Cascais há mais moradias com jardim e portão do que prédios: dá para encostar a carrinha, mas muitas vezes há escadas exteriores e degraus até à porta. Diga-os no pedido — pesam no tempo tanto como um andar sem elevador.",
    faqs: [
      {
        pergunta: "Fazem mudanças de Cascais para Lisboa?",
        resposta:
          `Sim, pela A5 ou pela Marginal, conforme a hora — o trajeto entra na proposta. Diga as duas moradas e os acessos: recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "E no Verão, junto à baía?",
        resposta:
          "Junto à marina e à baía o estacionamento é difícil aos fins de semana e no Verão: convém marcar de manhã cedo e dizer no pedido se há lugar de carga perto. Nas zonas residenciais do interior é tranquilo.",
      },
      // d196: duas perguntas próprias de Cascais.
      {
        pergunta: "Moro numa moradia com escadas no jardim. Conta como um andar?",
        resposta:
          "Para as horas, conta quase como tal: cada peça sobe ou desce esses degraus à mão. Diga no pedido quantos degraus há entre o portão e a porta, e se há um caminho em rampa; o parceiro põe a equipa certa na proposta.",
      },
      {
        pergunta: "Vou mudar para um condomínio fechado. O que tenho de tratar?",
        resposta:
          "Avise a administração ou a portaria do dia e da hora, para a carrinha poder entrar, e reserve o elevador de serviço se houver. Diga no pedido se há garagem com acesso para a carga — às vezes é por lá que a mudança entra.",
      },
      {
        pergunta: "Quanto custa uma mudança em Cascais?",
        resposta:
          "Depende do volume, dos acessos (escadas exteriores contam) e da distância entre as duas moradas. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["oeiras", "sintra", "carnaxide", "lisboa"],
    linhaNoHub: "Moradias com portão, pela A5 ou pela Marginal",
    // d196 (03-12-2026): o texto próprio de Cascais.
    intro:
      "Do Estoril a Carcavelos, de Tires a Alcabideche, ou de Cascais para Lisboa pela A5: no concelho há tantas moradias como apartamentos, e as escadas de fora pesam tanto como as de dentro. Diga as duas moradas e compare as propostas de parceiros aprovados da linha.",
    guiaLocal: [
      {
        titulo: "As freguesias e as casas",
        paragrafos: [
          "O concelho de Cascais tem quatro freguesias: Cascais e Estoril; Carcavelos e Parede; São Domingos de Rana; e Alcabideche. No centro de Cascais e no Monte Estoril há ruas antigas e estreitas, prédios baixos sem elevador e moradias com escadas e jardins até à porta. Em Carcavelos e na Parede, prédios de habitação perto da linha do comboio. Em São Domingos de Rana — Tires, Abóboda, Trajouce — e em Alcabideche, urbanizações mais recentes e muitas moradias com portão e garagem.",
        ],
      },
      {
        titulo: "Acessos e percursos",
        paragrafos: [
          "Para Lisboa há a A5, a autoestrada da Costa do Estoril, e a Avenida Marginal, junto ao mar; a A16 liga Cascais a Sintra pelo interior. A Marginal tem semáforos e, nos fins de semana de sol, muito trânsito: com uma carrinha carregada, muitas vezes compensa a A5.",
        ],
      },
      {
        titulo: "Estacionar, condomínios e a autorização da câmara",
        paragrafos: [
          "Junto à baía, no centro e no Estoril, os lugares são poucos e muitos são pagos; no verão e aos fins de semana, ainda menos. Ocupar a rua com a carrinha ou reservar lugares durante a carga pede autorização da Câmara Municipal de Cascais, pedida com antecedência — ou combine com o parceiro quem trata.",
          "Nos condomínios fechados, avise também a administração ou a portaria: a carrinha pode precisar de autorização para entrar, e o elevador de serviço, se houver, deve ficar reservado para a hora da mudança.",
        ],
      },
    ],
    freguesias: ["Alcabideche", "Carcavelos e Parede", "Cascais e Estoril", "São Domingos de Rana"],
  },
  {
    slug: "amadora",
    nome: "Amadora",
    distrito: "Lisboa",
    geo: { lat: 38.7538, lng: -9.2308 },
    rotasComuns: [
      "Amadora → Lisboa",
      "Amadora → Sintra",
      "Amadora → Oeiras",
      "Amadora → Odivelas",
    ],
    landmarks: [
      "Damaia e Reboleira — densidade alta, prédios dos anos 70 e 80",
      "Elevadores pequenos e escadas estreitas — o desmonte no local é quase sempre necessário",
      "Falagueira e centro da Amadora — ruas apertadas, ocupadas de dia",
      "Alfragide — junto a Carnaxide e a Lisboa",
    ],
    desafio:
      "A Amadora tem densidade alta e prédios dos anos 70 e 80, onde elevadores pequenos e escadas estreitas são a regra: os móveis grandes descem desmontados. E é das zonas mais difíceis da Grande Lisboa para estacionar uma carrinha de dia — marcar cedo faz diferença.",
    faqs: [
      {
        pergunta: "Em que dia a Câmara da Amadora recolhe os monos da minha freguesia?",
        resposta:
          "Alfragide à segunda, Mina de Água à terça, Águas Livres à quarta, Encosta do Sol à quinta, Falagueira-Venda Nova à sexta e Venteira ao sábado, sempre com marcação pelo 214 369 040 e só no local e à hora indicados. Se precisa que os móveis velhos saiam no dia da mudança, diga-o no pedido: o parceiro pode levá-los na mesma viagem, com o preço na proposta.",
      },
      {
        pergunta: "Os móveis passam no elevador?",
        resposta:
          "Muitas vezes não: nos prédios dos anos 70 e 80 da Amadora, elevadores pequenos e escadas estreitas tornam o desmonte quase sempre necessário. Peça desmontagem e montagem no pedido, para virem incluídas na proposta.",
      },
      {
        pergunta: "A que horas convém marcar a mudança?",
        resposta:
          "Cedo. De dia as ruas estão ocupadas e a carrinha pode ter de parar longe da porta. Diga a rua no pedido e combine a hora com o parceiro escolhido.",
      },
      {
        pergunta: "Quanto custa uma mudança na Amadora?",
        resposta:
          "Depende do volume, do andar, de haver elevador e de quantos móveis é preciso desmontar, e da distância até ao destino. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["benfica", "lisboa", "sintra", "queluz"],
    // d96 (23-11-2026): o texto próprio, a pergunta local e a abertura da description.
    textoLocal: [
      "Na Amadora, a mudança decide-se nas escadas. A maior parte das casas está em prédios dos anos 70 e 80, na Damaia, na Reboleira, na Falagueira e na Venda Nova, com elevadores pequenos e escadas estreitas: os roupeiros, as camas e os sofás grandes descem quase sempre desmontados. Peça a desmontagem e a montagem no pedido, para virem na proposta e não se descobrirem no dia.",
      "De dia, as ruas estão cheias e a carrinha pode ter de parar longe da porta; uma mudança que começa cedo ganha esse tempo. Em Alfragide há mais espaço, e a saída para Lisboa, Oeiras e Sintra faz-se pelo IC19 e pela CRIL.",
      "O que fica para trás pode ir pela Câmara: o Serviço de Higiene Urbana recolhe monos de segunda a sábado, das 14h às 20h, por marcação pelo 214 369 040, num dia fixo para cada freguesia. Os objetos só vão para o local indicado, no dia e à hora marcados.",
    ],
    descricaoLocal: { abertura: "Mudanças na Amadora, da Reboleira a Alfragide", depois: "Desmontagem a pedido." },
    linhaNoHub: "Escadas estreitas, móveis desmontados",
    // d196 (03-12-2026): a abertura, o guia e as freguesias.
    intro:
      "Da Damaia à Brandoa, da Reboleira a Alfragide: na Amadora a maior parte das mudanças são apartamentos em prédios antigos, com escadas estreitas e pouco sítio para a carrinha. Diga o andar, o elevador e o que vai, e compare as propostas de parceiros aprovados da zona.",
    guiaLocal: [
      {
        titulo: "As freguesias e os prédios",
        paragrafos: [
          "A Amadora é dos concelhos mais densos do país, com seis freguesias: Águas Livres, Alfragide, Encosta do Sol, Falagueira-Venda Nova, Mina de Água e Venteira. Na Damaia, na Buraca, na Reboleira e na Venteira os prédios de habitação estão perto uns dos outros e a rua tem pouco espaço livre; na Brandoa e em Alfornelos, também; em Alfragide há urbanizações mais recentes e zonas de comércio com acessos largos.",
        ],
      },
      {
        titulo: "Acessos e percursos",
        paragrafos: [
          "A cidade fica entre o IC19 e a CRIL, com a Radial da Pontinha a norte: para Lisboa, Oeiras e Sintra há mais de um caminho, e o parceiro escolhe o que evita as horas de ponta. A linha de Sintra do comboio e a linha azul do metro, que termina na Reboleira, atravessam a cidade.",
        ],
      },
      {
        titulo: "Estacionar e a autorização da câmara",
        paragrafos: [
          "Reservar lugares para a carrinha ou ocupar a via pública durante a carga pede autorização da Câmara Municipal da Amadora, pedida com antecedência. Nas ruas de prédios, sem esse lugar a carrinha pode ficar a meio do quarteirão, e cada viagem a pé com um móvel é tempo pago — trate disso antes, ou combine com o parceiro quem trata.",
        ],
      },
    ],
    freguesias: ["Águas Livres", "Alfragide", "Encosta do Sol", "Falagueira-Venda Nova", "Mina de Água", "Venteira"],
  },
  {
    slug: "benfica",
    nome: "Benfica",
    distrito: "Lisboa",
    geo: { lat: 38.751, lng: -9.2003 },
    rotasComuns: [
      "Benfica → centro de Lisboa",
      "Benfica → Amadora",
      "Benfica → Carnaxide",
      "Benfica → Margem Sul (ponte 25 de Abril)",
    ],
    landmarks: [
      "Estrada de Benfica — trânsito constante e poucos lugares de paragem",
      "São Domingos de Benfica — prédios dos anos 60 e 70",
      "Pupilos do Exército — ruas interiores onde se estaciona bem",
      "Elevadores estreitos — um sofá de três lugares muitas vezes não entra",
    ],
    desafio:
      "Benfica é zona de prédios dos anos 60 e 70: muitos têm elevador, mas estreito, e um sofá de três lugares não entra — desce pela escada, e é isso que pesa no tempo. Na Estrada de Benfica não se pára em segunda fila: diga no pedido se a casa dá para uma rua interior.",
    faqs: [
      {
        pergunta: "O prédio tem elevador — chega?",
        resposta:
          "Nem sempre. Em Benfica muitos elevadores são estreitos: o que não cabe desce pela escada ou desmontado. Diga no pedido os móveis maiores (sofás, roupeiros, camas), para a proposta já contar com isso.",
      },
      {
        pergunta: "E se a casa for na Estrada de Benfica?",
        resposta:
          "Com trânsito constante e poucos lugares de paragem, a carrinha pode ter de ficar numa rua interior. Diga a morada exata no pedido e combine a hora com o parceiro.",
      },
      {
        pergunta: "Quanto custa uma mudança em Benfica?",
        resposta:
          "Depende do volume, do andar, do tamanho do elevador e da distância até ao destino. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["lisboa", "amadora", "carnaxide", "lumiar"],
    linhaNoHub: "Elevadores estreitos e a Estrada de Benfica",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "Benfica é uma freguesia do noroeste de Lisboa, ao longo da Estrada de Benfica, com muitos prédios de habitação de meados do século XX, onde os elevadores são estreitos e os móveis grandes descem desmontados. Liga-se à Segunda Circular, à CRIL e ao IC19, e encosta à Amadora. Em boa parte das ruas o estacionamento é pago, da EMEL; para reservar o lugar da carrinha, a autorização é da Câmara Municipal de Lisboa.",
    ],
  },
  {
    slug: "alvalade",
    nome: "Alvalade",
    distrito: "Lisboa",
    geo: { lat: 38.7523, lng: -9.1442 },
    rotasComuns: [
      "Alvalade → Parque das Nações",
      "Alvalade → Lumiar",
      "Alvalade → Odivelas",
      "Alvalade → Margem Sul (ponte 25 de Abril)",
    ],
    landmarks: [
      "Bairro de Alvalade original — prédios de quatro andares, sem elevador, dos anos 40",
      "Escadarias estreitas, com patamares curtos — os móveis grandes descem desmontados",
      "Avenidas Novas, Roma e Areeiro — zona EMEL quase toda",
      "Meio da manhã — a hora em que costuma haver lugar para a carrinha",
    ],
    desafio:
      "No bairro de Alvalade original os prédios são de quatro andares, sem elevador, com escadaria estreita e patamares curtos: os móveis grandes descem desmontados, ou não descem. Diga o andar e os volumes maiores no pedido — é o que decide quantas pessoas vão.",
    faqs: [
      {
        pergunta: "Prédio sem elevador em Alvalade — como se faz?",
        resposta:
          "Pela escada, com os móveis grandes desmontados. Peça desmontagem e montagem no pedido e diga o andar: o tempo de subida e descida conta, e é melhor que venha na proposta.",
      },
      {
        pergunta: "É preciso licença EMEL para a carrinha?",
        resposta:
          "Alvalade, Roma e Areeiro são quase toda zona EMEL. Os lugares existem, mas de manhã estão ocupados por residentes — a meio da manhã corre melhor. Se for preciso reservar lugar, o parceiro diz-lho, e o custo vem na proposta.",
      },
      {
        pergunta: "Quanto custa uma mudança em Alvalade?",
        resposta:
          "Depende do volume, do andar sem elevador e da distância até ao destino. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["lisboa", "lumiar", "olivais", "odivelas"],
    linhaNoHub: "Prédios de quatro andares sem elevador",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "Alvalade é um bairro de Lisboa planeado nos anos 40, à volta da Avenida da Igreja e da Avenida de Roma: muitos prédios de quatro pisos sem elevador, em ruas arborizadas com estacionamento disputado. Numa mudança aqui, as escadas decidem as horas. A Segunda Circular, o Campo Grande e a Avenida dos Estados Unidos da América ligam a freguesia ao resto da cidade, e reservar o lugar da carrinha pede autorização da Câmara Municipal de Lisboa.",
    ],
  },
  {
    slug: "olivais",
    nome: "Olivais",
    distrito: "Lisboa",
    geo: { lat: 38.77, lng: -9.115 },
    rotasComuns: [
      "Olivais → Parque das Nações",
      "Olivais → Loures",
      "Olivais → centro de Lisboa",
      "Olivais → Margem Sul (ponte Vasco da Gama)",
    ],
    landmarks: [
      "Olivais Norte e Olivais Sul — espaço entre os blocos, carrinha até junto da porta",
      "Blocos altos — com elevador, alguns de cabina pequena",
      "Encarnação — bairro de casas baixas",
      "Estacionamento largo e gratuito na maior parte da zona",
    ],
    desafio:
      "Os Olivais foram planeados com espaço entre os blocos, e a carrinha chega junto da porta — o que raramente acontece no resto de Lisboa. O cuidado está nos blocos altos: têm elevador, mas alguns de cabina pequena, onde um roupeiro ou um sofá não entram inteiros.",
    faqs: [
      {
        pergunta: "É fácil estacionar a carrinha nos Olivais?",
        resposta:
          "Na maior parte da zona, sim: o estacionamento é largo e gratuito, e há espaço entre os blocos. É das áreas de Lisboa onde a carga é mais simples.",
      },
      {
        pergunta: "E num bloco alto, com elevador pequeno?",
        resposta:
          "Diga no pedido o andar e os móveis maiores. O que não cabe na cabina desce desmontado ou pela escada, e isso conta no tempo — vem na proposta.",
      },
      {
        pergunta: "Quanto custa uma mudança nos Olivais?",
        resposta:
          "Depende do volume, do andar, do elevador e da distância até ao destino. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["lisboa", "alvalade", "loures", "lumiar"],
    linhaNoHub: "Blocos com espaço à porta e a Encarnação",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "Os Olivais são uma freguesia do oriente de Lisboa, planeada nos anos 50 e 60 — Olivais Norte e Olivais Sul —, com blocos de habitação afastados entre si e espaço à porta, e com a Encarnação, um bairro de moradias. Fica junto ao aeroporto e à Segunda Circular, perto do Parque das Nações. Mesmo com espaço, reservar o lugar da carrinha na rua pede autorização da Câmara Municipal de Lisboa.",
    ],
  },
  {
    slug: "loures",
    nome: "Loures",
    distrito: "Lisboa",
    geo: { lat: 38.8308, lng: -9.1684 },
    rotasComuns: [
      "Loures → Lisboa",
      "Sacavém → Parque das Nações",
      "Loures → Odivelas",
      "Loures → Margem Sul (ponte Vasco da Gama)",
    ],
    landmarks: [
      "Santo António dos Cavaleiros — torres com elevador e acesso fácil",
      "Centro de Loures e Bobadela — casas antigas de dois pisos, com escada interior estreita",
      "Sacavém e Camarate — trânsito nas horas de ponta",
      "Fora das horas de ponta, estacionar não é problema",
    ],
    desafio:
      "Loures é um concelho de contrastes: em Santo António dos Cavaleiros são torres com elevador e acesso fácil; no centro de Loures e na Bobadela, casas antigas de dois pisos com escada interior estreita, onde os móveis grandes descem desmontados. Diga no pedido qual das duas é a sua.",
    faqs: [
      {
        pergunta: "Fazem mudanças de Loures para Lisboa?",
        resposta:
          `Sim, e no sentido contrário também. O trajeto entra na proposta; diga as duas moradas e os acessos, e recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Casa antiga com escada interior estreita — dá?",
        resposta:
          "Dá, com os móveis maiores desmontados. Peça desmontagem e montagem no pedido, para virem incluídas na proposta.",
      },
      {
        pergunta: "Quanto custa uma mudança em Loures?",
        resposta:
          "Depende do volume, dos acessos e da distância até ao destino. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["odivelas", "lumiar", "olivais", "lisboa"],
    linhaNoHub: "De Sacavém a Santo António dos Cavaleiros",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "Loures tem dez freguesias, e uma mudança em Sacavém não se parece com uma em Bucelas. Junto a Lisboa — Moscavide e Portela, Sacavém e Prior Velho, Camarate, Unhos e Apelação, Santo António dos Cavaleiros e Frielas — há prédios de habitação de vários andares; mais a norte, em Bucelas, Fanhões, Lousa e no Tojal, aldeias e quintas, com caminhos estreitos. A A8, a A1 e a CREL atravessam o concelho. Ocupar a via para a carga pede autorização da Câmara Municipal de Loures.",
    ],
  },
  {
    slug: "monte-abraao",
    nome: "Monte Abraão",
    distrito: "Lisboa",
    geo: { lat: 38.7647, lng: -9.2603 },
    rotasComuns: [
      "Monte Abraão → Lisboa",
      "Massamá → Amadora",
      "Monte Abraão → Sintra",
      "Cacém → Oeiras",
    ],
    landmarks: [
      "Monte Abraão e Massamá — blocos altos construídos em conjunto, com elevador na maioria",
      "Acessos entre blocos — muitas vezes só pedonais",
      "Cacém e Agualva — ruas interiores de residentes",
      "Avenidas principais — estacionamento suficiente",
    ],
    desafio:
      "Em Monte Abraão os blocos têm elevador, mas os acessos entre eles são muitas vezes só pedonais: há um troço a pé entre a porta do prédio e a carrinha. Diga no pedido onde a carrinha consegue parar — essa distância entra no tempo da mudança.",
    faqs: [
      {
        pergunta: "A carrinha chega à porta do prédio?",
        resposta:
          "Nem sempre: entre muitos blocos de Monte Abraão e Massamá só há acesso a pé. Diga no pedido onde se pode parar — o parceiro conta com esse troço na proposta.",
      },
      {
        pergunta: "Fazem mudanças de Monte Abraão para Lisboa?",
        resposta:
          `Sim. O trajeto entra na proposta; diga as duas moradas, os andares e se há elevador, e recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Quanto custa uma mudança em Monte Abraão?",
        resposta:
          "Depende do volume, do andar, do acesso entre o prédio e a carrinha e da distância até ao destino. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["queluz", "sintra", "amadora", "oeiras"],
    linhaNoHub: "Blocos altos e caminhos só para peões",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "Monte Abraão faz parte da freguesia de Massamá e Monte Abraão, no concelho de Sintra: blocos altos junto à linha do comboio de Sintra, com muitos caminhos só para peões entre os prédios. A carrinha nem sempre chega à entrada, e o último troço faz-se a pé — diga no pedido onde ela pode parar. O IC19 passa ao lado, e reservar o espaço da carrinha pede autorização da Câmara Municipal de Sintra.",
    ],
  },
  {
    slug: "queluz",
    nome: "Queluz",
    distrito: "Lisboa",
    geo: { lat: 38.7566, lng: -9.2545 },
    rotasComuns: [
      "Queluz → Lisboa",
      "Queluz → Amadora",
      "Queluz → Sintra",
      "Belas → Oeiras",
    ],
    landmarks: [
      "Centro histórico junto ao Palácio — ruas estreitas e trânsito condicionado",
      "Junto à estação — estacionar é complicado",
      "Massamá e Belas — urbanizações com bom acesso",
      "Pendão — fora do centro, sem dificuldade para a carrinha",
    ],
    desafio:
      "O centro histórico de Queluz, junto ao Palácio, tem ruas estreitas e trânsito condicionado, e junto à estação estacionar é complicado. À volta, Massamá e Belas são urbanizações com bom acesso. Diga a rua no pedido — é o que decide a viatura certa.",
    faqs: [
      {
        pergunta: "E se a casa for junto ao Palácio ou à estação?",
        resposta:
          "Diga a rua e o andar no pedido. Com ruas estreitas e pouco lugar para parar, o parceiro pode vir com uma viatura mais pequena ou contar com transporte a pé — e isso vem na proposta.",
      },
      {
        pergunta: "Fazem mudanças de Queluz para Lisboa?",
        resposta:
          `Sim. O trajeto entra na proposta; diga as duas moradas e os acessos, e recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "Quanto custa uma mudança em Queluz?",
        resposta:
          "Depende do volume, dos acessos nas duas moradas e da distância entre elas. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["monte-abraao", "amadora", "sintra", "benfica"],
    linhaNoHub: "Do Palácio a Belas e Massamá",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "Queluz faz parte da freguesia de Queluz e Belas, no concelho de Sintra. Junto ao Palácio Nacional de Queluz fica o centro antigo, com ruas estreitas; à volta, prédios de habitação de várias épocas; e para os lados de Belas, moradias e condomínios. O IC19 e a CREL passam aqui, com saída para Lisboa, Sintra, Oeiras e Loures. Para reservar o lugar da carrinha, a autorização é da Câmara Municipal de Sintra.",
    ],
  },
  {
    slug: "amora",
    nome: "Amora",
    distrito: "Setúbal",
    geo: { lat: 38.6262, lng: -9.1167 },
    rotasComuns: [
      "Amora → Lisboa (ponte 25 de Abril)",
      "Amora → Seixal",
      "Amora → Almada",
      "Amora → Sesimbra",
    ],
    landmarks: [
      "Cruz de Pau — blocos mais antigos, nem sempre com elevador",
      "Paivas e Fogueteiro — bairros dos anos 80 e 90, com prédios de quatro a seis andares",
      "Ruas desenhadas já a pensar no automóvel — estacionamento folgado",
      "Elevador na maioria dos prédios",
    ],
    desafio:
      "A Amora é feita de bairros de expansão dos anos 80 e 90, com prédios de quatro a seis andares e elevador na maioria — mas nem sempre nos blocos mais antigos da Cruz de Pau. Diga o andar e se há elevador: um quinto andar sem elevador muda o número de pessoas.",
    faqs: [
      {
        pergunta: "É fácil estacionar a carrinha na Amora?",
        resposta:
          "Sim, na maior parte: as ruas foram desenhadas já a pensar no automóvel, e o estacionamento é folgado.",
      },
      {
        pergunta: "E num prédio sem elevador da Cruz de Pau?",
        resposta:
          "Diga o andar no pedido e os móveis maiores. Sem elevador, a subida e a descida pela escada contam no tempo e no número de pessoas — e vêm na proposta.",
      },
      {
        pergunta: "Quanto custa uma mudança na Amora?",
        resposta:
          "Depende do volume, do andar, de haver elevador e da distância até ao destino. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["seixal", "corroios", "almada", "sesimbra"],
  },
  {
    slug: "moita",
    nome: "Moita",
    distrito: "Setúbal",
    geo: { lat: 38.6508, lng: -8.9906 },
    rotasComuns: [
      "Moita → Lisboa (ponte Vasco da Gama)",
      "Moita → Barreiro",
      "Moita → Montijo",
      "Baixa da Banheira → Setúbal",
    ],
    landmarks: [
      "Baixa da Banheira e Vale da Amoreira — bairros densos de prédios sem garagem",
      "Moita e Alhos Vedros — mais casa térrea com quintal, acesso directo",
      "Ruas centrais da Baixa da Banheira — estacionar é difícil",
      "Fora do centro — estacionamento razoável",
    ],
    desafio:
      "No concelho da Moita há dois tipos de mudança: na Baixa da Banheira e no Vale da Amoreira, prédios densos sem garagem, onde a carrinha pode ter de parar longe; na Moita e em Alhos Vedros, casas térreas com quintal e acesso directo. Diga no pedido qual é a sua.",
    faqs: [
      {
        pergunta: "Fazem mudanças da Moita para Lisboa?",
        resposta:
          `Sim, pela ponte Vasco da Gama, com a portagem incluída na proposta. Diga as duas moradas e os acessos: recebe propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
      },
      {
        pergunta: "E na Baixa da Banheira, onde é difícil parar?",
        resposta:
          "Diga a rua e o andar no pedido. Se a carrinha tiver de ficar longe da porta, o parceiro conta com o transporte a pé — e isso vem na proposta.",
      },
      {
        pergunta: "Quanto custa uma mudança na Moita?",
        resposta:
          "Depende do volume, dos acessos e da distância até ao destino. Paga-se à hora, " + MODELO_DA_MUDANCA_CURTO + ": no simulador vê os parceiros, a nota e o preço de cada um.",
      },
    ],
    testemunho: null,
    cidadesVizinhas: ["barreiro", "montijo", "alcochete", "palmela"],
    linhaNoHub: "Baixa da Banheira, Alhos Vedros e a Vasco da Gama",
    // d196 (03-12-2026): um parágrafo próprio — as freguesias, os prédios e os acessos.
    textoLocal: [
      "A Moita tem quatro freguesias: Alhos Vedros; Baixa da Banheira e Vale da Amoreira; Moita; e Gaio-Rosário e Sarilhos Pequenos. Na Baixa da Banheira e no Vale da Amoreira há sobretudo prédios de habitação, em ruas onde é difícil parar; na vila da Moita e em Alhos Vedros, núcleos antigos junto ao rio; no Gaio-Rosário e em Sarilhos Pequenos, casas baixas e quintas. Ocupar a rua com a carrinha pede autorização da Câmara Municipal da Moita.",
    ],
  },
];

/**
 * As cidades com página de mudanças. As terras que se juntaram ao concelho
 * (d13) ficam de fora: /mudancas/amora faz 301 para /mudancas/seixal.
 */
export const CIDADES_MUDANCAS: CidadeMudanca[] = TODAS_AS_CIDADES_MUDANCAS.filter(
  (c) => !(c.slug in TERRAS_JUNTAS_AO_CONCELHO),
);

export function getCidadeMudancaBySlug(slug: string): CidadeMudanca | undefined {
  return CIDADES_MUDANCAS.find((c) => c.slug === slug);
}

/** Slugs de todas as cidades — usado por generateStaticParams no Next */
export function getAllCidadeSlugs(): string[] {
  return CIDADES_MUDANCAS.map((c) => c.slug);
}
