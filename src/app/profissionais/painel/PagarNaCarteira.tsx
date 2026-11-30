"use client";

import { useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { euros } from "@/components/portal/Portal";
import { ROTULOS_DA_CARTEIRA } from "@/lib/rotulos-da-carteira";
import {
  COMO_PAGAR_A_REFERENCIA,
  MARQUE_OS_TRABALHOS,
  PAGAR,
  PAGAR_SO_ALGUNS,
  PAGAR_TODOS,
  avisoDoMbwayEnviado,
  totalDasMarcadas,
  type PagarDaCarteira,
  type RespostaDoPagar,
} from "@/lib/pagar-na-carteira-no-ecra";

/**
 * «PAGAR» NA CARTEIRA — d167 (CEO e dono, 30-11-2026).
 *
 * «No momento em que o profissional clicar em pagar, já aparece a entidade e a
 *  referência. Ou o MB Way.» Um botão com o total do que deve à CLYON; ao
 * carregar, Multibanco (a referência gera-se na hora e aparece logo, com
 * copiar) ou MB WAY (o telemóvel do perfil já escrito). Por baixo, pequeno,
 * «Pagar só alguns trabalhos»: todos marcados, desmarcar tira do total.
 * Os números vêm do servidor (`pagar` da carteira); a referência também.
 */

type Referencia = RespostaDoPagar["referencia"];

function diaDe(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

export default function PagarNaCarteira({ pagar, onMudou }: { pagar: PagarDaCarteira; onMudou: () => void }) {
  const [passo, setPasso] = useState<"inicio" | "meio" | "mbway">("inicio");
  const [alguns, setAlguns] = useState(false);
  const [marcadas, setMarcadas] = useState<Set<number>>(() => new Set(pagar.dividas.map((d) => d.negociacaoId)));
  const [telemovel, setTelemovel] = useState(pagar.telemovel ?? "");
  const [aEnviar, setAEnviar] = useState<"multibanco" | "mbway" | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [gerada, setGerada] = useState<Referencia | null>(null);

  const total = alguns ? totalDasMarcadas(pagar.dividas, marcadas) : pagar.total;
  const nada = alguns && marcadas.size === 0;
  // A referência que se mostra: a que acabou de gerar, ou a viva que já tinha (Multibanco).
  const ref: Referencia | null =
    gerada?.metodo === "multibanco"
      ? gerada
      : !gerada && pagar.vivo?.metodo === "multibanco"
        ? {
            metodo: "multibanco",
            entidade: pagar.vivo.entidade,
            referencia: pagar.vivo.referencia,
            valor: pagar.vivo.valor,
            expiraEm: pagar.vivo.expiraEm,
          }
        : null;

  async function pedir(metodo: "multibanco" | "mbway") {
    setAEnviar(metodo);
    setErro("");
    setAviso("");
    try {
      const res = await fetch("/api/profissionais/divida", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metodo,
          ...(metodo === "mbway" ? { telemovel } : {}),
          ...(alguns ? { negociacoes: [...marcadas] } : {}),
        }),
      });
      const r = await res.json();
      if (!res.ok) {
        setErro(r.error ?? "Não foi possível.");
        return;
      }
      const resposta = r as RespostaDoPagar;
      setGerada(resposta.referencia);
      setPasso("inicio");
      setAlguns(false);
      if (metodo === "mbway") setAviso(avisoDoMbwayEnviado(resposta.referencia.valor));
      onMudou();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(null);
    }
  }

  function alternar(id: number) {
    setMarcadas((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  if (pagar.total <= 0 && !ref) return null;

  return (
    <section className="mb-3 rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-amber-900">{ROTULOS_DA_CARTEIRA.aPagarAClyon.rotulo}</p>
        <span className="text-xl font-bold text-amber-900">{euros(pagar.total)}</span>
      </div>
      {pagar.dividas.length > 1 && (
        <p className="mt-0.5 text-xs text-slate-500">
          {pagar.dividas.length} trabalhos. Paga tudo de uma vez: cada um fica pago em separado.
        </p>
      )}

      {ref && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3">
          <dl className="grid grid-cols-3 gap-2 text-center">
            <Campo rotulo="Entidade" valor={ref.entidade ?? "—"} />
            <Campo rotulo="Referência" valor={ref.referencia ?? "—"} />
            <Campo rotulo="Valor" valor={euros(ref.valor)} copiar={ref.valor.toFixed(2).replace(".", ",")} />
          </dl>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            {diaDe(ref.expiraEm) ? `Válida até ${diaDe(ref.expiraEm)}. ` : ""}
            {COMO_PAGAR_A_REFERENCIA}
          </p>
        </div>
      )}

      {erro && <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{erro}</p>}
      {aviso && <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{aviso}</p>}

      {alguns && (
        <div className="mt-3">
          <p className="text-xs text-slate-500">{MARQUE_OS_TRABALHOS}</p>
          <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {pagar.dividas.map((d) => (
              <li key={d.negociacaoId}>
                <label className="flex min-h-[44px] cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-cyan-700"
                    checked={marcadas.has(d.negociacaoId)}
                    onChange={() => alternar(d.negociacaoId)}
                  />
                  <span className="min-w-0 flex-1 text-slate-700">
                    {d.pedidoId != null ? `#${d.pedidoId} · ` : ""}
                    {d.titulo}
                  </span>
                  <span className="shrink-0 font-semibold text-slate-800">{euros(d.total)}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex items-baseline justify-between text-sm">
            <span className="text-slate-600">A pagar agora</span>
            <span className="font-bold text-amber-900">{euros(total)}</span>
          </p>
          {nada && <p className="mt-1 text-xs text-red-700">Marque pelo menos um trabalho.</p>}
        </div>
      )}

      {pagar.total > 0 && passo === "inicio" && (
        <button
          onClick={() => setPasso("meio")}
          disabled={nada}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-acao px-4 text-[15px] font-semibold text-white transition active:bg-acao-hover disabled:opacity-40"
        >
          {PAGAR} {euros(total)}
        </button>
      )}

      {passo === "meio" && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={() => void pedir("multibanco")}
            disabled={aEnviar != null || nada}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-acao px-3 text-sm font-semibold text-white transition active:bg-acao-hover disabled:opacity-40"
          >
            {aEnviar === "multibanco" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Multibanco
          </button>
          <button
            onClick={() => setPasso("mbway")}
            disabled={aEnviar != null || nada}
            className="flex min-h-[48px] items-center justify-center rounded-xl border-2 border-cyan-600 px-3 text-sm font-semibold text-cyan-700 transition active:bg-cyan-50 disabled:opacity-40"
          >
            MB WAY
          </button>
        </div>
      )}

      {passo === "mbway" && (
        <div className="mt-3">
          <label className="block text-xs text-slate-500" htmlFor="telemovel-mbway">
            Telemóvel com MB WAY
          </label>
          <input
            id="telemovel-mbway"
            inputMode="tel"
            autoComplete="tel"
            value={telemovel}
            onChange={(e) => setTelemovel(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-[15px] text-slate-800"
          />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              onClick={() => setPasso("meio")}
              disabled={aEnviar != null}
              className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-medium text-slate-600"
            >
              Voltar
            </button>
            <button
              onClick={() => void pedir("mbway")}
              disabled={aEnviar != null || nada || telemovel.trim().length < 9}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-acao px-3 text-sm font-semibold text-white transition active:bg-acao-hover disabled:opacity-40"
            >
              {aEnviar === "mbway" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Enviar {euros(total)}
            </button>
          </div>
        </div>
      )}

      {pagar.dividas.length > 1 && (
        <button
          onClick={() => {
            setAlguns(!alguns);
            setMarcadas(new Set(pagar.dividas.map((d) => d.negociacaoId)));
            setPasso("inicio");
          }}
          className="mt-2 text-xs text-slate-500 underline underline-offset-2"
        >
          {alguns ? PAGAR_TODOS : PAGAR_SO_ALGUNS}
        </button>
      )}
    </section>
  );
}

function Campo({ rotulo, valor, copiar }: { rotulo: string; valor: string; copiar?: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiarAgora() {
    try {
      await navigator.clipboard.writeText((copiar ?? valor).replace(/\s+/g, ""));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch {
      /* sem acesso à área de transferência: o número está à vista */
    }
  }
  return (
    <div>
      <dt className="text-[11px] text-slate-500">{rotulo}</dt>
      <dd className="font-mono text-sm font-semibold text-slate-800">{valor}</dd>
      <button
        onClick={() => void copiarAgora()}
        className="mt-1 inline-flex min-h-[32px] items-center gap-1 text-[11px] text-cyan-700"
        aria-label={`Copiar ${rotulo.toLowerCase()}`}
      >
        {copiado ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}
