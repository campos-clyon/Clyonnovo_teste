/**
 * A VALIDADE DA PROPOSTA, DITA EM PALAVRAS — d185 (CEO e dono, 01-12-2026).
 *
 * Os Termos, a ajuda do parceiro, o /quero-ser-parceiro e o FAQ diziam «uma
 * proposta fica de pé até alguém lhe responder». Desde a d62 (interruptor
 * «Validade dos orçamentos» LIGADO a 18-11-2026) a proposta enviada ao cliente
 * vale `DIAS_DE_VALIDADE` dias e o pedido fecha no dia a seguir ao último aviso,
 * às `HORA_DO_FECHO`h. Se o interruptor for desligado, estas frases mudam com ele.
 *
 * PURO E SEM IMPORTS: a app Pro lê a ajuda (`ajuda-plataforma.ts`), que importa
 * isto — a cadeia tem de ficar em src/lib e sem dependências do servidor.
 * As regras e as datas do ciclo estão em `validade-do-orcamento.ts`, que
 * reexporta estas constantes.
 */

/** Quantos dias vale a proposta, contados do dia do envio (Lisboa). */
export const DIAS_DE_VALIDADE = 3;
/** A hora do fecho, em Lisboa, no dia a seguir ao último aviso. */
export const HORA_DO_FECHO = 18;

/** Ao cliente (Termos, FAQ). */
export const A_PROPOSTA_VALE = `Uma proposta enviada ao cliente vale ${DIAS_DE_VALIDADE} dias. Sem resposta, o pedido é arquivado no ${DIAS_DE_VALIDADE + 1}.º dia depois do envio, às ${HORA_DO_FECHO}h, e os parceiros com proposta são avisados.`;

/** Ao parceiro (ajuda, /quero-ser-parceiro). */
export const A_SUA_PROPOSTA_VALE = `Depois de seguir para o cliente, a sua proposta vale ${DIAS_DE_VALIDADE} dias. Sem resposta dele, o pedido é arquivado no ${DIAS_DE_VALIDADE + 1}.º dia depois do envio, às ${HORA_DO_FECHO}h, e é avisado.`;
