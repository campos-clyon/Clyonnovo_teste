"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useEAdministrador } from "@/hooks/useAdminAuth";
import { diaEmLisboa } from "@/lib/hora-de-lisboa";
import { METODOS_DO_PROFISSIONAL } from "@/lib/pagamento-da-divida";
import {
  estadoDaParteEmPalavras,
  type EstadoDaCobranca,
  type EstadoDaParte,
  type ParteDaDivida,
} from "@/lib/cobrancas-ao-profissional";
import {
  FILTRO_DA_ORIGEM_VAZIO,
  contarSemComprovativo,
  contarSemComprovativoDoAdministrador,
  passaNoFiltroDaOrigem,
  type FiltroDaOrigem,
  type RegistoDoDinheiro,
} from "@/lib/origem-do-pagamento";
import { BotaoConferidoNoExtrato, FiltroDaOrigemCampos, ListaDosRegistos } from "./RastoDoPagamento";
import {
  CamposDaProva,
  GRANDE_DEMAIS_PARA_ENVIAR,
  JuntarComprovativo,
  prepararComprovativo,
  provaCompleta,
  useContasDeDestino,
} from "./ProvaDoPagamento";
import type { ContaDeDestino } from "@/lib/contas-de-destino";
import { linkDoWhatsApp } from "@/lib/mensagem-da-referencia";
import { combinaComOsCampos, primeiroOPedidoDoTermo } from "@/lib/procurar-pedido";
import { servicoEmPalavras } from "@/lib/servico-em-palavras";
import { FATURA_UNICA_DESDE_CURTA } from "@/lib/taxas-plataforma";
import { MOTIVO_MINIMO_DO_IVA_ASSUMIDO } from "@/lib/iva-da-taxa-assumido";

/**
 * PAGAMENTOS › «A RECEBER DOS PROFISSIONAIS» — 11-11-2026 (dono).
 *
 * O que cada profissional deve à CLYON de trabalhos que o cliente lhe pagou em
 * mão: por trabalho, o IVA e a taxa da plataforma, cada um com o seu estado
 * («IVA 22,50 € · pendente» / «Taxa da plataforma 9,80 € · pago 05/11/2026 ·
 * MB WAY»). Marca-se uma parte, a outra ou as duas; o administrador desfaz,
 * com motivo. A conta é a da carteira dele — a mesma das Carteiras.
 */

export type TrabalhoAReceber = {
  negociacaoId: number;
  pedidoId: number | null;
  cliente: string | null;
  servico: string | null;
  nasceuEm: string | null;
  estado: EstadoDaCobranca;
  porPagar: number;
  total: number;
  partes: EstadoDaParte[];
  /** d38 v2: o nome da dívida quando não é a de sempre («acerto da folha final do pedido #N»). */
  rotulo?: string | null;
  /** d66: de onde veio cada parte paga (a conta, o euPago…) e os comprovativos. */
  registos?: RegistoDoDinheiro[];
  /** d89: um Trabalho CLYON que o cliente pagou ao profissional — tem o botão «Gerar referência». */
  trabalhoClyonEmMao?: boolean;
  /**
   * d188: o IVA da taxa no modelo de 15-11 — o que a CLYON assumiu (o parceiro
   * passa só a taxa) e se o administrador ainda o pode assumir.
   */
  ivaDaTaxa?: { assumido: number | null; podeAssumir: boolean } | null;
  /** d10: no modelo de 15-11, o valor em atraso (a taxa e o IVA dela; na fatura única, d163, só a taxa), o estado e a referência. */
  valorEmAtraso?: {
    estado: "pago" | "no_prazo" | "stand_by" | "sem_data";
    frase: string;
    referencia: { entidade: string | null; referencia: string | null } | null;
  } | null;
};

export type ProfissionalAReceber = {
  providerId: number;
  nome: string;
  contaDeTeste: boolean;
  devido: number;
  trabalhos: TrabalhoAReceber[];
};

export type DadosAReceber = {
  profissionais: ProfissionalAReceber[];
  totais: { devido: number; pendentes: number; parciais: number; pagos: number };
};

const euros = (v: number) => `${(Math.round((v + Number.EPSILON) * 100) / 100).toFixed(2).replace(".", ",")} €`;

function dataCurta(iso: string | null): string {
  if (!iso) return "";
  const [a, m, d] = diaEmLisboa(new Date(iso)).split("-");
  return `${d}/${m}/${a}`;
}

/** O que o separador lê — chamado pelo gestor dos Pagamentos, para o número no separador. */
export function useAReceberDosProfissionais(token: string | null) {
  const [dados, setDados] = useState<DadosAReceber | null>(null);
  const [erro, setErro] = useState("");
  const ler = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/admin/pagamentos/a-receber-dos-profissionais", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const j = await res.json();
      if (!res.ok) {
        setErro(j.error ?? "Não foi possível ler.");
        return;
      }
      setDados(j as DadosAReceber);
      setErro("");
    } catch {
      setErro("Erro de rede.");
    }
  }, [token]);
  useEffect(() => {
    void ler();
  }, [ler]);
  return { dados, erro, ler };
}

type Filtro = "por_pagar" | "pendente" | "parcial" | "pago";

const FILTROS: Array<{ id: Filtro; rotulo: string }> = [
  { id: "por_pagar", rotulo: "Por pagar" },
  { id: "pendente", rotulo: "Pendentes" },
  { id: "parcial", rotulo: "Parciais" },
  { id: "pago", rotulo: "Pagos" },
];

const passa = (f: Filtro, e: EstadoDaCobranca) => (f === "por_pagar" ? e !== "pago" : e === f);

const COR_DO_ESTADO: Record<EstadoDaCobranca, string> = {
  pendente: "text-amber-300",
  parcial: "text-cyan-300",
  pago: "text-emerald-300",
};

const NOME_DO_ESTADO: Record<EstadoDaCobranca, string> = {
  pendente: "pendente",
  parcial: "pago em parte",
  pago: "pago",
};

export default function AReceberDosProfissionais({
  token,
  dados,
  erro,
  onMudou,
  procura,
  corrigir,
}: {
  token: string | null;
  dados: DadosAReceber | null;
  erro: string;
  onMudou: () => void | Promise<void>;
  /**
   * A procura da barra do topo — d183 (01-12-2026). `soOPedido` é o número do
   * pedido quando a procura é só por ele (`soOPedidoDoTermo`, a mesma regra dos
   * separadores): «710» é o #710, e não um telefone com 710 no meio.
   */
  procura?: { termo: string; soOPedido: number | null };
  /**
   * «Corrigir valor» do trabalho desta dívida — d183. O gestor dos Pagamentos
   * desenha-o (o mesmo fluxo do cartão do trabalho); null onde não se corrige.
   */
  corrigir?: (negociacaoId: number) => ReactNode;
}) {
  const eAdministrador = useEAdministrador();
  const [filtro, setFiltro] = useState<Filtro>("por_pagar");
  // A origem do pagamento e «só sem comprovativo» (d66), por cima do estado.
  const [filtroDaOrigem, setFiltroDaOrigem] = useState<FiltroDaOrigem>(FILTRO_DA_ORIGEM_VAZIO);
  // Só as contas das Configs quando há um formulário aberto: lê-se uma vez, aqui.
  const contas = useContasDeDestino();

  if (erro && !dados) return <p className="mt-3 text-sm text-rose-300">{erro}</p>;
  if (!dados) {
    return (
      <p className="mt-3 flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> A ler…
      </p>
    );
  }

  const contagem: Record<Filtro, number> = {
    por_pagar: dados.totais.pendentes + dados.totais.parciais,
    pendente: dados.totais.pendentes,
    parcial: dados.totais.parciais,
    pago: dados.totais.pagos,
  };
  const termo = (procura?.termo ?? "").trim();
  /* d183: a procura vale aqui também, com o número do pedido em primeiro. */
  const combina = (p: ProfissionalAReceber, t: TrabalhoAReceber) =>
    !termo ||
    (procura?.soOPedido != null
      ? t.pedidoId === procura.soOPedido
      : combinaComOsCampos(
          { ids: [t.pedidoId], textos: [p.nome, t.cliente, t.rotulo, t.servico ? servicoEmPalavras(t.servico) : null] },
          termo,
        ));
  const daProcura = (f: Filtro) =>
    dados.profissionais
      .map((p) => ({
        ...p,
        trabalhos: primeiroOPedidoDoTermo(
          p.trabalhos.filter((t) => passa(f, t.estado) && passaNoFiltroDaOrigem(t.registos, filtroDaOrigem) && combina(p, t)),
          termo,
          (t) => t.pedidoId,
        ),
      }))
      .filter((p) => p.trabalhos.length > 0);
  const visiveis = primeiroOPedidoDoTermo(daProcura(filtro), termo, (p) => p.trabalhos[0]?.pedidoId);
  // Vazio neste filtro com a procura, mas não noutro: diz-se onde.
  const noutrosFiltros = termo && visiveis.length === 0 ? FILTROS.filter((f) => f.id !== filtro && daProcura(f.id).length > 0) : [];
  const semComprovativo = contarSemComprovativo(dados.profissionais.flatMap((p) => p.trabalhos.map((t) => t.registos)));
  // d187: desses, os que o administrador marcou sem ficheiro de propósito.
  const semComprovativoDoAdministrador = contarSemComprovativoDoAdministrador(
    dados.profissionais.flatMap((p) => p.trabalhos.map((t) => t.registos)),
  );

  return (
    <div className="mt-3 rounded-xl border border-slate-700 bg-slate-950/40 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">A receber dos profissionais</p>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
        Trabalhos que o cliente pagou ao profissional em mão: o IVA e a taxa da plataforma são da CLYON, e cada
        um paga-se por si. Nos contratados a partir de {FATURA_UNICA_DESDE_CURTA} só há a taxa, sem IVA: a CLYON fatura-a ao profissional, isenta.
        Faltam {euros(dados.totais.devido)} no total. É o mesmo número das Carteiras.
      </p>

      <div role="tablist" aria-label="Filtrar" className="mt-3 flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filtro === f.id}
            onClick={() => setFiltro(f.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              filtro === f.id
                ? "border-cyan-500/60 bg-cyan-500/10 text-white"
                : "border-slate-700 text-slate-300 hover:border-slate-500"
            }`}
          >
            {f.rotulo} · {contagem[f.id]}
          </button>
        ))}
      </div>
      <div className="mt-2">
        <FiltroDaOrigemCampos valor={filtroDaOrigem} onMudar={setFiltroDaOrigem} quantosSemComprovativo={semComprovativo}
          quantosDoAdministrador={semComprovativoDoAdministrador}
        />
      </div>

      {visiveis.length === 0 ? (
        termo ? (
          <p className="mt-4 flex flex-wrap items-center gap-1.5 text-sm text-slate-400">
            Nada com esta procura{noutrosFiltros.length > 0 ? " aqui. Está em" : "."}
            {noutrosFiltros.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltro(f.id)}
                className="rounded-md border border-slate-700 px-2 py-0.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                {f.rotulo}
              </button>
            ))}
          </p>
        ) : (
          <p className="mt-4 text-sm text-slate-400">
            {filtro === "pago" ? "Ainda não há dívidas pagas." : "Nenhum profissional deve nada à CLYON."}
          </p>
        )
      ) : (
        <div className="mt-4 space-y-4">
          {visiveis.map((p) => (
            <section key={p.providerId} className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-bold text-white">
                  {p.nome}
                  {p.contaDeTeste && <span className="ml-2 text-[11px] font-normal text-slate-500">conta de teste</span>}
                </h4>
                <p className={`text-sm font-bold tabular-nums ${p.devido > 0 ? "text-amber-300" : "text-emerald-300"}`}>
                  {p.devido > 0 ? `deve ${euros(p.devido)}` : "nada por pagar"}
                </p>
              </div>
              <ul className="mt-2 divide-y divide-slate-800">
                {p.trabalhos.map((t) => (
                  <LinhaDoTrabalho
                    key={t.negociacaoId}
                    t={t}
                    token={token}
                    eAdministrador={eAdministrador}
                    onMudou={onMudou}
                    contas={contas}
                    corrigir={eAdministrador ? corrigir : undefined}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * «GERAR REFERÊNCIA» DA DÍVIDA DE UM TRABALHO CLYON PAGO AO PROFISSIONAL — d89
 * (CEO e dono, 23-11-2026). Como o `GerarReferencia` do cliente: gera (ou
 * mostra a Multibanco viva que já há — nunca duas) e entrega o texto pronto a
 * copiar ou a abrir no WhatsApp do profissional. Não manda nada sozinho.
 */
function GerarReferenciaDaDivida({
  negociacaoId,
  token,
  onMudou,
}: {
  negociacaoId: number;
  token: string | null;
  onMudou: () => void | Promise<void>;
}) {
  const [aGerar, setAGerar] = useState<"multibanco" | "mbway" | null>(null);
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState<{ mensagem: string; telefone: string | null; reaproveitada: boolean } | null>(null);
  const [copiada, setCopiada] = useState(false);

  async function gerar(metodo: "multibanco" | "mbway") {
    if (!token) return;
    setAGerar(metodo);
    setErro("");
    try {
      const res = await fetch("/api/admin/pagamentos/a-receber-dos-profissionais", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ accao: "gerar_referencia", negociacaoId, metodo }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErro(j.error ?? "Não foi possível gerar a referência.");
        return;
      }
      setFeito({ mensagem: String(j.mensagem ?? ""), telefone: j.telefone ?? null, reaproveitada: j.reaproveitada === true });
      await onMudou();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAGerar(null);
    }
  }

  const botao =
    "rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500 hover:text-white disabled:opacity-50";
  const whatsapp = feito ? linkDoWhatsApp(feito.telefone, feito.mensagem) : null;

  return (
    <div className="mt-2">
      {!feito && (
        <div className="flex flex-wrap gap-2">
          <button className={botao} disabled={aGerar != null} onClick={() => void gerar("multibanco")}>
            {aGerar === "multibanco" ? "A gerar…" : "Gerar referência"}
          </button>
          <button className={botao} disabled={aGerar != null} onClick={() => void gerar("mbway")}>
            {aGerar === "mbway" ? "A pedir…" : "Pedir por MB WAY"}
          </button>
        </div>
      )}
      {erro && <p className="mt-1 text-[12px] text-rose-300">{erro}</p>}
      {feito && (
        <div className="mt-1 rounded-lg border border-slate-700 bg-slate-950/60 p-2.5">
          {feito.reaproveitada && (
            <p className="mb-1 text-[11px] text-amber-200">Já havia uma Multibanco viva para esta dívida: é essa que vale.</p>
          )}
          <pre className="whitespace-pre-wrap font-sans text-[12px] leading-relaxed text-slate-200">{feito.mensagem}</pre>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              className={botao}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(feito.mensagem);
                  setCopiada(true);
                  setTimeout(() => setCopiada(false), 2000);
                } catch {
                  /* Sem área de transferência, o texto continua à vista. */
                }
              }}
            >
              {copiada ? "Copiada" : "Copiar mensagem"}
            </button>
            {whatsapp && (
              <a className={botao} href={whatsapp} target="_blank" rel="noopener noreferrer">
                Abrir no WhatsApp
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function LinhaDoTrabalho({
  t,
  token,
  eAdministrador,
  onMudou,
  contas,
  corrigir,
}: {
  t: TrabalhoAReceber;
  token: string | null;
  eAdministrador: boolean;
  onMudou: () => void | Promise<void>;
  contas: ContaDeDestino[];
  /** d183: «Corrigir valor» do trabalho, só o administrador. */
  corrigir?: (negociacaoId: number) => ReactNode;
}) {
  // A conta onde entrou (numa transferência) e o comprovativo, se houver — d66.
  const [conta, setConta] = useState("");
  const [ficheiro, setFicheiro] = useState<File | null>(null);
  const [aMarcar, setAMarcar] = useState<ParteDaDivida[] | null>(null);
  const [aDesfazer, setADesfazer] = useState<ParteDaDivida | null>(null);
  const [metodo, setMetodo] = useState<string>(METODOS_DO_PROFISSIONAL[0].id);
  const [dia, setDia] = useState(() => diaEmLisboa(new Date()));
  const [nota, setNota] = useState("");
  const [motivo, setMotivo] = useState("");
  // d188: «A CLYON assume o IVA da taxa» — a confirmação e o motivo.
  const [aAssumir, setAAssumir] = useState(false);
  const [motivoDoIva, setMotivoDoIva] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const pendentes = t.partes.filter((x) => !x.paga);

  async function enviar(corpo: Record<string, unknown>) {
    if (!token) return;
    setOcupado(true);
    setErro("");
    try {
      // Ao marcar vai um formulário: a conta e, se houver, o comprovativo (d66).
      let res: Response;
      if (corpo.accao === "marcar") {
        const fd = new FormData();
        fd.set("negociacaoId", String(t.negociacaoId));
        fd.set("accao", "marcar");
        for (const p of (corpo.partes as string[]) ?? []) fd.append("partes", p);
        fd.set("metodo", String(corpo.metodo ?? ""));
        fd.set("dia", String(corpo.dia ?? ""));
        fd.set("nota", String(corpo.nota ?? ""));
        if (conta) fd.set("contaDeDestino", conta);
        if (ficheiro) fd.set("file", await prepararComprovativo(ficheiro));
        res = await fetch("/api/admin/pagamentos/a-receber-dos-profissionais", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });
      } else {
        res = await fetch("/api/admin/pagamentos/a-receber-dos-profissionais", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ negociacaoId: t.negociacaoId, ...corpo }),
        });
      }
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErro(j.error ?? (res.status === 413 ? GRANDE_DEMAIS_PARA_ENVIAR : "Não foi possível gravar."));
        return;
      }
      if (j.aviso) setErro(j.aviso);
      setAMarcar(null);
      setADesfazer(null);
      setAAssumir(false);
      setMotivoDoIva("");
      setNota("");
      setMotivo("");
      setConta("");
      setFicheiro(null);
      await onMudou();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(false);
    }
  }

  const botao =
    "rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500 hover:text-white disabled:opacity-50";

  return (
    <li className="py-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-slate-200">
          <span className="font-semibold text-white">{t.pedidoId != null ? `#${t.pedidoId}` : `negociação ${t.negociacaoId}`}</span>
          {t.cliente ? ` · ${t.cliente}` : ""}
          {t.rotulo ? ` · ${t.rotulo}` : ""}
          {t.nasceuEm ? ` · ${dataCurta(t.nasceuEm)}` : ""}
        </p>
        <p className={`text-[11px] font-semibold uppercase tracking-wide ${COR_DO_ESTADO[t.estado]}`}>
          {NOME_DO_ESTADO[t.estado]}
          {t.porPagar > 0 ? ` · faltam ${euros(t.porPagar)}` : ""}
        </p>
      </div>

      {t.valorEmAtraso && (
        <p
          className={`mt-1 text-[12px] ${t.valorEmAtraso.estado === "stand_by" ? "font-semibold text-red-300" : t.valorEmAtraso.estado === "pago" ? "text-emerald-300" : "text-amber-200"}`}
        >
          {t.trabalhoClyonEmMao ? "Trabalho CLYON pago ao profissional" : "Modelo de 15/11"} · {t.valorEmAtraso.frase}
          {t.valorEmAtraso.referencia?.referencia
            ? ` · Multibanco: entidade ${t.valorEmAtraso.referencia.entidade ?? "—"}, referência ${t.valorEmAtraso.referencia.referencia}`
            : t.valorEmAtraso.estado !== "pago"
              ? " · sem referência viva"
              : ""}
        </p>
      )}

      <ul className="mt-1 space-y-0.5">
        {t.partes.map((x) => (
          <li key={x.parte} className="flex flex-wrap items-center gap-x-2 text-[13px] tabular-nums">
            <span className={x.paga ? "text-emerald-300" : "text-amber-300"}>
              {x.parte === "iva" ? "IVA" : "Taxa da plataforma"} {euros(x.valor)} · {estadoDaParteEmPalavras(x)}
            </span>
            {x.paga && (x.marcadoPor || x.nota) && (
              <span className="text-[11px] text-slate-500">
                {x.marcadoPor ? `por ${x.marcadoPor}` : ""}
                {x.nota ? `${x.marcadoPor ? " · " : ""}${x.nota}` : ""}
              </span>
            )}
            {eAdministrador && x.paga && x.desfazivel && aDesfazer !== x.parte && (
              <button onClick={() => setADesfazer(x.parte)} className="text-[11px] text-slate-400 underline hover:text-white">
                Desfazer
              </button>
            )}
          </li>
        ))}
      </ul>

      {/* d188: a CLYON assumiu o IVA da taxa — o parceiro passa só a taxa. */}
      {t.ivaDaTaxa?.assumido != null && t.ivaDaTaxa.assumido > 0 && (
        <p className="mt-0.5 text-[12px] text-slate-400">
          IVA da taxa {euros(t.ivaDaTaxa.assumido)} · assumido pela CLYON (vai ao Estado; custo da CLYON nas Finanças)
        </p>
      )}

      {/* De onde veio cada parte paga, e a prova (d66). Quem tem os Pagamentos junta o comprovativo. */}
      {(t.registos ?? []).length > 0 && (
        <div className="mt-1.5">
          <ListaDosRegistos
            registos={t.registos}
            juntar={(r) => <JuntarComprovativo alvo={r.alvo} alvoId={r.alvoId} onJunto={() => void onMudou()} />}
            conferir={eAdministrador ? (r) => <BotaoConferidoNoExtrato r={r} onFeito={() => void onMudou()} /> : undefined}
          />
        </div>
      )}

      {/* d89: a referência para o profissional pagar já — só o administrador, só nos Trabalhos CLYON pagos ao profissional. */}
      {/* d160: e quando o valor em atraso ficou sem referência viva do valor certo (o valor mudou depois de gerada). */}
      {eAdministrador &&
        t.porPagar > 0 &&
        (t.trabalhoClyonEmMao || (t.valorEmAtraso != null && !t.valorEmAtraso.referencia?.referencia)) && (
        <GerarReferenciaDaDivida negociacaoId={t.negociacaoId} token={token} onMudou={onMudou} />
      )}

      {eAdministrador && pendentes.length > 0 && !aMarcar && (
        <div className="mt-2 flex flex-wrap gap-2">
          {pendentes.some((x) => x.parte === "iva") && (
            <button className={botao} onClick={() => setAMarcar(["iva"])}>
              Marcar IVA pago
            </button>
          )}
          {pendentes.some((x) => x.parte === "taxa") && (
            <button className={botao} onClick={() => setAMarcar(["taxa"])}>
              Marcar taxa paga
            </button>
          )}
          {pendentes.length > 1 && (
            <button className={botao} onClick={() => setAMarcar(pendentes.map((x) => x.parte))}>
              Marcar tudo pago
            </button>
          )}
        </div>
      )}

      {aMarcar && (
        <div className="mt-2 rounded-lg border border-slate-700 bg-slate-950/60 p-2.5">
          <p className="text-xs font-semibold text-slate-200">
            {aMarcar.length > 1 ? "O IVA e a taxa da plataforma" : aMarcar[0] === "iva" ? "O IVA" : "A taxa da plataforma"}{" "}
            ({euros(t.partes.filter((x) => aMarcar.includes(x.parte)).reduce((s, x) => s + x.valor, 0))}) — como e quando pagou?
          </p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              value={metodo}
              onChange={(e) => setMetodo(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
              aria-label="Método"
            >
              {METODOS_DO_PROFISSIONAL.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.rotulo}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={dia}
              max={diaEmLisboa(new Date())}
              onChange={(e) => setDia(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
              aria-label="Dia em que pagou"
            />
            <input
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              maxLength={255}
              placeholder="Nota (opcional)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
            />
          </div>
          <CamposDaProva
            metodo={metodo}
            contas={contas}
            conta={conta}
            onConta={setConta}
            ficheiro={ficheiro}
            onFicheiro={setFicheiro}
            obrigatorio={!eAdministrador}
          />
          <div className="mt-2 flex gap-2">
            <button
              disabled={ocupado || !provaCompleta(metodo, conta, ficheiro, !eAdministrador)}
              onClick={() => void enviar({ accao: "marcar", partes: aMarcar, metodo, dia, nota })}
              className="flex items-center gap-1.5 rounded-lg bg-acao px-3 py-1.5 text-xs font-semibold text-white hover:bg-acao-hover disabled:opacity-50"
            >
              {ocupado && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
              Confirmar
            </button>
            <button onClick={() => setAMarcar(null)} className={botao}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {aDesfazer && (
        <div className="mt-2 rounded-lg border border-rose-900/60 bg-rose-950/20 p-2.5">
          <p className="text-xs font-semibold text-rose-200">
            Desfazer a marca {aDesfazer === "iva" ? "do IVA" : "da taxa da plataforma"}? Volta a pendente, e fica no
            histórico do pedido e do profissional.
          </p>
          <input
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={200}
            placeholder="Motivo"
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
          />
          <div className="mt-2 flex gap-2">
            <button
              disabled={ocupado || motivo.trim().length < 3}
              onClick={() => void enviar({ accao: "desfazer", parte: aDesfazer, motivo })}
              className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              {ocupado && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
              Desfazer
            </button>
            <button onClick={() => setADesfazer(null)} className={botao}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {erro && <p className="mt-1.5 text-xs text-rose-300">{erro}</p>}

      {/* d183: corrigir o valor do trabalho aqui mesmo (o IVA e a taxa refazem-se), sem ir a «Pagos em mão». */}
      {eAdministrador && corrigir?.(t.negociacaoId)}

      {/* d188: ao lado de «Corrigir valor» — só o administrador, só no modelo de 15/11 e com o IVA por pagar. */}
      {eAdministrador && t.ivaDaTaxa?.podeAssumir === true && !aAssumir && (
        <div className="mt-2">
          <button className={botao} onClick={() => setAAssumir(true)}>
            A CLYON assume o IVA da taxa
          </button>
        </div>
      )}
      {eAdministrador && aAssumir && (
        <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-950/20 p-2.5">
          <p className="text-xs font-semibold text-amber-100">
            A CLYON fica com o IVA da taxa ({euros(t.partes.find((x) => x.parte === "iva")?.valor ?? 0)}) por sua conta? O parceiro
            passa a dever só a taxa ({euros(t.partes.find((x) => x.parte === "taxa")?.valor ?? 0)}) — na carteira dele, aqui, nas
            Carteiras e na referência. O IVA continua a ser entregue ao Estado: conta como custo da CLYON nas Finanças. Fica no
            histórico do pedido.
          </p>
          <input
            value={motivoDoIva}
            onChange={(e) => setMotivoDoIva(e.target.value)}
            maxLength={300}
            placeholder="Motivo (obrigatório)"
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
          />
          <div className="mt-2 flex gap-2">
            <button
              disabled={ocupado || motivoDoIva.trim().length < MOTIVO_MINIMO_DO_IVA_ASSUMIDO}
              onClick={() => void enviar({ accao: "assumir_iva_da_taxa", motivo: motivoDoIva })}
              className="flex items-center gap-1.5 rounded-lg bg-acao px-3 py-1.5 text-xs font-semibold text-white hover:bg-acao-hover disabled:opacity-50"
            >
              {ocupado && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
              Confirmar
            </button>
            <button onClick={() => setAAssumir(false)} className={botao}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
