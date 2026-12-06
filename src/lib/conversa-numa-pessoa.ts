/**
 * d234b (06-12-2026, CEO e dono) — COM A CONVERSA NUMA PESSOA, NADA AUTOMÁTICO.
 *
 * O #734: o cliente disse que já tinha contratado outra empresa, a Vitória
 * passou a conversa a uma pessoa (d73) — e no dia seguinte saiu «chegaram mais
 * 2 propostas», com os lembretes do orçamento ainda agendados. A entrega da
 * Vitória «soltava-se» ao fim de 2 h sem resposta da equipa (d123), e os
 * lembretes da validade saíam mesmo com a conversa entregue.
 *
 * Agora: enquanto a conversa está com uma pessoa, nada automático sai sobre os
 * pedidos desse número — nem propostas (novas, «chegou mais uma», a edição),
 * nem lembretes da validade (d62/d201), nem o seguimento (d83) — até a pessoa
 * a devolver à Vitória. O que uma pessoa faz à mão («Lembrar agora», «Enviar
 * pela CLYON») continua a sair: é ela a decidir.
 *
 * PURO.
 */

export const MOTIVO_DA_CONVERSA_NUMA_PESSOA =
  "a conversa está com uma pessoa da equipa — nada automático sai até a devolver à Vitória (d234b)";

/** Um envio AUTOMÁTICO a este número pode sair? Com a conversa entregue a uma pessoa, não; à mão, sim. Pura. */
export function oAutomaticoPodeSair(conversaEntregue: boolean, opcoes: { manual?: boolean } = {}): boolean {
  if (opcoes.manual) return true;
  return !conversaEntregue;
}
