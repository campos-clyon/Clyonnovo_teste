import { NextRequest, NextResponse } from "next/server";
import { fecharSePagoDosDoisLados } from "@/lib/fecho-automatico";
import { reservasDe } from "@/lib/reserva-na-base";
import { ivaDaTaxaAssumidoDe } from "@/lib/iva-da-taxa-assumido-lido";
import { transferidoAntesDasFolhasFinais } from "@/lib/folha-final-na-base";
import { lerForma } from "@/lib/forma-de-pagamento";
import { requireAdmin, requireAdminGeral } from "@/lib/admin-auth-helper";
import { getPool, appendOrderHistory, registarSemFalhar } from "@/lib/db";
import {
  quantoOProfissionalRecebe,
  comissaoDaClyon,
  contaDoCliente,
  taxasDaNegociacao,
  comSemFatura,
} from "@/lib/taxas-plataforma";
import { PAGAR_ANTES_DO_CLIENTE, podePagarAoProfissional } from "@/lib/pagar-antes-do-cliente";
import { precoDoCliente } from "@/lib/preco-do-cliente";
import { dividaDoProfissional, temDividaDoProfissional } from "@/lib/divida-do-profissional";
import { negociacoesPagas, negociacoesPagasComDetalhe } from "@/lib/pagamentos-na-base";
import { dividaDoRegistoEmMao, pagoAoProfissionalRegistado } from "@/lib/pago-em-mao";
import { contaDaCarteiraDoProfissional } from "@/lib/conta-da-carteira-na-base";
import { lucroDoTrabalho } from "@/lib/assistentes";
import {
  contaDaLinha,
  contaDoNovoModelo,
  contaDoRegistoNoNovoModelo,
  type ContaDoPagamento,
} from "@/lib/conta-do-pagamento";
import { contratadasNoNovoModelo } from "@/lib/novo-modelo-no-servidor";
import { trabalhoClyonDoModeloAntigo } from "@/lib/novo-modelo";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { taxaAPassarAClyon } from "@/lib/taxa-a-passar-a-clyon";
import { contaDoValorAcordado } from "@/lib/pagamento-directo";
import { regimeDaNegociacao } from "@/lib/total-ao-cliente";
import { eSemFactura, modeloDaLinha } from "@/lib/sem-factura";
import { avisarProfissionalPagoPorPush } from "@/lib/avisar-por-push";
import { resumoDaQuitacao } from "@/lib/quitacao-na-base";
import { monteNasCarteiras } from "@/lib/a-quem-foi-o-dinheiro";
import { dividasDosProfissionais } from "@/lib/cobrancas-na-base";
import { verificaOPagamento, type DividaNaCarteira } from "@/lib/carteira";
import type { EstadoDaParte } from "@/lib/cobrancas-ao-profissional";

export const runtime = "nodejs";

/**
 * As carteiras de todos os profissionais, e por onde lhes pagar.
 *
 * "Todos esses pedidos já foram concluídos e recebemos os pagamentos, mas não
 * tenho acesso aos dados dos pros para efectuar o pagamento deles manual —
 * enquanto estamos à espera do eupago validar a nossa conta. Devíamos ver o
 * IBAN dos pros, nome completo e morada fiscal, assim como o MB WAY como outra
 * opção de pagamento."
 *
 * O ecrã dos LEVANTAMENTOS mostra só quem PEDIU para receber, e hoje não pediu
 * ninguém — porque para pedir é preciso ter IBAN gravado, e dois dos três
 * profissionais com trabalho por pagar não o têm. O dinheiro do cliente entrou,
 * o trabalho está confirmado, e a fila estava vazia: um ecrã a dizer "nada por
 * transferir" com 570 € por transferir.
 *
 * Esta rota olha para o outro lado: não para quem pediu, mas para quem TEM A
 * RECEBER. É a pergunta certa enquanto o pagamento for feito à mão.
 *
 * O IBAN VAI INTEIRO, e é a única rota da casa onde isso acontece: em todo o
 * resto ele volta encurtado. Aqui o número é o produto — sem ele não há
 * transferência — e quem chega aqui já passou pelo `requireAdmin`.
 */

type TrabalhoPorPagar = {
  negociacaoId: number;
  pedidoId: number;
  servico: string | null;
  cidade: string | null;
  /** Quem contratou. É por aqui que se reconhece o trabalho. */
  cliente: string | null;
  telefoneDoCliente: string | null;
  morada: string | null;
  /** O dia combinado, quando há. Muita gente lembra-se do dia e não do número. */
  quando: string | null;
  /** Quem o fez. Vem na linha para ela se explicar fora do cartão. */
  profissional: string;
  valorAcordado: number;
  recebe: number;
  confirmadoEm: string | null;
  /** Prova enviada, à espera de confirmação — ou ainda por fazer. */
  aguardaConfirmacao: boolean;
  /** Confirmado, mas o dinheiro do cliente ainda não entrou na CLYON — d31 (o #612). */
  clienteAindaNaoPagou?: boolean;
  /*
   * A CONTA DO TRABALHO, POR EXTENSO — 01-10-2026.
   *
   * *«Não consigo ver de qual trabalho se trata os valores; deve ter mais
   * informações.»* A linha dizia «Acordado 190,00 € · ele recebe 178,60 €» e
   * nada mais: de onde vinham os 11,40 € de diferença, quanto pagou o cliente,
   * quando foi feito, quando foi confirmado. Estava tudo na consulta e ficava
   * aqui dentro.
   */
  /** Quando ele deu o trabalho por feito (mandou a prova). */
  feitoEm: string | null;
  /**
   * O que o cliente pagou pelo trabalho — o número que lhe foi mostrado. Com
   * IVA incluído nas negociações abertas desde `IVA_INCLUIDO_DESDE`; sem IVA
   * nas de antes (01-10-2026). `ivaIncluido` diz qual.
   */
  clientePaga: number;
  /**
   * Trabalho CLYON de valor fixo — 02-10-2026. O cliente pagou à CLYON um
   * preço combinado por fora: `clientePaga` aqui seria um número inventado a
   * partir do valor do profissional. Ver `oferta-clyon.ts`.
   */
  trabalhoClyon: boolean;
  ivaIncluido: boolean;
  /**
   * EM DINHEIRO COM IVA INCLUÍDO, O QUE O PROFISSIONAL DEVE À CLYON — o IVA e
   * a comissão (`dividaDoProfissional`). Nulo em tudo o resto. 01-10-2026.
   */
  dividaDoProfissional: number | null;
  /** Essa dívida já entrou (referência paga, ou registada à mão). */
  dividaPaga: boolean;
  /**
   * O IVA E A TAXA, CADA UM COM O SEU ESTADO — 11-11-2026 (dono). Da carteira
   * dele (`dividasDe`), a mesma do separador «A receber dos profissionais».
   * Nulo enquanto a dívida não nasceu (trabalho por confirmar).
   */
  partesDaDivida: EstadoDaParte[] | null;
  /** O que se desconta ao profissional: o valor do trabalho menos o que ele recebe. */
  taxaDescontada: number;
  /** Pago pela plataforma, ou em dinheiro na mão dele. */
  forma: "plataforma" | "dinheiro";
  /*
   * QUANTO A CLYON FICA COM ESTE TRABALHO — 09-10-2026. *«Quero saber em
   * detalhes também quanto ganhamos com esse trabalho.»* Sem IVA, e pela
   * mesma conta das comissões dos assistentes (`lucroDoTrabalho`): num
   * trabalho normal, as duas taxas; num Trabalho CLYON, o preço ao cliente
   * menos o que o profissional recebe. Nulo num Trabalho CLYON antigo sem o
   * preço ao cliente escrito — escreve-se nos Trabalhos CLYON.
   */
  lucroDaClyon: number | null;
  /** O que o cliente paga, sem IVA. Nulo num Trabalho CLYON sem o preço escrito. */
  clienteSemIva: number | null;
  /**
   * A CONTA EM DEGRAUS — 15-10-2026. O que o cliente paga, o IVA, as taxas e o
   * que vai para o profissional (`conta-do-pagamento.ts`).
   */
  conta: ContaDoPagamento | null;
};

export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;

  const pool = await getPool();
  if (!pool) return NextResponse.json({ error: "Base indisponível" }, { status: 503 });

  try {
    const [linhas] = (await pool.execute(
      `SELECT p.id, p.name, p.email, p.phone, p.nif, p.estado, p.isActive,
              p.iban, p.ibanTitular, p.mbway,
              p.moradaFiscal, p.codigoPostalFiscal, p.localidadeFiscal,
              p.regimeIva, p.emiteFatura,
              n.id AS negociacaoId, n.pedidoId, n.valorAcordado,
              n.taxaCliente, n.taxaProfissional, n.contratadaEm, n.atribuidaEm, n.formaDePagamento, n.semFactura,
              -- Trabalho CLYON de valor fixo (02-10-2026): o preço do cliente passa por fora.
              n.ofertaClyon,
              -- Para o lucro da CLYON em cada trabalho (09-10-2026): o acréscimo
              -- do pagamento e, num Trabalho CLYON, o preço ao cliente e a taxa.
              n.acrescimoPagamento, o.valorFixoClyon, o.taxaClyon, o.precoClienteClyon,
              -- d33: a criação do pedido decide o modelo de um Trabalho CLYON.
              o.createdAt AS pedidoCriadoEm,
              n.confirmadoEm, n.execucaoEnviadaEm, n.feitoEm, n.pagoEm,
              -- O modelo de 15-11 (d31): a prova (o prazo) e o regime congelado.
              n.provaJson, n.regimeDoProfissional, p.regimeIvaConfirmadoEm,
              -- Com ou sem factura, antes do IVA incluído (15-10-2026).
              n.pagamentoParaQue,
              -- A abertura da negociação decide o modelo do preço (IVA incluído).
              n.createdAt AS negociacaoCriadaEm,
              o.serviceType, o.city,
              /*
               * QUEM, ONDE E QUANDO — para o trabalho ser RECONHECÍVEL.
               *
               * "Para eu dizer se já paguei preciso saber de qual se trata:
               * nome do cliente, número e localidade." — 18-09-2026.
               *
               * E tinha razão: o botão «Já paguei» tira dinheiro da conta da
               * CLYON com base no reconhecimento de quem carrega, e
               * «#325 · Recolha de móveis · Carcavelos» não chega para
               * reconhecer nada. Quem paga tem a transferência no homebanking
               * de um lado e esta lista do outro; o que faz a ponte entre as
               * duas é o NOME e o TELEFONE, não o número do pedido.
               */
              o.contactName, o.contactPhone, o.address, o.scheduledDate
         FROM providers p
         /*
          * TODAS as acordadas, e nao so as confirmadas.
          *
          * "A carteira deve mostrar os valores ja pagos, por pagar, e por
          * finalizar — seriam os trabalhos acordados mas ainda nao realizados."
          *
          * Faltava o terceiro monte, e e o que diz o que ai vem: trabalho
          * fechado com o profissional, dinheiro do cliente ja cativo, mas ainda
          * por fazer ou por confirmar. Sem ele, a carteira mostrava o passado e
          * calava o futuro — e e o futuro que diz se vale a pena esperar pela
          * proxima transferencia ou fazer ja esta.
          */
         LEFT JOIN negociacoes n
           ON n.providerId = p.id AND n.estado = 'acordada' 
         LEFT JOIN simulatorOrders o ON o.id = n.pedidoId
        /*
         * As contas APAGADAS ficam de fora.
         *
         * "Se o pro foi removido, ele deveria ter sido 100% apagado dos nossos
         * dados."
         *
         * Quase foi: quando não há passado, a linha é mesmo apagada. Quando há
         * — negociações, levantamentos, pedidos atribuídos — fica um número com
         * a etiqueta «Profissional removido» e mais nada: sem nome, email,
         * telefone, NIF, IBAN nem morada. É o mínimo para as negociações
         * antigas terem a que se agarrar, e para o cliente que o contratou
         * continuar a poder ver quem lhe fez o trabalho.
         *
         * O que não faz sentido nenhum é aparecer AQUI. Uma carteira é «a quem
         * pagar», e a uma etiqueta não se paga. Se alguma vez tiver dinheiro
         * por transferir, o filtro deixa-a passar — aí é um problema a sério e
         * tem de se ver.
         */
        WHERE p.isClyon = 0
          AND (p.estado <> 'apagado' OR EXISTS (
                SELECT 1 FROM negociacoes x
                 WHERE x.providerId = p.id AND x.estado = 'acordada' AND x.pagoEm IS NULL))
        ORDER BY p.name, n.confirmadoEm, n.updatedAt`,
    )) as [Array<Record<string, unknown>>, unknown];

    const porProfissional = new Map<number, ReturnType<typeof novaFicha>>();

    /*
     * A conta da casa, nos mesmos três estados do dinheiro deles.
     *
     * `fechada` é o que já está feito e pago dos dois lados — o único número
     * que é mesmo ganho. `ganha` é de trabalho confirmado que ainda tem
     * transferência por fazer: já é dela, mas o dinheiro ainda passa por aqui.
     * `porFinalizar` é promessa.
     */
    const clyon = { porFinalizar: 0, ganha: 0, fechada: 0, faturado: 0 };

    function novaFicha(l: Record<string, unknown>) {
      return {
        id: Number(l.id),
        nome: String(l.name ?? ""),
        email: (l.email as string) ?? null,
        telefone: (l.phone as string) ?? null,
        nif: (l.nif as string) ?? null,
        estado: (l.estado as string) ?? null,
        activo: Number(l.isActive) === 1,
        /* Para onde vai o dinheiro. */
        iban: (l.iban as string) ?? null,
        ibanTitular: (l.ibanTitular as string) ?? null,
        mbway: (l.mbway as string) ?? null,
        /* Para a factura, que é outra coisa. */
        moradaFiscal: (l.moradaFiscal as string) ?? null,
        codigoPostalFiscal: (l.codigoPostalFiscal as string) ?? null,
        localidadeFiscal: (l.localidadeFiscal as string) ?? null,
        regimeIva: (l.regimeIva as string) ?? null,
        emiteFatura: Number(l.emiteFatura) === 1,
        porPagar: [] as TrabalhoPorPagar[],
        /* Acordado, com o dinheiro do cliente cativo, e ainda por confirmar. */
        porFinalizar: [] as TrabalhoPorPagar[],
        /** Pago em dinheiro, ao profissional, no local. Não é a CLYON quem paga. */
        recebidoEmMao: 0,
        /**
         * O QUE ELE DEVE À CLYON — o IVA e a comissão dos trabalhos em dinheiro
         * já confirmados e ainda por pagar. 01-10-2026. Paga-se por referência
         * (gerada na confirmação, ou no cartão do trabalho em Negociações).
         */
        aPagarAClyon: 0,
        jaPago: 0,
        totalPorPagar: 0,
        totalPorFinalizar: 0,
      };
    }

    /*
     * AS DÍVIDAS JÁ PAGAS — uma consulta só, para os trabalhos em dinheiro com
     * IVA incluído. A dívida paga-se por referência, e a referência paga marca
     * a negociação como paga na tabela dos pagamentos (`negociacaoPaga`), como
     * um pagamento de cliente qualquer.
     */
    const pagas = await negociacoesPagas(
      linhas
        .filter(
          (l) =>
            l.negociacaoId != null &&
            temDividaDoProfissional(l.formaDePagamento, modeloDaLinha(l, l.negociacaoCriadaEm as Date | null)),
        )
        .map((l) => Number(l.negociacaoId)),
    );

    /*
     * O dinheiro do cliente já entrou? Pela plataforma, há um pagamento ligado
     * à negociação; em dinheiro, entrou na mão dele ao confirmar; num Trabalho
     * CLYON, conta como recebido ao confirmar (`oClientePagou`). Só para dizer
     * «recebido» ou «a receber» na conta (15-10-2026).
     */
    // Com o método (01-11-2026): «pago ao profissional, em mão» registado nos
    // Pagamentos não é dinheiro que a CLYON tenha para lhe pagar.
    // Também nos Trabalhos CLYON (04-11-2026, d9): o #479 e o #496 foram pagos
    // em mão ao parceiro e ficavam «por pagar», porque aqui nem se perguntava.
    const recebidos = await negociacoesPagasComDetalhe(
      linhas
        .filter((l) => l.negociacaoId != null && lerForma(l.formaDePagamento) !== "dinheiro")
        .map((l) => Number(l.negociacaoId)),
    );

    /*
     * O QUE CADA UM DEVE À CLYON, PELA CARTEIRA DELE — 11-11-2026 (dono). A
     * mesma conta do separador «A receber dos profissionais» e do bloqueio
     * (`dividasDosProfissionais` → `dividasDe`), com o IVA e a taxa cada um no
     * seu estado: o que falta é a soma das partes pendentes, e os dois ecrãs
     * dão sempre o mesmo número.
     */
    /*
     * O MODELO DE 15-11-2026 — d31 (o #612). O cliente paga ao profissional
     * diretamente: o trabalho nunca está «por pagar» pela CLYON, e o que ele
     * deve é a taxa e o IVA dela. A regra de `segueONovoModelo`, numa consulta.
     */
    const doNovoModelo = await contratadasNoNovoModelo(
      linhas
        .filter((l) => l.negociacaoId != null)
        .map((l) => ({
          id: Number(l.negociacaoId),
          ofertaClyon: l.ofertaClyon,
          pedidoCriadoEm: (l.pedidoCriadoEm as Date | string | null) ?? null,
          estado: "acordada",
          execucaoEnviadaEm: l.execucaoEnviadaEm,
          provaJson: l.provaJson,
          confirmadoEm: l.confirmadoEm,
          pagoEm: l.pagoEm,
        })),
    );
    const noNovo = (l: Record<string, unknown>) =>
      l.negociacaoId != null &&
      doNovoModelo.has(Number(l.negociacaoId)) &&
      !pagoAoProfissionalRegistado(l.formaDePagamento, recebidos.get(Number(l.negociacaoId))?.metodo);

    // d38 v2: num pago com folha final depois, o que saiu de facto (o acerto a favor fica na carteira dele).
    const transferidos = await transferidoAntesDasFolhasFinais(
      linhas.filter((l) => l.pagoEm != null && l.negociacaoId != null).map((l) => Number(l.negociacaoId)),
    ).catch(() => new Map<number, number>());
    const comDividaPossivel = [
      ...new Set(
        linhas
          .filter(
            (l) =>
              l.negociacaoId != null &&
              (noNovo(l) ||
                // d38 v2: um pago pode ter o acerto da folha final contra ele.
                transferidos.has(Number(l.negociacaoId)) ||
                lerForma(l.formaDePagamento) === "dinheiro" ||
                pagoAoProfissionalRegistado(
                  l.formaDePagamento,
                  recebidos.get(Number(l.negociacaoId))?.metodo,
                )),
          )
          .map((l) => Number(l.id)),
      ),
    ];
    const dividasDaCarteira = await dividasDosProfissionais(comDividaPossivel);
    const dividaDaNegociacao = new Map<number, DividaNaCarteira>();
    for (const ds of dividasDaCarteira.values()) for (const d of ds) dividaDaNegociacao.set(d.negociacaoId, d);
    // d39: a reserva do valor único (na parte da CLYON, no modelo de 15-11).
    const reservas = await reservasDe(linhas.filter((l) => l.negociacaoId != null).map((l) => Number(l.negociacaoId))).catch(
      () => new Map<number, number>(),
    );
    // d188: onde a CLYON assumiu o IVA da taxa — o parceiro passa só a taxa.
    const ivaAssumido = await ivaDaTaxaAssumidoDe(linhas.filter((l) => l.negociacaoId != null).map((l) => Number(l.negociacaoId))).catch(
      () => new Set<number>(),
    );

    for (const l of linhas) {
      const id = Number(l.id);
      if (!porProfissional.has(id)) porProfissional.set(id, novaFicha(l));
      const ficha = porProfissional.get(id)!;

      if (l.negociacaoId == null || l.valorAcordado == null) continue;
      const acordado = Number(l.valorAcordado);
      const taxas = taxasDaNegociacao(l);
      const recebe = quantoOProfissionalRecebe(acordado, taxas);
      /*
       * A COMISSÃO DA CASA, no mesmo trabalho e nos mesmos três montes.
       *
       * "Coloque também os ganhos da CLYON."
       *
       * Vem das duas pontas — 5% que o cliente paga a mais e 6% que se desconta
       * ao profissional — e por isso não se lê nem do que entra nem do que sai:
       * é a diferença entre os dois, e ninguém a via em lado nenhum.
       *
       * Segue os mesmos três estados do dinheiro dele, de propósito. Uma
       * comissão de um trabalho por fazer ainda não é ganho: é uma promessa,
       * como o dinheiro cativo do lado do cliente.
       */
      const comissao = comissaoDaClyon(acordado, taxas);
      // O que o cliente paga a serio: o valor acordado e SEM IVA, e o imposto
      // do regime de quem factura soma-se por cima. Sem isto, o "facturado aos
      // clientes" ficava 23% abaixo do que ha mesmo facturado.
      // Sem factura (21-10-2026): sem IVA — o cliente paga o valor do trabalho.
      const clientePaga = eSemFactura(l) ? contaDoCliente(acordado, taxas).semIva : contaDoCliente(acordado, taxas).total;
      const modelo = modeloDaLinha(l, l.negociacaoCriadaEm as Date | null);
      const comDivida = temDividaDoProfissional(l.formaDePagamento, modelo);
      /*
       * PAGO EM MÃO NUM TRABALHO DA PLATAFORMA — 01-11-2026. A mesma regra da
       * carteira dele (`pago-em-mao.ts`): recebido em mão, e a taxa fica a
       * dever-se à CLYON até ser abatida no saldo.
       */
      const fecho = recebidos.get(Number(l.negociacaoId)) ?? null;
      const emMaoRegistado = pagoAoProfissionalRegistado(l.formaDePagamento, fecho?.metodo);
      const daCarteira = dividaDaNegociacao.get(Number(l.negociacaoId)) ?? null;
      // O modelo de 15-11 (d31): o cliente pagou-lhe diretamente; ele deve a taxa e o IVA dela.
      const novo = noNovo(l);
      // Por pagar: o que falta (a soma das partes pendentes); paga: a dívida inteira.
      const divida = daCarteira
        ? daCarteira.total
        : novo
          ? (taxaAPassarAClyon(acordado, comSemFatura(taxas, l.semFactura), "normal", reservas.get(Number(l.negociacaoId)) ?? 0, ivaAssumido.has(Number(l.negociacaoId)))?.total ?? null)
          : comDivida
          ? dividaDoProfissional(acordado, taxas).total
          : emMaoRegistado
            ? dividaDoRegistoEmMao(acordado, taxas, fecho?.valor).total
            : null;
      const dividaPaga = daCarteira
        ? daCarteira.paga
        : novo
          ? recebidos.has(Number(l.negociacaoId))
          : comDivida
          ? pagas.has(Number(l.negociacaoId))
          : emMaoRegistado && fecho?.abatimentoAParte != null;

      const trabalhoClyon = typeof l.ofertaClyon === "string" && l.ofertaClyon !== "";
      /*
       * d33: só o Trabalho CLYON do modelo ANTIGO tem o preço do cliente a passar
       * pela CLYON; o de depois do corte é como os outros do modelo novo (o
       * cliente paga ao parceiro). `trabalhoClyon` fica para o ecrã e o lucro.
       */
      const clyonAntigo =
        trabalhoClyonDoModeloAntigo(
          {
            ofertaClyon: l.ofertaClyon,
            pedidoCriadoEm: (l.pedidoCriadoEm as Date | string | null) ?? null,
            // d122: o que já andou fica como foi.
            confirmadoEm: (l.confirmadoEm as Date | string | null | undefined) ?? null,
            pagoAoProfissionalEm: (l.pagoEm as Date | string | null | undefined) ?? null,
          },
          agoraDoModelo(),
        ) ||
        // d58: um Trabalho CLYON que o cliente pagou à CLYON (lido em `contratadasNoNovoModelo`) é do antigo.
        (trabalhoClyon && !doNovoModelo.has(Number(l.negociacaoId)));
      const doLucro = lucroDoTrabalho({
        id: Number(l.pedidoId),
        status: null,
        valorAcordado: acordado,
        taxaCliente: l.taxaCliente as string | null,
        taxaProfissional: l.taxaProfissional as string | null,
        acrescimoPagamento: l.acrescimoPagamento as string | null,
        valorFixoClyon: trabalhoClyon ? (l.valorFixoClyon as string | null) : null,
        taxaClyon: l.taxaClyon as string | null,
        precoClienteClyon: l.precoClienteClyon as string | null,
      });
      const semPrecoAoCliente = doLucro.fonte === "falta_preco_ao_cliente";
      /*
       * O DINHEIRO DO CLIENTE JÁ ENTROU NA CLYON? — d31 (CEO e dono, 15-11-2026; o #612).
       * Um Trabalho CLYON contava como recebido ao confirmar, e ficava «A pagar»
       * (e na carteira dele «pode pedir a transferência») sem o cliente ter pago.
       * A mesma pergunta da carteira dele (`oClientePagou`) e dos Pagamentos: o
       * pagamento do cliente ligado à negociação; antes do corte de 01-10, sim.
       */
      const clienteJaPagou =
        !verificaOPagamento({ negociacaoCriadaEm: (l.negociacaoCriadaEm as Date | string | null) ?? null }) ||
        recebidos.has(Number(l.negociacaoId));
      const trabalho: TrabalhoPorPagar = {
        trabalhoClyon,
        negociacaoId: Number(l.negociacaoId),
        pedidoId: Number(l.pedidoId),
        servico: (l.serviceType as string) ?? null,
        cidade: (l.city as string) ?? null,
        cliente: ((l.contactName as string) ?? "").trim() || null,
        telefoneDoCliente: ((l.contactPhone as string) ?? "").trim() || null,
        morada: ((l.address as string) ?? "").trim() || null,
        quando: l.scheduledDate ? String(l.scheduledDate).slice(0, 10) : null,
        profissional: ficha.nome,
        valorAcordado: acordado,
        recebe,
        confirmadoEm: l.confirmadoEm ? new Date(l.confirmadoEm as string).toISOString() : null,
        /* Ele ja mandou a prova e falta so alguem confirmar? Muda a espera. */
        aguardaConfirmacao: l.confirmadoEm == null && l.execucaoEnviadaEm != null,
        // Quando foi feito (d36): `feitoEm`; nos de antes, o «Está feito».
        feitoEm: (l.feitoEm ?? l.execucaoEnviadaEm)
          ? new Date((l.feitoEm ?? l.execucaoEnviadaEm) as string).toISOString()
          : null,
        clientePaga: novo
          ? (contaDoValorAcordado(acordado, comSemFatura(taxas, l.semFactura), regimeDaNegociacao(l), reservas.get(Number(l.negociacaoId)) ?? 0)?.totalAoClienteCent ?? 0) / 100
          : precoDoCliente(acordado, taxas, modelo).aPagar,
        ivaIncluido: modelo === "iva_incluido",
        dividaDoProfissional: divida,
        dividaPaga,
        partesDaDivida: daCarteira?.partes ?? null,
        // Ao centimo, e no servidor: a subtraccao em virgula flutuante no ecra
        // dava 11,399999 € na linha de um trabalho de 190 €.
        taxaDescontada: Math.round((acordado - recebe) * 100) / 100,
        forma: novo || lerForma(l.formaDePagamento) === "dinheiro" || emMaoRegistado ? "dinheiro" : "plataforma",
        lucroDaClyon: semPrecoAoCliente ? null : doLucro.lucro,
        clienteSemIva: trabalhoClyon
          ? semPrecoAoCliente
            ? null
            : doLucro.valor
          : contaDoCliente(acordado, taxas, Number(l.acrescimoPagamento ?? 0) || 0).semIva,
        // Antes do IVA incluído, sem declaração, sem factura — como o «cliente pagou» da linha.
        conta: contaDaLinha(
          l,
          lerForma(l.formaDePagamento) === "dinheiro" ? l.confirmadoEm != null : clienteJaPagou,
          true,
        ),
      };
      // d205: marcado «Sem fatura», o IVA da taxa vai por dentro (comSemFatura).
      // O modelo de 15-11 (d31): a conta do modelo novo — a taxa por receber dele, nunca «a pagar ao profissional».
      if (novo) trabalho.conta = contaDoNovoModelo(
          acordado,
          comSemFatura(taxas, l.semFactura),
          regimeDaNegociacao(l),
          dividaPaga === true,
          reservas.get(Number(l.negociacaoId)) ?? 0,
          // d188: a CLYON assumiu o IVA da taxa — o último degrau é só a taxa.
          ivaAssumido.has(Number(l.negociacaoId)),
        );
      // Do modelo novo e registado «pago ao profissional» (o #588): a parte da CLYON da regra do pago em mão.
      else if (emMaoRegistado && doNovoModelo.has(Number(l.negociacaoId))) {
        trabalho.conta = contaDoRegistoNoNovoModelo(
          dividaDoRegistoEmMao(acordado, taxas, fecho?.valor),
          taxas.cliente + taxas.profissional,
          dividaPaga === true,
        );
      }

      /* Três montes, e cada trabalho está exactamente num deles. */
      /*
       * EM DINHEIRO NÃO HÁ NADA A PAGAR PELA CLYON — 21-09-2026.
       *
       * O cliente entregou o serviço ao profissional em mão. Esta lista é «a
       * quem pagar», e pô-lo em «por pagar» era o botão «Já paguei» a tirar da
       * conta da CLYON dinheiro que nunca lá entrou. Conta-se à parte, e a
       * comissão da CLYON neste trabalho vem da referência ao cliente — não
       * do profissional.
       *
       * O MONTE DECIDE-SE PELA MESMA PERGUNTA DOS PAGAMENTOS — 04-11-2026 (d9,
       * dono): *«Um trabalho pago em mão ao profissional nunca entra no "A
       * pagar".»* Trabalho CLYON ou não (`monteNasCarteiras`).
       */
      const monte = monteNasCarteiras({
        formaDePagamento: (l.formaDePagamento as string | null) ?? null,
        comoEntrou: fecho?.metodo ?? null,
        confirmadoEm: l.confirmadoEm,
        pagoEm: l.pagoEm,
        novoModelo: novo,
        clientePagou: clienteJaPagou,
      });
      if (monte === "em_mao") {
        if (l.confirmadoEm != null) {
          ficha.recebidoEmMao = Math.round((ficha.recebidoEmMao + recebe) * 100) / 100;
          clyon.ganha = Math.round((clyon.ganha + comissao) * 100) / 100;
          if (!clyonAntigo) clyon.faturado = Math.round((clyon.faturado + clientePaga) * 100) / 100;
        } else {
          clyon.porFinalizar = Math.round((clyon.porFinalizar + comissao) * 100) / 100;
          ficha.porFinalizar.push(trabalho);
          ficha.totalPorFinalizar = Math.round((ficha.totalPorFinalizar + recebe) * 100) / 100;
        }
        continue;
      }

      if (monte === "pago") {
        const saiu = Math.min(recebe, transferidos.get(Number(l.negociacaoId)) ?? recebe);
        ficha.jaPago = Math.round((ficha.jaPago + saiu) * 100) / 100;
        clyon.fechada = Math.round((clyon.fechada + comissao) * 100) / 100;
        if (!clyonAntigo) clyon.faturado = Math.round((clyon.faturado + clientePaga) * 100) / 100;
        continue;
      }
      // d31 (o #612): confirmado, mas o cliente ainda não pagou — ainda não se transfere.
      if (monte === "a_espera_do_cliente") trabalho.clienteAindaNaoPagou = true;
      if (monte === "por_finalizar" || monte === "a_espera_do_cliente") {
        clyon.porFinalizar = Math.round((clyon.porFinalizar + comissao) * 100) / 100;
        ficha.porFinalizar.push(trabalho);
        ficha.totalPorFinalizar = Math.round((ficha.totalPorFinalizar + recebe) * 100) / 100;
        continue;
      }
      ficha.porPagar.push(trabalho);
      ficha.totalPorPagar = Math.round((ficha.totalPorPagar + recebe) * 100) / 100;
      clyon.ganha = Math.round((clyon.ganha + comissao) * 100) / 100;
      if (!clyonAntigo) clyon.faturado = Math.round((clyon.faturado + clientePaga) * 100) / 100;
    }

    /*
     * Quem tem dinheiro à espera vem primeiro, e do maior para o menor: é a
     * ordem por que se fazem as transferências. Os outros ficam em baixo,
     * porque a ficha deles continua a ser útil — é lá que se vê que falta o
     * IBAN antes de haver trabalho para pagar.
     */
    // O que deve à CLYON: a soma das partes pendentes, da carteira dele (11-11-2026).
    for (const [pid, ds] of dividasDaCarteira) {
      const ficha = porProfissional.get(pid);
      if (ficha) {
        ficha.aPagarAClyon =
          Math.round(ds.filter((d) => !d.paga).reduce((s, d) => s + d.porPagar, 0) * 100) / 100;
      }
    }

    const carteiras = [...porProfissional.values()].sort(
      (a, b) =>
        b.totalPorPagar - a.totalPorPagar ||
        b.totalPorFinalizar - a.totalPorFinalizar ||
        a.nome.localeCompare(b.nome, "pt"),
    );

    /*
     * A CARTEIRA COMO ELE A VÊ — 30-10-2026. O mesmo `contaDaCarteira` do
     * painel e da app Pro, pela mesma porta, para quem tem trabalho: «Por
     * receber», «Recebido» e «À espera», e os trabalhos um a um.
     */
    const agora = new Date();
    await Promise.all(
      carteiras
        .filter((c) => c.porPagar.length + c.porFinalizar.length > 0 || c.jaPago > 0 || c.recebidoEmMao > 0)
        .map(async (c) => {
          try {
            const conta = await contaDaCarteiraDoProfissional(c.id, agora);
            Object.assign(c, { comoEleVe: conta.resumo, trabalhosComoEleVe: conta.linhas });
          } catch (e) {
            console.error("[api/admin/carteiras] carteira de", c.id, e);
          }
        }),
    );

    const total = carteiras.reduce((s, c) => s + c.totalPorPagar, 0);
    const totalPorFinalizar = carteiras.reduce((s, c) => s + c.totalPorFinalizar, 0);
    const totalJaPago = carteiras.reduce((s, c) => s + c.jaPago, 0);
    const semComoPagar = carteiras.filter((c) => c.totalPorPagar > 0 && !c.iban && !c.mbway).length;
    const totalAPagarAClyon = carteiras.reduce((s, c) => s + c.aPagarAClyon, 0);

    return NextResponse.json({
      carteiras,
      total: Math.round(total * 100) / 100,
      totalPorFinalizar: Math.round(totalPorFinalizar * 100) / 100,
      totalJaPago: Math.round(totalJaPago * 100) / 100,
      /* O que os profissionais devem à CLYON de trabalhos em dinheiro (IVA e comissão). */
      totalAPagarAClyon: Math.round(totalAPagarAClyon * 100) / 100,
      clyon: {
        porFinalizar: clyon.porFinalizar,
        ganha: clyon.ganha,
        fechada: clyon.fechada,
        /* O que os clientes pagaram ao todo, para dar escala à comissão. */
        faturado: clyon.faturado,
      },
      semComoPagar,
      // O acerto de 01-11-2026 («tudo quitado até esta data»): quantos e quanto.
      acerto: await resumoDaQuitacao(),
    });
  } catch (e) {
    console.error("[api/admin/carteiras]", e);
    return NextResponse.json({ error: "Erro ao listar as carteiras" }, { status: 500 });
  }
}

/**
 * Marcar um trabalho como pago, depois de a transferência sair do banco.
 *
 * `pagoEm` é a data que fecha o dinheiro: é ela que a carteira do profissional
 * lê para deixar de o mostrar como disponível. Sem isto, o backoffice pagava e
 * o painel dele continuava a dizer que tinha saldo à espera — e o próximo
 * pagamento saía duas vezes.
 *
 * Os guardas vivem no SQL: só marca o que está acordado, confirmado e por
 * pagar. Carregar duas vezes no mesmo botão não paga duas vezes.
 *
 * IGUAL AOS PAGAMENTOS — 28-10-2026 (d4). Há três botões para o mesmo facto
 * (este, o «Já pagámos» dos Pagamentos e os Levantamentos) e só este não
 * avisava o profissional, nem recusava no servidor um trabalho em dinheiro (só
 * o ecrã escondia o botão). Agora recusa (409, como `pago-ao-profissional`) e
 * manda o mesmo «A CLYON pagou-lhe X €», depois de gravado.
 */
export async function POST(req: NextRequest) {
  // Só o administrador — 03-10-2026, decisão do dono: nesta secção o assistente
  // só vê; mexer em dinheiro ou em taxas é do administrador. Ver
  // `ESCRITAS_SO_DO_ADMINISTRADOR` em papel-do-painel.ts.
  const { err, colab } = await requireAdminGeral(req);
  if (err) return err;

  let corpo: { negociacaoId?: unknown; nota?: unknown; motivo?: unknown };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const negociacaoId = Number(corpo.negociacaoId);
  if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) {
    return NextResponse.json({ error: "Trabalho não indicado." }, { status: 400 });
  }
  const nota =
    typeof corpo.nota === "string" && corpo.nota.trim().length > 0
      ? corpo.nota.trim().slice(0, 200)
      : null;

  const pool = await getPool();
  if (!pool) return NextResponse.json({ error: "Base indisponível" }, { status: 503 });

  try {
    const [antes] = (await pool.execute(
      `SELECT n.pedidoId, n.valorAcordado, n.taxaCliente, n.taxaProfissional, n.contratadaEm, n.atribuidaEm,
              n.formaDePagamento,
              p.name AS profissionalNome, p.email AS emailDoProfissional,
              -- Como o cliente pagou (04-11-2026, d9): registado «pago ao profissional»
              -- também é em mão, e a CLYON não transfere nada.
              pg.metodo AS comoEntrou, pg.pagoEm AS clientePagouEm,
              n.ofertaClyon, o.valorFixoClyon
         FROM negociacoes n JOIN providers p ON p.id = n.providerId
         LEFT JOIN simulatorOrders o ON o.id = n.pedidoId
         LEFT JOIN pagamentos pg ON pg.negociacaoPaga = n.id
        WHERE n.id = ? LIMIT 1`,
      [negociacaoId],
    )) as [Array<{
        clientePagouEm: Date | string | null;
        ofertaClyon: string | null;
        valorFixoClyon: string | null;
        pedidoId: number;
        valorAcordado: string | null;
        taxaCliente: string | null;
        taxaProfissional: string | null;
        formaDePagamento: string | null;
        profissionalNome: string;
        emailDoProfissional: string | null;
        comoEntrou: string | null;
      }>, unknown];
    const linha = antes[0];
    if (!linha) return NextResponse.json({ error: "Trabalho não encontrado." }, { status: 404 });

    // Em mão — combinado em dinheiro, ou registado «pago ao profissional» (04-11-2026,
    // d9, a mesma pergunta dos Pagamentos): o profissional recebeu do cliente, e não
    // há nada a transferir. Assim o #479 e o #496 não se pagam duas vezes.
    if (monteNasCarteiras({ formaDePagamento: linha.formaDePagamento, comoEntrou: linha.comoEntrou }) === "em_mao") {
      return NextResponse.json(
        { error: "Este trabalho é pago em mão ao profissional — a CLYON não lhe transfere nada." },
        { status: 409 },
      );
    }

    // d5 (22/11): num Trabalho CLYON o profissional recebe depois do cliente; antes, só com motivo escrito.
    const pode = podePagarAoProfissional(linha, corpo.motivo);
    if (!pode.ok) {
      return NextResponse.json({ error: PAGAR_ANTES_DO_CLIENTE, pedeMotivo: true }, { status: 409 });
    }

    const [res] = (await pool.execute(
      `UPDATE negociacoes SET pagoEm = NOW()
        WHERE id = ? AND estado = 'acordada'
          AND confirmadoEm IS NOT NULL AND pagoEm IS NULL`,
      [negociacaoId],
    )) as [{ affectedRows?: number }, unknown];

    if (Number(res?.affectedRows ?? 0) === 0) {
      return NextResponse.json(
        { error: "Não há nada para pagar: ou o trabalho não está confirmado, ou já foi pago." },
        { status: 409 },
      );
    }

    const recebe =
      linha.valorAcordado != null
        ? quantoOProfissionalRecebe(Number(linha.valorAcordado), taxasDaNegociacao(linha))
        : null;
    const porQuem = colab?.nome ?? "a CLYON";
    const quanto = recebe != null ? `${recebe.toFixed(2).replace(".", ",")} €` : "o valor acordado";

    await appendOrderHistory(linha.pedidoId, {
      type: "created",
      by: null,
      message:
        `Pagamento a ${linha.profissionalNome} marcado como feito por ${porQuem} — ${quanto}` +
        (nota ? ` (${nota})` : "") +
        ". Transferência feita fora da plataforma." +
        (pode.adiantadoPor ? ` Pago antes de o cliente pagar, com o motivo: ${pode.adiantadoPor}.` : ""),
    });

    await registarSemFalhar({
      acontecimento: "levantamento_pago",
      pedidoId: linha.pedidoId,
      negociacaoId,
      autorTipo: "clyon",
      autorNome: porQuem,
      valor: recebe,
      resumo:
        `Pagamento manual a ${linha.profissionalNome} de ${quanto}, marcado por ${porQuem}` +
        (nota ? `: ${nota}` : ""),
    });

    // «Já paguei» no telemóvel do profissional, como nos Pagamentos — depois de gravado. Nunca lança.
    if (recebe != null) {
      await avisarProfissionalPagoPorPush({
        email: linha.emailDoProfissional,
        valor: recebe,
        pedidoId: linha.pedidoId,
        negociacaoId,
      });
    }

    // d76 (20-11-2026): se este era o segundo dos dois pagamentos, o pedido fica realizado. Nunca lança.
    await fecharSePagoDosDoisLados({ negociacaoId });

    return NextResponse.json({ ok: true, pago: recebe });
  } catch (e) {
    console.error("[api/admin/carteiras POST]", e);
    return NextResponse.json({ error: "Não foi possível marcar como pago" }, { status: 500 });
  }
}
