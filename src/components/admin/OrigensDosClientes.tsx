"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import {
  O_QUE_E_SEM_CODIGO,
  O_QUE_SAO_OS_CANAIS,
  PERIODOS,
  type Balanco,
  type Canal,
  type Contas,
  type Periodo,
} from "@/lib/origens-dos-clientes";

/**
 * DE ONDE VÊM OS CLIENTES — d175 (CEO e dono, 01-12-2026).
 *
 * O bloco da secção Leads: os contactos novos de cada canal (o «(G7)» do
 * WhatsApp, as UTM dos pedidos do simulador, os formulários), a página por
 * onde entraram e o que deram — pedido, proposta aceite, pago. Em destaque, a
 * parte que vem do Google sem anúncio: é o número que o dono quer ver subir.
 *
 * Só leitura e só números. As contas são de `origens-dos-clientes.ts`.
 */

/** A cor de cada canal, da paleta do backoffice. Classes inteiras, para o Tailwind as ver. */
const COR: Record<Canal, { texto: string; barra: string }> = {
  G: { texto: "text-esmeralda-texto", barra: "bg-esmeralda" },
  A: { texto: "text-ambar-texto", barra: "bg-ambar" },
  I: { texto: "text-magenta-texto", barra: "bg-magenta" },
  F: { texto: "text-azul-texto", barra: "bg-azul" },
  O: { texto: "text-violeta-texto", barra: "bg-violeta" },
  D: { texto: "text-ciano-texto", barra: "bg-ciano" },
  sem: { texto: "text-ardosia-texto", barra: "bg-ardosia" },
};

const taxa = (parte: number, todo: number) => (todo > 0 ? `${Math.round((parte / todo) * 100)} %` : "—");

function Numeros({ c, fraco = false }: { c: Contas; fraco?: boolean }) {
  const cor = fraco ? "text-slate-400" : "text-white";
  return (
    <>
      <td className={`px-2 py-1.5 text-right font-semibold tabular-nums ${cor}`}>{c.contactos}</td>
      <td className={`px-2 py-1.5 text-right tabular-nums ${cor}`}>{c.comPedido}</td>
      <td className={`px-2 py-1.5 text-right tabular-nums ${cor}`}>{c.aceites}</td>
      <td className={`px-2 py-1.5 text-right tabular-nums ${cor}`}>
        {c.pagos}
        <span className="ml-1 text-[10px] text-slate-500">{taxa(c.pagos, c.contactos)}</span>
      </td>
    </>
  );
}

export default function OrigensDosClientes({ token }: { token: string | null }) {
  const [periodo, setPeriodo] = useState<Periodo>("desde-1-11");
  const [balanco, setBalanco] = useState<Balanco | null>(null);
  const [falhas, setFalhas] = useState<string[]>([]);
  const [aLer, setALer] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(
    async (p: Periodo) => {
      if (!token) return;
      setALer(true);
      setErro(null);
      try {
        const res = await fetch(`/api/admin/origens-dos-clientes?periodo=${p}&_=${Date.now()}`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.balanco) throw new Error(data.error || "Não foi possível ler as origens.");
        setBalanco(data.balanco as Balanco);
        setFalhas(Array.isArray(data.falhas) ? data.falhas : []);
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Não foi possível ler as origens.");
      } finally {
        setALer(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void carregar(periodo);
  }, [carregar, periodo]);

  const b = balanco;
  const g = b?.canais.find((c) => c.canal === "G");

  return (
    <div className="rounded-[16px] border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">De onde vêm os clientes</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Cada pessoa conta uma vez, no dia em que nos contactou pela primeira vez (hora de Lisboa) — e, desses, quantos
            fizeram pedido, aceitaram uma proposta e pagaram até hoje.
          </p>
        </div>
        <div className="flex gap-1 rounded-2xl border border-white/10 bg-white/[0.03] p-1">
          {PERIODOS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriodo(p.id)}
              className={`rounded-[12px] px-3 py-1.5 text-xs font-semibold transition ${
                periodo === p.id ? "bg-ciano text-slate-950" : "text-slate-400 hover:text-white"
              }`}
            >
              {p.titulo}
            </button>
          ))}
        </div>
      </div>

      {erro && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-coral/30 bg-coral/14 px-3 py-2 text-xs text-coral-texto">
          <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
          {erro}
        </div>
      )}
      {falhas.length > 0 && (
        <p className="mt-3 text-xs text-ambar-texto">Não se leu: {falhas.join(", ")} — os números estão incompletos.</p>
      )}

      {!b ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-slate-400">
          {aLer && <Loader2 className="h-4 w-4 animate-spin" />}
          {aLer ? "A ler…" : "Sem dados."}
        </p>
      ) : (
        <div className={aLer ? "opacity-60 transition" : "transition"}>
          <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2 rounded-xl border border-esmeralda/30 bg-esmeralda/14 px-4 py-3">
            <div>
              <p className="text-4xl font-semibold text-esmeralda-texto tabular-nums">{b.organicoGoogle} %</p>
              <p className="mt-0.5 text-xs text-slate-300">
                vêm da pesquisa sem anúncio — {g?.contactos ?? 0} de {b.total.contactos} contactos novos
              </p>
            </div>
            <p className="pb-0.5 text-xs text-slate-400">
              Anúncio <span className="font-semibold text-ambar-texto">{b.anuncio} %</span> · Sem código{" "}
              <span className="font-semibold text-ardosia-texto">{b.semCodigo} %</span> · Pagos{" "}
              <span className="font-semibold text-white">{b.total.pagos}</span> de {b.total.contactos}
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-slate-500">
                  <th className="px-2 py-1.5 text-left font-semibold">Canal e página de entrada</th>
                  <th className="px-2 py-1.5 text-right font-semibold">Contactos</th>
                  <th className="px-2 py-1.5 text-right font-semibold">Com pedido</th>
                  <th className="px-2 py-1.5 text-right font-semibold">Proposta aceite</th>
                  <th className="px-2 py-1.5 text-right font-semibold">Pagos</th>
                </tr>
              </thead>
              <tbody>
                {b.canais.map((c) => (
                  <CanalELinhas key={c.canal} c={c} />
                ))}
                <tr className="border-t border-white/10">
                  <td className="px-2 py-1.5 font-semibold text-white">Total</td>
                  <Numeros c={b.total} />
                </tr>
              </tbody>
            </table>
          </div>

          {b.paginasSemContactos.length > 0 && (
            <p className="mt-3 text-xs text-slate-400">
              <span className="font-semibold text-coral-texto">Não trouxeram ninguém neste período:</span>{" "}
              {b.paginasSemContactos.join(" · ")}
            </p>
          )}

          {b.servicos.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-xs">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-2 py-1.5 text-left font-semibold">Serviço</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Contactos</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Com pedido</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Proposta aceite</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Pagos</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Do Google</th>
                  </tr>
                </thead>
                <tbody>
                  {b.servicos.map((s) => (
                    <tr key={s.servico} className="border-t border-white/[0.06]">
                      <td className="px-2 py-1.5 text-slate-200">{s.servico}</td>
                      <Numeros c={s} />
                      <td className="px-2 py-1.5 text-right tabular-nums text-esmeralda-texto">{s.organicoGoogle} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-4 text-[11px] leading-relaxed text-slate-500">{O_QUE_SAO_OS_CANAIS}</p>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            {O_QUE_E_SEM_CODIGO} Neste período: {b.semCodigoPorOnde.whatsapp} pelo WhatsApp, {b.semCodigoPorOnde.pedido} por um
            pedido registado sem código. Ficam de fora profissionais, contas de teste, números bloqueados e candidatos a
            parceiro.
          </p>
        </div>
      )}
    </div>
  );
}

function CanalELinhas({ c }: { c: Balanco["canais"][number] }) {
  const cor = COR[c.canal];
  return (
    <>
      <tr className="border-t border-white/[0.06]">
        <td className="px-2 py-1.5">
          <div className="flex items-center gap-2">
            <span className={`font-semibold ${cor.texto}`}>{c.nome}</span>
            <span className="text-[10px] text-slate-500">{c.percentagem} %</span>
          </div>
          <div className="mt-1 h-1 w-full max-w-[180px] overflow-hidden rounded-full bg-white/[0.06]">
            <div className={`h-full rounded-full ${cor.barra}`} style={{ width: `${c.percentagem}%` }} />
          </div>
        </td>
        <Numeros c={c} fraco={c.contactos === 0} />
      </tr>
      {c.paginas.map((p) => (
        <tr key={p.nome}>
          <td className="py-1 pl-6 pr-2 text-slate-400">{p.nome}</td>
          <Numeros c={p} fraco />
        </tr>
      ))}
      {/* d232: as personas dos posts das redes — «(I0.1)», «sofa-dez26». */}
      {(c.personas ?? []).map((p) => (
        <tr key={`persona-${p.persona}`}>
          <td className="py-1 pl-6 pr-2 text-slate-400">
            <span className={cor.texto}>Persona</span> · {p.nome}
          </td>
          <Numeros c={p} fraco />
        </tr>
      ))}
    </>
  );
}
