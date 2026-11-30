import { negociacoesDoProfissional } from "./db";
import { dividasDe } from "./carteira";
import { trabalhosDaCarteira } from "./carteira-do-profissional";

/**
 * AS DÍVIDAS QUE O «PAGAR» DA CARTEIRA COBRE — d167 (30-11-2026). As mesmas
 * que a carteira mostra por pagar (`dividasDe`), sem as que só se descontam no
 * saldo. A rota da carteira e a do pagamento leem esta lista: o total do botão
 * e o total da referência são o mesmo número.
 */
export function negociacoesAPagar(
  dividas: ReadonlyArray<{ negociacaoId: number; paga: boolean; descontaNoSaldo?: boolean }>,
): number[] {
  return dividas.filter((d) => !d.paga && !d.descontaNoSaldo).map((d) => d.negociacaoId);
}

export async function negociacoesAPagarDoProfissional(providerId: number, agora: Date = new Date()): Promise<number[]> {
  const linhas = await negociacoesDoProfissional(providerId);
  const trabalhos = await trabalhosDaCarteira(linhas);
  return negociacoesAPagar(dividasDe(trabalhos, agora));
}
