/**
 * AS RECOLHAS E OS ESVAZIAMENTOS COM TEXTO PRÓPRIO POR CIDADE — d199 (03-12-2026).
 *
 * O mesmo que a d196 fez às mudanças, agora nas páginas geradas pelo [...slug]
 * (recolha-moveis-*, recolha-monos-*, recolha-entulho-*, esvaziamento-casas-*).
 * Eram o mesmo molde com o nome da terra trocado: cerca de 70 % das frases de
 * seis palavras repetiam-se entre as páginas do mesmo serviço.
 *
 * Cada cidade principal tem aqui um texto da cidade (casas, ruas, acessos), as
 * freguesias com o nome oficial e, por serviço, um texto seu e uma ou duas
 * perguntas suas. As outras têm, por serviço, pelo menos um parágrafo seu.
 *
 * REGRAS DESTE FICHEIRO (as de cidades-local.ts e de recolha-da-camara.ts):
 *   · nada inventado — o que se diz da câmara, da junta, dos SIMAR ou dos SMAS
 *     sai das fontes oficiais de recolha-da-camara.ts; as freguesias são as da
 *     reorganização administrativa de 2013; as ruas e as casas descrevem o terreno;
 *   · sem preços (vêm das funções de precos-publicos.ts e sacos-de-entulho.ts),
 *     sem tempos de viagem nem distâncias, sem «no próprio dia», sem contentores;
 *   · quem faz o trabalho é o parceiro escolhido, nunca a CLYON.
 *
 * O teste d199-recolhas-sem-repeticao.test.ts guarda isto.
 */

import { CAMARA_LX_LINHA_VERDE } from "./telefones-da-camara-de-lisboa";
import type { ServicoSlug } from "./cidades-local";

export type PerguntaPropria = { q: string; a: string };

export interface TextoDoServico {
  /** Um ou mais parágrafos próprios deste serviço nesta cidade. */
  texto: string[];
  /** Perguntas próprias (entram também no FAQPage). */
  faqs?: PerguntaPropria[];
}

export interface RecolhasDaCidade {
  slug: string;
  /** As casas, as ruas e os acessos — partilhado pelos quatro serviços. */
  casasERuas?: string;
  /** Freguesias com o nome oficial (lei n.º 11-A/2013). */
  freguesias?: string[];
  porServico: Partial<Record<ServicoSlug, TextoDoServico>>;
}

/** As catorze cidades principais, as que levam o texto completo. */
export const CIDADES_PRINCIPAIS_D199 = [
  "lisboa", "almada", "seixal", "setubal", "cascais", "sintra", "oeiras",
  "amadora", "odivelas", "loures", "barreiro", "moita", "montijo", "palmela",
] as const;

export const RECOLHAS_POR_CIDADE: RecolhasDaCidade[] = [
  // ── Lisboa ───────────────────────────────────────────────────────────────
  {
    slug: "lisboa",
    casasERuas:
      "Em Lisboa a casa diz muito do trabalho. Na Baixa pombalina e nos prédios gaioleiros de Arroios e das Avenidas Novas, as escadas são de madeira, estreitas, e o elevador, quando existe, leva duas pessoas e pouco mais. Em Alfama, na Mouraria e na Graça há escadinhas e calçada onde a carrinha fica no largo mais próximo. Telheiras, o Parque das Nações e a Alta de Lisboa têm garagem, elevador largo e lugar de cargas e descargas.",
    freguesias: [
      "Ajuda", "Alcântara", "Alvalade", "Areeiro", "Arroios", "Avenidas Novas", "Beato", "Belém",
      "Benfica", "Campo de Ourique", "Campolide", "Carnide", "Estrela", "Lumiar", "Marvila", "Misericórdia",
      "Olivais", "Parque das Nações", "Penha de França", "Santa Clara", "Santa Maria Maior", "Santo António",
      "São Domingos de Benfica", "São Vicente",
    ],
    porServico: {
      "recolha-moveis": {
        texto: [
          "O móvel que mais dá trabalho em Lisboa é o roupeiro antigo de madeira maciça num terceiro ou quarto andar de um prédio gaioleiro: não passa inteiro na volta da escada e tem de ser desmontado lá em cima. Se for o seu caso, diga-o no pedido e junte uma fotografia da escada. Numa rua da EMEL, combinar o horário com o parceiro poupa voltas à procura de lugar.",
          "Nos bairros mais recentes, como Telheiras ou o Parque das Nações, o trabalho é quase sempre mais simples: elevador largo, garagem e lugar de cargas à porta. Em Campo de Ourique, na Estrela ou na Penha de França, os prédios antigos voltam a pedir escada e desmontagem. A mesma cómoda pode custar mais num quarto andar da Graça do que num rés-do-chão de Benfica, e é por isso que a proposta pede o andar e o acesso.",
        ],
        faqs: [
          {
            q: "Moro num prédio antigo em Arroios sem elevador. Conseguem tirar um roupeiro grande?",
            a: "Sim, desmontado. Os roupeiros antigos de madeira maciça raramente passam inteiros nas escadas dos prédios gaioleiros. Indique no pedido o andar, que não há elevador e, se puder, uma fotografia da escada: o parceiro conta a desmontagem e a descida na proposta.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Em Lisboa, a Câmara recolhe os monos das casas sem custo, mas o dia, a hora e o local são os que ela marca, e pôr o mono no passeio fora desse acordo não é permitido. Num prédio sem elevador, isso quer dizer descer o colchão ou o sofá por conta própria. Pela plataforma, o parceiro escolhido tira-o de dentro de casa, de qualquer andar, no dia que combinar consigo.",
          "A recolha municipal faz sentido para o mono que já está no rés-do-chão e pode esperar pela data. Nos prédios sem elevador do centro, ou quando o mono é um colchão, um sofá-cama e um móvel de televisão ao mesmo tempo, a recolha paga resolve tudo numa ida. Se vive numa rua estreita de Alfama ou da Mouraria, diga no pedido onde a carrinha consegue parar, e se há escadinhas entre a rua e a porta.",
        ],
        faqs: [
          {
            q: "Posso deixar o mono na rua em Lisboa à espera da recolha da Câmara?",
            a: `Não. Em Lisboa, os monos só vão para o local, no dia e à hora combinados com a Câmara (pelo Na Minha Rua LX, pelo ${CAMARA_LX_LINHA_VERDE} ou na junta de freguesia); deixá-los na rua sem esse acordo não é permitido. Se não pode esperar pela data, ou não consegue descê-los, um parceiro tira-os de dentro de casa.`,
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "Em Lisboa, a Câmara leva sem custo até 1 m³ por obra, se a obra for isenta de licença e o entulho vier separado e sem amianto. Uma casa de banho ou uma cozinha remodelada num andar alto pode passar disso, e o entulho ainda tem de descer. O parceiro ensaca-o em sacos, desce-o pela escada e leva-o a operador licenciado; nos bairros históricos, diga onde a carrinha pode parar.",
          "Numa obra em Lisboa, o entulho raramente está todo no mesmo sítio: parte na varanda, parte na casa de banho, parte já ensacada no patamar. Conte os sacos que tem, ou tire uma fotografia, e diga se a obra é de um empreiteiro: nesse caso o destino do entulho é responsabilidade de quem faz a obra, e o parceiro pode tratar do transporte para operador licenciado se o pedido o disser.",
        ],
        faqs: [
          {
            q: "Fiz obras num andar sem elevador em Lisboa. Quem desce o entulho?",
            a: "O parceiro escolhido, se o pedir assim: ensaca, desce pela escada e leva o entulho a um operador licenciado. Diga no pedido o andar, que não há elevador e quantos sacos são, ou envie uma fotografia, para a proposta já contar a descida.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Muitos esvaziamentos em Lisboa são casas de família em prédios antigos, depois de uma herança ou antes de vender, com o recheio de décadas: loiça, livros, roupa, móveis pesados. A Câmara leva os monos, mas o recheio miúdo não é mono. O parceiro esvazia divisão a divisão, desce tudo e deixa a casa vazia; se o prédio não tem elevador, ou fica numa rua estreita de Alfama, isso diz-se no pedido.",
          "Antes de pedir, separe o que fica: documentos, fotografias, objetos de valor sentimental, o que a família quer guardar. O resto pode sair todo de uma vez. Nas Avenidas Novas e em Arroios, muitos prédios têm administração de condomínio com regras para mudanças e saídas de volume — pergunte e diga-as no pedido, para o parceiro marcar dentro desses horários.",
        ],
        faqs: [
          {
            q: "Herdei um apartamento em Lisboa e não moro cá. Como se faz o esvaziamento?",
            a: "Combine quem abre a porta (um familiar, o porteiro ou a imobiliária), diga o que fica e o que sai e envie fotografias de cada divisão. Com isso os parceiros respondem com o preço fechado, e o escolhido faz o esvaziamento na data combinada consigo.",
          },
        ],
      },
    },
  },

  // ── Almada ───────────────────────────────────────────────────────────────
  {
    slug: "almada",
    casasERuas:
      "Almada tem três tipos de casa. Em Almada Velha e em Cacilhas, ruas antigas e estreitas, prédios baixos sem elevador. No Pragal, no Feijó e no Laranjeiro, blocos de vários andares com elevador pequeno. Na Charneca de Caparica e na Sobreda, moradias com portão e quintal, onde a carrinha entra até à porta. Na Costa da Caparica, no verão, estacionar junto aos prédios da praia é o mais difícil.",
    freguesias: [
      "Almada, Cova da Piedade, Pragal e Cacilhas", "Caparica e Trafaria", "Charneca de Caparica e Sobreda",
      "Costa da Caparica", "Laranjeiro e Feijó",
    ],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Nas moradias da Charneca e da Sobreda saem muitas vezes peças de jardim e de garagem junto com os móveis da casa: mesas de exterior, bancadas, estantes metálicas. Ponha tudo no mesmo pedido. Nos blocos do Laranjeiro e do Feijó, o elevador costuma ser curto para um sofá de três lugares; diga se cabe ou não.",
          "Em Cacilhas e em Almada Velha a rua é estreita e o lugar à porta é raro, por isso o parceiro pode ter de parar mais longe e carregar a pé. Na Costa da Caparica, os prédios junto à praia enchem de carros nos fins de semana de verão. Se puder, marque fora desses dias e diga no pedido se há garagem ou pátio onde a carrinha possa entrar.",
        ],
        faqs: [
          {
            q: "Posso levar os móveis velhos ao ecocentro em Almada?",
            a: "Sim: sofás, colchões e móveis podem ir ao Ecocentro de Almada, na Sobreda, por quem os levar. Se não tem como os transportar, ou estão num andar sem elevador, um parceiro vai buscá-los a casa — é um serviço pago, com o preço fechado na proposta.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Em Almada a recolha de monos é das juntas e uniões de freguesias, cada uma com a sua linha verde, e o mono fica no local e na data marcados — nunca junto ao ecoponto. Quem não consegue tirar o mono de casa, ou precisa de o ver sair num dia certo, pode pedir a um parceiro da Margem Sul, que o retira de dentro e o leva.",
          "Para quem vive na Charneca ou na Sobreda, o mono pode estar no quintal ou no anexo há anos — um móvel de jardim, um colchão velho, uma bicicleta partida. A junta recolhe-o se estiver no local combinado; o parceiro vai buscá-lo onde estiver. Junte uma fotografia e diga se a carrinha entra pelo portão.",
        ],
        faqs: [
          {
            q: "Em Almada, a quem peço a recolha de monos?",
            a: "À sua junta ou união de freguesias, pela linha verde de cada uma. Em Almada, Cova da Piedade, Pragal e Cacilhas é o 800 100 304, que também aceita marcação online. É gratuita e o mono fica no local e na data combinados.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "A Câmara de Almada recolhe o entulho de pequenas obras em sacos de 1 m³, com taxa, requisitados nos Espaços Cidadão da Costa da Caparica, da Sobreda e do Feijó, e só leva betão, tijolo, ladrilho, telha, cerâmica, terra e pedra. Pladur, madeira e restos misturados ficam de fora. Com o parceiro, o entulho vai em sacos e pode ir misturado com o que a obra deixou, desde que não seja perigoso.",
          "Numa remodelação no Pragal ou no Laranjeiro, o entulho desce de um prédio de vários andares, e o elevador do condomínio raramente pode ser usado para isso sem regras. Diga se pode usar o elevador, em que horário, e quantos sacos tem. Numa moradia da Charneca, diga se o entulho está já à frente da casa ou ainda lá dentro.",
        ],
        faqs: [
          {
            q: "Tenho pladur e madeira da obra em Almada. A Câmara leva?",
            a: "No saco da Câmara de Almada não: só vai betão, tijolo, ladrilho, telha, cerâmica, terra e pedra. O pladur, a madeira e os restos misturados podem ir com um parceiro, que os leva a operador licenciado. Diga no pedido o que há, para a proposta o contar.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Em Almada, um esvaziamento numa moradia da Charneca não é igual a um num terceiro andar do Pragal: na moradia há anexo, garagem e quintal; no prédio há escada e elevador pequeno. Diga no pedido se o anexo e a garagem também saem, e se há alguma coisa que deve ficar.",
          "Em Almada esvaziam-se casas depois de heranças, antes de arrendar ou de vender, e muitas vezes quem trata vive noutro concelho. Combine quem abre a porta e envie fotografias de cada divisão: com isso as propostas vêm certas. O que tiver valor ou estiver em bom estado, separe antes ou diga no pedido o que quer que fique.",
        ],
        faqs: [
          {
            q: "Posso levar parte do recheio ao ecocentro em Almada e deixar o resto ao parceiro?",
            a: "Sim: sofás, colchões e móveis podem ir ao Ecocentro de Almada, na Sobreda, por quem os levar. Diga no pedido o que já saiu, para a proposta contar só com o que fica.",
          },
        ],
      },
    },
  },

  // ── Seixal ───────────────────────────────────────────────────────────────
  {
    slug: "seixal",
    casasERuas:
      "O Seixal cresceu de três maneiras: Fernão Ferro em moradias com quintal; a Amora, a Cruz de Pau e o Miratejo em prédios altos com elevador; e os núcleos antigos do Seixal, de Arrentela e de Paio Pires, junto à baía, em casas baixas e ruas apertadas. Nas zonas de prédios, os lugares à porta estão quase sempre ocupados ao fim do dia.",
    freguesias: ["Amora", "Corroios", "Fernão Ferro", "Seixal, Arrentela e Aldeia de Paio Pires"],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Nas moradias de Fernão Ferro, a recolha junta muitas vezes os móveis da casa com o que está no anexo ou na garagem. Nos prédios da Amora e de Corroios, conte a altura do elevador antes de pedir: a cama de casal com estrado costuma descer por partes.",
          "Em Paio Pires e no núcleo antigo do Seixal, as ruas junto à baía são apertadas e a carrinha pode ficar no largo mais próximo. Em Corroios e no Miratejo, os prédios têm elevador, mas o lugar à porta ao fim do dia é difícil. Diga no pedido a hora que lhe dá jeito e se o prédio tem garagem.",
        ],
        faqs: [
          {
            q: "No Seixal, compensa pedir a um parceiro ou esperar pela Câmara?",
            a: "A Câmara do Seixal recolhe monos sem custo, até 8 m³, uma vez por semana em dias fixos para cada freguesia, e os móveis ficam à porta no dia combinado. Se não os consegue pôr à porta, se precisa de outro dia ou de desmontar, um parceiro retira-os de dentro de casa — é pago, com o preço fechado antes.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "No Seixal, a Câmara passa uma vez por semana, num dia fixo para cada freguesia, e recolhe até 8 m³ sem custo pela Linha Seixal Limpo. Os monos também se podem entregar no Centro Municipal de Higiene Urbana de Fernão Ferro ou no Ecocentro de Vale de Milhaços. Quando o dia da freguesia não serve, ou o mono ainda está no primeiro andar, é aí que entra o parceiro.",
          "A recolha municipal do Seixal é generosa no volume, mas o dia é o da freguesia e o mono tem de estar à porta. Quem trabalha nesse dia, ou tem o mono num andar alto da Amora, ou quer retirar também o que não é mono (eletrodomésticos, caixas, restos de obra), resolve tudo de uma vez com um parceiro.",
        ],
        faqs: [
          {
            q: "Qual é o dia da recolha de monos na minha freguesia do Seixal?",
            a: "Cada freguesia tem o seu dia fixo, uma vez por semana. Pergunte pela Linha Seixal Limpo, 210 976 011 (das 9h às 17h30), ou por seixal.limpo@cm-seixal.pt, onde também se marca a recolha.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "No Seixal há três caminhos para o entulho: o saco de 1 m³ que a Câmara aluga para obras isentas de licença, a entrega no Centro Municipal de Higiene Urbana de Fernão Ferro (até 1 m³ por dia, já triado) ou no Ecoparque da Amarsul, e o parceiro. O parceiro é para quando o entulho ainda está dentro de casa, não está triado, ou é mais do que se consegue levar no carro.",
          "Em Fernão Ferro, muitas obras são em moradias com quintal, e o entulho fica amontoado ao lado da casa, misturado com terra e restos de jardim. Diga isso no pedido, com uma fotografia: o parceiro ensaca o que está solto e leva também o que já está em sacos. Nos prédios da Amora, diga o andar e se o elevador pode ser usado.",
        ],
        faqs: [
          {
            q: "Posso levar o entulho da obra a Fernão Ferro?",
            a: "Sim, ao Centro Municipal de Higiene Urbana de Fernão Ferro, até 1 m³ por dia e já triado; o Ecoparque do Seixal, da Amarsul, também recebe. Se não tem como o transportar, um parceiro ensaca-o e leva-o.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Esvaziar uma moradia em Fernão Ferro é diferente de esvaziar um T2 na Amora: na moradia há quintal, anexos e garagem, às vezes com anos de coisas guardadas; no prédio, o que conta é o elevador e o lugar para a carrinha. Diga no pedido as divisões e os espaços de fora que também saem.",
          "Muitos esvaziamentos no Seixal acontecem antes de vender ou de arrendar uma moradia de família. Diga se a casa vai ficar completamente vazia ou se ficam alguns móveis, e se o quintal, o barracão e a garagem também entram. Quanto mais o pedido disser, mais perto do valor final fica a proposta.",
        ],
        faqs: [
          {
            q: "Os móveis de um esvaziamento podem ir na recolha da Câmara do Seixal?",
            a: "Os monos sim: até 8 m³, sem custo, no dia fixo da freguesia, à porta. O recheio miúdo — roupa, loiça, livros, caixas — não é mono. Para a casa toda de uma vez, de dentro para fora, peça propostas a parceiros.",
          },
        ],
      },
    },
  },

  // ── Setúbal ──────────────────────────────────────────────────────────────
  {
    slug: "setubal",
    casasERuas:
      "Em Setúbal, o centro histórico, o Troino e as Fontainhas têm ruas estreitas e prédios antigos sem elevador; a Avenida Luísa Todi tem trânsito e pouca paragem. O Bairro Azul, a Bela Vista e as Manteigadas são prédios de habitação com acesso de carrinha. Em Azeitão há moradias e quintas, com portão e caminhos de terra até à casa.",
    freguesias: [
      "Azeitão (São Lourenço e São Simão)", "Gâmbia-Pontes-Alto da Guerra", "Sado",
      "Setúbal (São Julião, Nossa Senhora da Anunciada e Santa Maria da Graça)", "Setúbal (São Sebastião)",
    ],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Em Setúbal, os Serviços Municipalizados recolhem os móveis velhos sem custo, com marcação, até 3 m³. A recolha paga serve quem os tem num andar do centro sem elevador, numa quinta de Azeitão longe da estrada, ou precisa de desmontar antes. Diga no pedido o acesso e quantas peças são.",
          "No Bairro Azul e na Bela Vista há prédios com elevador e acesso simples; no centro, junto à Avenida Luísa Todi, parar a carrinha é o mais difícil. Em Azeitão, os móveis podem estar numa casa afastada da estrada. Diga no pedido onde é a casa, o andar e quantas peças são, para a proposta já contar com isso.",
        ],
        faqs: [
          {
            q: "Quem recolhe móveis velhos em Setúbal sem custo?",
            a: "Os Serviços Municipalizados de Setúbal (SMS), com marcação pelo 800 210 522 (chamada gratuita) ou pelo 265 245 900, antes de pôr o que quer que seja na rua. Acima de 3 m³ a remoção é paga. Se precisa que tirem os móveis de dentro de casa, peça a um parceiro.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Os monos em Setúbal marcam-se com os SMS antes de irem para a rua, e só a partir de 3 m³ a remoção é paga. As lojas que vendem eletrodomésticos grandes recebem o usado quando entregam o novo. O parceiro é para o mono que ainda está lá em cima, ou para quando quer tudo fora num dia certo.",
          "O mono que a recolha municipal não resolve é, muitas vezes, o que está num andar alto sem elevador do centro, ou numa quinta de Azeitão a que o camião não chega. É aí que o parceiro entra: retira-o de dentro, leva-o, e a data combina-se consigo.",
        ],
        faqs: [
          {
            q: "Comprei um frigorífico novo em Setúbal. Quem leva o antigo?",
            a: "A loja que lhe vende o novo é obrigada por lei a recolher o usado. Se o antigo não foi trocado na loja, os SMS recolhem-no com marcação, ou um parceiro tira-o de casa no dia que combinar.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "Os SMS de Setúbal vendem um saco de 1 m³ com a recolha incluída, no Parque Municipal de Poçoilos, nas lojas SMS de Setúbal e de Azeitão e em duas juntas; há dez dias para o encher e um máximo de três. Para obras com mais entulho, entulho por ensacar, ou numa rua do centro onde o saco não pode ficar, o parceiro ensaca e leva.",
          "No centro de Setúbal, o saco grande na rua atrapalha o trânsito e nem sempre é possível; nas quintas de Azeitão, o entulho de uma obra no anexo pode ficar longe da estrada. Diga no pedido onde está o entulho, se já está ensacado e quanto é, e se a obra foi feita por empresa.",
        ],
        faqs: [
          {
            q: "Em Setúbal, onde compro o saco da Câmara para o entulho?",
            a: "Aos SMS: no Parque Municipal de Poçoilos, nas lojas SMS de Setúbal e de Azeitão ou nas juntas de Gâmbia-Pontes-Alto da Guerra e do Sado. Na compra marca-se o dia e o local da recolha. Se é mais do que três sacos, ou não tem quem o ensaque, peça a um parceiro.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Em Azeitão, esvaziar uma quinta ou uma moradia antiga é tirar a casa, a adega e o barracão; no centro de Setúbal é descer um recheio por escadas estreitas para uma rua onde a carrinha mal pára. As duas coisas mudam o tempo e o número de pessoas — diga no pedido qual é a sua.",
          "No centro histórico, um esvaziamento pode precisar de mais pessoas para descer tudo pelas escadas, e a carrinha não fica à porta muito tempo. Em Azeitão, o mais demorado é muitas vezes o que está fora de casa: adega, barracão, garagem. Fotografias de cada espaço ajudam o parceiro a dar o preço certo.",
        ],
        faqs: [
          {
            q: "Vou esvaziar uma quinta em Azeitão. O que digo no pedido?",
            a: "O caminho até à casa e se a carrinha entra pelo portão, o que há na adega, nos anexos e no barracão, e se há alfaias ou restos de obra. Tintas, químicos e outros resíduos perigosos ficam de fora.",
          },
        ],
      },
    },
  },

  // ── Cascais ──────────────────────────────────────────────────────────────
  {
    slug: "cascais",
    casasERuas:
      "No centro de Cascais e no Monte Estoril há ruas antigas, prédios baixos sem elevador e moradias com escadas no jardim até à porta. Carcavelos e a Parede são prédios junto à linha do comboio. Em São Domingos de Rana e em Alcabideche, urbanizações recentes e moradias com portão; nos condomínios fechados, a entrada da carrinha combina-se com a portaria.",
    freguesias: ["Alcabideche", "Carcavelos e Parede", "Cascais e Estoril", "São Domingos de Rana"],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Muitas moradias de Cascais e do Estoril têm escadas exteriores entre a rua e a casa: um sofá ou um móvel de jardim desce à mão até ao portão. Em condomínio, avise a portaria do dia e da carrinha. Os móveis velhos também são monos para a Cascais Ambiente, que os recolhe sem custo com marcação.",
          "Em Carcavelos e na Parede, muitos prédios perto da linha têm elevador pequeno e escadas estreitas; em São Domingos de Rana e Alcabideche, as moradias têm garagem e portão, e a carrinha entra. Diga no pedido em que zona do concelho fica a casa e se há portaria ou código de entrada.",
        ],
        faqs: [
          {
            q: "Vivo num condomínio em Cascais. O parceiro trata da entrada?",
            a: "Combine com a portaria o dia e diga no pedido que é um condomínio fechado, com o acesso ao lote e se há garagem. O parceiro escolhido confirma consigo a hora, e a portaria sabe quem vai entrar.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Em Cascais procura-se também por «monstros». A Cascais Ambiente recolhe-os sem custo pela Linha Cascais ou pelo FixCascais, com antecedência, e só vão para a rua no dia indicado. Portas, janelas, loiças sanitárias e restos de obra não contam como monos: para esses, ou para o mono que ainda está em casa, pede-se a um parceiro.",
          "A recolha da Cascais Ambiente marca-se com antecedência e o mono vai para a rua só no dia indicado. Nas moradias do Estoril e do Monte Estoril, levar um sofá do jardim até à rua já é meio trabalho. O parceiro trata disso e leva também o que não é mono.",
        ],
        faqs: [
          {
            q: "A Cascais Ambiente leva uma sanita ou portas velhas?",
            a: "Não como monos: portas, janelas, loiças sanitárias e outros restos de obra ficam de fora da recolha de monos. Podem ir com um parceiro, junto com o resto do que tem para tirar.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "A Cascais Ambiente recolhe o entulho de pequenas obras, mas é um serviço pago e antecipado, em saco de 1 m³ que se compra ou em sacos de ráfia até 50 litros, e a data combina-se depois de avaliado o acesso. Com o parceiro, a proposta diz o preço antes de começar e o entulho sai na data que combinar.",
          "Nas moradias de Cascais, o entulho de uma obra fica muitas vezes no jardim ou na garagem, e a rua é residencial e estreita. Diga se a carrinha pode entrar, onde está o entulho e quantos sacos são. Num condomínio, avise a administração do dia da recolha.",
        ],
        faqs: [
          {
            q: "Em Cascais, a recolha de entulho da Câmara é gratuita?",
            a: "Não: a Cascais Ambiente recolhe o entulho de pequenas obras em casa como serviço pago, com pagamento antecipado. Numa obra de empreiteiro, o destino do entulho é de quem a faz. Um parceiro pode ensacá-lo e levá-lo, com o preço fechado na proposta.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Em Cascais esvaziam-se muitas casas de férias e moradias antes de vender ou de arrendar, por vezes com o dono fora do país. Diga no pedido quem abre, se há arrecadação ou garagem, e o que tem de ficar — um móvel para a imobiliária mostrar, por exemplo.",
          "Nas moradias de Cascais, o esvaziamento inclui muitas vezes jardim, garagem e arrecadação, além da casa. Nos apartamentos de Carcavelos e da Parede, o que conta é o elevador e o lugar à porta. Diga o tipo de casa, o que fica e quem abre, e o parceiro responde com o preço fechado.",
        ],
        faqs: [
          {
            q: "Não estou em Portugal. Posso tratar do esvaziamento da casa em Cascais à distância?",
            a: "Sim. Envie fotografias de cada divisão, diga quem abre a porta (um vizinho, a portaria ou a imobiliária) e o que tem de ficar. Recebe as propostas por mensagem e combina o dia com o parceiro escolhido.",
          },
        ],
      },
    },
  },

  // ── Sintra ───────────────────────────────────────────────────────────────
  {
    slug: "sintra",
    casasERuas:
      "O concelho de Sintra é grande e diferente de ponta a ponta. Algueirão-Mem Martins, Rio de Mouro, o Cacém e Agualva são prédios altos, com elevador e ruas cheias. A vila, a serra e Colares têm estradas estreitas e com curvas, e casas antigas com muros. Em São João das Lampas e na Terrugem há moradias e quintas, onde a carrinha entra pelo portão.",
    freguesias: [
      "Agualva e Mira-Sintra", "Algueirão-Mem Martins", "Almargem do Bispo, Pêro Pinheiro e Montelavar",
      "Cacém e São Marcos", "Casal de Cambra", "Colares", "Massamá e Monte Abraão", "Queluz e Belas",
      "Rio de Mouro", "Santa Maria e São Miguel, São Martinho e São Pedro de Penaferrim",
      "São João das Lampas e Terrugem",
    ],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Em Sintra, a recolha de monos da junta é gratuita até dez peças por mês, e os eletrodomésticos grandes recolhe-os a Electrão, em casa e sem custo. Pede-se a um parceiro quando os móveis estão num andar alto de Mem Martins e não há quem os desça, quando passam das dez peças, ou quando a casa é na serra, com acesso difícil.",
          "Em Algueirão-Mem Martins e Rio de Mouro, os prédios altos têm elevador, mas as ruas estão cheias e o lugar de cargas é raro. Na vila e em Colares, as casas antigas têm muros e escadas entre a rua e a porta. Diga no pedido a zona, o andar e se há lugar para a carrinha parar.",
        ],
        faqs: [
          {
            q: "Em Sintra, quantos móveis leva a junta sem pagar?",
            a: "Até dez peças por mês, com marcação na junta ou união de freguesias da zona (os SMAS publicam os contactos de todas). Acima disso paga-se a tarifa dos SMAS. Os eletrodomésticos grandes recolhe-os a Electrão, sem custo, pelo 800 262 333.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Em Sintra os monos marcam-se com a junta ou a união de freguesias, e só se põem no local e à hora combinados — fora disso há coima. Nas urbanizações do Cacém e de Rio de Mouro, isso quer dizer descer o mono no dia certo. O parceiro tira-o de casa quando isso não é possível.",
          "Quando passa das dez peças por mês, ou quando o mono é misturado com eletrodomésticos e caixas, a recolha da junta já não chega. O parceiro leva tudo de uma vez, de dentro de casa, e o preço vem fechado na proposta.",
        ],
        faqs: [
          {
            q: "Posso pôr o colchão velho na rua em Sintra?",
            a: "Só no local e à hora combinados com a junta ou a união de freguesias; antes disso dá coima. Se não pode estar em casa nesse dia, ou não consegue descê-lo, um parceiro leva-o de dentro de casa.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "Os SMAS de Sintra recolhem o entulho de obras isentas de licença até 1 m³, separado por materiais, e o Centro de Deposição Temporária de São João das Lampas recebe sem custo o de pequenas obras dos munícipes. Acima disso, ou com entulho misturado e por ensacar, o parceiro ensaca e leva a operador licenciado.",
          "Nas moradias de São João das Lampas e da Terrugem, as obras deixam muitas vezes entulho junto com madeira, ferro e restos de jardim. Nas urbanizações do Cacém e de Agualva, o entulho desce de andares altos. Diga onde está, quanto é e se está separado, para a proposta vir certa.",
        ],
        faqs: [
          {
            q: "Onde deixo entulho de uma pequena obra em Sintra?",
            a: "No Centro de Deposição Temporária de São João das Lampas, junto ao cemitério, de segunda a sábado, das 8h30 às 20h, sem custo para os munícipes. Ou peça a recolha aos SMAS, até 1 m³, pelo 800 210 020. Se não tem como o levar, um parceiro trata disso.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Em Sintra esvaziam-se tanto apartamentos em Mem Martins como casas antigas na serra ou em Colares, com sótão e arrecadações. Nas casas da serra, a estrada estreita pode obrigar a uma carrinha mais pequena e a mais viagens; diga a morada exata no pedido para o parceiro a ver antes.",
          "Nos apartamentos do Cacém e de Mem Martins, o esvaziamento é sobretudo uma questão de elevador e de lugar à porta. Nas casas antigas da vila e de Colares, há sótãos, caves e arrecadações com anos de coisas. Diga o que existe em cada espaço e o que deve ficar.",
        ],
        faqs: [
          {
            q: "A casa em Sintra fica na serra, numa estrada estreita. Isso muda alguma coisa?",
            a: "Pode mudar: numa estrada estreita e com curvas, o parceiro pode ter de usar uma carrinha mais pequena e fazer mais viagens. Diga a morada exata e envie uma fotografia do acesso, para isso vir contado na proposta.",
          },
        ],
      },
    },
  },

  // ── Oeiras ───────────────────────────────────────────────────────────────
  {
    slug: "oeiras",
    casasERuas:
      "Em Algés, Linda-a-Velha e Carnaxide há muitos prédios dos anos 60 e 70, alguns sem elevador. Paço de Arcos e Caxias têm núcleos antigos de ruas estreitas. Porto Salvo e o Taguspark juntam escritórios e urbanizações novas, com garagem. Queijas e Barcarena têm mais moradias.",
    freguesias: [
      "Algés, Linda-a-Velha e Cruz Quebrada-Dafundo", "Barcarena", "Carnaxide e Queijas",
      "Oeiras e São Julião da Barra, Paço de Arcos e Caxias", "Porto Salvo",
    ],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Em Oeiras, a Câmara leva sem custo até 1 m³ de monos; acima disso avalia e faz orçamento. Um quarto inteiro, ou uma sala com sofá, estante e mesa, passa facilmente esse volume. O parceiro retira tudo de uma vez, de dentro de casa, e desmonta o que não sai inteiro.",
          "Em Algés e Linda-a-Velha, os prédios dos anos 60 e 70 nem sempre têm elevador, e os que têm são curtos para um roupeiro. Em Porto Salvo e junto ao Taguspark, os prédios novos têm garagem e acesso fácil. Diga no pedido o andar, o elevador e se há lugar para parar.",
        ],
        faqs: [
          {
            q: "A Câmara de Oeiras leva os móveis de um quarto inteiro?",
            a: "Sem custo, só até 1 m³; acima disso a Câmara avalia e faz um orçamento. Pede-se pelo Número Verde 800 201 205 ou por daqv@oeiras.pt. Para o quarto todo de uma vez, de dentro de casa, peça propostas a parceiros.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Em Oeiras, os monos pedem-se ao Município, que os recolhe nos dias de cada zona; levá-los até ao local combinado é com o munícipe. Num prédio de Algés sem elevador, isso pode ser o mais difícil. O parceiro escolhido vai buscá-los ao andar.",
          "Em Paço de Arcos e Caxias, nos núcleos antigos, as ruas são estreitas e o local de recolha pode ficar longe da porta. Se o mono não consegue chegar lá, ou passa de 1 m³, o parceiro retira-o de dentro de casa, com o preço fechado antes.",
        ],
        faqs: [
          {
            q: "Como peço a recolha de monos em Oeiras?",
            a: "Pelo Número Verde 800 201 205 (gratuito) ou por daqv@oeiras.pt. É gratuita até 1 m³; o dia, a hora e o local combinam-se com a Câmara, nos dias de recolha de cada zona.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "O Município de Oeiras recolhe sem custo até 1 m³ de entulho de obras isentas de controlo prévio, sem fibrocimento, betuminosos nem tintas. Acima disso, a recolha é feita por operador licenciado, a custo do munícipe — e é aí que a proposta do parceiro serve para comparar.",
          "Numa obra em Algés ou em Linda-a-Velha, o entulho desce muitas vezes por escadas estreitas de prédios antigos. Numa moradia de Queijas, pode estar no quintal. Diga onde está, quanto é e se tem fibrocimento ou tintas, que não entram no serviço do Município e têm de ser ditos no pedido.",
        ],
        faqs: [
          {
            q: "Tenho mais de 1 m³ de entulho em Oeiras. E agora?",
            a: "Acima de 1 m³, a recolha tem de ser feita por um operador licenciado, e o custo é seu. Pode pedir propostas a parceiros: ensacam o entulho, levam-no a operador licenciado e dizem o preço antes de começar.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Em Oeiras esvaziam-se muitos apartamentos de família em Algés e Linda-a-Velha e moradias em Queijas e Barcarena. Nos prédios antigos sem elevador, diga o andar; nas moradias, diga se também saem a garagem, o sótão ou o anexo.",
          "Antes de pedir, separe o que fica e diga se a casa vai ser vendida ou arrendada: às vezes ficam alguns móveis para mostrar a casa. Fotografias de cada divisão, da garagem e da arrecadação ajudam os parceiros a responder com o preço certo.",
        ],
        faqs: [
          {
            q: "A Câmara de Oeiras leva os móveis de um esvaziamento?",
            a: "Sem custo, só até 1 m³ de monos; acima disso, a Câmara avalia e faz um orçamento. A roupa, a loiça e os livros não são monos. Para esvaziar a casa toda, peça propostas a parceiros.",
          },
        ],
      },
    },
  },

  // ── Amadora ──────────────────────────────────────────────────────────────
  {
    slug: "amadora",
    casasERuas:
      "A Amadora é uma das cidades mais densas do país: prédios altos e juntos na Damaia, na Reboleira, na Brandoa e na Venda Nova, com elevador mas com ruas onde é difícil parar. Alfragide junta habitação, comércio e serviços. A Venteira, no centro, tem prédios mais antigos, alguns sem elevador.",
    freguesias: ["Águas Livres", "Alfragide", "Encosta do Sol", "Falagueira-Venda Nova", "Mina de Água", "Venteira"],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Na Amadora, a recolha de monos marca-se com a junta ou com o Serviço de Higiene Urbana da Câmara, num dia para cada freguesia, à tarde. Quem trabalha nesse horário, ou tem os móveis num andar alto da Damaia e da Brandoa, pode pedir a um parceiro que os tire de casa na hora que combinar.",
          "Na Damaia, na Reboleira e na Brandoa, os prédios altos têm elevador, mas a cabina é curta para camas de casal e roupeiros, que descem desmontados. Parar a carrinha à porta é difícil nas ruas mais estreitas. Diga no pedido o andar, o tamanho das peças e a hora que lhe dá jeito.",
        ],
        faqs: [
          {
            q: "Na Amadora, a que horas passa a recolha de monos da Câmara?",
            a: "O Serviço de Higiene Urbana recolhe de segunda a sábado, das 14h às 20h, num dia para cada freguesia; marca-se pelo 214 369 040 ou com a junta. Também se podem levar ao Ecocentro da Amadora, em Carenque, sem custo.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "Na Amadora, as juntas recolhem por marcação até 1 m³ de entulho de obras em casa, e o Ecocentro de Carenque recebe pequenas quantidades dos munícipes. As empresas não podem descarregar lá. Numa remodelação maior, ou se o entulho ainda está no andar, o parceiro ensaca, desce e leva a operador licenciado.",
          "Uma remodelação num prédio da Venda Nova ou da Venteira deixa entulho que tem de descer pela escada ou pelo elevador, conforme o condomínio deixar. Diga quantos sacos são, o andar e se a obra foi feita por empresa: nesse caso o ecocentro não recebe, e o entulho vai para operador licenciado.",
        ],
        faqs: [
          {
            q: "A junta de freguesia na Amadora recolhe entulho?",
            a: "Sim, por marcação, até 1 m³ de entulho de obras em casa. O Ecocentro da Amadora, em Carenque, também recebe pequenas quantidades dos munícipes, sem custo. Para mais, peça propostas a parceiros.",
          },
        ],
      },
    },
  },

  // ── Odivelas ─────────────────────────────────────────────────────────────
  {
    slug: "odivelas",
    casasERuas:
      "Odivelas é feita de rampas: as ruas sobem para a Ramada e para Caneças, e no centro e na Póvoa de Santo Adrião há prédios de muitos andares. A Pontinha e Famões misturam prédios e moradias. A ligação a Lisboa faz-se pela Calçada de Carriche, pela CRIL e pela Radial de Odivelas.",
    freguesias: ["Odivelas", "Pontinha e Famões", "Póvoa de Santo Adrião e Olival Basto", "Ramada e Caneças"],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Em Odivelas, os móveis velhos recolhem-nos a junta de freguesia ou os SIMAR, sem custo para os clientes, com resposta em até cinco dias úteis. Numa rua em rampa da Ramada, com o prédio sem lugar à porta, conte com a descida e a distância até à carrinha; diga isso no pedido.",
          "No centro de Odivelas e na Póvoa há muitos prédios altos, com elevador mas com pouco espaço à porta. Em Caneças e Famões há moradias com portão. Diga no pedido em que zona fica, o andar e o acesso, e o parceiro conta com isso na proposta.",
        ],
        faqs: [
          {
            q: "Quanto tempo demora a recolha de monos dos SIMAR em Odivelas?",
            a: "Os SIMAR respondem em até 5 dias úteis, com data e local combinados (linha gratuita 800 100 250, 24 horas por dia). Se precisa de os ver fora de casa antes, ou de os tirar do andar, um parceiro faz a recolha no dia que combinar consigo.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Em Odivelas, cada junta tem o seu contacto para os monos, publicado no site da Câmara, e os SIMAR também os recolhem. O mono só vai para a rua, no máximo, na véspera da recolha marcada. Quando não quer esperar, ou não consegue descê-lo, o parceiro tira-o de casa.",
          "Nas ruas em rampa da Ramada e de Caneças, levar um mono até ao local de recolha não é simples para quem vive sozinho. O parceiro vai ao andar ou ao quintal, carrega e leva, no dia que combinar consigo.",
        ],
        faqs: [
          {
            q: "Não sou cliente dos SIMAR. Quem leva o meu mono em Odivelas?",
            a: "A sua junta de freguesia: em Odivelas a recolha de monos é das juntas, por acordo com a Câmara, e o contacto de cada uma está no site da Câmara. Ou um parceiro, que o tira de casa.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "Os SIMAR recolhem, sem custo para os clientes, até 1 m³ de entulho de pequenas obras do próprio dono ou inquilino, só com betão, tijolo, ladrilho, telha, cerâmica, pladur, fios e plásticos, e voltam para o levar uma semana depois. Uma obra feita por empresa, ou com mais entulho, tem de ir para operador licenciado — o parceiro ensaca e leva.",
          "Nos prédios de muitos andares do centro e da Póvoa, o entulho desce pelo elevador só se o condomínio deixar. Diga isso no pedido, com o número de sacos e o andar. Numa moradia de Caneças ou Famões, diga se a carrinha entra.",
        ],
        faqs: [
          {
            q: "Os SIMAR levam o entulho da obra que um empreiteiro fez em Odivelas?",
            a: "O serviço dos SIMAR é para pequenas obras feitas pelo próprio dono ou inquilino, até 1 m³ e só para os seus clientes. O entulho de uma obra de empresa, ou acima de 1 m³, vai para um operador licenciado; um parceiro pode tratar disso.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Em Odivelas, um esvaziamento é muitas vezes um apartamento de família num prédio alto da Póvoa ou do centro, ou uma moradia em Caneças com quintal. Diga o andar e o elevador, ou, na moradia, o que há fora de casa.",
          "Na Póvoa e no centro, o elevador e o espaço para a carrinha decidem quanto tempo leva; numa moradia de Famões, o quintal e a garagem. Tire fotografias de cada canto e diga o que a família quer guardar.",
        ],
        faqs: [
          {
            q: "Os SIMAR levam os móveis de uma casa inteira em Odivelas?",
            a: "Os SIMAR recolhem monos, com marcação e resposta em até 5 dias úteis, e só para os seus clientes; o recheio miúdo não entra. Para tirar tudo de uma vez, de dentro de casa, peça propostas a parceiros.",
          },
        ],
      },
    },
  },

  // ── Loures ───────────────────────────────────────────────────────────────
  {
    slug: "loures",
    casasERuas:
      "Loures vai de Moscavide e da Portela, junto a Lisboa, com prédios e ruas cheias, a Santo António dos Cavaleiros, de prédios altos, e a Bucelas, Lousa e Fanhões, de quintas, aldeias e estradas estreitas. Sacavém e Camarate misturam prédios antigos e habitação mais recente.",
    freguesias: [
      "Bucelas", "Camarate, Unhos e Apelação", "Fanhões", "Loures", "Lousa", "Moscavide e Portela",
      "Sacavém e Prior Velho", "Santa Iria de Azóia, São João da Talha e Bobadela",
      "Santo Antão e São Julião do Tojal", "Santo António dos Cavaleiros e Frielas",
    ],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Em Loures, a Câmara manda pedir a recolha de monos aos SIMAR ou à junta. Numa quinta de Bucelas ou de Lousa, com móveis em anexos e armazéns, ou num prédio alto de Santo António dos Cavaleiros com o elevador pequeno, o parceiro tira-os de onde estão.",
          "Em Moscavide e na Portela, perto de Lisboa, os prédios têm elevador mas as ruas estão sempre cheias. Em Sacavém e Camarate há prédios antigos sem elevador. Diga no pedido em que freguesia fica, o andar e o acesso.",
        ],
        faqs: [
          {
            q: "Em Loures, a recolha de móveis velhos é da Câmara ou dos SIMAR?",
            a: "Dos SIMAR, como manda a Câmara de Loures: linha gratuita 800 100 250 (24 horas por dia) ou geral@simar-louresodivelas.pt; também se marca com a junta. É gratuita para os clientes dos SIMAR, com resposta em até 5 dias úteis.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Os monos em Loures marcam-se com os SIMAR ou com a junta, e só vão para a rua até à véspera da recolha. Para quem não é cliente dos SIMAR, tem o mono num anexo de uma quinta, ou quer tudo fora num dia certo, o pedido vai a parceiros da zona.",
          "Nas zonas rurais do concelho, como Fanhões ou Santo Antão do Tojal, o mono pode estar num anexo ou num armazém longe da estrada. Diga isso no pedido, com uma fotografia, e se a carrinha entra pelo portão.",
        ],
        faqs: [
          {
            q: "Em Loures, quando posso pôr o mono junto ao lixo?",
            a: "No máximo 24 horas antes da recolha marcada com os SIMAR ou com a junta. Antes disso, não. Se não quer esperar pela marcação, um parceiro leva-o de dentro de casa.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "Em Loures, como em Odivelas, os SIMAR levam até 1 m³ de entulho das pequenas obras do próprio morador, com materiais contados. Nas quintas e moradias de Bucelas e do Tojal, as obras deixam muitas vezes mais do que isso, e misturado com terra e madeira. O parceiro ensaca e leva a operador licenciado.",
          "Em Santo António dos Cavaleiros e em Sacavém, o entulho de uma obra desce de prédios de vários andares. Diga quantos sacos são, o andar e se pode usar o elevador. Se a obra foi feita por empresa, diga-o: nesse caso o serviço dos SIMAR não serve.",
        ],
        faqs: [
          {
            q: "Os SIMAR em Loures levam terra e madeira da obra?",
            a: "Não: o serviço dos SIMAR só aceita betão, tijolo, ladrilho, telha, cerâmica, pladur, fios eléctricos e plásticos, até 1 m³. O resto, ou acima de 1 m³, vai para um operador licenciado; um parceiro pode levá-lo.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Em Loures esvaziam-se casas muito diferentes: um T2 em Moscavide, uma casa antiga em Sacavém ou uma quinta em Lousa com adega e armazém. Diga o tipo de casa e o que há fora dela; nas quintas, se a carrinha entra pelo portão.",
          "Num T2 em Moscavide, o que conta é o elevador e o lugar à porta. Numa casa antiga em Sacavém, as escadas. Numa quinta em Lousa, o que está fora de casa. Fotografias de cada espaço ajudam o parceiro a dar o preço certo.",
        ],
        faqs: [
          {
            q: "Numa quinta em Lousa ou em Bucelas, o parceiro também esvazia o armazém?",
            a: "Se estiver no pedido, sim. Diga o que há no armazém, na adega e nos anexos — alfaias, ferro velho, madeira — e se há entulho. Tintas, químicos e outros resíduos perigosos ficam de fora.",
          },
        ],
      },
    },
  },

  // ── Barreiro ─────────────────────────────────────────────────────────────
  {
    slug: "barreiro",
    casasERuas:
      "O Barreiro Velho e o Lavradio têm ruas antigas e prédios baixos, muitos sem elevador. O Alto do Seixalinho, Santo André e a Verderena cresceram em prédios de habitação. Em Santo António da Charneca, Palhais e Coina há mais moradias com portão e quintal.",
    freguesias: [
      "Alto do Seixalinho, Santo André e Verderena", "Barreiro e Lavradio", "Palhais e Coina",
      "Santo António da Charneca",
    ],
    porServico: {
      "recolha-moveis": {
        texto: [
          "No Barreiro, a Câmara recolhe os móveis velhos sem custo, com o pedido feito cinco dias úteis antes, e eles só saem para a rua depois de confirmada a recolha. O Ecocentro do Barreiro, no Lavradio, recebe colchões, móveis e sofás. O parceiro serve quando não pode esperar ou não tem como os levar.",
          "No Alto do Seixalinho e em Santo André, os prédios têm elevador mas curto; no Barreiro Velho e no Lavradio, prédios baixos sem elevador. Em Coina e Palhais, moradias com portão. Diga no pedido em que zona fica a casa e o andar.",
        ],
        faqs: [
          {
            q: "Com quanta antecedência peço a recolha de monos no Barreiro?",
            a: "O regulamento pede cinco dias úteis, pelo 212 068 068 (linha só para marcações, nos dias úteis). Os monos só vão para o local indicado depois de confirmada a recolha. Se precisa antes, peça propostas a parceiros.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Os monos no Barreiro marcam-se pelo telefone da Câmara, com antecedência, ou entregam-se no Ecocentro do Lavradio. Num prédio baixo do Barreiro Velho sem elevador, descer um sofá não é coisa para uma pessoa só: o parceiro vai buscá-lo.",
          "Quem não pode esperar os cinco dias úteis da marcação, ou tem o mono num andar sem elevador, pede a um parceiro, que o retira de dentro de casa.",
        ],
        faqs: [
          {
            q: "Onde fica o ecocentro para monos no Barreiro?",
            a: "No Lavradio: o Ecocentro do Barreiro recebe colchões, móveis e sofás sem custo. Se não tem como os levar, a Câmara recolhe-os com marcação, ou um parceiro vai buscá-los a casa.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "Para obras de conservação sem licença, a Câmara do Barreiro cede sacos de 1 m³ com tarifa e recolhe-os, até seis por local, por oito dias seguidos. Fora disso, o entulho vai para operador licenciado. O parceiro ensaca, carrega e leva, sem ter de esperar pelo saco da Câmara.",
          "Nas ruas antigas do Barreiro Velho, deixar um saco grande na rua durante dias nem sempre é possível. Nas moradias de Santo António da Charneca, o entulho pode estar no quintal. Diga onde está e quanto é, com uma fotografia.",
        ],
        faqs: [
          {
            q: "Quantos sacos de entulho dá a Câmara do Barreiro?",
            a: "Até seis sacos de 1 m³ por local, com tarifa, entregues por oito dias seguidos, para pequenas obras de conservação sem licença. Em alternativa, recorre-se a um operador licenciado — um parceiro pode tratar disso.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Muitas casas antigas do Barreiro Velho e do Lavradio esvaziam-se depois de uma herança: prédios baixos, escadas estreitas, recheio de muitos anos. Nas moradias de Santo António da Charneca entra também o quintal e a garagem. Diga no pedido o que sai e o que fica.",
          "Se parte do recheio já foi entregue no Ecocentro do Lavradio, diga-o no pedido: a proposta conta só com o que resta. E indique quem tem a chave, se não for o próprio a abrir.",
        ],
        faqs: [
          {
            q: "Posso entregar parte do recheio no ecocentro do Barreiro?",
            a: "Colchões, móveis e sofás sim, sem custo, no Ecocentro do Barreiro, no Lavradio. O resto — roupa, loiça, caixas, o que não consegue transportar — pode ficar para o parceiro; diga no pedido o que já saiu.",
          },
        ],
      },
    },
  },

  // ── Moita ────────────────────────────────────────────────────────────────
  {
    slug: "moita",
    casasERuas:
      "Na Baixa da Banheira e no Vale da Amoreira há prédios de vários andares, muito juntos. Alhos Vedros e a vila da Moita têm núcleos antigos de casas baixas e ruas estreitas. O Gaio-Rosário e Sarilhos Pequenos, junto ao rio, são sobretudo moradias.",
    freguesias: [
      "Alhos Vedros", "Baixa da Banheira e Vale da Amoreira", "Gaio-Rosário e Sarilhos Pequenos", "Moita",
    ],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Na Moita, a Câmara recolhe os móveis velhos sem marcação, em circuitos fixos, nos dias de cada zona. Mas o móvel tem de estar junto ao lixo comum nesse dia, e os eletrodomésticos não entram. Quem não consegue descer um roupeiro na Baixa da Banheira pede a um parceiro.",
          "No Vale da Amoreira e na Baixa da Banheira, os prédios são juntos e a carrinha nem sempre pára à porta. Em Sarilhos Pequenos e no Gaio-Rosário, as moradias têm portão. Diga em que zona fica a casa, o andar e o acesso.",
        ],
        faqs: [
          {
            q: "Na Moita é preciso marcar a recolha de monos?",
            a: "Não: a Câmara passa em circuitos fixos, e os monos põem-se junto ao lixo comum só nos dias da zona — na Baixa da Banheira, à segunda e à quinta; na vila da Moita, ao domingo e à quarta. Nunca junto aos ecopontos.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Na Moita os monos não se marcam: saem nos dias da zona, junto ao lixo comum. Eletrodomésticos e entulho ficam de fora — os eletrodomésticos grandes recolhe-os a Electrão. Também se podem levar ao Ecocentro de Alhos Vedros. O parceiro leva tudo junto, de dentro de casa.",
          "Para quem não pode estar em casa no dia do circuito da sua zona, ou tem o mono num andar sem elevador, o parceiro combina outro dia e leva-o de dentro de casa.",
        ],
        faqs: [
          {
            q: "A recolha de monos da Moita leva o frigorífico?",
            a: "Não: os eletrodomésticos não entram na recolha de monos. Os grandes recolhe-os a Electrão, sem custo, pelo 800 262 333. Se quer tudo de uma vez, um parceiro leva os monos e os eletrodomésticos juntos.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "Na Moita, o entulho de obras isentas de licença vai em «sacões» de cerca de 1 m³ requisitados nos balcões da Câmara, com tarifa, Cartão de Cidadão e uma fatura da água, até três sacos. Para mais, ou sem tempo para tratar disso, o parceiro ensaca e leva; o entulho nunca se deixa na rua nem em terrenos.",
          "Nas casas antigas de Alhos Vedros e da vila da Moita, as ruas são estreitas e o sacão na rua atrapalha. Diga onde está o entulho, quanto é e se já está ensacado.",
        ],
        faqs: [
          {
            q: "Que documentos preciso para o sacão de entulho na Moita?",
            a: "Cartão de Cidadão e comprovativo de morada (uma fatura da água), com a tarifa paga antes, nos balcões de atendimento da Câmara. Há um limite de três sacos.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Um esvaziamento na Moita é tanto um andar na Baixa da Banheira como uma casa térrea antiga em Alhos Vedros ou uma moradia em Sarilhos Pequenos. Diga o tipo de casa e se há quintal, garagem ou anexo.",
          "Num andar do Vale da Amoreira, conta o elevador; numa casa térrea de Alhos Vedros, as portas estreitas e o quintal. Mande fotografias e indique o que não pode sair.",
        ],
        faqs: [
          {
            q: "Na Moita, posso pôr os móveis do esvaziamento na rua no dia da recolha?",
            a: "Os monos sim, junto ao lixo comum, só nos dias da sua zona. Os eletrodomésticos e o recheio miúdo não entram nessa recolha. Para tudo junto, um parceiro esvazia a casa no dia que combinar.",
          },
        ],
      },
    },
  },

  // ── Montijo ──────────────────────────────────────────────────────────────
  {
    slug: "montijo",
    casasERuas:
      "A cidade do Montijo é plana, de prédios baixos e médios, e o Afonsoeiro e o Alto Estanqueiro têm urbanizações recentes. O concelho tem também uma parte a nascente, separada da cidade — Canha, Pegões, Santo Isidro —, de herdades, montes e estradas rurais.",
    freguesias: [
      "Atalaia e Alto Estanqueiro-Jardia", "Canha", "Montijo e Afonsoeiro", "Pegões", "Sarilhos Grandes",
    ],
    porServico: {
      "recolha-moveis": {
        texto: [
          "No Montijo e no Afonsoeiro, os móveis velhos recolhe-os o Serviço de Higiene Urbana da Câmara, com data e hora marcadas; nas outras freguesias, é a junta. Também se entregam no Ecocentro do Seixalinho, com contacto prévio. Numa herdade de Canha ou de Pegões, diga no pedido o caminho até à casa.",
          "Na cidade, os prédios são baixos e médios e o centro tem ruas de comércio estreitas; no Afonsoeiro há construção mais recente, com garagem. Diga no pedido o andar, se há elevador e onde a carrinha pode parar.",
        ],
        faqs: [
          {
            q: "Quem recolhe monos no Montijo?",
            a: "Na União de Freguesias de Montijo e Afonsoeiro, o Serviço de Higiene Urbana da Câmara, pelo 212 327 837 (segunda a sábado, das 8h às 14h); nas outras freguesias, a junta. É gratuita.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "No Montijo, a recolha de monos é gratuita e marca-se, e o serviço passa na data e hora combinadas. Quem não pode estar em casa nessa manhã, ou tem os monos num andar sem elevador, pode pedir a um parceiro que os leve noutro dia.",
          "Na parte nascente do concelho, em Canha ou em Pegões, quem recolhe os monos é a junta. Se o mono está num anexo de uma casa de campo, ou quer tudo fora num dia certo, peça a um parceiro, com a morada completa.",
        ],
        faqs: [
          {
            q: "Posso entregar um sofá velho no ecocentro no Montijo?",
            a: "Sim, no Ecocentro do Seixalinho, sem custo, com contacto prévio. A recolha da Câmara também é gratuita, com marcação.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "No Montijo, a Câmara recolhe o entulho de obras isentas de licença em sacos fornecidos por ela, com tarifa, e o Ecocentro do Seixalinho não recebe entulho. Loiças sanitárias, madeiras, ferros e vidros ficam ao lado do saco. O parceiro leva o entulho e esses restos juntos, em sacos, para operador licenciado.",
          "Numa casa de campo de Canha ou de Pegões, o entulho de uma obra fica muitas vezes junto com madeira e ferro. Na cidade, desce de prédios de três ou quatro pisos. Diga onde está, quanto é e se já está ensacado.",
        ],
        faqs: [
          {
            q: "Posso levar entulho ao Ecocentro do Seixalinho, no Montijo?",
            a: "Não: o Ecocentro do Seixalinho não recebe entulho. Para obras isentas de licença há o saco da Câmara, com tarifa; ou um parceiro ensaca e leva o entulho a operador licenciado.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "No Montijo esvaziam-se andares na cidade e casas de campo na parte nascente do concelho, com armazéns e alfaias. Nas casas de campo, diga o que há nos anexos e se a carrinha chega à porta.",
          "Na cidade, o andar e o elevador; numa casa de campo da parte nascente, os anexos, o armazém e as alfaias. É isso que muda o número de viagens, e o pedido deve dizê-lo.",
        ],
        faqs: [
          {
            q: "A casa fica em Canha ou em Pegões. O pedido chega a alguém?",
            a: "O pedido chega aos parceiros que aceitam trabalhos nessa zona do concelho. Diga a morada completa, para a proposta contar com a deslocação.",
          },
        ],
      },
    },
  },

  // ── Palmela ──────────────────────────────────────────────────────────────
  {
    slug: "palmela",
    casasERuas:
      "A vila de Palmela fica numa encosta à volta do castelo, com ruas estreitas e a subir. O Pinhal Novo é plano, com prédios e moradias à volta da estação. Quinta do Anjo, Poceirão e Marateca são sobretudo moradias, quintas e caminhos de terra.",
    freguesias: ["Palmela", "Pinhal Novo", "Poceirão e Marateca", "Quinta do Anjo"],
    porServico: {
      "recolha-moveis": {
        texto: [
          "Em Palmela, até 1 m³, os móveis velhos ficam junto ao lixo comum só na véspera do dia de recolha da zona; entre 1 e 3 m³ combina-se antes com os serviços. Uma sala inteira passa disso. O parceiro tira os móveis de dentro de casa, sem esperar pelo dia da zona.",
          "No Pinhal Novo, as ruas são planas e há lugar para parar; na vila, as ruas sobem e são estreitas, e a carrinha pode ficar longe da porta. Em Quinta do Anjo e no Poceirão, as casas têm portão e quintal. Diga em que zona fica a casa.",
        ],
        faqs: [
          {
            q: "Em Palmela, em que dia ponho os móveis velhos na rua?",
            a: "Só na véspera do dia de recolha da zona: na vila de Palmela, a recolha é à segunda e à quinta; no Pinhal Novo, ao domingo e à quarta. Até 1 m³; entre 1 e 3 m³ combina-se antes com a Câmara. Fora dos dias marcados dá coima.",
          },
        ],
      },
      "recolha-monos": {
        texto: [
          "Os monos em Palmela marcam-se com a Câmara (em Poceirão e Marateca, com a união de freguesias) ou entregam-se no Centro de Transferência de Pinhal Novo, até 3 m³. Numa rua íngreme da vila, descer o mono até à rua é o mais difícil: o parceiro trata disso.",
          "Quando o mono não pode esperar pelo dia da zona, passa de 3 m³ ou está num anexo de uma quinta, o parceiro vai buscá-lo onde estiver.",
        ],
        faqs: [
          {
            q: "Em Poceirão e Marateca, quem recolhe os monos?",
            a: "A União de Freguesias de Poceirão e Marateca; no resto do concelho, a Câmara de Palmela, com marcação por escrito, pelo 212 336 624 ou ao balcão.",
          },
        ],
      },
      "recolha-entulho": {
        texto: [
          "Em Palmela, a Câmara aluga um sacão de 1 m³ para pequenas obras, dois de cada vez e com quinze dias para o usar, e o saco tem de ficar na rua ao alcance da grua — difícil numa rua estreita da vila. O Centro de Transferência de Pinhal Novo recebe até 3 m³ dos particulares. O parceiro ensaca e leva quando nada disso serve.",
          "Nas quintas de Quinta do Anjo e do Poceirão, as obras deixam muitas vezes entulho misturado com terra e madeira. Diga onde está, quanto é e se a carrinha entra pelo portão.",
        ],
        faqs: [
          {
            q: "Moro na vila de Palmela e o saco da Câmara não cabe na rua. O que faço?",
            a: "O sacão da Câmara tem de ficar na rua, ao alcance da grua. Se a sua rua não o permite, pode levar o entulho ao Centro de Transferência de Pinhal Novo (até 3 m³, sem pladur, isolamentos nem amianto) ou pedir a um parceiro que o ensaque e leve.",
          },
        ],
      },
      "esvaziamento-casas": {
        texto: [
          "Em Palmela esvaziam-se casas antigas na vila, andares no Pinhal Novo e quintas em Quinta do Anjo e no Poceirão, com adega e armazém. Diga no pedido o tipo de casa e o caminho até ela.",
          "Numa quinta, a adega, o armazém e os anexos costumam ter mais do que a casa; na vila, a rua estreita obriga a carregar a pé. Escreva no pedido o que existe e o que fica.",
        ],
        faqs: [
          {
            q: "Posso levar o que sai da casa ao Centro de Transferência de Pinhal Novo?",
            a: "Os residentes podem entregar lá monos até 3 m³, e também entulho de pequenas obras. O resto do recheio, ou se não tem como o levar, fica para o parceiro.",
          },
        ],
      },
    },
  },

  // ── As outras: pelo menos um parágrafo seu por serviço ──────────────────
  {
    slug: "benfica",
    porServico: {
      "recolha-moveis": { texto: ["Em Benfica muitos prédios dos anos 60 e 70 têm elevador estreito: o sofá desce pela escada, e a Estrada de Benfica, com trânsito constante, não dá para parar em segunda fila. Diga se a rua da porta é interior."] },
      "recolha-monos": { texto: ["Em Benfica e São Domingos de Benfica, a recolha de monos é a da Câmara de Lisboa, marcada no Na Minha Rua LX ou na junta. Para o mono que não desce sozinho de um prédio da Estrada de Benfica, o parceiro vai ao andar."] },
      "recolha-entulho": { texto: ["As obras nos prédios de Benfica são muitas vezes cozinhas e casas de banho antigas, com azulejo e tijolo. A Câmara de Lisboa leva até 1 m³ de obras isentas; acima disso, o parceiro ensaca e desce pela escada."] },
      "esvaziamento-casas": { texto: ["Em Benfica esvaziam-se muitos apartamentos de família, com recheio de décadas, em prédios com elevador pequeno. Diga o andar e se o elevador leva um colchão."] },
    },
  },
  {
    slug: "lumiar",
    porServico: {
      "recolha-moveis": { texto: ["No Lumiar, na Alta de Lisboa e em Telheiras, as garagens têm pé-direito baixo e a carrinha fica na rua: diga onde se pode parar. Nos prédios recentes o elevador é largo, e muitos móveis descem inteiros."] },
      "recolha-monos": { texto: ["No Lumiar os monos recolhe-os a Câmara de Lisboa, com marcação. Quem vive num andar alto da Alta de Lisboa e não consegue descer o mono para o local combinado pode pedir a um parceiro."] },
      "recolha-entulho": { texto: ["Em Telheiras e na Alta de Lisboa, os condomínios costumam ter regras para a saída de entulho pela garagem ou pelo elevador. Diga-as no pedido; o parceiro ensaca e leva."] },
      "esvaziamento-casas": { texto: ["No Lumiar, esvaziar um apartamento num prédio recente é sobretudo combinar o elevador e o lugar à porta com o condomínio. Diga no pedido se há regras de horário."] },
    },
  },
  {
    slug: "alvalade",
    porServico: {
      "recolha-moveis": { texto: ["No bairro de Alvalade, os prédios dos anos 40 têm quatro andares sem elevador e escadas de patamar curto: os móveis grandes descem desmontados. Diga o andar e envie uma fotografia da peça."] },
      "recolha-monos": { texto: ["Em Alvalade, Roma e Areeiro, a recolha de monos da Câmara de Lisboa marca-se, e descer o mono até ao local combinado é consigo. Sem elevador, o parceiro faz isso por si."] },
      "recolha-entulho": { texto: ["Nos prédios sem elevador de Alvalade, o entulho de uma obra desce saco a saco pela escada. Diga o andar e quantos sacos são, para vir contado na proposta."] },
      "esvaziamento-casas": { texto: ["Muitos esvaziamentos em Alvalade são casas de família, depois de uma herança, num terceiro ou quarto andar sem elevador. A descida é o que mais conta no trabalho."] },
    },
  },
  {
    slug: "olivais",
    porServico: {
      "recolha-moveis": { texto: ["Nos Olivais há espaço entre os blocos e a carrinha chega perto da porta, o que é raro em Lisboa. Alguns elevadores são de cabina pequena: diga se o sofá cabe."] },
      "recolha-monos": { texto: ["Nos Olivais e na Encarnação, a recolha de monos é a da Câmara de Lisboa, marcada. Se o mono está num bloco alto e não o consegue descer, o parceiro vai buscá-lo."] },
      "recolha-entulho": { texto: ["Nos blocos dos Olivais o entulho sai pelo elevador ou pela escada, conforme o condomínio deixar. Diga no pedido qual é a regra do seu prédio."] },
      "esvaziamento-casas": { texto: ["Nos Olivais esvaziam-se muitos apartamentos de blocos com elevador e lugar à porta. Diga o andar e o que deve ficar."] },
    },
  },
  {
    slug: "carnaxide",
    porServico: {
      "recolha-moveis": { texto: ["Em Carnaxide, as urbanizações têm garagem e elevador, mas o núcleo antigo tem ruas de sentido único onde a carrinha pára o trânsito enquanto carrega. A recolha de monos é a da Câmara de Oeiras, gratuita até 1 m³."] },
      "recolha-monos": { texto: ["Em Carnaxide e Queijas, os monos pedem-se ao Município de Oeiras pelo Número Verde; levá-los até ao local combinado é com quem os deita fora. O parceiro tira-os de casa."] },
      "recolha-entulho": { texto: ["Em Carnaxide vale a regra de Oeiras: até 1 m³ de obras isentas o Município recolhe sem custo; acima disso, é operador licenciado. O parceiro ensaca e leva."] },
      "esvaziamento-casas": { texto: ["Em Carnaxide esvaziam-se apartamentos nas urbanizações e casas mais antigas no núcleo velho. Diga se a rua é de sentido único e se há garagem."] },
    },
  },
  {
    slug: "monte-abraao",
    porServico: {
      "recolha-moveis": { texto: ["Em Monte Abraão e Massamá, os blocos têm elevador, mas muitas vezes há um troço a pé entre a porta e o sítio onde a carrinha pode parar. Diga-o no pedido."] },
      "recolha-monos": { texto: ["Em Monte Abraão, a recolha de monos marca-se com a União de Freguesias de Massamá e Monte Abraão, gratuita até dez peças por mês. Para mais, ou de dentro de casa, peça a um parceiro."] },
      "recolha-entulho": { texto: ["Em Monte Abraão, o entulho de obras isentas até 1 m³ pode ir com os SMAS de Sintra, separado por materiais. Acima disso, o parceiro ensaca e leva a operador licenciado."] },
      "esvaziamento-casas": { texto: ["Em Monte Abraão esvaziam-se sobretudo apartamentos de blocos altos. O que mais pesa é o caminho a pé entre a porta e a carrinha."] },
    },
  },
  {
    slug: "queluz",
    porServico: {
      "recolha-moveis": { texto: ["Junto ao Palácio de Queluz as ruas são estreitas e o trânsito condicionado; em Massamá e Belas, à volta, a carrinha encosta à porta. Diga em que parte de Queluz é a casa."] },
      "recolha-monos": { texto: ["Em Queluz e Belas, os monos marcam-se com a união de freguesias, gratuitos até dez peças por mês. Os eletrodomésticos grandes recolhe-os a Electrão. O parceiro leva tudo junto."] },
      "recolha-entulho": { texto: ["Em Queluz, os SMAS de Sintra levam até 1 m³ de entulho de obras isentas, separado. No centro antigo, um saco grande na rua é difícil; o parceiro ensaca e leva."] },
      "esvaziamento-casas": { texto: ["Em Queluz esvaziam-se casas antigas perto do Palácio e apartamentos em Belas e Massamá. Diga o acesso e onde a carrinha pode parar."] },
    },
  },
  {
    slug: "alcochete",
    porServico: {
      "recolha-moveis": { texto: ["Em Alcochete, a recolha de monos marca-se com a Câmara, e levar os móveis até ao local indicado é com o munícipe. Também se entregam no Ecocentro de Alcochete. Nas casas baixas da vila, a carrinha chega quase sempre à porta."] },
      "recolha-monos": { texto: ["Os monos em Alcochete marcam-se com a Divisão do Ambiente da Câmara, e pô-los na rua sem a recolha confirmada é proibido. O parceiro tira-os de casa no dia que combinar."] },
      "recolha-entulho": { texto: ["Em Alcochete, a Câmara dá um saco pago para pequenas obras, levantado no estaleiro municipal, e loiças, madeiras e ferros ficam ao lado. O parceiro leva tudo junto, em sacos."] },
      "esvaziamento-casas": { texto: ["Em Alcochete esvaziam-se casas baixas da vila e moradias de Samouco e São Francisco. Na zona ribeirinha, no verão, diga onde se pode parar."] },
    },
  },
  {
    slug: "sesimbra",
    porServico: {
      "recolha-moveis": { texto: ["A vila de Sesimbra desce a pique até ao mar, com ruas curtas e algumas só pedonais; os móveis descem à mão até à carrinha. Na Quinta do Conde, de moradias e ruas planas, a carrinha entra pelo portão."] },
      "recolha-monos": { texto: ["Em Sesimbra, a Câmara recolhe monos sem custo até 1100 litros de cada vez, pela app Nós Sesimbra ou pelo telefone. Há também os pontos REMOVE e o Ecocentro do Pinhal do Cabedal. Para mais volume, ou de dentro de casa, peça a um parceiro."] },
      "recolha-entulho": { texto: ["Em Sesimbra, o saco da Câmara para entulho tem de ficar fora da propriedade, ao alcance de um camião — difícil nas ruas da vila. O parceiro ensaca e leva."] },
      "esvaziamento-casas": { texto: ["Em Sesimbra esvaziam-se casas de férias na vila e moradias na Quinta do Conde. Na vila, no verão, estacionar é o maior problema: diga a rua."] },
    },
  },
];

const PELA_CIDADE = new Map(RECOLHAS_POR_CIDADE.map((c) => [c.slug, c]));

/** O texto próprio desta cidade (ou undefined). */
export function recolhasDaCidade(citySlug: string): RecolhasDaCidade | undefined {
  return PELA_CIDADE.get(citySlug);
}

/** O texto próprio deste serviço nesta cidade (ou undefined). */
export function textoDoServicoNaCidade(serviceSlug: string, citySlug: string): TextoDoServico | undefined {
  return PELA_CIDADE.get(citySlug)?.porServico[serviceSlug as ServicoSlug];
}
