"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { perguntaAntesDeDesfazer } from "@/lib/desfazer-concluido";

/**
 * «AINDA NÃO FOI FEITO» — d176 (CEO e dono, 01-12-2026). No cartão de um
 * pedido concluído (Mesa e Trabalhos CLYON): desfaz um concluído marcado por
 * engano. Pergunta antes; o servidor confere tudo e, se não deixar (dinheiro
 * recebido, fatura junta, nota dada, referência por pagar…), diz porquê aqui.
 * Não envia nada a ninguém — diz o que o concluído já tinha mandado.
 */
export default function AindaNaoFoiFeito({
  pedidoId,
  parceiro,
  bloqueado,
  onDesfeito,
}: {
  pedidoId: number;
  parceiro: string | null;
  /** O que já se sabe no ecrã e impede (ex.: «já tem nota dada»). O servidor confere o resto. */
  bloqueado?: string | null;
  onDesfeito: () => void;
}) {
  const { token } = useAdminAuth();
  const [aGravar, setAGravar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string[] | null>(null);

  const desfazer = async () => {
    if (!token || aGravar) return;
    if (!window.confirm(perguntaAntesDeDesfazer(pedidoId, parceiro))) return;
    setAGravar(true);
    setErro(null);
    try {
      const res = await fetch("/api/admin/negociacoes/desfazer-concluido", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pedidoId }),
      });
      const dados = (await res.json().catch(() => ({}))) as { error?: string; jaSaiu?: string[] };
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível desfazer.");
        return;
      }
      setFeito(Array.isArray(dados.jaSaiu) ? dados.jaSaiu : []);
      onDesfeito();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAGravar(false);
    }
  };

  if (feito) {
    return (
      <div className="mt-2 rounded-xl border border-sky-500/30 bg-sky-500/[0.06] px-3 py-2 text-xs text-sky-100">
        <p>O concluído foi desfeito: o trabalho voltou a acordado. Não se enviou nada a ninguém.</p>
        {feito.length > 0 && (
          <p className="mt-1 text-sky-200/80">Já tinha saído antes, com o concluído: {feito.join("; ")}.</p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => void desfazer()}
        disabled={aGravar || Boolean(bloqueado)}
        title={bloqueado ? `Não se desfaz: ${bloqueado}.` : "O trabalho volta a acordado, com o mesmo parceiro e o mesmo valor"}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-2.5 py-1 text-xs text-slate-300 transition hover:border-sky-400/60 hover:text-sky-200 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        {aGravar ? "A desfazer…" : "Ainda não foi feito"}
      </button>
      {bloqueado && <p className="mt-1 text-[11px] text-slate-500">Não se desfaz: {bloqueado}.</p>}
      {erro && <p className="mt-1 text-[11px] text-rose-300">{erro}</p>}
    </div>
  );
}
