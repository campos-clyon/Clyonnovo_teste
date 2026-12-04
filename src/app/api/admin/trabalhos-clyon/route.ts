import { NextRequest, NextResponse } from "next/server";
import { destinoDoPedidoParaOAviso } from "@/lib/origem-e-destino-no-aviso";
import { avisarCliente } from "@/lib/avisos-do-backoffice";
import { aceitarPrecoClyon, respostasDoClienteNoWhatsApp } from "@/lib/db";
import { SO_O_ADMINISTRADOR, lerComoOClienteODisse } from "@/lib/origem-da-avaliacao";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { assumirPedidoSeLivre } from "@/lib/assistentes";
import {
  appendOrderHistory,
  cancelarPedido,
  definirPrecoAoClienteClyon,
  getSimulatorOrderById,
  avaliarProfissional,
  marcarConcluidoComoVisto,
  marcarPropostaEnviada,
  limparPropostaEnviada,
  voltarAOferecerTrabalhoClyon,
  marcarPedidoComoOfertaClyon,
  mudarValorDoTrabalhoClyon,
  quemTemOTrabalhoClyon,
  negociacoesDoPedido,
  ofertasClyon,
  marcacoesDosProfissionais,
  registarSemFalhar,
  restaurarPedidoArrumado,
  updateSimulatorOrder,
  prepararAMudancaDeTipo,
  PORQUE_NAO_MUDA_DE_TIPO,
  gravarMotivoDoFecho,
} from "@/lib/db";
import { exigirMotivoDoFecho } from "@/lib/motivo-do-fecho";
import { distribuirPedido, resumoDaDistribuicao } from "@/lib/distribuir-pedido";
import { confiancaDasNegociacoes, type ConfiancaDaNegociacao } from "@/lib/confianca-na-mesa";
import { baseValida, lerBase, unidadeDaBase } from "@/lib/base-do-preco";
import { coordenadasDoPedido } from "@/lib/coordenadas-do-pedido";
import { urlDeAccaoDoPedido } from "@/lib/url-do-site";
import {
  lerMotivoDaTaxa,
  lerPrecoAoCliente,
  lerTaxaDoTrabalho,
  lerValorFixo,
  modoDaOferta,
  resumoDaOferta,
  taxaPeloValor,
  taxasDoTrabalhoClyon,
  type ModoDaOferta,
} from "@/lib/oferta-clyon";
import { avisarCancelamentoDoTrabalhoClyon, avisarValorNovoDoTrabalhoClyon } from "@/lib/avisar-trabalho-clyon";
import { pedidoArrumado, PEDIDO_ARRUMADO_NAO_SE_ENVIA } from "@/lib/pedido-arrumado";
import { pedidosFechadosDaPlataforma } from "@/lib/pedidos-fechados";
import { mensagemDaPropostaClyon, precoDaPropostaClyon } from "@/lib/proposta-clyon-ao-cliente";
import { trabalhoClyonDoNovoModelo } from "@/lib/novo-modelo";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { VALORES_PARA_PAGAMENTO_NO_NOVO_MODELO } from "@/lib/referencia-no-novo-modelo";
import { comOLink, linkParaPagar, mensagemDosValoresParaPagamento, oQueNaoPodeIr } from "@/lib/valores-para-pagamento";
import { contaDoTrabalhoClyon, emEuros, taxaDoProfissionalSeDifere } from "@/lib/conta-do-pagamento";
import { folhasFinaisActivas, type FolhaFinalGravada } from "@/lib/folha-final-na-base";
import { linkParaQuemFechou } from "@/lib/link-de-quem-fecha-pelo-whatsapp";
import { enviarImagemManualWhatsApp, enviarTextoManualWhatsApp } from "@/lib/whatsapp-cloud";
import { aViaturaAplicaSe, legendaDaViatura, urlDaImagemDaViatura, viaturaDaChave, viaturaDaProposta } from "@/lib/viaturas";
import { quantoOProfissionalRecebe } from "@/lib/taxas-plataforma";
import { avisarOClienteDoPedido } from "@/lib/avisos-ao-cliente";
import { choquesDoProfissional } from "@/lib/choques-de-agenda";
import { oClienteRespondeuNaMesa } from "@/lib/prazo-do-cliente-clyon";
import { atribuirDirectamente } from "@/lib/atribuir-directamente";
import { faltaOSimDoCliente, HISTORICO as HISTORICO_DO_SIM, lerSimDoCliente, RECUSA_SEM_O_SIM_DO_CLIENTE } from "@/lib/sim-do-cliente";
import { avisarProfissional } from "@/lib/avisos-do-backoffice";
import { motivoAoProfissional } from "@/lib/fim-do-pedido";

export const runtime = "nodejs";

/**
 * OS TRABALHOS CLYON DE VALOR FIXO — a página do backoffice.
 *
 * *«Quero criar uma função no site para gerar trabalhos (…) já negociámos e já
 * temos os valores, só precisamos de alguém para realizar.»* — 02-10-2026. Ver
 * `oferta-clyon.ts` para as regras e para as decisões do dono.
 *
 * GET lista os trabalhos e em que pé está cada um. POST oferece um pedido já
 * registado (pelo «Registar pedido», que grava e calcula o alcance) a valor
 * fixo: a todos os que o podem fazer, a uns escolhidos, ou a um só.
 */

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/**
 * A frase do motivo para o histórico — 25-10-2026 (d18): a taxa escolhida, a
 * do escalão e o porquê. Vazia quando a taxa não fica abaixo do escalão.
 */
function fraseDoMotivoDaTaxa(valor: number, taxa: number, motivo: string | null): string {
  if (!motivo) return "";
  return ` Taxa abaixo do escalão (${Math.round(taxaPeloValor(valor) * 100)} %), com o motivo: «${motivo}».`;
}

/** A prova do trabalho feito, como a Mesa a lê: a nota e as fotografias. */
function provaDe(json: string | null): { fotos: string[]; nota: string } | null {
  if (!json) return null;
  try {
    const p = JSON.parse(json) as { fotos?: unknown; nota?: unknown };
    const fotos = Array.isArray(p.fotos) ? p.fotos.filter((f): f is string => typeof f === "string") : [];
    const nota = typeof p.nota === "string" ? p.nota : "";
    return fotos.length > 0 || nota ? { fotos, nota } : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  /*
   * COM PROCURA, TODOS — 19-10-2026, como a Mesa (`?tudo=1`). O ecrã normal
   * lê os 150 mais recentes; quem escreve na caixa lê-os todos, para um
   * trabalho de há três meses se encontrar pelo nome ou pela morada.
   */
  const tudo = new URL(req.url).searchParams.get("tudo") === "1";
  // A Mesa (20-10-2026) só quer os Trabalhos CLYON: os pedidos normais fechados já os tem.
  const semOsOutros = new URL(req.url).searchParams.get("outros") === "0";
  try {
    /*
     * Os pedidos normais já fechados vêm junto (17-10-2026, «reúna todos os
     * trabalhos»): Concluídos, Cancelados e Arquivados mostram a plataforma
     * toda. Se esta leitura falhar, os Trabalhos CLYON aparecem na mesma.
     */
    const [ofertas, outros] = await Promise.all([
      ofertasClyon(tudo ? 1000 : 150),
      (semOsOutros ? Promise.resolve([]) : pedidosFechadosDaPlataforma(tudo ? 1000 : undefined)).catch((e) => {
        console.error("[admin/trabalhos-clyon GET] pedidos fechados", e);
        return [];
      }),
    ]);
    /*
     * QUEM JÁ TEM OUTRO TRABALHO A ESSA HORA — 21-10-2026: ao escolher entre os
     * que aceitaram, o nome fica a vermelho (`choques-de-agenda.ts`).
     */
    const POR_FECHAR = new Set(["aberta", "aguarda_contratacao"]);
    const marcacoes = await marcacoesDosProfissionais(
      ofertas.flatMap((o) => o.negociacoes.filter((n) => POR_FECHAR.has(n.estado)).map((n) => n.providerId)),
    ).catch((e) => {
      console.error("[admin/trabalhos-clyon GET] marcações", e);
      return [];
    });
    /*
     * O CLIENTE RESPONDEU AO PREÇO — 31-10-2026 (d2): o «Aceito este preço»,
     * uma mensagem dele no WhatsApp depois do envio, ou a conversa passada a
     * uma pessoa. Esses vão ao «Orçamentos novos» da Mesa, com o selo. Se a leitura
     * do WhatsApp falhar, conta só o «Aceito este preço».
     */
    const comOPreco = ofertas.filter((o) => o.propostaEnviadaEm);
    const respostas = await respostasDoClienteNoWhatsApp(comOPreco.map((o) => o.telefone)).catch((e) => {
      console.error("[admin/trabalhos-clyon GET] respostas no WhatsApp", e);
      return new Map<string, { ultimaMensagemEm: Date | null; passadaEm: Date | null }>();
    });
    const noveDe = (t: string | null) => {
      const d = String(t ?? "").replace(/\D/g, "");
      return d.length >= 9 ? d.slice(-9) : "";
    };
    /*
     * A CONFIANÇA — 04-11-2026 (d10.1, d10.3): quem tem a guia por verificar
     * num trabalho de resíduos não se escolhe, e o cliente e o parceiro com o
     * mesmo contacto dão alerta. Se a leitura falhar, a lista sai sem isto.
     */
    const confianca = await confiancaDasNegociacoes(
      ofertas.flatMap((o) => o.negociacoes.map((n) => Number(n.negociacaoId))),
    ).catch((e) => {
      console.error("[admin/trabalhos-clyon GET] confiança", e);
      return new Map<number, ConfiancaDaNegociacao>();
    });
    /*
     * A FOLHA FINAL (d38 v2): num trabalho com ela, o que o profissional
     * recebe sai da taxa efectiva da negociação (o material não leva taxa).
     */
    const folhasFinais = await folhasFinaisActivas(
      ofertas.flatMap((o) => o.negociacoes.filter((n) => n.estado === "acordada").map((n) => Number(n.negociacaoId))),
    ).catch((e) => {
      console.error("[admin/trabalhos-clyon GET] folhas finais", e);
      return new Map<number, FolhaFinalGravada>();
    });
    /*
     * O CLIENTE JÁ PAGOU À CLYON — d58 (CEO e dono, 17-11-2026; o #623). Um
     * Trabalho CLYON que o cliente pagou à CLYON fica no modelo antigo, seja qual
     * for a data: o dinheiro está com a CLYON, e a CLYON paga ao profissional.
     * Se a leitura falhar, fica a regra pela criação do pedido.
     */
    const { trabalhosClyonDasNegociacoes } = await import("@/lib/trabalho-clyon-na-base");
    const pagosPeloCliente = await trabalhosClyonDasNegociacoes(
      ofertas.flatMap((o) => o.negociacoes.filter((n) => n.estado === "acordada").map((n) => Number(n.negociacaoId))),
    );
    const clientePagouAClyonEm = (o: (typeof ofertas)[number]) =>
      o.negociacoes
        .map((n) => pagosPeloCliente.get(Number(n.negociacaoId))?.clientePagouAClyonEm ?? null)
        .find((d) => d != null) ?? null;
    // d128: «fora da zona» — a morada (ou a origem da mudança) acima do limite das Configs.
    const { foraDaZonaDosPedidos } = await import("@/lib/fora-da-zona-na-base");
    const foraDaZona = await foraDaZonaDosPedidos(ofertas.map((o) => Number(o.pedidoId)));
    // d130: o parceiro reservado à espera do sim do cliente, ou o «falta o sim» de um já atribuído.
    const { reservasDosPedidos } = await import("@/lib/sim-do-cliente-na-base");
    const reservas = await reservasDosPedidos(ofertas.map((o) => Number(o.pedidoId)));
    return NextResponse.json({
      outros,
      trabalhos: ofertas.map((o) => {
        const daFolhaFinal = o.negociacoes
          .filter((n) => n.estado === "acordada")
          .map((n) => folhasFinais.get(Number(n.negociacaoId)))
          .find(Boolean);
        const negociacoes = o.negociacoes.map((n) => ({
          guiaPorVerificar: confianca.get(Number(n.negociacaoId))?.guiaPorVerificar ?? false,
          // A transição de 7 dias (d10 v2): escolhe-se, com o aviso âmbar.
          guiaEmTransicao: confianca.get(Number(n.negociacaoId))?.guiaEmTransicao ?? false,
          coincidencias: confianca.get(Number(n.negociacaoId))?.coincidencias ?? [],
          negociacaoId: n.negociacaoId,
          providerId: n.providerId,
          profissional: n.profissional,
          telefone: n.telefone,
          responsavel: n.responsavel,
          estado: n.estado,
          // d137: a empresa tirada do trabalho (não conta como recusa).
          retiradaEm: iso(n.retiradaEm ?? null),
          modo: modoDaOferta(n.modo),
          dataCombinada: iso(n.dataCombinada),
          atribuidaEm: iso(n.atribuidaEm),
          // Num «aceitou», quando aceitou — o «Do nosso lado» da Mesa conta daí (d14).
          actualizadaEm: iso(n.actualizadaEm),
          execucaoEnviadaEm: iso(n.execucaoEnviadaEm),
          confirmadoEm: iso(n.confirmadoEm),
          pagoEm: iso(n.pagoEm),
          // O cliente já pagou? O «Enviar valores para pagamento» só aparece enquanto não (05-11-2026, d19).
          clientePagouEm: iso(n.clientePagouEm),
          // Como na Mesa (19-10-2026): a prova do trabalho feito e a nota dada.
          prova: provaDe(n.provaJson),
          estrelas: n.estrelas,
          comentario: n.comentario,
          avaliadoEm: iso(n.avaliadoEm),
          semFactura: n.semFactura,
          // d82: o administrador passou-o ao caminho em que o cliente paga à CLYON.
          clientePagaAClyon: n.clientePagaAClyon
            ? { em: iso(n.clientePagaAClyon.em), por: n.clientePagaAClyon.por, motivo: n.clientePagaAClyon.motivo }
            : null,
          choques: POR_FECHAR.has(n.estado)
            ? choquesDoProfissional({ pedidoId: o.pedidoId, inicio: o.dataAgendada }, n.providerId, marcacoes)
            : [],
        }));
        return {
          pedidoId: o.pedidoId,
          foraDaZona: foraDaZona.get(Number(o.pedidoId)) ?? null,
          reserva: reservas.get(Number(o.pedidoId)) ?? null,
          servico: o.servico,
          localidade: o.localidade,
          morada: o.morada,
          dataAgendada: iso(o.dataAgendada),
          valorFixo: o.valorFixo,
          precoAoCliente: o.precoAoCliente,
          taxa: o.taxa,
          taxaDoProfissional: daFolhaFinal ? taxaDoProfissionalSeDifere(o.taxa, Number(daFolhaFinal.taxaDepois)) : null,
          // Porque fica abaixo do escalão (25-10-2026, d18).
          motivoDaTaxa: o.motivoDaTaxa,
          cliente: o.cliente,
          telefone: o.telefone,
          // d211: o segundo contacto (opcional) — só para a equipa ler; nunca recebe mensagens.
          segundoContactoNome: o.segundoContactoNome,
          segundoContactoTelefone: o.segundoContactoTelefone,
          estadoDoPedido: o.estadoDoPedido,
          criadoEm: iso(o.criadoEm),
          /*
           * O MODELO DE 15-11 — d54 (17-11-2026). Criado a partir do corte, o
           * cliente paga ao parceiro: o cartão mostra a conta do modelo novo, a
           * proposta diz «Paga ao parceiro» e não há «Enviar valores para
           * pagamento». Pela criação do pedido; a conta de quem ficou com ele
           * vem do servidor (`/api/admin/negociacoes/fatura`), com os pagamentos lidos.
           */
          // d58: o cliente que já pagou à CLYON deixa-o no antigo (`clientePagouAClyonEm`).
          noNovoModelo: trabalhoClyonDoNovoModelo(
            {
              valorFixoClyon: o.valorFixo,
              pedidoCriadoEm: o.criadoEm,
              clientePagouAClyonEm: clientePagouAClyonEm(o),
              // d122: o que já andou (confirmado, ou pago ao profissional) fica como foi.
              confirmadoEm: o.negociacoes.map((n) => n.confirmadoEm).find((d) => d != null) ?? null,
              pagoAoProfissionalEm: o.negociacoes.map((n) => n.pagoEm).find((d) => d != null) ?? null,
            },
            agoraDoModelo(),
          ),
          notas: o.notasInternas,
          concluidoVistoEm: iso(o.concluidoVistoEm),
          propostaEnviadaEm: iso(o.propostaEnviadaEm),
          precoAceiteEm: iso(o.precoAceiteEm),
          // Só o que o cliente fez — a conversa passada a uma pessoa não conta (18-11-2026).
          clienteRespondeu: oClienteRespondeuNaMesa({
            valorFixoClyon: o.valorFixo,
            estadoDoPedido: o.estadoDoPedido,
            propostaEnviadaEm: o.propostaEnviadaEm,
            negociacoes,
            precoAceiteEm: o.precoAceiteEm,
            ultimaMensagemDoClienteEm: respostas.get(noveDe(o.telefone))?.ultimaMensagemEm ?? null,
            passadaAUmaPessoaEm: respostas.get(noveDe(o.telefone))?.passadaEm ?? null,
          }),
          origem: o.origem,
          base: o.base,
          // d164: a viatura da proposta por carga (nula sem escolha: vale a do valor).
          viaturaDaCarga: o.viaturaDaCarga ?? null,
          negociacoes,
          resumo: resumoDaOferta(negociacoes, o.estadoDoPedido),
        };
      }),
    });
  } catch (e) {
    console.error("[admin/trabalhos-clyon GET]", e);
    return NextResponse.json({ error: "Não foi possível ler os trabalhos CLYON." }, { status: 500 });
  }
}

/**
 * O PEDIDO COMO A DISTRIBUIÇÃO O LÊ (o mesmo que o POST manda) — d137: o
 * «Voltar a oferecer a todos» depois de a empresa ser tirada, quando não há
 * outros a quem tenha sido oferecido.
 */
async function paraADistribuicao(
  pedido: NonNullable<Awaited<ReturnType<typeof getSimulatorOrderById>>>,
  valor: number,
  base: ReturnType<typeof lerBase>,
  baseUrl: string,
) {
  const geo = await coordenadasDoPedido(pedido);
  let fotos = 0;
  try {
    const cru = JSON.parse(pedido.rawOrderJson ?? "{}");
    fotos = Array.isArray(cru?.files) ? cru.files.length : 0;
  } catch {
    /* sem fotografias legíveis, conta-se zero */
  }
  return {
    id: Number(pedido.id),
    serviceType: pedido.serviceType ?? null,
    description: pedido.description ?? null,
    city: pedido.city ?? null,
    // d190: para onde vai uma mudança — a localidade e os km, nunca a morada.
    ...destinoDoPedidoParaOAviso(pedido.serviceType, pedido.rawOrderJson),
    urgency: pedido.urgency ?? null,
    quantidadeDeFotos: fotos,
    valorDesejadoCliente: valor,
    precisaFatura: Boolean(pedido.precisaFatura),
    precisaGuiaTransporte: Boolean(pedido.precisaGuiaTransporte),
    baseDoPreco: base,
    formaDePagamento: "na_plataforma" as const,
    lat: geo.lat,
    lng: geo.lng,
    baseUrl,
  };
}

export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  let corpo: {
    pedidoId?: unknown;
    valor?: unknown;
    profissionais?: unknown;
    taxa?: unknown;
    /** Porque fica abaixo do escalão — obrigatório só aí (25-10-2026, d18). */
    motivoTaxa?: unknown;
    deNegociacao?: unknown;
    base?: unknown;
    /**
     * «Atribuir directamente a…» (11-11-2026): o profissional com quem já está
     * combinado. Fica logo com o trabalho, sem oferta e sem distribuir.
     */
    atribuirA?: unknown;
  };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const pedidoId = Number(corpo.pedidoId);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const valor = lerValorFixo(corpo.valor);
  if (!valor.ok) return NextResponse.json({ error: valor.erro }, { status: 400 });
  /*
   * O VALOR É O PREÇO AO CLIENTE, sem IVA, E A TAXA É UMA DE TRÊS — 08-10-2026.
   * «350 que o cliente aceitou pagar; ao criá-lo vamos colocar os 20 % de
   * taxa» → o profissional vê «no valor de 350 €, ganhos estimados de 280 €».
   */
  const taxa = lerTaxaDoTrabalho(corpo.taxa);
  if (!taxa.ok) return NextResponse.json({ error: taxa.erro }, { status: 400 });
  // Abaixo do escalão, só com o motivo escrito (25-10-2026, d18).
  const motivoDaTaxa = lerMotivoDaTaxa(valor.valor, taxa.taxa, corpo.motivoTaxa);
  if (!motivoDaTaxa.ok) return NextResponse.json({ error: motivoDaTaxa.erro }, { status: 400 });
  const taxas = taxasDoTrabalhoClyon(taxa.taxa);
  const ganhos = quantoOProfissionalRecebe(valor.valor, taxas);
  /*
   * PELO TRABALHO TODO, POR CARGA OU POR HORA — 22-10-2026. *«Deve sempre ter
   * a opção de marcar se é valor total ou valor por carga.»* Sem ela, a que o
   * pedido já tem.
   */
  const baseEscolhida = baseValida(corpo.base) ? corpo.base : null;

  /*
   * A QUEM VAI. Sem lista: a todos os que o podem fazer (a regra do raio e das
   * categorias, como num pedido normal). Com lista: só a esses — e se for um
   * só, a oferta é DIRECTA: a escolha já está feita, e aceitar fecha.
   */
  let soPara: number[] | undefined;
  if (corpo.profissionais !== undefined && corpo.profissionais !== null) {
    const ids = Array.isArray(corpo.profissionais)
      ? [...new Set(corpo.profissionais.map(Number))].filter((n) => Number.isInteger(n) && n > 0)
      : [];
    if (ids.length === 0 || ids.length > 200) {
      return NextResponse.json({ error: "Escolha pelo menos um profissional." }, { status: 400 });
    }
    soPara = ids;
  }
  const atribuirA = corpo.atribuirA == null ? null : Number(corpo.atribuirA);
  if (atribuirA != null && (!Number.isInteger(atribuirA) || atribuirA <= 0)) {
    return NextResponse.json({ error: "Profissional inválido." }, { status: 400 });
  }
  const modo: ModoDaOferta = soPara?.length === 1 ? "directa" : "distribuida";

  const pedido = await getSimulatorOrderById(pedidoId);
  if (!pedido) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  /*
   * UM PEDIDO CANCELADO FICA CANCELADO — 10-11-2026 (d27). Oferecer a valor
   * fixo não lia o estado do pedido (só a passagem «de negociação» o fazia):
   * um cancelado ou arquivado era marcado como Trabalho CLYON e distribuído,
   * com aviso aos parceiros. Recusa-se antes de qualquer escrita — por isso o
   * «assumir» passou para depois desta leitura.
   */
  if (pedidoArrumado(pedido.status)) {
    return NextResponse.json({ error: PEDIDO_ARRUMADO_NAO_SE_ENVIA }, { status: 409 });
  }
  // d128: fora da zona não vai aos parceiros até a morada estar confirmada.
  {
    const { recusaSeForaDaZona } = await import("@/lib/fora-da-zona-na-base");
    const fora = await recusaSeForaDaZona(pedido);
    if (fora) return NextResponse.json({ error: fora, foraDaZona: true }, { status: 409 });
  }
  await assumirPedidoSeLivre(pedidoId, colab);
  /*
   * DE NEGOCIAÇÃO A VALOR FIXO — 20-10-2026 (fase 4), enquanto ninguém foi
   * contratado. As negociações abertas e as recusas acabam, e a oferta a
   * seguir reabre-as como valor fixo (`prepararAMudancaDeTipo`).
   */
  if (corpo.deNegociacao === true) {
    const m = await prepararAMudancaDeTipo(pedidoId, "valor_fixo");
    if (!m.ok) {
      const [texto, estado] = PORQUE_NAO_MUDA_DE_TIPO[m.porque];
      return NextResponse.json({ error: texto }, { status: estado });
    }
    await appendOrderHistory(pedidoId, {
      type: "note",
      by: colab ? { id: colab.id, nome: colab.nome, role: colab.papel } : null,
      message:
        `Passou de negociação a Trabalho CLYON de valor fixo, por ${colab?.nome ?? "a CLYON"}.` +
        (m.tinham.length > 0 ? ` As negociações abertas (${m.tinham.join(", ")}) acabaram — recebem a oferta.` : ""),
    });
  }
  // Só as vivas contam (20-10-2026): as que a mudança de tipo deixou mortas reabrem-se na distribuição.
  if ((await negociacoesDoPedido(pedidoId)).some((n) => ["aberta", "aguarda_contratacao", "acordada"].includes(n.estado))) {
    return NextResponse.json(
      { error: "Este pedido já foi enviado aos profissionais." },
      { status: 409 },
    );
  }

  /*
   * ATRIBUIR DIRECTAMENTE — 11-11-2026 (o #591). A guia vê-se antes de marcar
   * o pedido: recusado, ele fica como estava.
   */
  if (atribuirA != null) {
    // d121 (25-11-2026): sem guia verificada, atribui-se com o sim explícito; sem ele, 409 com a frase nova.
    const { guiaImpedeOProfissional } = await import("@/lib/guia-na-base");
    const { confirmouSemGuia, RECUSA_SEM_A_CONFIRMACAO_DA_GUIA } = await import("@/lib/guia-no-backoffice");
    if ((await guiaImpedeOProfissional(pedidoId, atribuirA)) && !confirmouSemGuia(corpo)) {
      return NextResponse.json(RECUSA_SEM_A_CONFIRMACAO_DA_GUIA, { status: 409 });
    }
    /*
     * d130: um trabalho novo ainda não foi ao cliente — atribuí-lo pede a
     * escolha: reservar (fica à espera do sim) ou o sim dado por telefone.
     */
    const simDoCliente = lerSimDoCliente((corpo as { simDoCliente?: unknown }).simDoCliente);
    if (!simDoCliente) return NextResponse.json(RECUSA_SEM_O_SIM_DO_CLIENTE, { status: 409 });
    try {
      await marcarPedidoComoOfertaClyon(pedidoId, valor.valor, valor.valor, taxa.taxa, baseEscolhida, motivoDaTaxa.motivo);
      const quem = colab?.nome ?? "a CLYON";
      const porQuem = colab ? { id: colab.id, nome: colab.nome, role: colab.papel } : null;
      if (simDoCliente === "reservar") {
        const reservou = await reservarOParceiro({
          pedidoId,
          providerId: atribuirA,
          negociacaoId: null,
          quem,
          por: porQuem,
          semGuiaConfirmado: true,
        });
        return NextResponse.json(
          reservou.estado === 200
            ? { ...reservou.corpo, modo: "directa", atribuido: false, reservado: true, valor: valor.valor, receberam: 0, chegouAAlguem: false }
            : reservou.corpo,
          { status: reservou.estado },
        );
      }
      const { registarOSimPorTelefone } = await import("@/lib/sim-do-cliente-na-base");
      await registarOSimPorTelefone(pedidoId, { quem, por: porQuem });
      const r = await atribuirDirectamente({
        pedidoId,
        providerId: atribuirA,
        quem,
        por: colab ? { id: colab.id, nome: colab.nome, role: colab.papel } : null,
        baseUrl: urlDeAccaoDoPedido(req.headers),
        semGuiaConfirmado: (corpo as { semGuiaConfirmado?: unknown }).semGuiaConfirmado === true,
      });
      if (!r.ok) return NextResponse.json({ error: r.erro, guiaPorVerificar: r.guiaPorVerificar, pedeConfirmacaoDaGuia: r.pedeConfirmacaoDaGuia }, { status: r.estado });
      return NextResponse.json({
        ok: true,
        modo: "directa",
        atribuido: true,
        profissional: r.profissional,
        feito: r.feito + fraseDoMotivoDaTaxa(valor.valor, taxa.taxa, motivoDaTaxa.motivo),
        valor: valor.valor,
        receberam: 1,
        chegouAAlguem: true,
      });
    } catch (e) {
      console.error("[admin/trabalhos-clyon POST atribuir]", e);
      return NextResponse.json({ error: "Não foi possível atribuir o trabalho." }, { status: 500 });
    }
  }

  try {
    await marcarPedidoComoOfertaClyon(pedidoId, valor.valor, valor.valor, taxa.taxa, baseEscolhida, motivoDaTaxa.motivo);

    const geo = await coordenadasDoPedido(pedido);
    let fotos = 0;
    try {
      const cru = JSON.parse(pedido.rawOrderJson ?? "{}");
      fotos = Array.isArray(cru?.files) ? cru.files.length : 0;
    } catch {
      /* sem fotografias legíveis, conta-se zero */
    }

    /*
     * SEM O EMAIL DO LINK AO CLIENTE, de propósito — e é a diferença mais
     * importante para o «promover». Esse link abre a página do pedido com as
     * negociações e os valores dos profissionais; aqui o valor do profissional
     * é o que a CLYON lhe paga, e o cliente pagou outro. O cliente destes
     * trabalhos fala com a CLYON.
     */
    const baseUrl = urlDeAccaoDoPedido(req.headers);
    const r = await distribuirPedido(
      {
        id: pedidoId,
        serviceType: pedido.serviceType ?? null,
        description: pedido.description ?? null,
        city: pedido.city ?? null,
        // d190: para onde vai uma mudança — a localidade e os km, nunca a morada.
        ...destinoDoPedidoParaOAviso(pedido.serviceType, pedido.rawOrderJson),
        urgency: pedido.urgency ?? null,
        quantidadeDeFotos: fotos,
        valorDesejadoCliente: valor.valor,
        precisaFatura: Boolean(pedido.precisaFatura),
        precisaGuiaTransporte: Boolean(pedido.precisaGuiaTransporte),
        baseDoPreco: baseEscolhida ?? lerBase(pedido.baseDoPreco),
        formaDePagamento: "na_plataforma",
        lat: geo.lat,
        lng: geo.lng,
        baseUrl,
      },
      { soPara, oferta: { valor: valor.valor, modo, taxas, quando: pedido.dataAgendada ?? null } },
    );

    const quem = colab?.nome ?? "a CLYON";
    const aQuem =
      modo === "directa"
        ? "enviado só a um profissional, escolhido à mão — se aceitar, fica com ele"
        : soPara
          ? `enviado a ${soPara.length} profissionais escolhidos à mão — a CLYON escolhe entre os que aceitarem`
          : "distribuído a quem o pode fazer — a CLYON escolhe entre os que aceitarem";
    const euros = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;
    const resumo =
      `Trabalho CLYON de ${euros(valor.valor)}${unidadeDaBase(baseEscolhida ?? lerBase(pedido.baseDoPreco))} sem IVA, taxa de ${Math.round(taxa.taxa * 100)} % — ` +
      `ganhos estimados de ${euros(ganhos)} para o profissional, ` +
      `oferecido por ${quem}; ${aQuem}. ${resumoDaDistribuicao(r)}` +
      fraseDoMotivoDaTaxa(valor.valor, taxa.taxa, motivoDaTaxa.motivo);

    await appendOrderHistory(pedidoId, { type: "created", by: null, message: resumo });
    await registarSemFalhar({
      acontecimento: "pedido_distribuido",
      pedidoId,
      autorTipo: "clyon",
      autorNome: quem,
      valor: valor.valor,
      valorProfissional: ganhos,
      resumo,
    });

    // S19 (BO6): a negociação passou a Trabalho CLYON — o cliente sabe que o preço vem da CLYON.
    if (corpo.deNegociacao === true) await avisarCliente(pedidoId, "tipo");

    return NextResponse.json({ ok: true, modo, valor: valor.valor, chegouAAlguem: r.receberam > 0, ...r });
  } catch (e) {
    console.error("[admin/trabalhos-clyon POST]", e);
    return NextResponse.json({ error: "Não foi possível oferecer o trabalho." }, { status: 500 });
  }
}

/**
 * PATCH — mexer num Trabalho CLYON que já existe (08-10-2026). Três coisas, pelo
 * campo `accao`:
 *
 *   · «valor» — o valor (preço ao cliente, sem IVA) e a taxa. *«Caso o valor
 *     seja alterado, mesmo que os pros já tenham aceitado, ele deve aparecer
 *     novamente com o valor actualizado para aceitar.»* Desde 11-11-2026 (o
 *     #505), quem já o tinha atribuído FICA com ele e é o único avisado. Ver
 *     `mudarValorDoTrabalhoClyon`.
 *   · «preco» — o preço ao cliente de um trabalho ANTIGO, em que o valor era o
 *     que o profissional recebia: é a diferença que dá o lucro.
 *   · «cancelar» — o trabalho deixa de existir, e todos a quem foi oferecido
 *     são avisados (decisão do dono).
 *   · «restaurar» — 16-10-2026, *«coloque a opção de restaurar pedido
 *     cancelado»*: o cancelado (ou arquivado) volta como estava, sem avisar
 *     ninguém (decisão do dono).
 *
 * O assistente também pode — *«o assistente também deve poder mudar os valores
 * para corrigir»*. Cada mudança fica no histórico do pedido: quem, de quanto,
 * para quanto. Um período de comissão já pago não muda: está fotografado.
 */
export async function PATCH(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  let corpo: {
    pedidoId?: unknown;
    accao?: unknown;
    valor?: unknown;
    taxa?: unknown;
    /** Porque fica abaixo do escalão — obrigatório só aí (25-10-2026, d18). */
    motivoTaxa?: unknown;
    /** Pelo trabalho todo, por carga ou por hora (22-10-2026). */
    base?: unknown;
    precoAoCliente?: unknown;
    // Os recursos da Mesa (19-10-2026): a quem voltar a oferecer, a nota dada e o motivo.
    negociacaoId?: unknown;
    estrelas?: unknown;
    comentario?: unknown;
    motivo?: unknown;
    /** d6: como é que o cliente deu a nota que a equipa regista. */
    comoDisse?: unknown;
    /** O «Enviar valores para pagamento» (05-11-2026, d19): a mensagem, como a equipa a deixou. */
    texto?: unknown;
    /** «Atribuir directamente a…» (11-11-2026): o profissional. */
    providerId?: unknown;
    outraVez?: unknown;
    /** d54: a escolha do motivo, obrigatória ao cancelar e ao arquivar. */
    motivoDoFecho?: unknown;
    quantoQueriaPagar?: unknown;
    /** d164: por carga, a viatura escolhida pela equipa (chave de `viaturas.ts`). */
    viatura?: unknown;
  };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const pedidoId = Number(corpo.pedidoId);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const euros = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;
  const quem = colab?.nome ?? "a CLYON";
  const por = colab ? { id: colab.id, nome: colab.nome, role: colab.papel } : null;
  const accao = corpo.accao ?? (corpo.precoAoCliente !== undefined ? "preco" : null);

  try {
    // ── Visto — um concluído aberto pela primeira vez (19-10-2026, como na Mesa) ──
    if (accao === "visto") {
      await marcarConcluidoComoVisto(pedidoId);
      return NextResponse.json({ ok: true });
    }

    // ── A proposta ao cliente, pelo WhatsApp da CLYON (19-10-2026, o «Enviar pela CLYON» da Mesa) ──
    //
    // Sai do número da plataforma, e a conversa fica com a CLYON. Pela rota
    // dos Trabalhos CLYON, e não pela do WhatsApp: quem só tem esta secção
    // não lê as conversas.
    if (accao === "proposta") {
      const pedido = (await getSimulatorOrderById(pedidoId)) as unknown as Record<string, unknown> | undefined;
      if (!pedido || pedido.valorFixoClyon == null) {
        return NextResponse.json({ error: "Esse pedido não é um Trabalho CLYON." }, { status: 404 });
      }
      const telefone = String(pedido.contactPhone ?? "");
      if (telefone.replace(/\D/g, "").length < 9) {
        return NextResponse.json({ error: "O pedido não tem telemóvel." }, { status: 400 });
      }
      const numero = (v: unknown) => (v == null || v === "" ? null : Number(v));
      const t = {
        valorFixo: Number(pedido.valorFixoClyon),
        taxa: numero(pedido.taxaClyon),
        precoAoCliente: numero(pedido.precoClienteClyon),
      };
      const preco = precoDaPropostaClyon(t);
      if (!preco) return NextResponse.json({ error: "Falta o preço ao cliente." }, { status: 400 });
      const { numeroBloqueadoWhatsApp, retomarNumeroWhatsApp } = await import("@/lib/db");
      if (await numeroBloqueadoWhatsApp(telefone)) {
        return NextResponse.json(
          { error: "Este número está bloqueado. Desbloqueie-o primeiro, no ecrã do WhatsApp." },
          { status: 409 },
        );
      }
      const quandoFoi = pedido.dataAgendada ? new Date(pedido.dataAgendada as string) : null;
      /*
       * A VIATURA DA CARGA — d164 (30-11-2026). Por carga (recolha ou
       * esvaziamento), a que a equipa escolheu no cartão; sem escolha, a
       * gravada; sem nenhuma, a do valor por carga (280 → 10 m³, 350 → 16 m³,
       * 360 → 19–22 m³). Vai na frase da proposta e, a seguir, em imagem.
       */
      const comViatura = aViaturaAplicaSe(lerBase(pedido.baseDoPreco), (pedido.serviceType as string) ?? null);
      const viatura = comViatura ? viaturaDaProposta(corpo.viatura ?? pedido.viaturaDaCarga, preco.semIva) : null;
      const texto = mensagemDaPropostaClyon(
        {
          cliente: (pedido.contactName as string) ?? null,
          servico: (pedido.serviceType as string) ?? null,
          localidade: (pedido.city as string) ?? null,
          quando: quandoFoi && !Number.isNaN(quandoFoi.getTime()) ? quandoFoi.toISOString() : null,
          preco,
          base: (pedido.baseDoPreco as string) ?? null,
          // d54: o modelo de 15-11 diz «Paga ao parceiro».
          novoModelo: trabalhoClyonDoNovoModelo(
            { valorFixoClyon: pedido.valorFixoClyon, pedidoCriadoEm: (pedido.createdAt as Date | string | null) ?? null },
            agoraDoModelo(),
          ),
          // d62 (18-11-2026): o orçamento vale 3 dias.
          comValidade: true,
          viatura,
        },
        new Date(),
      );
      /*
       * UMA VEZ SÓ — 15-11-2026 (d47). Ao #623 a proposta saiu duas vezes seguidas
       * (o link em português e a CLYON em inglês). Se já foi há pouco — por aqui
       * ou pelo link —, pergunta-se antes de mandar outra vez.
       */
      if (corpo.outraVez !== true) {
        const { minutosDesdeAPropostaEnviada, MINUTOS_PARA_REENVIAR_A_PROPOSTA } = await import("@/lib/db");
        const ha = await minutosDesdeAPropostaEnviada(pedidoId).catch(() => null);
        if (ha != null && ha < MINUTOS_PARA_REENVIAR_A_PROPOSTA) {
          return NextResponse.json(
            {
              error: `A proposta já foi ao cliente há ${ha} min (pela ligação ou pela CLYON). Mandar outra vez?`,
              jaEnviada: true,
              haMinutos: ha,
            },
            { status: 409 },
          );
        }
      }
      // d88 (o #659): na língua da conversa, ou não sai — e diz-se porquê (`lingua-da-conversa.ts`).
      const { orcamentoNaLinguaDaConversa } = await import("@/lib/lingua-da-conversa");
      const naLingua = await orcamentoNaLinguaDaConversa(telefone, texto, { guardar: true });
      if (!naLingua.ok) {
        return NextResponse.json({ error: `Não saiu: ${naLingua.motivo}.`, semTraducao: naLingua.lingua, texto }, { status: 409 });
      }
      const saiu = await enviarTextoManualWhatsApp(telefone, texto, { semLinguaErrada: true });
      if (!saiu) {
        return NextResponse.json(
          {
            error:
              "Não saiu. Ou não há canal configurado, ou a janela de 24 horas desde a última mensagem dele já fechou — use «Enviar proposta ao cliente», do seu WhatsApp.",
          },
          { status: 400 },
        );
      }
      /*
       * d164: logo a seguir ao texto, a imagem da viatura. Se falhar, o texto já
       * saiu e a proposta segue — fica escrito no histórico, nunca bloqueia.
       */
      let notaDaImagem = "";
      if (viatura) {
        const { gravarViaturaDaCarga } = await import("@/lib/db");
        await gravarViaturaDaCarga(pedidoId, viatura.chave).catch(() => {});
        const imagemSaiu = await enviarImagemManualWhatsApp(telefone, urlDaImagemDaViatura(viatura), legendaDaViatura(viatura));
        notaDaImagem = imagemSaiu
          ? ` Com a imagem da viatura (${legendaDaViatura(viatura)}).`
          : ` A imagem da viatura (${legendaDaViatura(viatura)}) não saiu; o texto seguiu.`;
      }
      await retomarNumeroWhatsApp(telefone);
      await marcarPropostaEnviada(pedidoId);
      // Na app de cliente aparece o preço com «Aceito este preço» (S7, S10).
      await avisarOClienteDoPedido(pedidoId, "preco_clyon");
      const resumo = `Proposta de ${euros(preco.total)} enviada ao cliente pelo WhatsApp da CLYON, por ${quem}.${notaDaImagem}`;
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
      return NextResponse.json({ ok: true, feito: resumo });
    }

    /*
     * ── «Enviar valores para pagamento» — 05-11-2026 (d19) ──
     *
     * No lugar do «Enviar pela CLYON» do cartão, pelo mesmo caminho (o WhatsApp
     * da CLYON). Os valores saem da conta em degraus, do servidor; a equipa pode
     * ter editado a mensagem, mas o total a pagar tem de lá estar, e os dados
     * de pagamento de pessoas (IBAN, Revolut, um telemóvel) não saem por aqui —
     * só o link do pedido, gerado agora. Ver `valores-para-pagamento.ts`.
     */
    if (accao === "valores_para_pagamento") {
      const pedido = (await getSimulatorOrderById(pedidoId)) as unknown as Record<string, unknown> | undefined;
      if (!pedido || pedido.valorFixoClyon == null) {
        return NextResponse.json({ error: "Esse pedido não é um Trabalho CLYON." }, { status: 404 });
      }
      const telefone = String(pedido.contactPhone ?? "");
      if (telefone.replace(/\D/g, "").length < 9) {
        return NextResponse.json({ error: "O pedido não tem telemóvel." }, { status: 400 });
      }
      const {
        aNegociacaoDoTrabalhoClyon,
        numeroBloqueadoWhatsApp,
        retomarNumeroWhatsApp,
        existeContaComEmail,
        substituirTokenDoPedido,
      } = await import("@/lib/db");
      const neg = await aNegociacaoDoTrabalhoClyon(pedidoId);
      if (!neg) {
        return NextResponse.json({ error: "Ainda ninguém ficou com este trabalho: não há valores finais." }, { status: 409 });
      }
      if (neg.clientePagouEm || neg.pagoAoProfissionalEm) {
        return NextResponse.json({ error: "O cliente já pagou este trabalho." }, { status: 409 });
      }
      /*
       * NO MODELO DE 15-11 NÃO HÁ «PAGA À CLYON» — d54. O cliente paga ao
       * parceiro: os dados para pagar estão no pedido, e vão pelo «Enviar
       * adjudicação» (o texto do pagamento ao parceiro). Quem decide é o
       * servidor, com os pagamentos lidos (`trabalhoVistoPeloBackoffice`).
       */
      {
        const { trabalhoVistoPeloBackoffice } = await import("@/lib/acesso-ao-pagamento");
        const visto = await trabalhoVistoPeloBackoffice(neg.negociacaoId);
        if (visto.ok && visto.trabalho.novoModelo) {
          return NextResponse.json({ error: VALORES_PARA_PAGAMENTO_NO_NOVO_MODELO }, { status: 409 });
        }
      }
      const numero = (v: unknown) => (v == null || v === "" ? null : Number(v));
      const conta = contaDoTrabalhoClyon(
        {
          valorFixo: Number(pedido.valorFixoClyon),
          taxa: numero(pedido.taxaClyon),
          precoAoCliente: numero(pedido.precoClienteClyon),
        },
        false,
        neg.semFactura,
      );
      if (!conta) return NextResponse.json({ error: "Falta o preço ao cliente." }, { status: 400 });
      if (await numeroBloqueadoWhatsApp(telefone)) {
        return NextResponse.json(
          { error: "Este número está bloqueado. Desbloqueie-o primeiro, no ecrã do WhatsApp." },
          { status: 409 },
        );
      }
      const escrito = typeof corpo.texto === "string" ? corpo.texto.trim().slice(0, 4000) : "";
      const texto =
        escrito ||
        mensagemDosValoresParaPagamento(
          {
            pedidoId,
            cliente: (pedido.contactName as string) ?? null,
            servico: (pedido.serviceType as string) ?? null,
            localidade: (pedido.city as string) ?? null,
            quando: neg.dataCombinada ?? ((pedido.dataAgendada as string | Date | null) ?? null),
            base: (pedido.baseDoPreco as string) ?? null,
            conta,
          },
          new Date(),
        );
      if (!texto.includes(emEuros(conta.total))) {
        return NextResponse.json(
          { error: `A mensagem tem de levar o total a pagar (${emEuros(conta.total)}), como sai da conta do trabalho.` },
          { status: 409 },
        );
      }
      const proibido = oQueNaoPodeIr(texto);
      if (proibido) return NextResponse.json({ error: proibido }, { status: 400 });
      const link = await linkParaQuemFechou(pedidoId, {
        emailDoPedido: async () => {
          const e = typeof pedido.contactEmail === "string" ? pedido.contactEmail.trim() : "";
          return e || null;
        },
        existeContaComEmail,
        substituirTokenDoPedido,
        site: urlDeAccaoDoPedido(req.headers),
      });
      if (!link) return NextResponse.json({ error: "Não foi possível gerar a ligação do pedido." }, { status: 500 });
      const final = comOLink(texto, linkParaPagar(link));
      const saiu = await enviarTextoManualWhatsApp(telefone, final);
      if (!saiu) {
        return NextResponse.json(
          {
            error:
              "Não saiu. Ou não há canal configurado, ou a janela de 24 horas desde a última mensagem dele já fechou — copie a mensagem e envie-a do seu WhatsApp.",
            texto: final,
          },
          { status: 400 },
        );
      }
      await retomarNumeroWhatsApp(telefone);
      const valores =
        conta.iva === 0
          ? `${emEuros(conta.total)}, sem fatura`
          : `${emEuros(conta.total)} com IVA (${emEuros(conta.semIva)} + IVA ${emEuros(conta.iva)})`;
      const resumo = `Valores para pagamento enviados ao cliente pelo WhatsApp da CLYON: ${valores}, com a ligação do pedido — por ${quem}.`;
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
      return NextResponse.json({ ok: true, feito: resumo });
    }

    // ── A proposta aberta no WhatsApp de quem está ao backoffice (21-10-2026) ──
    //
    // «Enviar proposta ao cliente» é um link: o servidor não vê a mensagem
    // sair. Abrir o link conta como enviada — o pedido passa a «A aguardar
    // cliente», e fica no histórico quem a abriu.
    // ── «Já enviei» — a proposta seguiu por telefone ou noutro canal (21-10-2026) ──
    if (accao === "ja_enviei") {
      await marcarPropostaEnviada(pedidoId);
      // Na app de cliente aparece o preço com «Aceito este preço» (S7, S10).
      await avisarOClienteDoPedido(pedidoId, "preco_clyon");
      const resumo = `Proposta marcada como enviada ao cliente (por telefone ou noutro canal), por ${quem}.`;
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
      return NextResponse.json({ ok: true, feito: `#${pedidoId}: marcado como enviado — fica em «A aguardar cliente».` });
    }

    /*
     * «O CLIENTE ACEITOU (POR TELEFONE)» — 29-10-2026 (S20, BO18). O mesmo
     * registo do «Aceito este preço» da app e do site, para quando o cliente o
     * diz à equipa: só sobre o preço que lhe foi enviado (a versão), uma vez.
     */
    if (accao === "cliente_aceitou") {
      const p = (await getSimulatorOrderById(pedidoId)) as
        | (Record<string, unknown> & { propostaEnviadaEm?: Date | string | null; precoAceiteEm?: Date | string | null })
        | undefined;
      if (!p || p.valorFixoClyon == null) return NextResponse.json({ error: "Não é um Trabalho CLYON." }, { status: 404 });
      if (!p.propostaEnviadaEm) {
        return NextResponse.json({ error: "Envie primeiro o preço ao cliente." }, { status: 409 });
      }
      if (p.precoAceiteEm) return NextResponse.json({ error: "O cliente já aceitou este preço." }, { status: 409 });
      const versao = p.propostaEnviadaEm instanceof Date ? p.propostaEnviadaEm : new Date(String(p.propostaEnviadaEm));
      if (!(await aceitarPrecoClyon(pedidoId, versao))) {
        return NextResponse.json({ error: "O preço mudou entretanto: envie-o outra vez." }, { status: 409 });
      }
      await appendOrderHistory(pedidoId, {
        type: "note",
        by: por,
        message: `O cliente aceitou o preço da CLYON (dito à equipa, por telefone ou noutro canal) — registado por ${quem}.`,
      });
      // d130: com o parceiro reservado, a atribuição faz-se agora; num «falta o sim», segue como estava.
      const { depoisDoSimDoCliente } = await import("@/lib/sim-do-cliente-na-base");
      const depois = await depoisDoSimDoCliente(pedidoId, { quem, por, baseUrl: urlDeAccaoDoPedido(req.headers) });
      if (depois.frase) return NextResponse.json({ ok: true, feito: `#${pedidoId}: ${depois.frase}` });
      return NextResponse.json({ ok: true, feito: `#${pedidoId}: o cliente aceitou o preço — escolha quem o faz.` });
    }

    /*
     * «PEDIR O SIM DO CLIENTE» — d130 (o #652). Atribuído sem o sim: fica
     * «atribuído — falta o sim do cliente»; o valor vai pelo caminho de sempre
     * (o ecrã abre a proposta e marca-a enviada). Com o sim, a marca sai.
     */
    if (accao === "pedir_sim") {
      const p = (await getSimulatorOrderById(pedidoId)) as (Record<string, unknown> & { precoAceiteEm?: unknown }) | undefined;
      if (!p || p.valorFixoClyon == null) return NextResponse.json({ error: "Não é um Trabalho CLYON." }, { status: 404 });
      if (p.precoAceiteEm) return NextResponse.json({ error: "O cliente já aceitou este valor." }, { status: 409 });
      const dele = await quemTemOTrabalhoClyon(pedidoId);
      const comEle = dele.vivos.find((v) => v.eraDele);
      if (!comEle) return NextResponse.json({ error: "Ainda ninguém tem este trabalho — use «Atribuir directamente a…»." }, { status: 409 });
      const { gravarReserva } = await import("@/lib/sim-do-cliente-na-base");
      await gravarReserva({ pedidoId, tipo: "falta_o_sim", providerId: comEle.providerId, negociacaoId: comEle.negociacaoId, por });
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: HISTORICO_DO_SIM.simPedido(quem, comEle.profissional) });
      return NextResponse.json({ ok: true, feito: `#${pedidoId}: atribuído — falta o sim do cliente. Envie-lhe o valor.` });
    }

    // d130: o cliente não aceitou o valor — a reserva cai, e o parceiro reservado é avisado.
    if (accao === "reserva_recusada") {
      const { largarAReserva } = await import("@/lib/sim-do-cliente-na-base");
      const r = await largarAReserva(pedidoId, "recusou", { quem, por });
      if (!r.caiu) return NextResponse.json({ error: "Não há reserva neste trabalho." }, { status: 409 });
      return NextResponse.json({ ok: true, feito: `#${pedidoId}: ${r.frase ?? "a reserva caiu."}`, avisado: r.avisado });
    }

    // ── d164: a viatura da proposta por carga, escolhida no cartão ──
    if (accao === "viatura") {
      const v = viaturaDaChave(corpo.viatura);
      if (!v) return NextResponse.json({ error: "Viatura inválida." }, { status: 400 });
      const { gravarViaturaDaCarga } = await import("@/lib/db");
      await gravarViaturaDaCarga(pedidoId, v.chave);
      return NextResponse.json({ ok: true, feito: `#${pedidoId}: viatura da carga — ${legendaDaViatura(v)}.` });
    }

    if (accao === "proposta_aberta") {
      // d164: a proposta por carga grava a viatura que levou (a escolhida, ou a do valor).
      {
        const p = (await getSimulatorOrderById(pedidoId)) as unknown as Record<string, unknown> | undefined;
        const numero = (v: unknown) => (v == null || v === "" ? null : Number(v));
        if (p && p.valorFixoClyon != null && aViaturaAplicaSe(lerBase(p.baseDoPreco), (p.serviceType as string) ?? null)) {
          const preco = precoDaPropostaClyon({
            valorFixo: Number(p.valorFixoClyon),
            taxa: numero(p.taxaClyon),
            precoAoCliente: numero(p.precoClienteClyon),
          });
          const v = viaturaDaProposta(p.viaturaDaCarga, preco?.semIva ?? null);
          const { gravarViaturaDaCarga } = await import("@/lib/db");
          await gravarViaturaDaCarga(pedidoId, v.chave).catch(() => {});
        }
      }
      await marcarPropostaEnviada(pedidoId);
      // Na app de cliente aparece o preço com «Aceito este preço» (S7, S10).
      await avisarOClienteDoPedido(pedidoId, "preco_clyon");
      const resumo = `Proposta aberta no WhatsApp para enviar ao cliente, por ${quem}.`;
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
      return NextResponse.json({ ok: true, feito: `#${pedidoId}: proposta enviada — fica em «A aguardar cliente».` });
    }

    // ── Voltar a oferecer a quem recusou (19-10-2026, o «Voltar a mandar» da Mesa) ──
    if (accao === "reoferecer") {
      const alvo = corpo.negociacaoId == null ? null : Number(corpo.negociacaoId);
      if (alvo != null && (!Number.isInteger(alvo) || alvo <= 0)) {
        return NextResponse.json({ error: "Profissional inválido." }, { status: 400 });
      }
      {
        // d128: fora da zona não vai aos parceiros até a morada estar confirmada.
        const { recusaSeForaDaZona } = await import("@/lib/fora-da-zona-na-base");
        const fora = await recusaSeForaDaZona(pedidoId);
        if (fora) return NextResponse.json({ error: fora, foraDaZona: true }, { status: 409 });
      }
      const r = await voltarAOferecerTrabalhoClyon(pedidoId, alvo);
      /*
       * d137: a empresa foi tirada e não há outros a quem o trabalho tenha sido
       * oferecido — «a todos» é a todos os que o podem fazer, com o mesmo valor
       * fixo e a mesma taxa (a empresa tirada fica de fora, `distribuir-pedido.ts`).
       */
      if (!r.ok && r.porque === "ninguem" && alvo == null) {
        const { temEmpresaTirada } = await import("@/lib/tirar-a-empresa-na-base");
        if (await temEmpresaTirada(pedidoId)) {
          const pedido = await getSimulatorOrderById(pedidoId);
          const cru = pedido as unknown as Record<string, unknown> | undefined;
          const valorFixo = cru?.valorFixoClyon == null ? null : Number(cru.valorFixoClyon);
          const taxaDoPedido = cru?.taxaClyon == null ? null : Number(cru.taxaClyon);
          if (!pedido || valorFixo == null || taxaDoPedido == null) {
            return NextResponse.json({ error: "Este trabalho não tem valor fixo e taxa — use «Alterar valor ou taxa» primeiro." }, { status: 409 });
          }
          const base = lerBase(pedido.baseDoPreco);
          const d = await distribuirPedido(await paraADistribuicao(pedido, valorFixo, base, urlDeAccaoDoPedido(req.headers)), {
            oferta: { valor: valorFixo, modo: "distribuida", taxas: taxasDoTrabalhoClyon(taxaDoPedido), quando: pedido.dataAgendada ?? null },
          });
          const resumo =
            `Trabalho CLYON oferecido outra vez a todos os que o podem fazer, por ${quem}, com o mesmo valor (${euros(valorFixo)}${unidadeDaBase(base)}) — ` +
            `a empresa tirada fica de fora. ${resumoDaDistribuicao(d)}`;
          await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
          await registarSemFalhar({
            acontecimento: "pedido_distribuido",
            pedidoId,
            autorTipo: colab?.papel === "assistente" ? "assistente" : "clyon",
            autorNome: quem,
            valor: valorFixo,
            resumo,
          });
          return NextResponse.json({ ok: true, feito: resumo, avisados: d.receberam });
        }
      }
      if (!r.ok) {
        const porque = {
          nao_e_clyon: ["Esse pedido não é um Trabalho CLYON.", 404],
          arrumado: ["Este trabalho está cancelado ou arquivado — restaure-o primeiro.", 409],
          atribuido: ["Este trabalho já tem quem o faça. Para o mudar, use «Trocar profissional».", 409],
          ninguem: ["Não há a quem voltar a oferecer: só se volta a oferecer a quem recusou.", 409],
        } as const;
        const [texto, estado] = porque[r.porque];
        return NextResponse.json({ error: texto }, { status: estado });
      }
      const avisados = await avisarValorNovoDoTrabalhoClyon({
        pedidoId,
        valor: r.valor,
        taxa: r.taxa ?? 0,
        quem: r.avisar,
        motivo: "de_novo",
        baseUrl: urlDeAccaoDoPedido(req.headers),
      });
      const resumo =
        `Trabalho CLYON oferecido outra vez por ${quem} a ${r.avisar.map((q) => q.profissional).join(", ")}, ` +
        `com o mesmo valor (${euros(r.valor)}). ${avisados} de ${r.avisar.length} avisado${r.avisar.length === 1 ? "" : "s"} por WhatsApp.`;
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
      return NextResponse.json({ ok: true, feito: resumo, avisados });
    }

    // ── A nota da CLYON ao profissional (19-10-2026, como na Mesa) ───────────
    //
    // O cliente de um Trabalho CLYON fala com a CLYON e não tem link para dar
    // estrelas: sem esta nota, o profissional ficava sem nenhuma.
    if (accao === "avaliar") {
      // Só o administrador grava em nome do cliente, e diz como o cliente a deu (d6, 31-10-2026).
      if (colab?.papel !== "admin") return NextResponse.json({ error: SO_O_ADMINISTRADOR }, { status: 403 });
      const comoDisse = lerComoOClienteODisse(corpo.comoDisse);
      if (!comoDisse.ok) return NextResponse.json({ error: comoDisse.erro }, { status: 400 });
      const negociacaoId = Number(corpo.negociacaoId);
      const estrelas = Number(corpo.estrelas);
      if (!Number.isInteger(negociacaoId) || negociacaoId <= 0 || !Number.isInteger(estrelas) || estrelas < 1 || estrelas > 5) {
        return NextResponse.json({ error: "Escolha de 1 a 5 estrelas." }, { status: 400 });
      }
      const comentario =
        typeof corpo.comentario === "string" && corpo.comentario.trim() ? corpo.comentario.trim().slice(0, 600) : null;
      const antes = await quemTemOTrabalhoClyon(pedidoId);
      if (!antes.eClyon) return NextResponse.json({ error: "Esse pedido não é um Trabalho CLYON." }, { status: 404 });
      const gravou = await avaliarProfissional(negociacaoId, pedidoId, estrelas, comentario, {
        origem: "equipa",
        por: quem,
        comoDisse: comoDisse.texto,
      });
      if (!gravou) {
        return NextResponse.json(
          { error: "Não há nada para avaliar: ou o trabalho ainda não foi confirmado, ou já tem nota." },
          { status: 409 },
        );
      }
      const resumo =
        `CLYON (${quem}) avaliou o profissional com ${estrelas} ${estrelas === 1 ? "estrela" : "estrelas"} em nome do cliente` +
        (comentario ? ` — "${comentario}"` : "") +
        ` (como o cliente a deu: ${comoDisse.texto}).`;
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
      await registarSemFalhar({
        acontecimento: "avaliacao_feita",
        pedidoId,
        negociacaoId,
        // Só o administrador chega aqui (d6): a origem «equipa» fica na negociação.
        autorTipo: "clyon",
        autorNome: quem,
        resumo,
      });
      return NextResponse.json({ ok: true, feito: resumo });
    }

    /*
     * ── «Atribuir directamente a…» — 11-11-2026 (o #591) ──
     *
     * Um Trabalho CLYON que já existe (oferecido, à espera, ou sem ninguém)
     * fica com o profissional com quem já está combinado, sem ele ter de
     * aceitar. Ver `atribuir-directamente.ts`.
     */
    if (accao === "atribuir") {
      const providerId = Number(corpo.providerId);
      if (!Number.isInteger(providerId) || providerId <= 0) {
        return NextResponse.json({ error: "Escolha o profissional." }, { status: 400 });
      }
      {
        // d128: fora da zona não vai aos parceiros até a morada estar confirmada.
        const { recusaSeForaDaZona } = await import("@/lib/fora-da-zona-na-base");
        const fora = await recusaSeForaDaZona(pedidoId);
        if (fora) return NextResponse.json({ error: fora, foraDaZona: true }, { status: 409 });
      }
      /*
       * O SIM DO CLIENTE ANTES DE ATRIBUIR — d130 (o #652). Sem ele, não se
       * atribui sem escolher: «reservar» (o valor vai ao cliente e a
       * atribuição faz-se quando ele aceitar) ou «telefone» (o sim fica
       * registado com quem carregou, e atribui). Ver `sim-do-cliente.ts`.
       */
      const simDoCliente = lerSimDoCliente((corpo as { simDoCliente?: unknown }).simDoCliente);
      const semGuiaConfirmado = (corpo as { semGuiaConfirmado?: unknown }).semGuiaConfirmado === true;
      const doPedido = (await getSimulatorOrderById(pedidoId)) as unknown as Record<string, unknown> | undefined;
      if (doPedido && faltaOSimDoCliente(doPedido)) {
        if (!simDoCliente) return NextResponse.json(RECUSA_SEM_O_SIM_DO_CLIENTE, { status: 409 });
        if (simDoCliente === "reservar") {
          const reservou = await reservarOParceiro({ pedidoId, providerId, negociacaoId: null, quem, por, semGuiaConfirmado });
          return NextResponse.json(reservou.corpo, { status: reservou.estado });
        }
        const { registarOSimPorTelefone } = await import("@/lib/sim-do-cliente-na-base");
        if (!(await registarOSimPorTelefone(pedidoId, { quem, por }))) {
          return NextResponse.json({ error: "O sim do cliente não se gravou (o valor mudou entretanto?). Tente outra vez." }, { status: 409 });
        }
      }
      const r = await atribuirDirectamente({
        pedidoId,
        providerId,
        quem,
        por,
        baseUrl: urlDeAccaoDoPedido(req.headers),
        semGuiaConfirmado: (corpo as { semGuiaConfirmado?: unknown }).semGuiaConfirmado === true,
      });
      if (!r.ok) return NextResponse.json({ error: r.erro, guiaPorVerificar: r.guiaPorVerificar, pedeConfirmacaoDaGuia: r.pedeConfirmacaoDaGuia }, { status: r.estado });
      // Uma reserva de antes (de outro parceiro) deixa de valer: o trabalho já tem quem o faça.
      const { tirarReservaSemAvisar } = await import("@/lib/sim-do-cliente-na-base");
      await tirarReservaSemAvisar(pedidoId).catch(() => null);
      return NextResponse.json({ ok: true, feito: r.feito, avisado: r.avisado });
    }

    // ── O valor e a taxa ─────────────────────────────────────────────────────
    if (accao === "valor") {
      const valor = lerValorFixo(corpo.valor);
      if (!valor.ok) return NextResponse.json({ error: valor.erro }, { status: 400 });
      const taxa = lerTaxaDoTrabalho(corpo.taxa);
      if (!taxa.ok) return NextResponse.json({ error: taxa.erro }, { status: 400 });
      // Abaixo do escalão, só com o motivo escrito (25-10-2026, d18).
      const motivoDaTaxa = lerMotivoDaTaxa(valor.valor, taxa.taxa, corpo.motivoTaxa);
      if (!motivoDaTaxa.ok) return NextResponse.json({ error: motivoDaTaxa.erro }, { status: 400 });

      const base = baseValida(corpo.base) ? corpo.base : null;
      const r = await mudarValorDoTrabalhoClyon(pedidoId, valor.valor, taxa.taxa, base, motivoDaTaxa.motivo);
      const soOMotivo = r.ok && r.soOMotivo === true;
      /*
       * SÓ O MOTIVO (d18): o valor, a taxa e a unidade ficaram — a proposta do
       * cliente continua certa e ninguém volta a ter de aceitar.
       */
      if (soOMotivo) {
        const resumo = `Motivo da taxa escrito por ${quem}: «${motivoDaTaxa.motivo}». O valor e a taxa ficaram como estavam.`;
        await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
        return NextResponse.json({
          ok: true,
          feito: "Motivo guardado. O valor e a taxa ficaram como estavam — ninguém foi incomodado.",
          avisar: 0,
          avisados: 0,
        });
      }
      if (!r.ok) {
        const porque = {
          nao_e_clyon: ["Esse pedido não é um Trabalho CLYON.", 404],
          arrumado: ["Este trabalho está cancelado ou arquivado — já não se muda o valor.", 409],
          ja_feito: ["Este trabalho já foi feito — o valor já não se muda aqui.", 409],
          igual: ["O valor, a taxa e a unidade são os mesmos — não mudou nada, e ninguém foi incomodado.", 400],
          ja_pago: [
            "O cliente já pagou este trabalho (ou o profissional já recebeu): o valor já não se muda aqui, para o pagamento não ficar diferente do trabalho. Acerte a diferença nos Pagamentos.",
            409,
          ],
        } as const;
        const [texto, estado] = porque[r.porque];
        return NextResponse.json({ error: texto }, { status: estado });
      }

      /*
       * SÓ DEPOIS DE A MUDANÇA SER ACEITE — 10-11-2026 (d26). Estava antes da
       * recusa aí em cima: um valor igual, ou um trabalho já feito ou
       * arrumado, apagava a proposta enviada (e o «Aceito este preço» do
       * cliente) e dizia-lhe «o preço mudou» sem nada ter mudado.
       *
       * O cliente tem uma proposta com o valor antigo: volta a ser preciso enviá-la.
       * S19 (BO16): e, se já a tinha, fica a saber que o preço mudou.
       */
      const tinhaOPreco = Boolean(((await getSimulatorOrderById(pedidoId)) as { propostaEnviadaEm?: unknown } | undefined)?.propostaEnviadaEm);
      await limparPropostaEnviada(pedidoId);
      if (tinhaOPreco) await avisarCliente(pedidoId, "preco_mudou");

      const ganhos = quantoOProfissionalRecebe(valor.valor, taxasDoTrabalhoClyon(taxa.taxa));
      /*
       * JÁ ATRIBUÍDO, FICA COM ELE — 11-11-2026 (o #505). Só ele é avisado, e
       * de que o valor mudou: não tem nada para aceitar.
       */
      const mantem = r.mantem ?? null;
      const avisados = await avisarValorNovoDoTrabalhoClyon({
        pedidoId,
        valor: valor.valor,
        taxa: taxa.taxa,
        quem: r.avisar,
        motivo: mantem ? "valor_mantido" : "valor_novo",
        baseUrl: urlDeAccaoDoPedido(req.headers),
      });
      if (mantem) {
        await avisarProfissional(mantem.providerId, "valor_corrigido", { pedidoId, negociacaoId: mantem.negociacaoId });
      }
      const baseDepois = base ?? r.antes.base;
      const antes =
        `${euros(r.antes.valor)}${unidadeDaBase(r.antes.base)}${r.antes.taxa != null ? ` a ${Math.round(r.antes.taxa * 100)} %` : " (antigo, sem taxa)"}`;
      const depois = `${euros(valor.valor)}${unidadeDaBase(baseDepois)} a ${Math.round(taxa.taxa * 100)} % — ganhos estimados ${euros(ganhos)}`;
      const dele = r.avisar.find((q) => q.eraDele);
      const resumo =
        `Valor do Trabalho CLYON mudado por ${quem}: de ${antes} para ${depois}. ` +
        (mantem
          ? `Continua com ${mantem.profissional || "quem o tinha"}, sem voltar a aceitar e sem redistribuir; só ele foi avisado (${avisados === 1 ? "WhatsApp enviado" : "o WhatsApp não saiu"}, e a notificação no telemóvel). `
          : r.avisar.length === 0
          ? "Ninguém o tinha por responder."
          : (dele
              ? `${dele.profissional} já o tinha: fica com ele se aceitar o valor novo. `
              : "Quem o tinha aceite volta a ter de aceitar. ") +
            `${avisados} de ${r.avisar.length} avisado${r.avisar.length === 1 ? "" : "s"} por WhatsApp.`) +
        fraseDoMotivoDaTaxa(valor.valor, taxa.taxa, motivoDaTaxa.motivo);
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
      await registarSemFalhar({
        acontecimento: "valor_corrigido",
        pedidoId,
        autorTipo: colab?.papel === "assistente" ? "assistente" : "clyon",
        autorNome: quem,
        valor: valor.valor,
        valorProfissional: ganhos,
        resumo,
        detalhe: {
          antes: r.antes,
          depois: { valor: valor.valor, taxa: taxa.taxa, motivoDaTaxa: motivoDaTaxa.motivo },
          avisados: r.avisar,
        },
      });
      return NextResponse.json({ ok: true, feito: resumo, ganhos, avisar: r.avisar.length, avisados, mantemCom: mantem?.profissional ?? null });
    }

    // ── Cancelar ─────────────────────────────────────────────────────────────
    if (accao === "cancelar") {
      const antes = await quemTemOTrabalhoClyon(pedidoId);
      if (!antes.eClyon) return NextResponse.json({ error: "Esse pedido não é um Trabalho CLYON." }, { status: 404 });
      if (antes.jaFeito) {
        return NextResponse.json({ error: "Este trabalho já foi feito — não se cancela aqui." }, { status: 409 });
      }
      // d54 (16-11-2026): a escolha do motivo é obrigatória.
      const motivoDoFecho = exigirMotivoDoFecho(corpo);
      if (!motivoDoFecho.ok) return NextResponse.json({ error: motivoDoFecho.erro, precisaDeMotivo: true }, { status: 422 });
      // O motivo, como no «Cancelar pedido» da Mesa (19-10-2026): fica no histórico e vai no aviso.
      const motivo = typeof corpo.motivo === "string" ? corpo.motivo.trim().slice(0, 300) : "";
      const pedido = await getSimulatorOrderById(pedidoId);
      // d203: o cliente e o contratado são avisados pela função única (`avisarTodosDoCancelamento`).
      const r = await cancelarPedido(pedidoId, {
        motivo: motivoAoProfissional(motivo, motivoDoFecho.motivo),
        porQuem: "clyon",
        chaveDoMotivo: motivoDoFecho.motivo,
      });
      if (!r) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
      const avisados = await avisarCancelamentoDoTrabalhoClyon({
        pedidoId,
        servico: pedido?.serviceType ?? null,
        localidade: pedido?.city ?? null,
        motivo: motivo || null,
        quem: antes.vivos,
      });
      const resumo =
        `Trabalho CLYON cancelado por ${quem}${motivo ? ` — motivo: ${motivo}` : ""}. ` +
        (antes.vivos.length === 0
          ? "Não estava com ninguém."
          : `Estava com ${antes.vivos.map((q) => q.profissional).join(", ")} — ` +
            `${avisados} avisado${avisados === 1 ? "" : "s"} por WhatsApp.`);
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
      await gravarMotivoDoFecho(pedidoId, motivoDoFecho.motivo, motivoDoFecho.quantoQueriaPagar, por).catch(() => {});
      await registarSemFalhar({
        acontecimento: "pedido_cancelado",
        pedidoId,
        autorTipo: colab?.papel === "assistente" ? "assistente" : "clyon",
        autorNome: quem,
        resumo,
      });
      return NextResponse.json({ ok: true, feito: resumo, avisados });
    }

    // ── Passar a negociação (20-10-2026, fase 4) ─────────────────────────────
    //
    // Ninguém aceitou o valor fixo: a oferta sai e o pedido deixa de ser um
    // Trabalho CLYON. O envio como negociação é o de sempre (o «Negociação» do
    // «Orçamentos novos», pela rota de promover), que o ecrã chama a seguir.
    if (accao === "para_negociacao") {
      const m = await prepararAMudancaDeTipo(pedidoId, "negociacao");
      if (!m.ok) {
        const [texto, estado] = PORQUE_NAO_MUDA_DE_TIPO[m.porque];
        return NextResponse.json({ error: texto }, { status: estado });
      }
      const resumo =
        `Passou de Trabalho CLYON de valor fixo a negociação, por ${quem}.` +
        (m.tinham.length > 0 ? ` A oferta saiu de ${m.tinham.join(", ")}.` : "");
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
      return NextResponse.json({ ok: true, feito: resumo });
    }

    // ── Arquivar (19-10-2026, o «Arquivar» em lote da Mesa) ─────────────────
    //
    // Tira da lista sem apagar, e restaura-se. Ainda por fazer, sai dos
    // profissionais (`updateSimulatorOrder` encerra as negociações vivas) e
    // quem o tinha é avisado — arquivar tira-lho do painel. O que já foi
    // feito fica (`pedido-arrumado.ts`), e por isso ninguém é avisado. O
    // operador não se mexe: a comissão dele não depende de onde está.
    if (accao === "arquivar") {
      // d54 (16-11-2026): a escolha do motivo é obrigatória.
      const motivoDoFecho = exigirMotivoDoFecho(corpo);
      if (!motivoDoFecho.ok) return NextResponse.json({ error: motivoDoFecho.erro, precisaDeMotivo: true }, { status: 422 });
      const pedido = await getSimulatorOrderById(pedidoId);
      if (!pedido) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
      if (pedido.valorFixoClyon == null) {
        return NextResponse.json({ error: "Esse pedido não é um Trabalho CLYON." }, { status: 404 });
      }
      // `OrderStatus` não tem o «arquivado» (vem do «Arquivar» da Mesa), daí o String.
      if (String(pedido.status) === "arquivado") {
        return NextResponse.json({ error: "Este trabalho já está arquivado." }, { status: 409 });
      }
      // Feito e por confirmar: arquivado, o dinheiro dele ficava sem ninguém a ver.
      const negs = await negociacoesDoPedido(pedidoId);
      if (negs.some((n) => n.estado === "acordada" && n.execucaoEnviadaEm && !n.confirmadoEm)) {
        return NextResponse.json(
          { error: "O profissional já o deu por feito — confirme-o primeiro, e arquive-o depois." },
          { status: 409 },
        );
      }
      const antes = await quemTemOTrabalhoClyon(pedidoId);
      // Num cancelado já ninguém o tem; num feito, fica com quem o fez.
      const avisar = pedidoArrumado(pedido.status) || antes.jaFeito ? [] : antes.vivos;
      await updateSimulatorOrder(pedidoId, { status: "arquivado" }, { motivo: motivoAoProfissional(corpo.motivo, motivoDoFecho.motivo) });
      const avisados = await avisarCancelamentoDoTrabalhoClyon({
        pedidoId,
        servico: pedido.serviceType ?? null,
        localidade: pedido.city ?? null,
        quem: avisar,
      });
      const resumo =
        `Trabalho CLYON arquivado por ${quem}. ` +
        (avisar.length === 0
          ? "Não estava com nenhum profissional por fazer."
          : `Estava com ${avisar.map((q) => q.profissional).join(", ")} — ` +
            `${avisados} avisado${avisados === 1 ? "" : "s"} por WhatsApp.`);
      await appendOrderHistory(pedidoId, { type: "archived", by: por, message: resumo });
      await gravarMotivoDoFecho(pedidoId, motivoDoFecho.motivo, motivoDoFecho.quantoQueriaPagar, por).catch(() => {});
      return NextResponse.json({ ok: true, feito: resumo, avisados });
    }

    // ── Restaurar ────────────────────────────────────────────────────────────
    if (accao === "restaurar") {
      const pedido = await getSimulatorOrderById(pedidoId);
      if (!pedido) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
      if (pedido.valorFixoClyon == null) {
        return NextResponse.json({ error: "Esse pedido não é um Trabalho CLYON." }, { status: 404 });
      }
      if (!pedidoArrumado(pedido.status)) {
        return NextResponse.json({ error: "Este trabalho não está cancelado." }, { status: 409 });
      }
      const r = await restaurarPedidoArrumado(pedidoId);
      if (!r.ok) {
        return r.porque === "nao_existe"
          ? NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 })
          : NextResponse.json({ error: "Este trabalho não está cancelado." }, { status: 409 });
      }

      /*
       * SEM AVISAR NINGUÉM — decisão do dono, 16-10-2026. Quem soube do
       * cancelamento não sabe que voltou: o resumo diz quem o tem, para se
       * lhe dizer à mão.
       */
      const agora = await quemTemOTrabalhoClyon(pedidoId);
      const dele = agora.vivos.find((q) => q.eraDele);
      const resumo =
        `Trabalho CLYON restaurado por ${quem}, sem avisar ninguém. ` +
        (agora.vivos.length === 0
          ? "Não estava com nenhum profissional."
          : dele
            ? `Voltou a ${dele.profissional}, que o tinha — se ele soube do cancelamento, diga-lhe que voltou.`
            : `Voltou a ${agora.vivos.length} ${agora.vivos.length === 1 ? "profissional" : "profissionais"}, como estava.`) +
        (r.reconstruido && agora.vivos.length > 0
          ? " O estado de cada negociação foi deduzido das propostas — o cancelamento era anterior a ficar guardado."
          : "");
      await appendOrderHistory(pedidoId, { type: "note", by: por, message: resumo });
      await registarSemFalhar({
        acontecimento: "pedido_reaberto",
        pedidoId,
        autorTipo: colab?.papel === "assistente" ? "assistente" : "clyon",
        autorNome: quem,
        estadoAntes: r.estadoAntes,
        estadoDepois: r.statusDeVolta,
        resumo: resumo.slice(0, 500),
      });
      return NextResponse.json({ ok: true, feito: resumo });
    }

    // ── O preço ao cliente de um trabalho antigo ─────────────────────────────
    if (accao === "preco") {
      const lido = lerPrecoAoCliente(corpo.precoAoCliente);
      if (!lido.ok) return NextResponse.json({ error: lido.erro }, { status: 400 });
      // S19 (BO16): se o cliente já tinha o preço, fica a saber que mudou.
      const tinhaOPreco = Boolean(((await getSimulatorOrderById(pedidoId)) as { propostaEnviadaEm?: unknown } | undefined)?.propostaEnviadaEm);
      const r = await definirPrecoAoClienteClyon(pedidoId, lido.valor);
      if (!r) return NextResponse.json({ error: "Esse pedido não é um Trabalho CLYON." }, { status: 404 });
      // Só depois de o preço ficar gravado (10-11-2026, d26): recusado, nem se
      // apaga a proposta enviada nem se avisa o cliente.
      await limparPropostaEnviada(pedidoId);
      if (tinhaOPreco) await avisarCliente(pedidoId, "preco_mudou");
      await appendOrderHistory(pedidoId, {
        type: "note",
        by: por,
        message:
          r.antes == null
            ? `Preço ao cliente escrito por ${quem}: ${euros(lido.valor)} sem IVA.`
            : `Preço ao cliente mudado por ${quem}: de ${euros(r.antes)} para ${euros(lido.valor)} sem IVA.`,
      });
      return NextResponse.json({ ok: true, precoAoCliente: lido.valor });
    }

    return NextResponse.json({ error: "Nada para mudar." }, { status: 400 });
  } catch (e) {
    console.error("[admin/trabalhos-clyon PATCH]", e);
    return NextResponse.json({ error: "Não foi possível guardar." }, { status: 500 });
  }
}

/**
 * RESERVAR O PARCEIRO ATÉ AO SIM DO CLIENTE — d130 (26-11-2026). O trabalho
 * ainda não fica com ele: a linha da reserva guarda quem, e o «Aceito este
 * preço» (app, Vitória, ou dito à equipa) faz a atribuição sozinha
 * (`depoisDoSimDoCliente`). A guia vê-se agora, como ao atribuir.
 */
async function reservarOParceiro(a: {
  pedidoId: number;
  providerId: number;
  negociacaoId: number | null;
  quem: string;
  por: { id: number; nome: string; role: string } | null;
  semGuiaConfirmado: boolean;
}): Promise<{ estado: number; corpo: Record<string, unknown> }> {
  const { guiaImpedeOProfissional } = await import("@/lib/guia-na-base");
  const { RECUSA_SEM_A_CONFIRMACAO_DA_GUIA } = await import("@/lib/guia-no-backoffice");
  if ((await guiaImpedeOProfissional(a.pedidoId, a.providerId)) && !a.semGuiaConfirmado) {
    return { estado: 409, corpo: { ...RECUSA_SEM_A_CONFIRMACAO_DA_GUIA, guiaPorVerificar: true, pedeConfirmacaoDaGuia: true } };
  }
  const antes = await quemTemOTrabalhoClyon(a.pedidoId);
  if (!antes.eClyon) return { estado: 404, corpo: { error: "Esse pedido não é um Trabalho CLYON." } };
  if (antes.jaFeito) return { estado: 409, corpo: { error: "Este trabalho já foi feito — já não se atribui." } };
  const comAlguem = antes.vivos.find((v) => v.eraDele);
  if (comAlguem) {
    return { estado: 409, corpo: { error: `Este trabalho já está com ${comAlguem.profissional} — para o mudar, use a troca no cartão.` } };
  }
  const pedido = (await getSimulatorOrderById(a.pedidoId)) as { status?: string | null } | undefined;
  if (pedidoArrumado(pedido?.status ?? null)) {
    return { estado: 409, corpo: { error: "Este trabalho está cancelado ou arquivado — restaure-o primeiro." } };
  }
  const { gravarReserva, reservaDoPedido } = await import("@/lib/sim-do-cliente-na-base");
  const antiga = await reservaDoPedido(a.pedidoId);
  await gravarReserva({
    pedidoId: a.pedidoId,
    tipo: "reserva",
    providerId: a.providerId,
    negociacaoId: a.negociacaoId,
    por: a.por,
    semGuiaConfirmado: a.semGuiaConfirmado,
  });
  const agora = await reservaDoPedido(a.pedidoId);
  const nome = agora?.profissional || `o parceiro #${a.providerId}`;
  if (antiga && antiga.providerId !== a.providerId) {
    await appendOrderHistory(a.pedidoId, { type: "note", by: a.por, message: HISTORICO_DO_SIM.substituida(antiga.profissional, a.quem) });
  }
  await appendOrderHistory(a.pedidoId, { type: "note", by: a.por, message: HISTORICO_DO_SIM.reservado(a.quem, nome) });
  return {
    estado: 200,
    corpo: { ok: true, reservado: true, profissional: nome, feito: `#${a.pedidoId}: ${nome} reservado — à espera do sim do cliente.` },
  };
}
