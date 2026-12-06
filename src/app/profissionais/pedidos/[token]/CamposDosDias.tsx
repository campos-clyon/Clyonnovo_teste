"use client";

import { useState } from "react";
import {
  AJUDA_DOS_DIAS,
  DESTAQUE_DOS_DIAS,
  ESCOLHA_VAZIA,
  MAXIMO_DE_DIAS,
  ROTULO_HORA,
  ROTULO_MANHA,
  ROTULO_TARDE,
  TITULO_DOS_DIAS,
  alternarODia,
  diasParaEscolher,
  mudarODia,
  oQueOClienteLe,
  type EscolhaDosDias,
  type QuandoNoDia,
} from "@/lib/dias-da-proposta";

/**
 * A PROPOSTA TRAZ O DIA — d241 (06-12-2026). Ao propor (ou aceitar), ele diz
 * se quiser 1 ou 2 dias em que pode ir, cada um de manhã, à tarde ou a uma
 * hora. Os textos, a escolha e o que vai no POST são os de
 * `dias-da-proposta.ts` (os mesmos da app Pro). O estado vive em quem chama.
 */

export { diasParaEnviar } from "@/lib/dias-da-proposta";

export function useEstadoDosDias() {
  return useState<EscolhaDosDias>(ESCOLHA_VAZIA);
}

const QUANDOS: Array<[QuandoNoDia, string]> = [
  ["manha", ROTULO_MANHA],
  ["tarde", ROTULO_TARDE],
  ["hora", ROTULO_HORA],
];

export default function CamposDosDias({ estado, onMudar }: { estado: EscolhaDosDias; onMudar: (e: EscolhaDosDias) => void }) {
  const opcoes = diasParaEscolher(new Date());
  const resumo = oQueOClienteLe(estado);

  return (
    <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
      <p className="text-sm font-semibold text-slate-900">{TITULO_DOS_DIAS}</p>
      <p className="mt-0.5 text-xs font-semibold text-emerald-800">{DESTAQUE_DOS_DIAS}</p>
      <p className="mt-1 text-xs text-slate-600">{AJUDA_DOS_DIAS}</p>
      <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
        {opcoes.map((o) => {
          const sim = estado.dias.some((d) => d.dia === o.dia);
          const cheio = !sim && estado.dias.length >= MAXIMO_DE_DIAS;
          return (
            <button
              key={o.dia}
              type="button"
              onClick={() => onMudar(alternarODia(estado, o.dia))}
              disabled={cheio}
              aria-pressed={sim}
              className={`rounded-lg border px-1 py-1.5 text-xs font-medium transition disabled:opacity-40 ${
                sim ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-emerald-500"
              }`}
            >
              {o.rotulo}
            </button>
          );
        })}
      </div>
      {estado.dias.map((d) => (
        <div key={d.dia} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="w-20 font-medium text-slate-800">{opcoes.find((o) => o.dia === d.dia)?.rotulo ?? d.dia}</span>
          {QUANDOS.map(([q, rotulo]) => (
            <label key={q} className="flex items-center gap-1 text-slate-700">
              <input type="radio" name={`quando-${d.dia}`} checked={d.quando === q} onChange={() => onMudar(mudarODia(estado, d.dia, { quando: q }))} />
              {rotulo}
            </label>
          ))}
          {d.quando === "hora" && (
            <input
              type="time"
              value={d.hora}
              onChange={(ev) => onMudar(mudarODia(estado, d.dia, { hora: ev.target.value }))}
              aria-label={`Hora em ${d.dia}`}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900"
            />
          )}
        </div>
      ))}
      {resumo && <p className="mt-2 text-xs text-slate-700">{resumo}</p>}
    </div>
  );
}
