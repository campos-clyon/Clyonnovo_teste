"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { nomeDoServico } from "@/lib/service-categories";
import { CORTE_COM_IVA, type ResumoPorServico as Resumo } from "@/lib/resumo-por-servico";

/**
 * O RESUMO POR SERVIÇO, NO INÍCIO — d27, 30-11-2026. SÓ DE LEITURA: não
 * escreve nada. Uma linha por serviço nas últimas 4 semanas e as cinco
 * contagens semanais do envio ao pagamento. A conta é do servidor
 * (`/api/admin/resumo/por-servico`). Só números e n.º de pedido.
 */

const COLUNAS = [
  { id: "pedidos", rotulo: "Pedidos" },
  { id: "comProposta", rotulo: "Com proposta ao cliente" },
  { id: "aceites", rotulo: "Aceites" },
  { id: "semResposta", rotulo: "Fechados sem resposta" },
  { id: "cancelados", rotulo: "Cancelados com motivo" },
  { id: "feitos", rotulo: "Feitos" },
  { id: "pagos", rotulo: "Pagos" },
] as const;

const SEMANAIS = [
  { id: "contratados", rotulo: "Contratados" },
  { id: "trabalhoEnviado", rotulo: "Trabalho enviado" },
  { id: "confirmados", rotulo: "Confirmados" },
  { id: "clienteDissePagou", rotulo: "Cliente diz que pagou" },
  { id: "pagos", rotulo: "Pagos" },
] as const;

function diaCurto(dia: string): string {
  const [, m, d] = dia.split("-");
  return `${d}/${m}`;
}

export default function ResumoPorServico() {
  const { token, ready } = useAdminAuth();
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/admin/resumo/por-servico", { headers: { Authorization: `Bearer ${token}` } });
      const dados = await res.json();
      if (!res.ok) throw new Error(dados?.error || "Não foi possível carregar o resumo por serviço.");
      setResumo(dados as Resumo);
      setErro("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível carregar o resumo por serviço.");
    }
  }, [token]);

  useEffect(() => {
    if (ready) void carregar();
  }, [ready, carregar]);

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
      <h2 className="text-sm font-bold text-white">Por serviço, nas últimas 4 semanas</h2>
      <p className="mt-0.5 text-xs text-slate-400">
        Cada coluna conta-se pelo dia em que aconteceu, desde segunda {resumo ? diaCurto(resumo.desde) : "…"}.
        Pedidos acima de {CORTE_COM_IVA} € com IVA ficam de fora.
      </p>

      {erro ? (
        <p className="mt-3 text-xs text-coral-texto">{erro}</p>
      ) : !resumo ? (
        <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> A carregar…
        </p>
      ) : (
        <div className="mt-3 space-y-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="text-slate-400">
                <th className="py-1.5 pr-3 font-medium">Serviço</th>
                {COLUNAS.map((c) => (
                  <th key={c.id} className="py-1.5 pr-3 font-medium">
                    {c.rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resumo.servicos.map((s) => (
                <tr key={s.servico} className="border-t border-slate-800 text-slate-200">
                  <td className="py-1.5 pr-3 whitespace-nowrap">{nomeDoServico(s.servico, s.servico)}</td>
                  {COLUNAS.map((c) => (
                    <td key={c.id} className="py-1.5 pr-3 tabular-nums font-semibold text-white">
                      {s[c.id]}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-t border-slate-700 text-slate-200">
                <td className="py-1.5 pr-3 font-bold">Todos</td>
                {COLUNAS.map((c) => (
                  <td key={c.id} className="py-1.5 pr-3 tabular-nums font-bold text-white">
                    {resumo.total[c.id]}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>

          <div>
            <p className="mb-1 text-xs font-semibold text-slate-300">Do envio ao pagamento, por semana</p>
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="text-slate-400">
                  <th className="py-1.5 pr-3 font-medium">Semana</th>
                  {SEMANAIS.map((c) => (
                    <th key={c.id} className="py-1.5 pr-3 font-medium">
                      {c.rotulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {resumo.semanas.map((w, i) => (
                  <tr key={w.inicio} className="border-t border-slate-800 text-slate-200">
                    <td className="py-1.5 pr-3 whitespace-nowrap">{i === 0 ? "Esta semana" : `desde ${diaCurto(w.inicio)}`}</td>
                    {SEMANAIS.map((c) => (
                      <td key={c.id} className="py-1.5 pr-3 tabular-nums font-semibold text-white">
                        {w[c.id]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {resumo.foraDoCorte.length > 0 && (
            <p className="text-[11px] text-slate-500">
              Fora do corte ({resumo.foraDoCorte.length}): {resumo.foraDoCorte.map((n) => `#${n}`).join(", ")}.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
