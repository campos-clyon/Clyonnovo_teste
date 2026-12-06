import { MAXIMO_DE_FOTOS_DO_PEDIDO } from "@/lib/fotografias-do-pedido";
import { NextRequest, NextResponse } from "next/server";
import { lerBase } from "@/lib/base-do-preco";
import { instanteEmLisboa } from "@/lib/hora-de-lisboa";
import { lerForma } from "@/lib/forma-de-pagamento";
import { requireAdmin } from "@/lib/admin-auth-helper";
import { assumirPedidoSeLivre } from "@/lib/assistentes";
import { createSimulatorOrder, appendOrderHistory, taxasActuais } from "@/lib/db";
import { PESSOAS_DA_FOLHA, lerPessoasDoPedido, valorDePartidaPorHora } from "@/lib/tabela-das-mudancas";
import { calculateFastEstimate } from "@/lib/pricing-helper";
import { kmParaOrcamento } from "@/lib/distancia-estimada";
import { moradaCompleta } from "@/lib/morada";
import { valorDeArranque } from "@/lib/valor-de-arranque";
import { gerarTokenDeAcesso } from "@/lib/pedido-acesso";
import { avaliarAlcance } from "@/lib/distribuir-pedido";
import { emailValido } from "@/lib/inscricao-profissional";
import { geocodificarMoradaDetalhado } from "@/lib/geocodificar";
import { camposDoServico } from "@/lib/campos-do-servico";
import { lerSegundoContacto } from "@/lib/segundo-contacto";
import { origemDaConversa } from "@/lib/codigo-de-origem";
import { aplicarVeioPor, linhaDoHistoricoDoVeioPor } from "@/lib/veio-por";

export const runtime = "nodejs";

/**
 * A CLYON regista um pedido que chegou por WhatsApp ou por telefone.
 *
 * PORQUE EXISTE
 *
 * Uma boa parte dos pedidos nunca passa pelo site: a pessoa manda uma
 * mensagem, ou liga, descreve o que precisa e desliga. Esses pedidos existiam
 * na cabeça de quem atendeu e em mais lado nenhum — não chegavam aos
 * profissionais, e o trabalho ou era feito pela CLYON ou perdia-se.
 *
 * Isto dá-lhes a mesma vida que os outros: entram na base, passam pelo motor
 * de preços, e são distribuídos a quem os pode fazer. A diferença é quem
 * responde às propostas — nestes é a CLYON, em nome do cliente, pela rota
 * /api/admin/negociacoes/agir.
 *
 * O QUE ESTA ROTA NÃO FAZ, E A ROTA PÚBLICA FAZ
 *
 * A rota pública sobrepõe o contacto do pedido pelo da sessão autenticada:
 * quem está a preencher É o cliente. Aqui é o contrário — quem preenche é um
 * colaborador, e o contacto é de outra pessoa. Usar a sessão aqui gravava os
 * pedidos todos no nome de quem os registou, e o profissional recebia o
 * telefone da CLYON em vez do de quem o espera em casa.
 */

type Corpo = {
  serviceType?: string;
  description?: string;
  contactName?: string;
  contactPhone?: string;
  /** d211: outra pessoa a contactar no dia — opcional, os dois ou nenhum. */
  segundoContactoNome?: string;
  segundoContactoTelefone?: string;
  contactEmail?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  floor?: string;
  hasElevator?: string;
  parkingDistance?: string;
  urgency?: string;
  /** "total" ou "carga" — o que o valor de partida MEDE. */
  baseDoPreco?: string;
  precisaFatura?: boolean;
  precisaGuiaTransporte?: boolean;
  /** Como o cliente paga. `lerForma` recusa o que não está à venda. */
  formaDePagamento?: string;
  /** O valor de partida, se a equipa já combinou um ao telefone. */
  valor?: string | number | null;
  /**
   * O telefone da conversa de WhatsApp de onde o pedido nasceu, quando vem
   * do botão «Criar pedido» do painel do WhatsApp (07-10-2026).
   */
  recolhaWhatsApp?: string;
  /** d242: «Veio por» — o que o cliente disse à equipa (ver `veio-por.ts`). Facultativo. */
  veioPor?: string;
};

const texto = (v: unknown, max = 500): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t === "" ? null : t;
};

/**
 * A HORA DE PARTIDA, para a ajuda do formulário — 25-10-2026.
 *
 * À hora e com o valor vazio, o POST parte de `valorDePartidaPorHora` com as
 * taxas de hoje. A ajuda do formulário mostra o mesmo número, e vem buscá-lo
 * aqui: as taxas das Configs não as lê quem só tem as secções do formulário.
 */
export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  const taxas = await taxasActuais().catch(() => undefined);
  return NextResponse.json({
    valorDePartidaPorHora: valorDePartidaPorHora(taxas),
    // d209: o valor por hora de cada equipa (2 a 8 pessoas), para o campo «Pessoas na equipa».
    valoresDePartidaPorHora: Object.fromEntries(PESSOAS_DA_FOLHA.map((n) => [n, valorDePartidaPorHora(taxas, n)])),
  });
}

export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  let corpo: Corpo;
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const serviceType = texto(corpo.serviceType, 60);
  const contactName = texto(corpo.contactName, 120);
  const contactPhone = texto(corpo.contactPhone, 40);
  const contactEmail = texto(corpo.contactEmail, 200)?.toLowerCase() ?? null;
  const address = texto(corpo.address, 300);

  /*
   * O mínimo para isto servir para alguma coisa.
   *
   * Sem serviço não há preço nem elegibilidade — a regra que decide a quem o
   * pedido chega compara categorias, e um pedido sem categoria não se manda a
   * ninguém. Sem morada não há distância. Sem contacto não há a quem entregar
   * o trabalho depois de fechado.
   */
  if (!serviceType) {
    return NextResponse.json({ error: "Escolha o tipo de serviço." }, { status: 400 });
  }
  if (!address) {
    return NextResponse.json({ error: "Indique a morada do serviço." }, { status: 400 });
  }
  if (!contactName || !contactPhone) {
    return NextResponse.json({ error: "Indique o nome e o telefone do cliente." }, { status: 400 });
  }
  // d211: o segundo contacto é opcional; só um dos dois não grava.
  const segundo = lerSegundoContacto(corpo.segundoContactoNome, corpo.segundoContactoTelefone, "backoffice");
  if (!segundo.ok) {
    return NextResponse.json({ error: segundo.erro, campo: segundo.campo }, { status: 400 });
  }
  /*
   * O email é opcional AQUI e obrigatório no simulador, e a diferença é
   * deliberada: quem telefona muitas vezes não tem o email à mão, e nestes
   * pedidos é a CLYON que responde às propostas por ele. Mas se houver um, tem
   * de estar certo — um email mal escrito manda o acompanhamento para o lado
   * errado e ninguém dá por isso.
   */
  if (corpo.contactEmail != null && corpo.contactEmail !== "" && !emailValido(contactEmail ?? "")) {
    return NextResponse.json({ error: "Este email não parece estar certo." }, { status: 400 });
  }

  try {
    const postalCode = texto(corpo.postalCode, 20);
    /*
     * O ", Portugal" cai.
     *
     * O preenchimento automático do browser escreve "Lisboa, Portugal", e a
     * elegibilidade compara zonas por igualdade: "lisboa, portugal" nunca bate
     * com a zona "lisboa" de ninguém. Foi o #214 — quatro profissionais
     * activos, zero alcançados, com um deles a cobrir Lisboa por extenso.
     */
    const city = texto(corpo.city, 120)?.replace(/\s*,?\s*portugal\s*$/i, "").trim() || null;
    const description = texto(corpo.description, 4000);

    /*
     * "Para quando?" é das primeiras coisas que quem liga diz — e não havia
     * onde a escrever: ia parar à descrição, em texto, invisível para o
     * calendário e para a urgência do preço.
     *
     * Uma data no passado não é um agendamento, é um engano — ignora-se em
     * vez de gravar um pedido marcado para ontem.
     */
    /*
     * As fotografias, com a MESMA forma que o simulador grava.
     *
     * Só entram entradas com url — uma linha sem url não é uma foto, é o
     * painel a dizer que há fotos quando não há nenhuma. E doze no máximo:
     * mais do que isso num pedido de telefone é engano de seleção.
     */
    const fotosCruas = Array.isArray((corpo as { files?: unknown }).files)
      ? ((corpo as { files: unknown[] }).files as Array<Record<string, unknown>>)
      : [];
    const fotos = fotosCruas
      .filter((ft) => ft && typeof ft.url === "string" && (ft.url as string).length > 0)
      .slice(0, MAXIMO_DE_FOTOS_DO_PEDIDO)
      .map((ft, i) => ({
        id: String(i),
        url: ft.url as string,
        name: typeof ft.name === "string" ? ft.name : `foto-${i + 1}`,
        size: typeof ft.size === "number" ? ft.size : 0,
        type: typeof ft.type === "string" ? ft.type : undefined,
        mimeType: typeof ft.type === "string" ? ft.type : undefined,
      }));

    let dataAgendada: Date | null = null;
    const dataCrua = texto((corpo as { dataDesejada?: unknown }).dataDesejada as string, 30);
    if (dataCrua) {
      // O campo escreve a hora de Lisboa sem fuso — ver `hora-de-lisboa.ts`.
      const d = instanteEmLisboa(dataCrua);
      if (d && d.getTime() > Date.now() - 3600_000) {
        dataAgendada = d;
      }
    }

    // Sem urgência dita, a data decide-a: hoje, amanhã, esta semana, ou com
    // tempo. É o mesmo vocabulário do simulador — o motor de preços lê-o.
    let urgency = texto(corpo.urgency, 40);
    if ((!urgency || urgency === "flexivel") && dataAgendada) {
      const dias = (dataAgendada.getTime() - Date.now()) / 86_400_000;
      urgency = dias < 1 ? "today" : dias < 2 ? "tomorrow" : dias < 7 ? "this_week" : "flexible";
    }

    /*
     * O mesmo motor de preços dos pedidos do site.
     *
     * Uma morada ditada ao telefone não passou por pesquisa nenhuma, e por
     * isso não há coordenadas: a distância sai do código postal, ou do nome da
     * localidade, ou do valor por omissão. Nenhuma é a medição real, e todas
     * são melhores do que zero — que era o que dava um preço de trabalho ao
     * lado da base para um serviço do outro lado da ponte.
     */
    /*
     * Coordenadas primeiro. É o que decide a quem o pedido chega.
     *
     * Sem elas, a regra de elegibilidade cai na lista de zonas que cada
     * profissional escreveu à mão — cinco ou seis nomes — em vez de comparar
     * a distância real com o raio que ele declarou. Foi o que matou o #205:
     * uma recolha em Lisboa contra "palmela, montijo, seixal, amora, setubal",
     * zero profissionais, quando a 35 km havia um com raio de 125.
     *
     * Se falhar, seguimos na mesma: null cai nas zonas, como antes.
     */
    const geo = await geocodificarMoradaDetalhado(address, postalCode, city);
    let coords = geo.coords;
    /*
     * O mesmo recurso do envio, aqui na criação.
     *
     * O recurso pela freguesia (Nominatim, sem chave) já existia no
     * `coordenadasDoPedido` — mas só corria no ENVIO. O ecrã de criar dizia
     * "Não localizada" e previa o alcance pelas zonas, e o envio depois
     * encontrava coordenadas e usava o raio: dois resultados diferentes para o
     * mesmo pedido, com o pior dos dois à frente de quem decide.
     */
    let coordsAproximadas = false;
    if (!coords && (postalCode || city)) {
      const { geocodificarLocalidade } = await import("@/lib/geocodificar");
      const aprox = await geocodificarLocalidade(
        [postalCode, city].filter(Boolean).join(" "),
      );
      if (aprox) {
        coords = { ...aprox, moradaNormalizada: null };
        coordsAproximadas = true;
      }
    }
    /*
     * Sem coordenadas há duas histórias muito diferentes, e o ecrã tem de as
     * distinguir: ou o Google não reconheceu a morada, ou a CHAVE nem sequer
     * está configurada e o Google nunca foi consultado. A segunda mascarada de
     * primeira põe quem regista pedidos a reescrever moradas certas — foi
     * exactamente o que aconteceu: três tentativas da mesma rua que o Google
     * encontra à primeira, contra um servidor sem chave.
     */
    const chaveRecusada =
      geo.estado === "REQUEST_DENIED" ||
      geo.estado === "OVER_DAILY_LIMIT" ||
      geo.estado === "OVER_QUERY_LIMIT";
    const motivoSemCoordenadas = coords
      ? null
      : geo.estado === "SEM_CHAVE"
        ? ("sem_chave" as const)
        : geo.estado === "REQUEST_DENIED" ||
            geo.estado === "OVER_DAILY_LIMIT" ||
            geo.estado === "OVER_QUERY_LIMIT"
          ? // A chave existe mas o Google recusou-a — é configuração, não é a morada.
            ("chave_recusada" as const)
          : ("nao_encontrada" as const);

    const { km, origem: origemKm } = kmParaOrcamento({
      distanciaMedidaKm: null,
      codigoPostal: postalCode,
      morada: moradaCompleta({ formattedAddress: address, city, postalCode }),
      cidade: city,
    });

    // O que só este serviço tem: a segunda morada de uma mudança, os sacos de
    // um entulho. É daqui que o motor sabe se são 7 horas ou 9.
    const proprios = await camposDoServico(
      corpo as Parameters<typeof camposDoServico>[0],
      coords ? { lat: coords.lat, lng: coords.lng } : null,
    );

    let estimativa: Awaited<ReturnType<typeof calculateFastEstimate>> | null = null;
    try {
      const calculada = await calculateFastEstimate({
        serviceType,
        description: description ?? "",
        floor: texto(corpo.floor, 40) || undefined,
        hasElevator: texto(corpo.hasElevator, 40),
        parkingDistance: texto(corpo.parkingDistance, 40),
        urgency: urgency ?? undefined,
        distanceFromBase: { distanceKm: km },
        ...proprios.paraOMotor,
      } as Parameters<typeof calculateFastEstimate>[0]);

      estimativa = {
        ...calculada,
        internalNotes: [
          ...(calculada.internalNotes ?? []),
          "Pedido registado no backoffice por " + (colab?.nome ?? "a equipa") + ".",
          origemKm === "codigo_postal"
            ? "Distância estimada pelo código postal: " + km + " km — confirmar com a morada exata."
            : origemKm === "cidade"
              ? "Morada sem código postal: assumidos " + km + " km pela localidade."
              : "Sem morada utilizável: assumidos " + km + " km. Confirmar antes de fechar.",
        ],
      };
    } catch (e) {
      // Um pedido sem estimativa é mau; um pedido perdido é pior.
      console.error("[admin/pedidos/criar] motor de precos falhou:", e);
    }

    /*
     * À HORA, sem valor escrito, parte-se da hora da tabela (13-10-2026) — e
     * não da estimativa do trabalho todo. Ver `tabela-das-mudancas.ts`.
     */
    const valorEscrito = corpo.valor != null && String(corpo.valor).trim() !== "";
    const arranque =
      lerBase(corpo.baseDoPreco) === "hora" && !valorEscrito
        ? valorDePartidaPorHora(
            await taxasActuais().catch(() => undefined),
            // d209: com as pessoas na equipa escolhidas, a hora dessa equipa.
            lerPessoasDoPedido((corpo as { pessoasNaEquipa?: unknown }).pessoasNaEquipa) ?? undefined,
          )
        : valorDeArranque(corpo.valor ?? null, estimativa);
    const acesso = gerarTokenDeAcesso();

    /*
     * O CÓDIGO DE ORIGEM DA CONVERSA PASSA PARA O PEDIDO — 12-11-2026 (d8). Era
     * só o pedido registado pela Vitória que o levava (d4); o que a equipa cria
     * à mão a partir da mesma conversa ficava sem canal. É a mesma leitura
     * (`origemDaConversa`): sem código, a pessoa escreveu à mão — fica de fora.
     */
    const conversaDeOrigem = texto(corpo.recolhaWhatsApp, 40);
    let codigoDeOrigem: string | null = null;
    if (conversaDeOrigem) {
      const { mensagensDoNumeroWhatsApp } = await import("@/lib/db");
      codigoDeOrigem = origemDaConversa(
        await mensagensDoNumeroWhatsApp(conversaDeOrigem, 300).catch((e) => {
          console.error("[admin/pedidos/criar] conversa não lida para o código de origem:", e);
          return [];
        }),
      );
    }

    /*
     * d242: O «VEIO POR» que a equipa escolheu, pelo caminho da origem dita
     * (`origemDita` com `via: "equipa"`) — só sem o código da conversa.
     */
    const origemDoPedido: Record<string, unknown> = codigoDeOrigem ? { codigoDeOrigem } : {};
    const comVeioPor = aplicarVeioPor(origemDoPedido, corpo.veioPor, new Date());

    const linha = {
      serviceType,
      description,
      contactName,
      contactPhone,
      segundoContactoNome: segundo.segundoContactoNome,
      segundoContactoTelefone: segundo.segundoContactoTelefone,
      contactEmail,
      address,
      city,
      postalCode,
      floor: texto(corpo.floor, 40),
      hasElevator: texto(corpo.hasElevator, 40),
      parkingDistance: texto(corpo.parkingDistance, 40),
      urgency,
      dataAgendada,
      filesJson: fotos.length > 0 ? JSON.stringify(fotos) : null,
      estimateMin: estimativa?.estimateMinWithoutVat?.toString() ?? null,
      estimateMax: estimativa?.estimateMaxWithoutVat?.toString() ?? null,
      estimateTotal: estimativa?.estimatedPriceWithVat?.toString() ?? null,
      estimateJson: estimativa ? JSON.stringify(estimativa) : null,
      distanceKm: String(km),
      status: "sem_assistente",
      priority: "normal",
      /*
       * A origem fica marcada, e não é enfeite.
       *
       * É por ela que quem abrir a lista sabe que, neste pedido, o cliente não
       * responde sozinho: foi a CLYON que o registou e é a CLYON que negoceia
       * por ele. Sem a marca, daqui a um mês ninguém distingue este de um que
       * veio do simulador — e alguém fica à espera de uma resposta que o
       * cliente não sabe que tem de dar.
       */
      rawOrderJson: JSON.stringify({
        // Da conversa de WhatsApp conta como WhatsApp — é de lá que o pedido veio.
        origemPedido: texto(corpo.recolhaWhatsApp, 40) ? "whatsapp" : "backoffice",
        registadoPor: colab?.nome ?? null,
        ...origemDoPedido,
        address: {
          formattedAddress: coords?.moradaNormalizada ?? address,
          coordenadasAproximadas: coordsAproximadas || undefined,
          city,
          postalCode,
          // Ficam gravadas para o botão "Enviar aos profissionais" as
          // reaproveitar mais tarde — é de lá que ele as lê.
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
        },
        ...proprios.paraOJson,
      }),
      valorDesejadoCliente: arranque != null ? String(arranque) : null,
      // O que o numero MEDE: o trabalho todo, ou cada carga. Anda agarrado ao
      // valor ate ao ecra do profissional e ao do cliente -- ver
      // `base-do-preco.ts`. O que nao for uma das duas palavras vira 'total'.
      baseDoPreco: lerBase(corpo.baseDoPreco),
      precisaFatura: corpo.precisaFatura === true ? 1 : 0,
      precisaGuiaTransporte: corpo.precisaGuiaTransporte === true ? 1 : 0,
      // Os clientes do telefone entram por aqui — e são os que mais escolhem
      // dinheiro. Sem isto, a forma ficava nula exactamente para eles.
      formaDePagamento: lerForma(corpo.formaDePagamento),
      acessoTokenHash: acesso.hash,
      acessoTokenExpiraEm: acesso.expiraEm,
    };

    const id = await createSimulatorOrder(
      linha as unknown as Parameters<typeof createSimulatorOrder>[0],
    );
    // Um pedido registado por um assistente nasce como dele.
    await assumirPedidoSeLivre(id, colab);

    await appendOrderHistory(id, {
      type: "created",
      by: null,
      message:
        "Pedido registado no backoffice por " +
        (colab?.nome ?? "a equipa") +
        " (chegou por fora do site). Serviço: " +
        serviceType +
        "." +
        (arranque != null
          ? " Valor de partida: " + arranque + " €."
          : " Sem valor de partida."),
    });

    if (comVeioPor) {
      await appendOrderHistory(id, { type: "note", by: null, message: linhaDoHistoricoDoVeioPor(origemDoPedido) }).catch(() => {});
    }

    /*
     * Avaliar o alcance, e NÃO enviar.
     *
     * Enviava logo. Um pedido escrito à mão a partir de um telefonema pode ter
     * a morada, a categoria ou a zona erradas de maneiras que só se descobrem
     * quando não chega a ninguém — e descobri-lo depois de enviar é tarde: as
     * negociações estão criadas e os emails saíram.
     *
     * Agora quem regista vê a quem chegaria, confere a estimativa, e decide.
     * O envio é um segundo passo, deliberado.
     */
    /*
     * DA CONVERSA DE WHATSAPP — 07-10-2026. A recolha a meio fica ligada ao
     * pedido (um SIM atrasado já não regista outro) e o cliente recebe a
     * mesma mensagem que o assistente lhe mandaria ao registar. Passa pelo
     * portão de sempre: numa conversa entregue a uma pessoa, não sai — e o
     * ecrã di-lo, para se avisar à mão.
     */
    let avisoAoCliente: "enviado" | "nao_enviado" | null = null;
    const daConversa = texto(corpo.recolhaWhatsApp, 40);
    if (daConversa) {
      try {
        const { ligarRecolhaWhatsAppAoPedido, anexarFotosPendentesAoPedido } = await import("@/lib/db");
        await ligarRecolhaWhatsAppAoPedido(daConversa, id);
        // As fotografias que o cliente mandou na conversa, antes de haver
        // pedido — 10-10-2026. Ver `anexarFotosPendentesAoPedido`.
        const daConversaFotos = await anexarFotosPendentesAoPedido(daConversa, id).catch(() => 0);
        const { enviarTextoWhatsApp } = await import("@/lib/whatsapp-cloud");
        const { mensagemDePedidoRegistado } = await import("@/lib/whatsapp-recolha");
        avisoAoCliente = (await enviarTextoWhatsApp(
          daConversa,
          mensagemDePedidoRegistado(id, fotos.length > 0 || daConversaFotos > 0, contactName),
        ))
          ? "enviado"
          : "nao_enviado";
        await appendOrderHistory(id, {
          type: "note",
          by: null,
          message:
            "Registado a partir da conversa de WhatsApp, com o que o assistente recolheu. " +
            (avisoAoCliente === "enviado"
              ? "O cliente foi avisado por WhatsApp."
              : "O aviso ao cliente não saiu — avisar à mão."),
        });
      } catch (e) {
        console.error("[admin/pedidos/criar] ligação à conversa de WhatsApp falhou:", e);
        avisoAoCliente = "nao_enviado";
      }
    }

    let alcance: Awaited<ReturnType<typeof avaliarAlcance>> | null = null;
    if (arranque != null) {
      try {
        alcance = await avaliarAlcance({
          serviceType,
          precisaFatura: corpo.precisaFatura === true,
          precisaGuiaTransporte: corpo.precisaGuiaTransporte === true,
          city,
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          // Em dinheiro, a dívida em atraso deixa de fora (01-10-2026).
          formaDePagamento: lerForma(corpo.formaDePagamento),
        });
      } catch (e) {
        console.error("[admin/pedidos/criar] avaliacao de alcance falhou:", e);
      }
    }

    return NextResponse.json({
      ok: true,
      id,
      valorDePartida: arranque,
      estimativa: estimativa?.estimatedPriceWithVat ?? null,
      percursoKm: proprios.percursoKm,
      faltaParaOPreco: proprios.emFalta,
      distanciaKm: km,
      geocodificado: coords != null,
      geocodificadoAproximado: coordsAproximadas,
      chaveRecusada,
      motivoSemCoordenadas,
      moradaNormalizada: coords?.moradaNormalizada ?? null,
      alcance,
      avisoAoCliente,
    });
  } catch (error) {
    console.error("[admin/pedidos/criar]", error);
    return NextResponse.json({ error: "Não foi possível criar o pedido." }, { status: 500 });
  }
}
