/**
 * O PEDIDO DE RECOMENDAÇÃO NO FACEBOOK — d230 (06-12-2026, dono e CEO).
 *
 * «Sempre que um trabalho for feito e o cliente ficar satisfeito, a Vitória
 * manda a mensagem e o link para ele ir direto fazer a recomendação lá no
 * Facebook» (dono, 06-12-2026).
 *
 * Quando a avaliação pelo WhatsApp (d223, `avaliacao-pelo-whatsapp.ts`) fica
 * GRAVADA com nota 4 ou 5, a Vitória agradece e pede, com simpatia e sem dar
 * nada em troca, uma recomendação da CLYON no Facebook, com o link sozinho
 * numa linha:
 *   · uma só vez por trabalho, nunca repetido;
 *   · nunca se o mesmo número já recebeu este pedido nos últimos
 *     `DIAS_ENTRE_PEDIDOS_AO_MESMO_CLIENTE` dias (noutro trabalho);
 *   · notas 1 a 3: nunca (segue o fluxo de sempre, a equipa trata);
 *   · sem link (`LINK_DAS_RECOMENDACOES_DO_FACEBOOK` vazio): nada sai e nada
 *     fica guardado para depois.
 *
 * Por onde sai (ver `recomendacao-no-facebook-na-base.ts`):
 *   · na própria resposta à nota («Obrigada! A sua avaliação ficou
 *     registada.» + o pedido), que é uma resposta a quem escreveu — segue a
 *     regra de sempre dessas respostas;
 *   · se a nota se gravou sem a Vitória poder responder ali (a ferramenta do
 *     agente, ou a conversa nas mãos de uma pessoa), fica à espera e sai na
 *     passagem do assistente: das 9h às 20h de Lisboa, nunca ao domingo,
 *     dentro da regra de uma mensagem automática por dia;
 *   · a avaliação que chega por outro caminho (o email da d229, a conta, o
 *     link) não leva o pedido por agora — lacuna registada na d230.
 *
 * Este ficheiro é puro, para os testes.
 */

/**
 * O LINK DA PÁGINA DAS RECOMENDAÇÕES DA CLYON NO FACEBOOK — a fonte única.
 * Vazio até o Marketing dar o link (d230): enquanto estiver vazio, nenhum
 * pedido de recomendação sai. Nunca inventar o link.
 */
export const LINK_DAS_RECOMENDACOES_DO_FACEBOOK = "https://www.facebook.com/61581848216126/reviews";

/** O mesmo número não recebe outro pedido de recomendação antes disto. */
export const DIAS_ENTRE_PEDIDOS_AO_MESMO_CLIENTE = 90;
/** A nota mínima para pedir (4 ou 5: satisfeito). */
export const NOTA_MINIMA_PARA_PEDIR = 4;
/** O pedido que ficou à espera (sem a Vitória poder falar) desiste ao fim disto. */
export const DIAS_A_ESPERA_DO_ENVIO = 3;

/** A nota interna no histórico do pedido (a equipa vê; o cliente não). */
export const NOTA_RECOMENDACAO_ENVIADA = "Pedido de recomendação no Facebook enviado (d230)";

const UM_DIA_MS = 86_400_000;

/** O link, limpo; vazio se não houver ou não for um endereço https. */
export function linkValido(link: string | null | undefined): string {
  const l = String(link ?? "").trim();
  return /^https:\/\/\S+$/.test(l) ? l : "";
}

/** O pedido em si: a frase e o link sozinho na linha de baixo. */
export function pedidoDeRecomendacao(link: string): string {
  return (
    `Se tiver um minuto, uma recomendação da CLYON no Facebook ajuda outras pessoas a encontrar parceiros de confiança. ` +
    `Deixo aqui a ligação, sem compromisso nenhum:\n${link}`
  );
}

/** Na resposta à nota: o agradecimento de sempre e o pedido, na mesma mensagem. */
export function respostaANotaComORecomendar(obrigadaPelaNota: string, link: string): string {
  return `${obrigadaPelaNota}\n\n${pedidoDeRecomendacao(link)}`;
}

/** Sozinha (a que sai na passagem do assistente): começa por agradecer. */
export function mensagemDeRecomendacaoSozinha(link: string): string {
  return `Obrigada mais uma vez pela sua avaliação!\n\n${pedidoDeRecomendacao(link)}`;
}

/**
 * PEDE-SE A RECOMENDAÇÃO? Pura. Só com link, nota 4 ou 5, este trabalho
 * ainda sem pedido, e o número sem pedido nos últimos 90 dias.
 */
export function podePedirARecomendacao(
  a: {
    link: string | null | undefined;
    estrelas: number | null | undefined;
    /** Este trabalho já tem uma linha (enviada, à espera ou desistida). */
    jaHaPedidoDesteTrabalho: boolean;
    /** O último pedido de recomendação que saiu a este número (qualquer trabalho). */
    ultimoPedidoAoNumeroEm: Date | null | undefined;
  },
  agora: Date,
): boolean {
  if (!linkValido(a.link)) return false;
  if (typeof a.estrelas !== "number" || !Number.isInteger(a.estrelas)) return false;
  if (a.estrelas < NOTA_MINIMA_PARA_PEDIR || a.estrelas > 5) return false;
  if (a.jaHaPedidoDesteTrabalho) return false;
  const ultimo = a.ultimoPedidoAoNumeroEm;
  if (ultimo instanceof Date && !Number.isNaN(ultimo.getTime())) {
    if (agora.getTime() - ultimo.getTime() < DIAS_ENTRE_PEDIDOS_AO_MESMO_CLIENTE * UM_DIA_MS) return false;
  }
  return true;
}

/** O pedido à espera já passou do prazo (desiste, sem enviar)? */
export function desisteDaEspera(criadoEm: Date | null | undefined, agora: Date): boolean {
  if (!(criadoEm instanceof Date) || Number.isNaN(criadoEm.getTime())) return true;
  return agora.getTime() - criadoEm.getTime() >= DIAS_A_ESPERA_DO_ENVIO * UM_DIA_MS;
}
