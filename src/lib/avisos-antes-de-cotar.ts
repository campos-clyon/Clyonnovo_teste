import type { AvisoAntesDeCotar } from "./profissional-elegivel";

/**
 * O QUE SE DIZ AO PROFISSIONAL ANTES DE ELE MANDAR O NÚMERO.
 *
 * "Caso ele não emita fatura e o pedido tenha essa opção, antes de ele enviar
 * aparece a mensagem em amarelo: «atenção, esse cliente deseja fatura e você
 * não marcou que emite, deseja continuar mesmo assim?». Pode melhorar a frase
 * para ser mais completa e informativa." — 14-09-2026.
 *
 * Melhorar aqui não é escrever mais bonito: é responder às perguntas que a
 * frase original deixa em aberto, e que ele vai ter de responder por telefone
 * se a frase não as responder.
 *
 *   1. O QUE É QUE O CLIENTE PEDIU, exactamente?
 *   2. O QUE ACONTECE SE EU CONTINUAR? — o trabalho fica meu na mesma? o
 *      cliente é avisado? posso perdê-lo depois?
 *   3. E SE ISTO ESTIVER ERRADO? — a maioria emite fatura e nunca marcou a
 *      caixa. A frase tem de dizer onde se corrige, senão ele carrega em
 *      «continuar» todas as vezes e o campo fica errado para sempre.
 *
 * AS DUAS NÃO PESAVAM O MESMO, e o texto não fingia que sim. A fatura era uma
 * preferência do cliente: continuar era assumir um compromisso comercial. A
 * guia de transporte de resíduos é uma exigência legal de quem transporta —
 * continuar sem ela não é um risco de negócio, é um risco de coima, e para o
 * cliente também.
 *
 * O AVISO DA FATURA SAIU — 29-09-2026. Desde 22-09-2026 a factura ao cliente
 * é emitida pela empresa parceira da CLYON, seja qual for o
 * profissional. A ficha dizia-lhe «o cliente vai esperar fatura no fim» e
 * pedia-lhe «Emito fatura — continuar»: um compromisso que já não é dele.
 * Ver `avisosDoTrabalho` em `profissional-elegivel.ts`.
 */

export type FichaDoAviso = {
  /** Uma linha, para caber num cartão ao lado do valor. */
  curto: string;
  /** O título da caixa amarela. */
  titulo: string;
  /** O que o cliente pediu, e o que acontece se continuar. */
  corpo: string;
  /** Onde se corrige, quando o aviso é só uma caixa por marcar. */
  ondeSeCorrige: string;
  /** O botão que segue em frente. Diz o que faz, não diz «OK». */
  botao: string;
  /** A guia é lei; a fatura é combinação. O ecrã pinta-as de forma diferente. */
  gravidade: "aviso" | "serio";
};

export const FICHA_DO_AVISO: Record<AvisoAntesDeCotar, FichaDoAviso> = {
  trabalho_exige_guia: {
    curto: "Exige guia de transporte",
    titulo: "Este trabalho exige guia de transporte de resíduos",
    // Desde 04-11-2026 (d10.1) propor continua; ser contratado espera pela verificação.
    corpo:
      "Transportar resíduos exige estar registado como transportador e emitir a " +
      "guia de acompanhamento. No seu perfil isso não está declarado, ou ainda " +
      "não foi verificado pela CLYON. " +
      // d185 (01-12-2026): o que a d118 faz — contrata-se com o aviso aceite pelo cliente.
      "Pode enviar a proposta. Sem a guia verificada, o cliente só o contrata " +
      "depois de ler e aceitar o aviso de que não emite guia de resíduos (e-GAR); " +
      "se ele precisar de guia, o pedido passa a uma pessoa da equipa da CLYON. " +
      "A responsabilidade do transporte é de quem o faz: sem registo válido, a " +
      "coima é sua e o cliente fica igualmente exposto. Se continuar, fica " +
      "registado no pedido que foi avisado.",
    ondeSeCorrige:
      "Se é transportador registado, ponha o número em Perfil › Guia de transporte. " +
      "A CLYON verifica-o e o aviso desaparece.",
    botao: "Sou transportador registado — continuar",
    gravidade: "serio",
  },
  /*
   * O DINHEIRO NO LOCAL — 21-09-2026.
   *
   * Não há nada a corrigir no perfil: é uma escolha do cliente. O que este
   * aviso faz é dizer-lhe as duas coisas que mudam a decisão dele — recebe o
   * acordado INTEIRO, em mão, e é ele quem passa o recibo — e deixar no
   * histórico que ele soube antes de propor.
   */
  cliente_paga_em_dinheiro: {
    curto: "Paga em dinheiro, no local",
    titulo: "Este cliente escolheu pagar em dinheiro, no local",
    corpo:
      // d186 (01-12-2026): o modelo de 15-11 — o cliente paga-lhe tudo, e é o parceiro que passa a taxa à CLYON (o texto de antes punha a CLYON a cobrar a taxa ao cliente).
      "O cliente vai pagar-lhe o valor acordado por inteiro, em mão, no fim do " +
      "trabalho. Depois, a taxa da plataforma (e o IVA dela, quando o leva) passa à CLYON, pela sua carteira. " +
      "É a si que cabe passar a fatura do que receber. Se preferir não trabalhar " +
      "com dinheiro, pode simplesmente não responder a este pedido.",
    ondeSeCorrige: "",
    botao: "Aceito receber em dinheiro — continuar",
    gravidade: "aviso",
  },
};

/** Os avisos pela ordem em que se mostram: o mais sério em cima. */
export function porGravidade(avisos: AvisoAntesDeCotar[]): AvisoAntesDeCotar[] {
  const peso = (a: AvisoAntesDeCotar) => (FICHA_DO_AVISO[a].gravidade === "serio" ? 0 : 1);
  return [...avisos].sort((a, b) => peso(a) - peso(b));
}

/**
 * A linha que fica no histórico do pedido quando alguém avança mesmo assim.
 *
 * É a razão de o aviso da guia dizer «fica registado no pedido»: sem rasto, a
 * frase é só uma frase. Com rasto, no dia em que houver um problema sabe-se
 * quem foi avisado, de quê, e quando.
 */
export function comoFicaRegistado(avisos: AvisoAntesDeCotar[], nome: string): string {
  const lista = porGravidade(avisos)
    .map((a) => FICHA_DO_AVISO[a].curto.toLowerCase())
    .join(" e ");
  return `${nome} foi avisado (${lista}) e avançou com a proposta.`;
}

/** Há algum aviso que justifique parar para confirmar? */
export function precisaDeConfirmacao(avisos: AvisoAntesDeCotar[] | null | undefined): boolean {
  return Array.isArray(avisos) && avisos.length > 0;
}
