import { NextRequest, NextResponse } from "next/server";
import { registarSemFalhar } from "@/lib/db";
import { carimbarPassagem } from "@/lib/passagens-das-rotinas";
import { correrOAssistente } from "@/lib/assistente-automatico";
import { correrAsRecolhasParadas } from "@/lib/recolhas-paradas";
import { correrOsAvisosDaEquipaNaBase } from "@/lib/avisos-a-equipa-na-base";
import { bearerConfere } from "@/lib/segredo-igual";
import { LIMITE_DA_VOLTA_MS, passoCarimbado } from "@/lib/passos-do-assistente";

export const runtime = "nodejs";

/**
 * Sessenta segundos, e não os dez por omissão.
 *
 * A passagem mais pesada de todas é a PRIMEIRA — a que sela o que já existe —
 * e é também a única que não se pode dar ao luxo de ser cortada a meio.
 * Cortada, ficaria trabalho por fazer; e o que ficasse por selar seria
 * anunciado aos clientes como novidade. A semeadura foi reescrita para caber
 * numa consulta por lote, mas o tecto do relógio tem de ser dito à mesma:
 * confiar no valor por omissão é confiar num número que ninguém escolheu.
 */
export const maxDuration = 60;

/**
 * A PASSAGEM DO ASSISTENTE — de dez em dez minutos.
 *
 * "Sempre que tenha novidade deve informar o cliente. Caso o cliente não
 * responda, deve reenviar mensagens para garantir que o pedido fique
 * finalizado." — 12-09-2026.
 *
 * O que acontece em cada passagem está em `correrOAssistente`; esta rota só
 * lhe abre a porta e escreve o que ela fez. A decisão de QUANDO falar vive nos
 * seis interruptores, não aqui: com todos em baixo esta rota corre à mesma,
 * não faz nada, e não custa nada.
 *
 * DEZ MINUTOS, E NÃO UMA VEZ POR DIA. As novidades que este cron conta são
 * sobre dinheiro à espera de uma resposta — uma proposta que fica um dia por
 * anunciar é uma proposta perdida para quem respondeu primeiro. O que se
 * protege contra o excesso não é a frequência da passagem: é a chave única de
 * cada novidade, que faz da segunda passagem uma passagem em branco.
 *
 * A HORA A QUE SE CALA está em `horaDeFalar`, e não no horário do cron. O
 * mesmo cron que não manda um lembrete às 3 da manhã continua a precisar de
 * correr nessa hora para fechar avisos a que o cliente já respondeu.
 */
export async function GET(req: NextRequest) {
  // Falha fechada: sem CRON_SECRET definido, a rota recusa. Aberta, seria um
  // endereço público que manda mensagens a clientes reais.
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron/assistente] CRON_SECRET não definido — recusado");
    return NextResponse.json({ error: "Não configurado" }, { status: 503 });
  }
  // Em tempo constante — ver segredo-igual.ts.
  if (!bearerConfere(req.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  try {
    // d33 (01-12-2026): ponte calada → um email ao dono por avaria. Nunca estraga a passagem.
    await import("@/lib/ponte-calada-na-base").then((m) => m.avisarSeAPonteCalou()).catch(() => {});
    /*
     * CADA PASSAGEM FICA CARIMBADA — 27-10-2026 (d7). Também a que não fez
     * nada e a que rebentou: é o painel «Rotinas» que diz se ela está viva.
     * O carimbo leva só contagens — as linhas têm telefones.
     */
    const { r, paradas, paradasFalharam } = await carimbarPassagem(
      "assistente",
      async () => {
    const r = await correrOAssistente();

    /*
     * Só se regista quando houve alguma coisa. Cento e quarenta e quatro
     * linhas por dia a dizer "zero" enterravam as poucas que interessam — e
     * este registo é permanente, não é um ficheiro de depuração.
     */
    const mexeu = r.novidades + r.lembretes + r.entregues + r.alertas;
    if (mexeu > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "passagem",
        resumo:
          `${r.novidades} novidade(s), ${r.lembretes} lembrete(s), ` +
          `${r.alertas} alerta(s) à equipa, ${r.entregues} conversa(s) entregue(s).`,
        detalhe: { linhas: r.linhas.slice(0, 40) },
      });
    }

    /*
     * E AS RECOLHAS PARADAS — 23-10-2026. Dez minutos sem resposta a uma
     * pergunta, passa-se à seguinte; trinta sem resposta ao resumo, o pedido
     * regista-se sozinho. Ver `recolhas-paradas.ts`. Uma falha aqui não
     * estraga a passagem do assistente.
     */
    let paradasFalharam: string | null = null;
    const paradas = await correrAsRecolhasParadas().catch((e) => {
      console.error("[cron/assistente] recolhas paradas:", e);
      paradasFalharam = e instanceof Error ? e.message : String(e);
      return { saltadas: 0, registadas: 0, seguidas: 0, linhas: [] as string[] };
    });
    // E a mensagem gentil a quem ficou calado (d25 v2, interruptor nas Configs).
    if (paradas.saltadas + paradas.registadas + paradas.seguidas > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "recolhas paradas",
        resumo: `${paradas.seguidas} mensagem(ns) gentil(is) a quem ficou calado, ${paradas.saltadas} pergunta(s) deixada(s) para depois, ${paradas.registadas} pedido(s) registado(s) sem resposta ao resumo.`,
        detalhe: { linhas: paradas.linhas.slice(0, 40) },
      });
    }

    /*
     * d223 (05-12-2026): O PEDIDO DE AVALIAÇÃO PELO WHATSAPP — depois do
     * agradecimento (que vai primeiro, num dia antes), o mesmo interruptor
     * («agradecer»). Fecha os sem resposta ao fim de 7 dias e grava as
     * respostas antigas. Nunca estraga a passagem.
     */
    await (async () => {
      const db = await import("@/lib/db");
      const { horaDeFalarAoCliente } = await import("@/lib/assistente-interruptores");
      const ligado = (await db.whatsappLigado().catch(() => false)) && (await db.interruptoresDoAssistente().catch(() => ({}) as Record<string, boolean>)).agradecer === true;
      const { correrOsPedidosDeAvaliacao } = await import("@/lib/avaliacao-pelo-whatsapp-na-base");
      const agora = new Date();
      const a = await correrOsPedidosDeAvaliacao(agora, { podeFalar: ligado, horaDeFalarAoCliente: horaDeFalarAoCliente(agora) });
      if (a.pedidos + a.lembretes + a.semResposta + a.antigas + (a.recomendacoes ?? 0) > 0) {
        await registarSemFalhar({
          acontecimento: "assistente_alerta",
          autorTipo: "assistente",
          autorNome: "pedido de avaliação (d223)",
          resumo:
            `${a.pedidos} pedido(s) de avaliação, ${a.lembretes} lembrete(s), ${a.semResposta} fechado(s) sem resposta, ${a.antigas} resposta(s) antiga(s) gravada(s).` +
            // d230: os pedidos de recomendação no Facebook (nesta passagem e ao todo).
            (a.recomendacoesAoTodo != null ? ` ${a.recomendacoes ?? 0} pedido(s) de recomendação no Facebook (${a.recomendacoesAoTodo} ao todo).` : ""),
          detalhe: { linhas: a.linhas.slice(0, 40) },
        });
      }
    })().catch((e) => console.error("[cron/assistente] pedido de avaliação:", e instanceof Error ? e.message : e));

    return { r, paradas, paradasFalharam: paradasFalharam as string | null };
      },
      (p) => ({
        ok: p.paradasFalharam == null,
        motivo: p.paradasFalharam ? `recolhas paradas: ${p.paradasFalharam}` : null,
        detalhe: {
          novidades: p.r.novidades,
          lembretes: p.r.lembretes,
          alertas: p.r.alertas,
          entregues: p.r.entregues,
          recolhasSaltadas: p.paradas.saltadas,
          recolhasRegistadas: p.paradas.registadas,
          recolhasSeguidas: p.paradas.seguidas,
        },
      }),
    );
    /*
     * OS AVISOS À EQUIPA — 10-11-2026 (d23). O que está parado no «Do nosso
     * lado» há mais de 2 h, no «Orçamentos novos» há mais de 1 h, e as conversas
     * que a Vitória entregou fora de horas: um aviso no telemóvel da equipa,
     * uma vez por espera, só das 9h às 20h. Ver `avisos-a-equipa.ts`. Uma
     * falha aqui não estraga a passagem.
     */
    const falhasDosPassos: string[] = [];
    const passo = async <T extends { linhas?: unknown[] } | null>(rotina: string, fazer: () => Promise<T>, vazio: T, limiteMs?: number) => {
      const { r, falhou } = await passoCarimbado(rotina, fazer, vazio, { limiteMs });
      if (falhou) falhasDosPassos.push(`${rotina}: ${falhou}`);
      return r;
    };
    const avisosDaEquipa = await passo("assistente-d23", () => correrOsAvisosDaEquipaNaBase(), null);
    if (avisosDaEquipa && avisosDaEquipa.enviados + avisosDaEquipa.entregasEnviadas > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "avisos à equipa",
        resumo: `${avisosDaEquipa.enviados} aviso(s) do que está parado, ${avisosDaEquipa.entregasEnviadas} conversa(s) entregue(s) anunciada(s).`,
        detalhe: { linhas: avisosDaEquipa.linhas.slice(0, 40), falhas: avisosDaEquipa.falhas.slice(0, 10) },
      });
    }
    /*
     * O AVISO DA RESPOSTA NO PEDIDO — d140 (27-11-2026). A Vitória respondeu
     * no Suporte do pedido fora das 9h–20h: o aviso curto no WhatsApp («Respondemos
     * à sua mensagem no pedido #N») sai nesta janela. Um por pedido e por dia.
     */
    const { enviarOsAvisosDoSuportePendentes } = await import("@/lib/mensagem-no-suporte-na-base");
    const doSuporte = await passo("assistente-d140", () => enviarOsAvisosDoSuportePendentes(), { enviados: 0, linhas: [] as string[] });
    if (doSuporte.enviados > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "respostas no pedido",
        resumo: `${doSuporte.enviados} aviso(s) de resposta no pedido enviado(s) ao cliente.`,
        detalhe: { linhas: doSuporte.linhas.slice(0, 40) },
      });
    }
    /*
     * A RUA DEPOIS DO ACEITE — 17-11-2026 (d69). Os pedidos só com a zona
     * aceites por outro caminho (o link, a app, a Mesa) levam a pergunta da
     * rua, uma vez; os que ficaram sem resposta há 2 h passam à equipa. Ver
     * `rua-depois-do-aceite.ts`. Uma falha aqui não estraga a passagem.
     */
    const { correrARuaDepoisDoAceite } = await import("@/lib/rua-depois-do-aceite-na-base");
    const daRua = await passo("assistente-d69", () => correrARuaDepoisDoAceite(), { linhas: [] as string[] });
    if (daRua.linhas.length > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "rua depois do aceite",
        resumo: `${daRua.linhas.length} pedido(s) sem a rua tratados: ${daRua.linhas.slice(0, 10).join("; ")}.`,
        detalhe: { linhas: daRua.linhas.slice(0, 40) },
      });
    }
    /*
     * A PERGUNTA AO PARCEIRO SEM RESPOSTA — 23-11-2026 (d97). A Vitória
     * perguntou a um parceiro uma condição do cliente e ele não respondeu em
     * 2 h (das 9h às 20h): a conversa do cliente passa a uma pessoa, com o
     * motivo no cartão. Ver `pergunta-ao-parceiro-na-base.ts`.
     */
    const { correrOsPrazosDasPerguntas } = await import("@/lib/vitoria-agente/pergunta-ao-parceiro-na-base");
    const semResposta = await passo("assistente-d97", () => correrOsPrazosDasPerguntas(), { linhas: [] as string[] });
    if (semResposta.linhas.length > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "pergunta ao parceiro",
        resumo: `${semResposta.linhas.length} pergunta(s) ao parceiro sem resposta em 2 h, passada(s) à equipa: ${semResposta.linhas.slice(0, 10).join("; ")}.`,
        detalhe: { linhas: semResposta.linhas.slice(0, 40) },
      });
    }
    /*
     * O SEGUNDO CAMINHO: O EMAIL — d229 (05-12-2026). As mensagens ao cliente
     * que não saíram pelo WhatsApp (o número não está lá, ou ficaram atrasadas)
     * seguem pelo email do pedido, das 9h às 20h, nunca ao domingo; um lembrete
     * por dia. Ver `email-sem-whatsapp.ts`.
     */
    const { correrOsEmailsSemWhatsApp } = await import("@/lib/email-sem-whatsapp-na-base");
    const porEmail = await passo("assistente-d229", () => correrOsEmailsSemWhatsApp(), { enviados: 0, linhas: [] as string[] });
    if (porEmail.linhas.length > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "email sem WhatsApp",
        resumo: `${porEmail.enviados} mensagem(ns) ao cliente por email (sem WhatsApp): ${porEmail.linhas.slice(0, 10).join("; ")}.`,
        detalhe: { linhas: porEmail.linhas.slice(0, 40) },
      });
    }
    /*
     * O VIGIA DO REGISTO — 04-12-2026 (d210, o #732). Um pedido que a Vitória
     * registou há mais de 3 min sem a mensagem do registo ao cliente passa à
     * equipa na Mesa, uma vez. Ver `vigia-do-registo.ts`.
     */
    const { correrOVigiaDoRegisto } = await import("@/lib/vigia-do-registo-na-base");
    const doRegisto = await passo("assistente-d210", () => correrOVigiaDoRegisto(), { linhas: [] as string[] });
    if (doRegisto.linhas.length > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "vigia do registo",
        resumo: `${doRegisto.linhas.length} pedido(s) registado(s) sem a mensagem ao cliente, passado(s) à equipa: ${doRegisto.linhas.slice(0, 10).join("; ")}.`,
        detalhe: { linhas: doRegisto.linhas.slice(0, 40) },
      });
    }
    /*
     * AS PAUSAS QUE SÓ FORAM NEGRITO — 04-12-2026 (d214, o #733). Uma vez: as
     * conversas pausadas pelo negrito de uma mensagem (*texto*) voltam ao site.
     * Ver `pausas-do-negrito.ts`.
     */
    const { desfazerAsPausasDoNegrito } = await import("@/lib/pausas-do-negrito-na-base");
    const doNegrito = await passo("assistente-d214", () => desfazerAsPausasDoNegrito(), { linhas: [] as string[] });
    if (doNegrito.linhas.length > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "pausas do negrito",
        resumo: `${doNegrito.linhas.length} conversa(s) pausada(s) pelo negrito voltaram ao site: ${doNegrito.linhas.slice(0, 20).join("; ")}.`,
        detalhe: { linhas: doNegrito.linhas.slice(0, 40) },
      });
    }
    /*
     * O TRABALHO SEM DIA — 27-11-2026 (d138). Contratado e sem dia (ou sem
     * hora): o aviso ao parceiro para o marcar, o lembrete no dia seguinte (d149) e, ao
     * 4.º, a conversa à equipa e o cartão vermelho. Só das 9h às 20h. Ver
     * `trabalho-sem-dia.ts`. Uma falha aqui não estraga a passagem.
     */
    const { correrOsTrabalhosSemDia } = await import("@/lib/trabalho-sem-dia-na-base");
    const semDia = await passo("assistente-d138", () => correrOsTrabalhosSemDia(), { linhas: [] as string[] });
    if (semDia.linhas.length > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "trabalhos sem dia",
        resumo: `${semDia.linhas.length} passo(s) nos trabalhos sem dia: ${semDia.linhas.slice(0, 10).join("; ")}.`,
        detalhe: { linhas: semDia.linhas.slice(0, 40) },
      });
    }
    /*
     * A VITÓRIA TRATA DO DIA DOS CONTRATADOS — 01-12-2026 (d180). Sem dia (ou
     * com o dia passado sem «Está feito»): lê a conversa, grava o dia que o
     * cliente já deu e confirma-lho, ou pede-o (até 3 vezes), ou pergunta se
     * correu bem. Só com a capacidade «Dia dos contratados» ligada. Ver
     * `dia-dos-contratados-da-vitoria.ts`. Uma falha aqui não estraga a passagem.
     */
    const { correrODiaDosContratados, resumoDasLinhas } = await import("@/lib/dia-dos-contratados-da-vitoria-na-base");
    const doDiaDosContratados = await passo(
      "assistente-d180",
      () => correrODiaDosContratados(),
      { linhas: [] as Awaited<ReturnType<typeof correrODiaDosContratados>>["linhas"] },
      LIMITE_DA_VOLTA_MS, // d34: lê a conversa com o modelo — o mesmo limite de 45 s
    );
    const passosDoDia = resumoDasLinhas(doDiaDosContratados.linhas).filter((l) => !/ espera: | não escreve: /.test(l));
    if (passosDoDia.length > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "dia dos contratados",
        resumo: `${passosDoDia.length} passo(s) no dia dos contratados: ${passosDoDia.slice(0, 10).join("; ")}.`,
        detalhe: { linhas: passosDoDia.slice(0, 40) },
      });
    }
    /*
     * OS AVISOS DO DIA DO TRABALHO — 29-11-2026 (d149). O lembrete 2 h antes
     * (nunca antes das 7h; os de antes das 8h na véspera às 20h), o «Já está
     * feito?» depois da hora e, no dia seguinte às 10h, a equipa. Ver
     * `avisos-do-dia-do-trabalho.ts`. Uma falha aqui não estraga a passagem.
     */
    const { correrOsAvisosDoDiaDoTrabalho } = await import("@/lib/avisos-do-dia-do-trabalho-na-base");
    const doDia = await passo("assistente-d149", () => correrOsAvisosDoDiaDoTrabalho(), { linhas: [] as string[] });
    if (doDia.linhas.length > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "avisos do dia do trabalho",
        resumo: `${doDia.linhas.length} aviso(s) do dia do trabalho: ${doDia.linhas.slice(0, 10).join("; ")}.`,
        detalhe: { linhas: doDia.linhas.slice(0, 40) },
      });
    }
    /*
     * d159 (29-11-2026): o aviso de TRABALHOS SOBREPOSTOS ao parceiro (o mesmo
     * parceiro, o mesmo dia, menos de 1 h entre as horas — uma vez por par e
     * por horas, das 8h às 21h) e o LEMBRETE DO DIA AO CLIENTE, com a janela de
     * chegada (−30/+30). Ver `trabalhos-sobrepostos.ts` e
     * `lembrete-do-dia-ao-cliente.ts`. Uma falha aqui não estraga a passagem.
     */
    const { correrOsAvisosDeSobreposicaoNaBase } = await import("@/lib/trabalhos-sobrepostos-na-base");
    const sobrepostos = await passo("assistente-d159", () => correrOsAvisosDeSobreposicaoNaBase(), { linhas: [] as string[] });
    const { correrOsLembretesAoClienteNaBase } = await import("@/lib/lembrete-do-dia-ao-cliente-na-base");
    const aoCliente = await passo("assistente-d159-cliente", () => correrOsLembretesAoClienteNaBase(), { linhas: [] as string[] });
    const d159 = [...sobrepostos.linhas, ...aoCliente.linhas];
    if (d159.length > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "sobrepostos e lembrete ao cliente",
        resumo: `${d159.length} aviso(s) (sobrepostos e lembrete do dia ao cliente): ${d159.slice(0, 10).join("; ")}.`,
        detalhe: { linhas: d159.slice(0, 40) },
      });
    }
    /*
     * A CONVERSA QUE VOLTOU À VITÓRIA — 25-11-2026 (d112). Respondida à mão e
     * 24 h sem a equipa: se a última mensagem do cliente ficou sem resposta, a
     * Vitória lê-a e responde (ou passa à equipa pelas regras dela), das 9h às
     * 20h e com uma mensagem automática por dia. Ver `volta-a-vitoria-na-base.ts`.
     */
    const { responderAsQueVoltaramAVitoria } = await import("@/lib/volta-a-vitoria-na-base");
    /* d34: fala com o modelo — no fim da passagem e com o limite de 45 s. */
    const voltas = await passo(
      "assistente-d112",
      () => responderAsQueVoltaramAVitoria(),
      { vistas: 0, respondidas: 0, antigas: 0, linhas: [] as string[] },
      LIMITE_DA_VOLTA_MS,
    );
    if (voltas.linhas.length > 0) {
      await registarSemFalhar({
        acontecimento: "assistente_alerta",
        autorTipo: "assistente",
        autorNome: "conversas que voltaram à Vitória",
        resumo: `${voltas.respondidas} conversa(s) que voltaram à Vitória respondida(s); ${voltas.antigas} com a última mensagem antiga, deixada(s) na Mesa.`,
        detalhe: { linhas: voltas.linhas.slice(0, 40) },
      });
    }
    return NextResponse.json({
      ok: falhasDosPassos.length === 0,
      passosFalhados: falhasDosPassos,
      avisosDoDiaDoTrabalho: doDia.linhas.length,
      trabalhosSobrepostos: sobrepostos.linhas.length,
      lembretesAoCliente: aoCliente.linhas.length,
      trabalhosSemDia: semDia.linhas.length,
      diaDosContratados: passosDoDia.length,
      ruaDepoisDoAceite: daRua.linhas.length,
      perguntasSemResposta: semResposta.linhas.length,
      ...r,
      recolhasParadas: paradas,
      paradasFalharam,
      avisosDaEquipa: avisosDaEquipa
        ? {
            emHorario: avisosDaEquipa.emHorario,
            acimaDosPrazos: avisosDaEquipa.acimaDosPrazos,
            enviados: avisosDaEquipa.enviados,
            entregasEnviadas: avisosDaEquipa.entregasEnviadas,
            semNinguem: avisosDaEquipa.semNinguem,
            falhas: avisosDaEquipa.falhas.length,
          }
        : null,
    });
  } catch (error) {
    console.error("[cron/assistente]", error);
    return NextResponse.json({ error: "Erro na passagem do assistente" }, { status: 500 });
  }
}
