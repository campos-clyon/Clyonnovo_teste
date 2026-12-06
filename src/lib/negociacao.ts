/**
 * A negociação entre o cliente e um profissional.
 *
 * **Só valores. Sem caixa de texto, sem mensagens.** É a decisão mais
 * importante deste ficheiro e não é estética: mensagens livres são onde se
 * combina pagamento por fora, se trocam contactos e a plataforma deixa de ver
 * o negócio que devia estar a intermediar.
 *
 * Uma negociação existe por **par (pedido, profissional)**. O mesmo pedido
 * pode ter várias a decorrer ao mesmo tempo, e é isso que obriga ao aperto de
 * mão duplo — ver `AGUARDA_CONTRATACAO` mais abaixo.
 *
 * As regras, por ordem de quanto custam se estiverem erradas:
 *
 * 1. **Alternam.** Enquanto uma proposta está pendente, quem a fez não pode
 *    fazer outra. Sem isto, um lado enterrava o outro em propostas e a
 *    "negociação" passava a ser quem escreve mais depressa.
 *
 * 2. **Cinco de cada lado.** Esgotadas, resta aceitar ou desistir.
 *
 * 3. **Expirar não gasta chance de quem propôs.** Se gastasse, bastava ao
 *    outro lado ficar calado para ganhar a negociação — e o silêncio passava a
 *    ser a melhor jogada.
 *
 * 4. **O profissional aceitar não fecha nada.** Vários podem estar a negociar
 *    o mesmo pedido; sem o segundo passo, o primeiro a aceitar ficava com o
 *    trabalho sem o cliente ter escolhido quem lhe entra em casa. Quando o
 *    cliente aceita, fecha — porque a escolha é dele e já a fez.
 */

import type { DiaDoParceiro } from "./dias-da-proposta";

/**
 * Quantas propostas cada lado tem.
 *
 * Sete desde 12-09-2026, e eram cinco. "Normalmente os pedidos têm direito a 5
 * propostas; vamos aumentar para 7 — ao fazer isso temos que mudar tudo no
 * site, inclusive nos termos, para as informações serem coerentes."
 *
 * A última frase é a que interessa a quem mexer nisto outra vez: o número
 * estava escrito À MÃO, por extenso, em cinco ecrãs e nos termos. Mudar a
 * constante deixava o site a prometer «cinco propostas» a quem já tinha sete —
 * e os termos são um contrato, não um texto de apoio. Nenhuma dessas frases
 * volta a ter o número escrito: todas o vão buscar aqui, por extenso, a
 * `MAX_PROPOSTAS_POR_EXTENSO`.
 */
export const MAX_PROPOSTAS_POR_LADO = 7;

/**
 * O mesmo número em palavras, para as frases que o contam.
 *
 * Deriva da constante e não pode divergir dela — era exactamente isso que
 * acontecia quando cada ecrã escrevia «cinco» à mão.
 */
const POR_EXTENSO: Record<number, string> = {
  1: "uma",
  2: "duas",
  3: "três",
  4: "quatro",
  5: "cinco",
  6: "seis",
  7: "sete",
  8: "oito",
  9: "nove",
  10: "dez",
};
export const MAX_PROPOSTAS_POR_EXTENSO =
  POR_EXTENSO[MAX_PROPOSTAS_POR_LADO] ?? String(MAX_PROPOSTAS_POR_LADO);
export const PRAZO_DA_PROPOSTA_HORAS = 48;
/** Quando avisar que está prestes a expirar. */
export const AVISO_ANTES_DE_EXPIRAR_HORAS = 12;

/**
 * AS PROPOSTAS DEIXARAM DE MORRER SOZINHAS — 20-09-2026.
 *
 * "Remova o tempo, já que os pedidos vão ser apagados em 60 dias."
 *
 * O prazo de 48 horas existia para uma coisa: impedir que uma proposta ficasse
 * viva para sempre. Mas já há quem trate disso — a purga apaga o pedido ao fim
 * de 60 dias, e com ele a negociação inteira. O prazo era uma segunda regra
 * para o mesmo problema, e a mais curta das duas estava a fazer mal:
 *
 *   o #320 tinha três profissionais com valores em cima da mesa — 322 €, 350 €
 *   e 329 € — e dois deles já não se podiam aceitar. O cliente demorou quatro
 *   dias a decidir, como as pessoas demoram, e a plataforma respondeu-lhe que
 *   as propostas tinham caducado. Ninguém desistiu do negócio: foi o relógio.
 *
 * O QUE ISTO CUSTA, e fica escrito porque é real: um valor de há 50 dias passa
 * a poder ser aceite com um toque, e o profissional pode já não o querer. A
 * defesa continua a existir e é a que sempre valeu — quem fecha é uma pessoa
 * da CLYON, com o profissional do outro lado do telefone.
 *
 * A MECÂNICA FICA TODA DE PÉ, atrás desta constante: `estaExpirada`,
 * `expiraEm`, os avisos, o distintivo na mesa. Voltar atrás é pôr `true` aqui.
 * O que NÃO volta sozinho são os textos — as frases que prometiam «48 horas
 * para responder» foram reescritas, e teriam de ser escritas outra vez.
 */
export const AS_PROPOSTAS_EXPIRAM = false;

export type Lado = "cliente" | "profissional";

export type EstadoDaProposta = "pendente" | "aceite" | "recusada" | "expirada";

export type Proposta = {
  por: Lado;
  valor: number;
  criadaEm: Date | string;
  estado: EstadoDaProposta;
  /**
   * d241 (06-12-2026): os dias em que o parceiro pode ir, ditos ao propor (ou
   * ao aceitar o valor do cliente). Facultativo; vale a entrada mais recente
   * que o traz. Ver `dias-da-proposta.ts`.
   */
  diasDoParceiro?: DiaDoParceiro[];
};

export type EstadoDaNegociacao =
  | "aberta"
  /** O profissional aceitou. Falta o cliente carregar em "Contratar". */
  | "aguarda_contratacao"
  | "acordada"
  | "desistida"
  | "morta";

export type Negociacao = {
  propostas: Proposta[];
  estado: EstadoDaNegociacao;
  /** O valor fechado, quando há. */
  valorAcordado?: number | null;
};

export type Accao =
  | "propor"
  | "aceitar"
  | "desistir"
  /** Só do cliente, e só depois de o profissional ter aceitado. */
  | "contratar";

function comoData(d: Date | string): Date {
  return d instanceof Date ? d : new Date(d);
}

export function expiraEm(proposta: Proposta): Date {
  return new Date(comoData(proposta.criadaEm).getTime() + PRAZO_DA_PROPOSTA_HORAS * 3600_000);
}

export function estaExpirada(proposta: Proposta, agora: Date): boolean {
  // Ver `AS_PROPOSTAS_EXPIRAM`. Com o prazo desligado, uma proposta pendente
  // fica pendente — quem lhe põe fim é uma resposta, ou a purga dos 60 dias.
  if (!AS_PROPOSTAS_EXPIRAM) return false;
  return proposta.estado === "pendente" && expiraEm(proposta).getTime() <= agora.getTime();
}

/** Faltam quantas horas — negativo se já passou. Para o aviso. */
export function horasAteExpirar(proposta: Proposta, agora: Date): number {
  return (expiraEm(proposta).getTime() - agora.getTime()) / 3600_000;
}

export function estaPrestesAExpirar(proposta: Proposta, agora: Date): boolean {
  // Sem prazo não há véspera de prazo: não se avisa ninguém de nada.
  if (!AS_PROPOSTAS_EXPIRAM) return false;
  if (proposta.estado !== "pendente") return false;
  const h = horasAteExpirar(proposta, agora);
  return h > 0 && h <= AVISO_ANTES_DE_EXPIRAR_HORAS;
}

/**
 * A proposta que está em cima da mesa, se houver.
 *
 * Desde 20-09-2026 o tempo não lhe mexe: uma proposta pendente fica pendente
 * até alguém responder, ou até a purga apagar o pedido aos 60 dias. Ver
 * `AS_PROPOSTAS_EXPIRAM`.
 *
 * Se o prazo voltar, volta a valer aqui a razão pela qual a conta é feita neste
 * sítio e não lida da base: uma proposta cujo prazo passou não conta como
 * pendente, mesmo que ninguém tenha corrido o processo que a marca como
 * expirada. Depender de uma tarefa agendada para dizer a verdade sobre o estado
 * dava respostas diferentes conforme a tarefa tivesse corrido ou não.
 */
export function propostaPendente(n: Negociacao, agora: Date): Proposta | null {
  for (let i = n.propostas.length - 1; i >= 0; i--) {
    const p = n.propostas[i];
    if (p.estado === "pendente") return estaExpirada(p, agora) ? null : p;
  }
  return null;
}

/** A última proposta que ficou em cima da mesa, expirada ou não. */
export function ultimaProposta(n: Negociacao): Proposta | null {
  return n.propostas.length > 0 ? n.propostas[n.propostas.length - 1] : null;
}

/**
 * Quantas propostas um lado já gastou.
 *
 * As expiradas não contam — regra 3. Contam-se as que tiveram resposta
 * (recusadas, aceites) e a que está viva.
 */
export function propostasUsadas(n: Negociacao, lado: Lado, agora: Date): number {
  return n.propostas.filter(
    (p) => p.por === lado && p.estado !== "expirada" && !estaExpirada(p, agora),
  ).length;
}

export function propostasRestantes(n: Negociacao, lado: Lado, agora: Date): number {
  return Math.max(0, MAX_PROPOSTAS_POR_LADO - propostasUsadas(n, lado, agora));
}

/**
 * O que este lado pode fazer agora.
 *
 * É a única fonte de verdade sobre isso: os ecrãs desenham o que esta função
 * devolver, e a API recusa o que ela não devolver. Duas listas — uma para
 * mostrar botões, outra para validar — era garantir que um dia divergiam.
 */
export function accoesDisponiveis(n: Negociacao, lado: Lado, agora: Date): Accao[] {
  if (n.estado === "acordada" || n.estado === "desistida" || n.estado === "morta") return [];

  // O profissional aceitou e a bola está do lado do cliente. Mais ninguém faz
  // nada até ele decidir.
  if (n.estado === "aguarda_contratacao") {
    return lado === "cliente" ? ["contratar", "desistir"] : ["desistir"];
  }

  // A primeira palavra é do profissional. Enquanto a mesa está vazia, o
  // cliente só pode desistir — a proposta que ele responde é a do pro.
  if (n.propostas.length === 0 && lado === "cliente") return ["desistir"];

  const pendente = propostaPendente(n, agora);
  const restantes = propostasRestantes(n, lado, agora);
  const accoes: Accao[] = [];

  // Há proposta do outro lado em cima da mesa: pode aceitá-la.
  if (pendente && pendente.por !== lado) accoes.push("aceitar");

  // Só propõe quem não tem proposta sua pendente e ainda tem chances.
  const temPropostaSuaPendente = pendente?.por === lado;
  if (!temPropostaSuaPendente && restantes > 0) accoes.push("propor");

  accoes.push("desistir");
  return accoes;
}

export function podeFazer(n: Negociacao, lado: Lado, accao: Accao, agora: Date): boolean {
  return accoesDisponiveis(n, lado, agora).includes(accao);
}

/**
 * O CLIENTE VÊ ESTA NEGOCIAÇÃO?
 *
 * "Não quero que apareçam todos os profissionais para os clientes, apenas os
 * que fizeram propostas." — 12-09-2026, a olhar para seis cartões com nome,
 * avaliações e «à espera da proposta dele» em cada um.
 *
 * Um pedido vai a todos os profissionais elegíveis da zona, e cada um deles
 * abre uma negociação no instante em que o recebe — mesmo que nunca lhe toque.
 * Mostrá-las todas fazia três coisas más ao mesmo tempo:
 *
 *   · enchia o ecrã de gente que não disse nada, e enterrava quem disse;
 *   · dava a entender que seis pessoas estavam a trabalhar no pedido dele
 *     quando podiam estar zero — e a decepção chega quando nenhuma responde;
 *   · dizia ao cliente A QUEM o pedido foi parar, que é informação nossa e dos
 *     profissionais, não dele.
 *
 * A regra vive aqui porque há DOIS caminhos até esta lista — o link do email e
 * a conta — e uma regra escrita duas vezes acaba com dois comportamentos. Na
 * página do link ela corre no servidor, e por isso os nomes dos outros nem
 * chegam a sair daqui.
 *
 * Um acordo vê-se sempre. Depois de fechado, o que interessa é com quem — e
 * essa negociação já não está à espera de proposta nenhuma.
 */
export function oClienteVeEsta(n: {
  estado: string;
  propostas: Proposta[];
}): boolean {
  if (n.estado === "acordada" || n.estado === "aguarda_contratacao") return true;
  return n.propostas.some((p) => p.por === "profissional");
}

export type ResultadoDaAccao =
  | { ok: true; negociacao: Negociacao }
  | { ok: false; erro: string };

/** Marca como expiradas as propostas cujo prazo passou. */
function comExpiradasMarcadas(n: Negociacao, agora: Date): Negociacao {
  return {
    ...n,
    propostas: n.propostas.map((p) =>
      estaExpirada(p, agora) ? { ...p, estado: "expirada" as const } : p,
    ),
  };
}

export function propor(
  n: Negociacao,
  lado: Lado,
  valor: number,
  agora: Date,
): ResultadoDaAccao {
  if (!Number.isFinite(valor) || valor <= 0) {
    return { ok: false, erro: "Indique um valor." };
  }
  if (!podeFazer(n, lado, "propor", agora)) {
    /*
     * PORQUE NÃO — dito como é, e não como calha.
     *
     * Havia duas frases para três situações, e a que sobrava mentia. Um
     * pedido em que o profissional JÁ ACEITOU respondia "já tem uma proposta
     * à espera de resposta" a quem tentava contrapropor — o que não era
     * verdade, não explicava nada, e deixava quem lá estava a pensar que o
     * site tinha avariado. Aconteceu a sério: o valor de partida saiu alto,
     * o profissional aceitou-o, e do outro lado o cliente só tinha 30 €.
     *
     * Uma mensagem de recusa tem duas obrigações: dizer o que se passa, e
     * dizer por onde se sai.
     */
    if (n.estado === "aguarda_contratacao") {
      const aceite = [...n.propostas].reverse().find((p) => p.estado === "aceite");
      const quanto = aceite ? `${aceite.valor.toFixed(2).replace(".", ",")} €` : "o valor proposto";
      return {
        ok: false,
        erro:
          `O parceiro já aceitou ${quanto} — a partir daqui só falta fechar. ` +
          `Para mudar o valor tem de desistir desta negociação e voltar a enviar o ` +
          `pedido com o valor de partida certo.`,
      };
    }
    if (n.estado === "acordada") {
      return { ok: false, erro: "Este trabalho já está fechado." };
    }
    if (n.estado === "desistida" || n.estado === "morta") {
      return { ok: false, erro: "Esta negociação terminou." };
    }
    if (n.propostas.length === 0 && lado === "cliente") {
      return {
        ok: false,
        erro: "O parceiro propõe primeiro — espere pela proposta dele para responder.",
      };
    }
    const restantes = propostasRestantes(n, lado, agora);
    return {
      ok: false,
      erro:
        restantes === 0
          ? `Gastou as ${MAX_PROPOSTAS_POR_EXTENSO} propostas. Só pode aceitar ou desistir.`
          : "Já tem uma proposta à espera de resposta — espere que o outro lado responda.",
    };
  }

  const base = comExpiradasMarcadas(n, agora);
  // Propor é recusar o que estava em cima da mesa. Fazer as duas coisas em
  // passos separados deixava um instante em que havia duas pendentes.
  const propostas = base.propostas.map((p) =>
    p.estado === "pendente" ? { ...p, estado: "recusada" as const } : p,
  );

  return {
    ok: true,
    negociacao: {
      ...base,
      estado: "aberta",
      propostas: [
        ...propostas,
        { por: lado, valor: Math.round(valor * 100) / 100, criadaEm: agora, estado: "pendente" },
      ],
    },
  };
}

/**
 * Porque é que não dá para aceitar — na linguagem de quem está a olhar.
 *
 * Quase sempre a resposta não é «não há proposta»: é «o outro lado respondeu
 * antes de si». Um ecrã aberto há dez minutos não sabe disso, e quem carrega
 * no botão merece saber o que mudou e não que o botão é mentira.
 */
function porqueNaoPodeAceitar(n: Negociacao): string {
  if (n.estado === "acordada") {
    return "Este trabalho já ficou fechado — o cliente respondeu entretanto.";
  }
  if (n.estado === "aguarda_contratacao") {
    return "Já aceitou este valor. Falta só o cliente confirmar que o contrata.";
  }
  if (n.estado === "desistida" || n.estado === "morta") {
    return "Esta negociação já terminou.";
  }
  return "Não há proposta para aceitar.";
}

/**
 * Aceitar a proposta do outro lado.
 *
 * O cliente aceitar fecha; o profissional aceitar não. A assimetria é a regra
 * 4 — vários profissionais podem estar a negociar o mesmo pedido, e o cliente
 * tem de escolher quem lhe entra em casa.
 */
export function aceitar(n: Negociacao, lado: Lado, agora: Date): ResultadoDaAccao {
  if (!podeFazer(n, lado, "aceitar", agora)) {
    /*
     * O PORQUÊ, E NÃO SÓ O NÃO — 18-09-2026.
     *
     * O profissional tinha o ecrã aberto com «Aceitar 350,00 €» à frente,
     * carregou, e leu «Não há proposta para aceitar». Os dois na mesma
     * imagem: um botão a oferecer e uma frase a dizer que não existe.
     *
     * A frase não estava errada — `accoesDisponiveis` devolve lista vazia
     * assim que a negociação fecha — mas respondia à pergunta errada. O que
     * tinha acontecido é que o CLIENTE já tinha respondido entretanto, e a
     * página dele era de antes disso. Dizer-lho por extenso transforma um
     * ecrã avariado numa notícia: o trabalho ficou fechado.
     */
    return { ok: false, erro: porqueNaoPodeAceitar(n) };
  }

  const pendente = propostaPendente(n, agora)!;
  const base = comExpiradasMarcadas(n, agora);
  const propostas = base.propostas.map((p) =>
    p.estado === "pendente" ? { ...p, estado: "aceite" as const } : p,
  );

  return {
    ok: true,
    negociacao: {
      ...base,
      propostas,
      valorAcordado: pendente.valor,
      estado: lado === "cliente" ? "acordada" : "aguarda_contratacao",
    },
  };
}

/** O cliente escolhe este profissional. É aqui que o trabalho fica fechado. */
export function contratar(n: Negociacao, agora: Date): ResultadoDaAccao {
  if (!podeFazer(n, "cliente", "contratar", agora)) {
    return { ok: false, erro: "Não há nada para contratar." };
  }
  return { ok: true, negociacao: { ...n, estado: "acordada" } };
}

export function desistir(n: Negociacao, lado: Lado, agora: Date): ResultadoDaAccao {
  if (!podeFazer(n, lado, "desistir", agora)) {
    return { ok: false, erro: "Esta negociação já terminou." };
  }
  const base = comExpiradasMarcadas(n, agora);
  return { ok: true, negociacao: { ...base, estado: "desistida" } };
}

/**
 * Chegou-se ao fim sem acordo possível?
 *
 * Os dois lados sem propostas e nada em cima da mesa: resta aceitar a última,
 * e se ninguém aceitar, o pedido morre.
 */
export function semSaida(n: Negociacao, agora: Date): boolean {
  if (n.estado !== "aberta") return false;
  return (
    propostasRestantes(n, "cliente", agora) === 0 &&
    propostasRestantes(n, "profissional", agora) === 0 &&
    propostaPendente(n, agora) === null
  );
}

/**
 * Uma negociação nova: a mesa VAZIA. O profissional propõe primeiro.
 *
 * Abria com o valor do cliente já em cima da mesa, como proposta dele. Com a
 * sugestão CLYON calculada para cada profissional, isso passou a ser um
 * erro: o histórico dizia «O cliente propôs 330 €» sobre uma coisa que o
 * cliente não fez, e o profissional via um valor a aceitar em vez de fazer a
 * conta dele. "Não será o cliente a propor pela primeira vez, e sim o pro."
 *
 * As negociações antigas, com a abertura do cliente gravada, continuam a
 * funcionar — o motor nunca dependeu de a primeira proposta ser de alguém.
 */
export function negociacaoNova(agora: Date): Negociacao {
  void agora; // a data fica na primeira proposta, que agora é do profissional
  return { estado: "aberta", valorAcordado: null, propostas: [] };
}
