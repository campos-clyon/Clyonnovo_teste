"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Smartphone } from "lucide-react";
import {
  CAMINHO_DOS_PASSOS,
  CHAVE_DA_JANELA,
  JANELA_DA_APP_PRO,
  LIGACAO_FIXA,
  LINK_PARA_INSTALAR,
  deveMostrarAJanela,
  eIPhone,
  lerMarcaDaJanela,
  marcaDaJanela,
  mostraALigacaoFixa,
  type MarcaDaJanela,
} from "@/lib/passos-da-app-pro";

/**
 * A APP CLYON PRO NO PAINEL DO SITE.
 *
 * 23-10-2026: um cartão em Android a convidar para o teste da app. 17-11-2026
 * (d61): levava aos quatro passos da /app-pro.
 *
 * DESDE 29-11-2026 (d156, o dono e o CEO): os parceiros que ainda usam o painel
 * têm de passar para a app — no próximo ano os pedidos só chegam por ela. Por
 * isso, a quem não usa a app (o «Usa» do backoffice: abriu-a nos últimos 14
 * dias) e não está num iPhone (onde a app ainda não existe):
 *   - uma JANELA a cada sessão nova e, com a sessão aberta, no máximo uma vez
 *     por dia (de Lisboa) — «Lembrar mais tarde» fecha-a até à próxima;
 *   - a ligação «Como instalar a app», fixa no topo do painel, para os passos
 *     nunca se perderem.
 * Os textos, o link e a regra estão em `passos-da-app-pro.ts`.
 */

type Dispositivo = { temApp?: boolean; usaAApp?: boolean; sessao?: number | null };

export default function ConviteDaAppPro() {
  const [ligacao, setLigacao] = useState(false);
  const [janela, setJanela] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let vivo = true;
    fetch("/api/profissionais/dispositivo")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Dispositivo | null) => {
        if (!vivo || !d) return;
        const usaAApp = d.usaAApp === true;
        const iPhone = eIPhone(navigator.userAgent);
        setLigacao(mostraALigacaoFixa({ usaAApp, iPhone }));
        const agora = marcaDaJanela(d.sessao ?? null, new Date());
        let guardada: MarcaDaJanela | null = null;
        try {
          guardada = lerMarcaDaJanela(localStorage.getItem(CHAVE_DA_JANELA));
        } catch {
          /* Sem armazenamento, mostra-se a cada entrada. */
        }
        if (!deveMostrarAJanela({ usaAApp, iPhone, agora, guardada })) return;
        setJanela(true);
        try {
          localStorage.setItem(CHAVE_DA_JANELA, JSON.stringify(agora));
        } catch {
          /* Volta a aparecer na próxima visita. */
        }
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!janela) return;
    titulo.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setJanela(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [janela]);

  if (!ligacao && !janela) return null;

  return (
    <>
      {ligacao && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6">
          <Link
            href={CAMINHO_DOS_PASSOS}
            className="flex min-h-[52px] items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-900 transition active:bg-slate-100"
          >
            <Smartphone className="h-5 w-5 shrink-0 text-acao" aria-hidden="true" />
            <span className="flex-1">{LIGACAO_FIXA}</span>
            <span aria-hidden="true" className="text-slate-400">
              ›
            </span>
          </Link>
        </div>
      )}

      {janela && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="janela-da-app-pro"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
            <h2
              id="janela-da-app-pro"
              ref={titulo}
              tabIndex={-1}
              className="text-2xl font-bold leading-tight text-slate-900 outline-none"
            >
              {JANELA_DA_APP_PRO.titulo}
            </h2>
            <p className="mt-3 text-lg leading-relaxed text-slate-700">{JANELA_DA_APP_PRO.texto}</p>
            <div className="mt-6 flex flex-col gap-3">
              <a
                href={LINK_PARA_INSTALAR}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setJanela(false)}
                className="flex min-h-[60px] items-center justify-center rounded-2xl bg-acao px-5 text-center text-lg font-bold text-white transition hover:bg-acao-hover"
              >
                {JANELA_DA_APP_PRO.instalar}
              </a>
              <Link
                href={CAMINHO_DOS_PASSOS}
                className="flex min-h-[60px] items-center justify-center rounded-2xl border-2 border-slate-300 bg-white px-5 text-center text-lg font-bold text-slate-900 transition active:bg-slate-100"
              >
                {JANELA_DA_APP_PRO.passoAPasso}
              </Link>
              <button
                type="button"
                onClick={() => setJanela(false)}
                className="mx-auto min-h-[48px] cursor-pointer border-none bg-transparent px-3 text-base font-medium text-slate-600 underline underline-offset-2"
              >
                {JANELA_DA_APP_PRO.maisTarde}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
