import {
  acertosDaFolhaPagos,
  negociacoesPagas,
  negociacoesPagasComDetalhe,
  type AcertoPago,
  type PagamentoQueFecha,
} from "./pagamentos-na-base";
import { reservasDe } from "./reserva-na-base";
import { ivaDaTaxaAssumidoDe, semFaturaDe } from "./iva-da-taxa-assumido-lido";
import { transferidoAntesDasFolhasFinais } from "./folha-final-na-base";
import { verificaOPagamento, type TrabalhoNaCarteira } from "./carteira";
import { modeloDaNegociacao } from "./iva-incluido";
import { METODO_DO_ABATIMENTO, temDividaDoProfissional } from "./divida-do-profissional";
import { pagoAoProfissionalRegistado } from "./pago-em-mao";
import { marcasDasNegociacoes } from "./marcas-da-divida-na-base";
import type { MarcaDaParte } from "./cobrancas-ao-profissional";
import { quandoLiberta } from "./trabalho";
import { eDoNovoModelo, novoModeloEmVigor, trabalhoClyonDoModeloAntigo } from "./novo-modelo";
import { trabalhosClyonDasNegociacoes, type TrabalhoClyonDaBase } from "./trabalho-clyon-na-base";
import { pagoAClyonAntesDoCorte } from "./taxa-a-passar-a-clyon";
import { agoraDoModelo } from "./relogio-do-modelo";

/** d89: é um Trabalho CLYON — pela negociação, pelo pedido, ou pela leitura da base (`trabalhosClyonDasNegociacoes`). */
export function eTrabalhoClyonDaLinha(l: { ofertaClyon?: unknown; valorFixoClyon?: unknown }, naBase = false): boolean {
  const oferta = l.ofertaClyon;
  const fixo = l.valorFixoClyon;
  return (
    naBase ||
    (oferta != null && oferta !== "" && oferta !== 0 && oferta !== "0") ||
    (fixo != null && fixo !== "")
  );
}

type LinhaAVerificar = { id: number; createdAt?: Date | string | null; formaDePagamento?: unknown };

/** Os ids por que vale a pena perguntar à tabela dos pagamentos. */
function idsAVerificar(linhas: LinhaAVerificar[]): number[] {
  return linhas
    .filter(
      (l) =>
        verificaOPagamento({ negociacaoCriadaEm: l.createdAt ?? null }) ||
        // A dívida do dinheiro com IVA incluído (01-10-2026) também se lê
        // daqui, seja qual for a data de corte da verificação.
        temDividaDoProfissional(l.formaDePagamento, modeloDaNegociacao(l.createdAt)),
    )
    .map((l) => Number(l.id));
}

/**
 * QUAIS DESTES O CLIENTE JÁ PAGOU — perguntado só pelos que a carteira verifica.
 *
 * Até 01-10-2026 era «tudo ou nada» com `A_PLATAFORMA_COBRA`. Desde a decisão
 * do dono desse dia (*«Ligar, só para trabalhos novos»*) pergunta-se pelos
 * trabalhos em que `verificaOPagamento` diz que sim: com o interruptor
 * desligado, os das negociações abertas a partir de `VERIFICAR_PAGAMENTO_DESDE`.
 * Nenhum desses, nenhuma viagem ao MySQL.
 *
 * Exportada porque a lista dos trabalhos do profissional (`meus-pedidos`) faz
 * a mesma pergunta — e tem de ser a mesma.
 */
export async function pagamentosAVerificar(linhas: LinhaAVerificar[]): Promise<Map<number, Date>> {
  const ids = idsAVerificar(linhas);
  return ids.length > 0 ? negociacoesPagas(ids) : new Map<number, Date>();
}

/**
 * O MESMO, COM O MÉTODO E O LEVANTAMENTO — para quem monta a carteira
 * (`trabalhosDaCarteira`) e o livro (db.ts). 01-10-2026: a carteira passou a
 * precisar de saber se a dívida de um trabalho em dinheiro foi abatida no
 * saldo, porque aí sai do disponível.
 */
export async function pagamentosAVerificarComDetalhe(
  linhas: LinhaAVerificar[],
): Promise<Map<number, PagamentoQueFecha>> {
  /*
   * TODOS OS TRABALHOS, E NÃO SÓ OS QUE A CARTEIRA VERIFICA — 01-11-2026.
   *
   * O «pago ao profissional, em mão» registado nos Pagamentos vale para
   * qualquer trabalho, antigo ou novo: é ele que diz que a CLYON não tem nada
   * a transferir. Nos anteriores ao corte o `clientePagouEm` continua a não
   * contar (`oClientePagou` nem lhe pergunta), por isso ler a linha não muda
   * nada neles — a não ser o que tem de mudar.
   */
  const ids = [...new Set(linhas.map((l) => Number(l.id)).filter((n) => Number.isInteger(n) && n > 0))];
  return ids.length > 0 ? negociacoesPagasComDetalhe(ids) : new Map<number, PagamentoQueFecha>();
}

/**
 * OS TRÊS CAMPOS DE PAGAMENTO DE UM TRABALHO NA CARTEIRA, a partir do que a
 * tabela dos pagamentos respondeu. Pura, e usada pela carteira do painel e
 * pelo livro — os dois têm de ler o mesmo pagamento da mesma maneira.
 *
 *   · `clientePagouEm` — a negociação tem um pagamento dado por pago;
 *   · `dividaPagaEm` — em dinheiro com IVA incluído esse pagamento é o DELE
 *     (o IVA e a comissão), e não do cliente;
 *   · `dividaAbatida` — e foi pago com o saldo dele (`abatimento`), e não por
 *     referência. Só aí sai do disponível.
 */
export function camposDoPagamento(
  l: { id: number; createdAt?: Date | string | null; formaDePagamento?: unknown },
  pagos: Map<number, PagamentoQueFecha>,
  /** O modelo de 15-11 (d10): o pagamento da negociação é o do parceiro — a taxa e o IVA dela. */
  noNovoModelo = false,
  /** A linha à parte do acerto da folha final, paga (d38 v2) — `acertosDaFolhaPagos`. */
  acerto: AcertoPago | null = null,
): Pick<
  TrabalhoNaCarteira,
  "clientePagouEm" | "dividaPagaEm" | "dividaAbatida" | "comoEntrou" | "valorQueEntrou" | "dividaFechadaPor"
> {
  const p = pagos.get(Number(l.id)) ?? null;
  if (noNovoModelo) {
    return {
      comoEntrou: p?.metodo ?? null,
      valorQueEntrou: p?.valor ?? null,
      clientePagouEm: null,
      dividaPagaEm: p?.pagoEm ?? null,
      dividaFechadaPor: p ? p.metodo : null,
      dividaAbatida:
        p != null && p.metodo === METODO_DO_ABATIMENTO
          ? { valor: p.valor, em: p.pagoEm, levantamentoId: p.levantamentoId }
          : null,
    };
  }
  /*
   * PAGO AO PROFISSIONAL, EM MÃO, NUM TRABALHO DA PLATAFORMA — 01-11-2026.
   * A linha que fecha a negociação é o registo; a taxa que ele deve paga-se
   * com o saldo, numa linha `abatimento` à parte (`abatimentoAParte`).
   */
  if (p && pagoAoProfissionalRegistado(l.formaDePagamento, p.metodo)) {
    const a = p.abatimentoAParte ?? null;
    return {
      clientePagouEm: p.pagoEm,
      comoEntrou: p.metodo,
      valorQueEntrou: p.valor,
      dividaPagaEm: a?.em ?? null,
      dividaFechadaPor: a ? (a.metodo ?? METODO_DO_ABATIMENTO) : null,
      // Só o abatimento sai do saldo. Paga por ele à mão, ou quitada no acerto
      // de 01-11-2026, a dívida fica paga sem tocar no disponível.
      dividaAbatida:
        a && (a.metodo ?? METODO_DO_ABATIMENTO) === METODO_DO_ABATIMENTO
          ? { valor: a.valor, em: a.em, levantamentoId: a.levantamentoId }
          : null,
    };
  }
  const comDivida = temDividaDoProfissional(l.formaDePagamento, modeloDaNegociacao(l.createdAt));
  /*
   * PAGO PELA PLATAFORMA, COM O ACERTO DA FOLHA FINAL CONTRA ELE — d38 v2. A
   * linha que fecha a negociação é a do cliente; a dívida do acerto fecha-se
   * numa linha à parte (`acertoAParte`), como a de um pago em mão.
   */
  const ac = !comDivida ? (acerto ?? null) : null;
  if (ac) {
    const metodo = ac.metodo ?? METODO_DO_ABATIMENTO;
    return {
      comoEntrou: p?.metodo ?? null,
      valorQueEntrou: p?.valor ?? null,
      clientePagouEm: p?.pagoEm ?? null,
      dividaPagaEm: ac.em,
      dividaFechadaPor: metodo,
      dividaAbatida:
        metodo === METODO_DO_ABATIMENTO ? { valor: ac.valor, em: ac.em, levantamentoId: ac.levantamentoId } : null,
    };
  }
  return {
    comoEntrou: p?.metodo ?? null,
    valorQueEntrou: p?.valor ?? null,
    clientePagouEm: p?.pagoEm ?? null,
    dividaPagaEm: comDivida ? (p?.pagoEm ?? null) : null,
    dividaFechadaPor: comDivida && p ? p.metodo : null,
    dividaAbatida:
      comDivida && p != null && p.metodo === METODO_DO_ABATIMENTO
        ? { valor: p.valor, em: p.pagoEm, levantamentoId: p.levantamentoId }
        : null,
  };
}

/**
 * AS NEGOCIAÇÕES COMO A CARTEIRA AS QUER — com o pagamento do cliente lá dentro.
 *
 * Existe porque esta conversão estava escrita DUAS VEZES, palavra por palavra:
 * na rota que mostra a carteira e na que pede a transferência. Duas cópias de
 * uma regra de dinheiro são duas regras de dinheiro, e a que se esquecer de
 * actualizar é a que decide se alguém recebe.
 *
 * E a diferença entre as duas seria a pior possível: a rota da carteira a
 * mostrar «por cobrar» e a do levantamento a deixar levantar — ou ao contrário.
 */
export async function trabalhosDaCarteira(
  linhas: Array<{
    id: number;
    pedidoId?: unknown;
    estado: string;
    valorAcordado?: unknown;
    taxaCliente?: unknown;
    taxaProfissional?: unknown;
    formaDePagamento?: unknown;
    execucaoEnviadaEm?: Date | string | null;
    /** A prova do «está feito»: sem fotografias, o prazo não corre (26-10-2026). */
    provaJson?: string | null;
    confirmadoEm?: Date | string | null;
    pagoEm?: Date | string | null;
    /** A abertura da negociação — o marco do corte de 01-10-2026. */
    createdAt?: Date | string | null;
    /** Trabalho CLYON de valor fixo: pago pela CLYON. Ver `oferta-clyon.ts`. */
    ofertaClyon?: unknown;
    /** O valor fixo do pedido (Trabalho CLYON), quando a leitura o traz — d89. */
    valorFixoClyon?: unknown;
    /** d163: quando foi contratada (ou atribuída, num Trabalho CLYON) — decide a fatura única. */
    contratadaEm?: unknown;
    atribuidaEm?: unknown;
  }>,
): Promise<TrabalhoNaCarteira[]> {
  /*
   * SÓ SE PERGUNTA À BASE PELOS QUE A CARTEIRA VERIFICA.
   *
   * Os trabalhos anteriores ao corte (01-10-2026) não têm pagamentos por onde
   * perguntar, e uma consulta que se sabe de antemão inútil é uma viagem ao
   * MySQL por cada abertura do painel de cada profissional.
   */
  const pagos = await pagamentosAVerificarComDetalhe(linhas);
  /*
   * O IVA E A TAXA, CADA UM COM O SEU ESTADO — 11-11-2026 (dono). As marcas
   * das partes da dívida (`cobrancas-ao-profissional.ts`). Sem a tabela, ou se
   * a leitura falhar, nenhuma: a dívida lê-se inteira, como antes.
   */
  const marcas = await marcasDasNegociacoes(linhas.map((l) => Number(l.id))).catch((e) => {
    console.error("[carteira] não li as partes marcadas da dívida:", e);
    return new Map<number, MarcaDaParte[]>();
  });

  /*
   * O QUE SE LHE TRANSFERIU ANTES DA FOLHA FINAL — d38 v2. Só nos pagos; sem
   * a tabela, ou se a leitura falhar, nada: a carteira fica como sempre.
   */
  const transferidos = await transferidoAntesDasFolhasFinais(linhas.filter((l) => l.pagoEm != null).map((l) => Number(l.id))).catch((e) => {
    console.error("[carteira] não li as folhas finais:", e);
    return new Map<number, number>();
  });
  // O acerto contra ele já pago (d38 v2): só onde houve folha final depois de pago.
  const acertos =
    transferidos.size === 0
      ? new Map<number, AcertoPago>()
      : await acertosDaFolhaPagos([...transferidos.keys()]).catch((e) => {
          console.error("[carteira] não li os acertos da folha final:", e);
          return new Map<number, AcertoPago>();
        });

  // A reserva do valor único (d39): a parte da CLYON na dívida, ou o crédito se ficar abaixo de zero.
  const reservas = await reservasDe(linhas.map((l) => Number(l.id))).catch(() => new Map<number, number>());
  // d188: onde a CLYON assumiu o IVA da taxa — o parceiro passa só a taxa.
  const ivaAssumido = await ivaDaTaxaAssumidoDe(linhas.map((l) => Number(l.id))).catch(() => new Set<number>());
  // d205: os marcados «Sem fatura» — a taxa leva o IVA por dentro.
  const semFatura = await semFaturaDe(linhas.map((l) => Number(l.id))).catch(() => new Set<number>());

  const agora = agoraDoModelo();
  const vale = novoModeloEmVigor(agora);
  /*
   * d33: a criação do pedido de cada Trabalho CLYON — os de depois do corte são
   * do parceiro (o cliente paga-lhe), os de antes a CLYON paga. Com o interruptor
   * ligado, vazio e sem ir à base: todos os Trabalhos CLYON são do antigo.
   */
  const clyon = vale ? await trabalhosClyonDasNegociacoes(linhas.map((l) => l.id)) : new Map<number, TrabalhoClyonDaBase>();
  return linhas.map((l) => {
    const pedidoCriadoEm = clyon.get(Number(l.id))?.pedidoCriadoEm ?? null;
    // d58: o cliente pagou o Trabalho CLYON à CLYON (seja qual for a data) — fica no antigo.
    const clientePagouAClyonEm = clyon.get(Number(l.id))?.clientePagouAClyonEm ?? null;
    /*
     * O MODELO DE 15-11-2026 — d10 (`novo-modelo.ts`). Antes da data, nunca. Um
     * pagamento à CLYON antes de 15-11 deixa o trabalho no modelo antigo; um
     * trabalho que fechou antes também. Depois da data, o pagamento desta
     * negociação é o do parceiro (a taxa e o IVA dela).
     */
    let noNovoModelo = false;
    if (vale) {
      const p = pagos.get(Number(l.id)) ?? null;
      // A regra do corte é uma só (`pagoAClyonAntesDoCorte`): pago antes de 15-11, ou
      // por uma referência Multibanco emitida antes e paga dentro do prazo (d20).
      const pagoAntes = p ? pagoAClyonAntesDoCorte([{ ...p, estado: "pago" }]) : null;
      const emMao = p != null && pagoAoProfissionalRegistado(l.formaDePagamento, p.metodo);
      noNovoModelo =
        !emMao &&
        eDoNovoModelo(
          {
            ofertaClyon: l.ofertaClyon,
            pedidoCriadoEm,
            clientePagouAClyonEm,
            clientePagouEm: pagoAntes,
            fechadoEm: quandoLiberta({
              estado: l.estado,
              execucaoEnviadaEm: l.execucaoEnviadaEm,
              provaJson: l.provaJson,
              confirmadoEm: l.confirmadoEm,
              pagoEm: l.pagoEm,
            } as Parameters<typeof quandoLiberta>[0]),
          },
          agora,
        );
    }
    return {
    noNovoModelo,
    negociacaoId: l.id,
    pedidoId: l.pedidoId != null && Number.isFinite(Number(l.pedidoId)) ? Number(l.pedidoId) : undefined,
    estado: l.estado,
    valorAcordado: l.valorAcordado != null ? Number(l.valorAcordado) : null,
    // A comissão DESTE trabalho, e não a de hoje: a taxa pode mudar no
    // backoffice, e a carteira não pode mudar com ela.
    taxaCliente: l.taxaCliente as number | string | null | undefined,
    taxaProfissional: l.taxaProfissional as number | string | null | undefined,
    // d163: a data do contrato decide a fatura única (`taxasDaNegociacao`).
    contratadaEm: l.contratadaEm ?? null,
    atribuidaEm: l.atribuidaEm ?? null,
    createdAt: l.createdAt ?? null,
    // Em dinheiro, o valor vai para outro cesto e nunca para «disponível».
    formaDePagamento: typeof l.formaDePagamento === "string" ? l.formaDePagamento : null,
    execucaoEnviadaEm: l.execucaoEnviadaEm,
    /*
     * SEM FOTOGRAFIAS, O DINHEIRO NÃO SE SOLTA PELO PRAZO — 26-10-2026 (d22).
     * Espera que a CLYON confirme com o cliente (`prazoCorre`). Passa tal e
     * qual: ausente na consulta, vale a regra de antes.
     */
    provaJson: l.provaJson,
    confirmadoEm: l.confirmadoEm,
    pagoEm: l.pagoEm,
    /*
     * ⚠️ NÃO CONFUNDIR `clientePagouEm` COM `pagoEm`, e o nome parecido é um
     * convite ao engano.
     *
     * `pagoEm` é a data em que a CLYON pagou AO PROFISSIONAL — o fim da linha.
     * `clientePagouEm` é a data em que o CLIENTE pagou À CLYON — o princípio.
     * Trocá-los dava um trabalho por pago no momento em que o cliente pagasse.
     *
     * Em dinheiro com IVA incluído, o pagamento da negociação é o DELE — o IVA
     * e a comissão que entregou à CLYON, por referência ou abatidos no saldo
     * (01-10-2026). Ver `camposDoPagamento` e `dividasDe`.
     */
    ...camposDoPagamento(l, pagos, noNovoModelo, acertos.get(Number(l.id)) ?? null),
    // Sem ela, o trabalho conta como anterior ao corte — e a carteira deixava
    // levantar o que o cliente não pagou. Ver `verificaOPagamento`.
    negociacaoCriadaEm: l.createdAt ?? null,
    // Quem paga um trabalho CLYON do modelo antigo é a CLYON — ver `pagoPelaClyon` em
    // carteira.ts. Um de depois do corte (d33) é do parceiro: o cliente paga-lhe.
    // d122: o que já andou (confirmado, ou pago ao profissional) fica como foi.
    pagoPelaClyon: trabalhoClyonDoModeloAntigo(
      { ofertaClyon: l.ofertaClyon, pedidoCriadoEm, clientePagouAClyonEm, confirmadoEm: l.confirmadoEm ?? null, pagoAoProfissionalEm: l.pagoEm ?? null },
      agora,
    ),
    marcasDaDivida: marcas.get(Number(l.id)) ?? [],
    // d89: a dívida de um Trabalho CLYON pago ao profissional vai para o valor a passar à CLYON.
    trabalhoClyon: eTrabalhoClyonDaLinha(l, clyon.has(Number(l.id))),
    pagoAoProfissionalValor: l.pagoEm != null ? (transferidos.get(Number(l.id)) ?? null) : null,
    reservaCent: reservas.get(Number(l.id)) ?? null,
    ivaDaTaxaAssumido: ivaAssumido.has(Number(l.id)),
    semFactura: semFatura.has(Number(l.id)) ? 1 : 0,
    };
  });
}
