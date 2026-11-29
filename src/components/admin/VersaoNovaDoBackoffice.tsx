"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getColaboradorItem } from "@/lib/colaborador-storage";
import {
  INTERVALO_DA_VERSAO_MS,
  VERSAO_DESTE_CODIGO,
  haVersaoNova,
  oQueFazerComAVersaoNova,
} from "@/lib/versao-do-backoffice";

/**
 * Há coisas a meio? Uma caixa com o foco, ou um texto escrito numa caixa —
 * recarregar perdia-os. Na dúvida, há.
 */
function haCoisasAMeio(): boolean {
  try {
    const activo = document.activeElement as HTMLElement | null;
    if (activo && (activo.tagName === "INPUT" || activo.tagName === "TEXTAREA" || activo.isContentEditable)) return true;
    for (const t of Array.from(document.querySelectorAll("textarea"))) {
      if ((t as HTMLTextAreaElement).value.trim().length > 0) return true;
    }
    if (document.querySelector("[role=dialog], dialog[open]")) return true;
    return false;
  } catch {
    return true;
  }
}

/**
 * A VERSÃO NOVA DO BACKOFFICE — d161 (29-11-2026). Ver `versao-do-backoffice.ts`.
 * Pergunta ao servidor de 2 em 2 minutos e sempre que o separador volta a
 * ficar à vista; com uma versão nova, recarrega-se sozinho quando não há nada
 * a meio, ou mostra uma faixa a pedir para recarregar.
 */
export default function VersaoNovaDoBackoffice() {
  const caminho = usePathname();
  const [aviso, setAviso] = useState(false);

  useEffect(() => {
    if (!caminho || caminho.startsWith("/admin/login") || !VERSAO_DESTE_CODIGO) return;
    let parado = false;

    const verificar = async () => {
      const token = getColaboradorItem("token");
      if (!token || parado) return;
      try {
        const r = await fetch("/api/admin/versao", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!r.ok) return;
        const { versao } = (await r.json()) as { versao?: string };
        const fazer = oQueFazerComAVersaoNova(haVersaoNova(VERSAO_DESTE_CODIGO, versao), haCoisasAMeio());
        if (fazer === "recarregar") window.location.reload();
        else if (fazer === "avisar") setAviso(true);
      } catch {
        /* sem rede: tenta-se na próxima */
      }
    };

    const id = window.setInterval(() => void verificar(), INTERVALO_DA_VERSAO_MS);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void verificar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
    void verificar();
    return () => {
      parado = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
    };
  }, [caminho]);

  if (!aviso) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-[100] flex flex-wrap items-center justify-center gap-3 border-b border-amber-500/40 bg-amber-500/95 px-4 py-2 text-sm font-medium text-slate-950"
    >
      <span>Há uma versão nova do backoffice. Recarregue para não enviar nada com a versão antiga.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-lg bg-slate-950 px-3 py-1 text-xs font-semibold text-white"
      >
        Recarregar agora
      </button>
    </div>
  );
}
