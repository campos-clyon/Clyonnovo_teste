import { naAgenda } from "./agenda-dos-trabalhos";
import { instanteDaBase } from "./hora-de-lisboa";
import { ESPERA_RECENTE_S, haQuanto } from "./mesa-das-conversas";
import { estaExpirada, type Proposta as PropostaDoMotor } from "./negociacao";
import { quemNegoceia } from "./quem-negoceia";
import {
  avisoAEquipaClientePediu,
  avisoAEquipaSemResposta,
  escolhidosDeJson,
  oClientePediuAClyon,
  oQueDaMesa,
  O_QUE_DA_MESA_QUANDO_PEDIU,
  semRespostaDosEscolhidos,
  TITULO_DO_GRUPO_SEM_RESPOSTA,
} from "./escolhidos-sem-resposta";
import { linhasDoFecho, TITULO_DO_GRUPO_DO_FECHO, type TrabalhoParaOFecho } from "./fecho-do-modelo-novo";
import { pedidoFechado } from "./pedido-arrumado";
import {
  O_QUE_DA_MUDANCA_SEM_VALOR,
  textoModeloDoValorDaMudanca,
  type MudancaSemValorParaOLado,
} from "./mudanca-a-hora-sem-valor";
import type { PrecoPublicoDasMudancas } from "./preco-publico-das-mudancas";
import { esperaEDoCliente, mapaDoSeguimento, type PedidoEmSeguimento } from "./seguimento-do-cliente";

/**
 * «DO NOSSO LADO» — o que está à espera da CLYON, no topo da Mesa. d14,
 * 03-11-2026 (aprovada pelo dono a 04-11).
 *
 * Perde-se mais na espera do que no preço: conversas em que o cliente esperava
 * por nós há dias, Trabalhos CLYON com parceiros a aceitar e o preço por
 * enviar, trabalhos feitos que ninguém fechou. Cada coisa estava no seu ecrã — a mesa das
 * conversas, a Mesa, a Agenda — e nenhum dizia, junto, o que esperava por
 * nós. Este cartão diz, por quatro perguntas:
 *
 *   1. conversas em que o cliente falou por último há mais de 2 h;
 *   2. Trabalhos CLYON aceites por um parceiro e sem o preço enviado ao cliente;
 *   3. propostas de parceiros por enviar ao cliente (os pedidos que a CLYON negoceia);
 *   4. trabalhos com a data passada e sem «Está feito».
 *
 * SÓ LEITURA, E SEM DADOS NOVOS: lê o que a Mesa e a mesa do WhatsApp já
 * carregam, pelas mesmas regras — o «Por responder» da mesa das conversas, a
 * fase «escolher» dos Trabalhos CLYON, a divisão «Precisa de si» / «A
 * aguardar cliente» da Mesa (`orcamentoEnviadoCobre`), e o «atrasado» da
 * Agenda (`naAgenda`). PURO: o painel dá os dados e o relógio.
 */

/** Mais de 2 h sem resposta a um cliente é já «do nosso lado». */
export const DUAS_HORAS_S = 2 * 3600;

export type TipoDoNossoLado = "conversa" | "preco_clyon" | "propostas" | "data_passada" | "sem_resposta" | "sem_fecho" | "sem_propostas" | "mudanca_sem_valor";

export type LinhaDoNossoLado = {
  tipo: TipoDoNossoLado;
  /** O n.º do pedido — nulo numa conversa sem pedido. */
  pedidoId: number | null;
  /** O telefone, só numa conversa sem pedido: é por ele que se abre. */
  telefone: string | null;
  /** Há quantos segundos está à espera. */
  esperaS: number;
  /** O corpo do aviso à equipa, já escrito (os escolhidos sem resposta, d6). Sem ele, o aviso faz-se de `oQue`. */
  aviso?: string;
  /** O que espera, em poucas palavras. */
  oQue: string;
  /** Um texto-modelo para a equipa copiar e mandar (d14, a mudança sem valor). Nunca sai sozinho. */
  modelo?: string;
};

export type GrupoDoNossoLado = {
  tipo: TipoDoNossoLado;
  titulo: string;
  linhas: LinhaDoNossoLado[];
};

export const TITULOS_DO_NOSSO_LADO: Record<TipoDoNossoLado, string> = {
  conversa: "Conversas à espera de resposta há mais de 2 h",
  preco_clyon: "Trabalhos CLYON aceites, com o preço por enviar ao cliente",
  propostas: "Propostas de parceiros por enviar ao cliente",
  data_passada: "Trabalhos com a data passada e sem «Está feito»",
  sem_resposta: TITULO_DO_GRUPO_SEM_RESPOSTA,
  // d15 (13-11-2026): o modelo de 15-11 — 24 h depois da data, sem «Está feito».
  sem_fecho: TITULO_DO_GRUPO_DO_FECHO,
  // d102 (a), 24-11-2026: o pedido que seguiu e não teve resposta, ou ficou sem parceiros na zona.
  sem_propostas: "Pedidos sem propostas dos parceiros (ou sem parceiros na zona)",
  // d14 (27-11-2026): a mudança à hora a que ninguém mandou o valor, às 3 h.
  mudanca_sem_valor: "Mudanças à hora sem o valor enviado (há mais de 3 h)",
};

/** Um pedido sem propostas, como a rota da Mesa o dá (`/api/admin/negociacoes/sem-propostas`). */
export type SemPropostasParaOLado = { pedidoId: number; desde: string; linha: string };

/** As linhas do grupo «sem propostas»: desde quando, e a linha com o motivo. Pura. */
export function semPropostasDoNossoLado(lista: readonly SemPropostasParaOLado[], agora: Date): LinhaDoNossoLado[] {
  const out: LinhaDoNossoLado[] = [];
  const vistos = new Set<number>();
  for (const p of lista) {
    const d = new Date(p.desde);
    if (vistos.has(p.pedidoId) || Number.isNaN(d.getTime())) continue;
    vistos.add(p.pedidoId);
    out.push({ tipo: "sem_propostas", pedidoId: p.pedidoId, telefone: null, esperaS: Math.max(0, Math.floor((agora.getTime() - d.getTime()) / 1000)), oQue: p.linha });
  }
  return out;
}

/**
 * d14: as mudanças à hora sem o valor enviado há 3 h ou mais, lidas à parte
 * (`/api/admin/negociacoes/mudanca-sem-valor`) — a regra está em
 * `mudanca-a-hora-sem-valor.ts`. Cada linha leva o texto-modelo. Pura.
 * d17: o texto-modelo diz o «desde» do preço público (`pp`); sem ele, a referência.
 */
export function mudancasSemValorDoNossoLado(
  lista: readonly MudancaSemValorParaOLado[],
  agora: Date,
  pp?: PrecoPublicoDasMudancas | null,
): LinhaDoNossoLado[] {
  const out: LinhaDoNossoLado[] = [];
  const vistos = new Set<number>();
  for (const p of lista) {
    const t = instanteDaBase(p.desde)?.getTime();
    if (vistos.has(p.pedidoId) || t == null) continue;
    vistos.add(p.pedidoId);
    out.push({
      tipo: "mudanca_sem_valor",
      pedidoId: p.pedidoId,
      telefone: null,
      esperaS: Math.max(0, Math.floor((agora.getTime() - t) / 1000)),
      oQue: O_QUE_DA_MUDANCA_SEM_VALOR,
      modelo: textoModeloDoValorDaMudanca(p.pedidoId, pp ?? undefined),
    });
  }
  return out;
}

/* ── As formas que se lêem — o mínimo de cada fonte ─────────────────────── */

export type ConversaParaOLado = {
  telefone: string;
  estado: string;
  haSegundos: number | null;
  pedido: { id: number; fechado: boolean } | null;
};

type PropostaLida = { por?: unknown; estado?: unknown; criadaEm?: unknown };

export type NegociacaoParaOLado = {
  estado: string;
  propostasJson: string | null;
  execucaoEnviadaEm?: string | null;
  confirmadoEm?: string | null;
  dataCombinada?: string | null;
  actualizadaEm?: string | null;
  /** Escolhido pelo cliente na lista das mudanças (1), e até quando devia responder (11-11-2026). */
  escolhidoPeloCliente?: number | string | boolean | null;
  prazoRespostaEm?: string | null;
};

export type PedidoParaOLado = {
  id: number;
  status: string | null;
  origem: string | null;
  contactEmail: string | null;
  propostaEnviadaEm?: string | null;
  dataAgendada?: string | null;
  /** O resumo da escolha dos parceiros numa mudança (d6) — `escolhidosDeJson`. */
  escolhidosJson?: string | null;
  /** d88: o envio automático das propostas ao cliente, dito numa linha (posto pela Mesa). */
  envioAutomatico?: string | null;
  negociacoes: NegociacaoParaOLado[];
};

export type TrabalhoClyonParaOLado = {
  pedidoId: number;
  estadoDoPedido: string | null;
  dataAgendada: string | null;
  propostaEnviadaEm?: string | null;
  negociacoes: Array<{
    estado: string;
    dataCombinada: string | null;
    execucaoEnviadaEm: string | null;
    confirmadoEm: string | null;
    actualizadaEm?: string | null;
  }>;
  resumo: { fase: string };
};

/* ── Ajudas ─────────────────────────────────────────────────────────────── */

/*
 * UMA SÓ LISTA DOS ESTADOS FECHADOS — 18-11-2026 («mesa-so-pedidos-vivos»).
 * Cancelado, arquivado, rejeitado ou concluído: `ESTADOS_DE_PEDIDO_FECHADO`
 * (`pedido-arrumado.ts`), a mesma de todos os blocos deste cartão, da mesa das
 * conversas e do fecho do modelo novo. Um pedido apagado já não está na base:
 * não chega a nenhuma das listas.
 */
const fechado = (estado: string | null | undefined) => pedidoFechado(estado);
const VIVA = (estado: string) => estado !== "morta" && estado !== "desistida";

function segundosDesde(v: unknown, agora: Date): number | null {
  const d = instanteDaBase(v as string | Date | null | undefined);
  if (!d) return null;
  return Math.max(0, Math.floor((agora.getTime() - d.getTime()) / 1000));
}

function propostasDe(json: string | null): PropostaLida[] {
  if (!json) return [];
  try {
    const l = JSON.parse(json);
    return Array.isArray(l) ? (l as PropostaLida[]) : [];
  } catch {
    return [];
  }
}

/** «há 3 h», «há 2 dias» — o mesmo relógio da mesa das conversas. */
export function haQuantoEspera(segundos: number): string {
  return haQuanto(segundos);
}

/* ── 1. As conversas ────────────────────────────────────────────────────── */

/**
 * O «Por responder» da mesa das conversas (o cliente falou por último, e não
 * só para agradecer), há mais de 2 h. As bloqueadas e as resolvidas já lá não
 * estão. Com pedido, a linha leva o número; sem pedido, o telefone.
 *
 * SÓ PEDIDOS VIVOS — 18-11-2026 («mesa-so-pedidos-vivos»): o #510 arquivado
 * aparecia aqui como «o cliente escreveu e ninguém respondeu». A conversa de
 * um pedido fechado (`pedido.fechado`, pela mesma lista) sai do cartão: a
 * mensagem nova continua no WhatsApp › Por responder, que não muda. As
 * conversas sem pedido ficam.
 */
export function conversasDoNossoLado(linhas: ConversaParaOLado[]): LinhaDoNossoLado[] {
  return linhas
    .filter((l) => l.estado === "por_responder" && l.haSegundos != null && l.haSegundos >= DUAS_HORAS_S)
    .filter((l) => !l.pedido?.fechado)
    .map((l) => ({
      tipo: "conversa" as const,
      pedidoId: l.pedido?.id ?? null,
      telefone: l.pedido ? null : l.telefone,
      esperaS: l.haSegundos as number,
      oQue: l.pedido ? "o cliente escreveu e ninguém respondeu" : "o cliente escreveu e ninguém respondeu (sem pedido)",
    }));
}

/* ── 2. Os Trabalhos CLYON aceites, com o preço por enviar ──────────────── */

/**
 * A fase «escolher» (alguém aceitou) e a proposta ainda não foi ao cliente
 * (`propostaEnviadaEm` nula). Espera desde o primeiro «aceitou».
 */
export function precosClyonDoNossoLado(trabalhos: TrabalhoClyonParaOLado[], agora: Date): LinhaDoNossoLado[] {
  const out: LinhaDoNossoLado[] = [];
  for (const t of trabalhos) {
    if (fechado(t.estadoDoPedido)) continue;
    if (t.resumo.fase !== "escolher" || t.propostaEnviadaEm) continue;
    const aceites = t.negociacoes.filter((n) => n.estado === "aguarda_contratacao");
    const esperas = aceites.map((n) => segundosDesde(n.actualizadaEm, agora)).filter((s): s is number => s != null);
    const quantos = aceites.length;
    out.push({
      tipo: "preco_clyon",
      pedidoId: t.pedidoId,
      telefone: null,
      esperaS: esperas.length > 0 ? Math.max(...esperas) : 0,
      oQue: `${quantos} ${quantos === 1 ? "parceiro aceitou" : "parceiros aceitaram"} — o preço ainda não foi ao cliente`,
    });
  }
  return out;
}

/* ── 3. As propostas por enviar ─────────────────────────────────────────── */

/**
 * AS PROPOSTAS POR ENVIAR DE UM PEDIDO, pela regra da Mesa: um pedido que a
 * CLYON negoceia (`quemNegoceia`), com uma proposta de parceiro pendente — ou
 * um parceiro que aceitou o valor e falta contratar — e o orçamento ainda não
 * enviado depois dela (`orcamentoEnviadoCobre`, no painel). Os feitos por
 * confirmar ficam de fora: são o bloco deles. Devolve os instantes de cada
 * proposta à espera de nós e de quantos parceiros são — ou null, se o pedido
 * não está nesta espera. É a mesma conta do envio automático das propostas
 * ao cliente (d88, `envio-das-propostas-ao-cliente.ts`).
 */
export function propostasPorEnviarDoPedido(
  p: PedidoParaOLado,
  agora: Date,
): { instantes: number[]; parceiros: number } | null {
  if (fechado(p.status)) return null;
  if (p.negociacoes.some((n) => n.confirmadoEm != null)) return null;
  if (quemNegoceia(p) !== "clyon") return null;
  const vivas = p.negociacoes.filter((n) => VIVA(n.estado) && n.estado !== "acordada");
  if (p.negociacoes.some((n) => VIVA(n.estado) && n.execucaoEnviadaEm != null && n.confirmadoEm == null)) return null;
  const enviado = instanteDaBase(p.propostaEnviadaEm ?? null)?.getTime() ?? null;

  /* Os instantes de cada proposta à espera de nós — as de depois do envio. */
  const instantes: number[] = [];
  let parceiros = 0;
  for (const n of vivas) {
    const propostas = propostasDe(n.propostasJson);
    const antes = instantes.length;
    if (n.estado === "aguarda_contratacao") {
      const aceite = [...propostas].reverse().find((x) => x.estado === "aceite");
      const t = instanteDaBase((aceite?.criadaEm as string) ?? n.actualizadaEm ?? null)?.getTime();
      if (t != null && (enviado == null || t > enviado)) instantes.push(t);
    } else {
      for (const x of propostas) {
        if (x.por !== "profissional" || x.estado !== "pendente") continue;
        if (estaExpirada(x as unknown as PropostaDoMotor, agora)) continue;
        const t = instanteDaBase(x.criadaEm as string)?.getTime();
        if (t == null || (enviado != null && t <= enviado)) continue;
        instantes.push(t);
      }
    }
    if (instantes.length > antes) parceiros += 1;
  }
  return instantes.length > 0 ? { instantes, parceiros } : null;
}

/** d123: a etiqueta da fase quando as propostas ainda não foram ao cliente. */
export const ETIQUETA_DAS_PROPOSTAS_POR_ENVIAR = "Propostas por enviar";

/**
 * «ORÇAMENTO ENVIADO» SÓ DEPOIS DE UMA MENSAGEM QUE SAIU — 25-11-2026 (d123,
 * o #682 e o #671). A fase dizia «Orçamento enviado» a qualquer pedido com uma
 * proposta de parceiro à espera do cliente, mesmo sem nada ter ido ao cliente.
 * Num pedido que a CLYON negoceia, com propostas por enviar (a conta do cartão,
 * `propostasPorEnviarDoPedido`), a etiqueta é «Propostas por enviar». Pura;
 * null deixa a etiqueta da fase.
 */
export function etiquetaDasPropostasPorEnviar(categoria: string, p: PedidoParaOLado, agora: Date): string | null {
  if (categoria !== "orcamento_enviado") return null;
  return propostasPorEnviarDoPedido(p, agora) ? ETIQUETA_DAS_PROPOSTAS_POR_ENVIAR : null;
}

/**
 * As propostas que esperam por nós, pela regra da Mesa (`propostasPorEnviarDoPedido`).
 * Com a linha do envio automático (d88) posta pela Mesa, diz-se também quando
 * a Vitória as envia, ou porque ficam com uma pessoa.
 */
export function propostasDoNossoLado(pedidos: PedidoParaOLado[], agora: Date): LinhaDoNossoLado[] {
  const out: LinhaDoNossoLado[] = [];
  for (const p of pedidos) {
    const por = propostasPorEnviarDoPedido(p, agora);
    if (!por) continue;
    const quantas = por.instantes.length;
    const envio = typeof p.envioAutomatico === "string" && p.envioAutomatico.trim() ? ` · ${p.envioAutomatico.trim()}` : "";
    out.push({
      tipo: "propostas",
      pedidoId: p.id,
      telefone: null,
      esperaS: Math.max(0, Math.floor((agora.getTime() - Math.min(...por.instantes)) / 1000)),
      oQue: `${quantas} ${quantas === 1 ? "proposta" : "propostas"} de parceiros por enviar ao cliente${envio}`,
    });
  }
  return out;
}

/* ── 4. A data passada, sem «Está feito» ────────────────────────────────── */

/**
 * O «atrasado» da Agenda (`naAgenda`): o dia passou — ou, sendo hoje, 3 h
 * depois da hora marcada — e ninguém deu o trabalho por feito. Nas
 * negociações da Mesa e nos Trabalhos CLYON atribuídos. Espera desde a data.
 */
export function datasPassadasDoNossoLado(
  pedidos: PedidoParaOLado[],
  trabalhos: TrabalhoClyonParaOLado[],
  agora: Date,
): LinhaDoNossoLado[] {
  const out: LinhaDoNossoLado[] = [];
  const vistos = new Set<number>();
  const juntar = (
    pedidoId: number,
    estadoDoPedido: string | null,
    n: { dataCombinada?: string | null; execucaoEnviadaEm?: string | null; confirmadoEm?: string | null },
    dataAgendada: string | null | undefined,
  ) => {
    if (vistos.has(pedidoId) || fechado(estadoDoPedido)) return;
    const a = naAgenda(
      {
        dataCombinada: instanteDaBase(n.dataCombinada ?? null),
        dataAgendada: instanteDaBase(dataAgendada ?? null),
        execucaoEnviadaEm: n.execucaoEnviadaEm ?? null,
        confirmadoEm: n.confirmadoEm ?? null,
      },
      agora,
    );
    if (a.estado !== "atrasado" || !a.quando) return;
    vistos.add(pedidoId);
    out.push({
      tipo: "data_passada",
      pedidoId,
      telefone: null,
      esperaS: Math.max(0, Math.floor((agora.getTime() - a.quando.getTime()) / 1000)),
      oQue:
        a.diasDeAtraso > 0
          ? `o dia passou há ${a.diasDeAtraso} ${a.diasDeAtraso === 1 ? "dia" : "dias"} e ninguém disse «Está feito»`
          : "a hora passou e ninguém disse «Está feito»",
    });
  };
  for (const t of trabalhos) {
    if (t.resumo.fase !== "atribuida") continue;
    const n = t.negociacoes.find((x) => x.estado === "acordada");
    if (n) juntar(t.pedidoId, t.estadoDoPedido, n, t.dataAgendada);
  }
  for (const p of pedidos) {
    const n = p.negociacoes.find((x) => x.estado === "acordada");
    if (n) juntar(p.id, p.status, n, p.dataAgendada);
  }
  return out;
}

/** d149: um trabalho que passou à equipa sem «Está feito» (só o n.º e desde quando). */
export type SemEstaFeitoParaOLado = { pedidoId: number; desde: string };

/** O que diz a linha de um trabalho que passou à equipa sem «Está feito» (d149). */
export const LINHA_DO_SEM_ESTA_FEITO = "perguntámos ao parceiro se está feito e não marcou «Está feito» — fale com ele";

/**
 * d149: os que passaram à equipa — a linha que já lá estava passa a dizer que o
 * parceiro foi perguntado; os que a Mesa não carregou (só lê 60) entram. Pura.
 */
export function comOsSemEstaFeito(linhas: LinhaDoNossoLado[], semEstaFeito: readonly SemEstaFeitoParaOLado[], agora: Date): LinhaDoNossoLado[] {
  if (semEstaFeito.length === 0) return linhas;
  const porPedido = new Map(semEstaFeito.map((s) => [s.pedidoId, s]));
  const out = linhas.map((l) => (l.pedidoId != null && porPedido.has(l.pedidoId) ? { ...l, oQue: LINHA_DO_SEM_ESTA_FEITO } : l));
  const ja = new Set(out.map((l) => l.pedidoId));
  for (const s of semEstaFeito) {
    const t = instanteDaBase(s.desde)?.getTime();
    if (ja.has(s.pedidoId) || t == null) continue;
    ja.add(s.pedidoId);
    out.push({ tipo: "data_passada", pedidoId: s.pedidoId, telefone: null, esperaS: Math.max(0, Math.floor((agora.getTime() - t) / 1000)), oQue: LINHA_DO_SEM_ESTA_FEITO });
  }
  return out;
}

/* ── 5. O parceiro escolhido que não respondeu ───────────────────────────── */

/**
 * 11-11-2026: numa mudança em que o cliente escolheu os parceiros da lista, o
 * pedido foi logo a eles, sem passar pela Mesa. Se o prazo de resposta
 * (`prazoRespostaEm`) passou e nenhum parceiro respondeu, o pedido fica à
 * espera de nós: «escolhidos sem resposta» (d6). Espera desde o prazo. A regra
 * é a de `escolhidos-sem-resposta.ts` — a mesma da rotina que avisa o cliente.
 */
export function semRespostaDoNossoLado(pedidos: PedidoParaOLado[], agora: Date): LinhaDoNossoLado[] {
  const out: LinhaDoNossoLado[] = [];
  for (const p of pedidos) {
    if (fechado(p.status)) continue;
    if (!p.negociacoes.some((n) => n.escolhidoPeloCliente === true || Number(n.escolhidoPeloCliente) === 1)) continue;
    const e = escolhidosDeJson(p.escolhidosJson ?? null);
    // Já foi a mais parceiros, a pedido do cliente: deixou de estar do nosso lado.
    if (e?.enviadoAMais) continue;
    const desde = (iso: string | null | undefined) => {
      const t = instanteDaBase(iso ?? null)?.getTime();
      return t == null ? 0 : Math.max(0, Math.floor((agora.getTime() - t) / 1000));
    };
    /*
     * O CLIENTE PEDIU À CLYON QUE PROCURE (na lista, no aviso ou dito à
     * equipa): falta enviar o pedido a mais parceiros — é o aviso que pede
     * acção. Só enquanto o pedido não está fechado com ninguém.
     */
    if (oClientePediuAClyon(e) && !p.negociacoes.some((n) => n.estado === "acordada")) {
      out.push({
        tipo: "sem_resposta",
        pedidoId: p.id,
        telefone: null,
        esperaS: desde(e?.decisao?.saida === "pedir_a_clyon" ? e.decisao.em : e?.em),
        oQue: O_QUE_DA_MESA_QUANDO_PEDIU,
        aviso: avisoAEquipaClientePediu(p.id),
      });
      continue;
    }
    const s = semRespostaDosEscolhidos(p.negociacoes, agora);
    if (!s) continue;
    // A equipa é avisada quando o cliente já foi (ou quando o aviso dele falhou): o texto diz qual.
    const marca = e?.marca && e.marca.saiu != null ? e.marca : null;
    out.push({
      tipo: "sem_resposta",
      pedidoId: p.id,
      telefone: null,
      esperaS: Math.max(0, Math.floor((agora.getTime() - s.prazo.getTime()) / 1000)),
      oQue: oQueDaMesa(s),
      ...(marca ? { aviso: avisoAEquipaSemResposta(p.id, s, marca.saiu === true) } : {}),
    });
  }
  return out;
}

/* ── O seguimento do cliente (d83 v2) ───────────────────────────────────── */

/**
 * OS GRUPOS DE ONDE SAI UM PEDIDO EM SEGUIMENTO — d83 v2 (CEO e dono,
 * 22-11-2026). A equipa falou com o cliente («Falei com o cliente», d83) e a
 * Vitória volta a falar com ele à hora marcada: a espera é dele, não nossa.
 * Saem a conversa dele — enquanto não escrever depois da marcação —, o preço
 * por enviar, as propostas por enviar e os escolhidos sem resposta, como saem
 * da conta do «Precisa de si». Ficam a data passada e o fecho: são trabalhos
 * já contratados, à espera do «Está feito» do parceiro (e um parceiro escolhido
 * pára o seguimento). Se o cliente escrever, ou o ciclo parar, voltam a contar.
 */
export const GRUPOS_QUE_O_SEGUIMENTO_TIRA: readonly TipoDoNossoLado[] = ["conversa", "preco_clyon", "propostas", "sem_resposta"];

/**
 * Tira de uma lista as linhas dos pedidos em seguimento activo. Pura. Numa
 * conversa, a última palavra do cliente foi há `esperaS`: se foi depois da
 * marcação, ele respondeu e a linha fica.
 */
export function semOsEmSeguimento(
  linhas: LinhaDoNossoLado[],
  emSeguimento: readonly PedidoEmSeguimento[] | null | undefined,
  agora: Date,
): LinhaDoNossoLado[] {
  const mapa = mapaDoSeguimento(emSeguimento);
  if (mapa.size === 0) return linhas;
  return linhas.filter((l) => {
    if (!GRUPOS_QUE_O_SEGUIMENTO_TIRA.includes(l.tipo)) return true;
    const ultimaDoCliente = l.tipo === "conversa" ? new Date(agora.getTime() - l.esperaS * 1000) : null;
    return !esperaEDoCliente(mapa, l.pedidoId, ultimaDoCliente);
  });
}

/* ── Tudo junto ─────────────────────────────────────────────────────────── */

/**
 * Os quatro grupos, pela ordem da decisão; dentro de cada um, quem espera há
 * mais tempo primeiro. Nas conversas, como no «Por responder» da mesa delas
 * (`ordenarNaMesa`): primeiro as dos últimos 3 dias, e só depois as antigas —
 * uma conversa de há semanas pode ter sido respondida por telefone, e não
 * pode empurrar as de hoje para baixo.
 */
export function doNossoLado(fontes: {
  conversas: ConversaParaOLado[] | null;
  pedidos: PedidoParaOLado[];
  trabalhosClyon: TrabalhoClyonParaOLado[];
  /**
   * d15 (13-11-2026): os contratados do modelo novo sem «Está feito», lidos à
   * parte (`/api/admin/negociacoes/sem-fecho`, todos e não só os 60 da Mesa).
   * Um pedido que está aqui sai do grupo «data passada»: é a mesma espera, dita
   * pela regra do modelo novo.
   */
  semFecho?: readonly TrabalhoParaOFecho[] | null;
  /**
   * d83 v2 (22-11-2026): os pedidos com o seguimento do cliente a correr
   * (`pedidosEmSeguimentoActivo`, a mesma conta do `emCurso` da Mesa). Saem
   * dos grupos de `GRUPOS_QUE_O_SEGUIMENTO_TIRA`. Sem a lista, conta-se como antes.
   */
  emSeguimento?: readonly PedidoEmSeguimento[] | null;
  /** d102 (a): os pedidos sem propostas, lidos à parte (todos os dos últimos 30 dias). */
  semPropostas?: readonly SemPropostasParaOLado[] | null;
  /** d14: as mudanças à hora sem o valor enviado há 3 h ou mais, lidas à parte. */
  mudancasSemValor?: readonly MudancaSemValorParaOLado[] | null;
  /** d17 (29-11-2026): o preço público das mudanças, para o texto-modelo dizer o «desde» das páginas. */
  precoDasMudancas?: PrecoPublicoDasMudancas | null;
  /**
   * d149 (29-11-2026): os trabalhos que passaram à equipa sem «Está feito»
   * (`/api/admin/negociacoes/sem-esta-feito`) — o parceiro foi perguntado e
   * não marcou. Ficam no «data passada», com a linha a dizê-lo.
   */
  semEstaFeito?: readonly SemEstaFeitoParaOLado[] | null;
  agora: Date;
}): GrupoDoNossoLado[] {
  const porEspera = (l: LinhaDoNossoLado[]) =>
    [...l].sort((a, b) => {
      if (a.tipo === "conversa") {
        const antigaA = a.esperaS > ESPERA_RECENTE_S;
        const antigaB = b.esperaS > ESPERA_RECENTE_S;
        if (antigaA !== antigaB) return antigaA ? 1 : -1;
        if (antigaA) return a.esperaS - b.esperaS;
      }
      return b.esperaS - a.esperaS;
    });
  const semFecho = linhasDoFecho(fontes.semFecho ?? [], fontes.agora);
  const noFecho = new Set(semFecho.map((l) => l.pedidoId ?? -1));
  const grupos: Array<[TipoDoNossoLado, LinhaDoNossoLado[]]> = [
    ["conversa", fontes.conversas ? conversasDoNossoLado(fontes.conversas) : []],
    ["preco_clyon", precosClyonDoNossoLado(fontes.trabalhosClyon, fontes.agora)],
    ["propostas", propostasDoNossoLado(fontes.pedidos, fontes.agora)],
    ["data_passada", comOsSemEstaFeito(datasPassadasDoNossoLado(fontes.pedidos, fontes.trabalhosClyon, fontes.agora), fontes.semEstaFeito ?? [], fontes.agora).filter((l) => !noFecho.has(l.pedidoId ?? -1))],
    ["sem_resposta", semRespostaDoNossoLado(fontes.pedidos, fontes.agora)],
    ["sem_fecho", semFecho],
    ["sem_propostas", semPropostasDoNossoLado(fontes.semPropostas ?? [], fontes.agora)],
    ["mudanca_sem_valor", mudancasSemValorDoNossoLado(fontes.mudancasSemValor ?? [], fontes.agora, fontes.precoDasMudancas)],
  ];
  return grupos.map(([tipo, linhas]) => ({
    tipo,
    titulo: TITULOS_DO_NOSSO_LADO[tipo],
    linhas: porEspera(semOsEmSeguimento(linhas, fontes.emSeguimento, fontes.agora)),
  }));
}
