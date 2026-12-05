/**
 * O PRAZO DAS PROPOSTAS — UM NÚMERO SÓ, EM TODO O LADO. (05-12-2026, d220.)
 *
 * «Menos de 2 horas» (dono e CEO, 05-12-2026; antes eram 6 horas). Daqui lêem
 * o site (páginas, títulos, descrições, FAQ e dados estruturados), o blog, o
 * simulador, os emails, a Vitória e as mensagens automáticas, o backoffice
 * (a cobertura por concelho mede a 1.ª proposta contra este prazo) e as apps
 * (que recebem a promessa do servidor, em `catalogo-da-app.ts`).
 *
 * Mudar o prazo é mudar `HORAS_DAS_PROPOSTAS` e mais nada: o teste
 * `d220-prazo-das-propostas.test.ts` chumba um prazo escrito à mão.
 *
 * NÃO É ESTE PRAZO: a validade da proposta, as 2 h sem resposta do parceiro
 * que passam o pedido à equipa (d97), o horário de atendimento, os
 * seguimentos de 24 h e 72 h — cada um tem a sua constante.
 *
 * ESTE FICHEIRO NÃO IMPORTA NADA, de propósito: o next.config e o middleware
 * lêem `mudancas-cidades.ts`, que lê daqui (sem caminhos «@/…»).
 */
export const HORAS_DAS_PROPOSTAS = 2;

export const PRAZO_DAS_PROPOSTAS = {
  /** O número: 2. */
  horas: HORAS_DAS_PROPOSTAS,
  /** Para texto corrido: «2 horas» («Propostas em menos de 2 horas»). */
  porExtenso: `${HORAS_DAS_PROPOSTAS} horas`,
  /** Para selos e números em destaque: «<2h». */
  curto: `<${HORAS_DAS_PROPOSTAS}h`,
  /**
   * «Propostas em menos de 2 horas» — a primeira metade da promessa do prazo
   * (PROMESSA_DO_PRAZO, promessas-publicas.ts).
   */
  frase: `Propostas em menos de ${HORAS_DAS_PROPOSTAS} horas`,
  /** Nas páginas em inglês: «2 hours». */
  emIngles: `${HORAS_DAS_PROPOSTAS} hours`,
} as const;
