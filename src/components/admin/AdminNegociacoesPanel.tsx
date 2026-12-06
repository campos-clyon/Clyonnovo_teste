"use client";

import { EscreverAoClientePorEmail } from "./EscreverAoClientePorEmail";
import { AVISO_SEM_GUIA_NO_BACKOFFICE, fetchComAConfirmacaoDaGuia, SELO_SEM_GUIA } from "@/lib/guia-no-backoffice";
import type { SemDia } from "@/lib/trabalho-sem-dia";
import RegistoReal from "@/components/admin/RegistoReal";
import FolhaFinalDaMudanca from "@/components/admin/FolhaFinalDaMudanca";
import { isMudancaType } from "@/lib/e-mudanca";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AlteracoesDoCliente from "./AlteracoesDoCliente";
import DoNossoLado from "./DoNossoLado";
import { useAbertosLembrados } from "./useAbertosLembrados";
import { pedidoArrumado } from "@/lib/pedido-arrumado";
import { trabalhoConcluido } from "@/lib/pedido-concluido";
import FaturasDoTrabalho from "./FaturasDoTrabalho";
import { AConfirmarNoNovoModelo, ContaDoNovoModeloAoConfirmar } from "./NovoModeloNaMesa";
import MensagemDaFase from "./MensagemDaFase";
import { mensagemDeAgradecimento, mensagemDeCancelamento, mensagemDeTrabalhoConcluido } from "@/lib/mensagens-das-fases";
import { botoesDaFaseDaMesa } from "@/lib/botoes-das-fases";
import type { ComponentType, ReactNode } from "react";
import {
  Briefcase,
  Building2,
  Camera,
  CheckCircle2,
  Archive,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  UserRound,
  Users,
  XCircle,
  Link as LinkIcon,
  Check,
  Star,
} from "lucide-react";
import {
  quemNegoceia,
  clyonPodeConfirmar,
  clyonPodeConfirmarOTrabalho,
  porqueNaoPodeConfirmar,
} from "@/lib/quem-negoceia";
import { porConfirmarComOCliente } from "@/lib/trabalho";
import EtiquetaDaOrigem from "@/components/admin/EtiquetaDaOrigem";
import NotaDoPedido, { BotaoAnotar, type NotasDaMesa } from "@/components/admin/NotaDoPedido";
import PainelDoQueFalta, { BotaoPedirOQueFalta } from "@/components/admin/PedirOQueFalta";
import type { ChaveDaFalta } from "@/lib/mensagem-do-que-falta";
import AvaliarPelaClyon from "@/components/admin/AvaliarPelaClyon";
import PosTrabalhoPorVer from "@/components/admin/PosTrabalhoPorVer";
import AindaNaoFoiFeito from "@/components/admin/AindaNaoFoiFeito";
import { oPorVerFechaAoAbrir } from "@/lib/pos-trabalho";
import TrocarProfissional from "@/components/admin/TrocarProfissional";
import HorasNaMesa from "@/components/admin/HorasNaMesa";
import ConfirmarChegadaNaMesa from "@/components/admin/ConfirmarChegadaNaMesa";
import { clientePodeConfirmarChegada, viagemComConfirmacao } from "@/lib/viagem-ate-ao-cliente";
import { sufixoDaBase, totalEstimadoNoBackoffice } from "@/lib/valor-por-base";
import { horasContestadas, horasMarcadas, horasNaoTravamOFim, CONFIRME_AS_HORAS_PRIMEIRO, FALTA_A_FOLHA, faltaAFolha } from "@/lib/horas-do-trabalho";
import { FOLHA_POR_CONFIRMAR } from "@/lib/folha-da-mudanca";
import { lerMateriaisDaProposta, materiaisParaOProfissional } from "@/lib/materiais-da-proposta";
import { diasCurtos, diasDoParceiroDoJson, podeIrPorExtenso } from "@/lib/dias-da-proposta";
import { AVISO_DA_TRANSICAO } from "@/lib/guia-antes-de-contratar";
import { avisoDasCoincidencias, type Coincidencia } from "@/lib/coincidencias-cliente-parceiro";
import { DADOS_DE_PAGAMENTO_MUDARAM, SELO_DOS_DADOS_MUDADOS } from "@/lib/dados-de-pagamento-mudados";
import { SELO_PAGAMENTO_EM_DUVIDA } from "@/lib/pagamento-registado";
import { CONFIRMEI_COM_O_PARCEIRO, DADOS_DE_PAGAMENTO_A_CONFIRMAR, SELO_DO_TITULAR_QUE_NAO_BATE } from "@/lib/dados-de-pagamento-por-confirmar";
/*
 * A REGRA DO PRAZO VEM DE ONDE ELA VIVE — 20-09-2026.
 *
 * A mesa tinha a sua própria ideia do que é uma proposta por responder: «tem
 * `estado: pendente`». O motor tem outra, e é a que manda. As duas discordavam,
 * e via-se:
 *
 *   o #320 mostrava «Revolution · espera resposta · 322,00 €» com um botão
 *   «Aceitar 322,00 €», sobre uma proposta de 14 de Setembro. Carregar dava
 *   409 e «Não há proposta para aceitar» — o servidor tinha razão, e o ecrã
 *   tinha convidado.
 *
 * Uma regra escrita duas vezes acaba sempre com dois comportamentos. Esta
 * passa a ser lida daqui.
 *
 * ⚠️ E NO MESMO DIA O PRAZO FOI-SE. Removido o prazo das 48 horas, o motor
 * passou a responder «não expira» a tudo, e esta mesa acompanhou sem que se lhe
 * tocasse numa linha — é exactamente para isto que a regra vive num sítio só.
 * O aparato do prazo fica de pé, desligado, atrás de `AS_PROPOSTAS_EXPIRAM`.
 */
import { estaExpirada, type Proposta as PropostaDoMotor } from "@/lib/negociacao";
import { combinaComABusca } from "@/lib/procurar-pedido";
import { avisoAcimaDoValorUnico, valorUnicoSugerido } from "@/lib/valor-unico";
import { nomeDoServicoDoOrcamento, textoDoOrcamentoDaMesa } from "@/lib/texto-do-orcamento-da-mesa";
import PassoDaValidade, { type ValidadeNaMesa } from "@/components/admin/PassoDaValidade";
import SeguimentoDoCliente, { type SeguimentoNaMesa } from "@/components/admin/SeguimentoDoCliente";
import VitoriaNoContratado, { type VitoriaNoContratadoNaMesa } from "@/components/admin/VitoriaNoContratado";
import MensagensNoPedido from "./MensagensNoPedido";
import ValorUnicoNaMesa, { VALOR_UNICO_ACEITE_NA_MESA } from "./ValorUnicoNaMesa";
import { linhaQueAbre } from "@/lib/linha-que-abre";
import { MOTIVOS_DE_CANCELAMENTO } from "@/lib/cancelamento";
import { useAvisoDeDataFutura } from "@/components/admin/AvisoDeDataFutura";
import CancelarPedido from "./CancelarPedido";
import { grupoPorIdade, ROTULO_DO_GRUPO, type GrupoDeIdade, corDaDataDeCriacao } from "@/lib/idade-do-pedido";
import { seloDePorEnviar } from "@/lib/pedido-sem-valor";
import { escolherMotivoDoFecho, type MotivoEscolhido } from "@/components/admin/escolherMotivoDoFecho";
import { motivoDoFechoDoTexto } from "@/lib/motivo-do-fecho";
import MotivosDaSemana from "@/components/admin/MotivosDaSemana";
import { dataEHoraEmLisboa, instanteDaBase } from "@/lib/hora-de-lisboa";
import { rotuloDoPrazoTerminado, type EstadoNaMesa } from "@/lib/escolhidos-sem-resposta";
import { EscolhidosNaMesa } from "./EscolhidosNaMesa";
import { ListaDeParceirosNaMesa } from "./ListaDeParceirosNaMesa";
import { ForaDaGrelhaNaMesa } from "./ForaDaGrelhaNaMesa";
import { BORDA_FORA_DA_ZONA, ForaDaZonaNoCartao } from "./ForaDaZonaNoCartao";
import type { ForaDaZona } from "@/lib/fora-da-zona";
import { linhaDaRuaNaMesa } from "@/lib/rua-na-mesa";
import type { ForaDaGrelhaNaMesa as EstadoForaDaGrelha } from "@/lib/custo-do-trabalho";
import {
  atrasadosPrimeiro,
  diasAEsperarConfirmacao,
  haQuantosDias,
  passouDoPrazo,
} from "@/lib/feitos-por-confirmar";
import {
  categoriaDoPedido,
  CORES_DA_CATEGORIA_ESCURO,
  ETIQUETA_DA_CATEGORIA,
} from "@/lib/assistente-categorias";
import { etiquetaDasPropostasPorEnviar } from "@/lib/do-nosso-lado";
import {
  contaDoCliente,
  quantoOProfissionalRecebe,
  comissaoDaClyon,
  taxasDaNegociacao,
  TAXA_CLIENTE,
  TAXA_PROFISSIONAL,
  TAXA_IVA,
  type Taxas,
} from "@/lib/taxas-plataforma";
import { precoParaOCliente } from "@/lib/preco-do-cliente";
import { modeloDaNegociacao, type ModeloDoPreco } from "@/lib/iva-incluido";
import { lerForma } from "@/lib/forma-de-pagamento";
import {
  planoDeConfirmacao,
  precisaDoParaQue,
  ROTA_DE_CONFIRMAR,
  type PedidoAConfirmar,
} from "@/lib/confirmar-varios";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { useReservaDoValorUnico } from "@/hooks/useReservaDoValorUnico";
import { useProcuraDoBackoffice } from "@/components/admin/NoutrosSitios";
import VisorDeFotos from "@/components/VisorDeFotos";
import { Miniatura } from "@/components/Anexo";
import {
  mensagemDasPropostas,
  propostasParaOCliente as propostasParaOClienteNoDia,
  trabalhoFechado,
} from "@/lib/mensagem-das-propostas";
import { linkDeWhatsApp, numeroParaWhatsApp } from "@/lib/link-de-whatsapp";
import { seloDaPropostaComUmaPessoa, TEXTO_POR_MOTIVO } from "@/lib/proposta-com-uma-pessoa";
import {
  passoDoSeguimento,
  primeiraPropostaEm,
  ROTULO_DO_SEGUIMENTO,
  temOSeloDasPropostas,
  TEXTO_DO_SELO,
  TITULO_DO_SELO,
  textoDoSeguimentoDasPropostas,
} from "@/lib/seguimento-das-propostas";
import { abrirWhatsAppNaLingua } from "@/lib/abrir-whatsapp-na-lingua";
import { telefoneLegivel } from "@/lib/telefone-legivel";
import { useAutoRefresh } from "@/components/admin/useAutoRefresh";
import GerarReferencia from "@/components/admin/GerarReferencia";
import { contaDaLinha, parceiroRecebeSemIva } from "@/lib/conta-do-pagamento";
import RegistarPedido, { type Alcance } from "./RegistarPedido";
import TirarAEmpresa from "./TirarAEmpresa";
import { FormularioDaOferta } from "./FormularioDaOferta";
import {
  TrabalhoClyonComAccoes,
  blocoDoTrabalho,
  porqueSaltar,
  quemEstaNoTrabalho,
  type TrabalhoClyon,
} from "./TrabalhoClyon";
import PedidoDetailModal from "./PedidoDetailModal";
import { promessaDaForma } from "@/lib/pagamento-na-plataforma";
import { lerBase, type BaseDoPreco } from "@/lib/base-do-preco";
import {
  COMO_PAGOU,
  PARA_QUE,
  valorDoPagamento,
  type ComoPagou,
  type ParaQue,
} from "@/lib/pagamento-declarado";
import { lerMotivoSemFactura } from "@/lib/sem-factura";
import CampoDoMotivoSemFactura from "./CampoDoMotivoSemFactura";
import TelefoneComWhatsApp from "./TelefoneComWhatsApp";
import { textoDosChoques, type Choque } from "@/lib/choques-de-agenda";
import { linkDaAdjudicacao } from "@/lib/mensagem-de-adjudicacao";
import EnviarAdjudicacao from "@/components/admin/EnviarAdjudicacao";
import VariosDias from "@/components/admin/VariosDias";
import type { DiaDoTrabalho } from "@/lib/varios-dias";
import { useMetodosDePagamento } from "@/hooks/useMetodosDePagamento";
import { OUTRO_SERVICO_SEM_PROPOSTAS, outroSemPropostas } from "@/lib/outro-servico";
import { O_CLIENTE_RESPONDEU } from "@/lib/prazo-do-cliente-clyon";
import { blocoDoClyonNaMesa, mostraOClienteRespondeu, type TrabalhoClyonParaAMesa } from "@/lib/trabalho-clyon-na-mesa";
import { pedidosSemBloco, SEM_BLOCO_DICA, SEM_BLOCO_TITULO } from "@/lib/mesa-sem-bloco";
import { pedirMotivoAoApagar } from "./motivo-ao-apagar";
import { FATURA_UNICA_DESDE_CURTA } from "@/lib/taxas-plataforma";
import { SEPARADOR_DOS_CANCELADOS } from "@/lib/frases-do-pedido";
import { A_PROPOSTA_VALE } from "@/lib/validade-da-proposta";

/*
 * d163 (30-11-2026): as propostas ainda por contratar seguem a fatura que valer
 * hoje (a fatura única a partir de 16-12) — o dia vai sempre com elas.
 */
function propostasParaOCliente(negociacoes: Parameters<typeof propostasParaOClienteNoDia>[0]) {
  return propostasParaOClienteNoDia(negociacoes, new Date());
}

type Proposta = {
  por: "cliente" | "profissional";
  valor: number;
  /*
   * `criadaEm`, e nao `em`.
   *
   * Este tipo dizia `em` e o motor grava `criadaEm` — o TypeScript nao tinha
   * como saber, porque isto vem de um JSON.parse. O resultado era a data de
   * cada proposta a sair sempre em branco no painel: via-se quem propos e
   * quanto, nunca quando. Numa troca de quatro propostas em dois dias, a
   * ordem e metade do que interessa.
   */
  criadaEm: string;
  estado: string;
};

type Negociacao = {
  id: number;
  providerId: number;
  /** d39: a nota e o «verificado» do parceiro, só nos pedidos com valor único. */
  doValorUnico?: { nota: { media: number; quantas: number } | null; verificado: boolean };
  profissionalNome: string;
  profissionalEmail: string | null;
  /** Para a adjudicação ao cliente (23-10-2026). */
  profissionalTelefone?: string | null;
  profissionalResponsavel?: string | null;
  estado: string;
  valorAcordado: string | null;
  propostasJson: string | null;
  execucaoEnviadaEm: string | null;
  /** A nota já dada, se houver. `null` = por avaliar. */
  estrelas?: number | null;
  avaliadoEm?: string | null;
  provaJson: string | null;
  confirmadoEm: string | null;
  pagoEm: string | null;
  /**
   * O regime de IVA de quem factura.
   *
   * O valor acordado e SEM IVA desde 29-08-2026: sem esta coluna o backoffice
   * mandava cobrar 23% a menos do que ha a cobrar.
   */
  regimeIva?: string | null;
  /** Como o cliente paga esta negociação. Nulo = na plataforma. */
  formaDePagamento?: string | null;
  acrescimoPagamento?: string | number | null;
  taxaCliente?: string | number | null;
  taxaProfissional?: string | number | null;
  criadaEm: string;
  actualizadaEm: string;
  /** Quando o cliente abriu as propostas (S11) — o selo «ainda não as viu» (d6, 23-11-2026). */
  vistoPeloClienteEm?: string | null;
  /** O dia combinado com o profissional («Marcar»). */
  dataCombinada?: string | null;
  /** «com_factura» ou «sem_factura», quando se declarou o pagamento. */
  pagamentoParaQue?: string | null;
  /** Sem factura (21-10-2026) — ver `sem-factura.ts`. */
  semFactura?: number | null;
  /** Outros trabalhos dele a essa hora (21-10-2026) — ver `choques-de-agenda.ts`. */
  choques?: Choque[];
  /** As horas de um trabalho por hora e os materiais da proposta (31-10-2026). */
  valorPorHora?: string | number | null;
  horasMarcadasEm?: string | null;
  horasConfirmadasEm?: string | null;
  horasContestadasEm?: string | null;
  horasContestacao?: string | null;
  materiaisJson?: string | null;
  /** A folha da mudança (11-11-2026): se há, e quando foi à Mesa por 48 h sem resposta do cliente. */
  temFolha?: number | boolean | null;
  folhaNaMesaEm?: string | null;
  /** A viagem pela app Pro (d3, 31-10-2026) — ver ConfirmarChegadaNaMesa. */
  aCaminhoEm?: string | null;
  chegouEm?: string | null;
  chegadaConfirmadaEm?: string | null;
  /** Trabalho de resíduos e a guia dele por verificar: não se fecha (04-11-2026, d10.1). */
  guiaPorVerificar?: boolean;
  /** Guia por verificar, mas aprovado antes de 04-11: fecha-se até ao fim da transição (d10 v2). */
  guiaEmTransicao?: boolean;
  /** O IBAN, o titular ou o MB WAY do parceiro mudaram depois de o cliente contratar (d28). */
  dadosDePagamentoMudados?: boolean;
  /** O pagamento ao parceiro registado (d3, 23-11-2026): o cliente disse, o parceiro confirmou, ou ficou em dúvida. */
  pagamentoRegistado?: { estado: "por_pagar" | "cliente_disse" | "pago" | "em_duvida"; pago: boolean };
  /** d5: os dados de pagamento estão retidos ao cliente até a CLYON os confirmar com o parceiro. */
  dadosDePagamentoPorConfirmar?: "mudaram" | "titular";
  /** O cliente e o parceiro partilham o telefone, o email ou a morada (04-11-2026, d10.3). */
  coincidencias?: Coincidencia[];
  /** Numa mudança, o parceiro escolhido pelo cliente na lista, a equipa e o prazo para responder (10-11-2026). */
  escolhidoPeloCliente?: number | boolean | null;
  pessoasEscolhidas?: number | null;
  prazoRespostaEm?: string | null;
};

/**
 * ESTA PROPOSTA AINDA ESTÁ VIVA?
 *
 * Chamava-se «já passaram as 48 horas?» e desde 20-09-2026 a resposta é sempre
 * «não» — ver `AS_PROPOSTAS_EXPIRAM`. A pergunta continua a ser feita aqui, e
 * por aqui volta a valer se o prazo voltar.
 *
 * A conta é do motor — `estaExpirada` — e é aqui que se lhe entrega a
 * proposta. O molde local diz `estado: string` porque vem de um `JSON.parse`
 * e o TypeScript não tem como saber o que lá está; o do motor é a união dos
 * quatro estados possíveis. A conversão é feita NUMA linha, aqui, e não
 * espalhada por cada sítio que precise de saber se o prazo passou.
 *
 * Se o JSON trouxer um estado que não existe, `estaExpirada` responde `false`
 * — não é «pendente», logo não expira. É o lado seguro: mostra-se a mais, e
 * vê-se; ao contrário, escondia-se uma proposta viva.
 */
function expirou(p: Proposta, agora: Date): boolean {
  return estaExpirada(p as PropostaDoMotor, agora);
}

function propostasDe(json: string | null): Proposta[] {
  if (!json) return [];
  try {
    const l = JSON.parse(json);
    return Array.isArray(l) ? (l as Proposta[]) : [];
  } catch {
    return [];
  }
}

function provaDe(json: string | null): { fotos: string[]; nota: string } | null {
  if (!json) return null;
  try {
    const p = JSON.parse(json);
    return {
      fotos: Array.isArray(p?.fotos) ? p.fotos.filter((f: unknown) => typeof f === "string") : [],
      nota: typeof p?.nota === "string" ? p.nota : "",
    };
  } catch {
    return null;
  }
}

function quando(v: string | null): string {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" });
}

/**
 * Ha aqui uma proposta a espera de resposta da CLYON?
 *
 * E a unica pergunta que o painel nao respondia. O profissional contrapropoe,
 * e do lado do backoffice nada mudava: a negociacao continuava a dizer
 * "aberta · 2 propostas", fechada atras de um chevron, no fundo de uma pagina.
 * Quem abrisse o painel nao tinha como saber que alguem estava do outro lado a
 * espera. (Escrevia-se aqui "a contar as horas": desde 20-09-2026 nao ha horas
 * a contar, e a espera nao tem fim a vista — o que torna a pergunta mais
 * urgente, nao menos.)
 *
 * Uma proposta do CLIENTE pendente esta a espera do profissional — nao e
 * connosco. So conta a que veio do profissional.
 */
function esperaResposta(n: Negociacao): boolean {
  if (n.estado === "acordada" || n.estado === "desistida" || n.estado === "morta") {
    return false;
  }
  // `aguarda_contratacao` e o nome do estado a dizer isto: o profissional
  // aceitou, o valor esta fechado dos dois lados, e nao acontece mais nada ate
  // alguem carregar em contratar. Nao ha proposta pendente nenhuma para
  // encontrar — e por isso que tem de ser uma condicao a parte.
  if (n.estado === "aguarda_contratacao") return true;
  /*
   * E NÃO CONTA AS QUE JÁ EXPIRARAM — 20-09-2026.
   *
   * Hoje não expira nenhuma (`AS_PROPOSTAS_EXPIRAM`), pelo que este guarda não
   * deixa cair nada. Fica porque a razão de existir é a de sempre: esta função
   * só olhava para o `estado` gravado, que continua a dizer «pendente» para
   * sempre, e o prazo — quando há — é uma conta sobre a data, não um carimbo
   * na base.
   *
   * O resultado era a mesa a dizer «espera resposta» sobre uma proposta de
   * há seis dias, a pôr o pedido em «Precisa de si», e a oferecer um botão
   * que o servidor recusa. Quem ali estava não esperava por nada: o prazo
   * tinha passado e o que falta é pedir outra proposta.
   */
  const agora = new Date();
  return propostasDe(n.propostasJson).some(
    (x) => x.estado === "pendente" && x.por === "profissional" && !expirou(x, agora),
  );
}

/**
 * A ÚLTIMA PROPOSTA DELE, SE TIVER EXPIRADO.
 *
 * Tirar a proposta expirada de «espera resposta» é metade do trabalho; a
 * outra metade é dizer porquê. Sem isto, o cartão passava a mostrar só
 * «aberta» e ninguém percebia que tinha havido ali um valor em cima da mesa
 * — e que o que falta agora é pedir outro.
 */
function propostaExpiradaDele(n: Negociacao): Proposta | null {
  if (n.estado !== "aberta") return null;
  const agora = new Date();
  const dele = propostasDe(n.propostasJson).filter(
    (x) => x.por === "profissional" && x.estado === "pendente",
  );
  const ultima = dele[dele.length - 1];
  return ultima && expirou(ultima, agora) ? ultima : null;
}

/**
 * O trabalho está feito e ninguém o disse ainda.
 *
 * O profissional carrega em concluir e manda a prova: fica `execucaoEnviadaEm`.
 * Depois disso o trabalho espera por uma confirmação — e é ela, e só ela, que
 * fecha o pedido e liberta o dinheiro cativo.
 *
 * A mesa não olhava para isto. O #226 dizia "✓ Acordada por 170,00 € com
 * Sthefanny Lemos", debaixo de "A CORRER — a bola está do outro lado", com
 * exactamente as mesmas palavras que dizia antes de a Sthefanny lá ir. Ele
 * escreveu-lhe pelo WhatsApp "marca concluído para abrir o pagamento", ela
 * respondeu "já está" — e estava mesmo, na base, às 16:00:47. O ecrã é que
 * não o dizia em lado nenhum sem abrir a negociação uma a uma.
 *
 * E não foi caso único: o #219 tinha a prova enviada desde 25 de Agosto às
 * 09:12 e ninguém confirmou nada. Ficou arquivado com o trabalho do Manuel
 * Martins por reconhecer.
 */
/**
 * O pedido está concluído — pelo trabalho, não só pela coluna.
 *
 * `confirmarExecucao` põe o pedido em `concluido` quando o trabalho é
 * confirmado, mas de propósito não toca em cancelados nem em arquivados: quem
 * arquivou decidiu onde o pedido vive, e uma confirmação tardia não desfaz
 * essa arrumação. Bem visto para um cancelado.
 *
 * Só que a mesa não é o arquivo. Os três níveis dela respondem a uma pergunta
 * — o que preciso de fazer agora? — e um trabalho confirmado não precisa de
 * nada. O #219 estava arquivado desde 25 de Agosto; ele confirmou-o às 16:28 e
 * libertou os 100,00 € ao Manuel Martins, e o ecrã continuou a mostrá-lo em "A
 * CORRER — ✓ Acordada por 100,00 €", como se ainda houvesse alguém a jogar.
 *
 * A verdade sobre um trabalho vive na negociação, e é `confirmadoEm`: é ela
 * que fecha o trabalho, liberta o dinheiro e deixa apagar as contas. Uma
 * coluna de arrumação do backoffice não a contradiz.
 */
function pedidoConcluido(p: Pedido): boolean {
  // d76 (20-11-2026): a mesma regra dos Trabalhos CLYON e do fecho automático.
  return trabalhoConcluido(p);
}

/**
 * QUANDO O PEDIDO ENTROU — `04/10/2026 · 15:30`, no relógio de Lisboa.
 *
 * "Coloque a data de criação do pedido … em baixo do botão Abrir Pedido" —
 * 04-10-2026. A mesa arrumava por idade e não dizia a idade de ninguém: para
 * saber se o #410 era de hoje ou da semana passada, era abri-lo.
 *
 * Pelo relógio de Lisboa e não pelo do browser (ver `hora-de-lisboa.ts`): a
 * data é a mesma para quem a lê em Portugal e para quem a lê do Brasil.
 */
function quandoEntrou(createdAt: string): string {
  const d = instanteDaBase(createdAt);
  return d ? dataEHoraEmLisboa(d) : "";
}

/**
 * A ORDEM DA MESA É A DO NÚMERO — o mais alto em cima — 04-10-2026.
 *
 * "Coloque os pedidos por ordem … do número do pedido, do mais recente no
 * topo para os mais antigos; todas as categorias devem seguir essa ordem."
 *
 * Era pela data de criação, e cada bloco fazia a sua conta; os concluídos e os
 * cancelados vinham pela ordem em que a base os mandava. O número é por onde a
 * equipa chama os pedidos, e uma ordem só, igual em todos os blocos, é a que
 * se lê sem pensar.
 */
function porNumero(a: { id: number }, b: { id: number }): number {
  return b.id - a.id;
}

function esperaConfirmacao(n: Negociacao): boolean {
  if (n.estado === "desistida" || n.estado === "morta") return false;
  return n.execucaoEnviadaEm != null && n.confirmadoEm == null;
}

/**
 * HÁ QUANTOS DIAS ESTÁ FEITO À ESPERA — 27-10-2026 (ver feitos-por-confirmar.ts).
 * O mais antigo dos feitos por confirmar do pedido, em dias de Lisboa.
 */
function diasDoFeito(p: Pedido): number | null {
  const dias = p.negociacoes
    .filter(esperaConfirmacao)
    .map((n) => diasAEsperarConfirmacao(n.execucaoEnviadaEm))
    .filter((d): d is number => d != null);
  return dias.length > 0 ? Math.max(...dias) : null;
}

/** O mesmo, num trabalho CLYON de valor fixo. */
function diasDoFeitoClyon(t: TrabalhoClyon): number | null {
  const dias = t.negociacoes
    .filter((n) => n.execucaoEnviadaEm != null && n.confirmadoEm == null)
    .map((n) => diasAEsperarConfirmacao(n.execucaoEnviadaEm))
    .filter((d): d is number => d != null);
  return dias.length > 0 ? Math.max(...dias) : null;
}

/**
 * De quem é a vez, na pergunta que a mesa faz: "o que preciso de fazer agora?"
 *
 * Uma proposta por responder e um trabalho por confirmar são coisas
 * diferentes, mas do lado dele são a mesma: nenhuma delas anda sem ele.
 */
function precisaDeSi(n: Negociacao): boolean {
  return esperaConfirmacao(n) || esperaResposta(n) || horasEmDisputa(n);
}

/**
 * AS HORAS CONTESTADAS — 31-10-2026. O cliente disse «Não concordo» com as
 * horas de um trabalho por hora: o pedido vai a «Precisa de si» até alguém as
 * corrigir ou confirmar (secção das horas no cartão).
 */
function horasEmDisputa(n: Negociacao): boolean {
  if (n.estado !== "acordada") return false;
  return horasContestadas(n) || folhaPorConfirmar(n);
}

/**
 * A FOLHA DA MUDANÇA SEM RESPOSTA — 11-11-2026. 48 h depois de o parceiro a
 * enviar, sem o cliente confirmar nem dizer «Não concordo», vai a «Precisa de
 * si» como «Folha por confirmar». Nunca se confirma sozinha.
 */
function folhaPorConfirmar(n: Negociacao): boolean {
  return n.estado === "acordada" && !!n.folhaNaMesaEm && !n.horasConfirmadasEm && !n.horasContestadasEm;
}
const comHorasEmDisputa = (p: Pedido) => p.negociacoes.some(horasEmDisputa);

/**
 * UM VALOR NA MESA, COM A UNIDADE — 31-10-2026 (o #536: «72,00 € à espera de
 * resposta» num pedido por hora). Por hora leva «/hora» e o total estimado ao
 * lado; por carga, «/carga». Com as horas confirmadas o `valorAcordado` já é o
 * total delas, e diz-se.
 */
function valorNaMesa(v: number | string | null | undefined, p: Pick<Pedido, "baseDoPreco" | "horasPrevistas">, n?: Negociacao | null): string {
  const num = typeof v === "string" ? Number(v) : v;
  if (num == null || !Number.isFinite(num)) return "—";
  const base = lerBase(p.baseDoPreco);
  if (base === "hora" && n?.horasConfirmadasEm && Number(n.valorAcordado) === num) {
    return `${euros(num)} (total das horas)`;
  }
  if (base === "hora") return `${euros(num)}/hora (${totalEstimadoNoBackoffice(num, p.horasPrevistas)})`;
  return `${euros(num)}${sufixoDaBase(base)}`;
}

/**
 * «· PARCEIRO RECEBE 243,00 €» NO CABEÇALHO — d143 (dono, 27-11-2026). Ao lado
 * do «Acordada por … com …», no modelo de 15-11: a base do parceiro, sem IVA,
 * a mesma do «O parceiro fica com» da «Conta do pagamento». Por hora, só com as
 * horas confirmadas (antes disso o valor é por hora e o total não se sabe).
 */
function parceiroRecebeNaMesa(n: Negociacao, p: Pick<Pedido, "baseDoPreco">): string {
  if ((n as { noNovoModelo?: boolean }).noNovoModelo !== true) return "";
  const base = lerBase(p.baseDoPreco);
  if (base === "hora" && !n.horasConfirmadasEm) return "";
  const acordado = n.valorAcordado == null ? null : Number(n.valorAcordado);
  const reserva = Number((n as { reservaCent?: unknown }).reservaCent ?? 0);
  const x = parceiroRecebeSemIva(acordado, taxasDaNegociacao(n), Number.isInteger(reserva) ? reserva : 0);
  if (x == null) return "";
  return ` · parceiro recebe ${euros(x)}${base === "hora" ? "" : sufixoDaBase(base)}`;
}

/*
 * O ORÇAMENTO JÁ FOI AO CLIENTE — 21-10-2026. *«Esses dois pedidos já têm
 * orçamento mas os clientes não responderam, porém não têm a opção para
 * enviá-los para A AGUARDAR CLIENTE.»* — o dono, no #467 e no #453.
 *
 * «Enviar orçamento» (ou «Já enviei») grava quando foi; o pedido fica em
 * «A aguardar cliente» enquanto não chegar proposta nova de um profissional
 * — uma que chegue depois do envio é uma que o cliente ainda não viu, e o
 * pedido volta a «Precisa de si» sozinho.
 */
function orcamentoEnviadoCobre(p: Pedido): boolean {
  if (!p.propostaEnviadaEm) return false;
  // d62 (18-11-2026): com a validade ligada, o cliente respondeu — a contagem parou e é connosco.
  if (p.validadeParada) return false;
  const enviado = new Date(p.propostaEnviadaEm).getTime();
  if (Number.isNaN(enviado)) return false;
  const datas = p.negociacoes.flatMap((n) =>
    propostasDe(n.propostasJson)
      .filter((x) => x.por === "profissional")
      .map((x) => new Date(x.criadaEm).getTime())
      .filter((t) => !Number.isNaN(t)),
  );
  return datas.every((t) => t <= enviado);
}

/** O que falta fazer, em duas palavras, para o distintivo do cartao. */
function oQueFalta(n: Negociacao): string {
  if (folhaPorConfirmar(n)) return `${FOLHA_POR_CONFIRMAR.toLowerCase()} (48 h sem resposta do cliente)`;
  if (horasEmDisputa(n)) return `${n.temFolha ? "folha contestada" : "horas contestadas"}${n.horasContestacao ? `: «${n.horasContestacao}»` : ""}`;
  // Sem fotografias (26-10-2026): o cliente não recebeu nada para confirmar.
  if (esperaConfirmacao(n) && porConfirmarComOCliente(n)) return "por confirmar com o cliente";
  if (esperaConfirmacao(n)) return "trabalho feito — falta confirmar";
  return n.estado === "aguarda_contratacao" ? "falta contratar" : "espera resposta";
}

/**
 * O serviço em palavras que o cliente escreveu, e não no código do motor.
 *
 * "recolha_entulho" numa mensagem de WhatsApp é linguagem de base de dados a
 * escapar-se para a frente de quem não a devia ver. Em minúsculas de
 * propósito: entra a meio de uma frase — "propostas para a recolha de entulho
 * em Setúbal".
 */
/** O serviço em palavras e com maiúscula — «Recolha de monos» —, ou «—». */
function nomeComMaiuscula(id: string | null): string {
  const n = nomeDoServico(id);
  return n ? n.charAt(0).toUpperCase() + n.slice(1) : "—";
}

function nomeDoServico(id: string | null): string | null {
  // d88: o mesmo nome que a mensagem do orçamento usa (`texto-do-orcamento-da-mesa.ts`).
  return nomeDoServicoDoOrcamento(id);
}

const ESTADO_DA_PROPOSTA: Record<string, string> = {
  pendente: "à espera de resposta",
  aceite: "aceite",
  recusada: "recusada",
  expirada: "expirou",
};

type Pedido = {
  id: number;
  serviceType: string | null;
  city: string | null;
  contactName: string | null;
  contactEmail: string | null;
  /** O telemóvel, para o orçamento poder sair daqui direito para o WhatsApp. */
  contactPhone: string | null;
  /**
   * O cliente pediu factura no formulário.
   *
   * Decide o valor da referência de pagamento: com factura acresce o IVA da
   * taxa CLYON. Já vinha na consulta (`o.precisaFatura`) e só faltava dizê-lo
   * aqui.
   */
  precisaFatura?: number | boolean | null;
  /** A morada e o código postal — o que a busca do topo procura. */
  address: string | null;
  postalCode: string | null;
  valorDesejadoCliente: string | null;
  /** Pelo trabalho todo ("total") ou por carga — a mensagem das propostas di-lo (12-10-2026). */
  baseDoPreco?: string | null;
  /** "backoffice", "hero_quote_form", "formulario_contactos", ou null. */
  origem: string | null;
  status: string | null;
  /**
   * A NOTA DA EQUIPA SOBRE ESTE PEDIDO.
   *
   * "O Sr. Olímpio Ramalhete pediu para esperar até segunda para tomar uma decisão;
   * se tivesse como colocarmos uma etiqueta no pedido dele ou uma anotação,
   * seria mais fácil." — 19-09-2026.
   *
   * É a MESMA coluna que o ecrã do pedido já escrevia, e não um campo novo:
   * duas notas sobre a mesma coisa acabam a dizer coisas diferentes, e a que
   * fica por ler é sempre a que tinha a informação.
   */
  notasInternas?: string | null;
  /** Quando o admin abriu o pedido depois de concluído. Null = por ver. */
  concluidoVistoEm: string | null;
  /** Quando o orçamento foi ao cliente (21-10-2026) — ver `orcamentoEnviadoCobre`. */
  propostaEnviadaEm?: string | null;
  /** d88: o envio automático das propostas ao cliente, numa linha (posta pela rota). */
  envioAutomatico?: string | null;
  /** d225: «O cliente ainda não recebeu as propostas — …» (a fila da ponte prova-o), posto pela rota. */
  propostasPorChegar?: string | null;
  /** d229: o cliente sem WhatsApp (ou sem telemóvel) — e se as mensagens seguem por email. */
  semWhatsApp?: string | null;
  /** d238: «Valoriza (veio por recomendação): pontualidade, … — «…»», posto pela rota. */
  oQueValoriza?: string | null;
  /** d25: propostas que a rotina não envia — o motivo e desde quando; a Mesa põe o selo às 3 h. */
  propostaComUmaPessoa?: { motivo: string; desde: string } | null;
  /** d62: a validade dos orçamentos ligada e o cliente respondeu — posto pela Mesa ao ler (`validadeNaMesa`). */
  validadeParada?: boolean;
  /** O valor único ao cliente, sem IVA (d39, 15-11-2026). */
  valorUnicoCliente?: number | null;
  valorUnicoEm?: string | null;
  /** O cliente aceitou o valor único (d39): a Vitória leu o «SIM», ou a equipa marcou-o. */
  valorUnicoAceite?: { em: string; por: string | null } | null;
  /** Numa mudança com parceiros escolhidos pelo cliente (d6): o resumo da escolha e o que a Mesa mostra. */
  escolhidosJson?: string | null;
  escolhidosNaMesa?: EstadoNaMesa | null;
  /** O custo real fora da grelha (d61, modo sombra): a etiqueta e os degraus. */
  foraDaGrelha?: EstadoForaDaGrelha | null;
  /** d128: a morada (ou a origem da mudança) acima do limite da zona — a borda âmbar e o ⚠. */
  foraDaZona?: ForaDaZona | null;
  /** Registado só com a zona (d69): «falta a rua», e se o cliente já aceitou e a Vitória já a pediu. */
  faltaARua?: { aceite: boolean; pedidaEm: string | null; passadaEm: string | null } | null;
  /**
   * A validade do link do cliente — que serve de MARCA DE VERSÃO.
   *
   * Cada token novo põe uma data nova, por isso duas datas diferentes são dois
   * tokens diferentes. É assim que o ecrã sabe que o link que tem na caixa foi
   * substituído por outro caminho, sem ninguém lhe dizer.
   */
  linkExpiraEm: string | null;
  createdAt: string;
  negociacoes: Negociacao[];
  /** O dia que o cliente pediu. */
  dataAgendada?: string | null;
  /** As horas previstas de um pedido por hora (mínimo 3) — 31-10-2026. */
  horasPrevistas?: number;
};

/** O dia do trabalho: o combinado com o profissional, ou o que o cliente pediu. */
function diaDoTrabalho(p: Pedido, n?: Negociacao | null): string | null {
  return n?.dataCombinada ?? p.negociacoes.find((x) => x.estado === "acordada")?.dataCombinada ?? p.dataAgendada ?? null;
}

/*
 * `quemNegoceia` mudou-se para `@/lib/quem-negoceia`.
 *
 * Aqui servia para desenhar dois grupos no ecra. A partir do momento em que a
 * CLYON pode CONFIRMAR um trabalho — o gesto que liberta o dinheiro do
 * profissional — a mesma regra passou a ser um portao no servidor. Um portao
 * que vive so no browser nao e um portao, e copiado em dois sitios acabaria
 * com o ecra a esconder um botao que a rota continuava a aceitar.
 */

// A etiqueta «de onde entrou» é partilhada com os Trabalhos CLYON (19-10-2026).

const ESTADO_CLS: Record<string, string> = {
  aberta: "bg-blue-500/15 text-blue-300",
  aguarda_contratacao: "bg-amber-500/15 text-amber-300",
  acordada: "bg-emerald-500/15 text-emerald-300",
  desistida: "bg-slate-700 text-slate-300",
  morta: "bg-slate-700 text-slate-400",
};

type PorPromover = {
  id: number;
  /** d128: a morada (ou a origem da mudança) acima do limite da zona — a borda âmbar e o ⚠. */
  foraDaZona?: ForaDaZona | null;
  serviceType: string | null;
  city: string | null;
  contactName: string | null;
  contactEmail: string | null;
  /**
   * Morada e código postal: só servem à busca do topo. O telemóvel também se
   * vê na linha, e abre o WhatsApp (26-10-2026).
   */
  contactPhone: string | null;
  address: string | null;
  postalCode: string | null;
  estimateTotal: string | null;
  /**
   * O que o cliente disse que conta pagar, COM IVA, e o equivalente do
   * profissional (01-10-2026). Mostra-se para quem envia poder escrevê-lo na
   * caixa do valor de partida — vazia, continua a valer a conta da CLYON.
   */
  valorDoClienteComIva?: string | null;
  valorDesejadoCliente?: string | null;
  urgency: string | null;
  createdAt: string;
  /** O estado: `precisa_info` = pergunta ao cliente por responder (d50). */
  status?: string | null;
  /** De onde entrou — WhatsApp, formulário, contactos, simulador… */
  origem?: string | null;
  /** Pelo trabalho todo, por carga ou por hora (22-10-2026). */
  baseDoPreco?: string | null;
  /** A nota do pedido — a mesma da Mesa e do ecrã do pedido (26-10-2026, d29). */
  notasInternas?: string | null;
  /**
   * O que falta para o pedido ficar completo, já contado no servidor
   * (`oQueFaltaNoPedido`) — 26-10-2026 (d31). Vazio = completo.
   */
  faltas?: ChaveDaFalta[];
  /** O estado dos lembretes do que falta (d71, 19-11-2026): «Lembrete 1/3 enviado a …». */
  lembreteDoQueFalta?: string | null;
  /** O envio automático aos parceiros (d87, 22-11-2026): porque não seguiu sozinho, a fila das 9h00, «enviaria a …». */
  envioAutomatico?: string | null;
};

/*
 * A MESA EM SEIS BLOCOS, POR DE QUEM É A VEZ.
 *
 * "Aqui também precisa de organização." Ele abriu as Negociações logo depois
 * de aprovar a Agenda e viu tudo junto: o cabeçalho, uma faixa verde, um
 * bloco âmbar enorme com a lista inteira dos pedidos do simulador, e só
 * depois os pedidos da plataforma, separados por linhas finas que nem sempre
 * apareciam. Não estava errado — estava empilhado.
 *
 * O eixo não muda: o que separa continua a ser DE QUEM É A VEZ, nunca a
 * origem ("pode mostrar a origem mas não separá-lo por isso") e nunca a data
 * (a idade só arruma os pedidos por promover, por dentro do bloco deles). O
 * que muda é a disposição, copiada do padrão que ele aprovou na Agenda: cada
 * estado é um bloco com título colado ao topo, contagem, uma linha a dizer o
 * que fazer com ele, e um cartão de totais em cima que serve de filtro. O que
 * já está feito nasce fechado.
 *
 * O TÍTULO APARECE SEMPRE, mesmo com um nível só. O separador antigo era "uma
 * linha a dizer o óbvio" e por isso só se desenhava com mais de um nível
 * (`comCoisas > 1`). O cabeçalho novo não é um separador: é um controlo que
 * abre e fecha, fica colado ao rolar e traz a contagem e a instrução — já não
 * é ruído, é o sítio onde se lê o que fazer. A regra `comCoisas > 1` fica no
 * `activosOrdenados` tal e qual, porque esse memo é a regra de ordenação da
 * mesa e está fixada por testes que lêem a fonte; o render deixou de desenhar
 * as entradas de separador que ele produz.
 *
 * As três frases dos níveis existem duas vezes de propósito: no memo (onde os
 * testes as procuram) e aqui (onde o render as lê). Uma fonte só obrigava a
 * mexer no memo, e o memo não se mexe.
 *
 * A caixa "Só o que precisa de atenção" da Agenda NÃO entra neste passo. Não
 * está no que ele enumerou, e ligada por omissão escondia os Contratados que
 * ele pediu para VER separados ("Temos que separar os pedidos já contratados
 * dos à espera de propostas"). Fica como pergunta a fazer-lhe; a receita, se
 * quiser: PRECISAM = [n1, porEnviar, n2] e a caixa desactivada enquanto há um
 * cartão escolhido.
 */
type ChaveDoBloco =
  | "porConfirmar"
  | "n1"
  | "aguardaCliente"
  | "porEnviar"
  | "n2"
  | "n3"
  | "concluidos"
  | "cancelados";
type Mostrar = "tudo" | "clyon" | "clientes";

/*
 * O CARTÃO-FILTRO DE CIMA — o mesmo desenho para o «Geral» e para cada bloco.
 *
 * `h-full` e a coluna com o número em baixo: numa grelha de linhas iguais,
 * um título que parte em duas linhas não desalinha os números dos vizinhos.
 */
function classeDoFiltro(escolhido: boolean, alarme: boolean): string {
  return `flex h-full flex-col justify-between gap-0.5 rounded-xl border px-3 py-1.5 text-left transition hover:border-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
    escolhido
      ? "border-cyan-400 bg-cyan-500/10 ring-1 ring-cyan-400/60"
      : alarme
        ? "border-ciano/50 bg-ciano/14"
        : "border-slate-700 bg-slate-950/50"
  }`;
}
const TITULO_DO_FILTRO = "text-[10px] font-semibold uppercase leading-snug tracking-wider text-slate-500";

/*
 * OS TRABALHOS DE VALOR FIXO NOS BLOCOS DA MESA — 20-10-2026 (a Mesa e os
 * Trabalhos CLYON num só, fase 2). Os sete blocos deles caem nos da Mesa pela
 * mesma pergunta — de quem é a vez: feito por confirmar, precisa de si
 * (escolher quem o faz, ou ninguém aceitou), à espera dos profissionais,
 * com quem o faça, concluídos; os arquivados ficam com os cancelados, onde
 * se restauram. «A aguardar cliente» recebe os que já têm a proposta no
 * cliente (21-10-2026, «Enviar proposta ao cliente» ou «Enviar pela CLYON»):
 * até ele responder, nada há a fazer cá dentro.
 */
// Desde 18-11-2026 (correcção da d55) a regra vive em `trabalho-clyon-na-mesa.ts`:
// um Trabalho CLYON já foi a alguém, e nunca cai nos «Orçamentos novos».
/** O que a regra dos blocos precisa de um Trabalho CLYON. */
function paraAMesa(t: TrabalhoClyon): TrabalhoClyonParaAMesa {
  return {
    arrumado: pedidoArrumado(t.estadoDoPedido),
    bloco: blocoDoTrabalho(t),
    fase: t.resumo.fase,
    propostaEnviadaEm: t.propostaEnviadaEm,
    precoAceiteEm: t.precoAceiteEm,
    clienteRespondeu: t.clienteRespondeu,
  };
}

const BLOCOS: Array<{
  chave: ChaveDoBloco;
  titulo: string;
  /** UMA frase a dizer o que fazer com o bloco. */
  dica: string;
  Icone: ComponentType<{ className?: string }>;
  /** A cor do título e do traço à esquerda — DUAS classes numa string, partidas no render. */
  cor: string;
  /** A cor do número no cartão de cima. */
  corDoNumero: string;
  /**
   * A COR DOS PEDIDOS DENTRO DO BLOCO — 03-10-2026.
   *
   * *«O "À espera de propostas" tem a cor azul clara no nome, mas os pedidos
   * estão com as mesmas cores do resto; vamos deixar com a mesma cor, assim
   * vemos melhor quando acaba uma secção e quando começa outra.»* A borda, o
   * traço à esquerda e um fundo levemente tingido, na cor do título.
   *
   * No mesmo dia, a paleta dele (`@theme` do globals.css): «Feitos» e «A
   * aguardar cliente» tinham fundos iguais, e «Precisa de si» e «Concluídos»
   * também. Cada bloco tem agora um tom seu — nenhum se repete — e o fundo é
   * o traço a 14 %, como a paleta manda.
   */
  corDoCartao: string;
  /** Fechado por omissão — o que já está feito não precisa de ocupar o ecrã. */
  fechadoPorOmissao?: boolean;
  /** A regra dos três modos do painel, num sítio só. */
  visivelEm: (mostrar: Mostrar) => boolean;
}> = [
  /*
   * A ORDEM DO PEDIDO, DO INÍCIO AO FIM — d147 (27-11-2026, dono): «Feitos, à
   * espera de confirmação · Orçamentos novos · À espera de propostas · A
   * aguardar cliente · Precisa de si · Contratados · Concluídos · Geral (em
   * último)». É este array que decide a ordem dos cartões de cima e dos blocos
   * por baixo; a regra de que bloco é cada pedido não muda.
   */
  /*
   * Primeiro de cima para baixo porque é o único nível onde a demora custa
   * dinheiro: há um profissional à espera de resposta, e um trabalho por
   * confirmar é dinheiro cativo. Até aqui vivia debaixo do bloco âmbar. (Dizia-se
   * «uma proposta expira em 48 horas» — já não expira, e a demora custa o mesmo:
   * o que se perde é o profissional, não a proposta.)
   */
  /*
   * TRABALHO FEITO NÃO É PROPOSTA POR RESPONDER — 17-09-2026.
   *
   * "Os trabalhos concluídos à espera de validação estão misturados com os à
   * espera dos clientes."
   *
   * Os dois precisavam dele, e por isso viviam no mesmo bloco — mas precisam
   * de COISAS DIFERENTES. Num, alguém tem de responder a uma proposta antes
   * de ela expirar. No outro, o trabalho já foi feito, o profissional já lá
   * esteve, e o que falta é o cliente reconhecê-lo para o dinheiro se
   * libertar. Misturados, a linha do #325 — «Trabalho feito por Manuel
   * Martins, falta confirmar 75 €» — lia-se como mais uma à espera de
   * resposta, e ficava para depois.
   *
   * PRIMEIRO DE TODOS, e é a única coisa que passa à frente do «Precisa de
   * si»: aqui está dinheiro de um profissional preso à espera de um gesto
   * que ninguém fez. Uma proposta que expira perde-se um negócio; isto
   * segura o que já foi ganho.
   */
  {
    chave: "porConfirmar",
    titulo: "Feitos, à espera de confirmação",
    dica:
      "O trabalho está feito e o dinheiro do profissional está preso até alguém o confirmar. Abra o pedido e confirme com o cliente, ou lembre-o. Se ele não disser nada, fica confirmado 7 dias depois do «Está feito».",
    Icone: CheckCircle2,
    cor: "text-ambar-texto border-ambar",
    corDoNumero: "text-ambar-texto",
    corDoCartao: "border-ambar/40 border-l-ambar bg-ambar/14",
    visivelEm: () => true,
  },
  /*
   * ── Do simulador, ainda fora da plataforma ─────────────────────────
   * Estes entraram pelo formulário de orçamento do site: têm estimativa,
   * não têm valor pedido pelo cliente, e nunca foram distribuídos. Um
   * profissional não os vê.
   *
   * Promover é decidido pedido a pedido, e não por omissão: quem
   * preencheu o simulador pediu um orçamento à CLYON, não pediu para
   * entrar num mercado — a partir daqui passa a receber propostas de
   * terceiros.
   *
   * Segundo de cima para baixo: é o maior e o mais colorido, mas espera
   * triagem, não um prazo. Não aparece no ecrã "clyon" — esse só vê o que
   * a CLYON já negoceia.
   */
  {
    chave: "porEnviar",
    /*
     * «POR DECIDIR» — 20-10-2026, a entrada única: o site, o WhatsApp e o
     * que se regista aqui chegam todos a este bloco, e decide-se o tipo —
     * valor fixo ou negociação. Era o «Por enviar», com a mesma regra (ainda
     * sem negociações). A chave fica, e com ela os testes e as cores.
     */
    titulo: "Orçamentos novos",
    dica:
      "Tudo o que entra — site, WhatsApp ou registado aqui — e ainda não foi a ninguém; um profissional não o vê. Decida o tipo: valor fixo (os profissionais só aceitam ou recusam; a taxa vai pelo escalão) ou negociação (vai aos profissionais para proporem, a partir da conta da CLYON ou do valor que escrever na caixa).",
    Icone: Send,
    cor: "text-magenta-texto border-magenta",
    corDoNumero: "text-magenta-texto",
    corDoCartao: "border-magenta/40 border-l-magenta bg-magenta/14",
    visivelEm: (mostrar) => mostrar !== "clyon",
  },
  {
    chave: "n2",
    titulo: "À espera de propostas",
    dica:
      "A bola está com os profissionais. Um pedido sem nenhuma proposta morre de silêncio — «porquê?» na linha diz quem foi alcançado; redistribua se ninguém foi notificado.",
    Icone: UserRound,
    cor: "text-azul-texto border-azul",
    corDoNumero: "text-azul-texto",
    corDoCartao: "border-azul/40 border-l-azul bg-azul/14",
    visivelEm: () => true,
  },
  /*
   * ── A BOLA ESTÁ COM O CLIENTE ──────────────────────────────────────
   *
   * "Vamos criar uma nova categoria que vai chamar-se «A aguardar
   * Cliente». Os pedidos que estão à espera de o cliente responder, hoje
   * estão em «Precisa de si», e vamos colocá-los aqui." — 23-09-2026.
   *
   * Tem toda a razão, e o próprio ecrã já o dizia por baixo do título:
   * «4 pedidos estão à espera de si» por cima de uma lista de treze. Os
   * outros nove não esperavam por ninguém de cá dentro — esperavam por
   * um cliente que tem email, recebeu o link, e responde sozinho.
   *
   * Um bloco chamado «Precisa de si» com nove linhas em que ele não
   * precisa de fazer nada ensina a ignorar o bloco. E o que se perde
   * nesse desconto é o dos outros quatro, onde a demora custa dinheiro.
   *
   * O QUE OS SEPARA é `quemNegoceia` — a mesma regra que decide se a
   * CLYON pode confirmar um trabalho em nome de alguém. Sem email, ou
   * registado pela equipa, a CLYON responde; com email, responde ele.
   *
   * NÃO ESTÁ PARADO, e é por isso que fica logo a seguir: há um
   * profissional do outro lado à espera. O que muda é o gesto — aqui
   * lembra-se o cliente, ali responde-se por ele.
   */
  {
    chave: "aguardaCliente",
    titulo: "A aguardar cliente",
    dica:
      "A proposta está em cima da mesa e é o cliente que responde — tem email e recebeu a ligação, ou a CLYON já lhe enviou o orçamento. Se estiver a demorar, lembre-o. Abrir o pedido mostra o que ele já recebeu.",
    Icone: UserRound,
    cor: "text-laranja-texto border-laranja",
    corDoNumero: "text-laranja-texto",
    corDoCartao: "border-laranja/40 border-l-laranja bg-laranja/14",
    visivelEm: () => true,
  },
  {
    chave: "n1",
    titulo: "Precisa de si",
    dica:
      `Nada avança sem si. ${A_PROPOSTA_VALE} Responda, ou feche o negócio, em nome do cliente, dentro do pedido. Em cima, o «Outro serviço» que já foi aos profissionais e ficou um dia sem propostas.`,
    Icone: Clock,
    cor: "text-ciano-texto border-ciano",
    corDoNumero: "text-ciano-texto",
    corDoCartao: "border-ciano/40 border-l-ciano bg-ciano/14",
    visivelEm: () => true,
  },
  /*
   * Continua VISÍVEL à entrada: ele pediu para os ver separados, não
   * escondidos. O QUANDO destes é pergunta da Agenda, não desta mesa.
   */
  {
    chave: "n3",
    titulo: "Contratados",
    dica:
      "Já têm quem faça — falta o trabalho acontecer. O dia e a hora vêem-se na Agenda; quando o profissional der o trabalho por feito, o pedido sobe para «Precisa de si».",
    Icone: Check,
    cor: "text-violeta-texto border-violeta",
    corDoNumero: "text-violeta-texto",
    corDoCartao: "border-violeta/40 border-l-violeta bg-violeta/14",
    visivelEm: () => true,
  },
  /*
   * Fechado por omissão, como os "Feitos" da Agenda — mas a pílula "N por
   * ver" fica no título, visível com o bloco fechado. É isso que torna o
   * fechar compatível com "caso o admin ainda não tenha aberto deve ficar
   * destacado": dinheiro que entrou merece ser visto, não descoberto por
   * acaso. Mostra os de todos os modos, como antes — a arrumação não é de
   * quem negoceia.
   */
  {
    chave: "concluidos",
    titulo: "Concluídos",
    dica:
      "Trabalhos confirmados e fechados. Um cartão em realce ainda não foi aberto desde a conclusão — abrir mostra as contas completas e apaga o realce.",
    Icone: CheckCircle2,
    cor: "text-esmeralda-texto border-esmeralda",
    corDoNumero: "text-esmeralda-texto",
    corDoCartao: "border-esmeralda/40 border-l-esmeralda bg-esmeralda/14",
    fechadoPorOmissao: true,
    visivelEm: () => true,
  },
  /*
   * OS CANCELADOS, EM BAIXO E EM CINZENTO.
   *
   * Não são concluídos — não houve trabalho nenhum — e não estão a correr,
   * porque já ninguém espera nada. Ficam à vista na mesma: o pedido não é
   * apagado, e daqui a um mês a pergunta "o que aconteceu ao #225?" tem de
   * ter resposta sem ir a base nenhuma. Nascem fechados pelo mesmo motivo
   * dos concluídos; mostram os de todos os modos.
   */
  {
    chave: "cancelados",
    titulo: SEPARADOR_DOS_CANCELADOS,
    dica:
      "Só aparecem a procurar: já não pedem nada. Abrir mostra o motivo e as propostas que chegaram a existir, e deixa reabrir; o histórico está também em «Todos os pedidos».",
    Icone: XCircle,
    cor: "text-ardosia-texto border-ardosia",
    corDoNumero: "text-ardosia-texto",
    corDoCartao: "border-ardosia/40 border-l-ardosia bg-ardosia/14",
    fechadoPorOmissao: true,
    visivelEm: () => true,
  },
];

export default function AdminNegociacoesPanel({
  mostrar = "tudo",
  podeApagar = true,
  podeOferecerTrabalhoClyon = false,
  eAdministrador = false,
  busca: buscaDeFora,
  onBusca,
  linhaDoPrecisaDeSi,
}: {
  /**
   * O «Precisa de si» (chips, sem valor há mais de 4 h, propostas há mais de
   * 24 h) — d142 (27-11-2026, dono): entra na linha discreta da Mesa, depois do
   * filtro, ao lado do «Do nosso lado». Vem de fora porque leva a outros ecrãs.
   */
  linhaDoPrecisaDeSi?: ReactNode;
  /**
   * A procura de «Pedidos», partilhada pelos três separadores — 19-10-2026.
   * Com ela, a caixa desta mesa não se desenha: escreve-se lá em cima.
   */
  busca?: string;
  onBusca?: (valor: string) => void;
  /**
   * Apagar é do administrador. O assistente vê a mesma mesa e arquiva; o
   * botão de apagar não lhe aparece — e o servidor recusava-o na mesma, mas
   * um botão que responde sempre "não" é um botão que não devia estar lá.
   */
  podeApagar?: boolean;
  /**
   * O «Trabalho CLYON» do «Por enviar» — 06-10-2026. Oferecer a valor fixo é
   * a rota dos Trabalhos CLYON, e um assistente só a tem com essa secção: as
   * contas antigas não chegam lá (decisão de 03-10-2026). Sem ela, o botão
   * não aparece, em vez de responder sempre «não».
   */
  podeOferecerTrabalhoClyon?: boolean;
  /** d5: o «Confirmei com o parceiro» dos dados de pagamento é só do administrador. */
  eAdministrador?: boolean;
  /*
   * O ecrã pode mostrar só metade do painel.
   *
   * As negociações da CLYON — pedidos de telefone, clientes sem email — são
   * trabalho DIÁRIO de quem opera: há propostas à espera de resposta nossa.
   * As dos clientes são vigilância. Misturadas num ecrã só, o que exige acção
   * vivia no meio do que não exige nenhuma — passaram a ecrãs separados no
   * menu, e o painel é o MESMO componente para não haver duas versões da
   * mesma lógica a divergirem.
   */
  mostrar?: "tudo" | "clyon" | "clientes";
}) {
  const { token, ready } = useAdminAuth();
  // Os métodos de pagamento da adjudicação, das Configs (27-10-2026).
  const { metodos: metodosDePagamento, lido: metodosLidos } = useMetodosDePagamento();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  // d64: os vários dias de cada pedido contratado (lidos pelo «Vários dias»), para a adjudicação.
  const [diasDosPedidos, setDiasDosPedidos] = useState<Record<number, DiaDoTrabalho[]>>({});
  const [aCarregar, setACarregar] = useState(true);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  /** O que correu bem e merece ser dito — hoje, só o pedido que se reabriu. */
  const [aviso, setAviso] = useState("");
  /**
   * Para onde o aviso leva, quando leva — hoje, só o pedido que passou a
   * Trabalho CLYON, que sai desta mesa e continua noutra página.
   */
  const [avisoLeva, setAvisoLeva] = useState<{ href: string; rotulo: string } | null>(null);
  /*
   * A FOTOGRAFIA ABRE POR CIMA, e não noutro separador.
   *
   * "Ao clicar em imagens para abrir não quero que abra uma nova janela."
   *
   * Cada prova aberta deixava um separador do domínio do armazenamento por
   * fechar, e voltar à mesa era procurá-la entre sete. O visor já existia — é
   * o mesmo que o profissional usa — e só faltava chamá-lo aqui.
   */
  const [aVer, setAVer] = useState<{ lista: string[]; i: number } | null>(null);
  const [linksEmClaro, setLinksEmClaro] = useState<Record<string, string>>({});
  /**
   * O pedido que está prestes a ser cancelado.
   *
   * ERA UM `window.prompt` COM O MOTIVO À MÃO. Escrever a razão dá trabalho
   * precisamente na hora em que se quer despachar, e um ano depois ninguém
   * consegue contar quantos pedidos se perderam por desistência — cada pessoa
   * escreveu a mesma coisa de maneira diferente. Passou a ser uma caixa com os
   * motivos em botões, e é a MESMA da agenda: cancelar num sítio ou no outro é
   * o mesmo gesto, e não duas versões da mesma pergunta.
   */
  const [aCancelar, setACancelar] = useState<Pedido | null>(null);
  /*
   * Quais as negociações abertas em ecrã.
   *
   * Era uma só de cada vez — abrir todas dava uma parede de valores onde não
   * se distinguia a que interessa. O problema é que a que interessa costuma
   * ser a que tem uma proposta à espera de resposta, e essa ficava fechada
   * como as outras: era preciso adivinhar em qual carregar.
   *
   * Agora as que esperam por nós abrem sozinhas, uma vez cada, e as outras
   * continuam fechadas. `jaAbertas` é o que impede a lista de se reabrir por
   * cima de quem acabou de a fechar — sem isso, cada actualização automática
   * de 60 segundos voltava a abrir tudo na cara de quem estava a ler.
   */
  const [abertas, setAbertas] = useState<Set<number>>(new Set());
  const jaAbertas = useRef<Set<number>>(new Set());
  const [porPromover, setPorPromover] = useState<PorPromover[]>([]);
  /** Os lembretes do que falta acabados nos últimos 7 dias (d71): cancelados pelo cliente ou arquivados sem resposta. */
  const [lembretesAcabados, setLembretesAcabados] = useState<Array<{ pedidoId: number; linha: string }>>([]);
  /** Qual dos pedidos esta aberto em detalhe, para editar. */
  const [aEditar, setAEditar] = useState<number | null>(null);
  /*
   * O editor DA PLATAFORMA, por cima do ecrã.
   *
   * "Abrir e editar tudo" abria o modal dos Pedidos — o painel do modelo
   * executante, com "Aceitar pedido" e preço final com IVA. A edição da
   * plataforma acontece no formulário da plataforma: os mesmos campos que os
   * profissionais leem, com re-localização da morada e alcance recalculado.
   * O título do cartão continua a abrir a ficha completa (com a Distribuição).
   */
  const [aEditarPlataforma, setAEditarPlataforma] = useState<number | null>(null);
  /*
   * A lista por profissional deixou de estar sempre aberta.
   *
   * Com quatro ainda se lia; com mil era uma parede — e a parede repetia-se
   * em cada pedido. Fecha-se por omissão atrás de um resumo, e abre-se
   * SOZINHA quando há uma proposta à espera de resposta: o que é accionável
   * não pode ficar atrás de um toque.
   */
  const [negociacoesVisiveis, setNegociacoesVisiveis] = useState<Set<number>>(new Set());
  /**
   * Os pedidos abertos em que se vêem também os profissionais sem proposta —
   * 23-10-2026: ficam no fim, atrás de «Ver todos».
   */
  const [semPropostaAVista, setSemPropostaAVista] = useState<Set<number>>(new Set());
  /** Os que estao com a caixa marcada, para apagar em conjunto. */
  const [marcados, setMarcados] = useState<Set<number>>(new Set());
  /*
   * UM BLOCO SÓ, quando se carrega no cartão de cima.
   *
   * Os cartões dos totais são filtros, como na Agenda: carregar em «Precisa
   * de si» deixa só esse bloco no ecrã, e carregar outra vez volta a mostrar
   * todos. Vive em `useState` de propósito — sobrevive ao `carregar(true)` de
   * 30 em 30 segundos e nunca é derivado de "há coisas à espera".
   */
  const [soOBloco, setSoOBloco] = useState<ChaveDoBloco | null>(null);
  /*
   * A BUSCA DA MESA — e procura mesmo em toda a mesa.
   *
   * "Crie uma barra de pesquisa para que eu possa pesquisar com número, nome
   * ou pedido. Até mesmo por morada ou região." — 13-09-2026.
   *
   * Havia uma busca, dentro do bloco «Por enviar», e o comentário dela dizia
   * porquê: «pô-la no topo da mesa prometia procurar em toda a mesa». A
   * objecção estava certa; a resposta a ela não é não haver busca no topo — é
   * a do topo cumprir o que promete. Esta atravessa os seis blocos, e a do
   * bloco saiu para não haver duas caixas a fazer coisas diferentes.
   *
   * ENQUANTO SE PROCURA, O FILTRO DOS CARTÕES CALA-SE. Quem escreve um número
   * de telefone não sabe — nem tem de saber — se aquele pedido está em «Precisa
   * de si» ou em «Concluídos». Uma busca que só olhasse para o bloco escolhido
   * dava «não encontrei» sobre um pedido que está ali à frente. Pela mesma
   * razão, um bloco fechado abre-se quando tem resultados.
   */
  // A tela vermelha dos trabalhos que ainda não estão na data — 14-10-2026.
  const { confirmarSeFuturo, aviso: avisoDeData } = useAvisoDeDataFutura();
  /*
   * A PROCURA É A DA BARRA DO TOPO — d79 (20-11-2026). A Mesa recebe-a do
   * painel (`busca`); noutro sítio (o ecrã antigo das negociações), lê-a do
   * `ProcuraGlobalContext`. A caixa que havia aqui saiu: uma barra só.
   */
  const daBarra = useProcuraDoBackoffice();
  const procuraDeFora = buscaDeFora !== undefined;
  const busca = procuraDeFora ? buscaDeFora : daBarra.termo;
  const setBusca = (v: string) => (procuraDeFora ? onBusca?.(v) : daBarra.mudar(v));
  /*
   * O FILTRO POR PROFISSIONAL: "" é toda a gente, e um número é o id do
   * profissional. Um pedido passa se esse profissional tiver uma negociação
   * nele — a proposta, a contratação, ou o trabalho feito.
   *
   * Manda sobre a mesa como a busca manda — os cartões contam só o que ele
   * deixa passar — e, como ela, traz a mesa inteira: os trabalhos de um
   * profissional não são só os dos sessenta pedidos mais recentes.
   */
  const [profissional, setProfissional] = useState("");
  /*
   * Já foi buscar a mesa inteira? Uma vez por sessão chega: procura-se várias
   * vezes seguidas, e ir buscar quinhentos pedidos a cada tecla era pôr o
   * ecrã a trabalhar contra quem escreve.
   */
  const [temTudo, setTemTudo] = useState(false);
  /*
   * A NOTA QUE ESTÁ A SER ESCRITA, e o pedido a que pertence.
   *
   * Uma de cada vez: num ecrã que se actualiza sozinho de trinta em trinta
   * segundos, duas caixas abertas é como se perde o que se estava a escrever.
   */
  const [notaAberta, setNotaAberta] = useState<number | null>(null);
  const [rascunhoDaNota, setRascunhoDaNota] = useState("");
  const [aGuardarNota, setAGuardarNota] = useState(false);
  /*
   * QUE BLOCOS ESTÃO ABERTOS — 18-11-2026 («mesa-so-pedidos-vivos»). Todos
   * nascem FECHADOS, com o título e o número: abrem-se por opção, e o que se
   * abriu fica lembrado neste navegador (`useAbertosLembrados`). Era só
   * «Concluídos» e «Cancelados» (`fechadoPorOmissao`) — agora é a regra de todos.
   */
  const { aberto: blocoAberto, alternar: alternarFechado } = useAbertosLembrados("clyon.mesa.blocos");
  const fechados = { has: (chave: ChaveDoBloco) => !blocoAberto(chave) };
  /*
   * A única porta para mudar o filtro. Limpa os marcados porque os cartões
   * dos blocos filtrados saem do DOM, e a barra não pode ficar a oferecer
   * Arquivar/Apagar sobre o que não se vê — "marcar o que não está no ecrã
   * seria apagar às escuras". Fechar um bloco pelo título NÃO limpa nada: é
   * o comportamento que já havia, com um Set só para toda a mesa.
   */
  function escolherBloco(chave: ChaveDoBloco | null) {
    setSoOBloco(chave);
    setMarcados(new Set());
  }
  /* Qual o link que acabou de ser copiado, para o botão o confirmar. */
  const [copiado, setCopiado] = useState<string | null>(null);
  /* A versão do link que temos em mão, por pedido — ver `linkExpiraEm`. */
  const [versaoDoLink, setVersaoDoLink] = useState<Record<string, string>>({});

  /*
   * O QUE CORREU MAL AO MANDAR O ORÇAMENTO, DITO NO CARTÃO.
   *
   * Isto vivia no `erro` geral, que se mostra no TOPO do painel. Quem carrega
   * em «Enviar orçamento» está a meio de uma lista de catorze pedidos, a
   * dezenas de linhas do topo: a explicação aparecia num sítio que ele não
   * estava a olhar, e o botão ficava com ar de não fazer nada.
   */
  const [avisoDoOrcamento, setAvisoDoOrcamento] = useState<Record<number, string>>({});

  /* A explicação do alcance, por pedido, quando alguém a pede. */
  const [alcances, setAlcances] = useState<Record<number, string>>({});

  /**
   * Porque é que este pedido chegou a tão poucos.
   *
   * Responde com a regra de HOJE, e não com a de quando o pedido saiu. É de
   * propósito: quem faz esta pergunta quer saber o que tem conserto agora —
   * aprovar aquele profissional, ou pedir-lhe a fatura, muda quem o recebe da
   * próxima. O histórico do envio guarda o que aconteceu na altura.
   */
  async function porquePoucos(pedidoId: number) {
    if (!token || alcances[pedidoId] === "a-ler") return;
    setAlcances((a) => ({ ...a, [pedidoId]: "a-ler" }));
    try {
      const res = await fetch(`/api/admin/negociacoes/alcance?pedidoId=${pedidoId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (!res.ok) {
        setAlcances((a) => ({ ...a, [pedidoId]: d.error ?? "Não foi possível calcular." }));
        return;
      }
      const chegam = d.elegiveis?.length ?? 0;
      const fora = (d.candidatos ?? 0) - chegam;
      setAlcances((a) => ({
        ...a,
        [pedidoId]:
          fora > 0 && d.porque
            ? `Hoje chegaria a ${chegam} de ${d.candidatos}. Os outros ${fora}: ${d.porque}.`
            : `Hoje chegaria a ${chegam} de ${d.candidatos} — não há ninguém de fora.`,
      }));
    } catch {
      setAlcances((a) => ({ ...a, [pedidoId]: "Erro de rede." }));
    }
  }
  const [aApagar, setAApagar] = useState(false);
  /*
   * Duas peças para a linha "actualizado há X": quando os dados foram lidos,
   * e um relógio que anda de meio em meio minuto. Sem o relógio, a frase
   * congelava em "agora" até algo mais fazer o ecrã redesenhar-se — e uma
   * frase que mente sobre a hora é pior do que frase nenhuma.
   */
  const [lidoEm, setLidoEm] = useState<number | null>(null);
  const [agoraParaOReloginho, setAgoraParaOReloginho] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgoraParaOReloginho(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const [recusados, setRecusados] = useState<Array<{ id: number; motivo: string }>>([]);

  /*
   * `silencioso` existe por uma razão concreta.
   *
   * Este painel devolve um spinner enquanto `aCarregar` for verdadeiro — e um
   * spinner no lugar do painel DESMONTA tudo o que está dentro dele, incluindo
   * o formulário de registar pedido e o resumo que ele acabou de mostrar.
   *
   * Resultado: criava-se um pedido, o resumo com o preço e o alcance aparecia
   * durante um instante, e desaparecia junto com o formulário. Quem carregou
   * no botão ficava a olhar para a lista sem saber se tinha corrido bem.
   *
   * Uma actualização que acontece POR CAUSA de uma acção do utilizador não
   * pode apagar o ecrã onde ele está. A lista renova-se por baixo; o que ele
   * está a ler fica.
   */
  /*
   * OS DE VALOR FIXO VÊM COM A MESA — 20-10-2026 (fase 2). Pela rota deles, e
   * só no ecrã inteiro e a quem os pode ver; entram nos mesmos blocos com a
   * etiqueta «Valor fixo» e as acções deles (`TrabalhoClyonComAccoes`).
   */
  const comValorFixo = podeOferecerTrabalhoClyon && mostrar === "tudo";
  const [trabalhosClyon, setTrabalhosClyon] = useState<TrabalhoClyon[]>([]);
  /** Ver só um tipo: os de valor fixo, ou as negociações. */
  const [tipo, setTipo] = useState<"todos" | "fixo" | "negociacao">("todos");
  /** O de valor fixo a abrir e a mostrar — o «Salte para um», e depois de restaurar. */
  const [abrirClyon, setAbrirClyon] = useState<number | null>(null);
  /** A negociação a passar a valor fixo — o formulário aberto no cartão (fase 4). */
  const [aFixar, setAFixar] = useState<number | null>(null);
  /** O passo da validade de cada orçamento no cliente (d62), pelo número do pedido. */
  const [validade, setValidade] = useState<Record<number, ValidadeNaMesa>>({});
  /**
   * d146 (27-11-2026): a última validade lida com sucesso. Uma leitura que falha
   * não apaga o «o cliente respondeu — é connosco»: sem isto, o pedido saltava
   * de «Precisa de si» para «A aguardar cliente» e voltava na leitura seguinte.
   */
  const ultimaValidade = useRef<{ ligado: boolean; pedidos: Record<number, ValidadeNaMesa> } | null>(null);
  /** O seguimento do cliente (d83): o «Falei com o cliente» e o passo, por pedido. */
  const [seguimentos, setSeguimentos] = useState<Record<number, SeguimentoNaMesa>>({});
  /** d138: os contratados sem dia (ou sem hora) — os de 4 dias ou mais vão vermelhos ao «Precisa de si». */
  const [semDia, setSemDia] = useState<Array<{ pedidoId: number; negociacaoId: number; semDia: SemDia }>>([]);
  /** d180: o que a Vitória fez (ou faria) em cada contratado sem dia ou com o dia passado. */
  const [vitoriaNosContratados, setVitoriaNosContratados] = useState<{ ligada: boolean; porPedido: Record<number, VitoriaNoContratadoNaMesa> }>({
    ligada: false,
    porPedido: {},
  });

  /** d5: «Confirmei com o parceiro» — o cliente passa a ver os dados de pagamento. */
  const confirmarDadosDePagamento = async (negociacaoId: number) => {
    if (!token) return;
    if (!window.confirm("Falou com o parceiro e ele confirmou estes dados de pagamento? O cliente passa a vê-los.")) return;
    setOcupado(`dados-${negociacaoId}`);
    setErro("");
    try {
      const r = await fetch("/api/admin/negociacoes/dados-de-pagamento", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ negociacaoId }),
      });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) setErro(j.error ?? "Não foi possível confirmar.");
      else await carregar(true);
    } finally {
      setOcupado(null);
    }
  };

  const carregar = useCallback(async (silencioso = false, tudo = false) => {
    if (!token) return;
    if (!silencioso) setACarregar(true);
    try {
      /*
       * COM BUSCA ESCRITA, A MESA INTEIRA.
       *
       * A busca filtra o que está carregado, e o que está carregado são os
       * mais recentes. Um trabalho contratado há dois meses não se encontrava
       * por número, por morada, nem por nada — não estava cá.
       */
      const res = await fetch(`/api/admin/negociacoes${tudo ? "?tudo=1" : ""}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Erro ao carregar.");
        return;
      }
      /*
       * A VALIDADE DOS ORÇAMENTOS — 18-11-2026 (d62): o passo de cada um em «A
       * aguardar cliente», e os que pararam (o cliente respondeu, com o
       * interruptor ligado) voltam a «Precisa de si». Em silêncio: sem ela, a
       * Mesa serve como antes.
       */
      let daValidade: Record<number, ValidadeNaMesa> = ultimaValidade.current?.pedidos ?? {};
      let validadeLigada = ultimaValidade.current?.ligado ?? false;
      try {
        const rv = await fetch("/api/admin/validade-dos-orcamentos", { headers: { Authorization: `Bearer ${token}` } });
        if (rv.ok) {
          const v = (await rv.json()) as { ligado?: boolean; pedidos?: ValidadeNaMesa[] };
          validadeLigada = v.ligado === true;
          daValidade = Object.fromEntries((v.pedidos ?? []).map((x) => [x.pedidoId, x]));
          ultimaValidade.current = { ligado: validadeLigada, pedidos: daValidade };
        }
      } catch {
        /* sem a validade nova, a última que se leu (d146) — ou a Mesa de sempre */
      }
      setValidade(daValidade);
      /*
       * O SEGUIMENTO DO CLIENTE — 21-11-2026 (d83): o «Falei com o cliente» e o
       * passo de cada pedido; os em curso saem da conta do «Precisa de si». Em
       * silêncio: sem ele, a Mesa serve como antes.
       */
      try {
        const rs = await fetch("/api/admin/seguimento-do-cliente", { headers: { Authorization: `Bearer ${token}` } });
        if (rs.ok) {
          const v = (await rs.json()) as { pedidos?: SeguimentoNaMesa[] };
          setSeguimentos(Object.fromEntries((v.pedidos ?? []).map((x) => [x.pedidoId, x])));
        }
      } catch {
        /* sem o seguimento, a Mesa de sempre */
      }
      // d138: os trabalhos sem dia. Em silêncio: sem eles, a Mesa de sempre.
      try {
        const rd = await fetch("/api/admin/trabalhos-sem-dia", { headers: { Authorization: `Bearer ${token}` } });
        if (rd.ok) setSemDia(((await rd.json()) as { trabalhos?: typeof semDia }).trabalhos ?? []);
      } catch {
        /* sem a lista, a Mesa de sempre */
      }
      // d180: a Vitória nos contratados (a linha e os botões). Em silêncio: sem ela, a Mesa de sempre.
      try {
        const rv = await fetch("/api/admin/vitoria-nos-contratados", { headers: { Authorization: `Bearer ${token}` } });
        if (rv.ok) {
          const v = (await rv.json()) as { ligada?: boolean; trabalhos?: VitoriaNoContratadoNaMesa[] };
          setVitoriaNosContratados({ ligada: v.ligada === true, porPedido: Object.fromEntries((v.trabalhos ?? []).map((x) => [x.pedidoId, x])) });
        }
      } catch {
        /* sem a linha da Vitória, a Mesa de sempre */
      }
      setPedidos(
        ((dados.pedidos ?? []) as Pedido[]).map((p) =>
          validadeLigada && daValidade[p.id]?.parado ? { ...p, validadeParada: true } : p,
        ),
      );
      if (tudo) setTemTudo(true);
      setLidoEm(Date.now());
      setErro("");

      // Os do simulador que ainda não são da plataforma. Falha em silêncio: é
      // uma lista de conveniência, não pode derrubar o painel todo.
      try {
        const r2 = await fetch("/api/admin/negociacoes/promover", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (r2.ok) {
          const d2 = await r2.json();
          setPorPromover(d2.pedidos ?? []);
          setLembretesAcabados(Array.isArray(d2.lembretesAcabados) ? d2.lembretesAcabados : []);
        }
      } catch {
        /* sem lista, o resto continua a servir */
      }

      // Os de valor fixo (20-10-2026). Também em silêncio: sem eles, as negociações servem.
      if (comValorFixo) {
        try {
          const r3 = await fetch(`/api/admin/trabalhos-clyon?outros=0${tudo ? "&tudo=1" : ""}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (r3.ok) setTrabalhosClyon((await r3.json()).trabalhos ?? []);
        } catch {
          /* sem eles, o resto continua a servir */
        }
      }
    } catch {
      setErro("Erro de rede.");
    } finally {
      if (!silencioso) setACarregar(false);
    }
  }, [token, comValorFixo]);

  /*
   * ACTUALIZAR SEM DAR POR ISSO.
   *
   * Trinta segundos, em silêncio: `carregar(true)` não acende estados de "a
   * carregar", por isso a lista não pisca nem salta e quem está a escrever
   * um valor num campo não o perde. O ciclo pára com o separador escondido e
   * vai buscar mal ele volte — e cala-se quando falha, porque uma falha de
   * rede a meio de uma actualização automática não é notícia para quem está
   * a trabalhar.
   *
   * É a mesma cadência do painel do profissional e da conta do cliente: as
   * três pontas da mesma negociação a ver o mesmo estado ao mesmo tempo.
   */
  /*
   * A BATIDA NÃO ENCOLHE A LISTA POR BAIXO DE QUEM ESTÁ A PROCURAR.
   *
   * Sem o `temTudo`, trinta segundos depois de escrever na caixa a mesa
   * voltava aos mais recentes e o pedido encontrado desaparecia do ecrã — sem
   * nada a explicar porquê.
   */
  /*
   * E PÁRA ENQUANTO ELE ESCREVE UMA NOTA.
   *
   * Sem isto, a lista renovava-se por baixo de uma frase a meio — e o que ele
   * estava a escrever voltava ao que estava.
   */
  useAutoRefresh(() => carregar(true, temTudo), { paused: notaAberta !== null });

  /**
   * GUARDAR A NOTA DE UM PEDIDO.
   *
   * Vai pela rota do pedido, que é a que o ecrã do detalhe já usa: é a mesma
   * coluna, e duas rotas a escrever o mesmo campo acabam com regras
   * diferentes sobre ele.
   *
   * A lista muda ANTES da rede responder. Quem escreve uma nota espera vê-la
   * ficar; meio segundo de espera lê-se como «não guardou». Se falhar, o
   * `carregar` do fim traz a de antes de volta.
   */
  async function guardarNota(id: number, texto: string) {
    if (!token) return;
    const limpo = texto.trim().slice(0, 500);
    setAGuardarNota(true);
    setErro("");
    setPedidos((lista) =>
      lista.map((p) => (p.id === id ? { ...p, notasInternas: limpo || null } : p)),
    );
    // E no «Orçamentos novos», que desenha a mesma nota (26-10-2026, d29).
    setPorPromover((lista) =>
      lista.map((p) => (p.id === id ? { ...p, notasInternas: limpo || null } : p)),
    );
    try {
      const res = await fetch(`/api/admin/pedidos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ notasInternas: limpo || null }),
      });
      if (!res.ok) setErro("Não foi possível guardar a nota.");
      setNotaAberta(null);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAGuardarNota(false);
      await carregar(true, temTudo);
    }
  }

  /**
   * A NOTA, PARA QUEM A DESENHA — os cartões da Mesa e as linhas do «Por
   * decidir» (26-10-2026, d29). O mesmo estado e o mesmo `guardarNota`: uma
   * aberta de cada vez, a batida parada enquanto se escreve, a mesma rota.
   */
  const notas: NotasDaMesa = {
    aberta: notaAberta,
    rascunho: rascunhoDaNota,
    aGuardar: aGuardarNota,
    escrever: setRascunhoDaNota,
    abrir: (id, texto) => {
      setRascunhoDaNota(texto);
      setNotaAberta(id);
    },
    fechar: () => setNotaAberta(null),
    guardar: (id, texto) => void guardarNota(id, texto),
  };

  /** Há quanto tempo o que está no ecrã foi lido da base. */
  const quandoFoiLido = (() => {
    if (!lidoEm) return "";
    const seg = Math.round((agoraParaOReloginho - lidoEm) / 1000);
    if (seg < 45) return "atualizado agora";
    const min = Math.round(seg / 60);
    return `atualizado há ${min} min`;
  })();

  useEffect(() => {
    if (ready && token) carregar();
  }, [ready, token, carregar]);

  // Abrir sozinha a negociação que está à espera de nós — uma vez por
  // negociação. Se o profissional contrapuser outra vez, o id é o mesmo e não
  // volta a abrir; o destaque no cartão continua lá a dizer que há resposta
  // por dar.
  useEffect(() => {
    const novas: number[] = [];
    for (const p of pedidos) {
      for (const n of p.negociacoes) {
        if (precisaDeSi(n) && !jaAbertas.current.has(n.id)) {
          jaAbertas.current.add(n.id);
          novas.push(n.id);
        }
      }
    }
    if (novas.length > 0) setAbertas((a) => new Set([...a, ...novas]));
  }, [pedidos]);

  function alternar(id: number) {
    setAbertas((a) => {
      const c = new Set(a);
      if (c.has(id)) c.delete(id);
      else c.add(id);
      return c;
    });
  }

  async function reenviar(
    chave: string,
    corpo: Record<string, unknown>,
  ): Promise<string | null> {
    if (!token) return null;
    setOcupado(chave);
    setErro("");
    try {
      const res = await fetch("/api/admin/negociacoes/reenviar", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(corpo),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível reenviar.");
        return null;
      }
      // Quando o email não sai, o token vem na resposta — é a única forma de
      // lá chegar, porque na base só existe o hash.
      if (dados.token) {
        setLinksEmClaro((l) => ({ ...l, [chave]: dados.token }));
        /*
         * Guardar QUAL a versão do link que temos na mão.
         *
         * Sem isto, a caixa mostrava um texto para sempre — e qualquer coisa
         * que rodasse o token noutro sítio deixava-a a mentir em silêncio. Foi
         * o que matou o link da D. Albertina: uma proposta da Sthefanny rodou o
         * token três horas antes de ele copiar o que estava no ecrã.
         */
        if (dados.expiraEm) {
          setVersaoDoLink((v) => ({ ...v, [chave]: String(dados.expiraEm) }));
        }
        return dados.token as string;
      }
      setLinksEmClaro((l) => {
        const c = { ...l };
        delete c[chave];
        return c;
      });
      return null;
    } catch {
      setErro("Erro de rede.");
      return null;
    } finally {
      setOcupado(null);
    }
  }

  /*
   * Abrir a página do pedido COMO O CLIENTE A VÊ.
   *
   * Não é uma pré-visualização desenhada à parte: é a página verdadeira,
   * `/pedido/[token]`, aberta noutro separador. Uma cópia "só para ver"
   * divergia da real na primeira alteração à página — e o que interessa é
   * ver EXACTAMENTE o que ele vê.
   *
   * O preço disto: o link é de uso rotativo, e gerar um novo INVALIDA o
   * anterior. Nos pedidos deste ecrã o cliente quase nunca tem link nenhum
   * (chegou por telefone) — mas quando tem, o botão avisa antes.
   */
  /**
   * O LINK PARA ELE MANDAR, e mais nada.
   *
   * "Sempre que clico em VER COMO CLIENTE ele abre para mim e deixa o link
   * visível. Eu copio e envio ao cliente, porém já não serve. Dê-me a opção
   * apenas de gerar link para enviar ao cliente."
   *
   * O link do cliente vive na base só em resumo criptográfico: o texto não se
   * recupera, e por isso QUALQUER pedido de link gera um novo e mata o
   * anterior. Isso é uma boa propriedade — serve para revogar um link
   * reencaminhado por engano — mas transformava «espreitar» num acto
   * destrutivo, e ninguém espera isso de um botão que se chama «ver».
   *
   * Foi o que aconteceu à D. Albertina do #234: ele abriu para conferir, o link
   * que lhe tinha mandado morreu, e ela respondeu «este link já não abre
   * nenhum pedido» — com uma proposta de 170 € à espera do outro lado.
   *
   * Aqui gera-se uma vez, com aviso, e copia-se para a área de transferência
   * no mesmo gesto. É o que ele faz a seguir, todas as vezes.
   */
  async function linkParaOCliente(p: Pedido) {
    const chave = `c${p.id}`;
    if (
      !window.confirm(
        `Gerar a ligação do pedido #${p.id} para mandar ao cliente?

` +
          `Se já lhe mandou uma ligação antes, essa continua a abrir o pedido — ` +
          `uma ligação nova não mata as anteriores (d161).

` +
          `O email não é enviado: a ligação fica aqui para copiar.`,
      )
    )
      return;

    const t = await reenviar(chave, { pedidoId: p.id, para: "cliente", paraCopiar: true });
    if (!t) return;

    /*
     * RECARREGAR, OU A CAIXA NUNCA APARECE.
     *
     * "Ele gera o link mas não disponibiliza aqui para copiar e enviar."
     *
     * A caixa só se mostra quando o marcador de versão que temos em mão bate
     * certo com o `linkExpiraEm` da lista. `reenviar` guarda o marcador NOVO —
     * mas a lista continuava com o `linkExpiraEm` ANTIGO, da última vez que
     * foi carregada. As duas datas nunca coincidiam, o ecrã concluía que o
     * link tinha morrido, e escondia exactamente aquilo que ele acabara de
     * gerar. Para sempre, a cada tentativa.
     *
     * O guarda continua a servir para o que foi feito — apanhar um token
     * rodado NOUTRO sítio. Só precisa de comparar com dados frescos.
     */
    await carregar(true);

    try {
      await navigator.clipboard.writeText(`${window.location.origin}/pedido/${t}`);
      setCopiado(chave);
      setTimeout(() => setCopiado((c) => (c === chave ? null : c)), 2500);
    } catch {
      /* Sem área de transferência, fica a caixa por baixo para copiar à mão. */
    }
  }

  /**
   * MANDAR O ORÇAMENTO AO CLIENTE, NUM GESTO.
   *
   * "Coloque nessa tela a opção de enviar o orçamento direto para o cliente."
   * — 11-09-2026, com uma conversa de WhatsApp aberta ao lado onde tinha
   * acabado de prometer resposta «até amanhã às 11h».
   *
   * A mensagem com as propostas já existia e já estava bem escrita, mas só
   * aparecia DEPOIS de carregar em «Link para o cliente», dentro de uma caixa
   * âmbar cujo título fala de emails que não saíram. Para a usar era preciso
   * gerar o link, encontrar a caixa, copiar o texto, abrir o WhatsApp, procurar
   * a conversa e colar. Seis passos, e metade destes clientes nem sequer tem
   * email — o do #303 está marcado «sem email» no próprio ecrã.
   *
   * Agora é um: monta a mensagem com as propostas e abre a conversa no
   * WhatsApp com tudo escrito. Ele lê, e carrega em enviar. (Até 03-10-2026
   * gerava também um link novo do pedido e punha-o na mensagem — ver o fim.)
   *
   * O QUE ISTO NÃO FAZ: não envia sozinho. O último toque é dele, dentro do
   * WhatsApp, com o texto à frente — uma mensagem a um cliente não sai desta
   * casa sem alguém a ter lido.
   *
   * ⚠️ O SEPARADOR ABRE-SE NO GESTO, E NÃO NO FIM.
   *
   * "Por que o botão «Enviar orçamento» não funciona?" — 21-09-2026.
   *
   * Fazia o trabalho todo e não se via nada. `window.open` só é permitido
   * enquanto o browser ainda se lembra do clique — cinco segundos —, e aqui
   * vinha DEPOIS de uma caixa de confirmação para ler e de duas idas ao
   * servidor, uma delas a recarregar a mesa inteira. Passado esse tempo o
   * Chrome recusa a janela em silêncio: nenhum separador, nenhum erro.
   *
   * E o pior não era o separador que faltava: o link do cliente JÁ tinha sido
   * rodado. Carregar parecia não fazer nada, e tinha feito exactamente a parte
   * destrutiva — o link que ele lhe mandara ontem passava a dar erro.
   *
   * Resolveu-se a 21-09-2026 abrindo um separador vazio no clique e levando-o
   * à conversa quando o link estava pronto. Desde 03-10-2026 nem isso: sem
   * link para gerar, não há ida nenhuma ao servidor — a mensagem monta-se
   * aqui, o separador abre já na conversa, no instante do clique, e o link do
   * cliente fica como estava. Se mesmo assim não abrir, diz-se no cartão, com
   * a mensagem copiada.
   */
  /** O orçamento foi ao cliente: passa a «A aguardar cliente» (21-10-2026). */
  async function marcarOrcamentoEnviado(p: Pedido) {
    if (!token) return;
    try {
      const res = await fetch("/api/admin/negociacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        // d91: o texto vai para o histórico dizer a variante A/B da mensagem das propostas.
        body: JSON.stringify({ accao: "orcamento_enviado", pedidoId: p.id, texto: textoDoOrcamento(p) }),
      });
      if (!res.ok) return;
      setAviso(`#${p.id}: orçamento enviado — fica em «A aguardar cliente».`);
      await carregar(true, temTudo);
    } catch {
      /* sem rede, fica onde estava — o «Já enviei» continua à mão */
    }
  }

  /** «O cliente pediu que procurássemos» (d6): o pedido feito por telefone ou WhatsApp, registado por quem o ouviu. */
  async function registarQueOClientePediu(p: Pedido) {
    if (!token) return;
    try {
      const res = await fetch("/api/admin/negociacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ accao: "cliente_pediu_mais_parceiros", pedidoId: p.id }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setErro(d.error ?? "Não foi possível registar.");
        return;
      }
      setAviso(`#${p.id}: registado que o cliente pediu à CLYON que procure mais parceiros.`);
      await carregar(true, temTudo);
    } catch {
      setErro("Erro de rede.");
    }
  }

  /** A mensagem do orçamento — a do link e a do «Enviar pela CLYON» (23-10-2026). */
  function textoDoOrcamento(p: Pedido, propostas = propostasParaOCliente(p.negociacoes)): string {
    /*
     * d88 (23-11-2026): a MESMA função com que a Vitória envia as propostas ao
     * cliente sozinha (`texto-do-orcamento-da-mesa.ts`) — o valor único (d39),
     * as propostas com a validade (d62), ou «Está combinado com…».
     */
    return textoDoOrcamentoDaMesa(p, new Date(), propostas);
  }

  /**
   * «ENVIAR PELA CLYON» — 23-10-2026, como nos Trabalhos CLYON: o mesmo
   * orçamento, pelo número da plataforma, e a conversa fica com a CLYON.
   */
  async function mandarPelaClyon(p: Pedido, outraVez = false): Promise<void> {
    if (!token) return;
    if (!outraVez && !window.confirm(`Enviar o orçamento do #${p.id} ao cliente, pelo WhatsApp da CLYON?\n\nA conversa fica com a CLYON.`)) return;
    setOcupado(`c${p.id}`);
    setErro("");
    try {
      const res = await fetch("/api/admin/negociacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          accao: "enviar_pela_clyon",
          pedidoId: p.id,
          // d161: o servidor faz o texto, fresco, na hora — este fica só de reserva.
          doServidor: true,
          texto: textoDoOrcamento(p),
          // Fechado, a mensagem diz «Está combinado com…»: não há orçamento à espera.
          marcarEnviado: !trabalhoFechado(p.negociacoes),
          outraVez,
        }),
      });
      const d = await res.json().catch(() => ({}));
      // Já foi há pouco (d47): pergunta-se, e só com o sim vai outra vez.
      if (res.status === 409 && d.jaEnviada === true && !outraVez) {
        setOcupado(null);
        if (window.confirm(String(d.error ?? "A proposta já foi ao cliente há pouco. Mandar outra vez?"))) {
          await mandarPelaClyon(p, true);
        }
        return;
      }
      if (!res.ok) {
        setErro(d.error ?? "Não foi possível enviar.");
        return;
      }
      setAviso(String(d.feito ?? `#${p.id}: orçamento enviado pela CLYON.`));
      await carregar(true, temTudo);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }

  /**
   * «ENVIAR ORÇAMENTO» — o texto vem SEMPRE do servidor, fresco (d161,
   * 29-11-2026, o #705).
   *
   * Montava-se aqui, com o que a Mesa tinha carregado. A 29-11 um separador
   * aberto antes da d152 mandou ao cliente o formato antigo — e sem a proposta
   * que tinha chegado 17 segundos antes. Agora o separador abre no clique
   * (vazio, para o browser não o recusar), o servidor lê o pedido da base nesse
   * instante, faz a mensagem com a função de sempre (`textoDoOrcamentoDaMesa`),
   * na língua do cliente, grava a lista que sai com os ids e marca o pedido
   * como enviado; o separador só leva ao WhatsApp o que o servidor devolveu.
   * Se o servidor falhar, não sai nada — nunca o texto deste separador.
   */
  async function enviarOrcamento(p: Pedido) {
    if (!token) return;
    const temTelemovel = linkDeWhatsApp(p.contactPhone, "-") != null;
    const janela = temTelemovel ? window.open("about:blank", "_blank") : null;
    setAvisoDoOrcamento((a) => {
      const c = { ...a };
      delete c[p.id];
      return c;
    });
    let dados: { texto?: string; error?: string } = {};
    let ok = false;
    try {
      const res = await fetch("/api/admin/negociacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ accao: "preparar_orcamento", pedidoId: p.id, marcarEnviado: janela != null }),
      });
      dados = (await res.json().catch(() => ({}))) as typeof dados;
      ok = res.ok && typeof dados.texto === "string" && dados.texto.trim().length > 0;
    } catch {
      dados = { error: "Erro de rede." };
    }

    if (!ok) {
      try {
        janela?.close();
      } catch {
        /* já fechou */
      }
      setAvisoDoOrcamento((a) => ({
        ...a,
        [p.id]: `Não saiu nada: ${dados.error ?? "o servidor não preparou o orçamento"}. Tente outra vez.`,
      }));
      return;
    }
    const texto = String(dados.texto);

    if (janela) {
      try {
        janela.opener = null;
      } catch {
        /* já abriu — é o que interessa */
      }
      janela.location.href = linkDeWhatsApp(p.contactPhone, texto) ?? "about:blank";
      setAviso(`#${p.id}: orçamento enviado — fica em «A aguardar cliente».`);
      await carregar(true, temTudo);
      return;
    }

    let copiou = false;
    try {
      await navigator.clipboard.writeText(texto);
      copiou = true;
    } catch {
      /* sem área de transferência: mostra-se a mensagem para copiar à mão */
    }
    setAvisoDoOrcamento((a) => ({
      ...a,
      [p.id]:
        (temTelemovel
          ? "O browser bloqueou o separador do WhatsApp. "
          : "Este cliente não tem um telemóvel que abra no WhatsApp. ") +
        (copiou ? "A mensagem ficou copiada — cole-a na conversa." : `Copie a mensagem:\n\n${texto}`),
    }));
  }

  /**
   * Espreitar o que o cliente vê — sem matar o link dele.
   *
   * Abre APENAS um link já gerado nesta sessão. Sem ele, deixou de gerar um
   * novo por conta própria: era esse o passo que apagava o link que o cliente
   * tinha na mão, e fazia-o em silêncio, ao carregar num botão que promete
   * mostrar e não mexer.
   */
  /*
   * `verComoCliente` saiu daqui, e não foi arrumação.
   *
   * Era uma função que só sabia dizer que não: abria a página se alguém já
   * tivesse gerado um link nesta sessão, e caso contrário explicava porque é
   * que não podia — porque gerar um link novo mata o do cliente.
   *
   * Deixou de haver nada para explicar. O botão é agora uma ligação para
   * `/admin/pedido/<id>`, que mostra a mesma vista sem token nenhum, provada
   * pela sessão de administrador. Ver deixou de custar o acesso de ninguém.
   */

  async function promover(pedidoId: number, valor?: string, profissionais?: number[]) {
    if (!token) return;
    setOcupado(`p${pedidoId}`);
    setErro("");
    try {
      const res = await fetch("/api/admin/negociacoes/promover", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        // Sem valor, a partida é a conta da CLYON, feita na rota; com valor,
        // é o que a mesa escreveu.
        body: JSON.stringify({ pedidoId, valor, profissionais }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível promover.");
        return;
      }
      /*
       * `receberam`, não `avisados`.
       *
       * Este ecrã dizia "não chegou a ninguém" sempre que o email falhava, e o
       * profissional estava com o trabalho aberto no painel dele. São duas
       * avarias diferentes e corrigem-se em sítios diferentes — uma é a regra
       * de alcance, a outra é o Resend.
       */
      if (dados.receberam === 0) {
        const motivos = Object.entries(dados.motivos ?? {})
          .filter(([, n]) => Number(n) > 0)
          .map(([m, n]) => `${m.replace(/_/g, " ")}: ${n}`)
          .join(", ");
        setErro(
          `Promovido, mas não chegou a nenhum de ${dados.candidatos} profissionais ativos.` +
            (motivos ? ` Motivos — ${motivos}.` : ""),
        );
      } else if (dados.avisados < dados.receberam) {
        setErro(
          `Chegou a ${dados.receberam} profissional(is), mas ${dados.receberam - dados.avisados} ` +
            `não recebeu o email de aviso. Tem o trabalho no painel e não sabe. Use "Reenviar".`,
        );
      }
      if (dados.link) {
        setLinksEmClaro((l) => ({ ...l, [`c${pedidoId}`]: dados.link.split("/pedido/")[1] }));
      }
      await carregar();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }

  /**
   * PASSOU A TRABALHO CLYON — 06-10-2026.
   *
   * «Vamos criar uma conexão dos trabalhos nas negociações com os Trabalhos
   * CLYON, assim poderemos enviar os trabalhos com valor fixo.» O pedido sai
   * do «Por enviar» (já tem a quem foi oferecido) e desta mesa inteira: é nos
   * Trabalhos CLYON que se escolhe quem o faz e se confirma — decisão dele, no
   * mesmo dia. O aviso diz o que aconteceu e leva lá.
   */
  async function trabalhoClyonOferecido(msg: string) {
    setErro("");
    // Fica nesta mesa desde 20-10-2026, com a etiqueta «Valor fixo» (fase 2).
    setAviso(`${msg} Fica aqui na Mesa, com a etiqueta «Valor fixo».`);
    setAvisoLeva(null);
    await carregar(true, temTudo);
  }

  /**
   * DESFAZER O CANCELAMENTO — 30-09-2026.
   *
   * «Esse pedido está nos cancelados por engano, como restauro ele?» Não
   * havia forma: cancelar era a única acção desta mesa sem volta. As
   * negociações voltam ao estado em que estavam, com as propostas, e ninguém
   * é avisado — como no cancelar. A regra está em `reabrirPedidoCancelado`.
   */
  async function desfazerCancelamento(p: Pedido) {
    if (!token) return;
    if (
      !window.confirm(
        `Reabrir o pedido #${p.id}?\n\n` +
          "As negociações que o cancelamento encerrou voltam ao estado em que estavam, " +
          "com as propostas. Ninguém é avisado.",
      )
    )
      return;
    setOcupado(`reabrir${p.id}`);
    setErro("");
    setAviso("");
    setAvisoLeva(null);
    try {
      const res = await fetch("/api/admin/negociacoes/desfazer-cancelamento", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pedidoId: p.id }),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível reabrir o pedido.");
        return;
      }
      setAviso(`Pedido #${p.id} reaberto. ${dados.resumo ?? ""}`.trim());
      await carregar(true);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }

  /**
   * Arquivar um pedido que nunca vai ser enviado.
   *
   * Arquivar e nao apagar, como accao normal do dia a dia. Um pedido arquivado
   * sai desta lista — `pedidosPorPromover` ja exclui o estado "arquivado" — e
   * continua a existir: daqui a tres meses ainda se sabe que houve um pedido de
   * moveis em Almada que ninguem enviou, e o historico do cliente nao muda.
   *
   * Apagar fica para o que nao devia ter existido, e por isso e o botao
   * pequeno e cinzento com a caixa de marcar.
   */
  async function arquivarPedido(id: number) {
    if (!token) return;
    // d54: o motivo é obrigatório — sem ele, não se arquiva.
    const motivo = await escolherMotivoDoFecho({ accao: "arquivar" });
    if (!motivo) return;
    setOcupado(`a${id}`);
    setErro("");
    try {
      const res = await fetch(`/api/admin/pedidos/${id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(motivo),
      });
      if (!res.ok) {
        const dados = await res.json().catch(() => ({}));
        setErro(dados.error ?? "Não foi possível arquivar.");
        return;
      }
      await carregar(true);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }

  /**
   * Arquivar varios de uma vez.
   *
   * Sequencial de proposito: sao pedidos individuais a rota de arquivar, e
   * vinte em paralelo num serverless partilhado e pedir throttling. Quem
   * arquiva um lote de vinte espera dois segundos; quem ve metade falhar em
   * paralelo nao sabe qual metade.
   */
  async function arquivarPedidos(ids: number[], motivoDado?: MotivoEscolhido): Promise<MotivoEscolhido | null> {
    if (!token || ids.length === 0) return motivoDado ?? null;
    // d54: o motivo é obrigatório — um só para o lote.
    const motivo = motivoDado ?? (await escolherMotivoDoFecho({ accao: "arquivar", quantos: ids.length }));
    if (!motivo) return null;
    setOcupado("lote-arquivar");
    setErro("");
    let falhados = 0;
    for (const id of ids) {
      try {
        const res = await fetch(`/api/admin/pedidos/${id}/reject`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(motivo),
        });
        if (!res.ok) falhados += 1;
      } catch {
        falhados += 1;
      }
    }
    if (falhados > 0) {
      setErro(`${falhados} de ${ids.length} pedido(s) não foram arquivados. Tente de novo os que ficaram.`);
    }
    await carregar(true);
    setOcupado(null);
    return motivo;
  }

  /**
   * Apagar pedidos por promover.
   *
   * Mesma rota que apaga os outros: os guardas vivem la — um pedido com
   * trabalho contratado por confirmar recusa-se a sair, e volta na lista de
   * `recusados` com o motivo.
   */
  async function apagarPedidos(ids: number[]) {
    if (!token || ids.length === 0 || !podeApagar) return;
    // d94: o motivo (opcional) vai na notificação aos profissionais que o tinham.
    const motivo = pedirMotivoAoApagar();
    if (motivo === null) return;
    setAApagar(true);
    setErro("");
    setRecusados([]);
    try {
      const res = await fetch("/api/admin/negociacoes/apagar", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ids, ...(motivo ? { motivo } : {}) }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível apagar.");
        setRecusados(dados.recusados ?? []);
        return;
      }
      setRecusados(dados.recusados ?? []);
      await carregar(true);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAApagar(false);
    }
  }

  /**
   * Um pedido fechado que o dono quer voltar a pôr à venda. Fica aqui, e não
   * num `confirm()` do browser, para a pergunta ter o nome do profissional e
   * o botão dizer o que faz.
   */
  const [reabrirPendente, setReabrirPendente] = useState<{
    pedidoId: number;
    nome: string;
  } | null>(null);

  async function redistribuir(pedidoId: number, reabrir = false, voltarAMandar?: number) {
    if (!token) return;
    setOcupado(`r${pedidoId}`);
    setErro("");
    setReabrirPendente(null);
    try {
      const res = await fetch("/api/admin/negociacoes/redistribuir", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          pedidoId,
          ...(reabrir ? { reabrir: true } : {}),
          ...(voltarAMandar ? { voltarAMandar } : {}),
        }),
      });
      const dados = await res.json();
      if (!res.ok) {
        /*
         * FECHADO COM ALGUÉM: em vez de um erro, uma pergunta — 21-09-2026.
         * A rota diz com quem está fechado e se se pode reabrir; o cartão
         * mostra o botão «Reabrir e redistribuir» só nesse caso.
         */
        if (res.status === 409 && dados.podeReabrir === true && typeof dados.fechadaCom === "string") {
          setReabrirPendente({ pedidoId, nome: dados.fechadaCom });
          return;
        }
        setErro(dados.error ?? "Não foi possível redistribuir.");
        return;
      }
      if (dados.receberam === 0) {
        // Sem isto, carregar no botão e não acontecer nada parecia avaria.
        // Os motivos vêm da mesma regra que decidiu, portanto são exactos.
        const motivos = Object.entries(dados.motivos ?? {})
          .filter(([, n]) => Number(n) > 0)
          .map(([m, n]) => `${m.replace(/_/g, " ")}: ${n}`)
          .join(", ");
        /*
         * ⚠️ «NINGUÉM NOVO» NÃO É «NINGUÉM».
         *
         * Esta frase dizia «continua sem chegar a ninguém de 9 profissionais
         * activos» quando o pedido estava nas mãos dos nove — só não havia
         * mais nenhum para acrescentar. Lia-se como avaria, e mandava alguém
         * procurar um problema que não existia.
         *
         * O resumo que vai para o histórico já distinguia as duas coisas há
         * dias; era só este ecrã que deitava fora o número.
         */
        const jaTinham = Number(dados.jaTinham ?? 0);
        setErro(
          jaTinham > 0
            ? `Nenhum profissional NOVO para avisar — ${jaTinham} já tinha(m) este pedido e não ` +
              `foi(ram) tocado(s).` + (motivos ? ` Dos restantes: ${motivos}.` : "")
            : `Continua sem chegar a ninguém de ${dados.candidatos} profissionais ativos.` +
              (motivos ? ` Motivos — ${motivos}.` : ""),
        );
      } else if (dados.avisados < dados.receberam) {
        setErro(
          `Chegou a ${dados.receberam} profissional(is), mas ${dados.receberam - dados.avisados} ` +
            `não recebeu o email de aviso. Use "Reenviar" na linha dele.`,
        );
      }
      await carregar();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }

  /*
   * Quem espera por nos sobe ao topo.
   *
   * A ordem era so por data. Um pedido de ha tres dias com uma proposta a
   * expirar ficava debaixo de dois pedidos novos sem nada por fazer — e as 48
   * horas passavam sem ninguem olhar.
   */
  /*
   * "À espera de SI" só é verdade nas negociações da CLYON — nas dos clientes
   * quem tem de responder é o cliente. No modo "clientes" o aviso não existe.
   */
  /*
   * O que a busca deixou passar. Sem termo escrito, é a mesa inteira — a busca
   * só filtra quando há o que procurar.
   *
   * O nome do profissional entra na procura: muita vez o que se tem em mão é
   * «quem é que estava a tratar do da senhora de Cascais».
   */
  const aProcurar = busca.trim().length > 0;

  /*
   * BASTA COMEÇAR A ESCREVER PARA A MESA INTEIRA VIR.
   *
   * "Não encontro esse trabalho." — o #298 estava contratado e por fazer, e
   * a mesa carrega os mais recentes: ele tinha caído do fim da lista, e a
   * busca só filtra o que está carregado.
   *
   * Uma vez por sessão, e não a cada tecla: quem procura escreve, apaga e
   * escreve outra vez, e cada uma dessas teclas seria uma viagem à base.
   */
  const aFiltrarProfissional = profissional !== "";

  useEffect(() => {
    if ((aProcurar || aFiltrarProfissional) && !temTudo && token) void carregar(true, true);
  }, [aProcurar, aFiltrarProfissional, temTudo, token, carregar]);

  /*
   * Os profissionais que o seletor oferece: os que têm negociação em algum
   * pedido carregado, por ordem alfabética. Tirados dos próprios pedidos e
   * não da lista de profissionais — um nome sem pedidos só daria mesa vazia.
   */
  const profissionaisNaMesa = useMemo(() => {
    const nomes = new Map<number, string>();
    for (const p of pedidos) {
      for (const n of p.negociacoes) {
        if (!nomes.has(n.providerId)) {
          nomes.set(n.providerId, n.profissionalNome || `Profissional #${n.providerId}`);
        }
      }
    }
    return [...nomes.entries()]
      .map(([id, nome]) => ({ id, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  }, [pedidos]);

  const pedidosNaMesa = useMemo(
    () =>
      (tipo === "fixo" ? [] : pedidos)
        .filter(
          (p) =>
            (!aFiltrarProfissional ||
              p.negociacoes.some((n) => n.providerId === Number(profissional))) &&
            (!aProcurar ||
              combinaComABusca(
                { ...p, profissionais: p.negociacoes.map((n) => n.profissionalNome) },
                busca,
              )),
        )
        .sort(porNumero),
    [pedidos, busca, aProcurar, profissional, aFiltrarProfissional, tipo],
  );
  /*
   * Os por enviar ainda não foram a profissional nenhum: com um profissional
   * escolhido, nenhum deles é dele.
   */
  const porPromoverNaMesa = useMemo(
    () =>
      // O «Orçamentos novos» ainda não tem tipo: com um escolhido, sai.
      aFiltrarProfissional || tipo !== "todos"
        ? []
        : (aProcurar
            ? porPromover.filter((p) => combinaComABusca(p, busca))
            : [...porPromover]
          ).sort(porNumero),
    [porPromover, busca, aProcurar, aFiltrarProfissional, tipo],
  );
  /** Os de valor fixo, com a mesma procura e o mesmo profissional. */
  const clyonNaMesa = useMemo(
    () =>
      tipo === "negociacao"
        ? []
        : trabalhosClyon.filter((t) => {
            const quem = quemEstaNoTrabalho(t);
            if (aFiltrarProfissional && !quem.some((n) => String(n.providerId) === profissional)) return false;
            return (
              !aProcurar ||
              combinaComABusca(
                {
                  id: t.pedidoId,
                  contactName: t.cliente,
                  contactPhone: t.telefone,
                  address: t.morada,
                  city: t.localidade,
                  serviceType: t.servico,
                  profissionais: quem.map((n) => n.profissional),
                },
                busca,
              )
            );
          }),
    [trabalhosClyon, busca, aProcurar, profissional, aFiltrarProfissional, tipo],
  );
  /** Os de valor fixo de cada bloco da Mesa, do mais recente para trás. */
  const clyonPorBloco = useMemo(() => {
    const m: Partial<Record<ChaveDoBloco, TrabalhoClyon[]>> = {};
    for (const t of [...clyonNaMesa].sort((a, b) => b.pedidoId - a.pedidoId)) {
      // Um cartão, um bloco (18-11-2026, correcção da d55): oferecido sem aceites
      // → «À espera de propostas»; aceites por escolher → «Precisa de si»; a
      // proposta no cliente → «A aguardar cliente»; o cliente respondeu mesmo →
      // «Precisa de si», com a etiqueta. Nunca nos «Orçamentos novos».
      const chave: ChaveDoBloco | null = blocoDoClyonNaMesa(paraAMesa(t));
      if (chave) (m[chave] ??= []).push(t);
    }
    return m;
  }, [clyonNaMesa]);
  const clyonDoBloco = (chave: ChaveDoBloco): TrabalhoClyon[] => clyonPorBloco[chave] ?? [];
  /** Os números dos de valor fixo — o lote trata-os pela rota deles. */
  const idsClyon = useMemo(() => new Set(trabalhosClyon.map((t) => t.pedidoId)), [trabalhosClyon]);
  /** Abre um de valor fixo e leva o ecrã até ele. */
  const irAoTrabalhoClyon = (id: number) => {
    setAbrirClyon(id);
    window.setTimeout(
      () => document.getElementById(`trabalho-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
      80,
    );
  };
  const encontrados = pedidosNaMesa.length + porPromoverNaMesa.length + clyonNaMesa.length;

  const ordenados = [...pedidosNaMesa].sort(
    (a, b) =>
      Number(b.negociacoes.some(precisaDeSi)) - Number(a.negociacoes.some(precisaDeSi)),
  );

  /*
   * Tres grupos, e nao uma lista so.
   *
   * Sao tres trabalhos diferentes, com donos diferentes:
   *
   *   · os da CLYON esperam por NOS — se ninguem responder, a proposta expira;
   *   · os dos clientes esperam pelo CLIENTE — intrometermo-nos e tirar-lhe a
   *     negociacao das maos;
   *   · os de baixo ainda nao sairam daqui — nao ha ninguem a espera de nada.
   *
   * Misturados numa lista unica ordenada por data, o primeiro grupo — o unico
   * onde a demora nos custa dinheiro — ficava indistinguivel dos outros.
   */
  /*
   * Os concluídos saem das listas de trabalho — já ninguém espera nada — e
   * ganham prateleira própria em baixo. Um que o admin ainda não tenha
   * ABERTO desde a conclusão fica em destaque: dinheiro que entrou merece
   * ser visto, não descoberto por acaso.
   */
  /*
   * SÓ PEDIDOS VIVOS NA MESA — 18-11-2026 («mesa-so-pedidos-vivos»). *«Na
   * Mesa só devem estar as coisas que ainda pedem a nossa atenção. Os pedidos
   * cancelados, arquivados ou apagados não devem aparecer lá.»* Só o
   * «cancelado» saía dos blocos vivos: um arquivado ou rejeitado caía em «À
   * espera de propostas». Agora os três (`pedidoArrumado`) vão para o bloco
   * dos cancelados, que só se desenha A PROCURAR — é lá que se encontra e se
   * reabre um pedido arrumado; o histórico continua em «Todos os pedidos». Um
   * apagado já não vem da base.
   */
  const cancelados = ordenados.filter((p) => pedidoArrumado(p.status));
  const concluidos = ordenados.filter((p) => !pedidoArrumado(p.status) && pedidoConcluido(p));
  const activos = ordenados.filter(
    (p) => !pedidoArrumado(p.status) && !pedidoConcluido(p),
  );
  const concluidosPorVer =
    concluidos.filter((p) => !p.concluidoVistoEm).length +
    clyonDoBloco("concluidos").filter((t) => !t.concluidoVistoEm).length;
  const daClyon = activos.filter((p) => quemNegoceia(p) === "clyon");
  const dosClientes = activos.filter((p) => quemNegoceia(p) === "cliente");

  /*
   * A LISTA ÚNICA, POR NÍVEL DE QUEM ESPERA.
   *
   * `daClyon` e `dosClientes` continuam a existir — as contagens do topo e o
   * atalho "está à espera de si" lêem-nos — mas deixaram de desenhar duas
   * listas. O que separa agora é de quem é a vez:
   *
   *   1. Precisa de si — há uma proposta pendente e a CLYON é que responde,
   *      OU um trabalho já executado à espera de ser confirmado. É o único
   *      nível onde a demora custa dinheiro: há um profissional à espera de
   *      resposta, e um trabalho por confirmar é dinheiro que fica cativo e um
   *      profissional que já lá foi e ainda não recebeu.
   *   2. À espera de propostas — o pedido saiu e ainda ninguém fechou nada.
   *      É o nível que pode morrer de silêncio: se os profissionais não
   *      responderem, o cliente fica sem resposta e nós não damos por isso.
   *   3. Contratados — já tem profissional e valor fechados; falta o trabalho
   *      acontecer. Não há nada a fazer senão esperar pelo dia.
   *
   * "Temos que separar os pedidos já contratados dos à espera de propostas."
   *
   * Os dois estavam juntos em "A correr" porque nos dois a bola está do outro
   * lado — mas o outro lado não é o mesmo. Num deles o pedido pode morrer
   * sozinho por falta de resposta; no outro está tudo combinado e só falta a
   * data chegar. Misturados, um #242 à espera de dois profissionais lia-se
   * igual a um #239 já fechado com a TRSul, e o que precisava de vigilância
   * desaparecia no meio do que não precisava de nada.
   *
   * Dentro de cada nível, do número mais alto para o mais baixo — ver
   * `porNumero`.
   */
  const activosOrdenados = useMemo(() => {
    const visiveis =
      mostrar === "clyon" ? daClyon : mostrar === "clientes" ? dosClientes : activos;

    /*
     * Os que precisam dele partem-se em dois — ver a nota do bloco
     * `porConfirmar`. Um pedido com as duas coisas a acontecer ao mesmo tempo
     * fica no dos feitos: é lá que está o dinheiro preso.
     */
    const precisamDeSi = visiveis.filter((p) => p.negociacoes.some(precisaDeSi)).sort(porNumero);
    // Passados dois dias sem confirmação, sobem ao topo do bloco (27-10-2026).
    const porConfirmar = atrasadosPrimeiro(
      precisamDeSi.filter((p) => p.negociacoes.some(esperaConfirmacao)),
      diasDoFeito,
    );
    const semConfirmar = precisamDeSi.filter((p) => !p.negociacoes.some(esperaConfirmacao));
    /*
     * E AGORA PARTEM-SE OUTRA VEZ, por quem tem de responder.
     *
     * Ver a nota do bloco `aguardaCliente`: uma proposta em cima da mesa
     * espera por alguém, e esse alguém nem sempre é a CLYON. Quando o cliente
     * tem email, recebeu o link e responde sozinho — intrometermo-nos é
     * tirar-lhe a negociação das mãos.
     *
     * Os FEITOS ficam de fora desta divisão de propósito. Ali há dinheiro de
     * um profissional preso, e quem tem de o libertar é o cliente na mesma —
     * mas é um bloco com urgência própria e não se lhe mexe.
     */
    // E o orçamento que a CLYON já mandou: espera-se pelo cliente (21-10-2026).
    const precisam = semConfirmar.filter((p) => quemNegoceia(p) === "clyon" && !orcamentoEnviadoCobre(p));
    const aguardaCliente = semConfirmar.filter((p) => quemNegoceia(p) !== "clyon" || orcamentoEnviadoCobre(p));
    // As horas contestadas (31-10-2026) precisam sempre de si, seja quem for que negoceia.
    for (const p of aguardaCliente.filter(comHorasEmDisputa)) {
      precisam.push(p);
      aguardaCliente.splice(aguardaCliente.indexOf(p), 1);
    }
    const restantes = visiveis.filter((p) => !p.negociacoes.some(precisaDeSi));
    /* Fechado com alguém é outra coisa: já não se espera proposta nenhuma. */
    const contratados = restantes
      .filter((p) => p.negociacoes.some((n) => n.estado === "acordada"))
      .sort(porNumero);
    const aoAr = restantes
      .filter((p) => !p.negociacoes.some((n) => n.estado === "acordada"))
      .sort(porNumero);

    const comCoisas = [precisam, aguardaCliente, aoAr, contratados].filter(
      (l) => l.length > 0,
    ).length;

    type Entrada = {
      chave: string;
      separador: boolean;
      titulo?: string;
      quantos?: number;
      nota?: string;
      tom?: string;
      pedido?: Pedido;
    };
    const saida: Entrada[] = [];
    const bloco = (
      chave: string,
      titulo: string,
      nota: string,
      tom: string,
      lista: Pedido[],
    ) => {
      if (lista.length === 0) return;
      // O separador só aparece quando há mais do que um nível para separar:
      // com uma lista só, uma linha a dizer o óbvio é ruído.
      if (comCoisas > 1) {
        saida.push({ chave, separador: true, titulo, quantos: lista.length, nota, tom });
      }
      for (const p of lista) saida.push({ chave: `p${p.id}`, separador: false, pedido: p });
    };
    // "Resposta" ficou curto: um trabalho já feito não espera uma resposta,
    // espera que alguém o reconheça e liberte o dinheiro. As duas coisas
    // param aqui à espera dele, e a nota tem de as caber às duas.
    bloco(
      "porConfirmar",
      "Feitos, à espera de confirmação",
      "o trabalho está feito — falta confirmar para o dinheiro sair",
      "text-ambar-texto",
      porConfirmar,
    );
    bloco("n1", "Precisa de si", "nada avança sem si", "text-ciano-texto", precisam);
    bloco(
      "aguardaCliente",
      "A aguardar cliente",
      "a bola está com o cliente — ele responde pela ligação",
      "text-laranja-texto",
      aguardaCliente,
    );
    bloco("n2", "À espera de propostas", "a bola está com os profissionais", "text-azul-texto", aoAr);
    bloco(
      "n3",
      "Contratados",
      "já têm quem faça — falta o trabalho acontecer",
      "text-violeta-texto",
      contratados,
    );
    return saida;
  }, [activos, daClyon, dosClientes, mostrar]);

  /*
   * OS BLOCOS DERIVAM-SE DO MEMO, SEM REPETIR A ORDENAÇÃO.
   *
   * O `activosOrdenados` é a regra de ordenação da mesa e está fixada por
   * testes que lêem a fonte — aqui só se distribui o que ele já ordenou. Mas
   * é preciso recontar o nível de cada pedido cá fora: com um nível só o memo
   * não emite separador (`comCoisas > 1`), e os cartões de cima precisam das
   * três contagens na mesma. `nivelDe` usa as DUAS mesmas condições do memo,
   * pela mesma ordem, e tem de andar a par com ele.
   */
  function nivelDe(p: Pedido): "porConfirmar" | "n1" | "aguardaCliente" | "n2" | "n3" {
    // Os feitos primeiro, e na mesma ordem do memo acima — as duas listas têm
    // de andar a par, senão os cartões de cima contam uma coisa e os blocos
    // mostram outra.
    if (p.negociacoes.some(esperaConfirmacao)) return "porConfirmar";
    // As horas contestadas são sempre connosco (31-10-2026), como no memo.
    if (comHorasEmDisputa(p)) return "n1";
    if (p.negociacoes.some(precisaDeSi)) {
      // A mesma divisão do memo, pela mesma razão: a proposta espera por
      // alguém, e esse alguém nem sempre somos nós.
      return quemNegoceia(p) === "clyon" && !orcamentoEnviadoCobre(p) ? "n1" : "aguardaCliente";
    }
    if (p.negociacoes.some((n) => n.estado === "acordada")) return "n3";
    return "n2";
  }
  const porNivel: Record<"porConfirmar" | "n1" | "aguardaCliente" | "n2" | "n3", Pedido[]> = {
    porConfirmar: [],
    n1: [],
    aguardaCliente: [],
    n2: [],
    n3: [],
  };
  /*
   * O «OUTRO SERVIÇO» SEM PROPOSTAS SOBE A «PRECISA DE SI» — 31-10-2026 (d6
   * de 30-10); desde 18-11-2026 (dono) já não volta aos «Orçamentos novos»,
   * que ficam só com o que ainda não foi a ninguém. Foi aos profissionais e
   * passou um dia sem ninguém propor: sai de «À espera de propostas» e fica em
   * cima no «Precisa de si», com a nota e o cartão dele (Redistribuir, a
   * Ficha, Passar a valor fixo). A regra é `outroSemPropostas`; o relógio é o
   * da última leitura.
   */
  const outrosSemPropostas: Pedido[] = [];
  const relogioDoOutro = lidoEm != null ? new Date(lidoEm) : null;
  for (const e of activosOrdenados) {
    // A ordem interna — mais recente primeiro — vem preservada do memo; as
    // entradas de separador continuam a ser produzidas e deixam de ser desenhadas.
    if (!e.separador && e.pedido) {
      const nivel = nivelDe(e.pedido);
      if (nivel === "n2" && relogioDoOutro && outroSemPropostas(e.pedido, relogioDoOutro)) {
        outrosSemPropostas.push(e.pedido);
      } else porNivel[nivel].push(e.pedido);
    }
  }
  /*
   * O SEGUIMENTO DO CLIENTE — 21-11-2026 (d83). Os pedidos do «Precisa de si»
   * (as negociações, os «outro serviço» sem propostas e os Trabalhos CLYON)
   * têm o «Falei com o cliente». Os que têm o seguimento a correr não contam
   * como «à espera de nós» até o cliente responder ou o ciclo fechar: ficam no
   * bloco, numa linha «Em seguimento · N», para não desaparecerem.
   */
  const idsDoPrecisaDeSi = new Set<number>([
    ...porNivel.n1.map((p) => p.id),
    ...outrosSemPropostas.map((p) => p.id),
    ...clyonDoBloco("n1").map((t) => t.pedidoId),
  ]);
  const emSeguimento = (id: number) => seguimentos[id]?.emCurso === true;
  const emSeguimentoNoN1 = [...idsDoPrecisaDeSi].filter(emSeguimento);
  /*
   * d83 v2 (22-11-2026): os mesmos pedidos, para o «Do nosso lado» do topo —
   * as conversas deles, os preços e as propostas por enviar e os escolhidos sem
   * resposta deixam de contar como «à espera de nós» (`semOsEmSeguimento`).
   */
  const pedidosEmSeguimento = Object.values(seguimentos)
    .filter((s) => s.emCurso)
    .map((s) => ({ pedidoId: s.pedidoId, marcadoEm: s.marcadoEm ?? "" }));
  /** No «Precisa de si», os em seguimento vão para o fim do bloco, por baixo da linha «Em seguimento · N». */
  const comOsEmSeguimentoNoFim = (chave: string, itens: Array<{ id: number; el: ReactNode }>): ReactNode[] => {
    if (chave !== "n1" || emSeguimentoNoN1.length === 0) return itens.map((x) => x.el);
    return [
      ...itens.filter((x) => !emSeguimento(x.id)).map((x) => x.el),
      <p key="em-seguimento" className="pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        Em seguimento · {emSeguimentoNoN1.length}
        <span className="ml-2 font-normal normal-case tracking-normal text-slate-500">
          a Vitória fala com o cliente — voltam a contar quando ele responder ou o ciclo fechar
        </span>
      </p>,
      ...itens.filter((x) => emSeguimento(x.id)).map((x) => x.el),
    ];
  };
  const comOSeguimento = (id: number, onde: "pedido" | "clyon") => (
    <SeguimentoDoCliente
      key={`seguimento-${onde}-${id}`}
      pedidoId={id}
      estado={seguimentos[id]}
      comBotao={idsDoPrecisaDeSi.has(id)}
      onFeito={(texto) => {
        setAviso(texto);
        void carregar(true, temTudo);
      }}
      onErro={setErro}
    />
  );
  const comAVitoria = (id: number) => (
    <VitoriaNoContratado
      key={`vitoria-${id}`}
      estado={vitoriaNosContratados.porPedido[id]}
      ligada={vitoriaNosContratados.ligada}
      onFeito={(texto) => {
        setAviso(texto);
        void carregar(true, temTudo);
      }}
      onErro={setErro}
    />
  );
  /*
   * OS FEITOS HÁ DOIS DIAS OU MAIS — 27-10-2026. É o que faz o selo do bloco
   * passar a alerta: dinheiro de um profissional preso há dias.
   */
  const feitosPorConfirmar = [
    ...porNivel.porConfirmar.map((p) => ({ chave: `p${p.id}`, id: p.id, quem: p.contactName, dias: diasDoFeito(p), clyon: false })),
    ...clyonDoBloco("porConfirmar").map((t) => ({ chave: `c${t.pedidoId}`, id: t.pedidoId, quem: t.cliente, dias: diasDoFeitoClyon(t), clyon: true })),
  ];
  const feitosOrdenados = atrasadosPrimeiro(
    [...feitosPorConfirmar].sort(porNumero),
    (f) => f.dias,
  );
  const feitosAtrasados = feitosPorConfirmar.filter((f) => passouDoPrazo(f.dias)).length;
  /** d138: sem dia há 4 dias ou mais — vermelhos no «Precisa de si», do mais antigo para o mais recente. */
  const semDiaVermelhos = semDia.filter((x) => x.semDia.vermelho);

  /*
   * OS ATALHOS SÃO O PRÓPRIO BLOCO, e não uma segunda conta parecida.
   *
   * Era uma filtragem à parte, sobre `pedidosNaMesa`, com as condições
   * escritas outra vez à mão. Duas contas para a mesma lista divergem sempre,
   * e esta já divergia: o bloco sai de `visiveis`, que exclui os concluídos e
   * os cancelados, e a dos chips não os excluía. Um pedido concluído com uma
   * negociação ainda aberta aparecia como atalho para um cartão que não está
   * ali — e o atalho aterrava no vazio.
   *
   * Assim não há divergência possível: são o mesmo array.
   */
  const aEsperar = mostrar === "clientes" ? [] : porNivel.n1;
  /*
   * OS ATALHOS SEM OS EM SEGUIMENTO — d83 v2 (22-11-2026). «Salte para um»
   * é o que espera por nós; um pedido com o seguimento a correr está na linha
   * «Em seguimento · N» do bloco e não na conta dele, e por isso também não
   * aqui. Quando o cliente responde, ou o ciclo pára, volta a ser atalho.
   */
  const atalhosDoN1 = aEsperar.filter((p) => !emSeguimento(p.id));
  const atalhosClyonDoN1 = clyonDoBloco("n1").filter((t) => !emSeguimento(t.pedidoId));
  /*
   * Concluídos e Cancelados não filtram por `mostrar` — mostram os de todos
   * os modos, como já faziam. A arrumação não é de quem negoceia.
   */
  function pedidosDoBloco(chave: Exclude<ChaveDoBloco, "porEnviar">): Pedido[] {
    if (chave === "concluidos") return concluidos;
    if (chave === "cancelados") return cancelados;
    return porNivel[chave];
  }
  function quantosNoBloco(chave: ChaveDoBloco): number {
    return chave === "porEnviar"
      ? porPromoverNaMesa.length
      : pedidosDoBloco(chave).length + clyonDoBloco(chave).length + (chave === "n1" ? outrosSemPropostas.length : 0) -
          // d83: os que estão em seguimento não contam como «à espera de nós» (d146: o «+» da d140b contava-os duas vezes).
          (chave === "n1" ? emSeguimentoNoN1.length : 0);
  }
  /*
   * Os cancelados saem da Mesa (18-11-2026, «mesa-so-pedidos-vivos»): o bloco
   * só se desenha a procurar, para encontrar e reabrir um pedido arrumado. Não
   * conta no «Geral» nem tem cartão em cima.
   */
  const blocosDoModo = BLOCOS.filter((b) => b.visivelEm(mostrar) && (b.chave !== "cancelados" || aProcurar));
  /*
   * A procurar, mostram-se todos os blocos: o filtro dos cartões esconderia o
   * pedido que se está a procurar, e quem escreve um telefone não sabe em que
   * bloco ele caiu.
   */
  const blocosVisiveis =
    soOBloco && !aProcurar ? blocosDoModo.filter((b) => b.chave === soOBloco) : blocosDoModo;

  /*
   * A REDE DA MESA — d110 (24-11-2026, o #658): «1 pedido em toda a mesa» e
   * todos os blocos a 0. O que a Mesa conta (o que carregou e a busca deixou
   * passar; os arrumados só a procurar, como o bloco deles) compara-se com o
   * que os blocos desenham, pelas MESMAS listas dos blocos; o que sobra vai
   * para a linha «Sem bloco — ver», e entra no «Geral». Só no ecrã inteiro
   * («tudo»): os outros modos mostram metade da mesa de propósito.
   */
  const idsDe = (l: ReadonlyArray<{ id: number }>) => l.map((p) => p.id);
  const idsClyonDe = (chave: ChaveDoBloco) => clyonDoBloco(chave).map((t) => t.pedidoId);
  const semBloco =
    mostrar !== "tudo"
      ? []
      : pedidosSemBloco(
          [
            ...idsDe(pedidosNaMesa.filter((p) => aProcurar || !pedidoArrumado(p.status))),
            ...idsDe(porPromoverNaMesa),
            ...clyonNaMesa
              .filter((t) => aProcurar || blocoDoClyonNaMesa(paraAMesa(t)) !== "cancelados")
              .map((t) => t.pedidoId),
          ],
          {
            porEnviar: idsDe(porPromoverNaMesa),
            porConfirmar: [...idsDe(porNivel.porConfirmar), ...idsClyonDe("porConfirmar")],
            n1: [...idsDe(porNivel.n1), ...idsDe(outrosSemPropostas), ...idsClyonDe("n1")],
            aguardaCliente: [...idsDe(porNivel.aguardaCliente), ...idsClyonDe("aguardaCliente")],
            n2: [...idsDe(porNivel.n2), ...idsClyonDe("n2")],
            n3: [...idsDe(porNivel.n3), ...idsClyonDe("n3")],
            concluidos: [...idsDe(concluidos), ...idsClyonDe("concluidos")],
            ...(aProcurar ? { cancelados: [...idsDe(cancelados), ...idsClyonDe("cancelados")] } : {}),
          },
        );

  /*
   * O cartao de um pedido, desenhado uma vez e usado nos dois grupos.
   *
   * Estava dentro do `.map()` da lista unica. Ao separar as negociacoes da
   * CLYON das dos clientes, o mesmo desenho passou a ser preciso em dois
   * sitios — e duas copias do mesmo JSX divergem sempre: corrige-se uma e
   * esquece-se a outra. Vive aqui dentro do componente de proposito, para
   * continuar a alcancar `ocupado`, `abertas`, `reenviar` e `carregar` sem
   * ter de os passar todos por prop.
   */
  /** O cabeçalho da mesa — as mesmas colunas da linha, com os mesmos px. */
  const cabecalhoDaMesa = (
    <div
      aria-hidden="true"
      className="hidden items-center gap-3 px-4 pb-1 md:grid md:grid-cols-[auto_72px_minmax(0,1fr)_96px_minmax(0,1.5fr)_128px]"
    >
      <span className="w-4" />
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Pedido</span>
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Cliente</span>
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Pede</span>
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
        Onde está a bola
      </span>
      <span />
    </div>
  );

  function cartaoDoPedido(p: Pedido, corDoBloco = "border-slate-800 bg-slate-900") {
    const chaveCliente = `c${p.id}`;
    const espera = p.negociacoes.some(esperaResposta);
    const aEsperarLista = p.negociacoes.filter(esperaResposta);
    // O trabalho que já está feito e espera pela confirmação dele.
    const feito = p.negociacoes.find(esperaConfirmacao);
    const acordada = p.negociacoes.find((n) => n.estado === "acordada");
    const quantasAbertas = p.negociacoes.filter((n) => n.estado === "aberta").length;
    const totalPropostas = p.negociacoes.reduce(
      (soma, n) => soma + propostasDe(n.propostasJson).length,
      0,
    );
    /*
     * FECHADO POR OMISSÃO, SEMPRE — decisão dele: "quando faço reset eles
     * ficam mostrando todas as propostas e não quero; tem que ser abertas
     * apenas pelo admin". O auto-abrir dos à-espera trabalhava contra quem
     * lê: o cartão verde do topo já aponta o dedo, e o "Abrir Pedido (N)" da
     * linha abre num toque.
     */
    const aberto = negociacoesVisiveis.has(p.id);
    const cancelado = p.status === "cancelado";
    const concluido = !cancelado && pedidoConcluido(p);
    const porVer = concluido && !p.concluidoVistoEm;
    /*
     * d147 (27-11-2026): com uma nota por recolher (sem nota, e a CLYON pode
     * dá-la por este cliente), abrir já não fecha o «por ver» — fecha-se com
     * «Guardar a resposta» ou «Sem resposta do cliente — fechar».
     */
    const fechaAoAbrir = oPorVerFechaAoAbrir({ avaliado: Boolean(acordada?.avaliadoEm), clyonPodeAvaliar: clyonPodeConfirmar(p) });
    const marcarComoVisto = () =>
      setPedidos((lista) => lista.map((x) => (x.id === p.id ? { ...x, concluidoVistoEm: new Date().toISOString() } : x)));
    /** A nota da CLYON em nome do cliente, pela rota das negociações (a dos Trabalhos CLYON tem a sua). */
    const guardarANota = async (negociacaoId: number, estrelas: number, comentario: string | undefined, comoDisse: string): Promise<string | null> => {
      if (!token) return "Sem sessão.";
      try {
        const res = await fetchComAConfirmacaoDaGuia("/api/admin/negociacoes/agir", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ pedidoId: p.id, negociacaoId, accao: "avaliar", estrelas, comentario, comoDisse }),
        });
        const dados = await res.json().catch(() => ({}));
        return res.ok ? null : (dados.error ?? "Não foi possível avaliar.");
      } catch {
        return "Erro de rede.";
      }
    };
    const alternarAberto = () => {
      // Abrir um concluído por ver É vê-lo: o carimbo grava-se no servidor e
      // o destaque apaga-se — sem botão próprio para "marcar como visto".
      // Desde a d147, só quando não há nota a recolher (`fechaAoAbrir`).
      if (porVer && fechaAoAbrir && !negociacoesVisiveis.has(p.id) && token) {
        void fetch("/api/admin/negociacoes", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ accao: "concluido_visto", pedidoId: p.id }),
        }).catch(() => {});
        setPedidos((lista) =>
          lista.map((x) =>
            x.id === p.id ? { ...x, concluidoVistoEm: new Date().toISOString() } : x,
          ),
        );
      }
      setNegociacoesVisiveis((v) => {
        const c = new Set(v);
        if (c.has(p.id)) c.delete(p.id);
        else c.add(p.id);
        return c;
      });
    };

    /*
     * "ONDE ESTÁ A BOLA", numa frase.
     *
     * Era isto que faltava ao ecrã: saber qual pedido recebeu proposta, de
     * quem e por quanto, sem abrir nada. A linha di-lo sempre; abrir é para
     * agir, não para descobrir.
     */
    const primeiro = aEsperarLista[0];
    const valorDoPrimeiro = primeiro
      ? (propostasDe(primeiro.propostasJson).at(-1)?.valor ?? null)
      : null;
    const bola = cancelado
      ? {
          tom: "text-slate-500",
          texto: "✕ Cancelado — o cliente desistiu",
        }
      : concluido
      ? {
          tom: "text-emerald-400",
          texto: `✓ Concluído${acordada ? ` — ${valorNaMesa(acordada.valorAcordado, p, acordada)} com ${acordada.profissionalNome}` : ""}`,
        }
      : feito
      ? {
          // Antes de qualquer outra coisa: o trabalho está FEITO. Uma proposta
          // por responder noutra negociação do mesmo pedido já não interessa —
          // este pedido tem alguém que lá foi, e dinheiro à espera de sair.
          tom: "text-amber-300",
          texto:
            // Sem fotografias (26-10-2026), é a CLYON que confirma — com o cliente.
            (porConfirmarComOCliente(feito)
              ? `Trabalho feito por ${feito.profissionalNome} — por confirmar com o cliente`
              : `Trabalho feito por ${feito.profissionalNome} — falta confirmar`) +
            (feito.valorAcordado != null ? ` ${valorNaMesa(feito.valorAcordado, p, feito)}` : ""),
        }
      : espera
      ? {
          tom: "text-emerald-300",
          texto: `● ${primeiro?.profissionalNome}${
            aEsperarLista.length > 1 ? ` e mais ${aEsperarLista.length - 1}` : ""
          } — ${valorDoPrimeiro != null ? valorNaMesa(valorDoPrimeiro, p) : "proposta"} à espera de resposta`,
        }
      : acordada
        ? {
            tom: "text-emerald-400",
            texto: `✓ Acordada por ${valorNaMesa(acordada.valorAcordado, p, acordada)} com ${acordada.profissionalNome}${parceiroRecebeNaMesa(acordada, p)}`,
          }
        : quantasAbertas > 0
          ? {
              tom: "text-sky-300",
              texto: `À espera de ${quantasAbertas} profissiona${quantasAbertas === 1 ? "l" : "is"}`,
            }
          : { tom: "text-slate-500", texto: "Sem acordo — propostas expiradas ou desistidas" };

    return (
      <article
        key={p.id}
        id={`pedido-${p.id}`}
        /*
          O QUE ESTÁ ABERTO É AZUL, e ganha a tudo o resto.

          "Mude a cor da borda do pedido que eu estiver com ele aberto para não
          me confundir, pois fica tudo verde." — 17-09-2026.

          O verde marcava duas coisas ao mesmo tempo — «concluído por ver» e
          «tem proposta à espera de si» — e num bloco de dez pedidos à espera
          era verde de cima a baixo. Aberto um deles, ele crescia para meio
          ecrã com as negociações todas lá dentro, e a borda continuava igual à
          dos outros: quem descia perdia de vista onde tinha entrado.

          O azul não compete com nada nesta lista: o verde é o estado do
          negócio e o azul é onde ELE está. Por isso vem primeiro na cadeia —
          um pedido aberto deixa de mostrar o estado na borda, e não faz falta,
          porque está aberto à frente dele com tudo escrito por dentro.
        */
        /*
          E FORA DE ABERTO, A COR DO BLOCO — 03-10-2026. Cada pedido tem a cor
          da secção onde está (`corDoCartao`), com o traço à esquerda como o
          do título: vê-se onde uma secção acaba e a outra começa.
        */
        className={`scroll-mt-24 rounded-2xl border border-l-4 px-3 py-2 shadow-sm ${
          // d128: fora da zona, a borda toda em âmbar — ganha a tudo, para saltar à vista.
          p.foraDaZona
            ? BORDA_FORA_DA_ZONA
            : aberto
            ? "border-sky-400 bg-slate-900 ring-2 ring-sky-400/40"
            : porVer
              ? "border-emerald-400 bg-slate-900 ring-2 ring-emerald-400/40"
              : corDoBloco
        }`}
      >
        {/* d128: o ⚠ no topo, com a distância, o que fica parado e os dois botões. */}
        {p.foraDaZona && (
          <ForaDaZonaNoCartao
            pedidoId={p.id}
            estado={p.foraDaZona}
            token={token}
            onCorrigir={() => setAEditarPlataforma(p.id)}
            onCancelado={(texto) => {
              setAviso(texto);
              void carregar(true);
            }}
            onErro={setErro}
          />
        )}
        {/*
          A LINHA DA MESA — opção B, escolhida por ele no canvas.
          Uma grelha por pedido: número, cliente, o que pede, onde está a
          bola, acção. Tudo o resto vive atrás do abrir.
        */}
        {/*
          A LINHA ABRE O PEDIDO — 09-10-2026. O botão «Abrir» saiu: «clicar no
          pedido já deve abrir». A caixa, o «Anotar», o «porquê?» e o telefone
          continuam a ser deles — ver `linha-que-abre.ts`.
        */}
        <div
          {...linhaQueAbre(alternarAberto, `${aberto ? "Fechar" : "Abrir"} o pedido #${p.id}`)}
          aria-expanded={aberto}
          className="grid cursor-pointer grid-cols-1 items-center gap-2 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60 md:grid-cols-[auto_72px_minmax(0,1fr)_96px_minmax(0,1.5fr)_128px] md:gap-3"
        >
          <Caixa marcado={marcados.has(p.id)} onMarcar={() => marcar(p.id)} />
          {/*
            O «ANOTAR» MORA DEBAIXO DO NÚMERO — 04-10-2026.

            "Estou sentindo os cards muito grossos/altos." Tinha uma linha só
            para ele no fundo de cada cartão, e numa mesa sem notas eram
            catorze linhas a dizer «Anotar». Aqui cabe na coluna do número, que
            tinha espaço por baixo, e o cartão perde a linha. Com nota escrita
            não aparece: é a própria nota, lá em baixo, que se carrega para a
            mudar.
          */}
          <div className="flex flex-col items-start gap-0.5">
            {/* O NÚMERO E O NOME À FRENTE — 21-10-2026. *«Coloque o nome dos clientes depois do número do pedido; a categoria (mudança, recolha de monos…) coloque-a em baixo — o número do pedido e o nome do cliente com mais destaque.»* — o dono. */}
            <span className="text-[15px] font-bold text-white">#{p.id}</span>
            {/* «POR VER» ESCRITO — 22-10-2026: o realce verde não se via no bloco verde dos Concluídos. */}
            {porVer && (
              <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-950">
                Por ver
              </span>
            )}
            {/* O mesmo «Anotar» das linhas do «Orçamentos novos» — `NotaDoPedido.tsx` (26-10-2026). */}
            <BotaoAnotar pedidoId={p.id} nota={p.notasInternas} notas={notas} />
          </div>
          <div className="min-w-0">
            {/*
              O NOME E O NÚMERO, NA MESMA LINHA.

              "Passe a colocar o número à frente dos nomes, para a fácil
              identificação do pedido." — 21-09-2026.

              Metade destes clientes não tem email: a conversa acontece toda no
              WhatsApp, e o que o telemóvel mostra é um número, não um nome.
              Sem ele aqui, encontrar o pedido de quem acabou de escrever era
              abrir a busca e colar — vinte vezes por dia.

              Não quebra: o nome encolhe e o número fica inteiro. Um número
              cortado a meio é pior do que nenhum, porque parece um número.
            */}
            <p className="flex min-w-0 items-baseline gap-2">
              <span className="truncate text-[15px] font-bold text-white">
                {p.contactName ?? "—"}
              </span>
              {/* Abre o WhatsApp do cliente (21-10-2026) — ver `TelefoneComWhatsApp`. */}
              {telefoneLegivel(p.contactPhone) && (
                <TelefoneComWhatsApp
                  telefone={p.contactPhone}
                  className="shrink-0 font-mono text-[11px] tabular-nums text-cyan-300/90"
                />
              )}
            </p>
            <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-slate-500">
              {/*
                A FASE, derivada e não guardada — e na linha das etiquetas, não
                por baixo do número.

                Esteve na coluna do número, que tem 72 px. "Orçamento enviado"
                não cabe lá: partia-se em duas linhas dentro da pílula e o que
                se via era um botão deformado, não um rótulo. Aqui tem a
                largura da linha inteira e nunca quebra.

                É a mesma etiqueta da lista de Pedidos, calculada pela mesma
                função. Tem de estar à vista de quem pode parar o assistente:
                um assistente a falar de «orçamento enviado» sobre um pedido
                que o painel chama outra coisa não se consegue vigiar.
              */}
              <span
                className={`shrink-0 whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold ${CORES_DA_CATEGORIA_ESCURO[categoriaDoPedido(p)] ?? "border-slate-700 text-slate-400"}`}
              >
                {/* d123: «Orçamento enviado» só depois de uma mensagem que saiu; antes, «Propostas por enviar». */}
                {etiquetaDasPropostasPorEnviar(categoriaDoPedido(p), p as unknown as Parameters<typeof etiquetaDasPropostasPorEnviar>[1], new Date()) ??
                  ETIQUETA_DA_CATEGORIA[categoriaDoPedido(p)]}
              </span>
              {/*
                A ORIGEM COMO ETIQUETA, NÃO COMO GAVETA.

                Decisão dele: "pode mostrar a origem mas não separá-lo por
                isso". Antes, de onde o pedido vinha decidia em que caixa ele
                caía — e quem gere não pergunta de onde veio, pergunta o que
                falta fazer. Agora é um rótulo pequeno, ao lado da cidade.
              */}
              {comValorFixo && (
                <span className="rounded-full border border-slate-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-300">
                  Negociação
                </span>
              )}
              {/* O selo do valor único aceite (d39): falta escolher o parceiro. */}
              {p.valorUnicoAceite && !p.negociacoes.some((n) => n.estado === "acordada") && (
                <span className="rounded-full border border-emerald-500/60 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-200" title={VALOR_UNICO_ACEITE_NA_MESA}>
                  Valor único aceite
                </span>
              )}
              {/* d6 (23-11-2026): propostas há mais de 1 h e o cliente ainda não as viu. */}
              {temOSeloDasPropostas(p, new Date()) && (
                <span className="whitespace-nowrap rounded-full border border-amber-500/60 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-200" title={TITULO_DO_SELO}>
                  {TEXTO_DO_SELO}
                </span>
              )}
              {/* d25 (30-11-2026): propostas que a rotina não envia, por enviar há mais de 3 h. */}
              {(() => {
                const selo = p.propostaComUmaPessoa
                  ? seloDaPropostaComUmaPessoa(p.propostaComUmaPessoa.motivo, new Date(p.propostaComUmaPessoa.desde), new Date())
                  : null;
                return selo ? (
                  <span className="whitespace-nowrap rounded-full border border-amber-500/60 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-200" title={`A rotina não envia estas propostas ao cliente: ${TEXTO_POR_MOTIVO[p.propostaComUmaPessoa?.motivo ?? ""] ?? "envia a equipa"}`}>
                    {selo}
                  </span>
                ) : null;
              })()}
              <EtiquetaDaOrigem slug={p.origem} />
              <span className="truncate">
                {/* A categoria em palavras, à frente da zona (21-10-2026). */}
                <span className="font-semibold text-slate-300">{nomeComMaiuscula(p.serviceType)}</span> · {p.city ?? "—"}
                {!p.contactEmail && " · sem email"}
              </span>
            </p>
          </div>
          <span className="text-[13px] font-semibold tabular-nums text-slate-200">
            {p.valorDesejadoCliente ? `${euros(p.valorDesejadoCliente)}${sufixoDaBase(lerBase(p.baseDoPreco))}` : "—"}
          </span>
          <div className="min-w-0">
            <p className={`truncate text-[13px] ${bola.tom}`}>{bola.texto}</p>
            <p className="text-[11px] text-slate-500">
              {p.negociacoes.length} profissiona{p.negociacoes.length === 1 ? "l" : "is"} ·{" "}
              {totalPropostas} proposta{totalPropostas === 1 ? "" : "s"}
              {/*
                «Porquê?» — a pergunta que ele teve de me fazer.

                A mesa dizia «1 profissional · 1 proposta» e calava-se. A
                resposta existia, mas só se chegava lá a correr a regra à mão
                contra a base de dados.

                É um pedido de cada vez, e só quando alguém pergunta: calcular
                o alcance é medir a distância de cada profissional a cada
                pedido, e a lista tem dezenas.
              */}
              {p.negociacoes.length > 0 && (
                <>
                  {" · "}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void porquePoucos(p.id);
                    }}
                    className="font-semibold text-cyan-400 underline decoration-cyan-700 underline-offset-2 hover:text-cyan-300"
                  >
                    {alcances[p.id] === "a-ler" ? "a ver…" : "porquê?"}
                  </button>
                </>
              )}
            </p>
            {orcamentoEnviadoCobre(p) && (
              <p className="mt-0.5 text-[11px] text-laranja-texto">
                Orçamento enviado {quandoEntrou(p.propostaEnviadaEm as string)} — à espera da resposta do cliente
              </p>
            )}
            {/* A validade do orçamento (d62): o passo, e o «Lembrar agora». */}
            {(orcamentoEnviadoCobre(p) || p.validadeParada) && (
              <PassoDaValidade
                estado={validade[p.id]}
                onFeito={(texto) => {
                  setAviso(texto);
                  void carregar(true, temTudo);
                }}
                onErro={setErro}
              />
            )}
            {/* O seguimento do cliente (d83): o «Falei com o cliente» no «Precisa de si», e o passo. */}
            {(idsDoPrecisaDeSi.has(p.id) || seguimentos[p.id]) && comOSeguimento(p.id, "pedido")}
            {/* d180: o que a Vitória fez (ou faria) para o dia deste contratado, e os botões. */}
            {vitoriaNosContratados.porPedido[p.id] && comAVitoria(p.id)}
            {typeof alcances[p.id] === "string" && alcances[p.id] !== "a-ler" && (
              <p className="mt-1 text-xs leading-relaxed text-amber-300/90">{alcances[p.id]}</p>
            )}
          </div>
          <div className="flex flex-col items-center gap-0.5">
            {/*
              O que o botão verde dizia fica, sem ser botão: quantas propostas
              dos profissionais estão à espera de resposta.
            */}
            {espera && (
              <span className="rounded-lg bg-emerald-700 px-2 py-1 text-center text-[11px] font-bold text-white">
                {aEsperarLista.length} à espera
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 text-slate-500 transition ${aberto ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
            {/*
              Quando o pedido entrou — ver `quandoEntrou`. A vermelho e maior,
              a pedido dele (04-10-2026): em 10 px cinzentos não se lia. E
              desde 20-10-2026 em destaque, a branco até 7 dias e a vermelho
              depois (`corDaDataDeCriacao`).
            */}
            {quandoEntrou(p.createdAt) && (
              <span
                title="Data em que o pedido foi criado"
                className={`whitespace-nowrap text-center text-xs font-bold tabular-nums ${corDaDataDeCriacao(p.createdAt, new Date())}`}
              >
                {quandoEntrou(p.createdAt)}
              </span>
            )}
          </div>
        </div>

        {/*
          ACEITAR NA LISTA — 02-10-2026. Ver `AceitarNaLista`. Só quando a bola
          está do nosso lado, e nunca sobre um pedido já feito ou cancelado.
        */}
        {/*
          SÓ COM O PEDIDO FECHADO — 23-10-2026. *«Ao abrir o pedido não apareçam
          mais os profissionais no topo, e sim somente no corpo do pedido.»* —
          aberto, cada um tem o seu «Aceitar» lá em baixo.
        */}
        {espera && !cancelado && !concluido && !feito && !aberto && (
          <div className="mt-1.5 flex flex-wrap items-center gap-2 md:pl-[104px]">
            <span className="text-[11px] text-slate-500">Em nome do cliente:</span>
            {aEsperarLista.map((n) => (
              <AceitarNaLista
                key={n.id}
                pedidoId={p.id}
                negociacao={n}
                pedido={p}
                onMudou={() => void carregar(true)}
              />
            ))}
          </div>
        )}

        {/*
          A NOTA DO PEDIDO — à vista na linha, sem abrir nada.

          "O Sr. Olímpio Ramalhete pediu para esperar até segunda para tomar uma
          decisão; se tivesse como colocarmos uma etiqueta no pedido dele ou
          uma anotação, seria mais fácil." — 19-09-2026.

          É a MESMA coluna que o ecrã do pedido já escrevia (`notasInternas`) e
          não um campo novo: duas notas sobre a mesma coisa acabam a dizer
          coisas diferentes, e a que fica por ler é sempre a que tinha a
          informação.

          Âmbar, e não a cor de um estado: isto não é o que o pedido É, é o que
          nós sabemos sobre ele. Sobre o bloco verde de quem espera por si, uma
          linha âmbar lê-se como um papel colado por cima — que é exactamente
          o que ela é.

          Desde 26-10-2026 (d29) é o componente `NotaDoPedido`, que as linhas
          do «Orçamentos novos» também desenham, com o mesmo `notas`.
        */}
        <NotaDoPedido pedidoId={p.id} nota={p.notasInternas} notas={notas} />

        {/* d147: a pergunta de pós-trabalho e a resposta do cliente, num concluído por ver ainda sem nota. */}
        {porVer && acordada && !acordada.avaliadoEm && (
          <PosTrabalhoPorVer
            pedidoId={p.id}
            profissionalNome={acordada.profissionalNome}
            podeGuardar={clyonPodeConfirmar(p)}
            guardar={(estrelas, comentario, comoDisse) => guardarANota(acordada.id, estrelas, comentario, comoDisse)}
            onFechado={() => {
              marcarComoVisto();
              void carregar(true);
            }}
          />
        )}

        {/* d176: «Ainda não foi feito» — desfaz um concluído marcado por engano (o servidor confere o dinheiro, as faturas e a nota). */}
        {concluido && acordada?.confirmadoEm && (
          <AindaNaoFoiFeito
            pedidoId={p.id}
            parceiro={acordada.profissionalNome ?? null}
            bloqueado={acordada.pagoEm ? "o parceiro já foi pago" : acordada.avaliadoEm ? "já tem nota dada" : null}
            onDesfeito={() => void carregar(true)}
          />
        )}

        {aberto && (
          <>
        {/*
          AS CONTAS APARECEM AO FECHAR O NEGÓCIO, E NÃO SÓ NO FIM — 19-09-2026.

          "Após aceitar uma proposta deveria ter a opção de gerar referências
          para pagamento dos valores."

          Este bloco — as contas e o botão de cobrar — só existia quando o
          trabalho já estava CONCLUÍDO. Mas é no instante em que o negócio
          fecha que o valor deixa de mudar, e é aí que se cobra: a CLYON
          recebe, guarda, e paga ao profissional depois de o trabalho estar
          feito e confirmado. Esperar pelo fim para pedir o dinheiro é ficar
          sem a garantia que o modelo inteiro assenta em ter.

          O que continua preso ao concluído é a AVALIAÇÃO, lá em baixo: pedir
          uma nota sobre um trabalho que ainda não aconteceu não faz sentido
          nenhum.
        */}
        {acordada && acordada.valorAcordado != null && (
          // O dinheiro completo, à cabeça: o que o cliente paga, a taxa, o
          // que o profissional recebe. Abrir um trabalho fechado é para
          // conferir contas — não para as reconstruir proposta a proposta.
          <div className="mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-3 text-sm">
            <p className="font-semibold text-emerald-300">
              {concluido
                ? `Trabalho concluído com ${acordada.profissionalNome}`
                : `Fechado com ${acordada.profissionalNome} — falta o trabalho acontecer`}
            </p>
            {(() => {
              /*
                A CONTA EM DEGRAUS — 15-10-2026. *«Seja didático: o valor que
                o cliente pagou, se pagou o IVA e quanto foi, a taxa usada e o
                valor dela, e quanto temos de pagar ao profissional.»* Eram três
                linhas, uma por pergunta (22-09-2026); passa a ser a conta à
                vista, a mesma dos Trabalhos CLYON, dos Pagamentos e das
                Carteiras (`conta-do-pagamento.ts`). Em dinheiro, a nota diz o
                que ele deve à CLYON; antes de 2 de outubro, o IVA conta-se como
                o cliente declarou e a nota diz a outra hipótese.

                O dinheiro do cliente conta como recebido quando o profissional
                já foi pago (só se lhe paga com o do cliente na mão) ou, em
                dinheiro, quando o trabalho está confirmado. Fora isso o ecrã
                não sabe, e diz «o cliente paga».
              */
              const emDinheiro = lerForma(acordada.formaDePagamento) === "dinheiro";
              const conta = contaDaLinha(
                {
                  valorAcordado: acordada.valorAcordado,
                  taxaCliente: acordada.taxaCliente,
                  taxaProfissional: acordada.taxaProfissional,
                  formaDePagamento: acordada.formaDePagamento,
                  negociacaoCriadaEm: acordada.criadaEm,
                  pagamentoParaQue: acordada.pagamentoParaQue,
                  semFactura: acordada.semFactura,
                },
                acordada.pagoEm || (emDinheiro && acordada.confirmadoEm) ? true : null,
              );
              /*
                d49 (16-11-2026): a conta e as faturas decidem-se juntas, pela
                resposta do servidor — no modelo de 15-11 a conta do modelo novo
                e as duas faturas; no antigo esta conta e nenhum quadro.
              */
              return (
                <FaturasDoTrabalho
                  negociacaoId={Number(acordada.id)}
                  token={token}
                  contaAntiga={conta}
                  marcadoNovoNaMesa={(acordada as { noNovoModelo?: boolean }).noNovoModelo === true}
                />
              );
            })()}

            {/*
              COBRAR O CLIENTE — 18-09-2026.

              "Vamos colocar apenas para o admin gerar as referências e enviar
              individualmente para cada pedido."

              Fica AQUI, no bloco do trabalho fechado, e não numa secção
              própria: a pergunta «quanto é que este cliente tem a pagar»
              responde-se três linhas acima, e é essa conta que a referência
              vai cobrar. Noutro ecrã era preciso trazer o número na cabeça.

              Fechado por omissão — ver o componente. Abrir um trabalho
              concluído é, na maior parte das vezes, para conferir contas.
            */}
            {(() => {
              /*
                AS TAXAS DESTA NEGOCIAÇÃO, e não as de hoje — 21-09-2026. Era
                daqui que saía o número da referência euPago sem taxas, ou
                seja, com as constantes: num trabalho em dinheiro pedia
                126,00 € a quem já tinha dado 120,00 € em notas.
              */
              const taxasDela = taxasDaNegociacao(acordada);
              const emDinheiro = lerForma(acordada.formaDePagamento) === "dinheiro";
              const acrescimo = Number(acordada.acrescimoPagamento ?? 0) || 0;
              const conta = contaDoCliente(
                Number(acordada.valorAcordado),
                taxasDela,
                acrescimo,
              );
              const soAClyon = Math.round((conta.taxa + conta.acrescimo) * 100) / 100;
              // O modelo de 15-11 (d53): o cliente paga ao profissional — não há referência do cliente a gerar.
              if ((acordada as { noNovoModelo?: boolean }).noNovoModelo === true) return null;
              return (
                <GerarReferencia
                  negociacaoId={acordada.id}
                  telefoneDoCliente={p.contactPhone ?? null}
                  precisaFatura={Boolean(p.precisaFatura)}
                  semFactura={emDinheiro ? soAClyon : conta.semIva}
                  comFacturaValor={
                    emDinheiro ? Math.round((soAClyon + conta.ivaDaTaxa) * 100) / 100 : conta.total
                  }
                />
              );
            })()}

            {/*
              FEITO POR OUTRA EMPRESA — 01-10-2026. «Esse trabalho já foi
              concluído por outra empresa; como é que o admin marca no painel
              para finalizar, e até edita a empresa?» Trocar primeiro, se foi
              outra; depois dar por feito. Só antes de confirmado: depois disso
              o dinheiro já tem dono.
            */}
            {/* A folha de um trabalho por hora (31-10-2026) — ver HorasNaMesa. Desde 15-11 (d26) aparece sempre, com ou sem horas: a equipa preenche-a a pedido do profissional. */}
            {lerBase(p.baseDoPreco) === "hora" && (horasMarcadas(acordada) || !acordada.confirmadoEm) && (
              <HorasNaMesa pedidoId={p.id} negociacaoId={acordada.id} onMudou={() => carregar(true)} />
            )}
            {/* A folha final de uma mudança pela equipa (d38 v2): o valor final, antes ou depois de feito. */}
            {isMudancaType(p.serviceType) && (
              <FolhaFinalDaMudanca pedidoId={p.id} negociacaoId={acordada.id} onGravado={() => carregar(true)} />
            )}
            {/* A chegada por confirmar (d3, 31-10-2026) — o cliente disse-o ao telefone. Some com CHEGADA_CONFIRMADA_OBRIGATORIA desligado (d2, 03-11-2026). */}
            {!concluido && !acordada.execucaoEnviadaEm && acordada.chegouEm && viagemComConfirmacao(acordada, false) && clientePodeConfirmarChegada(acordada) && (
              <ConfirmarChegadaNaMesa
                pedidoId={p.id}
                negociacaoId={acordada.id}
                profissionalNome={acordada.profissionalNome}
                chegouEm={acordada.chegouEm}
                onMudou={() => carregar(true)}
              />
            )}
            {!concluido && !acordada.confirmadoEm && (
              <TrocarProfissional
                pedidoId={p.id}
                actualProviderId={acordada.providerId}
                actualNome={acordada.profissionalNome}
                onMudou={() => carregar(true)}
              />
            )}
            {/* d137: contratado e ainda por fazer, sem dinheiro — tirá-lo e reabrir as propostas dos outros (o servidor confirma o dinheiro). */}
            {!concluido && !acordada.confirmadoEm && !acordada.execucaoEnviadaEm && !acordada.pagoEm && (
              <TirarAEmpresa
                pedidoId={p.id}
                empresa={acordada.profissionalNome}
                onde="mesa"
                onFeito={(r) => {
                  setAviso(r.diaPassou ? `${r.feito} O dia combinado já passou: combine o dia novo com o cliente e com quem ele escolher.` : r.feito);
                  carregar(true);
                }}
              />
            )}
            {/* Num trabalho à hora, sem a folha não se dá por feito (d26, 15-11-2026). */}
            {!concluido && !acordada.execucaoEnviadaEm && clyonPodeConfirmar(p) && faltaAFolha(lerBase(p.baseDoPreco) === "hora", acordada) && (
              <p className="mt-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">{FALTA_A_FOLHA}</p>
            )}
            {!concluido && !acordada.execucaoEnviadaEm && clyonPodeConfirmar(p) && horasNaoTravamOFim(acordada) && !faltaAFolha(lerBase(p.baseDoPreco) === "hora", acordada) && (
              <ConfirmarPelaClyon
                negociacaoId={acordada.id}
                pedidoId={p.id}
                quando={diaDoTrabalho(p, acordada)}
                valorAcordado={Number(acordada.valorAcordado)}
                taxas={taxasDaNegociacao(acordada)}
                modelo={modeloDaNegociacao(acordada.criadaEm)}
                novoModelo={(acordada as { noNovoModelo?: boolean }).noNovoModelo === true}
                onMudou={() => carregar(true)}
                semProva
              />
            )}

            {/*
              A NOTA DO PROFISSIONAL, aqui e não noutro sítio.

              É o único ecrã onde alguém olha para um trabalho já feito, e o
              único momento em que a memória do que correu bem ainda está
              fresca. Pedi-la noutra altura é pedi-la a quem já não se lembra.

              E SÓ DEPOIS DE CONCLUÍDO — 19-09-2026, quando este bloco passou a
              aparecer logo ao fechar o negócio. Pedir uma nota sobre um
              trabalho que ainda não aconteceu não faz sentido nenhum.
            */}
            {!concluido ? null : acordada.avaliadoEm ? (
              <p className="mt-2.5 flex items-center gap-1.5 text-xs text-amber-300">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                {acordada.estrelas} de 5 · avaliado a {quando(acordada.avaliadoEm)}
              </p>
            ) : clyonPodeConfirmar(p) ? (
              <AvaliarPelaClyon
                profissionalNome={acordada.profissionalNome}
                onMudou={() => carregar(true)}
                // A Mesa grava pela rota das negociações (a dos Trabalhos CLYON tem a sua).
                guardar={(estrelas, comentario, comoDisse) => guardarANota(acordada.id, estrelas, comentario, comoDisse)}
              />
            ) : (
              <p className="mt-2.5 text-xs text-slate-500">
                Por avaliar — a nota é do cliente, que recebeu o link.
              </p>
            )}
          </div>
        )}
        {/*
          O TRABALHO FEITO, À CABEÇA DO CARTÃO.

          Isto existia — a prova, as contas, o botão que fecha o trabalho —
          mas vivia dentro da negociação, atrás de um segundo toque no nome do
          profissional. Abrir o pedido não chegava: o cartão do #226 mostrava
          quatro linhas de nomes e estados e nem uma palavra sobre a Sthefanny
          já lá ter ido.

          "Deveria ver com as opções de confirmação de conclusão e os detalhes
          acordados, e um botão para que eu, caso fale com o cliente e ele
          confirme a conclusão, possa fechar o pedido 100%."

          O botão é o mesmo — é ele que grava `confirmadoEm`, que fecha o
          pedido, que liberta o dinheiro do profissional e que lhe manda o
          email a dizer que já pode contar com ele. Só mudou de sítio: agora
          está onde a pergunta se faz.
        */}
        {feito && (
          <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3">
            <p className="text-sm font-semibold text-amber-200">
              {feito.profissionalNome} deu o trabalho por feito
              {porConfirmarComOCliente(feito) ? " — por confirmar com o cliente" : ""}
            </p>
            <p className="mt-0.5 text-xs text-amber-200/70">
              {/*
                SEM FOTOGRAFIAS — 26-10-2026 (d22). O cliente não recebeu o
                pedido de confirmação e o trabalho não se confirma sozinho: é
                um colega que fala com ele e confirma aqui.
              */}
              {porConfirmarComOCliente(feito)
                ? `Marcado como feito${feito.execucaoEnviadaEm ? ` a ${quando(feito.execucaoEnviadaEm)}` : ""}. O cliente foi avisado para confirmar; se não disser nada, fica confirmado 7 dias depois. Pode confirmar aqui depois de falar com ele. `
                : feito.execucaoEnviadaEm
                  ? `Prova enviada a ${quando(feito.execucaoEnviadaEm)}. `
                  : ""}
              {/* Onde está o dinheiro depende da forma DESTE trabalho — 29-09-2026; no modelo de 15-11, a frase dele com o valor (d53). */}
              {(feito as { noNovoModelo?: boolean }).noNovoModelo === true ? (
                <AConfirmarNoNovoModelo negociacaoId={Number(feito.id)} token={token} />
              ) : (
                promessaDaForma(feito.formaDePagamento, modeloDaNegociacao(feito.criadaEm)).backofficeAConfirmar
              )}
            </p>

            {/* A prova, sem ter de a ir procurar: clicar abre a fotografia. */}
            {(() => {
              const prova = provaDe(feito.provaJson);
              if (!prova) return null;
              return (
                <>
                  {prova.nota && (
                    <p className="mt-2 text-xs italic text-slate-300">&ldquo;{prova.nota}&rdquo;</p>
                  )}
                  {prova.fotos.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {prova.fotos.map((url, i) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() => setAVer({ lista: prova.fotos, i })}
                          aria-label={`Ver prova ${i + 1}`}
                        >
                          {/* Foto, video ou PDF — a especie decide-se em `Anexo.tsx`. */}
                          <Miniatura
                            url={url}
                            className="h-16 w-16 ring-1 ring-slate-700 transition hover:ring-cyan-500"
                            tamanho="64px"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}

            {faltaAFolha(lerBase(p.baseDoPreco) === "hora", feito) ? (
              // Num trabalho à hora sem folha (d26, 15-11-2026): preenche-se primeiro, no quadro «Folha do trabalho».
              <p className="mt-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">{FALTA_A_FOLHA}</p>
            ) : !horasNaoTravamOFim(feito) ? (
              // Num trabalho por hora as horas confirmam-se primeiro (31-10-2026); o servidor recusa o resto.
              <p className="mt-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                {CONFIRME_AS_HORAS_PRIMEIRO} Use «Confirmar as horas» (ou «Corrigir e confirmar») na secção das horas.
              </p>
            ) : clyonPodeConfirmarOTrabalho(p, feito) ? (
              <ConfirmarPelaClyon
                negociacaoId={feito.id}
                pedidoId={p.id}
                quando={diaDoTrabalho(p, feito)}
                valorAcordado={feito.valorAcordado != null ? Number(feito.valorAcordado) : null}
                taxas={taxasDaNegociacao(feito)}
                modelo={modeloDaNegociacao(feito.criadaEm)}
                novoModelo={(feito as { noNovoModelo?: boolean }).noNovoModelo === true}
                onMudou={() => carregar(true)}
              />
            ) : (
              // Nem sempre é ele que confirma. Quando o cliente tem email,
              // recebeu o link e é dele a decisão — dizer porquê é melhor do
              // que mostrar um botão que a rota recusa com 403.
              <p className="mt-2.5 rounded-lg border border-slate-700/60 bg-slate-950/60 px-3 py-2 text-xs text-slate-400">
                {porqueNaoPodeConfirmar({
                  origem: p.origem ?? null,
                  contactEmail: p.contactEmail ?? null,
                })}
              </p>
            )}
          </div>
        )}

        {/* d64: um trabalho contratado em vários dias — o primeiro passa a ser o dia do pedido. */}
        {acordada && !cancelado && (
          <div className="mt-3">
            <VariosDias
              pedidoId={p.id}
              primeiroDia={acordada.dataCombinada ?? p.dataAgendada ?? null}
              onLido={(d) => setDiasDosPedidos((m) => (JSON.stringify(m[p.id] ?? []) === JSON.stringify(d) ? m : { ...m, [p.id]: d }))}
              onGravado={() => void carregar()}
            />
            {/* d67: o registo real, ao lado do plano. */}
            <div className="mt-2">
              <RegistoReal pedidoId={p.id} diasDoPlano={(diasDosPedidos[p.id] ?? []).map((d) => d.dia)} onGravado={() => void carregar()} />
            </div>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
          <button
            onClick={() => setAEditarPlataforma(p.id)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Editar pedido
          </button>
          {/*
            REDISTRIBUIR, À VISTA E EM QUALQUER ESTADO — 21-09-2026.

            "Eu quero redistribuir esse pedido, mude o botão «Ficha e
            distribuição» para fazer isso."

            O botão de redistribuir já existia, mas só aparecia quando NINGUÉM
            tinha sido notificado — o caso raro. No caso comum (chegou a oito,
            dois responderam, nenhum serve) o dono via «Ficha e distribuição»,
            abria a ficha, e não encontrava lá o botão. O que se pedia era
            «mandar a mais gente», e é isso que o botão passa a fazer daqui.

            O que acontece ao carregar depende do pedido, e a resposta diz-o:
            quem já tem a negociação aberta não é tocado; quem a perdeu para
            outro (morta) volta a recebê-la; quem disse que não (desistida)
            fica em paz. E um pedido FECHADO não se redistribui — a rota
            recusa e diz com quem está fechado e o que fazer primeiro.
          */}
          <button
            onClick={() => redistribuir(p.id)}
            disabled={ocupado === `r${p.id}`}
            title="Voltar a enviar este pedido aos profissionais elegíveis que ainda não o têm"
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60 disabled:opacity-50"
          >
            {ocupado === `r${p.id}` ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Redistribuir
          </button>
          <button
            onClick={() => setAEditar(p.id)}
            title="A ficha completa do backoffice — inclui o histórico"
            className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-800/60 hover:text-slate-300"
          >
            Ficha
          </button>
          {reabrirPendente?.pedidoId === p.id && (
            <div className="basis-full rounded-lg border border-amber-500/40 bg-amber-950/30 p-3">
              <p className="text-xs leading-relaxed text-amber-200">
                Este pedido está fechado com <strong>{reabrirPendente.nome}</strong>. Reabrir
                desfaz esse fecho em nome do cliente — fica no histórico com o seu nome — e põe o
                pedido outra vez na fila de todos os profissionais elegíveis,{" "}
                <strong>incluindo {reabrirPendente.nome}</strong>. A proposta dele desaparece: a
                negociação recomeça do zero.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  onClick={() => redistribuir(p.id, true)}
                  disabled={ocupado === `r${p.id}`}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reabrir e redistribuir
                </button>
                <button
                  onClick={() => setReabrirPendente(null)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-amber-200/80 hover:bg-amber-900/40"
                >
                  Deixar como está
                </button>
              </div>
            </div>
          )}
          {/*
            GERAR O LINK, que é o que ele faz noventa por cento das vezes.

            Vem antes de «ver» de propósito: é a acção real, e a outra é a
            curiosidade. Copia no mesmo gesto — copiar era sempre o passo a
            seguir, e obrigá-lo a caçar a caixa por baixo era um passo a mais
            no meio de uma conversa de WhatsApp.
          */}
          {/*
            ENVIAR O ORÇAMENTO, que é o fim de toda esta mesa.

            Vem antes de «Link para o cliente» porque é a acção de que ele
            precisa quando tem uma proposta em mão e um cliente à espera. O
            link sozinho obriga-o a escrever a mensagem à volta; isto abre a
            conversa com ela feita.

            Só aparece quando há mesmo uma proposta — um botão que promete
            mandar um orçamento e abre o WhatsApp com uma mensagem vazia é
            pior do que não existir.
          */}
          {propostasParaOCliente(p.negociacoes).length > 0 && (
            <button
              onClick={() => enviarOrcamento(p)}
              disabled={ocupado === `c${p.id}`}
              title={
                numeroParaWhatsApp(p.contactPhone)
                  ? "Abre o WhatsApp com as propostas escritas, sem link. A mensagem não sai sozinha: fica à sua frente para enviar."
                  : "Sem WhatsApp neste cliente: copia a mensagem, para mandar por onde quiser"
              }
              className="flex items-center gap-1.5 rounded-lg border border-emerald-600/60 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
            >
              {ocupado === `c${p.id}` ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Enviar orçamento
            </button>
          )}
          {/* Pelo WhatsApp da CLYON — a conversa fica com a plataforma (23-10-2026, como nos de valor fixo). */}
          {propostasParaOCliente(p.negociacoes).length > 0 && numeroParaWhatsApp(p.contactPhone) && (
            <button
              onClick={() => void mandarPelaClyon(p)}
              disabled={ocupado === `c${p.id}`}
              title="Envia o orçamento do número da CLYON — a conversa fica com a plataforma"
              className="flex items-center gap-1.5 rounded-lg border border-emerald-600/60 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/10 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Enviar pela CLYON
            </button>
          )}
          {/*
            O SEGUIMENTO (d6, 23-11-2026): 24 h e 72 h depois das propostas. Abre o
            WhatsApp com o texto escrito, na língua do cliente — NÃO envia: quem envia é a equipa.
          */}
          {(() => {
            const passo = passoDoSeguimento(primeiraPropostaEm(p), new Date());
            const propostas = propostasParaOCliente(p.negociacoes);
            if (!passo || propostas.length === 0 || trabalhoFechado(p.negociacoes) || p.valorUnicoCliente != null || !numeroParaWhatsApp(p.contactPhone)) return null;
            const barata = [...propostas].sort((a, b) => a.total - b.total || a.semIva - b.semIva)[0];
            const base = lerBase(p.baseDoPreco);
            const texto = textoDoSeguimentoDasPropostas(passo, {
              pedidoId: p.id,
              nome: p.contactName,
              servico: nomeDoServicoDoOrcamento(p.serviceType) ?? "pedido",
              propostas: propostas.length,
              semIva: barata.semIva,
              total: barata.total,
              unidade: base === "carga" || base === "hora" ? base : null,
            });
            return (
              <MensagemDaFase
                telefone={p.contactPhone}
                rotulo={ROTULO_DO_SEGUIMENTO[passo]}
                texto={texto}
                titulo="Abre o WhatsApp com o texto do seguimento escrito. Não sai sozinho: fica à sua frente para enviar."
              />
            );
          })()}
          {/* d225: as propostas que não chegaram ao cliente (presas na fila da ponte, ou o número sem WhatsApp). */}
          {p.propostasPorChegar && (
            <p role="status" className="basis-full rounded-md bg-red-500/10 px-2 py-1 text-[12px] font-semibold leading-4 text-red-300">
              {p.propostasPorChegar}
            </p>
          )}
          {/* d238: o que o cliente valoriza (veio por recomendação) — para a equipa reforçar o mesmo. */}
          {p.oQueValoriza && (
            <p className="basis-full rounded-md bg-emerald-500/10 px-2 py-1 text-[12px] leading-4 text-emerald-200">
              {p.oQueValoriza}
            </p>
          )}
          {/* d229: sem WhatsApp — as mensagens seguem por email (ou «ligar», sem email). */}
          {p.semWhatsApp && (
            <p role="status" className="basis-full rounded-md bg-amber-500/10 px-2 py-1 text-[12px] font-semibold leading-4 text-amber-200">
              {p.semWhatsApp}
            </p>
          )}
          {/* d229: o texto livre da equipa, pelo email do pedido. */}
          {(p.contactEmail ?? "").includes("@") && (
            <div className="basis-full">
              <EscreverAoClientePorEmail pedidoId={p.id} email={p.contactEmail ?? ""} token={token} onEnviado={(msg) => setAviso(msg)} />
            </div>
          )}
          {/* d88: o envio automático — quando a Vitória envia o orçamento sozinha, ou porque fica com uma pessoa. */}
          {p.envioAutomatico && propostasParaOCliente(p.negociacoes).length > 0 && (
            <p className="basis-full text-[11px] leading-4 text-slate-400">Envio automático: {p.envioAutomatico}</p>
          )}
          {/*
            A ADJUDICAÇÃO — 23-10-2026. *«…e o outro, para enviar depois de já ter
            contratado o profissional: os dados do profissional, a mensagem com o
            modo de pagamento, e que o profissional vai entrar em contacto com ele
            em breve.»* A mesma mensagem dos de valor fixo
            (`mensagem-de-adjudicacao.ts`), com quem ficou com o trabalho.
          */}
          {(() => {
            /*
             * d55: nos Contratados é a adjudicação; dado por feito (e ainda por
             * confirmar), os dados para pagamento — no modelo novo, a pagar ao
             * parceiro. Antes saía só pelo `confirmadoEm`, e com o «feito» ficava
             * por baixo do bloco amarelo sem se perceber para que era.
             */
            const fase = botoesDaFaseDaMesa({ cancelado, concluido, acordada: acordada ?? null });
            if (!acordada || !fase.adjudicacao) return null;
            // As formas de pagamento escolhem-se no botão (27-10-2026, d14) — ver `EnviarAdjudicacao`.
            // d63: a base e o valor ao cliente, para a frase da base (por carga: o de uma carga).
            const contaDaAdjudicacao = contaDaLinha(
              {
                valorAcordado: acordada.valorAcordado,
                taxaCliente: acordada.taxaCliente,
                taxaProfissional: acordada.taxaProfissional,
                formaDePagamento: acordada.formaDePagamento,
                negociacaoCriadaEm: acordada.criadaEm,
                pagamentoParaQue: acordada.pagamentoParaQue,
                semFactura: acordada.semFactura,
              },
              null,
            );
            const dados = {
              cliente: p.contactName,
              telefone: p.contactPhone,
              quando: acordada.dataCombinada ?? p.dataAgendada ?? null,
              servico: p.serviceType,
              localidade: p.city,
              base: lerBase(p.baseDoPreco),
              // Por hora, sem número: com as horas confirmadas o acordado já é o total.
              dias: diasDosPedidos[p.id] ?? null,
              valor: contaDaAdjudicacao && lerBase(p.baseDoPreco) !== "hora" ? { semIva: contaDaAdjudicacao.semIva, total: contaDaAdjudicacao.total } : null,
              empresa: acordada.profissionalNome,
              responsavel: acordada.profissionalResponsavel ?? null,
              telefoneDaEmpresa: acordada.profissionalTelefone ?? null,
            };
            return linkDaAdjudicacao(dados, new Date()) ? (
              <EnviarAdjudicacao
                negociacaoId={acordada.id}
                adjudicacao={dados}
                metodosDePagamento={metodosDePagamento}
                metodosLidos={metodosLidos}
                classeDoBotao="flex items-center gap-1.5 self-start rounded-lg border border-emerald-600/60 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
                // O modelo de 15-11 (d17): a marca da rota da Mesa; o servidor volta a decidir ao preparar.
                novoModelo={(acordada as { noNovoModelo?: boolean }).noNovoModelo === true}
                rotulo={fase.dadosParaPagamento ? "Enviar dados para pagamento" : undefined}
              />
            ) : null;
          })()}
          {/* As mensagens de cada fase (d55): só abrem o WhatsApp — quem envia é a equipa. */}
          {(() => {
            const fase = botoesDaFaseDaMesa({ cancelado, concluido, acordada: acordada ?? null });
            const dados = { pedidoId: p.id, cliente: p.contactName, parceiro: acordada?.profissionalNome ?? null };
            return (
              <>
                {fase.trabalhoConcluido && (
                  <MensagemDaFase telefone={p.contactPhone} rotulo="Mensagem «trabalho concluído»" texto={mensagemDeTrabalhoConcluido(dados)} />
                )}
                {fase.agradecimento && (
                  <MensagemDaFase telefone={p.contactPhone} rotulo="Agradecer e pedir avaliação" texto={mensagemDeAgradecimento(dados)} />
                )}
                {fase.cancelamento && (
                  <MensagemDaFase telefone={p.contactPhone} rotulo="Mensagem de cancelamento" texto={mensagemDeCancelamento()} />
                )}
              </>
            );
          })()}
          {/*
            «JÁ ENVIEI» — 21-10-2026: o orçamento seguiu por telefone ou noutro
            canal. Só enquanto não está marcado, e só onde a CLYON responde.
          */}
          {propostasParaOCliente(p.negociacoes).length > 0 && quemNegoceia(p) === "clyon" && !orcamentoEnviadoCobre(p) && (
            <button
              onClick={() => void marcarOrcamentoEnviado(p)}
              title="O orçamento já foi ao cliente por outro canal — o pedido passa a «A aguardar cliente»"
              className="flex items-center gap-1.5 rounded-lg border border-slate-600 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800/60"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Já enviei
            </button>
          )}
          <button
            onClick={() => linkParaOCliente(p)}
            disabled={ocupado === `c${p.id}`}
            title="Gera a ligação do pedido para lhe mandar por WhatsApp ou SMS. As anteriores continuam a abrir o pedido."
            className="flex items-center gap-1.5 rounded-lg border border-cyan-700/60 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
          >
            {ocupado === `c${p.id}` ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : copiado === `c${p.id}` ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <LinkIcon className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiado === `c${p.id}` ? "Copiada" : "Ligação para o cliente"}
          </button>
          {/*
            VER SEM GASTAR O LINK DO CLIENTE.

            Este botão esteve cinzento até alguém gerar um link de propósito, e
            a razão era boa: o acesso do cliente vive só em hash, abrir a página
            dele obrigava a emitir um token novo, e cada token novo MATA o
            anterior. Espreitar aqui partia o link que ele tem no email.

            Deixou de precisar de token nenhum. `/admin/pedido/<id>` mostra a
            MESMA vista, provada pela sessão de administrador — que é prova
            melhor do que um token, e que não se gasta. Abre noutro separador
            para não perder a mesa de quem está a trabalhar.
          */}
          <a
            href={`/admin/pedido/${p.id}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Abre o pedido como o cliente o vê. Não gera ligação nenhuma e não altera nada."
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Ver como o cliente
          </a>
          {/*
            CANCELAR — o cliente desistiu e o trabalho não vai acontecer.

            O #225 é o caso: duas propostas na mesa, 250 € e 350 €, e o Sr. Valter
            a responder pelo WhatsApp que arranjou mais barato. Sem isto, o
            pedido ficava em "A correr" ao lado dos contratados, como se ainda
            houvesse alguém a decidir, e o profissional com a proposta aberta
            continuava à espera de uma resposta que nunca ia chegar.

            Discreto de propósito: não é um passo do trabalho, é a saída. E não
            aparece em concluídos nem em já-cancelados, onde não faz nada.
          */}
          {/*
            REABRIR — o outro lado do cancelar, no mesmo sítio. Só nos
            cancelados, e com o mesmo tom discreto: é a correcção de um engano,
            não um passo do trabalho.
          */}
          {cancelado && (
            <button
              onClick={() => void desfazerCancelamento(p)}
              disabled={ocupado === `reabrir${p.id}`}
              title="Foi cancelado por engano — as negociações voltam ao estado em que estavam, com as propostas"
              className="flex items-center gap-1.5 rounded-lg border border-emerald-600/60 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/10 disabled:opacity-50"
            >
              {ocupado === `reabrir${p.id}` ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Reabrir pedido
            </button>
          )}
          {/*
            PASSAR A VALOR FIXO — 20-10-2026 (fase 4): enquanto ninguém foi
            contratado nem aceitou. As negociações abertas acabam, e quem as
            tinha recebe a oferta.
          */}
          {comValorFixo &&
            !concluido &&
            !cancelado &&
            !p.negociacoes.some((n) => n.estado === "acordada" || n.estado === "aguarda_contratacao") && (
              <button
                onClick={() => setAFixar((a) => (a === p.id ? null : p.id))}
                aria-expanded={aFixar === p.id}
                title="Os profissionais deixam de propor: só aceitam ou recusam um valor fixo, e a CLYON escolhe quem o faz"
                className="flex items-center gap-1.5 rounded-lg border border-ciano/60 px-2.5 py-1.5 text-xs font-semibold text-ciano-texto hover:bg-ciano/10"
              >
                <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                Passar a valor fixo
              </button>
            )}
          {!concluido && !cancelado && (
            <button
              onClick={() => setACancelar(p)}
              disabled={ocupado === `x${p.id}`}
              title="O cliente desistiu — encerra as negociações e tira o pedido da mesa, sem o apagar"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-50"
            >
              {ocupado === `x${p.id}` ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Cancelar pedido
            </button>
          )}
          <button
            onClick={() => reenviar(chaveCliente, { pedidoId: p.id, para: "cliente" })}
            disabled={ocupado === chaveCliente}
            className="ml-auto flex items-center gap-1.5 rounded-lg bg-acao px-3 py-1.5 text-xs font-semibold text-white hover:bg-acao-hover disabled:opacity-50"
          >
            {ocupado === chaveCliente ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Reenviar ao cliente
          </button>
        </div>
        {/*
          O VALOR ÚNICO — 15-11-2026 (d39, caminho B). Um valor só ao cliente,
          sem nomes; as propostas continuam vivas e a CLYON escolhe o parceiro
          («Escolher por mim») e aceita a proposta dele pelo valor dele.
        */}
        {!concluido && !cancelado && !acordada &&
          (p.valorUnicoCliente != null || propostasParaOCliente(p.negociacoes).length > 0) && (
            <ValorUnicoNaMesa
              pedidoId={p.id}
              valorUnico={p.valorUnicoCliente ?? null}
              aceite={p.valorUnicoAceite ?? null}
              propostas={propostasParaOCliente(p.negociacoes).map((x) => {
                const n = p.negociacoes.find((y) => y.id === x.negociacaoId);
                return {
                  negociacaoId: x.negociacaoId ?? 0,
                  nome: x.profissional,
                  semIva: x.semIva,
                  nota: n?.doValorUnico?.nota ?? null,
                  verificado: n?.doValorUnico?.verificado ?? false,
                };
              })}
              temEmail={Boolean((p.contactEmail ?? "").trim())}
              onMudou={(msg) => {
                if (msg) setAviso(msg);
                void carregar(true, temTudo);
              }}
            />
          )}
        {aFixar === p.id && (
          <div className="mt-3 flex">
            <OferecerComoTrabalhoClyon
              pedidoId={p.id}
              token={token}
              base={lerBase(p.baseDoPreco)}
              deNegociacao
              // d39 (15-11-2026): a mediana das propostas abertas, arredondada a 5 € — a equipa pode mudar.
              valorSugerido={valorUnicoSugerido(propostasParaOCliente(p.negociacoes).map((x) => x.semIva))}
              onOferecido={(msg) => {
                setAFixar(null);
                void trabalhoClyonOferecido(msg);
              }}
              onFechar={() => setAFixar(null)}
            />
          </div>
        )}

        {/*
          O QUE ACONTECEU AO ORÇAMENTO, À VISTA DE QUEM CARREGOU.

          No cartão, e não no topo do painel: quem carrega em «Enviar
          orçamento» está a meio de uma lista longa, e um aviso a cinquenta
          linhas de distância é um aviso que ninguém lê.
        */}
        {avisoDoOrcamento[p.id] && (
          <p className="mt-2 whitespace-pre-line rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200">
            {avisoDoOrcamento[p.id]}
          </p>
        )}

        {/*
          O LINK DO CLIENTE — d161 (29-11-2026, o #705). Já não morre: uma
          proposta nova ou outra ligação gerada depois não a invalidam (ver
          `ligacoes-do-pedido.ts`), por isso a caixa mostra-se sempre e não há
          aviso de «substituída». Antes, cada aviso de proposta a um cliente com
          email gerava uma ligação nova que matava a que ele tinha na mão.
        */}
        {linksEmClaro[chaveCliente] && (
          <LinkEmClaro
            caminho={`/pedido/${linksEmClaro[chaveCliente]}`}
            telefone={p.contactPhone}
            token={token}
            mensagem={mensagemDasPropostas({
              nomeCliente: p.contactName,
              servico: nomeDoServico(p.serviceType),
              servicoId: p.serviceType,
              // d91: a mesma variante A/B do «Enviar orçamento» (par A, ímpar B).
              pedidoId: p.id,
              cidade: p.city,
              propostas: propostasParaOCliente(p.negociacoes),
              fechado: trabalhoFechado(p.negociacoes),
              base: lerBase(p.baseDoPreco),
              horasPrevistas: p.horasPrevistas ?? null,
              mudancaDaLista: p.negociacoes.some((n) => Number(n.escolhidoPeloCliente) === 1),
              // Sem link na mensagem (03-10-2026): ele está à parte, por cima, para quem o quiser mandar.
            })}
            /*
              Duas historias, duas frases. "O email nao saiu" para quem NAO TEM
              email poe quem le a procurar uma avaria de envio que nao existe —
              nao ha para onde enviar, e o remedio e outro: mandar por WhatsApp.
            */
            aviso={
              p.contactEmail?.trim()
                ? "O email não saiu. Use este link."
                : "Este cliente não tem email — mande-lhe a ligação por WhatsApp ou SMS. Abre o pedido dele sem palavra-passe."
            }
          />
        )}

        <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
          {/* Os escolhidos sem resposta (d6, 11-11-2026): o selo, a linha e os botões da equipa. */}
          {p.escolhidosNaMesa && (
            <EscolhidosNaMesa
              estado={p.escolhidosNaMesa}
              aEnviar={ocupado === `r${p.id}`}
              onEnviarAMais={() => redistribuir(p.id)}
              onRegistar={() => registarQueOClientePediu(p)}
            />
          )}
          {/* d157: numa mudança sem ninguém contratado, a lista de parceiros (ou passar a ela). */}
          {p.serviceType === "mudanca" && !trabalhoFechado(p.negociacoes) && (
            <ListaDeParceirosNaMesa
              pedidoId={p.id}
              telefone={p.contactPhone}
              rotulo={p.negociacoes.some((n) => Number(n.escolhidoPeloCliente) === 1) ? "Lista de parceiros" : p.negociacoes.length > 0 ? "Passar a lista de parceiros" : "Lista de parceiros"}
              onMudou={() => void carregar(true, temTudo)}
            />
          )}
          {/* Fora da grelha (d61, modo sombra): o custo real acima do tecto ou abaixo do chão. */}
          {p.foraDaGrelha && <ForaDaGrelhaNaMesa estado={p.foraDaGrelha} />}
          {/* Falta a rua (d69): o pedido só com a zona; a Vitória pede-a ao cliente quando ele aceita. */}
          {p.faltaARua && (
            <div
              className={`rounded-lg border p-3 ${p.faltaARua.aceite ? "border-amber-500/40 bg-amber-500/10" : "border-slate-600 bg-slate-800/40"}`}
            >
              <p className={`text-xs font-semibold ${p.faltaARua.aceite ? "text-amber-200" : "text-slate-300"}`}>
                {linhaDaRuaNaMesa(p.faltaARua)}
              </p>
            </div>
          )}
          {p.negociacoes.length === 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
              <p className="text-xs font-semibold text-amber-200">
                Nenhum profissional foi notificado.
              </p>
              <p className="mt-0.5 text-xs text-amber-300">
                O histórico do pedido diz o motivo — categoria, distância, fatura ou
                guia. Depois de corrigir, redistribua.
              </p>
              <button
                onClick={() => redistribuir(p.id)}
                disabled={ocupado === `r${p.id}`}
                className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
              >
                {ocupado === `r${p.id}` ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Redistribuir
              </button>
            </div>
          )}
          {/* As negociações, direitas — a linha da mesa já resumiu; aqui
              vê-se QUEM fez cada proposta e os VALORES, como ele pediu. */}
          {/*
            POR VALOR, E OS CALADOS NO FIM — 23-10-2026. *«Reorganize os
            profissionais, deixando os que não enviaram propostas no final com
            apenas um botão “ver todos”; as propostas devem ser organizadas por
            valor, do menor para o maior.»* — o dono. O valor é o acordado, ou
            o último em cima da mesa.
          */}
          {(() => {
            const valorDe = (n: Negociacao): number | null =>
              n.valorAcordado != null ? Number(n.valorAcordado) : (propostasDe(n.propostasJson).at(-1)?.valor ?? null);
            /*
              URGÊNCIA 29-11-2026 (o #695): a ORDEM ÚNICA e o n.º de cada
              proposta — os mesmos da mensagem ao cliente e da leitura da
              resposta (`propostasParaOCliente`, `ordem-das-propostas.ts`): o
              total com IVA que o cliente paga e, no empate, a que chegou
              primeiro. Era o valor do parceiro sem a conta do cliente, e a
              ordem daqui não era a da mensagem.
            */
            const numeroNaLista = new Map(
              propostasParaOCliente(p.negociacoes).map((x, i) => [Number(x.negociacaoId), i + 1] as const),
            );
            const comValor = p.negociacoes
              .filter((n) => valorDe(n) != null)
              .sort((a, b) => {
                const na = numeroNaLista.get(Number(a.id));
                const nb = numeroNaLista.get(Number(b.id));
                if (na != null && nb != null) return na - nb;
                if (na != null) return -1;
                if (nb != null) return 1;
                return (valorDe(a) as number) - (valorDe(b) as number);
              });
            const semValor = p.negociacoes.filter((n) => valorDe(n) == null);
            const verSem = semPropostaAVista.has(p.id);
            const linhaDoProfissional = (n: Negociacao) => {
            const chave = `n${n.id}`;
            return (
              <div key={n.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* A linha inteira abre a troca — o alvo do rato é a
                      linha, não um triângulo de doze píxeis. */}
                  <button
                    onClick={() => alternar(n.id)}
                    aria-expanded={abertas.has(n.id)}
                    className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-1 py-1 text-left hover:bg-slate-800/60"
                  >
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                        abertas.has(n.id) ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                    {/*
                      JÁ TEM OUTRO TRABALHO A ESSA HORA — também com o pedido aberto
                      (23-10-2026). *«Antes de abrir o pedido mostra quando tem
                      agendamento para aquele profissional na mesma data e horário,
                      porém quando abre não mostra.»* — ver `choques-de-agenda.ts`.
                    */}
                    {numeroNaLista.has(Number(n.id)) && (
                      <span
                        className="text-sm font-bold tabular-nums text-slate-400"
                        title="O número desta proposta na mensagem ao cliente — é o que ele responde"
                      >
                        {numeroNaLista.get(Number(n.id))}.
                      </span>
                    )}
                    <span className={`text-sm font-medium ${n.choques?.length ? "text-red-300" : "text-slate-100"}`}>
                      {n.profissionalNome}
                    </span>
                    {n.choques?.length ? (
                      <span className="text-[11px] font-semibold text-red-300">{textoDosChoques(n.choques)}</span>
                    ) : null}
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        ESTADO_CLS[n.estado] ?? "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {n.estado}
                    </span>
                    {/* Escolhido pelo cliente na lista das mudanças, com o prazo para responder (10-11-2026). */}
                    {Number(n.escolhidoPeloCliente) === 1 && (
                      <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-xs font-semibold text-sky-200">
                        escolhido pelo cliente{n.pessoasEscolhidas ? ` · equipa de ${n.pessoasEscolhidas}` : ""}
                        {(() => {
                          const prazo = instanteDaBase(n.prazoRespostaEm ?? null);
                          if (!prazo) return null;
                          const passou = prazo.getTime() < Date.now() && n.estado === "aberta";
                          // Sem resposta dele (sem proposta) e com o prazo passado: «sem resposta · prazo terminou DD/MM, HH:MM» (d6).
                          const calado = passou && !propostasDe(n.propostasJson ?? null).some((x) => x.por === "profissional");
                          return calado ? ` · ${rotuloDoPrazoTerminado(prazo)}` : ` · ${passou ? "prazo passou" : "responder até"} ${dataEHoraEmLisboa(prazo)}`;
                        })()}
                      </span>
                    )}
                    {/* A confiança (04-11-2026, d10.1 e d10.3): a guia por verificar trava o fecho; os contactos iguais dão alerta. */}
                    {n.guiaPorVerificar && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-200" title={AVISO_SEM_GUIA_NO_BACKOFFICE}>
                        {SELO_SEM_GUIA}
                      </span>
                    )}
                    {/* A transição de 7 dias (d10 v2): fecha-se, com o aviso âmbar. */}
                    {n.guiaEmTransicao && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-200">
                        {AVISO_DA_TRANSICAO}
                      </span>
                    )}
                    {/* d28: os dados de pagamento do parceiro mudaram depois de o cliente contratar. */}
                    {n.dadosDePagamentoMudados && (
                      <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-bold text-red-200" title={DADOS_DE_PAGAMENTO_MUDARAM}>
                        {SELO_DOS_DADOS_MUDADOS}
                      </span>
                    )}
                    {/* d3: o parceiro diz que ainda não recebeu o que o cliente disse ter pago; ou o que já se registou. */}
                    {n.pagamentoRegistado?.estado === "em_duvida" && (
                      <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-bold text-red-200" title="O cliente disse que pagou e o parceiro diz que ainda não recebeu">
                        {SELO_PAGAMENTO_EM_DUVIDA}
                      </span>
                    )}
                    {n.pagamentoRegistado?.estado === "cliente_disse" && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-200" title="O cliente diz que pagou; falta o «Recebi» do parceiro">
                        o cliente diz que pagou
                      </span>
                    )}
                    {n.pagamentoRegistado?.pago && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold text-emerald-200" title="O parceiro confirmou que recebeu">
                        pago ao parceiro
                      </span>
                    )}
                    {/* d5: o titular do IBAN não bate com o nome do parceiro nem da empresa. */}
                    {n.dadosDePagamentoPorConfirmar === "titular" && !n.dadosDePagamentoMudados && (
                      <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-bold text-red-200" title={DADOS_DE_PAGAMENTO_A_CONFIRMAR}>
                        {SELO_DO_TITULAR_QUE_NAO_BATE}
                      </span>
                    )}
                    {/* d5: o cliente não vê o IBAN nem o MB WAY até isto — só o administrador, depois de falar com o parceiro. */}
                    {eAdministrador && n.dadosDePagamentoPorConfirmar && (
                      <button
                        type="button"
                        disabled={ocupado === `dados-${n.id}`}
                        onClick={() => confirmarDadosDePagamento(Number(n.id))}
                        className="rounded-full border border-red-400/60 px-2 py-0.5 text-xs font-bold text-red-100 hover:bg-red-500/20 disabled:opacity-40"
                      >
                        {CONFIRMEI_COM_O_PARCEIRO}
                      </button>
                    )}
                    {n.coincidencias?.length ? (
                      <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-bold text-red-200" title={avisoDasCoincidencias(n.coincidencias) ?? undefined}>
                        ⚠ cliente = parceiro? ({n.coincidencias.join(", ")})
                      </span>
                    ) : null}
                    {precisaDeSi(n) && (
                      <span
                        className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                          esperaConfirmacao(n)
                            ? "bg-amber-500/20 text-amber-200"
                            : "bg-emerald-500/20 text-emerald-200"
                        }`}
                      >
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {oQueFalta(n)}
                      </span>
                    )}
                    {/*
                      E QUANDO O PRAZO PASSOU, DIZ-SE.

                      Tirar a proposta caduca do «espera resposta» é metade do
                      trabalho; a outra é não deixar a linha calada. Sem isto,
                      o cartão passava a mostrar só «aberta» e ninguém
                      percebia que tinha havido ali um valor.
                    */}
                    {propostaExpiradaDele(n) && (
                      <span className="flex items-center gap-1 rounded-full bg-slate-700/60 px-2 py-0.5 text-xs font-semibold text-slate-400">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        proposta expirada
                      </span>
                    )}
                    {/*
                      O valor em cima da mesa, SEMPRE — e de quem é. Era isto
                      que faltava: sabia-se que havia "1 proposta" e não se via
                      o número sem abrir a troca.
                    */}
                    {(() => {
                      const ultima = propostasDe(n.propostasJson).at(-1);
                      if (n.valorAcordado) {
                        return (
                          <span className="text-xs font-semibold text-emerald-300">
                            {valorNaMesa(n.valorAcordado, p, n)}
                          </span>
                        );
                      }
                      if (!ultima) return null;
                      return (
                        <span className="text-xs text-slate-300">
                          {valorNaMesa(ultima.valor, p)}{" "}
                          <span className="text-slate-500">
                            ({ultima.por === "profissional" ? "dele" : "nosso"})
                          </span>
                        </span>
                      );
                    })()}
                    {/* d241: os dias em que o parceiro disse, na proposta, que pode ir. */}
                    {(() => {
                      const dias = diasCurtos(diasDoParceiroDoJson(n.propostasJson, new Date()));
                      return dias ? <span className="text-xs text-slate-400">pode ir {dias}</span> : null;
                    })()}
                    <span className="text-xs text-slate-600">
                      {propostasDe(n.propostasJson).length} proposta
                      {propostasDe(n.propostasJson).length === 1 ? "" : "s"}
                    </span>
                  </button>
                  {/*
                    VOLTAR A MANDAR A QUEM JÁ SAIU.

                    "Ele foi para recusados mas devia voltar para a fila para
                    todos." — 22-09-2026.

                    «Reenviar» manda o link da negociação como ela está: a quem
                    saiu, isso é um email para um ecrã que diz que já não é
                    para ele. Isto põe-no outra vez na fila — e é a
                    distribuição que decide se ele continua elegível.

                    Vive na linha DELE e não no botão geral de propósito: a
                    regra de que quem recusou fica em paz mantém-se para a
                    distribuição automática. Isto é uma pessoa a decidir sobre
                    um caso que está a ver.
                  */}
                  {(n.estado === "desistida" || n.estado === "morta") && (
                    <button
                      onClick={() => redistribuir(p.id, false, n.id)}
                      disabled={ocupado === `r${p.id}`}
                      title={`Põe o pedido outra vez na fila de ${n.profissionalNome}, com uma ligação nova.`}
                      className="flex items-center gap-1.5 rounded-lg border border-cyan-700/60 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
                    >
                      {ocupado === `r${p.id}` ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      )}
                      Voltar a mandar
                    </button>
                  )}
                  <button
                    onClick={() =>
                      reenviar(chave, { pedidoId: p.id, negociacaoId: n.id })
                    }
                    disabled={ocupado === chave}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-400 hover:bg-slate-800/60 disabled:opacity-50"
                  >
                    {ocupado === chave ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Mail className="h-3 w-3" aria-hidden="true" />
                    )}
                    Reenviar
                  </button>
                </div>
                {linksEmClaro[chave] && (
                  <LinkEmClaro
                    caminho={`/profissionais/pedidos/${linksEmClaro[chave]}`}
                    aviso="O email não saiu. Use este link."
                  />
                )}
                {/* O cliente e o parceiro com o mesmo contacto (04-11-2026, d10.3): o alerta por extenso. */}
                {n.coincidencias?.length ? (
                  <p className="ml-7 mt-1 rounded-md border border-red-900 bg-red-950/40 px-2 py-1.5 text-xs font-semibold text-red-300">
                    {avisoDasCoincidencias(n.coincidencias)}
                  </p>
                ) : null}

                {abertas.has(n.id) && (
                  <TrocaDePropostas
                    negociacao={n}
                    pedidoId={p.id}
                    onVerFotos={(lista, i) => setAVer({ lista, i })}
                    podeConfirmar={clyonPodeConfirmarOTrabalho(p, n)}
                    onMudou={carregar}
                    pedido={p}
                  />
                )}
              </div>
            );
            };
            return (
              <>
                {[...comValor, ...(verSem ? semValor : [])].map(linhaDoProfissional)}
                {semValor.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSemPropostaAVista((v) => {
                        const c = new Set(v);
                        if (c.has(p.id)) c.delete(p.id);
                        else c.add(p.id);
                        return c;
                      })
                    }
                    className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800/60"
                  >
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${verSem ? "rotate-180" : ""}`} aria-hidden="true" />
                    {verSem
                      ? "Esconder os que não propuseram"
                      : `Ver todos — mais ${semValor.length} sem proposta`}
                  </button>
                )}
              </>
            );
          })()}

        </div>
          </>
        )}
      </article>
    );
  }

  function marcar(id: number) {
    setMarcados((m) => {
      const c = new Set(m);
      if (c.has(id)) c.delete(id);
      else c.add(id);
      return c;
    });
  }

  /**
   * Arquiva os que estao marcados.
   *
   * Pergunta, como o apagar — mas com outras palavras, porque nao e a mesma
   * coisa. Arquivar tira da mesa; apagar tira do mundo. Confundir os dois num
   * so aviso e como escrever "tem a certeza?" nos dois e esperar que quem le
   * saiba a diferenca de cor.
   */
  async function arquivarMarcados() {
    if (!token || marcados.size === 0) return;
    const quantos = marcados.size;
    /*
     * OS DE VALOR FIXO PELA ROTA DELES — 20-10-2026. Ainda por fazer, saem dos
     * profissionais e quem os tinha é avisado; os feitos por confirmar
     * recusam-se (confirmam-se primeiro). As negociações, como sempre.
     */
    const deValorFixo = trabalhosClyon.filter((t) => marcados.has(t.pedidoId));
    const porFazer = deValorFixo.filter((t) =>
      (["escolher", "a_espera", "sem_ninguem", "atribuida"] as string[]).includes(t.resumo.fase),
    ).length;
    if (
      !window.confirm(
        `Arquivar ${quantos} pedido${quantos === 1 ? "" : "s"}?

` +
          `Saem da mesa e ficam no backoffice, com o histórico inteiro. ` +
          `Não são apagados.` +
          (porFazer > 0
            ? `\n\n${porFazer === 1 ? "Um de valor fixo ainda está" : `${porFazer} de valor fixo ainda estão`} por fazer: ` +
              "sai dos profissionais, e quem o tinha é avisado por WhatsApp."
            : ""),
      )
    )
      return;
    // d54: um motivo só para os dois caminhos.
    const motivo = await escolherMotivoDoFecho({ accao: "arquivar", quantos });
    if (!motivo) return;
    await arquivarPedidos([...marcados].filter((id) => !idsClyon.has(id)), motivo);
    if (deValorFixo.length > 0) await arquivarOsDeValorFixo(deValorFixo.map((t) => t.pedidoId), motivo);
    setMarcados(new Set());
  }

  /** Os de valor fixo, um de cada vez pela rota deles; o que falhar diz-se. */
  async function arquivarOsDeValorFixo(ids: number[], motivo: MotivoEscolhido) {
    if (!token) return;
    setOcupado("lote-arquivar");
    const falharam: string[] = [];
    for (const pedidoId of ids) {
      try {
        const res = await fetch("/api/admin/trabalhos-clyon", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ pedidoId, accao: "arquivar", ...motivo }),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          falharam.push(`#${pedidoId} (${d.error ?? "não foi possível"})`);
        }
      } catch {
        falharam.push(`#${pedidoId} (erro de rede)`);
      }
    }
    if (falharam.length > 0) {
      setErro((e) => [e, `Ficaram por arquivar: ${falharam.join(" · ")}.`].filter(Boolean).join(" "));
    }
    await carregar(true, temTudo);
    setOcupado(null);
  }

  /**
   * REENVIAR OS MARCADOS AOS PROFISSIONAIS.
   *
   * "Eu marquei, agora preciso da opção de reenviar pedido." — 12-09-2026,
   * depois de acrescentar profissionais novos que nunca viram os pedidos
   * parados. Um a um eram sete visitas à ficha de cada pedido.
   *
   * UM DE CADA VEZ, e não em paralelo: cada redistribuição mede a distância de
   * cada profissional ao pedido e manda emails. Seis ao mesmo tempo num
   * serverless partilhado é pedir throttling — e quem vê metade falhar em
   * paralelo não sabe qual metade. É a mesma decisão que o arquivar em lote já
   * tinha tomado.
   *
   * NÃO TOCA EM QUEM JÁ TEM O PEDIDO. Isso é garantido do lado do servidor
   * desde 12-09-2026 — antes disso, redistribuir mandava a toda a gente um
   * link novo que nunca era gravado, e o link antigo deles morria. Ver
   * `distribuir-pedido.ts`.
   */
  async function redistribuirMarcados() {
    // Os de valor fixo não se reenviam: o «Voltar a oferecer» é no cartão deles (20-10-2026).
    const ids = [...marcados].filter((id) => !idsClyon.has(id));
    if (!token || ids.length === 0) return;
    if (
      !window.confirm(
        `Reenviar ${ids.length} pedido${ids.length === 1 ? "" : "s"} aos profissionais?

` +
          `Só entram os que ainda não o têm — quem já o recebeu não é avisado ` +
          `outra vez e mantém a ligação que tem.`,
      )
    )
      return;

    setOcupado("lote-redistribuir");
    setErro("");
    let novos = 0;
    let semNinguem = 0;
    let falhados = 0;
    for (const id of ids) {
      try {
        const res = await fetch("/api/admin/negociacoes/redistribuir", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ pedidoId: id }),
        });
        const dados = await res.json();
        if (!res.ok) {
          falhados += 1;
          continue;
        }
        const chegou = Number(dados.receberam ?? 0);
        novos += chegou;
        if (chegou === 0) semNinguem += 1;
      } catch {
        falhados += 1;
      }
    }

    /*
     * O resultado dito em números, e não num "feito".
     *
     * Reenviar seis pedidos e ver a barra fechar-se não diz se alguém os
     * recebeu. O que interessa é quantas negociações NOVAS nasceram — se
     * forem zero, o problema não é o botão: é que os profissionais novos não
     * estão aprovados, ou o pedido não lhes serve. O «porquê?» de cada linha
     * diz qual das duas.
     */
    const partes: string[] = [];
    if (novos > 0) {
      partes.push(`${novos} envio(s) novo(s) a profissionais`);
    }
    if (semNinguem > 0) {
      partes.push(
        `${semNinguem} pedido(s) não chegaram a ninguém novo — veja o «porquê?» na linha`,
      );
    }
    if (falhados > 0) partes.push(`${falhados} falharam`);
    setErro(
      partes.length > 0
        ? `Reenvio: ${partes.join("; ")}.`
        : "Reenvio feito, e não havia nenhum profissional novo para avisar.",
    );

    await carregar(true);
    setOcupado(null);
    setMarcados(new Set());
  }

  /*
   * CONFIRMAR OS FEITOS MARCADOS DE UMA VEZ — 08-10-2026.
   *
   * *«Sim, também nas Negociações.»* O «Está feito» de cada cartão, com as
   * mesmas duas perguntas respondidas uma vez para todos, e a mesma rota, um
   * pedido de cada vez. Ver `confirmar-varios.ts`. Os que a rota recusar, e os
   * que o cliente confirma pelo link, ficam marcados com o porquê.
   */
  const [aConfirmarVarios, setAConfirmarVarios] = useState(false);
  const [paraQueDosVarios, setParaQueDosVarios] = useState<ParaQue | null>(null);
  const [comoDosVarios, setComoDosVarios] = useState<ComoPagou | null>(null);
  // Sem factura, o motivo escrito — sem ele não se confirma (25-10-2026, d19).
  const [motivoSemFacturaDosVarios, setMotivoSemFacturaDosVarios] = useState("");
  const [resultadoDaConfirmacao, setResultadoDaConfirmacao] = useState("");

  function marcadosAConfirmar(): PedidoAConfirmar[] {
    return pedidos
      .filter((p) => marcados.has(p.id))
      .map((p) => {
        const n = (p.negociacoes ?? []).find(esperaConfirmacao) ?? null;
        return {
          pedidoId: p.id,
          negociacao: n ? { id: n.id, criadaEm: n.criadaEm ?? null } : null,
          // Sem fotografias, a CLYON confirma com o cliente (26-10-2026).
          podeConfirmar: clyonPodeConfirmarOTrabalho(p, n),
        };
      });
  }

  /*
   * OS DE VALOR FIXO FEITOS — 20-10-2026. Confirmam-se pela rota deles, um de
   * cada vez e sem as perguntas do pagamento: num Trabalho CLYON o dinheiro
   * do cliente conta como recebido (decisão do dono, 19-10-2026).
   */
  const clyonFeitosMarcados = trabalhosClyon.filter(
    (t) => marcados.has(t.pedidoId) && t.resumo.fase === "por_confirmar" && t.resumo.atribuida,
  );
  async function confirmarOsDeValorFixo(lista: TrabalhoClyon[]): Promise<{ feitos: number[]; recusados: string[] }> {
    const feitos: number[] = [];
    const recusados: string[] = [];
    for (const t of lista) {
      try {
        const res = await fetch("/api/admin/trabalhos-clyon/confirmar", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ negociacaoId: t.resumo.atribuida?.negociacaoId, semProva: false }),
        });
        const dados = await res.json().catch(() => ({}));
        if (res.ok) feitos.push(t.pedidoId);
        else recusados.push(`#${t.pedidoId}: ${dados.error ?? "não foi possível"}`);
      } catch {
        recusados.push(`#${t.pedidoId}: erro de rede`);
      }
    }
    return { feitos, recusados };
  }
  /** Só os de valor fixo marcados — sem negociações, não há perguntas a fazer. */
  async function confirmarSoOsDeValorFixo() {
    if (!token || clyonFeitosMarcados.length === 0 || ocupado === "lote-confirmar") return;
    const lista = clyonFeitosMarcados;
    if (
      !(await confirmarSeFuturo(
        lista.map((t) => ({ pedidoId: t.pedidoId, quando: t.resumo.atribuida?.dataCombinada ?? t.dataAgendada })),
        "confirmar que estes trabalhos estão feitos",
      ))
    )
      return;
    if (
      !window.confirm(
        `Confirmar que estão feitos ${lista.length} trabalho${lista.length === 1 ? "" : "s"} de valor fixo (${lista.map((t) => `#${t.pedidoId}`).join(", ")})?\n\n` +
          "O que cada profissional recebe fica disponível na carteira dele.",
      )
    )
      return;
    setOcupado("lote-confirmar");
    setResultadoDaConfirmacao("");
    const r = await confirmarOsDeValorFixo(lista).finally(() => setOcupado(null));
    setMarcados((m) => {
      const novo = new Set(m);
      for (const id of r.feitos) novo.delete(id);
      return novo;
    });
    setResultadoDaConfirmacao(
      `${r.feitos.length} confirmado${r.feitos.length === 1 ? "" : "s"}.` +
        (r.recusados.length > 0 ? ` Ficaram ${r.recusados.length}: ${r.recusados.join("; ")}.` : ""),
    );
    if (r.feitos.length > 0) await carregar(true, temTudo);
  }

  /*
   * MAIS OPÇÕES NO LOTE — 21-10-2026. *«Ao marcar os pedidos coloque mais
   * opções, inclusive o “Já enviei”.»* — o dono.
   *
   * «Já enviei»: o orçamento (ou a proposta de um valor fixo) já foi ao
   * cliente — passam a «A aguardar cliente». Só os que têm o que enviar e
   * ainda não estão marcados.
   */
  const enviaveisNegociacao = pedidos.filter(
    (p) =>
      marcados.has(p.id) &&
      quemNegoceia(p) === "clyon" &&
      propostasParaOCliente(p.negociacoes).length > 0 &&
      !orcamentoEnviadoCobre(p),
  );
  const enviaveisClyon = trabalhosClyon.filter(
    (t) => marcados.has(t.pedidoId) && t.resumo.fase === "escolher" && !t.propostaEnviadaEm,
  );
  async function jaEnvieiMarcados() {
    if (!token || enviaveisNegociacao.length + enviaveisClyon.length === 0) return;
    setOcupado("lote-enviado");
    setErro("");
    const feitos: number[] = [];
    const falharam: string[] = [];
    const pedir = async (pedidoId: number, url: string, method: string, corpo: Record<string, unknown>) => {
      try {
        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(corpo),
        });
        if (res.ok) feitos.push(pedidoId);
        else {
          const d = await res.json().catch(() => ({}));
          falharam.push(`#${pedidoId} (${d.error ?? "não foi possível"})`);
        }
      } catch {
        falharam.push(`#${pedidoId} (erro de rede)`);
      }
    };
    for (const p of enviaveisNegociacao) {
      await pedir(p.id, "/api/admin/negociacoes", "POST", { accao: "orcamento_enviado", pedidoId: p.id });
    }
    for (const t of enviaveisClyon) {
      await pedir(t.pedidoId, "/api/admin/trabalhos-clyon", "PATCH", { pedidoId: t.pedidoId, accao: "ja_enviei" });
    }
    setOcupado(null);
    setMarcados((m) => new Set([...m].filter((id) => !feitos.includes(id))));
    if (feitos.length > 0) {
      setAviso(`${feitos.length} marcado${feitos.length === 1 ? "" : "s"} como enviado${feitos.length === 1 ? "" : "s"} — ficam em «A aguardar cliente».`);
    }
    if (falharam.length > 0) setErro(`Ficaram por marcar: ${falharam.join(" · ")}.`);
    await carregar(true, temTudo);
  }

  /*
   * CANCELAR VÁRIOS — com um motivo para todos, os da Mesa (`cancelamento.ts`).
   * Cada um pela sua rota: uma negociação como no «Cancelar pedido», um valor
   * fixo como no «Cancelar trabalho» (avisa quem o tinha). Fora os concluídos e
   * os já cancelados; o que a rota recusar diz-se.
   */
  const [aCancelarVarios, setACancelarVarios] = useState(false);
  const canceláveisNegociacao = pedidos.filter(
    (p) => marcados.has(p.id) && p.status !== "cancelado" && !pedidoConcluido(p),
  );
  const canceláveisClyon = trabalhosClyon.filter(
    (t) =>
      marcados.has(t.pedidoId) &&
      !["cancelada", "confirmada", "paga", "por_confirmar"].includes(t.resumo.fase),
  );
  async function cancelarMarcados(motivo: string): Promise<string | null> {
    if (!token) return "Sem sessão.";
    // d54: a categoria do motivo (o resumo da semana), tirada do que se escolheu na janela.
    const escolha = { motivoDoFecho: motivoDoFechoDoTexto(motivo) };
    if (!escolha.motivoDoFecho) return "Escolha o motivo para cancelar.";
    setOcupado("lote-cancelar");
    setErro("");
    const feitos: number[] = [];
    const falharam: string[] = [];
    const pedir = async (pedidoId: number, url: string, method: string, corpo: Record<string, unknown>) => {
      try {
        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(corpo),
        });
        if (res.ok) feitos.push(pedidoId);
        else {
          const d = await res.json().catch(() => ({}));
          falharam.push(`#${pedidoId} (${d.error ?? "não foi possível"})`);
        }
      } catch {
        falharam.push(`#${pedidoId} (erro de rede)`);
      }
    };
    for (const p of canceláveisNegociacao) {
      await pedir(p.id, "/api/admin/negociacoes/cancelar", "POST", { pedidoId: p.id, motivo, ...escolha });
    }
    for (const t of canceláveisClyon) {
      await pedir(t.pedidoId, "/api/admin/trabalhos-clyon", "PATCH", { pedidoId: t.pedidoId, accao: "cancelar", motivo, ...escolha });
    }
    setOcupado(null);
    setMarcados((m) => new Set([...m].filter((id) => !feitos.includes(id))));
    if (feitos.length > 0) setAviso(`${feitos.length} cancelado${feitos.length === 1 ? "" : "s"} — motivo: ${motivo}.`);
    await carregar(true, temTudo);
    return falharam.length > 0 ? `Ficaram por cancelar: ${falharam.join(" · ")}.` : null;
  }

  async function confirmarMarcados() {
    if (!token || !comoDosVarios || ocupado === "lote-confirmar") return;
    const plano = planoDeConfirmacao(marcadosAConfirmar(), {
      paraQue: paraQueDosVarios,
      como: comoDosVarios,
      motivoSemFactura: motivoSemFacturaDosVarios,
    });
    if (plano.aConfirmar.length === 0) {
      setResultadoDaConfirmacao(
        plano.deFora.length > 0
          ? `Nenhum se pode confirmar aqui: ${plano.deFora.map((f) => `#${f.pedidoId} — ${f.porque}`).join("; ")}.`
          : "Nenhum dos marcados tem trabalho feito por confirmar.",
      );
      return;
    }
    const quais = plano.aConfirmar.map((c) => `#${c.pedidoId}`).join(", ");
    const aConfirmar = new Set(plano.aConfirmar.map((c) => c.pedidoId));
    if (
      !(await confirmarSeFuturo(
        pedidos.filter((p) => aConfirmar.has(p.id)).map((p) => ({ pedidoId: p.id, quando: diaDoTrabalho(p) })),
        "confirmar que estes trabalhos estão feitos",
      ))
    )
      return;
    if (
      !window.confirm(
        `Confirmar que estão feitos ${plano.aConfirmar.length} trabalho${plano.aConfirmar.length === 1 ? "" : "s"} (${quais})?\n\n` +
          "Fecha o trabalho; não tem volta. Nos trabalhos pagos à CLYON, liberta o dinheiro de cada profissional; " +
          "nos do modelo de 15/11, a taxa da plataforma e o IVA dela aparecem na carteira do profissional, em «A pagar à CLYON», para pagar em «Pagar» " +
          `(nos contratados a partir de ${FATURA_UNICA_DESDE_CURTA}, só a taxa, sem IVA). ` +
          "O pagamento fica declarado como escolheu, e confirma-se depois nos Pagamentos." +
          (clyonFeitosMarcados.length > 0
            ? `\n\nE ${clyonFeitosMarcados.length} de valor fixo (${clyonFeitosMarcados.map((t) => `#${t.pedidoId}`).join(", ")}), sem pagamento a declarar.`
            : "") +
          (plano.deFora.length + plano.semNada > 0
            ? `\n\n${plano.deFora.length + plano.semNada} dos marcados ficam de fora (sem trabalho por confirmar, ou o cliente confirma pela ligação).`
            : ""),
      )
    )
      return;

    setOcupado("lote-confirmar");
    setResultadoDaConfirmacao("");
    const feitos: number[] = [];
    const recusados = plano.deFora.map((f) => `#${f.pedidoId}: ${f.porque}`);
    try {
      for (const c of plano.aConfirmar) {
        try {
          const res = await fetch(ROTA_DE_CONFIRMAR, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify(c.corpo),
          });
          const dados = await res.json().catch(() => ({}));
          if (res.ok) feitos.push(c.pedidoId);
          else recusados.push(`#${c.pedidoId}: ${dados.error ?? "não foi possível"}`);
        } catch {
          recusados.push(`#${c.pedidoId}: erro de rede`);
        }
      }
      // E os de valor fixo marcados, pela rota deles (20-10-2026).
      if (clyonFeitosMarcados.length > 0) {
        const r = await confirmarOsDeValorFixo(clyonFeitosMarcados);
        feitos.push(...r.feitos);
        recusados.push(...r.recusados);
      }
    } finally {
      setOcupado(null);
    }
    setMarcados((m) => {
      const novo = new Set(m);
      for (const id of feitos) novo.delete(id);
      return novo;
    });
    setAConfirmarVarios(false);
    setParaQueDosVarios(null);
    setComoDosVarios(null);
    setResultadoDaConfirmacao(
      `${feitos.length} confirmado${feitos.length === 1 ? "" : "s"}.` +
        (recusados.length > 0 ? ` Ficaram ${recusados.length}: ${recusados.join("; ")}.` : ""),
    );
    if (feitos.length > 0) await carregar(true, temTudo);
  }

  /**
   * Apaga os que estao marcados.
   *
   * A confirmacao diz o NUMERO e nao so "tem a certeza". Quem marcou doze
   * cartoes num ecra que rola nao tem como saber quantos ficaram marcados —
   * e "tem a certeza?" nao lhe diz nada que ele ja nao soubesse.
   *
   * A base pode recusar alguns: um pedido com trabalho fechado e por
   * confirmar nao se apaga, porque o profissional ainda precisa da morada e
   * tem o valor cativo. Esses voltam com o motivo escrito e ficam a vista,
   * em vez de sumirem no meio de um "apagados 10 de 12".
   */
  async function apagarMarcados() {
    if (!token || marcados.size === 0 || !podeApagar) return;
    const quantos = marcados.size;
    if (
      !(await confirmarSeFuturo(
        [
          ...pedidos.filter((p) => marcados.has(p.id)).map((p) => ({ pedidoId: p.id, quando: diaDoTrabalho(p) })),
          ...trabalhosClyon
            .filter((t) => marcados.has(t.pedidoId))
            .map((t) => ({ pedidoId: t.pedidoId, quando: t.resumo.atribuida?.dataCombinada ?? t.dataAgendada })),
        ],
        quantos === 1 ? "apagar este pedido" : "apagar estes pedidos",
      ))
    )
      return;
    if (
      !confirm(
        `Apagar ${quantos} pedido${quantos === 1 ? "" : "s"}?

` +
          `As negociações, propostas e valores acordados vão junto. ` +
          `Fica registo permanente do que foi apagado, sem as fotos.`,
      )
    ) {
      return;
    }
    // d94: o motivo (opcional) vai na notificação aos profissionais que os tinham.
    const motivoAoApagar = pedirMotivoAoApagar();
    if (motivoAoApagar === null) return;
    setAApagar(true);
    setErro("");
    setRecusados([]);
    try {
      const res = await fetch("/api/admin/negociacoes/apagar", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ids: [...marcados], ...(motivoAoApagar ? { motivo: motivoAoApagar } : {}) }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível apagar.");
        setRecusados(dados.recusados ?? []);
        return;
      }
      setRecusados(dados.recusados ?? []);
      setMarcados(new Set());
      await carregar(true);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAApagar(false);
    }
  }

  if (!ready || aCarregar) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div>
      {/* Por cima de tudo, e sem sair da mesa. */}
      {aVer && (
        <VisorDeFotos
          fotos={aVer.lista}
          indiceInicial={aVer.i}
          onFechar={() => setAVer(null)}
        />
      )}
      <header className="mb-2 flex items-start justify-between gap-4">
        <p className="text-[11px] text-slate-500">
          {mostrar === "clyon"
            ? `${daClyon.length} negociação(ões) da CLYON.`
            : mostrar === "clientes"
              ? `${dosClientes.length} negociação(ões) de clientes.`
              : temTudo
                ? `${pedidos.length} pedidos na plataforma.`
                : `${pedidos.length} pedidos na mesa — os mais recentes. Escreva na caixa de pesquisa para procurar em todos.`}{" "}
          Carregue num cartão para ver só esse bloco, ou em «Geral» para os ver todos; o título de cada bloco abre e fecha.
        </p>
        {/*
          O botão "Actualizar" saiu daqui.

          O ecrã passou a ir buscar dados sozinho de 30 em 30 segundos, e um
          botão de recarregar ao lado disso só semeia dúvida: quem o vê
          assume que o que está no ecrã está velho. No lugar dele fica a
          única coisa que ele realmente respondia — há quanto tempo isto foi
          lido — que se pode ignorar quando não interessa.
        */}
        <span className="shrink-0 text-[10px] text-slate-500" aria-live="polite">
          {quandoFoiLido}
        </span>
      </header>


      {/*
        A BUSCA, ANTES DOS CARTÕES.

        Fica acima dos totais de propósito: os cartões são um filtro, e a busca
        manda sobre eles — pô-la por baixo sugeria o contrário, que era
        procurar dentro do que o cartão deixou. A lupa e o «limpar» vivem
        dentro da caixa; o resultado é dito por palavras logo abaixo, porque
        uma lista que encolhe sem explicação lê-se como uma avaria.
      */}
      {avisoDeData}
      <div className="mb-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {/*
            O FILTRO POR PROFISSIONAL, ao lado da busca e com o mesmo peso: os
            dois dizem que pedidos entram na mesa, e os cartões contam o resto.
          */}
          <select
            value={profissional}
            onChange={(e) => setProfissional(e.target.value)}
            aria-label="Filtrar por profissional"
            className={`rounded-lg border bg-slate-950 px-2.5 py-1.5 text-xs outline-none transition focus:border-cyan-500 sm:w-56 ${
              aFiltrarProfissional ? "border-cyan-500 text-cyan-200" : "border-slate-700 text-slate-300"
            }`}
          >
            <option value="">Todos os profissionais</option>
            {profissionaisNaMesa.map((pr) => (
              <option key={pr.id} value={String(pr.id)}>
                {pr.nome}
              </option>
            ))}
          </select>
          {/* O tipo na mesma linha do profissional — 23-10-2026, uma linha a menos. */}
          {/* O TIPO — 20-10-2026: os dois juntos, ou só um deles. */}
          {comValorFixo && (
            <div role="group" aria-label="Tipo de pedido" className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Tipo:</span>
              {(
                [
                  ["todos", "Todos"],
                  ["fixo", "Valor fixo"],
                  ["negociacao", "Negociação"],
                ] as const
              ).map(([id, rotulo]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTipo(id)}
                  aria-pressed={tipo === id}
                  className={`rounded-full border px-2.5 py-0.5 font-semibold transition ${
                    tipo === id ? "border-cyan-400 bg-cyan-500/10 text-cyan-100" : "border-slate-700 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {rotulo}
                </button>
              ))}
            </div>
          )}
        </div>
        {(aProcurar || aFiltrarProfissional) && (
          <p className="mt-2 text-xs text-slate-400" aria-live="polite">
            {encontrados === 0
              ? aProcurar
                ? "Nenhum pedido com isso — experimente só o apelido, os últimos dígitos do telemóvel, ou o número do pedido."
                : "Nenhum pedido deste profissional."
              : `${encontrados} pedido${encontrados === 1 ? "" : "s"} em toda a mesa` +
                (aFiltrarProfissional
                  ? ` com ${profissionaisNaMesa.find((pr) => String(pr.id) === profissional)?.nome ?? "este profissional"}`
                  : "") +
                (soOBloco && aProcurar ? ", incluindo os de fora do bloco escolhido" : "") +
                "."}
            {aFiltrarProfissional && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => setProfissional("")}
                  className="font-semibold text-cyan-400 hover:underline"
                >
                  Ver todos
                </button>
              </>
            )}
          </p>
        )}
      </div>

      {/*
        Os cartões dos totais — cada um é um filtro, como na Agenda. O de
        «Precisa de si» puxa o olho quando há alguém à espera; em EMERALD e não
        em rose, porque nesta mesa o verde já é "está à espera de si" (a
        faixa, o anel do cartão, o botão Responder) e ele conhece-o.
      */}
      {/* `mb-6` aqui e não nos vizinhos: o que vem a seguir (erro, recusados,
          barra dos marcados, o registo) só tem margem por baixo, e sem esta a
          fila dos cartões colava-se ao primeiro deles — o "tudo junto" outra vez. */}
      {/*
        O «GERAL» — 08-10-2026. *«Crie o botão "GERAL" e que venha por padrão
        em aberto, ele deve ficar em primeiro, organize os botões e deixe-os com
        dimensões iguais.»* É o «todos os blocos», que já era o estado de
        partida (`soOBloco` nulo), agora com cartão próprio à cabeça; o número
        é a soma dos blocos deste modo, que não se sobrepõem.

        A GRELHA dá a todos a mesma largura e, com `auto-rows-fr`, a mesma
        altura — também quando partem em duas linhas num ecrã estreito. O «por
        ver» dos Concluídos foi para o lado do número, para não esticar só aquele.
      */}
      {/*
        A LINHA DISCRETA — d142 (27-11-2026, dono). *«A mesa de trabalho em
        destaque e em primeiro; o resto em botões pequenos numa linha discreta,
        com contador; ao carregar abre por baixo.»* Depois do filtro e antes dos
        cartões: o «Precisa de si», as propostas há mais de 24 h, cada grupo do
        «Do nosso lado» (d14: o que espera pela CLYON, de todas as fontes, só
        leitura; cada linha procura o pedido na Mesa, lendo a mesa inteira que
        está carregada e não o que a procura deixa passar) e os fechados da
        semana (d54). Cada um devolve botões e o seu conteúdo aberto, que vai
        para o fim da linha a toda a largura (`linhaDaMesa.ts`).
      */}
      {(linhaDoPrecisaDeSi || mostrar === "tudo" || mostrar === "clyon") && (
        <div role="group" aria-label="O que está à espera" className="mb-2 flex flex-wrap items-center gap-1.5">
          {linhaDoPrecisaDeSi}
          {/*
            d140b (27-11-2026, dono): as mensagens no pedido por responder são um
            botão próprio da linha, fora do «Precisa de si» e do contador dele.
          */}
          <MensagensNoPedido
            token={token}
            onAbrirPedido={(id) => {
              setBusca(`#${id}`);
              if (idsClyon.has(id)) irAoTrabalhoClyon(id);
              else
                window.setTimeout(
                  () => document.getElementById(`pedido-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
                  120,
                );
            }}
          />
          {(mostrar === "tudo" || mostrar === "clyon") && (
            <DoNossoLado
              token={token}
              pedidos={pedidos}
              trabalhosClyon={trabalhosClyon}
              emSeguimento={pedidosEmSeguimento}
              onAbrirPedido={(id) => {
                setBusca(`#${id}`);
                if (idsClyon.has(id)) irAoTrabalhoClyon(id);
                else
                  window.setTimeout(
                    () => document.getElementById(`pedido-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
                    120,
                  );
              }}
            />
          )}
          {mostrar === "tudo" && <MotivosDaSemana token={token} />}
        </div>
      )}

      {/* «Alterações do cliente» (S17, 29-10-2026): só aparece quando há, com o número à cabeça. */}
      {mostrar !== "clyon" && <AlteracoesDoCliente token={token} />}
      <div className="mb-3 mt-2 grid auto-rows-fr grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">
        {blocosDoModo.map((b) => {
          const n = quantosNoBloco(b.chave);
          const escolhido = soOBloco === b.chave;
          const alarme = (b.chave === "n1" && n > 0) || (b.chave === "porConfirmar" && feitosAtrasados > 0);
          return (
            <button
              key={b.chave}
              type="button"
              onClick={() => escolherBloco(escolhido ? null : b.chave)}
              aria-pressed={escolhido}
              title={escolhido ? "Voltar a mostrar todos os blocos" : `Ver só ${b.titulo.toLowerCase()}`}
              className={classeDoFiltro(escolhido, alarme)}
            >
              <p className={TITULO_DO_FILTRO}>{b.titulo}</p>
              <p className="flex items-baseline gap-2">
                <span className={`text-lg font-bold leading-tight ${b.corDoNumero}`}>{n}</span>
                {b.chave === "concluidos" && concluidosPorVer > 0 && (
                  <span className="text-[11px] font-semibold text-emerald-300">{concluidosPorVer} por ver</span>
                )}
              </p>
            </button>
          );
        })}
        {/* O «GERAL» EM ÚLTIMO — d147 (27-11-2026, dono). */}
        <button
          type="button"
          onClick={() => escolherBloco(null)}
          aria-pressed={soOBloco === null}
          title="Ver todos os blocos"
          className={classeDoFiltro(soOBloco === null, false)}
        >
          <p className={TITULO_DO_FILTRO}>Geral</p>
          <p className="text-lg font-bold leading-tight text-slate-100">
            {blocosDoModo.reduce((soma, b) => soma + quantosNoBloco(b.chave), 0) + semBloco.length}
          </p>
        </button>
      </div>

      {soOBloco && (
        <p className="-mt-1.5 mb-3 text-[11px] text-slate-400">
          A mostrar só{" "}
          <strong className="text-slate-200">
            {BLOCOS.find((b) => b.chave === soOBloco)?.titulo.toLowerCase()}
          </strong>
          .{" "}
          <button
            type="button"
            onClick={() => escolherBloco(null)}
            className="underline decoration-slate-600 underline-offset-2 hover:text-slate-200"
          >
            Ver todos os blocos
          </button>
        </p>
      )}

      {erro && (
        <p className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erro}
        </p>
      )}

      {aviso && (
        <div className="mb-3 flex items-start justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          <p>
            {aviso}
            {avisoLeva && (
              <>
                {" "}
                {/* Sublinhado por borda: o `a { text-decoration: none }` do
                    globals.css está fora das camadas e ganha ao `underline`. */}
                <a
                  href={avisoLeva.href}
                  className="border-b border-emerald-400/60 font-semibold text-emerald-100 hover:text-white"
                >
                  {avisoLeva.rotulo}
                </a>
              </>
            )}
          </p>
          <button
            onClick={() => {
              setAviso("");
              setAvisoLeva(null);
            }}
            className="shrink-0 text-xs text-emerald-300/80 hover:text-emerald-100"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Os que a base se recusou a apagar, com o motivo de cada um.
          Um "apagados 10 de 12" nao diz quais sao os dois nem porque. */}
      {recusados.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
          <p className="text-sm font-semibold text-amber-200">
            {recusados.length} pedido{recusados.length === 1 ? " não foi" : "s não foram"} apagado
            {recusados.length === 1 ? "" : "s"}
          </p>
          <ul className="mt-1 space-y-1">
            {recusados.map((r) => (
              <li key={r.id} className="text-xs text-amber-200/80">
                <strong>#{r.id}</strong> — {r.motivo}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* A barra so aparece quando ha algo marcado. Um botao de apagar sempre
          visivel e um botao de apagar a espera de um clique distraido. */}
      {marcados.size > 0 && (
        // Neutra, e não vermelha. A barra era vermelha por só ter uma saída
        // que agia — apagar — e a cor era o aviso. Com arquivar ao lado, o
        // vermelho passou a gritar sobre a acção normal: o alarme fica no
        // botão que o merece, não na barra inteira.
        <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-600 bg-slate-900/90 px-4 py-3 backdrop-blur">
          <p className="text-sm font-semibold text-slate-100">
            {marcados.size} pedido{marcados.size === 1 ? "" : "s"} seleccionado
            {marcados.size === 1 ? "" : "s"}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMarcados(new Set())}
              className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60"
            >
              Desmarcar
            </button>
            {/* Confirmar os feitos: abre as duas perguntas por baixo da barra. */}
            <button
              onClick={() => {
                setResultadoDaConfirmacao("");
                // Só os de valor fixo: não há perguntas do pagamento, confirma-se já (20-10-2026).
                if (!marcadosAConfirmar().some((p) => p.negociacao && p.podeConfirmar)) void confirmarSoOsDeValorFixo();
                else setAConfirmarVarios((v) => !v);
              }}
              disabled={
                ocupado === "lote-confirmar" ||
                (!marcadosAConfirmar().some((p) => p.negociacao && p.podeConfirmar) && clyonFeitosMarcados.length === 0)
              }
              aria-expanded={aConfirmarVarios}
              title={
                !marcadosAConfirmar().some((p) => p.negociacao && p.podeConfirmar) && clyonFeitosMarcados.length === 0
                  ? "Nenhum dos marcados tem trabalho feito que a CLYON possa confirmar (os clientes com email confirmam pela ligação)."
                  : "Dá os trabalhos feitos por confirmados; nas negociações, todos com a mesma resposta sobre o pagamento."
              }
              className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-40"
            >
              {ocupado === "lote-confirmar" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Confirmar os feitos ·{" "}
              {marcadosAConfirmar().filter((p) => p.negociacao && p.podeConfirmar).length + clyonFeitosMarcados.length}
            </button>
            {/*
              REENVIAR, E É O PRIMEIRO A AGIR.

              "Eu marquei, agora preciso da opção de reenviar pedido." A barra
              tinha três saídas — desmarcar, arquivar, apagar — e todas tiravam
              pedidos da frente. Nenhuma os punha a andar, que é o que se quer
              fazer a seis pedidos parados quando entram profissionais novos.

              Fica antes das outras duas porque é a única construtiva: as que
              tiram ficam do lado onde já estão, ao pé do vermelho.
            */}
            <button
              onClick={redistribuirMarcados}
              disabled={
                ocupado === "lote-redistribuir" ||
                ocupado === "lote-arquivar" ||
                aApagar ||
                [...marcados].every((id) => idsClyon.has(id))
              }
              title="Manda-os aos profissionais que ainda não os têm. Quem já os recebeu não é avisado outra vez."
              className="flex items-center gap-1.5 rounded-lg border border-cyan-600/60 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
            >
              {ocupado === "lote-redistribuir" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Reenviar aos profissionais
            </button>
            {/*
              ARQUIVAR, AO LADO DE APAGAR E ANTES DELE.

              A barra dava duas saídas: desmarcar, ou apagar. Quem tem seis
              pedidos velhos na mesa e os quer tirar da frente não os quer
              APAGAR — quer arrumá-los. Sem esta opção, ou ficavam na mesa a
              ocupar a vista, ou desapareciam para sempre por ser o único botão
              à mão.

              A rota é a mesma de arquivar um a um, e vai um de cada vez de
              propósito: vinte em paralelo num serverless partilhado é pedir
              throttling, e quem vê metade falhar em paralelo não sabe qual
              metade.
            */}
            <button
              onClick={arquivarMarcados}
              disabled={ocupado === "lote-arquivar" || aApagar}
              title="Tira-os da mesa sem os apagar — ficam no backoffice, com o histórico"
              className="flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              {ocupado === "lote-arquivar" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Arquivar
            </button>
            {/* «Já enviei» e «Cancelar» — 21-10-2026, «coloque mais opções». */}
            <button
              onClick={() => void jaEnvieiMarcados()}
              disabled={ocupado != null || enviaveisNegociacao.length + enviaveisClyon.length === 0}
              title={
                enviaveisNegociacao.length + enviaveisClyon.length === 0
                  ? "Nenhum dos marcados tem orçamento (ou proposta) por marcar como enviado."
                  : "O orçamento já foi ao cliente por outro canal — passam a «A aguardar cliente»"
              }
              className="flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
            >
              {ocupado === "lote-enviado" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Já enviei · {enviaveisNegociacao.length + enviaveisClyon.length}
            </button>
            <button
              onClick={() => setACancelarVarios((v) => !v)}
              disabled={ocupado != null || canceláveisNegociacao.length + canceláveisClyon.length === 0}
              aria-expanded={aCancelarVarios}
              title="Cancelar os marcados, com um motivo para todos — sem os apagar"
              className="flex items-center gap-1.5 rounded-lg border border-rose-500/50 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/10 disabled:opacity-40"
            >
              {ocupado === "lote-cancelar" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Cancelar · {canceláveisNegociacao.length + canceláveisClyon.length}
            </button>
            {podeApagar && (
              <button
                onClick={apagarMarcados}
                disabled={aApagar || ocupado === "lote-arquivar"}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {aApagar ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Apagar
              </button>
            )}
          </div>
          {aCancelarVarios && (
            <MotivoParaCancelarVarios
              quantos={canceláveisNegociacao.length + canceláveisClyon.length}
              aCancelar={ocupado === "lote-cancelar"}
              onCancelar={async (motivo) => {
                const falhou = await cancelarMarcados(motivo);
                if (!falhou) setACancelarVarios(false);
                return falhou;
              }}
              onFechar={() => setACancelarVarios(false)}
            />
          )}
          {aConfirmarVarios && (
            <div className="w-full space-y-2 border-t border-slate-700 pt-3">
              {precisaDoParaQue(marcadosAConfirmar()) && (
                <fieldset className="flex flex-wrap items-center gap-1.5">
                  <legend className="mb-1 w-full text-xs font-semibold text-slate-200">
                    Para que foi o pagamento? <span className="font-normal text-slate-500">(nos de IVA incluído não se pergunta)</span>
                  </legend>
                  {PARA_QUE.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setParaQueDosVarios(o.id)}
                      aria-pressed={paraQueDosVarios === o.id}
                      title={o.ajuda}
                      className={`rounded-md border px-2.5 py-1 text-xs ${
                        paraQueDosVarios === o.id
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-100"
                          : "border-slate-700 text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      {o.rotulo}
                    </button>
                  ))}
                </fieldset>
              )}
              {/* Sem factura, o motivo escrito — sem ele não se confirma (25-10-2026, d19). */}
              {precisaDoParaQue(marcadosAConfirmar()) && paraQueDosVarios === "sem_factura" && (
                <CampoDoMotivoSemFactura valor={motivoSemFacturaDosVarios} onMudar={setMotivoSemFacturaDosVarios} />
              )}
              <fieldset className="flex flex-wrap items-center gap-1.5">
                <legend className="mb-1 w-full text-xs font-semibold text-slate-200">
                  Como é que os clientes pagaram?
                </legend>
                {COMO_PAGOU.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setComoDosVarios(o.id)}
                    aria-pressed={comoDosVarios === o.id}
                    title={o.ajuda}
                    className={`rounded-md border px-2.5 py-1 text-xs ${
                      comoDosVarios === o.id
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-100"
                        : "border-slate-700 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    {o.rotulo}
                  </button>
                ))}
              </fieldset>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => void confirmarMarcados()}
                  disabled={
                    ocupado === "lote-confirmar" ||
                    !comoDosVarios ||
                    (precisaDoParaQue(marcadosAConfirmar()) && !paraQueDosVarios) ||
                    (precisaDoParaQue(marcadosAConfirmar()) &&
                      paraQueDosVarios === "sem_factura" &&
                      !lerMotivoSemFactura(motivoSemFacturaDosVarios).ok)
                  }
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-40"
                >
                  {ocupado === "lote-confirmar" ? "A confirmar…" : "Confirmar que estão feitos"}
                </button>
                <span className="text-[11px] text-slate-400">
                  A mesma resposta para todos. Quem tiver sido pago de outra forma, confirme no cartão dele.
                </span>
              </div>
            </div>
          )}
          {resultadoDaConfirmacao && (
            <p className="w-full text-xs text-slate-200">{resultadoDaConfirmacao}</p>
          )}
        </div>
      )}

      {mostrar !== "clientes" && (
        <RegistarPedido
          onCriado={() => carregar(true)}
          onEditar={(id) => setAEditarPlataforma(id)}
          // O registo acaba na escolha do «Orçamentos novos» — 20-10-2026.
          escolherValorFixo={
            podeOferecerTrabalhoClyon
              ? (r) => (
                  <FormularioDaOferta
                    token={token}
                    pedidoId={r.id}
                    alcance={r.alcance}
                    referencia={r.valorDePartida}
                    baseInicial={r.base}
                    onOferecido={(msg) => void trabalhoClyonOferecido(msg)}
                  />
                )
              : undefined
          }
        />
      )}

      {/*
        UMA LISTA SÓ, ORDENADA POR QUEM ESPERA — AGORA EM BLOCOS.

        Havia duas: "Negociações da CLYON" e "Negociações dos clientes" —
        separadas por DE ONDE o pedido tinha entrado. Decisão dele: "coloque
        todos os pedidos num único lugar, independente de onde venha; pode
        mostrar a origem mas não separá-lo por isso". A origem passou a ser
        uma etiqueta na linha; o que agrupa é a única pergunta que interessa a
        quem gere — de quem é a vez.

        "Aqui também precisa de organização." Os níveis eram linhas finas no
        meio de uma lista corrida, a faixa verde e o bloco âmbar viviam por
        cima dela, e Concluídos e Cancelados por baixo, cada um com o seu
        desenho. Passam a ser seis blocos iguais (ver BLOCOS), com o padrão da
        Agenda: título colado ao topo que abre e fecha, contagem, a linha do
        que fazer, e o cabeçalho das colunas uma vez por bloco aberto. Dentro
        de cada bloco, do mais recente para o mais antigo, como ele pediu.
      */}
      <div className="mt-6 space-y-6">
        {blocosVisiveis.map((b) => {
          const quantos = quantosNoBloco(b.chave);
          /*
           * Um bloco vazio não aparece — a não ser que tenha sido escolhido
           * em cima, e aí diz que está vazio em vez de desaparecer.
           */
          // Com todos em seguimento (d83), o bloco fica: a linha «Em seguimento · N» mostra-os.
          // d138: e com trabalhos sem dia há 4+ dias, o «Precisa de si» aparece (são dele).
          if (quantos === 0 && soOBloco !== b.chave && !(b.chave === "n1" && (emSeguimentoNoN1.length > 0 || semDiaVermelhos.length > 0))) return null;
          /*
           * Escolher um cartão é um pedido para VER: o bloco abre sem mexer
           * em `fechados`. Ao voltar a todos, Concluídos volta a estar como
           * estava — fechado, se ninguém o abriu pelo título.
           */
          /*
           * A procurar, um bloco com resultados abre-se sozinho — e um sem
           * resultados fica fechado, para a lista não encher de cabeçalhos
           * vazios. «Concluídos» nasce fechado, e é lá que muitas vezes está o
           * pedido que se anda a procurar.
           */
          // d110: a procurar, um «Precisa de si» só com pedidos em seguimento conta 0 mas tem-nos — não fecha.
          const fechado = aProcurar
            ? quantosNoBloco(b.chave) === 0 && !(b.chave === "n1" && emSeguimentoNoN1.length > 0)
            : soOBloco === b.chave
              ? false
              : fechados.has(b.chave);
          const [corTexto, corBorda] = b.cor.split(" ");
          return (
            <section key={b.chave} aria-labelledby={`mesa-${b.chave}`}>
              {/*
                O TÍTULO DO BLOCO fica colado ao topo enquanto o bloco rola:
                com doze pedidos à espera, a pessoa a meio da lista continua a
                saber em que bloco está. A barra dos marcados (`z-20`) fica por
                cima dele quando as duas estão presas — a barra ganha, porque é
                a que age.
              */}
              <button
                type="button"
                onClick={() => alternarFechado(b.chave)}
                aria-expanded={!fechado}
                className={`sticky top-0 z-10 flex w-full items-center gap-2.5 rounded-xl border-l-4 bg-slate-900 px-3 py-1.5 text-left ${corBorda} hover:bg-slate-800/80`}
              >
                <b.Icone className={`h-3.5 w-3.5 shrink-0 ${corTexto}`} aria-hidden="true" />
                <h3 id={`mesa-${b.chave}`} className={`text-xs font-bold uppercase tracking-wider ${corTexto}`}>
                  {b.titulo}
                </h3>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                  {quantos}
                </span>
                {/* d110: os em seguimento não contam no número, mas estão no bloco. */}
                {b.chave === "n1" && emSeguimentoNoN1.length > 0 && (
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                    + {emSeguimentoNoN1.length} em seguimento
                  </span>
                )}
                {/* d138: os trabalhos sem dia há 4 dias ou mais contam no selo, a vermelho. */}
                {b.chave === "n1" && semDiaVermelhos.length > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-bold text-white">
                    {semDiaVermelhos.length} por marcar há 4+ dias
                  </span>
                )}
                {/* O selo passa a alerta: feitos há dois dias ou mais sem confirmação (27-10-2026). */}
                {b.chave === "porConfirmar" && feitosAtrasados > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-bold text-white">
                    {feitosAtrasados} há 2+ dias
                  </span>
                )}
                {/* Visível com o bloco fechado — é o "deve ficar destacado" dele. */}
                {b.chave === "concluidos" && concluidosPorVer > 0 && (
                  <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-xs font-bold text-slate-950">
                    {concluidosPorVer} por ver
                  </span>
                )}
                <span className="hidden min-w-0 flex-1 truncate text-[11px] text-slate-500 sm:block">
                  {b.dica}
                </span>
                {fechado ? (
                  <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                ) : (
                  <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                )}
              </button>

              {/*
                SEM DATA HÁ 4 DIAS OU MAIS — d138 (27-11-2026, o dono): «não podemos
                aceitar que os trabalhos fiquem mais de 4 dias sem data nem
                horário». Um cartão vermelho por trabalho, do mais antigo para o
                mais recente; carregar leva ao cartão dele.
              */}
              {b.chave === "n1" && !fechado && semDiaVermelhos.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2 px-1 text-xs">
                  {semDiaVermelhos.map((x) => (
                    <button
                      key={`sem-dia-${x.negociacaoId}`}
                      type="button"
                      onClick={() =>
                        idsClyon.has(x.pedidoId)
                          ? irAoTrabalhoClyon(x.pedidoId)
                          : document.getElementById(`pedido-${x.pedidoId}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
                      }
                      className="rounded-md border border-rose-500/70 bg-rose-500/15 px-2.5 py-1 font-semibold text-rose-200 hover:bg-rose-500/25"
                    >
                      #{x.pedidoId} · {x.semDia.etiqueta}
                    </button>
                  ))}
                </div>
              )}

              {/* Marcar os feitos todos, para os confirmar de uma vez na barra. */}
              {b.chave === "porConfirmar" && !fechado && quantos > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2 px-1 text-xs text-slate-400">
                  <button
                    type="button"
                    onClick={() =>
                      setMarcados(
                        (m) =>
                          new Set([...m, ...porNivel.porConfirmar.map((p) => p.id), ...clyonDoBloco("porConfirmar").map((t) => t.pedidoId)]),
                      )
                    }
                    className="rounded-md border border-amber-600/60 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/20"
                  >
                    Marcar os {quantos}
                  </button>
                  <span>e confirmá-los todos de uma vez na barra de cima.</span>
                </div>
              )}

              {/*
                HÁ QUANTO TEMPO — 27-10-2026. Cada feito com os dias que leva à
                espera (hora de Lisboa); os de dois dias ou mais em cima, a
                vermelho. Carregar leva ao cartão.
              */}
              {b.chave === "porConfirmar" && !fechado && feitosOrdenados.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2 px-1 text-xs text-slate-400">
                  {feitosOrdenados.map((f) => {
                    const atrasado = passouDoPrazo(f.dias);
                    return (
                      <button
                        key={f.chave}
                        type="button"
                        onClick={() =>
                          f.clyon
                            ? irAoTrabalhoClyon(f.id)
                            : document.getElementById(`pedido-${f.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
                        }
                        className={
                          atrasado
                            ? "rounded-md border border-rose-500/70 bg-rose-500/15 px-2.5 py-1 font-semibold text-rose-200 hover:bg-rose-500/25"
                            : "rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-semibold text-slate-300 hover:bg-slate-800"
                        }
                      >
                        #{f.id} · {f.quem || "Cliente sem nome"}
                        {f.dias != null && <span className="ml-1.5 font-normal">· feito {haQuantosDias(f.dias)}</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              {/*
                OS QUE FALTAM VER, PELO NOME — 22-10-2026. *«Está a mostrar 1 por
                ver nos concluídos, mas não tem nenhuma diferença entre os
                pedidos, não sei qual abrir.»* Em 42 cartões, o número sozinho
                não diz qual. Cada um leva ao cartão dele.
              */}
              {b.chave === "concluidos" && !fechado && concluidosPorVer > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2 px-1 text-xs text-slate-400">
                  <span className="font-semibold text-amber-200">Por ver:</span>
                  {concluidos
                    .filter((p) => !p.concluidoVistoEm)
                    .map((p) => (
                      <button
                        key={`p${p.id}`}
                        type="button"
                        onClick={() =>
                          document.getElementById(`pedido-${p.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
                        }
                        className="rounded-md border border-amber-500/60 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/20"
                      >
                        #{p.id} · {p.contactName || "Cliente sem nome"}
                      </button>
                    ))}
                  {clyonDoBloco("concluidos")
                    .filter((t) => !t.concluidoVistoEm)
                    .map((t) => (
                      <button
                        key={`c${t.pedidoId}`}
                        type="button"
                        onClick={() =>
                          document.getElementById(`trabalho-${t.pedidoId}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
                        }
                        className="rounded-md border border-amber-500/60 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/20"
                      >
                        #{t.pedidoId} · {t.cliente || "Cliente sem nome"}
                      </button>
                    ))}
                  <span>— carregue para ir ao cartão; fecha-se com «Guardar a resposta» ou «Sem resposta do cliente — fechar» (abri-lo dá-o por visto quando já tem nota).</span>
                </div>
              )}

              {b.chave === "porEnviar" ? (
                /*
                  Montado SEMPRE que o bloco é visível, fechado ou não: o
                  componente guarda a busca, os marcados e o "Mais antigos"
                  aberto, e fechar o bloco pelo título não os pode perder.
                  Ele é que decide não desenhar nada quando `aberto` é falso.
                */
                <>
                  <PedidosPorPromover
                    aberto={!fechado}
                    pedidos={porPromoverNaMesa}
                    ocupado={ocupado}
                    onPromover={promover}
                    token={token}
                    onArquivar={arquivarPedido}
                    onArquivarVarios={arquivarPedidos}
                    onApagar={apagarPedidos}
                    podeApagar={podeApagar}
                    aApagar={aApagar}
                    onEditar={setAEditarPlataforma}
                    onTrabalhoClyon={podeOferecerTrabalhoClyon ? trabalhoClyonOferecido : undefined}
                    notas={notas}
                    onForaDaZona={(texto, falhou) => {
                      if (falhou) {
                        setErro(texto);
                        return;
                      }
                      setAviso(texto);
                      void carregar(true);
                    }}
                  />
                  {/*
                    OS LEMBRETES DO QUE FALTA ACABADOS — d71, 19-11-2026. Já saíram do
                    bloco (cancelados pelo cliente, arquivados sem resposta); ficam
                    aqui 7 dias, para se ver o que a rotina fez.
                  */}
                  {!fechado && lembretesAcabados.length > 0 && (
                    <p className="mt-2 pl-1 text-[11px] leading-5 text-slate-500">
                      Lembretes do que falta, últimos 7 dias:{" "}
                      {lembretesAcabados.map((a) => `#${a.pedidoId} ${a.linha}`).join(" · ")}
                    </p>
                  )}
                  {/* Só o pai diz "Nada aqui.": o filho, sem pedidos, não desenha
                      nada — senão apareciam duas mensagens de vazio empilhadas. */}
                  {!fechado && quantos === 0 && (
                    <p className="mt-2 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-4 text-center text-sm text-slate-500">
                      Nada aqui.
                    </p>
                  )}
                </>
              ) : (
                !fechado && (
                  <div className="mt-2 pl-1">
                    {/* No cabeçalho a dica é `hidden sm:block`; em ecrãs estreitos
                        a instrução não pode desaparecer. */}
                    <p className="mb-3 text-xs text-slate-500 sm:hidden">{b.dica}</p>
                    {quantos === 0 ? (
                      <p className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-4 text-center text-sm text-slate-500">
                        Nada aqui.
                      </p>
                    ) : (
                      <>
                        {/* ── Propostas à espera de nós ─────────────────────────
                            O profissional contrapropõe e fica à espera. Até aqui
                            nada dizia isso: a negociação ficava fechada num cartão
                            no fundo da página, a dizer "aberta · 2 propostas" como
                            todas as outras. (Dizia-se aqui que a proposta expirava
                            em 48 horas — já não expira, ver `AS_PROPOSTAS_EXPIRAM`,
                            e por isso pode ficar à espera sem fim.)

                            Estes atalhos existem para essa resposta não se perder
                            por ninguém a ter visto. Saltam para o pedido e a
                            negociação já lá está aberta. Era uma faixa inteira por
                            cima da mesa; a explicação das 48 horas passou para a
                            dica do bloco e ficou só a fila de chips — a única coisa
                            que mais nada faz.

                            A NOTA QUE AQUI ESTAVA DIZIA O CONTRÁRIO, e a 23-09-2026
                            deixou de ser verdade: explicava que a conta dos chips
                            podia ser MENOR do que a do bloco, porque o bloco também
                            levava pedidos conduzidos pelo cliente e trabalho por
                            confirmar. Os primeiros foram para «A aguardar cliente» e
                            os segundos já estavam nos «Feitos». Agora os chips são
                            o próprio bloco — ver `aEsperar`. */}
                        {b.chave === "n1" && (atalhosDoN1.length > 0 || atalhosClyonDoN1.length > 0) && (
                          <div className="mb-3 flex flex-wrap items-center gap-2">
                            <Clock className="h-4 w-4 text-ciano-texto" aria-hidden="true" />
                            {/*
                              A FRASE DEIXOU DE CONTAR — 23-09-2026.
                              Dizia «4 pedidos estão à espera de si» por cima de um
                              bloco chamado «Precisa de si» com o mesmo 4 ao lado do
                              título. O número já estava dito duas vezes; o que só
                              isto faz é abrir a negociação ao saltar.
                            */}
                            <span className="text-xs text-ciano-texto">
                              Salte para um e a negociação abre já:
                            </span>
                            {atalhosDoN1.map((p) => {
                              const pendentes = p.negociacoes.filter(precisaDeSi);
                              const proposta = pendentes
                                .flatMap((n) => propostasDe(n.propostasJson))
                                .find((x) => x.estado === "pendente" && x.por === "profissional");
                              // Num pedido que so espera a contratacao nao ha proposta
                              // pendente — o valor que interessa mostrar e o ja acordado.
                              const valor =
                                proposta?.valor ??
                                (pendentes.find((n) => n.valorAcordado)?.valorAcordado != null
                                  ? Number(pendentes.find((n) => n.valorAcordado)!.valorAcordado)
                                  : null);
                              return (
                                <a
                                  key={p.id}
                                  href={`#pedido-${p.id}`}
                                  onClick={() =>
                                    // Sem o auto-abrir, o salto aterrava numa linha fechada —
                                    // abrir aqui é o que faz o atalho valer alguma coisa.
                                    setNegociacoesVisiveis((v) => new Set([...v, p.id]))
                                  }
                                  className="rounded-lg border border-ciano/40 bg-ciano/14 px-3 py-2 text-xs font-semibold text-ciano-texto hover:bg-ciano/25"
                                >
                                  #{p.id} · {p.contactName ?? "—"}
                                  {valor != null && (
                                    <span className="ml-2 font-bold text-white">
                                      {valor.toFixed(2).replace(".", ",")} €
                                    </span>
                                  )}
                                </a>
                              );
                            })}
                            {atalhosClyonDoN1.map((t) => (
                              <button
                                key={`clyon-${t.pedidoId}`}
                                type="button"
                                onClick={() => irAoTrabalhoClyon(t.pedidoId)}
                                className="rounded-lg border border-ciano/40 bg-ciano/14 px-3 py-2 text-xs font-semibold text-ciano-texto hover:bg-ciano/25"
                              >
                                #{t.pedidoId} · {t.cliente ?? "—"}
                                <span className="ml-2 font-normal text-slate-200">{porqueSaltar(t)}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {/*
                          O «OUTRO SERVIÇO» QUE FOI E NINGUÉM PROPÔS — d6 de 30-10; em
                          «Precisa de si» desde 18-11-2026 (dono): decide-se aqui, com o
                          cartão de negociação dele.
                        */}
                        {b.chave === "n1" && outrosSemPropostas.length > 0 && (
                          <div className="mb-3">
                            <p className="mb-2 text-xs leading-relaxed text-magenta-texto">
                              {OUTRO_SERVICO_SEM_PROPOSTAS}
                            </p>
                            <div className="space-y-1.5">
                              {outrosSemPropostas.map((p) => cartaoDoPedido(p, b.corDoCartao))}
                            </div>
                          </div>
                        )}
                        {pedidosDoBloco(b.chave).length > 0 && cabecalhoDaMesa}
                        <div className="space-y-1.5">
                          {/*
                            As negociações e os de valor fixo juntos, do mais recente
                            para trás (20-10-2026) — cada um com o seu cartão.
                          */}
                          {comOsEmSeguimentoNoFim(b.chave, [
                            ...pedidosDoBloco(b.chave).map((p) => ({ id: p.id, el: cartaoDoPedido(p, b.corDoCartao) })),
                            ...clyonDoBloco(b.chave).map((t) => ({
                              id: t.pedidoId,
                              el: (
                                <ul key={`clyon-${t.pedidoId}`} className="list-none">
                                  {/* O cliente respondeu mesmo (aceitou ou escreveu-nos): falta escolher o parceiro. */}
                                  {b.chave === "n1" && mostraOClienteRespondeu(paraAMesa(t)) && (
                                    <li className="list-none">
                                      <span className="mb-1 inline-block rounded-md border border-magenta/50 bg-magenta/20 px-2 py-0.5 text-xs font-semibold text-magenta-texto">
                                        #{t.pedidoId} · {O_CLIENTE_RESPONDEU}
                                      </span>
                                    </li>
                                  )}
                                  {/* d157: um Trabalho CLYON de mudança, sem ninguém atribuído, pode passar à lista de parceiros. */}
                                  {t.servico === "mudanca" && !t.resumo.atribuida && (
                                    <li className="list-none">
                                      <ListaDeParceirosNaMesa
                                        pedidoId={t.pedidoId}
                                        telefone={t.telefone}
                                        rotulo="Passar a lista de parceiros"
                                        onMudou={() => void carregar(true, temTudo)}
                                      />
                                    </li>
                                  )}
                                  <TrabalhoClyonComAccoes
                                    t={t}
                                    comTipo
                                    corDoBloco={b.corDoCartao}
                                    abrirAoInicio={abrirClyon === t.pedidoId || (aProcurar && encontrados === 1)}
                                    onMudou={() => void carregar(true, temTudo)}
                                    onAviso={setAviso}
                                    onErro={setErro}
                                    onRestaurado={irAoTrabalhoClyon}
                                    // No lote da Mesa, como as negociações (fase 3).
                                    marcado={marcados.has(t.pedidoId)}
                                    onMarcar={() => marcar(t.pedidoId)}
                                    // d151: o «Redistribuir» das negociações, no de valor fixo.
                                    onRedistribuir={() => void redistribuir(t.pedidoId)}
                                    aRedistribuir={ocupado === `r${t.pedidoId}`}
                                  />
                                  {/* O seguimento do cliente (d83): o «Falei com o cliente» no «Precisa de si», e o passo. */}
                                  {(b.chave === "n1" || seguimentos[t.pedidoId]) && (
                                    <li className="list-none px-3 pb-1">{comOSeguimento(t.pedidoId, "clyon")}</li>
                                  )}
                                  {/* d180: a Vitória no dia deste contratado. */}
                                  {vitoriaNosContratados.porPedido[t.pedidoId] && (
                                    <li className="list-none px-3 pb-1">{comAVitoria(t.pedidoId)}</li>
                                  )}
                                  {/* A validade do orçamento (d62): o passo, e o «Lembrar agora». */}
                                  {b.chave === "aguardaCliente" && (
                                    <li className="list-none px-3 pb-1">
                                      <PassoDaValidade
                                        estado={validade[t.pedidoId]}
                                        onFeito={(texto) => {
                                          setAviso(texto);
                                          void carregar(true, temTudo);
                                        }}
                                        onErro={setErro}
                                      />
                                    </li>
                                  )}
                                </ul>
                              ),
                            })),
                          ].sort((x, y) => y.id - x.id))}
                        </div>
                      </>
                    )}
                  </div>
                )
              )}
            </section>
          );
        })}
        {/* A REDE DA MESA (d110): o que foi contado e não caiu em bloco nenhum. */}
        {semBloco.length > 0 && (
          <section aria-labelledby="mesa-sem-bloco">
            <div className="flex w-full items-center gap-2.5 rounded-xl border-l-4 border-rose-500 bg-slate-900 px-3 py-1.5">
              <h3 id="mesa-sem-bloco" className="text-xs font-bold uppercase tracking-wider text-rose-300">
                {SEM_BLOCO_TITULO}
              </h3>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                {semBloco.length}
              </span>
              <span className="hidden min-w-0 flex-1 truncate text-[11px] text-slate-500 sm:block">{SEM_BLOCO_DICA}</span>
            </div>
            <div className="mt-2 space-y-1.5 pl-1">
              <p className="mb-2 text-xs text-slate-500 sm:hidden">{SEM_BLOCO_DICA}</p>
              {semBloco.map((id) => {
                const p = pedidosNaMesa.find((x) => x.id === id);
                if (p) return cartaoDoPedido(p);
                const nome =
                  porPromoverNaMesa.find((x) => x.id === id)?.contactName ??
                  clyonNaMesa.find((t) => t.pedidoId === id)?.cliente ??
                  null;
                return (
                  <div
                    key={`sem-bloco-${id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm text-slate-200"
                  >
                    <span>
                      #{id} · {nome || "Cliente sem nome"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAEditar(id)}
                      className="rounded-md border border-slate-600 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-slate-400"
                    >
                      Abrir pedido
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/*
        Os vazios de sempre, com as frases que ele conhece. Só quando não há
        cartão escolhido — com um escolhido, o bloco diz "Nada aqui." sozinho.
        O segundo pode aparecer com o bloco Por enviar cheio: é literalmente
        verdade, nenhum foi enviado a profissionais.
      */}
      {soOBloco === null && mostrar === "clyon" && daClyon.length === 0 && (
        <p className="mt-6 rounded-xl border border-slate-800 bg-slate-800/60 px-4 py-8 text-center text-sm text-slate-500">
          Nenhuma negociação da CLYON em curso. Registe um pedido do WhatsApp ou
          telefone aqui em cima e envie-o — aparece nesta lista.
        </p>
      )}
      {soOBloco === null && !aProcurar && mostrar !== "clyon" && pedidos.length === 0 && trabalhosClyon.length === 0 && (
        <p className="mt-6 rounded-xl border border-slate-800 bg-slate-800/60 px-4 py-8 text-center text-sm text-slate-500">
          Ainda nenhum pedido foi enviado a profissionais.
        </p>
      )}

      {/* O detalhe do pedido, por cima de tudo.
          O componente vai buscar os dados sozinho — so precisa do id e do
          token — por isso nao ha nada para carregar aqui antes de o abrir.

          `permitirApagar={false}` de proposito: o apagar deste painel esta na
          lista, com as caixas de seleccao e com a guarda que recusa levar
          trabalho fechado por confirmar. O botao de dentro do modal nao tem
          essa guarda, e duas portas para a mesma accao — uma com guarda e
          outra sem — e' ter a guarda a fingir. */}
      {aEditarPlataforma != null && (
        /*
          FECHA-SE PELO BOTÃO, E SÓ PELO BOTÃO.

          "Uma coisa que está a stressar-me muito: ao clicar sem querer fora
          dessa tela ela fecha e perco o que estava a fazer."

          Fechar ao clicar fora é um hábito de janelas pequenas — uma
          confirmação, um menu — onde não há nada dentro para perder. Isto é um
          formulário de catorze campos, com fotografias, e gravá-lo recomeça o
          pedido do zero. O gesto mais barato que existe, um clique ao lado,
          apagava o trabalho todo sem perguntar nada.

          A margem escura à volta é grande de propósito, para o formulário
          respirar. Isso torna o clique ao lado MAIS provável, não menos.
        */
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#0B1220] p-4 sm:p-8">
          <div className="mx-auto max-w-5xl">
            <RegistarPedido
              editarId={aEditarPlataforma}
              onCriado={() => carregar(true)}
              onFechar={() => {
                setAEditarPlataforma(null);
                carregar(true);
              }}
            />
          </div>
        </div>
      )}

      {aEditar != null && token && (
        <PedidoDetailModal
          id={aEditar}
          token={token}
          isAdmin
          permitirApagar={false}
          onClose={() => setAEditar(null)}
          onUpdated={() => carregar(true)}
        />
      )}

      {aCancelar && (
        <CancelarPedido
          pedidoId={aCancelar.id}
          nomeDoCliente={aCancelar.contactName}
          negociacoes={aCancelar.negociacoes}
          token={token ?? ""}
          onFechar={() => setACancelar(null)}
          onCancelado={() => {
            setACancelar(null);
            void carregar();
          }}
        />
      )}
    </div>
  );
}

/**
 * A troca de propostas de uma negociação, e o que veio depois.
 *
 * O painel mostrava o desfecho — "acordada, 300 €" — e escondia como se lá
 * chegou. É precisamente o caminho que interessa quando alguém liga a
 * reclamar: quem propôs o quê, quando, e onde é que uma das partes desistiu.
 *
 * Os valores são os brutos, os que os dois viram. A taxa não entra aqui: não
 * fazia parte da conversa deles.
 */
/**
 * A CLYON responde, em nome do cliente.
 *
 * Esta vista era estritamente de leitura: mostrava as propostas do
 * profissional e não havia um único botão. Para os pedidos que chegam por
 * WhatsApp ou por telefone isso era um beco — o cliente não tem conta nem
 * link, e portanto ninguém do lado dele podia responder. O profissional
 * propunha e a proposta morria às 48 horas.
 *
 * Fica escrito no histórico do pedido quem carregou no botão. Uma proposta
 * feita pela CLYON e uma feita pelo cliente não são a mesma coisa, e no dia
 * de um desacordo é o registo que responde.
 */
/**
 * ACEITAR NA LISTA, SEM ABRIR O PEDIDO — 02-10-2026.
 *
 * *«Coloque a opção para mim aceitar no admin.»* — e, perguntado o quê:
 * «Aceitar na lista». O «Aceitar» já existia, mas só dentro do pedido aberto
 * e da linha de cada profissional: dois toques e um scroll para uma decisão
 * que se toma a olhar para o valor.
 *
 * É o MESMO caminho da `RespostaDaClyon` — a mesma rota, a mesma acção, em
 * nome do cliente e com o nome de quem carregou no histórico. Um botão por
 * profissional com proposta por responder; quando o profissional já aceitou
 * (`aguarda_contratacao`), o botão é «Contratar». Pergunta antes, porque fecha
 * as outras negociações do pedido.
 */
/**
 * O MOTIVO PARA CANCELAR VÁRIOS — 21-10-2026. Os mesmos motivos do «Cancelar
 * pedido» (`MOTIVOS_DE_CANCELAMENTO`), um para todos: é o que fica no
 * histórico de cada um e o que lê quem os tinha.
 */
function MotivoParaCancelarVarios({
  quantos,
  aCancelar,
  onCancelar,
  onFechar,
}: {
  quantos: number;
  aCancelar: boolean;
  /** Devolve o erro, ou `null` se correu tudo. */
  onCancelar: (motivo: string) => Promise<string | null>;
  onFechar: () => void;
}) {
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [outro, setOutro] = useState("");
  const [erro, setErro] = useState("");
  const ehOutro = escolhido === "Outro motivo";
  const motivo = ehOutro ? outro.trim() : (escolhido ?? "");
  return (
    <div className="w-full space-y-2 border-t border-slate-700 pt-3">
      <p className="text-xs font-semibold text-slate-200">
        Cancelar {quantos} pedido{quantos === 1 ? "" : "s"} — porquê?{" "}
        <span className="font-normal text-slate-500">(o mesmo motivo para todos; ficam com o histórico, não se apagam)</span>
      </p>
      <div className="flex flex-wrap gap-1.5">
        {[...MOTIVOS_DE_CANCELAMENTO, "Outro motivo"].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setEscolhido(m);
              setErro("");
            }}
            aria-pressed={escolhido === m}
            className={`rounded-md border px-2.5 py-1 text-xs ${
              escolhido === m ? "border-rose-500 bg-rose-500/15 text-rose-100" : "border-slate-600 text-slate-300 hover:bg-slate-800"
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
          className="w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-1.5 text-xs text-white outline-none focus:border-rose-500"
        />
      )}
      {erro && <p className="text-xs text-red-300">{erro}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onFechar}
          className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60"
        >
          Voltar atrás
        </button>
        <button
          type="button"
          onClick={async () => {
            setErro("");
            const falhou = await onCancelar(motivo);
            if (falhou) setErro(falhou);
          }}
          disabled={aCancelar || !motivo}
          className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-40"
        >
          {aCancelar && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          Cancelar {quantos} pedido{quantos === 1 ? "" : "s"}
        </button>
      </div>
    </div>
  );
}

/**
 * d39 (15-11-2026): a proposta desta negociação pede mais do que o valor único
 * enviado ao cliente? Devolve o aviso a confirmar antes de aceitar, ou null.
 */
function avisoDoValorUnico(
  p: Partial<Pick<Pedido, "valorUnicoCliente" | "negociacoes">>,
  n: Negociacao,
  /** d101: com a «Reserva do valor único» ligada, o aviso fala da reserva. */
  comReserva = false,
): string | null {
  const vu = p.valorUnicoCliente;
  if (vu == null || !p.negociacoes) return null;
  const desta = propostasParaOCliente(p.negociacoes).find((x) => x.negociacaoId === n.id);
  if (!desta || desta.semIva <= vu + 0.005) return null;
  return avisoAcimaDoValorUnico(n.profissionalNome, desta.semIva, vu, comReserva);
}

function AceitarNaLista({
  pedidoId,
  negociacao,
  onMudou,
  pedido,
}: {
  pedidoId: number;
  negociacao: Negociacao;
  onMudou: () => void;
  /** A base e as horas previstas — «Aceitar … · 72,00 €/hora» (31-10-2026). */
  pedido: Pick<Pedido, "baseDoPreco" | "horasPrevistas"> & Partial<Pick<Pedido, "valorUnicoCliente" | "negociacoes">>;
}) {
  const { token } = useAdminAuth();
  const comReserva = useReservaDoValorUnico();
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");

  const contratar = negociacao.estado === "aguarda_contratacao";
  const agora = new Date();
  const pendente = propostasDe(negociacao.propostasJson)
    .filter((x) => x.estado === "pendente" && x.por === "profissional" && !expirou(x, agora))
    .at(-1);
  const valor = contratar ? negociacao.valorAcordado : (pendente?.valor ?? null);
  if (!contratar && !pendente) return null;

  /*
   * A GUIA ANTES DE CONTRATAR — 04-11-2026 (d10.1). O servidor recusa; o
   * botão diz porquê em vez de convidar.
   */
  // d121 (25-11-2026): sem guia verificada já não trava — o servidor pede o sim (fetchComAConfirmacaoDaGuia).

  async function agir() {
    if (!token) return;
    // d39: acima do valor único, avisa antes (com a reserva ligada, d101: a reserva fica negativa e a parte da CLYON desce).
    const acima = avisoDoValorUnico(pedido, negociacao, comReserva);
    if (acima && !window.confirm(acima)) return;
    const texto =
      `${contratar ? "Contratar" : "Aceitar, em nome do cliente, a proposta de"} ` +
      `${negociacao.profissionalNome}${valor != null ? `: ${valorNaMesa(valor, pedido, negociacao)}` : ""}?\n\n` +
      "Fecha o trabalho com ele, e as outras negociações deste pedido fecham.";
    if (!window.confirm(texto)) return;
    setAEnviar(true);
    setErro("");
    try {
      const res = await fetchComAConfirmacaoDaGuia("/api/admin/negociacoes/agir", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          pedidoId,
          negociacaoId: negociacao.id,
          accao: contratar ? "contratar" : "aceitar",
        }),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível aceitar.");
        return;
      }
      onMudou();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        onClick={(e) => {
          e.stopPropagation();
          void agir();
        }}
        disabled={aEnviar}
        // Já tem outro trabalho a essa hora: a vermelho, para se escolher outro (21-10-2026).
        title={negociacao.choques?.length ? `${negociacao.profissionalNome} ${textoDosChoques(negociacao.choques)} — escolha outro` : undefined}
        className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50 ${
          negociacao.choques?.length ? "bg-red-700 hover:bg-red-600" : "bg-emerald-700 hover:bg-emerald-600"
        }`}
      >
        {aEnviar && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
        {contratar ? "Contratar" : "Aceitar"} {negociacao.profissionalNome}
        {valor != null ? ` · ${valorNaMesa(valor, pedido, negociacao)}` : ""}
      </button>
      {negociacao.choques?.length ? (
        <span className="text-[11px] text-red-300">{textoDosChoques(negociacao.choques)}</span>
      ) : null}
      {/* A transição de 7 dias (d10 v2): fecha-se, com o aviso âmbar. */}
      {negociacao.guiaEmTransicao && <span className="text-[11px] text-amber-300">{AVISO_DA_TRANSICAO}</span>}
      {erro && <span className="text-[11px] text-red-300">{erro}</span>}
    </span>
  );
}

function RespostaDaClyon({
  negociacao,
  pedidoId,
  propostas,
  onMudou,
  sufixo = "",
  avisoAntesDeAceitar = null,
}: {
  negociacao: Negociacao;
  pedidoId: number;
  propostas: Proposta[];
  onMudou: () => void;
  /** d39: a proposta pede mais do que o valor único — pergunta-se antes de aceitar. */
  avisoAntesDeAceitar?: string | null;
  /** «/hora» ou «/carga» — o que se contrapropõe é por essa unidade (31-10-2026). */
  sufixo?: string;
}) {
  const { token: authToken } = useAdminAuth();
  const [aEnviar, setAEnviar] = useState("");
  const [erro, setErro] = useState("");
  const [valor, setValor] = useState("");

  // Fechado é fechado: depois do acordo não há nada para propor, e um botão
  // que não faz nada é pior do que botão nenhum.
  const fechado =
    negociacao.estado === "acordada" ||
    negociacao.estado === "desistida" ||
    negociacao.estado === "morta";
  if (fechado) return null;

  /*
   * SÓ AS QUE AINDA ESTÃO DE PÉ — ver `esperaResposta`.
   *
   * O botão «Aceitar 322,00 €» estava a ser desenhado sobre uma proposta de
   * 14 de Setembro, e o servidor respondia 409. Um botão que o servidor
   * recusa é pior do que botão nenhum: ensina a pessoa a desconfiar do ecrã.
   */
  const agora = new Date();
  const pendenteDoProfissional = propostas.find(
    (x) => x.estado === "pendente" && x.por === "profissional" && !expirou(x, agora),
  );
  /* A que caducou, para o ecrã dizer o que aconteceu em vez de ficar calado. */
  const expiradaDoProfissional = pendenteDoProfissional
    ? null
    : propostas.filter((x) => x.estado === "pendente" && x.por === "profissional").at(-1);
  // Já tem outro trabalho a essa hora: aceitar e contratar a vermelho, como na lista (23-10-2026).
  const ocupadoAEssaHora = negociacao.choques?.length
    ? `${negociacao.profissionalNome} ${textoDosChoques(negociacao.choques)} — escolha outro`
    : undefined;
  const corDoAceitar = ocupadoAEssaHora ? "bg-red-700 hover:bg-red-600" : "bg-emerald-600 hover:bg-emerald-500";

  async function agir(accao: string, v?: string) {
    if (!authToken) return;
    if (accao === "aceitar" && avisoAntesDeAceitar && !window.confirm(avisoAntesDeAceitar)) return;
    setAEnviar(accao);
    setErro("");
    try {
      const res = await fetchComAConfirmacaoDaGuia("/api/admin/negociacoes/agir", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ pedidoId, negociacaoId: negociacao.id, accao, valor: v }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível registar.");
        return;
      }
      setValor("");
      onMudou();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar("");
    }
  }

  return (
    <div className="mt-3 rounded-lg border border-cyan-900/60 bg-cyan-950/20 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
        Responder como CLYON
      </p>
      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
        Em nome do cliente. Fica registado no histórico do pedido com o seu nome.
      </p>

      {erro && (
        <p className="mt-2 rounded-md border border-red-900 bg-red-950/40 px-2 py-1.5 text-xs text-red-300">
          {erro}
        </p>
      )}
      {ocupadoAEssaHora && (
        <p className="mt-2 rounded-md border border-red-900 bg-red-950/40 px-2 py-1.5 text-xs font-semibold text-red-300">
          {ocupadoAEssaHora}.
        </p>
      )}
      {/* d121 (25-11-2026): sem guia verificada, fecha-se com o sim — o aviso fica. */}
      {negociacao.guiaPorVerificar && (
        <p className="mt-2 rounded-md border border-amber-800 bg-amber-950/40 px-2 py-1.5 text-xs font-semibold text-amber-200">
          {AVISO_SEM_GUIA_NO_BACKOFFICE}
        </p>
      )}
      {/* A transição de 7 dias (d10 v2). */}
      {negociacao.guiaEmTransicao && (
        <p className="mt-2 rounded-md border border-amber-800 bg-amber-950/40 px-2 py-1.5 text-xs font-semibold text-amber-200">
          {AVISO_DA_TRANSICAO}.
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        {/* O profissional já aceitou. Falta fechar.

            `aguarda_contratacao` significa exactamente isto: o valor está
            combinado dos dois lados e ninguém pode fazer mais propostas — só
            falta alguém carregar em contratar para o trabalho existir. A
            acção estava na API desde o princípio e nunca teve botão, e o
            #204 ficou aqui parado com o valor aceite e sem forma de avançar.

            É irreversível: fecha as outras negociações do mesmo pedido. Por
            isso pergunta antes. */}
        {negociacao.estado === "aguarda_contratacao" && (
          <button
            onClick={() => {
              if (
                confirm(
                  "Contratar este profissional? As outras negociações deste pedido fecham.",
                )
              ) {
                agir("contratar");
              }
            }}
            disabled={aEnviar !== ""}
            title={negociacao.guiaPorVerificar ? AVISO_SEM_GUIA_NO_BACKOFFICE : ocupadoAEssaHora}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 ${corDoAceitar}`}
          >
            {aEnviar === "contratar" && (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            )}
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Contratar
            {negociacao.valorAcordado
              ? ` por ${Number(negociacao.valorAcordado).toFixed(2).replace(".", ",")} €`
              : ""}
          </button>
        )}

        {pendenteDoProfissional && (
          <button
            onClick={() => agir("aceitar")}
            disabled={aEnviar !== ""}
            title={negociacao.guiaPorVerificar ? AVISO_SEM_GUIA_NO_BACKOFFICE : ocupadoAEssaHora}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 ${corDoAceitar}`}
          >
            {aEnviar === "aceitar" && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
            Aceitar {Number(pendenteDoProfissional.valor).toFixed(2).replace(".", ",")} €
          </button>
        )}

        {/*
          O QUE ACONTECEU AO VALOR QUE ELE TINHA POSTO.

          Em vez do botão que o servidor recusava. Dizer «expirou» e mostrar o
          número responde à pergunta que a pessoa tem à frente — «então e os
          322 €?» — e aponta para o que há a fazer: contrapor, ou pedir-lhe
          outra proposta pelo «Reenviar» ao lado.
        */}
        {expiradaDoProfissional && (
          <span className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-400">
            <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            Os {Number(expiradaDoProfissional.valor).toFixed(2).replace(".", ",")} € dele
            expiraram — contraponha, ou peça-lhe outra proposta.
          </span>
        )}

        <input
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder={`contrapropor €${sufixo}`}
          inputMode="decimal"
          className="h-8 w-32 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs text-white outline-none focus:border-cyan-600"
        />
        {/*
          O QUE O CLIENTE VÊ, ao lado do que se escreve — 29-09-2026.

          A mesa conta em valores do profissional; o cliente, desde esta data,
          vê tudo já com a taxa. Quem passa ao sistema um «pago 300» dito ao
          telefone tem de escrever aqui o valor do profissional — e sem isto
          escrevia 300, e o cliente acabava a ler 315 €.
        */}
        {(() => {
          const v = Number(valor.replace(",", "."));
          if (!valor.trim() || !Number.isFinite(v) || v <= 0) return null;
          return (
            <span className="text-xs text-slate-400">
              o cliente vê{" "}
              {euros(
                precoParaOCliente(v, taxasDaNegociacao(negociacao), modeloDaNegociacao(negociacao.criadaEm)),
              )}
              {sufixo}
            </span>
          );
        })()}
        <button
          onClick={() => agir("propor", valor)}
          disabled={aEnviar !== "" || valor.trim() === ""}
          className="flex items-center gap-1.5 rounded-lg border border-cyan-700 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-900/40 disabled:opacity-40"
        >
          {aEnviar === "propor" && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
          Contrapropor
        </button>

        <button
          onClick={() => {
            if (confirm("Desistir desta negociação? O profissional deixa de poder propor.")) {
              agir("desistir");
            }
          }}
          disabled={aEnviar !== ""}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800/60 disabled:opacity-50"
        >
          Desistir
        </button>
      </div>
    </div>
  );
}

/**
 * Os pedidos que ainda não foram a lado nenhum.
 *
 * O QUE ESTAVA MAL
 *
 * Uma lista corrida, sem fim e sem hierarquia. O cabeçalho dizia "1 pedidos na
 * plataforma" e por baixo despejava quinze pedidos de dez dias atrás, todos com
 * o mesmo aspecto e o mesmo botão cor de laranja. O que interessava — o pedido
 * de hoje — ficava enterrado no meio dos que já morreram.
 *
 * E não havia forma de tirar nenhum dali. Um pedido que nunca vai ser enviado
 * ficava na lista para sempre, a ocupar a atenção de quem abre o painel todas
 * as manhãs.
 *
 * PORQUE É QUE A IDADE É A CATEGORIA CERTA
 *
 * Podia agrupar-se por serviço, por cidade, por urgência. Nenhuma dessas muda
 * o que se faz a seguir. A idade muda: um pedido de hoje ainda se ganha, um de
 * há dez dias já foi para outro lado — e o que a lista precisava era de dizer
 * quais são quais sem obrigar a ler quinze datas.
 *
 * Os antigos ficam fechados, com a conta à frente. Continuam a existir, mas
 * deixam de gritar tão alto como os de hoje.
 *
 * "AQUI TAMBÉM PRECISA DE ORGANIZAÇÃO"
 *
 * A caixa âmbar inteira, com título, pílula e descrição próprios, era o bloco
 * mais alto da mesa e não fechava. Passou a ser um bloco como os outros (ver
 * BLOCOS no pai): o título, a contagem e a dica vivem no cabeçalho colado ao
 * topo que o pai desenha, e este componente devolve só o interior — o marcar
 * todos, a barra de lote e os grupos por idade, textualmente iguais.
 *
 * `aberto` vem do pai e, quando é falso, o componente devolve null DEPOIS dos
 * hooks: fica montado com o bloco fechado, e os marcados e o "Mais
 * antigos" aberto não se perdem ao fechar e reabrir. Escolher OUTRO cartão em
 * cima desmonta-o e perde-os — aceitável: já hoje `promover()` recarrega a
 * descoberto e o spinner remonta tudo.
 */


type ProfissionalParaEscolher = {
  id: number;
  nome: string;
  distanciaKm: number | null;
  elegivel: boolean;
  motivos: string[];
  /** «indisponível neste dia» (d35) — informa, não bloqueia a escolha à mão. */
  indisponibilidade?: string | null;
};

/**
 * ESCOLHER A QUEM VAI O PEDIDO, UM A UM — 29-09-2026.
 *
 * «Quero que esse botão de enviar também dê a opção de escolher
 * individualmente as empresas/pros.»
 *
 * A lista é a de TODOS os activos, e não só a dos que a regra deixaria
 * passar: o caso que faz alguém querer escolher é quase sempre o do
 * profissional que ficou de fora e que se sabe que vai. Os da regra vêm
 * marcados e em cima; os outros vêm desmarcados, com o porquê à frente — quem
 * marca um deles sabe que está a passar por cima do raio ou da categoria.
 */
function EscolherProfissionais({
  pedidoId,
  token,
  ocupado,
  onEnviar,
  onFechar,
}: {
  pedidoId: number;
  token: string | null;
  ocupado: boolean;
  onEnviar: (ids: number[]) => void;
  onFechar: () => void;
}) {
  const [todos, setTodos] = useState<ProfissionalParaEscolher[] | null>(null);
  const [erro, setErro] = useState("");
  const [marcados, setMarcados] = useState<Set<number>>(new Set());
  const [busca, setBusca] = useState("");

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    fetch(`/api/admin/negociacoes/alcance?pedidoId=${pedidoId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!vivo) return;
        if (!r.ok) {
          setErro(d.error ?? "Não foi possível ler os profissionais.");
          return;
        }
        const lista = ((d.todos ?? []) as ProfissionalParaEscolher[]).sort(
          (a, b) =>
            Number(b.elegivel) - Number(a.elegivel) ||
            (a.distanciaKm ?? Infinity) - (b.distanciaKm ?? Infinity) ||
            a.nome.localeCompare(b.nome),
        );
        setTodos(lista);
        setMarcados(new Set(lista.filter((p) => p.elegivel).map((p) => p.id)));
      })
      .catch(() => {
        if (vivo) setErro("Erro de rede.");
      });
    return () => {
      vivo = false;
    };
  }, [pedidoId, token]);

  const q = busca.trim().toLowerCase();
  const visiveis = (todos ?? []).filter((p) => !q || p.nome.toLowerCase().includes(q));

  const alternar = (id: number) =>
    setMarcados((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="basis-full rounded-xl border border-amber-600/40 bg-slate-950/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-amber-300">
          A quem enviar · {marcados.size} marcado(s)
        </p>
        {todos && (
          <>
            <button
              type="button"
              onClick={() => setMarcados(new Set(todos.filter((p) => p.elegivel).map((p) => p.id)))}
              className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-slate-500"
            >
              Só os do raio
            </button>
            <button
              type="button"
              onClick={() => setMarcados(new Set())}
              className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-slate-500"
            >
              Nenhum
            </button>
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="procurar pelo nome"
              className="ml-auto w-44 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200 placeholder:text-slate-600"
            />
          </>
        )}
      </div>

      {erro && <p className="mt-2 text-xs text-red-300">{erro}</p>}
      {!todos && !erro && (
        <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />A medir as
          distâncias…
        </p>
      )}

      {todos && (
        <div className="mt-2 max-h-72 space-y-1 overflow-auto pr-1">
          {visiveis.length === 0 && (
            <p className="text-xs text-slate-500">
              {q ? "Ninguém com esse nome." : "Não há profissionais ativos."}
            </p>
          )}
          {visiveis.map((p) => (
            <label
              key={p.id}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-900"
            >
              <input
                type="checkbox"
                checked={marcados.has(p.id)}
                onChange={() => alternar(p.id)}
                className="h-4 w-4 shrink-0 accent-amber-500"
              />
              <span className="font-medium text-slate-100">{p.nome}</span>
              {p.distanciaKm != null && (
                <span className="tabular-nums text-slate-500">{Math.round(p.distanciaKm)} km</span>
              )}
              {!p.elegivel && p.motivos.length > 0 && (
                <span className="text-amber-300/90">· {p.motivos.join(", ")}</span>
              )}
              {p.indisponibilidade && <span className="text-rose-300/90">· {p.indisponibilidade}</span>}
            </label>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onEnviar([...marcados])}
          disabled={ocupado || marcados.size === 0}
          className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
        >
          {ocupado ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Enviar a {marcados.size}
        </button>
        <button
          type="button"
          onClick={onFechar}
          className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800/60"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

/**
 * O «POR ENVIAR» OFERECIDO COMO TRABALHO CLYON — 06-10-2026.
 *
 * *«Vamos criar uma conexão dos trabalhos nas negociações com os Trabalhos
 * CLYON, assim poderemos enviar os trabalhos com valor fixo.»*
 *
 * Um pedido que a CLYON já combinou com o cliente não precisa de ir a
 * negociar: oferece-se a valor fixo, os profissionais só aceitam ou recusam, e
 * a CLYON escolhe. É o formulário da página dos Trabalhos CLYON — o mesmo, e
 * não uma cópia —, com o alcance lido da rota que a lista de «Escolher» já usa.
 * As regras estão em `oferta-clyon.ts`; a rota recusa um pedido que já tenha
 * ido a alguém, e é por isso que isto só existe no «Por enviar» — e, desde
 * 20-10-2026, no cartão de uma negociação em que ninguém foi contratado
 * (`deNegociacao`: as negociações abertas acabam, e a oferta reabre-as).
 */
function OferecerComoTrabalhoClyon({
  pedidoId,
  token,
  onOferecido,
  onFechar,
  deNegociacao = false,
  base,
  valorSugerido = null,
}: {
  pedidoId: number;
  token: string | null;
  onOferecido: (msg: string) => void;
  onFechar: () => void;
  /** d39: a mediana das propostas abertas (com duas, a média), arredondada a 5 €. */
  valorSugerido?: number | null;
  /** A do pedido — pelo trabalho todo, por carga ou por hora (22-10-2026). */
  base: BaseDoPreco;
  /** Uma negociação que passa a valor fixo (20-10-2026, fase 4). */
  deNegociacao?: boolean;
}) {
  const [alcance, setAlcance] = useState<Alcance | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    fetch(`/api/admin/negociacoes/alcance?pedidoId=${pedidoId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!vivo) return;
        if (!r.ok) {
          setErro(d.error ?? "Não foi possível ver quem o pode fazer.");
          return;
        }
        setAlcance({
          elegiveis: Array.isArray(d.elegiveis) ? d.elegiveis : [],
          candidatos: Number(d.candidatos ?? 0),
          motivos: d.motivos ?? {},
        });
      })
      .catch(() => {
        if (vivo) setErro("Erro de rede.");
      });
    return () => {
      vivo = false;
    };
  }, [pedidoId, token]);

  return (
    <div className="basis-full rounded-xl border border-ciano/40 bg-slate-950/60 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ciano-texto">
            <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
            Trabalho CLYON · valor fixo
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Os profissionais só aceitam ou recusam, e a CLYON escolhe quem o faz. O cliente não
            recebe a ligação do pedido: fala com a CLYON.
            {deNegociacao && " As negociações abertas acabam, e quem as tinha recebe a oferta."}
          </p>
          {valorSugerido != null && (
            <p className="mt-1 text-xs text-slate-400">
              Valor sugerido ao cliente: {valorSugerido} € + IVA — a mediana das propostas abertas, arredondada a 5 €. Pode mudá-lo.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onFechar}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800/60"
        >
          Cancelar
        </button>
      </div>

      {erro && <p className="mt-2 text-xs text-red-300">{erro}</p>}
      {!alcance && !erro && (
        <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />A medir as distâncias…
        </p>
      )}
      {alcance && (
        <FormularioDaOferta
          token={token}
          pedidoId={pedidoId}
          alcance={alcance}
          referencia={null}
          onOferecido={onOferecido}
          deNegociacao={deNegociacao}
          valorInicial={valorSugerido != null ? String(valorSugerido) : undefined}
          baseInicial={base}
        />
      )}
    </div>
  );
}

/** As linhas do «Por enviar» não passam pelo `cartaoDoPedido`; a cor vem do mesmo sítio. */
const COR_DE_POR_ENVIAR = BLOCOS.find((b) => b.chave === "porEnviar")?.corDoCartao ?? "";

function PedidosPorPromover({
  aberto,
  pedidos,
  ocupado,
  onPromover,
  onArquivar,
  onArquivarVarios,
  onApagar,
  podeApagar = true,
  aApagar,
  onEditar,
  token,
  onTrabalhoClyon,
  notas,
  onForaDaZona,
}: {
  /** O bloco está aberto no pai; fechado, o componente fica montado e não desenha nada. */
  aberto: boolean;
  /**
   * A nota do pedido — o mesmo estado e a mesma rota dos cartões da Mesa
   * (26-10-2026, d29). Ver `NotaDoPedido.tsx`.
   */
  notas: NotasDaMesa;
  /**
   * Oferecido como Trabalho CLYON, com a frase do que aconteceu. Sem isto (um
   * assistente sem a secção dos Trabalhos CLYON), o botão não aparece.
   */
  onTrabalhoClyon?: (msg: string) => void;
  pedidos: PorPromover[];
  ocupado: string | null;
  onPromover: (id: number, valor?: string, profissionais?: number[]) => void;
  /** Para a lista de escolher à mão, que pergunta o alcance ao servidor. */
  token: string | null;
  onArquivar: (id: number) => void;
  onArquivarVarios: (ids: number[]) => void;
  onApagar: (ids: number[]) => void;
  /** O assistente arquiva mas não apaga. */
  podeApagar?: boolean;
  aApagar: boolean;
  /** Abre o pedido para corrigir — o mesmo editor da mesa. */
  onEditar: (id: number) => void;
  /** d128: o «Cancelar e avisar o cliente» de um fora da zona acabou (o texto do aviso) — o pai volta a ler. */
  onForaDaZona?: (texto: string, erro?: boolean) => void;
}) {
  const [marcados, setMarcados] = useState<Set<number>>(new Set());
  // Os antigos nascem fechados: são os que menos merecem atenção, e são quase
  // sempre os mais numerosos.
  const [antigosAbertos, setAntigosAbertos] = useState(false);
  /*
   * O VALOR DE PARTIDA, ESCRITO À MÃO — de volta a pedido do dono.
   *
   * Esteve aqui, saiu quando o envio passou a usar a conta da CLYON, e volta
   * porque há um caso que a fórmula não conhece: o que já foi combinado ao
   * telefone. Quem atendeu sabe mais do que a conta.
   *
   * Vazio é o normal, e vazio manda a conta da CLYON. Um por pedido, e não um
   * só partilhado: escrever num pedido não pode encher a caixa do de baixo.
   */
  const [valorDe, setValorDe] = useState<Record<number, string>>({});
  /** O pedido cuja lista de «escolher a quem» está aberta. Um de cada vez. */
  const [aEscolher, setAEscolher] = useState<number | null>(null);
  /** O pedido cuja oferta a valor fixo (Trabalho CLYON) está aberta. Um de cada vez. */
  const [aOferecer, setAOferecer] = useState<number | null>(null);
  /** O pedido com o «Pedir o que falta» aberto (26-10-2026, d31). Um de cada vez. */
  const [aPedir, setAPedir] = useState<number | null>(null);

  const agora = new Date();

  /*
   * A BUSCA DESTE BLOCO SUBIU PARA O TOPO DA MESA.
   *
   * Estava aqui porque, nas palavras do comentário que a acompanhava, uma
   * busca no topo «prometia procurar em toda a mesa» e não procurava. Agora
   * procura — e duas caixas, uma a filtrar seis blocos e outra a filtrar um,
   * seriam duas respostas diferentes à mesma pergunta.
   *
   * O que ela procurava também ficou pelo caminho: nome, cidade, serviço e
   * número. Nem telefone, nem morada, nem código postal.
   *
   * `pedidos` já chega filtrado pelo pai, por isso «marcar todos» continua a
   * marcar exactamente o que está no ecrã — que era a razão de isto existir.
   */
  const visiveis = pedidos;

  const grupos = useMemo(() => {
    const g: Record<GrupoDeIdade, PorPromover[]> = {
      hoje: [],
      semana: [],
      antigo: [],
    };
    for (const p of visiveis) g[grupoPorIdade(p.createdAt, agora)].push(p);
    return g;
    // `agora` muda a cada render e não é uma dependência útil: a idade em dias
    // não se mexe entre dois desenhos do mesmo ecrã.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visiveis]);

  // Depois de TODOS os hooks, de propósito: um return antes deles mudava a
  // ordem dos hooks entre desenhos e o React perdia o estado.
  if (!aberto) return null;
  // Sem pedidos nenhuns o vazio é do pai — e, a procurar, é o pai que diz que
  // não encontrou nada. Aqui não se desenha um cabeçalho vazio.
  if (pedidos.length === 0) return null;

  const alternar = (id: number) =>
    setMarcados((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  // A cor da secção, como nos cartões dos outros blocos (03-10-2026).
  const linha = (p: PorPromover) => (
    <div
      key={p.id}
      className={`flex flex-wrap items-center gap-3 rounded-xl border border-l-4 p-3 ${p.foraDaZona ? BORDA_FORA_DA_ZONA + " " : ""}${COR_DE_POR_ENVIAR}`}
    >
      {/* d128: o ⚠ no topo, com a distância, o que fica parado e os dois botões. */}
      {p.foraDaZona && (
        <div className="basis-full">
          <ForaDaZonaNoCartao
            pedidoId={p.id}
            estado={p.foraDaZona}
            token={token}
            onCorrigir={() => onEditar(p.id)}
            onCancelado={(texto) => onForaDaZona?.(texto)}
            onErro={(texto) => onForaDaZona?.(texto, true)}
          />
        </div>
      )}
      <input
        type="checkbox"
        checked={marcados.has(p.id)}
        onChange={() => alternar(p.id)}
        aria-label={`Marcar o pedido ${p.id}`}
        className="h-4 w-4 shrink-0 cursor-pointer accent-cyan-500"
      />

      {/*
        14rem DE LARGURA MÍNIMA — 26-10-2026. Com `min-w-0` o texto ficava com
        o que sobrava dos botões: no telemóvel eram ~70 px, o nome partia-se
        palavra a palavra e o telemóvel saía por cima do «Editar». Abaixo dos
        14rem, os botões descem para a linha de baixo; no computador há folga
        e nada muda.
      */}
      <div className="min-w-[14rem] flex-1">
        {/*
          A ORIGEM À FRENTE, porque é aqui que ela decide alguma coisa: um
          pedido do WhatsApp ou de um telefonema costuma vir sem email e com a
          CLYON a responder às propostas; um do simulador vem com email e com
          o cliente a conduzir. Antes de carregar em «Enviar», é bom saber.
        */}
        <span className="flex flex-wrap items-center gap-2">
          {/* O número e o nome à frente; a categoria em baixo (21-10-2026). */}
          <span className="text-base font-bold text-white">
            #{p.id} · {p.contactName || "Cliente sem nome"}
          </span>
          {/*
            O TELEMÓVEL, QUE ABRE O WHATSAPP — 26-10-2026. *«Coloque o número
            de telefone com o link para o WhatsApp aqui também.»* — o dono.
            Como nas negociações, ao lado do nome (a linha de baixo é a da
            conta, e já é a mais comprida); sem número não aparece nada, e o
            clique fica no número — não edita nem marca a caixa.
          */}
          <TelefoneComWhatsApp
            telefone={p.contactPhone}
            className="flex shrink-0 items-center gap-1 font-mono text-xs tabular-nums text-cyan-300/90"
            icone={<MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />}
          />
          <EtiquetaDaOrigem slug={p.origem} />
          {/*
            O SELO «POR ENVIAR», COM O SERVIÇO — d50, 16-11-2026. A vermelho às
            4 h sem valor nem pergunta ao cliente (`pedido-sem-valor.ts`).
          */}
          {(() => {
            const selo = seloDePorEnviar(p, agora);
            return (
              <span
                title={selo.titulo}
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  selo.vermelho ? "border-red-500/50 bg-red-500/15 text-red-300" : "border-slate-600 bg-slate-800/60 text-slate-300"
                }`}
              >
                {selo.texto}
              </span>
            );
          })()}
        </span>
        <p className="mt-0.5 text-xs text-slate-400">
          <span className="font-semibold text-slate-300">{nomeComMaiuscula(p.serviceType)}</span> · {p.city ?? "—"}
          {p.estimateTotal ? ` · estimativa ${euros(p.estimateTotal)} c/IVA` : " · sem estimativa"}
          {p.valorDoClienteComIva
            ? ` · o cliente conta pagar ${euros(p.valorDoClienteComIva)} c/IVA` +
              (p.valorDesejadoCliente ? ` (${euros(p.valorDesejadoCliente)} para o profissional)` : "")
            : ""}
        </p>
        {/*
          O «ANOTAR», DEBAIXO DO NÚMERO COMO NA MESA — 26-10-2026 (d29).
          *«Coloque as notas aqui»* — o dono. Escreve a nota ali mesmo, sem
          abrir o pedido; o clique fica nele (não edita nem marca a caixa).
          Com nota escrita não aparece: é a nota, por baixo, que se carrega.
        */}
        <BotaoAnotar pedidoId={p.id} nota={p.notasInternas} notas={notas} className="mt-1 w-fit" />
      </div>

      {/*
        A CAIXA DO VALOR SAIU.

        Escrevia-se aqui o valor de partida, e sem nada escrito valia a
        estimativa. Ele pediu que a CLYON desse uma sugestão em vez de um
        valor a aceitar, e disse que sim a usar a mesma conta ao enviar: a
        partida passa a ser a conta da CLYON, feita na rota com os quilómetros
        da base da CLYON — e cada profissional vê a conta com os dele.
      */}

      {/*
        CORRIGIR ANTES DE ENVIAR.

        Esta lista só sabia enviar ou arquivar. Um pedido registado ao
        telefone chega com erros — uma morada trocada, um andar a mais — e as
        fotografias aparecem no WhatsApp cinco minutos depois de o pedido
        estar gravado. Sem isto, a única forma de corrigir era enviar primeiro
        e editar já depois de os profissionais terem lido o erro.

        Fica à ESQUERDA do enviar de propósito: corrigir vem antes de mandar.
      */}
      <button
        onClick={() => onEditar(p.id)}
        title="Corrigir informações ou juntar fotografias"
        className="flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800/60"
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        Editar
      </button>

      {/*
        PEDIR O QUE FALTA — 26-10-2026 (d31). Ao lado do «Editar», porque é o
        outro caminho para completar o pedido antes de decidir: em vez de o
        corrigir, pede-se ao cliente. Diz quantas coisas faltam; completo,
        diz «Pedido completo». Ver `PedirOQueFalta.tsx`.
      */}
      {p.faltas && (
        <BotaoPedirOQueFalta
          pedidoId={p.id}
          faltas={p.faltas}
          aberto={aPedir === p.id}
          onAlternar={() => {
            setAEscolher(null);
            setAOferecer(null);
            setAPedir((a) => (a === p.id ? null : p.id));
          }}
        />
      )}

      {/*
        VALOR FIXO — 20-10-2026, a primeira das duas escolhas do «Por
        decidir». Era o «Trabalho CLYON», depois do enviar; passa a vir antes
        da caixa do valor, que é da negociação.
      */}
      {onTrabalhoClyon && (
        <button
          onClick={() => {
            setAEscolher(null);
            setAPedir(null);
            setAOferecer((a) => (a === p.id ? null : p.id));
          }}
          disabled={ocupado === `p${p.id}`}
          title="Valor fixo: os profissionais só aceitam ou recusam, e a CLYON escolhe quem o faz"
          aria-expanded={aOferecer === p.id}
          className="flex items-center gap-1.5 rounded-lg border border-ciano/60 px-3 py-2 text-xs font-semibold text-ciano-texto hover:bg-ciano/10 disabled:opacity-50"
        >
          <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
          Valor fixo
        </button>
      )}
      {onTrabalhoClyon && <span className="text-xs text-slate-500">ou</span>}

      {/*
        Vazio = a conta da CLYON. Escrito = o que lá está.
        O `title` diz a regra a quem passar o rato, para não ser preciso
        adivinhar o que faz uma caixa vazia.
      */}
      <div className="relative">
        <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs text-slate-500">
          €
        </span>
        <input
          value={valorDe[p.id] ?? ""}
          onChange={(e) => setValorDe((v) => ({ ...v, [p.id]: e.target.value }))}
          inputMode="decimal"
          placeholder="conta CLYON"
          title="Deixe vazio para enviar a conta da CLYON. Escreva um valor para mandar esse."
          aria-label={`Valor de partida do pedido ${p.id}`}
          className="w-28 rounded-lg border border-slate-600 bg-slate-950 py-2 pl-5 pr-2 text-xs text-white outline-none focus:border-amber-500"
        />
      </div>

      <button
        onClick={() => onPromover(p.id, valorDe[p.id]?.trim() || undefined)}
        disabled={ocupado === `p${p.id}`}
        className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
      >
        {ocupado === `p${p.id}` ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        Negociação
      </button>

      {/*
        ESCOLHER A QUEM — ao lado do enviar, e não dentro dele: o enviar de
        sempre continua a ser um clique, e escolher é o caminho de excepção.
      */}
      <button
        onClick={() => {
          setAOferecer(null);
          setAPedir(null);
          setAEscolher((a) => (a === p.id ? null : p.id));
        }}
        disabled={ocupado === `p${p.id}`}
        title="Escolher um a um a que profissionais enviar"
        aria-expanded={aEscolher === p.id}
        className="flex items-center gap-1.5 rounded-lg border border-amber-600/60 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/10 disabled:opacity-50"
      >
        <Users className="h-3.5 w-3.5" aria-hidden="true" />
        Escolher
      </button>


      {/*
        Arquivar e não apagar, como acção normal.
        Um pedido arquivado sai desta lista e continua a existir: o histórico
        do cliente não muda, e daqui a três meses ainda se sabe que houve um
        pedido de móveis em Almada que ninguém enviou. Apagar é para o que não
        devia ter existido — e por isso é o botão pequeno e cinzento.
      */}
      <button
        onClick={() => onArquivar(p.id)}
        disabled={ocupado === `a${p.id}`}
        title="Arquivar — sai da lista, mantém o registo"
        className="rounded-lg border border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800/60 disabled:opacity-50"
      >
        {ocupado === `a${p.id}` ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>

      {/* QUANDO ENTROU, À DIREITA E EM DESTAQUE — 20-10-2026: branco até 7 dias, depois vermelho. */}
      {quandoEntrou(p.createdAt) && (
        <span
          title="Data em que o pedido foi criado"
          className={`ml-auto whitespace-nowrap text-xs font-bold tabular-nums ${corDaDataDeCriacao(p.createdAt, agora)}`}
        >
          {quandoEntrou(p.createdAt)}
        </span>
      )}

      {/*
        A NOTA, NUMA LINHA POR BAIXO — 26-10-2026 (d29). A mesma da Mesa e do
        ecrã do pedido, com o mesmo componente e o mesmo `guardarNota`. A
        linha já tem `gap-3`: a margem encolhe para ficar colada como lá.
      */}
      <NotaDoPedido pedidoId={p.id} nota={p.notasInternas} notas={notas} margem="-mt-1" />

      {/* Os lembretes do que falta (d71): o estado do ciclo deste pedido. */}
      {p.lembreteDoQueFalta && <p className="text-[11px] leading-5 text-slate-400">{p.lembreteDoQueFalta}</p>}

      {/* O envio automático aos parceiros (d87): o motivo de não ter seguido sozinho, ou a fila das 9h00. */}
      {p.envioAutomatico && <p className="text-[11px] leading-5 text-amber-200/80">{p.envioAutomatico}</p>}

      {aPedir === p.id && p.faltas && (
        <PainelDoQueFalta pedido={p} faltas={p.faltas} token={token} onFechar={() => setAPedir(null)} />
      )}

      {aEscolher === p.id && (
        <EscolherProfissionais
          pedidoId={p.id}
          token={token}
          ocupado={ocupado === `p${p.id}`}
          onEnviar={(ids) => {
            setAEscolher(null);
            onPromover(p.id, valorDe[p.id]?.trim() || undefined, ids);
          }}
          onFechar={() => setAEscolher(null)}
        />
      )}

      {aOferecer === p.id && onTrabalhoClyon && (
        <OferecerComoTrabalhoClyon
          pedidoId={p.id}
          token={token}
          base={lerBase(p.baseDoPreco)}
          onOferecido={(msg) => {
            setAOferecer(null);
            onTrabalhoClyon(msg);
          }}
          onFechar={() => setAOferecer(null)}
        />
      )}
    </div>
  );

  const seccao = (chave: GrupoDeIdade) => {
    const lista = grupos[chave];
    if (lista.length === 0) return null;
    const fechavel = chave === "antigo";
    const aberto = !fechavel || antigosAbertos;

    return (
      <div key={chave} className="mt-4 first:mt-3">
        {fechavel ? (
          <button
            onClick={() => setAntigosAbertos((v) => !v)}
            aria-expanded={aberto}
            className="flex w-full items-center gap-1.5 rounded-md border-none bg-transparent px-0 py-1 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-300"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${aberto ? "" : "-rotate-90"}`}
              aria-hidden="true"
            />
            {ROTULO_DO_GRUPO[chave]} ({lista.length})
          </button>
        ) : (
          <p className="px-0 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {ROTULO_DO_GRUPO[chave]} ({lista.length})
          </p>
        )}
        {aberto && <div className="mt-1.5 space-y-2">{lista.map(linha)}</div>}
      </div>
    );
  };

  return (
    <div className="mt-2 pl-1">
      {/*
        Marcar todos marca OS VISIVEIS — grupos fechados incluidos. Se a busca
        do topo diz "entulho", "todos" sao os de entulho: marcar o que nao esta
        no ecra seria apagar as escuras.

        A caixa de procurar que vivia aqui a direita subiu para o topo da mesa,
        onde procura nos seis blocos e tambem por telefone, morada e codigo
        postal. Ver a nota em `visiveis`.
      */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {visiveis.length > 0 && (
          <label className="flex w-fit cursor-pointer items-center gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={visiveis.length > 0 && visiveis.every((p) => marcados.has(p.id))}
              onChange={(e) =>
                setMarcados(e.target.checked ? new Set(visiveis.map((p) => p.id)) : new Set())
              }
              className="h-4 w-4 cursor-pointer accent-cyan-500"
            />
            Marcar todos ({visiveis.length})
          </label>
        )}
      </div>

      {marcados.size > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2">
          <span className="text-xs text-slate-300">
            {marcados.size} marcado{marcados.size === 1 ? "" : "s"}
          </span>
          {/*
            Arquivar primeiro e apagar depois — pela mesma hierarquia das
            linhas: arquivar mantem o registo e e a arrumação normal; apagar
            e a excepção, e fica com a cor de excepção.
          */}
          <button
            onClick={() => {
              onArquivarVarios([...marcados]);
              setMarcados(new Set());
            }}
            disabled={ocupado === "lote-arquivar" || aApagar}
            className="flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
          >
            {ocupado === "lote-arquivar" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Arquivar
          </button>
          {podeApagar && (
            <button
              onClick={() => {
                onApagar([...marcados]);
                setMarcados(new Set());
              }}
              disabled={aApagar || ocupado === "lote-arquivar"}
              className="flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-50"
            >
              {aApagar ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Apagar
            </button>
          )}
          <button
            onClick={() => setMarcados(new Set())}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800/60"
          >
            Desmarcar
          </button>
        </div>
      )}

      {visiveis.length === 0 ? (
        <p className="mt-4 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-6 text-center text-sm text-slate-500">
          Nada com essa procura.
        </p>
      ) : (
        <>
          {seccao("hoje")}
          {seccao("semana")}
          {seccao("antigo")}
        </>
      )}
    </div>
  );
}

/**
 * Dinheiro em português.
 *
 * O painel escrevia `{n.valorAcordado} €` — o valor cru da base de dados — e
 * saía "200.00 €", com ponto. Em português o separador decimal é a vírgula, e
 * este ecrã é lido por quem está ao telefone a dizer um valor em voz alta.
 */
function euros(n: number | string | null | undefined): string {
  const v = typeof n === "string" ? Number(n) : n;
  if (v == null || !Number.isFinite(v)) return "—";
  return `${v.toFixed(2).replace(".", ",")} €`;
}

/**
 * A CLYON confirma o trabalho, em nome de quem não tem como o fazer.
 *
 * E mostra as contas.
 *
 * Faltavam os números: o painel dizia "200,00 €" e mais nada. Esse valor é o
 * ACORDADO, e não é o que nenhuma das partes vê. O cliente paga mais do que
 * isso e o profissional recebe menos — e quem está ao telefone com a cliente
 * a combinar o pagamento precisa do número certo à frente, não de uma conta
 * de cabeça sobre percentagens.
 *
 * Os três números saem de `taxas-plataforma`, que é onde as comissões vivem.
 * Escritos à mão aqui, mudavam quando a taxa mudasse — ou pior, não mudavam.
 */

/**
 * "5 %" — a taxa como se lê. Com as casas que tiver: desde 29-09-2026 a do
 * profissional é 6,55 %, e arredondada às unidades lia-se «7 %» ao lado de
 * uma conta feita a 6,55.
 */
function pct(taxa: number): string {
  const pontos = Math.round(taxa * 10000) / 100;
  return `${String(pontos).replace(".", ",")} %`;
}


function ConfirmarPelaClyon({
  negociacaoId,
  pedidoId,
  valorAcordado,
  taxas,
  modelo,
  onMudou,
  semProva = false,
  quando = null,
  novoModelo = false,
}: {
  negociacaoId: number;
  pedidoId: number;
  /**
   * Um trabalho do modelo de 15-11 (o servidor marca-o: `noNovoModelo`) — d53.
   * A conta é a da «Conta do pagamento» do modelo novo, nunca «o trabalho menos 10 %».
   */
  novoModelo?: boolean;
  /** O dia do trabalho — se ainda não chegou, pergunta-se a vermelho (14-10-2026). */
  quando?: string | null;
  valorAcordado: number | null;
  /**
   * O modelo do preço desta negociação — 01-10-2026. Com IVA incluído há
   * factura em todas as vendas: não se pergunta «com ou sem factura», e a
   * conta diz o número que o cliente leu.
   */
  modelo: ModeloDoPreco;
  /**
   * AS TAXAS DESTA NEGOCIAÇÃO, e já não o regime do profissional.
   *
   * O regime saiu porque deixou de contar: quem factura é a parceira. As taxas
   * entraram porque faltavam — esta caixa calculava com as de hoje enquanto a
   * linha de cima usava as congeladas na negociação, e as duas mostravam
   * números diferentes para o mesmo trabalho, uma por cima da outra.
   */
  taxas: Taxas;
  onMudou: () => void;
  /**
   * O profissional nunca deu o trabalho por entregue — foi feito por outra
   * empresa, ou ele não carregou no botão. A CLYON dá-o por entregue e
   * confirma de uma vez. Ver `darPorEntreguePelaClyon`.
   */
  semProva?: boolean;
}) {
  const { token: authToken } = useAdminAuth();
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");
  const [aConfirmar, setAConfirmar] = useState(false);
  /* As duas respostas. Nenhuma vem escolhida: é o que se ouviu do cliente. */
  const ivaIncluido = modelo === "iva_incluido";
  const [paraQue, setParaQue] = useState<ParaQue | null>(ivaIncluido ? "com_factura" : null);
  const [como, setComo] = useState<ComoPagou | null>(null);
  // Sem factura, o motivo escrito — sem ele não se confirma (25-10-2026, d19).
  const [motivoSemFactura, setMotivoSemFactura] = useState("");
  const faltaOMotivo = paraQue === "sem_factura" && !lerMotivoSemFactura(motivoSemFactura).ok;
  // A tela vermelha dos trabalhos que ainda não estão na data — 14-10-2026.
  const { confirmarSeFuturo, aviso: avisoDeData } = useAvisoDeDataFutura();

  const confirmar = async () => {
    if (!authToken || !paraQue || !como || faltaOMotivo) return;
    if (
      !(await confirmarSeFuturo(
        [{ pedidoId, quando }],
        semProva ? "dar este trabalho por entregue e confirmá-lo" : "confirmar que este trabalho está feito",
      ))
    )
      return;
    setAEnviar(true);
    setErro("");
    try {
      const res = await fetchComAConfirmacaoDaGuia("/api/admin/negociacoes/agir", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        // Sem factura, o motivo vai junto (25-10-2026, d19).
        body: JSON.stringify({ pedidoId, negociacaoId, accao: "confirmar", paraQue, como, semProva,
          ...(paraQue === "sem_factura" ? { motivoSemFactura } : {}) }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível confirmar.");
        return;
      }
      onMudou();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  };

  return (
    <div className="mt-3 rounded-lg border border-emerald-900/60 bg-emerald-950/20 p-3">
      {avisoDeData}
      <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
        Confirmar como CLYON
      </p>
      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
        {semProva
          ? "O profissional ainda não deu o trabalho por feito. Se já aconteceu — por ele ou por outra empresa —, confirme aqui depois de falar com o cliente."
          : "Este cliente não tem como confirmar sozinho — chegou por WhatsApp ou telefone. Confirme depois de falar com ele."}
      </p>

      {novoModelo ? (
        <ContaDoNovoModeloAoConfirmar negociacaoId={negociacaoId} token={authToken ?? null} />
      ) : valorAcordado != null &&
        (() => {
          /*
            QUEM RECEBE O QUÊ.

            "O IVA quem cobra são os pros." Isto dizia «Cobrar ao cliente —
            acordado + IVA + taxa — 387,00 €», e lia-se como se a CLYON fosse
            cobrar 387 € com imposto dentro. Não é: o cliente paga ao
            PROFISSIONAL o valor acordado mais o IVA que ele factura (se
            facturar), e paga à CLYON só a taxa. O total é a soma das duas
            transferências, e é assim que se mostra — duas linhas debaixo do
            total, uma por destinatário.
          */
          const conta = contaDoCliente(valorAcordado, taxas);
          /*
           * O IMPOSTO É POR VENDEDOR, E ESTA LINHA TINHA-O SOMADO — 21-09-2026.
           *
           * Dizia `conta.servico + conta.iva`, e `conta.iva` é o imposto TODO:
           * o do serviço, que é do profissional, mais o da taxa, que é da
           * CLYON. Num trabalho de 120 € com profissional isento, o ecrã mandava
           * pagar-lhe 121,38 € e etiquetava «+ IVA 1,38 €, na factura dele» —
           * a um homem do artigo 53.º, que não pode emitir imposto nenhum. E
           * dizia «à CLYON 6,00 €» quando a CLYON tem de receber 7,38 €.
           *
           * As duas linhas somavam o total certo, e foi por isso que ninguém
           * deu por isso. É o erro de 14-09-2026 ressuscitado — o dos 107,52 €
           * contra a factura de 103,32 € — na definição que
           * `as-duas-facturas.test.ts` já guardava: a factura do profissional é
           * `servico + ivaDoServico`, a da CLYON é `taxa + ivaDaTaxa`.
           */
          /*
            A CONTA POR ORDEM, UMA PARCELA POR LINHA — 22-09-2026.

            "Temos que ser simples e directo para mesmo um senhor de 80 anos
            entender: valor do trabalho mais taxa 5 % = X, mais IVA caso
            deseje 23 % = Y."

            A tabela começava pelo fim — «O cliente paga, no total» — e só
            depois dizia de onde vinha, repartido por duas facturas e com uma
            nota sobre a isenção do profissional no meio. Quem a lia tinha de
            a ler de baixo para cima.

            Agora lê-se como se soma: as parcelas primeiro, o total a seguir,
            e o imposto como a linha que se acrescenta só a quem pedir factura.
          */
          const linha = (
            rotulo: React.ReactNode,
            valor: number,
            destaque = false,
            borda = false,
          ) => (
            <div
              className={`flex items-center justify-between${borda ? " border-t border-slate-800 pt-1" : ""}`}
            >
              <dt className={destaque ? "text-slate-200" : "text-slate-500"}>{rotulo}</dt>
              <dd
                className={`tabular-nums ${destaque ? "font-semibold text-slate-100" : "text-slate-300"}`}
              >
                {euros(valor)}
              </dd>
            </div>
          );
          return (
            <dl className="mt-2.5 space-y-1 rounded-md bg-slate-950/60 px-3 py-2.5 text-xs">
              {linha("O trabalho", conta.servico)}
              {/* Sem acréscimo ao cliente (22-10-2026), não há linha de 0 %. */}
              {conta.taxa > 0 && linha(`Taxa da plataforma (${pct(taxas.cliente)})`, conta.taxa)}
              {conta.acrescimo > 0 && linha("Pagamento após a recolha", conta.acrescimo)}
              {ivaIncluido ? (
                <>
                  {linha(`IVA (${pct(TAXA_IVA)})`, conta.iva)}
                  {linha("O cliente paga, IVA incluído", conta.total, true, true)}
                </>
              ) : (
                <>
                  {linha("O cliente paga", conta.semIva, true, true)}
                  {linha(`Se quiser fatura — IVA (${pct(TAXA_IVA)})`, conta.iva)}
                  {linha("Com fatura, paga", conta.total, true)}
                </>
              )}
              <div className="flex items-center justify-between border-t border-slate-800 pt-1">
                <dt className="text-slate-200">
                  O profissional recebe
                  <span className="block text-[10px] text-slate-500">
                    o trabalho menos {pct(taxas.profissional)}
                  </span>
                </dt>
                <dd className="font-semibold tabular-nums text-slate-100">
                  {euros(quantoOProfissionalRecebe(valorAcordado, taxas))}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">
                  Fica para a CLYON
                  <span className="block text-[10px] text-slate-600">
                    {pct(taxas.cliente)} do cliente + {pct(taxas.profissional)} do profissional
                  </span>
                </dt>
                <dd className="tabular-nums text-slate-400">
                  {euros(comissaoDaClyon(valorAcordado, taxas))}
                </dd>
              </div>
            </dl>
          );
        })()}

      {erro && (
        <p className="mt-2 rounded-md border border-red-900 bg-red-950/40 px-2 py-1.5 text-xs text-red-300">
          {erro}
        </p>
      )}

      {/*
        «ESTÁ FEITO», E SÓ ISSO — 29-09-2026.

        Dizia «Está feito — libertar o pagamento», e um clique afirmava duas
        coisas: que o trabalho aconteceu, que se sabe ao telefone, e que o
        dinheiro entrou, que só se sabe a olhar para o banco. Agora o botão diz
        a primeira, e a seguir pergunta-se o que o cliente disse sobre a
        segunda: para que foi o pagamento e como pagou. Fica escrito nos
        registos e confirma-se depois nos Pagamentos, onde se vê a conta.

        Continua a ser em dois passos: fechar o trabalho não tem volta.
      */}
      {!aConfirmar ? (
        <button
          onClick={() => setAConfirmar(true)}
          className="mt-2.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
        >
          {semProva ? "Já está feito — finalizar" : "Está feito"}
        </button>
      ) : (
        <div className="mt-2.5 space-y-3 rounded-lg border border-emerald-900/60 bg-slate-950/50 p-3">
          {/* Com IVA incluído há factura em todas as vendas: não há pergunta. */}
          {!ivaIncluido && (
          <fieldset>
            <legend className="text-xs font-semibold text-slate-200">
              Para que foi o pagamento?
            </legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {PARA_QUE.map((o) => {
                const valor =
                  valorAcordado != null
                    ? valorDoPagamento(contaDoCliente(valorAcordado, taxas), o.id, modelo)
                    : null;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setParaQue(o.id)}
                    aria-pressed={paraQue === o.id}
                    title={o.ajuda}
                    className={`rounded-md border px-2.5 py-1.5 text-left text-xs transition ${
                      paraQue === o.id
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-100"
                        : "border-slate-700 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <span className="font-semibold">{o.rotulo}</span>
                    {valor != null && <span className="ml-1.5 tabular-nums">{euros(valor)}</span>}
                    <span className="block text-[10px] text-slate-500">{o.ajuda}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          )}
          {/* Sem factura, o motivo escrito — sem ele não se confirma (25-10-2026, d19). */}
          {!ivaIncluido && paraQue === "sem_factura" && (
            <CampoDoMotivoSemFactura valor={motivoSemFactura} onMudar={setMotivoSemFactura} />
          )}

          <fieldset>
            <legend className="text-xs font-semibold text-slate-200">
              Como é que o cliente pagou?
            </legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {COMO_PAGOU.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setComo(o.id)}
                  aria-pressed={como === o.id}
                  title={o.ajuda}
                  className={`rounded-md border px-2.5 py-1.5 text-left text-xs transition ${
                    como === o.id
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-100"
                      : "border-slate-700 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  <span className="font-semibold">{o.rotulo}</span>
                  <span className="block text-[10px] text-slate-500">{o.ajuda}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <p className="text-[11px] leading-relaxed text-slate-400">
            Fica nos registos do pedido. O dinheiro confirma-se depois em{" "}
            <strong className="text-slate-300">Pagamentos</strong>, quando estiver visto na conta.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={confirmar}
              disabled={aEnviar || !paraQue || !como || faltaOMotivo}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-40"
            >
              {aEnviar ? "A confirmar…" : "Confirmar que está feito"}
            </button>
            <button
              onClick={() => {
                setAConfirmar(false);
                setParaQue(null);
                setComo(null);
              }}
              disabled={aEnviar}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800/60 disabled:opacity-50"
            >
              Cancelar
            </button>
            {(!paraQue || !como) && (
              <span className="text-[11px] text-slate-500">Responda às duas perguntas.</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function TrocaDePropostas({
  negociacao,
  pedidoId,
  podeConfirmar,
  onMudou,
  onVerFotos,
  pedido,
}: {
  negociacao: Negociacao;
  pedidoId: number;
  /** A base e as horas previstas — os valores levam «/hora» ou «/carga» (31-10-2026). */
  pedido: Pick<Pedido, "baseDoPreco" | "horasPrevistas"> & Partial<Pick<Pedido, "valorUnicoCliente" | "negociacoes">>;
  /** Abre a fotografia POR CIMA da mesa, sem sair da página. */
  onVerFotos: (fotos: string[], i: number) => void;
  /** A CLYON responde pelo lado do cliente NESTE pedido — ver quem-negoceia.ts. */
  podeConfirmar: boolean;
  onMudou: () => void;
}) {
  const comReserva = useReservaDoValorUnico();
  const propostas = propostasDe(negociacao.propostasJson);
  const prova = provaDe(negociacao.provaJson);

  return (
    <div className="mt-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
      {propostas.length === 0 ? (
        <p className="text-xs text-slate-500">
          Ainda não houve propostas — o profissional foi avisado a{" "}
          {quando(negociacao.criadaEm)} e não respondeu.
        </p>
      ) : (
        <ol className="space-y-1.5">
          {propostas.map((p, i) => (
            // d206: no telefone as quatro colunas quebram linha em vez de sair do cartão.
            <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
              <span
                className={`w-24 shrink-0 font-semibold ${
                  p.por === "cliente" ? "text-cyan-300" : "text-amber-300"
                }`}
              >
                {p.por === "cliente" ? "Cliente" : "Profissional"}
              </span>
              <span
                className={`shrink-0 whitespace-nowrap font-bold sm:w-20 ${
                  p.estado === "pendente" ? "text-white" : "text-slate-500 line-through"
                }`}
              >
                {Number(p.valor).toFixed(2).replace(".", ",")} €{sufixoDaBase(lerBase(pedido.baseDoPreco))}
              </span>
              <span className="text-slate-500 sm:w-40 sm:shrink-0">
                {ESTADO_DA_PROPOSTA[p.estado] ?? p.estado}
              </span>
              <span className="text-slate-600">{quando(p.criadaEm)}</span>
            </li>
          ))}
        </ol>
      )}

      {/* d241: os dias em que o parceiro pode ir, ditos na proposta. */}
      {podeIrPorExtenso(diasDoParceiroDoJson(negociacao.propostasJson, new Date())) && (
        <p className="mt-2 text-xs text-slate-400">
          Pode ir {podeIrPorExtenso(diasDoParceiroDoJson(negociacao.propostasJson, new Date()))}.
        </p>
      )}

      {/* Os materiais da proposta (31-10-2026): incluídos, ou à parte com o preço de cada um. */}
      {materiaisParaOProfissional(lerMateriaisDaProposta(negociacao.materiaisJson ?? null)) && (
        <p className="mt-2 text-xs text-slate-400">
          {materiaisParaOProfissional(lerMateriaisDaProposta(negociacao.materiaisJson ?? null))}
        </p>
      )}

      <RespostaDaClyon
        negociacao={negociacao}
        pedidoId={pedidoId}
        propostas={propostas}
        onMudou={onMudou}
        sufixo={sufixoDaBase(lerBase(pedido.baseDoPreco))}
        avisoAntesDeAceitar={avisoDoValorUnico(pedido, negociacao, comReserva)}
      />

      {/* Depois do acordo: a prova e a confirmação. */}
      {(negociacao.execucaoEnviadaEm || negociacao.confirmadoEm) && (
        <div className="mt-3 border-t border-slate-800 pt-3">
          {negociacao.execucaoEnviadaEm && (
            <p className="flex items-center gap-1.5 text-xs text-slate-400">
              <Camera className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              {porConfirmarComOCliente(negociacao)
                ? `Marcado como feito a ${quando(negociacao.execucaoEnviadaEm)} — por confirmar com o cliente`
                : `Prova enviada a ${quando(negociacao.execucaoEnviadaEm)}`}
              {prova?.nota ? ` — "${prova.nota}"` : ""}
            </p>
          )}
          {prova && prova.fotos.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {prova.fotos.map((url, i) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => onVerFotos(prova.fotos, i)}
                  aria-label={`Ver prova ${i + 1}`}
                >
                  {/* Foto, video ou PDF — a especie decide-se em `Anexo.tsx`. */}
                  <Miniatura
                    url={url}
                    className="h-16 w-16 ring-1 ring-slate-700 transition hover:ring-cyan-500"
                    tamanho="64px"
                  />
                </button>
              ))}
            </div>
          )}
          {/*
            O BECO QUE ESTAVA AQUI.

            Um pedido registado pela equipa — chegado por WhatsApp, com a
            cliente sem email — nao tinha ninguem que pudesse confirmar. O
            profissional fazia o trabalho, mandava a prova, e ficava ali: sem
            botao no painel, sem link no email dela, sem conta onde entrar.
            `confirmadoEm` nunca era preenchido, e e essa data que fecha o
            trabalho, que deixa apagar o pedido, e que deixa apagar a conta
            dele ou a dela.

            So aparece quando a CLYON responde MESMO pelo lado do cliente. Se
            ele tem email e recebeu o link, e ele que confirma — e o botao nao
            existe. A rota recusa na mesma; isto e so nao mostrar uma porta que
            nao abre.
          */}
          {!negociacao.confirmadoEm && negociacao.execucaoEnviadaEm && podeConfirmar && (
            <ConfirmarPelaClyon
              negociacaoId={negociacao.id}
              pedidoId={pedidoId}
              quando={negociacao.dataCombinada ?? null}
              valorAcordado={
                negociacao.valorAcordado != null ? Number(negociacao.valorAcordado) : null
              }
              taxas={taxasDaNegociacao(negociacao)}
              modelo={modeloDaNegociacao(negociacao.criadaEm)}
              novoModelo={(negociacao as { noNovoModelo?: boolean }).noNovoModelo === true}
              onMudou={onMudou}
            />
          )}

          {negociacao.confirmadoEm && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Cliente confirmou a {quando(negociacao.confirmadoEm)}
              {negociacao.pagoEm ? ` · pago a ${quando(negociacao.pagoEm)}` : " · saldo disponível"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A caixa de marcar de um pedido.
 *
 * `stopPropagation` porque a linha inteira e clicavel para abrir o pedido, e
 * marcar nao pode abrir. Sem isto, marcar doze cartoes abria doze vezes o
 * detalhe pelo caminho.
 */
function Caixa({ marcado, onMarcar }: { marcado: boolean; onMarcar: () => void }) {
  return (
    <input
      type="checkbox"
      checked={marcado}
      onChange={onMarcar}
      onClick={(e) => e.stopPropagation()}
      aria-label="Seleccionar este pedido"
      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-600 bg-slate-950 accent-cyan-500"
    />
  );
}

function LinkEmClaro({
  caminho,
  aviso,
  mensagem,
  telefone,
  token,
}: {
  caminho: string;
  aviso: string;
  /** O telemóvel do cliente, se der para abrir a conversa no WhatsApp. */
  telefone?: string | null;
  /** Para enviar pela CLYON. Sem ele o botão não aparece — não há envio anónimo. */
  token?: string | null;
  /**
   * A mensagem pronta a mandar, já com as propostas e o link lá dentro.
   *
   * "Gostaria que ele viesse já com uma mensagem resumida para enviar ao
   * cliente sobre as propostas que ele recebeu."
   *
   * Ele escrevia-a à mão, uma a uma. Escrever à mão vinte vezes por semana é
   * onde nascem os enganos que custam dinheiro: um valor trocado, o nome de
   * outro profissional, e — o mais caro de todos — não dizer que ao número
   * acresce imposto.
   */
  mensagem?: string;
}) {
  const [copiado, setCopiado] = useState<"link" | "mensagem" | null>(null);
  const [aEnviar, setAEnviar] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erroDoEnvio, setErroDoEnvio] = useState("");
  const url = typeof window !== "undefined" ? `${window.location.origin}${caminho}` : caminho;

  /**
   * Manda a mensagem pelo número da CLYON e devolve a conversa ao assistente.
   *
   * O `token` vem de quem chama: este componente vive dentro do painel, que já
   * está autenticado. Sem ele o botão não aparece — não há envio anónimo.
   */
  async function enviarPelaClyon(para: string, texto: string) {
    if (!token) return;
    setAEnviar(true);
    setErroDoEnvio("");
    try {
      const res = await fetch("/api/admin/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ accao: "enviarPelaClyon", telefone: para, nota: texto }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErroDoEnvio(dados.error ?? "Não foi possível enviar.");
        return;
      }
      setEnviado(true);
      // Um aviso não é um erro: a mensagem saiu, mas há uma condição que
      // impede o assistente de continuar — e quem carregou tem de a saber.
      if (dados.aviso) setErroDoEnvio(dados.aviso);
    } catch {
      setErroDoEnvio("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  function copiar(o: "link" | "mensagem", texto: string) {
    navigator.clipboard?.writeText(texto);
    setCopiado(o);
    setTimeout(() => setCopiado((c) => (c === o ? null : c)), 1800);
  }

  return (
    <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5">
      <p className="text-xs font-semibold text-amber-200">{aviso}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="flex-1 overflow-x-auto whitespace-nowrap rounded bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-300">
          {url}
        </code>
        <button
          onClick={() => copiar("link", url)}
          className="flex shrink-0 items-center gap-1 rounded bg-amber-600 px-2 py-1 text-xs font-medium text-white"
        >
          <Copy className="h-3 w-3" aria-hidden="true" />
          {copiado === "link" ? "Copiado" : "Copiar"}
        </button>
      </div>

      {/*
        A MENSAGEM INTEIRA, com o link já lá dentro.

        Fica por baixo e não por cima: quem só quer o endereço não tem de
        passar por um bloco de texto para lá chegar. Mas é este o botão que ele
        vai usar quase sempre — o link sozinho obriga-o a escrever tudo à volta.
      */}
      {mensagem && (
        <div className="mt-2 border-t border-amber-500/20 pt-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/80">
              Mensagem pronta a enviar
            </p>
            <div className="flex shrink-0 items-center gap-1.5">
              {/*
                ENVIAR PELA CLYON — e o assistente fica com a conversa.

                "Esse botão devia passar para o bot do WhatsApp enviar, e
                continuar a conversa caso seja necessário."

                É a diferença que importa: o botão do lado sai do telemóvel de
                quem carrega, e o assistente não fica a saber de nada — quando
                o cliente responder «aceito», a resposta cai numa conversa que
                a plataforma nunca começou. Este sai pelo número da CLYON, fica
                no fio, e devolve o número ao assistente.
              */}
              {telefone && (
                <button
                  onClick={() => void enviarPelaClyon(telefone, mensagem)}
                  disabled={aEnviar}
                  title="Sai pelo número da CLYON e o assistente fica a tratar da conversa."
                  className="flex items-center gap-1 rounded bg-acao px-2 py-1 text-xs font-medium text-white hover:bg-acao-hover disabled:opacity-50"
                >
                  {aEnviar ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3 w-3" aria-hidden="true" />
                  )}
                  {enviado ? "A caminho" : "Enviar pela CLYON"}
                </button>
              )}
              {/* Abrir a conversa com isto escrito poupa copiar, trocar de
                  aplicação e procurar o contacto. O envio continua a ser dele. */}
              {linkDeWhatsApp(telefone, mensagem) && (
                <a
                  href={linkDeWhatsApp(telefone, mensagem) as string}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    // Na língua do cliente, uma vez só (d47).
                    e.preventDefault();
                    void abrirWhatsAppNaLingua(telefone, mensagem, token);
                  }}
                  title="Abre o SEU WhatsApp com o texto escrito, na língua do cliente. A mensagem sai do seu número."
                  className="flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                >
                  <MessageCircle className="h-3 w-3" aria-hidden="true" />
                  Do meu WhatsApp
                </a>
              )}
              <button
                onClick={() => copiar("mensagem", mensagem)}
                className="flex items-center gap-1 rounded bg-amber-600 px-2 py-1 text-xs font-medium text-white"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                {copiado === "mensagem" ? "Copiada" : "Copiar mensagem"}
              </button>
            </div>
          </div>
          {/*
            Mostra-se INTEIRA, e não cortada. É texto que vai sair em nome da
            casa para um cliente: quem o manda tem de o poder ler antes.
          */}
          {/*
            O que aconteceu ao envio, dito por extenso.

            Um verde silencioso não chega: pela ponte, «saiu» quer dizer «ficou
            na fila», e com o interruptor geral desligado a mensagem sai mas o
            assistente não responde ao que vier a seguir.
          */}
          {enviado && !erroDoEnvio && (
            <p className="mt-1.5 text-[11px] text-cyan-300">
              A caminho pelo número da CLYON. O assistente fica a tratar desta conversa —
              responde ao que ele disser.
            </p>
          )}
          {erroDoEnvio && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-red-300">{erroDoEnvio}</p>
          )}
          <pre className="mt-1.5 max-h-64 overflow-y-auto whitespace-pre-wrap rounded bg-slate-950 px-2.5 py-2 font-sans text-[11px] leading-relaxed text-slate-300">
            {mensagem}
          </pre>
        </div>
      )}
    </div>
  );
}
