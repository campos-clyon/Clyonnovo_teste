"use client";

/**
 * O DIÁLOGO DA PÁGINA — d225 (CEO e dono, 05-12-2026).
 *
 * O «Fechar» do WhatsApp perguntava o motivo com o `window.prompt` do
 * navegador, e o «Descartar» da fila pedia a confirmação com o
 * `window.confirm`. Os dois param a página inteira (e as ferramentas que a
 * leem) até alguém responder. Este é o mesmo pedido, desenhado na página: o
 * título, o texto, um campo opcional (o motivo), «Cancelar» e o botão da acção.
 *
 * `perguntar` devolve uma promessa: o texto do campo ("" se ficou vazio ou não
 * há campo) quando se confirma, ou null quando se cancela (Esc, clique fora,
 * «Cancelar»).
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export type PedidoDoDialogo = {
  titulo: string;
  /** O que acontece, em uma ou duas frases. */
  texto?: string;
  /** Um campo de texto opcional (ex.: o motivo do fecho). */
  campo?: { rotulo: string; exemplo?: string };
  /** O texto do botão da acção («Fechar», «Descartar»…). */
  confirmar: string;
  /** Acção que não se desfaz: o botão fica vermelho. */
  perigo?: boolean;
};

type Aberto = PedidoDoDialogo & { resolver: (v: string | null) => void };

export function useDialogoDaPagina(): {
  dialogo: ReactNode;
  perguntar: (p: PedidoDoDialogo) => Promise<string | null>;
} {
  const [aberto, setAberto] = useState<Aberto | null>(null);
  const [valor, setValor] = useState("");
  const campoRef = useRef<HTMLInputElement | null>(null);
  const botaoRef = useRef<HTMLButtonElement | null>(null);

  const perguntar = useCallback(
    (p: PedidoDoDialogo) =>
      new Promise<string | null>((resolver) => {
        setValor("");
        setAberto((antes) => {
          // Um pedido novo por cima de outro: o de antes fica cancelado.
          antes?.resolver(null);
          return { ...p, resolver };
        });
      }),
    [],
  );

  const responder = useCallback(
    (confirmado: boolean) => {
      setAberto((a) => {
        a?.resolver(confirmado ? valor.trim() : null);
        return null;
      });
    },
    [valor],
  );

  useEffect(() => {
    if (!aberto) return;
    const t = setTimeout(() => (aberto.campo ? campoRef.current : botaoRef.current)?.focus(), 0);
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        responder(false);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", tecla);
    };
  }, [aberto, responder]);

  const dialogo = aberto ? (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) responder(false);
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialogo-da-pagina-titulo"
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          responder(true);
        }}
      >
        <h2 id="dialogo-da-pagina-titulo" className="text-sm font-bold text-slate-100">
          {aberto.titulo}
        </h2>
        {aberto.texto && <p className="mt-2 whitespace-pre-line text-sm text-slate-300">{aberto.texto}</p>}
        {aberto.campo && (
          <label className="mt-3 block text-xs text-slate-400">
            {aberto.campo.rotulo}
            <input
              ref={campoRef}
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder={aberto.campo.exemplo}
              maxLength={300}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-slate-500 focus:outline-none"
            />
          </label>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => responder(false)}
            className="min-h-[36px] rounded-lg px-3 text-sm text-slate-300 transition hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            ref={botaoRef}
            type="submit"
            className={`min-h-[36px] rounded-lg px-3 text-sm font-bold transition ${
              aberto.perigo ? "bg-red-500 text-white hover:bg-red-400" : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
            }`}
          >
            {aberto.confirmar}
          </button>
        </div>
      </form>
    </div>
  ) : null;

  return { dialogo, perguntar };
}
