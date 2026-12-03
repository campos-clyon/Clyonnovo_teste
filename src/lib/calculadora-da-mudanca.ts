/**
 * A CALCULADORA DA MUDANÇA — d196b (o CEO e o dono, 03-12-2026).
 *
 * A mesma excepção que o entulho já tem (`CalculadoraDeEntulho` +
 * `referenciaDoEntulho`): a pessoa diz a casa, os andares e a equipa, e vê
 * quantas horas leva e quanto custa, desde. Nenhum número vive aqui:
 *
 *   · as horas são as da tabela (`intervaloDeHoras`, com `MINIMO_DE_HORAS`),
 *     com a equipa que a casa aceita (`pessoasParaACasa`: T3 e T4+ só com 3);
 *   · o preço da hora é o preço público que as páginas já dizem — o «desde»
 *     da lista de parceiros (2 pessoas: `desde`; 3 pessoas: `desde3`), ou, com
 *     a lista vazia, a referência (`precoPorHoraDaEquipa`);
 *   · o total é horas × hora, nos dois extremos — «desde», sem o material, os
 *     km acima do raio nem os extras, como o passo 2 do simulador sem casa
 *     (`estimativaDaMudanca`).
 *
 * Os andares sem elevador NÃO mudam as horas: a tabela não tem essa regra
 * (o valor por andar da tabela é só da referência, com a lista vazia). Diz-se
 * a frase, sem número (`ANDARES_SEM_ELEVADOR_NA_CALCULADORA`).
 */

import { TAXA_IVA } from "./taxas-plataforma";
import {
  MINIMO_DE_HORAS,
  TIPOLOGIAS,
  TIPOLOGIA_POR_EXTENSO,
  andaresAPe,
  intervaloDeHoras,
  ivaDoIsento,
  pessoasDoMotor,
  pessoasParaACasa,
  precoPorHoraDaEquipa,
  type IntervaloDeHoras,
  type PontaDaMudanca,
  type Tipologia,
} from "./tabela-das-mudancas";
import type { PrecoPublicoDasMudancas, ValorDaHora } from "./preco-publico-das-mudancas";

export type EntradaDaCalculadora = {
  tipologia: Tipologia;
  /** A equipa pedida; numa casa que só se faz com 3, conta 3. Sem ela, a do motor (2 quando a casa a aceita). */
  pessoas?: 2 | 3 | null;
  origem?: PontaDaMudanca;
  destino?: PontaDaMudanca;
};

export type ResultadoDaCalculadora = {
  tipologia: Tipologia;
  /** A equipa com que se contou. */
  pessoas: 2 | 3;
  /** Se a equipa foi forçada a 3 (T3, T4+) quando se pediram 2. */
  soComTres: boolean;
  horas: IntervaloDeHoras;
  /** O preço da hora, desde — null quando a lista não tem preço para esta equipa. */
  porHora: ValorDaHora | null;
  /** O total desde, nos dois extremos das horas — null sem preço da hora. */
  total: { minimo: ValorDaHora; maximo: ValorDaHora } | null;
  /** `true` com a lista vazia: o preço é o da referência. */
  referencia: boolean;
  /** Andares a pé (sem elevador), nas duas pontas. Não mudam as horas. */
  andaresAPe: number;
};

/** O preço da hora, desde, para esta equipa. */
export function horaDaEquipa(preco: PrecoPublicoDasMudancas, pessoas: 2 | 3): ValorDaHora | null {
  if (preco.tipo === "parceiros") return (pessoas === 3 ? preco.desde3 : preco.desde) ?? null;
  const semIvaCent = Math.round(precoPorHoraDaEquipa(pessoas) * 100);
  return { semIvaCent, comIvaCent: Math.round(semIvaCent * (1 + TAXA_IVA)) };
}

function vezes(h: number, v: ValorDaHora): ValorDaHora {
  return {
    semIvaCent: Math.round(h * v.semIvaCent),
    comIvaCent: Math.round(h * v.comIvaCent),
    ...(v.isento ? { isento: true } : {}),
    ...(v.faturaUnica ? { faturaUnica: true } : {}),
  };
}

export function calcularMudanca(preco: PrecoPublicoDasMudancas, e: EntradaDaCalculadora): ResultadoDaCalculadora {
  const pedidas = e.pessoas ?? pessoasDoMotor(e.tipologia);
  const pessoas = pessoasParaACasa(e.tipologia, pedidas);
  // O mínimo: o da tabela, ou o mais baixo dos parceiros da lista, se for maior.
  const minimo = Math.max(MINIMO_DE_HORAS, preco.tipo === "parceiros" ? (preco.minimoHoras?.de ?? 0) : 0);
  const horas = intervaloDeHoras(e.tipologia, false, pessoas, minimo);
  const porHora = horaDaEquipa(preco, pessoas);
  return {
    tipologia: e.tipologia,
    pessoas,
    soComTres: pessoas !== pedidas,
    horas,
    porHora,
    total: porHora ? { minimo: vezes(horas[0], porHora), maximo: vezes(horas[1], porHora) } : null,
    referencia: preco.tipo !== "parceiros",
    andaresAPe:
      andaresAPe(e.origem?.floor, e.origem?.hasElevator) + andaresAPe(e.destino?.floor, e.destino?.hasElevator),
  };
}

/* ── O QUE SE DIZ ─────────────────────────────────────────────────────────── */

const euros = (cent: number) => `${(cent / 100).toFixed(2).replace(".", ",")} €`;
const deA = (a: number, b: number) => (a === b ? euros(a) : `${euros(a).replace(" €", "")}–${euros(b)}`);

/** «desde 45,00 € + IVA (55,35 € com IVA)»; num parceiro isento, pelo total («(IVA incluído)»). */
export function desdeEmTexto(min: ValorDaHora, max: ValorDaHora = min): string {
  if (min.isento) return `desde ${deA(min.comIvaCent, max.comIvaCent)} (${ivaDoIsento(min)})`;
  return `desde ${deA(min.semIvaCent, max.semIvaCent)} + IVA (${deA(min.comIvaCent, max.comIvaCent)} com IVA)`;
}

/** As casas, na ordem e com os nomes da tabela («alguns móveis», «T0 / estúdio», …). */
export const CASAS_DA_CALCULADORA: ReadonlyArray<{ id: Tipologia; nome: string }> = TIPOLOGIAS.map((id) => ({ id, nome: TIPOLOGIA_POR_EXTENSO[id] }));

export const ANDARES_SEM_ELEVADOR_NA_CALCULADORA = "Andares sem elevador podem acrescentar tempo.";

export const AVISO_DA_CALCULADORA =
  "É uma estimativa, sem o material, os km acima do incluído e os extras. O preço final vem nas propostas dos parceiros aprovados, antes de marcar.";

export const BOTAO_DA_CALCULADORA = "Pedir propostas grátis";
