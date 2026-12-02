"use client";

import { useProcuraDoBackoffice } from "@/components/admin/NoutrosSitios";
import { combinaComOsCampos } from "@/lib/procurar-pedido";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAutoRefresh } from "@/components/admin/useAutoRefresh";
import {
  BadgeCheck,
  Check,
  CircleCheck,
  ChevronDown,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Send,
  ShieldAlert,
  Truck,
  X,
  MessageCircle,
} from "lucide-react";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import VisorDeFotos from "@/components/VisorDeFotos";
import ConfirmacoesDoVerificado from "@/components/admin/ConfirmacoesDoVerificado";
import TarifaDasMudancasNaFicha from "@/components/admin/TarifaDasMudancasNaFicha";
import FichaDoGoogleNaFicha from "@/components/admin/FichaDoGoogleNaFicha";
import { Miniatura } from "@/components/Anexo";
import MoradaDaBase, { type BaseEscolhida } from "@/app/profissionais/painel/MoradaDaBase";
import { CATEGORIAS_DOS_PROFISSIONAIS, nomeDaCategoria, normalizarCategorias } from "@/lib/service-categories";
import { porqueNaoRecebeu, regraDoEnvio } from "@/lib/regra-do-envio";
import { AJUDA_DO_RAIO, RAIO_MAXIMO_KM, RAIO_MINIMO_KM, RAIO_POR_OMISSAO_KM } from "@/lib/inscricao-profissional";
import { ESTADOS_DO_PROFISSIONAL, type EstadoDoProfissional } from "@/lib/edicao-profissional";
import {
  HORAS_DO_LINK_DE_REPOR,
  etiquetaDoVeiculo,
} from "@/lib/convite-profissional";
import EscolhaDasViaturas from "@/components/EscolhaDasViaturas";
import { nomesDasViaturas, textoDasViaturas, viaturasDeclaradas, viaturasGravadas, type ChaveDoParceiro } from "@/lib/viaturas";
import TelefoneComWhatsApp from "@/components/admin/TelefoneComWhatsApp";
import {
  EXEMPLO_DO_CODIGO_APA,
  EXEMPLO_DO_DESTINO_DOS_RESIDUOS,
  LISTA_DO_ADMINISTRADOR_DA_GUIA,
  MAXIMO_DO_DESTINO_DOS_RESIDUOS,
  NOTA_DA_LISTA_DO_ADMINISTRADOR,
  ROTULO_DO_DESTINO_DOS_RESIDUOS,
  avisoDoCodigoApa,
} from "@/lib/guia-de-residuos";
import { tempoEmPalavras } from "@/lib/tempo-de-resposta";
import { NOMES_DOS_DADOS, type DadoParaReceber } from "@/lib/dados-para-receber";
import {
  SO_O_ADMINISTRADOR_VERIFICA_A_GUIA,
  confirmacoesEmFalta,
  porVerificar,
  porqueNaoPodeAprovar,
} from "@/lib/parceiro-verificado";
import { linhaDoParceiroForaDaZona, type ParceiroForaDaZona } from "@/lib/parceiro-fora-da-zona";
import {
  estaPorAprovar,
  fraseDoVisto,
  vistoDoPerfil,
  type VistoDoPerfil,
} from "@/lib/perfil-do-parceiro-completo";
import { ORDEM_DOS_GRUPOS, type GrupoDeUso, type LinhaDeUso } from "@/lib/app-e-site-dos-parceiros";
import { podeAvisarAgora, rotuloDoAvisado, textoDoAvisoDaAppPro } from "@/lib/aviso-da-app-pro";
import { TESTADORES_DA_PLAY } from "@/lib/quem-conta-para-os-12";
import { dataEHoraEmLisboa, instanteDaBase } from "@/lib/hora-de-lisboa";
import QuemContaParaOs12 from "@/components/admin/QuemContaParaOs12";

type Actividade = { recebidos: number; comProposta: number; fechados: number };
/** «Responde em» (28-10-2026, d5): medianas dos últimos 30 dias, em minutos. Ver `tempo-de-resposta.ts`. */
type RespondeEm = { minutosAtePropor: number | null; minutosAteAbrir: number | null; pedidos: number };

type Profissional = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  nif: string | null;
  city: string | null;
  categorias: string | null;
  raioKm: number | null;
  emiteFatura: number;
  regimeIva: string;
  emiteGuiaTransporte: number;
  numeroTransportador: string | null;
  /** A guia (d5, 12-11-2026): o destino do entulho e SE há prova (o endereço não vem). */
  destinoDosResiduos?: string | null;
  provaDaGuiaNome?: string | null;
  provaDaGuiaEm?: string | null;
  guiaVerificadaEm: string | null;
  guiaVerificadaPor: string | null;
  // As três confirmações do «verificado» (01-11-2026).
  nifConfirmadoEm?: string | null;
  nifConfirmadoPor?: string | null;
  identidadeConfirmadaEm?: string | null;
  identidadeConfirmadaPor?: string | null;
  contactoConfirmadoEm?: string | null;
  contactoConfirmadoPor?: string | null;
  /** Quem aprovou, e quando (04-11-2026, d10.2). Vazio nos aprovados de antes. */
  aprovadoEm?: string | null;
  aprovadoPor?: string | null;
  estado: string;
  isActive: number;
  baseLat: string | null;
  baseLng: string | null;
  /** d15 (27-11-2026): a base fica acima do limite da zona (o das Configs). Nulo se não. */
  foraDaZona?: ParceiroForaDaZona | null;
  createdAt: string;
  moradaFiscal: string | null;
  codigoPostalFiscal: string | null;
  localidadeFiscal: string | null;
  tipoVeiculo: string | null;
  /** As viaturas da lista única (d36), em texto; null enquanto não declarou. */
  viaturas?: string | null;
  /** Quem responde pela empresa (22-10-2026). */
  responsavel?: string | null;
  /** As fotografias da viatura, por ordem; lidas pela rota como o perfil as lê. */
  fotosViatura?: string[];
  /** Encurtado pela rota (`PT50 ···· 1234`); vazio quando não há. */
  iban: string;
  ibanTitular: string | null;
  mbway: string | null;
  temPalavraPasse: boolean;
  /** Marcada pelo administrador: os trabalhos excluem-se sem restrição (01-10-2026). */
  contaDeTeste?: boolean;
  /** «App: sim, aberta a … · versão» ou «sem app» (27-10-2026). */
  app?: string;
  temApp?: boolean;
  actividade: Actividade;
  respondeEm?: RespondeEm | null;
  /** d19 (13-11-2026): quantos dos quatro tem (IBAN, titular, MB WAY, regime confirmado). */
  dadosParaReceber?: { tem: number; de: number; falta: DadoParaReceber[] };
};

/** Conta para o total «n/N completos»: aprovado e não de teste (d19). */
function contaParaOsDados(p: Profissional): boolean {
  return p.estado === "aprovado" && !p.contaDeTeste;
}

function dadosCompletos(p: Profissional): boolean {
  return p.dadosParaReceber != null && p.dadosParaReceber.falta.length === 0;
}

/** O que a rota responde a uma acção — o editor precisa de o ler. */
type Resposta = { ok: true; dados: Record<string, unknown> } | { ok: false; erro: string };

// A lista única: os quatro grupos (29-10-2026) — a mesma do painel, da inscrição e da app Pro.
const CATEGORIAS = CATEGORIAS_DOS_PROFISSIONAIS;

const ESTADO_CLS: Record<string, string> = {
  pendente: "bg-amber-500/15 text-amber-300",
  aprovado: "bg-emerald-500/15 text-emerald-300",
  rejeitado: "bg-slate-700 text-slate-300",
  suspenso: "bg-red-500/15 text-red-300",
};

function lista(json: string | null): string[] {
  if (!json) return [];
  try {
    const l = JSON.parse(json);
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
}

function etiqueta(id: string): string {
  return nomeDaCategoria(id);
}

/** As categorias gravadas, já em grupos (um serviço antigo conta pelo seu grupo). */
function categoriasDe(json: string | null): string[] {
  return normalizarCategorias(lista(json));
}

/*
 * O QUE ERAM OS SEPARADORES «APP E SITE» E «GMAILS DO TESTE» — d172
 * (30-11-2026). As mesmas rotas (`/api/admin/profissionais/app-e-site`, d171,
 * e `/gmails-do-teste`), agora lidas aqui: o rótulo app/site/nenhum vai em
 * cada linha (só os aprovados têm rótulo — é a regra da d171), o Gmail do
 * teste no perfil aberto, e o «Copiar os N sem app» no topo.
 */
type AvisoDoUso = { temWhatsApp: boolean; avisadoEm: string | null; naoGmail: boolean };
type LinhaDoUso = LinhaDeUso & { aviso: AvisoDoUso | null };
type UsoDosParceiros = { grupos: Record<GrupoDeUso, LinhaDoUso[]>; totais: Record<GrupoDeUso, number> };
type GmailDoTeste = { providerId: number; nome: string; gmail: string; escritoEm: string | null; temApp: boolean };

const ROTULO_DO_USO: Record<GrupoDeUso, { texto: string; cor: string }> = {
  app: { texto: "app", cor: "text-emerald-300" },
  site: { texto: "site", cor: "text-sky-300" },
  nenhum: { texto: "nenhum", cor: "text-slate-500" },
};

/** O visto da linha (d172): verde completo, amarelo incompleto, vermelho ainda não começou. */
const COR_DO_VISTO: Record<VistoDoPerfil, string> = {
  completo: "text-emerald-400",
  incompleto: "text-amber-400",
  nao_comecou: "text-red-400",
};

/** O estado, discreto, no fim da linha. */
const COR_DO_ESTADO: Record<string, string> = {
  pendente: "text-amber-300",
  aprovado: "text-slate-400",
  rejeitado: "text-slate-500",
  suspenso: "text-red-300",
};

function quandoEmLisboa(iso: string | null): string {
  const d = instanteDaBase(iso);
  return d ? dataEHoraEmLisboa(d) : "—";
}

/** O texto do aviso da app (d134) a quem só usa o site. */
function textoDoAvisoDoUso(l: LinhaDoUso): string {
  return textoDoAvisoDaAppPro({
    nome: l.nome,
    estado: "nunca",
    inscritoEm: l.inscritoEm,
    abertaEm: null,
    naoGmail: l.aviso?.naoGmail === true,
  });
}

export default function AdminProfissionaisPanel({
  onTotal,
}: {
  /** Quantos inscritos há — para o número no separador. */
  onTotal?: (n: number) => void;
} = {}) {
  const { token, ready, papel, user } = useAdminAuth();
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const totalDeInscritos = profissionais.length;
  useEffect(() => {
    onTotal?.(totalDeInscritos);
  }, [totalDeInscritos, onTotal]);
  const [aCarregar, setACarregar] = useState(true);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  /** O link de criar palavra-passe, quando o email não saiu. */
  const [linkDaSenha, setLinkDaSenha] = useState("");
  /*
   * OS FILTROS — d172 (30-11-2026). «Por aprovar» é só quem está pendente e
   * já preencheu tudo (`estaPorAprovar`); o «Guia por verificar» saiu (a guia
   * continua em destaque dentro do perfil de quem a declarou).
   */
  const [filtro, setFiltro] = useState<
    "todos" | "por_aprovar" | Extract<EstadoDoProfissional, "aprovado" | "rejeitado"> | "sem_confirmacoes" | "dados_para_receber"
  >("todos");
  // A procura é a da barra do topo (d79, 20-11-2026).
  const { termo: busca } = useProcuraDoBackoffice();
  const [aEditar, setAEditar] = useState<number | null>(null);
  const [verSuspensos, setVerSuspensos] = useState(false);
  /** A linha aberta (uma de cada vez). */
  const [aberto, setAberto] = useState<number | null>(null);
  const [uso, setUso] = useState<UsoDosParceiros | null>(null);
  const [gmails, setGmails] = useState<GmailDoTeste[]>([]);
  const [gmailsCopiados, setGmailsCopiados] = useState(false);
  /** «Teste da Play: X de 12 contam» — só o administrador; o quadro abre ao clicar. */
  const [usamAApp, setUsamAApp] = useState<number | null>(null);
  const [verQuem, setVerQuem] = useState(false);
  // O aviso da app (d134) a quem só usa o site: a pré-visualização, e só sai com «Enviar».
  const [previa, setPrevia] = useState<{ linha: LinhaDoUso; texto: string } | null>(null);
  const [aEnviar, setAEnviar] = useState(false);
  const [erroDoAviso, setErroDoAviso] = useState("");

  const carregar = useCallback(async (silencioso = false) => {
    if (!token) return;
    if (!silencioso) setACarregar(true);
    const cabecalhos = { Authorization: `Bearer ${token}` };
    // O rótulo app/site e os Gmails: se falharem, a lista sai na mesma, sem eles.
    const extras = Promise.all([
      fetch("/api/admin/profissionais/app-e-site", { headers: cabecalhos, cache: "no-store" })
        .then(async (r) => (r.ok ? ((await r.json()) as UsoDosParceiros) : null))
        .catch(() => null),
      fetch("/api/admin/profissionais/gmails-do-teste", { headers: cabecalhos, cache: "no-store" })
        .then(async (r) => (r.ok ? (((await r.json()) as { gmails?: GmailDoTeste[] }).gmails ?? null) : null))
        .catch(() => null),
    ]);
    try {
      const res = await fetch("/api/admin/profissionais", { headers: cabecalhos });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Erro ao carregar.");
        return;
      }
      setProfissionais(dados.profissionais ?? []);
      setErro("");
    } catch {
      setErro("Erro de rede.");
    } finally {
      const [u, g] = await extras;
      if (u?.grupos) setUso(u);
      if (g) setGmails(g);
      setACarregar(false);
    }
  }, [token]);

  useEffect(() => {
    if (ready && token) carregar();
  }, [ready, token, carregar]);

  const eAdministrador = papel === "admin";
  useEffect(() => {
    if (!ready || !token || !eAdministrador) return;
    void fetch("/api/admin/quem-conta-para-os-12?app=pro", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then(async (r) => (r.ok ? ((await r.json()) as { totais?: { usa?: number } }) : null))
      .then((d) => setUsamAApp(typeof d?.totais?.usa === "number" ? d.totais.usa : null))
      .catch(() => setUsamAApp(null));
  }, [ready, token, eAdministrador]);

  /** Cada parceiro aprovado pelo seu uso (d171), por id. */
  const usoPorId = useMemo(() => {
    const m = new Map<number, LinhaDoUso>();
    if (uso) for (const g of ORDEM_DOS_GRUPOS) for (const l of uso.grupos[g] ?? []) m.set(Number(l.id), l);
    return m;
  }, [uso]);
  const gmailPorId = useMemo(() => new Map(gmails.map((g) => [Number(g.providerId), g])), [gmails]);
  const gmailsSemApp = gmails.filter((g) => !g.temApp);

  function copiarGmails() {
    const texto = gmailsSemApp.map((g) => g.gmail).join(", ");
    if (!texto) return;
    void navigator.clipboard?.writeText(texto);
    setGmailsCopiados(true);
    window.setTimeout(() => setGmailsCopiados(false), 2000);
  }

  /** UM aviso pelo WhatsApp da plataforma (a rota do d134). Só o «Enviar» o chama. */
  async function enviarAviso() {
    if (!previa || !token) return;
    setAEnviar(true);
    try {
      const res = await fetch("/api/admin/quem-conta-para-os-12/avisar", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ providerId: previa.linha.id, texto: previa.texto }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string; avisadoEm?: string | null };
      if (d.avisadoEm) {
        const avisadoEm = d.avisadoEm;
        setUso((q) =>
          q
            ? {
                ...q,
                grupos: {
                  ...q.grupos,
                  site: q.grupos.site.map((l) =>
                    l.id === previa.linha.id && l.aviso ? { ...l, aviso: { ...l.aviso, avisadoEm } } : l,
                  ),
                },
              }
            : q,
        );
      }
      if (!res.ok) {
        setErroDoAviso(d.error ?? "O aviso não saiu.");
        return;
      }
      setErroDoAviso("");
      setAviso(`Aviso enviado pelo WhatsApp a ${previa.linha.nome}.`);
      setPrevia(null);
    } catch {
      setErroDoAviso("O aviso não saiu.");
    } finally {
      setAEnviar(false);
    }
  }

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
  useAutoRefresh(() => carregar(true), { enabled: ready && Boolean(token) });

  async function actuar(id: number, corpo: Record<string, unknown>): Promise<Resposta> {
    if (!token) return { ok: false, erro: "Sem sessão." };
    setOcupado(id);
    setErro("");
    setAviso("");
    try {
      const res = await fetch(`/api/admin/profissionais/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(corpo),
      });
      const dados = await res.json();
      if (!res.ok) {
        const mensagem = dados.error ?? "Não foi possível atualizar.";
        setErro(mensagem);
        return { ok: false, erro: mensagem };
      }
      /*
       * O EMAIL PODE NÃO SAIR, E ISSO NÃO PODE PASSAR EM SILÊNCIO.
       *
       * Aprovar gera o link para o profissional criar a palavra-passe e
       * manda-o por email. Se o email falhar, ele fica aprovado, sem senha, e
       * sem forma nenhuma de criar uma — só guardamos o hash do token, por
       * isso o link em claro deixa de existir depois desta resposta.
       *
       * O painel dizia "aprovado" à mesma e ninguém dava por nada. Agora, se
       * não sair, o link aparece aqui para ser copiado e mandado à mão.
       */
      if (dados.linkDaSenha) {
        setLinkDaSenha(dados.linkDaSenha);
      } else if (dados.conviteEnviado) {
        setAviso("Aprovado. O convite para criar a palavra-passe seguiu por email.");
      } else if (dados.conviteEnviado === false) {
        // O link em claro só vai para o administrador (é a chave da conta).
        // Ao assistente diz-se o que falhou e a quem pedir.
        setAviso(
          "Aprovado, mas o email com a ligação para criar a palavra-passe não saiu. Peça ao administrador para voltar a aprovar — é ele quem recebe a ligação para enviar à mão.",
        );
      }
      if (dados.avisoDeDistribuicao) {
        setAviso(
          "Alteração feita. Afecta quem recebe os pedidos NOVOS — os que já foram distribuídos não mudam.",
        );
      }
      /*
       * O link de repor responde no próprio editor, ao lado do botão, e o
       * editor fica aberto, para não perder o que lá estivesse por gravar.
       * Também não recarrega a lista: não mudou nada nela, e o `carregar()`
       * põe o painel inteiro em «a carregar» — o editor desmontava-se e a
       * frase «Enviado para…» desaparecia antes de se ler.
       */
      if (corpo.reporPalavraPasse === true) return { ok: true, dados };
      setAEditar(null);
      await carregar();
      return { ok: true, dados };
    } catch {
      setErro("Erro de rede.");
      return { ok: false, erro: "Erro de rede." };
    } finally {
      setOcupado(null);
    }
  }

  /**
   * Apagar a conta, com a palavra escrita à mão.
   *
   * A rota devolve 409 quando há pendências — dinheiro por levantar, uma
   * transferência por processar, um trabalho contratado por confirmar. Isso
   * não é avaria: é a resposta certa, e o motivo tem de chegar ao ecrã inteiro
   * para se saber o que resolver antes de tentar de novo.
   */
  async function apagar(id: number) {
    if (!token) return;
    setOcupado(id);
    setErro("");
    setAviso("");
    try {
      const res = await fetch(`/api/admin/profissionais/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ confirmacao: "APAGAR" }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível apagar a conta.");
        return;
      }
      setAviso(
        dados.modo === "removido"
          ? `Conta de ${dados.nome} apagada. Não tinha histórico — saiu por inteiro.`
          : `Conta de ${dados.nome} apagada. ${dados.negociacoes} negociação(ões) antigas ficam sem nome, para o histórico dos clientes não partir.`,
      );
      setAEditar(null);
      await carregar();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }

  const contagens = useMemo(() => {
    const c: Record<string, number> = {
      todos: profissionais.length,
      por_aprovar: 0,
      sem_confirmacoes: 0,
      dados_para_receber: 0,
      dados_completos: 0,
      dados_de: 0,
    };
    for (const e of ESTADOS_DO_PROFISSIONAL) c[e] = 0;
    for (const p of profissionais) {
      c[p.estado] = (c[p.estado] ?? 0) + 1;
      // Pendente e já preencheu tudo o que é dele (d172).
      if (estaPorAprovar(p)) c.por_aprovar += 1;
      // Aprovados sem as três confirmações (04-11-2026, d10.2).
      if (porVerificar(p as unknown as Record<string, unknown>)) c.sem_confirmacoes += 1;
      // Dados para receber (d19): o filtro mostra os aprovados a quem falta algum.
      if (contaParaOsDados(p)) {
        c.dados_de += 1;
        if (dadosCompletos(p)) c.dados_completos += 1;
        else c.dados_para_receber += 1;
      }
    }
    return c;
  }, [profissionais]);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return profissionais.filter((p) => {
      if (filtro === "por_aprovar") {
        if (!estaPorAprovar(p)) return false;
      } else if (filtro === "sem_confirmacoes") {
        if (!porVerificar(p as unknown as Record<string, unknown>)) return false;
      } else if (filtro === "dados_para_receber") {
        if (!contaParaOsDados(p) || dadosCompletos(p)) return false;
      } else if (filtro !== "todos" && p.estado !== filtro) {
        return false;
      }
      if (!termo) return true;
      // A regra das listas (d79): também pelo telefone (com ou sem +351) e pelo NIF.
      return combinaComOsCampos({ textos: [p.name, p.email, p.city, ...lista(p.categorias)], digitos: [p.phone, p.nif] }, busca);
    });
  }, [profissionais, filtro, busca]);

  /*
   * AS CONTAS SUSPENSAS À PARTE, ATRÁS DE UM BOTÃO — 01-10-2026.
   *
   * *«Separe contas suspensas das demais e coloque dentro de um botão.»*
   *
   * Vinham misturadas com as activas, com o mesmo tamanho de cartão, e quem
   * procurava um profissional a trabalhar tinha de saltar por cima delas. Não
   * recebem pedidos; ficam no fim, fechadas, e o botão diz quantas são.
   */
  const activos = visiveis.filter((p) => p.estado !== "suspenso");
  const suspensos = visiveis.filter((p) => p.estado === "suspenso");

  if (!ready || aCarregar) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      </div>
    );
  }

  const FILTROS: Array<{ id: typeof filtro; nome: string }> = [
    { id: "todos", nome: "Todos" },
    // Só quem está pendente e já preencheu tudo (d172) — quem não preencheu não aparece aqui.
    { id: "por_aprovar", nome: "Por aprovar" },
    { id: "aprovado", nome: "Aprovados" },
    // Aprovados sem as três confirmações: continuam aprovados, «por verificar» (04-11-2026, d10.2).
    { id: "sem_confirmacoes", nome: "Aprovados por verificar" },
    // Aprovados a quem falta o IBAN, o titular, o MB WAY ou o regime confirmado (d19, 13-11-2026).
    { id: "dados_para_receber", nome: "Dados para receber" },
    { id: "rejeitado", nome: "Rejeitados" },
  ];

  const agora = new Date();

  /** O que era o separador «App e site» e o Gmail do teste, dentro do perfil aberto (d172). */
  const extrasDoPerfil = (p: Profissional): ReactNode => {
    const u = usoPorId.get(p.id);
    const g = gmailPorId.get(p.id);
    if (!u && !g) return null;
    const avisavel =
      eAdministrador &&
      u?.grupo === "site" &&
      u.aviso !== null &&
      podeAvisarAgora(
        { id: `p${u.id}`, estado: "nunca", contaDeTeste: false, temWhatsApp: u.aviso.temWhatsApp, avisadoEm: u.aviso.avisadoEm },
        agora,
      );
    const avisado = u?.grupo === "site" ? rotuloDoAvisado(u.aviso?.avisadoEm) : null;
    return (
      <div className="mt-1 space-y-1 text-xs text-slate-400">
        {u && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              {u.grupo === "app"
                ? `Usa a app: ${quandoEmLisboa(u.ultimoUsoDaApp)}${u.appParada ? " · sem a abrir há mais de 14 dias" : ""}${u.ultimoUsoDoSite ? ` · site: ${quandoEmLisboa(u.ultimoUsoDoSite)}` : ""}`
                : u.grupo === "site"
                  ? `Só usa o site: ${quandoEmLisboa(u.ultimoUsoDoSite)}`
                  : "Ainda não usou a app nem o site"}
            </span>
            {avisado && <span className="text-slate-500">{avisado}</span>}
            {avisavel && (
              <button
                type="button"
                onClick={() => {
                  setErroDoAviso("");
                  setPrevia({ linha: u, texto: textoDoAvisoDoUso(u) });
                }}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-600 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Avisar no WhatsApp
              </button>
            )}
          </p>
        )}
        {g && (
          <p>
            Gmail do teste: <span className="font-mono text-cyan-300">{g.gmail}</span>
            {g.escritoEm && <span className="text-slate-500"> · escrito a {g.escritoEm}</span>}
            <span className={g.temApp ? "text-emerald-300" : "text-amber-300"}>
              {g.temApp ? " · já abriu a app" : " · ainda sem app"}
            </span>
          </p>
        )}
        {previa && previa.linha.id === p.id && (
          <div className="mt-2 rounded-xl border border-slate-700 px-3 py-3">
            <p className="font-semibold text-slate-100">Aviso no WhatsApp para {previa.linha.nome}</p>
            <p className="mt-1 text-slate-500">Reveja e altere o texto se quiser. Só sai ao carregar em «Enviar».</p>
            <label className="sr-only" htmlFor={`texto-do-aviso-${p.id}`}>
              Texto do aviso
            </label>
            <textarea
              id={`texto-do-aviso-${p.id}`}
              rows={10}
              value={previa.texto}
              onChange={(e) => setPrevia((v) => (v ? { ...v, texto: e.target.value } : v))}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
            />
            {erroDoAviso && <p className="mt-2 text-sm text-red-300">{erroDoAviso}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={aEnviar || !previa.texto.trim()}
                onClick={() => void enviarAviso()}
                className="flex items-center gap-2 rounded-lg border border-slate-600 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
              >
                {aEnviar ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                Enviar
              </button>
              <button
                type="button"
                disabled={aEnviar}
                onClick={() => {
                  setPrevia(null);
                  setErroDoAviso("");
                }}
                className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  /*
   * UMA LINHA FECHADA POR PARCEIRO — d172 (30-11-2026). O visto (verde,
   * amarelo, vermelho — `vistoDoPerfil`), o nome, os quatro números, o rótulo
   * app/site/nenhum e o estado, discreto. Ao clicar abre o perfil inteiro,
   * como era o cartão.
   */
  const cartao = (p: Profissional) => {
    const v = vistoDoPerfil(p);
    const u = usoPorId.get(p.id);
    const aberta = aberto === p.id;
    return (
      <li key={p.id} className={aberta ? "bg-slate-950/40" : undefined}>
        <button
          type="button"
          onClick={() => setAberto(aberta ? null : p.id)}
          aria-expanded={aberta}
          className={`grid ${COLUNAS} w-full px-3 py-2.5 text-left text-sm transition hover:bg-slate-800/50`}
        >
          <span title={fraseDoVisto(p)}>
            <CircleCheck className={`h-4 w-4 ${COR_DO_VISTO[v]}`} aria-hidden="true" />
            <span className="sr-only">{fraseDoVisto(p)}</span>
          </span>
          <span className="min-w-0 truncate font-semibold text-slate-100">
            {p.name}
            {p.contaDeTeste && <span className="ml-2 text-xs font-normal text-amber-300">teste</span>}
          </span>
          <span className={`text-xs sm:order-last sm:text-right ${COR_DO_ESTADO[p.estado] ?? "text-slate-400"}`}>{p.estado}</span>
          <span className="col-span-2 col-start-2 flex flex-wrap gap-x-3 text-xs tabular-nums text-slate-400 sm:contents">
            <span className={u ? ROTULO_DO_USO[u.grupo].cor : "text-slate-600"} title="Usa a app, só o site, ou nenhum (só os aprovados)">
              {u ? ROTULO_DO_USO[u.grupo].texto : "—"}
            </span>
            <span className="sm:text-right" title="recebidos">
              {p.actividade.recebidos}
              <span className="sm:hidden"> recebidos</span>
            </span>
            <span className="sm:text-right" title="respondeu">
              {p.actividade.comProposta}
              <span className="sm:hidden"> respondeu</span>
            </span>
            <span
              className="sm:text-right"
              title={
                p.respondeEm
                  ? `Responde em — mediana dos últimos 30 dias, em ${p.respondeEm.pedidos} pedido(s)`
                  : "Sem propostas nos últimos 30 dias"
              }
            >
              <span className="sm:hidden">responde em </span>
              {tempoEmPalavras(p.respondeEm?.minutosAtePropor ?? null)}
            </span>
            <span className="text-emerald-300 sm:text-right" title="fechados">
              {p.actividade.fechados}
              <span className="sm:hidden"> fechados</span>
            </span>
          </span>
        </button>
        {aberta && (
          <div className="px-3 pb-3">
            <Cartao
              p={p}
              ocupado={ocupado === p.id}
              emEdicao={aEditar === p.id}
              eAdministrador={papel === "admin"}
              quem={{ nome: user?.nome ?? null, papel }}
              onEditar={() => setAEditar(aEditar === p.id ? null : p.id)}
              onActuar={(corpo) => actuar(p.id, corpo)}
              onApagar={() => apagar(p.id)}
              extra={extrasDoPerfil(p)}
            />
          </div>
        )}
      </li>
    );
  };

  return (
    <div>
      {/*
        O RESUMO NUMA LINHA — d172. As notas históricas (os grupos de 29/10,
        os regimes de IVA repostos) saíram; ficou o que muda.
      */}
      <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400">
          {contagens.todos} inscritos · {contagens.aprovado} a receber pedidos · dados para receber{" "}
          {contagens.dados_completos}/{contagens.dados_de} completos
          {uso && ` · aprovados: ${uso.totais.app} na app, ${uso.totais.site} só no site, ${uso.totais.nenhum} em nenhum`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {gmailsSemApp.length > 0 && (
            <button
              type="button"
              onClick={copiarGmails}
              title="Os Gmails do teste de quem ainda não abriu a app — para a lista de testadores da Play Console"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/60"
            >
              {gmailsCopiados ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {gmailsCopiados ? "Copiados" : `Copiar os ${gmailsSemApp.length} sem app`}
            </button>
          )}
          <button
            onClick={() => carregar()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800/60"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Atualizar
          </button>
        </div>
      </header>

      {/* «Quem conta para os 12» (d60), numa linha: o quadro abre ao clicar. Só o administrador. */}
      {eAdministrador && (
        <div className="mb-4">
          <button
            type="button"
            onClick={() => setVerQuem((v) => !v)}
            aria-expanded={verQuem}
            className="flex items-center gap-1.5 text-sm text-slate-300 hover:text-white"
          >
            Teste da Play: {usamAApp ?? "…"} de {TESTADORES_DA_PLAY} contam
            <ChevronDown className={`h-3.5 w-3.5 transition ${verQuem ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {verQuem && (
            <div className="mt-3">
              <QuemContaParaOs12 app="pro" tema="escuro" />
            </div>
          )}
        </div>
      )}

      {/* Filtros — com as contagens, para se ver onde está o trabalho */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {FILTROS.map((f) => {
          // «Todos» conta o que se vê nele: os suspensos estão no botão do fim.
          const n =
            f.id === "todos"
              ? contagens.todos - (contagens.suspenso ?? 0)
              : (contagens[f.id] ?? 0);
          const activo = filtro === f.id;
          const urgente =
            (f.id === "por_aprovar" || f.id === "sem_confirmacoes" || f.id === "dados_para_receber") && n > 0;
          return (
            <button
              key={f.id}
              onClick={() => setFiltro(f.id)}
              aria-pressed={activo}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activo
                  ? "bg-sky-500 text-white"
                  : urgente
                    ? "bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                    : "bg-slate-800 text-slate-400 hover:bg-slate-700"
              }`}
            >
              {f.nome} {n > 0 && <span className="opacity-70">{n}</span>}
            </button>
          );
        })}
      </div>

      {erro && (
        <p className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erro}
        </p>
      )}
      {aviso && (
        <p className="mb-4 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-300">
          {aviso}
        </p>
      )}

      {linkDaSenha && (
        <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
          <p className="text-sm font-semibold text-amber-200">
            O email não saiu. Mande esta ligação ao profissional.
          </p>
          <p className="mt-1 text-xs text-amber-200/75">
            É a única forma de ele criar a palavra-passe — só guardamos o hash, e esta ligação
            desaparece quando fechar esta página.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <code className="flex-1 overflow-x-auto whitespace-nowrap rounded bg-slate-950 px-2 py-1.5 font-mono text-[11px] text-slate-300">
              {linkDaSenha}
            </code>
            <button
              onClick={() => navigator.clipboard?.writeText(linkDaSenha)}
              className="min-h-[36px] shrink-0 rounded bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-500"
            >
              Copiar
            </button>
            <button
              onClick={() => setLinkDaSenha("")}
              className="min-h-[36px] shrink-0 rounded border border-slate-700 px-3 text-xs font-medium text-slate-400 hover:bg-slate-800/60"
            >
              Já mandei
            </button>
          </div>
        </div>
      )}

      {activos.length === 0 && suspensos.length === 0 && (
        <p className="rounded-xl border border-slate-800 bg-slate-800/60 px-4 py-8 text-center text-sm text-slate-500">
          {profissionais.length === 0 ? "Ainda ninguém se inscreveu." : "Nada com esse filtro."}
        </p>
      )}

      {activos.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-800">
          {/* Os nomes das colunas, só em ecrã largo (no telemóvel cada número leva o seu). */}
          <div className={`hidden sm:grid ${COLUNAS} border-b border-slate-800 px-3 py-2 text-[11px] text-slate-500`} aria-hidden="true">
            <span />
            <span>Parceiro</span>
            <span className="sm:order-last sm:text-right">Estado</span>
            <span>Usa</span>
            <span className="text-right">Recebidos</span>
            <span className="text-right">Respondeu</span>
            <span className="text-right">Responde em</span>
            <span className="text-right">Fechados</span>
          </div>
          <ul className="divide-y divide-slate-800">{activos.map(cartao)}</ul>
        </div>
      )}

      {suspensos.length > 0 && (
        <div className="mt-6 border-t border-slate-800 pt-4">
          <button
            onClick={() => setVerSuspensos((v) => !v)}
            aria-expanded={verSuspensos}
            className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/[0.06] px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10"
          >
            Contas suspensas · {suspensos.length}
            <ChevronDown
              className={`h-3.5 w-3.5 transition ${verSuspensos ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
          {verSuspensos && <div className="mt-3 overflow-hidden rounded-xl border border-slate-800"><ul className="divide-y divide-slate-800">{suspensos.map(cartao)}</ul></div>}
        </div>
      )}
    </div>
  );
}

/** As colunas da linha: o visto, o nome, o estado; em ecrã largo, o uso e os quatro números antes do estado. */
const COLUNAS =
  "grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[1rem_minmax(0,1fr)_3.5rem_4.5rem_4.5rem_5.5rem_4.5rem_5rem]";

function Cartao({
  p,
  ocupado,
  emEdicao,
  eAdministrador,
  quem,
  onEditar,
  onActuar,
  onApagar,
  extra,
}: {
  p: Profissional;
  /** O uso da app e do site e o Gmail do teste (d172), por baixo da linha da app. */
  extra?: ReactNode;
  ocupado: boolean;
  emEdicao: boolean;
  eAdministrador: boolean;
  /** Quem está no backoffice — para dizer, antes do clique, porque não pode aprovar (d10.2). */
  quem: { nome: string | null; papel: string | null };
  onEditar: () => void;
  onActuar: (corpo: Record<string, unknown>) => Promise<Resposta>;
  onApagar: () => void;
}) {
  // A palavra escrita à mão, antes de a conta desaparecer. Um botão que apaga
  // à primeira é um botão que se carrega sem querer.
  const [aApagar, setAApagar] = useState(false);
  const [palavra, setPalavra] = useState("");
  /*
   * A lista vai com o visor quando se abre: a lista do painel refresca-se
   * sozinha, e uma fotografia tirada entretanto não pode mudar o que se está
   * a ver.
   */
  const [aVer, setAVer] = useState<{ lista: string[]; i: number } | null>(null);
  const fotosDaViatura = p.fotosViatura ?? [];
  const categorias = categoriasDe(p.categorias);
  const guiaPorVerificar = p.emiteGuiaTransporte === 1 && !p.guiaVerificadaEm;
  const semCoordenadas = !p.baseLat || !p.baseLng;
  // Porque é que quem está aqui não pode aprovar — ou null (04-11-2026, d10.2; sem os «dois pares de olhos» desde 18-11, d68).
  const linha = p as unknown as Record<string, unknown>;
  const naoPodeAprovar = porqueNaoPodeAprovar(linha, quem);
  const aprovadoPorVerificar = porVerificar(linha);

  return (
    <article className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-white">{p.name}</h2>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                ESTADO_CLS[p.estado] ?? "bg-slate-800 text-slate-400"
              }`}
            >
              {p.estado}
            </span>
            {/* Aprovado sem as três confirmações: continua aprovado, mas «por verificar» (d10.2). */}
            {aprovadoPorVerificar && (
              <span
                className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300"
                title={`Faltam: ${confirmacoesEmFalta(linha).join(", ")}. Continua aprovado; o cliente não vê o selo.`}
              >
                por verificar
              </span>
            )}
            {p.emiteFatura === 1 && (
              <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-xs font-medium text-blue-300">
                fatura
              </span>
            )}
            {p.guiaVerificadaEm && (
              <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-300">
                <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                guia verificada
              </span>
            )}
            {/* d15 (27-11-2026): a base fica para lá do limite da zona — não recebe pedidos. */}
            {p.foraDaZona && (
              <span
                className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300"
                title={linhaDoParceiroForaDaZona(p.foraDaZona)}
              >
                ⚠ fora da zona · {Math.round(p.foraDaZona.km)} km
              </span>
            )}
            {p.contaDeTeste && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300">
                conta de teste
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
            {p.email && (
              <a href={`mailto:${p.email}`} className="flex items-center gap-1 hover:text-cyan-600">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {p.email}
              </a>
            )}
            {/* Abre o WhatsApp do profissional (21-10-2026) — ver `TelefoneComWhatsApp`. */}
            {p.phone && (
              <TelefoneComWhatsApp
                telefone={p.phone}
                className="flex items-center gap-1 hover:text-cyan-600"
                icone={<MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            )}
            {p.nif && <span>NIF {p.nif}</span>}
          </div>

          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            {p.city} · até {p.raioKm ?? "—"} km
          </p>
          {/*
            A REGRA, ESCRITA — 29-10-2026. O dono abriu o perfil do Gabriel
            para perceber porque é que um pedido não lhe chegou. O envio só
            olha para as categorias, a base (com ponto no mapa) e o raio; a
            frase diz isso mesmo, com os números dele.
          */}
          <p className="mt-1 text-xs text-slate-300">
            {regraDoEnvio({
              categorias: categorias.map(etiqueta),
              raioKm: p.raioKm,
              temPontoDaBase: !semCoordenadas,
              contaAprovada: p.estado === "aprovado" && Number(p.isActive) === 1,
            })}
          </p>
          <PorqueNaoRecebeu providerId={p.id} />
          {categorias.includes("mudancas") && <TarifaDasMudancasNaFicha providerId={p.id} />}
          {/* A ficha do Google (11-11-2026): o profissional propõe, o administrador confirma. */}
          <FichaDoGoogleNaFicha
            providerId={p.id}
            nome={p.name}
            nif={p.nif ?? null}
            morada={[p.moradaFiscal, p.codigoPostalFiscal, p.localidadeFiscal].filter(Boolean).join(", ") || p.city || null}
            eAdministrador={eAdministrador}
          />

          {/* Sem coordenadas o raio não é aplicado. Não é um detalhe: o
              profissional pediu 40 km e está a receber por nome de cidade. */}
          {semCoordenadas && (
            <button
              onClick={() => onActuar({ regeocodificar: true })}
              disabled={ocupado}
              className="mt-1.5 rounded-lg bg-amber-500/15 px-2 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
            >
              Sem ponto da base no mapa — não recebe pedidos. Tentar localizar
            </button>
          )}

          {categorias.length > 0 && (
            <p className="mt-2 text-xs text-slate-400">
              {categorias.map(etiqueta).join(" · ")}
            </p>
          )}

          <p className="mt-2 text-xs text-slate-400">
            Inscrito a {new Date(p.createdAt).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}
          </p>
          {/*
            DADOS PARA RECEBER — d19, 13-11-2026. Só de leitura: n/4 e o que
            falta. O IBAN nunca vem inteiro (a rota encurta-o).
          */}
          {p.dadosParaReceber && (
            <p
              className={`mt-1 text-xs ${
                p.dadosParaReceber.falta.length === 0 ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              Dados para receber: {p.dadosParaReceber.tem}/{p.dadosParaReceber.de}
              {p.dadosParaReceber.falta.length > 0 &&
                ` · falta ${p.dadosParaReceber.falta.map((d) => NOMES_DOS_DADOS[d]).join(", ")}`}
              {p.iban && ` · IBAN ${p.iban}`}
            </p>
          )}
          {/* Quem tem a app CLYON Pro (27-10-2026) — o texto vem da rota, em hora de Lisboa. */}
          {p.app && (
            <p className={`mt-1 text-xs ${p.temApp ? "text-emerald-300" : "text-slate-500"}`}>{p.app}</p>
          )}
          {extra}
        </div>

        {/* Actividade — o que diz se vale a pena mantê-lo */}
        <div className="flex shrink-0 gap-4 rounded-xl bg-slate-800/60 px-4 py-2.5 text-center">
          <div>
            <div className="text-lg font-bold text-white">{p.actividade.recebidos}</div>
            <div className="text-[10px] uppercase tracking-wide text-slate-400">recebidos</div>
          </div>
          <div>
            <div className="text-lg font-bold text-white">{p.actividade.comProposta}</div>
            <div className="text-[10px] uppercase tracking-wide text-slate-400">respondeu</div>
          </div>
          {/*
            RESPONDE EM — 28-10-2026 (d5). A mediana, nos últimos 30 dias, do
            envio do pedido à primeira proposta dele. Só de leitura: diz quem
            responde depressa, que é quem fica com os trabalhos.
          */}
          <div
            title={
              p.respondeEm
                ? `Mediana dos últimos 30 dias, em ${p.respondeEm.pedidos} pedido(s). Abre os pedidos em ${tempoEmPalavras(p.respondeEm.minutosAteAbrir)}.`
                : "Sem propostas nos últimos 30 dias"
            }
          >
            <div className="text-lg font-bold text-white">
              {tempoEmPalavras(p.respondeEm?.minutosAtePropor ?? null)}
            </div>
            <div className="text-[10px] uppercase tracking-wide text-slate-400">responde em</div>
          </div>
          <div>
            <div className="text-lg font-bold text-emerald-600">{p.actividade.fechados}</div>
            <div className="text-[10px] uppercase tracking-wide text-slate-400">fechados</div>
          </div>
        </div>
      </div>

      {/*
        A VIATURA, PARA SE VER O QUE CABE — 19-10-2026.

        O profissional põe até quatro fotografias da carrinha ou do camião (eram
        seis até 04-11-2026), por fora e por dentro, e a ajuda do perfil diz-lhe
        «É assim que sabemos o que cabe». Até aqui só ele as via. Aqui são só
        para ver: tirar e pôr é com ele, no perfil, em «A minha carrinha».
        Desde 04-11-2026 (d17) chegam também da candidatura: aprovar passa-as
        para a conta.
      */}
      {fotosDaViatura.length > 0 && (
        <div className="mt-3">
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
            {viaturasGravadas(p.viaturas).length > 0
              ? nomesDasViaturas(viaturasGravadas(p.viaturas))
              : p.tipoVeiculo
                ? etiquetaDoVeiculo(p.tipoVeiculo)
                : "Viatura"}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {fotosDaViatura.map((url, i) => (
              <button
                key={url}
                type="button"
                onClick={() => setAVer({ lista: fotosDaViatura, i })}
                aria-label={`Ver a fotografia ${i + 1} da viatura`}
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
      )}
      {aVer && (
        <VisorDeFotos fotos={aVer.lista} indiceInicial={aVer.i} onFechar={() => setAVer(null)} />
      )}

      {/* Guia por verificar — em destaque, é o que trava pedidos */}
      {guiaPorVerificar && (
        <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-amber-200">
                  Declarou emitir guia de transporte
                </p>
                <p className="mt-0.5 text-xs text-amber-300">
                  Código APA <span className="font-mono font-semibold">{p.numeroTransportador}</span>{" "}
                  — confirme no registo da APA. Até lá pode propor nos trabalhos de resíduos (entulho, ou com a
                  guia pedida), mas não pode ser contratado nem escolhido para eles.
                </p>
                {avisoDoCodigoApa(p.numeroTransportador) && (
                  <p className="mt-1 text-xs text-amber-200">{avisoDoCodigoApa(p.numeroTransportador)}</p>
                )}
                <p className="mt-1 text-xs text-amber-300">
                  {ROTULO_DO_DESTINO_DOS_RESIDUOS}: {p.destinoDosResiduos ? <strong>{p.destinoDosResiduos}</strong> : "não indicou"}
                </p>
                <ProvaDaGuiaNoBackoffice providerId={p.id} p={p} eAdministrador={eAdministrador} />
                {/* O TEXTO C do Jurídico (d5): o que o administrador confere antes de verificar. */}
                <details className="mt-2 text-xs text-amber-100">
                  <summary className="cursor-pointer font-semibold">O que confirmar antes de verificar</summary>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4">
                    {LISTA_DO_ADMINISTRADOR_DA_GUIA.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-amber-200">{NOTA_DA_LISTA_DO_ADMINISTRADOR}</p>
                </details>
              </div>
            </div>
            {/* Só o administrador verifica a guia (04-11-2026, d10.2). */}
            {eAdministrador ? (
              <button
                onClick={() => onActuar({ verificarGuia: true })}
                disabled={ocupado}
                className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
              >
                <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                Confirmei o registo
              </button>
            ) : (
              <span className="text-xs text-amber-200">{SO_O_ADMINISTRADOR_VERIFICA_A_GUIA}</span>
            )}
          </div>
        </div>
      )}

      {p.guiaVerificadaEm && p.guiaVerificadaPor && (
        <p className="mt-2 text-xs text-slate-400">
          Guia n.º {p.numeroTransportador} verificada por {p.guiaVerificadaPor} ·{" "}
          {new Date(p.guiaVerificadaEm).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}
        </p>
      )}

      {/* Quem aprovou, e quando (04-11-2026, d10.2). */}
      {p.estado === "aprovado" && p.aprovadoPor && (
        <p className="mt-2 text-xs text-slate-400">
          Aprovado por {p.aprovadoPor}
          {p.aprovadoEm ? ` · ${new Date(p.aprovadoEm).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}` : ""}
        </p>
      )}

      {/* Acções de estado — todas as transições, não só duas */}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
        {/*
          APROVAR COM AS TRÊS CONFIRMAÇÕES — 04-11-2026 (d10.2). O botão diz
          porquê antes do clique; a rota recusa na mesma. Desde 18-11-2026
          (d68) quem confirmou pode aprovar (há um só administrador).
        */}
        {p.estado !== "aprovado" && (
          <button
            onClick={() => onActuar({ estado: "aprovado" })}
            disabled={ocupado || naoPodeAprovar != null}
            title={naoPodeAprovar ?? undefined}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {p.estado === "suspenso" ? "Reactivar" : "Aprovar"}
          </button>
        )}
        {p.estado !== "aprovado" && naoPodeAprovar && (
          <span className="w-full text-xs text-amber-300 sm:w-auto">{naoPodeAprovar}</span>
        )}
        {p.estado === "aprovado" && (
          <button
            onClick={() => onActuar({ estado: "suspenso" })}
            disabled={ocupado}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800/60 disabled:opacity-50"
          >
            Suspender
          </button>
        )}
        {p.estado === "pendente" && (
          <button
            onClick={() => onActuar({ estado: "rejeitado" })}
            disabled={ocupado}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-800/60 disabled:opacity-50"
          >
            Rejeitar
          </button>
        )}
        {/*
          Apagar só aparece depois de suspender.
          Suspender é o que trava a distribuição: sem esse passo, um pedido
          novo podia chegar-lhe a meio do apagar. E dá o passo atrás que uma
          acção sem volta merece ter.
        */}
        {/* Apagar é do administrador — a rota recusa-o ao assistente (03-10-2026). */}
        {eAdministrador && p.estado === "suspenso" && !aApagar && (
          <button
            onClick={() => {
              setAApagar(true);
              setPalavra("");
            }}
            disabled={ocupado}
            className="rounded-lg border border-red-900/60 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-950/40 disabled:opacity-50"
          >
            Apagar conta
          </button>
        )}
        {/*
          CONTA DE TESTE — 01-10-2026. «O Fred é uma conta teste, não deve ser
          levada a sério.» Marcada, os trabalhos dela excluem-se nos Pagamentos
          sem olhar ao dinheiro. Só o administrador o pode mudar (a rota diz-lo).
        */}
        <button
          onClick={() => {
            const marcar = !p.contaDeTeste;
            if (
              window.confirm(
                marcar
                  ? `Marcar ${p.name} como conta de teste?\n\nOs trabalhos dela passam a poder ser excluídos nos Pagamentos mesmo com dinheiro registado.`
                  : `${p.name} deixa de ser conta de teste?`,
              )
            )
              onActuar({ contaDeTeste: marcar });
          }}
          disabled={ocupado}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${
            p.contaDeTeste
              ? "border-amber-600/60 text-amber-300 hover:bg-amber-950/40"
              : "border-slate-700 text-slate-400 hover:bg-slate-800/60"
          }`}
        >
          {p.contaDeTeste ? "Deixar de ser teste" : "Conta de teste"}
        </button>
        <button
          onClick={onEditar}
          disabled={ocupado}
          className="ml-auto flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800/60 disabled:opacity-50"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          {emEdicao ? "Fechar" : "Editar perfil"}
        </button>
        {ocupado && <Loader2 className="h-4 w-4 animate-spin text-slate-400" aria-hidden="true" />}
      </div>

      {aApagar && (
        <div className="mt-3 rounded-xl border border-red-900/60 bg-red-950/20 p-4">
          <p className="text-sm font-semibold text-red-300">Apagar a conta de {p.name}?</p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Isto não tem volta. Sai o nome, o email, o telefone, o NIF, o IBAN e a
            palavra-passe. Se este profissional já tiver trabalhos feitos, a linha
            dele fica sem nome em vez de desaparecer — os clientes que o
            contrataram continuam a ter direito ao histórico deles.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Se lhe dever dinheiro ou tiver um trabalho por confirmar, isto pára e
            diz o que falta resolver.
          </p>
          <label className="mt-3 block text-xs font-medium text-slate-400">
            Escreva <span className="font-mono font-bold text-red-300">APAGAR</span> para
            confirmar
            <input
              value={palavra}
              onChange={(e) => setPalavra(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm text-slate-100 outline-none focus:border-red-700"
              placeholder="APAGAR"
              autoComplete="off"
            />
          </label>
          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={onApagar}
              disabled={ocupado || palavra !== "APAGAR"}
              className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Apagar definitivamente
            </button>
            <button
              onClick={() => {
                setAApagar(false);
                setPalavra("");
              }}
              disabled={ocupado}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800/60 disabled:opacity-50"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {emEdicao && (
        <Editor p={p} onGuardar={onActuar} ocupado={ocupado} eAdministrador={eAdministrador} />
      )}
    </article>
  );
}

/**
 * Editar o que o profissional declarou.
 *
 * Sem isto, um profissional que passe a fazer jardinagem ou a deslocar-se mais
 * longe obrigava a uma consulta SQL à mão — que é como não se faz, e o perfil
 * fica a dizer uma coisa enquanto ele faz outra.
 */
function Editor({
  p,
  onGuardar,
  ocupado,
  eAdministrador,
}: {
  p: Profissional;
  onGuardar: (corpo: Record<string, unknown>) => Promise<Resposta>;
  ocupado: boolean;
  /** O email e os dados de pagamento só o administrador muda. */
  eAdministrador: boolean;
}) {
  // Os dados da pessoa — 01-10-2026, «Tudo».
  const [nome, setNome] = useState(p.name ?? "");
  const [telefone, setTelefone] = useState(p.phone ?? "");
  const [nif, setNif] = useState(p.nif ?? "");
  const [email, setEmail] = useState(p.email ?? "");
  // As viaturas da lista única (d36): as gravadas, ou as do tipo antigo.
  const [viaturas, setViaturas] = useState<ChaveDoParceiro[]>(() => viaturasDeclaradas(p.viaturas, p.tipoVeiculo));
  const [responsavel, setResponsavel] = useState(p.responsavel ?? "");
  const [moradaFiscal, setMoradaFiscal] = useState(p.moradaFiscal ?? "");
  const [codigoPostalFiscal, setCodigoPostalFiscal] = useState(p.codigoPostalFiscal ?? "");
  const [localidadeFiscal, setLocalidadeFiscal] = useState(p.localidadeFiscal ?? "");
  const [iban, setIban] = useState(p.iban ?? "");
  const [ibanTitular, setIbanTitular] = useState(p.ibanTitular ?? "");
  const [mbway, setMbway] = useState(p.mbway ?? "");
  /** O que a rota disse do link de repor, escrito ao lado do botão. */
  const [link, setLink] = useState<{ ok: boolean; texto: string } | null>(null);
  /*
   * PORQUE NÃO GRAVOU, AO LADO DO BOTÃO — 19-10-2026. *«Porque não salva?»* — o
   * dono, com sete PATCH a 400 na consola. A rota dizia porquê, mas a frase ia
   * para o topo do painel, fora de vista de quem está no fim do editor.
   */
  const [erroAoGuardar, setErroAoGuardar] = useState<string | null>(null);

  /*
   * SÓ VAI O QUE MUDOU, como a morada da base. Mandar tudo voltava a validar
   * dados antigos que ninguém tocou — um telefone gravado antes da regra de
   * hoje passava a impedir de mudar o raio.
   */
  const mudou = (novo: string, antigo: string | null) => novo.trim() !== (antigo ?? "").trim();
  const emailMudou = email.trim().toLowerCase() !== (p.email ?? "").trim().toLowerCase();
  const dadosMudados: Record<string, string> = {};
  if (mudou(nome, p.name)) dadosMudados.nome = nome;
  if (mudou(telefone, p.phone)) dadosMudados.telefone = telefone;
  if (mudou(nif, p.nif)) dadosMudados.nif = nif;
  if (viaturas.length > 0 && textoDasViaturas(viaturas) !== textoDasViaturas(viaturasDeclaradas(p.viaturas, p.tipoVeiculo))) {
    dadosMudados.viaturas = textoDasViaturas(viaturas) ?? "";
  }
  if (mudou(responsavel, p.responsavel ?? null)) dadosMudados.responsavel = responsavel;
  if (mudou(moradaFiscal, p.moradaFiscal)) dadosMudados.moradaFiscal = moradaFiscal;
  if (mudou(codigoPostalFiscal, p.codigoPostalFiscal)) dadosMudados.codigoPostalFiscal = codigoPostalFiscal;
  if (mudou(localidadeFiscal, p.localidadeFiscal)) dadosMudados.localidadeFiscal = localidadeFiscal;
  if (eAdministrador) {
    if (emailMudou) dadosMudados.email = email;
    // A máscara (`PT50 ···· 1234`) é o IBAN que já lá está, não um novo.
    if (mudou(iban, p.iban) && !iban.includes("·")) dadosMudados.iban = iban;
    if (mudou(ibanTitular, p.ibanTitular)) dadosMudados.ibanTitular = ibanTitular;
    if (mudou(mbway, p.mbway)) dadosMudados.mbway = mbway;
  }

  // O mesmo critério da entrada (`contaPodeEntrarNoPainel`): numa conta
  // fechada o link não abre, e mandá-lo era prometer uma porta fechada.
  const podeEntrar = (p.estado === "aprovado" || p.estado === "pendente") && Number(p.isActive) === 1;

  async function reporPalavraPasse() {
    setLink(null);
    const r = await onGuardar({ reporPalavraPasse: true });
    if (!r.ok) {
      setLink({ ok: false, texto: r.erro });
    } else if (r.dados.linkDeReporEnviado) {
      setLink({
        ok: true,
        texto: `Enviado para ${String(r.dados.linkDeReporPara)}. Serve uma vez e dura ${HORAS_DO_LINK_DE_REPOR} horas — a palavra-passe atual continua a valer até ele o usar.`,
      });
    } else {
      setLink({
        ok: false,
        texto: `O email para ${String(r.dados.linkDeReporPara)} não saiu. Confirme o email e tente outra vez.`,
      });
    }
  }

  const ROTULO = "text-xs font-semibold uppercase tracking-wide text-slate-500";
  const LEGENDA = "text-xs text-slate-400";
  const CAMPO =
    "mt-1 w-full rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500";

  const [categorias, setCategorias] = useState<string[]>(categoriasDe(p.categorias));
  const [raioKm, setRaioKm] = useState(String(p.raioKm ?? RAIO_POR_OMISSAO_KM));
  const [emiteFatura, setEmiteFatura] = useState(p.emiteFatura === 1);
  const [regimeIva, setRegimeIva] = useState(p.regimeIva === "normal" ? "normal" : "isento");
  const [emiteGuia, setEmiteGuia] = useState(p.emiteGuiaTransporte === 1);
  const [numero, setNumero] = useState(p.numeroTransportador ?? "");
  const [destino, setDestino] = useState(p.destinoDosResiduos ?? "");
  const [base, setBase] = useState<BaseEscolhida>({
    morada: p.city ?? "",
    lat: p.baseLat != null ? Number(p.baseLat) : null,
    lng: p.baseLng != null ? Number(p.baseLng) : null,
  });

  /*
   * A morada só vai no pedido se mudou. Mandá-la sempre voltava a localizar
   * o texto a cada gravação, e um ponto escolhido à mão podia ser trocado
   * por um palpite sem ninguém ter tocado no campo.
   */
  const baseMudou =
    base.morada.trim() !== (p.city ?? "").trim() ||
    base.lat !== (p.baseLat != null ? Number(p.baseLat) : null) ||
    base.lng !== (p.baseLng != null ? Number(p.baseLng) : null);

  const numeroMudou = numero.trim() !== (p.numeroTransportador ?? "");

  return (
    <div className="mt-3 space-y-4 rounded-xl border border-slate-800 bg-slate-800/60 p-4">
      {/* NIF, identidade e contacto: o «verificado» que o cliente lê (01-11-2026). */}
      <ConfirmacoesDoVerificado p={p as unknown as Record<string, unknown>} onGuardar={onGuardar} ocupado={ocupado} />
      {/*
        A PALAVRA-PASSE — 01-10-2026.

        «Esse profissional não consegue acessar a conta pois perdeu sua
        senha.» O link vai só por email, como o dono escolheu: este ecrã diz
        se saiu e para onde, e nunca o mostra. Fica em cima porque é o que se
        procura quando ele liga a dizer que não consegue entrar.
      */}
      <div className="rounded-lg border border-slate-700 bg-slate-900 p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <KeyRound className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              Palavra-passe
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {p.temPalavraPasse ? "Já tem palavra-passe." : "Ainda não criou palavra-passe."} A
              ligação vai só por email, para{" "}
              <span className="font-medium text-slate-200">{p.email ?? "—"}</span>, serve uma vez
              e dura {HORAS_DO_LINK_DE_REPOR} horas.
            </p>
          </div>
          <button
            type="button"
            onClick={reporPalavraPasse}
            disabled={ocupado || !p.email || !podeEntrar || emailMudou}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-cyan-700 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-950/40 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {p.temPalavraPasse ? "Enviar ligação para repor" : "Enviar ligação para criar"}
          </button>
        </div>
        {!podeEntrar && (
          <p className="mt-2 text-xs text-amber-300">
            A conta está «{p.estado}»: a ligação não abriria. Reactive-a primeiro.
          </p>
        )}
        {emailMudou && (
          <p className="mt-2 text-xs text-amber-300">
            Guarde primeiro o email novo — a ligação vai para o que está gravado.
          </p>
        )}
        {link && (
          <p role="status" className={`mt-2 text-xs ${link.ok ? "text-emerald-300" : "text-red-300"}`}>
            {link.texto}
          </p>
        )}
      </div>

      {/* Os dados da pessoa. As regras são as do perfil que ele próprio edita. */}
      <div>
        <span className={ROTULO}>Dados</span>
        <div className="mt-1.5 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={LEGENDA}>Nome</span>
            <input value={nome} onChange={(e) => setNome(e.target.value)} className={CAMPO} />
          </label>
          {/* Vai na adjudicação ao cliente: «o responsável da empresa» (22-10-2026). */}
          <label className="block">
            <span className={LEGENDA}>Responsável (o nome que o cliente ouve)</span>
            <input
              value={responsavel}
              onChange={(e) => setResponsavel(e.target.value)}
              placeholder="Ex.: o primeiro nome"
              className={CAMPO}
            />
          </label>
          <label className="block">
            <span className={LEGENDA}>Telefone</span>
            <input
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              inputMode="tel"
              className={CAMPO}
            />
          </label>
          <label className="block">
            <span className={LEGENDA}>NIF</span>
            <input
              value={nif}
              onChange={(e) => setNif(e.target.value)}
              inputMode="numeric"
              className={CAMPO}
            />
          </label>
          <div className="sm:col-span-2">
            <EscolhaDasViaturas compacta valor={viaturas} aoMudar={setViaturas} />
            {viaturas.length === 0 && p.tipoVeiculo && (
              <p className="mt-1 text-xs text-slate-500">Antes: {etiquetaDoVeiculo(p.tipoVeiculo)} (sem equivalente)</p>
            )}
          </div>
          <label className="block sm:col-span-2">
            <span className={LEGENDA}>Email de entrada</span>
            {eAdministrador ? (
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="off"
                className={CAMPO}
              />
            ) : (
              <p className="mt-1 text-sm text-slate-300">
                {p.email ?? "—"}{" "}
                <span className="text-xs text-slate-400">· só o administrador o muda</span>
              </p>
            )}
          </label>
        </div>
        {emailMudou && (
          <p className="mt-1.5 text-xs text-amber-300">
            Passa a entrar com este email. Uma ligação de palavra-passe que esteja por usar deixa de
            valer.
          </p>
        )}
      </div>

      <div>
        <span className={ROTULO}>Morada fiscal</span>
        <div className="mt-1.5 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <label className="block">
            <span className={LEGENDA}>Rua e número</span>
            <input
              value={moradaFiscal}
              onChange={(e) => setMoradaFiscal(e.target.value)}
              className={CAMPO}
            />
          </label>
          <label className="block">
            <span className={LEGENDA}>Código postal</span>
            <input
              value={codigoPostalFiscal}
              onChange={(e) => setCodigoPostalFiscal(e.target.value)}
              placeholder="0000-000"
              className={CAMPO}
            />
          </label>
          <label className="block">
            <span className={LEGENDA}>Localidade</span>
            <input
              value={localidadeFiscal}
              onChange={(e) => setLocalidadeFiscal(e.target.value)}
              className={CAMPO}
            />
          </label>
        </div>
      </div>

      {/* Para onde vai o dinheiro dele: só o administrador muda. */}
      <div>
        <span className={ROTULO}>Pagamento</span>
        {eAdministrador ? (
          <>
            <div className="mt-1.5 grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className={LEGENDA}>IBAN</span>
                <input
                  value={iban}
                  onChange={(e) => setIban(e.target.value)}
                  placeholder="PT50 …"
                  autoComplete="off"
                  className={CAMPO}
                />
              </label>
              <label className="block">
                <span className={LEGENDA}>Titular do IBAN</span>
                <input
                  value={ibanTitular}
                  onChange={(e) => setIbanTitular(e.target.value)}
                  className={CAMPO}
                />
              </label>
              <label className="block">
                <span className={LEGENDA}>MB WAY</span>
                <input
                  value={mbway}
                  onChange={(e) => setMbway(e.target.value)}
                  inputMode="tel"
                  placeholder="9xx xxx xxx"
                  className={CAMPO}
                />
              </label>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              O IBAN aparece encurtado. Para o mudar, apague-o e escreva o novo inteiro.
            </p>
          </>
        ) : (
          <p className="mt-1.5 text-sm text-slate-300">
            IBAN {p.iban || "—"} · MB WAY {p.mbway || "—"}{" "}
            <span className="text-xs text-slate-400">· só o administrador os muda</span>
          </p>
        )}
      </div>

      {/*
        A MORADA DA BASE — 25-09-2026.

        É daqui que se mede o raio. O Jorge escreveu «Merce», o ponto foi
        parar perto de Penafiel, e nenhum pedido de Lisboa lhe chegava — sem
        sítio nenhum no backoffice para o corrigir.
      */}
      <div>
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Morada da base
        </span>
        <div className="mt-1.5">
          <MoradaDaBase
            className="w-full rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500"
            valor={base.morada}
            lat={base.lat}
            lng={base.lng}
            onMudar={setBase}
          />
        </div>
        {base.lat != null && base.lng != null ? (
          <a
            href={`https://www.google.com/maps?q=${base.lat},${base.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-xs text-cyan-400 hover:underline"
          >
            Ver o ponto no mapa ({base.lat.toFixed(4)}, {base.lng.toFixed(4)})
          </a>
        ) : (
          <p className="mt-1 text-xs text-amber-300">
            Sem ponto no mapa — escolha a morada da lista para as distâncias saírem certas.
          </p>
        )}
      </div>

      <div>
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Categorias
        </span>
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {CATEGORIAS.map((c) => {
            const activa = categorias.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setCategorias((l) =>
                    l.includes(c.id) ? l.filter((x) => x !== c.id) : [...l, c.id],
                  )
                }
                aria-pressed={activa}
                className={`flex items-center gap-1.5 rounded-lg border-2 p-2 text-left text-xs font-medium transition ${
                  activa
                    ? "border-cyan-600 bg-cyan-50 text-cyan-900"
                    : "border-slate-800 bg-slate-900 text-slate-400 hover:border-cyan-300"
                }`}
              >
                {activa ? (
                  <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <span className="w-3 shrink-0" />
                )}
                {c.label}
              </button>
            );
          })}
        </div>
        {categorias.length === 0 && (
          <p className="mt-1 text-xs text-red-600">
            Tem de ficar com pelo menos uma — sem categorias não recebe nada.
          </p>
        )}
      </div>

      <div>
        <label className="block sm:w-1/2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Raio (km) · {RAIO_MINIMO_KM}–{RAIO_MAXIMO_KM} · {AJUDA_DO_RAIO.toLowerCase()}
          </span>
          <input
            type="number"
            min={RAIO_MINIMO_KM}
            max={RAIO_MAXIMO_KM}
            value={raioKm}
            onChange={(e) => setRaioKm(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500"
          />
        </label>
        <p className="mt-1.5 text-xs text-slate-400">
          {regraDoEnvio({
            categorias: categorias.map(etiqueta),
            raioKm: Number(raioKm) || null,
            temPontoDaBase: base.lat != null && base.lng != null,
          })}
        </p>
      </div>

      <div className="space-y-2">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={emiteFatura}
            onChange={(e) => setEmiteFatura(e.target.checked)}
            className="h-4 w-4 accent-cyan-600"
          />
          Emite fatura
        </label>
        {emiteFatura && (
          <div className="ml-6">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Regime de IVA
            </span>
            <div className="mt-1.5 flex gap-2">
              {(["isento", "normal"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegimeIva(r)}
                  aria-pressed={regimeIva === r}
                  className={`rounded-lg border-2 px-3 py-1.5 text-xs font-semibold transition ${
                    regimeIva === r
                      ? "border-cyan-600 bg-cyan-50 text-cyan-900"
                      : "border-slate-700 bg-slate-900 text-slate-400 hover:border-cyan-400"
                  }`}
                >
                  {r === "isento" ? "Isento (art. 53.º)" : "Normal — IVA 23%"}
                </button>
              ))}
            </div>
          </div>
        )}
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={emiteGuia}
            onChange={(e) => setEmiteGuia(e.target.checked)}
            className="h-4 w-4 accent-cyan-600"
          />
          Emite guia de transporte
        </label>
        {emiteGuia && (
          <div>
            <input
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              placeholder={EXEMPLO_DO_CODIGO_APA}
              aria-label="Código APA"
              className="w-full rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500"
            />
            {avisoDoCodigoApa(numero) && <p className="mt-1 text-xs text-amber-300">{avisoDoCodigoApa(numero)}</p>}
            <input
              value={destino}
              onChange={(e) => setDestino(e.target.value)}
              placeholder={EXEMPLO_DO_DESTINO_DOS_RESIDUOS}
              aria-label={ROTULO_DO_DESTINO_DOS_RESIDUOS}
              maxLength={MAXIMO_DO_DESTINO_DOS_RESIDUOS}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500"
            />
            {numeroMudou && p.guiaVerificadaEm && (
              <p className="mt-1 text-xs text-amber-700">
                Mudar o número anula a verificação — terá de confirmar o novo. É de
                propósito: senão bastava trocá-lo depois da confirmação.
              </p>
            )}
          </div>
        )}
      </div>

      {erroAoGuardar && (
        <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
          Não gravou: {erroAoGuardar}
        </p>
      )}

      <button
        onClick={async () => {
          setErroAoGuardar(null);
          const r = await onGuardar({
            categorias,
            raioKm,
            emiteFatura,
            regimeIva,
            emiteGuiaTransporte: emiteGuia,
            numeroTransportador: emiteGuia ? numero : null,
            ...(emiteGuia && destino.trim() !== (p.destinoDosResiduos ?? "").trim()
              ? { destinoDosResiduos: destino }
              : {}),
            ...dadosMudados,
            ...(baseMudou
              ? { cidade: base.morada, baseLat: base.lat, baseLng: base.lng }
              : {}),
          });
          if (!r.ok) setErroAoGuardar(r.erro);
        }}
        disabled={ocupado || categorias.length === 0 || (baseMudou && !base.morada.trim())}
        className="w-full rounded-xl bg-acao py-2.5 text-sm font-bold text-white hover:bg-acao-hover disabled:opacity-40"
      >
        Guardar alterações
      </button>
    </div>
  );
}

/**
 * A PROVA DO REGISTO NO BACKOFFICE — 12-11-2026 (d5). Diz se há prova e de
 * quando; só o administrador a abre, pela rota dele (o ficheiro vem por ela,
 * com o Authorization, e abre-se num separador — o endereço no armazenamento
 * nunca chega ao browser).
 */
function ProvaDaGuiaNoBackoffice({
  providerId,
  p,
  eAdministrador,
}: {
  providerId: number;
  p: { provaDaGuiaNome?: string | null; provaDaGuiaEm?: string | null };
  eAdministrador: boolean;
}) {
  const { token } = useAdminAuth();
  const [erro, setErro] = useState("");
  const [aAbrir, setAAbrir] = useState(false);

  if (!p.provaDaGuiaEm) {
    return <p className="mt-1 text-xs text-amber-300">Prova do registo: ainda não enviou.</p>;
  }

  async function abrir() {
    setErro("");
    setAAbrir(true);
    // O separador abre-se já, no clique: depois de um await o browser bloqueia-o.
    const janela = window.open("", "_blank");
    try {
      const res = await fetch(`/api/admin/profissionais/${providerId}/prova-da-guia`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        janela?.close();
        const d = await res.json().catch(() => ({}));
        setErro(d.error ?? "Não foi possível abrir a prova.");
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      if (janela) janela.location.href = url;
      else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      janela?.close();
      setErro("Erro de rede.");
    } finally {
      setAAbrir(false);
    }
  }

  return (
    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-amber-300">
      <span>
        Prova do registo{p.provaDaGuiaNome ? ` (${p.provaDaGuiaNome})` : ""} enviada a{" "}
        {new Date(p.provaDaGuiaEm).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}
      </span>
      {eAdministrador ? (
        <button
          type="button"
          onClick={() => void abrir()}
          disabled={aAbrir}
          className="rounded-md border border-amber-500/40 px-2 py-0.5 font-semibold text-amber-100 hover:bg-amber-500/20 disabled:opacity-50"
        >
          Ver a prova
        </button>
      ) : (
        <span className="text-amber-200">Só o administrador a abre.</span>
      )}
      {erro && <span role="alert" className="text-red-300">{erro}</span>}
    </p>
  );
}

/*
 * «PORQUE NÃO RECEBEU O PEDIDO #…?» — 29-10-2026.
 *
 * Lê a distribuição do pedido (a mesma do separador «Distribuição» do
 * detalhe do pedido, `distribuicao-do-pedido.ts`) e diz deste profissional
 * se recebeu, ou a regra que o deixou de fora. Só lê: não envia nada.
 */
function PorqueNaoRecebeu({ providerId }: { providerId: number }) {
  const { token } = useAdminAuth();
  const [numero, setNumero] = useState("");
  const [resposta, setResposta] = useState<string | null>(null);
  const [aVer, setAVer] = useState(false);

  async function ver() {
    const pedidoId = Number(numero.replace(/[^0-9]/g, ""));
    if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
      setResposta("Escreva o número do pedido.");
      return;
    }
    setAVer(true);
    try {
      const res = await fetch(`/api/admin/pedidos/${pedidoId}/distribuicao`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json().catch(() => ({}));
      setResposta(res.ok ? porqueNaoRecebeu(pedidoId, providerId, d) : (d.error ?? "Não foi possível ver o pedido."));
    } catch {
      setResposta("Erro de rede.");
    } finally {
      setAVer(false);
    }
  }

  return (
    <div className="mt-1.5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ver();
        }}
        className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400"
      >
        <label htmlFor={`porque-${providerId}`}>Porque não recebeu o pedido</label>
        <input
          id={`porque-${providerId}`}
          value={numero}
          onChange={(e) => setNumero(e.target.value)}
          inputMode="numeric"
          placeholder="#"
          className="w-20 rounded-md border border-slate-700 bg-slate-800/60 px-2 py-1 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={aVer || !token}
          className="rounded-md bg-slate-800 px-2 py-1 font-semibold text-cyan-300 hover:bg-slate-700 disabled:opacity-50"
        >
          {aVer ? "A ver…" : "Ver"}
        </button>
      </form>
      {resposta && <p className="mt-1 text-xs text-slate-300">{resposta}</p>}
    </div>
  );
}
