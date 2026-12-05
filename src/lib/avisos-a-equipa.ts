import { pecasEmLisboa } from "./hora-de-lisboa";
import { haQuanto } from "./mesa-das-conversas";
import type { LinhaDoNossoLado } from "./do-nosso-lado";
import { telefoneLegivel } from "./telefone-legivel";
import { TITULO_DO_AVISO_SEM_RESPOSTA } from "./escolhidos-sem-resposta";
import { rotuloDoCanal, type ContactoParaOAviso } from "./caixa-dos-contactos";
import { avisosDasPropostasComUmaPessoa, type PropostaComUmaPessoa } from "./proposta-com-uma-pessoa";

/**
 * OS AVISOS À EQUIPA — o que está parado chega ao telemóvel. d23, 10-11-2026.
 *
 * Até aqui a Mesa sabia o que esperava por nós («Do nosso lado», d14) e não o
 * dizia a ninguém: só o via quem a tivesse aberta. Três momentos passam a
 * avisar a equipa (o administrador e as assistentes com a secção):
 *
 *   1. uma linha do «Do nosso lado» há mais de 2 h — a MESMA conta do cartão
 *      da Mesa (`doNossoLado`), e não uma conta nova;
 *   2. um pedido no «Orçamentos novos» há mais de 30 min (ainda não foi a ninguém;
 *      d226: era 1 h, e o aviso diz porque ficou);
 *   3. a Vitória entregou a conversa a uma pessoa.
 *
 * SÓ PARA DENTRO. Nenhuma mensagem nova a clientes nem a profissionais.
 *
 * UM AVISO POR PEDIDO E POR ESTADO. Cada aviso tem uma chave (o estado e o
 * pedido, ou o telefone) e o instante em que a espera começou. A mesma espera
 * nunca avisa duas vezes; uma espera NOVA do mesmo pedido (o cliente voltou a
 * escrever depois de lhe respondermos, outra proposta chegou depois do envio)
 * avisa outra vez — é outra coisa à espera de nós.
 *
 * SÓ SE DÁ POR ENVIADO O QUE CHEGOU A ALGUÉM (d23, correcção do mesmo dia).
 * Sem ninguém com avisos ligados, ou com o envio todo a falhar, o aviso fica
 * por enviar e volta a tentar-se na passagem seguinte em horário — o primeiro
 * lote não se perde enquanto os avisos não estiverem ligados.
 *
 * SÓ EM HORÁRIO, 08h–21h em Lisboa. Fora de horas nada se envia: o que está
 * parado continua parado e é contado na primeira passagem das 08h; as
 * entregas a uma pessoa ficam guardadas e saem nessa passagem.
 *
 * PURO, com as leituras e o envio passados por fora (`DependenciasDosAvisos`),
 * para os testes correrem sem base. A base está em `avisos-a-equipa-na-base.ts`.
 */

/** A partir de que hora (inclusive) e até que hora (exclusive), em Lisboa. */
export const HORA_EM_QUE_COMECA = 8;
export const HORA_EM_QUE_ACABA = 21;

/** Mais de 2 h no «Do nosso lado». */
export const PRAZO_DO_NOSSO_LADO_S = 2 * 3600;
/**
 * Os escolhidos sem resposta (11-11-2026): o prazo deles JÁ é a espera —
 * sem as 2 h por cima. O aviso sai quando a linha traz o texto (`aviso`):
 * depois de o cliente ter sido avisado, ou quando ele pede à CLYON que procure.
 */
export const PRAZO_SEM_RESPOSTA_S = 0;
/**
 * d197-F2.2 (03-12-2026): A PASSAGEM COM PRAZO. Uma conversa que a Vitória
 * passou a uma pessoa e que ninguém respondeu em 30 minutos volta a avisar a
 * equipa do WhatsApp — uma vez por passagem. Antes, o aviso saía só no momento
 * da entrega, e a seguir só às 2 h, pelo «Do nosso lado».
 */
export const PRAZO_DA_PASSAGEM_S = 30 * 60;
/** Uma passagem com mais disto já não é «há 30 min»: é o «Do nosso lado» que fala. */
export const PASSAGEM_VALE_S = 16 * 3600;

/**
 * Mais de 30 minutos no «Orçamentos novos» — d226 (CEO e dono, 05-12-2026).
 * Era 1 h; um pedido completo segue sozinho em 10–25 minutos, e o que passa
 * dos 30 ficou retido por alguma razão, que o aviso diz.
 */
export const PRAZO_DO_POR_DECIDIR_S = 30 * 60;

/**
 * A folga para dizer «é a mesma espera». O instante de onde se conta vem de
 * segundos arredondados (`esperaS`) — muda um segundo de passagem para
 * passagem. Dez minutos chegam para a mesma espera e são muito menos do que
 * o prazo de qualquer espera nova.
 */
export const FOLGA_DA_MESMA_ESPERA_MS = 10 * 60 * 1000;

/** Uma entrega guardada fora de horas que ninguém viu em 16 h já não é notícia. */
export const ENTREGA_VALE_MS = 16 * 3600 * 1000;

/** Que parte da equipa o recebe: a Mesa ou o WhatsApp (o administrador recebe tudo). */
/** «suporte» (d140): uma mensagem no Suporte — quem tem o Suporte ou a Mesa. */
export type SeccaoDoAviso = "mesa" | "whatsapp" | "contactos" | "suporte";

/** «proposta_pessoa» (d25): propostas que a rotina não envia, paradas desde antes das 9h. */
export type TipoDoAviso = "nosso_lado" | "por_decidir" | "entregue" | "contacto" | "suporte" | "proposta_pessoa" | "passagem_sem_resposta";

export type AvisoAEquipa = {
  /** Única por pedido e por estado — ver `chaveDoAviso`. */
  chave: string;
  tipo: TipoDoAviso;
  pedidoId: number | null;
  /** Só sem pedido: é por ele que se encontra a conversa. */
  telefone: string | null;
  /** Desde quando está à espera. */
  desde: Date;
  seccao: SeccaoDoAviso;
  titulo: string;
  corpo: string;
  /** Para onde leva ao tocar — sem dados de pessoas no endereço. */
  url: string;
};

/** O pedido no «Orçamentos novos» — ainda sem negociações, não fechado. */
export type PedidoPorDecidir = {
  id: number;
  criadoEm: Date | null;
  /** d226: porque não seguiu — a linha da Mesa («Não seguiu…: falta …» ou o motivo do envio automático). */
  porque?: string | null;
};

/** Está na hora de avisar a equipa? 08h–21h em Lisboa, seja qual for o fuso do servidor. */
export function emHorarioDaEquipa(agora: Date): boolean {
  const h = pecasEmLisboa(agora).hora;
  return h >= HORA_EM_QUE_COMECA && h < HORA_EM_QUE_ACABA;
}

const nove = (t: string | null | undefined) => String(t ?? "").replace(/\D/g, "").slice(-9);

/** A chave: o estado e o pedido — ou, sem pedido, o telefone (os 9 dígitos). */
export function chaveDoAviso(tipo: string, pedidoId: number | null, telefone: string | null): string {
  return pedidoId != null ? `${tipo}:p${pedidoId}` : `${tipo}:t${nove(telefone)}`;
}

/**
 * É uma espera nova? Sem nada guardado, sim; com uma espera guardada que
 * começou noutro instante (mais do que a folga), também.
 */
export function eUmaEsperaNova(guardadaDesde: Date | null | undefined, desde: Date): boolean {
  if (!guardadaDesde) return true;
  return Math.abs(guardadaDesde.getTime() - desde.getTime()) > FOLGA_DA_MESMA_ESPERA_MS;
}

const ligacaoDoPedido = (seccao: SeccaoDoAviso, pedidoId: number | null) =>
  seccao === "whatsapp" && pedidoId == null
    ? "/admin?section=whatsapp"
    : `/admin?section=${seccao === "whatsapp" ? "whatsapp" : "negociacoes_clyon"}${
        pedidoId != null ? `&procurar=${encodeURIComponent(`#${pedidoId}`)}` : ""
      }`;

/** Os avisos do «Do nosso lado»: as linhas do cartão da Mesa há mais de 2 h. */
export function avisosDoNossoLado(linhas: readonly LinhaDoNossoLado[], agora: Date): AvisoAEquipa[] {
  const out: AvisoAEquipa[] = [];
  for (const l of linhas) {
    const semResposta = l.tipo === "sem_resposta";
    if (semResposta ? !l.aviso || l.esperaS < PRAZO_SEM_RESPOSTA_S : l.esperaS <= PRAZO_DO_NOSSO_LADO_S) continue;
    const seccao: SeccaoDoAviso = l.tipo === "conversa" ? "whatsapp" : "mesa";
    const quem = l.pedidoId != null ? `Pedido #${l.pedidoId}` : `Conversa ${telefoneLegivel(l.telefone ?? "")}`;
    out.push({
      chave: chaveDoAviso(`nosso_lado:${l.tipo}`, l.pedidoId, l.telefone),
      tipo: "nosso_lado",
      pedidoId: l.pedidoId,
      telefone: l.pedidoId != null ? null : l.telefone,
      desde: new Date(agora.getTime() - l.esperaS * 1000),
      seccao,
      titulo: semResposta ? TITULO_DO_AVISO_SEM_RESPOSTA : `Do nosso lado ${haQuanto(l.esperaS)}`,
      corpo: l.aviso ?? `${quem}: ${l.oQue}.`,
      url: ligacaoDoPedido(seccao, l.pedidoId),
    });
  }
  return out;
}

/** Os avisos do «Orçamentos novos»: os pedidos que ainda não foram a ninguém há mais de 30 min (d226). */
export function avisosDoPorDecidir(pedidos: readonly PedidoPorDecidir[], agora: Date): AvisoAEquipa[] {
  const out: AvisoAEquipa[] = [];
  for (const p of pedidos) {
    if (!p.criadoEm) continue;
    const esperaS = Math.floor((agora.getTime() - p.criadoEm.getTime()) / 1000);
    if (esperaS <= PRAZO_DO_POR_DECIDIR_S) continue;
    out.push({
      chave: chaveDoAviso("por_decidir", p.id, null),
      tipo: "por_decidir",
      pedidoId: p.id,
      telefone: null,
      desde: p.criadoEm,
      seccao: "mesa",
      titulo: `Orçamento novo ${haQuanto(esperaS)}`,
      corpo: p.porque
        ? `Pedido #${p.id}: ainda não foi a ninguém. ${p.porque}`
        : `Pedido #${p.id}: ainda não foi a ninguém — decida se é valor fixo ou negociação.`,
      url: ligacaoDoPedido("mesa", p.id),
    });
  }
  return out;
}

/**
 * OS CONTACTOS SEM RESPOSTA — d85 fase 1 (22-11-2026). Os formulários do site
 * e a Suporte da app por responder há mais de 2 h dentro do horário (seg–sáb
 * 08h–20h), pela conta da caixa «Contactos» (`contactosParaOAviso`). As
 * conversas do WhatsApp não entram: já avisam pelo «Do nosso lado». Um por
 * pessoa e por espera; o corpo não leva o email — vai para o ecrã de bloqueio.
 */
export function avisosDosContactos(linhas: readonly ContactoParaOAviso[]): AvisoAEquipa[] {
  return linhas.map((c) => {
    const telefone = c.chave.startsWith("t:") ? c.chave.slice(2) : null;
    const canais = c.canais.map(rotuloDoCanal).join(" e ");
    const quem = c.pedidoId != null ? `Pedido #${c.pedidoId}` : telefone ? telefoneLegivel(telefone) : "Um contacto por email";
    return {
      chave: `contacto:${c.chave}`.slice(0, 120),
      tipo: "contacto" as const,
      pedidoId: c.pedidoId,
      telefone,
      desde: c.desde,
      seccao: "contactos" as const,
      titulo: `Contacto sem resposta ${haQuanto(c.esperaUtilS)} (no horário)`,
      corpo: `${quem}: ${canais} por responder. Responda e marque «Respondido» nos Contactos.`,
      url: "/admin?section=contactos",
    };
  });
}

/**
 * O aviso de uma conversa entregue a uma pessoa. Com o n.º do pedido, se o
 * houver; sem ele, o contacto. A chave leva o instante: cada entrega é uma.
 */
export function avisoDaEntrega(dados: {
  telefone: string;
  pedidoId: number | null;
  motivo: string | null;
  agora: Date;
}): AvisoAEquipa {
  const quem =
    dados.pedidoId != null
      ? `Pedido #${dados.pedidoId} (${telefoneLegivel(dados.telefone)})`
      : `Conversa ${telefoneLegivel(dados.telefone)}`;
  const motivo = (dados.motivo ?? "").trim();
  return {
    chave: `entregue:t${nove(dados.telefone)}:${Math.floor(dados.agora.getTime() / 60000)}`,
    tipo: "entregue",
    pedidoId: dados.pedidoId,
    telefone: dados.telefone,
    desde: dados.agora,
    seccao: "whatsapp",
    titulo: "A Vitória passou-lhe uma conversa",
    corpo: `${quem}${motivo ? `: ${motivo.slice(0, 140)}` : ""}. Responda no WhatsApp.`,
    url: "/admin?section=whatsapp",
  };
}

/** Uma conversa passada pela Vitória e ainda sem resposta de uma pessoa (d197-F2.2). */
export type PassagemSemResposta = {
  telefone: string;
  pedidoId: number | null;
  motivo: string | null;
  /** Quando a Vitória a passou. */
  desde: Date;
};

export const TITULO_DA_PASSAGEM_SEM_RESPOSTA = "Conversa passada há 30 min sem resposta";

/** Os avisos das passagens com 30 min sem resposta: um por passagem (a chave leva o minuto da entrega). */
export function avisosDasPassagensSemResposta(linhas: readonly PassagemSemResposta[], agora: Date): AvisoAEquipa[] {
  const out: AvisoAEquipa[] = [];
  for (const l of linhas) {
    const espera = (agora.getTime() - l.desde.getTime()) / 1000;
    if (!(espera >= PRAZO_DA_PASSAGEM_S && espera <= PASSAGEM_VALE_S)) continue;
    const quem = l.pedidoId != null ? `Pedido #${l.pedidoId} (${telefoneLegivel(l.telefone)})` : `Conversa ${telefoneLegivel(l.telefone)}`;
    const motivo = (l.motivo ?? "").trim();
    out.push({
      chave: `passagem_30:t${nove(l.telefone)}:${Math.floor(l.desde.getTime() / 60000)}`,
      tipo: "passagem_sem_resposta",
      pedidoId: l.pedidoId,
      telefone: l.telefone,
      desde: l.desde,
      seccao: "whatsapp",
      titulo: TITULO_DA_PASSAGEM_SEM_RESPOSTA,
      corpo: `${quem}${motivo ? `: ${motivo.slice(0, 140)}` : ""}. O cliente está à espera — responda no WhatsApp.`,
      url: "/admin?section=whatsapp",
    });
  }
  return out;
}

/* ── A passagem ─────────────────────────────────────────────────────────── */

export type DependenciasDosAvisos = {
  /** As linhas do «Do nosso lado», pela conta da Mesa. Pode lançar: conta como «não lido». */
  lerDoNossoLado: () => Promise<LinhaDoNossoLado[]>;
  lerPorDecidir: () => Promise<PedidoPorDecidir[]>;
  /** Os contactos da caixa «Contactos» fora do «Do nosso lado» acima do prazo (d85). Sem ela, não se lêem. */
  lerContactos?: () => Promise<ContactoParaOAviso[]>;
  /** d197-F2.2: as conversas passadas pela Vitória ainda sem resposta. Sem ela, não se lêem. */
  lerPassagensSemResposta?: () => Promise<PassagemSemResposta[]>;
  /** d25: as propostas que a rotina não envia ao cliente, com o motivo e desde quando. Sem ela, não se lêem. */
  lerPropostasComUmaPessoa?: () => Promise<PropostaComUmaPessoa[]>;
  /**
   * Guarda o aviso e devolve `true` se há que o enviar: uma espera nova, ou a
   * mesma espera ainda por enviar. `false` se já chegou a alguém.
   */
  reservar: (aviso: AvisoAEquipa) => Promise<boolean>;
  /** As entregas guardadas e ainda por enviar. */
  entregasPorEnviar: () => Promise<AvisoAEquipa[]>;
  /** A conversa continua entregue a uma pessoa? Uma já devolvida não se anuncia. */
  aindaEntregue: (telefone: string) => Promise<boolean>;
  /** d140: a mensagem no Suporte guardada fora de horas continua por responder? Sem ela, anuncia-se. */
  suporteAindaPorResponder?: (aviso: AvisoAEquipa) => Promise<boolean>;
  marcarEnviado: (chave: string, como: "enviado" | "dispensado") => Promise<void>;
  /** Envia à equipa da secção; devolve a quantos aparelhos CHEGOU (0 = ninguém com avisos ligados, ou falhou tudo). */
  enviar: (aviso: AvisoAEquipa) => Promise<number>;
};

export type ResultadoDosAvisos = {
  emHorario: boolean;
  /** Os que estão hoje acima dos prazos (o que se avisaria numa primeira passagem). */
  acimaDosPrazos: number;
  enviados: number;
  entregasEnviadas: number;
  /** Os que não chegaram a ninguém nesta passagem e ficam por enviar. */
  semNinguem: number;
  linhas: string[];
  falhas: string[];
};

/**
 * Uma passagem. Fora de horas não lê nem envia nada — o que estiver parado às
 * 08h é contado nessa passagem. Em horário: as entregas guardadas primeiro,
 * depois o «Do nosso lado» e o «Orçamentos novos». Nunca lança.
 */
export async function correrOsAvisosDaEquipa(
  deps: DependenciasDosAvisos,
  agora: Date = new Date(),
): Promise<ResultadoDosAvisos> {
  const r: ResultadoDosAvisos = {
    emHorario: emHorarioDaEquipa(agora),
    acimaDosPrazos: 0,
    enviados: 0,
    entregasEnviadas: 0,
    semNinguem: 0,
    linhas: [],
    falhas: [],
  };
  if (!r.emHorario) return r;

  // 1. As entregas que ficaram guardadas (fora de horas, ou o envio falhou).
  try {
    for (const a of await deps.entregasPorEnviar()) {
      // d140: uma mensagem no Suporte vale enquanto estiver por responder; uma entrega, enquanto a conversa estiver entregue.
      const aindaVale =
        a.tipo === "suporte"
          ? deps.suporteAindaPorResponder
            ? await deps.suporteAindaPorResponder(a)
            : true
          : !!(a.telefone && (await deps.aindaEntregue(a.telefone)));
      if (agora.getTime() - a.desde.getTime() > ENTREGA_VALE_MS || !aindaVale) {
        await deps.marcarEnviado(a.chave, "dispensado");
        continue;
      }
      if ((await deps.enviar(a)) === 0) {
        r.semNinguem++;
        continue; // fica por enviar: volta na passagem seguinte
      }
      await deps.marcarEnviado(a.chave, "enviado");
      r.entregasEnviadas++;
      r.linhas.push(
        `${a.tipo === "suporte" ? "Mensagem no Suporte anunciada" : "Entrega anunciada"}: ${a.pedidoId != null ? `#${a.pedidoId}` : "sem pedido"}.`,
      );
    }
  } catch (e) {
    r.falhas.push(`entregas: ${e instanceof Error ? e.message : String(e)}`);
  }

  // 2. O que está parado.
  const avisos: AvisoAEquipa[] = [];
  await deps
    .lerDoNossoLado()
    .then((l) => avisos.push(...avisosDoNossoLado(l, agora)))
    .catch((e) => r.falhas.push(`do nosso lado: ${e instanceof Error ? e.message : String(e)}`));
  await deps
    .lerPorDecidir()
    .then((p) => avisos.push(...avisosDoPorDecidir(p, agora)))
    .catch((e) => r.falhas.push(`orçamentos novos: ${e instanceof Error ? e.message : String(e)}`));
  if (deps.lerContactos) {
    await deps
      .lerContactos()
      .then((c) => avisos.push(...avisosDosContactos(c)))
      .catch((e) => r.falhas.push(`contactos: ${e instanceof Error ? e.message : String(e)}`));
  }
  if (deps.lerPropostasComUmaPessoa) {
    await deps
      .lerPropostasComUmaPessoa()
      .then((l) => avisos.push(...avisosDasPropostasComUmaPessoa(l, agora)))
      .catch((e) => r.falhas.push(`propostas com uma pessoa: ${e instanceof Error ? e.message : String(e)}`));
  }
  if (deps.lerPassagensSemResposta) {
    await deps
      .lerPassagensSemResposta()
      .then((l) => avisos.push(...avisosDasPassagensSemResposta(l, agora)))
      .catch((e) => r.falhas.push(`passagens sem resposta: ${e instanceof Error ? e.message : String(e)}`));
  }
  r.acimaDosPrazos = avisos.length;

  for (const a of avisos) {
    try {
      if (!(await deps.reservar(a))) continue;
      if ((await deps.enviar(a)) === 0) {
        r.semNinguem++;
        continue; // fica por enviar: volta na passagem seguinte
      }
      await deps.marcarEnviado(a.chave, "enviado");
      r.enviados++;
      r.linhas.push(
        `${a.tipo === "por_decidir" ? "Orçamentos novos" : a.tipo === "contacto" ? "Contactos" : a.tipo === "proposta_pessoa" ? "Propostas por enviar" : a.tipo === "passagem_sem_resposta" ? "Passagem sem resposta" : "Do nosso lado"}: ${
          a.pedidoId != null ? `#${a.pedidoId}` : a.tipo === "contacto" ? "contacto sem pedido" : "conversa sem pedido"
        }.`,
      );
    } catch (e) {
      r.falhas.push(`${a.chave}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return r;
}

/**
 * A ENTREGA A UMA PESSOA, no momento. Em horário sai já (e fica dada como
 * enviada); fora de horas fica guardada e sai na passagem das 08h. Nunca lança.
 */
export async function anunciarAEntrega(
  deps: Pick<DependenciasDosAvisos, "reservar" | "enviar" | "marcarEnviado">,
  aviso: AvisoAEquipa,
  agora: Date = new Date(),
): Promise<"enviado" | "guardado" | "repetido"> {
  try {
    if (!(await deps.reservar(aviso))) return "repetido";
    if (!emHorarioDaEquipa(agora)) return "guardado";
    // Sem ninguém a recebê-lo, fica guardado para a passagem seguinte.
    if ((await deps.enviar(aviso)) === 0) return "guardado";
    await deps.marcarEnviado(aviso.chave, "enviado");
    return "enviado";
  } catch (e) {
    console.error("[avisos-a-equipa] entrega:", e instanceof Error ? e.message : e);
    return "guardado";
  }
}
