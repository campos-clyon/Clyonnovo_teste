"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useAdminAuth } from "@/hooks/useAdminAuth";

/**
 * A VITÓRIA NUM CONTRATADO DA MESA — d180 (01-12-2026).
 *
 * Uma linha por contratado sem dia (ou com o dia passado sem «Está feito»): o
 * que a Vitória já fez («Vitória pediu o dia a 02/12 · 2.ª a 04/12», «Dia
 * marcado pela Vitória a 02/12») e o que vai fazer a seguir. Com a rotina
 * desligada (Configs › Assistente › «Dia dos contratados»), a linha diz o que
 * ela faria — o ensaio. Os botões: «Mandar já» (a próxima mensagem sai sem
 * esperar pelo prazo, nunca duas automáticas no mesmo dia), «Parar» e
 * «Retomar».
 */
export type VitoriaNoContratadoNaMesa = {
  pedidoId: number;
  negociacaoId: number;
  situacao: "sem_dia" | "sem_hora" | "dia_passado";
  linha: string;
  aSeguir: string;
  parado: boolean;
};

export default function VitoriaNoContratado({
  estado,
  ligada,
  onFeito,
  onErro,
}: {
  estado: VitoriaNoContratadoNaMesa;
  /** A rotina está ligada? Desligada, a linha é o ensaio. */
  ligada: boolean;
  onFeito: (texto: string) => void;
  onErro: (texto: string) => void;
}) {
  const { token } = useAdminAuth();
  const [aGuardar, setAGuardar] = useState<string | null>(null);

  async function accao(qual: "mandar" | "parar" | "retomar") {
    if (!token) return;
    if (qual === "parar" && !window.confirm(`Parar a Vitória no pedido #${estado.pedidoId}? O dia fica com a equipa.`)) return;
    setAGuardar(qual);
    try {
      const r = await fetch("/api/admin/vitoria-nos-contratados", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pedidoId: estado.pedidoId, accao: qual }),
      });
      const d = (await r.json().catch(() => ({}))) as { texto?: string; error?: string };
      if (!r.ok) onErro(d.error ?? d.texto ?? "Não foi possível falar com a Vitória.");
      else onFeito(`#${estado.pedidoId}: ${d.texto ?? "feito."}`);
    } catch {
      onErro("Erro de rede.");
    } finally {
      setAGuardar(null);
    }
  }

  const aSeguir = estado.parado ? "parada pela equipa" : estado.aSeguir;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]" onClick={(e) => e.stopPropagation()}>
      <span className={estado.linha ? "text-ciano-texto" : "text-slate-400"}>
        {estado.linha || "Vitória: ainda não escreveu ao cliente"}
        {aSeguir && (
          <span className="text-slate-400">
            {" · "}
            {ligada ? "a seguir" : "ensaio (rotina desligada)"}: {aSeguir}
          </span>
        )}
      </span>
      {ligada && !estado.parado && (
        <button
          type="button"
          onClick={() => void accao("mandar")}
          disabled={aGuardar != null}
          className="flex items-center gap-1 rounded-md border border-ciano/50 px-2 py-0.5 font-semibold text-ciano-texto hover:bg-ciano/14 disabled:opacity-40"
        >
          {aGuardar === "mandar" && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
          Mandar já
        </button>
      )}
      {estado.parado ? (
        <button
          type="button"
          onClick={() => void accao("retomar")}
          disabled={aGuardar != null}
          className="rounded-md border border-slate-600 px-2 py-0.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
        >
          Retomar
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void accao("parar")}
          disabled={aGuardar != null}
          className="rounded-md border border-slate-600 px-2 py-0.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
        >
          Parar
        </button>
      )}
    </div>
  );
}
