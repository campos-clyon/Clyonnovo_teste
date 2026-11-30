import { DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO } from "@/lib/novo-modelo";

/**
 * O BLOCO «DEU O TRABALHO POR FEITO» DA MESA NUM TRABALHO DO MODELO DE 15-11 —
 * d53 (16-11-2026). O cliente paga ao profissional; a CLYON não recebe nada
 * dele. O valor é o que o profissional passa à CLYON (a taxa da plataforma e o
 * IVA dela), o mesmo da «Conta do pagamento» (`aPassarAClyonDaConta`); sem ele
 * (a ler), a frase sai sem número. Só no backoffice: diz-se «profissional».
 */
export function backofficeAConfirmarNoNovoModelo(aPassar: number | null, faturaUnica = false): string {
  const valor = aPassar != null && Number.isFinite(aPassar) ? ` (${aPassar.toFixed(2).replace(".", ",")} €)` : "";
  /*
   * d163: na fatura única (contratado a partir de 15-12-2026) o profissional
   * fatura ao cliente o total e passa à CLYON só a taxa, sem IVA — a CLYON
   * fatura-lha, isenta (art. 53.º do CIVA).
   */
  if (faturaUnica) {
    return (
      "O cliente paga diretamente ao profissional, que lhe fatura o total. Quando o trabalho fica confirmado, o profissional " +
      `recebe a referência para passar à CLYON só a taxa da plataforma, sem IVA${valor}, e tem ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias para pagar. ` +
      "A CLYON fatura-lhe essa taxa, isenta (art. 53.º do CIVA)."
    );
  }
  return (
    "O cliente paga diretamente ao profissional. Quando o trabalho fica confirmado, o profissional recebe a " +
    `referência para passar à CLYON a taxa da plataforma e o IVA dela${valor}, e tem ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias para pagar.`
  );
}
