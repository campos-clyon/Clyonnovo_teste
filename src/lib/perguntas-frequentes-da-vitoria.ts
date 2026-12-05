/**
 * AS PERGUNTAS DE DEPOIS DO PEDIDO — 27-10-2026 (decisão d2, o pedido #853).
 *
 * Depois do «Pedido #853 registado!», a cliente perguntou «Pode ser um
 * vídeo?» e, quando chegou a proposta «por carga», «Não entendi, o que é a
 * carga? A carrinha?». A Vitória calou-se nas duas; respondeu uma pessoa da
 * equipa. São perguntas que se repetem, e o site já tem a resposta a quase
 * todas — aqui junta-se cada uma à frase que o site diz, sem texto novo à mão.
 *
 * Só as que se reconhecem com segurança. O resto continua a ir para a equipa
 * («Boa pergunta! Deixo-a anotada para uma pessoa da CLYON»), como sempre.
 *
 * ESTE FICHEIRO É PURO: lê o texto e devolve a resposta, ou nada.
 */
import { oQueEUmaCargaComAsViaturas } from "./viaturas";
import { semAcentos } from "./leitor-da-recolha";
import { NO_MESMO_DIA, QUEM_FAZ_O_TRABALHO, PROMESSA_DO_PRAZO } from "./promessas-publicas";
import { RESPOSTA_SOBRE_CONTENTORES } from "./sacos-de-entulho";
import { NA_PROPOSTA_COM_IVA, PRAZO_DE_RESPOSTA, comoSePaga } from "./seo-data";
import { novoModeloEmVigor } from "./novo-modelo";
import { asFaturasDoTrabalho } from "./voz-da-vitoria";
import { agoraDoModelo } from "./relogio-do-modelo";
import {
  comoSePagaNoWhatsApp,
  OS_DADOS_DO_PARCEIRO_ESTAO_NO_PEDIDO,
  SEM_PAGAMENTO_ADIANTADO,
} from "./o-pagamento-da-vitoria";
import { PAGA_DIRETAMENTE_AO_PARCEIRO } from "./pagar-ao-parceiro";
import { NO_FIM_DO_TRABALHO, SALVO_SE_COMBINAREM } from "./quando-se-paga";

/** Fotografias e vídeos: sim, por aqui. */
export const PODE_MANDAR_IMAGENS =
  "Pode, sim! Mande as fotografias ou os vídeos por aqui — ficam juntos ao seu pedido e ajudam os parceiros a acertar o preço.";

/**
 * A carga, explicada com as viaturas da fonte única (`viaturas.ts`, d164) — a
 * mesma parte final da frase que a proposta por carga leva, sem inventar
 * viaturas. A do trabalho dele vem na proposta.
 */
export const O_QUE_E_A_CARGA =
  `${oQueEUmaCargaComAsViaturas()} ` +
  "A viatura do seu trabalho vem na proposta. O total depende de quantas cargas forem, " +
  "e o número de cargas confirma-se consigo antes de começar.";

/** O IVA: incluído na proposta, e o valor sem IVA sempre ao lado. */
export const O_IVA_NA_PROPOSTA = `${NA_PROPOSTA_COM_IVA} E vem sempre também o valor sem IVA ao lado.`;

/** Uma linha por mensagem: a rajada junta-as com quebras de linha. */
function linhas(texto: string): string[] {
  return texto
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/** «Pode ser um vídeo?», «posso mandar fotos?», «envio-lhe um vídeo?». */
export function perguntaSePodeMandarImagens(texto: string): boolean {
  return linhas(texto).some((l) => {
    const t = semAcentos(l);
    const imagens = /\b(videos?|fotos?|fotografias?|imagens?|filmagem|filme)\b/.test(t);
    if (!imagens) return false;
    const pergunta = /\?\s*$/.test(l) || /^(posso|pode|podia|da para|aceitam|aceita|serve|e possivel)\b/.test(t);
    // «envio as fotos» sem pergunta é ele a dizer que as mandou, e não a perguntar.
    return pergunta && /\b(posso|pode|podia|da para|aceitam|aceita|envio|mando|enviar|mandar|serve|e possivel|ser)\b/.test(t);
  });
}

/** «O que é a carga?», «o que quer dizer por carga?», «a carga é a carrinha?». */
export function perguntaOQueEACarga(texto: string): boolean {
  const t = semAcentos(texto);
  return (
    /\bo\s+que\s+(e|quer\s+dizer|significa)\s+(a|uma|o|por)?\s*carga\b/.test(t) ||
    /\bcarga\s+(e|quer\s+dizer|significa)\b[^?\n]*\?/.test(t) ||
    /\b(nao\s+(entendi|percebi)|como\s+assim)\b[^\n]*\bcargas?\b/.test(t) ||
    /\bpor\s+carga\s*\?/.test(t) ||
    /\bquantas\s+cargas\b[^\n]*\?/.test(t)
  );
}

/** «É possível hoje?», «no mesmo dia?» — o site responde com `NO_MESMO_DIA`. */
export function perguntaPeloMesmoDia(texto: string): boolean {
  const t = semAcentos(texto);
  return /\?/.test(texto) && /\b(hoje|no\s+mesmo\s+dia|ainda\s+hoje|hoje\s+mesmo|amanha\s+de\s+manha|amanha)\b/.test(t);
}

/** «Quando recebo as propostas?», «quanto tempo demora a resposta?». */
export function perguntaPeloPrazoDasPropostas(texto: string): boolean {
  const t = semAcentos(texto);
  return (
    /\b(quando|quanto\s+tempo|em\s+quanto\s+tempo|demora)\b[^\n]*\b(propostas?|orcamentos?|resposta|valor|preco)\b/.test(t) ||
    /\b(propostas?|orcamentos?|resposta)\b[^\n]*\b(demora|demoram|quando)\b/.test(t)
  );
}

/** «O preço tem IVA?», «já inclui IVA?», «é com IVA?». */
export function perguntaPeloIva(texto: string): boolean {
  const t = semAcentos(texto);
  return /\biva\b/.test(t) && (/\?/.test(texto) || /\b(inclui|incluido|com\s+iva|sem\s+iva|acresce)\b/.test(t));
}

/** «Têm contentor?», «trazem big bags?». */
export function perguntaPorContentores(texto: string): boolean {
  const t = semAcentos(texto);
  return /\b(contentor\w*|big\s?bags?)\b/.test(t) && (/\?/.test(texto) || /\b(alugam|tem|trazem|fornecem|deixam)\b/.test(t));
}

/** «São vocês que fazem?», «quem vem fazer o trabalho?». */
export function perguntaQuemFaz(texto: string): boolean {
  const t = semAcentos(texto);
  return (
    /\bquem\s+(e\s+que\s+)?(vem|faz|fara|vai\s+fazer|executa|realiza)\b/.test(t) ||
    /\b(sao|e)\s+(voces|a\s+clyon)\s+(que|quem)\s+(fazem|faz|vem|vao)\b/.test(t) ||
    /\b(voces|a\s+clyon)\s+(e\s+que\s+)?(fazem|vem\s+fazer)\s+o\s+(trabalho|servico)\b/.test(t)
  );
}

/** «Como se paga?», «posso pagar em dinheiro?», «aceitam MB Way?». */
export function perguntaComoSePaga(texto: string): boolean {
  const t = semAcentos(texto);
  return (
    /\bcomo\s+(e\s+que\s+)?(se\s+)?(paga|pago|pagamos|e\s+o\s+pagamento|funciona\s+o\s+pagamento)\b/.test(t) ||
    /\b(posso|podemos|da\s+para)\s+pagar\b/.test(t) ||
    /\b(aceitam|aceita)\s+(mb\s?way|multibanco|dinheiro|transferencia|cartao)\b/.test(t) ||
    /\b(forma|formas|metodo|modo)s?\s+de\s+pagamento\b/.test(t) ||
    /\bpaga-se\s+(quando|como|antes|depois)\b/.test(t)
  );
}

/**
 * «COMO SE PAGA?», PELA DATA — d10. Até 15-11-2026, a frase de sempre do site
 * (`comoSePaga`); desde então, ao parceiro, as duas faturas e nada adiantado.
 */
export function respostaComoSePaga(agora: Date = agoraDoModelo()): string {
  return novoModeloEmVigor(agora) ? comoSePagaNoWhatsApp(agora) : comoSePaga(agora);
}

/*
 * AS PERGUNTAS DO MODELO DE 15-11-2026 (d10) — só se respondem desde a data.
 * Antes dela continuam a ir para a equipa, como hoje.
 */

/** «Tenho de pagar caução?», «é preciso sinal?», «pago adiantado?». */
export function perguntaPeloAdiantado(texto: string): boolean {
  const t = semAcentos(texto);
  return (
    /\b(caucao|(dar|pagar|deixar)\s+(um\s+|o\s+)?sinal|adiantado|adiantamento|antecipado|pagar\s+antes|pago\s+antes|paga-se\s+antes)\b/.test(t) &&
    (/\?/.test(texto) || /\b(tenho|temos|preciso|e\s+preciso|ha|tem|e\s+para)\b/.test(t))
  );
}

/** «Qual é o IBAN?», «para que conta transfiro?», «qual é o MB WAY dele?». */
export function perguntaPelosDadosDoParceiro(texto: string): boolean {
  const t = semAcentos(texto);
  return (
    /\b(iban|nib)\b/.test(t) ||
    /\b(para\s+(que|qual)\s+(conta|numero)|a\s+que\s+conta|onde)\s+(e\s+que\s+)?(transfiro|transferir|faco\s+a\s+transferencia|envio\s+o\s+dinheiro)\b/.test(t) ||
    /\b(qual|que)\s+(e\s+)?(o\s+)?(numero\s+)?(de\s+|do\s+)?mb\s?way\b/.test(t)
  );
}

/** «Passam fatura?», «quem emite a fatura?», «recebo fatura?». */
export function perguntaPelaFatura(texto: string): boolean {
  const t = semAcentos(texto);
  return (
    /\bquem\s+(e\s+que\s+)?(passa|emite|faz|da)\s+(a\s+|as\s+)?fac?turas?\b/.test(t) ||
    (/\?/.test(texto) && /\b(passam|emitem|dao|da|ha|tem|vem|recebo|levo)\s+(a\s+|uma\s+|as\s+)?fac?turas?\b/.test(t))
  );
}

/**
 * COMO FUNCIONA — 28-10-2026 (decisão d35).
 *
 * *«so how does it work now?»* — a meio do registo, depois do resumo. A
 * Vitória repetiu-lhe o resumo inteiro, em português. A resposta é o caminho
 * da plataforma: o pedido vai aos profissionais da zona, as
 * propostas chegam em menos de 2 horas, e ele escolhe — grátis e sem
 * compromisso. Depois lembra-se o que falta (`lembreteDoQueFalta`), sem
 * repetir o resumo.
 */
export const COMO_FUNCIONA =
  "Funciona assim: o seu pedido vai para os parceiros da sua zona, e as propostas " +
  `chegam-lhe por aqui em menos de ${PRAZO_DE_RESPOSTA.porExtenso}. Depois escolhe a que preferir — ` +
  "é grátis e sem compromisso.";

/** «Como funciona?», «How does it work?», «Comment ça marche ?» — a pergunta pelo caminho todo. */
export function perguntaComoFunciona(texto: string): boolean {
  return linhas(texto).some((l) => {
    const t = semAcentos(l).replace(/[’']/g, "").replace(/\s+/g, " ").trim();
    return (
      // No fim da frase: «como funciona o pagamento?» é outra pergunta (`perguntaComoSePaga`).
      /\bcomo (e que )?(isto |isso |tudo |o servico |a plataforma )?funciona( agora| entao| daqui para a frente| a seguir)?\s*[?!.]*$/.test(t) ||
      /\bhow (does|do|will|would) (it|this|that|everything|the process) work( now| then| from here| next)?\s*[?!.]*$/.test(t) ||
      /\bhow (it|this) works\b/.test(t) ||
      /\bcomment (ca|cela|ceci) (marche|fonctionne)\b/.test(t) ||
      /\bcomo funciona (esto|eso|ahora)\b/.test(t)
    );
  });
}

/**
 * «E agora?», «what now?», «what happens next?» — no meio do registo é a mesma
 * pergunta: o que acontece a seguir. Fora dele (com propostas em cima da
 * mesa) não: aí «e agora?» é o ponto de situação, e não se lhe responde isto.
 */
export function perguntaOQueAconteceAgora(texto: string): boolean {
  if (perguntaComoFunciona(texto)) return true;
  return linhas(texto).some((l) => {
    const t = semAcentos(l).replace(/[’']/g, "").replace(/\s+/g, " ").trim();
    return (
      /^(e|and|so|et|y|entao|ok|okay)?\s*(agora|now|maintenant|ahora)\s*[?]+$/.test(t) ||
      /^(e|so|and)?\s*(depois|then)\s*[?]+$/.test(t) ||
      /\bo que (e que )?(acontece|se passa|vem) (agora|a seguir|depois)\b/.test(t) ||
      /\b(quais|qual) (sao |e )?(os|o) proximos? passos?\b/.test(t) ||
      /\bwhat (happens|comes) (now|next)\b|\bwhat now\s*[?]|\bwhat are the next steps\b|\bwhat do i do now\b|\bwhats next\b/.test(t) ||
      /\bque se passe-t-il\b|\bet maintenant\s*[?]|\bet apres\s*[?]/.test(t) ||
      /\bque pasa ahora\b|\by ahora\s*[?]/.test(t)
    );
  });
}

/*
 * O BANCO DE OBJECÇÕES — d91 (Marketing, 23-11-2026, secção 4). As que se
 * reconhecem com segurança respondem-se aqui; o «estou a aguardar orçamentos
 * de outras empresas» e o «depois digo» são o «vou pensar» da d90
 * (`o-cliente-vai-pensar.ts`); o «escolho X com a condição de…» responde-se e
 * passa à equipa (`escolheComCondicao`).
 */

/** «Posso enviar a foto amanhã?» — fica tudo guardado no pedido. */
export const PODE_ENVIAR_DEPOIS = "Claro que sim. Fica tudo guardado no pedido; quando a enviar, o pedido segue para os parceiros.";

/** «Posso mandar as fotos amanhã?», «envio as fotografias logo à noite?». */
export function perguntaSePodeEnviarDepois(texto: string): boolean {
  return linhas(texto).some((l) => {
    const t = semAcentos(l);
    if (!/\b(fotos?|fotografias?|imagens?|videos?)\b/.test(t)) return false;
    if (!/\b(amanha|depois|mais tarde|logo|a noite|ao fim do dia|no fim de semana|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/.test(t)) return false;
    return /\?\s*$/.test(l) || /^(posso|pode|podia|da para|e possivel|tem problema)\b/.test(t);
  });
}

/** «A limpeza está incluída?» — só se estiver na proposta. */
export const A_LIMPEZA_SO_NA_PROPOSTA =
  "Só se estiver na proposta. Num esvaziamento, se quiser a limpeza no fim (ou a lavagem do chão), diga-nos: o parceiro põe-na na proposta, com o preço, antes de combinar. No entulho, o parceiro tira e leva o entulho; a limpeza final contrata-se à parte.";

/** «A limpeza está incluída?», «fazem a limpeza no fim?», «e a limpeza?». */
export function perguntaPelaLimpeza(texto: string): boolean {
  return linhas(texto).some((l) => {
    const t = semAcentos(l);
    if (!/\blimpeza\b/.test(t)) return false;
    return /\?/.test(l) && /\b(inclui|incluida|incluido|fazem|faz|tambem|e a limpeza|limpeza no fim|limpeza final|deixam limpo|fica limpo)\b/.test(t);
  });
}

/**
 * «ESCOLHO O X COM A CONDIÇÃO DE…» (o #663) — uma escolha que ainda não é um
 * sim: nunca se fecha por aqui (um «aceito a proposta do X» lia-se como um
 * SIM). Responde-se que fica anotado, que se confirma com o parceiro, e que
 * nada fica marcado nem pago até lá; a conversa passa à equipa. Pura.
 */
export function escolheComCondicao(texto: string): boolean {
  const t = semAcentos(texto);
  return (
    /\b(escolho|escolhemos|fico com|ficamos com|aceito|aceitamos|quero|queremos|prefiro|preferimos|avanco com|avancamos com)\b/.test(t) &&
    /\b(com a condicao|na condicao|desde que|contanto que|se (for|puder ser|conseguir|conseguirem|der para)|mas so se|so se for|com a garantia)\b/.test(t)
  );
}

/** A resposta à escolha com condição (d91, secção 4: a primeira frase). */
export const ESCOLHA_COM_CONDICAO_ANOTADA =
  "Obrigada! Fica anotado o que escolheu, com a condição que pôs. Uma pessoa da equipa confirma com o parceiro e responde-lhe por aqui assim que ele disser. Até lá nada fica marcado nem pago.";

/**
 * «PORQUE É QUE AS PROPOSTAS TÊM VALORES TÃO DIFERENTES?» — d218 (CEO e dono,
 * 05-12-2026), o #712. A cliente perguntou-o depois do «2» ao lembrete, e
 * respondeu uma pessoa da equipa; a Vitória sabe responder. Cada parceiro é uma
 * empresa independente, com os seus custos; todos receberam o mesmo pedido e
 * foram aprovados pela CLYON; mais barato não é menos cuidado; paga-se ao
 * parceiro no fim (as frases de `quando-se-paga.ts`). Sem «verificados» de
 * todos (a regra q: o selo só de quem o tem), sem «inclui» sobre uma proposta
 * (d100), sem prometer que a CLYON faz o trabalho. Tem tradução fixa, e a
 * Vitória agente lê-a no aviso ao modelo e nas perguntas frequentes.
 */
export const PORQUE_AS_PROPOSTAS_SAO_DIFERENTES =
  "É normal os valores serem diferentes: cada parceiro é uma empresa independente, com os seus custos — a distância da base dele até à sua morada, a carrinha e a equipa, a agenda que tem e o regime de IVA (uns são isentos, outros não). " +
  "Todos receberam o mesmo pedido, com as mesmas fotografias e a mesma descrição, e todos foram aprovados pela CLYON antes de poderem responder; numa recolha, todos se comprometem a entregar tudo num local autorizado. " +
  `Um preço mais baixo não quer dizer menos cuidado. E paga diretamente ao parceiro que escolher, ${NO_FIM_DO_TRABALHO} (${SALVO_SE_COMBINAREM}).`;

/** «Porque é que os valores das propostas são tão diferentes?», «why are the quotes so different?». */
export function perguntaPorqueAsPropostasSaoDiferentes(texto: string): boolean {
  return linhas(texto).some((l) => {
    const t = semAcentos(l).replace(/\s+/g, " ").trim();
    // No plural: é a comparação entre propostas («o valor é diferente do site?» é outra pergunta).
    const doPreco = /\b(valores|precos|propostas|orcamentos)\b/.test(t);
    const diferente =
      /\bdiferentes?\b/.test(t) ||
      /\b(tanta|muita|grande|enorme) diferenca\b/.test(t) ||
      /\bdiferencas? (de|dos|das|nos|nas|entre os|entre as) (precos|valores|propostas|orcamentos)\b/.test(t) ||
      /\b(disparidade|discrepancia|variam)\b/.test(t);
    const pergunta = /\?/.test(l) || /\b(porque|por que|porqu|como e que|explica)/.test(t);
    const emIngles = /\bwhy\b.*\b(prices|quotes|offers|proposals)\b.*\b(different|vary|differ)\b/.test(t);
    return (doPreco && diferente && pergunta) || emIngles;
  });
}

/**
 * A RESPOSTA DO SITE à pergunta que ele fez — ou `null`, quando não é uma das
 * que se reconhecem. Duas perguntas na mesma rajada levam as duas respostas,
 * pela ordem desta lista.
 */
export function respostaFrequente(texto: string, agora: Date = agoraDoModelo()): string | null {
  const t = texto.trim();
  if (!t) return null;
  const respostas: string[] = [];
  // «Posso enviar a foto amanhã?» não é «pode ser um vídeo?» nem «é possível amanhã?» (d91).
  const fotoDepois = perguntaSePodeEnviarDepois(t);
  if (fotoDepois) respostas.push(PODE_ENVIAR_DEPOIS);
  else if (perguntaSePodeMandarImagens(t)) respostas.push(PODE_MANDAR_IMAGENS);
  if (perguntaOQueEACarga(t)) respostas.push(O_QUE_E_A_CARGA);
  if (perguntaPelaLimpeza(t)) respostas.push(A_LIMPEZA_SO_NA_PROPOSTA);
  if (fotoDepois) {
    /* o «amanhã» é das fotografias, e não do serviço */
  } else if (perguntaPeloMesmoDia(t)) respostas.push(NO_MESMO_DIA);
  else if (perguntaPeloPrazoDasPropostas(t)) respostas.push(PROMESSA_DO_PRAZO);
  if (perguntaPeloIva(t)) respostas.push(O_IVA_NA_PROPOSTA);
  if (perguntaPorContentores(t)) respostas.push(RESPOSTA_SOBRE_CONTENTORES);
  if (perguntaQuemFaz(t)) respostas.push(QUEM_FAZ_O_TRABALHO);
  const novo = novoModeloEmVigor(agora);
  if (perguntaComoSePaga(t)) respostas.push(respostaComoSePaga(agora));
  // d10: as do modelo de 15-11 — antes da data vão para a equipa, como hoje.
  else if (novo && perguntaPeloAdiantado(t)) respostas.push(`${SEM_PAGAMENTO_ADIANTADO} ${PAGA_DIRETAMENTE_AO_PARCEIRO}`);
  if (novo && perguntaPelosDadosDoParceiro(t)) respostas.push(OS_DADOS_DO_PARCEIRO_ESTAO_NO_PEDIDO);
  // d30 (15-11-2026): as duas faturas, pela frase do Jurídico — ver `AS_DUAS_FATURAS_DO_TRABALHO`.
  // d163: a partir de 15-12-2026, uma só fatura, do parceiro, pelo total (`asFaturasDoTrabalho`).
  if (novo && perguntaPelaFatura(t) && !perguntaPeloIva(t)) respostas.push(asFaturasDoTrabalho(agora));
  if (perguntaComoFunciona(t)) respostas.push(COMO_FUNCIONA);
  // d218 (o #712): os valores diferentes das propostas.
  if (perguntaPorqueAsPropostasSaoDiferentes(t)) respostas.push(PORQUE_AS_PROPOSTAS_SAO_DIFERENTES);
  return respostas.length > 0 ? respostas.join("\n\n") : null;
}
