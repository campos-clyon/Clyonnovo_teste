/**
 * AS DUAS FATURAS DE CADA TRABALHO — d10, desde 15-11-2026 (dono, 12-11-2026).
 *
 *   · «clyon» — a da taxa da plataforma, emitida pela empresa parceira da CLYON.
 *     Por agora feita à mão pela equipa e anexada ao pedido no backoffice.
 *   · «parceiro» — a do trabalho, emitida pelo parceiro, que a carrega no painel
 *     ou na app.
 *
 * As duas ficam juntas ao pedido; o cliente vê-as na página do pedido, na conta
 * e na app. Uma nova substitui a anterior da mesma parte (a anterior fica na
 * base, inactiva — nada se apaga).
 *
 * A FATURA ÚNICA — d163 (CEO e dono, 30-11-2026). Nos trabalhos contratados a
 * partir de 15-12-2026 (`faturaUnica` das taxas da negociação):
 *
 *   · «parceiro» — a fatura do parceiro ao cliente, pelo TOTAL da proposta (o
 *     trabalho e a taxa da plataforma), com IVA ou isenta;
 *   · «clyon» — a fatura da CLYON AO PARCEIRO, da taxa da plataforma, sem IVA
 *     (isenta, art. 53.º do CIVA). Vê-a o parceiro e a equipa; o cliente nunca
 *     (`asFaturasDoCliente`, e a rota de leitura recusa-lha).
 *
 * Os nomes de antes (`NOME_DA_FATURA`) ficam para os trabalhos contratados antes,
 * até ao fim; `nomeDaFatura(deQuem, faturaUnica)` escolhe.
 *
 * Puro: as rotas e os ecrãs lêem isto. A base está em `faturas-do-trabalho-na-base.ts`.
 */

export type DeQuemEAFatura = "clyon" | "parceiro";

export const PARTES_DAS_FATURAS: DeQuemEAFatura[] = ["clyon", "parceiro"];

export function deQuemValido(v: unknown): v is DeQuemEAFatura {
  return v === "clyon" || v === "parceiro";
}

export const NOME_DA_FATURA: Record<DeQuemEAFatura, string> = {
  clyon: "Fatura da taxa da plataforma",
  parceiro: "Fatura do trabalho",
};

/** Os nomes na fatura única (d163): a do parceiro pelo total, a da CLYON ao parceiro. */
export const NOME_DA_FATURA_UNICA: Record<DeQuemEAFatura, string> = {
  clyon: "Fatura da taxa da plataforma (da CLYON ao parceiro, sem IVA)",
  parceiro: "Fatura do parceiro (pelo total)",
};

/** O nome de cada fatura, pelo modelo do trabalho (d163). */
export function nomeDaFatura(deQuem: DeQuemEAFatura, faturaUnica: boolean | null | undefined): string {
  return (faturaUnica ? NOME_DA_FATURA_UNICA : NOME_DA_FATURA)[deQuem];
}

/** Imagem ou PDF, até 6 MB. */
export const TAMANHO_MAXIMO_DA_FATURA = 6 * 1024 * 1024;

export function tipoDaFaturaAceite(tipo: string): boolean {
  return tipo === "application/pdf" || tipo === "image/jpeg" || tipo === "image/png" || tipo === "image/webp";
}

export const MENSAGENS_DA_FATURA = {
  semFicheiro: "Escolha o ficheiro da fatura.",
  grande: "O ficheiro passa de 6 MB.",
  tipo: "A fatura tem de ser um PDF ou uma imagem (JPG, PNG ou WebP).",
  falhou: "Não foi possível guardar a fatura. Tente novamente.",
  naoE: "Este trabalho não é do modelo em que o cliente paga ao parceiro.",
  porContratar: "Só se junta a fatura a um trabalho contratado.",
} as const;

export type FaturaDoTrabalho = {
  id: number;
  negociacaoId: number;
  pedidoId: number;
  deQuem: DeQuemEAFatura;
  url: string;
  nome: string | null;
  carregadaEm: string | null;
};

/** As duas, para o ecrã da equipa e do parceiro: a activa de cada parte, ou `null`. */
export function asDuasFaturas(faturas: ReadonlyArray<FaturaDoTrabalho>): Record<DeQuemEAFatura, FaturaDoTrabalho | null> {
  return {
    clyon: faturas.find((f) => f.deQuem === "clyon") ?? null,
    parceiro: faturas.find((f) => f.deQuem === "parceiro") ?? null,
  };
}

/**
 * AS FATURAS QUE O CLIENTE VÊ — d163. Na fatura única a «clyon» é da CLYON ao
 * parceiro: não é do cliente e não sai para ele (vem sempre `null`). Nos
 * trabalhos de antes, as duas, como sempre.
 */
export function asFaturasDoCliente(
  faturas: ReadonlyArray<FaturaDoTrabalho>,
  faturaUnica: boolean | null | undefined,
): Record<DeQuemEAFatura, FaturaDoTrabalho | null> {
  const f = asDuasFaturas(faturas);
  return faturaUnica ? { clyon: null, parceiro: f.parceiro } : f;
}

/** O cliente pode abrir esta fatura? Na fatura única, a «clyon» não (d163). */
export function oClientePodeVerAFatura(deQuem: unknown, faturaUnica: boolean | null | undefined): boolean {
  return !(faturaUnica && deQuem === "clyon");
}
