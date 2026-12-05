"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAutoRefresh } from "@/components/admin/useAutoRefresh";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  ChevronDown,
  ChevronRight,
  Loader2,
  Lock,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { useAdminAuth, useEAdministrador, useMexeNoDinheiro } from "@/hooks/useAdminAuth";
import PagosEmMaoAfectados from "./PagosEmMaoAfectados";
import PagosDosDoisLados from "./PagosDosDoisLados";
import PagamentosNaCarteira from "./PagamentosNaCarteira";
import AReceberDosProfissionais, { useAReceberDosProfissionais } from "./AReceberDosProfissionais";
import { useProcuraDoBackoffice } from "@/components/admin/NoutrosSitios";
import {
  combinaComABusca,
  numeroDoPedidoNoTermo,
  primeiroOPedidoDoTermo,
  soOPedidoDoTermo,
} from "@/lib/procurar-pedido";
import {
  AGRUPAMENTOS,
  NOME_DA_DATA,
  PERIODOS,
  agrupamentoValido,
  agrupar,
  dataDeReferencia,
  dentroDoIntervalo,
  intervaloDoPeriodo,
  type Agrupamento,
  type Periodo,
} from "@/lib/filtros-dos-pagamentos";
import { SERVICE_CATEGORIES } from "@/lib/service-categories";
import { linhaQueAbre } from "@/lib/linha-que-abre";
import { useAvisoDeDataFutura } from "@/components/admin/AvisoDeDataFutura";
import { JA_RESOLVIDOS, porPagarPorNegociacao, temAccaoPorFazer } from "@/lib/a-espera-de-si";
import {
  COR_DA_CONTA_DE_TESTE,
  coresDosProfissionais,
  type CorDoProfissional,
} from "@/lib/cores-dos-profissionais";
import {
  FALTA_PAGAR_AO_PROFISSIONAL,
  eRecebimentoAMao,
  faltaPagarAoProfissional,
  nomeDoRecebimento,
  pagouAoProfissional,
  prontoAPagar,
  tudoFechado,
} from "@/lib/dinheiro-do-trabalho";
import {
  SECCAO_DO_SEPARADOR,
  destinoDoTrabalho,
  noSeparador,
  porCobrarDasDividasNasLinhas,
  somaDoSeparador,
  ultimosDe,
  fraseDaParteDaClyon,
  type Destino,
  type ResumoDosRegistos,
  type TaxaDoPagoEmMao,
} from "@/lib/a-quem-foi-o-dinheiro";
import type { EntradaDoHistorico, MarcaDoDinheiro } from "@/lib/historico-do-pedido";
import { dataEHoraEmLisboa } from "@/lib/hora-de-lisboa";
import { FATURA_UNICA_DESDE_CURTA, contaDoCliente, quantoOProfissionalRecebe, type Taxas } from "@/lib/taxas-plataforma";
import { lerMotivoSemFactura, taxasSemFactura } from "@/lib/sem-factura";
import { fraseDoSemFacturaNoMes, semFacturaNoMes } from "@/lib/sem-factura-no-mes";
import CampoDoMotivoSemFactura from "@/components/admin/CampoDoMotivoSemFactura";
import type { ContaDoPagamento as Conta } from "@/lib/conta-do-pagamento";
import { TAXA_POR_RECEBER_DO_PARCEIRO, TAXA_RECEBIDA_DO_PARCEIRO, fraseDaContaSemFatura } from "@/lib/conta-do-pagamento";
import ContaDoPagamento from "@/components/ContaDoPagamento";
import BotaoDoComprovativo, { BotaoEnviarComprovativo } from "@/components/admin/BotaoDoComprovativo";
import {
  adiantados,
  aplicaSe,
  foiFeito,
  jaPagoEPagouEmMao,
  porNumeroDoPedido,
  oQueFazAoTrabalho,
  valorNoLote,
  type AccaoDoLote,
} from "@/lib/lote-dos-pagamentos";
import {
  fraseDaDeclaracao,
  metodoDoRecebimento,
  nomeDeComoPagou,
  type ComoPagou,
  type ParaQue,
} from "@/lib/pagamento-declarado";
import TelefoneComWhatsApp from "@/components/admin/TelefoneComWhatsApp";
import CorrigirOPagamento, { type CorreccaoDoPagamento } from "@/components/admin/CorrigirOPagamento";
import FolhaFinalDaMudanca from "@/components/admin/FolhaFinalDaMudanca";
import ClientePagaAClyon from "@/components/admin/ClientePagaAClyon";
import { avisoDaReserva } from "@/lib/acordos-fora-da-regra";
import AnularAReferencia from "@/components/admin/AnularAReferencia";
import { isMudancaType } from "@/lib/calendar-helpers";
import {
  FILTRO_DA_ORIGEM_VAZIO,
  contarPorConferir,
  contarSemComprovativo,
  contarSemComprovativoDoAdministrador,
  exigeComprovativoAoRegistar,
  exigeContaDeDestino,
  passaNoFiltroDaOrigem,
  type FiltroDaOrigem,
  type OrigemDoPagamento,
  type RegistoDoDinheiro,
} from "@/lib/origem-do-pagamento";
import {
  EtiquetaSemComprovativo,
  BotaoConferidoNoExtrato,
  FiltroDaOrigemCampos,
  ListaDosRegistos,
} from "@/components/admin/RastoDoPagamento";
import { FormularioDaProva, GRANDE_DEMAIS_PARA_ENVIAR, JuntarComprovativo } from "@/components/admin/ProvaDoPagamento";

/** Corrigir um pagamento registado à mão: a fatura e o valor, com motivo (04-11-2026, d9). */
const ROTA_DA_CORRECCAO = "/api/admin/pagamentos/corrigir-pagamento";

/**
 * O QUE ENTROU PELO euPAGO.
 *
 * O número grande deste painel não é o total recebido — é o dos AVISOS POR
 * APLICAR. Cada um é dinheiro que se moveu do lado deles e não se moveu do
 * nosso: um pagamento em duplicado por devolver, um valor que não bate certo.
 * Nenhum deles dá erro em lado nenhum, e é por isso que precisam de um sítio
 * onde se vejam.
 *
 * O resto do ecrã é conferência. Enquanto a porta estiver fechada, diz-se
 * porquê, em vez de mostrar zeros que parecem uma avaria.
 */

type Ligacao = {
  configurado: boolean;
  falta?: string;
  ambiente?: "sandbox" | "producao";
  temSegredoDoWebhook?: boolean;
  aberta?: boolean;
  plataformaCobra: boolean;
  testadores?: number;
};

type Pagamento = {
  id: number;
  /** O trabalho a que o pagamento pertence — é por ele que a linha abre (26-10-2026, d25). */
  negociacaoId: number;
  /** d167: o pagamento na carteira que pagou esta linha (com outros trabalhos), quando foi assim. */
  agrupadoId?: number | null;
  metodo: string;
  estado: string;
  valor: number;
  valorPago: number | null;
  comissaoEupago: number | null;
  referencia: string | null;
  entidade: string | null;
  pedidoId: number;
  pagoEm: string | null;
  criadoEm: string;
  /** «trabalho», «diferenca» ou «divida» — a dívida do profissional não se anula aqui (d52). */
  parte?: string | null;
  /** De onde veio: o euPago com a referência e o id, a transferência com a conta… — d66. */
  origem?: OrigemDoPagamento;
};

/**
 * COMO ENTROU, DITO POR EXTENSO na lista dos últimos pagamentos — 26-10-2026
 * (d25). A linha dizia «Multibanco» a tudo o que não fosse MB WAY, e um
 * recebimento anotado à mão (o #435, por transferência ou em mão) lia-se
 * como uma referência paga pelo cliente.
 */
function comoEntrouNaLista(metodo: string): string {
  if (metodo === "ao_profissional") return "o cliente pagou ao profissional, anotado à mão";
  if (metodo === "transferencia") return "Transferência, anotada à mão";
  if (eRecebimentoAMao(metodo)) return `${nomeDoRecebimento(metodo)}, anotado à mão`;
  return nomeDoRecebimento(metodo);
}

type Aviso = {
  id: number;
  trid: string;
  estado: string;
  pagamentoId: number | null;
  valor: number | null;
  nota: string | null;
  recebidoEm: string;
};

type Estado = {
  ligacao: Ligacao;
  resumo: {
    avisosPorAplicar: number;
    /** O registo por secção — 03-11-2026 (d3). Opcional: deploy antigo. */
    porDestino?: ResumoDosRegistos;
  };
  ultimos: Pagamento[];
  /** As transferências bancárias à espera de «Recebido» (02-11-2026). */
  transferenciasAEspera?: Pagamento[];
  avisos: Aviso[];
  webhook?: EstadoDoWebhook;
  trabalhos?: Trabalho[];
  /** A fila «Faturas por emitir» — 27-10-2026 (d16). */
  faturasPorEmitir?: FaturaPorEmitir[];
};

type FaturaPorEmitir = {
  id: number;
  pedidoId: number;
  negociacaoId: number;
  metodo: string;
  valor: number;
  pagoEm: string | null;
  /** d163: a fatura da CLYON ao parceiro (a taxa, sem IVA). */
  aoParceiro?: boolean;
  /** «Fatura da CLYON ao parceiro do pedido #… · … € sem IVA (…)» — do servidor. */
  aQuem?: string | null;
};

/**
 * FATURAS POR EMITIR — 27-10-2026 (d16).
 *
 * Cada pagamento confirmado com fatura aparece aqui até alguém dizer que a
 * fatura saiu. A fatura sai depois do dinheiro confirmado, e não fica
 * esquecida: enquanto houver alguma, conta no selo dos Pagamentos.
 */
function FaturasPorEmitir({
  faturas,
  podeMarcar,
  token,
  depois,
}: {
  faturas: FaturaPorEmitir[];
  podeMarcar: boolean;
  token: string | null;
  depois: () => void;
}) {
  const [aMarcar, setAMarcar] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  if (faturas.length === 0) return null;

  async function marcar(id: number) {
    setAMarcar(id);
    setErro("");
    try {
      const r = await fetch("/api/admin/pagamentos/fatura-emitida", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pagamentoId: id }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErro(d.error ?? "Não foi possível anotar.");
        return;
      }
      depois();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAMarcar(null);
    }
  }

  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/[0.08] p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-white">
        <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
        {faturas.length} fatura(s) por emitir
      </p>
      <p className="mt-1 text-xs leading-relaxed text-slate-300">
        Pagamentos confirmados com fatura, e as taxas pagas pelos parceiros nos trabalhos contratados a partir de {FATURA_UNICA_DESDE_CURTA}, que a
        CLYON lhes fatura sem IVA. Depois de a emitir, marque-a aqui.
      </p>
      <ul className="mt-2 space-y-1.5">
        {porNumeroDoPedido(faturas).map((f) => (
          <li key={f.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
            <span className="font-semibold">Pedido #{f.pedidoId}</span>
            {f.aQuem ? (
              <span>
                {f.aQuem} · {nomeDoRecebimento(f.metodo)}
                {f.pagoEm ? ` · paga a ${dataEHoraEmLisboa(new Date(f.pagoEm))}` : ""}
              </span>
            ) : (
              <span>
                {f.valor.toFixed(2).replace(".", ",")} € · {nomeDoRecebimento(f.metodo)}
                {f.pagoEm ? ` · pago a ${dataEHoraEmLisboa(new Date(f.pagoEm))}` : ""}
              </span>
            )}
            {podeMarcar && (
              <button
                type="button"
                onClick={() => void marcar(f.id)}
                disabled={aMarcar != null}
                className="rounded-[14px] border border-slate-600 px-2.5 py-1 text-[11px] font-semibold text-slate-200 disabled:opacity-40"
              >
                {aMarcar === f.id ? "A anotar…" : "Fatura emitida"}
              </button>
            )}
          </li>
        ))}
      </ul>
      {erro && <p className="mt-2 text-xs text-red-300">{erro}</p>}
    </div>
  );
}

/**
 * UM TRABALHO, AS DUAS PONTAS DO DINHEIRO.
 *
 * *«Estamos com problema para gerir os pagamentos (…) para podermos gerir quem
 * pagou, como pagou, e se já pagámos os profissionais.»* — 24-09-2026.
 *
 * São três perguntas sobre a MESMA coisa, e viviam em quatro ecrãs: as
 * Carteiras respondem por profissional, os Levantamentos por pedido de
 * levantamento, o Livro por movimento, e este por pagamento do euPago.
 * Nenhum respondia por TRABALHO — que é como a pergunta é feita quando se
 * tem o extracto do banco aberto ao lado.
 */
type Trabalho = {
  negociacaoId: number;
  pedidoId: number;
  /** De onde veio cada pagamento deste trabalho, e os comprovativos — d66 (18-11-2026). */
  registos?: RegistoDoDinheiro[];
  /** Conta marcada como de teste nos Profissionais — exclui-se sem restrição. */
  contaDeTeste?: boolean;
  /** Já vinha da rota e ninguém o lia: é o que separa por profissional sem confundir dois com o mesmo nome. */
  providerId: number;
  servico: string | null;
  /** O dia do trabalho — o combinado, o pedido, ou o do «feito». Ver a rota. */
  dataDoTrabalho: string | null;
  feitoEm: string | null;
  /** Quando o pedido entrou, e o dia marcado — 19-10-2026. */
  pedidoCriadoEm?: string | null;
  agendadoPara?: string | null;
  cliente: string | null;
  telefoneDoCliente: string | null;
  cidade: string | null;
  profissional: string;
  valorAcordado: number;
  taxas: Taxas;
  clientePaga: number;
  profissionalRecebe: number;
  /** Em dinheiro com IVA incluído: o IVA e a comissão que o profissional deve. 01-10-2026. */
  dividaDoProfissional?: number | null;
  ivaIncluido?: boolean;
  /**
   * O que ficou dito ao dar o trabalho por feito — 29-09-2026. Ver
   * `pagamento-declarado.ts`. É para CONFIRMAR aqui, e não um recebimento.
   */
  declarado?: { paraQue: ParaQue; como: ComoPagou; em: string | null; por: string | null } | null;
  formaDePagamento: string | null;
  comoEntrou: string | null;
  clientePagouEm: string | null;
  confirmadoEm: string | null;
  pagoEm: string | null;
  fase: string;
  /** A conta em degraus (15-10-2026), feita na rota. */
  conta?: Conta | null;
  /** O preço do Trabalho CLYON ficou para trás do valor acordado (19-10-2026). */
  valorDesalinhado?: boolean;
  /** Um Trabalho CLYON com a taxa abaixo do escalão, e o motivo (25-10-2026, d18). */
  taxaAbaixo?: { taxa: number; doEscalao: number; motivo: string | null } | null;
  /** O dinheiro do cliente conta como recebido — para o comprovativo (24-10-2026). */
  recebido?: boolean;
  /** Marcada sem factura, e se ainda se pode mudar — 21-10-2026, ver `sem-factura.ts`. */
  semFactura?: boolean;
  podeMudarFactura?: boolean;
  porqueNaoMudaFactura?: string | null;
  /** d205: no modelo de 15-11, a conta «Sem fatura» (o IVA da taxa por dentro) — para dizer o que muda. */
  seSemFatura?: { total: number; iva: number; clyon: number; profissional: number } | null;
  /** O cliente pagou sem factura, e o motivo escrito — nulo nos de antes (25-10-2026, d19). */
  pagouSemFactura?: boolean;
  motivoSemFactura?: string | null;
  /** Pago em mão: a parte da CLYON e se já está cobrada (03-11-2026, d3). */
  taxaEmMao?: TaxaDoPagoEmMao | null;
  /**
   * O modelo de 15-11 (d31): o cliente pagou ao profissional diretamente, e o
   * que há a receber é a taxa dele (`dividaDoProfissional`).
   */
  novoModelo?: boolean;
  /** d82: um Trabalho CLYON, e a passagem do administrador ao caminho em que o cliente paga à CLYON. */
  trabalhoClyon?: boolean;
  clientePagaAClyon?: { em: string | null; por: string | null; motivo: string | null } | null;
  /** Corrigir o pagamento registado à mão — 04-11-2026 (d9). Nulo onde não se corrige. */
  correccao?: {
    valorRegistado: number | null;
    declarado: ParaQue | null;
    comFactura: number | null;
    semFactura: number | null;
  } | null;
};

/**
 * AS DUAS SECÇÕES DO DINHEIRO — 03-11-2026 (d3, dono): *«Os pagamentos feitos
 * à CLYON devem estar em categorias e secções separadas dos pagamentos feitos
 * para os pros.»* A quem vai cada trabalho e cada pagamento decide-o
 * `a-quem-foi-o-dinheiro.ts`; aqui ficam só os nomes e as cores (azul e
 * violeta da paleta). As duas nunca se somam uma à outra.
 */
const SECCOES: Record<
  Destino,
  { titulo: string; ajuda: string; etiqueta: string; dizEtiqueta: string; seletor: string; ultimos: string }
> = {
  clyon: {
    titulo: "Pagos à CLYON",
    ajuda: "O que o cliente pagou à CLYON: MB WAY e Multibanco pelo euPago, transferência ou numerário.",
    etiqueta: "à CLYON",
    dizEtiqueta: "O cliente paga à CLYON",
    seletor: "À CLYON",
    ultimos: "O que entrou na CLYON, ou está à espera de entrar.",
  },
  profissional: {
    titulo: "Pagos aos profissionais",
    ajuda: "O dinheiro que chegou ao profissional: pago pelo cliente em mão, ou transferido pela CLYON.",
    etiqueta: "ao profissional",
    dizEtiqueta: "O cliente pagou ao profissional, em mão — a CLYON não recebeu",
    seletor: "Aos profissionais",
    ultimos: "O que o cliente pagou ao profissional em mão, e a parte da CLYON descontada no saldo dele.",
  },
};

const COR_DA_SECCAO: Record<Destino, { caixa: string; titulo: string; etiqueta: string }> = {
  clyon: { caixa: "border-azul/40 bg-azul/[0.06]", titulo: "text-azul-texto", etiqueta: "bg-azul/14 text-azul-texto" },
  profissional: {
    caixa: "border-violeta/40 bg-violeta/[0.06]",
    titulo: "text-violeta-texto",
    etiqueta: "bg-violeta/14 text-violeta-texto",
  },
};

/**
 * O QUE ANDA A ACONTECER À PORTA DOS AVISOS.
 *
 * *«Me ajude com passo a passo para corrigir isso.»* — 22-09-2026, sobre um
 * pagamento de 42 € que entrou no euPago e nunca chegou aqui.
 *
 * Duas histórias apareciam como o mesmo silêncio: **o euPago não está a
 * chamar** (endereço errado, ou configurado no canal errado) e **está a chamar
 * e nós é que recusamos** (segredo em falta, ou um que já não é o dele). A
 * primeira resolve-se no backoffice deles, a segunda no nosso — e quem procura
 * sem saber qual é passa a tarde a mexer no sítio errado.
 */
type EstadoDoWebhook = {
  ultimoAceite: string | null;
  aceites: number;
  ultimaRecusa: { quando: string; porque: string } | null;
  recusas24h: number;
  /** Avisos assinados a que respondemos 500 — 02-11-2026. Opcional: deploy antigo. */
  ultimaFalha?: { quando: string; porque: string; forma?: string | null } | null;
  falhas24h?: number;
  /** O último aviso da «Provar a ligação» (03-11-2026). Opcional: deploy antigo. */
  ultimoTesteDaLigacao?: string | null;
};

function PortaDosAvisos({ w }: { w: EstadoDoWebhook }) {
  const quando = (iso: string) => new Date(iso).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" });

  /*
   * ⚠️ OS 500 À VISTA — 02-11-2026. O euPago chamou, a assinatura conferiu e
   * nós falhámos: durante semanas isto aparecia como «nunca chegou nenhum
   * aviso». Vem por cima de tudo, porque o conserto é nosso e é código.
   */
  const falhas = w.falhas24h ?? 0;
  return (
    <>
      {falhas > 0 && (
        <p className="text-rose-300">
          O euPago <strong>está a chamar</strong>, a assinatura confere, e a plataforma
          respondeu erro: {falhas} nas últimas 24 h
          {w.ultimaFalha ? ` · a última às ${quando(w.ultimaFalha.quando)} — ${w.ultimaFalha.porque}` : ""}
          . O euPago repete de hora a hora durante 24 h; o conserto é no código da plataforma.
          {w.ultimaFalha?.forma && (
            <span className="mt-1 block break-all font-mono text-xs text-rose-200/80">
              Campos que o aviso trazia: {w.ultimaFalha.forma}
            </span>
          )}
        </p>
      )}
      <EstadoDaPorta w={w} quando={quando} />
    </>
  );
}

/**
 * O QUE A ÚLTIMA RECUSA QUER DIZER — 03-11-2026. Sem assinatura não é o
 * euPago (é alguém a bater à porta, ou um teste): o segredo não tem culpa. Só
 * uma assinatura que não confere aponta para o segredo.
 */
export function leituraDaRecusa(porque: string | null | undefined): string {
  return porque === "veio sem assinatura"
    ? "Chegou um pedido sem assinatura (não é do euPago)."
    : "O endereço está certo; o que não bate é o segredo.";
}

function EstadoDaPorta({ w, quando }: { w: EstadoDoWebhook; quando: (iso: string) => string }) {

  /*
   * A recusa manda sobre tudo. Se chegam avisos e são recusados, isso é o que
   * está a acontecer AGORA — e é nosso, e tem conserto imediato.
   */
  if (w.recusas24h > 0) {
    return (
      <p className="text-amber-300">
        O euPago <strong>está a chamar</strong> e nós estamos a recusar: {w.recusas24h} nas
        últimas 24 h
        {w.ultimaRecusa ? ` · a última às ${quando(w.ultimaRecusa.quando)} — ${w.ultimaRecusa.porque}` : ""}
        . {leituraDaRecusa(w.ultimaRecusa?.porque)}
      </p>
    );
  }

  if (w.aceites > 0) {
    return (
      <p className="text-emerald-300">
        Avisos recebidos: {w.aceites}
        {w.ultimoAceite ? ` · o último a ${quando(w.ultimoAceite)}` : ""}.
      </p>
    );
  }

  return (
    <p className="text-amber-300">
      <strong>Nunca chegou nenhum aviso</strong>, e nenhum foi recusado — o euPago não está a
      chamar esta morada. Confirme os Webhooks 2.0 no canal de produção.
    </p>
  );
}

const euros = (n: number | null) => (n == null ? "—" : `${n.toFixed(2).replace(".", ",")} €`);

const DIA = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit" }) : "";

/** «seg., 20/10 · 09:00», em Lisboa — sem a hora quando não a há (meia-noite). */
function diaEHora(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dia = d.toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", weekday: "short", day: "2-digit", month: "2-digit" });
  const hora = d.toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" });
  return hora === "00:00" ? dia : `${dia} · ${hora}`;
}

/**
 * O GESTOR: um trabalho por linha, e uma pergunta de cada vez.
 *
 * *«Temos que separar os pagamentos entre os já recebidos, por receber, pagos
 * ao pro e por pagar aos pros.»* — 25-09-2026.
 *
 * Eram quatro montes por FASE, e a fase junta as duas pontas numa resposta
 * só: um trabalho «por receber» também está por pagar ao profissional, e não
 * aparecia nessa lista. Agora são quatro separadores, dois de cada ponta, e
 * cada trabalho aparece num de cada lado — é assim que se confere com o
 * extracto do banco aberto ao lado: primeiro o que entrou, depois o que saiu.
 *
 * Abre em «Por receber»: é o único que representa dinheiro que se pode perder.
 *
 * «PAGOS EM MÃO» — 03-11-2026 (d3). O que o cliente pagou ao profissional
 * contava em «Recebidos» e em «Pagos aos pros» como se tivesse passado pela
 * CLYON. Tem o seu separador, na secção dos profissionais, e sai dos outros.
 */
type Separador = "por_receber" | "recebidos" | "em_mao" | "por_pagar" | "pagos";

const SEPARADORES: Array<{
  id: Separador;
  rotulo: string;
  cor: string;
  vazio: string;
}> = [
  {
    id: "por_receber",
    rotulo: "Por receber",
    cor: "text-amber-300",
    vazio: "Nenhum cliente por pagar.",
  },
  {
    id: "recebidos",
    rotulo: "Recebidos",
    cor: "text-emerald-300",
    vazio: "Ainda não entrou nenhum pagamento.",
  },
  {
    id: "em_mao",
    rotulo: "Pagos em mão",
    cor: "text-violeta-texto",
    vazio: "Nenhum cliente pagou ao profissional em mão.",
  },
  {
    id: "por_pagar",
    rotulo: "Por pagar aos pros",
    cor: "text-cyan-300",
    vazio: "Não se deve nada a nenhum profissional.",
  },
  {
    id: "pagos",
    rotulo: "Pagos aos pros",
    cor: "text-emerald-300",
    vazio: "Ainda não se pagou a nenhum profissional.",
  },
];

/**
 * A SOMA DE CADA SEPARADOR — 03-11-2026 (d3), pela regra de
 * `a-quem-foi-o-dinheiro.ts`. Desde que os pagos em mão têm separador, cada
 * soma é de uma coisa só: o que o cliente pagou à CLYON, o que pagou ao
 * profissional em mão, ou o que a CLYON pagou ao profissional. A parte da
 * CLYON de um pago em mão diz-se à parte, no separador dele («por cobrar»).
 */
function somaDe(linhas: Trabalho[], s: Separador): number {
  return somaDoSeparador(linhas, s);
}

const POR_PAGINA = 40;

/** A maneira de separar a lista fica guardada no próprio browser. Os filtros não. */
const CHAVE_DO_AGRUPAMENTO = "clyon:pagamentos:separar-por";

/** Para os `<select>` e campos de data do escuro do backoffice. */
const CAMPO_DO_FILTRO =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-500";

/** O nome do serviço, como na lista de categorias — `recolha_monos` não é para ler. */
function nomeDoServico(id: string | null): string | null {
  if (!id) return null;
  return SERVICE_CATEGORIES.find((c) => c.id === id)?.label ?? id.replace(/_/g, " ");
}

const AINDA_POR_FAZER = "Ainda por fazer";
const CHAVE_VER_POR_FAZER = "clyon.pagamentos.verAindaPorFazer";

function NumeroDoRegisto({ rotulo, valor, nota, largo }: { rotulo: string; valor: string; nota?: string; largo?: boolean }) {
  return (
    // d206: no telefone o primeiro ocupa a linha toda (`largo`) e os valores não partem.
    <div className={`min-w-0 rounded-lg border border-slate-800 bg-slate-950/50 px-2.5 py-2 sm:px-3 ${largo ? "col-span-2 sm:col-span-1" : ""}`}>
      <p className="text-[11px] leading-snug text-slate-400">{rotulo}</p>
      <p className="mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-white">{valor}</p>
      {nota && <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{nota}</p>}
    </div>
  );
}

/**
 * O REGISTO DOS PAGAMENTOS DE UMA SECÇÃO — 03-11-2026 (d3). Os números da
 * tabela dos pagamentos, de sempre e sem os filtros. Na da CLYON: o que
 * entrou (só o que é dela), o que está à espera, o que falhou e a comissão do
 * euPago. Na dos profissionais: o pago em mão anotado e a parte da CLYON
 * descontada no saldo — nenhum dos dois entra no recebido da CLYON.
 */
function RegistoDaSeccao({ seccao, registo }: { seccao: Destino; registo: ResumoDosRegistos }) {
  const titulo = <p className="text-[11px] font-semibold text-slate-400">No registo dos pagamentos, sem filtros</p>;
  if (seccao === "clyon") {
    const r = registo.clyon;
    return (
      <div className="mt-auto pt-3">
        {titulo}
        <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <NumeroDoRegisto
            largo
            rotulo="Recebido pela CLYON"
            valor={euros(r.recebidos.total)}
            nota={`${r.recebidos.n} ${r.recebidos.n === 1 ? "pagamento" : "pagamentos"}`}
          />
          <NumeroDoRegisto
            rotulo="À espera de pagamento"
            valor={String(r.aEspera.n)}
            nota={r.aEspera.n > 0 ? euros(r.aEspera.total) : undefined}
          />
          <NumeroDoRegisto rotulo="Falhados ou cancelados" valor={String(r.falhadosOuCancelados)} />
        </div>
        {r.comissaoDoEupago > 0 && (
          <p className="mt-1.5 text-[11px] text-slate-500">
            O euPago levou {euros(r.comissaoDoEupago)} — sai da parte da CLYON, não da do profissional.
          </p>
        )}
      </div>
    );
  }
  const r = registo.profissional;
  return (
    <div className="mt-auto pt-3">
      {titulo}
      <div className="mt-1.5 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
        <NumeroDoRegisto
          rotulo="Anotados como pagos em mão"
          valor={euros(r.emMao.total)}
          nota={`${r.emMao.n} · não entram no recebido da CLYON`}
        />
        <NumeroDoRegisto
          rotulo="Descontado no saldo ou quitado"
          valor={euros(r.acertos.total)}
          nota={`${r.acertos.n} · a parte da CLYON, sem dinheiro a entrar`}
        />
      </div>
    </div>
  );
}

function GestorDoDinheiro({
  trabalhos,
  token,
  onMudou,
  mexeNoDinheiro,
  novosRecebidos = 0,
  gaveta = null,
  onFecharGaveta = () => {},
  registo = null,
}: {
  trabalhos: Trabalho[];
  token: string | null;
  onMudou: () => void;
  /**
   * O registo dos pagamentos por secção — 03-11-2026 (d3). Vive em cada
   * secção, por baixo dos separadores dela; não depende dos filtros.
   */
  registo?: ResumoDosRegistos | null;
  /**
   * O pagamento aberto da lista «Últimos pagamentos» — 26-10-2026 (d25). A
   * gaveta vive aqui para usar as mesmas acções dos trabalhos da lista.
   */
  gaveta?: Pagamento | null;
  onFecharGaveta?: () => void;
  /**
   * O selo do menu contou pagamentos novos — 17-10-2026. Abre na lista onde
   * eles estão, e não em «Por receber», de onde já saíram.
   */
  novosRecebidos?: number;
  /**
   * «Só ver» para o assistente — 03-10-2026. Sem isto não aparecem: marcar e
   * excluir, a conta de teste, «já recebemos», «já pagámos» e corrigir o
   * valor. O servidor recusa-os ao assistente na mesma.
   */
  mexeNoDinheiro: boolean;
}) {
  // A procura é a da barra do topo (d79, 20-11-2026).
  const { termo: busca, mudar: setBusca } = useProcuraDoBackoffice();
  /*
   * «AINDA POR FAZER» começa fechado, e a escolha fica neste navegador
   * (02-11-2026, dono). Só uma conveniência de quem vê: sem acesso ao
   * armazenamento, fica fechado.
   */
  const [verPorFazer, setVerPorFazer] = useState(false);
  useEffect(() => {
    try {
      setVerPorFazer(window.localStorage.getItem(CHAVE_VER_POR_FAZER) === "1");
    } catch {
      // Sem armazenamento: fica fechado.
    }
  }, []);
  const mudarVerPorFazer = (v: boolean) => {
    setVerPorFazer(v);
    try {
      window.localStorage.setItem(CHAVE_VER_POR_FAZER, v ? "1" : "0");
    } catch {
      // Sem armazenamento: vale só nesta visita.
    }
  };
  const [separador, setSeparador] = useState<Separador>(novosRecebidos > 0 ? "recebidos" : "por_receber");
  /*
   * «A RECEBER DOS PROFISSIONAIS» — 11-11-2026 (dono). O IVA e a taxa da
   * plataforma que os profissionais devem de trabalhos pagos em mão, cada um
   * com o seu estado. Vive na secção dos profissionais, ao lado dos outros
   * separadores, mas é outra lista (por profissional, e não trabalho a
   * trabalho do cliente) — por isso tem o seu interruptor.
   */
  const [verAReceber, setVerAReceber] = useState(false);
  const aReceber = useAReceberDosProfissionais(token);
  /** d227: o que falta de cada dívida dos parceiros — decide se um pago em mão está «à espera de si». */
  const porPagarDaDivida = porPagarPorNegociacao(aReceber.dados?.profissionais.flatMap((p) => p.trabalhos));
  /** d227: «Feitos e resolvidos» começa fechado (abre sozinho com o filtro da origem). */
  const [verResolvidos, setVerResolvidos] = useState(false);
  /** d183: o trabalho cujo valor se corrigiu a partir da dívida do parceiro — para o erro aparecer lá. */
  const [corrigidoNaDivida, setCorrigidoNaDivida] = useState<number | null>(null);
  // O número chega um instante depois de a secção abrir (o menu guarda-o antes de o apagar).
  useEffect(() => {
    if (novosRecebidos > 0) setSeparador("recebidos");
  }, [novosRecebidos]);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [aberto, setAberto] = useState<number | null>(null);
  /*
   * O QUE SE ACABOU DE ANOTAR FICA À VISTA — 19-10-2026. *«Quando marco
   * "Já pagámos" o cartão fecha; quando marco "Já recebemos" o pedido some —
   * e se marco o recebido primeiro, não consigo responder se já pagámos.»*
   * As duas pontas anotam-se no mesmo cartão, uma a seguir à outra: o
   * cartão fica aberto, e o que saiu deste separador por causa da resposta
   * fica nele, fora dos números e das somas, até se mudar de separador.
   */
  const [ficamAqui, setFicamAqui] = useState<Set<number>>(() => new Set());
  useEffect(() => setFicamAqui(new Set()), [separador]);
  /*
   * O GRUPO «RECEBIDO DO CLIENTE — FALTA PAGAR AO PROFISSIONAL» — 26-10-2026
   * (d25). Abre os seus trabalhos à parte (o mesmo trabalho pode estar também
   * no separador aberto), e o que acabou de fechar fica nele à vista, como no
   * separador, até se mudar de separador.
   */
  const [abertoNoGrupo, setAbertoNoGrupo] = useState<number | null>(null);
  const [ficamNoGrupo, setFicamNoGrupo] = useState<Set<number>>(() => new Set());
  useEffect(() => setFicamNoGrupo(new Set()), [separador]);
  const [quantosNoGrupo, setQuantosNoGrupo] = useState(POR_PAGINA);
  const [erro, setErro] = useState("");
  const [quantos, setQuantos] = useState(POR_PAGINA);
  // Uma procura nova volta à primeira página (d79: a procura é a da barra do topo).
  useEffect(() => setQuantos(POR_PAGINA), [busca]);
  // A tela vermelha dos trabalhos que ainda não estão na data — 14-10-2026.
  const { confirmarSeFuturo, aviso: avisoDeData } = useAvisoDeDataFutura();

  /*
   * MARCAR E EXCLUIR VÁRIOS — 01-10-2026.
   *
   * *«O Fred é uma conta teste… quero poder excluir tudo sem restrição, posso
   * marcar todos e excluir.»*
   *
   * A marca é por trabalho e sobrevive a mudar de separador ou de filtro. Por
   * isso a barra diz sempre quantos e quais estão marcados: nunca se exclui o
   * que não se está a ver sem o saber. Quem decide o que pode sair é a rota —
   * os de contas de teste saem sempre; os de contas reais com dinheiro ficam,
   * e a resposta diz porquê.
   */
  const [marcados, setMarcados] = useState<Set<number>>(() => new Set());
  const [motivoDoLote, setMotivoDoLote] = useState("");
  const [aExcluirLote, setAExcluirLote] = useState(false);
  /** d227: a janela que diz o que se apaga, com o motivo lá dentro. */
  const [perguntaDeExcluir, setPerguntaDeExcluir] = useState(false);
  const [resultadoDoLote, setResultadoDoLote] = useState("");

  function marcar(ids: number[], valor: boolean) {
    setMarcados((antes) => {
      const novo = new Set(antes);
      for (const id of ids) {
        if (valor) novo.add(id);
        else novo.delete(id);
      }
      return novo;
    });
  }

  // Só os marcados que ainda existem: depois de recarregar, os que saíram já cá não estão.
  const marcadosAqui = trabalhos.filter((t) => marcados.has(t.negociacaoId));

  /*
   * MARCAR A CONTA DE TESTE AQUI MESMO — 01-10-2026.
   *
   * O botão vivia só nos Profissionais, e lá «não mudou»: o dono marcou, voltou
   * aqui, e os seis trabalhos do Fred continuaram recusados. No cabeçalho do
   * grupo não há engano possível sobre QUAL conta é — é a destes trabalhos — e
   * um erro aparece ao lado, e não no topo de outro ecrã.
   */
  const [aMarcarTeste, setAMarcarTeste] = useState<number | null>(null);

  async function marcarContaDeTeste(providerId: number, nome: string, valor: boolean) {
    if (!token) return;
    if (
      !window.confirm(
        valor
          ? `Marcar ${nome} como conta de teste?\n\nOs trabalhos desta conta passam a poder ser excluídos mesmo com dinheiro registado.`
          : `${nome} deixa de ser conta de teste?`,
      )
    )
      return;
    setAMarcarTeste(providerId);
    setResultadoDoLote("");
    try {
      const r = await fetch(`/api/admin/profissionais/${providerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ contaDeTeste: valor }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setResultadoDoLote(`Não foi possível marcar ${nome}: ${d.error ?? "erro desconhecido"}.`);
        return;
      }
      onMudou();
    } catch {
      setResultadoDoLote("Erro de rede.");
    } finally {
      setAMarcarTeste(null);
    }
  }

  async function excluirMarcados() {
    const lista = marcadosAqui;
    if (!token || lista.length === 0 || motivoDoLote.trim().length < 3) return;
    // d227: a janela fecha antes da tela vermelha das datas, para não ficarem as duas por cima.
    setPerguntaDeExcluir(false);
    if (
      !(await confirmarSeFuturo(
        lista.map((t) => ({ pedidoId: t.pedidoId, quando: t.dataDoTrabalho })),
        lista.length === 1 ? "excluir este trabalho" : "excluir estes trabalhos",
      ))
    )
      return;
    // d227: a pergunta foi a janela «Excluir para sempre» (`JanelaDeExcluir`), não um confirm do navegador.
    setAExcluirLote(true);
    setResultadoDoLote("");
    try {
      const r = await fetch("/api/admin/pagamentos/excluir", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          negociacaoIds: lista.map((t) => t.negociacaoId),
          motivo: motivoDoLote.trim(),
        }),
      });
      const d = await r.json().catch(() => ({}));
      const saidos = Array.isArray(d.apagados) ? d.apagados.length : 0;
      const ficaram = (Array.isArray(d.recusados) ? d.recusados : []) as Array<{
        negociacaoId: number;
        motivo: string;
      }>;
      if (!r.ok) {
        setResultadoDoLote([d.error, d.detalhe].filter(Boolean).join(" — ") || "Não foi possível.");
        if (saidos > 0) onMudou();
        return;
      }
      setResultadoDoLote(
        `${saidos} ${saidos === 1 ? "pedido excluído" : "pedidos excluídos"}.` +
          (ficaram.length > 0
            ? ` Ficaram ${ficaram.length}: ${ficaram.map((f) => f.motivo).join(" ")}` +
              " Se a conta é de teste, carregue em «Marcar como conta de teste» no cabeçalho do grupo e volte a excluir."
            : ""),
      );
      // Os que ficaram continuam marcados, para se ver quais são.
      setMarcados(new Set(ficaram.map((f) => f.negociacaoId)));
      setMotivoDoLote("");
      onMudou();
    } catch {
      setResultadoDoLote("Erro de rede.");
    } finally {
      setAExcluirLote(false);
    }
  }

  /*
   * APROVAR E DAR POR PAGO VÁRIOS DE UMA VEZ — 08-10-2026.
   *
   * *«Quando marcar todos deve ter mais opções: eu devo poder aprovar todos e
   * fechar esses pedidos como já pagámos, sem ter que ir 1 a 1.»*
   *
   * As mesmas rotas dos botões de cada trabalho, uma chamada por trabalho e
   * uma de cada vez — as regras e o histórico de cada pedido continuam a ser
   * delas. Só entram os marcados a que a acção se aplica (`lote-dos-pagamentos.ts`);
   * os que a rota recusar ficam marcados, com o porquê.
   */
  const [loteACorrer, setLoteACorrer] = useState<string | null>(null);
  const [aEscolherMetodo, setAEscolherMetodo] = useState(false);

  async function correrLote(accao: AccaoDoLote) {
    if (!token || loteACorrer) return;
    const lista = marcadosAqui.flatMap((t) => {
      const o = oQueFazAoTrabalho(t, accao);
      return o ? [{ t, ...o }] : [];
    });
    if (lista.length === 0) return;
    const fora = marcadosAqui.length - lista.length;
    const total = euros(
      Math.round(lista.reduce((n, { t }) => n + valorNoLote(t, accao), 0) * 100) / 100,
    );
    const quais = lista.map(({ t }) => `#${t.pedidoId}`).join(", ");
    const deQuantos = `${lista.length} ${lista.length === 1 ? "trabalho" : "trabalhos"} (${quais})`;
    const aAdiantar = accao.tipo === "pago" ? adiantados(lista.map(({ t }) => t)) : 0;
    const emDobro = lista.filter(({ t }) => jaPagoEPagouEmMao(t, accao)).map(({ t }) => `#${t.pedidoId}`);
    const pergunta =
      (accao.tipo === "pago"
        ? `Marcar como pagos aos profissionais ${deQuantos}?\n\n${total} no total.` +
          (aAdiantar > 0
            ? `\n\n${aAdiantar} ainda não ${aAdiantar === 1 ? "estava pronto" : "estavam prontos"} a pagar (o cliente não pagou ou não confirmou) — ficam no histórico como adiantados.`
            : "") +
          "\n\nFaça as transferências PRIMEIRO no banco. Isto só regista que saíram."
        : (accao.tipo === "declarado"
            ? `Confirmar que entrou o dinheiro de ${deQuantos}, cada um pelo método que ficou declarado?`
            : `Registar que entrou o dinheiro de ${deQuantos} por ${nomeDoRecebimento(accao.metodo)}?`) +
          `\n\n${total} no total, como se lê nas linhas.` +
          "\n\nVeja PRIMEIRO na conta. Isto desbloqueia o dinheiro dos profissionais.") +
      (emDobro.length > 0
        ? `\n\nATENÇÃO — ${emDobro.join(", ")}: o cliente pagou ao profissional em mão, mas a CLYON já lhe transferiu. Confira: ele pode ter recebido duas vezes.`
        : "") +
      (fora > 0
        ? `\n\n${fora} dos marcados não ${fora === 1 ? "tem" : "têm"} isto por fazer e não ${fora === 1 ? "é tocado" : "são tocados"}.`
        : "");
    if (
      accao.tipo === "pago" &&
      !(await confirmarSeFuturo(
        lista.map(({ t }) => ({ pedidoId: t.pedidoId, quando: t.dataDoTrabalho })),
        "marcar como pagos aos profissionais",
      ))
    )
      return;
    if (!window.confirm(pergunta)) return;

    setAEscolherMetodo(false);
    setResultadoDoLote("");
    const feitos: number[] = [];
    const recusados: string[] = [];
    try {
      for (let i = 0; i < lista.length; i++) {
        const { t, url, corpo } = lista[i];
        setLoteACorrer(`${i + 1} de ${lista.length}`);
        try {
          const r = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify(corpo),
          });
          const d = await r.json().catch(() => ({}));
          if (r.ok) feitos.push(t.negociacaoId);
          else recusados.push(`#${t.pedidoId}: ${d.error ?? "não foi possível"}`);
        } catch {
          recusados.push(`#${t.pedidoId}: erro de rede`);
        }
      }
    } finally {
      setLoteACorrer(null);
    }
    // Os feitos desmarcam-se; os recusados ficam marcados, para se ver quais são.
    marcar(feitos, false);
    setResultadoDoLote(
      `${feitos.length} ${feitos.length === 1 ? "registado" : "registados"}.` +
        (recusados.length > 0 ? ` Ficaram ${recusados.length}: ${recusados.join("; ")}.` : ""),
    );
    if (feitos.length > 0) onMudou();
  }

  /*
   * OS FILTROS — 01-10-2026.
   *
   * *«Coloque filtros para ser mais fácil de identificar, separe por
   * profissional e datas.»*
   *
   * Ao lado da busca de texto: o profissional, o período, e como se separa a
   * lista. O período conta pela data que faz sentido em CADA separador — o que
   * entrou, pelo dia em que entrou; o que se transferiu, pelo dia da
   * transferência (ver `filtros-dos-pagamentos.ts`) — e o ecrã diz qual é.
   *
   * Os filtros não se guardam: um filtro esquecido de ontem escondia hoje um
   * pagamento sem ninguém dar por isso, e este é o ecrã do dinheiro. Guarda-se
   * só a maneira de separar, que não esconde nada.
   */
  const [profissional, setProfissional] = useState("");
  const [periodo, setPeriodo] = useState<Periodo>("todos");
  const [entreDe, setEntreDe] = useState("");
  const [entreAte, setEntreAte] = useState("");
  const [agrupamento, setAgrupamentoCru] = useState<Agrupamento>("profissional");

  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(CHAVE_DO_AGRUPAMENTO);
      if (agrupamentoValido(guardado)) setAgrupamentoCru(guardado);
    } catch {
      /* sem armazenamento: fica por profissional */
    }
  }, []);

  function mudarAgrupamento(g: Agrupamento) {
    setAgrupamentoCru(g);
    try {
      window.localStorage.setItem(CHAVE_DO_AGRUPAMENTO, g);
    } catch {
      /* a escolha vale só para esta visita */
    }
  }

  const agora = new Date();
  const intervalo = intervaloDoPeriodo(periodo, agora, { de: entreDe, ate: entreAte });
  const q = busca.trim().toLowerCase();
  /*
   * A ORIGEM DO PAGAMENTO — d66 (18-11-2026). Vale para todos os separadores,
   * como a busca: euPago, transferência (com a conta), numerário…, e «só sem
   * comprovativo» para completar os registos à mão antigos.
   */
  const [filtroDaOrigem, setFiltroDaOrigem] = useState<FiltroDaOrigem>(FILTRO_DA_ORIGEM_VAZIO);
  const aFiltrarAOrigem = filtroDaOrigem.origem !== "todas" || filtroDaOrigem.soSemComprovativo || filtroDaOrigem.soPorConferir === true;
  const aFiltrar = Boolean(q || profissional || intervalo || aFiltrarAOrigem);
  const quantosSemComprovativo = contarSemComprovativo(trabalhos.map((t) => t.registos));
  // d187: desses, os que o administrador gravou sem ficheiro de propósito.
  const quantosSemComprovativoDoAdministrador = contarSemComprovativoDoAdministrador(trabalhos.map((t) => t.registos));
  // As transferências por conferir no extrato do banco (d1, 19-11-2026).
  const quantosPorConferir = contarPorConferir(trabalhos.map((t) => t.registos));

  /*
   * O NÚMERO DO PEDIDO GANHA — d183 (01-12-2026). «710» é o #710: se há um
   * pedido com esse número (aqui ou em «A receber dos profissionais»), é só
   * ele; os telefones e os NIF com 710 no meio só entram com 6 dígitos ou
   * mais, ou se não houver o pedido. Ver `soOPedidoDoTermo`.
   */
  const pedidosConhecidos = new Set<number>([
    ...trabalhos.map((t) => t.pedidoId),
    ...(aReceber.dados?.profissionais ?? []).flatMap((p) =>
      p.trabalhos.map((t) => t.pedidoId).filter((id): id is number => id != null),
    ),
  ]);
  const soOPedido = q ? soOPedidoDoTermo(busca, (id) => pedidosConhecidos.has(id)) : null;
  const numeroProcurado = q ? (numeroDoPedidoNoTermo(busca)?.numero ?? null) : null;

  /* A busca, o profissional e a origem valem para os quatro separadores por igual. */
  const filtrados = trabalhos.filter(
    (t) =>
      passaNoFiltroDaOrigem(t.registos, filtroDaOrigem) &&
      (!profissional || String(t.providerId) === profissional) &&
      // A regra das listas (d79): «#311» é só o 311, o telefone com ou sem +351.
      (!q ||
        (soOPedido != null
          ? t.pedidoId === soOPedido
          : combinaComABusca(
              { id: t.pedidoId, contactName: t.cliente, contactPhone: t.telefoneDoCliente, city: t.cidade, profissionais: [t.profissional] },
              busca,
            ))),
  );

  /* O período, esse, conta pela data de cada separador — ver `dataDeReferencia`. */
  const contas = SEPARADORES.map((s) => {
    const linhas = filtrados.filter(
      (t) => noSeparador(t, s.id) && dentroDoIntervalo(dataDeReferencia(t, s.id), intervalo),
    );
    return { ...s, linhas, soma: somaDe(linhas, s.id) };
  });
  const actual = contas.find((c) => c.id === separador) ?? contas[0];

  /*
   * A PROCURA LEVA AO SEPARADOR ONDE ELE ESTÁ — 15-10-2026. *«Não aparece,
   * como vou confirmar?»* Procurou-se o #422 com o separador em «Por
   * receber»: estava em «Recebidos» e em «Por pagar aos pros», os números
   * diziam-no, e a lista dizia «Nada com estes filtros». Ao mudar um filtro,
   * se o separador aberto ficar vazio e outro tiver resultados, abre-se esse.
   * Só ao mudar os filtros: um separador escolhido à mão não salta sozinho,
   * nem quando a lista se recarrega.
   */
  const comResultados = contas.filter((c) => c.linhas.length > 0);
  /*
   * O SEPARADOR DO PEDIDO — d183 (01-12-2026). Com um número de pedido na
   * procura, abre-se o separador onde ESSE pedido está (ou «A receber dos
   * profissionais», se só lá estiver), e não o primeiro que tenha alguma coisa.
   */
  const separadoresDoPedido =
    numeroProcurado != null ? contas.filter((c) => c.linhas.some((t) => t.pedidoId === numeroProcurado)) : [];
  const pedidoNaDivida =
    numeroProcurado != null &&
    (aReceber.dados?.profissionais ?? []).some((p) => p.trabalhos.some((t) => t.pedidoId === numeroProcurado));
  const pedidoAqui = verAReceber ? pedidoNaDivida : separadoresDoPedido.some((c) => c.id === separador);
  // A lista e a dívida chegam depois da procura quando se vem de outra secção: conta a primeira vez que chegam.
  const jaHaDados = trabalhos.length > 0;
  const jaHaDividas = aReceber.dados != null;
  useEffect(() => {
    if (!aFiltrar) return;
    if (numeroProcurado != null && (separadoresDoPedido.length > 0 || pedidoNaDivida)) {
      if (pedidoAqui) return;
      if (separadoresDoPedido.length > 0) {
        setSeparador(separadoresDoPedido[0].id);
        setVerAReceber(false);
      } else {
        setVerAReceber(true);
      }
      return;
    }
    if (actual.linhas.length > 0 || comResultados.length === 0) return;
    setSeparador(comResultados[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, profissional, periodo, entreDe, entreAte, filtroDaOrigem, jaHaDados, jaHaDividas]);

  /*
   * Um trabalho sem data não cabe em período nenhum, e sai quando há período.
   * Diz-se quantos são: um filtro que esconde dinheiro em silêncio é pior do
   * que não haver filtro.
   */
  const semDataDeFora = intervalo
    ? filtrados.filter((t) => noSeparador(t, separador) && !dataDeReferencia(t, separador)).length
    : 0;

  /* A lista dos profissionais para o filtro — os que têm trabalho aqui, com quantos. */
  const profissionais = (() => {
    const m = new Map<number, { nome: string; n: number }>();
    for (const t of trabalhos) {
      const atual = m.get(t.providerId);
      m.set(t.providerId, { nome: t.profissional || `Profissional #${t.providerId}`, n: (atual?.n ?? 0) + 1 });
    }
    return [...m.entries()]
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  })();

  function limparFiltros() {
    setBusca("");
    setProfissional("");
    setPeriodo("todos");
    setEntreDe("");
    setEntreAte("");
    setFiltroDaOrigem(FILTRO_DA_ORIGEM_VAZIO);
    setQuantos(POR_PAGINA);
  }

  /*
   * POR PAGAR: primeiro o que se pode pagar JÁ.
   *
   * Um trabalho por pagar nem sempre está pronto — pagar antes de o cliente
   * pagar é adiantar dinheiro da CLYON. Por isso a lista parte-se em duas, e
   * a de cima é a que tem botão.
   */
  /** Os que saíram daqui por uma resposta acabada de dar — à vista, e fora das contas. */
  const ficaramAqui = filtrados.filter(
    (t) => ficamAqui.has(t.negociacaoId) && !actual.linhas.some((l) => l.negociacaoId === t.negociacaoId),
  );
  /** Só os que são mesmo deste separador contam nos números e nas somas. */
  const contam = (linhas: Trabalho[]) => linhas.filter((t) => !ficaramAqui.includes(t));
  // d183: o pedido com o número procurado à frente (com 6+ dígitos podem vir telefones a seguir).
  const emOrdem = primeiroOPedidoDoTermo(porNumeroDoPedido([...actual.linhas, ...ficaramAqui]), busca, (t) => t.pedidoId);
  /*
   * FEITOS E AINDA POR FAZER, em todas as listas — 08-10-2026.
   *
   * *«Separe os trabalhos entre os que foram feitos e os que ainda não.»* Um
   * trabalho marcado para dia 15 estava no «por receber» ao lado dos que já
   * aconteceram, e lia-se como dinheiro em atraso. Ver `foiFeito`.
   */
  const feitos = emOrdem.filter(foiFeito);
  const porFazer = emOrdem.filter((t) => !foiFeito(t));
  const grupos =
    separador === "por_pagar"
      ? [
          { titulo: "Prontos a pagar", linhas: feitos.filter(prontoAPagar) },
          {
            titulo: "Feitos, à espera do cliente — pagar ou confirmar",
            linhas: feitos.filter((t) => !prontoAPagar(t)),
          },
          { titulo: AINDA_POR_FAZER, linhas: porFazer },
        ]
      : [
          { titulo: "Feitos", linhas: feitos },
          { titulo: AINDA_POR_FAZER, linhas: porFazer },
        ];

  /*
   * RECEBIDO DO CLIENTE — FALTA PAGAR AO PROFISSIONAL — 26-10-2026 (d25).
   *
   * *«No pedido 435 eu marquei como já recebemos, mas não marquei que nós
   * pagámos o profissional. Esse pedido não podia ter sido fechado.»* Um
   * trabalho só sai da lista de trabalho com as duas pontas feitas: o que já
   * entrou e ainda não saiu fica aqui, por cima dos separadores, em qualquer
   * um deles. Primeiro os prontos a pagar (o cliente confirmou), depois os que
   * esperam pela confirmação; dentro de cada, pelo número do pedido, do
   * maior para o menor (29-10-2026).
   *
   * A procura e o profissional valem aqui também; o período não — um filtro
   * de datas esquecido não pode esconder dinheiro que se deve.
   */
  const aPagar = filtrados.filter(faltaPagarAoProfissional);
  const prontosNoGrupo = aPagar.filter(prontoAPagar).length;
  const grupoAPagar = [
    ...porNumeroDoPedido(aPagar.filter(prontoAPagar)),
    ...porNumeroDoPedido(aPagar.filter((t) => !prontoAPagar(t))),
  ];
  /** Os que fecharam agora mesmo, a partir do grupo: à vista, fora das contas. */
  const fecharamNoGrupo = filtrados.filter((t) => ficamNoGrupo.has(t.negociacaoId) && !faltaPagarAoProfissional(t));
  const somaAPagar = Math.round(aPagar.reduce((n, t) => n + t.profissionalRecebe, 0) * 100) / 100;
  // As cores do grupo, pelo mesmo critério das listas (as contas de teste a cinzento).
  const coresDoGrupo = coresDosProfissionais(
    aPagar.filter((t) => !t.contaDeTeste).map((t) => ({ id: t.providerId, nome: t.profissional })),
  );
  const corNoGrupo = (t: Trabalho): CorDoProfissional | null =>
    t.contaDeTeste ? COR_DA_CONTA_DE_TESTE : (coresDoGrupo.get(t.providerId) ?? null);
  /** O que cada profissional tem a receber — é uma transferência a cada um. */
  const porProfissional = (() => {
    const m = new Map<number, { nome: string; soma: number; n: number }>();
    for (const t of aPagar) {
      const a = m.get(t.providerId) ?? { nome: t.profissional || `Profissional #${t.providerId}`, soma: 0, n: 0 };
      m.set(t.providerId, { ...a, soma: Math.round((a.soma + t.profissionalRecebe) * 100) / 100, n: a.n + 1 });
    }
    return [...m.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.soma - a.soma);
  })();

  /* A GAVETA DOS ÚLTIMOS PAGAMENTOS: o trabalho do pagamento aberto, se está na lista. */
  const trabalhoDaGaveta = gaveta ? (trabalhos.find((t) => t.negociacaoId === gaveta.negociacaoId) ?? null) : null;

  function escolher(s: Separador) {
    setSeparador(s);
    setVerAReceber(false);
    setAberto(null);
    setErro("");
    setQuantos(POR_PAGINA);
  }

  /**
   * `onde` diz de onde veio o clique: da lista do separador, do grupo «falta
   * pagar ao profissional» ou da gaveta dos últimos pagamentos (26-10-2026).
   * Cada um guarda à vista o que acabou de anotar no seu sítio.
   */
  async function agir(
    t: Trabalho,
    url: string,
    corpo: Record<string, unknown>,
    onde: "lista" | "grupo" | "gaveta" = "lista",
  ) {
    if (!token) return;
    // Pagar ao profissional ou excluir um trabalho que ainda não está na data: a tela vermelha.
    const arriscada = url.endsWith("/pago-ao-profissional")
      ? "marcar como pago ao profissional"
      : url.endsWith("/excluir")
        ? "excluir este trabalho"
        : null;
    if (arriscada && !(await confirmarSeFuturo([{ pedidoId: t.pedidoId, quando: t.dataDoTrabalho }], arriscada))) return;
    setOcupado(t.negociacaoId);
    setErro("");
    try {
      /*
       * COM A PROVA (d66): o comprovativo e a conta onde entrou vão num
       * formulário; o resto, em JSON como sempre.
       */
      const comProva = corpo.ficheiro instanceof File || typeof corpo.contaDeDestino === "string";
      let pedido: RequestInit;
      if (comProva) {
        const fd = new FormData();
        fd.set("negociacaoId", String(t.negociacaoId));
        for (const [k, v] of Object.entries(corpo)) {
          if (k === "ficheiro") {
            if (v instanceof File) fd.set("file", v);
          } else if (v != null) fd.set(k, String(v));
        }
        pedido = { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd };
      } else {
        pedido = {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ negociacaoId: t.negociacaoId, ...corpo }),
        };
      }
      const r = await fetch(url, pedido);
      const d = await r.json().catch(() => ({}));
      if (!r.ok && d.pedeMotivo && url.endsWith("/pago-ao-profissional") && !corpo.motivo) {
        // d5 (22/11): um Trabalho CLYON ainda não pago pelo cliente só se paga com um motivo escrito.
        const m = window.prompt(`${d.error}\n\nMotivo:`);
        if (m && m.trim().length >= 3) {
          setOcupado(null);
          await agir(t, url, { ...corpo, motivo: m.trim() }, onde);
        } else {
          setErro(d.error);
        }
        return;
      }
      if (!r.ok) {
        setErro(
          [d.error, d.detalhe].filter(Boolean).join(" — ") ||
            (r.status === 413 ? GRANDE_DEMAIS_PARA_ENVIAR : "Não foi possível."),
        );
        return;
      }
      // Excluir tira-o da lista; o resto fica aberto e à vista, para a outra pergunta.
      if (onde === "lista") {
        if (url.endsWith("/excluir")) setAberto(null);
        else setFicamAqui((s) => new Set(s).add(t.negociacaoId));
      } else if (onde === "grupo") {
        if (url.endsWith("/excluir")) setAbertoNoGrupo(null);
        else setFicamNoGrupo((s) => new Set(s).add(t.negociacaoId));
      }
      onMudou();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }

  let mostradas = 0;
  /*
   * UMA COR POR PROFISSIONAL — 09-10-2026. *«Separar com cores diferentes e
   * deixar os nomes das empresas destacados.»* A mesma cor no grupo dele, no
   * nome e na faixa de cada linha, em todos os blocos. As contas de teste
   * ficam a cinzento. Ver `cores-dos-profissionais.ts`.
   */
  // As contas de teste não gastam uma cor da roda: são sempre cinzentas.
  const coresDosPros = coresDosProfissionais(
    actual.linhas.filter((t) => !t.contaDeTeste).map((t) => ({ id: t.providerId, nome: t.profissional })),
  );
  const corDe = (t: Trabalho): CorDoProfissional | null =>
    t.contaDeTeste ? COR_DA_CONTA_DE_TESTE : (coresDosPros.get(t.providerId) ?? null);

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-4">
      {avisoDeData}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Trabalho a trabalho
        </p>
        {aFiltrar && (
          <button
            onClick={limparFiltros}
            className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Limpar filtros
          </button>
        )}
      </div>

      {/*
        A BARRA DOS FILTROS: a busca, o profissional, o período e como separar.
        Os três primeiros escondem linhas; o último só as arruma.
      */}
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto]">
        <select
          value={profissional}
          onChange={(e) => {
            setProfissional(e.target.value);
            setQuantos(POR_PAGINA);
          }}
          aria-label="Filtrar por profissional"
          className={`${CAMPO_DO_FILTRO} ${profissional ? "border-cyan-500 text-cyan-100" : ""}`}
        >
          <option value="">Todos os profissionais</option>
          {profissionais.map((p) => (
            <option key={p.id} value={String(p.id)}>
              {p.nome} ({p.n})
            </option>
          ))}
        </select>
        <select
          value={periodo}
          onChange={(e) => {
            setPeriodo(e.target.value as Periodo);
            setQuantos(POR_PAGINA);
          }}
          aria-label="Filtrar por período"
          className={`${CAMPO_DO_FILTRO} ${periodo !== "todos" ? "border-cyan-500 text-cyan-100" : ""}`}
        >
          {PERIODOS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.rotulo}
            </option>
          ))}
        </select>
        <div
          role="group"
          aria-label="Separar a lista por"
          className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-0.5 sm:col-span-2 lg:col-span-1"
        >
          <span className="px-1.5 text-[11px] text-slate-500">Separar por</span>
          {AGRUPAMENTOS.map((g) => (
            <button
              key={g.id}
              onClick={() => mudarAgrupamento(g.id)}
              aria-pressed={agrupamento === g.id}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                agrupamento === g.id ? "bg-slate-700 text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {g.rotulo}
            </button>
          ))}
        </div>
      </div>
      {/* De onde veio o pagamento e a prova (d66): vale para todos os separadores. */}
      <div className="mt-2">
        <FiltroDaOrigemCampos
          valor={filtroDaOrigem}
          onMudar={(f) => {
            setFiltroDaOrigem(f);
            setQuantos(POR_PAGINA);
          }}
          quantosSemComprovativo={quantosSemComprovativo}
          quantosDoAdministrador={quantosSemComprovativoDoAdministrador}
          quantosPorConferir={quantosPorConferir}
        />
      </div>

      {periodo === "entre" && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <label className="flex items-center gap-1.5">
            De
            <input
              type="date"
              value={entreDe}
              onChange={(e) => setEntreDe(e.target.value)}
              className={`${CAMPO_DO_FILTRO} w-auto [color-scheme:dark]`}
            />
          </label>
          <label className="flex items-center gap-1.5">
            até
            <input
              type="date"
              value={entreAte}
              onChange={(e) => setEntreAte(e.target.value)}
              className={`${CAMPO_DO_FILTRO} w-auto [color-scheme:dark]`}
            />
          </label>
          <span className="text-slate-500">(o último dia conta inteiro)</span>
        </div>
      )}

      {intervalo && (
        <p className="mt-2 text-[11px] text-slate-500">
          Em «{actual.rotulo}», o período conta {NOME_DA_DATA[separador]}.
          {semDataDeFora > 0 &&
            ` ${semDataDeFora} ${semDataDeFora === 1 ? "trabalho sem data ficou" : "trabalhos sem data ficaram"} de fora.`}
        </p>
      )}

      {/*
        RECEBIDO DO CLIENTE — FALTA PAGAR AO PROFISSIONAL (26-10-2026, d25), por
        cima dos separadores e à vista em todos: a lista de trabalho só larga um
        trabalho com as duas pontas feitas.
      */}
      {(grupoAPagar.length > 0 || fecharamNoGrupo.length > 0) && (
        <section
          aria-labelledby="grupo-falta-pagar"
          className="mt-3 rounded-xl border border-cyan-500/40 bg-cyan-500/[0.06] p-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 id="grupo-falta-pagar" className="text-xs font-semibold uppercase tracking-wide text-cyan-200">
              {FALTA_PAGAR_AO_PROFISSIONAL} · {grupoAPagar.length}
            </h3>
            <p className="text-sm font-bold tabular-nums text-white">
              {euros(somaAPagar)} <span className="text-[11px] font-normal text-cyan-200/80">a pagar</span>
            </p>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
            Não estão fechados: o dinheiro do cliente entrou e falta a transferência ao profissional. Abra o
            trabalho e carregue em «Já pagámos» depois de a transferência sair — só aí sai daqui.
            {grupoAPagar.length > prontosNoGrupo &&
              ` ${grupoAPagar.length - prontosNoGrupo} ${grupoAPagar.length - prontosNoGrupo === 1 ? "espera" : "esperam"} ainda pela confirmação do cliente.`}
            {intervalo && " Aqui sem o filtro das datas."}
          </p>
          {porProfissional.length > 1 && (
            <p className="mt-1 text-[11px] text-slate-400">
              {porProfissional.map((p) => `${p.nome} ${euros(p.soma)}`).join(" · ")}
            </p>
          )}
          <div className="mt-2 space-y-2">
            {[...grupoAPagar.slice(0, quantosNoGrupo), ...fecharamNoGrupo].map((t) => (
              <Linha
                key={t.negociacaoId}
                t={t}
                ocupado={ocupado === t.negociacaoId}
                aberto={abertoNoGrupo === t.negociacaoId}
                erro={abertoNoGrupo === t.negociacaoId ? erro : ""}
                onAbrir={() => {
                  setErro("");
                  setAbertoNoGrupo((a) => (a === t.negociacaoId ? null : t.negociacaoId));
                }}
                onEntrou={(metodo, prova) => void agir(t, "/api/admin/pagamentos/recebido", corpoDoRecebido(metodo, prova), "grupo")}
                onMudouOsRegistos={onMudou}
                onPaguei={() => void agir(t, "/api/admin/pagamentos/pago-ao-profissional", {}, "grupo")}
                onCorrigir={(valor, motivo) =>
                  void agir(t, "/api/admin/negociacoes/valor", { valor, motivo: motivo || undefined }, "grupo")
                }
                onExcluir={(motivo) => void agir(t, "/api/admin/pagamentos/excluir", { motivo }, "grupo")}
                onFactura={(semFactura, motivo) =>
                  void agir(
                    t,
                    "/api/admin/pagamentos/factura",
                    { semFactura, ...(semFactura ? { motivo } : {}) },
                    "grupo",
                  )
                }
                onCorrigirPagamento={(c) => void agir(t, ROTA_DA_CORRECCAO, c, "grupo")}
                marcado={marcados.has(t.negociacaoId)}
                onMarcar={(v) => marcar([t.negociacaoId], v)}
                mexeNoDinheiro={mexeNoDinheiro}
                cor={corNoGrupo(t)}
                saiuDaqui={fecharamNoGrupo.includes(t) ? FALTA_PAGAR_AO_PROFISSIONAL : null}
                token={token}
              />
            ))}
          </div>
          {grupoAPagar.length > quantosNoGrupo && (
            <button
              onClick={() => setQuantosNoGrupo((n) => n + POR_PAGINA)}
              className="mt-2 w-full rounded-lg border border-slate-700 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500"
            >
              Mostrar mais ({grupoAPagar.length - quantosNoGrupo})
            </button>
          )}
        </section>
      )}

      {/*
        AS DUAS SECÇÕES — 03-11-2026 (d3). Cada uma com os seus separadores
        (o número e o total no próprio separador) e, por baixo, o registo dos
        pagamentos dela. A CLYON à esquerda, os profissionais à direita; o que
        o cliente pagou em mão vive na secção dos profissionais.
      */}
      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {(["clyon", "profissional"] as const).map((seccao) => {
          const daSeccao = contas.filter((c) => SECCAO_DO_SEPARADOR[c.id] === seccao);
          return (
            <section
              key={seccao}
              aria-labelledby={`seccao-${seccao}`}
              className={`flex min-w-0 flex-col rounded-xl border p-2.5 sm:p-3 ${COR_DA_SECCAO[seccao].caixa}`}
            >
              <h3 id={`seccao-${seccao}`} className={`text-sm font-bold ${COR_DA_SECCAO[seccao].titulo}`}>
                {SECCOES[seccao].titulo}
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{SECCOES[seccao].ajuda}</p>
              <div role="tablist" aria-label={SECCOES[seccao].titulo} className={`mt-2 grid gap-2 ${seccao === "clyon" ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"}`}>
                {daSeccao.map((c) => {
                  const activo = c.id === separador && !verAReceber;
                  // d125: a mesma conta de «A receber dos profissionais», só nos trabalhos deste separador.
                  const porCobrar =
                    c.id === "em_mao"
                      ? porCobrarDasDividasNasLinhas(c.linhas, aReceber.dados?.profissionais.flatMap((p) => p.trabalhos))
                      : 0;
                  return (
                    <button
                      key={c.id}
                      role="tab"
                      aria-selected={activo}
                      onClick={() => escolher(c.id)}
                      className={`min-w-0 rounded-lg border px-2.5 py-2 text-left transition sm:px-3 ${
                        activo
                          ? "border-cyan-500/60 bg-cyan-500/10"
                          : "border-slate-800 bg-slate-900/60 hover:border-slate-600"
                      }`}
                    >
                      <span className={`block text-[11px] font-semibold uppercase tracking-wide ${c.cor}`}>
                        {c.rotulo} · {c.linhas.length}
                        {c.id === "recebidos" && novosRecebidos > 0 && (
                          <span className="ml-2 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {novosRecebidos} novo{novosRecebidos !== 1 ? "s" : ""}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block whitespace-nowrap text-sm font-bold tabular-nums text-white">
                        {euros(c.soma)}
                      </span>
                      {porCobrar > 0 && (
                        <span className="mt-0.5 block text-[11px] tabular-nums text-ambar-texto">
                          {euros(porCobrar)} por cobrar ao profissional
                        </span>
                      )}
                    </button>
                  );
                })}
                {seccao === "profissional" && (
                  <button
                    role="tab"
                    aria-selected={verAReceber}
                    onClick={() => {
                      setVerAReceber(true);
                      void aReceber.ler();
                    }}
                    className={`rounded-lg border px-3 py-2 text-left transition ${
                      verAReceber
                        ? "border-cyan-500/60 bg-cyan-500/10"
                        : "border-slate-800 bg-slate-900/60 hover:border-slate-600"
                    }`}
                  >
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-ambar-texto">
                      A receber dos profissionais
                      {aReceber.dados && aReceber.dados.totais.pendentes + aReceber.dados.totais.parciais > 0 && (
                        <span className="ml-2 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {aReceber.dados.totais.pendentes + aReceber.dados.totais.parciais}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block whitespace-nowrap text-sm font-bold tabular-nums text-white">
                      {aReceber.dados ? euros(aReceber.dados.totais.devido) : "…"}
                    </span>
                    {aReceber.dados && aReceber.dados.totais.parciais > 0 && (
                      <span className="mt-0.5 block text-[11px] tabular-nums text-slate-400">
                        {aReceber.dados.totais.parciais} pago{aReceber.dados.totais.parciais !== 1 ? "s" : ""} em parte
                      </span>
                    )}
                  </button>
                )}
              </div>
              {registo && <RegistoDaSeccao seccao={seccao} registo={registo} />}
            </section>
          );
        })}
      </div>

      {/*
        ONDE ESTÁ O PEDIDO PROCURADO — d183 (01-12-2026). Se o pedido do número
        escrito está noutro separador do que o aberto (ou também noutro), diz-se
        numa linha, com o caminho para lá: «O #710 está em Pagos em mão — abrir».
      */}
      {numeroProcurado != null &&
        (() => {
          const noutros = [
            ...separadoresDoPedido
              .filter((c) => verAReceber || c.id !== separador)
              .map((c) => ({ chave: c.id as string, rotulo: c.rotulo, abrir: () => escolher(c.id) })),
            ...(pedidoNaDivida && !verAReceber
              ? [
                  {
                    chave: "a_receber",
                    rotulo: "A receber dos profissionais",
                    abrir: () => {
                      setVerAReceber(true);
                      void aReceber.ler();
                    },
                  },
                ]
              : []),
          ];
          if (noutros.length === 0) return null;
          return (
            <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-slate-300">
              {noutros.map((o, i) => (
                <span key={o.chave} className="inline-flex flex-wrap items-center gap-1">
                  {i === 0
                    ? `O #${numeroProcurado} ${pedidoAqui ? "também está" : "está"} em`
                    : "· e em"}{" "}
                  <strong className="text-white">{o.rotulo}</strong> —
                  <button
                    type="button"
                    onClick={o.abrir}
                    className="font-semibold text-cyan-200 underline underline-offset-2 hover:text-white"
                  >
                    abrir
                  </button>
                </span>
              ))}
            </p>
          );
        })()}

      {verAReceber && (
        <AReceberDosProfissionais
          token={token}
          dados={aReceber.dados}
          erro={aReceber.erro}
          onMudou={async () => {
            await aReceber.ler();
            onMudou();
          }}
          procura={{ termo: q ? busca : "", soOPedido }}
          corrigir={
            mexeNoDinheiro
              ? (negociacaoId) => {
                  /*
                   * CORRIGIR VALOR NA DÍVIDA DO PARCEIRO — d183 (01-12-2026). O mesmo
                   * fluxo do cartão do trabalho (`/api/admin/pagamentos/corrigir-pagamento`,
                   * só o administrador, com motivo), sem ter de ir a outro separador.
                   */
                  const t = trabalhos.find((x) => x.negociacaoId === negociacaoId);
                  if (!t || !t.correccao) return null;
                  return (
                    <>
                      <CorrigirOPagamento
                        key={`${t.negociacaoId}-${t.correccao.valorRegistado ?? ""}`}
                        correccao={t.correccao}
                        semFactura={Boolean(t.semFactura)}
                        emMao={pagouAoProfissional(t)}
                        ocupado={ocupado === t.negociacaoId}
                        rotulo="Corrigir valor"
                        onGuardar={(c) => {
                          setCorrigidoNaDivida(t.negociacaoId);
                          void agir(t, ROTA_DA_CORRECCAO, c, "gaveta").then(() => aReceber.ler());
                        }}
                      />
                      {erro && corrigidoNaDivida === t.negociacaoId && (
                        <p className="mt-1.5 text-xs text-red-300">{erro}</p>
                      )}
                    </>
                  );
                }
              : undefined
          }
        />
      )}

      {/* O resto do gestor fica escondido enquanto «A receber dos profissionais» está aberto. */}
      <div className={verAReceber ? "hidden" : undefined}>
      {/*
        SEM FACTURA ESTE MÊS — 25-10-2026 (d19): quantos pagamentos do mês
        foram sem factura e que parte do valor, sem IVA. Conta a lista toda
        (sem as contas de teste), não o que os filtros mostram.
      */}
      <p className="mt-2 text-[11px] text-slate-400">
        {fraseDoSemFacturaNoMes(semFacturaNoMes(trabalhos, agora))}{" "}
        <span className="text-slate-500">(pela data em que o cliente pagou, ou do trabalho)</span>
      </p>

      {erro && !aberto && !abertoNoGrupo && !gaveta && <p className="mt-2 text-xs text-red-300">{erro}</p>}

      {mexeNoDinheiro && actual.linhas.length > 0 && (
        <label className="mt-3 flex w-fit items-center gap-2 text-xs text-slate-400">
          <input
            type="checkbox"
            checked={actual.linhas.every((t) => marcados.has(t.negociacaoId))}
            onChange={(e) => marcar(actual.linhas.map((t) => t.negociacaoId), e.target.checked)}
            className="h-3.5 w-3.5 accent-red-500"
          />
          Marcar os {actual.linhas.length} desta lista
        </label>
      )}

      {mexeNoDinheiro && (marcadosAqui.length > 0 || resultadoDoLote) && (
        <div className="mt-3 rounded-lg border border-slate-700 bg-slate-900/70 p-3">
          {marcadosAqui.length > 0 && (
            <>
              <p className="text-xs font-semibold text-slate-200">
                {marcadosAqui.length} {marcadosAqui.length === 1 ? "trabalho marcado" : "trabalhos marcados"}:{" "}
                <span className="font-normal text-slate-400">
                  {[...new Set(marcadosAqui.map((t) => `#${t.pedidoId}`))].join(", ")}
                </span>
              </p>

              {/*
                O DINHEIRO, A TODOS DE UMA VEZ — as perguntas do trabalho aberto.
                Cada botão diz a quantos dos marcados se aplica; a zero, apaga-se.
              */}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <BotaoDoLote
                  rotulo="Confirmar o declarado"
                  quantos={marcadosAqui.filter((t) => aplicaSe(t, { tipo: "declarado" })).length}
                  ajuda="O cliente disse como pagou ao dar o trabalho por feito: confirma-se que entrou, com esse método."
                  ocupado={loteACorrer !== null}
                  onClick={() => void correrLote({ tipo: "declarado" })}
                  forte
                />
                {!aEscolherMetodo ? (
                  <BotaoDoLote
                    rotulo="Já recebemos"
                    quantos={marcadosAqui.filter((t) => aplicaSe(t, { tipo: "recebido", metodo: "transferencia" })).length}
                    ajuda="Regista que o dinheiro entrou, com o mesmo método para todos."
                    ocupado={loteACorrer !== null}
                    onClick={() => setAEscolherMetodo(true)}
                  />
                ) : (
                  <span className="flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-950/20 px-2 py-1">
                    <span className="text-[11px] text-amber-200/90">Como entrou?</span>
                    {A_MAO.map((m) => {
                      // Transferência e numerário registam-se um a um, com o comprovativo (d66).
                      const n = pedeAProva(m.id)
                        ? 0
                        : marcadosAqui.filter((t) =>
                            aplicaSe(t, { tipo: "recebido", metodo: m.id as "transferencia" | "numerario" | "ao_profissional" }),
                          ).length;
                      return (
                        <button
                          key={m.id}
                          onClick={() =>
                            void correrLote({
                              tipo: "recebido",
                              metodo: m.id as "transferencia" | "numerario" | "ao_profissional",
                            })
                          }
                          disabled={loteACorrer !== null || n === 0}
                          title={pedeAProva(m.id) ? "Um a um, no trabalho: pede o comprovativo" : m.ajuda}
                          className="rounded border border-slate-600 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-500 hover:text-amber-200 disabled:opacity-40"
                        >
                          {m.rotulo} · {pedeAProva(m.id) ? "um a um" : n}
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setAEscolherMetodo(false)}
                      className="text-[11px] text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
                    >
                      cancelar
                    </button>
                  </span>
                )}
                <BotaoDoLote
                  rotulo="Já pagámos aos profissionais"
                  quantos={marcadosAqui.filter((t) => aplicaSe(t, { tipo: "pago" })).length}
                  ajuda="Regista que a transferência a cada profissional já saiu."
                  ocupado={loteACorrer !== null}
                  onClick={() => void correrLote({ tipo: "pago" })}
                  forte
                />
              </div>
              {loteACorrer && (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-300">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  A registar {loteACorrer}… não feche esta página.
                </p>
              )}

              {/*
                EXCLUIR NÃO SE DESFAZ — d227 (05-12-2026). Sem campo de texto ao lado
                (parecia uma procura com o seu botão): o motivo e o que se apaga vêm na
                janela que se abre, e só lá se exclui.
              */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                <button
                  onClick={() => setMarcados(new Set())}
                  className="text-[11px] text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
                >
                  Desmarcar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResultadoDoLote("");
                    setPerguntaDeExcluir(true);
                  }}
                  disabled={aExcluirLote || loteACorrer !== null}
                  className="flex items-center gap-1.5 rounded-lg border border-red-500/50 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-950/60 disabled:opacity-40"
                >
                  {aExcluirLote && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                  Excluir marcados…
                </button>
              </div>
              {perguntaDeExcluir && (
                <JanelaDeExcluir
                  pedidos={[...new Set(marcadosAqui.map((t) => t.pedidoId))]}
                  motivo={motivoDoLote}
                  onMotivo={setMotivoDoLote}
                  onCancelar={() => setPerguntaDeExcluir(false)}
                  onExcluir={() => void excluirMarcados()}
                />
              )}
            </>
          )}
          {resultadoDoLote && (
            <p className={`text-xs text-slate-200 ${marcadosAqui.length > 0 ? "mt-2" : ""}`}>
              {resultadoDoLote}
            </p>
          )}
        </div>
      )}

      {actual.linhas.length === 0 && ficaramAqui.length === 0 &&
        // d183: com o pedido procurado noutro separador, a linha de cima já diz onde está.
        (aFiltrar && comResultados.length > 0 && separadoresDoPedido.length === 0 ? (
          /* Vazio aqui, mas não noutro: diz-se onde, com o caminho para lá. */
          <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
            Neste separador não há nada com estes filtros. Está em
            {comResultados.map((c) => (
              <button
                key={c.id}
                onClick={() => setSeparador(c.id)}
                className={`rounded-md border border-slate-700 px-2 py-0.5 font-semibold hover:bg-slate-800 ${c.cor}`}
              >
                {c.rotulo} · {c.linhas.length}
              </button>
            ))}
          </p>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            {aFiltrar
              ? separadoresDoPedido.length > 0
                ? "Neste separador não há nada com estes filtros."
                : "Nada com estes filtros."
              : actual.vazio}
          </p>
        ))}

      {(() => {
        /*
         * À ESPERA DE SI EM CIMA, «AINDA POR FAZER» FECHADO — 02-11-2026 (dono).
         * Os feitos (à espera de confirmação ou de pagamento) num cartão à vista,
         * com quantos e o total; os por fazer num botão que se abre quando se quer,
         * lembrado neste navegador. Só apresentação: as contas não mudam.
         */
        const desenhar = (g: { titulo: string; linhas: Trabalho[] }) => {
        if (g.linhas.length === 0) return null;
        /*
         * DENTRO de cada bloco, separado por profissional ou por dia, com o
         * total de cada um. Por profissional é como se paga (uma transferência
         * a cada um); por dia é como se lê o extracto do banco.
         */
        const subgrupos = agrupar(
          g.linhas,
          agrupamento,
          {
            profissional: (t) => ({ id: t.providerId, nome: t.profissional }),
            data: (t) => dataDeReferencia(t, separador),
          },
          agora,
        );
        return (
          <div key={g.titulo || "todos"} className="mt-4">
            {g.titulo && (
              <p className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
                <span className="flex items-center gap-2">
                  {/* Marcar o grupo inteiro — os feitos, para os aprovar de uma vez. */}
                  {mexeNoDinheiro && (
                    <input
                      type="checkbox"
                      aria-label={`Marcar os ${g.linhas.length} de ${g.titulo}`}
                      checked={g.linhas.every((t) => marcados.has(t.negociacaoId))}
                      onChange={(e) => marcar(g.linhas.map((t) => t.negociacaoId), e.target.checked)}
                      className="h-3.5 w-3.5 accent-red-500"
                    />
                  )}
                  {g.titulo} · {contam(g.linhas).length}
                </span>
                <span className="whitespace-nowrap tabular-nums">{euros(somaDe(contam(g.linhas), separador))}</span>
              </p>
            )}
            {subgrupos.map((sg) => {
              const resto = Math.max(0, quantos - mostradas);
              if (resto === 0) return null;
              const aMostrar = sg.linhas.slice(0, resto);
              mostradas += aMostrar.length;
              const corDoGrupo = agrupamento === "profissional" && sg.linhas[0] ? corDe(sg.linhas[0]) : null;
              return (
                <div
                  key={sg.chave}
                  className={
                    corDoGrupo
                      ? `mt-3 rounded-xl border border-l-4 p-3 ${corDoGrupo.grupo}`
                      : agrupamento === "nada"
                        ? ""
                        : "mt-3"
                  }
                >
                  {agrupamento !== "nada" && (
                    <p
                      className={`flex items-center justify-between gap-3 text-xs font-semibold text-slate-200 ${
                        corDoGrupo ? "" : "border-b border-slate-800 pb-1"
                      }`}
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        {mexeNoDinheiro && (
                        <input
                          type="checkbox"
                          aria-label={`Marcar os ${sg.linhas.length} de ${sg.titulo}`}
                          checked={sg.linhas.every((t) => marcados.has(t.negociacaoId))}
                          onChange={(e) =>
                            marcar(
                              sg.linhas.map((t) => t.negociacaoId),
                              e.target.checked,
                            )
                          }
                          className="h-3.5 w-3.5 accent-red-500"
                        />
                        )}
                        {/* O nome da empresa, grande e na cor dela. */}
                        <span className={corDoGrupo ? `text-base font-bold ${corDoGrupo.nome}` : undefined}>
                          {sg.titulo}
                        </span>
                        <span className="font-normal text-slate-400">
                          {" "}
                          · {contam(sg.linhas).length} {contam(sg.linhas).length === 1 ? "trabalho" : "trabalhos"}
                        </span>
                        {mexeNoDinheiro && agrupamento === "profissional" && sg.linhas[0] && (
                          <button
                            onClick={() =>
                              void marcarContaDeTeste(
                                sg.linhas[0].providerId,
                                sg.titulo,
                                !sg.linhas[0].contaDeTeste,
                              )
                            }
                            disabled={aMarcarTeste === sg.linhas[0].providerId}
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide disabled:opacity-50 ${
                              sg.linhas[0].contaDeTeste
                                ? "bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                                : "border border-slate-700 text-slate-400 hover:border-amber-500 hover:text-amber-200"
                            }`}
                          >
                            {sg.linhas[0].contaDeTeste
                              ? "conta de teste · desfazer"
                              : "Marcar como conta de teste"}
                          </button>
                        )}
                      </span>
                      <span className={`whitespace-nowrap tabular-nums ${corDoGrupo ? "text-sm font-bold text-slate-100" : ""}`}>
                        {euros(somaDe(contam(sg.linhas), separador))}
                      </span>
                    </p>
                  )}
                  <div className="mt-2 space-y-2">
                    {aMostrar.map((t) => (
                      <Linha
                        key={t.negociacaoId}
                        t={t}
                        ocupado={ocupado === t.negociacaoId}
                        aberto={aberto === t.negociacaoId}
                        erro={aberto === t.negociacaoId ? erro : ""}
                        onAbrir={() => {
                          setErro("");
                          setAberto((a) => (a === t.negociacaoId ? null : t.negociacaoId));
                        }}
                        onEntrou={(metodo, prova) => void agir(t, "/api/admin/pagamentos/recebido", corpoDoRecebido(metodo, prova))}
                        onMudouOsRegistos={onMudou}
                        onPaguei={() =>
                          void agir(t, "/api/admin/pagamentos/pago-ao-profissional", {})
                        }
                        onCorrigir={(valor, motivo) =>
                          void agir(t, "/api/admin/negociacoes/valor", {
                            valor,
                            motivo: motivo || undefined,
                          })
                        }
                        onExcluir={(motivo) => void agir(t, "/api/admin/pagamentos/excluir", { motivo })}
                        onFactura={(semFactura, motivo) =>
                          void agir(t, "/api/admin/pagamentos/factura", { semFactura, ...(semFactura ? { motivo } : {}) })
                        }
                        onCorrigirPagamento={(c) => void agir(t, ROTA_DA_CORRECCAO, c)}
                        marcado={marcados.has(t.negociacaoId)}
                        onMarcar={(v) => marcar([t.negociacaoId], v)}
                        mexeNoDinheiro={mexeNoDinheiro}
                        cor={corDe(t)}
                        saiuDaqui={ficaramAqui.includes(t) ? actual.rotulo : null}
                        token={token}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        );
        };
        /*
         * d227 (05-12-2026): «à espera de si» só com acção a sério — dinheiro por
         * receber, por pagar ao parceiro ou por confirmar (`temAccaoPorFazer`). Os
         * feitos já resolvidos (quitados, acertados, pagos — também os só «sem
         * comprovativo») vão para «Feitos e resolvidos», fechado. Nenhum registo muda.
         */
        const accao = (t: Trabalho) => temAccaoPorFazer(t, porPagarDaDivida.get(Number(t.negociacaoId)));
        const feitosG = grupos.filter((g) => g.titulo !== AINDA_POR_FAZER);
        const daVez = feitosG.map((g) => ({ ...g, linhas: g.linhas.filter(accao) }));
        const resolvidosG = { titulo: JA_RESOLVIDOS, linhas: feitosG.flatMap((g) => g.linhas.filter((t) => !accao(t))) };
        const porFazerG = grupos.find((g) => g.titulo === AINDA_POR_FAZER) ?? null;
        const linhasDaVez = daVez.flatMap((g) => contam(g.linhas));
        const abrirResolvidos = verResolvidos || aFiltrarAOrigem;
        return (
          <>
            {linhasDaVez.length > 0 && (
              <section
                aria-labelledby="trabalhos-a-espera"
                className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/[0.06] p-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h3 id="trabalhos-a-espera" className="text-sm font-bold text-white">
                    Trabalhos à espera de si · {linhasDaVez.length}
                  </h3>
                  <p className="whitespace-nowrap text-sm font-bold tabular-nums text-white">{euros(somaDe(linhasDaVez, separador))}</p>
                </div>
                <p className="mt-1 text-[11px] text-slate-300">
                  Só os que têm dinheiro por mexer: a taxa por receber do parceiro, o que entrou por confirmar, ou o que falta pagar ao parceiro.
                </p>
                {daVez.map(desenhar)}
              </section>
            )}
            {linhasDaVez.length === 0 && resolvidosG.linhas.length > 0 && (
              <p className="mt-4 text-xs text-slate-400">Nada à espera de si neste separador: os feitos estão todos resolvidos.</p>
            )}
            {resolvidosG.linhas.length > 0 && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setVerResolvidos(!verResolvidos)}
                  aria-expanded={abrirResolvidos}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:border-slate-500"
                >
                  <span>
                    {JA_RESOLVIDOS} · {contam(resolvidosG.linhas).length} · {euros(somaDe(contam(resolvidosG.linhas), separador))}
                    <span className="ml-1.5 font-normal text-slate-400">— só para consulta; a falta de comprovativo vê-se no filtro «Só sem comprovativo»</span>
                  </span>
                  <span className="text-slate-400">{abrirResolvidos ? "fechar" : "abrir"}</span>
                </button>
                {abrirResolvidos && desenhar(resolvidosG)}
              </div>
            )}
            {porFazerG && porFazerG.linhas.length > 0 && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => mudarVerPorFazer(!verPorFazer)}
                  aria-expanded={verPorFazer}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:border-slate-500"
                >
                  <span>
                    {AINDA_POR_FAZER} · {contam(porFazerG.linhas).length} · {euros(somaDe(contam(porFazerG.linhas), separador))}
                  </span>
                  <span className="text-slate-400">{verPorFazer ? "fechar" : "abrir"}</span>
                </button>
                {verPorFazer && desenhar(porFazerG)}
              </div>
            )}
          </>
        );
      })()}

      {actual.linhas.length > quantos && (
        <button
          onClick={() => setQuantos((n) => n + POR_PAGINA)}
          className="mt-3 w-full rounded-lg border border-slate-700 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500"
        >
          Mostrar mais ({actual.linhas.length - quantos})
        </button>
      )}

      {/*
        A GAVETA DE UM DOS ÚLTIMOS PAGAMENTOS — 26-10-2026 (d25). *«Esses
        pedidos que estão como pagos deveríamos poder abrir para ver do que se
        trata — ao clicar, deveria ter a opção de abrir o histórico.»* O mesmo
        trabalho da lista, aberto, com a conta e o histórico; só para ver
        quando está tudo fechado, com as acções de sempre quando não está.
      */}
      {gaveta && (
        <Gaveta titulo={`Pagamento do pedido #${gaveta.pedidoId}`} onFechar={onFecharGaveta}>
          <p className="text-xs text-slate-300">
            <span className={CORES[gaveta.estado] ?? "text-slate-400"}>{gaveta.estado}</span> ·{" "}
            {comoEntrouNaLista(gaveta.metodo)} · {euros(gaveta.valorPago ?? gaveta.valor)}
            {gaveta.entidade && gaveta.referencia ? ` · ${gaveta.entidade} / ${gaveta.referencia}` : ""}
            {quandoDoPagamento(gaveta) ? ` · ${quandoDoPagamento(gaveta)}` : ""}
          </p>
          {/* Anular uma referência do cliente por pagar — só o administrador geral (16-11-2026, d52). */}
          <AnularAReferencia
            pagamento={gaveta}
            onFeito={onMudou}
          />
          {trabalhoDaGaveta ? (
            <div className="mt-3">
              {faltaPagarAoProfissional(trabalhoDaGaveta) && (
                <p className="mb-2 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-1.5 text-[11px] text-cyan-100">
                  Ainda não está fechado: falta pagar {euros(trabalhoDaGaveta.profissionalRecebe)} a{" "}
                  {trabalhoDaGaveta.profissional}. Está no grupo «{FALTA_PAGAR_AO_PROFISSIONAL}», e o «Já
                  pagámos» está aqui em baixo.
                </p>
              )}
              <Linha
                t={trabalhoDaGaveta}
                ocupado={ocupado === trabalhoDaGaveta.negociacaoId}
                aberto
                naGaveta
                erro={erro}
                onAbrir={() => {}}
                onEntrou={(metodo, prova) =>
                  void agir(trabalhoDaGaveta, "/api/admin/pagamentos/recebido", corpoDoRecebido(metodo, prova), "gaveta")
                }
                onMudouOsRegistos={onMudou}
                onPaguei={() =>
                  void agir(trabalhoDaGaveta, "/api/admin/pagamentos/pago-ao-profissional", {}, "gaveta")
                }
                onCorrigir={(valor, motivo) =>
                  void agir(
                    trabalhoDaGaveta,
                    "/api/admin/negociacoes/valor",
                    { valor, motivo: motivo || undefined },
                    "gaveta",
                  )
                }
                onExcluir={(motivo) =>
                  void agir(trabalhoDaGaveta, "/api/admin/pagamentos/excluir", { motivo }, "gaveta")
                }
                onFactura={(semFactura, motivo) =>
                  void agir(
                    trabalhoDaGaveta,
                    "/api/admin/pagamentos/factura",
                    { semFactura, ...(semFactura ? { motivo } : {}) },
                    "gaveta",
                  )
                }
                onCorrigirPagamento={(c) => void agir(trabalhoDaGaveta, ROTA_DA_CORRECCAO, c, "gaveta")}
                marcado={false}
                onMarcar={() => {}}
                mexeNoDinheiro={mexeNoDinheiro}
                token={token}
              />
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <p className="text-[11px] leading-relaxed text-slate-400">
                Este pagamento não tem um trabalho fechado na lista dos Pagamentos — o trabalho pode ter
                sido cancelado, ou ser antigo. Fica o histórico do pedido.
              </p>
              <HistoricoDoTrabalho
                pedidoId={gaveta.pedidoId}
                negociacaoId={gaveta.negociacaoId}
                token={token}
                abertoDeInicio
              />
            </div>
          )}
        </Gaveta>
      )}
      </div>
    </div>
  );
}

/** Quando o dinheiro andou, ou quando a referência nasceu — em Lisboa. */
function quandoDoPagamento(p: Pagamento): string {
  const iso = p.pagoEm ?? p.criadoEm;
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : dataEHoraEmLisboa(d);
}

/**
 * A GAVETA — 26-10-2026 (d25). Por cima do ecrã, à direita no computador e
 * a ocupar o ecrã no telemóvel. Fecha com «Fechar», com Esc ou a tocar fora;
 * o foco entra no «Fechar», não sai da gaveta com o Tab, e volta à linha que
 * a abriu (quem a abre trata disso).
 */
function Gaveta({ titulo, onFechar, children }: { titulo: string; onFechar: () => void; children: ReactNode }) {
  const painel = useRef<HTMLDivElement>(null);
  const botaoFechar = useRef<HTMLButtonElement>(null);
  // O fecho muda de identidade a cada desenho; o efeito lê sempre o último.
  const fechar = useRef(onFechar);
  fechar.current = onFechar;

  useEffect(() => {
    botaoFechar.current?.focus();
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        fechar.current();
        return;
      }
      if (e.key !== "Tab" || !painel.current) return;
      const focaveis = Array.from(
        painel.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (focaveis.length === 0) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro.focus();
      }
    };
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = antes;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-black/60"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) fechar.current();
      }}
    >
      <div
        ref={painel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gaveta-do-pagamento"
        className="flex h-full w-full flex-col border-l border-slate-700 bg-[#0B1220] shadow-2xl sm:max-w-xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
          <h2 id="gaveta-do-pagamento" className="text-sm font-semibold text-white">
            {titulo}
          </h2>
          <button
            ref={botaoFechar}
            type="button"
            onClick={() => fechar.current()}
            className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Fechar
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
      </div>
    </div>
  );
}

/**
 * O HISTÓRICO DE UM TRABALHO — 26-10-2026 (d25). Quem marcou o quê e quando
 * no dinheiro, e o histórico do pedido (o mesmo da ficha), lidos só quando se
 * abre (`/api/admin/pagamentos/historico`). `versao` muda quando o dinheiro do
 * trabalho muda, e a leitura repete-se: o que se acabou de anotar aparece.
 */
function HistoricoDoTrabalho({
  pedidoId,
  negociacaoId,
  token,
  abertoDeInicio = false,
  versao = "",
}: {
  pedidoId: number;
  negociacaoId: number | null;
  token: string | null;
  abertoDeInicio?: boolean;
  versao?: string;
}) {
  const [aberto, setAberto] = useState(abertoDeInicio);
  const [dados, setDados] = useState<{
    marcas: MarcaDoDinheiro[];
    historico: EntradaDoHistorico[];
    registoLido: boolean;
  } | null>(null);
  const [aLer, setALer] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!aberto || !token) return;
    let vivo = true;
    setALer(true);
    setErro("");
    const q = `pedido=${pedidoId}${negociacaoId ? `&negociacao=${negociacaoId}` : ""}`;
    fetch(`/api/admin/pagamentos/historico?${q}`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!vivo) return;
        if (!r.ok) {
          setErro([d.error, d.detalhe].filter(Boolean).join(" — ") || "Não foi possível ler o histórico.");
          return;
        }
        setDados({
          marcas: Array.isArray(d.marcas) ? d.marcas : [],
          historico: Array.isArray(d.historico) ? d.historico : [],
          registoLido: d.registoLido !== false,
        });
      })
      .catch(() => {
        if (vivo) setErro("Erro de rede.");
      })
      .finally(() => {
        if (vivo) setALer(false);
      });
    return () => {
      vivo = false;
    };
  }, [aberto, token, pedidoId, negociacaoId, versao]);

  const quando = (iso: string | null) => {
    if (!iso) return "sem data";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "sem data" : dataEHoraEmLisboa(d);
  };

  return (
    <section className="mt-3 border-t border-slate-800 pt-3">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto}
        className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-300 hover:text-white"
      >
        <ChevronDown className={`h-3.5 w-3.5 transition ${aberto ? "rotate-180" : ""}`} aria-hidden="true" />
        Histórico do pedido
      </button>

      {aberto && (
        <div className="mt-2 space-y-3">
          {aLer && !dados && (
            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />A ler o histórico…
            </p>
          )}
          {erro && <p className="text-[11px] text-red-300">{erro}</p>}
          {dados && (
            <>
              <div>
                <p className="text-[11px] font-semibold text-slate-400">No dinheiro — quem marcou o quê e quando</p>
                {!dados.registoLido ? (
                  <p className="mt-1 text-[11px] text-amber-300">Não foi possível ler o registo do dinheiro.</p>
                ) : dados.marcas.length === 0 ? (
                  <p className="mt-1 text-[11px] text-slate-500">Nada registado no dinheiro deste trabalho.</p>
                ) : (
                  <ol className="mt-1 space-y-1">
                    {dados.marcas.map((m, i) => (
                      <li key={`${m.acontecimento}-${i}`} className="text-[11px] leading-relaxed text-slate-300">
                        <span className="tabular-nums text-slate-500">{quando(m.quando)}</span> ·{" "}
                        <span className="font-semibold text-slate-100">{m.quem}</span> — {m.oQue}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-400">
                  O pedido, do mais recente para trás · {dados.historico.length}
                </p>
                {dados.historico.length === 0 ? (
                  <p className="mt-1 text-[11px] text-slate-500">Sem histórico.</p>
                ) : (
                  <ol className="mt-1 max-h-80 space-y-1 overflow-y-auto pr-1">
                    {dados.historico.map((h, i) => (
                      <li
                        key={`${h.quando ?? "x"}-${i}`}
                        className={`border-l-2 pl-2 text-[11px] leading-relaxed ${
                          h.dinheiro ? "border-emerald-500/70 text-slate-200" : "border-slate-700 text-slate-400"
                        }`}
                      >
                        <span className="tabular-nums text-slate-500">{quando(h.quando)}</span>
                        {h.quem ? <span className="text-slate-300"> · {h.quem}</span> : null} — {h.mensagem}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * «EXCLUIR PARA SEMPRE» — d227 (CEO e dono, 05-12-2026). A pergunta antes de
 * excluir os marcados, na página e não num confirm do navegador: diz o que se
 * apaga (`excluirTrabalho` → `deleteSimulatorOrder`) e que não há volta. Não é
 * a purga da noite: é imediato. Esc ou «Não excluir» fecham sem fazer nada.
 */
function JanelaDeExcluir({
  pedidos,
  motivo,
  onMotivo,
  onCancelar,
  onExcluir,
}: {
  pedidos: number[];
  motivo: string;
  onMotivo: (m: string) => void;
  onCancelar: () => void;
  onExcluir: () => void;
}) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancelar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onCancelar]);
  const um = pedidos.length === 1;
  const pronto = motivo.trim().length >= 3;
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="excluir-para-sempre"
    >
      <div className="w-full max-w-lg rounded-2xl border-2 border-red-500 bg-red-950 p-6 shadow-2xl">
        <h2 id="excluir-para-sempre" className="text-lg font-extrabold text-red-100">
          Excluir {um ? "este pedido" : `estes ${pedidos.length} pedidos`} para sempre?
        </h2>
        <p className="mt-2 text-sm text-red-100">{pedidos.map((p) => `#${p}`).join(", ")}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-red-200">
          <li>
            Apaga da base {um ? "o pedido inteiro" : "cada pedido inteiro"}: as propostas de todos os parceiros, as
            fotografias e o evento na agenda. Fica só uma cópia no arquivo dos apagados.
          </li>
          <li>
            Nas contas de teste apaga também os pagamentos anotados à mão e os movimentos da carteira. Os do euPago
            ficam.
          </li>
          <li>Os de contas reais com dinheiro registado são recusados e ficam como estão.</li>
          <li>
            <strong className="text-red-100">Não há volta:</strong> a base não tem cópias automáticas.
          </li>
        </ul>
        <label className="mt-4 block text-xs font-semibold text-red-100">
          Motivo (obrigatório)
          <input
            value={motivo}
            onChange={(e) => onMotivo(e.target.value)}
            maxLength={120}
            placeholder="ex.: conta de teste"
            className="mt-1 w-full rounded border border-red-300/40 bg-red-950 px-2 py-1.5 text-sm font-normal text-white placeholder:text-red-300/50"
          />
        </label>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={onCancelar}
            className="rounded-lg border border-red-300/40 px-4 py-2 text-sm font-semibold text-red-100 transition hover:bg-red-900"
          >
            Não excluir
          </button>
          <button
            type="button"
            onClick={onExcluir}
            disabled={!pronto}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-500 disabled:opacity-40"
          >
            Excluir {um ? "1 pedido" : `${pedidos.length} pedidos`} para sempre
          </button>
        </div>
      </div>
    </div>
  );
}

/** Um botão da barra dos marcados: diz a quantos se aplica, e apaga-se a zero. */
function BotaoDoLote({
  rotulo,
  quantos,
  ajuda,
  ocupado,
  onClick,
  forte = false,
}: {
  rotulo: string;
  quantos: number;
  ajuda: string;
  ocupado: boolean;
  onClick: () => void;
  forte?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={ocupado || quantos === 0}
      title={quantos === 0 ? "Nenhum dos marcados tem isto por fazer." : ajuda}
      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40 ${
        forte
          ? "bg-emerald-700 text-white hover:bg-emerald-600"
          : "border border-amber-600/60 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
      }`}
    >
      {rotulo} · {quantos}
    </button>
  );
}

/**
 * Na gaveta o trabalho está sempre aberto, e o resumo deixa de ser um botão
 * que fecha — tira-lhe o que `linhaQueAbre` lhe deu (26-10-2026, d25).
 */
const RESUMO_PARADO = {
  role: undefined,
  tabIndex: undefined,
  "aria-label": undefined,
  onClick: undefined,
  onKeyDown: undefined,
};

/** As três formas de dizer o que aconteceu quando não foi pelo euPago. */
type ProvaDoRecebido = { ficheiro: File | null; contaDeDestino: string };

/** O corpo do «Já recebemos»: com a prova, vai num formulário (ver `agir`) — d66. */
function corpoDoRecebido(metodo: string, prova?: ProvaDoRecebido): Record<string, unknown> {
  return prova ? { metodo, ficheiro: prova.ficheiro, contaDeDestino: prova.contaDeDestino } : { metodo };
}

/** Este método pede a prova antes de gravar? (a conta numa transferência; o ficheiro em transferência e numerário) */
const pedeAProva = (metodo: string) => exigeComprovativoAoRegistar(metodo) || exigeContaDeDestino(metodo);

const A_MAO: Array<{ id: string; rotulo: string; ajuda: string }> = [
  { id: "transferencia", rotulo: "Transferência", ajuda: "Entrou na conta da CLYON" },
  { id: "numerario", rotulo: "Numerário", ajuda: "Entregue à CLYON em dinheiro" },
  {
    id: "ao_profissional",
    rotulo: "Pagou ao profissional",
    ajuda: "Em mão, no local. Não passou pela CLYON",
  },
];

function Linha({
  t,
  ocupado,
  aberto,
  erro,
  onAbrir,
  onEntrou,
  onMudouOsRegistos,
  onPaguei,
  onCorrigir,
  onExcluir,
  onFactura,
  onCorrigirPagamento,
  marcado,
  onMarcar,
  mexeNoDinheiro,
  cor = null,
  saiuDaqui = null,
  naGaveta = false,
  token = null,
}: {
  t: Trabalho;
  ocupado: boolean;
  aberto: boolean;
  erro: string;
  onAbrir: () => void;
  /** Aberto na gaveta dos últimos pagamentos: sempre aberto, o resumo não fecha (26-10-2026). */
  naGaveta?: boolean;
  /** Para ler o histórico do pedido ao abrir (26-10-2026, d25). */
  token?: string | null;
  /** Com a prova (d66): o comprovativo e a conta onde entrou, quando o método os pede. */
  onEntrou: (metodo: string, prova?: ProvaDoRecebido) => void;
  /** Um comprovativo junto a um registo (d66): relê a lista. */
  onMudouOsRegistos?: () => void;
  onPaguei: () => void;
  onCorrigir: (valor: number, motivo: string) => void;
  onExcluir: (motivo: string) => void;
  /** Com ou sem factura — 21-10-2026; sem factura, com o motivo escrito (25-10-2026, d19). */
  onFactura: (semFactura: boolean, motivo?: string) => void;
  /** Corrigir o pagamento registado: a fatura e o valor, com motivo — 04-11-2026 (d9). */
  onCorrigirPagamento: (c: CorreccaoDoPagamento) => void;
  marcado: boolean;
  onMarcar: (valor: boolean) => void;
  mexeNoDinheiro: boolean;
  /** A cor do profissional desta linha — ver `cores-dos-profissionais.ts`. */
  cor?: CorDoProfissional | null;
  /** O separador de onde saiu por uma resposta acabada de dar — 19-10-2026. */
  saiuDaqui?: string | null;
}) {
  const emMao = pagouAoProfissional(t);
  // «à CLYON» ou «ao profissional» em cada linha — 03-11-2026 (d3).
  const destino = destinoDoTrabalho(t);
  /*
   * TUDO FECHADO, SÓ PARA VER — 26-10-2026 (d25). As duas pontas do dinheiro
   * feitas e o trabalho confirmado: abre-se com a conta e o histórico, sem as
   * anotações, a factura, o corrigir nem o excluir. As contas de teste ficam
   * com tudo — excluí-las sem restrição é decisão do dono (01-10-2026).
   */
  const soLeitura = tudoFechado(t) && !t.contaDeTeste;
  const [comoEntrou, setComoEntrou] = useState(false);
  /*
   * O MÉTODO ESCOLHIDO À ESPERA DA PROVA — d66 (18-11-2026). Transferência e
   * numerário não gravam sem o comprovativo; a transferência, sem a conta.
   */
  const [aProvar, setAProvar] = useState<string | null>(null);
  const escolher = (metodo: string) => (pedeAProva(metodo) ? setAProvar(metodo) : onEntrou(metodo));
  const algumSemComprovativo = (t.registos ?? []).some((r) => r.semComprovativo);
  // «Sem factura» pede o motivo antes de gravar (25-10-2026, d19).
  const [aEscreverMotivo, setAEscreverMotivo] = useState(false);
  const [motivoSemFactura, setMotivoSemFactura] = useState("");
  useEffect(() => {
    if (!t.semFactura) return;
    setAEscreverMotivo(false);
    setMotivoSemFactura("");
  }, [t.semFactura]);

  return (
    <div
      className={`rounded-lg border bg-slate-900/60 p-3 ${
        marcado ? "border-red-700/60" : aberto ? "border-cyan-600/50" : "border-slate-800"
      } ${cor ? `border-l-4 ${cor.linha}` : ""}`}
    >
      {/*
        O RESUMO ABRE AO CLIQUE — 09-10-2026: o botão «Abrir» saiu (ver
        `linha-que-abre.ts`). A caixa de marcar e o telefone continuam a ser
        deles; o que se abre por baixo não fecha ao clique.
      */}
      <div
        {...linhaQueAbre(() => {
          setComoEntrou(false);
          onAbrir();
        }, `${aberto ? "Fechar" : "Abrir"} o pedido #${t.pedidoId}`)}
        {...(naGaveta ? RESUMO_PARADO : {})}
        aria-expanded={naGaveta ? undefined : aberto}
        className={
          naGaveta
            ? "-m-1 rounded-md p-1"
            : "-m-1 cursor-pointer rounded-md p-1 transition hover:bg-slate-800/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60"
        }
      >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {mexeNoDinheiro && !naGaveta && (
          <input
            type="checkbox"
            checked={marcado}
            onChange={(e) => onMarcar(e.target.checked)}
            aria-label={`Marcar o pedido #${t.pedidoId}`}
            className="h-3.5 w-3.5 self-center accent-red-500"
          />
          )}
          <span className="text-sm font-semibold text-white">#{t.pedidoId}</span>
          <span
            title={SECCOES[destino].dizEtiqueta}
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${COR_DA_SECCAO[destino].etiqueta}`}
          >
            {SECCOES[destino].etiqueta}
          </span>
          {t.contaDeTeste && (
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
              conta de teste
            </span>
          )}
          <span className="text-sm text-slate-200">{t.cliente ?? "—"}</span>
          {/* Abre o WhatsApp do cliente (21-10-2026) — era uma chamada. */}
          {t.telefoneDoCliente && (
            <TelefoneComWhatsApp telefone={t.telefoneDoCliente} className="font-mono text-xs tabular-nums text-cyan-400" />
          )}
          {t.cidade && <span className="text-xs text-slate-500">{t.cidade}</span>}
          {/*
            O SERVIÇO E O DIA do trabalho, para se reconhecer sem abrir: «#264
            Aurélio Valdeira» não diz se era a recolha de monos de terça ou o
            esvaziamento de sábado.
          */}
          {nomeDoServico(t.servico) && (
            <span className="text-xs text-slate-400">· {nomeDoServico(t.servico)}</span>
          )}
          <span className="text-xs text-slate-500">· trabalho {euros(t.valorAcordado)}</span>
          {/* De onde veio (d66): a origem de cada pagamento registado, e se falta a prova. */}
          {(t.registos ?? []).length > 0 && (
            <span className="text-xs text-slate-400">· {[...new Set((t.registos ?? []).map((r) => r.origem.rotulo))].join(", ")}</span>
          )}
          {algumSemComprovativo && <EtiquetaSemComprovativo />}
        </div>
        {/* Só o sinal de que abre — o clique é na linha toda. */}
        {!naGaveta && (
          <ChevronDown
            className={`mt-1 h-4 w-4 shrink-0 text-slate-500 transition ${aberto ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        )}
      </div>

      {/*
        AS DATAS À VISTA — 19-10-2026, *«coloque as datas visíveis: data de
        criação e de agendamento»*. Numa linha só delas, antes do dinheiro:
        quando o pedido entrou, o dia marcado (ou que não o há), e o dia em
        que foi dado por feito.
      */}
      <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
        <span className="text-slate-400">
          Criado <span className="font-semibold text-slate-100">{diaEHora(t.pedidoCriadoEm) || "—"}</span>
        </span>
        <span className="text-slate-400">
          Agendado{" "}
          {t.agendadoPara ? (
            <span className="font-semibold text-sky-200">{diaEHora(t.agendadoPara)}</span>
          ) : (
            <span className="text-slate-500">sem dia marcado</span>
          )}
        </span>
        {t.feitoEm && (
          <span className="text-slate-400">
            Feito <span className="font-semibold text-emerald-200">{diaEHora(t.feitoEm)}</span>
          </span>
        )}
      </p>

      {/*
        AS DUAS PONTAS, uma por linha e sempre na mesma ordem: primeiro o que
        entrou, depois o que saiu. É a ordem em que o dinheiro anda, e é a
        ordem em que a pergunta se faz.
      */}
      <p className="mt-1.5 text-xs text-slate-300">
        <span className="text-slate-500">Cliente:</span>{" "}
        {t.novoModelo ? (
          /*
            O MODELO DE 15-11 — d31. O cliente paga ao profissional
            diretamente; o que há a receber é a taxa dele, nunca o cliente.
          */
          <span className="text-slate-300">
            paga {euros(t.clientePaga)} diretamente ao profissional
            {t.dividaDoProfissional != null && (
              <span className={t.clientePagouEm ? "text-emerald-300" : "text-amber-300"}>
                {" · "}
                {t.clientePagouEm
                  ? `${TAXA_RECEBIDA_DO_PARCEIRO} ${euros(t.dividaDoProfissional)}`
                  : `${TAXA_POR_RECEBER_DO_PARCEIRO} ${euros(t.dividaDoProfissional)}`}
                {" (taxa + IVA)"}
              </span>
            )}
          </span>
        ) : emMao ? (
          <span className="text-slate-300">
            pagou {euros(t.clientePaga)} ao profissional, em mão
            {t.dividaDoProfissional != null && (
              /* E ele deve à CLYON o IVA e a comissão — 01-10-2026. */
              <span className={t.clientePagouEm ? "text-emerald-300" : "text-amber-300"}>
                {" · "}
                {t.clientePagouEm
                  ? `o profissional pagou-nos ${euros(t.dividaDoProfissional)} de IVA e taxa da plataforma`
                  : `o profissional deve-nos ${euros(t.dividaDoProfissional)} de IVA e taxa da plataforma`}
              </span>
            )}
            {t.dividaDoProfissional == null && t.taxaEmMao && (
              /*
                Registado «pago ao profissional»: a parte da CLYON (03-11-2026, d3).
                Cada caminho com o seu nome — «quitada no acerto», e não «cobrada»,
                quando não entrou dinheiro (04-11-2026, d9).
              */
              <span className={t.taxaEmMao.cobrada ? "text-emerald-300" : "text-amber-300"}>
                {" · "}
                {fraseDaParteDaClyon(t.taxaEmMao, euros)}
              </span>
            )}
          </span>
        ) : t.clientePagouEm ? (
          <span className="text-emerald-300">
            pagou {euros(t.clientePaga)} · {nomeDoRecebimento(t.comoEntrou)}
            {DIA(t.clientePagouEm) ? ` · ${DIA(t.clientePagouEm)}` : ""}
          </span>
        ) : t.declarado && metodoDoRecebimento(t.declarado.como) ? (
          /*
            DISSE QUE PAGOU, e falta ver. Lê-se na lista sem abrir nada: é a
            fila do que se vai conferir com o extracto do banco ao lado.
          */
          <span className="text-amber-300">
            {euros(t.clientePaga)} · disse que pagou por {nomeDeComoPagou(t.declarado.como)} —{" "}
            <strong className="font-semibold">confirmar</strong>
          </span>
        ) : (
          <span className="text-amber-300">por receber {euros(t.clientePaga)}</span>
        )}
      </p>

      <p className="mt-0.5 text-xs text-slate-300">
        <span className={cor ? `font-semibold ${cor.nome}` : "text-slate-500"}>{t.profissional}:</span>{" "}
        {t.novoModelo ? (
          <span className="text-slate-400">recebe do cliente diretamente — não há nada a transferir</span>
        ) : emMao ? (
          <span className="text-slate-400">recebeu em mão — não há nada a transferir</span>
        ) : t.pagoEm ? (
          <span className="text-emerald-300">
            pago {euros(t.profissionalRecebe)} · {DIA(t.pagoEm)}
          </span>
        ) : prontoAPagar(t) ? (
          <span className="text-cyan-300">a receber {euros(t.profissionalRecebe)}</span>
        ) : !t.clientePagouEm ? (
          <span className="text-slate-500">
            {euros(t.profissionalRecebe)} — à espera que o cliente pague
          </span>
        ) : (
          <span className="text-slate-500">
            {euros(t.profissionalRecebe)} — à espera da confirmação do cliente
          </span>
        )}
      </p>
      </div>

      {/*
        A CONTA DESTE PAGAMENTO, EM DEGRAUS — 15-10-2026. *«Seja didático: o
        valor que o cliente pagou, se pagou o IVA e quanto foi, a taxa usada e
        o valor dela, e quanto temos de pagar ao profissional.»* Ao abrir o
        trabalho, antes de anotar o que quer que seja.
      */}
      {saiuDaqui && (
        <p className="mt-2 rounded-md border border-emerald-700/40 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200">
          Anotado — já não é de «{saiuDaqui}». Fica aqui até mudar de separador, para responder ao resto.
        </p>
      )}
      {aberto && t.conta && (
        <div className="mt-3 border-t border-slate-800 pt-3 sm:max-w-xl">
          <ContaDoPagamento conta={t.conta} />
          {/* A taxa de um Trabalho CLYON abaixo do escalão, e porquê (25-10-2026, d18). */}
          {t.taxaAbaixo && (
            <p className="mt-2 text-[11px] leading-relaxed text-amber-300/90">
              Taxa de {Math.round(t.taxaAbaixo.taxa * 100)} %, abaixo do escalão ({Math.round(t.taxaAbaixo.doEscalao * 100)} %):{" "}
              {t.taxaAbaixo.motivo ? <span className="text-amber-100">«{t.taxaAbaixo.motivo}»</span> : "sem motivo registado."}
            </p>
          )}
          {/* Os comprovativos em PDF — 24-10-2026, ver `comprovativo-pdf.ts`. */}
          {(t.recebido || t.pagoEm) && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {t.recebido && <BotaoDoComprovativo negociacaoId={t.negociacaoId} pedidoId={t.pedidoId} para="cliente" />}
              {t.recebido && t.telefoneDoCliente && <BotaoEnviarComprovativo negociacaoId={t.negociacaoId} pedidoId={t.pedidoId} />}
              {t.pagoEm && <BotaoDoComprovativo negociacaoId={t.negociacaoId} pedidoId={t.pedidoId} para="profissional" />}
            </div>
          )}
        </div>
      )}
      {/* Pago sem factura, e porquê — os de antes da regra dizem que não têm (25-10-2026, d19). */}
      {aberto && t.pagouSemFactura && (
        <p className="mt-2 text-[11px] leading-relaxed text-amber-300/90 sm:max-w-xl">
          Sem fatura:{" "}
          {t.motivoSemFactura ? <span className="text-amber-100">«{t.motivoSemFactura}»</span> : "sem motivo registado."}
        </p>
      )}

      {/*
        CORRIGIR O PAGAMENTO REGISTADO — 04-11-2026 (d9, dono). A fatura e o
        valor de um pagamento registado à mão, com motivo, só o administrador;
        também num trabalho fechado, que é onde o erro se descobre.
      */}
      {aberto && mexeNoDinheiro && t.correccao && (
        <CorrigirOPagamento
          correccao={t.correccao}
          semFactura={Boolean(t.semFactura)}
          emMao={emMao}
          ocupado={ocupado}
          onGuardar={onCorrigirPagamento}
        />
      )}

      {/*
        O TRABALHO ABERTO: cada ponta anota-se por si — 25-09-2026.

        *«Tem trabalhos que já recebemos mas ainda não pagámos os pros, e tem
        pedidos que ainda não pagaram mas já pagámos os pros.»* As duas pontas
        não andam por ordem, e o ecrã não as obriga a andar: o cliente anota-se
        sem olhar ao profissional, e o profissional sem esperar pelo cliente.
      */}
      {aberto && soLeitura && (
        <div className="mt-3 space-y-1 border-t border-slate-800 pt-3 text-[11px] leading-relaxed">
          <p className="font-semibold text-emerald-300">
            {t.novoModelo
              ? `Tudo fechado — o cliente pagou diretamente a ${t.profissional}, e a taxa dele está paga.`
              : emMao
              ? `Tudo fechado — o cliente pagou a ${t.profissional} em mão${
                  t.dividaDoProfissional != null ? ", e a parte da CLYON está paga" : ""
                }.`
              : `Tudo fechado — o dinheiro do cliente entrou e ${t.profissional} já foi pago.`}
          </p>
          <p className="text-slate-400">
            Fica aqui para ver, sem nada por fazer. Corrigir o valor de um trabalho fechado faz-se na ficha
            da Agenda, que pede o motivo.
          </p>
        </div>
      )}
      {aberto && !mexeNoDinheiro && !soLeitura && (
        <p className="mt-3 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
          Registar o que entrou, o que se pagou ao profissional, corrigir o valor ou excluir é
          com o administrador.
        </p>
      )}
      {aberto && mexeNoDinheiro && !soLeitura && (
        <div className="mt-3 space-y-3 border-t border-slate-800 pt-3">
          {erro && <p className="text-[11px] text-red-300">{erro}</p>}

          {/*
            COM OU SEM FACTURA — 21-10-2026. *«A cliente pagou 510 total sem
            fatura.»* Sem factura as taxas da CLYON juntam-se (11 %) e saem do
            valor; daí em diante só muda o IVA — *«os 23 % não pertencem à
            CLYON»* (22-10-2026, `sem-factura.ts`). Escolhe-se antes de o
            pagamento do cliente entrar.
          */}
          {(t.podeMudarFactura || t.semFactura || t.porqueNaoMudaFactura) && (
            <section>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Fatura</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {[false, true].map((sem) => {
                  const escolhido = Boolean(t.semFactura) === sem;
                  return (
                    <button
                      key={String(sem)}
                      onClick={() => {
                        if (escolhido) return;
                        // Sem factura, primeiro o motivo (25-10-2026, d19); com factura, logo.
                        if (sem) setAEscreverMotivo(true);
                        else onFactura(false);
                      }}
                      disabled={ocupado || !t.podeMudarFactura}
                      aria-pressed={escolhido}
                      className={`rounded-md border px-2.5 py-1 text-xs font-semibold disabled:opacity-60 ${
                        escolhido
                          ? "border-amber-400 bg-amber-500/15 text-amber-100"
                          : "border-slate-600 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      {sem ? "Sem fatura" : "Com fatura"}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {t.novoModelo
                  ? /*
                     * d205 (CEO e dono, 03-12-2026): sem fatura, o cliente paga o valor
                     * do trabalho; a taxa da plataforma leva o IVA por dentro, que vai
                     * ao Estado. O parceiro recebe o mesmo; a fatura do trabalho é dele.
                     */
                    t.semFactura && t.conta?.semFatura
                    ? `${fraseDaContaSemFatura(t.conta)}. ${t.profissional} recebe o mesmo; a obrigação de faturar o trabalho continua a ser dele.`
                    : t.seSemFatura
                      ? `Sem fatura: ${fraseDaContaSemFatura(t.seSemFatura)}. ${t.profissional} recebe o mesmo (${euros(t.seSemFatura.profissional)}); o IVA da taxa sai do que fica à CLYON, e a obrigação de faturar o trabalho continua a ser dele.`
                      : null
                  : t.taxas.cliente === 0
                  ? // As taxas já estão juntas (ou é um Trabalho CLYON): só muda o IVA (22-10-2026).
                    t.semFactura
                    ? `Sem fatura: o cliente paga ${euros(t.conta ? t.conta.semIva : contaDoCliente(t.valorAcordado, t.taxas).semIva)}, sem IVA. Com fatura soma-se o IVA, que vai para o Estado — o profissional e a CLYON recebem o mesmo.`
                    : `Sem fatura, o cliente pagaria ${euros(t.conta ? t.conta.semIva : contaDoCliente(t.valorAcordado, t.taxas).semIva)}, sem o IVA — o profissional e a CLYON recebem o mesmo.`
                  : `Sem fatura, as taxas da CLYON juntam-se (${Math.round((t.taxas.cliente + t.taxas.profissional) * 1000) / 10} %) e saem do valor: o cliente pagaria ${euros(t.valorAcordado)}, sem IVA, e ${t.profissional} receberia ${euros(quantoOProfissionalRecebe(t.valorAcordado, taxasSemFactura(t.taxas)))}. Daí em diante, com ou sem fatura, só muda o IVA.`}
                {t.porqueNaoMudaFactura && <span className="text-amber-300"> {t.porqueNaoMudaFactura}</span>}
              </p>
              {/*
                SEM FACTURA, SÓ COM O MOTIVO ESCRITO — 25-10-2026 (d19). As
                regras não mudam; sem o motivo, não se grava.
              */}
              {aEscreverMotivo && !t.semFactura && t.podeMudarFactura && (
                <div className="mt-2 space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/[0.06] p-2.5">
                  <CampoDoMotivoSemFactura valor={motivoSemFactura} onMudar={setMotivoSemFactura} />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => {
                        const lido = lerMotivoSemFactura(motivoSemFactura);
                        // A caixa fecha-se quando a marca chegar; se a rota recusar, fica com o que se escreveu.
                        if (lido.ok) onFactura(true, lido.motivo);
                      }}
                      disabled={ocupado || !lerMotivoSemFactura(motivoSemFactura).ok}
                      className="rounded-md bg-amber-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                      Marcar sem fatura
                    </button>
                    <button
                      onClick={() => {
                        setAEscreverMotivo(false);
                        setMotivoSemFactura("");
                      }}
                      disabled={ocupado}
                      className="rounded-md border border-slate-600 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/*
            DE ONDE VEIO CADA PAGAMENTO, E A PROVA — d66 (18-11-2026). O euPago
            com a referência e o id dele; uma transferência com a conta onde
            entrou; os registos à mão com o comprovativo (ou a etiqueta «sem
            comprovativo», e o botão para o juntar).
          */}
          {(t.registos ?? []).length > 0 && (
            <section>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">De onde veio o dinheiro</p>
              <div className="mt-1">
                <ListaDosRegistos
                  registos={t.registos}
                  juntar={(r) => <JuntarComprovativo alvo={r.alvo} alvoId={r.alvoId} onJunto={onMudouOsRegistos} />}
                  conferir={mexeNoDinheiro ? (r) => <BotaoConferidoNoExtrato r={r} onFeito={() => onMudouOsRegistos?.()} /> : undefined}
                />
              </div>
            </section>
          )}

          <section>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              O cliente pagou-nos?
            </p>
            {aProvar && (
              <FormularioDaProva
                metodo={aProvar}
                rotulo={`${aProvar === "transferencia" ? "Transferência" : "Numerário"}: a prova, antes de gravar.`}
                ocupado={ocupado}
                obrigatorio={!mexeNoDinheiro}
                onGravar={(prova) => {
                  const m = aProvar;
                  setAProvar(null);
                  onEntrou(m, prova);
                }}
                onCancelar={() => setAProvar(null)}
              />
            )}
            {aProvar ? null : emMao && t.dividaDoProfissional != null ? (
              /*
                EM DINHEIRO COM IVA INCLUÍDO — 01-10-2026. O cliente pagou o
                preço inteiro ao profissional; quem nos paga é ele, o IVA e a
                comissão, pela referência gerada ao confirmar. Se pagar por
                outro caminho (transferência, numerário), regista-se aqui.
              */
              t.clientePagouEm ? (
                <p className="mt-1 text-[11px] text-emerald-300">
                  O profissional pagou-nos {euros(t.dividaDoProfissional)} de IVA e taxa da plataforma
                  {t.comoEntrou ? ` por ${nomeDoRecebimento(t.comoEntrou)}` : ""}
                  {DIA(t.clientePagouEm) ? `, a ${DIA(t.clientePagouEm)}` : ""}.
                </p>
              ) : !comoEntrou ? (
                <>
                  {t.novoModelo ? (
                    <p className="mt-1 text-[11px] text-slate-400">
                      O cliente paga {euros(t.clientePaga)} diretamente ao profissional — não passa pela CLYON.{" "}
                      {TAXA_POR_RECEBER_DO_PARCEIRO}: {euros(t.dividaDoProfissional)} (taxa da plataforma + IVA), pela
                      referência na carteira dele.
                    </p>
                  ) : (
                  <p className="mt-1 text-[11px] text-slate-400">
                    O cliente pagou {euros(t.clientePaga)} ao profissional, em mão.{" "}
                    {t.profissional} deve à CLYON {euros(t.dividaDoProfissional)} (IVA e taxa da plataforma) —
                    a referência gera-se ao confirmar o trabalho, ou no cartão dele em Negociações.
                  </p>
                  )}
                  <button
                    onClick={() => setComoEntrou(true)}
                    disabled={ocupado}
                    className="mt-1 rounded-lg border border-amber-600/60 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50"
                  >
                    Já recebemos {euros(t.dividaDoProfissional)} dele
                  </button>
                </>
              ) : (
                <div className="mt-1 rounded-lg border border-amber-500/30 bg-amber-950/20 p-2.5">
                  <p className="text-[11px] leading-relaxed text-amber-200/90">
                    Como é que entraram os {euros(t.dividaDoProfissional)}? Só se regista o que já
                    aconteceu.
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {A_MAO.filter((m) => m.id !== "ao_profissional").map((m) => (
                      <button
                        key={m.id}
                        onClick={() => escolher(m.id)}
                        disabled={ocupado}
                        title={m.ajuda}
                        className="rounded border border-slate-600 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-500 hover:text-amber-200 disabled:opacity-50"
                      >
                        {m.rotulo}
                      </button>
                    ))}
                  </div>
                </div>
              )
            ) : emMao ? (
              <p className="mt-1 text-[11px] text-slate-400">
                Pago em mão ao profissional — não passa pela CLYON.
              </p>
            ) : t.clientePagouEm ? (
              <p className="mt-1 text-[11px] text-emerald-300">
                Sim — {euros(t.clientePaga)} por {nomeDoRecebimento(t.comoEntrou)}
                {DIA(t.clientePagouEm) ? `, a ${DIA(t.clientePagouEm)}` : ""}.
              </p>
            ) : t.declarado && metodoDoRecebimento(t.declarado.como) && !comoEntrou ? (
              /*
                A DECLARAÇÃO À FRENTE — 29-09-2026.

                Quem deu o trabalho por feito já disse para que foi o pagamento e
                como o cliente pagou. Aqui só falta a parte que se vê no banco:
                entrou, ou não. Um toque grava-o com o método declarado e o
                valor certo — com ou sem IVA, conforme a resposta.

                Se entrou de outra forma, escolhe-se à mão, como antes.
              */
              <div className="mt-1 rounded-lg border border-amber-500/30 bg-amber-950/20 p-2.5">
                <p className="text-[11px] leading-relaxed text-amber-200/90">
                  Declarado ao dar o trabalho por feito
                  {t.declarado.por ? `, por ${t.declarado.por}` : ""}
                  {DIA(t.declarado.em) ? `, a ${DIA(t.declarado.em)}` : ""}:
                </p>
                <p className="mt-0.5 text-xs font-semibold text-amber-100">
                  {fraseDaDeclaracao(t.declarado.paraQue, t.declarado.como, t.clientePaga)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      const metodo = metodoDoRecebimento(t.declarado?.como ?? null);
                      if (
                        metodo &&
                        window.confirm(
                          `Confirmar que entraram ${euros(t.clientePaga)} do pedido #${t.pedidoId}?\n\n` +
                            "Veja PRIMEIRO na conta. Isto desbloqueia o dinheiro do profissional.",
                        )
                      )
                        escolher(metodo);
                    }}
                    disabled={ocupado}
                    className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
                  >
                    Confirmar que entrou
                  </button>
                  <button
                    onClick={() => setComoEntrou(true)}
                    disabled={ocupado}
                    className="text-[11px] text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline disabled:opacity-50"
                  >
                    Entrou de outra forma
                  </button>
                </div>
              </div>
            ) : !comoEntrou ? (
              /*
                ⚠️ Isto DESBLOQUEIA DINHEIRO: um registo aqui move o trabalho de
                «por cobrar» para «disponível» na carteira do profissional. Por
                isso é um segundo clique, e cada opção diz o que quer dizer.
              */
              <>
                {t.declarado && t.declarado.como === "ainda_nao" && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    Ao dar o trabalho por feito
                    {t.declarado.por ? `, por ${t.declarado.por}` : ""}
                    {DIA(t.declarado.em) ? `, a ${DIA(t.declarado.em)}` : ""}:{" "}
                    {fraseDaDeclaracao(t.declarado.paraQue, t.declarado.como, t.clientePaga)}
                  </p>
                )}
                <button
                  onClick={() => setComoEntrou(true)}
                  disabled={ocupado}
                  className="mt-1 rounded-lg border border-amber-600/60 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50"
                >
                  Já recebemos {euros(t.clientePaga)}
                </button>
              </>
            ) : (
              <div className="mt-1 rounded-lg border border-amber-500/30 bg-amber-950/20 p-2.5">
                <p className="text-[11px] leading-relaxed text-amber-200/90">
                  Como é que entraram os {euros(t.clientePaga)}? Isto desbloqueia o dinheiro do
                  profissional — só se regista o que já aconteceu.
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {A_MAO.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => escolher(m.id)}
                      disabled={ocupado}
                      title={m.ajuda}
                      className="rounded border border-slate-600 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-500 hover:text-amber-200 disabled:opacity-50"
                    >
                      {m.rotulo}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Já pagámos a {t.profissional}?
            </p>
            {emMao ? (
              <p className="mt-1 text-[11px] text-slate-400">
                Recebeu do cliente, em mão — não há nada a transferir.
              </p>
            ) : t.pagoEm ? (
              <p className="mt-1 text-[11px] text-emerald-300">
                Sim — {euros(t.profissionalRecebe)} a {DIA(t.pagoEm)}.
              </p>
            ) : (
              <>
                {!prontoAPagar(t) && (
                  <p className="mt-1 text-[11px] text-amber-300">
                    {t.clientePagouEm
                      ? "O cliente ainda não confirmou o trabalho."
                      : "O cliente ainda não pagou."}{" "}
                    Marque só se a transferência já saiu — fica no histórico como adiantado.
                  </p>
                )}
                <button
                  onClick={() => {
                    if (
                      window.confirm(
                        `Marcar como pago a ${t.profissional}?\n\n` +
                          `${euros(t.profissionalRecebe)} pelo pedido #${t.pedidoId}.\n\n` +
                          "Faça a transferência PRIMEIRO no banco. Isto só regista que ela saiu.",
                      )
                    )
                      onPaguei();
                  }}
                  disabled={ocupado}
                  className="mt-1 flex items-center gap-1.5 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  {ocupado && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                  Já pagámos {euros(t.profissionalRecebe)}
                </button>
              </>
            )}
          </section>

          {/* O cliente paga à CLYON (d82): só o administrador, num Trabalho CLYON do modelo de 15-11 — ou já passado. */}
          {mexeNoDinheiro && t.trabalhoClyon && (t.novoModelo || t.clientePagaAClyon) && (
            <section>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Quem recebe do cliente</p>
              {/* d6 (22/11): no valor único, a parte da CLYON acima de metade do que o parceiro recebe do cliente — propor o caminho d82. */}
              {avisoDaReserva(t.conta) && (
                <p className="mt-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                  {avisoDaReserva(t.conta)?.texto}
                </p>
              )}
              <ClientePagaAClyon
                pedidoId={t.pedidoId}
                negociacaoId={t.negociacaoId}
                servico={t.servico}
                novoModelo={t.novoModelo === true}
                passagem={t.clientePagaAClyon ?? null}
                onMudou={onMudouOsRegistos}
              />
            </section>
          )}

          <section>
            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              <Pencil className="h-3 w-3" aria-hidden="true" />
              {isMudancaType(t.servico) ? "Folha final" : "Corrigir o valor"}
            </p>
            {/* Numa mudança, a folha final (d38 v2): horas, deslocação e material, com a conta antes de gravar. */}
            {isMudancaType(t.servico) ? (
              <FolhaFinalDaMudanca pedidoId={t.pedidoId} negociacaoId={t.negociacaoId} />
            ) : (
              <CorrigirValor t={t} ocupado={ocupado} onGravar={onCorrigir} />
            )}
          </section>

          <section>
            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Excluir trabalho
            </p>
            <ExcluirTrabalho t={t} ocupado={ocupado} onExcluir={onExcluir} />
          </section>
        </div>
      )}

      {/*
        O HISTÓRICO — 26-10-2026 (d25): quem marcou o quê e quando, e o do
        pedido. Num trabalho por fechar abre-se a pedido; fechado (ou na
        gaveta), vem já aberto — é para isso que se abre.
      */}
      {aberto && (
        <HistoricoDoTrabalho
          pedidoId={t.pedidoId}
          negociacaoId={t.negociacaoId}
          token={token}
          abertoDeInicio={naGaveta || soLeitura}
          versao={[t.clientePagouEm, t.pagoEm, t.confirmadoEm, t.valorAcordado, t.semFactura].join("|")}
        />
      )}
    </div>
  );
}

/**
 * CORRIGIR O VALOR FINAL, sem sair deste ecrã — 25-09-2026.
 *
 * Escreve-se o valor do TRABALHO, sem taxas, e a conta refaz-se à frente de
 * quem escreve: o que o cliente paga e o que o profissional recebe. É a mesma
 * rota das Carteiras e da Agenda, e é ela que decide — o que aqui se mostra é
 * só a pré-visualização, com as taxas desta negociação.
 *
 * Um trabalho já pago ao profissional pede motivo: depois da transferência o
 * número é um facto contabilístico, e muda-se, mas não em silêncio.
 */
function CorrigirValor({
  t,
  ocupado,
  onGravar,
}: {
  t: Trabalho;
  ocupado: boolean;
  onGravar: (valor: number, motivo: string) => void;
}) {
  const [texto, setTexto] = useState(t.valorAcordado.toFixed(2).replace(".", ","));
  const [motivo, setMotivo] = useState("");

  const valor = Number(texto.replace(/\s/g, "").replace(",", "."));
  const valido = Number.isFinite(valor) && valor > 0;
  // Gravar o mesmo valor serve para acertar um Trabalho CLYON que ficou para trás.
  const igual = valido && Math.abs(valor - t.valorAcordado) < 0.005 && !t.valorDesalinhado;
  const faltaMotivo = Boolean(t.pagoEm) && !motivo.trim();
  const emMao = pagouAoProfissional(t);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valido && !igual && !faltaMotivo) onGravar(Math.round(valor * 100) / 100, motivo.trim());
      }}
      className="mt-2 space-y-2 rounded-lg border border-slate-700 bg-slate-950/60 p-2.5"
    >
      <label className="block text-[11px] text-slate-400">
        Valor do trabalho, sem taxas (era {euros(t.valorAcordado)})
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          inputMode="decimal"
          className="mt-1 block w-36 rounded border border-slate-600 bg-slate-950 px-2 py-1 text-sm tabular-nums text-white"
        />
      </label>

      {valido && (
        <p className="text-[11px] text-slate-300">
          O cliente passa a pagar{" "}
          <strong className="text-white">
            {euros(t.semFactura ? contaDoCliente(valor, t.taxas).semIva : contaDoCliente(valor, t.taxas).total)}
          </strong>{" "}
          (era {euros(t.clientePaga)}) · {t.profissional} passa a receber{" "}
          <strong className="text-white">{euros(quantoOProfissionalRecebe(valor, t.taxas))}</strong>{" "}
          (era {euros(t.profissionalRecebe)})
        </p>
      )}

      {t.valorDesalinhado && (
        <p className="text-[11px] text-amber-300">
          A conta acima ainda usa o preço antigo deste Trabalho CLYON. Grave{" "}
          {euros(t.valorAcordado)} para a acertar.
        </p>
      )}

      {!emMao && t.clientePagouEm && (
        <p className="text-[11px] text-amber-300">
          O cliente já pagou {euros(t.clientePaga)}. Isto não mexe no que entrou — uma diferença
          acerta-se com ele à parte.
        </p>
      )}

      <label className="block text-[11px] text-slate-400">
        Motivo {t.pagoEm ? "(obrigatório — o profissional já foi pago)" : "(opcional, fica no histórico)"}
        <input
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          maxLength={300}
          placeholder="ex.: orçamento fechado no local"
          className="mt-1 block w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white placeholder:text-slate-600"
        />
      </label>

      <button
        type="submit"
        disabled={ocupado || !valido || igual || faltaMotivo}
        className="flex items-center gap-1.5 rounded-lg bg-acao px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-acao-hover disabled:opacity-40"
      >
        {ocupado && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
        Gravar {valido ? euros(Math.round(valor * 100) / 100) : ""}
      </button>
    </form>
  );
}

/**
 * EXCLUIR, PARA O QUE NUNCA FOI A SÉRIO — 01-10-2026.
 *
 * *«Esse trabalho 200 foi um teste, quero excluir.»*
 *
 * Apaga o pedido e o trabalho, pelo mesmo caminho do «Apagar pedido»: cópia no
 * arquivo dos apagados, retrato no registo. A diferença é que este deixa passar
 * um trabalho fechado e por confirmar — e é por isso que a regra é o dinheiro.
 * Onde já entrou ou saiu dinheiro, o botão nem aparece, e a rota recusa na
 * mesma (inclusive uma referência do euPago por pagar, que daqui não se vê).
 *
 * Fechado por omissão, e com motivo obrigatório: é o único botão deste ecrã
 * que não se desfaz.
 */
function ExcluirTrabalho({
  t,
  ocupado,
  onExcluir,
}: {
  t: Trabalho;
  ocupado: boolean;
  onExcluir: (motivo: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");

  // Uma conta de teste sai sempre: o dinheiro dela é a fingir (01-10-2026).
  if (!t.contaDeTeste && (t.clientePagouEm || t.pagoEm || pagouAoProfissional(t))) {
    return (
      <p className="mt-1 text-[11px] text-slate-500">
        Não se exclui: neste trabalho já entrou ou saiu dinheiro. Um trabalho a sério que correu
        mal cancela-se nas Negociações.
      </p>
    );
  }

  if (!aberto) {
    return (
      <>
        {t.contaDeTeste && (
          <p className="mt-1 text-[11px] text-amber-300/90">
            Conta de teste: sai mesmo com dinheiro registado, e leva com ela as linhas da carteira e
            os recebimentos anotados à mão.
          </p>
        )}
        <button
          onClick={() => setAberto(true)}
          disabled={ocupado}
          className="mt-1 rounded-lg border border-red-700/60 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-950/40 disabled:opacity-50"
        >
          Excluir este trabalho…
        </button>
      </>
    );
  }

  const pronto = motivo.trim().length >= 3;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!pronto) return;
        if (
          window.confirm(
            `Excluir o pedido #${t.pedidoId} e o trabalho com ${t.profissional} (${euros(t.valorAcordado)})?\n\n` +
              "Não se desfaz: sai da base e fica só no arquivo dos apagados.",
          )
        )
          onExcluir(motivo.trim());
      }}
      className="mt-2 space-y-2 rounded-lg border border-red-800/60 bg-red-950/20 p-2.5"
    >
      <p className="text-[11px] leading-relaxed text-red-200/90">
        Apaga o pedido #{t.pedidoId} e o trabalho com {t.profissional}. Fica uma cópia no arquivo
        dos apagados (Configs → Retenção), e {t.profissional} vê no histórico que o pedido foi
        apagado. É para testes e enganos — um trabalho a sério que correu mal cancela-se nas
        Negociações.
      </p>

      <label className="block text-[11px] text-slate-400">
        Motivo (obrigatório — fica no arquivo e no histórico)
        <input
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          maxLength={120}
          placeholder="ex.: era um pedido de teste"
          className="mt-1 block w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white placeholder:text-slate-600"
        />
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={ocupado || !pronto}
          className="flex items-center gap-1.5 rounded-lg bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-40"
        >
          {ocupado && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
          Excluir #{t.pedidoId}
        </button>
        <button
          type="button"
          onClick={() => {
            setAberto(false);
            setMotivo("");
          }}
          className="text-[11px] text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
        >
          Não excluir
        </button>
      </div>
    </form>
  );
}

/**
 * UMA LINHA DE «POR APLICAR», COM O «DISPENSAR» — 19-11-2026 (d72). Só o
 * administrador vê o botão (a rota também só o deixa a ele). O motivo é
 * obrigatório e fica na nota do aviso, no histórico do pedido e no registo; o
 * aviso não se apaga.
 */
function LinhaDoAviso({
  a,
  token,
  podeDispensar,
  onDispensado,
}: {
  a: Aviso;
  token: string | null;
  podeDispensar: boolean;
  onDispensado: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const pronto = motivo.trim().length >= 3 && motivo.trim().length <= 200;

  async function dispensar() {
    if (!pronto || !token) return;
    setOcupado(true);
    setErro("");
    try {
      const r = await fetch("/api/admin/pagamentos/dispensar-aviso", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ avisoId: a.id, motivo: motivo.trim() }),
      });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) {
        setErro(d.error || "Não foi possível dispensar.");
        return;
      }
      setAberto(false);
      setMotivo("");
      onDispensado();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div>
      <p>
        <strong className="text-white">{a.estado}</strong> · trid {a.trid} · {euros(a.valor)}
        {a.pagamentoId ? ` · pagamento #${a.pagamentoId}` : ""}
        {a.nota ? ` — ${a.nota}` : ""}
        {podeDispensar && !aberto && (
          <>
            {" "}
            <button
              type="button"
              onClick={() => setAberto(true)}
              className="ml-1 rounded border border-slate-600 px-1.5 py-0.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
            >
              Dispensar
            </button>
          </>
        )}
      </p>
      {podeDispensar && aberto && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void dispensar();
          }}
          className="mt-1 space-y-1.5 rounded-lg border border-slate-700 bg-slate-950/60 p-2"
        >
          <label className="block text-[11px] text-slate-400">
            Motivo (obrigatório, até 200 caracteres — fica no aviso e no registo; o aviso não se apaga)
            <input
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={200}
              placeholder="ex.: referência de teste que expirou sem pagamento"
              className="mt-1 block w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-white placeholder:text-slate-600"
            />
          </label>
          {erro && <p className="text-[11px] text-red-300">{erro}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={ocupado || !pronto}
              className="flex items-center gap-1.5 rounded-lg bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-900 hover:bg-white disabled:opacity-40"
            >
              {ocupado && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
              Dispensar este aviso
            </button>
            <button
              type="button"
              onClick={() => {
                setAberto(false);
                setMotivo("");
                setErro("");
              }}
              className="text-[11px] text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
            >
              Não dispensar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

const CORES: Record<string, string> = {
  pago: "text-emerald-300",
  pendente: "text-amber-300",
  falhado: "text-red-300",
  expirado: "text-slate-400",
  cancelado: "text-slate-400",
  substituido: "text-slate-400",
  reembolsado: "text-cyan-300",
};

type Prova = {
  ok: boolean;
  temSegredoDoWebhook?: boolean;
  ambiente?: string;
  base?: string;
  entidade?: string | null;
  referencia?: string | null;
  codigo?: string | null;
  porque?: string;
  pista?: string | null;
};

export default function AdminPagamentosPanel({ novosRecebidos = 0 }: { novosRecebidos?: number } = {}) {
  const { token, ready } = useAdminAuth();
  // «Só ver» para o assistente — 03-10-2026. Ver `useMexeNoDinheiro`.
  const mexeNoDinheiro = useMexeNoDinheiro();
  // Os pagos em mão que a carteira contava em «Por receber» — só o administrador (01-11-2026).
  const eAdministrador = useEAdministrador();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [erro, setErro] = useState("");
  const [aCarregar, setACarregar] = useState(false);
  const [prova, setProva] = useState<Prova | null>(null);
  const [aProvar, setAProvar] = useState(false);
  /*
   * UM DOS ÚLTIMOS PAGAMENTOS, ABERTO NA GAVETA — 26-10-2026 (d25). Ao fechar,
   * o foco volta à linha que a abriu (teclado).
   */
  const [gaveta, setGaveta] = useState<Pagamento | null>(null);
  // Os últimos pagamentos, à CLYON ou aos profissionais — «À CLYON» por omissão (03-11-2026, d3).
  const [verUltimos, setVerUltimos] = useState<Destino>("clyon");
  const voltarA = useRef<HTMLElement | null>(null);
  const abrirGaveta = (p: Pagamento, linha: HTMLElement | null) => {
    voltarA.current = linha;
    setGaveta(p);
  };
  const fecharGaveta = useCallback(() => {
    setGaveta(null);
    const linha = voltarA.current;
    if (linha) window.setTimeout(() => linha.focus(), 0);
  }, []);

  // O ciclo partilhado não pode acender o estado de carregamento: o ecrã
  // piscava de vinte em vinte segundos enquanto alguém lê uma linha.
  const carregar = useCallback(
    async (silencioso = false) => {
      if (!token) return;
      if (!silencioso) setACarregar(true);
      try {
        const r = await fetch("/api/admin/pagamentos", {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        const d = await r.json();
        if (!r.ok) {
          // O detalhe vem junto, e é ele que diz por onde começar. Ver a nota
          // na rota: isto é backoffice, não um ecrã de cliente.
          setErro([d.error, d.detalhe].filter(Boolean).join(" — ") || "Não foi possível ler.");
          return;
        }
        setEstado(d);
        setErro("");
      } catch {
        if (!silencioso) setErro("Erro de rede.");
      } finally {
        setACarregar(false);
      }
    },
    [token],
  );

  useEffect(() => {
    if (ready) void carregar();
  }, [ready, carregar]);

  useAutoRefresh(() => carregar(true), { enabled: ready && Boolean(token) });

  /**
   * A prova de ligação: pede uma referência de 1 € que ninguém paga.
   *
   * Não cobra a ninguém e não escreve nada — serve só para responder à única
   * pergunta que não se consegue responder olhando: **a chave serve?**
   */
  async function provar() {
    setAProvar(true);
    setProva(null);
    try {
      const r = await fetch("/api/admin/pagamentos/testar", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      setProva((await r.json()) as Prova);
    } catch {
      setProva({ ok: false, porque: "Erro de rede." });
    } finally {
      setAProvar(false);
    }
  }

  if (!estado && (aCarregar || !erro)) {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />A ler os pagamentos…
      </p>
    );
  }
  if (erro && !estado) return <p className="text-sm text-red-300">{erro}</p>;
  if (!estado) return null;

  const { ligacao, resumo } = estado;
  const alarme = resumo.avisosPorAplicar > 0;

  /*
   * A PÁGINA POR ORDEM DE USO — 02-11-2026 (dono): primeiro o que precisa de
   * acção (avisos por aplicar, falhas e recusas da porta, transferências à
   * espera, o que há para conferir, faturas), depois «Trabalho a trabalho», e
   * a ligação ao euPago no fim, numa linha, com os detalhes a abrir.
   */
  const w = estado.webhook;
  const portaComProblema = Boolean(w && ((w.falhas24h ?? 0) > 0 || w.recusas24h > 0));
  const transferencias = estado.transferenciasAEspera ?? [];
  const ultimosDaVez = ultimosDe(estado.ultimos, verUltimos, 25);
  return (
    <div className="space-y-4">
      {/* ── O que precisa de acção ─────────────────────────────────────── */}
      {alarme ? (
        <div className="rounded-xl border border-red-500/40 bg-red-500/[0.08] p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-white">
            <AlertTriangle className="h-4 w-4 text-red-400" aria-hidden="true" />
            {resumo.avisosPorAplicar} aviso(s) do euPago por aplicar
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            Cada um é dinheiro que se moveu do lado deles e não se moveu do nosso. Não se resolvem
            sozinhos. O contrato dá dois dias úteis para comunicar uma operação não autorizada.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-white">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Tudo o que o euPago disse está aplicado
          </p>
        </div>
      )}

      {estado.avisos.length > 0 && (
        <div className="rounded-xl border border-red-500/30 bg-slate-950/40 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-red-300">
            Por aplicar
          </p>
          <div className="space-y-1 text-xs text-slate-300">
            {estado.avisos.map((a) => (
              <LinhaDoAviso
                key={a.id}
                a={a}
                token={token}
                podeDispensar={eAdministrador}
                onDispensado={() => void carregar(true)}
              />
            ))}
          </div>
        </div>
      )}

      {portaComProblema && w && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/[0.06] p-4 text-xs">
          <PortaDosAvisos w={w} />
        </div>
      )}

      {transferencias.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/[0.06] p-4">
          <p className="text-sm font-bold text-white">Transferências à espera · {transferencias.length}</p>
          <p className="mt-1 text-[11px] text-slate-300">
            O cliente escolheu pagar por transferência. Quando entrar no extracto (descritivo «Pedido #…»), abra o
            trabalho e carregue em «Recebido» → transferência: o cliente e o parceiro são avisados.
          </p>
          <div className="-mx-2 mt-2 space-y-0.5 text-xs text-slate-300">
            {transferencias.map((p) => (
              <div
                key={p.id}
                {...linhaQueAbre(() => abrirGaveta(p, document.activeElement as HTMLElement | null), `Abrir o pedido #${p.pedidoId}`)}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 transition hover:bg-slate-800/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60"
              >
                <span>
                  pedido #{p.pedidoId} · {euros(p.valor)} com IVA{DIA(p.criadoEm) ? ` · escolhida a ${DIA(p.criadoEm)}` : ""}
                </span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
              </div>
            ))}
          </div>
        </div>
      )}

      {eAdministrador && <PagosEmMaoAfectados token={token} />}

      {/* d76 (20-11-2026): os pagos dos dois lados que ficaram por realizar — só o admin. */}
      {eAdministrador && <PagosDosDoisLados token={token} />}

      <FaturasPorEmitir
        faturas={estado.faturasPorEmitir ?? []}
        podeMarcar={mexeNoDinheiro}
        token={token}
        depois={() => void carregar(true)}
      />

      {/* ── Trabalho a trabalho ──────────────────────────────────────────── */}
      <GestorDoDinheiro
        trabalhos={estado.trabalhos ?? []}
        token={token}
        onMudou={() => void carregar(true)}
        mexeNoDinheiro={mexeNoDinheiro}
        novosRecebidos={novosRecebidos}
        gaveta={gaveta}
        onFecharGaveta={fecharGaveta}
        registo={resumo.porDestino ?? null}
      />

      {/* d167 (30-11-2026): os pagamentos na carteira — «1 pagamento de 40,00 € · 4 trabalhos». */}
      <PagamentosNaCarteira token={token} />

      {/*
        OS ÚLTIMOS PAGAMENTOS ABREM-SE — 26-10-2026 (d25). *«Esses pedidos que
        estão como pagos deveríamos poder abrir para ver do que se trata.»*
        Cada linha abre o trabalho na gaveta, com a conta e o histórico; e diz
        se o trabalho já está fechado ou se falta pagar ao profissional.

        À CLYON OU AOS PROFISSIONAIS — 03-11-2026 (d3): duas listas, uma de
        cada vez, «À CLYON» por omissão. Cada pagamento vai para a sua pela
        regra de `a-quem-foi-o-dinheiro.ts`.
      */}
      {estado.ultimos.length > 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Últimos pagamentos</p>
            <div
              role="tablist"
              aria-label="A quem foi o pagamento"
              className="flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 p-0.5"
            >
              {(["clyon", "profissional"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  aria-selected={verUltimos === d}
                  onClick={() => setVerUltimos(d)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    verUltimos === d ? `bg-slate-700 ${COR_DA_SECCAO[d].titulo}` : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {SECCOES[d].seletor}
                </button>
              ))}
            </div>
          </div>
          <p className="mb-2 mt-1 text-[11px] text-slate-500">
            {SECCOES[verUltimos].ultimos} Carregue numa linha para abrir o trabalho e o histórico.
          </p>
          {ultimosDaVez.length === 0 && <p className="text-xs text-slate-500">Nada registado aqui.</p>}
          <div className="-mx-2 space-y-0.5 text-xs text-slate-300">
            {porNumeroDoPedido(ultimosDaVez).map((p) => {
              const t = p.estado === "pago" ? (estado.trabalhos ?? []).find((x) => x.negociacaoId === p.negociacaoId) : undefined;
              return (
                <div
                  key={p.id}
                  {...linhaQueAbre(() => abrirGaveta(p, document.activeElement as HTMLElement | null), `Abrir o pagamento do pedido #${p.pedidoId}`)}
                  className="flex cursor-pointer items-start justify-between gap-2 rounded-md px-2 py-1.5 transition hover:bg-slate-800/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60"
                >
                  <p>
                    <span className={CORES[p.estado] ?? "text-slate-400"}>{p.estado}</span> · pedido #
                    {p.pedidoId} · {comoEntrouNaLista(p.metodo)} · {euros(p.valorPago ?? p.valor)}
                    {p.origem?.detalhe
                      ? ` · ${p.origem.detalhe}`
                      : p.entidade && p.referencia
                        ? ` · ${p.entidade} / ${p.referencia}`
                        : ""}
                    {DIA(p.pagoEm ?? p.criadoEm) ? ` · ${DIA(p.pagoEm ?? p.criadoEm)}` : ""}
                    {p.agrupadoId ? ` · do pagamento na carteira n.º ${p.agrupadoId}` : ""}
                    {(() => {
                      const r = t ? (t.registos ?? []).find((x) => x.alvo === "pagamento" && x.alvoId === p.id && x.semComprovativo) : undefined;
                      return r ? (
                        <span className="ml-1.5"><EtiquetaSemComprovativo nota={r.semComprovativoNota} /></span>
                      ) : null;
                    })()}
                    {t && faltaPagarAoProfissional(t) && (
                      <span className="ml-1.5 whitespace-nowrap font-semibold text-cyan-200">· falta pagar ao profissional</span>
                    )}
                    {t && tudoFechado(t) && <span className="ml-1.5 whitespace-nowrap text-slate-500">· fechado</span>}
                  </p>
                  <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── A ligação ao euPago, no fim e numa linha ───────────────────────── */}
      <details className="rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-3">
        <summary className="cursor-pointer list-none text-xs text-slate-300">
          <span className="font-semibold uppercase tracking-wide text-slate-400">Ligação ao euPago</span>
          {" · "}
          {!ligacao.configurado ? (
            <span className="text-amber-300">por configurar</span>
          ) : (
            <>
              <span className={ligacao.ambiente === "producao" ? "text-red-300" : "text-cyan-300"}>
                {ligacao.ambiente === "producao" ? "produção" : "sandbox"}
              </span>
              {" · "}
              {ligacao.temSegredoDoWebhook ? "segredo do webhook configurado" : <span className="text-red-300">sem segredo do webhook</span>}
              {w ? ` · ${w.aceites} aviso(s) aceite(s)` : ""}
            </>
          )}
          <span className="ml-2 text-slate-500 underline underline-offset-2">ver detalhes</span>
        </summary>
        <div className="mt-2">
        {!ligacao.configurado ? (
          <p className="mt-2 text-sm text-amber-300">{ligacao.falta}</p>
        ) : (
          <div className="mt-2 space-y-1 text-xs text-slate-300">
            <p>
              Ambiente:{" "}
              <strong className={ligacao.ambiente === "producao" ? "text-red-300" : "text-cyan-300"}>
                {ligacao.ambiente === "producao" ? "PRODUÇÃO — dinheiro a sério" : "sandbox"}
              </strong>
            </p>
            <p>
              Segredo do webhook:{" "}
              {ligacao.temSegredoDoWebhook ? (
                <strong className="text-emerald-300">configurado</strong>
              ) : (
                <strong className="text-red-300">
                  EM FALTA — sem ele o webhook recusa todos os avisos
                </strong>
              )}
            </p>
            {estado.webhook && <PortaDosAvisos w={estado.webhook} />}
            {/* O aviso da «Provar a ligação» arruma-se aqui, e não no alarme (03-11-2026). */}
            {estado.webhook?.ultimoTesteDaLigacao && (
              <p className="text-emerald-300">
                Teste da ligação recebido a{" "}
                {new Date(estado.webhook.ultimoTesteDaLigacao).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}.
              </p>
            )}
            {!ligacao.aberta && (
              <p className="flex items-start gap-1.5 text-amber-300">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {/*
                  A RAZÃO MUDOU A 29-09-2026: dizia «os ecrãs dizem-lhe hoje que
                  paga ao profissional no fim», e deixaram de o dizer a quem paga
                  pela plataforma. O que está fechado é só a caixa do cliente.
                */}
                <span>
                  O cliente não paga sozinho pela ligação: em produção, isso só abre com
                  O_CLIENTE_PAGA_SOZINHO ligado. As referências geram-se aqui, pedido a pedido.
                </span>
              </p>
            )}
            {/*
              O portão de testador é uma excepção nomeada, e uma excepção que
              se esquece aberta deixa de ser excepção. Por isso aparece sempre
              que existe — e some sozinha quando a variável for apagada.
            */}
            {!ligacao.aberta && (ligacao.testadores ?? 0) > 0 && (
              <p className="text-cyan-300">
                Portão de testador ABERTO para {ligacao.testadores} email(s) — esses pagam a sério,
                até {5} € por pagamento. Apague a EUPAGO_EMAILS_DE_TESTE quando acabar de testar.
              </p>
            )}
          </div>
        )}

        {/*
          A ÚNICA PERGUNTA QUE NÃO SE RESPONDE A OLHAR: a chave serve?
          O erro mais provável é `EUPAGO_AMBIENTE=sandbox` com a chave de
          produção — as duas casas do euPago têm contas separadas.
        */}
        {ligacao.configurado && mexeNoDinheiro && (
          <div className="mt-3 border-t border-slate-700/60 pt-3">
            <button
              type="button"
              onClick={() => void provar()}
              disabled={aProvar}
              className="rounded-[14px] border border-slate-600 px-3 py-2 text-xs font-semibold text-slate-200 disabled:opacity-40"
            >
              {aProvar ? "A perguntar ao euPago…" : "Provar a ligação"}
            </button>
            <span className="ml-2 text-[11px] text-slate-500">
              pede uma referência de 1 € que ninguém paga — não cobra nem grava nada
            </span>

            {prova?.ok && (
              <p className="mt-2 text-xs text-emerald-300">
                A chave serve. Referência de teste {prova.entidade} / {prova.referencia} criada em{" "}
                {prova.base}.
                {prova.temSegredoDoWebhook === false &&
                  " Falta o segredo do webhook — sem ele nenhum pagamento chega a ser dado por pago."}
              </p>
            )}
            {prova && !prova.ok && (
              <div className="mt-2 text-xs text-red-300">
                <p>{prova.porque}</p>
                {prova.pista && <p className="mt-1 text-amber-300">{prova.pista}</p>}
              </div>
            )}
          </div>
        )}
        </div>
      </details>
    </div>
  );
}
