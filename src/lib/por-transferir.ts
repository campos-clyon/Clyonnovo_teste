import { monteNasCarteiras, type MonteDaCarteira } from "./a-quem-foi-o-dinheiro";
import { verificaOPagamento } from "./carteira";
import { pagoAoProfissionalRegistado } from "./pago-em-mao";

/*
 * O QUE A CLYON TEM MESMO DE TRANSFERIR — d236 (CEO e dono, 06-12-2026).
 *
 * *«As finanças devem ser actualizadas automaticamente, não preciso de marcar
 * nada. Não entendo o porquê da notificação se é tudo automático.»* — o dono.
 *
 * A faixa «N trabalhos confirmados ficaram por transferir» e o selo das
 * Finanças contavam, na base, TODA a negociação confirmada com `pagoEm` vazio.
 * Desde 15-11 o cliente paga ao parceiro diretamente: esses trabalhos nunca
 * ganham `pagoEm` (a CLYON não tem nada a transferir) e o ecrã põe-nos «em
 * mão» — o cartão «Por transferir» dizia 0,00 € e o selo dizia 2.
 *
 * A pergunta é a da lista das Carteiras (`/api/admin/carteiras`): em que
 * monte está esta negociação, com as mesmas entradas (o modelo, o «pago ao
 * profissional» registado, o cliente já pagou). O selo (`porTransferirDesde`,
 * em `contarNovidades`) só conta o monte «por_pagar», o que soma o cartão; o
 * teste d236 guarda as duas iguais.
 */

export type LinhaDoMonte = {
  negociacaoId?: unknown;
  formaDePagamento?: unknown;
  confirmadoEm?: unknown;
  pagoEm?: unknown;
  negociacaoCriadaEm?: unknown;
};

export type LidoDaBase = {
  /** Os pagamentos que fecham cada negociação (`negociacoesPagasComDetalhe`). */
  recebidos: ReadonlyMap<number, { metodo?: string | null }>;
  /** As negociações do modelo de 15-11 (`contratadasNoNovoModelo`). */
  doNovoModelo: ReadonlySet<number>;
};

/** O cliente pagou ao parceiro diretamente (modelo de 15-11), sem o registo de «pago ao profissional». */
export function eDoNovoModelo(l: LinhaDoMonte, lido: LidoDaBase): boolean {
  if (l.negociacaoId == null) return false;
  const id = Number(l.negociacaoId);
  return lido.doNovoModelo.has(id) && !pagoAoProfissionalRegistado(l.formaDePagamento, lido.recebidos.get(id)?.metodo);
}

/** O dinheiro do cliente já entrou na CLYON? (d31, o #612) */
export function oClienteJaPagou(l: LinhaDoMonte, lido: LidoDaBase): boolean {
  const criada = (l.negociacaoCriadaEm as Date | string | null | undefined) ?? null;
  return !verificaOPagamento({ negociacaoCriadaEm: criada }) || lido.recebidos.has(Number(l.negociacaoId));
}

/** O monte das Carteiras de uma negociação acordada — o mesmo para a lista e para o selo. */
export function monteDaNegociacao(l: LinhaDoMonte, lido: LidoDaBase): MonteDaCarteira {
  return monteNasCarteiras({
    formaDePagamento: (l.formaDePagamento as string | null | undefined) ?? null,
    comoEntrou: lido.recebidos.get(Number(l.negociacaoId))?.metodo ?? null,
    confirmadoEm: l.confirmadoEm,
    pagoEm: l.pagoEm,
    novoModelo: eDoNovoModelo(l, lido),
    clientePagou: oClienteJaPagou(l, lido),
  });
}

/** Só o que a CLYON tem mesmo de transferir ao parceiro: o monte «por_pagar». */
export function eParaTransferir(l: LinhaDoMonte, lido: LidoDaBase): boolean {
  return monteDaNegociacao(l, lido) === "por_pagar";
}
