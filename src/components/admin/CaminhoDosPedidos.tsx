"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import {
  CANAIS_DO_CAMINHO,
  PERIODOS_DO_CAMINHO,
  SERVICOS_DO_CAMINHO,
  type Caixa,
  type CaminhoDosPedidos as Caminho,
  type LinhaDoMes,
  type LinhaDoMotivo,
  type PeriodoDoCaminho,
} from "@/lib/caminho-dos-pedidos";
import { tempoCurto } from "@/lib/caminho-do-pedido";
import type { TemposDasPropostas } from "@/lib/tempos-das-propostas";

/**
 * O CAMINHO DOS PEDIDOS — d239 (CEO e dono, 06-12-2026). O topo da secção Leads.
 *
 * Dos pedidos que chegaram no período: quantos tiveram propostas, quantos
 * foram contratados, concluídos e pagos; quantos se cancelaram e se
 * arquivaram, e porquê; os que ainda estão abertos; queixas e avaliações. A
 * conta fecha à vista. Cada número abre a lista dos pedidos (para conferir à
 * mão). Só leitura e só números — a conta é de `caminho-dos-pedidos.ts`.
 */

const NOME_DO_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const nomeDoMes = (m: string) => `${NOME_DO_MES[Number(m.slice(5, 7)) - 1] ?? m} ${m.slice(0, 4)}`;
const p = (n: number) => `${String(n).replace(".", ",")} %`;

type Aberta = { titulo: string; ids: number[] };

function Numero({ c, titulo, abrir, className = "" }: { c: Caixa; titulo: string; abrir: (a: Aberta) => void; className?: string }) {
  if (c.n === 0) return <span className={`tabular-nums text-slate-500 ${className}`}>0</span>;
  return (
    <button
      type="button"
      onClick={() => abrir({ titulo, ids: c.ids })}
      title="Ver os pedidos"
      className={`tabular-nums underline decoration-white/20 underline-offset-2 hover:decoration-white ${className}`}
    >
      {c.n}
    </button>
  );
}

function Motivos({ linhas, abrir, de }: { linhas: LinhaDoMotivo[]; abrir: (a: Aberta) => void; de: string }) {
  if (linhas.length === 0) return <p className="mt-2 text-xs text-slate-500">Nenhum neste período.</p>;
  return (
    <ul className="mt-2 space-y-2 text-xs">
      {linhas.map((m) => (
        <li key={m.categoria}>
          <div className="flex items-baseline justify-between gap-3">
            <span className={m.categoria === "sem_motivo" ? "text-ambar-texto" : "text-slate-200"}>{m.rotulo}</span>
            <span className="whitespace-nowrap text-slate-400">
              <Numero c={m.caixa} titulo={`${de} — ${m.rotulo}`} abrir={abrir} className="font-semibold text-white" />{" "}
              · {p(m.percentagem)}
            </span>
          </div>
          <div className="mt-1 h-1 rounded-full bg-white/[0.06]">
            <div className="h-1 rounded-full bg-coral" style={{ width: `${Math.min(100, m.percentagem)}%` }} />
          </div>
          {m.detalhes.length > 1 || (m.detalhes[0] && m.detalhes[0].detalhe !== m.rotulo) ? (
            <ul className="mt-1 space-y-0.5 pl-3 text-[11px] text-slate-400">
              {m.detalhes.map((d) => (
                <li key={d.detalhe} className="flex justify-between gap-3">
                  <span>{d.detalhe}</span>
                  <span className="whitespace-nowrap">
                    <Numero c={d.caixa} titulo={`${de} — ${m.rotulo} — ${d.detalhe}`} abrir={abrir} /> · {p(d.percentagem)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** R1 do plano de conversão: quanto tempo até às propostas, e o que isso faz à conversão. */
function Tempos({ t, abrir }: { t: TemposDasPropostas; abrir: (a: Aberta) => void }) {
  const meta = t.meta.cumpre;
  return (
    <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs text-slate-300">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <span>
          Até à 1.ª proposta: <span className="font-semibold text-white">{tempoCurto(t.medianaPrimeiraPropostaHoras)}</span>{" "}
          <span className="text-slate-500">(mediana de {t.comDataDaProposta})</span>
        </span>
        <span>
          Até às propostas no cliente:{" "}
          <span className={`font-semibold ${meta == null ? "text-white" : meta ? "text-esmeralda-texto" : "text-coral-texto"}`}>
            {tempoCurto(t.medianaAoClienteHoras)}
          </span>{" "}
          <span className="text-slate-500">
            (mediana de {t.comDataAoCliente}; meta: menos de {t.meta.medianaAoClienteHoras} h)
          </span>
        </span>
        <span>
          No cliente em menos de 3 h:{" "}
          <Numero c={{ n: t.aoClienteEm3h.n, ids: t.aoClienteEm3h.ids }} titulo="Propostas no cliente em menos de 3 h" abrir={abrir} className="font-semibold text-white" />{" "}
          de {t.aoClienteEm3h.de} · {p(t.aoClienteEm3h.percentagem)}
        </span>
      </div>
      <table className="mt-2 w-full min-w-[420px] text-xs">
        <thead>
          <tr className="text-[10px] uppercase tracking-wide text-slate-500">
            <th className="px-2 py-1 text-left font-semibold">Propostas no cliente em</th>
            <th className="px-2 py-1 text-right font-semibold">Pedidos</th>
            <th className="px-2 py-1 text-right font-semibold">Contratados</th>
            <th className="px-2 py-1 text-right font-semibold">Feitos</th>
          </tr>
        </thead>
        <tbody>
          {t.porFaixa.map((f) => (
            <tr key={f.faixa} className="border-t border-white/[0.06]">
              <td className="px-2 py-1 text-slate-200">{f.rotulo}</td>
              <td className="px-2 py-1 text-right">
                <Numero c={{ n: f.n, ids: f.ids }} titulo={`Propostas no cliente: ${f.rotulo.toLowerCase()}`} abrir={abrir} className="text-white" />
              </td>
              <td className="px-2 py-1 text-right tabular-nums">
                {f.contratados} · {p(f.pctContratados)}
              </td>
              <td className="px-2 py-1 text-right tabular-nums">
                {f.concluidos} · {p(f.pctConcluidos)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[11px] text-slate-500">
        Horas de atendimento (segunda a sábado, 9h–20h de Lisboa), desde a chegada do pedido. 1.ª proposta: a primeira
        proposta (ou aceitação do valor) de um parceiro.
      </p>
    </div>
  );
}

export default function CaminhoDosPedidos({ token }: { token: string | null }) {
  const [periodo, setPeriodo] = useState<PeriodoDoCaminho>("desde-1-11");
  const [servico, setServico] = useState("");
  const [canal, setCanal] = useState("");
  const [caminho, setCaminho] = useState<Caminho | null>(null);
  const [meses, setMeses] = useState<string[]>([]);
  const [porMes, setPorMes] = useState<LinhaDoMes[]>([]);
  const [aLer, setALer] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aberta, setAberta] = useState<Aberta | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setALer(true);
    setErro(null);
    try {
      const q = new URLSearchParams({ periodo, _: String(Date.now()) });
      if (servico) q.set("servico", servico);
      if (canal) q.set("canal", canal);
      const res = await fetch(`/api/admin/caminho-dos-pedidos?${q}`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.caminho) throw new Error(data.error || "Não foi possível ler o caminho dos pedidos.");
      setCaminho(data.caminho as Caminho);
      setMeses(Array.isArray(data.meses) ? data.meses : []);
      setPorMes(Array.isArray(data.mesAMes) ? data.mesAMes : []);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível ler o caminho dos pedidos.");
    } finally {
      setALer(false);
    }
  }, [token, periodo, servico, canal]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const c = caminho;
  const abrir = (a: Aberta) => setAberta(a);
  const botao = (activo: boolean) =>
    `rounded-[12px] px-3 py-1.5 text-xs font-semibold transition ${activo ? "bg-ciano text-slate-950" : "text-slate-400 hover:text-white"}`;
  const final = c?.final;

  return (
    <div className="rounded-[16px] border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">O caminho dos pedidos</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Os pedidos que chegaram no período (hora de Lisboa) e o que lhes aconteceu até hoje. Sem contas de teste;
            os repetidos contam à parte. Carregue num número para ver os pedidos.
          </p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-2xl border border-white/10 bg-white/[0.03] p-1">
          {PERIODOS_DO_CAMINHO.map((x) => (
            <button key={x.id} type="button" onClick={() => setPeriodo(x.id)} className={botao(periodo === x.id)}>
              {x.titulo}
            </button>
          ))}
          <select
            value={periodo.startsWith("mes-") ? periodo : ""}
            onChange={(e) => e.target.value && setPeriodo(e.target.value as PeriodoDoCaminho)}
            className={`${botao(periodo.startsWith("mes-"))} bg-transparent`}
            aria-label="Mês"
          >
            <option value="">Mês…</option>
            {meses.map((m) => (
              <option key={m} value={`mes-${m}`} className="bg-slate-900 text-white">
                {nomeDoMes(m)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <select
          value={servico}
          onChange={(e) => setServico(e.target.value)}
          className="rounded-xl border border-white/10 bg-white/[0.04] px-2 py-1.5 text-slate-200"
          aria-label="Serviço"
        >
          <option value="" className="bg-slate-900">Todos os serviços</option>
          {SERVICOS_DO_CAMINHO.map((s) => (
            <option key={s.id} value={s.id} className="bg-slate-900">
              {s.titulo}
            </option>
          ))}
        </select>
        <select
          value={canal}
          onChange={(e) => setCanal(e.target.value)}
          className="rounded-xl border border-white/10 bg-white/[0.04] px-2 py-1.5 text-slate-200"
          aria-label="Canal"
        >
          <option value="" className="bg-slate-900">Todos os canais</option>
          {CANAIS_DO_CAMINHO.map((x) => (
            <option key={x.id} value={x.id} className="bg-slate-900">
              {x.titulo}
            </option>
          ))}
        </select>
      </div>

      {erro && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-coral/30 bg-coral/14 px-3 py-2 text-xs text-coral-texto">
          <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
          {erro}
        </div>
      )}

      {!c || !final ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-slate-400">
          {aLer && <Loader2 className="h-4 w-4 animate-spin" />}
          {aLer ? "A ler…" : "Sem dados."}
        </p>
      ) : (
        <div className={aLer ? "opacity-60 transition" : "transition"}>
          {c.ondeSePerde.length > 0 && (
            <p className="mt-4 rounded-xl border border-coral/30 bg-coral/14 px-3 py-2 text-xs text-slate-200">
              <span className="font-semibold text-coral-texto">Onde se perde: </span>
              {c.ondeSePerde.map((o) => `${o.rotulo} (${o.n}, ${p(o.dosChegados)} dos que chegaram)`).join(" · ")}
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {c.funil.map((f) => (
              <div key={f.id} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{f.rotulo}</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  <Numero c={f.caixa} titulo={f.rotulo} abrir={abrir} />
                </p>
                <p className="text-[11px] text-slate-400">
                  {f.doAnterior == null ? "—" : `${p(f.doAnterior)} do passo anterior`}
                  <br />
                  {p(f.dosChegados)} dos que chegaram
                </p>
              </div>
            ))}
          </div>

          {c.tempos && <Tempos t={c.tempos} abrir={abrir} />}

          <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-slate-300">
            <span className="font-semibold text-white">A conta: </span>
            chegaram <Numero c={c.funil[0].caixa} titulo="Chegaram" abrir={abrir} className="font-semibold text-white" /> = em curso{" "}
            <Numero c={final.em_curso} titulo="Em curso (sem contrato)" abrir={abrir} /> + contratados por fazer{" "}
            <Numero c={final.contratado_por_fazer} titulo="Contratados, por fazer" abrir={abrir} /> + concluídos{" "}
            <Numero c={final.concluido} titulo="Concluídos" abrir={abrir} /> + cancelados{" "}
            <Numero c={final.cancelado} titulo="Cancelados" abrir={abrir} /> + arquivados{" "}
            <Numero c={final.arquivado} titulo="Arquivados" abrir={abrir} />
            {c.conta.fecha ? (
              <span className="ml-2 text-esmeralda-texto">fecha</span>
            ) : (
              <span className="ml-2 font-semibold text-coral-texto">não fecha: a soma dá {c.conta.soma}</span>
            )}
            <span className="ml-2 text-slate-500">
              · fora da conta: repetidos <Numero c={c.foraDaConta.repetidos} titulo="Repetidos" abrir={abrir} />, de teste{" "}
              {c.foraDaConta.deTeste}
            </span>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <p className="text-sm font-semibold text-white">
                Cancelados <Numero c={c.cancelados.caixa} titulo="Cancelados" abrir={abrir} />{" "}
                <span className="text-xs font-normal text-slate-400">· {p(c.cancelados.dosChegados)} dos que chegaram</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Antes das propostas <Numero c={c.cancelados.antesDasPropostas} titulo="Cancelados antes das propostas" abrir={abrir} />{" "}
                · com propostas <Numero c={c.cancelados.comPropostas} titulo="Cancelados com propostas, sem contrato" abrir={abrir} /> ·
                depois de contratado <Numero c={c.cancelados.depoisDeContratado} titulo="Cancelados depois de contratados" abrir={abrir} />
              </p>
              <Motivos linhas={c.cancelados.motivos} abrir={abrir} de="Cancelados" />
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <p className="text-sm font-semibold text-white">
                Arquivados <Numero c={c.arquivados.caixa} titulo="Arquivados" abrir={abrir} />{" "}
                <span className="text-xs font-normal text-slate-400">· {p(c.arquivados.dosChegados)} dos que chegaram</span>
              </p>
              <Motivos linhas={c.arquivados.motivos} abrir={abrir} de="Arquivados" />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-slate-300">
            <span>
              Com queixa <Numero c={c.impressao.reclamacoes} titulo="Pedidos com queixa" abrir={abrir} className="font-semibold text-coral-texto" />
            </span>
            <span>
              Avaliados <Numero c={c.impressao.avaliados} titulo="Pedidos avaliados" abrir={abrir} /> — 4 a 5 estrelas{" "}
              <Numero c={c.impressao.positivas} titulo="Avaliação de 4 a 5 estrelas" abrir={abrir} className="font-semibold text-esmeralda-texto" />, 1 a 3{" "}
              <Numero c={c.impressao.negativas} titulo="Avaliação de 1 a 3 estrelas" abrir={abrir} className="font-semibold text-coral-texto" />
            </span>
            <span>
              Recomendação enviada <Numero c={c.impressao.recomendacoes} titulo="Recomendação enviada" abrir={abrir} />
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Queixa: a Vitória passou a conversa à equipa por queixa (desde 3/12) ou o cliente queixou-se do atendimento no
            WhatsApp depois de o pedido chegar. Os pedidos já apagados da base (repetidos apagados à mão, a limpeza dos 60
            dias) não entram em nenhum número.
          </p>

          {aberta && (
            <div className="mt-3 rounded-xl border border-ciano/30 bg-ciano/14 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-white">
                  {aberta.titulo} — {aberta.ids.length} {aberta.ids.length === 1 ? "pedido" : "pedidos"}
                </p>
                <button type="button" onClick={() => setAberta(null)} aria-label="Fechar" className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 flex flex-wrap gap-x-2 gap-y-1">
                {aberta.ids.map((id) => (
                  <a key={id} href={`/admin/pedido/${id}`} target="_blank" rel="noreferrer" className="text-ciano-texto underline-offset-2 hover:underline">
                    #{id}
                  </a>
                ))}
              </p>
            </div>
          )}

          {porMes.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-xs">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-2 py-1.5 text-left font-semibold">Mês a mês</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Chegaram</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Contratados</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Concluídos</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Cancelados</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Arquivados</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Em curso</th>
                  </tr>
                </thead>
                <tbody>
                  {porMes.map((m) => (
                    <tr key={m.mes} className="border-t border-white/[0.06]">
                      <td className="px-2 py-1.5 text-slate-200">
                        <button type="button" onClick={() => setPeriodo(`mes-${m.mes}`)} className="hover:underline">
                          {nomeDoMes(m.mes)}
                        </button>
                      </td>
                      <td className="px-2 py-1.5 text-right font-semibold tabular-nums text-white">{m.chegaram}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums text-slate-200">{m.contratados}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums text-esmeralda-texto">{m.concluidos}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums text-coral-texto">{m.cancelados}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums text-slate-300">{m.arquivados}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums text-slate-400">{m.emCurso}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-[11px] text-slate-500">
                Os meses com mais de 60 dias perderam os pedidos terminados que a limpeza já apagou: comparam-se entre si com cuidado.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
