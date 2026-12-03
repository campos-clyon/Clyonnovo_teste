import crypto from "node:crypto";
import { numeroParaWhatsApp } from "./link-de-whatsapp";
import { TELEFONE_DA_CLYON_DIGITOS } from "./telefone-da-clyon";
import type { Lingua } from "./lingua-do-cliente";
import { enviarPelaMeta, registarErroDaMeta } from "./whatsapp-pela-meta";
import { urlDeImagemDoWhatsApp } from "./imagens-do-whatsapp";

/**
 * O WhatsApp como ecrã do cliente — o transporte, e só ele.
 *
 * A VISÃO, nas palavras dele: "seria como se o site falasse com o cliente,
 * como se o WhatsApp fosse a tela do cliente no site, onde ele pode receber
 * as propostas, contrapropor, aceitar e até escolher data — tudo falando com
 * o site". Hoje é ele a escrever as propostas à mão no WhatsApp pessoal.
 *
 * Este ficheiro fala com a API OFICIAL (Meta Cloud API) e nada mais: enviar
 * texto, enviar botões, validar a assinatura do webhook. A decisão de QUANDO
 * falar e O QUE fazer com as respostas vive noutro sítio — o motor da
 * negociação não sabe que o WhatsApp existe, como nunca soube que o browser
 * existia.
 *
 * DOIS CAMINHOS PARA FORA, POR ESTA ORDEM:
 *
 * 1. A Cloud API da Meta, quando as quatro variáveis dela existem — é a via
 *    oficial, com botões interactivos e sem risco para o número.
 * 2. A PONTE do Winapp, quando só PONTE_WHATSAPP_SEGREDO existe: as mensagens
 *    ficam na fila (whatsappFila) e o Winapp — que corre no PC com o WhatsApp
 *    emparelhado via whatsapp-web.js — vem buscá-las e envia-as. Os botões
 *    degradam para instruções SIM/NÃO em texto, porque esse canal não tem
 *    botões. AVISO ASSUMIDO: o whatsapp-web.js viola os termos do WhatsApp e
 *    o número pode ser banido; é o canal que a CLYON já usa hoje no Winapp, e
 *    a decisão de o usar é do dono. No dia em que a Meta estiver configurada,
 *    a via 1 passa a mandar sozinha — nada mais muda.
 *
 * FALHA FECHADA: sem nenhuma das duas, tudo aqui devolve false sem lançar —
 * o site funciona como antes, e o painel continua a ser o caminho.
 */

const API = "https://graph.facebook.com/v21.0";

export function whatsappConfigurado(): boolean {
  return Boolean(
    process.env.WHATSAPP_TOKEN &&
      process.env.WHATSAPP_PHONE_NUMBER_ID &&
      process.env.WHATSAPP_VERIFY_TOKEN &&
      process.env.WHATSAPP_APP_SECRET,
  );
}

/** A ponte do Winapp está combinada? (O segredo é o aperto de mão dela.) */
export function ponteConfigurada(): boolean {
  return Boolean(process.env.PONTE_WHATSAPP_SEGREDO);
}

/**
 * O TERCEIRO CAMINHO: O NÚMERO À MÃO.
 *
 * "Também quero que ative o WhatsApp no painel sem a API por agora, pois
 * ainda não temos a API da Meta. Vamos ativar o número 931632622 por
 * enquanto." — 09-09-2026.
 *
 * Sem Meta e sem ponte, o site não tinha por onde falar: tudo devolvia false
 * e o cérebro calava-se. Agora há um caminho de pessoas: o que o cérebro
 * escreve fica na fila, e o painel mostra cada mensagem com um botão que
 * abre o WhatsApp do número da CLYON já com o texto e o destinatário — quem
 * está no backoffice carrega em enviar e marca como enviada. Não é
 * automático, mas é o que se faz hoje à mão, sem a pessoa ter de escrever
 * as propostas.
 *
 * O QUE NÃO FAZ SOZINHO: ler respostas. Sem API não há webhook; o que o
 * cliente responder chega ao WhatsApp Web (ou ao telemóvel) e não ao site.
 * Quem está no painel cola-a em "Chegou uma resposta" e o cérebro trata-a
 * como se tivesse entrado pela API — a resposta dele fica na fila, para sair
 * pelo WhatsApp Web com um clique.
 *
 * O número é o da CLYON, público em todo o site. Muda-se com
 * WHATSAPP_NUMERO_MANUAL; "off" desliga este caminho. A Meta e a ponte, quando
 * existirem, mandam sobre isto sem mais nada mudar.
 */
export const NUMERO_MANUAL_POR_OMISSAO = TELEFONE_DA_CLYON_DIGITOS;

export function numeroManualWhatsApp(): string | null {
  const bruto = (process.env.WHATSAPP_NUMERO_MANUAL ?? "").trim();
  if (bruto.toLowerCase() === "off") return null;
  const digitos = telefoneParaWhatsApp(bruto || NUMERO_MANUAL_POR_OMISSAO);
  return digitos.length >= 9 ? digitos : null;
}

/** O caminho à mão está de pé? Só quando não há nenhum automático. */
export function manualActivo(): boolean {
  return !whatsappConfigurado() && !ponteConfigurada() && numeroManualWhatsApp() !== null;
}

export type CanalWhatsApp = "meta" | "ponte" | "manual" | "nenhum";

/** Por onde saem as mensagens hoje — o painel diz isto em letras grandes. */
export function canalWhatsApp(): CanalWhatsApp {
  if (whatsappConfigurado()) return "meta";
  if (ponteConfigurada()) return "ponte";
  if (manualActivo()) return "manual";
  return "nenhum";
}

/**
 * O link que abre o WhatsApp já com o destinatário e o texto — o gesto do
 * caminho à mão. Os dois links vão pela regra de todo o backoffice
 * (`numeroParaWhatsApp`, 26-10-2026); o envio pela API e pela ponte continua
 * no `telefoneParaWhatsApp`, que responde ao número por onde a pessoa falou.
 */
export function linkParaEnviarAMao(para: string, texto: string): string {
  return `https://wa.me/${numeroParaWhatsApp(para) ?? ""}?text=${encodeURIComponent(texto)}`;
}

/**
 * O mesmo gesto, mas no WhatsApp Web do computador — "ative usando o WhatsApp
 * Web por enquanto", 09-09-2026. O wa.me no PC pergunta primeiro se quer
 * abrir a aplicação; este endereço vai direito à conversa no separador do
 * web.whatsapp.com, onde o número da CLYON está emparelhado.
 */
export function linkParaEnviarNoWhatsAppWeb(para: string, texto: string): string {
  return `https://web.whatsapp.com/send?phone=${numeroParaWhatsApp(para) ?? ""}&text=${encodeURIComponent(texto)}`;
}

/** Há ALGUM caminho para falar com o cliente por WhatsApp? */
export function whatsappActivo(): boolean {
  return whatsappConfigurado() || ponteConfigurada() || manualActivo();
}

/** Normaliza um telefone para o formato da API: dígitos, com indicativo. */
export function telefoneParaWhatsApp(telefone: string): string {
  const digitos = telefone.replace(/\D/g, "");
  // Nove dígitos a começar em 9: número português sem indicativo.
  if (/^9\d{8}$/.test(digitos)) return `351${digitos}`;
  return digitos;
}

/**
 * O MESMO, MAS EXIGENTE: só telemóveis, ou nada.
 *
 * `telefoneParaWhatsApp` devolve o que lhe derem quando não reconhece —
 * `219876543` sai tal e qual, sem indicativo — e faz bem: quem responde a
 * alguém responde ao número por onde ele falou, seja ele qual for.
 *
 * AQUI É AO CONTRÁRIO, e a diferença é quem começa a conversa. Estes avisos
 * são o PRIMEIRO contacto, para uma lista de números que foram recolhidos como
 * «contacto de trabalho» e nunca como «WhatsApp»: a inscrição aceita fixos
 * (`^[239]\d{8}$`) e a coluna é gravada em cru. Mandar um primeiro contacto
 * para um fixo de Lisboa sem indicativo não falha em silêncio — chega a outra
 * pessoa qualquer, com o nome de um cliente e um valor dentro.
 *
 * Na dúvida, não se envia. É por isso que devolve `null` e não uma tentativa.
 */
export function telemovelParaWhatsApp(telefone: string | null | undefined): string | null {
  if (typeof telefone !== "string") return null;
  const digitos = telefone.replace(/\D/g, "");
  if (/^9\d{8}$/.test(digitos)) return `351${digitos}`;
  if (/^3519\d{8}$/.test(digitos)) return digitos;
  // 00351… é como muita gente guarda o número na agenda.
  if (/^003519\d{8}$/.test(digitos)) return digitos.slice(2);
  return null;
}

async function enviar(corpo: Record<string, unknown>): Promise<boolean> {
  // d5 (21-11-2026): as quatro variáveis não chegam — os envios só passam para a Meta com o interruptor «WhatsApp pela Meta» ligado.
  if (!whatsappConfigurado() || !(await enviarPelaMeta())) return false;
  try {
    const res = await fetch(
      `${API}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        },
        body: JSON.stringify({ messaging_product: "whatsapp", ...corpo }),
      },
    );
    if (!res.ok) {
      // O corpo do erro da Meta diz porquê (janela de 24 h fechada, template
      // em falta, número não registado) — sem ele, cada falha é um mistério.
      const detalhe = (await res.text()).slice(0, 300);
      console.error("[whatsapp] envio falhou", res.status, detalhe);
      // d5: o erro da Meta fica marcado no registo e o painel mostra-o.
      await registarErroDaMeta(res.status, detalhe);
      return false;
    }
    return true;
  } catch (e) {
    console.error("[whatsapp] envio falhou", e);
    return false;
  }
}

/** Deixa a mensagem na fila para o Winapp a vir buscar. */
async function porNaFila(para: string, texto: string): Promise<boolean> {
  try {
    const { guardarNaFilaWhatsApp, atrasoDeRespostaDoAssistente } = await import("@/lib/db");
    /*
     * O TEMPO DE RESPOSTA DO ASSISTENTE, e é só aqui que ele existe.
     *
     * A linha entra na fila com uma hora a partir da qual pode sair; a ponte,
     * que vem buscá-la de poucos em poucos segundos, não a leva antes disso.
     * Ninguém dorme à espera e não há cron novo — o atraso é o intervalo entre
     * duas rondas de quem já estava a passar.
     *
     * Falhar a ler devolve zero, que é responder já: o comportamento de sempre.
     */
    const atraso = await atrasoDeRespostaDoAssistente().catch(() => 0);
    await guardarNaFilaWhatsApp(telefoneParaWhatsApp(para), texto.slice(0, 4096), atraso);
    return true;
  } catch (e) {
    console.error("[whatsapp] fila falhou", e);
    return false;
  }
}

/** O gesto do painel manda em tudo: desligado, bloqueado ou interrompido — cala. */
async function autorizadoAFalarCom(para: string): Promise<boolean> {
  try {
    const { podeOWhatsAppFalarCom } = await import("@/lib/db");
    return await podeOWhatsAppFalarCom(telefoneParaWhatsApp(para));
  } catch {
    return false;
  }
}

/** O que saiu fica no registo — é o que faz o painel mostrar a conversa. */
async function registarSaida(para: string, texto: string): Promise<void> {
  try {
    const { registarMensagemWhatsApp } = await import("@/lib/db");
    await registarMensagemWhatsApp(telefoneParaWhatsApp(para), "out", texto);
  } catch {
    // O registo nunca pode impedir a mensagem — já saiu.
  }
}

/** O caminho comum dos envios de texto: canal, e registo se saiu. */
/**
 * O TECLADO DE QUEM ESTÁ DO OUTRO LADO.
 *
 * "Usa caracteres especiais sem precisar." As mensagens saíam com aspas
 * angulares («»), travessões longos (—) e pontos médios (·) — sinais de
 * tipografia de livro que ninguém escreve num telemóvel, e que num balão de
 * WhatsApp denunciam imediatamente que do outro lado está uma máquina.
 *
 * Aqui e não em cada frase: este é o estrangulamento por onde sai TUDO —
 * recolha, releitura e negociação, pelos três canais. Corrigir as trinta e
 * tal frases uma a uma deixava sempre a próxima por corrigir.
 *
 * Os acentos ficam, claro: «não» é português, «—» é tipografia.
 *
 * ⚠️ SÓ OS ESPAÇOS À VOLTA, E NUNCA A MUDANÇA DE LINHA — 10-10-2026. Era
 * `\s*—\s*`, e o `\s` também come o «\n»: no resumo do Maximiano, «estacionar à
 * porta: —» seguido da linha «Quando: Sim» saiu colado numa linha só —
 * «estacionar à porta: - Quando: Sim».
 */
export function paraTeclado(texto: string): string {
  return texto
    .replace(/[«»“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[ \t]*[—–][ \t]*/g, " - ")
    .replace(/[ \t]*·[ \t]*/g, ", ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/…/g, "...")
    .replace(/ /g, " ");
}

/**
 * A MENSAGEM NA LÍNGUA DE QUEM A VAI LER.
 *
 * "O bot devia adaptar a língua do cliente, ele está a ignorar que o cliente
 * não sabe português." — 14-09-2026.
 *
 * Está aqui, e não nos trinta e cinco sítios que escrevem para o cliente, por
 * uma razão só: por aqui passa TUDO — a recolha, as propostas, o assistente
 * automático, e o que o painel escreve à mão. Posta na composição, cada
 * mensagem nova que alguém acrescentasse nascia outra vez em português, e
 * ninguém se lembraria porquê.
 *
 * O que se REGISTA é o português. O fio do painel tem de continuar legível
 * para quem atende — se ficasse a tradução, uma conversa em francês passava a
 * ser ilegível dos dois lados.
 */
async function naLinguaDoCliente(para: string, texto: string): Promise<string> {
  try {
    const { linguaDoNumero } = await import("./db");
    const lingua = await linguaDoNumero(para);
    if (!lingua) return texto;
    const { traduzirParaOCliente } = await import("./traduzir-para-o-cliente");
    return await traduzirParaOCliente(texto, lingua);
  } catch (e) {
    // Traduzir é um extra. Falhar devolve o português, que é o que sempre saiu.
    console.error("[whatsapp/lingua] não traduzi:", e instanceof Error ? e.message : e);
    return texto;
  }
}

/**
 * Os títulos dos botões, um a um, com o tecto dos 20 caracteres a mandar.
 *
 * O `id` não se traduz nunca: é o que volta no webhook e diz qual foi
 * carregado. Traduzi-lo partia a leitura da resposta — e partia-a só para os
 * clientes estrangeiros, que é a avaria mais difícil de encontrar.
 */
async function botoesNaLinguaDoCliente(
  para: string,
  botoes: Array<{ id: string; titulo: string }>,
): Promise<Array<{ id: string; titulo: string }>> {
  try {
    const { linguaDoNumero } = await import("./db");
    const lingua = await linguaDoNumero(para);
    if (!lingua) return botoes;
    const { traduzirTituloDeBotao } = await import("./traduzir-para-o-cliente");
    return await Promise.all(
      botoes.map(async (b) => ({ id: b.id, titulo: await traduzirTituloDeBotao(b.titulo, lingua) })),
    );
  } catch (e) {
    console.error("[whatsapp/lingua] botões em português:", e instanceof Error ? e.message : e);
    return botoes;
  }
}

/**
 * A MENSAGEM DA VITÓRIA NA LÍNGUA DO CLIENTE — OU NADA — 28-10-2026 (decisão
 * d35).
 *
 * *«Tradutor: 2 falha(s) desde a última que correu bem — as mensagens a
 * clientes estrangeiros saem em português.»* Um cliente que tinha pedido
 * «Do you speak English?» levou o resumo, a fatura e as confirmações em
 * português, e a equipa teve de escrever à mão. Agora, se o tradutor falhar,
 * saem as traduções fixas e revistas; e se a mensagem não tiver tradução
 * fixa, não sai: devolve-se a língua, e quem chama passa a conversa à equipa.
 *
 * Só a Vitória passa por aqui. O que uma pessoa escreve à mão, e os avisos,
 * continuam a sair em português no pior caso (`naLinguaDoCliente`).
 */
async function naLinguaDoClienteOuNada(
  para: string,
  texto: string,
): Promise<{ texto: string; semTraducao?: undefined } | { texto?: undefined; semTraducao: Lingua }> {
  let lingua: Lingua | null = null;
  try {
    const { linguaDoNumero } = await import("./db");
    lingua = await linguaDoNumero(para);
  } catch {
    // Sem saber a língua, é a de sempre — o português.
    return { texto };
  }
  if (!lingua || lingua === "pt") return { texto };
  try {
    const { traduzirSemLinguaErrada } = await import("./traduzir-para-o-cliente");
    const traduzido = await traduzirSemLinguaErrada(texto, lingua);
    return traduzido != null ? { texto: traduzido } : { semTraducao: lingua };
  } catch (e) {
    console.error("[whatsapp/lingua] não traduzi:", e instanceof Error ? e.message : e);
    const { traducaoFixa } = await import("./traducoes-fixas-da-vitoria");
    const fixa = traducaoFixa(texto, lingua);
    return fixa != null ? { texto: fixa } : { semTraducao: lingua };
  }
}

/**
 * SEM TRADUÇÃO, A CONVERSA PASSA À EQUIPA — e o painel di-lo (28-10-2026, d35).
 * A mensagem não sai em português a um cliente estrangeiro: a equipa assume e
 * escreve-lhe na língua dele. O termómetro do tradutor já contou a falha.
 */
async function passarAEquipaSemTraducao(para: string, lingua: Lingua): Promise<void> {
  const { NOME_DA_LINGUA } = await import("./lingua-do-cliente");
  console.warn(`[whatsapp/lingua] sem tradução para …${para.slice(-3)} (${lingua}): a conversa passa à equipa`);
  try {
    const { interromperNumeroWhatsApp } = await import("./db");
    await interromperNumeroWhatsApp(
      para,
      `O tradutor falhou e a mensagem da Vitória não tem tradução fixa — responder à mão, em ${NOME_DA_LINGUA[lingua]}`,
    );
  } catch (e) {
    console.error("[whatsapp/lingua] não consegui passar a conversa à equipa:", e instanceof Error ? e.message : e);
  }
}

/** `semLinguaErrada` — a Vitória: sem tradução, não sai e passa à equipa (28-10-2026, d35). */
async function enviarTextoPorCanal(para: string, texto: string, opcoes: { semLinguaErrada?: boolean } = {}): Promise<boolean> {
  const emPortugues = paraTeclado(texto);
  if (!opcoes.semLinguaErrada) texto = paraTeclado(await naLinguaDoCliente(para, emPortugues));
  else {
    const r = await naLinguaDoClienteOuNada(para, emPortugues);
    if (r.semTraducao) {
      await passarAEquipaSemTraducao(para, r.semTraducao);
      return false;
    }
    texto = paraTeclado(r.texto ?? emPortugues);
  }
  let saiu = false;
  if (whatsappConfigurado() && (await enviarPelaMeta())) {
    saiu = await enviar({
      to: telefoneParaWhatsApp(para),
      type: "text",
      text: { body: texto.slice(0, 4096), preview_url: false },
    });
  } else if (ponteConfigurada()) {
    saiu = await porNaFila(para, texto);
  } else if (manualActivo()) {
    // À mão: fica na fila para o painel, e só se regista como saída quando
    // alguém a marcar como enviada — antes disso ainda não saiu de lado nenhum.
    return porNaFila(para, texto);
  }
  // O REGISTO FICA EM PORTUGUÊS. É o fio que quem atende lê no painel, e uma
  // conversa em francês guardada em francês é ilegível dos dois lados.
  if (saiu) await registarSaida(para, emPortugues);
  return saiu;
}

/**
 * O CÉREBRO NÃO DIZ A MESMA COISA DUAS VEZES.
 *
 * "O assistente continua a fazer perguntas repetidas." Numa conversa só, a
 * 14-09-2026: «Qual é a morada?» duas vezes no mesmo minuto, e «Com quem estou
 * a falar?» quatro vezes em cinco minutos — enquanto o cliente respondia.
 *
 * O guarda está AQUI e não em cada sítio que escreve, porque são dezenas e
 * qualquer um novo nasceria sem ele. E está em `enviarTextoWhatsApp` — a porta
 * do cérebro — e não em `enviarTextoPorCanal`, que é por onde passa também o
 * que uma PESSOA escreve no painel: se ela decidir repetir-se, é uma decisão
 * dela e ninguém lha tira.
 *
 * DEVOLVE `true` quando engole. A mensagem ESTÁ no telemóvel dele — foi
 * entregue há dois minutos — e devolver `false` faria as reservas do
 * assistente (`podeContarPelaPrimeiraVez`) libertarem-se e tentarem outra vez,
 * num ciclo que só produzia mais cópias.
 */
export async function enviarTextoWhatsApp(para: string, texto: string): Promise<boolean> {
  if (!(await autorizadoAFalarCom(para))) return false;

  /*
   * A PERGUNTA QUE JÁ NÃO SERVE CALA-SE — 27-10-2026 (decisão d2). Se ele
   * escreveu outra mensagem enquanto se pensava nesta resposta, quem responde
   * é a execução dessa mensagem, com as duas lidas juntas. Ver
   * `calarAPerguntaPorChegarOutra`. Sem rajada em curso, ou a base a falhar,
   * fala-se como sempre.
   */
  try {
    const { rajadaEmCurso, mesmoNumero } = await import("@/lib/rajada-em-curso");
    const rajada = rajadaEmCurso();
    const { calarAPerguntaPorChegarOutra, eUmaPerguntaNossa } = await import("@/lib/rajada-do-whatsapp");
    // Só as perguntas do pedido (a morada, a carrinha, a fatura…): a negociação tem as suas regras.
    const { passoDaPergunta } = await import("@/lib/reler-a-conversa");
    if (rajada && mesmoNumero(rajada.telefone, para) && eUmaPerguntaNossa(texto) && passoDaPergunta(texto) != null) {
      const { mensagensComIdDoNumeroWhatsApp } = await import("@/lib/db");
      const fio = await mensagensComIdDoNumeroWhatsApp(para, 40);
      if (calarAPerguntaPorChegarOutra(texto, rajada.ultimaLida, fio)) {
        console.warn(`[whatsapp] calei uma pergunta para …${para.slice(-3)}: chegou outra mensagem entretanto`);
        return true;
      }
    }
  } catch {
    /* sem saber, fala — é o comportamento de antes */
  }

  /*
   * NUNCA REPETIR — 21-11-2026 (decisão d73, o caso A). A responder ao
   * cliente (a rajada dele em curso), a mensagem igual ou quase igual à última
   * que lhe saiu da Vitória não sai outra vez: ele ouviu-a, respondeu, e
   * ouvi-la de novo é o que o fez dizer «Já expliquei». A conversa passa à
   * equipa, com a frase curta (uma vez). Uma cortesia repetida («De nada…»)
   * só não se repete. Fora de uma rajada vale a guarda de baixo, que engole a
   * cópia exacta.
   */
  try {
    const { rajadaEmCurso, mesmoNumero } = await import("@/lib/rajada-em-curso");
    const rajada = rajadaEmCurso();
    if (rajada && mesmoNumero(rajada.telefone, para)) {
      const d73 = await import("@/lib/pedido-em-curso");
      const { saidasDoNumeroWhatsApp, interromperNumeroWhatsApp } = await import("@/lib/db");
      const ultimas = await saidasDoNumeroWhatsApp(para, 5);
      /*
       * d194 (02-12-2026, o #718): uma pergunta da recolha repetida sai à
       * primeira POR OUTRAS PALAVRAS, com o que ele disse guardado nas notas do
       * rascunho, e a conversa segue; só à segunda repetição seguida passa à
       * equipa. Ver `oQueFazerAoRepetir`.
       */
      const { passoDaPergunta } = await import("@/lib/reler-a-conversa");
      const repeticao = d73.oQueFazerAoRepetir(paraTeclado(texto), ultimas, passoDaPergunta);
      if (repeticao.tipo === "calar") {
        console.warn(`[whatsapp] não repeti a última mensagem para …${para.slice(-3)} (d73)`);
        return true;
      }
      if (repeticao.tipo === "reformular") {
        console.warn(`[whatsapp] a pergunta repetida saiu por outras palavras para …${para.slice(-3)} (d194)`);
        try {
          const { mensagensComIdDoNumeroWhatsApp, recolhaWhatsApp, guardarRecolhaWhatsApp } = await import("@/lib/db");
          const recolha = await recolhaWhatsApp(para);
          if (recolha && recolha.pedidoId == null) {
            const disse = d73.oQueEleDisseDepoisDaUltima(await mensagensComIdDoNumeroWhatsApp(para, 20));
            if (d73.guardarOQueEleDisse(recolha.dados, disse)) {
              await guardarRecolhaWhatsApp(para, recolha.passo, recolha.dados);
            }
          }
        } catch {
          /* a pergunta sai na mesma */
        }
        return enviarTextoPorCanal(para, repeticao.texto, { semLinguaErrada: true });
      }
      if (repeticao.tipo === "equipa") {
        console.warn(`[whatsapp] não repeti a última mensagem para …${para.slice(-3)} (d73)`);
        if (!d73.repeteAUltima(paraTeclado(d73.PASSEI_A_EQUIPA), ultimas)) {
          await enviarTextoPorCanal(para, d73.PASSEI_A_EQUIPA, { semLinguaErrada: true });
        }
        await interromperNumeroWhatsApp(telefoneParaWhatsApp(para), d73.MOTIVO_DE_NAO_REPETIR).catch(() => {});
        return true;
      }
    }
  } catch {
    /* sem memória, fala — é o comportamento de antes */
  }

  try {
    const { jaFoiDito, MINUTOS_SEM_REPETIR_A_MESMA } = await import("@/lib/nao-repetir");
    const { saidasDoNumeroWhatsApp } = await import("@/lib/db");
    /*
     * SO AS SAIDAS — as fotografias dele nao podem empurrar o que eu disse.
     *
     * Lia-se a conversa toda, vinte linhas nos dois sentidos. A Elvira mandou
     * dezasseis fotografias de uma vez (30-09-2026): as vinte encheram-se com
     * as fotos dela, a pergunta de ha um minuto caiu para fora da janela, e a
     * guarda deixou passar a repeticao que estava mesmo ali.
     */
    const recentes = await saidasDoNumeroWhatsApp(para, 20);
    // O que fica gravado é a forma `paraTeclado` — comparar a de origem nunca
    // bate, e foi assim que a primeira versão desta guarda não disparou uma
    // única vez.
    if (jaFoiDito(paraTeclado(texto), recentes, new Date(), MINUTOS_SEM_REPETIR_A_MESMA / 60)) {
      // Nem o número inteiro nem o texto: a mensagem fala do pedido de alguém
      // (nome, morada), e os registos não são sítio para isso.
      console.warn(
        `[whatsapp] engoli uma repetição para …${para.slice(-3)} (${texto.length} caracteres)`,
      );
      return true;
    }
  } catch {
    /* sem memória, fala — é o comportamento de antes */
  }

  // A Vitória nunca escreve na língua errada: sem tradução, passa à equipa (28-10-2026, d35).
  return enviarTextoPorCanal(para, texto, { semLinguaErrada: true });
}

/**
 * O envio À MÃO, do painel. NÃO passa pelo portão de propósito: o portão
 * cala o CÉREBRO (interruptor, bloqueio, conversa entregue) — aqui quem
 * escreve é a pessoa, e a pessoa manda no portão, não o contrário. O único
 * não que resta é o do próprio WhatsApp (janela de 24 h fechada).
 */
export async function enviarTextoManualWhatsApp(
  para: string,
  texto: string,
  /**
   * d88 (23-11-2026, o #659): o orçamento — o do «Enviar pela CLYON» e o que a
   * Vitória envia sozinha — sai na língua da conversa ou não sai, nunca em
   * português a quem escreve noutra língua (`lingua-da-conversa.ts`).
   */
  opcoes: { semLinguaErrada?: boolean } = {},
): Promise<boolean> {
  if (opcoes.semLinguaErrada === true) return enviarTextoPorCanal(para, texto, { semLinguaErrada: true });
  return enviarTextoPorCanal(para, texto);
}

/**
 * EDITA A MENSAGEM DAS PROPOSTAS QUE JÁ SAIU — d208 (CEO e dono, 03-12-2026).
 * Só pela ponte (a API da Meta não edita): a edição entra na fila com o id do
 * WhatsApp da mensagem, o texto novo e a linha curta para o caso de a edição
 * falhar — os dois na língua da conversa, como o orçamento (sem tradução, não
 * se edita: devolve false e quem chama manda a linha curta pelo caminho de
 * sempre). O fio muda quando a edição sai (`registarAsEdicoesQueSairam`).
 */
export async function editarMensagemDasPropostasWhatsApp(
  para: string,
  waId: string,
  a: { antigoPt: string; novoPt: string; seFalharPt: string },
): Promise<boolean> {
  try {
    // Pela Meta não se edita: só a ponte (o mesmo interruptor da d5 decide o canal).
    const pelaMeta = whatsappConfigurado() ? await enviarPelaMeta() : false;
    if (!waId.trim() || pelaMeta || !ponteConfigurada()) return false;
    const novoPt = paraTeclado(a.novoPt);
    const seFalharPt = paraTeclado(a.seFalharPt);
    const novo = await naLinguaDoClienteOuNada(para, novoPt);
    const curta = await naLinguaDoClienteOuNada(para, seFalharPt);
    if (novo.semTraducao || curta.semTraducao) return false;
    const { guardarEdicaoNaFilaWhatsApp } = await import("@/lib/db");
    await guardarEdicaoNaFilaWhatsApp(
      telefoneParaWhatsApp(para),
      waId,
      paraTeclado(novo.texto ?? novoPt),
      paraTeclado(curta.texto ?? seFalharPt),
      { antigoPt: a.antigoPt, novoPt, seFalharPt },
    );
    return true;
  } catch (e) {
    console.error("[whatsapp] a edição não entrou na fila:", e instanceof Error ? e.message : e);
    return false;
  }
}

/**
 * UM AVISO QUE A PESSOA PEDIU — pedido novo, trabalho de hoje.
 *
 * *«Os pros que activaram não recebem nada.»* — 29-09-2026.
 *
 * Passava por `enviarTextoWhatsApp`, cujo portão recusa as conversas
 * ENTREGUES A UMA PESSOA. A ponte entrega uma conversa sempre que alguém da
 * CLYON escreve à mão a esse número — e a equipa fala com os profissionais
 * pelo WhatsApp todos os dias. Os avisos morriam todos à porta.
 *
 * A entrega cala o CÉREBRO numa conversa que uma pessoa está a ter. Um aviso
 * que o profissional ligou no painel dele não é cérebro a conversar: é a
 * notícia que ele pediu. Aqui valem só o WhatsApp ligado e o número não estar
 * bloqueado (`podeAvisarONumeroWhatsApp`); a vontade dele é vista antes, e
 * «parar» continua a desligá-la.
 *
 * E a MESMA guarda contra repetições do resto: o mesmo texto no mesmo número
 * em poucos minutos não sai duas vezes.
 */
export async function enviarAvisoWhatsApp(
  para: string,
  texto: string,
  /**
   * d63 (18-11-2026): os lembretes da validade falam pela Vitória — na língua do
   * cliente ou nada (o tradutor, depois as traduções fixas; sem nenhuma, passa à
   * equipa). O #603, uma cliente inglesa, levou o lembrete em português.
   */
  opcoes: { semLinguaErrada?: boolean } = {},
): Promise<boolean> {
  try {
    const { podeAvisarONumeroWhatsApp } = await import("@/lib/db");
    if (!(await podeAvisarONumeroWhatsApp(telefoneParaWhatsApp(para)))) return false;
  } catch {
    return false;
  }
  try {
    const { jaFoiDito, MINUTOS_SEM_REPETIR_A_MESMA } = await import("@/lib/nao-repetir");
    const { saidasDoNumeroWhatsApp } = await import("@/lib/db");
    // So as saidas, pela razao escrita em `enviarTextoWhatsApp`.
    const recentes = await saidasDoNumeroWhatsApp(para, 20);
    if (jaFoiDito(paraTeclado(texto), recentes, new Date(), MINUTOS_SEM_REPETIR_A_MESMA / 60)) {
      return true;
    }
  } catch {
    // A guarda é uma cortesia; sem ela, o aviso sai na mesma.
  }
  return enviarTextoPorCanal(para, texto, { semLinguaErrada: opcoes.semLinguaErrada === true });
}

/**
 * Mensagem com botões de resposta — o "ecrã" da negociação.
 *
 * Três botões no máximo (limite da API), 20 caracteres por título. O id de
 * cada botão volta intacto no webhook: é lá que se codifica a acção e a
 * negociação ("ct:123" = contratar a #123), para a resposta não depender de
 * interpretar texto livre.
 */
export async function enviarBotoesWhatsApp(
  para: string,
  texto: string,
  botoes: Array<{ id: string; titulo: string }>,
): Promise<boolean> {
  if (!(await autorizadoAFalarCom(para))) return false;

  /*
   * O corpo traduz-se; os TÍTULOS dos botões traduzem-se um a um e só se
   * couberem nos 20 caracteres da API. Ver `traduzirTituloDeBotao`: um título
   * grande de mais não encurta o botão, faz a Meta recusar a MENSAGEM INTEIRA.
   * O `id` nunca se toca — é ele que volta no webhook e diz o que carregaram.
   */
  const emPortugues = texto;
  const botoesPT = botoes.slice(0, 3);
  botoes = await botoesNaLinguaDoCliente(para, botoesPT);
  // O corpo é da Vitória: sem tradução, não sai — passa à equipa (28-10-2026, d35).
  const corpo = await naLinguaDoClienteOuNada(para, texto);
  if (corpo.semTraducao) {
    await passarAEquipaSemTraducao(para, corpo.semTraducao);
    return false;
  }
  texto = corpo.texto ?? texto;

  if (whatsappConfigurado() && (await enviarPelaMeta())) {
    const saiu = await enviar({
      to: telefoneParaWhatsApp(para),
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: texto.slice(0, 1024) },
        action: {
          buttons: botoes.slice(0, 3).map((b) => ({
            type: "reply",
            reply: { id: b.id.slice(0, 256), title: b.titulo.slice(0, 20) },
          })),
        },
      },
    });
    if (saiu) {
      // Em português, como o texto: é o fio que o painel mostra.
      await registarSaida(
        para,
        `${emPortugues}\n[botões: ${botoesPT.map((b) => b.titulo).join(" · ")}]`,
      );
    }
    return saiu;
  }
  if (ponteConfigurada()) {
    /*
     * Pela ponte não há botões — o whatsapp-web não os tem.
     *
     * ANTES ACRESCENTAVA-SE UM MANUAL DE INSTRUÇÕES: «Para "Fechar 300 €",
     * responda SIM. Para "Recusar", responda NÃO.» Ensinar o cliente a falar
     * por palavras-chave é a conversa de máquina que se quer acabar — e era
     * preciso porque do lado de cá só se liam expressões regulares.
     *
     * Deixou de ser. A mensagem convida a escrever à vontade, e quem lê a
     * resposta é o Gemini (ver `traduzirParaAMaquina` em whatsapp-negociacao).
     * O texto vai como foi escrito.
     */
    const degradado = texto;
    const saiu = await porNaFila(para, degradado);
    if (saiu) await registarSaida(para, emPortugues);
    return saiu;
  }
  if (manualActivo()) {
    // À mão também não há botões — e, pela mesma razão da ponte, também não
    // há manual de instruções: vai o texto, e a resposta lê-se do outro lado.
    return porNaFila(para, texto);
  }
  return false;
}

/**
 * UMA IMAGEM POR URL, DO PAINEL — d164 (30-11-2026): a viatura da proposta por
 * carga, logo a seguir ao texto. O mesmo caminho do envio à mão
 * (`enviarTextoManualWhatsApp`): a Meta, se estiver ligada; senão a fila da
 * ponte, com o MESMO atraso que o texto levou (nunca sai antes dele); à mão
 * não há imagem. A legenda vai na língua do cliente, como o texto.
 *
 * NUNCA ATIRA e nunca bloqueia nada: devolve false e regista porquê. Quem
 * chama já mandou o texto, e o texto vale sozinho.
 */
export async function enviarImagemManualWhatsApp(para: string, url: string, legenda = ""): Promise<boolean> {
  try {
    // d189: só imagens de sítios nossos (o site e o Vercel Blob público).
    const daClyon = urlDeImagemDoWhatsApp(url);
    if (!daClyon) {
      console.error("[whatsapp] a imagem não saiu (endereço fora dos sítios permitidos)");
      return false;
    }
    url = daClyon;
    const emPortugues = paraTeclado(legenda.trim());
    const traduzida = emPortugues ? paraTeclado(await naLinguaDoCliente(para, emPortugues)) : "";
    let saiu = false;
    if (whatsappConfigurado() && (await enviarPelaMeta())) {
      saiu = await enviar({
        to: telefoneParaWhatsApp(para),
        type: "image",
        image: traduzida ? { link: url, caption: traduzida.slice(0, 1024) } : { link: url },
      });
    } else if (ponteConfigurada()) {
      const { guardarImagemNaFilaWhatsApp, atrasoDeRespostaDoAssistente } = await import("@/lib/db");
      const atraso = await atrasoDeRespostaDoAssistente().catch(() => 0);
      await guardarImagemNaFilaWhatsApp(telefoneParaWhatsApp(para), url, traduzida, atraso);
      saiu = true;
    }
    // No fio fica em português, com a marca da imagem (como as que chegam).
    if (saiu) await registarSaida(para, `[imagem]${emPortugues ? ` ${emPortugues}` : ""}`);
    else console.error("[whatsapp] a imagem não saiu (sem canal para imagens):", url);
    return saiu;
  } catch (e) {
    console.error("[whatsapp] a imagem não saiu:", e instanceof Error ? e.message : e);
    return false;
  }
}

/**
 * A assinatura do webhook — sem ela, qualquer pessoa que descubra o endereço
 * "responde" pelos clientes. A Meta assina cada entrega com HMAC-SHA256 do
 * corpo cru; compara-se em tempo constante.
 */
export function assinaturaValida(corpoCru: string, cabecalho: string | null): boolean {
  const segredo = process.env.WHATSAPP_APP_SECRET;
  if (!segredo || !cabecalho?.startsWith("sha256=")) return false;
  const esperada = crypto.createHmac("sha256", segredo).update(corpoCru, "utf8").digest("hex");
  const recebida = cabecalho.slice("sha256=".length);
  try {
    return crypto.timingSafeEqual(Buffer.from(esperada, "hex"), Buffer.from(recebida, "hex"));
  } catch {
    return false;
  }
}
