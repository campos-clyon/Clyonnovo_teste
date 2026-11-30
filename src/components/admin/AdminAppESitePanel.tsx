"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, MessageCircle, Send } from "lucide-react";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { useAutoRefresh } from "@/components/admin/useAutoRefresh";
import { dataEHoraEmLisboa, diaEmLisboa, instanteDaBase } from "@/lib/hora-de-lisboa";
import { ORDEM_DOS_GRUPOS, ROTULOS_DOS_GRUPOS, type GrupoDeUso, type LinhaDeUso } from "@/lib/app-e-site-dos-parceiros";
import { podeAvisarAgora, rotuloDoAvisado, textoDoAvisoDaAppPro } from "@/lib/aviso-da-app-pro";

/*
 * «APP E SITE» — d171 (30-11-2026), pedido do dono: a lista arrumada das
 * empresas que usam a app CLYON Pro e das que usam o site. Todos os parceiros
 * aprovados (sem contas de teste), em três grupos com a contagem, cada um
 * pelo uso mais recente. Os sinais e o que eles não apanham estão em
 * `app-e-site-dos-parceiros.ts`. Só lê; o único botão que faz alguma coisa é
 * o «Avisar no WhatsApp» (d134), nas linhas de quem só usa o site, e só para
 * o administrador (a rota do aviso é dele) — abre o texto e só o manda ao
 * carregar em «Enviar».
 */

type Aviso = { temWhatsApp: boolean; avisadoEm: string | null; naoGmail: boolean };
type Linha = LinhaDeUso & { aviso: Aviso | null };
type Resposta = {
  grupos: Record<GrupoDeUso, Linha[]>;
  totais: Record<GrupoDeUso, number>;
  appETambemSite: number;
};

function quando(iso: string | null): string {
  const d = instanteDaBase(iso);
  return d ? dataEHoraEmLisboa(d) : "—";
}

function dia(iso: string | null): string {
  const d = instanteDaBase(iso);
  if (!d) return "—";
  const [a, m, di] = diaEmLisboa(d).split("-");
  return `${di}/${m}/${a}`;
}

function diasDesde(iso: string | null, agora: Date): number {
  const d = instanteDaBase(iso);
  return d ? Math.floor((agora.getTime() - d.getTime()) / 86_400_000) : 0;
}

const ROTULO = "rounded-full px-2 py-0.5 text-xs font-semibold";

function rotuloDaLinha(l: Linha): { texto: string; cor: string } {
  if (l.grupo === "app") {
    const texto = l.ultimoUsoDoSite ? "app e site" : "só a app";
    return { texto, cor: l.appParada ? "bg-amber-500/15 text-amber-200" : "bg-emerald-500/15 text-emerald-300" };
  }
  if (l.grupo === "site") return { texto: "só o site", cor: "bg-sky-500/15 text-sky-200" };
  return { texto: "sem sinal", cor: "bg-slate-700/60 text-slate-300" };
}

function textoDoAviso(l: Linha): string {
  return textoDoAvisoDaAppPro({
    nome: l.nome,
    estado: "nunca",
    inscritoEm: l.inscritoEm,
    abertaEm: null,
    naoGmail: l.aviso?.naoGmail === true,
  });
}

export default function AdminAppESitePanel({ podeAvisar = false }: { podeAvisar?: boolean }) {
  const { token, ready } = useAdminAuth();
  const [dados, setDados] = useState<Resposta | null>(null);
  const [erro, setErro] = useState("");
  const [previa, setPrevia] = useState<{ linha: Linha; texto: string } | null>(null);
  const [aEnviar, setAEnviar] = useState(false);
  const [erroDoAviso, setErroDoAviso] = useState("");
  const [feito, setFeito] = useState("");

  // `silencioso` é o do ciclo automático: esta lista não tem «a carregar» que pisque.
  const carregar = useCallback(async (silencioso = false) => {
    void silencioso;
    if (!token) return;
    try {
      const res = await fetch("/api/admin/profissionais/app-e-site", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const d = (await res.json().catch(() => ({}))) as Partial<Resposta> & { error?: string };
      if (!res.ok || !d.grupos) throw new Error(d.error ?? "Não consegui ler a lista.");
      setDados(d as Resposta);
      setErro("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não consegui ler a lista.");
    }
  }, [token]);

  useEffect(() => {
    if (ready) void carregar();
  }, [ready, carregar]);
  useAutoRefresh(() => carregar(true), { enabled: ready && Boolean(token) && !previa });

  /** UM aviso pelo WhatsApp da plataforma (a rota do d134). Só o «Enviar» o chama. */
  async function enviar() {
    if (!previa || !token) return;
    setAEnviar(true);
    try {
      const res = await fetch("/api/admin/quem-conta-para-os-12/avisar", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ providerId: previa.linha.id, texto: previa.texto }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string; avisadoEm?: string | null };
      if (d.avisadoEm) {
        const avisadoEm = d.avisadoEm;
        setDados((q) =>
          q
            ? {
                ...q,
                grupos: {
                  ...q.grupos,
                  site: q.grupos.site.map((l) =>
                    l.id === previa.linha.id && l.aviso ? { ...l, aviso: { ...l.aviso, avisadoEm } } : l,
                  ),
                },
              }
            : q,
        );
      }
      if (!res.ok) {
        setErroDoAviso(d.error ?? "O aviso não saiu.");
        return;
      }
      setErroDoAviso("");
      setFeito(`Aviso enviado pelo WhatsApp a ${previa.linha.nome}.`);
      setPrevia(null);
    } catch {
      setErroDoAviso("O aviso não saiu.");
    } finally {
      setAEnviar(false);
    }
  }

  const agora = new Date();

  return (
    <div>
      <p className="max-w-2xl text-sm text-slate-400">
        Todos os parceiros aprovados, pela última vez que usaram a app CLYON Pro ou o painel do site. O site conta a
        última entrada com palavra-passe e os avisos do navegador ligados no painel: quem fica com a sessão aberta
        aparece com a última vez que entrou.
      </p>
      {erro && <p className="mt-3 text-sm text-red-300">{erro}</p>}
      {feito && <p className="mt-3 text-sm font-semibold text-slate-100">{feito}</p>}

      {previa && (
        <div className="mt-4 rounded-xl border border-slate-700 px-3 py-3">
          <p className="font-semibold text-slate-100">Aviso no WhatsApp para {previa.linha.nome}</p>
          <p className="mt-1 text-xs text-slate-500">Reveja e altere o texto se quiser. Só sai ao carregar em «Enviar».</p>
          <label className="sr-only" htmlFor="texto-do-aviso-app-e-site">
            Texto do aviso
          </label>
          <textarea
            id="texto-do-aviso-app-e-site"
            rows={12}
            value={previa.texto}
            onChange={(e) => setPrevia((p) => (p ? { ...p, texto: e.target.value } : p))}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
          />
          {erroDoAviso && <p className="mt-2 text-sm text-red-300">{erroDoAviso}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={aEnviar || !previa.texto.trim()}
              onClick={() => void enviar()}
              className="flex items-center gap-2 rounded-xl border border-slate-600 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              {aEnviar ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
              Enviar
            </button>
            <button
              type="button"
              disabled={aEnviar}
              onClick={() => {
                setPrevia(null);
                setErroDoAviso("");
              }}
              className="rounded-xl border border-slate-600 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {!dados && !erro && <p className="mt-4 text-sm text-slate-500">A carregar…</p>}

      {dados &&
        ORDEM_DOS_GRUPOS.map((g) => (
          <section key={g} className="mt-5" aria-labelledby={`grupo-de-uso-${g}`}>
            <h3 id={`grupo-de-uso-${g}`} className="text-sm font-semibold text-slate-100">
              {ROTULOS_DOS_GRUPOS[g]} ({dados.totais[g]})
              {g === "app" && dados.appETambemSite > 0 && (
                <span className="ml-2 text-xs font-normal text-slate-500">
                  {dados.appETambemSite} {dados.appETambemSite === 1 ? "usa" : "usam"} também o site
                </span>
              )}
            </h3>
            {dados.grupos[g].length === 0 ? (
              <p className="mt-2 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-center text-sm text-slate-500">
                Ninguém neste grupo.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-800 rounded-xl border border-slate-800">
                {dados.grupos[g].map((l) => {
                  const r = rotuloDaLinha(l);
                  const avisavel =
                    podeAvisar &&
                    l.grupo === "site" &&
                    l.aviso !== null &&
                    podeAvisarAgora(
                      { id: `p${l.id}`, estado: "nunca", contaDeTeste: false, temWhatsApp: l.aviso.temWhatsApp, avisadoEm: l.aviso.avisadoEm },
                      agora,
                    );
                  const avisado = l.grupo === "site" ? rotuloDoAvisado(l.aviso?.avisadoEm) : null;
                  return (
                    <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
                      <span className="font-semibold text-slate-100">{l.nome}</span>
                      {l.grupo === "app" && (
                        <span className="text-xs text-slate-400">
                          app: {quando(l.ultimoUsoDaApp)}
                          {l.appParada && ` · sem abrir há ${diasDesde(l.ultimoUsoDaApp, agora)} dias`}
                          {l.ultimoUsoDoSite && ` · site: ${quando(l.ultimoUsoDoSite)}`}
                        </span>
                      )}
                      {l.grupo === "site" && <span className="text-xs text-slate-400">site: {quando(l.ultimoUsoDoSite)}</span>}
                      {l.grupo === "nenhum" && <span className="text-xs text-slate-500">inscrito a {dia(l.inscritoEm)}</span>}
                      {avisado && <span className="text-xs text-slate-500">{avisado}</span>}
                      <span className="ml-auto flex items-center gap-3">
                        {avisavel && (
                          <button
                            type="button"
                            onClick={() => {
                              setFeito("");
                              setErroDoAviso("");
                              setPrevia({ linha: l, texto: textoDoAviso(l) });
                            }}
                            className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-600 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Avisar no WhatsApp
                          </button>
                        )}
                        <span className={`${ROTULO} ${r.cor}`}>{r.texto}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
    </div>
  );
}
