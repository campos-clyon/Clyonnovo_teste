"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import type { HorasDoTrabalhoClyon } from "@/lib/horas-do-trabalho-clyon";
import { MOTIVO_MAXIMO_DA_CONTESTACAO, MOTIVO_MINIMO_DA_CONTESTACAO } from "@/lib/horas-do-trabalho";

/**
 * AS HORAS DE UM TRABALHO CLYON, NO ECRÃ DO CLIENTE — d204 (03-12-2026).
 * O link do pedido e a conta (os dois pelo `FimDoTrabalhoClyon`). «Confirmo as
 * horas», ou «Não concordo» linha a linha: as horas de cada dia, o material,
 * ou outra coisa — cada uma com o porquê. A contestação passa à equipa da
 * CLYON e avisa o parceiro. Os textos e as contas vêm do servidor.
 */
type Linha = { chave: string; rotulo: string; qual: "horas" | "material" | "outro"; dia?: string };

export default function HorasDoTrabalhoClyonNoEcra({
  horas,
  pedidoId,
  negociacaoId,
  token,
  soParaVer,
}: {
  horas: HorasDoTrabalhoClyon;
  pedidoId: number;
  negociacaoId: number;
  token?: string;
  soParaVer: boolean;
}) {
  const [aContestar, setAContestar] = useState(false);
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  const podeResponder = horas.podeResponder && !soParaVer && !feito;

  const linhas: Linha[] = [
    ...(horas.dias.length > 0
      ? horas.dias.map((d) => ({ chave: `dia-${d.dia}`, rotulo: `Horas — ${d.texto}`, qual: "horas" as const, dia: d.dia }))
      : [{ chave: "horas", rotulo: "As horas", qual: "horas" as const, ...(horas.diaUnico ? { dia: horas.diaUnico } : {}) }]),
    ...(horas.temMateriais ? [{ chave: "material", rotulo: "O material", qual: "material" as const }] : []),
    { chave: "outro", rotulo: "Outra coisa", qual: "outro" },
  ];
  const escritas = linhas
    .map((l) => ({ ...l, motivo: (motivos[l.chave] ?? "").trim() }))
    .filter((l) => l.motivo.length > 0);
  const valido = escritas.length > 0 && escritas.every((l) => l.motivo.length >= MOTIVO_MINIMO_DA_CONTESTACAO);

  async function agir(accao: "confirmar_horas" | "contestar_horas") {
    setAEnviar(true);
    setErro(null);
    try {
      const r = await fetch(token ? `/api/negociacao/${token}` : "/api/users/me/negociacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accao,
          pedidoId,
          negociacaoId,
          ...(accao === "contestar_horas"
            ? {
                linhas: escritas.map((l) => ({ qual: l.qual, ...(l.dia ? { dia: l.dia } : {}), motivo: l.motivo })),
                motivo: escritas.map((l) => l.motivo).join(" · "),
              }
            : {}),
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d?.error || "Não foi possível enviar. Tente outra vez.");
      setFeito(accao === "confirmar_horas" ? "Confirmou as horas. Obrigado." : "Enviado. A equipa da CLYON vê consigo e com o parceiro.");
      setAContestar(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível enviar. Tente outra vez.");
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-emerald-300 bg-white p-4 text-left">
      <h3 className="flex items-center gap-2 text-sm font-bold text-tinta">
        <Clock className="h-4 w-4 text-emerald-600" aria-hidden="true" />
        {horas.titulo}
      </h3>
      <p className="mt-2 text-sm font-semibold text-tinta">{horas.texto}</p>
      {horas.dias.length > 0 && (
        <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">
          {horas.dias.map((d) => (
            <li key={d.dia}>{d.texto}</li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-xs text-slate-600">Total: {horas.totalTexto}</p>
      {horas.confirmadas && (
        <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {horas.confirmadasPorTexto === "pela CLYON" ? "Horas confirmadas pela CLYON." : "Confirmou as horas."}
        </p>
      )}
      {!horas.confirmadas && horas.estadoTexto && <p className="mt-2 text-xs text-emerald-800">{horas.estadoTexto}</p>}
      {horas.contestadas && horas.contestacao && (
        <p className="mt-1 rounded-lg bg-slate-50 p-2 text-xs text-slate-700">O que disse: «{horas.contestacao}»</p>
      )}
      {feito && <p className="mt-2 text-sm font-semibold text-emerald-800">{feito}</p>}
      <p className="mt-2 text-[11px] text-tinta-fraca">{horas.regraTexto}</p>

      {podeResponder && !aContestar && (
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={() => agir("confirmar_horas")}
            disabled={aEnviar}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-base font-bold text-white transition active:bg-emerald-700 disabled:opacity-50"
          >
            {aEnviar && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            {horas.botaoConfirmar}
          </button>
          <button
            type="button"
            onClick={() => setAContestar(true)}
            disabled={aEnviar}
            className="w-full py-1 text-center text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 disabled:opacity-50"
          >
            {horas.botaoNaoConcordo}
          </button>
        </div>
      )}
      {podeResponder && aContestar && (
        <div className="mt-3 space-y-3">
          <p className="text-xs font-semibold text-slate-700">Escreva só nas linhas de que discorda, e porquê.</p>
          {linhas.map((l) => (
            <label key={l.chave} className="block text-xs font-semibold text-slate-700">
              {l.rotulo}
              <textarea
                value={motivos[l.chave] ?? ""}
                maxLength={MOTIVO_MAXIMO_DA_CONTESTACAO}
                onChange={(e) => setMotivos({ ...motivos, [l.chave]: e.target.value })}
                rows={2}
                className="mt-1 w-full rounded-xl border-2 border-gray-300 bg-white p-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </label>
          ))}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => agir("contestar_horas")}
              disabled={aEnviar || !valido}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-800 text-sm font-bold text-white disabled:opacity-50"
            >
              {aEnviar && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Enviar
            </button>
            <button
              type="button"
              onClick={() => setAContestar(false)}
              className="min-h-[48px] flex-1 rounded-xl border-2 border-slate-300 bg-white text-sm font-semibold text-slate-700"
            >
              Voltar
            </button>
          </div>
          <p className="text-xs text-slate-500">A equipa da CLYON vê consigo e com o parceiro.</p>
        </div>
      )}
      {erro && <p className="mt-2 text-sm text-red-600">{erro}</p>}
    </div>
  );
}
