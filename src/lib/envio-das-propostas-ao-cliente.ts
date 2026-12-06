import { diaEmLisboa, pecasEmLisboa, somarDiasAoDia } from "./hora-de-lisboa";
import { TAXA_IVA } from "./taxas-plataforma";
import { MINUTOS_ATE_A_PRIMEIRA_MENSAGEM } from "./propostas-curtas";
import { MINUTOS_ATE_A_EDICAO_SAIR, MINUTOS_PARA_PEDIR_A_EDICAO } from "./proposta-que-chega-depois";

export { MINUTOS_PARA_PEDIR_A_EDICAO };
import {
  aHoraDoDia,
  diaEHoraCurtos,
  HORA_DO_QUE_FICOU_PARA_DEPOIS,
  HORAS_DA_CONVERSA_VIVA,
  momentoDeSaidaDasPropostas,
} from "./janela-das-mensagens-automaticas";

/**
 * AS PROPOSTAS VÃO AO CLIENTE SOZINHAS — d88 passo 3 (CEO e dono, 23-11-2026).
 *
 * Até aqui as propostas dos parceiros ficavam em «Propostas de parceiros por
 * enviar ao cliente» (`do-nosso-lado.ts`) até alguém da equipa carregar em
 * «Enviar orçamento» ou «Enviar pela CLYON». Agora, num pedido em negociação
 * com propostas por enviar (a mesma conta da Mesa, `propostasPorEnviarDoPedido`):
 *
 *   · (d6, 23-11-2026) assim que chega a 1.ª proposta — a regra de antes, 3
 *     propostas ou 3 horas depois da 1.ª, fica para as que chegaram antes dela —, a
 *     Vitória envia ao cliente o orçamento pelo caminho do «Enviar pela CLYON»
 *     (`enviarTextoManualWhatsApp`, `marcarOrcamentoEnviado`). A partir daí
 *     correm a validade (d62) e o seguimento (d83);
 *   · das 9h às 20h de Lisboa; o que cai fora sai às 9h;
 *   · um parceiro que mudou a proposta há menos de 10 min: espera-se.
 *
 * Ficam com uma pessoa (e o cartão da Mesa diz porquê): a melhor proposta acima
 * de 500 € com IVA; os Trabalhos CLYON e o valor único; as mudanças à hora (a
 * folha); a conversa com uma pessoa (d73); o cliente noutra língua sem
 * tradução; um pedido com queixa; sem telemóvel ou com o número bloqueado; o
 * «não contactar» (d93).
 *
 * O interruptor «Enviar as propostas ao cliente» (Configs, só o administrador)
 * nasce LIGADO (o dono pediu); desligado, a Mesa diz «enviaria a …».
 *
 * d114 (25-11-2026) — POUCAS MENSAGENS, CURTAS. Esta é a única rotina que diz
 * as propostas ao cliente sozinha (a proposta nova e o «o parceiro aceitou»
 * deixaram de sair uma a uma — `propostas-curtas.ts`); a 1.ª mensagem sai 1 h
 * depois da 1.ª proposta, ou logo que chega a 2.ª (ou que um parceiro aceita o
 * valor que o cliente propôs), o que vier primeiro; depois de aceitar (um
 * parceiro contratado), nada mais; os pormenores vão na confirmação depois de
 * aceitar.
 *
 * d123 (25-11-2026, CEO e dono) — AS PROPOSTAS NOVAS NÃO ESPERAM PELO DIA
 * SEGUINTE. Substitui a «uma por dia» da d114:
 *
 *   · uma proposta NOVA depois da 1.ª mensagem sai sozinha, numa mensagem
 *     curta só com ela (nunca a lista toda outra vez), pelo menos 2 h depois
 *     da última mensagem de propostas a este cliente (as que chegarem
 *     entretanto vão juntas numa só), no máximo 3 por dia; os 10 min depois de
 *     um parceiro mudar o valor continuam;
 *   · as outras rotinas (o «pedir o que falta», a validade, o seguimento) já
 *     não atrasam as propostas para o dia seguinte; o «não contactar» (d93)
 *     continua a calar tudo;
 *   · o orçamento mandado à mão pela equipa conta como a última mensagem (as
 *     2 h contam dele), e o que chegar depois sai sozinho como proposta nova;
 *   · a conversa entregue a uma pessoa pela Vitória há mais de 2 h, sem
 *     ninguém da equipa a responder, já não prende as propostas: saem, e a
 *     conversa continua com a equipa (`aEntregaPrendeAsPropostas`);
 *   · os textos variam (`mensagemDasPropostasVariada`, 5 maneiras por tipo).
 *
 * d240 (06-12-2026, CEO e dono — o plano de conversão, R2 e R3) — AS
 * PROPOSTAS MAIS CEDO, E MENOS MENSAGENS DEPOIS:
 *
 *   · R2: a 1.ª mensagem sai 30 min depois da 1.ª proposta, ou logo que chega
 *     a 2.ª (ou um parceiro aceita o valor do cliente) — era 1 h. Uma proposta
 *     SOZINHA acima do topo da estimativa do simulador espera pela 2.ª até 1 h
 *     depois de chegar (`propostaAltaSozinha`): o cliente não vê primeiro uma
 *     proposta isolada e cara. Sempre das 9h às 20h (e ao domingo só com a
 *     conversa viva, d234);
 *   · R3: depois da 1.ª mensagem, as propostas que chegam juntam-se num
 *     RESUMO — no máximo uma mensagem por dia (era 3), nunca antes das 11h
 *     (`HORA_DO_RESUMO_DAS_PROPOSTAS`), só com as que ele ainda não ouviu
 *     (d114/d208: nunca se repete uma proposta já mostrada). Não sai no dia em
 *     que já lhe saiu outra mensagem automática (o seguimento, a validade…),
 *     nem no dia em que ele disse «vou ver», «estou a comparar», «digo
 *     depois». A edição da mensagem que acabou de sair (d208) não é outra
 *     mensagem, e continua.
 *
 * PURO: as regras, o relógio e os textos. A base está em
 * `envio-das-propostas-ao-cliente-na-base.ts`.
 */

export const NOME_DO_INTERRUPTOR_DAS_PROPOSTAS = "Enviar as propostas ao cliente";

/**
 * A 1.ª MENSAGEM (d114): 1 h depois da 1.ª proposta, ou quando chega a 2.ª (ou
 * um parceiro aceita o valor do cliente). Antes (d6, 23-11) era logo à 1.ª; e
 * antes disso, 3 propostas ou 3 h.
 */
export { MINUTOS_ATE_A_PRIMEIRA_MENSAGEM } from "./propostas-curtas";
/** Acima disto (com IVA) na melhor proposta, fica com uma pessoa. */
export const LIMITE_DA_MELHOR_COM_IVA = 500;
/** Um parceiro mudou a proposta há menos disto: espera-se. */
export const MINUTOS_DEPOIS_DE_MUDAR = 10;
/** d123: entre duas mensagens de propostas ao mesmo cliente, pelo menos isto. */
export const MINUTOS_ENTRE_MENSAGENS_DAS_PROPOSTAS = 120;
/**
 * No máximo isto de mensagens de propostas por dia (de Lisboa) a um pedido —
 * d240 (R3): UMA (era 3, d123). A edição (d208) e a junta das presas (d225)
 * não contam: não são outra mensagem.
 */
export const MAXIMO_DE_MENSAGENS_DAS_PROPOSTAS_POR_DIA = 1;
/** d240 (R2): uma proposta sozinha acima da estimativa do simulador espera pela 2.ª até isto depois de chegar. */
export const MINUTOS_DA_PROPOSTA_ALTA_SOZINHA = 60;
/** d240 (R3): o resumo das propostas que chegam depois da 1.ª mensagem nunca sai antes desta hora (Lisboa). */
export const HORA_DO_RESUMO_DAS_PROPOSTAS = 11;

/**
 * d240 (R2): A PROPOSTA ESTÁ SOZINHA E ACIMA DA ESTIMATIVA? Pura. Só antes da
 * 1.ª mensagem, com uma proposta (sem 2.ª, sem aceitação) e com o topo da
 * estimativa do simulador (com IVA) conhecido. Sem estimativa, não.
 */
export function propostaAltaSozinha(
  p: Pick<PedidoParaOEnvio, "ultimoEnvioEm" | "segundaEm" | "aceitouEm" | "melhorComIva" | "topoDaEstimativaComIva">,
): boolean {
  if (p.ultimoEnvioEm || p.segundaEm || p.aceitouEm) return false;
  const topo = p.topoDaEstimativaComIva;
  if (topo == null || !Number.isFinite(topo) || topo <= 0) return false;
  return p.melhorComIva != null && p.melhorComIva > topo + 0.005;
}

/**
 * d240 (R2): O TOPO DA ESTIMATIVA DO SIMULADOR, COM IVA — pura. A faixa do
 * motor (`estimateMaxWithVat`, ou o sem IVA com o IVA), guardada no
 * `estimateJson`; sem faixa, a estimativa com IVA + 10 % (a folga com que o
 * motor faz a faixa quando não tem grelha). Sem estimativa nenhuma, null.
 */
export function topoDaEstimativa(e: {
  maxComIva?: number | string | null;
  maxSemIva?: number | string | null;
  estimativaComIva?: number | null;
}): number | null {
  const n = (v: unknown) => {
    const x = typeof v === "number" ? v : v == null || v === "" ? Number.NaN : Number(String(v).replace(",", "."));
    return Number.isFinite(x) && x > 0 ? x : null;
  };
  const max = n(e.maxComIva) ?? (n(e.maxSemIva) != null ? Math.round(n(e.maxSemIva)! * (1 + TAXA_IVA) * 100) / 100 : null);
  if (max != null) return max;
  const est = n(e.estimativaComIva);
  return est != null ? Math.round(est * 1.1 * 100) / 100 : null;
}
/** d123: uma conversa entregue pela Vitória há mais disto, sem resposta da equipa, já não prende as propostas. */
export const HORAS_DA_ENTREGA_SEM_RESPOSTA = 2;

export type MotivoComUmaPessoa =
  | "trabalho_clyon"
  | "valor_unico"
  | "a_hora"
  | "com_uma_pessoa"
  | "queixa"
  | "noutra_lingua"
  | "acima_de_500"
  | "sem_telemovel"
  | "bloqueado"
  | "nao_contactar"
  | "ditas_por_ler";

export const MOTIVOS_COM_UMA_PESSOA: Record<MotivoComUmaPessoa, string> = {
  trabalho_clyon: "é um Trabalho CLYON (valor fixo)",
  valor_unico: "tem o valor único da equipa",
  a_hora: "mudança à hora (a folha do dia)",
  com_uma_pessoa: "a conversa está com uma pessoa da equipa",
  queixa: "o cliente fez uma queixa",
  noutra_lingua: "cliente noutra língua, sem tradução fixa",
  acima_de_500: `a melhor proposta passa dos ${LIMITE_DA_MELHOR_COM_IVA} € com IVA`,
  sem_telemovel: "sem telemóvel para o WhatsApp",
  bloqueado: "o número está bloqueado",
  nao_contactar: "o cliente pediu para não ser contactado",
  ditas_por_ler: "não li o que o cliente já ouviu (a base falhou) — tenta outra vez na volta seguinte",
};

/**
 * A PROPOSTA JÁ FOI DITA AO CLIENTE? — pura (d123, o #672). A chave de uma
 * proposta é a negociação e o n.º da proposta nela (`chaveDaProposta`); um
 * pedido recomeçado do zero REPÕE as mesmas negociações, e a 1.ª proposta
 * depois do recomeço tem a mesma chave da 1.ª de antes — que já tinha sido
 * dita. Só conta como dita o registo de DEPOIS da proposta (1 s de folga: a
 * base guarda ao segundo). Sem registo, não; sem hora de um lado ou do outro,
 * sim (o lado que não repete).
 */
export function aPropostaJaFoiDita(ditaEm: number | null | undefined, propostaEm: number | null | undefined): boolean {
  if (ditaEm === undefined) return false;
  if (ditaEm == null || propostaEm == null) return true;
  return ditaEm >= propostaEm - 1000;
}

/**
 * A ENTREGA AINDA PRENDE AS PROPOSTAS? — pura (d123). Prende a que uma pessoa
 * fez (o «Assumir», a resposta à mão), a recente (menos de 2 h), e aquela a que
 * a equipa já respondeu depois (é com ela). Solta a que a Vitória fez há mais
 * de 2 h e ficou sem resposta: as propostas são uma notícia do pedido, e o
 * cliente não fica sem ela. Sem entrega, não prende.
 */
export function aEntregaPrendeAsPropostas(
  e: { quem?: string | null; entregueHaSegundos?: number | null; respostaHaSegundos?: number | null } | null | undefined,
): boolean {
  if (!e) return false;
  /*
   * d234b (06-12-2026, o #734): com a conversa numa pessoa, NADA automático sai
   * — a entrega da Vitória já não se solta ao fim de 2 h sem resposta (a regra
   * da d123 de baixo fica escrita, desligada). Até a pessoa a devolver.
   */
  if (A_ENTREGA_PRENDE_SEMPRE) return true;
  if (e.quem !== "vitoria") return true;
  const ha = typeof e.entregueHaSegundos === "number" && Number.isFinite(e.entregueHaSegundos) ? e.entregueHaSegundos : null;
  if (ha == null || ha < HORAS_DA_ENTREGA_SEM_RESPOSTA * 3600) return true;
  const resposta = e.respostaHaSegundos;
  return typeof resposta === "number" && Number.isFinite(resposta) && resposta <= ha;
}

/** d234b: a entrega a uma pessoa prende as propostas até ser devolvida (sem a folga das 2 h da d123). */
export const A_ENTREGA_PRENDE_SEMPRE = true;

/** O pedido, como o envio automático o vê. */
export type PedidoParaOEnvio = {
  pedidoId: number;
  /** De quantos parceiros são as propostas por enviar. */
  parceiros: number;
  /** A 1.ª proposta por enviar, a 2.ª (se houver), e a última mudança de um parceiro. */
  primeiraEm: Date;
  segundaEm?: Date | null;
  /** Um parceiro aceitou o valor que o cliente propôs (a mais antiga por dizer): a 1.ª mensagem não espera a hora. */
  aceitouEm?: Date | null;
  ultimaMudancaEm: Date;
  /**
   * Nada mais a dizer sobre estas propostas. Desde a d123 o orçamento mandado
   * à mão já não o liga: conta em `ultimoEnvioEm`.
   */
  jaEnviado: boolean;
  /** A última mensagem de propostas a este cliente — da Vitória ou da equipa à mão (d123) —, ou null. */
  ultimoEnvioEm?: Date | null;
  /** d123: quantas mensagens de propostas a Vitória mandou hoje (dia de Lisboa) a este pedido. */
  enviosHoje?: number;
  /**
   * d208: até quando a mensagem de propostas que saiu ainda se edita (14 min
   * depois dela, pela ponte) — a proposta nova entra nela, sem esperar as 2 h
   * nem contar para as 3 por dia. Sem isto, as regras da d123.
   */
  editavelAte?: Date | null;
  /** Quantas propostas o cliente ainda não ouviu (pela rotina, pela passagem ou pela conversa). Sem isto, as por enviar. */
  novas?: number;
  /** Já há um parceiro contratado: depois de aceitar, nada mais sobre propostas. */
  fechado?: boolean;
  trabalhoClyon?: boolean;
  valorUnico?: boolean;
  /** Pelo trabalho todo, por carga ou por hora. */
  base?: string | null;
  comUmaPessoa?: boolean;
  queixa?: boolean;
  linguaSemTraducao?: string | null;
  /** O valor com IVA da melhor proposta (`melhorProposta`, d62), ou null. */
  melhorComIva: number | null;
  temTelemovel: boolean;
  /** d229: sem telemóvel, mas com email no pedido — as propostas seguem por email. */
  temEmail?: boolean;
  bloqueado?: boolean;
  /** d93: o cliente pediu para não ser contactado. */
  naoContactar?: boolean;
  /** d123 (o #672): não se leu o que o cliente já ouviu — não sai, e o cartão diz porquê. */
  ditasPorLer?: boolean;
  /**
   * d234: a última mensagem DO CLIENTE no WhatsApp (recebida, não nossa), ou
   * null. Há menos de 24 h, a conversa está viva e as propostas saem também ao
   * domingo (9h–20h). Sem isto (ou pelo email), a d186: nada ao domingo.
   */
  ultimaMensagemDoClienteEm?: Date | null;
  /** d240 (R2): o topo da estimativa do simulador, com IVA (`topoDaEstimativa`), ou null. */
  topoDaEstimativaComIva?: number | null;
  /** d240 (R3): já lhe saiu hoje outra mensagem automática (o seguimento, a validade…) — o resumo fica para amanhã. */
  outraAutomaticaHoje?: boolean;
  /** d240 (R3): ele disse hoje «vou ver», «estou a comparar», «digo depois» — nada mais hoje. */
  disseQueVaiVerHoje?: boolean;
};

/** PORQUE FICA COM UMA PESSOA — ou null. Pura. */
export function porqueFicaComUmaPessoa(p: PedidoParaOEnvio): MotivoComUmaPessoa | null {
  if (p.ditasPorLer) return "ditas_por_ler";
  if (p.trabalhoClyon) return "trabalho_clyon";
  if (p.valorUnico) return "valor_unico";
  if (String(p.base ?? "").trim() === "hora") return "a_hora";
  if (p.queixa) return "queixa";
  // d229: sem telemóvel e com email, segue pelo email (o segundo caminho); sem os dois, fica com uma pessoa.
  if (!p.temTelemovel && !p.temEmail) return "sem_telemovel";
  if (p.bloqueado) return "bloqueado";
  if (p.naoContactar) return "nao_contactar";
  if (p.comUmaPessoa) return "com_uma_pessoa";
  if (p.linguaSemTraducao) return "noutra_lingua";
  if (p.melhorComIva != null && p.melhorComIva > LIMITE_DA_MELHOR_COM_IVA + 0.005) return "acima_de_500";
  return null;
}

/**
 * A PARTIR DE QUANDO PODE SAIR — pura. A 1.ª mensagem (d114): 1 h depois da
 * 1.ª proposta, ou quando chega a 2.ª, ou quando um parceiro aceitou o valor do
 * cliente — o que vier primeiro. Depois dela (d123): 2 h depois da última
 * mensagem de propostas a este cliente. Nunca antes de 10 min depois da última
 * mudança de um parceiro. A janela (9h–20h) e as 3 por dia vêm depois, em
 * `estadoDoEnvio`.
 */
export function devidoDasPropostas(
  p: Pick<PedidoParaOEnvio, "primeiraEm" | "segundaEm" | "aceitouEm" | "ultimaMudancaEm" | "ultimoEnvioEm" | "editavelAte"> &
    Partial<Pick<PedidoParaOEnvio, "melhorComIva" | "topoDaEstimativaComIva">>,
): Date {
  const depoisDaMudanca = p.ultimaMudancaEm.getTime() + MINUTOS_DEPOIS_DE_MUDAR * 60_000;
  const edicao = dentroDaEdicao(p);
  if (edicao) return edicao;
  let devido: number;
  if (p.ultimoEnvioEm) {
    devido = p.ultimoEnvioEm.getTime() + MINUTOS_ENTRE_MENSAGENS_DAS_PROPOSTAS * 60_000;
  } else {
    // d240 (R2): 30 min; a proposta sozinha acima da estimativa espera pela 2.ª até 1 h.
    const prazo = propostaAltaSozinha({ melhorComIva: null, ...p }) ? MINUTOS_DA_PROPOSTA_ALTA_SOZINHA : MINUTOS_ATE_A_PRIMEIRA_MENSAGEM;
    devido = Math.min(
      p.primeiraEm.getTime() + prazo * 60_000,
      p.segundaEm ? p.segundaEm.getTime() : Number.POSITIVE_INFINITY,
      p.aceitouEm ? p.aceitouEm.getTime() : Number.POSITIVE_INFINITY,
    );
  }
  return new Date(Math.max(devido, depoisDaMudanca));
}

/**
 * d208: A PROPOSTA NOVA DENTRO DA JANELA DA EDIÇÃO — o instante em que a edição
 * pode sair, ou null. A espera dos 10 min depois da mudança mantém-se, mas
 * acaba a tempo de a edição sair (12 min depois da mensagem); uma proposta que
 * já não cabe na janela segue as regras da d123 (a linha curta).
 */
export function dentroDaEdicao(
  p: Pick<PedidoParaOEnvio, "ultimaMudancaEm" | "ultimoEnvioEm" | "editavelAte">,
): Date | null {
  if (!p.ultimoEnvioEm || !p.editavelAte) return null;
  const ate = p.editavelAte.getTime();
  const enviada = p.ultimoEnvioEm.getTime();
  const chegou = p.ultimaMudancaEm.getTime();
  if (!(chegou < ate)) return null;
  const limite = enviada + MINUTOS_ATE_A_EDICAO_SAIR * 60_000;
  const depoisDaMudanca = chegou + MINUTOS_DEPOIS_DE_MUDAR * 60_000;
  return new Date(Math.max(enviada, Math.min(depoisDaMudanca, limite)));
}

export type PorqueEspera =
  | "mudou"
  | "intervalo"
  /** d240: já saiu hoje a mensagem de propostas deste pedido (era «tres_por_dia», d123). */
  | "uma_por_dia"
  /** d240: o resumo das propostas não sai antes das 11h. */
  | "resumo"
  /** d240: ele disse hoje «vou ver» / «estou a comparar». */
  | "vai_ver"
  /** d240: já lhe saiu hoje outra mensagem automática. */
  | "outra_hoje"
  /** d240: a proposta sozinha acima da estimativa espera pela 2.ª (até 1 h). */
  | "alta"
  | "janela"
  | "prazo"
  | "domingo"
  | null;

export type EstadoDoEnvio =
  /** `porque: "ditas"` — a Mesa ainda as conta por enviar, mas o cliente já as ouviu (a linha diz). */
  | { tipo: "ja_enviado"; porque?: "ditas" }
  | { tipo: "fica"; motivo: MotivoComUmaPessoa }
  | {
      tipo: "sai";
      quando: Date;
      agora: boolean;
      porqueEspera: PorqueEspera;
      /** d234: sai a um domingo porque o cliente escreveu nas últimas 24 h. */
      domingoComConversaViva?: boolean;
      /** d234: o dia (de Lisboa) em que se fez a conta — para a Mesa dizer «hoje às …». */
      diaDaConta?: string;
    };

/**
 * O QUE ACONTECE A ESTE PEDIDO — pura. Já dito; fica com uma pessoa (e
 * porquê); ou sai, e quando: já, ou à hora a que pode (o prazo da 1.ª, os
 * 10 min da mudança, as 2 h desde a última mensagem de propostas, a janela das
 * 9h–20h, ou amanhã às 9h por já terem saído hoje 3).
 */
export function estadoDoEnvio(p: PedidoParaOEnvio, agora: Date): EstadoDoEnvio {
  // Depois de aceitar, ou sem nada que o cliente não tenha ouvido — nada sai.
  if (p.jaEnviado || p.fechado) return { tipo: "ja_enviado" };
  if (p.ditasPorLer) return { tipo: "fica", motivo: "ditas_por_ler" };
  if ((p.novas ?? 1) <= 0) return { tipo: "ja_enviado", porque: "ditas" };
  const motivo = porqueFicaComUmaPessoa(p);
  if (motivo) return { tipo: "fica", motivo };
  const devido = devidoDasPropostas(p);
  // d234: ao domingo só com a conversa viva (o cliente escreveu nas últimas 24 h).
  const saida = momentoDeSaidaDasPropostas(devido, agora, p.ultimaMensagemDoClienteEm);
  let quando = saida.quando;
  let domingoComConversaViva = saida.domingoComConversaViva;
  let porqueEspera: PorqueEspera = null;
  if (quando.getTime() > agora.getTime()) {
    const daMudanca = p.ultimaMudancaEm.getTime() + MINUTOS_DEPOIS_DE_MUDAR * 60_000;
    porqueEspera =
      devido.getTime() > agora.getTime()
        ? devido.getTime() === daMudanca
          ? "mudou"
          : p.ultimoEnvioEm
            ? "intervalo"
            : "prazo"
        : "janela";
    if (saida.peloDomingo) porqueEspera = "domingo";
  }
  /*
   * d240 (R3): O RESUMO — o que sai depois da 1.ª mensagem (não a edição da
   * d208, que é a mesma mensagem): nunca antes das 11h, no máximo UMA por dia
   * (era 3, d123), e nada no dia em que já lhe saiu outra automática ou em que
   * ele disse «vou ver». O que não pode sair hoje fica para amanhã às 11h (ao
   * domingo, só com a conversa ainda viva, d234).
   */
  const eEdicao = p.editavelAte != null && quando.getTime() < p.editavelAte.getTime() && dentroDaEdicao(p) != null;
  if (p.ultimoEnvioEm && !eEdicao) {
    const aHoraDoResumo = (dia: string) => {
      const r = momentoDeSaidaDasPropostas(aHoraDoDia(dia, HORA_DO_RESUMO_DAS_PROPOSTAS), agora, p.ultimaMensagemDoClienteEm);
      // O domingo sem conversa empurra para segunda — o resumo, às 11h também.
      return r.peloDomingo ? { ...r, quando: aHoraDoDia(diaEmLisboa(r.quando), HORA_DO_RESUMO_DAS_PROPOSTAS) } : r;
    };
    if (pecasEmLisboa(quando).hora < HORA_DO_RESUMO_DAS_PROPOSTAS) {
      const r = aHoraDoResumo(diaEmLisboa(quando));
      quando = r.quando;
      domingoComConversaViva = r.domingoComConversaViva;
      porqueEspera = r.peloDomingo ? "domingo" : "resumo";
    }
    const hoje = diaEmLisboa(quando) === diaEmLisboa(agora);
    const porHoje: PorqueEspera =
      (p.enviosHoje ?? 0) >= MAXIMO_DE_MENSAGENS_DAS_PROPOSTAS_POR_DIA
        ? "uma_por_dia"
        : p.disseQueVaiVerHoje
          ? "vai_ver"
          : p.outraAutomaticaHoje
            ? "outra_hoje"
            : null;
    if (hoje && porHoje) {
      const amanha = aHoraDoResumo(somarDiasAoDia(diaEmLisboa(agora), 1));
      quando = amanha.quando;
      domingoComConversaViva = amanha.domingoComConversaViva;
      porqueEspera = porHoje;
    }
  } else if (porqueEspera === "prazo" && propostaAltaSozinha(p)) {
    porqueEspera = "alta";
  }
  return {
    tipo: "sai",
    quando,
    agora: quando.getTime() <= agora.getTime(),
    porqueEspera,
    ...(domingoComConversaViva ? { domingoComConversaViva: true, diaDaConta: diaEmLisboa(agora) } : {}),
  };
}

/**
 * A LINHA DO CARTÃO DA MESA — «a Vitória envia ao cliente a 23/11 às 15h20»,
 * «fica com uma pessoa: a melhor proposta passa dos 500 € com IVA»; com o
 * interruptor desligado, «envio automático desligado: enviaria a …». Pura.
 */
export function linhaDoEnvioNaMesa(e: EstadoDoEnvio, ligado: boolean): string | null {
  // d123 (o #672): a Mesa conta-as por enviar e a rotina não as diz — nunca calado.
  if (e.tipo === "ja_enviado")
    return e.porque === "ditas" ? `não sai sozinha: ${LINHA_DAS_JA_DITAS}` : null;
  if (e.tipo === "fica") return `fica com uma pessoa: ${MOTIVOS_COM_UMA_PESSOA[e.motivo]}`;
  const quando = e.agora
    ? "já"
    : e.porqueEspera === "domingo"
      ? `na segunda às ${pecasEmLisboa(e.quando).hora || HORA_DO_QUE_FICOU_PARA_DEPOIS}h`
      : e.domingoComConversaViva && e.diaDaConta === diaEmLisboa(e.quando)
        ? `hoje às ${diaEHoraCurtos(e.quando).split(" às ")[1]}`
        : `a ${diaEHoraCurtos(e.quando)}`;
  if (!ligado) return `envio automático desligado: enviaria ${e.agora ? "já" : quando}`;
  const porque = e.porqueEspera ? PORQUES_DA_ESPERA[e.porqueEspera] : e.domingoComConversaViva ? ` (${LINHA_DO_DOMINGO_COM_CONVERSA})` : "";
  return `a Vitória envia ao cliente ${quando}${porque}`;
}

/** d234: os porquês do domingo na linha da Mesa. */
export const LINHA_DO_DOMINGO_SEM_CONVERSA = `domingo; o cliente não escreveu nas últimas ${HORAS_DA_CONVERSA_VIVA} h`;
export const LINHA_DO_DOMINGO_COM_CONVERSA = `domingo, mas o cliente escreveu nas últimas ${HORAS_DA_CONVERSA_VIVA} h`;

/** Os porquês da espera na linha da Mesa (d240: a uma por dia, o resumo, o «vou ver», a proposta alta). */
export const PORQUES_DA_ESPERA: Record<Exclude<PorqueEspera, null>, string> = {
  mudou: " (um parceiro mudou a proposta há menos de 10 min)",
  uma_por_dia: " (já lhe saiu hoje a mensagem das propostas — as novas vão juntas no resumo)",
  resumo: ` (as propostas novas vão juntas num resumo, a partir das ${HORA_DO_RESUMO_DAS_PROPOSTAS}h)`,
  vai_ver: " (o cliente disse hoje que ia ver ou comparar — nada mais hoje)",
  outra_hoje: " (já lhe saiu hoje outra mensagem automática)",
  alta: ` (uma proposta sozinha acima da estimativa: espera pela 2.ª até ${MINUTOS_DA_PROPOSTA_ALTA_SOZINHA} min)`,
  intervalo: " (2 h depois da última mensagem de propostas)",
  prazo: ` (${MINUTOS_ATE_A_PRIMEIRA_MENSAGEM} min depois da 1.ª proposta, ou quando chegar a 2.ª)`,
  domingo: ` (${LINHA_DO_DOMINGO_SEM_CONVERSA})`,
  janela: "",
};

/** d123: a linha de quando a Mesa conta as propostas por enviar mas o cliente já as ouviu. */
export const LINHA_DAS_JA_DITAS = "o cliente já ouviu estas propostas (na conversa ou noutro envio) — se já as tem, «Já enviei»";

/** d123: a linha de quando o envio automático não conseguiu ler o pedido. */
export const LINHA_DO_ENVIO_POR_LER = "o envio automático não leu este pedido (erro) — enviar à mão ou esperar pela volta seguinte";

/** d119: a nota de quando as propostas saem ao cliente por um caminho automático — o «Já enviei» da Vitória. */
export const NOTA_DO_ENVIO_PELA_VITORIA = "Orçamento enviado ao cliente pela Vitória (WhatsApp)";

/** O que fica no histórico do pedido quando a Vitória envia. */
export function historicoDoEnvioAutomatico(propostas: number, actualizacao = false): string {
  const quantas = `${propostas} ${propostas === 1 ? "proposta" : "propostas"}`;
  return actualizacao
    ? `Propostas atualizadas ao cliente pela Vitória (WhatsApp) — ${quantas}, mensagem curta (d114).`
    : `${NOTA_DO_ENVIO_PELA_VITORIA} — ${quantas}, mensagem curta (d114).`;
}

/**
 * d234: A ÚLTIMA MENSAGEM DO CLIENTE NO FIO — a mais recente que ELE mandou
 * (`direccao: "in"`), como instante (`haSegundos` conta da hora da base).
 * Pura. As nossas (`out`) não contam; sem nenhuma dele, null.
 */
export function ultimaMensagemDoClienteNoFio(
  fio: ReadonlyArray<{ direccao?: string | null; haSegundos?: number | null }> | null | undefined,
  agoraMs: number,
): Date | null {
  let menor: number | null = null;
  for (const m of Array.isArray(fio) ? fio : []) {
    if (m?.direccao !== "in") continue;
    const ha = m.haSegundos;
    if (typeof ha !== "number" || !Number.isFinite(ha)) continue;
    const h = Math.max(0, ha);
    if (menor == null || h < menor) menor = h;
  }
  return menor == null ? null : new Date(agoraMs - menor * 1000);
}
