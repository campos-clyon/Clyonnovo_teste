import type { BlogPost } from "./blog-data";
import { ANDARES_SEM_ELEVADOR_NA_CALCULADORA, calcularMudanca, desdeEmTexto } from "./calculadora-da-mudanca";
import { KM_IDA_E_VOLTA, kmACobrar, kmIdaEVolta } from "./conta-da-mudanca";
import { descricaoQueCabe } from "./descricoes-seo";
import { MODELO_DA_MUDANCA, O_PRECO_DA_MUDANCA_COMBINA_SE } from "./modelo-da-mudanca";
import { mudancaNoBlog } from "./mudanca-no-blog";
import { valorSemEComIva } from "./preco-de-referencia";
import {
  NA_REFERENCIA_DA_MUDANCA,
  desdeDaListaEmTexto,
  exemplosDaListaNumaFrase,
  minimoDaListaEmTexto,
  precoDaMudancaNaDescricao,
  type PrecoPublicoDasMudancas,
} from "./preco-publico-das-mudancas";
import { PROPOSTAS_EM_ATE } from "./promessas-publicas";
import { ANO_DAS_TABELAS } from "./quanto-custa";
import {
  AJUDA_DO_ACESSO_DIFICIL,
  CAIXA_DO_ACESSO_DIFICIL,
  DESMONTAGEM_NA_MUDANCA,
  ELEVADOR_EXTERIOR,
  HORAS_COM_DUAS_PESSOAS,
  HORAS_COM_TRES_PESSOAS,
  MINIMO_DE_HORAS,
  NOTA_DO_T4_OU_MAIOR,
  POR_ANDAR_SEM_ELEVADOR_POR_PESSOA,
  PRECO_POR_KM_LONGE,
  RAIO_INCLUIDO_KM,
  SO_COM_TRES_PESSOAS,
  TIPOLOGIAS,
  TIPOLOGIA_POR_EXTENSO,
  intervaloDeHorasEmTexto,
  type Tipologia,
} from "./tabela-das-mudancas";

/**
 * QUATRO GUIAS DAS MUDANÇAS — d198 (o CEO e o dono, 03-12-2026).
 *
 * O Search Console mostrava procura sem página que lhe respondesse: «mudanças
 * preço km» (pos. 5,9), «mudanças seixal» (pos. 10), e em Almada, no Seixal e
 * em Setúbal ganham sites pequenos com a cidade no nome. Quatro artigos, cada
 * um com o seu assunto:
 *   · quanto custa uma mudança em Almada, no Seixal e em Setúbal (um só, forte,
 *     com uma secção por cidade — três artigos quase iguais competiam entre si);
 *   · a mudança sem elevador;
 *   · as horas de um T1, de um T2 e de um T3;
 *   · o preço por km — como a plataforma conta a distância, e só isso.
 *
 * NENHUM NÚMERO À MÃO: a hora e o mínimo saem da lista de parceiros
 * (`desdeDaListaEmTexto`, `minimoDaListaEmTexto`) ou, com a lista vazia, da
 * referência dita como referência; o valor de cada casa é o da calculadora
 * (`calcularMudanca`), o mesmo de /mudancas#calculadora; as horas, os km e os
 * extras são os de `tabela-das-mudancas.ts` e `conta-da-mudanca.ts`. O IVA vai
 * sempre ao lado. As cidades só dizem factos que `mudancas-cidades.ts` e
 * `cidades-local.ts` já publicam: sem tempos de percurso nem distâncias.
 */

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** As frases que mudam com a lista: o preço da hora, o mínimo, a calculadora. */
function frasesDoPreco(preco: PrecoPublicoDasMudancas) {
  const comLista = preco.tipo === "parceiros";
  const minimoHoje = minimoDaListaEmTexto(preco);
  return {
    comLista,
    /** «na lista de hoje, a mudança faz-se desde … com 2 pessoas e desde … com 3», ou a referência. */
    hora: comLista ? `na lista de hoje, a mudança faz-se ${desdeDaListaEmTexto(preco)}` : NA_REFERENCIA_DA_MUDANCA,
    /** O mínimo de horas, dito como o de cada parceiro. */
    minimo: comLista
      ? `o mínimo de horas de cada parceiro${minimoHoje ? ` (hoje, ${minimoHoje})` : ""}`
      : `o mínimo de horas de cada parceiro (na referência, ${MINIMO_DE_HORAS} horas)`,
    /** De onde vem o valor de cada casa. */
    pelaCalculadora: comLista
      ? "Pela calculadora das mudanças, ao preço mais baixo da lista de hoje"
      : "Na referência (hoje sem parceiros na lista)",
    /** «com os números da lista de hoje» — ou da referência. */
    osNumeros: comLista ? "com os números da lista de parceiros de hoje" : "com os números da referência publicada",
    exemplos: exemplosDaListaNumaFrase(preco),
    incluiIva: mudancaNoBlog(preco).incluiIva,
  };
}

/** Uma casa pela calculadora: «T2, com 2 pessoas: entre 6,5 e 9 h — desde … + IVA (… com IVA)». */
function casaPelaCalculadora(preco: PrecoPublicoDasMudancas, t: Tipologia, pessoas?: 2 | 3): string {
  const r = calcularMudanca(preco, { tipologia: t, pessoas });
  const valor = r.total ? desdeEmTexto(r.total.minimo, r.total.maximo) : "ao preço por hora do parceiro escolhido";
  return `${maiuscula(TIPOLOGIA_POR_EXTENSO[t])}, com ${r.pessoas} pessoas: ${intervaloDeHorasEmTexto(r.horas)} — ${valor}`;
}

/** Todas as casas, pela calculadora, com a equipa que cada uma aceita. */
function casasPelaCalculadora(preco: PrecoPublicoDasMudancas): string[] {
  return TIPOLOGIAS.map((t) => casaPelaCalculadora(preco, t));
}

const CALCULADORA = "[calculadora da mudança](/mudancas#calculadora)";
const SEM_O_RESTO = "sem o material, os km acima dos incluídos nem os extras";

/* ── 1. ALMADA, SEIXAL E SETÚBAL ──────────────────────────────────────────── */

function almadaSeixalSetubal(preco: PrecoPublicoDasMudancas): BlogPost {
  const P = frasesDoPreco(preco);
  return {
    slug: "quanto-custa-uma-mudanca-em-almada-seixal-e-setubal",
    title: `Quanto custa uma mudança em Almada, no Seixal e em Setúbal em ${ANO_DAS_TABELAS}`,
    metaTitle: "Quanto Custa uma Mudança em Almada, Seixal e Setúbal",
    description: descricaoQueCabe([
      `Mudanças em Almada, no Seixal e em Setúbal à hora, ${precoDaMudancaNaDescricao(preco, { comparar: false })}.`,
      "Horas por casa e o que muda em cada cidade.",
    ]),
    category: "Mudanças",
    keywords: [
      "quanto custa uma mudança em almada",
      "mudanças seixal preço",
      "mudanças setúbal preço",
      "mudança margem sul preço",
      "mudança t2 almada",
    ],
    readingTime: "8 min",
    publishDate: "2026-12-03",
    heroLabel: "Mudanças",
    intro:
      "Almada, o Seixal e Setúbal ficam todos na margem sul do Tejo, mas uma mudança em cada um não se conta da mesma maneira. " +
      "O preço por hora é o do parceiro escolhido, e é o mesmo seja qual for a cidade; o que separa duas mudanças do mesmo tamanho são as horas — os acessos, os andares, o sítio onde a carrinha pode parar — e o caminho entre as duas moradas. " +
      `Este guia junta o que pesa em cada cidade e quanto custa cada casa, ${P.osNumeros}.`,
    sections: [
      {
        title: "Como se paga uma mudança na Margem Sul",
        paragraphs: [
          `Paga-se à hora. ${MODELO_DA_MUDANCA}`,
          `${maiuscula(P.hora)}.`,
          "Não há uma tabela por cidade: o parceiro que faz uma mudança na Amora cobra a mesma hora que cobra em Cacilhas ou na Bela Vista. " +
            "O que faz o preço final subir ou descer é o tempo que a mudança leva, e esse tempo decide-se à porta de cada casa — quantos degraus há entre a rua e a entrada, se o elevador leva móveis, se a carrinha encosta ou fica na rua de cima.",
          `Há ainda ${P.minimo}: uma mudança pequena paga, pelo menos, essas horas. Para poucos volumes, veja as [pequenas mudanças](/pequenas-mudancas).`,
        ],
      },
      {
        title: "Quanto custa cada casa",
        paragraphs: [
          `${P.pelaCalculadora}, cada casa conta-se assim — ${SEM_O_RESTO}, e sem andares a pé:`,
        ],
        bullets: casasPelaCalculadora(preco),
      },
      {
        title: "O que estes valores incluem",
        paragraphs: [
          ...(P.exemplos ? [P.exemplos] : []),
          `${SO_COM_TRES_PESSOAS} ${NOTA_DO_T4_OU_MAIOR}`,
          `São valores «desde», antes de alguém ver a casa. Para a sua, use a ${CALCULADORA}: escolhe a casa, a equipa e os andares das duas moradas, e vê as horas e o valor. ` +
            "O preço final sai das horas, dos km e do material que confirma na folha do dia — e o preço da hora fica congelado no pedido a partir do momento em que escolhe o parceiro.",
        ],
      },
      {
        title: "Almada: as escadinhas, o metro e a ponte",
        paragraphs: [
          "Em Almada a mesma tipologia pode ser uma mudança simples ou um dia de escadas. Almada velha e Cacilhas ficam sobre a arriba, com ruas curtas e inclinadas, escadinhas entre patamares e muitos prédios anteriores aos anos 60 sem elevador: a carrinha nem sempre chega à porta, e o caminho até ela faz-se a pé. Cada ida e volta conta nas horas.",
          "No Pragal e no Feijó é o contrário — zona nova, com elevador e garagem, onde um T2 se carrega depressa. Na Charneca de Caparica e na Sobreda são moradias, com portão e espaço para encostar. Na Costa da Caparica, entre junho e setembro, o problema é outro: perto da praia quase não há onde parar, e uma mudança marcada para um dia de semana, de manhã, corre melhor.",
          "No centro, na Cova da Piedade e no Laranjeiro passam as linhas do Metro Sul do Tejo: a carrinha não pode parar sobre os carris, e o ponto de carga fica muitas vezes numa rua ao lado. Para reservar o lugar da carrinha, ou ocupar parte do passeio durante a carga, a autorização é da Câmara Municipal de Almada — trate dela com tempo, ou combine com o parceiro quem a pede.",
          "Para Lisboa atravessa-se a ponte 25 de Abril, e a portagem entra na proposta. Veja as [mudanças em Almada](/mudancas/almada).",
        ],
      },
      {
        title: "Seixal: a porta é fácil, o caminho conta",
        paragraphs: [
          "No concelho do Seixal a maior parte das mudanças é fácil à porta. Em Fernão Ferro, Santa Marta do Pinhal e Vale de Milhaços são moradias, e a carrinha encosta ao portão; na Amora, na Cruz de Pau e no Miratejo são prédios de quatro a seis andares, a maioria com elevador — diga no pedido se o elevador leva móveis ou só pessoas.",
          "O que pesa no Seixal é o que está fora de casa e o caminho. Numa moradia, o que mais vezes fica de fora do pedido é a garagem, a arrecadação, os móveis de jardim e as ferramentas: fotografe-os e diga-os, para a equipa e as horas não ficarem curtas. E o concelho é espalhado — entre Fernão Ferro e Paio Pires ainda é caminho, e esse tempo ao volante também conta nas horas.",
          "Junto à baía, os núcleos antigos do Seixal e de Arrentela têm ruas estreitas e casas baixas, e uma carrinha grande pode ter de ficar no largo mais próximo. Nas ruas de prédios da Amora e de Corroios, onde os lugares estão quase sempre ocupados, ocupar a via pública durante a carga pede autorização da Câmara Municipal do Seixal.",
          "A A2 leva a Lisboa, pela ponte 25 de Abril, e a Setúbal; a A33 liga a zona de Coina à ponte Vasco da Gama, para o Montijo ou para Alcochete. Veja as [mudanças no Seixal](/mudancas/seixal).",
        ],
      },
      {
        title: "Setúbal: o centro histórico e Azeitão",
        paragraphs: [
          "Em Setúbal cada bairro pede uma mudança diferente. No centro histórico e nos antigos bairros de pescadores do Troino e das Fontainhas as ruas são estreitas, de calçada, e muitas casas antigas não têm elevador. Junto à Avenida Luísa Todi e à Praça do Bocage há mais prédios, mas também mais trânsito e menos lugares para parar, e os lugares de cargas e descargas têm horário.",
          "Na Bela Vista e nas Manteigadas há blocos de habitação onde a carrinha chega perto da entrada. Azeitão, já na encosta da Arrábida, é terra de moradias com portão: à porta é simples, e o que pesa é o que está fora de casa — anexos, garagem, jardim.",
          "Nas ruas pedonais e de trânsito condicionado da Baixa, o último troço faz-se muitas vezes a pé, e isso conta nas horas. Para reservar o espaço da carrinha ou parar numa rua estreita durante a carga, a autorização é da Câmara Municipal de Setúbal.",
          "Para Lisboa há dois caminhos — a A2, pela ponte 25 de Abril, ou a A12, pela ponte Vasco da Gama —, e as portagens entram na proposta. Veja as [mudanças em Setúbal](/mudancas/setubal).",
        ],
      },
      {
        title: "Entre as três cidades, e para Lisboa",
        paragraphs: [
          "Uma mudança de Almada para o Seixal, do Seixal para Setúbal ou de qualquer uma delas para Lisboa paga-se da mesma maneira: à hora, mais os km que passarem dos incluídos do parceiro escolhido. " +
            "Os km contam-se pelo percurso entre as duas moradas, ida e volta — o guia do [preço por km numa mudança](/blog/preco-por-km-numa-mudanca) explica a conta, e o da [mudança entre Lisboa e a Margem Sul](/blog/mudanca-entre-lisboa-e-a-margem-sul) o que planear nas duas margens.",
          "Quanto mais longe, mais pesa o tempo ao volante e menos pesa a porta. Numa mudança curta, dentro do mesmo concelho, o que decide o preço são os acessos; numa mudança entre margens, o caminho também entra.",
        ],
      },
      {
        title: "Como pagar menos",
        paragraphs: [
          "Numa mudança à hora, poupar é gastar menos horas: caixas fechadas e identificadas antes do dia, camas e roupeiros desmontados, o lugar da carrinha tratado e o elevador reservado. " +
            "O que não vai para a casa nova não deve ir na carrinha. E compare as propostas pelo total previsto, não só pelo preço da hora: uma hora mais barata com menos gente pode acabar em mais horas.",
          `Há mais ideias em [mudanças baratas](/mudancas-baratas). Para pedir, diga as duas moradas, a tipologia, os andares e a data: os parceiros aprovados da zona respondem ${PROPOSTAS_EM_ATE}, e a mudança é feita pelo parceiro que escolher. Pode pedir já no [simulador](/simulador?servico=mudanca).`,
        ],
      },
    ],
    faq: [
      {
        question: "O preço por hora é diferente em Almada, no Seixal ou em Setúbal?",
        answer:
          "Não. Cada parceiro tem um preço por hora para a equipa de 2 e outro para a de 3, e é esse em qualquer cidade. O que muda de uma cidade para outra são as horas, por causa dos acessos e dos andares, e os km acima dos incluídos dele.",
      },
      {
        question: "Quanto custa a mudança de um T2 em Almada ou no Seixal?",
        answer: `${P.pelaCalculadora}: ${casaPelaCalculadora(preco, "T2")}, ${SEM_O_RESTO}. Um T2 com elevador no Pragal e um T2 sem elevador em Almada velha não levam as mesmas horas.`,
      },
      {
        question: "A portagem da ponte paga-se à parte?",
        answer: "Não: a portagem entra na proposta do parceiro, sem surpresas no dia.",
      },
      {
        question: "O preço inclui IVA?",
        answer: P.incluiIva,
      },
    ],
  };
}

/* ── 2. SEM ELEVADOR ──────────────────────────────────────────────────────── */

function semElevador(preco: PrecoPublicoDasMudancas): BlogPost {
  const P = frasesDoPreco(preco);
  const porAndarNaReferencia = `Na referência (hoje sem parceiros na lista), os andares a pé têm um valor próprio: cada andar soma ${valorSemEComIva(POR_ANDAR_SEM_ELEVADOR_POR_PESSOA)} por pessoa da equipa.`;
  return {
    slug: "mudanca-sem-elevador-tempo-e-preco",
    title: "Mudança sem elevador: o que muda no tempo e no preço",
    metaTitle: "Mudança sem Elevador: o que Muda no Tempo e no Preço",
    description: descricaoQueCabe(
      P.comLista
        ? [
            "Mudança sem elevador: os andares a pé pesam nas horas, não numa taxa por andar.",
            `À hora, ${precoDaMudancaNaDescricao(preco, { comparar: false })}.`,
          ]
        : [
            "Mudança sem elevador: o que pesa a escada, o que fazer antes do dia para poupar horas e como dizer os acessos no pedido.",
          ],
    ),
    category: "Mudanças",
    keywords: [
      "mudança sem elevador",
      "mudança sem elevador preço",
      "mudança 4 andar sem elevador",
      "quanto tempo demora mudança sem elevador",
      "mudança escadas preço",
    ],
    readingTime: "7 min",
    publishDate: "2026-12-03",
    heroLabel: "Mudanças",
    intro:
      "Num prédio sem elevador, tudo o que sai de casa desce pela escada, peça a peça, nos braços da equipa — e tudo o que entra na casa nova sobe da mesma maneira. " +
      "É por isso que dois T2 iguais podem custar valores diferentes: o que muda não é o preço da hora, são as horas. Este guia explica como os andares a pé entram na conta, o que fazer antes do dia para não pagar escadas a mais, e como dizer os acessos no pedido.",
    sections: [
      {
        title: P.comLista ? "Os andares contam em horas" : "Como os andares entram na conta",
        paragraphs: [
          `Paga-se à hora. ${MODELO_DA_MUDANCA}`,
          `${maiuscula(P.hora)}.`,
          P.comLista
            ? "Na lista dos parceiros não há um valor por andar: os andares a pé contam pelo tempo que levam, e esse tempo fica nas horas confirmadas na folha do dia. Um terceiro andar sem elevador não tem uma taxa — tem as idas e voltas que a escada pede."
            : porAndarNaReferencia,
          `As horas de cada casa que a plataforma usa para estimar contam-se sem andares a pé. ${ANDARES_SEM_ELEVADOR_NA_CALCULADORA} Na ${CALCULADORA} pode indicar o andar e o elevador das duas moradas, e vê as horas e o valor desde de cada casa.`,
        ],
      },
      {
        title: "Porque é que a escada leva tempo",
        paragraphs: [
          "Com elevador, a equipa enche-o de caixas e desce com ele; sem elevador, cada caixa é uma descida e uma subida. Os móveis pesados — o frigorífico, a máquina de lavar, o roupeiro, o sofá — vão a dois, devagar, e nos patamares estreitos têm de rodar. Uma escada de caracol ou com corrimão baixo obriga a desmontar o que noutra casa passaria inteiro.",
          "O cansaço também conta. Uma equipa que sobe e desce quatro andares a manhã inteira não mantém o ritmo da primeira hora, e por isso, numa casa grande sem elevador, uma pessoa a mais pode compensar: se as horas descerem mais do que a hora sobe, o total fica mais baixo.",
          "E o andar não é o único degrau. Entre a rua e a porta do prédio pode haver escadinhas, um pátio ou um portão estreito; se a carrinha não encosta, cada peça faz esse caminho a pé. É o que acontece, por exemplo, em Almada velha e em Cacilhas, sobre a arriba, ou no centro histórico de Setúbal.",
        ],
      },
      {
        title: "Duas pessoas ou três?",
        paragraphs: [
          `${SO_COM_TRES_PESSOAS} Num T0, num T1 ou num T2 a escolha é sua — e numa casa sem elevador vale a pena comparar as duas equipas pelo total, não pela hora. ${P.pelaCalculadora}, sem andares a pé:`,
        ],
        bullets: [
          casaPelaCalculadora(preco, "T1", 2),
          casaPelaCalculadora(preco, "T1", 3),
          casaPelaCalculadora(preco, "T2", 2),
          casaPelaCalculadora(preco, "T2", 3),
        ],
      },
      {
        title: "Antes do dia: o que poupa escadas",
        paragraphs: [
          "Numa mudança à hora, tudo o que a equipa não tem de fazer é tempo que não paga — e numa casa sem elevador isto pesa a dobrar.",
        ],
        bullets: [
          "Caixas fechadas, identificadas e de peso que uma pessoa leve: uma caixa de livros demasiado pesada desce mais devagar do que duas leves.",
          "Camas, estantes e mesas desmontadas antes do dia, com os parafusos num saco colado à peça.",
          "Meça a escada, as portas e o sofá. Se a peça não passa inteira, diga-o no pedido com uma fotografia e as medidas.",
          "Deixe tudo pronto junto à porta de casa, com os corredores livres, para a equipa não andar à procura.",
          "Trate do lugar da carrinha à porta do prédio: quanto mais perto, menos caminho a pé depois da escada.",
          "O que não vai para a casa nova não deve descer a escada: venda, doe ou peça antes uma [recolha de móveis](/recolha-de-moveis).",
        ],
      },
      {
        title: "Desmontar, montar e as peças que não passam",
        paragraphs: [
          DESMONTAGEM_NA_MUDANCA,
          P.comLista
            ? "Se um móvel não passa na escada nem desmontado, diga-o no pedido, com uma fotografia e as medidas: em casos raros é preciso um meio de elevação pela fachada, e isso combina-se antes, por escrito — nunca aparece como surpresa no dia."
            : `Se um móvel não passa na escada nem desmontado, diga-o no pedido, com uma fotografia e as medidas: em casos raros é preciso um elevador exterior, pela fachada — na referência, ${valorSemEComIva(ELEVADOR_EXTERIOR)}.`,
        ],
      },
      {
        title: "Como dizer os acessos no pedido",
        paragraphs: [
          "Para cada morada, diga o andar, se há elevador e se ele leva móveis ou só pessoas. Um elevador pequeno ajuda nas caixas, mas um roupeiro inteiro ou um sofá vai pela escada — diga o que cabe.",
          `No simulador há, em cada ponta, a caixa «${CAIXA_DO_ACESSO_DIFICIL}»: marque-a nas moradas onde for o caso. O parceiro vê-o antes de propor, e a desmontagem e a montagem pedem-se à parte, peça a peça.`,
          "Diga também se há degraus entre a rua e a entrada, e se a carrinha pode parar à porta. Duas ou três fotografias da escada e da entrada valem mais do que uma descrição longa: o parceiro vê o acesso antes de escolher a equipa e de prever as horas.",
        ],
      },
      {
        title: "Quanto custa, no fim",
        paragraphs: [
          `${O_PRECO_DA_MUDANCA_COMBINA_SE}: no fim, o parceiro regista na folha as horas, os km e o material, e o valor final sai daí. Há ainda ${P.minimo}.`,
          `Se são poucos volumes num andar alto, uma [pequena mudança](/pequenas-mudancas) pode chegar. Para pagar menos, veja as [mudanças baratas](/mudancas-baratas); para as horas de cada casa, o guia de [quantas horas demora uma mudança](/blog/quantas-horas-demora-uma-mudanca-t1-t2-t3). Os parceiros aprovados respondem ${PROPOSTAS_EM_ATE} — peça no [simulador](/simulador?servico=mudanca) ou veja as [mudanças em Lisboa](/mudancas/lisboa) e em [Almada](/mudancas/almada).`,
        ],
      },
    ],
    faq: [
      {
        question: "Há uma taxa por andar sem elevador?",
        answer: P.comLista
          ? "Não, na lista dos parceiros. Os andares a pé contam pelo tempo que levam: entram nas horas confirmadas na folha do dia, ao preço por hora do parceiro escolhido."
          : `A escada leva tempo. ${porAndarNaReferencia}`,
      },
      {
        question: "Numa casa sem elevador compensa uma equipa de 3?",
        answer:
          "Pode compensar, numa casa grande ou num andar alto: a hora de 3 pessoas é mais cara, mas as horas descem. Compare as duas equipas pelo total previsto na calculadora. Num T3 ou maior a mudança faz-se sempre com 3 pessoas.",
      },
      {
        question: "Um elevador pequeno conta como elevador?",
        answer:
          "Para as caixas e as peças pequenas, conta. Os móveis grandes vão pela escada, por isso diga no pedido o tamanho do elevador e o que precisa de descer por ela.",
      },
      {
        question: "O preço inclui IVA?",
        answer: P.incluiIva,
      },
    ],
  };
}

/* ── 3. AS HORAS DE UM T1, T2 E T3 ────────────────────────────────────────── */

function horasDasCasas(preco: PrecoPublicoDasMudancas): BlogPost {
  const P = frasesDoPreco(preco);
  const tres = HORAS_COM_TRES_PESSOAS;
  const horasDaCasa = (t: Tipologia) => {
    const duas = HORAS_COM_DUAS_PESSOAS[t];
    return `${maiuscula(TIPOLOGIA_POR_EXTENSO[t])}: ${intervaloDeHorasEmTexto(tres[t])} com 3 pessoas${duas ? `; ${intervaloDeHorasEmTexto(duas)} com 2` : ", só com 3 pessoas"}`;
  };
  return {
    slug: "quantas-horas-demora-uma-mudanca-t1-t2-t3",
    title: "Quantas horas demora uma mudança de T1, T2 e T3",
    metaTitle: "Quantas Horas Demora uma Mudança de T1, T2 e T3",
    description: descricaoQueCabe([
      `Com 3 pessoas, um T1 leva ${intervaloDeHorasEmTexto(tres.T1)}, um T2 ${intervaloDeHorasEmTexto(tres.T2)} e um T3 ${intervaloDeHorasEmTexto(tres.T3)}.`,
      "O que encurta o dia e quanto custa cada casa.",
    ]),
    category: "Mudanças",
    keywords: [
      "quantas horas demora uma mudança",
      "mudança t2 quantas horas",
      "mudança t1 quanto tempo",
      "mudança t3 horas",
      "quanto tempo demora uma mudança de casa",
    ],
    readingTime: "7 min",
    publishDate: "2026-12-03",
    heroLabel: "Mudanças",
    intro:
      "Numa mudança paga à hora, a pergunta que decide o preço é quanto tempo vai levar. " +
      "A resposta depende da casa — um T1 não é um T3 —, da equipa e de tudo o que acontece à porta: os andares, o elevador, o sítio onde a carrinha pode parar. " +
      "Este guia dá as horas de cada tipologia que a plataforma usa para estimar, o que as faz crescer ou encolher, e quanto custa cada casa.",
    sections: [
      {
        title: "As horas de cada casa",
        paragraphs: [
          "São as horas com que a lista dos parceiros, o simulador e a calculadora estimam uma mudança antes de alguém ver a casa. Contam a carga, o transporte e a descarga, sem andares a pé nem percursos longos:",
        ],
        bullets: TIPOLOGIAS.map(horasDaCasa),
      },
      {
        title: "Porque é que um intervalo, e não um número",
        paragraphs: [
          `Um T2 com pouca mobília e caixas prontas fica perto do início do intervalo; um T2 cheio, com a cozinha por embalar, fica perto do fim. Por isso as horas dizem-se num intervalo — entre ${intervaloDeHorasEmTexto(tres.T2).replace(/^entre /, "")}, num T2 com 3 pessoas — e não num número só que depois o dia desmente.`,
          "O que puxa para o fim do intervalo, ou para lá dele: andares sem elevador, a carrinha longe da porta, móveis que não passam inteiros, muitas caixas por fechar, um percurso longo entre as duas moradas. O que puxa para o início: tudo embalado e junto à porta, elevador reservado, lugar para a carrinha e a casa nova livre quando a equipa chega.",
          `${SO_COM_TRES_PESSOAS} ${NOTA_DO_T4_OU_MAIOR}`,
        ],
      },
      {
        title: "Quanto custa cada casa, à hora",
        paragraphs: [
          `Paga-se à hora. ${MODELO_DA_MUDANCA}`,
          `${maiuscula(P.hora)}. ${P.pelaCalculadora}, cada casa fica assim — ${SEM_O_RESTO}:`,
        ],
        bullets: casasPelaCalculadora(preco),
      },
      {
        title: "Com 2 pessoas ou com 3",
        paragraphs: [
          "Com 2 pessoas a hora é mais barata, mas a mudança leva mais tempo; com 3 a hora sobe e as horas descem. Num T1 ou num T2 a escolha é sua, e a melhor forma de decidir é comparar o total:",
        ],
        bullets: [
          casaPelaCalculadora(preco, "T1", 2),
          casaPelaCalculadora(preco, "T1", 3),
          casaPelaCalculadora(preco, "T2", 2),
          casaPelaCalculadora(preco, "T2", 3),
        ],
      },
      {
        title: "O mínimo de horas",
        paragraphs: [
          `Uma mudança paga, pelo menos, ${P.minimo}. É o que acontece com poucos volumes — um sofá, uma cama e algumas caixas —, que se fazem depressa mas não abaixo do mínimo.`,
          "Para esses casos há as [pequenas mudanças](/pequenas-mudancas): contam-se pelo mínimo e ficam bem abaixo de uma mudança completa.",
        ],
      },
      {
        title: "Como se contam as horas no dia",
        paragraphs: [
          `${O_PRECO_DA_MUDANCA_COMBINA_SE}. As horas da proposta são uma previsão; no fim, o parceiro regista na folha do dia as horas feitas, os km e o material, e o valor final sai daí, ao preço da hora que ficou congelado quando o escolheu.`,
          "Se no dia a equipa precisar de mais gente, uma pessoa a mais só entra com o seu acordo, registado na folha. E se o volume ou os acessos forem diferentes do que foi descrito, a mudança demora mais — por isso as fotografias e uma descrição certa são a melhor forma de a previsão bater com o dia.",
          DESMONTAGEM_NA_MUDANCA,
        ],
      },
      {
        title: "Como encurtar o dia",
        paragraphs: ["Cada hora poupada é dinheiro poupado. O que mais encurta uma mudança:"],
        bullets: [
          "Embalar tudo antes: a loiça, a roupa, os livros e a casa de banho em caixas fechadas e identificadas por divisão.",
          "Desmontar camas, estantes e mesas antes do dia.",
          "Esvaziar gavetas e roupeiros: um móvel cheio pesa mais e não se pode deitar.",
          "Reservar o elevador e o lugar da carrinha nas duas moradas.",
          "Deixar de fora o que não vai — uma [recolha de móveis](/recolha-de-moveis) antes da mudança tira-o do caminho.",
          "Ter as chaves da casa nova e alguém para dizer onde fica cada coisa.",
        ],
      },
      {
        title: "Faça a sua conta",
        paragraphs: [
          `Na ${CALCULADORA} escolhe a casa, a equipa e os andares, e vê as horas e o valor desde. Para pagar menos, veja as [mudanças baratas](/mudancas-baratas). Os parceiros aprovados da zona respondem ${PROPOSTAS_EM_ATE}, e a mudança é feita pelo parceiro que escolher.`,
          "Veja as mudanças por cidade — [Lisboa](/mudancas/lisboa), [Almada](/mudancas/almada), [Seixal](/mudancas/seixal), [Setúbal](/mudancas/setubal) — ou peça já no [simulador](/simulador?servico=mudanca).",
        ],
      },
    ],
    faq: [
      {
        question: "Uma mudança de T2 faz-se num dia?",
        answer: `Pela tabela, um T2 leva ${intervaloDeHorasEmTexto(tres.T2)} com 3 pessoas e ${intervaloDeHorasEmTexto(HORAS_COM_DUAS_PESSOAS.T2 ?? tres.T2)} com 2 — cabe num dia de trabalho, desde que o volume e os acessos sejam os descritos no pedido.`,
      },
      {
        question: "E um T3?",
        answer: `Um T3 leva ${intervaloDeHorasEmTexto(tres.T3)} e faz-se só com 3 pessoas: é um dia inteiro. ${NOTA_DO_T4_OU_MAIOR}`,
      },
      {
        question: "As horas da proposta são as que pago?",
        answer:
          "Paga as horas feitas, registadas na folha do dia, ao preço da hora combinado. A proposta diz as horas previstas; fotos e uma descrição certa evitam que o dia fuja dela.",
      },
      {
        question: "O preço inclui IVA?",
        answer: P.incluiIva,
      },
    ],
  };
}

/* ── 4. O PREÇO POR KM ────────────────────────────────────────────────────── */

function precoPorKm(preco: PrecoPublicoDasMudancas): BlogPost {
  const P = frasesDoPreco(preco);
  // Um exemplo de conta, com números redondos, feito pelas funções da plataforma.
  const percurso = 10;
  const idaEVolta = kmIdaEVolta(percurso);
  const comMuitos = kmACobrar(idaEVolta, idaEVolta);
  const incluidosPoucos = percurso;
  const comPoucos = kmACobrar(idaEVolta, incluidosPoucos);
  const naReferencia = `Na referência (hoje sem parceiros na lista), até ${RAIO_INCLUIDO_KM} km de percurso a deslocação está incluída; acima disso, cada km a mais conta ida e volta, a ${valorSemEComIva(PRECO_POR_KM_LONGE)}, mais portagens.`;
  return {
    slug: "preco-por-km-numa-mudanca",
    title: "Mudanças: preço por km — como se conta a distância",
    metaTitle: "Mudanças: Preço por Km e Como se Conta a Distância",
    description: descricaoQueCabe([
      "Numa mudança não se paga ao km: paga-se à hora, e os km só contam acima dos incluídos de cada parceiro, ida e volta.",
      "Veja como se faz a conta.",
    ]),
    category: "Mudanças",
    keywords: [
      "mudanças preço km",
      "mudança preço por km",
      "quanto custa o km numa mudança",
      "mudança longa distância preço",
      "mudanças preço hora",
    ],
    readingTime: "7 min",
    publishDate: "2026-12-03",
    updatedDate: "2026-12-04",
    heroLabel: "Mudanças",
    intro:
      "Quem pesquisa o preço por km de uma mudança quer saber quanto pesa a distância na conta. Na CLYON a resposta é mais simples do que parece: a mudança paga-se à hora, e os km só entram quando o percurso passa dos que o parceiro escolhido já inclui. " +
      "Este guia explica que distância conta, como se fazem as contas e onde vê os números de cada parceiro antes de escolher.",
    sections: [
      {
        title: "À hora, e não ao km",
        paragraphs: [
          `Paga-se à hora. ${MODELO_DA_MUDANCA}`,
          `${maiuscula(P.hora)}.`,
          "A hora paga a viatura e a equipa — a carga, o caminho entre as duas moradas e a descarga. Os km são uma linha à parte, e só entram quando o percurso passa dos km que o parceiro escolhido inclui.",
        ],
      },
      {
        title: "Que distância conta",
        paragraphs: [
          `Conta o percurso entre as duas moradas — a de onde sai e a da casa nova —, medido pela estrada, e conta ${KM_IDA_E_VOLTA === 2 ? "duas vezes" : `${KM_IDA_E_VOLTA} vezes`}: ida e volta. O caminho do parceiro até à primeira morada não entra nesta conta.`,
          "Por isso a mesma mudança tem os mesmos km com qualquer parceiro da lista: o que muda de um para outro é quantos km ele inclui e quanto cobra por cada km a mais. Um parceiro só aparece na lista se aceitar a distância do seu percurso.",
        ],
      },
      {
        title: "Os km incluídos e o preço do km a mais",
        paragraphs: [
          "Cada parceiro define três números na tarifa dele: os km incluídos (ida e volta), o preço de cada km a mais e a distância máxima que aceita. " +
            "No simulador, a estimativa de cada parceiro já conta os km do seu percurso pela tarifa dele; e a lista de parceiros que recebe pelo WhatsApp mostra, de cada um, os km incluídos e o preço do km a mais, com o IVA ao lado, antes de escolher.",
          "A conta é esta: os km ida e volta, menos os km incluídos — nunca abaixo de zero —, vezes o preço do km do parceiro. O que fica dentro dos incluídos não se paga.",
          `Um exemplo com números redondos: duas moradas a ${percurso} km uma da outra são ${idaEVolta} km ida e volta. Um parceiro que inclua ${idaEVolta} km não cobra km nenhum (${comMuitos} km a pagar); um que inclua ${incluidosPoucos} km cobra ${comPoucos} km, ao preço do km dele.`,
          ...(P.comLista ? [] : [naReferencia]),
        ],
      },
      {
        title: "Distância e horas: o que pesa mais",
        paragraphs: [
          "Numa mudança curta, em regra pesam mais as horas do que os km. O tempo ao volante entre as duas moradas faz parte das horas da mudança, e por isso um percurso longo pesa duas vezes: nas horas e, acima dos incluídos, nos km.",
          "O que encarece uma mudança dentro da mesma cidade são os acessos — andares sem elevador, a carrinha longe da porta, um centro histórico de ruas estreitas. O guia da [mudança sem elevador](/blog/mudanca-sem-elevador-tempo-e-preco) explica como os andares entram na conta, e o de [quantas horas demora uma mudança](/blog/quantas-horas-demora-uma-mudanca-t1-t2-t3) as horas de cada casa.",
          `${P.pelaCalculadora}, um T2 fica assim, ${SEM_O_RESTO}: ${casaPelaCalculadora(preco, "T2")}.`,
        ],
      },
      {
        title: "As portagens",
        paragraphs: [
          "Numa mudança entre as duas margens do Tejo, ou para longe, há portagens. A portagem entra na proposta, sem surpresas no dia. O guia da [mudança entre Lisboa e a Margem Sul](/blog/mudanca-entre-lisboa-e-a-margem-sul) explica que ponte se usa para cada concelho, e o de [quanto custa uma mudança em Almada, no Seixal e em Setúbal](/blog/quanto-custa-uma-mudanca-em-almada-seixal-e-setubal) o que pesa em cada cidade.",
        ],
      },
      {
        title: "Como comparar dois parceiros",
        paragraphs: [
          "Compare pelo total previsto, e não só pela hora nem só pelo km. Um parceiro com a hora mais barata e poucos km incluídos pode sair mais caro, numa mudança longa, do que outro com a hora um pouco mais alta e mais km incluídos; numa mudança curta, os km incluídos quase não contam e decide a hora.",
          "Veja também o mínimo de horas, a equipa — 2 ou 3 pessoas — e se o parceiro leva o material de proteção. " +
            `No fim, ${O_PRECO_DA_MUDANCA_COMBINA_SE.charAt(0).toLowerCase()}${O_PRECO_DA_MUDANCA_COMBINA_SE.slice(1)}: o valor final sai das horas, dos km e do material registados na folha do dia, ao preço da hora e do km que ficaram congelados quando escolheu o parceiro.`,
        ],
      },
      {
        title: "Faça a conta e peça propostas",
        paragraphs: [
          `Na ${CALCULADORA} vê as horas e o valor desde de cada casa; no simulador, com as duas moradas, a lista mostra a conta de cada parceiro com os km do seu percurso. Os parceiros aprovados respondem ${PROPOSTAS_EM_ATE}, e a mudança é feita pelo parceiro que escolher.`,
          "Para pagar menos, veja as [mudanças baratas](/mudancas-baratas); para poucos volumes, as [pequenas mudanças](/pequenas-mudancas). Ou abra as mudanças da sua cidade: [Lisboa](/mudancas/lisboa), [Almada](/mudancas/almada), [Seixal](/mudancas/seixal), [Setúbal](/mudancas/setubal).",
        ],
      },
    ],
    faq: [
      {
        question: "Quanto custa o km numa mudança?",
        answer:
          "Depende do parceiro: cada um tem os seus km incluídos (ida e volta) e o seu preço por km a mais. A estimativa de cada parceiro no simulador já os conta, e a lista que recebe pelo WhatsApp mostra-os, com o IVA ao lado, antes de escolher. Só se pagam os km que passam dos incluídos.",
      },
      {
        question: "A distância conta desde a base do parceiro?",
        answer: "Não. Conta o percurso entre as duas moradas, ida e volta. O caminho do parceiro até à primeira morada não entra na conta dos km.",
      },
      {
        question: "Uma mudança dentro da mesma cidade paga km?",
        answer:
          "Só se o percurso, ida e volta, passar dos km incluídos do parceiro escolhido. A estimativa de cada parceiro já o conta, antes de escolher.",
      },
      {
        question: "O preço inclui IVA?",
        answer: P.incluiIva,
      },
    ],
  };
}

/** Os quatro guias da d198, pelo preço público (com a lista vazia, a referência dita como referência). */
export function artigosDasMudancasD198(preco: PrecoPublicoDasMudancas): BlogPost[] {
  return [almadaSeixalSetubal(preco), semElevador(preco), horasDasCasas(preco), precoPorKm(preco)];
}

/** Os caminhos dos quatro guias — para as páginas que ligam a eles. */
export const GUIAS_D198 = {
  almadaSeixalSetubal: {
    href: "/blog/quanto-custa-uma-mudanca-em-almada-seixal-e-setubal",
    titulo: "Quanto custa uma mudança em Almada, no Seixal e em Setúbal",
  },
  semElevador: { href: "/blog/mudanca-sem-elevador-tempo-e-preco", titulo: "Mudança sem elevador: o tempo e o preço" },
  horas: { href: "/blog/quantas-horas-demora-uma-mudanca-t1-t2-t3", titulo: "Quantas horas demora uma mudança de T1, T2 e T3" },
  km: { href: "/blog/preco-por-km-numa-mudanca", titulo: "Mudanças: preço por km e como se conta a distância" },
} as const;
