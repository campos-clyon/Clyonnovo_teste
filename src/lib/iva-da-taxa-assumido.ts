/**
 * A CLYON ASSUME O IVA DA TAXA — d188 (CEO e dono, 01-12-2026).
 *
 * Num trabalho do modelo de 15-11, o parceiro passa à CLYON a fatura da taxa: a
 * taxa e o IVA dela (`taxaAPassarAClyon`). Quando o administrador decide que a
 * CLYON fica com o IVA da taxa por sua conta (por exemplo, um trabalho sem
 * fatura do parceiro), o parceiro passa a dever SÓ a taxa.
 *
 * O IVA não desaparece: a CLYON continua a faturar a taxa com IVA e a entregá-lo
 * ao Estado. Passa a ser um custo da CLYON, e as Finanças contam-no assim
 * («IVA da taxa assumido — #N»), com o IVA a entregar inalterado.
 *
 * A marca vive na negociação (`ivaDaTaxaAssumidoPelaClyonEm/Por/Motivo`, só
 * acrescentadas) e entra na conta por um parâmetro de `taxaAPassarAClyon` — a
 * mesma função em todo o lado, nada recalculado à parte.
 *
 * Puro: a escrita está em `iva-da-taxa-assumido-na-base.ts`.
 */

/** A marca gravada na negociação? */
export function ivaDaTaxaAssumidoDaLinha(l: { ivaDaTaxaAssumidoPelaClyonEm?: unknown } | null | undefined): boolean {
  const v = l?.ivaDaTaxaAssumidoPelaClyonEm;
  return v != null && v !== "";
}

/** O motivo tem de dizer alguma coisa. */
export const MOTIVO_MINIMO_DO_IVA_ASSUMIDO = 5;

/** O nome do custo nas Finanças. */
export function nomeDoCustoDoIvaAssumido(pedidoId: number | null | undefined): string {
  return pedidoId != null ? `IVA da taxa assumido — #${pedidoId}` : "IVA da taxa assumido";
}

export type PorqueNaoAssume =
  | "sem_motivo"
  | "nao_e_do_modelo_de_15_11"
  | "ja_assumido"
  | "sem_iva_da_taxa"
  | "iva_ja_pago"
  | "sem_divida";

export const PORQUE_NAO_ASSUME: Record<PorqueNaoAssume, string> = {
  sem_motivo: "Escreva o motivo.",
  nao_e_do_modelo_de_15_11: "Só nos trabalhos do modelo de 15/11, em que o parceiro passa à CLYON a taxa e o IVA dela.",
  ja_assumido: "A CLYON já assumiu o IVA da taxa neste trabalho.",
  sem_iva_da_taxa: "Este trabalho não tem IVA da taxa a passar à CLYON.",
  iva_ja_pago: "O parceiro já pagou o IVA da taxa deste trabalho.",
  sem_divida: "Este trabalho não tem nada por passar à CLYON.",
};

export type EstadoParaAssumir = {
  /** O trabalho segue o modelo de 15-11 (o valor a passar à CLYON é a taxa e o IVA dela). */
  novoModelo: boolean;
  /** Um Trabalho CLYON que o cliente pagou ao profissional (d89) — não é desta conta. */
  trabalhoClyonEmMao?: boolean;
  /** Já assumido (a data gravada). */
  assumidoEm: unknown;
  /** O IVA da taxa deste trabalho, em euros, sem a marca (0 na fatura única). */
  ivaDaTaxa: number;
  /** A parte «IVA» da dívida, como a carteira a lê: `null` = a dívida não existe (ainda). */
  parteDoIva: { paga: boolean } | null;
};

/** Pode o administrador fazer a CLYON assumir o IVA da taxa? `null` = pode. */
export function porqueNaoAssume(e: EstadoParaAssumir, motivo: string): PorqueNaoAssume | null {
  if (motivo.trim().length < MOTIVO_MINIMO_DO_IVA_ASSUMIDO) return "sem_motivo";
  if (!e.novoModelo || e.trabalhoClyonEmMao === true) return "nao_e_do_modelo_de_15_11";
  if (ivaDaTaxaAssumidoDaLinha({ ivaDaTaxaAssumidoPelaClyonEm: e.assumidoEm })) return "ja_assumido";
  if (!(e.ivaDaTaxa > 0)) return "sem_iva_da_taxa";
  if (!e.parteDoIva) return "sem_divida";
  if (e.parteDoIva.paga) return "iva_ja_pago";
  return null;
}

/**
 * O botão só aparece num trabalho do modelo de 15-11, ainda sem a marca, e com
 * a parte do IVA por pagar — a mesma regra da escrita, sem o motivo.
 */
export function podeAssumirOIvaDaTaxa(e: Omit<EstadoParaAssumir, "ivaDaTaxa"> & { ivaDaTaxa?: number }): boolean {
  return porqueNaoAssume({ ...e, ivaDaTaxa: e.ivaDaTaxa ?? 1 }, "x".repeat(MOTIVO_MINIMO_DO_IVA_ASSUMIDO)) === null;
}

const euros = (v: number) => `${(Math.round((v + Number.EPSILON) * 100) / 100).toFixed(2).replace(".", ",")} €`;

/** A frase do histórico do pedido e do registo permanente, com o antes e o depois. */
export function fraseDoIvaAssumido(a: {
  quem: string;
  motivo: string;
  antes: { total: number; iva: number; comissao: number };
  depois: { total: number; comissao: number };
  referenciasCanceladas?: number;
}): string {
  const refs =
    a.referenciasCanceladas && a.referenciasCanceladas > 0
      ? ` ${a.referenciasCanceladas === 1 ? "A referência por pagar do valor antigo ficou cancelada." : `As ${a.referenciasCanceladas} referências por pagar do valor antigo ficaram canceladas.`}`
      : "";
  return (
    `${a.quem} marcou que a CLYON assume o IVA da taxa (${euros(a.antes.iva)}): o parceiro passava ${euros(a.antes.total)} ` +
    `(taxa ${euros(a.antes.comissao)} + IVA ${euros(a.antes.iva)}) e passa só a taxa, ${euros(a.depois.total)}. ` +
    `O IVA continua a ser entregue ao Estado — é um custo da CLYON. Motivo: ${a.motivo.trim().replace(/[.\s]+$/, "")}.${refs}`
  );
}
