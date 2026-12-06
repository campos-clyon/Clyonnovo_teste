"use client";

import type { ComponentType, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { aoRenovarOToken, clearColaboradorStorage, getColaboradorItem } from "@/lib/colaborador-storage";
import { corDaDataDeCriacao } from "@/lib/idade-do-pedido";
import { diaEHoraCurtosEmLisboa, instanteDaBase } from "@/lib/hora-de-lisboa";
import { papelGuardadoNoBrowser } from "@/hooks/useAdminAuth";
import {
  paginaInicialDoPapel,
  papelMexeNoDinheiro,
  papelPodeVerSeccao,
  ROTULO_DO_PAPEL,
  type PapelDoPainel,
} from "@/lib/papel-do-painel";
import PedidoDetailModal from "@/components/admin/PedidoDetailModal";
import MinhaComissao from "@/components/admin/MinhaComissao";
import MinhaAgenda from "@/components/admin/MinhaAgenda";
import AdminPresencaPanel from "@/components/admin/AdminPresencaPanel";
import { FRASE_DA_TRANSPARENCIA } from "@/lib/presenca-do-backoffice";
import AdminAssistentesPanel from "@/components/admin/AdminAssistentesPanel";
import { origemDoPedido, origemPeloSlug, origemDoLead } from "@/lib/acesso";
import { numeroParaWhatsApp } from "@/lib/link-de-whatsapp";
import { quotaDaClyon, taxaDoProfissionalParaAQuota } from "@/lib/quota-da-clyon";
import type { UltimaMudancaDeTaxa } from "@/lib/ultima-mudanca-de-taxa";
import { fraseDaMudancaDeTaxa } from "@/components/admin/frase-da-mudanca-de-taxa";
import { quantoOProfissionalRecebe } from "@/lib/taxas-plataforma";
import { precoDoCliente } from "@/lib/preco-do-cliente";
import { modeloDeHoje } from "@/lib/iva-incluido";
import ContasPanel from "@/components/admin/ContasPanel";
import ProgramaDaAppPanel from "@/components/admin/ProgramaDaAppPanel";
import QuemContaParaOs12 from "@/components/admin/QuemContaParaOs12";
import AdminLinkDoProgramaDaAppPanel from "@/components/admin/AdminLinkDoProgramaDaAppPanel";
import SinaisDaAppDeCliente from "@/components/admin/SinaisDaAppDeCliente";
import { SECCOES_COM_AVISO } from "@/lib/novidades-do-backoffice";
import AdminProfissionaisSeccao from "@/components/admin/AdminProfissionaisSeccao";
import AdminNegociacoesPanel from "@/components/admin/AdminNegociacoesPanel";
import AdminWhatsAppPanel from "@/components/admin/AdminWhatsAppPanel";
import AdminContactosPanel from "@/components/admin/AdminContactosPanel";
import AdminLevantamentosPanel from "@/components/admin/AdminLevantamentosPanel";
import EmTodoOBackoffice, { ProcuraGlobalContext, type ProcuraGlobal } from "@/components/admin/NoutrosSitios";
import GestoraDeContas from "@/components/admin/financas/GestoraDeContas";
import AdminRetencaoPanel from "@/components/admin/AdminRetencaoPanel";
import OrigensDosClientes from "@/components/admin/OrigensDosClientes";
import CaminhoDosPedidos from "@/components/admin/CaminhoDosPedidos";
import InterruptorDoEmailDoFecho from "@/components/admin/InterruptorDoEmailDoFecho";
import CarteiroNasConfigs from "@/components/admin/CarteiroNasConfigs";
import InterruptorDaVitoriaAosProfissionais from "@/components/admin/InterruptorDaVitoriaAosProfissionais";
import InterruptorDaValidadeDosOrcamentos from "@/components/admin/InterruptorDaValidadeDosOrcamentos";
import InterruptorDaReservaDoValorUnico from "@/components/admin/InterruptorDaReservaDoValorUnico";
import InterruptorDaLinhaDaApp from "@/components/admin/InterruptorDaLinhaDaApp";
import InterruptorDoSeguimentoDoCliente from "@/components/admin/InterruptorDoSeguimentoDoCliente";
import InterruptorDoWhatsAppPelaMeta from "@/components/admin/InterruptorDoWhatsAppPelaMeta";
import InterruptorDoEnvioAutomatico from "@/components/admin/InterruptorDoEnvioAutomatico";
import LembretesDoQueFalta from "@/components/admin/LembretesDoQueFalta";
import EnviarAsPropostas from "@/components/admin/EnviarAsPropostas";
import InterruptorDoSeguimentoDaVitoria from "@/components/admin/InterruptorDoSeguimentoDaVitoria";
import InterruptorDaVitoriaAgente from "@/components/admin/InterruptorDaVitoriaAgente";
import AdminRotinasPanel from "@/components/admin/AdminRotinasPanel";
import AdminMetodosDePagamentoPanel from "@/components/admin/AdminMetodosDePagamentoPanel";
import AdminContasDeDestinoPanel from "@/components/admin/AdminContasDeDestinoPanel";
import AdminListaDasMudancasPanel from "@/components/admin/AdminListaDasMudancasPanel";
import AdminContaDaTransferenciaPanel from "@/components/admin/AdminContaDaTransferenciaPanel";
import AdminSessoesPanel from "@/components/admin/AdminSessoesPanel";
import AdminLivroPanel from "@/components/admin/AdminLivroPanel";
import AdminPagamentosPanel from "@/components/admin/AdminPagamentosPanel";
import AdminInicioPanel from "@/components/admin/AdminInicioPanel";
import PrecisaDeSiNaMesa from "@/components/admin/PrecisaDeSiNaMesa";
import { tService, tUrgency } from "@/lib/translations";
import { cliqueDeLinhaDeTabela } from "@/lib/linha-que-abre";
import { useAvisoDeDataFutura } from "@/components/admin/AvisoDeDataFutura";
import {
  CORES_DA_CATEGORIA,
  ETIQUETA_DA_CATEGORIA,
  type CategoriaDoPedido,
} from "@/lib/assistente-categorias";
import AdminAgendaPanel from "@/components/admin/AdminAgendaPanel";
import AdminAjudaPanel from "@/components/admin/AdminAjudaPanel";
import AdminConversasPanel from "@/components/admin/AdminConversasPanel";
import AdminSuporteClientesPanel from "@/components/admin/AdminSuporteClientesPanel";
import AdminErrosDaAppPanel from "@/components/admin/AdminErrosDaAppPanel";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  Download,
  Euro,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  Filter,
  ImagePlus,
  LayoutDashboard,
  LifeBuoy,
  Inbox,
  ListChecks,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  MousePointerClick,
  Phone,
  ReceiptText,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  Wrench,
  X,
  BadgeCheck,
  HandCoins,
  Wallet,
  CreditCard,
  CalendarClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAutoRefresh } from "@/components/admin/useAutoRefresh";
import ImageManagerClient from "@/components/admin/ImageManagerClient";
import TelefoneComWhatsApp from "@/components/admin/TelefoneComWhatsApp";
import { escolherMotivoDoFecho, type MotivoEscolhido } from "@/components/admin/escolherMotivoDoFecho";
import { TELEFONE_DA_CLYON_LEGIVEL, TEL_DA_CLYON, WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";
import { pedirMotivoAoApagar } from "./motivo-ao-apagar";

/*
 * O número de um lead para o wa.me.
 *
 * Era `wa.me/351` + os dígitos — e os leads do formulário da página inicial
 * são gravados já com o indicativo ("+351912…"), o que dava wa.me/351351…:
 * uma conversa com um número que não existe. Desde 26-10-2026 vai só pela
 * regra de todo o backoffice, que também conhece os de fora: o que ela não
 * reconhece fica sem destino (o WhatsApp pede a conversa), em vez de seguir
 * com os dígitos crus para o número de um estranho.
 */
function whatsappDoLead(telefone: string): string {
  return numeroParaWhatsApp(telefone) ?? "";
}

type SimulatorSetting = {
  key: string;
  label: string;
  category: string;
  unit: string;
  value: string | number;
  description?: string | null;
};

type AdminSection =
  | "overview"
  | "pedidos"
  | "leads"
  | "site"
  | "configs"
  | "contas"
  | "suporte"
  // Plataforma. São secções e não rotas próprias de propósito: abrem na área
  // da direita, como as outras, e quem está a trabalhar não perde a barra nem
  // o contexto ao mudar de assunto.
  | "profissionais"
  | "negociacoes"
  | "levantamentos"
  | "carteiras"
  | "pagamentos"
  | "agenda"
  | "negociacoes_clyon"
  // Os trabalhos que a CLYON já vendeu, a valor fixo — 02-10-2026.
  | "trabalhos_clyon"
  | "whatsapp"
  // A caixa «Contactos» — todos os canais numa lista (d85, 22-11-2026).
  | "contactos"
  // As contas de assistente — só o administrador a vê.
  | "equipa";

type Lead = {
  id: number;
  nome: string;
  telefone: string;
  email: string;
  localidade: string;
  tipoServico: string;
  preferenciaContacto: string;
  mensagem?: string | null;
  pagePath?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  gclid?: string | null;
  /** Formulário de origem, ex: "formulario_contactos", "quero_contratar_header" */
  origem?: string | null;
  /** Canal usado: "whatsapp" | "email" | "simulador" | "quero_contratar" */
  canal?: string | null;
  status: "novo" | "contactado" | "orcamento_enviado" | "fechado" | "perdido";
  notasInternas?: string | null;
  createdAt: string;
};

type LeadEvent = {
  id: number;
  eventType: string;
  action?: string | null;
  pagePath?: string | null;
  label?: string | null;
  phone?: string | null;
  email?: string | null;
  name?: string | null;
  serviceType?: string | null;
  location?: string | null;
  contactPreference?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  createdAt: string;
};

type LeadTotals = {
  hoje?: number;
  semana?: number;
  novos?: number;
  fechados?: number;
  total?: number;
};

/**
 * Os pedidos que entraram mesmo.
 *
 * Não é a mesma coisa que leads nem que cliques: é a tabela dos pedidos. Foi
 * o que faltava a este ecrã — mostrava sinais do site e nenhum deles era o
 * negócio.
 */
type PedidoTotals = {
  total?: number;
  hoje?: number;
  semana?: number;
  porAtribuir?: number;
  registadosPelaEquipa?: number;
};

type EventTotals = {
  whatsappHoje?: number;
  ligarHoje?: number;
  ctaHoje?: number;
  formHoje?: number;
  emailHoje?: number;
  simuladorHoje?: number;
  paginasHoje?: number;
  paginasSemana?: number;
  whatsappSemana?: number;
  ligarSemana?: number;
  ctaSemana?: number;
  formSemana?: number;
  emailSemana?: number;
  simuladorSemana?: number;
  total?: number;
};

const adminNavItems: Array<{
  id: AdminSection;
  icon: ComponentType<{ className?: string }>;
}> = [
  { id: "overview", icon: LayoutDashboard },
  { id: "pedidos",   icon: FileText },
  { id: "leads",     icon: TrendingUp },
  { id: "contas",     icon: UserPlus },
  { id: "suporte",   icon: LifeBuoy },
  { id: "configs",   icon: Settings2 },
  { id: "profissionais", icon: BadgeCheck },
  { id: "negociacoes",   icon: HandCoins },
  { id: "carteiras", icon: Wallet },
  { id: "pagamentos", icon: CreditCard },
  { id: "agenda", icon: CalendarClock },
  { id: "levantamentos", icon: Wallet },
  { id: "negociacoes_clyon", icon: Building2 },
  { id: "trabalhos_clyon", icon: Briefcase },
  { id: "whatsapp", icon: MessageCircle },
  { id: "contactos", icon: Inbox },
  { id: "equipa", icon: Users },
];

/**
 * A barra lateral agrupa as secções pelo trabalho que servem, não pela ordem
 * em que foram construídas.
 *
 * "O que se faz todos os dias" fica em cima e é onde o operador vive: pedidos
 * que entram e o resumo. "Quem contacta" é o funil comercial. "Gerir"
 * é o que se abre uma vez por semana — e por isso fica no fim, longe do
 * clique acidental.
 */
const NAV_GRUPOS: Array<{ titulo: string; itens: AdminSection[] }> = [
  // «Pedidos» voltou a 19-10-2026, e junta três secções num ecrã: a mesa das
  // negociações, os Trabalhos CLYON e todos os pedidos (`ECRA_DOS_PEDIDOS`).
  // A «App CLYON» saiu a 18-10-2026, com a app antiga.
  { titulo: "Operação", itens: ["overview", "pedidos"] },
  /*
   * As negociações da CLYON têm lugar próprio: são o trabalho diário de quem
   * opera — há propostas à espera de resposta NOSSA. O ecrã das contas de
   * teste desceu para Gerir, e a 29-09-2026 saiu de vez: «nunca usamos» —
   * zero contas desde que existiu.
   */
  // "negociacoes" saiu do menu mas a secção continua a responder a links
  // antigos — um ecrã só para gerir TODOS os pedidos foi decisão dele, ao dar
  // pela falta do pedido do Valter: com email, caía no outro ecrã, e "gerir em
  // dois sítios é gerir mal".
  { titulo: "Plataforma", itens: ["profissionais", "agenda", "whatsapp", "carteiras", "pagamentos", "levantamentos"] },
  // «Contactos» à cabeça (d85, 22-11-2026): é onde se vê quem espera por nós, de todos os canais.
  { titulo: "Quem contacta", itens: ["contactos", "leads", "contas", "suporte"] },
  { titulo: "Gerir", itens: ["equipa", "configs"] },
];

/*
 * OS PEDIDOS VIVEM NO INÍCIO — 17-10-2026.
 *
 * «Quero que coloque a gestão de pedido para dentro de Início, e excluir a
 * página pedidos, mantendo essa gestão geral de pedidos num único lugar.» — o
 * dono. «pedidos» continua a ser uma secção de ACESSO — é ela que dá a gestão
 * dos pedidos a um assistente, e as contas antigas têm-na guardada —, mas
 * deixou de ser um ecrã: quem lá ia (um link antigo, um cartão do Início, uma
 * conta só com ela) abre o Início, e a gestão está lá, por baixo do «precisa
 * de si».
 */
/*
 * E SAÍRAM DO INÍCIO A 19-10-2026 — para «Pedidos», ao lado da mesa e dos
 * Trabalhos CLYON (ver `ECRA_DOS_PEDIDOS`). O Início fica com o resumo. Cada
 * secção volta a ser o seu ecrã; a função fica, para os sítios que a usam.
 */
function ecraDaSeccao(s: AdminSection): AdminSection {
  // Os Trabalhos CLYON estão na Mesa desde 20-10-2026.
  return s === "trabalhos_clyon" ? "negociacoes_clyon" : s;
}

/** Quanto a barra do topo espera depois da última tecla (d79): um pedido ao servidor por palavra, não por letra. */
const ESPERA_DA_PROCURA_MS = 250;

/*
 * «PEDIDOS»: TRÊS SECÇÕES NUM ECRÃ — 19-10-2026.
 *
 * *«Pode unir Negociações, Trabalhos CLYON e Gestão de pedidos.»* — o dono,
 * que escolheu «uma secção, três separadores», «Pedidos» no menu, e o Início
 * só com o resumo. As três continuam a ser secções — dos acessos dos
 * assistentes, dos selos e dos links antigos (`?section=…`) —, e cada uma é
 * um separador. A procura é uma só e vale para os três.
 */
/*
 * DOIS SEPARADORES DESDE 20-10-2026 — a Mesa e os Trabalhos CLYON num só
 * (decisão do dono: o separador sai, fica o filtro do tipo). «trabalhos_clyon»
 * continua a ser secção — a outra metade da permissão da Mesa, os selos e os
 * links antigos —, e abre a Mesa (`ecraDaSeccao`).
 */
const ECRA_DOS_PEDIDOS: AdminSection[] = ["negociacoes_clyon", "pedidos"];

/** As secções que cada separador junta — a Mesa conta as novidades das duas metades. */
const METADES_DO_SEPARADOR: Partial<Record<AdminSection, AdminSection[]>> = {
  negociacoes_clyon: ["negociacoes_clyon", "trabalhos_clyon"],
};
const seccoesDoSeparador = (s: AdminSection): AdminSection[] => METADES_DO_SEPARADOR[s] ?? [s];

const ROTULO_DO_SEPARADOR: Partial<Record<AdminSection, string>> = {
  // «Mesa» desde 20-10-2026: tem as negociações e os de valor fixo.
  negociacoes_clyon: "Mesa",
  pedidos: "Todos os pedidos",
};

/** O que acendeu o selo, em cada separador — o mesmo que `contarNovidades` conta. */
const O_QUE_E_NOVIDADE: Partial<Record<AdminSection, string>> = {
  negociacoes_clyon: "um profissional respondeu (Mesa)",
  trabalhos_clyon: "valor fixo novo, ou alguém aceitou",
  pedidos: "pedido novo por abrir",
};

const sectionLabels: Record<AdminSection, string> = {
  overview:   "Início",
  pedidos:    "Pedidos",
  leads:      "Leads",
  site:       "Configurações",
  contas:     "Contas",
  suporte:    "Suporte",
  configs:    "Configs",
  profissionais: "Profissionais",
  negociacoes:   "Negociações",
  carteiras: "Finanças",
  pagamentos: "Pagamentos",
  agenda: "Agenda",
  levantamentos: "Levantamentos",
  negociacoes_clyon: "Negociações",
  trabalhos_clyon: "Trabalhos CLYON",
  whatsapp: "WhatsApp",
  contactos: "Contactos",
  equipa: "Assistentes",
};

const siteModules = [
  {
    title: "Galeria de trabalhos",
    description:
      "Área preparada para gerir fotografias, capas, destaques e ordem visual dos trabalhos reais.",
    status: "Ativo",
    icon: ImagePlus,
  },
  {
    title: "Valores do simulador",
    description:
      "Estrutura pensada para ajustar preços, margens, regras de cálculo e cenários de orçamento.",
    status: "Ativo",
    icon: Euro,
  },
  {
    title: "Textos e campanhas",
    description:
      "Bloco futuro para atualizar mensagens da homepage, CTAs, prova social e campanhas sazonais.",
    status: "Planeado",
    icon: Sparkles,
  },
];

/*
 * OS GRUPOS DO ECRÃ DE CONFIGURAÇÕES.
 *
 * "Essa tela está desatualizada, trava as configurações reais — inclusive
 * taxas de pros, CLYON e assistentes." — 12-09-2026.
 *
 * Tinha razão, e o problema era de fundo: esta lista é escrita à mão, e o ecrã
 * SÓ desenha o que estiver aqui. Catorze valores que existem na base ficavam
 * invisíveis — entre eles a `margem_lucro`, o `custo_km`, o `custo_hora_pessoa`,
 * o preço por saco de entulho, o gasóleo, e o `pagamento_assistente_por_trabalho`.
 * Quem abrisse este ecrã via uma dúzia de números e concluía que era isto que
 * havia para configurar.
 *
 * Pior ainda: "Monos" e "Pós-obra" repetiam as MESMAS duas chaves do entulho.
 * Não eram valores parecidos — eram a mesma linha da base desenhada três
 * vezes. Mudar o número num dos cartões mudava nos outros dois, e quem visse
 * isso concluía, com razão, que o ecrã estava avariado.
 *
 * O QUE MUDA: a lista continua a servir para AGRUPAR e ORDENAR, mas deixou de
 * decidir o que se vê. Tudo o que não estiver aqui cai no grupo final, «Outros
 * valores» — por isso um valor novo nunca mais nasce invisível.
 */
const simulatorDisplayGroups = [
  {
    id: "conta_base",
    label: "A conta da CLYON",
    description:
      "A fórmula que produz a estimativa: quilómetros, pessoas, horas, custos fixos e margem. É daqui que sai o valor sugerido em cada pedido.",
    keys: [
      "custo_km",
      "custo_hora_pessoa",
      "num_pessoas_equipa",
      "overhead_por_servico",
      "margem_lucro",
      "hora_base",
    ],
  },
  {
    id: "combustivel",
    label: "Combustível",
    description: "Preço do gasóleo e consumo, para o custo por quilómetro.",
    keys: ["diesel_preco", "km_por_litro"],
  },
  {
    // d61 (16-11-2026): os parâmetros do motor de custos. Em modo sombra: só se gravam no pedido e na Mesa.
    id: "motor",
    label: "Motor de custos (em ensaio)",
    description:
      "O custo real de cada trabalho: gasóleo (o preço acima), consumo, desgaste, equipa, saída, deposição e portagens. Por agora só se grava no pedido e aparece na Mesa quando sai da grelha — o cliente continua a ver a grelha. Só o admin muda estes valores, e cada mudança fica registada.",
    keys: [
      "consumo_l_100km",
      "desgaste_por_km",
      "custo_hora_equipa_1",
      "custo_hora_equipa_2",
      "custo_hora_equipa_3",
      "motor_custo_por_saida",
      "motor_margem_parceiro",
      "motor_velocidade_sem_medida",
      "motor_minutos_fixos_no_local",
      "motor_minutos_na_deposicao",
      "motor_minutos_por_peca_na_deposicao",
      "motor_enchimento_util",
      "motor_tecto_fator",
      "motor_chao_fator",
      "moveis_carga_adicional_fator",
      "motor_preco_de_uma_carga",
      "deposicao_valorsul_eur_t",
      "deposicao_amarsul_eur_t",
      "deposicao_provisoria_eur_t",
      "deposicao_minimo_por_entrega",
      "portagem_ponte_25_abril",
      "portagem_ponte_vasco_da_gama",
    ],
  },
  {
    id: "assistentes",
    label: "Pagamento aos assistentes",
    description: "O que a CLYON paga a um assistente por cada trabalho tratado.",
    keys: ["pagamento_assistente_por_trabalho"],
  },
  {
    id: "entulho",
    label: "Entulho, monos e pós-obra",
    description:
      "Os mesmos valores servem os três serviços — é uma só configuração, não três.",
    // Os preços por saco saíram daqui a 25-10-2026: ver `SEM_EFEITO_NO_ECRA`.
    keys: ["entulho_distancia_km", "entulho_multiplicador"],
  },
  {
    id: "moveis",
    label: "Móveis",
    description: "Valores ligados à recolha de móveis, volumes e cargas.",
    keys: [
      "moveis_item_pequeno",
      "moveis_item_medio",
      "moveis_item_grande",
      "moveis_distancia_km",
      "moveis_carga_base",
      "moveis_carga_multiplicador",
    ],
  },
  {
    id: "mudancas",
    label: "Mudanças e camião com motorista",
    description: "Valores das mudanças e do transporte completo. Também são partilhados.",
    keys: [
      "mudancas_distancia_km",
      "mudancas_multiplicador",
      "mudanca_km_limite_recolha",
      "zona_km_maximo",
    ],
  },
  {
    id: "acessos",
    label: "Acessos, andares e elevador",
    description: "Extras de acesso, andares, elevador e dificuldade operacional.",
    keys: [
      "apartamento_com_elevador_por_andar",
      "apartamento_sem_elevador_por_andar",
      "acesso_dificil_extra",
    ],
  },
] as const;

/*
 * SEM EFEITO, E POR ISSO FORA DO ECRÃ — 25-10-2026.
 *
 * Desde que o motor conta o entulho pela grelha publicada, o preço por saco
 * (já ensacado, no chão, e o acréscimo do chão) não entra em conta nenhuma:
 * mudar estes números aqui não mudava preço nenhum, e quem os mudasse ficava a
 * pensar que sim. Saem do ecrã — e também do «Outros valores». As linhas da
 * base ficam onde estão: não se apaga nada.
 */
const SEM_EFEITO_NO_ECRA: ReadonlySet<string> = new Set([
  "entulho_saco_ensacado",
  "entulho_saco_chao",
  "entulho_saco_chao_extra",
]);

const decimal = (value: number) =>
  new Intl.NumberFormat("pt-PT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

/** 0,0655 → «6,55» — uma taxa em pontos percentuais, como se escreve. */
const emPontos = (fraccao: number) =>
  String(Math.round(fraccao * 1000000) / 10000).replace(".", ",");

/** «6,55», «6.55 %» → 0,0655. Vazio ou lixo → null. */
const dePontos = (texto: string): number | null => {
  const limpo = texto.trim().replace("%", "").replace(",", ".");
  if (limpo === "") return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n / 100 : null;
};

/**
 * A taxa do profissional que se guarda, escrita, a partir dos dois campos que
 * se editam: o acréscimo ao cliente e a quota da CLYON. Vazia enquanto um dos
 * dois não for um número — e a rota recusa o vazio com uma frase que se lê.
 */
const profissionalDosCampos = (cliente: string, quota: string): string => {
  const c = dePontos(cliente);
  const q = dePontos(quota);
  return c == null || q == null ? "" : emPontos(taxaDoProfissionalParaAQuota(c, q));
};

const formatDate = (value?: string) => {
  if (!value) return "Sem data";
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: "Europe/Lisbon",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
};

const formatDateTime = (value?: string) => {
  if (!value) return "Sem data";
  const date = new Date(value);
  return `${formatDate(value)} | ${date.toLocaleTimeString("pt-PT", {
    timeZone: "Europe/Lisbon",
    hour: "2-digit",
    minute: "2-digit",
  })}`;
};

const formatSimulatorUnit = (unit: SimulatorSetting["unit"]) =>
  unit === "eur" ? "EUR" : "Multiplicador";

const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

/** Normaliza serviceType para label legível (mudanca/Mudança/moving → "Mudança") */
function normalizeServiceTypeLabel(value?: string | null): string {
  if (!value) return "—";
  const v = value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (v === "mudanca" || v === "moving") return "Mudança";
  /*
   * O SERVIÇO EM PORTUGUÊS, e não o identificador da base.
   *
   * Devolvia o valor tal e qual, e a tabela dos pedidos mostrava
   * «recolha_moveis» e «esvaziamento_a…» — com traço baixo e cortado ao meio.
   * Linguagem de motor à frente de quem está ao telefone com o cliente.
   *
   * `tService` é onde os nomes da casa vivem. O caso da mudança fica acima: o
   * valor legado «moving» ainda existe em linhas antigas e o mapa não o
   * conhece.
   */
  return tService(value.trim());
}

function maskName(name: string | null | undefined): string {
  if (!name) return "—";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "—";
  return parts.map((p) => p.charAt(0) + "***").join(" ");
}
function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "***";
  return digits.slice(0, 3) + "***" + digits.slice(-2);
}
function maskEmail(email: string | null | undefined): string {
  if (!email) return "";
  const [local, domain] = email.split("@");
  if (!domain) return "***@***";
  return local.charAt(0) + "***@" + domain.charAt(0) + "***";
}

/**
 * Um pedido corresponde ao filtro escolhido no ecrã de pedidos.
 *
 * "Novos" NÃO é o estado `pendente`: é um pedido que ainda ninguém abriu
 * (`viewedAt` por preencher). O cartão sempre contou assim — do lado do
 * servidor, em `countSimulatorOrdersByStatus` — mas a lista filtrava por
 * `status === "pendente"`. Duas definições para a mesma palavra: o cartão
 * dizia 4 e a lista aparecia vazia.
 */
function pedidoNoFiltro(
  p: { status: string; viewedAt?: string | null },
  filtro: string,
): boolean {
  if (p.status === "arquivado") return filtro === "arquivado";
  // Realizado e o fim da linha feliz: o trabalho foi feito, confirmado e
  // pago. Continuar nos "activos" punha-o ao lado do que ainda precisa de
  // alguem — e a lista dos activos e a lista do que ha para FAZER.
  if (p.status === "concluido") return filtro === "concluido";
  if (filtro === "todos") return true;
  if (filtro === "pendente") return !p.viewedAt;
  return p.status === filtro;
}

/**
 * O painel do backoffice, para os dois papéis.
 *
 * `papel` diz em que modo a página foi montada: /admin monta "admin",
 * /admin/assistente monta "assistente". O que muda entre os dois é a lista
 * de secções que a barra desenha e que o URL aceita — a lista vive em
 * `papel-do-painel.ts`, a mesma que o middleware e as rotas lêem. Tudo o
 * resto é o mesmo componente: duas versões do painel eram duas versões da
 * mesma lógica a divergir.
 */
export default function ColaboradorAdminClient({
  papel = "admin",
}: {
  papel?: PapelDoPainel;
} = {}) {
  const router = useRouter();
  const paginaBase = paginaInicialDoPapel(papel);

  const [token, setToken] = useState("");
  // d184: a sessão renova-se pelo batimento — o token em estado segue-a.
  useEffect(() => aoRenovarOToken((novo) => setToken((antes) => (antes ? novo : antes))), []);
  const [adminNome, setAdminNome] = useState("");
  const [colabId, setColabId] = useState<number | null>(null);
  const [isAdminGeral, setIsAdminGeral] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  /*
   * As secções que ESTE assistente tem — dadas pelo administrador, lidas ao
   * abrir em /api/admin/sessao/eu. `null` enquanto não chegam: o menu não
   * desenha nada até saber, para não mostrar uma secção que a seguir
   * desaparece. O administrador não passa por aqui: vê tudo.
   */
  const [seccoesDoAssistente, setSeccoesDoAssistente] = useState<string[] | null>(null);
  const [minhasEstatisticas, setMinhasEstatisticas] = useState<{
    concluidos: number;
    emCurso: number;
    cancelados: number;
  } | null>(null);
  // A comissão dela por períodos — 08-10-2026 (ver `periodos-de-comissao.ts`).
  // E a janela com os períodos e os trabalhos de cada um (`MinhaComissao`).
  const [verMinhaComissao, setVerMinhaComissao] = useState(false);
  // «A minha agenda» — as ausências que ela marca (31-10-2026).
  const [verMinhaAgenda, setVerMinhaAgenda] = useState(false);
  const [minhasComissoes, setMinhasComissoes] = useState<{
    periodoActual: string | null;
    estePeriodo: number;
    porPagar: number;
  } | null>(null);
  const podeVer = (seccao: string) =>
    papel === "admin"
      ? true
      : papelPodeVerSeccao(papel, seccao) && (seccoesDoAssistente?.includes(seccao) ?? false);
  // Todos começam no Início — desde 17-10-2026 é lá que estão os pedidos, e o
  // dia do assistente começava nos pedidos.
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  /*
   * O QUE PRECISA DE SI — na Mesa desde a d139; desde a d142 (27-11-2026, dono)
   * em botões pequenos na linha discreta, depois do filtro: a mesa em primeiro.
   */
  const linhaDoPrecisaDeSi = <PrecisaDeSiNaMesa onAbrir={(s) => setActiveSection(s as AdminSection)} />;
  /** O ecrã de cada secção abre-se a quem a tem (desde 19-10-2026, os pedidos também). */
  const podeVerEcra = (s: AdminSection) => podeVer(s);
  /** Os separadores de «Pedidos» que esta conta vê, pela ordem do ecrã. */
  const separadoresDosPedidos = ECRA_DOS_PEDIDOS.filter((s) => podeVer(s));
  /** O separador de «Pedidos» aberto da última vez — é lá que o menu volta. */
  const ultimoSeparador = useRef<AdminSection>("negociacoes_clyon");
  useEffect(() => {
    if (ECRA_DOS_PEDIDOS.includes(activeSection)) ultimoSeparador.current = activeSection;
  }, [activeSection]);
  /** As novidades de um separador — a Mesa soma as das duas metades (20-10-2026). */
  const novasNoSeparador = (s: AdminSection) => seccoesDoSeparador(s).reduce((n, x) => n + (novidades[x] ?? 0), 0);
  // Onde há novidade, abre-se lá (19-10-2026); senão, no último separador aberto.
  const abrirOsPedidos = (): AdminSection =>
    separadoresDosPedidos.find((s) => novasNoSeparador(s) > 0) ??
    (separadoresDosPedidos.includes(ultimoSeparador.current)
      ? ultimoSeparador.current
      : (separadoresDosPedidos[0] ?? "pedidos"));
  /** Esta secção está no ecrã aberto, e é desta conta? */
  const naJanela = (s: AdminSection) => ecraDaSeccao(s) === activeSection && podeVer(s);
  // Um caminho antigo para os Trabalhos CLYON (o Início, um selo) abre a Mesa.
  useEffect(() => {
    if (activeSection === "trabalhos_clyon") setActiveSection("negociacoes_clyon");
  }, [activeSection]);
  // Só usado abaixo de lg: a partir daí a barra lateral está sempre visível
  const [menuAberto, setMenuAberto] = useState(false);
  const urlSyncReady = useRef(false);

  // Aba ativa da página Configurações
  const [settingsTab, setSettingsTab] = useState<
    "simulador" | "imagens" | "seguranca" | "empresa"
  >("simulador");

  const [senhaAtualAdmin, setSenhaAtualAdmin] = useState("");
  const [novaSenhaAdmin, setNovaSenhaAdmin] = useState("");
  const [confirmacaoSenhaAdmin, setConfirmacaoSenhaAdmin] = useState("");
  const [mostrarSenhaAtualAdmin, setMostrarSenhaAtualAdmin] = useState(false);
  const [mostrarNovaSenhaAdmin, setMostrarNovaSenhaAdmin] = useState(false);
  const [alterandoSenhaAdmin, setAlterandoSenhaAdmin] = useState(false);
  const [simulatorSettings, setSimulatorSettings] = useState<SimulatorSetting[]>([]);
  const [simulatorDrafts, setSimulatorDrafts] = useState<Record<string, string>>({});
  const [loadingSimulatorSettings, setLoadingSimulatorSettings] = useState(false);
  const [savingSettingKey, setSavingSettingKey] = useState<string | null>(null);

  /*
   * AS TAXAS DA PLATAFORMA — 15-09-2026.
   *
   * Estavam neste ecrã como duas caixas a dizer "não se mudam por aqui".
   * Passaram a mudar-se, depois de cada negociação passar a guardar a sua:
   * mudar a percentagem já não reescreve o que foi prometido a ninguém.
   */
  const [taxas, setTaxas] = useState<{
    cliente: number;
    profissional: number;
    origem: { cliente: number; profissional: number };
  } | null>(null);
  const [taxasRascunho, setTaxasRascunho] = useState<{ cliente: string; profissional: string }>({
    cliente: "",
    profissional: "",
  });
  /*
   * «A CLYON FICA COM 11 % DO QUE O CLIENTE PAGA» — 29-09-2026.
   *
   * É assim que o dono pensa a comissão desde que o cliente passou a ver o
   * preço já com a taxa. O campo que se escreve é este; a taxa do
   * profissional (a que se guarda) sai dele — ver `quota-da-clyon.ts`.
   */
  const [quotaRascunho, setQuotaRascunho] = useState("");
  const [taxasAGravar, setTaxasAGravar] = useState(false);
  const [taxasErro, setTaxasErro] = useState("");
  const [taxasGuardadas, setTaxasGuardadas] = useState("");
  // A última mudança, do registo permanente — quem, quando, de quanto para quanto (d2, 12-11-2026).
  const [ultimaMudancaDeTaxa, setUltimaMudancaDeTaxa] = useState<UltimaMudancaDeTaxa | null>(null);

  // As estatísticas das imagens do site saíram a 26-11-2026 (d133): ninguém as
  // mostrava, e cada abertura do painel puxava da base as 25 imagens em base64
  // (~11 MB) só para as contar. O ecrã «Imagens do site» lê a galeria quando
  // se abre (ImageManagerClient).

  // ── Leads state ─────────────��────────────────────────────────────────────
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadEvents, setLeadEvents] = useState<LeadEvent[]>([]);
  const [leadTotals, setLeadTotals] = useState<LeadTotals>({});
  const [pedidoTotals, setPedidoTotals] = useState<PedidoTotals>({});
  const [eventTotals, setEventTotals] = useState<EventTotals>({});
  // De que páginas vem o tráfego — a análise que faltava por completo
  const [paginasTop, setPaginasTop] = useState<Array<{ pagePath: string; visitas: number }>>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [leadsError, setLeadsError] = useState<string | null>(null);
  const [leadPeriodo, setLeadPeriodo] = useState("7d");
  const [leadStatusFilter, setLeadStatusFilter] = useState("");
  const [leadEventTypeFilter, setLeadEventTypeFilter] = useState("");
  const [leadSearch, setLeadSearch] = useState("");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [leadNotas, setLeadNotas] = useState("");
  const [savingLeadStatus, setSavingLeadStatus] = useState(false);
  const [leadsLastUpdate, setLeadsLastUpdate] = useState<Date | null>(null);
  const [activeLeadsTab, setActiveLeadsTab] = useState<"leads" | "eventos">("leads");
  // ── Pedidos state ───────────�����───────────────────────���─────���───────────────
  type SimulatorOrder = {
    id: number;
    serviceType?: string | null;
    description?: string | null;
    address?: string | null;
    city?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactEmail?: string | null;
    urgency?: string | null;
    estimateMin?: string | null;
    estimateMax?: string | null;
    estimateTotal?: string | null;
    estimateJson?: string | null;
    distanceKm?: string | null;
    distanceText?: string | null;
    floor?: string | null;
    hasElevator?: string | null;
    parkingDistance?: string | null;
    filesJson?: string | null;
    chatJson?: string | null;
    historyJson?: string | null;
    status: string;
    priority?: string | null;
    notasInternas?: string | null;
    precoFinal?: string | null;
    precoFinalIva?: string | null;
    mensagemCliente?: string | null;
    assignedToId?: number | null;
    assignedToName?: string | null;
    assignedAt?: string | null;
    /** Quando alguém abriu o pedido pela primeira vez. NULL = novo. */
    viewedAt?: string | null;
    rawOrderJson?: string | null;
    /** O dia pedido ou marcado — a lista já o trazia (23-10-2026). */
    dataAgendada?: string | null;
    createdAt: string;
    updatedAt: string;
  };
  const [pedidos, setPedidos] = useState<SimulatorOrder[]>([]);
  // A tela vermelha dos trabalhos que ainda não estão na data — 14-10-2026.
  const { confirmarSeFuturo, aviso: avisoDeData } = useAvisoDeDataFutura();
  const [pedidosCounts, setPedidosCounts] = useState<Record<string, number>>({});
  /**
   * A FASE de cada pedido, vinda da mesma resposta da lista.
   *
   * Nao e guardada em coluna nenhuma: e derivada das negociacoes a cada
   * leitura -- ver `categoriaDoPedido`. Uma coluna de estado escrita a mao em
   * doze sitios fica errada no primeiro que alguem esquecer, e ai a tabela diz
   * "orcamento enviado" sobre um pedido que ja foi pago.
   */
  const [pedidoCategorias, setPedidoCategorias] = useState<Record<string, string>>({});
  /* d123: «Propostas por enviar» enquanto nada foi ao cliente — a conta vem da API, pela regra da Mesa. */
  const [etiquetasDaFase, setEtiquetasDaFase] = useState<Record<string, string>>({});
  const [pedidosLoading, setPedidosLoading] = useState(false);
  const [pedidosError, setPedidosError] = useState<string | null>(null);
  // Abre nos novos: o que ninguém viu ainda é o que precisa de atenção
  const [pedidoStatusFilter, setPedidoStatusFilter] = useState("pendente");
  const [pedidoSearch, setPedidoSearch] = useState("");
  const [pedidoSearchDebounced, setPedidoSearchDebounced] = useState("");
  const [selectedPedido, setSelectedPedido] = useState<SimulatorOrder | null>(null);
  const [pedidoDetalheOpen, setPedidoDetalheOpen] = useState(false);
  const [confirmAcceptPedido, setConfirmAcceptPedido] = useState<SimulatorOrder | null>(null);
  const [suportePorLer, setSuportePorLer] = useState(0);
  const [abaDasConversas, setAbaDasConversas] = useState<"caixa" | "clientes">("caixa");
  const [suporteClientesPorLer, setSuporteClientesPorLer] = useState(0);
  /**
   * d37 (01-12-2026): os erros das apps dos últimos 7 dias, para a linha do
   * topo do Suporte e para o selo. `novos` são os erros diferentes que
   * chegaram desde a última vez que se abriu o Suporte (abrir é ver).
   */
  const [errosDasApps, setErrosDasApps] = useState<{ total: number; pro: number; cliente: number; novos: number } | null>(null);
  /*
   * O QUE ACONTECEU DESDE QUE ELE OLHOU, por secção.
   *
   * "Coloque todas as categorias para terem notificações como no supp, mas
   * devem sumir ao abrir ou visualizar." — 17-09-2026.
   *
   * Diferente do selo do Suporte, e de propósito: aquele conta quem espera
   * por resposta e só se apaga respondendo; este conta o que chegou e apaga-se
   * por se abrir. As duas perguntas existem, e uma não responde à outra.
   */
  const [novidades, setNovidades] = useState<Record<string, number>>({});
  /** Quais pedidos acendem os selos de «Pedidos» — 19-10-2026. */
  const [onde, setOnde] = useState<Record<string, number[]>>({});
  /*
   * O QUE ESTÁ POR FAZER — 26-10-2026 (d25). Nos Pagamentos, os trabalhos com o
   * dinheiro do cliente recebido e o profissional por pagar. Soma-se ao selo e
   * NÃO se apaga ao abrir a secção: é uma fila, como a do Suporte, e só se
   * esvazia com o «Já pagámos» (`contarPorFazer`, db.ts).
   */
  const [porFazer, setPorFazer] = useState<Record<string, number>>({});
  /*
   * A FILA DOS SEPARADORES DOS PEDIDOS — 13-11-2026 (d15). Os contratados do
   * modelo novo sem «Está feito» há mais de 24 h ficam no selo da Mesa
   * (porFazer.negociacoes_clyon) até alguém fechar o trabalho.
   */
  const porFazerNoSeparador = (s: AdminSection) => seccoesDoSeparador(s).reduce((n, x) => n + (porFazer[x] ?? 0), 0);
  const porFazerNosPedidos = separadoresDosPedidos.reduce((t, s) => t + porFazerNoSeparador(s), 0);
  // O separador aberto nas Contas (11-11-2026): as contas, ou o programa da app.
  const [separadorDasContas, setSeparadorDasContas] = useState<"contas" | "programa">("contas");

  /** Ids marcados na tabela de pedidos, para acções em lote. */
  const [pedidosMarcados, setPedidosMarcados] = useState<Set<number>>(new Set());
  const [aExecutarLote, setAExecutarLote] = useState<string | null>(null);
  const pedidoSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /*
   * A BARRA ÚNICA DO BACKOFFICE — d79 (20-11-2026). *«Uma só barra de pesquisa
   * universal, no topo de todas as secções.»* — o dono. É esta procura (a que
   * era só de «Pedidos») que a barra do topo escreve; cada secção filtra o que
   * mostra pelo `termo` do `ProcuraGlobalContext`, e por baixo fica o bloco
   * «Em todo o backoffice». Assenta ~250 ms depois da última tecla, para não
   * haver um pedido ao servidor por letra.
   */
  const handlePedidoSearch = (value: string) => {
    setPedidoSearch(value);
    if (pedidoSearchRef.current) clearTimeout(pedidoSearchRef.current);
    pedidoSearchRef.current = setTimeout(() => setPedidoSearchDebounced(value), ESPERA_DA_PROCURA_MS);
  };
  /** Procurar já, sem esperar — ao chegar por um link ou ao abrir uma linha. */
  const procurarJa = (value: string) => {
    if (pedidoSearchRef.current) clearTimeout(pedidoSearchRef.current);
    setPedidoSearch(value);
    setPedidoSearchDebounced(value);
  };

  /*
   * IR AO PEDIDO ONDE ELE SE TRATA — 17-10-2026. *«As barras de pesquisa de
   * toda a backoffice devem mostrar qualquer trabalho, independente de onde
   * foi gerado.»* Cada caixa de procura mostra por baixo o que se encontra
   * noutros sítios (`NoutrosSitios`); o botão de cada um vem aqui. Os pedidos
   * abrem-se no Início, com a procura e o estado certos; as outras secções
   * leem o `?procurar=` ao abrir, como os Trabalhos CLYON já faziam.
   */
  const irParaOPedido = (pedida: string, procura: string, estado?: string | null) => {
    const seccao = ecraDaSeccao(pedida as AdminSection);
    // A procura é uma só desde d79: muda-se de secção e ela vai junto, já feita.
    procurarJa(procura);
    if (seccao === "pedidos") {
      setPedidoStatusFilter(estado === "concluido" || estado === "arquivado" || estado === "cancelado" ? estado : "todos");
    }
    setActiveSection(seccao as AdminSection);
  };
  const procuraGlobal: ProcuraGlobal = {
    ir: irParaOPedido,
    podeVer: (s) => podeVer(s),
    termo: pedidoSearchDebounced,
    mudar: procurarJa,
  };
  // ────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    const metaRobots = document.createElement("meta");
    metaRobots.name = "robots";
    metaRobots.content = "noindex, nofollow";
    document.head.appendChild(metaRobots);

    const storedToken = getColaboradorItem("token");
    const storedNome = getColaboradorItem("nome");

    if (!storedToken) {
      router.push("/admin/login");
      return;
    }

    // Administrador ou assistente. Uma sessão antiga sem papel nenhum — a
    // dos motoristas e ajudantes, que já não existem — é limpa e volta ao
    // ecrã de entrada.
    const papelGuardado = papelGuardadoNoBrowser();
    if (!papelGuardado) {
      clearColaboradorStorage();
      router.push("/admin/login");
      return;
    }

    // Cada papel tem a sua página. Um assistente que escreva /admin à mão já
    // foi devolvido pelo middleware; isto apanha o caso inverso e o do
    // localStorage a discordar do cookie.
    if (papelGuardado !== papel) {
      router.replace(paginaInicialDoPapel(papelGuardado));
      return;
    }

    setToken(storedToken);
    setAdminNome(storedNome || ROTULO_DO_PAPEL[papel]);
    // "Geral" aqui quer dizer "opera os pedidos": o assistente também. O que
    // ele NÃO pode — apagar, ver as outras secções — decide-se por `papel`.
    setIsAdminGeral(true);
    const storedId = getColaboradorItem("id");
    if (storedId) setColabId(Number(storedId));

    // Verificar se há secção no URL
    const searchParams = new URLSearchParams(window.location.search);
    const sectionParam = searchParams.get("section") as AdminSection | null;
    // Aqui só a lista do papel: as secções deste assistente ainda não
    // chegaram, e o efeito que as carrega corrige a secção se for preciso.
    if (
      sectionParam &&
      adminNavItems.some((item) => item.id === sectionParam) &&
      papelPodeVerSeccao(papel, sectionParam)
    ) {
      setActiveSection(ecraDaSeccao(sectionParam));
    }
    // Chegar já com a procura feita — `?q=` desde d79 (e o `?procurar=` dos links antigos).
    const procurarParam = searchParams.get("q") ?? searchParams.get("procurar");
    if (procurarParam) {
      procurarJa(procurarParam);
      if (sectionParam === "pedidos") setPedidoStatusFilter("todos");
    }
    urlSyncReady.current = true;

    // As configurações são do administrador: ao assistente estas chamadas
    // respondiam 403 e a primeira punha uma faixa de erro no ecrã inteiro.
    if (papel === "admin") {
      void carregarSimulatorSettings(storedToken);
      void carregarTaxas(storedToken);
      setLoading(false);
    }
    // O assistente fica "a carregar" até chegarem as secções dele — ver o
    // efeito seguinte.

    return () => {
      document.head.removeChild(metaRobots);
    };
    // `papel` vem da página e não muda enquanto ela estiver montada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, papel]);

  // As secções e os números deste assistente, do servidor.
  useEffect(() => {
    if (papel !== "assistente" || !token) return;
    let cancelado = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/sessao/eu", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (res.status === 401) {
          // Conta desactivada entretanto — a sessão acabou.
          clearColaboradorStorage();
          router.replace("/admin/login");
          return;
        }
        const dados = await res.json().catch(() => ({}));
        if (cancelado) return;
        if (!res.ok || !Array.isArray(dados.seccoes)) {
          setError(dados.error ?? "Não foi possível ler os seus acessos.");
          setSeccoesDoAssistente([]);
          setLoading(false);
          return;
        }
        const seccoes: string[] = dados.seccoes;
        setSeccoesDoAssistente(seccoes);
        // As taxas das Configs — 03-10-2026. O administrador lê-as ao abrir;
        // o assistente só se tiver a secção, que é quando a rota lhe responde.
        if (seccoes.includes("configs")) void carregarTaxas(token);
        setMinhasEstatisticas(dados.estatisticas ?? null);
        setMinhasComissoes(dados.comissoes ?? null);
        // A secção activa tem de ser uma das dele — a do URL ou a inicial
        // podem já não ser.
        setActiveSection((actual) => {
          const ecras = seccoes.map((s) => ecraDaSeccao(s as AdminSection));
          return ecras.includes(actual) ? actual : (ecras[0] ?? "overview");
        });
        setLoading(false);
      } catch {
        if (cancelado) return;
        setError("Não foi possível ligar ao servidor.");
        setSeccoesDoAssistente([]);
        setLoading(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [papel, token, router]);

  /*
   * O URL DIZ A SECÇÃO E A PROCURA — d79 (20-11-2026): `?section=…&q=…`. Mudar
   * de secção é um passo novo no histórico (o «voltar atrás» volta à secção e à
   * procura de antes); escrever na barra só reescreve o passo em que se está.
   * Pelo histórico do browser, e não pelo router: não há uma ida ao servidor
   * por cada procura.
   */
  useEffect(() => {
    if (!token || !urlSyncReady.current) return;
    const p = new URLSearchParams({ section: activeSection });
    const q = pedidoSearchDebounced.trim();
    if (q) p.set("q", q);
    const novo = `${paginaBase}?${p.toString()}`;
    if (window.location.pathname + window.location.search === novo) return;
    const seccaoNoUrl = new URLSearchParams(window.location.search).get("section");
    if (seccaoNoUrl != null && seccaoNoUrl !== activeSection) window.history.pushState(window.history.state, "", novo);
    else window.history.replaceState(window.history.state, "", novo);
  }, [activeSection, pedidoSearchDebounced, token, paginaBase]);

  // Repor estado ao navegar com os botões Anterior/Seguinte do browser
  useEffect(() => {
    function handlePop() {
      const sp = new URLSearchParams(window.location.search);
      const sec = sp.get("section") as AdminSection | null;
      if (sec && adminNavItems.some((i) => i.id === sec) && podeVer(sec)) setActiveSection(ecraDaSeccao(sec));
      // A procura volta com a secção (d79).
      procurarJa(sp.get("q") ?? "");
    }
    window.addEventListener("popstate", handlePop);
    return () => window.removeEventListener("popstate", handlePop);
  }, []);

  const carregarSimulatorSettings = async (authToken: string) => {
    try {
      setLoadingSimulatorSettings(true);
      const response = await fetch("/api/colaboradores/admin/settings/simulador", {
        headers: { Authorization: `Bearer ${authToken}` },
      });

      if (!response.ok) {
        throw new Error("Não foi possível carregar os valores do simulador.");
      }

      const data = await response.json();
      const settings = data.settings || [];
      setSimulatorSettings(settings);
      setSimulatorDrafts(
        Object.fromEntries(
          settings.map((item: SimulatorSetting) => [item.key, String(item.value ?? "")]),
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar os valores do simulador.");
    } finally {
      setLoadingSimulatorSettings(false);
    }
  };

  const carregarTaxas = async (authToken: string) => {
    try {
      const r = await fetch("/api/admin/taxas", {
        cache: "no-store",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!r.ok) return;
      const d = await r.json();
      setTaxas({ cliente: d.cliente, profissional: d.profissional, origem: d.origem });
      setUltimaMudancaDeTaxa(d.ultimaMudanca ?? null);
      // Em pontos percentuais, que é como uma pessoa as escreve: 5 e não 0,05.
      setTaxasRascunho({
        cliente: emPontos(d.cliente),
        profissional: emPontos(d.profissional),
      });
      setQuotaRascunho(emPontos(quotaDaClyon({ cliente: d.cliente, profissional: d.profissional })));
    } catch {
      // Falhar a ler as taxas não pode partir o ecrã das configurações: a
      // caixa fica a dizer que não as conseguiu ler, e o resto funciona.
    }
  };

  const gravarTaxas = async () => {
    setTaxasAGravar(true);
    setTaxasErro("");
    setTaxasGuardadas("");
    try {
      const r = await fetch("/api/admin/taxas", {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(taxasRascunho),
      });
      const d = await r.json();
      if (!r.ok) {
        setTaxasErro(d.error ?? "Não foi possível guardar.");
        return;
      }
      setTaxas({ cliente: d.cliente, profissional: d.profissional, origem: d.origem });
      setUltimaMudancaDeTaxa(d.ultimaMudanca ?? null);
      setTaxasGuardadas("Guardado. Vale para os pedidos que chegarem a partir de agora.");
    } catch {
      setTaxasErro("Erro de rede.");
    } finally {
      setTaxasAGravar(false);
    }
  };

  /**
   * Vai buscar os pedidos sem tirar do ecrã os que já lá estão.
   *
   * Antes, qualquer carregamento que não fosse o automático punha
   * pedidosLoading a true, e o ecrã trocava a tabela inteira por
   * "A carregar pedidos...". Isso acontecia ao mudar de filtro, ao escrever
   * na pesquisa e depois de cada arquivar/realizado/rejeitado — ou seja, a
   * tabela desaparecia a cada clique, e com a base a demorar mais de um
   * segundo era tempo suficiente para dar a sensação de que o painel tinha
   * ido abaixo.
   *
   * A lista antiga fica à vista enquanto a nova não chega. Quem decide se
   * mostra o ecrã de espera é o render, e só quando não há nada para mostrar.
   */
  const carregarPedidos = async (authToken: string, status = "todos", search = "", silent = false) => {
    if (!authToken) return;
    try {
      if (!silent) {
        setPedidosLoading(true);
        setPedidosError(null);
      }
      const params = new URLSearchParams();
      if (status && status !== "todos") params.set("status", status);
      if (search) params.set("search", search);
      const res = await fetch(`/api/admin/pedidos?${params}&_=${Date.now()}`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error("Erro ao carregar pedidos");
      const data = await res.json();
      const safeOrders = (data.orders ?? []).map((o: any) => {
        const safe = { ...o };
        for (const k of Object.keys(safe)) {
          if (safe[k] !== null && typeof safe[k] === "object" && !(safe[k] instanceof Date) && !Array.isArray(safe[k])) {
            safe[k] = JSON.stringify(safe[k]);
          }
        }
        return safe;
      });
      setPedidos(safeOrders);
      setPedidosCounts(data.counts ?? {});
      setPedidoCategorias(data.categorias ?? {});
      setEtiquetasDaFase(data.etiquetasDaFase ?? {});
    } catch {
      if (!silent) setPedidosError("Não foi possível carregar os pedidos.");
    } finally {
      if (!silent) setPedidosLoading(false);
    }
  };

  /*
   * O SELO DO SUPORTE CONTA O QUE O PAINEL MOSTRA: as conversas.
   *
   * "enviei uma mensagem também como teste mas não recebi notificação no
   * admin" — 16-09-2026. A mensagem foi escrita DENTRO de um pedido, na conta
   * do cliente: era uma conversa, e o selo só contava os pedidos de ajuda da
   * app. Ninguém foi avisado. Desde 18-10-2026, com a app antiga desligada,
   * as conversas são a única coisa que ele conta.
   *
   * Vai só a contagem (`?so=contagem`): o menu não precisa de arrastar todas
   * as mensagens de todas as conversas a cada volta do ciclo.
   *
   * POR LER, e não «à espera de resposta» — 18-09-2026.
   *
   * "Aqui no supp deve aparecer notificação apenas das mensagens não lidas."
   *
   * `aEsperar` conta as conversas em que a bola está do nosso lado, e essas
   * não se apagam por se lerem — só por se responder. O selo ficava aceso
   * depois de já se ter lido tudo, e um número que não desaparece quando o
   * trabalho está feito ensina a ignorá-lo. A outra pergunta continua a ter
   * resposta no ecrã: é o ponto amarelo na lista, e o "N à espera de
   * resposta" por cima dela.
   *
   * Se a contagem falhar, o selo fica com o número que tinha.
   */
  const carregarSeloDoSuporte = async (authToken: string) => {
    if (!authToken) return;
    try {
      const re = await fetch(`/api/admin/profissionais/erros-da-app?_=${Date.now()}`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (re.ok) {
        const e = await re.json();
        const visto = errosVistosEm();
        const grupos: { ultimo: string }[] = Array.isArray(e.grupos) ? e.grupos : [];
        const novos = grupos.filter((g) => visto !== null && new Date(g.ultimo).getTime() > visto).length;
        setErrosDasApps({
          total: Number(e.total ?? 0),
          pro: Number(e.porApp?.pro ?? 0),
          cliente: Number(e.porApp?.cliente ?? 0),
          novos: activeSection === "suporte" ? 0 : novos,
        });
      }
    } catch {
      /* Sem a contagem, o selo fica como estava. */
    }
    try {
      const r = await fetch(`/api/admin/suporte/conversas?so=contagem&_=${Date.now()}`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const d = await r.json();
      // «Suporte — clientes» (30-10-2026): as mensagens dos clientes na
      // Suporte CLYON somam-se ao mesmo selo. Se falhar, conta só a caixa.
      let clientes = 0;
      try {
        const rc = await fetch(`/api/admin/suporte/clientes?so=contagem&_=${Date.now()}`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (rc.ok) clientes = Number((await rc.json()).porLer ?? 0);
      } catch {
        clientes = 0;
      }
      setSuporteClientesPorLer(clientes);
      if (r.ok) setSuportePorLer(Number(d.porLer ?? d.aEsperar ?? 0));    } catch {
      // A volta seguinte do ciclo tenta outra vez.
    }
  };

  /** O instante (ms) da última vez que se abriu o Suporte, ou null se nunca (d37). */
  const errosVistosEm = (): number | null => {
    try {
      const v = window.localStorage.getItem("clyon-admin:erros-das-apps-vistos");
      const n = v ? Number(v) : NaN;
      return Number.isFinite(n) ? n : null;
    } catch {
      return null;
    }
  };

  /** Os selos do menu, numa chamada só. Falhar é ficar sem selos, e mais nada. */
  const carregarNovidades = useCallback(async (authToken: string) => {
    if (!authToken) return;
    try {
      const r = await fetch(`/api/admin/novidades?_=${Date.now()}`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const d = await r.json();
      if (r.ok) {
        setNovidades(d.novidades ?? {});
        setOnde(d.onde ?? {});
        setPorFazer(d.porFazer ?? {});
      }
    } catch {
      /* Um selo a menos não é notícia para ninguém. */
    }
  }, []);

  /**
   * ABRIR É VER — e o número desaparece ANTES da rede responder.
   *
   * Quem carrega numa secção espera ver o selo ir-se. Meio segundo de espera
   * pelo servidor lê-se como «não funcionou», e ao segundo dia ninguém
   * acredita no número. A gravação vai a caminho; se falhar, o selo volta na
   * passagem seguinte — que é a forma certa de o dizer.
   */
  const marcarSeccaoVista = useCallback(
    (seccao: string) => {
      if (!SECCOES_COM_AVISO.includes(seccao as never)) return;
      setNovidades((n) => (n[seccao] ? { ...n, [seccao]: 0 } : n));
      setOnde((o) => (o[seccao]?.length ? { ...o, [seccao]: [] } : o));
      if (!token) return;
      void fetch("/api/admin/novidades", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ seccao }),
      }).catch(() => {});
    },
    [token],
  );

  /*
   * A SECÇÃO ABERTA CONTA COMO VISTA, venha ela de um clique no menu ou de um
   * link antigo. Preso ao `activeSection` e não ao `onClick` do botão: há
   * mais de um caminho para lá chegar, e um selo que só se apaga por um deles
   * é um selo que fica aceso sem razão.
   */
  /*
   * O QUE HAVIA DE NOVO AO ABRIR — 17-10-2026. O selo apaga-se no acto, e o
   * ecrã ficava sem saber o que havia para ver; guarda-se antes de apagar,
   * para as Finanças abrirem na lista que o selo contava.
   */
  const [novasAoAbrir, setNovasAoAbrir] = useState<Record<string, number>>({});
  /** E quais eram — os números dos pedidos nas secções de «Pedidos» (19-10-2026). */
  const [ondeAoAbrir, setOndeAoAbrir] = useState<Record<string, number[]>>({});
  const seccaoJaContada = useRef<string | null>(null);

  useEffect(() => {
    // Só ao MUDAR de secção: a mesma secção a recarregar não apaga o que se guardou.
    // A Mesa conta como as duas metades dela (20-10-2026).
    const metades = seccoesDoSeparador(activeSection);
    if (token && seccaoJaContada.current !== activeSection) {
      seccaoJaContada.current = activeSection;
      setNovasAoAbrir((m) => ({ ...m, ...Object.fromEntries(metades.map((x) => [x, novidades[x] ?? 0])) }));
      setOndeAoAbrir((m) => ({ ...m, ...Object.fromEntries(metades.map((x) => [x, onde[x] ?? []])) }));
    }
    if (token) for (const x of metades) marcarSeccaoVista(x);
    // `naJanela` lê as secções desta conta, que chegam depois do primeiro desenho.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, token, marcarSeccaoVista, seccoesDoAssistente]);

  /**
   * Os pedidos que estão à vista com o filtro e a pesquisa actuais.
   *
   * A selecção em lote trabalha sobre isto, e não sobre a lista toda: marcar
   * "todos" tem de querer dizer os que a pessoa está mesmo a ver.
   */
  const pedidosVisiveis = useMemo(
    // Pelo número do pedido, do maior para o menor — 29-10-2026, como em todo o backoffice.
    () => pedidos.filter((p) => pedidoNoFiltro(p, pedidoStatusFilter)).sort((a, b) => b.id - a.id),
    [pedidos, pedidoStatusFilter],
  );

  const marcarPedido = (id: number) => {
    setPedidosMarcados((antes) => {
      const novo = new Set(antes);
      if (novo.has(id)) novo.delete(id); else novo.add(id);
      return novo;
    });
  };

  const todosMarcados = pedidosVisiveis.length > 0
    && pedidosVisiveis.every((p) => pedidosMarcados.has(p.id));

  const alternarTodosPedidos = () => {
    setPedidosMarcados(todosMarcados ? new Set() : new Set(pedidosVisiveis.map((p) => p.id)));
  };

  /**
   * Aplica a mesma acção a todos os pedidos marcados.
   *
   * Uma confirmação para o lote inteiro, com o número à frente — não uma por
   * pedido. Os pedidos são tratados um a um e conta-se o que falhou, porque
   * um erro a meio não deve deixar a pessoa sem saber o que passou e o que
   * não passou. No fim, uma recarga silenciosa: a lista actualiza-se sem o
   * ecrã piscar.
   */
  const acaoEmLote = async (
    acao: "concluido" | "rejeitado" | "arquivar" | "apagar",
  ) => {
    if (!token || pedidosMarcados.size === 0) return;
    const ids = [...pedidosMarcados];
    const n = ids.length;
    const plural = n === 1 ? "1 pedido" : `${n} pedidos`;

    const perguntas: Record<typeof acao, string> = {
      concluido: `Marcar ${plural} como realizados? Saem da lista ativa e entram na folha de trabalhos concluídos.`,
      rejeitado: `Marcar ${plural} como rejeitados? Saem da lista ativa e não voltam a aparecer na fila.`,
      arquivar:  `Arquivar ${plural}? Deixam de aparecer na lista principal, mas podem ser vistos em "Arquivados".`,
      apagar:    `APAGAR ${plural} definitivamente? Isto não tem desfazer — os dados do cliente e o histórico desaparecem.`,
    };
    if (!confirm(perguntas[acao])) return;
    // d54 (16-11-2026): arquivar e rejeitar pedem o motivo — um só para o lote.
    let motivo: MotivoEscolhido | null = null;
    if (acao === "arquivar" || acao === "rejeitado") {
      motivo = await escolherMotivoDoFecho({ accao: acao === "arquivar" ? "arquivar" : "rejeitar", quantos: n });
      if (!motivo) return;
    }
    // d94: ao apagar, o motivo (opcional) vai na notificação aos profissionais que os tinham.
    let motivoAoApagar = "";
    if (acao === "apagar") {
      const m = pedirMotivoAoApagar();
      if (m === null) return;
      motivoAoApagar = m;
    }
    if (acao === "concluido" || acao === "apagar") {
      const escolhidos = pedidos
        .filter((p) => pedidosMarcados.has(p.id))
        // A rota manda a coluna; o tipo do drizzle é que não a declara.
        .map((p) => ({ pedidoId: p.id, quando: (p as { dataAgendada?: Date | string | null }).dataAgendada ?? null }));
      const accao = acao === "apagar" ? "apagar estes pedidos" : "marcar estes pedidos como realizados";
      if (!(await confirmarSeFuturo(escolhidos, accao))) return;
    }

    setAExecutarLote(acao);
    let falhas = 0;
    try {
      for (const id of ids) {
        try {
          let r: Response;
          if (acao === "apagar") {
            r = await fetch(`/api/admin/pedidos?id=${id}`, {
              method: "DELETE",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify(motivoAoApagar ? { motivo: motivoAoApagar } : {}),
            });
          } else if (acao === "arquivar") {
            r = await fetch(`/api/admin/pedidos/${id}/reject`, {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify(motivo),
            });
          } else {
            r = await fetch(`/api/admin/pedidos`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify({ id, status: acao, ...(motivo ?? {}) }),
            });
          }
          if (!r.ok) falhas += 1;
        } catch {
          falhas += 1;
        }
      }
      setPedidosMarcados(new Set());
      await carregarPedidos(token, pedidoStatusFilter, pedidoSearchDebounced, true);
      if (falhas > 0) {
        alert(`${n - falhas} de ${n} tratados. ${falhas} falharam — verifique a lista.`);
      }
    } finally {
      setAExecutarLote(null);
    }
  };

  /**
   * Fecha um pedido: realizado ou rejeitado.
   *
   * "concluido" não é só uma etiqueta — dispara a exportação para a folha do
   * Google (ver updateSimulatorOrder). Por isso pede confirmação e diz o que
   * vai acontecer, em vez de um "tem a certeza?" vazio.
   */
  const fecharPedido = async (
    p: { id: number; status: string; contactName?: string | null; dataAgendada?: Date | string | null },
    novoEstado: "concluido" | "rejeitado",
  ) => {
    if (!token || !p.id) return;
    const quem = p.contactName ? ` de ${p.contactName}` : "";
    const pergunta = novoEstado === "concluido"
      ? `Marcar o pedido${quem} como realizado? Sai da lista ativa e entra na folha de trabalhos concluídos.`
      : `Marcar o pedido${quem} como rejeitado? Sai da lista ativa e não volta a aparecer na fila.`;
    if (!confirm(pergunta)) return;
    if (novoEstado === "concluido" && !(await confirmarSeFuturo([{ pedidoId: p.id, quando: p.dataAgendada }], "marcar este pedido como realizado"))) return;
    // d54 (16-11-2026): rejeitar pede o motivo.
    const motivo = novoEstado === "rejeitado" ? await escolherMotivoDoFecho({ accao: "rejeitar" }) : null;
    if (novoEstado === "rejeitado" && !motivo) return;
    try {
      const r = await fetch(`/api/admin/pedidos`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: p.id, status: novoEstado, ...(motivo ?? {}) }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        alert(`Erro: ${j?.message ?? j?.error ?? r.statusText}`);
        return;
      }
      await carregarPedidos(token, pedidoStatusFilter, pedidoSearchDebounced, true);
    } catch (err) {
      alert(`Erro: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const carregarLeads = async (authToken: string, periodo = leadPeriodo, status = leadStatusFilter, silent = false) => {
    if (!authToken) return;
    try {
      if (!silent) setLoadingLeads(true);
      setLeadsError(null);
      const [leadsRes, eventsRes] = await Promise.all([
        fetch(`/api/admin/leads?periodo=${periodo}&status=${status}&_=${Date.now()}`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${authToken}` },
        }),
        fetch(`/api/admin/lead-events?periodo=${periodo}&eventType=${leadEventTypeFilter}&_=${Date.now()}`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${authToken}` },
        }),
      ]);

      // Leads principais — só estes erros mostram mensagem de erro visível
      if (leadsRes.ok) {
        const data = await leadsRes.json();
        if (data.error) {
          setLeadsError("Não foi possível carregar leads. Verifique a ligação à base de dados ou os endpoints.");
        } else {
          setLeads(data.leads || []);
          setLeadTotals(data.totals || {});
          setPedidoTotals(data.pedidos || {});
        }
      } else {
        setLeadsError("Não foi possível carregar leads. Verifique a ligação à base de dados ou os endpoints.");
      }

      // Eventos de contacto — falha silenciosa, não bloqueia a tab de leads
      if (eventsRes.ok) {
        try {
          const data = await eventsRes.json();
          if (!data.error) {
            setLeadEvents(data.events || []);
            setEventTotals(data.totals || {});
            setPaginasTop(data.paginas || []);
          }
        } catch { /* silencioso */ }
      }

      setLeadsLastUpdate(new Date());
    } catch (err) {
      console.error("[admin] carregarLeads error:", err);
      if (!silent) setLeadsError("Não foi possível carregar leads. Verifique a ligação à base de dados ou os endpoints.");
    } finally {
      if (!silent) setLoadingLeads(false);
    }
  };

  const atualizarStatusLead = async (id: number, status: Lead["status"], notas?: string) => {
    if (!token) return;
    try {
      setSavingLeadStatus(true);
      await fetch("/api/admin/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, status, notasInternas: notas }),
      });
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status, notasInternas: notas ?? l.notasInternas } : l)));
      if (selectedLead?.id === id) setSelectedLead((prev) => (prev ? { ...prev, status, notasInternas: notas ?? prev.notasInternas } : prev));
    } finally {
      setSavingLeadStatus(false);
    }
  };

  // A primeira leitura, quando a secção fica activa ou os filtros mudam.
  useEffect(() => {
    if (activeSection !== "leads" || !token) return;
    carregarLeads(token, leadPeriodo, leadStatusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, token, leadPeriodo, leadStatusFilter, leadEventTypeFilter]);

  /*
   * E depois de 30 em 30 segundos, enquanto o ecrã estiver à frente.
   *
   * Era um setInterval de 15 segundos que nunca parava: um backoffice
   * esquecido aberto num separador de fundo continuava a pedir à base quatro
   * vezes por minuto, indefinidamente, para desenhar um ecrã que ninguém
   * estava a ver.
   *
   * Este hook pára quando o separador deixa de estar visível e vai buscar
   * dados frescos assim que ele volta — que é o momento em que mais
   * interessa. Nunca mexe no estado de "a carregar", por isso o ecrã não
   * pisca nem perde o que se está a escrever.
   */
  useAutoRefresh(
    () => {
      if (token) carregarLeads(token, leadPeriodo, leadStatusFilter, true);
    },
    {
      enabled: activeSection === "leads" && Boolean(token),
      paused: savingLeadStatus,
    },
  );

  // Carregar pedidos quando o Início (onde vivem desde 17-10-2026) fica activo
  useEffect(() => {
    if (!naJanela("pedidos") || !token) return;
    carregarPedidos(token, pedidoStatusFilter, pedidoSearchDebounced);
    // Mudar de filtro ou de pesquisa muda o que está à vista. Manter a
    // marcação seria agir sobre linhas que a pessoa já não vê.
    setPedidosMarcados(new Set());
    // O ciclo está no pulso partilhado, logo a seguir. Aqui fica a primeira
    // leitura e a limpeza da marcação.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, token, pedidoStatusFilter, pedidoSearchDebounced, seccoesDoAssistente]);

  useAutoRefresh(
    () => {
      if (token) carregarPedidos(token, pedidoStatusFilter, pedidoSearchDebounced, true);
    },
    { enabled: naJanela("pedidos") && Boolean(token) },
  );

  // O contador do menu tem de estar certo mesmo sem se abrir a secção — é
  // essa a razão de ele existir. Sem isto voltávamos ao mesmo: ninguém abre
  // o que não sabe que tem coisas lá dentro.
  useEffect(() => {
    // Sem a secção do suporte não há contador para acertar.
    if (!token || !podeVer("suporte")) return;
    void carregarSeloDoSuporte(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  /*
   * O SELO DO SUPORTE, NO PULSO PARTILHADO — e sem a secção precisar de estar
   * aberta.
   *
   * "Remova o botão actualizar e garanta que essas informações sejam
   * actualizadas (…) sem que o admin perceba." O botão saiu.
   *
   * NÃO ESTÁ PRESO A `activeSection`, e é de propósito: o contador do menu tem
   * de estar certo mesmo com o Suporte fechado — é essa a razão de ele existir,
   * e ninguém abre o que não sabe que tem coisas lá dentro. Havia aqui um
   * temporizador próprio de dois em dois minutos só para isso; agora é a mesma
   * batida dos outros painéis.
   */
  // d37: abrir o Suporte é ver os erros das apps — o selo apaga-se e a hora fica guardada.
  // Na primeira vez que este browser abre o painel só se marca a hora: o que já lá estava não é «novo».
  useEffect(() => {
    if (activeSection !== "suporte" && errosVistosEm() !== null) return;
    try {
      window.localStorage.setItem("clyon-admin:erros-das-apps-vistos", String(Date.now()));
    } catch {
      /* Sem armazenamento, o selo volta na volta seguinte. */
    }
    setErrosDasApps((x) => (x ? { ...x, novos: 0 } : x));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection]);

  useAutoRefresh(
    () => {
      if (token) void carregarSeloDoSuporte(token);
    },
    { enabled: Boolean(token) && podeVer("suporte") },
  );

  /*
   * OS SELOS DAS OUTRAS SECÇÕES, na mesma batida partilhada.
   *
   * Uma chamada só para o menu inteiro — seis, uma por secção, era o género
   * de coisa que se paga na factura e no tempo de resposta de toda a gente.
   *
   * Como o do suporte, NÃO está preso à secção aberta: um selo que só se
   * actualiza quando se abre aquilo que ele anuncia não serve para nada.
   */
  useEffect(() => {
    if (token) void carregarNovidades(token);
  }, [token, carregarNovidades]);

  useAutoRefresh(
    () => {
      if (token) void carregarNovidades(token);
    },
    { enabled: Boolean(token) },
  );

  /*
   * Os pedidos, à cabeça.
   *
   * Era «para o overview», e deixou de o ser: o Início passou a ter resumo
   * próprio numa chamada só (`/api/admin/resumo`). Isto fica porque o ecrã
   * dos Pedidos conta com a lista já carregada — tirá-lo agora era trocar um
   * ecrã desactualizado por outro vazio.
   */
  useEffect(() => {
    if (!token) return;
    carregarPedidos(token, "todos", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const simulatorGroups = useMemo(() => {
    const settingsMap = new Map(simulatorSettings.map((setting) => [setting.key, setting]));

    const grupos = simulatorDisplayGroups.map((group) => ({
      id: group.id,
      label: group.label,
      description: group.description,
      settings: group.keys
        .map((key) => settingsMap.get(key))
        .filter((setting): setting is SimulatorSetting => Boolean(setting)),
    }));

    /*
     * O GRUPO QUE APANHA TUDO O RESTO — e é ele que impede isto de voltar a
     * acontecer.
     *
     * Os grupos acima são escritos à mão, e uma lista escrita à mão fica para
     * trás: catorze valores existiam na base e não apareciam em lado nenhum
     * porque ninguém se lembrou de os acrescentar aqui. Quem abria este ecrã
     * via uma dúzia de números e concluía que era isto o que havia.
     *
     * Com este grupo, o pior que pode acontecer a um valor novo é aparecer no
     * fim, fora do seu lugar. Nunca desaparecer.
     */
    const arrumadas = new Set(grupos.flatMap((g) => g.settings.map((s) => s.key)));
    const sobram = simulatorSettings.filter((s) => !arrumadas.has(s.key) && !SEM_EFEITO_NO_ECRA.has(s.key));

    return sobram.length > 0
      ? [
          ...grupos,
          {
            id: "outros",
            label: "Outros valores",
            description:
              "Existem na base e ainda não têm grupo próprio. Aparecem aqui para nunca ficarem escondidos.",
            settings: sobram,
          },
        ]
      : grupos;
  }, [simulatorSettings]);








  // ---- Página Equipa: dados derivados por colaborador ----
  const handleLogout = () => {
    clearColaboradorStorage();
    router.push("/admin/login");
  };

  const alterarMinhaSenha = async () => {
    setError("");

    if (!senhaAtualAdmin || !novaSenhaAdmin || !confirmacaoSenhaAdmin) {
      setError("Preencha a palavra-passe atual, a nova palavra-passe e a respetiva confirmação.");
      return;
    }
    if (novaSenhaAdmin !== confirmacaoSenhaAdmin) {
      setError("A confirmação não coincide com a nova palavra-passe.");
      return;
    }
    if (novaSenhaAdmin.length < 8) {
      setError("A nova palavra-passe deve ter pelo menos 8 caracteres.");
      return;
    }

    setAlterandoSenhaAdmin(true);
    try {
      const response = await fetch("/api/admin/seguranca/alterar-senha", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ senhaAtual: senhaAtualAdmin, novaSenha: novaSenhaAdmin }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Não foi possível atualizar a palavra-passe.");
      }

      clearColaboradorStorage();
      setToken("");
      router.replace("/admin/login?passwordChanged=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar a palavra-passe.");
    } finally {
      setAlterandoSenhaAdmin(false);
    }
  };

  const guardarSimulatorSetting = async (setting: SimulatorSetting) => {
    setSavingSettingKey(setting.key);
    try {
      const response = await fetch("/api/colaboradores/admin/settings/simulador", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          key: setting.key,
          value: simulatorDrafts[setting.key],
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Não foi possível guardar este valor.");
      }

      setError("");
      await carregarSimulatorSettings(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível guardar este valor.");
    } finally {
      setSavingSettingKey(null);
    }
  };

  if (loading) {
    return (
      <div className="casca-do-backoffice min-h-screen bg-[linear-gradient(180deg,#07111d_0%,#0b1727_52%,#101d31_100%)] px-5 py-16 text-white">
        <div className="w-full animate-pulse space-y-5">
          <div className="h-10 w-72 rounded-full bg-white/10" />
          <div className="grid gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-36 rounded-[28px] bg-white/8" />
            ))}
          </div>
          <div className="h-80 rounded-[32px] bg-white/8" />
        </div>
      </div>
    );
  }

  return (
    /* A casca ocupa o ecrã e não rola. Só o <main> rola.
       Antes o documento inteiro é que rolava, com a barra e o cabeçalho em
       `sticky` — e `sticky` deixa de funcionar se qualquer antepassado tiver
       overflow definido, que é o caso aqui. Em vez de caçar esse
       antepassado, a altura fixa resolve o problema na origem: o que está
       fora do <main> não tem para onde rolar. */
    /* O ECRÃ BRANCO NO TELEFONE — d206 (03-12-2026). «Ao puxar a página para
       cima, a partir de certa altura fica tudo branco por baixo.» A casca não
       era `relative`: os elementos `absolute` lá de dentro (os `sr-only`
       das fichas, um por profissional) tinham como referência a página e não
       a casca, e a altura deles no <main> esticava o documento para lá do ecrã
       — rolava-se para o <body>, que é branco. Agora: a casca é `relative`
       (o que é absoluto fica preso nela, e cortado), o <main> também (fica
       preso ao que rola), a altura é a do ecrã visível (`h-dvh`, a barra do
       Chrome no Android não a estica) e o <body> por trás é escuro
       (`casca-do-backoffice` no globals.css). */
    <div className="casca-do-backoffice relative flex h-dvh overflow-hidden bg-slate-950 text-white [color-scheme:dark]">
      {/* Fundo escuro quando o menu abre em ecrã pequeno */}
      {menuAberto && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/70 lg:hidden"
          onClick={() => setMenuAberto(false)}
          aria-hidden
        />
      )}

      {/* ── Barra lateral ──────────────────────────────────────────────
            Fixa a partir de lg; em ecrã pequeno desliza por cima e o fundo
            escurece. Os oito destinos estavam em linha no topo, todos com o
            mesmo peso — agrupados, cada um está onde se procura. */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-slate-900 transition-transform lg:relative lg:translate-x-0 ${
            menuAberto ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {/* Marca.
              A altura é a MESMA do cabeçalho da direita (h-12) e está escrita
              nos dois sítios como número fixo. Com padding, cada lado crescia
              conforme o texto que lá estivesse e os dois desalinhavam-se — que
              era o degrau que se via. Sem linha por baixo e sem linha ao lado:
              a faixa lê-se como uma só, de ponta a ponta. */}
          <div className="flex h-12 flex-shrink-0 items-center gap-2.5 px-4">
            <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-[9px] bg-sky-500 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0 leading-none">
              <p className="text-[9px] font-semibold uppercase leading-none tracking-[0.2em] text-sky-400">
                {papel === "assistente" ? "Assistente" : "Backoffice"}
              </p>
              <p className="mt-0.5 truncate text-[13px] font-semibold leading-none text-white">
                CLYON
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMenuAberto(false)}
              className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-white lg:hidden"
              aria-label="Fechar menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Destinos.
              A borda direita vive aqui e no bloco de baixo, e não no <aside>:
              assim a linha começa por baixo da faixa do cabeçalho em vez de a
              cortar ao meio. */}
          <nav className="flex-1 overflow-y-auto border-r border-slate-800 px-3 py-4">
            {NAV_GRUPOS.map((grupo) => {
              // O assistente vê só as secções dele; um grupo que fique vazio
              // nem título mostra.
              const itens = grupo.itens
                .filter((id) => (id === "pedidos" ? separadoresDosPedidos.length > 0 : podeVerEcra(id)))
                .map((id) => adminNavItems.find((i) => i.id === id))
                .filter((i): i is (typeof adminNavItems)[number] => Boolean(i));
              if (itens.length === 0) return null;

              return (
                <div key={grupo.titulo} className="mb-5 last:mb-0">
                  <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-600">
                    {grupo.titulo}
                  </p>
                  <div className="space-y-0.5">
                    {itens.map((item) => {
                      const Icon = item.icon;
                      // «Pedidos» acende com qualquer dos seus separadores, e soma os selos deles (19-10-2026).
                      const ePedidos = item.id === "pedidos";
                      const active = ePedidos ? ECRA_DOS_PEDIDOS.includes(activeSection) : activeSection === item.id;
                      const novasDesdeQueOlhou = ePedidos
                        ? separadoresDosPedidos.reduce((t, s) => t + novasNoSeparador(s), 0) + porFazerNosPedidos
                        : (novidades[item.id] ?? 0);
                      // E o que está por fazer, que fica até se fazer (26-10-2026, d25).
                      const aFazer = ePedidos ? 0 : (porFazer[item.id] ?? 0);
                      const novas = novasDesdeQueOlhou + aFazer;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveSection(ePedidos ? abrirOsPedidos() : item.id);
                            setMenuAberto(false);
                          }}
                          aria-current={active ? "page" : undefined}
                          className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-sm font-medium transition ${
                            active
                              ? "bg-sky-500 text-white shadow-md"
                              : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                          }`}
                        >
                          <Icon className="h-4 w-4 flex-shrink-0" />
                          <span className="truncate">{sectionLabels[item.id]}</span>
                          {/*
                            DOIS SELOS, E SÃO COISAS DIFERENTES.

                            O do Suporte conta QUEM ESPERA POR RESPOSTA: é uma
                            fila de trabalho e só se esvazia respondendo. O das
                            outras secções conta O QUE CHEGOU DESDE QUE ELE
                            OLHOU, e apaga-se por se abrir — "devem sumir ao
                            abrir ou visualizar".

                            Nunca aparecem os dois no mesmo item: o Suporte não
                            está em `SECCOES_COM_AVISO`, precisamente porque já
                            tinha o seu e é melhor.
                          */}
                          {item.id === "suporte" && suportePorLer + suporteClientesPorLer > 0 && (
                            <span
                              className={`ml-auto flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                active ? "bg-white/25 text-white" : "bg-rose-500 text-white"
                              }`}
                              title={`${suportePorLer + suporteClientesPorLer} por ler`}
                            >
                              {suportePorLer + suporteClientesPorLer}
                            </span>
                          )}
                          {item.id === "suporte" && (errosDasApps?.novos ?? 0) > 0 && (
                            <span
                              className={`${suportePorLer + suporteClientesPorLer > 0 ? "ml-1" : "ml-auto"} flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                active ? "bg-white/25 text-white" : "bg-amber-500 text-white"
                              }`}
                              title={`${errosDasApps?.novos} ${errosDasApps?.novos === 1 ? "erro novo" : "erros novos"} das apps desde a última vez que abriu o Suporte`}
                            >
                              {errosDasApps?.novos}
                            </span>
                          )}
                          {novas > 0 && (
                            <span
                              className={`ml-auto flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                active ? "bg-white/25 text-white" : "bg-rose-500 text-white"
                              }`}
                              title={[
                                novasDesdeQueOlhou > 0 ? `${novasDesdeQueOlhou} desde a última vez que abriu` : null,
                                aFazer > 0
                                  ? item.id === "contactos"
                                    ? `${aFazer} ${aFazer === 1 ? "pessoa" : "pessoas"} por responder`
                                    : `${aFazer} ${aFazer === 1 ? "trabalho recebido do cliente" : "trabalhos recebidos do cliente"} com o profissional por pagar`
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            >
                              {novas > 99 ? "99+" : novas}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

          </nav>

          {/* Quem está a trabalhar, e a saída */}
          <div className="border-r border-t border-slate-800 px-3 py-3">
            <div className="flex items-center gap-3 rounded-[14px] px-2 py-1.5">
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-sky-500 text-xs font-bold text-white">
                {getInitials(adminNome)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{adminNome}</p>
                <p className="text-[11px] text-slate-500">{ROTULO_DO_PAPEL[papel]}</p>
                {/* Os números do assistente, sempre à vista: o que já fechou e
                    o que ainda tem nas mãos. */}
                {papel === "assistente" && minhasEstatisticas && (
                  <p
                    className="mt-0.5 truncate text-[11px] text-sky-400"
                    title={`${minhasEstatisticas.concluidos} concluídos · ${minhasEstatisticas.emCurso} em curso · ${minhasEstatisticas.cancelados} cancelados${minhasComissoes ? ` · comissão deste período${minhasComissoes.periodoActual ? ` (${minhasComissoes.periodoActual})` : ""} ${minhasComissoes.estePeriodo.toFixed(2).replace(".", ",")} € · por receber de períodos fechados ${minhasComissoes.porPagar.toFixed(2).replace(".", ",")} €` : ""}`}
                  >
                    {minhasEstatisticas.concluidos} concluídos · {minhasEstatisticas.emCurso} em curso
                  </p>
                )}
                {papel === "assistente" && (
                  <button
                    type="button"
                    onClick={() => setVerMinhaComissao(true)}
                    className="mt-0.5 block max-w-full truncate text-left text-[11px] font-semibold text-emerald-300 underline decoration-emerald-700 underline-offset-2 hover:text-emerald-200"
                  >
                    A minha taxa da plataforma
                    {minhasComissoes ? ` · ${minhasComissoes.estePeriodo.toFixed(2).replace(".", ",")} €` : ""}
                  </button>
                )}
                {papel === "assistente" && (
                  <button
                    type="button"
                    onClick={() => setVerMinhaAgenda(true)}
                    className="mt-0.5 block max-w-full truncate text-left text-[11px] font-semibold text-sky-300 underline decoration-sky-700 underline-offset-2 hover:text-sky-200"
                  >
                    A minha agenda
                  </button>
                )}
                {/* O dever de informar (RGPD) — 31-10-2026: discreto, mas sempre à vista. */}
                {papel === "assistente" && (
                  <p className="mt-1 text-[10px] leading-snug text-slate-500">{FRASE_DA_TRANSPARENCIA}</p>
                )}
              </div>
              <Button
                onClick={handleLogout}
                variant="ghost"
                className="h-8 w-8 flex-shrink-0 rounded-[10px] p-0 text-slate-500 hover:bg-slate-800 hover:text-white"
                title="Sair"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </aside>

        {/* ── Conteúdo ────────────────────────────────────────────────── */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* A mesma altura da marca, à esquerda — e nenhuma linha entre as
              duas. O título e a data ficam na mesma linha: empilhados, pediam
              mais altura do que a faixa tem para dar. */}
          <header className="z-30 flex h-12 flex-shrink-0 items-center gap-2.5 bg-slate-900 px-4 lg:px-6">
            <button
              type="button"
              onClick={() => setMenuAberto(true)}
              className="-ml-1 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            {/*
              A BARRA ÚNICA — d79 (20-11-2026). O nome da secção pequeno à
              esquerda, a barra a ocupar o resto; a data saiu. Nos Leads não há
              barra: ficam fora da procura (dono), com a caixa deles.
            */}
            <h2 className="max-w-[6.5rem] flex-shrink-0 truncate text-[11px] font-semibold uppercase leading-none tracking-wide text-slate-400 sm:max-w-[12rem]">
              {/* Nos dois de «Pedidos», o nome do ecrã e o do separador (19-10-2026). */}
              {ECRA_DOS_PEDIDOS.includes(activeSection)
                ? `Pedidos · ${ROTULO_DO_SEPARADOR[activeSection]}`
                : sectionLabels[activeSection]}
            </h2>
            {activeSection !== "leads" && (
              <div role="search" className="relative min-w-0 flex-1 lg:max-w-2xl">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  value={pedidoSearch}
                  onChange={(e) => handlePedidoSearch(e.target.value)}
                  type="search"
                  enterKeyHint="search"
                  placeholder="Procurar pedido, nome, telefone, email, morada, NIF ou referência…"
                  aria-label="Procurar em todo o backoffice"
                  className="h-9 w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-9 text-[13px] text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-500 [&::-webkit-search-cancel-button]:hidden"
                />
                {pedidoSearch !== "" && (
                  <button
                    type="button"
                    onClick={() => procurarJa("")}
                    aria-label="Limpar a procura"
                    title="Limpar a procura"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </header>

          <ProcuraGlobalContext.Provider value={procuraGlobal}>
          <main className="relative min-w-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-5 lg:px-6">
            {error && (
              <div className="rounded-[22px] border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
                {error}
              </div>
            )}

          {/*
            O QUE SE DESENHA É O QUE SE PODE VER — 03-10-2026.

            Todos os ecrãs da área da direita ficam dentro desta tranca. Até
            aqui o menu escondia as secções que o assistente não tinha, mas o
            ecrã desenhava-se na mesma se lá se chegasse por outro caminho — um
            atalho do Início, um link antigo, uma conta sem secção nenhuma a
            cair em «pedidos». Desenhava-se, e cada botão dava 403.
          */}
          {!podeVerEcra(activeSection) ? (
            seccoesDoAssistente !== null && (
              <div className="rounded-[22px] border border-slate-700/60 bg-slate-900/80 px-5 py-6 text-sm text-slate-300">
                {seccoesDoAssistente.length === 0
                  ? "Esta conta ainda não tem nenhuma secção. Peça ao administrador para lhe dar acesso às que precisa."
                  : "Esta secção não está nos acessos desta conta."}
              </div>
            )
          ) : (
          <>
          {/* O topo de «Pedidos» — 19-10-2026, ver `ECRA_DOS_PEDIDOS`. */}
          {ECRA_DOS_PEDIDOS.includes(activeSection) && (
            <div className="mb-3 space-y-2.5 rounded-[22px] border border-slate-700/60 bg-slate-900/80 p-3 shadow-[0_8px_32px_rgba(0,0,0,0.28)] sm:p-4">
              {/*
                NUMA LINHA — 23-10-2026, *«o mesmo tratamento»* da lista de todos
                os pedidos: o título, os separadores e a procura lado a lado. A
                frase que explicava a procura passou a dica do título.
              */}
              <div className="flex flex-wrap items-center gap-2">
              <h2
                className="mr-1 text-lg font-semibold text-white"
                title="A mesa das negociações, os Trabalhos CLYON e a lista de todos os pedidos. A procura vale para os três: muda de separador e ela vai junto."
              >
                Pedidos
              </h2>
              <div role="tablist" aria-label="Pedidos" className="flex flex-wrap gap-1.5">
                {separadoresDosPedidos.map((s) => {
                  const aqui = activeSection === s;
                  const novas = novasNoSeparador(s) + porFazerNoSeparador(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      role="tab"
                      aria-selected={aqui}
                      onClick={() => setActiveSection(s)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-semibold transition ${
                        aqui
                          ? "border-cyan-500 bg-cyan-500/10 text-cyan-100"
                          : "border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white"
                      }`}
                    >
                      {ROTULO_DO_SEPARADOR[s]}
                      {novas > 0 && (
                        <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{novas}</span>
                      )}
                    </button>
                  );
                })}
              </div>
              </div>
              {/*
                ONDE ESTÃO AS NOVIDADES — 19-10-2026. *«Tinha uma notificação em
                Pedidos, mas quando abri não disse onde era.»* O selo apaga-se ao
                abrir; aqui fica o que havia, pedido a pedido, e um clique leva lá.
              */}
              {(() => {
                const lista = separadoresDosPedidos.flatMap((s) =>
                  seccoesDoSeparador(s).flatMap((x) =>
                    ((s === activeSection ? ondeAoAbrir[x] : onde[x]) ?? []).map((id) => ({ s, x, id })),
                  ),
                );
                if (lista.length === 0) return null;
                return (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5">
                    <p className="text-[11px] font-semibold text-rose-100">Novidades desde a última vez que abriu:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {lista.map(({ s, x, id }) => (
                        <button
                          key={`${x}-${id}`}
                          type="button"
                          onClick={() => {
                            procurarJa(`#${id}`);
                            setActiveSection(s);
                          }}
                          className="rounded-lg border border-rose-400/40 bg-slate-950/60 px-2.5 py-1 text-xs font-semibold text-white hover:border-rose-300"
                        >
                          #{id} <span className="font-normal text-rose-200">· {O_QUE_E_NOVIDADE[x]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {activeSection === "overview" && podeVer("overview") && (
            <AdminInicioPanel
              onAbrir={(s) => setActiveSection(s as AdminSection)}
            />
          )}

          {/* Todos os pedidos — no Início de 17 a 19-10-2026; agora um separador de «Pedidos». */}
          {naJanela("pedidos") && (
            <section
              id="gestao-de-pedidos"
              className="scroll-mt-4 space-y-3 rounded-[22px] border border-[#ccccff] bg-[#e8e8ff] p-3 shadow-sm sm:p-4"
            >
              {/*
                O TOPO NUMA LINHA — 23-10-2026. *«Redesenhe esta página para
                organizar as informações e aproveitar o espaço; reduza os textos
                e os ícones uns 15 %.»* — o dono. Eram três andares (o título
                grande, cinco cartões de números com «0,0 % do total», o filtro
                sozinho numa linha) antes do primeiro pedido; agora os números
                são botões pequenos ao lado do título, e o filtro e os botões
                vêm a seguir, na mesma linha.
              */}
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="mr-1 text-[15px] font-semibold text-slate-900">Todos os pedidos</h2>
                {(() => {
                  const total = pedidosCounts["total"] ?? 0;
                  const arquivados = pedidosCounts["arquivado"] ?? 0;
                  const activos = total - arquivados - (pedidosCounts["concluido"] ?? 0);
                  const contadores = [
                    { key: "todos", label: "activos", n: activos, cor: "text-slate-800", fundo: "border-slate-200 bg-white" },
                    { key: "pendente", label: "novos", n: pedidosCounts["pendente"] ?? 0, cor: "text-blue-700", fundo: "border-blue-200 bg-blue-50" },
                    { key: "aprovado", label: "aprovados", n: pedidosCounts["aprovado"] ?? 0, cor: "text-emerald-700", fundo: "border-emerald-200 bg-emerald-50" },
                    { key: "confirmado", label: "confirmados", n: pedidosCounts["confirmado"] ?? 0, cor: "text-green-700", fundo: "border-green-200 bg-green-50" },
                  ];
                  return contadores.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setPedidoStatusFilter(m.key === "todos" || m.key === pedidoStatusFilter ? "todos" : m.key)}
                      title={
                        m.key === "todos"
                          ? arquivados > 0
                            ? `+${arquivados} arquivado${arquivados === 1 ? "" : "s"}`
                            : undefined
                          : `${total > 0 ? ((m.n / total) * 100).toFixed(1) : "0"}% do total`
                      }
                      className={`flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] text-slate-600 transition hover:brightness-95 ${m.fundo} ${
                        pedidoStatusFilter === m.key ? "ring-2 ring-cyan-500" : ""
                      }`}
                    >
                      <span className={`text-[13px] font-bold tabular-nums ${m.cor}`}>{m.n}</span>
                      {m.label}
                    </button>
                  ));
                })()}
                {/* O filtro do estado. A procura é a do topo de «Pedidos» (19-10-2026). */}
                <select
                  value={pedidoStatusFilter}
                  onChange={(e) => setPedidoStatusFilter(e.target.value)}
                  aria-label="Filtrar pelo estado"
                  className="h-7 rounded-[10px] border border-[#ccccff] bg-white/80 px-2 text-[11px] font-medium text-slate-700 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                >
                  <option value="todos">Todos os estados (ativos)</option>
                  <option value="pendente">Novos</option>
                  <option value="atribuido">Atribuídos</option>
                  <option value="em_analise">Em análise</option>
                  <option value="concluido">Realizados</option>
                  <option value="rejeitado">Rejeitados</option>
                  <option value="precisa_info">Precisa informação</option>
                  <option value="presencial_recomendado">Presencial recomendado</option>
                  <option value="estimativa_pronta">Estimativa pronta</option>
                  <option value="aprovado">Aprovados</option>
                  <option value="enviado_cliente">Enviados ao cliente</option>
                  <option value="confirmado">Confirmados</option>
                  <option value="cancelado">Cancelados</option>
                  <option value="arquivado">Arquivados</option>
                </select>
                {/*
                  `flex-wrap` no de fora: no telemóvel não cabe tudo numa linha, e
                  sem ele o «Actualizar» ficava cortado contra o limite do ecrã.
                */}
                <div className="ml-auto flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPedidoStatusFilter(pedidoStatusFilter === "arquivado" ? "todos" : "arquivado")}
                    className={`flex h-7 items-center gap-1.5 rounded-[10px] border px-2.5 text-[11px] font-medium transition ${
                      pedidoStatusFilter === "arquivado"
                        ? "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                    title={pedidoStatusFilter === "arquivado" ? "Voltar aos pedidos ativos" : "Ver pedidos arquivados"}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {pedidoStatusFilter === "arquivado"
                      ? "Ver ativos"
                      : `Arquivados${(pedidosCounts["arquivado"] ?? 0) > 0 ? ` (${pedidosCounts["arquivado"]})` : ""}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPedidoStatusFilter(pedidoStatusFilter === "concluido" ? "todos" : "concluido")}
                    className={`flex h-7 items-center gap-1.5 rounded-[10px] border px-2.5 text-[11px] font-medium transition ${
                      pedidoStatusFilter === "concluido"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                    title={pedidoStatusFilter === "concluido" ? "Voltar aos pedidos ativos" : "Ver pedidos realizados"}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {pedidoStatusFilter === "concluido"
                      ? "Ver ativos"
                      : `Realizados${(pedidosCounts["concluido"] ?? 0) > 0 ? ` (${pedidosCounts["concluido"]})` : ""}`}
                  </button>
                  <button
                    type="button"
                    disabled={pedidosLoading}
                    onClick={() => carregarPedidos(token, pedidoStatusFilter, pedidoSearchDebounced)}
                    className="flex h-7 items-center gap-1.5 rounded-[10px] border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${pedidosLoading ? "animate-spin" : ""}`} />
                    {pedidosLoading ? "A atualizar…" : "Actualizar"}
                  </button>
                </div>
              </div>

              {/* Lista de pedidos */}
              {pedidosError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                  {pedidosError}
                </div>
              )}
              {pedidosMarcados.size > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-cyan-200 bg-cyan-50 px-3 py-1.5">
                  <span className="text-xs font-semibold text-cyan-900">
                    {pedidosMarcados.size} {pedidosMarcados.size === 1 ? "pedido marcado" : "pedidos marcados"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPedidosMarcados(new Set())}
                    className="text-xs font-medium text-cyan-700 underline underline-offset-2 hover:text-cyan-900"
                  >
                    limpar
                  </button>
                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={aExecutarLote !== null}
                      onClick={() => acaoEmLote("concluido")}
                      className="rounded-[10px] border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
                    >
                      {aExecutarLote === "concluido" ? "A marcar…" : "Marcar realizados"}
                    </button>
                    <button
                      type="button"
                      disabled={aExecutarLote !== null}
                      onClick={() => acaoEmLote("rejeitado")}
                      className="rounded-[10px] border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                      {aExecutarLote === "rejeitado" ? "A marcar…" : "Marcar rejeitados"}
                    </button>
                    <button
                      type="button"
                      disabled={aExecutarLote !== null}
                      onClick={() => acaoEmLote("arquivar")}
                      className="rounded-[10px] border border-amber-200 bg-white px-3 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-50 disabled:opacity-50"
                    >
                      {aExecutarLote === "arquivar" ? "A arquivar…" : "Arquivar"}
                    </button>
                    {/* Apagar é do administrador; a rota recusa-o ao assistente — 03-10-2026. */}
                    {papel === "admin" && (
                    <button
                      type="button"
                      disabled={aExecutarLote !== null}
                      onClick={() => acaoEmLote("apagar")}
                      className="rounded-[10px] border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      {aExecutarLote === "apagar" ? "A apagar…" : "Apagar"}
                    </button>
                    )}
                  </div>
                </div>
              )}

              {/* O ecrã de espera é só para a primeira vez, quando não há
                  mesmo nada para mostrar. Com dados no ecrã, a lista antiga
                  fica e esmaece enquanto a nova não chega. */}
              {pedidosLoading && pedidos.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">A carregar pedidos...</div>
              ) : pedidosVisiveis.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-200 py-12 text-center">
                  <FileText className="h-10 w-10 text-slate-300" />
                  <div>
                    <p className="text-base font-semibold text-slate-700">Nenhum pedido do simulador ainda</p>
                    <p className="mt-1 text-sm text-slate-500">Quando um cliente enviar um pedido pelo simulador, ele aparecerá aqui para análise.</p>
                  </div>
                  <a
                    href="/simulador"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 rounded-[14px] border border-cyan-500/30 bg-cyan-50 px-5 py-2.5 text-sm font-semibold text-cyan-700 transition hover:bg-cyan-100"
                  >
                    Ver simulador
                  </a>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-[14px] border border-[#ccccff] bg-white/80">
                  {/*
                    MAIS APERTADA — 23-10-2026: letras e ícones ~15 % mais pequenos,
                    linhas mais baixas, o serviço e a localidade numa coluna (o
                    serviço deixa de se cortar) e os botões lado a lado.
                  */}
                  <table className="w-full min-w-[820px] border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70">
                        <th className="pl-3 pr-1.5 py-2 text-left">
                          <input
                            type="checkbox"
                            aria-label="Marcar todos os pedidos à vista"
                            checked={todosMarcados}
                            onChange={alternarTodosPedidos}
                            className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-cyan-600"
                          />
                        </th>
                        {["Nº", "Cliente", "Serviço e local", "Urgência", "Estado", "Fase", "Origem", "Data", "Ação"].map((h) => (
                          <th key={h} className="px-2 py-2 text-left text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500 last:pr-3 last:text-right">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pedidosVisiveis
                        .map((p) => {
                          const statusColors: Record<string, string> = {
                            sem_assistente: "bg-yellow-50 text-yellow-700 border-yellow-200",
                            concluido: "bg-emerald-50 text-emerald-700 border-emerald-200",
                            rejeitado: "bg-slate-100 text-slate-600 border-slate-200",
                            pendente: "bg-blue-50 text-blue-700 border-blue-200",
                            atribuido: "bg-purple-50 text-purple-700 border-purple-200",
                            em_analise: "bg-amber-50 text-amber-700 border-amber-200",
                            precisa_info: "bg-orange-50 text-orange-700 border-orange-200",
                            presencial_recomendado: "bg-red-50 text-red-700 border-red-200",
                            estimativa_pronta: "bg-cyan-50 text-cyan-700 border-cyan-200",
                            aprovado: "bg-emerald-50 text-emerald-700 border-emerald-200",
                            enviado_cliente: "bg-teal-50 text-teal-700 border-teal-200",
                            confirmado: "bg-green-50 text-green-700 border-green-200",
                            cancelado: "bg-slate-100 text-slate-500 border-slate-200",
                          };
                          const statusLabel: Record<string, string> = {
                            sem_assistente: "Por atribuir",
                            pendente: "Novo",
                            atribuido: "Atribuído",
                            em_analise: "Em análise",
                            precisa_info: "Precisa info",
                            presencial_recomendado: "Presencial",
                            estimativa_pronta: "Estimativa pronta",
                            aprovado: "Aprovado",
                            enviado_cliente: "Enviado",
                            confirmado: "Confirmado",
                            cancelado: "Cancelado",
                            concluido: "Realizado",
                            rejeitado: "Rejeitado",
                            arquivado: "Arquivado",
                          };
                          const urgencyDot: Record<string, string> = {
                            urgente: "bg-rose-500",
                            alta: "bg-orange-500",
                            normal: "bg-slate-400",
                            baixa: "bg-slate-300",
                          };
                          const urgencyText: Record<string, string> = {
                            urgente: "text-rose-600",
                            alta: "text-orange-600",
                            normal: "text-slate-500",
                            baixa: "text-slate-400",
                          };

                          // O formulário da homepage marca a origem em
                          // `_source`, não em `origemPedido` — só se lia o
                          // segundo, por isso TODOS apareciam como "Simulador".
                          // A lista recebe o slug já extraído (origemSlug);
                          // o rawOrderJson só vem no detalhe. Antes usava-se
                          // só o segundo, que aqui é sempre vazio — e a
                          // coluna dizia "Simulador" a toda a gente.
                          const origem = (p as { origemSlug?: string | null }).origemSlug
                            ? origemPeloSlug((p as { origemSlug?: string | null }).origemSlug)
                            : origemDoPedido(p.rawOrderJson);
                          const origemLabel = origem.label;
                          const origemStyle =
                            origem.slug === "hero_quote_form" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                            origem.slug === "formulario_contactos" ? "bg-cyan-50 text-cyan-700 border-cyan-200" :
                            origem.slug.startsWith("quero_contratar") ? "bg-amber-50 text-amber-700 border-amber-200" :
                            origem.slug === "plataforma" ? "bg-red-100 text-red-800 border-red-300" :
                            origem.slug === "simulador" ? "bg-violet-50 text-violet-700 border-violet-200" :
                            "bg-slate-100 text-slate-600 border-slate-200";

                          return (
                            <tr
                              key={p.id}
                              className={`group cursor-pointer transition-colors ${pedidosMarcados.has(p.id) ? "bg-cyan-50/70" : "hover:bg-slate-50"}`}
                              onClick={cliqueDeLinhaDeTabela(() => { setSelectedPedido(p); setPedidoDetalheOpen(true); })}
                            >
                              {/* Marcar — o clique não pode abrir o pedido */}
                              <td className="pl-3 pr-1.5 py-2" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  aria-label={`Marcar pedido #${p.id}`}
                                  checked={pedidosMarcados.has(p.id)}
                                  onChange={() => marcarPedido(p.id)}
                                  className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-cyan-600"
                                />
                              </td>
                              {/* # */}
                              <td className="px-2 py-2">
                                <span className="font-mono text-[10px] font-semibold text-slate-500">#{p.id}</span>
                              </td>
                              {/* Cliente */}
                              <td className="px-2 py-2">
                                {(() => {
                                  const isAssist = !isAdminGeral;
                                  const isOwner = p.assignedToId === colabId;
                                  const shouldMask = isAssist && !isOwner;
                                  return (
                                    <>
                                      <p className="max-w-[170px] truncate font-semibold leading-tight text-slate-900">{shouldMask ? maskName(p.contactName) : (p.contactName ?? "—")}</p>
                                      {p.contactPhone && (
                                        <p className="text-[10px] leading-tight text-slate-500">
                                          {/* Abre o WhatsApp do cliente (21-10-2026), quando o número se vê. */}
                                          {shouldMask ? maskPhone(p.contactPhone) : <TelefoneComWhatsApp telefone={p.contactPhone} />}
                                        </p>
                                      )}
                                    </>
                                  );
                                })()}
                              </td>
                              {/* Serviço e localidade, numa coluna — o serviço já não se corta (23-10-2026). */}
                              <td className="px-2 py-2">
                                <p className="max-w-[220px] truncate text-xs font-medium leading-tight text-slate-800">
                                  {normalizeServiceTypeLabel(p.serviceType)}
                                </p>
                                <p className="max-w-[220px] truncate text-[10px] leading-tight text-slate-500">{p.city ?? "—"}</p>
                              </td>
                              {/* Urgência */}
                              <td className="px-2 py-2">
                                {p.urgency ? (
                                  <span className={`flex items-center gap-1 whitespace-nowrap text-[10px] font-semibold ${urgencyText[p.urgency] ?? "text-slate-400"}`}>
                                    <span className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${urgencyDot[p.urgency] ?? "bg-slate-500"}`} />
                                    {/*
                                      Saía «This_week» e «Flexible»: o valor
                                      cru da base com um `capitalize` por
                                      cima, que lhe dava ar de palavra sem o
                                      ser. O `capitalize` sai com ele — as
                                      traduções já vêm escritas como se lêem.
                                    */}
                                    {tUrgency(p.urgency)}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-600">—</span>
                                )}
                              </td>
                              {/* Status */}
                              <td className="px-2 py-2">
                                <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-1.5 py-px text-[10px] font-semibold ${statusColors[p.status] ?? "bg-slate-500/15 text-slate-400"}`}>
                                  {statusLabel[p.status] ?? p.status}
                                </span>
                                {/* Quem o tem, por baixo (23-10-2026) — a lista já o trazia. */}
                                {p.assignedToName && (
                                  <span className="mt-0.5 block max-w-[120px] truncate text-[10px] text-slate-500">{p.assignedToName}</span>
                                )}
                              </td>
                              {/*
                                Fase — derivada das negociações, não guardada.

                                O «Estado» ao lado diz o que a CLYON fez com o
                                pedido; esta diz onde ele está no negócio: se
                                já houve proposta, se o cliente aceitou, se o
                                trabalho está feito. São duas perguntas
                                diferentes e é por isso que são duas colunas.
                              */}
                              <td className="px-2 py-2">
                                {pedidoCategorias[String(p.id)] ? (
                                  // `whitespace-nowrap`: sem isto, «Orçamento
                                  // enviado» parte-se ao meio dentro da pílula
                                  // e o que se vê é um botão deformado.
                                  <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-1.5 py-px text-[10px] font-semibold ${CORES_DA_CATEGORIA[pedidoCategorias[String(p.id)]] ?? "bg-slate-100 text-slate-600 border-slate-200"}`}>
                                    {etiquetasDaFase[String(p.id)] ??
                                      ETIQUETA_DA_CATEGORIA[pedidoCategorias[String(p.id)] as CategoriaDoPedido] ??
                                      pedidoCategorias[String(p.id)]}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-400">—</span>
                                )}
                              </td>
                              {/* Origem */}
                              <td className="px-2 py-2">
                                {/*
                                  `whitespace-nowrap` pela mesma razão da pílula
                                  da Fase: numa coluna estreita, «Formulário do
                                  site» partia-se ao meio dentro da pílula e o
                                  que se via era um bloco torto a esticar a
                                  altura da linha inteira.
                                */}
                                <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-1.5 py-px text-[10px] font-semibold ${origemStyle}`}>
                                  {origemLabel}
                                </span>
                              </td>
                              {/*
                                Data — em destaque, clara até 7 dias e a vermelho depois (20-10-2026).
                                Aqui o fundo é branco: o «branco» lê-se quase preto (23-10-2026).
                              */}
                              <td className={`whitespace-nowrap px-2 py-2 text-[11px] font-bold tabular-nums ${corDaDataDeCriacao(p.createdAt, new Date(), "claro")}`}>
                                {p.createdAt
                                  ? new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(p.createdAt))
                                  : "—"}
                                {/* E para quando é, por baixo (23-10-2026) — o dia pedido ou marcado. */}
                                {(() => {
                                  const para = instanteDaBase(p.dataAgendada ?? null);
                                  return para ? (
                                    <span className="block text-[10px] font-medium text-slate-500">para {diaEHoraCurtosEmLisboa(para)}</span>
                                  ) : null;
                                })()}
                              </td>
                              {/*
                                Ação — quatro botões que não cabiam em linha.

                                Sem largura máxima, a célula pedia a largura de
                                todos eles seguidos (Arquivar, Realizado,
                                Rejeitado, Abrir) e empurrava a tabela para
                                além do ecrã: o último ficava cortado ao meio
                                contra a borda, e no telemóvel nem aparecia.
                                Com um tecto, quebram para duas filas dentro da
                                própria célula e a tabela volta a caber.
                              */}
                              <td className="py-2 pl-2 pr-3">
                                {/* Lado a lado desde 23-10-2026: três botões pequenos cabem numa linha. */}
                                <div className="ml-auto flex items-center justify-end gap-1">
                                  {!isAdminGeral && !p.assignedToId && (
                                    <button
                                      type="button"
                                      className="shrink-0 whitespace-nowrap rounded-[6px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 transition"
                                      onClick={(e) => { e.stopPropagation(); setConfirmAcceptPedido(p); }}
                                    >
                                      Aceitar
                                    </button>
                                  )}
                                  {!isAdminGeral && (
                                    <button
                                      type="button"
                                      className="shrink-0 whitespace-nowrap rounded-[6px] border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-100 transition"
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        if (!token || !p.id) return;
                                        if (!confirm("Arquivar este pedido? Ele voltará à fila geral.")) return;
                                        // d54: o motivo é obrigatório.
                                        const motivo = await escolherMotivoDoFecho({ accao: "arquivar" });
                                        if (!motivo) return;
                                        try {
                                          await fetch(`/api/admin/pedidos/${p.id}/reject`, {
                                            method: "POST",
                                            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                                            body: JSON.stringify(motivo),
                                          });
                                          await carregarPedidos(token, pedidoStatusFilter, pedidoSearchDebounced, true);
                                        } catch { /* silent */ }
                                      }}
                                    >
                                      Arquivar
                                    </button>
                                  )}
                                  {isAdminGeral && (
                                    <button
                                      type="button"
                                      className="shrink-0 whitespace-nowrap rounded-[6px] border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 hover:bg-amber-100 transition"
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        if (!token || !p.id) return;
                                        const isAlreadyArchived = p.status === "arquivado";
                                        const confirmMsg = isAlreadyArchived
                                          ? "Restaurar este pedido para a fila ativa?"
                                          : "Arquivar este pedido? Ele deixará de aparecer na lista principal.";
                                        if (!confirm(confirmMsg)) return;
                                        // d54: arquivar pede o motivo (restaurar não).
                                        const motivo = isAlreadyArchived ? {} : await escolherMotivoDoFecho({ accao: "arquivar" });
                                        if (!motivo) return;
                                        try {
                                          const targetStatus = isAlreadyArchived ? "pendente" : "arquivado";
                                          const r = await fetch(`/api/admin/pedidos/${p.id}`, {
                                            method: "PATCH",
                                            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                                            body: JSON.stringify({ status: targetStatus, ...motivo }),
                                          });
                                          if (!r.ok) {
                                            const j = await r.json().catch(() => ({}));
                                            alert(`Erro: ${j?.message ?? j?.error ?? r.statusText}`);
                                            return;
                                          }
                                          await carregarPedidos(token, pedidoStatusFilter, pedidoSearchDebounced, true);
                                        } catch (err) {
                                          alert(`Erro: ${err instanceof Error ? err.message : String(err)}`);
                                        }
                                      }}
                                    >
                                      {p.status === "arquivado" ? "Restaurar" : "Arquivar"}
                                    </button>
                                  )}
                                  {/* Fechar o pedido: realizado ou rejeitado.
                                      Só aparecem enquanto houver o que fechar —
                                      num pedido já fechado seriam ruído. */}
                                  {isAdminGeral && !["concluido", "rejeitado", "arquivado", "cancelado"].includes(p.status) && (
                                    <>
                                      <button
                                        type="button"
                                        className="shrink-0 whitespace-nowrap rounded-[6px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 transition"
                                        onClick={(e) => { e.stopPropagation(); fecharPedido(p, "concluido"); }}
                                      >
                                        Realizado
                                      </button>
                                      <button
                                        type="button"
                                        className="shrink-0 whitespace-nowrap rounded-[6px] border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 transition"
                                        onClick={(e) => { e.stopPropagation(); fecharPedido(p, "rejeitado"); }}
                                      >
                                        Rejeitado
                                      </button>
                                    </>
                                  )}
                                  {/* O «Abrir» saiu a 09-10-2026: a linha abre o pedido. */}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Modal de confirmação de aceitar pedido */}
          {confirmAcceptPedido && token && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
              <div className="w-full max-w-sm rounded-[24px] border border-slate-200 bg-white p-6 shadow-xl">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50">
                  <svg className="h-6 w-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
                <h3 className="text-lg font-bold text-slate-900">Aceitar este pedido?</h3>
                <p className="mt-2 text-sm text-slate-500">
                  Ao aceitar, os dados do cliente ficam visíveis e será cobrado o valor por pedido aceite.
                  Este pedido ficará atribuído a si.
                </p>
                <div className="mt-2 rounded-xl bg-slate-50 px-3 py-2">
                  <p className="text-xs text-slate-500">Serviço: <span className="font-semibold text-slate-700">{confirmAcceptPedido.serviceType ?? "—"}</span></p>
                  <p className="text-xs text-slate-500">Cidade: <span className="font-semibold text-slate-700">{confirmAcceptPedido.city ?? "—"}</span></p>
                </div>
                <div className="mt-5 flex gap-3">
                  <button
                    onClick={() => setConfirmAcceptPedido(null)}
                    className="flex-1 rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={async () => {
                      const p = confirmAcceptPedido;
                      setConfirmAcceptPedido(null);
                      try {
                        const r = await fetch(`/api/admin/pedidos/${p.id}/accept`, {
                          method: "POST",
                          headers: { Authorization: `Bearer ${token}` },
                        });
                        let data: { ok?: boolean; message?: string; order?: SimulatorOrder } = {};
                        try { data = await r.json(); } catch { /* empty */ }
                        if (r.ok && data?.ok) {
                          const updated = data.order ?? { ...p, assignedToId: colabId, assignedToName: adminNome, status: "atribuido" };
                          setPedidos((prev) => prev.map((x) => x.id === p.id ? { ...x, ...updated } : x));
                          await carregarPedidos(token, pedidoStatusFilter, pedidoSearchDebounced, true);
                        } else {
                          alert(`Erro ${r.status}: ${data?.message ?? "Não foi possível aceitar."}`);
                        }
                      } catch (err) {
                        alert(`Erro: ${err instanceof Error ? err.message : String(err)}`);
                      }
                    }}
                    className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-white hover:bg-emerald-600 transition"
                  >
                    Sim, aceitar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* A comissão da própria assistente — por períodos, só de leitura. */}
          {papel === "assistente" && verMinhaComissao && (
            <MinhaComissao token={token} onFechar={() => setVerMinhaComissao(false)} />
          )}
          {/* A agenda pessoal da assistente — as ausências dela (31-10-2026). */}
          {papel === "assistente" && verMinhaAgenda && (
            <MinhaAgenda token={token} onFechar={() => setVerMinhaAgenda(false)} />
          )}

          {avisoDeData}
          {/* Modal de detalhe do pedido — novo PedidoDetailModal */}
          {pedidoDetalheOpen && selectedPedido && token && (
            <PedidoDetailModal
              id={selectedPedido.id}
              token={token}
              isAdmin={isAdminGeral}
              // Apagar é do administrador; o assistente arquiva.
              permitirApagar={papel === "admin"}
              colabId={colabId ?? undefined}
              onClose={() => { setPedidoDetalheOpen(false); setSelectedPedido(null); }}
              onDeleted={(deletedId) => {
                setPedidos((prev) => prev.filter((p) => p.id !== deletedId));
                setPedidoDetalheOpen(false);
                setSelectedPedido(null);
              }}
              onUpdated={(updated) => {
                setPedidos((prev) => prev.map((p) => p.id === updated.id ? { ...p, ...updated } as SimulatorOrder : p));
                setSelectedPedido((prev) => prev ? { ...prev, ...updated } as SimulatorOrder : prev);
              }}
            />
          )}


          {/* ═══════════════════════════ LEADS ══��════════════════════════ */}
          {activeSection === "leads" && (
            <section className="space-y-4 rounded-[28px] border border-cyan-300/16 bg-[linear-gradient(180deg,rgba(9,25,40,0.94)_0%,rgba(11,30,47,0.92)_100%)] p-5 shadow-[0_20px_70px_rgba(3,10,18,0.22)]">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-white">Leads e contactos</h2>
                  <p className="mt-0.5 text-sm text-slate-400">
                    Só o que acontece <strong>no site</strong>: formulários
                    preenchidos e cliques. Um WhatsApp ou uma chamada que
                    receba directamente não passa por aqui — para esses, use{" "}
                    <strong>Registar pedido</strong> em Negociações.
                    {leadsLastUpdate && (
                      <span className="ml-2 text-slate-500">
                        Atualizado: {leadsLastUpdate.toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    )}
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => carregarLeads(token, leadPeriodo, leadStatusFilter)}
                  disabled={loadingLeads}
                  variant="outline"
                  className="h-10 rounded-2xl border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]"
                >
                  <RefreshCw className={`mr-2 h-4 w-4 ${loadingLeads ? "animate-spin" : ""}`} />
                  Atualizar
                </Button>
              </div>

              {/* O caminho dos pedidos — d239 (06-12-2026): chegaram, contratados, concluídos,
                  cancelados e arquivados com os motivos, por período, serviço e canal. */}
              <CaminhoDosPedidos token={token} />

              {/* Aviso de erro */}
              {leadsError && (
                <div className="flex items-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-300">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                  {leadsError}
                </div>
              )}

              {/* Cards de resumo */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  /*
                   * Os pedidos primeiro, e os sinais do site depois.
                   *
                   * Este ecrã abria com "Formulários hoje" — linhas da tabela
                   * `leads` — e logo abaixo tinha um cartão "FORMS" a contar
                   * eventos de submissão. Duas tabelas diferentes com a mesma
                   * palavra em cima, capazes de mostrar 0 e 1 ao mesmo tempo.
                   * A partir daí nenhum número do ecrã merece confiança.
                   *
                   * Pior do que isso: nenhum dos quatro era o negócio. Um
                   * "WhatsApp: 4" não são quatro conversas, são quatro cliques
                   * num botão — e quem já tem o número guardado nunca passa
                   * pelo site. O que conta é quantos pedidos entraram.
                   */
                  { label: "Pedidos hoje", value: pedidoTotals.hoje ?? 0, icon: ListChecks, tone: "cyan" },
                  { label: "Pedidos esta semana", value: pedidoTotals.semana ?? 0, icon: TrendingUp, tone: "cyan" },
                  { label: "Por atribuir", value: pedidoTotals.porAtribuir ?? 0, icon: AlertTriangle, tone: "amber" },
                  { label: "Contactos por responder", value: leadTotals.novos ?? 0, icon: CheckCircle2, tone: "emerald" },
                ].map((stat) => {
                  const Icon = stat.icon;
                  const toneClass =
                    stat.tone === "cyan"
                      ? "border-cyan-300/20 bg-cyan-400/[0.08] text-cyan-100"
                      : stat.tone === "amber"
                        ? "border-amber-300/20 bg-amber-400/[0.08] text-amber-100"
                        : "border-emerald-300/20 bg-emerald-400/[0.08] text-emerald-100";
                  return (
                    <div key={stat.label} className={`rounded-[20px] border px-4 py-3.5 ${toneClass}`}>
                      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide opacity-70">
                        <Icon className="h-3.5 w-3.5" />
                        {stat.label}
                      </div>
                      <p className="mt-2 text-3xl font-semibold text-white">{loadingLeads && leads.length === 0 ? "—" : stat.value}</p>
                    </div>
                  );
                })}
              </div>

              {/* De onde vêm os clientes — d175 (01-12-2026): os códigos do
                  WhatsApp, as UTM dos pedidos e os formulários, por canal. */}
              <OrigensDosClientes token={token} />

              {/* Páginas mais vistas — responde "de onde vem o tráfego",
                  que os cartões sozinhos não dizem */}
              {paginasTop.length > 0 && (
                <div className="rounded-[16px] border border-white/10 bg-white/[0.03] p-4">
                  <p className="mb-3 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Páginas mais vistas · últimos 7 dias
                  </p>
                  <div className="space-y-1.5">
                    {paginasTop.map((pg) => {
                      const maximo = paginasTop[0]?.visitas || 1;
                      return (
                        <div key={pg.pagePath} className="flex items-center gap-3">
                          <span className="w-1/2 truncate font-mono text-[11px] text-slate-300" title={pg.pagePath}>
                            {pg.pagePath}
                          </span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full bg-cyan-400/70"
                              style={{ width: `${Math.max(3, (pg.visitas / maximo) * 100)}%` }}
                            />
                          </div>
                          <span className="w-10 text-right text-[11px] font-semibold text-white">{pg.visitas}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Cards de eventos */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: "WhatsApp", hoje: eventTotals.whatsappHoje ?? 0, semana: eventTotals.whatsappSemana ?? 0, icon: MessageCircle },
                  { label: "Ligar", hoje: eventTotals.ligarHoje ?? 0, semana: eventTotals.ligarSemana ?? 0, icon: Phone },
                  { label: "CTA", hoje: eventTotals.ctaHoje ?? 0, semana: eventTotals.ctaSemana ?? 0, icon: MousePointerClick },
                  { label: "Forms", hoje: eventTotals.formHoje ?? 0, semana: eventTotals.formSemana ?? 0, icon: ReceiptText },
                  { label: "Email", hoje: eventTotals.emailHoje ?? 0, semana: eventTotals.emailSemana ?? 0, icon: Mail },
                  { label: "Simulador", hoje: eventTotals.simuladorHoje ?? 0, semana: eventTotals.simuladorSemana ?? 0, icon: Sparkles },
                  { label: "Páginas", hoje: eventTotals.paginasHoje ?? 0, semana: eventTotals.paginasSemana ?? 0, icon: FileText },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div key={stat.label} className="rounded-[16px] border border-white/10 bg-white/[0.03] px-3 py-3">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        <Icon className="h-3 w-3" />
                        {stat.label}
                      </div>
                      <p className="mt-1.5 text-2xl font-semibold text-white">{loadingLeads && leads.length === 0 ? "—" : stat.hoje}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">{loadingLeads && leads.length === 0 ? "" : `${stat.semana} esta semana`}</p>
                    </div>
                  );
                })}
              </div>

              {/* Tabs leads / eventos */}
              <div className="flex gap-1 rounded-2xl border border-white/10 bg-white/[0.03] p-1">
                {(["leads", "eventos"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveLeadsTab(tab)}
                    className={`flex-1 rounded-[14px] py-2 text-sm font-semibold transition ${
                      activeLeadsTab === tab
                        ? "bg-cyan-400 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {tab === "leads" ? "Últimos leads" : "Eventos de contacto"}
                  </button>
                ))}
              </div>

              {/* Filtros */}
              <div className="flex flex-wrap gap-2">
                <select
                  value={leadPeriodo}
                  onChange={(e) => setLeadPeriodo(e.target.value)}
                  className="h-10 rounded-[14px] border border-cyan-300/20 bg-[#0d1f35] px-3 text-sm text-white outline-none focus:border-cyan-400 [color-scheme:dark]"
                >
                  <option value="hoje">Hoje</option>
                  <option value="semana">Esta semana</option>
                  <option value="7d">Últimos 7 dias</option>
                  <option value="30d">Últimos 30 dias</option>
                </select>
                {activeLeadsTab === "leads" && (
                  <select
                    value={leadStatusFilter}
                    onChange={(e) => setLeadStatusFilter(e.target.value)}
                    className="h-10 rounded-[14px] border border-cyan-300/20 bg-[#0d1f35] px-3 text-sm text-white outline-none focus:border-cyan-400 [color-scheme:dark]"
                  >
                    <option value="">Todos os estados</option>
                    <option value="novo">Novo</option>
                    <option value="contactado">Contactado</option>
                    <option value="orcamento_enviado">Orçamento enviado</option>
                    <option value="fechado">Fechado</option>
                    <option value="perdido">Perdido</option>
                  </select>
                )}
                {activeLeadsTab === "eventos" && (
                  <select
                    value={leadEventTypeFilter}
                    onChange={(e) => setLeadEventTypeFilter(e.target.value)}
                    className="h-10 rounded-[14px] border border-cyan-300/20 bg-[#0d1f35] px-3 text-sm text-white outline-none focus:border-cyan-400 [color-scheme:dark]"
                  >
                    <option value="">Todos os eventos</option>
                    <option value="click_whatsapp">WhatsApp</option>
                    <option value="click_call">Ligar</option>
                    <option value="click_email">Email</option>
                    <option value="click_cta">CTA</option>
                    <option value="form_submit_contacto">Formulário enviado</option>
                    <option value="simulator_start">Simulador iniciado</option>
                    <option value="simulator_contact">Simulador contacto</option>
                    <option value="simulator_estimate">Estimativa gerada</option>
                    <option value="simulator_order_confirmed">Pedido confirmado</option>
                  </select>
                )}
                {activeLeadsTab === "leads" && (
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={leadSearch}
                      onChange={(e) => setLeadSearch(e.target.value)}
                      placeholder="Pesquisar nome, email, telefone..."
                      className="h-10 w-full rounded-[14px] border border-white/10 bg-white/[0.04] pl-9 pr-3 text-sm text-white outline-none focus:border-cyan-300"
                    />
                  </div>
                )}
              </div>

              {/* Tabela de leads */}
              {activeLeadsTab === "leads" && (
                <div className="overflow-x-auto rounded-[16px] border border-white/10">
                  {leads.length === 0 && !loadingLeads ? (
                    <div className="px-6 py-10 text-center text-sm text-slate-400">
                      Nenhum lead encontrado para o período selecionado.
                    </div>
                  ) : (
                    <table className="w-full min-w-[900px] border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-white/10 bg-white/[0.03] text-left text-[11px] uppercase tracking-wide text-slate-400">
                          <th className="px-4 py-3 font-semibold">Data</th>
                          <th className="px-4 py-3 font-semibold">Nome</th>
                          <th className="px-4 py-3 font-semibold">Contacto</th>
                          <th className="px-4 py-3 font-semibold">Localidade</th>
                          <th className="px-4 py-3 font-semibold">Serviço</th>
                          <th className="px-4 py-3 font-semibold">Origem</th>
                          <th className="px-4 py-3 font-semibold">Estado</th>
                          <th className="px-4 py-3 font-semibold">Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leads
                          .filter((l) =>
                            !leadSearch ||
                            l.nome.toLowerCase().includes(leadSearch.toLowerCase()) ||
                            l.email.toLowerCase().includes(leadSearch.toLowerCase()) ||
                            l.telefone.includes(leadSearch)
                          )
                          .map((lead) => {
                            const statusColors: Record<string, string> = {
                              novo: "border-cyan-300/30 bg-cyan-400/[0.12] text-cyan-100",
                              contactado: "border-amber-300/30 bg-amber-400/[0.12] text-amber-100",
                              orcamento_enviado: "border-violet-300/30 bg-violet-400/[0.12] text-violet-100",
                              fechado: "border-emerald-300/30 bg-emerald-400/[0.12] text-emerald-100",
                              perdido: "border-rose-300/30 bg-rose-400/[0.12] text-rose-100",
                            };
                            const statusLabel: Record<string, string> = {
                              novo: "Novo",
                              contactado: "Contactado",
                              orcamento_enviado: "Orçamento",
                              fechado: "Fechado",
                              perdido: "Perdido",
                            };
                            return (
                              <tr
                                key={lead.id}
                                className="cursor-pointer border-b border-white/5 transition hover:bg-white/[0.03]"
                                // A linha abre o lead (09-10-2026); o olho que o abria saiu.
                                onClick={cliqueDeLinhaDeTabela(() => {
                                  setSelectedLead(lead);
                                  setLeadNotas(lead.notasInternas || "");
                                })}
                              >
                                <td className="px-4 py-3 text-slate-400">
                                  {new Date(lead.createdAt).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit" })}
                                  <div className="text-[11px] text-slate-500">
                                    {new Date(lead.createdAt).toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" })}
                                  </div>
                                </td>
                                <td className="px-4 py-3 font-semibold text-white">{lead.nome}</td>
                                <td className="px-4 py-3">
                                  <a href={`tel:${lead.telefone}`} className="block text-cyan-200 hover:text-cyan-100">{lead.telefone}</a>
                                  <a href={`mailto:${lead.email}`} className="block text-xs text-slate-400 hover:text-slate-300">{lead.email}</a>
                                </td>
                                <td className="px-4 py-3 text-slate-300">{lead.localidade}</td>
                                <td className="px-4 py-3 text-slate-300">{lead.tipoServico}</td>
                                <td className="px-4 py-3 text-xs">
                                  {/* Formulário de origem */}
                                  <span className="block text-slate-300">
                                    {origemDoLead(lead)}
                                  </span>
                                  {/* Canal */}
                                  {lead.canal && (
                                    <span className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                      lead.canal === "whatsapp"
                                        ? "border-emerald-300/30 bg-emerald-400/[0.12] text-emerald-300"
                                        : lead.canal === "email"
                                        ? "border-sky-300/30 bg-sky-400/[0.12] text-sky-300"
                                        : lead.canal === "simulador"
                                        ? "border-violet-300/30 bg-violet-400/[0.12] text-violet-300"
                                        : "border-slate-300/20 bg-white/[0.05] text-slate-400"
                                    }`}>
                                      {lead.canal}
                                    </span>
                                  )}
                                  {lead.utmCampaign && (
                                    <div className="mt-0.5 text-slate-500">{lead.utmCampaign}</div>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusColors[lead.status] || ""}`}>
                                    {statusLabel[lead.status] || lead.status}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-1.5">
                                    <a
                                      href={`https://wa.me/${whatsappDoLead(lead.telefone)}`}
                                      target="_blank" rel="noreferrer"
                                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-300/20 bg-emerald-400/[0.08] text-emerald-200 hover:bg-emerald-400/[0.16]"
                                      title="WhatsApp"
                                    >
                                      <MessageCircle className="h-3.5 w-3.5" />
                                    </a>
                                    <a
                                      href={`tel:${lead.telefone}`}
                                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-400/[0.08] text-cyan-200 hover:bg-cyan-400/[0.16]"
                                      title="Ligar"
                                    >
                                      <Phone className="h-3.5 w-3.5" />
                                    </a>
                                    {lead.status === "novo" && (
                                      <button
                                        type="button"
                                        onClick={() => atualizarStatusLead(lead.id, "contactado")}
                                        className="rounded-xl border border-amber-300/20 bg-amber-400/[0.08] px-2.5 py-1 text-xs font-semibold text-amber-100 hover:bg-amber-400/[0.16]"
                                      >
                                        Contactado
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Tabela de eventos */}
              {activeLeadsTab === "eventos" && (
                <div className="overflow-x-auto rounded-[16px] border border-white/10">
                  {leadEvents.length === 0 && !loadingLeads ? (
                    <div className="px-6 py-10 text-center text-sm text-slate-400">
                      Nenhum evento encontrado para o período selecionado.
                    </div>
                  ) : (
                    <table className="w-full min-w-[800px] border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-white/10 bg-white/[0.03] text-left text-[11px] uppercase tracking-wide text-slate-400">
                          <th className="px-4 py-3 font-semibold">Data/hora</th>
                          <th className="px-4 py-3 font-semibold">Tipo</th>
                          <th className="px-4 py-3 font-semibold">Ação</th>
                          <th className="px-4 py-3 font-semibold">Detalhe</th>
                          <th className="px-4 py-3 font-semibold">Página</th>
                          <th className="px-4 py-3 font-semibold">Serviço</th>
                          <th className="px-4 py-3 font-semibold">Origem UTM</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leadEvents.map((ev) => {
                          const typeLabel: Record<string, string> = {
                            click_whatsapp: "WhatsApp",
                            click_call: "Ligar",
                            click_email: "Email",
                            click_cta: "CTA",
                            form_submit_contacto: "Formulário",
                            form_submit_quero_contratar: "Formulário",
                            simulator_start: "Simulador",
                            simulator_contact: "Simulador",
                            simulator_estimate: "Simulador",
                            simulator_order_confirmed: "Simulador",
                            simulator_order_saved: "Simulador",
                          };
                          const typeBadgeColor: Record<string, string> = {
                            WhatsApp: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
                            Ligar: "border-blue-500/30 bg-blue-500/10 text-blue-300",
                            Email: "border-sky-500/30 bg-sky-500/10 text-sky-300",
                            CTA: "border-amber-500/30 bg-amber-500/10 text-amber-300",
                            Formulário: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
                            Simulador: "border-violet-500/30 bg-violet-500/10 text-violet-300",
                          };
                          const label = typeLabel[ev.eventType] ?? ev.eventType.replace(/_/g, " ");
                          const badgeClass = typeBadgeColor[label] ?? "border-white/10 bg-white/[0.06] text-slate-200";
                          const detalhe = ev.name ? `${ev.name}${ev.phone ? ` · ${ev.phone}` : ""}` : ev.phone ?? ev.email ?? ev.label ?? "—";
                          return (
                            <tr key={ev.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                              <td className="px-4 py-3 text-slate-400">
                                {new Date(ev.createdAt).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit" })}
                                <div className="text-[11px] text-slate-500">
                                  {new Date(ev.createdAt).toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" })}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
                                  {label}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-slate-300 text-xs">{ev.action ?? "—"}</td>
                              <td className="px-4 py-3 text-slate-300 text-xs max-w-[160px] truncate">{detalhe}</td>
                              <td className="px-4 py-3 text-slate-400 text-xs max-w-[140px] truncate" title={ev.pagePath ?? ""}>{ev.pagePath ?? "—"}</td>
                              <td className="px-4 py-3 text-slate-300 text-xs">{ev.serviceType ?? "—"}</td>
                              <td className="px-4 py-3 text-slate-400 text-xs">{ev.utmSource ?? ev.utmCampaign ?? "—"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              <p className="text-xs text-slate-500">
                {activeLeadsTab === "leads"
                  ? `${leads.filter((l) => !leadSearch || l.nome.toLowerCase().includes(leadSearch.toLowerCase()) || l.email.toLowerCase().includes(leadSearch.toLowerCase()) || l.telefone.includes(leadSearch)).length} leads mostrados`
                  : `${leadEvents.length} eventos mostrados`}
              </p>
            </section>
          )}
          {/* ══════════════════════════════════════════════════════════════ */}

          {activeSection === "suporte" && (
            <section className="space-y-4 rounded-[28px] border border-slate-700/60 bg-slate-900/80 p-5 shadow-[0_8px_32px_rgba(0,0,0,0.28)]">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-400">Centro de suporte</p>
                  <h2 className="mt-1 text-2xl font-semibold text-white">Pedidos de ajuda</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    O que os clientes e profissionais nos escrevem de dentro de um pedido ou da
                    plataforma. As conversas de WhatsApp têm ecrã próprio, ali ao lado.
                  </p>
                </div>
                {/*
                  O BOTÃO «ACTUALIZAR» SAIU DAQUI — 16-09-2026.
                  "Remova o botão actualizar e garanta que essas informações
                  sejam actualizadas a cada 10s sem que o admin perceba."

                  O filtro dos estados saiu a 18-10-2026, com os pedidos de
                  ajuda da app antiga, que eram os únicos que ele filtrava.
                */}
              </div>

              {/* d37 (01-12-2026): uma linha no topo com os erros das apps dos
                  últimos 7 dias, que leva ao bloco lá em baixo. */}
              {errosDasApps && (
                <p className="text-sm text-slate-300">
                  <a href="#erros-das-apps" className="underline decoration-slate-600 underline-offset-4 hover:text-white">
                    {errosDasApps.total} {errosDasApps.total === 1 ? "erro" : "erros"} das apps nos últimos 7 dias · Pro {errosDasApps.pro} · Cliente{" "}
                    {errosDasApps.cliente}
                  </a>
                </p>
              )}

              {/* ── Conversas ──────────────────────────────────────────────
                  A caixa de entrada, e o primeiro bloco do ecrã de propósito:
                  é o único sítio onde aparecem as mensagens que ficavam presas
                  dentro de um pedido. Sem esta lista, ler uma delas exigia
                  saber de antemão qual era o pedido — e quem sabia isso já não
                  precisava de a procurar. */}
              <div>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
                  Conversas
                </h3>
                {/* Dois separadores (30-10-2026): a caixa de entrada de sempre e
                    a «Suporte CLYON» dos clientes, com o seu selo. */}
                <div className="mb-3 flex gap-2" role="tablist">
                  <button
                    role="tab"
                    aria-selected={abaDasConversas === "caixa"}
                    onClick={() => setAbaDasConversas("caixa")}
                    className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${abaDasConversas === "caixa" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-slate-200"}`}
                  >
                    Caixa de entrada
                  </button>
                  <button
                    role="tab"
                    aria-selected={abaDasConversas === "clientes"}
                    onClick={() => setAbaDasConversas("clientes")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold ${abaDasConversas === "clientes" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-slate-200"}`}
                  >
                    Suporte — clientes
                    {suporteClientesPorLer > 0 && (
                      <span
                        className="rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white"
                        title={`${suporteClientesPorLer} por ler`}
                      >
                        {suporteClientesPorLer}
                      </span>
                    )}
                  </button>
                </div>
                {abaDasConversas === "caixa" ? (
                  <AdminConversasPanel />
                ) : (
                  <AdminSuporteClientesPanel aoMudarPorLer={setSuporteClientesPorLer} />
                )}
              </div>

              {/* ── Da plataforma ──────────────────────────────────────────
                  Os pedidos de ajuda escritos na conta do profissional. Ficam
                  na mesma secção porque são do mesmo trabalho — separados das
                  conversas, porque as acções não são as mesmas. */}
              <div className="border-t border-slate-700/60 pt-4">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
                  Da plataforma
                </h3>
                <AdminAjudaPanel />
              </div>

              {/* ── Erros das apps ─────────────────────────────────────────
                  Saíram da secção Profissionais a 30-11-2026 (d172): o que
                  a CLYON Pro e a app de cliente mandam quando falham, dos
                  últimos 7 dias, igual ao que lá se via. */}
              <div id="erros-das-apps" className="scroll-mt-4 border-t border-slate-700/60 pt-4">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
                  Erros das apps
                </h3>
                <AdminErrosDaAppPanel
                  onTotal={(total, r) => setErrosDasApps((a) => ({ total, pro: r.pro, cliente: r.cliente, novos: a ? a.novos : 0 }))}
                />
              </div>
            </section>
          )}

          {activeSection === "contas" && (
            <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
              {/*
                O PROGRAMA DA APP — 11-11-2026: um separador das Contas, só do
                administrador (as rotas são `requireAdminGeral`). Os inscritos
                por pôr na Play acendem o selo das Contas (`porFazer.contas`).
              */}
              {papel === "admin" && (
                <div className="mb-5 flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
                  {([
                    ["contas", "Contas de clientes"],
                    ["programa", "Programa da app"],
                  ] as const).map(([id, rotulo]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSeparadorDasContas(id)}
                      className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                        separadorDasContas === id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {rotulo}
                      {/* d59 (17-11-2026): o selo também no separador — os inscritos por pôr na Play. */}
                      {id === "programa" && (porFazer.contas ?? 0) > 0 && (
                        <span
                          className="ml-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-bold text-white"
                          title="Inscritos por pôr na lista da Play"
                        >
                          {porFazer.contas}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              {papel === "admin" && separadorDasContas === "programa" ? (
                <>
                  <ProgramaDaAppPanel authToken={token} />
                  {/* «Quem conta para os 12» da app de cliente — 17-11-2026 (d60). */}
                  <div className="mt-6">
                    <QuemContaParaOs12 app="cliente" tema="claro" />
                  </div>
                  {/* Primeiras aberturas e «Algo não funciona?» da app de cliente — 24-11-2026 (d108). */}
                  <div className="mt-6">
                    <SinaisDaAppDeCliente />
                  </div>
                </>
              ) : (
                <ContasPanel authToken={token} podeApagar={papel === "admin"} podeMudarEmail={papel === "admin"} />
              )}
            </section>
          )}

          {/* ══════════════════════════════════════════════════════════════ */}

          {/* ══════════════════════════════════════════════════════════════ */}

          {/* Dois botões e três separadores — ver `AdminProfissionaisSeccao`. */}
          {activeSection === "profissionais" && <AdminProfissionaisSeccao />}

          {activeSection === "negociacoes" && (
            <section className="space-y-4 rounded-[28px] border border-slate-700/60 bg-slate-900/80 p-5 shadow-[0_8px_32px_rgba(0,0,0,0.28)]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-400">
                  Plataforma
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-white">
                  Pedidos e negociações
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Os pedidos criados pelo formulário novo e as propostas de cada
                  profissional. Reenviar emite uma ligação nova e invalida o anterior.
                </p>
              </div>
              <AdminNegociacoesPanel mostrar="clientes" />
            </section>
          )}

          {activeSection === "levantamentos" && (
            <section className="space-y-4 rounded-[28px] border border-slate-700/60 bg-slate-900/80 p-5 shadow-[0_8px_32px_rgba(0,0,0,0.28)]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-400">
                  Plataforma
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-white">
                  Levantamentos
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Os profissionais pedem para receber o saldo confirmado. Copie o IBAN,
                  faça a transferência no banco e marque como paga — enquanto não houver
                  ligação directa, é aqui que o dinheiro sai.
                </p>
              </div>
              <AdminLevantamentosPanel />
            </section>
          )}

          {/*
            CARTEIRAS → FINANÇAS, ao lado dos Levantamentos e antes deles.

            Desde 14-10-2026 é a gestora de contas da CLYON (o que entra e o
            que sai, por categoria — ver `financas.ts`). O ecrã de antes, quem
            TEM A RECEBER e o IBAN para lhe pagar, ficou lá dentro, no
            separador «A pagar aos profissionais»: os Levantamentos mostram
            quem PEDIU para receber, e para pedir é preciso ter IBAN gravado.
          */}
          {activeSection === "carteiras" && <GestoraDeContas novasPorTransferir={novasAoAbrir.carteiras ?? 0} />}

          {/*
            PAGAMENTOS — o dinheiro trabalho a trabalho.

            *«Cria uma ferramenta ou melhora uma para podermos gerir quem
            pagou, como pagou, e se já pagámos os profissionais.»* — 24-09-2026.

            Fica ao lado das Carteiras porque respondem a perguntas vizinhas e
            NÃO à mesma: as Carteiras somam por profissional — «a quem tenho de
            transferir» —, e isto segue um trabalho do princípio ao fim. Quem
            tem o extracto do banco aberto ao lado procura por cliente, não por
            profissional.
          */}
          {activeSection === "pagamentos" && (
            <section className="space-y-4 rounded-[28px] border border-slate-700/60 bg-slate-900/80 p-5 shadow-[0_8px_32px_rgba(0,0,0,0.28)]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-400">
                  Plataforma
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-white">Pagamentos</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Quem pagou, por onde, e se o profissional já recebeu — um trabalho por linha.
                  O que entra por MB WAY e Multibanco marca-se sozinho pelo euPago; o resto —
                  transferência, numerário, ou pago ao profissional em mão — regista-se aqui.
                </p>
              </div>
              <AdminPagamentosPanel novosRecebidos={novasAoAbrir.pagamentos ?? 0} />
            </section>
          )}

          {/*
            A AGENDA, entre as negociações e as carteiras.

            "Quero uma agenda para o admin acompanhar as datas e horários dos
            trabalhos, para saber se os trabalhos estão no horário ou não."

            As Negociações respondem «quem está à espera de quem»; esta responde
            QUANDO. São perguntas diferentes, feitas em alturas diferentes do
            dia, e por isso são dois ecrãs e não dois filtros do mesmo.
          */}
          {activeSection === "agenda" && <AdminAgendaPanel />}

          {activeSection === "negociacoes_clyon" && (
            <section className="space-y-3 rounded-[22px] border border-slate-700/60 bg-slate-900/80 p-3 shadow-[0_8px_32px_rgba(0,0,0,0.28)] sm:p-4">
              <p className="text-[11px] text-slate-500">
                Os orçamentos novos, os trabalhos de valor fixo e as negociações — as em que a
                CLYON responde pelo cliente e as que o cliente conduz pela ligação do email.
              </p>
              {/* O valor fixo é a outra metade da permissão da Mesa (20-10-2026). */}
              <AdminNegociacoesPanel
                mostrar="tudo"
                busca={pedidoSearchDebounced}
                onBusca={procurarJa}
                podeApagar={papel === "admin"}
                podeOferecerTrabalhoClyon={podeVer("trabalhos_clyon")}
                eAdministrador={papel === "admin"}
                linhaDoPrecisaDeSi={linhaDoPrecisaDeSi}
              />
            </section>
          )}

          {activeSection === "contactos" && (
            <section className="space-y-4 rounded-[28px] border border-slate-700/60 bg-slate-900/80 p-4 shadow-[0_8px_32px_rgba(0,0,0,0.28)] sm:p-5">
              {/* d85 fase 1 (22-11-2026): todos os contactos numa lista — o WhatsApp, os
                  formulários e o Suporte da app —, por quem espera há mais tempo. */}
              <AdminContactosPanel />
            </section>
          )}

          {activeSection === "whatsapp" && (
            <section className="space-y-3 rounded-[28px] border border-slate-700/60 bg-slate-900/80 p-3 shadow-[0_8px_32px_rgba(0,0,0,0.28)] sm:p-4">
              {/* d124 (25-11-2026): o título numa linha; o estado e as opções estão no cabeçalho do painel. */}
              <h2 className="px-1 text-lg font-semibold text-white">WhatsApp da plataforma</h2>
              <AdminWhatsAppPanel />
            </section>
          )}

          {activeSection === "equipa" && papel === "admin" && (
            <section className="rounded-[28px] border border-slate-700/60 bg-slate-900/80 p-4 shadow-[0_8px_32px_rgba(0,0,0,0.28)] sm:p-5">
              {/* d81, 21-11-2026: o título, o «?» com a explicação e o botão da conta
                  nova vivem no painel; a presença no backoffice e as agendas delas
                  (só do administrador, 31-10-2026) entram entre as contas ativas
                  e as desactivadas. */}
              <AdminAssistentesPanel presenca={<AdminPresencaPanel novasAoAbrir={novasAoAbrir.equipa ?? 0} />} />
            </section>
          )}

          {(activeSection === "site" || activeSection === "configs") && (
            <section className="space-y-4 rounded-[28px] border border-cyan-300/16 bg-[linear-gradient(180deg,rgba(9,25,40,0.94)_0%,rgba(11,30,47,0.92)_100%)] p-5 shadow-[0_20px_70px_rgba(3,10,18,0.22)]">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200">
                    Configurações
                  </p>
                  <h2 className="mt-2 text-[1.85rem] font-semibold text-white">
                    Valores, simulador, permissões e dados da empresa
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                    Faça a gestão dos parâmetros do portal organizados por separadores.
                  </p>
                </div>
                {/* A página /admin/imagens não abre a um assistente (o middleware
                    devolve-o ao painel dele); o mesmo gestor está no separador
                    «Imagens do site», logo abaixo — 03-10-2026. */}
                {papel === "admin" && (
                <Button
                  type="button"
                  onClick={() => router.push("/admin/imagens")}
                  className="h-11 rounded-2xl bg-cyan-400 px-5 text-slate-950 hover:bg-cyan-300"
                >
                  Abrir gestor de imagens
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                )}
              </div>

              {/*
                AS ROTINAS — 27-10-2026 (decisão d7). A última passagem de
                cada rotina da Vercel; vermelha quando falhou ou deixou de
                passar, e as vermelhas no selo das Configs. Só do
                administrador (a rota é `requireAdminGeral`).
              */}
              {papel === "admin" && (
                <div className="rounded-2xl border border-slate-700/60 bg-slate-950/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                    Rotinas
                  </p>
                  <p className="mt-1 mb-3 text-sm leading-6 text-slate-300">
                    O que corre sozinho no servidor — avisos, leituras, pagamentos, purga. A
                    vermelho, a que falhou ou deixou de passar.
                  </p>
                  <AdminRotinasPanel />
                </div>
              )}

              {/* A lista de parceiros nas mudanças — 10-11-2026 (fase 2). Ligada por omissão. */}
              <AdminListaDasMudancasPanel />

              {/* Os métodos de pagamento da adjudicação — 27-10-2026. */}
              <AdminMetodosDePagamentoPanel />

              {/* A conta da transferência bancária (≥ 700 € com IVA) — 02-11-2026. Só o administrador. */}
              {papel === "admin" && <AdminContaDaTransferenciaPanel />}

              {/* As contas onde entram as transferências registadas à mão — d66, 18-11-2026. */}
              <AdminContasDeDestinoPanel />

              {/* O link do programa de acesso antecipado da app — 11-11-2026. Só o administrador. */}
              {papel === "admin" && <AdminLinkDoProgramaDaAppPanel />}

              {/* SESSÕES ABERTAS NO BACKOFFICE — 27-10-2026 (d15). Só o
                  administrador: quem está dentro, de onde, e «Terminar esta
                  sessão». As rotas são `requireAdminGeral`. */}
              {papel === "admin" && (
              <div className="rounded-2xl border border-slate-700/60 bg-slate-950/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Sessões abertas no backoffice
                </p>
                <p className="mt-1 mb-3 text-sm leading-6 text-slate-300">
                  Quem tem o backoffice aberto, em quantos computadores e janelas, e de onde. Uma
                  janela sai da lista uns dois minutos depois de fechada.
                </p>
                <AdminSessoesPanel />
              </div>
              )}

              {/*
                A RETENÇÃO, em cima dos separadores.

                O registo permanente era escrito e nunca lido — três funções
                para o consultar, nenhuma chamada em lado nenhum. E era lá que
                a purga escrevia, todas as noites, o número de pedidos que
                apagaria. Ou seja: a única coisa que era preciso ver antes de a
                armar era a única que não se via.
              */}
              <div className="rounded-2xl border border-slate-700/60 bg-slate-950/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Retenção dos pedidos
                </p>
                <p className="mt-1 mb-3 text-sm leading-6 text-slate-300">
                  O que a purga automática apagaria — pedidos e fotografias. Nunca leva um pedido
                  que produziu trabalho: a carteira dos profissionais é calculada a partir dessas
                  linhas.
                </p>
                <AdminRetencaoPanel />
              </div>

              {/* O email «O trabalho já foi feito?» do modelo novo (d15): desligado por omissão, só o administrador. */}
              <InterruptorDoEmailDoFecho />

              {/* O carteiro do cliente (d197): cada rotina em desligado, ensaio ou ligado, com as contas do ensaio; só o administrador. */}
              <CarteiroNasConfigs />

              {/* A Vitória aos profissionais (d21): desligada por omissão, só o administrador; liga-se com o sim do dono. */}
              <InterruptorDaVitoriaAosProfissionais />

              {/* A validade dos orçamentos (d62): lembretes e fecho de «A aguardar cliente»; desligada por omissão, só o administrador. */}
              <InterruptorDaValidadeDosOrcamentos />

              {/* A app no aviso de propostas (d106, 24-11-2026, v3 da d107, secção 0): desligada por omissão, só o administrador. */}
              <InterruptorDaLinhaDaApp />

              {/* A reserva do valor único (d101, 24-11-2026): desligada por omissão, só o administrador; e o «Refazer as referências». */}
              <InterruptorDaReservaDoValorUnico />

              {/* O seguimento do cliente (d83): o «Falei com o cliente» da Mesa; ligado por omissão, desligar é a emergência. */}
              <InterruptorDoSeguimentoDoCliente />
              <InterruptorDoWhatsAppPelaMeta />

              {/* O envio automático aos parceiros (d87): os pedidos completos pela Vitória; ligado por omissão, desligar é a emergência. */}
              <InterruptorDoEnvioAutomatico />

              {/* O «Pedir o que falta» sozinho (d71, no ritmo da d88): os «Orçamentos novos» incompletos, 30 min depois; só o administrador, com o ensaio e os textos. */}
              <LembretesDoQueFalta />

              {/* As propostas ao cliente (d88): o orçamento sai sozinho pela Vitória; ligado por omissão, só o administrador, com o ensaio. */}
              <EnviarAsPropostas />

              {/* A mensagem gentil da Vitória a quem fica calado (d25 v2): desligada por omissão, só o administrador. */}
              <InterruptorDoSeguimentoDaVitoria />

              {/* A Vitória agente em ensaio (d85, fase 0): desligada por omissão, só o administrador; nunca envia, com o tecto diário e o termómetro. */}
              <InterruptorDaVitoriaAgente />

              {/*
                O LIVRO DE MOVIMENTOS — Fase 1 dos pagamentos.

                A carteira do profissional e hoje calculada a partir das
                negociacoes. Vai passar a ser a soma de linhas de um livro,
                porque uma soma derivada nao se reconcilia com o extracto do
                euPago e nao tem onde escrever um reembolso parcial.

                Fica aqui, ao lado da retencao, porque as duas sao a mesma
                especie de coisa: o sitio onde se ve o que vai acontecer ANTES
                de acontecer.
              */}
              {/* O LIVRO FICA COM O ADMINISTRADOR — 03-10-2026. Não é uma
                  configuração: é a passagem da carteira para um livro de
                  movimentos, que se escreve uma vez e não se reescreve. A rota
                  continua em `requireAdminGeral`. */}
              {papel === "admin" && (
              <div className="rounded-2xl border border-slate-700/60 bg-slate-950/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Livro da carteira
                </p>
                <p className="mt-1 mb-3 text-sm leading-6 text-slate-300">
                  A caminho de a CLYON segurar o dinheiro entre o cliente e o profissional. Aqui
                  compara-se a carteira de hoje com a que sai do livro de movimentos — e só se
                  avança quando derem exatamente o mesmo número.
                </p>
                <AdminLivroPanel />
              </div>
              )}

              {/*
                OS PAGAMENTOS SAÍRAM DAQUI — 24-09-2026.

                *«Estamos com problema para gerir os pagamentos.»* Estavam
                dentro de Configurações, ao lado do livro, com o argumento de
                que «são as duas metades da mesma coisa». E são — mas uma
                metade abre-se uma vez por mês para conferir, e a outra é
                trabalho de todos os dias: quem pagou, como, e se já pagámos ao
                profissional.

                Uma ferramenta de dinheiro a três cliques de distância, atrás
                de um separador que se chama «Configs», não se usa. Passou a
                secção própria, na Plataforma, ao lado das Carteiras.
              */}

              {/* Navegação por abas */}
              <div className="flex flex-wrap gap-2 rounded-[20px] border border-white/10 bg-white/[0.02] p-2">
                {(
                  [
                    /*
                     * TAXAS, E NÃO «VALORES DO SIMULADOR» — 16-09-2026.
                     *
                     * "Essa tela ainda trata de muitas coisas que já não fazem
                     * sentido para nós. Motor de preços já não é preciso
                     * configurá-lo aqui, podemos remover isso. Colaboradores e
                     * funções já não existe, nem sequer existe dados."
                     *
                     * O separador «Colaboradores e funções» era um botão sem
                     * ecrã por trás: não havia `settingsTab === "funcoes"` em
                     * lado nenhum. Quem entrava numa conta de backoffice já era
                     * gerido em **Assistentes**, noutro módulo e noutra tabela.
                     *
                     * Os valores do motor saíram da vista. Continuam na base e
                     * continuam a alimentar a sugestão que o profissional vê —
                     * ver a nota ao fundo deste separador — mas deixaram de
                     * ocupar o ecrã onde se tratam as decisões de negócio.
                     */
                    { id: "simulador", label: "Taxas", icon: Euro },
                    { id: "imagens", label: "Imagens do site", icon: ImagePlus },
                    { id: "seguranca", label: "Segurança", icon: ShieldCheck },
                    { id: "empresa", label: "Dados da empresa", icon: Building2 },
                  ] as const
                )
                  /*
                   * «Segurança» muda a palavra-passe da conta de ADMINISTRADOR
                   * (a rota é `requireAdminGeral`). A do assistente repõe-a o
                   * administrador, em Assistentes — 03-10-2026.
                   */
                  .filter((tab) => tab.id !== "seguranca" || papel === "admin")
                  .map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSettingsTab(tab.id)}
                    className={`flex items-center gap-2 rounded-[14px] px-4 py-2.5 text-sm font-semibold transition ${
                      settingsTab === tab.id
                        ? "bg-cyan-400 text-slate-950"
                        : "text-slate-300 hover:bg-white/[0.06]"
                    }`}
                  >
                    <tab.icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                ))}
              </div>

              {settingsTab === "simulador" && (
              <ActionCard
                title="Taxas"
                description="A comissão da CLYON sobre cada trabalho. As contas e as percentagens dos assistentes estão na secção Assistentes."
              >
                {/*
                  AS TAXAS DA PLATAFORMA — editáveis desde 15-09-2026, e
                  pensadas como o dono as pensa desde 29-09-2026.

                  "O pro propôs 350, para o cliente vai aparecer 367,5, para o
                  pro 327,08 — assim a CLYON mantém-se a ganhar os 11 %." Os
                  dois campos passaram a ser o acréscimo que o cliente vê e a
                  parte da CLYON NO QUE ELE PAGA. A taxa do profissional — a
                  que se guarda, ao lado da do cliente — sai das duas, e
                  mostra-se feita, com um trabalho de 350 € como exemplo.
                */}
                <div className="mb-4 rounded-[20px] border border-amber-400/20 bg-amber-500/[0.06] p-4">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Taxas da plataforma</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      A taxa da plataforma sobre cada trabalho. Uma taxa nova vale só para os
                      pedidos que chegarem aos profissionais a partir do momento em que a
                      guardar — cada negociação leva a sua gravada desde que nasce, e por isso
                      nada do que já foi prometido muda: nem uma carteira, nem o total de um
                      pedido fechado, nem uma proposta que o cliente já recebeu.
                    </p>
                  </div>

                  {taxas !== null && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-300" data-ultima-mudanca-de-taxa>
                      <span className="text-slate-500">Última mudança: </span>
                      {ultimaMudancaDeTaxa
                        ? fraseDaMudancaDeTaxa(ultimaMudancaDeTaxa)
                        : "nenhuma no registo permanente."}
                    </p>
                  )}

                  {taxas === null ? (
                    <p className="mt-3 text-xs text-slate-500">A ler as taxas…</p>
                  ) : (
                    <>
                      <div className="mt-3 flex flex-wrap items-end gap-4">
                        {(
                          [
                            {
                              chave: "cliente",
                              etiqueta: "Cliente",
                              ajuda: "já dentro do preço que ele vê",
                              valor: taxasRascunho.cliente,
                              mudar: (v: string) =>
                                setTaxasRascunho({
                                  cliente: v,
                                  profissional: profissionalDosCampos(v, quotaRascunho),
                                }),
                            },
                            {
                              chave: "quota",
                              etiqueta: "CLYON",
                              ajuda: "do que o cliente paga, sem IVA",
                              valor: quotaRascunho,
                              mudar: (v: string) => {
                                setQuotaRascunho(v);
                                setTaxasRascunho((t) => ({
                                  ...t,
                                  profissional: profissionalDosCampos(t.cliente, v),
                                }));
                              },
                            },
                          ] as const
                        ).map((campo) => (
                          <label key={campo.chave} className="block">
                            <span className="block text-[10px] uppercase tracking-[0.16em] text-slate-500">
                              {campo.etiqueta}
                            </span>
                            <span className="mt-1 flex items-center gap-1.5 rounded-[14px] border border-white/10 bg-slate-950/40 px-3 py-2">
                              <input
                                value={campo.valor}
                                // As taxas lêem-se nas Configs do assistente,
                                // mas mudam-se só no painel do administrador
                                // — 03-10-2026, «só ver».
                                readOnly={!papelMexeNoDinheiro(papel)}
                                onChange={(e) => {
                                  campo.mudar(e.target.value);
                                  setTaxasGuardadas("");
                                  setTaxasErro("");
                                }}
                                inputMode="decimal"
                                className="w-16 bg-transparent text-lg font-semibold text-white outline-none"
                                aria-label={`${campo.etiqueta}, ${campo.ajuda}, em por cento`}
                              />
                              <span className="text-lg font-semibold text-slate-400">%</span>
                            </span>
                            <span className="mt-1 block text-[10px] text-slate-500">{campo.ajuda}</span>
                          </label>
                        ))}

                        <div className="block">
                          <span className="block text-[10px] uppercase tracking-[0.16em] text-slate-500">
                            Profissional
                          </span>
                          <span className="mt-1 flex items-center gap-1.5 rounded-[14px] border border-dashed border-white/10 px-3 py-2">
                            <span className="w-16 text-lg font-semibold text-slate-300">
                              {taxasRascunho.profissional || "—"}
                            </span>
                            <span className="text-lg font-semibold text-slate-500">%</span>
                          </span>
                          <span className="mt-1 block text-[10px] text-slate-500">
                            descontada ao valor dele — sai das duas
                          </span>
                        </div>

                        {papelMexeNoDinheiro(papel) && (
                        <button
                          type="button"
                          onClick={() => void gravarTaxas()}
                          disabled={taxasAGravar || taxasRascunho.profissional === ""}
                          className="rounded-[14px] bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60"
                        >
                          {taxasAGravar ? "A guardar…" : "Guardar taxas"}
                        </button>
                        )}
                      </div>

                      {/*
                        O EXEMPLO, FEITO COM O QUE ESTÁ ESCRITO — antes de guardar.

                        Uma percentagem derivada de outras duas não se confere de
                        cabeça. Um trabalho de 350 € contado até ao cêntimo, com
                        as mesmas funções que contam a sério, confere-se: é o
                        exemplo do dono, e tem de dar 367,50 → 327,08 → 40,42.
                      */}
                      {(() => {
                        const c = dePontos(taxasRascunho.cliente);
                        const p = dePontos(taxasRascunho.profissional);
                        if (c == null || p == null) return null;
                        if (p < 0) {
                          return (
                            <p className="mt-3 text-xs text-red-300">
                              Com estes dois números a parte do profissional sai negativa: a CLYON
                              ficaria com menos do que o acréscimo que o cliente paga.
                            </p>
                          );
                        }
                        const t = { cliente: c, profissional: p };
                        /*
                          COM IVA INCLUÍDO DESDE 01-10-2026 — o cliente vê o
                          total com imposto, e a CLYON fica com a quota dela
                          sobre a base SEM IVA; os 23 % são do Estado. A conta
                          é a das funções de sempre, no modelo de hoje.
                        */
                        const preco = precoDoCliente(350, t, modeloDeHoje());
                        const doCliente = preco.aPagar;
                        const doProfissional = quantoOProfissionalRecebe(350, t);
                        const daClyon = Math.round((preco.semIva - doProfissional) * 100) / 100;
                        return (
                          <p className="mt-3 text-xs leading-relaxed text-slate-400">
                            Exemplo: o profissional propõe <strong className="text-white">350,00 €</strong> →
                            o cliente vê <strong className="text-white">{decimal(doCliente)} €</strong>
                            {preco.ivaIncluido ? " (IVA incluído)" : ""} →
                            o profissional recebe <strong className="text-white">{decimal(doProfissional)} €</strong> →
                            a CLYON fica com{" "}
                            <strong className="text-white">{decimal(daClyon)} €</strong>
                            {preco.ivaIncluido ? (
                              <>
                                {" "}e o IVA é <strong className="text-white">{decimal(preco.iva)} €</strong>.
                              </>
                            ) : (
                              "."
                            )}
                          </p>
                        );
                      })()}

                      {/*
                        O QUE ESTÁ GUARDADO, contado como o dono conta: sobre o
                        que o cliente paga. «11 % das duas pontas» somava duas
                        percentagens de bases diferentes.
                      */}
                      <p className="mt-2 text-xs text-slate-400">
                        Guardado: a CLYON fica com{" "}
                        <strong className="text-white">{emPontos(quotaDaClyon(taxas))} %</strong>{" "}
                        do que o cliente paga sem IVA — {emPontos(taxas.cliente)} % ao cliente,{" "}
                        {emPontos(taxas.profissional)} % ao profissional.
                        {(taxas.cliente !== taxas.origem.cliente ||
                          taxas.profissional !== taxas.origem.profissional) && (
                          <>
                            {" "}
                            Antes eram {emPontos(taxas.origem.cliente)} % e{" "}
                            {emPontos(taxas.origem.profissional)} %.
                          </>
                        )}
                      </p>

                      {taxasErro && <p className="mt-2 text-xs text-red-300">{taxasErro}</p>}
                      {taxasGuardadas && (
                        <p className="mt-2 text-xs text-emerald-300">{taxasGuardadas}</p>
                      )}
                    </>
                  )}
                </div>

              </ActionCard>
              )}

              {settingsTab === "imagens" && (
                <ActionCard
                  title="Imagens do site"
                  description="A galeria de trabalhos que aparece em clyon.pt/trabalhos. Carregue, substitua, ordene e oculte — tudo aqui."
                >
                  {/*
                    O GESTOR ABRE AQUI — 16-09-2026.

                    "Faça com que o gestor abra aqui mesmo e apague tudo aquilo
                    que já não serve, ex: carrossel já não existe."

                    Era uma página à parte: das Configs saía-se do backoffice,
                    trocava-se uma fotografia e voltava-se atrás. Duas viagens e
                    a perda do sítio onde se estava. É o MESMO componente, em
                    modo embutido — um segundo gestor era um segundo sítio para
                    corrigir cada erro.

                    Os cartões que resumiam o carrossel saíram com ele: o
                    `HeroBackground` da homepage são gradientes em CSS, e nada
                    no site desenha a secção `hero`.
                  */}
                  <ImageManagerClient embutido />
                </ActionCard>
              )}

              {/* Aba: Segurança */}
              {settingsTab === "seguranca" && papel === "admin" && (
                <ActionCard
                  title="Segurança da sua conta"
                  description={`Altere a palavra-passe da conta autenticada (${adminNome || "administrador"}). Para a sua proteção, será necessário iniciar sessão novamente.`}
                >
                  <div className="grid gap-4 md:grid-cols-3">
                    <Field label="Palavra-passe atual">
                      <div className="relative">
                        <input
                          type={mostrarSenhaAtualAdmin ? "text" : "password"}
                          value={senhaAtualAdmin}
                          onChange={(event) => setSenhaAtualAdmin(event.target.value)}
                          autoComplete="current-password"
                          placeholder="A sua palavra-passe atual"
                          className="h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 pr-12 text-white outline-none transition focus:border-cyan-300"
                        />
                        <button
                          type="button"
                          onClick={() => setMostrarSenhaAtualAdmin((value) => !value)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                          aria-label={mostrarSenhaAtualAdmin ? "Ocultar palavra-passe atual" : "Mostrar palavra-passe atual"}
                        >
                          {mostrarSenhaAtualAdmin ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </Field>
                    <Field label="Nova palavra-passe">
                      <div className="relative">
                        <input
                          type={mostrarNovaSenhaAdmin ? "text" : "password"}
                          value={novaSenhaAdmin}
                          onChange={(event) => setNovaSenhaAdmin(event.target.value)}
                          autoComplete="new-password"
                          placeholder="Mínimo 8 caracteres"
                          className="h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 pr-12 text-white outline-none transition focus:border-cyan-300"
                        />
                        <button
                          type="button"
                          onClick={() => setMostrarNovaSenhaAdmin((value) => !value)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                          aria-label={mostrarNovaSenhaAdmin ? "Ocultar nova palavra-passe" : "Mostrar nova palavra-passe"}
                        >
                          {mostrarNovaSenhaAdmin ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </Field>
                    <Field label="Confirmar nova palavra-passe">
                      <input
                        type="password"
                        value={confirmacaoSenhaAdmin}
                        onChange={(event) => setConfirmacaoSenhaAdmin(event.target.value)}
                        autoComplete="new-password"
                        placeholder="Repita a nova palavra-passe"
                        className="h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-white outline-none transition focus:border-cyan-300"
                      />
                    </Field>
                  </div>
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-400">
                      A nova palavra-passe deve conter pelo menos 8 caracteres, incluindo uma letra e um número.
                    </p>
                    <Button
                      type="button"
                      disabled={alterandoSenhaAdmin}
                      onClick={alterarMinhaSenha}
                      className="h-12 shrink-0 rounded-2xl bg-cyan-400 px-6 text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
                    >
                      {alterandoSenhaAdmin ? "A atualizar..." : "Atualizar palavra-passe"}
                    </Button>
                  </div>
                  <div className="mt-5 rounded-[16px] border border-white/10 bg-white/[0.02] px-4 py-4 text-sm text-slate-400">
                    <p className="font-semibold text-slate-300">Como este controlo protege a conta</p>
                    <ul className="mt-2 list-inside list-disc space-y-1">
                      <li>A palavra-passe atual é confirmada antes de qualquer alteração.</li>
                      <li>A alteração é aplicada apenas à conta de administrador autenticada.</li>
                      <li>A sessão é terminada após a confirmação, para que entre novamente com a nova palavra-passe.</li>
                    </ul>
                  </div>
                </ActionCard>
              )}

              {/* Aba: Dados da empresa */}
              {settingsTab === "empresa" && (
                <ActionCard
                  title="Dados da empresa"
                  description="Informações institucionais da CLYON utilizadas no portal e nos documentos gerados."
                >
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-[20px] border border-white/10 bg-white/[0.03] px-5 py-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Nome</p>
                      <p className="mt-1.5 text-lg font-semibold text-white">CLYON</p>
                    </div>
                    <div className="rounded-[20px] border border-white/10 bg-white/[0.03] px-5 py-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Setor</p>
                      <p className="mt-1.5 text-base text-white">Recolha de móveis e serviços de transporte</p>
                    </div>
                    <div className="rounded-[20px] border border-white/10 bg-white/[0.03] px-5 py-4">
                      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                        <Mail className="h-3.5 w-3.5" />
                        Email
                      </p>
                      <a href="mailto:geral@clyon.pt" className="mt-1.5 block text-base text-cyan-200 hover:text-cyan-100">
                        geral@clyon.pt
                      </a>
                    </div>
                    <div className="rounded-[20px] border border-white/10 bg-white/[0.03] px-5 py-4">
                      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                        <Phone className="h-3.5 w-3.5" />
                        Telefone
                      </p>
                      <a href={TEL_DA_CLYON} className="mt-1.5 block text-base text-cyan-200 hover:text-cyan-100">
                        {TELEFONE_DA_CLYON_LEGIVEL}
                      </a>
                    </div>
                    <div className="rounded-[20px] border border-white/10 bg-white/[0.03] px-5 py-4">
                      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </p>
                      <a
                        href={WHATSAPP_DA_CLYON}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1.5 block text-base text-cyan-200 hover:text-cyan-100"
                      >
                        {TELEFONE_DA_CLYON_LEGIVEL}
                      </a>
                    </div>
                    <div className="rounded-[20px] border border-white/10 bg-white/[0.03] px-5 py-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Portal</p>
                      <p className="mt-1.5 text-base text-white">clyon.pt</p>
                    </div>
                  </div>
                  <div className="rounded-[16px] border border-cyan-300/20 bg-cyan-400/[0.06] px-4 py-3 text-sm text-cyan-100">
                    Para alterar os dados da empresa (nome legal, NIF, morada), contacte o administrador do sistema ou atualize diretamente no código-fonte.
                  </div>
                </ActionCard>
              )}
            </section>
          )}
          {/*
            «EM TODO O BACKOFFICE» — d79 (20-11-2026): por baixo da secção, o que
            a barra do topo encontra no resto do backoffice. Nos Leads não (dono).
          */}
          {activeSection !== "leads" && <EmTodoOBackoffice seccao={activeSection} />}
          </>
          )}
        </main>
          </ProcuraGlobalContext.Provider>
      </div>

      {/* Drawer lateral: detalhes do lead */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Fechar detalhes do lead"
            onClick={() => setSelectedLead(null)}
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
          />
          <aside className="relative flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-cyan-300/20 bg-[linear-gradient(180deg,rgba(9,27,43,0.99)_0%,rgba(7,20,33,0.99)_100%)] shadow-[-30px_0_80px_rgba(3,10,18,0.5)]">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-white/10 bg-[rgba(9,27,43,0.96)] px-6 py-5 backdrop-blur">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200">Lead #{selectedLead.id}</p>
                <h3 className="mt-1 text-xl font-semibold text-white">{selectedLead.nome}</h3>
                <p className="mt-0.5 text-sm text-slate-400">
                  {new Date(selectedLead.createdAt).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "long", year: "numeric" })}
                  {" às "}
                  {new Date(selectedLead.createdAt).toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLead(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 px-6 py-5">
              {/* Contacto */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Contacto</p>
                <div className="grid gap-2 rounded-[16px] border border-white/10 bg-white/[0.03] p-4">
                  {[
                    { label: "Telefone", value: selectedLead.telefone, href: `tel:${selectedLead.telefone}` },
                    { label: "Email", value: selectedLead.email, href: `mailto:${selectedLead.email}` },
                    { label: "Localidade", value: selectedLead.localidade },
                    { label: "Serviço", value: selectedLead.tipoServico },
                    { label: "Preferência", value: selectedLead.preferenciaContacto },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-400">{item.label}</span>
                      {item.href ? (
                        <a href={item.href} className="text-sm font-medium text-cyan-200 hover:text-cyan-100">{item.value}</a>
                      ) : (
                        <span className="text-sm font-medium text-white">{item.value}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Mensagem */}
              {selectedLead.mensagem && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Mensagem</p>
                  <div className="rounded-[16px] border border-white/10 bg-white/[0.03] p-4 text-sm leading-6 text-slate-200">
                    {selectedLead.mensagem}
                  </div>
                </div>
              )}

              {/* Origem / UTM */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Origem</p>
                <div className="grid gap-2 rounded-[16px] border border-white/10 bg-white/[0.03] p-4">
                  {[
                    { label: "Página", value: selectedLead.pagePath },
                    { label: "UTM Source", value: selectedLead.utmSource },
                    { label: "UTM Medium", value: selectedLead.utmMedium },
                    { label: "UTM Campaign", value: selectedLead.utmCampaign },
                    { label: "GCLID", value: selectedLead.gclid },
                  ].filter((item) => item.value).map((item) => (
                    <div key={item.label} className="flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-400">{item.label}</span>
                      <span className="max-w-[220px] truncate text-sm text-slate-200">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Estado */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Estado</p>
                <select
                  value={selectedLead.status}
                  onChange={(e) => atualizarStatusLead(selectedLead.id, e.target.value as Lead["status"], leadNotas)}
                  className="h-11 w-full rounded-[14px] border border-cyan-300/20 bg-[#0d1f35] px-3 text-sm text-white outline-none focus:border-cyan-400 [color-scheme:dark]"
                  disabled={savingLeadStatus}
                >
                  <option value="novo">Novo</option>
                  <option value="contactado">Contactado</option>
                  <option value="orcamento_enviado">Orçamento enviado</option>
                  <option value="fechado">Fechado</option>
                  <option value="perdido">Perdido</option>
                </select>
              </div>

              {/* Notas internas */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Notas internas</p>
                <textarea
                  value={leadNotas}
                  onChange={(e) => setLeadNotas(e.target.value)}
                  rows={3}
                  placeholder="Notas visíveis apenas para administradores..."
                  className="w-full rounded-[14px] border border-white/10 bg-white/[0.04] p-3 text-sm text-white outline-none focus:border-cyan-300 resize-none"
                />
                <Button
                  type="button"
                  onClick={() => atualizarStatusLead(selectedLead.id, selectedLead.status, leadNotas)}
                  disabled={savingLeadStatus}
                  className="h-10 w-full rounded-2xl bg-cyan-400 text-slate-950 hover:bg-cyan-300"
                >
                  {savingLeadStatus ? "A guardar..." : "Guardar notas"}
                </Button>
              </div>
            </div>

            {/* Botões de ação */}
            <div className="sticky bottom-0 border-t border-white/10 bg-[rgba(9,27,43,0.96)] p-4">
              <div className="grid grid-cols-3 gap-2">
                <a
                  href={`https://wa.me/${whatsappDoLead(selectedLead.telefone)}`}
                  target="_blank" rel="noreferrer"
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-300/20 bg-emerald-400/[0.1] py-2.5 text-sm font-semibold text-emerald-200 hover:bg-emerald-400/[0.2]"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </a>
                <a
                  href={`tel:${selectedLead.telefone}`}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-cyan-300/20 bg-cyan-400/[0.1] py-2.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-400/[0.2]"
                >
                  <Phone className="h-4 w-4" />
                  Ligar
                </a>
                <a
                  href={`mailto:${selectedLead.email}`}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.06] py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/[0.12]"
                >
                  <Mail className="h-4 w-4" />
                  Email
                </a>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => atualizarStatusLead(selectedLead.id, "fechado", leadNotas)}
                  disabled={savingLeadStatus}
                  className="rounded-2xl border border-emerald-300/20 bg-emerald-400/[0.08] py-2.5 text-sm font-semibold text-emerald-100 hover:bg-emerald-400/[0.16] disabled:opacity-50"
                >
                  <CheckCircle2 className="mr-1.5 inline h-3.5 w-3.5" />
                  Fechado
                </button>
                <button
                  type="button"
                  onClick={() => atualizarStatusLead(selectedLead.id, "perdido", leadNotas)}
                  disabled={savingLeadStatus}
                  className="rounded-2xl border border-rose-300/20 bg-rose-400/[0.08] py-2.5 text-sm font-semibold text-rose-100 hover:bg-rose-400/[0.16] disabled:opacity-50"
                >
                  <X className="mr-1.5 inline h-3.5 w-3.5" />
                  Perdido
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

    </div>
  );
}

function SummaryStat({
  icon: Icon,
  label,
  value,
  helper,
  tone = "slate",
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  helper: string;
  tone?: "slate" | "cyan" | "emerald" | "amber";
}) {
  const toneClass = {
    slate: "border-white/10 text-cyan-100",
    cyan: "border-cyan-300/25 text-cyan-100",
    emerald: "border-emerald-300/25 text-emerald-100",
    amber: "border-amber-300/25 text-amber-100",
  }[tone];

  return (
    <Card className={`rounded-[20px] border bg-[linear-gradient(180deg,rgba(12,34,52,0.96)_0%,rgba(9,27,43,0.94)_100%)] text-white shadow-[0_16px_50px_rgba(15,23,42,0.22)] ${toneClass}`}>
      <CardContent className="p-4">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em]">{label}</p>
        </div>
        <p className="mt-3 text-2xl font-semibold text-white">{value}</p>
        <p className="mt-1 text-xs text-slate-400">{helper}</p>
      </CardContent>
    </Card>
  );
}



function QuickAction({
  icon: Icon,
  label,
  onClick,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 rounded-[16px] border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition hover:border-cyan-400/40 hover:bg-white/[0.06]"
    >
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-cyan-200" />
        <span className="text-sm font-semibold text-white">{label}</span>
      </div>
      <ArrowRight className="h-4 w-4 text-cyan-100" />
    </button>
  );
}

function ActionCard({
  title,
  description,
  children,
  compact = false,
  headerExtra,
}: {
  title: string;
  description: string;
  children: ReactNode;
  compact?: boolean;
  headerExtra?: ReactNode;
}) {
  return (
    <Card className="rounded-[26px] border-cyan-300/14 bg-[linear-gradient(180deg,rgba(12,34,52,0.96)_0%,rgba(9,27,43,0.94)_100%)] text-white shadow-[0_18px_60px_rgba(15,23,42,0.2)]">
      <CardHeader className={compact ? "pb-3" : "pb-4"}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-[1.35rem] text-white">{title}</CardTitle>
            <CardDescription className="text-slate-300">{description}</CardDescription>
          </div>
          {headerExtra && <div className="shrink-0">{headerExtra}</div>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

function StatSurface({
  icon: Icon,
  title,
  body,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-[22px] border border-cyan-300/14 bg-white/[0.04] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-400 text-slate-950">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-white">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-200">{body}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-[13px] font-medium text-slate-200">{label}</span>
      {children}
    </label>
  );
}


