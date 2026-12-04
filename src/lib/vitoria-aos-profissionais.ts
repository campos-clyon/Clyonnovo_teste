import {
  DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO,
  novoModeloEmVigor,
} from "./novo-modelo";
import { NADA_A_PAGAR_AGORA_NO_NOVO_MODELO } from "./aviso-de-oferta-clyon";
import { PAGAR_O_VALOR_EM_ATRASO } from "./valor-em-atraso";
import { ATENDIMENTO_POR_EXTENSO, emHorarioDeAtendimento, quandoSeResponde } from "./horario-de-atendimento";
import {
  ENTRAR_E_PALAVRA_PASSE,
  ETIQUETA_DO_GMAIL_DO_TESTE,
  GMAIL_RECEBIDO,
  IPHONE_USA_O_PAINEL,
  PARAR_E_VOLTAR_A_RECEBER_AVISOS,
  FATURAS_DO_TRABALHO_RESPOSTA,
  FOLHA_DE_HORAS_RESPOSTA,
  PEDIR_O_GMAIL,
  QUANDO_RESPONDEM,
  REGIME_DE_IVA_OBRIGATORIO_TEXTO,
  textoSemPedidos,
} from "./textos-aos-parceiros";
import { CONTRATADOS_ATE_CURTA, FATURA_UNICA_DESDE, FATURA_UNICA_DESDE_DIA_E_MES } from "./taxas-plataforma";

/** O dia da fatura única, da constante (nunca escrito à mão): é o «dia 16» que um parceiro pergunta. */
const DIA_DA_FATURA_UNICA = String(FATURA_UNICA_DESDE.getUTCDate());
const FALA_DO_DIA_DA_FATURA_UNICA = new RegExp(`\\bdia ${DIA_DA_FATURA_UNICA}\\b|\\b${DIA_DA_FATURA_UNICA} de dezembro\\b`);

/**
 * A VITÓRIA RESPONDE AOS PROFISSIONAIS — d21 (CEO e dono, 13-11-2026). Puro.
 *
 * Com o modelo de 15-11 (o cliente paga ao profissional, o profissional passa à
 * CLYON a taxa da plataforma e o IVA dela) as perguntas de dinheiro dos
 * profissionais repetem-se: a quem pago, a taxa, a referência, o stand-by, o
 * IBAN, o regime de IVA. Duas coisas, as duas só a quem tem ficha de
 * profissional (o telefone da ficha, o mesmo critério do separador
 * «Profissionais» da mesa):
 *
 *   1. AS 9 PERGUNTAS DE DINHEIRO — as respostas revistas pelo CEO
 *      (relatório ceo-d21-respostas-revistas, 13-11-2026), com o valor lido da
 *      carteira dele (a taxa, o IVA dela, o total e o valor em atraso). A voz é
 *      a da equipa («diga-nos», «geramos»); «valor em atraso», nunca «dívida».
 *      A Vitória nunca dá nem muda dados bancários: diz onde se mudam, e mais
 *      nada. O que não reconhece passa à equipa, como hoje.
 *   2. FORA DE HORAS — quem escreve fora do horário de atendimento
 *      (`horario-de-atendimento.ts`) fica a saber quando lhe respondem. Uma vez
 *      por conversa e por noite.
 *
 * ⚠️ SÓ ACTUA COM AS DUAS CHAVES: a data do modelo (15-11-2026,
 * `novoModeloEmVigor`) E o interruptor «Vitória: respostas automáticas aos
 * profissionais» nas Configs, DESLIGADO por omissão — são respostas
 * automáticas a pessoas reais, e o dono confirma-as na conversa com o CEO.
 * Sem as duas, tudo fica como estava (`decidirARespostaAoProfissional` devolve
 * «como_antes»).
 */

export type PerguntaDeDinheiro =
  | "quem_me_paga"
  | "pagar_a_taxa"
  | "referencia_nao_da"
  | "quando_pago_a_referencia"
  | "stand_by"
  | "iban_e_mbway"
  | "regime_de_iva"
  | "pagou_em_dinheiro"
  | "cliente_nao_pagou"
  | "como_sao_escolhidos";

export const PERGUNTAS_DE_DINHEIRO: readonly PerguntaDeDinheiro[] = [
  "quem_me_paga",
  "pagar_a_taxa",
  "referencia_nao_da",
  "quando_pago_a_referencia",
  "stand_by",
  "iban_e_mbway",
  "regime_de_iva",
  "pagou_em_dinheiro",
  "cliente_nao_pagou",
  "como_sao_escolhidos",
];

/**
 * OS TEMAS NOVOS DA d10 (27-11-2026) — o que um parceiro pergunta sobre a app e
 * sobre os pedidos, para além do dinheiro. Cada um tem a sua frase em
 * `textos-aos-parceiros.ts` (a mesma da Ajuda do painel e da app).
 */
export type TemaDaApp =
  | "sem_pedidos"
  | "entrar_e_palavra_passe"
  | "iphone"
  | "gmail_do_teste"
  | "quando_respondem"
  | "parar_e_voltar"
  // d55/d57 (04-12-2026): as faturas do trabalho e a folha de horas, com a frase única da Ajuda.
  | "fatura_unica"
  | "folha_de_horas";

export const TEMAS_DA_APP: readonly TemaDaApp[] = [
  "sem_pedidos",
  "entrar_e_palavra_passe",
  "iphone",
  "gmail_do_teste",
  "quando_respondem",
  "parar_e_voltar",
  "fatura_unica",
  "folha_de_horas",
];

export type TemaDoParceiro = PerguntaDeDinheiro | TemaDaApp;

/** O título do interruptor nas Configs — o nome que o dono confirma. */
export const NOME_DO_INTERRUPTOR = "Vitória: respostas automáticas aos profissionais";

/** O que se lê da carteira dele para dizer os valores. */
export type ValoresDaCarteira = {
  /** Os valores da taxa por pagar, um por trabalho (modelo de 15-11). */
  porPagar: Array<{ pedidoId: number | null; taxa: number; ivaDaTaxa: number; total: number }>;
  /** A soma do que está em atraso (mais de 4 dias) — o que põe a conta em stand-by. */
  emAtraso: number;
};

export const SEM_VALORES: ValoresDaCarteira = { porPagar: [], emAtraso: 0 };

const semAcentos = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** «30,75 €» */
function euros(v: number): string {
  return `${(Math.round(v * 100) / 100).toFixed(2).replace(".", ",")} €`;
}

/** Um IBAN escrito na mensagem (PT50 e os dígitos, com ou sem espaços). */
const UM_IBAN = /\b[A-Z]{2}\d{2}(?:[ .-]?\d{4}){4,7}(?:[ .-]?\d{1,4})?\b/i;

/**
 * QUAL DAS 9 É — ou `null`. Lê-se a mensagem inteira sem acentos; a ordem
 * conta: «a referência não dá» antes de «como pago a taxa», e «pagou-me em
 * dinheiro sem IVA» antes de «quem me paga».
 */
export function qualPerguntaDeDinheiro(texto: string): PerguntaDeDinheiro | null {
  const t = semAcentos(texto);
  if (!t) return null;

  // 3. A referência não dá.
  if (
    /\b(referencia|ref\.?|multibanco)\b/.test(t) &&
    /\b(nao (da|deu|funciona|funcionou|passa|passou|aceita|aceitou|entra|entrou|consigo|consegui)|erro|invalida|expirou|expirada|caducou|rejeitad)/.test(t)
  )
    return "referencia_nao_da";

  // 3b. Quando pago a referência (d4, 24-11-2026): agora nada; chega com o trabalho confirmado.
  if (
    /\b(referencia|ref\.?|multibanco|entidade|taxa)\b/.test(t) &&
    /\b(quando|ate quando|que dia|prazo|ja (tenho|devo|preciso|posso))\b/.test(t)
  )
    return "quando_pago_a_referencia";

  // 4. O stand-by / a conta bloqueada.
  if (
    /\bstand ?-?by\b|\bstandby\b/.test(t) ||
    /\bconta\b.*\b(bloquead|suspens|parad|congelad)/.test(t) ||
    /\b(bloquead[oa]s?|bloquearam|suspenderam)\b/.test(t) ||
    /\b(nao|ja nao) (consigo|posso|me deixa) (aceitar|enviar|mandar|propor|fazer) (a |as |uma |nenhuma )?(oferta|proposta|pedido|trabalho)/.test(t) ||
    /\bvalor em atraso\b/.test(t)
  )
    return "stand_by";

  // 7. O cliente pagou-me em dinheiro (e sem IVA, ou outro valor).
  if (
    /\b(cliente|ele|ela|me)\b.*\bpag(ou|aram)(-me)?\b.*\b(dinheiro|numerario|em mao|sem iva|menos|outro valor)\b/.test(t) ||
    /\bpag(ou|aram)-me\b.*\b(dinheiro|sem iva|menos)\b/.test(t)
  )
    return "pagou_em_dinheiro";

  // 8. O cliente ainda não me pagou.
  if (
    /\b(cliente|ele|ela)\b.*\b(ainda )?nao (me )?(pagou|paga|quer pagar|pagaram|transferiu)\b/.test(t) ||
    /\bnao (me )?(pagaram|pagou)\b/.test(t) ||
    /\b(ainda )?nao recebi (o pagamento|o dinheiro|nada)( do cliente)?\b/.test(t)
  )
    return "cliente_nao_pagou";

  // 6. O regime de IVA.
  if (/\bregime (de )?iva\b|\bisent[oa]s?\b|\bart(igo|\.)? ?53\b|\b(porque|para que) (e que )?(me )?pedem o iva\b|\bregime do iva\b|\b(tenho|preciso) de (confirmar|indicar|escolher|dizer) (o )?(meu )?(regime|tipo de fatura)\b/.test(t))
    return "regime_de_iva";

  // 5. O IBAN, o titular, o MB WAY (e um IBAN escrito na mensagem).
  if (UM_IBAN.test(texto) || /\b(iban|nib|titular( da conta)?|dados bancarios|dados para receber)\b/.test(t) || /\bmb ?way\b/.test(t))
    return "iban_e_mbway";

  // 2. Como pago a taxa (e quanto é).
  if (
    /\b(taxa|comissao|iva da taxa|taxa da plataforma)\b/.test(t) &&
    /\b(como|onde|quando|quanto|qual|pagar|pago|pagamos|pagos?|paga-se|devo|tenho de)\b/.test(t)
  )
    return "pagar_a_taxa";
  if (/\b(quanto|o que) (e que )?(devo|tenho (de|que) pagar)( a clyon)?\b/.test(t)) return "pagar_a_taxa";

  // 1. Quem me paga.
  if (
    /\bquem (e que )?(me )?paga\b/.test(t) ||
    /\ba quem (e que )?(pago|se paga|devo pagar)\b/.test(t) ||
    /\bcomo (e que )?(vou )?(recebo|receber|sou pago|me pagam)\b/.test(t) ||
    /\b(quem|como) (e que )?paga (o|os) (trabalho|trabalhos|servico|servicos)\b/.test(t) ||
    /\b(o cliente )?paga-me (a mim|diretamente|directamente)\b/.test(t) ||
    /\b(recebo|receber) (do|pelo|directamente do|diretamente do) cliente\b/.test(t)
  )
    return "quem_me_paga";

  // 9. Como são escolhidos os profissionais.
  if (
    /\bcomo (e que )?(sao|e) (escolhid|selecionad|seleccionad|atribuid|distribuid)/.test(t) ||
    /\b(quem|como) (e que )?(escolhe|decide)\b.*\b(profissional|proposta|pedido|trabalho)/.test(t) ||
    /\b(porque|porque e que) (nao )?(fico|ganho|consigo)( com)? (os |nenhum |mais )?trabalhos?\b/.test(t) ||
    /\bcomo (e que )?(ganho|consigo|fico com|recebo) (mais )?(trabalhos|pedidos)\b/.test(t)
  )
    return "como_sao_escolhidos";

  return null;
}

/** Um Gmail escrito na mensagem. */
const UM_GMAIL = /[\w.+-]+@(?:gmail|googlemail)\.com\b/i;

/**
 * QUAL É O TEMA — as 10 de dinheiro e os 8 da app (6 da d10, mais a fatura única e a folha de horas). O Gmail do teste
 * primeiro (traz um endereço), depois o dinheiro, depois os da app; a mesma
 * ordem decide os que se parecem («não recebo pedidos» nunca é «como sou
 * escolhido»). Lê a mensagem inteira, sem acentos. `null`: passa à equipa.
 */
export function qualTemaDoParceiro(texto: string): TemaDoParceiro | null {
  const t = semAcentos(texto);
  if (!t) return null;

  // O Gmail para a lista dos testadores: um endereço Gmail, ou a Play a dizer que o item não está disponível.
  if (UM_GMAIL.test(texto) || /\b(este )?item nao (esta|fica|aparece) disponivel\b|\bnao esta disponivel (no|para o) (meu )?(pais|telemovel|dispositivo)\b/.test(t))
    return "gmail_do_teste";

  // d57: a folha de horas (antes do dinheiro: «não me deixa dar por feito» não é a conta bloqueada).
  if (
    /\bfolha de horas\b/.test(t) ||
    /\b(nao|nunca) (me )?(deixa|deixou|consigo|consegui|da para|posso)\b.*\bdar (o trabalho |a mudanca )?por (feito|concluid[oa]|terminad[oa]|fechad[oa])\b/.test(t) ||
    /\b(como|onde|quando) (e que )?(se )?(preencho|preencher|preenche|ponho|registo|lanco|meto)\b.*\bhoras\b/.test(t) ||
    /\bpreench\w* (as |a folha das )?horas\b/.test(t)
  )
    return "folha_de_horas";

  // d55: quantas faturas, que fatura, que IVA cobrar, o dia 16 (a fatura única). O regime (isenção) vem do dinheiro.
  const f = t.replace(/factur/g, "fatur");
  if (
    !/\b(regime|isent[oa]s?|art(igo|\.)? ?53)\b/.test(f) &&
    (/\b(que|qual|quantas?|quantos?|quais)\b.{0,25}\bfaturas?\b/.test(f) ||
      /\b(uma so|so uma|unica|duas|dupla) faturas?\b|\bfaturas? (unica|so|dupla)\b/.test(f) ||
      /\bque iva (cobro|devo cobrar|ponho|passo|aplico|levo)\b|\b(cobro|ponho|passo) (o )?iva\b/.test(f) ||
      (FALA_DO_DIA_DA_FATURA_UNICA.test(f) && /\b(que|o que|muda|mudou|acontece|a partir|fatur\w*|iva)\b/.test(f)))
  )
    return "fatura_unica";

  const dinheiro = qualPerguntaDeDinheiro(texto);
  if (dinheiro) return dinheiro;

  // iPhone (e o resto da Apple): a app é só Android.
  if (/\b(iphone|ipad|ios|apple|app store)\b/.test(t)) return "iphone";

  // Quando respondem.
  if (
    /\bquando (e que )?(me )?(vao )?(respond|atend|vou ter resposta|tenho resposta|vem a resposta)/.test(t) ||
    /\b(a que horas|que horas) (abrem|atendem|respondem|funcionam)\b/.test(t) ||
    /\bhorario (de )?(atendimento|resposta|funcionamento)\b|\bqual (e )?o horario\b/.test(t) ||
    /\bquanto tempo (demora|demoram|levam|leva|e que demora)( a| para)? respond/.test(t) ||
    /\b(ainda )?nao (me )?(responderam|respondeu|responde)\b.*\b(quando|prazo)\b/.test(t)
  )
    return "quando_respondem";

  // Parar e voltar a receber os avisos (WhatsApp ou notificações).
  const falaDeAvisos = /\b(avisos?|notificacoes|notificacao|mensagens? (de|dos) pedidos?|alertas?)\b/.test(t);
  if (
    falaDeAvisos &&
    /\b(parar|paro|pare|parem|desligar|desligo|desativar|desativo|desactivar|desactivo|deixar de|deixei de|nao quero (mais )?(receber)?|voltar|volto|religar|reativar|reactivar|ativar|activar|ligar|ligo|voltei|nao (me )?(recebo|recebi|chegam|chega|aparecem|aparece))\b/.test(t)
  )
    return "parar_e_voltar";

  // Entrar na app / no painel e a palavra-passe.
  if (
    /\b(palavra[- ]?passe|password|senha)\b/.test(t) ||
    /\b(nao )?(consigo|consegui|posso|deixa|da para) (entrar|iniciar sessao|fazer login|fazer o login|aceder|abrir a (app|conta))\b/.test(t) ||
    /\bnao (entra|entro|abre|deixa entrar)\b/.test(t) ||
    /\bcomo (e que )?(entro|faco login|inicio sessao|acedo)\b/.test(t) ||
    /\b(login|iniciar sessao|entrar na (app|conta|plataforma|clyon pro))\b/.test(t)
  )
    return "entrar_e_palavra_passe";

  // Não me aparecem pedidos.
  if (
    /\bnao (me )?(recebo|recebi|chegam|chega|aparecem|aparece|vejo|vi|entram|entra|tenho|tive)\b.*\b(pedidos?|trabalhos?)\b/.test(t) ||
    /\b(sem|nenhum|zero) (pedidos?|trabalhos?)\b/.test(t) ||
    /\bnao ha pedidos\b/.test(t) ||
    /\bdeixei de (receber|ver) (os |nenhum )?(pedidos?|trabalhos?)\b/.test(t) ||
    /\b(porque|porque e que|por que) (nao )?(me )?(recebo|aparecem|chegam|aparece|chega|entram)( nenhum| nenhuns)? (pedidos?|trabalhos?)\b/.test(t) ||
    /\b(pedidos?|trabalhos?)\b.*\bnao (me )?(aparecem|chegam|aparece|chega|entram)\b/.test(t)
  )
    return "sem_pedidos";

  return null;
}

/** O valor exacto da referência de cada trabalho, como a carteira o tem. */
function valoresDaReferencia(v: ValoresDaCarteira): string {
  if (v.porPagar.length === 0) {
    // d163: nos contratados a partir de 16-12-2026, só a taxa, sem IVA.
    return `com o valor exato: a taxa da plataforma, com o IVA dela nos trabalhos contratados até ${CONTRATADOS_ATE_CURTA}. Neste momento não tem nenhum valor por pagar.`;
  }
  const cada = v.porPagar
    .map((p) => {
      // d163: na fatura única o IVA da taxa é 0 — só a taxa, sem IVA.
      const conta = p.ivaDaTaxa > 0 ? `${euros(p.taxa)} + IVA da taxa ${euros(p.ivaDaTaxa)} = ${euros(p.total)}` : `${euros(p.total)} (só a taxa da plataforma, sem IVA)`;
      return p.pedidoId != null ? `no trabalho #${p.pedidoId}, ${conta}` : conta;
    })
    .join("; ");
  return `com o valor exato: ${cada}.`;
}

/**
 * A RESPOSTA — o texto do CEO, com os números da carteira no lugar das
 * chaves. As datas e os prazos lêem-se das constantes do modelo.
 */
export function respostaAoProfissional(
  pergunta: PerguntaDeDinheiro,
  valores: ValoresDaCarteira = SEM_VALORES,
  /** A mensagem trazia um IBAN — não se repete, nem se grava. */
  comIbanNaMensagem = false,
): string {
  // d162 (30-11-2026): a regra de hoje, sem as datas de 15-11 e 22-11 — já não é novidade.
  switch (pergunta) {
    case "quem_me_paga":
      return (
        "O cliente paga-lhe directamente, por transferência, MB WAY ou em dinheiro. " +
        // d55 (04-12-2026): as faturas, na frase única da Ajuda (as datas saem das constantes).
        `${FATURAS_DO_TRABALHO_RESPOSTA} ` +
        "Os trabalhos antigos, já pagos à CLYON, seguem como estavam."
      );
    case "pagar_a_taxa":
      return (
        // d167 (30-11-2026): a referência gera-se na hora, em «Pagar», pelo total (ou só dos trabalhos marcados).
        `Na carteira (app CLYON Pro ou painel) carregue em «Pagar»: gera-se na hora uma referência Multibanco, ou um pedido MB WAY, ${valoresDaReferencia(valores)} ` +
        "Com vários trabalhos, paga tudo de uma vez; em «Pagar só alguns trabalhos» escolhe quais. " +
        "Quando o pagamento é confirmado, a carteira atualiza sozinha; não precisa de nos mandar o comprovativo."
      );
    case "quando_pago_a_referencia":
      // O texto é o da d100, lido da constante: nada a pagar agora, a referência
      // chega com o trabalho confirmado, e os dias são os do modelo.
      return NADA_A_PAGAR_AGORA_NO_NOVO_MODELO;
    case "referencia_nao_da":
      return (
        "Veja se o valor está exatamente igual ao da carteira e se a referência ainda está dentro do prazo. " +
        "Se não der, escolha MB WAY na mesma carteira: chega-lhe um pedido no telemóvel para aprovar. " +
        "Se nenhuma das duas der, carregue outra vez em «Pagar» para gerar outra, ou diga-nos o n.º do trabalho."
      );
    case "stand_by": {
      const agora =
        valores.emAtraso > 0
          ? ` Neste momento tem ${euros(valores.emAtraso)} em atraso.`
          : valores.porPagar.length > 0
            ? " Neste momento não tem nenhum valor em atraso."
            : "";
      return (
        `Se um valor da taxa ficar por pagar mais de ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias, fica em atraso e a conta é suspensa. ` +
        `Continua a ver os pedidos, mas para aceitar ou enviar uma oferta tem primeiro de «${PAGAR_O_VALOR_EM_ATRASO}». ` +
        `Assim que o pagamento é confirmado, a conta desbloqueia sozinha.${agora}`
      );
    }
    case "iban_e_mbway":
      return (
        (comIbanNaMensagem
          ? "Por segurança, não registo nem mudo dados bancários por mensagem: grave-os na sua conta, no painel ou na app CLYON Pro. "
          : "") +
        "Porque são os dados que o cliente vê para lhe pagar. São 4: IBAN, nome do titular da conta, MB WAY e o regime de IVA confirmado. " +
        // d1 (18-11-2026): basta um meio de receber. d162 (30-11-2026): sem as datas dos prazos, a regra de hoje.
        "Para receber pedidos tem de ter no perfil pelo menos um: o IBAN com o titular, ou o MB WAY. Sem nenhum dos dois, não pode aceitar nem enviar ofertas. " +
        `Confirme também o regime de IVA: a partir de ${FATURA_UNICA_DESDE_DIA_E_MES}, às 00h de Lisboa, sem ele também não, e vale para todos os parceiros. ` +
        "Mudar estes dados pede a sua palavra-passe."
      );
    case "regime_de_iva":
      return REGIME_DE_IVA_OBRIGATORIO_TEXTO;
    case "pagou_em_dinheiro":
      return (
        "O cliente deve pagar-lhe o valor que aparece no pedido, que já conta com o seu regime de IVA. " +
        "Se pagou outro valor, diga-nos o n.º do trabalho. " +
        "A taxa da plataforma é sempre a do pedido, seja qual for a forma de pagamento."
      );
    case "cliente_nao_pagou":
      return (
        "Nos pedidos novos, o pagamento é entre si e o cliente. Lembre-o com educação dos dados que estão no pedido. " +
        "Se não pagar, diga-nos o n.º do trabalho e falamos com ele: o acordo está guardado na plataforma."
      );
    case "como_sao_escolhidos":
      return (
        "O pedido vai aos profissionais da zona e é o cliente que escolhe entre as propostas. " +
        "Pesam o preço, a rapidez da resposta e as avaliações. " +
        "Nos Trabalhos CLYON o valor é fixo: só tem de aceitar ou recusar. " +
        "Responder depressa é o que mais ajuda a ficar com o trabalho."
      );
  }
}

/**
 * A RESPOSTA AOS TEMAS DA APP (d10). `limiteDaZonaKm` é o das Configs (só o
 * «sem pedidos» o diz). O Gmail nunca se repete na resposta.
 */
export function respostaAoTemaDaApp(
  tema: TemaDaApp,
  opcoes: { limiteDaZonaKm?: number | null; comGmailNaMensagem?: boolean } = {},
): string {
  switch (tema) {
    case "sem_pedidos":
      return textoSemPedidos(opcoes.limiteDaZonaKm ?? null);
    case "entrar_e_palavra_passe":
      return ENTRAR_E_PALAVRA_PASSE;
    case "iphone":
      return IPHONE_USA_O_PAINEL;
    case "gmail_do_teste":
      return opcoes.comGmailNaMensagem === false ? PEDIR_O_GMAIL : GMAIL_RECEBIDO;
    case "quando_respondem":
      return QUANDO_RESPONDEM;
    case "parar_e_voltar":
      return PARAR_E_VOLTAR_A_RECEBER_AVISOS;
    case "fatura_unica":
      return FATURAS_DO_TRABALHO_RESPOSTA;
    case "folha_de_horas":
      return FOLHA_DE_HORAS_RESPOSTA;
  }
}

/** O nome a seguir ao «Obrigada» — só o primeiro, e só se parecer um nome. */
function comONome(nome: string | null | undefined): string {
  const primeiro = String(nome ?? "").trim().split(/\s+/)[0] ?? "";
  return /^\p{L}[\p{L}'-]{1,30}$/u.test(primeiro) ? `, ${primeiro}` : "";
}

/** A RESPOSTA FORA DE HORAS — diz quando lhe respondem. */
export function respostaForaDeHoras(nome: string | null | undefined, agora: Date): string {
  return (
    `Obrigada pela sua mensagem${comONome(nome)}. ` +
    `Neste momento estamos fora do horário de atendimento (${ATENDIMENTO_POR_EXTENSO}). ` +
    `Uma pessoa da equipa responde-lhe ${quandoSeResponde(agora)}, por aqui.`
  );
}

/** O começo da resposta fora de horas — é por ele que se sabe se já saiu esta noite. */
export const COMECO_DA_RESPOSTA_FORA_DE_HORAS = "Obrigada pela sua mensagem";
export const MARCA_DA_RESPOSTA_FORA_DE_HORAS = "Neste momento estamos fora do horário de atendimento";

/**
 * JÁ SAIU ESTA NOITE? — as saídas da conversa (o que a CLYON disse, com há
 * quantos segundos) e o instante em que o atendimento fechou. Uma por noite.
 */
export function jaRespondeuForaDeHorasEstaNoite(
  saidas: ReadonlyArray<{ texto: string; haSegundos: number | null }>,
  agora: Date,
  inicioDoFecho: Date | null,
): boolean {
  if (!inicioDoFecho) return false;
  const desde = (agora.getTime() - inicioDoFecho.getTime()) / 1000;
  return saidas.some(
    (s) => s.haSegundos != null && s.haSegundos <= desde + 60 && String(s.texto ?? "").includes(MARCA_DA_RESPOSTA_FORA_DE_HORAS),
  );
}

export type DecisaoParaOProfissional =
  /** As duas chaves não estão dadas: tudo como antes (a passagem a uma pessoa de sempre). */
  | { tipo: "como_antes" }
  /** Uma das 9: responde e não passa à equipa (a resposta diz o que fazer a seguir). */
  | {
      tipo: "resposta";
      pergunta: TemaDoParceiro;
      texto: string;
      /** Responde E passa à equipa, com esta etiqueta (o Gmail do teste: «pôr na lista de testadores»). */
      passaAEquipa?: string;
    }
  /** Fora de horas: diz quando lhe respondem e passa à equipa — ou só passa, se já o disse esta noite. */
  | { tipo: "fora_de_horas"; texto: string | null }
  /** Em horário, uma pergunta que não sabe: passa à equipa, como hoje. */
  | { tipo: "equipa" };

/**
 * A DECISÃO, toda aqui e pura: o servidor só lê o interruptor, a carteira e as
 * saídas, e faz o que isto disser.
 */
export function decidirARespostaAoProfissional(e: {
  texto: string;
  agora: Date;
  interruptorLigado: boolean;
  nome?: string | null;
  valores?: ValoresDaCarteira;
  /** Já saiu a resposta fora de horas nesta noite? */
  jaRespondeuEstaNoite?: boolean;
  /** O limite da zona de trabalho nas Configs (km), para o «sem pedidos». */
  limiteDaZonaKm?: number | null;
}): DecisaoParaOProfissional {
  if (!e.interruptorLigado || !novoModeloEmVigor(e.agora)) return { tipo: "como_antes" };
  const pergunta = qualTemaDoParceiro(e.texto);
  if (pergunta && (TEMAS_DA_APP as readonly string[]).includes(pergunta)) {
    const tema = pergunta as TemaDaApp;
    const comGmail = UM_GMAIL.test(e.texto);
    return {
      tipo: "resposta",
      pergunta: tema,
      texto: respostaAoTemaDaApp(tema, { limiteDaZonaKm: e.limiteDaZonaKm ?? null, comGmailNaMensagem: comGmail }),
      // O Gmail recebido vai à equipa, com a etiqueta; sem o Gmail (só «item indisponível») pede-se-o, sem passar.
      ...(tema === "gmail_do_teste" && comGmail ? { passaAEquipa: ETIQUETA_DO_GMAIL_DO_TESTE } : {}),
    };
  }
  if (pergunta) {
    const dinheiro = pergunta as PerguntaDeDinheiro;
    return { tipo: "resposta", pergunta: dinheiro, texto: respostaAoProfissional(dinheiro, e.valores ?? SEM_VALORES, UM_IBAN.test(e.texto)) };
  }
  if (!emHorarioDeAtendimento(e.agora)) {
    return { tipo: "fora_de_horas", texto: e.jaRespondeuEstaNoite ? null : respostaForaDeHoras(e.nome, e.agora) };
  }
  return { tipo: "equipa" };
}

/** Precisa de ler a carteira para responder a isto? (Só a taxa e o stand-by levam números.) */
export function precisaDosValores(pergunta: TemaDoParceiro | null): boolean {
  return pergunta === "pagar_a_taxa" || pergunta === "stand_by";
}
