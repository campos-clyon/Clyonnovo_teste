/**
 * O VALOR ÚNICO SOZINHO, DENTRO DA REGRA — d197-F2.3, 03-12-2026. EM ENSAIO.
 *
 * Nos pedidos em que é a CLYON que responde ao cliente (registados pela
 * equipa, ou sem email: `quemNegoceia` = «clyon»), o valor único (d39) é
 * escrito à mão na Mesa; a mediana das propostas é só a sugestão. Aqui, a
 * regra que um dia o pode mandar sozinho:
 *
 *   · pelo menos 2 propostas vivas;
 *   · não é à hora (a mudança à hora tem a folha do dia) nem fora dos 200 km;
 *   · o valor (a mediana, arredondada a 5 €, `valorUnicoSugerido`) com IVA
 *     até 500 € — acima, fica sempre com uma pessoa;
 *   · as propostas perto umas das outras: (maior − menor) ÷ mediana ≤ o
 *     limite de dispersão. O limite fica por decidir pelo dono e por Finanças;
 *     a proposta do I&D é 25 % (`LIMITE_DE_DISPERSAO_PROPOSTO`).
 *
 * Por agora NADA SAI: a rotina só escreve, por pedido, o que faria
 * (`valorUnicoEnsaio`). Pura, para os testes.
 */
import { valorUnicoSugerido } from "./valor-unico";
import { TAXA_IVA } from "./taxas-plataforma";

/** A proposta do I&D para o limite de dispersão (por decidir pelo dono). */
export const LIMITE_DE_DISPERSAO_PROPOSTO = 0.25;
/** Acima disto (com IVA), o valor fica sempre com uma pessoa (a regra dos 500 € da d88). */
export const TECTO_DO_VALOR_UNICO_SOZINHO_COM_IVA = 500;

export type EntradaDoValorUnicoSozinho = {
  /** Os valores que o cliente veria em cada proposta viva, sem IVA (o `semIva`). */
  propostasSemIva: readonly number[];
  aHora: boolean;
  /** Fora dos 200 km (d128): fica sempre com uma pessoa. */
  foraDaZona?: boolean;
  limiteDeDispersao?: number;
};

export type DecisaoDoValorUnicoSozinho =
  | { tipo: "faria"; valorSemIva: number; valorComIva: number; dispersao: number }
  | { tipo: "pessoa"; porque: "poucas_propostas" | "a_hora" | "fora_da_zona" | "acima_de_500" | "dispersao"; dispersao: number | null };

export const PORQUES_DO_VALOR_UNICO_SOZINHO: Readonly<Record<string, string>> = Object.freeze({
  poucas_propostas: "menos de 2 propostas",
  a_hora: "mudança à hora",
  fora_da_zona: "fora dos 200 km",
  acima_de_500: "acima de 500 € com IVA",
  dispersao: "as propostas estão muito afastadas umas das outras",
});

const comIva = (v: number) => Math.round(v * (1 + TAXA_IVA) * 100) / 100;

/** (maior − menor) ÷ mediana, ou null sem valores. */
export function dispersaoDasPropostas(valores: readonly number[]): number | null {
  const v = valores.filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const meio = Math.floor(v.length / 2);
  const mediana = v.length % 2 === 1 ? v[meio] : (v[meio - 1] + v[meio]) / 2;
  return mediana > 0 ? (v[v.length - 1] - v[0]) / mediana : null;
}

export function decidirOValorUnicoSozinho(e: EntradaDoValorUnicoSozinho): DecisaoDoValorUnicoSozinho {
  const valores = e.propostasSemIva.filter((x) => Number.isFinite(x) && x > 0);
  const dispersao = dispersaoDasPropostas(valores);
  if (e.aHora) return { tipo: "pessoa", porque: "a_hora", dispersao };
  if (e.foraDaZona) return { tipo: "pessoa", porque: "fora_da_zona", dispersao };
  if (valores.length < 2) return { tipo: "pessoa", porque: "poucas_propostas", dispersao };
  const valor = valorUnicoSugerido(valores);
  if (valor == null) return { tipo: "pessoa", porque: "poucas_propostas", dispersao };
  if (comIva(valor) > TECTO_DO_VALOR_UNICO_SOZINHO_COM_IVA) return { tipo: "pessoa", porque: "acima_de_500", dispersao };
  const limite = e.limiteDeDispersao ?? LIMITE_DE_DISPERSAO_PROPOSTO;
  if (dispersao == null || dispersao > limite) return { tipo: "pessoa", porque: "dispersao", dispersao };
  return { tipo: "faria", valorSemIva: valor, valorComIva: comIva(valor), dispersao };
}
