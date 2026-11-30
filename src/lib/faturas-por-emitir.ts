import { FATURA_UNICA_DESDE } from "./taxas-plataforma";

/**
 * A FILA «FATURAS POR EMITIR» — 27-10-2026 (d16).
 *
 * Um pagamento confirmado (pelo aviso do euPago, pela consulta à mão ou pela
 * rotina de hora a hora) que leva fatura entra aqui, e sai quando alguém, nos
 * Pagamentos, diz que a fatura foi emitida. Fica no selo dos Pagamentos
 * enquanto houver alguma.
 *
 * Conta só a partir de `FATURA_POR_EMITIR_DESDE`: o que foi pago antes já teve
 * a fatura tratada à mão, e enchia a fila de falsos pendentes.
 *
 * A FATURA ÚNICA — d163 (CEO e dono, 30-11-2026). Nos trabalhos contratados a
 * partir de 15-12-2026 a CLYON fatura a taxa da plataforma AO PARCEIRO, sem IVA
 * (isenta, art. 53.º do CIVA). Cada taxa paga por um parceiro num desses
 * trabalhos (a linha `parte = 'divida'`) entra também na fila, leve ou não a
 * marca `comFactura`: é uma fatura da CLYON ao parceiro, pelo valor pago, que é
 * a taxa sem IVA. A data do contrato decide-se como em `faturaUnicaDaNegociacao`
 * (`contratadaEm`; sem ela, a atribuição ou a criação da negociação).
 *
 * Num ficheiro à parte porque o lêem dois lados — `pagamentos-na-base.ts` (a
 * lista) e `db.ts` (o selo) — e um não pode importar o outro.
 */
export const FATURA_POR_EMITIR_DESDE = "2026-10-27 00:00:00";

/** O corte da fatura única como a base o lê (UTC, sem fuso). Nasce de `FATURA_UNICA_DESDE`. */
export const FATURA_UNICA_DESDE_NA_BASE = FATURA_UNICA_DESDE.toISOString().slice(0, 19).replace("T", " ");

/** A negociação `n` é da fatura única (pela data do contrato)? Para o SQL. */
export const SQL_E_DA_FATURA_UNICA = `(n.contratadaEm >= '${FATURA_UNICA_DESDE_NA_BASE}'
       OR (n.contratadaEm IS NULL AND COALESCE(n.atribuidaEm, n.createdAt) >= '${FATURA_UNICA_DESDE_NA_BASE}'))`;

export const SQL_DAS_FATURAS_POR_EMITIR = `
  FROM pagamentos pg
  LEFT JOIN negociacoes n ON n.id = pg.negociacaoId
 WHERE pg.estado = 'pago'
   AND pg.deTeste = 0
   AND pg.faturaEmitidaEm IS NULL
   AND pg.pagoEm >= '${FATURA_POR_EMITIR_DESDE}'
   AND (
         (pg.comFactura = 1 AND pg.metodo IN ('mbway', 'multibanco'))
      OR (pg.parte = 'divida' AND ${SQL_E_DA_FATURA_UNICA})
       )`;

/** A coluna que diz, em cada linha da fila, se é uma fatura da CLYON ao parceiro (d163). */
export const SQL_AO_PARCEIRO_NA_FILA = `(pg.parte = 'divida' AND ${SQL_E_DA_FATURA_UNICA}) AS aoParceiro`;

/** O que a fila diz de cada fatura: a quem e quanto. */
export const FATURA_AO_PARCEIRO_NA_FILA = "Fatura da CLYON ao parceiro";
export const SEM_IVA_ISENTA = "sem IVA (isenta, art. 53.º do CIVA)";

function emEuros(v: number): string {
  return `${v.toFixed(2).replace(".", ",")} €`;
}

/**
 * «Fatura da CLYON ao parceiro do pedido #712 · 10,00 € sem IVA (isenta, art.
 * 53.º do CIVA)» — d163. `null` nas outras (a fila diz o que sempre disse).
 */
export function aQuemSeFatura(f: { aoParceiro?: boolean | null; pedidoId: number; valor: number }): string | null {
  if (!f.aoParceiro) return null;
  return `${FATURA_AO_PARCEIRO_NA_FILA} do pedido #${f.pedidoId} · ${emEuros(f.valor)} ${SEM_IVA_ISENTA}`;
}
