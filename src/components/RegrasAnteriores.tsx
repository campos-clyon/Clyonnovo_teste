import type { ReactNode } from "react";
import {
  CONTRATADOS_ATE_POR_EXTENSO,
  NOVO_MODELO_DESDE_POR_EXTENSO,
  TRABALHOS_CLYON_NO_MODELO_ANTIGO_ATE_POR_EXTENSO,
  VERSAO_DOS_TERMOS_DE_15_11_POR_EXTENSO,
} from "@/lib/novo-modelo";

/**
 * AS REGRAS ANTERIORES A 15-11-2026 — d10 (`novo-modelo.ts`).
 *
 * Nos Termos e na Privacidade o texto do modelo antigo não se apaga: continua a
 * valer para os trabalhos que o cliente já pagou à CLYON antes da data (o corte
 * `CORTE_DO_MODELO = "ja_pago_a_clyon"`), para os que já estavam concluídos e
 * para os Trabalhos CLYON registados até 14-11-2026 (d54, `TRABALHOS_CLYON_NO_NOVO_MODELO_DESDE`).
 *
 * Antes da data (`emCaixa` falso) desenha o texto tal e qual, sem nada à volta:
 * a página fica igual à de hoje. A partir da data, mete-o numa caixa com o
 * título que diz a quem vale. O teste da orquestra (regra s) deixa as palavras
 * do modelo antigo só aqui dentro, ou em declarações com «ANTIGO» no nome.
 */
export const TITULO_DAS_REGRAS_ANTIGAS =
  `Regras anteriores a ${NOVO_MODELO_DESDE_POR_EXTENSO} — valem só para os trabalhos já pagos à CLYON antes ` +
  "dessa data (incluindo os pagos depois por uma referência Multibanco emitida antes dela), para os que nessa " +
  `data já estavam concluídos e para os trabalhos de valor fixo combinados com a CLYON registados até ${TRABALHOS_CLYON_NO_MODELO_ANTIGO_ATE_POR_EXTENSO}.`;

/**
 * AS REGRAS DE 15-11-2026, PARA OS CONTRATADOS ATÉ 15-12-2026 (d185; era 14-12) — d163 (CEO e dono,
 * 30-11-2026). A versão de 30-11 dos Termos e da Privacidade (a fatura única)
 * vale para os trabalhos contratados a partir de 16-12-2026
 * (`FATURA_UNICA_DESDE`); os contratados antes continuam com as regras de 15-11,
 * até ao fim. Esse texto não se apaga: vai nesta caixa, ao lado do novo, já
 * desde a publicação (não depende da data).
 */
/** d185: a véspera da fatura única (16-12-2026), lida da data. */
export { CONTRATADOS_ATE_POR_EXTENSO };

export const TITULO_DAS_REGRAS_ATE_14_12 =
  `Trabalhos contratados até ${CONTRATADOS_ATE_POR_EXTENSO}: continuam com as regras da versão de ` +
  `${VERSAO_DOS_TERMOS_DE_15_11_POR_EXTENSO}, até ao fim.`;

export function RegrasAte14De12({ children }: { children: ReactNode }) {
  return (
    <div data-regras-ate-14-12="" className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
      <p className="font-semibold text-slate-800">{TITULO_DAS_REGRAS_ATE_14_12}</p>
      {children}
    </div>
  );
}

export function RegrasAnteriores({ emCaixa, children }: { emCaixa: boolean; children: ReactNode }) {
  if (!emCaixa) return <>{children}</>;
  return (
    <div data-regras-anteriores="" className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
      <p className="font-semibold text-slate-800">{TITULO_DAS_REGRAS_ANTIGAS}</p>
      {children}
    </div>
  );
}
