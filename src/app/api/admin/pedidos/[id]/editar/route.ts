import { MAXIMO_DE_FOTOS_DO_PEDIDO } from "@/lib/fotografias-do-pedido";
import { NextRequest, NextResponse } from "next/server";
import { avisarCliente, avisarProfissional, avisarProfissionaisDoPedido } from "@/lib/avisos-do-backoffice";
import { lerBase } from "@/lib/base-do-preco";
import { instanteEmLisboa } from "@/lib/hora-de-lisboa";
import { requireAdmin } from "@/lib/admin-auth-helper";
import {
  emailDoPedidoMuda,
  registarEmailDoPedidoMudado,
  SO_O_ADMINISTRADOR_MUDA_O_EMAIL_DO_PEDIDO,
} from "@/lib/email-do-pedido";
import {
  getSimulatorOrderById,
  updateSimulatorOrder,
  appendOrderHistory,
} from "@/lib/db";
import { geocodificarMoradaDetalhado, geocodificarLocalidade } from "@/lib/geocodificar";
import { camposDoServico } from "@/lib/campos-do-servico";
import { avaliarAlcance } from "@/lib/distribuir-pedido";
import { urlDeAccaoDoPedido } from "@/lib/url-do-site";
import { avisarQuemTemOTrabalho } from "@/lib/avisar-quem-tem-o-trabalho";
import { lerSegundoContacto } from "@/lib/segundo-contacto";
import { fecharARuaQueChegou } from "@/lib/rua-depois-do-aceite-na-base";
import {
  retratoDoPedido,
  oQueMudou,
  mudancasPorExtenso,
  recomecarDoZero,
} from "@/lib/recomecar-do-zero";

export const runtime = "nodejs";

/**
 * Editar um pedido com os campos DA PLATAFORMA — e só esses.
 *
 * PORQUE NÃO CHEGAVA O PATCH GENÉRICO
 *
 * O PATCH de /api/admin/pedidos/[id] grava colunas às cegas: não geocodifica
 * a morada nova, não limpa o ", Portugal" da localidade, não deriva a
 * urgência da data, e não deixa nada no histórico. Editar a morada por lá
 * deixava as coordenadas ANTIGAS no rawOrderJson — o pedido mudava de rua no
 * ecrã e continuava no sítio velho para a regra do raio.
 *
 * E PORQUE NÃO SE EDITA NO PAINEL ANTIGO
 *
 * O modal dos Pedidos é o painel do modelo executante — "Aceitar pedido",
 * "Aprovar orçamento", preço final com IVA. Nada disso existe na plataforma.
 * A edição da plataforma acontece na plataforma, com os campos que os
 * profissionais vão ler.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  const { id } = await params;
  const pedidoId = Number(id);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  const pedido = await getSimulatorOrderById(pedidoId);
  if (!pedido) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });

  let corpo: Record<string, unknown>;
  try {
    corpo = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  const texto = (v: unknown, max: number): string | null => {
    if (typeof v !== "string") return null;
    const t = v.trim().slice(0, max);
    return t.length > 0 ? t : null;
  };

  /*
   * O EMAIL DO PEDIDO É DO ADMINISTRADOR — d24, 10-11-2026. É por ele que o
   * pedido aparece na conta do cliente; mudá-lo é mudar o pedido de conta. O
   * formulário manda-o sempre: só conta se for diferente do que lá está.
   */
  const emailDoPedido = emailDoPedidoMuda(
    pedido.contactEmail,
    corpo.contactEmail === undefined ? undefined : (texto(corpo.contactEmail, 200) ?? ""),
  );
  if (emailDoPedido.muda && colab?.papel !== "admin") {
    return NextResponse.json({ error: SO_O_ADMINISTRADOR_MUDA_O_EMAIL_DO_PEDIDO }, { status: 403 });
  }

  /*
   * O SEGUNDO CONTACTO — d211. Sem os campos no corpo, fica o que estava; com
   * eles, os dois ou nenhum (em branco apaga).
   */
  const mandouSegundo = corpo.segundoContactoNome !== undefined || corpo.segundoContactoTelefone !== undefined;
  const segundo = lerSegundoContacto(corpo.segundoContactoNome, corpo.segundoContactoTelefone, "backoffice");
  if (mandouSegundo && !segundo.ok) {
    return NextResponse.json({ error: segundo.erro, campo: segundo.campo }, { status: 400 });
  }

  try {
    const address = texto(corpo.address, 300);
    const postalCode = texto(corpo.postalCode, 20);
    // O ", Portugal" cai — a elegibilidade compara zonas por igualdade.
    const city = texto(corpo.city, 120)?.replace(/\s*,?\s*portugal\s*$/i, "").trim() || null;

    if (!address) {
      return NextResponse.json({ error: "A morada é obrigatória." }, { status: 400 });
    }

    // A mesma localização da criação: Google primeiro, freguesia como rede.
    const geo = await geocodificarMoradaDetalhado(address, postalCode, city);
    let coords = geo.coords;
    let coordsAproximadas = false;
    if (!coords && (postalCode || city)) {
      const aprox = await geocodificarLocalidade([postalCode, city].filter(Boolean).join(" "));
      if (aprox) {
        coords = { ...aprox, moradaNormalizada: null };
        coordsAproximadas = true;
      }
    }
    const chaveRecusada =
      geo.estado === "REQUEST_DENIED" ||
      geo.estado === "OVER_DAILY_LIMIT" ||
      geo.estado === "OVER_QUERY_LIMIT";

    // A data desejada e a urgência derivada, como na criação.
    let dataAgendada: Date | null = null;
    const dataCrua = texto(corpo.dataDesejada, 30);
    if (dataCrua) {
      // O campo escreve a hora de Lisboa sem fuso — ver `hora-de-lisboa.ts`.
      const d = instanteEmLisboa(dataCrua);
      if (d && d.getTime() > Date.now() - 3600_000) dataAgendada = d;
    }
    let urgency = texto(corpo.urgency, 40);
    if ((!urgency || urgency === "flexivel") && dataAgendada) {
      const dias = (dataAgendada.getTime() - Date.now()) / 86_400_000;
      urgency = dias < 1 ? "today" : dias < 2 ? "tomorrow" : dias < 7 ? "this_week" : "flexible";
    }

    // As fotografias, com a mesma forma do simulador.
    //
    // NÃO ENVIAR e ENVIAR VAZIO são coisas diferentes, e agora que a coluna
    // grava mesmo a diferença custa caro: sem elas o profissional propõe às
    // cegas. Quem não mandar o campo está a dizer "não mexi nas fotografias";
    // só quem mandar uma lista vazia está a dizer "tirei-as todas".
    const enviouFotografias = Array.isArray(corpo.files);
    const fotosCruas = enviouFotografias
      ? (corpo.files as Array<Record<string, unknown>>)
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

    const valorCru =
      typeof corpo.valor === "string" ? Number(corpo.valor.replace(",", ".")) : Number(corpo.valor);
    /*
     * NUM TRABALHO CLYON O VALOR NÃO SE EDITA AQUI — 07-10-2026.
     *
     * É o valor fixo da oferta, e é sobre ele que os profissionais disseram
     * «aceito». O formulário manda o campo na mesma; fica o que estava, e
     * com ele o que o valor mede (total ou por carga).
     */
    const trabalhoClyon = pedido.valorFixoClyon != null;
    if (trabalhoClyon) corpo.baseDoPreco = pedido.baseDoPreco;
    const valorDesejado = trabalhoClyon
      ? Number(pedido.valorDesejadoCliente) || null
      : Number.isFinite(valorCru) && valorCru > 0
        ? valorCru
        : null;

    // O rawOrderJson guarda as coordenadas e o retrato do pedido — funde-se,
    // não se substitui: o que lá está (origem, histórico de coordenadas,
    // fotosNaoEnviadas) não pode desaparecer por causa de uma edição.
    let raw: Record<string, unknown> = {};
    try {
      raw = pedido.rawOrderJson ? JSON.parse(pedido.rawOrderJson) : {};
    } catch {
      raw = {};
    }
    const moradaAntiga = (raw.address ?? {}) as Record<string, unknown>;
    raw.address = {
      ...moradaAntiga,
      formattedAddress: coords?.moradaNormalizada ?? address,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      coordenadasAproximadas: coordsAproximadas || undefined,
      city,
      postalCode,
    };
    // Os campos próprios do serviço, recalculados: se ele mudou a morada de
    // destino, o percurso muda, e com ele as horas e o preço.
    const proprios = await camposDoServico(
      corpo as Parameters<typeof camposDoServico>[0],
      coords ? { lat: coords.lat, lng: coords.lng } : null,
    );
    Object.assign(raw, proprios.paraOJson);
    // d209: «Pessoas na equipa» apagada no formulário (ou o serviço deixou de ser mudança) — sai do pedido.
    if ((corpo as { pessoasNaEquipa?: unknown }).pessoasNaEquipa !== undefined && proprios.paraOJson.pessoasNaEquipa == null) {
      delete raw.pessoasNaEquipa;
    }

    raw.editadoPelaClyonEm = new Date().toISOString();
    // d242: o «Veio por» corrige-se aqui — nunca por cima do clique, do código ou do que o cliente disse à Vitória.
    const { aplicarVeioPor, linhaDoHistoricoDoVeioPor } = await import("@/lib/veio-por");
    const mudouVeioPor = aplicarVeioPor(raw, corpo.veioPor, new Date());
    // d128: a distância à base da morada editada (a origem, numa mudança) — a que decide o «fora da zona».
    {
      const { kmDaBaseDoPedido } = await import("@/lib/fora-da-zona");
      const { baseDaZona } = await import("@/lib/fora-da-zona-na-base");
      const km = kmDaBaseDoPedido(texto(corpo.serviceType, 80) ?? pedido.serviceType ?? null, raw, baseDaZona());
      if (km) raw.kmDaBase = km;
      else delete raw.kmDaBase;
    }
    const { foraDaZonaDoPedido } = await import("@/lib/fora-da-zona-na-base");
    const foraAntes = await foraDaZonaDoPedido(pedido);

    // Como o pedido estava ANTES — para saber, depois de gravar, se mudou
    // alguma coisa que os profissionais leem.
    const antes = retratoDoPedido(pedido);

    await updateSimulatorOrder(pedidoId, {
      serviceType: texto(corpo.serviceType, 80) ?? pedido.serviceType,
      description: texto(corpo.description, 4000),
      contactName: texto(corpo.contactName, 120),
      contactPhone: texto(corpo.contactPhone, 30),
      segundoContactoNome: mandouSegundo && segundo.ok ? segundo.segundoContactoNome : undefined,
      segundoContactoTelefone: mandouSegundo && segundo.ok ? segundo.segundoContactoTelefone : undefined,
      // Sem o campo, fica o que estava (d24).
      contactEmail: corpo.contactEmail === undefined ? undefined : texto(corpo.contactEmail, 200),
      address,
      city,
      postalCode,
      floor: texto(corpo.floor, 40),
      hasElevator: texto(corpo.hasElevator, 40),
      parkingDistance: texto(corpo.parkingDistance, 40),
      urgency,
      dataAgendada,
      valorDesejadoCliente: valorDesejado != null ? String(valorDesejado) : null,
      // O que o numero MEDE: o trabalho todo, ou cada carga. Anda agarrado ao
      // valor ate ao ecra do profissional e ao do cliente -- ver
      // `base-do-preco.ts`. O que nao for uma das duas palavras vira 'total'.
      baseDoPreco: lerBase(corpo.baseDoPreco),
      precisaFatura: corpo.precisaFatura === true ? 1 : 0,
      filesJson: enviouFotografias ? (fotos.length > 0 ? JSON.stringify(fotos) : null) : undefined,
      rawOrderJson: JSON.stringify(raw),
      // Sem molde forcado: se um destes campos sair do tipo de
      // `updateSimulatorOrder`, isto tem de partir na compilacao em vez de
      // gravar metade do formulario e dizer que gravou tudo.
    });

    /*
     * A DESCRIÇÃO QUE A EQUIPA GRAVOU PASSA A SER A FONTE DA EQUIPA — 29-10-2026.
     * Também quando é a que o botão «Arrumar a descrição» escreveu e ela
     * aceitou: daqui em diante, o que o cliente disser junta-se a ESTE texto
     * (`fontes-da-descricao.ts`). Uma falha aqui não desfaz a edição.
     */
    try {
      const { guardarOTextoDaEquipa } = await import("@/lib/descricao-do-pedido-na-base");
      await guardarOTextoDaEquipa(
        pedido as unknown as Parameters<typeof guardarOTextoDaEquipa>[0],
        texto(corpo.description, 4000),
      );
    } catch (e) {
      console.error("[admin/pedidos/editar] fontes da descrição:", e);
    }

    if (emailDoPedido.muda) {
      await registarEmailDoPedidoMudado({
        pedidoId,
        antes: emailDoPedido.antes,
        depois: emailDoPedido.depois,
        colab,
        onde: "editar o pedido",
      });
    }

    // Fica escrito QUEM editou. Os profissionais leem o pedido da base a cada
    // abertura — uma edição muda o que eles veem, e isso não pode ser anónimo.
    const depoisDeGravar = await getSimulatorOrderById(pedidoId);
    const mudou = depoisDeGravar ? oQueMudou(antes, retratoDoPedido(depoisDeGravar)) : [];

    await appendOrderHistory(pedidoId, {
      type: "created",
      by: null,
      message:
        `Pedido editado pela CLYON (${colab?.nome ?? "equipa"}) no ecrã da plataforma` +
        (mudou.length > 0 ? ` — mudou ${mudancasPorExtenso(mudou)}.` : "."),
    });
    if (mudouVeioPor) {
      await appendOrderHistory(pedidoId, { type: "note", by: null, message: linhaDoHistoricoDoVeioPor(raw) }).catch(() => {});
    }

    /*
     * GRAVAR É RECOMEÇAR.
     *
     * "Essa função eu queria no código do pedido: quando ele fosse editado —
     * por ex. o valor, fotos ou infos dele — quando houvesse isso, ele fosse
     * salvo, passasse pelo processo de recomeçar do zero e fosse reenviado a
     * todos como novo pedido."
     *
     * Um pedido editado já não é o pedido que os profissionais viram. Eles
     * propuseram 121 € sobre uma cómoda e agora diz 30 €; propuseram sem
     * fotografias e agora há três; propuseram para um rés-do-chão e agora é um
     * oitavo andar sem elevador. As propostas antigas são respostas a uma
     * pergunta que já ninguém fez.
     *
     * Só quando muda alguma coisa que ELES leem. Corrigir um "Fatima" para
     * "Fátima" não pode matar cinco propostas a sério — o nome, o telefone e o
     * email são do cliente, e nenhum profissional os vê antes de ser
     * contratado.
     */
    // S19 (BO4): o cliente fica a saber que a CLYON mudou o pedido dele; (BO22) e os profissionais, se o que vêem mudou.
    if (mudou.length > 0) {
      await avisarCliente(pedidoId, "editado");
      await avisarProfissionaisDoPedido(pedidoId, "pedido_mudou", ["aberta", "aguarda_contratacao"]);
    }

    /*
     * FORA DA ZONA — d128: a morada corrigida para dentro do limite tira a marca
     * e o pedido segue o caminho normal; ainda fora, não recomeça nos parceiros.
     */
    const foraDepois = depoisDeGravar ? await foraDaZonaDoPedido(depoisDeGravar) : null;
    if (foraAntes && !foraDepois) {
      await appendOrderHistory(pedidoId, {
        type: "created",
        by: null,
        message: `Morada corrigida pela CLYON (${colab?.nome ?? "equipa"}): o pedido ficou dentro da zona e segue o caminho normal.`,
      }).catch(() => {});
    } else if (foraDepois) {
      await appendOrderHistory(pedidoId, {
        type: "created",
        by: null,
        message: `Continua fora da zona (${Math.round(foraDepois.km)} km de Lisboa): não vai aos parceiros até a morada estar confirmada.`,
      }).catch(() => {});
    }

    let recomeco: Awaited<ReturnType<typeof recomecarDoZero>> | null = null;
    if (mudou.length > 0 && depoisDeGravar) {
      try {
        // d128: ainda fora da zona, não recomeça nos parceiros.
        recomeco = foraDepois ? null : await recomecarDoZero(depoisDeGravar, urlDeAccaoDoPedido(req.headers));
      } catch (e) {
        // A edição já está gravada e isso não se desfaz por causa disto. O
        // ecrã fica sem a linha do recomeço, que é melhor do que dizer que
        // gravou e não ter gravado.
        console.error("[admin/pedidos/editar] recomeço falhou:", e);
      }
    }

    /*
     * E QUEM JÁ TEM O TRABALHO FICA A SABER — 07-10-2026, «sim, avisa por
     * WhatsApp». Com alguém contratado o recomeço recusa, e a data ou a morada
     * novas ficavam só na base. Ver `avisar-quem-tem-o-trabalho.ts`.
     */
    const avisoAoProfissional =
      mudou.length > 0 && depoisDeGravar
        ? await avisarQuemTemOTrabalho({
            pedido: depoisDeGravar,
            mudou,
            diaAntesDaEdicao: pedido.dataAgendada ? new Date(pedido.dataAgendada) : null,
            baseUrl: urlDeAccaoDoPedido(req.headers),
          })
        : null;

    /*
     * A RUA QUE FALTAVA (d69) CHEGOU PELA EDIÇÃO — d71, 17-11-2026: o pedido
     * deixa de estar «falta a rua» e o contratado recebe o aviso na app Pro
     * (uma vez; ver `rua-depois-do-aceite-na-base.ts`).
     */
    if (mudou.includes("address") && depoisDeGravar) {
      await fecharARuaQueChegou(pedidoId, depoisDeGravar.address, "pela equipa, no backoffice");
    }

    // O alcance com a informação NOVA — é a pergunta que se segue a qualquer
    // edição de morada: "e agora, chega a quem?"
    let alcance: Awaited<ReturnType<typeof avaliarAlcance>> | null = null;
    try {
      alcance = await avaliarAlcance({
        serviceType: texto(corpo.serviceType, 80) ?? pedido.serviceType ?? null,
        precisaFatura: corpo.precisaFatura === true,
        precisaGuiaTransporte: Number(pedido.precisaGuiaTransporte) === 1,
        city,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        // Em dinheiro, a dívida em atraso deixa de fora (01-10-2026).
        formaDePagamento: pedido.formaDePagamento,
      });
    } catch (e) {
      console.error("[admin/pedidos/editar] alcance falhou:", e);
    }

    return NextResponse.json({
      ok: true,
      id: pedidoId,
      // O enviar do editor usa-o como valor de partida; sem ele a promoção
      // caia na estimativa mesmo quando o cliente disse quanto queria pagar.
      valorDePartida: valorDesejado,
      geocodificado: coords != null,
      geocodificadoAproximado: coordsAproximadas,
      chaveRecusada,
      motivoSemCoordenadas: coords
        ? null
        : geo.estado === "SEM_CHAVE"
          ? "sem_chave"
          : chaveRecusada
            ? "chave_recusada"
            : "nao_encontrada",
      moradaNormalizada: coords?.moradaNormalizada ?? null,
      alcance,
      percursoKm: proprios.percursoKm,
      faltaParaOPreco: proprios.emFalta,
      mudou,
      mudancas: mudancasPorExtenso(mudou),
      recomeco,
      avisoAoProfissional,
    });
  } catch (error) {
    console.error("[admin/pedidos/editar]", error);
    return NextResponse.json({ error: "Erro ao editar o pedido" }, { status: 500 });
  }
}
