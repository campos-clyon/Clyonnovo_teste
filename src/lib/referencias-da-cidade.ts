import { ESVAZIAMENTO_POR_ESPACO, ESVAZIAMENTO_POR_TIPOLOGIA, PECAS_DE_REFERENCIA, PRECOS, comMaiuscula } from "./precos-publicos";
import {
  MOVEIS_POR_PECA_COM_OS_ANDARES,
  PROPOSTA_COM_FOTOGRAFIAS,
  etiquetaComOIvaAoLado,
  faixaSemEComIva,
  precoDaPecaComOIva,
  valorSemEComIva,
} from "./preco-de-referencia";
import { emTerra } from "./preposicao-da-terra";
import { linhasDoEntulho, linhasDosMonosEMoveis, type Valor } from "./quanto-custa";

/**
 * OS PREÇOS DE REFERÊNCIA DAS PÁGINAS DE CIDADE — 31-10-2026.
 *
 * O bloco «Referências úteis para o Barreiro, sem IVA» das páginas de monos,
 * de entulho e de esvaziamento não tinha preço nenhum: só a recolha de móveis
 * tinha referências, e os outros três serviços caíam em três frases gerais
 * («depende do volume e dos acessos»), sem um número, por baixo de um título
 * que prometia valores. O Marketing viu-o no ar no Barreiro, em Lisboa e no
 * Seixal.
 *
 * Aqui ficam as referências de cada serviço, lidas das fontes únicas
 * (`precos-publicos.ts`, e através de `quanto-custa.ts` também
 * `sacos-de-entulho.ts`) e escritas como o simulador e a app as escrevem
 * (`preco-de-referencia.ts`): o valor sem IVA e, ao lado, o com IVA. Nenhum
 * número se escreve aqui à mão. Um serviço sem referências devolve uma lista
 * vazia, e a página não mostra o bloco.
 */

export type ReferenciaDaCidade = {
  /** «Sofá de 2 a 3 lugares», «Até 1 m³ (≈ 40 sacos)». */
  oQue: string;
  /** Uma linha pequena por baixo, quando ajuda a escolher. */
  exemplo?: string;
  /**
   * «40 – 70 € + IVA (49,20 – 86,10 € com IVA)», «desde 120 € + IVA (147,60 €
   * com IVA)» — ou, quando a grelha não tem número, a proposta com fotografias.
   */
  preco: string;
};

/** O valor de uma linha da grelha, com o IVA ao lado — nunca o sem IVA sozinho. */
export function precoComOIvaAoLado(v: Valor): string {
  switch (v.tipo) {
    case "faixa":
      return faixaSemEComIva(v.de, v.ate);
    case "desde":
      return `desde ${valorSemEComIva(v.de)}`;
    case "exacto":
      return valorSemEComIva(v.valor);
    case "cerca":
      return `cerca de ${valorSemEComIva(v.valor)}`;
    case "orcamento":
      return PROPOSTA_COM_FOTOGRAFIAS;
  }
}

function exigir(n: number | null | undefined, onde: string): number {
  if (n == null) throw new Error(`${onde} sem preço em precos-publicos.ts`);
  return n;
}

/**
 * «Recolha de móveis no Barreiro» — peça a peça desde 03-11-2026 (d6 v2), com os
 * andares; desde a d7 (04-11-2026) o preço é o «desde» da recolha mínima.
 */
function variosMoveis(cidade: string): ReferenciaDaCidade {
  return {
    oQue: `Recolha de móveis ${emTerra(cidade)}, por peça`,
    exemplo: `${comMaiuscula(MOVEIS_POR_PECA_COM_OS_ANDARES)}.`,
    preco: precoComOIvaAoLado({ tipo: "desde", de: exigir(PRECOS.recolha_moveis.minimo, "recolha_moveis") }),
  };
}

/**
 * As referências de um serviço numa terra, pelo slug do serviço nas páginas
 * de cidade (`recolha-moveis`, `recolha-monos`, `recolha-entulho`,
 * `esvaziamento-casas`). Lista vazia para um serviço que não as tem.
 */
export function referenciasDaCidade(servicoDaCidade: string, cidade: string): ReferenciaDaCidade[] {
  switch (servicoDaCidade) {
    case "recolha-moveis":
      // As peças soltas pela tabela das peças (d7, 04-11-2026: eram faixas
      // próprias); o artigo do sofá diz as mesmas.
      return [
        ...PECAS_DE_REFERENCIA.map((p) => ({
          oQue: p.peca,
          preco: precoDaPecaComOIva(p),
        })),
        variosMoveis(cidade),
      ];

    case "recolha-monos": {
      // A linha dos monos de /precos/recolha-de-monos-e-moveis, e a dos móveis:
      // os móveis velhos também são monos, e é a pergunta que mais se faz.
      const monos = linhasDosMonosEMoveis().find((l) => l.oQue === "Recolha de monos");
      if (!monos) return [];
      return [
        { oQue: `Recolha de monos ${emTerra(cidade)}`, exemplo: monos.exemplo, preco: precoComOIvaAoLado(monos.valor) },
        variosMoveis(cidade),
      ];
    }

    case "recolha-entulho":
      // A grelha de /precos/recolha-de-entulho: os sacos, os três volumes e,
      // acima deles, a proposta com fotografias.
      return linhasDoEntulho().map((l) => ({ oQue: l.oQue, exemplo: l.exemplo, preco: precoComOIvaAoLado(l.valor) }));

    case "esvaziamento-casas": {
      // As tipologias de /esvaziamento-de-casas e, numa linha, a garagem, o
      // sótão e a cave — desde o mais baixo dos três.
      const desdeDosEspacos = Math.min(...ESVAZIAMENTO_POR_ESPACO.map((e) => e.faixas.carrinha.de));
      // «Garagem, sótão ou cave»
      const nomes = ESVAZIAMENTO_POR_ESPACO.map((e, i) => (i === 0 ? e.espaco : e.espaco.toLowerCase()));
      return [
        ...ESVAZIAMENTO_POR_TIPOLOGIA.map((t) => ({
          oQue: t.tipo,
          preco: precoComOIvaAoLado(
            t.maximo != null ? { tipo: "faixa", de: t.minimo, ate: t.maximo } : { tipo: "desde", de: t.minimo },
          ),
        })),
        {
          oQue: `${nomes.slice(0, -1).join(", ")} ou ${nomes[nomes.length - 1]}`,
          preco: precoComOIvaAoLado({ tipo: "desde", de: desdeDosEspacos }),
        },
      ];
    }

    default:
      return [];
  }
}

/**
 * O PREÇO NO PRIMEIRO ECRÃ — 01-12-2026 (d38). Uma linha, por cima do botão,
 * com o valor sem IVA e o com IVA ao lado: o que quem chega de um anúncio ou
 * do Google quer ver sem fazer scroll. Lido das fontes únicas, nunca à mão.
 * `null` para um serviço sem preço publicado (a página não mostra a linha).
 */
export function precoDoPrimeiroEcra(servicoDaCidade: string): { rotulo: string; preco: string } | null {
  const chave: Record<string, string> = {
    "recolha-moveis": "recolha_moveis",
    "recolha-monos": "recolha_monos",
    "recolha-entulho": "recolha_entulho",
    "esvaziamento-casas": "esvaziamento_casa",
    mudancas: "mudanca",
  };
  const k = chave[servicoDaCidade];
  const p = k ? PRECOS[k] : undefined;
  if (!k || !p || p.minimo == null) return null;
  if (k === "recolha_moveis") {
    return { rotulo: "Recolha mínima, e depois por peça", preco: `desde ${valorSemEComIva(p.minimo)}` };
  }
  const preco = etiquetaComOIvaAoLado(k);
  return preco ? { rotulo: "Preço de referência", preco } : null;
}
