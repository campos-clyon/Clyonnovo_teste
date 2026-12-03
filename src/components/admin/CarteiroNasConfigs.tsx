"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminAuth, useEAdministrador } from "@/hooks/useAdminAuth";
import { ROTINAS_DO_CARTEIRO, ensaioLimpo, type ModoDaRotina } from "@/lib/carteiro-do-cliente";
import type { PainelDoCarteiro } from "@/lib/carteiro-do-cliente-na-base";
import { PORQUES_DO_VALOR_UNICO_SOZINHO } from "@/lib/valor-unico-sozinho";

type ContasDoValorUnico = { faria: number; pessoa: Record<string, number>; limite: number };

/**
 * O CARTEIRO DO CLIENTE — Configs (d197-F1, 03-12-2026).
 *
 * Uma linha por rotina que passa pelo carteiro: desligado, ensaio (só escreve
 * o que faria) ou ligado. Ao lado, as contas do ensaio dos últimos 7 dias:
 * quantas teria enviado, fora da janela e duplicados (os dois têm de ser zero
 * para se poder ligar). Só o administrador; para ligar escreve-se LIGAR.
 */
const NOMES: Record<ModoDaRotina, string> = { desligado: "Desligado", ensaio: "Ensaio", ligado: "Ligado" };

export default function CarteiroNasConfigs() {
  const { token, ready } = useAdminAuth();
  const eAdministrador = useEAdministrador();
  const [painel, setPainel] = useState<PainelDoCarteiro | null>(null);
  const [valorUnico, setValorUnico] = useState<ContasDoValorUnico | null>(null);
  const [palavra, setPalavra] = useState("");
  const [erro, setErro] = useState("");
  const [aMudar, setAMudar] = useState(false);

  const ler = useCallback(async () => {
    if (!token) return;
    try {
      const r = await fetch("/api/admin/carteiro", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      if (r.ok) {
        const d = (await r.json()) as PainelDoCarteiro & { valorUnico?: ContasDoValorUnico | null };
        setPainel(d);
        setValorUnico(d.valorUnico ?? null);
      }
    } catch {
      /* fica o que se tinha */
    }
  }, [token]);

  useEffect(() => {
    if (ready && eAdministrador) void ler();
  }, [ready, eAdministrador, ler]);

  async function mudar(rotina: string, modo: ModoDaRotina) {
    if (!token) return;
    setAMudar(true);
    setErro("");
    try {
      const r = await fetch("/api/admin/carteiro", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ rotina, modo, confirmacao: palavra }),
      });
      const d = await r.json();
      if (!r.ok) {
        setErro(d.error ?? "Não foi possível mudar.");
        return;
      }
      setPainel(d as PainelDoCarteiro);
      setPalavra("");
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAMudar(false);
    }
  }

  if (!eAdministrador) return null;

  return (
    <div className="rounded-2xl border border-slate-700/60 bg-slate-950/40 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">O carteiro do cliente</p>
      <p className="mt-1 text-sm leading-6 text-slate-300">
        As mensagens automáticas ao cliente que passam por um só sítio: o canal (app, WhatsApp, email), a janela das 9h às 20h
        sem domingo, uma por dia, nunca a quem pediu para não ser contactado, e nunca duas vezes a mesma. Em ensaio, o carteiro
        só escreve o que faria.
      </p>
      {painel == null ? (
        <p className="mt-2 text-xs text-slate-400">A ler…</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {painel.rotinas.map((r) => {
            const ficha = ROTINAS_DO_CARTEIRO[r.rotina];
            const c = r.contas;
            const limpo = ensaioLimpo(c ?? undefined);
            return (
              <li key={r.rotina} className="rounded-xl border border-slate-800 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">{ficha.nome}</p>
                  <div className="flex gap-1" role="group" aria-label={`Modo de ${ficha.nome}`}>
                    {(Object.keys(NOMES) as ModoDaRotina[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        disabled={aMudar || r.modo === m || (m === "ligado" && !ficha.podeLigar)}
                        title={m === "ligado" && !ficha.podeLigar ? "Ainda só ensaio" : undefined}
                        onClick={() => void mudar(r.rotina, m)}
                        aria-pressed={r.modo === m}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          r.modo === m ? (m === "ligado" ? "bg-red-500/20 text-red-200" : "bg-slate-700 text-white") : "text-slate-400 hover:bg-slate-800"
                        }`}
                      >
                        {NOMES[m]}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-400">{ficha.oQue}</p>
                <p className="mt-1 text-xs text-slate-300">
                  Últimos 7 dias: {c ? c.teriaEnviado : 0} a sair · fora da janela {c ? c.foraDaJanela : 0} · duplicados{" "}
                  {c ? c.duplicados : 0} · travadas pela chave {c ? c.travadasPelaChave : 0}
                  {r.modo !== "ligado" && (
                    <span className={`ml-2 ${limpo ? "text-emerald-300" : "text-amber-200"}`}>
                      {limpo ? "ensaio limpo" : "ensaio ainda sem prova"}
                    </span>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {valorUnico && (
        <div className="mt-3 rounded-xl border border-slate-800 p-3">
          <p className="text-sm font-semibold text-white">Valor único sozinho — só ensaio</p>
          <p className="mt-1 text-xs text-slate-400">
            O que a regra faria nos pedidos com 2 ou mais propostas (até 500 € com IVA, sem ser à hora nem fora dos 200 km, com as
            propostas a menos de {Math.round(valorUnico.limite * 100)} % umas das outras). Nada sai; o valor único continua a ser
            escrito na Mesa. O limite fica por decidir.
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Últimos 14 dias: {valorUnico.faria} faria sozinho
            {Object.entries(valorUnico.pessoa).map(([k, n]) => (
              <span key={k}>
                {" "}
                · {PORQUES_DO_VALOR_UNICO_SOZINHO[k] ?? k}: {n}
              </span>
            ))}
          </p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          value={palavra}
          onChange={(e) => setPalavra(e.target.value)}
          placeholder="Para ligar, escreva LIGAR"
          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
        />
        {erro && <span className="text-xs text-coral-texto">{erro}</span>}
      </div>
    </div>
  );
}
