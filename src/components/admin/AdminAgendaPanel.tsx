"use client";


import { diaNDeM } from "@/lib/varios-dias";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAutoRefresh } from "@/components/admin/useAutoRefresh";
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CalendarX2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Sun,
  User,
  MessageCircle,
} from "lucide-react";
import type { ComponentType } from "react";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { useProcuraDoBackoffice } from "@/components/admin/NoutrosSitios";
import { combinaComABusca } from "@/lib/procurar-pedido";
import FichaDaAgenda, {
  gravarDiaNoBackoffice,
  gravarDuracaoNoBackoffice,
  type TrabalhoDaAgenda,
} from "./FichaDaAgenda";
import {
  BarraDaAgenda,
  GrelhaDeAgenda,
  useAgora,
  useVistaDaAgenda,
  type EventoDaAgenda,
} from "@/components/GrelhaDeAgenda";
import {
  corDaPessoa,
  diaPorExtenso,
  duracaoPorExtenso,
  horaCurta,
  periodoDaVista,
  proximoDepois,
} from "@/lib/agenda-em-grelha";
import RegistarPedido from "./RegistarPedido";
import { diaEmLisboa, doRelogioDeLisboa, noRelogioDeLisboa } from "@/lib/hora-de-lisboa";
import {
  ETIQUETA,
  CORES,
  PESO_NA_AGENDA,
  naAgenda,
  quandoPorExtenso,
  type EstadoNaAgenda,
} from "@/lib/agenda-dos-trabalhos";
import TelefoneComWhatsApp from "@/components/admin/TelefoneComWhatsApp";
import { choquesDoProfissional, textoDosChoques, type Marcacao } from "@/lib/choques-de-agenda";
import { doMaisAntigo } from "@/lib/trabalho-sem-dia";
import { marcasDeSobreposicao } from "@/lib/trabalhos-sobrepostos";

import { NOMES_DOS_SERVICOS } from "@/lib/service-categories";
/**
 * A AGENDA — o que está marcado, e o que já passou do dia.
 *
 * "Quero uma agenda para o admin acompanhar as datas e horários dos trabalhos,
 * para saber se os trabalhos estão no horário ou não."
 *
 * A mesa das negociações responde «quem está à espera de quem». Esta responde
 * QUANDO — e é uma pergunta diferente, que se faz noutra altura do dia.
 *
 * A LISTA ESTÁ DIVIDIDA POR URGÊNCIA, e não por data. Era uma fila só, já
 * ordenada por urgência, mas uma fila de oito linhas onde a etiqueta de cada
 * uma é a única coisa que separa «passou do dia» de «é daqui a três semanas»
 * lê-se como se estivesse tudo junto — "está tudo junto", foi o que ele
 * disse. Agora cada estado é um bloco com título, contagem e o que fazer com
 * ele: atrasados, hoje, sem data, por vir, feitos. A ordem é a mesma de
 * sempre — por quem precisa de um telefonema mais depressa.
 */

/*
 * O tipo é O DA FICHA, e não uma cópia.
 *
 * A linha da lista e a ficha que ela abre são o mesmo trabalho: manter dois
 * tipos paralelos garantia que a coluna seguinte entrava num e não no outro,
 * e a ficha abria sem ela sem ninguém dar por isso.
 */
type Trabalho = TrabalhoDaAgenda;

/* d64: o id de um bloco que não é o dia 1 — negativo, para não chocar com as negociações. */
const idDoDia = (negociacaoId: number, k: number) => -(negociacaoId * 100 + k);
function deQueDia(id: number): { negociacaoId: number; k: number } {
  return id < 0 ? { negociacaoId: Math.floor(-id / 100), k: -id % 100 } : { negociacaoId: id, k: 0 };
}

/**
 * Um trabalho com o dia que acabou de ser marcado e ainda não voltou da base.
 *
 * Recalcula-se com a `naAgenda`, a mesma função que a rota usa para os
 * mandar: o que se vê no clique é o que a base vai dizer. Um FEITO continua
 * feito — a data dele é a do que aconteceu, e a rota nem a deixa mudar.
 */
function comDiaPorGravar(t: Trabalho, combinada: string | null, agora: Date): Trabalho {
  const a = naAgenda({ dataCombinada: combinada, dataAgendada: t.dataDoCliente }, agora);
  const feito = t.estado === "feito";
  // Um feito com a data gravada (d36) fica no dia em que foi feito.
  const ficaNoFeito = feito && t.origem === "feito";
  return {
    ...t,
    dataCombinada: combinada,
    quando: ficaNoFeito ? t.quando : a.quando ? a.quando.toISOString() : null,
    origem: ficaNoFeito ? "feito" : a.origem,
    estado: feito ? "feito" : a.estado,
    diasDeAtraso: feito ? 0 : a.diasDeAtraso,
    horaJaPassou: feito ? false : a.horaJaPassou,
    // d138: com o dia acabado de marcar, deixa de estar «sem data».
    semDia: combinada ? null : t.semDia,
  };
}

function comDiasPorGravar(lista: Trabalho[], movidos: Record<number, string | null>): Trabalho[] {
  if (Object.keys(movidos).length === 0) return lista;
  const agora = new Date();
  return lista.map((t) =>
    t.negociacaoId in movidos ? comDiaPorGravar(t, movidos[t.negociacaoId], agora) : t,
  );
}

const SERVICO: Record<string, string> = NOMES_DOS_SERVICOS;

const euros = (v: number | null) => (v == null ? "—" : v.toFixed(2).replace(".", ",") + " €");

/**
 * OS CINCO BLOCOS, na ordem em que se olha para eles.
 *
 * Cada um diz, numa linha, o que se faz com o que está lá dentro — porque é
 * essa a diferença entre os blocos. Não é a cor da etiqueta: é que um
 * atrasado pede um telefonema e um «por vir» não pede nada.
 */
const GRUPOS: Array<{
  estado: EstadoNaAgenda;
  titulo: string;
  dica: string;
  Icone: ComponentType<{ className?: string }>;
  /** A cor do título e do traço à esquerda. */
  cor: string;
  /** A cor do número no cartão de cima. */
  corDoNumero: string;
  /** A chave no `resumo` que a API devolve. */
  chave: "atrasados" | "hoje" | "semData" | "porVir" | "feitos";
  /** Fechado por omissão — o que já está feito não precisa de ocupar o ecrã. */
  fechadoPorOmissao?: boolean;
}> = [
  {
    estado: "atrasado",
    titulo: "Atrasados",
    dica: "O dia passou, ou a hora marcada de hoje passou há 3 horas, e ninguém deu o trabalho por feito. Ligue ao profissional primeiro.",
    Icone: AlertTriangle,
    cor: "text-rose-300 border-rose-500/60",
    corDoNumero: "text-rose-300",
    chave: "atrasados",
  },
  {
    estado: "hoje",
    titulo: "Hoje",
    dica: "É hoje. Se a hora já passou, vale a pena confirmar que está a andar.",
    Icone: Sun,
    cor: "text-amber-300 border-amber-500/60",
    corDoNumero: "text-amber-300",
    chave: "hoje",
  },
  {
    estado: "sem_data",
    titulo: "Sem data",
    dica: "Contratados sem dia marcado — um atraso que ainda não começou a contar. Combine a data.",
    Icone: CalendarX2,
    cor: "text-slate-300 border-slate-500/60",
    corDoNumero: "text-slate-300",
    chave: "semData",
  },
  {
    estado: "por_vir",
    titulo: "Por vir",
    dica: "Marcados para os próximos dias. Não precisam de nada por agora.",
    Icone: CalendarDays,
    cor: "text-cyan-300 border-cyan-500/60",
    corDoNumero: "text-cyan-300",
    chave: "porVir",
  },
  {
    estado: "feito",
    titulo: "Feitos",
    dica: "O trabalho já foi dado por feito. A confirmação e o pagamento tratam-se nas Negociações.",
    Icone: CheckCircle2,
    cor: "text-emerald-300 border-emerald-500/60",
    corDoNumero: "text-emerald-300",
    chave: "feitos",
    fechadoPorOmissao: true,
  },
];

export default function AdminAgendaPanel() {
  const { token } = useAdminAuth();
  /* O que veio da base. O ecrã lê `trabalhos`, que é isto com os dias por gravar — ver `movidos`. */
  const [trabalhosDaBase, setTrabalhos] = useState<Trabalho[]>([]);
  const [resumo, setResumo] = useState({ atrasados: 0, hoje: 0, semData: 0, porVir: 0, feitos: 0 });
  const [aCarregar, setACarregar] = useState(true);
  const [erro, setErro] = useState("");
  /*
   * UM BLOCO SÓ, quando se carrega no cartão de cima.
   *
   * Os cartões dos totais eram só números. Passam a ser filtros: carregar em
   * «Atrasados» deixa só os atrasados no ecrã, e carregar outra vez volta a
   * mostrar todos. Desde 28-09-2026 tem por cima a busca e o filtro por
   * profissional, iguais aos das Negociações.
   */
  const [soOBloco, setSoOBloco] = useState<EstadoNaAgenda | null>(null);
  /* Que blocos estão fechados. «Feitos» nasce fechado. */
  const [fechados, setFechados] = useState<Set<EstadoNaAgenda>>(
    () => new Set(GRUPOS.filter((g) => g.fechadoPorOmissao).map((g) => g.estado)),
  );
  /*
   * A FICHA ABERTA, e o editor do pedido por cima dela.
   *
   * Guarda-se o número da negociação e não o trabalho todo: depois de gravar
   * uma data ou um valor, a lista recarrega e o objecto antigo ficaria a
   * mostrar o número velho numa ficha que já o mudou.
   */
  const [aVer, setAVer] = useState<number | null>(null);
  /*
   * A BUSCA E O FILTRO POR PROFISSIONAL — os mesmos das Negociações.
   *
   * "Coloque a barra e o filtro na agenda também" — 28-09-2026. A agenda já
   * tem os trabalhos todos em memória, por isso filtrar é só olhar para eles:
   * não há mesa inteira para ir buscar. Os cartões passam a contar o que os
   * dois deixam passar.
   */
  // A procura é a da barra do topo (d79, 20-11-2026).
  const { termo: busca, mudar: setBusca } = useProcuraDoBackoffice();
  const [profissional, setProfissional] = useState("");
  const [aEditarPedido, setAEditarPedido] = useState<number | null>(null);

  /*
   * O CALENDÁRIO — 01-10-2026. *«A nossa agenda também.»*
   *
   * A mesma grelha da agenda do profissional (`GrelhaDeAgenda`), no escuro do
   * backoffice. Aqui a pergunta é «quem está onde», e por isso a cor de cada
   * bloco é a do PROFISSIONAL — como no Google com várias agendas ligadas.
   *
   * A lista por urgência não saiu: é a vista «Lista», tal e qual. A busca, o
   * filtro do profissional e os números de cima filtram as duas.
   *
   * Num ecrã estreito abre na Lista: sete colunas de horas não cabem num
   * telemóvel, e a lista por urgência é o que se quer ver a caminho.
   */
  const [vista, setVista] = useVistaDaAgenda("clyon:agenda-do-backoffice:vista", {
    largo: "semana",
    estreito: "lista",
  });
  // A grelha conta no relógio de Lisboa — ver `noRelogioDeLisboa`.
  const [ancora, setAncora] = useState(() => noRelogioDeLisboa(new Date()));
  const relogio = useAgora();

  /*
   * ARRASTAR PARA MUDAR O DIA OU A HORA — e gravar ao largar. 01-10-2026.
   *
   * O mesmo arrasto da agenda do profissional, a gravar pela mesma rota da
   * ficha (`gravarDiaNoBackoffice`). O bloco muda de sítio ao largar e só
   * depois se grava; se falhar, volta para onde estava e diz-se porquê. A
   * rota não avisa o cliente — escreve no histórico do pedido, e fica lá quem
   * mudou e de quando para quando.
   *
   * Os FEITOS não se arrastam: a data deles é a do que aconteceu.
   *
   * A FICHA TAMBÉM — 01-10-2026. *«Faz também o backoffice instantâneo ao
   * mudar a data.»* Gravar o dia na ficha esperava pela rota e depois pela
   * agenda inteira, e só então a ficha, a lista e a grelha mudavam. Agora a
   * ficha avisa aqui no clique (`onDataMudou`), e o dia novo entra no mesmo
   * desvio do arrasto: `trabalhos` é a lista da base com os dias por gravar,
   * recalculados pela `naAgenda` — o estado (atrasado, hoje, por vir), o
   * atraso e a origem mudam logo, como mudarão quando a base os devolver. Se
   * a gravação falhar, o desvio sai e tudo volta.
   *
   * O desvio é a DATA COMBINADA por gravar (`null` = desmarcada).
   */
  const [movidos, setMovidos] = useState<Record<number, string | null>>({});
  const [avisoDoArrasto, setAvisoDoArrasto] = useState<{
    tipo: "a_gravar" | "ok" | "erro";
    texto: string;
  } | null>(null);
  const trabalhos = useMemo(() => comDiasPorGravar(trabalhosDaBase, movidos), [trabalhosDaBase, movidos]);
  /*
   * Os números de cima vêm do servidor. Um trabalho que passou de «Atrasado»
   * a «Por vir» no clique tira um a um e põe um no outro, até a base chegar.
   */
  const ajusteDoResumo = useMemo(() => {
    const d: Partial<Record<EstadoNaAgenda, number>> = {};
    for (const id of Object.keys(movidos)) {
      const antes = trabalhosDaBase.find((x) => x.negociacaoId === Number(id));
      const agora = trabalhos.find((x) => x.negociacaoId === Number(id));
      if (!antes || !agora || antes.estado === agora.estado) continue;
      d[antes.estado] = (d[antes.estado] ?? 0) - 1;
      d[agora.estado] = (d[agora.estado] ?? 0) + 1;
    }
    return d;
  }, [movidos, trabalhosDaBase, trabalhos]);

  const carregar = useCallback(async (silencioso = false) => {
    if (!token) return;
    /* Gravar uma data com a ficha aberta recarrega a lista por baixo. Pôr
       "A carregar…" no lugar dela fazia a ficha saltar do ecrã. */
    if (!silencioso) setACarregar(true);
    try {
      const res = await fetch("/api/admin/agenda", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível ler a agenda.");
        return;
      }
      setTrabalhos(dados.trabalhos ?? []);
      setResumo(dados.resumo ?? resumo);
      setErro("");
    } catch {
      setErro("Erro de rede.");
    } finally {
      setACarregar(false);
    }
    // `resumo` só serve de valor por omissão — incluí-lo recarregaria em ciclo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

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
  useAutoRefresh(() => carregar(true), { enabled: Boolean(token) });

  /*
   * O PROFISSIONAL JÁ TEM OUTRO TRABALHO A ESSA HORA — 21-10-2026. *«Coloque
   * também na agenda quando arrastar para outro horário.»* A mesma regra do
   * «escolha quem o faz» (`choques-de-agenda.ts`), com os trabalhos desta
   * agenda: os dias por gravar e as durações esticadas contam já.
   */
  function choqueNoArrasto(idDoBloco: number, parede: Date): string | null {
    // d64: um bloco de outro dia conta como o trabalho dele.
    const id = deQueDia(idDoBloco).negociacaoId;
    const t = trabalhos.find((x) => x.negociacaoId === id);
    const novo = doRelogioDeLisboa(parede);
    if (!t || !novo) return null;
    const marcacoes: Marcacao[] = trabalhos
      .filter((x) => x.providerId === t.providerId && x.negociacaoId !== id && x.quando)
      .map((x) => ({
        pedidoId: x.pedidoId,
        providerId: x.providerId,
        inicio: new Date(movidos[x.negociacaoId] ?? (x.quando as string)),
        duracaoMin: duracoes[x.negociacaoId] ?? x.duracaoMinutos ?? null,
      }));
    const choques = choquesDoProfissional(
      { pedidoId: t.pedidoId, inicio: novo, duracaoMin: duracoes[id] ?? t.duracaoMinutos ?? null },
      t.providerId,
      marcacoes,
    );
    return choques.length > 0 ? `${t.profissionalNome || "O profissional"} ${textoDosChoques(choques)}` : null;
  }

  async function moverPorArrasto(idDoBloco: number, parede: Date) {
    if (!token) return;
    /* A grelha larga em hora de Lisboa; a rota grava o instante verdadeiro. */
    const novo = doRelogioDeLisboa(parede);
    if (!novo) return;
    /*
     * d64: LARGAR NUM DIA PERGUNTA — «mudar o dia» ou «acrescentar este dia».
     * Num trabalho em vários dias, mudar o dia de um bloco muda esse dia da
     * lista; acrescentar junta o dia largado à lista. Vai pela rota dos vários dias.
     */
    const { negociacaoId: id, k } = deQueDia(idDoBloco);
    const alvo = trabalhos.find((x) => x.negociacaoId === id);
    if (!alvo) return;
    const listaAntes = alvo.diasDoTrabalho && alvo.diasDoTrabalho.length > 0 ? alvo.diasDoTrabalho : alvo.quando ? [{ dia: "", inicio: alvo.quando }] : [];
    const acrescentar = window.confirm(
      `#${alvo.pedidoId}: o que quer fazer com ${diaPorExtenso(parede).toLowerCase()}, às ${horaCurta(parede)}?\n\nOK = acrescentar este dia (o trabalho fica em vários dias)\nCancelar = mudar o dia`,
    );
    if (acrescentar || listaAntes.length > 1) {
      const lista = acrescentar
        ? [...listaAntes.map((d) => ({ inicio: d.inicio, cargasPrevistas: d.cargasPrevistas ?? null })), { inicio: novo.toISOString() }]
        : listaAntes.map((d, i) => ({ inicio: i === k ? novo.toISOString() : d.inicio, cargasPrevistas: d.cargasPrevistas ?? null }));
      setAvisoDoArrasto({ tipo: "a_gravar", texto: `A gravar #${alvo.pedidoId}…` });
      try {
        const r = await fetch(`/api/admin/pedidos/${alvo.pedidoId}/varios-dias`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ dias: lista }),
        });
        const d = (await r.json()) as { error?: string };
        setAvisoDoArrasto(
          r.ok
            ? { tipo: "ok", texto: `#${alvo.pedidoId}: ${acrescentar ? "dia acrescentado" : "dia mudado"}.` }
            : { tipo: "erro", texto: `#${alvo.pedidoId} não mudou: ${d.error ?? "erro"}` },
        );
      } catch {
        setAvisoDoArrasto({ tipo: "erro", texto: `#${alvo.pedidoId} não mudou: erro de rede.` });
      }
      void carregar(true);
      return;
    }
    // Já tem outro trabalho a essa hora: pergunta-se antes de gravar (21-10-2026).
    const choque = choqueNoArrasto(id, parede);
    if (choque && !window.confirm(`${choque}.\n\nMudar para esta hora mesmo assim?`)) return;
    setMovidos((m) => ({ ...m, [id]: novo.toISOString() }));
    const quando = `${diaPorExtenso(parede).toLowerCase()}, às ${horaCurta(parede)}`;
    const quem = trabalhos.find((x) => x.negociacaoId === id);
    const qual = quem ? `#${quem.pedidoId}` : "o trabalho";
    setAvisoDoArrasto({ tipo: "a_gravar", texto: `A gravar ${qual}: ${quando}…` });
    const r = await gravarDiaNoBackoffice(token, id, novo);
    if (r.ok) {
      setAvisoDoArrasto({ tipo: "ok", texto: `${qual} mudado para ${quando}.` });
      void carregar(true);
      return;
    }
    setMovidos((m) => {
      const n = { ...m };
      delete n[id];
      return n;
    });
    setAvisoDoArrasto({ tipo: "erro", texto: `${qual} não mudou: ${r.erro}` });
  }

  /*
   * A DURAÇÃO, PUXANDO A BORDA DE BAIXO — 03-10-2026.
   *
   * *«Deixe eu mudar o tempo estimado para realizar o trabalho, ex. o da Leonilde
   * eram 4 horas.»* O mesmo desenho do arrastar: o bloco fica com o tamanho
   * novo no momento em que se larga, a gravação vai a seguir, e se falhar
   * volta ao que era e diz-se porquê, na mesma linha de estado.
   */
  const [duracoes, setDuracoes] = useState<Record<number, number>>({});

  async function esticarPorArrasto(idDoBloco: number, minutos: number) {
    if (!token) return;
    const id = deQueDia(idDoBloco).negociacaoId;
    setDuracoes((d) => ({ ...d, [id]: minutos }));
    const quem = trabalhos.find((x) => x.negociacaoId === id);
    const qual = quem ? `#${quem.pedidoId}` : "o trabalho";
    const quanto = duracaoPorExtenso(minutos);
    setAvisoDoArrasto({ tipo: "a_gravar", texto: `A gravar ${qual}: ${quanto}…` });
    const r = await gravarDuracaoNoBackoffice(token, id, minutos);
    if (r.ok) {
      setAvisoDoArrasto({ tipo: "ok", texto: `${qual}: duração de ${quanto}.` });
      void carregar(true);
      return;
    }
    setDuracoes((d) => {
      const n = { ...d };
      delete n[id];
      return n;
    });
    setAvisoDoArrasto({ tipo: "erro", texto: `${qual}: a duração não mudou — ${r.erro}` });
  }

  /* Quando a lista volta da base com a duração nova, o desvio local sai. */
  useEffect(() => {
    setDuracoes((d) => {
      let mudou = false;
      const n = { ...d };
      for (const [id, min] of Object.entries(d)) {
        const t = trabalhosDaBase.find((x) => x.negociacaoId === Number(id));
        if (!t || t.duracaoMinutos === min) {
          delete n[Number(id)];
          mudou = true;
        }
      }
      return mudou ? n : d;
    });
  }, [trabalhosDaBase]);

  useEffect(() => {
    if (avisoDoArrasto?.tipo !== "ok") return;
    const id = window.setTimeout(() => setAvisoDoArrasto(null), 5000);
    return () => window.clearTimeout(id);
  }, [avisoDoArrasto]);

  /* Quando a lista volta da base com a data nova, o desvio local sai. */
  useEffect(() => {
    setMovidos((m) => {
      let mudou = false;
      const n = { ...m };
      for (const [id, iso] of Object.entries(m)) {
        const t = trabalhosDaBase.find((x) => x.negociacaoId === Number(id));
        // Compara-se a data COMBINADA, que é o que o desvio guarda.
        const real = t?.dataCombinada ? new Date(t.dataCombinada).getTime() : null;
        const local = iso ? new Date(iso).getTime() : null;
        if (!t || real === local) {
          delete n[Number(id)];
          mudou = true;
        }
      }
      return mudou ? n : m;
    });
  }, [trabalhosDaBase]);

  const agora = new Date();

  const aProcurar = busca.trim().length > 0;
  const aFiltrarProfissional = profissional !== "";
  const aFiltrar = aProcurar || aFiltrarProfissional;

  /* Os profissionais com trabalhos na agenda, por ordem alfabética. */
  const profissionaisNaAgenda = useMemo(() => {
    const nomes = new Map<number, string>();
    for (const t of trabalhos) {
      if (!nomes.has(t.providerId)) {
        nomes.set(t.providerId, t.profissionalNome || `Profissional #${t.providerId}`);
      }
    }
    return [...nomes.entries()]
      .map(([id, nome]) => ({ id, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  }, [trabalhos]);

  const trabalhosVisiveis = useMemo(
    () =>
      trabalhos.filter(
        (t) =>
          (!aFiltrarProfissional || t.providerId === Number(profissional)) &&
          (!aProcurar ||
            combinaComABusca(
              {
                id: t.pedidoId,
                contactName: t.clienteNome,
                contactPhone: t.clienteTelefone,
                contactEmail: t.clienteEmail,
                address: t.morada,
                city: t.cidade,
                postalCode: t.codigoPostal,
                serviceType: t.servico,
                profissionais: [t.profissionalNome],
              },
              busca,
            )),
      ),
    [trabalhos, busca, aProcurar, profissional, aFiltrarProfissional],
  );

  /*
   * d159: OS SOBREPOSTOS — o mesmo parceiro, o mesmo dia, menos de 1 h entre as
   * horas que ele marcou (`trabalhos-sobrepostos.ts`, a regra do aviso que lhe
   * vai pelo WhatsApp). Contam todos os trabalhos dele, e não só os à vista.
   */
  const sobrepostos = useMemo(
    () =>
      marcasDeSobreposicao(
        trabalhos
          .filter((t) => t.origem === "combinada" && t.estado !== "feito")
          .flatMap((t) => {
            const dias = t.diasDoTrabalho && t.diasDoTrabalho.length > 1 ? t.diasDoTrabalho.map((d) => d.inicio) : [t.quando];
            return dias
              .filter((q): q is string => Boolean(q))
              .map((q) => ({ negociacaoId: t.negociacaoId, pedidoId: t.pedidoId, providerId: t.providerId, inicio: new Date(q) }));
          }),
      ),
    [trabalhos],
  );

  /*
   * Que blocos se mostram: um só, se estiver escolhido em cima; senão TODOS.
   *
   * Havia aqui uma caixa, «Só o que precisa de atenção», ligada por omissão:
   * escondia os «Por vir» e os «Feitos» a quem abrisse a agenda. Decisão dele
   * a 22-09-2026: «quero ver tudo sempre».
   *
   * Uma agenda que se abre já filtrada mente sobre o tamanho do dia — e o
   * filtro que ela aplicava não era o que se pede a uma agenda, que é a lista
   * inteira por ordem de urgência. Isso os blocos já fazem, e os cartões de
   * cima continuam lá para quem quiser um deles sozinho.
   */
  const estadosVisiveis: EstadoNaAgenda[] = soOBloco
    ? [soOBloco]
    : GRUPOS.map((g) => g.estado);

  /* Cada trabalho no seu bloco, e dentro do bloco o mais antigo primeiro: é o que espera há mais. */
  const porEstado = new Map<EstadoNaAgenda, Trabalho[]>();
  for (const t of trabalhosVisiveis) {
    const lista = porEstado.get(t.estado) ?? [];
    lista.push(t);
    porEstado.set(t.estado, lista);
  }
  for (const lista of porEstado.values()) {
    lista.sort((a, b) => {
      const p = PESO_NA_AGENDA[a.estado] - PESO_NA_AGENDA[b.estado];
      if (p !== 0) return p;
      // d138: no «Sem data», do que está sem dia há mais tempo para o mais recente.
      if (a.estado === "sem_data" && b.estado === "sem_data") return doMaisAntigo(a, b);
      if (!a.quando) return 1;
      if (!b.quando) return -1;
      return new Date(a.quando).getTime() - new Date(b.quando).getTime();
    });
  }

  const gruposVisiveis = GRUPOS.filter((g) => estadosVisiveis.includes(g.estado));
  /** d138: os sem dia há 4 dias ou mais (em qualquer bloco). */
  const vermelhosSemDia = trabalhosVisiveis.filter((t) => t.semDia?.vermelho).length;
  const totalVisivel = gruposVisiveis.reduce((s, g) => s + (porEstado.get(g.estado)?.length ?? 0), 0);

  /* O que vai para a grelha: o mesmo filtro da lista, e só o que tem dia. */
  const doBloco = trabalhosVisiveis.filter((t) => !soOBloco || t.estado === soOBloco);
  const semDiaNaGrelha = doBloco.filter((t) => !t.quando);
  /*
   * d64: UM BLOCO POR DIA. Num trabalho em vários dias, cada dia é um bloco
   * com «dia 2 de 3»; o dia 1 tem o id da negociação (arrasta e estica como
   * sempre) e os outros um id negativo (`idDoDia`). Num dia só, como sempre.
   */
  const eventos: EventoDaAgenda[] = doBloco
    .filter((t) => t.quando)
    .flatMap((t) => {
      const dias = t.diasDoTrabalho && t.diasDoTrabalho.length > 1 ? t.diasDoTrabalho : null;
      if (!dias) return [{ t, k: 0, m: 1, quando: movidos[t.negociacaoId] ?? (t.quando as string) }];
      return dias.map((d, k) => ({ t, k, m: dias.length, quando: k === 0 ? (movidos[t.negociacaoId] ?? d.inicio) : d.inicio }));
    })
    .map(({ t, k, m, quando }) => {
      // No relógio de Lisboa: a grelha lê `getHours()`, e do Brasil eram 4 h a menos.
      const inicio = noRelogioDeLisboa(new Date(movidos[t.negociacaoId] && k === 0 ? (movidos[t.negociacaoId] as string) : (quando as string)));
      const real = new Date(movidos[t.negociacaoId] && k === 0 ? (movidos[t.negociacaoId] as string) : (quando as string));
      const doDia = diaNDeM(k + 1, m);
      const servico = SERVICO[t.servico ?? ""] ?? t.servico ?? "Serviço";
      const quem = t.profissionalNome || `Profissional #${t.providerId}`;
      // d159: o mesmo parceiro com outro trabalho a menos de 1 h deste, no mesmo dia.
      const comQuem = t.estado === "feito" ? undefined : sobrepostos.get(`${t.negociacaoId}:${diaEmLisboa(real)}`);
      return {
        sobreposto: comQuem?.length ? "sobreposto" : null,
        id: k === 0 ? t.negociacaoId : idDoDia(t.negociacaoId, k),
        inicio,
        titulo: doDia ? `${servico} · ${doDia}` : servico,
        linha2: quem,
        linha3: [t.clienteNome, t.cidade].filter(Boolean).join(" · ") || null,
        valor: t.valorAcordado != null ? euros(t.valorAcordado) : null,
        cor: corDaPessoa(t.providerId),
        alerta: t.estado === "atrasado" ? "atrasado" : null,
        apagado: t.estado === "feito",
        fixo: t.estado === "feito",
        duracaoMin: duracoes[t.negociacaoId] ?? t.duracaoMinutos ?? null,
        rotuloAcessivel: [
          horaCurta(inicio),
          servico,
          quem,
          t.clienteNome,
          t.cidade,
          doDia || null,
          t.estado === "atrasado" ? "atrasado" : t.estado === "feito" ? "feito" : null,
          comQuem?.length ? `sobreposto com ${comQuem.map((n) => `o #${n}`).join(" e ")} (menos de 1 hora entre eles)` : null,
        ]
          .filter(Boolean)
          .join(", "),
      };
    });

  /*
   * A LEGENDA: quem tem trabalho no período à vista, na cor dele.
   *
   * Uma cor só quer dizer alguma coisa se se souber de quem é. E cada nome é um
   * botão — o mesmo filtro do seletor de cima, à distância de um toque.
   */
  const periodoNaGrelha = periodoDaVista(vista, ancora);
  const noPeriodo = periodoNaGrelha
    ? eventos.filter((e) => e.inicio >= periodoNaGrelha.de && e.inicio < periodoNaGrelha.ate)
    : [];
  const pessoasNoPeriodo = (() => {
    const contagem = new Map<number, { nome: string; n: number }>();
    for (const t of doBloco) {
      if (!t.quando || !periodoNaGrelha) continue;
      const d = noRelogioDeLisboa(new Date(t.quando));
      if (d < periodoNaGrelha.de || d >= periodoNaGrelha.ate) continue;
      const atual = contagem.get(t.providerId);
      contagem.set(t.providerId, {
        nome: t.profissionalNome || `Profissional #${t.providerId}`,
        n: (atual?.n ?? 0) + 1,
      });
    }
    return [...contagem.entries()]
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  })();
  const proximoNaGrelha =
    periodoNaGrelha && noPeriodo.length === 0
      ? proximoDepois(eventos.map((e) => e.inicio), periodoNaGrelha.ate)
      : null;

  function alternarFechado(estado: EstadoNaAgenda) {
    setFechados((f) => {
      const novo = new Set(f);
      if (novo.has(estado)) novo.delete(estado);
      else novo.add(estado);
      return novo;
    });
  }

  return (
    <section className="rounded-[28px] border border-slate-700/60 bg-slate-900/80 p-6 shadow-[0_8px_32px_rgba(0,0,0,0.28)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">Plataforma</p>
          <h2 className="mt-1 font-[Poppins] text-2xl font-bold text-white">Agenda</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            Os trabalhos contratados, no calendário — uma cor por profissional — ou na
            Lista, por urgência. Os números de baixo filtram as duas vistas.
          </p>
        </div>
        <button
          onClick={() => carregar()}
          className="flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Atualizar
        </button>
      </div>

      {/* A busca e o profissional, antes dos cartões — como nas Negociações. */}
      <div className="mt-5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={profissional}
            onChange={(e) => setProfissional(e.target.value)}
            aria-label="Filtrar por profissional"
            className={`rounded-xl border bg-slate-950 px-3 py-2.5 text-sm outline-none transition focus:border-cyan-500 sm:w-64 ${
              aFiltrarProfissional ? "border-cyan-500 text-cyan-200" : "border-slate-700 text-slate-300"
            }`}
          >
            <option value="">Todos os profissionais</option>
            {profissionaisNaAgenda.map((pr) => (
              <option key={pr.id} value={String(pr.id)}>
                {pr.nome}
              </option>
            ))}
          </select>
        </div>
        {aFiltrar && (
          <p className="mt-2 text-xs text-slate-400" aria-live="polite">
            {trabalhosVisiveis.length === 0
              ? "Nenhum trabalho com isso."
              : `${trabalhosVisiveis.length} trabalho${trabalhosVisiveis.length === 1 ? "" : "s"}` +
                (aFiltrarProfissional
                  ? ` de ${profissionaisNaAgenda.find((pr) => String(pr.id) === profissional)?.nome ?? "este profissional"}`
                  : "") +
                "."}{" "}
            <button
              type="button"
              onClick={() => {
                setBusca("");
                setProfissional("");
              }}
              className="font-semibold text-cyan-400 hover:underline"
            >
              Ver todos
            </button>
          </p>
        )}
      </div>

      {/* Os cartões dos totais — cada um é um filtro, e o dos atrasados puxa o olho. */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {GRUPOS.map((g) => {
          /* A filtrar, o cartão conta o que o filtro deixou; senão, o resumo do servidor. */
          const n = aFiltrar
            ? (porEstado.get(g.estado)?.length ?? 0)
            : resumo[g.chave] + (ajusteDoResumo[g.estado] ?? 0);
          const escolhido = soOBloco === g.estado;
          // d138: o «Sem data» também puxa o olho quando há trabalhos sem dia há 4 dias ou mais.
          const alarme = (g.estado === "atrasado" && n > 0) || (g.estado === "sem_data" && vermelhosSemDia > 0);
          return (
            <button
              key={g.estado}
              type="button"
              onClick={() => setSoOBloco(escolhido ? null : g.estado)}
              aria-pressed={escolhido}
              title={escolhido ? "Voltar a mostrar todos os blocos" : `Ver só ${g.titulo.toLowerCase()}`}
              className={`rounded-xl border px-4 py-2.5 text-left transition hover:border-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                escolhido
                  ? "border-cyan-400 bg-cyan-500/10 ring-1 ring-cyan-400/60"
                  : alarme
                    ? "border-rose-500/50 bg-rose-500/10"
                    : "border-slate-700 bg-slate-950/50"
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {g.titulo}
              </p>
              <p className={`text-xl font-bold ${g.corDoNumero}`}>{n}</p>
            </button>
          );
        })}
      </div>

      {soOBloco && (
        <p className="mt-3 text-xs text-slate-400">
          A mostrar só{" "}
          <strong className="text-slate-200">
            {GRUPOS.find((g) => g.estado === soOBloco)?.titulo.toLowerCase()}
          </strong>
          .{" "}
          <button
            type="button"
            onClick={() => setSoOBloco(null)}
            className="underline decoration-slate-600 underline-offset-2 hover:text-slate-200"
          >
            Ver todos os blocos
          </button>
        </p>
      )}

      {erro && (
        <p className="mt-4 rounded-xl border border-rose-800 bg-rose-950/40 px-4 py-3 text-sm text-rose-300">
          {erro}
        </p>
      )}

      <div className="mt-6">
        <BarraDaAgenda vista={vista} ancora={ancora} tema="escuro" onVista={setVista} onAncora={setAncora} />
      </div>
      {vista !== "lista" && (
        <p
          role="status"
          aria-live="polite"
          className={`mt-2 min-h-[1.25rem] text-xs ${
            avisoDoArrasto?.tipo === "erro"
              ? "font-semibold text-rose-300"
              : avisoDoArrasto?.tipo === "ok"
                ? "font-semibold text-emerald-300"
                : "text-slate-500"
          }`}
        >
          {avisoDoArrasto?.texto ??
            "Arraste um trabalho para outro dia ou hora — grava ao largar. Os feitos não se movem."}
        </p>
      )}

      {/*
        «A CARREGAR» SÓ QUANDO NÃO HÁ NADA PARA MOSTRAR — 16-09-2026.

        "as telas abrem rapidamente com o conteúdo já no site; eu fico à espera
        de carregar as infos."

        O gate era `aCarregar ?` e mais nada: bastava voltar a esta secção para
        a agenda inteira desaparecer e dar lugar a uma roda, mesmo com os
        trabalhos já em memória e prestes a chegar iguais. Agora a lista antiga
        fica à vista enquanto a nova não chega, e a roda só aparece a quem
        ainda não tem nada — que é a única altura em que ela informa alguma
        coisa.
      */}
      {vista !== "lista" ? (
        aCarregar && trabalhos.length === 0 ? (
          <p className="mt-6 flex items-center gap-2 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />A carregar…
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {pessoasNoPeriodo.length > 0 && (
              <div className="flex flex-wrap gap-1.5" aria-label="Profissionais neste período">
                {pessoasNoPeriodo.map((pr) => {
                  const escolhido = profissional === String(pr.id);
                  return (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => setProfissional(escolhido ? "" : String(pr.id))}
                      aria-pressed={escolhido}
                      title={escolhido ? "Voltar a ver todos" : `Ver só ${pr.nome}`}
                      className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        escolhido
                          ? "border-cyan-400/70 text-white"
                          : "border-slate-700 text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-full ${corDaPessoa(pr.id).ponto}`} aria-hidden="true" />
                      {pr.nome}
                      <span className="text-slate-500">{pr.n}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/*
              Os que não têm dia não cabem numa grelha de horas — e são os que
              pedem acção. Diz-se quantos são, e leva-se à lista, onde estão
              no bloco deles.
            */}
            {semDiaNaGrelha.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSoOBloco("sem_data");
                  setVista("lista");
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950/50 px-4 py-2.5 text-left text-sm text-slate-300 transition hover:border-slate-500"
              >
                <span>
                  <strong className="text-white">{semDiaNaGrelha.length}</strong>{" "}
                  {semDiaNaGrelha.length === 1 ? "trabalho sem dia marcado" : "trabalhos sem dia marcado"} — não aparecem no calendário.
                </span>
                <span className="shrink-0 text-xs font-semibold text-cyan-300">Ver na lista</span>
              </button>
            )}

            <GrelhaDeAgenda
              vista={vista}
              ancora={ancora}
              eventos={eventos}
              agora={relogio}
              tema="escuro"
              onAbrir={(id) => setAVer(deQueDia(id).negociacaoId)}
              onMover={(id, novo) => void moverPorArrasto(id, novo)}
              choqueAoArrastar={choqueNoArrasto}
              onDuracao={(id, minutos) => void esticarPorArrasto(id, minutos)}
              onIrParaDia={(d) => {
                setAncora(d);
                setVista("dia");
              }}
            />

            {proximoNaGrelha && (
              <p className="text-sm text-slate-400">
                Nada marcado {vista === "dia" ? "neste dia" : vista === "semana" ? "nesta semana" : "neste mês"}
                {aFiltrar ? " com este filtro" : ""}. Próximo:{" "}
                {diaPorExtenso(proximoNaGrelha).toLowerCase()}, às {horaCurta(proximoNaGrelha)}.{" "}
                <button
                  type="button"
                  onClick={() => setAncora(proximoNaGrelha)}
                  className="font-semibold text-cyan-300 hover:underline"
                >
                  Ir para lá
                </button>
              </p>
            )}
          </div>
        )
      ) : aCarregar && trabalhos.length === 0 ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />A carregar…
        </p>
      ) : totalVisivel === 0 ? (
        <p className="mt-6 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-6 text-center text-sm text-slate-400">
          {aFiltrar && trabalhos.length > 0
            ? "Nenhum trabalho com este filtro."
            : soOBloco
            ? `Nenhum trabalho em «${GRUPOS.find((g) => g.estado === soOBloco)?.titulo}».`
            : "Nenhum trabalho contratado neste momento."}
        </p>
      ) : (
        <div className="mt-6 space-y-6">
          {gruposVisiveis.map((g) => {
            const lista = porEstado.get(g.estado) ?? [];
            /*
             * Um bloco vazio não aparece — a não ser que tenha sido escolhido
             * em cima, e aí diz que está vazio em vez de desaparecer.
             */
            if (lista.length === 0 && soOBloco !== g.estado) return null;
            const fechado = fechados.has(g.estado);
            const [corTexto, corBorda] = g.cor.split(" ");
            return (
              <section key={g.estado} aria-labelledby={`agenda-${g.estado}`}>
                {/*
                  O TÍTULO DO BLOCO fica colado ao topo enquanto o bloco rola:
                  com doze atrasados, a pessoa a meio da lista continua a saber
                  em que bloco está.
                */}
                <button
                  type="button"
                  onClick={() => alternarFechado(g.estado)}
                  aria-expanded={!fechado}
                  className={`sticky top-0 z-10 flex w-full items-center gap-3 rounded-xl border-l-4 bg-slate-900 px-3 py-2 text-left ${corBorda} hover:bg-slate-800/80`}
                >
                  <g.Icone className={`h-4 w-4 shrink-0 ${corTexto}`} aria-hidden="true" />
                  <h3 id={`agenda-${g.estado}`} className={`text-sm font-bold uppercase tracking-wider ${corTexto}`}>
                    {g.titulo}
                  </h3>
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-200">
                    {lista.length}
                  </span>
                  <span className="hidden min-w-0 flex-1 truncate text-xs text-slate-500 sm:block">
                    {g.dica}
                  </span>
                  {fechado ? (
                    <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  )}
                </button>

                {!fechado && (
                  <div className="mt-2 space-y-2 pl-1">
                    {lista.length === 0 ? (
                      <p className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-4 text-center text-sm text-slate-500">
                        Nada aqui.
                      </p>
                    ) : (
                      lista.map((t) => (
                        <LinhaDaAgenda
                          key={t.negociacaoId}
                          t={t}
                          agora={agora}
                          onAbrir={() => setAVer(t.negociacaoId)}
                        />
                      ))
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <p className="mt-5 text-xs leading-relaxed text-slate-500">
        Toque numa linha para abrir o pedido — e corrigir a data, a hora ou o valor. O dia
        marca-o o profissional no painel dele, ou a CLYON aqui, depois de o trabalho ser
        contratado; é a mesma data, não são duas. O que aparece como{" "}
        <strong className="text-slate-400">pedido pelo cliente</strong> é a data do
        formulário e ainda não foi combinada com ninguém. Um trabalho sai de{" "}
        <strong className="text-slate-400">Atrasados</strong> quando o profissional o dá
        por feito no painel dele; a confirmação e o pagamento são nas Negociações.
      </p>

      {/*
        A FICHA lê-se sempre da lista recarregada, e não de uma cópia guardada
        no momento do clique: depois de gravar 230 € por cima de 135 €, a ficha
        tem de passar a dizer 230.
      */}
      {aVer != null && token && (() => {
        const t = trabalhos.find((x) => x.negociacaoId === aVer);
        if (!t) return null;
        return (
          <FichaDaAgenda
            t={t}
            token={token}
            onFechar={() => setAVer(null)}
            onMudou={() => carregar(true)}
            onDataMudou={(combinada, erro) =>
              setMovidos((m) => {
                const n = { ...m };
                if (erro) delete n[t.negociacaoId];
                else n[t.negociacaoId] = combinada;
                return n;
              })
            }
            onEditarPedido={(id) => setAEditarPedido(id)}
          />
        );
      })()}

      {/*
        O editor do pedido, por cima da ficha e não no lugar dela: fechá-lo
        devolve a pessoa ao sítio de onde saiu.

        NÃO FECHA COM UM CLIQUE AO LADO — são catorze campos e fotografias.
      */}
      {aEditarPedido != null && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#0B1220] p-4 sm:p-8">
          <div className="mx-auto max-w-5xl">
            <RegistarPedido
              editarId={aEditarPedido}
              onCriado={() => carregar(true)}
              onFechar={() => {
                setAEditarPedido(null);
                carregar(true);
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * UMA LINHA DA AGENDA — a mesma em todos os blocos.
 *
 * Saiu do corpo do painel para poder ser desenhada cinco vezes, uma por
 * bloco, sem copiar o código cinco vezes. O que ela mostra e faz é o que já
 * fazia: a linha inteira abre a ficha, os dois telefones ligam.
 */
function LinhaDaAgenda({
  t,
  agora,
  onAbrir,
}: {
  t: Trabalho;
  agora: Date;
  onAbrir: () => void;
}) {
  const a = {
    estado: t.estado,
    quando: t.quando ? new Date(t.quando) : null,
    origem: t.origem,
    diasDeAtraso: t.diasDeAtraso,
    horaJaPassou: t.horaJaPassou,
  };
  /*
    PEDIDO PARA UM DIA, COMBINADO PARA OUTRO.

    É metade da razão de existir deste ecrã. Quando as duas datas
    existem e não batem certo, diz-se — porque um cliente que pediu
    quinta e vai ser atendido no sábado é uma conversa que alguém
    tem de ter tido, e às vezes não teve.
  */
  const desencontro =
    t.dataCombinada &&
    t.dataDoCliente &&
    // Dias de Lisboa, e não do computador de quem abre a agenda.
    diaEmLisboa(new Date(t.dataCombinada)) !== diaEmLisboa(new Date(t.dataDoCliente));

  return (
    /*
      A LINHA INTEIRA ABRE A FICHA — e os dois telefones não mudaram.

      Estava escrito aqui que não havia botão de abrir de propósito:
      quem chega já sabe que vai ligar, e um botão era mais um toque
      entre a pergunta e a resposta. Continua verdade para a chamada,
      e passou a ser meia verdade para o resto — ele desliga o
      telefone com uma data nova na mão e não tinha onde a pôr.

      Por isso a ficha não roubou o lugar a ninguém: os telefones
      ficam onde estavam, com `stopPropagation` para o toque neles
      não abrir nada, e o resto da linha abre.
    */
    <div
      role="button"
      tabIndex={0}
      onClick={onAbrir}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onAbrir();
        }
      }}
      aria-label={`Abrir o pedido #${t.pedidoId}`}
      className={`cursor-pointer rounded-xl border px-4 py-3 transition hover:border-cyan-600/60 focus:outline-none focus-visible:border-cyan-500 ${
        t.estado === "atrasado" || t.semDia?.vermelho
          ? "border-rose-500/40 bg-rose-500/5"
          : "border-slate-800 bg-slate-950/40"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-100">
            <span className="text-slate-400">#{t.pedidoId}</span>
            {SERVICO[t.servico ?? ""] ?? t.servico ?? "Trabalho"}
            {/*
              Dentro de um bloco só de atrasados a palavra «Atrasado» é
              redundante; o que interessa é HÁ QUANTO TEMPO. A etiqueta
              mantém-se pelos dias, e pelo caso de o bloco estar fechado e a
              linha aparecer noutro contexto.
            */}
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${CORES[t.estado]}`}>
              {t.estado === "atrasado"
                ? t.diasDeAtraso === 0
                  ? "de hoje, passou da hora"
                  : `${t.diasDeAtraso} dia${t.diasDeAtraso === 1 ? "" : "s"} de atraso`
                : ETIQUETA[t.estado]}
            </span>
            {t.estado === "hoje" && t.horaJaPassou && (
              <span className="flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                <Clock className="h-3 w-3" aria-hidden="true" />a hora já passou
              </span>
            )}
            {/* d138: sem dia (ou sem hora) — há quantos dias; ao 4.º, vermelho e «combine já». */}
            {t.semDia && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                  t.semDia.vermelho ? "border-rose-500 bg-rose-500 text-white" : "border-slate-600 bg-slate-800 text-slate-300"
                }`}
              >
                {t.semDia.etiqueta}
              </span>
            )}
          </p>

          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-300">
            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            {quandoPorExtenso(a, agora)}
            {t.origem === "do_cliente" && t.quando && (
              <span className="text-[11px] text-slate-500">
                (o cliente pediu — ainda não foi confirmado com ele)
              </span>
            )}
          </p>

          {desencontro && (
            <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              O cliente tinha pedido {new Date(t.dataDoCliente!).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}.
            </p>
          )}

          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <User className="h-3 w-3" aria-hidden="true" />
              {t.profissionalNome}
            </span>
            {t.cidade && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                {t.cidade}
              </span>
            )}
            <span>{euros(t.valorAcordado)}</span>
          </p>
        </div>

        {/*
          OS DOIS TELEFONES, e não um botão de abrir.

          Quem chega aqui já sabe o que quer fazer: ligar a um dos
          dois e perguntar o que aconteceu. Um botão que abre uma
          ficha é mais um toque entre a pergunta e a resposta.
        */}
        <div className="flex shrink-0 flex-wrap gap-2">
          {/* Os dois abrem o WhatsApp (21-10-2026) — ver `TelefoneComWhatsApp`. */}
          {t.profissionalTelefone && (
            <TelefoneComWhatsApp
              telefone={t.profissionalTelefone}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-cyan-600 hover:text-cyan-300"
              icone={<MessageCircle className="h-3 w-3" aria-hidden="true" />}
            >
              {t.profissionalNome.split(" ")[0]}
            </TelefoneComWhatsApp>
          )}
          {t.clienteTelefone && (
            <TelefoneComWhatsApp
              telefone={t.clienteTelefone}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-cyan-600 hover:text-cyan-300"
              icone={<MessageCircle className="h-3 w-3" aria-hidden="true" />}
            >
              {t.clienteNome?.split(" ")[0] ?? "Cliente"}
            </TelefoneComWhatsApp>
          )}
        </div>
      </div>
    </div>
  );
}
