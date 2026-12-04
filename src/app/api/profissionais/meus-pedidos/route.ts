import { lerPessoasDoPedido } from "@/lib/tabela-das-mudancas";
import { NextRequest, NextResponse } from "next/server";
import { reservasDe } from "@/lib/reserva-na-base";
import { ivaDaTaxaAssumidoDe, semFaturaDe } from "@/lib/iva-da-taxa-assumido-lido";
import { NOTA_AO_PARCEIRO_SEM_FATURA } from "@/lib/valor-final-para-o-parceiro";
import { negociacoesDoProfissional, getPool, custosEBaseDoProfissional, mudancasEscolhidasDoProfissional } from "@/lib/db";
import { mudancaEscolhida, semDerrubar, taxasDaMudancaEscolhida } from "@/lib/mudanca-escolhida-pelo-cliente";
import type { MudancaEscolhidaNaBase } from "@/lib/db";
import { getActivePricingMap } from "@/lib/pricing-helper";
import {
  parametrosDoMapa,
  sugerirParaOProfissional,
  type ParametrosDeCusto,
  type CustosDoProfissional,
  type PedidoParaSugestao,
} from "@/lib/sugestao-para-o-profissional";
import { tokenDoProfissional } from "@/lib/profissional-auth";
import { sessaoActivaDoProfissional } from "@/lib/sessao-activa-do-profissional";
import { vistaParaOEstado } from "@/lib/pedido-valores";
import { quantoOProfissionalRecebe, taxasDaNegociacao, comSemFatura } from "@/lib/taxas-plataforma";
import { lerForma } from "@/lib/forma-de-pagamento";
import { modoDaOferta } from "@/lib/oferta-clyon";
import { pedidoArrumado } from "@/lib/pedido-arrumado";
import { fechadoSemResposta, FECHADO_SEM_RESPOSTA } from "@/lib/textos-dos-avisos-ao-profissional";
import { fimParaOProfissional } from "@/lib/fim-do-pedido";
import { avisosDoFimDoProfissional, motivosDoFimDoProfissional } from "@/lib/fim-do-pedido-na-base";
import { cargaParaEste, fraseDaCarga } from "@/lib/carga-da-carrinha";
import { viaturaDaCargaParaOParceiro } from "@/lib/viaturas";
import { avisoDaBase, lerBase } from "@/lib/base-do-preco";
import { fraseDaBaseAoProfissional } from "@/lib/frase-da-base";
import { cargasFeitasNoTotal, diasDoTrabalho, diasPorExtenso, jaEODiaDoTrabalho, podeDarPorFeitoNoDia } from "@/lib/varios-dias";
import { diasDasHorasDeJson, diasParaOsCampos } from "@/lib/dias-das-horas";
import { horasFeitas, registoRealDeJson, registoRealEmPalavras } from "@/lib/registo-real";
import {
  diaDoInicio,
  estadoDasHorasParaQuemFez,
  horaNoCampo,
  horasConfirmadas,
  horasContestadas,
  horasMarcadas,
  horasPrevistasDaLinha,
  podeDarPorFeitoComAsHoras,
  podeMarcarHoras,
  valorPorHoraDe,
} from "@/lib/horas-do-trabalho";
import { lerMateriaisDaProposta, materiaisParaOProfissional } from "@/lib/materiais-da-proposta";
import { resumoDaLinha } from "@/lib/horas-no-servidor";
import {
  camposDaFolha,
  contextoDaFolha,
  estadoDaFolha,
  estadoDaFolhaParaOParceiro,
  folhaDeJson,
  folhaNoEcra,
  historicoParaVer,
  lerHistoricoDaFolha,
  rascunhoDeJson,
  regraDaFolha,
} from "@/lib/folha-da-mudanca";
import { percursoDeJson, percursoParaOParceiro } from "@/lib/mapa-do-percurso";
import { podeMostrarConcluir } from "@/lib/viagem-ate-ao-cliente";
import { diaEmLisboa, instanteDaBase } from "@/lib/hora-de-lisboa";
import { distanciasRodoviarias } from "@/lib/distancia-rodoviaria";
import { faseDoTrabalho, diasAteLibertar } from "@/lib/trabalho";
import { semContactoDepoisDoFim } from "@/lib/contacto-so-enquanto-ha-trabalho";
import { ajustesDe, vistaDoAjuste } from "@/lib/ajuste-no-local";
import { clientePagouNoCartao } from "@/lib/carteira";
import { taxaAPassarAClyon } from "@/lib/taxa-a-passar-a-clyon";
import { pagamentoRegistadoParaOParceiro } from "@/lib/pagamento-registado-para-o-parceiro";
import { pagamentosAVerificar, trabalhosDaCarteira } from "@/lib/carteira-do-profissional";
import { dividasDe } from "@/lib/carteira";
import { comoRecebeNoNovoModelo } from "@/lib/como-recebe-no-novo-modelo";
import { fraseDoQueFicaEPassa } from "@/lib/novo-modelo";
import { transferenciasAEspera } from "@/lib/pagamentos-na-base";
import { negociacoesNoNovoModelo, podeProporDoProfissional, regimesDasNegociacoes } from "@/lib/novo-modelo-no-servidor";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { indisponibilidadesDoProfissional } from "@/lib/indisponibilidades-na-base";
import { notaDeIndisponibilidade } from "@/lib/indisponibilidade";
import { diaMudouNaAgenda } from "@/lib/textos-da-agenda-do-profissional";

export const runtime = "nodejs";
// Nunca em cache: a sugestão de cada pedido depende dos custos que ele acabou
// de gravar no perfil — "após guardar, os meus trabalhos devem actualizar
// automaticamente".
export const dynamic = "force-dynamic";

/**
 * Os pedidos deste profissional, para o painel dele.
 *
 * A sessão vem do cookie e mais nada. O `providerId` NUNCA vem do corpo nem da
 * query: se viesse, bastava mudar um número no endereço para ler os pedidos —
 * e as negociações — de outro profissional.
 *
 * Cada pedido passa por `vistaDoProfissional` antes de sair. A consulta traz
 * colunas do pedido, e entre elas podia vir o valor máximo do cliente ou a
 * morada exacta no dia em que alguém acrescentasse um campo à consulta. A lista
 * de permissões é o que impede isso de acontecer por distracção.
 */
/**
 * O que vem da base transformado num ponto do mapa — ou nada.
 *
 * As coordenadas do trabalho chegam em TEXTO (saem de dentro do JSON), e as
 * do profissional podem chegar como DECIMAL. Um `"null"` de JSON vira NaN
 * aqui, e NaN devolve `null` — que é o que faz o ecrã calar-se em vez de
 * mostrar uma distância inventada.
 */
/** O valor da proposta pendente do CLIENTE, lido do JSON gravado; null se não há. */
function valorPendenteDoCliente(json: string | null | undefined): number | null {
  if (typeof json !== "string" || !json.trim()) return null;
  try {
    const lista = JSON.parse(json);
    if (!Array.isArray(lista)) return null;
    for (let i = lista.length - 1; i >= 0; i--) {
      const p = lista[i] as { por?: unknown; estado?: unknown; valor?: unknown };
      if (p?.estado === "pendente") {
        const v = Number(p.valor);
        return p.por === "cliente" && Number.isFinite(v) ? v : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/** Ele já pôs um número nesta negociação (o prazo para responder deixa de contar). */
function jaRespondeuNaNegociacao(json: string | null | undefined): boolean {
  if (typeof json !== "string" || !json.trim()) return false;
  try {
    const lista = JSON.parse(json);
    return Array.isArray(lista) && lista.some((p: { por?: unknown }) => p?.por === "profissional");
  } catch {
    return false;
  }
}

function ponto(
  lat: string | number | null | undefined,
  lng: string | number | null | undefined,
): { lat: number; lng: number } | null {
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { lat: a, lng: b };
}

export async function GET(req: NextRequest) {
  const sessao = await sessaoActivaDoProfissional(tokenDoProfissional(req));
  if (!sessao) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  try {
    const linhas = await negociacoesDoProfissional(sessao.providerId);
    // d35: as indisponibilidades dele, para a nota nos pedidos por decidir. Sem elas, nenhuma nota.
    const minhasIndisponibilidades = await indisponibilidadesDoProfissional(sessao.providerId).catch(() => []);

    /*
     * Quais é que o cliente já pagou — uma consulta para a lista toda.
     *
     * Só pelos trabalhos que a carteira verifica (`verificaOPagamento`: desde
     * 01-10-2026, os de negociações abertas a partir do corte). Pelos outros
     * não há pagamentos por onde perguntar.
     */
    const pagos = await pagamentosAVerificar(linhas);
    // O cliente escolheu pagar por transferência e ela ainda não entrou (02-11-2026).
    const aCaminho = await transferenciasAEspera(linhas.map((l) => Number(l.id))).catch(() => new Set<number>());
    /*
     * OS TRABALHOS DO MODELO DE 15-11 — d17 (13-11-2026), pela regra da Mesa
     * (`negociacoesNoNovoModelo`, com os pagamentos lidos). Neles o cliente paga
     * ao parceiro: «o cliente ainda não pagou à CLYON» deixa de existir. Antes
     * da data, nenhum, sem ir à base.
     */
    const doNovoModelo = await negociacoesNoNovoModelo(
      linhas as unknown as Parameters<typeof negociacoesNoNovoModelo>[0],
      agoraDoModelo(),
    ).catch(() => new Set<number>());
    // d39: a reserva do valor único, nos do modelo de 15-11 — entra no que passa à CLYON.
    const reservas = await reservasDe([...doNovoModelo]).catch(() => new Map<number, number>());
    // d188: onde a CLYON assumiu o IVA da taxa — o parceiro passa só a taxa.
    const ivaAssumido = await ivaDaTaxaAssumidoDe([...doNovoModelo]).catch(() => new Set<number>());
    // d205: os marcados «Sem fatura» — a taxa leva o IVA por dentro, e a fatura do trabalho continua a ser dele.
    const semFatura = await semFaturaDe([...doNovoModelo]).catch(() => new Set<number>());

    const agora = new Date();

    /*
     * O QUE PASSA À CLYON, TRABALHO A TRABALHO — d4 (CEO e dono, 18-11-2026).
     * A mesma conta da carteira (`dividasDe`): quanto falta, se já está pago e
     * quando nasceu, para o «Como recebe» dizer «A passar à CLYON · X € até
     * dd/mm» — e «em atraso» só depois do prazo. Só com trabalhos do modelo de
     * 15-11, e nunca derruba a lista.
     */
    const valoresAPassar = await semDerrubar(
      async () => {
        if (doNovoModelo.size === 0) return new Map<number, { total: number; paga: boolean; nasceuEm: Date | null }>();
        const daCarteira = await trabalhosDaCarteira(linhas.filter((l) => doNovoModelo.has(Number(l.id))) as never);
        return new Map(
          dividasDe(daCarteira, agora)
            .filter((d) => d.novoModelo === true)
            .map((d) => [d.negociacaoId, { total: d.total, paga: d.paga, nasceuEm: d.nasceuEm }] as const),
        );
      },
      new Map<number, { total: number; paga: boolean; nasceuEm: Date | null }>(),
      "meus-pedidos",
    );

    /*
     * AS MUDANÇAS EM QUE O CLIENTE O ESCOLHEU — 11-11-2026 (fase 2). Uma leitura
     * à parte, que nunca derruba a lista: sem ela, o ecrã fica como antes.
     */
    const escolhidas = await semDerrubar(
      () => mudancasEscolhidasDoProfissional(sessao.providerId),
      new Map<number, MudancaEscolhidaNaBase>(),
      "meus-pedidos",
    );
    /*
     * O REGIME DE IVA DELE NAS MUDANÇAS DO MODELO DE 15-11 — d3 (18-11-2026):
     * o congelado na negociação (ou o do perfil, antes de contratar). A folha,
     * o «Confirmo» e a estimativa fazem a conta com ele, como o valor final.
     */
    /*
     * d182 (CEO e dono, 01-12-2026): o regime de TODOS os trabalhos do modelo de
     * 15-11, e não só das mudanças — o «O cliente paga-lhe X» de cada ecrã do
     * parceiro faz a conta com ele (`valor-final-para-o-parceiro.ts`).
     */
    const regimes = await regimesDasNegociacoes([...doNovoModelo]).catch(
      () => new Map<number, "normal" | "isento">(),
    );
    const modeloDaMudanca = (id: number) =>
      doNovoModelo.has(id) ? { novoModelo: true, regime: regimes.get(id) ?? ("normal" as const) } : null;

    /*
     * A SUGESTÃO DA CLYON, CALCULADA PARA ELE.
     *
     * Os parâmetros são os do simulador (uma leitura para a lista inteira) e
     * os custos são os do perfil dele, se os tiver. A conta em si é pura —
     * `sugerirParaOProfissional` — e nunca pode derrubar a lista: sem
     * parâmetros ou com um pedido estranho, o cartão sai sem sugestão e mais
     * nada.
     */
    let parametros: ParametrosDeCusto | null = null;
    let custos: CustosDoProfissional | null = null;
    /*
     * A CARRINHA DELE -- variavel propria, e nao um campo de `custos`.
     *
     * Vem na mesma leitura, mas `CustosDoProfissional` e o contrato da conta
     * de custos e a carrinha nao entra nela. Meter la um campo que so serve
     * para um rotulo obrigava a sugestao a conhecer uma coisa de que nao
     * precisa.
     */
    let carrinhaDele: string | null = null;
    try {
      const [mapa, perfil] = await Promise.all([
        getActivePricingMap(),
        custosEBaseDoProfissional(sessao.providerId),
      ]);
      parametros = parametrosDoMapa(mapa);
      custos = perfil ?? null;
      carrinhaDele = perfil?.tipoVeiculo ?? null;
    } catch (e) {
      console.error("[profissionais/meus-pedidos] parâmetros da sugestão", e);
    }
    /*
     * ⚠️ O QUE ISTO NAO FAZ: nao mexe no `querPagar` nem no `recebeSeAceitar`.
     *
     * Nenhum sitio do sistema multiplica o valor pelo numero de cargas -- o
     * `baseDoPreco: "carga"` e uma etiqueta, e a plataforma cobra o valor
     * acordado tal e qual. Descontar aqui o valor que ele aceita fazia um
     * profissional de carrinha pequena aceitar 150 EUR e fazer duas viagens e
     * meia por 150 EUR, que e o contrario exacto do que isto serve.
     *
     * Isto informa a DECISAO: o que uma carga vale na carrinha dele, e
     * quantas viagens o trabalho lhe leva. Ver `carga-da-carrinha.ts`.
     */
    const cargaSegura = (baseDoPreco: unknown, valorEscrito: number | null) => {
      if (lerBase(baseDoPreco) !== "carga") return null;
      try {
        return fraseDaCarga(cargaParaEste(valorEscrito, carrinhaDele));
      } catch (e) {
        console.error("[profissionais/meus-pedidos] carga da carrinha", e);
        return null;
      }
    };

    const sugestaoSegura = (
      pedido: PedidoParaSugestao,
      distanciaKm: number | null,
      taxas: ReturnType<typeof taxasDaNegociacao>,
    ) => {
      if (!parametros) return null;
      try {
        return sugerirParaOProfissional(pedido, distanciaKm, parametros, custos, taxas);
      } catch (e) {
        console.error("[profissionais/meus-pedidos] sugestão", e);
        return null;
      }
    };

    /*
     * O CONTEXTO DO CLIENTE, para os trabalhos contratados — e só o real.
     *
     * "Cliente desde X · N trabalhos confirmados" dá ao profissional o mesmo
     * tipo de confiança que o cliente ganhou do lado dele. Calcula-se pelo
     * email do pedido; um cliente de telefone sem email não tem historial
     * ligável, e nesse caso NÃO SE MOSTRA NADA — inventar "cliente novo"
     * seria adivinhar.
     */
    const emailsContratados = [
      ...new Set(
        linhas
          .filter((l) => l.estado === "acordada")
          .map((l) => (l as unknown as { contactEmail?: string | null }).contactEmail)
          .filter((e): e is string => typeof e === "string" && e.trim().length > 0)
          .map((e) => e.trim().toLowerCase()),
      ),
    ];
    const contextoDoCliente = new Map<string, { desde: string | null; confirmados: number }>();
    /*
     * ISTO NUNCA PODE DERRUBAR A LISTA.
     *
     * "Cliente desde X · N trabalhos" e contexto agradavel de ter; a lista de
     * trabalhos e o painel inteiro. Uma consulta que falhe aqui dava-lhe "Erro
     * ao listar" e um ecra vazio -- ele perdia tudo por causa de uma linha de
     * enfeite. Falhando, cala-se: sem contexto, o painel continua de pe.
     */
    /*
     * DUAS CONSULTAS PARA TODOS, E NÃO DUAS POR CADA UM — 16-09-2026.
     *
     * "demora muito carregar cada info, cada passo; isso na Fixando ou no
     * Óscar não acontece."
     *
     * Era um `for` com dois `await` lá dentro: com dez trabalhos contratados
     * eram VINTE idas e voltas ao MySQL, uma de cada vez, cada uma a pagar a
     * latência do Vercel até ao Railway. Meio segundo largo de espera — e para
     * uma linha de enfeite, «Cliente desde X · N trabalhos», que o profissional
     * nem sempre lê.
     *
     * Agora são duas, independentemente de serem três clientes ou trinta. O
     * `IN` é montado com uma marca por email, nunca por concatenação.
     */
    try {
      const pool = emailsContratados.length > 0 ? await getPool() : null;
      if (pool) {
        const marcas = emailsContratados.map(() => "?").join(", ");
        const [uLinhas, cLinhas] = await Promise.all([
          pool.execute(
            `SELECT LOWER(email) AS email, createdAt FROM users
              WHERE LOWER(email) IN (${marcas}) AND deletedAt IS NULL`,
            emailsContratados,
          ) as Promise<any[]>,
          pool.execute(
            `SELECT LOWER(o.contactEmail) AS email, COUNT(*) AS n
               FROM negociacoes n
               JOIN simulatorOrders o ON o.id = n.pedidoId
              WHERE LOWER(o.contactEmail) IN (${marcas}) AND n.confirmadoEm IS NOT NULL
              GROUP BY LOWER(o.contactEmail)`,
            emailsContratados,
          ) as Promise<any[]>,
        ]);

        const desdeQuando = new Map<string, Date>();
        for (const r of (uLinhas[0] ?? []) as Array<{ email: string; createdAt?: Date }>) {
          if (r.createdAt) desdeQuando.set(r.email, r.createdAt);
        }
        const quantos = new Map<string, number>();
        for (const r of (cLinhas[0] ?? []) as Array<{ email: string; n: number }>) {
          quantos.set(r.email, Number(r.n ?? 0));
        }

        for (const email of emailsContratados) {
          const desde = desdeQuando.get(email) ?? null;
          contextoDoCliente.set(email, {
            desde: desde ? new Date(desde).toISOString() : null,
            confirmados: quantos.get(email) ?? 0,
          });
        }
      }
    } catch (e) {
      console.error("[profissionais/meus-pedidos] contexto do cliente", e);
    }

    /*
     * A DISTÂNCIA PELA ESTRADA, E NÃO EM LINHA RECTA.
     *
     * "Esses cálculos de km estão muito errados. Temos que usar valores reais
     * e calculados individualmente usando o endereço base do pro com o do
     * pedido — reais e verdadeiros."
     *
     * Era linha recta vezes 1,3. De Amora a Setúbal isso dá 29,6 km e a estrada
     * são 33,4; entre Almada e o Montijo, que são vizinhos por cima da água, o
     * erro passa dos 60%. Um número desses decide se ele atravessa o rio.
     *
     * Todas de uma vez: a base é a mesma para a lista inteira, e cada par
     * (base, pedido) fica guardado — a segunda pergunta é sempre igual à
     * primeira, e não se paga duas vezes por ela.
     */
    /*
     * E ISTO TAMBEM NAO. A distancia sai de uma API da Google e de uma tabela
     * de cache: duas coisas que podem estar em baixo sem o painel ter culpa.
     * Sem distancia, os cartoes aparecem sem o numero dos quilometros; sem
     * lista, ele nao tem painel nenhum.
     */
    let medidas: Awaited<ReturnType<typeof distanciasRodoviarias>> = [];
    try {
      medidas = await distanciasRodoviarias(
        linhas.map((l) => ({
          origem: ponto(l.baseLat, l.baseLng),
          destino: ponto(l.pedidoLat, l.pedidoLng),
        })),
      );
    } catch (e) {
      console.error("[profissionais/meus-pedidos] distancias", e);
      medidas = linhas.map(() => null);
    }

    /*
     * O FIM DE CADA PEDIDO — d94 (dono, 23-11-2026). O motivo do cancelamento
     * ou do arquivo, para o cartão dos Cancelados e dos Arquivados, e as
     * notificações dos últimos 60 dias (cancelados, arquivados e apagados) para
     * o sino. Nunca derrubam a lista: sem elas, o ecrã fica como antes.
     */
    const [motivosDoFim, avisos] = await Promise.all([
      motivosDoFimDoProfissional(
        sessao.providerId,
        linhas.filter((l) => pedidoArrumado(l.estadoDoPedido)).map((l) => Number(l.pedidoId)),
      ),
      avisosDoFimDoProfissional(sessao.providerId),
    ]);

    // d41: pode aceitar e propor? A mesma resposta em todos os cartões (é do parceiro, não do trabalho).
    const podePropor = await podeProporDoProfissional(sessao.providerId);

    const pedidos = linhas.map((l, i) => {
      // A morada e o contacto só entram na vista depois de ele ser contratado —
      // a decisão está numa função só, e não repetida a cada rota.
      const vista = vistaParaOEstado(l as unknown as Record<string, unknown>, l.estado) as Record<
        string,
        unknown
      >;
      /*
       * O QUE ESTÁ EM CIMA DA MESA PARA ELE ACEITAR: a proposta pendente do
       * cliente, e só essa. Era o valor desejado do pedido, que agora não abre
       * a negociação — o profissional propõe primeiro, com a sugestão CLYON
       * à frente — e que ele não deve ver antes de propor.
       */
      const minimo = valorPendenteDoCliente(l.propostasJson);
      const acordado = l.valorAcordado != null ? Number(l.valorAcordado) : null;
      /*
       * A comissão DESTA negociação, e não a de hoje.
       *
       * Todos os números deste ecrã são líquidos — o que ele recebe, não o
       * bruto. Com a taxa a poder mudar no backoffice, calcular pela actual
       * fazia um trabalho fechado no mês passado aparecer-lhe com outro valor
       * do que aquele com que o aceitou.
       */
      // d163: a fatura única pela data do contrato; por contratar, pelo relógio do modelo.
      const gravadasDela = taxasDaNegociacao(l, agoraDoModelo());
      const faturaUnicaDela = gravadasDela.faturaUnica === true;
      // d5: numa mudança escolhida pela lista, o «recebe por hora» é o da tarifa congelada, em todo o lado.
      const escolhidaDela = escolhidas.get(Number(l.id));
      const daMudanca = escolhidaDela ? taxasDaMudancaEscolhida(escolhidaDela.tarifaCongeladaJson, gravadasDela) : gravadasDela;
      const taxasDela = comSemFatura(faturaUnicaDela ? { ...daMudanca, faturaUnica: true } : daMudanca, semFatura.has(Number(l.id)));
      const fase = faseDoTrabalho(l as never);

      /*
       * Confirmado, pago, arquivado ou morto, o contacto do cliente sai AQUI,
       * no servidor, e não só nos ecrãs — ver `contacto-so-enquanto-ha-trabalho.ts`
       * (28-10-2026, d3).
       */
      return semContactoDepoisDoFim({
        negociacaoId: l.id,
        pedidoId: l.pedidoId,
        estado: l.estado,
        fase,
        /*
         * O CLIENTE JÁ PAGOU ESTE TRABALHO À CLYON? — decisão de 17-09-2026.
         *
         * *«Vê que está por pagar e decide.»* O profissional continua a receber
         * a morada e o contacto como sempre; o que muda é que passa a saber em
         * que pé está o dinheiro ANTES de sair de casa, em vez de descobrir
         * depois que o valor lhe ficou em «por cobrar».
         *
         * `null` quando a carteira não verifica o pagamento deste trabalho
         * (anterior ao corte de 01-10-2026): aí a pergunta não existe, e o
         * ecrã não mostra nada — que é diferente de mostrar «não pago». E
         * `null` em dinheiro: o serviço é pago a ele, no local, e «o cliente
         * ainda não pagou à CLYON» seria falso.
         *
         * A MESMA pergunta da carteira (`verificaOPagamento`), para o cartão
         * nunca dizer «pago» de um valor que a carteira mostra por cobrar.
         */
        /*
         * d65 (17-11-2026): num Trabalho CLYON a pergunta também existe desde a
         * d31 — a CLYON paga-lhe com o que o cliente pagou. Dava `null` (e o
         * cartão dizia «disponível na sua carteira») enquanto a carteira e o
         * backoffice diziam «à espera do cliente». A regra é a da carteira
         * (`clientePagouNoCartao` → `oClientePagou`). No modelo de 15-11 (d17)
         * continua a não existir: o cliente paga-lhe a ele.
         */
        clientePagou: clientePagouNoCartao({
          negociacaoCriadaEm: l.createdAt,
          formaDePagamento: l.formaDePagamento as string | null | undefined,
          comoEntrou: (l as { comoEntrou?: string | null }).comoEntrou ?? null,
          noNovoModelo: doNovoModelo.has(Number(l.id)),
          trabalhoClyon: modoDaOferta(l.ofertaClyon) != null,
          clientePagouEm: pagos.get(l.id) ?? null,
          pagoEm: l.pagoEm ?? null,
        }),
        /*
         * O PAGAMENTO VEM A CAMINHO, POR TRANSFERÊNCIA — 02-11-2026 (dono). Só
         * com `clientePagou` falso: o parceiro vê que vem a caminho e que não
         * deve começar antes de a CLYON a dar por recebida.
         */
        pagamentoACaminho: aCaminho.has(l.id) && !pagos.has(l.id) && !doNovoModelo.has(Number(l.id)) ? ("transferencia" as const) : null,
        /*
         * O TRABALHO SEGUE O MODELO DE 15-11 — d17. O painel e a app Pro lêem
         * isto (e `clientePagou: null`) para dizer onde está o dinheiro: o
         * cliente paga-lhe, e ele passa à CLYON a taxa da plataforma e o IVA dela.
         */
        noNovoModelo: doNovoModelo.has(Number(l.id)),
        /*
         * `podePropor` — d41 (02-12-2026): `{ pode, motivo, falta, atalho }` (ver
         * `PodeProporDoTrabalho`). Sem os dados para receber (o regime de IVA, ou o
         * IBAN / MB WAY) não pode aceitar nem enviar propostas: o painel e a app Pro
         * mostram o `motivo` no topo, desligam «Aceitar» e «Enviar proposta» e levam
         * ao `atalho` («Dados de faturar»). O servidor recusa a acção na mesma.
         */
        podePropor,
        /*
         * O REGIME COM QUE SE FAZ A CONTA — d182 (01-12-2026). O congelado ao
         * contratar, ou o do perfil (`regimeDaNegociacao`): o painel e a app
         * dizem «O cliente paga-lhe X» com ele. Nulo fora do modelo de 15-11.
         */
        regimeParaAConta: doNovoModelo.has(Number(l.id)) ? (regimes.get(Number(l.id)) ?? "normal") : null,
        // d163: contratado (ou a contratar) a partir de 16-12-2026 — passa à CLYON só a taxa, sem IVA.
        faturaUnica: doNovoModelo.has(Number(l.id)) && faturaUnicaDela,
        /*
         * O QUE PASSA À CLYON, NO MODELO DE 15-11 — d65. A taxa da plataforma e
         * o IVA dela, pela mesma conta do aviso da confirmação
         * (`avisar-confirmacao.ts`): é o que o sino lhe pede ao confirmar.
         */
        aPassarAClyon:
          doNovoModelo.has(Number(l.id)) && acordado != null
            ? (taxaAPassarAClyon(acordado, taxasDela, "normal", reservas.get(Number(l.id)) ?? 0, ivaAssumido.has(Number(l.id)))?.total ?? null)
            : null,
        reservaCent: reservas.get(Number(l.id)) ?? null,
        // d42: o IVA da taxa a passar (0 na fatura única e quando a CLYON o assume): é por ele que a frase diz «só a taxa».
        ivaDaTaxa:
          doNovoModelo.has(Number(l.id)) && acordado != null
            ? (taxaAPassarAClyon(acordado, taxasDela, "normal", reservas.get(Number(l.id)) ?? 0, ivaAssumido.has(Number(l.id)))?.iva ?? null)
            : null,
        // d188: a CLYON assumiu o IVA da taxa — o parceiro passa só a taxa (o painel lê-o em `ondeEstaODinheiro`).
        ivaDaTaxaAssumido: ivaAssumido.has(Number(l.id)),
        /*
         * A FRASE DO VALOR E O «COMO RECEBE» — d4 (18-11-2026). A app CLYON Pro
         * diz a frase que vem daqui («fica consigo; a taxa da plataforma e o
         * IVA dela passam à CLYON»), e o trabalho contratado mostra como o
         * cliente escolheu pagar-lhe, quanto passa à CLYON e até quando.
         * Nulos fora do modelo de 15-11.
         */
        fraseDoValorNoNovoModelo: doNovoModelo.has(Number(l.id))
          ? semFatura.has(Number(l.id))
            ? `${NOTA_AO_PARCEIRO_SEM_FATURA} A taxa da plataforma passa à CLYON com o IVA incluído.`
            : `${fraseDoQueFicaEPassa(faturaUnicaDela)} · o valor é sem IVA`
          : null,
        // d205: marcado «Sem fatura» nos Pagamentos (a conta leva o IVA da taxa por dentro).
        semFatura: semFatura.has(Number(l.id)),
        comoRecebe:
          doNovoModelo.has(Number(l.id)) && l.estado === "acordada"
            ? (() => {
                const v = valoresAPassar.get(Number(l.id));
                const aPassar =
                  v?.total ??
                  (acordado != null
                    ? (taxaAPassarAClyon(acordado, taxasDela, "normal", reservas.get(Number(l.id)) ?? 0, ivaAssumido.has(Number(l.id)))?.total ?? null)
                    : null);
                return comoRecebeNoNovoModelo(
                  { forma: l.pagarAoParceiroPor ?? null, aPassarAClyon: aPassar, fecho: v?.nasceuEm ?? null, paga: v?.paga ?? false, faturaUnica: faturaUnicaDela },
                  agora,
                );
              })()
            : null,
        /*
         * O PAGAMENTO AO PARCEIRO, REGISTADO — d3 (23-11-2026). O que o parceiro lê
         * e as duas respostas («Sim, recebi» / «Ainda não recebi», ou «O cliente já
         * me pagou» quando o cliente ainda não disse nada). Só no modelo de 15-11
         * e num trabalho contratado; `null` nos outros.
         */
        pagamentoRegistado:
          doNovoModelo.has(Number(l.id)) && l.estado === "acordada" ? pagamentoRegistadoParaOParceiro(l as never, acordado, reservas.get(Number(l.id)) ?? 0) : null,
        diasAteLibertar: diasAteLibertar(l as never, agora),
        provaJson: l.provaJson ?? null,
        actualizadoEm: l.updatedAt,
        /*
         * As datas do fim, para o histórico da negociação.
         *
         * Não são dados do cliente — são do trabalho dele, e é ele que as
         * provocou. Sem elas o histórico ficava pelas propostas e parava no
         * momento do acordo, que é onde a maior parte da história começa.
         */
        execucaoEnviadaEm: l.execucaoEnviadaEm ?? null,
        // Quando ficou feito (d36, 15-11-2026) — a agenda mostra-o no dia em que foi feito.
        feitoEm: l.feitoEm ?? null,
        // O trabalho no terreno, pela app (18-10-2026): quando saiu e quando chegou.
        aCaminhoEm: l.aCaminhoEm ?? null,
        proximoEm: l.proximoEm ?? null,
        chegouEm: l.chegouEm ?? null,
        chegadaConfirmadaEm: l.chegadaConfirmadaEm ?? null,
        /*
         * AS HORAS DE UM TRABALHO POR HORA — 31-10-2026. Tudo decidido aqui
         * (horas-do-trabalho.ts): as horas previstas do pedido (para o total
         * estimado ao lado de cada valor por hora), o valor por hora acordado,
         * se ele pode marcar as horas agora, o que está marcado (o mesmo
         * resumo que o cliente lê, do lado dele), os campos já preenchidos com
         * o que gravou, e se o «Está feito» já pode aparecer. `null` quando o
         * trabalho não é por hora.
         */
        ...(() => {
          const porHora = lerBase((l as unknown as { baseDoPreco?: string | null }).baseDoPreco) === "hora";
          const m = lerMateriaisDaProposta(l.materiaisJson);
          const materiais = {
            materiais: m,
            materiaisTexto: materiaisParaOProfissional(m),
          };
          if (!porHora) return { horasPrevistas: null, porHora: null, ...materiais };
          const trabalhoClyon = l.ofertaClyon != null || l.valorFixoClyon != null;
          /*
           * d204 (03-12-2026, o #717): num Trabalho CLYON à hora também se marcam
           * as horas — e no dia do trabalho sem o «Cheguei». O «Está feito» de um
           * Trabalho CLYON continua a não esperar por elas (a CLYON confirma).
           */
          const comHoras = true;
          const x = l as unknown as { dataCombinada?: Date | string | null; dataAgendada?: Date | string | null; diasDoTrabalhoJson?: string | null };
          const jaEODia = jaEODiaDoTrabalho(
            diasDoTrabalho({ dataCombinada: x.dataCombinada ?? null, dataAgendada: x.dataAgendada ?? null, diasDoTrabalhoJson: x.diasDoTrabalhoJson ?? null }),
            agora,
          );
          const valorHora = valorPorHoraDe(l);
          const inicioGravado = instanteDaBase(l.horasInicioEm ?? null);
          return {
            horasPrevistas: horasPrevistasDaLinha({
              serviceType: l.serviceType,
              description: l.description,
              rawOrderJson: l.rawDasHoras,
            }),
            porHora: {
              valorPorHora: valorHora,
              recebePorHora: valorHora != null ? quantoOProfissionalRecebe(valorHora, taxasDela) : null,
              podeMarcar: podeMarcarHoras({
                porHora: comHoras,
                estado: l.estado,
                confirmadoEm: l.confirmadoEm,
                pagoEm: l.pagoEm,
                chegadaOk: jaEODia || podeMostrarConcluir(l, trabalhoClyon),
                horas: l,
              }),
              /*
               * d204: ABRIR O PEDIDO NA FOLHA. Contratado, o dia já chegou (ou
               * passou) e as horas ainda não estão marcadas: a app e o painel
               * abrem o pedido directamente na folha do trabalho.
               */
              abrirNaFolha: l.estado === "acordada" && l.confirmadoEm == null && jaEODia && !horasMarcadas(l),
              marcadas: horasMarcadas(l),
              confirmadas: horasConfirmadas(l),
              confirmadasPor: l.horasConfirmadasPor ?? null,
              contestadas: horasContestadas(l),
              contestacao: horasContestadas(l) ? (l.horasContestacao ?? null) : null,
              estadoTexto: estadoDasHorasParaQuemFez(l),
              resumo: resumoDaLinha(l, modeloDaMudanca(Number(l.id))),
              campos: {
                dia: inicioGravado ? diaEmLisboa(inicioGravado) : null,
                inicio: horaNoCampo(l.horasInicioEm),
                fim: horaNoCampo(l.horasFimEm),
                // d204: os dias gravados (vários, ou com pausa); [] num dia só.
                dias: diasParaOsCampos(diasDasHorasDeJson(l.horasDiasJson ?? null)),
                materiais: (() => {
                  try {
                    return l.materiaisUsadosJson ? (JSON.parse(l.materiaisUsadosJson) as Record<string, number>) : {};
                  } catch {
                    return {};
                  }
                })(),
              },
              podeDarPorFeito: podeDarPorFeitoComAsHoras(!trabalhoClyon, l),
              /*
               * A FOLHA DA MUDANÇA — 11-11-2026. Numa mudança com a lista de
               * parceiros: o contexto (a tarifa DELE congelada, a equipa, os km do
               * percurso e a hora acordada) para o ecrã fazer a mesma conta
               * antes de enviar (folha-da-mudanca.ts), os campos já preenchidos,
               * a folha enviada, o estado e o histórico. Null nas outras.
               */
              folha: (() => {
                const e = escolhidas.get(Number(l.id));
                if (!e) return null;
                const modelo = modeloDaMudanca(Number(l.id));
                const contexto = {
                  tarifaCongeladaJson: e.tarifaCongeladaJson,
                  pessoasEscolhidas: e.pessoasEscolhidas,
                  kmDoPercurso: e.km,
                  valorPorHoraAcordado: valorHora,
                  diaPorOmissao: diaDoInicio(l.chegouEm ?? null, agora),
                  // d3: o painel e a app Pro refazem a conta com o modelo e o regime.
                  novoModelo: modelo != null,
                  regime: modelo?.regime ?? null,
                };
                const ctx = contextoDaFolha(contexto);
                if (!ctx) return null;
                const enviada = folhaDeJson(e.folhaJson);
                const estado = estadoDaFolha({ ...l, folhaJson: e.folhaJson, folhaNaMesaEm: e.folhaNaMesaEm }, agora);
                return {
                  contexto,
                  campos: camposDaFolha(enviada, ctx),
                  enviada: enviada ? folhaNoEcra(enviada, "parceiro", ctx.tarifa.minimoHoras, modelo) : null,
                  estado,
                  estadoTexto: estadoDaFolhaParaOParceiro(estado, l.horasContestacao ?? null),
                  historico: historicoParaVer(lerHistoricoDaFolha(e.folhaHistoricoJson)),
                  regra: regraDaFolha(ctx.tarifa.minimoHoras),
                  // O rascunho que ele foi guardando (11-11-2026): só horas e quantidades.
                  rascunho: rascunhoDeJson(e.folhaRascunhoJson ?? null),
                };
              })(),
            },
            ...materiais,
          };
        })(),
        /*
         * O AJUSTE NO LOCAL, JÁ DECIDIDO AQUI — o pendente (com o prazo), o
         * último, quantos ainda pode pedir e, se não pode, porquê. A app só
         * mostra: as regras vivem em `ajuste-no-local.ts`.
         */
        ajuste:
          l.estado === "acordada"
            ? vistaDoAjuste(
                { estado: l.estado, fase, valorAcordado: acordado, ajustes: ajustesDe(l.ajustesJson) },
                agora,
              )
            : null,
        confirmadoEm: l.confirmadoEm ?? null,
        // Quem confirmou — «cliente», «clyon» ou «prazo» (28-10-2026, d4). Ver `tituloDoConfirmado`.
        confirmadoPor: l.confirmadoPor ?? null,
        pagoEm: l.pagoEm ?? null,
        avaliadoEm: l.avaliadoEm ?? null,
        arquivadoEm: l.arquivadoProfissionalEm ?? null,
        /* Quando ele abriu este trabalho pela primeira vez — null = por abrir. */
        abertoEm: l.abertoProfissionalEm ?? null,
        estrelas: l.estrelas ?? null,
        valorAcordado: acordado,
        propostas: l.propostasJson,
        // Só chegam preenchidos quando o trabalho é dele.
        morada: (vista.address as string | undefined) ?? null,
        contactoNome: (vista.contactName as string | undefined) ?? null,
        contactoTelefone: (vista.contactPhone as string | undefined) ?? null,
        // d211: o segundo contacto (opcional) — pelas mesmas regras do telefone do cliente.
        segundoContactoNome: (vista.segundoContactoNome as string | undefined) ?? null,
        segundoContactoTelefone: (vista.segundoContactoTelefone as string | undefined) ?? null,
        clienteContexto:
          l.estado === "acordada"
            ? (contextoDoCliente.get(
                String(
                  (l as unknown as { contactEmail?: string | null }).contactEmail ?? "",
                )
                  .trim()
                  .toLowerCase(),
              ) ?? null)
            : null,
        // O que ele vê do pedido — nada além disto.
        serviceType: (vista.serviceType as string | undefined) ?? null,
        // A data marcada nao e contacto: ajuda a decidir ANTES de aceitar, e
        // e a espinha da agenda depois de contratar.
        dataAgendada: (l as unknown as { dataAgendada?: Date | string | null }).dataAgendada ?? null,
        // O dia em que o pedido foi feito — o zero de "amanha". Sem ele, a
        // palavra do cliente le-se contra hoje e mente ao fim de um dia.
        criadoEm:
          (l as unknown as { pedidoCriadoEm?: Date | string | null }).pedidoCriadoEm ?? null,
        // O que o valor MEDE: o trabalho todo, ou cada carga. Sem isto ele
        // propunha sobre uma unidade e o cliente lia outra -- e a conta so
        // batia mal no fim, com o trabalho ja feito.
        baseDoPreco: (l as unknown as { baseDoPreco?: string | null }).baseDoPreco ?? null,
        /*
         * d63 (18-11-2026): DEPOIS DO ACEITE, a frase da base para ele — «O cliente
         * aceitou 360 €/carga. Confirme o número de cargas com o cliente no local,
         * antes de carregar.» (`frase-da-base.ts`). Null no valor total, ou antes
         * do aceite (aí é o `avisoDaBase` de sempre). O valor é o do cartão.
         */
        /*
         * d64 (18-11-2026): OS DIAS TODOS — um trabalho em vários dias. `[]` ou um
         * dia num trabalho de um dia. Cada um: `dia` (AAAA-MM-DD, Lisboa),
         * `inicio` (ISO), `cargasPrevistas`, `cargasFeitas`. O «Está feito» só no
         * último (`podeDarPorFeitoHoje`); as cargas por `POST /api/profissionais/trabalho/cargas-do-dia`.
         */
        ...(() => {
          const x = l as unknown as { dataCombinada?: Date | string | null; dataAgendada?: Date | string | null; diasDoTrabalhoJson?: string | null };
          const dias = diasDoTrabalho({ dataCombinada: x.dataCombinada ?? null, dataAgendada: x.dataAgendada ?? null, diasDoTrabalhoJson: x.diasDoTrabalhoJson ?? null });
          const real = registoRealDeJson((l as unknown as { registoRealJson?: string | null }).registoRealJson ?? null);
          return {
            diasDoTrabalho: dias,
            // d204: o 1.º dia já chegou (Lisboa) — marca as horas e pede o ajuste sem o «Cheguei».
            diaDoTrabalhoChegou: jaEODiaDoTrabalho(dias, agora),
            diasDoTrabalhoTexto: dias.length > 1 ? diasPorExtenso(dias) : null,
            podeDarPorFeitoHoje: podeDarPorFeitoNoDia(dias, agora),
            cargasFeitasNoTotal: cargasFeitasNoTotal(dias),
            /* d67: o registo real (início, fim e pausa de cada dia, ISO) e a frase; [] e null sem registo. */
            registoReal: real,
            registoRealTexto: real.length ? registoRealEmPalavras(real) : null,
            horasFeitas: real.length ? horasFeitas(real) : null,
          };
        })(),
        /*
         * d204 (03-12-2026, #725): o aviso da base ANTES do aceite («POR HORA (mínimo 2 horas)…»),
         * dito pelo site. A app escrevia-o com o mínimo com que foi compilada: uma app instalada
         * antes da d192 dizia «mínimo 3 horas». Agora o mínimo vem sempre do site.
         */
        avisoDaBaseAoProfissional: avisoDaBase(lerBase((l as unknown as { baseDoPreco?: string | null }).baseDoPreco)),
        fraseDaBaseAoProfissional:
          l.estado === "acordada"
            ? fraseDaBaseAoProfissional(
                lerBase((l as unknown as { baseDoPreco?: string | null }).baseDoPreco),
                // À hora, sem número: com as horas confirmadas o acordado já é o total.
                acordado != null && lerBase((l as unknown as { baseDoPreco?: string | null }).baseDoPreco) === "carga"
                  ? quantoOProfissionalRecebe(acordado, taxasDela)
                  : null,
              )
            : null,
        /*
         * A VIATURA PROMETIDA AO CLIENTE — d36 (02-12-2026).
         *
         * Ele propunha «por carga» sem saber se a carga era de 10, 16 ou 22 m³.
         * Vai a viatura que a proposta ao cliente diz: a gravada pela equipa
         * ou, sem ela, a que a proposta usaria pelo valor (`prevista: true`).
         * Null quando não é por carga de recolha ou esvaziamento, ou quando não
         * há viatura nem valor — nunca se inventa. A conta é toda de
         * `viaturas.ts`: a app e o painel só mostram.
         */
        viaturaDaCarga: viaturaDaCargaParaOParceiro({
          base: lerBase((l as unknown as { baseDoPreco?: string | null }).baseDoPreco),
          servico: l.serviceType ?? null,
          chaveGravada: (l as unknown as { viaturaDaCarga?: string | null }).viaturaDaCarga ?? null,
          valorPorCargaSemIva: l.valorDesejadoCliente != null ? Number(l.valorDesejadoCliente) : null,
        }),
        /*
         * O QUE UMA CARGA VALE NA CARRINHA DELE -- e quantas viagens leva.
         *
         * "Se colocarmos 350 por carga, o sistema deve entender que me refiro
         * a carga grande: logo os que tem carrinha pequena deve aparecer 150
         * por carga, mais ou menos 2 cargas e meia para recolher tudo."
         *
         * `null` -- e o cartao cala-se -- em qualquer destes casos: o pedido
         * nao e por carga, ele nao declarou a carrinha, ou tem a grande, que e
         * a referencia e para quem nao ha nada a dizer.
         */
        cargaNaSuaCarrinha: cargaSegura(
          (l as unknown as { baseDoPreco?: string | null }).baseDoPreco,
          /*
           * SOBRE O LIQUIDO, e nao sobre o bruto -- e sobre EXACTAMENTE o
           * numero grande do cartao.
           *
           * O cartao mostra sempre o liquido dele. Calcular a carga sobre o
           * bruto punha «150,00 EUR por carga» ao lado de um «332,50 EUR», e a
           * proporcao entre os dois numeros na mesma linha deixava de bater --
           * que e a maneira mais rapida de ele deixar de confiar nos dois.
           *
           * A ordem e a do cartao: o acordado manda, depois o que a CLYON pos,
           * e no fim o minimo do cliente.
           */
          acordado != null
            ? quantoOProfissionalRecebe(acordado, taxasDela)
            : l.valorDesejadoCliente != null
              ? quantoOProfissionalRecebe(Number(l.valorDesejadoCliente), taxasDela)
              : minimo != null
                ? quantoOProfissionalRecebe(minimo, taxasDela)
                : null,
        ),
        // O dia que ELE combinou com o cliente, depois de ser contratado. Nao
        // escreve por cima do que o cliente pediu -- ver `agenda-dos-trabalhos`.
        dataCombinada:
          (l as unknown as { dataCombinada?: Date | string | null }).dataCombinada ?? null,
        // Quanto tempo leva — null é «as duas horas do costume» (03-10-2026).
        duracaoMinutos: (() => {
          const v = (l as unknown as { duracaoMinutos?: number | string | null }).duracaoMinutos;
          return v != null ? Number(v) : null;
        })(),
        /*
         * «O DIA MUDOU — ACTUALIZE NA SUA AGENDA» — d144 (27-11-2026). Ele pôs o
         * trabalho no calendário dele e o dia mudou depois. A regra é uma só,
         * para o painel e a app (`diaMudouNaAgenda`).
         */
        agendaDiaMudou: diaMudouNaAgenda(
          (l as unknown as { dataCombinada?: Date | string | null }).dataCombinada ?? null,
          l.agendaAdicionadaPara ?? null,
        ),
        city: (vista.city as string | undefined) ?? null,
        urgency: (vista.urgency as string | undefined) ?? null,
        /*
         * «TEM INDISPONIBILIDADE NESSES DIAS» — d35, 15-11-2026. Num pedido ainda
         * por decidir (aberto), quando o dia ou a janela do pedido cruza com o que
         * ele marcou como indisponível. Nulo sem cruzamento, ou depois de contratado.
         */
        indisponibilidadeNoPedido:
          l.estado === "aberta" || l.estado === "aguarda_contratacao"
            ? notaDeIndisponibilidade(
                {
                  dataAgendada: (l as unknown as { dataAgendada?: Date | string | null }).dataAgendada ?? null,
                  urgency: (vista.urgency as string | undefined) ?? null,
                  criadoEm: (l as unknown as { pedidoCriadoEm?: Date | string | null }).pedidoCriadoEm ?? null,
                },
                minhasIndisponibilidades,
              )
            : null,
        description: (vista.description as string | undefined) ?? null,
        filesJson: (vista.filesJson as string | undefined) ?? null,
        floor: (vista.floor as string | undefined) ?? null,
        hasElevator: (vista.hasElevator as string | undefined) ?? null,
        parkingDistance: (vista.parkingDistance as string | undefined) ?? null,
        /*
         * O que so alguns servicos tem.
         *
         * Uma mudanca sem destino e um preco a adivinhar: o trabalho e levar
         * as coisas de A para B, e ele so via o A. Um entulho sem numero de
         * sacos e a mesma coisa — trinta sacos e uma manha, trezentos sao um
         * dia inteiro e outro camiao.
         */
        moradaDestino: (vista.moradaDestino as string | undefined) ?? null,
        localidadeDestino: (vista.localidadeDestino as string | undefined) ?? null,
        andarDestino: (vista.andarDestino as string | undefined) ?? null,
        elevadorDestino: (vista.elevadorDestino as string | undefined) ?? null,
        estacionamentoDestino: (vista.estacionamentoDestino as string | undefined) ?? null,
        percursoKm:
          vista.percursoKm != null && Number.isFinite(Number(vista.percursoKm))
            ? Number(vista.percursoKm)
            : null,
        // d209: as pessoas na equipa da mudança, marcadas no backoffice (o painel e a app Pro).
        pessoasNaEquipa: lerPessoasDoPedido(l.pessoasNaEquipa ?? null),
        entulhoEstado: (vista.entulhoEstado as string | undefined) ?? null,
        entulhoQuantidade: (vista.entulhoQuantidade as string | undefined) ?? null,
        entulhoQuantidadeDita: (vista.entulhoQuantidadeDita as string | undefined) ?? null,
        /*
         * A QUANTOS QUILOMETROS FICA O TRABALHO.
         *
         * A pergunta que ele faz primeiro, e a unica que o ecra nao respondia:
         * "Oeiras" nao diz se sao 10 km ou 60, e a diferenca decide se vale a
         * pena responder. E a MESMA conta que o backoffice ja mostrava ao
         * enviar o pedido ("Fred - 52,9 km"), so que agora tambem do lado de
         * quem faz o trabalho.
         *
         * Linha recta com a folga da estrada, e nao a estrada verdadeira: uma
         * chamada paga ao Maps por cada pedido de cada profissional, para dar
         * um numero que ele so quer por alto, nao se justifica. Vem `null`
         * quando falta o ponto de um dos lados -- e ai o ecra cala-se, em vez
         * de inventar um numero.
         */
        distanciaKm: medidas[i]?.km ?? null,
        /* Minutos de carro, quando a estrada foi mesmo consultada. */
        minutosDeCarro: medidas[i]?.minutos ?? null,
        /*
         * De onde veio o número: `estrada` é o percurso real, `estimativa` é a
         * linha recta com folga. Sai daqui para o ecrã poder ser honesto — um
         * número aproximado apresentado como medido é pior do que não o haver.
         */
        distanciaMedidaPor: medidas[i]?.origem ?? null,
        precisaFatura: Boolean(vista.precisaFatura),
        precisaGuiaTransporte: Boolean(vista.precisaGuiaTransporte),
        /*
         * A CONCORRÊNCIA — quantos outros já puseram um número neste pedido.
         *
         * É a conta que ele faz antes de decidir se vale a pena responder, e o
         * ecrã não lha sabia dar: sabia só da negociação DELE, e por isso só
         * sabia dizer «sem propostas ainda» — a mesma frase para o pedido que
         * ninguém quis e para aquele em que ele é o primeiro de sete.
         */
        concorrentes: Number(l.concorrentes ?? 0),
        /*
         * O CLIENTE ESCOLHEU-O — 11-11-2026 (fase 2). Numa mudança com a lista
         * de parceiros: a equipa, a hora dele congelada (e o que recebe à hora),
         * a estimativa e o prazo para responder, já escritos. Null em todas as
         * outras. Ver mudanca-escolhida-pelo-cliente.ts.
         */
        /*
         * O PERCURSO DA MUDANÇA — 11-11-2026: «X km · cerca de Y min», o mapa
         * (imagem do site) e o «Abrir no Google Maps». Antes de contratado só as
         * localidades; a morada exacta só com a negociação acordada e enquanto
         * há trabalho (as moradas vêm da vista; a fase decide o resto). Ver
         * mapa-do-percurso.ts.
         */
        percurso: (() => {
          const e = escolhidas.get(Number(l.id));
          if (!e) return null;
          return percursoParaOParceiro({
            negociacaoId: Number(l.id),
            estado: l.estado,
            // Acabado (confirmado, pago, arquivado), o percurso volta às localidades — como o contacto (d3).
            fase,
            arquivadoEm: l.arquivadoProfissionalEm ?? null,
            percurso: percursoDeJson(e.percursoJson),
            kmDoPercurso: e.km != null && Number.isFinite(Number(e.km)) ? Number(e.km) : null,
            cidadeOrigem: e.cidadeOrigem,
            cidadeDestino: e.cidadeDestino,
            moradaOrigem: (vista.address as string | undefined) ?? null,
            moradaDestino: (vista.moradaDestino as string | undefined) ?? null,
          });
        })(),
        mudancaEscolhida: (() => {
          const m = escolhidas.get(Number(l.id));
          if (!m) return null;
          return mudancaEscolhida(
            {
              tarifaCongeladaJson: m.tarifaCongeladaJson,
              pessoasEscolhidas: m.pessoasEscolhidas,
              prazoRespostaEm: instanteDaBase(m.prazoRespostaEm),
              horas: m.horas,
              km: m.km,
              jaRespondeu: l.estado !== "aberta" || jaRespondeuNaNegociacao(l.propostasJson),
              estado: l.estado,
              propostasJson: l.propostasJson,
              modelo: modeloDaMudanca(Number(l.id)),
              // d157b: da lista mandada pelo WhatsApp, o texto de depois de confirmar é outro.
              daLista: m.via === "lista_no_whatsapp",
            },
            agora,
          );
        })(),
        /*
         * UM TRABALHO CLYON DE VALOR FIXO — 02-10-2026. Como lhe chegou
         * («distribuida»: a CLYON escolhe entre os que aceitarem; «directa»:
         * só a ele) e o valor, que é o que recebe. Ver `oferta-clyon.ts`.
         */
        ofertaClyon: modoDaOferta(l.ofertaClyon),
        valorFixo: l.valorFixoClyon != null ? Number(l.valorFixoClyon) : null,
        // Para os Recusados dizerem porquê: «cancelado» e não «ficou com outro» (08-10-2026).
        pedidoCancelado: pedidoArrumado(l.estadoDoPedido),
        // d2: fechou pela validade do orçamento — «fechado: o cliente não respondeu ao orçamento», não «cancelado».
        pedidoFechadoSemResposta: fechadoSemResposta({
          estadoDoPedido: l.estadoDoPedido,
          motivoDoFecho: l.motivoDoFechoDoPedido,
          propostaEnviada: Number(l.propostaEnviadaDoPedido) === 1,
        }),
        /*
         * d94: o separador pelo estado do PEDIDO — «cancelado» vai para os
         * Cancelados (sempre), «arquivado» para os Arquivados (salvo trabalho
         * já feito), `null` decide a negociação. E o motivo, quando o há.
         */
        fimDoPedido: fimParaOProfissional(l.estadoDoPedido, l),
        motivoDoFim:
          motivosDoFim.get(Number(l.pedidoId)) ??
          (fechadoSemResposta({
            estadoDoPedido: l.estadoDoPedido,
            motivoDoFecho: l.motivoDoFechoDoPedido,
            propostaEnviada: Number(l.propostaEnviadaDoPedido) === 1,
          })
            ? FECHADO_SEM_RESPOSTA
            : null),
        // Sempre o líquido. Nunca o bruto — ver taxas-plataforma.ts.
        querPagar: minimo,
        recebeSeAceitar: minimo != null ? quantoOProfissionalRecebe(minimo, taxasDela) : null,
        recebeSeFechado: acordado != null ? quantoOProfissionalRecebe(acordado, taxasDela) : null,
        /*
         * AS TAXAS DESTA NEGOCIAÇÃO, para o ecrã fazer a conta certa sobre um
         * valor que ainda não existe aqui — o que ele está a escrever na caixa.
         * Sem elas, o ecrã calculava com as de hoje: num trabalho em dinheiro
         * dizia «recebe 112,80 €» a quem vai receber 120,00 € em mão.
         */
        taxas: taxasDela,
        formaDePagamento: lerForma(l.formaDePagamento),
        // Quando abriu — decide o modelo do preço (IVA incluído desde 01-10-2026).
        criadaEm: l.createdAt ? new Date(l.createdAt).toISOString() : null,
        /*
         * O VALOR QUE A CLYON PÔS NO PEDIDO — no líquido dele.
         *
         * "O valor que deve aparecer para os pros nos pedidos é o valor que
         * colocamos aqui" — 10-09-2026, sobre a caixa «conta CLYON» da mesa.
         *
         * É o número grande do cartão. A conta feita para ele continua a ir
         * em `sugestao`, mas em segundo plano: serve para ele saber se o
         * trabalho lhe compensa, não para lhe dizer quanto vale o trabalho.
         *
         * Vai já com a taxa descontada porque é assim que o cartão lê todos
         * os outros números — sempre o líquido, nunca o bruto.
         */
        valorDaClyon:
          l.valorDesejadoCliente != null
            ? quantoOProfissionalRecebe(Number(l.valorDesejadoCliente), taxasDela)
            : null,
        /*
         * O MESMO VALOR, ANTES DA TAXA E SEM IVA — d182. É sobre ele que se faz
         * o «O cliente paga-lhe X · Fica para si Y» do cartão e do detalhe.
         */
        valorDoTrabalhoDaClyon:
          l.valorDesejadoCliente != null && Number.isFinite(Number(l.valorDesejadoCliente))
            ? Number(l.valorDesejadoCliente)
            : null,
        // A conta feita para ele — com os km da base dele, pela estrada quando dá.
        sugestao: sugestaoSegura(
          {
            serviceType: l.serviceType,
            entulhoEstado: l.entulhoEstado,
            entulhoQuantidade: l.entulhoQuantidade,
            floor: l.floor,
            hasElevator: l.hasElevator,
            parkingDistance: l.parkingDistance,
            description: l.description,
            percursoKm: l.percursoKm,
            andarDestino: l.andarDestino,
            elevadorDestino: l.elevadorDestino,
            estacionamentoDestino: l.estacionamentoDestino,
            baseDoPreco: (l as unknown as { baseDoPreco?: string | null }).baseDoPreco ?? null,
          },
          medidas[i]?.km ?? null,
          taxasDela,
        ),
      });
    });

    return NextResponse.json({ nome: sessao.nome, pedidos, avisos });
  } catch (error) {
    /*
     * A MENSAGEM DIZ O QUE FALHOU, e nao so que falhou.
     *
     * "Erro ao listar" e uma parede: quem a le -- ele ou eu -- fica sem saber
     * por onde comecar, e a unica pista ficava num registo do servidor a que
     * ninguem chega a partir do telemovel.
     */
    console.error("[profissionais/meus-pedidos]", error);
    const porque = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        error: "Não foi possível carregar os seus trabalhos. Tente outra vez dentro de um minuto.",
        detalhe: porque.slice(0, 200),
      },
      { status: 500 },
    );
  }
}
