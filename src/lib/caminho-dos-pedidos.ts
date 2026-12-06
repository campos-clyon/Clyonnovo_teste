/**
 * O CAMINHO DOS PEDIDOS, NOS LEADS — d239 (CEO e dono, 06-12-2026).
 *
 * «Temos de ter os dados: quantos pedidos chegaram, quantos foram contratados,
 * quantos concluídos, quantos cancelados e porquê, quantos arquivados e
 * porquê, quantos tiveram reclamação, quantos tiveram uma impressão positiva.»
 *
 * Esta é a conta, PURA (sem base, sem relógio escondido): recebe os pedidos já
 * lidos (`caminho-dos-pedidos-na-base.ts`) e devolve o funil, os motivos de
 * perda e a conta que fecha. Só números e números de pedido — nunca nomes,
 * telefones nem valores em dinheiro.
 *
 * AS REGRAS
 *  - O período conta pelo DIA EM QUE O PEDIDO CHEGOU (hora de Lisboa). Cada
 *    caixa diz o que aconteceu, até hoje, aos pedidos que chegaram nele.
 *  - Ficam fora: as contas de teste (nome ou email de teste, ou só parceiros
 *    de teste — o «Fred Teste») e os «repetidos» (contados à parte).
 *  - O funil é cumulativo: quem chegou a um passo também passou pelos de
 *    antes (pago ⇒ concluído ⇒ contratado ⇒ proposta ao cliente ⇒ com
 *    propostas). Um trabalho combinado pela equipa sem proposta na
 *    plataforma conta assim nos passos de cima.
 *  - Cada pedido tem UM estado final, e a conta fecha:
 *      chegaram = em curso + contratados por fazer + concluídos + cancelados + arquivados.
 *  - CANCELADO FICA CANCELADO (d27): só deixa de o ser se o trabalho foi
 *    confirmado ou pago. Um arquivado com o trabalho feito conta como
 *    concluído (arrumar a Mesa não desfaz um trabalho).
 *  - Um motivo que não foi gravado diz-se «sem motivo gravado» — nunca se
 *    empurra para outro.
 */
import { grupoDoServico } from "./service-categories";
import { ORDEM_DOS_CANAIS, NOME_DO_CANAL, type Canal } from "./origens-dos-clientes";
import { temposDasPropostas, type TemposDasPropostas } from "./tempos-das-propostas";
import { diaEmLisboa, inicioDoDiaEmLisboa, inicioDoPeriodoEmLisboa, primeiroDoMesSeguinte } from "./hora-de-lisboa";

/* ───────────────────────────── os períodos ───────────────────────────── */

/** O primeiro dia do «desde 1/11». */
export const PRIMEIRO_DIA_DO_CAMINHO = "2026-11-01";

export const PERIODOS_DO_CAMINHO = [
  { id: "7d", titulo: "7 dias" },
  { id: "30d", titulo: "30 dias" },
  { id: "desde-1-11", titulo: "Desde 1/11" },
] as const;

/** «7d», «30d», «desde-1-11» ou um mês, «mes-2026-11». */
export type PeriodoDoCaminho = (typeof PERIODOS_DO_CAMINHO)[number]["id"] | `mes-${string}`;

const MES = /^mes-(\d{4})-(0[1-9]|1[0-2])$/;

export function ePeriodoDoCaminho(v: unknown): v is PeriodoDoCaminho {
  return typeof v === "string" && (PERIODOS_DO_CAMINHO.some((p) => p.id === v) || MES.test(v));
}

/** O intervalo [desde, ate) de um período, em instantes (meia-noite de Lisboa). */
export function intervaloDoPeriodo(periodo: PeriodoDoCaminho, agora: Date): { desde: Date; ate: Date } {
  const m = MES.exec(periodo);
  if (m) {
    const dia = `${m[1]}-${m[2]}-01`;
    return { desde: inicioDoDiaEmLisboa(dia), ate: inicioDoDiaEmLisboa(primeiroDoMesSeguinte(dia)) };
  }
  if (periodo === "desde-1-11") return { desde: inicioDoDiaEmLisboa(PRIMEIRO_DIA_DO_CAMINHO), ate: agora };
  return { desde: inicioDoPeriodoEmLisboa(periodo, agora), ate: agora };
}

/** Os meses (do mais recente para o mais antigo) desde o mês do primeiro pedido até ao de hoje. */
export function mesesDesde(primeiro: Date | null, agora: Date): string[] {
  const hoje = diaEmLisboa(agora).slice(0, 7);
  const inicio = primeiro ? diaEmLisboa(primeiro).slice(0, 7) : hoje;
  const meses: string[] = [];
  let m = `${inicio}-01`;
  for (let i = 0; i < 120 && m.slice(0, 7) <= hoje; i++) {
    meses.push(m.slice(0, 7));
    m = primeiroDoMesSeguinte(m);
  }
  return meses.reverse();
}

/* ───────────────────────────── os filtros ───────────────────────────── */

export const SERVICOS_DO_CAMINHO = [
  { id: "recolhas", titulo: "Recolhas e móveis" },
  { id: "esvaziamentos", titulo: "Esvaziamentos" },
  { id: "mudancas", titulo: "Mudanças" },
  { id: "manutencao_da_casa", titulo: "Manutenção da casa" },
  { id: "outros", titulo: "Outros" },
] as const;
export type ServicoDoCaminho = (typeof SERVICOS_DO_CAMINHO)[number]["id"];

export function eServicoDoCaminho(v: unknown): v is ServicoDoCaminho {
  return typeof v === "string" && SERVICOS_DO_CAMINHO.some((s) => s.id === v);
}

/** O grupo de um serviço do cliente, como o filtro o diz. */
export function servicoDoCaminho(servico: string | null | undefined): ServicoDoCaminho {
  const g = grupoDoServico(servico);
  return g === "recolhas" || g === "esvaziamentos" || g === "mudancas" || g === "manutencao_da_casa" ? g : "outros";
}

export function eCanalDoCaminho(v: unknown): v is Canal {
  return typeof v === "string" && (ORDEM_DOS_CANAIS as readonly string[]).includes(v);
}

export const CANAIS_DO_CAMINHO = ORDEM_DOS_CANAIS.map((id) => ({ id, titulo: NOME_DO_CANAL[id] }));

/* ───────────────────────────── os pedidos ───────────────────────────── */

/** Por onde se arquivou sozinho (as rotinas que fecham um pedido sem resposta). */
export type RotinaDoArquivo = "pedir_o_que_falta" | "validade" | "seguimento";

/** Um pedido, já lido da base. */
export type PedidoNoCaminho = {
  id: number;
  criadoEm: Date | null;
  servico: string | null;
  canal: Canal;
  status: string | null;
  deTeste: boolean;
  /** A escolha da lista do fecho (d54): sem_resposta, preco, sem_parceiro, repetido, ja_nao_precisa, outro. */
  motivoDoFecho: string | null;
  /** O motivo escrito no cancelamento («O cliente escolheu outra empresa», ou texto da equipa). */
  motivoEscrito: string | null;
  /** O cliente cancelou ele próprio (link, app, WhatsApp) — a marca do pedido. */
  canceladoPeloCliente: boolean;
  /** O registo permanente diz que foi o cliente a cancelar (só para o motivo). */
  clienteCancelouNoRegisto?: boolean;
  /** O seguimento (d90) registou «quer cancelar». */
  canceladoNoSeguimento: boolean;
  /** A rotina que o arquivou, se foi uma. */
  arquivadoPor: RotinaDoArquivo | null;
  comPropostas: boolean;
  aoCliente: boolean;
  contratado: boolean;
  concluido: boolean;
  /** O trabalho foi confirmado (pelo cliente ou pela equipa) — o que tira um pedido dos cancelados. */
  confirmado: boolean;
  pago: boolean;
  /** Queixa na conversa ou passagem à equipa por queixa, depois de o pedido chegar. */
  queixa: boolean;
  /** As estrelas da avaliação ao parceiro (d223), 1–5. */
  estrelas: number | null;
  /** Recomendação enviada (d230). */
  recomendou: boolean;
  /** A 1.ª proposta de um parceiro e o primeiro momento com propostas no cliente (`tempos-das-propostas.ts`). */
  primeiraPropostaEm?: Date | null;
  aoClienteEm?: Date | null;
};

export type EstadoFinal = "em_curso" | "contratado_por_fazer" | "concluido" | "cancelado" | "arquivado";

const CANCELADO = new Set(["cancelado"]);
const ARQUIVADO = new Set(["arquivado", "rejeitado"]);

/** É um repetido: escolhido na lista do fecho, ou escrito no cancelamento. */
export function eRepetido(p: Pick<PedidoNoCaminho, "motivoDoFecho" | "motivoEscrito">): boolean {
  return p.motivoDoFecho === "repetido" || /^pedido repetido\.?$/i.test(String(p.motivoEscrito ?? "").trim());
}

/** O estado final de um pedido (um só). */
export function estadoFinal(p: PedidoNoCaminho): EstadoFinal {
  const status = String(p.status ?? "");
  if ((CANCELADO.has(status) || p.canceladoPeloCliente) && !p.confirmado && !p.pago) return "cancelado";
  if (ARQUIVADO.has(status) && !p.concluido && !p.pago) return "arquivado";
  if (p.concluido || p.pago || status === "concluido") return "concluido";
  if (p.contratado) return "contratado_por_fazer";
  return "em_curso";
}

/* ───────────────────────────── os motivos ───────────────────────────── */

export const CATEGORIAS_DA_PERDA = [
  { chave: "desistiu", rotulo: "O cliente desistiu ou já não precisa" },
  { chave: "outra_empresa", rotulo: "Já contratou outra empresa" },
  { chave: "preco", rotulo: "Preço" },
  { chave: "sem_resposta", rotulo: "Sem resposta do cliente" },
  { chave: "sem_parceiro", rotulo: "Sem parceiro na zona ou na data" },
  { chave: "fora_da_zona", rotulo: "Fora da zona" },
  { chave: "cliente_cancelou", rotulo: "O cliente cancelou (sem dizer porquê)" },
  { chave: "outro", rotulo: "Outro (escolhido pela equipa)" },
  { chave: "sem_motivo", rotulo: "Sem motivo gravado" },
] as const;
export type CategoriaDaPerda = (typeof CATEGORIAS_DA_PERDA)[number]["chave"];

export function rotuloDaPerda(c: CategoriaDaPerda): string {
  return CATEGORIAS_DA_PERDA.find((x) => x.chave === c)?.rotulo ?? c;
}

/** As frases da janela de cancelar (`MOTIVOS_DE_CANCELAMENTO`), cada uma na sua categoria. */
const FRASES: Readonly<Record<string, CategoriaDaPerda>> = {
  "o cliente desistiu": "desistiu",
  "o cliente já não precisa": "desistiu",
  "o cliente achou o preço alto": "preco",
  "a data não serviu ao cliente": "sem_parceiro",
  "o cliente escolheu outra empresa": "outra_empresa",
  "já foi feito por outra pessoa": "outra_empresa",
  "não conseguimos falar com o cliente": "sem_resposta",
  "o profissional não pode fazer": "sem_parceiro",
};

const DA_LISTA: Readonly<Record<string, CategoriaDaPerda>> = {
  ja_nao_precisa: "desistiu",
  preco: "preco",
  sem_resposta: "sem_resposta",
  sem_parceiro: "sem_parceiro",
  outro: "outro",
};

const FORA_DA_ZONA = /fora d[ao] (zona|[áa]rea)|\bzona de trabalho\b|\b200\s?km\b/i;
const OUTRA_EMPRESA = /\b(outra empresa|j[áa] contrat|j[áa] (foi|est[áa]) feito|outra pessoa)/i;

const limpo = (t: string | null | undefined) => String(t ?? "").replace(/\s+/g, " ").trim().replace(/\.$/, "");

const SUB_DAS_ROTINAS: Record<RotinaDoArquivo, string> = {
  pedir_o_que_falta: "«Pedir o que falta» sem resposta (três mensagens)",
  validade: "O orçamento passou a validade",
  seguimento: "Seguimento «vou pensar» sem resposta",
};

/** A categoria e o detalhe da perda de um pedido cancelado ou arquivado. */
export function motivoDaPerda(p: PedidoNoCaminho): { categoria: CategoriaDaPerda; detalhe: string } {
  const escrito = limpo(p.motivoEscrito);
  const frase = FRASES[escrito.toLowerCase()];
  if (frase) return { categoria: frase, detalhe: escrito };
  if (escrito && FORA_DA_ZONA.test(escrito)) return { categoria: "fora_da_zona", detalhe: "Escrito pela equipa" };
  if (escrito && OUTRA_EMPRESA.test(escrito)) return { categoria: "outra_empresa", detalhe: "Escrito pela equipa" };

  const daLista = p.motivoDoFecho ? DA_LISTA[p.motivoDoFecho] : undefined;
  const detalheDaOrigem = (): string => {
    if (p.arquivadoPor) return SUB_DAS_ROTINAS[p.arquivadoPor];
    if (p.canceladoNoSeguimento) return "O cliente disse no seguimento que queria cancelar";
    if (p.canceladoPeloCliente || p.clienteCancelouNoRegisto) return "Cancelado pelo próprio cliente";
    if (escrito) return "Escrito pela equipa";
    return "Escolhido na lista do fecho";
  };
  if (daLista) return { categoria: daLista, detalhe: detalheDaOrigem() };
  if (p.arquivadoPor) return { categoria: "sem_resposta", detalhe: SUB_DAS_ROTINAS[p.arquivadoPor] };
  if (p.canceladoNoSeguimento) return { categoria: "cliente_cancelou", detalhe: "O cliente disse no seguimento que queria cancelar" };
  if (p.canceladoPeloCliente || p.clienteCancelouNoRegisto) return { categoria: "cliente_cancelou", detalhe: "Cancelado pelo próprio cliente" };
  return { categoria: "sem_motivo", detalhe: escrito ? "Só texto livre, sem a escolha da lista" : "Sem nada escrito" };
}

/* ───────────────────────────── a conta ───────────────────────────── */

/** Uma caixa: quantos, e os números dos pedidos (para conferir à mão). */
export type Caixa = { n: number; ids: number[] };

export type PassoDoFunil = {
  id: "chegaram" | "comPropostas" | "aoCliente" | "contratados" | "concluidos" | "pagos";
  rotulo: string;
  caixa: Caixa;
  /** % face ao passo anterior (null no primeiro). */
  doAnterior: number | null;
  /** % face aos que chegaram. */
  dosChegados: number;
};

export type LinhaDoMotivo = {
  categoria: CategoriaDaPerda;
  rotulo: string;
  caixa: Caixa;
  /** % dos cancelados (ou dos arquivados). */
  percentagem: number;
  detalhes: Array<{ detalhe: string; caixa: Caixa; percentagem: number }>;
};

export type CaminhoDosPedidos = {
  periodo: PeriodoDoCaminho;
  desde: string;
  ate: string;
  funil: PassoDoFunil[];
  final: Record<EstadoFinal, Caixa>;
  /** A conta: chegaram = soma dos estados finais. */
  conta: { chegaram: number; soma: number; fecha: boolean };
  cancelados: {
    caixa: Caixa;
    dosChegados: number;
    motivos: LinhaDoMotivo[];
    /** Em que passo estava quando se cancelou. */
    antesDasPropostas: Caixa;
    comPropostas: Caixa;
    depoisDeContratado: Caixa;
  };
  arquivados: { caixa: Caixa; dosChegados: number; motivos: LinhaDoMotivo[] };
  /** As três maiores perdas (cancelados e arquivados juntos), por categoria. */
  ondeSePerde: Array<{ categoria: CategoriaDaPerda; rotulo: string; n: number; dosChegados: number }>;
  impressao: { reclamacoes: Caixa; positivas: Caixa; negativas: Caixa; recomendacoes: Caixa; avaliados: Caixa };
  foraDaConta: { repetidos: Caixa; deTeste: number };
  /** Quanto tempo até à 1.ª proposta e às propostas no cliente, e a conversão por esse tempo (R1). */
  tempos: TemposDasPropostas;
};

const pct = (parte: number, todo: number) => (todo > 0 ? Math.round((parte / todo) * 1000) / 10 : 0);
const caixa = (ids: number[]): Caixa => {
  const u = [...new Set(ids)].sort((a, b) => b - a);
  return { n: u.length, ids: u };
};

export type FiltrosDoCaminho = { servico?: ServicoDoCaminho | null; canal?: Canal | null };

/** Os pedidos que entram: do período, do serviço e do canal escolhidos. Os de teste e os repetidos saem depois, à parte. */
export function pedidosDoPeriodo(
  pedidos: readonly PedidoNoCaminho[],
  intervalo: { desde: Date; ate: Date },
  filtros: FiltrosDoCaminho = {},
): PedidoNoCaminho[] {
  return pedidos.filter((p) => {
    if (!p.criadoEm || p.criadoEm < intervalo.desde || p.criadoEm >= intervalo.ate) return false;
    if (filtros.servico && servicoDoCaminho(p.servico) !== filtros.servico) return false;
    if (filtros.canal && p.canal !== filtros.canal) return false;
    return true;
  });
}

function motivosDe(lista: readonly PedidoNoCaminho[]): LinhaDoMotivo[] {
  const porCategoria = new Map<CategoriaDaPerda, Map<string, number[]>>();
  for (const p of lista) {
    const { categoria, detalhe } = motivoDaPerda(p);
    const m = porCategoria.get(categoria) ?? new Map<string, number[]>();
    m.set(detalhe, [...(m.get(detalhe) ?? []), p.id]);
    porCategoria.set(categoria, m);
  }
  const total = lista.length;
  return [...porCategoria.entries()]
    .map(([categoria, m]) => {
      const ids = [...m.values()].flat();
      const n = ids.length;
      return {
        categoria,
        rotulo: rotuloDaPerda(categoria),
        caixa: caixa(ids),
        percentagem: pct(n, total),
        detalhes: [...m.entries()]
          .map(([detalhe, i]) => ({ detalhe, caixa: caixa(i), percentagem: pct(i.length, n) }))
          .sort((a, b) => b.caixa.n - a.caixa.n || a.detalhe.localeCompare(b.detalhe)),
      };
    })
    .sort((a, b) => b.caixa.n - a.caixa.n || (a.categoria === "sem_motivo" ? 1 : b.categoria === "sem_motivo" ? -1 : 0));
}

/**
 * O CAMINHO DOS PEDIDOS de um período. `pedidos` já filtrados pelo período e
 * pelos filtros (`pedidosDoPeriodo`); aqui saem os de teste e os repetidos.
 */
export function caminhoDosPedidos(
  pedidos: readonly PedidoNoCaminho[],
  periodo: PeriodoDoCaminho,
  intervalo: { desde: Date; ate: Date },
): CaminhoDosPedidos {
  const deTeste = pedidos.filter((p) => p.deTeste).length;
  const semTeste = pedidos.filter((p) => !p.deTeste);
  const repetidos = semTeste.filter(eRepetido);
  const reais = semTeste.filter((p) => !eRepetido(p));

  // O funil cumulativo: cada passo implica os de antes.
  const pago = (p: PedidoNoCaminho) => p.pago;
  const concluido = (p: PedidoNoCaminho) => pago(p) || p.concluido || String(p.status ?? "") === "concluido";
  const contratado = (p: PedidoNoCaminho) => concluido(p) || p.contratado;
  const aoCliente = (p: PedidoNoCaminho) => contratado(p) || p.aoCliente;
  const comPropostas = (p: PedidoNoCaminho) => aoCliente(p) || p.comPropostas;
  const passos: Array<[PassoDoFunil["id"], string, (p: PedidoNoCaminho) => boolean]> = [
    ["chegaram", "Chegaram", () => true],
    ["comPropostas", "Com propostas", comPropostas],
    ["aoCliente", "Propostas enviadas ao cliente", aoCliente],
    ["contratados", "Contratados (aceites)", contratado],
    ["concluidos", "Concluídos (feito)", concluido],
    ["pagos", "Pagos", pago],
  ];
  const chegaram = reais.length;
  const funil: PassoDoFunil[] = [];
  for (const [id, rotulo, chegou] of passos) {
    const c = caixa(reais.filter(chegou).map((p) => p.id));
    const anterior = funil[funil.length - 1];
    funil.push({
      id,
      rotulo,
      caixa: c,
      doAnterior: anterior ? pct(c.n, anterior.caixa.n) : null,
      dosChegados: pct(c.n, chegaram),
    });
  }

  const porEstado: Record<EstadoFinal, number[]> = {
    em_curso: [],
    contratado_por_fazer: [],
    concluido: [],
    cancelado: [],
    arquivado: [],
  };
  for (const p of reais) porEstado[estadoFinal(p)].push(p.id);
  const final = Object.fromEntries(Object.entries(porEstado).map(([k, v]) => [k, caixa(v)])) as Record<EstadoFinal, Caixa>;
  const soma = Object.values(final).reduce((s, c) => s + c.n, 0);

  const cancelados = reais.filter((p) => estadoFinal(p) === "cancelado");
  const arquivados = reais.filter((p) => estadoFinal(p) === "arquivado");

  // Onde se perde: cancelados e arquivados juntos, por categoria.
  const perdas = new Map<CategoriaDaPerda, number>();
  for (const p of [...cancelados, ...arquivados]) {
    const c = motivoDaPerda(p).categoria;
    perdas.set(c, (perdas.get(c) ?? 0) + 1);
  }
  const ondeSePerde = [...perdas.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([categoria, n]) => ({ categoria, rotulo: rotuloDaPerda(categoria), n, dosChegados: pct(n, chegaram) }));

  const avaliados = reais.filter((p) => p.estrelas != null && p.estrelas >= 1 && p.estrelas <= 5);

  return {
    periodo,
    desde: intervalo.desde.toISOString(),
    ate: intervalo.ate.toISOString(),
    funil,
    final,
    conta: { chegaram, soma, fecha: soma === chegaram },
    cancelados: {
      caixa: caixa(cancelados.map((p) => p.id)),
      dosChegados: pct(cancelados.length, chegaram),
      motivos: motivosDe(cancelados),
      antesDasPropostas: caixa(cancelados.filter((p) => !comPropostas(p)).map((p) => p.id)),
      comPropostas: caixa(cancelados.filter((p) => comPropostas(p) && !contratado(p)).map((p) => p.id)),
      depoisDeContratado: caixa(cancelados.filter(contratado).map((p) => p.id)),
    },
    arquivados: {
      caixa: caixa(arquivados.map((p) => p.id)),
      dosChegados: pct(arquivados.length, chegaram),
      motivos: motivosDe(arquivados),
    },
    ondeSePerde,
    impressao: {
      reclamacoes: caixa(reais.filter((p) => p.queixa).map((p) => p.id)),
      positivas: caixa(avaliados.filter((p) => (p.estrelas ?? 0) >= 4).map((p) => p.id)),
      negativas: caixa(avaliados.filter((p) => (p.estrelas ?? 0) <= 3).map((p) => p.id)),
      recomendacoes: caixa(reais.filter((p) => p.recomendou).map((p) => p.id)),
      avaliados: caixa(avaliados.map((p) => p.id)),
    },
    foraDaConta: { repetidos: caixa(repetidos.map((p) => p.id)), deTeste },
    tempos: temposDasPropostas(
      reais.map((p) => ({
        id: p.id,
        criadoEm: p.criadoEm,
        primeiraPropostaEm: p.primeiraPropostaEm ?? null,
        aoClienteEm: p.aoClienteEm ?? null,
        contratado: contratado(p),
        concluido: concluido(p),
      })),
    ),
  };
}

/** Uma linha do «mês a mês»: os grandes números de cada mês, com os mesmos filtros. */
export type LinhaDoMes = {
  mes: string;
  chegaram: number;
  contratados: number;
  concluidos: number;
  cancelados: number;
  arquivados: number;
  emCurso: number;
};

export function mesAMes(
  pedidos: readonly PedidoNoCaminho[],
  meses: readonly string[],
  agora: Date,
  filtros: FiltrosDoCaminho = {},
): LinhaDoMes[] {
  return meses.map((mes) => {
    const periodo = `mes-${mes}` as PeriodoDoCaminho;
    const intervalo = intervaloDoPeriodo(periodo, agora);
    const c = caminhoDosPedidos(pedidosDoPeriodo(pedidos, intervalo, filtros), periodo, intervalo);
    const passo = (id: PassoDoFunil["id"]) => c.funil.find((f) => f.id === id)?.caixa.n ?? 0;
    return {
      mes,
      chegaram: c.conta.chegaram,
      contratados: passo("contratados"),
      concluidos: passo("concluidos"),
      cancelados: c.final.cancelado.n,
      arquivados: c.final.arquivado.n,
      emCurso: c.final.em_curso.n + c.final.contratado_por_fazer.n,
    };
  });
}
