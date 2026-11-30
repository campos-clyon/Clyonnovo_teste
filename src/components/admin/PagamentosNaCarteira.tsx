"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { dataEHoraEmLisboa } from "@/lib/hora-de-lisboa";

/**
 * OS PAGAMENTOS NA CARTEIRA — d167 (CEO e dono, 30-11-2026), nos Pagamentos.
 *
 * O parceiro paga numa só referência (ou MB WAY) o que deve de vários
 * trabalhos: aqui vê-se como um pagamento — «1 pagamento de 40,00 € · 4
 * trabalhos» —, com os pedidos que pagou (cada um pago em separado, na sua
 * linha) e a sobra, quando houve (crédito do parceiro, para a equipa ver).
 * Num Multibanco por confirmar, «Já foi paga?» pergunta ao euPago.
 */

type Trabalho = {
  pedidoId: number;
  negociacaoId: number;
  valor: number;
  estado: "por_aplicar" | "aplicado" | "de_fora";
  valorAplicado: number | null;
  nota: string | null;
};

type PagamentoNaCarteira = {
  id: number;
  rotulo: string;
  metodo: "multibanco" | "mbway";
  estado: string;
  valor: number;
  valorPago: number | null;
  entidade: string | null;
  referencia: string | null;
  criadoEm: string;
  pagoEm: string | null;
  sobra: number | null;
  nota: string | null;
  trabalhos: Trabalho[];
};

const euros = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;
const ESTADO: Record<string, string> = {
  pendente: "por pagar",
  pago: "pago",
  substituido: "substituído por outro",
  expirado: "expirou",
  cancelado: "cancelado",
  falhado: "falhou",
};
const COR: Record<string, string> = {
  pago: "text-emerald-300",
  pendente: "text-amber-300",
};

function quando(iso: string | null): string {
  if (!iso) return "";
  try {
    return dataEHoraEmLisboa(new Date(iso));
  } catch {
    return "";
  }
}

export default function PagamentosNaCarteira({ token }: { token: string | null }) {
  const [lista, setLista] = useState<PagamentoNaCarteira[] | null>(null);
  const [erro, setErro] = useState("");
  const [aConferir, setAConferir] = useState<number | null>(null);
  const [resposta, setResposta] = useState<Record<number, string>>({});

  const ler = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/admin/pagamentos/na-carteira", { headers: { Authorization: `Bearer ${token}` } });
      const j = await res.json();
      if (!res.ok) {
        setErro(j.error ?? "Não foi possível ler.");
        return;
      }
      setLista((j.pagamentos ?? []) as PagamentoNaCarteira[]);
      setErro("");
    } catch {
      setErro("Erro de rede.");
    }
  }, [token]);

  useEffect(() => {
    void ler();
  }, [ler]);

  async function conferir(id: number) {
    if (!token) return;
    setAConferir(id);
    try {
      const res = await fetch("/api/admin/pagamentos/na-carteira", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ agrupadoId: id }),
      });
      const j = await res.json();
      const texto = !res.ok
        ? (j.error ?? "Não foi possível perguntar.")
        : j.aplicado
          ? `Paga: ${j.trabalhos ?? 0} trabalho(s) dados por pagos.`
          : j.pago
            ? (j.porque ?? "O euPago diz que está paga — por confirmar.")
            : "O euPago diz que ainda não foi paga.";
      setResposta((r) => ({ ...r, [id]: texto }));
      if (j.aplicado) void ler();
    } catch {
      setResposta((r) => ({ ...r, [id]: "Erro de rede." }));
    } finally {
      setAConferir(null);
    }
  }

  if (erro) return <p className="text-xs text-red-300">{erro}</p>;
  if (!lista || lista.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Pagamentos na carteira dos parceiros</p>
      <p className="mb-2 mt-1 text-[11px] text-slate-500">
        Uma referência (ou um MB WAY) pelo que o parceiro deve de vários trabalhos. Quando entra, cada trabalho fica pago na
        sua linha.
      </p>
      <div className="space-y-2 text-xs text-slate-300">
        {lista.map((a) => (
          <div key={a.id} className="rounded-lg border border-slate-800 px-3 py-2">
            <p>
              <span className="font-semibold text-slate-100">{a.rotulo}</span>
              {" · "}
              <span className={COR[a.estado] ?? "text-slate-400"}>{ESTADO[a.estado] ?? a.estado}</span>
              {" · "}
              {a.metodo === "mbway" ? "MB WAY" : "Multibanco"}
              {a.entidade && a.referencia ? ` · ${a.entidade} / ${a.referencia}` : ""}
              {` · ${quando(a.pagoEm ?? a.criadoEm)}`}
              <span className="text-slate-500">{` · n.º ${a.id}`}</span>
            </p>
            <p className="mt-0.5 text-slate-400">
              {a.trabalhos
                .map(
                  (t) =>
                    `#${t.pedidoId} ${euros(t.valorAplicado ?? t.valor)}` +
                    (t.estado === "de_fora" ? ` (de fora: ${t.nota ?? "—"})` : t.estado === "aplicado" ? " pago" : ""),
                )
                .join(" · ")}
            </p>
            {(a.sobra ?? 0) > 0.005 && (
              <p className="mt-0.5 font-semibold text-amber-300">
                Sobraram {euros(a.sobra ?? 0)} — crédito do parceiro, a ver pela equipa.
              </p>
            )}
            {a.metodo === "multibanco" && (a.estado === "pendente" || a.estado === "substituido") && (
              <button
                type="button"
                onClick={() => void conferir(a.id)}
                disabled={aConferir != null}
                className="mt-1 inline-flex items-center gap-1 rounded-md border border-slate-600 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                {aConferir === a.id && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                Já foi paga?
              </button>
            )}
            {resposta[a.id] && <p className="mt-1 text-[11px] text-slate-300">{resposta[a.id]}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
