"use client";


import DiasDoTrabalho from "./DiasDoTrabalho";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
// Vive à parte porque a Agenda usa o mesmo. Ver o cabeçalho do ficheiro:
// ninguém sai da agenda para ir arrumar a agenda.
import MarcarODia from "./MarcarODia";
import AdicionarAAgenda from "./AdicionarAAgenda";
import {
  Archive,
  ArchiveRestore,
  BadgeCheck,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  HandCoins,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Truck,
  User,
  UserX,
  ArrowUpDown,
  Ban,
  Banknote,
  ChevronDown,
  Hourglass,
  LogOut,
  Wrench,
  X,
} from "lucide-react";
import { SERVICE_CATEGORIES } from "@/lib/service-categories";
import { ETIQUETA_DO_FECHO_SEM_RESPOSTA } from "@/lib/textos-dos-avisos-ao-profissional";
import { numeroParaWhatsApp } from "@/lib/link-de-whatsapp";
import { CabecalhoDeEcra, euros } from "@/components/portal/Portal";
import Nota from "@/components/Nota";
import VisorDeFotos from "@/components/VisorDeFotos";
import { Miniatura } from "@/components/Anexo";
import { arrumarTrabalho, confirmarArrumacao, negociacaoAberta } from "./arrumar";
import NegociacaoProfissional from "@/app/profissionais/pedidos/[token]/NegociacaoProfissional";
import { quantoOProfissionalRecebe } from "@/lib/taxas-plataforma";
import {
  ELEVADOR,
  ESTACIONAMENTO,
  emPortugues,
  ESTADO_DO_ENTULHO,
  deQuemEAVez,
  distanciaPorExtenso,
  distanciaDaBase,
  fotosDe,
  propostasDe,
  provaDe,
  type Pedido,
} from "./tipos";
import {
  sinaisDoTrabalho,
  porKmPorExtenso,
  pesoDoTrabalho,
  porQuilometro,
} from "@/lib/sinais-do-trabalho";
import {
  valorNoCartao,
  bomPorKmDe,
  paraOsSinaisDe,
  type Separador,
} from "./sinais-do-cartao";
import { concorrenciaDoPedido } from "@/lib/concorrencia";
import { quandoEOTrabalho } from "@/lib/quando-e-o-trabalho";
import { andarPorExtenso } from "@/lib/campos-na-descricao";
import { lerBase, etiquetaDaBase, avisoDaBase, ePorUnidade } from "@/lib/base-do-preco";
import { avisoDosItens } from "@/lib/itens-a-mais";
import {
  OBRIGADO_DEPOIS_DE_FEITO,
  aEsperaDaConfirmacao,
  quemConfirmaAntesDeMarcar,
} from "@/lib/trabalho";
import { legendaDosConfirmados, ondeEstaODinheiro, tituloDoConfirmado } from "@/lib/fim-do-trabalho";
import { AvaliarOCliente } from "./AvaliarOCliente";
import { AJUSTE_FORA_DA_APP, VALOR_QUE_MUDA_NO_LOCAL } from "@/lib/ajuste-no-local";
import { WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";
import { O_PAGAMENTO_VEM_A_CAMINHO_POR_TRANSFERENCIA } from "@/lib/palavras-do-pagamento";
import HistoricoDaNegociacao from "@/components/HistoricoDaNegociacao";
import { dataEHora, diaEMes } from "@/lib/historico-negociacao";
import { MARQUE_AS_HORAS_PRIMEIRO, totalEstimadoCurto } from "@/lib/horas-do-trabalho";
import { HorasDoTrabalho } from "./HorasDoTrabalho";
import { AjusteNoPainel } from "./AjusteNoPainel";
import { HOJE_E_O_DIA_DA_FOLHA } from "@/lib/horas-do-trabalho";
import { FolhaDaMudanca } from "./FolhaDaMudanca";
import { ComoRecebeDoTrabalho } from "./ComoRecebeDoTrabalho";
import { PagamentoDoCliente } from "./PagamentoDoCliente";
import { FICA_CONSIGO_E_PASSA_A_CLYON } from "@/lib/novo-modelo";
import { MapaDoPercurso } from "./MapaDoPercurso";
import { ConfirmarAHora } from "./ConfirmarAHora";
import FaturaDoTrabalho from "./FaturaDoTrabalho";
import { ValorFinalDoTrabalho, valorFinalDoCartaoDoPainel, valorFinalDoPedido } from "./ValorFinalDoTrabalho";
import { FICA_PARA_SI, O_CLIENTE_PAGA_LHE, textosDoValorFinal } from "@/lib/valor-final-para-o-parceiro";
import { notaDaViaturaDaCarga, tituloDaViaturaDaCarga } from "@/lib/viaturas";

/**
 * A UNIDADE DO VALOR — 31-10-2026. Num pedido por hora todos os números do
 * painel são de UMA hora («/hora») com o total estimado ao lado; por carga,
 * «/carga». Com as horas confirmadas, o valor fechado passa a ser o TOTAL.
 */
function sufixoDe(p: Pedido): string {
  const b = lerBase(p.baseDoPreco);
  if (b === "hora" && p.porHora?.confirmadas) return "";
  return b === "hora" ? "/hora" : b === "carga" ? "/carga" : "";
}
function estimadoDe(p: Pedido, v: number | null | undefined): string | null {
  if (lerBase(p.baseDoPreco) !== "hora" || p.porHora?.confirmadas || v == null || !Number.isFinite(v)) return null;
  return totalEstimadoCurto(v, p.horasPrevistas ?? null);
}

/**
 * Os trabalhos do profissional.
 *
 * Uma lista, e o detalhe abre por cima. O que muda tudo é a fase: enquanto se
 * negoceia, ele vê a zona; depois de ser contratado, vê a morada e o telefone,
 * e ganha o botão que fecha o ciclo — "está feito", com fotografias se as tiver.
 *
 * As fotografias do cliente aparecem grandes, e não em miniaturas: é por elas
 * que se decide o preço de uma recolha. Um sofá numa miniatura de 60 píxeis é
 * indistinguível de uma cadeira.
 */

const ESTADO: Record<string, { texto: string; cls: string }> = {
  aberta: { texto: "à espera da sua resposta", cls: "bg-blue-50 text-blue-700" },
  aguarda_contratacao: { texto: "à espera do cliente", cls: "bg-cyan-50 text-cyan-700" },
  acordada: { texto: "é seu", cls: "bg-emerald-50 text-emerald-700" },
  desistida: { texto: "terminada", cls: "bg-slate-100 text-slate-500" },
  morta: { texto: "fechada com outro", cls: "bg-slate-100 text-slate-500" },
};

/*
 * POR FAZER E À ESPERA DA CONFIRMAÇÃO, CADA UM DA SUA COR — 08-10-2026.
 *
 * «Os pedidos devem ser separados entre os "à espera de confirmação" e os
 * "por fazer"; coloque isso no lado da direita e com cores diferentes para
 * serem destacados; pode até mudar a cor das bordas dos cartões.» Eram os
 * dois o mesmo ciano, perdidos ao lado do «é seu», e todos os cartões tinham
 * a mesma borda verde: o que ele ainda tem de ir fazer e o que só espera
 * pela confirmação liam-se iguais.
 *
 * ÂMBAR é o que falta fazer; VIOLETA, o que ele já fez e espera. Nos
 * Terminados (também 08-10-2026, «faça o mesmo separador nos Terminados»),
 * VERDE o que o cliente confirmou e está na carteira, AZUL o que já lhe foi
 * transferido. As quatro paletas têm versão escura no globals.css, como as
 * outras.
 */
const FASE: Record<string, { texto: string; cls: string; borda: string }> = {
  a_executar: {
    texto: "por fazer",
    cls: "border-amber-400 bg-amber-100 text-amber-900",
    borda: "border-amber-400 ring-1 ring-amber-200",
  },
  a_confirmar: {
    texto: "à espera da confirmação",
    cls: "border-violet-300 bg-violet-100 text-violet-800",
    borda: "border-violet-400 ring-1 ring-violet-200",
  },
  confirmado: {
    texto: "confirmado",
    cls: "border-emerald-300 bg-emerald-100 text-emerald-800",
    borda: "border-emerald-400 ring-1 ring-emerald-200",
  },
  pago: {
    texto: "pago",
    cls: "border-sky-300 bg-sky-100 text-sky-800",
    borda: "border-sky-400 ring-1 ring-sky-200",
  },
};

/*
 * OS RECUSADOS, PELO PORQUÊ — 08-10-2026, «faça o mesmo separador nos
 * Recusados». Era tudo cinzento, «terminada» ou «fechada com outro», e com
 * o arquivo a encerrar negociações (`pedido-arrumado.ts`) o «fechada com
 * outro» passava a mentir: o pedido tinha acabado, e não ido para outro.
 *
 *   · FICOU COM OUTRO (rosa) — morta, com o pedido vivo: o trabalho foi
 *     para outro profissional;
 *   · DESISTÊNCIA (laranja) — desistida: ele ou o cliente deixaram a
 *     negociação. O motor não guarda qual dos dois, e o ecrã não inventa;
 *   · CANCELADO (cinzento) — o pedido foi cancelado ou arquivado.
 */
const RECUSA: Record<string, { texto: string; cls: string; borda: string }> = {
  outro: {
    texto: "ficou com outro",
    cls: "border-rose-300 bg-rose-100 text-rose-800",
    borda: "border-rose-300 ring-1 ring-rose-100",
  },
  desistida: {
    texto: "desistência",
    cls: "border-orange-300 bg-orange-100 text-orange-800",
    borda: "border-orange-300 ring-1 ring-orange-100",
  },
  cancelado: {
    texto: "pedido cancelado",
    cls: "border-slate-300 bg-slate-200 text-slate-700",
    borda: "border-slate-400 ring-1 ring-slate-200",
  },
};

/**
 * Em que grupo da lista cai o cartão: a fase, num trabalho que é dele; o
 * porquê, num perdido. A mesma chave dá o título do grupo e a etiqueta.
 */
/**
 * NOS CANCELADOS E NOS ARQUIVADOS, O PORQUÊ — d94: «cancelado — motivo»,
 * «arquivado — motivo», com a forma cinzenta do «pedido cancelado».
 */
function etiquetaDoFimDoPedido(p: Pedido, separador: Separador): { texto: string; cls: string; borda: string } | null {
  if (separador === "cancelados" && p.fimDoPedido === "cancelado") {
    return { ...RECUSA.cancelado, texto: p.motivoDoFim ? `cancelado — ${p.motivoDoFim}` : "pedido cancelado" };
  }
  if (separador === "arquivados" && p.fimDoPedido === "arquivado") {
    return { ...RECUSA.cancelado, texto: p.motivoDoFim ? `arquivado — ${p.motivoDoFim}` : "pedido arquivado" };
  }
  return null;
}

function chaveDoGrupo(p: Pedido): string {
  if (p.estado === "acordada") return p.fase;
  if (p.estado === "desistida") return "desistida";
  if (p.estado === "morta") return p.pedidoCancelado ? "cancelado" : "outro";
  return p.estado;
}

type GrupoDaLista = {
  chave: string;
  titulo: string;
  legenda: string;
  ponto: string;
  conta: string;
};

/**
 * Os grupos de cada separador, por esta ordem. Nos Contratados, primeiro o
 * que há para fazer; nos Terminados, primeiro o que está na carteira, depois
 * o que já foi transferido; nos Recusados, pelo porquê (ver `RECUSA`). Os
 * outros separadores são uma lista só.
 */
const GRUPOS: Partial<Record<Separador, GrupoDaLista[]>> = {
  contratados: [
    {
      chave: "a_executar",
      titulo: "Por fazer",
      legenda: "contratados, ainda por fazer",
      ponto: "bg-amber-400",
      conta: "bg-amber-100 text-amber-900",
    },
    {
      chave: "a_confirmar",
      titulo: "À espera da confirmação",
      legenda: "já os deu por feitos — falta a confirmação",
      ponto: "bg-violet-400",
      conta: "bg-violet-100 text-violet-800",
    },
  ],
  terminados: [
    {
      chave: "confirmado",
      titulo: "Confirmados",
      // Só quando não há valor que se conte: a legenda deste grupo diz onde
      // está o dinheiro, caso a caso (`legendaDosConfirmados`, 28-10-2026).
      legenda: "abra cada um para ver onde está o valor",
      ponto: "bg-emerald-400",
      conta: "bg-emerald-100 text-emerald-800",
    },
    {
      chave: "pago",
      titulo: "Pagos",
      legenda: "já transferidos para si",
      ponto: "bg-sky-400",
      conta: "bg-sky-100 text-sky-800",
    },
  ],
  recusados: [
    {
      chave: "outro",
      titulo: "Ficou com outro",
      legenda: "o trabalho foi para outro profissional",
      ponto: "bg-rose-400",
      conta: "bg-rose-100 text-rose-800",
    },
    {
      chave: "desistida",
      titulo: "Desistências",
      legenda: "um dos lados desistiu",
      ponto: "bg-orange-400",
      conta: "bg-orange-100 text-orange-800",
    },
    {
      chave: "cancelado",
      titulo: "Cancelados",
      legenda: "o pedido foi cancelado ou arquivado",
      ponto: "bg-slate-400",
      conta: "bg-slate-200 text-slate-700",
    },
  ],
};

function servicoDe(p: Pedido): string {
  return SERVICE_CATEGORIES.find((c) => c.id === p.serviceType)?.label ?? p.serviceType ?? "Serviço";
}

/**
 * Em que separador é que este pedido cai.
 *
 * A conta dele era uma lista corrida com tudo lá dentro — o que espera
 * resposta, o que já está fechado e o que morreu há duas semanas, tudo com o
 * mesmo peso. Ao quinto pedido, o que precisa de resposta hoje some no meio.
 *
 * "Novo" é o que ainda não tocou: chegou-lhe e ele não propôs nada. É o único
 * que tem prazo a correr contra si, e por isso é o que se destaca.
 */
/* O tipo e os tres ajudantes do cartao vivem em `sinais-do-cartao.ts`:
   um ficheiro sem "use client" e sem JSX, que os testes podem importar. */

/**
 * "TERMINADOS" NÃO GUARDAVA TRABALHOS TERMINADOS.
 *
 * Guardava os `desistida` e os `morta` — ou seja, os que ele PERDEU. Um
 * trabalho feito, confirmado e pago ficava em "Contratados" para sempre, e
 * quem abrisse "Terminados" à procura do que já fez encontrava a lista do que
 * lhe escapou. É o pior sítio possível para uma palavra ambígua.
 *
 * Agora são coisas separadas:
 *
 *   · CONTRATADOS — é dele e ainda não acabou. É aqui que há trabalho por
 *     fazer, e é por isso que este separador tem de estar limpo do resto;
 *   · TERMINADOS — feito e confirmado pelo cliente. O histórico do que
 *     correu bem;
 *   · RECUSADOS — desistiu ele, desistiu o cliente, ou o trabalho fechou com
 *     outro profissional. Perdido, e vale a pena vê-lo à parte: é aqui que se
 *     percebe o que se está a perder e porquê;
 *   · ARQUIVADOS — o que ele próprio arrumou. Não desaparece, muda de sítio.
 *
 * O arquivo ganha ao resto de propósito: um trabalho arquivado é uma decisão
 * dele, e não pode reaparecer nas outras listas só porque mudou de estado.
 *
 * O FIM DO PEDIDO MANDA PRIMEIRO — d94 (23-11-2026). Um pedido cancelado vai
 * para os «Cancelados» e um arquivado para os «Arquivados» (`fimDoPedido`,
 * do servidor), saiam de onde saírem: o feed, a negociação, o contratado.
 */
function separadorDe(p: Pedido): Separador {
  if (p.fimDoPedido === "cancelado") return "cancelados";
  if (p.arquivadoEm || p.fimDoPedido === "arquivado") return "arquivados";
  if (p.estado === "acordada") {
    return p.confirmadoEm || p.pagoEm ? "terminados" : "contratados";
  }
  if (p.estado === "desistida" || p.estado === "morta") return "recusados";
  const propostas = propostasDe(p.propostas);
  const jaRespondeu = propostas.some((x) => x.por === "profissional");
  return jaRespondeu || p.estado === "aguarda_contratacao" ? "negociacao" : "novos";
}

/**
 * Por que ordem ele quer a lista.
 *
 * "Vamos deixar padrão do último para o mais antigo, mas vamos criar um filtro
 * para o utilizador colocar como quiser."
 *
 * Quatro, e não sete. Cada uma responde a uma pergunta diferente que ele faz
 * conforme a hora do dia; uma lista de dez opções obriga a ler dez para
 * escolher uma.
 */
type Ordem = "recentes" | "perto" | "valor" | "sinais";

const ORDENS: Array<{ id: Ordem; rotulo: string; curto: string }> = [
  { id: "recentes", rotulo: "Mais recentes", curto: "Recentes" },
  { id: "perto", rotulo: "Mais perto de si", curto: "Mais perto" },
  { id: "valor", rotulo: "Melhor €/km", curto: "€/km" },
  { id: "sinais", rotulo: "Com sinais primeiro", curto: "Com sinais" },
];

const SEPARADORES: Array<{ id: Separador; rotulo: string }> = [
  { id: "novos", rotulo: "Feed" },
  { id: "negociacao", rotulo: "Em negociação" },
  { id: "contratados", rotulo: "Contratados" },
  { id: "terminados", rotulo: "Terminados" },
  { id: "recusados", rotulo: "Recusados" },
  { id: "cancelados", rotulo: "Cancelados" },
  { id: "arquivados", rotulo: "Arquivados" },
];

const VAZIO: Record<Separador, string> = {
  novos: "Nenhum pedido novo. Assim que entrar um dentro do seu raio e nas categorias que faz, aparece aqui — e avisamos por email.",
  negociacao: "Não há nenhuma negociação a decorrer.",
  contratados: "Nenhum trabalho seu por fazer neste momento.",
  terminados: "Ainda não terminou nenhum trabalho. Assim que o cliente confirmar, aparece aqui.",
  recusados: "Nada recusado nem perdido. É bom sinal.",
  cancelados: "Nenhum pedido cancelado. Quando um cliente ou a CLYON cancelar um pedido seu, aparece aqui, com o motivo.",
  arquivados: "Nada arquivado. Use o botão de arquivar para arrumar o que já não precisa de ver.",
};

/**
 * JÁ FEITO: à espera da confirmação, confirmado ou pago — 08-10-2026.
 *
 * O dia destes já passou por definição, e o vermelho do «dia passado» lia-se
 * como atraso num trabalho que até já foi pago. Fica a cinzento, como na
 * agenda; o vermelho é só para o que ainda está por fazer e passou do dia.
 */
function trabalhoFeito(p: Pedido): boolean {
  return p.estado === "acordada" && (p.fase === "a_confirmar" || p.fase === "confirmado" || p.fase === "pago");
}

/**
 * E O PERDIDO — desistido, com outro ou cancelado (08-10-2026). Também aqui o
 * dia passado não é atraso: o trabalho já não é dele. O vermelho é só para o
 * que ele ainda tem nas mãos.
 */
function diaSemPeso(p: Pedido): boolean {
  return trabalhoFeito(p) || p.estado === "desistida" || p.estado === "morta";
}

/** Há quanto tempo, em palavras. Um pedido de "há 3 dias" já não é novo. */
function haQuantoTempo(iso: string): string {
  const minutos = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(minutos) || minutos < 0) return "";
  if (minutos < 60) return `há ${Math.max(1, minutos)} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? "há 1 dia" : `há ${dias} dias`;
}

export default function Trabalhos({
  pedidos,
  realcados,
  linhaDosNovos,
  onFecharLinhaDosNovos,
  onVoltar,
  onRecarregar,
  aberto,
  onAbrir,
  onAbrirSeccao,
}: {
  /** d41: leva o parceiro à secção do perfil do atalho do impedimento («Dados de faturar»). */
  onAbrirSeccao?: (caminho: "faturacao" | "banco") => void;
  pedidos: Pedido[];
  /** Negociações com novidades desde a última visita — ganham contorno. */
  realcados?: Set<number>;
  /**
   * «3 pedidos novos desde a última vez» (d13, 13-11-2026): os pedidos novos
   * não são avisos — dão no máximo esta linha, e os cartões levam «Novo».
   */
  linhaDosNovos?: string | null;
  onFecharLinhaDosNovos?: () => void;
  onVoltar: () => void;
  onRecarregar: () => void;
  /*
   * QUAL O TRABALHO ABERTO — E VEM DE FORA, DO ENDEREÇO.
   *
   * "Se eu estiver na Agenda, depois for para Os meus trabalhos e abrir um
   * trabalho, ao voltar eu deveria voltar para os meus trabalhos, mas volto
   * para a agenda."
   *
   * Era estado local. Os ecrãs do painel vivem no endereço — `?ecra=agenda` —
   * e cada um deixa uma marca no histórico; abrir um trabalho não deixava
   * nenhuma. Para o browser, a lista e o trabalho aberto eram a MESMA página,
   * e por isso «voltar» saltava a lista inteira e ia dar à Agenda.
   *
   * No endereço, o trabalho aberto passa a ser um passo como os outros. O
   * botão de trás do Android — que numa aplicação instalada é o único que há
   * — passa a fazer a mesma coisa que o do ecrã.
   */
  aberto: number | null;
  onAbrir: (negociacaoId: number | null) => void;
}) {
  const [separador, setSeparador] = useState<Separador>("novos");

  /*
   * Se há novidades, abre-se no separador onde a primeira está.
   *
   * O realce não vale nada num separador que ele não abre: um trabalho
   * confirmado vive em "Terminados", e quem entra aterra em "Novos" — via a
   * lista vazia e o aviso a apontar para lado nenhum. Foi exactamente o que
   * aconteceu: a confirmação estava lá, num separador onde ninguém olhou.
   */
  useEffect(() => {
    if (!realcados || realcados.size === 0) return;
    const primeiro = pedidos.find((p) => realcados.has(p.negociacaoId));
    if (primeiro) setSeparador(separadorDe(primeiro));
    // Só na entrada no ecrã — mudar de separador a meio da leitura porque
    // chegou um refresh seria roubar-lhe o ecrã das mãos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /*
   * A ordenação escolhida. Fica na sessão e não na conta de propósito: a
   * pergunta muda com o dia — de manhã é "o que paga melhor", às cinco da
   * tarde é "o que me fica no caminho para casa" — e uma preferência gravada
   * para sempre passa a ser uma decisão de há três semanas.
   */
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  /* Fechado por omissão: a lista é o assunto, o filtro é um ajuste. */
  const [ordemAberta, setOrdemAberta] = useState(false);

  /**
   * Abrir um trabalho, e deixar escrito que foi aberto.
   *
   * O ecrã muda já — o realce apaga-se no toque, sem esperar pela rede — e o
   * servidor fica a saber a seguir. Se a gravação falhar, o pior que acontece é
   * o distintivo voltar no próximo carregamento; abrir o trabalho nunca pode
   * ficar à espera de um registo de leitura.
   */
  const abrirTrabalho = useCallback(
    (p: Pedido) => {
      onAbrir(p.negociacaoId);
      if (p.abertoEm) return;
      setLidosAgora((antes) => new Set(antes).add(p.negociacaoId));
      void fetch("/api/profissionais/abrir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ negociacaoId: p.negociacaoId }),
      }).catch(() => {
        /* silêncio: ver o comentário da rota */
      });
    },
    [onAbrir],
  );

  /* Os que ele abriu nesta sessão, para o realce cair no toque. */
  const [lidosAgora, setLidosAgora] = useState<Set<number>>(new Set());

  /* Mudar de separador fecha a gaveta: a escolha fica, a gaveta não. */
  useEffect(() => setOrdemAberta(false), [separador]);

  /*
   * `arquivar` e `aArquivar` saíram daqui com o botão que os usava.
   *
   * A lista já não arruma nada: o gesto vive no ecrã do pedido aberto, que
   * tem a sua própria cópia — e espaço para dizer o que ele leva consigo
   * antes de o fazer.
   */
  /*
   * ⚠️ TODOS OS HOOKS TÊM DE FICAR ACIMA DO `return` QUE VEM A SEGUIR.
   *
   * O `porAbrir` estava por baixo dele, junto ao sítio onde é usado — que era
   * onde fazia sentido ler, e onde partia. Abrir um trabalho leva a função a
   * sair mais cedo, o `useMemo` deixa de correr, e o React conta menos hooks
   * do que na volta anterior: "Rendered fewer hooks than expected", que é o
   * ecrã branco com «Application error» que ele apanhou ao clicar num pedido.
   *
   * A regra não é um capricho do React: a lista de hooks é posicional, e uma
   * volta que salta um desalinha todas as que vêm depois.
   */
  /*
   * TODOS OS QUE AINDA NÃO ABRIU.
   *
   * Antes eram só os cinco mais recentes por abrir. Decisão do dono de
   * 13-11-2026 (d13): «todos novos pedidos» — o «Novo» fica em todos os
   * pedidos do Feed que ele ainda não abriu, e sai quando o abre. A linha
   * «N pedidos novos desde a última vez» continua no topo.
   *
   * «Novo» não é «está no separador dos novos»: um trabalho fica lá até ele
   * responder, e um aviso que nunca se apaga passa a fazer parte do fundo. Por
   * isso conta o `abertoEm` — e o `lidosAgora`, que o apaga no toque.
   *
   * A app CLYON Pro faz o mesmo (`todosPorAbrir` em app-pro/src/lib/trabalhos.ts).
   */
  const porAbrir = useMemo(() => {
    const ids = pedidos
      .filter(
        (p) =>
          separadorDe(p) === "novos" &&
          !p.abertoEm &&
          !lidosAgora.has(p.negociacaoId),
      )
      .map((p) => p.negociacaoId);
    return new Set(ids);
  }, [pedidos, lidosAgora]);

  const escolhido = pedidos.find((p) => p.negociacaoId === aberto);
  if (escolhido) {
    return (
      <DetalheDoTrabalho
        pedido={escolhido}
        onVoltar={() => onAbrir(null)}
        onRecarregar={onRecarregar}
        onAbrirSeccao={onAbrirSeccao}
      />
    );
  }

  const porSeparador = (id: Separador) => pedidos.filter((p) => separadorDe(p) === id);

  /* Só onde ele ainda decide. Num trabalho feito, a cronologia é a resposta. */
  const podeOrdenar = separador === "novos" || separador === "negociacao";


  /*
   * A ORDEM DA LISTA — DELE, E NÃO MINHA.
   *
   * A primeira versão pôs os que têm sinal à frente, sempre. Ele corrigiu-me:
   * "você mudou a hierarquia dos pedidos; vamos deixar padrão do último para o
   * mais antigo, mas vamos criar um filtro para o utilizador colocar como
   * quiser."
   *
   * Tem razão, e o erro é o mesmo que os sinais vieram corrigir do outro lado:
   * o ecrã a decidir por ele. A chegada é a ordem que ele conhece — sabe o que
   * já viu e onde ficou — e uma lista que se reorganiza sozinha faz perder o
   * lugar. Os sinais servem para ele reparar; ordenar por eles é uma escolha, e
   * escolhas são dele.
   *
   * Nos separadores de trabalho feito não há escolha nenhuma: ali a pergunta é
   * "o que aconteceu quando", e a cronologia é a única resposta.
   */
  const quantasFotosDe = (p: Pedido) => {
    try {
      const f = JSON.parse(p.filesJson ?? "[]");
      return Array.isArray(f) ? f.length : 0;
    } catch {
      return 0;
    }
  };
  const maisRecentePrimeiro = (a: Pedido, b: Pedido) =>
    new Date(b.actualizadoEm).getTime() - new Date(a.actualizadoEm).getTime();

  const visiveis = (() => {
    const lista = porSeparador(separador);
    if (!podeOrdenar) return lista;
    const ordenada = [...lista];
    if (ordem === "perto") {
      // Sem distância medida vai para o fim: não é perto nem longe, é
      // desconhecido, e desconhecido não se põe à frente de nada.
      return ordenada.sort((a, b) => {
        const ka = a.distanciaKm ?? Number.POSITIVE_INFINITY;
        const kb = b.distanciaKm ?? Number.POSITIVE_INFINITY;
        return ka - kb || maisRecentePrimeiro(a, b);
      });
    }
    if (ordem === "valor") {
      /*
       * PELO MESMO €/km QUE O CARTÃO MOSTRA.
       *
       * Ordenava por `recebeSeAceitar` — o que o cliente quer pagar — e o
       * cartão mostra o valor da CLYON. «Melhor €/km» devolvia uma lista que
       * contradizia os números impressos nela.
       */
      return ordenada.sort((a, b) => {
        const va = porQuilometro(paraOsSinaisDe(a, separador)) ?? -1;
        const vb = porQuilometro(paraOsSinaisDe(b, separador)) ?? -1;
        return vb - va || maisRecentePrimeiro(a, b);
      });
    }
    if (ordem === "sinais") {
      return ordenada.sort(
        (a, b) =>
          pesoDoTrabalho({ ...paraOsSinaisDe(b, separador), quantasFotos: quantasFotosDe(b) }) -
            pesoDoTrabalho({ ...paraOsSinaisDe(a, separador), quantasFotos: quantasFotosDe(a) }) ||
          maisRecentePrimeiro(a, b),
      );
    }
    return ordenada.sort(maisRecentePrimeiro);
  })();

  /*
   * NOS CONTRATADOS, NOS TERMINADOS E NOS RECUSADOS, GRUPOS — 08-10-2026. Pela ordem
   * de `GRUPOS`; dentro de cada um, a ordem de sempre (o `sort` é estável).
   */
  const grupos = GRUPOS[separador] ?? null;
  const ordemDoGrupo = (p: Pedido) => {
    const i = grupos ? grupos.findIndex((g) => g.chave === chaveDoGrupo(p)) : -1;
    return i < 0 ? (grupos?.length ?? 0) : i;
  };
  const naLista = grupos ? [...visiveis].sort((a, b) => ordemDoGrupo(a) - ordemDoGrupo(b)) : visiveis;

  return (
    <>
      <CabecalhoDeEcra titulo="Os meus trabalhos" onVoltar={onVoltar} />

      {/* Separadores, com a conta ao lado.
          O número não é enfeite: é o que lhe diz onde há trabalho à espera sem
          ter de abrir cada um para ver. */}
      {/* Dobram de linha em vez de saírem do ecrã.
          Estavam a rolar na horizontal: num telemóvel, "Terminados" ficava
          cortado na margem e a barra de rolagem aparecia por baixo. Ninguém
          arrasta um separador que não sabe que existe. */}
      <div className="mb-4 flex flex-wrap gap-2">
        {SEPARADORES.map((sep) => {
          const quantos = porSeparador(sep.id).length;
          const activo = separador === sep.id;
          return (
            <button
              key={sep.id}
              type="button"
              onClick={() => setSeparador(sep.id)}
              aria-pressed={activo}
              /*
                44 px DE ALTURA, que e a medida do dedo.
                O `py-2` com `text-[13px]` dava ~37 px, e sao seis alvos
                encostados uns aos outros na navegacao principal do ecra mais
                visto do site. Cada falha custa dois toques.
              */
              className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition sm:px-3.5 sm:text-sm ${
                activo
                  ? "bg-[#0B1929] text-white"
                  : "bg-slate-100 text-slate-600 active:bg-slate-200"
              }`}
            >
              {sep.rotulo}
              {quantos > 0 && (
                <span
                  className={`rounded-full px-1.5 text-xs ${
                    activo
                      ? "bg-white/20"
                      : sep.id === "novos"
                        ? "bg-[#00B4CC] text-white"
                        : "bg-slate-300 text-slate-700"
                  }`}
                >
                  {quantos}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Os pedidos novos desde a última vez: UMA linha discreta, nunca uma pilha (d13). */}
      {linhaDosNovos && separador === "novos" && (
        <div className="mb-3 flex items-center gap-2 border-b border-slate-200 pb-2">
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-500">{linhaDosNovos}</p>
          <button
            type="button"
            onClick={onFecharLinhaDosNovos}
            aria-label="Fechar"
            className="shrink-0 cursor-pointer rounded-lg border-none bg-transparent p-1 text-slate-400 hover:text-slate-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/*
        POR QUE ORDEM.

        Fica por baixo dos separadores e acima da lista, discreto: não é um
        passo do caminho, é um ajuste. O padrão é a chegada — a ordem que ele
        conhece — e as outras três estão a um toque.

        Rola na horizontal em vez de dobrar: no telemóvel, quatro pastilhas
        empilhadas roubavam uma linha inteira à lista. Ao contrário dos
        separadores, aqui a primeira já está escolhida e vê-se logo que há mais
        à direita — ninguém fica sem saber que existem.
      */}
      {podeOrdenar && visiveis.length > 1 && (
        <div className="mb-3">
          {/*
            FECHADO POR OMISSÃO, e a fechar-se sozinho depois de escolher.

            "Tem informações fora da tela, acredito que seja referente ao
            filtro. Podemos deixá-lo fechado por padrão, e só abre ao clicar;
            depois de escolher uma opção o filtro salva e fecha sozinho."

            Quatro pastilhas mais a palavra «ORDENAR» não cabem num telemóvel
            de 360 px: a última saía do ecrã, e uma opção que não se vê não
            existe. Deslizavam na horizontal, o que resolve pouco — ninguém
            arrasta uma barra que não sabe que continua.

            Fechado, é UM botão que diz a escolha actual. Aberto, mostra as
            quatro. Escolher fecha — porque escolher é o fim da tarefa, e
            deixar aberto rouba à lista o espaço de um cartão inteiro.
          */}
          <button
            onClick={() => setOrdemAberta((a) => !a)}
            aria-expanded={ordemAberta}
            className="flex items-center gap-1.5 rounded-full border border-[#E2EEF3] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition active:bg-slate-50"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {ORDENS.find((o) => o.id === ordem)?.curto ?? "Recentes"}
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                ordemAberta ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          {ordemAberta && (
            <div className="mt-2 flex flex-wrap gap-2">
              {ORDENS.map((o) => {
                const activo = ordem === o.id;
                return (
                  <button
                    key={o.id}
                    onClick={() => {
                      setOrdem(o.id);
                      setOrdemAberta(false);
                    }}
                    aria-pressed={activo}
                    title={o.rotulo}
                    className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      activo
                        ? "border-[#0B1929] bg-[#0B1929] text-white"
                        : "border-[#E2EEF3] bg-white text-slate-500 active:bg-slate-50"
                    }`}
                  >
                    {o.curto}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {visiveis.length === 0 && (
        <div className="rounded-2xl border border-[#E2EEF3] bg-white p-8 text-center">
          <p className="text-sm leading-relaxed text-slate-500">{VAZIO[separador]}</p>
        </div>
      )}

      <div className="space-y-3">
        {naLista.map((p, i) => {
          /*
           * `aberta` não diz de quem é a vez — cobre os dois lados da mesa.
           * As propostas dizem, e é isso que o ecrã de dentro já usava. Aqui
           * dizia-se sempre «à espera da sua resposta», mesmo quando era ele
           * quem tinha proposto e estava à espera do cliente.
           */
          const vez = p.estado === "aberta" ? deQuemEAVez(p.propostas) : null;
          /*
           * «Sem propostas ainda» virou uma BARRA — ver `concorrencia.ts`.
           *
           * O distintivo dizia duas coisas apenas: «sem propostas ainda», ou
           * nada. E a pergunta que ele faz ao percorrer a lista não é essa —
           * é «vale a pena eu responder a este?». A barra responde: enche da
           * esquerda para a direita e passa de verde a vermelho, e lê-se sem
           * ler número nenhum.
           *
           * Só onde ele ainda decide. Num trabalho já contratado, quantos
           * concorriam é história.
           */
          const estado =
            vez === "cliente"
              ? { texto: "à espera do cliente", cls: "bg-cyan-50 text-cyan-700" }
              : vez === null && p.estado === "aberta"
                ? null
                : (ESTADO[p.estado] ?? { texto: p.estado, cls: "bg-slate-100 text-slate-500" });
          /*
           * Num trabalho CLYON todos têm a proposta da CLYON na mesa: contá-los
           * dizia «sete a disputar» a quem só tem de aceitar ou recusar.
           */
          const concorrencia =
            p.ofertaClyon ? null : p.estado === "aberta" ? concorrenciaDoPedido(p.concorrentes ?? 0) : null;
          const fase = p.estado === "acordada" ? FASE[p.fase] : null;
          // Nos Recusados, o porquê — com a mesma forma da fase.
          const recusa = separador === "recusados" ? (RECUSA[chaveDoGrupo(p)] ?? null) : null;
          // d2: fechado pela validade do orçamento, a etiqueta diz-o (não «pedido cancelado»).
          const etiquetaDoFim = etiquetaDoFimDoPedido(p, separador);
          const etiqueta = etiquetaDoFim ?? fase ?? (recusa === RECUSA.cancelado && p.pedidoFechadoSemResposta ? { ...recusa, texto: ETIQUETA_DO_FECHO_SEM_RESPOSTA } : recusa);
          // O título do grupo, antes do primeiro cartão de cada um.
          const grupo =
            grupos && (i === 0 || chaveDoGrupo(naLista[i - 1]) !== chaveDoGrupo(p))
              ? (grupos.find((g) => g.chave === chaveDoGrupo(p)) ?? null)
              : null;
          const fotos = fotosDe(p.filesJson);
          const fechado = p.estado === "acordada";
          /*
           * «Novo» passa a querer dizer «ainda não abriu», e não «está aqui».
           * Assim que ele toca no cartão, o distintivo e o realce apagam-se —
           * que é o que ele pediu: "só muda quando for aberto".
           */
          const novo = porAbrir.has(p.negociacaoId);
          /*
           * OS SINAIS.
           *
           * Só nos separadores onde ele ainda decide. Num trabalho já
           * contratado, "bem pago" e "a 6 km" são história: a decisão está
           * tomada e o distintivo passa a ruído por cima do que importa.
           */
          const aDecidir = separador === "novos" || separador === "negociacao";
          /*
           * NOS NOVOS, O NÚMERO É A SUGESTÃO DA CLYON PARA ELE.
           *
           * "A CLYON deve dar uma sugestão, não um valor para aceitação
           * inicial." Enquanto ele não respondeu, o cartão mostra o que lhe
           * ficaria se propusesse o valor sugerido — a mesma conta que o
           * detalhe faz — e o €/km e os sinais seguem esse número, para o
           * cartão e o ecrã de dentro não dizerem coisas diferentes.
           */
          const sugestaoAberta = separador === "novos" && p.sugestao ? p.sugestao : null;
          /*
           * O NÚMERO GRANDE É O DA CLYON.
           *
           * "O valor que deve aparecer para os pros nos pedidos é o valor que
           * colocamos aqui" — 10-09-2026. Era a conta feita para ele que
           * estava em cima; passa para baixo, em letra pequena, a dizer se o
           * trabalho lhe compensa. Na falta do nosso valor, ela volta a ser o
           * número grande — mais vale a conta dele do que número nenhum.
           */
          const valorEmCima = valorNoCartao(p, separador);
          /*
           * d182 (CEO e dono, 01-12-2026): no modelo de 15-11 o cliente paga-lhe a
           * ele. O número grande passa a ser o valor final (o que o cliente lhe
           * paga) e, a verde e um pouco menor, o que fica para si — sobre o mesmo
           * valor de cima. Fora do modelo novo, nulo, e o cartão fica como era.
           */
          const valorFinal = valorFinalDoCartaoDoPainel(p, separador);
          /*
           * E A FRONTEIRA DO «BEM PAGO» É A DELE, quando ele a escreveu no
           * perfil. Ver `bomPorKmDe`: os 12 €/km da casa só ficam para quem
           * não tem custos definidos.
           */
          const paraOsSinais = paraOsSinaisDe(p, separador);
          const sinais = aDecidir ? sinaisDoTrabalho({ ...paraOsSinais, quantasFotos: fotos.length }) : [];
          const quente = sinais.some((x) => x.chave === "perto");
          const porKm = aDecidir ? porKmPorExtenso(paraOsSinais) : null;
          const quando = quandoEOTrabalho(p);

          /*
           * ARRUMAR CONTINUA A PODER-SE EM TODOS OS SEPARADORES — mas dentro
           * do pedido, e não no cartão.
           *
           * A regra de 09-09-2026 mantém-se: "o pro deve poder arquivar
           * qualquer pedido nas categorias, para não poluir a tela se não
           * tiver interesse". O que mudou foi ONDE: "remova o botão arquivar
           * aqui; esse botão deve estar apenas ao abrir o pedido"
           * (12-09-2026). O gesto é o mesmo e chama a mesma função; sai é da
           * lista, onde cobrava uma faixa de espaço a cada cartão para um
           * botão que se usa uma vez por semana.
           */

          return (
            <Fragment key={p.negociacaoId}>
            {grupo && (
              <div className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-1 ${i > 0 ? "pt-3" : ""}`}>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#0B1929]">
                  <span className={`h-2.5 w-2.5 rounded-full ${grupo.ponto}`} aria-hidden="true" />
                  {grupo.titulo}
                  <span className={`rounded-full px-1.5 text-xs ${grupo.conta}`}>
                    {naLista.filter((x) => chaveDoGrupo(x) === grupo.chave).length}
                  </span>
                </h2>
                <p className="text-xs text-tinta-fraca">
                  {grupo.chave === "confirmado"
                    ? legendaDosConfirmados(naLista.filter((x) => chaveDoGrupo(x) === "confirmado"))
                    : grupo.legenda}
                </p>
              </div>
            )}
            <div
              className={`relative ${
                realcados?.has(p.negociacaoId)
                  ? "rounded-2xl ring-2 ring-[#00B4CC] ring-offset-2"
                  : ""
              }`}
            >
            <button
              onClick={() => abrirTrabalho(p)}
              /*
                O `pb-16` saiu com o botão de arquivar.
                Existia para lhe reservar espaço no canto — dezasseis pixéis de
                faixa branca por baixo do dinheiro, em todos os cartões da
                lista. Sem o botão, o cartão acaba onde acaba o conteúdo.
              */
              className={`block w-full rounded-2xl border bg-white p-4 text-left shadow-sm transition active:bg-slate-50 ${
                fechado
                  ? (fase?.borda ?? "border-emerald-300 ring-1 ring-emerald-100")
                  : recusa
                    ? recusa.borda
                  : quente
                    /*
                     * O QUENTE É OUTRO CARTÃO.
                     *
                     * A barra à esquerda é o que faz o olho parar ao percorrer
                     * a lista, e até aqui dizia só uma coisa: "é novo". Agora
                     * diz PORQUÊ — laranja quando o trabalho fica a menos de
                     * dez quilómetros, que é a única coisa que muda o cartão
                     * inteiro. Se todos os sinais o pintassem, nenhum se via.
                     */
                    ? "border-l-4 border-l-orange-500 border-y-orange-100 border-r-orange-100 ring-1 ring-orange-100"
                    : novo
                      /*
                       * POR ABRIR: O CONTORNO, E MAIS NADA.
                       *
                       * "O azul que aparece do lado esquerdo do pedido quero
                       * que remova; basta ter as bordas com um azul claro para
                       * destacar o pedido."
                       *
                       * Havia uma barra grossa à esquerda, um anel por fora e o
                       * fundo — três coisas a dizer a mesma coisa. Um contorno
                       * de dois pixéis em azul claro chega para o cartão saltar
                       * ao percorrer a lista, e devolve o olho ao conteúdo em
                       * vez de o prender na moldura.
                       *
                       * A barra à esquerda fica reservada ao 🔥 aqui em cima —
                       * essa diz PORQUÊ, e não apenas "é novo".
                       *
                       * Some no toque. É a única forma de isto funcionar: um
                       * realce que fica é decoração, e decoração não avisa.
                       */
                      ? "border-2 border-[#8AD8E6] bg-cyan-50/40"
                      : "border-[#E2EEF3]"
              }`}
            >
              <div className="flex gap-3">
                {/*
                  A FOTOGRAFIA É O QUE O FAZ PARAR, e por isso cresceu.

                  "Aumente o tamanho da imagem." Estava a 80 px — do tamanho
                  de um ícone, e ao lado de quatro linhas de texto perdia
                  sempre. Um esvaziamento de apartamento e a recolha de uma
                  cama desmontada são dois trabalhos completamente diferentes,
                  e a fotografia diz isso num relance que nenhuma descrição
                  consegue. A 112 px dá para VER o que lá está.

                  O «+N» fica: num quadrado deste tamanho lê-se como uma
                  galeria, e diz que há mais para ver sem gastar uma linha do
                  cartão. O distintivo «N fotos», esse, saiu — dizia o mesmo
                  número duas vezes.
                */}
                {fotos.length > 0 ? (
                  <div className="relative shrink-0">
                    {/* Foto, video ou PDF — ver `Anexo.tsx`. */}
                    <Miniatura url={fotos[0].url} nome={fotos[0].name} className="h-28 w-28" tamanho="112px" />
                    {fotos.length > 1 && (
                      <span className="absolute bottom-1 right-1 rounded-md bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        +{fotos.length - 1}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                    <Camera className="h-7 w-7 text-slate-300" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                    {/*
                      DUAS LINHAS, E NAO CORTADO.
                      Com `truncate` sobravam ~147 px para o titulo, e
                      «Esvaziamento de casa» e «Esvaziamento de apartamento»
                      ficavam AMBOS «Esvaziamento de ...». O titulo e o que
                      identifica o trabalho na lista: dois trabalhos
                      diferentes passavam a ler-se iguais.
                    */}
                    {/*
                      `min-w-[8rem] flex-1`: num telemóvel, quando o título e a
                      etiqueta da direita não cabem lado a lado, a etiqueta
                      passa para a linha de baixo, encostada à direita.
                    */}
                    <h3 className="line-clamp-2 min-w-[8rem] flex-1 text-[15px] font-bold text-[#0B1929]">
                      {servicoDe(p)}
                    </h3>
                    {/*
                      OS CINZENTOS DO CARTÃO SÃO `text-tinta-fraca`.
                      Eram `text-slate-400` — aqui, no «· 3 km», no «· 14:00»,
                      no «já com a taxa» e no «sugeria» — e nunca se viram: o
                      cartão é um <button> branco, e até 01-10-2026 o
                      globals.css pintava de quase preto todos os span de um
                      botão branco. Corrigida essa regra, apareciam a 2,6:1 em
                      11 px, que ao sol não se lê. O tinta-fraca é o token das
                      datas e legendas: 5,5:1, e continua mais apagado do que
                      o título.
                    */}
                    {/*
                      TERMINADO DIZ QUANDO ACABOU — 01-10-2026.
                      «Há 3 dias» contava desde a última mexida na linha, e
                      num trabalho terminado a pergunta é outra: quando foi
                      concluído. Mesma regra do detalhe: quando ele o marcou
                      como feito, ou a confirmação, se não houve marca.
                    */}
                    <div className="ml-auto flex shrink-0 flex-col items-end gap-1">
                      {/* A fase ou o porquê, à direita e com a sua cor — ver `FASE` e `RECUSA`. */}
                      {etiqueta && (
                        <span
                          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold ${etiqueta.cls}`}
                        >
                          {p.fase === "a_executar" && <Wrench className="h-3.5 w-3.5" aria-hidden="true" />}
                          {p.fase === "a_confirmar" && <Hourglass className="h-3.5 w-3.5" aria-hidden="true" />}
                          {p.fase === "confirmado" && <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                          {p.fase === "pago" && <Banknote className="h-3.5 w-3.5" aria-hidden="true" />}
                          {recusa === RECUSA.outro && <UserX className="h-3.5 w-3.5" aria-hidden="true" />}
                          {recusa === RECUSA.desistida && <LogOut className="h-3.5 w-3.5" aria-hidden="true" />}
                          {recusa === RECUSA.cancelado && <Ban className="h-3.5 w-3.5" aria-hidden="true" />}
                          {etiqueta.texto}
                        </span>
                      )}
                      <span className="text-[11px] text-tinta-fraca">
                        {separadorDe(p) === "terminados" && (p.execucaoEnviadaEm || p.confirmadoEm)
                          ? `concluído ${diaEMes(p.execucaoEnviadaEm ?? p.confirmadoEm)}`
                          : haQuantoTempo(p.actualizadoEm)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {novo && (
                      /*
                        VERDE WHATSAPP, E A VIBRAR.

                        "Remover a bolinha branca que pisca e colocá-lo para
                        vibrar na cor verde WhatsApp."

                        O ponto a piscar era uma luz; a vibração é um aviso — e
                        é assim que se lê uma notificação que acabou de chegar.
                        O verde é o mesmo do botão de WhatsApp que ele já tem no
                        detalhe, por isso a cor não é nova para ele: já quer
                        dizer "alguém falou contigo".

                        O ritmo está em `globals.css`: dois décimos de tremor a
                        cada três segundos, e parado o resto do tempo.

                        A palavra vai no tinta do WhatsApp, e não a branco.
                        Branco sobre este verde dá 1,98:1 — o globals.css já o
                        proíbe nos botões. Pedia `text-white` e saía quase
                        preto, porque a regra do `bg-white` pintava todos os
                        span do cartão; corrigida ela, o que era acaso fica
                        escrito.
                      */
                      <span className="distintivo-novo inline-flex rounded-full bg-[#25D366] px-2 py-0.5 text-xs font-bold text-whatsapp-tinta">
                        novo
                      </span>
                    )}
                    {estado && !recusa && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${estado.cls}`}>
                        {estado.texto}
                      </span>
                    )}
                    {/*
                      `whitespace-nowrap` em cada um: nenhum distintivo pode
                      partir a meio da palavra num telemóvel de 360 px, que é
                      onde ele lê isto. Onde a palavra não cabia, entrou o
                      número — «3 fotos», e não «3 fotografias».
                    */}
                    {sinais.map((sinal) => (
                      <span
                        key={sinal.chave}
                        className={`flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-bold ${sinal.cls}`}
                      >
                        <span aria-hidden="true">{sinal.emoji}</span>
                        {sinal.texto}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    {/*
                      `flex-wrap` TAMBEM AQUI DENTRO.
                      O `flex-wrap` do <p> de fora nao resolve nada por dentro
                      deste <span>: os dois textos ficavam presos a mesma
                      linha e partiam-se em colunas paralelas — «Algueirao-Mem
                      · menos de 1» numa, «Martinskm» na outra.
                    */}
                    <span className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {p.city ?? "—"}
                      {/*
                        A pergunta que ele faz primeiro. "Oeiras" não diz se
                        são 10 km ou 60, e é essa diferença que decide se vale
                        a pena responder — por isso vai aqui, na lista, antes
                        de ele abrir seja o que for.
                      */}
                      {p.distanciaKm != null && (
                        <span className="text-tinta-fraca">
                          {" · "}
                          {distanciaPorExtenso(p.distanciaKm)}
                        </span>
                      )}
                    </span>
                    {(p.dataCombinada || p.dataAgendada || p.urgency) && (
                      /*
                        O DIA, e não a palavra congelada.
                        Ver `quando-e-o-trabalho`: «Amanhã» só aparece quando é
                        mesmo amanhã. Quando o dia já passou vai a vermelho, que
                        é a única forma de ele reparar sem abrir — mas só no que
                        ainda está nas mãos dele (`diaSemPeso`).
                      */
                      <span
                        className={`flex flex-wrap items-center gap-x-1 gap-y-0.5 ${
                          quando.passou && !diaSemPeso(p) ? "font-semibold text-rose-600" : ""
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {quando.curto}
                        {quando.hora && (
                          <span className="text-tinta-fraca">{` · ${quando.hora}`}</span>
                        )}
                      </span>
                    )}
                  </p>
                  {/*
                    A BARRA DA CONCORRÊNCIA.

                    "Uma barra que começa verde e, se for preenchida, fica
                    vermelha — vai mudando o tom mediante a quantidade de
                    propostas que o pedido tem: de 0 verde a 7 vermelho."

                    Fina, larga e sem moldura: é para ser lida pelo canto do
                    olho enquanto ele percorre a lista, e não para ser
                    estudada. O texto ao lado não é enfeite — um em cada doze
                    homens não distingue verde de vermelho, e sem o número
                    esta barra não lhes dizia nada.
                  */}
                  {concorrencia && (
                    <div className="mt-2 flex items-center gap-2">
                      <div
                        className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"
                        role="img"
                        aria-label={`Concorrência: ${concorrencia.texto}`}
                      >
                        <div
                          className={`h-full rounded-full transition-all ${concorrencia.cls}`}
                          style={{ width: `${Math.max(concorrencia.porCento, 3)}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-slate-500">
                        {concorrencia.texto}
                      </span>
                    </div>
                  )}
                  {/*
                    A DESCRIÇÃO SAIU DAQUI.

                    "Remova a descrição, isso ele vê quando abrir o pedido."

                    Esteve cá por uma boa razão — «Recolha de móveis» pode ser
                    um sofá à porta ou uma casa inteira ao quinto andar — mas
                    duas linhas de texto corrido no meio do cartão eram a
                    mancha onde o olho encalhava. Quem percorre vinte cartões
                    não lê parágrafos: procura um motivo para parar, e o motivo
                    são o dinheiro, a distância e a fotografia.

                    A fotografia passou a ter 112 px e responde à mesma
                    pergunta mais depressa do que o texto respondia. A
                    descrição inteira está no pedido, a um toque.
                  */}
                  {/*
                    QUEBRA DE LINHA, OU O TEXTO LÊ-SE NA VERTICAL.

                    "Ajuste a adaptação do site ao telemóvel."

                    Esta linha tem cinco filhos — ícone, valor, «por carga»,
                    «já com a taxa, sem IVA» e o €/km — e não tinha
                    `flex-wrap`. Num ecrã de 360 px, que é onde estão 82% das
                    visitas, o flex espremia o texto até uma coluna de UMA
                    PALAVRA de largura:

                        já
                        com
                        a
                        taxa,
                        sem
                        IVA

                    `flex-wrap` deixa-o passar para a linha de baixo inteiro,
                    e `items-center` alinha os distintivos pelo meio em vez de
                    os pendurar pela linha de base quando eles caem.
                  */}
                  {valorFinal && (
                    <div className="mt-2">
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <span className="text-[11px] font-semibold text-tinta-fraca">{O_CLIENTE_PAGA_LHE}</span>
                        <span className="text-xl font-extrabold tabular-nums text-slate-900">
                          {euros(valorFinal.clientePaga)}
                          {sufixoDe(p)}
                        </span>
                        <span className="whitespace-nowrap text-[11px] text-tinta-fraca">
                          {textosDoValorFinal(valorFinal, sufixoDe(p)).semIvaAoLado}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-baseline gap-x-1.5">
                        <HandCoins className="h-4 w-4 shrink-0 self-center text-emerald-600" aria-hidden="true" />
                        <span className="text-[11px] font-bold text-emerald-600">{FICA_PARA_SI.toLowerCase()}</span>
                        <span className="text-base font-bold tabular-nums text-emerald-600">
                          {euros(valorFinal.ficaParaSi)}
                          {sufixoDe(p)}
                        </span>
                        {estimadoDe(p, valorFinal.clientePaga) && (
                          <span className="whitespace-nowrap text-[11px] font-semibold text-tinta-fraca">
                            total {estimadoDe(p, valorFinal.clientePaga)}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                    {!valorFinal && <HandCoins className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />}
                    {/*
                      O DINHEIRO É SEMPRE VERDE.

                      "Coloque a cor dos valores a ser pago na cor verde."

                      Era verde só depois de fechado e preto enquanto estava
                      por decidir — mas é ao percorrer a lista que ele procura
                      o número, e era exactamente aí que ele não saltava. O
                      ícone já era verde ao lado de um valor preto, o que é
                      pior do que qualquer das duas escolhas.

                      É a mesma cor do detalhe, que sempre foi verde: o número
                      deixa de mudar de cor entre o cartão e o ecrã de dentro.
                    */}
                    {!valorFinal && (
                      <span className="text-lg font-bold text-emerald-600">
                        {euros(fechado ? p.recebeSeFechado : (valorEmCima ?? p.recebeSeAceitar))}
                        {sufixoDe(p)}
                      </span>
                    )}
                    {!valorFinal && estimadoDe(p, fechado ? p.recebeSeFechado : (valorEmCima ?? p.recebeSeAceitar)) && (
                      <span className="whitespace-nowrap text-[11px] font-semibold text-tinta-fraca">
                        total {estimadoDe(p, fechado ? p.recebeSeFechado : (valorEmCima ?? p.recebeSeAceitar))}
                      </span>
                    )}
                    {fechado && lerBase(p.baseDoPreco) === "hora" && p.porHora?.confirmadas && (
                      <span className="whitespace-nowrap text-[11px] font-semibold text-tinta-fraca">total das horas</span>
                    )}
                    {!fechado && valorEmCima != null && (
                      <span className="whitespace-nowrap rounded-md border border-cyan-200 bg-cyan-50 px-1.5 py-0.5 text-[11px] font-bold text-cyan-800">
                        {/*
                          Dois nomes para dois números diferentes. Chamar
                          «sugestão» ao valor que a CLYON pôs convidava-o a
                          descontá-lo; chamar «valor CLYON» à conta feita para
                          ele prometia um número que ninguém lhe garantiu.
                        */}
                        {/* Num trabalho CLYON o número é fixo: não se desconta, não se propõe. */}
                        {p.ofertaClyon ? "valor fixo · CLYON" : p.mudancaEscolhida ? "a sua hora · recebe" : p.valorDaClyon != null ? "valor CLYON" : "sugestão CLYON"}
                      </span>
                    )}
                    {/*
                      A UNIDADE COLADA AO NUMERO.
                      Um "150 EUR" sozinho tanto e o trabalho todo como cada
                      viagem ao aterro, e a diferenca so aparece no fim -- com
                      o trabalho ja feito. Ver `base-do-preco.ts`.
                    */}
                    {ePorUnidade(lerBase(p.baseDoPreco)) && !(fechado && p.porHora?.confirmadas) && (
                      <span className="whitespace-nowrap rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-bold text-amber-800">
                        {etiquetaDaBase(lerBase(p.baseDoPreco))}
                      </span>
                    )}
                    {/*
                      E O QUE UMA CARGA VALE NA CARRINHA DELE.

                      «por carga» diz a unidade, mas nao diz de quem: o valor
                      escrito e o de uma carrinha grande, e quem tem a pequena
                      faz o mesmo trabalho em duas viagens e meia. Um «~150,00 €/
                      carga · 2 cargas e meia» ao lado do numero grande e a
                      diferenca entre decidir com a conta feita e decidir de
                      cabeca — e e de cabeca que ela sai errada.

                      O til nao e enfeite: o numero de viagens e uma estimativa,
                      e prometer «2,5 cargas» exactas seria prometer o que
                      ninguem sabe antes de carregar. Ver `carga-da-carrinha.ts`.
                    */}
                    {p.cargaNaSuaCarrinha && (
                      <span
                        className="whitespace-nowrap rounded-md border border-amber-300 bg-white px-1.5 py-0.5 text-[11px] font-bold text-amber-900"
                        title={p.cargaNaSuaCarrinha.texto}
                      >
                        {p.cargaNaSuaCarrinha.curto}
                      </span>
                    )}
                    {/*
                      Num trabalho CLYON o número grande são os ganhos estimados (o valor
                      menos a taxa da CLYON), e o valor do trabalho vai ao lado — 08-10-2026.
                    */}
                    {valorFinal ? null : p.ofertaClyon ? (
                      <span className="whitespace-nowrap text-[11px] text-tinta-fraca">
                        ganhos estimados{p.valorFixo != null ? ` · trabalho de ${euros(p.valorFixo)}` : ""}
                      </span>
                    ) : (
                      <span className="whitespace-nowrap text-[11px] text-tinta-fraca">
                        já com a taxa, sem IVA
                      </span>
                    )}
                    {/*
                      A CONTA QUE ELE FAZ DE CABEÇA, ESCRITA.
                      304 € em Campolide, a 39 km, dão 7,8 €/km.
                      123,50 € em Setúbal, a 6 km, dão 20,6 €/km.
                      O barato é o melhor negócio, e a lista mostrava o contrário.
                    */}
                    {porKm && (
                      <span
                        className={`whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                          quente ? "bg-orange-50 text-orange-700" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {porKm}
                      </span>
                    )}
                    {/*
                      A CONTA DELE, EM SEGUNDO PLANO.
                      O número grande é o da CLYON; este diz-lhe se, com os
                      quilómetros e os custos DELE, aquilo compensa. Só aparece
                      quando os dois existem e discordam — repetir o mesmo
                      número duas vezes na mesma linha não informa ninguém.
                    */}
                    {p.valorDaClyon != null &&
                      sugestaoAberta != null &&
                      Math.abs(sugestaoAberta.recebeSePropuser - p.valorDaClyon) >= 1 && (
                        <span className="whitespace-nowrap text-[11px] text-tinta-fraca">
                          para os seus custos, sugeria {euros(sugestaoAberta.recebeSePropuser)}
                          {sufixoDe(p)}
                        </span>
                      )}
                  </div>
                </div>
              </div>
            </button>
            {/*
              ARQUIVAR SAIU DO CARTÃO — vive dentro do pedido.

              "Remova o botão arquivar aqui; esse botão deve estar apenas ao
              abrir o pedido."

              Estava em posição absoluta no canto de cada cartão, e cobrava
              caro por isso: obrigava a reservar-lhe dezasseis pixéis de altura
              em TODOS os cartões — `pb-16` —, uma faixa branca por baixo do
              dinheiro que não servia para mais nada. Numa lista de vinte
              trabalhos, era um terço do ecrã gasto a mostrar vinte vezes o
              mesmo botão que ele usa uma vez por semana.

              E era um botão a mais numa superfície que é toda ela um botão:
              o cartão abre ao toque, e ter um gesto destrutivo ao lado do
              gesto normal é a maneira mais rápida de alguém arquivar um
              trabalho que queria ver.

              O botão continua onde faz sentido, com espaço para explicar o
              que leva com ele — no ecrã do pedido aberto.
            */}
            </div>
            </Fragment>
          );
        })}
      </div>
    </>
  );
}

// ── Arrumar ─────────────────────────────────────────────────────────────────

/** Ainda há negociação a decorrer? Arquivar isto tem de a fechar primeiro. */

// ── O detalhe ───────────────────────────────────────────────────────────────

function DetalheDoTrabalho({
  pedido,
  onVoltar,
  onRecarregar,
  onAbrirSeccao,
}: {
  pedido: Pedido;
  onVoltar: () => void;
  onRecarregar: () => void;
  onAbrirSeccao?: (caminho: "faturacao" | "banco") => void;
}) {
  /** d41: sem os dados para receber não pode aceitar nem propor — o servidor diz porquê e para onde ir. */
  const impedimento = pedido.podePropor && !pedido.podePropor.pode ? pedido.podePropor : null;
  const [nota, setNota] = useState("");
  /** Qual foto está aberta em ecrã inteiro, ou null. */
  const [aVer, setAVer] = useState<{ lista: string[]; i: number } | null>(null);
  /**
   * Em que fotografia do carrossel ele está.
   *
   * Sai do `scroll` e serve só para o contador e as bolinhas — o carrossel em
   * si é o browser a fazer o seu trabalho, com `snap`. Guardar a posição em
   * estado e mandar no `scrollLeft` a partir daqui dava uma segunda verdade
   * sobre onde ele está, e as duas discordavam a meio de um gesto.
   */
  const [fotoAVer, setFotoAVer] = useState(0);
  /**
   * Se o mapa chegou.
   *
   * Sem chave da Google configurada, a rota responde 204 — e um 204 no `src`
   * de uma imagem não é "nada": é o ícone de imagem partida, com o texto
   * alternativo ao lado. Pior do que não ter mapa nenhum.
   */
  const [semMapa, setSemMapa] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");
  /** O «Obrigado…» de quem acabou de marcar como feito — a frase vem da rota. */
  const [obrigado, setObrigado] = useState("");
  const [aArrumar, setAArrumar] = useState(false);
  const [erroAoArrumar, setErroAoArrumar] = useState("");

  /*
   * ARQUIVAR, AQUI DENTRO.
   *
   * "Quando ele abrir o pedido deve poder fazer isso, para não poluir a
   * tela se não tiver interesse." O botão da lista já existia para os
   * separadores fechados; passou a existir em todos, e passou a existir
   * também aqui, onde ele acabou de ler o pedido e decidiu que não é para
   * ele. Depois de arrumar volta-se à lista — o que se arrumou não fica
   * aberto à frente.
   */
  async function arrumar() {
    const arquivar = !pedido.arquivadoEm;
    if (arquivar && !confirmarArrumacao(pedido)) return;
    setAArrumar(true);
    setErroAoArrumar("");
    try {
      if (await arrumarTrabalho(pedido, arquivar)) {
        onRecarregar();
        onVoltar();
      } else {
        setErroAoArrumar("Não foi possível arquivar. Tente outra vez.");
      }
    } catch {
      setErroAoArrumar("Erro de rede.");
    } finally {
      setAArrumar(false);
    }
  }

  /*
   * O DIA QUE ELE ACABOU DE MARCAR, ANTES DE A BASE O DEVOLVER — 01-10-2026.
   *
   * O «Marcar» avisa aqui com a data nova no momento do clique (`onMudou`), e
   * o dia lá em cima muda logo, em vez de esperar pela rota e pelo
   * recarregamento do painel inteiro. Se a gravação falhar, o «Marcar» devolve
   * o valor de antes. `undefined` quer dizer «sem desvio: vale o que veio da
   * base»; `null` é «desmarcado».
   */
  const [combinadaAgora, setCombinadaAgora] = useState<string | null | undefined>(undefined);
  /* Quando a lista chega com o mesmo instante, o desvio deixa de ser preciso. */
  useEffect(() => {
    if (combinadaAgora === undefined) return;
    const daBase = pedido.dataCombinada ? new Date(pedido.dataCombinada).getTime() : null;
    const local = combinadaAgora ? new Date(combinadaAgora).getTime() : null;
    if (daBase === local) setCombinadaAgora(undefined);
  }, [pedido.dataCombinada, combinadaAgora]);

  const doCliente = fotosDe(pedido.filesJson);
  const prova = provaDe(pedido.provaJson);
  const fechado = pedido.estado === "acordada";
  /* O dia e a hora, para ele ver se lhe cabe na agenda. O combinado ganha. */
  const dataCombinada = combinadaAgora === undefined ? pedido.dataCombinada : combinadaAgora;
  const quandoDoPedido = quandoEOTrabalho({ ...pedido, dataCombinada });
  // Num trabalho já feito ou perdido, o dia passado não é atraso nem há nada a combinar.
  const semPeso = diaSemPeso(pedido);
  const diaAtrasado = quandoDoPedido.passou && !semPeso;
  /* O que o cliente pediu, para se ver quando o combinado é outro dia. */
  const pedidoPeloCliente =
    quandoDoPedido.origem === "combinada" ? quandoEOTrabalho({ ...pedido, dataCombinada: null }) : null;

  /*
   * AS FOTOGRAFIAS SÃO OPCIONAIS — 26-10-2026 (d22). *«Remova o envio de
   * imagens para confirmar, mas explique que será um colega a confirmar se o
   * trabalho realmente foi feito ou não com o cliente.»* — o dono.
   *
   * Depois de marcar, fica-se no trabalho a ler o «Obrigado…» (vem da rota,
   * que é a mesma frase que a app mostra), em vez de voltar à lista sem dizer
   * nada; o recarregamento põe o trabalho em «à espera».
   */
  async function marcarFeito() {
    setAEnviar(true);
    setErro("");
    try {
      const res = await fetch("/api/profissionais/trabalho", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          negociacaoId: pedido.negociacaoId,
          nota,
        }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível.");
        return;
      }
      setObrigado(typeof dados.mensagem === "string" && dados.mensagem ? dados.mensagem : OBRIGADO_DEPOIS_DE_FEITO);
      onRecarregar();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  /*
   * d204 (03-12-2026): A FOLHA PRIMEIRO, NO DIA DO TRABALHO. Contratado, o dia
   * chegou e as horas estão por marcar: o pedido abre na folha (o servidor
   * decide, `porHora.abrirNaFolha`); o resto do pedido fica por baixo.
   */
  const naFolha = fechado && pedido.porHora?.abrirNaFolha === true;
  const folhaDoTrabalho = (
    <>
      {fechado && pedido.porHora && (pedido.porHora.podeMarcar || pedido.porHora.marcadas) && pedido.porHora.folha && (
        <FolhaDaMudanca pedido={pedido} onGravou={onRecarregar} />
      )}
      {fechado && pedido.porHora && (pedido.porHora.podeMarcar || pedido.porHora.marcadas) && !pedido.porHora.folha && (
        <HorasDoTrabalho pedido={pedido} onGravou={onRecarregar} />
      )}
    </>
  );

  return (
    <>
      <CabecalhoDeEcra titulo={servicoDe(pedido)} onVoltar={onVoltar} />

      {naFolha && (
        <div id="folha-do-trabalho" className="mb-4">
          <p className="text-sm font-bold text-cyan-900">{HOJE_E_O_DIA_DA_FOLHA}</p>
          {folhaDoTrabalho}
        </div>
      )}

      {/* d41: o impedimento no topo — a frase vem do servidor, a mesma da app Pro. */}
      {impedimento && !fechado && (
        <section role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-semibold leading-relaxed text-red-800">{impedimento.motivo}</p>
          {impedimento.atalho && onAbrirSeccao && (
            <button
              type="button"
              onClick={() => onAbrirSeccao(impedimento.atalho!.caminho === "faturacao" ? "faturacao" : "banco")}
              className="mt-2 inline-flex min-h-[44px] items-center rounded-xl bg-red-700 px-4 text-sm font-bold text-white transition hover:bg-red-600"
            >
              {impedimento.atalho.rotulo}
            </button>
          )}
        </section>
      )}

      {/* O que o cliente enviou, em grande. É por aqui que se decide o preço. */}
      {doCliente.length > 0 && (
        <section className="mb-4">
          {/*
            UM CARROSSEL, E NÃO UMA FOTO COM MINIATURAS POR BAIXO.

            "Ao abrir o pedido quero a primeira imagem já aberta e as demais em
            forma de carrossel, só puxa para o lado para ver." — 12-09-2026.

            Estava uma fotografia em grande e as outras numa grelha de
            quadradinhos de quatro colunas. Num pedido com dez fotografias, as
            nove seguintes eram selos de 70 px onde não se vê o que interessa —
            se o sofá está desmontado, se o corredor tem degraus — e obrigavam
            a abrir o visor em ecrã inteiro nove vezes para ver o mesmo que um
            dedo mostra num gesto.

            Todas com o mesmo tamanho da primeira, encostadas de lado. `snap`
            para cada uma parar direita: um carrossel que fica a meio entre
            duas fotografias lê-se como uma avaria.

            AS FOTOS INTEIRAS, SEM CORTAR. Estava com `object-cover` e ficava
            recortada em cima e em baixo — e o que fica fora do enquadramento é
            o que faz a viagem render menos do que devia. Fundo escuro porque
            uma foto ao alto deixa faixas dos lados, e cinzento-claro faz
            parecer que falta lá alguma coisa.
          */}
          <div className="relative">
            <div
              onScroll={(e) => {
                const el = e.currentTarget;
                const largura = el.clientWidth || 1;
                setFotoAVer(Math.min(doCliente.length - 1, Math.round(el.scrollLeft / largura)));
              }}
              className="scrollbar-hide flex snap-x snap-mandatory overflow-x-auto rounded-2xl bg-slate-900 ring-1 ring-slate-200"
            >
              {doCliente.map((f, i) => (
                <button
                  key={f.url}
                  type="button"
                  onClick={() => setAVer({ lista: doCliente.map((x) => x.url), i })}
                  className="block w-full shrink-0 snap-center"
                  aria-label={`Abrir fotografia ${i + 1} de ${doCliente.length} em ecrã inteiro`}
                >
                  {/*
                    Um PDF de reportagem fotográfica não cabe num `<img>`: aqui
                    mostra-se a ficha, e o toque abre-o no visor por cima.
                  */}
                  <Miniatura
                    url={f.url}
                    nome={f.name}
                    className="mx-auto h-64 w-full"
                    encaixe="inteira"
                    tamanho="(max-width: 640px) 100vw, 640px"
                    prioridade={i === 0}
                  />
                </button>
              ))}
            </div>

            {doCliente.length > 1 && (
              /*
                O CONTADOR NO CANTO, e não só as bolinhas.

                As bolinhas dizem ONDE ele está; o número diz QUANTAS faltam —
                e é a segunda que decide se vale a pena continuar a puxar. Com
                dez fotografias, dez bolinhas não se contam de relance.
              */
              <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-slate-900/70 px-2 py-0.5 text-[11px] font-semibold text-white">
                {fotoAVer + 1} / {doCliente.length}
              </span>
            )}
          </div>

          {doCliente.length > 1 && (
            <div className="mt-2 flex items-center justify-center gap-1.5">
              {doCliente.map((f, i) => (
                <span
                  key={f.url}
                  aria-hidden="true"
                  className={`h-1.5 rounded-full transition-all ${
                    i === fotoAVer ? "w-4 bg-slate-700" : "w-1.5 bg-slate-300"
                  }`}
                />
              ))}
            </div>
          )}

          <p className="mt-1.5 text-center text-xs text-slate-500">
            Toque para ver em ecrã inteiro
            {doCliente.length > 1 && " · puxe para o lado para ver as outras"}
          </p>
        </section>
      )}

      <section className="rounded-2xl border border-[#E2EEF3] bg-white p-4 shadow-sm">
        {/*
          O QUE O CLIENTE ESCREVEU — a linha mais importante do cartão.

          "Vamos destacar melhor a descrição com uma cor diferente, está muito
          sumido no meio de tudo." — 17-09-2026. Tinha razão: saía em
          `text-sm text-slate-700`, um passo de cinzento acima da lista de
          baixo e nem isso ao lado da caixa do acesso. A frase que decide o
          preço — «tenho uma cama e um colchão» — lia-se como uma etiqueta.

          Passa a ter painel próprio, na cor da marca: barra à esquerda,
          fundo claro e o texto em `tinta`, maior e mais carregado do que tudo
          o resto. Quem abre o cartão lê primeiro o que há para levar, e só
          depois onde e quando.

          `break-words` — o `whitespace-pre-line` quebra em espaços mas NUNCA
          dentro de uma palavra. Uma ligação do OLX ou um email transbordava o
          cartão, e o que passava dos 360 px era cortado pelo `overflow-x:
          hidden` da página, sem rolamento que o recuperasse.
        */}
        {pedido.description?.trim() ? (
          <div className="rounded-xl border-l-[3px] border-acao bg-[#EAF6F9] px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-acao">
              O que o cliente pede
            </p>
            <p className="mt-1 whitespace-pre-line break-words text-[15px] font-semibold leading-relaxed text-tinta">
              {pedido.description}
            </p>
          </div>
        ) : (
          /*
            SEM DESCRIÇÃO É UM AVISO, e por isso fica âmbar e não na cor da
            marca: aqui não há nada para ler, há uma coisa a fazer antes de
            propor um valor.
          */
          <div className="rounded-xl border-l-[3px] border-amber-400 bg-amber-50 px-3.5 py-3">
            <p className="text-sm leading-relaxed text-amber-800">
              O cliente não escreveu uma descrição. Veja as fotografias, e se
              faltar alguma coisa para dar um preço justo, peça à CLYON antes de
              propor.
            </p>
          </div>
        )}
        {/*
          O PEDIDO E O CLIENTE, LOGO ABAIXO DO QUE ELE PEDE.

          *«Abaixo da descrição deve ter todos os dados do pedido/cliente —
          deve mostrar o nome e o número do pedido.»* — 29-09-2026.

          O nome e o telefone já existiam, mas lá em baixo, em «Onde e com
          quem», depois do aviso de combinar, do mapa e dos botões. E o número
          do pedido não aparecia em lado nenhum — que é justamente o que se diz
          quando se liga à CLYON: «é o #487». Sem ele, a conversa começa por
          descrever o trabalho até se perceber qual é.

          O NÚMERO APARECE SEMPRE; O CLIENTE SÓ QUANDO O TRABALHO É DELE E ESTÁ
          POR FAZER. É a mesma regra de «Onde e com quem» (16-09-2026): nome,
          telefone e morada são dados que se recebem PARA FAZER o trabalho.
          Antes de ser contratado não há motivo para os ter; depois de
          confirmado, o motivo acabou.
        */}
        {(() => {
          const verCliente =
            fechado && pedido.fase !== "confirmado" && pedido.fase !== "pago";
          return (
            <div className="mt-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                O pedido
              </p>
              <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-slate-500">Número</dt>
                <dd className="font-bold text-tinta">#{pedido.pedidoId}</dd>
                {verCliente && pedido.contactoNome && (
                  <>
                    <dt className="text-slate-500">Cliente</dt>
                    <dd className="font-semibold text-tinta">{pedido.contactoNome}</dd>
                  </>
                )}
                {verCliente && pedido.contactoTelefone && (
                  <>
                    <dt className="text-slate-500">Telemóvel</dt>
                    <dd>
                      <a
                        href={`tel:${pedido.contactoTelefone.replace(/\s/g, "")}`}
                        className="font-semibold text-acao underline decoration-acao/30 underline-offset-2"
                      >
                        {pedido.contactoTelefone}
                      </a>
                    </dd>
                  </>
                )}
                {/* d211: outra pessoa a contactar no dia, quando o cliente a deu. */}
                {verCliente && pedido.segundoContactoTelefone && (
                  <>
                    <dt className="text-slate-500">Segundo contacto</dt>
                    <dd>
                      {pedido.segundoContactoNome && <span className="font-semibold text-tinta">{pedido.segundoContactoNome} · </span>}
                      <a
                        href={`tel:${pedido.segundoContactoTelefone.replace(/\s/g, "")}`}
                        className="font-semibold text-acao underline decoration-acao/30 underline-offset-2"
                      >
                        {pedido.segundoContactoTelefone}
                      </a>
                    </dd>
                  </>
                )}
                {verCliente && pedido.morada && (
                  <>
                    <dt className="text-slate-500">Morada</dt>
                    <dd className="break-words font-medium text-tinta">{pedido.morada}</dd>
                  </>
                )}
              </dl>
              {!fechado && (
                <p className="mt-1.5 text-xs text-slate-500">
                  O nome, o telefone e a morada do cliente aparecem aqui quando o trabalho for seu.
                </p>
              )}
            </div>
          );
        })()}

        <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
          <li className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            {pedido.city ?? "—"}
          </li>
          {/*
            QUANDO É — o dia, e a hora quando ela existe.

            "O pedido no feed diz que o cliente deseja que seja recolhido
            amanhã, mas ao clicar ele deveria mostrar a data e horário para o
            parceiro ver se faz sentido na sua agenda."

            Aqui dentro há espaço para a frase inteira: «Amanhã, sábado, 29 de
            agosto, às 11:00». Na lista fica só o dia. O que nunca acontece é
            inventar-se uma hora — quando ninguém a marcou, diz-se isso.
          */}
          <li className="flex items-start gap-2">
            <Clock
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                diaAtrasado ? "text-rose-500" : "text-slate-400"
              }`}
              aria-hidden="true"
            />
            <span>
              <span
                className={
                  diaAtrasado ? "font-semibold text-rose-700" : "font-medium text-tinta"
                }
              >
                {quandoDoPedido.dia}
                {quandoDoPedido.hora && `, às ${quandoDoPedido.hora}`}
              </span>
              {quandoDoPedido.aviso && !semPeso && (
                <span
                  className={`block text-xs ${
                    diaAtrasado ? "text-rose-600" : "text-slate-500"
                  }`}
                >
                  {quandoDoPedido.aviso}
                </span>
              )}
              {/* d35: o pedido cai em dias que marcou como indisponíveis. */}
              {pedido.indisponibilidadeNoPedido && (
                <span className="block text-xs font-medium text-amber-700">{pedido.indisponibilidadeNoPedido}</span>
              )}
              {/*
                O que o cliente pediu fica à vista quando o combinado é outro:
                é essa diferença que diz que o trabalho mudou de dia.
              */}
              {pedidoPeloCliente &&
                (pedidoPeloCliente.origem === "marcada" || pedidoPeloCliente.origem === "deduzida") &&
                `${pedidoPeloCliente.dia}${pedidoPeloCliente.hora ?? ""}` !==
                  `${quandoDoPedido.dia}${quandoDoPedido.hora ?? ""}` && (
                  <span className="block text-xs text-slate-500">
                    O cliente tinha pedido: {pedidoPeloCliente.dia.charAt(0).toLowerCase()}
                    {pedidoPeloCliente.dia.slice(1)}
                    {pedidoPeloCliente.hora && `, às ${pedidoPeloCliente.hora}`}
                  </span>
                )}
            </span>
          </li>
          {/*
            «O CLIENTE PRECISA DE FATURA» SAIU — 01-10-2026. Há factura em
            todas as vendas, e é a parceira que a emite: não é assunto do
            profissional, e a linha fazia-o pensar que era ele a passá-la.
          */}
          {pedido.precisaGuiaTransporte && (
            <li className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              O cliente precisa de guia de transporte
            </li>
          )}
        </ul>

        {/*
          O ACESSO — o que decide quanto tempo o trabalho leva.

          Um segundo andar sem elevador e sem sítio para encostar a carrinha
          não é o mesmo trabalho que um rés-do-chão com garagem, e o preço
          que ele propõe devia saber disso. Estes campos já eram perguntados
          ao cliente e já estavam guardados; o que faltava era chegarem aqui.

          Só aparece quando há alguma coisa para dizer: uma caixa a repetir
          "não perguntámos" quatro vezes ensina menos do que caixa nenhuma.
        */}
        {(pedido.floor ||
          emPortugues(ELEVADOR, pedido.hasElevator) ||
          emPortugues(ESTACIONAMENTO, pedido.parkingDistance) ||
          pedido.distanciaKm != null) && (
          <div className="mt-4 rounded-xl bg-[#F4F8FB] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              O acesso
            </p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {pedido.distanciaKm != null && (
                <>
                  <dt className="text-slate-500">Distância</dt>
                  <dd className="font-semibold text-tinta">
                    {/*
                      "de si" dizia onde ele está AGORA; a conta é feita desde
                      a base que ele registou. A frase passa a dizer a verdade.
                    */}
                    {distanciaDaBase(pedido.distanciaKm, pedido.distanciaMedidaPor)}
                  </dd>
                </>
              )}
              {pedido.floor && (
                <>
                  <dt className="text-slate-500">Andar</dt>
                  <dd className="font-medium text-tinta">{andarPorExtenso(pedido.floor) ?? pedido.floor}</dd>
                </>
              )}
              {emPortugues(ELEVADOR, pedido.hasElevator) && (
                <>
                  <dt className="text-slate-500">Elevador</dt>
                  <dd className="font-medium text-tinta">
                    {emPortugues(ELEVADOR, pedido.hasElevator)}
                  </dd>
                </>
              )}
              {emPortugues(ESTACIONAMENTO, pedido.parkingDistance) && (
                <>
                  <dt className="text-slate-500">Estacionar</dt>
                  <dd className="font-medium text-tinta">
                    {emPortugues(ESTACIONAMENTO, pedido.parkingDistance)}
                  </dd>
                </>
              )}
            </dl>
          </div>
        )}

        {/*
          A SEGUNDA PONTA DE UMA MUDANÇA.

          Uma mudança é levar as coisas de A para B, e ele só via o A. Propunha
          um valor sem saber se era para o prédio ao lado ou para o Porto, e
          sem saber se do outro lado havia elevador — que é uma hora inteira de
          diferença. Estava tudo guardado desde o primeiro dia; nunca tinha
          chegado aqui.
        */}
        {/* Também só com a localidade ou o andar do destino (d84): a descrição já não os repete. */}
        {(pedido.moradaDestino || pedido.localidadeDestino || pedido.andarDestino) && (
          <div className="mt-3 rounded-xl bg-[#F4F8FB] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Para onde vai
            </p>
            <p className="mt-1 text-sm font-semibold text-tinta">
              {/* A morada exacta é do trabalho fechado; até lá, a localidade. */}
              {fechado ? pedido.moradaDestino || pedido.localidadeDestino : pedido.localidadeDestino || pedido.moradaDestino}
            </p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {pedido.pessoasNaEquipa != null && (
                <>
                  <dt className="text-slate-500">Equipa</dt>
                  <dd className="font-semibold text-tinta">{pedido.pessoasNaEquipa} pessoas</dd>
                </>
              )}
              {pedido.percursoKm != null && (
                <>
                  <dt className="text-slate-500">Percurso</dt>
                  <dd className="font-semibold text-tinta">
                    cerca de {String(pedido.percursoKm).replace(".", ",")} km daqui para lá
                  </dd>
                </>
              )}
              {pedido.andarDestino && (
                <>
                  <dt className="text-slate-500">Andar</dt>
                  <dd className="font-medium text-tinta">{andarPorExtenso(pedido.andarDestino) ?? pedido.andarDestino}</dd>
                </>
              )}
              {emPortugues(ELEVADOR, pedido.elevadorDestino) && (
                <>
                  <dt className="text-slate-500">Elevador</dt>
                  <dd className="font-medium text-tinta">
                    {emPortugues(ELEVADOR, pedido.elevadorDestino)}
                  </dd>
                </>
              )}
              {emPortugues(ESTACIONAMENTO, pedido.estacionamentoDestino) && (
                <>
                  <dt className="text-slate-500">Estacionar</dt>
                  <dd className="font-medium text-tinta">
                    {emPortugues(ESTACIONAMENTO, pedido.estacionamentoDestino)}
                  </dd>
                </>
              )}
            </dl>
          </div>
        )}

        {/*
          O ENTULHO EM NÚMEROS. Trinta sacos são uma manhã; trezentos são um
          dia inteiro e outro camião. E um saco no chão tem de ser ensacado
          primeiro — mais 30% de tempo, na conta do motor e na vida real.
        */}
        {(pedido.entulhoQuantidade || emPortugues(ESTADO_DO_ENTULHO, pedido.entulhoEstado)) && (
          <div className="mt-3 rounded-xl bg-[#F4F8FB] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              O entulho
            </p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {pedido.entulhoQuantidade && (
                <>
                  <dt className="text-slate-500">Quantidade</dt>
                  <dd className="font-semibold text-tinta">
                    {pedido.entulhoQuantidadeDita ? "≈ " : ""}
                    {pedido.entulhoQuantidade} sacos
                    {/*
                      O cliente falou em metros cúbicos e a conta fê-la a CLYON
                      (1 m³ ≈ 40 sacos). Diz-se as duas coisas: um número
                      convertido sem a origem à vista é um número que ninguém
                      sabe de onde veio.
                    */}
                    {pedido.entulhoQuantidadeDita && (
                      <span className="block text-xs font-normal text-slate-500">
                        o cliente disse «{pedido.entulhoQuantidadeDita}»
                      </span>
                    )}
                  </dd>
                </>
              )}
              {emPortugues(ESTADO_DO_ENTULHO, pedido.entulhoEstado) && (
                <>
                  <dt className="text-slate-500">Estado</dt>
                  <dd className="font-medium text-tinta">
                    {emPortugues(ESTADO_DO_ENTULHO, pedido.entulhoEstado)}
                  </dd>
                </>
              )}
            </dl>
          </div>
        )}
      </section>

      {/*
        O QUE FAZER AGORA, e é a primeira coisa que ele lê.

        "Na tela do pro após sua proposta ser aceite deve aparecer uma mensagem
        pedindo para que ele entre em contato com o cliente para ajustar data e
        horário o mais rápido possível. Essa mensagem também deve pedir para o
        cliente sempre que for tratar de valores falar diretamente com a CLYON."

        Ser contratado não é o fim de nada: é o princípio de um telefonema que
        alguém tem de fazer. Sem esta linha, o trabalho ficava à espera de que
        um dos dois se lembrasse — e quem espera é sempre o cliente, que acabou
        de pagar e não sabe quando é.

        A SEGUNDA METADE É A QUE PROTEGE OS DOIS. Um valor combinado de boca à
        porta fica fora da plataforma: sem registo, sem dinheiro cativo, sem
        nada a que agarrar se depois houver discussão. Quando o orçamento muda
        no local — e muda —, o caminho é dizer à CLYON, que corrige o valor e o
        cliente vê a diferença no ecrã dele.

        Só aparece enquanto há trabalho por fazer. Depois de feito, é ruído.
      */}
      {fechado && pedido.fase === "a_executar" && (
        <section className="mt-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-amber-900">
            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />O trabalho é seu — combine já
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-amber-900">
            Ligue {pedido.contactoNome ? `a ${pedido.contactoNome}` : "ao cliente"} o mais
            depressa possível para acertar o dia e a hora. É a parte que ele está à espera,
            e quanto mais cedo ficar marcado, menos hipóteses há de o trabalho se atrasar.
          </p>
          {/*
            O VALOR QUE MUDA NO LOCAL — UMA SÓ REGRA (28-10-2026, d7). O painel
            não tem o ajuste do valor (só a app), e por isso diz onde o pedir: na
            app CLYON Pro, ou pelo WhatsApp. As duas frases vêm de
            `ajuste-no-local.ts`, as mesmas que a app usa.
          */}
          <div className="mt-2.5 rounded-lg border border-amber-400 bg-white/70 px-3 py-2 text-sm leading-relaxed text-amber-900">
            <p className="font-semibold">{VALOR_QUE_MUDA_NO_LOCAL}</p>
            {/* d204: no dia do trabalho (ou depois do «Cheguei»), o ajuste também no painel. */}
            {pedido.negociacaoId && pedido.ajuste && (pedido.chegouEm || pedido.diaDoTrabalhoChegou) ? (
              <AjusteNoPainel pedido={pedido} onGravou={onRecarregar} />
            ) : null}
            <p className="mt-1">
              {AJUSTE_FORA_DA_APP}{" "}
              <a
                href={WHATSAPP_DA_CLYON}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline underline-offset-2"
              >
                Abrir o WhatsApp
              </a>
            </p>
          </div>

          {/*
            EM QUE PÉ ESTÁ O DINHEIRO — ANTES DE ELE SAIR DE CASA.

            Decisão de 17-09-2026: *«vê que está por pagar e decide»*. Não se
            bloqueia o trabalho; dá-se-lhe a informação no momento em que ela
            serve para alguma coisa, que é antes de pegar na furgoneta.

            `null` é «a plataforma ainda não cobra» e não mostra nada — mostrar
            «não pago» nesse estado era alarmar todos os profissionais de uma
            vez por uma pergunta que ainda não existe.
          */}
          {pedido.clientePagou === true && (
            <p className="mt-2.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-semibold leading-relaxed text-emerald-900">
              O cliente já pagou à CLYON. O valor está cá e é seu assim que ele confirmar que o
              trabalho está feito.
            </p>
          )}
          {/*
            TRANSFERÊNCIA A CAMINHO — 02-11-2026 (dono). Num pagamento por
            transferência o dinheiro leva dias: o parceiro sabe que vem, e que
            não deve começar antes de a CLYON a dar por recebida.
          */}
          {pedido.clientePagou === false && pedido.pagamentoACaminho === "transferencia" && (
            <p className="mt-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-900">
              <strong className="font-semibold">{O_PAGAMENTO_VEM_A_CAMINHO_POR_TRANSFERENCIA.titulo}</strong>{" "}
              {O_PAGAMENTO_VEM_A_CAMINHO_POR_TRANSFERENCIA.texto}
            </p>
          )}
          {pedido.clientePagou === false && pedido.pagamentoACaminho !== "transferencia" && (
            <p className="mt-2.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-700">
              <strong className="font-semibold">O cliente ainda não pagou à CLYON.</strong> Pode ir
              fazer o trabalho — mas o valor só passa a seu quando o pagamento entrar. Se preferir
              esperar, diga-nos e falamos com ele.
            </p>
          )}

          {/*
            E AQUI GRAVA-SE O QUE FICOU COMBINADO.

            "Também deve ter a opção do pro corrigir a sua agenda, podendo
            alterar horário e data."

            Está dentro do «combine já» de propósito: dizer-lhe para ligar e
            depois mandá-lo procurar noutro ecrã onde apontar o resultado é
            perder metade das marcações pelo caminho. Liga, combina, escreve —
            no mesmo sítio.

            NÃO ESCREVE POR CIMA do que o cliente pediu: isso fica guardado à
            parte, e é o que deixa a CLYON ver que um trabalho pedido para
            quinta acabou marcado para sábado.
          */}
          <MarcarODia pedido={pedido} onGravado={onRecarregar} onMudou={setCombinadaAgora} />
        </section>
      )}

      {/*
        MORADA E CONTACTO: DEPOIS DE CONTRATADO, E ATÉ O TRABALHO FECHAR.
        — 16-09-2026.

        "Se o cliente confirmou a finalização, os dados «Onde e com quem»
        deveriam sumir."

        Tem razão, e é mais do que arrumação. A morada, o nome e o telefone de
        alguém são dados que o profissional recebe para FAZER o trabalho — não
        são um prémio por o ter feito. Acabado o serviço, a necessidade que os
        justificava acabou com ele, e ficam à vista de quem abrir o telemóvel
        dele numa lista que só cresce.

        Enquanto há trabalho por fazer, estão lá com os botões todos: Maps,
        Waze, ligar, WhatsApp. Confirmado ou pago, saem — e o que fica é o
        valor, a avaliação e o histórico, que é o que ainda lhe diz respeito.
      */}
      {fechado &&
        pedido.morada &&
        pedido.fase !== "confirmado" &&
        pedido.fase !== "pago" && (
        <section className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <h2 className="text-xs font-bold uppercase tracking-wide text-emerald-700">
            Onde e com quem
          </h2>
          {/* O mapa antes da morada.
              Uma morada escrita obriga a imaginar onde fica; um mapa responde
              à pergunta que ele faz primeiro — "isto é longe?" — antes de
              ler uma palavra. É uma imagem estática servida por nós, para a
              chave da Google não sair para o browser. */}
          {!semMapa && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(pedido.morada)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 block overflow-hidden rounded-xl ring-1 ring-emerald-200"
              aria-label="Abrir a morada no mapa"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/mapa?q=${encodeURIComponent(pedido.morada)}&w=640&h=200`}
                alt=""
                className="h-36 w-full bg-emerald-100/50 object-cover"
                loading="lazy"
                onError={() => setSemMapa(true)}
              />
            </a>
          )}

          <p className="mt-2.5 flex items-start gap-2 break-words text-sm text-emerald-900">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {pedido.morada}
          </p>
          {pedido.contactoNome && (
            <p className="mt-1.5 flex items-center gap-2 text-sm text-emerald-900">
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
              {pedido.contactoNome}
              {pedido.contactoTelefone && (
                <span className="text-emerald-700">· {pedido.contactoTelefone}</span>
              )}
            </p>
          )}
          {/* d211: outra pessoa a contactar no dia. */}
          {pedido.segundoContactoTelefone && (
            <p className="mt-1 flex items-center gap-2 text-sm text-emerald-900">
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Segundo contacto: {pedido.segundoContactoNome ? `${pedido.segundoContactoNome} · ` : ""}
                <a href={`tel:${pedido.segundoContactoTelefone.replace(/\s/g, "")}`} className="font-semibold underline">
                  {pedido.segundoContactoTelefone}
                </a>
              </span>
            </p>
          )}
          {/*
            O contexto do cliente — só quando é real. Um cliente de telefone
            sem email não tem historial ligável, e aí não se mostra nada:
            inventar "cliente novo" seria adivinhar.
          */}
          {pedido.clienteContexto && (
            <p className="mt-1 pl-6 text-xs text-emerald-700">
              {pedido.clienteContexto.desde && (
                <>
                  Cliente desde{" "}
                  {new Date(pedido.clienteContexto.desde).toLocaleDateString("pt-PT", {
                    timeZone: "Europe/Lisbon",
                    month: "long",
                    year: "numeric",
                  })}
                </>
              )}
              {pedido.clienteContexto.desde && pedido.clienteContexto.confirmados > 0 && " · "}
              {pedido.clienteContexto.confirmados > 0 && (
                <>
                  {pedido.clienteContexto.confirmados} trabalho
                  {pedido.clienteContexto.confirmados === 1 ? "" : "s"} confirmado
                  {pedido.clienteContexto.confirmados === 1 ? "" : "s"}
                </>
              )}
            </p>
          )}

          {/* Levar lá.
              A morada escrita não serve de nada a alguém que está a sair de
              casa com a carrinha: teria de a copiar, abrir o mapa e colar. Dois
              botões poupam esse minuto, e o minuto é dele.

              Waze e Maps, os dois: quem conduz todos os dias tem um deles
              instalado e não muda por nossa causa. Os dois links funcionam no
              browser se a aplicação não estiver lá. */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(pedido.morada)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border-2 border-emerald-300 bg-white px-3 text-sm font-semibold text-emerald-800 transition active:bg-emerald-50"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              Google Maps
            </a>
            <a
              href={`https://waze.com/ul?q=${encodeURIComponent(pedido.morada)}&navigate=yes`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border-2 border-emerald-300 bg-white px-3 text-sm font-semibold text-emerald-800 transition active:bg-emerald-50"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              Waze
            </a>
          </div>

          {pedido.contactoTelefone && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a
                href={`tel:${pedido.contactoTelefone}`}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 text-sm font-semibold text-white transition active:bg-emerald-700"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                Ligar
              </a>
              {/* O número vai pela regra de todo o site (26-10-2026): um
                  «912…» sem indicativo levava o wa.me a outro país, e um
                  número que não serve fica só com o «Ligar». */}
              {numeroParaWhatsApp(pedido.contactoTelefone) && (
                <a
                  href={`https://wa.me/${numeroParaWhatsApp(pedido.contactoTelefone)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-3 text-sm font-semibold text-white transition active:brightness-95"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  WhatsApp
                </a>
              )}
            </div>
          )}

          {/* «Adicionar à minha agenda» (d144, dono): com o dia marcado e o trabalho por fazer. */}
          {dataCombinada && pedido.fase === "a_executar" && (
            <AdicionarAAgenda
              negociacaoId={pedido.negociacaoId}
              diaMudou={pedido.agendaDiaMudou === true}
              onAdicionada={onRecarregar}
            />
          )}
        </section>
      )}

      {/* O cliente escolheu-o (11-11-2026): numa mudança com a lista de parceiros, em vez do valor de partida. */}
      {pedido.mudancaEscolhida && pedido.estado === "aberta" && (
        <section className="mt-3 rounded-2xl border border-cyan-200 bg-cyan-50 p-4 text-sm shadow-sm">
          <p className="text-base font-bold text-cyan-900">{pedido.mudancaEscolhida.titulo}</p>
          <p className="mt-1 font-semibold text-slate-800">{pedido.mudancaEscolhida.equipaTexto}</p>
          {pedido.mudancaEscolhida.estimativa && (
            <>
              <p className="mt-1 text-slate-800">{pedido.mudancaEscolhida.estimativa.texto}</p>
              <p className="text-slate-600">{pedido.mudancaEscolhida.estimativa.recebeTexto}</p>
            </>
          )}
          <p className="mt-2 font-semibold text-slate-800">{pedido.mudancaEscolhida.horaTexto}</p>
          <p className="text-base font-bold text-emerald-700">{pedido.mudancaEscolhida.recebeTexto}</p>
          {pedido.mudancaEscolhida.prazoTexto && (
            <p className={`mt-2 font-semibold ${pedido.mudancaEscolhida.prazoPassou ? "text-slate-600" : "text-amber-800"}`}>
              {pedido.mudancaEscolhida.prazoTexto}
            </p>
          )}
          {/* Depois de confirmar ou de propor mais baixo (d6): a frase no lugar dos botões. */}
          {pedido.mudancaEscolhida.respostaTexto && (
            <p role="status" className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-semibold leading-relaxed text-emerald-900">
              {pedido.mudancaEscolhida.respostaTexto}
            </p>
          )}
          {/* O percurso (11-11-2026): só as localidades até ser contratado. */}
          {pedido.percurso && <MapaDoPercurso percurso={pedido.percurso} />}
        </section>
      )}
      {/* Contratado: o mapa porta a porta, com o traçado (11-11-2026). */}
      {fechado && pedido.percurso && pedido.fase !== "confirmado" && pedido.fase !== "pago" && <MapaDoPercurso percurso={pedido.percurso} />}

      {/* O valor */}
      <section className="mt-3 rounded-2xl border border-[#E2EEF3] bg-white p-4 shadow-sm">
        {/*
          ANTES DE ELE PROPOR, O QUE HÁ É A SUGESTÃO — NÃO UM VALOR A ACEITAR.

          Dizia «Recebe se aceitar 310,20 €» sobre o valor de partida, a
          mesma coisa que o ecrã da negociação já não oferece a aceitar.
          "Deve ser VALOR SUGERIDO PELA CLYON." Enquanto não há proposta dele,
          mostra-se o preço sugerido e o que lhe ficaria; a partir daí volta
          a ser o que está em cima da mesa.
        */}
        {(() => {
          const jaRespondeu = propostasDe(pedido.propostas).some((x) => x.por === "profissional");
          const antesDePropor = !fechado && !jaRespondeu;
          /*
           * O NÚMERO GRANDE É O DA CLYON — a mesma regra do cartão da lista.
           *
           * Estava aqui `pedido.sugestao.precoSugerido`, que é outra coisa: a
           * conta feita com os QUILÓMETROS E OS CUSTOS DELE. O cartão da lista
           * dizia 329 € («valor CLYON») e este ecrã dizia 190,84 € com a
           * etiqueta «Valor sugerido pela CLYON» por cima, sobre o mesmo
           * pedido. Dois números, duas contas diferentes, e o nome de uma
           * colado à outra.
           *
           * A regra é a de 10-09-2026, e é uma só: "o valor que deve aparecer
           * para os pros nos pedidos é o valor que colocamos aqui". A conta
           * feita para ele desce para a linha de baixo, que é o sítio dela —
           * serve para ele saber se o trabalho lhe compensa, não para lhe
           * dizer quanto vale o trabalho.
           *
           * Sem valor da CLYON, a conta dele volta a ser o número grande:
           * mais vale a conta dele do que número nenhum. E aí a etiqueta muda
           * para «sugestão», como no cartão — chamar «valor CLYON» a uma conta
           * feita para ele prometia um número que ninguém lhe garantiu.
           */
          /*
           * O VALOR FINAL — d182 (CEO e dono, 01-12-2026). No modelo de 15-11 o
           * cliente paga-lhe a ele: o número maior é o que o cliente lhe paga, e
           * por baixo, a verde, o que fica para si, sobre o MESMO valor que este
           * bloco mostrava (o acordado; antes de propor, a hora dele, o valor da
           * CLYON ou a sugestão; depois, o que o cliente propõe).
           */
          const brutoDoDetalhe = fechado
            ? pedido.valorAcordado
            : antesDePropor
              ? (pedido.mudancaEscolhida?.hora ??
                (pedido.valorDaClyon != null ? pedido.valorDoTrabalhoDaClyon : null) ??
                pedido.sugestao?.precoSugerido ??
                pedido.querPagar)
              : pedido.querPagar;
          const finalDoDetalhe = valorFinalDoPedido(pedido, brutoDoDetalhe, fechado);
          if (finalDoDetalhe) {
            const rotulo = fechado
              ? "O trabalho"
              : antesDePropor && pedido.mudancaEscolhida
                ? "A sua hora"
                : antesDePropor && pedido.valorDaClyon != null
                  ? "Valor sugerido pela CLYON"
                  : antesDePropor && pedido.sugestao
                    ? "Sugestão da CLYON para si"
                    : "Se aceitar o que o cliente propõe";
            return (
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-600">
                  <HandCoins className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  {rotulo}
                  {brutoDoDetalhe != null && (
                    <span className="font-normal text-slate-500">
                      {" "}
                      · {euros(brutoDoDetalhe)}
                      {sufixoDe(pedido)} sem IVA
                    </span>
                  )}
                </p>
                <ValorFinalDoTrabalho
                  className="mt-2"
                  v={finalDoDetalhe}
                  unidade={sufixoDe(pedido)}
                  estimativa={
                    estimadoDe(pedido, finalDoDetalhe.clientePaga)
                      ? { clientePaga: estimadoDe(pedido, finalDoDetalhe.clientePaga), ficaParaSi: estimadoDe(pedido, finalDoDetalhe.ficaParaSi) }
                      : null
                  }
                />
                {fechado && pedido.porHora?.confirmadas && <p className="mt-1 text-xs font-semibold text-slate-500">total das horas</p>}
              </div>
            );
          }
          // Numa mudança em que o cliente o escolheu, o número é a hora dele, no líquido (11-11-2026).
          if (antesDePropor && pedido.mudancaEscolhida) {
            return (
              <div className="flex items-baseline justify-between gap-4">
                <span className="flex items-center gap-1.5 text-sm text-slate-600">
                  <HandCoins className="h-4 w-4 text-emerald-600" aria-hidden="true" />A sua hora · recebe
                </span>
                <span className="block text-2xl font-bold text-emerald-600">
                  {euros(pedido.mudancaEscolhida.recebeHora)}
                  {sufixoDe(pedido)}
                </span>
              </div>
            );
          }
          const daClyon = antesDePropor ? (pedido.valorDaClyon ?? null) : null;
          const suaConta = antesDePropor ? (pedido.sugestao ?? null) : null;
          const emCima = daClyon ?? suaConta?.recebeSePropuser ?? null;
          const etiqueta = fechado
            ? "Recebe"
            : emCima == null
              ? "Recebe se aceitar"
              : daClyon != null
                ? "Valor sugerido pela CLYON"
                : "Sugestão da CLYON para si";
          return (
            <div className="flex items-baseline justify-between gap-4">
              <span className="flex items-center gap-1.5 text-sm text-slate-600">
                <HandCoins className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                {etiqueta}
              </span>
              <span className="text-right">
                <span className="block text-2xl font-bold text-emerald-600">
                  {euros(fechado ? pedido.recebeSeFechado : (emCima ?? pedido.recebeSeAceitar))}
                  {sufixoDe(pedido)}
                </span>
                {estimadoDe(pedido, fechado ? pedido.recebeSeFechado : (emCima ?? pedido.recebeSeAceitar)) && (
                  <span className="block text-xs font-semibold text-slate-500">
                    total {estimadoDe(pedido, fechado ? pedido.recebeSeFechado : (emCima ?? pedido.recebeSeAceitar))}
                  </span>
                )}
                {/*
                  A CONTA DELE, EM SEGUNDO PLANO — e só quando discorda.
                  Repetir o mesmo número duas vezes não informa ninguém.
                */}
                {daClyon != null &&
                  suaConta != null &&
                  Math.abs(suaConta.recebeSePropuser - daClyon) >= 1 && (
                    <span className="block text-xs font-semibold text-slate-500">
                      para os seus custos, sugeria {euros(suaConta.recebeSePropuser)}
                      {sufixoDe(pedido)}
                    </span>
                  )}
                <span className="block text-xs font-semibold text-slate-500">
                  {fechado && pedido.porHora?.confirmadas ? "total das horas" : etiquetaDaBase(lerBase(pedido.baseDoPreco))}
                </span>
              </span>
            </div>
          );
        })()}
        {/*
          `slate-500` E NAO `slate-400`. Medido: #94A3B8 sobre branco da
          2,56:1, e a norma AA pede 4,5:1. E a unica linha que diz que o valor
          ja tem a taxa fora e que nao tem IVA — a conversa de dinheiro toda
          depende dela, e estava logo por baixo de um numero a 24 px que lhe
          roubava a atencao. O slate-500 da 4,76:1.
        */}
        {/*
          d65: no modelo de 15-11 o cliente paga-lhe a ele — o valor não vem
          «já com a taxa descontada»: fica com ele, e a taxa e o IVA dela passam à CLYON (d4).
        */}
        {/* d182: com o valor final à vista (regime do servidor), a conta já diz isto — linha a linha. */}
        {!(pedido.noNovoModelo === true && pedido.regimeParaAConta) && (
          <p className="mt-1 text-right text-xs text-slate-500">
            {pedido.noNovoModelo === true
              ? (pedido.fraseDoValorNoNovoModelo ?? `${FICA_CONSIGO_E_PASSA_A_CLYON} · o valor é sem IVA`)
              : "já com a taxa da plataforma descontada · o valor é sem IVA"}
          </p>
        )}
        {/*
          O AVISO DA CARGA, e só quando há um.
          Dizer "este valor é pelo trabalho todo" a quem já assumia isso é
          ruído — e ruído em todos os cartões deixa de se ler. Só aparece
          quando o preço é por carga, que é o caso em que enganar é caro.
        */}
        {pedido.materiaisTexto && (
          <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-relaxed text-slate-700">
            {pedido.materiaisTexto}
          </p>
        )}
        {/* d63: depois do aceite, a frase da base para ele (`frase-da-base.ts`, vem da API). */}
        {(fechado && pedido.fraseDaBaseAoProfissional ? pedido.fraseDaBaseAoProfissional : avisoDaBase(lerBase(pedido.baseDoPreco))) &&
          !(fechado && pedido.porHora?.confirmadas) && (
          <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold leading-relaxed text-amber-900">
            {fechado && pedido.fraseDaBaseAoProfissional ? pedido.fraseDaBaseAoProfissional : avisoDaBase(lerBase(pedido.baseDoPreco))}
          </p>
        )}
        {/*
          A CONTA DA CARRINHA DELE, por extenso — onde ha espaco para ela.

          Vem LOGO DEPOIS do aviso «combine quantas cargas antes de fechar»,
          e e de proposito: o aviso diz-lhe para combinar um numero, e este
          bloco diz-lhe qual e o numero. Separados, o aviso era um conselho
          sem resposta — o tipo de frase que se le uma vez e nunca mais.

          Nao aparece a quem tem a carrinha grande: para ele o valor escrito
          ja e o dele, e uma linha a explicar que nada muda e ruido em cima
          do numero mais importante do ecra.
        */}
        {/*
          A VIATURA PROMETIDA AO CLIENTE — d36 (02-12-2026). Antes do valor por
          carga: o valor que ele propõe é para ESTA viatura, a que o cliente leu
          na proposta. Vem feita do servidor (`viaturas.ts`); sem ela, nada.
        */}
        {pedido.viaturaDaCarga && (
          <div className="mt-2 flex gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pedido.viaturaDaCarga.imagemUrl}
              alt={pedido.viaturaDaCarga.legenda}
              className="hidden h-16 w-28 shrink-0 rounded-md object-contain sm:block"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
            <div>
              <p className="text-sm font-bold text-slate-900">
                {tituloDaViaturaDaCarga(pedido.viaturaDaCarga)}: {pedido.viaturaDaCarga.legenda}
              </p>
              <p className="mt-0.5 text-sm text-slate-700">Até {pedido.viaturaDaCarga.pesoAte}.</p>
              <p className="mt-0.5 text-sm leading-relaxed text-slate-700">{pedido.viaturaDaCarga.frase}</p>
              <p className="mt-1 text-xs text-slate-500">{notaDaViaturaDaCarga(pedido.viaturaDaCarga)}</p>
            </div>
          </div>
        )}
        {pedido.cargaNaSuaCarrinha && (
          <div className="mt-2 rounded-lg border border-amber-300 bg-white px-3 py-2">
            <p className="text-sm font-bold text-amber-900">
              {pedido.cargaNaSuaCarrinha.titulo}
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-slate-700">
              {pedido.cargaNaSuaCarrinha.texto}
            </p>
          </div>
        )}

        {/*
          E O CASO CONTRÁRIO: o que vale o que aparecer a mais.

          "Nestes casos o cliente diz sempre que são só 2 sacos, mas depois
          aparecem mais coisas." O orçamento é dado sobre fotografias, e a
          lista encolhe sem má intenção nenhuma. A regra fica escrita à frente
          dos dois ANTES de fecharem — é isso que a torna combinável no dia em
          vez de uma discussão à porta.
        */}
        {avisoDosItens(lerBase(pedido.baseDoPreco), "profissional") && (
          <p className="mt-2 rounded-lg border border-cyan-500/30 bg-cyan-500/[0.06] px-3 py-2 text-sm leading-relaxed text-acao">
            {avisoDosItens(lerBase(pedido.baseDoPreco), "profissional")}
          </p>
        )}
      </section>

      {/* ── A fase do trabalho ─────────────────────────────────────────────── */}
      {/* O «Obrigado…» de quem acabou de marcar como feito (26-10-2026). */}
      {obrigado && (
        <p
          role="status"
          className="mt-3 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold leading-relaxed text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
          {obrigado}
        </p>
      )}

      {/* COMO RECEBE — d4: a forma que o cliente escolheu, o que passa à CLYON e até quando (do servidor). */}
      {fechado && pedido.comoRecebe ? <ComoRecebeDoTrabalho c={pedido.comoRecebe} /> : null}

      {/* O PAGAMENTO DO CLIENTE — d3 (23-11-2026): «Sim, recebi» / «Ainda não recebi» (do servidor). */}
      {fechado && pedido.pagamentoRegistado && pedido.negociacaoId ? (
        <PagamentoDoCliente negociacaoId={pedido.negociacaoId} pagamento={pedido.pagamentoRegistado} />
      ) : null}

      {/* A FATURA DO TRABALHO — d10: só num trabalho contratado do modelo de 15-11 (o servidor decide). */}
      {fechado && pedido.negociacaoId ? <FaturaDoTrabalho negociacaoId={pedido.negociacaoId} /> : null}

      {/* AS HORAS DO TRABALHO — 31-10-2026: num trabalho por hora, antes do «Está feito». */}
      {/* A FOLHA DA MUDANÇA — 11-11-2026: numa mudança com a lista de parceiros, em vez das horas simples. */}
      {!naFolha && folhaDoTrabalho}

      {/* d64: um trabalho em vários dias — os dias, e as cargas de cada um. */}
      {fechado && pedido.negociacaoId && pedido.diasDoTrabalho && pedido.diasDoTrabalho.length > 1 && (
        <DiasDoTrabalho
          negociacaoId={pedido.negociacaoId}
          dias={pedido.diasDoTrabalho}
          podeRegistar={pedido.fase === "a_executar"}
          onGravou={onRecarregar}
        />
      )}

      {fechado && pedido.fase === "a_executar" && !obrigado && (
        <section className="mt-3 rounded-2xl border border-cyan-200 bg-cyan-50 p-4">
          <h2 className="text-base font-bold text-cyan-900">Quando estiver feito</h2>
          {/*
            A FOTOGRAFIA DEIXOU DE SER OBRIGATÓRIA — 26-10-2026 (d22). Havia
            quem não as conseguisse pôr e ficasse sem poder dar o trabalho por
            feito. Sem elas, quem confirma é um colega, com o cliente.

            E OS DOIS CAMINHOS NUMA LINHA — 28-10-2026 (d4). Dizia só «um colega
            da CLYON vai confirmar», e ele nunca ficava a saber que, com
            fotografias, o trabalho fecha sozinho ao fim do prazo.
          */}
          {/* SEM FOTOGRAFIAS — 30-10-2026 (dono): basta o «Está feito», e o cliente confirma. */}
          <p className="mt-1 text-sm leading-relaxed text-cyan-800">
            Carregue em «Está feito» quando acabar.
          </p>
          <p className="mt-1 text-sm leading-relaxed text-cyan-800">
            {quemConfirmaAntesDeMarcar(Boolean(pedido.ofertaClyon))}
          </p>

          <textarea
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            rows={2}
            placeholder="Alguma coisa a dizer ao cliente? (opcional)"
            className="mt-3 w-full rounded-xl border-2 border-cyan-200 bg-white p-3 text-sm text-slate-900 outline-none transition focus:border-cyan-500"
          />

          {erro && <p className="mt-2 text-sm text-red-600">{erro}</p>}

          {/* Num trabalho por hora, o «Está feito» só com as horas gravadas (31-10-2026). */}
          {/* d64: em vários dias, «Está feito» só no último (a rota recusa antes). */}
          {pedido.podeDarPorFeitoHoje === false && (
            <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
              Este trabalho é em vários dias: dá-se por feito no último dia. Até lá, registe as cargas de cada dia.
            </p>
          )}
          {pedido.porHora && !pedido.porHora.podeDarPorFeito ? (
            <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
              {MARQUE_AS_HORAS_PRIMEIRO}
            </p>
          ) : (
          <button
            onClick={marcarFeito}
            disabled={aEnviar || pedido.podeDarPorFeitoHoje === false}
            className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-acao text-base font-bold text-white transition active:bg-acao-hover disabled:opacity-40"
          >
            {aEnviar && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            Está feito
          </button>
          )}
        </section>
      )}

      {fechado && pedido.fase === "a_confirmar" && (() => {
        /*
         * QUEM FALTA, E EM QUANTO TEMPO — 28-10-2026 (d4). A frase vem de
         * `aEsperaDaConfirmacao` (a mesma para a app): sem fotografias, um
         * colega da CLYON; num Trabalho CLYON, a CLYON; nos outros, o cliente.
         * «hoje» e nunca «ao fim de 0 dias». O «Obrigado…» de cima já o diz a
         * quem acabou de marcar, e aí a frase cala-se.
         */
        const espera = aEsperaDaConfirmacao({
          ofertaClyon: Boolean(pedido.ofertaClyon),
          diasAteLibertar: pedido.diasAteLibertar,
        });
        return (
        <section className="mt-3 rounded-2xl border border-cyan-200 bg-cyan-50 p-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-cyan-900">
            <Clock className="h-5 w-5" aria-hidden="true" />
            {espera.titulo}
          </h2>
          {!obrigado && <p className="mt-1 text-sm leading-relaxed text-cyan-800">{espera.texto}</p>}
          {pedido.execucaoEnviadaEm && (
            <p className="mt-2 text-xs text-cyan-900">
              Marcou como feito a <strong>{dataEHora(pedido.execucaoEnviadaEm)}</strong>.
            </p>
          )}
          {prova && prova.fotos.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {prova.fotos.map((url, i) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setAVer({ lista: prova.fotos, i })}
                  className="block overflow-hidden rounded-lg bg-slate-900 ring-1 ring-cyan-200"
                  aria-label={`Abrir prova ${i + 1}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <Miniatura url={url} className="aspect-square w-full" tamanho="(max-width: 640px) 25vw, 160px" />
                </button>
              ))}
            </div>
          )}
        </section>
        );
      })()}

      {fechado && (pedido.fase === "confirmado" || pedido.fase === "pago") && (
        <section className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
          <BadgeCheck className="mx-auto h-8 w-8 text-emerald-600" aria-hidden="true" />
          {/*
            QUEM CONFIRMOU E ONDE ESTÁ O DINHEIRO — 28-10-2026 (d4). Dizia a
            todos «Confirmado pelo cliente — o valor está disponível na sua
            carteira», falso quando confirmou a CLYON ou o prazo, quando o
            cliente ainda não pagou e quando foi em dinheiro. As frases vêm de
            `fim-do-trabalho.ts`, as mesmas da app.
          */}
          <h2 className="mt-1 text-base font-bold text-emerald-900">
            {tituloDoConfirmado({
              confirmadoPor: pedido.confirmadoPor,
              confirmadoEm: pedido.confirmadoEm,
              ofertaClyon: Boolean(pedido.ofertaClyon),
            })}
          </h2>
          {ondeEstaODinheiro(pedido) && (
            <p className="mt-1 text-sm text-emerald-800">{ondeEstaODinheiro(pedido)?.frase}</p>
          )}
          {/*
            QUANDO ACABOU — 01-10-2026.

            *«Na conta do pro não mostra data e hora que o trabalho foi
            concluído.»* Concluído é quando ele marcou como feito. Um trabalho
            que a CLYON deu por entregue sem a prova dele não tem essa marca, e
            aí conta a confirmação.
          */}
          {(pedido.execucaoEnviadaEm || pedido.confirmadoEm) && (
            <p className="mt-2 text-xs text-emerald-900">
              Concluído a{" "}
              <strong>{dataEHora(pedido.execucaoEnviadaEm ?? pedido.confirmadoEm)}</strong>
              {pedido.fase === "pago" && pedido.pagoEm && (
                <>
                  {" "}
                  · transferido a <strong>{dataEHora(pedido.pagoEm)}</strong>
                </>
              )}
            </p>
          )}
        </section>
      )}
      {/* AVALIAR O CLIENTE — 29-10-2026: depois de feito ou confirmado, uma vez. */}
      {(pedido.execucaoEnviadaEm || pedido.confirmadoEm || pedido.pagoEm) && pedido.negociacaoId ? (
        <AvaliarOCliente negociacaoId={pedido.negociacaoId} />
      ) : null}
      {/* O histórico fica FORA da negociação, e por isso sobrevive-lhe.
          A negociação deixa de ser desenhada quando o trabalho fecha — tem lá
          dentro os botões de propor e aceitar — e levava o registo com ela.
          O que aconteceu é justamente o que tem de ficar depois de acabar. */}
      <HistoricoDaNegociacao
        propostas={propostasDe(pedido.propostas)}
        marcos={{
          execucaoEnviadaEm: pedido.execucaoEnviadaEm,
          confirmadoEm: pedido.confirmadoEm,
          pagoEm: pedido.pagoEm,
          avaliadoEm: pedido.avaliadoEm,
          estrelas: pedido.estrelas,
          valorAcordado: pedido.valorAcordado,
          // O confirmado e o «Transferido» no que ele recebe — o número do cartão (28-10-2026).
          valorQueRecebe: pedido.recebeSeFechado,
          provaJson: pedido.provaJson,
        }}
        euSou="profissional"
        ofertaClyon={Boolean(pedido.ofertaClyon)}
      />

      {/*
        A NEGOCIAÇÃO DESCE PARA O FIM — logo acima de arquivar.

        "Essa secção vamos movê-la para baixo do pedido, ficando apenas acima
        de arquivar." Estava a meio do ecrã, entre o que o pedido É e o que já
        aconteceu nele, e por isso obrigava a saltá-la para ler o resto: quem
        abre um pedido lê primeiro o trabalho — fotografias, acessos, morada —
        e só depois decide quanto pede.

        Agora a ordem do ecrã é a ordem da decisão: o que é o trabalho, o que
        já se passou, quanto pedir por ele, e a saída se não for para si.

        Vivia só no link do email, e isso obrigava-o a guardar mensagens
        antigas para trabalhar — ao terceiro pedido já não sabia qual era qual.
        O link continua a funcionar; deixou é de ser o único caminho.
      */}
      {/*
        A PRIMEIRA RESPOSTA DO ESCOLHIDO, NUM TOQUE — 11-11-2026 (d6): «Confirmo:
        faço por X/h + IVA» ou «Propor um valor mais baixo», em vez do
        formulário. A partir da segunda proposta volta a negociação de sempre.
      */}
      {!fechado && pedido.estado === "aberta" && pedido.mudancaEscolhida?.primeiraResposta && pedido.negociacaoId ? (
        <ConfirmarAHora
          key={`confirmar:${pedido.negociacaoId}`}
          negociacaoId={pedido.negociacaoId}
          textos={pedido.mudancaEscolhida.primeiraResposta}
          hora={pedido.mudancaEscolhida.hora}
          taxas={pedido.taxas}
          onMudou={onRecarregar}
          impedido={!!impedimento}
        />
      ) : null}
      {!fechado && pedido.estado !== "desistida" && pedido.estado !== "morta" && !(pedido.estado === "aberta" && pedido.mudancaEscolhida?.primeiraResposta) && (
        <NegociacaoProfissional
          // Volta a montar quando a negociação muda: o valor de um Trabalho CLYON
          // pode mudar com o ecrã aberto, e o estado de dentro nasce das props (08-10-2026).
          key={`${pedido.negociacaoId}:${pedido.estado}:${typeof pedido.propostas === "string" ? pedido.propostas : JSON.stringify(pedido.propostas ?? null)}`}
          negociacaoId={pedido.negociacaoId}
          estadoInicial={pedido.estado}
          propostasIniciais={propostasDe(pedido.propostas)}
          valorAcordado={pedido.valorAcordado}
          minimoDoCliente={pedido.querPagar}
          // d217: a base dos atalhos e do exemplo — o «Valor sugerido pela CLYON» do pedido, sem IVA.
          valorSugeridoDoPedido={pedido.valorDaClyon != null ? (pedido.valorDoTrabalhoDaClyon ?? null) : null}
          recebeSeAceitar={
            pedido.querPagar != null ? quantoOProfissionalRecebe(pedido.querPagar, pedido.taxas) : null
          }
          sugestao={pedido.sugestao ?? null}
          onMudou={onRecarregar}
          impedido={impedimento?.motivo ?? null}
          taxas={pedido.taxas}
          formaDePagamento={pedido.formaDePagamento ?? null}
          criadaEm={pedido.criadaEm ?? null}
          novoModelo={pedido.noNovoModelo === true}
          faturaUnica={pedido.noNovoModelo === true && pedido.faturaUnica === true}
          ofertaClyon={pedido.ofertaClyon ?? null}
          base={lerBase(pedido.baseDoPreco)}
          horasPrevistas={pedido.horasPrevistas ?? null}
          servico={pedido.serviceType ?? null}
          materiaisIniciais={pedido.materiais ?? null}
          // d182: o regime e a reserva para o valor final (o cliente paga-lhe X).
          regimeParaAConta={pedido.regimeParaAConta ?? null}
          reservaCent={pedido.reservaCent ?? null}
        />
      )}

      {/* Arrumar — no fim, depois de ler tudo. Em qualquer estado. */}
      <section className="mt-4 rounded-2xl border border-[#E2EEF3] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-800">
              {pedido.arquivadoEm ? "Este pedido está arquivado" : "Não é para si?"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              {pedido.arquivadoEm
                ? "Repor volta a mostrá-lo no separador de onde veio."
                : negociacaoAberta(pedido)
                  ? "Arquivar diz ao cliente que não tem interesse e tira o pedido da sua lista. Fica em «Arquivados», e não desaparece."
                  : "Arquivar tira o pedido da sua lista. Fica em «Arquivados», e não desaparece."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void arrumar()}
            disabled={aArrumar}
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E2EEF3] bg-white px-4 text-sm font-semibold text-slate-600 transition active:bg-slate-50 disabled:opacity-50"
          >
            {aArrumar ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : pedido.arquivadoEm ? (
              <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Archive className="h-4 w-4" aria-hidden="true" />
            )}
            {pedido.arquivadoEm ? "Repor" : "Arquivar"}
          </button>
        </div>
        {erroAoArrumar && <p className="mt-2 text-xs text-red-600">{erroAoArrumar}</p>}
      </section>

      {aVer && (
        <VisorDeFotos
          fotos={aVer.lista}
          indiceInicial={aVer.i}
          onFechar={() => setAVer(null)}
        />
      )}
    </>
  );
}
