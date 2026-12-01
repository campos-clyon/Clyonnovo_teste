import {
  FICA_PARA_SI,
  linhaQueFechaAConta,
  O_CLIENTE_PAGA_LHE,
  textosDoValorFinal,
  type ValorFinalParaOParceiro,
} from "@/lib/valor-final-para-o-parceiro";

/**
 * O VALOR FINAL DO TRABALHO — d182 (CEO e dono, 01-12-2026), o mesmo bloco da
 * app CLYON Pro (`componentes/ValorFinal.tsx`).
 *
 * *«O valor final tem de aparecer no ecrã deles bem destacado, e o que vão
 * ganhar em verde, também destacado, mas um pouco menor do que o valor total.»*
 *
 * No modelo de 15-11 o cliente paga ao parceiro: «O cliente paga-lhe» é o
 * número maior, «Fica para si» vai a verde por baixo, e uma linha discreta diz
 * o que passa à CLYON (e o IVA da fatura dele) para a conta fechar. Os números
 * vêm de `valor-final-para-o-parceiro.ts` — a conta do backoffice. As cores são
 * as escalas do Tailwind, que o modo escuro do painel inverte (globals.css).
 */
export function ValorFinalDoTrabalho({
  v,
  unidade = "",
  estimativa = null,
  compacto = false,
  className = "",
}: {
  v: ValorFinalParaOParceiro;
  unidade?: string;
  /** Num valor por hora: o total estimado das duas linhas («≈ 184,50 € em 3 h»). */
  estimativa?: { clientePaga: string | null; ficaParaSi: string | null } | null;
  compacto?: boolean;
  className?: string;
}) {
  const t = textosDoValorFinal(v, unidade);
  return (
    <div className={className}>
      <p className="text-xs font-semibold text-slate-500">{O_CLIENTE_PAGA_LHE}</p>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className={`${compacto ? "text-2xl" : "text-3xl"} font-extrabold tabular-nums text-slate-900`}>{t.clientePaga}</span>
        <span className="text-xs font-semibold text-slate-500">{t.semIvaAoLado}</span>
      </p>
      {estimativa?.clientePaga && (
        <p className="text-xs font-semibold text-slate-600">Total estimado {estimativa.clientePaga}</p>
      )}
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="text-sm font-bold text-emerald-600">{FICA_PARA_SI}</span>
        <span className={`${compacto ? "text-lg" : "text-xl"} font-extrabold tabular-nums text-emerald-600`}>{t.ficaParaSi}</span>
        {estimativa?.ficaParaSi && <span className="text-xs font-semibold text-emerald-600">{estimativa.ficaParaSi}</span>}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">{linhaQueFechaAConta(v, unidade)}.</p>
    </div>
  );
}

export { valorFinalDoPedido, valorFinalDoCartaoDoPainel } from "./valor-final-do-pedido";
