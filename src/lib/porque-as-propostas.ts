import { NO_FIM_DO_TRABALHO, SALVO_SE_COMBINAREM } from "./quando-se-paga";

/**
 * «PORQUE É QUE AS PROPOSTAS TÊM VALORES TÃO DIFERENTES?» — a FONTE ÚNICA
 * (d218, 05-12-2026, a frase; d223, 05-12-2026, onde aparece).
 *
 * Cada parceiro é uma empresa independente, com os seus custos; todos
 * receberam o mesmo pedido e foram aprovados pela CLYON; mais barato não é
 * menos cuidado; paga-se ao parceiro no fim (as frases de `quando-se-paga.ts`).
 * Sem «verificados» de todos (o selo é só de quem o tem), sem «inclui» sobre
 * uma proposta, sem prometer que a CLYON faz o trabalho, sem preços à mão.
 *
 * Lêem-na, e só daqui: a Vitória (`perguntas-frequentes-da-vitoria.ts`, que a
 * reexporta), o /pedido/[token] e a /conta (a linha recolhida por cima das
 * propostas), a Ajuda do site (/faq, `perguntas-frequentes.ts`) e a rota que
 * serve a app de cliente (`textos.porqueAsPropostasSaoDiferentes`).
 *
 * Leve de propósito (um só import, sem dependências): importa-se num
 * componente do navegador sem arrastar a Vitória toda.
 */
export const PORQUE_AS_PROPOSTAS_SAO_DIFERENTES =
  "É normal os valores serem diferentes: cada parceiro é uma empresa independente, com os seus custos — a distância da base dele até à sua morada, a carrinha e a equipa, a agenda que tem e o regime de IVA (uns são isentos, outros não). " +
  "Todos receberam o mesmo pedido, com as mesmas fotografias e a mesma descrição, e todos foram aprovados pela CLYON antes de poderem responder; numa recolha, todos se comprometem a entregar tudo num local autorizado. " +
  `Um preço mais baixo não quer dizer menos cuidado. E paga diretamente ao parceiro que escolher, ${NO_FIM_DO_TRABALHO} (${SALVO_SE_COMBINAREM}).`;

/** O título da linha recolhida, e a pergunta da Ajuda. */
export const PERGUNTA_PORQUE_AS_PROPOSTAS_SAO_DIFERENTES = "Porque é que os valores das propostas são tão diferentes?";

/**
 * A frase, só quando há 2 ou mais propostas à vista (com uma só não há nada
 * para comparar). É o que o site mostra por cima da lista e o que a rota da
 * app de cliente devolve — uma só regra para as duas.
 */
export function fraseSobreAsPropostas(quantasPropostas: number): string | null {
  return quantasPropostas >= 2 ? PORQUE_AS_PROPOSTAS_SAO_DIFERENTES : null;
}
