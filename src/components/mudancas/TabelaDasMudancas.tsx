import Link from "next/link";

import {
  SEM_PARCEIROS,
  oQueOExemploLeva,
  type PrecoPublicoDasMudancas,
} from "@/lib/preco-publico-das-mudancas";
import { faixaEmTexto } from "@/lib/lista-de-parceiros-da-mudanca";
import { PEDIR_MUDANCA } from "@/lib/tipos-de-mudanca";
import {
  HORAS_COM_DUAS_PESSOAS,
  HORAS_COM_TRES_PESSOAS,
  MINIMO_DA_MUDANCA_COM_IVA_EM_TEXTO,
  NOTA_DO_T4_OU_MAIOR,
  TIPOLOGIAS,
  DESMONTAGEM_NA_MUDANCA,
  intervaloDeHorasCurto,
  PRECO_POR_HORA,
  PRECO_POR_HORA_COM_IVA,
  desdeDaMudanca,
  IVA_INCLUIDO_NO_DESDE,
  TIPOLOGIA_POR_EXTENSO,
  tabelaEmLinhas,
  type Tipologia,
} from "@/lib/tabela-das-mudancas";

const euros = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;

/**
 * A TABELA DAS MUDANÇAS, À VISTA — 13-10-2026.
 *
 * *«Sim, publicar.»* — o dono, quando se lhe perguntou se a tabela à hora ia
 * para o site. Até aqui as páginas de mudanças diziam «orçamento
 * personalizado» e nenhum número, porque o motor dava 490 € a qualquer
 * mudança e não havia um piso honesto para anunciar. Agora há: é a tabela,
 * a mesma que o motor usa (`tabela-das-mudancas.ts`).
 *
 * Os números estão SEM IVA, como na tabela do dono, e o preço da hora diz-se
 * também com IVA — que é o que o cliente vai pagar.
 *
 * AO PREÇO DE CADA PARCEIRO — 11-11-2026. Com parceiros na lista, a cabeça diz
 * o «desde» deles (equipa de 2); sem nenhum, a tabela de antes, como
 * REFERÊNCIA. A tabela por baixo é sempre a de referência: a hora, os km e o
 * material de cada parceiro vêem-se na lista do simulador.
 *
 * PELA LISTA — d7, 11-11-2026. Com parceiros na lista, a cabeça diz também o
 * «desde» da equipa de 3 e, no lugar da tabela de referência, vêm os exemplos
 * da lista (uma casa por tipologia, com a proteção e os km): a referência só
 * aparece com a lista vazia.
 */
export default function TabelaDasMudancas({
  compacta = false,
  preco = SEM_PARCEIROS,
}: {
  compacta?: boolean;
  preco?: PrecoPublicoDasMudancas;
}) {
  const tipologias = [...TIPOLOGIAS] as Tipologia[];
  // d17 (29-11-2026): o «desde» da cabeça é o da função única — o da lista, ou a referência com a lista vazia.
  const desde = desdeDaMudanca(preco);
  return (
    <div>
      {preco.tipo === "parceiros" ? (
        <>
          <p className="text-3xl font-bold text-slate-900">
            <span className="text-lg font-semibold text-slate-600">desde </span>
            {/* d157c: o parceiro mais barato isento de IVA diz-se pelo total — nunca «X + IVA». */}
            {desde.isento ? (
              <>
                {euros(desde.comIvaCent / 100)} <span className="text-lg font-semibold text-slate-600">por hora</span>
              </>
            ) : (
              <>
                {euros(desde.semIvaCent / 100)} <span className="text-lg font-semibold text-slate-600">+ IVA por hora</span>
              </>
            )}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {desde.isento ? IVA_INCLUIDO_NO_DESDE : `${euros(desde.comIvaCent / 100)} com IVA`} · equipa de 2
            {preco.desde3 && (
              <>
                {" "}
                · com 3 pessoas,{" "}
                {preco.desde3.isento
                  ? `desde ${euros(preco.desde3.comIvaCent / 100)} por hora (${IVA_INCLUIDO_NO_DESDE})`
                  : `desde ${euros(preco.desde3.semIvaCent / 100)} + IVA por hora (${euros(preco.desde3.comIvaCent / 100)} com IVA)`}
              </>
            )}
            . Cada parceiro tem o seu preço por hora: na lista vê a nota, o preço com 2 ou 3 pessoas e o material de
            cada um, e escolhe.
          </p>
        </>
      ) : (
        <>
          <p className="text-3xl font-bold text-slate-900">
            <span className="text-lg font-semibold text-slate-600">Referência: desde </span>
            {euros(desde.semIvaCent / 100)} <span className="text-lg font-semibold text-slate-600">+ IVA por hora</span>
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {euros(desde.comIvaCent / 100)} com IVA com 2 pessoas · com 3 pessoas (carrinha, motorista e 2 ajudantes),{" "}
            {euros(PRECO_POR_HORA)} + IVA por hora ({euros(PRECO_POR_HORA_COM_IVA)} com IVA) · {MINIMO_DA_MUDANCA_COM_IVA_EM_TEXTO}. Cada
            parceiro tem o seu preço por hora: na lista vê o de cada um, e escolhe.
          </p>
        </>
      )}
      <p className="mt-2 text-sm">
        <Link href={PEDIR_MUDANCA} className="font-semibold text-emerald-700 underline">
          Ver os parceiros e os preços
        </Link>
        <span className="text-slate-600"> — o valor final sai das horas, dos km e do material que confirma na folha do dia.</span>
      </p>

      {!compacta && preco.tipo === "parceiros" && (preco.exemplos ?? []).length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-semibold text-slate-900">Pela lista de hoje, por tipologia</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {(preco.exemplos ?? []).map((e) => (
              <li key={e.tipologia} className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
                <p className="text-sm font-semibold text-emerald-800">{TIPOLOGIA_POR_EXTENSO[e.tipologia]}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{faixaEmTexto(e.minimo, e.maximo)}</p>
                <p className="mt-1 text-xs text-slate-600">
                  {intervaloDeHorasCurto(e.horas)} com {e.pessoas} pessoas, {oQueOExemploLeva(e)}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">
            Pelo parceiro com o preço mais baixo de hoje, com os km incluídos dele. Na lista vê a conta de cada parceiro
            para o seu percurso.
          </p>
        </>
      )}

      {!compacta && preco.tipo !== "parceiros" && (
        <>
        <h3 className="mt-6 text-sm font-semibold text-slate-900">A tabela de referência</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {tabelaEmLinhas().map((secao) => (
            <div key={secao.titulo} className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-emerald-800">{secao.titulo}</h3>
              <dl className="mt-3 space-y-2">
                {secao.linhas.map(([o, quanto, comIva]) => (
                  <div key={o} className="flex items-start justify-between gap-3 text-sm">
                    <dt className="text-slate-700">{o}</dt>
                    <dd className="shrink-0 text-right font-semibold text-slate-900">
                      {quanto}
                      {/* O mesmo com IVA, por baixo (31-10-2026). */}
                      {comIva && <span className="block text-xs font-normal text-slate-600">{comIva}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
        </>
      )}

      <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">Quantas horas costuma levar</h3>
        {/* Em intervalo desde 11-11-2026: com 3 e com 2 pessoas; T3 ou maior só com 3. */}
        <ul className="mt-2 flex flex-wrap gap-2">
          {tipologias.map((t) => {
            const com2 = HORAS_COM_DUAS_PESSOAS[t];
            return (
              <li key={t} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                {TIPOLOGIA_POR_EXTENSO[t]}: <strong>{intervaloDeHorasCurto(HORAS_COM_TRES_PESSOAS[t])}</strong> com 3
                {com2 ? <> · {intervaloDeHorasCurto(com2)} com 2</> : <> · só com 3</>}
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-slate-500">
          {DESMONTAGEM_NA_MUDANCA} {NOTA_DO_T4_OU_MAIOR} São horas
          habituais, não um limite: o parceiro diz quantas prevê ao ver o que vai.
        </p>
      </div>

      {preco.tipo !== "parceiros" && (
        <p className="mt-3 text-xs text-slate-500">
          Valores sem IVA e, por baixo de cada um, o mesmo com IVA (23 %).
        </p>
      )}
    </div>
  );
}
