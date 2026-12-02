"use client";

import {
  AJUDA_DAS_VIATURAS,
  OPCOES_DE_VIATURA_DO_PARCEIRO,
  PERGUNTA_DAS_VIATURAS,
  alternarViatura,
  type ChaveDoParceiro,
} from "@/lib/viaturas";

/**
 * «COM QUE VIATURAS TRABALHA?» — d36 (02-12-2026).
 *
 * O único sítio onde se desenha a escolha das viaturas do parceiro: a
 * candidatura do site, a inscrição por convite, o perfil do painel e o
 * backoffice usam este componente, e as opções vêm de `viaturas.ts`. Uma ou
 * mais das três viaturas, ou «Não tenho viatura própria» (que desmarca as
 * outras, e vice-versa — `alternarViatura`).
 *
 * `compacta` (o backoffice, de fundo escuro): sem imagens nem texto de ajuda.
 */
export default function EscolhaDasViaturas({
  valor,
  aoMudar,
  erro,
  id,
  compacta = false,
  obrigatoria = false,
}: {
  valor: readonly ChaveDoParceiro[];
  aoMudar: (novo: ChaveDoParceiro[]) => void;
  erro?: string | null;
  id?: string;
  compacta?: boolean;
  obrigatoria?: boolean;
}) {
  return (
    <fieldset id={id} className="scroll-mt-24">
      <legend
        className={
          compacta
            ? "mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            : "text-sm font-medium text-slate-700"
        }
      >
        {PERGUNTA_DAS_VIATURAS}
        {obrigatoria ? " *" : ""}
      </legend>
      {!compacta && <p className="mt-0.5 text-xs text-slate-500">{AJUDA_DAS_VIATURAS}</p>}
      <div className={compacta ? "mt-1 flex flex-wrap gap-1.5" : "mt-2 grid gap-2 sm:grid-cols-2"}>
        {OPCOES_DE_VIATURA_DO_PARCEIRO.map((o) => {
          const marcada = valor.includes(o.chave);
          return (
            <label
              key={o.chave}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 ${
                compacta
                  ? `px-2 py-1 text-xs ${marcada ? "border-cyan-500 bg-cyan-500/10 text-white" : "border-slate-600 bg-slate-950 text-slate-300"}`
                  : `px-3 py-2 text-sm ${marcada ? "border-cyan-600 bg-cyan-50" : "border-gray-300 bg-white"}`
              }`}
            >
              <input
                type="checkbox"
                className="h-4 w-4 shrink-0 accent-cyan-600"
                checked={marcada}
                onChange={() => aoMudar(alternarViatura(valor, o.chave))}
              />
              {!compacta && o.imagem && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={o.imagem}
                  alt=""
                  className="h-10 w-16 shrink-0 object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}
              <span className="leading-tight">
                <span className={`block font-semibold ${compacta ? "" : "text-slate-900"}`}>{o.nome}</span>
                {o.detalhe && (
                  <span className={`block text-xs ${compacta ? "text-slate-400" : "text-slate-600"}`}>{o.detalhe}</span>
                )}
              </span>
            </label>
          );
        })}
      </div>
      {erro && <p className="mt-1 text-xs text-red-600">{erro}</p>}
    </fieldset>
  );
}
