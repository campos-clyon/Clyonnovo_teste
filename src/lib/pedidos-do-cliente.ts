import { SQL_DO_VERIFICADO } from "@/lib/parceiro-verificado";
import { diasDeJson, diasPorExtenso } from "@/lib/varios-dias";
import { registoRealDeJson, registoRealEmPalavras } from "@/lib/registo-real";
import { FRASE_DO_ESTADO, estadoDoPedidoAoCliente, valorUnicoAceiteValido } from "./estado-do-pedido-ao-cliente";
import { aceitesDoValorUnico } from "./valor-unico-no-whatsapp-na-base";
import { valorUnicoDaLinha, valorUnicoParaOCliente } from "./valor-unico-ao-cliente";
import {
  ensureSimulatorOrdersTable,
  getPool,
  getSimulatorOrderById,
  marcarVistoPeloCliente,
  negociacoesDoPedido,
} from "@/lib/db";
import { negociacoesParaOCliente, temValorUnico } from "@/lib/negociacoes-para-o-cliente";
import { negociacaoParaAVista, QUANDO_EM_PALAVRAS, type NegociacaoDoCliente } from "@/lib/negociacao-na-vista";
import { negociacoesDaVistaDoCliente } from "@/lib/vista-do-pedido";
import { oQueOClienteVeDoParceiro } from "@/lib/pagar-ao-parceiro-para-o-cliente";
import { historicoParaOCliente, type EntradaParaOCliente, aClyonPrecisaDeSi, mensagensDoPedido } from "@/lib/historico-para-o-cliente";
import { lerBase, avisoDaBaseParaOCliente } from "@/lib/base-do-preco";
import { horasPrevistasDaLinha, diferencaEmPalavras } from "@/lib/horas-do-trabalho";
import { avisoDosItens, notaDoPrecoParaOCliente } from "@/lib/itens-a-mais";
import { nomeDoServico } from "@/lib/service-categories";
import { faseParaOCliente } from "@/lib/trabalho";
import { modeloDaLinha } from "@/lib/sem-factura";
import { temDividaDoProfissional } from "@/lib/divida-do-profissional";
import { lerForma } from "@/lib/forma-de-pagamento";
import { trabalhoQueSePodePagar } from "@/lib/acesso-ao-pagamento";
import { estadoDoPagamentoParaOCliente } from "@/lib/pagamento-para-o-cliente";
import { pagamentosDaNegociacao } from "@/lib/pagamentos-na-base";
import { NOME_DO_METODO, quantoOClientePaga } from "@/lib/eupago";
import { precoDaPropostaClyon } from "@/lib/proposta-clyon-ao-cliente";
import { fimDoTrabalhoClyonParaOCliente, type LinhaDoTrabalhoClyon } from "@/lib/fim-do-trabalho-clyon";
import { ORCAMENTOS_A_DISTANCIA, ORCAMENTO_A_DISTANCIA } from "@/lib/orcamento-a-distancia";
import { RECUSAR } from "@/lib/recusar-proposta";
import { legendaDaContraproposta } from "@/lib/frase-da-contraproposta";
import { AINDA_SEM_PROPOSTAS, ESTADO_ARQUIVADO, PEDIDO_ARQUIVADO } from "@/lib/promessas-publicas";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { negociacaoParaOEcra } from "@/lib/negociacao-no-ecra";
import { alteracoesParaAApp, faseDaAlteracao } from "@/lib/alteracoes-do-cliente";
import {
  RODAPE_DO_PEDIDO,
  rodapeDoPedido,
  acessoDoPedido,
  atalhosDaContraproposta,
  dataPreferidaTexto,
  fotografiasDoPedido,
  repeticaoEmPalavras,
  responderamEmPalavras,
  videosDoPedido,
} from "@/lib/pedido-completo-para-a-app";
import {
  contratadoDaLinha,
  diaCurtoEmLisboa,
  esperaPeloCliente,
  isoOuNulo,
  negociacaoParaAApp,
  novidadeDoPedido,
  pedidoFechado,
  pesoDaNovidade,
  quandoEmLisboa,
  textosDaConta,
  type ContratadoDoPedido,
} from "@/lib/pedido-para-a-app";
import { estadoDoPedido } from "./estado-do-pedido";
import { instanteDaBase } from "@/lib/hora-de-lisboa";
import { precoEmTresLinhas } from "@/lib/preco-em-tres-linhas";
import { TAXA_IVA } from "@/lib/taxas-plataforma";
import { cartaoDePagarSemConta, vistoParaQuemTemALigacao } from "@/lib/pagar-so-com-o-link";
import { METODO_TRANSFERENCIA } from "@/lib/transferencia-bancaria";
import { TRANSFERENCIA_BANCARIA } from "@/lib/palavras-do-pagamento";
import { fraseSobreAsPropostas } from "@/lib/porque-as-propostas";

/**
 * OS PEDIDOS DO CLIENTE, PARA A APP — a lista (R4) e o pedido (R5). d8,
 * 28-10-2026.
 *
 * Só os pedidos do email da sessão, sempre: quem chama passa o email de
 * `emailDoCliente` e nunca outro. «Não existe» e «não é seu» dão o mesmo
 * `null` — distinguir dizia a quem tenta que aquele número existe.
 *
 * As negociações passam pela regra de todas as portas
 * (`negociacoesParaOCliente`) e pela conversão da página e da conta
 * (`negociacaoParaAVista`); o histórico pela lista fechada
 * (`historicoParaOCliente`). O texto do dinheiro sai de `pedido-para-a-app.ts`.
 */

export const PEDIDOS_POR_PAGINA = 20;

const emEuros = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;

function doEmail(pedido: { contactEmail?: string | null } | null | undefined, email: string): boolean {
  return !!pedido && (pedido.contactEmail ?? "").trim().toLowerCase() === email.trim().toLowerCase();
}

function eCancelado(status: unknown, canceladoPeloCliente: unknown): boolean {
  return ["cancelado", "rejeitado", "arquivado"].includes(String(status ?? "")) || Number(canceladoPeloCliente) === 1;
}

/** A linha crua de uma negociação, o bastante para o estado e para a conversão. */
type LinhaCrua = Record<string, unknown> & {
  id: number;
  estado: string;
  pedidoId?: number;
  ofertaClyon?: unknown;
  profissionalNome?: unknown;
  dataCombinada?: Date | string | null;
  execucaoEnviadaEm?: Date | string | null;
  confirmadoEm?: Date | string | null;
  pagoEm?: Date | string | null;
};

/** Quem tem o trabalho: a negociação fechada que o cliente vê, ou — num Trabalho CLYON — a da oferta. */
function contratadoDe(
  trabalhoClyon: boolean,
  cruas: LinhaCrua[],
  visiveis: NegociacaoDoCliente[],
  pedidoConcluido = false,
): ContratadoDoPedido | null {
  if (trabalhoClyon) {
    const a = cruas.find((n) => n.estado === "acordada");
    return a
      ? contratadoDaLinha({
          // Para o cliente, pago ao profissional antes de confirmar não fecha (BO27).
          fase: faseParaOCliente({
            estado: a.estado,
            execucaoEnviadaEm: a.execucaoEnviadaEm,
            confirmadoEm: a.confirmadoEm,
            pagoEm: a.pagoEm,
            pedidoConcluido,
          }),
          profissionalNome: a.profissionalNome,
          dataCombinada: a.dataCombinada ?? null,
          aCaminhoEm: (a.aCaminhoEm as Date | string | null | undefined) ?? null,
          proximoEm: (a.proximoEm as Date | string | null | undefined) ?? null,
          chegouEm: (a.chegouEm as Date | string | null | undefined) ?? null,
          chegadaConfirmadaEm: (a.chegadaConfirmadaEm as Date | string | null | undefined) ?? null,
          provaJson: (a.provaJson as string | null | undefined) ?? null,
        })
      : null;
  }
  const a = visiveis.find((n) => n.estado === "acordada");
  return a ? contratadoDaLinha(a) : null;
}

/** O cliente tem uma referência por pagar deste trabalho? Nunca lança: na dúvida, não. */
async function temReferenciaPorPagar(n: NegociacaoDoCliente): Promise<boolean> {
  if (n.estado !== "acordada" || (n.fase !== "a_executar" && n.fase !== "a_confirmar")) return false;
  // Em dinheiro com IVA incluído o cliente não paga nada à CLYON: a referência é a dívida do profissional.
  if (temDividaDoProfissional(lerForma(n.formaDePagamento), modeloDaLinha(n, n.criadaEm))) return false;
  try {
    const linhas = await pagamentosDaNegociacao(n.id);
    return linhas.some((p) => p.estado === "pendente") && !linhas.some((p) => p.estado === "pago");
  } catch {
    return false;
  }
}

/** O que o resumo de um pedido lê da linha do pedido. */
export type PedidoParaOResumo = {
  id: unknown;
  status?: unknown;
  canceladoPeloCliente?: unknown;
  trabalhoClyon?: unknown;
  /** O valor único (d39): a marca `(o.valorUnicoCliente IS NOT NULL)` ou o valor. */
  valorUnico?: unknown;
  /** O cliente já aceitou o valor único (d53, 16-11-2026). */
  valorUnicoAceite?: boolean;
  baseDoPreco?: unknown;
  propostaEnviadaEm?: Date | string | null;
  precoAceiteEm?: Date | string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
  /** Para saber se a CLYON espera uma resposta dele (S18). */
  historyJson?: unknown;
  /** d197-F1: é a CLYON que responde por ele (`quemNegoceia` = «clyon»). Só a Vitória o passa; a app e a conta não. */
  aClyonResponde?: boolean;
};

function ms(v: unknown): number {
  const d = instanteDaBase((v as Date | string | null | undefined) ?? null);
  return d ? d.getTime() : 0;
}

/**
 * O ESTADO E A NOVIDADE DE UM PEDIDO — UMA SÓ CONTA (d8 fase 2, S9). A lista
 * da app (R4), o pedido da app (R5) e a conta do site leem o estado por aqui:
 * o mesmo pedido diz o mesmo em todo o lado. Devolve também as negociações que
 * o cliente vê (pela regra de todas as portas) e a última actividade, para a
 * ordem da lista.
 */
export async function resumoDoPedidoParaOCliente(
  r: PedidoParaOResumo,
  cruas: LinhaCrua[],
  agora: Date = new Date(),
): Promise<{
  estadoTexto: string;
  /** d197-F1: a fase da fonte única (`estado-do-pedido.ts`). */
  fase: import("./estado-do-pedido").FaseDoPedido;
  novidade: string | null;
  ultimaActividade: number;
  visiveis: NegociacaoDoCliente[];
  precisaDeSi: boolean;
}> {
  const trabalhoClyon = Number(r.trabalhoClyon) === 1 || r.trabalhoClyon === true;
  const porCarga = lerBase(r.baseDoPreco) === "carga";
  const porHora = lerBase(r.baseDoPreco) === "hora";
  const horasPrevistas = porHora ? horasPrevistasDaLinha(r as unknown as Record<string, unknown>) : null;
  const visiveis = negociacoesParaOCliente(cruas, trabalhoClyon, r.valorUnico).map((n) =>
    negociacaoParaAVista(n as LinhaCrua & { estado: string; id: number }, { porCarga, porHora, horasPrevistas, agora, pedidoConcluido: r.status === "concluido" }),
  );
  const cancelado = eCancelado(r.status, r.canceladoPeloCliente);
  const contratado = contratadoDe(trabalhoClyon, cruas, visiveis, r.status === "concluido");
  const precoEnviado = trabalhoClyon && !!r.propostaEnviadaEm;
  const precoAceite = trabalhoClyon && !!r.precoAceiteEm;
  const acordada = visiveis.find((n) => n.estado === "acordada") ?? null;
  const precisaDeSi = !cancelado && aClyonPrecisaDeSi(r.status, r.historyJson);
  // d197-F1: pela fonte única — a frase ao cliente é a da tabela S9, e a fase vem com ela.
  const estado = estadoDoPedido({
    precisaDeSi,
    status: r.status as string | null,
    canceladoPeloCliente: r.canceladoPeloCliente,
    trabalhoClyon,
    contratado,
    comPropostas: visiveis.filter((n) => n.estado === "aberta" || n.estado === "aguarda_contratacao").length,
    enviado: cruas.length > 0,
    precoEnviado,
    precoAceite,
    valorUnico: temValorUnico(r.valorUnico),
    valorUnicoAceite: r.valorUnicoAceite === true,
    aClyonResponde: r.aClyonResponde === true,
  });
  const estadoTexto = estado.frases.cliente;
  const novidade = cancelado
    ? null
    : novidadeDoPedido({
        precisaDeSi,
        ajustePorResponder: Boolean(acordada?.ajuste?.pendente),
        porConfirmar: acordada?.fase === "a_confirmar",
        porPagar: acordada ? await temReferenciaPorPagar(acordada) : false,
        precoPorResponder: precoEnviado && !precoAceite && !contratado,
        propostasPorResponder: trabalhoClyon ? 0 : visiveis.filter((n) => esperaPeloCliente(n, agora)).length,
      });
  const ultimaActividade = Math.max(
    ms(r.createdAt),
    ms(r.updatedAt),
    ms(r.propostaEnviadaEm),
    ms(r.precoAceiteEm),
    ...cruas.map((n) => ms(n.updatedAt)),
  );
  return { estadoTexto, fase: estado.fase, novidade, ultimaActividade, visiveis, precisaDeSi };
}

/**
 * A ORDEM DA LISTA (E2): com novidade em cima, pela ordem do que urge; depois
 * os outros em aberto, pela última actividade; no fim os fechados (Concluído,
 * Cancelado), do mais recente para trás. O id desempata, para a ordem ser a
 * mesma de página para página.
 */
export function compararPedidosDaLista(
  a: { id: number; estadoTexto: string; novidade: string | null; ultimaActividade: number },
  b: { id: number; estadoTexto: string; novidade: string | null; ultimaActividade: number },
): number {
  const fa = pedidoFechado(a.estadoTexto) ? 1 : 0;
  const fb = pedidoFechado(b.estadoTexto) ? 1 : 0;
  if (fa !== fb) return fa - fb;
  if (!fa) {
    const pa = pesoDaNovidade(a.novidade);
    const pb = pesoDaNovidade(b.novidade);
    if (pa !== pb) return pa - pb;
  }
  if (a.ultimaActividade !== b.ultimaActividade) return b.ultimaActividade - a.ultimaActividade;
  return b.id - a.id;
}

/** Um cliente tem poucos pedidos: ordenam-se todos e pagina-se depois. */
const MAXIMO_DE_PEDIDOS_DA_LISTA = 500;

/**
 * O CLIENTE LEU ESTAS PROPOSTAS (S11) — a app (R5), a página do link e a conta.
 * Só as que ele vê (as que passaram pela regra de todas as portas). Nunca
 * lança: é uma medida, e não pode estragar a leitura.
 */
export async function marcarVistasPeloCliente(ids: number[]): Promise<void> {
  try {
    await marcarVistoPeloCliente(ids);
  } catch (err) {
    console.error("[visto-pelo-cliente]", err instanceof Error ? err.message : err);
  }
}

// ── R4 — a lista ────────────────────────────────────────────────────────────

export type PedidoNaLista = {
  id: number;
  servico: string;
  cidade: string | null;
  criadoEm: string | null;
  criadoEmTexto: string | null;
  estadoTexto: string;
  novidade: string | null;
  trabalhoClyon: boolean;
  /** A primeira fotografia do pedido, para o cartão (S22). */
  fotografia: string | null;
};

/** Os separadores da lista, os mesmos da conta do site (S22, 29-10-2026). */
export const FILTROS_DA_LISTA = ["todos", "em_aberto", "concluidos", "cancelados"] as const;
export type FiltroDaLista = (typeof FILTROS_DA_LISTA)[number];

export function noFiltro(estadoTexto: string, filtro: FiltroDaLista): boolean {
  if (filtro === "concluidos") return estadoTexto === "Concluído";
  if (filtro === "cancelados") return estadoTexto === "Cancelado" || estadoTexto === "Arquivado";
  if (filtro === "em_aberto") return estadoTexto !== "Concluído" && estadoTexto !== "Cancelado" && estadoTexto !== "Arquivado";
  return true;
}

export async function listaDosPedidosDoCliente(
  email: string,
  pagina: number,
  agora: Date = new Date(),
  filtro: FiltroDaLista = "todos",
): Promise<{ pedidos: PedidoNaLista[]; pagina: number; paginas: number; total: number }> {
  const emailNorm = email.trim().toLowerCase();
  await ensureSimulatorOrdersTable();
  const pool = await getPool();
  if (!pool) throw new Error("[pedidos-do-cliente] base de dados indisponível");

  const [linhas] = (await pool.execute(
    `SELECT o.id, o.serviceType, o.city, o.status, o.createdAt, o.updatedAt, o.canceladoPeloCliente, o.baseDoPreco,
            -- Só a marca: o valor fixo é o que a CLYON paga ao profissional.
            (o.valorFixoClyon IS NOT NULL) AS trabalhoClyon,
            -- O valor único (d39): só a marca, para as propostas não saírem.
            (o.valorUnicoCliente IS NOT NULL) AS valorUnico,
            o.propostaEnviadaEm, o.precoAceiteEm,
            -- Só para saber se a CLYON espera resposta dele (S18): não sai para a app.
            o.historyJson,
            -- Só para a primeira fotografia do cartão (S22).
            o.filesJson
       FROM simulatorOrders o
      WHERE LOWER(TRIM(o.contactEmail)) = ?
      ORDER BY o.createdAt DESC
      LIMIT ${MAXIMO_DE_PEDIDOS_DA_LISTA}`,
    [emailNorm],
  )) as [Array<Record<string, unknown>>, unknown];

  const ids = linhas.map((r) => Number(r.id)).filter((n) => Number.isInteger(n));
  const porPedido = new Map<number, LinhaCrua[]>();
  if (ids.length > 0) {
    const [negs] = (await pool.execute(
      `SELECT n.id, n.pedidoId, n.providerId, n.estado, n.valorAcordado, n.propostasJson,
              n.taxaCliente, n.formaDePagamento, n.createdAt, n.updatedAt, n.semFactura,
              n.execucaoEnviadaEm, n.provaJson, n.confirmadoEm, n.pagoEm, n.ajustesJson,
              n.estrelas, n.dataCombinada, n.aCaminhoEm, n.proximoEm, n.chegouEm, n.chegadaConfirmadaEm,
              -- As horas e os materiais de um trabalho por hora (31-10-2026).
              n.valorPorHora, n.horasInicioEm, n.horasFimEm, n.horasMinutos, n.horasFaturadas, n.valorDasHoras,
              n.horasMarcadasEm, n.horasConfirmadasEm, n.horasConfirmadasPor, n.horasContestadasEm, n.horasContestacao,
              n.materiaisJson, n.materiaisUsadosJson,
              -- A folha da mudança (11-11-2026): a folha, o histórico e a tarifa (o mínimo de horas).
              n.folhaJson, n.folhaHistoricoJson, n.folhaNaMesaEm, n.tarifaCongeladaJson,
              -- Só para a regra a esconder (d33): não sai para o cliente.
              n.ofertaClyon,
              p.name AS profissionalNome, p.phone AS profissionalTelefone,
              p.regimeIva, p.guiaVerificadaEm,
              -- «verificado» só com as três confirmações (01-11-2026).
              ${SQL_DO_VERIFICADO} AS parceiroVerificado
         FROM negociacoes n
         JOIN providers p ON p.id = n.providerId
        WHERE n.pedidoId IN (${ids.map(() => "?").join(",")})
        ORDER BY n.updatedAt DESC`,
      ids,
    )) as [LinhaCrua[], unknown];
    for (const n of negs) {
      const k = Number(n.pedidoId);
      if (!porPedido.has(k)) porPedido.set(k, []);
      porPedido.get(k)!.push(n);
    }
  }

  // Os «sim» ao valor único que valem (d53): o estado da lista diz «Aceitou o valor…».
  const aceites = await aceitesDoValorUnico(
    linhas.filter((r) => temValorUnico((r as PedidoParaOResumo).valorUnico)).map((r) => Number(r.id)),
  );

  const todos = await Promise.all(
    linhas.map(async (r) => {
      const trabalhoClyon = Number(r.trabalhoClyon) === 1 || r.trabalhoClyon === true;
      const resumo = await resumoDoPedidoParaOCliente(
        { ...(r as PedidoParaOResumo), valorUnicoAceite: aceites.has(Number(r.id)) },
        porPedido.get(Number(r.id)) ?? [],
        agora,
      );
      const item: PedidoNaLista = {
        id: Number(r.id),
        servico: nomeDoServico(r.serviceType as string | null),
        cidade: (r.city as string | null) ?? null,
        criadoEm: isoOuNulo(r.createdAt as Date | string | null),
        criadoEmTexto: diaCurtoEmLisboa(r.createdAt as Date | string | null),
        estadoTexto: resumo.estadoTexto,
        novidade: resumo.novidade,
        trabalhoClyon,
        fotografia: fotografiasDoPedido(r.filesJson)[0] ?? null,
      };
      return { item, ultimaActividade: resumo.ultimaActividade };
    }),
  );
  todos.sort((a, b) =>
    compararPedidosDaLista(
      { ...a.item, ultimaActividade: a.ultimaActividade },
      { ...b.item, ultimaActividade: b.ultimaActividade },
    ),
  );

  const filtrados = todos.filter((t) => noFiltro(t.item.estadoTexto, filtro));
  const total = filtrados.length;
  const paginas = Math.max(1, Math.ceil(total / PEDIDOS_POR_PAGINA));
  const estaPagina = Math.min(Math.max(1, Math.floor(pagina) || 1), paginas);
  const inicio = (estaPagina - 1) * PEDIDOS_POR_PAGINA;
  const pedidos = filtrados.slice(inicio, inicio + PEDIDOS_POR_PAGINA).map((t) => t.item);

  return { pedidos, pagina: estaPagina, paginas, total };
}

// ── R5 — o pedido ───────────────────────────────────────────────────────────

/** O pagamento de um trabalho fechado, em texto — o mesmo estado do `GET /api/pagamentos`. Exportado para o teste que compara os dois (d13). */
export async function pagamentoParaAApp(pedidoId: number, n: NegociacaoDoCliente, email: string) {
  if (n.estado !== "acordada" || n.fase === "a_negociar") return null;
  const acesso = await trabalhoQueSePodePagar(pedidoId, n.id, { email, soParaVer: true });
  if (!acesso.ok) return null;
  const e = await estadoDoPagamentoParaOCliente(acesso.trabalho);
  const pago = e.doCliente ? e.pagamentos.find((p) => p.estado === "pago") ?? null : null;
  /*
   * O SEM IVA AO LADO — 30-10-2026 (verificação dos pagamentos da app). Com
   * IVA incluído, a app mostrava só «452,03 €»; o site e a regra do dono
   * (03-10-2026) dizem o sem IVA ao lado, nunca sozinho. A conta é a mesma do
   * servidor (`quantoOClientePaga` sem fatura no modelo antigo = o sem IVA).
   */
  const semIva = quantoOClientePaga(acesso.trabalho.acordado, acesso.trabalho.taxas, "sem_iva", false);
  const comIvaESemIva = (comIva: number) => (e.ivaIncluido ? `${emEuros(comIva)} (${emEuros(semIva)} sem IVA)` : emEuros(comIva));
  /*
   * O MODELO DE 15-11 NA APP — d17 (13-11-2026). O mesmo bloco «Pagar a …» do
   * site (`oQueOClienteVeDoParceiro`, o que a rota /api/pagamentos/ao-parceiro
   * devolve): o total pelo regime do parceiro, quem passa a fatura, o IBAN e o
   * MB WAY (só aqui, depois de contratar), as formas que ele pode receber e as
   * faturas. As apps instaladas lêem-no sem update; `null` fora do modelo novo.
   */
  const aoParceiro = e.pagaAoParceiro ? await oQueOClienteVeDoParceiro(acesso.trabalho) : null;
  const totalDoParceiro = aoParceiro?.conta?.total ?? null;
  const semIvaDoParceiro = aoParceiro?.conta?.semIva ?? null;
  return {
    disponivel: e.disponivel,
    // Com um acordo final (d78): o valor acordado e a frase que ocupa o lugar do botão (d1, 22/11).
    acordoFinal: e.acordoFinal ? { valor: e.acordoFinal.valor, valorTexto: emEuros(e.acordoFinal.valor), frase: e.acordoFinal.frase } : null,
    // d3 (23-11-2026): no modelo de 15-11 o «pago» é o «Recebi» do parceiro (o registo), nunca um palpite.
    pago: aoParceiro ? aoParceiro.registo.pago : e.doCliente && e.pago,
    pagoEmTexto: aoParceiro ? (aoParceiro.registo.parceiroConfirmouEm ? quandoEmLisboa(aoParceiro.registo.parceiroConfirmouEm) : null) : pago ? quandoEmLisboa(pago.pagoEm) : null,
    // O instante, para o passo a passo da app de cliente («Pago · hoje, 17:42», 02-11-2026).
    pagoEm: aoParceiro ? aoParceiro.registo.parceiroConfirmouEm : pago ? isoOuNulo(pago.pagoEm) : null,
    // Em dinheiro com IVA incluído paga tudo ao profissional, no local: a
    // referência que exista é a dívida DELE, e não sai para o cliente.
    // No modelo novo (d17) não é «em dinheiro»: paga ao parceiro como escolher — ver `aoParceiro`.
    emDinheiroAoProfissional: !e.doCliente && !e.pagaAoParceiro,
    pendentes: e.doCliente
      ? e.pagamentos
          .filter((p) => p.estado === "pendente")
          .map((p) => ({
            metodo: p.metodo,
            metodoTexto: String(p.metodo) === METODO_TRANSFERENCIA ? TRANSFERENCIA_BANCARIA : NOME_DO_METODO[p.metodo] ?? p.metodo,
            entidade: p.entidade,
            referencia: p.referencia,
            // O valor da referência é o que o banco pede; o sem IVA vai ao lado quando é este trabalho com IVA.
            valorTexto: p.comFactura && Number(p.valor) === e.valores.comFactura ? comIvaESemIva(Number(p.valor)) : emEuros(Number(p.valor)),
            expiraEm: isoOuNulo(p.expiraEm),
            expiraEmTexto: quandoEmLisboa(p.expiraEm),
          }))
      : [],
    /*
     * A TRANSFERÊNCIA, COMO NO SITE — 07-11-2026 (d13). Os dois campos do
     * `GET /api/pagamentos`, tal e qual: os dados para transferir (ou `null`
     * quando não se oferece) e se o cliente já a escolheu e ela está por
     * receber. Com `aEsperaDaTransferencia`, a app mostra «À espera da
     * transferência» em vez de oferecer o MB WAY e o Multibanco como se nada
     * estivesse feito — o cliente não paga duas vezes.
     */
    transferencia: e.transferencia,
    aEsperaDaTransferencia: e.aEsperaDaTransferencia,
    // O modelo de 15-11-2026 (d10): paga diretamente ao parceiro (a app mostra «Pagar a …»). Falso antes da data.
    pagaAoParceiro: e.pagaAoParceiro,
    aoParceiro,
    ivaIncluido: e.ivaIncluido || aoParceiro != null,
    valoresTexto:
      totalDoParceiro != null && semIvaDoParceiro != null
        ? { comFactura: `${emEuros(totalDoParceiro)} (${emEuros(semIvaDoParceiro)} sem IVA)`, semFactura: emEuros(semIvaDoParceiro) }
        : { comFactura: comIvaESemIva(e.valores.comFactura), semFactura: emEuros(e.valores.semFactura) },
    // «Serviço / IVA / Total a pagar» (02-11-2026): o mesmo desdobramento do bloco de pagar do site; o IVA é a diferença.
    conta: totalDoParceiro != null && semIvaDoParceiro != null
      ? precoEmTresLinhas(semIvaDoParceiro, totalDoParceiro, TAXA_IVA)
      : !e.ivaIncluido
      ? null
      : e.desdobramento
        ? precoEmTresLinhas(e.desdobramento.semIva, e.desdobramento.total, TAXA_IVA)
        : precoEmTresLinhas(semIva, e.valores.comFactura, TAXA_IVA),
    /*
     * A DIFERENÇA DAS HORAS — 31-10-2026. Num trabalho por hora, confirmadas as
     * horas: o que falta pagar (paga-se com `parte: "diferenca"`) ou o que a
     * CLYON lhe devolve. `null` nos outros.
     */
    diferenca:
      e.doCliente && e.diferenca
        ? {
            aPagar: e.diferenca.aPagar,
            aDevolver: e.diferenca.aDevolver,
            pago: e.diferenca.pago,
            texto: e.diferenca.aPagar > 0 ? diferencaEmPalavras(e.diferenca.aPagar, e.ivaIncluido) : null,
            devolverTexto:
              e.diferenca.aDevolver > 0
                ? `As horas confirmadas ficaram abaixo do que pagou: a CLYON devolve-lhe ${emEuros(e.diferenca.aDevolver)}.`
                : null,
            pendentes: e.diferenca.pagamentos
              .filter((p) => p.estado === "pendente")
              .map((p) => ({
                metodo: p.metodo,
                metodoTexto: NOME_DO_METODO[p.metodo] ?? p.metodo,
                entidade: p.entidade,
                referencia: p.referencia,
                valorTexto: emEuros(Number(p.valor)),
                expiraEm: isoOuNulo(p.expiraEm),
                expiraEmTexto: quandoEmLisboa(p.expiraEm),
              })),
          }
        : null,
  };
}

export async function pedidoDoClienteParaAApp(
  pedidoId: number,
  email: string,
  agora: Date = new Date(),
  /** O link aberto na app sem conta (S16): quem chama já confirmou a sessão de convidado para este pedido. */
  opcoes: { convidado?: boolean } = {},
) {
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) return null;
  const pedido = await getSimulatorOrderById(pedidoId);
  if (!pedido || (!opcoes.convidado && !doEmail(pedido, email))) return null;

  const o = pedido as typeof pedido & {
    taxaClyon?: string | number | null;
    precoClienteClyon?: string | number | null;
    canceladoPeloCliente?: unknown;
    propostaEnviadaEm?: Date | string | null;
    precoAceiteEm?: Date | string | null;
    alteracaoPendenteEm?: Date | string | null;
  };
  const trabalhoClyon = pedido.valorFixoClyon != null;
  const base = lerBase(pedido.baseDoPreco);
  const [cruas, negociacoes] = await Promise.all([
    negociacoesDoPedido(pedido.id) as Promise<LinhaCrua[]>,
    negociacoesDaVistaDoCliente(pedido, agora),
  ]);

  const contratado = contratadoDe(trabalhoClyon, cruas, negociacoes, pedido.status === "concluido");
  const cancelado = eCancelado(pedido.status, o.canceladoPeloCliente);
  // d130: atribuído sem o sim, com o sim pedido — o cliente ainda o pode dar na app.
  const faltaOSimDoCliente =
    trabalhoClyon && Boolean(contratado) && !o.precoAceiteEm
      ? await import("./sim-do-cliente-na-base")
          .then((m) => m.reservaDoPedido(pedido.id))
          .then((r) => r?.tipo === "falta_o_sim")
          .catch(() => false)
      : false;
  // d53: o «sim» ao valor único, se vale (posterior ao último envio).
  const valorUnicoAceite = valorUnicoAceiteValido(
    (pedido as { valorUnicoAceiteEm?: unknown }).valorUnicoAceiteEm,
    (pedido as { valorUnicoEm?: unknown }).valorUnicoEm,
  );
  // d53: pelas negociações todas (o portão da Mesa), como a página do pedido.
  const estadoDoPedido = trabalhoClyon || cancelado ? null : estadoDoPedidoAoCliente(pedido, cruas);
  // O estado em palavras, pela mesma conta da lista e da conta do site (S9).
  const resumo = await resumoDoPedidoParaOCliente(
    { ...(pedido as unknown as PedidoParaOResumo), trabalhoClyon, valorUnico: (pedido as { valorUnicoCliente?: unknown }).valorUnicoCliente ?? null, valorUnicoAceite },
    cruas,
    agora,
  );

  /*
   * Um Trabalho CLYON: o preço que a CLYON fechou com ele (com IVA, e o sem IVA
   * ao lado) — SÓ DEPOIS DE ENVIADO (28-10-2026, S7). Antes, a equipa pode
   * ainda estar a acertá-lo, e a app diz «A CLYON está a rever o seu pedido.»
   */
  const enviadoEm = isoOuNulo(o.propostaEnviadaEm ?? null);
  const precoClyon = trabalhoClyon && enviadoEm
    ? precoDaPropostaClyon({
        valorFixo: Number(pedido.valorFixoClyon),
        taxa: o.taxaClyon == null ? null : Number(o.taxaClyon),
        precoAoCliente: o.precoClienteClyon == null ? null : Number(o.precoClienteClyon),
      })
    : null;

  const historico = (() => {
    const texto = historicoParaOCliente(pedido.historyJson, { trabalhoClyon });
    let lista: EntradaParaOCliente[] = [];
    try {
      lista = texto ? (JSON.parse(texto) as EntradaParaOCliente[]) : [];
    } catch {
      lista = [];
    }
    return lista.map((e) => ({ ...e, quandoTexto: quandoEmLisboa(e.createdAt) }));
  })();

  const negociacoesNaApp = await Promise.all(
    negociacoes.map(async (n) => ({
      ...negociacaoParaAApp(n, base, agora),
      ...(() => {
        /*
         * S22 (29-10-2026): a linha do tempo da proposta, os atalhos da
         * contraproposta e as duas entregas dos antigos em dinheiro — as mesmas
         * contas do site (`negociacaoParaOEcra`), já no preço do cliente.
         */
        const ecra = negociacaoParaOEcra(n, base, agora, pedido.id);
        return {
          historico: ecra.historico,
          emDuasEntregas: ecra.emDuasEntregas,
          atalhos: ecra.esperaPorSi && n.estado === "aberta" ? atalhosDaContraproposta(ecra.valores?.aPagar) : [],
          // A legenda da contraproposta, a mesma do site (d8, 31-10-2026): `frase-da-contraproposta.ts`.
          proporAjuda: legendaDaContraproposta({ porHora: !!ecra.horas, ivaIncluido: ecra.valores?.ivaIncluido, minimoHoras: ecra.horas?.minimoHoras }),
        };
      })(),
      // O convidado não paga (R15): vê o estado na própria negociação, sem referência criada aqui.
      pagamento: opcoes.convidado ? null : await pagamentoParaAApp(pedido.id, n, email).catch((err) => {
        console.error("[pedidos-do-cliente] pagamento:", err instanceof Error ? err.message : err);
        return null;
      }),
    })),
  );

  /*
   * O FIM DE UM TRABALHO CLYON (d6, 31-10-2026): o dia, o pagamento, «a CLYON
   * confirma» e a avaliação — só a parte do cliente (`fim-do-trabalho-clyon.ts`).
   * O pagamento é o mesmo estado das outras portas, no preço dele com IVA; o
   * convidado não paga (R15).
   */
  // d204: com as horas do Trabalho CLYON à hora, quando marcadas.
  const fim = trabalhoClyon
    ? await (await import("@/lib/horas-no-servidor")).comAsHorasDoTrabalhoClyon(
        fimDoTrabalhoClyonParaOCliente(o as { valorFixoClyon?: unknown; taxaClyon?: unknown }, cruas as unknown as LinhaDoTrabalhoClyon[]),
        cruas as unknown as Array<Record<string, unknown>>,
      )
    : null;
  const fimClyon = fim
    ? {
        ...fim,
        pagamento:
          !opcoes.convidado && fim.podePagar
            ? await pagamentoParaAApp(pedido.id, { id: fim.negociacaoId, estado: "acordada", fase: fim.fase } as unknown as NegociacaoDoCliente, email).catch(
                (err) => {
                  console.error("[pedidos-do-cliente] pagamento do Trabalho CLYON:", err instanceof Error ? err.message : err);
                  return null;
                },
              )
            : null,
      }
    : null;

  const status = String(pedido.status ?? "");
  const fechado = contratado && (contratado.fase === "confirmado" || contratado.fase === "pago");
  // A primeira leitura das propostas pela app (S11).
  await marcarVistasPeloCliente(negociacoes.map((n) => n.id));
  // d46 (02-12-2026): «Esta proposta é válida até …» — a mesma frase da conta do site; nunca lança, e sem validade a correr fica nula.
  const validadeDaProposta = await import("./validade-do-orcamento-na-base")
    .then((m) => m.validadeDosPedidosParaOCliente([pedido.id], agora))
    .then((v) => v.get(pedido.id) ?? null)
    .catch(() => null);

  return {
    pedido: {
      id: pedido.id,
      servico: nomeDoServico(pedido.serviceType),
      estadoTexto: resumo.estadoTexto,
      // Arquivado pelo seguimento (d83): a frase da Vitória, para a app a mostrar por baixo do estado (d1 de 22/11).
      estadoFrase: resumo.estadoTexto === ESTADO_ARQUIVADO ? PEDIDO_ARQUIVADO : null,
      validadeDaProposta,
      // A morada é dele: foi ele que a escreveu.
      morada: pedido.address ?? null,
      /*
       * O telefone do pedido, para o MB WAY vir preenchido como no site (d8,
       * 31-10-2026; o site usa o mesmo `contactPhone`). Também foi ele que o
       * escreveu. O convidado não o vê: a vista dele tem a sua própria lista.
       */
      telefone: pedido.contactPhone ?? null,
      cidade: pedido.city ?? null,
      quando: pedido.urgency ? (QUANDO_EM_PALAVRAS[pedido.urgency] ?? null) : null,
      // d2 (23-11-2026): é a descrição dele — com os contactos que escreveu (os parceiros leem a versão sem eles).
      descricao: (pedido as { descricaoComContactos?: string | null }).descricaoComContactos ?? pedido.description ?? null,
      fotos: fotografiasDoPedido(pedido.filesJson),
      // S22: os vídeos à parte (a app abre-os no navegador), o dia preferido, o acesso e a repetição.
      videos: videosDoPedido(pedido.filesJson),
      dataPreferidaTexto: dataPreferidaTexto((pedido as { dataAgendada?: Date | string | null }).dataAgendada ?? null),
      /*
       * d64 (18-11-2026): um trabalho em vários dias — «de segunda, 16, a quarta,
       * 18 de novembro», ou null num dia só. A app de cliente mostra-o como está.
       */
      diasDoTrabalhoTexto: (() => {
        const dias = diasDeJson((pedido as { diasDoTrabalhoJson?: string | null }).diasDoTrabalhoJson ?? null);
        return dias.length > 1 ? diasPorExtenso(dias) : null;
      })(),
      // d67: o que aconteceu — «feito a 17/11, das 13h às 19h, 1 h de pausa → 5 h», ou null.
      registoRealTexto: registoRealEmPalavras(registoRealDeJson((pedido as { registoRealJson?: string | null }).registoRealJson ?? null)) || null,
      acesso: acessoDoPedido(pedido as unknown as Parameters<typeof acessoDoPedido>[0]),
      repeticao: repeticaoEmPalavras((pedido as { recurrenceFrequency?: unknown }).recurrenceFrequency),
      /*
       * A CONVERSA COM A CLYON (S18, 29-10-2026): o pedido de mais detalhes, as
       * mensagens da CLYON e as respostas dele — «CLYON» ou «Eu», nunca o nome
       * de quem escreveu na equipa; a hora em Lisboa.
       */
      mensagens: mensagensDoPedido(pedido.historyJson).map((m) => ({ ...m, quandoTexto: quandoEmLisboa(m.em) })),
      precisaDeSi: resumo.precisaDeSi,
      // O que se pode alterar, e se há uma alteração à espera da CLYON (S17).
      alteracoes: alteracoesParaAApp({
        fase: faseDaAlteracao({
          status: pedido.status,
          canceladoPeloCliente: o.canceladoPeloCliente,
          trabalhoClyon,
          precoAceite: !!o.precoAceiteEm,
          contratado: cruas.some((n) => n.estado === "acordada"),
          enviado: cruas.length > 0,
        }),
        mudanca: pedido.serviceType === "mudanca",
        pendenteEm: o.alteracaoPendenteEm ?? null,
        contratadoCom: contratado?.profissionalNome ?? null,
      }),
      precisaFatura: Boolean(pedido.precisaFatura),
      precisaGuiaTransporte: Boolean(pedido.precisaGuiaTransporte),
      avisos: [
        // d209: numa mudança à hora, também a deslocação (a da referência; a do parceiro da lista é a dele).
        avisoDaBaseParaOCliente(base, null, pedido.serviceType ?? null, cruas.some((n) => (n as { tarifaCongeladaJson?: unknown }).tarifaCongeladaJson != null)),
        avisoDosItens(base, "cliente", pedido.serviceType ?? null)].filter(
        (a): a is string => typeof a === "string" && a.length > 0,
      ),
      criadoEm: isoOuNulo(pedido.createdAt),
      criadoEmTexto: diaCurtoEmLisboa(pedido.createdAt),
      trabalhoClyon,
      valorClyon:
        precoClyon && enviadoEm
          ? { ...textosDaConta(precoClyon, notaDoPrecoParaOCliente(base, "clyon", pedido.serviceType ?? null)), versao: enviadoEm }
          : null,
      /*
       * O VALOR ÚNICO (d39, 15-11-2026): enquanto a CLYON não escolheu o
       * parceiro, o cliente vê só este valor — as propostas não saem
       * (`negociacoesParaOCliente`). Null em todos os outros pedidos.
       */
      valorUnico: (() => {
        const v = valorUnicoDaLinha((pedido as { valorUnicoCliente?: unknown }).valorUnicoCliente);
        // Aceite (d53), sai: a app já instalada deixa de mostrar «Aceitar»; o estado diz «Aceitou o valor…».
        return v != null && !contratado && !trabalhoClyon && !valorUnicoAceite ? valorUnicoParaOCliente(v, base) : null;
      })(),
      // «Aceito este preço» (S7): quando o cliente o aceitou.
      precoAceiteEm: trabalhoClyon ? isoOuNulo(o.precoAceiteEm ?? null) : null,
      precoAceiteEmTexto: trabalhoClyon ? quandoEmLisboa(o.precoAceiteEm ?? null) : null,
      // O que a R8 aceita neste pedido: num Trabalho CLYON, aceitar o preço enviado e, depois de confirmado, avaliar (d6).
      accoes:
        trabalhoClyon && enviadoEm && !o.precoAceiteEm && !contratado && !cancelado
          ? ["aceitar_preco_clyon"]
          : // d130: atribuído sem o sim, com o sim pedido — ainda o pode dar.
            faltaOSimDoCliente && enviadoEm && !cancelado
            ? ["aceitar_preco_clyon"]
          : fimClyon?.podeAvaliar && !cancelado
            ? ["avaliar"]
            : [],
      // Quem faz um Trabalho CLYON, depois de escolhido (a CLYON já o diz ao cliente na adjudicação).
      quemFaz: trabalhoClyon && contratado ? contratado.profissionalNome || null : null,
      // E o resto, até à avaliação (d6, 31-10-2026): só a parte do cliente.
      fimClyon,
    },
    negociacoes: negociacoesNaApp,
    historico,
    podeCancelar: !trabalhoClyon && !cancelado && status !== "concluido" && !fechado,
    textos: {
      sobreAsPropostas: ORCAMENTOS_A_DISTANCIA,
      sobreOValorCombinado: ORCAMENTO_A_DISTANCIA,
      // «Recusar» (S8): as mesmas perguntas do site.
      recusar: { comOutras: RECUSAR.comOutras, semOutras: RECUSAR.semOutras },
      // À espera das primeiras propostas, com o prazo (d8, 31-10-2026): a mesma frase do /pedido/[token].
      aindaSemPropostas: AINDA_SEM_PROPOSTAS,
      /*
       * O ESTADO VERDADEIRO (d53, 16-11-2026): o mesmo do /pedido/[token] —
       * «a_conferir», «enviado», «valor_unico_em_preparacao» ou
       * «valor_unico_aceite» (null com o parceiro escolhido, ou com o valor
       * único por aceitar) — e a frase dele, para a app a mostrar sem propostas.
       */
      estado: estadoDoPedido,
      fraseDoEstado: estadoDoPedido ? FRASE_DO_ESTADO[estadoDoPedido] : null,
      // S22: o rodapé do site e o título das propostas.
      rodape: trabalhoClyon ? RODAPE_DO_PEDIDO : rodapeDoPedido(agoraDoModelo()),
      responderam: responderamEmPalavras(negociacoes.filter((n) => n.estado === "aberta" || n.estado === "aguarda_contratacao").length),
      /*
       * d223 (05-12-2026): «Porque é que os valores das propostas são tão diferentes?» — a frase única
       * (`porque-as-propostas.ts`, a mesma do site e da Vitória), só com 2 ou mais propostas à vista
       * (as mesmas que o «responderam» conta); null nas outras. A app mostra-a sem a copiar.
       */
      porqueAsPropostasSaoDiferentes: fraseSobreAsPropostas(negociacoes.filter((n) => n.estado === "aberta" || n.estado === "aguarda_contratacao").length),
    },
  };
}

export type PedidoNaApp = NonNullable<Awaited<ReturnType<typeof pedidoDoClienteParaAApp>>>;

/**
 * A VISTA DO CONVIDADO — 29-10-2026 (S16, R12 da Segurança). O link aberto na
 * app sem conta vê o pedido como o link do site: a ZONA e não a morada, e
 * nunca o telefone, o email ou o NIF. É uma lista própria de campos, escrita
 * aqui — não a vista da conta com campos tirados à mão: um campo novo na
 * vista da conta não chega ao convidado sem passar por aqui.
 */
export async function pedidoDoConvidadoParaAApp(
  pedidoId: number,
  agora: Date = new Date(),
  /** d215: o convidado já validado à porta da rota (`convidadoDoPedido`). Sem ele, nada de dados de pagamento. */
  convidado?: { pedidoId: number } | null,
) {
  const v = await pedidoDoClienteParaAApp(pedidoId, "", agora, { convidado: true });
  if (!v) return null;
  const p = v.pedido;
  // d4: o parceiro, o total e o caminho para criar conta (registar o pagamento é da conta).
  const contratada = v.negociacoes.find((n) => n.estado === "acordada" && n.novoModelo);
  const pagarSemConta = contratada ? cartaoDePagarSemConta(contratada.profissional.nome, contratada.novoModelo?.total ?? null) : null;
  // d215 (04-12-2026): a sessão de convidado nasce de uma ligação válida e morre
  // com ela — vê os dados para pagar ao parceiro CONTRATADO, só para ler, pela mesma
  // porta e a mesma lista de campos da ligação no site (`vistoParaQuemTemALigacao`).
  // Só a negociação acordada (a do contrato, ou a do Trabalho CLYON); qualquer falha
  // dá `null` — o cartão de criar conta fica.
  const negociacaoContratada = contratada?.id ?? (p.fimClyon as { negociacaoId?: number } | null | undefined)?.negociacaoId ?? null;
  const pagarComALigacao =
    convidado && Number(convidado.pedidoId) === Number(pedidoId) && negociacaoContratada != null
      ? await (async () => {
          const acesso = await trabalhoQueSePodePagar(pedidoId, Number(negociacaoContratada), { convidadoDoPedido: Number(convidado.pedidoId) });
          if (!acesso.ok || !acesso.trabalho.novoModelo || !acesso.trabalho.porLigacao) return null;
          return vistoParaQuemTemALigacao(await oQueOClienteVeDoParceiro(acesso.trabalho));
        })().catch((err) => {
          console.error("[pedidos-do-cliente] pagar com a ligação:", err instanceof Error ? err.message : err);
          return null;
        })
      : null;
  return {
    convidado: true as const,
    pedido: {
      id: p.id,
      servico: p.servico,
      estadoTexto: p.estadoTexto,
      zona: p.cidade,
      quando: p.quando,
      dataPreferidaTexto: p.dataPreferidaTexto,
      descricao: p.descricao,
      fotos: p.fotos,
      videos: p.videos,
      repeticao: p.repeticao,
      mensagens: p.mensagens,
      precisaDeSi: p.precisaDeSi,
      alteracoes: p.alteracoes,
      avisos: p.avisos,
      criadoEm: p.criadoEm,
      criadoEmTexto: p.criadoEmTexto,
      trabalhoClyon: p.trabalhoClyon,
      valorClyon: p.valorClyon,
      precoAceiteEm: p.precoAceiteEm,
      precoAceiteEmTexto: p.precoAceiteEmTexto,
      accoes: p.accoes,
      quemFaz: p.quemFaz,
      // O valor único (d39): o convidado vê o mesmo orçamento que a conta.
      valorUnico: p.valorUnico,
      // O convidado não paga: o pagamento já vem a null (R15).
      pagarSemConta,
      // d215: o IBAN e o MB WAY do parceiro contratado, só para ler; `null` antes do contrato.
      pagarComALigacao,
      fimClyon: p.fimClyon,
    },
    negociacoes: v.negociacoes,
    // Sem o nome de quem escreveu na equipa (R12).
    historico: v.historico.map((e) => ({ type: e.type, message: e.message, createdAt: e.createdAt, quandoTexto: e.quandoTexto })),
    podeCancelar: v.podeCancelar,
    textos: v.textos,
  };
}
