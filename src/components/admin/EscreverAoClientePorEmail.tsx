"use client";

/**
 * «ESCREVER AO CLIENTE POR EMAIL» — d229 (CEO e dono, 05-12-2026).
 *
 * Para quem não tem WhatsApp: a equipa escreve o texto, o assunto leva o n.º
 * do pedido, sai pelo email de sempre da CLYON (com a ligação do pedido e o
 * contacto) e fica no histórico. A janela é da página (como o diálogo da
 * d225), nunca o `prompt()` do navegador.
 */

import { useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { mascararEmail } from "@/lib/mascarar-email";

const MAXIMO = 4000;

export function EscreverAoClientePorEmail({
  pedidoId,
  email,
  token,
  onEnviado,
}: {
  pedidoId: number;
  /** O email do pedido — só se mostra em parte. */
  email: string;
  token: string | null;
  onEnviado: (mensagem: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");
  const campo = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!aberto) return;
    const t = setTimeout(() => campo.current?.focus(), 0);
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !aEnviar) setAberto(false);
    };
    window.addEventListener("keydown", tecla);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", tecla);
    };
  }, [aberto, aEnviar]);

  const enviar = async () => {
    if (!token || texto.trim().length < 3) return;
    setAEnviar(true);
    setErro("");
    try {
      const res = await fetch("/api/admin/negociacoes/email-ao-cliente", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pedidoId, texto }),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErro(dados.error ?? "O email não saiu.");
        return;
      }
      setAberto(false);
      setTexto("");
      onEnviado(`Email enviado ao cliente do pedido #${pedidoId}. Ficou no histórico.`);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-cyan-500/50 px-2.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/10"
        title={`Escrever ao cliente por email (${mascararEmail(email)})`}
      >
        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
        Escrever ao cliente por email
      </button>
      {aberto && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !aEnviar) setAberto(false);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby={`email-ao-cliente-${pedidoId}`}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-xl"
            onSubmit={(e) => {
              e.preventDefault();
              void enviar();
            }}
          >
            <h2 id={`email-ao-cliente-${pedidoId}`} className="text-sm font-bold text-slate-100">
              Escrever ao cliente por email
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Para {mascararEmail(email)} · assunto «Pedido #{pedidoId} — mensagem da CLYON». Leva a ligação do pedido e o
              contacto da CLYON, e fica no histórico. Ao cliente, quem faz o trabalho é o «parceiro».
            </p>
            <textarea
              ref={campo}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={MAXIMO}
              rows={7}
              placeholder="Olá, …"
              className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-slate-500 focus:outline-none"
            />
            {erro && <p className="mt-1 text-xs text-red-300">{erro}</p>}
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                disabled={aEnviar}
                onClick={() => setAberto(false)}
                className="min-h-[36px] rounded-lg px-3 text-sm text-slate-300 transition hover:bg-slate-800 disabled:opacity-40"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={aEnviar || texto.trim().length < 3}
                className="min-h-[36px] rounded-lg bg-emerald-500 px-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
              >
                {aEnviar ? "A enviar…" : "Enviar email"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
