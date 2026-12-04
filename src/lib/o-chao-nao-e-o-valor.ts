/**
 * d217 (04-12-2026): O CHÃO NÃO É O VALOR A PROPOR.
 *
 * Parceiros liam o custo mínimo da «Sugestão CLYON, calculada para si» (e os
 * atalhos +10/+20/+40 % que partiam dessa conta, e o exemplo «120,50» do
 * campo) como o preço a propor — no #732 houve quem propusesse 105 € num
 * pedido de 350 € sem IVA. O valor de partida é o «Valor sugerido pela CLYON»
 * do pedido; a conta do custo é só o chão de cada um: abaixo dele, prejuízo.
 *
 * Uma só fonte para o painel do site e para a app Pro: a base dos atalhos, o
 * exemplo do campo, os atalhos, os textos e a regra do aviso antes de enviar
 * («muito abaixo» = mais de 40 % abaixo do valor sugerido, ou abaixo do chão).
 * O aviso não bloqueia: pede confirmação.
 */

/** Os atalhos, sobre o valor sugerido do pedido: −20 %, −10 %, +10 %, +20 %. */
export const PASSOS_SOBRE_O_SUGERIDO = [-0.2, -0.1, 0.1, 0.2] as const;

/** O exemplo do campo fica abaixo do valor sugerido — o parceiro só vê o número. */
const EXEMPLO_ABAIXO_DO_SUGERIDO = 0.2;

/** Mais de 40 % abaixo do valor sugerido é «muito abaixo». */
export const FOLGA_ABAIXO_DO_SUGERIDO = 0.4;

const positivo = (v: number | null | undefined): v is number => v != null && Number.isFinite(v) && v > 0;

/** Valores pequenos (uma carga de 18 €) ficam ao cêntimo; o resto, ao euro. */
function arredondar(v: number): number {
  return v < 20 ? Math.round((v + Number.EPSILON) * 100) / 100 : Math.round(v);
}

/**
 * A BASE DA PROPOSTA: o «Valor sugerido pela CLYON» do pedido, sem IVA, na
 * unidade do pedido (total, por hora, por carga). Sem ele, a conta do custo.
 */
export function baseDaProposta(
  valorSugeridoDoPedido: number | null | undefined,
  precoDaConta?: number | null,
): number | null {
  if (positivo(valorSugeridoDoPedido)) return valorSugeridoDoPedido;
  if (positivo(precoDaConta)) return precoDaConta;
  return null;
}

/** O exemplo do campo (no #732: 350 → 280). */
export function exemploDoValor(base: number | null | undefined): number | null {
  return positivo(base) ? arredondar(base * (1 - EXEMPLO_ABAIXO_DO_SUGERIDO)) : null;
}

/** Os quatro atalhos (no #732: 280 · 315 · 385 · 420). */
export function atalhosDoValor(base: number | null | undefined): { rotulo: string; valor: number }[] {
  if (!positivo(base)) return [];
  return PASSOS_SOBRE_O_SUGERIDO.map((p) => ({
    rotulo: `${p < 0 ? "−" : "+"}${Math.round(Math.abs(p) * 100)} %`,
    valor: arredondar(base * (1 + p)),
  }));
}

/** A linha por cima do campo. */
export function coloqueOSeuValor(base: "total" | "hora" | "carga" | string | null | undefined): string {
  if (base === "hora") return "Coloque o seu valor por hora (sem IVA)";
  if (base === "carga") return "Coloque o seu valor por carga (sem IVA)";
  return "Coloque o seu valor (sem IVA)";
}

/** O botão que abre a conta do custo, recolhida por omissão. */
export const VER_O_SEU_CUSTO = "Ver o seu custo";

/** O nome do custo mínimo, para não parecer o número principal. */
export const ROTULO_DO_CHAO = "O seu chão";

/** A frase curta do chão, sempre à vista (o valor já formatado, ex. «90,66 €»). */
export function fraseDoChao(chaoFormatado: string): string {
  return `Não é o valor a propor: é só o seu chão. Abaixo de ${chaoFormatado} tem prejuízo.`;
}

/** Como preencher o tempo e as pessoas (dentro da conta). */
export const COMO_PREENCHER_O_CHAO =
  "Ajuste o tempo e as pessoas ao que o trabalho vai mesmo levar; o chão refaz-se. " +
  "Depois proponha a partir do valor sugerido, não do chão.";

/** O aviso antes de enviar uma proposta muito abaixo do sugerido. */
export const AVISO_MUITO_ABAIXO_DO_SUGERIDO = "Está muito abaixo do valor sugerido para este pedido. Tem a certeza?";
export const AVISO_ABAIXO_DO_CHAO = "Está abaixo do seu chão: com este valor tem prejuízo. Tem a certeza?";
export const BOTAO_ENVIAR_NA_MESMA = "Sim, enviar na mesma";
export const BOTAO_REVER_O_VALOR = "Rever o valor";

/**
 * O valor escrito está muito abaixo do sugerido (mais de 40 %) ou abaixo do
 * chão? Sem referência não há com que comparar: nunca avisa.
 */
export function muitoAbaixoDoSugerido(
  valor: number | null | undefined,
  sugerido: number | null | undefined,
  chao?: number | null,
): boolean {
  return avisoDoValor(valor, sugerido, chao) != null;
}

/** O texto do aviso para este valor, ou null. Abaixo do chão diz que dá prejuízo. */
export function avisoDoValor(
  valor: number | null | undefined,
  sugerido: number | null | undefined,
  chao?: number | null,
): string | null {
  if (!positivo(valor)) return null;
  if (positivo(chao) && valor < chao) return AVISO_ABAIXO_DO_CHAO;
  if (positivo(sugerido) && valor < sugerido * (1 - FOLGA_ABAIXO_DO_SUGERIDO)) return AVISO_MUITO_ABAIXO_DO_SUGERIDO;
  return null;
}

/** A pergunta da Ajuda (painel e app). */
export const PERGUNTA_DA_SUGESTAO = "A Sugestão CLYON é o preço a propor?";
export const RESPOSTA_DA_SUGESTAO =
  "Não. O ponto de partida é o «Valor sugerido pela CLYON» do pedido, sem IVA; os atalhos do campo partem dele. " +
  "A conta do seu custo («Ver o seu custo») é só o seu chão: uma referência para não propor abaixo do que lhe dá prejuízo. " +
  COMO_PREENCHER_O_CHAO;
