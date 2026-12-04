"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import type { Alcance } from "@/components/admin/RegistarPedido";
import { faltaOMotivoDaTaxa, lerTaxaDoTrabalho, lerValorFixo, taxasDoTrabalhoClyon } from "@/lib/oferta-clyon";
import { quantoOProfissionalRecebe } from "@/lib/taxas-plataforma";
import ValorETaxaDoTrabalho from "@/components/admin/ValorETaxaDoTrabalho";
import type { BaseDoPreco } from "@/lib/base-do-preco";
import JanelaDoSimDoCliente from "@/components/admin/JanelaDoSimDoCliente";
import type { SimDoCliente } from "@/lib/sim-do-cliente";

/*
 * O FORMULÁRIO DA OFERTA A VALOR FIXO, num ficheiro só dele — 06-10-2026.
 *
 * Vivia dentro da página dos Trabalhos CLYON. Passou a ser usado também nas
 * Negociações, no «Por enviar» — «Vamos criar uma conexão dos trabalhos nas
 * negociações com os Trabalhos CLYON». Num ficheiro à parte, quem o importa
 * leva só as duas rotas que ele chama, e não a página inteira.
 */

const euros = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(2).replace(".", ",")} €`;

type ProfissionalNaLista = { id: number; nome: string; distanciaKm: number | null; elegivel: boolean };

/**
 * O PASSO 2 DO REGISTO, nos Trabalhos CLYON: o valor fixo e a quem vai.
 *
 * Distribuir chega a quem a regra do raio e das categorias deixa — os mesmos
 * do «Chegaria a N» de cima. Escolher deixa marcar qualquer profissional
 * activo, mesmo fora do raio: quem escolhe pelo nome sabe uma coisa que a
 * regra não sabe. Um só escolhido é uma oferta DIRECTA: aceitar fica com ele.
 */
export function FormularioDaOferta({
  token,
  pedidoId,
  alcance,
  referencia,
  onOferecido,
  valorInicial,
  taxaInicial,
  motivoInicial,
  deNegociacao = false,
  baseInicial,
  atribuirInicial = null,
}: {
  token: string | null;
  pedidoId: number;
  alcance: Alcance | null;
  referencia: number | null;
  onOferecido: (msg: string) => void;
  /** Numa cópia de um Trabalho CLYON, o valor e a taxa do original (16-10-2026). */
  valorInicial?: string;
  taxaInicial?: number | null;
  /** …e o motivo, se a taxa do original ficava abaixo do escalão (25-10-2026, d18). */
  motivoInicial?: string;
  /** Um pedido que estava a negociar passa a valor fixo (20-10-2026, fase 4). */
  deNegociacao?: boolean;
  /** A do pedido: pelo trabalho todo, por carga ou por hora (22-10-2026). */
  baseInicial: BaseDoPreco;
  /**
   * Numa cópia de um trabalho que estava atribuído (11-11-2026, o #591): o
   * mesmo profissional, marcado por omissão — «Manter com o mesmo profissional».
   */
  atribuirInicial?: { providerId: number; profissional: string } | null;
}) {
  const [valor, setValor] = useState(valorInicial ?? "");
  // A taxa da CLYON — 08-10-2026. Sem escolha não se oferece: é o número que
  // decide o que o profissional ganha. Numa cópia, uma taxa que já não se
  // oferece (d216) não passa: fica a do escalão do valor.
  const [taxa, setTaxa] = useState<number | null>(() =>
    taxaInicial != null && lerTaxaDoTrabalho(taxaInicial).ok ? taxaInicial : null,
  );
  // Abaixo do escalão, o motivo é obrigatório (25-10-2026, d18).
  const [motivoTaxa, setMotivoTaxa] = useState(motivoInicial ?? "");
  const [base, setBase] = useState<BaseDoPreco>(baseInicial);
  /*
   * «ATRIBUIR DIRECTAMENTE A…» — 11-11-2026 (o #591). O acordo foi feito por
   * fora: fica logo com ele, sem ele ter de aceitar e sem ir a mais ninguém.
   */
  const [modo, setModo] = useState<"distribuir" | "escolher" | "atribuir">(atribuirInicial ? "atribuir" : "distribuir");
  const [escolhidos, setEscolhidos] = useState<number[]>([]);
  const [atribuirA, setAtribuirA] = useState<number | null>(atribuirInicial?.providerId ?? null);
  const [todos, setTodos] = useState<ProfissionalNaLista[] | null>(null);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState("");
  // d130: atribuir um trabalho novo pede o sim do cliente — a janela das duas escolhas.
  const [perguntaDoSim, setPerguntaDoSim] = useState(false);

  const elegiveis = alcance?.elegiveis ?? [];

  /* d35: quem se marcou indisponível no dia deste pedido — informa, não bloqueia. */
  const [indisponiveis, setIndisponiveis] = useState<Record<string, { estado: string }>>({});
  useEffect(() => {
    if (modo === "distribuir" || !token) return;
    let vivo = true;
    fetch(`/api/admin/indisponibilidades?pedidoId=${pedidoId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : { porProfissional: {} }))
      .then((d) => {
        if (vivo) setIndisponiveis(d.porProfissional ?? {});
      })
      .catch(() => {
        /* sem a informação, escolhe-se como antes */
      });
    return () => {
      vivo = false;
    };
  }, [modo, token, pedidoId]);
  const dizIndisponivel = (id: number) =>
    indisponiveis[String(id)]?.estado === "indisponivel"
      ? " — indisponível neste dia"
      : indisponiveis[String(id)]
        ? " — tem indisponibilidade nesses dias"
        : "";

  // A lista de todos os activos só se pede quando se vai escolher.
  useEffect(() => {
    if (modo === "distribuir" || todos != null || !token) return;
    let vivo = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/profissionais", { headers: { Authorization: `Bearer ${token}` } });
        const dados = await res.json();
        if (!vivo) return;
        const doRaio = new Map(elegiveis.map((e) => [e.id, e.distanciaKm]));
        const lista: ProfissionalNaLista[] = (dados.profissionais ?? [])
          .filter(
            (p: Record<string, unknown>) =>
              p.estado === "aprovado" && Number(p.isActive) === 1 && !p.contaDeTeste,
          )
          .map((p: Record<string, unknown>) => ({
            id: Number(p.id),
            nome: String(p.name ?? `#${p.id}`),
            distanciaKm: doRaio.get(Number(p.id)) ?? null,
            elegivel: doRaio.has(Number(p.id)),
          }))
          .sort(
            (x: ProfissionalNaLista, y: ProfissionalNaLista) =>
              Number(y.elegivel) - Number(x.elegivel) || x.nome.localeCompare(y.nome, "pt"),
          );
        setTodos(lista);
      } catch {
        if (vivo) setTodos([]);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [modo, todos, token, elegiveis]);

  const lido = lerValorFixo(valor);
  const ganhos = lido.ok && taxa != null ? quantoOProfissionalRecebe(lido.valor, taxasDoTrabalhoClyon(taxa)) : null;
  const podeEnviar =
    lido.ok &&
    taxa != null &&
    !aEnviar &&
    !faltaOMotivoDaTaxa(valor, taxa, motivoTaxa) &&
    (modo === "distribuir" ? elegiveis.length > 0 : modo === "atribuir" ? atribuirA != null : escolhidos.length > 0);
  const nomeDoAtribuido =
    todos?.find((p) => p.id === atribuirA)?.nome ??
    (atribuirInicial && atribuirInicial.providerId === atribuirA ? atribuirInicial.profissional : null);

  async function oferecer(sim?: SimDoCliente) {
    if (!token || !lido.ok || taxa == null) return;
    // d130: o valor ainda não foi ao cliente — reservar até ao sim, ou o sim dado por telefone.
    if (modo === "atribuir" && !sim) {
      setPerguntaDoSim(true);
      return;
    }
    setAEnviar(true);
    setErro("");
    try {
      const res = await fetch("/api/admin/trabalhos-clyon", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          pedidoId,
          valor: lido.valor,
          taxa,
          base,
          motivoTaxa,
          ...(modo === "escolher" ? { profissionais: escolhidos } : {}),
          ...(modo === "atribuir" && atribuirA != null ? { atribuirA } : {}),
          // d130: reservar até ao sim, ou o sim dado por telefone.
          ...(modo === "atribuir" && sim ? { simDoCliente: sim } : {}),
          ...(deNegociacao ? { deNegociacao: true } : {}),
        }),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível oferecer.");
        return;
      }
      const msg = dados.reservado
        ? `${String(dados.feito ?? `#${pedidoId} reservado.`)} Envie o valor ao cliente no cartão («Enviar proposta ao cliente»): fica atribuído quando ele aceitar.`
        : dados.atribuido
        ? String(dados.feito ?? `#${pedidoId} atribuído a ${dados.profissional ?? "um profissional"}.`)
        : dados.receberam > 0
          ? `#${pedidoId} oferecido a ${dados.receberam} ${dados.receberam === 1 ? "profissional" : "profissionais"}: ${euros(lido.valor)}, ganhos estimados de ${euros(ganhos)}.` +
            (dados.modo === "directa" ? " Se aceitar, fica com ele." : " Escolha entre os que aceitarem.")
          : `#${pedidoId} não chegou a ninguém — o histórico do pedido diz porquê.`;
      setFeito(msg);
      onOferecido(msg);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  if (feito) {
    return (
      <p className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-900 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-300">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        {feito}
      </p>
    );
  }

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-cyan-900/60 bg-slate-950/60 p-4">
      {perguntaDoSim && (
        <JanelaDoSimDoCliente
          pedidoId={pedidoId}
          profissional={nomeDoAtribuido ?? "o parceiro"}
          valor={lido.ok ? `${euros(lido.valor)} + IVA` : null}
          podeEnviar={false}
          onEscolher={(sim) => {
            setPerguntaDoSim(false);
            void oferecer(sim);
          }}
          onFechar={() => setPerguntaDoSim(false)}
        />
      )}
      <ValorETaxaDoTrabalho
        valor={valor}
        taxa={taxa}
        onValor={setValor}
        onTaxa={setTaxa}
        referencia={referencia}
        base={base}
        onBase={setBase}
        motivo={motivoTaxa}
        onMotivo={setMotivoTaxa}
      />

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold uppercase tracking-wide text-cyan-300">A quem vai</legend>
        <label className="flex items-start gap-2 text-sm text-slate-200">
          <input
            type="radio"
            name={`modo-${pedidoId}`}
            checked={modo === "distribuir"}
            onChange={() => setModo("distribuir")}
            className="mt-1"
          />
          <span>
            Distribuir a quem o pode fazer —{" "}
            <strong>
              {elegiveis.length} {elegiveis.length === 1 ? "profissional" : "profissionais"}
            </strong>
            <span className="block text-xs text-slate-400">
              Entre os que aceitarem, a CLYON escolhe.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm text-slate-200">
          <input
            type="radio"
            name={`modo-${pedidoId}`}
            checked={modo === "escolher"}
            onChange={() => setModo("escolher")}
            className="mt-1"
          />
          <span>
            Escolher a quem
            <span className="block text-xs text-slate-400">
              Um só escolhido: se aceitar, o trabalho fica logo com ele.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm text-slate-200">
          <input
            type="radio"
            name={`modo-${pedidoId}`}
            checked={modo === "atribuir"}
            onChange={() => setModo("atribuir")}
            className="mt-1"
          />
          <span>
            {atribuirInicial
              ? `Manter com o mesmo profissional (${atribuirInicial.profissional || "o do original"})`
              : "Atribuir directamente a…"}
            <span className="block text-xs text-slate-400">
              Já está combinado com ele: fica logo com o trabalho, sem ter de aceitar nada.
            </span>
          </span>
        </label>
      </fieldset>

      {modo === "atribuir" && (
        <label className="block text-xs text-slate-400">
          Profissional
          <select
            value={atribuirA ?? ""}
            onChange={(e) => setAtribuirA(e.target.value ? Number(e.target.value) : null)}
            className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-sm text-white"
          >
            <option value="">Escolha…</option>
            {atribuirInicial && !todos?.some((p) => p.id === atribuirInicial.providerId) && (
              <option value={atribuirInicial.providerId}>{atribuirInicial.profissional || `#${atribuirInicial.providerId}`}</option>
            )}
            {(todos ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
                {p.elegivel ? "" : " (fora do raio)"}
                {dizIndisponivel(p.id)}
              </option>
            ))}
          </select>
        </label>
      )}

      {modo === "escolher" && (
        <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-800 bg-slate-900/60 p-2">
          {todos == null ? (
            <p className="flex items-center gap-2 p-2 text-xs text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> A carregar os profissionais…
            </p>
          ) : todos.length === 0 ? (
            <p className="p-2 text-xs text-slate-400">Não há profissionais ativos.</p>
          ) : (
            <ul className="space-y-0.5">
              {todos.map((p) => {
                const marcado = escolhidos.includes(p.id);
                return (
                  <li key={p.id}>
                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm text-slate-200 hover:bg-slate-800/60">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={marcado}
                          onChange={() =>
                            setEscolhidos((l) => (marcado ? l.filter((x) => x !== p.id) : [...l, p.id]))
                          }
                        />
                        {p.nome}
                        {dizIndisponivel(p.id) && <span className="text-[11px] text-rose-300">{dizIndisponivel(p.id)}</span>}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {p.elegivel
                          ? p.distanciaKm != null
                            ? `~${Math.round(p.distanciaKm)} km`
                            : "no raio"
                          : "fora do raio"}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {erro && <p className="rounded-lg border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-300">{erro}</p>}

      <button
        onClick={() => void oferecer()}
        disabled={!podeEnviar}
        className="flex items-center gap-2 rounded-xl bg-acao px-4 py-2 text-sm font-bold text-white transition hover:bg-acao-hover disabled:opacity-40"
      >
        {aEnviar ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
        {modo === "atribuir"
          ? `Atribuir a ${nomeDoAtribuido ?? "…"}`
          : modo === "escolher" && escolhidos.length === 1
          ? `Oferecer a ${todos?.find((p) => p.id === escolhidos[0])?.nome ?? "um profissional"}`
          : "Oferecer a valor fixo"}
      </button>
    </div>
  );
}
