"use client";

import { BORDA_FORA_DA_ZONA, ForaDaZonaNoCartao } from "./ForaDaZonaNoCartao";
import type { ForaDaZona } from "@/lib/fora-da-zona";
import { AVISO_SEM_GUIA_NO_BACKOFFICE, fetchComAConfirmacaoDaGuia } from "@/lib/guia-no-backoffice";
import RegistoReal from "@/components/admin/RegistoReal";
import FolhaFinalDaMudanca from "@/components/admin/FolhaFinalDaMudanca";
import ClientePagaAClyon from "@/components/admin/ClientePagaAClyon";
import { isMudancaType } from "@/lib/calendar-helpers";
import { useEffect, useState, type ReactNode } from "react";
import {
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Coins,
  FileText,
  Loader2,
  MessageCircle,
  Pencil,
  RefreshCw,
  RotateCcw,
  Send,
  StickyNote,
  UserCheck,
  Users,
} from "lucide-react";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { RastoDoTrabalho } from "@/components/admin/RastoDoPagamento";
import HorasNaMesa from "@/components/admin/HorasNaMesa";
import { FALTA_A_FOLHA } from "@/lib/horas-do-trabalho";
import type { EstadoFechado } from "@/lib/pedidos-fechados";
import RegistarPedido from "@/components/admin/RegistarPedido";
import { FormularioDaOferta } from "@/components/admin/FormularioDaOferta";
import AtribuirDirectamente from "@/components/admin/AtribuirDirectamente";
import { servicoEmPalavras } from "@/lib/servico-em-palavras";
import {
  ROTULO_DA_FASE,
  mensagemDeValorComAtribuido,
  faltaOMotivoDaTaxa,
  lerValorFixo,
  taxaAbaixoDoEscalao,
  taxaPeloValor,
  taxasDoTrabalhoClyon,
  type FaseDaOferta,
  type ModoDaOferta,
} from "@/lib/oferta-clyon";
import { quantoOProfissionalRecebe } from "@/lib/taxas-plataforma";
import { linkDaPropostaClyon, viaturaDoTrabalho } from "@/lib/proposta-clyon-ao-cliente";
import { VIATURAS, legendaDaViatura } from "@/lib/viaturas";
import { abrirWhatsAppNaLingua } from "@/lib/abrir-whatsapp-na-lingua";
import JanelaDoSimDoCliente from "@/components/admin/JanelaDoSimDoCliente";
import { MARCA_FALTA_O_SIM, MARCA_RESERVADO, type ReservaDoValorFixo, type SimDoCliente } from "@/lib/sim-do-cliente";
import { linkDaAdjudicacao } from "@/lib/mensagem-de-adjudicacao";
import EnviarAdjudicacao from "@/components/admin/EnviarAdjudicacao";
import VariosDias from "@/components/admin/VariosDias";
import type { DiaDoTrabalho } from "@/lib/varios-dias";
import EnviarValoresParaPagamento from "@/components/admin/EnviarValoresParaPagamento";
import { useMetodosDePagamento } from "@/hooks/useMetodosDePagamento";
import { contaDoTrabalhoClyon, contaDoTrabalhoClyonNoNovoModelo } from "@/lib/conta-do-pagamento";
import FaturasDoTrabalho from "@/components/admin/FaturasDoTrabalho";
import MensagemDaFase from "@/components/admin/MensagemDaFase";
import { mensagemDeAgradecimento, mensagemDeCancelamento, mensagemDeTrabalhoConcluido } from "@/lib/mensagens-das-fases";
import { botoesDaFaseDoTrabalhoClyon } from "@/lib/botoes-das-fases";
import ContaDoPagamento from "@/components/ContaDoPagamento";
import { trabalhoConcluido, type MarcosDoTrabalho } from "@/lib/pedido-concluido";
import { pedidoArrumado } from "@/lib/pedido-arrumado";
import ValorETaxaDoTrabalho from "@/components/admin/ValorETaxaDoTrabalho";
import BotaoDoComprovativo, { BotaoEnviarComprovativo } from "@/components/admin/BotaoDoComprovativo";
import { lerBase, unidadeDaBase, type BaseDoPreco } from "@/lib/base-do-preco";
import { minimoDasHorasEmPalavras, sufixoDaBase } from "@/lib/valor-por-base";
import { useAvisoDeDataFutura } from "@/components/admin/AvisoDeDataFutura";
import type { CorDoProfissional } from "@/lib/cores-dos-profissionais";
import EtiquetaDaOrigem from "@/components/admin/EtiquetaDaOrigem";
import AvaliarPelaClyon from "@/components/admin/AvaliarPelaClyon";
import PosTrabalhoPorVer from "@/components/admin/PosTrabalhoPorVer";
import AindaNaoFoiFeito from "@/components/admin/AindaNaoFoiFeito";
import { oPorVerFechaAoAbrir } from "@/lib/pos-trabalho";
import TrocarProfissional from "@/components/admin/TrocarProfissional";
import TirarAEmpresa from "@/components/admin/TirarAEmpresa";
import { empresaTiradaSemOferta } from "@/lib/tirar-a-empresa";
import PedidoDetailModal from "@/components/admin/PedidoDetailModal";
import VisorDeFotos from "@/components/VisorDeFotos";
import { Miniatura } from "@/components/Anexo";
import { telefoneLegivel } from "@/lib/telefone-legivel";
import { MOTIVOS_DE_CANCELAMENTO, avisoDoCancelamento, oQueSeDesfaz } from "@/lib/cancelamento";
import { motivoDoFechoDoTexto } from "@/lib/motivo-do-fecho";
import { dataEHoraEmLisboa, instanteDaBase } from "@/lib/hora-de-lisboa";
import { corDaDataDeCriacao } from "@/lib/idade-do-pedido";
import { validarValorDesejado } from "@/lib/pedido-valores";
import TelefoneComWhatsApp from "@/components/admin/TelefoneComWhatsApp";
import { linhaQueAbre } from "@/lib/linha-que-abre";
import { textoDosChoques, type Choque } from "@/lib/choques-de-agenda";
import { AVISO_DA_TRANSICAO } from "@/lib/guia-antes-de-contratar";
import { avisoDasCoincidencias, type Coincidencia } from "@/lib/coincidencias-cliente-parceiro";

/**
 * OS TRABALHOS CLYON DE VALOR FIXO — o cartão, na Mesa.
 *
 * Foi uma página (o separador «Trabalhos CLYON») de 02-10 a 20-10-2026. A
 * Mesa e os Trabalhos CLYON passaram a um ecrã só — *«que seja recebido e
 * criado tudo num lugar só, em que a gente só decide se ele será um trabalho
 * com valor fixo ou de negociação»* —, e daqui ficam o cartão com as acções
 * (`TrabalhoClyonComAccoes`) e a regra dos blocos (`blocoDoTrabalho`), que a
 * Mesa usa. O que se segue é a história de como nasceram.
 *
 * *«Quero criar uma função no site para gerar trabalhos nas contas dos
 * profissionais (…) são trabalhos que nós já negociámos e já temos os valores,
 * só precisamos de alguém para realizar.»* — 02-10-2026.
 *
 * Três coisas, por esta ordem, que é a ordem em que acontecem:
 *   1. registar o trabalho e oferecê-lo — o «Registar pedido» de sempre, com o
 *      passo do envio trocado pela oferta a valor fixo;
 *   2. escolher quem o faz, entre os que aceitaram;
 *   3. confirmar que está feito — aqui é a CLYON que confirma, e não o cliente.
 *
 * As regras e as decisões do dono estão em `oferta-clyon.ts`.
 */

type NegociacaoDoTrabalho = {
  negociacaoId: number;
  providerId: number;
  profissional: string;
  /** d137: a equipa tirou esta empresa do trabalho — não conta como recusa. */
  retiradaEm?: string | null;
  /** O telefone e quem responde pela empresa — para a adjudicação ao cliente (22-10-2026). */
  telefone?: string | null;
  responsavel?: string | null;
  estado: string;
  modo: ModoDaOferta | null;
  dataCombinada: string | null;
  atribuidaEm: string | null;
  /** A última mudança da negociação — num «aceitou», quando aceitou (d14). */
  actualizadaEm?: string | null;
  execucaoEnviadaEm: string | null;
  confirmadoEm: string | null;
  pagoEm: string | null;
  /** Quando entrou o pagamento do cliente (05-11-2026, d19); nulo enquanto não. */
  clientePagouEm?: string | null;
  /** A prova do trabalho feito e a nota dada — como na Mesa (19-10-2026). */
  prova: { fotos: string[]; nota: string } | null;
  estrelas: number | null;
  comentario: string | null;
  avaliadoEm: string | null;
  /** Sem factura (21-10-2026): o cliente paga sem IVA. */
  semFactura?: boolean;
  /** d82: o administrador passou-o ao caminho em que o cliente paga à CLYON. */
  clientePagaAClyon?: { em: string | null; por: string | null; motivo: string | null } | null;
  /** Outros trabalhos dele a essa hora (21-10-2026) — ver `choques-de-agenda.ts`. */
  choques?: Choque[];
  /** Trabalho de resíduos e a guia dele por verificar: não se escolhe (04-11-2026, d10.1). */
  guiaPorVerificar?: boolean;
  /** Guia por verificar, mas aprovado antes de 04-11: escolhe-se até ao fim da transição (d10 v2). */
  guiaEmTransicao?: boolean;
  /** O cliente e o parceiro partilham o telefone, o email ou a morada (04-11-2026, d10.3). */
  coincidencias?: Coincidencia[];
};

export type TrabalhoClyon = {
  pedidoId: number;
  /** d128: a morada (ou a origem da mudança) acima do limite da zona — a borda âmbar e o ⚠. */
  foraDaZona?: ForaDaZona | null;
  /** d130: o parceiro reservado à espera do sim do cliente, ou o «falta o sim» de um já atribuído. */
  reserva?: ReservaDoValorFixo | null;
  servico: string | null;
  localidade: string | null;
  morada: string | null;
  dataAgendada: string | null;
  valorFixo: number;
  /** O que o cliente paga, sem IVA — a base da comissão da assistente (08-10-2026). */
  precoAoCliente: number | null;
  /** A taxa (0,10 / 0,15 / 0,20). Nula nos antigos: o valor era o que o pro recebia. */
  taxa: number | null;
  /**
   * Depois de uma folha final (d38 v2): a taxa efectiva do profissional, a da
   * negociação — o material não leva taxa. Nula sem folha final.
   */
  taxaDoProfissional?: number | null;
  /** Porque fica abaixo do escalão (25-10-2026, d18); nulo quando não fica, ou nos de antes. */
  motivoDaTaxa?: string | null;
  cliente: string | null;
  telefone: string | null;
  /** d211: outra pessoa a contactar no dia (opcional). */
  segundoContactoNome?: string | null;
  segundoContactoTelefone?: string | null;
  estadoDoPedido: string | null;
  criadoEm: string | null;
  /**
   * O modelo de 15-11 (d54, 17-11-2026): criado a partir do corte, o cliente
   * paga ao parceiro. O servidor decide-o (`trabalhoClyonDoNovoModelo`).
   */
  noNovoModelo?: boolean;
  /** A nota do pedido — o «Anotar» da Mesa (19-10-2026). */
  notas: string | null;
  /** Quando se abriu, já concluído: sem data, está «por ver». */
  concluidoVistoEm: string | null;
  /** Quando a proposta foi ao cliente (21-10-2026) — nula se ainda não foi, ou se o preço mudou. */
  propostaEnviadaEm?: string | null;
  /** Quando o cliente aceitou o preço na app (28-10-2026, S7) — nula sem resposta. */
  precoAceiteEm?: string | null;
  /**
   * O cliente respondeu ao preço e ainda ninguém foi escolhido (31-10-2026,
   * d2): o «Aceito este preço», uma mensagem no WhatsApp depois do envio, ou a
   * conversa passada a uma pessoa. Vai ao «Orçamentos novos» da Mesa, com o selo.
   */
  clienteRespondeu?: boolean;
  /** De onde entrou o pedido. */
  origem: string | null;
  /** Pelo trabalho todo, por carga ou por hora (22-10-2026). */
  base?: string | null;
  /** d164: a viatura da proposta por carga (chave de `viaturas.ts`); nula sem escolha. */
  viaturaDaCarga?: string | null;
  negociacoes: NegociacaoDoTrabalho[];
  /** O mesmo que `resumoDaOferta` devolve no servidor. */
  resumo: {
    fase: FaseDaOferta;
    enviados: number;
    recusaram: number;
    interessados: NegociacaoDoTrabalho[];
    atribuida: NegociacaoDoTrabalho | null;
  };
};

/**
 * Quem está neste trabalho, para o procurar e filtrar: quem aceitou ou ficou
 * com ele. Oferecido, foi a todos — contar esses punha cada profissional em
 * todos os trabalhos.
 */
export function quemEstaNoTrabalho(t: TrabalhoClyon): NegociacaoDoTrabalho[] {
  return t.negociacoes.filter((n) => n.estado === "aguarda_contratacao" || n.estado === "acordada");
}

/*
 * OS BLOCOS, COMO NA MESA DAS NEGOCIAÇÕES — 19-10-2026.
 *
 * *«Quero que implemente todos os recursos da Mesa das negociações em
 * Trabalhos CLYON.»* — o dono, que escolheu «como a Mesa: cartões + blocos».
 * Eram cinco separadores (Por atribuir, Em curso, Concluídos, Cancelados,
 * Arquivados); passam a blocos, um por cima do outro, pela ordem do que pede
 * alguém: primeiro o que está feito e falta confirmar, depois o que precisa
 * de si (escolher quem o faz, ou ninguém aceitou). Concluídos, Cancelados e
 * Arquivados começam fechados.
 *
 * CONCLUÍDOS, CANCELADOS E ARQUIVADOS SÃO DE TODOS — 17-10-2026. *«Coloque
 * também a opção dos trabalhos arquivados, mas quero que trabalhos
 * arquivados, concluídos e cancelados reúna todos os trabalhos.»* — o dono,
 * que escolheu «todos os pedidos». Nestes três entram também os pedidos
 * normais da plataforma (`estado`), ao lado dos Trabalhos CLYON.
 */
export type Bloco = "feito" | "precisa" | "espera" | "atribuidos" | "concluidos" | "cancelados" | "arquivados";

const BLOCOS: Array<{
  id: Bloco;
  rotulo: string;
  dica: string;
  fases: FaseDaOferta[];
  estado?: EstadoFechado;
  /** Começa fechado: o que já acabou não pede nada a ninguém. */
  fechadoPorOmissao?: boolean;
  /** O cartão de resumo fica em alarme quando tem trabalhos. */
  alarme?: boolean;
  cor: string;
  vazio: string;
}> = [
  {
    id: "feito",
    rotulo: "Feito — confirmar",
    dica: "O profissional diz que está feito. Veja a prova e confirme: o valor passa para a carteira dele.",
    fases: ["por_confirmar"],
    alarme: true,
    cor: "text-amber-300",
    vazio: "Nenhum trabalho à espera de confirmação.",
  },
  {
    id: "precisa",
    rotulo: "Precisa de si",
    dica: "Alguém aceitou e falta escolher quem o faz — ou ninguém aceitou, e é preciso mexer no valor.",
    fases: ["escolher", "sem_ninguem"],
    alarme: true,
    cor: "text-amber-300",
    vazio: "Nada à espera de si.",
  },
  {
    id: "espera",
    rotulo: "À espera de resposta",
    dica: "Oferecido aos profissionais; ainda ninguém aceitou.",
    fases: ["a_espera"],
    cor: "text-slate-200",
    vazio: "Nenhum trabalho à espera de resposta.",
  },
  {
    id: "atribuidos",
    rotulo: "Atribuídos",
    dica: "Já têm quem o faça. Falta o trabalho acontecer — e o profissional dizer que está feito.",
    fases: ["atribuida"],
    cor: "text-cyan-300",
    vazio: "Nenhum trabalho atribuído por fazer.",
  },
  {
    id: "concluidos",
    rotulo: "Concluídos",
    dica: "Confirmados — os Trabalhos CLYON e os pedidos da plataforma.",
    fases: ["confirmada", "paga"],
    estado: "concluido",
    fechadoPorOmissao: true,
    cor: "text-emerald-300",
    vazio: "Ainda nenhum trabalho concluído.",
  },
  // Cancelados antes de feitos: saíram dos profissionais (08-10-2026).
  {
    id: "cancelados",
    rotulo: "Cancelados",
    dica: "Saíram dos profissionais. «Restaurar» volta a pô-los como estavam.",
    fases: ["cancelada"],
    estado: "cancelado",
    fechadoPorOmissao: true,
    cor: "text-slate-400",
    vazio: "Nenhum trabalho cancelado.",
  },
  // Os Trabalhos CLYON aqui são os de pedido arquivado — ver `blocoDoTrabalho`.
  {
    id: "arquivados",
    rotulo: "Arquivados",
    dica: "Arrumados — os Trabalhos CLYON e os pedidos da plataforma.",
    fases: [],
    estado: "arquivado",
    fechadoPorOmissao: true,
    cor: "text-slate-400",
    vazio: "Nenhum trabalho arquivado.",
  },
];

/** O bloco de um Trabalho CLYON: o pedido arquivado manda; senão, a fase. */
export function blocoDoTrabalho(t: {
  estadoDoPedido: string | null;
  resumo: { fase: FaseDaOferta; atribuida?: (MarcosDoTrabalho & { execucaoEnviadaEm?: string | null }) | null };
}): Bloco | null {
  if (t.estadoDoPedido === "arquivado") return "arquivados";
  /*
   * UMA SÓ DEFINIÇÃO DE CONCLUÍDO — d76 (20-11-2026). Os «Concluídos» são os
   * de `trabalhoConcluido` (pedido-concluido.ts), a mesma regra do fecho
   * automático que põe o pedido «concluido» para as comissões e os Pedidos.
   * Pago ao profissional sem o cliente ter pago nem confirmado (adiantado) já
   * não é concluído: fica onde o trabalho está.
   */
  const a = t.resumo.atribuida ?? null;
  if (!pedidoArrumado(t.estadoDoPedido) && trabalhoConcluido({ status: t.estadoDoPedido, negociacoes: a ? [a] : [] })) {
    return "concluidos";
  }
  if (t.resumo.fase === "paga" || t.resumo.fase === "confirmada") return a?.execucaoEnviadaEm ? "feito" : "atribuidos";
  return BLOCOS.find((b) => b.fases.includes(t.resumo.fase))?.id ?? null;
}

/*
 * «ONDE ESTÁ A BOLA», NUMA FRASE — como na Mesa (19-10-2026). Saber, sem
 * abrir nada, de quem é a vez: de quem aceitar, de si (escolher, confirmar),
 * ou do profissional (fazer o trabalho).
 */
function ondeEstaABola(t: TrabalhoClyon): string {
  const r = t.resumo;
  const a = r.atribuida;
  if (t.estadoDoPedido === "arquivado") return "Arquivado.";
  switch (r.fase) {
    case "a_espera":
      // d137: a empresa saiu e ainda ninguém o tem em aberto — a vez é de quem escolhe o caminho.
      if (empresaTiradaSemOferta(t)) {
        return (
          "A empresa saiu do trabalho — volte a oferecer a todos (o mesmo valor fixo) ou passe a negociação" +
          (t.precoAceiteEm ? ` · o cliente aceitou o preço ${quando(t.precoAceiteEm)}` : "")
        );
      }
      return (
        `Oferecido a ${r.enviados} ${r.enviados === 1 ? "profissional" : "profissionais"} — à espera que alguém aceite` +
        (r.recusaram > 0 ? ` · ${r.recusaram} ${r.recusaram === 1 ? "recusou" : "recusaram"}` : "") +
        (t.precoAceiteEm ? ` · o cliente aceitou o preço ${quando(t.precoAceiteEm)}` : "")
      );
    case "escolher":
      // d130: com o parceiro reservado, a vez é do cliente.
      if (t.reserva?.tipo === "reserva") return `${t.reserva.profissional ?? "Parceiro"} ${MARCA_RESERVADO}`;
      // O cliente aceitou o preço na app (28-10-2026, S7): a vez volta a ser de cá.
      if (t.precoAceiteEm) return `O cliente aceitou o preço ${quando(t.precoAceiteEm)} — escolha quem o faz`;
      // Já com a proposta no cliente, a vez é dele (21-10-2026).
      if (t.propostaEnviadaEm) return `Proposta enviada ao cliente ${quando(t.propostaEnviadaEm)} — à espera da resposta dele`;
      return `${r.interessados.map((n) => n.profissional).join(", ")} ${
        r.interessados.length === 1 ? "aceitou" : "aceitaram"
      } — escolha quem o faz`;
    case "sem_ninguem":
      return `${r.enviados === 1 ? "Quem o recebeu recusou" : `Os ${r.enviados} recusaram`} — mexa no valor ou na taxa`;
    case "atribuida":
      return `${a?.profissional ?? "O profissional"} faz${a?.dataCombinada ? ` ${quando(a.dataCombinada)}` : ""} — falta dizer que está feito`;
    case "por_confirmar":
      // Sem fotografias desde 30-10-2026: confirma-se com o cliente.
      return `${a?.profissional ?? "O profissional"} diz que está feito — por confirmar com o cliente`;
    case "confirmada":
      return `Confirmado — ${a?.profissional ?? "o profissional"} recebe ${euros(ganhosDe(t))}`;
    case "paga":
      return `Pago a ${a?.profissional ?? "o profissional"}`;
    case "cancelada":
      return "Cancelado — saiu dos profissionais.";
  }
}

/** O porquê de um trabalho estar no «Salte para um», em três palavras. */
export function porqueSaltar(t: TrabalhoClyon): string {
  const r = t.resumo;
  if (r.fase === "por_confirmar") return "diz que está feito";
  if (r.fase === "sem_ninguem") return "ninguém aceitou";
  const n = r.interessados.length;
  return `${n} ${n === 1 ? "aceitou" : "aceitaram"}`;
}

const COR_DA_FASE: Record<FaseDaOferta, string> = {
  escolher: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  a_espera: "border-slate-600 bg-slate-800/60 text-slate-300",
  sem_ninguem: "border-red-500/40 bg-red-500/10 text-red-300",
  atribuida: "border-cyan-500/40 bg-cyan-500/10 text-cyan-300",
  por_confirmar: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  confirmada: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  paga: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  cancelada: "border-slate-600 bg-slate-800/60 text-slate-400",
};

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Cada um a quem foi oferecido, em palavras — a lista da Mesa (19-10-2026). */
const ESTADO_DA_OFERTA: Record<string, { rotulo: string; cor: string }> = {
  aberta: { rotulo: "ainda não respondeu", cor: "bg-slate-800 text-slate-300" },
  aguarda_contratacao: { rotulo: "aceitou", cor: "bg-amber-500/15 text-amber-300" },
  acordada: { rotulo: "ficou com ele", cor: "bg-emerald-500/15 text-emerald-300" },
  desistida: { rotulo: "recusou", cor: "bg-red-500/10 text-red-300" },
  morta: { rotulo: "saiu", cor: "bg-slate-800 text-slate-500" },
};

/** O que o profissional recebe: o valor menos a taxa — nos antigos, o valor todo. */
function ganhosDe(t: { valorFixo: number; taxa: number | null; taxaDoProfissional?: number | null }): number {
  return t.taxa != null ? quantoOProfissionalRecebe(t.valorFixo, taxasDoTrabalhoClyon(t.taxaDoProfissional ?? t.taxa)) : t.valorFixo;
}

const euros = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(2).replace(".", ",")} €`;

/** «sex., 2 out., 09:00» — em Lisboa, onde o trabalho acontece. */
function quando(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * UM TRABALHO CLYON, COM AS ACÇÕES DELE — 20-10-2026 (a Mesa e os Trabalhos
 * CLYON num só, fase 2). O cartão e tudo o que ele faz — escolher, confirmar,
 * o valor, cancelar com motivo, restaurar, a nota, o «porquê?», voltar a
 * oferecer, avaliar, a proposta, a ficha e o editor — num componente só, para
 * a Mesa o pôr nos blocos dela. Cada acção vai pela rota
 * dos Trabalhos CLYON e diz a quem o mostra o que aconteceu (`onAviso`,
 * `onErro`); as janelas são dele.
 */
export function TrabalhoClyonComAccoes({
  t,
  cor = null,
  corDoBloco,
  abrirAoInicio = false,
  marcado,
  onMarcar,
  comTipo = false,
  onMudou,
  onAviso,
  onErro,
  onRestaurado,
  onRedistribuir,
  aRedistribuir = false,
}: {
  t: TrabalhoClyon;
  cor?: CorDoProfissional | null;
  /** Na Mesa: a cor do bloco onde está, como as negociações (`corDoCartao`). */
  corDoBloco?: string;
  abrirAoInicio?: boolean;
  marcado?: boolean;
  onMarcar?: () => void;
  /** Na Mesa, ao lado das negociações: a etiqueta «Valor fixo». */
  comTipo?: boolean;
  /** Mudou alguma coisa — quem o mostra volta a ler a lista. */
  onMudou: () => void;
  onAviso: (texto: string) => void;
  onErro: (texto: string) => void;
  /** Restaurado: quem o mostra leva o ecrã até ele. */
  onRestaurado?: (pedidoId: number) => void;
  /** d151: o «Redistribuir» da Mesa — a mesma função e a mesma rota das negociações. */
  onRedistribuir?: () => void;
  aRedistribuir?: boolean;
}) {
  const { token } = useAdminAuth();
  const [ocupado, setOcupado] = useState<number | null>(null);
  // A tela vermelha dos trabalhos que ainda não estão na data — 14-10-2026.
  const { confirmarSeFuturo, aviso: avisoDeData } = useAvisoDeDataFutura();
  /** A nota e o «visto» mudam já no ecrã, antes de a lista voltar. */
  const [notaAqui, setNotaAqui] = useState<string | null | undefined>(undefined);
  const [vistoAqui, setVistoAqui] = useState(false);
  useEffect(() => setNotaAqui(undefined), [t.notas]);
  /** d164: a viatura escolhida no cartão, antes de a proposta a gravar. */
  const [viaturaAqui, setViaturaAqui] = useState<string | null>(null);
  const tAqui: TrabalhoClyon = {
    ...t,
    notas: notaAqui === undefined ? t.notas : notaAqui,
    concluidoVistoEm: t.concluidoVistoEm ?? (vistoAqui ? new Date().toISOString() : null),
    viaturaDaCarga: viaturaAqui ?? t.viaturaDaCarga ?? null,
  };

  async function agir(url: string, corpo: Record<string, unknown>, negociacaoId: number, feito: string): Promise<boolean> {
    if (!token) return false;
    setOcupado(negociacaoId);
    onErro("");
    onAviso("");
    try {
      // d121: sem guia verificada, pergunta e repete com o sim explícito.
      const res = await fetchComAConfirmacaoDaGuia(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(corpo),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) {
        onErro(dados.error ?? "Não foi possível.");
        return false;
      }
      onAviso(typeof dados.feito === "string" && dados.reservado ? dados.feito : feito);
      onMudou();
      return true;
    } catch {
      onErro("Erro de rede.");
      return false;
    } finally {
      setOcupado(null);
    }
  }

  /*
   * O SIM DO CLIENTE ANTES DE ATRIBUIR — d130 (o #652). Sem ele, escolher ou
   * atribuir abre a janela: reservar e enviar o valor, ou atribuir já com o
   * sim dado por telefone. Ver `sim-do-cliente.ts`.
   */
  const [semOSim, setSemOSim] = useState<
    { tipo: "atribuir"; providerId: number; nome: string } | { tipo: "escolher"; n: NegociacaoDoTrabalho } | null
  >(null);
  const propostaDoValor = () =>
    linkDaPropostaClyon(
      {
        ...t,
        quando: t.resumo.atribuida?.dataCombinada ?? t.dataAgendada,
        profissional: t.resumo.atribuida?.profissional ?? null,
        novoModelo: t.noNovoModelo === true,
        comValidade: true,
      },
      new Date(),
    );
  /** O valor ao cliente pelo caminho de sempre: a proposta no WhatsApp, marcada como enviada. */
  async function enviarOValorAoCliente(): Promise<boolean> {
    const p = propostaDoValor();
    if (!p || !token) return false;
    void abrirWhatsAppNaLingua(t.telefone, p.texto, token);
    await fetch("/api/admin/trabalhos-clyon", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ pedidoId: t.pedidoId, accao: "proposta_aberta" }),
    }).catch(() => null);
    onMudou();
    return true;
  }
  async function responderAoSemOSim(sim: SimDoCliente) {
    const alvo = semOSim;
    setSemOSim(null);
    if (!alvo) return;
    const nome = alvo.tipo === "atribuir" ? alvo.nome : alvo.n.profissional;
    const ok =
      alvo.tipo === "atribuir"
        ? await mexer({ accao: "atribuir", providerId: alvo.providerId, simDoCliente: sim }, (d) => String(d.feito ?? `#${t.pedidoId} atribuído.`))
        : await agir(
            "/api/admin/trabalhos-clyon/escolher",
            { negociacaoId: alvo.n.negociacaoId, simDoCliente: sim },
            alvo.n.negociacaoId,
            `#${t.pedidoId} atribuído a ${alvo.n.profissional}. Foi avisado por email e WhatsApp.`,
          );
    if (!ok || sim !== "reservar") return;
    if (await enviarOValorAoCliente()) {
      onAviso(`#${t.pedidoId}: ${nome} reservado — o valor foi ao cliente; fica atribuído quando ele aceitar.`);
    } else {
      onAviso(`#${t.pedidoId}: ${nome} reservado. Envie o valor ao cliente — fica atribuído quando ele aceitar.`);
    }
  }
  // «Pedir o sim do cliente» (2): já atribuído sem ele.
  async function pedirOSim() {
    if (!(await mexer({ accao: "pedir_sim" }, (d) => String(d.feito ?? "Marcado.")))) return;
    if (await enviarOValorAoCliente()) onAviso(`#${t.pedidoId}: o valor foi ao cliente — atribuído, falta o sim dele.`);
  }
  const reservaRecusada = () => {
    const quem = t.reserva?.profissional ?? "o parceiro reservado";
    if (!window.confirm(`O cliente do #${t.pedidoId} não aceitou o valor?\n\nA reserva de ${quem} cai, e ele é avisado por WhatsApp.`)) return;
    void mexer({ accao: "reserva_recusada" }, (d) => String(d.feito ?? "A reserva caiu."));
  };

  function escolher(n: NegociacaoDoTrabalho) {
    if (!t.precoAceiteEm) {
      setSemOSim({ tipo: "escolher", n });
      return;
    }
    const outros = t.resumo.interessados.length - 1;
    if (
      !window.confirm(
        `Dar o trabalho #${t.pedidoId} a ${n.profissional}? Recebe ${euros(ganhosDe(t))}.` +
          (outros > 0 ? `\n\n${outros === 1 ? "O outro que aceitou fica" : `Os outros ${outros} que aceitaram ficam`} de fora.` : ""),
      )
    ) {
      return;
    }
    void agir(
      "/api/admin/trabalhos-clyon/escolher",
      { negociacaoId: n.negociacaoId },
      n.negociacaoId,
      `#${t.pedidoId} atribuído a ${n.profissional}. Foi avisado por email e WhatsApp.`,
    );
  }

  async function confirmar(n: NegociacaoDoTrabalho, semProva: boolean) {
    if (
      !(await confirmarSeFuturo(
        [{ pedidoId: t.pedidoId, quando: n.dataCombinada ?? t.dataAgendada }],
        "confirmar que este trabalho está feito",
      ))
    )
      return;
    if (
      !window.confirm(
        semProva
          ? `${n.profissional} ainda não deu o #${t.pedidoId} por feito. Confirmar mesmo assim?\n\nO que recebe (${euros(ganhosDe(t))}) fica disponível na carteira dele.`
          : `Confirmar que o #${t.pedidoId} está feito?\n\nO que recebe (${euros(ganhosDe(t))}) fica disponível na carteira de ${n.profissional}.`,
      )
    ) {
      return;
    }
    void agir(
      "/api/admin/trabalhos-clyon/confirmar",
      { negociacaoId: n.negociacaoId, semProva },
      n.negociacaoId,
      `#${t.pedidoId} confirmado. O valor está na carteira de ${n.profissional}.`,
    );
  }

  /*
   * MEXER NUM TRABALHO JÁ OFERECIDO — 08-10-2026. O valor e a taxa (quem já
   * o tinha aceite volta a ter de aceitar), o cancelamento (todos avisados),
   * e o preço ao cliente dos antigos. A rota escreve no histórico do pedido
   * quem mudou, de quanto para quanto.
   */
  async function mexer(corpo: Record<string, unknown>, feito: (d: Record<string, unknown>) => string): Promise<boolean> {
    if (!token) return false;
    setOcupado(t.pedidoId);
    onErro("");
    onAviso("");
    try {
      const res = await fetchComAConfirmacaoDaGuia("/api/admin/trabalhos-clyon", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pedidoId: t.pedidoId, ...corpo }),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) {
        onErro(dados.error ?? "Não foi possível guardar.");
        return false;
      }
      onAviso(feito(dados));
      onMudou();
      return true;
    } catch {
      onErro("Erro de rede.");
      return false;
    } finally {
      setOcupado(null);
    }
  }

  const guardarPreco = (texto: string) =>
    mexer({ accao: "preco", precoAoCliente: texto }, (d) =>
      `#${t.pedidoId}: preço ao cliente ${euros(Number(d.precoAoCliente))} sem IVA.`,
    );

  const guardarValor = (valor: string, taxa: number, base: BaseDoPreco, motivoTaxa: string) =>
    mexer({ accao: "valor", valor, taxa, base, motivoTaxa }, (d) => String(d.feito ?? `#${t.pedidoId}: valor mudado.`));

  /*
   * RESTAURAR — 16-10-2026, *«coloque a opção de restaurar pedido cancelado»*.
   * O outro lado do cancelar: volta como estava, a quem o tinha ou a quem
   * estava oferecido, com o mesmo valor — e sem avisar ninguém (decisão do
   * dono). Depois quem o mostra leva o ecrã até ele (`onRestaurado`).
   */
  function restaurar(t: TrabalhoClyon) {
    if (
      !window.confirm(
        `Restaurar o trabalho #${t.pedidoId}?\n\nVolta como estava antes de ser cancelado: a quem o tinha, ou aos profissionais a quem estava oferecido, com o mesmo valor. Ninguém é avisado.`,
      )
    ) {
      return;
    }
    void mexer({ accao: "restaurar" }, (d) => `#${t.pedidoId}: ${String(d.feito ?? "restaurado.")}`).then((ok) => {
      if (ok) onRestaurado?.(t.pedidoId);
    });
  }

  /*
   * O «ANOTAR» — a mesma nota do pedido que a Mesa escreve (`notasInternas`),
   * pela mesma rota. 19-10-2026.
   */
  async function guardarNota(texto: string): Promise<boolean> {
    if (!token) return false;
    const limpo = texto.trim().slice(0, 500);
    setNotaAqui(limpo || null);
    try {
      const res = await fetch(`/api/admin/pedidos/${t.pedidoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ notasInternas: limpo || null }),
      });
      if (!res.ok) {
        onErro("Não foi possível guardar a nota.");
        return false;
      }
      return true;
    } catch {
      onErro("Erro de rede.");
      return false;
    } finally {
      onMudou();
    }
  }

  /*
   * «PORQUÊ?» — quantos profissionais o trabalho alcança hoje e porque não
   * chega aos outros, pela mesma rota da Mesa. Só quando se pergunta.
   */
  const [alcance, setAlcance] = useState<string | undefined>(undefined);
  async function porquePoucos(pedidoId: number) {
    if (!token || alcance === "a-ler") return;
    setAlcance("a-ler");
    try {
      const res = await fetch(`/api/admin/negociacoes/alcance?pedidoId=${pedidoId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (!res.ok) {
        setAlcance(d.error ?? "Não foi possível calcular.");
        return;
      }
      const chegam = d.elegiveis?.length ?? 0;
      const fora = (d.candidatos ?? 0) - chegam;
      // d35: quem se marcou indisponível no dia do pedido (os nomes, para a equipa decidir).
      const indisponiveis = ((d.todos ?? []) as Array<{ nome: string; elegivel: boolean; indisponibilidade?: string | null }>)
        .filter((t) => t.elegivel && t.indisponibilidade)
        .map((t) => `${t.nome} (${t.indisponibilidade})`);
      setAlcance(
        (fora > 0 && d.porque
          ? `Hoje chegaria a ${chegam} de ${d.candidatos}. Os outros ${fora}: ${d.porque}.`
          : `Hoje chegaria a ${chegam} de ${d.candidatos} — não há ninguém de fora.`) +
          (indisponiveis.length > 0 ? ` Indisponíveis neste dia: ${indisponiveis.join(", ")}.` : ""),
      );
    } catch {
      setAlcance("Erro de rede.");
    }
  }

  /*
   * O CONCLUÍDO «POR VER» — como na Mesa: abrir um concluído que ainda não
   * se viu é vê-lo; o carimbo grava-se e o destaque apaga-se.
   */
  function marcarVisto() {
    if (!token) return;
    // Pela rota dos Trabalhos CLYON: um assistente só com esta secção não abre a da Mesa.
    void fetch("/api/admin/trabalhos-clyon", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ accao: "visto", pedidoId: t.pedidoId }),
    }).catch(() => {});
    setVistoAqui(true);
  }

  /*
   * OS RECURSOS DA MESA NO TRABALHO — 19-10-2026: voltar a oferecer a quem
   * recusou, dar a nota, mandar a proposta pela CLYON, cancelar com motivo e
   * abrir a ficha com o histórico.
   */
  const reoferecer = (negociacaoId: number | null) => {
    const tirada = t.negociacoes.some((n) => n.retiradaEm);
    const quem =
      negociacaoId == null
        ? tirada
          ? "a todos (a empresa tirada fica de fora)"
          : "a todos os que recusaram"
        : `a ${t.negociacoes.find((n) => n.negociacaoId === negociacaoId)?.profissional ?? "esse profissional"}`;
    if (!window.confirm(`Voltar a oferecer o #${t.pedidoId} ${quem}, com o mesmo valor?\n\nVolta a aparecer-lhe para aceitar ou recusar, e é avisado por WhatsApp.`)) return;
    void mexer({ accao: "reoferecer", negociacaoId }, (d) => String(d.feito ?? `#${t.pedidoId} oferecido outra vez.`));
  };

  // «Atribuir directamente a…» (11-11-2026, o #591): a confirmação é no cartão.
  const atribuir = (providerId: number, nome?: string) => {
    // d130: sem o sim do cliente, a janela das duas escolhas.
    if (!t.precoAceiteEm) {
      setSemOSim({ tipo: "atribuir", providerId, nome: nome || `o parceiro #${providerId}` });
      return;
    }
    void mexer({ accao: "atribuir", providerId }, (d) => String(d.feito ?? `#${t.pedidoId} atribuído.`));
  };

  async function avaliar(n: NegociacaoDoTrabalho, estrelas: number, comentario: string | undefined, comoDisse: string): Promise<string | null> {
    if (!token) return "Sem sessão.";
    try {
      const res = await fetch("/api/admin/trabalhos-clyon", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pedidoId: t.pedidoId, accao: "avaliar", negociacaoId: n.negociacaoId, estrelas, comentario, comoDisse }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return d.error ?? "Não foi possível avaliar.";
      onAviso(`#${t.pedidoId}: nota de ${estrelas} ${estrelas === 1 ? "estrela" : "estrelas"} dada a ${n.profissional}.`);
      onMudou();
      return null;
    } catch {
      return "Erro de rede.";
    }
  }

  // O link do WhatsApp abriu: conta como enviada (21-10-2026).
  const propostaAberta = () => {
    void mexer({ accao: "proposta_aberta" }, (d) => String(d.feito ?? "Proposta enviada."));
  };

  /*
   * A VIATURA DA PROPOSTA POR CARGA — d164 (30-11-2026). Escolhida no cartão,
   * grava-se logo (e a proposta grava a do valor, se ninguém escolheu): a
   * frase «1 carga = …» e a imagem saem sempre com a mesma.
   */
  const escolherViatura = (chave: string) => {
    setViaturaAqui(chave);
    void mexer({ accao: "viatura", viatura: chave }, (d) => String(d.feito ?? `#${t.pedidoId}: viatura escolhida.`));
  };

  /*
   * A PROPOSTA POR CARGA PELO WHATSAPP DA CLYON, COM A IMAGEM — d164b (dono,
   * 30-11-2026: «Sim, põe o botão»). Só nas propostas por carga de recolhas e
   * esvaziamentos: o texto (com «1 carga = …») e logo a seguir a imagem da
   * viatura, pelo número da CLYON (`accao: "proposta"`). Se a imagem falhar, o
   * texto já seguiu. Já enviada há pouco, pergunta antes de repetir.
   */
  const viaturaDaProposta = viaturaDoTrabalho(tAqui);
  async function enviarPelaClyonComAImagem(outraVez = false): Promise<void> {
    if (!token || !viaturaDaProposta) return;
    if (
      !outraVez &&
      !window.confirm(
        `Enviar a proposta do #${t.pedidoId} pelo WhatsApp da CLYON, com a imagem da viatura (${legendaDaViatura(viaturaDaProposta)})?`,
      )
    )
      return;
    setOcupado(t.pedidoId);
    onErro("");
    onAviso("");
    let repetir = false;
    try {
      const res = await fetch("/api/admin/trabalhos-clyon", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pedidoId: t.pedidoId, accao: "proposta", viatura: viaturaDaProposta.chave, outraVez }),
      });
      const d = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.status === 409 && d.jaEnviada === true && !outraVez) {
        repetir = window.confirm(String(d.error ?? "A proposta já foi ao cliente há pouco. Mandar outra vez?"));
      } else if (!res.ok) {
        onErro(String(d.error ?? "Não saiu."));
      } else {
        onAviso(String(d.feito ?? `#${t.pedidoId}: proposta enviada.`));
        onMudou();
      }
    } catch {
      onErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
    if (repetir) await enviarPelaClyonComAImagem(true);
  }

  // «O cliente aceitou (por telefone)» — 29-10-2026 (S20).
  const clienteAceitou = () => {
    if (!window.confirm(`O cliente do #${t.pedidoId} aceitou o preço?\n\nFica registado como o «Aceito este preço» da app e do site.`)) return;
    void mexer({ accao: "cliente_aceitou" }, (d) => String(d.feito ?? "Registado."));
  };

  // «Já enviei»: a proposta seguiu por telefone ou noutro canal (21-10-2026).
  const jaEnviei = () => {
    void mexer({ accao: "ja_enviei" }, (d) => String(d.feito ?? "Marcado como enviado."));
  };

  // Cancelar abre a janela com os motivos da Mesa (19-10-2026).
  const [aCancelar, setACancelar] = useState<TrabalhoClyon | null>(null);
  async function cancelarComMotivo(t: TrabalhoClyon, motivo: string): Promise<string | null> {
    if (!token) return "Sem sessão.";
    try {
      const res = await fetch("/api/admin/trabalhos-clyon", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pedidoId: t.pedidoId, accao: "cancelar", motivo, motivoDoFecho: motivoDoFechoDoTexto(motivo) }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return d.error ?? "Não foi possível cancelar.";
      onAviso(String(d.feito ?? `#${t.pedidoId} cancelado.`));
      onMudou();
      return null;
    } catch {
      return "Erro de rede.";
    }
  }

  /*
   * PASSAR A NEGOCIAÇÃO — 20-10-2026 (a Mesa e os Trabalhos CLYON num só, fase
   * 4). Ninguém aceitou o valor fixo: a oferta sai (`para_negociacao`), e o
   * pedido vai aos profissionais pela rota de sempre do «Negociação» — cada um
   * propõe o seu valor.
   *
   * O VALOR DE PARTIDA PERGUNTA-SE — 20-10-2026. Ia sempre a conta da CLYON,
   * e o #469 (300 € fixo, o cliente aceitou 250 €) saiu a 70 €: foi preciso
   * editar o pedido, e editar recomeçou-o do zero e avisou toda a gente outra
   * vez. A caixa vem com o preço ao cliente que o trabalho tinha; vazia, vai a
   * conta da CLYON, como no «Negociação».
   */
  async function passarANegociacao() {
    if (!token) return;
    const tinha = t.precoAoCliente ?? (t.taxa != null ? t.valorFixo : null);
    const escrito = window.prompt(
      `Passar o #${t.pedidoId} a negociação?

A oferta a valor fixo sai dos profissionais, e o pedido vai-lhes como negociação — cada um propõe o seu valor.

Valor de partida, sem IVA (o que o cliente paga). Corrija-o se o cliente aceitou outro; vazio, vai a conta da CLYON.`,
      tinha != null ? String(tinha).replace(".", ",") : "",
    );
    if (escrito === null) return;
    // Antes de a oferta sair: um valor que a rota recusa deixava o pedido a meio.
    const valor = escrito.trim() === "" ? null : validarValorDesejado(escrito);
    if (valor && !valor.ok) {
      onErro(`#${t.pedidoId}: ${valor.erros[0].mensagem} Não mudou nada.`);
      return;
    }
    if (!(await mexer({ accao: "para_negociacao" }, (d) => String(d.feito ?? "")))) return;
    setOcupado(t.pedidoId);
    try {
      const res = await fetch("/api/admin/negociacoes/promover", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          pedidoId: t.pedidoId,
          ...(valor?.ok ? { valor: valor.valores.valorDesejadoCliente } : {}),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) onAviso(`#${t.pedidoId} passou a negociação e foi enviado aos profissionais.`);
      else onErro(`#${t.pedidoId} passou a negociação, mas não foi enviado: ${d.error ?? "não foi possível"}. Use «Reenviar aos profissionais» na Mesa.`);
    } catch {
      onErro(`#${t.pedidoId} passou a negociação, mas não foi enviado (erro de rede). Use «Reenviar aos profissionais» na Mesa.`);
    } finally {
      setOcupado(null);
      onMudou();
    }
  }

  /** A ficha do pedido, com o histórico — a mesma da Mesa. */
  const [fichaId, setFichaId] = useState<number | null>(null);
  /** O editor do pedido, por cima de tudo. */
  const [aEditar, setAEditar] = useState<number | null>(null);
  /** d137: a empresa saiu com o dia já passado — o editor abre no campo do dia. */
  const [editarODia, setEditarODia] = useState(false);
  const empresaTirada = (r: { feito: string; diaPassou: boolean }) => {
    onErro("");
    onAviso(r.diaPassou ? `${r.feito} O dia do pedido já passou: marque o dia novo.` : r.feito);
    onMudou();
    if (r.diaPassou) {
      setEditarODia(true);
      setAEditar(t.pedidoId);
    }
  };

  return (
    <CartaoDoTrabalho
      t={tAqui}
      cor={cor}
      corDoBloco={corDoBloco}
      abrirAoInicio={abrirAoInicio}
      onPassarANegociacao={() => void passarANegociacao()}
      onRedistribuir={onRedistribuir}
      aRedistribuir={aRedistribuir}
      onEmpresaTirada={empresaTirada}
      ocupado={ocupado}
      comTipo={comTipo}
      onEscolher={escolher}
      onConfirmar={(n, semProva) => void confirmar(n, semProva)}
      onEditar={() => setAEditar(t.pedidoId)}
      onPreco={guardarPreco}
      onValor={guardarValor}
      onCancelar={() => setACancelar(t)}
      onRestaurar={() => restaurar(t)}
      onNota={guardarNota}
      alcance={alcance}
      onPorque={() => void porquePoucos(t.pedidoId)}
      onVisto={marcarVisto}
      onReoferecer={reoferecer}
      onAtribuir={atribuir}
      token={token}
      onAvaliar={avaliar}
      onPropostaAberta={propostaAberta}
      onViatura={escolherViatura}
      onEnviarPelaClyon={() => void enviarPelaClyonComAImagem()}
      onJaEnviei={jaEnviei}
      onClienteAceitou={clienteAceitou}
      onPedirOSim={() => void pedirOSim()}
      onReservaRecusada={reservaRecusada}
      onFicha={() => setFichaId(t.pedidoId)}
      onMudou={onMudou}
      marcado={marcado}
      onMarcar={onMarcar}
      janelas={
        <>
          {avisoDeData}
          {semOSim && (
            <JanelaDoSimDoCliente
              pedidoId={t.pedidoId}
              profissional={semOSim.tipo === "atribuir" ? semOSim.nome : semOSim.n.profissional}
              valor={(() => {
                const p = propostaDoValor();
                const semIva = t.taxa != null ? t.valorFixo : t.precoAoCliente;
                return p ? `${euros(p.total)} com IVA${semIva != null ? ` (${euros(semIva)} sem IVA)` : ""}${unidadeDaBase(lerBase(t.base))}` : null;
              })()}
              podeEnviar={propostaDoValor() != null}
              onEscolher={(sim) => void responderAoSemOSim(sim)}
              onFechar={() => setSemOSim(null)}
            />
          )}
          {aCancelar && (
            <JanelaDeCancelarTrabalho
              t={aCancelar}
              onFechar={() => setACancelar(null)}
              onCancelar={async (motivo) => {
                const falhou = await cancelarComMotivo(aCancelar, motivo);
                if (!falhou) setACancelar(null);
                return falhou;
              }}
            />
          )}

          {/* A ficha e o histórico do pedido — a mesma da Mesa (19-10-2026). */}
          {fichaId != null && token && (
            <PedidoDetailModal
              id={fichaId}
              token={token}
              isAdmin
              permitirApagar={false}
              onClose={() => setFichaId(null)}
              onUpdated={() => onMudou()}
            />
          )}

          {/*
            EDITAR O PEDIDO — 07-10-2026, «deixe a opção de editar o pedido».

            O mesmo editor da Agenda e das Negociações, por cima da lista. Num
            Trabalho CLYON gravar não recomeça nada: a oferta segue com quem a
            recebeu, com o mesmo valor fixo (`recomecar-do-zero.ts`).

            Fecha pelo botão, e só pelo botão: são catorze campos e fotografias, e
            um clique ao lado não pode deitá-los fora.
          */}
          {aEditar != null && (
            <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#0B1220] p-4 sm:p-8">
              <div className="mx-auto max-w-5xl">
                <RegistarPedido
                  editarId={aEditar}
                  focarNoDia={editarODia}
                  onCriado={() => onMudou()}
                  onFechar={() => {
                    setAEditar(null);
                    setEditarODia(false);
                    onMudou();
                  }}
                  /*
                    A CÓPIA, E SÓ A CÓPIA — 16-10-2026 («Duplicar»). O pedido em
                    edição não se reoferece daqui; a cópia é um pedido novo, e
                    oferece-se como um Trabalho CLYON novo, com o valor e a taxa
                    do original já escritos.
                  */
                  ofertaDaCopia={(r, original) => (
                    <FormularioDaOferta
                      token={token}
                      pedidoId={r.id}
                      alcance={r.alcance}
                      referencia={r.valorDePartida}
                      baseInicial={r.base}
                      valorInicial={original.valor}
                      taxaInicial={original.taxa}
                      motivoInicial={original.motivo}
                      // «Manter com o mesmo profissional» (11-11-2026, o #591).
                      atribuirInicial={original.atribuido ?? null}
                      onOferecido={(msg) => {
                        onAviso(msg);
                        onMudou();
                      }}
                    />
                  )}
                />
              </div>
            </div>
          )}
        </>
      }
    />
  );
}

function CartaoDoTrabalho({
  t,
  cor = null,
  abrirAoInicio = false,
  ocupado,
  onEscolher,
  onConfirmar,
  onEditar,
  onPreco,
  onValor,
  onCancelar,
  onRestaurar,
  onNota,
  alcance,
  onPorque,
  onVisto,
  onReoferecer,
  onAtribuir,
  token = null,
  onAvaliar,
  onPropostaAberta,
  onViatura,
  onEnviarPelaClyon,
  onJaEnviei,
  onClienteAceitou,
  onPedirOSim,
  onReservaRecusada,
  onFicha,
  onMudou,
  marcado = false,
  onMarcar,
  comTipo = false,
  corDoBloco,
  onPassarANegociacao,
  onRedistribuir,
  aRedistribuir = false,
  onEmpresaTirada,
  janelas,
}: {
  t: TrabalhoClyon;
  /** A cor deste trabalho na lista — contorno, faixa, fundo e título. */
  cor?: CorDoProfissional | null;
  /** Abre já com o detalhe — quando é o único na lista. */
  abrirAoInicio?: boolean;
  ocupado: number | null;
  onEscolher: (n: NegociacaoDoTrabalho) => void;
  onConfirmar: (n: NegociacaoDoTrabalho, semProva: boolean) => void;
  onEditar: () => void;
  onPreco: (texto: string) => Promise<boolean>;
  onValor: (valor: string, taxa: number, base: BaseDoPreco, motivoTaxa: string) => Promise<boolean>;
  onCancelar: () => void;
  onRestaurar: () => void;
  /** O «Anotar» da Mesa — 19-10-2026. */
  onNota: (texto: string) => Promise<boolean>;
  /** O «porquê?» do alcance: undefined (não perguntado), «a-ler», ou a resposta. */
  alcance?: string;
  onPorque: () => void;
  /** Abrir um concluído por ver é vê-lo. */
  onVisto: () => void;
  /** Voltar a oferecer a quem recusou — a um, ou a todos (`null`). */
  onReoferecer: (negociacaoId: number | null) => void;
  /** «Atribuir directamente a…» — 11-11-2026 (o #591). */
  onAtribuir?: (providerId: number, nome?: string) => void;
  token?: string | null;
  onAvaliar: (n: NegociacaoDoTrabalho, estrelas: number, comentario: string | undefined, comoDisse: string) => Promise<string | null>;
  onPropostaAberta: () => void;
  /** d164: a viatura da proposta por carga, escolhida no cartão. */
  onViatura?: (chave: string) => void;
  /** d164b: a proposta por carga pelo WhatsApp da CLYON, com a imagem da viatura. */
  onEnviarPelaClyon?: () => void;
  onJaEnviei: () => void;
  onClienteAceitou: () => void;
  /** d130: já atribuído sem o sim do cliente — pede-lho (envia o valor). */
  onPedirOSim?: () => void;
  /** d130: o cliente não aceitou o valor — a reserva cai. */
  onReservaRecusada?: () => void;
  onFicha: () => void;
  onMudou: () => void;
  /** Marcado para as acções em lote — 19-10-2026, como na Mesa. */
  marcado?: boolean;
  onMarcar?: () => void;
  /** Na Mesa: a etiqueta «Valor fixo» (20-10-2026). */
  comTipo?: boolean;
  /** Na Mesa: a cor do bloco, com o traço à esquerda (20-10-2026). */
  corDoBloco?: string;
  /** Ninguém aceitou: passa a negociação (20-10-2026, fase 4). */
  onPassarANegociacao?: () => void;
  /** d151: voltar a enviar aos parceiros que o alcançam e ainda não o têm, com o mesmo valor fixo. */
  onRedistribuir?: () => void;
  aRedistribuir?: boolean;
  /** d137: a empresa saiu do trabalho (e se o dia já passou). */
  onEmpresaTirada?: (r: { feito: string; diaPassou: boolean }) => void;
  /** As janelas do cartão (cancelar, a ficha, o editor) — `TrabalhoClyonComAccoes`. */
  janelas?: ReactNode;
}) {
  const r = t.resumo;
  const a = r.atribuida;
  const dia = quando(a?.dataCombinada ?? t.dataAgendada);
  /*
   * A FOLHA DE UM TRABALHO À HORA — d26, 15-11-2026. O quadro «Folha do
   * trabalho» da Mesa aparece aqui também, com ou sem horas; e o «Já está
   * feito» de um trabalho à hora espera pela folha preenchida.
   */
  const porHora = lerBase(t.base) === "hora";
  // d64: os vários dias do trabalho (lidos pelo «Vários dias»), para a adjudicação dizer os dias todos.
  const [diasLidos, setDiasLidos] = useState<DiaDoTrabalho[]>([]);
  const [folhaMarcada, setFolhaMarcada] = useState<boolean | null>(null);
  const [abrirFolha, setAbrirFolha] = useState(0);
  const [semFolha, setSemFolha] = useState(false);
  const confirmarComFolha = (n: NegociacaoDoTrabalho, semProva: boolean) => {
    if (porHora && folhaMarcada !== true) {
      setSemFolha(true);
      return;
    }
    setSemFolha(false);
    onConfirmar(n, semProva);
  };
  /*
   * FECHADO ATÉ SE CLICAR — 17-10-2026, *«Vamos deixar por padrão os pedidos
   * fechados e só abrir com as informações detalhadas quando forem
   * clicados.»* Fechado, vê-se a linha de cima: o número, o serviço, o
   * cliente, o estado e o valor. A conta, os profissionais e os botões ficam
   * por baixo, ao abrir.
   */
  const [aberto, setAberto] = useState(abrirAoInicio);
  useEffect(() => {
    if (abrirAoInicio) setAberto(true);
  }, [abrirAoInicio]);
  const porVer = (r.fase === "confirmada" || r.fase === "paga") && !t.concluidoVistoEm;
  // d147: com a nota por recolher, abrir já não fecha o «por ver» — fecha-se pela caixa «Depois do trabalho».
  const fechaAoAbrir = oPorVerFechaAoAbrir({ avaliado: a?.estrelas != null, clyonPodeAvaliar: Boolean(a?.confirmadoEm) });
  const [aEscreverNota, setAEscreverNota] = useState(false);
  const [rascunho, setRascunho] = useState("");
  const [aGuardarNota, setAGuardarNota] = useState(false);
  /** A fotografia aberta da prova, ou nenhuma. */
  const [fotoAberta, setFotoAberta] = useState<number | null>(null);
  const guardar = async (texto: string) => {
    setAGuardarNota(true);
    if (await onNota(texto)) setAEscreverNota(false);
    setAGuardarNota(false);
  };
  const entrou = instanteDaBase(t.criadoEm);
  const telefone = telefoneLegivel(t.telefone) || t.telefone;
  const [aMudarPreco, setAMudarPreco] = useState(false);
  const [precoEscrito, setPrecoEscrito] = useState("");
  const [aMudarValor, setAMudarValor] = useState(false);
  const [valorEscrito, setValorEscrito] = useState("");
  const [taxaEscolhida, setTaxaEscolhida] = useState<number | null>(null);
  const [baseEscolhida, setBaseEscolhida] = useState<BaseDoPreco>("total");
  // Porque fica abaixo do escalão — obrigatório só aí (25-10-2026, d18).
  const [motivoEscrito, setMotivoEscrito] = useState("");
  const taxaAbaixo = t.taxa != null && taxaAbaixoDoEscalao(t.valorFixo, t.taxa);
  /*
   * MUDA-SE ATÉ ESTAR FEITO — 08-10-2026. Depois de o profissional dar o
   * trabalho por feito, o dinheiro já tem dono, e o valor não se mexe aqui.
   */
  const aindaSeMuda = (["escolher", "a_espera", "sem_ninguem", "atribuida"] as FaseDaOferta[]).includes(r.fase);
  const ganhos = ganhosDe(t);
  /** O modelo de 15-11 (d54): o cliente paga ao parceiro — sem «Paga à CLYON», sem referências ao cliente. */
  const novoModelo = t.noNovoModelo === true;
  /** Cada fase só com os seus botões — d55 (`botoes-das-fases.ts`). */
  const botoes = botoesDaFaseDoTrabalhoClyon(r.fase, novoModelo);
  /*
   * A PROPOSTA NO WHATSAPP DO CLIENTE — 08-10-2026. Sem preço ao cliente (um
   * antigo sem ele) ou sem telemóvel que abra no WhatsApp, não há botão; e
   * num cancelado não há proposta nenhuma a fazer.
   */
  // d55: só antes de haver quem o faça (o #623 mostrava-a já feito).
  // d164: por carga (recolha ou esvaziamento), a viatura — na frase da proposta e em imagem.
  const viatura = viaturaDoTrabalho(t);
  const proposta =
    !botoes.proposta
      ? null
      : linkDaPropostaClyon(
          // d62: com «Esta proposta é válida até …».
          { ...t, quando: a?.dataCombinada ?? t.dataAgendada, profissional: a?.profissional ?? null, novoModelo: novoModelo, comValidade: true },
          new Date(),
        );
  /*
   * A ADJUDICAÇÃO NO WHATSAPP DO CLIENTE — 21-10-2026. Há profissional e o
   * trabalho ainda está por fazer: «Excelente, Daniela! O serviço fica então
   * agendado e adjudicado…», com os métodos de pagamento. Ver
   * `mensagem-de-adjudicacao.ts`. Os métodos de pagamento vêm das Configs
   * (27-10-2026); sem eles, a mensagem diz que os dados seguem a seguir.
   */
  const { metodos: metodosDePagamento, lido: metodosLidos } = useMetodosDePagamento();
  /*
   * AS FORMAS DE PAGAMENTO ESCOLHEM-SE NO BOTÃO — 27-10-2026 (d14): dados do
   * dono, referência Multibanco ou MB WAY do euPago. Ver `EnviarAdjudicacao`.
   * Sem telemóvel que abra no WhatsApp, não há botão.
   */
  // d63: o valor ao cliente para a frase da base — por carga, o de uma carga; por hora, sem número.
  const contaDaAdjudicacao = a && lerBase(t.base) !== "hora" ? contaDoTrabalhoClyon(t, null, Boolean(a.semFactura)) : null;
  const valorDaAdjudicacao = contaDaAdjudicacao ? { semIva: contaDaAdjudicacao.semIva, total: contaDaAdjudicacao.total } : null;
  // d55: nos Contratados; e nos Feitos do modelo novo, como «Enviar dados para pagamento».
  const dadosDaAdjudicacao =
    botoes.adjudicacao && a && !a.confirmadoEm
      ? {
          cliente: t.cliente,
          telefone: t.telefone,
          servico: t.servico,
          localidade: t.localidade,
          // d63: a base e o valor ao cliente (por carga, o de uma carga), para a frase da base.
          base: lerBase(t.base),
          valor: valorDaAdjudicacao,
          dias: diasLidos,
          quando: a.dataCombinada ?? t.dataAgendada,
          empresa: a.profissional,
          responsavel: a.responsavel ?? null,
          telefoneDaEmpresa: a.telefone ?? null,
        }
      : null;
  const adjudicacao =
    a && dadosDaAdjudicacao && linkDaAdjudicacao(dadosDaAdjudicacao, new Date())
      ? { negociacaoId: a.negociacaoId, dados: dadosDaAdjudicacao }
      : null;
  /*
   * Para onde vai o dinheiro, degrau a degrau (15-10-2026): num cancelado, a
   * lado nenhum. Concluído (confirmado ou já pago ao profissional), o
   * dinheiro do cliente conta como recebido — é o que a carteira já assume
   * de um Trabalho CLYON (`oClientePagou`).
   */
  const contaAntiga =
    r.fase === "cancelada" ? null : contaDoTrabalhoClyon(t, r.fase === "confirmada" || r.fase === "paga", Boolean(a?.semFactura));
  /*
   * NO MODELO DE 15-11 (d54) a conta é a do modelo novo: o cliente paga ao
   * profissional, e o profissional passa à CLYON a taxa e o IVA dela. Com quem
   * o faça, a do servidor (`FaturasDoTrabalho`: o regime e os pagamentos dele,
   * e a antiga se ele disser que ficou no antigo); antes, a estimativa.
   */
  const conta = novoModelo ? null : contaAntiga;
  // d163: ainda sem quem o faça, contrata-se agora — a fatura única vale se já estiver em vigor (o relógio do navegador).
  const contaNova = r.fase === "cancelada" || !novoModelo || a ? null : contaDoTrabalhoClyonNoNovoModelo(t, "normal", false, new Date());
  /*
   * «ENVIAR VALORES PARA PAGAMENTO» — 05-11-2026 (d19). Há quem faça o
   * trabalho, há valor final (a conta), há telemóvel, e o cliente ainda não
   * pagou: nem pagamento entrado, nem o profissional já pago.
   */
  // No modelo novo (d54) não há: o cliente paga ao parceiro, pelo «Enviar adjudicação».
  const valoresParaPagamento =
    !novoModelo && botoes.valoresParaPagamento && a && conta && t.telefone && !a.clientePagouEm && !a.pagoEm
      ? {
          pedidoId: t.pedidoId,
          cliente: t.cliente,
          servico: t.servico,
          localidade: t.localidade,
          quando: a.dataCombinada ?? t.dataAgendada,
          base: t.base ?? null,
          conta: { semIva: conta.semIva, iva: conta.iva, total: conta.total },
        }
      : null;

  return (
    <li id={`trabalho-${t.pedidoId}`} className={`scroll-mt-16 rounded-2xl border px-3 py-2 ${t.foraDaZona ? `border-l-4 ${BORDA_FORA_DA_ZONA}` : cor ? `border-l-4 ${cor.grupo}` : corDoBloco ? `border-l-4 ${corDoBloco}` : "border-slate-800 bg-slate-900/60"}${porVer && !t.foraDaZona ? " ring-2 ring-emerald-400/60" : ""}`}>
      {/* d128: o ⚠ no topo, com a distância, o que fica parado e os dois botões. */}
      {t.foraDaZona && (
        <ForaDaZonaNoCartao
          pedidoId={t.pedidoId}
          estado={t.foraDaZona}
          token={token}
          onCorrigir={onEditar}
          onCancelado={() => onMudou?.()}
        />
      )}
      <div className="flex items-start gap-2.5">
      {/* Marcar, para as acções em lote — fora do botão que abre o cartão. */}
      {onMarcar && (
        <input
          type="checkbox"
          checked={marcado}
          onChange={onMarcar}
          aria-label={`Seleccionar o trabalho #${t.pedidoId}`}
          className="mt-1 h-3.5 w-3.5 shrink-0 cursor-pointer rounded border-slate-600 bg-slate-950 accent-cyan-500"
        />
      )}
      {/*
        A LINHA QUE ABRE — um botão até 21-10-2026; passou a `linhaQueAbre`,
        como na Mesa, para o telemóvel dentro dela poder ser um link (abre o
        WhatsApp do cliente) sem abrir o cartão.
      */}
      <div
        {...linhaQueAbre(() => {
          if (porVer && !aberto && fechaAoAbrir) onVisto();
          setAberto((v) => !v);
        }, `${aberto ? "Fechar" : "Abrir"} o trabalho #${t.pedidoId}`)}
        aria-expanded={aberto}
        className="flex min-w-0 flex-1 cursor-pointer flex-wrap items-start justify-between gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60"
      >
        <div className="min-w-0">
          {/*
            O NÚMERO E O NOME À FRENTE — 21-10-2026. *«Coloque o nome dos clientes depois do número do pedido; a categoria (mudança, recolha de monos…) coloque-a em baixo — o número do pedido e o nome do cliente com mais destaque.»* — o dono.
          */}
          <p className={`flex items-center gap-1.5 text-[15px] font-bold ${cor ? cor.nome : "text-white"}`}>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${aberto ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
            #{t.pedidoId} · {t.cliente || "Cliente sem nome"}
            {/* «POR VER» ESCRITO — 22-10-2026: o realce verde não se via no bloco verde dos Concluídos. */}
            {porVer && (
              <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-950">
                Por ver
              </span>
            )}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400">
            <span className="font-semibold text-slate-200">{maiuscula(servicoEmPalavras(t.servico))}</span>
            <span>
              {[t.localidade, dia ? `${a?.dataCombinada ? "Dia marcado" : "Dia pedido"}: ${dia}` : "Sem dia"]
                .filter(Boolean)
                .map((x) => `· ${x}`)
                .join(" ")}
            </span>
            {/* O telemóvel abre o WhatsApp do cliente (21-10-2026). */}
            {telefone && (
              <>
                <span aria-hidden="true">·</span>
                <TelefoneComWhatsApp telefone={t.telefone} className="tabular-nums text-cyan-300" />
              </>
            )}
            {/* d211: o segundo contacto, quando o há. */}
            {t.segundoContactoTelefone && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums" title="Segundo contacto">
                  2.º contacto: {t.segundoContactoNome ? `${t.segundoContactoNome} ` : ""}
                  <TelefoneComWhatsApp telefone={t.segundoContactoTelefone} className="tabular-nums text-cyan-300" />
                </span>
              </>
            )}
            {/* O tipo, na Mesa ao lado das negociações (20-10-2026). */}
            {comTipo && (
              <span className="rounded-full border border-ciano/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ciano-texto">
                Valor fixo
              </span>
            )}
            {/* De onde entrou, e quando — como na Mesa (19-10-2026). */}
            <EtiquetaDaOrigem slug={t.origem} />
          </p>
        </div>
        {/*
          A DIREITA EM DUAS LINHAS — 23-10-2026, *«aproveitar o espaço»*: eram
          quatro (a fase, o valor, a conta, a data), e o cartão crescia para
          caber nelas com o meio vazio. Em cima a fase e o valor; em baixo a
          conta e a data, ainda em destaque.
        */}
        <div className="text-right">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${COR_DA_FASE[r.fase]}`}>
              {ROTULO_DA_FASE[r.fase]}
            </span>
            {r.fase === "escolher" && (
              <span className="inline-block rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                {r.interessados.length} {r.interessados.length === 1 ? "aceitou" : "aceitaram"}
              </span>
            )}
            <span className={`text-[15px] font-bold tabular-nums ${t.taxa != null ? "text-white" : "text-emerald-300"}`}>
              {euros(t.valorFixo)}
              {/* «/hora» ou «/carga», colado ao número (31-10-2026). */}
              {lerBase(t.base) !== "total" && <span className="text-xs text-amber-300">{sufixoDaBase(lerBase(t.base))}</span>}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {t.taxa != null ? (
              <>
                valor sem IVA · taxa {Math.round(t.taxa * 100)} % · o pro recebe{" "}
                <span className="font-semibold text-emerald-300">
                  {euros(ganhos)}
                  {sufixoDaBase(lerBase(t.base))}
                </span>
                {lerBase(t.base) === "hora" && t.valorFixo != null && (
                  <> · {minimoDasHorasEmPalavras(Number(t.valorFixo))}</>
                )}
              </>
            ) : (
              "valor fixo · o que o pro recebe"
            )}
            {/* QUANDO ENTROU, À DIREITA E EM DESTAQUE — 20-10-2026: branco até 7 dias, depois vermelho. */}
            {entrou && (
              <>
                {" · "}
                <span
                  title="Data em que o pedido foi criado"
                  className={`whitespace-nowrap text-xs font-bold tabular-nums ${corDaDataDeCriacao(t.criadoEm, new Date())}`}
                >
                  {dataEHoraEmLisboa(entrou)}
                </span>
              </>
            )}
          </p>
        </div>
      </div>
      </div>

      {/* Onde está a bola, sempre à vista — como na Mesa (19-10-2026). E o «Anotar» ao lado (23-10-2026). */}
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
      <p className="text-[11px] text-slate-300">
        {ondeEstaABola(t)}
        {(r.fase === "a_espera" || r.fase === "sem_ninguem") && (
          <>
            {" · "}
            <button
              type="button"
              onClick={onPorque}
              className="font-semibold text-cyan-400 underline decoration-cyan-700 underline-offset-2 hover:text-cyan-300"
            >
              {alcance === "a-ler" ? "a ver…" : "porquê?"}
            </button>
          </>
        )}
      </p>
      {!aEscreverNota && !t.notas && (
        <button
          onClick={() => {
            setRascunho("");
            setAEscreverNota(true);
          }}
          className="flex items-center gap-1 text-[10px] text-slate-500 transition hover:text-amber-300"
        >
          <StickyNote className="h-3 w-3" aria-hidden="true" />
          Anotar
        </button>
      )}
      </div>
      {alcance && alcance !== "a-ler" && <p className="mt-1 text-xs leading-relaxed text-amber-300/90">{alcance}</p>}

      {/*
        A TAXA ABAIXO DO ESCALÃO, E PORQUÊ — 25-10-2026 (d18). À vista no
        cartão, como nos Pagamentos; os de antes da regra dizem que não têm.
      */}
      {taxaAbaixo && t.taxa != null && (
        <p className="mt-1 text-[11px] leading-relaxed text-amber-300/90">
          Taxa de {Math.round(t.taxa * 100)} %, abaixo do escalão ({Math.round(taxaPeloValor(t.valorFixo) * 100)} %):{" "}
          {t.motivoDaTaxa ? <span className="text-amber-100">«{t.motivoDaTaxa}»</span> : "sem motivo registado."}
        </p>
      )}

      {/* O «Anotar» — a mesma nota do pedido que a Mesa escreve (19-10-2026). */}
      {aEscreverNota ? (
        <div className="mt-1.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-2.5">
          <textarea
            value={rascunho}
            onChange={(e) => setRascunho(e.target.value)}
            onKeyDown={(e) => {
              // Enter guarda, Shift+Enter muda de linha — como na Mesa.
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void guardar(rascunho);
              }
              if (e.key === "Escape") setAEscreverNota(false);
            }}
            rows={2}
            autoFocus
            maxLength={500}
            placeholder="Ex.: o cliente prefere de manhã"
            className="w-full resize-none rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
          />
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <button
              onClick={() => void guardar(rascunho)}
              disabled={aGuardarNota}
              className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {aGuardarNota ? "A guardar…" : "Guardar"}
            </button>
            <button
              onClick={() => setAEscreverNota(false)}
              disabled={aGuardarNota}
              className="rounded-lg border border-slate-600 px-2.5 py-1 text-[11px] text-slate-400 hover:bg-slate-800 disabled:opacity-50"
            >
              Cancelar
            </button>
            {t.notas && (
              <button
                onClick={() => void guardar("")}
                disabled={aGuardarNota}
                className="text-[11px] text-slate-500 underline hover:text-red-300 disabled:opacity-50"
              >
                Apagar a nota
              </button>
            )}
            <span className="ml-auto text-[10px] text-slate-500">A mesma nota da Mesa e do ecrã do pedido.</span>
          </div>
        </div>
      ) : t.notas ? (
        <button
          onClick={() => {
            setRascunho(t.notas ?? "");
            setAEscreverNota(true);
          }}
          className="mt-1.5 flex w-full items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] px-2.5 py-1 text-left transition hover:border-amber-400/50"
        >
          <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
          <span className="whitespace-pre-line break-words text-xs leading-relaxed text-amber-200/90">{t.notas}</span>
        </button>
      ) : null}

      {/* d147: a pergunta de pós-trabalho e a resposta do cliente, num concluído por ver ainda sem nota. */}
      {porVer && a && a.estrelas == null && (
        <PosTrabalhoPorVer
          pedidoId={t.pedidoId}
          profissionalNome={a.profissional}
          podeGuardar={Boolean(a.confirmadoEm)}
          guardar={(estrelas, comentario, comoDisse) => onAvaliar(a, estrelas, comentario, comoDisse)}
          onFechado={() => {
            onVisto();
            onMudou?.();
          }}
        />
      )}

      {aberto && (
        <>
      {/*
        PARA ONDE VAI O DINHEIRO — 15-10-2026. *«Deixe aqui quanto foi pago
        pelo cliente, quanto vamos passar à empresa parceira e quanto a CLYON
        fica.»* Dizia só «fica para a CLYON», e o que o pro recebe mais o que
        a CLYON fica não dava o que o cliente paga: faltava o IVA, que passa
        para a empresa parceira que emite a factura. As quatro partes somam o
        total ao cêntimo (`contas-do-trabalho-clyon.ts`).

        Num trabalho antigo (o valor era o que o pro recebia) a conta sai do
        preço ao cliente escrito à parte — sem ele não há conta, e a comissão
        da assistente conta zero aqui e o período dela não se pode marcar
        como pago. Por isso continua o «Escrever» e o «mudar».
      */}
      {aMudarPreco ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Preço ao cliente, sem IVA</span>
          <input
            inputMode="decimal"
            autoFocus
            value={precoEscrito}
            onChange={(e) => setPrecoEscrito(e.target.value)}
            placeholder="400,00"
            aria-label={`Preço ao cliente do #${t.pedidoId}, sem IVA`}
            className="w-28 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-sm font-semibold tabular-nums text-white outline-none focus:border-cyan-500"
          />
          <span className="text-slate-400">€</span>
          <button
            onClick={async () => {
              if (await onPreco(precoEscrito)) setAMudarPreco(false);
            }}
            disabled={ocupado === t.pedidoId || precoEscrito.trim() === ""}
            className="rounded-lg bg-acao px-2.5 py-1 font-semibold text-white hover:bg-acao-hover disabled:opacity-40"
          >
            Guardar
          </button>
          <button
            onClick={() => setAMudarPreco(false)}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
          >
            Cancelar
          </button>
        </div>
      ) : novoModelo && a && r.fase !== "cancelada" ? (
        <div className="mt-3 sm:max-w-xl">
          <FaturasDoTrabalho negociacaoId={a.negociacaoId} token={token ?? null} contaAntiga={contaAntiga} marcadoNovoNaMesa />
        </div>
      ) : contaNova ? (
        <div className="mt-3 sm:max-w-xl">
          <ContaDoPagamento conta={contaNova} />
        </div>
      ) : conta ? (
        <div className="mt-3 sm:max-w-xl">
          <ContaDoPagamento conta={conta} />
          {t.taxa == null && (
            <p className="mt-1.5 text-xs text-slate-400">
              Trabalho antigo — preço ao cliente {euros(conta.semIva)} sem IVA ·{" "}
              <button
                onClick={() => {
                  setPrecoEscrito(conta.semIva.toFixed(2).replace(".", ","));
                  setAMudarPreco(true);
                }}
                className="underline decoration-slate-600 underline-offset-2 hover:text-slate-200"
              >
                mudar
              </button>
            </p>
          )}
        </div>
      ) : t.taxa == null && r.fase !== "cancelada" ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-200">
            Falta o preço ao cliente
          </span>
          <button
            onClick={() => {
              setPrecoEscrito("");
              setAMudarPreco(true);
            }}
            className="rounded-lg border border-amber-500/40 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/10"
          >
            Escrever
          </button>
        </div>
      ) : null}

      {aMudarValor && (
        <div className="mt-3 space-y-3 rounded-xl border border-cyan-900/60 bg-slate-950/60 p-3">
          <ValorETaxaDoTrabalho
            valor={valorEscrito}
            taxa={taxaEscolhida}
            onValor={setValorEscrito}
            onTaxa={setTaxaEscolhida}
            base={baseEscolhida}
            onBase={setBaseEscolhida}
            motivo={motivoEscrito}
            onMotivo={setMotivoEscrito}
          />
          {t.taxa == null && (
            <p className="rounded-md bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200">
              Trabalho antigo: {euros(t.valorFixo)} era o que o profissional recebia. Ao gravar com uma
              taxa, o valor passa a ser o preço ao cliente, sem IVA — e o profissional recebe o que
              aparece em cima.
            </p>
          )}
          <p className="text-[11px] text-slate-400">
            {a
              ? mensagemDeValorComAtribuido(a.profissional)
              : "Quem já o aceitou volta a ter de aceitar o valor novo, e é avisado por WhatsApp."}
          </p>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                if (taxaEscolhida == null) return;
                // Com alguém atribuído, diz-se antes que fica com ele (11-11-2026, o #505).
                if (a && !window.confirm(`Mudar o valor do #${t.pedidoId}?\n\n${mensagemDeValorComAtribuido(a.profissional)}`)) return;
                if (await onValor(valorEscrito, taxaEscolhida, baseEscolhida, motivoEscrito)) setAMudarValor(false);
              }}
              disabled={
                ocupado === t.pedidoId ||
                !lerValorFixo(valorEscrito).ok ||
                taxaEscolhida == null ||
                // Abaixo do escalão sem motivo não se grava (25-10-2026, d18).
                faltaOMotivoDaTaxa(valorEscrito, taxaEscolhida, motivoEscrito)
              }
              className="rounded-lg bg-acao px-3 py-1.5 text-xs font-semibold text-white hover:bg-acao-hover disabled:opacity-40"
            >
              Guardar valor e taxa
            </button>
            <button
              onClick={() => setAMudarValor(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/*
        «ATRIBUIR DIRECTAMENTE A…» — 11-11-2026 (o #591). Enquanto ninguém o
        tem e não foi feito nem cancelado: fica com quem já está combinado, sem
        ele ter de aceitar.
      */}
      {aberto && !a && onAtribuir && (r.fase === "a_espera" || r.fase === "escolher" || r.fase === "sem_ninguem") && (
        <AtribuirDirectamente
          token={token}
          pedidoId={t.pedidoId}
          ocupado={ocupado === t.pedidoId}
          onAtribuir={(providerId, nome) => onAtribuir(providerId, nome)}
          semOSim={!t.precoAceiteEm}
        />
      )}

      {/*
        O SIM DO CLIENTE — d130 (o #652). Reservado: à espera do sim, e a
        atribuição faz-se sozinha quando ele aceitar. Já atribuído sem o sim:
        «Pedir o sim do cliente», e depois a marca até ele responder.
      */}
      {aberto && !a && t.reserva?.tipo === "reserva" && r.fase !== "cancelada" && (
        <div className="mt-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-200">
          <p className="font-semibold">
            {t.reserva.profissional ?? "Parceiro"} {MARCA_RESERVADO}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-200/80">
            {t.propostaEnviadaEm ? `O valor foi ao cliente ${quando(t.propostaEnviadaEm) ?? ""}. ` : "O valor ainda não foi ao cliente — envie-o em baixo. "}
            Quando ele aceitar (Vitória, app ou «O cliente aceitou (por telefone)»), fica atribuído e o parceiro é avisado.
          </p>
          {onReservaRecusada && (
            <button
              type="button"
              onClick={onReservaRecusada}
              disabled={ocupado === t.pedidoId}
              className="mt-1.5 rounded-lg border border-amber-500/40 px-2.5 py-1 font-semibold hover:bg-amber-500/10 disabled:opacity-40"
            >
              O cliente não aceitou
            </button>
          )}
        </div>
      )}
      {aberto && a && !a.confirmadoEm && !a.execucaoEnviadaEm && !t.precoAceiteEm && r.fase === "atribuida" && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-200">
          {t.reserva?.tipo === "falta_o_sim" ? (
            <>
              <span className="basis-full font-semibold">{maiuscula(MARCA_FALTA_O_SIM)}</span>
              {t.propostaEnviadaEm && (
                <button
                  type="button"
                  onClick={onClienteAceitou}
                  disabled={ocupado === t.pedidoId}
                  className="rounded-lg border border-amber-500/40 px-2.5 py-1 font-semibold hover:bg-amber-500/10 disabled:opacity-40"
                >
                  O cliente aceitou (por telefone)
                </button>
              )}
              <button
                type="button"
                onClick={onCancelar}
                disabled={ocupado === t.pedidoId}
                className="rounded-lg border border-rose-500/40 px-2.5 py-1 font-semibold text-rose-200 hover:bg-rose-500/10 disabled:opacity-40"
              >
                Cancelar e avisar o parceiro
              </button>
            </>
          ) : (
            <>
              <span className="basis-full">O cliente ainda não aceitou este valor.</span>
              {onPedirOSim && (
                <button
                  type="button"
                  onClick={onPedirOSim}
                  disabled={ocupado === t.pedidoId}
                  className="rounded-lg border border-amber-500/40 px-2.5 py-1 font-semibold hover:bg-amber-500/10 disabled:opacity-40"
                >
                  Pedir o sim do cliente
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/*
        A EMPRESA SAIU — d137 (o #595). Os dois caminhos, à vista: voltar a
        oferecer a todos com o mesmo valor fixo (a empresa tirada fica de fora;
        sem outros, vai a todos os que o podem fazer), ou passar a negociação.
        Nada foi enviado antes de se escolher.
      */}
      {aberto && empresaTiradaSemOferta(t) && r.fase !== "cancelada" && (
        <div className="mt-2 rounded-xl border border-cyan-500/40 bg-cyan-500/5 p-2.5 text-xs text-cyan-100">
          <p className="font-semibold">A empresa saiu do trabalho. Escolha o caminho:</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onReoferecer(null)}
              disabled={ocupado === t.pedidoId}
              className="rounded-lg border border-cyan-500/40 px-2.5 py-1 font-semibold text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-40"
            >
              Voltar a oferecer a todos (o mesmo valor fixo)
            </button>
            {onPassarANegociacao && (
              <button
                type="button"
                onClick={onPassarANegociacao}
                disabled={ocupado === t.pedidoId}
                className="rounded-lg border border-cyan-500/40 px-2.5 py-1 font-semibold text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-40"
              >
                Passar a negociação (cada parceiro propõe)
              </button>
            )}
          </div>
        </div>
      )}

      {/*
        A QUEM FOI OFERECIDO — 19-10-2026, a lista da Mesa: cada um com o que
        fez, e «Voltar a oferecer» a quem recusou, enquanto ninguém o tem.
      */}
      {t.negociacoes.length > 0 && (
        <details className="mt-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2 text-xs" open={r.fase === "sem_ninguem"}>
          <summary className="cursor-pointer font-semibold text-slate-300">
            A quem foi oferecido · {t.negociacoes.length}
          </summary>
          <ul className="mt-2 space-y-1.5">
            {t.negociacoes.map((n) => {
              const e = n.retiradaEm
                ? { rotulo: "tirada do trabalho", cor: "bg-rose-500/10 text-rose-300" }
                : (ESTADO_DA_OFERTA[n.estado] ?? { rotulo: n.estado, cor: "bg-slate-800 text-slate-300" });
              const recusou = n.estado === "desistida" || n.estado === "morta";
              return (
                <li key={n.negociacaoId} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-200">{n.profissional}</span>
                  <span className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${e.cor}`}>{e.rotulo}</span>
                    {!a && recusou && r.fase !== "cancelada" && (
                      <button
                        type="button"
                        onClick={() => onReoferecer(n.negociacaoId)}
                        disabled={ocupado === t.pedidoId}
                        className="rounded-lg border border-cyan-500/40 px-2 py-0.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-40"
                      >
                        Voltar a oferecer
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {!a && r.recusaram > 1 && r.fase !== "cancelada" && !empresaTiradaSemOferta(t) && (
            <button
              type="button"
              onClick={() => onReoferecer(null)}
              disabled={ocupado === t.pedidoId}
              className="mt-2 rounded-lg border border-cyan-500/40 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-40"
            >
              Voltar a oferecer a todos os que recusaram
            </button>
          )}
        </details>
      )}

      {!a && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          Oferecido a {r.enviados} {r.enviados === 1 ? "profissional" : "profissionais"}
          {r.recusaram > 0 ? ` · ${r.recusaram} recusaram` : ""}
          {r.enviados === 1 && t.negociacoes[0]?.modo === "directa" ? " · se aceitar, fica com ele" : ""}
        </p>
      )}


      {r.fase === "escolher" && (
        <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
          <p className="text-xs font-semibold text-amber-200">
            Aceitaram — escolha quem o faz:
          </p>
          <ul className="mt-2 space-y-1.5">
            {r.interessados.map((n) => (
              <li key={n.negociacaoId} className="flex flex-wrap items-center justify-between gap-2">
                {/* Já tem outro trabalho a essa hora: a vermelho, para se escolher outro (21-10-2026). */}
                {n.choques?.length ? (
                  <span className="text-sm font-semibold text-red-400" title="Já tem um trabalho a essa hora — escolha outro">
                    {n.profissional}
                    <span className="ml-2 text-xs font-normal text-red-300">{textoDosChoques(n.choques)}</span>
                  </span>
                ) : (
                  <span className="text-sm text-white">{n.profissional}</span>
                )}
                {/* A guia antes de escolher (04-11-2026, d10.1) e os contactos iguais (d10.3). */}
                {/* d121: já não trava — é informação, e o «Escolher» pede o sim. */}
                {n.guiaPorVerificar && <span className="text-xs font-semibold text-amber-300">{AVISO_SEM_GUIA_NO_BACKOFFICE}</span>}
                {n.guiaEmTransicao && <span className="text-xs font-semibold text-amber-300">{AVISO_DA_TRANSICAO}</span>}
                {n.coincidencias?.length ? (
                  <span className="w-full text-xs font-semibold text-red-300">{avisoDasCoincidencias(n.coincidencias)}</span>
                ) : null}
                <button
                  onClick={() => onEscolher(n)}
                  disabled={ocupado != null}
                  title={n.guiaPorVerificar ? AVISO_SEM_GUIA_NO_BACKOFFICE : undefined}
                  className="flex items-center gap-1.5 rounded-lg bg-acao px-3 py-1.5 text-xs font-bold text-white transition hover:bg-acao-hover disabled:opacity-50"
                >
                  {ocupado === n.negociacaoId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Escolher
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {r.fase === "sem_ninguem" && (
        <p className="mt-2 text-xs text-red-300">
          Todos os que o receberam recusaram. Em «Alterar valor ou taxa», o valor novo volta a ser
          oferecido a eles.
        </p>
      )}

      {a && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <p className="text-sm text-slate-200">
            <span className="text-slate-400">Profissional:</span> <strong className="text-white">{a.profissional}</strong>
            {a.confirmadoEm ? (
              <span className="text-slate-400"> · confirmado {quando(a.confirmadoEm)}</span>
            ) : a.execucaoEnviadaEm ? (
              <span className="text-amber-300"> · diz que está feito ({quando(a.execucaoEnviadaEm)})</span>
            ) : null}
            {a.pagoEm ? <span className="text-emerald-300"> · pago {quando(a.pagoEm)}</span> : null}
          </p>
          {/* d76: concluído (pago dos dois lados, ou o pedido realizado) já não pede confirmação. */}
          {trabalhoConcluido({ status: t.estadoDoPedido, negociacoes: [a] }) && !a.confirmadoEm && (
            <span className="text-xs font-semibold text-emerald-300">
              {a.pagoEm && a.clientePagouEm ? "Concluído — cliente e profissional pagos" : "Pedido realizado"}
            </span>
          )}
          {!a.confirmadoEm && !trabalhoConcluido({ status: t.estadoDoPedido, negociacoes: [a] }) && (
            <div className="flex flex-wrap gap-2">
              {a.execucaoEnviadaEm ? (
                <button
                  onClick={() => confirmarComFolha(a, false)}
                  disabled={ocupado != null}
                  className="flex items-center gap-1.5 rounded-lg bg-acao px-3 py-1.5 text-xs font-bold text-white transition hover:bg-acao-hover disabled:opacity-50"
                >
                  {ocupado === a.negociacaoId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Confirmar trabalho feito
                </button>
              ) : (
                <button
                  onClick={() => confirmarComFolha(a, true)}
                  disabled={ocupado != null}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
                >
                  Já está feito — confirmar
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Num trabalho à hora sem folha (d26): a mensagem e o botão para a preencher. */}
      {a && semFolha && folhaMarcada !== true && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <span>{FALTA_A_FOLHA}</span>
          <button
            type="button"
            onClick={() => setAbrirFolha((x) => x + 1)}
            className="rounded-lg border border-cyan-700 px-3 py-1.5 font-semibold text-cyan-300 hover:bg-cyan-900/40"
          >
            Preencher a folha
          </button>
        </div>
      )}
      {/* A folha do trabalho à hora (d26): a mesma da Mesa, com o «Preencher a folha» para quem não usa a app. */}
      {a && porHora && (
        <HorasNaMesa
          pedidoId={t.pedidoId}
          negociacaoId={a.negociacaoId}
          onMudou={onMudou}
          abrirOFormulario={abrirFolha}
          onLida={(m) => {
            setFolhaMarcada(m);
            if (m) setSemFolha(false);
          }}
        />
      )}

      {/* A folha final de uma mudança pela equipa (d38 v2): o valor final, antes ou depois de feito. */}
      {a && isMudancaType(t.servico) && (
        <FolhaFinalDaMudanca pedidoId={t.pedidoId} negociacaoId={a.negociacaoId} onGravado={onMudou} />
      )}

      {/* O cliente paga à CLYON (d82): só o administrador, num Trabalho CLYON do modelo de 15-11 — ou já passado. */}
      {a && r.fase !== "cancelada" && (novoModelo || a.clientePagaAClyon) && (
        <ClientePagaAClyon
          pedidoId={t.pedidoId}
          negociacaoId={a.negociacaoId}
          servico={t.servico}
          novoModelo={novoModelo}
          passagem={a.clientePagaAClyon ?? null}
          onMudou={onMudou}
        />
      )}

      {/* A prova do trabalho feito: a nota e as fotografias do profissional (19-10-2026, como na Mesa). */}
      {a?.prova && (a.prova.nota || a.prova.fotos.length > 0) && (
        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">O que {a.profissional} mandou</p>
          {a.prova.nota && <p className="mt-1.5 whitespace-pre-line text-sm text-slate-200">{a.prova.nota}</p>}
          {a.prova.fotos.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {a.prova.fotos.map((f, i) => (
                // Pela Miniatura: um PDF ou um vídeo na prova não dá um quadrado partido.
                <Miniatura key={f} url={f} onAbrir={() => setFotoAberta(i)} className="h-16 w-16" tamanho="64px" />
              ))}
            </div>
          )}
        </div>
      )}
      {fotoAberta != null && a?.prova && (
        <VisorDeFotos fotos={a.prova.fotos} indiceInicial={fotoAberta} onFechar={() => setFotoAberta(null)} />
      )}

      {/* d176: «Ainda não foi feito» — desfaz um concluído marcado por engano (o servidor confere o dinheiro, as faturas e a nota). */}
      {a?.confirmadoEm && (
        <AindaNaoFoiFeito
          pedidoId={t.pedidoId}
          parceiro={a.profissional ?? null}
          bloqueado={a.pagoEm ? "o parceiro já foi pago" : a.estrelas != null ? "já tem nota dada" : null}
          onDesfeito={onMudou}
        />
      )}

      {/* A nota da CLYON: o cliente de um Trabalho CLYON não tem link para dar estrelas. */}
      {a?.confirmadoEm && a.estrelas == null && (
        <AvaliarPelaClyon
          profissionalNome={a.profissional}
          onMudou={onMudou}
          guardar={(estrelas, comentario, comoDisse) => onAvaliar(a, estrelas, comentario, comoDisse)}
        />
      )}
      {a?.estrelas != null && (
        <p className="mt-2 text-xs text-slate-300">
          Nota: <span className="text-amber-300">{"★".repeat(a.estrelas)}{"☆".repeat(Math.max(0, 5 - a.estrelas))}</span>
          {a.comentario ? <span className="text-slate-400"> — «{a.comentario}»</span> : null}
        </p>
      )}

      {/* Trocar quem o faz, antes de estar confirmado — o «Trocar empresa» da Mesa. */}
      {a && !a.confirmadoEm && !a.pagoEm && (
        <TrocarProfissional pedidoId={t.pedidoId} actualProviderId={a.providerId} actualNome={a.profissional} onMudou={onMudou} />
      )}
      {/* d137: atribuído e ainda por fazer, sem dinheiro — tirar a empresa e voltar a «à espera» (o servidor confirma o dinheiro). */}
      {aberto && a && r.fase === "atribuida" && !a.execucaoEnviadaEm && !a.confirmadoEm && !a.pagoEm && !a.clientePagouEm && onEmpresaTirada && (
        <TirarAEmpresa pedidoId={t.pedidoId} empresa={a.profissional} onde="clyon" onFeito={onEmpresaTirada} />
      )}

      {/* d64: um trabalho em vários dias — o primeiro passa a ser o dia do pedido. */}
      {r.fase !== "cancelada" && (
        <div className="mt-3">
          <VariosDias pedidoId={t.pedidoId} primeiroDia={a?.dataCombinada ?? t.dataAgendada} onLido={setDiasLidos} onGravado={() => onMudou()} />
          {/* d67: o registo real, ao lado do plano. */}
          {a && (
            <div className="mt-2">
              <RegistoReal pedidoId={t.pedidoId} diasDoPlano={diasLidos.map((d) => d.dia)} onGravado={() => onMudou()} />
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
        {/* Um link, e não `window.open`: abre sempre, sem o browser o bloquear. */}
        {proposta && (
          <a
            href={proposta.link}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              // Na língua do cliente, uma vez só (d47): o link leva o texto já traduzido.
              e.preventDefault();
              void abrirWhatsAppNaLingua(t.telefone, proposta.texto, token);
              onPropostaAberta();
            }}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-600/50 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Enviar proposta ao cliente · {euros(proposta.total)}
          </a>
        )}
        {/*
          A VIATURA DA PROPOSTA POR CARGA — d164 (30-11-2026). A equipa escolhe-a
          (por omissão, a do valor por carga); vai na frase «1 carga = …». Pelo
          link do seu WhatsApp vai só o texto: a imagem anexa-se à mão («Ver
          imagem»). d164b (dono, 30-11-2026): por carga, o botão manda pelo
          número da CLYON o texto e, logo a seguir, a imagem (`accao: "proposta"`).
        */}
        {proposta && viatura && (
          <span className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-slate-400">
              Viatura
              <select
                value={viatura.chave}
                onChange={(e) => onViatura?.(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
              >
                {VIATURAS.map((v) => (
                  <option key={v.chave} value={v.chave}>
                    {v.nome} · {v.m3} · até {v.pesoAte}
                  </option>
                ))}
              </select>
            </label>
            {onEnviarPelaClyon && (
              <button
                onClick={onEnviarPelaClyon}
                disabled={ocupado === t.pedidoId}
                title="Sai pelo número da CLYON: o texto da proposta e, logo a seguir, a imagem da viatura"
                className="flex items-center gap-1.5 rounded-lg border border-emerald-600/50 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Enviar pela CLYON, com a imagem
              </button>
            )}
            <a
              href={viatura.imagem}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-slate-400 underline hover:text-slate-200"
            >
              Ver imagem
            </a>
          </span>
        )}
        {/*
          OS VALORES PARA PAGAMENTO — 05-11-2026 (d19), no lugar do «Enviar pela
          CLYON». Só com quem ficou com o trabalho, o valor final e o cliente
          ainda por pagar. Ver `EnviarValoresParaPagamento`.
        */}
        {valoresParaPagamento && <EnviarValoresParaPagamento valores={valoresParaPagamento} onMudou={onMudou} />}
        {/* A adjudicação — nos Contratados; nos Feitos do modelo novo, os dados para pagar ao parceiro (d55). */}
        {adjudicacao && (
          <EnviarAdjudicacao
            negociacaoId={adjudicacao.negociacaoId}
            adjudicacao={adjudicacao.dados}
            metodosDePagamento={metodosDePagamento}
            metodosLidos={metodosLidos}
            classeDoBotao="flex items-center gap-1.5 self-start rounded-lg border border-emerald-600/50 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10"
            novoModelo={novoModelo}
            rotulo={r.fase === "por_confirmar" ? "Enviar dados para pagamento" : undefined}
          />
        )}
        {/* As mensagens de cada fase (d55): só abrem o WhatsApp, quem envia é a equipa. */}
        {botoes.trabalhoConcluido && (
          <MensagemDaFase
            telefone={t.telefone}
            rotulo="Mensagem «trabalho concluído»"
            texto={mensagemDeTrabalhoConcluido({ pedidoId: t.pedidoId, cliente: t.cliente, parceiro: a?.profissional ?? null })}
          />
        )}
        {botoes.agradecimento && (
          <MensagemDaFase
            telefone={t.telefone}
            rotulo="Agradecer e pedir avaliação"
            texto={mensagemDeAgradecimento({ pedidoId: t.pedidoId, cliente: t.cliente, parceiro: a?.profissional ?? null })}
          />
        )}
        {botoes.cancelamento && (
          <MensagemDaFase telefone={t.telefone} rotulo="Mensagem de cancelamento" texto={mensagemDeCancelamento()} />
        )}
        {/* A proposta já seguiu por outro lado — passa para «A aguardar cliente» (21-10-2026). */}
        {proposta && !t.propostaEnviadaEm && (
          <button
            onClick={onJaEnviei}
            disabled={ocupado === t.pedidoId}
            title="A proposta já foi ao cliente por telefone ou noutro canal"
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60 disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Já enviei
          </button>
        )}
        {/* O cliente disse à equipa que aceita o preço (S20, 29-10-2026). */}
        {t.propostaEnviadaEm && !t.precoAceiteEm && !a && (
          <button
            onClick={onClienteAceitou}
            disabled={ocupado === t.pedidoId}
            title="O cliente aceitou o preço por telefone ou noutro canal"
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60 disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            O cliente aceitou (por telefone)
          </button>
        )}
        {/*
          OS COMPROVATIVOS EM PDF — 24-10-2026. O do cliente depois de confirmado
          (num de valor fixo é quando o dinheiro dele conta como recebido); o do
          profissional depois de se lhe pagar. Ver `comprovativo-pdf.ts`.
        */}
        {/* No modelo novo (d54) o cliente não pagou à CLYON nem a CLYON paga ao profissional: as faturas estão no pedido. */}
        {!novoModelo && (
          <>
        {a?.confirmadoEm && <BotaoDoComprovativo negociacaoId={a.negociacaoId} pedidoId={t.pedidoId} para="cliente" />}
        {/* E envia-o ao cliente, pelo WhatsApp da CLYON (24-10-2026). */}
        {a?.confirmadoEm && t.telefone && <BotaoEnviarComprovativo negociacaoId={a.negociacaoId} pedidoId={t.pedidoId} />}
        {a?.pagoEm && <BotaoDoComprovativo negociacaoId={a.negociacaoId} pedidoId={t.pedidoId} para="profissional" />}
          </>
        )}
        {/*
          DE ONDE VEIO O DINHEIRO, E A PROVA — d66 (18-11-2026). Cada pagamento
          deste trabalho com a origem (euPago e a referência, a conta da
          transferência…) e o comprovativo. Aqui só se vê: junta-se nos Pagamentos.
        */}
        {a && (a.clientePagouEm || a.pagoEm || novoModelo) && <RastoDoTrabalho negociacaoId={a.negociacaoId} />}
        <button
          onClick={onFicha}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60"
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Ficha e histórico
        </button>
        <button
          onClick={onEditar}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Editar pedido
        </button>
        {aindaSeMuda && (
          <>
            <button
              onClick={() => {
                // Num trabalho antigo o valor era o que o pro recebia, e o valor
                // novo é o preço ao cliente: parte-se do preço, se o houver.
                const partida = t.taxa != null ? t.valorFixo : t.precoAoCliente;
                setValorEscrito(partida != null ? partida.toFixed(2).replace(".", ",") : "");
                setTaxaEscolhida(t.taxa);
                setBaseEscolhida(lerBase(t.base));
                setMotivoEscrito(t.motivoDaTaxa ?? "");
                setAMudarValor(true);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60"
            >
              <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              Alterar valor ou taxa
            </button>
            {/*
              PASSAR A NEGOCIAÇÃO — 20-10-2026 (fase 4). Só enquanto ninguém o
              aceitou: a oferta sai, e vai aos profissionais para proporem.
            */}
            {/*
              REDISTRIBUIR — d151 (29-11-2026), «Coloca a opção de redistribuir
              aqui». O mesmo botão das negociações da Mesa: chega aos parceiros
              que o alcançam e ainda não o têm, com o mesmo valor fixo e a mesma
              taxa (`ofertaAoRedistribuir`); quem já o tem não é tocado.
            */}
            {onRedistribuir && !a && (r.fase === "a_espera" || r.fase === "sem_ninguem") && (
              <button
                onClick={onRedistribuir}
                disabled={aRedistribuir || ocupado === t.pedidoId}
                title="Voltar a enviar aos parceiros elegíveis que ainda não o têm, com o mesmo valor fixo"
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60 disabled:opacity-40"
              >
                {aRedistribuir ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Redistribuir
              </button>
            )}
            {onPassarANegociacao && (r.fase === "a_espera" || r.fase === "sem_ninguem") && (
              <button
                onClick={onPassarANegociacao}
                disabled={ocupado === t.pedidoId}
                title="Ninguém aceitou o valor fixo — vai aos profissionais para cada um propor o seu valor"
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60 disabled:opacity-40"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Passar a negociação
              </button>
            )}
            <button
              onClick={onCancelar}
              disabled={ocupado === t.pedidoId}
              className="ml-auto flex items-center gap-1.5 rounded-lg border border-red-500/40 px-2.5 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/10 disabled:opacity-40"
            >
              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
              Cancelar trabalho
            </button>
          </>
        )}
        {r.fase === "cancelada" && (
          <button
            onClick={onRestaurar}
            disabled={ocupado === t.pedidoId}
            className="ml-auto flex items-center gap-1.5 rounded-lg border border-emerald-500/40 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-40"
          >
            {ocupado === t.pedidoId ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Restaurar
          </button>
        )}
      </div>
        </>
      )}
      {janelas}
    </li>
  );
}

/**
 * CANCELAR UM TRABALHO CLYON, COM O MOTIVO — 19-10-2026, os mesmos motivos e
 * o mesmo aviso do «Cancelar pedido» da Mesa (`cancelamento.ts`), mas pela
 * rota dos Trabalhos CLYON: avisa quem o tinha, e quem só tem esta secção
 * não precisa da rota da Mesa.
 */
function JanelaDeCancelarTrabalho({
  t,
  onFechar,
  onCancelar,
}: {
  t: TrabalhoClyon;
  onFechar: () => void;
  /** Devolve o erro, ou `null` se cancelou. */
  onCancelar: (motivo: string) => Promise<string | null>;
}) {
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [outro, setOutro] = useState("");
  const [aCancelar, setACancelar] = useState(false);
  const [erro, setErro] = useState("");
  const desfaz = oQueSeDesfaz(
    t.negociacoes.map((n) => ({
      estado: n.estado,
      valorAcordado: n.estado === "acordada" ? ganhosDe(t) : null,
      profissionalNome: n.profissional,
      execucaoEnviadaEm: n.execucaoEnviadaEm,
      confirmadoEm: n.confirmadoEm,
      pagoEm: n.pagoEm,
    })),
  );
  const aviso = avisoDoCancelamento(desfaz);
  const ehOutro = escolhido === "Outro motivo";
  const motivo = ehOutro ? outro.trim() : (escolhido ?? "");
  // d54 (16-11-2026): o motivo é sempre obrigatório — com ou sem compromisso a desfazer.
  const podeCancelar = motivo.length > 0;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <h3 className="text-base font-bold text-white">
          Cancelar o trabalho #{t.pedidoId}
          {t.cliente ? ` de ${t.cliente}` : ""}?
        </h3>
        {aviso && (
          <p className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200">
            {aviso}
          </p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          Sai dos profissionais a quem foi oferecido, e quem o tinha é avisado por WhatsApp. Não é apagado:
          fica o histórico, e pode restaurá-lo.
        </p>
        <p className="mt-4 text-xs font-semibold text-slate-300">
          Porquê?{" "}
          {desfaz.motivoObrigatorio ? (
            <span className="text-amber-300">(obrigatório — é o que {desfaz.profissional} vai ler)</span>
          ) : (
            <span className="text-slate-500">(obrigatório — fica escrito)</span>
          )}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[...MOTIVOS_DE_CANCELAMENTO, "Outro motivo"].map((m) => (
            <button
              key={m}
              onClick={() => {
                setEscolhido(m);
                setErro("");
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                escolhido === m ? "border-amber-500 bg-amber-500/15 text-amber-200" : "border-slate-600 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        {ehOutro && (
          <input
            value={outro}
            onChange={(e) => setOutro(e.target.value)}
            autoFocus
            placeholder="Escreva o motivo…"
            className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
          />
        )}
        {erro && <p className="mt-3 text-xs text-red-300">{erro}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            onClick={onFechar}
            className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-slate-800"
          >
            Voltar atrás
          </button>
          <button
            onClick={async () => {
              setACancelar(true);
              setErro("");
              const falhou = await onCancelar(motivo);
              setACancelar(false);
              if (falhou) setErro(falhou);
            }}
            disabled={aCancelar || !podeCancelar}
            className="flex items-center gap-2 rounded-lg bg-red-500/90 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-500 disabled:opacity-40"
          >
            {aCancelar && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Cancelar o trabalho
          </button>
        </div>
      </div>
    </div>
  );
}
