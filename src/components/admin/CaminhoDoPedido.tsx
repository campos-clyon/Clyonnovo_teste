"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { tempoCurto } from "@/lib/caminho-do-pedido";
import type { CaminhoComPassagens } from "@/lib/caminho-do-pedido-na-base";

/**
 * O CAMINHO DO PEDIDO, NO INÍCIO — d197-F0, 03-12-2026. Só leitura.
 *
 * Dos pedidos que entraram no período: quantos chegaram a cada passo, a
 * percentagem da entrada e o tempo mediano desde a entrada; por baixo, as
 * passagens à equipa por motivo. A conta é do servidor
 * (`/api/admin/resumo/caminho-do-pedido`).
 */

const PERIODOS = [7, 30, 90] as const;

export default function CaminhoDoPedido() {
  const { token, ready } = useAdminAuth();
  const [dias, setDias] = useState<(typeof PERIODOS)[number]>(30);
  const [dados, setDados] = useState<CaminhoComPassagens | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/resumo/caminho-do-pedido?dias=${dias}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Não foi possível carregar o caminho do pedido.");
      setDados(json as CaminhoComPassagens);
      setErro("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível carregar o caminho do pedido.");
    }
  }, [token, dias]);

  useEffect(() => {
    if (ready) void carregar();
  }, [ready, carregar]);

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white">O caminho do pedido</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Dos pedidos que entraram no período: quantos chegaram a cada passo e quanto tempo levou desde a entrada.
          </p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Período">
          {PERIODOS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDias(d)}
              aria-pressed={dias === d}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                dias === d ? "bg-slate-700 text-white" : "text-slate-400 hover:bg-slate-800"
              }`}
            >
              {d} dias
            </button>
          ))}
        </div>
      </div>

      {erro ? (
        <p className="mt-3 text-xs text-coral-texto">{erro}</p>
      ) : !dados ? (
        <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> A carregar…
        </p>
      ) : (
        <div className="mt-3 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead>
                <tr className="text-slate-400">
                  <th className="py-1.5 pr-3 font-medium">Passo</th>
                  <th className="py-1.5 pr-3 font-medium">Pedidos</th>
                  <th className="py-1.5 pr-3 font-medium">Da entrada</th>
                  <th className="py-1.5 pr-3 font-medium">Tempo mediano</th>
                </tr>
              </thead>
              <tbody>
                {dados.passos.map((p) => (
                  <tr key={p.id} className="border-t border-slate-800 text-slate-200">
                    <td className="py-1.5 pr-3 whitespace-nowrap">{p.rotulo}</td>
                    <td className="py-1.5 pr-3 font-semibold text-white">{p.n}</td>
                    <td className="py-1.5 pr-3">{p.daEntrada} %</td>
                    <td className="py-1.5 pr-3">{p.id === "entrada" ? "" : tempoCurto(p.medianaHoras)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {dados.tempos && (
            <p className="text-xs text-slate-300">
              Em horas de atendimento (seg–sáb, 9h–20h): 1.ª proposta em{" "}
              <span className="font-semibold text-white">{tempoCurto(dados.tempos.medianaPrimeiraPropostaHoras)}</span>, propostas no cliente em{" "}
              <span className={`font-semibold ${dados.tempos.meta.cumpre === false ? "text-coral-texto" : "text-white"}`}>
                {tempoCurto(dados.tempos.medianaAoClienteHoras)}
              </span>{" "}
              (meta: menos de {dados.tempos.meta.medianaAoClienteHoras} h) · {dados.tempos.aoClienteEm3h.percentagem.toString().replace(".", ",")} % em menos de 3 h.
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-300">Por origem</h3>
              <ul className="mt-1 space-y-0.5 text-xs text-slate-300">
                {dados.porOrigem.map((o) => (
                  <li key={o.origem} className="flex justify-between gap-2">
                    <span>{o.origem}</span>
                    <span className="text-slate-400">
                      {o.pedidos} pedidos · {o.adjudicados} adjudicados
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-300">
                Passagens à equipa ({dados.passagensTotal})
              </h3>
              {dados.passagens.length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">Nenhuma no período.</p>
              ) : (
                <ul className="mt-1 space-y-0.5 text-xs text-slate-300">
                  {dados.passagens.map((p) => (
                    <li key={p.codigo} className="flex justify-between gap-2">
                      <span>{p.nome}</span>
                      <span className="text-slate-400">
                        {p.n}
                        {p.daVitoria !== p.n ? ` (${p.daVitoria} pela Vitória)` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Sem contas de teste. «Adjudicados sem passagem à equipa»: {dados.adjudicadosSemPassagem}. As passagens contam-se desde
            03/12/2026; «Aceite» ainda não tem hora, por isso não tem tempo. «1.ª proposta»: a primeira proposta (ou aceitação) de um parceiro.
          </p>
        </div>
      )}
    </section>
  );
}
