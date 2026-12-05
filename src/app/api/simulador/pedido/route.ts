import { NextRequest, NextResponse, after } from "next/server";
import { lerForma } from "@/lib/forma-de-pagamento";
import { emailDoCliente, limitarPorContaDoCliente, sessaoDoCliente } from "@/lib/cliente-auth";
import {
  createSimulatorOrder,
  getSimulatorOrderById,
  appendOrderHistory,
  anexarFotosPendentesAoPedido,
  calculateOrderPriority,
  taxasActuais,
} from "@/lib/db";
import { modeloDeHoje } from "@/lib/iva-incluido";
import { valoresDoQueOClienteEscreveu } from "@/lib/orcamento-do-cliente";
import { descricaoSemContactos } from "@/lib/filtro-de-contactos";
import type { InsertSimulatorOrder } from "../../../../../drizzle/schema";
import {
  ENTRE_PARA_ENVIAR,
  ORIGEM_DA_APP_DE_CLIENTE,
  lerDataPreferida,
  lerHoraPreferida,
  instanteDoDiaEHora,
  HORA_SEM_DIA,
  lerRascunhosAntes,
  urgenciaDoDia,
} from "@/lib/pedido-da-app-de-cliente";
import { notifyNewOrder } from "@/lib/whatsapp";
import { seguirOPedidoNovo } from "@/lib/seguir-o-pedido-novo";
import { avisarQueRecebemosOPedido } from "@/lib/recebemos-o-pedido-na-base";
import { SITE_URL } from "@/lib/seo-data";
import { limitarRotaPublica } from "@/lib/limite-rota-publica";
import { calculateFastEstimate, camposDoPedidoParaOMotor } from "@/lib/pricing-helper";
import { kmParaOrcamento } from "@/lib/distancia-estimada";
import { nifDaFactura, validarValorDesejado } from "@/lib/pedido-valores";
import { gerarTokenDeAcesso, linkDoPedido } from "@/lib/pedido-acesso";
import { limitarCorpoDoPedido } from "@/lib/limites-do-pedido";
import { enviarLinkDoPedido } from "@/lib/email-pedido";

import { valorDeArranque as valorDeArranqueCalculado } from "@/lib/valor-de-arranque";
import { MARCA_DA_DESMONTAGEM_SO_PELA_TABELA, valorDePartidaPorHora } from "@/lib/tabela-das-mudancas";
import { urlDeAccaoDoPedido } from "@/lib/url-do-site";
import { moradaCompleta } from "@/lib/morada";
import { problemaDoTelefone } from "@/lib/telefone-do-cliente";
import { lerSegundoContacto } from "@/lib/segundo-contacto";
import { completarContaComOPedido, guardarDadosDoCliente } from "@/lib/conta-server";
import { urlDoNossoBlob } from "@/lib/url-externo-seguro";
import { camposDaCategoriaParaGravar, comAsLinhasDaCategoria } from "@/lib/pedido-por-categoria";
import { enviarAosEscolhidos, linhaDoEnvioFalhado, prepararEscolhaDaMudanca } from "@/lib/mudanca-com-parceiros-escolhidos";
import { passosDaMudancaComEscolha } from "@/lib/textos-do-pedido";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { novoModeloEmVigor } from "@/lib/novo-modelo";
import { origemParaGravar } from "@/lib/origem-para-gravar";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  // Rota aberta por necessidade — quem preenche o simulador ainda não tem
  // conta. Mas cada chamada grava uma linha completa na base e dispara email
  // e WhatsApp para a equipa: sem travão, qualquer pessoa enche o backoffice
  // de pedidos falsos e gasta a quota de notificações. Dez por IP a cada
  // cinco minutos é muito mais do que alguém precisa para pedir orçamento.
  const limite = await limitarRotaPublica(req, "simulador-pedido", 10, 300);
  if (limite.erro) return limite.erro;
  // E por conta, para quem pede com sessão — o site ou a app de cliente (Segurança, 28-10-2026).
  const porConta = await limitarPorContaDoCliente(req, "simulador-pedido-conta", 10, 300);
  if (porConta.erro) return porConta.erro;

  try {
    // A `estimate` que o browser manda já não se lê (d22, 10-11-2026): ver «O motor de preços», abaixo.
    const { order, chatHistory } = await req.json();
    // Tetos de tamanho (d8, 23-11-2026): descrição e anexos cortados no próprio pedido; o histórico à parte.
    const historico = order ? limitarCorpoDoPedido(order, chatHistory).chatHistory : chatHistory;
    if (!order) {
      return NextResponse.json({ error: "Pedido em falta." }, { status: 400 });
    }

    /*
     * O TELEFONE TEM DE SER UM TELEFONE.
     *
     * Qualquer texto passava e era gravado tal como vinha. Para quem não deixa
     * email, é o único caminho até ele — um número que não existe é um cliente
     * à espera de propostas que nunca lhe chegam. A regra (portugueses e de
     * fora) está em telefone-do-cliente.ts.
     *
     * Só as portas públicas passam por aqui (simulador, contactos). O
     * backoffice e a ponte do WhatsApp gravam por rotas próprias.
     */
    const erroDoTelefone = problemaDoTelefone(order.receiver?.phone);
    if (erroDoTelefone) {
      return NextResponse.json(
        { ok: false, error: erroDoTelefone, campo: "telefone" },
        { status: 400 },
      );
    }

    /*
     * O SEGUNDO CONTACTO — d211 (04-12-2026). Opcional: os dois ou nenhum, e o
     * telefone pela mesma regra do principal. Sai do `order` antes de este ir
     * para o rawOrderJson: vive só nas suas colunas, que a anonimização limpa.
     */
    const segundo = lerSegundoContacto(order.segundoContacto?.name, order.segundoContacto?.phone, "publica");
    if (!segundo.ok) {
      return NextResponse.json({ ok: false, error: segundo.erro, campo: segundo.campo }, { status: 400 });
    }
    delete order.segundoContacto;

    /*
     * O PEDIDO DA APP DE CLIENTE — o resto da R3 (S5, 28-10-2026). Ver
     * `pedido-da-app-de-cliente.ts`. Pela app não há «hoje» (o simulador do
     * site continua como está, decisão do dono de 25-10-2026); o dia escolhido
     * é de amanhã em diante, em Lisboa, e vai para a Mesa como a data pedida
     * (`dataAgendada`); os rascunhos de antes são só um número para a medida.
     * A origem fica no `rawOrderJson`, como a de qualquer pedido.
     */
    /*
     * PELA APP, SÓ COM CONTA — 29-10-2026 (S14, especificação v3). A app abre
     * sem conta e o rascunho fica no telemóvel; para ENVIAR, entra-se (Google
     * ou link por email), e o email do pedido é o da sessão. O simulador do
     * site continua a enviar sem conta.
     */
    if (order.origemPedido === ORIGEM_DA_APP_DE_CLIENTE && !(await emailDoCliente(req))) {
      return NextResponse.json({ ok: false, error: ENTRE_PARA_ENVIAR }, { status: 401 });
    }
    // «Hoje» pela app vai como no simulador: pedido urgente, sem prometer o dia (d8, 31-10-2026).
    const dataPreferida = lerDataPreferida(order.dataPreferida);
    if (!dataPreferida.ok) {
      return NextResponse.json({ ok: false, error: dataPreferida.erro, campo: "dataPreferida" }, { status: 400 });
    }
    if (dataPreferida.dia && !order.urgency) order.urgency = urgenciaDoDia(dataPreferida.dia);
    // A hora escolhida no calendário (02-11-2026): só com o dia, 08:00–20:00 de 30 em 30 min, Lisboa.
    const horaPreferida = lerHoraPreferida(order.horaPreferida);
    if (!horaPreferida.ok) {
      return NextResponse.json({ ok: false, error: horaPreferida.erro, campo: "horaPreferida" }, { status: 400 });
    }
    if (horaPreferida.hora && !dataPreferida.dia) {
      return NextResponse.json({ ok: false, error: HORA_SEM_DIA, campo: "horaPreferida" }, { status: 400 });
    }
    // A origem da visita, com o gclid quando o browser o mandou (só com consentimento de marketing) — d8, 12-11-2026.
    const origemLimpa = origemParaGravar(order.origemDaVisita);
    if (origemLimpa) order.origemDaVisita = origemLimpa;
    else delete order.origemDaVisita;
    const rascunhosAntes = lerRascunhosAntes(order.rascunhosAntes);
    if (rascunhosAntes == null) delete order.rascunhosAntes;
    else order.rascunhosAntes = rascunhosAntes;

    /*
     * AS RESPOSTAS DE CADA CATEGORIA — 03-11-2026 (decisão d1). A app pergunta
     * o que cada serviço precisa (`simulador-por-categoria.ts`): os sacos ou os
     * big bags do entulho, o volume a granel pela grelha, a tipologia do
     * esvaziamento, o trabalho e os materiais da manutenção. Viram os campos
     * que a Mesa e os profissionais já lêem (os big bags e os m³ em sacos, pelas
     * regras da casa) e uma linha na descrição — sem escrever por cima do que já
     * veio. Ver `pedido-por-categoria.ts`.
     */
    Object.assign(order, camposDaCategoriaParaGravar(order));
    order.description = comAsLinhasDaCategoria(order.description, order) || order.description;

    /*
     * O ACESSO DIFÍCIL JÁ NÃO É DESMONTAGEM — 26-11-2026 (d132b). Cada mudança
     * nova leva a marca: o acesso difícil e a desmontagem não somam horas (a
     * desmontagem é o extra pela tabela da montagem, `desmontarPecas`), aqui, na
     * lista dos parceiros, nas horas previstas e no motor. Os pedidos antigos,
     * sem a marca, ficam como estavam.
     */
    if (order.serviceType === "mudanca") order[MARCA_DA_DESMONTAGEM_SO_PELA_TABELA] = true;

    /*
     * A MUDANÇA COM OS PARCEIROS ESCOLHIDOS PELO CLIENTE — 10-11-2026 (fase 2).
     * `parceirosEscolhidos` são os ids opacos da lista (`POST
     * /api/mudancas/parceiros`) e `pessoas` a equipa (2 ou 3). A lista refaz-se
     * AQUI, e cada id tem de lá estar: um id que não seja de um parceiro
     * elegível e com tarifa activa recusa o pedido antes de se gravar. Sem
     * escolha, ou com o interruptor das Configs desligado, é o caminho de
     * sempre (a Mesa). Ver mudanca-com-parceiros-escolhidos.ts.
     */
    const daMudanca = await prepararEscolhaDaMudanca(order);
    if (daMudanca.caminho === "recusado") {
      return NextResponse.json(
        { ok: false, error: daMudanca.erro, campo: daMudanca.campo, ...(daMudanca.precoMudou ? { precoMudou: true } : {}) },
        { status: 400 },
      );
    }
    const escolhaDaMudanca = daMudanca.caminho === "escolhidos" ? daMudanca.escolha : null;
    // Os ids opacos não ficam no formulário guardado: a escolha conferida grava-se à parte.
    if (!escolhaDaMudanca) {
      delete order.parceirosEscolhidos;
      delete order.procurarMaisParceiros;
    }

    // ── Ligação à conta do cliente ────────────────────────────────────────────
    // Se existir uma sessão de cliente autenticada, o pedido fica SEMPRE ligado
    // ao email dessa conta (normalizado), garantindo que aparece em "Os meus
    // pedidos". Caso contrário, usamos o email indicado no formulário.
    // O email do formulário fica sempre preservado dentro de rawOrderJson.
    const session = await sessaoDoCliente(req);
    const sessionEmail = session?.user?.email?.trim().toLowerCase() ?? null;
    const formEmail = order.receiver?.email?.trim().toLowerCase() ?? null;
    const contactEmail = sessionEmail ?? formEmail;

    // ── O motor de preços, para TODOS os pedidos ──────────────────────────────
    //
    // Esta rota é a porta comum: o simulador entra por aqui, e também o
    // formulário de contactos e o "quero contratar". Só que o simulador
    // calcula a estimativa no browser ANTES de gravar e manda-a no corpo; os
    // formulários não mandam nada.
    //
    // Resultado: um pedido de contactos chegava ao painel com preço zero,
    // sem análise e com o botão de recalcular sem nada para recalcular — e
    // alguém tinha de o orçamentar de cabeça. Foi o que aconteceu ao #188.
    //
    // Agora, se não vier estimativa, calcula-se aqui. Nunca por cima da que
    // vem do simulador: essa passou pelas fotos e pela distância medida, e é
    // melhor do que qualquer coisa que se faça a partir de texto.
    //
    // A origem do pedido não é tocada — continua a ser gravada tal como veio,
    // e é o que distingue "Contactos" de "Simulador" no painel.
    /*
     * E O SERVIDOR CALCULA SEMPRE — 10-11-2026 (d22). A estimativa que o
     * browser mandava ficava gravada tal como vinha: era o valor de partida
     * que o profissional via, e qualquer pessoa podia mandar o número que
     * quisesse a esta rota pública. E mesmo sem ninguém a mexer, era a conta do
     * modelo, não a da grelha publicada. Agora o motor corre aqui para todos os
     * pedidos, com a grelha (`calculateFastEstimate`), e o corpo do pedido não
     * manda no preço.
     */
    let estimativa: Awaited<ReturnType<typeof calculateFastEstimate>> | null = null;
    let estimativaDoServidor = false;
    /*
     * Recalcular também quando a estimativa do browser veio sem distância.
     *
     * O #199 chegou com "combustível estimado a 0 €": a pesquisa devolveu
     * "Lisboa, Portugal" sem coordenadas, o browser não tinha distância para
     * dar, e o preço caiu no mínimo de zona — como se o trabalho fosse ao lado
     * da base. Lisboa são trinta e cinco quilómetros e uma ponte.
     *
     * Aqui há sempre uma resposta: código postal, nome da cidade, ou o valor
     * por omissão. Nenhuma é a medição real, e todas são melhores do que zero.
     */
    {
      try {
        const morada =
          moradaCompleta(order.address ?? {}) ||
          (typeof order.address === "string" ? order.address : null);
        const { km, origem: origemKm } = kmParaOrcamento({
          distanciaMedidaKm: order.distanceFromBase?.distanceKm ?? null,
          codigoPostal: order.address?.postalCode ?? order.postalCode ?? null,
          morada,
          cidade: order.city ?? null,
        });

        const calculada = await calculateFastEstimate({
          serviceType: order.serviceType ?? "outro",
          description: order.description ?? "",
          floor: order.floor || undefined,
          hasElevator: order.hasElevator,
          parkingDistance: order.parkingDistance,
          urgency: order.urgency,
          distanceFromBase: { distanceKm: km },
          // A mudança à hora (13-10-2026): a tipologia, o percurso e os acessos
          // das duas pontas — sem eles a estimativa ficava sempre no mínimo.
          tipologia: (order as { tipologia?: string }).tipologia,
          movingDistance: (order as { movingDistance?: { distanceKm?: number } }).movingDistance,
          originAccess: (order as { originAccess?: unknown }).originAccess,
          destinationAccess: (order as { destinationAccess?: unknown }).destinationAccess,
          /*
           * O entulho, as peças, o volume e a desmontagem (03-11-2026, d4 e d6 v2).
           * O motor ficava sem eles — «quantidade de sacos de entulho» em falta e 96 €
           * num pedido de 50 sacos, quando a app mostrava 200–240 € + IVA. Vão os
           * campos gravados (`camposDaCategoriaParaGravar`, lá em cima) e as
           * respostas da R7, para o motor ler o pedido como a R12 o lê — a lista
           * é `CAMPOS_DO_PEDIDO_PARA_O_MOTOR` (o teste de contrato usa a mesma).
           */
          ...camposDoPedidoParaOMotor(order),
        } as Parameters<typeof calculateFastEstimate>[0]);

        estimativa = {
          ...calculada,
          internalNotes: [
            ...(calculada.internalNotes ?? []),
            // Quem abrir isto tem de saber com o que está a lidar: um número
            // tirado de texto não vale o mesmo que um tirado de fotos.
            `Estimativa calculada no servidor a partir dos dados do formulário (origem: ${order.origemPedido ?? order._source ?? "desconhecida"}).`,
            origemKm === "medida"
              ? `Distância medida: ${km} km.`
              : origemKm === "codigo_postal"
                ? `Distância estimada pelo código postal: ${km} km — confirmar com a morada exata.`
                : origemKm === "cidade"
                  ? `Morada sem número nem código postal: assumidos ${km} km pela localidade. Confirmar antes de fechar o preço.`
                  : `Sem morada utilizável: assumidos ${km} km. Confirmar antes de fechar o preço.`,
          ],
        };
        estimativaDoServidor = true;
      } catch (e) {
        // Um pedido sem estimativa é mau; um pedido perdido é pior.
        console.error("[simulador/pedido] motor de preços falhou:", e);
      }
    }

    const priority = calculateOrderPriority({
      urgency: order.urgency,
      description: order.description,
      estimateTotal: estimativa?.estimatedPriceWithVat?.toString() ?? null,
    });

    // ── Marcação recorrente: aplica desconto à estimativa guardada ────────────
    // Semanal = 15%, quinzenal = 10%. O assistente vê o valor já com desconto
    // e as notas internas explicam a razão, antes de definir o precoFinal.
    const recurrenceFrequency: "semanal" | "quinzenal" | null =
      order.recurrenceFrequency === "semanal" || order.recurrenceFrequency === "quinzenal"
        ? order.recurrenceFrequency
        : null;
    const recurringDiscountPercent = recurrenceFrequency === "semanal" ? 15 : recurrenceFrequency === "quinzenal" ? 10 : null;
    const applyDiscount = (value: number | null | undefined) =>
      value != null && recurringDiscountPercent != null
        ? Math.round(value * (1 - recurringDiscountPercent / 100) * 100) / 100
        : (value ?? null);

    // ── Sem atribuição automática ─────────────────────────────────────────────
    // Pedidos entram sempre na fila geral. Uma assistente deve aceitar
    // manualmente via POST /api/admin/pedidos/[id]/accept.

    // ── Quanto o cliente quer pagar ───────────────────────────────────────────
    //
    // Validado outra vez aqui, e não só no formulário. O ecrã impede a pessoa
    // distraída; não impede quem chame a rota diretamente, e esta é pública
    // por necessidade. Um valor absurdo vindo de um campo de texto é lixo que
    // alguém teria de limpar à mão mais tarde.
    //
    // Pedidos que não vêm do formulário novo (a página de contactos, por
    // exemplo) continuam a entrar sem valor — daí o `null` em vez de erro
    // quando o campo vem vazio.
    let valoresParaGravar: {
      valorDesejadoCliente?: string | null;
      /** O que o cliente escreveu, com IVA — só desde o IVA incluído (01-10-2026). */
      valorDoClienteComIva?: string | null;
    } = {};
    /**
     * O valor de partida da negociação.
     *
     * É o que o cliente escreveu, quando escreveu. Quando deixou o campo em
     * branco — a maioria — vale a estimativa: sem número nenhum não há
     * negociação possível, porque o profissional não tem sobre o que propor.
     *
     * A estimativa é a nossa, calculada a partir do que ele nos disse. Começar
     * a conversa por aí é começá-la no sítio mais honesto que temos.
     */
    // Vazio é o mesmo que não ter respondido. O campo é opcional no simulador
    // público, e um `""` a contar como "indicou um valor" fazia a validação
    // recusar o pedido com 400 — ou seja, quem não respondesse à pergunta
    // opcional não conseguia enviar o formulário de todo.
    const valorBruto = order.valorDesejadoCliente;
    const clienteIndicouValores =
      valorBruto != null && String(valorBruto).trim() !== "";

    /*
     * Todos os pedidos vão aos profissionais (19-08-2026, decisão dele).
     *
     * Esteve meio dia atrás de um botão no backoffice, para não empurrar quem
     * pediu um orçamento à CLYON para dentro de um mercado sem ter escolhido.
     * A decisão passou a ser a outra: os pedidos aparecem aos dois lados — à
     * equipa no painel e aos profissionais na conta deles — e a CLYON continua
     * a poder responder como sempre respondeu.
     *
     * O botão fica onde está, para os pedidos antigos e para os que, por
     * qualquer motivo, não cheguem a ninguém à primeira.
     */
    if (clienteIndicouValores) {
      const validacao = validarValorDesejado(valorBruto);
      if (!validacao.ok) {
        return NextResponse.json(
          { ok: false, error: validacao.erros[0].mensagem, erros: validacao.erros },
          { status: 400 },
        );
      }
      /*
       * «QUANTO CONTA GASTAR?» É COM IVA DESDE O CORTE — decisão do dono,
       * 01-10-2026. O que ele escreveu é o que conta pagar, com a taxa e os
       * 23 %; o que se grava como valor de partida é o equivalente do
       * profissional (100 € → 77,43 €), e o escrito fica ao lado. Antes do
       * corte, grava-se como sempre. Ver `orcamento-do-cliente.ts`.
       */
      const modelo = modeloDeHoje();
      const v = valoresDoQueOClienteEscreveu(
        validacao.valores.valorDesejadoCliente,
        modelo === "iva_incluido" ? await taxasActuais() : undefined,
        modelo,
        // d17: no modelo de 15-11 a volta é a conta inversa do total (`total-ao-cliente.ts`).
        novoModeloEmVigor(agoraDoModelo()),
        // d163: o total escrito conta-se pela fatura que vale hoje.
        agoraDoModelo(),
      );
      valoresParaGravar = {
        valorDesejadoCliente: String(v.valorDesejadoCliente),
        ...(v.valorDoClienteComIva != null
          ? { valorDoClienteComIva: String(v.valorDoClienteComIva) }
          : {}),
      };
    }

    // Sem valor escrito, arranca-se pela estimativa. Um pedido sem número
    // nenhum não pode ser negociado: o profissional não teria sobre o que
    // propor, e o cliente abriria um ecrã em branco.
    const valorDeArranque: number | null = valorDeArranqueCalculado(
      clienteIndicouValores ? valoresParaGravar.valorDesejadoCliente : null,
      estimativa,
    );

    // O valor de arranque fica gravado: é o ponto de partida que o
    // profissional vê, e sem ele na base a negociação não teria referência
    // nenhuma depois de a resposta desta rota desaparecer.
    if (valorDeArranque != null && !clienteIndicouValores) {
      valoresParaGravar = { valorDesejadoCliente: String(valorDeArranque) };
    }

    /*
     * A MUDANÇA É À HORA — 13-10-2026, a tabela do dono. O valor de partida é o
     * da hora (50 € sem IVA para o cliente, com a taxa da CLYON dentro), e não
     * um total: o total sai das horas feitas no dia. O que o cliente escreveu
     * em «quanto conta gastar» fica no formulário guardado, e não manda aqui.
     */
    const eMudanca = order.serviceType === "mudanca";
    if (eMudanca) {
      valoresParaGravar = { valorDesejadoCliente: String(valorDePartidaPorHora(await taxasActuais())) };
    }

    // O token que vai no link. Aqui fica só o hash — ver pedido-acesso.ts.
    const acesso = gerarTokenDeAcesso();

    /*
     * OS ANEXOS, SÓ SE FOREM NOSSOS.
     *
     * Gravava-se o `url` que viesse, sem olhar — e esse endereço é aberto no
     * backoffice, no email e no painel do profissional como «a fotografia do
     * cliente». Só passa um https do armazenamento público onde os envios do
     * site ficam, e só do NOSSO store desde a d184 (`urlDoNossoBlob`); o resto deita-se fora, e uma linha
     * sem endereço não fica a fingir que há um anexo.
     */
    const anexos: Array<Record<string, unknown>> = Array.isArray(order.files)
      ? (order.files as unknown[]).flatMap((f) => {
          if (typeof f === "string") {
            const url = urlDoNossoBlob(f);
            return url ? [{ url }] : [];
          }
          const rec = (f ?? {}) as Record<string, unknown>;
          const url = urlDoNossoBlob(rec.url ?? rec.path);
          if (!url) return [];
          return [
            {
              id: rec.id,
              name: rec.name,
              size: rec.size,
              type: rec.type,
              mimeType: rec.mimeType,
              url,
            },
          ];
        })
      : [];

    const row: InsertSimulatorOrder = {
      serviceType: order.serviceType || null,
      // d2 (23-11-2026): sem telefones nem emails; o que o cliente escreveu fica à parte, só para a equipa.
      ...descricaoSemContactos(order.description || null),
      filesJson: anexos.length > 0 ? JSON.stringify(anexos) : null,
      // Morada principal: para mudança guardamos a origem; para outros o endereço único
      /*
       * O número de porta entra aqui.
       *
       * O cliente escreve-o num campo à parte quando a pesquisa não o traz —
       * e o `formattedAddress` do Google nunca é reescrito. Guardar só esse
       * deixava o número no ecrã e fora da base: o profissional recebia a rua
       * sem porta, que é exactamente o que se estava a tentar corrigir.
       */
      address:
        order.serviceType === "mudanca"
          ? (moradaCompleta(order.originAddress ?? {}) ||
             moradaCompleta(order.address ?? {}) ||
             null)
          : (moradaCompleta(order.address ?? {}) || null),
      // A morada que o cliente escolheu manda sobre o `order.city`, que vem do
      // selector de localização do cabeçalho — uma preferência de navegação,
      // muitas vezes adivinhada pelo IP. No pedido #191 gravou "Gauchy", uma
      // vila francesa, enquanto a morada escolhida dizia Lisboa: a zona do
      // pedido ficou errada, e com ela a comparação por zonas na distribuição.
      city: order.address?.city || order.originAddress?.city || order.city || null,
      /*
       * ⚠️ O CÓDIGO POSTAL — e o comentário que o escondeu durante meses.
       *
       * Estava aqui escrito «não existe como coluna separada na DB — guardado
       * em rawOrderJson». Era verdade quando foi escrito, e deixou de o ser
       * quando alguém acrescentou a coluna (`db.ts`: ALTER TABLE
       * simulatorOrders ADD COLUMN postalCode). Ninguém apagou o comentário, e
       * por isso TODOS os pedidos nascidos no site ficaram com o campo a nulo,
       * com o valor guardado a dois níveis de profundidade num JSON.
       *
       * "PEDIDOS CONTINUA A VIR SEM CÓDIGO POSTAL" — 19-09-2026, e continuava
       * mesmo: dois dias antes tínhamos arranjado o caso em que ele vem DENTRO
       * da morada, que é outro. Este é o caso em que ele vem certo do
       * autocomplete do Google e é deitado fora à chegada.
       *
       * E não é cosmético. O código postal, com a localidade, é o que localiza
       * a morada — e são as coordenadas que decidem que profissionais alcançam
       * o trabalho. Um pedido sem ele chega a menos gente.
       *
       * O Google devolve-o em `address.postalCode` (ver `place-details`); a
       * segunda hipótese é para quem escreveu a morada à mão.
       */
      postalCode: order.address?.postalCode || order.originAddress?.postalCode || order.postalCode || null,
      floor: (() => {
        const v = order.serviceType === "mudanca"
          ? (order.originAccess?.floor ?? order.floor)
          : order.floor;
        return v || null;
      })(),
      // Converter "" para null — alguns clientes submetem string vazia quando não preenchido
      hasElevator: (() => {
        const v = order.serviceType === "mudanca"
          ? (order.originAccess?.hasElevator ?? order.hasElevator)
          : order.hasElevator;
        return v || null;
      })(),
      parkingDistance: (() => {
        const v = order.serviceType === "mudanca"
          ? (order.originAccess?.parkingDistance ?? order.parkingDistance)
          : order.parkingDistance;
        return v || null;
      })(),
      contactName: order.receiver?.name ?? session?.user?.name ?? null,
      contactPhone: order.receiver?.phone ?? null,
      segundoContactoNome: segundo.segundoContactoNome,
      segundoContactoTelefone: segundo.segundoContactoTelefone,
      // Prioridade: email da conta autenticada → email do formulário
      contactEmail,
      urgency: order.urgency || null,
      /*
       * ATENÇÃO AOS NOMES — d59, 16-11-2026. Apesar de se chamarem «mínimo» e
       * «máximo», estimateMin e estimateMax NÃO são uma faixa: são o MESMO valor
       * estimado, sem IVA (estimateMin) e com IVA (estimateMax); estimateTotal é
       * o com IVA outra vez. A faixa do motor (estimateMin/MaxWithoutVat) vive no
       * estimateJson. Os nomes ficam (sem migração).
       */
      estimateMin: applyDiscount(estimativa?.estimatedPriceWithoutVat)?.toString() ?? null,
      estimateMax: applyDiscount(estimativa?.estimatedPriceWithVat)?.toString() ?? null,
      estimateTotal: applyDiscount(estimativa?.estimatedPriceWithVat)?.toString() ?? null,
      estimateJson: estimativa ? JSON.stringify(estimativa) : null,
      recurrenceFrequency,
      recurringDiscountPercent: recurringDiscountPercent != null ? recurringDiscountPercent.toFixed(2) : null,
      // Guardar análise completa incluindo externalMarketEstimate, analysisSource e confidence
      // Este campo é APENAS para uso interno no backoffice — nunca exposto ao cliente
      analysisJsonExtended: estimativa
        ? JSON.stringify({
            analysisSource: estimativa.analysisSource ?? null,
            confidence: estimativa.confidence ?? null,
            clyonEstimate: {
              status: estimativa.status,
              estimatedPriceWithoutVat: estimativa.estimatedPriceWithoutVat,
              vatAmount: estimativa.vatAmount,
              estimatedPriceWithVat: estimativa.estimatedPriceWithVat,
              difficultyLevel: estimativa.difficultyLevel,
              summary: estimativa.summary,
              assumptions: estimativa.assumptions,
              missingFields: estimativa.missingFields,
              internalNotes: estimativa.internalNotes,
              labor: estimativa.labor ?? null,
            },
            // A pesquisa de mercado vinha só da estimativa do browser, que já não se lê (d22).
            externalMarketEstimate: null,
            savedAt: new Date().toISOString(),
          })
        : null,
      // Distância guardada (km): mudança usa origem→destino; restantes usam base→morada.
      distanceKm: (order.movingDistance?.distanceKm ?? order.distanceFromBase?.distanceKm)?.toString() ?? null,
      // distanceText passa a guardar um resumo legível "X km · Y min" (antes só o tempo).
      distanceText: (() => {
        const src = order.movingDistance?.distanceKm ? order.movingDistance : order.distanceFromBase;
        const km = src?.distanceKm;
        if (!km) return null;
        const kmStr = `${String(km).replace(".", ",")} km`;
        return src?.durationText ? `${kmStr} · ${src.durationText}` : kmStr;
      })(),
      chatJson: historico ? JSON.stringify(historico) : null,
      priority,
      // Sempre sem assistente — fluxo de aceitação manual obrigatório
      status: "sem_assistente",
      assignedToId: null,
      assignedToName: null,
      assignedAt: null,
      // Guardar todo o JSON do formulário para preservar dados de mudança
      // (originAddress, destinationAddress, originAccess, destinationAccess, movingDistance, heavyItems, etc.)
      rawOrderJson: JSON.stringify(order),
      // O dia que o cliente escolheu na app (S5): a Mesa mostra-o como a data pedida.
      // Com a hora, o dia e a hora de Lisboa no mesmo campo (02-11-2026); sem ela, a meia-noite.
      ...(dataPreferida.dia ? { dataAgendada: instanteDoDiaEHora(dataPreferida.dia, horaPreferida.hora) } : {}),

      // ── Plataforma ──────────────────────────────────────────────────────
      ...valoresParaGravar,
      // «Quer o NIF na factura» desde 01-10-2026 — a factura há sempre.
      precisaFatura: order.precisaFatura === true ? 1 : 0,
      // A mudança contrata-se à hora (13-10-2026); o resto, pelo trabalho todo.
      // Por espalhamento: o tipo gerado da tabela ainda não conhece a coluna,
      // e o INSERT leva todas as chaves definidas (como no «Registar pedido»).
      ...(eMudanca ? ({ baseDoPreco: "hora" } as Record<string, unknown>) : {}),
      // O NIF, só se vier com 9 dígitos; o resto não se guarda. Sem NIF a
      // coluna fica fora do INSERT (`undefined`): um pedido sem NIF não pode
      // depender de a migração da coluna nova já ter corrido.
      nifFactura: nifDaFactura(order.nifFactura) ?? undefined,
      precisaGuiaTransporte: order.precisaGuiaTransporte === true ? 1 : 0,
      // A escolha do cliente. `lerForma` recusa o que não está à venda.
      formaDePagamento: lerForma(order.formaDePagamento),
      acessoTokenHash: acesso.hash,
      acessoTokenExpiraEm: acesso.expiraEm,
    };

    const id = await createSimulatorOrder(row);

    // Confirmação de escrita
    const created = await getSimulatorOrderById(id);
    if (!created) {
      console.error("[v0] POST /api/simulador/pedido: pedido #", id, " não encontrado após INSERT");
      return NextResponse.json(
        { ok: false, error: `Pedido #${id} não encontrado após criação.` },
        { status: 500 }
      );
    }

    /*
     * O CLIENTE DEIXA DE ESPERAR PELO QUE NÃO LHE DIZ RESPEITO.
     *
     * Tudo o que vinha aqui — cinco escritas de histórico, o email do link, e
     * a distribuição aos profissionais com um email por cada um — bloqueava a
     * resposta. O ecrã dele ficava a rodar enquanto o servidor falava com o
     * Resend N vezes, e nenhuma dessas coisas muda o que ele vê: o número do
     * pedido já existe na linha acima.
     *
     * `after()` do Next 15 mantém a função viva depois de a resposta sair. O
     * trabalho corre na mesma, na mesma ordem, com os mesmos registos — só
     * deixa de estar à frente da pessoa.
     *
     * O QUE NÃO ENTROU AQUI, E PORQUÊ
     *
     * A criação do pedido e a leitura que a confirma ficam antes: sem elas não
     * há número para mostrar, e mostrar "Pedido enviado" sem ter a certeza de
     * que ficou gravado seria a pior mentira que este ecrã podia contar.
     */
    after(async () => {
      // A partir daqui, uma falha do envio aos escolhidos escreve-a o próprio envio (enviarAosEscolhidos).
      let chegouAoEnvio = false;
      try {
      await appendOrderHistory(id, {
        type: "created",
        by: null,
        // A origem é a que veio no pedido. Dizer "via simulador" a um contacto
        // da página de contactos era escrever no histórico uma coisa que não
        // aconteceu — e o histórico é onde se vai procurar quando algo não bate
        // certo.
        message:
          `Pedido criado (${order.origemPedido ?? order._source ?? "simulador"}). ` +
          `Por atribuir. Serviço: ${order.serviceType ?? "—"}. Prioridade: ${priority}.` +
          (estimativaDoServidor
            ? " Estimativa calculada pelo motor a partir dos dados do formulário — confirmar a morada antes de fechar o preço."
            : "")
          + (recurrenceFrequency ? ` Marcação recorrente (${recurrenceFrequency}, desconto de ${recurringDiscountPercent}% já aplicado à estimativa).` : ""),
      });

      /*
       * AS FOTOGRAFIAS QUE O CLIENTE JÁ MANDOU PELO WHATSAPP — 23-11-2026 (d98).
       * Quem começou pelo WhatsApp e acabou o pedido aqui deixava-as à espera
       * para sempre (só a conversa e o «Criar pedido» do painel as iam
       * buscar). Entram agora, antes do envio aos parceiros.
       */
      if (row.contactPhone) {
        await anexarFotosPendentesAoPedido(row.contactPhone, id).catch((e) =>
          console.error("[simulador/pedido] fotografias do WhatsApp por juntar:", e),
        );
      }

      // Notificação WhatsApp — assíncrona, não bloqueia a resposta ao cliente.
      // Se falhar, o pedido já está guardado e o erro apenas fica no log.
      notifyNewOrder({
        id,
        contactName:     row.contactName ?? null,
        serviceType:     row.serviceType ?? null,
        city:            row.city ?? null,
        address:         row.address ?? null,
        estimateWithVat: row.estimateMax ?? row.estimateTotal ?? null,
        backofficeUrl:   `${SITE_URL}/admin/pedidos/${id}`,
      });

      // ── O link de acesso ──────────────────────────────────────────────────────
      //
      // Só para pedidos que trazem valores, ou seja, os que vêm do formulário
      // novo. Um contacto da página de contactos não tem negociação a que voltar,
      // e mandar-lhe um link para um pedido sem propostas era prometer um ecrã
      // que não lhe diz nada.
      //
      // Não bloqueia a resposta: o pedido está gravado, e um email que falhe não
      // pode transformar-se num erro de criação aos olhos do cliente.
      // O endereço deste deployment, tirado dos cabeçalhos: é o único sítio que
      // sabe com certeza onde a pessoa está.
      const baseUrl = urlDeAccaoDoPedido(req.headers);

      if (valorDeArranque != null && contactEmail) {
        const linkEnviado = await enviarLinkDoPedido({
          para: contactEmail,
          nomeDoCliente: row.contactName ?? null,
          pedidoId: id,
          serviceType: row.serviceType ?? null,
          token: acesso.token,
          baseUrl,
          /*
           * SÓ SE ELE O TIVER MESMO ESCRITO.
           *
           * O email diz «Disse que quer pagar a partir de X». Quando o
           * cliente não escreve valor — o caso comum, o campo é opcional —
           * o `valorDesejadoCliente` que ficou gravado é a NOSSA estimativa,
           * e a frase passava a pôr na boca dele um número que ele nunca viu.
           *
           * É a mesma razão que tirou a estimativa da página do pedido a
           * 18-09-2026 ("o valor que eu indiquei não deveria estar visível
           * para os clientes"); o email é que tinha ficado de fora.
           */
          /*
           * E O NÚMERO QUE ELE ESCREVEU, tal e qual — com IVA desde o corte
           * (01-10-2026). O que ficou em `valorDesejadoCliente` é o do
           * profissional, e repeti-lo ao cliente era dizer-lhe um número que
           * ele não escreveu.
           */
          valorDesejadoCliente:
            !eMudanca && clienteIndicouValores && valoresParaGravar.valorDesejadoCliente
              ? Number(valoresParaGravar.valorDoClienteComIva ?? valoresParaGravar.valorDesejadoCliente)
              : null,
          valorDesejadoComIva: valoresParaGravar.valorDoClienteComIva != null,
        });
        if (!linkEnviado) {
          // Fica no histórico porque é recuperável à mão: o pedido existe, o
          // token existe, e alguém pode reenviar. Sem este registo, o cliente
          // desaparecia sem ninguém perceber que nunca chegou a receber nada.
          await appendOrderHistory(id, {
            type: "created",
            by: null,
            message: "O email com a ligação de acesso NÃO foi enviada. Reenviar ao cliente.",
          });
        }
      }

      /*
       * O PEDIDO DO CLIENTE JÁ NÃO VAI DIREITO AOS PROFISSIONAIS.
       *
       * Ia — e o #220 mostrou o custo: quatro profissionais receberam
       * "Quantidade incerta — a confirmar com a equipa", sem descrição, e
       * foram convidados a propor um preço sobre isso. Uma proposta às cegas
       * não protege ninguém: o profissional arrisca, o cliente recebe números
       * ao calhas, e a plataforma fica com fama de mandar lixo.
       *
       * Todo o pedido passa pela análise da CLYON: aparece na lista "fora da
       * plataforma" do backoffice, alguém confere e completa a informação
       * (descrição, fotos, morada, valor), e o "Enviar aos profissionais" é a
       * aprovação — deliberada, pedido a pedido. A regra de negócio: na
       * plataforma as informações são o produto, e informação não revista
       * não se publica.
       *
       * O cliente não perde nada: o email com o link dele já seguiu, e a
       * promessa pública é "propostas em menos de 2 horas" (PRAZO_DAS_PROPOSTAS) — a análise vive dentro
       * desse prazo.
       */
      if (escolhaDaMudanca) {
        // Vai logo aos parceiros escolhidos, sem a análise da CLYON (decisão do dono, 10-11-2026).
        chegouAoEnvio = true;
        await enviarAosEscolhidos(
          {
            id,
            description: row.description ?? null,
            city: row.city ?? null,
            urgency: row.urgency ?? null,
            quantidadeDeFotos: anexos.length,
            valorDesejadoCliente:
              valoresParaGravar.valorDesejadoCliente != null ? Number(valoresParaGravar.valorDesejadoCliente) : null,
            precisaFatura: row.precisaFatura === 1,
            formaDePagamento: row.formaDePagamento,
            baseUrl,
          },
          escolhaDaMudanca,
        );
      } else {
        await appendOrderHistory(id, {
          type: "created",
          by: null,
          message:
            "À espera da análise da CLYON. Rever a informação e usar " +
            "“Enviar aos profissionais” para o publicar.",
        });
      }
      } catch (err) {
        // Já respondemos ao cliente. Um erro aqui não pode ser mostrado a
        // ninguém — fica no log, e o pedido está gravado na mesma.
        console.error("[simulador/pedido] trabalho pós-resposta falhou:", err);
        /*
         * A MESA TEM DE SABER (11-11-2026): ao cliente já se disse que o pedido
         * seguiu para os parceiros que escolheu. Se o envio falhou, fica uma
         * linha no histórico do pedido — sem ela, o pedido ficava calado.
         */
        if (escolhaDaMudanca && !chegouAoEnvio) {
          await appendOrderHistory(id, {
            type: "created",
            by: null,
            message: linhaDoEnvioFalhado(escolhaDaMudanca.escolhidos.map((x) => x.nome)),
          }).catch((e) => console.error("[simulador/pedido] a linha do envio falhado não se gravou:", e));
        }
      }
    });

    // O pedido completo segue sozinho para os parceiros (d3, 23-11-2026), depois de o cliente ter a resposta.
    after(() => seguirOPedidoNovo(id));
    // d102 (d): «Recebemos o seu pedido #N» pelo WhatsApp (com o que falta, se faltar) — não na app de cliente, que tem o seu aviso.
    if (order.origemPedido !== ORIGEM_DA_APP_DE_CLIENTE) after(() => avisarQueRecebemosOPedido(id));


    /*
     * PARA ONDE VAI O EMAIL COM O LINK — ou `null`, se não vai nenhum.
     *
     * O ecrã de sucesso prometia "vai a caminho um email com o link" a toda a
     * gente, com email ou sem ele. A condição é a mesma do `after()` acima
     * (e a do `enviarLinkDoPedido`, que recusa endereços sem @): o ecrã só diz
     * o que o servidor vai mesmo tentar fazer.
     */
    const emailDoLink =
      valorDeArranque != null && contactEmail && contactEmail.includes("@") ? contactEmail : null;

    /*
     * «GUARDAR OS MEUS DADOS» — 17-10-2026 (`guardarDadosDoCliente`). Só com
     * a caixa marcada, sem sessão (quem já entrou já tem conta) e com um email:
     * é por ele que se entra depois. O pedido já está gravado; uma falha aqui
     * não o desfaz, e o ecrã só diz que guardou se guardou.
     */
    const contaGuardada =
      order?.guardarDados === true && !sessionEmail && formEmail && formEmail.includes("@")
        ? (await guardarDadosDoCliente({
            email: formEmail,
            nome: row.contactName ?? null,
            telefone: row.contactPhone ?? null,
            cidade: row.city ?? null,
          }))
          ? formEmail
          : null
        : null;

    /*
     * COM SESSÃO, O TELEMÓVEL DO PEDIDO PASSA PARA A CONTA (30-10-2026) — só
     * se a conta não o tiver e o número não for de outra conta
     * (`completarContaComOPedido`). O pedido já está gravado.
     */
    if (sessionEmail) {
      await completarContaComOPedido({ email: sessionEmail, nome: row.contactName ?? null, telefone: row.contactPhone ?? null });
    }

    return NextResponse.json({
      ok: true,
      id: created.id,
      status: created.status,
      priority: created.priority,
      assignedToId: null,
      assignedToName: null,
      createdAt: created.createdAt,
      queue: "general",
      emailDoLink,
      // A conta criada pela caixa «Guardar os meus dados», ou `null`.
      contaGuardada,
      // Numa mudança com a lista: a quantos parceiros escolhidos o pedido vai (10-11-2026).
      parceirosEscolhidos: escolhaDaMudanca ? escolhaDaMudanca.escolhidos.length : 0,
      // E os passos do «Pedido enviado» que o dizem, para a app de cliente os mostrar como o site (11-11-2026).
      passos: escolhaDaMudanca ? passosDaMudancaComEscolha(escolhaDaMudanca.escolhidos.length, agoraDoModelo()) : undefined,
      // O modelo de 15-11 (d16): o «Pedido enviado» diz que se paga ao parceiro. Pela data do servidor.
      novoModelo: novoModeloEmVigor(agoraDoModelo()),
      // O token vai na resposta para o formulário poder levar o cliente ao
      // pedido sem esperar pelo email. Vai só aqui, ao próprio, no momento em
      // que o criou — nunca numa listagem nem numa leitura posterior.
      // SEMPRE, desde 16-11-2026 (d53): ia só a quem escreveu «quanto conta
      // gastar», e quem enviava sem sessão nem email ficava sem link nenhum.
      acessoToken: acesso.token,
      /*
       * A mensagem deixou de depender do email.
       *
       * Dizia "Enviámos o link" ou "Pedido criado", conforme o email tivesse
       * saído — e para saber isso tinha de se ESPERAR por ele. Agora o email
       * sai depois da resposta, por isso a mensagem diz o que se sabe com
       * certeza neste instante: o pedido está gravado, e tem número.
       */
      message: emailDoLink
        ? "Pedido criado. A ligação de acesso segue para o seu email."
        : "Pedido criado com sucesso.",
    }, {
      // O link de acesso vai nesta resposta (d53): nenhum cache a guarda.
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err: any) {
    // A mensagem crua do MySQL ia para o browser numa rota pública: dizia o
    // nome da tabela, os nomes e os limites das colunas — e, se a ligação
    // falhasse, o host e o utilizador da base de dados. Quem quisesse mapear
    // o esquema só tinha de enviar valores inválidos e ler a resposta.
    // O detalhe fica no log; ao cliente vai uma frase que ele possa usar.
    console.error("[simulador/pedido] erro ao gravar:", err);
    return NextResponse.json(
      { ok: false, error: "Não foi possível registar o pedido. Tente novamente ou fale connosco." },
      { status: 500 },
    );
  }
}
