/**
 * UM TRABALHO CLYON PAGA-SE PELA NEGOCIAÇÃO? — d6, 31-10-2026. Puro, sem
 * dependências: lido pelo acesso ao pagamento e pelo fim do Trabalho CLYON.
 */

/**
 * Pagar a negociação é pagar o preço do cliente? Só no modelo com taxa (desde
 * 08-10-2026), e só quando o valor dela é o valor fixo do pedido — o preço ao
 * cliente, sem IVA. Em qualquer outro caso, paga-se pela referência da CLYON.
 */
export function sePagaPelaNegociacao(
  pedido: { valorFixoClyon?: unknown; taxaClyon?: unknown },
  linha: { valorAcordado?: unknown; valorPorHora?: unknown; horasConfirmadasEm?: unknown },
): boolean {
  if (pedido.valorFixoClyon == null || pedido.taxaClyon == null) return false;
  const fixo = Number(pedido.valorFixoClyon);
  const igual = (v: unknown) => {
    const n = Number(v);
    return v != null && Number.isFinite(fixo) && Number.isFinite(n) && fixo > 0 && Math.abs(fixo - n) < 0.005;
  };
  /*
   * d204 (03-12-2026): À HORA, COM AS HORAS CONFIRMADAS, o valor da negociação
   * passa a ser o total das horas (`confirmarHorasDoTrabalho`) e o valor fixo do
   * pedido continua a ser o preço de UMA hora — o que confere é o valor por hora.
   */
  if (linha.horasConfirmadasEm != null && igual(linha.valorPorHora)) return true;
  return igual(linha.valorAcordado);
}
