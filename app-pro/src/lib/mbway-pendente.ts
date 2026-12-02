/**
 * O MB WAY À ESPERA DE CONFIRMAÇÃO NA CARTEIRA — d43 (02-12-2026).
 *
 * Quem pediu o pagamento por MB WAY e saiu do ecrã (ou recarregou a carteira)
 * deixava de ver que o pedido ainda vale: só a referência Multibanco aparecia.
 * O site manda-o em `pagar.vivo` (`metodo: "mbway"`, enquanto vale); a app diz
 * o valor e o que fazer. Puro: corre nos testes do site.
 */
import type { PagarDaCarteira } from "../../../src/lib/pagar-na-carteira-no-ecra";

export function mbwayPendente(pagar: Pick<PagarDaCarteira, "vivo"> | null | undefined, euros: (v: number) => string): string | null {
  const v = pagar?.vivo;
  if (!v || v.metodo !== "mbway") return null;
  return `Tem um pedido de ${euros(v.valor)} à espera no seu MB WAY. Abra a aplicação MB WAY e confirme; quando o pagamento entrar, a carteira atualiza sozinha.`;
}
