/**
 * OS SEIS INTERRUPTORES DO ASSISTENTE.
 *
 * "Cada uma dessas ferramentas deve ter a opção de o admin parar, caso esteja
 * a cometer erros por parte do assistente." — 12-09-2026.
 *
 * Hoje há dois travões: o geral ("Desligar tudo") e o de cada conversa
 * ("Entregar a si"). Falta o do meio — parar os lembretes mas continuar a
 * responder, ou deixar de marcar acordos mas continuar a avisar. Sem esse, a
 * única reacção a um erro do assistente é calá-lo por inteiro, e a seguir
 * ninguém o volta a ligar.
 *
 * PORQUE É QUE NEM TODOS COMEÇAM DESLIGADOS
 *
 * O plano dizia "cada um começa desligado". Duas destas capacidades JÁ CORREM
 * hoje: o assistente recolhe pedidos pela conversa desde 10-09-2026, e fecha
 * negócios por WhatsApp desde antes disso. Pô-las a nascer desligadas não era
 * prudência — era desligar em silêncio duas coisas que estão a funcionar, e
 * descobri-lo pelo primeiro cliente que ficasse sem resposta.
 *
 * Por isso a regra é outra, e é honesta: **o interruptor de uma capacidade que
 * já funciona nasce ligado; o de uma capacidade nova nasce desligado.** O que
 * importa é que os dois existam e que o painel os mostre.
 */

export type Capacidade =
  /** Criar pedidos novos pela conversa — whatsapp-recolha. */
  | "recolher"
  /**
   * Avisar o cliente de que tem uma proposta, no instante em que ela é feita.
   *
   * É a SÉTIMA, e o plano falava de seis. Entrou porque a revisão apanhou uma
   * mentira: o interruptor "avisar" dizia na ficha que travava as propostas e
   * não travava nenhuma — esse caminho é o imediato, sai de
   * `propostaParaOWhatsApp` assim que a proposta é gravada, e existia muito
   * antes de haver assistente nenhum. Um botão que diz que pára uma coisa e não
   * a pára é pior do que não existir: o dono carrega nele, vê as mensagens
   * continuarem a sair, e deixa de acreditar no painel.
   *
   * São duas coisas diferentes e por isso são dois botões: esta é a mensagem
   * que corre contra o relógio (uma proposta que chega dez minutos depois já
   * perdeu para quem respondeu primeiro), e "avisar" é o que se conta a seguir.
   */
  | "propostas"
  /** Contar ao cliente o que muda no pedido depois disso. */
  | "avisar"
  /** Levar o sim e o não do cliente ao motor da negociação. */
  | "fechar"
  /** Os lembretes de quem não responde. */
  | "insistir"
  /** A véspera do trabalho, a execução, a confirmação. */
  | "acompanhar"
  /** A mensagem de fecho, e o pedido de avaliação no dia seguinte. */
  | "agradecer"
  /**
   * Avisar o PROFISSIONAL de que lhe chegou um pedido novo.
   *
   * A OITAVA, e a primeira que não fala com o cliente. As outras sete são
   * todas sobre a mesma conversa: alguém escreveu à CLYON e a CLYON responde.
   * Esta começa uma conversa nova, com quem não pediu nada, num número que
   * nunca lhe escreveu. É outra coisa e por isso é outro botão — desligar os
   * avisos ao cliente não pode calar o profissional, nem o contrário.
   *
   * NASCE DESLIGADA, pela regra escrita no topo deste ficheiro. E, ao
   * contrário das outras, tem uma segunda fechadura por baixo: só chega a
   * quem a tiver ligado no painel dele (`whatsappAvisos`). Este interruptor é
   * o travão de quem manda; o outro é a vontade de quem recebe. São precisos
   * os dois.
   */
  | "avisar_profissional"
  /**
   * Avisar o CLIENTE de que o dia ou a hora do trabalho dele mudou.
   *
   * A NONA, a 01-10-2026, no dia em que as agendas passaram a deixar
   * arrastar um trabalho para outro dia. Até aí a mudança só ficava no
   * histórico do pedido, e o cliente sabia-a quando o profissional não
   * aparecia.
   *
   * ⚠️ NASCE LIGADA, contra a regra do topo deste ficheiro — e é a única.
   * A regra protege o dono de uma coisa nova que ele não pediu; esta foi
   * ele que a pediu, por escrito: *«Sim, avise o cliente pelo WhatsApp.»*
   * Nascer desligada era entregar-lhe uma funcionalidade que não faz nada
   * até ele dar com o botão.
   */
  | "avisar_data"
  /**
   * A VITÓRIA TRATA DO DIA DOS CONTRATADOS — a DÉCIMA, a 01-12-2026 (d180).
   * Aos contratados sem dia (ou com o dia passado sem «Está feito») pede o
   * dia ao cliente, grava o que ele já disse e confirma-lho. Escreve a
   * clientes sem eles pedirem: NASCE DESLIGADA, pela regra do topo — liga-se
   * depois do ensaio da Mesa. Ver `dia-dos-contratados-da-vitoria.ts`.
   */
  | "dia_dos_contratados";

export const CAPACIDADES: Capacidade[] = [
  "recolher",
  "propostas",
  "avisar",
  "fechar",
  "insistir",
  "acompanhar",
  "agradecer",
  "avisar_profissional",
  "avisar_data",
  "dia_dos_contratados",
];

export type FichaDaCapacidade = {
  titulo: string;
  /** O que deixa de acontecer quando se desliga. Escrito para quem carrega. */
  oQuePara: string;
  /** Nasce ligado? Só as que já corriam antes de haver interruptor. */
  porOmissao: boolean;
  /**
   * Esta capacidade mexe em DINHEIRO?
   *
   * Decide o que se faz quando não se consegue ler o estado dos interruptores.
   * Para quase tudo, a resposta certa é continuar: uma proposta que não chega
   * ao cliente por causa de um soluço do MySQL é pior do que uma que chega.
   *
   * Para o fecho é ao contrário. Se o dono desligou o "fechar" porque o
   * assistente andava a ler mal as frases, e a leitura do interruptor falha, o
   * assistente NÃO pode voltar a fechar negócios de centenas de euros por
   * omissão. Na dúvida sobre dinheiro, a conversa passa para uma pessoa — que
   * é uma resposta pior, e nunca um erro caro.
   */
  mexeEmDinheiro?: boolean;
};

export const FICHA_DA_CAPACIDADE: Record<Capacidade, FichaDaCapacidade> = {
  recolher: {
    titulo: "Recolher pedidos",
    oQuePara:
      "Deixa de fazer perguntas a quem escreve sem pedido. As mensagens ficam por responder até alguém as ver.",
    porOmissao: true,
  },
  propostas: {
    titulo: "Avisar de propostas",
    oQuePara:
      "Deixa de dizer ao cliente que recebeu uma proposta, ou que o profissional aceitou a dele. Fica no painel à espera de alguém a escrever à mão.",
    porOmissao: true,
  },
  avisar: {
    titulo: "Contar novidades",
    oQuePara:
      "Deixa de contar o que muda no pedido depois da proposta: o negócio fechado, e o aviso interno de um pedido que ninguém quis.",
    porOmissao: false,
  },
  fechar: {
    titulo: "Fechar negócios",
    oQuePara:
      "Deixa de marcar aceites, recusas e contrapropostas. Quem responder a uma proposta passa para si, com a conversa entregue.",
    porOmissao: true,
    mexeEmDinheiro: true,
  },
  insistir: {
    titulo: "Insistir",
    oQuePara: "Deixa de lembrar quem não respondeu. Nada mais muda.",
    porOmissao: false,
  },
  acompanhar: {
    titulo: "Acompanhar até ao fim",
    oQuePara:
      "Deixa de lembrar a data na véspera e de pedir a confirmação do trabalho feito.",
    porOmissao: false,
  },
  agradecer: {
    titulo: "Agradecer",
    oQuePara: "Deixa de mandar a mensagem de fecho e o pedido de avaliação.",
    porOmissao: false,
  },
  avisar_profissional: {
    titulo: "Avisar o profissional",
    oQuePara:
      "Deixa de mandar WhatsApp aos profissionais quando um pedido novo lhes chega, o lembrete de manhã dos trabalhos marcados para esse dia, e o aviso de que a CLYON lhes mudou o dia de um trabalho. O email e o aviso no telemóvel continuam a sair.",
    porOmissao: false,
  },
  avisar_data: {
    titulo: "Avisar o cliente da data",
    oQuePara:
      "Deixa de mandar WhatsApp ao cliente quando o dia ou a hora do trabalho dele muda — na agenda, na ficha ou no painel do profissional. A mudança continua a ficar no histórico do pedido. O aviso ao profissional tem o seu próprio botão: «Avisar o profissional».",
    porOmissao: true,
  },
  dia_dos_contratados: {
    titulo: "Dia dos contratados",
    oQuePara:
      "Deixa de pedir o dia ao cliente dos trabalhos contratados sem dia (ou com o dia passado sem «Está feito»), de gravar o dia que ele já tinha dito e de lho confirmar. O aviso e o lembrete ao parceiro continuam, e ao 4.º dia sem data a conversa passa à equipa como antes.",
    porOmissao: false,
  },
};

/**
 * O estado de tudo quando a base ainda não tem linha nenhuma.
 *
 * Isto é a INSTALAÇÃO: leu-se a tabela, ela está vazia, e ninguém decidiu nada
 * ainda. Aqui o que já funcionava continua a funcionar.
 */
export function interruptoresPorOmissao(): Record<Capacidade, boolean> {
  const r = {} as Record<Capacidade, boolean>;
  for (const c of CAPACIDADES) r[c] = FICHA_DA_CAPACIDADE[c].porOmissao;
  return r;
}

/**
 * O estado quando NÃO SE CONSEGUIU LER. É outra coisa, e não é a mesma.
 *
 * "A tabela está vazia" e "não sei o que está na tabela" davam a mesma resposta,
 * e não podem dar: na segunda, o dono pode ter desligado alguma coisa e nós não
 * sabemos. Para quase tudo continua a valer a pena falar — o silêncio é o pior
 * erro possível numa conversa. Para o que mexe em dinheiro, não: um fecho que
 * não devia ter acontecido custa centenas de euros a duas pessoas, e um fecho
 * que passa para uma pessoa custa um telefonema.
 *
 * A memória do último estado bom (em db.ts) vem primeiro; isto é o que sobra
 * quando nem isso existe, num processo que nunca conseguiu ler.
 */
export function interruptoresNaDuvida(): Record<Capacidade, boolean> {
  const r = interruptoresPorOmissao();
  for (const c of CAPACIDADES) {
    if (FICHA_DA_CAPACIDADE[c].mexeEmDinheiro) r[c] = false;
  }
  return r;
}

export function eCapacidade(v: unknown): v is Capacidade {
  return typeof v === "string" && (CAPACIDADES as string[]).includes(v);
}

/*
 * ────────────────────────────────────────────────────────────────────────────
 * A CADÊNCIA DE QUEM INSISTE — três toques e pára.
 *
 * "Caso o cliente não responda, o botão deve reenviar mensagens para garantir
 * que o pedido fique finalizado."
 *
 * Um assistente que insiste sem limite é um assistente que chateia, e no
 * WhatsApp isso não custa um cliente: custa o NÚMERO. Um número banido cala a
 * plataforma inteira, e não se recupera pedindo com jeito.
 *
 * Por isso o limite está aqui em cima, em horas, e não espalhado por três
 * funções. Ao fim da escada a conversa passa para a mesa do admin com a
 * etiqueta de quem não responde — que é a única coisa honesta a fazer a seguir
 * a três tentativas.
 * ────────────────────────────────────────────────────────────────────────────
 */

/** Espécies de aviso que admitem lembrete, e de quantas em quantas horas. */
export const ESCADA_DOS_LEMBRETES: Record<string, number[]> = {
  /*
   * PROPOSTA NA MESA: 12 h, depois um dia, depois dois. Três toques.
   *
   * A escada tinha [24, 48, 72] e era uma ficção: a proposta morria às 48 h, o
   * assistente deixava de a ver como novidade, e o segundo toque só chegaria às
   * 72 h — quando já não havia proposta nenhuma sobre que insistir. Saía UM
   * lembrete, e os outros dois eram um número escrito num ficheiro. Encurtou-se
   * para [12, 24] para caber dentro da vida da proposta.
   *
   * DESDE 20-09-2026 a proposta não morre (ver `AS_PROPOSTAS_EXPIRAM`), e o
   * terceiro toque volta a caber — 12 h, 36 h, 84 h. O primeiro continua a ser
   * cedo porque há um profissional à espera, e o último é a fronteira: ao fim
   * dele a conversa passa para a mesa do admin com a etiqueta de quem não
   * responde. O que já não acontece é o silêncio ser a saída — antes, quem não
   * respondesse deixava a proposta expirar; agora ela fica lá, e alguém tem de
   * lhe pegar.
   */
  proposta_nova: [12, 24, 48],
  /*
   * A ACEITAÇÃO DO PROFISSIONAL não expira: `aguarda_contratacao` fica à
   * espera do cliente o tempo que for preciso. Aqui os três toques do plano
   * cabem mesmo — e é o caso que mais interessa, porque há um profissional do
   * outro lado a contar com o trabalho.
   */
  pro_aceitou: [24, 48, 72],
  // Trabalho feito por confirmar: dois toques. Aos 7 dias liberta-se sozinho,
  // e esse caminho já existe — insistir mais do que isso não muda nada.
  trabalho_feito: [24, 48],
  // Recolha a meio, parada: 6 h e depois um dia. Depois arruma-se a conversa.
  recolha_parada: [6, 24],
};

export const TOQUES_NO_MAXIMO = 3;

/**
 * Quantos profissionais se avisam por passagem do assistente.
 *
 * ESTE NÚMERO É O TRAVÃO, e não está aqui por arrumação. Um pedido chega a
 * sete, oito, nove profissionais de uma vez; a distribuição enfileira-os todos
 * no mesmo instante. Se saíssem todos juntos, eram oito PRIMEIROS CONTACTOS do
 * mesmo número no mesmo segundo — o padrão de envio em massa que faz a Meta
 * banir um número. E não custa um cliente: custa o número, e com ele a
 * recolha, as propostas e os fechos.
 *
 * Quatro de dez em dez minutos espalha os oito por vinte minutos. É mais lento
 * do que o ideal para quem espera trabalho — e é a troca aceite, porque o
 * email e o aviso no telemóvel já saíram no instante, sem tecto nenhum. Este é
 * o terceiro toque, não o primeiro.
 */
export const AVISOS_AO_PROFISSIONAL_POR_PASSAGEM = 4;

/**
 * Lembretes do trabalho de hoje, por passagem.
 *
 * Mais do que os avisos de pedido novo, porque não são primeiros contactos:
 * vão a profissionais com quem a CLYON já fala, sobre um trabalho que é deles.
 * Mas continua a haver um tecto — uma manhã com vinte trabalhos não sai toda
 * no mesmo segundo das 7h.
 */
export const LEMBRETES_POR_PASSAGEM = 8;

/** As horas em que o assistente não fala. Um lembrete às 3 da manhã perde tudo. */
export const HORA_A_QUE_ACORDA = JANELA_DE_CONTACTO.abre;
export const HORA_A_QUE_ADORMECE = JANELA_DE_CONTACTO.fecha;

/**
 * Pode falar agora?
 *
 * Lê a hora de Lisboa e não a do servidor: a Vercel corre em UTC, e em Agosto
 * isso são duas horas de diferença — um lembrete das 22 h de Lisboa passaria
 * pelo guarda por o servidor achar que eram 21.
 */
export function horaDeFalar(agora: Date): boolean {
  const escrita = agora.toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    hour: "2-digit",
    hour12: false,
  });
  const h = Number(escrita.replace(/\D/g, ""));
  if (!Number.isFinite(h)) return false;
  return h >= HORA_A_QUE_ACORDA && h < HORA_A_QUE_ADORMECE;
}

/**
 * E AO CLIENTE — d186 (01-12-2026): a mesma hora, de segunda a sábado. Ao
 * domingo o assistente não escreve sozinho ao cliente (os avisos aos
 * parceiros continuam com `horaDeFalar`).
 */
export function horaDeFalarAoCliente(agora: Date): boolean {
  return horaDeFalar(agora) && !eDomingoEmLisboa(agora);
}

/**
 * Está na hora do toque seguinte?
 *
 * `toques` é quantos já saíram (o próprio aviso conta como o primeiro contacto
 * mas NÃO como toque). `desde` é o instante do último — o aviso, ou o último
 * lembrete.
 */
export function horasAteAoToqueSeguinte(especie: string, toques: number): number | null {
  const escada = ESCADA_DOS_LEMBRETES[especie];
  if (!escada) return null;
  if (toques >= escada.length || toques >= TOQUES_NO_MAXIMO) return null;
  return escada[toques];
}

export function deveTocar(
  especie: string,
  toques: number,
  desde: Date,
  agora: Date,
): boolean {
  const horas = horasAteAoToqueSeguinte(especie, toques);
  if (horas == null) return false;
  if (!horaDeFalar(agora)) return false;
  return (agora.getTime() - desde.getTime()) / 3600_000 >= horas;
}

/** Já se insistiu tudo o que havia a insistir — passa para a mesa do admin. */
export function esgotou(especie: string, toques: number): boolean {
  return horasAteAoToqueSeguinte(especie, toques) == null;
}
import { JANELA_DE_CONTACTO, eDomingoEmLisboa } from "./janela-de-contacto";

