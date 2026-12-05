import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import {
  apagarConversaWhatsApp,
  arquivarConversaWhatsApp,
  bloquearNumeroWhatsApp,
  conversasWhatsApp,
  definirWhatsappLigado,
  desbloquearNumeroWhatsApp,
  descartarDaFilaWhatsApp,
  filaWhatsAppAtrasadas,
  filaWhatsAppDescartadas,
  filaWhatsAppPorEnviar,
  interromperNumeroWhatsApp,
  limparFilaWhatsApp,
  listarConversasArquivadasWhatsApp,
  listarNumerosBloqueadosWhatsApp,
  listarNumerosInterrompidosWhatsApp,
  listarRecolhasWhatsAppEmCurso,
  apagarRecolhaWhatsApp,
  marcarFilaWhatsAppEnviadas,
  mensagemDaFilaWhatsApp,
  mensagensDoNumeroWhatsApp,
  registarMensagemWhatsApp,
  retomarNumeroWhatsApp,
  soltarAtrasadaWhatsApp,
  whatsappLigado,
} from "@/lib/db";
import {
  canalWhatsApp,
  enviarTextoManualWhatsApp,
  linkParaEnviarAMao,
  linkParaEnviarNoWhatsAppWeb,
  numeroManualWhatsApp,
} from "@/lib/whatsapp-cloud";
import { tratarMensagemDoCliente } from "@/lib/whatsapp-negociacao";

export const runtime = "nodejs";

/**
 * UM PRAZO MAIOR DO QUE O DA PLATAFORMA POR OMISSÃO.
 *
 * Reler uma conversa pede ao Gemini que leia até sessenta linhas e devolva os
 * campos todos. Com o tempo por omissão, a função podia ser cortada a meio da
 * leitura — e aí nem a mensagem de erro certa chegava ao painel, porque não
 * havia ninguém vivo para a escrever.
 *
 * É o tecto, não a espera: as leituras normais continuam a responder em
 * segundos, e o relógio de dentro (ver `compreenderFioComMotivo`) desiste bem
 * antes disto.
 */
export const maxDuration = 60;

/**
 * O painel de controlo do WhatsApp da plataforma.
 *
 * O mesmo poder que o dono tem no Winapp, mas sobre o cérebro DAQUI:
 * desligar tudo com um gesto, entregar uma conversa a uma pessoa (e
 * devolvê-la), bloquear um contacto pessoal para sempre. O estado vive na
 * base — a Meta e a ponte do Winapp respeitam-no os dois, porque todos os
 * envios e todas as respostas perguntam primeiro ao mesmo sítio.
 */

export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;

  // Com ?telefone= devolve-se a conversa desse número — o fio inteiro.
  const telefone = req.nextUrl.searchParams.get("telefone");
  if (telefone) {
    // E o que o assistente já recolheu, para o «Criar pedido» abrir preenchido (07-10-2026).
    const { recolhaWhatsApp } = await import("@/lib/db");
    const [mensagens, gravada] = await Promise.all([
      mensagensDoNumeroWhatsApp(telefone),
      recolhaWhatsApp(telefone).catch(() => null),
    ]);
    /*
     * O «CRIAR PEDIDO» ABRE COM A CONVERSA LIDA PELAS REGRAS DE HOJE — 11-10-2026.
     *
     * O formulário do Leopoldo abriu com o que o assistente de ontem tinha
     * gravado: a morada com o acesso lá dentro e o destino em «não perguntei».
     * Uma recolha a meio relê-se aqui (`recolhaPeloFio`) e o que se leu agora
     * corrige o gravado — só para mostrar: nada se grava sem o «Reler» ou sem
     * o pedido criado. Com pedido já feito, fica o gravado.
     */
    let recolha = gravada;
    if (gravada && gravada.pedidoId == null) {
      try {
        const { fioParaLeitura, recolhaPeloFio, juntarLeituras } = await import("@/lib/reler-a-conversa");
        const fio = fioParaLeitura(mensagens as Parameters<typeof fioParaLeitura>[0]);
        const relida = recolhaPeloFio(fio);
        recolha = { ...gravada, dados: juntarLeituras(gravada.dados as never, relida.dados) };
      } catch (e) {
        console.error("[admin/whatsapp] não reli a recolha:", e);
      }
    }
    return NextResponse.json({ mensagens, recolha });
  }

  const { mesaComOTelemovelWhatsApp } = await import("@/lib/mesa-das-conversas-na-base");
  /*
   * SÓ A MESA DAS CONVERSAS — 03-11-2026 (d14, «Do nosso lado»). O cartão do
   * topo da Mesa só precisa de saber em que pé está cada conversa; o resto
   * (a fila, o arquivo, a saúde da IA) é do ecrã do WhatsApp. A mesma leitura
   * e a mesma regra (`mesa-das-conversas.ts`), com o pedido e a espera de cada
   * uma — sem o texto das mensagens.
   */
  if (req.nextUrl.searchParams.get("so") === "mesa") {
    try {
      const aMesa = await mesaComOTelemovelWhatsApp();
      return NextResponse.json({
        mesa: aMesa.linhas.map((l) => ({
          telefone: l.telefone,
          estado: l.estado,
          haSegundos: l.haSegundos,
          pedido: l.pedido ? { id: l.pedido.id, fechado: l.pedido.fechado } : null,
        })),
      });
    } catch (e) {
      console.error("[admin/whatsapp] a mesa das conversas falhou (só a mesa):", e);
      return NextResponse.json({ error: "A mesa das conversas não se leu." }, { status: 500 });
    }
  }

  const { saudeDaCompreensao, quandoAPonteVeio } = await import("@/lib/db");
  /*
   * A MESA QUE FALHA DIZ QUE FALHOU — 23-10-2026. Devolvia uma lista vazia, e
   * o painel mostrava «Ninguém à espera de resposta. 👍» — o contrário da
   * verdade, no ecrã onde a equipa vê a quem falta responder.
   */
  let mesaFalhou: string | null = null;
  const { falhasDaIa } = await import("@/lib/saude-da-ia-na-base");
  const [ligado, interrompidos, bloqueados, fila, conversas, recolhas, arquivadas, compreensao, ponteVistaEm, aMesa, atrasadas, ia, descartadas] =
    await Promise.all([
      whatsappLigado(),
      listarNumerosInterrompidosWhatsApp(),
      listarNumerosBloqueadosWhatsApp(),
      filaWhatsAppPorEnviar(50),
      // Mais fundo do que as 30 de origem: uma conversa arquivada sai da mesa
      // mas continua a contar para o limite, e o separador delas tem de ter o
      // que mostrar.
      conversasWhatsApp(80),
      listarRecolhasWhatsAppEmCurso().catch(() => []),
      listarConversasArquivadasWhatsApp().catch(() => []),
      // Quando a leitura das mensagens falhou pela última vez, e porquê.
      saudeDaCompreensao().catch(() => null),
      // Quando a ponte cá veio pela última vez — ver `ponte-viva.ts`.
      quandoAPonteVeio().catch(() => null),
      // Cada conversa, no pé em que está e porquê — ver `mesa-das-conversas.ts` (21-10-2026).
      mesaComOTelemovelWhatsApp().catch((e) => {
        console.error("[admin/whatsapp] a mesa das conversas falhou:", e);
        mesaFalhou = e instanceof Error ? e.message : String(e);
        return { linhas: [], telemovelLidoHaSegundos: null };
      }),
      // As mensagens com mais de 2 h na fila, que não saíram sozinhas (27-10-2026, d7).
      filaWhatsAppAtrasadas(50).catch(() => []),
      // O termómetro do tradutor, da leitura das conversas e das fotografias (d7).
      falhasDaIa().catch(() => []),
      // As descartadas dos últimos 7 dias, com quem e porquê (d124).
      filaWhatsAppDescartadas(7, 40).catch(() => []),
    ]);
  /*
   * NÃO CONTACTAR — d93 (23-11-2026): quem cancelou pela conversa pediu para não
   * voltar a ser contactado. Se voltar a escrever, a Mesa diz-o na conversa.
   */
  const { numerosParaNaoContactar } = await import("@/lib/nao-contactar");
  const naoContactar = await numerosParaNaoContactar(aMesa.linhas.map((l) => l.telefone)).catch(() => new Set<string>());
  /*
   * d229: o pedido de cada atrasada e o email em parte escondido — o «Enviar por
   * email» só aparece com email no pedido. O endereço inteiro nunca sai daqui.
   */
  const { contextoDasAtrasadas } = await import("@/lib/email-sem-whatsapp-na-base");
  const contexto = await contextoDasAtrasadas(atrasadas).catch(() => new Map());
  const atrasadasComEmail = atrasadas.map((m) => {
    const c = contexto.get(m.id);
    return { ...m, pedidoId: c?.pedidoId ?? null, emailMascarado: c?.emailMascarado ?? null, tipo: c?.tipo ?? null };
  });
  const mesa = aMesa.linhas.map((l) => (naoContactar.has(l.telefone) ? { ...l, naoContactar: true } : l));
  return NextResponse.json({
    ligado,
    // "meta", "ponte", "manual" (o número da CLYON à mão, sem API) ou "nenhum".
    canal: canalWhatsApp(),
    /*
     * QUANDO A PONTE CÁ VEIO. `null` = nunca, ou não se conseguiu ler.
     *
     * Vai em ISO e a régua fica do lado de quem mostra: o relógio que conta é
     * o de quem está a olhar para o ecrã, e não o do servidor que respondeu a
     * este pedido há dois minutos.
     */
    ponteVistaEm: ponteVistaEm ? ponteVistaEm.toISOString() : null,
    numeroManual: numeroManualWhatsApp(),
    // d112: as que voltaram à Vitória (24 h sem a equipa) já não são «conversas suas».
    interrompidos: interrompidos.filter((i) => !i.voltouAVitoria),
    bloqueados,
    fila,
    conversas,
    // Os números a meio da recolha de um pedido pelo assistente, e em que passo.
    recolhas,
    // As que já foram dadas por tratadas: saem da mesa, não do registo.
    arquivadas,
    // A mesa das conversas — o que falta fazer em cada uma (21-10-2026).
    mesa,
    mesaFalhou,
    // Há quanto tempo a ponte leu o telemóvel — `null` = nunca (23-10-2026).
    telemovelLidoHaSegundos: aMesa.telemovelLidoHaSegundos,
    /*
     * A SAÚDE DA COMPREENSÃO — null quando está de pé.
     *
     * Sem isto, uma conta da IA sem créditos é indistinguível de tudo estar
     * bem: o assistente volta às palavras-chave e ninguém dá por nada.
     */
    compreensao,
    atrasadas: atrasadasComEmail,
    ia,
    descartadas,
  });
}

export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  let corpo: {
    accao?: unknown;
    telefone?: unknown;
    /** Com `accao: "emLote"`: os números, e o que fazer a cada um (23-10-2026). */
    telefones?: unknown;
    deCada?: unknown;
    nota?: unknown;
    id?: unknown;
    /** Segunda fase da releitura: sem isto, ela mostra e não escreve. */
    confirmar?: unknown;
    /** A mensagem da releitura, editada por quem a vai mandar (23-10-2026). */
    texto?: unknown;
  };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const accao = typeof corpo.accao === "string" ? corpo.accao : "";
  const telefone = typeof corpo.telefone === "string" ? corpo.telefone : "";
  const nota = typeof corpo.nota === "string" ? corpo.nota : undefined;

  // Responder à mão. Passa por cima do interruptor e das entregas de
  // propósito — quem escreve aqui É a pessoa. Se não sair, a razão mais
  // comum é a janela de 24 h do WhatsApp estar fechada.
  if (accao === "responder") {
    const escrito = typeof corpo.nota === "string" ? corpo.nota.trim() : "";
    if (!escrito || telefone.replace(/\D/g, "").length < 9) {
      return NextResponse.json({ error: "Falta o número ou o texto." }, { status: 400 });
    }
    /*
     * O SINAL DA EQUIPA — 25-11-2026 (decisão d116). Responder aqui já não
     * cala a Vitória (nem as 12 h da d73): ela continua a responder ao cliente.
     * «*» na mensagem pausa-a nesta conversa, «»» fá-la retomar (o «Devolver
     * ao site»); com os dois vale o último. O sinal sai da mensagem antes de
     * ela seguir, e a mensagem que era só o sinal não sai: só se aplica a
     * pausa ou o retomar. Ver `pausa-da-vitoria.ts`.
     */
    const { sinalDaEquipa, semOSinal } = await import("@/lib/pausa-da-vitoria");
    const { aplicarOSinalDaEquipa } = await import("@/lib/pausa-da-vitoria-na-base");
    const sinal = sinalDaEquipa(escrito);
    const texto = sinal ? semOSinal(escrito) : escrito;
    if (sinal) await aplicarOSinalDaEquipa(telefone, sinal);
    if (!texto) {
      return NextResponse.json({ ok: true, sinal, enviada: false });
    }
    // À mão, sem API: a resposta não sai daqui — devolve-se o link que abre
    // o WhatsApp do número da CLYON com o texto pronto, e regista-se no fio
    // porque quem carregou vai enviá-la.
    /*
     * O «Já respondi» continua a gravar-se (d73): é ele que põe a conversa em
     * «À espera do cliente» na Mesa. Desde a d116 já não cala a Vitória.
     */
    const { marcarRespondidaWhatsApp } = await import("@/lib/db");
    if (canalWhatsApp() === "manual") {
      await registarMensagemWhatsApp(telefone, "out", texto);
      await marcarRespondidaWhatsApp(telefone, true).catch(() => {});
      return NextResponse.json({
        ok: true,
        sinal,
        manual: true,
        link: linkParaEnviarAMao(telefone, texto),
        linkWeb: linkParaEnviarNoWhatsAppWeb(telefone, texto),
      });
    }
    const saiu = await enviarTextoManualWhatsApp(telefone, texto);
    if (!saiu) {
      return NextResponse.json(
        {
          error:
            "Não saiu. Ou não há canal configurado, ou a janela de 24 horas " +
            "desde a última mensagem dele já fechou — nesse caso só um template aprovado passa.",
        },
        { status: 400 },
      );
    }
    await marcarRespondidaWhatsApp(telefone, true).catch(() => {});
    // Urgência 29-11: uma lista das propostas escrita à mão também vale como a lista enviada.
    const { gravarAListaEnviada } = await import("@/lib/listas-das-propostas-enviadas-na-base");
    await gravarAListaEnviada(telefone, texto, "resposta");
    return NextResponse.json({ ok: true, sinal });
  }

  /*
   * ENVIAR PELA CLYON — e o assistente fica com a conversa.
   *
   * "Esse botão enviar orçamento devia passar para o bot do WhatsApp enviar,
   * e continuar a conversa caso seja necessário." — 11-09-2026.
   *
   * O botão que havia abria o WhatsApp Web de quem carregava, com o texto
   * escrito: a mensagem saía do telemóvel DELE, e o assistente não ficava a
   * saber de nada. Quando o cliente respondesse «aceito» ou «150», a resposta
   * caía numa conversa que a plataforma nunca tinha começado.
   *
   * Aqui sai pelo número da CLYON, fica no fio, e o número é DEVOLVIDO ao
   * assistente — que é o que faz a frase «e continuar a conversa» valer
   * alguma coisa. Sem isso, uma conversa que estivesse entregue a uma pessoa
   * continuava entregue, e o cérebro calava-se à resposta do cliente.
   */
  if (accao === "enviarPelaClyon") {
    const texto = typeof corpo.nota === "string" ? corpo.nota.trim() : "";
    if (!texto || telefone.replace(/\D/g, "").length < 9) {
      return NextResponse.json({ error: "Falta o número ou o texto." }, { status: 400 });
    }

    // Um bloqueado não recebe nada — é a decisão que o bloqueio É, e não uma
    // que este botão possa desfazer por acidente.
    const { numeroBloqueadoWhatsApp } = await import("@/lib/db");
    if (await numeroBloqueadoWhatsApp(telefone)) {
      return NextResponse.json(
        { error: "Este número está bloqueado. Desbloqueie-o primeiro, no ecrã do WhatsApp." },
        { status: 409 },
      );
    }

    const saiu = await enviarTextoManualWhatsApp(telefone, texto);
    if (!saiu) {
      return NextResponse.json(
        {
          error:
            "Não saiu. Ou não há canal configurado, ou a janela de 24 horas desde a " +
            "última mensagem dele já fechou — nesse caso só um template aprovado passa.",
        },
        { status: 400 },
      );
    }

    await retomarNumeroWhatsApp(telefone);
    // Urgência 29-11 (o #695): a lista das propostas que saiu fica gravada com os ids — a resposta lê-se dela.
    const { gravarAListaEnviada } = await import("@/lib/listas-das-propostas-enviadas-na-base");
    await gravarAListaEnviada(telefone, texto, "mesa");
    // Foi uma pessoa a dar a conversa ao assistente: vale como «Devolver ao site» (d73).
    const { marcarDevolvidaWhatsApp } = await import("@/lib/pedido-em-curso-na-base");
    await marcarDevolvidaWhatsApp(telefone).catch(() => {});

    /*
     * O assistente só responde se o interruptor geral estiver ligado. A
     * mensagem saiu à mesma — quem carregou pediu-o — mas dizer que ele fica
     * a tratar disto, com o WhatsApp desligado, seria uma promessa falsa.
     */
    const ligado = await whatsappLigado();
    return NextResponse.json({
      ok: true,
      canal: canalWhatsApp(),
      assistenteVaiResponder: ligado,
      aviso: ligado
        ? null
        : "A mensagem saiu, mas o WhatsApp da plataforma está DESLIGADO — o assistente não vai responder ao que ele disser. Ligue-o no ecrã do WhatsApp.",
    });
  }

  /*
   * CHEGOU UMA RESPOSTA — lida no WhatsApp Web e colada aqui.
   *
   * Sem API não há webhook; este é o webhook à mão. O texto entra pelo
   * mesmo caminho da Meta e da ponte: regista-se no fio como recebido e o
   * cérebro trata-o (é ele que decide se pode falar com este número — ligado,
   * não bloqueado, não entregue, com pedido activo). O que ele responder
   * fica na fila, para sair pelo WhatsApp Web com um clique.
   */
  if (accao === "recebida") {
    const texto = typeof corpo.nota === "string" ? corpo.nota.trim() : "";
    if (!texto || telefone.replace(/\D/g, "").length < 9) {
      return NextResponse.json({ error: "Falta o número ou o texto." }, { status: 400 });
    }
    await registarMensagemWhatsApp(telefone, "in", texto).catch(() => {});
    try {
      await tratarMensagemDoCliente(telefone, { tipo: "texto", texto });
    } catch (e) {
      console.error("[admin/whatsapp recebida]", e);
      return NextResponse.json(
        { error: "Ficou registada, mas o cérebro não conseguiu tratá-la. Responda à mão." },
        { status: 500 },
      );
    }
    return NextResponse.json({ ok: true, fila: await filaWhatsAppPorEnviar(50) });
  }

  /*
   * RELER A CONVERSA — continuar de onde parámos.
   *
   * "Quando clico em Recomeçar conversa ele devia ler as mensagens anteriores
   * para recomeçar de onde parámos." O «Recomeçar do zero» apaga tudo e volta
   * a perguntar o serviço a quem já o disse; isto lê o fio, reconstrói o que
   * ele já respondeu, e pergunta só o que falta.
   *
   * DUAS FASES, E PORQUÊ. Sem `confirmar`, isto não escreve nada: devolve o
   * que percebeu e a frase que ia mandar, para quem carregou VER antes de o
   * cliente ouvir. Um campo inventado mas bem formado — um código postal com
   * quatro dígitos e três que ninguém deu — passa em todos os validadores sem
   * uma queixa, e o único guarda contra isso são olhos humanos.
   */
  if (accao === "relerConversa") {
    if (telefone.replace(/\D/g, "").length < 9) {
      return NextResponse.json({ error: "Falta o número." }, { status: 400 });
    }
    const {
      mensagensDoNumeroWhatsApp,
      recolhaWhatsApp,
      guardarRecolhaWhatsApp,
      limparFilaWhatsAppDoNumero,
    } = await import("@/lib/db");
    const { fioParaLeitura, guiaoDoFio, releituraDoFio } = await import("@/lib/reler-a-conversa");
    const { perguntaDo } = await import("@/lib/whatsapp-recolha");
    const { compreenderFioComMotivo, compreensaoDisponivel } = await import(
      "@/lib/whatsapp-compreensao",
    );
    const { pedidosDoTelefone } = await import("@/lib/whatsapp-negociacao");

    /*
     * COM PEDIDO ACTIVO, A CONVERSA É A DAS PROPOSTAS — E CONTINUA-SE NA MESMA.
     *
     * Isto devolvia 409: «a conversa dele é a das propostas, não a da recolha».
     * Estava certo e era inútil. Quem carrega no botão não está a pedir uma
     * releitura da recolha — está a pedir que o assistente CONTINUE, e para
     * isso não havia caminho nenhum no painel.
     *
     * Uma cliente escreveu «Não» às 14:22 e o assistente não respondeu. O
     * botão era o gesto certo; só não fazia nada.
     *
     * ESTE TESTE VEM PRIMEIRO, E É POR ISSO QUE ESTÁ AQUI EM CIMA.
     *
     * Estava depois do guarda da recolha, e o guarda da recolha respondia
     * antes dele: «Esta conversa já deu o pedido #317. Reler ia reabrir uma
     * recolha que está fechada.» Verdade — e a conversa dele já não é a
     * recolha, é a das propostas, com o cliente a perguntar o valor, se pode
     * ser sem factura e se o MBWay serve. Uma recolha que deu pedido é
     * exactamente o caso em que se quer continuar, e era o único que nunca
     * chegava aqui.
     *
     * Nada disto escreve na recolha — só chama o cérebro — por isso passar à
     * frente do guarda não ressuscita coisa nenhuma.
     */
    const activos = await pedidosDoTelefone(telefone);
    if (activos.length > 0) {
      const {
        whatsappLigado,
        numeroBloqueadoWhatsApp,
        numeroInterrompidoWhatsApp,
      } = await import("@/lib/db");
      const { podeContinuar, ultimaDoCliente, oQueVaiFazer } = await import(
        "@/lib/continuar-a-conversa"
      );

      const fioTodo = await mensagensDoNumeroWhatsApp(telefone, 200);
      const veredicto = podeContinuar(
        {
          ligado: await whatsappLigado(),
          bloqueado: await numeroBloqueadoWhatsApp(telefone),
          entregue: await numeroInterrompidoWhatsApp(telefone),
        },
        ultimaDoCliente(fioTodo),
      );

      /*
       * O PORQUÊ VAI JUNTO COM O NÃO.
       *
       * Um botão que não faz nada e não diz porquê manda a pessoa procurar uma
       * avaria que não existe — e o pior dos motivos, o interruptor geral
       * desligado, não se vê em lado nenhum na linha da conversa.
       */
      if (!veredicto.pode) {
        return NextResponse.json(
          { error: `${veredicto.porque} ${veredicto.comoSeResolve}` },
          { status: 409 },
        );
      }

      if (corpo.confirmar !== true) {
        return NextResponse.json({
          ok: true,
          previsao: true,
          propostas: true,
          pedido: activos[0],
          ultima: veredicto.ultima.texto,
          linhasLidas: fioTodo.length,
          mensagem: oQueVaiFazer(activos[0], veredicto.ultima.texto),
        });
      }

      const { tratarMensagemDoCliente } = await import("@/lib/whatsapp-negociacao");
      await tratarMensagemDoCliente(telefone, {
        tipo: "texto",
        texto: veredicto.ultima.texto,
      });
      return NextResponse.json({
        ok: true,
        propostas: true,
        feito: `O assistente voltou a tratar «${veredicto.ultima.texto}» no pedido #${activos[0]}.`,
      });
    }

    /*
     * O GUARDA DO pedidoId. `guardarRecolhaWhatsApp` faz
     * `ON DUPLICATE KEY UPDATE ... pedidoId = NULL`: escrever por cima de uma
     * recolha que já deu pedido RESSUSCITA-A, o número volta à lista do painel
     * e a mensagem seguinte do cliente cai outra vez na recolha.
     *
     * Daqui para baixo é tudo recolha, e é aqui que este guarda manda. Só
     * chega cá quem NÃO tem pedido activo — ou seja, a recolha deu pedido e
     * esse pedido já foi cancelado, concluído ou arquivado. Aí não há nada
     * para continuar de nenhum dos lados, e reabrir a recolha seria o pior dos
     * dois.
     */
    const guardada = await recolhaWhatsApp(telefone);
    if (guardada?.pedidoId != null) {
      return NextResponse.json(
        {
          error:
            `Esta conversa já deu o pedido #${guardada.pedidoId}, e esse pedido já não está aberto. ` +
            `Não há conversa para continuar: reabrir a recolha punha o assistente a perguntar tudo de novo.`,
        },
        { status: 409 },
      );
    }

    /*
     * O TEXTO EDITADO MANDA — 23-10-2026. *«Gostaria que essa mensagem pudesse
     * ser editada por mim, para caso ela errasse, eu pudesse editar e enviar
     * já a mensagem correcta.»* — o dono. Na segunda fase, se vier texto, é ele
     * que sai; o que se releu grava-se na mesma.
     */
    const editado = typeof corpo.texto === "string" ? corpo.texto.trim().slice(0, 4000) : "";

    const fio = fioParaLeitura(await mensagensDoNumeroWhatsApp(telefone, 200));
    if (fio.length === 0) {
      return NextResponse.json(
        { error: "Não há conversa registada para reler neste número." },
        { status: 404 },
      );
    }

    const gravado = guardada?.dados ?? {};
    /*
     * MAIS TEMPO DO QUE NA CONVERSA, E É DE PROPÓSITO.
     *
     * Os 18 s de sempre são para quando do outro lado está um cliente a olhar
     * para o WhatsApp — aí a espera é o produto. Aqui quem espera é alguém do
     * backoffice que carregou num botão e está a ver um spinner, e o fio a ler
     * são até sessenta linhas em vez de uma frase. Um prazo pensado para o
     * caso apertado era o que fazia esta leitura falhar.
     */
    const leitura = await compreenderFioComMotivo(
      guiaoDoFio(fio),
      gravado as Record<string, unknown>,
      new Date(),
      { bom: 40, reserva: 15 },
    );
    /*
     * SEM MODELO, LÊ-SE O QUE TEM FORMA PRÓPRIA.
     *
     * "Ele releu e veio com a pergunta mais feia possível — o endereço está
     * enorme à frente dele, como é que ele não leu?" — 14-09-2026.
     *
     * Com o Gemini sem quota, isto não lia NADA e limitava-se a repetir a
     * pergunta do passo onde a conversa ficou. Era honesto e era estúpido: um
     * código postal são quatro dígitos e três, e uma morada começa por «Rua».
     * Nada disso precisa de um modelo de linguagem. Ver `camposDoFioSemModelo`.
     */
    const { camposDoFioSemModelo, recolhaPeloFio, juntarLeituras, camposRecuperados, mensagemDaReleitura } =
      await import("@/lib/reler-a-conversa");
    /*
     * E A CONVERSA PASSADA OUTRA VEZ PELAS REGRAS DE HOJE — 11-10-2026.
     *
     * «Eu reli e pedi para ele criar, e ele criou assim» — o Leopoldo, com a
     * morada, o destino e a descrição como o assistente da véspera os tinha
     * gravado. Sem o Gemini, só se procurava o que FALTAVA; o que estava mal
     * ficava mal. Agora relê-se tudo (`recolhaPeloFio`), e o que se lê corrige
     * o gravado. O Gemini, quando responde, lê por cima disto.
     */
    const relida = juntarLeituras(gravado as never, recolhaPeloFio(fio).dados);
    const releuSemModelo = camposRecuperados(gravado as never, relida).length > 0;
    const semModelo = leitura.ok
      ? null
      : camposDoFioSemModelo(fio, relida as Parameters<typeof camposDoFioSemModelo>[1]);
    const campos =
      leitura.ok
        ? leitura.campos
        : semModelo && Object.keys(semModelo).length > 0
          ? semModelo
          : releuSemModelo
            ? {}
            : null;

    /*
     * SEM LEITURA NENHUMA, CONTINUA-SE NA MESMA — DE ONDE ELE PAROU.
     *
     * "Ao clicar em Reler e continuar ele deve ler tudo e continuar a conversa
     * de onde parou." — 14-09-2026, com a quota do Gemini esgotada.
     *
     * RELER e CONTINUAR são duas coisas, e só a primeira precisa do Gemini.
     * Sem ele não se reconstrói o que o cliente já respondeu — mas sabe-se
     * exactamente em que passo a recolha ficou, porque isso está gravado. O
     * botão devolvia um erro e deixava a conversa exactamente onde estava; era
     * o pior dos dois mundos: nem lia, nem continuava.
     *
     * Continua a dizer que não releu. Deixar passar por releitura o que foi só
     * repetir a pergunta punha quem carregou a acreditar que os campos tinham
     * sido recuperados.
     */
    if (!campos && guardada) {
      const passo = guardada.passo as Parameters<typeof perguntaDo>[0];
      const dados = gravado as Parameters<typeof perguntaDo>[1];
      // A retoma de sempre — o que já se sabe e a pergunta seguinte, sem se
      // apresentar outra vez (23-10-2026). Ver `mensagemDaReleitura`.
      const { mensagemDaReleitura: retoma } = await import("@/lib/reler-a-conversa");
      const proposta = retoma(dados, passo, []);

      if (corpo.confirmar !== true) {
        return NextResponse.json({
          ok: true,
          previsao: true,
          semLeitura: true,
          recuperados: [],
          passo,
          completo: false,
          linhasLidas: fio.length,
          mensagem: proposta,
        });
      }

      const { enviarTextoWhatsApp } = await import("@/lib/whatsapp-cloud");
      const saiu = await enviarTextoWhatsApp(telefone, editado || proposta);
      return NextResponse.json({
        ok: true,
        semLeitura: true,
        feito: saiu
          ? `Não consegui reler (${leitura.ok ? "" : leitura.motivo}), mas retomei a conversa no passo onde ela parou.`
          : `Não consegui reler nem falar com este número — veja se a conversa está entregue a alguém ou bloqueada.`,
      });
    }

    if (!campos) {
      /*
       * DUAS AVARIAS DIFERENTES, DUAS FRASES DIFERENTES.
       *
       * Dizia "sem chave do Gemini, ou a leitura falhou" — e quem lê aquilo
       * não sabe se tem de ir à Vercel pôr uma variável ou se basta carregar
       * outra vez. São problemas com donos diferentes.
       */
      const semChave = !compreensaoDisponivel();
      return NextResponse.json(
        {
          error: semChave
            ? "A IA (Claude, da Anthropic) não está configurada neste ambiente — falta a ANTHROPIC_API_KEY. Sem ela o assistente também não percebe texto livre: responde pela lista numerada."
            : /*
               * O MOTIVO, E NÃO UM CONVITE A IR LER REGISTOS.
               *
               * Dizia «não respondeu a tempo ou devolveu algo que não se lê» —
               * duas avarias com donos diferentes numa frase só, e uma
               * terceira (a Anthropic a recusar) que nem era mencionada. Quem
               * carrega no botão tem de saber se tenta outra vez ou se o
               * problema é de configuração.
               */
              `A leitura falhou. ${leitura.ok ? "" : leitura.motivo}`.trim(),
        },
        { status: 503 },
      );
    }

    // Sobre a releitura pelas regras de hoje; o que mudou conta-se contra o gravado.
    const lida = releituraDoFio({ gravado: relida, campos, fio });
    const recuperadosDeVerdade = camposRecuperados(gravado as never, lida.dados);
    const r = {
      ...lida,
      recuperados: recuperadosDeVerdade,
      mensagem: mensagemDaReleitura(lida.dados, lida.passo, recuperadosDeVerdade),
    };

    if (corpo.confirmar !== true) {
      return NextResponse.json({
        ok: true,
        previsao: true,
        recuperados: r.recuperados,
        passo: r.passo,
        completo: r.completo,
        mensagem: r.mensagem,
        linhasLidas: fio.length,
      });
    }

    // Não se troca uma recolha que existe por uma linha vazia.
    if (r.recuperados.length === 0 && guardada == null) {
      return NextResponse.json(
        { error: "A conversa não trouxe nada de aproveitável — não gravei nada." },
        { status: 422 },
      );
    }

    await guardarRecolhaWhatsApp(telefone, r.passo, r.dados);
    // O que estava por sair era do passo antigo.
    const riscadas = await limparFilaWhatsAppDoNumero(telefone);

    const { enviarTextoWhatsApp } = await import("@/lib/whatsapp-cloud");
    const saiu = await enviarTextoWhatsApp(telefone, editado || r.mensagem);
    return NextResponse.json({
      ok: true,
      recuperados: r.recuperados,
      passo: r.passo,
      completo: r.completo,
      mensagem: editado || r.mensagem,
      riscadas,
      /*
       * A VERDADE SOBRE O ENVIO. Pela ponte, `enviarTextoWhatsApp` devolve
       * true só por ter posto na fila — «saiu» não é «chegou». E se a conversa
       * estiver entregue a uma pessoa, bloqueada, ou o WhatsApp desligado, o
       * portão cala-a e não sai nada: dizer que sim seria um verde mentiroso.
       */
      enviada: saiu,
      aviso: saiu
        ? null
        : "Gravei o que reli, mas a mensagem não saiu — a conversa está entregue a si, bloqueada, ou o WhatsApp está desligado. Copie-a e mande-a à mão.",
    });
  }

  /*
   * LIMPAR A FILA INTEIRA.
   *
   * O irmão grande do "descartar". Quando o cérebro se repete — o mesmo menu
   * de dez serviços duas vezes para o mesmo número — o que se quer é que nada
   * daquilo saia, e não dois gestos por mensagem.
   *
   * Devolve quantas riscou: sem o número, quem carrega não sabe se apanhou o
   * que estava a ver ou se entretanto entraram mais.
   */
  /*
   * PEDIR À VITÓRIA PARA LER — 21-10-2026. Sem número: a passagem do cron,
   * já (as paradas com novidades). Com número: só essa conversa, parada ou
   * não. Ver `ler-as-conversas.ts` — fecha as que acabaram, nunca escreve.
   */
  if (accao === "lerConversas") {
    const { lerAsConversasParadas } = await import("@/lib/ler-as-conversas");
    // Doze de cada vez: esta rota tem 60 s, e cada leitura pode levar alguns.
    const r = await lerAsConversasParadas(telefone ? { telefone } : { maximo: 12 });
    return NextResponse.json({ ok: true, ...r });
  }

  if (accao === "limparFila") {
    const quantas = await limparFilaWhatsApp();
    return NextResponse.json({ ok: true, quantas });
  }

  /*
   * TESTAR A LEITURA AGORA — 12-10-2026.
   *
   * O dono desbloqueou o projeto na Google (então o Gemini) e a faixa amarela continuou lá:
   * ela só muda quando o assistente lê uma mensagem, e nenhum cliente tinha
   * escrito desde a falha. Isto lê uma frase de ensaio pelo mesmo caminho dos
   * clientes novos (`compreender`, com a escada e o termómetro), sem conversa
   * nenhuma e sem enviar nada: se correr bem, a faixa sai; se não, fica com o
   * motivo de agora.
   */
  if (accao === "testarCompreensao") {
    const { compreender, compreensaoDisponivel } = await import("@/lib/whatsapp-compreensao");
    if (!compreensaoDisponivel()) {
      return NextResponse.json({ ok: false, motivo: "Falta a ANTHROPIC_API_KEY neste ambiente." });
    }
    const lido = await compreender(
      "Bom dia, sou a Ana e tenho um sofá para levar no 2º andar",
      {},
      new Date(),
      "O que precisa de levar ou fazer?",
      [],
    );
    const { saudeDaCompreensao } = await import("@/lib/db");
    const saude = await saudeDaCompreensao().catch(() => null);
    return NextResponse.json({
      ok: lido != null,
      campos: lido ? Object.keys(lido.campos) : [],
      motivo: lido ? null : (saude?.motivo ?? "A leitura falhou sem motivo registado."),
    });
  }

  /*
   * UMA ATRASADA, ENVIADA PELA EQUIPA — 27-10-2026 (d7). Passou de 2 h na
   * fila e não saiu sozinha; quem carrega em «Enviar» decide que ainda faz
   * sentido, e a ponte leva-a na ronda seguinte. «Descartar» é o de baixo.
   */
  /*
   * d229: «ENVIAR POR EMAIL» NUMA ATRASADA. O cliente não tem WhatsApp (ou a
   * mensagem não saiu): segue pelo email do pedido, pelo remetente de sempre.
   * As propostas do mesmo pedido vão num só email, com a lista toda. A linha
   * sai da fila do WhatsApp — não sai duas vezes.
   */
  if (accao === "porEmail") {
    const { enviarAtrasadaPorEmail } = await import("@/lib/email-sem-whatsapp-na-base");
    const r = await enviarAtrasadaPorEmail(Number(corpo.id), colab ? { id: colab.id, nome: colab.nome, role: colab.papel } : null);
    if (!r.ok) return NextResponse.json({ error: r.porque }, { status: 409 });
    return NextResponse.json({ ok: true, pedidoId: r.pedidoId, mensagens: r.mensagens });
  }

  if (accao === "soltar") {
    const feito = await soltarAtrasadaWhatsApp(Number(corpo.id));
    if (!feito) {
      return NextResponse.json({ error: "Essa mensagem já não está atrasada na fila." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  // A fila, à mão: "enviada" risca a mensagem e põe-na no fio da conversa
  // como saída; "descartar" risca-a sem a registar — não chegou a sair.
  if (accao === "enviada" || accao === "descartar") {
    const id = Number(corpo.id);
    const mensagem = await mensagemDaFilaWhatsApp(id);
    if (!mensagem) {
      return NextResponse.json({ error: "Essa mensagem já não está na fila." }, { status: 404 });
    }
    if (accao === "enviada") {
      await marcarFilaWhatsAppEnviadas([mensagem.id]);
      await registarMensagemWhatsApp(mensagem.telefone, "out", mensagem.texto);
    } else {
      // d124: riscada como antes, mas com quem a descartou e porquê.
      // d225: com o motivo opcional do diálogo da página.
      const motivo = String((corpo as { motivo?: unknown }).motivo ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
      await descartarDaFilaWhatsApp(mensagem.id, colab?.nome ?? null, motivo ? `descartada pela equipa: ${motivo}` : "descartada pela equipa");
    }
    return NextResponse.json({ ok: true });
  }

  /*
   * VÁRIAS DE UMA VEZ — 23-10-2026. *«Marcar várias e excluir várias de uma
   * vez. E não só excluir: quando marcar várias, ter as opções todas que
   * criámos.»* — o dono. Uma a uma, pela mesma `naConversa` dos botões da
   * linha; uma que falhe não trava as outras, e diz-se qual e porquê.
   */
  if (accao === "emLote") {
    const deCada = typeof corpo.deCada === "string" ? corpo.deCada : "";
    if (!(ACCOES_EM_LOTE as readonly string[]).includes(deCada)) {
      return NextResponse.json({ error: "Acção desconhecida." }, { status: 400 });
    }
    if (deCada === "excluir" && colab?.papel !== "admin") {
      return NextResponse.json({ error: "Só um administrador pode excluir conversas." }, { status: 403 });
    }
    const telefones = Array.isArray(corpo.telefones)
      ? [...new Set(corpo.telefones.filter((t): t is string => typeof t === "string" && t.replace(/\D/g, "").length >= 9))]
      : [];
    if (telefones.length === 0 || telefones.length > 300) {
      return NextResponse.json({ error: "Escolha entre 1 e 300 conversas." }, { status: 400 });
    }
    const comecou = Date.now();
    const r = { feitas: 0, falhas: [] as Array<{ telefone: string; porque: string }>, pedidosApagados: [] as number[], porFazer: 0 };
    for (const [i, t] of telefones.entries()) {
      // A rota tem 60 s: o que não couber fica por fazer, e diz-se quantas.
      if (Date.now() - comecou > 45_000) {
        r.porFazer = telefones.length - i;
        break;
      }
      try {
        const feito = await naConversa(deCada, t, nota, colab?.nome ?? null);
        r.feitas += 1;
        if (feito?.pedidosApagados) r.pedidosApagados.push(...feito.pedidosApagados);
      } catch (e) {
        r.falhas.push({ telefone: t, porque: e instanceof Error ? e.message : "Não foi possível." });
      }
    }
    return NextResponse.json({ ok: true, ...r });
  }

  if (accao === "excluir" && colab?.papel !== "admin") {
    return NextResponse.json({ error: "Só um administrador pode excluir conversas." }, { status: 403 });
  }
  if ((ACCOES_EM_LOTE as readonly string[]).includes(accao) || accao === "desfazerRespondida") {
    try {
      const feito = await naConversa(accao, telefone, nota, colab?.nome ?? null);
      return NextResponse.json({ ok: true, ...(feito ?? {}) });
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "Não foi possível." }, { status: 400 });
    }
  }

  try {
    switch (accao) {
      // A recolha deste número volta ao início — para quando a conversa se
      // baralhou e a equipa quer que o assistente pergunte tudo de novo.
      case "recomecarRecolha":
        await apagarRecolhaWhatsApp(telefone);
        break;
      // Arrumar a mesa. Não apaga nada: o fio fica, e volta com "desarquivar".
      case "arquivar":
        await arquivarConversaWhatsApp(telefone, true);
        break;
      case "desarquivar":
        await arquivarConversaWhatsApp(telefone, false);
        break;
      // Fechar, reabrir, «Já respondi», guardar, devolver, assumir e excluir
      // estão em `naConversa`, mais abaixo — servem também às várias de uma vez.
      /*
       * Apagar o fio — e a recolha e a fila deste número com ele, senão a
       * conversa continuava sozinha onde já não se vê.
       *
       * O bloqueio e a entrega a uma pessoa NÃO se tocam: são decisões em
       * vigor, e apagar o registo não pode devolver a palavra ao assistente
       * sem ninguém ter pedido.
       */
      case "apagarConversa":
        await apagarConversaWhatsApp(telefone);
        break;
      case "ligar":
        await definirWhatsappLigado(true);
        break;
      case "desligar":
        await definirWhatsappLigado(false);
        break;
      case "bloquear":
        await bloquearNumeroWhatsApp(telefone, nota);
        break;
      case "desbloquear":
        await desbloquearNumeroWhatsApp(telefone);
        break;
      default:
        return NextResponse.json({ error: "Acção desconhecida." }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Não foi possível." },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true });
}

/** O que se pode fazer a várias conversas de uma vez — os botões da linha (23-10-2026). */
const ACCOES_EM_LOTE = [
  "respondida",
  "fechar",
  "reabrir",
  "guardar",
  "desguardar",
  "retomar",
  "interromper",
  "excluir",
] as const;

/**
 * Uma acção da mesa numa conversa — a mesma para o botão da linha e para as
 * várias de uma vez. Atira quando não dá, com o porquê em palavras.
 */
async function naConversa(
  accao: string,
  telefone: string,
  nota: string | undefined,
  autorNome: string | null,
): Promise<{ pedidosApagados?: number[]; pedidosQueFicam?: number[] } | null> {
  switch (accao) {
    // A mesa das conversas (21-10-2026): fechar com o porquê, reabrir, e
    // guardar para continuar com uma nota do que falta.
    case "fechar":
      await arquivarConversaWhatsApp(telefone, true, { motivo: nota ?? null, porQuem: "equipa" });
      return null;
    case "reabrir":
      await arquivarConversaWhatsApp(telefone, false);
      return null;
    // «Já respondi» — respondeu-se fora do WhatsApp; passa a «À espera do
    // cliente» até ele voltar a escrever. E desfazer (23-10-2026).
    case "respondida":
    case "desfazerRespondida": {
      const { marcarRespondidaWhatsApp } = await import("@/lib/db");
      await marcarRespondidaWhatsApp(telefone, accao === "respondida");
      return null;
    }
    case "guardar": {
      const { guardarConversaWhatsApp } = await import("@/lib/db");
      await guardarConversaWhatsApp(telefone, true, nota ?? null);
      return null;
    }
    case "desguardar": {
      const { guardarConversaWhatsApp } = await import("@/lib/db");
      await guardarConversaWhatsApp(telefone, false);
      return null;
    }
    case "interromper":
      // Foi uma pessoa, no backoffice: sem aviso à equipa (d23).
      await interromperNumeroWhatsApp(telefone, nota ?? "Pelo backoffice", "pessoa");
      return null;
    case "retomar": {
      await retomarNumeroWhatsApp(telefone);
      // «Devolver ao site» por uma pessoa: a Vitória responde já, mesmo com a equipa a ter escrito há pouco (d73).
      const { marcarDevolvidaWhatsApp } = await import("@/lib/pedido-em-curso-na-base");
      await marcarDevolvidaWhatsApp(telefone).catch(() => {});
      return null;
    }
    // Excluir: a conversa, os pedidos sem trabalho, e tudo o que a Vitória
    // sabia deste número — ver `esquecerNumeroWhatsApp` (23-10-2026).
    case "excluir": {
      const { esquecerNumeroWhatsApp } = await import("@/lib/db");
      const r = await esquecerNumeroWhatsApp(telefone, autorNome);
      return { pedidosApagados: r.pedidosApagados, pedidosQueFicam: r.pedidosQueFicam };
    }
    default:
      throw new Error("Acção desconhecida.");
  }
}
