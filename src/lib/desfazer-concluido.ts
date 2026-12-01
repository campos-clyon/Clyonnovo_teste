import { pedidoArrumado } from "./pedido-arrumado";
import { dataEHoraEmLisboa, instanteDaBase } from "./hora-de-lisboa";

/**
 * «AINDA NÃO FOI FEITO» — DESFAZER UM CONCLUÍDO MARCADO POR ENGANO. d176 (CEO e
 * dono, 01-12-2026).
 *
 * O #697 foi dado por concluído na Mesa («está feito», sem a prova do
 * parceiro) quando o trabalho estava em espera e não tinha acontecido. O
 * cartão passou a «✓ Concluído», nasceu a taxa a passar à CLYON, a caixa
 * «Depois do trabalho» e as faturas por juntar. Não havia caminho de volta: a
 * confirmação só anda para a frente (d27, `confirmadoEm IS NULL` no UPDATE).
 *
 * Esta é a ÚNICA porta de volta, e só abre quando nada do que veio depois do
 * concluído aconteceu: nenhum dinheiro recebido (do cliente, do parceiro, por
 * referência ou marcado à mão), nenhuma fatura junta, nenhuma nota dada,
 * nenhuma referência por pagar, nenhum movimento na carteira, nenhuma
 * comissão de assistente já paga com este pedido. Com qualquer um deles, não
 * deixa — e diz porquê.
 *
 * Desfazer é voltar ao estado de antes do concluído — o trabalho acordado com
 * o mesmo parceiro, pelo mesmo valor, à espera do dia:
 *   · a confirmação e o pagamento declarado ao confirmar saem;
 *   · o «dado por entregue» que a CLYON escreveu (sem prova) sai; a prova que
 *     o PARCEIRO enviou, com as fotografias dele, fica — foi ele que a deu;
 *   · o pedido volta ao estado de quem o tem (atribuído / por atribuir).
 * Tudo o resto que o concluído «disparou» (a taxa a passar, a caixa «Depois
 * do trabalho», as faturas por juntar, o agradecimento e o pedido de
 * avaliação da Vitória por sair, o estado na app Pro e na app de cliente) é
 * LIDO destas colunas — volta sozinho com elas. Nada se apaga: fica no
 * histórico do pedido e no registo permanente, com os valores de antes.
 *
 * Puro: as regras e as frases. A base está em `desfazer-concluido-na-base.ts`.
 */

/** A negociação confirmada, como a base a dá. */
export type TrabalhoConfirmado = {
  id: number;
  estado: string;
  confirmadoEm: unknown;
  confirmadoPor?: unknown;
  execucaoEnviadaEm?: unknown;
  provaJson?: unknown;
  pagoEm?: unknown;
  avaliadoEm?: unknown;
  clienteDisseQuePagouEm?: unknown;
  parceiroConfirmouEm?: unknown;
  clientePagaAClyonEm?: unknown;
};

/** O dinheiro e os papéis que o pedido já tem (`dinheiroDoPedido` + as referências da carteira). */
export type OQueJaAconteceu = {
  /** Referências (Multibanco / MB WAY) pagas. */
  pagamentosPagos: number;
  /** Referências por pagar — do cliente ou da taxa. */
  pagamentosPorPagar: number;
  /** Referências geradas pelo parceiro na carteira (d167) que incluem este trabalho, por pagar ou pagas. */
  naReferenciaDaCarteira: number;
  faturas: number;
  /** Partes da taxa ou do IVA já marcadas como recebidas. */
  dividas: number;
  movimentosDaCarteira: number;
  comprovativos: number;
  /** O pedido entra numa comissão de assistente já paga. */
  comissoes: number;
};

export const NADA_ACONTECEU: OQueJaAconteceu = {
  pagamentosPagos: 0,
  pagamentosPorPagar: 0,
  naReferenciaDaCarteira: 0,
  faturas: 0,
  dividas: 0,
  movimentosDaCarteira: 0,
  comprovativos: 0,
  comissoes: 0,
};

const ha = (v: unknown) => v != null && v !== "";

/** O trabalho confirmado do pedido (a negociação acordada com a confirmação), ou nenhum. */
export function trabalhoConfirmadoDe<T extends TrabalhoConfirmado>(negociacoes: readonly T[]): T | null {
  return negociacoes.find((n) => n.estado === "acordada" && ha(n.confirmadoEm)) ?? null;
}

/**
 * PORQUE É QUE NÃO SE DESFAZ — a lista das razões, em palavras. Vazia = pode.
 * A ordem é a de quem lê: primeiro o estado, depois o dinheiro, depois os papéis.
 */
export function porqueNaoSeDesfaz(a: {
  statusDoPedido: string | null | undefined;
  trabalho: TrabalhoConfirmado | null;
  jaAconteceu: OQueJaAconteceu;
}): string[] {
  if (pedidoArrumado(a.statusDoPedido)) return ["o pedido está cancelado ou arquivado"];
  const t = a.trabalho;
  if (!t) return ["não tem um trabalho confirmado para desfazer"];
  const r: string[] = [];
  if (ha(t.pagoEm)) r.push("o parceiro já foi pago");
  if (ha(t.clientePagaAClyonEm)) r.push("a CLYON já recebeu do cliente");
  if (ha(t.clienteDisseQuePagouEm)) r.push("o cliente já disse que pagou ao parceiro");
  if (ha(t.parceiroConfirmouEm)) r.push("o parceiro já confirmou que recebeu");
  const d = a.jaAconteceu;
  if (d.pagamentosPagos > 0) r.push("tem um pagamento recebido");
  if (d.dividas > 0) r.push("a taxa ou o IVA já foram marcados como recebidos");
  if (d.comprovativos > 0) r.push("tem comprovativos de pagamento");
  if (d.movimentosDaCarteira > 0) r.push("tem movimentos na carteira do parceiro");
  if (d.pagamentosPorPagar > 0) r.push("tem uma referência por pagar — anule-a primeiro nos Pagamentos");
  if (d.naReferenciaDaCarteira > 0) r.push("entra numa referência que o parceiro gerou na carteira");
  if (d.faturas > 0) r.push("tem faturas juntas");
  if (ha(t.avaliadoEm)) r.push("já tem nota dada");
  if (d.comissoes > 0) r.push("entra numa comissão de assistente já paga");
  return r;
}

/** A frase do 409, quando não deixa. */
export function fraseDaRecusa(pedidoId: number, razoes: readonly string[]): string {
  return `O concluído do pedido #${pedidoId} não se desfaz: ${razoes.join("; ")}.`;
}

/**
 * O ESTADO A QUE O PEDIDO VOLTA — o de quem o tem, como no «desfazer
 * cancelamento» (`reabrirPedidoCancelado`): «atribuído» se alguém o assumiu,
 * «por atribuir» se não. O bloco da Mesa lê-se das negociações, não daqui.
 */
export function statusDeVoltaDoConcluido(assignedToId: unknown): string {
  return Number(assignedToId) > 0 ? "atribuido" : "sem_assistente";
}

/** Fica entregue depois de desfazer? Só se a prova é do parceiro (fotografias dele). */
export function ficaEntreguePeloParceiro(t: Pick<TrabalhoConfirmado, "provaJson" | "execucaoEnviadaEm">): boolean {
  return ha(t.execucaoEnviadaEm) && ha(t.provaJson);
}

/** A linha do histórico do pedido. Sem nomes de clientes: o colaborador, o parceiro, o valor. */
export function fraseDoDesfeito(a: {
  porQuem: string;
  agora: Date;
  negociacaoId: number;
  parceiro: string | null;
  valor: number | null;
  confirmadoEm: unknown;
  ficaEntregue: boolean;
}): string {
  const quando = dataEHoraEmLisboa(a.agora);
  const antes = instanteDaBase((a.confirmadoEm as Date | string | null) ?? null);
  const valor =
    a.valor != null && Number.isFinite(a.valor)
      ? ` por ${a.valor.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
      : "";
  return (
    `Concluído desfeito por ${a.porQuem} em ${quando} — o trabalho ainda não foi feito. ` +
    `A negociação #${a.negociacaoId} volta a acordada${a.parceiro ? ` com ${a.parceiro}` : ""}${valor}` +
    (a.ficaEntregue ? ", com a prova que o parceiro enviou à espera de confirmação" : ", à espera do dia do trabalho") +
    "." +
    (antes ? ` Estava dado por concluído desde ${dataEHoraEmLisboa(antes)}.` : "")
  );
}

/** O que se escreve no registo permanente (os valores de antes ficam no detalhe). */
export const ACONTECIMENTO_DO_DESFEITO = "execucao_desfeita" as const;

/**
 * O ESTADO DE UM PEDIDO CONCLUÍDO SÓ VOLTA ATRÁS POR ESTA PORTA — d176.
 *
 * Nos editores do pedido (PATCH de /api/admin/pedidos e /api/admin/pedidos/[id])
 * um concluído pode ir para arrumado (arquivar, cancelar) ou ficar concluído;
 * voltar a um estado aberto à mão deixava o trabalho confirmado, a taxa e a
 * caixa «Depois do trabalho» como estavam — um concluído só na palavra. Nulo =
 * deixa.
 */
export const SO_PELO_AINDA_NAO_FOI_FEITO =
  "Um pedido concluído só volta atrás pelo «Ainda não foi feito», no cartão da Mesa — que desfaz também a confirmação e a taxa.";

export function saidaDoConcluidoRecusada(antes: string | null | undefined, depois: unknown): string | null {
  if (antes !== "concluido") return null;
  if (typeof depois !== "string") return null;
  if (depois === "concluido" || pedidoArrumado(depois)) return null;
  return SO_PELO_AINDA_NAO_FOI_FEITO;
}

/** O texto da confirmação antes de desfazer (o botão pergunta sempre). */
export function perguntaAntesDeDesfazer(pedidoId: number, parceiro: string | null): string {
  return (
    `Desfazer o «Concluído» do pedido #${pedidoId}?\n\n` +
    `O trabalho volta a acordado${parceiro ? ` com ${parceiro}` : ""}, pelo mesmo valor, à espera do dia. ` +
    "A taxa a passar à CLYON deixa de contar e o pedido de avaliação ao cliente não sai. " +
    "Fica escrito no histórico do pedido. Não se envia nada a ninguém."
  );
}
