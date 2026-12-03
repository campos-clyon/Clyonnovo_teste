"use client";

import { useCallback, useEffect, useState } from "react";
import { useAutoRefresh } from "@/components/admin/useAutoRefresh";
import { AlertTriangle, Check, Copy, Inbox, Loader2, Pencil, Save, Send, Trash2, Truck } from "lucide-react";
import { fraseDoDuplicado, possiveisDuplicados } from "@/lib/candidaturas-duplicadas";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { CATEGORIAS_DOS_PROFISSIONAIS, nomeDaCategoria } from "@/lib/service-categories";
import { etiquetaDoVeiculo } from "@/lib/convite-profissional";
import EscolhaDasViaturas from "@/components/EscolhaDasViaturas";
import TelefoneComWhatsApp from "@/components/admin/TelefoneComWhatsApp";
import { lerOrigemDaCandidatura, type OrigemDaCandidatura } from "@/lib/origem-da-candidatura";
import VisorDeFotos from "@/components/VisorDeFotos";
import { Miniatura } from "@/components/Anexo";
import { linhaDoParceiroForaDaZona, type ParceiroForaDaZona } from "@/lib/parceiro-fora-da-zona";
import {
  ROTULOS_DA_NECESSIDADE,
  necessidadeNaCandidatura,
  type LinhaDaCobertura,
  type NecessidadeDoConcelho,
} from "@/lib/cobertura-por-concelho";
import {
  nomesDasViaturas,
  viaturaEquivalenteAoTipo,
  viaturasDeclaradas,
  viaturasGravadas,
  type ChaveDoParceiro,
} from "@/lib/viaturas";

/*
 * O QUE CADA CANDIDATURA MOSTRA EM DESTAQUE — d172 (CEO e dono, 30-11-2026):
 * o concelho e se lá precisamos de mais parceiros (a cor da linha do quadro
 * «Cobertura por concelho» — `necessidadeNaCandidatura`, a mesma conta), e a
 * viatura nas medidas novas (`viaturas.ts`), com o que ele declarou ao lado
 * quando é uma equivalência das faixas antigas.
 */
const COR_DA_NECESSIDADE: Record<NecessidadeDoConcelho, string> = {
  precisa: "text-red-300",
  ha_lugar: "text-amber-300",
  bem_coberto: "text-slate-400",
};

/**
 * QUEM SE CANDIDATOU PELO SITE.
 *
 * O botão "Tornar-me parceiro" abria o WhatsApp, e quem carregava caía numa
 * caixa de mensagens entre dezenas de clientes — sem nome, sem zona, sem os
 * serviços que faz. Agora preenche um formulário e a candidatura aparece
 * aqui.
 *
 * APROVAR CRIA A CONTA. Mandava um convite para um segundo formulário, onde
 * metade dos campos era a repetição do que ele acabara de escrever — «porque é
 * que pede para enviar convite, se ele já preencheu tudo?», perguntou o dono a
 * 11-09-2026, com razão. Agora aprovar cria o profissional com o que ele disse
 * e manda-lhe o link para definir a palavra-passe.
 *
 * SÃO DUAS DECISÕES, E ESTÃO SEPARADAS DE PROPÓSITO. Aprovar aqui é dizer
 * «este existe e é quem diz ser»: abre-lhe o painel, onde o cartão do perfil
 * por completar lhe pede o NIF, a morada fiscal e o IBAN. Pô-lo a receber
 * pedidos é a outra, e continua a ser tomada no ecrã dos profissionais, com a
 * ficha dele à frente.
 */

type Candidatura = {
  id: number;
  nome: string;
  email: string;
  telefone: string | null;
  cidade: string | null;
  tipoVeiculo: string | null;
  /** As viaturas da lista única (d36), em texto; null nas de antes. */
  viaturas?: string | null;
  servicos: string[];
  mensagem: string | null;
  estado: "nova" | "aprovada" | "convidada" | "recusada";
  /** De onde veio quem a enviou (31-10-2026). Null nas de antes. */
  origem?: OrigemDaCandidatura | null;
  /** As fotografias da carrinha (04-11-2026, d17). Vazia nas de antes. */
  fotografiasDoVeiculo?: string[];
  /** d15 (27-11-2026): a cidade fica acima do limite da zona (o das Configs). Nulo se não. */
  foraDaZona?: ParceiroForaDaZona | null;
  criadoEm: string;
  tratadoEm: string | null;
  tratadoPor: string | null;
};


/** O que está a ser corrigido, antes de ir para a base. */
type Rascunho = {
  nome: string;
  email: string;
  telefone: string;
  cidade: string;
  viaturas: ChaveDoParceiro[];
  servicos: string[];
  mensagem: string;
};

const CAMPO =
  "w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500";

function quando(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", year: "numeric" });
}

export default function AdminCandidaturasPanel({
  onPorTratar,
  visivel = true,
}: {
  /** Quantas estão por tratar — para o número no separador. */
  onPorTratar?: (n: number) => void;
  /** O separador está aberto? A cobertura (a conta pesada) só se lê a primeira vez que estiver. */
  visivel?: boolean;
} = {}) {
  const { token, ready } = useAdminAuth();
  const [candidaturas, setCandidaturas] = useState<Candidatura[]>([]);
  /** As linhas do quadro da cobertura, para a necessidade de cada concelho (d172). */
  const [cobertura, setCobertura] = useState<LinhaDaCobertura[] | null>(null);
  useEffect(() => {
    if (!visivel || !ready || !token || cobertura) return;
    let cancelado = false;
    void fetch("/api/admin/profissionais/cobertura", { headers: { Authorization: `Bearer ${token}` } })
      .then(async (r) => (r.ok ? ((await r.json()) as { linhas?: LinhaDaCobertura[] }) : null))
      .then((d) => {
        if (!cancelado && d?.linhas) setCobertura(d.linhas);
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [visivel, ready, token, cobertura]);
  /* Já se perguntou à base? Antes disso, «ninguém se candidatou» seria mentira. */
  const [lido, setLido] = useState(false);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [linkEmClaro, setLinkEmClaro] = useState("");
  const [verTratadas, setVerTratadas] = useState(false);
  /*
   * A CANDIDATURA QUE ESTÁ A SER CORRIGIDA, e o rascunho dela.
   *
   * "Eu tenho que ter o poder de editar antes de aprovar." — 19-09-2026.
   *
   * Uma de cada vez: abrir duas ao mesmo tempo num ecrã que se actualiza
   * sozinho é como se perde o que se estava a escrever.
   */
  const [aEditar, setAEditar] = useState<number | null>(null);
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [aGuardar, setAGuardar] = useState(false);
  /* As fotografias da carrinha abertas em grande, e a que se tocou. */
  const [aVer, setAVer] = useState<{ lista: string[]; i: number } | null>(null);

  const carregar = useCallback(async (silencioso = false) => {
    if (!token) return;
    try {
      const res = await fetch("/api/admin/candidaturas", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const dados = await res.json();
      if (res.ok) {
        setCandidaturas(dados.candidaturas ?? []);
        setLido(true);
      }
    } catch {
      /* uma falha de rede aqui não pode partir o painel dos convites */
    }
  }, [token]);

  useEffect(() => {
    if (ready) void carregar();
  }, [ready, carregar]);

  /*
   * NOVIDADES SEM F5 — 16-09-2026.
   *
   * "sempre que quero ver as novidades tenho que ficar atualizando tudo, mas
   * isso não devia acontecer (…) como no WhatsApp, quando alguém envia
   * mensagem." Catorze dos dezasseis painéis deste backoffice não tinham
   * ciclo nenhum.
   *
   * Silencioso de propósito: não mexe no estado de carregamento, não grita
   * erros de rede, pára com o separador escondido e volta a buscar assim que
   * ele reaparece.
   */
  /*
   * O CICLO PÁRA ENQUANTO ELE ESCREVE.
   *
   * Sem isto, a lista renovava-se de trinta em trinta segundos por baixo de
   * uma correcção a meio — e o nome que ele estava a arranjar voltava ao que
   * estava.
   */
  useAutoRefresh(() => carregar(true), {
    enabled: ready && Boolean(token),
    paused: aEditar !== null,
  });

  /** Abrir a correcção com o que lá está — e não com campos vazios. */
  function abrirEdicao(c: Candidatura) {
    setErro("");
    setAviso("");
    setAEditar(c.id);
    setRascunho({
      nome: c.nome,
      email: c.email,
      telefone: c.telefone ?? "",
      cidade: c.cidade ?? "",
      viaturas: viaturasDeclaradas(c.viaturas, c.tipoVeiculo),
      servicos: [...c.servicos],
      mensagem: c.mensagem ?? "",
    });
  }

  function fecharEdicao() {
    setAEditar(null);
    setRascunho(null);
  }

  async function guardarEdicao(id: number) {
    if (!token || !rascunho) return;
    setAGuardar(true);
    setErro("");
    try {
      const res = await fetch("/api/admin/candidaturas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        // As viaturas só vão quando há alguma (d36): sem elas, ficam como estão.
        body: JSON.stringify({
          id,
          ...rascunho,
          viaturas: rascunho.viaturas.length > 0 ? rascunho.viaturas : undefined,
        }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível guardar.");
        return;
      }
      fecharEdicao();
      await carregar();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAGuardar(false);
    }
  }

  async function agir(id: number, accao: "aprovar" | "excluir") {
    if (!token) return;
    setOcupado(id);
    setErro("");
    setAviso("");
    setLinkEmClaro("");
    try {
      const res = await fetch("/api/admin/candidaturas", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, accao }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível.");
        return;
      }
      setAviso(dados.feito ?? "feito");
      // Sem email, o link vai para a mão de quem está aqui — é o que permite
      // mandá-lo por WhatsApp em vez de perder a candidatura.
      if (typeof dados.link === "string") setLinkEmClaro(dados.link);
      await carregar();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }

  /*
   * `convidada` NÃO É TRATADA — e era assim que estas pessoas se perdiam.
   *
   * É o estado antigo, de quando aprovar mandava um convite para um segundo
   * formulário. Quem nunca usou esse convite ficou sem conta nenhuma: o
   * candidato escreveu tudo, recebeu um link, não lhe tocou, e do lado de cá
   * a linha mostrava um visto verde e não tinha botão nenhum. Parecia
   * despachada e estava parada — quatro pessoas à espera sem ninguém a ver.
   *
   * Fica por tratar até alguém lhe criar a conta ou a recusar. Aprovar é
   * seguro mesmo que ele tenha entretanto usado o convite: a rota vê que já
   * é profissional e arruma a candidatura sem criar nada.
   */
  const porTratar = candidaturas.filter((c) => c.estado === "nova" || c.estado === "convidada");
  const tratadas = candidaturas.filter((c) => c.estado === "aprovada" || c.estado === "recusada");
  const aMostrar = verTratadas ? tratadas : porTratar;
  // d206: a mesma empresa com dois emails — o aviso no cartão de cada uma.
  const duplicados = possiveisDuplicados(candidaturas);

  /*
   * O NÚMERO SOBE PARA O SEPARADOR — 01-10-2026.
   *
   * As candidaturas deixaram de estar por cima de tudo e passaram a ter o seu
   * separador. Um separador fechado esconde a fila, e uma fila escondida não se
   * esvazia: o número das que estão por tratar fica à vista no separador, que
   * é o que faz alguém lá ir.
   */
  const quantasPorTratar = porTratar.length;
  useEffect(() => {
    onPorTratar?.(quantasPorTratar);
  }, [quantasPorTratar, onPorTratar]);

  /*
   * Sem candidaturas nenhumas. Antes não se desenhava nada — o bloco vivia por
   * cima do resto da página, e um painel vazio ali era ruído. Agora tem um
   * separador só para si, e um separador em branco parece avariado.
   */
  if (candidaturas.length === 0) {
    if (!lido) return null;
    return (
      <p className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-6 text-center text-sm text-slate-400">
        Ainda ninguém se candidatou pelo formulário do site (/quero-ser-parceiro).
      </p>
    );
  }

  return (
    <section className="mb-4 rounded-2xl border border-cyan-500/30 bg-[#06B6D4]/[0.04] p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Inbox className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          Candidaturas pelo site
          {porTratar.length > 0 && (
            <span className="rounded-full bg-[#06B6D4]/20 px-2 py-0.5 text-xs font-bold text-cyan-200">
              {porTratar.length}
            </span>
          )}
        </h3>
        {tratadas.length > 0 && (
          <button
            onClick={() => setVerTratadas((v) => !v)}
            className="rounded-lg border border-slate-600 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
          >
            {verTratadas ? `Ver por tratar (${porTratar.length})` : `Ver tratadas (${tratadas.length})`}
          </button>
        )}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">
        Vieram do formulário em /quero-ser-parceiro. Aprovar cria já a conta com o que ele
        escreveu e manda-lhe a ligação para definir a palavra-passe — sem segundo formulário.
        Abre-lhe o painel; não o põe a receber pedidos: isso é a aprovação em Profissionais,
        depois de ele preencher o NIF, a morada fiscal e o IBAN.
      </p>

      {erro && (
        <p className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {erro}
        </p>
      )}
      {aviso && (
        <p className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          {aviso}
        </p>
      )}
      {linkEmClaro && (
        <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
          <p className="text-xs font-semibold text-amber-200">
            O email não saiu. Envie esta ligação à pessoa por outro meio.
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="flex-1 overflow-x-auto whitespace-nowrap rounded bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-300">
              {linkEmClaro}
            </code>
            <button
              onClick={() => navigator.clipboard?.writeText(linkEmClaro)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-600 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              copiar
            </button>
          </div>
        </div>
      )}

      {aMostrar.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Nenhuma por tratar.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {aMostrar.map((c) => (
            <li
              key={c.id}
              className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3"
            >
              {aEditar === c.id && rascunho ? (
                /*
                  CORRIGIR ANTES DE APROVAR.

                  "Eu tenho que ter o poder de editar antes de aprovar."
                  — 19-09-2026, a olhar para «estofos kid lda» em minúsculas e
                  para «também temos equipas para remodeklação em geral».

                  Aprovar cria a conta com exactamente o que está aqui: o nome
                  vai para o perfil público, o email é por onde ele entra e
                  recebe o link da palavra-passe, o telefone é por onde o
                  cliente lhe liga. Corrigir depois obrigava a aprovar primeiro
                  — com o email já enviado e o nome errado já gravado.
                */
                <div className="space-y-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Nome
                      </span>
                      <input
                        value={rascunho.nome}
                        onChange={(e) => setRascunho({ ...rascunho, nome: e.target.value })}
                        className={CAMPO}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Email — é para aqui que vai a ligação
                      </span>
                      <input
                        value={rascunho.email}
                        onChange={(e) => setRascunho({ ...rascunho, email: e.target.value })}
                        className={CAMPO}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Telefone
                      </span>
                      <input
                        value={rascunho.telefone}
                        onChange={(e) => setRascunho({ ...rascunho, telefone: e.target.value })}
                        className={CAMPO}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Cidade — é daqui que sai a base dele
                      </span>
                      <input
                        value={rascunho.cidade}
                        onChange={(e) => setRascunho({ ...rascunho, cidade: e.target.value })}
                        className={CAMPO}
                      />
                    </label>
                  </div>

                  <EscolhaDasViaturas
                    compacta
                    valor={rascunho.viaturas}
                    aoMudar={(v) => setRascunho({ ...rascunho, viaturas: v })}
                  />

                  <div>
                    <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Serviços que faz
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {/* A lista única das categorias (29-10-2026). */}
                      {CATEGORIAS_DOS_PROFISSIONAIS.map((s) => {
                        const marcado = rascunho.servicos.includes(s.id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() =>
                              setRascunho({
                                ...rascunho,
                                servicos: marcado
                                  ? rascunho.servicos.filter((x) => x !== s.id)
                                  : [...rascunho.servicos, s.id],
                              })
                            }
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                              marcado
                                ? "border-cyan-500/50 bg-[#06B6D4]/15 text-cyan-300"
                                : "border-slate-700 text-slate-400 hover:bg-slate-800"
                            }`}
                          >
                            {s.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      O que ele escreveu
                    </span>
                    <textarea
                      value={rascunho.mensagem}
                      onChange={(e) => setRascunho({ ...rascunho, mensagem: e.target.value })}
                      rows={3}
                      className={`${CAMPO} resize-y`}
                    />
                  </label>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => void guardarEdicao(c.id)}
                      disabled={aGuardar}
                      className="flex items-center gap-1.5 rounded-lg bg-acao px-3 py-2 text-xs font-semibold text-white hover:bg-acao-hover disabled:opacity-50"
                    >
                      {aGuardar ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Guardar
                    </button>
                    <button
                      onClick={fecharEdicao}
                      disabled={aGuardar}
                      className="rounded-lg border border-slate-600 px-3 py-2 text-xs text-slate-400 hover:bg-slate-800 disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <p className="self-center text-[11px] text-slate-500">
                      Guardar não aprova nada — só corrige o que fica gravado.
                    </p>
                  </div>
                </div>
              ) : (
              /* d206: no telefone os botões passam para baixo e quebram linha — antes
                 saíam do cartão e o terceiro ficava cortado. */
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-64">
                  <p className="break-words text-sm font-semibold text-white">{c.nome}</p>
                  {(duplicados.get(c.id) ?? []).map((d) => (
                    <p
                      key={d.id}
                      className="mt-1 flex items-start gap-1.5 rounded-md bg-amber-500/15 px-2 py-1 text-xs font-semibold text-amber-300"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fraseDoDuplicado(d)}
                    </p>
                  ))}
                  <DestaqueDaCandidatura cidade={c.cidade} tipoVeiculo={c.tipoVeiculo} viaturas={c.viaturas ?? null} cobertura={cobertura} />
                  {c.foraDaZona && (
                    <p className="mt-1 inline-block rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300">
                      ⚠ {linhaDoParceiroForaDaZona(c.foraDaZona)}
                    </p>
                  )}
                  <p className="mt-0.5 text-xs text-slate-400 [overflow-wrap:anywhere]">
                    {c.email}
                    {/* Abre o WhatsApp de quem se candidatou (21-10-2026). */}
                    {c.telefone && (
                      <>
                        {" · "}
                        <TelefoneComWhatsApp telefone={c.telefone} className="text-cyan-300" />
                      </>
                    )}
                  </p>
                  {c.servicos.length > 0 && (
                    <p className="mt-1 text-xs text-cyan-300">
                      {c.servicos.map(nomeDaCategoria).join(" · ")}
                    </p>
                  )}
                  {c.mensagem && (
                    <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-300">
                      {c.mensagem}
                    </p>
                  )}
                  {/*
                    A CARRINHA DELE — 04-11-2026 (d17). Em miniatura, e em
                    grande ao carregar. Só para a equipa: o cliente e o perfil
                    público não as vêem.
                  */}
                  {(c.fotografiasDoVeiculo ?? []).length > 0 ? (
                    <div className="mt-2">
                      <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        Fotografias da carrinha
                      </p>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {(c.fotografiasDoVeiculo ?? []).map((url, i) => (
                          <button
                            key={url}
                            type="button"
                            onClick={() => setAVer({ lista: c.fotografiasDoVeiculo ?? [], i })}
                            aria-label={`Ver a fotografia ${i + 1} da carrinha`}
                          >
                            <Miniatura
                              url={url}
                              className="h-16 w-24 ring-1 ring-slate-700 transition hover:ring-cyan-500"
                              tamanho="96px"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Sem fotografias da carrinha (candidatura de antes de 04/11).
                    </p>
                  )}
                  {/*
                    DE ONDE VEIO — 31-10-2026 (d6 de 28-10). O canal, a campanha
                    e a página de onde veio, com o código como o do WhatsApp.
                    As candidaturas de antes não a têm.
                  */}
                  <p className="mt-1 text-[11px] text-slate-400">
                    Origem: {lerOrigemDaCandidatura(c.origem ?? null) ?? "não registada (candidatura de antes de 31/10)"}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {quando(c.criadoEm)}
                    {c.estado !== "nova" &&
                      ` · ${
                        c.estado === "aprovada"
                          ? "aprovada"
                          : /*
                             * Linhas anteriores a 11-09-2026, de quando aprovar
                             * mandava um convite para o formulário longo. Diz-se
                             * o que ISSO SIGNIFICA hoje — «convidada» sozinho
                             * lia-se como despachada, e a pessoa não tem conta
                             * nenhuma.
                             */
                            c.estado === "convidada"
                            ? "convite antigo por usar — ainda sem conta"
                            : "recusada"
                      }${c.tratadoPor ? ` por ${c.tratadoPor}` : ""}`}
                  </p>
                </div>

                {(c.estado === "nova" || c.estado === "convidada") && (
                  <div className="flex max-w-full flex-wrap gap-2">
                    {/*
                      EDITAR ANTES DE APROVAR — e antes do botão que aprova.

                      À esquerda do «Aprovar» de propósito: a ordem dos botões
                      é a ordem do trabalho. Primeiro confere-se e corrige-se,
                      depois é que se cria a conta e sai o email.
                    */}
                    <button
                      onClick={() => abrirEdicao(c)}
                      disabled={ocupado === c.id}
                      className="flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Editar
                    </button>
                    <button
                      /* Confirmação: isto cria uma conta e manda um email a uma
                         pessoa. Enquanto era só um convite, um toque a mais
                         custava um convite a mais; agora custa um profissional
                         na base. */
                      onClick={() => {
                        if (
                          window.confirm(
                            `Criar a conta de ${c.nome} e enviar-lhe a ligação da palavra-passe?\n\n` +
                              "Fica em pendente: abre o painel, não recebe pedidos.",
                          )
                        ) {
                          void agir(c.id, "aprovar");
                        }
                      }}
                      disabled={ocupado === c.id}
                      className="flex items-center gap-1.5 rounded-lg bg-acao px-3 py-2 text-xs font-semibold text-white hover:bg-acao-hover disabled:opacity-50"
                    >
                      {ocupado === c.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {c.estado === "convidada" ? "Criar a conta agora" : "Aprovar e dar acesso"}
                    </button>
                    <button
                      onClick={() => {
                        /*
                          EXCLUIR — d206 (03-12-2026). Era «Arrumar», que só a
                          marcava como recusada. Agora apaga a candidatura e as
                          fotografias; a rota recusa se já houver conta.
                        */
                        if (window.confirm(`Excluir a candidatura de ${c.nome}? Não lhe é enviado nada e não se pode desfazer.`)) {
                          void agir(c.id, "excluir");
                        }
                      }}
                      disabled={ocupado === c.id}
                      className="flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Excluir
                    </button>
                  </div>
                )}
                {c.estado === "aprovada" && (
                  <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                )}
              </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {aVer && (
        <VisorDeFotos fotos={aVer.lista} indiceInicial={aVer.i} onFechar={() => setAVer(null)} />
      )}
    </section>
  );
}

/**
 * A LINHA EM DESTAQUE DE CADA CANDIDATURA — d172. «Setúbal: precisa» a
 * vermelho, «Almada: bem coberto» a cinzento (a cor do quadro da cobertura),
 * e a viatura nas medidas novas, com a faixa antiga que ele escolheu ao lado.
 */
function DestaqueDaCandidatura({
  cidade,
  tipoVeiculo,
  viaturas,
  cobertura,
}: {
  cidade: string | null;
  tipoVeiculo: string | null;
  /** As viaturas da lista única (d36); sem elas, a equivalência do tipo antigo. */
  viaturas: string | null;
  cobertura: LinhaDaCobertura[] | null;
}) {
  const necessidade = cobertura ? necessidadeNaCandidatura(cidade, cobertura) : null;
  const declaradas = viaturasGravadas(viaturas);
  const viatura = viaturaEquivalenteAoTipo(tipoVeiculo);
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {necessidade ? (
        <span className={`font-semibold ${COR_DA_NECESSIDADE[necessidade.necessidade]}`}>
          {necessidade.concelho}: {ROTULOS_DA_NECESSIDADE[necessidade.necessidade]}
        </span>
      ) : (
        <span className="text-slate-300">
          {cidade || "Sem cidade"}
          <span className="text-xs text-slate-500">
            {cobertura ? " · fora dos concelhos medidos" : " · a ver a cobertura…"}
          </span>
        </span>
      )}
      {necessidade && cidade && <span className="text-xs text-slate-500">{cidade}</span>}
      <span className="flex items-center gap-1.5 text-slate-200">
        <Truck className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        {declaradas.length > 0
          ? nomesDasViaturas(declaradas)
          : viatura
            ? `${viatura.nome}, ${viatura.m3}`
            : tipoVeiculo
              ? etiquetaDoVeiculo(tipoVeiculo)
              : "Viatura: não disse"}
        {declaradas.length === 0 && viatura && tipoVeiculo && (
          <span className="text-xs text-amber-300" title="A candidatura tem as faixas antigas; esta é a viatura mais próxima">
            equivalente a «{etiquetaDoVeiculo(tipoVeiculo)}»
          </span>
        )}
      </span>
    </p>
  );
}
