"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { MAXIMO_DE_FOTOS_DO_AJUSTE, MOTIVO_MAXIMO, MOTIVO_MINIMO } from "@/lib/ajuste-no-local";
import type { Pedido } from "./tipos";

/**
 * O AJUSTE DO VALOR NO PAINEL — d204 (CEO e dono, 03-12-2026).
 *
 * «Os parceiros não conseguem ajustar o valor na app deles» — o #595 trabalhava
 * só pelo painel, e o painel não tinha o ajuste (d7). Agora tem: no dia do
 * trabalho (ou depois do «Cheguei»), o valor novo, o que mudou e, para subir,
 * as fotografias. A mesma rota e as mesmas regras da app
 * (`/api/profissionais/trabalho/ajuste`, `ajuste-no-local.ts`): o cliente
 * aceita ou recusa no ecrã dele.
 */
export function AjusteNoPainel({ pedido, onGravou }: { pedido: Pedido; onGravou: () => void }) {
  const a = pedido.ajuste!;
  const [aPedir, setAPedir] = useState(false);
  const [texto, setTexto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [fotos, setFotos] = useState<string[]>([]);
  const [aCarregar, setACarregar] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");
  const antigo = pedido.valorAcordado;
  const novo = Number(texto.replace(",", "."));
  const valido = texto.trim() !== "" && Number.isFinite(novo) && novo > 0;
  const sobe = valido && antigo != null && novo > antigo;
  const podeEnviar = valido && antigo != null && Math.abs(novo - antigo) >= 0.005 && motivo.trim().length >= MOTIVO_MINIMO && (!sobe || fotos.length > 0) && !aCarregar;

  if (a.pendente) {
    return (
      <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-900">
        Pediu {euros(a.pendente.valorNovo)} (era {euros(a.pendente.valorAntigo)}). À espera da resposta do cliente.
      </p>
    );
  }
  if (a.porqueNao) return <p className="mt-2 text-sm text-amber-900">{a.porqueNao}</p>;

  async function carregar(lista: FileList | null) {
    if (!lista || !pedido.negociacaoId) return;
    setACarregar(true);
    setErro("");
    try {
      const novas: string[] = [];
      for (const f of Array.from(lista).slice(0, MAXIMO_DE_FOTOS_DO_AJUSTE - fotos.length)) {
        const fd = new FormData();
        fd.append("file", f);
        fd.append("negociacaoId", String(pedido.negociacaoId));
        const r = await fetch("/api/profissionais/trabalho/fotos", { method: "POST", body: fd });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || typeof d.url !== "string") throw new Error(d.error ?? "Não foi possível carregar a fotografia.");
        novas.push(d.url);
      }
      setFotos([...fotos, ...novas]);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível carregar a fotografia.");
    } finally {
      setACarregar(false);
    }
  }

  async function enviar() {
    setAEnviar(true);
    setErro("");
    try {
      const r = await fetch("/api/profissionais/trabalho/ajuste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ negociacaoId: pedido.negociacaoId, valorNovo: novo, motivo: motivo.trim(), fotos }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErro(d.error ?? "Não foi possível pedir o ajuste.");
        return;
      }
      setAPedir(false);
      onGravou();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  if (!aPedir) {
    return (
      <button
        type="button"
        onClick={() => setAPedir(true)}
        className="mt-2 min-h-[44px] w-full rounded-xl border-2 border-amber-400 bg-white text-sm font-bold text-amber-900"
      >
        Pedir um ajuste do valor
      </button>
    );
  }
  return (
    <div className="mt-2 space-y-2 rounded-xl border border-amber-300 bg-white p-3 text-left">
      <label className="block text-xs font-semibold text-slate-700">
        Valor que vai ficar, sem IVA {antigo != null ? `(era ${euros(antigo)})` : ""}
        <input
          inputMode="decimal"
          value={texto}
          onChange={(e) => setTexto(e.target.value.replace(/[^\d.,]/g, ""))}
          className="mt-1 min-h-[44px] w-full rounded-lg border-2 border-slate-300 px-3 text-base font-semibold text-slate-900"
        />
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        O que mudou
        <textarea
          value={motivo}
          maxLength={MOTIVO_MAXIMO}
          onChange={(e) => setMotivo(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-lg border-2 border-slate-300 p-2 text-sm text-slate-900"
        />
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        Fotografias {sobe ? "(obrigatórias para subir o valor)" : "(opcionais)"} — {fotos.length}
        <input type="file" accept="image/*" multiple onChange={(e) => carregar(e.target.files)} className="mt-1 block w-full text-sm" />
      </label>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={enviar}
          disabled={!podeEnviar || aEnviar}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-600 text-sm font-bold text-white disabled:opacity-40"
        >
          {(aEnviar || aCarregar) && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Enviar ao cliente
        </button>
        <button type="button" onClick={() => setAPedir(false)} className="min-h-[44px] flex-1 rounded-xl border-2 border-slate-300 text-sm font-semibold text-slate-700">
          Voltar
        </button>
      </div>
    </div>
  );
}

function euros(v: number): string {
  return `${v.toFixed(2).replace(".", ",")} €`;
}
