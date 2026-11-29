"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

/**
 * «ESCOLHER ESTE PARCEIRO» — o botão da página da lista (d157, 29-11-2026).
 * Pergunta uma vez antes («Escolher X?»): a escolha envia logo o pedido ao
 * parceiro. Faz o mesmo que responder com o número no WhatsApp.
 */
export default function EscolherEsteParceiro({ token, n, nome }: { token: string; n: number; nome: string }) {
  const [aConfirmar, setAConfirmar] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  const [feito, setFeito] = useState<string | null>(null);
  const [erro, setErro] = useState("");

  async function escolher() {
    setAEnviar(true);
    setErro("");
    try {
      const res = await fetch(`/api/pedido/parceiros/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ n }),
      });
      const d = (await res.json().catch(() => ({}))) as { texto?: string; error?: string };
      if (!res.ok) {
        setErro(d.error ?? "Não foi possível escolher agora. Tente outra vez.");
        return;
      }
      setFeito(d.texto ?? `Ficou com o parceiro ${nome}.`);
    } catch {
      setErro("Sem ligação. Tente outra vez.");
    } finally {
      setAEnviar(false);
      setAConfirmar(false);
    }
  }

  if (feito) {
    return (
      <p className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        {feito}
      </p>
    );
  }
  return (
    <div className="mt-4">
      {!aConfirmar ? (
        <button
          type="button"
          onClick={() => setAConfirmar(true)}
          className="w-full rounded-xl bg-acao px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-acao-hover"
        >
          Escolher este parceiro
        </button>
      ) : (
        <div className="rounded-xl border border-[#E2EEF3] p-3">
          <p className="text-sm text-tinta">Escolher {nome}? O pedido vai já a ele, para confirmar o dia consigo.</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => void escolher()}
              disabled={aEnviar}
              className="flex items-center gap-1.5 rounded-xl bg-acao px-4 py-2 text-sm font-semibold text-white hover:bg-acao-hover disabled:opacity-50"
            >
              {aEnviar && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Sim, escolher
            </button>
            <button
              type="button"
              onClick={() => setAConfirmar(false)}
              disabled={aEnviar}
              className="rounded-xl border border-[#E2EEF3] px-4 py-2 text-sm text-tinta-fraca disabled:opacity-50"
            >
              Voltar
            </button>
          </div>
        </div>
      )}
      {erro && <p className="mt-2 text-sm text-red-700">{erro}</p>}
    </div>
  );
}
